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

`tests/srs.test.js` checks interval steps, a miss resetting the ladder, the mastered state, due dates, and the day streak. The other files check saved progress, typo matching, and the lesson data.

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

To preview the review queue without waiting, add `?debugDate=YYYY-MM-DD` to the page address. It is not shown in the interface. Example: `http://localhost:8080/?debugDate=2026-12-20#/`

## Audio later

Every card has an `audioUrl` string, empty in v1. Set it to a file or URL in `data/content.js`. `playAudio(card)` in `js/audio.js` plays that URL and does nothing when it is empty. Practice screens show **Play audio** only when the field is set. Speech synthesis, if you add it, belongs in that one function.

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
js/app.js
data/content.js
tests/run.js
tests/srs.test.js
tests/storage.test.js
tests/match.test.js
tests/content.test.js
```

Phonetic lines are approximate English respellings, not a phonetic alphabet. Swedish in the lessons was checked for everyday beginner usage: greetings, family, numbers and days, food, and finding your way.
