(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NordicRenderer = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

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

  function percent(correct, total) {
    if (!total) return 0;
    return Math.round((correct * 100) / total);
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
      '<div class="footer-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="export">Export progress</button>' +
      '<button type="button" class="btn btn-ghost" data-action="reset">Reset progress</button>' +
      "</div></div></footer>";
  }

  function shell(model, body) {
    var flags = model.flags();
    var warning = "";
    if (!flags.persistable) {
      warning = '<p class="warning" role="status">This browser is not storing progress. Site data may be blocked.</p>';
    } else if (flags.saveWarning) {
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

  function pips(model, lessonId) {
    var html = '<span class="pips" aria-hidden="true">';
    NordicStorage.MODES.forEach(function (mode) {
      html += '<span class="pip' + (model.modePassed(lessonId, mode) ? " is-done" : "") + '"></span>';
    });
    return html + "</span>";
  }

  function lessonMeta(model, lessonId, locked) {
    if (locked) return "Locked";
    if (model.lessonComplete(lessonId)) return "Complete";
    var done = model.passedModeCount(lessonId);
    if (done > 0) return done + " of 3";
    return "Start";
  }

  function lessonRow(model, lesson, lessonIndex, globalIndex) {
    var locked = !model.isUnlocked(globalIndex);
    var inner = '<span class="lesson-index">' + pad(lessonIndex + 1) + "</span>" +
      '<span class="lesson-name">' + esc(lesson.title) + "</span>" +
      '<span class="lesson-meta">' + pips(model, lesson.id) + "<span>" + esc(lessonMeta(model, lesson.id, locked)) + "</span></span>";
    if (locked) return '<div class="lesson-row is-locked">' + inner + "</div>";
    return '<a class="lesson-row" href="#/lesson/' + esc(lesson.id) + '">' + inner + "</a>";
  }

  function homeHtml(model) {
    var numbers = model.computeStats();
    var flat = 0;
    var complete = 0;
    var units = "";
    model.units().forEach(function (unit, unitIndex) {
      var rows = "";
      unit.lessons.forEach(function (lesson, lessonIndex) {
        if (model.lessonComplete(lesson.id)) complete += 1;
        rows += lessonRow(model, lesson, lessonIndex, flat);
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
      "<div><p class=\"hint\">The next lesson opens at " + model.thresholdText() + " in all three practices.</p>" + units + "</div>" +
      "</div>";
  }

  function modeStatusText(model, lessonId, mode) {
    var rec = model.modeRecord(lessonId, mode);
    if (!rec.attempts || !rec.bestTotal) return "Not tried";
    var label = model.modePassed(lessonId, mode) ? "Passed" : "Best";
    return label + " " + percent(rec.bestCorrect, rec.bestTotal) + "%";
  }

  function lessonHtml(model, found) {
    var lesson = found.lesson;
    var locked = !model.isUnlocked(found.index);
    var modes = "";
    if (!locked) {
      NordicStorage.MODES.forEach(function (mode) {
        var meta = MODE_META[mode];
        modes += '<a class="mode-card" href="#/practice/' + esc(lesson.id) + "/" + mode + '">' +
          '<span class="mode-name">' + esc(meta.label) + "</span>" +
          '<span class="mode-copy">' + esc(meta.copy) + "</span>" +
          '<span class="mode-status">' + esc(modeStatusText(model, lesson.id, mode)) + "</span></a>";
      });
    }
    var note = locked
      ? "This lesson opens after the previous one is passed at " + model.thresholdText() + " in each practice."
      : (model.lessonComplete(lesson.id)
        ? "This lesson is complete."
        : "Pass each practice at " + model.thresholdText() + " to open the next lesson.");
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

  function directionControl(session) {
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

  function choiceHtml(session, card, text) {
    var html = '<div class="choices" role="group" aria-label="Answers">';
    session.choices.forEach(function (choice, index) {
      var cls = "choice";
      if (session.phase === "feedback") {
        if (choice === text.answer) cls += " is-correct";
        else if (index === session.picked) cls += " is-wrong";
      }
      html += '<button type="button" class="' + cls + '" data-action="pick" data-index="' + index + '"' +
        (session.phase === "feedback" ? " disabled" : "") + ">" +
        '<span class="choice-key">' + (index + 1) + '</span><span lang="' + text.answerLang + '">' + esc(choice) + "</span></button>";
    });
    return html + "</div>";
  }

  function typeHtml(session) {
    if (session.phase === "feedback") return "";
    var label = session.direction === "en-sv" ? "Type the Swedish" : "Type the English";
    var lang = session.direction === "en-sv" ? "sv" : "en";
    return '<form class="type-form" data-form="type-answer" autocomplete="off">' +
      '<label for="answer-input">' + label + "</label>" +
      '<input id="answer-input" type="text" lang="' + lang + '" name="answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="' + esc(session.typedValue) + '">' +
      '<button type="submit" class="btn btn-primary">Check</button></form>';
  }

  function feedbackHtml(session, card, text) {
    if (session.phase !== "feedback") return "";
    var title = session.lastCorrect ? (session.fuzzy ? "Close enough" : "Correct") : "Not quite";
    var cls = session.lastCorrect ? "is-correct" : "is-wrong";
    var extra = "";
    if (session.mode === "type") {
      if (!session.lastCorrect && session.typedValue.trim()) {
        extra += "<p>You wrote: <span lang=\"" + text.answerLang + "\">" + esc(session.typedValue) + "</span></p>";
      } else if (!session.lastCorrect) {
        extra += "<p>You left this blank.</p>";
      }
      extra += '<p class="spelling">Correct spelling: <strong lang="' + text.answerLang + '">' + esc(text.answer) + "</strong></p>";
    }
    return '<div id="feedback" class="feedback ' + cls + '" tabindex="-1" role="status"><p class="feedback-title">' + title + "</p>" + extra + "</div>";
  }

  function hintText(session) {
    if (session.mode === "type" && session.direction === "sv-en") {
      return "Case and punctuation are ignored. Small typos still count. Enter checks.";
    }
    return HINTS[session.mode];
  }

  function retryOfferHtml(session) {
    var missed = session.missed.length;
    var total = session.results.length;
    var backHref = session.kind === "review" ? "#/" : "#/lesson/" + session.lessonId;
    var backLabel = session.kind === "review" ? "Nordic Roots" : session.lessonTitle;
    var noun = missed === 1 ? "card" : "cards";
    var eyebrow = session.kind === "review" ? "Review due" : MODE_META[session.mode].label;
    return crumb(backHref, backLabel) +
      '<div class="card" data-screen="retry-offer">' +
      '<p class="eyebrow">' + esc(eyebrow) + "</p>" +
      '<h1 id="page-title" class="retry-title" tabindex="-1">Retry missed cards?</h1>' +
      '<p class="lede">' + missed + " " + noun + " of " + total + ".</p>" +
      '<p class="hint">Only those cards, in the same direction. This round is practice: the score and the review schedule stay on the first try.</p>' +
      '<div class="actions">' +
      '<button type="button" class="btn btn-primary" data-action="retry-missed">Retry missed cards</button>' +
      '<button type="button" class="btn btn-ghost" data-action="skip-retry">Skip to score</button>' +
      "</div></div>";
  }

  function sessionHtml(model) {
    var session = model.getSession();
    if (session.phase === "retry-offer") return retryOfferHtml(session);
    var card = model.currentCard();
    var text = model.textFor(card, session.direction);
    var long = text.prompt.length > 16 ? " prompt-long" : "";
    var showAnswer = session.mode === "flashcard" && session.phase === "revealed";
    var showExample = showAnswer || session.phase === "feedback";
    var backHref = session.kind === "review" ? "#/" : "#/lesson/" + session.lessonId;
    var backLabel = session.kind === "review" ? "Nordic Roots" : session.lessonTitle;
    var eyebrow = session.round === "retry"
      ? "Retry · practice only"
      : (session.kind === "review" ? "Review due" : MODE_META[session.mode].label);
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
    var practiceNote = session.round === "retry"
      ? '<p class="quiet">Practice only. This round does not change your score.</p>'
      : "";
    return crumb(backHref, backLabel) +
      '<div class="session-head"><p class="eyebrow">' + esc(eyebrow) + "</p>" +
      '<p class="progress-label">Card ' + (session.index + 1) + " of " + session.cards.length + "</p></div>" +
      '<div class="bar" role="presentation"><span style="width:' + width + '%"></span></div>' +
      practiceNote +
      directionControl(session) +
      '<div class="card">' +
      '<h1 id="page-title" class="prompt' + long + '" lang="' + text.promptLang + '" tabindex="-1">' + esc(text.prompt) + "</h1>" +
      phoneticHtml(card, session.direction, session.phase) +
      (showAnswer ? '<p class="answer" lang="' + text.answerLang + '">' + esc(text.answer) + "</p>" : "") +
      (showExample ? exampleHtml(card) : "") +
      audioButton(card) +
      (session.mode === "quiz" ? choiceHtml(session, card, text) : "") +
      (session.mode === "type" ? typeHtml(session) : "") +
      feedbackHtml(session, card, text) +
      actions +
      "</div>" +
      '<p class="hint">' + esc(hintText(session)) + "</p>";
  }

  function practiceFocus(session) {
    if (!session || session.phase === "retry-offer") return "#page-title";
    if (session.mode === "type" && session.phase === "prompt") return "#answer-input";
    if (session.phase === "feedback") return "#feedback";
    return "#page-title";
  }

  function scoreMessage(model, lastScore) {
    if (lastScore.kind === "review") return "Those cards are back on the schedule.";
    if (!lastScore.passed) return "This practice needs " + model.thresholdText() + ".";
    if (lastScore.nowComplete && !lastScore.wasComplete) {
      return model.nextLessonId(lastScore.lessonId) ? "Next lesson unlocked." : "Every lesson is complete.";
    }
    if (lastScore.nowComplete) return "This lesson is already complete.";
    return "Pass each practice at " + model.thresholdText() + " to unlock the next lesson.";
  }

  function scoreHtml(model) {
    var lastScore = model.getLastScore();
    var modeLabel = lastScore.kind === "review" ? "Review due" : MODE_META[lastScore.mode].label;
    var heading = lastScore.passed ? "Passed" : "Not yet";
    var summary = "";
    if (lastScore.kind === "lesson") {
      summary = '<ul class="mode-summary">';
      NordicStorage.MODES.forEach(function (mode) {
        var current = mode === lastScore.mode ? ' aria-current="true"' : "";
        summary += "<li" + current + "><span>" + esc(MODE_META[mode].label) + "</span><span>" +
          esc(modeStatusText(model, lastScore.lessonId, mode)) + "</span></li>";
      });
      summary += "</ul>";
    }
    var nextId = lastScore.kind === "lesson" ? model.nextLessonId(lastScore.lessonId) : null;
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
    var retryNote = lastScore.retried
      ? '<p class="quiet">This score is the first try. The retry was practice only.</p>'
      : "";
    return crumb(crumbHref, crumbLabel) +
      '<div class="score" data-passed="' + (lastScore.passed ? "true" : "false") + '">' +
      '<p class="eyebrow">' + esc(modeLabel) + "</p>" +
      '<h1 id="page-title" tabindex="-1">' + heading + "</h1>" +
      '<p class="score-value">' + percent(lastScore.correct, lastScore.total) + "%</p>" +
      '<p class="score-detail">' + lastScore.correct + " of " + lastScore.total + "</p>" +
      '<p class="hint">' + esc(scoreMessage(model, lastScore)) + "</p>" +
      retryNote +
      summary +
      '<div class="actions actions-inline">' + buttons + "</div></div>";
  }

  function paintView(model, view) {
    if (view.name === "missing") {
      paint(shell(model, missingHtml()), "Not found · Nordic Roots", "#page-title");
      return;
    }
    if (view.name === "lesson") {
      var found = model.findLesson(view.lessonId);
      paint(shell(model, lessonHtml(model, found)), found.lesson.title + " · Nordic Roots", "#page-title");
      return;
    }
    if (view.name === "practice") {
      var session = model.getSession();
      var title = session.phase === "retry-offer"
        ? "Retry missed cards · Nordic Roots"
        : model.textFor(model.currentCard(), session.direction).prompt + " · Nordic Roots";
      paint(shell(model, sessionHtml(model)), title, practiceFocus(session));
      return;
    }
    if (view.name === "review") {
      var reviewSession = model.getSession();
      var reviewTitle = reviewSession.phase === "retry-offer"
        ? "Retry missed cards · Nordic Roots"
        : "Review due · Nordic Roots";
      paint(shell(model, sessionHtml(model)), reviewTitle, "#page-title");
      return;
    }
    if (view.name === "review-empty") {
      paint(shell(model, reviewEmptyHtml()), "Review due · Nordic Roots", "#page-title");
      return;
    }
    if (view.name === "score") {
      paint(shell(model, scoreHtml(model)), "Score · Nordic Roots", "#page-title");
      return;
    }
    paint(shell(model, homeHtml(model)), "Nordic Roots", "#page-title");
  }

  return {
    paintView: paintView
  };
});
