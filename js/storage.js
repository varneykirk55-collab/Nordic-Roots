(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NordicStorage = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var KEY = "nordicRootsProgress";
  var VERSION = 1;
  var MODES = ["flashcard", "quiz", "type"];
  var CARD_STATES = { unseen: true, learning: true, mastered: true };

  function emptyMode() {
    return { bestCorrect: 0, bestTotal: 0, attempts: 0 };
  }

  function emptyLesson() {
    return {
      flashcard: emptyMode(),
      quiz: emptyMode(),
      type: emptyMode()
    };
  }

  function emptyState() {
    return {
      version: VERSION,
      cards: {},
      lessons: {},
      streak: { count: 0, lastReviewDate: null }
    };
  }

  function num(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function isIsoDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }

  function sanitizeCard(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (!CARD_STATES[raw.state]) return null;
    var nextReview = raw.nextReview == null ? null : raw.nextReview;
    if (nextReview != null && !isIsoDate(nextReview)) return null;
    if (raw.state === "unseen") {
      return {
        state: "unseen",
        successStreak: 0,
        intervalDays: 0,
        nextReview: null,
        correctCount: num(raw.correctCount),
        incorrectCount: num(raw.incorrectCount)
      };
    }
    return {
      state: raw.state,
      successStreak: num(raw.successStreak),
      intervalDays: num(raw.intervalDays),
      nextReview: nextReview,
      correctCount: num(raw.correctCount),
      incorrectCount: num(raw.incorrectCount)
    };
  }

  function sanitizeMode(raw) {
    var mode = emptyMode();
    if (!raw || typeof raw !== "object") return mode;
    mode.attempts = num(raw.attempts);
    mode.bestTotal = num(raw.bestTotal);
    mode.bestCorrect = num(raw.bestCorrect);
    if (mode.bestCorrect > mode.bestTotal) mode.bestCorrect = mode.bestTotal;
    if (mode.bestTotal === 0) mode.bestCorrect = 0;
    return mode;
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.version !== VERSION) {
      return { state: emptyState(), recovered: true };
    }
    var state = emptyState();
    var cards = raw.cards && typeof raw.cards === "object" && !Array.isArray(raw.cards) ? raw.cards : {};
    Object.keys(cards).forEach(function (id) {
      if (!id) return;
      var card = sanitizeCard(cards[id]);
      if (card) state.cards[id] = card;
    });
    var lessons = raw.lessons && typeof raw.lessons === "object" && !Array.isArray(raw.lessons) ? raw.lessons : {};
    Object.keys(lessons).forEach(function (id) {
      if (!id || !lessons[id] || typeof lessons[id] !== "object") return;
      var lesson = emptyLesson();
      MODES.forEach(function (mode) {
        lesson[mode] = sanitizeMode(lessons[id][mode]);
      });
      state.lessons[id] = lesson;
    });
    var streak = raw.streak && typeof raw.streak === "object" && !Array.isArray(raw.streak) ? raw.streak : {};
    state.streak = {
      count: num(streak.count),
      lastReviewDate: isIsoDate(streak.lastReviewDate) ? streak.lastReviewDate : null
    };
    return { state: state, recovered: false };
  }

  function resolveStore(storage) {
    if (storage) return storage;
    try {
      return globalThis.localStorage;
    } catch (err) {
      return null;
    }
  }

  function load(storage) {
    var store = resolveStore(storage);
    if (!store) return { state: emptyState(), recovered: true, persistable: false };
    var rawText;
    try {
      rawText = store.getItem(KEY);
    } catch (err) {
      return { state: emptyState(), recovered: true, persistable: false };
    }
    if (rawText == null || rawText === "") {
      return { state: emptyState(), recovered: false, persistable: true };
    }
    try {
      var result = sanitize(JSON.parse(rawText));
      result.persistable = true;
      return result;
    } catch (err) {
      return { state: emptyState(), recovered: true, persistable: true };
    }
  }

  function save(state, storage) {
    var store = resolveStore(storage);
    if (!store) return false;
    try {
      store.setItem(KEY, JSON.stringify({
        version: VERSION,
        cards: state.cards || {},
        lessons: state.lessons || {},
        streak: state.streak || { count: 0, lastReviewDate: null }
      }));
      return true;
    } catch (err) {
      return false;
    }
  }

  function reset(storage) {
    var store = resolveStore(storage);
    if (store) {
      try {
        store.removeItem(KEY);
      } catch (err) {
        /* Leave memory empty even if the browser refuses the delete. */
      }
    }
    return emptyState();
  }

  function getCard(state, cardId) {
    var card = state.cards && state.cards[cardId];
    if (card) return card;
    return {
      state: "unseen",
      successStreak: 0,
      intervalDays: 0,
      nextReview: null,
      correctCount: 0,
      incorrectCount: 0
    };
  }

  return {
    KEY: KEY,
    VERSION: VERSION,
    MODES: MODES,
    emptyMode: emptyMode,
    emptyLesson: emptyLesson,
    emptyState: emptyState,
    sanitize: sanitize,
    load: load,
    save: save,
    reset: reset,
    getCard: getCard
  };
});
