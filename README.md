# Nordic Roots

A quiet, text-first course in beginner Swedish. Five units, ten lessons, one hundred words. Spaced repetition and three short practices live entirely in the browser.

Alternative names in the same Norse register: **Askr** (the first man in the Eddas), **Vardag** (Swedish for the everyday), **Hearthword**.

## Run locally

Scripts are ordinary files, not ES modules, so you can open `index.html` directly. Progress is stored with `localStorage`, which some browsers limit on `file://` pages. The service worker also needs `http` or `https`.

From this folder:

```bash
python3 -m http.server 8080
```

Or, if you have Node:

```bash
npx serve
```

Then open the printed local address.

## Tests

```bash
node tests/run.js
```

`tests/srs.test.js` checks interval steps, a miss resetting the ladder, the mastered state, due dates, and the day streak. The other files check saved progress, typo matching, the lesson data, hash routes, typing direction, and the retry round.

## Deploy

Drag this folder onto [Netlify Drop](https://app.netlify.com/drop), or connect the repo with an empty build command and publish directory `.`. `netlify.toml` already says that. There are no functions and no backend.

## Progress

Everything is under the `localStorage` key `nordicRootsProgress`.

```json
{
  "version": 1,
  "cards": {
    "g1-hej": {
      "state": "learning",
      "successStreak": 1,
      "intervalDays": 3,
      "nextReview": "2026-12-09",
      "correctCount": 1,
      "incorrectCount": 0
    }
  },
  "lessons": {
    "greetings-hello": {
      "flashcard": { "bestCorrect": 8, "bestTotal": 10, "attempts": 1 },
      "quiz": { "bestCorrect": 0, "bestTotal": 0, "attempts": 0 },
      "type": { "bestCorrect": 0, "bestTotal": 0, "attempts": 0 }
    }
  },
  "streak": { "count": 1, "lastReviewDate": "2026-12-06" }
}
```

- `version` must be `1`. Missing data starts a new course. Broken JSON, or any other version, loads as empty and is left on disk until the next save.
- A card is `unseen` until it is answered, then `learning`, then `mastered` once a correct answer reaches the 30-day interval.
- Intervals after a correct answer: 3 days, 7, 14, then 30. A miss, including the first time you see a card, sets the next review to 1 day and clears the success streak.
- Review due lists cards whose `nextReview` is today or earlier. Unseen cards stay in their lesson.
- The day streak counts consecutive dates with at least one answer. The pass mark for a practice is `PASS_THRESHOLD` in `js/srs.js` (70%). A lesson unlocks the next one only after all three practices have reached it.
- **Reset progress** in the footer asks for confirmation, then deletes the key.
- **Export progress**, beside Reset, downloads `nordic-roots-progress.json`. The file is the current `nordicRootsProgress` value, pretty-printed. If nothing is saved yet, or the stored text cannot be read, the download is the empty course state already in memory. There is no import.

To preview the review queue without waiting, add `?debugDate=YYYY-MM-DD` to the page address. It is not shown in the interface. Example: `http://localhost:8080/?debugDate=2026-12-20#/`

## Typing direction

Flashcards, multiple choice, and type-the-answer share one direction control: **Swedish → English** or **English → Swedish**. Type the answer starts as English → Swedish. The choice stays for the rest of that session, including a retry. Matching is the same in both directions (`js/match.js`): case and punctuation are ignored, Swedish å/ä/ö fold to a/o, and longer answers allow a small typo.

## Retry missed cards

When a practice ends with at least one miss, the score waits. **Retry missed cards** shows only those cards, in the order they were missed, in the same mode and direction. **Skip to score** leaves them.

The retry is practice only, so it does not distort the lesson:

- SRS grades and the day streak are written on the first answer. A retry does not grade the card again.
- The lesson percent, pass mark, and attempt count use the first pass only. They are saved when the score screen opens, after the retry finishes or is skipped.
- A perfect retry does not raise the score or move a card's next review.

## Audio later

Every card has an `audioUrl` string, empty in v1. Set it to a file or URL in `data/content.js`. `playAudio(card)` in `js/audio.js` plays that URL and does nothing when it is empty. Practice screens show **Play audio** only when the field is set. Speech synthesis, if you add it, belongs in that one function.

`js/app.js` is the entry point: it wires clicks, keys, and the download. `js/router.js` reads the hash, `js/session.js` keeps the practice and the score, and `js/renderer.js` writes the HTML. They are plain scripts, same as the rest, so `index.html` still opens from disk.

## Layout

```
index.html
netlify.toml
sw.js
css/styles.css
js/srs.js
js/storage.js
js/match.js
js/audio.js
js/router.js
js/session.js
js/renderer.js
js/app.js
data/content.js
tests/run.js
tests/srs.test.js
tests/storage.test.js
tests/match.test.js
tests/content.test.js
tests/router.test.js
tests/session.test.js
```

Phonetic lines are approximate English respellings, not a phonetic alphabet. Swedish in the lessons was checked for everyday beginner usage: greetings, family, numbers and days, food, and finding your way.
