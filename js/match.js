(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NordicMatch = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function normalize(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .replace(/[åä]/g, "a")
      .replace(/ö/g, "o")
      .replace(/[.,!?;:'"“”‘’()[\]{}<>/\\|_~`@#$%^&*+=…–—\-]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1);
    var curr = new Array(b.length + 1);
    var i;
    var j;
    for (j = 0; j <= b.length; j += 1) prev[j] = j;
    for (i = 1; i <= a.length; i += 1) {
      curr[0] = i;
      var ca = a.charCodeAt(i - 1);
      for (j = 1; j <= b.length; j += 1) {
        var cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        var del = prev[j] + 1;
        var ins = curr[j - 1] + 1;
        var sub = prev[j - 1] + cost;
        var best = del < ins ? del : ins;
        curr[j] = best < sub ? best : sub;
      }
      var swap = prev;
      prev = curr;
      curr = swap;
    }
    return prev[b.length];
  }

  function normalizedEqual(input, expected) {
    var typed = normalize(input);
    var answer = normalize(expected);
    if (!typed || !answer) return false;
    if (typed === answer) return true;
    return typed.replace(/ /g, "") === answer.replace(/ /g, "");
  }

  // Short words must match after normalization. Longer answers allow a
  // small edit distance: 1 from 4 characters, 2 from 8.
  function answersMatch(input, expected) {
    var typed = normalize(input);
    var answer = normalize(expected);
    if (!typed || !answer) return false;
    if (normalizedEqual(input, expected)) return true;
    var limit = 0;
    if (answer.length >= 8) limit = 2;
    else if (answer.length >= 4) limit = 1;
    if (limit === 0) return false;
    return levenshtein(typed, answer) <= limit;
  }

  return {
    normalize: normalize,
    levenshtein: levenshtein,
    normalizedEqual: normalizedEqual,
    answersMatch: answersMatch
  };
});
