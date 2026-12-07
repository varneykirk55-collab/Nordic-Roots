(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NordicSession = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var EXPORT_FILENAME = "nordic-roots-progress.json";

  function promptText(card, direction) {
    return direction === "sv-en" ? card.swedish : card.english;
  }

  function answerText(card, direction) {
    return direction === "sv-en" ? card.english : card.swedish;
  }

  function promptLang(direction) {
    return direction === "sv-en" ? "sv" : "en";
  }

  function answerLang(direction) {
    return direction === "sv-en" ? "en" : "sv";
  }

  function textFor(card, direction) {
    return {
      prompt: promptText(card, direction),
      answer: answerText(card, direction),
      promptLang: promptLang(direction),
      answerLang: answerLang(direction)
    };
  }

  // Pretty-print the saved progress value. A missing or unreadable store
  // falls back to the in-memory state so the download is still valid JSON.
  function formatProgress(storedText, memoryState) {
    var data = memoryState;
    if (storedText != null && String(storedText).trim() !== "") {
      try {
        var parsed = JSON.parse(storedText);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed;
      } catch (err) {
        data = memoryState;
      }
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) data = {};
    return JSON.stringify(data, null, 2) + "\n";
  }

  function create(options) {
    var opts = options || {};
    var SRS = opts.srs || root.NordicSRS;
    var Storage = opts.storage || root.NordicStorage;
    var Match = opts.match || root.NordicMatch;
    var content = opts.content || root.NORDIC_CONTENT;
    var store = opts.store;
    var random = opts.random || Math.random;
    var today = opts.today || function () {
      return SRS.formatDate(new Date());
    };

    var progress = null;
    var persistable = true;
    var saveWarning = false;
    var session = null;
    var lastScore = null;

    function shuffle(list) {
      var copy = list.slice();
      var i;
      for (i = copy.length - 1; i > 0; i -= 1) {
        var j = Math.floor(random() * (i + 1));
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }

    function allCards() {
      var cards = [];
      content.units.forEach(function (unit) {
        unit.lessons.forEach(function (lesson) {
          lesson.cards.forEach(function (card) {
            cards.push(card);
          });
        });
      });
      return cards;
    }

    function flatLessons() {
      var list = [];
      content.units.forEach(function (unit) {
        unit.lessons.forEach(function (lesson) {
          list.push({ unit: unit, lesson: lesson });
        });
      });
      return list;
    }

    function findLesson(id) {
      var list = flatLessons();
      var i;
      for (i = 0; i < list.length; i += 1) {
        if (list[i].lesson.id === id) {
          return { index: i, unit: list[i].unit, lesson: list[i].lesson };
        }
      }
      return null;
    }

    function findCard(id) {
      var cards = allCards();
      var i;
      for (i = 0; i < cards.length; i += 1) {
        if (cards[i].id === id) return cards[i];
      }
      return null;
    }

    function modeRecord(lessonId, mode) {
      var lesson = progress.lessons[lessonId];
      if (!lesson || !lesson[mode]) return Storage.emptyMode();
      return lesson[mode];
    }

    function modePassed(lessonId, mode) {
      var rec = modeRecord(lessonId, mode);
      return SRS.meetsThreshold(rec.bestCorrect, rec.bestTotal);
    }

    function lessonComplete(lessonId) {
      return Storage.MODES.every(function (mode) {
        return modePassed(lessonId, mode);
      });
    }

    function isUnlocked(index) {
      if (index <= 0) return true;
      return lessonComplete(flatLessons()[index - 1].lesson.id);
    }

    function passedModeCount(lessonId) {
      var count = 0;
      Storage.MODES.forEach(function (mode) {
        if (modePassed(lessonId, mode)) count += 1;
      });
      return count;
    }

    function thresholdText() {
      return String(Math.round(SRS.PASS_THRESHOLD * 100)) + "%";
    }

    function computeStats() {
      var day = today();
      var seen = 0;
      var learning = 0;
      var mastered = 0;
      var correct = 0;
      var answered = 0;
      var due = 0;
      allCards().forEach(function (card) {
        var state = progress.cards[card.id];
        if (!state || state.state === "unseen") return;
        seen += 1;
        if (state.state === "mastered") mastered += 1;
        else learning += 1;
        correct += state.correctCount || 0;
        answered += (state.correctCount || 0) + (state.incorrectCount || 0);
        if (SRS.isDue(state, day)) due += 1;
      });
      return {
        seen: seen,
        learning: learning,
        mastered: mastered,
        streak: progress.streak.count || 0,
        accuracy: answered ? Math.round((correct * 100) / answered) : null,
        due: due
      };
    }

    function dueCards() {
      var day = today();
      return allCards().filter(function (card) {
        return SRS.isDue(progress.cards[card.id], day);
      });
    }

    function applyGrade(cardId, correct) {
      var day = today();
      var current = Storage.getCard(progress, cardId);
      progress.cards[cardId] = SRS.gradeCard(current, correct, day);
      progress.streak = SRS.updateStreak(progress.streak, day);
      if (!Storage.save(progress, store)) saveWarning = true;
    }

    function recordMode(lessonId, mode, correct, total) {
      if (!progress.lessons[lessonId]) progress.lessons[lessonId] = Storage.emptyLesson();
      var lesson = progress.lessons[lessonId];
      Storage.MODES.forEach(function (name) {
        if (!lesson[name]) lesson[name] = Storage.emptyMode();
      });
      var prev = lesson[mode];
      if (prev.bestTotal === 0 || correct * prev.bestTotal > prev.bestCorrect * total) {
        prev.bestCorrect = correct;
        prev.bestTotal = total;
      }
      prev.attempts += 1;
      if (!Storage.save(progress, store)) saveWarning = true;
    }

    function makeChoices(card, pool, direction) {
      var answer = answerText(card, direction);
      var others = [];
      function addFrom(list) {
        list.forEach(function (item) {
          if (item.id === card.id) return;
          var text = answerText(item, direction);
          if (text && text !== answer && others.indexOf(text) === -1) others.push(text);
        });
      }
      addFrom(pool);
      if (others.length < 3) addFrom(allCards());
      return shuffle(shuffle(others).slice(0, 3).concat([answer]));
    }

    function currentCard() {
      return session.cards[session.index];
    }

    function blankSessionFields(extra) {
      extra.index = 0;
      extra.phase = "prompt";
      extra.round = "first";
      extra.picked = null;
      extra.typedValue = "";
      extra.lastCorrect = null;
      extra.fuzzy = false;
      extra.results = [];
      extra.missed = [];
      extra.finished = false;
      extra.scored = false;
      extra.retried = false;
      extra.choices = null;
      return extra;
    }

    function ensureSession(route) {
      if (route.name === "review") {
        if (session && session.kind === "review" && !session.finished) return true;
        var due = dueCards();
        if (!due.length) {
          session = null;
          return false;
        }
        session = blankSessionFields({
          kind: "review",
          lessonId: null,
          lessonTitle: "Review due",
          unitTitle: "",
          mode: "flashcard",
          direction: "sv-en",
          pool: due,
          cards: shuffle(due)
        });
        return true;
      }
      var found = findLesson(route.lessonId);
      if (!found || !isUnlocked(found.index)) return false;
      if (Storage.MODES.indexOf(route.mode) === -1) return false;
      if (
        session &&
        session.kind === "lesson" &&
        session.lessonId === route.lessonId &&
        session.mode === route.mode &&
        !session.finished
      ) {
        return true;
      }
      var cards = shuffle(found.lesson.cards);
      session = blankSessionFields({
        kind: "lesson",
        lessonId: found.lesson.id,
        lessonTitle: found.lesson.title,
        unitTitle: found.unit.title,
        mode: route.mode,
        direction: route.mode === "type" ? "en-sv" : "sv-en",
        pool: found.lesson.cards,
        cards: cards
      });
      if (route.mode === "quiz") session.choices = makeChoices(cards[0], found.lesson.cards, session.direction);
      return true;
    }

    // First-try answers update SRS and the lesson score. A retry round
    // practices missed cards only and must not grade them again.
    function recordResult(card, correct, expected, given) {
      if (session.round === "retry") return;
      session.results.push({
        id: card.id,
        correct: !!correct,
        expected: expected,
        given: given
      });
      applyGrade(card.id, !!correct);
    }

    function missedCards() {
      var list = [];
      var seen = {};
      session.results.forEach(function (item) {
        if (item.correct || seen[item.id]) return;
        seen[item.id] = true;
        var i;
        for (i = 0; i < session.pool.length; i += 1) {
          if (session.pool[i].id === item.id) {
            list.push(session.pool[i]);
            return;
          }
        }
      });
      return list;
    }

    function publishScore() {
      if (!session || session.scored) return { navigate: "#/score" };
      var correct = 0;
      session.results.forEach(function (item) {
        if (item.correct) correct += 1;
      });
      var total = session.results.length;
      var wasComplete = session.kind === "lesson" && lessonComplete(session.lessonId);
      if (session.kind === "lesson") recordMode(session.lessonId, session.mode, correct, total);
      session.scored = true;
      session.finished = true;
      lastScore = {
        kind: session.kind,
        lessonId: session.lessonId,
        lessonTitle: session.lessonTitle,
        mode: session.mode,
        correct: correct,
        total: total,
        passed: SRS.meetsThreshold(correct, total),
        wasComplete: wasComplete,
        nowComplete: session.kind === "lesson" && lessonComplete(session.lessonId),
        retried: !!session.retried
      };
      return { navigate: "#/score" };
    }

    function endOfDeck() {
      if (session.round === "retry") return publishScore();
      var missed = missedCards();
      if (missed.length) {
        session.phase = "retry-offer";
        session.missed = missed;
        return { render: true };
      }
      return publishScore();
    }

    function advance() {
      if (session.index + 1 >= session.cards.length) return endOfDeck();
      session.index += 1;
      session.phase = "prompt";
      session.picked = null;
      session.typedValue = "";
      session.lastCorrect = null;
      session.fuzzy = false;
      session.choices = session.mode === "quiz" ? makeChoices(currentCard(), session.pool, session.direction) : null;
      return { render: true };
    }

    function noteTyped(value) {
      if (!session || session.mode !== "type" || session.phase !== "prompt") return;
      session.typedValue = value == null ? "" : String(value);
    }

    function reveal() {
      if (!session || session.mode !== "flashcard" || session.phase !== "prompt") return null;
      session.phase = "revealed";
      return { render: true };
    }

    function gradeFlash(correct) {
      if (!session || session.mode !== "flashcard" || session.phase !== "revealed") return null;
      var card = currentCard();
      recordResult(card, !!correct, answerText(card, session.direction), null);
      return advance();
    }

    function setDirection(direction) {
      if (!session || session.phase !== "prompt") return null;
      if (direction !== "sv-en" && direction !== "en-sv") return null;
      if (session.direction === direction) return null;
      session.direction = direction;
      if (session.mode === "quiz") {
        session.choices = makeChoices(currentCard(), session.pool, session.direction);
      }
      return { render: true };
    }

    function pickChoice(index) {
      if (!session || session.mode !== "quiz" || session.phase !== "prompt") return null;
      var picked = Number(index);
      if (!session.choices || picked < 0 || picked >= session.choices.length || picked !== Math.floor(picked)) return null;
      var card = currentCard();
      var expected = answerText(card, session.direction);
      var choice = session.choices[picked];
      var correct = choice === expected;
      session.picked = picked;
      session.lastCorrect = correct;
      session.fuzzy = false;
      recordResult(card, correct, expected, choice);
      session.phase = "feedback";
      return { render: true };
    }

    function checkTyped(value) {
      if (!session || session.mode !== "type" || session.phase !== "prompt") return null;
      var typed = value == null ? session.typedValue : String(value);
      var card = currentCard();
      var expected = answerText(card, session.direction);
      var correct = Match.answersMatch(typed, expected);
      session.typedValue = typed;
      session.lastCorrect = correct;
      session.fuzzy = !!(correct && !Match.normalizedEqual(typed, expected));
      recordResult(card, correct, expected, typed);
      session.phase = "feedback";
      return { render: true };
    }

    function continueCard() {
      if (!session || session.phase !== "feedback") return null;
      return advance();
    }

    function startRetry() {
      if (!session || session.phase !== "retry-offer" || session.finished) return null;
      session.round = "retry";
      session.retried = true;
      session.cards = session.missed.slice();
      session.index = 0;
      session.phase = "prompt";
      session.picked = null;
      session.typedValue = "";
      session.lastCorrect = null;
      session.fuzzy = false;
      session.choices = session.mode === "quiz" ? makeChoices(currentCard(), session.pool, session.direction) : null;
      return { render: true };
    }

    function skipRetry() {
      if (!session || session.phase !== "retry-offer" || session.finished) return null;
      return publishScore();
    }

    function startReview() {
      if (!dueCards().length) return null;
      session = null;
      return { navigate: "#/review" };
    }

    function resetProgress() {
      progress = Storage.reset(store);
      session = null;
      lastScore = null;
      saveWarning = false;
      return { navigate: "#/" };
    }

    function prepare(route) {
      if (route.name === "lesson") {
        if (!findLesson(route.lessonId)) return { name: "missing", routeName: route.name };
        return { name: "lesson", lessonId: route.lessonId, routeName: route.name };
      }
      if (route.name === "practice") {
        var found = findLesson(route.lessonId);
        if (!found) return { name: "missing", routeName: route.name };
        if (Storage.MODES.indexOf(route.mode) === -1) {
          return { name: "redirect", hash: "#/lesson/" + found.lesson.id };
        }
        if (!isUnlocked(found.index)) {
          return { name: "lesson", lessonId: found.lesson.id, routeName: route.name };
        }
        if (!ensureSession(route)) {
          return { name: "lesson", lessonId: found.lesson.id, routeName: route.name };
        }
        return { name: "practice", routeName: route.name };
      }
      if (route.name === "review") {
        if (!ensureSession(route)) return { name: "review-empty", routeName: route.name };
        return { name: "review", routeName: route.name };
      }
      if (route.name === "score") {
        if (!lastScore) return { name: "redirect", hash: "#/" };
        return { name: "score", routeName: route.name };
      }
      return { name: "home", routeName: "home" };
    }

    function load(loaded) {
      progress = loaded.state;
      persistable = loaded.persistable !== false;
    }

    return {
      load: load,
      getProgress: function () { return progress; },
      getSession: function () { return session; },
      getLastScore: function () { return lastScore; },
      flags: function () { return { persistable: persistable, saveWarning: saveWarning }; },
      prepare: prepare,
      units: function () { return content.units; },
      flatLessons: flatLessons,
      findLesson: findLesson,
      findCard: findCard,
      isUnlocked: isUnlocked,
      lessonComplete: lessonComplete,
      modePassed: modePassed,
      modeRecord: modeRecord,
      passedModeCount: passedModeCount,
      computeStats: computeStats,
      thresholdText: thresholdText,
      nextLessonId: function (lessonId) {
        var list = flatLessons();
        var i;
        for (i = 0; i < list.length; i += 1) {
          if (list[i].lesson.id === lessonId) return list[i + 1] ? list[i + 1].lesson.id : null;
        }
        return null;
      },
      currentCard: currentCard,
      textFor: textFor,
      noteTyped: noteTyped,
      reveal: reveal,
      gradeFlash: gradeFlash,
      setDirection: setDirection,
      pickChoice: pickChoice,
      checkTyped: checkTyped,
      continueCard: continueCard,
      startRetry: startRetry,
      skipRetry: skipRetry,
      startReview: startReview,
      resetProgress: resetProgress
    };
  }

  return {
    create: create,
    formatProgress: formatProgress,
    textFor: textFor,
    EXPORT_FILENAME: EXPORT_FILENAME
  };
});
