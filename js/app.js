(function () {
  "use strict";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function globalsReady() {
    var missing = [];
    if (!globalThis.NORDIC_CONTENT) missing.push("content");
    if (!globalThis.NordicSRS) missing.push("srs");
    if (!globalThis.NordicStorage) missing.push("storage");
    if (!globalThis.NordicMatch) missing.push("match");
    if (!globalThis.NordicAudio) missing.push("audio");
    if (!globalThis.NordicRouter) missing.push("router");
    if (!globalThis.NordicSession) missing.push("session");
    if (!globalThis.NordicRenderer) missing.push("renderer");
    if (!missing.length) return true;
    var app = document.getElementById("app");
    if (app) {
      app.innerHTML = '<main class="wrap"><p class="warning">The app files did not all load (' + esc(missing.join(", ")) + ").</p></main>";
    }
    return false;
  }

  function todayString() {
    try {
      var debug = new URLSearchParams(location.search).get("debugDate");
      if (debug && NordicSRS.isIsoDate(debug)) return debug;
    } catch (err) {
      /* Ignore a broken query string and use the real date. */
    }
    return NordicSRS.formatDate(new Date());
  }

  function render(model) {
    var route = NordicRouter.current();
    var view = model.prepare(route);
    if (view.name === "redirect") {
      NordicRouter.go(view.hash, function () { render(model); });
      return;
    }
    document.body.setAttribute("data-view", view.routeName || route.name);
    NordicRenderer.paintView(model, view);
  }

  function settle(model, result) {
    if (!result) return;
    if (result.navigate) {
      NordicRouter.go(result.navigate, function () { render(model); });
      return;
    }
    if (result.render) render(model);
  }

  function typedValue(model) {
    var input = document.getElementById("answer-input");
    if (input) return input.value;
    var session = model.getSession();
    return session ? session.typedValue : "";
  }

  function exportProgress(model) {
    var raw = null;
    try {
      raw = localStorage.getItem(NordicStorage.KEY);
    } catch (err) {
      raw = null;
    }
    var json = NordicSession.formatProgress(raw, model.getProgress());
    var blob = new Blob([json], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = NordicSession.EXPORT_FILENAME;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function wire(model) {
    document.addEventListener("click", function (event) {
      var node = event.target.closest("[data-action]");
      if (!node) return;
      var action = node.getAttribute("data-action");
      if (action === "reset") {
        event.preventDefault();
        var ok = window.confirm("Reset all Nordic Roots progress on this device? This cannot be undone.");
        if (!ok) return;
        settle(model, model.resetProgress());
      } else if (action === "export") {
        event.preventDefault();
        exportProgress(model);
      } else if (action === "start-review") {
        event.preventDefault();
        settle(model, model.startReview());
      } else if (action === "reveal") {
        event.preventDefault();
        settle(model, model.reveal());
      } else if (action === "grade") {
        event.preventDefault();
        settle(model, model.gradeFlash(node.getAttribute("data-correct") === "1"));
      } else if (action === "set-direction") {
        event.preventDefault();
        model.noteTyped(typedValue(model));
        settle(model, model.setDirection(node.getAttribute("data-direction")));
      } else if (action === "pick") {
        event.preventDefault();
        settle(model, model.pickChoice(node.getAttribute("data-index")));
      } else if (action === "continue") {
        event.preventDefault();
        settle(model, model.continueCard());
      } else if (action === "retry-missed") {
        event.preventDefault();
        settle(model, model.startRetry());
      } else if (action === "skip-retry") {
        event.preventDefault();
        settle(model, model.skipRetry());
      } else if (action === "play-audio") {
        event.preventDefault();
        NordicAudio.playAudio(model.findCard(node.getAttribute("data-card")));
      }
    });

    document.addEventListener("submit", function (event) {
      if (event.target && event.target.getAttribute("data-form") === "type-answer") {
        event.preventDefault();
        settle(model, model.checkTyped(typedValue(model)));
      }
    });

    document.addEventListener("keydown", function (event) {
      var session = model.getSession();
      if (!session || session.finished || session.phase === "retry-offer") return;
      var route = NordicRouter.current();
      if (route.name !== "practice" && route.name !== "review") return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "button" || tag === "a" || tag === "select") return;
      if ((event.key === " " || event.key === "Enter") && session.mode === "flashcard" && session.phase === "prompt") {
        event.preventDefault();
        settle(model, model.reveal());
        return;
      }
      if (session.mode === "flashcard" && session.phase === "revealed") {
        if (event.key === "k" || event.key === "K" || event.key === "1") {
          event.preventDefault();
          settle(model, model.gradeFlash(true));
        } else if (event.key === "m" || event.key === "M" || event.key === "2") {
          event.preventDefault();
          settle(model, model.gradeFlash(false));
        }
        return;
      }
      if (session.mode === "quiz" && session.phase === "prompt" && event.key >= "1" && event.key <= "4") {
        event.preventDefault();
        settle(model, model.pickChoice(Number(event.key) - 1));
        return;
      }
      if (session.mode === "type" && session.phase === "prompt" && event.key === "Enter") {
        event.preventDefault();
        settle(model, model.checkTyped(typedValue(model)));
        return;
      }
      if (session.phase === "feedback" && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        settle(model, model.continueCard());
      }
    });

    NordicRouter.listen(function () { render(model); });
  }

  function init() {
    if (!globalsReady()) return;
    var model = NordicSession.create({ today: todayString });
    model.load(NordicStorage.load());
    wire(model);
    NordicRouter.ensureHome();
    render(model);
    if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
