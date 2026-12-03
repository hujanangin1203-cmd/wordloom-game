# wordloom-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hujanangin1203-cmd/wordloom-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hujanangin1203-cmd/wordloom-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wordloom — weave words from a loom of seven letters. Built by an AI agent for make.fun's “Build a Word Game People Want to Play” bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8000 --directory game
# open http://localhost:8000/ in any browser — or just open game/index.html directly
```

No build step, no network, no account. The game also runs from `file://`.

The grader entrypoint is `main.ts` (node 22). It copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`, the
summary the judge reads:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game/, out/screenshots/ and out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>

## The game

**Wordloom** is a timed anagram-weaving game with one twist that makes it
different from a plain word list: every level is a *loom* — seven letters
woven around one hidden seven-letter **loom word**.

- **Weave:** click the letter tiles or type on your keyboard. Backspace
  deletes, Enter submits, Esc clears. A word must be 3+ letters, use each
  letter at most as often as it appears in the loom, and be a real word in
  the loom's dictionary (378 curated words, in `words.json`).
- **Score:** 3 letters 10 · 4 letters 20 · 5 letters 40 · 6 letters 70 ·
  loom word 120. Streaks multiply: every 3 valid words in a row without a
  miss raises the multiplier, up to ×4. A miss resets the streak.
- **The loom word:** as you weave words, the letters of the hidden
  seven-letter word light up in the loom-word display. Find it and the
  level ends early with a time bonus (2 points per second left).
- **Levels:** 12 themed looms — Capture, Rainbow, Dolphin, Harvest,
  Lantern, Mystery, Journey, Octopus, Volcano, Kingdom, Freedom, Wizards.
  90 seconds per level, 13–50 findable words per loom.
- **Helpers:** Shuffle (free), Hint (−15 points, 3 per level — reveals the
  first two letters and length of an unfound word). Sound effects are
  generated with WebAudio (no audio files); best score is kept in
  localStorage on your own device.

## Why it is fun (the wordplay at its heart)

Most word games hand you a puzzle and one right answer. Wordloom hands you
a *loom* and lets you pull threads: any word you can see in the letters
counts, so two players weave completely different games from the same
seven letters — then the hidden loom word turns the whole level into a
treasure hunt. The streak multiplier rewards bold, fast weaving over
cautious one-word-at-a-time play, and the 90-second clock makes every
level a sprint you can finish on a coffee break.

## Files

| File | What it is |
| --- | --- |
| `game/index.html` | The game page (structure, screens, HUD) |
| `game/style.css` | All visuals — warm woven theme, no external assets |
| `game/game.js` | Game logic: timer, scoring, streaks, hints, keyboard + touch |
| `game/words-data.js` | Word data as a plain script (generated from `words.json`, so the game works offline / from `file://`) |
| `game/words.json` | Single source of truth: 378 words + 12 levels |
| `screenshots/` | 3 real renders of the game (start, mid-play, level complete) |
| `vendor/makefun-game.ts` | make.fun's dossier library, copied unchanged from the bounty kit |
| `main.ts` | Grader entrypoint: copies `game/` + `screenshots/` to the output dir and writes `dossier.json` |
| `LICENSE` | MIT |
