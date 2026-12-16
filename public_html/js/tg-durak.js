(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var root = document.getElementById("dk");
  if (!root) { return; }

  var API = "api/cm_durak.php";
  var NS = "http://www.w3.org/2000/svg";
  var XL = "http://www.w3.org/1999/xlink";
  var POLL = 2000;
  var POLL_PLAY = 900;
  var PAL = { dark: "#0a1220", light: "#e3e8ed" };
  var PHOTO_GAP = 40000;
  var CHAT_MAX = 400;
  var LATE_MAX = 3;
  var RING = 2 * Math.PI * 20;
  var RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  var LAB = { J: "В", Q: "Д", K: "К", A: "Т" };
  var RNAME = { "2": "Двойка", "3": "Тройка", "4": "Четвёрка", "5": "Пятёрка", "6": "Шестёрка", "7": "Семёрка", "8": "Восьмёрка", "9": "Девятка", "10": "Десятка", J: "Валет", Q: "Дама", K: "Король", A: "Туз" };
  var SNAME = { s: "пик", h: "червей", d: "бубен", c: "треф" };
  var STRUMP = { s: "пики", h: "черви", d: "бубны", c: "трефы" };
  var RED = { h: true, d: true };
  var ART = { J: 0, Q: 1, K: 2 };
  var SUIT = {
    h: ["M50 91C22 69 4 51 4 32 4 17 15 7 29 7c10 0 17 5 21 13 4-8 11-13 21-13 14 0 25 10 25 25 0 19-18 37-46 59z"],
    d: ["M50 3Q66 30 86 50 66 70 50 97 34 70 14 50 34 30 50 3z"],
    s: ["M50 4C80 30 95 44 95 61c0 14-11 23-23 23-9 0-16-4-19-10 1 9 5 16 14 22H33c9-6 13-13 14-22-3 6-10 10-19 10C16 84 5 75 5 61 5 44 20 30 50 4z"],
    c: ["M40 40h20v22H40z", "M47 58c0 18-5 29-15 37h36c-10-8-15-19-15-37z"]
  };
  var CLUB = [[50, 27], [27, 58], [73, 58]];
  var PIPS = {
    2: [[0.5, 0], [0.5, 1]],
    3: [[0.5, 0], [0.5, 0.5], [0.5, 1]],
    4: [[0, 0], [1, 0], [0, 1], [1, 1]],
    5: [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]],
    6: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
    7: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1], [0.5, 0.25]],
    8: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1], [0.5, 0.25], [0.5, 0.75]],
    9: [[0, 0], [1, 0], [0, 1 / 3], [1, 1 / 3], [0, 2 / 3], [1, 2 / 3], [0, 1], [1, 1], [0.5, 0.5]],
    10: [[0, 0], [1, 0], [0, 1 / 3], [1, 1 / 3], [0, 2 / 3], [1, 2 / 3], [0, 1], [1, 1], [0.5, 1 / 6], [0.5, 5 / 6]]
  };
  var FAN = ["As", "Kd", "Jh"];

  var ICONS = {
    chat: ["M4.5 5.5h15A1.5 1.5 0 0 1 21 7v8.6a1.5 1.5 0 0 1-1.5 1.5h-8.2L7 20.4v-3.3H4.5A1.5 1.5 0 0 1 3 15.6V7a1.5 1.5 0 0 1 1.5-1.5z"],
    close: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"],
    send: ["M20.6 3.4 3.6 10.3l7 2.9 2.9 7z", "M20.6 3.4l-10 9.8"],
    down: ["M12 5v13.4", "M6.6 13 12 18.4l5.4-5.4"],
    wifi: ["M3 9.5a13 13 0 0 1 18 0", "M6.5 13a8 8 0 0 1 11 0", "M10 16.5a3 3 0 0 1 4 0", "M4 4l16 16"],
    flag: ["M6 21V4", "M6 4.6c3-1.6 5.2 1.4 8.4 0 1.5-.6 2.9-.8 3.6-.5v8.4c-.7-.3-2.1-.1-3.6.5-3.2 1.4-5.4-1.6-8.4 0"],
    check: ["M5 12.6l4.4 4.4L19 7.4"],
    eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    clock: ["M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4z", "M12 7.6V12l3 2"],
    sword: ["M20 4 9.6 14.4", "M20 4h-3.8", "M20 4v3.8", "M6.8 12.2l5 5", "M9.3 14.7 4.6 19.4"],
    shield: ["M12 3.5 5 6.2v5.3c0 4.3 2.9 7.5 7 9 4.1-1.5 7-4.7 7-9V6.2z"],
    hand: ["M8 12.5V6.6a1.4 1.4 0 0 1 2.8 0V11", "M10.8 10.6V5a1.4 1.4 0 0 1 2.8 0v5.6", "M13.6 10.6V6.2a1.4 1.4 0 0 1 2.8 0v5.4", "M16.4 11.6V9a1.4 1.4 0 0 1 2.8 0v4.6c0 4-2.8 6.9-6.6 6.9-2.5 0-4.2-1.2-5.4-3.2L5 13.6a1.4 1.4 0 0 1 2.3-1.6L8 13"],
    swap: ["M7 4.5 4 7.5l3 3", "M4 7.5h12.5", "M17 13.5l3 3-3 3", "M20 16.5H7.5"],
    door: ["M13.5 4.5h-7v15h7", "M10.5 12h9", "M16.6 8.8 19.8 12l-3.2 3.2"],
    seat: ["M7 4.5v7.5h10", "M7 12v7.5", "M17 12v7.5", "M5 12h14"],
    rotate: ["M19.4 12a7.4 7.4 0 1 1-2.2-5.3", "M19.6 4.4v4.2h-4.2"]
  };

  var T = {
    title: "Дурак",
    room: "Комната ",
    round: "Партия ",
    loading: "Загружаем комнату",
    net: "Нет связи\u00a0— пробуем снова",
    you: "вы",
    youCap: "Вы",
    anon: "Игрок",
    host: "создатель",
    free: "свободно",
    seatsPre: "За столом ",
    seatsMid: " из ",
    lobbyWait: "Ждём игроков",
    lobbyWaitSub: "Партию начинает создатель, когда за\u00a0столом хотя бы двое",
    lobbyHostSub: "Когда все сядут, жмите «Начать»",
    till: "до закрытия ",
    rulesT: "Правила стола",
    rulesHost: "Меняются, пока партия не\u00a0началась",
    rulesGuest: "Выбирает создатель комнаты",
    rules: {
      deck: { t: "Колода", v36: "36 карт", v52: "52 карты", d36: "От шестёрки до туза", d52: "От двойки до туза", full: "За столом больше шести\u00a0— только 52 карты" },
      flip: { t: "Переводной", d: "Отбивающийся может перевести ход картой того\u00a0же номинала" },
      throw: { t: "Подкидывают", all: "Все", near: "Соседи", dAll: "Все, кроме отбивающегося", dNear: "Атакующий и\u00a0сосед отбивающегося" },
      cheat: { t: "Шулерство", d: "Можно кинуть любую карту. Кто заметит\u00a0— жмёт на\u00a0неё на\u00a0столе" }
    },
    yes: "Да",
    no: "Нет",
    join: "Сесть за\u00a0стол",
    stand: "Встать из-за\u00a0стола",
    start: "Начать",
    again: "Ещё раз",
    needTwo: "Нужно хотя бы двое",
    full: "Мест нет",
    closeRoom: "Закрыть комнату",
    closeAsk: "Закрыть комнату?",
    closeSub: "Партия не\u00a0начнётся, кнопка в\u00a0чате группы перестанет работать.",
    closeSubEnd: "Новой партии не\u00a0будет, кнопка в\u00a0чате группы перестанет работать.",
    closeYes: "Закрыть",
    giveUp: "Сдаться",
    giveAsk: "Сдаться?",
    giveSub: "Партия закончится, дураком станете вы.",
    giveYes: "Сдаться",
    cancel: "Отмена",
    close: "Закрыть",
    deckLeft: "в колоде",
    trump: "козырь",
    out: "отбой",
    take: "Беру",
    bito: "Бито",
    pass: "Пас",
    flip: "Перевести",
    catchIt: "Поймать шулера",
    honest: "Карта честная",
    caughtT: "Шулер пойман!",
    caughtWho: "Шулер",
    caughtBy: "Кто поймал",
    caughtBack: "Карта возвращается в\u00a0руку",
    badge: { att: "атакует", def: "отбивается", took: "берёт", pass: "пас", caught: "пойман", outPre: "вышел ", outPost: "-м" },
    st: {
      lead: "Ваш ход",
      leadSub: "Положите любую карту на\u00a0стол",
      def: "Отбивайтесь",
      defSub: "Нажмите карту, потом пару на\u00a0столе",
      defOne: "Нажмите карту, чтобы побить",
      defFlip: "Или переведите картой того\u00a0же номинала",
      took: "Вы берёте",
      tookSub: "Ждём, что ещё подкинут",
      thr: "Можно подкинуть",
      thrSub: "Карту того\u00a0же номинала, что на\u00a0столе",
      bitoQ: "Всё побито",
      thrDef: "Можно подкинуть карту того же номинала",
      bitoSub: "Подкиньте или жмите «Бито»",
      takesPost: " берёт",
      takeSub: "Подкиньте или жмите «Пас»",
      passed: "Вы спасовали",
      passedSub: "Ждём остальных",
      leadOf: "Ходит ",
      defOf: "Отбивается ",
      throwing: "Подкидывают",
      grace: "Стол уходит в\u00a0отбой",
      graceTook: " забирает карты",
      graceSub: "Заметили шулера\u00a0— жмите на\u00a0карту",
      outPre: "Вы вышли ",
      outPost: "-м",
      outSub: "Ждём, кто останется дураком",
      watch: "Вы смотрите партию",
      latePre: "Бот сходил за\u00a0вас: пропуск ",
      latePost: " из 3",
      watchHand: "Вы смотрите партию. Карты игроков скрыты."
    },
    end: {
      foolPre: "Дурак\u00a0— ",
      foolMe: "Дурак\u00a0— вы",
      draw: "Ничья",
      closed: "Комната закрыта",
      place: "место",
      foolTag: "дурак",
      cards: "Карты на\u00a0руках",
      why: {
        fool: "Последний, у\u00a0кого остались карты",
        late: "Пропустил три хода подряд",
        gave: "Игрок сдался",
        draw: "Последние карты ушли одновременно\u00a0— дурака нет",
        lobby: "Никто не\u00a0начал партию за\u00a015 минут",
        host: "Создатель закрыл комнату"
      },
      again: "Создатель может начать новую партию тем\u00a0же составом",
      newRoom: "Новую комнату открывает слово «дурак» в\u00a0чате группы."
    },
    outsideTitle: "Откройте комнату в\u00a0Telegram",
    outsideSub: "Кнопкой под сообщением бота в\u00a0чате группы.",
    authTitle: "Откройте комнату заново",
    authSub: "Ссылка устарела. Нажмите кнопку под сообщением бота ещё раз.",
    noneTitle: "Комнаты больше нет",
    noneSub: "Её закрыли, или партия давно закончилась. Новую комнату открывает слово «дурак» в\u00a0чате группы.",
    err: {
      phase: "Партия уже перешла дальше",
      over: "Комната закрыта",
      player: "Вы не\u00a0за\u00a0столом",
      full: "Мест за\u00a0столом нет",
      fullDeck: "За столом больше шести\u00a0— нужна колода 52",
      host: "Это может только создатель",
      few: "Нужно хотя бы двое за\u00a0столом",
      turn: "Сейчас не\u00a0ваш ход",
      card: "Этой карты уже нет",
      rule: "Так ходить нельзя",
      limit: "Больше подкинуть нельзя",
      empty: "Пустое сообщение"
    },
    rate: "Слишком часто\u00a0— подождите пару секунд",
    fail: "Не получилось\u00a0— попробуйте ещё раз",
    chat: {
      title: "Чат комнаты",
      close: "Закрыть чат",
      send: "Отправить",
      ph: "Сообщение",
      me: "Вы: ",
      fresh: "Новые сообщения",
      empty: "Здесь пока тихо. Напишите первым!",
      none: "Комната закрыта\u00a0— писать нельзя",
      gone: "Переписка стёрта\u00a0— после закрытия комнаты чат не\u00a0хранится",
      newForms: ["новое", "новых", "новых"],
      watcher: "зритель",
      err: {
        over: "Комната закрыта\u00a0— чат тоже",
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
  var fromMenu = false;
  var calm = false;
  var sel = "";
  var going = "";
  var guess = null;
  var drag = null;
  var noClick = 0;
  var pop = null;
  var dlg = null;
  var lastRole = "";
  var flyFrom = {};
  var rulesWant = null;
  var chat = { list: [], has: {}, last: 0, open: false, seen: -1, gone: false, had: false, busy: false, shownId: 0, prev: null };
  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (e) { mq = null; }
  calm = !!(mq && mq.matches);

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
  function useEl(id, attrs) {
    var u = svgEl("use", attrs);
    u.setAttribute("href", "#" + id);
    u.setAttributeNS(XL, "xlink:href", "#" + id);
    return u;
  }
  function glyph(s, cls) {
    var g = svgEl("svg", { viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" }, cls || "");
    g.appendChild(useEl("dk-" + s));
    return g;
  }
  function icon(name, cls) {
    var s = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, "dk-i" + (cls ? " " + cls : ""));
    var list = ICONS[name] || [];
    for (var i = 0; i < list.length; i++) { s.appendChild(svgEl("path", { d: list[i] })); }
    return s;
  }
  function setVar(n, k, v) {
    n.style.setProperty(k, v);
  }
  function px(v) {
    return (Math.round(v * 10) / 10) + "px";
  }
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function hash(s) {
    var h = 7;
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
  function anim(n, frames, opts) {
    if (calm || !n || typeof n.animate !== "function") { return null; }
    try { return n.animate(frames, opts); } catch (e) { return null; }
  }
  function done(a, fn) {
    if (!a) { fn(); return; }
    var fired = false;
    var go = function () {
      if (fired) { return; }
      fired = true;
      fn();
    };
    a.onfinish = go;
    a.oncancel = go;
    later(go, 2600);
  }

  function okCard(c) {
    return typeof c === "string" && /^(10|[2-9JQKA])[shdc]$/.test(c);
  }
  function rk(c) {
    return c.slice(0, -1);
  }
  function su(c) {
    return c.slice(-1);
  }
  function rv(c) {
    return RANKS.indexOf(rk(c));
  }
  function cardName(c) {
    return (RNAME[rk(c)] || rk(c)) + " " + (SNAME[su(c)] || "");
  }
  function trump() {
    return st && typeof st.trump === "string" && /^[shdc]$/.test(st.trump) ? st.trump : "";
  }
  function beats(a, d) {
    var t = trump();
    if (su(d) === su(a)) { return rv(d) > rv(a); }
    return su(d) === t && su(a) !== t;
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
    if (!p) { return T.anon; }
    if (typeof p.name === "string" && p.name.trim() !== "") { return p.name.trim(); }
    if (typeof p.username === "string" && p.username !== "") { return "@" + p.username; }
    return T.anon;
  }
  function isMe(id) {
    return !!(st && st.me && st.me.id === id);
  }
  function myId() {
    return st && st.me && typeof st.me.id === "number" ? st.me.id : 0;
  }
  function meP() {
    return st && st.me ? playerOf(st.me.id) : null;
  }
  function isHost() {
    return !!(st && st.me && st.host === st.me.id);
  }
  function rules() {
    var r = st && st.rules && typeof st.rules === "object" ? st.rules : {};
    return {
      deck: r.deck === 52 ? 52 : 36,
      flip: r.flip === true,
      throw: r.throw === "near" ? "near" : "all",
      cheat: r.cheat === true
    };
  }
  function seatMax() {
    return rules().deck === 52 ? 8 : 6;
  }
  function cardsOf(p) {
    return p && typeof p.cards === "number" && p.cards > 0 ? p.cards : 0;
  }
  function placeOf(p) {
    return p && typeof p.place === "number" && p.place > 0 ? p.place : 0;
  }
  function inGame(p) {
    return !!p && !placeOf(p) && cardsOf(p) > 0;
  }
  function lateOf(p) {
    return p && typeof p.late === "number" && p.late > 0 ? p.late : 0;
  }
  function nextAfter(id, skip) {
    var list = players();
    var n = list.length;
    var at = seatOf(id);
    if (at < 0 || !n) { return 0; }
    for (var k = 1; k <= n; k++) {
      var p = list[(at + k) % n];
      if (p && p.id !== skip && p.id !== id && inGame(p)) { return p.id; }
    }
    return 0;
  }
  function myHand() {
    var h = st && st.me && Array.isArray(st.me.hand) ? st.me.hand : [];
    var out = [];
    var seen = {};
    for (var i = 0; i < h.length; i++) {
      if (okCard(h[i]) && !seen[h[i]]) { seen[h[i]] = true; out.push(h[i]); }
    }
    return sortHand(out);
  }
  function suitOrder() {
    var t = trump();
    var bl = ["s", "c"].filter(function (s) { return s !== t; });
    var rd = ["h", "d"].filter(function (s) { return s !== t; });
    var a = bl.length >= rd.length ? bl : rd;
    var b = a === bl ? rd : bl;
    var out = [];
    for (var i = 0; i < a.length; i++) {
      out.push(a[i]);
      if (b[i]) { out.push(b[i]); }
    }
    var o = {};
    for (var j = 0; j < out.length; j++) { o[out[j]] = j; }
    if (t) { o[t] = 9; }
    return o;
  }
  function sortHand(list) {
    var o = suitOrder();
    return list.slice().sort(function (a, b) {
      var sa = o[su(a)] == null ? 5 : o[su(a)];
      var sb = o[su(b)] == null ? 5 : o[su(b)];
      if (sa !== sb) { return sa - sb; }
      return rv(a) - rv(b);
    });
  }
  function tableList() {
    var t = st && Array.isArray(st.table) ? st.table : [];
    var out = [];
    for (var i = 0; i < t.length; i++) {
      var p = t[i];
      if (p && okCard(p.a)) {
        out.push({ a: p.a, ab: typeof p.ab === "number" ? p.ab : 0, d: okCard(p.d) ? p.d : "", db: typeof p.db === "number" ? p.db : 0 });
      }
    }
    return out;
  }
  function unbeaten() {
    var t = tableList();
    var out = [];
    for (var i = 0; i < t.length; i++) { if (!t[i].d) { out.push(i); } }
    return out;
  }
  function limitN() {
    return st && st.first ? 5 : 6;
  }
  function cheatOn() {
    var p = meP();
    return !!(rules().cheat && p && p.caught !== true);
  }
  function mayThrow(id) {
    if (!st || id === st.def) { return false; }
    if (rules().throw === "all") { return true; }
    return id === st.att || id === nextAfter(st.def, st.def);
  }

  function role() {
    var r = { key: "", lead: false, thr: false, def: false, flip: false, take: false, pass: false, catcher: false };
    if (!st || st.phase !== "play" || !st.me) { return r; }
    var p = meP();
    if (!p) { return r; }
    r.catcher = rules().cheat;
    if (placeOf(p)) { r.key = "out"; return r; }
    var me = p.id;
    var tb = tableList();
    var w = st.wait;
    var n = myHand().length;
    if (w === "grace") { r.key = "grace"; return r; }
    if (w === "lead" && st.att === me && !tb.length && n) { r.lead = true; }
    var defP = playerOf(st.def);
    var room = tb.length < limitN() && unbeaten().length < cardsOf(defP);
    if (tb.length && st.def !== me && n && p.passed !== true && mayThrow(me) && room) { r.thr = true; }
    if (r.thr && w === "throw") { r.pass = true; }
    if (tb.length && st.def === me && st.took !== true && unbeaten().length) {
      r.def = true;
      r.take = true;
      if (rules().flip && tb.length + 1 <= limitN()) {
        var same = true;
        for (var i = 0; i < tb.length; i++) {
          if (tb[i].d || rk(tb[i].a) !== rk(tb[0].a)) { same = false; break; }
        }
        var nx = playerOf(nextAfter(me, me));
        if (same && nx && cardsOf(nx) >= tb.length + 1) { r.flip = true; }
      }
    }
    r.key = r.lead ? "lead" : r.def ? "def" : r.thr ? (r.pass ? "pass" : "thr") : "";
    return r;
  }
  function honestThrow(c) {
    var tb = tableList();
    for (var i = 0; i < tb.length; i++) {
      if (rk(tb[i].a) === rk(c) || (tb[i].d && rk(tb[i].d) === rk(c))) { return true; }
    }
    return false;
  }
  function beatTargets(c, honest) {
    var tb = tableList();
    var out = [];
    for (var i = 0; i < tb.length; i++) {
      if (!tb[i].d && (!honest || beats(tb[i].a, c))) { out.push(i); }
    }
    return out;
  }
  function flipWith(c, r) {
    var tb = tableList();
    return !!(r.flip && tb.length && rk(tb[0].a) === rk(c));
  }
  function judge(c, r) {
    if (r.lead) { return { ok: true, play: true }; }
    if (r.thr) {
      var h = honestThrow(c);
      return { ok: h, play: h || cheatOn() };
    }
    if (r.def) {
      var ok = beatTargets(c, true).length > 0 || flipWith(c, r);
      return { ok: ok, play: ok || cheatOn() };
    }
    return { ok: false, play: false };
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
    var m = /^dk([1-9][0-9]{0,9})$/.exec(key);
    return m ? parseInt(m[1], 10) : 0;
  }

  function sprite() {
    if (document.getElementById("dk-sprite")) { return; }
    var s = svgEl("svg", { width: "0", height: "0", "aria-hidden": "true", focusable: "false" }, "dk-sprite");
    s.id = "dk-sprite";
    var defs = svgEl("defs");
    for (var k in SUIT) {
      if (!Object.prototype.hasOwnProperty.call(SUIT, k)) { continue; }
      var sym = svgEl("symbol", { id: "dk-" + k, viewBox: "0 0 100 100" });
      var g = svgEl("g", { fill: "currentColor" });
      if (k === "c") {
        for (var j = 0; j < CLUB.length; j++) { g.appendChild(svgEl("circle", { cx: CLUB[j][0], cy: CLUB[j][1], r: 21 })); }
      }
      for (var i = 0; i < SUIT[k].length; i++) { g.appendChild(svgEl("path", { d: SUIT[k][i] })); }
      sym.appendChild(g);
      defs.appendChild(sym);
    }
    s.appendChild(defs);
    document.body.appendChild(s);
  }

  function paper(n, code) {
    var h = hash(code);
    setVar(n, "--px", (-(h % 220) / 16).toFixed(2) + "em");
    setVar(n, "--py", (-((h >> 8) % 220) / 16).toFixed(2) + "em");
    setVar(n, "--sx", (15 + (h >> 4) % 70) + "%");
    setVar(n, "--sy", (15 + (h >> 11) % 70) + "%");
    setVar(n, "--tx", (10 + (h >> 7) % 80) + "%");
    setVar(n, "--ty", (10 + (h >> 13) % 80) + "%");
  }
  function index(r, s, cls) {
    var x = el("span", "dk-ix" + (cls ? " " + cls : ""));
    x.setAttribute("aria-hidden", "true");
    x.appendChild(el("b", "", LAB[r] || r));
    x.appendChild(glyph(s));
    return x;
  }
  function face(code, tag) {
    var r = rk(code);
    var s = su(code);
    var court = r === "J" || r === "Q" || r === "K";
    var n = el(tag || "div", "dk-card dk-face " + (RED[s] ? "is-r" : "is-k") + (court ? " is-court" : "") + (r === "A" ? " is-ace" : "") + (r === "10" ? " is-ten" : ""));
    if (tag === "button") { n.type = "button"; }
    n.setAttribute("data-c", code);
    paper(n, code);
    n.appendChild(index(r, s, ""));
    n.appendChild(index(r, s, "dk-ix-b"));
    if (r === "A") {
      var a = el("span", "dk-ace" + (s === "s" ? " is-skull" : ""));
      a.setAttribute("aria-hidden", "true");
      if (s !== "s") { a.appendChild(glyph(s, "dk-ace-s")); }
      n.appendChild(a);
    } else if (court) {
      var c = el("span", "dk-cam");
      c.setAttribute("aria-hidden", "true");
      c.setAttribute("data-f", r);
      c.appendChild(glyph(s, "dk-med"));
      n.appendChild(c);
    } else {
      var list = PIPS[parseInt(r, 10)] || [];
      var p = svgEl("svg", { viewBox: "0 0 66 92", "aria-hidden": "true", focusable: "false" }, "dk-pips");
      for (var i = 0; i < list.length; i++) {
        var cx = (0.363 + list[i][0] * 0.274) * 66;
        var cy = (0.16 + list[i][1] * 0.68) * 92;
        var at = { x: (cx - 4.9).toFixed(2), y: (cy - 4.9).toFixed(2), width: "9.8", height: "9.8" };
        if (list[i][1] > 0.5) { at.transform = "rotate(180 " + cx.toFixed(2) + " " + cy.toFixed(2) + ")"; }
        p.appendChild(useEl("dk-" + s, at));
      }
      n.appendChild(p);
    }
    if (tag === "button") { n.setAttribute("aria-label", cardName(code)); }
    else {
      n.setAttribute("role", "img");
      n.setAttribute("aria-label", cardName(code));
    }
    return n;
  }
  function backCard(cls) {
    var n = el("div", "dk-card dk-back" + (cls ? " " + cls : ""));
    n.setAttribute("aria-hidden", "true");
    return n;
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
    var a = el("span", "dk-ava" + (cls ? " " + cls : ""));
    var seat = seatOf(id);
    a.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    a.setAttribute("aria-hidden", "true");
    a.appendChild(el("span", "dk-ava-l", letterOf(nameOf(id))));
    if (photos[id]) {
      a.appendChild(imgEl(photos[id]));
      a.classList.add("has-img");
    }
    return a;
  }
  function imgEl(u) {
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.className = "dk-img";
    img.src = u;
    return img;
  }

  function skeleton() {
    clear(root);
    root.className = "dk is-skel";
    var col = el("div", "dk-col");
    var head = el("div", "dk-head");
    head.setAttribute("aria-hidden", "true");
    head.appendChild(el("span", "dk-sk dk-sk-t"));
    col.appendChild(head);
    var fan = el("div", "dk-sk-fan");
    fan.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 3; i++) { fan.appendChild(backCard("dk-sk-card")); }
    col.appendChild(fan);
    var wood = el("div", "dk-sk-wood dk-wood");
    wood.setAttribute("aria-hidden", "true");
    col.appendChild(wood);
    root.appendChild(col);
    root.appendChild(el("p", "dk-sr", T.loading));
    ui = null;
  }

  function screen(kind) {
    closeChat(true);
    closeDialog();
    closePop();
    endDrag(true);
    stopped = true;
    window.clearTimeout(pollTimer);
    window.clearInterval(tickTimer);
    tickTimer = 0;
    clear(root);
    root.className = "dk is-screen";
    root.setAttribute("aria-busy", "false");
    root.removeAttribute("data-phase");
    ui = null;
    var col = el("div", "dk-col");
    var box = el("section", "dk-screen");
    var mark = el("div", "dk-screen-mark");
    mark.setAttribute("aria-hidden", "true");
    var b1 = backCard("dk-screen-c");
    var b2 = backCard("dk-screen-c");
    mark.appendChild(b1);
    mark.appendChild(b2);
    var ic = el("span", "dk-screen-i");
    ic.appendChild(icon(kind === "none" ? "door" : kind === "auth" ? "rotate" : "chat"));
    mark.appendChild(ic);
    box.appendChild(mark);
    var title = kind === "auth" ? T.authTitle : kind === "none" ? T.noneTitle : T.outsideTitle;
    var sub = kind === "auth" ? T.authSub : kind === "none" ? T.noneSub : T.outsideSub;
    box.appendChild(el("h1", "dk-screen-t", title));
    box.appendChild(el("p", "dk-screen-s", sub));
    if (inTelegram()) {
      var b = btn("dk-btn dk-btn-main", T.close);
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
    root.className = "dk";
    sprite();
    ui = { handEls: {}, tableEls: {}, pairEls: [], seatEls: {}, seatSig: "", roomSig: "", rulesSig: "", resSig: "" };
    var col = el("div", "dk-col");
    ui.col = col;

    ui.head = el("header", "dk-head");
    var ht = el("div", "dk-head-t");
    ui.title = el("h1", "dk-title", T.title);
    ui.sub = el("p", "dk-sub");
    ht.appendChild(ui.title);
    ht.appendChild(ui.sub);
    ui.head.appendChild(ht);
    ui.give = btn("dk-hbtn dk-give");
    ui.give.setAttribute("data-act", "give");
    ui.give.setAttribute("aria-label", T.giveUp);
    ui.give.appendChild(icon("flag"));
    ui.give.appendChild(el("span", "dk-hbtn-t", T.giveUp));
    ui.give.addEventListener("click", onGive);
    ui.head.appendChild(ui.give);
    ui.chatBtn = btn("dk-hbtn dk-chat-btn");
    ui.chatBtn.setAttribute("data-act", "chat");
    ui.chatBtn.setAttribute("aria-controls", "dk-chat");
    ui.chatBtn.setAttribute("aria-expanded", "false");
    ui.chatBtn.appendChild(icon("chat"));
    ui.chatBadge = el("span", "dk-badge");
    ui.chatBadge.setAttribute("aria-hidden", "true");
    ui.chatBadge.hidden = true;
    ui.chatBtn.appendChild(ui.chatBadge);
    ui.chatBtn.addEventListener("click", function () {
      if (chat.open) { closeChat(); } else { openChat(); }
    });
    ui.head.appendChild(ui.chatBtn);
    col.appendChild(ui.head);

    ui.result = el("section", "dk-result");
    ui.result.setAttribute("aria-live", "polite");
    col.appendChild(ui.result);

    ui.room = el("section", "dk-room");
    ui.hero = el("div", "dk-hero");
    ui.heroFan = el("div", "dk-hero-fan");
    ui.heroFan.setAttribute("aria-hidden", "true");
    for (var i = 0; i < FAN.length; i++) {
      var fc = face(FAN[i]);
      fc.removeAttribute("role");
      fc.removeAttribute("aria-label");
      setVar(fc, "--i", String(i - 1));
      ui.heroFan.appendChild(fc);
    }
    ui.hero.appendChild(ui.heroFan);
    ui.heroT = el("h2", "dk-hero-t");
    ui.heroS = el("p", "dk-hero-s");
    ui.hero.appendChild(ui.heroT);
    ui.hero.appendChild(ui.heroS);
    ui.timer = el("p", "dk-timer");
    ui.timer.setAttribute("role", "timer");
    ui.timer.appendChild(icon("clock"));
    ui.timerT = el("span", "dk-timer-t");
    ui.timer.appendChild(ui.timerT);
    ui.hero.appendChild(ui.timer);
    ui.room.appendChild(ui.hero);
    ui.table = el("div", "dk-lounge dk-wood");
    ui.tablePlate = el("p", "dk-plate dk-lounge-plate");
    ui.table.appendChild(ui.tablePlate);
    ui.loungeL = el("ul", "dk-lounge-l");
    ui.table.appendChild(ui.loungeL);
    ui.room.appendChild(ui.table);
    ui.rules = el("section", "dk-rules dk-parch");
    ui.room.appendChild(ui.rules);
    ui.quit = btn("dk-quit");
    ui.quit.setAttribute("data-act", "close");
    ui.quit.appendChild(icon("close"));
    ui.quit.appendChild(el("span", "", T.closeRoom));
    ui.quit.addEventListener("click", onQuit);
    ui.room.appendChild(ui.quit);
    ui.gone = el("p", "dk-gone");
    ui.gone.appendChild(icon("chat"));
    ui.gone.appendChild(el("span", "", T.chat.gone));
    ui.gone.hidden = true;
    ui.room.appendChild(ui.gone);
    col.appendChild(ui.room);

    ui.play = el("section", "dk-play");
    ui.seats = el("div", "dk-seats");
    ui.seats.setAttribute("role", "list");
    ui.play.appendChild(ui.seats);
    ui.board = el("div", "dk-board dk-wood");
    ui.top = el("div", "dk-top");
    ui.deck = el("div", "dk-deck");
    ui.trumpCard = null;
    ui.stack = backCard("dk-stack");
    ui.deck.appendChild(ui.stack);
    ui.top.appendChild(ui.deck);
    ui.tags = el("div", "dk-tags");
    ui.plate = el("p", "dk-plate");
    ui.plateN = el("b", "");
    ui.plate.appendChild(ui.plateN);
    ui.plate.appendChild(el("span", "", T.deckLeft));
    ui.tags.appendChild(ui.plate);
    ui.scrap = el("p", "dk-scrap");
    ui.scrap.appendChild(el("span", "dk-scrap-sh"));
    ui.scrapP = el("span", "dk-scrap-p");
    ui.scrapP.appendChild(el("span", "", T.trump));
    ui.scrapG = el("span", "dk-scrap-g");
    ui.scrapP.appendChild(ui.scrapG);
    ui.scrap.appendChild(ui.scrapP);
    ui.scrap.appendChild(el("i", "dk-pin"));
    ui.tags.appendChild(ui.scrap);
    ui.top.appendChild(ui.tags);
    ui.out = el("div", "dk-out");
    for (var o = 0; o < 3; o++) {
      var ob = backCard("dk-out-c");
      setVar(ob, "--i", String(o));
      ui.out.appendChild(ob);
    }
    ui.outT = el("span", "dk-out-t");
    ui.out.appendChild(ui.outT);
    ui.top.appendChild(ui.out);
    ui.board.appendChild(ui.top);
    ui.pairs = el("div", "dk-pairs");
    ui.pairs.setAttribute("role", "group");
    ui.pairs.addEventListener("click", onPairsClick);
    ui.slot = btn("dk-slot");
    ui.slot.setAttribute("data-act", "flipslot");
    ui.slot.appendChild(icon("swap"));
    ui.slot.appendChild(el("span", "dk-slot-t", T.flip));
    ui.slot.hidden = true;
    ui.slot.addEventListener("click", onSlot);
    ui.pairs.appendChild(ui.slot);
    ui.board.appendChild(ui.pairs);
    ui.acts = el("div", "dk-acts");
    ui.ring = makeRing("dk-ring-me");
    ui.acts.appendChild(ui.ring.root);
    var sb = el("div", "dk-acts-b");
    ui.stT = el("p", "dk-st-t");
    ui.stS = el("p", "dk-st-s");
    sb.appendChild(ui.stT);
    sb.appendChild(ui.stS);
    ui.acts.appendChild(sb);
    ui.acts.setAttribute("aria-live", "polite");
    ui.btns = el("div", "dk-acts-btns");
    ui.acts.appendChild(ui.btns);
    ui.board.appendChild(ui.acts);
    ui.hand = el("div", "dk-hand");
    ui.hand.setAttribute("role", "group");
    ui.board.appendChild(ui.hand);
    ui.watch = el("p", "dk-watch");
    ui.watch.appendChild(icon("eye"));
    ui.watchT = el("span", "", T.st.watchHand);
    ui.watch.appendChild(ui.watchT);
    ui.board.appendChild(ui.watch);
    ui.play.appendChild(ui.board);
    col.appendChild(ui.play);

    ui.dock = el("div", "dk-dock");
    ui.bar = el("div", "dk-bar");
    ui.dock.appendChild(ui.bar);
    col.appendChild(ui.dock);
    root.appendChild(col);

    chat.open = false;
    ui.chat = makeChat();
    root.appendChild(ui.chat);
    ui.fx = el("div", "dk-fx");
    ui.fx.setAttribute("aria-hidden", "true");
    root.appendChild(ui.fx);
    ui.toast = el("div", "dk-toast");
    ui.toast.setAttribute("role", "status");
    ui.toast.setAttribute("aria-live", "polite");
    root.appendChild(ui.toast);
    ui.net = el("div", "dk-net");
    ui.net.setAttribute("role", "status");
    ui.net.appendChild(icon("wifi"));
    ui.net.appendChild(el("span", "", T.net));
    root.appendChild(ui.net);

    ui.hand.addEventListener("click", onHandClick);
    ui.hand.addEventListener("pointerdown", onDown);
    ui.hand.addEventListener("keydown", onHandKey);
  }

  function makeRing(cls) {
    var r = { root: el("div", "dk-ring" + (cls ? " " + cls : "")) };
    r.root.setAttribute("role", "timer");
    var s = svgEl("svg", { viewBox: "0 0 48 48", "aria-hidden": "true", focusable: "false" }, "dk-ring-s");
    s.appendChild(svgEl("circle", { cx: 24, cy: 24, r: 20 }, "dk-ring-tr"));
    r.arc = svgEl("circle", { cx: 24, cy: 24, r: 20, "stroke-dasharray": RING.toFixed(2), "stroke-dashoffset": "0" }, "dk-ring-p");
    s.appendChild(r.arc);
    r.root.appendChild(s);
    r.time = el("span", "dk-ring-t");
    r.root.appendChild(r.time);
    return r;
  }

  function adopt(s, force) {
    if (!isState(s)) { return; }
    if (!force && st && typeof s.rev === "number" && typeof st.rev === "number" && s.rev < st.rev) { return; }
    offset = (typeof s.now === "number" ? s.now : Date.now()) - Date.now();
    var prev = st;
    var same = !!(prev && !force && s.rev === prev.rev);
    if (same) {
      st = s;
      tick();
      return;
    }
    var shots = ui && prev && prev.phase === "play" && s.phase === "play" ? snap() : null;
    st = s;
    if (!ui) { build(); }
    var news = takeLog(prev);
    scheme();
    if (rulesWant && s.phase !== "lobby" && s.phase !== "end") { rulesWant = null; }
    render(prev);
    if (shots) { motion(prev, news, shots); }
    else if (st.phase === "play" && prev && prev.phase !== "play") { deal(); }
    events(prev, news);
    tick();
    root.setAttribute("aria-busy", "false");
    if (s.phase === "done") {
      stopped = true;
      window.clearTimeout(pollTimer);
      endDrag(true);
      wipeChat();
    }
    wantPhotos();
  }

  function takeLog(prev) {
    var log = st && Array.isArray(st.log) ? st.log : [];
    var sq = st && typeof st.seq === "number" ? st.seq : 0;
    var out = [];
    if (lastN < 0 || !prev) {
      lastN = sq;
      return out;
    }
    for (var i = 0; i < log.length; i++) {
      var e = log[i];
      if (e && typeof e.n === "number" && e.n > lastN && typeof e.t === "string") { out.push(e); }
    }
    out.sort(function (a, b) { return a.n - b.n; });
    if (sq > lastN) { lastN = sq; }
    for (var j = 0; j < out.length; j++) { if (out[j].n > lastN) { lastN = out[j].n; } }
    return out;
  }

  function render(prev) {
    var ph = st.phase;
    root.setAttribute("data-phase", ph);
    root.setAttribute("data-role", st.me ? "player" : "watch");
    ui.sub.textContent = ph === "play" || ph === "end" ? T.round + (st.round || 1) : T.room + (st.id || gameId);
    renderHeadBtns();
    var playOn = ph === "play";
    ui.play.hidden = !playOn;
    ui.room.hidden = playOn;
    ui.result.hidden = !(ph === "end" || ph === "done");
    if (playOn) {
      closeDialogIf("close");
      renderPlay(prev);
    } else {
      closePop();
      endDrag(true);
      sel = "";
      closeDialogIf("give");
      renderResult();
      renderRoom();
    }
    renderBar();
    ui.gone.hidden = ph !== "done" || !chat.gone || !chat.had;
    drawChat();
  }

  function renderHeadBtns() {
    var me = meP();
    ui.give.hidden = !(st.phase === "play" && me && !placeOf(me));
    ui.give.disabled = busy;
    var on = !chat.gone && st.phase !== "done";
    ui.chatBtn.hidden = !on;
    if (!on && chat.open) { closeChat(true); }
    paintBadge();
  }

  function renderRoom() {
    var ph = st.phase;
    var list = players();
    var max = seatMax();
    var meSeat = !!st.me;
    if (ph === "lobby") {
      ui.heroT.textContent = T.lobbyWait;
      ui.heroS.textContent = isHost() ? T.lobbyHostSub : T.lobbyWaitSub;
    } else {
      ui.heroT.textContent = "";
      ui.heroS.textContent = "";
    }
    ui.hero.hidden = ph !== "lobby";
    ui.table.hidden = ph === "done";
    ui.rules.hidden = ph === "done";
    var sig = [ph, max, st.host, meSeat ? myId() : 0].concat(list.map(function (p) { return p.id + ":" + nameOf(p.id) + ":" + (photos[p.id] ? 1 : 0); })).join("|");
    if (sig !== ui.roomSig) {
      ui.roomSig = sig;
      ui.tablePlate.textContent = "";
      ui.tablePlate.appendChild(el("span", "", T.seatsPre));
      ui.tablePlate.appendChild(el("b", "", String(list.length)));
      ui.tablePlate.appendChild(el("span", "", T.seatsMid + max));
      clear(ui.loungeL);
      setVar(ui.table, "--cols", String(max > 6 ? 4 : 3));
      for (var i = 0; i < max; i++) {
        var p = list[i];
        var li = el("li", "dk-chair" + (p ? "" : " is-free"));
        if (p) {
          li.setAttribute("data-id", String(p.id));
          li.appendChild(avaEl(p.id, "dk-chair-a"));
          li.appendChild(el("span", "dk-chair-n", isMe(p.id) ? T.youCap : nameOf(p.id)));
          var tag = p.id === st.host ? T.host : isMe(p.id) ? "" : "";
          if (tag) { li.appendChild(el("span", "dk-chair-k", tag)); }
          if (isMe(p.id)) { li.classList.add("is-me"); }
        } else {
          li.appendChild(el("span", "dk-chair-a dk-chair-e"));
          li.appendChild(el("span", "dk-chair-n", T.free));
        }
        ui.loungeL.appendChild(li);
      }
    }
    renderRules();
    var me = meP();
    var q = "";
    if (me && isHost() && (ph === "lobby" || ph === "end")) { q = "close"; }
    ui.quit.hidden = !q;
    ui.quit.disabled = busy;
  }

  function renderRules() {
    var host = isHost() && (st.phase === "lobby" || st.phase === "end");
    var r = rules();
    if (rulesWant) {
      for (var k in rulesWant) {
        if (Object.prototype.hasOwnProperty.call(rulesWant, k)) { r[k] = rulesWant[k]; }
      }
    }
    var n = players().length;
    var sig = [host ? 1 : 0, r.deck, r.flip, r.throw, r.cheat, n > 6 ? 1 : 0, busy && busyAct === "rules" ? 1 : 0].join("|");
    if (sig === ui.rulesSig) { return; }
    ui.rulesSig = sig;
    clear(ui.rules);
    var h = el("div", "dk-rules-h");
    h.appendChild(el("h2", "dk-rules-t", T.rulesT));
    h.appendChild(el("p", "dk-rules-s", host ? T.rulesHost : T.rulesGuest));
    ui.rules.appendChild(h);
    var ul = el("ul", "dk-rules-l");
    var R = T.rules;
    ul.appendChild(ruleRow("deck", R.deck.t, n > 6 && host ? R.deck.full : r.deck === 52 ? R.deck.d52 : R.deck.d36, host ? seg("deck", [[36, "36"], [52, "52"]], r.deck, n > 6 ? { 36: true } : null) : valEl(r.deck === 52 ? R.deck.v52 : R.deck.v36)));
    ul.appendChild(ruleRow("flip", R.flip.t, R.flip.d, host ? toggle("flip", r.flip, R.flip.t) : valEl(r.flip ? T.yes : T.no, r.flip)));
    ul.appendChild(ruleRow("throw", R.throw.t, r.throw === "near" ? R.throw.dNear : R.throw.dAll, host ? seg("throw", [["all", R.throw.all], ["near", R.throw.near]], r.throw, null) : valEl(r.throw === "near" ? R.throw.near : R.throw.all)));
    ul.appendChild(ruleRow("cheat", R.cheat.t, R.cheat.d, host ? toggle("cheat", r.cheat, R.cheat.t) : valEl(r.cheat ? T.yes : T.no, r.cheat)));
    ui.rules.appendChild(ul);
  }
  function ruleRow(k, title, desc, ctl) {
    var li = el("li", "dk-rule");
    li.setAttribute("data-k", k);
    var t = el("div", "dk-rule-b");
    var id = "dk-rule-" + k;
    var tt = el("p", "dk-rule-t", title);
    tt.id = id;
    t.appendChild(tt);
    t.appendChild(el("p", "dk-rule-d", desc));
    li.appendChild(t);
    if (ctl.getAttribute("role") === "switch" || ctl.getAttribute("role") === "radiogroup") { ctl.setAttribute("aria-labelledby", id); }
    li.appendChild(ctl);
    return li;
  }
  function valEl(text, on) {
    var v = el("span", "dk-rule-v" + (on === true ? " is-on" : on === false ? " is-off" : ""), text);
    return v;
  }
  function toggle(k, on, label) {
    var b = btn("dk-sw" + (on ? " is-on" : ""));
    b.setAttribute("role", "switch");
    b.setAttribute("aria-checked", on ? "true" : "false");
    b.setAttribute("data-rule", k);
    b.appendChild(el("span", "dk-sw-k"));
    b.disabled = busy;
    b.addEventListener("click", function () {
      var v = {};
      v[k] = !on;
      setRules(v);
    });
    return b;
  }
  function seg(k, opts, cur, off) {
    var g = el("div", "dk-seg");
    g.setAttribute("role", "radiogroup");
    for (var i = 0; i < opts.length; i++) {
      (function (val, text) {
        var b = btn("dk-seg-o" + (val === cur ? " is-on" : ""), text);
        b.setAttribute("role", "radio");
        b.setAttribute("aria-checked", val === cur ? "true" : "false");
        b.setAttribute("data-rule", k);
        b.setAttribute("data-v", String(val));
        b.disabled = busy || !!(off && off[val]);
        b.addEventListener("click", function () {
          if (val === cur) { return; }
          var v = {};
          v[k] = val;
          setRules(v);
        });
        g.appendChild(b);
      })(opts[i][0], opts[i][1]);
    }
    return g;
  }
  function setRules(v) {
    if (busy) { return; }
    rulesWant = v;
    ui.rulesSig = "";
    renderRules();
    haptic("select");
    send({ act: "rules", rules: v }, null, function () { rulesWant = null; ui.rulesSig = ""; });
  }

  function renderResult() {
    var ph = st.phase;
    var box = ui.result;
    if (ph !== "end" && ph !== "done") { return; }
    var hands = st.hands && typeof st.hands === "object" ? st.hands : {};
    var sig = [ph, st.fool, st.why, st.round, myId()].concat(players().map(function (p) { return p.id + ":" + placeOf(p) + ":" + nameOf(p.id) + ":" + (Array.isArray(hands[p.id]) ? hands[p.id].join(",") : ""); })).join("|");
    if (sig === ui.resSig) { return; }
    ui.resSig = sig;
    clear(box);
    var why = typeof st.why === "string" ? st.why : "";
    var fool = typeof st.fool === "number" ? st.fool : null;
    var kind = why === "lobby" || why === "host" ? "closed" : fool === 0 || why === "draw" ? "draw" : fool ? "fool" : "closed";
    box.setAttribute("data-res", kind);
    var card = el("div", "dk-res dk-parch");
    var mark = el("div", "dk-res-mark");
    mark.setAttribute("aria-hidden", "true");
    mark.appendChild(kind === "fool" ? capSvg() : kind === "draw" ? drawSvg() : icon("door"));
    card.appendChild(mark);
    var title = kind === "fool" ? (isMe(fool) ? T.end.foolMe : T.end.foolPre + nameOf(fool)) : kind === "draw" ? T.end.draw : T.end.closed;
    if (ph === "done" && kind !== "closed") {
      card.appendChild(el("p", "dk-res-k", T.end.closed));
    }
    card.appendChild(el("h2", "dk-res-t", title));
    var sub = T.end.why[why] || "";
    if (sub) { card.appendChild(el("p", "dk-res-s", sub)); }
    if (kind !== "closed") {
      var order = players().filter(function (p) { return placeOf(p) > 0; }).sort(function (a, b) { return placeOf(a) - placeOf(b); });
      var rest = players().filter(function (p) { return !placeOf(p) && p.id !== fool; });
      order = order.concat(rest);
      if (fool) {
        var fp = playerOf(fool);
        if (fp && order.indexOf(fp) < 0) { order.push(fp); }
      }
      var ol = el("ol", "dk-places");
      for (var i = 0; i < order.length; i++) {
        var p = order[i];
        var li = el("li", "dk-place" + (p.id === fool ? " is-fool" : "") + (isMe(p.id) ? " is-me" : ""));
        var pl = placeOf(p);
        li.appendChild(el("span", "dk-place-n", p.id === fool ? "" : pl ? String(pl) : "–"));
        li.appendChild(avaEl(p.id, "dk-place-a"));
        li.appendChild(el("span", "dk-place-nm", isMe(p.id) ? T.youCap : nameOf(p.id)));
        if (p.id === fool) { li.appendChild(el("span", "dk-place-k", T.end.foolTag)); }
        var hd = Array.isArray(hands[p.id]) ? hands[p.id].filter(okCard) : [];
        if (hd.length) {
          var fan = el("div", "dk-mini");
          fan.setAttribute("role", "img");
          fan.setAttribute("aria-label", T.end.cards + ": " + hd.map(cardName).join(", "));
          var sorted = sortHand(hd);
          setVar(fan, "--n", String(sorted.length));
          for (var j = 0; j < sorted.length; j++) {
            var c = face(sorted[j]);
            c.removeAttribute("role");
            c.removeAttribute("aria-label");
            setVar(c, "--i", String(j));
            fan.appendChild(c);
          }
          li.appendChild(fan);
        }
        ol.appendChild(li);
      }
      card.appendChild(ol);
    }
    if (ph === "end") {
      card.appendChild(el("p", "dk-res-note", T.end.again));
    } else {
      card.appendChild(el("p", "dk-res-note", T.end.newRoom));
    }
    box.appendChild(card);
    if (ph === "end") {
      ui.endTimer = el("p", "dk-timer");
      ui.endTimer.setAttribute("role", "timer");
      ui.endTimer.appendChild(icon("clock"));
      ui.endTimerT = el("span", "dk-timer-t");
      ui.endTimer.appendChild(ui.endTimerT);
      box.appendChild(ui.endTimer);
    } else {
      ui.endTimer = null;
    }
  }
  function capSvg() {
    var s = svgEl("svg", { viewBox: "0 0 64 52", "aria-hidden": "true", focusable: "false" }, "dk-cap");
    s.appendChild(svgEl("path", { d: "M10 40C8 28 6 18 3 9c9 3 17 11 21 31z" }, "dk-cap-r"));
    s.appendChild(svgEl("path", { d: "M54 40c2-12 4-22 7-31-9 3-17 11-21 31z" }, "dk-cap-r"));
    s.appendChild(svgEl("path", { d: "M18 40c2-14 7-26 14-35 7 9 12 21 14 35z" }, "dk-cap-n"));
    s.appendChild(svgEl("path", { d: "M9 39h46a3 3 0 0 1 3 3v5H6v-5a3 3 0 0 1 3-3z" }, "dk-cap-b"));
    s.appendChild(svgEl("circle", { cx: 3.5, cy: 8.5, r: 3.4 }, "dk-cap-o"));
    s.appendChild(svgEl("circle", { cx: 32, cy: 5, r: 3.4 }, "dk-cap-o"));
    s.appendChild(svgEl("circle", { cx: 60.5, cy: 8.5, r: 3.4 }, "dk-cap-o"));
    return s;
  }
  function drawSvg() {
    var s = svgEl("svg", { viewBox: "0 0 64 52", "aria-hidden": "true", focusable: "false" }, "dk-cap");
    s.appendChild(svgEl("rect", { x: 12, y: 6, width: 24, height: 34, rx: 3, transform: "rotate(-12 24 23)" }, "dk-cap-b"));
    s.appendChild(svgEl("rect", { x: 28, y: 8, width: 24, height: 34, rx: 3, transform: "rotate(12 40 25)" }, "dk-cap-n"));
    return s;
  }

  function renderPlay(prev) {
    renderSeats();
    renderTop();
    var r = role();
    if (r.key !== lastRole) {
      if (r.key === "lead" || r.key === "def" || (r.key === "pass" && lastRole !== "thr")) { turnPing(); }
      lastRole = r.key;
      if (!r.def) { sel = ""; }
    }
    var h = myHand();
    if (sel && h.indexOf(sel) < 0) { sel = ""; }
    if (sel && r.def && !judge(sel, r).play) { sel = ""; }
    layout();
    renderTable(r);
    renderHand(r, h);
    renderActs(r);
    if (pop && !pairOfCard(pop.code)) { closePop(); }
  }

  function seatList() {
    var list = players();
    if (!st.me) { return list.slice(); }
    var at = seatOf(st.me.id);
    var out = [];
    for (var k = 1; k < list.length; k++) { out.push(list[(at + k) % list.length]); }
    return out;
  }
  function waitIds() {
    var w = st.wait;
    if (w === "lead") { return st.att ? [st.att] : []; }
    if (w === "def") { return st.def ? [st.def] : []; }
    if (w === "throw") {
      var out = [];
      var list = players();
      var tb = tableList();
      var defP = playerOf(st.def);
      var room = tb.length < limitN() && unbeaten().length < cardsOf(defP);
      if (!room) { return out; }
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (inGame(p) && p.passed !== true && mayThrow(p.id)) { out.push(p.id); }
      }
      return out;
    }
    return [];
  }
  function badgeOf(p) {
    var pl = placeOf(p);
    if (pl) { return { k: "out", t: T.badge.outPre + pl + T.badge.outPost }; }
    if (p.id === st.def) { return st.took ? { k: "took", t: T.badge.took } : { k: "def", t: T.badge.def }; }
    if (p.id === st.att) { return { k: "att", t: T.badge.att }; }
    if (p.passed === true && tableList().length) { return { k: "pass", t: T.badge.pass }; }
    return { k: "", t: "" };
  }

  function renderSeats() {
    var list = seatList();
    var sig = list.map(function (p) { return p.id; }).join(",");
    var W = ui.seats.clientWidth || (root.clientWidth - 16);
    var n = Math.max(1, list.length);
    var sw = Math.min(110, W / n);
    var av = n <= 2 ? 46 : n <= 3 ? 44 : sw >= 56 ? 40 : sw >= 46 ? 36 : 32;
    setVar(ui.seats, "--av", av + "px");
    ui.seats.classList.toggle("is-tight", sw < 62);
    ui.seats.setAttribute("data-n", String(list.length));
    if (sig !== ui.seatSig) {
      ui.seatSig = sig;
      clear(ui.seats);
      ui.seatEls = {};
      for (var i = 0; i < list.length; i++) {
        var s = makeSeat(list[i].id);
        ui.seatEls[list[i].id] = s;
        ui.seats.appendChild(s.root);
      }
    }
    var waits = waitIds();
    for (var j = 0; j < list.length; j++) { fillSeat(ui.seatEls[list[j].id], list[j], waits.indexOf(list[j].id) >= 0); }
    if (!list.length) { ui.seats.hidden = true; } else { ui.seats.hidden = false; }
  }
  function makeSeat(id) {
    var s = { id: id, photo: "", fanN: -1 };
    s.root = el("div", "dk-seat");
    s.root.setAttribute("role", "listitem");
    s.root.setAttribute("data-id", String(id));
    s.a = el("div", "dk-seat-a");
    s.ava = avaEl(id, "");
    s.a.appendChild(s.ava);
    s.ring = makeRing("dk-ring-seat");
    s.ring.time.hidden = true;
    s.a.appendChild(s.ring.root);
    s.ico = el("span", "dk-seat-ico");
    s.a.appendChild(s.ico);
    s.late = el("span", "dk-seat-late");
    s.a.appendChild(s.late);
    s.root.appendChild(s.a);
    s.fan = el("div", "dk-seat-fan");
    s.fan.setAttribute("aria-hidden", "true");
    s.cnt = el("b", "dk-seat-c");
    s.root.appendChild(s.fan);
    s.name = el("span", "dk-seat-n");
    s.root.appendChild(s.name);
    s.k = el("span", "dk-seat-k");
    s.root.appendChild(s.k);
    s.sr = el("span", "dk-sr");
    s.root.appendChild(s.sr);
    return s;
  }
  function fillSeat(s, p, waiting) {
    if (!s) { return; }
    var nm = nameOf(p.id);
    if (s.name.textContent !== nm) { s.name.textContent = nm; }
    if (photos[p.id] && s.photo !== photos[p.id]) {
      s.photo = photos[p.id];
      var old = s.ava.querySelector("img");
      if (old) { drop(old); }
      s.ava.appendChild(imgEl(photos[p.id]));
      s.ava.classList.add("has-img");
    }
    var b = badgeOf(p);
    s.root.setAttribute("data-st", b.k);
    s.k.textContent = b.t;
    s.root.classList.toggle("is-wait", !!waiting);
    s.root.classList.toggle("is-caught", p.caught === true);
    s.root.classList.toggle("is-host", p.id === st.host);
    clear(s.ico);
    s.ico.hidden = !(b.k === "att" || b.k === "def" || b.k === "took" || b.k === "pass" || b.k === "out");
    if (b.k === "att") { s.ico.appendChild(icon("sword")); }
    else if (b.k === "def") { s.ico.appendChild(icon("shield")); }
    else if (b.k === "took") { s.ico.appendChild(icon("hand")); }
    else if (b.k === "pass") { s.ico.appendChild(icon("check")); }
    else if (b.k === "out") { s.ico.appendChild(el("b", "", String(placeOf(p)))); }
    var late = lateOf(p);
    s.late.hidden = !late || !!placeOf(p);
    s.late.textContent = late ? "!" + late : "";
    var n = cardsOf(p);
    if (n !== s.fanN) {
      s.fanN = n;
      clear(s.fan);
      var k = Math.min(n, 6);
      for (var i = 0; i < k; i++) {
        var mb = el("i", "dk-mb");
        setVar(mb, "--d", String(i - (k - 1) / 2));
        s.fan.appendChild(mb);
      }
      s.cnt.textContent = String(n);
      if (n) { s.fan.appendChild(s.cnt); }
      s.fan.hidden = !n;
    }
    var bits = [nm, cardsOf(p) + " " + plural(cardsOf(p), ["карта", "карты", "карт"])];
    if (b.t) { bits.push(b.t); }
    if (p.caught === true) { bits.push(T.badge.caught); }
    if (late) { bits.push("пропусков " + late); }
    s.sr.textContent = bits.join(", ");
  }

  function renderTop() {
    var d = typeof st.deck === "number" && st.deck > 0 ? st.deck : 0;
    var bottom = okCard(st.bottom) ? st.bottom : "";
    if (!bottom || d === 0) {
      if (ui.trumpCard) { drop(ui.trumpCard); ui.trumpCard = null; }
    } else if (!ui.trumpCard || ui.trumpCard.getAttribute("data-c") !== bottom) {
      if (ui.trumpCard) { drop(ui.trumpCard); }
      ui.trumpCard = face(bottom);
      ui.trumpCard.classList.add("dk-trump");
      ui.deck.insertBefore(ui.trumpCard, ui.stack);
    }
    ui.stack.hidden = d < 2;
    ui.deck.setAttribute("data-n", String(d));
    setVar(ui.deck, "--thick", String(Math.min(6, Math.ceil(d / 6))));
    ui.deck.classList.toggle("is-empty", !d);
    ui.plateN.textContent = String(d);
    ui.plate.setAttribute("aria-label", d + " " + T.deckLeft);
    var t = trump();
    clear(ui.scrapG);
    if (t) { ui.scrapG.appendChild(glyph(t)); }
    ui.scrap.classList.toggle("is-r", !!RED[t]);
    ui.scrap.setAttribute("aria-label", T.trump + ": " + (STRUMP[t] || ""));
    ui.scrap.hidden = !t;
    var out = typeof st.out === "number" && st.out > 0 ? st.out : 0;
    ui.out.hidden = !out;
    ui.outT.textContent = T.out + " " + out;
    ui.out.setAttribute("data-n", String(Math.min(3, out)));
  }

  function layout() {
    if (!ui || !st || st.phase !== "play") { return; }
    var bw = ui.board.clientWidth;
    var bh = ui.board.clientHeight;
    if (!bw || !bh) { return; }
    var hasHand = !!st.me && !placeOf(meP());
    var hw = clamp(Math.round(bw * 0.19), 56, 86);
    var hh = hw * 92 / 66;
    var handH = hasHand ? Math.round(hh + 28) : 56;
    var actH = 52;
    var tw = Math.min(78, (bw - 20) / 4.25);
    var dw = 0;
    var topH = 0;
    for (var k = 0; k < 3; k++) {
      dw = Math.round(clamp(tw * 0.8, 38, 56));
      topH = Math.round(dw * 92 / 66 + 14);
      var avail = bh - topH - actH - handH - 8;
      tw = Math.min(tw, (avail - 16) / 3.4);
    }
    tw = Math.max(36, Math.floor(tw));
    if (tw < 46 && hasHand) {
      hw = Math.max(50, hw - (46 - tw));
      hh = hw * 92 / 66;
      handH = Math.round(hh + 28);
    }
    ui.L = { bw: bw, bh: bh, hw: hw, hh: hh, handH: handH, tw: tw, th: tw * 92 / 66, dw: dw, topH: topH, actH: actH };
    setVar(ui.board, "--hf", px(hw / 6.6));
    setVar(ui.board, "--tf", px(tw / 6.6));
    setVar(ui.board, "--df", px(dw / 6.6));
    setVar(ui.board, "--toph", topH + "px");
    setVar(ui.board, "--handh", handH + "px");
    setVar(ui.board, "--acth", actH + "px");
    ui.hand.hidden = !hasHand;
    ui.watch.hidden = hasHand;
  }

  function pairGeom(n) {
    var L = ui.L;
    var W = ui.pairs.clientWidth || L.bw;
    var H = ui.pairs.clientHeight || 200;
    var ox = L.tw * 0.3;
    var oy = L.th * 0.2;
    var pw = L.tw + ox + 4;
    var ph = L.th + oy + 4;
    var gx = Math.max(8, Math.min(22, (W - 3 * pw) / 4));
    var gy = Math.max(6, Math.min(18, (H - 2 * ph) / 3));
    var rows = n > 3 ? 2 : 1;
    var top0 = Math.max(0, (H - (rows * ph + (rows - 1) * gy)) / 2);
    var pos = [];
    for (var i = 0; i < n; i++) {
      var row = rows === 1 ? 0 : i < Math.ceil(n / 2) ? 0 : 1;
      var inRow = rows === 1 ? n : row === 0 ? Math.ceil(n / 2) : n - Math.ceil(n / 2);
      var col = row === 0 ? i : i - Math.ceil(n / 2);
      var rw = inRow * pw + (inRow - 1) * gx;
      var x0 = (W - rw) / 2;
      pos.push({ x: x0 + col * (pw + gx), y: top0 + row * (ph + gy) });
    }
    return { pos: pos, ox: ox, oy: oy, pw: pw, ph: ph };
  }

  function renderTable(r) {
    var tb = tableList();
    var showSlot = r.flip && !!sel && flipWith(sel, r);
    var hintSlot = r.flip && !sel && !drag && myHand().some(function (c) { return flipWith(c, r); });
    var slotOn = showSlot || hintSlot || !!(drag && drag.on && r.flip && flipWith(drag.code, r));
    var n = tb.length + (slotOn ? 1 : 0);
    var g = pairGeom(Math.max(1, n));
    var keep = {};
    var targets = sel && r.def ? beatTargets(sel, !cheatOn()) : [];
    var me = myId();
    for (var i = 0; i < tb.length; i++) {
      var pr = tb[i];
      var pe = ui.pairEls[i];
      if (!pe) {
        pe = el("div", "dk-pair");
        pe.setAttribute("data-i", String(i));
        ui.pairEls[i] = pe;
        ui.pairs.insertBefore(pe, ui.slot);
      }
      setVar(pe, "--x", px(g.pos[i].x));
      setVar(pe, "--y", px(g.pos[i].y));
      setVar(pe, "--pw", px(g.pw));
      setVar(pe, "--ph", px(g.ph));
      setVar(pe, "--ox", px(g.ox));
      setVar(pe, "--oy", px(g.oy));
      pe.classList.toggle("is-open", !pr.d);
      pe.classList.toggle("is-target", targets.indexOf(i) >= 0);
      var labs = [];
      var codes = [pr.a];
      if (pr.d) { codes.push(pr.d); }
      for (var j = 0; j < codes.length; j++) {
        var c = codes[j];
        keep[c] = true;
        var ce = ui.tableEls[c];
        if (!ce) {
          ce = face(c);
          ui.tableEls[c] = ce;
        }
        ce.classList.toggle("dk-a", j === 0);
        ce.classList.toggle("dk-d", j === 1);
        ce.classList.toggle("is-mine", (j === 0 ? pr.ab : pr.db) === me && !!me);
        setVar(ce, "--r", j === 1 ? (8 + (hash(c) % 7) - 3) + "deg" : ((hash(c) % 5) - 2) + "deg");
        if (ce.parentNode !== pe) { pe.appendChild(ce); }
        labs.push(cardName(c));
      }
      if (pr.d && pe.lastChild !== ui.tableEls[pr.d]) { pe.appendChild(ui.tableEls[pr.d]); }
      pe.setAttribute("aria-label", labs.join(" — "));
    }
    for (var x = ui.pairEls.length - 1; x >= tb.length; x--) {
      drop(ui.pairEls[x]);
      ui.pairEls.pop();
    }
    for (var code in ui.tableEls) {
      if (Object.prototype.hasOwnProperty.call(ui.tableEls, code) && !keep[code]) {
        if (!ui.tableEls[code].classList.contains("is-gone")) { drop(ui.tableEls[code]); }
        delete ui.tableEls[code];
      }
    }
    ui.slot.hidden = !slotOn;
    if (slotOn) {
      var sp = g.pos[tb.length];
      setVar(ui.slot, "--x", px(sp.x));
      setVar(ui.slot, "--y", px(sp.y));
      ui.slot.classList.toggle("is-target", showSlot || !!(drag && drag.on));
    }
    ui.pairs.classList.toggle("is-picking", !!sel && r.def);
    ui.pairs.classList.toggle("is-catch", catchable());
    ui.board.classList.toggle("is-grace", st.wait === "grace");
  }

  function handGeom(n) {
    var L = ui.L;
    var W = L.bw - 12;
    var hw = L.hw;
    var maxStride = hw * 0.64;
    var over = function (k, f) {
      var a = Math.min(3.4, 18 / Math.max(k, 1)) * f * (k - 1) / 2 * Math.PI / 180;
      return Math.max(0, L.hh * 1.3 * Math.sin(a) - hw / 2 * (1 - Math.cos(a)));
    };
    var stride = n > 1 ? Math.min(maxStride, (W - hw - 2 * over(n, 1)) / (n - 1)) : 0;
    var rows = 1;
    var minStride = hw * 0.26;
    if (n > 1 && stride < minStride) { rows = 2; }
    var out = [];
    var per = rows === 2 ? Math.ceil(n / 2) : n;
    for (var row = 0; row < rows; row++) {
      var from = row * per;
      var k = Math.min(per, n - from);
      var st2 = k > 1 ? Math.min(maxStride, (W - hw - 2 * over(k, rows === 2 ? 0.5 : 1)) / (k - 1)) : 0;
      var tot = hw + st2 * (k - 1);
      var x0 = (L.bw - tot) / 2;
      var ang = Math.min(3.4, 18 / Math.max(k, 1));
      var lift = rows === 2 ? (row === 0 ? 0 : L.hh * 0.36) : 0;
      for (var i = 0; i < k; i++) {
        var d = i - (k - 1) / 2;
        var arc = rows === 2 ? 0 : Math.min(1.6, 22 / Math.max(k * k, 1)) * d * d;
        out.push({ x: x0 + i * st2, y: 8 + lift + arc, r: d * (rows === 2 ? ang * 0.5 : ang), z: row * 100 + i + 1 });
      }
    }
    return { pos: out, rows: rows };
  }

  function renderHand(r, h) {
    if (!st.me || ui.hand.hidden) {
      for (var c0 in ui.handEls) {
        if (Object.prototype.hasOwnProperty.call(ui.handEls, c0)) { drop(ui.handEls[c0]); }
      }
      ui.handEls = {};
      return;
    }
    var keep = {};
    var g = handGeom(h.length);
    if (g.rows === 2 && ui.L) {
      setVar(ui.board, "--handh", Math.round(ui.L.hh * 1.36 + 24) + "px");
    }
    var mine = r.lead || r.thr || r.def;
    var hint = r.thr || r.def;
    for (var i = 0; i < h.length; i++) {
      var c = h[i];
      keep[c] = true;
      var ce = ui.handEls[c];
      if (!ce) {
        ce = face(c, "button");
        ce.classList.add("dk-hc");
        ui.handEls[c] = ce;
      }
      var j = judge(c, r);
      ce.classList.toggle("is-ok", hint && j.ok);
      ce.classList.toggle("is-no", mine && !j.play);
      ce.classList.toggle("is-sel", sel === c);
      ce.classList.toggle("is-going", going === c);
      ce.setAttribute("aria-disabled", mine && j.play ? "false" : "true");
      ce.setAttribute("aria-pressed", sel === c ? "true" : "false");
      var p = g.pos[i];
      setVar(ce, "--x", px(p.x));
      setVar(ce, "--y", px(p.y));
      setVar(ce, "--r", p.r.toFixed(2) + "deg");
      ce.style.zIndex = String(p.z);
      ce.tabIndex = 0;
      if (ce.parentNode !== ui.hand) { ui.hand.appendChild(ce); }
    }
    for (var code in ui.handEls) {
      if (Object.prototype.hasOwnProperty.call(ui.handEls, code) && !keep[code]) {
        drop(ui.handEls[code]);
        delete ui.handEls[code];
      }
    }
    ui.hand.classList.toggle("is-mine", mine);
    ui.hand.setAttribute("aria-label", h.length + " " + plural(h.length, ["карта", "карты", "карт"]));
  }

  function statusText(r) {
    var S = T.st;
    var me = meP();
    var w = st.wait;
    var out = { t: "", s: "", tone: "", mine: false };
    if (w === "grace") {
      out.t = st.took ? nameOf(st.def) + S.graceTook : S.grace;
      if (isMe(st.def) && st.took) { out.t = S.took; }
      out.s = rules().cheat && st.me ? S.graceSub : "";
      out.tone = "grace";
      return out;
    }
    if (me && placeOf(me)) {
      out.t = S.outPre + placeOf(me) + S.outPost;
      out.s = S.outSub;
      return out;
    }
    if (r.lead) { out.t = S.lead; out.s = S.leadSub; out.mine = true; }
    else if (r.def) {
      out.t = S.def;
      out.s = r.flip ? S.defFlip : unbeaten().length === 1 ? S.defOne : S.defSub;
      out.mine = true;
    } else if (me && st.def === me.id && st.took) { out.t = S.took; out.s = S.tookSub; }
    else if (r.pass) {
      if (st.took) { out.t = nameOf(st.def) + S.takesPost; out.s = S.takeSub; }
      else { out.t = S.bitoQ; out.s = S.bitoSub; }
      out.mine = true;
    } else if (r.thr) {
      var canAny = cheatOn() || myHand().some(function (c) { return judge(c, r).ok; });
      if (w === "def") {
        out.t = st.took ? nameOf(st.def) + S.takesPost : S.defOf + nameOf(st.def);
        out.s = canAny ? S.thrDef : "";
      } else { out.t = S.thr; out.s = S.thrSub; }
    }
    else if (me && me.passed === true && tableList().length) { out.t = S.passed; out.s = S.passedSub; }
    else if (w === "lead") { out.t = S.leadOf + nameOf(st.att); }
    else if (w === "def") { out.t = st.took ? nameOf(st.def) + S.takesPost : S.defOf + nameOf(st.def); }
    else if (w === "throw") { out.t = st.took ? nameOf(st.def) + S.takesPost : S.throwing; }
    if (!st.me) { out.s = S.watch; }
    var late = lateOf(me);
    if (me && late && !placeOf(me)) {
      out.s = S.latePre + late + S.latePost;
      out.tone = "late";
    }
    return out;
  }

  function renderActs(r) {
    var s = statusText(r);
    ui.stT.textContent = s.t;
    ui.stS.textContent = s.s;
    ui.stS.hidden = !s.s;
    ui.acts.setAttribute("data-tone", s.tone);
    ui.acts.classList.toggle("is-mine", s.mine);
    clear(ui.btns);
    if (r.def) {
      if (sel && flipWith(sel, r)) {
        var f = actBtn(T.flip, "flip", "dk-act-flip");
        f.addEventListener("click", function () { if (sel) { sendFlip(sel); } });
        ui.btns.appendChild(f);
      }
      var tk = actBtn(T.take, "take", "dk-act-take");
      tk.addEventListener("click", function () {
        haptic("impact", "medium");
        sel = "";
        send({ act: "take" });
      });
      ui.btns.appendChild(tk);
    }
    if (r.pass) {
      var label = st.took ? T.pass : T.bito;
      var pb = actBtn(label, "pass", "dk-act-pass");
      pb.addEventListener("click", function () {
        haptic("impact", "light");
        send({ act: "pass" });
      });
      ui.btns.appendChild(pb);
    }
    ui.btns.hidden = !ui.btns.firstChild;
  }
  function actBtn(text, act, cls) {
    var b = btn("dk-act " + cls, text);
    b.setAttribute("data-act", act);
    b.disabled = busy;
    if (busy && busyAct === act) { b.classList.add("is-busy"); }
    return b;
  }

  function renderBar() {
    var bar = ui.bar;
    clear(bar);
    var ph = st.phase;
    var me = meP();
    var list = players();
    if (ph === "lobby" || ph === "end") {
      if (!st.me) {
        var full = list.length >= seatMax();
        var j = mainBtn(full ? T.full : T.join, "");
        j.setAttribute("data-act", "join");
        j.disabled = busy || full;
        j.insertBefore(icon("seat"), j.firstChild);
        j.addEventListener("click", function () {
          haptic("impact", "medium");
          send({ act: "join" });
        });
        bar.appendChild(j);
      } else if (isHost()) {
        var few = list.length < 2;
        var s = mainBtn(ph === "end" ? T.again : T.start, "");
        s.setAttribute("data-act", "start");
        s.disabled = busy || few;
        if (few) {
          s.appendChild(el("span", "dk-btn-s", T.needTwo));
          s.classList.add("has-sub");
        }
        if (busy && busyAct === "start") { s.classList.add("is-busy"); }
        s.addEventListener("click", function () {
          haptic("impact", "heavy");
          send({ act: "start" });
        });
        bar.appendChild(s);
      } else if (me) {
        var l = btn("dk-btn dk-btn-ghost");
        l.setAttribute("data-act", "stand");
        l.appendChild(icon("door"));
        l.appendChild(el("span", "dk-btn-t", T.stand));
        l.disabled = busy;
        l.addEventListener("click", function () {
          haptic("impact", "light");
          send({ act: "leave" });
        });
        bar.appendChild(l);
      }
    } else if (ph === "done" && inTelegram()) {
      var x = mainBtn(T.close, "");
      x.setAttribute("data-act", "close");
      x.addEventListener("click", closeApp);
      bar.appendChild(x);
    }
    ui.dock.hidden = !bar.firstChild;
    root.classList.toggle("has-bar", !ui.dock.hidden);
  }
  function mainBtn(text, cls) {
    var b = btn("dk-btn dk-btn-main" + (cls ? " " + cls : ""));
    b.appendChild(el("span", "dk-btn-t", text));
    return b;
  }

  function tick() {
    if (!ui || !st) { return; }
    var due = typeof st.due === "number" ? st.due : 0;
    var span = typeof st.span === "number" && st.span > 0 ? st.span : 30000;
    var left = due ? Math.max(0, due - now()) : 0;
    var frac = due ? clamp(left / span, 0, 1) : 0;
    var ph = st.phase;
    if (ph === "lobby" || ph === "end") {
      var tt = due ? T.till + fmt(left) : "";
      if (ui.timerT && ui.timerT.textContent !== tt) { ui.timerT.textContent = tt; }
      if (ui.timer) { ui.timer.hidden = !due; }
      if (ui.endTimerT && ui.endTimerT.textContent !== tt) { ui.endTimerT.textContent = tt; }
      if (ui.endTimer) { ui.endTimer.hidden = !due; }
    }
    if (ph === "play") {
      var waits = waitIds();
      for (var id in ui.seatEls) {
        if (!Object.prototype.hasOwnProperty.call(ui.seatEls, id)) { continue; }
        var s = ui.seatEls[id];
        var on = waits.indexOf(s.id) >= 0 && !!due;
        s.ring.root.hidden = !on;
        if (on) {
          s.ring.arc.setAttribute("stroke-dashoffset", (RING * (1 - frac)).toFixed(2));
          s.ring.root.classList.toggle("is-low", left <= 10000);
        }
      }
      var mine = waits.indexOf(myId()) >= 0 || st.wait === "grace";
      ui.ring.root.hidden = !due;
      ui.ring.arc.setAttribute("stroke-dashoffset", (RING * (1 - frac)).toFixed(2));
      var sec = String(Math.max(0, Math.ceil(left / 1000)));
      if (ui.ring.time.textContent !== sec) { ui.ring.time.textContent = sec; }
      ui.ring.root.classList.toggle("is-me", mine);
      ui.ring.root.classList.toggle("is-low", mine && left <= 10000 && st.wait !== "grace");
      ui.ring.root.setAttribute("aria-label", fmt(left));
    }
    chatClock();
  }

  function snap() {
    var out = { hand: {}, table: {}, seats: {}, deck: null, out: null, handBox: null };
    if (!ui || !ui.L) { return out; }
    var k;
    for (k in ui.handEls) {
      if (Object.prototype.hasOwnProperty.call(ui.handEls, k)) { out.hand[k] = boxOf(ui.handEls[k]); }
    }
    for (k in ui.tableEls) {
      if (Object.prototype.hasOwnProperty.call(ui.tableEls, k)) { out.table[k] = boxOf(ui.tableEls[k]); out.table[k].node = ui.tableEls[k]; }
    }
    for (k in ui.seatEls) {
      if (Object.prototype.hasOwnProperty.call(ui.seatEls, k)) { out.seats[k] = boxOf(ui.seatEls[k].a); }
    }
    out.deck = boxOf(ui.deck);
    out.out = boxOf(ui.out.hidden ? ui.top : ui.out);
    if (ui.out.hidden) { out.out = { x: out.out.x + out.out.w / 2 - 30, y: out.out.y, w: 40, h: 56, r: 0 }; }
    out.handBox = boxOf(ui.hand.hidden ? ui.board : ui.hand);
    out.tw = ui.L.tw;
    out.hw = ui.L.hw;
    out.dw = ui.L.dw;
    return out;
  }
  function boxOf(n) {
    var r = n.getBoundingClientRect();
    var rot = 0;
    var v = n.style.getPropertyValue("--r");
    if (v) { rot = parseFloat(v) || 0; }
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: n.offsetWidth || r.width, h: n.offsetHeight || r.height, r: rot };
  }

  function flyIn(n, from, delay, dur) {
    if (calm || !from) { return; }
    var to = boxOf(n);
    var dx = from.x - to.x;
    var dy = from.y - to.y;
    var sc = from.w && to.w ? from.w / to.w : 1;
    var dr = (from.r || 0) - to.r;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sc - 1) < 0.02) { return; }
    anim(n, [
      { translate: dx.toFixed(1) + "px " + dy.toFixed(1) + "px", rotate: dr.toFixed(1) + "deg", scale: sc.toFixed(3) },
      { translate: "0px 0px", rotate: "0deg", scale: "1" }
    ], { duration: dur || 340, delay: delay || 0, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
  }
  function ghostAt(n, box, font) {
    n.classList.add("dk-ghost");
    setVar(n, "--gx", px(box.x - box.w / 2));
    setVar(n, "--gy", px(box.y - box.h / 2));
    n.style.fontSize = px(font);
    setVar(n, "--r", (box.r || 0) + "deg");
    ui.fx.appendChild(n);
    return n;
  }
  function flyOut(n, from, to, delay, fade, spin) {
    if (calm || !to) { drop(n); return; }
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    var sc = to.w && from.w ? to.w / from.w : 0.5;
    var a = anim(n, [
      { translate: "0px 0px", rotate: "0deg", scale: "1", opacity: 1 },
      { translate: dx.toFixed(1) + "px " + dy.toFixed(1) + "px", rotate: (spin || 0) + "deg", scale: sc.toFixed(3), opacity: fade ? 0 : 1 }
    ], { duration: 420, delay: delay || 0, easing: "cubic-bezier(.45,.05,.3,1)", fill: "both" });
    done(a, function () { drop(n); });
  }
  function seatBox(shots, id) {
    if (isMe(id)) { return shots.handBox ? { x: shots.handBox.x, y: shots.handBox.y, w: 30, h: 42, r: 0 } : null; }
    var s = shots.seats[id] || (ui.seatEls[id] ? boxOf(ui.seatEls[id].a) : null);
    return s ? { x: s.x, y: s.y, w: 22, h: 31, r: 0 } : null;
  }

  function motion(prev, news, shots) {
    if (calm) { cleanupGone(shots); return; }
    var me = myId();
    var caughtCard = {};
    var tookBy = 0;
    var bito = false;
    var draws = [];
    for (var i = 0; i < news.length; i++) {
      var e = news[i];
      if (e.t === "caught" && okCard(e.card)) { caughtCard[e.card] = e.who; }
      if (e.t === "took" && typeof e.by === "number") { tookBy = e.by; }
      if (e.t === "bito") { bito = true; }
      if (e.t === "draw" && typeof e.by === "number" && e.by !== me) { draws.push(e); }
    }
    var prevPairs = prev && Array.isArray(prev.table) ? prev.table : [];
    var pairOf = {};
    for (var p = 0; p < prevPairs.length; p++) {
      var pp = prevPairs[p];
      if (pp && okCard(pp.a)) { pairOf[pp.a] = pp; }
      if (pp && okCard(pp.d)) { pairOf[pp.d] = pp; }
    }
    var tb = tableList();
    var delayT = 0;
    for (var t = 0; t < tb.length; t++) {
      var codes = [[tb[t].a, tb[t].ab]];
      if (tb[t].d) { codes.push([tb[t].d, tb[t].db]); }
      for (var c = 0; c < codes.length; c++) {
        var code = codes[c][0];
        var by = codes[c][1];
        var n = ui.tableEls[code];
        if (!n) { continue; }
        if (shots.table[code]) { flyIn(n, shots.table[code], 0, 260); continue; }
        if (flyFrom[code]) {
          flyIn(n, flyFrom[code], 0, 260);
          continue;
        }
        if (shots.hand[code]) { flyIn(n, shots.hand[code], 0, 320); continue; }
        var sb = seatBox(shots, by);
        if (sb) {
          flyIn(n, { x: sb.x, y: sb.y, w: n.offsetWidth * 0.36, r: -24 }, delayT, 380);
          delayT += 90;
        }
      }
    }
    var h = myHand();
    var drawn = 0;
    for (var k = 0; k < h.length; k++) {
      var hn = ui.handEls[h[k]];
      if (!hn) { continue; }
      if (shots.hand[h[k]]) { flyIn(hn, shots.hand[h[k]], 0, 260); }
      else if (shots.table[h[k]]) { flyIn(hn, shots.table[h[k]], 60, 420); }
      else if (shots.deck) {
        flyIn(hn, { x: shots.deck.x, y: shots.deck.y, w: shots.dw || 40, r: -90 }, 260 + drawn * 70, 420);
        drawn++;
      }
    }
    for (var gc in shots.table) {
      if (!Object.prototype.hasOwnProperty.call(shots.table, gc)) { continue; }
      if (ui.tableEls[gc] || ui.handEls[gc]) { continue; }
      var box = shots.table[gc];
      var node = box.node;
      if (!node) { continue; }
      var dest = null;
      var pr = pairOf[gc];
      if (caughtCard[gc] != null) { dest = seatBox(shots, caughtCard[gc]); }
      else if (pr && pr.d === gc && caughtCard[pr.a] != null) { dest = seatBox(shots, pr.db); }
      else if (tookBy) { dest = seatBox(shots, tookBy); }
      else if (bito || (typeof st.out === "number" && prev && typeof prev.out === "number" && st.out > prev.out)) { dest = shots.out; }
      else if (prev && prev.took && prev.def) { dest = seatBox(shots, prev.def); }
      else { dest = shots.out; }
      node.classList.add("is-gone");
      ghostAt(node, box, box.w / 6.6);
      var outPile = dest === shots.out;
      flyOut(node, box, dest, outPile ? 120 : 60, true, outPile ? (hash(gc) % 40) - 20 : -30);
    }
    var dn = 0;
    for (var d = 0; d < draws.length && dn < 12; d++) {
      var to = seatBox(shots, draws[d].by);
      var cnt = Math.min(3, typeof draws[d].count === "number" ? draws[d].count : 1);
      for (var q = 0; q < cnt; q++) {
        flyBack(shots.deck, to, 240 + dn * 80);
        dn++;
      }
    }
    flyFrom = {};
    clearGhosts();
  }
  function cleanupGone(shots) {
    for (var gc in shots.table) {
      if (Object.prototype.hasOwnProperty.call(shots.table, gc) && !ui.tableEls[gc] && shots.table[gc].node) { drop(shots.table[gc].node); }
    }
    flyFrom = {};
    clearGhosts();
  }
  function clearGhosts() {
    var g = ui.fx.querySelectorAll(".dk-drag");
    for (var i = 0; i < g.length; i++) { drop(g[i]); }
  }
  function flyBack(from, to, delay) {
    if (calm || !from || !to) { return; }
    var n = backCard("dk-fly");
    var w = ui.L ? ui.L.dw : 40;
    ghostAt(n, { x: from.x, y: from.y, w: w, h: w * 92 / 66, r: 0 }, w / 6.6);
    n.style.opacity = "0";
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    var a = anim(n, [
      { translate: "0px 0px", scale: "1", rotate: "0deg", opacity: 1 },
      { translate: dx.toFixed(1) + "px " + dy.toFixed(1) + "px", scale: "0.45", rotate: "-20deg", opacity: 0.2 }
    ], { duration: 460, delay: delay, easing: "cubic-bezier(.45,.05,.3,1)", fill: "both" });
    done(a, function () { drop(n); });
  }
  function deal() {
    if (calm || !ui || !ui.L) { return; }
    var deckB = boxOf(ui.deck);
    var list = seatList();
    var k = 0;
    for (var r = 0; r < 2; r++) {
      for (var i = 0; i < list.length; i++) {
        if (!ui.seatEls[list[i].id]) { continue; }
        flyBack(deckB, seatBox({ seats: {}, handBox: null }, list[i].id), 120 + k * 60);
        k++;
      }
    }
    var h = myHand();
    for (var j = 0; j < h.length; j++) {
      var n = ui.handEls[h[j]];
      if (n) { flyIn(n, { x: deckB.x, y: deckB.y, w: ui.L.dw, r: -90 }, 200 + j * 70, 440); }
    }
  }

  function events(prev, news) {
    for (var i = 0; i < news.length; i++) {
      var e = news[i];
      if (e.t === "caught") { caughtShow(e); }
      else if (e.t === "outp" && typeof e.by === "number") {
        var s = ui.seatEls[e.by];
        if (s && !calm) {
          s.root.classList.remove("is-pop");
          void s.root.offsetWidth;
          s.root.classList.add("is-pop");
        }
        if (isMe(e.by)) { haptic("note", "success"); }
      }
    }
    if (prev && prev.phase === "play" && st.phase === "end") {
      if (st.me && st.fool === st.me.id) { haptic("note", "error"); }
      else if (st.me) { haptic("note", "success"); }
      else { haptic("note", "warning"); }
    }
    if (prev && prev.phase !== "play" && st.phase === "play") { haptic("impact", "medium"); }
  }

  function caughtShow(e) {
    if (!ui || !ui.board) { return; }
    var old = ui.board.querySelector(".dk-caught");
    if (old) { drop(old); }
    var box = el("div", "dk-caught");
    box.setAttribute("role", "status");
    var c = el("div", "dk-caught-c dk-parch");
    c.appendChild(el("p", "dk-caught-t", T.caughtT));
    if (okCard(e.card)) {
      var f = face(e.card);
      f.classList.add("dk-caught-card");
      c.appendChild(f);
    }
    var dl = el("dl", "dk-caught-l");
    dl.appendChild(el("dt", "", T.caughtWho));
    dl.appendChild(el("dd", "", isMe(e.who) ? T.youCap : nameOf(e.who)));
    dl.appendChild(el("dt", "", T.caughtBy));
    dl.appendChild(el("dd", "", isMe(e.by) ? T.youCap : nameOf(e.by)));
    c.appendChild(dl);
    c.appendChild(el("p", "dk-caught-s", T.caughtBack));
    box.appendChild(c);
    box.addEventListener("click", function () { drop(box); });
    ui.board.appendChild(box);
    if (isMe(e.who)) { haptic("note", "error"); }
    else if (isMe(e.by)) { haptic("note", "success"); }
    else { haptic("impact", "heavy"); }
    var s = ui.seatEls[e.who];
    if (s) {
      s.root.classList.remove("is-busted");
      void s.root.offsetWidth;
      s.root.classList.add("is-busted");
    }
    later(function () {
      box.classList.add("is-out");
      later(function () { drop(box); }, calm ? 0 : 320);
    }, calm ? 2400 : 2200);
  }

  function turnPing() {
    later(function () {
      haptic("impact", "rigid");
    }, calm ? 100 : 380);
  }

  function catchable() {
    return !!(st && st.phase === "play" && st.me && rules().cheat && tableList().length);
  }
  function pairOfCard(code) {
    var tb = tableList();
    for (var i = 0; i < tb.length; i++) {
      if (tb[i].a === code) { return { i: i, by: tb[i].ab, pair: tb[i] }; }
      if (tb[i].d === code) { return { i: i, by: tb[i].db, pair: tb[i] }; }
    }
    return null;
  }

  function onPairsClick(e) {
    if (Date.now() < noClick) { return; }
    var t = e.target;
    if (!t || !t.closest) { return; }
    if (t.closest(".dk-slot")) { return; }
    var pe = t.closest(".dk-pair");
    var ce = t.closest(".dk-card");
    if (!pe) {
      closePop();
      return;
    }
    var i = parseInt(pe.getAttribute("data-i"), 10);
    var r = role();
    if (sel && r.def && !busy) {
      var tb = tableList();
      if (tb[i] && !tb[i].d) {
        if (beats(tb[i].a, sel) || cheatOn()) {
          sendBeat(sel, i);
          return;
        }
        haptic("note", "warning");
        shake(pe);
        return;
      }
    }
    if (ce && catchable()) {
      var code = ce.getAttribute("data-c");
      var info = pairOfCard(code);
      if (info && info.by !== myId()) {
        openPop(code, ce);
        return;
      }
    }
    closePop();
  }
  function onSlot() {
    var r = role();
    if (sel && flipWith(sel, r)) { sendFlip(sel); return; }
    var h = myHand();
    for (var i = 0; i < h.length; i++) {
      if (flipWith(h[i], r)) {
        sel = h[i];
        haptic("select");
        renderPlay(null);
        return;
      }
    }
  }

  function openPop(code, ce) {
    closePop();
    var b = ui.board.getBoundingClientRect();
    var r = ce.getBoundingClientRect();
    var box = el("div", "dk-pop");
    var go = btn("dk-pop-b");
    go.setAttribute("data-act", "catch");
    go.appendChild(icon("eye"));
    go.appendChild(el("span", "", T.catchIt));
    go.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var c = code;
      closePop();
      haptic("impact", "heavy");
      send({ act: "catch", card: c });
    });
    box.appendChild(go);
    var x = r.left + r.width / 2 - b.left;
    setVar(box, "--x", px(x));
    setVar(box, "--y", px(r.top - b.top));
    box.classList.toggle("is-below", r.top - b.top < 70);
    if (r.top - b.top < 70) { setVar(box, "--y", px(r.bottom - b.top)); }
    ui.board.appendChild(box);
    var w = box.offsetWidth;
    var cx = clamp(x, w / 2 + 6, b.width - w / 2 - 6);
    setVar(box, "--x", px(cx));
    ce.classList.add("is-eyed");
    pop = { code: code, box: box, card: ce, timer: later(closePop, 5000) };
    haptic("select");
    call(function () { go.focus({ preventScroll: true }); });
  }
  function closePop() {
    if (!pop) { return; }
    window.clearTimeout(pop.timer);
    drop(pop.box);
    if (pop.card) { pop.card.classList.remove("is-eyed"); }
    pop = null;
  }

  function codeOf(t) {
    var n = t && t.closest ? t.closest(".dk-hc") : null;
    return n ? n.getAttribute("data-c") : "";
  }
  function onHandClick(e) {
    if (Date.now() < noClick) { return; }
    var c = codeOf(e.target);
    if (!c) { return; }
    tapCard(c);
  }
  function onHandKey(e) {
    var c = codeOf(e.target);
    if (!c) { return; }
    var h = myHand();
    var i = h.indexOf(c);
    var j = -1;
    if (e.key === "ArrowLeft") { j = Math.max(0, i - 1); }
    else if (e.key === "ArrowRight") { j = Math.min(h.length - 1, i + 1); }
    else if (e.key === "Escape" && sel) {
      sel = "";
      renderPlay(null);
      return;
    } else { return; }
    e.preventDefault();
    var n = ui.handEls[h[j]];
    if (n) { call(function () { n.focus({ preventScroll: true }); }); }
  }
  function tapCard(c) {
    if (busy || !st || st.phase !== "play") { return; }
    closePop();
    var r = role();
    var j = judge(c, r);
    var n = ui.handEls[c];
    if (!j.play) {
      haptic("note", "warning");
      if (n) { shake(n); }
      return;
    }
    if (r.lead || r.thr) {
      sendPlay(c);
      return;
    }
    if (r.def) {
      if (sel === c) {
        sel = "";
        haptic("select");
        renderPlay(null);
        return;
      }
      var hon = beatTargets(c, true);
      var open = unbeaten();
      if (open.length === 1 && hon.length === 1 && !flipWith(c, r)) {
        sendBeat(c, open[0]);
        return;
      }
      sel = c;
      haptic("select");
      renderPlay(null);
    }
  }
  function shake(n) {
    if (calm) { return; }
    n.classList.remove("is-nope");
    void n.offsetWidth;
    n.classList.add("is-nope");
    later(function () { n.classList.remove("is-nope"); }, 420);
  }
  function sendPlay(c) {
    haptic("impact", "light");
    sel = "";
    going = c;
    guessMove("play", c, -1);
    send({ act: "play", card: c });
  }
  function sendBeat(c, i) {
    haptic("impact", "medium");
    sel = "";
    going = c;
    guessMove("beat", c, i);
    send({ act: "beat", card: c, on: i });
  }
  function guessMove(act, c, i) {
    guess = null;
    if (busy || !ui || !st || st.phase !== "play" || !st.me || !Array.isArray(st.me.hand) || !Array.isArray(st.table)) { return; }
    var k = st.me.hand.indexOf(c);
    if (k < 0) { return; }
    var me = myId();
    var s = JSON.parse(JSON.stringify(st));
    s.me.hand.splice(k, 1);
    if (act === "beat") {
      var pr = s.table[i];
      if (!pr || pr.d) { return; }
      pr.d = c;
      pr.db = me;
    } else {
      s.table.push({ a: c, ab: me, d: null, db: null });
    }
    for (var p = 0; p < s.players.length; p++) {
      if (s.players[p].id === me && s.players[p].cards > 0) { s.players[p].cards--; }
    }
    var prev = st;
    var shots = snap();
    guess = prev;
    st = s;
    render(prev);
    motion(prev, [], shots);
  }
  function sendFlip(c) {
    haptic("impact", "medium");
    sel = "";
    going = c;
    send({ act: "flip", card: c });
  }

  function onDown(e) {
    if (e.button != null && e.button !== 0) { return; }
    var n = e.target && e.target.closest ? e.target.closest(".dk-hc") : null;
    if (!n || busy || !st || st.phase !== "play") { return; }
    var c = n.getAttribute("data-c");
    drag = { code: c, node: n, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, ghost: null, target: null, dx: 0, dy: 0 };
    call(function () { n.setPointerCapture(e.pointerId); });
    n.addEventListener("pointermove", onMove);
    n.addEventListener("pointerup", onUp);
    n.addEventListener("pointercancel", onCancel);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    var dx = e.clientX - drag.x0;
    var dy = e.clientY - drag.y0;
    if (!drag.on) {
      if (dx * dx + dy * dy < 100) { return; }
      var r = role();
      if (!judge(drag.code, r).play) {
        endDrag(true);
        return;
      }
      startDrag(e);
    }
    e.preventDefault();
    moveDrag(e.clientX, e.clientY);
  }
  function startDrag(e) {
    var n = drag.node;
    var b = boxOf(n);
    drag.on = true;
    drag.dx = e.clientX - b.x;
    drag.dy = e.clientY - b.y;
    closePop();
    var g = face(drag.code);
    g.classList.add("dk-drag");
    ghostAt(g, { x: b.x, y: b.y, w: b.w, h: b.h, r: 0 }, b.w / 6.6);
    drag.ghost = g;
    drag.w = b.w;
    drag.h = b.h;
    n.classList.add("is-lifted");
    root.classList.add("is-drag");
    if (role().def) {
      sel = drag.code;
      renderTable(role());
    }
    haptic("select");
  }
  function moveDrag(x, y) {
    var g = drag.ghost;
    if (!g) { return; }
    setVar(g, "--gx", px(x - drag.dx - drag.w / 2));
    setVar(g, "--gy", px(y - drag.dy - drag.h / 2));
    var t = dropAt(x, y);
    var key = t ? t.kind + (t.i != null ? t.i : "") : "";
    if (key !== (drag.target ? drag.target.key : "")) {
      var old = ui.pairs.querySelectorAll(".is-over");
      for (var i = 0; i < old.length; i++) { old[i].classList.remove("is-over"); }
      ui.board.classList.remove("is-over");
      if (t && t.kind === "pair" && ui.pairEls[t.i]) { ui.pairEls[t.i].classList.add("is-over"); }
      if (t && t.kind === "slot") { ui.slot.classList.add("is-over"); }
      if (t && t.kind === "table") { ui.board.classList.add("is-over"); }
      if (t) { haptic("select"); }
      drag.target = t ? { kind: t.kind, i: t.i, key: key } : null;
    }
  }
  function inBox(x, y, r, pad) {
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  }
  function dropAt(x, y) {
    var r = role();
    var c = drag.code;
    if (r.def) {
      if (!ui.slot.hidden && flipWith(c, r) && inBox(x, y, ui.slot.getBoundingClientRect(), 10)) { return { kind: "slot" }; }
      var tb = tableList();
      var best = -1;
      var bd = 1e9;
      for (var i = 0; i < tb.length; i++) {
        if (tb[i].d || !ui.pairEls[i]) { continue; }
        if (!beats(tb[i].a, c) && !cheatOn()) { continue; }
        var pr = ui.pairEls[i].getBoundingClientRect();
        if (!inBox(x, y, pr, 14)) { continue; }
        var d = Math.abs(x - (pr.left + pr.right) / 2) + Math.abs(y - (pr.top + pr.bottom) / 2);
        if (d < bd) { bd = d; best = i; }
      }
      return best >= 0 ? { kind: "pair", i: best } : null;
    }
    if (r.lead || r.thr) {
      var hb = ui.hand.getBoundingClientRect();
      var bb = ui.board.getBoundingClientRect();
      if (inBox(x, y, bb, 0) && y < hb.top + 10) { return { kind: "table" }; }
    }
    return null;
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    var d = drag;
    if (!d.on) {
      endDrag(false);
      return;
    }
    noClick = Date.now() + 400;
    var t = d.target;
    var g = d.ghost;
    var ok = false;
    if (t && !busy) {
      if (t.kind === "pair") { ok = true; flyFrom[d.code] = boxOf(g); sendBeat(d.code, t.i); }
      else if (t.kind === "slot") { ok = true; flyFrom[d.code] = boxOf(g); sendFlip(d.code); }
      else if (t.kind === "table") { ok = true; flyFrom[d.code] = boxOf(g); sendPlay(d.code); }
    }
    if (ok) {
      d.ghost = null;
      d.node.classList.remove("is-lifted");
      d.node.classList.add("is-going");
      later(function () { drop(g); }, 1500);
    } else if (g && !calm) {
      var home = boxOf(d.node);
      var gb = boxOf(g);
      d.ghost = null;
      var a = anim(g, [{ translate: "0px 0px" }, { translate: (home.x - gb.x).toFixed(1) + "px " + (home.y - gb.y).toFixed(1) + "px" }], { duration: 220, easing: "cubic-bezier(.2,.75,.25,1)", fill: "forwards" });
      done(a, function () {
        drop(g);
        d.node.classList.remove("is-lifted");
      });
      haptic("note", "warning");
    }
    if (!ok && role().def && t == null) { sel = ""; }
    endDrag(false);
    if (st && st.phase === "play") { renderTable(role()); renderHand(role(), myHand()); }
  }
  function onCancel(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    endDrag(true);
  }
  function endDrag(hard) {
    if (!drag) { return; }
    var d = drag;
    drag = null;
    d.node.removeEventListener("pointermove", onMove);
    d.node.removeEventListener("pointerup", onUp);
    d.node.removeEventListener("pointercancel", onCancel);
    call(function () { d.node.releasePointerCapture(d.id); });
    if (d.ghost) {
      drop(d.ghost);
      d.node.classList.remove("is-lifted");
    }
    if (hard) { d.node.classList.remove("is-lifted"); }
    root.classList.remove("is-drag");
    if (ui && ui.board) {
      ui.board.classList.remove("is-over");
      var old = ui.pairs.querySelectorAll(".is-over");
      for (var i = 0; i < old.length; i++) { old[i].classList.remove("is-over"); }
      ui.slot.classList.remove("is-over");
    }
  }

  function onGive() {
    if (busy) { return; }
    haptic("impact", "light");
    dialog("give", T.giveAsk, T.giveSub, T.giveYes, "flag", function () { send({ act: "leave" }); });
  }
  function onQuit() {
    if (busy) { return; }
    haptic("impact", "light");
    dialog("close", T.closeAsk, st && st.phase === "end" ? T.closeSubEnd : T.closeSub, T.closeYes, "close", function () { send({ act: "leave" }); });
  }

  function dialog(kind, title, text, yesText, ico, onYes) {
    closeDialog();
    var back = el("div", "dk-dlg");
    var card = el("div", "dk-dlg-card");
    card.setAttribute("role", "alertdialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "dk-dlg-t");
    card.setAttribute("aria-describedby", "dk-dlg-s");
    var mk = el("span", "dk-dlg-i");
    mk.appendChild(icon(ico));
    card.appendChild(mk);
    var t = el("h2", "dk-dlg-t", title);
    t.id = "dk-dlg-t";
    card.appendChild(t);
    var p = el("p", "dk-dlg-s", text);
    p.id = "dk-dlg-s";
    card.appendChild(p);
    var row = el("div", "dk-dlg-btns");
    var no = btn("dk-btn dk-btn-ghost", T.cancel);
    no.setAttribute("data-act", "no");
    var yes = btn("dk-btn dk-btn-danger", yesText);
    yes.setAttribute("data-act", "yes");
    var d = { back: back, kind: kind, onKey: null, prev: document.activeElement };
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
  function closeDialogIf(kind) {
    if (dlg && dlg.kind === kind) { closeDialog(); }
  }

  function errText(code, body) {
    if (code === "full" && body && body.act === "rules") { return T.err.fullDeck; }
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

  function send(body, after, always) {
    if (busy || !st) { return; }
    busy = true;
    busyAct = body.act || "";
    if (ui && st) { softRender(); }
    actSeq = ++seq;
    window.clearTimeout(pollTimer);
    post(body).then(function (res) {
      var h = classify(res);
      var undo = guess;
      guess = null;
      busy = false;
      busyAct = "";
      if (always) { always(); }
      going = "";
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        if (after) { after(); }
        adopt(h.state, true);
        if (body.act === "join") { haptic("note", "success"); }
        if (body.act === "catch" && h.state.note === "honest") { toast(T.honest); haptic("note", "warning"); }
      } else if (h.state) {
        flyFrom = {};
        clearGhosts();
        adopt(h.state, true);
        toast(h.rate ? T.rate : errText(h.code, body));
        haptic("note", "error");
      } else {
        flyFrom = {};
        clearGhosts();
        if (undo) { adopt(undo, true); }
        toast(h.rate ? T.rate : T.fail);
        haptic("note", "error");
      }
      if (ui && st) { softRender(); }
      schedule(pollMs());
    }, function () {
      busy = false;
      busyAct = "";
      going = "";
      if (always) { always(); }
      flyFrom = {};
      clearGhosts();
      var undo = guess;
      guess = null;
      if (undo) { adopt(undo, true); }
      if (ui && st) { softRender(); }
      toast(T.fail);
      haptic("note", "error");
      schedule(pollMs());
    });
  }
  function softRender() {
    if (!ui || !st) { return; }
    renderHeadBtns();
    renderBar();
    if (st.phase === "play") {
      var r = role();
      renderHand(r, myHand());
      renderActs(r);
    } else {
      ui.rulesSig = "";
      renderRules();
      ui.quit.disabled = busy;
    }
  }

  function schedule(ms) {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
    if (stopped) { return; }
    pollTimer = later(poll, ms);
  }
  function pollMs() {
    return st && st.phase === "play" ? POLL_PLAY : POLL;
  }
  function backoff() {
    return Math.min(15000, 1000 * Math.pow(2, Math.min(fails, 4)));
  }
  function poll() {
    pollTimer = 0;
    if (stopped) { return; }
    if (document.visibilityState === "hidden") { return; }
    if (busy || inflight || (drag && drag.on)) { schedule(pollMs()); return; }
    inflight = true;
    var my = ++seq;
    post(st && typeof st.rev === "number" ? { rev: st.rev } : {}).then(function (res) {
      inflight = false;
      if (stopped) { return; }
      if (busy || my < actSeq || (drag && drag.on)) { schedule(pollMs()); return; }
      if (res.status === 200 && res.data.same === true && st && res.data.rev === st.rev) {
        fails = 0;
        net(false);
        if (typeof res.data.now === "number") { offset = res.data.now - Date.now(); }
        tick();
        schedule(pollMs());
        return;
      }
      var h = classify(res);
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state, false);
        schedule(pollMs());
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
    if (root.querySelector(".dk-net")) { return; }
    var n = el("div", "dk-net is-on");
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
        ui.roomSig = "";
        ui.resSig = "";
        if (st.phase === "play") { renderSeats(); } else { renderRoom(); renderResult(); }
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
    return "dk-chat-" + gameId;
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
    }
    if (ui && ui.gone) { ui.gone.hidden = !chat.had; }
    if (ui && st) { renderHeadBtns(); }
  }

  function makeChat() {
    var box = el("section", "dk-chat");
    box.id = "dk-chat";
    box.hidden = true;
    box.setAttribute("aria-label", T.chat.title);
    var head = el("div", "dk-chat-head");
    ui.chatT = el("h2", "dk-chat-t", T.chat.title);
    head.appendChild(ui.chatT);
    ui.chatClock = btn("dk-chat-clock");
    ui.chatClockT = el("span", "dk-chat-clock-t");
    ui.chatTime = el("span", "dk-chat-time");
    ui.chatClock.appendChild(ui.chatClockT);
    ui.chatClock.appendChild(ui.chatTime);
    ui.chatClock.addEventListener("click", function () { closeChat(); });
    head.appendChild(ui.chatClock);
    var x = btn("dk-chat-x");
    x.setAttribute("aria-label", T.chat.close);
    x.appendChild(icon("close"));
    x.addEventListener("click", function () { closeChat(); });
    head.appendChild(x);
    box.appendChild(head);
    var body = el("div", "dk-chat-body");
    ui.chatList = el("ol", "dk-chat-list");
    ui.chatList.setAttribute("role", "log");
    ui.chatList.setAttribute("aria-live", "polite");
    ui.chatList.setAttribute("tabindex", "0");
    ui.chatList.addEventListener("scroll", onChatScroll);
    body.appendChild(ui.chatList);
    ui.chatEmpty = el("p", "dk-chat-empty", T.chat.empty);
    body.appendChild(ui.chatEmpty);
    ui.chatNew = btn("dk-chat-new");
    ui.chatNew.appendChild(el("span", "", T.chat.fresh));
    ui.chatNew.appendChild(icon("down"));
    ui.chatNew.hidden = true;
    ui.chatNew.addEventListener("click", function () { chatEnd(true); });
    body.appendChild(ui.chatNew);
    box.appendChild(body);
    ui.chatForm = el("form", "dk-chat-form");
    ui.chatForm.setAttribute("autocomplete", "off");
    ui.chatIn = el("input", "dk-chat-in");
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
    ui.chatSend = btn("dk-chat-send");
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
    ui.chatWhy = el("p", "dk-chat-why", T.chat.none);
    box.appendChild(ui.chatWhy);
    box.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") { return; }
      closeChat();
      if (ui && ui.chatBtn && !ui.chatBtn.hidden) { call(function () { ui.chatBtn.focus({ preventScroll: true }); }); }
    });
    return box;
  }
  function paintBadge() {
    if (!ui || !ui.chatBtn) { return; }
    var n = unread();
    ui.chatBadge.hidden = !n;
    ui.chatBadge.textContent = n > 99 ? "99+" : String(n);
    ui.chatBtn.setAttribute("aria-label", n ? T.chat.title + ", " + n + " " + plural(n, T.chat.newForms) : T.chat.title);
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
    closePop();
    ui.chat.hidden = false;
    root.classList.add("is-chat");
    ui.chatBtn.setAttribute("aria-expanded", "true");
    fitChat();
    drawChat();
    chatClock();
    backSync();
    haptic("select");
    if (!("ontouchstart" in window)) { call(function () { ui.chatIn.focus({ preventScroll: true }); }); }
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
    var avail = Math.max(160, bot - top - 8);
    var h = kb ? avail : Math.min(560, Math.max(Math.min(320, avail), Math.round(avail * 0.62)));
    setVar(root, "--chat-t", Math.round(bot - h) + "px");
    setVar(root, "--chat-b", Math.round(ih - bot) + "px");
    setVar(root, "--chat-h", Math.round(h) + "px");
  }
  function chatClock() {
    if (!ui || !ui.chatClock || !st) { return; }
    var ph = st.phase;
    var due = typeof st.due === "number" ? st.due : 0;
    var on = due > 0 && ph !== "done" && chat.open;
    ui.chatClock.hidden = !on;
    if (!on) { return; }
    var left = Math.max(0, due - now());
    var label;
    var mine = false;
    if (ph === "play") {
      var s = statusText(role());
      label = s.t;
      mine = s.mine;
    } else { label = T.till.trim(); }
    if (ui.chatClockT.textContent !== label) { ui.chatClockT.textContent = label; }
    ui.chatTime.textContent = ph === "play" ? String(Math.ceil(left / 1000)) : fmt(left);
    ui.chatClock.classList.toggle("is-me", mine);
    ui.chatClock.classList.toggle("is-low", mine && left <= 10000 && left > 0);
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
    var a = el("span", "dk-msg-a");
    var seat = seatOf(m.from);
    a.setAttribute("data-from", String(m.from));
    a.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    a.setAttribute("aria-hidden", "true");
    a.appendChild(el("span", "dk-msg-l", letterOf(m.name || nameOf(m.from))));
    if (photos[m.from]) { a.appendChild(imgEl(photos[m.from])); }
    return a;
  }
  function chatPhotos() {
    if (!ui || !ui.chatList) { return; }
    var list = ui.chatList.querySelectorAll(".dk-msg-a");
    for (var i = 0; i < list.length; i++) {
      var id = list[i].getAttribute("data-from");
      if (photos[id] && !list[i].querySelector("img")) { list[i].appendChild(imgEl(photos[id])); }
    }
  }
  function bubble(m, prev) {
    var mine = isMe(m.from);
    var join = !!(prev && prev.from === m.from && m.at - prev.at < 180000);
    var seat = seatOf(m.from);
    var li = el("li", "dk-msg" + (mine ? " is-mine" : "") + (join ? " is-join" : ""));
    li.setAttribute("data-id", String(m.id));
    li.setAttribute("data-seat", String(seat < 0 ? 9 : seat));
    var who = m.name || nameOf(m.from);
    if (!mine) { li.appendChild(join ? el("span", "dk-msg-gap") : chatAva(m)); }
    var b = el("div", "dk-msg-b");
    if (mine) {
      b.appendChild(el("span", "dk-sr", T.chat.me));
    } else if (join) {
      b.appendChild(el("span", "dk-sr", who + ": "));
    } else {
      var n = el("p", "dk-msg-n");
      n.appendChild(el("span", "dk-msg-nm", who));
      if (seat < 0) { n.appendChild(el("span", "dk-msg-k", T.chat.watcher)); }
      b.appendChild(n);
    }
    var t = el("p", "dk-msg-t", m.text);
    t.appendChild(el("time", "dk-msg-at", clockOf(m.at)));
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
    if (st.phase === "play") {
      ui.seatSig = "";
      renderPlay(null);
    }
    fitChat();
  }
  function onDocDown(e) {
    if (!pop) { return; }
    var t = e.target;
    if (t && t.closest && (t.closest(".dk-pop") || t.closest(".dk-pairs .dk-card"))) { return; }
    closePop();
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
      call(function () { tg.onEvent("themeChanged", function () { document.documentElement.classList.add("dk-tx"); lastColor = ""; scheme(); }); });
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
  document.addEventListener("pointerdown", onDocDown, true);
  window.addEventListener("resize", onResize);
  if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
    window.visualViewport.addEventListener("resize", fitChat);
    window.visualViewport.addEventListener("scroll", fitChat);
  }
  if (typeof tg.onEvent === "function") {
    call(function () { tg.onEvent("viewportChanged", function () { fitChat(); onResize(); }); });
  }
  skeleton();
  tickTimer = window.setInterval(tick, 250);
  poll();
})();
