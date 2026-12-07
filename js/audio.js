(function (root) {
  "use strict";

  function playAudio(card) {
    if (!card || !card.audioUrl) return;
    try {
      var audio = new Audio(card.audioUrl);
      var played = audio.play();
      if (played && typeof played.catch === "function") {
        played.catch(function () {});
      }
    } catch (err) {
      /* Audio is optional and must not break a lesson. */
    }
  }

  root.NordicAudio = { playAudio: playAudio };
})(typeof globalThis !== "undefined" ? globalThis : this);
