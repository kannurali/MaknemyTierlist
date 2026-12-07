(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var root = document.getElementById("sb");
  if (!root) { return; }

  var API = "api/cm_sea.php";
  var NS = "http://www.w3.org/2000/svg";
  var POLL = 2000;
  var N = 10;
  var COLS = ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З", "И", "К"];
  var FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
  var SPAN = { lobby: 900000, place: 90000, battle: 30000 };
  var PAL = { dark: "#04101f", light: "#e7eff6" };
  var PHOTO_GAP = 40000;
  var CHAT_MAX = 400;
  var LATE_MAX = 3;
  var LAB = 18;
  var RING = 2 * Math.PI * 20;
  var EMPTY = (function () {
    var s = "";
    for (var i = 0; i < 100; i++) { s += "."; }
    return s;
  })();

  var ICONS = {
    chat: ["M4.5 5.5h15A1.5 1.5 0 0 1 21 7v8.6a1.5 1.5 0 0 1-1.5 1.5h-8.2L7 20.4v-3.3H4.5A1.5 1.5 0 0 1 3 15.6V7a1.5 1.5 0 0 1 1.5-1.5z"],
    close: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"],
    send: ["M20.6 3.4 3.6 10.3l7 2.9 2.9 7z", "M20.6 3.4l-10 9.8"],
    down: ["M12 5v13.4", "M6.6 13 12 18.4l5.4-5.4"],
    wifi: ["M3 9.5a13 13 0 0 1 18 0", "M6.5 13a8 8 0 0 1 11 0", "M10 16.5a3 3 0 0 1 4 0", "M4 4l16 16"],
    sound: ["M4 9.5h3.5L12 6v12l-4.5-3.5H4z", "M15.6 9.2a4 4 0 0 1 0 5.6", "M18.2 6.6a7.8 7.8 0 0 1 0 10.8"],
    mute: ["M4 9.5h3.5L12 6v12l-4.5-3.5H4z", "M16 9.5l5 5", "M21 9.5l-5 5"],
    flag: ["M6 21V4", "M6 4.6c3-1.6 5.2 1.4 8.4 0 1.5-.6 2.9-.8 3.6-.5v8.4c-.7-.3-2.1-.1-3.6.5-3.2 1.4-5.4-1.6-8.4 0"],
    shuffle: ["M4 7h3.2c2.4 0 3.8 1.2 5 3.4l1.6 3.2c1.2 2.2 2.6 3.4 5 3.4H20", "M4 17h3.2c1.5 0 2.6-.5 3.5-1.4", "M13.3 8.4c.9-.9 2-1.4 3.5-1.4H20", "M17.5 4.5 20 7l-2.5 2.5", "M17.5 14.5 20 17l-2.5 2.5"],
    check: ["M5 12.6l4.4 4.4L19 7.4"],
    anchor: ["M12 7.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z", "M12 7.4V21", "M8.4 11h7.2", "M4.6 13.6c.5 4.2 3.7 7.4 7.4 7.4s6.9-3.2 7.4-7.4", "M3.2 15.2l1.4-1.6 1.6 1.4", "M17.8 15l1.6-1.4 1.4 1.6"],
    eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    door: ["M13.5 4.5h-7v15h7", "M10.5 12h9", "M16.6 8.8 19.8 12l-3.2 3.2"],
    swap: ["M7 4.5 4 7.5l3 3", "M4 7.5h12.5", "M17 13.5l3 3-3 3", "M20 16.5H7.5"],
    sight: ["M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z", "M12 2.2v4", "M12 17.8v4", "M2.2 12h4", "M17.8 12h4"],
    clock: ["M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4z", "M12 7.6V12l3 2"],
    wave: ["M2.5 9.5c2 0 2-1.6 4-1.6s2 1.6 4 1.6 2-1.6 4-1.6 2 1.6 4 1.6 2-1.6 3-1.6", "M2.5 15.5c2 0 2-1.6 4-1.6s2 1.6 4 1.6 2-1.6 4-1.6 2 1.6 4 1.6 2-1.6 3-1.6"],
    rotate: ["M19.4 12a7.4 7.4 0 1 1-2.2-5.3", "M19.6 4.4v4.2h-4.2"],
    bolt: ["M13 3 5.5 13.2h5.4L10 21l7.6-10.4h-5.4z"],
    crack: ["M4 20 20 4", "M9.5 9.4l2.6.4.2 2.7 2.6.3"]
  };

  var T = {
    title: "Морской бой",
    room: "Комната ",
    loading: "Загружаем комнату",
    net: "Нет связи\u00a0— пробуем снова",
    you: "вы",
    youCap: "Вы",
    anon: "Игрок",
    host: "создатель",
    free: "свободно",
    invited: "вызов",
    lobbyHost: "Ждём соперника",
    lobbyAny: "Сесть за\u00a0стол может любой из\u00a0чата группы. Партия начнётся сразу.",
    lobbyOnlyPre: "Сесть за\u00a0стол может только ",
    lobbyOnlyPost: ". Партия начнётся сразу.",
    lobbyMe: "Вас вызвали на\u00a0бой",
    lobbyMeSub: "Сядьте за\u00a0стол\u00a0— партия начнётся сразу.",
    lobbyOpen: "Свободное место",
    lobbyOpenSub: "Сядьте за\u00a0стол\u00a0— партия начнётся сразу.",
    lobbyTaken: "Место ждёт вызванного",
    lobbyTakenPost: ". Партию можно смотреть и\u00a0писать в\u00a0чат.",
    lobbyFull: "Стол занят",
    lobbyFullSub: "Партия вот-вот начнётся. Её можно смотреть.",
    till: { lobby: "до закрытия", place: "на расстановку", battle: "на выстрел" },
    rules: [
      ["anchor", "10 кораблей на\u00a0поле 10×10. Вплотную, даже углами, ставить нельзя"],
      ["clock", "30 секунд на\u00a0выстрел. Не\u00a0успели\u00a0— бот стреляет за\u00a0вас"],
      ["bolt", "Попали\u00a0— стреляете ещё"]
    ],
    join: "Сесть за\u00a0стол",
    closeRoom: "Закрыть комнату",
    closeAsk: "Закрыть комнату?",
    closeSub: "Партия не\u00a0начнётся, кнопка в\u00a0чате группы перестанет работать.",
    closeYes: "Закрыть",
    giveUp: "Сдаться",
    giveAsk: "Сдаться?",
    giveSub: "Партия закончится, победа достанется сопернику.",
    giveYes: "Сдаться",
    cancel: "Отмена",
    placeTitle: "Расстановка флота",
    placeHow: "Перетащите корабли на\u00a0поле. Нажмите на\u00a0корабль, чтобы повернуть.",
    placeAll: "Флот на\u00a0месте\u00a0— жмите «Готов»",
    placeSent: "Флот отправлен. Пока соперник расставляет, можно переставить.",
    placeDirty: "Флот изменён\u00a0— отправьте снова",
    placeWatch: "Игроки расставляют флот",
    placeWatchSub: "Корабли появятся, только когда их потопят",
    random: "Случайно",
    ready: "Готов",
    resend: "Отправить снова",
    sent: "Флот отправлен",
    morePre: "Ещё ",
    shipForms: ["корабль", "корабля", "кораблей"],
    oppPlacing: "расставляет флот",
    oppReady: "флот готов",
    yard: "Флот",
    yardDone: "Все корабли на\u00a0поле",
    myShot: "Ваш выстрел",
    myShotSub: "Попали\u00a0— стреляете ещё",
    theirPre: "Стреляет ",
    theirSub: "Следите за\u00a0своим полем",
    watchSub: "Вы смотрите партию",
    latePre: "Бот выстрелил за\u00a0вас. Ещё ",
    latePost: " подряд\u00a0— поражение",
    lateForms: ["пропуск", "пропуска", "пропусков"],
    lateTag: "пропусков: ",
    res: { miss: "мимо", hit: "попал", sunk: "потопил" },
    resAria: { miss: "мимо", hit: "попадание", sunk: "потоплен" },
    auto: "за\u00a0просрочку",
    feed: "Последние выстрелы",
    feedNone: "Выстрелов пока не\u00a0было",
    ownBoard: "Ваше поле",
    foeBoard: "поле соперника",
    showOwn: "Показать своё поле",
    showFoe: "Показать поле соперника",
    showBoardOf: "Показать поле: ",
    hitsPre: "попаданий ",
    hitsMid: " из ",
    shotForms: ["выстрел", "выстрела", "выстрелов"],
    acc: "меткость ",
    tossT: "Жребий",
    tossMe: "Первый выстрел\u00a0— ваш",
    tossPre: "Первый выстрел\u00a0— ",
    tossGo: "К бою",
    win: "Победа",
    lose: "Поражение",
    draw: "Без победителя",
    closed: "Комната закрыта",
    winOf: "Победа: ",
    why: {
      fleet: { won: "Флот соперника потоплен", lost: "Ваш флот потоплен", watch: ": весь флот потоплен" },
      late: { won: "Соперник пропустил 3\u00a0хода подряд", lost: "Вы пропустили 3\u00a0хода подряд", watch: ": три пропуска подряд" },
      gave: { won: "Соперник сдался", lost: "Вы сдались", watch: ": сдача" },
      idle: "Оба игрока перестали стрелять\u00a0— партия остановлена",
      lobby: "Никто не\u00a0сел за\u00a0стол за\u00a015 минут",
      host: "Создатель закрыл комнату"
    },
    newRoom: "Новую комнату создаёт команда «морской бой» в\u00a0чате группы.",
    close: "Закрыть",
    outsideTitle: "Откройте комнату в\u00a0Telegram",
    outsideSub: "Кнопкой под сообщением бота в\u00a0чате группы.",
    authTitle: "Откройте комнату заново",
    authSub: "Ссылка устарела. Нажмите кнопку под сообщением бота ещё раз.",
    noneTitle: "Комнаты больше нет",
    noneSub: "Её закрыли, или партия давно закончилась. Новую комнату создаёт команда «морской бой» в\u00a0чате группы.",
    err: {
      phase: "Партия уже перешла дальше",
      over: "Партия уже закончилась",
      player: "Вы не\u00a0играете в\u00a0этой партии",
      full: "За столом уже двое",
      invite: "Сесть может только вызванный игрок",
      fleet: "Флот расставлен неверно\u00a0— проверьте корабли",
      turn: "Сейчас стреляет соперник",
      cell: "Сюда уже стреляли",
      empty: "Пустое сообщение"
    },
    rate: "Слишком часто\u00a0— подождите пару секунд",
    fail: "Не получилось\u00a0— попробуйте ещё раз",
    noFit: "Сюда не\u00a0помещается\u00a0— корабли не\u00a0касаются",
    noTurn: "Повернуть не\u00a0получится\u00a0— мешают соседи",
    ships: { 4: "Четырёхпалубный", 3: "Трёхпалубный", 2: "Двухпалубный", 1: "Однопалубный" },
    shipDock: ": перетащите на\u00a0поле или нажмите, чтобы поставить",
    shipOn: ", нажмите, чтобы повернуть",
    cellAria: { ".": "", o: "мимо", a: "пусто", x: "попадание", s: "потоплен" },
    shipCell: "корабль",
    sndOn: "Звук включён",
    sndOff: "Звук выключен",
    chat: {
      title: "Чат комнаты",
      btn: "Чат",
      close: "Закрыть чат",
      send: "Отправить",
      ph: "Сообщение",
      me: "Вы: ",
      fresh: "Новые сообщения",
      empty: "Здесь пока тихо. Напишите первым!",
      none: "Сейчас писать нельзя",
      gone: "Переписка стёрта\u00a0— после партии чат не\u00a0хранится",
      newForms: ["новое", "новых", "новых"],
      watcher: "зритель",
      err: {
        over: "Партия закончилась\u00a0— чат закрыт",
        empty: "Пустое сообщение: ссылки чат вырезает",
        rate: "Не так быстро\u00a0— не\u00a0больше 20 сообщений в\u00a0минуту",
        player: "Писать в\u00a0этот чат нельзя"
      }
    }
  };

  var gameId = 0;
  var st = null;
  var offset = 0;
  var ui = null;
  var photos = {};
  var photoAsked = {};
  var photoBusy = false;
  var photoAt = 0;
  var photoTimer = 0;
  var busy = false;
  var busyAct = "";
  var inflight = false;
  var seq = 0;
  var actSeq = 0;
  var pollTimer = 0;
  var tickTimer = 0;
  var toastTimer = 0;
  var fails = 0;
  var stopped = false;
  var lastColor = "";
  var lastN = -1;
  var view = "";
  var peek = false;
  var holdTimer = 0;
  var holdUntil = 0;
  var swapAt = 0;
  var fromMenu = false;
  var lowKey = "";
  var calm = false;
  var place = { game: 0, ships: [], dirty: false, sent: false, init: false };
  var drag = null;
  var toss = null;
  var dlg = null;
  var tossSeen = false;
  var chat = { list: [], has: {}, last: 0, open: false, seen: -1, gone: false, had: false, busy: false, shownId: 0, prev: null };
  var snd = { ctx: null, out: null, noise: null, off: false };
  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (e) { mq = null; }
  calm = !!(mq && mq.matches);
  try { snd.off = window.localStorage.getItem("sb-snd") === "0"; } catch (e) { snd.off = false; }

  function call(fn) {
    try { fn(); } catch (e) { return; }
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
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function btn(cls, text) {
    var b = el("button", cls, text);
    b.type = "button";
    return b;
  }
  function clear(n) {
    while (n && n.firstChild) { n.removeChild(n.firstChild); }
  }
  function drop(n) {
    if (n && n.parentNode) { n.parentNode.removeChild(n); }
  }
  function svgEl(tag, attrs, cls) {
    var n = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, String(attrs[k])); }
      }
    }
    if (cls) { n.setAttribute("class", cls); }
    return n;
  }
  function icon(name, cls) {
    var s = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, "sb-i" + (cls ? " " + cls : ""));
    var list = ICONS[name] || [];
    for (var i = 0; i < list.length; i++) { s.appendChild(svgEl("path", { d: list[i] })); }
    return s;
  }
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function hash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
    return Math.abs(h);
  }
  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) { return forms[2]; }
    if (b > 1 && b < 5) { return forms[1]; }
    if (b === 1) { return forms[0]; }
    return forms[2];
  }
  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }
  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ":" + pad(s % 60);
  }
  function now() {
    return Date.now() + offset;
  }
  function store(k, v) {
    try { window.localStorage.setItem(k, v); } catch (e) { return; }
  }
  function load(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return null; }
  }
  function unstore(k) {
    try { window.localStorage.removeItem(k); } catch (e) { return; }
  }
  function raf(fn) {
    if (typeof window.requestAnimationFrame === "function") { return window.requestAnimationFrame(fn); }
    return window.setTimeout(fn, 16);
  }
  function later(fn, ms) {
    return window.setTimeout(fn, ms);
  }
  function safeImg(u) {
    if (typeof u !== "string") { return ""; }
    if (/^https:\/\/(maknemy\.com|t\.me)\/[^\s"'()<>\\]+$/i.test(u)) { return u; }
    if (/^\/[^\/\s"'()<>\\][^\s"'()<>\\]*$/.test(u)) { return u; }
    return "";
  }
  function letterOf(name) {
    var s = String(name || "").replace(/^[@\s]+/, "");
    if (!s) { return "?"; }
    var c = s.charCodeAt(0);
    var ch = c >= 0xd800 && c <= 0xdbff && s.length > 1 ? s.slice(0, 2) : s.charAt(0);
    return ch.toUpperCase();
  }
  function haptic(kind, style) {
    if (!tg || !ver("6.1") || !tg.HapticFeedback) { return; }
    call(function () {
      if (kind === "select") { tg.HapticFeedback.selectionChanged(); }
      else if (kind === "note") { tg.HapticFeedback.notificationOccurred(style || "success"); }
      else { tg.HapticFeedback.impactOccurred(style || "light"); }
    });
  }
  function cellName(i) {
    return COLS[i % N] + (Math.floor(i / N) + 1);
  }
  function shipCells(s) {
    var out = [];
    for (var k = 0; k < s.len; k++) {
      var r = s.dir === "v" ? s.r + k : s.r;
      var c = s.dir === "h" ? s.c + k : s.c;
      out.push(r * N + c);
    }
    return out;
  }
  function validShip(s) {
    if (!s || typeof s.r !== "number" || typeof s.c !== "number" || typeof s.len !== "number") { return false; }
    if (s.dir !== "h" && s.dir !== "v") { return false; }
    if (s.len < 1 || s.len > 4 || s.r < 0 || s.c < 0) { return false; }
    return s.dir === "h" ? s.c + s.len <= N && s.r < N : s.r + s.len <= N && s.c < N;
  }

  function sndWake(then) {
    if (snd.off) { return; }
    if (!snd.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return; }
      try {
        snd.ctx = new AC();
        snd.out = snd.ctx.createGain();
        snd.out.gain.value = 0.8;
        snd.out.connect(snd.ctx.destination);
      } catch (e) { snd.ctx = null; return; }
    }
    if (snd.ctx.state === "running") {
      if (typeof then === "function") { then(); }
      return;
    }
    call(function () {
      var p = snd.ctx.resume();
      if (p && typeof p.then === "function" && typeof then === "function") { p.then(then, function () { return; }); }
    });
  }
  function sndTouch() {
    sndWake();
  }
  function noiseBuf() {
    if (!snd.noise) {
      var c = snd.ctx;
      var n = Math.floor(c.sampleRate * 1.4);
      var buf = c.createBuffer(1, n, c.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
      snd.noise = buf;
    }
    return snd.noise;
  }
  function hiss(t, o) {
    var c = snd.ctx;
    var src = c.createBufferSource();
    src.buffer = noiseBuf();
    var f = c.createBiquadFilter();
    f.type = o.ft || "bandpass";
    f.frequency.setValueAtTime(o.f0, t);
    f.frequency.exponentialRampToValueAtTime(o.f1 || o.f0, t + o.d);
    f.Q.value = o.q || 1;
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(f);
    f.connect(g);
    g.connect(snd.out);
    src.start(t);
    src.stop(t + o.d + 0.05);
  }
  function voice(t, o) {
    var c = snd.ctx;
    var osc = c.createOscillator();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1 && o.f1 !== o.f0) { osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.d); }
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    var tail = g;
    osc.connect(g);
    if (o.lp) {
      var f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = o.lp;
      g.connect(f);
      tail = f;
    }
    tail.connect(snd.out);
    osc.start(t);
    osc.stop(t + o.d + 0.05);
  }
  var PLAY = {
    ping: function (t) {
      voice(t, { f0: 1240, f1: 1190, d: 1.2, g: 0.16, a: 0.004 });
      voice(t + 0.3, { f0: 1240, f1: 1190, d: 0.9, g: 0.045, a: 0.004 });
    },
    fire: function (t) {
      hiss(t, { ft: "lowpass", f0: 1400, f1: 220, d: 0.22, g: 0.42, q: 0.7 });
      voice(t, { f0: 140, f1: 46, d: 0.24, g: 0.5 });
    },
    splash: function (t) {
      hiss(t, { f0: 2200, f1: 520, d: 0.5, g: 0.5, q: 0.8, a: 0.012 });
      voice(t, { f0: 460, f1: 130, d: 0.18, g: 0.16 });
      hiss(t + 0.16, { f0: 3200, f1: 1600, d: 0.28, g: 0.12, q: 2 });
    },
    hit: function (t) {
      hiss(t, { ft: "lowpass", f0: 2600, f1: 160, d: 0.7, g: 0.85, q: 0.6 });
      voice(t, { f0: 96, f1: 36, d: 0.6, g: 0.75 });
      voice(t, { type: "triangle", f0: 210, f1: 60, d: 0.26, g: 0.2 });
    },
    sunk: function (t) {
      PLAY.hit(t);
      voice(t + 0.2, { type: "sawtooth", f0: 150, f1: 52, d: 1.2, g: 0.1, lp: 420 });
      hiss(t + 0.35, { f0: 700, f1: 180, d: 1.3, g: 0.3, q: 3, a: 0.2 });
    },
    place: function (t) {
      voice(t, { type: "triangle", f0: 300, f1: 170, d: 0.1, g: 0.22 });
      hiss(t, { f0: 2600, f1: 1700, d: 0.06, g: 0.14, q: 1.4 });
    },
    lift: function (t) {
      voice(t, { type: "triangle", f0: 520, f1: 700, d: 0.07, g: 0.08 });
    },
    rotate: function (t) {
      voice(t, { type: "triangle", f0: 640, f1: 900, d: 0.08, g: 0.1 });
    },
    bad: function (t) {
      voice(t, { type: "square", f0: 185, d: 0.09, g: 0.06 });
      voice(t + 0.1, { type: "square", f0: 156, d: 0.13, g: 0.06 });
    },
    shuffle: function (t) {
      hiss(t, { f0: 600, f1: 3400, d: 0.4, g: 0.22, q: 0.9, a: 0.18 });
      for (var i = 0; i < 4; i++) { voice(t + 0.12 + i * 0.07, { type: "triangle", f0: 360 + i * 60, f1: 220, d: 0.08, g: 0.08 }); }
    },
    ready: function (t) {
      voice(t, { f0: 880, d: 0.18, g: 0.12 });
      voice(t + 0.13, { f0: 1320, d: 0.42, g: 0.12 });
    },
    coin: function (t) {
      voice(t, { type: "triangle", f0: 2093, d: 0.22, g: 0.1 });
      voice(t + 0.06, { type: "triangle", f0: 2637, d: 0.4, g: 0.08 });
    },
    flip: function (t) {
      for (var i = 0; i < 7; i++) { voice(t + i * 0.18, { type: "triangle", f0: 1760 - i * 60, d: 0.05, g: 0.05 }); }
    },
    low: function (t) {
      voice(t, { type: "triangle", f0: 1320, d: 0.08, g: 0.1 });
      voice(t + 0.14, { type: "triangle", f0: 1320, d: 0.08, g: 0.1 });
    },
    win: function (t) {
      var f = [523, 659, 784, 1047];
      for (var i = 0; i < f.length; i++) { voice(t + 0.1 + i * 0.12, { f0: f[i], d: i === 3 ? 0.8 : 0.22, g: 0.16 }); }
    },
    loss: function (t) {
      var f = [392, 311, 262];
      for (var i = 0; i < f.length; i++) { voice(t + 0.1 + i * 0.17, { f0: f[i], d: i === 2 ? 0.9 : 0.28, g: 0.16 }); }
    },
    draw: function (t) {
      voice(t + 0.1, { f0: 523, d: 0.24, g: 0.14 });
      voice(t + 0.32, { f0: 523, d: 0.6, g: 0.14 });
      voice(t + 0.32, { f0: 659, d: 0.6, g: 0.09 });
    }
  };
  function sound(name, delay) {
    if (snd.off || !snd.ctx || snd.ctx.state !== "running" || !PLAY[name]) { return; }
    call(function () { PLAY[name](snd.ctx.currentTime + 0.01 + (delay || 0)); });
  }
  function paintSnd() {
    if (!ui || !ui.snd) { return; }
    clear(ui.snd);
    ui.snd.appendChild(icon(snd.off ? "mute" : "sound"));
    ui.snd.setAttribute("aria-label", snd.off ? T.sndOff : T.sndOn);
    ui.snd.setAttribute("aria-pressed", snd.off ? "false" : "true");
    ui.snd.classList.toggle("is-off", snd.off);
  }
  function toggleSnd() {
    snd.off = !snd.off;
    store("sb-snd", snd.off ? "0" : "1");
    paintSnd();
    haptic("select");
    if (!snd.off) { sndWake(function () { sound("ping"); }); }
  }

  function players() {
    return st && Array.isArray(st.players) ? st.players : [];
  }
  function playerOf(id) {
    var list = players();
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === id) { return list[i]; } }
    return null;
  }
  function seatOf(id) {
    var list = players();
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === id) { return i; } }
    return -1;
  }
  function nameOf(id) {
    var p = playerOf(id);
    if (!p) {
      if (st && st.invite && st.invite.id === id && typeof st.invite.name === "string" && st.invite.name.trim() !== "") { return st.invite.name.trim(); }
      return T.anon;
    }
    if (typeof p.name === "string" && p.name.trim() !== "") { return p.name.trim(); }
    if (typeof p.username === "string" && p.username !== "") { return "@" + p.username; }
    return T.anon;
  }
  function isMe(id) {
    return !!(st && st.me && st.me.id === id);
  }
  function myUid() {
    if (st && st.me && typeof st.me.id === "number") { return st.me.id; }
    var u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    return u && typeof u.id === "number" ? u.id : 0;
  }
  function oppId() {
    if (!st || !st.me) { return 0; }
    var list = players();
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id !== st.me.id) { return list[i].id; } }
    return 0;
  }
  function sideIds() {
    var list = players();
    if (st && st.me) { return { a: st.me.id, b: oppId() }; }
    return { a: list[0] ? list[0].id : 0, b: list[1] ? list[1].id : 0 };
  }
  function boardOf(id) {
    var bd = st && st.boards && typeof st.boards === "object" ? st.boards[String(id)] : null;
    var cells = bd && typeof bd.cells === "string" && bd.cells.length === 100 ? bd.cells : EMPTY;
    var ships = [];
    if (bd && Array.isArray(bd.ships)) {
      for (var i = 0; i < bd.ships.length; i++) { if (validShip(bd.ships[i])) { ships.push(bd.ships[i]); } }
    }
    return { cells: cells, ships: ships, has: !!bd };
  }
  function fleetList() {
    return st && Array.isArray(st.fleet) && st.fleet.length ? st.fleet : FLEET;
  }
  function myTurn() {
    return !!(st && st.phase === "battle" && st.me && st.turn === st.me.id);
  }
  function lateOf(id) {
    var p = playerOf(id);
    return p && typeof p.late === "number" ? p.late : 0;
  }

  function scheme() {
    var eff = tg && tg.colorScheme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-scheme", eff);
    if (!inApp()) { return; }
    var c = PAL[eff];
    if (c === lastColor) { return; }
    lastColor = c;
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
    var q = null;
    try { q = new URLSearchParams(window.location.search); } catch (e) { q = null; }
    if (q) {
      key = q.get("tgWebAppStartParam") || "";
      fromMenu = q.get("from") === "games";
    }
    if (!key && tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === "string") {
      key = tg.initDataUnsafe.start_param;
    }
    var m = /^sb([1-9][0-9]{0,9})$/.exec(key);
    return m ? parseInt(m[1], 10) : 0;
  }

  function post(body) {
    body.init = tg.initData;
    body.game = gameId;
    var talk = body.photos !== true;
    if (talk && !chat.gone) { body.chat = chat.last; }
    var p;
    try {
      p = window.fetch(API, {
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
        var d = j && typeof j === "object" ? j : {};
        if (talk) { takeChat(d); }
        return { status: r.status, data: d };
      });
    });
  }

  function isState(j) {
    return !!(j && typeof j.phase === "string" && Array.isArray(j.players));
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

  function avaEl(id, cls) {
    var a = el("span", "sb-ava" + (cls ? " " + cls : ""));
    var seat = seatOf(id);
    a.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    a.setAttribute("aria-hidden", "true");
    a.appendChild(el("span", "sb-ava-l", letterOf(nameOf(id))));
    if (photos[id]) { a.appendChild(imgEl(photos[id])); a.classList.add("has-img"); }
    return a;
  }
  function imgEl(u) {
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.className = "sb-img";
    img.src = u;
    return img;
  }

  function shipSvg(len, dir, cls) {
    var W = len * 100;
    var s = svgEl("svg", { viewBox: dir === "v" ? "0 0 100 " + W : "0 0 " + W + " 100", preserveAspectRatio: "xMidYMid meet", "aria-hidden": "true", focusable: "false" }, "sb-sv" + (cls ? " " + cls : ""));
    var g = svgEl("g", dir === "v" ? { transform: "matrix(0 1 -1 0 100 0)" } : null, "");
    var st0 = 9;
    var bow = W - 5;
    g.appendChild(svgEl("path", { d: "M" + (st0 + 6) + " 30C" + (st0 - 2) + " 32 " + (st0 - 4) + " 68 " + (st0 + 6) + " 70L" + (W - 36) + " 70C" + (W - 16) + " 68 " + (bow - 4) + " 57 " + bow + " 50C" + (bow - 4) + " 43 " + (W - 16) + " 32 " + (W - 36) + " 30Z" }, "sb-hull"));
    g.appendChild(svgEl("path", { d: "M" + (st0 + 12) + " 38C" + (st0 + 6) + " 40 " + (st0 + 6) + " 60 " + (st0 + 12) + " 62L" + (W - 40) + " 62C" + (W - 24) + " 61 " + (bow - 16) + " 55 " + (bow - 13) + " 50C" + (bow - 16) + " 45 " + (W - 24) + " 39 " + (W - 40) + " 38Z" }, "sb-deck"));
    function gun(cx, back) {
      g.appendChild(svgEl("rect", { x: back ? cx - 24 : cx, y: 47.5, width: 24, height: 5, rx: 2 }, "sb-gun"));
      g.appendChild(svgEl("circle", { cx: cx, cy: 50, r: 9.5 }, "sb-tur"));
    }
    function sup(x, w) {
      g.appendChild(svgEl("rect", { x: x, y: 41, width: w, height: 18, rx: 5 }, "sb-sup"));
      g.appendChild(svgEl("rect", { x: x + w * 0.55, y: 45, width: w * 0.3, height: 10, rx: 3 }, "sb-win"));
    }
    function fun(cx) {
      g.appendChild(svgEl("ellipse", { cx: cx, cy: 50, rx: 10, ry: 7 }, "sb-fun"));
      g.appendChild(svgEl("ellipse", { cx: cx, cy: 50, rx: 5.5, ry: 3.4 }, "sb-fun-in"));
    }
    if (len === 1) {
      g.appendChild(svgEl("rect", { x: 28, y: 42, width: 30, height: 16, rx: 5 }, "sb-sup"));
      g.appendChild(svgEl("rect", { x: 46, y: 45.5, width: 9, height: 9, rx: 2.5 }, "sb-win"));
      g.appendChild(svgEl("circle", { cx: 72, cy: 50, r: 4 }, "sb-tur"));
    } else if (len === 2) {
      gun(150, false);
      fun(112);
      sup(46, 46);
    } else if (len === 3) {
      gun(52, true);
      sup(118, 50);
      fun(196);
      gun(238, false);
    } else {
      gun(50, true);
      gun(92, true);
      fun(150);
      sup(178, 58);
      fun(262);
      gun(306, false);
      gun(346, false);
    }
    g.appendChild(svgEl("path", { d: "M" + (W * 0.47) + " 29L" + (W * 0.53 + 2) + " 44L" + (W * 0.45) + " 55L" + (W * 0.52 + 2) + " 71" }, "sb-crack"));
    if (len >= 3) { g.appendChild(svgEl("path", { d: "M" + (W * 0.78) + " 31L" + (W * 0.74) + " 45L" + (W * 0.8) + " 52" }, "sb-crack")); }
    s.appendChild(g);
    return s;
  }

  function makeBoard(side) {
    var b = { side: side, id: 0, cell: 0, mode: "", cellsStr: "", shipSig: "", sunkKeys: {}, placeEls: {}, focusI: 0, downI: -1, cells: [], first: true };
    b.root = el("section", "sb-bd");
    b.root.setAttribute("data-side", side);
    b.cap = el("div", "sb-bd-cap");
    b.capAva = el("span", "sb-bd-ava");
    b.capT = el("span", "sb-bd-t");
    b.capK = el("span", "sb-bd-k");
    b.cap.appendChild(b.capAva);
    b.cap.appendChild(b.capT);
    b.cap.appendChild(b.capK);
    b.root.appendChild(b.cap);
    b.frame = el("div", "sb-frame");
    b.colsEl = el("div", "sb-cols");
    b.colsEl.setAttribute("aria-hidden", "true");
    for (var c = 0; c < N; c++) { b.colsEl.appendChild(el("span", "", COLS[c])); }
    b.rowsEl = el("div", "sb-rows");
    b.rowsEl.setAttribute("aria-hidden", "true");
    for (var r = 0; r < N; r++) { b.rowsEl.appendChild(el("span", "", String(r + 1))); }
    b.frame.appendChild(b.colsEl);
    b.frame.appendChild(b.rowsEl);
    b.water = el("div", "sb-water");
    var surf = el("span", "sb-surf");
    surf.setAttribute("aria-hidden", "true");
    b.water.appendChild(surf);
    var grid = el("span", "sb-gridl");
    grid.setAttribute("aria-hidden", "true");
    b.water.appendChild(grid);
    var rings = svgEl("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" }, "sb-rings");
    rings.appendChild(svgEl("circle", { cx: 50, cy: 50, r: 16 }, ""));
    rings.appendChild(svgEl("circle", { cx: 50, cy: 50, r: 32 }, ""));
    rings.appendChild(svgEl("circle", { cx: 50, cy: 50, r: 48 }, ""));
    rings.appendChild(svgEl("path", { d: "M50 44v12M44 50h12" }, ""));
    b.water.appendChild(rings);
    b.sweep = el("span", "sb-sweep");
    b.sweep.setAttribute("aria-hidden", "true");
    b.water.appendChild(b.sweep);
    b.shipsL = el("div", "sb-ships");
    b.water.appendChild(b.shipsL);
    b.cellsL = el("div", "sb-cells");
    b.cellsL.setAttribute("role", "group");
    for (var i = 0; i < 100; i++) {
      var cb = btn("sb-c");
      cb.setAttribute("data-i", String(i));
      cb.setAttribute("data-s", ".");
      cb.tabIndex = -1;
      cb.setAttribute("aria-label", cellName(i));
      b.cells.push(cb);
      b.cellsL.appendChild(cb);
    }
    b.water.appendChild(b.cellsL);
    b.fx = el("div", "sb-fx");
    b.fx.setAttribute("aria-hidden", "true");
    b.water.appendChild(b.fx);
    b.peekBtn = btn("sb-peek");
    b.peekBtn.hidden = true;
    b.peekBtn.appendChild(icon("swap", "sb-peek-i"));
    b.peekBtn.addEventListener("click", function () {
      if (Date.now() - swapAt < 350) { return; }
      peek = !peek;
      haptic("select");
      renderStage(true);
      renderFeed();
    });
    b.water.appendChild(b.peekBtn);
    b.frame.appendChild(b.water);
    b.root.appendChild(b.frame);
    b.stat = el("p", "sb-bd-stat");
    b.root.appendChild(b.stat);
    b.cellsL.addEventListener("pointerdown", function (e) {
      var i2 = cellIndex(e.target);
      b.downI = i2;
    });
    b.cellsL.addEventListener("click", function (e) {
      var i2 = cellIndex(e.target);
      if (i2 < 0) { return; }
      if (e.detail !== 0 && b.downI !== i2) { return; }
      b.downI = -1;
      if (Date.now() - swapAt < 450) { return; }
      onCell(b, i2);
    });
    b.cellsL.addEventListener("keydown", function (e) { cellKey(b, e); });
    return b;
  }

  function cellIndex(t) {
    var n = t;
    while (n && n.nodeType === 1 && !(n.classList && n.classList.contains("sb-c"))) {
      if (n.classList && n.classList.contains("sb-cells")) { return -1; }
      n = n.parentNode;
    }
    if (!n || n.nodeType !== 1) { return -1; }
    var v = parseInt(n.getAttribute("data-i"), 10);
    return isFinite(v) ? v : -1;
  }

  function skeleton() {
    clear(root);
    root.className = "sb is-skel";
    var col = el("div", "sb-col");
    var score = el("div", "sb-score");
    score.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 2; i++) {
      var pc = el("div", "sb-pc is-skel");
      pc.appendChild(el("span", "sb-ava sb-sk"));
      var bb = el("div", "sb-pc-b");
      bb.appendChild(el("span", "sb-sk sb-sk-l"));
      bb.appendChild(el("span", "sb-sk sb-sk-s"));
      pc.appendChild(bb);
      score.appendChild(pc);
    }
    col.appendChild(score);
    var ban = el("div", "sb-ban is-skel");
    ban.setAttribute("aria-hidden", "true");
    ban.appendChild(el("span", "sb-sk sb-sk-ring"));
    ban.appendChild(el("span", "sb-sk sb-sk-t"));
    col.appendChild(ban);
    var scope = el("div", "sb-sk-scope");
    scope.setAttribute("aria-hidden", "true");
    var sw = el("span", "sb-sweep");
    scope.appendChild(sw);
    col.appendChild(scope);
    root.appendChild(col);
    root.appendChild(el("p", "sb-sr", T.loading));
    ui = null;
  }

  function screen(kind) {
    closeChat(true);
    closeToss();
    closeDialog();
    endDrag();
    stopped = true;
    window.clearTimeout(pollTimer);
    window.clearInterval(tickTimer);
    tickTimer = 0;
    clear(root);
    root.className = "sb is-screen";
    root.setAttribute("aria-busy", "false");
    root.removeAttribute("data-phase");
    ui = null;
    var col = el("div", "sb-col");
    var box = el("section", "sb-screen");
    var mark = el("div", "sb-screen-mark");
    mark.setAttribute("aria-hidden", "true");
    var sw = el("span", "sb-sweep");
    mark.appendChild(sw);
    mark.appendChild(icon(kind === "none" ? "anchor" : kind === "auth" ? "rotate" : "chat"));
    box.appendChild(mark);
    var title = kind === "auth" ? T.authTitle : kind === "none" ? T.noneTitle : T.outsideTitle;
    var sub = kind === "auth" ? T.authSub : kind === "none" ? T.noneSub : T.outsideSub;
    box.appendChild(el("h1", "sb-screen-t", title));
    box.appendChild(el("p", "sb-screen-s", sub));
    if (inTelegram()) {
      var b = btn("sb-btn sb-btn-main", T.close);
      b.addEventListener("click", closeApp);
      box.appendChild(b);
    }
    col.appendChild(box);
    root.appendChild(col);
  }

  function closeApp() {
    if (tg && typeof tg.close === "function") { call(function () { tg.close(); }); }
  }

  function build() {
    clear(root);
    root.className = "sb";
    ui = {};
    var col = el("div", "sb-col");
    ui.col = col;
    ui.score = el("div", "sb-score");
    ui.chips = [makeChip(), makeChip()];
    ui.score.appendChild(ui.chips[0].root);
    ui.score.appendChild(ui.chips[1].root);
    col.appendChild(ui.score);
    ui.ban = el("section", "sb-ban");
    ui.ring = makeRing();
    ui.ban.appendChild(ui.ring.root);
    var bb = el("div", "sb-ban-b");
    ui.banT = el("h1", "sb-ban-t");
    ui.banS = el("p", "sb-ban-s");
    bb.appendChild(ui.banT);
    bb.appendChild(ui.banS);
    ui.ban.appendChild(bb);
    ui.snd = btn("sb-snd");
    ui.snd.addEventListener("click", toggleSnd);
    ui.ban.appendChild(ui.snd);
    ui.late = el("p", "sb-late");
    ui.late.setAttribute("role", "status");
    ui.ban.appendChild(ui.late);
    col.appendChild(ui.ban);
    ui.lobby = el("section", "sb-lobby");
    col.appendChild(ui.lobby);
    ui.hero = el("section", "sb-hero");
    ui.hero.setAttribute("aria-live", "polite");
    col.appendChild(ui.hero);
    ui.stage = el("section", "sb-stage");
    ui.main = el("div", "sb-main");
    ui.under = el("div", "sb-under");
    ui.side = el("div", "sb-side");
    ui.feed = el("div", "sb-feed");
    ui.feed.setAttribute("aria-live", "polite");
    ui.under.appendChild(ui.side);
    ui.under.appendChild(ui.feed);
    ui.stage.appendChild(ui.main);
    ui.stage.appendChild(ui.under);
    col.appendChild(ui.stage);
    ui.A = makeBoard("a");
    ui.B = makeBoard("b");
    ui.yard = el("section", "sb-yard");
    ui.yardT = el("h2", "sb-yard-t", T.yard);
    ui.yard.appendChild(ui.yardT);
    ui.yardL = el("div", "sb-yard-l");
    ui.yard.appendChild(ui.yardL);
    ui.yardDone = el("p", "sb-yard-done");
    ui.yardDone.appendChild(icon("check"));
    ui.yardDone.appendChild(el("span", "", T.yardDone));
    ui.yard.appendChild(ui.yardDone);
    ui.yardEls = {};
    col.appendChild(ui.yard);
    ui.gone = el("p", "sb-gone");
    ui.gone.appendChild(icon("chat"));
    ui.gone.appendChild(el("span", "", T.chat.gone));
    ui.gone.hidden = true;
    col.appendChild(ui.gone);
    ui.quit = btn("sb-quit");
    ui.quit.addEventListener("click", onQuit);
    col.appendChild(ui.quit);
    makeDock(col);
    root.appendChild(col);
    chat.open = false;
    ui.chat = makeChat();
    root.appendChild(ui.chat);
    ui.toast = el("div", "sb-toast");
    ui.toast.setAttribute("role", "status");
    ui.toast.setAttribute("aria-live", "polite");
    root.appendChild(ui.toast);
    ui.net = el("div", "sb-net");
    ui.net.setAttribute("role", "status");
    ui.net.appendChild(icon("wifi"));
    ui.net.appendChild(el("span", "", T.net));
    root.appendChild(ui.net);
    view = "";
    paintSnd();
  }

  function makeChip() {
    var c = { photo: "" };
    c.root = el("div", "sb-pc");
    c.ava = el("span", "sb-ava");
    c.ava.setAttribute("aria-hidden", "true");
    c.letter = el("span", "sb-ava-l");
    c.ava.appendChild(c.letter);
    c.root.appendChild(c.ava);
    var b = el("div", "sb-pc-b");
    var top = el("div", "sb-pc-top");
    c.name = el("span", "sb-pc-n");
    c.me = el("span", "sb-pc-me", T.you);
    top.appendChild(c.name);
    top.appendChild(c.me);
    b.appendChild(top);
    c.pips = el("span", "sb-pips");
    b.appendChild(c.pips);
    c.line = el("span", "sb-pc-l");
    b.appendChild(c.line);
    c.root.appendChild(b);
    return c;
  }

  function makeRing() {
    var r = { root: el("div", "sb-ring") };
    r.root.setAttribute("role", "timer");
    var s = svgEl("svg", { viewBox: "0 0 48 48", "aria-hidden": "true", focusable: "false" }, "sb-ring-s");
    s.appendChild(svgEl("circle", { cx: 24, cy: 24, r: 20 }, "sb-ring-tr"));
    r.arc = svgEl("circle", { cx: 24, cy: 24, r: 20, "stroke-dasharray": RING.toFixed(2), "stroke-dashoffset": "0" }, "sb-ring-p");
    s.appendChild(r.arc);
    r.root.appendChild(s);
    r.time = el("span", "sb-ring-t");
    r.root.appendChild(r.time);
    r.sr = el("span", "sb-sr");
    r.root.appendChild(r.sr);
    return r;
  }

  function adopt(s, force) {
    if (!isState(s)) { return; }
    if (!force && st && typeof s.rev === "number" && typeof st.rev === "number" && s.rev < st.rev) { return; }
    offset = (typeof s.now === "number" ? s.now : Date.now()) - Date.now();
    var prev = st;
    var same = !!(prev && !force && s.rev === prev.rev);
    st = s;
    if (!ui) { build(); }
    if (same) { tick(); return; }
    var ph = s.phase;
    var turned = !prev || prev.phase !== ph;
    if (turned && prev) { phaseBuzz(prev, s); }
    if (prev && prev.turn !== s.turn) { peek = false; }
    var news = takeLog();
    syncPlace();
    scheme();
    render(prev, news);
    tick();
    root.setAttribute("aria-busy", "false");
    if (ph === "done") {
      stopped = true;
      window.clearTimeout(pollTimer);
      endDrag();
      wipeChat();
      unstore("sb-fleet-" + gameId);
    }
    maybeToss(prev);
    turnPing(prev, news);
    wantPhotos();
  }

  function phaseBuzz(prev, s) {
    if (s.phase === "place") {
      haptic("impact", "medium");
      sound("ping");
    } else if (s.phase === "done" && prev.phase !== "lobby") {
      var w = s.winner;
      if (s.me && typeof w === "number" && w > 0) {
        if (w === s.me.id) {
          haptic("note", "success");
          sound("win", 0.5);
        } else {
          haptic("note", "error");
          sound("loss", 0.5);
        }
      } else {
        haptic("note", "warning");
        sound("draw", 0.4);
      }
    } else if (s.phase === "done") {
      haptic("note", "warning");
    }
  }

  function takeLog() {
    var log = st && Array.isArray(st.log) ? st.log : [];
    var sq = st && typeof st.seq === "number" ? st.seq : 0;
    var out = [];
    if (lastN < 0 || st.phase === "lobby" || st.phase === "place") {
      lastN = sq;
      return out;
    }
    for (var i = 0; i < log.length; i++) {
      var e = log[i];
      if (e && typeof e.n === "number" && e.n > lastN && typeof e.cell === "number" && e.cell >= 0 && e.cell < 100) { out.push(e); }
    }
    out.sort(function (a, b) { return a.n - b.n; });
    if (sq > lastN) { lastN = sq; }
    for (var j = 0; j < out.length; j++) { if (out[j].n > lastN) { lastN = out[j].n; } }
    if (out.length > 6) { out = out.slice(out.length - 6); }
    return out;
  }

  function render(prev, news) {
    root.setAttribute("data-phase", st.phase);
    root.setAttribute("data-role", st.me ? "player" : "watch");
    renderScore();
    renderBanner();
    renderLobby();
    renderHero();
    renderStage(false, news || [], prev);
    renderYard();
    renderFeed();
    renderQuit();
    renderBar();
    ui.gone.hidden = st.phase !== "done" || !chat.gone || !chat.had;
    drawChat();
  }

  function renderScore() {
    var ph = st.phase;
    var on = ph === "place" || ph === "battle" || (ph === "done" && players().length >= 2);
    ui.score.hidden = !on;
    if (!on) { return; }
    var ids = sideIds();
    fillChip(ui.chips[0], ids.a);
    fillChip(ui.chips[1], ids.b);
  }

  function fillChip(c, id) {
    var p = playerOf(id);
    c.root.hidden = !p;
    if (!p) { return; }
    var seat = seatOf(id);
    var ph = st.phase;
    c.root.setAttribute("data-seat", String(seat));
    c.ava.setAttribute("data-seat", String(seat));
    var name = nameOf(id);
    c.name.textContent = name;
    c.letter.textContent = letterOf(name);
    c.me.hidden = !isMe(id);
    c.root.classList.toggle("is-turn", ph === "battle" && st.turn === id);
    c.root.classList.toggle("is-win", ph === "done" && st.winner === id);
    if (photos[id] && c.photo !== photos[id]) {
      c.photo = photos[id];
      var old = c.ava.querySelector(".sb-img");
      if (old) { drop(old); }
      c.ava.appendChild(imgEl(photos[id]));
      c.ava.classList.add("has-img");
    }
    clear(c.pips);
    c.line.removeAttribute("data-tone");
    var label = name + (isMe(id) ? " (" + T.you + ")" : "");
    if (ph === "place") {
      c.pips.hidden = true;
      var ready = p.ready === true;
      c.line.textContent = ready ? T.oppReady : T.oppPlacing;
      c.line.setAttribute("data-tone", ready ? "ok" : "wait");
      c.root.classList.toggle("is-ready", ready);
      label += ": " + c.line.textContent;
    } else {
      c.root.classList.remove("is-ready");
      c.pips.hidden = false;
      var bd = boardOf(id);
      var gone = {};
      for (var i = 0; i < bd.ships.length; i++) {
        if (bd.ships[i].sunk) { gone[bd.ships[i].len] = (gone[bd.ships[i].len] || 0) + 1; }
      }
      var fl = fleetList();
      var afloat = typeof p.afloat === "number" ? p.afloat : fl.length;
      for (var k = 0; k < fl.length; k++) {
        var len = fl[k];
        var pip = el("span", "sb-pip");
        pip.style.setProperty("--l", String(len));
        if (gone[len] > 0) {
          gone[len]--;
          pip.classList.add("is-dead");
        }
        c.pips.appendChild(pip);
      }
      c.pips.setAttribute("aria-hidden", "true");
      var shots = typeof p.shots === "number" ? p.shots : 0;
      var hits = typeof p.hits === "number" ? p.hits : 0;
      var late = typeof p.late === "number" ? p.late : 0;
      if (ph === "battle" && late > 0) {
        c.line.textContent = T.lateTag + late + T.hitsMid + LATE_MAX;
        c.line.setAttribute("data-tone", "late");
      } else {
        c.line.textContent = T.hitsPre + hits + T.hitsMid + shots;
      }
      label += ", на\u00a0плаву " + afloat + " " + plural(afloat, T.shipForms) + ", " + c.line.textContent;
    }
    c.root.setAttribute("aria-label", label);
    c.root.setAttribute("role", "group");
  }

  function renderBanner() {
    var ph = st.phase;
    var b = ui.ban;
    b.hidden = ph === "done";
    if (ph === "done") { return; }
    var tone = ph;
    var title = "";
    var sub = "";
    if (ph === "lobby") {
      title = T.title;
      sub = T.room + st.id;
    } else if (ph === "place") {
      title = st.me ? T.placeTitle : T.placeWatch;
      if (!st.me) { sub = T.placeWatchSub; }
      else if (place.sent && place.dirty) { sub = T.placeDirty; }
      else if (place.sent) { sub = T.placeSent; }
      else if (placedCount() === FLEET.length) { sub = T.placeAll; }
      else { sub = T.placeHow; }
    } else if (ph === "battle") {
      var t = st.turn;
      if (st.me && t === st.me.id) {
        tone = "me";
        title = T.myShot;
        sub = T.myShotSub;
      } else {
        tone = st.me ? "them" : "seat" + Math.max(0, seatOf(t));
        title = T.theirPre + nameOf(t);
        sub = st.me ? T.theirSub : T.watchSub;
      }
    }
    b.setAttribute("data-tone", tone);
    b.setAttribute("data-seat", ph === "battle" ? String(Math.max(0, seatOf(st.turn))) : "0");
    if (ui.banT.textContent !== title) { ui.banT.textContent = title; }
    ui.banS.textContent = sub;
    var late = ph === "battle" && st.me ? lateOf(st.me.id) : 0;
    ui.late.hidden = !late;
    if (late) {
      var left = Math.max(1, LATE_MAX - late);
      ui.late.textContent = T.latePre + left + " " + plural(left, T.lateForms) + T.latePost;
    }
    ui.ring.root.setAttribute("aria-label", T.till[ph] || "");
  }

  function tick() {
    if (!st || !ui) { return; }
    if (chat.open) { chatClock(); }
    var due = typeof st.due === "number" ? st.due : 0;
    var on = due > 0 && st.phase !== "done";
    var r = ui.ring;
    r.root.hidden = !on;
    if (!on) { return; }
    var left = Math.max(0, due - now());
    var span = typeof st.span === "number" && st.span > 0 ? st.span : (SPAN[st.phase] || 30000);
    var p = clamp(1 - left / span, 0, 1);
    r.arc.setAttribute("stroke-dashoffset", (RING * p).toFixed(2));
    var secs = Math.ceil(left / 1000);
    var txt = st.phase === "battle" && secs < 100 ? String(secs) : fmt(left);
    if (r.time.textContent !== txt) {
      r.time.textContent = txt;
      r.sr.textContent = fmt(left) + " " + (T.till[st.phase] || "");
    }
    var low = st.phase !== "lobby" && left <= 10000 && left > 0;
    r.root.classList.toggle("is-low", low);
    if (low && myTurn()) {
      var k = st.turn + ":" + st.due;
      if (lowKey !== k) {
        lowKey = k;
        sound("low");
        haptic("note", "warning");
      }
    }
  }

  function renderLobby() {
    var box = ui.lobby;
    if (st.phase !== "lobby") {
      if (!box.hidden) { clear(box); box.hidden = true; ui.lobbySig = ""; }
      return;
    }
    box.hidden = false;
    var me = st.me;
    var list = players();
    var host = list[0] ? list[0].id : st.host;
    var inv = st.invite && typeof st.invite.id === "number" ? st.invite : null;
    var uid = myUid();
    var kind;
    if (me && st.host === me.id) { kind = "host"; }
    else if (list.length >= 2) { kind = "full"; }
    else if (inv && inv.id === uid) { kind = "called"; }
    else if (inv) { kind = "taken"; }
    else { kind = "open"; }
    var sig = kind + "|" + host + "|" + (inv ? inv.id + inv.name : "") + "|" + list.length + "|" + (photos[host] || "");
    if (ui.lobbySig === sig) { return; }
    ui.lobbySig = sig;
    clear(box);
    box.setAttribute("data-kind", kind);
    var radar = el("div", "sb-radar");
    radar.setAttribute("aria-hidden", "true");
    var rw = el("div", "sb-radar-w");
    rw.appendChild(el("span", "sb-radar-g"));
    rw.appendChild(el("span", "sb-sweep"));
    radar.appendChild(rw);
    var hb = el("div", "sb-blip is-host");
    hb.appendChild(avaEl(host, "is-blip"));
    hb.appendChild(el("span", "sb-blip-n", nameOf(host)));
    hb.appendChild(el("span", "sb-blip-k", T.host));
    radar.appendChild(hb);
    var vs = el("span", "sb-radar-vs");
    vs.appendChild(icon("sight"));
    radar.appendChild(vs);
    var sb = el("div", "sb-blip is-seek");
    var ping = el("span", "sb-ping");
    ping.appendChild(el("span", "sb-ping-r"));
    ping.appendChild(el("span", "sb-ping-r is-2"));
    if (inv) {
      ping.appendChild(el("span", "sb-ava-l", letterOf(inv.name || "")));
    } else {
      ping.appendChild(el("span", "sb-ping-q", "?"));
    }
    sb.appendChild(ping);
    sb.appendChild(el("span", "sb-blip-n", inv ? (inv.name || T.anon) : T.free));
    sb.appendChild(el("span", "sb-blip-k", inv ? T.invited : "\u00a0"));
    radar.appendChild(sb);
    box.appendChild(radar);
    var t;
    var s;
    if (kind === "host") {
      t = T.lobbyHost;
      s = inv ? T.lobbyOnlyPre + (inv.name || T.anon) + T.lobbyOnlyPost : T.lobbyAny;
    } else if (kind === "called") {
      t = T.lobbyMe;
      s = T.lobbyMeSub;
    } else if (kind === "taken") {
      t = T.lobbyTaken;
      s = T.lobbyOnlyPre + (inv.name || T.anon) + T.lobbyTakenPost;
    } else if (kind === "full") {
      t = T.lobbyFull;
      s = T.lobbyFullSub;
    } else {
      t = T.lobbyOpen;
      s = T.lobbyOpenSub;
    }
    var note = el("div", "sb-note");
    note.appendChild(el("h2", "sb-note-t", t));
    note.appendChild(el("p", "sb-note-s", s));
    box.appendChild(note);
    var rules = el("ul", "sb-rules");
    for (var i = 0; i < T.rules.length; i++) {
      var li = el("li", "sb-rule");
      li.appendChild(icon(T.rules[i][0]));
      li.appendChild(el("span", "", T.rules[i][1]));
      rules.appendChild(li);
    }
    box.appendChild(rules);
  }

  function renderHero() {
    var box = ui.hero;
    if (st.phase !== "done") {
      if (!box.hidden) { clear(box); box.hidden = true; ui.heroSig = ""; }
      return;
    }
    var sig = String(st.winner) + "|" + st.why + "|" + (st.me ? st.me.id : 0);
    box.hidden = false;
    if (ui.heroSig === sig) { return; }
    ui.heroSig = sig;
    clear(box);
    var w = st.winner;
    var why = st.why;
    var me = st.me;
    var res;
    var title;
    var sub;
    if (why === "lobby" || why === "host") {
      res = "closed";
      title = T.closed;
      sub = T.why[why] + ". " + T.newRoom;
    } else if (why === "idle" || !(typeof w === "number" && w > 0)) {
      res = "draw";
      title = T.draw;
      sub = T.why.idle;
    } else {
      var W = T.why[why] || T.why.fleet;
      var loser = 0;
      var list = players();
      for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id !== w) { loser = list[i].id; } }
      if (me && w === me.id) {
        res = "won";
        title = T.win;
        sub = W.won;
      } else if (me) {
        res = "lost";
        title = T.lose;
        sub = W.lost;
      } else {
        res = "watch";
        title = T.winOf + nameOf(w);
        sub = nameOf(loser) + W.watch;
      }
    }
    box.setAttribute("data-res", res);
    var mark = el("div", "sb-hero-mark");
    mark.setAttribute("aria-hidden", "true");
    if (res === "won" || res === "watch") {
      mark.appendChild(el("span", "sb-hero-glow"));
      mark.appendChild(shipSvg(4, "h", "is-hero"));
    } else if (res === "lost") {
      mark.appendChild(shipSvg(4, "h", "is-hero is-sunk"));
      mark.appendChild(el("span", "sb-hero-bub"));
      mark.appendChild(el("span", "sb-hero-bub is-2"));
      mark.appendChild(el("span", "sb-hero-bub is-3"));
    } else {
      mark.appendChild(icon(res === "closed" ? "anchor" : "wave"));
    }
    if (res === "watch" && seatOf(w) >= 0) { box.setAttribute("data-seat", String(seatOf(w))); }
    box.appendChild(mark);
    box.appendChild(el("h1", "sb-hero-t", title));
    box.appendChild(el("p", "sb-hero-s", sub));
  }

  function hasBoards() {
    if (!st || !st.boards || typeof st.boards !== "object") { return false; }
    var ids = sideIds();
    return !!(ids.a && ids.b && st.boards[String(ids.a)] && st.boards[String(ids.b)]);
  }

  function isPair() {
    var ph = st.phase;
    if (ph === "done") { return true; }
    if (ph === "place") { return !st.me; }
    if (ph === "battle") { return wide(); }
    return false;
  }
  function wide() {
    var w = ui && ui.col ? ui.col.clientWidth : 0;
    return w >= 540;
  }

  function desiredView() {
    if (st.phase !== "battle") { return "a"; }
    var ids = sideIds();
    var base = st.turn === ids.a ? "b" : "a";
    if (peek) { base = base === "a" ? "b" : "a"; }
    return base;
  }

  function renderStage(user, news, prev) {
    var ph = st.phase;
    var show = ph === "place" || ph === "battle" || (ph === "done" && hasBoards());
    ui.stage.hidden = !show;
    if (!show) { return; }
    var ids = sideIds();
    var pair = isPair();
    var solo = ph === "place" && !!st.me;
    var want = desiredView();
    var duo = !pair && !solo;
    if (news && news.length && duo) {
      holdUntil = Date.now() + (calm ? 700 : Math.min(2400, 1100 + (news.length - 1) * 420));
    }
    paintBoards(ids, news || [], prev);
    var animate = duo && ui.stageMode === "duo" && !!view && want !== view;
    if (!user && animate && Date.now() < holdUntil) {
      arrange(view, pair, solo, false);
      window.clearTimeout(holdTimer);
      holdTimer = later(function () {
        holdTimer = 0;
        if (!ui || !st || ui.stage.hidden) { return; }
        var p2 = isPair();
        var s2 = st.phase === "place" && !!st.me;
        arrange(desiredView(), p2, s2, !p2 && !s2 && ui.stageMode === "duo");
      }, Math.max(0, holdUntil - Date.now()));
      return;
    }
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    arrange(want, pair, solo, animate);
  }

  function arrange(v, pair, solo, animate) {
    var A = ui.A;
    var B = ui.B;
    var mode = pair ? "pair" : solo ? "solo" : "duo";
    var changed = ui.stageMode !== mode || view !== v;
    var before = null;
    if (animate && changed && !calm && mode === "duo" && ui.stageMode === "duo") {
      before = { a: A.root.getBoundingClientRect(), b: B.root.getBoundingClientRect() };
    }
    ui.stageMode = mode;
    view = v;
    ui.stage.setAttribute("data-mode", mode);
    ui.stage.classList.toggle("is-pair", pair);
    if (pair) {
      if (A.root.parentNode !== ui.main || ui.main.firstChild !== A.root) { ui.main.appendChild(A.root); }
      if (B.root.parentNode !== ui.main || A.root.nextSibling !== B.root) { ui.main.appendChild(B.root); }
      B.root.hidden = false;
      ui.under.hidden = st.phase !== "battle";
      ui.side.hidden = true;
    } else if (solo) {
      if (A.root.parentNode !== ui.main) { ui.main.appendChild(A.root); }
      drop(B.root);
      ui.under.hidden = true;
    } else {
      var big = v === "a" ? A : B;
      var small = v === "a" ? B : A;
      if (big.root.parentNode !== ui.main) { ui.main.appendChild(big.root); }
      if (small.root.parentNode !== ui.side) { ui.side.appendChild(small.root); }
      B.root.hidden = false;
      ui.under.hidden = false;
      ui.side.hidden = false;
    }
    A.root.classList.toggle("is-big", !pair && (solo || v === "a"));
    B.root.classList.toggle("is-big", !pair && !solo && v === "b");
    A.root.classList.toggle("is-mini", !pair && !solo && v === "b");
    B.root.classList.toggle("is-mini", !pair && !solo && v === "a");
    A.root.classList.toggle("is-half", pair);
    B.root.classList.toggle("is-half", pair);
    layout();
    paintFocus();
    if (before) {
      swapAt = Date.now();
      flip(A, before.a);
      flip(B, before.b);
      sound("rotate");
    }
  }

  function flip(b, r0) {
    var r1 = b.root.getBoundingClientRect();
    if (!r1.width || !r0.width) { return; }
    var s = r0.width / r1.width;
    var dx = r0.left - r1.left;
    var dy = r0.top - r1.top;
    b.root.classList.remove("is-flip");
    b.root.style.transformOrigin = "0 0";
    b.root.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + s.toFixed(4) + ")";
    b.root.getBoundingClientRect();
    raf(function () {
      b.root.classList.add("is-flip");
      b.root.style.transform = "";
      later(function () {
        b.root.classList.remove("is-flip");
        b.root.style.transformOrigin = "";
      }, 640);
    });
  }

  function layout() {
    if (!ui || !st || ui.stage.hidden) { return; }
    var w = ui.col.clientWidth;
    if (!w) { return; }
    var mode = ui.stageMode;
    var A = ui.A;
    var B = ui.B;
    if (mode === "pair") {
      var gap = w >= 480 ? 18 : 12;
      var cell = Math.floor((w - gap - 2 * LAB) / 20);
      var lab = cell >= 19;
      if (!lab) { cell = Math.floor((w - gap) / 20); }
      cell = clamp(cell, 10, 40);
      setCell(A, cell, lab);
      setCell(B, cell, lab);
      ui.stage.style.setProperty("--gap", gap + "px");
    } else {
      var big = clamp(Math.floor((w - LAB - 1) / 10), 18, 46);
      var mini = clamp(Math.floor(w * 0.3 / 10), 9, 13);
      var bigB = mode === "solo" || view === "a" ? A : B;
      var smallB = bigB === A ? B : A;
      setCell(bigB, big, true);
      setCell(smallB, mini, false);
    }
    var yc = clamp(Math.round(A.cell * 0.62), 14, 28);
    ui.yard.style.setProperty("--yc", yc + "px");
  }
  function setCell(b, px, lab) {
    b.cell = px;
    b.root.style.setProperty("--cell", px + "px");
    b.root.classList.toggle("has-lab", !!lab);
  }

  function paintBoards(ids, news, prev) {
    var ph = st.phase;
    var delays = newsDelays(news);
    var A = ui.A;
    var B = ui.B;
    if (ph === "place" && st.me) {
      setMode(A, "place");
      A.id = ids.a;
      paintCells(A, EMPTY, [], null);
      paintPlace();
      capOf(A, ids.a);
      return;
    }
    var me = st.me;
    var hunt = ph === "battle" && !!me && st.turn === me.id;
    if (ph === "done") {
      setMode(A, "end");
      setMode(B, "end");
    } else if (ph === "place" || !me) {
      setMode(A, "watch");
      setMode(B, "watch");
    } else {
      setMode(A, "own");
      setMode(B, hunt ? "hunt" : "foe");
    }
    var live = !!prev && prev.phase === "battle" && (ph === "battle" || ph === "done");
    var reveal = !!prev && prev.phase === "battle" && ph === "done";
    var dA = boardOf(ids.a);
    var dB = boardOf(ids.b);
    A.id = ids.a;
    B.id = ids.b;
    paintCells(A, dA.cells, dA.ships, live ? delays : null);
    paintCells(B, dB.cells, dB.ships, live ? delays : null);
    paintShips(A, dA.ships, live, reveal);
    paintShips(B, dB.ships, live, reveal);
    capOf(A, ids.a);
    capOf(B, ids.b);
    for (var i = 0; i < news.length; i++) { play(news[i], i); }
  }

  function paintFocus() {
    var ph = st.phase;
    var A = ui.A;
    var B = ui.B;
    var me = st.me;
    if (ph === "place" && me) { return; }
    for (var k = 0; k < 2; k++) {
      var b = k ? B : A;
      var mini = b.root.classList.contains("is-mini");
      b.peekBtn.hidden = !mini || ph !== "battle";
      if (mini) {
        var lbl = me ? (b === A ? T.showOwn : T.showFoe) : T.showBoardOf + nameOf(b.id);
        b.peekBtn.setAttribute("aria-label", lbl);
      }
      b.sweep.hidden = !(b.mode === "hunt" && !mini);
      var focusable = b.mode === "hunt" && !mini;
      for (var i = 0; i < 100; i++) {
        var c = b.cells[i];
        var can = focusable && b.cellsStr.charAt(i) === ".";
        c.tabIndex = focusable && i === b.focusI ? 0 : -1;
        c.classList.toggle("is-can", can);
        c.setAttribute("aria-disabled", can && !busy ? "false" : "true");
      }
      if (focusable && b.cellsStr.charAt(b.focusI) !== ".") {
        var f = firstOpen(b, b.focusI);
        if (f >= 0) {
          b.cells[b.focusI].tabIndex = -1;
          b.focusI = f;
          b.cells[f].tabIndex = 0;
        }
      }
      b.cellsL.setAttribute("aria-hidden", mini ? "true" : "false");
    }
    ui.stage.classList.toggle("is-busy", busy && busyAct === "shoot");
  }

  function firstOpen(b, from) {
    for (var k = 0; k < 100; k++) {
      var i = (from + k) % 100;
      if (b.cellsStr.charAt(i) === ".") { return i; }
    }
    return -1;
  }

  function setMode(b, m) {
    if (b.mode === m) { return; }
    var wasPlace = b.mode === "place";
    b.mode = m;
    b.root.setAttribute("data-mode", m);
    if (wasPlace || m === "place") {
      clear(b.shipsL);
      b.placeEls = {};
      b.shipSig = "";
      b.sunkKeys = {};
    }
  }

  function capOf(b, id) {
    var me = st.me;
    var ph = st.phase;
    clear(b.capAva);
    var own = !!me && id === me.id;
    var seat = seatOf(id);
    b.root.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    if (id) { b.capAva.appendChild(avaEl(id, "is-cap")); }
    b.capT.textContent = own ? T.ownBoard : id ? nameOf(id) : "";
    b.capK.textContent = !own && me && ph !== "done" ? T.foeBoard : "";
    var label = own ? T.ownBoard : (id ? nameOf(id) : "") + (me && !own ? ", " + T.foeBoard : "");
    b.cellsL.setAttribute("aria-label", label);
    var p = playerOf(id);
    if (ph === "done" && p) {
      var shots = typeof p.shots === "number" ? p.shots : 0;
      var hits = typeof p.hits === "number" ? p.hits : 0;
      var acc = shots ? Math.round(hits * 100 / shots) : 0;
      b.stat.textContent = T.acc + acc + "%, " + shots + " " + plural(shots, T.shotForms);
      b.stat.hidden = false;
    } else {
      b.stat.hidden = true;
    }
  }

  function sunkSet(ships) {
    var set = {};
    for (var i = 0; i < ships.length; i++) {
      if (!ships[i].sunk) { continue; }
      var cs = shipCells(ships[i]);
      for (var k = 0; k < cs.length; k++) { set[cs[k]] = true; }
    }
    return set;
  }
  function shipSet(ships) {
    var set = {};
    for (var i = 0; i < ships.length; i++) {
      var cs = shipCells(ships[i]);
      for (var k = 0; k < cs.length; k++) { set[cs[k]] = true; }
    }
    return set;
  }

  function newsDelays(news) {
    var out = { cells: {}, sunk: [] };
    for (var i = 0; i < news.length; i++) {
      var e = news[i];
      var d = i * 0.42;
      out.cells[e.cell] = d + (e.res === "miss" ? 0.12 : 0.2);
      if (e.res === "sunk") { out.sunk.push({ cell: e.cell, d: d, by: e.by }); }
    }
    return out;
  }

  function paintCells(b, cells, ships, delays) {
    var prevStr = b.cellsStr;
    var sameBoard = b.cellsId === b.id && prevStr.length === 100;
    var sunk = sunkSet(ships);
    var has = shipSet(ships);
    var news = [];
    for (var i = 0; i < 100; i++) {
      var ch = cells.charAt(i) || ".";
      var s = ch === "x" && sunk[i] ? "s" : ch;
      var c = b.cells[i];
      var was = c.getAttribute("data-s");
      var ship = !!has[i];
      if (was !== s || c.classList.contains("has-ship") !== ship) {
        c.setAttribute("data-s", s);
        c.classList.toggle("has-ship", ship);
        var lbl = cellName(i);
        var extra = T.cellAria[s] || (ship ? T.shipCell : "");
        c.setAttribute("aria-label", extra ? lbl + ", " + extra : lbl);
        if (delays && sameBoard && prevStr.charAt(i) !== ch && ch !== ".") {
          var d = delays.cells[i];
          if (d == null) { d = waveDelay(i, delays); }
          if (d == null) { d = 0; }
          c.style.setProperty("--d", d.toFixed(2) + "s");
          c.classList.add("is-new");
          news.push(c);
        }
      }
    }
    b.cellsStr = cells;
    b.cellsId = b.id;
    if (news.length) {
      later(function () {
        for (var k = 0; k < news.length; k++) { news[k].classList.remove("is-new"); }
      }, 3400);
    }
  }

  function waveDelay(i, delays) {
    var best = null;
    var r = Math.floor(i / N);
    var c = i % N;
    for (var k = 0; k < delays.sunk.length; k++) {
      var s = delays.sunk[k];
      var dr = Math.abs(Math.floor(s.cell / N) - r);
      var dc = Math.abs(s.cell % N - c);
      var dist = Math.max(dr, dc);
      var d = s.d + 0.55 + dist * 0.07;
      if (best === null || d < best) { best = d; }
    }
    return best;
  }

  function shipKey(s) {
    return s.r + "," + s.c + "," + s.len + "," + s.dir;
  }

  function paintShips(b, ships, live, reveal) {
    var parts = [b.id];
    for (var i = 0; i < ships.length; i++) { parts.push(shipKey(ships[i]) + (ships[i].sunk ? "s" : "")); }
    var sig = parts.join("|");
    if (sig === b.shipSig) { return; }
    var first = b.shipSig === "" || b.shipSigId !== b.id;
    var before = b.sunkKeys || {};
    var seen = b.allKeys || {};
    clear(b.shipsL);
    var keys = {};
    var all = {};
    var shown = 0;
    for (var j = 0; j < ships.length; j++) {
      var s = ships[j];
      var k = shipKey(s);
      all[k] = true;
      var e = el("span", "sb-ship" + (s.sunk ? " is-sunk" : ""));
      e.appendChild(shipSvg(s.len, s.dir, s.sunk ? "is-sunk" : ""));
      pos(e, s);
      if (s.sunk) {
        keys[k] = true;
        if (!first && live && !before[k]) {
          e.classList.add("is-new");
          e.style.setProperty("--d", "0.3s");
        }
      } else if (!first && reveal && !seen[k]) {
        e.classList.add("is-reveal");
        e.style.setProperty("--d", (0.5 + shown * 0.09).toFixed(2) + "s");
        shown++;
      }
      b.shipsL.appendChild(e);
    }
    if (!first) {
      later(function () {
        var list = b.shipsL.querySelectorAll(".is-new, .is-reveal");
        for (var q = 0; q < list.length; q++) { list[q].classList.remove("is-new", "is-reveal"); }
      }, 3200);
    }
    b.sunkKeys = keys;
    b.allKeys = all;
    b.shipSig = sig;
    b.shipSigId = b.id;
  }

  function pos(e, s) {
    e.style.setProperty("--r", String(s.r));
    e.style.setProperty("--c", String(s.c));
    e.style.setProperty("--w", String(s.dir === "h" ? s.len : 1));
    e.style.setProperty("--h", String(s.dir === "v" ? s.len : 1));
    e.setAttribute("data-dir", s.dir);
    e.setAttribute("data-len", String(s.len));
  }

  function boardFor(id) {
    if (!ui) { return null; }
    if (ui.A.id === id) { return ui.A; }
    if (ui.B.id === id) { return ui.B; }
    return null;
  }

  function play(e, k) {
    var ids = sideIds();
    var target = e.by === ids.a ? ids.b : ids.a;
    var b = boardFor(target);
    if (!b) { return; }
    var d = k * 420;
    later(function () {
      if (!ui) { return; }
      if (e.res === "miss") { fxAt(b, e.cell, "miss"); }
      else { fxAt(b, e.cell, e.res === "sunk" ? "sunk" : "hit"); }
      var mineHit = !!st && !!st.me && target === st.me.id;
      var mineShot = !!st && !!st.me && e.by === st.me.id;
      if (e.res === "miss") {
        sound("splash");
        if (mineShot || mineHit) { haptic("impact", "light"); }
      } else if (e.res === "hit") {
        sound("hit");
        if (mineHit) { haptic("impact", "heavy"); }
        else if (mineShot) { haptic("impact", "medium"); }
      } else {
        sound("sunk");
        if (mineHit) { haptic("note", "error"); }
        else if (mineShot) { haptic("note", "success"); }
      }
    }, d);
  }

  function fxAt(b, i, kind) {
    if (calm) { return; }
    var f = el("span", "sb-x sb-x-" + kind);
    f.style.setProperty("--r", String(Math.floor(i / N)));
    f.style.setProperty("--c", String(i % N));
    if (kind === "miss") {
      f.appendChild(el("span", "sb-x-ring"));
      f.appendChild(el("span", "sb-x-ring is-2"));
      f.appendChild(el("span", "sb-x-ring is-3"));
      f.appendChild(el("span", "sb-x-drop"));
    } else if (kind === "lock") {
      f.appendChild(el("span", "sb-x-br"));
    } else if (kind === "rise") {
      f.appendChild(el("span", "sb-x-ring"));
      f.appendChild(el("span", "sb-x-ring is-2"));
    } else {
      f.appendChild(el("span", "sb-x-flash"));
      for (var k = 0; k < 6; k++) {
        var sp = el("span", "sb-x-spark");
        sp.style.setProperty("--a", (k * 60 + 15) + "deg");
        f.appendChild(sp);
      }
      f.appendChild(el("span", "sb-x-smoke"));
      f.appendChild(el("span", "sb-x-smoke is-2"));
      if (kind === "sunk") { f.appendChild(el("span", "sb-x-wave")); }
    }
    b.fx.appendChild(f);
    later(function () { drop(f); }, kind === "sunk" ? 2200 : 1700);
  }

  function renderFeed() {
    var box = ui.feed;
    var on = st.phase === "battle";
    box.hidden = !on;
    if (!on) { return; }
    var log = Array.isArray(st.log) ? st.log.slice() : [];
    log.sort(function (a, b) { return (b && b.n || 0) - (a && a.n || 0); });
    var sig = "";
    for (var s = 0; s < log.length && s < 3; s++) { sig += log[s].n + log[s].res + ";"; }
    sig += "|" + (st.me ? st.me.id : 0);
    if (ui.feedSig === sig) { return; }
    ui.feedSig = sig;
    clear(box);
    box.appendChild(el("h2", "sb-feed-t", T.feed));
    var list = el("ol", "sb-feed-l");
    var n = 0;
    for (var i = 0; i < log.length && n < 3; i++) {
      var e = log[i];
      if (!e || typeof e.cell !== "number" || typeof e.n !== "number") { continue; }
      var li = el("li", "sb-fd");
      li.setAttribute("data-res", e.res);
      li.setAttribute("data-seat", String(Math.max(0, seatOf(e.by))));
      var who = el("span", "sb-fd-w", isMe(e.by) ? T.youCap : nameOf(e.by));
      li.appendChild(who);
      li.appendChild(el("span", "sb-fd-c", cellName(e.cell)));
      li.appendChild(el("span", "sb-fd-r", T.res[e.res] || ""));
      if (e.auto) { li.appendChild(el("span", "sb-fd-a", T.auto)); }
      list.appendChild(li);
      n++;
    }
    if (!n) { box.appendChild(el("p", "sb-feed-none", T.feedNone)); }
    else { box.appendChild(list); }
  }

  function renderQuit() {
    var me = st.me;
    var q = ui.quit;
    var kind = "";
    if (me && st.phase === "lobby" && st.host === me.id) { kind = "close"; }
    else if (me && (st.phase === "place" || st.phase === "battle")) { kind = "give"; }
    q.hidden = !kind;
    q.disabled = busy;
    if ((q.getAttribute("data-act") || "") !== kind) {
      q.setAttribute("data-act", kind);
      clear(q);
      if (kind) {
        q.appendChild(icon(kind === "give" ? "flag" : "close"));
        q.appendChild(el("span", "", kind === "give" ? T.giveUp : T.closeRoom));
      }
    }
  }

  function onQuit() {
    var k = ui.quit.getAttribute("data-act");
    if (busy || !k) { return; }
    haptic("impact", "light");
    if (k === "give") {
      dialog(T.giveAsk, T.giveSub, T.giveYes, "flag", function () { send({ act: "leave" }); });
    } else {
      dialog(T.closeAsk, T.closeSub, T.closeYes, "close", function () { send({ act: "leave" }); });
    }
  }

  function mainBtn(text, cls) {
    var b = btn("sb-btn sb-btn-main" + (cls ? " " + cls : ""));
    b.appendChild(el("span", "sb-btn-t", text));
    return b;
  }

  function renderBar() {
    var bar = ui.bar;
    if (drag) { return; }
    clear(bar);
    var me = st.me;
    var ph = st.phase;
    if (ph === "lobby") {
      if (!me) {
        var list = players();
        var inv = st.invite && typeof st.invite.id === "number" ? st.invite : null;
        var j = mainBtn(T.join);
        j.setAttribute("data-act", "join");
        j.disabled = busy || list.length >= 2 || (!!inv && inv.id !== myUid());
        j.addEventListener("click", function () {
          haptic("impact", "medium");
          send({ act: "join" });
        });
        bar.appendChild(j);
      }
    } else if (ph === "place") {
      if (me) {
        var r = btn("sb-btn sb-btn-ghost");
        r.setAttribute("data-act", "random");
        r.appendChild(icon("shuffle"));
        r.appendChild(el("span", "sb-btn-t", T.random));
        r.disabled = busy;
        r.addEventListener("click", shuffleFleet);
        bar.appendChild(r);
        var n = placedCount();
        var left = FLEET.length - n;
        var text = left > 0 ? T.morePre + left + " " + plural(left, T.shipForms) : place.sent && !place.dirty ? T.sent : place.sent ? T.resend : T.ready;
        var g = mainBtn(text, place.sent && !place.dirty ? "is-sent" : "");
        g.setAttribute("data-act", "ready");
        g.disabled = busy || left > 0 || (place.sent && !place.dirty);
        if (place.sent && !place.dirty) { g.insertBefore(icon("check"), g.firstChild); }
        if (busy && busyAct === "place") { g.classList.add("is-busy"); }
        g.addEventListener("click", sendFleet);
        bar.appendChild(g);
      }
    } else if (ph === "done") {
      if (inTelegram()) {
        var x = mainBtn(T.close);
        x.setAttribute("data-act", "close");
        x.addEventListener("click", closeApp);
        bar.appendChild(x);
      }
    }
    bar.hidden = !bar.firstChild;
    renderDock();
  }

  function dialog(title, text, yesText, ico, onYes) {
    closeDialog();
    var back = el("div", "sb-dlg");
    var card = el("div", "sb-dlg-card");
    card.setAttribute("role", "alertdialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "sb-dlg-t");
    card.setAttribute("aria-describedby", "sb-dlg-s");
    var mk = el("span", "sb-dlg-i");
    mk.appendChild(icon(ico));
    card.appendChild(mk);
    var t = el("h2", "sb-dlg-t", title);
    t.id = "sb-dlg-t";
    card.appendChild(t);
    var p = el("p", "sb-dlg-s", text);
    p.id = "sb-dlg-s";
    card.appendChild(p);
    var row = el("div", "sb-dlg-btns");
    var no = btn("sb-btn sb-btn-ghost", T.cancel);
    no.setAttribute("data-act", "no");
    var yes = btn("sb-btn sb-btn-danger", yesText);
    yes.setAttribute("data-act", "yes");
    var prevFocus = document.activeElement;
    var d = { back: back, onKey: null, prev: prevFocus };
    function close() {
      if (dlg !== d) { return; }
      closeDialog();
    }
    d.onKey = function (e) {
      if (e.key === "Escape") { close(); return; }
      if (e.key === "Tab") {
        e.preventDefault();
        (document.activeElement === no ? yes : no).focus();
      }
    };
    no.addEventListener("click", close);
    yes.addEventListener("click", function () {
      close();
      haptic("impact", "heavy");
      onYes();
    });
    back.addEventListener("click", function (e) { if (e.target === back) { close(); } });
    document.addEventListener("keydown", d.onKey);
    row.appendChild(no);
    row.appendChild(yes);
    card.appendChild(row);
    back.appendChild(card);
    root.appendChild(back);
    dlg = d;
    call(function () { no.focus({ preventScroll: true }); });
  }

  function closeDialog() {
    if (!dlg) { return; }
    var d = dlg;
    dlg = null;
    document.removeEventListener("keydown", d.onKey);
    drop(d.back);
    if (d.prev && d.prev.focus && document.body.contains(d.prev)) { call(function () { d.prev.focus({ preventScroll: true }); }); }
  }

  function errText(code) {
    return T.err[code] || T.fail;
  }

  function toast(text) {
    if (!ui) { return; }
    ui.toast.textContent = text;
    ui.toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = later(function () { if (ui) { ui.toast.classList.remove("is-on"); } }, 2600);
  }

  function net(on) {
    if (ui && ui.net) { ui.net.classList.toggle("is-on", !!on); }
  }

  function send(body, after) {
    if (busy || !st) { return; }
    busy = true;
    busyAct = body.act || "";
    if (ui && st) {
      renderBar();
      renderQuit();
      if (st.phase === "battle") { paintFocus(); }
    }
    actSeq = ++seq;
    window.clearTimeout(pollTimer);
    post(body).then(function (res) {
      var h = classify(res);
      busy = false;
      busyAct = "";
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        if (after) { after(); }
        adopt(h.state, true);
        if (body.act === "join" || body.act === "place") { sound("ready"); haptic("note", "success"); }
      } else if (h.state) {
        if (body.act === "place" && h.code === "fleet") { place.dirty = true; }
        adopt(h.state, true);
        toast(h.rate ? T.rate : errText(h.code));
        haptic("note", "error");
      } else {
        toast(h.rate ? T.rate : T.fail);
        haptic("note", "error");
      }
      if (ui && st) { renderBar(); renderQuit(); if (st.phase === "battle") { paintFocus(); } }
      schedule(POLL);
    }, function () {
      busy = false;
      busyAct = "";
      if (ui && st) { renderBar(); renderQuit(); if (st.phase === "battle") { paintFocus(); } }
      toast(T.fail);
      haptic("note", "error");
      schedule(POLL);
    });
  }

  function schedule(ms) {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
    if (stopped) { return; }
    pollTimer = later(poll, ms);
  }

  function backoff() {
    return Math.min(15000, 1000 * Math.pow(2, Math.min(fails, 4)));
  }

  function poll() {
    pollTimer = 0;
    if (stopped) { return; }
    if (document.visibilityState === "hidden") { return; }
    if (busy || inflight) { schedule(POLL); return; }
    inflight = true;
    var my = ++seq;
    post({}).then(function (res) {
      inflight = false;
      if (stopped) { return; }
      if (busy || my < actSeq) { schedule(POLL); return; }
      var h = classify(res);
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state, false);
        schedule(POLL);
        return;
      }
      if (h.rate) { schedule(6000); return; }
      fails++;
      net(fails > 1);
      if (!ui && fails > 1) { skelNet(); }
      schedule(backoff());
    }, function () {
      inflight = false;
      if (stopped) { return; }
      fails++;
      net(fails > 1);
      if (!ui && fails > 1) { skelNet(); }
      schedule(backoff());
    });
  }

  function skelNet() {
    if (root.querySelector(".sb-net")) { return; }
    var n = el("div", "sb-net is-on");
    n.setAttribute("role", "status");
    n.appendChild(icon("wifi"));
    n.appendChild(el("span", "", T.net));
    root.appendChild(n);
  }

  function wake() {
    if (stopped || document.visibilityState === "hidden") { return; }
    window.clearTimeout(pollTimer);
    poll();
    tick();
  }

  function onCell(b, i) {
    if (!st || st.phase !== "battle" || b.mode !== "hunt" || b.root.classList.contains("is-mini")) { return; }
    if (busy || !myTurn()) { return; }
    if (b.cellsStr.charAt(i) !== ".") {
      haptic("note", "warning");
      return;
    }
    b.cells[b.focusI].tabIndex = -1;
    b.focusI = i;
    b.cells[i].tabIndex = 0;
    fxAt(b, i, "lock");
    b.cells[i].classList.add("is-aim");
    later(function () { b.cells[i].classList.remove("is-aim"); }, 1200);
    sound("fire");
    haptic("impact", "medium");
    send({ act: "shoot", cell: i });
  }

  function cellKey(b, e) {
    if (b.mode !== "hunt") { return; }
    var i = b.focusI;
    var r = Math.floor(i / N);
    var c = i % N;
    var k = e.key;
    if (k === "ArrowLeft") { c = Math.max(0, c - 1); }
    else if (k === "ArrowRight") { c = Math.min(N - 1, c + 1); }
    else if (k === "ArrowUp") { r = Math.max(0, r - 1); }
    else if (k === "ArrowDown") { r = Math.min(N - 1, r + 1); }
    else if (k === "Home") { c = 0; }
    else if (k === "End") { c = N - 1; }
    else { return; }
    e.preventDefault();
    var j = r * N + c;
    b.cells[i].tabIndex = -1;
    b.focusI = j;
    b.cells[j].tabIndex = 0;
    call(function () { b.cells[j].focus({ preventScroll: true }); });
  }

  function turnPing(prev, news) {
    if (!myTurn()) { return; }
    if (prev && prev.phase === "battle" && prev.turn === st.me.id) { return; }
    var d = news && news.length ? Math.min(2400, 1100 + (news.length - 1) * 420) : toss ? 3200 : 150;
    later(function () {
      if (!myTurn()) { return; }
      sound("ping");
      haptic("impact", "rigid");
    }, calm ? 200 : d);
  }

  function maybeToss(prev) {
    if (tossSeen || !st || st.phase !== "battle") { return; }
    tossSeen = true;
    if (load("sb-toss-" + gameId)) { return; }
    store("sb-toss-" + gameId, "1");
    var fresh = (!!prev && prev.phase === "place") || (typeof st.seq === "number" ? st.seq : 0) === 0;
    if (!fresh || typeof st.first !== "number" || players().length < 2) { return; }
    openToss();
  }

  function openToss() {
    var list = players();
    var first = st.first;
    var fs = seatOf(first);
    if (fs < 0) { return; }
    var box = el("div", "sb-toss");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "sb-toss-t");
    var card = el("div", "sb-toss-card");
    var t = el("h2", "sb-toss-t", T.tossT);
    t.id = "sb-toss-t";
    card.appendChild(t);
    var coin = el("div", "sb-coin");
    coin.setAttribute("aria-hidden", "true");
    var inner = el("div", "sb-coin-in");
    inner.classList.add(fs === 0 ? "is-a" : "is-b");
    for (var i = 0; i < 2; i++) {
      var face = el("div", "sb-coin-f is-" + (i ? "b" : "a"));
      face.setAttribute("data-seat", String(i));
      if (list[i]) { face.appendChild(avaEl(list[i].id, "is-coin")); }
      inner.appendChild(face);
    }
    coin.appendChild(inner);
    card.appendChild(coin);
    var res = el("p", "sb-toss-r", isMe(first) ? T.tossMe : T.tossPre + nameOf(first));
    res.setAttribute("data-seat", String(fs));
    card.appendChild(res);
    var go = btn("sb-btn sb-btn-main sb-toss-go", T.tossGo);
    go.addEventListener("click", function () {
      haptic("impact", "light");
      closeToss();
    });
    card.appendChild(go);
    box.appendChild(card);
    box.addEventListener("click", function (e) { if (e.target === box) { closeToss(); } });
    var tt = { box: box, timers: [], prev: document.activeElement, onKey: null };
    tt.onKey = function (e) { if (e.key === "Escape") { closeToss(); } };
    document.addEventListener("keydown", tt.onKey);
    toss = tt;
    root.appendChild(box);
    if (calm) {
      box.classList.add("is-landed", "is-still");
      tt.timers.push(later(closeToss, 2400));
    } else {
      sound("flip");
      tt.timers.push(later(function () {
        if (toss !== tt) { return; }
        box.classList.add("is-landed");
        sound("coin");
        haptic("impact", "heavy");
      }, 1450));
      tt.timers.push(later(closeToss, 3800));
    }
    call(function () { go.focus({ preventScroll: true }); });
  }

  function closeToss() {
    if (!toss) { return; }
    var t = toss;
    toss = null;
    for (var i = 0; i < t.timers.length; i++) { window.clearTimeout(t.timers[i]); }
    document.removeEventListener("keydown", t.onKey);
    if (calm) {
      drop(t.box);
    } else {
      t.box.classList.add("is-out");
      later(function () { drop(t.box); }, 260);
    }
  }

  function placedCount() {
    var n = 0;
    for (var i = 0; i < place.ships.length; i++) { if (place.ships[i].on) { n++; } }
    return n;
  }
  function blankFleet() {
    var out = [];
    for (var k = 0; k < FLEET.length; k++) { out.push({ k: k, len: FLEET[k], r: 0, c: 0, dir: "h", on: false }); }
    return out;
  }
  function applyShips(list) {
    var fleet = blankFleet();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!validShip(s)) { continue; }
      for (var k = 0; k < fleet.length; k++) {
        if (!fleet[k].on && fleet[k].len === s.len) {
          fleet[k].r = s.r;
          fleet[k].c = s.c;
          fleet[k].dir = s.dir;
          fleet[k].on = true;
          break;
        }
      }
    }
    place.ships = fleet;
  }
  function saveFleet() {
    var out = [];
    for (var i = 0; i < place.ships.length; i++) {
      var s = place.ships[i];
      if (s.on) { out.push({ r: s.r, c: s.c, len: s.len, dir: s.dir }); }
    }
    store("sb-fleet-" + gameId, JSON.stringify(out));
  }
  function loadFleet() {
    var j = null;
    try { j = JSON.parse(load("sb-fleet-" + gameId) || "null"); } catch (e) { j = null; }
    return Array.isArray(j) ? j : null;
  }
  function syncPlace() {
    if (!st || st.phase !== "place" || !st.me) { return; }
    var mine = playerOf(st.me.id);
    var srv = boardOf(st.me.id).ships;
    var ready = !!(mine && mine.ready);
    if (!place.init || place.game !== gameId) {
      place.init = true;
      place.game = gameId;
      place.ships = blankFleet();
      place.dirty = false;
      place.sent = false;
      if (ready && srv.length === FLEET.length) {
        applyShips(srv);
        place.sent = true;
      } else {
        var saved = loadFleet();
        if (saved) {
          applyShips(saved);
          if (!fleetOk()) { place.ships = blankFleet(); }
        }
      }
      return;
    }
    if (ready && !drag) {
      if (!place.sent) { place.sent = true; place.dirty = false; }
      if (!place.dirty && srv.length === FLEET.length) { applyShips(srv); }
    }
    if (!ready && place.sent && !busy) {
      place.sent = false;
      place.dirty = false;
    }
  }
  function fleetOk() {
    for (var k = 0; k < place.ships.length; k++) {
      var s = place.ships[k];
      if (s.on && !fits(k, s.r, s.c, s.dir)) { return false; }
    }
    return true;
  }
  function canPlace() {
    return !!(st && st.phase === "place" && st.me && ui && !busy);
  }
  function blocked(skip) {
    var occ = [];
    for (var k = 0; k < place.ships.length; k++) {
      var s = place.ships[k];
      if (!s.on || k === skip) { continue; }
      var cs = shipCells(s);
      for (var i = 0; i < cs.length; i++) {
        var r = Math.floor(cs[i] / N);
        var c = cs[i] % N;
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            var rr = r + dr;
            var cc = c + dc;
            if (rr >= 0 && rr < N && cc >= 0 && cc < N) { occ[rr * N + cc] = true; }
          }
        }
      }
    }
    return occ;
  }
  function fits(k, r, c, dir) {
    var len = place.ships[k].len;
    if (!validShip({ r: r, c: c, len: len, dir: dir })) { return false; }
    var occ = blocked(k);
    var cs = shipCells({ r: r, c: c, len: len, dir: dir });
    for (var i = 0; i < cs.length; i++) { if (occ[cs[i]]) { return false; } }
    return true;
  }
  function randomFleet() {
    for (var attempt = 0; attempt < 80; attempt++) {
      var occ = [];
      var out = [];
      var ok = true;
      for (var k = 0; k < FLEET.length && ok; k++) {
        var len = FLEET[k];
        var done = false;
        for (var t = 0; t < 300 && !done; t++) {
          var dir = Math.random() < 0.5 ? "h" : "v";
          var r = Math.floor(Math.random() * (dir === "v" ? N - len + 1 : N));
          var c = Math.floor(Math.random() * (dir === "h" ? N - len + 1 : N));
          var cs = shipCells({ r: r, c: c, len: len, dir: dir });
          var free = true;
          for (var i = 0; i < cs.length; i++) { if (occ[cs[i]]) { free = false; break; } }
          if (!free) { continue; }
          for (var j = 0; j < cs.length; j++) {
            var rr = Math.floor(cs[j] / N);
            var cc = cs[j] % N;
            for (var dr = -1; dr <= 1; dr++) {
              for (var dc = -1; dc <= 1; dc++) {
                if (rr + dr >= 0 && rr + dr < N && cc + dc >= 0 && cc + dc < N) { occ[(rr + dr) * N + cc + dc] = true; }
              }
            }
          }
          out.push({ k: k, len: len, r: r, c: c, dir: dir, on: true });
          done = true;
        }
        if (!done) { ok = false; }
      }
      if (ok) { return out; }
    }
    return null;
  }

  function touched() {
    if (place.sent) { place.dirty = true; }
    saveFleet();
  }

  function paintPlace(surface) {
    var b = ui.A;
    var els = b.placeEls;
    for (var k = 0; k < place.ships.length; k++) {
      var s = place.ships[k];
      var e = els[k];
      if (!s.on) {
        if (e) {
          drop(e.el);
          delete els[k];
        }
        continue;
      }
      if (!e) {
        e = { el: btn("sb-ship is-place"), dir: "" };
        e.el.setAttribute("data-k", String(k));
        bindShip(e.el, k, "board");
        els[k] = e;
        b.shipsL.appendChild(e.el);
      }
      if (e.dir !== s.dir) {
        clear(e.el);
        e.el.appendChild(shipSvg(s.len, s.dir, ""));
        e.dir = s.dir;
      }
      pos(e.el, s);
      e.el.setAttribute("aria-label", T.ships[s.len] + ", " + cellName(s.r * N + s.c) + "–" + cellName(shipCells(s)[s.len - 1]) + T.shipOn);
      if (surface) {
        e.el.classList.remove("is-surface");
        e.el.style.setProperty("--d", (k * 0.055).toFixed(3) + "s");
        e.el.getBoundingClientRect();
        e.el.classList.add("is-surface");
      }
    }
    b.shipsL.classList.toggle("is-surfacing", !!surface);
    if (surface) {
      later(function () {
        if (!ui) { return; }
        ui.A.shipsL.classList.remove("is-surfacing");
        for (var j in ui.A.placeEls) {
          if (Object.prototype.hasOwnProperty.call(ui.A.placeEls, j)) { ui.A.placeEls[j].el.classList.remove("is-surface"); }
        }
      }, 1300);
    }
  }

  function renderYard() {
    var on = st.phase === "place" && !!st.me;
    ui.yard.hidden = !on;
    if (!on || drag) { return; }
    var els = ui.yardEls;
    var left = 0;
    for (var k = 0; k < place.ships.length; k++) {
      var s = place.ships[k];
      var e = els[k];
      if (s.on) {
        if (e) {
          drop(e);
          delete els[k];
        }
        continue;
      }
      left++;
      if (!e) {
        e = btn("sb-dk");
        e.setAttribute("data-k", String(k));
        e.setAttribute("data-len", String(s.len));
        e.style.setProperty("--l", String(s.len));
        e.appendChild(shipSvg(s.len, "h", ""));
        e.setAttribute("aria-label", T.ships[s.len] + T.shipDock);
        bindShip(e, k, "dock");
        els[k] = e;
      }
    }
    for (var j = 0; j < place.ships.length; j++) {
      if (els[j]) { ui.yardL.appendChild(els[j]); }
    }
    ui.yardL.hidden = !left;
    ui.yardDone.hidden = !!left;
  }

  function bindShip(node, k, from) {
    node.addEventListener("pointerdown", function (e) { shipDown(e, k, from, node); });
    node.addEventListener("keydown", function (e) { shipKeyDown(e, k, from); });
    node.addEventListener("click", function (e) {
      if (e.detail === 0) { return; }
      e.preventDefault();
    });
  }

  function shipDown(e, k, from, node) {
    if (drag || !canPlace()) { return; }
    if (e.pointerType === "mouse" && e.button !== 0) { return; }
    var s = place.ships[k];
    var r = node.getBoundingClientRect();
    var dir = from === "dock" ? "h" : s.dir;
    var svgBox = node.querySelector("svg");
    var sr = svgBox ? svgBox.getBoundingClientRect() : r;
    var unit = dir === "h" ? sr.width / s.len : sr.height / s.len;
    var along = dir === "h" ? e.clientX - sr.left : e.clientY - sr.top;
    var seg = clamp(Math.floor(along / (unit || 1)), 0, s.len - 1);
    drag = { k: k, from: from, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, seg: seg, dir: dir, el: node, on: false, touch: e.pointerType === "touch" || e.pointerType === "pen", ghost: null, target: null, pv: [], cell: 0 };
    call(function () { node.setPointerCapture(e.pointerId); });
    document.addEventListener("pointermove", dragMove);
    document.addEventListener("pointerup", dragUp);
    document.addEventListener("pointercancel", dragCancel);
    sndWake();
  }

  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.on) {
      if (Math.abs(drag.x - drag.x0) + Math.abs(drag.y - drag.y0) < 8) { return; }
      startDrag();
    }
    if (e.cancelable) { e.preventDefault(); }
    moveGhost();
  }

  function startDrag() {
    drag.on = true;
    var cell = ui.A.cell;
    drag.cell = cell;
    var s = place.ships[drag.k];
    var g = el("div", "sb-ghost");
    g.setAttribute("aria-hidden", "true");
    g.appendChild(shipSvg(s.len, drag.dir, ""));
    g.style.width = (drag.dir === "h" ? s.len * cell : cell) + "px";
    g.style.height = (drag.dir === "v" ? s.len * cell : cell) + "px";
    root.appendChild(g);
    drag.ghost = g;
    drag.el.classList.add("is-lift");
    root.classList.add("is-drag");
    halo(true);
    sound("lift");
    haptic("impact", "light");
  }

  function moveGhost() {
    var cell = drag.cell;
    var s = place.ships[drag.k];
    var wc = drag.dir === "h" ? s.len : 1;
    var hc = drag.dir === "v" ? s.len : 1;
    var offA = (drag.seg + 0.5) * cell;
    var offB = cell * 0.5;
    var gx = drag.x - (drag.dir === "h" ? offA : offB);
    var gy = drag.y - (drag.dir === "v" ? offA : offB);
    if (drag.touch) { gy -= cell * 1.1; }
    drag.ghost.style.transform = "translate3d(" + gx.toFixed(1) + "px," + gy.toFixed(1) + "px,0)";
    var w = ui.A.water.getBoundingClientRect();
    var cx = gx + wc * cell / 2;
    var cy = gy + hc * cell / 2;
    var target = null;
    if (cx > w.left - cell * 0.6 && cx < w.right + cell * 0.6 && cy > w.top - cell * 0.6 && cy < w.bottom + cell * 0.6) {
      var c = clamp(Math.round((gx - w.left) / cell), 0, N - wc);
      var r = clamp(Math.round((gy - w.top) / cell), 0, N - hc);
      target = { r: r, c: c, dir: drag.dir, ok: fits(drag.k, r, c, drag.dir) };
    }
    var a = drag.target;
    if (a && target && a.r === target.r && a.c === target.c && a.dir === target.dir) { return; }
    if (!a && !target) { return; }
    drag.target = target;
    drag.ghost.classList.toggle("is-bad", !!target && !target.ok);
    drag.ghost.classList.toggle("is-on", !!target);
    paintPreview();
    if (target) { haptic("select"); }
  }

  function paintPreview() {
    var b = ui.A;
    for (var i = 0; i < drag.pv.length; i++) { b.cells[drag.pv[i]].classList.remove("is-pv", "is-bad"); }
    drag.pv = [];
    var t = drag.target;
    if (!t) { return; }
    var cs = shipCells({ r: t.r, c: t.c, len: place.ships[drag.k].len, dir: t.dir });
    for (var k = 0; k < cs.length; k++) {
      b.cells[cs[k]].classList.add("is-pv");
      if (!t.ok) { b.cells[cs[k]].classList.add("is-bad"); }
      drag.pv.push(cs[k]);
    }
  }

  function halo(on) {
    var b = ui.A;
    var occ = on ? blocked(drag.k) : [];
    var busyCells = [];
    if (on) {
      for (var k = 0; k < place.ships.length; k++) {
        if (k === drag.k || !place.ships[k].on) { continue; }
        var cs = shipCells(place.ships[k]);
        for (var j = 0; j < cs.length; j++) { busyCells[cs[j]] = true; }
      }
    }
    for (var i = 0; i < 100; i++) { b.cells[i].classList.toggle("is-halo", !!occ[i] && !busyCells[i]); }
    b.root.classList.toggle("is-dragging", !!on);
  }

  function dragUp(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    var d = drag;
    endDrag();
    if (!d.on) {
      if (d.from === "board") { rotateShip(d.k); }
      else { autoPlace(d.k); }
      return;
    }
    if (d.target && d.target.ok) {
      setShip(d.k, d.target.r, d.target.c, d.target.dir);
    } else if (d.target) {
      bad(T.noFit);
      refreshPlace();
    } else if (d.from === "board") {
      place.ships[d.k].on = false;
      touched();
      sound("lift");
      haptic("impact", "light");
      refreshPlace();
    } else {
      refreshPlace();
    }
  }

  function dragCancel(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    endDrag();
    refreshPlace();
  }

  function endDrag() {
    if (!drag) { return; }
    var d = drag;
    document.removeEventListener("pointermove", dragMove);
    document.removeEventListener("pointerup", dragUp);
    document.removeEventListener("pointercancel", dragCancel);
    if (ui && d.on) {
      for (var i = 0; i < d.pv.length; i++) { ui.A.cells[d.pv[i]].classList.remove("is-pv", "is-bad"); }
    }
    drag = null;
    if (ui && d.on) { halo(false); }
    drop(d.ghost);
    if (d.el) { d.el.classList.remove("is-lift"); }
    root.classList.remove("is-drag");
  }

  function refreshPlace() {
    if (!ui || !st) { return; }
    paintPlace(false);
    renderYard();
    renderBanner();
    renderBar();
  }

  function setShip(k, r, c, dir) {
    var s = place.ships[k];
    s.r = r;
    s.c = c;
    s.dir = dir;
    s.on = true;
    touched();
    refreshPlace();
    var e = ui.A.placeEls[k];
    if (e && !calm) {
      e.el.classList.remove("is-drop");
      e.el.getBoundingClientRect();
      e.el.classList.add("is-drop");
      later(function () { e.el.classList.remove("is-drop"); }, 700);
    }
    sound("place");
    haptic("impact", "light");
  }

  function bad(text) {
    sound("bad");
    haptic("note", "error");
    if (text) { toast(text); }
  }

  function rotateShip(k) {
    if (!canPlace()) { return; }
    var s = place.ships[k];
    if (!s.on) { return; }
    var nd = s.dir === "h" ? "v" : "h";
    if (s.len === 1) {
      shake(k);
      return;
    }
    for (var d = 0; d < s.len; d++) {
      var r = nd === "v" ? s.r - d : s.r;
      var c = nd === "h" ? s.c - d : s.c;
      if (nd === "v" && r + s.len > N) { continue; }
      if (nd === "h" && c + s.len > N) { continue; }
      if (r < 0 || c < 0) { continue; }
      if (fits(k, r, c, nd)) {
        s.r = r;
        s.c = c;
        s.dir = nd;
        touched();
        refreshPlace();
        sound("rotate");
        haptic("impact", "light");
        return;
      }
    }
    for (var d2 = 0; d2 < s.len; d2++) {
      var r2 = nd === "v" ? clamp(s.r - d2, 0, N - s.len) : s.r;
      var c2 = nd === "h" ? clamp(s.c - d2, 0, N - s.len) : s.c;
      if (fits(k, r2, c2, nd)) {
        s.r = r2;
        s.c = c2;
        s.dir = nd;
        touched();
        refreshPlace();
        sound("rotate");
        haptic("impact", "light");
        return;
      }
    }
    shake(k);
    bad(T.noTurn);
  }

  function shake(k) {
    var e = ui.A.placeEls[k];
    if (!e || calm) { return; }
    e.el.classList.remove("is-shake");
    e.el.getBoundingClientRect();
    e.el.classList.add("is-shake");
    later(function () { e.el.classList.remove("is-shake"); }, 500);
  }

  function autoPlace(k) {
    if (!canPlace()) { return; }
    var s = place.ships[k];
    var opts = [];
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        if (fits(k, r, c, "h")) { opts.push([r, c, "h"]); }
        if (s.len > 1 && fits(k, r, c, "v")) { opts.push([r, c, "v"]); }
      }
    }
    if (!opts.length) {
      bad(T.noFit);
      return;
    }
    var o = opts[Math.floor(Math.random() * opts.length)];
    setShip(k, o[0], o[1], o[2]);
    if (!calm) { fxAt(ui.A, o[0] * N + o[1], "rise"); }
    var e = ui.A.placeEls[k];
    if (e) { call(function () { e.el.focus({ preventScroll: true }); }); }
  }

  function shipKeyDown(e, k, from) {
    var key = e.key;
    if (key === "Enter" || key === " " || key === "Spacebar") {
      e.preventDefault();
      if (from === "board") { rotateShip(k); }
      else { autoPlace(k); }
      return;
    }
    if (from !== "board") { return; }
    var s = place.ships[k];
    var r = s.r;
    var c = s.c;
    if (key === "ArrowLeft") { c--; }
    else if (key === "ArrowRight") { c++; }
    else if (key === "ArrowUp") { r--; }
    else if (key === "ArrowDown") { r++; }
    else if (key === "Delete" || key === "Backspace") {
      e.preventDefault();
      s.on = false;
      touched();
      refreshPlace();
      return;
    } else { return; }
    e.preventDefault();
    if (!canPlace()) { return; }
    if (fits(k, r, c, s.dir)) {
      s.r = r;
      s.c = c;
      touched();
      refreshPlace();
      sound("lift");
    } else {
      bad("");
    }
  }

  function shuffleFleet() {
    if (!canPlace()) { return; }
    var f = randomFleet();
    if (!f) { return; }
    place.ships = f;
    touched();
    paintPlace(!calm);
    renderYard();
    renderBanner();
    renderBar();
    if (!calm) {
      for (var k = 0; k < f.length; k++) {
        (function (s, d) {
          later(function () { if (ui) { fxAt(ui.A, s.r * N + s.c, "rise"); } }, d);
        })(f[k], k * 55);
      }
    }
    sound("shuffle");
    haptic("impact", "medium");
  }

  function sendFleet() {
    if (!canPlace() || placedCount() < FLEET.length) { return; }
    var fleet = [];
    for (var k = 0; k < place.ships.length; k++) {
      var s = place.ships[k];
      fleet.push({ r: s.r, c: s.c, len: s.len, dir: s.dir });
    }
    haptic("impact", "medium");
    send({ act: "place", fleet: fleet }, function () {
      place.sent = true;
      place.dirty = false;
    });
  }

  function wantPhotos() {
    if (!st || photoBusy) { return; }
    var need = false;
    var list = players();
    for (var i = 0; i < list.length; i++) {
      var id = list[i] && list[i].id;
      if (typeof id === "number" && !photoAsked[id]) { need = true; break; }
    }
    if (!need) { return; }
    window.clearTimeout(photoTimer);
    var wait = photoAt ? Math.max(1200, PHOTO_GAP - (Date.now() - photoAt)) : 0;
    photoTimer = later(loadPhotos, wait);
  }

  function loadPhotos() {
    photoTimer = 0;
    if (!st || photoBusy || !ui) { return; }
    var ids = [];
    var list = players();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && typeof list[i].id === "number") { ids.push(list[i].id); }
    }
    photoBusy = true;
    photoAt = Date.now();
    post({ photos: true }).then(function (res) {
      photoBusy = false;
      if (res.status === 429) {
        photoAt = Date.now() + 300000;
        return;
      }
      if (res.status !== 200) { return; }
      var map = res.data && res.data.photos && typeof res.data.photos === "object" ? res.data.photos : res.data;
      for (var k = 0; k < ids.length; k++) { photoAsked[ids[k]] = true; }
      var got = false;
      for (var key in map) {
        if (!Object.prototype.hasOwnProperty.call(map, key) || !/^[0-9]+$/.test(key)) { continue; }
        photoAsked[key] = true;
        var u = safeImg(map[key]);
        if (u) { photos[key] = u; got = true; }
      }
      if (got && ui && st) {
        renderScore();
        ui.lobbySig = "";
        renderLobby();
        if (!ui.stage.hidden) {
          capOf(ui.A, ui.A.id);
          capOf(ui.B, ui.B.id);
        }
        chatPhotos();
      }
      wantPhotos();
    }, function () {
      photoBusy = false;
    });
  }

  function canTalk() {
    return !!(st && !chat.gone && st.talk === true);
  }
  function chatKey() {
    return "sb-chat-" + gameId;
  }
  function chatSeen() {
    if (chat.seen >= 0) { return chat.seen; }
    var v = parseInt(load(chatKey()) || "0", 10);
    chat.seen = isFinite(v) && v > 0 ? v : 0;
    return chat.seen;
  }
  function markSeen() {
    var s = chatSeen();
    if (!chat.list.length) { return; }
    var last = chat.list[chat.list.length - 1].id;
    if (last > s) {
      chat.seen = last;
      store(chatKey(), String(last));
    }
  }
  function unread() {
    var s = chatSeen();
    var n = 0;
    for (var i = chat.list.length - 1; i >= 0 && chat.list[i].id > s; i--) {
      if (!isMe(chat.list[i].from)) { n++; }
    }
    return n;
  }

  function takeChat(j) {
    if (chat.gone || !j) { return; }
    var arr = Array.isArray(j.chat) ? j.chat : j.state && Array.isArray(j.state.chat) ? j.state.chat : null;
    if (!arr || !arr.length) { return; }
    var added = 0;
    for (var i = 0; i < arr.length; i++) {
      var m = arr[i];
      if (!m || typeof m.id !== "number" || m.id <= 0 || chat.has[m.id] || typeof m.text !== "string" || m.text === "") { continue; }
      chat.has[m.id] = true;
      chat.list.push({
        id: m.id,
        from: typeof m.from === "number" ? m.from : 0,
        name: typeof m.name === "string" ? m.name : "",
        text: m.text,
        at: typeof m.at === "number" ? m.at : now()
      });
      if (m.id > chat.last) { chat.last = m.id; }
      added++;
    }
    if (!added) { return; }
    chat.list.sort(function (a, b) { return a.id - b.id; });
    if (chat.list.length > CHAT_MAX) {
      var cut = chat.list.splice(0, chat.list.length - CHAT_MAX);
      for (var k = 0; k < cut.length; k++) { delete chat.has[cut[k].id]; }
      chat.shownId = 0;
      chat.prev = null;
      if (ui && ui.chatList) { clear(ui.chatList); }
    }
    if (ui && st) { drawChat(); }
  }

  function wipeChat() {
    if (chat.gone) { return; }
    chat.gone = true;
    chat.had = chat.list.length > 0;
    chat.list = [];
    chat.has = {};
    chat.shownId = 0;
    chat.prev = null;
    unstore(chatKey());
    if (ui && ui.chat) {
      closeChat(true);
      clear(ui.chatList);
      renderDock();
    }
    if (ui && ui.gone) { ui.gone.hidden = !chat.had; }
  }

  function makeDock(col) {
    ui.chatGap = el("div", "sb-chat-gap");
    ui.chatGap.setAttribute("aria-hidden", "true");
    col.appendChild(ui.chatGap);
    ui.dock = el("div", "sb-dock");
    var b = btn("sb-btn sb-chat-btn");
    b.setAttribute("data-act", "chat");
    b.setAttribute("aria-controls", "sb-chat");
    b.setAttribute("aria-expanded", "false");
    b.appendChild(icon("chat"));
    ui.chatLbl = el("span", "sb-chat-lbl");
    b.appendChild(ui.chatLbl);
    ui.chatBadge = el("span", "sb-badge");
    ui.chatBadge.setAttribute("aria-hidden", "true");
    ui.chatBadge.hidden = true;
    b.appendChild(ui.chatBadge);
    b.addEventListener("click", function () {
      if (chat.open) { closeChat(); } else { openChat(); }
    });
    ui.chatBtn = b;
    ui.dock.appendChild(b);
    ui.bar = el("div", "sb-bar");
    ui.dock.appendChild(ui.bar);
    col.appendChild(ui.dock);
  }

  function makeChat() {
    var box = el("section", "sb-chat");
    box.id = "sb-chat";
    box.hidden = true;
    box.setAttribute("aria-label", T.chat.title);
    var head = el("div", "sb-chat-head");
    ui.chatT = el("h2", "sb-chat-t", T.chat.title);
    head.appendChild(ui.chatT);
    ui.chatClock = btn("sb-chat-clock");
    ui.chatClockT = el("span", "sb-chat-clock-t");
    ui.chatTime = el("span", "sb-chat-time");
    ui.chatClock.appendChild(ui.chatClockT);
    ui.chatClock.appendChild(ui.chatTime);
    ui.chatClock.addEventListener("click", function () { closeChat(); });
    head.appendChild(ui.chatClock);
    var x = btn("sb-chat-x");
    x.setAttribute("aria-label", T.chat.close);
    x.appendChild(icon("close"));
    x.addEventListener("click", function () { closeChat(); });
    head.appendChild(x);
    box.appendChild(head);
    var body = el("div", "sb-chat-body");
    ui.chatList = el("ol", "sb-chat-list");
    ui.chatList.setAttribute("role", "log");
    ui.chatList.setAttribute("aria-live", "polite");
    ui.chatList.setAttribute("tabindex", "0");
    ui.chatList.addEventListener("scroll", onChatScroll);
    body.appendChild(ui.chatList);
    ui.chatEmpty = el("p", "sb-chat-empty", T.chat.empty);
    body.appendChild(ui.chatEmpty);
    ui.chatNew = btn("sb-chat-new");
    ui.chatNew.appendChild(el("span", "", T.chat.fresh));
    ui.chatNew.appendChild(icon("down"));
    ui.chatNew.hidden = true;
    ui.chatNew.addEventListener("click", function () { chatEnd(true); });
    body.appendChild(ui.chatNew);
    box.appendChild(body);
    ui.chatForm = el("form", "sb-chat-form");
    ui.chatForm.setAttribute("autocomplete", "off");
    ui.chatIn = el("input", "sb-chat-in");
    ui.chatIn.type = "text";
    ui.chatIn.maxLength = 300;
    ui.chatIn.placeholder = T.chat.ph;
    ui.chatIn.setAttribute("aria-label", T.chat.ph);
    ui.chatIn.setAttribute("enterkeyhint", "send");
    ui.chatIn.setAttribute("autocomplete", "off");
    ui.chatIn.addEventListener("input", sendState);
    ui.chatIn.addEventListener("focus", function () { later(fitChat, 80); });
    ui.chatIn.addEventListener("blur", function () { later(fitChat, 80); });
    ui.chatForm.appendChild(ui.chatIn);
    ui.chatSend = btn("sb-chat-send");
    ui.chatSend.type = "submit";
    ui.chatSend.setAttribute("aria-label", T.chat.send);
    ui.chatSend.appendChild(icon("send"));
    ui.chatSend.addEventListener("mousedown", function (e) { e.preventDefault(); });
    ui.chatForm.appendChild(ui.chatSend);
    ui.chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      sendChat();
    });
    box.appendChild(ui.chatForm);
    ui.chatWhy = el("p", "sb-chat-why", T.chat.none);
    box.appendChild(ui.chatWhy);
    box.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") { return; }
      closeChat();
      if (ui && ui.chatBtn && !ui.chatBtn.hidden) { call(function () { ui.chatBtn.focus({ preventScroll: true }); }); }
    });
    return box;
  }

  function setBadge(b, n) {
    b.hidden = !n;
    b.textContent = n > 99 ? "99+" : String(n);
  }
  function paintBadge() {
    if (!ui || !ui.chatBtn) { return; }
    var n = unread();
    setBadge(ui.chatBadge, n);
    ui.chatBtn.setAttribute("aria-label", n ? T.chat.title + ", " + n + " " + plural(n, T.chat.newForms) : T.chat.title);
  }

  function renderDock() {
    if (!ui || !ui.dock) { return; }
    var n = ui.bar.children.length;
    var on = !!st && !chat.gone && st.phase !== "done";
    ui.chatBtn.hidden = !on;
    ui.dock.hidden = !on && !n;
    ui.dock.setAttribute("data-n", String(Math.min(n, 2)));
    ui.chatLbl.textContent = n ? T.chat.btn : T.chat.title;
    root.classList.toggle("has-bar", !ui.dock.hidden);
    if (!on && chat.open) { closeChat(true); }
    paintBadge();
    fitChat();
  }

  function onBack() {
    if (chat.open) {
      closeChat();
      return;
    }
    if (fromMenu) {
      stopped = true;
      window.location.replace("/tg-app?tgWebAppStartParam=games" + window.location.hash);
    }
  }
  function backSync() {
    if (!tg || !ver("6.1") || !tg.BackButton) { return; }
    var on = chat.open || fromMenu;
    call(function () {
      if (on) { tg.BackButton.show(); }
      else { tg.BackButton.hide(); }
    });
  }

  function openChat() {
    if (!ui || !ui.chat || !st || chat.open || chat.gone) { return; }
    chat.open = true;
    ui.chat.hidden = false;
    root.classList.add("is-chat");
    ui.chatBtn.setAttribute("aria-expanded", "true");
    fitChat();
    drawChat();
    chatClock();
    backSync();
    haptic("select");
  }
  function closeChat(quiet) {
    if (!chat.open) { return; }
    chat.open = false;
    if (ui && ui.chat) {
      if (document.activeElement === ui.chatIn) { ui.chatIn.blur(); }
      ui.chat.hidden = true;
      ui.chatBtn.setAttribute("aria-expanded", "false");
    }
    root.classList.remove("is-chat");
    backSync();
    if (!quiet) { haptic("select"); }
  }

  function fitChat() {
    if (!ui || !ui.chat || !chat.open) { return; }
    var ih = window.innerHeight;
    var vv = window.visualViewport;
    var top = 0;
    var bot = ih;
    if (vv && vv.height > 0) {
      top = Math.max(0, vv.offsetTop);
      bot = Math.min(ih, vv.offsetTop + vv.height);
    }
    if (tg && typeof tg.viewportHeight === "number" && tg.viewportHeight > 120) { bot = Math.min(bot, tg.viewportHeight); }
    var kb = ih - bot > 80;
    var cb = kb || ui.dock.hidden ? 0 : ui.dock.offsetHeight;
    var avail = Math.max(160, bot - top - cb - 8);
    var h = kb ? avail : Math.min(560, Math.max(Math.min(320, avail), Math.round(avail * 0.62)));
    root.style.setProperty("--chat-t", Math.round(bot - cb - h) + "px");
    root.style.setProperty("--chat-b", Math.round(ih - bot + cb) + "px");
    root.style.setProperty("--chat-h", Math.round(h) + "px");
  }

  function chatClock() {
    if (!ui || !ui.chatClock || !st) { return; }
    var ph = st.phase;
    var due = typeof st.due === "number" ? st.due : 0;
    var on = due > 0 && ph !== "done";
    ui.chatClock.hidden = !on;
    if (!on) { return; }
    var left = Math.max(0, due - now());
    var label;
    var mine = myTurn();
    if (ph === "battle") { label = mine ? T.myShot : T.theirPre + nameOf(st.turn); }
    else if (ph === "place") { label = T.placeTitle; }
    else { label = T.till.lobby; }
    if (ui.chatClockT.textContent !== label) { ui.chatClockT.textContent = label; }
    ui.chatTime.textContent = fmt(left);
    ui.chatClock.classList.toggle("is-me", mine);
    ui.chatClock.classList.toggle("is-low", ph !== "lobby" && left <= 10000 && left > 0);
    ui.chatClock.setAttribute("aria-label", label + ", " + fmt(left) + ". " + T.chat.close);
  }

  function sendState() {
    if (!ui || !ui.chatSend) { return; }
    var has = ui.chatIn.value.replace(/\s+/g, "") !== "";
    ui.chatSend.disabled = chat.busy || !has;
    ui.chatForm.classList.toggle("is-busy", chat.busy);
  }

  function drawChat() {
    if (!ui || !ui.chat || !st) { return; }
    var ok = canTalk();
    ui.chatForm.hidden = !ok;
    ui.chatWhy.hidden = ok;
    if (!ok && document.activeElement === ui.chatIn) { ui.chatIn.blur(); }
    sendState();
    if (chat.open) { drawList(); }
    paintBadge();
  }

  function nearEnd() {
    var l = ui.chatList;
    return l.scrollHeight - l.scrollTop - l.clientHeight < 40;
  }
  function chatEnd(smooth) {
    var l = ui.chatList;
    if (smooth && !calm && typeof l.scrollTo === "function") { l.scrollTo({ top: l.scrollHeight, behavior: "smooth" }); }
    else { l.scrollTop = l.scrollHeight; }
    ui.chatNew.hidden = true;
    markSeen();
    paintBadge();
  }
  function onChatScroll() {
    if (!chat.open || !ui || !nearEnd()) { return; }
    ui.chatNew.hidden = true;
    markSeen();
    paintBadge();
  }

  function drawList() {
    var list = ui.chatList;
    var full = !list.firstChild && chat.shownId === 0;
    var stick = full || nearEnd();
    var news = 0;
    for (var i = 0; i < chat.list.length; i++) {
      var m = chat.list[i];
      if (m.id <= chat.shownId) { continue; }
      list.appendChild(bubble(m, chat.prev));
      chat.prev = m;
      chat.shownId = m.id;
      if (!isMe(m.from)) { news++; }
    }
    ui.chatEmpty.hidden = !!list.firstChild;
    if (stick) { chatEnd(false); }
    else if (news) { ui.chatNew.hidden = false; }
  }

  function clockOf(ms) {
    var d = new Date(ms);
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function chatAva(m) {
    var a = el("span", "sb-msg-a");
    var seat = seatOf(m.from);
    a.setAttribute("data-from", String(m.from));
    a.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    a.setAttribute("aria-hidden", "true");
    a.appendChild(el("span", "sb-msg-l", letterOf(m.name || nameOf(m.from))));
    if (photos[m.from]) { a.appendChild(imgEl(photos[m.from])); }
    return a;
  }
  function chatPhotos() {
    if (!ui || !ui.chatList) { return; }
    var list = ui.chatList.querySelectorAll(".sb-msg-a");
    for (var i = 0; i < list.length; i++) {
      var id = list[i].getAttribute("data-from");
      if (photos[id] && !list[i].querySelector("img")) { list[i].appendChild(imgEl(photos[id])); }
    }
  }
  function bubble(m, prev) {
    var mine = isMe(m.from);
    var join = !!(prev && prev.from === m.from && m.at - prev.at < 180000);
    var seat = seatOf(m.from);
    var li = el("li", "sb-msg" + (mine ? " is-mine" : "") + (join ? " is-join" : ""));
    li.setAttribute("data-id", String(m.id));
    li.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    var who = m.name || nameOf(m.from);
    if (!mine) { li.appendChild(join ? el("span", "sb-msg-gap") : chatAva(m)); }
    var b = el("div", "sb-msg-b");
    if (mine) {
      b.appendChild(el("span", "sb-sr", T.chat.me));
    } else if (join) {
      b.appendChild(el("span", "sb-sr", who + ": "));
    } else {
      var n = el("p", "sb-msg-n");
      n.appendChild(el("span", "sb-msg-nm", who));
      if (seat < 0) { n.appendChild(el("span", "sb-msg-k", T.chat.watcher)); }
      b.appendChild(n);
    }
    var t = el("p", "sb-msg-t", m.text);
    t.appendChild(el("time", "sb-msg-at", clockOf(m.at)));
    b.appendChild(t);
    li.appendChild(b);
    return li;
  }

  function sendChat() {
    if (chat.busy || !st || chat.gone || !ui) { return; }
    var text = ui.chatIn.value.replace(/\s+/g, " ").trim();
    if (!text) { return; }
    if (!canTalk()) {
      drawChat();
      return;
    }
    chat.busy = true;
    sendState();
    post({ say: text.slice(0, 300) }).then(function (res) {
      chat.busy = false;
      var h = classify(res);
      if (h.fatal) {
        screen(h.fatal);
        return;
      }
      if (h.ok) {
        fails = 0;
        net(false);
        if (ui) { ui.chatIn.value = ""; }
        adopt(h.state, false);
        if (ui && chat.open) { chatEnd(false); }
        haptic("impact", "light");
      } else {
        if (h.state) { adopt(h.state, false); }
        toast(h.rate ? T.chat.err.rate : T.chat.err[h.code] || T.fail);
        haptic("note", "error");
      }
      sendState();
    }, function () {
      chat.busy = false;
      toast(T.fail);
      haptic("note", "error");
      sendState();
    });
  }

  function watchMotion() {
    if (!mq) { return; }
    var on = function () { calm = !!mq.matches; };
    if (typeof mq.addEventListener === "function") { mq.addEventListener("change", on); }
    else if (typeof mq.addListener === "function") { mq.addListener(on); }
  }

  function onResize() {
    if (!ui || !st) { return; }
    var pair = isPair();
    if (!ui.stage.hidden && pair !== ui.stage.classList.contains("is-pair")) {
      renderStage(true);
    } else {
      layout();
    }
    fitChat();
  }

  document.documentElement.lang = "ru";
  scheme();
  watchMotion();
  if (tg) {
    if (inApp()) {
      call(function () { tg.ready(); });
      call(function () { tg.expand(); });
    }
    if (ver("6.1") && tg.BackButton) { call(function () { tg.BackButton.hide(); }); }
    if (typeof tg.onEvent === "function") {
      call(function () { tg.onEvent("themeChanged", function () { document.documentElement.classList.add("sb-tx"); lastColor = ""; scheme(); }); });
    }
  }

  if (!inTelegram() || typeof window.fetch !== "function") {
    screen("outside");
    return;
  }

  gameId = readGame();
  if (ver("7.7") && typeof tg.disableVerticalSwipes === "function") {
    call(function () { tg.disableVerticalSwipes(); });
  }
  if (typeof tg.onEvent === "function" && ver("8.0")) {
    call(function () { tg.onEvent("activated", wake); });
  }
  if (ver("6.1") && tg.BackButton) {
    call(function () { tg.BackButton.onClick(onBack); });
    backSync();
  }
  if (!gameId) {
    screen("none");
    return;
  }
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("pointerdown", sndTouch, true);
  document.addEventListener("keydown", sndTouch, true);
  window.addEventListener("resize", onResize);
  if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
    window.visualViewport.addEventListener("resize", fitChat);
    window.visualViewport.addEventListener("scroll", fitChat);
  }
  if (typeof tg.onEvent === "function") {
    call(function () { tg.onEvent("viewportChanged", fitChat); });
  }
  skeleton();
  tickTimer = window.setInterval(tick, 250);
  poll();
})();
