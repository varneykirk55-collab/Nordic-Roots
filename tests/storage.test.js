"use strict";

var storage = require("../js/storage.js");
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
    },
    dump: function () {
      return data;
    }
  };
}

assertEqual(storage.KEY, "nordicRootsProgress", "storage key");
assertEqual(storage.VERSION, 1, "schema version");

var missing = storage.load(memory());
assert(!missing.recovered, "missing data is a fresh start, not a recovery");
assert(missing.persistable, "memory store can persist");
assertEqual(missing.state.version, 1, "empty version");
assertEqual(Object.keys(missing.state.cards).length, 0, "empty cards");
assertEqual(missing.state.streak.count, 0, "empty streak");

var corruptStore = memory();
corruptStore.setItem(storage.KEY, "{not json");
var corrupt = storage.load(corruptStore);
assert(corrupt.recovered, "corrupt JSON is recovered");
assertEqual(corrupt.state.streak.count, 0, "recovered state is empty");
assert(corruptStore.getItem(storage.KEY) === "{not json", "loading corrupt data does not overwrite it");

var wrongVersion = storage.load(memory((function () {
  var bag = {};
  bag[storage.KEY] = JSON.stringify({ version: 2, cards: { a: { state: "learning" } } });
  return bag;
})()));
assert(wrongVersion.recovered, "unknown schema version is recovered");
assertEqual(Object.keys(wrongVersion.state.cards).length, 0, "unknown version does not keep cards");

var mixed = {
  version: 1,
  cards: {
    good: {
      state: "learning",
      successStreak: 2,
      intervalDays: 7,
      nextReview: "2026-04-01",
      correctCount: 2,
      incorrectCount: 0
    },
    bad: { state: "nope", successStreak: 1 },
    dated: { state: "mastered", nextReview: "yesterday", successStreak: 4, intervalDays: 30, correctCount: 4, incorrectCount: 0 }
  },
  lessons: {
    "greetings-hello": {
      flashcard: { bestCorrect: 8, bestTotal: 10, attempts: 1 },
      quiz: { bestCorrect: 12, bestTotal: 10, attempts: -3 }
    }
  },
  streak: { count: 3.9, lastReviewDate: "2026-04-02" }
};
var cleaned = storage.sanitize(mixed);
assert(!cleaned.recovered, "partially valid version 1 data is kept");
assert(cleaned.state.cards.good, "valid card is kept");
assert(!cleaned.state.cards.bad, "invalid card is dropped");
assert(!cleaned.state.cards.dated, "card with a bad date is dropped");
assertEqual(cleaned.state.lessons["greetings-hello"].flashcard.bestCorrect, 8, "lesson score kept");
assertEqual(cleaned.state.lessons["greetings-hello"].quiz.bestCorrect, 10, "correct count is clamped to the total");
assertEqual(cleaned.state.lessons["greetings-hello"].quiz.attempts, 0, "negative attempts become 0");
assertEqual(cleaned.state.lessons["greetings-hello"].type.attempts, 0, "missing mode is filled in");
assertEqual(cleaned.state.streak.count, 3, "streak count is floored");
assertEqual(cleaned.state.streak.lastReviewDate, "2026-04-02", "streak date kept");

assert(storage.sanitize(null).recovered, "null recovers");
assert(storage.sanitize([1, 2]).recovered, "array recovers");
assert(storage.sanitize("nope").recovered, "string recovers");

var store = memory();
var state = storage.emptyState();
state.cards["g1-hej"] = {
  state: "mastered",
  successStreak: 4,
  intervalDays: 30,
  nextReview: "2026-05-01",
  correctCount: 4,
  incorrectCount: 1
};
state.streak = { count: 2, lastReviewDate: "2026-04-02" };
assert(storage.save(state, store), "save succeeds");
var loaded = storage.load(store);
assertEqual(loaded.state.cards["g1-hej"].state, "mastered", "round-trip state");
assertEqual(loaded.state.cards["g1-hej"].nextReview, "2026-05-01", "round-trip date");
assertEqual(loaded.state.streak.count, 2, "round-trip streak");
assertEqual(storage.getCard(loaded.state, "missing").state, "unseen", "missing card reads as unseen");

var resetState = storage.reset(store);
assertEqual(store.getItem(storage.KEY), null, "reset removes the key");
assertEqual(resetState.version, 1, "reset returns an empty state");

var throwing = {
  getItem: function () { throw new Error("blocked"); },
  setItem: function () { throw new Error("blocked"); },
  removeItem: function () { throw new Error("blocked"); }
};
var blocked = storage.load(throwing);
assert(blocked.recovered, "storage exceptions are recovered");
assert(blocked.persistable === false, "throwing storage is not persistable");
assert(storage.save(storage.emptyState(), throwing) === false, "save failure is reported");
assertEqual(storage.reset(throwing).version, 1, "reset still returns empty when delete throws");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("Storage tests passed (" + passed + ")");
