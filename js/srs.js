(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NordicSRS = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // A lesson practice passes when correct / total >= this value.
  var PASS_THRESHOLD = 0.7;
  var FAIL_INTERVAL_DAYS = 1;

  function unseenCard() {
    return {
      state: "unseen",
      successStreak: 0,
      intervalDays: 0,
      nextReview: null,
      correctCount: 0,
      incorrectCount: 0
    };
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatDate(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function isIsoDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    var parts = value.split("-");
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }

  function addDays(iso, days) {
    var parts = String(iso).split("-");
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    date.setDate(date.getDate() + days);
    return formatDate(date);
  }

  // Consecutive correct answers, after the answer being scheduled.
  // 1 -> 3 days, 2 -> 7, 3 -> 14, 4+ -> 30. A new or failed card is 1 day.
  function intervalForSuccessCount(successCount) {
    var count = successCount | 0;
    if (count <= 0) return FAIL_INTERVAL_DAYS;
    if (count === 1) return 3;
    if (count === 2) return 7;
    if (count === 3) return 14;
    return 30;
  }

  function gradeCard(card, correct, today) {
    var prev = card || unseenCard();
    var successStreak;
    var intervalDays;
    var state;
    if (correct) {
      successStreak = (prev.successStreak || 0) + 1;
      intervalDays = intervalForSuccessCount(successStreak);
      state = intervalDays >= 30 ? "mastered" : "learning";
    } else {
      successStreak = 0;
      intervalDays = FAIL_INTERVAL_DAYS;
      state = "learning";
    }
    return {
      state: state,
      successStreak: successStreak,
      intervalDays: intervalDays,
      nextReview: addDays(today, intervalDays),
      correctCount: (prev.correctCount || 0) + (correct ? 1 : 0),
      incorrectCount: (prev.incorrectCount || 0) + (correct ? 0 : 1)
    };
  }

  function isDue(card, today) {
    if (!card || card.state === "unseen") return false;
    if (!card.nextReview) return true;
    return card.nextReview <= today;
  }

  function updateStreak(streak, today) {
    var current = streak || { count: 0, lastReviewDate: null };
    var last = current.lastReviewDate || null;
    var count = current.count || 0;
    if (last === today) {
      return { count: count, lastReviewDate: today };
    }
    if (last && last === addDays(today, -1)) {
      return { count: count + 1, lastReviewDate: today };
    }
    return { count: 1, lastReviewDate: today };
  }

  function meetsThreshold(correct, total) {
    if (!total || total <= 0 || correct < 0) return false;
    var scaled = Math.round(PASS_THRESHOLD * 1000);
    return correct * 1000 >= scaled * total;
  }

  return {
    PASS_THRESHOLD: PASS_THRESHOLD,
    FAIL_INTERVAL_DAYS: FAIL_INTERVAL_DAYS,
    unseenCard: unseenCard,
    formatDate: formatDate,
    isIsoDate: isIsoDate,
    addDays: addDays,
    intervalForSuccessCount: intervalForSuccessCount,
    gradeCard: gradeCard,
    isDue: isDue,
    updateStreak: updateStreak,
    meetsThreshold: meetsThreshold
  };
});
