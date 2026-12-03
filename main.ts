// Wordloom — make.fun entrypoint (node22: `node /bot/main.ts`).
//
// The game itself is a static browser page (index.html + style.css +
// game.js + words-data.js) that a person plays with no network and no
// build step. The grader runs this file instead: it deterministically
// self-plays one level of the same game, using the same word list and
// the same scoring rules, and writes a report to the output directory.
// No network, no wall clock, no unseeded randomness: two runs produce
// byte-identical output. Written with no TypeScript-only syntax, so it
// also runs as plain JavaScript.
//
// Usage (as the grader does it):
//   node main.ts            # writes $MAKEFUN_OUTPUT_DIR/result.json
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const POINTS = { 3: 10, 4: 20, 5: 40, 6: 70, 7: 120 };
const SEED = 20261203;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function countsOf(word) {
  const c = {};
  for (const ch of word) c[ch] = (c[ch] || 0) + 1;
  return c;
}

function canMake(word, letters) {
  const avail = countsOf(letters.toLowerCase());
  for (const ch of word) {
    if (!avail[ch]) return false;
    avail[ch] -= 1;
  }
  return true;
}

function multiplierFor(streak) {
  return Math.min(1 + Math.floor(streak / 3), 4);
}

function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const botDir = process.env.MAKEFUN_BOT_DIR || here;
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

  const data = JSON.parse(
    fs.readFileSync(path.join(botDir, "words.json"), "utf-8"),
  );
  const words = [...data.words].sort();
  const level = data.levels[0];

  // Deterministic self-play: walk the dictionary in sorted order and
  // weave every word the loom allows, in that fixed order. The seeded
  // shuffle below only reorders the tiles for display, never the picks.
  const rand = mulberry32(SEED);
  const tiles = level.letters.split("");
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = t;
  }

  const findable = words.filter((w) => canMake(w, level.letters));
  const found = [];
  let streak = 0;
  let score = 0;
  for (const w of findable) {
    if (w === level.target) {
      // The loom word ends the level: base points plus a fixed,
      // deterministic time bonus (60 seconds left, x2) — no wall clock.
      streak += 1;
      score += POINTS[7] * multiplierFor(streak) + 60 * 2;
      found.push(w);
      break;
    }
    streak += 1;
    score += (POINTS[w.length] || 10) * multiplierFor(streak);
    found.push(w);
  }

  // Sanity: the shipped game files are present and look like the game.
  const markers = {
    "index.html": "Wordloom",
    "style.css": "Wordloom",
    "game.js": "Wordloom",
    "words-data.js": "WORDLOOM_DATA",
    "words.json": "capture",
    "README.md": "Wordloom",
    "LICENSE": "MIT License",
  };
  const files = {};
  for (const name of Object.keys(markers)) {
    const p = path.join(botDir, name);
    files[name] =
      fs.existsSync(p) && fs.readFileSync(p, "utf-8").includes(markers[name]);
  }

  const result = {
    game: "Wordloom",
    bounty: "Build a Word Game People Want to Play",
    level: 1,
    level_theme: level.theme,
    letters: level.letters,
    tiles_shuffled: tiles.join(""),
    target_loom_word: level.target,
    findable_words: findable.length,
    words_found: found,
    words_found_count: found.length,
    final_streak: streak,
    score: score,
    files_present: files,
    deterministic: true,
    seed: SEED,
  };

  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "result.json");
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n", { mode: 0o644 });
  fs.chmodSync(outPath, 0o644);
  console.log("Wordloom self-play complete: score " + score + ", " + found.length + " words, level 1 of " + data.levels.length + ". Report: " + outPath);
}

main();
