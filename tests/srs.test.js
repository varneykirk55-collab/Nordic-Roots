"use strict";

var srs = require("../js/srs.js");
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

var today = "2026-01-01";

assertEqual(srs.intervalForSuccessCount(0), 1, "new or failed bucket is 1 day");
assertEqual(srs.intervalForSuccessCount(1), 3, "first success is 3 days");
assertEqual(srs.intervalForSuccessCount(2), 7, "second success is 7 days");
assertEqual(srs.intervalForSuccessCount(3), 14, "third success is 14 days");
assertEqual(srs.intervalForSuccessCount(4), 30, "fourth success is 30 days");
assertEqual(srs.intervalForSuccessCount(8), 30, "later successes stay at 30 days");
assertEqual(Math.round(srs.PASS_THRESHOLD * 100), 70, "threshold displays as 70%");

var card = srs.unseenCard();
assertEqual(card.state, "unseen", "fresh card is unseen");
assert(!srs.isDue(card, today), "unseen card is not due");

var original = srs.unseenCard();
Object.freeze(original);
card = srs.gradeCard(original, true, today);
assertEqual(original.state, "unseen", "grading does not mutate the previous card");
assertEqual(card.state, "learning", "first success is still learning");
assertEqual(card.successStreak, 1, "first success streak");
assertEqual(card.intervalDays, 3, "first success interval");
assertEqual(card.nextReview, "2026-01-04", "first success due date");
assertEqual(card.correctCount, 1, "correct count");
assertEqual(card.incorrectCount, 0, "incorrect count after a pass");
assert(!srs.isDue(card, "2026-01-03"), "card is not due before its date");
assert(srs.isDue(card, "2026-01-04"), "card is due on its date");
assert(srs.isDue(card, "2026-01-05"), "card is due after its date");

card = srs.gradeCard(card, true, "2026-01-04");
assertEqual(card.intervalDays, 7, "second success interval");
assertEqual(card.state, "learning", "second success is learning");
assertEqual(card.nextReview, "2026-01-11", "second success due date");

card = srs.gradeCard(card, true, "2026-01-11");
assertEqual(card.intervalDays, 14, "third success interval");
assertEqual(card.state, "learning", "third success is not mastered yet");
assertEqual(card.nextReview, "2026-01-25", "third success due date");

card = srs.gradeCard(card, true, "2026-01-25");
assertEqual(card.intervalDays, 30, "fourth success interval");
assertEqual(card.state, "mastered", "30-day interval after a correct answer is mastered");
assertEqual(card.successStreak, 4, "mastered streak");
assertEqual(card.nextReview, "2026-02-24", "mastered due date");
assert(srs.isDue(card, "2026-02-24"), "mastered card is due on its date");
assert(!srs.isDue(card, "2026-02-23"), "mastered card is not due early");

card = srs.gradeCard(card, true, "2026-02-24");
assertEqual(card.state, "mastered", "another success stays mastered");
assertEqual(card.intervalDays, 30, "interval stays at 30");
assertEqual(card.successStreak, 5, "streak keeps climbing");
assertEqual(card.correctCount, 5, "lifetime correct count");

card = srs.gradeCard(card, false, "2026-03-26");
assertEqual(card.state, "learning", "a miss leaves the mastered state");
assertEqual(card.successStreak, 0, "a miss clears the success streak");
assertEqual(card.intervalDays, 1, "a miss resets to 1 day");
assertEqual(card.nextReview, "2026-03-27", "failed card is due tomorrow");
assertEqual(card.correctCount, 5, "a miss keeps lifetime correct answers");
assertEqual(card.incorrectCount, 1, "a miss increments incorrect answers");

card = srs.gradeCard(card, true, "2026-03-27");
assertEqual(card.successStreak, 1, "the ladder restarts after a miss");
assertEqual(card.intervalDays, 3, "the next success is the first-success interval");
assertEqual(card.state, "learning", "restarted card is learning");

var failedNew = srs.gradeCard(srs.unseenCard(), false, "2026-05-01");
assertEqual(failedNew.state, "learning", "a missed new card enters learning");
assertEqual(failedNew.intervalDays, 1, "a missed new card is due in 1 day");
assertEqual(failedNew.successStreak, 0, "a missed new card has no streak");
assertEqual(failedNew.nextReview, "2026-05-02", "new failure due date");
assertEqual(failedNew.correctCount, 0, "new failure correct count");
assertEqual(failedNew.incorrectCount, 1, "new failure incorrect count");

assertEqual(srs.addDays("2026-01-31", 1), "2026-02-01", "month boundary");
assertEqual(srs.addDays("2026-12-31", 3), "2027-01-03", "year boundary");
assertEqual(srs.addDays("2024-02-28", 1), "2024-02-29", "leap day");
assertEqual(srs.addDays("2024-02-29", 1), "2024-03-01", "day after leap day");
assertEqual(srs.addDays("2026-02-28", 1), "2026-03-01", "non-leap February");
assertEqual(srs.addDays("2026-06-15", 0), "2026-06-15", "zero day offset");
assert(srs.isIsoDate("2026-02-28"), "real date");
assert(!srs.isIsoDate("2026-02-31"), "impossible date");
assert(!srs.isIsoDate("2026-2-01"), "unpadded date");

assert(srs.isDue({ state: "learning", nextReview: null }, today), "a scheduled card with no date is due");
assert(!srs.isDue(null, today), "missing card is not due");
assert(!srs.isDue({ state: "unseen", nextReview: "2020-01-01" }, today), "unseen is never due");

var streak = srs.updateStreak({ count: 0, lastReviewDate: null }, "2026-04-01");
assertEqual(streak.count, 1, "first review starts a streak");
assertEqual(streak.lastReviewDate, "2026-04-01", "streak records the day");
streak = srs.updateStreak(streak, "2026-04-01");
assertEqual(streak.count, 1, "another review the same day does not increase the streak");
streak = srs.updateStreak(streak, "2026-04-02");
assertEqual(streak.count, 2, "the next day continues the streak");
streak = srs.updateStreak(streak, "2026-04-04");
assertEqual(streak.count, 1, "a skipped day resets the streak");
streak = srs.updateStreak({ count: 4, lastReviewDate: "2026-01-31" }, "2026-02-01");
assertEqual(streak.count, 5, "streak crosses a month boundary");
streak = srs.updateStreak({ count: 4, lastReviewDate: "2026-01-31" }, "2026-02-02");
assertEqual(streak.count, 1, "a gap across a month boundary resets the streak");
streak = srs.updateStreak(null, "2026-08-01");
assertEqual(streak.count, 1, "missing streak object still starts at 1");

assert(srs.meetsThreshold(7, 10), "7 of 10 passes");
assert(!srs.meetsThreshold(6, 10), "6 of 10 fails");
assert(!srs.meetsThreshold(0, 0), "empty score fails");
assert(srs.meetsThreshold(70, 100), "stored 70 percent passes");
assert(!srs.meetsThreshold(69, 100), "stored 69 percent fails");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("SRS tests passed (" + passed + ")");
