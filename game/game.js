/* Wordloom — weave words from a loom of seven letters.
   No network, no build step: the word data comes from words-data.js,
   the score lives in memory and in localStorage (best score only). */
(function () {
  "use strict";

  var DATA = window.WORDLOOM_DATA || { words: [], levels: [] };
  var WORDS = new Set(DATA.words || []);
  var LEVELS = DATA.levels || [];
  var LEVEL_SECONDS = 90;
  var HINT_COST = 15;
  var MAX_HINTS = 3;
  var POINTS = { 3: 10, 4: 20, 5: 40, 6: 70, 7: 120 };

  function $(id) { return document.getElementById(id); }
  function countsOf(str) {
    var c = {};
    for (var i = 0; i < str.length; i++) c[str[i]] = (c[str[i]] || 0) + 1;
    return c;
  }
  function canMake(word, letters) {
    var avail = countsOf(letters.toLowerCase());
    for (var i = 0; i < word.length; i++) {
      if (!avail[word[i]]) return false;
      avail[word[i]]--;
    }
    return true;
  }
  function findableWords(letters) {
    var out = [];
    WORDS.forEach(function (w) { if (canMake(w, letters)) out.push(w); });
    return out.sort();
  }
  function multiplierFor(streak) {
    return Math.min(1 + Math.floor(streak / 3), 4);
  }

  // ---- state ----
  var levelIndex = 0;
  var totalScore = 0;
  var levelScore = 0;
  var found = new Set();
  var picked = []; // indices into current tiles
  var tiles = []; // shuffled letters for this level
  var streak = 0;
  var bestStreak = 0;
  var hintsUsed = 0;
  var timeLeft = LEVEL_SECONDS;
  var timerId = null;
  var soundOn = true;
  var audioCtx = null;
  var gameOver = false;

  var best = 0;
  try { best = parseInt(window.localStorage.getItem("wordloom-best") || "0", 10) || 0; } catch (e) { best = 0; }
  $("bestScore").textContent = String(best);

  // ---- sound (WebAudio, no audio files) ----
  function beep(freq, dur, type) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.type = type || "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* sound is optional */ }
  }

  // ---- screens ----
  function show(id) {
    ["startScreen", "howScreen", "gameScreen", "endScreen"].forEach(function (s) {
      $(s).classList.toggle("hidden", s !== id);
    });
  }

  // ---- level setup ----
  function level() { return LEVELS[levelIndex]; }
  function findable() { return findableWords(level().letters); }

  function startLevel(index) {
    levelIndex = index;
    levelScore = 0;
    found = new Set();
    picked = [];
    streak = 0;
    hintsUsed = 0;
    timeLeft = LEVEL_SECONDS;
    gameOver = false;
    tiles = level().letters.split("");
    shuffleTiles();
    renderAll();
    setMessage("Level " + (levelIndex + 1) + ": " + level().theme + ". Find the loom word!", "");
    show("gameScreen");
    startTimer();
  }

  function shuffleTiles() {
    for (var i = tiles.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = tiles[i]; tiles[i] = tiles[j]; tiles[j] = t;
    }
    picked = [];
    renderTiles();
    renderCurrent();
  }

  function startTimer() {
    stopTimer();
    timerId = window.setInterval(function () {
      timeLeft -= 1;
      renderHud();
      if (timeLeft <= 0) endLevel(false, "Time is up!");
    }, 1000);
  }
  function stopTimer() { if (timerId) { window.clearInterval(timerId); timerId = null; } }

  // ---- rendering ----
  function renderHud() {
    $("levelNum").textContent = String(levelIndex + 1);
    $("levelTheme").textContent = level().theme;
    $("score").textContent = String(totalScore + levelScore);
    $("streak").textContent = streak + " · ×" + multiplierFor(streak);
    var t = $("timeLeft");
    t.textContent = String(Math.max(timeLeft, 0));
    t.classList.toggle("low", timeLeft <= 15);
    var fill = $("timerFill");
    fill.style.width = Math.max((timeLeft / LEVEL_SECONDS) * 100, 0) + "%";
    fill.classList.toggle("low", timeLeft <= 15);
    $("foundCount").textContent = found.size + " / " + findable().length + " found";
    var used = new Set();
    found.forEach(function (w) { for (var i = 0; i < w.length; i++) used.add(w[i]); });
    var target = level().target;
    var prog = "";
    for (var i = 0; i < target.length; i++) prog += (used.has(target[i]) ? target[i].toUpperCase() : "_") + (i < target.length - 1 ? " " : "");
    $("loomProgress").textContent = prog;
  }

  function renderTiles() {
    var wrap = $("tiles");
    wrap.innerHTML = "";
    tiles.forEach(function (letter, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tile" + (picked.indexOf(i) !== -1 ? " used" : "");
      b.textContent = letter;
      b.setAttribute("aria-label", "Letter " + letter);
      b.addEventListener("click", function () { toggleTile(i); });
      wrap.appendChild(b);
    });
  }

  function renderCurrent() {
    var el = $("currentWord");
    var word = picked.map(function (i) { return tiles[i]; }).join("");
    el.classList.remove("good", "bad");
    if (!word) {
      el.innerHTML = '<span class="placeholder">Tap letters or type&hellip;</span>';
    } else {
      el.textContent = word;
    }
  }

  function renderFound() {
    var list = $("foundList");
    list.innerHTML = "";
    Array.from(found).sort().forEach(function (w) {
      var li = document.createElement("li");
      li.textContent = w;
      if (w === level().target) li.className = "loom";
      list.appendChild(li);
    });
    $("emptyNote").style.display = found.size ? "none" : "";
  }

  function renderAll() { renderHud(); renderTiles(); renderCurrent(); renderFound(); }

  function setMessage(text, kind) {
    var m = $("message");
    m.textContent = text;
    m.className = "message" + (kind ? " " + kind : "");
  }

  // ---- input ----
  function toggleTile(i) {
    if (gameOver) return;
    var at = picked.indexOf(i);
    if (at !== -1) picked.splice(at, 1);
    else picked.push(i);
    beep(520, 0.06, "triangle");
    renderTiles(); renderCurrent();
  }
  function typeLetter(ch) {
    if (gameOver) return;
    ch = ch.toUpperCase();
    for (var i = 0; i < tiles.length; i++) {
      if (tiles[i] === ch && picked.indexOf(i) === -1) { picked.push(i); break; }
    }
    renderTiles(); renderCurrent();
  }
  function backspace() { picked.pop(); renderTiles(); renderCurrent(); }
  function clearWord() { picked = []; renderTiles(); renderCurrent(); }

  function submitWord() {
    if (gameOver) return;
    var word = picked.map(function (i) { return tiles[i]; }).join("").toLowerCase();
    var current = $("currentWord");
    if (word.length < 3) {
      setMessage("Too short — weave at least 3 letters.", "bad");
      current.classList.add("bad");
      beep(160, 0.15, "sawtooth");
      streak = 0; renderHud();
      return;
    }
    if (found.has(word)) {
      setMessage("You already wove “" + word + "”. Try a new one.", "bad");
      current.classList.add("bad");
      beep(160, 0.15, "sawtooth");
      streak = 0; renderHud();
      return;
    }
    if (!WORDS.has(word)) {
      setMessage("“" + word + "” is not in the loom dictionary — try another.", "bad");
      current.classList.add("bad");
      beep(160, 0.15, "sawtooth");
      streak = 0; renderHud();
      return;
    }
    // Valid word.
    found.add(word);
    streak += 1;
    if (streak > bestStreak) bestStreak = streak;
    var base = POINTS[word.length] || 10;
    var mult = multiplierFor(streak);
    var gained = base * mult;
    levelScore += gained;
    picked = [];
    current.classList.add("good");
    beep(word.length >= 7 ? 880 : 660, 0.12, "sine");
    if (word === level().target) {
      var bonus = timeLeft * 2;
      levelScore += bonus;
      setMessage("Loom word found! +" + gained + " points, plus a " + bonus + "-point time bonus.", "good");
      renderAll();
      confetti();
      window.setTimeout(function () { endLevel(true, "You found the loom word: " + word.toUpperCase() + "."); }, 900);
    } else {
      setMessage("+" + gained + " for “" + word + "”" + (mult > 1 ? " — streak ×" + mult + "!" : "."), "good");
      renderAll();
    }
  }

  function hint() {
    if (gameOver) return;
    if (hintsUsed >= MAX_HINTS) { setMessage("No hints left on this level.", "bad"); return; }
    var remaining = findable().filter(function (w) { return !found.has(w); });
    if (!remaining.length) { setMessage("Nothing left to hint at — you found them all.", "good"); return; }
    var word = remaining[Math.floor(Math.random() * remaining.length)];
    hintsUsed += 1;
    levelScore = Math.max(levelScore - HINT_COST, 0);
    setMessage("Hint " + hintsUsed + "/" + MAX_HINTS + ": a word starts with “" + word.slice(0, 2).toUpperCase() + "…” and is " + word.length + " letters long. (−15)", "");
    beep(440, 0.1, "triangle");
    renderHud();
  }

  // ---- level end ----
  function endLevel(won, reason) {
    if (gameOver) return;
    gameOver = true;
    stopTimer();
    totalScore += levelScore;
    if (totalScore > best) {
      best = totalScore;
      try { window.localStorage.setItem("wordloom-best", String(best)); } catch (e) { /* ignore */ }
      $("bestScore").textContent = String(best);
    }
    var last = levelIndex >= LEVELS.length - 1;
    $("endTitle").textContent = won ? "Level complete!" : (last ? "Game over" : "Time is up!");
    $("endText").textContent = reason + " Level " + (levelIndex + 1) + " (" + level().theme + ") — the loom word was " + level().target.toUpperCase() + ".";
    $("endLevelScore").textContent = String(levelScore);
    $("endTotalScore").textContent = String(totalScore);
    $("endWords").textContent = String(found.size);
    $("endStreak").textContent = String(bestStreak);
    var words = Array.from(found).sort();
    $("endWordsList").textContent = words.length
      ? "Words you wove: " + words.join(", ") + "."
      : "No words woven on this level — the next loom is kinder.";
    var next = $("nextBtn");
    if (won && !last) { next.textContent = "Next level"; next.style.display = ""; }
    else if (!won && !last) { next.textContent = "Try the next level"; next.style.display = ""; }
    else { next.style.display = "none"; }
    $("replayBtn").textContent = last ? "Play again from level 1" : "Replay this level";
    show("endScreen");
    if (won) confetti();
  }

  function confetti() {
    var box = $("confetti");
    var colors = ["#e2543e", "#f2a541", "#1f8a70", "#6c4fd8", "#f7f1e5"];
    for (var i = 0; i < 36; i++) {
      var s = document.createElement("i");
      s.style.left = Math.floor(Math.random() * 100) + "%";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.5) + "s";
      box.appendChild(s);
      (function (el) { window.setTimeout(function () { el.remove(); }, 3400); })(s);
    }
  }

  // ---- wiring ----
  $("startBtn").addEventListener("click", function () { totalScore = 0; bestStreak = 0; startLevel(0); });
  $("howBtn").addEventListener("click", function () { show("howScreen"); });
  $("howCloseBtn").addEventListener("click", function () { show("startScreen"); });
  $("soundBtn").addEventListener("click", function () {
    soundOn = !soundOn;
    $("soundBtn").textContent = soundOn ? "Sound: On" : "Sound: Off";
  });
  $("submitBtn").addEventListener("click", submitWord);
  $("clearBtn").addEventListener("click", clearWord);
  $("shuffleBtn").addEventListener("click", function () { shuffleTiles(); setMessage("Tiles shuffled.", ""); });
  $("hintBtn").addEventListener("click", hint);
  $("nextBtn").addEventListener("click", function () {
    if (levelIndex < LEVELS.length - 1) startLevel(levelIndex + 1);
  });
  $("replayBtn").addEventListener("click", function () {
    if (levelIndex >= LEVELS.length - 1 && gameOver) { totalScore = 0; bestStreak = 0; startLevel(0); }
    else startLevel(levelIndex);
  });

  document.addEventListener("keydown", function (e) {
    if ($("gameScreen").classList.contains("hidden")) return;
    if (e.key === "Enter") { e.preventDefault(); submitWord(); }
    else if (e.key === "Backspace") { e.preventDefault(); backspace(); }
    else if (e.key === "Escape") { clearWord(); }
    else if (/^[a-zA-Z]$/.test(e.key)) { typeLetter(e.key); }
  });

  if (!LEVELS.length || !WORDS.size) {
    setMessage("Word data failed to load — check that words-data.js sits next to index.html.", "bad");
  }
})();
