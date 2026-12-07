(function () {
  "use strict";

  var progress = null;
  var persistable = true;
  var saveWarning = false;
  var session = null;
  var lastScore = null;

  var MODE_META = {
    flashcard: {
      label: "Flashcards",
      copy: "Reveal the other language, then mark whether you knew it."
    },
    quiz: {
      label: "Multiple choice",
      copy: "Pick the translation from four answers."
    },
    type: {
      label: "Type the answer",
      copy: "Write the translation. Minor spelling slips still count."
    }
  };

  var HINTS = {
    flashcard: "Space reveals the answer. Then K if you knew it, M if you missed.",
    quiz: "Keys 1–4 choose an answer. Enter continues.",
    type: "Å, Ä, and Ö can be typed as A and O. Small typos still count. Enter checks."
  };

  function globalsReady() {
    var missing = [];
    if (!globalThis.NORDIC_CONTENT) missing.push("content");
    if (!globalThis.NordicSRS) missing.push("srs");
    if (!globalThis.NordicStorage) missing.push("storage");
    if (!globalThis.NordicMatch) missing.push("match");
    if (!globalThis.NordicAudio) missing.push("audio");
    if (!missing.length) return true;
    var app = document.getElementById("app");
    if (app) {
      app.innerHTML = '<main class="wrap"><p class="warning">The app files did not all load (' + esc(missing.join(", ")) + ").</p></main>";
    }
    return false;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function shuffle(list) {
    var copy = list.slice();
    var i;
    for (i = copy.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function thresholdText() {
    return String(Math.round(NordicSRS.PASS_THRESHOLD * 100)) + "%";
  }

  function todayString() {
    try {
      var debug = new URLSearchParams(location.search).get("debugDate");
      if (debug && NordicSRS.isIsoDate(debug)) return debug;
    } catch (err) {
      /* Ignore a broken query string and use the real date. */
    }
    return NordicSRS.formatDate(new Date());
  }

  function allCards() {
    var cards = [];
    NORDIC_CONTENT.units.forEach(function (unit) {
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
    NORDIC_CONTENT.units.forEach(function (unit) {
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
    if (!lesson || !lesson[mode]) return NordicStorage.emptyMode();
    return lesson[mode];
  }

  function modePassed(lessonId, mode) {
    var rec = modeRecord(lessonId, mode);
    return NordicSRS.meetsThreshold(rec.bestCorrect, rec.bestTotal);
  }

  function lessonComplete(lessonId) {
    return NordicStorage.MODES.every(function (mode) {
      return modePassed(lessonId, mode);
    });
  }

  function isUnlocked(index) {
    if (index <= 0) return true;
    return lessonComplete(flatLessons()[index - 1].lesson.id);
  }

  function passedModeCount(lessonId) {
    var count = 0;
    NordicStorage.MODES.forEach(function (mode) {
      if (modePassed(lessonId, mode)) count += 1;
    });
    return count;
  }

  function percent(correct, total) {
    if (!total) return 0;
    return Math.round((correct * 100) / total);
  }

  function computeStats() {
    var today = todayString();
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
      if (NordicSRS.isDue(state, today)) due += 1;
    });
    return {
      seen: seen,
      learning: learning,
      mastered: mastered,
      streak: progress.streak.count || 0,
      accuracy: answered ? percent(correct, answered) : null,
      due: due
    };
  }

  function dueCards() {
    var today = todayString();
    return allCards().filter(function (card) {
      return NordicSRS.isDue(progress.cards[card.id], today);
    });
  }

  function applyGrade(cardId, correct) {
    var today = todayString();
    var current = NordicStorage.getCard(progress, cardId);
    progress.cards[cardId] = NordicSRS.gradeCard(current, correct, today);
    progress.streak = NordicSRS.updateStreak(progress.streak, today);
    if (!NordicStorage.save(progress)) saveWarning = true;
  }

  function recordMode(lessonId, mode, correct, total) {
    if (!progress.lessons[lessonId]) progress.lessons[lessonId] = NordicStorage.emptyLesson();
    var lesson = progress.lessons[lessonId];
    NordicStorage.MODES.forEach(function (name) {
      if (!lesson[name]) lesson[name] = NordicStorage.emptyMode();
    });
    var prev = lesson[mode];
    if (prev.bestTotal === 0 || correct * prev.bestTotal > prev.bestCorrect * total) {
      prev.bestCorrect = correct;
      prev.bestTotal = total;
    }
    prev.attempts += 1;
    if (!NordicStorage.save(progress)) saveWarning = true;
  }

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
    extra.picked = null;
    extra.typedValue = "";
    extra.lastCorrect = null;
    extra.fuzzy = false;
    extra.results = [];
    extra.finished = false;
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
    if (NordicStorage.MODES.indexOf(route.mode) === -1) return false;
    if (session && session.kind === "lesson" && session.lessonId === route.lessonId && session.mode === route.mode && !session.finished) {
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

  function rememberTyped() {
    var input = document.getElementById("answer-input");
    if (input && session && session.mode === "type" && session.phase === "prompt") {
      session.typedValue = input.value;
    }
  }

  function reveal() {
    if (!session || session.mode !== "flashcard" || session.phase !== "prompt") return;
    session.phase = "revealed";
    render();
  }

  function gradeFlash(correct) {
    if (!session || session.mode !== "flashcard" || session.phase !== "revealed") return;
    var card = currentCard();
    session.results.push({
      id: card.id,
      correct: correct,
      expected: answerText(card, session.direction),
      given: null
    });
    applyGrade(card.id, correct);
    advance();
  }

  function setDirection(direction) {
    if (!session || session.phase !== "prompt") return;
    if (direction !== "sv-en" && direction !== "en-sv") return;
    if (session.direction === direction) return;
    rememberTyped();
    session.direction = direction;
    if (session.mode === "quiz") {
      session.choices = makeChoices(currentCard(), session.pool, direction);
    }
    render();
  }

  function pickChoice(index) {
    if (!session || session.mode !== "quiz" || session.phase !== "prompt") return;
    if (!session.choices || index < 0 || index >= session.choices.length) return;
    var card = currentCard();
    var expected = answerText(card, session.direction);
    var choice = session.choices[index];
    var correct = choice === expected;
    session.picked = index;
    session.lastCorrect = correct;
    session.fuzzy = false;
    session.results.push({ id: card.id, correct: correct, expected: expected, given: choice });
    applyGrade(card.id, correct);
    session.phase = "feedback";
    render();
  }

  function checkTyped() {
    if (!session || session.mode !== "type" || session.phase !== "prompt") return;
    var input = document.getElementById("answer-input");
    var value = input ? input.value : session.typedValue;
    var card = currentCard();
    var expected = answerText(card, session.direction);
    var correct = NordicMatch.answersMatch(value, expected);
    session.typedValue = value;
    session.lastCorrect = correct;
    session.fuzzy = correct && !NordicMatch.normalizedEqual(value, expected);
    session.results.push({ id: card.id, correct: correct, expected: expected, given: value });
    applyGrade(card.id, correct);
    session.phase = "feedback";
    render();
  }

  function continueCard() {
    if (!session || session.phase !== "feedback") return;
    advance();
  }

  function advance() {
    if (session.index + 1 >= session.cards.length) {
      completeSession();
      return;
    }
    session.index += 1;
    session.phase = "prompt";
    session.picked = null;
    session.typedValue = "";
    session.lastCorrect = null;
    session.fuzzy = false;
    session.choices = session.mode === "quiz" ? makeChoices(currentCard(), session.pool, session.direction) : null;
    render();
  }

  function completeSession() {
    var correct = 0;
    session.results.forEach(function (item) {
      if (item.correct) correct += 1;
    });
    var total = session.results.length;
    var wasComplete = session.kind === "lesson" && lessonComplete(session.lessonId);
    if (session.kind === "lesson") recordMode(session.lessonId, session.mode, correct, total);
    session.finished = true;
    lastScore = {
      kind: session.kind,
      lessonId: session.lessonId,
      lessonTitle: session.lessonTitle,
      mode: session.mode,
      correct: correct,
      total: total,
      passed: NordicSRS.meetsThreshold(correct, total),
      wasComplete: wasComplete,
      nowComplete: session.kind === "lesson" && lessonComplete(session.lessonId)
    };
    go("#/score");
  }

  function startReview() {
    if (!dueCards().length) return;
    session = null;
    if (location.hash === "#/review") render();
    else location.hash = "#/review";
  }

  function resetProgress() {
    var ok = window.confirm("Reset all Nordic Roots progress on this device? This cannot be undone.");
    if (!ok) return;
    progress = NordicStorage.reset();
    session = null;
    lastScore = null;
    saveWarning = false;
    go("#/");
  }

  function go(hash) {
    if (location.hash === hash) {
      render();
      return;
    }
    location.hash = hash;
  }

  function parseHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (raw.charAt(0) === "/") raw = raw.slice(1);
    var parts = raw.split("/").filter(Boolean).map(function (part) {
      try {
        return decodeURIComponent(part);
      } catch (err) {
        return part;
      }
    });
    if (!parts.length) return { name: "home" };
    if (parts[0] === "lesson" && parts[1]) return { name: "lesson", lessonId: parts[1] };
    if (parts[0] === "practice" && parts[1] && parts[2]) {
      return { name: "practice", lessonId: parts[1], mode: parts[2] };
    }
    if (parts[0] === "review") return { name: "review" };
    if (parts[0] === "score") return { name: "score" };
    return { name: "home" };
  }

  function mark() {
    return '<svg class="icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M16 5v22M5 16h22" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  }

  function unitIcon(unitId) {
    var paths = {
      greetings: '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M16 6v20M6 16h20" stroke="currentColor" stroke-width="1.5"/>',
      family: '<path d="M8 26V14L16 7l8 7v12H8z" fill="none" stroke="currentColor" stroke-width="1.5"/>',
      time: '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M16 16V8M16 16h6" stroke="currentColor" stroke-width="1.5"/>',
      food: '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 16h20" stroke="currentColor" stroke-width="1.5"/>',
      places: '<path d="M16 4l10 12-10 12L6 16 16 4z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
    };
    return '<svg class="icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' + (paths[unitId] || paths.greetings) + "</svg>";
  }

  function crumb(href, label) {
    return '<a class="crumb" href="' + href + '">' + mark() + "<span>" + esc(label) + "</span></a>";
  }

  function footerHtml() {
    return '<footer class="site-footer"><div class="wrap footer-inner">' +
      "<p>Progress stays in this browser.</p>" +
      '<button type="button" class="btn btn-ghost" data-action="reset">Reset progress</button>' +
      "</div></footer>";
  }

  function shell(body) {
    var warning = "";
    if (!persistable) {
      warning = '<p class="warning" role="status">This browser is not storing progress. Site data may be blocked.</p>';
    } else if (saveWarning) {
      warning = '<p class="warning" role="status">Progress could not be saved in this browser.</p>';
    }
    return '<a class="skip" href="#main">Skip to content</a>' +
      '<main id="main" tabindex="-1"><div class="wrap">' + warning + body + "</div></main>" +
      footerHtml();
  }

  function paint(html, title, focusSelector) {
    document.getElementById("app").innerHTML = html;
    document.title = title;
    if (!focusSelector) return;
    var el = document.querySelector(focusSelector);
    if (!el) return;
    el.focus();
    if (el.id === "answer-input" && typeof el.setSelectionRange === "function") {
      var end = el.value.length;
      el.setSelectionRange(end, end);
    }
  }

  function stat(label, value) {
    return '<div class="stat"><p class="stat-value">' + esc(value) + '</p><p class="stat-label">' + esc(label) + "</p></div>";
  }

  function pips(lessonId) {
    var html = '<span class="pips" aria-hidden="true">';
    NordicStorage.MODES.forEach(function (mode) {
      html += '<span class="pip' + (modePassed(lessonId, mode) ? " is-done" : "") + '"></span>';
    });
    return html + "</span>";
  }

  function lessonMeta(lessonId, locked) {
    if (locked) return "Locked";
    if (lessonComplete(lessonId)) return "Complete";
    var done = passedModeCount(lessonId);
    if (done > 0) return done + " of 3";
    return "Start";
  }

  function lessonRow(lesson, lessonIndex, globalIndex) {
    var locked = !isUnlocked(globalIndex);
    var inner = '<span class="lesson-index">' + pad(lessonIndex + 1) + "</span>" +
      '<span class="lesson-name">' + esc(lesson.title) + "</span>" +
      '<span class="lesson-meta">' + pips(lesson.id) + "<span>" + esc(lessonMeta(lesson.id, locked)) + "</span></span>";
    if (locked) return '<div class="lesson-row is-locked">' + inner + "</div>";
    return '<a class="lesson-row" href="#/lesson/' + esc(lesson.id) + '">' + inner + "</a>";
  }

  function homeHtml() {
    var numbers = computeStats();
    var flat = 0;
    var complete = 0;
    var units = "";
    NORDIC_CONTENT.units.forEach(function (unit, unitIndex) {
      var rows = "";
      unit.lessons.forEach(function (lesson, lessonIndex) {
        if (lessonComplete(lesson.id)) complete += 1;
        rows += lessonRow(lesson, lessonIndex, flat);
        flat += 1;
      });
      units += '<section class="unit"><div class="unit-head">' + unitIcon(unit.id) +
        '<div><p class="unit-kicker">Unit ' + pad(unitIndex + 1) + "</p><h2>" + esc(unit.title) + "</h2></div></div>" +
        '<div class="lesson-list">' + rows + "</div></section>";
    });
    var dueLabel = numbers.due === 1 ? "word on the schedule today" : "words on the schedule today";
    var dueNote = numbers.due === 0 ? "Nothing is due today." : dueLabel;
    return '<header class="masthead"><p class="eyebrow">' + mark() + "Swedish for beginners</p>" +
      '<h1 id="page-title" tabindex="-1">Nordic Roots</h1>' +
      '<p class="lede">One hundred beginner words across greetings, people, time, food, and places.</p>' +
      '<p class="quiet">' + complete + " of " + flat + " lessons complete.</p></header>" +
      '<div class="stack">' +
      '<section class="stats" aria-label="Progress">' +
      stat("Words seen", numbers.seen) +
      stat("Learning", numbers.learning) +
      stat("Mastered", numbers.mastered) +
      stat("Day streak", numbers.streak) +
      stat("Accuracy", numbers.accuracy == null ? "—" : numbers.accuracy + "%") +
      "</section>" +
      '<section class="review" aria-labelledby="review-heading" data-due="' + numbers.due + '">' +
      '<div><h2 id="review-heading">Review due</h2>' +
      '<p class="due-number" id="due-count">' + numbers.due + "</p>" +
      "<p>" + esc(dueNote) + "</p></div>" +
      '<button type="button" class="btn btn-primary" data-action="start-review"' + (numbers.due ? "" : " disabled") + ">Begin review</button>" +
      "</section>" +
      "<div><p class=\"hint\">The next lesson opens at " + thresholdText() + " in all three practices.</p>" + units + "</div>" +
      "</div>";
  }

  function modeStatusText(lessonId, mode) {
    var rec = modeRecord(lessonId, mode);
    if (!rec.attempts || !rec.bestTotal) return "Not tried";
    var label = modePassed(lessonId, mode) ? "Passed" : "Best";
    return label + " " + percent(rec.bestCorrect, rec.bestTotal) + "%";
  }

  function lessonHtml(found) {
    var lesson = found.lesson;
    var locked = !isUnlocked(found.index);
    var modes = "";
    if (!locked) {
      NordicStorage.MODES.forEach(function (mode) {
        var meta = MODE_META[mode];
        modes += '<a class="mode-card" href="#/practice/' + esc(lesson.id) + "/" + mode + '">' +
          '<span class="mode-name">' + esc(meta.label) + "</span>" +
          '<span class="mode-copy">' + esc(meta.copy) + "</span>" +
          '<span class="mode-status">' + esc(modeStatusText(lesson.id, mode)) + "</span></a>";
      });
    }
    var note = locked
      ? "This lesson opens after the previous one is passed at " + thresholdText() + " in each practice."
      : (lessonComplete(lesson.id)
        ? "This lesson is complete."
        : "Pass each practice at " + thresholdText() + " to open the next lesson.");
    return crumb("#/", "Nordic Roots") +
      '<p class="eyebrow">' + esc(found.unit.title) + "</p>" +
      '<h1 id="page-title" tabindex="-1">' + esc(lesson.title) + "</h1>" +
      '<p class="quiet">' + lesson.cards.length + " words</p>" +
      '<p class="hint">' + esc(note) + "</p>" +
      (locked ? "" : '<div class="mode-list">' + modes + "</div>");
  }

  function missingHtml() {
    return crumb("#/", "Nordic Roots") +
      '<h1 id="page-title" tabindex="-1">Lesson not found</h1>' +
      '<p class="hint">That lesson is not in this course.</p>' +
      '<p class="actions"><a class="btn btn-primary" href="#/">Home</a></p>';
  }

  function reviewEmptyHtml() {
    return crumb("#/", "Nordic Roots") +
      '<h1 id="page-title" tabindex="-1">Nothing due</h1>' +
      '<p class="hint">New words wait in the lessons. A review appears here once a card reaches its date.</p>' +
      '<p class="actions"><a class="btn btn-primary" href="#/">Home</a></p>';
  }

  function audioButton(card) {
    if (!card.audioUrl) return "";
    return '<button type="button" class="btn btn-ghost" data-action="play-audio" data-card="' + esc(card.id) + '">Play audio</button>';
  }

  function phoneticHtml(card, direction, phase) {
    var swedishVisible = direction === "sv-en" || phase !== "prompt";
    if (!swedishVisible) return "";
    return '<p class="phonetic">Sounds like <span>' + esc(card.phonetic) + "</span></p>";
  }

  function exampleHtml(card) {
    return '<figure class="example"><blockquote lang="sv">' + esc(card.exampleSv) + "</blockquote>" +
      '<figcaption lang="en">' + esc(card.exampleEn) + "</figcaption></figure>";
  }

  function directionControl() {
    function button(direction, label) {
      var pressed = session.direction === direction;
      var disabled = session.phase !== "prompt" ? " disabled" : "";
      return '<button type="button" data-action="set-direction" data-direction="' + direction + '" aria-pressed="' +
        (pressed ? "true" : "false") + '"' + disabled + ">" + esc(label) + "</button>";
    }
    return '<div class="segment" role="group" aria-label="Answer direction">' +
      button("sv-en", "Swedish → English") +
      button("en-sv", "English → Swedish") +
      "</div>";
  }

  function choiceHtml(card) {
    var expected = answerText(card, session.direction);
    var lang = answerLang(session.direction);
    var html = '<div class="choices" role="group" aria-label="Answers">';
    session.choices.forEach(function (choice, index) {
      var cls = "choice";
      if (session.phase === "feedback") {
        if (choice === expected) cls += " is-correct";
        else if (index === session.picked) cls += " is-wrong";
      }
      html += '<button type="button" class="' + cls + '" data-action="pick" data-index="' + index + '"' +
        (session.phase === "feedback" ? " disabled" : "") + ">" +
        '<span class="choice-key">' + (index + 1) + '</span><span lang="' + lang + '">' + esc(choice) + "</span></button>";
    });
    return html + "</div>";
  }

  function typeHtml() {
    if (session.phase === "feedback") return "";
    var label = session.direction === "en-sv" ? "Type the Swedish" : "Type the English";
    var lang = session.direction === "en-sv" ? "sv" : "en";
    return '<form class="type-form" data-form="type-answer" autocomplete="off">' +
      '<label for="answer-input">' + label + "</label>" +
      '<input id="answer-input" type="text" lang="' + lang + '" name="answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="' + esc(session.typedValue) + '">' +
      '<button type="submit" class="btn btn-primary">Check</button></form>';
  }

  function feedbackHtml(card) {
    if (session.phase !== "feedback") return "";
    var lang = answerLang(session.direction);
    var title = session.lastCorrect ? (session.fuzzy ? "Close enough" : "Correct") : "Not quite";
    var cls = session.lastCorrect ? "is-correct" : "is-wrong";
    var extra = "";
    if (session.mode === "type") {
      if (!session.lastCorrect && session.typedValue.trim()) {
        extra += "<p>You wrote: <span lang=\"" + lang + "\">" + esc(session.typedValue) + "</span></p>";
      } else if (!session.lastCorrect) {
        extra += "<p>You left this blank.</p>";
      }
      extra += '<p class="spelling">Correct spelling: <strong lang="' + lang + '">' + esc(answerText(card, session.direction)) + "</strong></p>";
    }
    return '<div id="feedback" class="feedback ' + cls + '" tabindex="-1" role="status"><p class="feedback-title">' + title + "</p>" + extra + "</div>";
  }

  function sessionHtml() {
    var card = currentCard();
    var direction = session.direction;
    var prompt = promptText(card, direction);
    var long = prompt.length > 16 ? " prompt-long" : "";
    var showAnswer = session.mode === "flashcard" && session.phase === "revealed";
    var showExample = showAnswer || session.phase === "feedback";
    var backHref = session.kind === "review" ? "#/" : "#/lesson/" + session.lessonId;
    var backLabel = session.kind === "review" ? "Nordic Roots" : session.lessonTitle;
    var eyebrow = session.kind === "review"
      ? "Review due"
      : MODE_META[session.mode].label;
    var actions = "";
    if (session.mode === "flashcard" && session.phase === "prompt") {
      actions = '<div class="actions"><button type="button" class="btn btn-primary" data-action="reveal">Show answer</button></div>';
    } else if (session.mode === "flashcard" && session.phase === "revealed") {
      actions = '<div class="actions actions-split">' +
        '<button type="button" class="btn btn-primary" data-action="grade" data-correct="1">Knew it</button>' +
        '<button type="button" class="btn btn-miss" data-action="grade" data-correct="0">Missed it</button></div>';
    } else if (session.phase === "feedback") {
      actions = '<div class="actions"><button type="button" class="btn btn-primary" data-action="continue">Continue</button></div>';
    }
    var width = Math.round(((session.index + 1) / session.cards.length) * 100);
    return crumb(backHref, backLabel) +
      '<div class="session-head"><p class="eyebrow">' + esc(eyebrow) + "</p>" +
      '<p class="progress-label">Card ' + (session.index + 1) + " of " + session.cards.length + "</p></div>" +
      '<div class="bar" role="presentation"><span style="width:' + width + '%"></span></div>' +
      directionControl() +
      '<div class="card">' +
      '<h1 id="page-title" class="prompt' + long + '" lang="' + promptLang(direction) + '" tabindex="-1">' + esc(prompt) + "</h1>" +
      phoneticHtml(card, direction, session.phase) +
      (showAnswer ? '<p class="answer" lang="' + answerLang(direction) + '">' + esc(answerText(card, direction)) + "</p>" : "") +
      (showExample ? exampleHtml(card) : "") +
      audioButton(card) +
      (session.mode === "quiz" ? choiceHtml(card) : "") +
      (session.mode === "type" ? typeHtml() : "") +
      feedbackHtml(card) +
      actions +
      "</div>" +
      '<p class="hint">' + esc(HINTS[session.mode]) + "</p>";
  }

  function nextLessonId(lessonId) {
    var list = flatLessons();
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i].lesson.id === lessonId) {
        return list[i + 1] ? list[i + 1].lesson.id : null;
      }
    }
    return null;
  }

  function scoreMessage() {
    if (lastScore.kind === "review") return "Those cards are back on the schedule.";
    if (!lastScore.passed) return "This practice needs " + thresholdText() + ".";
    if (lastScore.nowComplete && !lastScore.wasComplete) {
      return nextLessonId(lastScore.lessonId) ? "Next lesson unlocked." : "Every lesson is complete.";
    }
    if (lastScore.nowComplete) return "This lesson is already complete.";
    return "Pass each practice at " + thresholdText() + " to unlock the next lesson.";
  }

  function scoreHtml() {
    var modeLabel = lastScore.kind === "review" ? "Review due" : MODE_META[lastScore.mode].label;
    var heading = lastScore.passed ? "Passed" : "Not yet";
    var summary = "";
    if (lastScore.kind === "lesson") {
      summary = '<ul class="mode-summary">';
      NordicStorage.MODES.forEach(function (mode) {
        var current = mode === lastScore.mode ? ' aria-current="true"' : "";
        summary += "<li" + current + "><span>" + esc(MODE_META[mode].label) + "</span><span>" +
          esc(modeStatusText(lastScore.lessonId, mode)) + "</span></li>";
      });
      summary += "</ul>";
    }
    var nextId = lastScore.kind === "lesson" ? nextLessonId(lastScore.lessonId) : null;
    var buttons = "";
    if (lastScore.kind === "lesson" && lastScore.nowComplete && nextId) {
      buttons += '<a class="btn btn-primary" href="#/lesson/' + esc(nextId) + '">Next lesson</a>';
    }
    if (lastScore.kind === "lesson") {
      var againClass = lastScore.nowComplete && nextId ? "btn btn-secondary" : "btn btn-primary";
      buttons += '<a class="' + againClass + '" href="#/practice/' + esc(lastScore.lessonId) + "/" + lastScore.mode + '">Try again</a>';
      buttons += '<a class="btn btn-ghost" href="#/lesson/' + esc(lastScore.lessonId) + '">Back to lesson</a>';
    } else {
      buttons += '<a class="btn btn-primary" href="#/">Home</a>';
    }
    var crumbHref = lastScore.kind === "lesson" ? "#/lesson/" + lastScore.lessonId : "#/";
    var crumbLabel = lastScore.kind === "lesson" ? lastScore.lessonTitle : "Nordic Roots";
    return crumb(crumbHref, crumbLabel) +
      '<div class="score" data-passed="' + (lastScore.passed ? "true" : "false") + '">' +
      '<p class="eyebrow">' + esc(modeLabel) + "</p>" +
      '<h1 id="page-title" tabindex="-1">' + heading + "</h1>" +
      '<p class="score-value">' + percent(lastScore.correct, lastScore.total) + "%</p>" +
      '<p class="score-detail">' + lastScore.correct + " of " + lastScore.total + "</p>" +
      '<p class="hint">' + esc(scoreMessage()) + "</p>" +
      summary +
      '<div class="actions actions-inline">' + buttons + "</div></div>";
  }

  function render() {
    var route = parseHash();
    document.body.setAttribute("data-view", route.name);
    if (route.name === "lesson") {
      var found = findLesson(route.lessonId);
      if (!found) {
        paint(shell(missingHtml()), "Not found · Nordic Roots", "#page-title");
        return;
      }
      paint(shell(lessonHtml(found)), found.lesson.title + " · Nordic Roots", "#page-title");
      return;
    }
    if (route.name === "practice") {
      var lesson = findLesson(route.lessonId);
      if (!lesson) {
        paint(shell(missingHtml()), "Not found · Nordic Roots", "#page-title");
        return;
      }
      if (NordicStorage.MODES.indexOf(route.mode) === -1) {
        go("#/lesson/" + lesson.lesson.id);
        return;
      }
      if (!isUnlocked(lesson.index)) {
        paint(shell(lessonHtml(lesson)), lesson.lesson.title + " · Nordic Roots", "#page-title");
        return;
      }
      if (!ensureSession(route)) {
        paint(shell(lessonHtml(lesson)), lesson.lesson.title + " · Nordic Roots", "#page-title");
        return;
      }
      var focus = "#page-title";
      if (session.mode === "type" && session.phase === "prompt") focus = "#answer-input";
      else if (session.phase === "feedback") focus = "#feedback";
      var card = currentCard();
      paint(shell(sessionHtml()), promptText(card, session.direction) + " · Nordic Roots", focus);
      return;
    }
    if (route.name === "review") {
      if (!ensureSession(route)) {
        paint(shell(reviewEmptyHtml()), "Review due · Nordic Roots", "#page-title");
        return;
      }
      var reviewFocus = session.phase === "revealed" || session.phase === "prompt" ? "#page-title" : "#feedback";
      if (session.mode === "flashcard") reviewFocus = "#page-title";
      paint(shell(sessionHtml()), "Review due · Nordic Roots", reviewFocus);
      return;
    }
    if (route.name === "score") {
      if (!lastScore) {
        go("#/");
        return;
      }
      paint(shell(scoreHtml()), "Score · Nordic Roots", "#page-title");
      return;
    }
    paint(shell(homeHtml()), "Nordic Roots", "#page-title");
  }

  function onClick(event) {
    var node = event.target.closest("[data-action]");
    if (!node) return;
    var action = node.getAttribute("data-action");
    if (action === "reset") {
      event.preventDefault();
      resetProgress();
    } else if (action === "start-review") {
      event.preventDefault();
      startReview();
    } else if (action === "reveal") {
      event.preventDefault();
      reveal();
    } else if (action === "grade") {
      event.preventDefault();
      gradeFlash(node.getAttribute("data-correct") === "1");
    } else if (action === "set-direction") {
      event.preventDefault();
      setDirection(node.getAttribute("data-direction"));
    } else if (action === "pick") {
      event.preventDefault();
      pickChoice(Number(node.getAttribute("data-index")));
    } else if (action === "continue") {
      event.preventDefault();
      continueCard();
    } else if (action === "play-audio") {
      event.preventDefault();
      NordicAudio.playAudio(findCard(node.getAttribute("data-card")));
    }
  }

  function onSubmit(event) {
    if (event.target && event.target.getAttribute("data-form") === "type-answer") {
      event.preventDefault();
      checkTyped();
    }
  }

  function onKey(event) {
    if (!session || session.finished) return;
    var route = parseHash();
    if (route.name !== "practice" && route.name !== "review") return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "button" || tag === "a" || tag === "select") return;
    if ((event.key === " " || event.key === "Enter") && session.mode === "flashcard" && session.phase === "prompt") {
      event.preventDefault();
      reveal();
      return;
    }
    if (session.mode === "flashcard" && session.phase === "revealed") {
      if (event.key === "k" || event.key === "K" || event.key === "1") {
        event.preventDefault();
        gradeFlash(true);
      } else if (event.key === "m" || event.key === "M" || event.key === "2") {
        event.preventDefault();
        gradeFlash(false);
      }
      return;
    }
    if (session.mode === "quiz" && session.phase === "prompt" && event.key >= "1" && event.key <= "4") {
      event.preventDefault();
      pickChoice(Number(event.key) - 1);
      return;
    }
    if (session.mode === "type" && session.phase === "prompt" && event.key === "Enter") {
      event.preventDefault();
      checkTyped();
      return;
    }
    if (session.phase === "feedback" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      continueCard();
    }
  }

  function init() {
    if (!globalsReady()) return;
    var loaded = NordicStorage.load();
    progress = loaded.state;
    persistable = loaded.persistable !== false;
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", render);
    if (!location.hash) history.replaceState(null, "", "#/");
    render();
    if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
