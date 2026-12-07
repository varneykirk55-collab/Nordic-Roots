"use strict";

var router = require("../js/router.js");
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

assertEqual(router.parse("").name, "home", "empty hash is home");
assertEqual(router.parse("#/").name, "home", "root hash is home");
assertEqual(router.parse("#/nope").name, "home", "unknown hash is home");
assertEqual(router.parse("#/lesson/greetings-hello").name, "lesson", "lesson route");
assertEqual(router.parse("#/lesson/greetings-hello").lessonId, "greetings-hello", "lesson id");
assertEqual(router.parse("#/practice/greetings-hello/type").name, "practice", "practice route");
assertEqual(router.parse("#/practice/greetings-hello/type").mode, "type", "practice mode");
assertEqual(router.parse("#/practice/only-one").name, "home", "practice needs a mode");
assertEqual(router.parse("#/review").name, "review", "review route");
assertEqual(router.parse("#/score").name, "score", "score route");
assertEqual(router.parse("#/lesson/" + encodeURIComponent("a/b")).lessonId, "a/b", "encoded lesson id");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("Router tests passed (" + passed + ")");
