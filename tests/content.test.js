"use strict";

var content = require("../data/content.js");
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

var expectedUnits = [
  "Greetings & Introductions",
  "Family & People",
  "Numbers, Time & Days",
  "Food & Drink",
  "Places & Directions"
];

assert(content && Array.isArray(content.units), "content has units");
assert(content.units.length === expectedUnits.length, "five units");

var ids = {};
var swedish = {};
var total = 0;

content.units.forEach(function (unit, unitIndex) {
  assert(unit.title === expectedUnits[unitIndex], "unit title " + expectedUnits[unitIndex]);
  assert(typeof unit.id === "string" && unit.id.length > 0, "unit id");
  assert(Array.isArray(unit.lessons) && unit.lessons.length >= 2, unit.title + " has at least two lessons");
  var unitCards = 0;
  unit.lessons.forEach(function (lesson) {
    assert(typeof lesson.id === "string" && lesson.id, "lesson id");
    assert(typeof lesson.title === "string" && lesson.title, "lesson title");
    assert(Array.isArray(lesson.cards) && lesson.cards.length === 10, lesson.id + " has 10 cards");
    var english = {};
    lesson.cards.forEach(function (card) {
      ["id", "swedish", "english", "phonetic", "exampleSv", "exampleEn"].forEach(function (field) {
        assert(typeof card[field] === "string" && card[field].trim().length > 0, card.id + " " + field);
      });
      assert(typeof card.audioUrl === "string", card.id + " audioUrl is a string");
      assert(card.audioUrl === "", card.id + " audioUrl starts empty");
      assert(!ids[card.id], "duplicate id " + card.id);
      assert(!swedish[card.swedish.toLowerCase()], "duplicate Swedish headword " + card.swedish);
      assert(!english[card.english.toLowerCase()], "duplicate English gloss in " + lesson.id + ": " + card.english);
      assert(card.swedish.toLowerCase() !== card.english.toLowerCase() || card.id === "f1-son", card.id + " languages differ");
      assert(card.exampleSv !== card.exampleEn, card.id + " examples differ");
      ids[card.id] = true;
      swedish[card.swedish.toLowerCase()] = true;
      english[card.english.toLowerCase()] = true;
      unitCards += 1;
      total += 1;
    });
  });
  assert(unitCards >= 20, unit.title + " has at least 20 cards");
});

assert(total === 100, "100 cards in total, found " + total);

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("Content tests passed (" + passed + ")");
