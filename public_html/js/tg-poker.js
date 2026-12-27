(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var root = document.getElementById("pk");
  var PK = window.PK;
  if (!root || !PK) { return; }

  var API = "api/cm_poker.php";
  var NS = "http://www.w3.org/2000/svg";
  var ASSET = "assets/poker/";
  var AV = ".webp?v=1";
  var COLOR = "#0a1428";
  var POLL = 2000;
  var POLL_PLAY = 900;
  var PHOTO_GAP = 40000;
  var NB = "\u00a0";
  var CHIPS = [1, 10, 100];
  var TONE = ["#7a5a1e", "#1f5f86", "#8a2f3c", "#2f6b4c", "#4a5670", "#8a4a1f"];
  var SEAT = [[50, 80], [10.5, 55], [10.5, 18], [50, -1.5], [89.5, 18], [89.5, 55]];
  var BET = [[66, 84], [24, 78], [23, 39], [67, 17], [77, 39], [78, 77]];
  var MANY = { 2: "двойки", 3: "тройки", 4: "четвёрки", 5: "пятёрки", 6: "шестёрки", 7: "семёрки", 8: "восьмёрки", 9: "девятки", 10: "десятки", 11: "валеты", 12: "дамы", 13: "короли", 14: "тузы" };
  var ONE = { 2: "двойка", 3: "тройка", 4: "четвёрка", 5: "пятёрка", 6: "шестёрка", 7: "семёрка", 8: "восьмёрка", 9: "девятка", 10: "десятка", 11: "валет", 12: "дама", 13: "король", 14: "туз" };
  var UPTO = { 5: "пятёрки", 6: "шестёрки", 7: "семёрки", 8: "восьмёрки", 9: "девятки", 10: "десятки", 11: "валета", 12: "дамы", 13: "короля", 14: "туза" };
  var RNAME = { "2": "двойка", "3": "тройка", "4": "четвёрка", "5": "пятёрка", "6": "шестёрка", "7": "семёрка", "8": "восьмёрка", "9": "девятка", "10": "десятка", J: "валет", Q: "дама", K: "король", A: "туз" };
  var SNAME = { s: "пик", h: "червей", d: "бубен", c: "треф" };
  var CAT = ["Старшая карта", "Пара", "Две пары", "Тройка", "Стрит", "Флеш", "Фулл-хаус", "Каре", "Стрит-флеш", "Роял-флеш"];

  var ICONS = {
    book: ["M4 5.5C7 4 10 4.4 12 6.2 14 4.4 17 4 20 5.5V19c-3-1.4-6-1-8 .8-2-1.8-5-2.2-8-.8z", "M12 6.2v13.4"],
    close: ["M6 6l12 12", "M18 6L6 18"],
    door: ["M13.5 4.5h-7v15h7", "M10.5 12h9", "M16.6 8.8 19.8 12l-3.2 3.2"]
  };

  var COMBOS = [
    [9, "От десятки до туза одной масти", "10s Js Qs Ks As", 5],
    [8, "Пять карт подряд одной масти", "5h 6h 7h 8h 9h", 5],
    [7, "Четыре карты одного достоинства", "9s 9h 9d 9c Kd", 4],
    [6, "Тройка и пара", "Ks Kh Kd 7c 7d", 5],
    [5, "Пять карт одной масти, порядок любой", "2d 6d 9d Jd Ad", 5],
    [4, "Пять карт подряд, масти любые", "6c 7d 8s 9h 10c", 5],
    [3, "Три карты одного достоинства", "Js Jh Jd 8c 3h", 3],
    [2, "Две карты и ещё две", "Qh Qc 10s 10h Ks", 4],
    [1, "Две карты одного достоинства", "As Ah 9c 6d 2s", 2],
    [0, "Ничего не собралось, считается самая старшая", "Ad Js 8c 5h 3d", 1]
  ];
  var STEPS = [
    ["Блайнды", "Двое слева от дилера ставят до раздачи: первый малый блайнд, второй большой. Дилера отмечает диск D, каждую раздачу он переходит дальше."],
    ["Две карты", "Каждый получает две закрытые карты. Свои видите только вы. Первый круг ставок.", "b b"],
    ["Флоп", "На стол выходят три общие карты. Второй круг ставок.", "10s Qc 4d"],
    ["Тёрн", "Четвёртая общая карта. Третий круг ставок.", "10s Qc 4d _ 10h"],
    ["Ривер", "Пятая общая карта и последний круг ставок.", "10s Qc 4d 10h _ 7c"],
    ["Вскрытие", "Оставшиеся открывают карты. Банк уходит лучшей комбинации."]
  ];
  var MOVES = [
    ["Пас", "фолд", "Сбросить карты. Поставленное остаётся в банке, вы ждёте следующую раздачу."],
    ["Чек", "", "Пропустить ход бесплатно. Можно, если до вас никто не ставил."],
    ["Уравнять", "колл", "Поставить столько же, сколько поставили до вас."],
    ["Поднять", "рейз", "Поставить больше. Остальным придётся уравнять или сбросить."],
    ["Ва-банк", "олл-ин", "Поставить всё. Дальше вы играете до вскрытия без новых ставок."]
  ];
  var ERR = {
    phase: "Игра уже идёт",
    over: "Стол закрыт",
    player: "Вы не за столом",
    full: "Свободных мест нет",
    host: "Это может только создатель стола",
    few: "Нужно хотя бы двое, у кого хватает монет на вход",
    turn: "Ход уже перешёл дальше",
    rule: "Так поставить нельзя",
    poor: "Не хватает монет на вход",
    wait: "Сесть снова можно после этой раздачи"
  };
  var WHY = {
    lobby: "За 15 минут никто не начал игру.",
    host: "Создатель закрыл стол.",
    idle: "За столом не осталось соперников.",
    empty: "Все встали из-за стола."
  };

  var gameId = 0;
  var st = null;
  var ui = null;
  var offset = 0;
  var photos = {};
  var photoAsked = {};
  var photoBusy = false;
  var photoAt = 0;
  var photoTimer = 0;
  var busy = false;
  var inflight = false;
  var seq = 0;
  var actSeq = 0;
  var pollTimer = 0;
  var toastTimer = 0;
  var fails = 0;
  var stopped = false;
  var fromMenu = false;
  var calm = false;
  var add = 0;
  var addAt = -1;
  var hold = null;
  var dlg = null;
  var tab = "combo";
  var lastTick = "";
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
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function btn(cls, text, fn) {
    var b = el("button", cls, text);
    b.type = "button";
    if (fn) { b.addEventListener("click", fn); }
    return b;
  }
  function put(p) {
    for (var i = 1; i < arguments.length; i++) {
      if (arguments[i]) { p.appendChild(arguments[i]); }
    }
    return p;
  }
  function clear(n) {
    while (n && n.firstChild) { n.removeChild(n.firstChild); }
  }
  function drop(n) {
    if (n && n.parentNode) { n.parentNode.removeChild(n); }
  }
  function setText(n, t) {
    if (n.textContent !== t) { n.textContent = t; }
  }
  function icon(name) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "pk-i");
    for (var i = 0; i < ICONS[name].length; i++) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", ICONS[name][i]);
      s.appendChild(p);
    }
    return s;
  }
  function image(name) {
    var i = new Image();
    i.alt = "";
    i.src = ASSET + name + AV;
    return i;
  }
  function cardOk(c) {
    return typeof c === "string" && /^(?:[2-9]|10|[JQKA])[shdc]$/.test(c);
  }
  function cardName(c) {
    return RNAME[c.slice(0, -1)] + " " + SNAME[c.slice(-1)];
  }
  function draw(n, c, big) {
    if (!cardOk(c)) { return; }
    n.innerHTML = big ? PK.card(c.slice(0, -1), c.slice(-1)) : PK.mini(c.slice(0, -1), c.slice(-1));
    n.setAttribute("role", "img");
    n.setAttribute("aria-label", cardName(c));
  }
  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+$)/g, NB);
  }
  function plural(n, one, few, many) {
    var a = n % 10;
    var b = n % 100;
    return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many;
  }
  function coins(n) {
    return fmt(n) + NB + plural(n, "монета", "монеты", "монет");
  }
  function now() {
    return Date.now() + offset;
  }
  function later(fn, ms) {
    return window.setTimeout(fn, ms);
  }
  function has(list, v) {
    return !!list && list.indexOf(v) >= 0;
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
      if (kind === "note") { tg.HapticFeedback.notificationOccurred(style || "success"); }
      else { tg.HapticFeedback.impactOccurred(style || "light"); }
    });
  }
  function anim(n, frames, opts) {
    if (calm || !n || typeof n.animate !== "function") { return null; }
    try { return n.animate(frames, opts); } catch (e) { return null; }
  }

  function playerOf(id) {
    for (var i = 0; st && i < st.players.length; i++) {
      if (st.players[i].id === id) { return st.players[i]; }
    }
    return null;
  }
  function brief(name) {
    var s = String(name || "");
    return s.length > 15 ? s.slice(0, 14).trim() + "\u2026" : s;
  }
  function nameOf(id) {
    var p = playerOf(id);
    return p ? brief(p.name) : "";
  }
  function myId() {
    return st && st.me ? st.me.id : 0;
  }
  function meP() {
    return st && st.me ? playerOf(st.me.id) : null;
  }
  function isHost() {
    return !!(st && st.me && st.host === st.me.id);
  }
  function liveP(p) {
    return !!(p && p.in && !p.fold && !p.left);
  }
  function can() {
    return !busy && st && st.me && st.me.can ? st.me.can : null;
  }
  function result() {
    return st && st.res && !hold ? st.res : null;
  }
  function board() {
    return hold ? st.board.slice(0, hold.n) : st.board;
  }
  function wonBy(id) {
    var w = st.res ? st.res.win : [];
    for (var i = 0; i < w.length; i++) {
      if (w[i].id === id) { return w[i].sum; }
    }
    return 0;
  }
  function stackOf(p) {
    return hold ? p.stack - wonBy(p.id) : p.stack;
  }
  function comboText(b) {
    if (!b) { return ""; }
    var r = b.ranks || [];
    if (b.cat === 0) { return ONE[r[0]] || ""; }
    if (b.cat === 1 || b.cat === 3 || b.cat === 7) { return MANY[r[0]] || ""; }
    if (b.cat === 2 || b.cat === 6) { return (MANY[r[0]] || "") + " и " + (MANY[r[1]] || ""); }
    if (b.cat === 4 || b.cat === 8) { return "до " + (UPTO[r[0]] || ""); }
    if (b.cat === 5) { return "старшая карта " + (ONE[r[0]] || ""); }
    return "";
  }
  function comboLine(b) {
    var t = comboText(b);
    return CAT[b.cat] + (t ? ": " + t : "");
  }
  function hotCards() {
    var res = result();
    if (res) {
      if (!res.show) { return []; }
      var out = [];
      for (var i = 0; i < res.win.length; i++) {
        var p = playerOf(res.win[i].id);
        if (p && p.best) { out = out.concat(p.best.cards); }
      }
      return out;
    }
    return st.me && st.me.best && st.me.best.cat > 0 && !hold ? st.me.best.cards : [];
  }

  function scheme() {
    if (!inTelegram()) { return; }
    if (ver("6.1")) {
      call(function () { tg.setBackgroundColor(COLOR); });
      if (ver("6.9")) { call(function () { tg.setHeaderColor(COLOR); }); }
    }
    if (ver("7.10") && typeof tg.setBottomBarColor === "function") {
      call(function () { tg.setBottomBarColor(COLOR); });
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
    var m = /^pk([1-9][0-9]{0,9})$/.exec(key);
    return m ? parseInt(m[1], 10) : 0;
  }

  function post(body) {
    body.init = tg.initData;
    body.game = gameId;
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
        return { status: r.status, data: j && typeof j === "object" ? j : {} };
      });
    });
  }
  function isState(j) {
    return !!(j && typeof j.phase === "string" && Array.isArray(j.players) && Array.isArray(j.board));
  }
  function classify(res) {
    var j = res.data;
    if (res.status === 200 && j.ok !== false && isState(j)) { return { ok: true, state: j }; }
    if (res.status === 403 || j.error === "auth") { return { fatal: "auth" }; }
    if (res.status === 404 || j.error === "none") { return { fatal: "none" }; }
    if (res.status === 429 || j.error === "rate") { return { rate: true }; }
    if (res.status === 409 && isState(j.state)) { return { code: j.error, state: j.state }; }
    return { error: true };
  }

  function screen(kind) {
    closeDialog();
    stopped = true;
    window.clearTimeout(pollTimer);
    clear(root);
    ui = null;
    root.setAttribute("aria-busy", "false");
    var t = {
      outside: ["Откройте стол в\u00a0Telegram", "Кнопкой под сообщением бота в\u00a0чате группы."],
      auth: ["Откройте стол заново", "Ссылка устарела. Нажмите кнопку под сообщением бота ещё раз."],
      none: ["Стола больше нет", "Новый стол открывает слово «покер» в\u00a0чате группы."]
    }[kind];
    var box = put(el("section", "pk-screen"), image("chip-100"), el("h1", "", t[0]), el("p", "", t[1]));
    if (inTelegram()) { box.appendChild(btn("pk-btn is-main", "Закрыть", closeApp)); }
    root.appendChild(box);
  }
  function closeApp() {
    if (tg && typeof tg.close === "function") { call(function () { tg.close(); }); }
  }
  function loading() {
    clear(root);
    root.appendChild(put(el("div", "pk-load"), image("chip-100"), el("p", "", "Открываем стол")));
  }

  function build() {
    clear(root);
    ui = { kind: "", seats: {}, bets: {}, slots: [], sig: {} };
    ui.view = el("div", "pk-view");
    ui.toast = el("div", "pk-toast");
    ui.toast.setAttribute("role", "status");
    ui.net = el("div", "pk-net", "Нет связи, пробуем снова");
    ui.net.hidden = true;
    put(root, ui.view, buildSheet(), ui.toast, ui.net);
  }
  function header(title, right) {
    var sub = el("span");
    var box = put(el("div", "pk-hd-t"), el("b", "", title), sub);
    var hd = put(el("div", "pk-hd"), box);
    for (var i = 0; i < right.length; i++) { hd.appendChild(right[i]); }
    return { n: hd, sub: sub };
  }
  function iconBtn(name, label, fn) {
    var b = btn("pk-x", null, fn);
    b.setAttribute("aria-label", label);
    b.appendChild(icon(name));
    return b;
  }

  function adopt(s, force) {
    if (!isState(s)) { return; }
    if (!force && st && s.rev < st.rev) { return; }
    offset = (typeof s.now === "number" ? s.now : Date.now()) - Date.now();
    var prev = st;
    if (prev && s.rev === prev.rev) {
      st = s;
      if (force && ui) { render(prev); }
      tick();
      return;
    }
    var news = prev ? s.log.filter(function (e) { return e.n > prev.seq; }) : [];
    if (hold && (s.phase !== "play" || s.hand !== prev.hand || !s.res)) { endHold(); }
    st = s;
    if (s.phase === "play" && prev && prev.phase === "play" && prev.hand === s.hand && !prev.res && s.res && s.res.run > 0 && !hold) {
      startHold(s.res.run);
    }
    if (!st.me || st.me.at !== addAt) {
      add = 0;
      addAt = st.me ? st.me.at : -1;
    }
    if (!ui) { build(); }
    render(prev);
    if (prev) { events(prev, news); }
    tick();
    root.setAttribute("aria-busy", "false");
    if (s.phase === "done") {
      stopped = true;
      window.clearTimeout(pollTimer);
    }
    wantPhotos();
  }

  function startHold(run) {
    hold = { n: run === 3 ? 0 : 5 - run, timer: 0 };
    var step = function () {
      if (!hold) { return; }
      if (hold.n < 5) {
        hold.n = hold.n === 0 ? 3 : hold.n + 1;
        render(st);
        haptic("impact", "light");
        hold.timer = later(step, hold.n < 5 ? 1400 : 900);
        return;
      }
      hold = null;
      if (!ui || !st) { return; }
      render(st);
      payOut();
      tick();
    };
    hold.timer = later(step, 700);
  }
  function endHold() {
    if (hold) { window.clearTimeout(hold.timer); }
    hold = null;
  }

  function render(prev) {
    var kind = st.phase === "lobby" ? "room" : st.phase === "play" ? "table" : "done";
    if (ui.kind !== kind) {
      closeDialog();
      clear(ui.view);
      ui.kind = kind;
      ui.seats = {};
      ui.bets = {};
      ui.sig = {};
      lastTick = "";
      ui.view.className = "pk-view is-" + kind;
      if (kind === "room") { buildRoom(); }
      else if (kind === "table") { buildTable(); }
    }
    if (kind === "room") { renderRoom(); }
    else if (kind === "table") { renderTable(prev); }
    else { renderDone(); }
    if (ui.sheet.classList.contains("is-on")) { markNow(); }
    backSync();
  }

  function avaEl(p) {
    var a = el("span", "pk-ava");
    a.setAttribute("aria-hidden", "true");
    paintAva(a, p);
    return a;
  }
  function paintAva(a, p) {
    var sig = p.id + "|" + p.name + "|" + (photos[p.id] || "");
    if (a.getAttribute("data-sig") === sig) { return; }
    a.setAttribute("data-sig", sig);
    a.style.setProperty("--c", TONE[(p.seat || 0) % TONE.length]);
    clear(a);
    a.appendChild(el("span", "", letterOf(p.name)));
    if (photos[p.id]) {
      var img = new Image();
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.src = photos[p.id];
      a.appendChild(img);
    }
  }

  function buildRoom() {
    ui.leave = iconBtn("door", "", askLeave);
    ui.room = el("div", "pk-in");
    put(ui.view, put(el("div", "pk-pic"), ui.leave), ui.room);
  }
  function row(name, value) {
    var li = put(el("li"), el("span", "", name));
    li.appendChild(typeof value === "string" ? el("b", "", value) : value);
    return li;
  }
  function renderRoom() {
    var i;
    ui.leave.hidden = !st.me;
    ui.leave.setAttribute("aria-label", isHost() ? "Закрыть стол" : "Встать из-за стола");
    clear(ui.room);
    var who = el("ul", "pk-who");
    for (i = 0; i < st.players.length; i++) {
      who.appendChild(put(el("li"), avaEl(st.players[i]), el("span", "", st.players[i].name)));
    }
    for (; i < st.seats; i++) {
      who.appendChild(put(el("li"), el("span", "pk-ava is-free", "+"), el("span", "", "место")));
    }
    var set = el("ul", "pk-set");
    if (isHost()) {
      var buys = el("div", "pk-buys");
      buys.setAttribute("role", "group");
      buys.setAttribute("aria-label", "Вход за стол в монетах");
      st.buys.forEach(function (v) {
        var b = btn("", fmt(v), function () { if (v !== st.buy) { send({ act: "rules", rules: { buy: v } }); } });
        b.setAttribute("aria-pressed", v === st.buy ? "true" : "false");
        b.disabled = busy;
        buys.appendChild(b);
      });
      set.appendChild(row("Вход, монет", buys));
    } else {
      set.appendChild(row("Вход за стол", coins(st.buy)));
    }
    set.appendChild(row("Блайнды", st.sb + " и " + st.bb));
    set.appendChild(row("Время на ход", "30 секунд"));
    set.appendChild(row("В вашем кошельке", coins(st.purse)));
    var go = el("div", "pk-go");
    var acts = put(el("div", "pk-acts"), btn("pk-btn is-side", "Правила", function () { openRules("deal"); }));
    var poor = st.purse < st.buy;
    var main = btn("pk-btn is-main");
    var hint = "";
    if (isHost()) {
      main.textContent = st.players.length > 1 ? "Начать игру" : "Ждём игроков";
      main.disabled = busy || st.players.length < 2 || poor;
      main.addEventListener("click", function () { send({ act: "start" }); });
      hint = poor ? "На такой вход у\u00a0вас не\u00a0хватает монет. Выберите вход меньше."
        : st.players.length > 1 ? "Вход спишется, когда начнётся игра. Встанете\u00a0— фишки вернутся в\u00a0монеты."
          : "Стол открывается кнопкой под сообщением бота в\u00a0чате группы.";
    } else if (st.me) {
      main.textContent = "Ждём создателя";
      main.disabled = true;
      hint = "Вход спишется, когда начнётся игра. Встанете\u00a0— фишки вернутся в\u00a0монеты.";
    } else {
      main.textContent = st.players.length >= st.seats ? "Мест нет" : "Сесть за стол";
      main.disabled = busy || poor || st.players.length >= st.seats;
      main.addEventListener("click", function () { send({ act: "join" }); });
      hint = poor ? "На вход не\u00a0хватает монет. Их даёт слово «ферма» в\u00a0чате, раз в\u00a04\u00a0часа." : "";
    }
    if (hint) { go.appendChild(el("p", "pk-hint", hint)); }
    acts.appendChild(main);
    go.appendChild(acts);
    put(ui.room, el("h1", "", "Покер"), el("p", "pk-lead", "Техасский холдем на\u00a0монеты, от\u00a02 до\u00a06 игроков"), who, set, go);
  }

  function renderDone() {
    clear(ui.view);
    var box = el("div", "pk-in");
    var nets = st.nets || [];
    put(box, el("h1", "", nets.length ? "Игра окончена" : "Стол закрыт"));
    box.appendChild(el("p", "pk-lead", (nets.length ? "Раздач: " + st.hand + ". " : "") + (WHY[st.why] || "")));
    if (nets.length) {
      var ul = el("ul", "pk-nets");
      nets.forEach(function (t, i) {
        var b = el("b", t.net > 0 ? "is-up" : t.net < 0 ? "is-down" : "", t.net === 0 ? "при своих" : (t.net > 0 ? "+" : "\u2212") + coins(Math.abs(t.net)));
        ul.appendChild(put(el("li"), avaEl({ id: t.id, name: t.name, seat: i }), el("span", "", t.name), b));
      });
      box.appendChild(ul);
    }
    var go = put(el("div", "pk-go"), el("p", "pk-hint", "Новый стол открывает слово «покер» в\u00a0чате группы."));
    go.appendChild(put(el("div", "pk-acts"), btn("pk-btn is-main", fromMenu ? "К играм" : "Закрыть", fromMenu ? onBack : closeApp)));
    box.appendChild(go);
    put(ui.view, el("div", "pk-pic"), box);
  }

  function buildTable() {
    var rules = btn("pk-pill", null, function () { openRules("combo"); });
    put(rules, icon("book"), el("span", "", "Правила"));
    ui.leave = iconBtn("door", "Встать из-за стола", askLeave);
    var hd = header("Покер", [rules]);
    ui.sub = hd.sub;
    ui.subA = el("em");
    ui.subB = el("i");
    put(ui.sub, ui.subA, ui.subB);
    ui.felt = el("div", "pk-felt");
    ui.board = el("div", "pk-board");
    ui.slots = [];
    for (var i = 0; i < 5; i++) {
      var s = el("div", "pk-slot");
      ui.slots.push({ n: s, sig: "" });
      ui.board.appendChild(s);
    }
    ui.pot = el("div", "pk-bet is-pot");
    ui.mine = el("div", "pk-bet is-mine");
    put(ui.felt, ui.board, ui.pot, ui.mine);
    ui.hand = el("div", "pk-hand");
    ui.combo = btn("pk-combo", null, function () { openRules("combo", true); });
    ui.purse = el("p", "pk-purse");
    ui.me = put(el("div", "pk-me"), ui.hand, put(el("div", "pk-info"), ui.combo, ui.purse), ui.leave);
    ui.dock = el("div", "pk-dock");
    put(ui.view, hd.n, ui.felt, ui.me, ui.dock);
  }

  function pile(n, d) {
    var box = document.createDocumentFragment();
    var parts = [[100, Math.floor(n / 100)], [10, Math.floor(n % 100 / 10)], [1, n % 10]];
    var x = 0;
    parts.forEach(function (p) {
      if (!p[1]) { return; }
      var m = Math.min(p[1], 8);
      var s = el("span", "pk-st");
      s.style.setProperty("--d", d + "px");
      s.style.setProperty("--n", m);
      for (var k = 0; k < m; k++) {
        var i = image("side-" + p[0] + "-" + ((k * 2 + x) % 3));
        i.style.setProperty("--k", k);
        s.appendChild(i);
      }
      box.appendChild(s);
      x++;
    });
    return box;
  }
  function fillPile(n, sum, d, text) {
    var sig = sum + "|" + text;
    if (n.getAttribute("data-sig") === sig) { return false; }
    n.setAttribute("data-sig", sig);
    clear(n);
    if (sum > 0 || text) { put(n, pile(sum, d), el("em", "", text)); }
    return true;
  }

  function placeOf(p) {
    var base = 0;
    var me = meP();
    if (me) {
      base = me.seat;
    } else {
      var busySeats = st.players.map(function (x) { return x.seat; });
      for (var i = 0; i < st.seats; i++) {
        if (busySeats.indexOf(i) < 0) { base = i; break; }
      }
    }
    return (p.seat - base + st.seats) % st.seats;
  }

  function renderTable(prev) {
    var fresh = !prev || prev.phase !== "play" || prev.hand !== st.hand;
    var mine = meP();
    var seen = {};
    st.players.forEach(function (p) {
      if (p.id === myId()) { return; }
      seen[p.id] = true;
      renderSeat(p, fresh);
    });
    Object.keys(ui.seats).forEach(function (id) {
      if (seen[id]) { return; }
      drop(ui.seats[id].n);
      drop(ui.bets[id]);
      delete ui.seats[id];
      delete ui.bets[id];
    });
    renderBoard(fresh);
    var out = 0;
    st.players.forEach(function (p) { out += p.bet; });
    var paid = !!result();
    fillPile(ui.pot, paid ? 0 : st.pot - out, ui.felt.clientWidth < 380 ? 22 : 30, st.pot > 0 ? "Банк " + fmt(st.pot) : "");
    ui.me.hidden = !mine;
    if (mine) { renderMe(mine, fresh); }
    fillPile(ui.mine, mine ? mine.bet + add : 0, 24, mine && mine.bet + add > 0 ? fmt(mine.bet + add) : "");
    renderDock();
  }

  function renderSeat(p, fresh) {
    var s = ui.seats[p.id];
    if (!s) {
      s = { n: el("div", "pk-seat"), sig: "" };
      s.a = el("div", "pk-hole is-a");
      s.b = el("div", "pk-hole is-b");
      s.ava = avaEl(p);
      s.d = el("span", "pk-d", "D");
      s.d.title = "Дилер";
      s.say = el("span", "pk-say", "чек");
      s.name = el("b");
      s.line = el("i");
      s.bar = el("span", "pk-bar");
      put(s.n, s.a, s.b, s.ava, s.d, s.say, put(el("div", "pk-plate"), s.name, s.line, s.bar));
      ui.seats[p.id] = s;
      ui.felt.appendChild(s.n);
      var bn = el("div", "pk-bet");
      ui.bets[p.id] = bn;
      ui.felt.appendChild(bn);
    }
    paintAva(s.ava, p);
    var at = placeOf(p);
    var res = result();
    var win = res ? wonBy(p.id) : 0;
    var open = Array.isArray(p.hole) && p.hole.length === 2;
    var off = p.left || p.fold || (!p.in && p.stack === 0);
    var turn = st.turn === p.id;
    var line = win ? "+" + fmt(win)
      : p.left ? "не играет"
        : p.in && p.fold ? "пас"
          : open && p.best && res ? (p.best.cat ? CAT[p.best.cat].toLowerCase() : "без пары")
            : liveP(p) && !res && stackOf(p) === 0 ? "ва-банк"
              : p.stack === 0 ? "без фишек"
                : fmt(stackOf(p));
    s.n.style.left = "clamp(var(--half), " + SEAT[at][0] + "%, 100% - var(--half))";
    s.n.style.top = SEAT[at][1] + "%";
    s.n.className = "pk-seat" + (off ? " is-off" : "") + (turn ? " is-turn" : "") + (win ? " is-win" : "") + (open ? " is-open" : "");
    setText(s.name, p.name);
    setText(s.line, line);
    s.bar.hidden = !turn;
    s.d.hidden = st.btn !== p.seat || open;
    s.say.hidden = !(p.last === "check" && !p.fold && !res && !hold);
    s.a.hidden = s.b.hidden = !(open || p.cards > 0);
    var hot = open && res && win ? hotCards() : [];
    [s.a, s.b].forEach(function (n, i) {
      var c = open ? p.hole[i] : "";
      n.classList.toggle("is-hot", has(hot, c));
      if (n.getAttribute("data-c") === c) { return; }
      n.setAttribute("data-c", c);
      n.removeAttribute("role");
      n.removeAttribute("aria-label");
      clear(n);
      if (c) {
        draw(n, c, false);
        anim(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: i * 80, fill: "backwards" });
      }
    });
    if (fresh && p.cards > 0 && !open) {
      [s.a, s.b].forEach(function (n, i) {
        anim(n, [{ opacity: 0, top: "20px" }, { opacity: 1, top: "-17px" }], { duration: 260, delay: 60 * at + i * 120, easing: "ease-out", fill: "backwards" });
      });
    }
    var b = ui.bets[p.id];
    b.style.left = BET[at][0] + "%";
    b.style.top = BET[at][1] + "%";
    fillPile(b, p.bet, 24, p.bet > 0 ? fmt(p.bet) : "");
  }

  function renderBoard() {
    var list = board();
    var hot = hotCards();
    var late = 0;
    ui.slots.forEach(function (s, i) {
      var c = list[i] || "";
      s.n.classList.toggle("is-hot", has(hot, c));
      if (s.sig === c) { return; }
      s.sig = c;
      clear(s.n);
      s.n.classList.toggle("is-card", c !== "");
      s.n.removeAttribute("role");
      s.n.removeAttribute("aria-label");
      if (!c) { return; }
      draw(s.n, c, false);
      anim(s.n, [{ opacity: 0, transform: "translateY(-16px) scale(.86)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: late * 110, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
      late++;
    });
  }

  function renderMe(p, fresh) {
    var hole = st.me.hole || [];
    var hot = hotCards();
    var res = result();
    var off = p.fold && hole.length > 0;
    var sig = hole.join() + "|" + hot.join() + "|" + off + "|" + (st.btn === p.seat);
    if (ui.sig.hand !== sig) {
      var same = ui.sig.cards === hole.join();
      ui.sig.hand = sig;
      ui.sig.cards = hole.join();
      if (!same) {
        clear(ui.hand);
        hole.forEach(function (c, i) {
          var n = el("div", "pk-hc");
          draw(n, c, true);
          ui.hand.appendChild(n);
          if (fresh) {
            anim(n, [{ opacity: 0, transform: "translate(90px,-150px) rotate(30deg) scale(.5)" }, { opacity: 1, transform: i ? "rotate(5deg)" : "rotate(-5deg)" }], { duration: 340, delay: 120 + i * 140, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
          }
        });
        ui.myD = el("span", "pk-d", "D");
        ui.myD.title = "Вы дилер";
        ui.hand.appendChild(ui.myD);
      }
      ui.myD.hidden = st.btn !== p.seat || hole.length === 0;
      ui.hand.classList.toggle("is-off", off);
      hole.forEach(function (c, i) { ui.hand.children[i].classList.toggle("is-hot", !off && has(hot, c)); });
    }
    var best = st.me.best && !hold ? st.me.best : null;
    clear(ui.combo);
    ui.combo.disabled = !best;
    if (best) {
      var t = comboText(best);
      put(ui.combo, el("b", "", CAT[best.cat] + (t ? ": " : "")), el("span", "", t));
    }
    var won = res ? wonBy(p.id) : 0;
    setText(ui.purse, won ? "Выигрыш " + coins(won) : "У вас " + coins(Math.max(0, stackOf(p) - add)));
  }

  function lastText() {
    for (var i = st.log.length - 1; i >= 0; i--) {
      var e = st.log[i];
      var me = e.by === myId();
      var n = me ? "Вы" : e.name ? brief(e.name) : nameOf(e.by);
      if (e.t === "deal") { return "Раздача " + e.hand; }
      if (e.t === "blind") { return "Блайнды: " + st.sb + " и " + st.bb; }
      if (e.t === "street") { return ["", "Флоп", "Тёрн", "Ривер"][e.street]; }
      if (e.t === "join") { return me ? "Вы за столом" : n + " садится за стол"; }
      if (e.t === "rebuy") { return n + " снова в игре"; }
      if (e.t === "up") { return n + " уходит из-за стола"; }
      if (e.t !== "act" || !n) { continue; }
      if (e.a === "fold") { return n + (me ? " сбрасываете карты" : " сбрасывает карты"); }
      if (e.a === "check") { return n + (me ? " пропускаете ход" : " пропускает ход"); }
      if (e.a === "call") { return n + (me ? " уравниваете " : " уравнивает ") + fmt(e.sum); }
      if (e.a === "bet") { return n + (me ? " ставите " : " ставит ") + fmt(e.to); }
      if (e.a === "raise") { return n + (me ? " поднимаете до " : " поднимает до ") + fmt(e.to); }
      if (e.a === "allin") { return n + (me ? " идёте ва-банк: " : " идёт ва-банк: ") + fmt(e.to); }
    }
    return "";
  }
  function winText() {
    var w = st.res.win;
    var who = w.map(function (x) { return x.id === myId() ? "Вы" : nameOf(x.id); });
    var sub = "Остальные сбросили карты";
    if (st.res.show) {
      var p = playerOf(w[0].id);
      sub = p && p.best ? comboLine(p.best) : "";
    }
    if (w.length === 1) {
      return { t: who[0] + (w[0].id === myId() ? " забираете " : " забирает ") + fmt(w[0].sum), s: sub, win: true };
    }
    if (st.res.pots.length === 1) { return { t: who.join(" и ") + ": банк поровну", s: sub, win: true }; }
    return { t: w.map(function (x, i) { return who[i] + " +" + fmt(x.sum); }).join(", "), s: "Банков было несколько: каждый спорит за то, что уравнял", win: true };
  }
  function status() {
    if (hold) { return { t: "Ставок больше нет", s: "Открываем оставшиеся карты" }; }
    if (st.res) { return winText(); }
    if (st.wait === "idle") { return { t: "Ждём ещё игроков", s: "Кнопка стола\u00a0— в\u00a0чате группы" }; }
    if (st.wait === "turn" && st.turn === myId()) { return { t: "Отправляем ход", s: "" }; }
    if (st.wait === "turn") { return { t: "Ходит " + nameOf(st.turn), s: lastText() }; }
    return { t: "Скоро новая раздача", s: lastText() };
  }
  function statusEl(s, tall) {
    var n = put(el("div", "pk-status" + (tall ? " is-tall" : "") + (s.win ? " is-win" : "")), el("b", "", s.t));
    if (s.s) { n.appendChild(el("span", "", s.s)); }
    return n;
  }

  function betPlan() {
    var c = can();
    var p = meP();
    var total = p.bet + add;
    if (add === 0) {
      if (c.check) { return { text: "Чек", body: { act: "check" } }; }
      return { text: (c.call >= p.stack ? "Поставить всё: " : "Уравнять ") + fmt(c.call), body: { act: "call" } };
    }
    if (add < c.call) { return { text: "Нужно ещё " + fmt(c.call - add), fill: c.call }; }
    if (add === c.call && !c.check) { return { text: (c.call >= p.stack ? "Поставить всё: " : "Уравнять ") + fmt(c.call), body: { act: "call" } }; }
    if (total >= c.max) { return { text: "Поставить всё: " + fmt(p.stack), body: { act: "allin" } }; }
    if (total < c.min) { return { text: "Нужно ещё " + fmt(c.min - total), fill: c.min - p.bet }; }
    return { text: (st.bet === 0 ? "Поставить " : "Поднять до ") + fmt(total), body: { act: "raise", to: total } };
  }

  function renderDock() {
    var p = meP();
    var c = can();
    clear(ui.dock);
    if (p && c) {
      ui.dock.appendChild(rack(p, c));
      ui.dock.appendChild(actRow(p, c));
      return;
    }
    if (p && (p.stack > 0 || hold || (liveP(p) && st.wait === "turn"))) {
      ui.dock.appendChild(rack(p, null));
      ui.dock.appendChild(statusEl(status(), false));
      return;
    }
    if (p) { offerRebuy(); } else { offerJoin(); }
  }
  function rack(p, c) {
    var box = el("div", "pk-rack");
    CHIPS.forEach(function (v) {
      var b = put(btn("pk-chip"), image("chip-" + v), el("span", "", String(v)));
      b.setAttribute("aria-label", "Добавить " + coins(v));
      b.disabled = !c || add + v > p.stack;
      b.addEventListener("click", function () { addChip(b, v); });
      box.appendChild(b);
    });
    if (!c) { return box; }
    var sum = el("div", "pk-sum");
    put(sum, el("small", "", add ? "Ваша ставка" : c.raise ? "Фишками можно поднять" : "Можно только уравнять"));
    if (add) { sum.appendChild(el("b", "", fmt(p.bet + add))); }
    box.appendChild(sum);
    if (add) {
      box.appendChild(iconBtn("close", "Убрать фишки", function () {
        add = 0;
        renderTable(st);
      }));
    }
    return box;
  }
  function actRow(p, c) {
    var box = el("div", "pk-acts");
    var plan = betPlan();
    if (!c.check) { box.appendChild(btn("pk-btn is-fold", "Пас", function () { move({ act: "fold" }); })); }
    box.appendChild(btn("pk-btn is-main", plan.text, function () {
      var now2 = betPlan();
      if (now2.fill) {
        add = now2.fill;
        haptic("impact", "light");
        renderTable(st);
        return;
      }
      move(now2.body);
    }));
    if (c.raise && add < p.stack) {
      box.appendChild(btn("pk-btn is-all", "Ва-банк", function () {
        add = p.stack;
        haptic("impact", "medium");
        renderTable(st);
      }));
    }
    return box;
  }
  function move(body) {
    body.at = st.me.at;
    haptic("impact", body.act === "allin" ? "heavy" : "medium");
    send(body);
  }
  function addChip(b, v) {
    var p = meP();
    var c = can();
    if (!p || !c || add + v > p.stack) { return; }
    if (!c.raise && add + v > c.call) {
      if (add < c.call) {
        add = c.call;
        renderTable(st);
        return;
      }
      toast("Сейчас можно только уравнять");
      return;
    }
    fly("chip-" + v, b.firstChild, ui.mine, 60, function () { return [ui.felt, .64, .84]; });
    add += v;
    haptic("impact", "light");
    renderTable(st);
  }
  function offerRebuy() {
    var s = status();
    var poor = st.purse < st.buy;
    if (!st.res && !hold) {
      s = { t: "Фишки закончились", s: poor ? "На новый вход не хватает: у вас " + coins(st.purse) : "В кошельке " + coins(st.purse) };
    } else if (!hold) {
      s.s = "Ваши фишки закончились" + (poor ? ", на новый вход монет не хватает" : "");
    }
    ui.dock.appendChild(statusEl(s, true));
    var box = put(el("div", "pk-acts"), btn("pk-btn" + (poor ? "" : " is-side"), "Встать", function () { send({ act: "leave" }); }));
    if (!poor) { box.appendChild(btn("pk-btn is-main", "Купить вход за " + fmt(st.buy), function () { send({ act: "rebuy" }); })); }
    lock(box);
    ui.dock.appendChild(box);
  }
  function offerJoin() {
    var full = st.players.length >= st.seats;
    var poor = st.purse < st.buy;
    var s = status();
    if (!st.res && !hold) {
      s.s = full ? "Свободных мест нет, вы смотрите игру"
        : poor ? "На вход нужно " + coins(st.buy) + ", у вас " + fmt(st.purse)
          : "Вход " + coins(st.buy) + ", у вас " + fmt(st.purse);
    }
    ui.dock.appendChild(statusEl(s, true));
    var b = btn("pk-btn is-main", full ? "Мест нет" : poor ? "Не хватает монет" : "Сесть за стол", function () { send({ act: "join" }); });
    b.disabled = full || poor;
    var box = put(el("div", "pk-acts"), b);
    lock(box);
    ui.dock.appendChild(box);
  }
  function lock(box) {
    if (!busy) { return; }
    for (var i = 0; i < box.children.length; i++) { box.children[i].disabled = true; }
  }

  function fly(name, from, to, size, spot) {
    if (calm || !from || typeof from.animate !== "function") { return; }
    var a = from.getBoundingClientRect();
    var b;
    if (spot) {
      var s = spot();
      var r = s[0].getBoundingClientRect();
      b = { left: r.left + r.width * s[1], top: r.top + r.height * s[2], width: 0, height: 0 };
    } else {
      b = to.getBoundingClientRect();
    }
    if (!a.width && !a.height) { return; }
    var i = image(name);
    i.className = "pk-fly";
    i.style.width = i.style.height = size + "px";
    i.style.left = (a.left + a.width / 2 - size / 2) + "px";
    i.style.top = (a.top + a.height / 2 - size / 2) + "px";
    root.appendChild(i);
    var dx = b.left + b.width / 2 - a.left - a.width / 2;
    var dy = b.top + b.height / 2 - a.top - a.height / 2;
    var an = anim(i, [{ transform: "none" }, { transform: "translate(" + dx * .55 + "px," + (dy * .8 - 22) + "px) scale(.8) rotate(140deg)", offset: .6 }, { transform: "translate(" + dx + "px," + dy + "px) scale(" + (24 / size) + ") rotate(220deg)" }], { duration: 360, easing: "cubic-bezier(.3,.6,.4,1)" });
    if (an) { an.onfinish = an.oncancel = function () { drop(i); }; }
    later(function () { drop(i); }, 700);
  }
  function chipFor(sum) {
    return "chip-" + (sum >= 100 ? 100 : sum >= 10 ? 10 : 1);
  }
  function payOut() {
    var res = result();
    if (!res || !ui || ui.kind !== "table") { return; }
    res.win.forEach(function (w) {
      var s = w.id === myId() ? ui.hand : ui.seats[w.id] && ui.seats[w.id].ava;
      if (s) { fly(chipFor(w.sum), ui.board, s, 44); }
    });
    if (wonBy(myId())) { haptic("note", "success"); }
  }

  function events(prev, news) {
    var mine = myId() || (prev.me ? prev.me.id : 0);
    var won = false;
    news.forEach(function (e) {
      if (e.t === "act" && e.sum > 0 && e.by !== mine && ui.seats[e.by]) {
        fly(chipFor(e.sum), ui.seats[e.by].ava, ui.bets[e.by].firstChild ? ui.bets[e.by] : ui.pot, 34);
      }
      if (e.t === "win") { won = true; }
      if (e.t === "up" && e.by === mine) {
        if (e.why === "late") { toast("Вы не\u00a0успели сходить два раза подряд и\u00a0встали из-за стола. Фишки вернулись в\u00a0монеты."); }
        if (e.why === "bust") { toast("Три раздачи без фишек: место освободилось"); }
        if (e.why === "poor") { toast("На вход не\u00a0хватило монет"); }
      }
      if (e.t === "act" && e.by === mine && e.auto) {
        toast(e.a === "check" ? "Время вышло: ход пропущен" : "Время вышло: карты сброшены");
      }
    });
    if (won && !hold) { payOut(); }
    if (st.phase === "play" && st.turn === mine && mine && (prev.turn !== mine || prev.hand !== st.hand || prev.me.at !== st.me.at)) {
      later(function () { haptic("impact", "rigid"); }, 200);
    }
  }

  function tick() {
    if (!ui || !st) { return; }
    var left = st.due ? Math.max(0, Math.ceil((st.due - now()) / 1000)) : 0;
    var sig = ui.kind + "|" + st.rev + "|" + left + "|" + (hold ? 1 : 0) + (busy ? 1 : 0);
    if (sig === lastTick || ui.kind !== "table") { return; }
    lastTick = sig;
    var mine = st.wait === "turn" && st.turn === myId();
    var t = hold ? "Вскрытие" : st.wait === "turn" ? (mine ? "Ваш ход" : "Ходит " + nameOf(st.turn)) : st.wait === "idle" ? "Ждём игроков" : "Новая раздача";
    var c = st.wait === "idle" ? Math.floor(left / 60) + ":" + (left % 60 < 10 ? "0" : "") + left % 60 : left + NB + "с";
    setText(ui.subA, t);
    setText(ui.subB, hold ? "" : "," + NB + c);
    ui.sub.classList.toggle("is-me", mine);
    var s = ui.seats[st.turn];
    if (s) { s.bar.style.transform = "scaleX(" + Math.min(1, left * 1000 / (st.span || 30000)) + ")"; }
  }

  function buildSheet() {
    ui.sheet = el("section", "pk-sheet");
    ui.sheet.setAttribute("role", "dialog");
    ui.sheet.setAttribute("aria-label", "Правила покера");
    ui.sheet.setAttribute("aria-hidden", "true");
    ui.seg = el("div", "pk-seg");
    ui.seg.setAttribute("role", "tablist");
    [["combo", "Комбинации"], ["deal", "Раздача"], ["move", "Ходы"]].forEach(function (x) {
      var b = btn("", x[1], function () { setTab(x[0]); });
      b.setAttribute("role", "tab");
      b.setAttribute("data-t", x[0]);
      ui.seg.appendChild(b);
    });
    ui.body = el("div", "pk-body");
    ui.body.tabIndex = 0;
    ui.close = iconBtn("close", "Закрыть правила", closeRules);
    put(ui.sheet, header("Правила", [ui.close]).n, ui.seg, ui.body);
    return ui.sheet;
  }
  function cardRow(list, n) {
    var box = el("div", "pk-cs");
    list.split(" ").forEach(function (c, i) {
      var d = el("div", c === "_" ? "is-gap" : n && i >= n ? "is-dim" : "");
      if (c === "b") { d.appendChild(image("back")); }
      else if (c !== "_") { draw(d, c, false); }
      box.appendChild(d);
    });
    return box;
  }
  function setTab(t) {
    tab = t;
    for (var i = 0; i < ui.seg.children.length; i++) {
      ui.seg.children[i].setAttribute("aria-selected", ui.seg.children[i].getAttribute("data-t") === t ? "true" : "false");
    }
    clear(ui.body);
    ui.body.scrollTop = 0;
    if (t === "combo") {
      ui.body.appendChild(el("p", "", "Собирайте лучшие пять карт из\u00a0семи: две ваши и\u00a0пять общих. Список идёт от\u00a0сильной к\u00a0слабой."));
      COMBOS.forEach(function (c) {
        var n = put(el("div", "pk-cb"), el("b", "", CAT[c[0]]), el("p", "", c[1]), cardRow(c[2], c[3]));
        n.setAttribute("data-cat", c[0]);
        ui.body.appendChild(n);
      });
      ui.body.appendChild(el("p", "", "Если у\u00a0двоих одно и\u00a0то\u00a0же, решают старшие карты. Равны и\u00a0они: банк делится поровну."));
      markNow();
    } else if (t === "deal") {
      ui.body.appendChild(el("p", "", "Банк забирает тот, у\u00a0кого лучшая комбинация, или тот, кто остался один, когда все сказали «пас»."));
      STEPS.forEach(function (s, i) {
        var d = put(el("div"), el("b", "", s[0]), el("p", "", s[1]), s[2] ? cardRow(s[2]) : null);
        ui.body.appendChild(put(el("div", "pk-step"), el("i", "", String(i + 1)), d));
      });
    } else {
      ui.body.appendChild(el("p", "", "Круг ставок идёт, пока все не\u00a0поставят поровну или не\u00a0сбросят карты."));
      MOVES.forEach(function (m) {
        var n = put(el("div", "pk-mv"), el("b", "", m[0]));
        if (m[1]) { put(n, document.createTextNode(" "), el("span", "", m[1])); }
        ui.body.appendChild(put(n, el("p", "", m[2])));
      });
      var vals = el("div", "pk-vals");
      CHIPS.forEach(function (v) { vals.appendChild(put(el("div"), image("chip-" + v), document.createTextNode(coins(v)))); });
      ui.body.appendChild(put(el("div", "pk-mv"), el("b", "", "Сколько стоят фишки"), vals));
      ui.body.appendChild(put(el("div", "pk-mv"), el("b", "", "Время и\u00a0выход"),
        el("p", "", "На ход 30\u00a0секунд. Не\u00a0успели: ход пропускается, а\u00a0если нужно платить, карты сбрасываются. После двух пропусков подряд вы встаёте из-за стола."),
        el("p", "", "Встать можно в\u00a0любой момент: оставшиеся фишки сразу вернутся в\u00a0монеты.")));
    }
  }
  function markNow() {
    if (tab !== "combo") { return; }
    var best = st && st.phase === "play" && st.me && st.me.best && !hold ? st.me.best.cat : -1;
    var list = ui.body.querySelectorAll(".pk-cb");
    for (var i = 0; i < list.length; i++) {
      var on = parseInt(list[i].getAttribute("data-cat"), 10) === best;
      if (on === list[i].classList.contains("is-now")) { continue; }
      list[i].classList.toggle("is-now", on);
      if (on) { list[i].insertBefore(el("em", "", "Сейчас у\u00a0вас"), list[i].firstChild); }
      else { drop(list[i].querySelector("em")); }
    }
  }
  function openRules(t, toNow) {
    setTab(t);
    ui.sheet.classList.add("is-on");
    ui.sheet.setAttribute("aria-hidden", "false");
    var n = toNow && ui.body.querySelector(".is-now");
    if (n) { ui.body.scrollTop = Math.max(0, n.offsetTop - ui.body.offsetTop - 140); }
    call(function () { ui.close.focus({ preventScroll: true }); });
    backSync();
  }
  function closeRules() {
    if (!ui) { return; }
    ui.sheet.classList.remove("is-on");
    ui.sheet.setAttribute("aria-hidden", "true");
    backSync();
  }

  function askLeave() {
    if (!st || !st.me || busy) { return; }
    if (st.phase === "lobby") {
      if (!isHost()) {
        send({ act: "leave" });
        return;
      }
      dialog("Закрыть стол?", "Игра не\u00a0начнётся, кнопка в\u00a0чате перестанет работать. Монеты ни\u00a0у\u00a0кого не\u00a0спишутся.", "Закрыть");
      return;
    }
    var p = meP();
    var inHand = liveP(p) && st.wait === "turn";
    dialog("Встать из-за стола?", (p.stack > 0 ? "В\u00a0кошелёк вернётся " + coins(p.stack) + "." : "Фишек у\u00a0вас не\u00a0осталось.") +
      (inHand && st.pot > 0 ? " Карты сбросятся, поставленное останется в\u00a0банке." : ""), "Встать");
  }
  function dialog(title, text, yes) {
    closeDialog();
    var back = el("div", "pk-dlg");
    var card = el("div", "pk-dlg-card");
    card.setAttribute("role", "alertdialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", title);
    var no = btn("pk-btn", "Отмена", closeDialog);
    var ok = btn("pk-btn is-main", yes, function () {
      closeDialog();
      send({ act: "leave" });
    });
    put(card, el("h2", "", title), el("p", "", text), put(el("div", "pk-acts"), no, ok));
    back.appendChild(card);
    back.addEventListener("click", function (e) { if (e.target === back) { closeDialog(); } });
    dlg = back;
    root.appendChild(back);
    call(function () { no.focus({ preventScroll: true }); });
    backSync();
  }
  function closeDialog() {
    if (!dlg) { return; }
    drop(dlg);
    dlg = null;
    backSync();
  }
  function onKey(e) {
    if (e.key === "Escape") {
      if (dlg) { closeDialog(); } else { closeRules(); }
    }
  }
  function onBack() {
    if (dlg) { closeDialog(); return; }
    if (ui && ui.sheet.classList.contains("is-on")) { closeRules(); return; }
    if (fromMenu) {
      stopped = true;
      window.location.replace("/tg-app?tgWebAppStartParam=games" + window.location.hash);
    }
  }
  function backSync() {
    if (!tg || !ver("6.1") || !tg.BackButton) { return; }
    var on = fromMenu || !!dlg || !!(ui && ui.sheet && ui.sheet.classList.contains("is-on"));
    call(function () {
      if (on) { tg.BackButton.show(); } else { tg.BackButton.hide(); }
    });
  }
  function toast(text) {
    if (!ui) { return; }
    ui.toast.textContent = text;
    ui.toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = later(function () { if (ui) { ui.toast.classList.remove("is-on"); } }, 2000 + text.length * 40);
  }
  function net(on) {
    if (ui && ui.net.hidden === on) { ui.net.hidden = !on; }
  }

  function send(body) {
    if (busy || !st || stopped) { return; }
    busy = true;
    actSeq = ++seq;
    window.clearTimeout(pollTimer);
    render(st);
    var back = function (text) {
      add = 0;
      render(st);
      toast(text);
      haptic("note", "error");
    };
    post(body).then(function (res) {
      var h = classify(res);
      busy = false;
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state, true);
        if (body.act === "join" || body.act === "rebuy") { haptic("note", "success"); }
      } else if (h.state) {
        adopt(h.state, true);
        back(ERR[h.code] || "Не получилось, попробуйте ещё раз");
      } else {
        back(h.rate ? "Слишком часто, подождите немного" : "Не получилось, попробуйте ещё раз");
      }
      schedule(pollMs());
    }, function () {
      busy = false;
      back("Нет связи, попробуйте ещё раз");
      schedule(pollMs());
    });
  }
  function pollMs() {
    return st && st.phase === "play" ? POLL_PLAY : POLL;
  }
  function schedule(ms) {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
    if (!stopped) { pollTimer = later(poll, ms); }
  }
  function poll() {
    pollTimer = 0;
    if (stopped || document.visibilityState === "hidden") { return; }
    if (busy || inflight) { schedule(pollMs()); return; }
    inflight = true;
    var my = ++seq;
    var bad = function () {
      fails++;
      net(fails > 1);
      schedule(Math.min(15000, 1000 * Math.pow(2, Math.min(fails, 4))));
    };
    post(st ? { rev: st.rev } : {}).then(function (res) {
      inflight = false;
      if (stopped) { return; }
      if (busy || my < actSeq) { schedule(pollMs()); return; }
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
      bad();
    }, function () {
      inflight = false;
      if (!stopped) { bad(); }
    });
  }
  function wake() {
    if (stopped || document.visibilityState === "hidden") { return; }
    window.clearTimeout(pollTimer);
    poll();
    tick();
  }

  function wantPhotos() {
    if (!st || photoBusy) { return; }
    var need = st.players.some(function (p) { return !photoAsked[p.id]; });
    if (!need) { return; }
    window.clearTimeout(photoTimer);
    photoTimer = later(loadPhotos, photoAt ? Math.max(1200, PHOTO_GAP - (Date.now() - photoAt)) : 0);
  }
  function loadPhotos() {
    if (!st || photoBusy || !ui) { return; }
    var ids = st.players.map(function (p) { return p.id; });
    photoBusy = true;
    photoAt = Date.now();
    post({ photos: true }).then(function (res) {
      photoBusy = false;
      if (res.status === 429) {
        photoAt = Date.now() + 300000;
        return;
      }
      if (res.status !== 200) { return; }
      ids.forEach(function (id) { photoAsked[id] = true; });
      var got = false;
      Object.keys(res.data).forEach(function (k) {
        var u = /^[0-9]+$/.test(k) ? safeImg(res.data[k]) : "";
        if (u) {
          photos[k] = u;
          got = true;
        }
      });
      if (got && ui && st) { render(st); }
      wantPhotos();
    }, function () { photoBusy = false; });
  }

  document.documentElement.lang = "ru";
  if (mq) {
    var onCalm = function () { calm = !!mq.matches; };
    if (typeof mq.addEventListener === "function") { mq.addEventListener("change", onCalm); }
    else if (typeof mq.addListener === "function") { mq.addListener(onCalm); }
  }
  if (inTelegram()) {
    call(function () { tg.ready(); });
    call(function () { tg.expand(); });
    scheme();
    if (typeof tg.onEvent === "function") {
      call(function () { tg.onEvent("themeChanged", scheme); });
      if (ver("8.0")) { call(function () { tg.onEvent("activated", wake); }); }
    }
    if (ver("7.7") && typeof tg.disableVerticalSwipes === "function") { call(function () { tg.disableVerticalSwipes(); }); }
  }
  if (!inTelegram() || typeof window.fetch !== "function") {
    screen("outside");
    return;
  }
  gameId = readGame();
  if (ver("6.1") && tg.BackButton) {
    call(function () { tg.BackButton.onClick(onBack); });
    backSync();
  }
  if (!gameId) {
    screen("none");
    return;
  }
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("keydown", onKey);
  loading();
  window.setInterval(tick, 250);
  poll();
})();
