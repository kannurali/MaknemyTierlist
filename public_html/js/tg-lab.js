(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var root = document.getElementById("tl");
  if (!root) { return; }

  var API = "api/cm_lab.php";
  var NS = "http://www.w3.org/2000/svg";
  var POLL = 30000;
  var BENCH = "#0d3946";
  var NAME_MAX = 24;
  var SHOWN = 10;
  var CHECKS = 6;
  var DEEP = "#072531";
  var TABS = ["virus", "ups", "sick", "top"];
  var NB = "\u00a0";

  var ICONS = {
    dna: ["M7.6 2.6c0 4.9 8.8 4.9 8.8 9.4s-8.8 4.5-8.8 9.4", "M16.4 2.6c0 4.9-8.8 4.9-8.8 9.4s8.8 4.5 8.8 9.4", "M8.6 5.5h6.8", "M8.6 18.5h6.8", "M10 9.3h4", "M10 14.7h4"],
    germ: ["M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6z", "M12 7.2V3.4", "M12 20.6v-3.8", "M7.2 12H3.4", "M20.6 12h-3.8", "M8.6 8.6 6 6", "M18 18l-2.6-2.6", "M15.4 8.6 18 6", "M6 18l2.6-2.6"],
    skull: ["M12 3.4c-4.5 0-7.6 3-7.6 7 0 2.5 1.2 4.3 2.9 5.4v2.9c0 .8.6 1.3 1.3 1.3h6.8c.7 0 1.3-.5 1.3-1.3v-2.9c1.7-1.1 2.9-2.9 2.9-5.4 0-4-3.1-7-7.6-7z", "M8.7 10.3v1.7", "M15.3 10.3v1.7", "M10.6 20v-2.6", "M13.4 20v-2.6"],
    shield: ["M12 3.3 5 6v5.3c0 4.4 2.9 7.7 7 9.3 4.1-1.6 7-4.9 7-9.3V6z", "M12 8.4v6.4", "M8.8 11.6h6.4"],
    flask: ["M9.8 3.6v5.6L4.9 17.6c-.8 1.400.2 3 1.7 3h10.8c1.5 0 2.5-1.6 1.7-3L14.2 9.2V3.6", "M8.4 3.6h7.2", "M7.3 14.4h9.4"],
    tubes: ["M5 3.4h5.4", "M6 3.4v13.8a1.9 1.9 0 0 0 3.4 0V3.4", "M13.6 3.4H19", "M14.6 3.4v13.8a1.9 1.9 0 0 0 3.4 0V3.4", "M6 10h3.4", "M14.6 7.4H18"],
    speed: ["M12 6a7.3 7.3 0 1 0 0 14.6A7.3 7.3 0 0 0 12 6z", "M12 13.3l3.2-3.2", "M9.8 2.9h4.4", "M12 2.9V6", "M18.6 5.8l1.4 1.4"],
    clock: ["M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4z", "M12 7.6V12l3 2"],
    pencil: ["M4.4 19.6l1-4.2L16 4.8a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.6 18.6z", "M14.2 6.6l3.2 3.2"],
    check: ["M5 12.6l4.4 4.4L19 7.4"],
    person: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M4.6 20c.5-3.7 3.4-5.8 7.4-5.8s6.9 2.1 7.4 5.8"],
    tube: ["M8.4 3.4h7.2", "M9.4 3.4v13.8a2.6 2.6 0 0 0 5.2 0V3.4", "M9.4 10.4h5.2"],
    reply: ["M9.6 6.2 4.2 11.4l5.4 5.2", "M4.6 11.4h8.6c4 0 6.6 2.2 6.6 6.2"],
    cup: ["M7.5 4h9v4.5a4.5 4.5 0 0 1-9 0V4z", "M7.5 6H5v1a3 3 0 0 0 3 3", "M16.5 6H19v1a3 3 0 0 1-3 3", "M12 13v5", "M8.5 20h7"],
    up: ["M12 19.6V5", "M5.8 11.2 12 5l6.2 6.2"],
    arrow: ["M4 12h15", "M13.4 6.4 19 12l-5.6 5.6"],
    wifi: ["M3 9.5a13 13 0 0 1 18 0", "M6.5 13a8 8 0 0 1 11 0", "M10 16.5a3 3 0 0 1 4 0", "M4 4l16 16"],
    door: ["M13.5 4.5h-7v15h7", "M10.5 12h9", "M16.6 8.8 19.8 12l-3.2 3.2"]
  };

  var T = {
    title: "Лаборатория",
    loading: "Загружаем лабораторию",
    tabs: { virus: "Вирус", ups: "Прокачка", sick: "Заражённые", top: "Топ" },
    muts: "Мутации: ",
    coins: "Монеты: ",
    mutForms: ["мутация", "мутации", "мутаций"],
    coinForms: ["монета", "монеты", "монет"],
    farm: "Собрать",
    farmGet: "Собрать монеты",
    farmIn: "Монеты собирают раз в" + NB + "4" + NB + "часа. Следующий сбор через ",
    farmGot: "Следующий сбор через 4" + NB + "часа",
    rename: "Переименовать вирус",
    name: "Назвать",
    virusAria: "Вирус ",
    nameT: "Как назвать вирус?",
    nameS: "Название увидят все, кого он заразит.",
    nameL: "Название вируса",
    nameSave: "Сохранить",
    nameBad: "Не подойдёт: нужно от 2 до 24 символов, буквы и" + NB + "цифры, без ссылок и" + NB + "мата.",
    nameOk: "Теперь ваш вирус зовут ",
    introT: "Это ваш вирус",
    introA: "Ответьте в" + NB + "чате на чьё-нибудь сообщение словом",
    introB: "Уйдёт одна пробирка. Умрёт заражённый" + NB + "— вы получите мутацию и" + NB + "сделаете вирус сильнее.",
    word: "заразить",
    how: "Ответьте в" + NB + "чате на сообщение игрока словом",
    tubesFree: "Готово ",
    tubesOf: " из ",
    tubesEnd: " пробирок.",
    tubeNear: "Ближайшая восстановится через ",
    tubeReady: "Пробирка готова",
    tubeWait: "Пробирка восстановится через ",
    well: "Вы здоровы",
    wellS: "Заразить вас может любой игрок из чата. Иммунитет в" + NB + "«Прокачке» снижает шанс.",
    illT: "Вы болеете",
    illOwner: "Хозяин ",
    illTube: ", заразил пробиркой",
    illFrom: ", передал игрок ",
    risk: "риск умереть",
    illCheck: "Проверка через ",
    illSoon: "Проверка вот-вот",
    illEnd: "до конца болезни ",
    illHow: "Раз в" + NB + "час проверка: выдержите все шесть" + NB + "— выздоровеете. Лаборатория и" + NB + "иммунитет снижают риск прямо во" + NB + "время болезни.",
    quit: "Выйти из игры",
    quitT: "Выйти из игры?",
    quitS: "Ваши болезни пройдут, вас перестанут заражать, а" + NB + "ваш вирус остановится. Вернуться можно только через сутки.",
    quitYes: "Выйти",
    stay: "Остаться",
    cancel: "Отмена",
    offT: "Вы вне игры",
    offS: "Вирус заморожен: вас никто не заразит, и" + NB + "он никого не тронет. Уровни, мутации и" + NB + "монеты на месте.",
    offIn: "Вернуться можно через ",
    offBtn: "Вернуться в" + NB + "игру",
    joined: "Вы снова в" + NB + "игре",
    groupMut: "За мутации",
    groupMutS: "Мутация приходит за" + NB + "каждую смерть от" + NB + "вашего вируса.",
    groupCoin: "За монеты",
    groupCoinS: "Монеты собирайте раз в" + NB + "4" + NB + "часа кнопкой наверху или словом «ферма» в" + NB + "чате.",
    ups: {
      contag: { t: "Заразность", d: "шанс заразить новичка", u: "%", i: "germ" },
      lethal: { t: "Смертельность", d: "шанс, что новичок умрёт", u: "%", i: "skull" },
      immun: { t: "Иммунитет", d: "к" + NB + "шансу, что вас заразят", u: "%", m: 1, i: "shield" },
      lab: { t: "Лаборатория", d: "к" + NB + "риску умереть от болезни", u: "%", m: 1, i: "flask" },
      tubes: { t: "Пробирки", d: "столько человек можно заразить подряд", u: "", i: "tubes" },
      speed: { t: "Скорость", d: "за столько восстановится пробирка", u: "мин", i: "speed" }
    },
    lvl: "Уровень ",
    lvlOf: " из ",
    max: "максимум",
    need: "не хватает ",
    needAria: ", не хватает ",
    buy: "Прокачать: ",
    cost: ", цена ",
    becomes: " станет ",
    mark: "С" + NB + "4" + NB + "уровня больные сами заражают тех, кто им отвечает",
    poorMut: "Мутации приносит вирус: +1 за каждую смерть от" + NB + "него",
    poorFarm: "Не хватает монет, но их уже можно собрать",
    upDone: "уровень ",
    carOff: "Пока вирус ходит только с" + NB + "пробиркой",
    carOffS: "С" + NB + "заразности 4 больной сам заразит того, кто ответит на его сообщение.",
    carLeft: ["Остался ", "Осталось "],
    carLvl: ["уровень", "уровня", "уровней"],
    carOn: "Вирус ходит сам",
    carOnS: "Кто ответит на сообщение больного, заразится с" + NB + "шансом ",
    carNext: "На следующем уровне заразности" + NB + "— ",
    carHalf: "С каждой передачей шанс вдвое меньше.",
    chain: ["вы", "больной", "ответил ему"],
    vicT: "Кого заразил вирус",
    vicTube: "пробиркой",
    vicFrom: "через игрока ",
    vicHop: ", передача ",
    ill: "болеет",
    died: "умер",
    well2: "выздоровел",
    left: "ещё ",
    vicMore: "Показать ещё ",
    vicNone: "Пока никого",
    vicNoneS: "Ответьте в" + NB + "чате на чьё-нибудь сообщение словом",
    hitForms: ["заражение", "заражения", "заражений"],
    killForms: ["смерть", "смерти", "смертей"],
    sickOne: "болеет сейчас",
    sickMany: "болеют сейчас",
    topT: "Самые смертельные вирусы",
    topNone: "Топ пока пуст",
    topNoneS: "Он откроется, когда от чьего-нибудь вируса умрёт первый игрок.",
    topOut: "Вас ещё нет в" + NB + "топе: в" + NB + "него попадают после первой смерти от вируса.",
    place: "-е место в" + NB + "топе",
    noPlace: "Пока вне топа",
    you: "вы",
    newKill: ["От вашего вируса умер игрок: ", "От вашего вируса умерли игроки: "],
    youDied: "Вы умерли от вируса. Все ваши болезни закончились.",
    outsideT: "Откройте лабораторию в" + NB + "Telegram",
    outsideS: "Напишите боту или в" + NB + "чате «лаборатория» и" + NB + "нажмите кнопку под ответом.",
    authT: "Откройте лабораторию заново",
    authS: "Ссылка устарела. Напишите «лаборатория» и" + NB + "нажмите кнопку под новым ответом бота.",
    noneT: "Лаборатория ещё не открыта",
    noneS: "Игру пока настраивают. Загляните чуть позже.",
    close: "Закрыть",
    net: "Нет связи, пробуем снова",
    netT: "Нет связи",
    netS: "Проверьте интернет. Мы пробуем подключиться сами.",
    retry: "Повторить",
    err: {
      max: "Это последний уровень",
      level: "Уровень уже изменился" + NB + "— проверьте цену",
      poorMut: "Не хватает мутаций",
      poorCoin: "Не хватает монет",
      wait: "Ещё рано",
      off: "Вы вышли из игры",
      act: "Не получилось" + NB + "— обновите экран"
    },
    rate: "Слишком часто" + NB + "— подождите немного",
    fail: "Нет связи" + NB + "— попробуйте ещё раз"
  };

  var st = null;
  var ui = null;
  var offset = 0;
  var tab = "virus";
  var busy = "";
  var inflight = false;
  var seq = 0;
  var actSeq = 0;
  var pollTimer = 0;
  var tickTimer = 0;
  var toastTimer = 0;
  var fails = 0;
  var due = 0;
  var stopped = false;
  var fromMenu = false;
  var allVictims = false;
  var timers = [];
  var dlg = null;
  var gene = null;
  var lastPoke = 0;
  var calm = false;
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
  function add(p, tag, attrs, cls) {
    var n = svgEl(tag, attrs, cls);
    p.appendChild(n);
    return n;
  }
  function icon(name, cls) {
    var s = svgEl("svg", { viewBox: name === "dna" ? "5 1 14 22" : "0 0 24 24", "aria-hidden": "true", focusable: "false" }, "tl-i" + (cls ? " " + cls : ""));
    var list = ICONS[name] || [];
    for (var i = 0; i < list.length; i++) { add(s, "path", { d: list[i] }); }
    return s;
  }
  function coin(cls) {
    var s = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, "tl-coin" + (cls ? " " + cls : ""));
    add(s, "circle", { cx: 12, cy: 12.9, r: 9.6, fill: "#a9690a" });
    add(s, "circle", { cx: 12, cy: 11.4, r: 9.6, fill: "#ffc53d" });
    add(s, "circle", { cx: 12, cy: 11.4, r: 7.1, fill: "#f2a81d" });
    add(s, "path", { d: "M8.3 15V8.2l3.7 4 3.7-4V15", fill: "none", stroke: "#fff0c4", "stroke-width": 2.1, "stroke-linecap": "round", "stroke-linejoin": "round" });
    return s;
  }
  function setVar(n, k, v) {
    n.style.setProperty(k, v);
  }
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function num(v) {
    var n = Math.floor(Number(v));
    return isFinite(n) ? n : 0;
  }
  function str(v) {
    return typeof v === "string" ? v : "";
  }
  function arr(v) {
    return Array.isArray(v) ? v : [];
  }
  function obj(v) {
    return v && typeof v === "object" ? v : {};
  }
  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) { return forms[2]; }
    if (b > 1 && b < 5) { return forms[1]; }
    if (b === 1) { return forms[0]; }
    return forms[2];
  }
  function group(n) {
    return String(num(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  }
  function short(n) {
    n = num(n);
    if (n < 100000) { return group(n); }
    if (n < 1000000) { return Math.floor(n / 1000) + NB + "тыс."; }
    return String(Math.floor(n / 100000) / 10).replace(".", ",") + NB + "млн";
  }
  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }
  function clock(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var h = Math.floor(s / 3600);
    var m = Math.floor(s % 3600 / 60);
    return h ? h + ":" + pad(m) + ":" + pad(s % 60) : m + ":" + pad(s % 60);
  }
  function span(sec) {
    var m = Math.max(1, Math.ceil(sec / 60));
    var h = Math.floor(m / 60);
    if (h >= 24) { return "сутки"; }
    m = m % 60;
    if (!h) { return m + NB + "мин"; }
    return h + NB + "ч" + (m ? NB + m + NB + "мин" : "");
  }
  function now() {
    return (Date.now() + offset) / 1000;
  }
  function later(fn, ms) {
    return window.setTimeout(fn, ms);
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
  var STAINS = [
    { base: "#2f6fe4", light: "#9ccbff", deep: "#0f2a7d", tips: ["#ff7a59", "#ffe08a", "#f4eedd"] },
    { base: "#12a183", light: "#97f2d4", deep: "#04453f", tips: ["#ffe08a", "#f0568c", "#f4eedd"] },
    { base: "#ee4f86", light: "#ffc6d8", deep: "#7f1040", tips: ["#fff0c9", "#1fb5c4", "#2f6fe4"] },
    { base: "#eadcc0", light: "#ffffff", deep: "#87694a", tips: ["#e4483b", "#2f6fe4", "#0f8f84"] },
    { base: "#2b4a5e", light: "#93b9cb", deep: "#0a1a24", tips: ["#ff6a42", "#ffd25c", "#7fe3e6"] },
    { base: "#17b2c8", light: "#b4f6fb", deep: "#06505f", tips: ["#ff6f91", "#fff0c9", "#ff8a3d"] },
    { base: "#e64a30", light: "#ffb9a3", deep: "#74120e", tips: ["#ffe08a", "#17384f", "#7fe3e6"] }
  ];
  var FROST = { base: "#9cc4d2", light: "#f2fbff", deep: "#3f6a7c", tips: ["#d9eef6", "#d9eef6", "#d9eef6"] };
  var TAU = Math.PI * 2;
  var uid = 0;

  function rng(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedOf(id) {
    var n = Math.abs(Number(id)) || 1;
    return Math.imul((n % 4294967296) ^ Math.floor(n / 4294967296), 2654435761) ^ 0x51ab7c3d;
  }
  function rgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function mix(a, b, t) {
    var x = rgb(a);
    var y = rgb(b);
    var out = "#";
    for (var i = 0; i < 3; i++) {
      var v = Math.round(x[i] + (y[i] - x[i]) * clamp(t, 0, 1));
      out += (v < 16 ? "0" : "") + v.toString(16);
    }
    return out;
  }
  function f1(v) { return Math.round(v * 10) / 10; }

  function genome(id) {
    var r = rng(seedOf(id));
    r();
    var st = STAINS[Math.floor(r() * STAINS.length)];
    var g = {
      stain: st,
      tip: st.tips[Math.floor(r() * st.tips.length)],
      spike: Math.floor(r() * 5),
      eyes: [1, 2, 2, 3][Math.floor(r() * 4)],
      a2: .02 + r() * .09, p2: r() * TAU,
      a3: r() * .055, p3: r() * TAU,
      ak: .01 + r() * .03, k: 5 + Math.floor(r() * 4), pk: r() * TAU,
      turn: r() * TAU, tilt: r() * TAU,
      curl: r() < .5 ? -1 : 1,
      look: r() * .3 - .15,
      seed: Math.floor(r() * 1e9)
    };
    return g;
  }
  function radius(g, R, th) {
    return R * (1 + g.a2 * Math.cos(2 * th + g.p2) + g.a3 * Math.cos(3 * th + g.p3) + g.ak * Math.cos(g.k * th + g.pk));
  }
  function blob(g, R, sx, sy) {
    var n = 40;
    var pts = [];
    for (var i = 0; i < n; i++) {
      var th = i / n * TAU;
      var r = radius(g, R, th);
      pts.push([Math.cos(th) * r * (sx || 1), Math.sin(th) * r * (sy || 1)]);
    }
    return smooth(pts);
  }
  function smooth(pts) {
    var n = pts.length;
    var d = "";
    for (var i = 0; i < n; i++) {
      var a = pts[i];
      var b = pts[(i + 1) % n];
      var mx = f1((a[0] + b[0]) / 2);
      var my = f1((a[1] + b[1]) / 2);
      if (i === 0) {
        var z = pts[n - 1];
        d += "M" + f1((z[0] + a[0]) / 2) + " " + f1((z[1] + a[1]) / 2);
      }
      d += "Q" + f1(a[0]) + " " + f1(a[1]) + " " + mx + " " + my;
    }
    return d + "Z";
  }
  function radial(id, cx, cy, r, stops, units) {
    var g = svgEl("radialGradient", { id: id, cx: cx, cy: cy, r: r });
    if (units) { g.setAttribute("gradientUnits", "userSpaceOnUse"); }
    for (var i = 0; i < stops.length; i++) {
      var s = { offset: stops[i][0], "stop-color": stops[i][1] };
      if (stops[i][2] != null) { s["stop-opacity"] = stops[i][2]; }
      g.appendChild(svgEl("stop", s));
    }
    return g;
  }
  function url(id) { return "url(#" + id + ")"; }

  function spikesOf(g, contag, lethal, R) {
    var r = rng(g.seed);
    var n = 12 + contag * 4;
    var len = 11 + contag * 1.5;
    var thorns = clamp((lethal - 3) / 7, 0, 1) * .62;
    var gold = Math.PI * (3 - Math.sqrt(5));
    var out = [];
    for (var i = 0; i < n; i++) {
      var y = 1 - (i + .5) / n * 2;
      var q = Math.sqrt(1 - y * y);
      var th = gold * i + g.turn;
      var x = Math.cos(th) * q;
      var z = Math.sin(th) * q;
      var ct = Math.cos(g.tilt);
      var sn = Math.sin(g.tilt);
      var x2 = x * ct - y * sn;
      var y2 = x * sn + y * ct;
      var jit = .84 + r() * .32;
      var bend = (r() - .5) * .5;
      var type = r() < thorns ? 2 : g.spike;
      if (z > .2 && Math.abs(x2) < .78 && y2 > -.7 && y2 < .78) { continue; }
      var m = Math.sqrt(x2 * x2 + y2 * y2);
      var a = Math.atan2(y2, x2);
      out.push({ a: a, m: m, z: z, len: len * jit * (type === 2 ? 1.16 : 1), bend: bend, type: type, lit: clamp(.5 + (-x2 * .42 - y2 * .6 + z * .5) * .62, 0, 1) });
    }
    out.sort(function (p, c) { return p.z - c.z; });
    return out;
  }

  function drawSpike(par, g, s, R, c, ids) {
    var rr = radius(g, R, s.a) * s.m;
    var ux = Math.cos(s.a);
    var uy = Math.sin(s.a);
    var far = 1 + s.z * .16;
    var L = s.len * (.3 + .7 * s.m) * far;
    var bx = ux * (rr - 7);
    var by = uy * (rr - 7);
    var ta = s.a + s.bend * .5;
    var tx = ux * rr + Math.cos(ta) * L;
    var ty = uy * rr + Math.sin(ta) * L;
    var nx = -uy;
    var ny = ux;
    var w = 3.3 * far;
    var stalk = mix(mix(c.base, c.deep, .42 - s.lit * .3), c.light, s.lit * .3);
    if (s.z < 0) { stalk = mix(stalk, c.deep, .45 * -s.z + .2); }
    var tipG = s.z < -.12 ? ids.tipB : ids.tipF;
    if (ids.defs) {
      var gid = ids.tipF + "k" + (++uid);
      var lg = add(ids.defs, "linearGradient", { id: gid, gradientUnits: "userSpaceOnUse", x1: f1(bx), y1: f1(by), x2: f1(tx + ux), y2: f1(ty + uy) });
      add(lg, "stop", { offset: 0, "stop-color": stalk, "stop-opacity": 0 });
      add(lg, "stop", { offset: .42, "stop-color": stalk, "stop-opacity": 1 });
      add(lg, "stop", { offset: 1, "stop-color": mix(stalk, c.light, .16) });
      stalk = url(gid);
    }
    if (s.type === 2) {
      var hook = s.bend * 14;
      var ex = tx + nx * hook + Math.cos(ta) * 4;
      var ey = ty + ny * hook + Math.sin(ta) * 4;
      var w2 = w * 1.35;
      add(par, "path", { d: "M" + f1(bx + nx * w2) + " " + f1(by + ny * w2) + "Q" + f1(tx * .5 + bx * .5 + nx * w2 * .6) + " " + f1(ty * .5 + by * .5 + ny * w2 * .6) + " " + f1(ex) + " " + f1(ey) + "Q" + f1(tx * .5 + bx * .5 - nx * w2 * .6) + " " + f1(ty * .5 + by * .5 - ny * w2 * .6) + " " + f1(bx - nx * w2) + " " + f1(by - ny * w2) + "Z", fill: stalk });
      add(par, "path", { d: "M" + f1(bx * .3 + tx * .7 + nx * w * .5) + " " + f1(by * .3 + ty * .7 + ny * w * .5) + "L" + f1(ex) + " " + f1(ey) + "L" + f1(bx * .3 + tx * .7 - nx * w * .5) + " " + f1(by * .3 + ty * .7 - ny * w * .5) + "Z", fill: tipG === ids.tipB ? mix(c.tip, c.deep, .45) : c.tip });
      return;
    }
    add(par, "path", { d: "M" + f1(bx + nx * w) + " " + f1(by + ny * w) + "Q" + f1((bx + tx) / 2 + nx * w * .4) + " " + f1((by + ty) / 2 + ny * w * .4) + " " + f1(tx + nx * w * .55) + " " + f1(ty + ny * w * .55) + "L" + f1(tx - nx * w * .55) + " " + f1(ty - ny * w * .55) + "Q" + f1((bx + tx) / 2 - nx * w * .4) + " " + f1((by + ty) / 2 - ny * w * .4) + " " + f1(bx - nx * w) + " " + f1(by - ny * w) + "Z", fill: stalk });
    var b = (4.6 + s.len * .06) * far;
    var deg = f1(ta * 180 / Math.PI);
    var at = "translate(" + f1(tx) + " " + f1(ty) + ") rotate(" + deg + ")";
    if (s.type === 0) {
      add(par, "circle", { cx: f1(tx), cy: f1(ty), r: f1(b), fill: url(tipG) });
    } else if (s.type === 1) {
      var p = add(par, "g", { transform: at });
      add(p, "ellipse", { cx: f1(b * .5), cy: f1(-b * .8), rx: f1(b * .95), ry: f1(b * .55), transform: "rotate(-38 " + f1(b * .3) + " " + f1(-b * .6) + ")", fill: url(tipG) });
      add(p, "ellipse", { cx: f1(b * .5), cy: f1(b * .8), rx: f1(b * .95), ry: f1(b * .55), transform: "rotate(38 " + f1(b * .3) + " " + f1(b * .6) + ")", fill: url(tipG) });
      add(p, "ellipse", { cx: f1(b * .8), cy: 0, rx: f1(b), ry: f1(b * .6), fill: url(tipG) });
    } else if (s.type === 3) {
      var q = add(par, "g", { transform: at });
      add(q, "ellipse", { cx: 0, cy: 0, rx: f1(b * .62), ry: f1(b * 1.42), fill: url(tipG) });
      add(q, "ellipse", { cx: f1(b * .28), cy: 0, rx: f1(b * .3), ry: f1(b * .95), fill: mix(c.tip, c.deep, .4) });
    } else {
      var d = add(par, "g", { transform: at });
      add(d, "path", { d: "M" + f1(-b * .5) + " 0C" + f1(-b * .5) + " " + f1(-b * 1.2) + " " + f1(b * .9) + " " + f1(-b * 1.15) + " " + f1(b * 2.1) + " 0C" + f1(b * .9) + " " + f1(b * 1.15) + " " + f1(-b * .5) + " " + f1(b * 1.2) + " " + f1(-b * .5) + " 0Z", fill: url(tipG) });
    }
  }

  function drawTail(par, g, i, n, contag, R, c) {
    var r = rng(g.seed + 91 * (i + 1));
    var a0 = g.tilt + i / n * TAU + (r() - .5) * .5;
    var T = 26 + (contag - 4) * 3.4 + r() * 10;
    var amp = 6 + r() * 5;
    var ph = r() * TAU;
    var left = [];
    var right = [];
    var steps = 12;
    var x = Math.cos(a0) * R * .86;
    var y = Math.sin(a0) * R * .86;
    var ux = Math.cos(a0);
    var uy = Math.sin(a0);
    for (var k = 0; k <= steps; k++) {
      var t = k / steps;
      var off = Math.sin(t * 5.4 + ph) * amp * t + g.curl * t * t * 12;
      var px = x + ux * (T + 10) * t - uy * off;
      var py = y + uy * (T + 10) * t + ux * off;
      var w = 5.6 * (1 - t) + 1.1;
      left.push([px - uy * w, py + ux * w]);
      right.unshift([px + uy * w, py - ux * w]);
    }
    add(par, "path", { d: smooth(left.concat(right)), fill: mix(c.deep, c.base, .55) });
    var hi = "";
    for (var h = 1; h < steps; h++) { hi += (hi ? "L" : "M") + f1(left[h][0] * .62 + right[steps - h][0] * .38) + " " + f1(left[h][1] * .62 + right[steps - h][1] * .38); }
    add(par, "path", { d: hi, fill: "none", stroke: mix(c.base, c.light, .55), "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: .75 });
  }

  function eyeSet(g) {
    if (g.eyes === 1) { return [{ x: 0, y: -8, r: 17.5, s: 0 }]; }
    if (g.eyes === 3) { return [{ x: -18, y: -3, r: 11, s: -1 }, { x: 18, y: -3, r: 11, s: 1 }, { x: 0, y: -21, r: 9.4, s: 0 }]; }
    return [{ x: -16.5, y: -8, r: 13, s: -1 }, { x: 16.5, y: -8, r: 13, s: 1 }];
  }
  function lidPath(e, a) {
    var r = e.r;
    var w = r * (1.02 + a * .16);
    if (e.s === 0) {
      var ed = -.3 * r - a * .5 * r;
      var mid = -.94 * r + a * .98 * r;
      if (a < .34) { return { d: "M" + f1(-w) + " " + f1(ed) + "Q0 " + f1(mid * 1.5) + " " + f1(w) + " " + f1(ed), w: w, l: ed, r: ed }; }
      return { d: "M" + f1(-w) + " " + f1(ed) + "Q" + f1(-w * .4) + " " + f1(ed * .5 + mid * .2) + " 0 " + f1(mid * .8) + "Q" + f1(w * .4) + " " + f1(ed * .5 + mid * .2) + " " + f1(w) + " " + f1(ed), w: w, l: ed, r: ed };
    }
    var out = -.3 * r - a * .62 * r;
    var inn = -.42 * r + a * .56 * r;
    var L = e.s < 0 ? out : inn;
    var R = e.s < 0 ? inn : out;
    var m = (L + R) / 2 - (1 - a) * r * .92 + a * r * .1;
    return { d: "M" + f1(-w) + " " + f1(L) + "Q0 " + f1(m) + " " + f1(w) + " " + f1(R), w: w, l: L, r: R };
  }

  function drawFace(par, defs, g, lethal, c, id) {
    var a = clamp((lethal - 1) / 9, 0, 1);
    var eyes = eyeSet(g);
    var skin = mix(c.base, c.light, .14);
    var line = mix(c.deep, "#000000", .35);
    var dk = c.base === c.deep ? 0 : 1;
    defs.appendChild(radial(id + "e", .42, .36, .7, [[0, mix("#ffffff", "#fff3b8", a)], [.62, mix("#fdf8ea", "#ffd64a", a * a)], [1, mix("#c9cfc8", "#d9741a", a * a)]]));
    for (var i = 0; i < eyes.length; i++) {
      var e = eyes[i];
      var cp = add(defs, "clipPath", { id: id + "c" + i });
      add(cp, "circle", { cx: 0, cy: 0, r: e.r + .5 });
      var gr = add(par, "g", { transform: "translate(" + e.x + " " + e.y + ")" });
      add(gr, "circle", { cx: 0, cy: .8, r: f1(e.r + 1.7), fill: line, opacity: .55 * dk });
      add(gr, "circle", { cx: 0, cy: 0, r: e.r, fill: url(id + "e") });
      var ix = -e.s * e.r * .15 + g.look * e.r;
      var iy = e.r * .14;
      var iris = mix(mix(c.tip, "#1a2a30", .3), "#d8161c", clamp(a * 1.5 - .3, 0, 1));
      add(gr, "circle", { cx: f1(ix), cy: f1(iy), r: f1(e.r * .62), fill: mix(iris, "#000000", .35) });
      add(gr, "circle", { cx: f1(ix), cy: f1(iy + .7), r: f1(e.r * .52), fill: iris });
      add(gr, "ellipse", { cx: f1(ix), cy: f1(iy), rx: f1(e.r * .36 * (1 - a * .66)), ry: f1(e.r * .38 * (1 + a * .34)), fill: "#12090c" });
      add(gr, "circle", { cx: f1(ix - e.r * .22), cy: f1(iy - e.r * .24), r: f1(e.r * .15), fill: "#ffffff" });
      add(gr, "circle", { cx: f1(ix + e.r * .2), cy: f1(iy + e.r * .24), r: f1(e.r * .07), fill: "#ffffff", opacity: .8 });
      var k = lidPath(e, a);
      var cl = add(gr, "g", { "clip-path": url(id + "c" + i) });
      add(cl, "path", { d: k.d, fill: "none", stroke: line, "stroke-width": 4, opacity: .28, transform: "translate(0 1.8)" });
      add(cl, "path", { d: k.d + "L" + f1(k.w) + " " + f1(-e.r * 1.6) + "L" + f1(-k.w) + " " + f1(-e.r * 1.6) + "Z", fill: skin });
      if (a > .3) {
        var lo = e.r * (1.02 - a * .3);
        add(cl, "path", { d: "M" + f1(-e.r * 1.2) + " " + f1(lo) + "Q0 " + f1(lo * .84) + " " + f1(e.r * 1.2) + " " + f1(lo) + "V" + f1(e.r * 1.3) + "H" + f1(-e.r * 1.2) + "Z", fill: skin });
      }
      add(gr, "path", { d: k.d, fill: "none", stroke: line, "stroke-width": f1(1.7 + a * 3.1), "stroke-linecap": "round", "stroke-linejoin": "round" });
    }
    drawMouth(par, defs, g, lethal, a, line, id);
  }
  function drawMouth(par, defs, g, lethal, a, line, id) {
    var y = g.eyes === 1 ? 20 : 17;
    if (lethal <= 2) {
      add(par, "path", { d: "M-6 " + y + "Q0 " + (y + 4.6) + " 6 " + y, fill: "none", stroke: line, "stroke-width": 2.4, "stroke-linecap": "round" });
      return;
    }
    if (lethal <= 4) {
      var w = 6 + lethal;
      add(par, "path", { d: "M" + (-w) + " " + (y + 2) + "Q0 " + (y + 6) + " " + w + " " + (y - 1.6), fill: "none", stroke: line, "stroke-width": 2.6, "stroke-linecap": "round" });
      add(par, "path", { d: "M" + (w - 7.4) + " " + (y + 2.2) + "l1.9 5.6 2.8-6.6z", fill: "#fffaf0", stroke: line, "stroke-width": .7, "stroke-linejoin": "round" });
      if (lethal > 3) { add(par, "path", { d: "M" + (-w + 4) + " " + (y + 3.6) + "l2.4 4.8 2.4-4.2z", fill: "#fffaf0", stroke: line, "stroke-width": .7, "stroke-linejoin": "round" }); }
      return;
    }
    var W = 12 + (lethal - 5) * 2.2;
    var H = 6 + (lethal - 5) * 1.7;
    var up = y + 1;
    var top = function (t) { return up - 3.4 + 4 * t * (1 - t) * 4.4; };
    var bot = function (t) { return up - 3.4 + 4 * t * (1 - t) * (4.4 + H); };
    var X = function (t) { return -W + 2 * W * t; };
    var d = "M" + f1(X(0)) + " " + f1(top(0));
    var i;
    for (i = 1; i <= 12; i++) { d += "L" + f1(X(i / 12)) + " " + f1(top(i / 12)); }
    for (i = 11; i >= 0; i--) { d += "L" + f1(X(i / 12)) + " " + f1(bot(i / 12)); }
    d += "Z";
    var cp = add(defs, "clipPath", { id: id + "m" });
    add(cp, "path", { d: d });
    add(par, "path", { d: d, fill: "#2b0509" });
    var t = add(par, "g", { "clip-path": url(id + "m") });
    if (lethal > 6) { add(t, "ellipse", { cx: 0, cy: f1(bot(.5) + 1), rx: f1(W * .46), ry: f1(H * .5), fill: "#c8283a" }); }
    var n = 4 + Math.floor((lethal - 5) * .9);
    var hgt = 3.6 + (lethal - 5) * .75;
    for (i = 0; i < n; i++) {
      var t0 = .05 + i / n * .9;
      var t1 = .05 + (i + 1) / n * .9;
      var tm = (t0 + t1) / 2;
      add(t, "path", { d: "M" + f1(X(t0)) + " " + f1(top(t0) - 1) + "L" + f1(X(tm)) + " " + f1(top(tm) + hgt * (i === 0 || i === n - 1 || i % 2 ? 1 : .72)) + "L" + f1(X(t1)) + " " + f1(top(t1) - 1) + "Z", fill: "#fffaf0" });
      if (lethal > 5) {
        var b0 = t0 + .45 / n;
        var b1 = t1 + .45 / n;
        if (b1 < .97) { add(t, "path", { d: "M" + f1(X(b0)) + " " + f1(bot(b0) + 1.4) + "L" + f1(X((b0 + b1) / 2)) + " " + f1(bot((b0 + b1) / 2) - hgt * .74) + "L" + f1(X(b1)) + " " + f1(bot(b1) + 1.4) + "Z", fill: "#efe6d4" }); }
      }
    }
    add(par, "path", { d: d, fill: "none", stroke: line, "stroke-width": 2, "stroke-linejoin": "round" });
  }

  function drawPores(par, g, lethal, R, c, id) {
    var r = rng(g.seed + 5);
    var hot = clamp(lethal - 5, 0, 5) * 3;
    var done = 0;
    for (var i = 0; i < 34 && done < 17; i++) {
      var a = r() * TAU;
      var q = .5 + r() * .42;
      var size = 1.7 + r() * 3.4;
      var x = Math.cos(a) * radius(g, R, a) * q;
      var y = Math.sin(a) * radius(g, R, a) * q;
      if (Math.abs(x) < 31 && y > -32 && y < 34) { continue; }
      done++;
      var sq = Math.sqrt(1 - q * q);
      var tf = "rotate(" + f1(a * 180 / Math.PI) + " " + f1(x) + " " + f1(y) + ")";
      var rx = size * sq + .9;
      var ry = size + .7;
      if (done <= hot) {
        add(par, "ellipse", { cx: f1(x), cy: f1(y), rx: f1(rx * 1.5 + 1), ry: f1(ry * 1.5 + 1), transform: tf, fill: url(id + "h") });
        add(par, "ellipse", { cx: f1(x), cy: f1(y), rx: f1(rx * .82), ry: f1(ry * .82), transform: tf, fill: "#ff6a2c", stroke: mix(c.deep, "#3a0508", .5), "stroke-width": 1.2 });
        add(par, "ellipse", { cx: f1(x - .3), cy: f1(y - .4), rx: f1(rx * .42), ry: f1(ry * .46), transform: tf, fill: "#ffe9a6" });
        continue;
      }
      add(par, "ellipse", { cx: f1(x), cy: f1(y), rx: f1(rx), ry: f1(ry), transform: tf, fill: c.deep, opacity: .36 });
      add(par, "ellipse", { cx: f1(x + .7), cy: f1(y + .9), rx: f1(rx * .7), ry: f1(ry * .72), transform: tf, fill: mix(c.base, c.deep, .28), opacity: .85 });
    }
  }

  function virusParts(g, contag, lethal, frozen) {
    var id = "tlv" + (++uid);
    var st = frozen ? FROST : g.stain;
    var a = clamp((lethal - 1) / 9, 0, 1);
    var c = { base: frozen ? st.base : mix(st.base, st.deep, a * .22), light: st.light, deep: st.deep, tip: frozen ? st.tips[0] : g.tip };
    var R = 48 + contag * .7;
    var box = { viewBox: "-100 -100 200 200", "aria-hidden": "true", focusable: "false" };
    var back = svgEl("svg", box, "tl-v-back");
    var front = svgEl("svg", box, "tl-v-front");
    var lids = svgEl("svg", box, "tl-v-lids");
    var ids = { tipF: id + "t", tipB: id + "u" };
    var bd = add(back, "defs");
    var fd = add(front, "defs");
    bd.appendChild(radial(ids.tipB, .4, .36, .7, [[0, mix(c.tip, c.deep, .25)], [1, mix(c.tip, c.deep, .72)]]));
    fd.appendChild(radial(ids.tipF, .36, .3, .8, [[0, mix(c.tip, "#ffffff", .62)], [.4, c.tip], [1, mix(c.tip, c.deep, .55)]]));
    fd.appendChild(radial(id + "b", .36, .28, .86, [[0, mix(c.base, c.light, .78)], [.34, mix(c.base, c.light, .16)], [.72, mix(c.base, c.deep, .5)], [1, mix(c.deep, "#000000", .12)]]));
    fd.appendChild(radial(id + "r", .47, .36, .68, [[0, "#ffd98a", 0], [.8, "#ffd98a", 0], [1, frozen ? "#e8fbff" : "#ffd98a", .5]]));
    if (lethal > 5) { fd.appendChild(radial(id + "h", .5, .5, .5, [[0, "#ff5a2c", .75], [.55, "#ff5a2c", .4], [1, "#ff5a2c", 0]])); }
    fd.appendChild(radial(id + "s", .5, .5, .5, [[0, "#ffffff", .85], [.45, "#ffffff", .38], [1, "#ffffff", 0]]));
    if (contag >= 4) {
      var tn = contag - 1;
      for (var t = 0; t < tn; t++) { drawTail(back, g, t, tn, contag, R, c); }
    }
    var sp = spikesOf(g, contag, lethal, R);
    var i;
    for (i = 0; i < sp.length; i++) { if (sp[i].z < 0) { drawSpike(back, g, sp[i], R, c, { tipF: ids.tipB, tipB: ids.tipB }); } }
    var d = blob(g, R);
    add(front, "path", { d: d, fill: url(id + "b") });
    drawPores(front, g, lethal, R, c, id);
    add(front, "path", { d: d, fill: url(id + "r") });
    for (i = 0; i < sp.length; i++) { if (sp[i].z >= 0) { drawSpike(front, g, sp[i], R, c, { tipF: ids.tipF, tipB: ids.tipF, defs: fd }); } }
    add(front, "ellipse", { cx: f1(-R * .42), cy: f1(-R * .6), rx: f1(R * .36), ry: f1(R * .17), transform: "rotate(-34 " + f1(-R * .42) + " " + f1(-R * .6) + ")", fill: url(id + "s") });
    drawFace(front, fd, g, frozen ? 1 : lethal, c, id);
    var ld = add(lids, "defs");
    ld.appendChild(radial(id + "l", .42, .2, .95, [[0, mix(c.base, c.light, .42)], [.6, mix(c.base, c.light, .08)], [1, mix(c.base, c.deep, .4)]]));
    eyeSet(g).forEach(function (e) {
      add(lids, "circle", { cx: e.x, cy: e.y, r: f1(e.r + 1.9), fill: url(id + "l") });
      add(lids, "path", { d: "M" + f1(e.x - e.r * .92) + " " + f1(e.y + e.r * .16) + "Q" + e.x + " " + f1(e.y + e.r * .86) + " " + f1(e.x + e.r * .92) + " " + f1(e.y + e.r * .16), fill: "none", stroke: mix(c.deep, "#000000", .3), "stroke-width": 2.6, "stroke-linecap": "round" });
    });
    return { back: back, front: front, lids: lids, color: c };
  }

  function agar(lethal, frozen) {
    if (frozen) { return ["#f4fcff", "#a9d3e0", "#4f8699"]; }
    var a = clamp((lethal - 1) / 9, 0, 1);
    return [mix("#ffe496", "#ff8064", a), mix("#ffb02e", "#cf2231", a), mix("#cf6a0c", "#650917", a)];
  }
  function spots(g, n) {
    var r = rng(g.seed + 33);
    var out = [];
    var rot = r() * TAU;
    for (var i = 0; i < 700 && out.length < n; i++) {
      var a = rot + i * 2.39996;
      var q = 122 + r() * 50;
      var x = 200 + Math.cos(a) * q;
      var y = 200 + Math.sin(a) * q;
      if (y > 318 && x > 95 && x < 305) { continue; }
      var bad = false;
      for (var k = 0; k < out.length; k++) {
        var dx = out[k].x - x;
        var dy = out[k].y - y;
        if (dx * dx + dy * dy < 400) { bad = true; break; }
      }
      if (!bad) { out.push({ x: x, y: y, r: r() }); }
    }
    return out;
  }
  function colony(par, p, c, id, ink) {
    var r = 6.5 + p.r * 5;
    var d = "";
    add(par, "circle", { cx: f1(p.x), cy: f1(p.y), r: f1(r + 7), fill: url(id + "h") });
    add(par, "ellipse", { cx: f1(p.x + 1), cy: f1(p.y + r * .5), rx: f1(r * 1.05), ry: f1(r * .8), fill: ink, opacity: .3 });
    for (var i = 0; i < 9; i++) {
      var a = i / 9 * TAU + p.r * 6;
      d += "M" + f1(p.x + Math.cos(a) * r * .8) + " " + f1(p.y + Math.sin(a) * r * .8) + "L" + f1(p.x + Math.cos(a) * r * 1.5) + " " + f1(p.y + Math.sin(a) * r * 1.5);
    }
    add(par, "path", { d: d, stroke: mix(c.base, c.deep, .35), "stroke-width": 2.2, "stroke-linecap": "round" });
    add(par, "circle", { cx: f1(p.x), cy: f1(p.y), r: f1(r), fill: url(id + "c") });
    add(par, "ellipse", { cx: f1(p.x - r * .34), cy: f1(p.y - r * .4), rx: f1(r * .34), ry: f1(r * .2), transform: "rotate(-34 " + f1(p.x - r * .34) + " " + f1(p.y - r * .4) + ")", fill: "#ffffff", opacity: .7 });
  }
  function dishSvg(g, lethal, sick, kills, frozen) {
    var id = "tld" + (++uid);
    var c = frozen ? FROST : g.stain;
    var ag = agar(lethal, frozen);
    var ink = frozen ? "#143a49" : "#2a0a02";
    var s = svgEl("svg", { viewBox: "0 0 400 400", "aria-hidden": "true", focusable: "false" }, "tl-dish");
    var defs = add(s, "defs");
    var i;
    defs.appendChild(radial(id + "a", 200, 190, 190, [[0, ag[0]], [.34, mix(ag[0], ag[1], .55)], [.72, ag[1]], [1, ag[2]]], true));
    defs.appendChild(radial(id + "s", 200, 212, 222, [[0, "#031a22", .9], [.86, "#031a22", .75], [1, "#031a22", 0]], true));
    defs.appendChild(radial(id + "z", 200, 200, 150, [[0, "#ffffff", .66], [.5, "#fff6d8", .42], [.78, "#fff0c0", .14], [1, "#fff0c0", 0]], true));
    defs.appendChild(radial(id + "h", .5, .5, .5, [[0, "#fff3cc", .75], [.6, "#fff3cc", .4], [1, "#fff3cc", 0]]));
    defs.appendChild(radial(id + "c", .36, .3, .8, [[0, mix(c.base, c.light, .75)], [.5, c.base], [1, c.deep]]));
    defs.appendChild(radial(id + "u", .5, .5, .5, [[0, ink, .5], [.6, ink, .26], [1, ink, 0]]));
    var lg = add(defs, "linearGradient", { id: id + "g", x1: .1, y1: 0, x2: .9, y2: 1 });
    add(lg, "stop", { offset: 0, "stop-color": "#f2fdff", "stop-opacity": .95 });
    add(lg, "stop", { offset: .38, "stop-color": "#bfe4ea", "stop-opacity": .22 });
    add(lg, "stop", { offset: .66, "stop-color": "#bfe4ea", "stop-opacity": .18 });
    add(lg, "stop", { offset: 1, "stop-color": "#e6fbff", "stop-opacity": .7 });
    add(s, "circle", { cx: 200, cy: 212, r: 222, fill: url(id + "s") });
    add(s, "circle", { cx: 200, cy: 200, r: 198, fill: "#1c5b6a" });
    add(s, "circle", { cx: 200, cy: 200, r: 196, fill: "none", stroke: url(id + "g"), "stroke-width": 4 });
    add(s, "circle", { cx: 200, cy: 200, r: 189, fill: "none", stroke: "#06303c", "stroke-width": 5, opacity: .75 });
    add(s, "circle", { cx: 200, cy: 200, r: 186, fill: url(id + "a") });
    add(s, "circle", { cx: 200, cy: 200, r: 183.5, fill: "none", stroke: mix(ag[1], "#ffffff", .5), "stroke-width": 1.6, opacity: .6 });
    var r = rng(g.seed + 12);
    var rot = r() * TAU;
    for (var q = 0; q < 3; q++) {
      var pts = "";
      var base = rot + q * 2;
      for (var k = 0; k <= 16; k++) {
        var t = k / 16;
        var rad = 172 - t * 64;
        var an = base + (k % 2 ? 1 : -1) * (.44 - t * .22) + t * .3;
        pts += (k ? "L" : "M") + f1(200 + Math.cos(an) * rad) + " " + f1(200 + Math.sin(an) * rad);
      }
      add(s, "path", { d: pts, fill: "none", stroke: ag[2], "stroke-width": 3.4, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: .17 });
      add(s, "path", { d: pts, fill: "none", stroke: "#ffffff", "stroke-width": 1.2, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: .16, transform: "translate(-1 -1.6)" });
    }
    var ns = Math.min(24, sick);
    var nk = Math.min(24, kills);
    var sp = spots(g, 48);
    for (i = 0; i < nk && i * 2 + 1 < sp.length; i++) {
      var p = sp[i * 2 + 1];
      var pr = 4.5 + p.r * 5.5;
      add(s, "circle", { cx: f1(p.x), cy: f1(p.y), r: f1(pr), fill: mix(ag[0], "#ffffff", .35), opacity: .62 });
      add(s, "circle", { cx: f1(p.x), cy: f1(p.y), r: f1(pr), fill: "none", stroke: ag[2], "stroke-width": 1.2, opacity: .5 });
      add(s, "circle", { cx: f1(p.x), cy: f1(p.y), r: 1.5, fill: ag[2], opacity: .7 });
    }
    add(s, "circle", { cx: 200, cy: 200, r: 150, fill: url(id + "z") });
    add(s, "ellipse", { cx: 206, cy: 228, rx: 92, ry: 76, fill: url(id + "u") });
    for (i = 0; i < ns && i * 2 < sp.length; i++) { colony(s, sp[i * 2], c, id, ink); }
    return s;
  }
  function glassSvg() {
    var id = "tlg" + (++uid);
    var s = svgEl("svg", { viewBox: "0 0 400 400", "aria-hidden": "true", focusable: "false" }, "tl-glass");
    var defs = add(s, "defs");
    var g = add(defs, "linearGradient", { id: id, x1: .1, y1: .1, x2: .62, y2: .7 });
    add(g, "stop", { offset: 0, "stop-color": "#ffffff", "stop-opacity": .5 });
    add(g, "stop", { offset: 1, "stop-color": "#ffffff", "stop-opacity": 0 });
    add(s, "path", { d: "M34 262A177 177 0 0 1 292 49C196 52 84 128 34 262Z", fill: url(id) });
    add(s, "path", { d: "M356 262A170 170 0 0 1 300 338", fill: "none", stroke: "#ffffff", "stroke-width": 6, "stroke-linecap": "round", opacity: .42 });
    add(s, "path", { d: "M364 236l1.6-9", fill: "none", stroke: "#ffffff", "stroke-width": 6, "stroke-linecap": "round", opacity: .42 });
    return s;
  }

  function liquid(g) {
    var c = g.stain;
    if (c.deep === "#0a1a24") { return { hi: "#cfeaf5", mid: "#7fa9bd", lo: "#3f6b82" }; }
    return { hi: mix(c.light, "#ffffff", .2), mid: mix(c.base, c.light, .22), lo: mix(c.base, c.deep, .3) };
  }
  function tubeSvg(g, full) {
    var id = "tlt" + (++uid);
    var q = liquid(g);
    var s = svgEl("svg", { viewBox: "0 0 34 96", "aria-hidden": "true", focusable: "false" }, "tl-tube-sv");
    var defs = add(s, "defs");
    var lg = add(defs, "linearGradient", { id: id + "l", x1: 0, y1: 0, x2: 1, y2: 0 });
    add(lg, "stop", { offset: 0, "stop-color": q.lo });
    add(lg, "stop", { offset: .36, "stop-color": q.mid });
    add(lg, "stop", { offset: .5, "stop-color": q.hi });
    add(lg, "stop", { offset: .62, "stop-color": q.mid });
    add(lg, "stop", { offset: 1, "stop-color": q.lo });
    var cp = add(defs, "clipPath", { id: id + "c" });
    add(cp, "path", { d: "M8.5 12h17v70a8.5 8.5 0 0 1-17 0z" });
    add(s, "path", { d: "M7 12h20v70a10 10 0 0 1-20 0z", fill: "#d8f3f6", opacity: .16 });
    var inner = add(s, "g", { "clip-path": url(id + "c") });
    var fill = add(inner, "g", {}, "tl-liq");
    add(fill, "rect", { x: 8, y: 0, width: 18, height: 80, fill: url(id + "l") });
    add(fill, "ellipse", { cx: 17, cy: 0, rx: 8.6, ry: 2.4, fill: q.hi });
    if (full) {
      [[14, 34, 1.7], [20, 22, 1.2], [19, 44, 2.2], [15.5, 12, 1]].forEach(function (b) {
        add(fill, "circle", { cx: b[0], cy: b[1], r: b[2], fill: q.hi, opacity: .85 });
      });
    }
    add(s, "path", { d: "M7 12h20v70a10 10 0 0 1-20 0z", fill: "none", stroke: "#e4fbfd", "stroke-width": 1.6, opacity: .62 });
    add(s, "path", { d: "M11 20v56", stroke: "#ffffff", "stroke-width": 2.2, "stroke-linecap": "round", opacity: .55 });
    add(s, "rect", { x: 5, y: 9, width: 24, height: 5, rx: 2.5, fill: "#c9eef2", opacity: .75 });
    add(s, "rect", { x: 8, y: 1, width: 18, height: 10, rx: 3, fill: full ? "#ffc53d" : "#5e8f98" });
    add(s, "rect", { x: 8, y: 7, width: 18, height: 4, rx: 2, fill: full ? "#c98a0c" : "#42717b" });
    return { svg: s, fill: fill };
  }
  function setLevel(t, p) {
    var y = Math.round((80 - p * 54) * 2) / 2;
    if (t.y === y) { return; }
    t.y = y;
    t.fill.setAttribute("transform", "translate(0 " + y + ")");
  }

  function post(body) {
    body.init = tg.initData;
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
    return !!(j && typeof j === "object" && j.me && j.ups && j.tubes && typeof j.now === "number");
  }
  function classify(res) {
    var j = res.data;
    if (res.status === 200 && isState(j)) { return { ok: true, state: j }; }
    if (res.status === 403) { return { fatal: "auth" }; }
    if (res.status === 404) { return { fatal: "none" }; }
    if (res.status === 429) { return { rate: true }; }
    if (res.status === 409) { return { code: str(j.error) || "act", state: isState(j.state) ? j.state : null }; }
    return { error: true };
  }

  function schedule(ms) {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
    if (!stopped) { pollTimer = later(poll, ms); }
  }
  function backoff() {
    return Math.min(POLL, 1500 * Math.pow(2, Math.min(fails, 5)));
  }
  function poll() {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
    if (stopped || document.visibilityState === "hidden") { return; }
    if (busy || inflight) { schedule(1500); return; }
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
        adopt(h.state);
        schedule(POLL);
        return;
      }
      if (h.rate && st) { schedule(POLL); return; }
      missed();
    }, function () {
      inflight = false;
      if (!stopped) { missed(); }
    });
  }
  function missed() {
    fails++;
    if (!st) { netScreen(); }
    else { net(fails > 1); }
    schedule(backoff());
  }
  function wake() {
    if (stopped || document.visibilityState === "hidden") { return; }
    tick();
    poll();
  }

  function act(body, after) {
    if (busy || !st || stopped) { return; }
    busy = body.act + (body.what ? ":" + body.what : "");
    root.setAttribute("data-busy", busy);
    markBusy();
    actSeq = ++seq;
    window.clearTimeout(pollTimer);
    post(body).then(function (res) {
      idle();
      if (stopped) { return; }
      var h = classify(res);
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state);
        if (after) { after("", h.state, res.data); }
      } else if (h.code) {
        if (h.state) { adopt(h.state); }
        haptic("note", "error");
        if (!after || !after(h.code, h.state)) { toast(errText(h.code, body)); }
      } else {
        haptic("note", "error");
        toast(h.rate ? T.rate : T.fail);
      }
      schedule(h.ok || h.state ? POLL : 3000);
    }, function () {
      idle();
      if (stopped) { return; }
      haptic("note", "error");
      toast(T.fail);
      schedule(3000);
    });
  }
  function idle() {
    busy = "";
    root.removeAttribute("data-busy");
    markBusy();
  }
  function markBusy() {
    var list = root.querySelectorAll("[data-k]");
    for (var i = 0; i < list.length; i++) {
      if (busy && list[i].getAttribute("data-k") === busy) { list[i].setAttribute("aria-busy", "true"); }
      else { list[i].removeAttribute("aria-busy"); }
    }
  }
  function errText(code, body) {
    if (code === "poor") {
      var u = st && obj(st.ups)[body.what];
      return u && u.cur === "mut" ? T.err.poorMut : T.err.poorCoin;
    }
    if (code === "wait" && body.act === "farm" && !farmReady()) { return T.farmIn + span(st.farm.at - now()); }
    if (code === "wait" && body.act === "join" && st.back) { return T.offIn + span(st.back - now()); }
    return T.err[code] || T.err.act;
  }

  function adopt(s) {
    var prev = st;
    st = s;
    offset = s.now * 1000 - Date.now();
    due = nextDue();
    if (!gene || gene.id !== s.me.id) {
      gene = genome(s.me.id);
      gene.id = s.me.id;
    }
    var mode = s.off ? "off" : "play";
    if (!ui || ui.mode !== mode) { build(mode); }
    render();
    if (prev && !s.off) { news(prev, s); }
  }
  function nextDue() {
    var list = [];
    function put(v) { if (typeof v === "number" && v > st.now) { list.push(v); } }
    if (st.off) {
      put(st.back);
    } else {
      put(obj(st.farm).at);
      arr(st.tubes.ready).forEach(put);
      arr(st.ills).forEach(function (i) { put(i.check); });
      arr(st.victims).forEach(function (v) { if (v.status === "ill") { put(v.until); } });
    }
    return list.length ? Math.min.apply(null, list) : 0;
  }
  function news(prev, s) {
    var k = num(obj(s.stats).kills) - num(obj(prev.stats).kills);
    var d = num(obj(s.stats).deaths) - num(obj(prev.stats).deaths);
    if (d > 0) {
      toast(T.youDied);
      haptic("note", "error");
    } else if (k > 0) {
      var m = k * Math.max(1, num(s.boost));
      toast(T.newKill[k === 1 ? 0 : 1] + "+" + m + " " + plural(m, T.mutForms));
      haptic("note", "success");
    }
  }
  function farmReady() {
    return !!obj(st.farm).ready || num(obj(st.farm).at) <= now();
  }
  function isNew() {
    return !st.named && num(obj(st.stats).hits) === 0 && !arr(st.victims).length;
  }
  function lvl(k) {
    return num(obj(obj(st.ups)[k]).lvl);
  }

  function build(mode) {
    closeDialog();
    clear(root);
    timers = [];
    root.className = "tl is-" + mode;
    root.setAttribute("aria-busy", "false");
    root.setAttribute("data-tab", mode === "off" ? "off" : tab);
    ui = { mode: mode, sig: {}, tubes: [] };
    var col = el("div", "tl-col");
    root.appendChild(col);
    if (mode === "play") { col.appendChild(buildBar()); }
    col.appendChild(buildScene(mode));
    var wrap = el("div", "tl-panes");
    col.appendChild(wrap);
    if (mode === "off") {
      ui.off = wrap.appendChild(el("section", "tl-off"));
    } else {
      ui.panes = {};
      TABS.forEach(function (k) {
        var p = el("section", "tl-pane tl-pane-" + k);
        p.id = "tl-p-" + k;
        p.setAttribute("role", "tabpanel");
        p.setAttribute("aria-labelledby", "tl-t-" + k);
        p.hidden = k !== tab;
        ui.panes[k] = p;
        wrap.appendChild(p);
      });
      var v = ui.panes.virus;
      ui.rack = v.appendChild(el("div", "tl-rack"));
      ui.health = v.appendChild(el("div", "tl-health"));
      ui.how = v.appendChild(el("section", "tl-intro"));
      var q = btn("tl-quit");
      q.appendChild(icon("door"));
      q.appendChild(el("span", "", T.quit));
      q.addEventListener("click", askQuit);
      v.appendChild(q);
      col.appendChild(buildTabs());
    }
    ui.toast = el("div", "tl-toast");
    ui.toast.setAttribute("role", "status");
    root.appendChild(ui.toast);
    ui.net = el("div", "tl-net");
    ui.net.setAttribute("role", "status");
    ui.net.appendChild(icon("wifi"));
    ui.net.appendChild(el("span", "", T.net));
    root.appendChild(ui.net);
  }
  function buildBar() {
    var bar = el("header", "tl-bar");
    var m = el("div", "tl-purse");
    m.setAttribute("role", "img");
    m.appendChild(icon("dna", "tl-dna"));
    ui.muts = m.appendChild(el("span", "tl-num"));
    ui.mutBox = m;
    bar.appendChild(m);
    var c = el("div", "tl-purse is-coin");
    c.appendChild(coin());
    ui.coins = c.appendChild(el("span", "tl-num"));
    ui.coinSr = c.appendChild(el("span", "tl-sr"));
    ui.coins.setAttribute("aria-hidden", "true");
    var f = btn("tl-farm");
    f.setAttribute("data-k", "farm");
    f.addEventListener("click", onFarm);
    c.appendChild(f);
    ui.farm = f;
    ui.coinBox = c;
    bar.appendChild(c);
    return bar;
  }
  function virusLayers(box) {
    var a = box.appendChild(el("span", "tl-tails"));
    var b = box.appendChild(el("span", "tl-body"));
    return function (p) {
      clear(a);
      clear(b);
      a.appendChild(p.back);
      b.appendChild(p.front);
      b.appendChild(p.lids);
    };
  }
  function buildScene(mode) {
    var sc = el("section", "tl-scene");
    ui.scene = sc;
    var stage = sc.appendChild(el("div", "tl-stage"));
    ui.dish = stage.appendChild(el("div", "tl-dishbox"));
    ui.wave = stage.appendChild(el("span", "tl-wave"));
    ui.wave.setAttribute("aria-hidden", "true");
    ui.virus = stage.appendChild(btn("tl-virus"));
    ui.setVirus = virusLayers(ui.virus);
    ui.virus.addEventListener("click", poke);
    stage.appendChild(el("div", "tl-glassbox")).appendChild(glassSvg());
    ui.tape = sc.appendChild(mode === "off" ? el("div", "tl-tape") : btn("tl-tape"));
    if (mode !== "off") {
      ui.tape.addEventListener("click", askName);
      ui.side = sc.appendChild(el("div", "tl-side"));
    }
    return sc;
  }
  function buildTabs() {
    var nav = el("nav", "tl-tabs");
    nav.setAttribute("aria-label", T.title);
    var list = nav.appendChild(el("div", "tl-tabs-in"));
    list.setAttribute("role", "tablist");
    ui.tabs = {};
    var ic = { virus: "germ", ups: "up", sick: "person", top: "cup" };
    TABS.forEach(function (k) {
      var b = btn("tl-tab");
      b.id = "tl-t-" + k;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "tl-p-" + k);
      b.appendChild(icon(ic[k]));
      b.appendChild(el("span", "tl-tab-t", T.tabs[k]));
      b.addEventListener("click", function () { go(k, true); });
      b.addEventListener("keydown", tabKey);
      ui.tabs[k] = b;
      list.appendChild(b);
    });
    syncTabs();
    return nav;
  }
  function tabKey(e) {
    var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) { return; }
    e.preventDefault();
    go(TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length], true);
    ui.tabs[tab].focus();
  }
  function syncTabs() {
    TABS.forEach(function (k) {
      ui.tabs[k].setAttribute("aria-selected", k === tab ? "true" : "false");
      ui.tabs[k].tabIndex = k === tab ? 0 : -1;
    });
  }
  function go(k, user) {
    if (!ui || ui.mode === "off" || k === tab) { return; }
    tab = k;
    root.setAttribute("data-tab", k);
    TABS.forEach(function (p) { ui.panes[p].hidden = p !== k; });
    syncTabs();
    window.scrollTo(0, 0);
    renderSide();
    fitTape();
    if (user) { haptic("select"); }
  }

  function fresh(key, data) {
    var s = JSON.stringify(data);
    if (ui.sig[key] === s) { return false; }
    ui.sig[key] = s;
    return true;
  }
  function redraw(box, fn) {
    var a = document.activeElement;
    var k = a && box.contains(a) ? a.getAttribute("data-k") : "";
    timers = timers.filter(function (t) { return !box.contains(t.n); });
    clear(box);
    fn(box);
    if (k) {
      var n = box.querySelector('[data-k="' + k + '"]');
      if (n) { call(function () { n.focus({ preventScroll: true }); }); }
    }
  }
  function timer(n, at, fn) {
    var t = { n: n, at: at, fn: fn, last: null };
    timers.push(t);
    paintTimer(t);
    return n;
  }
  function paintTimer(t) {
    var v = t.fn(t.at - now());
    if (v !== t.last) {
      t.last = v;
      t.n.textContent = v;
    }
  }

  function render() {
    renderScene();
    if (st.off) { renderOff(); return; }
    renderBar();
    renderSide();
    renderRack();
    renderHow();
    renderHealth();
    renderUps();
    renderSick();
    renderTop();
    tick();
  }
  function renderScene() {
    var co = lvl("contag");
    var le = lvl("lethal");
    var off = !!st.off;
    var kills = Math.min(24, num(obj(st.stats).kills));
    var sick = Math.min(24, num(st.sick));
    var name = str(st.virus);
    if (fresh("dish", [le, sick, kills, off])) {
      clear(ui.dish);
      ui.dish.appendChild(dishSvg(gene, le, sick, kills, off));
    }
    if (fresh("virus", [co, le, off])) { ui.setVirus(virusParts(gene, co, le, off)); }
    if (fresh("tape", [name, st.named, off])) {
      clear(ui.tape);
      setVar(ui.tape, "--n", String(Math.max(6, Array.from(name).length)));
      ui.tape.appendChild(el("span", "tl-tape-t", name));
      if (!off) {
        var e = el("span", "tl-tape-e" + (st.named ? "" : " is-new"));
        e.appendChild(icon("pencil"));
        if (!st.named) { e.appendChild(el("span", "", T.name)); }
        ui.tape.appendChild(e);
        ui.tape.setAttribute("aria-label", name + ". " + T.rename);
      }
      ui.virus.setAttribute("aria-label", T.virusAria + name);
    }
    fitTape();
  }
  function fitTape() {
    var t = ui && ui.tape ? ui.tape.firstChild : null;
    if (!t || !t.style) { return; }
    t.style.fontSize = "";
    if (!t.clientWidth || t.scrollWidth <= t.clientWidth) { return; }
    var px = parseFloat(window.getComputedStyle(t).fontSize) * t.clientWidth / t.scrollWidth;
    t.style.fontSize = Math.max(9, Math.floor(px * 10 - 1) / 10) + "px";
  }
  function renderBar() {
    ui.muts.textContent = short(st.muts);
    ui.coins.textContent = short(st.coins);
    ui.mutBox.setAttribute("aria-label", T.muts + group(st.muts));
    ui.coinSr.textContent = T.coins + group(st.coins);
    paintFarm();
  }
  function paintFarm() {
    var ok = farmReady();
    var f = ui.farm;
    if (ui.farmOn !== ok) {
      ui.farmOn = ok;
      clear(f);
      f.classList.toggle("is-on", ok);
      if (ok) {
        f.appendChild(el("span", "", T.farm));
        f.setAttribute("aria-label", T.farmGet);
      } else {
        f.appendChild(icon("clock"));
        ui.farmT = f.appendChild(el("span", "tl-time"));
      }
    }
    if (!ok) {
      var left = st.farm.at - now();
      var v = clock(left);
      if (ui.farmT.textContent !== v) { ui.farmT.textContent = v; }
      var lab = T.farmIn + span(left);
      if (f.getAttribute("aria-label") !== lab) { f.setAttribute("aria-label", lab); }
    }
  }
  function sideLine(n, word, tight) {
    var p = el("p", "tl-side-l");
    p.appendChild(el("b", "tl-side-n", n));
    p.appendChild(document.createTextNode((tight ? "" : " ") + word));
    return p;
  }
  function sideLevel(k) {
    var p = el("p", "tl-side-l", T.ups[k].t + " ");
    p.appendChild(el("b", "tl-side-n", String(lvl(k))));
    return p;
  }
  function renderSide() {
    var s = obj(st.stats);
    var kills = num(s.kills);
    var hits = num(s.hits);
    if (!fresh("side", [tab, st.virus, lvl("contag"), lvl("lethal"), hits, kills, st.sick, st.place])) { return; }
    var b = ui.side;
    clear(b);
    b.appendChild(el("p", "tl-side-t", str(st.virus)));
    if (tab === "sick") {
      b.appendChild(sideLine(group(hits), plural(hits, T.hitForms)));
      b.appendChild(sideLine(group(kills), plural(kills, T.killForms)));
      b.appendChild(sideLine(group(st.sick), num(st.sick) % 10 === 1 && num(st.sick) % 100 !== 11 ? T.sickOne : T.sickMany));
    } else if (tab === "top") {
      if (st.place) {
        b.appendChild(sideLine(group(st.place.n), T.place, true));
        b.appendChild(sideLine(group(kills), plural(kills, T.killForms)));
      } else {
        b.appendChild(el("p", "tl-side-l", T.noPlace));
      }
    } else {
      b.appendChild(sideLevel("contag"));
      b.appendChild(sideLevel("lethal"));
    }
  }

  function tubeView() {
    var t = obj(st.tubes);
    var n = now();
    var ready = arr(t.ready).filter(function (x) { return x > n; }).sort(function (a, b) { return a - b; });
    var cap = Math.max(num(t.cap), ready.length);
    return { cap: cap, free: cap - ready.length, ready: ready, every: Math.max(1, num(t.every)) };
  }
  function renderRack() {
    var v = tubeView();
    var first = isNew();
    if (!fresh("rack", [v.cap, v.ready, v.every, first])) { return; }
    redraw(ui.rack, function (box) {
      var row = el("ul", "tl-tubes" + (v.cap > 7 ? " is-many" : ""));
      setVar(row, "--n", String(v.cap));
      ui.tubes = [];
      for (var i = 0; i < v.cap; i++) { row.appendChild(tubeItem(i < v.free ? 0 : v.ready[i - v.free], v.every)); }
      box.appendChild(row);
      var p = box.appendChild(el("p", "tl-rack-s"));
      p.appendChild(el("b", "", T.tubesFree + v.free + T.tubesOf + v.cap + T.tubesEnd));
      if (first) { return; }
      if (!v.free) {
        p.appendChild(document.createTextNode(" " + T.tubeNear));
        timer(p.appendChild(el("span")), v.ready[0], span);
        return;
      }
      p.appendChild(document.createTextNode(" " + T.how + " "));
      p.appendChild(el("span", "tl-word", T.word));
    });
  }
  function tubeItem(at, every) {
    var li = el("li", "tl-tube" + (at ? "" : " is-on"));
    var t = tubeSvg(gene, !at);
    t.at = at;
    t.every = every;
    li.appendChild(t.svg);
    setLevel(t, at ? tubePart(t) : 1);
    li.appendChild(el("span", "tl-sr", at ? T.tubeWait + span(at - now()) : T.tubeReady));
    var lab = el("span", "tl-tube-t");
    lab.setAttribute("aria-hidden", "true");
    if (at) { timer(lab, at, clock); }
    else { lab.appendChild(icon("check")); }
    li.appendChild(lab);
    ui.tubes.push(t);
    return li;
  }
  function tubePart(t) {
    return clamp(1 - (t.at - now()) / t.every, 0, 1) * .82;
  }
  function wordLine(cls, text) {
    var p = el("p", cls);
    p.appendChild(document.createTextNode(text + " "));
    p.appendChild(el("span", "tl-word", T.word));
    return p;
  }
  function renderHow() {
    var first = isNew();
    if (!fresh("how", first)) { return; }
    ui.how.hidden = !first;
    clear(ui.how);
    if (!first) { return; }
    ui.how.appendChild(el("h2", "tl-intro-t", T.introT));
    ui.how.appendChild(wordLine("tl-intro-s", T.introA));
    ui.how.appendChild(el("p", "tl-intro-s", T.introB));
  }

  function renderHealth() {
    var ills = arr(st.ills);
    var skip = !ills.length && isNew();
    if (!fresh("health", [ills, skip])) { return; }
    ui.health.hidden = skip;
    redraw(ui.health, function (box) {
      if (skip) { return; }
      if (!ills.length) {
        var w = el("div", "tl-well");
        w.appendChild(el("span", "tl-disc is-good")).appendChild(icon("shield"));
        var tx = w.appendChild(el("div", "tl-well-tx"));
        tx.appendChild(el("h2", "tl-h", T.well));
        tx.appendChild(el("p", "tl-s", T.wellS));
        box.appendChild(w);
        return;
      }
      box.appendChild(el("h2", "tl-h", T.illT));
      ills.forEach(function (i) { box.appendChild(illRow(obj(i))); });
      box.appendChild(el("p", "tl-s tl-ill-how", T.illHow));
    });
  }
  function illRow(i) {
    var r = num(i.risk);
    var row = el("article", "tl-ill");
    row.setAttribute("data-risk", r >= 35 ? "hi" : r >= 15 ? "mid" : "lo");
    var top = row.appendChild(el("div", "tl-ill-top"));
    var who = top.appendChild(el("div", "tl-ill-who"));
    who.appendChild(el("h3", "tl-ill-t", str(i.virus)));
    who.appendChild(el("p", "tl-s", T.illOwner + str(i.owner) + (i.from ? T.illFrom + str(i.from) : T.illTube)));
    var risk = top.appendChild(el("div", "tl-ill-risk"));
    risk.appendChild(valNode("tl-ill-n", r, "%"));
    risk.appendChild(el("span", "tl-ill-r", T.risk));
    var done = CHECKS - clamp(num(i.left), 0, CHECKS);
    var tr = row.appendChild(el("div", "tl-hours"));
    tr.setAttribute("aria-hidden", "true");
    for (var k = 0; k < CHECKS; k++) {
      var c = el("span", "tl-hour" + (k < done ? " is-done" : k === done ? " is-now" : ""));
      if (k < done) { c.appendChild(icon("check")); }
      else if (k === done) { timer(c, i.check, clock); }
      tr.appendChild(c);
    }
    var p = row.appendChild(el("p", "tl-ill-s"));
    timer(p.appendChild(el("span")), i.check, function (s) { return s > 0 ? T.illCheck + span(s) : T.illSoon; });
    p.appendChild(document.createTextNode(", "));
    timer(p.appendChild(el("span")), i.until, function (s) { return T.illEnd + span(s); });
    return row;
  }

  function renderUps() {
    var ups = obj(st.ups);
    if (!fresh("ups", [ups, st.muts, st.coins, st.carrier])) { return; }
    redraw(ui.panes.ups, function (box) {
      box.appendChild(upGroup("mut", ["contag", "lethal", "immun"], T.groupMut, T.groupMutS));
      box.appendChild(upGroup("coin", ["lab", "tubes", "speed"], T.groupCoin, T.groupCoinS));
    });
  }
  function upGroup(cur, keys, title, sub) {
    var g = el("section", "tl-group is-" + cur);
    var h = g.appendChild(el("div", "tl-group-h"));
    h.appendChild(el("h2", "tl-h", title));
    h.appendChild(el("p", "tl-s", sub));
    var list = g.appendChild(el("div", "tl-ups"));
    keys.forEach(function (k) {
      var u = obj(st.ups)[k];
      if (u) { list.appendChild(upRow(k, u)); }
    });
    return g;
  }
  function valNode(cls, v, unit, minus) {
    var n = el("span", cls, (minus && num(v) ? "\u2212" : "") + num(v));
    if (unit) { n.appendChild(el("i", "tl-unit" + (unit === "%" ? "" : " is-w"), unit === "%" ? "%" : NB + unit)); }
    return n;
  }
  function forms(cur) {
    return cur === "mut" ? T.mutForms : T.coinForms;
  }
  function upRow(k, u) {
    var t = T.ups[k];
    var row = el("article", "tl-up");
    row.setAttribute("data-up", k);
    var last = u.cost == null;
    var lack = last ? 0 : Math.max(0, num(u.cost) - (u.cur === "mut" ? num(st.muts) : num(st.coins)));
    row.appendChild(el("span", "tl-disc")).appendChild(icon(t.i));
    var tx = row.appendChild(el("div", "tl-up-tx"));
    tx.appendChild(el("h3", "tl-up-t", t.t));
    var v = tx.appendChild(el("p", "tl-up-v"));
    v.appendChild(valNode("tl-up-n", u.now, t.u, t.m));
    if (!last && u.next != null) {
      v.appendChild(icon("arrow", "tl-up-a"));
      v.appendChild(el("span", "tl-sr", T.becomes));
      v.appendChild(valNode("tl-up-x", u.next, t.u, t.m));
    }
    tx.appendChild(el("p", "tl-s", t.d));
    var side = row.appendChild(el("div", "tl-up-b"));
    if (last) {
      side.appendChild(el("span", "tl-max", T.max));
    } else {
      var b = side.appendChild(btn("tl-buy is-" + u.cur + (lack ? " is-poor" : "")));
      b.setAttribute("data-k", "up:" + k);
      var pr = b.appendChild(el("span", "tl-buy-p"));
      pr.appendChild(el("span", "", group(u.cost)));
      pr.appendChild(u.cur === "mut" ? icon("dna", "tl-dna") : coin());
      if (lack) { b.appendChild(el("span", "tl-buy-s", T.need + group(lack))); }
      b.setAttribute("aria-label", T.buy + t.t.toLowerCase() + T.cost + group(u.cost) + " " + plural(num(u.cost), forms(u.cur)) + (lack ? T.needAria + group(lack) : ""));
      b.addEventListener("click", function () { onUp(k); });
    }
    var sc = row.appendChild(el("div", "tl-scale"));
    sc.setAttribute("role", "img");
    sc.setAttribute("aria-label", T.lvl + num(u.lvl) + T.lvlOf + num(u.max));
    for (var i = 1; i <= num(u.max); i++) {
      sc.appendChild(el("i", "tl-tick" + (i <= num(u.lvl) ? " is-on" : "") + (k === "contag" && !obj(st.carrier).on && i === num(obj(st.carrier).from) ? " is-mark" : "")));
    }
    sc.appendChild(el("span", "tl-scale-n", num(u.lvl) + "/" + num(u.max)));
    if (k === "contag" && !obj(st.carrier).on) { row.appendChild(el("p", "tl-mark", T.mark)); }
    return row;
  }
  function onUp(k) {
    var u = st && obj(st.ups)[k];
    if (!u || u.cost == null || busy) { return; }
    var lack = num(u.cost) - (u.cur === "mut" ? num(st.muts) : num(st.coins));
    if (lack > 0) {
      haptic("note", "warning");
      if (u.cur === "mut") { toast(T.poorMut); }
      else { toast(farmReady() ? T.poorFarm : T.farmIn + span(st.farm.at - now())); }
      return;
    }
    haptic("impact", "medium");
    act({ act: "up", what: k, from: num(u.lvl) }, function (err, s) {
      if (err) { return false; }
      haptic("note", "success");
      if (k === "contag" || k === "lethal") { mutate(); }
      var row = ui.panes.ups.querySelector('[data-up="' + k + '"]');
      if (row) {
        var on = row.querySelectorAll(".tl-tick.is-on");
        anim(on[on.length - 1], [{ transform: "scaleY(.2)" }, { transform: "scaleY(1.9)" }, { transform: "scaleY(1)" }], { duration: 420, easing: "ease-out" });
        anim(row.querySelector(".tl-up-n"), [{ transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 380, easing: "cubic-bezier(.2,.8,.3,1)" });
      }
      toast(T.ups[k].t + ": " + T.upDone + num(obj(s.ups)[k].lvl));
      return true;
    });
  }

  function chainSvg(on) {
    var g = gene.stain;
    var s = svgEl("svg", { viewBox: "0 0 300 60", "aria-hidden": "true", focusable: "false" }, "tl-chain");
    [["tube", 100, true], ["reply", 200, on]].forEach(function (x) {
      var cls = x[2] ? " is-on" : "";
      add(s, "path", { d: "M" + (x[1] - 17) + " 40h34" }, "tl-chain-l" + cls);
      var gi = add(s, "g", { transform: "translate(" + (x[1] - 11) + " 11) scale(.92)" }, "tl-chain-i" + cls);
      ICONS[x[0]].forEach(function (d) { add(gi, "path", { d: d }); });
    });
    [[50, true, .1], [150, true, .4], [250, on, .62]].forEach(function (x, i) {
      add(s, "circle", { cx: x[0], cy: 30, r: 26, fill: x[1] ? mix(g.base, BENCH, x[2]) : "#0f4452", stroke: x[1] ? g.light : "#4d8794", "stroke-width": 2 });
      var gr = add(s, "g", { transform: "translate(" + (x[0] - 15) + " 15) scale(1.25)", fill: "none", stroke: x[1] ? "#ffffff" : "#a3c3c6", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round" });
      ICONS[i === 0 ? "germ" : "person"].forEach(function (d) { add(gr, "path", { d: d }); });
    });
    return s;
  }
  function carrierBox(c) {
    var on = !!c.on;
    var b = el("section", "tl-carrier");
    b.appendChild(el("h2", "tl-h", on ? T.carOn : T.carOff));
    var ch = b.appendChild(el("div", "tl-chainbox"));
    ch.appendChild(chainSvg(on));
    var ls = ch.appendChild(el("div", "tl-chain-t"));
    T.chain.forEach(function (x) { ls.appendChild(el("span", "", x)); });
    if (on) {
      var p = b.appendChild(el("p", "tl-car-s", T.carOnS));
      p.appendChild(el("b", "", num(c.chance) + "%"));
      p.appendChild(document.createTextNode(". " + T.carHalf + (num(c.next) > num(c.chance) ? " " + T.carNext + num(c.next) + "%." : "")));
      return b;
    }
    var n = Math.max(1, num(c.from) - lvl("contag"));
    b.appendChild(el("p", "tl-car-s", T.carOffS + " " + (n === 1 ? T.carLeft[0] : T.carLeft[1]) + n + " " + plural(n, T.carLvl) + "."));
    return b;
  }
  function renderSick() {
    var c = obj(st.carrier);
    var list = arr(st.victims);
    if (!fresh("sick", [c, lvl("contag"), list, allVictims])) { return; }
    redraw(ui.panes.sick, function (box) {
      var v = el("section", "tl-vic");
      if (!list.length) {
        v.appendChild(el("h2", "tl-h", T.vicNone));
        v.appendChild(wordLine("tl-how", T.vicNoneS));
        box.appendChild(v);
        box.appendChild(carrierBox(c));
        return;
      }
      box.appendChild(carrierBox(c));
      v.appendChild(el("h2", "tl-h", T.vicT));
      var ul = v.appendChild(el("ul", "tl-list"));
      var n = allVictims || list.length <= SHOWN + 2 ? list.length : SHOWN;
      for (var i = 0; i < n; i++) { ul.appendChild(vicRow(obj(list[i]))); }
      if (n < list.length) {
        var m = v.appendChild(btn("tl-more", T.vicMore + (list.length - n)));
        m.addEventListener("click", function () {
          allVictims = true;
          haptic("select");
          renderSick();
          var row = ui.panes.sick.querySelectorAll(".tl-row")[SHOWN];
          if (row) {
            row.tabIndex = -1;
            call(function () { row.focus({ preventScroll: true }); });
          }
        });
      }
      box.appendChild(v);
    });
  }
  function vicRow(v) {
    var s = v.status === "ill" ? "ill" : v.status === "died" ? "died" : "well";
    var li = el("li", "tl-row is-" + s);
    li.appendChild(el("span", "tl-disc is-s")).appendChild(icon(s === "ill" ? "germ" : s === "died" ? "skull" : "check"));
    var tx = li.appendChild(el("div", "tl-row-tx"));
    tx.appendChild(el("span", "tl-row-t", str(v.name)));
    tx.appendChild(el("span", "tl-s", v.from ? T.vicFrom + str(v.from) + (num(v.hop) > 1 ? T.vicHop + num(v.hop) : "") : T.vicTube));
    var r = li.appendChild(el("div", "tl-row-r"));
    r.appendChild(el("span", "tl-st", s === "ill" ? T.ill : s === "died" ? T.died : T.well2));
    if (s === "ill" && v.until) {
      timer(r.appendChild(el("span", "tl-s")), v.until, function (x) { return T.left + span(x); });
    } else if (s === "died") {
      var m = r.appendChild(el("span", "tl-plus", "+1"));
      m.appendChild(icon("dna", "tl-dna"));
    }
    return li;
  }

  function renderTop() {
    var list = arr(st.top);
    if (!fresh("top", [list, st.place, st.virus, obj(st.stats).hits])) { return; }
    redraw(ui.panes.top, function (box) {
      if (!list.length) {
        box.appendChild(el("h2", "tl-h", T.topNone));
        box.appendChild(el("p", "tl-car-s", T.topNoneS));
        return;
      }
      box.appendChild(el("h2", "tl-h", T.topT));
      var ol = box.appendChild(el("ol", "tl-list tl-topl"));
      var max = Math.max(1, num(obj(list[0]).kills));
      var mine = false;
      list.forEach(function (r) {
        if (r.me) { mine = true; }
        ol.appendChild(topRow(r, max));
      });
      if (mine) { return; }
      if (!st.place) {
        box.appendChild(el("p", "tl-s tl-topout", T.topOut));
        return;
      }
      var gap = ol.appendChild(el("li", "tl-gap"));
      gap.setAttribute("aria-hidden", "true");
      for (var i = 0; i < 3; i++) { gap.appendChild(el("i")); }
      ol.appendChild(topRow({ n: st.place.n, name: obj(st.me).name, virus: st.virus, kills: st.place.kills, hits: obj(st.stats).hits, me: true }, max));
    });
  }
  function topRow(r, max) {
    var li = el("li", "tl-row tl-tr" + (r.me ? " is-me" : "") + (num(r.n) <= 3 ? " is-p" + num(r.n) : ""));
    var bar = li.appendChild(el("span", "tl-tr-bar"));
    setVar(bar, "transform", "scaleX(" + (Math.round(clamp(num(r.kills) / max, .02, 1) * 1000) / 1000) + ")");
    li.appendChild(el("span", "tl-tr-n", group(r.n)));
    var tx = li.appendChild(el("div", "tl-row-tx"));
    tx.appendChild(el("span", "tl-row-t", str(r.virus)));
    tx.appendChild(el("span", "tl-s", (r.me ? T.you + ", " : "") + str(r.name)));
    var k = li.appendChild(el("div", "tl-row-r"));
    k.appendChild(el("span", "tl-tr-k", short(r.kills)));
    k.appendChild(el("span", "tl-s", plural(num(r.kills), T.killForms)));
    return li;
  }

  function renderOff() {
    var can = !st.back || st.back <= now();
    if (!fresh("off", [st.back, can])) { return; }
    redraw(ui.off, function (box) {
      box.appendChild(el("h1", "tl-off-t", T.offT));
      box.appendChild(el("p", "tl-off-s", T.offS));
      if (!can) {
        var p = box.appendChild(el("p", "tl-off-w", T.offIn));
        timer(p.appendChild(el("b", "tl-off-c")), st.back, clock);
        return;
      }
      var b = box.appendChild(btn("tl-btn is-bone", T.offBtn));
      b.setAttribute("data-k", "join");
      b.addEventListener("click", function () {
        haptic("impact", "medium");
        act({ act: "join" }, function (err) {
          if (err) { return false; }
          haptic("note", "success");
          toast(T.joined);
          return true;
        });
      });
    });
  }

  function onFarm() {
    if (!st || busy) { return; }
    if (!farmReady()) {
      haptic("note", "warning");
      toast(T.farmIn + span(st.farm.at - now()));
      return;
    }
    haptic("impact", "medium");
    act({ act: "farm" }, function (err, s, raw) {
      if (err) { return false; }
      var got = num(raw.got);
      haptic("note", "success");
      if (got > 0) {
        var f = ui.coinBox.appendChild(el("span", "tl-got", "+" + group(got)));
        f.setAttribute("aria-hidden", "true");
        anim(f, [{ transform: "translateY(-6px) scale(.7)", opacity: 0 }, { transform: "translateY(4px) scale(1.12)", opacity: 1, offset: .2 }, { transform: "translateY(8px) scale(1)", opacity: 1, offset: .72 }, { transform: "translateY(24px) scale(.96)", opacity: 0 }], { duration: 1900, easing: "ease-out", fill: "both" });
        later(function () { drop(f); }, 1900);
        anim(ui.coins, [{ transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
        toast("+" + group(got) + " " + plural(got, T.coinForms) + ". " + T.farmGot);
      }
      return true;
    });
  }

  function poke() {
    if (!st || Date.now() - lastPoke < 240) { return; }
    lastPoke = Date.now();
    haptic("impact", "soft");
    if (st.off) {
      anim(ui.virus, [{ transform: "translateX(0)" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(0)" }], { duration: 200 });
      return;
    }
    anim(ui.virus, [{ transform: "scale(1)" }, { transform: "scale(1.09,.86)" }, { transform: "scale(.94,1.1)" }, { transform: "scale(1.03,.98)" }, { transform: "scale(1)" }], { duration: 520, easing: "ease-out" });
  }
  function mutate() {
    anim(ui.virus, [{ transform: "scale(.62) rotate(-14deg)" }, { transform: "scale(1.24) rotate(7deg)", offset: .45 }, { transform: "scale(.95) rotate(-2deg)", offset: .72 }, { transform: "scale(1)" }], { duration: 720, easing: "cubic-bezier(.3,.7,.3,1)" });
    anim(ui.wave, [{ transform: "scale(.4)", opacity: .9 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 700, easing: "ease-out" });
  }

  function askName() {
    if (!st || busy) { return; }
    haptic("select");
    var form = el("form", "tl-form");
    form.noValidate = true;
    var lab = form.appendChild(el("label", "tl-sr", T.nameL));
    lab.htmlFor = "tl-name";
    var line = form.appendChild(el("div", "tl-field"));
    var inp = line.appendChild(el("input", "tl-input"));
    inp.id = "tl-name";
    inp.type = "text";
    inp.maxLength = NAME_MAX;
    inp.autocomplete = "off";
    inp.setAttribute("autocapitalize", "sentences");
    inp.setAttribute("enterkeyhint", "done");
    inp.setAttribute("aria-describedby", "tl-name-e");
    inp.value = st.named ? str(st.virus) : "";
    inp.placeholder = str(st.virus);
    var cnt = line.appendChild(el("span", "tl-count"));
    cnt.setAttribute("aria-hidden", "true");
    var er = form.appendChild(el("p", "tl-form-e"));
    er.id = "tl-name-e";
    er.setAttribute("role", "alert");
    var row = form.appendChild(el("div", "tl-dlg-b"));
    var no = row.appendChild(btn("tl-btn is-ghost", T.cancel));
    var ok = row.appendChild(btn("tl-btn is-bone", T.nameSave));
    ok.type = "submit";
    ok.setAttribute("data-k", "name");
    function clean() { return inp.value.replace(/\s+/g, " ").trim(); }
    function size() {
      var n = Array.from(clean()).length;
      cnt.textContent = n + "/" + NAME_MAX;
      return n;
    }
    function fail() {
      er.textContent = T.nameBad;
      inp.setAttribute("aria-invalid", "true");
      anim(line, [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }], { duration: 240 });
      call(function () { inp.focus(); });
    }
    size();
    inp.addEventListener("input", function () {
      size();
      er.textContent = "";
      inp.removeAttribute("aria-invalid");
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (busy) { return; }
      var n = size();
      var v = clean();
      if (n < 2 || n > NAME_MAX || /[<>@#\/\\]/.test(v)) {
        haptic("note", "error");
        fail();
        return;
      }
      if (v === str(st.virus) && st.named) { closeDialog(); return; }
      act({ act: "name", name: v }, function (err, s) {
        if (err === "name") { fail(); return true; }
        if (err) { return false; }
        haptic("note", "success");
        closeDialog();
        toast(T.nameOk + "«" + str(s.virus) + "»");
        anim(ui.tape, [{ opacity: .2 }, { opacity: 1 }], { duration: 360 });
        return true;
      });
    });
    no.addEventListener("click", closeDialog);
    dialog("name", T.nameT, T.nameS, form, inp, "dialog");
  }
  function askQuit() {
    if (!st || busy) { return; }
    haptic("select");
    var row = el("div", "tl-dlg-b");
    var yes = row.appendChild(btn("tl-btn is-danger", T.quitYes));
    var no = row.appendChild(btn("tl-btn is-bone", T.stay));
    yes.setAttribute("data-k", "quit");
    no.addEventListener("click", closeDialog);
    yes.addEventListener("click", function () {
      haptic("impact", "heavy");
      act({ act: "quit" }, function (err) {
        if (err) { closeDialog(); return false; }
        window.scrollTo(0, 0);
        return true;
      });
    });
    dialog("quit", T.quitT, T.quitS, row, no, "alertdialog");
  }
  function dialog(kind, title, text, bodyEl, focus, role) {
    closeDialog();
    hush();
    var back = el("div", "tl-dlg is-" + kind);
    var card = back.appendChild(el("div", "tl-dlg-c"));
    card.setAttribute("role", role);
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "tl-dlg-t");
    card.setAttribute("aria-describedby", "tl-dlg-s");
    card.appendChild(el("h2", "tl-dlg-t", title)).id = "tl-dlg-t";
    card.appendChild(el("p", "tl-dlg-s", text)).id = "tl-dlg-s";
    card.appendChild(bodyEl);
    var d = { el: back, prev: document.activeElement, key: null };
    d.key = function (e) {
      if (e.key === "Escape") { closeDialog(); return; }
      if (e.key !== "Tab") { return; }
      var f = card.querySelectorAll("button,input");
      var a = f[0];
      var z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    back.addEventListener("click", function (e) { if (e.target === back) { closeDialog(); } });
    document.addEventListener("keydown", d.key);
    root.appendChild(back);
    dlg = d;
    backSync();
    anim(card, [{ transform: "translateY(18px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 200, easing: "cubic-bezier(.2,.8,.3,1)" });
    call(function () { focus.focus({ preventScroll: true }); });
  }
  function closeDialog() {
    if (!dlg) { return; }
    var d = dlg;
    dlg = null;
    document.removeEventListener("keydown", d.key);
    drop(d.el);
    backSync();
    if (d.prev && d.prev.focus && document.body.contains(d.prev)) { call(function () { d.prev.focus({ preventScroll: true }); }); }
  }

  function toast(text) {
    if (!ui || !ui.toast) { return; }
    ui.toast.textContent = text;
    ui.toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = later(hush, 1800 + text.length * 34);
  }
  function hush() {
    if (ui && ui.toast) { ui.toast.classList.remove("is-on"); }
  }
  function net(on) {
    if (ui && ui.net) { ui.net.classList.toggle("is-on", !!on); }
  }

  function tick() {
    if (!ui || !st || stopped || document.visibilityState === "hidden") { return; }
    for (var i = 0; i < timers.length; i++) { paintTimer(timers[i]); }
    if (st.off) {
      renderOff();
    } else {
      paintFarm();
      renderRack();
      for (var k = 0; k < ui.tubes.length; k++) {
        if (ui.tubes[k].at) { setLevel(ui.tubes[k], tubePart(ui.tubes[k])); }
      }
    }
    if (due && now() >= due + .8 && !busy) {
      due = 0;
      poll();
    }
  }

  function shell(kind) {
    closeDialog();
    clear(root);
    timers = [];
    ui = null;
    root.className = "tl is-" + kind;
    root.setAttribute("data-tab", "off");
    var g = genome(kind === "auth" ? 12 : kind === "net" ? 9 : 5);
    var ice = kind === "none" || kind === "net";
    var col = root.appendChild(el("div", "tl-col"));
    var sc = col.appendChild(el("section", "tl-scene"));
    var stage = sc.appendChild(el("div", "tl-stage"));
    stage.appendChild(el("div", "tl-dishbox")).appendChild(dishSvg(g, 1, 0, 0, ice));
    if (kind !== "load") { virusLayers(stage.appendChild(el("span", "tl-virus")))(virusParts(g, 3, 1, ice)); }
    stage.appendChild(el("div", "tl-glassbox")).appendChild(glassSvg());
    setVar(root, "--agar", agar(1, ice)[1]);
    return col;
  }
  function skeleton() {
    var col = shell("load");
    col.firstChild.appendChild(el("span", "tl-sk-tape"));
    col.appendChild(el("p", "tl-sr", T.loading));
  }
  function notice(kind, title, text, label, fn) {
    var col = shell(kind);
    root.setAttribute("aria-busy", "false");
    var box = col.appendChild(el("div", "tl-off"));
    box.setAttribute("role", "status");
    box.appendChild(el("h1", "tl-off-t", title));
    box.appendChild(el("p", "tl-off-s", text));
    if (label) {
      var b = box.appendChild(btn("tl-btn is-bone", label));
      b.addEventListener("click", function () { fn(b); });
    }
  }
  function screen(kind) {
    stopped = true;
    window.clearTimeout(pollTimer);
    window.clearInterval(tickTimer);
    notice(kind, kind === "auth" ? T.authT : kind === "none" ? T.noneT : T.outsideT, kind === "auth" ? T.authS : kind === "none" ? T.noneS : T.outsideS, inApp() ? T.close : "", function () {
      call(function () { tg.close(); });
    });
  }
  function netScreen() {
    if (root.classList.contains("is-net")) {
      var o = root.querySelector(".tl-btn");
      if (o) { o.removeAttribute("aria-busy"); }
      return;
    }
    notice("net", T.netT, T.netS, T.retry, function (b) {
      if (inflight) { return; }
      haptic("impact", "light");
      b.setAttribute("aria-busy", "true");
      poll();
    });
  }

  function paint() {
    document.documentElement.setAttribute("data-scheme", tg && tg.colorScheme === "light" ? "light" : "dark");
    if (!inApp() || !ver("6.1")) { return; }
    call(function () { tg.setBackgroundColor(BENCH); });
    if (ver("6.9")) { call(function () { tg.setHeaderColor(BENCH); }); }
    if (ver("7.10") && typeof tg.setBottomBarColor === "function") { call(function () { tg.setBottomBarColor(DEEP); }); }
  }
  function onBack() {
    if (dlg) { closeDialog(); return; }
    if (fromMenu) {
      stopped = true;
      window.location.replace("/tg-app?tgWebAppStartParam=games" + window.location.hash);
    }
  }
  function backSync() {
    if (!tg || !ver("6.1") || !tg.BackButton) { return; }
    var on = !!dlg || fromMenu;
    call(function () {
      if (on) { tg.BackButton.show(); }
      else { tg.BackButton.hide(); }
    });
  }

  document.documentElement.lang = "ru";
  call(function () { fromMenu = new URLSearchParams(window.location.search).get("from") === "games"; });
  if (mq) {
    var onCalm = function () { calm = !!mq.matches; };
    if (typeof mq.addEventListener === "function") { mq.addEventListener("change", onCalm); }
    else if (typeof mq.addListener === "function") { mq.addListener(onCalm); }
  }
  paint();
  if (tg) {
    if (inApp()) {
      call(function () { tg.ready(); });
      call(function () { tg.expand(); });
    }
    if (ver("6.1") && tg.BackButton) {
      call(function () { tg.BackButton.onClick(onBack); });
      backSync();
    }
    if (typeof tg.onEvent === "function") {
      call(function () { tg.onEvent("themeChanged", paint); });
      if (ver("8.0")) { call(function () { tg.onEvent("activated", wake); }); }
    }
  }
  if (!inTelegram() || typeof window.fetch !== "function") {
    screen("outside");
    return;
  }
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("resize", fitTape);
  if (document.fonts && document.fonts.addEventListener) { document.fonts.addEventListener("loadingdone", fitTape); }
  skeleton();
  tickTimer = window.setInterval(tick, 500);
  poll();
})();
