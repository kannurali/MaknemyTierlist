(function () {
  "use strict";

  var root = document.getElementById("tgm");
  if (!root) { return; }

  var tg = window.Telegram && window.Telegram.WebApp;

  var PAL = { dark: "#070d1d", light: "#edf1f8" };
  var NS = "http://www.w3.org/2000/svg";
  var TAU = Math.PI * 2;
  var TOP_FRESH = 60000;
  var LEVEL_KEY = "tgm-level";
  var CHESS_KEY = "tgm-chess-level";
  var FRUIT_ICON = "assets/snake/buddha.webp";
  var KNIGHT = "assets/games/knight.svg";
  var TONGUE = "#ff3d5e";
  var TOWN = [[0, 30, 12], [28, 22, 16], [48, 34, 10], [80, 24, 15], [102, 30, 11], [130, 22, 17], [150, 36, 12], [184, 24, 16], [206, 30, 10], [234, 22, 14], [254, 34, 11], [286, 26, 16], [310, 30, 12], [338, 22, 18], [358, 36, 14], [392, 26, 23], [416, 34, 32], [448, 24, 50], [470, 36, 40], [504, 24, 62], [526, 34, 48]];
  var EYE = { bld: 18, row: 1, col: 2 };
  var ICONS = {
    cup: ["M7.5 4h9v4.5a4.5 4.5 0 0 1-9 0V4z", "M7.5 6H5v1a3 3 0 0 0 3 3", "M16.5 6H19v1a3 3 0 0 1-3 3", "M12 13v5", "M8.5 20h7"],
    close: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"],
    play: ["M8.5 6.2v11.6L18 12z"],
    chat: ["M4.5 5.5h15A1.5 1.5 0 0 1 21 7v8.6a1.5 1.5 0 0 1-1.5 1.5h-8.2L7 20.4v-3.3H4.5A1.5 1.5 0 0 1 3 15.6V7a1.5 1.5 0 0 1 1.5-1.5z", "M7.6 10.2h8.8", "M7.6 13.4h5.4"],
    chip: ["M9 2.8v3", "M15 2.8v3", "M9 18.2v3", "M15 18.2v3", "M2.8 9h3", "M2.8 15h3", "M18.2 9h3", "M18.2 15h3", "M8.4 5.8h7.2a2.6 2.6 0 0 1 2.6 2.6v7.2a2.6 2.6 0 0 1-2.6 2.6H8.4a2.6 2.6 0 0 1-2.6-2.6V8.4a2.6 2.6 0 0 1 2.6-2.6z", "M10.4 10.4h3.2v3.2h-3.2z"]
  };
  var LEVELS = [
    { id: "easy", key: "snake", name: "Лёгкий", best: "ts-best" },
    { id: "medium", key: "snake_medium", name: "Средний", best: "ts-best-medium" },
    { id: "hard", key: "snake_hard", name: "Сложный", best: "ts-best-hard" }
  ];
  var CHESS_LEVELS = [
    { id: "c1", key: "chessbot_1", name: "Новичок" },
    { id: "c2", key: "chessbot_2", name: "Любитель" },
    { id: "c3", key: "chessbot_3", name: "Сильный" },
    { id: "c4", key: "chessbot_4", name: "Мастер" }
  ];
  var FRUITS = {
    magma: { base: "#ff5a24", light: "#ffb878", deep: "#a3200b" },
    love: { base: "#ff58a6", light: "#ffc4e1", deep: "#b01c63" },
    buddha: { base: "#ffbd2b", light: "#fff1a8", deep: "#c06200" },
    diamond: { base: "#386cf4", light: "#a9c8ff", deep: "#192b9c" },
    dragon: { base: "#1fc276", light: "#98f4c6", deep: "#086640" },
    ghost: { base: "#e8e5dd", light: "#ffffff", deep: "#8c8574" },
    ice: { base: "#67d4ff", light: "#e3f8ff", deep: "#1a7db3" }
  };
  var STACK = [
    ["diamond", "ice", "ice"],
    ["dragon", "diamond", "ice"],
    [],
    [],
    ["magma", "magma"],
    ["dragon", "magma", "ghost"],
    ["dragon", "love"]
  ];
  var DROP = "buddha";

  var T = {
    title: "Игры",
    lead: "Играй и попадай в общий топ",
    snake: "Змейка",
    snakeDesc: "Собирай фрукты, не\u00a0задевая стен и\u00a0хвоста",
    blocks: "Блоксы",
    blocksDesc: "Складывай фруктовые блоки в\u00a0целые линии",
    chess: "Шахматы",
    chessDesc: "Позови соперника в чате: ответь на его сообщение словом",
    chessWord: "шахматы",
    chessLead: "Обыграй Stockfish — победы идут в топ уровня",
    chessPlay: "Играть со Stockfish",
    chessEmpty: "Пока никто не обыграл бота",
    chessNotIn: "Тебя пока нет в топе — обыграй бота",
    checkers: "Шашки",
    checkersLead: "Русские шашки один на\u00a0один, бить обязательно",
    checkersDesc: "Позови соперника в чате: ответь на его сообщение словом",
    checkersWord: "шашки",
    mafia: "Мафия",
    mafiaLead: "4\u201316 игроков, роли тайные: мафия, доктор, комиссар\u2026",
    mafiaDesc: "Открой комнату в\u00a0чате группы словом",
    mafiaWord: "мафия",
    sea: "Морской бой",
    seaLead: "2 игрока, поле 10\u00d710, 30\u00a0секунд на\u00a0выстрел",
    seaDesc: "Открой комнату в\u00a0чате группы словами",
    seaWord: "морской бой",
    durak: "Дурак",
    durakLead: "до 8 игроков, колода 36 или 52, 30\u00a0секунд на\u00a0ход",
    durakDesc: "Открой комнату в\u00a0чате группы словом",
    durakWord: "дурак",
    poker: "Покер",
    pokerLead: "Техасский холдем на\u00a0монеты, от\u00a02 до\u00a06 игроков",
    pokerDesc: "Открой стол в\u00a0чате группы словом",
    pokerWord: "покер",
    lab: "Лаборатория",
    labLead: "Вырасти свой вирус и\u00a0зарази весь чат",
    labPlay: "Открыть лабораторию",
    labDesc: "Заражай в\u00a0чате: ответь на\u00a0сообщение словом",
    labWord: "заразить",
    winForms: ["победа", "победы", "побед"],
    play: "Играть",
    top: "Топ",
    topOpen: "Весь топ: ",
    level: "Уровень",
    topTitle: "Топ — ",
    players: "Всего игроков: ",
    topWait: "Загружаем топ…",
    topTg: "Общий топ — в Telegram",
    topErr: "Топ сейчас недоступен",
    topEmpty: "Пока никто не играл",
    retry: "Обновить",
    notIn: "Тебя пока нет в топе — сыграй",
    myBest: "Твой рекорд",
    you: "Ты",
    close: "Закрыть",
    fruits: "фрукты",
    lineForms: ["линия", "линии", "линий"]
  };

  var GAMES = {
    snake: { title: T.snake, desc: T.snakeDesc, levels: true },
    blocks: { title: T.blocks, desc: T.blocksDesc, levels: false },
    chess: { title: T.chess, desc: T.chessLead, levels: true }
  };

  var params = readParams();
  var calm = false;
  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (e) { mq = null; }
  calm = !!(mq && mq.matches);

  var state = { tops: null, at: 0, status: "wait", gen: 0, level: loadLevel(), chess: loadChess(), leaving: false };
  var cards = {};
  var levelCtls = [];
  var sheet = null;
  var arts = [];
  var pal = null;
  var sprite = null;
  var spriteOk = false;
  var loopOn = false;
  var lastPaint = 0;
  var backBound = false;

  function readParams() {
    var q = null;
    try { q = new URLSearchParams(window.location.search); } catch (e) { q = null; }
    var sch = q ? q.get("scheme") : "";
    return { scheme: sch === "light" || sch === "dark" ? sch : "" };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function hexRgb(h) {
    h = String(h || "").replace("#", "").trim();
    if (h.length === 3) { h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); }
    var n = parseInt(h, 16);
    if (!isFinite(n)) { n = 0; }
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) {
    return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a == null ? 1 : a) + ")";
  }

  function ver(v) {
    try { return !!(tg && typeof tg.isVersionAtLeast === "function" && tg.isVersionAtLeast(v)); } catch (e) { return false; }
  }
  function inTelegram() {
    return !!(tg && typeof tg.initData === "string" && tg.initData !== "");
  }
  function inApp() {
    return !!(tg && (inTelegram() || (typeof tg.platform === "string" && tg.platform !== "" && tg.platform !== "unknown")));
  }
  function call(fn) {
    try { fn(); } catch (e) { return; }
  }
  function raf(fn) {
    if (typeof window.requestAnimationFrame === "function") { return window.requestAnimationFrame(fn); }
    return window.setTimeout(function () { fn(Date.now()); }, 33);
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function svgIcon(list, cls) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    if (cls) { s.setAttribute("class", cls); }
    for (var i = 0; i < list.length; i++) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", list[i]);
      s.appendChild(p);
    }
    return s;
  }
  function button(cls, text) {
    var b = el("button", cls, text);
    b.type = "button";
    return b;
  }
  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) { return forms[2]; }
    if (b > 1 && b < 5) { return forms[1]; }
    if (b === 1) { return forms[0]; }
    return forms[2];
  }
  function int(v) {
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function store(k, v) {
    try { window.localStorage.setItem(k, v); } catch (e) { return; }
  }
  function load(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return null; }
  }
  function loadLevel() {
    var v = load(LEVEL_KEY);
    for (var i = 0; i < LEVELS.length; i++) { if (LEVELS[i].id === v) { return i; } }
    return 0;
  }
  function loadChess() {
    var v = load(CHESS_KEY);
    for (var i = 0; i < CHESS_LEVELS.length; i++) { if (CHESS_LEVELS[i].id === v) { return i; } }
    return 0;
  }
  function levelsOf(g) {
    return g === "chess" ? CHESS_LEVELS : LEVELS;
  }
  function levelAt(g) {
    return g === "chess" ? state.chess : state.level;
  }
  function localBest(g) {
    if (g === "chess") { return 0; }
    return int(load(g === "snake" ? LEVELS[state.level].best : "tb-best"));
  }
  function keyOf(g) {
    if (g === "chess") { return CHESS_LEVELS[state.chess].key; }
    return g === "snake" ? LEVELS[state.level].key : "blocks";
  }
  function startKey(g) {
    if (g === "lab") { return "lab"; }
    return g === "chess" ? "chessbot" : keyOf(g);
  }
  function dataOf(g) {
    var d = state.tops ? state.tops[keyOf(g)] : null;
    return d && typeof d === "object" && Array.isArray(d.top) ? d : null;
  }

  function haptic(kind) {
    if (!tg || !ver("6.1") || !tg.HapticFeedback) { return; }
    call(function () {
      if (kind === "select") { tg.HapticFeedback.selectionChanged(); }
      else { tg.HapticFeedback.impactOccurred(kind || "light"); }
    });
  }

  function myName() {
    var u = null;
    try { u = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null; } catch (e) { u = null; }
    var n = u ? ((u.first_name || "") + " " + (u.last_name || "")).trim() : "";
    return n || T.you;
  }

  function api(body, done) {
    if (!inTelegram() || typeof window.fetch !== "function") {
      done(null, 0);
      return;
    }
    body.init = tg.initData;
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

  function fetchTops() {
    if (!inTelegram()) {
      state.status = "tg";
      root.setAttribute("data-tops", state.status);
      renderAll();
      return;
    }
    state.gen++;
    var gen = state.gen;
    if (!state.tops) {
      state.status = "wait";
      root.setAttribute("data-tops", state.status);
      renderAll();
    }
    api({ act: "tops" }, function (j) {
      if (gen !== state.gen) { return; }
      if (j && j.games && typeof j.games === "object") {
        state.tops = j.games;
        state.at = Date.now();
        state.status = "ok";
      } else if (!state.tops) {
        state.status = "err";
      }
      root.setAttribute("data-tops", state.status);
      renderAll();
    });
  }
  function stale() {
    return !state.tops || Date.now() - state.at > TOP_FRESH;
  }

  function scheme() {
    var s = params.scheme || (inApp() && tg.colorScheme === "light" ? "light" : "dark");
    document.documentElement.setAttribute("data-scheme", s);
    pal = null;
    paintAll(true);
    if (!inApp()) { return; }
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

  function readPal() {
    var cs = null;
    try { cs = window.getComputedStyle(document.documentElement); } catch (e) { cs = null; }
    function col(name, def) {
      var v = cs ? String(cs.getPropertyValue(name) || "").trim() : "";
      return v.charAt(0) === "#" ? v : def;
    }
    function num(name, def) {
      var v = cs ? parseFloat(cs.getPropertyValue(name)) : NaN;
      return isFinite(v) ? v : def;
    }
    return {
      cellA: col("--art-a", "#0b1630"),
      cellB: col("--art-b", "#0d1a38"),
      laneA: col("--lane-a", "#0a1430"),
      laneB: col("--lane-b", "#0d1a3b"),
      dot: col("--lane-dot", "#1c2d5c"),
      sheen: col("--art-sheen", "#13244a"),
      vignette: col("--art-vignette", "#030814"),
      fade: col("--art-fade", "#0b1630"),
      snake1: col("--snake-1", "#2f5cf2"),
      snake2: col("--snake-2", "#3f86ee"),
      snake3: col("--snake-3", "#64bbea"),
      deep: col("--snake-deep", "#04103c"),
      shadow: col("--art-shadow", "#000510"),
      shadowA: num("--art-shadow-a", 0.55)
    };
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
  function paintCell(c, x, y, s, fk) {
    var f = FRUITS[fk];
    var L = hexRgb(f.light);
    var B = hexRgb(f.base);
    var D = hexRgb(f.deep);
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
    lg.addColorStop(0, rgba(L));
    lg.addColorStop(0.4, rgba(B));
    lg.addColorStop(1, rgba(D));
    c.fillStyle = lg;
    c.fill();
    c.clip();
    var rg = c.createRadialGradient(X + w * 0.64, Y + w * 1.04, 0, X + w * 0.64, Y + w * 1.04, w * 0.72);
    rg.addColorStop(0, rgba(L, 0.6));
    rg.addColorStop(1, rgba(L, 0));
    c.fillStyle = rg;
    c.fillRect(X, Y, w, w);
    var q = w * 0.21;
    rr(c, X + q, Y + q, w - q * 2, w - q * 2, r * 0.5);
    var g2 = c.createLinearGradient(0, Y + q, 0, Y + w - q);
    g2.addColorStop(0, rgba(L, 0.26));
    g2.addColorStop(1, rgba(D, 0.16));
    c.fillStyle = g2;
    c.fill();
    rr(c, X + w * 0.14, Y + w * 0.075, w * 0.72, w * 0.3, w * 0.15);
    var gg = c.createLinearGradient(0, Y + w * 0.075, 0, Y + w * 0.375);
    gg.addColorStop(0, "rgba(255,255,255,0.62)");
    gg.addColorStop(1, "rgba(255,255,255,0.02)");
    c.fillStyle = gg;
    c.fill();
    c.restore();
    var lw = Math.max(1, s * 0.045);
    rr(c, X + lw / 2, Y + lw / 2, w - lw, w - lw, r - lw / 2);
    c.strokeStyle = rgba(D, 0.95);
    c.lineWidth = lw;
    c.stroke();
    if (s >= 12) { sparkle(c, X + w * 0.27, Y + w * 0.25, w * 0.115, 0.95); }
  }

  function fadeLeft(c, w, h, upTo) {
    var f = hexRgb(pal.fade);
    var g = c.createLinearGradient(0, 0, w * upTo, 0);
    g.addColorStop(0, rgba(f, 0.96));
    g.addColorStop(0.55, rgba(f, 0.7));
    g.addColorStop(1, rgba(f, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  function sheen(c, w, h) {
    var sh = hexRgb(pal.sheen);
    var g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(sh, 0.55));
    g.addColorStop(0.45, rgba(sh, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    var v = hexRgb(pal.vignette);
    var rg = c.createRadialGradient(w * 0.62, h * 0.5, h * 0.2, w * 0.62, h * 0.5, w * 0.75);
    rg.addColorStop(0, rgba(v, 0));
    rg.addColorStop(1, rgba(v, 0.38));
    c.fillStyle = rg;
    c.fillRect(0, 0, w, h);
  }

  function snakeGeo(a) {
    if (a.geo && a.geo.w === a.w && a.geo.h === a.h) { return a.geo; }
    var w = a.w;
    var h = a.h;
    var cell = h / 5.2;
    var hx = w - cell * 2.45;
    var hy = cell * 1.5;
    var P = [[0.6, 0], [0, 0], [-1.0, 0], [-1.7, 0.4], [-2.0, 1.2], [-2.2, 2.0], [-2.8, 2.55], [-3.7, 2.7], [-4.45, 2.55], [-5.1, 2.3]];
    var pts = [];
    for (var i = 0; i < P.length; i++) { pts.push([hx + P[i][0] * cell, hy + P[i][1] * cell]); }
    var dense = [];
    for (var k = 1; k < pts.length - 2; k++) {
      var p0 = pts[k - 1];
      var p1 = pts[k];
      var p2 = pts[k + 1];
      var p3 = pts[k + 2];
      for (var t = 0; t < 1; t += 0.04) {
        var t2 = t * t;
        var t3 = t2 * t;
        dense.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        ]);
      }
    }
    dense.push(pts[pts.length - 2]);
    var xs = [dense[0][0]];
    var ys = [dense[0][1]];
    var step = 1.25;
    var acc = 0;
    for (var d = 1; d < dense.length; d++) {
      var ax = dense[d - 1][0];
      var ay = dense[d - 1][1];
      var seg = Math.sqrt((dense[d][0] - ax) * (dense[d][0] - ax) + (dense[d][1] - ay) * (dense[d][1] - ay));
      while (acc + seg >= step) {
        var u = (step - acc) / seg;
        ax += (dense[d][0] - ax) * u;
        ay += (dense[d][1] - ay) * u;
        seg -= step - acc;
        acc = 0;
        xs.push(ax);
        ys.push(ay);
      }
      acc += seg;
    }
    var nx = [];
    var ny = [];
    var tx = [];
    var ty = [];
    for (var m = 0; m < xs.length; m++) {
      var a0 = Math.max(0, m - 2);
      var a1 = Math.min(xs.length - 1, m + 2);
      var dx = xs[a1] - xs[a0];
      var dy = ys[a1] - ys[a0];
      var l = Math.sqrt(dx * dx + dy * dy) || 1;
      tx.push(dx / l);
      ty.push(dy / l);
      nx.push(-dy / l);
      ny.push(dx / l);
    }
    a.geo = { w: w, h: h, cell: cell, xs: xs, ys: ys, nx: nx, ny: ny, tx: tx, ty: ty, step: step, len: (xs.length - 1) * step, fx: w - cell * 1.05, fy: hy };
    return a.geo;
  }

  function drawSnake(a, now) {
    var c = a.c;
    var w = a.w;
    var h = a.h;
    var g = snakeGeo(a);
    var cell = g.cell;
    var i;
    c.fillStyle = pal.cellA;
    c.fillRect(0, 0, w, h);
    c.fillStyle = pal.cellB;
    var ox = ((g.xs[0] - cell / 2) % cell) - cell;
    var oy = ((g.ys[0] - cell / 2) % cell) - cell;
    for (var gy = 0; oy + gy * cell < h; gy++) {
      for (var gx = 0; ox + gx * cell < w; gx++) {
        if ((gx + gy) % 2 === 0) { c.fillRect(ox + gx * cell, oy + gy * cell, cell, cell); }
      }
    }
    sheen(c, w, h);
    fadeLeft(c, w, h, 0.5);

    var t = calm ? 0 : now;
    var bob = calm ? 0 : Math.sin(t * 0.0024) * cell * 0.06;
    var fs = cell * 1.35;
    var glow = c.createRadialGradient(g.fx, g.fy + bob, 0, g.fx, g.fy + bob, cell * 1.15);
    glow.addColorStop(0, "rgba(255,196,70,0.38)");
    glow.addColorStop(1, "rgba(255,196,70,0)");
    c.fillStyle = glow;
    c.fillRect(g.fx - cell * 1.2, g.fy - cell * 1.2 + bob, cell * 2.4, cell * 2.4);
    if (spriteOk) {
      call(function () { c.drawImage(sprite, g.fx - fs / 2, g.fy - fs / 2 + bob, fs, fs); });
    }

    var R = cell * 0.34;
    var RN = cell * 0.27;
    var L = g.len / cell;
    var tl = Math.min(L * 0.62, 3.8);
    var N = g.xs.length;
    var X = [];
    var Y = [];
    var RR = [];
    for (i = 0; i < N; i++) {
      var s = i * g.step / cell;
      var r = s < 1 ? lerp(RN, R, smooth(0.1, 1, s)) : R;
      var v = (s - (L - tl)) / tl;
      if (v > 0) { r *= 1 - 0.82 * Math.pow(Math.min(v, 1), 1.3); }
      var off = cell * 0.07 * smooth(0, 1.6, s) * Math.sin(TAU * (s / 2.6) - t * 0.0042);
      X.push(g.xs[i] + g.nx[i] * off);
      Y.push(g.ys[i] + g.ny[i] * off);
      RR.push(r);
    }
    var fx = -g.tx[0];
    var fy = -g.ty[0];
    var hcx = X[0] + fx * cell * 0.08;
    var hcy = Y[0] + fy * cell * 0.08;
    var ang = Math.atan2(fy, fx);
    function body(dx, dy) {
      c.beginPath();
      for (var k = N - 1; k >= 0; k -= 2) {
        c.moveTo(X[k] + dx + RR[k], Y[k] + dy);
        c.arc(X[k] + dx, Y[k] + dy, RR[k], 0, TAU);
      }
      c.moveTo(hcx + dx + cell * 0.52, hcy + dy);
      if (typeof c.ellipse === "function") { c.ellipse(hcx + dx, hcy + dy, cell * 0.52, cell * 0.45, ang, 0, TAU); }
      else { c.arc(hcx + dx, hcy + dy, cell * 0.48, 0, TAU); }
    }
    c.save();
    body(0, cell * 0.13);
    c.fillStyle = rgba(hexRgb(pal.shadow), pal.shadowA * 0.75);
    c.fill();
    c.restore();

    c.save();
    body(0, 0);
    var tailX = X[N - 1];
    var tailY = Y[N - 1];
    var bg = c.createLinearGradient(X[0], Y[0], tailX, tailY);
    bg.addColorStop(0, pal.snake1);
    bg.addColorStop(0.45, pal.snake2);
    bg.addColorStop(1, pal.snake3);
    c.fillStyle = bg;
    c.fill();
    c.clip();
    c.lineCap = "round";
    c.lineJoin = "round";
    function spine(dx, dy) {
      c.beginPath();
      c.moveTo(X[0] + dx, Y[0] + dy);
      for (var k = 2; k < N; k += 2) { c.lineTo(X[k] + dx, Y[k] + dy); }
    }
    spine(R * 0.5, R * 0.75);
    c.strokeStyle = rgba(hexRgb(pal.deep), 0.38);
    c.lineWidth = R * 1.1;
    c.stroke();
    var deep = hexRgb(pal.deep);
    c.strokeStyle = rgba(deep, 0.2);
    c.lineWidth = Math.max(1, cell * 0.05);
    var gap = Math.round(cell * 0.6 / g.step);
    for (i = Math.round(cell * 1.05 / g.step); i < N - Math.round(cell * 0.9 / g.step); i += gap) {
      var r0 = RR[i] * 0.62;
      var ax = -g.tx[i];
      var ay = -g.ty[i];
      c.beginPath();
      c.moveTo(X[i] - ax * cell * 0.1 + g.nx[i] * r0, Y[i] - ay * cell * 0.1 + g.ny[i] * r0);
      c.lineTo(X[i] + ax * cell * 0.1, Y[i] + ay * cell * 0.1);
      c.lineTo(X[i] - ax * cell * 0.1 - g.nx[i] * r0, Y[i] - ay * cell * 0.1 - g.ny[i] * r0);
      c.stroke();
    }
    spine(-R * 0.3, -R * 0.48);
    c.strokeStyle = "rgba(255,255,255,0.3)";
    c.lineWidth = R * 0.5;
    c.stroke();
    c.restore();

    var sx = -fy;
    var sy = fx;
    for (var e = -1; e <= 1; e += 2) {
      var ex = hcx + fx * cell * 0.16 + sx * cell * 0.25 * e;
      var ey = hcy + fy * cell * 0.16 + sy * cell * 0.25 * e;
      c.beginPath();
      c.arc(ex, ey, cell * 0.145, 0, TAU);
      c.fillStyle = "#ffffff";
      c.fill();
      c.lineWidth = Math.max(1, cell * 0.035);
      c.strokeStyle = rgba(deep, 0.55);
      c.stroke();
      c.beginPath();
      c.arc(ex + fx * cell * 0.045, ey + fy * cell * 0.045, cell * 0.08, 0, TAU);
      c.fillStyle = pal.deep;
      c.fill();
      c.beginPath();
      c.arc(ex + fx * cell * 0.015 - sx * cell * 0.03, ey + fy * cell * 0.015 - sy * cell * 0.03, cell * 0.025, 0, TAU);
      c.fillStyle = "#ffffff";
      c.fill();
    }

    if (!calm) {
      var ph = t % 2800;
      if (ph < 360) {
        var out = Math.sin(Math.PI * ph / 360);
        var bx = hcx + fx * cell * 0.5;
        var by = hcy + fy * cell * 0.5;
        var len = cell * 0.36 * out;
        var tx2 = bx + fx * len;
        var ty2 = by + fy * len;
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(tx2, ty2);
        c.lineTo(tx2 + fx * cell * 0.1 + sx * cell * 0.08, ty2 + fy * cell * 0.1 + sy * cell * 0.08);
        c.moveTo(tx2, ty2);
        c.lineTo(tx2 + fx * cell * 0.1 - sx * cell * 0.08, ty2 + fy * cell * 0.1 - sy * cell * 0.08);
        c.strokeStyle = TONGUE;
        c.lineWidth = Math.max(1, cell * 0.06);
        c.lineCap = "round";
        c.stroke();
      }
    }
  }

  function drawBlocks(a) {
    var c = a.c;
    var w = a.w;
    var h = a.h;
    var cell = Math.round(h / 5.8);
    var right = w - Math.round(cell * 0.45);
    var floor = h - Math.round(cell * 0.2);
    var cols = Math.ceil(right / cell) + 1;
    var i;
    c.fillStyle = pal.laneA;
    c.fillRect(0, 0, w, h);
    c.fillStyle = pal.laneB;
    for (i = 0; i < cols; i++) {
      if (i % 2 === 1) { c.fillRect(right - (i + 1) * cell, 0, cell, h); }
    }
    sheen(c, w, h);
    c.beginPath();
    var dr = Math.max(0.9, cell * 0.07);
    for (i = 1; i < cols; i++) {
      for (var r = 1; floor - r * cell > 0; r++) {
        var dx = right - i * cell;
        var dy = floor - r * cell;
        c.moveTo(dx + dr, dy);
        c.arc(dx, dy, dr, 0, TAU);
      }
    }
    c.fillStyle = pal.dot;
    c.fill();
    fadeLeft(c, w, h, 0.5);
    for (i = 0; i < STACK.length; i++) {
      for (var j = 0; j < STACK[i].length; j++) {
        paintCell(c, right - (i + 1) * cell, floor - (j + 1) * cell, cell, STACK[i][j]);
      }
    }
    var lv = hexRgb(FRUITS[DROP].base);
    var gx = right - 4 * cell;
    var gyy = floor - 2 * cell;
    var p = cell * 0.08;
    rr(c, gx + p, gyy + p, cell * 2 - p * 2, cell * 2 - p * 2, cell * 0.3);
    c.fillStyle = rgba(lv, 0.08);
    c.fill();
    if (typeof c.setLineDash === "function") { c.setLineDash([Math.max(2, cell * 0.16), Math.max(2, cell * 0.12)]); }
    c.lineWidth = Math.max(1, cell * 0.06);
    c.strokeStyle = rgba(lv, 0.55);
    c.stroke();
    if (typeof c.setLineDash === "function") { c.setLineDash([]); }
    var top = floor - 5 * cell;
    for (var q = 0; q < 4; q++) {
      paintCell(c, gx + (q % 2) * cell, top + Math.floor(q / 2) * cell, cell, DROP);
    }
  }

  function makeArt(box, draw, live) {
    var cv = el("canvas", "tgm-canvas");
    cv.setAttribute("aria-hidden", "true");
    box.insertBefore(cv, box.firstChild);
    var a = { box: box, cv: cv, c: null, w: 0, h: 0, dpr: 1, draw: draw, live: live, seen: true, geo: null };
    try { a.c = cv.getContext("2d"); } catch (e) { a.c = null; }
    arts.push(a);
    return a;
  }
  function sizeArt(a) {
    var r = a.box.getBoundingClientRect();
    var w = Math.round(r.width);
    var h = Math.round(r.height);
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    if (w === a.w && h === a.h && dpr === a.dpr) { return false; }
    a.w = w;
    a.h = h;
    a.dpr = dpr;
    a.cv.width = Math.max(1, Math.round(w * dpr));
    a.cv.height = Math.max(1, Math.round(h * dpr));
    return true;
  }
  function paintArt(a, now) {
    if (!a.c || a.w < 2 || a.h < 2) { return; }
    if (!pal) { pal = readPal(); }
    a.c.setTransform(a.dpr, 0, 0, a.dpr, 0, 0);
    a.c.clearRect(0, 0, a.w, a.h);
    a.draw(a, now);
  }
  function now() {
    return window.performance && typeof window.performance.now === "function" ? window.performance.now() : Date.now();
  }
  function paintAll(force) {
    var t = now();
    for (var i = 0; i < arts.length; i++) {
      var changed = sizeArt(arts[i]);
      if (force || changed || arts[i].live) { paintArt(arts[i], t); }
    }
    wake();
  }
  function wake() {
    if (loopOn || calm) { return; }
    for (var i = 0; i < arts.length; i++) {
      if (arts[i].live && arts[i].seen && !document.hidden) {
        loopOn = true;
        raf(loop);
        return;
      }
    }
  }
  function loop(ts) {
    var any = false;
    var t = typeof ts === "number" ? ts : now();
    var due = t - lastPaint >= 30;
    for (var i = 0; i < arts.length; i++) {
      var a = arts[i];
      if (!a.live || !a.seen || document.hidden || calm) { continue; }
      any = true;
      if (due) { paintArt(a, t); }
    }
    if (due) { lastPaint = t; }
    if (!any) {
      loopOn = false;
      return;
    }
    raf(loop);
  }

  function levelControl(where, g) {
    var list = levelsOf(g);
    var wrap = el("div", "tgm-levels" + (list.length === 4 ? " is-4" : ""));
    wrap.setAttribute("role", "radiogroup");
    wrap.setAttribute("aria-label", T.level);
    var thumb = el("span", "tgm-thumb");
    thumb.setAttribute("aria-hidden", "true");
    wrap.appendChild(thumb);
    var btns = [];
    for (var i = 0; i < list.length; i++) {
      var b = button("tgm-lv");
      b.setAttribute("role", "radio");
      b.setAttribute("data-lv", list[i].id);
      var dot = el("span", "tgm-lv-dot");
      dot.setAttribute("aria-hidden", "true");
      b.appendChild(dot);
      b.appendChild(el("span", "tgm-lv-name", list[i].name));
      wrap.appendChild(b);
      btns.push(b);
      (function (idx) {
        b.addEventListener("click", function () { pickLevel(g, idx, true); });
      })(i);
    }
    wrap.addEventListener("keydown", function (e) {
      var cur = levelAt(g);
      var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (e.key === "Home") { d = -cur; }
      if (e.key === "End") { d = list.length - 1 - cur; }
      if (!d) { return; }
      e.preventDefault();
      pickLevel(g, (cur + d + list.length) % list.length, true);
      btns[levelAt(g)].focus();
    });
    var ctl = { wrap: wrap, btns: btns, where: where, game: g };
    levelCtls.push(ctl);
    return ctl;
  }
  function syncLevels() {
    for (var i = 0; i < levelCtls.length; i++) {
      var ctl = levelCtls[i];
      var at = levelAt(ctl.game);
      ctl.wrap.setAttribute("data-lv", levelsOf(ctl.game)[at].id);
      ctl.wrap.style.setProperty("--tgm-i", String(at));
      for (var j = 0; j < ctl.btns.length; j++) {
        var on = j === at;
        ctl.btns[j].setAttribute("aria-checked", on ? "true" : "false");
        ctl.btns[j].tabIndex = on ? 0 : -1;
      }
    }
    var card = cards.snake;
    if (card) {
      card.el.setAttribute("data-lv", LEVELS[state.level].id);
      card.play.setAttribute("aria-label", T.play + ": " + T.snake + ", " + LEVELS[state.level].name);
      card.top.setAttribute("aria-label", T.topOpen + T.snake + ", " + LEVELS[state.level].name);
    }
    var chess = cards.chess;
    if (chess) {
      chess.el.setAttribute("data-lv", CHESS_LEVELS[state.chess].id);
      chess.top.setAttribute("aria-label", T.topOpen + T.chess + ", " + CHESS_LEVELS[state.chess].name);
    }
  }
  function pickLevel(g, i, user) {
    if (i === levelAt(g)) { return; }
    if (g === "chess") {
      state.chess = i;
      store(CHESS_KEY, CHESS_LEVELS[i].id);
    } else {
      state.level = i;
      store(LEVEL_KEY, LEVELS[i].id);
    }
    if (user) { haptic("select"); }
    syncLevels();
    renderCard(g, true);
    if (sheet && sheet.open && sheet.game === g) { renderSheet(true); }
  }

  function row(r, g, opts) {
    var n = int(r.n);
    var cls = "tgm-row";
    if (r.me) { cls += " is-me"; }
    if (n >= 1 && n <= 3) { cls += " is-p" + n; }
    if (opts && opts.tail) { cls += " is-tail"; }
    if (opts && opts.local) { cls += " is-local"; }
    var li = el("li", cls);
    var badge = el("span", "tgm-n");
    if (opts && opts.local) { badge.appendChild(svgIcon(ICONS.cup)); }
    else { badge.textContent = String(n); }
    li.appendChild(badge);
    li.appendChild(el("span", "tgm-who", String(r.name == null ? "" : r.name)));
    var pts = el("span", "tgm-pts");
    var num = el("span", "tgm-score", String(int(r.score)));
    pts.appendChild(num);
    if (g === "snake") {
      var img = el("img", "tgm-fruit");
      img.src = FRUIT_ICON;
      img.alt = "";
      img.width = 16;
      img.height = 16;
      img.setAttribute("aria-hidden", "true");
      pts.appendChild(img);
      pts.setAttribute("aria-label", int(r.score) + " " + T.fruits);
    }
    if (g === "chess") {
      var wins = plural(int(r.score), T.winForms);
      pts.appendChild(el("span", "tgm-unit", wins));
      pts.setAttribute("aria-label", int(r.score) + " " + wins);
    }
    li.appendChild(pts);
    if (g === "chess" && int(r.lines)) {
      li.appendChild(el("span", "tgm-lines", "до " + int(r.lines) + " Elo"));
      li.className += " has-lines";
    }
    if (g === "blocks" && r.lines != null) {
      var ln = int(r.lines);
      li.appendChild(el("span", "tgm-lines", ln + " " + plural(ln, T.lineForms)));
      li.className += " has-lines";
    }
    return li;
  }
  function gapRow() {
    var gap = el("li", "tgm-gap");
    gap.setAttribute("aria-hidden", "true");
    return gap;
  }
  function skeleton(list, n) {
    for (var i = 0; i < n; i++) {
      if (i === n - 1 && n > 3) { list.appendChild(gapRow()); }
      var li = el("li", "tgm-row is-skel" + (i === n - 1 && n > 3 ? " is-me" : ""));
      li.setAttribute("aria-hidden", "true");
      li.appendChild(el("span", "tgm-n"));
      var bar = el("span", "tgm-bar");
      bar.style.width = [62, 48, 55, 40][i % 4] + "%";
      li.appendChild(bar);
      li.appendChild(el("span", "tgm-bar tgm-bar-s"));
      list.appendChild(li);
    }
  }
  function fill(list, g, d, limit) {
    var rows = d.top;
    var mine = null;
    var max = Math.min(rows.length, limit);
    for (var i = 0; i < max; i++) {
      var li = row(rows[i], g, null);
      list.appendChild(li);
      if (rows[i].me) { mine = li; }
    }
    var me = d.me && int(d.me.place) ? d.me : null;
    if (me && !mine) {
      list.appendChild(gapRow());
      mine = row({ n: me.place, name: myName(), score: me.best, lines: me.lines, me: true }, g, { tail: true });
      list.appendChild(mine);
    }
    return mine;
  }
  function animateSwap(node) {
    if (calm || !node) { return; }
    node.classList.remove("is-swap");
    void node.offsetWidth;
    node.classList.add("is-swap");
  }

  function setNote(o, text, retry) {
    o.note.textContent = text || "";
    o.note.hidden = !text;
    o.retry.hidden = !retry;
    o.noteWrap.hidden = !text && !retry;
  }

  function emptyData(g) {
    var d = dataOf(g);
    if (!d && g === "chess" && state.status === "ok") { d = { top: [], me: null, players: 0 }; }
    return d;
  }

  function renderCard(g, swap) {
    var c = cards[g];
    if (!c) { return; }
    c.list.textContent = "";
    setNote(c, "", false);
    c.foot.textContent = "";
    c.foot.hidden = true;
    c.box.setAttribute("data-state", state.status);
    var d = emptyData(g);
    if (state.status === "wait" && !d) {
      skeleton(c.list, 4);
      c.box.setAttribute("aria-busy", "true");
      return;
    }
    c.box.removeAttribute("aria-busy");
    if (!d) {
      setNote(c, state.status === "tg" ? T.topTg : T.topErr, state.status !== "tg");
      var lb = localBest(g);
      if (lb > 0) { c.list.appendChild(row({ name: T.myBest, score: lb, me: true }, g, { local: true })); }
      if (swap) { animateSwap(c.box); }
      return;
    }
    if (!d.top.length) {
      setNote(c, g === "chess" ? T.chessEmpty : T.topEmpty, false);
    } else {
      fill(c.list, g, { top: d.top, me: d.me }, 3);
      if (!(d.me && int(d.me.place))) {
        var li = el("li", "tgm-hint", g === "chess" ? T.chessNotIn : T.notIn);
        c.list.appendChild(li);
      }
    }
    c.foot.textContent = T.players + int(d.players);
    c.foot.hidden = false;
    if (swap) { animateSwap(c.box); }
  }

  function renderSheet(swap) {
    if (!sheet || !sheet.game) { return; }
    var g = sheet.game;
    sheet.title.textContent = T.topTitle + GAMES[g].title;
    var lvOn = g === "chess" ? sheet.chessLevels.wrap : sheet.levels.wrap;
    var lvOff = g === "chess" ? sheet.levels.wrap : sheet.chessLevels.wrap;
    if (lvOff.parentNode) { lvOff.parentNode.replaceChild(lvOn, lvOff); }
    lvOn.hidden = g !== "snake" && g !== "chess";
    var label = g === "chess" ? T.chessPlay : T.play;
    if (sheet.playT.textContent !== label) { sheet.playT.textContent = label; }
    sheet.list.textContent = "";
    sheet.foot.textContent = "";
    setNote(sheet, "", false);
    sheet.el.setAttribute("data-game", g);
    var d = emptyData(g);
    if (!d) {
      setNote(sheet, state.status === "wait" ? T.topWait : state.status === "tg" ? T.topTg : T.topErr, state.status === "err");
      return;
    }
    var mine = fill(sheet.list, g, d, 10);
    if (!d.top.length) { setNote(sheet, g === "chess" ? T.chessEmpty : T.topEmpty, false); }
    sheet.foot.textContent = T.players + int(d.players);
    if (swap) { animateSwap(sheet.list); }
    if (mine && !/is-tail/.test(mine.className) && mine.offsetTop + mine.offsetHeight > sheet.list.scrollTop + sheet.list.clientHeight) {
      sheet.list.scrollTop = Math.max(0, mine.offsetTop + mine.offsetHeight - sheet.list.clientHeight + 8);
    }
  }

  function renderAll() {
    renderCard("snake", false);
    renderCard("blocks", false);
    renderCard("chess", false);
    if (sheet && sheet.open) { renderSheet(false); }
  }

  function launch(g, btn) {
    if (state.leaving) { return; }
    state.leaving = true;
    haptic("light");
    btn.classList.add("is-going");
    var key = startKey(g);
    root.setAttribute("data-going", key);
    window.setTimeout(function () {
      state.leaving = false;
      btn.classList.remove("is-going");
    }, 4000);
    window.location.href = "/tg-app?tgWebAppStartParam=" + encodeURIComponent(key) + "&from=games" + window.location.hash;
  }

  function backShow() {
    if (!tg || !ver("6.1") || !tg.BackButton) { return; }
    call(function () {
      if (!backBound) {
        tg.BackButton.onClick(closeSheet);
        backBound = true;
      }
      tg.BackButton.show();
    });
  }
  function backHide() {
    if (!tg || !ver("6.1") || !tg.BackButton) { return; }
    call(function () {
      if (backBound) {
        tg.BackButton.offClick(closeSheet);
        backBound = false;
      }
      tg.BackButton.hide();
    });
  }

  function openSheet(g, opener) {
    if (!sheet || sheet.open) { return; }
    haptic("light");
    sheet.game = g;
    sheet.opener = opener || null;
    sheet.open = true;
    sheet.el.hidden = false;
    document.documentElement.classList.add("tgm-lock");
    root.setAttribute("data-sheet", g);
    sheet.list.scrollTop = 0;
    renderSheet(false);
    call(function () { sheet.close.focus({ preventScroll: true }); });
    backShow();
    if (inTelegram() && stale()) { fetchTops(); }
  }
  function closeSheet() {
    if (!sheet || !sheet.open) { return; }
    sheet.open = false;
    sheet.el.hidden = true;
    document.documentElement.classList.remove("tgm-lock");
    root.removeAttribute("data-sheet");
    backHide();
    var o = sheet.opener;
    sheet.opener = null;
    if (o) { call(function () { o.focus({ preventScroll: true }); }); }
  }

  function buildGame(g) {
    var info = GAMES[g];
    var card = el("section", "tgm-card tgm-" + g);
    card.setAttribute("aria-labelledby", "tgm-t-" + g);
    var art = el("div", "tgm-art");
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", info.title);
    h.id = "tgm-t-" + g;
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", info.desc));
    art.appendChild(cap);
    card.appendChild(art);
    makeArt(art, g === "snake" ? drawSnake : drawBlocks, g === "snake");
    var bodyEl = el("div", "tgm-body");
    if (info.levels) { bodyEl.appendChild(levelControl("card", g).wrap); }
    var box = el("div", "tgm-board");
    box.setAttribute("aria-live", "polite");
    var list = el("ol", "tgm-list");
    box.appendChild(list);
    var noteWrap = el("div", "tgm-noteline");
    var note = el("p", "tgm-note");
    note.hidden = true;
    var retry = button("tgm-retry", T.retry);
    retry.hidden = true;
    retry.addEventListener("click", function () { fetchTops(); });
    noteWrap.appendChild(note);
    noteWrap.appendChild(retry);
    box.appendChild(noteWrap);
    bodyEl.appendChild(box);
    var foot = el("p", "tgm-foot");
    foot.hidden = true;
    bodyEl.appendChild(foot);
    var btns = el("div", "tgm-btns");
    var play = button("tgm-btn tgm-btn-main tgm-play");
    play.appendChild(svgIcon(ICONS.play, "tgm-ico-play"));
    play.appendChild(el("span", "", T.play));
    play.setAttribute("aria-label", T.play + ": " + info.title);
    play.addEventListener("click", function () { launch(g, play); });
    var top = button("tgm-btn tgm-btn-top");
    top.appendChild(svgIcon(ICONS.cup));
    top.appendChild(el("span", "", T.top));
    top.setAttribute("aria-label", T.topOpen + info.title);
    top.setAttribute("aria-haspopup", "dialog");
    top.addEventListener("click", function () { openSheet(g, top); });
    btns.appendChild(play);
    btns.appendChild(top);
    bodyEl.appendChild(btns);
    card.appendChild(bodyEl);
    cards[g] = { el: card, box: box, list: list, note: note, retry: retry, noteWrap: noteWrap, foot: foot, play: play, top: top };
    return card;
  }

  function buildChess() {
    var card = el("section", "tgm-card tgm-chess");
    card.setAttribute("aria-labelledby", "tgm-t-chess");
    var art = el("div", "tgm-art tgm-chess-art");
    var from = el("span", "tgm-hl is-from");
    from.setAttribute("aria-hidden", "true");
    var to = el("span", "tgm-hl is-to");
    to.setAttribute("aria-hidden", "true");
    var chk = el("span", "tgm-hl is-check");
    chk.setAttribute("aria-hidden", "true");
    art.appendChild(from);
    art.appendChild(to);
    art.appendChild(chk);
    var foe = el("span", "tgm-foe");
    foe.setAttribute("aria-hidden", "true");
    foe.appendChild(svgIcon(ICONS.chip));
    art.appendChild(foe);
    var img = el("img", "tgm-knight");
    img.src = KNIGHT;
    img.alt = "";
    img.width = 56;
    img.height = 56;
    img.setAttribute("aria-hidden", "true");
    art.appendChild(img);
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.chess);
    h.id = "tgm-t-chess";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.chessLead));
    art.appendChild(cap);
    card.appendChild(art);

    var bodyEl = el("div", "tgm-body");
    bodyEl.appendChild(levelControl("card", "chess").wrap);
    var box = el("div", "tgm-board");
    box.setAttribute("aria-live", "polite");
    var list = el("ol", "tgm-list");
    box.appendChild(list);
    var noteWrap = el("div", "tgm-noteline");
    var note = el("p", "tgm-note");
    note.hidden = true;
    var retry = button("tgm-retry", T.retry);
    retry.hidden = true;
    retry.addEventListener("click", function () { fetchTops(); });
    noteWrap.appendChild(note);
    noteWrap.appendChild(retry);
    box.appendChild(noteWrap);
    bodyEl.appendChild(box);
    var foot = el("p", "tgm-foot");
    foot.hidden = true;
    bodyEl.appendChild(foot);
    var btns = el("div", "tgm-btns");
    var play = button("tgm-btn tgm-btn-main tgm-play");
    play.appendChild(svgIcon(ICONS.play, "tgm-ico-play"));
    play.appendChild(el("span", "", T.chessPlay));
    play.addEventListener("click", function () { launch("chess", play); });
    var top = button("tgm-btn tgm-btn-top");
    top.appendChild(svgIcon(ICONS.cup));
    top.appendChild(el("span", "", T.top));
    top.setAttribute("aria-haspopup", "dialog");
    top.addEventListener("click", function () { openSheet("chess", top); });
    btns.appendChild(play);
    btns.appendChild(top);
    bodyEl.appendChild(btns);
    var p = el("p", "tgm-chess-how");
    p.appendChild(document.createTextNode(T.chessDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "«"));
    word.appendChild(document.createTextNode(T.chessWord));
    word.appendChild(el("span", "tgm-q", "»"));
    p.appendChild(word);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    cards.chess = { el: card, box: box, list: list, note: note, retry: retry, noteWrap: noteWrap, foot: foot, play: play, top: top };
    return card;
  }

  function townArt() {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 560 72");
    s.setAttribute("preserveAspectRatio", "xMaxYMax slice");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tgm-town");
    function shape(tag, attrs, cls) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, String(attrs[k])); }
      }
      n.setAttribute("class", cls);
      return n;
    }
    var eye = null;
    for (var i = 0; i < TOWN.length; i++) {
      var b = TOWN[i];
      var top = 72 - b[2];
      s.appendChild(shape("rect", { x: b[0], y: top, width: b[1], height: b[2] + 1 }, "tgm-bld"));
      if (i === 19) {
        s.appendChild(shape("rect", { x: b[0] + 11, y: 0, width: 2, height: top }, "tgm-bld"));
      }
      var row = 0;
      for (var y = top + 5; y + 4 <= 68; y += 7) {
        var col = 0;
        for (var x = b[0] + 4; x + 3 <= b[0] + b[1] - 3; x += 6) {
          if (i === EYE.bld && row === EYE.row && col === EYE.col) {
            eye = { x: x, y: y };
          } else {
            var k2 = (i * 7 + row * 5 + col * 3) % 9;
            s.appendChild(shape("rect", { x: x, y: y, width: 3, height: 4 }, k2 === 0 || k2 === 5 ? "tgm-win is-lit" : "tgm-win"));
          }
          col++;
        }
        row++;
      }
    }
    if (eye) {
      var glow = shape("g", {}, "tgm-eye-glow");
      glow.appendChild(shape("circle", { cx: eye.x + 1.5, cy: eye.y + 2, r: 11 }, "tgm-glow-1"));
      glow.appendChild(shape("circle", { cx: eye.x + 1.5, cy: eye.y + 2, r: 6 }, "tgm-glow-2"));
      s.appendChild(glow);
      s.appendChild(shape("rect", { x: eye.x, y: eye.y, width: 3, height: 4 }, "tgm-win is-eye"));
    }
    return s;
  }

  function checkersArt() {
    var sq = 41;
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 205 124");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tgm-ck");
    function shape(tag, attrs, cls) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, String(attrs[k])); }
      }
      if (cls) { n.setAttribute("class", cls); }
      return n;
    }
    function at(c, r) { return [205 - sq * (c + 1), sq * r]; }
    function mid(c, r) { var p = at(c, r); return [p[0] + sq / 2, p[1] + sq / 2]; }
    function disc(c, r, white, cls, king) {
      var p = at(c, r);
      var g = shape("g", { transform: "translate(" + (p[0] + 2.5) + " " + (p[1] + 2.5) + ") scale(.36)" }, "tgm-ck-pc " + (white ? "is-w" : "is-b") + (cls ? " " + cls : ""));
      g.appendChild(shape("path", { d: "M11 47A39 39 0 0 1 89 47V54A39 39 0 0 1 11 54Z" }, "tgm-ck-side"));
      g.appendChild(shape("circle", { cx: 50, cy: 47, r: 39 }, "tgm-ck-face"));
      g.appendChild(shape("circle", { cx: 50, cy: 47, r: 29.5 }, "tgm-ck-groove"));
      g.appendChild(shape("circle", { cx: 50, cy: 47, r: 19.5 }, "tgm-ck-groove"));
      if (king) {
        g.appendChild(shape("path", { d: "M30.5 58.5L28.5 36.5L40.2 46.2L50 31.5L59.8 46.2L71.5 36.5L69.5 58.5Z" }, "tgm-ck-crown"));
        g.appendChild(shape("path", { d: "M31.4 52.9H68.6L68.1 57.2H31.9Z" }, "tgm-ck-band"));
      }
      s.appendChild(g);
    }
    var from = at(0, 2);
    var to = at(2, 0);
    s.appendChild(shape("rect", { x: from[0], y: from[1], width: sq, height: sq }, "tgm-ck-hl is-from"));
    s.appendChild(shape("rect", { x: to[0], y: to[1], width: sq, height: sq }, "tgm-ck-hl"));
    var a = mid(0, 2), m = mid(1, 1), z = mid(2, 0);
    s.appendChild(shape("path", { d: "M" + a[0] + " " + a[1] + "Q" + (m[0] + 15) + " " + (m[1] - 15) + " " + z[0] + " " + z[1] }, "tgm-ck-trail"));
    disc(0, 0, false, "", false);
    disc(2, 2, true, "", false);
    disc(1, 1, false, "is-cut", false);
    disc(2, 0, true, "", true);
    return s;
  }

  function buildCheckers() {
    var card = el("section", "tgm-card tgm-checkers");
    card.setAttribute("aria-labelledby", "tgm-t-checkers");
    var art = el("div", "tgm-art tgm-chess-art tgm-checkers-art");
    art.appendChild(checkersArt());
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.checkers);
    h.id = "tgm-t-checkers";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.checkersLead));
    art.appendChild(cap);
    card.appendChild(art);
    var bodyEl = el("div", "tgm-body tgm-mafia-body");
    var p = el("p", "tgm-mafia-how");
    var ico = el("span", "tgm-mafia-ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(svgIcon(ICONS.chat));
    p.appendChild(ico);
    var line = el("span", "tgm-mafia-text");
    line.appendChild(document.createTextNode(T.checkersDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "«"));
    word.appendChild(document.createTextNode(T.checkersWord));
    word.appendChild(el("span", "tgm-q", "»"));
    line.appendChild(word);
    p.appendChild(line);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    return card;
  }

  function buildMafia() {
    var card = el("section", "tgm-card tgm-mafia");
    card.setAttribute("aria-labelledby", "tgm-t-mafia");
    var art = el("div", "tgm-art tgm-mafia-art");
    var moon = el("span", "tgm-moon");
    moon.setAttribute("aria-hidden", "true");
    art.appendChild(moon);
    art.appendChild(townArt());
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.mafia);
    h.id = "tgm-t-mafia";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.mafiaLead));
    art.appendChild(cap);
    card.appendChild(art);
    var bodyEl = el("div", "tgm-body tgm-mafia-body");
    var p = el("p", "tgm-mafia-how");
    var ico = el("span", "tgm-mafia-ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(svgIcon(ICONS.chat));
    p.appendChild(ico);
    var line = el("span", "tgm-mafia-text");
    line.appendChild(document.createTextNode(T.mafiaDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "\u00ab"));
    word.appendChild(document.createTextNode(T.mafiaWord));
    word.appendChild(el("span", "tgm-q", "\u00bb"));
    line.appendChild(word);
    p.appendChild(line);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    return card;
  }

  function seaArt() {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 300 124");
    s.setAttribute("preserveAspectRatio", "xMaxYMid slice");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tgm-sea-sv");
    function shape(tag, attrs, cls) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, String(attrs[k])); }
      }
      n.setAttribute("class", cls);
      return n;
    }
    function hull(x, y, len) {
      var e = x + len * 20;
      s.appendChild(shape("path", { d: "M" + (x + 5) + " " + (y + 6) + "C" + (x + 1) + " " + (y + 7) + " " + (x + 1) + " " + (y + 13) + " " + (x + 5) + " " + (y + 14) + "L" + (e - 8) + " " + (y + 14) + "C" + (e - 3) + " " + (y + 13.5) + " " + (e - 1) + " " + (y + 11) + " " + (e - 1) + " " + (y + 10) + "C" + (e - 1) + " " + (y + 9) + " " + (e - 3) + " " + (y + 6.5) + " " + (e - 8) + " " + (y + 6) + "Z" }, "tgm-sea-hull"));
      s.appendChild(shape("rect", { x: x + len * 10 - 6, y: y + 7.5, width: 12, height: 5, rx: 1.6 }, "tgm-sea-sup"));
    }
    var grid = "";
    for (var gx = 120; gx <= 300; gx += 20) { grid += "M" + gx + " 2V122"; }
    for (var gy = 2; gy <= 122; gy += 20) { grid += "M120 " + gy + "H300"; }
    s.appendChild(shape("path", { d: grid }, "tgm-sea-grid"));
    var rings = [24, 48, 72];
    for (var i = 0; i < rings.length; i++) { s.appendChild(shape("circle", { cx: 230, cy: 62, r: rings[i] }, "tgm-sea-ring")); }
    s.appendChild(shape("path", { d: "M230 62L230 -10A72 72 0 0 1 292 26Z" }, "tgm-sea-sweep"));
    hull(140, 22, 4);
    hull(240, 82, 2);
    var miss = [[170, 72], [270, 32], [130, 112], [250, 112], [210, 92]];
    for (var m = 0; m < miss.length; m++) { s.appendChild(shape("circle", { cx: miss[m][0], cy: miss[m][1], r: 2.2 }, "tgm-sea-miss")); }
    s.appendChild(shape("circle", { cx: 170, cy: 72, r: 6 }, "tgm-sea-ripple"));
    s.appendChild(shape("circle", { cx: 210, cy: 32, r: 11 }, "tgm-sea-fire"));
    s.appendChild(shape("path", { d: "M205 27l10 10M215 27l-10 10" }, "tgm-sea-hit"));
    return s;
  }

  function buildSea() {
    var card = el("section", "tgm-card tgm-sea");
    card.setAttribute("aria-labelledby", "tgm-t-sea");
    var art = el("div", "tgm-art tgm-sea-art");
    art.appendChild(seaArt());
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.sea);
    h.id = "tgm-t-sea";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.seaLead));
    art.appendChild(cap);
    card.appendChild(art);
    var bodyEl = el("div", "tgm-body tgm-mafia-body");
    var p = el("p", "tgm-mafia-how");
    var ico = el("span", "tgm-mafia-ico tgm-sea-ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(svgIcon(ICONS.chat));
    p.appendChild(ico);
    var line = el("span", "tgm-mafia-text");
    line.appendChild(document.createTextNode(T.seaDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "\u00ab"));
    word.appendChild(document.createTextNode(T.seaWord));
    word.appendChild(el("span", "tgm-q", "\u00bb"));
    line.appendChild(word);
    p.appendChild(line);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    return card;
  }

  function durakArt() {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 300 124");
    s.setAttribute("preserveAspectRatio", "xMaxYMid slice");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tgm-dk-sv");
    function shape(parent, tag, attrs, cls) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, String(attrs[k])); }
      }
      if (cls) { n.setAttribute("class", cls); }
      parent.appendChild(n);
      return n;
    }
    var SUIT = {
      h: "M5 9C1 6 0 4.2 0 2.8 0 1.2 1.2 0 2.6 0 3.6 0 4.5.6 5 1.5 5.5.6 6.4 0 7.4 0 8.8 0 10 1.2 10 2.8 10 4.2 9 6 5 9Z",
      d: "M5 0L9 5 5 10 1 5Z",
      s: "M5 0C3 2.6 0 4.2 0 6.4 0 8 1.2 9 2.5 9 3.4 9 4.1 8.6 4.5 8L3.8 10H6.2L5.5 8C5.9 8.6 6.6 9 7.5 9 8.8 9 10 8 10 6.4 10 4.2 7 2.6 5 0Z",
      c: "M5 0A2.3 2.3 0 1 0 5 4.6 2.3 2.3 0 1 0 5 0ZM2.4 3.6A2.3 2.3 0 1 0 2.4 8.2 2.3 2.3 0 1 0 2.4 3.6ZM7.6 3.6A2.3 2.3 0 1 0 7.6 8.2 2.3 2.3 0 1 0 7.6 3.6ZM4.3 5.5H5.7L6.3 10H3.7Z"
    };
    shape(s, "ellipse", { cx: 226, cy: 112, rx: 74, ry: 12 }, "tgm-dk-shadow");
    var cards = [
      { a: -27, back: true },
      { a: -9, r: "Д", s: "d", court: true },
      { a: 9, r: "К", s: "c", court: true },
      { a: 27, r: "Т", s: "h", ace: true }
    ];
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var g = shape(s, "g", { transform: "rotate(" + c.a + " 226 168)" }, "tgm-dk-card");
      if (c.back) {
        shape(g, "rect", { x: 202, y: 30, width: 48, height: 67, rx: 5 }, "tgm-dk-back");
        shape(g, "rect", { x: 206, y: 34, width: 40, height: 59, rx: 3 }, "tgm-dk-frame");
        shape(g, "path", { d: "M226 50L229 63.5 226 77 223 63.5ZM212.5 63.5L226 60.5 239.5 63.5 226 66.5Z" }, "tgm-dk-rose");
        shape(g, "circle", { cx: 226, cy: 63.5, r: 4 }, "tgm-dk-seal");
        continue;
      }
      var red = c.s === "h" || c.s === "d";
      shape(g, "rect", { x: 202, y: 30, width: 48, height: 67, rx: 5 }, "tgm-dk-paper");
      shape(g, "rect", { x: 204.5, y: 32.5, width: 43, height: 62, rx: 3.5 }, "tgm-dk-edge");
      shape(g, "text", { x: 210.5, y: 45 }, "tgm-dk-ix" + (red ? " is-r" : "")).textContent = c.r;
      shape(g, "path", { d: SUIT[c.s], transform: "translate(206.5 48) scale(.8)" }, "tgm-dk-suit" + (red ? " is-r" : ""));
      if (c.court) {
        shape(g, "ellipse", { cx: 229, cy: 67, rx: 12, ry: 16 }, "tgm-dk-cameo" + (red ? " is-r" : ""));
        shape(g, "ellipse", { cx: 229, cy: 67, rx: 9, ry: 13 }, "tgm-dk-cameo-in");
        shape(g, "path", { d: SUIT[c.s], transform: "translate(224 61) scale(1)" }, "tgm-dk-suit is-l");
      }
      if (c.ace) {
        shape(g, "circle", { cx: 228, cy: 67, r: 14 }, "tgm-dk-rope");
        shape(g, "path", { d: SUIT[c.s], transform: "translate(219 59) scale(1.8)" }, "tgm-dk-suit is-r");
      }
    }
    return s;
  }

  function buildDurak() {
    var card = el("section", "tgm-card tgm-durak");
    card.setAttribute("aria-labelledby", "tgm-t-durak");
    var art = el("div", "tgm-art tgm-durak-art");
    art.appendChild(durakArt());
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.durak);
    h.id = "tgm-t-durak";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.durakLead));
    art.appendChild(cap);
    card.appendChild(art);
    var bodyEl = el("div", "tgm-body tgm-mafia-body");
    var p = el("p", "tgm-mafia-how");
    var ico = el("span", "tgm-mafia-ico tgm-durak-ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(svgIcon(ICONS.chat));
    p.appendChild(ico);
    var line = el("span", "tgm-mafia-text");
    line.appendChild(document.createTextNode(T.durakDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "\u00ab"));
    word.appendChild(document.createTextNode(T.durakWord));
    word.appendChild(el("span", "tgm-q", "\u00bb"));
    line.appendChild(word);
    p.appendChild(line);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    return card;
  }

  function buildPoker() {
    var card = el("section", "tgm-card tgm-poker");
    card.setAttribute("aria-labelledby", "tgm-t-poker");
    var art = el("div", "tgm-art tgm-poker-art");
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.poker);
    h.id = "tgm-t-poker";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.pokerLead));
    art.appendChild(cap);
    card.appendChild(art);
    var bodyEl = el("div", "tgm-body tgm-mafia-body");
    var p = el("p", "tgm-mafia-how");
    var ico = el("span", "tgm-mafia-ico tgm-poker-ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(svgIcon(ICONS.chat));
    p.appendChild(ico);
    var line = el("span", "tgm-mafia-text");
    line.appendChild(document.createTextNode(T.pokerDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "\u00ab"));
    word.appendChild(document.createTextNode(T.pokerWord));
    word.appendChild(el("span", "tgm-q", "\u00bb"));
    line.appendChild(word);
    p.appendChild(line);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    return card;
  }

  function buildLab() {
    var card = el("section", "tgm-card tgm-lab");
    card.setAttribute("aria-labelledby", "tgm-t-lab");
    var art = el("div", "tgm-art tgm-lab-art");
    var img = el("img", "tgm-lab-dish");
    img.src = "assets/lab/card.webp?v=1";
    img.alt = "";
    img.width = 208;
    img.height = 208;
    img.decoding = "async";
    img.setAttribute("aria-hidden", "true");
    art.appendChild(img);
    var cap = el("div", "tgm-cap");
    var h = el("h2", "tgm-name", T.lab);
    h.id = "tgm-t-lab";
    cap.appendChild(h);
    cap.appendChild(el("p", "tgm-desc", T.labLead));
    art.appendChild(cap);
    card.appendChild(art);
    var bodyEl = el("div", "tgm-body");
    var btns = el("div", "tgm-btns");
    var play = button("tgm-btn tgm-btn-main tgm-play");
    play.appendChild(svgIcon(ICONS.play, "tgm-ico-play"));
    play.appendChild(el("span", "", T.labPlay));
    play.addEventListener("click", function () { launch("lab", play); });
    btns.appendChild(play);
    bodyEl.appendChild(btns);
    var p = el("p", "tgm-chess-how");
    p.appendChild(document.createTextNode(T.labDesc + " "));
    var word = el("span", "tgm-word");
    word.appendChild(el("span", "tgm-q", "\u00ab"));
    word.appendChild(document.createTextNode(T.labWord));
    word.appendChild(el("span", "tgm-q", "\u00bb"));
    p.appendChild(word);
    bodyEl.appendChild(p);
    card.appendChild(bodyEl);
    return card;
  }

  function buildSheet() {
    var wrap = el("div", "tgm-sheet");
    wrap.hidden = true;
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "tgm-sheet-title");
    var scrim = el("div", "tgm-scrim");
    scrim.addEventListener("click", closeSheet);
    wrap.appendChild(scrim);
    var card = el("div", "tgm-sheet-card");
    var head = el("div", "tgm-sheet-head");
    var title = el("h2", "tgm-sheet-title", "");
    title.id = "tgm-sheet-title";
    head.appendChild(title);
    var close = button("tgm-x");
    close.setAttribute("aria-label", T.close);
    close.appendChild(svgIcon(ICONS.close));
    close.addEventListener("click", closeSheet);
    head.appendChild(close);
    card.appendChild(head);
    var lv = levelControl("sheet", "snake");
    card.appendChild(lv.wrap);
    var clv = levelControl("sheet", "chess");
    var bodyEl = el("div", "tgm-sheet-body");
    var list = el("ol", "tgm-list tgm-list-full");
    bodyEl.appendChild(list);
    var noteWrap = el("div", "tgm-sheet-note");
    var note = el("p", "tgm-note");
    note.hidden = true;
    var retry = button("tgm-retry", T.retry);
    retry.hidden = true;
    retry.addEventListener("click", function () { fetchTops(); });
    noteWrap.appendChild(note);
    noteWrap.appendChild(retry);
    bodyEl.appendChild(noteWrap);
    card.appendChild(bodyEl);
    var foot = el("p", "tgm-foot tgm-sheet-foot");
    card.appendChild(foot);
    var play = button("tgm-btn tgm-btn-main tgm-play");
    play.appendChild(svgIcon(ICONS.play, "tgm-ico-play"));
    var playT = el("span", "", T.play);
    play.appendChild(playT);
    play.addEventListener("click", function () { if (sheet.game) { launch(sheet.game, play); } });
    card.appendChild(play);
    wrap.appendChild(card);
    wrap.addEventListener("keydown", function (e) {
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        closeSheet();
        return;
      }
      if (e.key !== "Tab") { return; }
      var f = card.querySelectorAll("button:not([hidden])");
      var vis = [];
      for (var i = 0; i < f.length; i++) { if (f[i].offsetParent !== null && f[i].tabIndex >= 0) { vis.push(f[i]); } }
      if (!vis.length) { return; }
      var first = vis[0];
      var last = vis[vis.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    sheet = { el: wrap, card: card, title: title, levels: lv, chessLevels: clv, playT: playT, list: list, note: note, retry: retry, noteWrap: noteWrap, foot: foot, play: play, close: close, open: false, game: null, opener: null };
    return wrap;
  }

  function build() {
    root.className = "tgm";
    var col = el("div", "tgm-col");
    var head = el("header", "tgm-head");
    head.appendChild(el("h1", "tgm-title", T.title));
    head.appendChild(el("p", "tgm-lead", T.lead));
    col.appendChild(head);
    col.appendChild(buildGame("snake"));
    col.appendChild(buildGame("blocks"));
    col.appendChild(buildChess());
    col.appendChild(buildLab());
    col.appendChild(buildCheckers());
    col.appendChild(buildMafia());
    col.appendChild(buildSea());
    col.appendChild(buildDurak());
    col.appendChild(buildPoker());
    root.appendChild(col);
    root.appendChild(buildSheet());
    syncLevels();
    root.setAttribute("aria-busy", "false");
  }

  function loadSprite() {
    sprite = new window.Image();
    sprite.decoding = "async";
    sprite.onload = function () {
      spriteOk = true;
      paintAll(true);
    };
    sprite.src = FRUIT_ICON;
  }

  function watch() {
    if (typeof window.IntersectionObserver === "function") {
      var io = new window.IntersectionObserver(function (es) {
        for (var i = 0; i < es.length; i++) {
          for (var j = 0; j < arts.length; j++) {
            if (arts[j].box === es[i].target) { arts[j].seen = es[i].isIntersecting; }
          }
        }
        wake();
      });
      for (var k = 0; k < arts.length; k++) { io.observe(arts[k].box); }
    }
    if (typeof window.ResizeObserver === "function") {
      var ro = new window.ResizeObserver(function () { paintAll(false); });
      for (var m = 0; m < arts.length; m++) { ro.observe(arts[m].box); }
    }
    window.addEventListener("resize", function () { paintAll(false); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { return; }
      wake();
      if (inTelegram() && stale() && !state.leaving) { fetchTops(); }
    });
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted) { return; }
      state.leaving = false;
      root.removeAttribute("data-going");
      var going = root.querySelectorAll(".is-going");
      for (var i = 0; i < going.length; i++) { going[i].classList.remove("is-going"); }
      if (!(sheet && sheet.open)) { backHide(); }
      renderAll();
      paintAll(true);
      fetchTops();
    });
    if (mq) {
      var onCalm = function () {
        calm = !!mq.matches;
        paintAll(true);
      };
      if (typeof mq.addEventListener === "function") { mq.addEventListener("change", onCalm); }
      else if (typeof mq.addListener === "function") { mq.addListener(onCalm); }
    }
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(function () { paintAll(false); }, function () { return; });
    }
  }

  document.documentElement.lang = "ru";
  build();
  scheme();
  if (tg) {
    if (inApp()) {
      call(function () { tg.ready(); });
      call(function () { tg.expand(); });
    }
    if (ver("6.1") && tg.BackButton) { call(function () { tg.BackButton.hide(); }); }
    if (typeof tg.onEvent === "function") {
      call(function () { tg.onEvent("themeChanged", scheme); });
    }
  }
  loadSprite();
  watch();
  renderAll();
  fetchTops();
  paintAll(true);
})();
