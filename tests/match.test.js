"use strict";

var match = require("../js/match.js");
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

assert(match.levenshtein("kitten", "sitting") === 3, "levenshtein kitten/sitting");
assert(match.levenshtein("hej", "hej") === 0, "levenshtein identical");
assert(match.levenshtein("", "hej") === 3, "levenshtein empty");

assert(match.answersMatch("förlåt", "förlåt"), "exact Swedish");
assert(match.answersMatch("Forlat", "förlåt"), "å/ö and case");
assert(match.answersMatch("forlat!", "förlåt"), "punctuation");
assert(match.answersMatch("  Hej  ", "hej"), "whitespace and case");
assert(match.answersMatch("smorgas", "smörgås"), "å and ö together");
assert(match.answersMatch("smorgos", "smörgås"), "one extra typo on a longer word");
assert(match.answersMatch("God morgon!", "god morgon"), "phrase punctuation");
assert(match.answersMatch("tack sa mycket", "tack så mycket"), "å inside a phrase");
assert(match.answersMatch("tacksamycket", "tack så mycket"), "missing spaces");
assert(match.answersMatch("god morn", "god morgon"), "a small gap in a phrase");
assert(match.answersMatch("sverge", "sverige"), "one missing letter");

assert(!match.answersMatch("", "hej"), "empty answer");
assert(!match.answersMatch("   ", "hej"), "blank answer");
assert(!match.answersMatch("ja", "jag"), "short words are not fuzzy");
assert(!match.answersMatch("hey", "hej"), "a different short word is wrong");
assert(!match.answersMatch("hej", "hej då"), "a shorter phrase is not the long one");
assert(!match.answersMatch("goodbye", "hello"), "unrelated words");
assert(!match.normalizedEqual("hej", "hej då"), "normalized equality keeps word boundaries unless spaces are the only difference");

assert(match.normalize("ÅÄÖ") === "aao", "diacritics fold");
assert(match.normalize("god,  morgon") === "god morgon", "punctuation and extra spaces");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("Match tests passed (" + passed + ")");
