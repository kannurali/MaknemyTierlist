(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var root = document.getElementById("td");
  if (!root) { return; }

  var API = "api/cm_checkers.php";
  var SVGNS = "http://www.w3.org/2000/svg";
  var PAL = { dark: "#302e2b", light: "#f1f1ef" };
  var FILES = "abcdefgh";
  var POLL = 2000;
  var HOP = 200;
  var SND_KEY = "td-snd";
  var AVA = ["#81b64c", "#3d9bd1", "#5a3df0", "#d6338a", "#e0730c", "#1f9e95"];
  var INK = {
    line: "#1d1b19",
    rim: "rgba(255,255,255,.62)",
    w: { face: "#fbf8f0", side: "#cfc6b2", groove: "#ddd5c3", shine: "#ffffff" },
    b: { face: "#4a4541", side: "#262321", groove: "#5f5953", shine: "rgba(255,255,255,.22)" },
    gold: "#ffc53d",
    goldDeep: "#f08c00"
  };
  var CROWN = "M30.5 58.5L28.5 36.5L40.2 46.2L50 31.5L59.8 46.2L71.5 36.5L69.5 58.5Z";
  var WHY = {
    repeat: "Позиция повторилась трижды",
    kings: "15 ходов только дамками",
    agreed: "Ничья по согласию"
  };

  var ICONS = {
    flag: [["p", "M6 21V4"], ["p", "M6 4.5c4-2 7 2 12 0v9c-5 2-8-2-12 0"]],
    eye: [["p", "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"], ["c", 12, 12, 3]],
    sound: [["p", "M4 9.5h3.5L12 6v12l-4.5-3.5H4z"], ["p", "M15.5 9.2a4.5 4.5 0 0 1 0 5.6"], ["p", "M18.2 6.6a8 8 0 0 1 0 10.8"]],
    mute: [["p", "M4 9.5h3.5L12 6v12l-4.5-3.5H4z"], ["p", "M16 9.5l5 5"], ["p", "M21 9.5l-5 5"]],
    wifi: [["p", "M3 9.5a13 13 0 0 1 18 0"], ["p", "M6.5 13a8 8 0 0 1 11 0"], ["p", "M10 16.5a3 3 0 0 1 4 0"], ["p", "M4 4l16 16"]],
    back: [["p", "M9.5 7.5L5 12l4.5 4.5"], ["p", "M5.5 12h8a5.5 5.5 0 0 1 0 11h-1"]],
    jump: [["p", "M4 18c2-7 6-10 8-10s6 3 8 10"], ["p", "M16.5 15.5L20 18l1.5-4"]]
  };

  var T = {
    outTitle: "Откройте партию из Telegram",
    outSub: "Кнопкой «Открыть доску» под сообщением бота.",
    authTitle: "Откройте партию заново из Telegram",
    authSub: "Ссылка устарела. Нажмите «Открыть доску» под сообщением бота ещё раз.",
    noneTitle: "Партия не найдена",
    noneSub: "Проверьте ссылку или начните новую партию в чате.",
    close: "Закрыть",
    myTurn: "Ваш ход",
    oppTurn: "Ход соперника",
    wTurn: "Ход белых",
    bTurn: "Ход чёрных",
    watch: "Вы смотрите партию",
    must: "Бить обязательно",
    chain: "Бейте дальше",
    undo: "Отменить",
    undoName: "Отменить взятие",
    firstMe: "Сделайте первый ход",
    firstOpp: "Ждём первый ход соперника",
    firstW: "Ждём первый ход белых",
    firstB: "Ждём первый ход чёрных",
    left: " — осталось ",
    dot: " · ",
    draw: "Предложить ничью",
    drawSent: "Вы предложили ничью",
    resign: "Сдаться",
    resignAsk: "Сдаться? Партия закончится вашим поражением.",
    cancel: "Отмена",
    offer: "Соперник предлагает ничью",
    accept: "Принять",
    decline: "Отклонить",
    look: "Посмотреть доску",
    result: "Итог партии",
    noMoves: "Здесь появятся ходы партии",
    noneMoved: "Ходов не было",
    you: "вы",
    white: "Белые",
    black: "Чёрные",
    net: "Нет связи — пробуем снова",
    noSend: "Нет связи — ход не отправлен",
    rate: "Слишком часто — подождите пару секунд",
    illegal: "Так ходить нельзя",
    turn: "Сейчас ход соперника",
    over: "Партия уже закончилась",
    fail: "Не получилось — попробуйте ещё раз",
    stuck: "Этой шашке некуда ходить",
    board: "Доска для шашек",
    to: ", сюда можно пойти",
    jump: ", бить сюда",
    gone: ", шашка будет снята",
    picked: ", выбрано",
    movesName: "Ходы партии",
    sndOn: "Выключить звук",
    sndOff: "Включить звук"
  };

  var gameId = 0;
  var st = null;
  var view = null;
  var offset = 0;
  var orient = "";
  var pending = false;
  var inflight = false;
  var seq = 0;
  var moveSeq = 0;
  var pollTimer = 0;
  var tickTimer = 0;
  var fails = 0;
  var stopped = false;
  var photosAsked = false;
  var endShown = false;
  var sel = -1;
  var chain = [];
  var targets = null;
  var finals = null;
  var marked = null;
  var must = null;
  var mustTimer = 0;
  var focusIdx = -1;
  var down = null;
  var anim = null;
  var zeroAsked = false;
  var firstSpan = {};
  var ui = null;
  var tpl = {};
  var pcs = {};
  var actKey = "";
  var movesKey = "";
  var toastTimer = 0;
  var busyAct = "";
  var snd = { ctx: null, out: null, noise: null, off: false };
  var sounded = -1;
  var live = false;
  var lowSaid = false;
  try { snd.off = window.localStorage.getItem(SND_KEY) === "0"; } catch (e) {}

  function call(fn) {
    try { fn(); } catch (e) {}
  }

  function ver(v) {
    try { return !!(tg && typeof tg.isVersionAtLeast === "function" && tg.isVersionAtLeast(v)); } catch (e) { return false; }
  }

  function inTelegram() {
    return !!(tg && typeof tg.initData === "string" && tg.initData !== "");
  }

  function calm() {
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }

  function raf(fn) {
    if (typeof window.requestAnimationFrame === "function") { return window.requestAnimationFrame(fn); }
    return setTimeout(fn, 16);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = String(text); }
    return n;
  }

  function btn(cls, text) {
    var b = el("button", cls, text);
    b.type = "button";
    return b;
  }

  function drop(n) {
    if (n && n.parentNode) { n.parentNode.removeChild(n); }
  }

  function clear(n) {
    while (n && n.firstChild) { n.removeChild(n.firstChild); }
  }

  function svg(box) {
    var s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("viewBox", box);
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    return s;
  }

  function shape(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) { if (attrs.hasOwnProperty(k)) { n.setAttribute(k, String(attrs[k])); } }
    return n;
  }

  function icon(name) {
    var s = svg("0 0 24 24");
    s.setAttribute("class", "td-ico");
    (ICONS[name] || []).forEach(function (d) {
      if (d[0] === "p") { s.appendChild(shape("path", { d: d[1] })); }
      else { s.appendChild(shape("circle", { cx: d[1], cy: d[2], r: d[3] })); }
    });
    return s;
  }

  function crown(g) {
    g.appendChild(shape("path", { d: CROWN, fill: INK.gold, stroke: INK.line, "stroke-width": "3", "stroke-linejoin": "round" }));
    g.appendChild(shape("path", { d: "M30 51.5H70", fill: "none", stroke: INK.line, "stroke-width": "2.6" }));
    g.appendChild(shape("path", { d: "M31.4 52.9H68.6L68.1 57.2H31.9Z", fill: INK.goldDeep }));
    [[28.5, 34.6], [50, 29.4], [71.5, 34.6]].forEach(function (p) {
      g.appendChild(shape("circle", { cx: p[0], cy: p[1], r: "3.6", fill: INK.gold, stroke: INK.line, "stroke-width": "2.4" }));
    });
  }

  function drawPiece(code) {
    var w = sideOf(code) === "w";
    var c = w ? INK.w : INK.b;
    var s = svg("0 0 100 100");
    if (!w) {
      s.appendChild(shape("path", { d: "M11 47A39 39 0 0 1 89 47V54A39 39 0 0 1 11 54Z", fill: "none", stroke: INK.rim, "stroke-width": "7", "stroke-linejoin": "round" }));
    }
    s.appendChild(shape("path", { d: "M11 47A39 39 0 0 1 89 47V54A39 39 0 0 1 11 54Z", fill: c.side, stroke: INK.line, "stroke-width": "3.2", "stroke-linejoin": "round" }));
    s.appendChild(shape("circle", { cx: "50", cy: "47", r: "39", fill: c.face, stroke: INK.line, "stroke-width": "3.2" }));
    s.appendChild(shape("circle", { cx: "50", cy: "47", r: "29.5", fill: "none", stroke: c.groove, "stroke-width": "3" }));
    s.appendChild(shape("circle", { cx: "50", cy: "47", r: "19.5", fill: "none", stroke: c.groove, "stroke-width": "2.2" }));
    s.appendChild(shape("path", { d: "M22.5 33.5A32 32 0 0 1 37 18.6", fill: "none", stroke: c.shine, "stroke-width": "3.6", "stroke-linecap": "round" }));
    if (isKing(code)) {
      var g = shape("g", { "class": "td-crown" });
      crown(g);
      s.appendChild(g);
    }
    return s;
  }

  function piece(code) {
    if (!tpl[code]) { tpl[code] = drawPiece(code); }
    return tpl[code].cloneNode(true);
  }

  function crownGlyph() {
    var s = svg("24 26 52 36");
    s.setAttribute("class", "td-cg");
    crown(s);
    return s;
  }

  function sndWake(then) {
    if (snd.off) { return; }
    if (!snd.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return; }
      try {
        snd.ctx = new AC();
        snd.out = snd.ctx.createGain();
        snd.out.gain.value = 0.85;
        snd.out.connect(snd.ctx.destination);
      } catch (e) { snd.ctx = null; return; }
    }
    if (snd.ctx.state === "running") {
      if (typeof then === "function") { then(); }
      return;
    }
    call(function () {
      var p = snd.ctx.resume();
      if (p && typeof p.then === "function" && typeof then === "function") { p.then(then, function () {}); }
    });
  }

  function sndTouch() {
    sndWake();
  }

  function noise() {
    if (!snd.noise) {
      var c = snd.ctx, n = Math.floor(c.sampleRate * 0.25);
      var buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
      snd.noise = buf;
    }
    return snd.noise;
  }

  function hit(t, f, g, d) {
    var c = snd.ctx;
    var src = c.createBufferSource();
    src.buffer = noise();
    var bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f;
    bp.Q.value = 1.3;
    var gn = c.createGain();
    gn.gain.setValueAtTime(g, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(bp); bp.connect(gn); gn.connect(snd.out);
    src.start(t); src.stop(t + d + 0.02);
    var o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(f * 0.2, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.1, t + d);
    var og = c.createGain();
    og.gain.setValueAtTime(g * 0.9, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + d * 1.4);
    o.connect(og); og.connect(snd.out);
    o.start(t); o.stop(t + d * 1.4 + 0.02);
  }

  function tone(t, f, d, g, type) {
    var c = snd.ctx;
    var o = c.createOscillator();
    o.type = type || "sine";
    o.frequency.value = f;
    var gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(g, t + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(gn); gn.connect(snd.out);
    o.start(t); o.stop(t + d + 0.02);
  }

  var PLAY = {
    move: function (t) { hit(t, 1700, 0.5, 0.06); },
    moveOpp: function (t) { hit(t, 1400, 0.5, 0.065); },
    capture: function (t, k) { var f = 900 * Math.pow(1.12, k || 0); hit(t, f, 0.75, 0.09); hit(t + 0.035, f * 2.6, 0.38, 0.045); },
    promote: function (t) { hit(t, 1600, 0.5, 0.06); tone(t + 0.04, 784, 0.14, 0.15); tone(t + 0.12, 1047, 0.16, 0.15); tone(t + 0.2, 1319, 0.3, 0.13); },
    win: function (t) { [523, 659, 784, 1047].forEach(function (f, i) { tone(t + 0.25 + i * 0.11, f, i === 3 ? 0.6 : 0.2, 0.17); }); },
    loss: function (t) { [392, 311, 262].forEach(function (f, i) { tone(t + 0.25 + i * 0.16, f, i === 2 ? 0.7 : 0.26, 0.17); }); },
    draw: function (t) { tone(t + 0.25, 523, 0.22, 0.15); tone(t + 0.45, 523, 0.5, 0.15); tone(t + 0.45, 659, 0.5, 0.1); },
    illegal: function (t) { tone(t, 185, 0.09, 0.09, "square"); tone(t + 0.1, 156, 0.13, 0.09, "square"); },
    offer: function (t) { tone(t, 659, 0.16, 0.13); tone(t + 0.12, 880, 0.3, 0.13); },
    low: function (t) { tone(t, 1319, 0.08, 0.1, "triangle"); tone(t + 0.14, 1319, 0.08, 0.1, "triangle"); }
  };

  function sound(name, arg) {
    if (snd.off || !snd.ctx || snd.ctx.state !== "running" || !PLAY[name]) { return; }
    call(function () { PLAY[name](snd.ctx.currentTime + 0.01, arg); });
  }

  function paintSnd() {
    if (!ui || !ui.snd) { return; }
    clear(ui.snd);
    ui.snd.appendChild(icon(snd.off ? "mute" : "sound"));
    ui.snd.setAttribute("aria-label", snd.off ? T.sndOff : T.sndOn);
    ui.snd.classList.toggle("is-off", snd.off);
  }

  function toggleSnd() {
    snd.off = !snd.off;
    try { window.localStorage.setItem(SND_KEY, snd.off ? "0" : "1"); } catch (e) {}
    paintSnd();
    if (!snd.off) { sndWake(function () { sound("move"); }); }
  }

  function haptic(kind, style) {
    if (!tg || !tg.HapticFeedback || !ver("6.1")) { return; }
    call(function () {
      if (kind === "impact") { tg.HapticFeedback.impactOccurred(style || "light"); }
      else if (kind === "select") { tg.HapticFeedback.selectionChanged(); }
      else { tg.HapticFeedback.notificationOccurred(style); }
    });
  }

  function sideOf(code) {
    return code === "w" || code === "W" ? "w" : "b";
  }

  function isKing(code) {
    return code === "W" || code === "B";
  }

  function other(side) {
    return side === "w" ? "b" : "w";
  }

  function idx(name) {
    if (typeof name !== "string" || name.length !== 2) { return -1; }
    var f = FILES.indexOf(name.charAt(0));
    var r = parseInt(name.charAt(1), 10);
    if (f < 0 || !(r >= 1 && r <= 8)) { return -1; }
    return (r - 1) * 8 + f;
  }

  function sqName(i) {
    return FILES.charAt(i % 8) + (Math.floor(i / 8) + 1);
  }

  function isDark(i) {
    return ((i % 8) + Math.floor(i / 8)) % 2 === 0;
  }

  function disp(i) {
    var r = Math.floor(i / 8), f = i % 8;
    return orient === "b" ? { row: r, col: 7 - f } : { row: 7 - r, col: f };
  }

  function fromDisp(row, col) {
    return orient === "b" ? row * 8 + (7 - col) : (7 - row) * 8 + col;
  }

  function parseBoard(s) {
    var b = [];
    for (var i = 0; i < 64; i++) {
      var c = s.charAt(i);
      b.push(c === "w" || c === "W" || c === "b" || c === "B" ? c : "");
    }
    return b;
  }

  function parseMove(n) {
    if (typeof n !== "string" || n.length < 5 || n.length > 80) { return null; }
    var cap = n.indexOf(":") >= 0;
    var parts = n.split(cap ? ":" : "-");
    if (parts.length < 2 || (!cap && parts.length !== 2)) { return null; }
    var s = [];
    for (var k = 0; k < parts.length; k++) {
      var i = idx(parts[k]);
      if (i < 0) { return null; }
      s.push(i);
    }
    return { n: n, s: s, cap: cap };
  }

  function between(board, a, b, side) {
    var fa = a % 8, ra = Math.floor(a / 8), fb = b % 8, rb = Math.floor(b / 8);
    var df = fb > fa ? 1 : -1, dr = rb > ra ? 1 : -1;
    if (fa === fb || Math.abs(fb - fa) !== Math.abs(rb - ra)) { return -1; }
    for (var f = fa + df, r = ra + dr; f !== fb; f += df, r += dr) {
      var c = board[r * 8 + f];
      if (c && sideOf(c) !== side) { return r * 8 + f; }
    }
    return -1;
  }

  function capsOf(board, stops) {
    var pc = board[stops[0]];
    var out = [];
    if (!pc) { return out; }
    var side = sideOf(pc);
    for (var k = 1; k < stops.length; k++) {
      var t = between(board, stops[k - 1], stops[k], side);
      if (t >= 0 && out.indexOf(t) < 0) { out.push(t); }
    }
    return out;
  }

  function crowns(code, stops) {
    if (isKing(code)) { return false; }
    var row = sideOf(code) === "w" ? 7 : 0;
    for (var k = 1; k < stops.length; k++) {
      if (Math.floor(stops[k] / 8) === row) { return true; }
    }
    return false;
  }

  function applyMove(board, m) {
    var b = board.slice();
    var pc = b[m.s[0]];
    if (!pc) { return b; }
    var caps = m.cap ? capsOf(board, m.s) : [];
    b[m.s[0]] = "";
    caps.forEach(function (t) { b[t] = ""; });
    b[m.s[m.s.length - 1]] = crowns(pc, m.s) ? pc.toUpperCase() : pc;
    return b;
  }

  function sameBoard(a, b) {
    if (!a || !b) { return false; }
    for (var i = 0; i < 64; i++) { if (a[i] !== b[i]) { return false; } }
    return true;
  }

  function movesOf(s) {
    return s && Array.isArray(s.moves) ? s.moves : [];
  }

  function player(side) {
    var p = st && (side === "w" ? st.white : st.black);
    return p && typeof p === "object" ? p : {};
  }

  function nameOf(side) {
    var n = player(side).name;
    n = typeof n === "string" ? n.replace(/\s+/g, " ").trim() : "";
    return n || (side === "w" ? T.white : T.black);
  }

  function hash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
    return Math.abs(h);
  }

  function safeImg(u) {
    return typeof u === "string" && /^https:\/\/(maknemy\.com|t\.me)\/[^\s"'()<>]+$/i.test(u) ? u : "";
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function fmtClock(ms) {
    ms = Math.max(0, ms);
    if (ms < 10000) {
      var t = Math.floor(ms / 100);
      return "00:0" + Math.floor(t / 10) + "." + (t % 10);
    }
    var s = Math.floor(ms / 1000);
    return pad(Math.floor(s / 60)) + ":" + pad(s % 60);
  }

  function fmtShort(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ":" + pad(s % 60);
  }

  function plural(n, forms) {
    var a = n % 100, b = n % 10;
    if (a > 10 && a < 20) { return forms[2]; }
    if (b === 1) { return forms[0]; }
    if (b > 1 && b < 5) { return forms[1]; }
    return forms[2];
  }

  function now() {
    return Date.now() + offset;
  }

  function clockLeft(side) {
    if (view && view.frozen && view.held) { return view.held[side]; }
    var c = st && st.clock;
    if (!c || typeof c[side] !== "number") { return 0; }
    var v = c[side];
    if (st.status === "on" && c.run === side && !(view && view.frozen)) { v -= now() - st.now; }
    return Math.max(0, v);
  }

  function firstInfo() {
    var f = st && st.first;
    if (!f || st.status !== "on" || (f.side !== "w" && f.side !== "b") || typeof f.until !== "number") { return null; }
    if (view && view.frozen) { return null; }
    return f;
  }

  function scheme() {
    var s = tg && tg.colorScheme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-scheme", s);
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

  function readGame() {
    var key = "";
    try { key = new URLSearchParams(window.location.search).get("tgWebAppStartParam") || ""; } catch (e) { key = ""; }
    if (!key && tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === "string") {
      key = tg.initDataUnsafe.start_param;
    }
    var m = /^dr([1-9][0-9]{0,9})$/.exec(key);
    return m ? parseInt(m[1], 10) : 0;
  }

  function post(body) {
    body.init = tg.initData;
    body.game = gameId;
    var p;
    try {
      p = fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "same-origin",
        cache: "no-store"
      });
    } catch (e) {
      p = Promise.reject(e);
    }
    return p.then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        return { status: r.status, data: j && typeof j === "object" ? j : {} };
      });
    });
  }

  function isState(j) {
    return !!(j && typeof j.board === "string" && /^[.wWbB]{64}$/.test(j.board) && (j.turn === "w" || j.turn === "b"));
  }

  function classify(res) {
    var j = res.data;
    if (res.status === 200 && j.ok !== false && isState(j)) { return { ok: true, state: j }; }
    if (res.status === 403 || j.error === "auth") { return { fatal: "auth" }; }
    if (res.status === 404 || j.error === "none") { return { fatal: "none" }; }
    if (res.status === 429 || j.error === "rate") { return { rate: true, state: isState(j.state) ? j.state : null }; }
    if (res.status === 409 && isState(j.state)) { return { code: j.error, state: j.state }; }
    return { error: true };
  }

  function screen(kind) {
    stopped = true;
    clearTimeout(pollTimer);
    clearInterval(tickTimer);
    flushAnim();
    clear(root);
    root.className = "td is-screen";
    root.setAttribute("aria-busy", "false");
    var box = el("section", "td-screen");
    var art = el("div", "td-screen-art");
    art.appendChild(piece(kind === "none" ? "b" : "W"));
    box.appendChild(art);
    var title = kind === "auth" ? T.authTitle : kind === "none" ? T.noneTitle : T.outTitle;
    var sub = kind === "auth" ? T.authSub : kind === "none" ? T.noneSub : T.outSub;
    box.appendChild(el("h1", "td-screen-title", title));
    box.appendChild(el("p", "td-screen-sub", sub));
    if (inTelegram()) {
      var b = btn("td-btn is-main", T.close);
      b.addEventListener("click", closeApp);
      box.appendChild(b);
    }
    root.appendChild(box);
  }

  function closeApp() {
    if (tg && typeof tg.close === "function") { call(function () { tg.close(); }); }
  }

  function skeleton() {
    clear(root);
    root.className = "td";
    var game = el("div", "td-game is-skel");
    game.setAttribute("aria-hidden", "true");
    var col = el("div", "td-col");
    function bar() {
      var b = el("div", "td-bar");
      b.appendChild(el("span", "td-sk td-sk-ava"));
      var who = el("span", "td-sk-who");
      who.appendChild(el("span", "td-sk td-sk-name"));
      who.appendChild(el("span", "td-sk td-sk-cap"));
      b.appendChild(who);
      b.appendChild(el("span", "td-sk td-sk-clock"));
      return b;
    }
    col.appendChild(bar());
    var bw = el("div", "td-bw");
    bw.appendChild(el("div", "td-board td-sk-board"));
    col.appendChild(bw);
    col.appendChild(bar());
    game.appendChild(col);
    var side = el("div", "td-side");
    side.appendChild(el("span", "td-sk td-sk-line"));
    side.appendChild(el("span", "td-sk td-sk-line is-short"));
    var acts = el("div", "td-actions");
    acts.appendChild(el("span", "td-sk td-sk-btn"));
    acts.appendChild(el("span", "td-sk td-sk-btn"));
    side.appendChild(acts);
    game.appendChild(side);
    root.appendChild(game);
    root.appendChild(el("p", "td-sr", "Загружаем партию"));
  }

  function makeBar() {
    var b = { root: el("div", "td-bar") };
    b.ava = el("span", "td-ava");
    b.letter = el("span", "td-ava-l");
    b.ava.appendChild(b.letter);
    b.pip = el("span", "td-pip");
    b.ava.appendChild(b.pip);
    b.who = el("div", "td-who");
    var line = el("div", "td-nameline");
    b.name = el("span", "td-name");
    b.you = el("span", "td-you", T.you);
    line.appendChild(b.name);
    line.appendChild(b.you);
    b.cnt = el("div", "td-cnt");
    b.cnt.setAttribute("role", "img");
    b.who.appendChild(line);
    b.who.appendChild(b.cnt);
    b.clock = el("div", "td-clock");
    b.clock.setAttribute("role", "timer");
    b.root.appendChild(b.ava);
    b.root.appendChild(b.who);
    b.root.appendChild(b.clock);
    b.side = "";
    b.photo = "";
    return b;
  }

  function buildGame() {
    clear(root);
    root.className = "td";
    root.setAttribute("aria-busy", "false");
    ui = {};
    var game = el("div", "td-game");
    var col = el("div", "td-col");
    ui.top = makeBar();
    ui.bottom = makeBar();
    ui.top.root.className += " is-top";
    ui.bottom.root.className += " is-bottom";
    ui.bw = el("div", "td-bw");
    ui.board = el("div", "td-board");
    ui.board.setAttribute("role", "group");
    ui.board.setAttribute("aria-label", T.board);
    ui.trail = svg("0 0 8 8");
    ui.trail.setAttribute("class", "td-trail");
    ui.trail.setAttribute("preserveAspectRatio", "none");
    ui.trailLine = shape("path", { "class": "td-trail-line", d: "" });
    ui.trailDots = shape("path", { "class": "td-trail-dots", d: "" });
    ui.trail.appendChild(ui.trailLine);
    ui.trail.appendChild(ui.trailDots);
    ui.layer = el("div", "td-pieces is-still");
    ui.layer.setAttribute("aria-hidden", "true");
    ui.bw.appendChild(ui.board);
    ui.bw.appendChild(ui.trail);
    ui.bw.appendChild(ui.layer);
    col.appendChild(ui.top.root);
    col.appendChild(ui.bw);
    col.appendChild(ui.bottom.root);
    game.appendChild(col);

    var side = el("div", "td-side");
    ui.side = side;
    var info = el("div", "td-info");
    ui.info = info;
    ui.dot = el("span", "td-dot");
    ui.dot.setAttribute("aria-hidden", "true");
    var body = el("div", "td-info-body");
    var line = el("p", "td-status");
    ui.status = el("span", "td-status-t");
    ui.status.setAttribute("role", "status");
    ui.status.setAttribute("aria-live", "polite");
    ui.count = el("span", "td-count");
    ui.count.setAttribute("aria-hidden", "true");
    line.appendChild(ui.status);
    line.appendChild(ui.count);
    ui.note = el("p", "td-note");
    body.appendChild(line);
    body.appendChild(ui.note);
    info.appendChild(ui.dot);
    info.appendChild(body);
    ui.undo = btn("td-undo", null);
    ui.undo.appendChild(icon("back"));
    ui.undo.appendChild(el("span", "", T.undo));
    ui.undo.setAttribute("aria-label", T.undoName);
    ui.undo.hidden = true;
    ui.undo.addEventListener("click", function () { deselect(); focusBoard(); });
    info.appendChild(ui.undo);
    ui.snd = btn("td-snd");
    ui.snd.addEventListener("click", toggleSnd);
    info.appendChild(ui.snd);
    paintSnd();
    ui.fuse = el("div", "td-fuse");
    ui.fuse.setAttribute("aria-hidden", "true");
    ui.fuseBar = el("span", "");
    ui.fuse.appendChild(ui.fuseBar);
    side.appendChild(info);
    side.appendChild(ui.fuse);
    ui.moves = el("ol", "td-moves");
    ui.moves.setAttribute("aria-label", T.movesName);
    side.appendChild(ui.moves);
    ui.actions = el("div", "td-actions");
    side.appendChild(ui.actions);
    game.appendChild(side);
    root.appendChild(game);

    ui.net = el("div", "td-net");
    ui.net.setAttribute("role", "status");
    ui.net.appendChild(icon("wifi"));
    ui.net.appendChild(el("span", "", T.net));
    root.appendChild(ui.net);
    ui.toast = el("div", "td-toast");
    ui.toast.setAttribute("role", "alert");
    root.appendChild(ui.toast);

    buildSquares();
    bindBoard();
    raf(function () { raf(function () { if (ui && ui.layer) { ui.layer.classList.remove("is-still"); } }); });
  }

  function buildSquares() {
    clear(ui.board);
    ui.sq = new Array(64);
    for (var row = 0; row < 8; row++) {
      for (var col = 0; col < 8; col++) {
        var i = fromDisp(row, col);
        var b = btn("", null);
        b._base = "td-sq " + (isDark(i) ? "is-d" : "is-l");
        b.className = b._base;
        b.tabIndex = -1;
        b._i = i;
        if (row === 7) { b.appendChild(el("span", "td-co is-f", FILES.charAt(i % 8))); }
        if (col === 0) { b.appendChild(el("span", "td-co is-r", String(Math.floor(i / 8) + 1))); }
        ui.board.appendChild(b);
        ui.sq[i] = b;
      }
    }
    focusIdx = fromDisp(5, 2);
    ui.sq[focusIdx].tabIndex = 0;
  }

  function focusBoard() {
    if (ui && ui.sq && focusIdx >= 0) { call(function () { ui.sq[focusIdx].focus({ preventScroll: true }); }); }
  }

  function setPos(node, i) {
    var d = disp(i);
    node.style.transform = "translate(" + (d.col * 100) + "%," + (d.row * 100) + "%)";
    node._i = i;
  }

  function makePc(code) {
    var n = el("div", "td-pc");
    n.appendChild(piece(code));
    n._code = code;
    n._show = code;
    return n;
  }

  function showCode(n, code, pop) {
    if (n._show === code) { return; }
    clear(n);
    n.appendChild(piece(code));
    n._show = code;
    if (pop && !calm()) {
      n.classList.add("is-crowned");
      setTimeout(function () { n.classList.remove("is-crowned"); }, 700);
    }
  }

  function setCode(n, code, pop) {
    showCode(n, code, pop);
    n._code = code;
  }

  function crownAt(n, i) {
    var c = n._show || n._code;
    if (!c || isKing(c)) { return false; }
    if (Math.floor(i / 8) !== (sideOf(c) === "w" ? 7 : 0)) { return false; }
    showCode(n, c.toUpperCase(), true);
    return true;
  }

  function placePieces(board, animate) {
    var next = {};
    var gone = [];
    var need = [];
    var i;
    for (i = 0; i < 64; i++) {
      var code = board[i], n = pcs[i];
      if (n && n._code === code) { next[i] = n; }
      else {
        if (n) { gone.push(n); }
        if (code) { need.push(i); }
      }
    }
    need.forEach(function (to) {
      var code = board[to], best = -1, bd = 99;
      gone.forEach(function (g, k) {
        if (g._code !== code) { return; }
        var a = disp(g._i), b = disp(to);
        var d = Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
        if (d < bd) { bd = d; best = k; }
      });
      var n;
      if (best >= 0) {
        n = gone[best];
        gone.splice(best, 1);
        if (!animate) { n.classList.add("is-snap"); }
        setPos(n, to);
        if (!animate) { unsnap(n); }
      } else {
        n = makePc(code);
        n.classList.add("is-snap");
        setPos(n, to);
        ui.layer.appendChild(n);
        if (animate && !calm()) { n.classList.add("is-new"); }
        unsnap(n);
      }
      next[to] = n;
    });
    gone.forEach(function (g) {
      if (animate && !calm()) {
        g.classList.add("is-gone");
        setTimeout(function () { drop(g); }, 240);
      } else {
        drop(g);
      }
    });
    pcs = next;
  }

  function unsnap(n) {
    raf(function () { raf(function () { n.classList.remove("is-snap"); n.classList.remove("is-new"); }); });
  }

  function pieceLabel(code) {
    var w = sideOf(code) === "w";
    return (w ? "белая " : "чёрная ") + (isKing(code) ? "дамка" : "шашка");
  }

  function cur() {
    return chain.length ? chain[chain.length - 1] : sel;
  }

  function cands() {
    if (sel < 0 || !view || !view.legal || !view.legal[sel]) { return []; }
    var k = chain.length;
    return view.legal[sel].filter(function (m) {
      if (m.s.length <= k) { return false; }
      for (var j = 0; j < k; j++) { if (m.s[j] !== chain[j]) { return false; } }
      return true;
    });
  }

  function refreshTargets() {
    targets = null;
    finals = null;
    marked = null;
    var c = cands();
    if (!c.length) { return false; }
    var k = chain.length;
    var ends = {};
    targets = {};
    finals = {};
    c.forEach(function (m) {
      targets[m.s[k]] = m.cap ? "jump" : "to";
      var f = m.s[m.s.length - 1];
      ends[f] = (ends[f] || 0) + 1;
    });
    for (var f in ends) {
      if (ends.hasOwnProperty(f) && ends[f] === 1 && !targets[f]) { finals[f] = true; }
    }
    if (chain.length > 1) {
      marked = {};
      capsOf(view.board, chain).forEach(function (t) { marked[t] = true; });
    }
    return true;
  }

  function lastSets() {
    var out = { last: {}, via: {} };
    var m = view && view.last;
    if (!m) { return out; }
    out.last[m.s[0]] = true;
    out.last[m.s[m.s.length - 1]] = true;
    for (var k = 1; k < m.s.length - 1; k++) { if (!out.last[m.s[k]]) { out.via[m.s[k]] = true; } }
    return out;
  }

  function center(i) {
    var d = disp(i);
    return [d.col + 0.5, d.row + 0.5];
  }

  function num(v) {
    return (Math.round(v * 1000) / 1000).toString();
  }

  function trailPath(stops) {
    var line = "", dots = "";
    var r = 0.09;
    for (var k = 0; k < stops.length; k++) {
      var p = center(stops[k]);
      if (k === 0) {
        line = "M" + num(p[0]) + " " + num(p[1]);
      } else {
        var q = center(stops[k - 1]);
        var dx = p[0] - q[0], dy = p[1] - q[1];
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var bend = Math.min(0.62, len * 0.2);
        var cx = (p[0] + q[0]) / 2 - dy / len * bend;
        var cy = (p[1] + q[1]) / 2 + dx / len * bend;
        line += " Q" + num(cx) + " " + num(cy) + " " + num(p[0]) + " " + num(p[1]);
      }
      if (k > 0 && k < stops.length - 1) {
        dots += "M" + num(p[0] - r) + " " + num(p[1]) + "a" + r + " " + r + " 0 1 0 " + (2 * r) + " 0a" + r + " " + r + " 0 1 0 " + (-2 * r) + " 0";
      }
    }
    return { line: line, dots: dots };
  }

  function paintTrail() {
    var stops = null, mode = "";
    if (chain.length > 1) { stops = chain; mode = "is-chain"; }
    else if (!anim && view && view.last && view.last.cap) { stops = view.last.s; mode = "is-last"; }
    var key = stops ? mode + stops.join(",") + orient : "";
    if (ui.trail._key === key) { return; }
    ui.trail._key = key;
    if (!stops) {
      ui.trail.setAttribute("class", "td-trail");
      ui.trailLine.setAttribute("d", "");
      ui.trailDots.setAttribute("d", "");
      return;
    }
    var p = trailPath(stops);
    ui.trailLine.setAttribute("d", p.line);
    ui.trailDots.setAttribute("d", p.dots);
    ui.trail.setAttribute("class", "td-trail is-on " + mode);
  }

  function paint() {
    if (!ui || !view) { return; }
    var ls = lastSets();
    var over = down && down.over != null ? down.over : -1;
    var c = cur();
    for (var i = 0; i < 64; i++) {
      var b = ui.sq[i];
      var code = view.board[i];
      var cls = b._base;
      var lab = sqName(i);
      if (chain.length > 1 && i === c && sel >= 0) { code = (pcs[sel] && pcs[sel]._show) || view.board[sel]; }
      else if (chain.length > 1 && i === sel) { code = ""; }
      if (code) { lab += ", " + pieceLabel(code); }
      if (ls.last[i]) { cls += " is-last"; }
      else if (ls.via[i]) { cls += " is-via"; }
      if (sel >= 0 && i === sel) { cls += " is-sel"; if (chain.length < 2) { lab += T.picked; } }
      if (chain.length > 1 && i === c) { cls += " is-cur"; lab += T.picked; }
      if (targets && targets[i]) {
        cls += targets[i] === "jump" ? " is-jump" : " is-to";
        lab += targets[i] === "jump" ? T.jump : T.to;
      }
      if (marked && marked[i]) { cls += " is-marked"; lab += T.gone; }
      if (must && must[i]) { cls += " is-must"; }
      if (i === over) { cls += " is-over"; }
      if (b.className !== cls) { b.className = cls; }
      if (b._lab !== lab) { b._lab = lab; b.setAttribute("aria-label", lab); }
    }
    for (var k in pcs) {
      if (pcs.hasOwnProperty(k)) {
        var on = !!(marked && marked[k]);
        if (pcs[k]._mk !== on) { pcs[k]._mk = on; pcs[k].classList.toggle("is-marked", on); }
      }
    }
    paintTrail();
    if (ui.undo) {
      var show = chain.length > 1;
      if (ui.undo.hidden === show) { ui.undo.hidden = !show; }
    }
  }

  function fromState(s) {
    var me = s.me === "w" || s.me === "b" ? s.me : null;
    var board = parseBoard(s.board);
    var legal = null, caps = false;
    if (s.status === "on" && me && me === s.turn && Array.isArray(s.legal)) {
      legal = {};
      s.legal.forEach(function (n) {
        var m = parseMove(n);
        if (!m || !board[m.s[0]] || sideOf(board[m.s[0]]) !== me) { return; }
        if (!legal[m.s[0]]) { legal[m.s[0]] = []; }
        legal[m.s[0]].push(m);
        if (m.cap) { caps = true; }
      });
    }
    return {
      board: board,
      turn: s.turn,
      last: parseMove(s.last),
      legal: legal,
      caps: caps,
      frozen: false
    };
  }

  function takenOf(s) {
    var out = [];
    if (s && Array.isArray(s.taken)) {
      s.taken.forEach(function (n) { var i = idx(n); if (i >= 0) { out.push(i); } });
    }
    return out;
  }

  function adopt(s, force) {
    if (!isState(s)) { return; }
    if (!force && st && typeof s.rev === "number" && typeof st.rev === "number" && s.rev < st.rev) { return; }
    var same = !force && st && s.rev === st.rev && view && !view.frozen;
    offset = (typeof s.now === "number" ? s.now : Date.now()) - Date.now();
    var prev = st;
    st = s;
    if (!orient) {
      orient = s.me === "b" ? "b" : "w";
      buildGame();
    }
    if (same) { tick(); return; }
    flushAnim();
    zeroAsked = false;
    var oppMoved = !!(prev && movesOf(s).length > movesOf(prev).length && s.me && s.turn === s.me);
    var n = movesOf(s).length;
    var loud = !!prev && sounded >= 0 && n > sounded;
    sounded = n;
    if (prev && s.status === "on" && s.me && s.draw && s.draw !== prev.draw && s.draw !== s.me) { sound("offer"); }
    var shown = view ? view.board : null;
    var nv = fromState(s);
    var lm = nv.last;
    view = nv;
    if (sel >= 0 && !refreshTargets()) {
      cancelDrag();
      unwind();
      resetSel();
    }
    if (shown && sameBoard(shown, nv.board)) {
      placePieces(nv.board, false);
    } else if (shown && prev && lm && n === movesOf(prev).length + 1 && sameBoard(applyMove(shown, lm), nv.board)) {
      var tk = takenOf(s);
      playPath(lm.s[0], lm.s.slice(1), lm.cap ? (tk.length ? tk : capsOf(shown, lm.s)) : [], nv.board[lm.s[lm.s.length - 1]], loud, false);
    } else {
      placePieces(nv.board, !!prev);
      if (loud) { sound(lm && lm.cap ? "capture" : "moveOpp"); }
    }
    paint();
    renderBars();
    renderStatus();
    renderMoves();
    renderActions();
    tick();
    if (oppMoved) { haptic("impact", "medium"); }
    if (s.status === "done") { finish(); }
    else if (!tickTimer) { tickTimer = setInterval(tick, 100); }
    live = true;
  }

  function revert() {
    if (!st) { return; }
    flushAnim();
    unwind();
    view = fromState(st);
    sounded = movesOf(st).length;
    resetSel();
    placePieces(view.board, true);
    paint();
    renderBars();
    renderStatus();
    renderMoves();
    renderActions();
    tick();
  }

  function playPath(from, stops, caps, code, loud, skipFirst) {
    flushAnim();
    var node = pcs[from];
    if (!node || !stops.length) {
      placePieces(view.board, true);
      return;
    }
    delete pcs[from];
    var gone = [];
    caps.forEach(function (t) {
      var g = pcs[t];
      if (g && g !== node) {
        gone.push(g);
        delete pcs[t];
        g.classList.add("is-marked");
      }
    });
    var dest = stops[stops.length - 1];
    if (pcs[dest] && pcs[dest] !== node) { gone.push(pcs[dest]); }
    pcs[dest] = node;
    node._mk = false;
    node.classList.remove("is-marked");
    var a = { node: node, gone: gone, stops: stops, dest: dest, k: 0, timer: 0, code: code, loud: loud, cap: caps.length > 0 };
    anim = a;
    if (calm()) {
      a.k = stops.length;
      if (loud) { landSound(a, !!code && isKing(code) && !isKing(node._show || "")); }
      endAnim(a, true);
      return;
    }
    node.classList.add("is-lift");
    if (skipFirst) {
      a.k = 1;
      setPos(node, stops[0]);
      var up = crownAt(node, stops[0]);
      if (loud) { landSound(a, up); }
      a.timer = setTimeout(function () { hop(a); }, 40);
      return;
    }
    hop(a);
  }

  function hop(a) {
    if (anim !== a) { return; }
    if (a.k >= a.stops.length) { endAnim(a, false); return; }
    var to = a.stops[a.k];
    a.k++;
    jumpFx(a.node);
    setPos(a.node, to);
    a.timer = setTimeout(function () {
      if (anim !== a) { return; }
      var up = crownAt(a.node, to);
      if (a.loud) { landSound(a, up); }
      hop(a);
    }, HOP);
  }

  function jumpFx(n) {
    n.classList.remove("is-hop");
    void n.offsetWidth;
    n.classList.add("is-hop");
  }

  function landSound(a, up) {
    if (up) { sound("promote"); return; }
    if (a.cap) { sound("capture", a.k - 1); return; }
    sound(a.node._code && st && st.me && sideOf(a.node._code) === st.me ? "move" : "moveOpp");
  }

  function endAnim(a, instant) {
    clearTimeout(a.timer);
    if (anim === a) { anim = null; }
    var n = a.node;
    n.classList.remove("is-lift");
    if (instant) {
      n.classList.remove("is-hop");
      n.classList.add("is-snap");
      setPos(n, a.dest);
      unsnap(n);
    } else {
      n._i = a.dest;
    }
    if (a.code && (n._code !== a.code || n._show !== a.code)) {
      setCode(n, a.code, isKing(a.code) && !isKing(n._show || "") && !instant);
    }
    a.gone.forEach(function (g) {
      if (instant || calm()) { drop(g); return; }
      g.classList.add("is-gone");
      setTimeout(function () { drop(g); }, 260);
    });
    if (view && ui) {
      placePieces(view.board, false);
      paint();
    }
  }

  function flushAnim() {
    if (anim) { endAnim(anim, true); }
  }

  function countSide(board, side) {
    var n = 0, k = 0;
    board.forEach(function (c) {
      if (c && sideOf(c) === side) { n++; if (isKing(c)) { k++; } }
    });
    return { n: n, k: k };
  }

  function renderBars() {
    var topSide = orient === "w" ? "b" : "w";
    fillBar(ui.top, topSide);
    fillBar(ui.bottom, orient);
  }

  function fillBar(bar, side) {
    var nm = nameOf(side);
    bar.side = side;
    if (bar.name.textContent !== nm) { bar.name.textContent = nm; }
    bar.you.hidden = st.me !== side;
    bar.pip.className = "td-pip is-" + side;
    if (!bar.photo) {
      var letter = nm.charAt(0).toUpperCase();
      if (bar.letter.textContent !== letter) { bar.letter.textContent = letter; }
      bar.ava.style.backgroundColor = AVA[hash(nm) % AVA.length];
    }
    var mine = countSide(view.board, side);
    var theirs = countSide(view.board, other(side));
    var plus = mine.n - theirs.n;
    var key = side + mine.n + "|" + mine.k + "|" + plus;
    if (bar.cntKey !== key) {
      bar.cntKey = key;
      clear(bar.cnt);
      var men = el("span", "td-cnt-i");
      var disc = el("span", "td-cnt-pc");
      disc.appendChild(piece(side));
      men.appendChild(disc);
      men.appendChild(el("span", "td-cnt-n", String(mine.n)));
      bar.cnt.appendChild(men);
      if (mine.k > 0) {
        var kings = el("span", "td-cnt-i is-k");
        kings.appendChild(crownGlyph());
        kings.appendChild(el("span", "td-cnt-n", String(mine.k)));
        bar.cnt.appendChild(kings);
      }
      if (plus > 0) { bar.cnt.appendChild(el("span", "td-plus", "+" + plus)); }
      var lbl = "На доске " + mine.n + " " + plural(mine.n, ["шашка", "шашки", "шашек"]);
      if (mine.k > 0) { lbl += ", из них " + mine.k + " " + plural(mine.k, ["дамка", "дамки", "дамок"]); }
      if (plus > 0) { lbl += ", на " + plus + " больше, чем у соперника"; }
      bar.cnt.setAttribute("aria-label", lbl);
    }
    var on = st.status === "on";
    bar.root.classList.toggle("is-turn", on && view.turn === side);
    bar.root.classList.toggle("is-win", st.status === "done" && st.winner === side);
  }

  function setClock(bar, ms) {
    var s = fmtClock(ms);
    var node = bar.clock;
    if (node._s === s) { return; }
    if (!node._s || node._s.length !== s.length) {
      clear(node);
      node._d = [];
      for (var k = 0; k < s.length; k++) {
        var c = s.charAt(k);
        var d = el("span", /[0-9]/.test(c) ? "td-dg" : "td-sep");
        node.appendChild(d);
        node._d.push(d);
      }
    }
    for (var j = 0; j < s.length; j++) {
      if (node._d[j].textContent !== s.charAt(j)) { node._d[j].textContent = s.charAt(j); }
    }
    node._s = s;
    var sec = Math.ceil(ms / 1000);
    var lab = nameOf(bar.side) + ": " + Math.floor(sec / 60) + " мин " + (sec % 60) + " с";
    if (node._lab !== lab && (sec % 10 === 0 || !node._lab)) { node._lab = lab; node.setAttribute("aria-label", lab); }
  }

  function tick() {
    if (!st || !ui) { return; }
    var on = st.status === "on";
    [ui.top, ui.bottom].forEach(function (bar) {
      var side = bar.side;
      if (!side) { return; }
      var left = clockLeft(side);
      setClock(bar, left);
      var base = st.clock && st.clock.base ? st.clock.base : 0;
      var low = on && base > 30000 && left < 30000;
      bar.root.classList.toggle("is-low", low);
      bar.root.classList.toggle("is-crit", low && left < 10000 && view.turn === side);
      if (low && left < 10000 && left > 0 && side === st.me && st.clock && st.clock.run === side && !lowSaid) {
        lowSaid = true;
        sound("low");
      }
      if (on && left <= 0 && st.clock && st.clock.run === side && !zeroAsked) {
        zeroAsked = true;
        schedule(250);
      }
    });
    var f = firstInfo();
    if (f) {
      var rest = f.until - now();
      var key = f.side + f.until;
      if (typeof f.ms === "number" && f.ms > 0) { firstSpan[key] = f.ms; }
      else if (!firstSpan[key] || rest > firstSpan[key]) { firstSpan[key] = Math.max(rest, 1); }
      var txt = (st.me === f.side ? T.left : T.dot) + fmtShort(rest);
      if (ui.count.textContent !== txt) { ui.count.textContent = txt; }
      ui.fuse.classList.add("is-on");
      ui.fuse.classList.toggle("is-low", rest < 15000);
      ui.fuseBar.style.transform = "scaleX(" + Math.max(0, Math.min(1, rest / firstSpan[key])).toFixed(4) + ")";
      if (rest <= 0 && !zeroAsked) {
        zeroAsked = true;
        schedule(400);
      }
    } else {
      if (ui.count.textContent) { ui.count.textContent = ""; }
      ui.fuse.classList.remove("is-on");
    }
  }

  function outcome() {
    var s = st, me = s.me === "w" || s.me === "b" ? s.me : null;
    var win = s.winner === "w" || s.winner === "b" ? s.winner : null;
    var o = { kind: "draw", title: "Ничья", sub: "", name: "", win: win };
    if (s.result === "abort" || s.reason === "abort") {
      o.kind = "abort";
      o.title = "Партия отменена";
      o.sub = "Первые ходы не сделаны";
      return o;
    }
    if (win) {
      var lose = other(win);
      var loseName = lose === "w" ? "белых" : "чёрных";
      var mine = me === win;
      if (me) {
        o.kind = mine ? "win" : "loss";
        o.title = mine ? "Вы победили!" : "Вы проиграли";
      } else {
        o.kind = "side";
        o.title = win === "w" ? "Победили белые" : "Победили чёрные";
        o.name = nameOf(win);
      }
      if (s.reason === "wipe") {
        o.sub = me ? (mine ? "У соперника не осталось шашек" : "У вас не осталось шашек") : "У " + loseName + " не осталось шашек";
      } else if (s.reason === "blocked") {
        o.sub = me ? (mine ? "Шашки соперника заперты — ходить некуда" : "Ваши шашки заперты — ходить некуда") : "Шашки " + loseName + " заперты — ходить некуда";
      } else if (s.reason === "resign") {
        o.sub = me ? (mine ? "Соперник сдался" : "Вы сдались") : (lose === "w" ? "Белые сдались" : "Чёрные сдались");
      } else if (s.reason === "time") {
        o.sub = me ? (mine ? "У соперника вышло время" : "Ваше время вышло") : "У " + loseName + " вышло время";
      } else {
        o.sub = "Партия окончена";
      }
      return o;
    }
    o.sub = WHY[s.reason] || "Партия окончена";
    return o;
  }

  function renderStatus() {
    var s = st, v = view;
    var me = s.me === "w" || s.me === "b" ? s.me : null;
    var text = "", note = "", mode = "", noteMode = "";
    var turn = v.turn;
    if (s.status === "done") {
      var o = outcome();
      text = o.title;
      note = o.name ? o.name + " — " + o.sub.charAt(0).toLowerCase() + o.sub.slice(1) : o.sub;
      mode = o.kind === "win" ? "is-win" : o.kind === "loss" ? "is-loss" : "is-done";
      turn = "";
    } else {
      var f = firstInfo();
      if (f) {
        text = me === f.side ? T.firstMe : me ? T.firstOpp : (f.side === "w" ? T.firstW : T.firstB);
        mode = me === f.side ? "is-mine" : "";
      } else if (me) {
        text = turn === me ? T.myTurn : T.oppTurn;
        mode = turn === me ? "is-mine" : "";
      } else {
        text = turn === "w" ? T.wTurn : T.bTurn;
      }
      if (!me) {
        note = T.watch;
        noteMode = "is-watch";
      } else if (turn === me && v.legal && !v.frozen) {
        if (chain.length > 1) { note = T.chain; noteMode = "is-must"; }
        else if (v.caps) { note = T.must; noteMode = "is-must"; }
      }
    }
    if (ui.status.textContent !== text) { ui.status.textContent = text; }
    var nkey = noteMode + "|" + note;
    if (ui.note._key !== nkey) {
      ui.note._key = nkey;
      clear(ui.note);
      if (noteMode === "is-watch") { ui.note.appendChild(icon("eye")); }
      if (noteMode === "is-must") { ui.note.appendChild(icon("jump")); }
      if (note) { ui.note.appendChild(el("span", "", note)); }
      ui.note.className = "td-note" + (noteMode ? " " + noteMode : "");
      ui.note.hidden = !note;
    }
    ui.dot.className = "td-dot" + (turn ? " is-" + turn : "");
    ui.dot.hidden = !turn;
    ui.info.className = "td-info " + mode;
  }

  function renderMoves() {
    var list = movesOf(st).slice();
    var pend = !!(view && view.frozen && view.last && st.status === "on");
    if (pend) { list.push(view.last.n); }
    var key = list.length + "|" + list[list.length - 1] + "|" + st.status + "|" + pend;
    if (key === movesKey) { return; }
    movesKey = key;
    clear(ui.moves);
    if (!list.length) {
      ui.moves.appendChild(el("li", "td-moves-empty", st.status === "done" ? T.noneMoved : T.noMoves));
      return;
    }
    for (var k = 0; k < list.length; k += 2) {
      var li = el("li", "td-mvrow");
      li.appendChild(el("span", "td-mvno", (k / 2 + 1) + "."));
      for (var j = k; j < k + 2 && j < list.length; j++) {
        var mv = el("span", "td-mv");
        mv.appendChild(el("span", "td-sr", j % 2 ? "чёрные: " : "белые: "));
        mv.appendChild(document.createTextNode(String(list[j])));
        if (j === list.length - 1) { mv.className += pend ? " is-last is-pending" : " is-last"; }
        li.appendChild(mv);
      }
      ui.moves.appendChild(li);
    }
    raf(function () {
      ui.moves.scrollLeft = ui.moves.scrollWidth;
      ui.moves.scrollTop = ui.moves.scrollHeight;
    });
  }

  function renderActions() {
    var me = st.me === "w" || st.me === "b" ? st.me : null;
    var key = st.status + "|" + me + "|" + st.draw + "|" + busyAct;
    if (key === actKey) { return; }
    actKey = key;
    clear(ui.actions);
    ui.actions.className = "td-actions";
    ui.side.classList.remove("is-offer");
    if (st.status === "done") {
      var r = btn("td-btn", T.result);
      r.addEventListener("click", function () { showEnd(false); });
      var c = btn("td-btn is-main", T.close);
      c.addEventListener("click", closeApp);
      ui.actions.appendChild(r);
      ui.actions.appendChild(c);
      return;
    }
    if (!me) {
      ui.actions.className = "td-actions is-empty";
      return;
    }
    if (st.draw === other(me)) {
      ui.actions.className = "td-actions is-offer";
      ui.side.classList.add("is-offer");
      var card = el("div", "td-offer");
      var mark = el("span", "td-offer-mark", "½");
      mark.setAttribute("aria-hidden", "true");
      var txt = el("p", "td-offer-t", T.offer);
      var row = el("div", "td-offer-btns");
      var no = btn("td-btn", T.decline);
      var yes = btn("td-btn is-main", T.accept);
      if (busyAct) { no.disabled = true; yes.disabled = true; }
      if (busyAct === "draw_no") { no.classList.add("is-busy"); }
      if (busyAct === "draw_yes") { yes.classList.add("is-busy"); }
      no.addEventListener("click", function () { act("draw_no"); });
      yes.addEventListener("click", function () { act("draw_yes"); });
      row.appendChild(no);
      row.appendChild(yes);
      var head = el("div", "td-offer-head");
      head.appendChild(mark);
      head.appendChild(txt);
      card.appendChild(head);
      card.appendChild(row);
      ui.actions.appendChild(card);
      return;
    }
    var mine = st.draw === me;
    var d = btn("td-btn td-draw", null);
    var dm = el("span", "td-half", "½");
    dm.setAttribute("aria-hidden", "true");
    d.appendChild(dm);
    d.appendChild(el("span", "", mine ? T.drawSent : T.draw));
    if (mine) { d.disabled = true; d.classList.add("is-sent"); }
    if (busyAct === "draw") { d.disabled = true; d.classList.add("is-busy"); }
    d.addEventListener("click", function () { act("draw"); });
    var g = btn("td-btn is-danger td-resign", null);
    g.appendChild(icon("flag"));
    g.appendChild(el("span", "", T.resign));
    if (busyAct === "resign") { g.disabled = true; g.classList.add("is-busy"); }
    g.addEventListener("click", askResign);
    ui.actions.appendChild(d);
    ui.actions.appendChild(g);
  }

  function askResign() {
    if (tg && typeof tg.showConfirm === "function" && ver("6.2") && inTelegram()) {
      call(function () {
        tg.showConfirm(T.resignAsk, function (ok) { if (ok) { act("resign"); } });
      });
      return;
    }
    dialog(T.resignAsk, T.resign, function () { act("resign"); });
  }

  function dialog(text, yesText, onYes) {
    var back = el("div", "td-dlg");
    var card = el("div", "td-dlg-card");
    card.setAttribute("role", "alertdialog");
    card.setAttribute("aria-modal", "true");
    var p = el("p", "td-dlg-t", text);
    p.id = "td-dlg-t";
    card.setAttribute("aria-labelledby", "td-dlg-t");
    var row = el("div", "td-dlg-btns");
    var no = btn("td-btn", T.cancel);
    var yes = btn("td-btn is-danger-main", yesText);
    var prev = document.activeElement;
    function close() {
      drop(back);
      document.removeEventListener("keydown", onKey);
      if (prev && prev.focus) { call(function () { prev.focus(); }); }
    }
    function onKey(e) { if (e.key === "Escape") { close(); } }
    no.addEventListener("click", close);
    yes.addEventListener("click", function () { close(); onYes(); });
    back.addEventListener("click", function (e) { if (e.target === back) { close(); } });
    document.addEventListener("keydown", onKey);
    row.appendChild(no);
    row.appendChild(yes);
    card.appendChild(p);
    card.appendChild(row);
    back.appendChild(card);
    root.appendChild(back);
    no.focus();
  }

  function act(name) {
    if (busyAct || !st || st.status !== "on") { return; }
    busyAct = name;
    renderActions();
    pending = true;
    moveSeq = ++seq;
    post({ act: name }).then(function (res) {
      pending = false;
      busyAct = "";
      var h = classify(res);
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        adopt(h.state, true);
      } else if (h.state) {
        adopt(h.state, true);
        toast(errText(h.code));
        haptic("note", "error"); sound("illegal");
      } else {
        toast(h.rate ? T.rate : T.fail);
      }
      actKey = "";
      renderActions();
      if (st.status === "on") { schedule(POLL); }
    }, function () {
      pending = false;
      busyAct = "";
      actKey = "";
      renderActions();
      toast(T.fail);
      schedule(POLL);
    });
  }

  function errText(code) {
    if (code === "illegal") { return T.illegal; }
    if (code === "turn") { return T.turn; }
    if (code === "over") { return T.over; }
    return T.fail;
  }

  function toast(text) {
    if (!ui) { return; }
    ui.toast.textContent = text;
    ui.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { ui.toast.classList.remove("is-on"); }, 2600);
  }

  function net(on) {
    if (ui && ui.net) { ui.net.classList.toggle("is-on", !!on); }
  }

  function finish() {
    stopped = true;
    clearTimeout(pollTimer);
    clearInterval(tickTimer);
    tickTimer = 0;
    cancelDrag();
    unwind();
    resetSel();
    paint();
    renderStatus();
    tick();
    if (!endShown) {
      endShown = true;
      var o = outcome();
      var go = function () {
        if (!st || st.status !== "done") { return; }
        showEnd(true);
        if (o.kind === "win") { haptic("note", "success"); }
        else if (o.kind === "loss") { haptic("note", "warning"); }
        if (live && o.kind !== "abort") { sound(o.kind === "win" || o.kind === "side" ? "win" : (o.kind === "loss" ? "loss" : "draw")); }
      };
      if (anim && !calm()) { setTimeout(go, anim.stops.length * HOP + 260); }
      else { go(); }
    }
  }

  function showEnd(fresh) {
    if (!ui || !st || st.status !== "done") { return; }
    hideEnd();
    var o = outcome();
    var box = el("div", "td-end is-" + o.kind + (fresh ? " is-fresh" : ""));
    var card = el("div", "td-card");
    card.tabIndex = -1;
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-labelledby", "td-card-t");
    var pics = el("div", "td-card-pics");
    if (o.kind === "win" || o.kind === "loss" || o.kind === "side") {
      var k = el("span", "td-card-k");
      k.appendChild(piece(o.win === "w" ? "W" : "B"));
      pics.appendChild(k);
    } else {
      var kw = el("span", "td-card-k is-pair");
      kw.appendChild(piece("w"));
      var kb = el("span", "td-card-k is-pair");
      kb.appendChild(piece("b"));
      pics.appendChild(kw);
      pics.appendChild(kb);
    }
    card.appendChild(pics);
    var h = el("h2", "td-card-t", o.title);
    h.id = "td-card-t";
    card.appendChild(h);
    if (o.name) { card.appendChild(el("p", "td-card-name", o.name)); }
    if (o.sub) { card.appendChild(el("p", "td-card-sub", o.sub)); }
    var row = el("div", "td-card-btns");
    var look = btn("td-btn is-ghost", T.look);
    look.addEventListener("click", function () {
      hideEnd();
      var r = ui.actions.querySelector("button");
      if (r) { r.focus(); }
    });
    var cl = btn("td-btn is-main", T.close);
    cl.addEventListener("click", closeApp);
    row.appendChild(look);
    row.appendChild(cl);
    card.appendChild(row);
    box.appendChild(card);
    ui.bw.appendChild(box);
    ui.end = box;
    if (fresh && o.kind === "win") { confetti(box); }
    call(function () { card.focus({ preventScroll: true }); });
  }

  function hideEnd() {
    if (ui && ui.end) { drop(ui.end); ui.end = null; }
  }

  function confetti(host) {
    if (calm()) { return; }
    var box = el("div", "td-confetti");
    box.setAttribute("aria-hidden", "true");
    var cols = ["#ffe27a", "#ffc142", "#ff8c12", "#ffffff", "#81b64c", "#ffd75e"];
    for (var k = 0; k < 44; k++) {
      var p = el("i", k % 4 === 0 ? "is-dot" : k % 7 === 0 ? "is-long" : "");
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      var sp = 90 + Math.random() * 150;
      var x = Math.cos(a) * sp, y = Math.sin(a) * sp;
      p.style.setProperty("--x", Math.round(x) + "px");
      p.style.setProperty("--y", Math.round(y) + "px");
      p.style.setProperty("--x2", Math.round(x * 1.25) + "px");
      p.style.setProperty("--y2", Math.round(y + 170 + Math.random() * 120) + "px");
      p.style.setProperty("--r", Math.round((Math.random() - 0.5) * 1440) + "deg");
      p.style.setProperty("--d", Math.round(120 + Math.random() * 160) + "ms");
      p.style.backgroundColor = cols[k % cols.length];
      box.appendChild(p);
    }
    host.appendChild(box);
    setTimeout(function () { drop(box); }, 2600);
  }

  function canMove() {
    return !!(view && view.legal && !pending && st && st.status === "on" && !anim);
  }

  function movable(i) {
    return canMove() && !!view.legal[i];
  }

  function isTarget(i) {
    return !!((targets && targets[i]) || (finals && finals[i]));
  }

  function resetSel() {
    sel = -1;
    chain = [];
    targets = null;
    finals = null;
    marked = null;
  }

  function select(i) {
    if (chain.length > 1) { unwind(); }
    sel = i;
    chain = [i];
    refreshTargets();
    paint();
    renderStatus();
    haptic("select");
  }

  function unwind() {
    var n = sel >= 0 ? pcs[sel] : null;
    if (chain.length > 1 && n) {
      setPos(n, sel);
      if (n._show !== n._code) { showCode(n, n._code, false); }
    }
  }

  function deselect() {
    unwind();
    resetSel();
    paint();
    if (st && view) { renderStatus(); }
  }

  function mustHint() {
    if (!view || !view.legal) { return; }
    var m = {};
    for (var f in view.legal) { if (view.legal.hasOwnProperty(f)) { m[f] = true; } }
    must = m;
    if (sel >= 0) { unwind(); resetSel(); }
    paint();
    toast(T.must);
    haptic("note", "warning");
    clearTimeout(mustTimer);
    mustTimer = setTimeout(function () { must = null; paint(); }, 2000);
  }

  function ownStuck(i) {
    var c = view && view.board[i];
    return !!(c && st && st.me && sideOf(c) === st.me && canMove() && !view.legal[i]);
  }

  function sqAt(x, y) {
    var r = ui.board.getBoundingClientRect();
    if (!r.width) { return -1; }
    var col = Math.floor((x - r.left) / r.width * 8);
    var row = Math.floor((y - r.top) / r.height * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) { return -1; }
    return fromDisp(row, col);
  }

  function bindBoard() {
    var b = ui.board;
    b.addEventListener("pointerdown", onDown);
    b.addEventListener("pointermove", onMove);
    b.addEventListener("pointerup", onUp);
    b.addEventListener("pointercancel", function () { cancelDrag(); });
    b.addEventListener("lostpointercapture", function () {
      if (!down) { return; }
      if (down.moved) { cancelDrag(); } else { down = null; }
    });
    b.addEventListener("click", onClick);
    b.addEventListener("keydown", onKey);
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    b.addEventListener("focusin", function (e) {
      var t = e.target;
      if (t && t._i != null && t._i !== focusIdx) {
        if (focusIdx >= 0) { ui.sq[focusIdx].tabIndex = -1; }
        focusIdx = t._i;
        t.tabIndex = 0;
      }
    });
  }

  function onDown(e) {
    if (e.pointerType === "mouse" && e.button !== 0) { return; }
    if (!view) { return; }
    if (down) {
      if (down.moved) { return; }
      down = null;
    }
    var i = sqAt(e.clientX, e.clientY);
    if (i < 0) { return; }
    if (sel >= 0 && isTarget(i) && canMove()) {
      down = { i: i, mode: "to", id: e.pointerId, x: e.clientX, y: e.clientY };
      call(function () { ui.board.setPointerCapture(e.pointerId); });
      return;
    }
    var grab = sel >= 0 && i === cur() && canMove();
    if (grab || movable(i)) {
      var was = grab;
      if (!was) { select(i); }
      down = { i: cur(), mode: "pc", was: was, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, over: null };
      call(function () { ui.board.setPointerCapture(e.pointerId); });
      if (e.pointerType !== "mouse") { e.preventDefault(); }
      return;
    }
    tapOther(i);
  }

  function tapOther(i) {
    if (view && view.caps && ownStuck(i)) { mustHint(); return; }
    if (ownStuck(i)) { toast(T.stuck); haptic("note", "error"); }
    if (sel >= 0) { deselect(); }
  }

  function onMove(e) {
    if (!down || down.mode !== "pc" || e.pointerId !== down.id) { return; }
    var dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && dx * dx + dy * dy < 36) { return; }
    var n = pcs[sel];
    if (!n) { return; }
    if (!down.moved) {
      down.moved = true;
      n.classList.add("is-drag");
    }
    var r = ui.board.getBoundingClientRect();
    var size = r.width / 8;
    var lift = e.pointerType === "touch" ? size * 0.4 : 0;
    var px = e.clientX - r.left - size / 2;
    var py = e.clientY - r.top - size / 2 - lift;
    n.style.transform = "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px)";
    var over = sqAt(e.clientX, e.clientY - lift);
    over = isTarget(over) ? over : null;
    if (over !== down.over) {
      down.over = over;
      if (over != null) { haptic("select"); }
      paint();
    }
  }

  function onUp(e) {
    if (!down || e.pointerId !== down.id) { return; }
    var d = down;
    var i;
    if (d.mode === "to") {
      down = null;
      i = sqAt(e.clientX, e.clientY);
      if (i === d.i && sel >= 0) { pick(i, false); }
      return;
    }
    if (d.moved) {
      var r = ui.board.getBoundingClientRect();
      var lift = e.pointerType === "touch" ? r.width / 8 * 0.4 : 0;
      i = sqAt(e.clientX, e.clientY - lift);
      endDrag(i);
      return;
    }
    down = null;
    i = sqAt(e.clientX, e.clientY);
    if (d.was && i === d.i) { deselect(); }
  }

  function endDrag(i) {
    var d = down;
    down = null;
    var n = d ? pcs[sel] : null;
    if (!n) { paint(); return; }
    n.classList.remove("is-drag");
    if (i >= 0 && i !== d.i && isTarget(i) && pick(i, true)) {
      paint();
      return;
    }
    setPos(n, cur());
    n._i = sel;
    paint();
  }

  function cancelDrag() {
    if (!down) { return; }
    var d = down;
    down = null;
    var n = sel >= 0 ? pcs[sel] : null;
    if (n && d.mode === "pc") {
      n.classList.remove("is-drag");
      setPos(n, cur());
      n._i = sel;
    }
    paint();
  }

  function onClick(e) {
    if (e.detail !== 0) { return; }
    var t = e.target && e.target.closest ? e.target.closest(".td-sq") : null;
    if (!t || t._i == null) { return; }
    var i = t._i;
    if (sel >= 0 && isTarget(i) && canMove()) { pick(i, false); return; }
    if (sel >= 0 && i === cur()) { deselect(); return; }
    if (movable(i)) { select(i); return; }
    tapOther(i);
  }

  function onKey(e) {
    var t = e.target;
    if (!t || t._i == null) { return; }
    var d = disp(t._i);
    var row = d.row, col = d.col;
    if (e.key === "ArrowUp") { row--; }
    else if (e.key === "ArrowDown") { row++; }
    else if (e.key === "ArrowLeft") { col--; }
    else if (e.key === "ArrowRight") { col++; }
    else if (e.key === "Escape") { if (sel >= 0) { deselect(); } return; }
    else { return; }
    e.preventDefault();
    if (row < 0 || row > 7 || col < 0 || col > 7) { return; }
    ui.sq[fromDisp(row, col)].focus();
  }

  function pick(i, dropped) {
    if (!canMove() || sel < 0) { return false; }
    var c = cands();
    var k = chain.length;
    var nx = c.filter(function (m) { return m.s[k] === i; });
    if (nx.length === 1) { commit(nx[0], dropped ? "next" : ""); return true; }
    if (nx.length > 1) { step(i, dropped); return true; }
    var fin = c.filter(function (m) { return m.s[m.s.length - 1] === i; });
    if (fin.length === 1) { commit(fin[0], dropped ? "end" : ""); return true; }
    return false;
  }

  function step(i, dropped) {
    var n = pcs[sel];
    chain.push(i);
    if (n) {
      if (!dropped && !calm()) { jumpFx(n); }
      setPos(n, i);
      n._i = sel;
    }
    var up = !!n && crownAt(n, i);
    refreshTargets();
    paint();
    renderStatus();
    if (up) { sound("promote"); } else { sound("capture", chain.length - 2); }
    haptic("impact", "light");
  }

  function commit(m, how) {
    if (!view || pending) { return; }
    var from = m.s[0];
    var pc = view.board[from];
    if (!pc) { return; }
    pending = true;
    moveSeq = ++seq;
    var mover = sideOf(pc);
    var held = { w: clockLeft("w"), b: clockLeft("b") };
    var at = sel === from && chain.length ? chain.length - 1 : 0;
    var before = view.board;
    var after = applyMove(before, m);
    var caps = m.cap ? capsOf(before, m.s) : [];
    sounded = movesOf(st).length + 1;
    view = {
      board: after,
      turn: other(mover),
      last: m,
      legal: null,
      caps: false,
      frozen: true,
      held: held
    };
    var stops = how === "end" ? [m.s[m.s.length - 1]] : m.s.slice(at + 1);
    resetSel();
    playPath(from, stops, caps, after[m.s[m.s.length - 1]], true, how === "next" || how === "end");
    paint();
    renderBars();
    renderStatus();
    renderMoves();
    tick();
    haptic("impact", "light");
    clearTimeout(pollTimer);
    post({ move: m.n }).then(function (res) {
      pending = false;
      var h = classify(res);
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state, true);
      } else if (h.state) {
        adopt(h.state, true);
        toast(h.rate ? T.rate : errText(h.code));
        haptic("note", "error"); sound("illegal");
      } else {
        revert();
        toast(h.rate ? T.rate : T.fail);
        haptic("note", "error"); sound("illegal");
      }
      if (st && st.status === "on") { schedule(POLL); }
    }, function () {
      pending = false;
      revert();
      toast(T.noSend);
      haptic("note", "error"); sound("illegal");
      schedule(1000);
    });
  }

  function schedule(ms) {
    clearTimeout(pollTimer);
    pollTimer = 0;
    if (stopped) { return; }
    pollTimer = setTimeout(poll, ms);
  }

  function backoff() {
    return Math.min(15000, 1000 * Math.pow(2, Math.min(fails, 4)));
  }

  function poll() {
    pollTimer = 0;
    if (stopped) { return; }
    if (document.visibilityState === "hidden") { return; }
    if (pending || inflight) { schedule(POLL); return; }
    inflight = true;
    var my = ++seq;
    post({}).then(function (res) {
      inflight = false;
      if (stopped) { return; }
      if (pending || my < moveSeq) { schedule(POLL); return; }
      var h = classify(res);
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state, false);
        if (!photosAsked) { loadPhotos(); }
        if (st.status === "on") { schedule(POLL); }
        return;
      }
      if (h.rate) { schedule(6000); return; }
      fails++;
      net(fails > 1 && !!ui);
      schedule(backoff());
    }, function () {
      inflight = false;
      if (stopped) { return; }
      fails++;
      net(fails > 1 && !!ui);
      if (!ui && fails > 1) { skelNet(); }
      schedule(backoff());
    });
  }

  function skelNet() {
    if (root.querySelector(".td-net")) { return; }
    var n = el("div", "td-net is-on");
    n.setAttribute("role", "status");
    n.appendChild(icon("wifi"));
    n.appendChild(el("span", "", T.net));
    root.appendChild(n);
  }

  function loadPhotos() {
    photosAsked = true;
    post({ photos: true }).then(function (res) {
      var j = res.data;
      if (res.status !== 200 || !ui) { return; }
      [ui.top, ui.bottom].forEach(function (bar) {
        var u = safeImg(j[bar.side]);
        if (!u) { return; }
        var img = new Image();
        img.alt = "";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        img.className = "td-ava-img";
        img.onload = function () {
          bar.photo = u;
          bar.ava.insertBefore(img, bar.pip);
          bar.ava.classList.add("has-img");
          bar.ava.style.backgroundColor = "";
        };
        img.src = u;
      });
    }, function () {});
  }

  function wake() {
    if (stopped || document.visibilityState === "hidden") { return; }
    clearTimeout(pollTimer);
    poll();
  }

  document.documentElement.lang = "ru";
  scheme();

  if (!inTelegram()) {
    screen("outside");
    return;
  }

  gameId = readGame();
  call(function () { tg.ready(); });
  call(function () { tg.expand(); });
  if (ver("7.7") && typeof tg.disableVerticalSwipes === "function") {
    call(function () { tg.disableVerticalSwipes(); });
  }
  if (typeof tg.onEvent === "function") {
    call(function () { tg.onEvent("themeChanged", scheme); });
    if (ver("8.0")) { call(function () { tg.onEvent("activated", wake); }); }
  }
  if (!gameId) {
    screen("none");
    return;
  }
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("pointerdown", sndTouch, true);
  document.addEventListener("keydown", sndTouch, true);
  skeleton();
  poll();
})();
