(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NordicRouter = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parse(hash) {
    var raw = (hash || "").replace(/^#/, "");
    if (raw.charAt(0) === "/") raw = raw.slice(1);
    var parts = raw.split("/").filter(Boolean).map(function (part) {
      try {
        return decodeURIComponent(part);
      } catch (err) {
        return part;
      }
    });
    if (!parts.length) return { name: "home" };
    if (parts[0] === "lesson" && parts[1]) return { name: "lesson", lessonId: parts[1] };
    if (parts[0] === "practice" && parts[1] && parts[2]) {
      return { name: "practice", lessonId: parts[1], mode: parts[2] };
    }
    if (parts[0] === "review") return { name: "review" };
    if (parts[0] === "score") return { name: "score" };
    return { name: "home" };
  }

  function current() {
    return parse(location.hash || "");
  }

  function go(hash, onSame) {
    if (location.hash === hash) {
      if (typeof onSame === "function") onSame();
      return;
    }
    location.hash = hash;
  }

  function listen(handler) {
    window.addEventListener("hashchange", handler);
  }

  function ensureHome() {
    if (!location.hash) history.replaceState(null, "", "#/");
  }

  return {
    parse: parse,
    current: current,
    go: go,
    listen: listen,
    ensureHome: ensureHome
  };
});
