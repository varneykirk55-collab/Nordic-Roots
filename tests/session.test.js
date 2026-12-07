"use strict";

var storage = require("../js/storage.js");
var srs = require("../js/srs.js");
var match = require("../js/match.js");
var sessions = require("../js/session.js");
var passed = 0;
var failed = 0;

function assert(condition, message) {
  if (condition) {
    passed += 1;
    return;
  }
  failed += 1;
  console.error("FAIL: " + message);
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    passed += 1;
    return;
  }
  failed += 1;
  console.error("FAIL: " + message + " (expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual) + ")");
}

function memory(initial) {
  var data = Object.assign({}, initial || {});
  return {
    getItem: function (key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem: function (key, value) {
      data[key] = String(value);
    },
    removeItem: function (key) {
      delete data[key];
    }
  };
}

function card(id, swedish, english) {
  return {
    id: id,
    swedish: swedish,
    english: english,
    phonetic: "sound",
    exampleSv: swedish + " här",
    exampleEn: english + " here",
    audioUrl: ""
  };
}

function course() {
  return {
    units: [
      {
        id: "greetings",
        title: "Greetings",
        lessons: [
          {
            id: "hello",
            title: "Hello",
            cards: [
              card("c1", "förlåt", "sorry"),
              card("c2", "god morgon", "good morning"),
              card("c3", "hej", "hello")
            ]
          },
          {
            id: "next",
            title: "Next",
            cards: [card("c4", "ja", "yes")]
          }
        ]
      }
    ]
  };
}

function open(store, content) {
  var model = sessions.create({
    content: content || course(),
    srs: srs,
    storage: storage,
    match: match,
    store: store,
    today: function () { return "2026-06-01"; },
    random: function () { return 0.999999; }
  });
  model.load({ state: storage.emptyState(), persistable: true });
  return model;
}

function saved(store) {
  return JSON.parse(store.getItem(storage.KEY));
}

function typeEnglishLenient() {
  var store = memory();
  var model = open(store);
  var view = model.prepare({ name: "practice", lessonId: "hello", mode: "type" });
  assertEqual(view.name, "practice", "type practice opens");
  assertEqual(model.getSession().direction, "en-sv", "type starts English to Swedish");
  assert(model.setDirection("sv-en"), "direction switches");
  assertEqual(model.getSession().direction, "sv-en", "Swedish to English sticks");

  var sorry = model.checkTyped("Sorry!");
  assert(sorry && sorry.render, "english case and punctuation renders feedback");
  assert(model.getSession().lastCorrect, "Sorry! matches sorry");
  assert(!model.getSession().fuzzy, "punctuation is an exact normalized match");
  model.continueCard();
  assertEqual(model.getSession().direction, "sv-en", "direction survives the next card");

  model.checkTyped("good mornin");
  assert(model.getSession().lastCorrect, "a small English typo matches");
  assert(model.getSession().fuzzy, "the English typo is marked close enough");
  model.continueCard();

  model.checkTyped("hey");
  assert(!model.getSession().lastCorrect, "a different short English word is wrong");
  model.continueCard();
  var offer = model.getSession();
  assertEqual(offer.phase, "retry-offer", "a miss offers a retry instead of the score");
  assertEqual(offer.missed.length, 1, "only the missed card is offered");
  assertEqual(offer.missed[0].id, "c3", "the missed card is hello");
  assert(!saved(store).lessons.hello, "the lesson score waits for the score screen");
  assertEqual(saved(store).cards.c3.incorrectCount, 1, "the first miss is already on the schedule");

  assert(!model.setDirection("en-sv"), "direction does not change on the retry offer");
  var score = model.skipRetry();
  assertEqual(score.navigate, "#/score", "skip opens the score");
  var last = model.getLastScore();
  assertEqual(last.correct, 2, "score counts the first try only");
  assertEqual(last.total, 3, "score total is the first deck");
  assert(!last.retried, "skip is not a retry");
  assertEqual(saved(store).lessons.hello.type.bestCorrect, 2, "saved percent is the first try");
  assertEqual(saved(store).lessons.hello.type.attempts, 1, "one attempt is recorded");
  assertEqual(saved(store).cards.c3.incorrectCount, 1, "skip does not grade again");
}

function typeSwedishLenientAndRetry() {
  var store = memory();
  var model = open(store);
  model.prepare({ name: "practice", lessonId: "hello", mode: "type" });
  assertEqual(model.getSession().direction, "en-sv", "swedish answers are the default direction");

  model.checkTyped("forlat!");
  assert(model.getSession().lastCorrect, "å and punctuation match Swedish");
  assert(!model.getSession().fuzzy, "folded diacritics are exact");
  model.continueCard();

  model.checkTyped("nope");
  assert(!model.getSession().lastCorrect, "wrong Swedish is a miss");
  model.continueCard();

  model.checkTyped("Hej");
  assert(model.getSession().lastCorrect, "Swedish case is lenient");
  var done = model.continueCard();
  assert(done && done.render, "misses stop on the retry offer");
  assertEqual(model.getSession().phase, "retry-offer", "retry offer before the score");
  var before = saved(store);
  assertEqual(before.cards.c1.correctCount, 1, "first Swedish success is stored");
  assertEqual(before.cards.c2.incorrectCount, 1, "first Swedish miss is stored");
  assertEqual(before.streak.count, 1, "streak is written on the first pass");

  var started = model.startRetry();
  assert(started && started.render, "retry starts");
  var retry = model.getSession();
  assertEqual(retry.round, "retry", "round is practice");
  assertEqual(retry.cards.length, 1, "retry contains only the miss");
  assertEqual(retry.cards[0].id, "c2", "retry card is god morgon");
  assertEqual(retry.direction, "en-sv", "direction persists into the retry");

  model.checkTyped("god morgon");
  assert(model.getSession().lastCorrect, "retry can be answered");
  var score = model.continueCard();
  assertEqual(score.navigate, "#/score", "finishing the retry opens the score");
  var last = model.getLastScore();
  assertEqual(last.correct, 2, "retry success does not raise the score");
  assertEqual(last.total, 3, "retry does not add cards to the total");
  assert(last.retried, "score remembers that a retry happened");
  var after = saved(store);
  assertEqual(after.cards.c2.incorrectCount, 1, "retry does not grade the miss again");
  assertEqual(after.cards.c2.correctCount, 0, "retry success is not an SRS success");
  assertEqual(after.streak.count, 1, "retry does not move the streak");
  assertEqual(after.lessons.hello.type.bestCorrect, 2, "lesson best is the first pass");
  assertEqual(after.lessons.hello.type.attempts, 1, "retry is not a second attempt");
}

function perfectRun() {
  var model = open(memory());
  model.prepare({ name: "practice", lessonId: "hello", mode: "type" });
  var result = null;
  ["förlåt", "god morgon", "hej"].forEach(function (answer) {
    model.checkTyped(answer);
    result = model.continueCard();
  });
  assertEqual(result.navigate, "#/score", "no misses go straight to the score");
  assert(!model.getSession() || model.getSession().phase !== "retry-offer", "retry offer stays hidden");
  assertEqual(model.getLastScore().correct, 3, "three first-try successes");
  assert(!model.getLastScore().retried, "no retry flag");
}

function quizDirection() {
  var model = open(memory());
  model.prepare({ name: "practice", lessonId: "hello", mode: "quiz" });
  assertEqual(model.getSession().direction, "sv-en", "quiz starts Swedish to English");
  assertEqual(model.getSession().choices[model.getSession().choices.length - 1], "sorry", "choices include the English answer");
  model.setDirection("en-sv");
  assertEqual(model.getSession().direction, "en-sv", "quiz direction changes");
  var choices = model.getSession().choices;
  assertEqual(choices[choices.length - 1], "förlåt", "choices follow the Swedish answer");
  var index = choices.indexOf("förlåt");
  model.pickChoice(index);
  assert(model.getSession().lastCorrect, "the Swedish choice is correct");
  assertEqual(model.getProgress().cards.c1.correctCount, 1, "quiz grades the first pick");
}

function flashRetryDoesNotGradeTwice() {
  var store = memory();
  var model = open(store);
  model.prepare({ name: "practice", lessonId: "hello", mode: "flashcard" });
  model.reveal();
  model.gradeFlash(false);
  model.reveal();
  model.gradeFlash(true);
  model.reveal();
  var offer = model.gradeFlash(true);
  assert(offer && offer.render, "one flash miss offers a retry");
  assertEqual(saved(store).cards.c1.incorrectCount, 1, "flash miss is stored once");
  model.startRetry();
  model.reveal();
  var score = model.gradeFlash(true);
  assertEqual(score.navigate, "#/score", "flash retry ends on the score");
  assertEqual(model.getLastScore().correct, 2, "flash score ignores the retry");
  assertEqual(saved(store).cards.c1.incorrectCount, 1, "knowing it on retry does not clear the miss");
  assertEqual(saved(store).cards.c1.correctCount, 0, "retry knew-it is not a success count");
}

function reviewRetry() {
  var store = memory();
  var model = open(store);
  model.getProgress().cards.c1 = {
    state: "learning",
    successStreak: 0,
    intervalDays: 1,
    nextReview: "2026-06-01",
    correctCount: 0,
    incorrectCount: 1
  };
  var view = model.prepare({ name: "review" });
  assertEqual(view.name, "review", "due card opens review");
  model.reveal();
  var offer = model.gradeFlash(false);
  assert(offer && offer.render, "a missed review offers a retry");
  assertEqual(saved(store).cards.c1.incorrectCount, 2, "the review miss updates SRS");
  model.startRetry();
  model.reveal();
  model.gradeFlash(true);
  assertEqual(saved(store).cards.c1.incorrectCount, 2, "review retry does not grade again");
  assertEqual(model.getLastScore().correct, 0, "review score is the first miss");
  assertEqual(model.getLastScore().kind, "review", "score stays a review");
}

function finishDeck(model, mode) {
  var guard = 0;
  while (guard < 12) {
    guard += 1;
    var session = model.getSession();
    if (!session || session.finished) return;
    if (mode === "flashcard") {
      if (session.phase === "prompt") model.reveal();
      var graded = model.gradeFlash(true);
      if (graded && graded.navigate) return;
    } else if (mode === "quiz") {
      var text = model.textFor(model.currentCard(), session.direction);
      model.pickChoice(session.choices.indexOf(text.answer));
      var next = model.continueCard();
      if (next && next.navigate) return;
    } else {
      var answer = model.textFor(model.currentCard(), session.direction).answer;
      model.checkTyped(answer);
      var done = model.continueCard();
      if (done && done.navigate) return;
    }
  }
}

function unlocksNextLesson() {
  var model = open(memory());
  var locked = model.prepare({ name: "practice", lessonId: "next", mode: "type" });
  assertEqual(locked.name, "lesson", "the next lesson starts locked");
  ["flashcard", "quiz", "type"].forEach(function (mode) {
    model.prepare({ name: "practice", lessonId: "hello", mode: mode });
    finishDeck(model, mode);
    assert(model.getLastScore() && model.getLastScore().passed, mode + " passes on the first try");
  });
  var openNext = model.prepare({ name: "practice", lessonId: "next", mode: "flashcard" });
  assertEqual(openNext.name, "practice", "passing every mode unlocks the next lesson");
}

function exportJson() {
  var empty = storage.emptyState();
  var pretty = sessions.formatProgress(null, empty);
  var parsed = JSON.parse(pretty);
  assertEqual(parsed.version, 1, "empty export keeps version 1");
  assertEqual(Object.keys(parsed.cards).length, 0, "empty export has no cards");
  assert(pretty.indexOf("\n") > 0, "export is pretty-printed");
  assertEqual(sessions.EXPORT_FILENAME, "nordic-roots-progress.json", "export filename");

  var compact = JSON.stringify({
    version: 1,
    cards: { c1: { state: "learning", correctCount: 1 } },
    lessons: {},
    streak: { count: 1, lastReviewDate: "2026-06-01" }
  });
  var fromStore = JSON.parse(sessions.formatProgress(compact, empty));
  assertEqual(fromStore.cards.c1.correctCount, 1, "export uses the stored value");
  assertEqual(fromStore.streak.count, 1, "export keeps the stored streak");

  var recovered = JSON.parse(sessions.formatProgress("{not json", empty));
  assertEqual(recovered.version, 1, "unreadable storage falls back to memory");
  assertEqual(Object.keys(recovered.cards).length, 0, "fallback is the empty course");
  var blank = JSON.parse(sessions.formatProgress("   ", empty));
  assertEqual(blank.version, 1, "blank storage falls back to memory");
}

typeEnglishLenient();
typeSwedishLenientAndRetry();
perfectRun();
quizDirection();
flashRetryDoesNotGradeTwice();
reviewRetry();
unlocksNextLesson();
exportJson();

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("Session tests passed (" + passed + ")");
