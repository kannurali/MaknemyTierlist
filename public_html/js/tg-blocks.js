(function () {
  "use strict";

  var root = document.getElementById("tb");
  if (!root) { return; }

  var tg = window.Telegram && window.Telegram.WebApp;

  var COLS = 10;
  var ROWS = 20;
  var HIDE = 2;
  var GH = ROWS + HIDE;
  var NEXT = 3;
  var LOCK_MS = 500;
  var LOCK_MOVES = 15;
  var DAS = 170;
  var ARR = 50;
  var SOFT_MS = 100;
  var SOFT_RAMP = 250;
  var AXIS_PX = 11;
  var STEP_LEAD = 0.2;
  var TAP_MS = 350;
  var DBL_MS = 300;
  var DBL_PX = 60;
  var GRAVITY = [700, 630, 570, 515, 465, 420, 380, 340, 310, 280, 250, 225, 205, 185, 165, 150];
  var LINE_PTS = [0, 100, 300, 500, 800];
  var BEST_KEY = "tb-best";
  var GAME = "blocks";
  var HOOKS = ["seed", "seq", "speed", "slow"];
  var TOP_FRESH = 60000;
  var OVER_AT = 1500;
  var TAU = Math.PI * 2;
  var NS = "http://www.w3.org/2000/svg";
  var PAL = { dark: "#070d1d", light: "#edf1f8" };

  var FRUITS = {
    magma: { base: "#ff5a24", light: "#ffb878", deep: "#a3200b", glow: "255,104,48", juice: ["#ffe08a", "#ffa63d", "#ff5a1f", "#c92a0e"] },
    love: { base: "#ff58a6", light: "#ffc4e1", deep: "#b01c63", glow: "255,92,170", juice: ["#ffe0ef", "#ff9fd0", "#ff5aa8", "#e3368a"] },
    buddha: { base: "#ffbd2b", light: "#fff1a8", deep: "#c06200", glow: "255,196,70", juice: ["#fff3b0", "#ffd34d", "#ffb21f", "#ff8c1a"] },
    diamond: { base: "#386cf4", light: "#a9c8ff", deep: "#192b9c", glow: "77,130,255", juice: ["#e1edff", "#8fbaff", "#4d82ff", "#2d4aed"] },
    dragon: { base: "#1fc276", light: "#98f4c6", deep: "#086640", glow: "90,232,150", juice: ["#dcffe9", "#86f2b8", "#33d184", "#f5c542"] },
    ghost: { base: "#e8e5dd", light: "#ffffff", deep: "#8c8574", glow: "240,236,226", juice: ["#ffffff", "#f3efe6", "#d9d3c4", "#b3ab98"] },
    ice: { base: "#67d4ff", light: "#e3f8ff", deep: "#1a7db3", glow: "130,220,255", juice: ["#ffffff", "#d6f5ff", "#8fe3ff", "#3fb2ec"] }
  };
  var SHAPES = {
    I: { n: 4, x: 3, c: [[0, 1], [1, 1], [2, 1], [3, 1]] },
    O: { n: 2, x: 4, c: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    T: { n: 3, x: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    S: { n: 3, x: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { n: 3, x: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    J: { n: 3, x: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { n: 3, x: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] }
  };
  var KIND_FRUIT = { I: "magma", O: "love", T: "buddha", S: "diamond", Z: "dragon", J: "ghost", L: "ice" };
  var FIDX = { magma: 0, love: 1, buddha: 2, diamond: 3, dragon: 4, ghost: 5, ice: 6 };
  var GRAYS = 8;
  var ORDER = ["I", "O", "T", "S", "Z", "J", "L"];
  var KICK = [
    [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]
  ];
  var KICK_I = [
    [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]]
  ];
  var KEYS = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowDown: "down", KeyS: "down",
    ArrowUp: "rotate", KeyW: "rotate",
    Space: "drop",
    KeyC: "hold", ShiftLeft: "hold", ShiftRight: "hold"
  };
  var ICONS = {
    pause: ["M9 6v12", "M15 6v12"],
    cup: ["M7.5 4h9v4.5a4.5 4.5 0 0 1-9 0V4z", "M7.5 6H5v1a3 3 0 0 0 3 3", "M16.5 6H19v1a3 3 0 0 1-3 3", "M12 13v5", "M8.5 20h7"]
  };

  var T = {
    title: "Блоксы",
    score: "Счёт",
    best: "Рекорд",
    hold: "Запас",
    next: "Дальше",
    lines: "Линии",
    level: "Уровень",
    startTouch: "Свайпни, чтобы начать",
    hintTouch: "Свайп влево/вправо — сдвиг, вверх — поворот, вниз — быстрее, два тапа — сброс, тап по «Запасу» — отложить.",
    startKeys: "Нажми любую клавишу, чтобы начать",
    hintKeys: "Стрелки или WASD — сдвиг и поворот, пробел — сброс, C или Shift — запас, P или Esc — пауза.",
    pause: "Пауза",
    resume: "Продолжить",
    over: "Игра окончена",
    record: "Новый рекорд!",
    again: "Ещё раз",
    points: "Очки",
    four: "ФРЕШ!",
    board: "Игровое поле",
    top: "Топ",
    topOpen: "Открыть топ игроков",
    topTitle: "Топ — Блоксы",
    close: "Закрыть",
    players: "Всего игроков: ",
    topWait: "Загружаем топ…",
    topTg: "Общий топ — в Telegram",
    topTest: "Тестовый режим, без топа",
    topErr: "Топ сейчас недоступен",
    topEmpty: "Пока никто не играл",
    placeWait: "Считаем место…",
    you: "Ты",
    lineForms: ["линия", "линии", "линий"]
  };

  var params = readParams();
  var SLOW = params.slow;

  function readParams() {
    var q = null;
    try { q = new URLSearchParams(window.location.search); } catch (e) { q = null; }
    function num(name, def, lo, hi) {
      var v = q ? parseFloat(q.get(name)) : NaN;
      return isFinite(v) && v >= lo && v <= hi ? v : def;
    }
    var seed = q ? parseInt(q.get("seed"), 10) : NaN;
    var sch = q ? q.get("scheme") : "";
    var seq = q ? String(q.get("seq") || "").toUpperCase().replace(/[^IOTSZJL]/g, "").slice(0, 200) : "";
    var hooked = false;
    for (var h = 0; q && h < HOOKS.length; h++) { if (q.has(HOOKS[h])) { hooked = true; } }
    return {
      hooked: hooked,
      menu: !!(q && q.get("from") === "games"),
      seq: seq,
      slow: num("slow", 1, 0.02, 4),
      speed: num("speed", 0, 0.05, 60),
      seed: isFinite(seed) ? seed : Math.floor(Math.random() * 1e9),
      scheme: sch === "light" || sch === "dark" ? sch : ""
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) {
    t = 1 - clamp(t, 0, 1);
    return 1 - t * t * t;
  }
  function easeOutBack(t, k) {
    var c = k == null ? 1.7 : k;
    t = clamp(t, 0, 1) - 1;
    return 1 + t * t * ((c + 1) * t + c);
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) { h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); }
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgba(c, a) {
    return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a == null ? 1 : Math.round(a * 1000) / 1000) + ")";
  }
  function ver(v) {
    try { return !!(tg && typeof tg.isVersionAtLeast === "function" && tg.isVersionAtLeast(v)); } catch (e) { return false; }
  }
  function inTelegram() {
    return !!(tg && typeof tg.initData === "string" && tg.initData !== "");
  }
  function call(fn) {
    try { fn(); } catch (e) { return; }
  }
  function raf(fn) {
    if (typeof window.requestAnimationFrame === "function") { return window.requestAnimationFrame(fn); }
    return window.setTimeout(function () { fn(Date.now()); }, 16);
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function icon(name) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    var list = ICONS[name] || [];
    for (var i = 0; i < list.length; i++) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", list[i]);
      s.appendChild(p);
    }
    return s;
  }

  var ROT = {};
  ORDER.forEach(function (k) {
    var sh = SHAPES[k];
    ROT[k] = [];
    for (var r = 0; r < 4; r++) {
      var out = [];
      for (var i = 0; i < sh.c.length; i++) {
        var x = sh.c[i][0];
        var y = sh.c[i][1];
        for (var j = 0; j < r; j++) {
          var t = x;
          x = sh.n - 1 - y;
          y = t;
        }
        out.push([x, y]);
      }
      ROT[k].push(out);
    }
  });
  function norm(cells) {
    var mx = 99;
    var my = 99;
    for (var i = 0; i < cells.length; i++) {
      mx = Math.min(mx, cells[i][0]);
      my = Math.min(my, cells[i][1]);
    }
    var out = [];
    for (var j = 0; j < cells.length; j++) { out.push([cells[j][0] - mx, cells[j][1] - my]); }
    return out;
  }
  function dims(cells) {
    var w = 0;
    var h = 0;
    for (var i = 0; i < cells.length; i++) {
      w = Math.max(w, cells[i][0] + 1);
      h = Math.max(h, cells[i][1] + 1);
    }
    return { w: w, h: h };
  }

  function emptyRow() {
    var row = [];
    for (var x = 0; x < COLS; x++) { row.push(null); }
    return row;
  }
  function emptyGrid() {
    var g = [];
    for (var y = 0; y < GH; y++) { g.push(emptyRow()); }
    return g;
  }
  function fits(g, cells, ox, oy) {
    for (var i = 0; i < cells.length; i++) {
      var x = ox + cells[i][0];
      var y = oy + cells[i][1];
      if (x < 0 || x >= COLS || y >= GH || y < 0) { return false; }
      if (g[y][x]) { return false; }
    }
    return true;
  }
  function landY(g, cells, ox, oy) {
    while (fits(g, cells, ox, oy + 1)) { oy++; }
    return oy;
  }
  function absCells(cells, ox, oy) {
    var out = [];
    for (var i = 0; i < cells.length; i++) { out.push([cells[i][0] + ox, cells[i][1] + oy]); }
    return out;
  }
  function fullRows(g) {
    var out = [];
    for (var y = 0; y < GH; y++) {
      var full = true;
      for (var x = 0; x < COLS; x++) { if (!g[y][x]) { full = false; break; } }
      if (full) { out.push(y); }
    }
    return out;
  }

  var calm = false;
  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (e) { mq = null; }
  calm = !!(mq && mq.matches);
  var keysFirst = false;
  try { keysFirst = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches); } catch (e) { keysFirst = false; }

  var rand = rng(params.seed);
  var fxr = rng(params.seed ^ 0x5bd1e995);

  var grid = emptyGrid();
  var bag = [];
  var queue = [];
  var seqAt = 0;
  var lastKeys = false;
  var pieces = 0;
  var net = { run: null, gen: 0, top: null, topAt: 0 };
  var topOpen = false;
  var narrow = false;
  var cur = null;
  var pieceId = 0;
  var holdK = null;
  var held = false;
  var score = 0;
  var lines = 0;
  var level = 1;
  var best = readBest();
  var phase = "ready";
  var record = false;
  var simNow = 0;
  var lastTs = -1;
  var fall = 0;
  var softAt = 0;
  var gest = null;
  var lastTap = null;
  var lockStart = -1;
  var lowest = 0;
  var resets = 0;
  var waitUntil = 0;
  var softHeld = false;
  var dirs = [];
  var rep = null;
  var overAt = 0;
  var timers = [];
  var epoch = 0;

  var clearFx = null;
  var lockFx = null;
  var touchFx = null;
  var trailFx = null;
  var wordFx = null;
  var levelFx = null;
  var shakeFx = null;
  var parts = [];
  var rings = [];
  var dust = [];

  var pal = null;
  var view = { w: 0, h: 0, dpr: 0, s: 1, ready: false };
  var atlases = {};
  var boardCv = document.createElement("canvas");
  var boardKey = "";

  var frame;
  var board;
  var canvas;
  var ctx;
  var scoreEl;
  var plusEl;
  var bestEl;
  var linesEl;
  var levelEl;
  var meterEl;
  var holdBox;
  var holdCv;
  var nextCv;
  var chipEl;
  var levelPlaque;
  var levelPlaqueV;
  var overEl;
  var overTitle;
  var overNum;
  var overLines;
  var overLevel;
  var overBtn;
  var pauseBtn;
  var placeEl;
  var topBtn;
  var cardTopBtn;
  var topEl;
  var topList;
  var topNote;
  var topFoot;
  var topClose;

  function readPalette() {
    var cs = window.getComputedStyle(document.documentElement);
    function col(n, d) {
      var s = (cs.getPropertyValue(n) || "").trim();
      return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s) ? s : d;
    }
    function num(n, d) {
      var v = parseFloat(cs.getPropertyValue(n));
      return isFinite(v) ? v : d;
    }
    var id = (cs.getPropertyValue("--tb-scheme") || "").trim() || "dark";
    return {
      id: id,
      light: id === "light",
      laneA: col("--tb-lane-a", "#0a1430"),
      laneB: col("--tb-lane-b", "#0d1a3b"),
      dot: col("--tb-dot", "#1c2d5c"),
      sheen: col("--tb-sheen", "#13244a"),
      vignette: col("--tb-vignette", "#030814"),
      hollow: col("--tb-hollow", "#000510"),
      hollowA: num("--tb-hollow-a", 0.42),
      dead: col("--tb-dead", "#44506e"),
      flash: col("--tb-flash", "#ffffff"),
      dust: col("--tb-dust", "#a9bdf0"),
      sweep: col("--tb-sweep", "#61b5e9"),
      line: (cs.getPropertyValue("--tb-board-line") || "").trim() || "rgba(140,180,255,.08)",
      shadow: col("--tb-shadow", "#000510"),
      shadowA: num("--tb-shadow-a", 0.5)
    };
  }

  var toneCache = {};
  function tone(fk, g) {
    var key = fk + "|" + pal.id + "|" + g;
    if (toneCache[key]) { return toneCache[key]; }
    var f = FRUITS[fk];
    var d = hexRgb(pal.dead);
    function grayOf(c) {
      var l = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
      var m = 0.72 + 0.56 * l;
      return [clamp(d[0] * m, 0, 255), clamp(d[1] * m, 0, 255), clamp(d[2] * m, 0, 255)];
    }
    var b0 = hexRgb(f.base);
    var l0 = hexRgb(f.light);
    var d0 = hexRgb(f.deep);
    var t = {
      base: mix(b0, grayOf(b0), g),
      light: mix(l0, grayOf(l0), g),
      deep: mix(d0, mix(grayOf(d0), [0, 0, 0], 0.25), g),
      g: g
    };
    toneCache[key] = t;
    return t;
  }

  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function sparkle(c, x, y, R, a) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -R);
    c.quadraticCurveTo(R * 0.12, -R * 0.12, R, 0);
    c.quadraticCurveTo(R * 0.12, R * 0.12, 0, R);
    c.quadraticCurveTo(-R * 0.12, R * 0.12, -R, 0);
    c.quadraticCurveTo(-R * 0.12, -R * 0.12, 0, -R);
    c.fillStyle = "rgba(255,255,255," + a + ")";
    c.fill();
    c.restore();
  }

  function paintCell(c, x, y, s, fk, g) {
    var t = tone(fk, g || 0);
    var p = s * 0.05;
    var w = s - p * 2;
    var r = w * 0.26;
    var X = x + p;
    var Y = y + p;
    rr(c, X, Y + s * 0.045, w, w, r);
    c.fillStyle = rgba(hexRgb(pal.shadow), pal.shadowA * 0.6);
    c.fill();
    c.save();
    rr(c, X, Y, w, w, r);
    var lg = c.createLinearGradient(X, Y, X + w * 0.45, Y + w);
    lg.addColorStop(0, rgba(t.light));
    lg.addColorStop(0.4, rgba(t.base));
    lg.addColorStop(1, rgba(t.deep));
    c.fillStyle = lg;
    c.fill();
    c.clip();
    var rg = c.createRadialGradient(X + w * 0.64, Y + w * 1.04, 0, X + w * 0.64, Y + w * 1.04, w * 0.72);
    rg.addColorStop(0, rgba(t.light, 0.6 * (1 - t.g)));
    rg.addColorStop(1, rgba(t.light, 0));
    c.fillStyle = rg;
    c.fillRect(X, Y, w, w);
    var q = w * 0.21;
    rr(c, X + q, Y + q, w - q * 2, w - q * 2, r * 0.5);
    var tg2 = c.createLinearGradient(0, Y + q, 0, Y + w - q);
    tg2.addColorStop(0, rgba(t.light, 0.26));
    tg2.addColorStop(1, rgba(t.deep, 0.16));
    c.fillStyle = tg2;
    c.fill();
    rr(c, X + w * 0.14, Y + w * 0.075, w * 0.72, w * 0.3, w * 0.15);
    var gg = c.createLinearGradient(0, Y + w * 0.075, 0, Y + w * 0.375);
    gg.addColorStop(0, "rgba(255,255,255," + (0.62 * (1 - t.g * 0.75)).toFixed(3) + ")");
    gg.addColorStop(1, "rgba(255,255,255,0.02)");
    c.fillStyle = gg;
    c.fill();
    c.restore();
    var lw = Math.max(1, s * 0.045);
    rr(c, X + lw / 2, Y + lw / 2, w - lw, w - lw, r - lw / 2);
    c.strokeStyle = rgba(t.deep, 0.95);
    c.lineWidth = lw;
    c.stroke();
    if (t.g < 0.45 && s >= 12) { sparkle(c, X + w * 0.27, Y + w * 0.25, w * 0.115, (0.95 * (1 - t.g * 2)).toFixed(3)); }
  }

  function atlas(px) {
    var key = px + "|" + pal.id;
    var a = atlases[key];
    if (!a) {
      var cv = document.createElement("canvas");
      cv.width = px * 7;
      cv.height = px * (GRAYS + 1);
      a = { cv: cv, c: cv.getContext("2d"), done: {} };
      atlases[key] = a;
    }
    return a;
  }
  function stamp(c, x, y, s, fk, g, dpr, dest) {
    var q = g ? Math.round(clamp(g, 0, 1) * GRAYS) : 0;
    var px = Math.max(4, Math.round(s * dpr));
    var a = atlas(px);
    var fi = FIDX[fk];
    var slot = fi * 16 + q;
    if (!a.done[slot]) {
      a.c.save();
      a.c.translate(fi * px, q * px);
      paintCell(a.c, 0, 0, px, fk, q / GRAYS);
      a.c.restore();
      a.done[slot] = 1;
    }
    var d = dest || s;
    c.drawImage(a.cv, fi * px, q * px, px, px, x, y, d, d);
  }

  function paintBoard(c, cols, rows, s) {
    var W = cols * s;
    var H = rows * s;
    c.fillStyle = pal.laneA;
    c.fillRect(0, 0, W, H);
    c.fillStyle = pal.laneB;
    for (var i = 1; i < cols; i += 2) { c.fillRect(i * s, 0, s, H); }
    var sh = hexRgb(pal.sheen);
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(sh, 0.5));
    g.addColorStop(0.4, rgba(sh, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.beginPath();
    var d = Math.max(0.9, s * 0.07);
    for (var a = 1; a < cols; a++) {
      for (var b = 1; b < rows; b++) {
        c.moveTo(a * s + d, b * s);
        c.arc(a * s, b * s, d, 0, TAU);
      }
    }
    c.fillStyle = pal.dot;
    c.fill();
    var vg = hexRgb(pal.vignette);
    var rg = c.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.78);
    rg.addColorStop(0, rgba(vg, 0));
    rg.addColorStop(1, rgba(vg, 0.5));
    c.fillStyle = rg;
    c.fillRect(0, 0, W, H);
    rr(c, 0.5, 0.5, W - 1, H - 1, 12);
    c.strokeStyle = pal.line;
    c.lineWidth = 1;
    c.stroke();
  }
  function drawBoard(c) {
    var key = view.w + "|" + view.h + "|" + view.dpr + "|" + pal.id;
    if (key !== boardKey) {
      boardKey = key;
      boardCv.width = canvas.width;
      boardCv.height = canvas.height;
      var bc = boardCv.getContext("2d");
      bc.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      paintBoard(bc, COLS, ROWS, view.s);
    }
    c.drawImage(boardCv, 0, 0, view.w, view.h);
  }

  function outline(cells) {
    var set = {};
    for (var i = 0; i < cells.length; i++) { set[cells[i][0] + "," + cells[i][1]] = 1; }
    function has(x, y) { return !!set[x + "," + y]; }
    var D = [
      { nx: 0, ny: -1, tx: 1, ty: 0 },
      { nx: 1, ny: 0, tx: 0, ty: 1 },
      { nx: 0, ny: 1, tx: -1, ty: 0 },
      { nx: -1, ny: 0, tx: 0, ty: -1 }
    ];
    var segs = [];
    for (var j = 0; j < cells.length; j++) {
      var px = cells[j][0];
      var py = cells[j][1];
      for (var k = 0; k < 4; k++) {
        var d = D[k];
        if (has(px + d.nx, py + d.ny)) { continue; }
        var cx = px + 0.5 + d.nx * 0.5;
        var cy = py + 0.5 + d.ny * 0.5;
        var ends = [];
        for (var e = -1; e <= 1; e += 2) {
          var bx = px + e * d.tx;
          var by = py + e * d.ty;
          var kind = !has(bx, by) ? -1 : has(bx + d.nx, by + d.ny) ? 1 : 0;
          ends.push({ x: cx + e * d.tx * 0.5, y: cy + e * d.ty * 0.5, k: kind, e: e });
        }
        segs.push({ a: ends[0], b: ends[1], d: d });
      }
    }
    return segs;
  }
  function paintGhost(c, cells, kind, ox, oy, s) {
    var f = FRUITS[KIND_FRUIT[kind]];
    var abs = absCells(cells, ox, oy - HIDE);
    var p = s * 0.07;
    var w = s - p * 2;
    var line = pal.light ? mix(hexRgb(f.base), hexRgb(f.deep), 0.35) : mix(hexRgb(f.light), hexRgb(f.base), 0.12);
    for (var i = 0; i < abs.length; i++) {
      rr(c, abs[i][0] * s + p, abs[i][1] * s + p, w, w, w * 0.24);
      c.fillStyle = rgba(hexRgb(f.base), pal.light ? 0.16 : 0.17);
      c.fill();
    }
    var lw = Math.max(1.5, s * 0.085);
    var inset = lw * 0.5 + s * 0.06;
    var segs = outline(abs);
    c.lineWidth = lw;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = rgba(line, 0.92);
    c.beginPath();
    for (var j = 0; j < segs.length; j++) {
      var sg = segs[j];
      var d = sg.d;
      var pts = [sg.a, sg.b];
      for (var k = 0; k < 2; k++) {
        var q = pts[k];
        var x = q.x * s - d.nx * inset + q.e * d.tx * inset * q.k;
        var y = q.y * s - d.ny * inset + q.e * d.ty * inset * q.k;
        if (k === 0) { c.moveTo(x, y); } else { c.lineTo(x, y); }
      }
    }
    c.stroke();
  }
  function flashCell(c, x, y, s, a) {
    if (a <= 0) { return; }
    var p = s * 0.05;
    rr(c, x + p, y + p, s - p * 2, s - p * 2, (s - p * 2) * 0.26);
    c.fillStyle = rgba(hexRgb(pal.flash), a);
    c.fill();
  }

  function paintQueue(c, w, h, kinds, dpr) {
    var n = kinds.length;
    var weights = [];
    var total = 0;
    for (var i = 0; i < n; i++) {
      var wt = n > 1 && i === 0 ? 1.3 : 1;
      weights.push(wt);
      total += wt;
    }
    var pos = 0;
    for (var j = 0; j < n; j++) {
      var len = h * weights[j] / total;
      if (!kinds[j]) { pos += len; continue; }
      var cells = norm(ROT[kinds[j]][0]);
      var d = dims(cells);
      var s = Math.min(w / 4.3, len / 2.6) * (j === 0 ? 1 : 0.8);
      var x0 = w / 2 - d.w * s / 2;
      var y0 = pos + len / 2 - d.h * s / 2;
      for (var k = 0; k < cells.length; k++) {
        stamp(c, x0 + cells[k][0] * s, y0 + cells[k][1] * s, s, KIND_FRUIT[kinds[j]], 0, dpr);
      }
      pos += len;
    }
  }

  function makeBurst(x, y, fk, at, power) {
    var f = FRUITS[fk];
    var n = Math.round(6 + 4 * power);
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * TAU + fxr() * 0.8;
      var sp = (1.8 + fxr() * 2.6) * power;
      parts.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1.6 * power,
        r: 0.055 + fxr() * 0.09,
        at: at,
        life: 460 + fxr() * 320,
        col: f.juice[i % f.juice.length]
      });
    }
  }
  function drawParts(c, s) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      var age = simNow - p.at;
      if (age > p.life) { parts.splice(i, 1); continue; }
      if (age < 0) { continue; }
      var a = age / 1000;
      var m = (1 - Math.exp(-5 * a)) / 5;
      var u = age / p.life;
      c.globalAlpha = 1 - u * u;
      c.beginPath();
      c.arc((p.x + p.vx * m) * s, (p.y + p.vy * m + 7 * a * a - HIDE) * s, Math.max(0.5, p.r * s * (1 - 0.4 * u)), 0, TAU);
      c.fillStyle = p.col;
      c.fill();
    }
    c.globalAlpha = 1;
  }
  function drawRings(c, s) {
    for (var i = rings.length - 1; i >= 0; i--) {
      var g = rings[i];
      var u = (simNow - g.at) / g.life;
      if (u >= 1) { rings.splice(i, 1); continue; }
      if (u < 0) { continue; }
      var eu = easeOutCubic(u);
      c.beginPath();
      c.arc(g.x * s, (g.y - HIDE) * s, lerp(g.r0, g.r1, eu) * s, 0, TAU);
      c.strokeStyle = "rgba(" + g.col + "," + (g.a * (1 - u)).toFixed(3) + ")";
      c.lineWidth = Math.max(0.5, g.w * s * (1 - eu));
      c.stroke();
    }
  }
  function makeDust(cells, at, power) {
    if (calm) { return; }
    var set = {};
    for (var i = 0; i < cells.length; i++) { set[cells[i][0] + "," + cells[i][1]] = 1; }
    for (var j = 0; j < cells.length; j++) {
      var p = cells[j];
      if (set[p[0] + "," + (p[1] + 1)]) { continue; }
      for (var e = -1; e <= 1; e += 2) {
        dust.push({
          x: p[0] + 0.5 + e * 0.36,
          y: p[1] + 0.96,
          vx: e * (0.9 + fxr() * 0.9) * power,
          vy: -(0.2 + fxr() * 0.45) * power,
          r0: 0.06,
          r1: (0.18 + fxr() * 0.12) * Math.sqrt(power),
          at: at + fxr() * 40,
          life: 380 + fxr() * 220
        });
      }
    }
  }
  function drawDust(c, s) {
    var d = hexRgb(pal.dust);
    for (var i = dust.length - 1; i >= 0; i--) {
      var p = dust[i];
      var age = simNow - p.at;
      if (age > p.life) { dust.splice(i, 1); continue; }
      if (age < 0) { continue; }
      var a = age / 1000;
      var m = (1 - Math.exp(-4 * a)) / 4;
      var u = age / p.life;
      c.beginPath();
      c.arc((p.x + p.vx * m) * s, (p.y + p.vy * m - HIDE) * s, lerp(p.r0, p.r1, easeOutCubic(u)) * s, 0, TAU);
      c.fillStyle = rgba(d, 0.5 * Math.pow(1 - u, 1.6));
      c.fill();
    }
  }
  function squash(u, power) {
    if (calm || u < 0 || u > 420 || !power) { return { sx: 1, sy: 1 }; }
    var k = Math.exp(-u / 70) * Math.cos(u * 0.032) * power;
    return { sx: 1 + 0.07 * k, sy: 1 - 0.12 * k };
  }
  function drawTrail(c, s) {
    if (!trailFx) { return; }
    var u = (simNow - trailFx.at) / 360;
    if (u >= 1 || u < 0) {
      if (u >= 1) { trailFx = null; }
      return;
    }
    var f = FRUITS[KIND_FRUIT[trailFx.kind]];
    var base = hexRgb(f.base);
    var light = hexRgb(f.light);
    var tops = {};
    var cells = trailFx.cells;
    for (var i = 0; i < cells.length; i++) {
      var x = cells[i][0];
      if (tops[x] == null || cells[i][1] < tops[x]) { tops[x] = cells[i][1]; }
    }
    var fade = 1 - easeOutCubic(u);
    var keys = Object.keys(tops);
    for (var j = 0; j < keys.length; j++) {
      var cx = (trailFx.x + parseInt(keys[j], 10)) * s;
      var top = Math.max(0, (trailFx.y0 + tops[keys[j]] - HIDE)) * s;
      var bot = (trailFx.y1 + tops[keys[j]] - HIDE) * s + s * 0.5;
      if (bot - top < s) { continue; }
      var w = s * (0.8 - 0.35 * u);
      var g = c.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, rgba(base, 0));
      g.addColorStop(1, rgba(base, 0.6 * fade));
      c.fillStyle = g;
      rr(c, cx + (s - w) / 2, top, w, bot - top, w / 2);
      c.fill();
      var cw = s * 0.14;
      var g2 = c.createLinearGradient(0, top, 0, bot);
      g2.addColorStop(0, rgba(light, 0));
      g2.addColorStop(1, rgba(light, 0.9 * fade));
      c.fillStyle = g2;
      rr(c, cx + (s - cw) / 2, top + (bot - top) * 0.3, cw, (bot - top) * 0.7, cw / 2);
      c.fill();
    }
  }
  function drawWord(c, s) {
    if (!wordFx) { return; }
    var u = simNow - wordFx.at;
    if (u > 1500) {
      wordFx = null;
      return;
    }
    if (u < 0) { return; }
    var size = Math.round(s * 2.1);
    var k = calm ? 1 : u < 340 ? easeOutBack(u / 340, 2.6) : 1;
    var a = u < 1080 ? 1 : 1 - (u - 1080) / 420;
    var lift = calm || u < 1080 ? 0 : (u - 1080) / 420 * size * 0.6;
    var f = FRUITS[wordFx.fk];
    c.save();
    c.globalAlpha = clamp(a, 0, 1);
    c.translate(COLS * s / 2, (wordFx.row - HIDE + 0.4) * s - lift);
    c.rotate(-0.07);
    c.scale(Math.max(0.01, k), Math.max(0.01, k));
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.font = size + "px Bootshaus, Impact, sans-serif";
    c.lineWidth = size * 0.2;
    c.strokeStyle = "#061238";
    c.strokeText(T.four, 0, size * 0.11);
    c.fillStyle = f.base;
    c.fillText(T.four, 0, size * 0.11);
    c.strokeText(T.four, 0, 0);
    c.fillStyle = "#ffffff";
    c.fillText(T.four, 0, 0);
    var ss = Math.round(size * 0.44);
    c.font = ss + "px Bootshaus, Impact, sans-serif";
    c.lineWidth = ss * 0.24;
    c.strokeText(wordFx.sub, 0, size * 0.78);
    c.fillStyle = f.light;
    c.fillText(wordFx.sub, 0, size * 0.78);
    c.restore();
  }
  function drawSweep(c) {
    if (!levelFx) { return; }
    var u = (simNow - levelFx.at) / 800;
    if (u >= 1) {
      levelFx = null;
      return;
    }
    if (u < 0 || calm) { return; }
    var e = easeOutCubic(u);
    var H = view.h;
    var y = lerp(H * 1.15, -H * 0.3, e);
    var bh = H * 0.34;
    var col = hexRgb(pal.sweep);
    var g = c.createLinearGradient(0, y - bh / 2, 0, y + bh / 2);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.5, rgba(col, (pal.light ? 0.22 : 0.32) * (1 - u * 0.6)));
    g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.fillRect(0, y - bh / 2, view.w, bh);
  }

  function refillQueue() {
    while (queue.length < NEXT) {
      if (params.seq) {
        queue.push(params.seq.charAt(seqAt % params.seq.length));
        seqAt++;
        continue;
      }
      if (!bag.length) {
        bag = ORDER.slice();
        for (var i = bag.length - 1; i > 0; i--) {
          var j = Math.floor(rand() * (i + 1));
          var t = bag[i];
          bag[i] = bag[j];
          bag[j] = t;
        }
      }
      queue.push(bag.shift());
    }
  }
  function curCells() {
    return ROT[cur.kind][cur.rot];
  }
  function fallInterval() {
    var g = gravityMs();
    if (!softHeld) { return g; }
    return 1 / lerp(1 / g, 1 / Math.min(g, SOFT_MS), smooth(0, SOFT_RAMP, simNow - softAt));
  }
  function gravityMs() {
    if (params.speed) { return 1000 / params.speed; }
    return GRAVITY[Math.min(GRAVITY.length - 1, level - 1)];
  }
  function spawn(kind) {
    if (!kind) {
      refillQueue();
      kind = queue.shift();
      refillQueue();
    }
    pieceId++;
    cur = { kind: kind, rot: 0, x: SHAPES[kind].x, y: 0, id: pieceId };
    if (!fits(grid, curCells(), cur.x, cur.y)) {
      gameOver();
      return false;
    }
    if (fits(grid, curCells(), cur.x, cur.y + 1)) { cur.y++; }
    lowest = cur.y;
    resets = 0;
    lockStart = -1;
    fall = 0;
    paintMinis();
    syncData();
    return true;
  }
  function onGround() {
    return !fits(grid, curCells(), cur.x, cur.y + 1);
  }
  function afterShift() {
    if (lockStart >= 0 && resets < LOCK_MOVES) {
      resets++;
      lockStart = onGround() ? simNow : -1;
    } else if (lockStart >= 0 && !onGround()) {
      lockStart = -1;
    }
    syncData();
  }
  function move(dx) {
    if (!cur || !canAct()) { return false; }
    if (!fits(grid, curCells(), cur.x + dx, cur.y)) { return false; }
    cur.x += dx;
    afterShift();
    return true;
  }
  function rotate() {
    if (!cur || !canAct() || cur.kind === "O") { return false; }
    var to = (cur.rot + 1) % 4;
    var cells = ROT[cur.kind][to];
    var table = cur.kind === "I" ? KICK_I[cur.rot] : KICK[cur.rot];
    for (var i = 0; i < table.length; i++) {
      var nx = cur.x + table[i][0];
      var ny = cur.y + table[i][1];
      if (fits(grid, cells, nx, ny)) {
        cur.x = nx;
        cur.y = ny;
        cur.rot = to;
        if (cur.y > lowest) {
          lowest = cur.y;
          resets = 0;
        }
        afterShift();
        return true;
      }
    }
    return false;
  }
  function stepDown(soft) {
    if (!fits(grid, curCells(), cur.x, cur.y + 1)) { return false; }
    cur.y++;
    if (soft) { addScore(1, false); }
    if (cur.y > lowest) {
      lowest = cur.y;
      resets = 0;
    }
    lockStart = -1;
    if (onGround()) {
      touchFx = { id: cur.id, at: simNow };
      makeDust(absCells(curCells(), cur.x, cur.y), simNow, 0.8);
    }
    syncData();
    return true;
  }
  function hardDrop() {
    if (!cur || !canAct()) { return; }
    var y0 = cur.y;
    var y1 = landY(grid, curCells(), cur.x, cur.y);
    var d = y1 - y0;
    cur.y = y1;
    if (d > 0) {
      addScore(d * 2, false);
      if (!calm) { trailFx = { cells: curCells(), kind: cur.kind, x: cur.x, y0: y0, y1: y1, at: simNow }; }
    }
    lockPiece(true);
  }
  function holdPiece() {
    if (!cur || !canAct() || held) { return; }
    var k = cur.kind;
    var from = holdK;
    holdK = k;
    held = true;
    touchFx = null;
    spawn(from || null);
    paintMinis();
    syncData();
  }
  function canAct() {
    return phase === "live" && simNow >= waitUntil;
  }

  function lockPiece(hard) {
    var cells = absCells(curCells(), cur.x, cur.y);
    var kind = cur.kind;
    var hidden = true;
    pieces++;
    for (var i = 0; i < cells.length; i++) {
      grid[cells[i][1]][cells[i][0]] = kind;
      if (cells[i][1] >= HIDE) { hidden = false; }
    }
    cur = null;
    held = false;
    lockStart = -1;
    touchFx = null;
    haptic("light");
    if (hard) {
      makeDust(cells, simNow, 1.6);
      if (!calm) { shakeFx = { at: simNow, amp: 3.5 }; }
    }
    var rows = fullRows(grid);
    if (rows.length) {
      lockFx = null;
      clearLines(rows);
    } else {
      lockFx = { cells: cells, kind: kind, at: simNow, power: hard ? 1.5 : 0 };
      waitUntil = simNow;
    }
    if (hidden) {
      gameOver();
      return;
    }
    if (!rows.length && phase === "live") {
      spawn(null);
      return;
    }
    paintMinis();
    syncData();
  }

  function clearLines(rows) {
    var at = simNow;
    var n = rows.length;
    var snap = {};
    var pops = {};
    var lastPop = 0;
    for (var r = 0; r < n; r++) {
      for (var x = 0; x < COLS; x++) {
        var k = grid[rows[r]][x];
        var key = x + "," + rows[r];
        snap[key] = k;
        var pa = calm ? 0 : 40 + Math.abs(x - 4.5) * 18 + r * 25;
        pops[key] = pa;
        lastPop = Math.max(lastPop, pa);
        if (!calm) {
          makeBurst(x + 0.5, rows[r] + 0.5, KIND_FRUIT[k], at + pa, n === 4 ? 1.45 : 1);
          if (n < 4 || x % 2 === 0) { rings.push({ x: x + 0.5, y: rows[r] + 0.5, at: at + pa, life: 440, r0: 0.2, r1: n === 4 ? 1.05 : 0.8, w: 0.08, col: FRUITS[KIND_FRUIT[k]].glow, a: 0.55 }); }
        }
      }
    }
    var keep = [];
    var fallBy = [];
    var below = 0;
    for (var y = GH - 1; y >= 0; y--) {
      if (rows.indexOf(y) >= 0) {
        below++;
        continue;
      }
      keep.unshift(grid[y]);
      fallBy.unshift(below);
    }
    while (keep.length < GH) {
      keep.unshift(emptyRow());
      fallBy.unshift(n);
    }
    grid = keep;
    var fallAt = calm ? 120 : lastPop + 230;
    var fallDur = calm ? 0 : 200;
    clearFx = { at: at, rows: rows.slice(), snap: snap, pops: pops, lastPop: lastPop, fallAt: fallAt, fallDur: fallDur, fallBy: fallBy };
    waitUntil = at + fallAt + fallDur;
    var pts = LINE_PTS[n] * level;
    lines += n;
    var lv = 1 + Math.floor(lines / 10);
    addScore(pts, true);
    if (n === 4) {
      wordFx = { at: at + 120, row: rows[0], sub: "+" + pts, fk: "magma" };
      if (!calm) { shakeFx = { at: at + 60, amp: 5 }; }
      haptic("heavy");
    } else {
      haptic("success");
    }
    if (lv !== level) {
      level = lv;
      levelUp(at + 120);
    }
    syncNums();
  }

  function levelUp(at) {
    levelFx = { at: at };
    levelPlaqueV.textContent = String(level);
    later(at, function () {
      levelPlaque.classList.remove("is-on");
      void levelPlaque.offsetWidth;
      levelPlaque.classList.add("is-on");
    });
  }

  function addScore(v, pop) {
    if (!v) { return; }
    score += v;
    scoreEl.textContent = String(score);
    if (pop && !calm) {
      plusEl.textContent = "+" + v;
      scoreEl.classList.remove("is-pop");
      plusEl.classList.remove("is-on");
      void scoreEl.offsetWidth;
      scoreEl.classList.add("is-pop");
      plusEl.classList.add("is-on");
    }
  }

  function later(at, fn) {
    timers.push({ at: at, fn: fn, epoch: epoch });
  }
  function runTimers() {
    for (var guard = 0; guard < 32; guard++) {
      var idx = -1;
      for (var i = 0; i < timers.length; i++) {
        if (timers[i].at <= simNow && (idx < 0 || timers[i].at < timers[idx].at)) { idx = i; }
      }
      if (idx < 0) { return; }
      var t = timers.splice(idx, 1)[0];
      if (t.epoch === epoch) { t.fn(t.at); }
    }
  }

  function haptic(kind) {
    if (!inTelegram() || !ver("6.1") || !tg.HapticFeedback) { return; }
    call(function () {
      if (kind === "error" || kind === "success") { tg.HapticFeedback.notificationOccurred(kind); }
      else { tg.HapticFeedback.impactOccurred(kind); }
    });
  }

  function gameOver() {
    if (phase === "over") { return; }
    phase = "over";
    overAt = simNow;
    cur = null;
    rep = null;
    dirs = [];
    softHeld = false;
    record = score > best;
    if (record) {
      best = score;
      saveBest(best);
      bestEl.textContent = String(best);
    }
    haptic("error");
    endRun();
    later(simNow + (calm ? 0 : OVER_AT), showOver);
    sync();
  }
  function showOver() {
    if (phase !== "over") { return; }
    overEl.classList.toggle("is-record", record);
    overEl.classList.remove("is-pause");
    overTitle.textContent = record ? T.record : T.over;
    overNum.textContent = String(score);
    overEl.classList.remove("is-pause");
    overLines.textContent = String(lines);
    overLevel.textContent = String(level);
    overBtn.textContent = T.again;
    overEl.hidden = false;
    if (lastKeys) { call(function () { overBtn.focus({ preventScroll: true }); }); }
  }

  function resetState() {
    epoch++;
    timers = [];
    grid = emptyGrid();
    bag = [];
    queue = [];
    seqAt = 0;
    cur = null;
    holdK = null;
    held = false;
    score = 0;
    lines = 0;
    level = 1;
    pieces = 0;
    record = false;
    fall = 0;
    lockStart = -1;
    waitUntil = simNow;
    softHeld = false;
    dirs = [];
    rep = null;
    clearFx = null;
    lockFx = null;
    touchFx = null;
    trailFx = null;
    wordFx = null;
    levelFx = null;
    shakeFx = null;
    parts = [];
    rings = [];
    dust = [];
    levelPlaque.classList.remove("is-on");
    scoreEl.textContent = "0";
    frame.style.transform = "";
    syncNums();
    spawn(null);
  }
  function begin() {
    if (phase !== "ready") { return; }
    phase = "live";
    lastTs = -1;
    fall = 0;
    startRun();
    sync();
  }
  function restart() {
    overEl.hidden = true;
    resetState();
    phase = "live";
    lastTs = -1;
    startRun();
    sync();
  }

  function scoring() {
    return inTelegram() && !params.hooked;
  }
  function api(body, done) {
    if (!inTelegram() || typeof window.fetch !== "function") {
      done(null, 0);
      return;
    }
    body.init = tg.initData;
    body.game = GAME;
    var finished = false;
    function fin(j, s) {
      if (finished) { return; }
      finished = true;
      done(j, s);
    }
    var ctl = null;
    try { ctl = typeof window.AbortController === "function" ? new window.AbortController() : null; } catch (e) { ctl = null; }
    var tm = window.setTimeout(function () {
      if (ctl) { call(function () { ctl.abort(); }); }
      fin(null, 0);
    }, 10000);
    var opts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin", cache: "no-store" };
    if (ctl) { opts.signal = ctl.signal; }
    try {
      window.fetch("api/tg_game.php", opts).then(function (r) {
        return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: null }; });
      }).then(function (x) {
        window.clearTimeout(tm);
        fin(x.s === 200 && x.j && x.j.ok ? x.j : null, x.s);
      }, function () {
        window.clearTimeout(tm);
        fin(null, 0);
      });
    } catch (e) {
      window.clearTimeout(tm);
      fin(null, 0);
    }
  }
  function startRun() {
    net.gen++;
    net.run = null;
    if (!scoring()) { return; }
    var gen = net.gen;
    api({ act: "start" }, function (j) {
      if (gen === net.gen && j && typeof j.run === "string") { net.run = j.run; }
    });
  }
  function endRun() {
    var run = net.run;
    net.run = null;
    net.gen++;
    var gen = net.gen;
    if (!inTelegram()) {
      setPlace(T.topTg, "");
      return;
    }
    if (params.hooked) {
      setPlace(T.topTest, "");
      return;
    }
    setPlace(T.placeWait, "is-wait");
    var done = function (j) {
      if (j) {
        if (j.top) {
          net.top = j;
          net.topAt = Date.now();
          if (topOpen) { renderTop(j); }
        }
        if (typeof j.best === "number" && j.best > best) {
          best = j.best;
          saveBest(best);
          bestEl.textContent = String(best);
        }
      }
      if (gen !== net.gen || phase !== "over") { return; }
      if (!j) {
        setPlace(T.topErr, "");
        return;
      }
      if (typeof j.record === "boolean" && j.record !== record) {
        record = j.record;
        if (!overEl.hidden) { showOver(); }
      }
      setPlace(placeText(j.me, j.players), "");
    };
    if (run && score > 0) {
      api({ act: "end", run: run, score: score, lines: lines, level: level, pieces: pieces }, done);
    } else {
      api({ act: "top" }, done);
    }
  }
  function placeText(me, players) {
    if (!me || !me.place) { return ""; }
    if (me.place <= 10) { return "Ты в топе: " + me.place + "-е место"; }
    return me.place + "-е место из " + players;
  }
  function setPlace(text, cls) {
    placeEl.textContent = text;
    placeEl.className = "tb-card-place" + (cls ? " " + cls : "");
  }
  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) { return forms[2]; }
    if (b > 1 && b < 5) { return forms[1]; }
    if (b === 1) { return forms[0]; }
    return forms[2];
  }
  function myName() {
    var u = null;
    try { u = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null; } catch (e) { u = null; }
    var n = u ? ((u.first_name || "") + " " + (u.last_name || "")).trim() : "";
    return n || T.you;
  }
  function topRow(r, tail) {
    var n = parseInt(r.n, 10) || 0;
    var li = el("li", "tb-top-row" + (r.me ? " is-me" : "") + (n >= 1 && n <= 3 ? " is-p" + n : "") + (tail ? " is-tail" : ""));
    li.appendChild(el("span", "tb-top-n", String(n)));
    li.appendChild(el("span", "tb-top-name", String(r.name == null ? "" : r.name)));
    li.appendChild(el("span", "tb-top-score", String(parseInt(r.score, 10) || 0)));
    var ln = parseInt(r.lines, 10) || 0;
    li.appendChild(el("span", "tb-top-lines", ln + " " + plural(ln, T.lineForms)));
    return li;
  }
  function renderTop(j) {
    topList.textContent = "";
    topFoot.textContent = "";
    if (!j) {
      topNote.textContent = T.topWait;
      topNote.hidden = false;
      return;
    }
    var rows = j.top || [];
    var inTop = false;
    for (var i = 0; i < rows.length; i++) {
      topList.appendChild(topRow(rows[i], false));
      if (rows[i].me) { inTop = true; }
    }
    if (j.me && j.me.place && !inTop) {
      var gap = el("li", "tb-top-gap");
      gap.setAttribute("aria-hidden", "true");
      topList.appendChild(gap);
      topList.appendChild(topRow({ n: j.me.place, name: myName(), score: j.me.best, lines: j.me.lines, me: true }, true));
    }
    topNote.hidden = rows.length > 0;
    topNote.textContent = rows.length ? "" : T.topEmpty;
    topFoot.textContent = T.players + (parseInt(j.players, 10) || 0);
    var mine = inTop ? topList.querySelector(".tb-top-row.is-me") : null;
    if (mine && mine.offsetTop + mine.offsetHeight > topList.scrollTop + topList.clientHeight) {
      topList.scrollTop = Math.max(0, mine.offsetTop + mine.offsetHeight - topList.clientHeight + 8);
    }
  }
  function openTop() {
    if (topOpen) { return; }
    if (phase === "live") { pause(); }
    topOpen = true;
    root.setAttribute("data-top", "open");
    topEl.hidden = false;
    topList.scrollTop = 0;
    if (!inTelegram()) {
      topList.textContent = "";
      topFoot.textContent = "";
      topNote.textContent = T.topTg;
      topNote.hidden = false;
    } else {
      renderTop(net.top);
      api({ act: "top" }, function (j) {
        if (j) {
          net.top = j;
          net.topAt = Date.now();
        }
        if (!topOpen) { return; }
        if (j) { renderTop(j); }
        else if (!net.top || Date.now() - net.topAt > TOP_FRESH) {
          topList.textContent = "";
          topFoot.textContent = "";
          topNote.textContent = T.topErr;
          topNote.hidden = false;
        }
      });
    }
    if (lastKeys) { call(function () { topClose.focus({ preventScroll: true }); }); }
  }
  function closeTop() {
    if (!topOpen) { return; }
    topOpen = false;
    root.removeAttribute("data-top");
    topEl.hidden = true;
    if (lastKeys && phase === "over" && !overEl.hidden) { call(function () { overBtn.focus({ preventScroll: true }); }); }
  }
  function pause() {
    if (phase !== "live") { return; }
    phase = "paused";
    softHeld = false;
    dirs = [];
    rep = null;
    releaseKeys();
    sync();
  }
  function resume() {
    if (phase !== "paused") { return; }
    phase = "live";
    lastTs = -1;
    sync();
  }
  function togglePause() {
    if (phase === "live") { pause(); }
    else if (phase === "paused") { resume(); }
  }

  function readBest() {
    var v = 0;
    try { v = parseInt(window.localStorage.getItem(BEST_KEY), 10); } catch (e) { v = 0; }
    return isFinite(v) && v > 0 ? v : 0;
  }
  function saveBest(v) {
    try { window.localStorage.setItem(BEST_KEY, String(v)); } catch (e) { return; }
  }

  function pressDir(d) {
    if (dirs.indexOf(d) < 0) { dirs.push(d); }
    move(d);
    rep = { d: d, next: simNow + DAS };
  }
  function releaseDir(d) {
    var i = dirs.indexOf(d);
    if (i >= 0) { dirs.splice(i, 1); }
    if (rep && rep.d === d) {
      rep = dirs.length ? { d: dirs[dirs.length - 1], next: simNow + DAS } : null;
    }
  }
  function runRepeat() {
    if (!rep) { return; }
    for (var guard = 0; guard < 6 && simNow >= rep.next; guard++) {
      move(rep.d);
      rep.next += ARR;
    }
  }

  function act(name, down) {
    if (phase === "ready") {
      if (down) { begin(); }
      return;
    }
    if (phase === "paused") {
      if (down) { resume(); }
      return;
    }
    if (phase !== "live") { return; }
    if (name === "left" || name === "right") {
      var d = name === "left" ? -1 : 1;
      if (down) { pressDir(d); } else { releaseDir(d); }
      return;
    }
    if (name === "down") {
      if (down && !softHeld) { softAt = simNow; }
      softHeld = !!down;
      return;
    }
    if (!down) { return; }
    if (name === "rotate") { rotate(); }
    else if (name === "drop") { hardDrop(); }
    else if (name === "hold") { holdPiece(); }
  }

  function update(dt) {
    runTimers();
    if (phase !== "live" || !simNow) { return; }
    if (!cur) {
      if (simNow < waitUntil) { return; }
      clearFx = null;
      if (!spawn(null)) { return; }
    }
    if (simNow < waitUntil) { return; }
    runRepeat();
    if (!cur) { return; }
    fall += dt / fallInterval();
    for (var guard = 0; guard < 40 && fall >= 1; guard++) {
      fall -= 1;
      if (!stepDown(softHeld)) {
        fall = 0;
        break;
      }
    }
    if (onGround()) { fall = 0; }
    if (onGround()) {
      if (lockStart < 0) { lockStart = simNow; }
      if (simNow - lockStart >= LOCK_MS) { lockPiece(false); }
    } else {
      lockStart = -1;
    }
  }

  function render() {
    if (!view.ready) { return; }
    var s = view.s;
    var dpr = view.dpr;
    var c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalAlpha = 1;
    drawBoard(c);
    drawSweep(c);
    var dead = phase === "over";
    var cfx = clearFx;
    var fall = 1;
    if (cfx) {
      var cu = simNow - cfx.at;
      fall = cu < cfx.fallAt ? 0 : cfx.fallDur ? easeOutBack((cu - cfx.fallAt) / cfx.fallDur, 1.3) : 1;
    }
    var lfx = lockFx && simNow - lockFx.at < 420 ? lockFx : null;
    var skip = {};
    if (lfx) {
      for (var i = 0; i < lfx.cells.length; i++) { skip[lfx.cells[i][0] + "," + lfx.cells[i][1]] = 1; }
    }
    for (var y = 0; y < GH; y++) {
      var gy = dead ? smooth(0, 240, simNow - overAt - (GH - 1 - y) * 60) : 0;
      var dy = cfx && cfx.fallBy[y] ? -cfx.fallBy[y] * s * (1 - fall) : 0;
      var py = (y - HIDE) * s + dy;
      if (py <= -s || py >= view.h) { continue; }
      for (var x = 0; x < COLS; x++) {
        var k = grid[y][x];
        if (!k || skip[x + "," + y]) { continue; }
        stamp(c, x * s, py, s, KIND_FRUIT[k], gy, dpr);
      }
    }
    if (cfx) { drawClearing(c, s, dpr); }
    if (lfx) {
      var lu = simNow - lfx.at;
      var q = squash(lu, lfx.power);
      var bb = bounds(lfx.cells);
      var bx = (bb.x0 + bb.x1 + 1) / 2 * s;
      var by = (bb.y1 + 1 - HIDE) * s;
      c.save();
      c.translate(bx, by);
      c.scale(q.sx, q.sy);
      c.translate(-bx, -by);
      var fa = (lfx.power ? 0.75 : 0.4) * (1 - smooth(0, lfx.power ? 240 : 160, lu));
      for (var j = 0; j < lfx.cells.length; j++) {
        var cx = lfx.cells[j][0] * s;
        var cy = (lfx.cells[j][1] - HIDE) * s;
        stamp(c, cx, cy, s, KIND_FRUIT[lfx.kind], dead ? smooth(0, 240, simNow - overAt - (GH - 1 - lfx.cells[j][1]) * 60) : 0, dpr);
        if (!dead) { flashCell(c, cx, cy, s, fa); }
      }
      c.restore();
    }
    drawTrail(c, s);
    if (cur && !dead) {
      var cells = curCells();
      paintGhost(c, cells, cur.kind, cur.x, landY(grid, cells, cur.x, cur.y), s);
      var tq = touchFx && touchFx.id === cur.id ? squash(simNow - touchFx.at, 0.8) : { sx: 1, sy: 1 };
      var fy = phase === "ready" || onGround() ? 0 : clamp(fall, 0, 0.999);
      var cb = bounds(absCells(cells, cur.x, cur.y));
      var tx = (cb.x0 + cb.x1 + 1) / 2 * s;
      var ty = (cb.y1 + 1 + fy - HIDE) * s;
      c.save();
      c.translate(tx, ty);
      c.scale(tq.sx, tq.sy);
      c.translate(-tx, -ty);
      for (var m = 0; m < cells.length; m++) {
        var ay = cur.y + cells[m][1] + fy - HIDE;
        if (ay < -1) { continue; }
        stamp(c, (cur.x + cells[m][0]) * s, ay * s, s, KIND_FRUIT[cur.kind], 0, dpr);
      }
      c.restore();
    }
    if (dead) {
      var sc = smooth(OVER_AT - 500, OVER_AT + 100, simNow - overAt);
      if (sc > 0) {
        c.fillStyle = rgba(hexRgb(pal.hollow), pal.hollowA * 0.55 * sc);
        c.fillRect(0, 0, view.w, view.h);
      }
    }
    drawDust(c, s);
    drawRings(c, s);
    drawParts(c, s);
    drawWord(c, s);
    applyShake();
  }
  function bounds(cells) {
    var b = { x0: 99, x1: -1, y0: 99, y1: -1 };
    for (var i = 0; i < cells.length; i++) {
      b.x0 = Math.min(b.x0, cells[i][0]);
      b.x1 = Math.max(b.x1, cells[i][0]);
      b.y0 = Math.min(b.y0, cells[i][1]);
      b.y1 = Math.max(b.y1, cells[i][1]);
    }
    return b;
  }
  function drawClearing(c, s, dpr) {
    var cfx = clearFx;
    var u = simNow - cfx.at;
    var fl = smooth(0, 60, u);
    for (var r = 0; r < cfx.rows.length; r++) {
      var row = cfx.rows[r];
      var ry = (row - HIDE) * s;
      for (var x = 0; x < COLS; x++) {
        var key = x + "," + row;
        var pa = cfx.pops[key];
        var k = cfx.snap[key];
        if (!k) { continue; }
        if (calm) {
          if (u < cfx.fallAt) {
            stamp(c, x * s, ry, s, KIND_FRUIT[k], 0, dpr);
            flashCell(c, x * s, ry, s, 0.7 * fl);
          }
          continue;
        }
        if (u < pa) {
          stamp(c, x * s, ry, s, KIND_FRUIT[k], 0, dpr);
          flashCell(c, x * s, ry, s, 0.78 * fl);
        } else if (u < pa + 150) {
          var q = (u - pa) / 150;
          var z = 1 + 0.32 * easeOutCubic(q);
          var off = (z - 1) * s / 2;
          c.globalAlpha = 1 - q;
          stamp(c, x * s - off, ry - off, s, KIND_FRUIT[k], 0, dpr, s * z);
          flashCell(c, x * s - off, ry - off, s * z, 0.78);
          c.globalAlpha = 1;
        }
      }
      if (!calm && u < cfx.lastPop + 150) {
        var fa = fl * (1 - smooth(cfx.lastPop - 40, cfx.lastPop + 150, u));
        var band = c.createLinearGradient(0, 0, COLS * s, 0);
        band.addColorStop(0, "rgba(255,255,255,0)");
        band.addColorStop(0.5, "rgba(255,255,255," + (0.5 * fa).toFixed(3) + ")");
        band.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = band;
        c.fillRect(0, ry + s * 0.3, COLS * s, s * 0.4);
      }
    }
  }
  function applyShake() {
    if (!shakeFx) { return; }
    var t = simNow - shakeFx.at;
    if (t > 520 || calm) {
      shakeFx = null;
      frame.style.transform = "";
      return;
    }
    if (t < 0) { return; }
    var d = shakeFx.amp * Math.exp(-t / 110) * Math.sin(t * 0.075);
    frame.style.transform = "translate(" + (d * 0.35).toFixed(2) + "px," + d.toFixed(2) + "px)";
  }

  function paintMinis() {
    if (!holdCv || !pal) { return; }
    var h = fitCanvas(holdCv);
    if (h) { paintQueue(h.c, h.w, h.h, [holdK], h.dpr); }
    var n = fitCanvas(nextCv);
    if (n) { paintQueue(n.c, n.w, n.h, queue.slice(0, NEXT), n.dpr); }
    holdBox.classList.toggle("is-used", held);
  }
  function fitCanvas(cv) {
    var w = cv.clientWidth;
    var h = cv.clientHeight;
    if (!w || !h) { return null; }
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var W = Math.round(w * dpr);
    var H = Math.round(h * dpr);
    if (cv.width !== W) { cv.width = W; }
    if (cv.height !== H) { cv.height = H; }
    var c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    return { c: c, w: w, h: h, dpr: dpr };
  }
  function resize() {
    if (!board || !canvas) { return; }
    var w = board.clientWidth;
    var h = board.clientHeight;
    if (!w || !h) { return; }
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    if (w !== view.w || h !== view.h || dpr !== view.dpr) {
      view.w = w;
      view.h = h;
      view.dpr = dpr;
      view.s = w / COLS;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      view.ready = true;
      boardKey = "";
      syncNums();
    }
    paintMinis();
  }

  function syncNums() {
    linesEl.textContent = String(lines);
    levelEl.textContent = String(level);
    meterEl.style.transform = "scaleX(" + (lines % 10) / 10 + ")";
    var nw = view.w > 0 && view.w < 240;
    if (nw !== narrow) {
      narrow = nw;
      root.classList.toggle("is-narrow", narrow);
    }
  }
  function syncData() {
    root.setAttribute("data-piece", cur ? cur.kind : "");
    root.setAttribute("data-pos", cur ? cur.x + "," + cur.y + "," + cur.rot : "");
    root.setAttribute("data-next", queue.slice(0, NEXT).join(""));
    root.setAttribute("data-hold", holdK || "");
  }
  function sync() {
    root.setAttribute("data-phase", phase);
    document.documentElement.setAttribute("data-phase", phase);
    var paused = phase === "paused";
    chipEl.hidden = phase !== "ready";
    if (paused) {
      overEl.classList.add("is-pause");
      overEl.classList.remove("is-record");
      overTitle.textContent = T.pause;
      overNum.textContent = String(score);
      overBtn.textContent = T.resume;
      overEl.hidden = false;
    } else if (phase !== "over") {
      overEl.hidden = true;
    }
    pauseBtn.setAttribute("aria-pressed", String(paused));
    syncData();
  }

  function scheme() {
    var s = params.scheme || (inTelegram() && tg.colorScheme === "light" ? "light" : "dark");
    document.documentElement.setAttribute("data-scheme", s);
    pal = readPalette();
    atlases = {};
    toneCache = {};
    boardKey = "";
    paintMinis();
    if (!inTelegram()) { return; }
    var c = PAL[s];
    if (ver("6.1")) {
      call(function () { tg.setBackgroundColor(c); });
      if (ver("6.9")) { call(function () { tg.setHeaderColor(c); }); }
      else { call(function () { tg.setHeaderColor("secondary_bg_color"); }); }
    }
    if (ver("7.10") && typeof tg.setBottomBarColor === "function") {
      call(function () { tg.setBottomBarColor(c); });
    }
  }

  function numBlock(label) {
    var n = el("div", "tb-num");
    n.appendChild(el("span", "tb-stat-k", label));
    var v = el("span", "tb-stat-v", "0");
    n.appendChild(v);
    return { node: n, v: v };
  }

  function build() {
    root.className = "tb" + (keysFirst ? " is-keys" : " is-touch");
    var col = el("div", "tb-col");
    var head = el("header", "tb-head");
    var name = el("div", "tb-name");
    name.appendChild(el("h1", "tb-title", T.title));
    head.appendChild(name);
    var stats = el("div", "tb-stats");
    var s1 = el("div", "tb-stat");
    s1.appendChild(el("span", "tb-stat-k", T.score));
    plusEl = el("span", "tb-plus", "");
    plusEl.setAttribute("aria-hidden", "true");
    s1.appendChild(plusEl);
    scoreEl = el("span", "tb-stat-v tb-stat-main", "0");
    scoreEl.setAttribute("aria-live", "polite");
    s1.appendChild(scoreEl);
    var s2 = el("div", "tb-stat");
    s2.appendChild(el("span", "tb-stat-k", T.best));
    bestEl = el("span", "tb-stat-v", String(best));
    s2.appendChild(bestEl);
    stats.appendChild(s1);
    stats.appendChild(s2);
    head.appendChild(stats);
    col.appendChild(head);

    var play = el("div", "tb-play");
    frame = el("div", "tb-frame");
    board = el("div", "tb-board");
    canvas = el("canvas", "tb-canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", T.board);
    board.appendChild(canvas);
    levelPlaque = el("div", "tb-level");
    levelPlaque.setAttribute("aria-hidden", "true");
    levelPlaque.appendChild(el("span", "tb-level-k", T.level));
    levelPlaqueV = el("span", "tb-level-v", "1");
    levelPlaque.appendChild(levelPlaqueV);
    board.appendChild(levelPlaque);
    chipEl = el("div", "tb-chip");
    var ico = el("span", "tb-chip-ico");
    ico.setAttribute("aria-hidden", "true");
    chipEl.appendChild(ico);
    chipEl.appendChild(el("span", "", keysFirst ? T.startKeys : T.startTouch));
    board.appendChild(chipEl);
    overEl = el("div", "tb-over");
    overEl.hidden = true;
    var card = el("div", "tb-card");
    overTitle = el("p", "tb-card-title", T.over);
    overNum = el("p", "tb-card-num", "0");
    card.appendChild(overTitle);
    card.appendChild(overNum);
    card.appendChild(el("p", "tb-card-sub", T.points));
    var meta = el("div", "tb-card-meta");
    var m1 = numBlock(T.lines);
    var m2 = numBlock(T.level);
    overLines = m1.v;
    overLevel = m2.v;
    meta.appendChild(m1.node);
    meta.appendChild(m2.node);
    card.appendChild(meta);
    placeEl = el("p", "tb-card-place", "");
    placeEl.setAttribute("aria-live", "polite");
    card.appendChild(placeEl);
    var btns = el("div", "tb-card-btns");
    overBtn = el("button", "tb-btn tb-btn-main", T.again);
    overBtn.type = "button";
    btns.appendChild(overBtn);
    cardTopBtn = el("button", "tb-btn tb-card-top");
    cardTopBtn.type = "button";
    cardTopBtn.setAttribute("aria-label", T.topOpen);
    cardTopBtn.appendChild(icon("cup"));
    cardTopBtn.appendChild(el("span", "", T.top));
    btns.appendChild(cardTopBtn);
    card.appendChild(btns);
    overEl.appendChild(card);
    board.appendChild(overEl);
    topEl = el("div", "tb-top");
    topEl.hidden = true;
    topEl.setAttribute("role", "dialog");
    topEl.setAttribute("aria-modal", "true");
    topEl.setAttribute("aria-label", T.topTitle);
    var tcard = el("div", "tb-top-card");
    tcard.appendChild(el("p", "tb-top-title", T.topTitle));
    var tbody = el("div", "tb-top-body");
    topList = el("ol", "tb-top-list");
    tbody.appendChild(topList);
    topNote = el("p", "tb-top-note", T.topWait);
    tbody.appendChild(topNote);
    tcard.appendChild(tbody);
    topFoot = el("p", "tb-top-foot", "");
    tcard.appendChild(topFoot);
    topClose = el("button", "tb-btn tb-btn-main", T.close);
    topClose.type = "button";
    tcard.appendChild(topClose);
    topEl.appendChild(tcard);
    board.appendChild(topEl);
    frame.appendChild(board);
    play.appendChild(frame);

    var side = el("div", "tb-side");
    holdBox = el("div", "tb-box tb-hold");
    holdBox.appendChild(el("span", "tb-box-k", T.hold));
    holdCv = el("canvas", "tb-mini");
    holdCv.setAttribute("aria-hidden", "true");
    holdBox.appendChild(holdCv);
    side.appendChild(holdBox);
    var nextBox = el("div", "tb-box tb-next");
    nextBox.appendChild(el("span", "tb-box-k", T.next));
    nextCv = el("canvas", "tb-mini");
    nextCv.setAttribute("aria-hidden", "true");
    nextBox.appendChild(nextCv);
    side.appendChild(nextBox);
    var nums = el("div", "tb-nums");
    var n1 = numBlock(T.lines);
    var n2 = numBlock(T.level);
    linesEl = n1.v;
    levelEl = n2.v;
    var meter = el("span", "tb-meter");
    meterEl = el("span", "tb-meter-fill");
    meter.appendChild(meterEl);
    n2.node.appendChild(meter);
    nums.appendChild(n1.node);
    nums.appendChild(n2.node);
    side.appendChild(nums);
    var tools = el("div", "tb-tools");
    topBtn = el("button", "tb-tool tb-tool-top");
    topBtn.type = "button";
    topBtn.setAttribute("aria-label", T.topOpen);
    topBtn.appendChild(icon("cup"));
    topBtn.appendChild(el("span", "", T.top));
    tools.appendChild(topBtn);
    pauseBtn = el("button", "tb-tool tb-pause");
    pauseBtn.type = "button";
    pauseBtn.setAttribute("aria-label", T.pause);
    pauseBtn.appendChild(icon("pause"));
    tools.appendChild(pauseBtn);
    side.appendChild(tools);
    play.appendChild(side);
    col.appendChild(play);

    col.appendChild(el("p", "tb-hint", keysFirst ? T.hintKeys : T.hintTouch));
    root.appendChild(col);
    root.setAttribute("aria-busy", "false");
    ctx = canvas.getContext("2d");
  }

  var downKeys = {};
  function releaseKeys() {
    downKeys = {};
    if (gest && gest.soft) { gest.soft = false; }
  }

  function gestStart(e) {
    gest = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      t0: e.timeStamp || window.performance.now(),
      axis: "",
      done: 0,
      soft: false,
      starter: false,
      hold: !!(holdBox && holdBox.contains(e.target))
    };
    if (phase === "ready") {
      gest.starter = true;
      begin();
    }
  }
  function gestMove(e) {
    var g = gest;
    var dx = e.clientX - g.x0;
    var dy = e.clientY - g.y0;
    if (!g.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_PX) { return; }
      g.axis = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
      if (g.starter || phase !== "live") { return; }
      if (g.axis === "v") {
        if (dy > 0) {
          g.soft = true;
          act("down", true);
        } else {
          act("rotate", true);
        }
        return;
      }
    }
    if (g.starter || phase !== "live" || g.axis !== "h") { return; }
    var cell = Math.max(8, view.s);
    var want = (dx < 0 ? -1 : 1) * Math.floor(Math.abs(dx) / cell + STEP_LEAD);
    for (var guard = 0; guard < COLS + 2 && g.done !== want; guard++) {
      var d = want > g.done ? 1 : -1;
      if (!move(d)) {
        g.done = want;
        break;
      }
      g.done += d;
    }
    if (!g.soft && dy >= cell * 2) {
      g.soft = true;
      act("down", true);
    }
  }
  function gestEnd(e) {
    var g = gest;
    gest = null;
    if (g.soft) { act("down", false); }
    if (g.starter || g.axis || e.type !== "pointerup" || phase !== "live") { return; }
    var t = e.timeStamp || window.performance.now();
    if (t - g.t0 > TAP_MS) {
      lastTap = null;
      return;
    }
    if (g.hold) {
      lastTap = null;
      holdPiece();
      return;
    }
    if (lastTap && g.t0 - lastTap.t <= DBL_MS && Math.abs(e.clientX - lastTap.x) <= DBL_PX && Math.abs(e.clientY - lastTap.y) <= DBL_PX) {
      lastTap = null;
      hardDrop();
      return;
    }
    lastTap = { t: t, x: e.clientX, y: e.clientY };
  }

  function press(btn, fn) {
    var at = -1e9;
    btn.addEventListener("pointerup", function (e) {
      if (e.pointerType === "mouse") { return; }
      at = Date.now();
      fn();
    });
    btn.addEventListener("click", function () {
      if (Date.now() - at < 700) { return; }
      fn();
    });
  }

  function bindInput() {
    overBtn.addEventListener("click", function () {
      if (phase === "paused") { resume(); }
      else if (phase === "over") { restart(); }
    });
    press(pauseBtn, function () {
      if (topOpen) { return; }
      if (phase === "ready") { begin(); return; }
      togglePause();
    });
    press(topBtn, openTop);
    press(cardTopBtn, openTop);
    press(topClose, closeTop);
    document.addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) { return; }
      lastKeys = true;
      var code = e.code;
      if (topOpen) {
        if (code === "Escape") {
          e.preventDefault();
          closeTop();
        } else if (KEYS[code] || code === "KeyP") {
          e.preventDefault();
        }
        return;
      }
      if (code === "Escape" || code === "KeyP") {
        e.preventDefault();
        if (!e.repeat) { togglePause(); }
        return;
      }
      if (code === "Enter" || code === "NumpadEnter") {
        if (phase === "ready") { e.preventDefault(); begin(); }
        else if (phase === "paused") { e.preventDefault(); resume(); }
        return;
      }
      var name = KEYS[code];
      if (!name) { return; }
      e.preventDefault();
      if (e.repeat || downKeys[code]) { return; }
      if (phase === "over") {
        if (name === "drop" && !overEl.hidden) { restart(); }
        return;
      }
      downKeys[code] = name;
      act(name, true);
    });
    document.addEventListener("keyup", function (e) {
      var name = downKeys[e.code];
      if (!name) { return; }
      delete downKeys[e.code];
      act(name, false);
    });
    root.addEventListener("pointerdown", function (e) {
      lastKeys = false;
      if (e.button > 0 || topOpen) { return; }
      if (e.target && e.target.closest && e.target.closest("button")) { return; }
      if (e.pointerType === "mouse") {
        if (phase === "ready") { begin(); }
        return;
      }
      if (gest) { return; }
      e.preventDefault();
      call(function () { root.setPointerCapture(e.pointerId); });
      gestStart(e);
    });
    root.addEventListener("pointermove", function (e) {
      if (gest && e.pointerId === gest.id) { gestMove(e); }
    });
    function onUp(e) {
      if (gest && e.pointerId === gest.id) { gestEnd(e); }
    }
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("lostpointercapture", onUp);
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    root.addEventListener("dblclick", function (e) { e.preventDefault(); });
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { pause(); }
    });
    window.addEventListener("blur", pause);
    if (typeof window.ResizeObserver === "function") {
      new window.ResizeObserver(resize).observe(board);
    }
    window.addEventListener("resize", resize);
    if (mq) {
      var onCalm = function () { calm = !!mq.matches; };
      if (typeof mq.addEventListener === "function") { mq.addEventListener("change", onCalm); }
      else if (typeof mq.addListener === "function") { mq.addListener(onCalm); }
    }
  }

  function loop() {
    var ts = window.performance && window.performance.now ? window.performance.now() : Date.now();
    if (lastTs < 0) { lastTs = ts; }
    var dt = Math.min(80, Math.max(0, ts - lastTs)) * SLOW;
    lastTs = ts;
    if (phase === "live" || phase === "over") {
      simNow += dt;
      update(dt);
    }
    render();
    raf(loop);
  }

  document.documentElement.lang = "ru";
  scheme();
  build();
  bindInput();
  simNow = 1;
  resetState();
  sync();
  resize();
  if (document.fonts && document.fonts.load) {
    document.fonts.load("40px Bootshaus").then(function () { return null; }, function () { return null; });
  }

  if (inTelegram()) {
    call(function () { tg.ready(); });
    call(function () { tg.expand(); });
    if (ver("7.7") && typeof tg.disableVerticalSwipes === "function") {
      call(function () { tg.disableVerticalSwipes(); });
    }
    if (typeof tg.onEvent === "function") {
      call(function () { tg.onEvent("themeChanged", scheme); });
      call(function () { tg.onEvent("deactivated", pause); });
    }
    if (params.menu && ver("6.1") && tg.BackButton) {
      call(function () {
        tg.BackButton.onClick(function () {
          window.location.replace("/tg-app?tgWebAppStartParam=games" + window.location.hash);
        });
      });
      call(function () { tg.BackButton.show(); });
    }
  }

  raf(loop);
})();
