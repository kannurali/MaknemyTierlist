(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var root = document.getElementById("tm");
  if (!root) { return; }

  var API = "api/cm_mafia.php";
  var NS = "http://www.w3.org/2000/svg";
  var POLL = 2000;
  var SPAN = { lobby: 900000, night: 45000, day: 120000, vote: 45000 };
  var SEEN_KEY = "tm-role-";
  var PHOTO_GAP = 40000;
  var PAL = { dark: "#070d1d", light: "#edf1f8", night: "#040915" };
  var AVA = ["#2f6fe4", "#1f9e95", "#c27a22", "#3b8fd0", "#2c9663", "#57708f", "#2a52be", "#11867a"];
  var LOOKS = ["lobby", "night", "day", "vote", "town", "mafia", "maniac", "none"];
  var TOWN = [[0, 30, 22], [28, 24, 36], [50, 34, 18], [82, 20, 46], [100, 32, 30], [130, 24, 53], [152, 40, 24], [190, 22, 40], [210, 34, 28], [242, 18, 48], [258, 36, 20], [292, 26, 38], [316, 44, 26]];

  var ICONS = {
    civ: ["M3.8 11.4 12 4.6l8.2 6.8", "M6 9.8v9.6h12V9.8", "M10 19.4v-5h4v5"],
    mafia: ["M2.6 15.8c2.7 2 16.1 2 18.8 0", "M6.2 15.3 7.8 8.4c.35-1.5 1.9-2.2 3.2-1.5l1 .55 1-.55c1.3-.7 2.85 0 3.2 1.5l1.6 6.9", "M6.8 12.9c3.4 1.1 7 1.1 10.4 0"],
    don: ["M5 18.6h14", "M5.2 15.8 4 7.6l4.4 3.6L12 5.2l3.6 6 4.4-3.6-1.2 8.2z"],
    doctor: ["M9.4 4.4h5.2v5h5v5.2h-5v5H9.4v-5h-5V9.4h5z"],
    cop: ["M12 3.4 18.8 6v5.2c0 4.3-2.8 7.7-6.8 9.4-4-1.7-6.8-5.1-6.8-9.4V6z", "M12 8.6l1.05 2.15 2.37.34-1.71 1.67.4 2.36L12 14l-2.11 1.12.4-2.36-1.71-1.67 2.37-.34z"],
    maniac: ["M9.5 14.5 20 4c.5 3.6-.8 6.8-3.9 9l-3.6 2.5", "M7.6 12.6l3.8 3.8", "M9.5 14.5 4.2 19.8"],
    lover: ["M12 19.8s-7.6-4.5-7.6-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.6 2.6c0 5.7-7.6 10.2-7.6 10.2z"],
    moon: ["M19.6 14.4A7.9 7.9 0 0 1 9.6 4.4a7.9 7.9 0 1 0 10 10z"],
    sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M12 2.6v2.2", "M12 19.2v2.2", "M2.6 12h2.2", "M19.2 12h2.2", "M5.4 5.4 7 7", "M17 17l1.6 1.6", "M5.4 18.6 7 17", "M17 7l1.6-1.6"],
    hand: ["M8.6 12.2V5.6a1.4 1.4 0 0 1 2.8 0v5.6", "M11.4 10.6V4.4a1.4 1.4 0 0 1 2.8 0v6.2", "M14.2 10.8V6.2a1.4 1.4 0 0 1 2.8 0v7.6c0 4-2.7 6.6-6.2 6.6-2.4 0-4-1.2-5.2-3.3l-1.9-3.3a1.4 1.4 0 0 1 2.4-1.5l1.5 2.2"],
    door: ["M13.5 4.5h-7v15h7", "M10.5 12h9", "M16.6 8.8 19.8 12l-3.2 3.2"],
    close: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"],
    check: ["M5 12.6l4.4 4.4L19 7.4"],
    chat: ["M4.5 5.5h15A1.5 1.5 0 0 1 21 7v8.6a1.5 1.5 0 0 1-1.5 1.5h-8.2L7 20.4v-3.3H4.5A1.5 1.5 0 0 1 3 15.6V7a1.5 1.5 0 0 1 1.5-1.5z"],
    card: ["M7.5 3.8h9a1.7 1.7 0 0 1 1.7 1.7v13a1.7 1.7 0 0 1-1.7 1.7h-9a1.7 1.7 0 0 1-1.7-1.7v-13a1.7 1.7 0 0 1 1.7-1.7z", "M12 9.2l2.6 2.8-2.6 2.8-2.6-2.8z"],
    eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    users: ["M9 11.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z", "M2.8 19.4c.6-3.3 3.1-5.4 6.2-5.4s5.6 2.1 6.2 5.4", "M15.6 4.8a3.3 3.3 0 0 1 0 6.4", "M17.6 14.3c2 .7 3.3 2.5 3.7 5.1"],
    wifi: ["M3 9.5a13 13 0 0 1 18 0", "M6.5 13a8 8 0 0 1 11 0", "M10 16.5a3 3 0 0 1 4 0", "M4 4l16 16"],
    cup: ["M7.5 4h9v4.5a4.5 4.5 0 0 1-9 0V4z", "M7.5 6H5v1a3 3 0 0 0 3 3", "M16.5 6H19v1a3 3 0 0 1-3 3", "M12 13v5", "M8.5 20h7"],
    ask: ["M9.3 9.2a2.8 2.8 0 1 1 4 2.6c-.8.4-1.3 1.1-1.3 2v.8", "M12 17.6v.1"],
    lock: ["M7.6 10.6V8a4.4 4.4 0 0 1 8.8 0v2.6", "M6 10.6h12v9.4H6z", "M12 14.4v2"],
    send: ["M20.6 3.4 3.6 10.3l7 2.9 2.9 7z", "M20.6 3.4l-10 9.8"],
    down: ["M12 5v13.4", "M6.6 13 12 18.4l5.4-5.4"]
  };

  var ROLES = {
    civ: { name: "Мирный", team: "town", say: "Днём ищите мафию и\u00a0голосуйте. Ночью спите." },
    mafia: { name: "Мафия", team: "mafia", say: "Ночью вместе с\u00a0напарниками выбираете, кого убить." },
    don: { name: "Дон", team: "mafia", say: "Глава мафии: выбираете жертву и\u00a0ищете Комиссара." },
    doctor: { name: "Доктор", team: "town", say: "Ночью лечите одного\u00a0— его не\u00a0убьют. Себя можно один раз за\u00a0игру." },
    cop: { name: "Комиссар", team: "town", say: "Ночью проверяете одного: мафия он или нет." },
    maniac: { name: "Маньяк", team: "maniac", say: "Ночью убиваете одного. Останьтесь в\u00a0последней паре\u00a0— и\u00a0победа ваша." },
    lover: { name: "Любовница", team: "town", say: "Ночью навещаете одного: его ход не\u00a0сработает, а\u00a0днём он не\u00a0голосует." }
  };
  var TEAMS = { town: "Мирные", mafia: "Мафия", maniac: "Сам за\u00a0себя" };
  var VERB = { kill: "Убить", check: "Проверить", heal: "Вылечить", visit: "Навестить", vote: "Голосовать" };
  var SEEN_TAG = {
    mafia: { tag: "мафия", line: "мафия", tone: "mafia" },
    town: { tag: "не\u00a0мафия", line: "не\u00a0мафия", tone: "town" },
    cop: { tag: "комиссар", line: "Комиссар", tone: "maniac" },
    not_cop: { tag: "не\u00a0комиссар", line: "не\u00a0Комиссар", tone: "mute" }
  };

  var HEART = "M12 19.8s-7.6-4.5-7.6-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.6 2.6c0 5.7-7.6 10.2-7.6 10.2z";
  var SPARK = "M0-7 1.3-1.3 7 0 1.3 1.3 0 7-1.3 1.3-7 0-1.3-1.3z";
  var ART = {
    mafia: [
      ["circle", [100, 66, 58], "k1 o30"],
      ["circle", [100, 66, 45], "k1 o55"],
      ["path", "M141 74c-5-7 4-12-1-19s4-12-1-19", "ln s3 o40"],
      ["path", "M24 150c4-30 31-47 60-51h32c29 4 56 21 60 51z", "k0"],
      ["path", "M84 99 100 128 78 150H56c5-24 14-42 28-51z", "k5"],
      ["path", "M116 99 100 128 122 150h22c-5-24-14-42-28-51z", "k5"],
      ["path", "M88 99h24l-12 24z", "k4"],
      ["path", "M97.4 102h5.2l2.4 19-5 7-5-7z", "k2"],
      ["rect", [90, 82, 20, 20], "k0"],
      ["ellipse", [100, 72, 19, 22], "k0"],
      ["g", "", "eyes", [["circle", [93.5, 69, 1.8], "k2"], ["circle", [106.5, 69, 1.8], "k2"]]],
      ["ellipse", [100, 57.5, 45, 8.5], "k0"],
      ["path", "M71 57c0-19 8-31 21-30l8 5 8-5c13-1 21 11 21 30z", "k0"],
      ["path", "M71.4 50h57.2l.4 7H71z", "k2"],
      ["path", "M55 57.5a45 8.5 0 0 0 90 0z", "k0"],
      ["path", "M58 55.5c22-4 62-4 84 0", "ln s3 o30"],
      ["rect", [111, 80.5, 27, 5, 2.2], "k3"],
      ["rect", [114, 80.5, 3, 5], "k2"],
      ["circle", [138.5, 83, 2.8], "k6 ember"],
      ["g", "", "fx fx-smoke", [["circle", [140, 76, 9], "k3 o35"], ["circle", [140, 76, 5], "k3 o50"]]],
      ["g", "", "fx fx-smoke is-2", [["circle", [137, 70, 7], "k3 o35"], ["circle", [137, 70, 4], "k3 o50"]]],
      ["g", "", "fx fx-smoke is-3", [["circle", [143, 66, 8], "k3 o30"], ["circle", [143, 66, 4], "k3 o45"]]]
    ],
    don: [
      ["circle", [100, 66, 58], "k1 o30"],
      ["circle", [100, 66, 46], "k1 o55"],
      ["circle", [100, 66, 58], "ln s2 o35"],
      ["ellipse", [100, 54, 54, 10.5], "k0"],
      ["path", "M66 54c0-23 10-37 25-36l9 6 9-6c15-1 25 13 25 36z", "k0"],
      ["path", "M66.5 45h67l.5 9H66z", "k2"],
      ["path", "M46 54a54 10.5 0 0 0 108 0z", "k0"],
      ["path", "M50 52c26-5 74-5 100 0", "ln s3 o30"],
      ["circle", [100, 113, 21], "ln s2 w7"],
      ["path", "M84 101a21 21 0 0 1 10-9", "ln s4 o60"],
      ["ellipse", [100, 90, 19, 11.5], "k2"],
      ["ellipse", [100, 90, 13.5, 7.5], "k6"],
      ["path", "M93.5 93.5l1-5 3 2.6 2.5-4.4 2.5 4.4 3-2.6 1 5z", "k3"],
      ["g", "translate(54 100)", "", [["g", "", "spark", [["path", SPARK, "k3"]]]]],
      ["g", "translate(148 86) scale(.8)", "", [["g", "", "spark is-2", [["path", SPARK, "k3"]]]]],
      ["g", "translate(150 124) scale(.6)", "", [["g", "", "spark is-3", [["path", SPARK, "k3"]]]]]
    ],
    doctor: [
      ["circle", [100, 62, 56], "k1 o30"],
      ["circle", [100, 62, 43], "k1 o50"],
      ["path", "M-20 120H50l6-9 7 18 9-40 10 46 7-15h131", "ln s3 w3 o70"],
      ["path", "M-20 120H50l6-9 7 18 9-40 10 46 7-15h131", "ln s4 w5 fx fx-ecg"],
      ["g", "", "cross", [
        ["rect", [89, 27, 28, 76, 6], "k0 o35"],
        ["rect", [65, 51, 76, 28, 6], "k0 o35"],
        ["rect", [86, 24, 28, 76, 6], "k4"],
        ["rect", [62, 48, 76, 28, 6], "k4"],
        ["path", "M92 30h10", "ln s3 o60"]
      ]],
      ["g", "translate(150 36) scale(.55)", "", [["g", "", "spark", [["path", SPARK, "k4 o70"]]]]],
      ["g", "translate(46 44) scale(.45)", "", [["g", "", "spark is-2", [["path", SPARK, "k4 o60"]]]]]
    ],
    cop: [
      ["path", "M-8-4h24l100 158H78z", "k4 o08"],
      ["path", "M208-4h-24L84 154h38z", "k4 o08"],
      ["circle", [100, 64, 52], "k1 o40"],
      ["path", "M103 21l36 13c0 40-13 66-36 80-23-14-36-40-36-80z", "k0 o35"],
      ["path", "M100 18l36 13c0 40-13 66-36 80-23-14-36-40-36-80z", "k3"],
      ["path", "M100 27l28 10c0 33-10 54-28 66-18-12-28-33-28-66z", "k5"],
      ["path", "M100 45 104.1 56.3 116.2 56.7 106.7 64.2 110 75.8 100 69 90 75.8 93.3 64.2 83.8 56.7 95.9 56.3z", "k2 star"],
      ["g", "rotate(45 151 119)", "", [["rect", [151, 114.5, 32, 9, 4.5], "k0"], ["rect", [151, 114.5, 7, 9, 2], "k2"]]],
      ["circle", [138, 106, 19], "k4 o20"],
      ["circle", [138, 106, 19], "ln s4 w5"],
      ["path", "M126 99a14 14 0 0 1 9-7", "ln s4 o80"]
    ],
    maniac: [
      ["circle", [100, 66, 58], "k1 o30"],
      ["circle", [100, 66, 45], "k1 o50"],
      ["path", "M74 117 150 26c5-4 10 0 6 6L86 128z", "k6"],
      ["path", "M150 26c5-4 10 0 6 6", "ln s4 o70"],
      ["g", "rotate(-48 70 128)", "", [["rect", [46, 123, 30, 10, 4], "k0"], ["rect", [74, 119, 5, 18, 2], "k5"]]],
      ["path", "M67 64H44M133 64h23", "ln s0 w3"],
      ["ellipse", [100, 70, 33, 42], "k4"],
      ["path", "M100 28a33 42 0 0 1 0 84z", "k3 o35"],
      ["path", "M79 56l15 5-2 9-13-2z", "k0"],
      ["path", "M121 56l-15 5 2 9 13-2z", "k0"],
      ["path", "M86 38l7 6-7 3zM114 38l-7 6 7 3z", "k2"],
      ["path", "M100 66v13", "ln s0 o40"],
      ["circle", [92, 91, 1.9], "k0"], ["circle", [100, 94, 1.9], "k0"], ["circle", [108, 91, 1.9], "k0"],
      ["circle", [96, 100, 1.9], "k0"], ["circle", [104, 100, 1.9], "k0"],
      ["circle", [79, 82, 1.9], "k0"], ["circle", [121, 82, 1.9], "k0"],
      ["circle", [83, 90, 1.9], "k0"], ["circle", [117, 90, 1.9], "k0"]
    ],
    lover: [
      ["circle", [100, 66, 58], "k1 o30"],
      ["circle", [100, 66, 45], "k1 o45"],
      ["g", "translate(140 22) scale(1.1)", "", [["path", HEART, "k3 o70"]]],
      ["g", "translate(150 96) scale(.8)", "", [["path", HEART, "k3 o55"]]],
      ["g", "translate(30 30) scale(.9)", "", [["path", HEART, "k3 o50"]]],
      ["g", "", "lips", [
        ["path", "M56 70c13-15 27-20 38-12 3 2 5 3 6 3s3-1 6-3c11-8 25-3 38 12-14 3-29 5-44 5s-30-2-44-5z", "k2"],
        ["path", "M56 70c14 3 29 5 44 5s30-2 44-5c-10 20-26 30-44 30S66 90 56 70z", "k5"],
        ["path", "M56 70c14 4 29 6 44 6s30-2 44-6", "ln s0 o55"],
        ["ellipse", [114, 86, 10, 3.6], "k4 o45"],
        ["path", "M72 63c6-4 13-5 18-3", "ln s4 o40"]
      ]],
      ["path", "M46 128c14 7 30 12 50 16", "ln s6 w3"],
      ["path", "M66 134c2-9 10-13 18-11-3 8-10 12-18 11z", "k6"],
      ["circle", [40, 121, 13], "k2"],
      ["path", "M34 119c0-5 5-8 9-6s5 7 1 9-6-1-5-3", "ln s0 o45"],
      ["path", "M29 116c2-7 9-11 16-9", "ln s4 o35"]
    ],
    civ: [
      ["circle", [22, 20, 1.3], "k4 o60"], ["circle", [44, 38, 1], "k4 o50"], ["circle", [176, 18, 1.4], "k4 o60"],
      ["circle", [190, 46, 1], "k4 o50"], ["circle", [138, 12, 1.1], "k4 o50"],
      ["circle", [84, 98, 42], "k2 o15 glow"],
      ["rect", [-20, 128, 240, 22], "k0"],
      ["rect", [120, 40, 11, 26], "k5"],
      ["path", "M126 37c-4-5 3-9-1-14", "ln s3 o35"],
      ["rect", [58, 74, 80, 56], "k5"],
      ["path", "M50 78 98 38l48 40z", "k0"],
      ["rect", [70, 86, 26, 24, 2], "k2 win"],
      ["path", "M83 86v24M70 98h26", "ln s5 w3"],
      ["rect", [106, 96, 18, 34, 2], "k0"],
      ["circle", [120, 114, 1.6], "k2"],
      ["circle", [162, 58, 22], "k2 o15 glow"],
      ["rect", [160, 62, 4, 68], "k0"],
      ["path", "M154 62h16l-3-10h-10z", "k0"],
      ["rect", [158, 54, 8, 7], "k2 lamp"],
      ["path", "M152 52h20l-10-7z", "k0"]
    ]
  };
  var DECK = ["civ", "doctor", "cop", "lover", "maniac", "don", "mafia", "civ"];
  var FX = {
    mafia: ["flash"],
    don: ["sheen"],
    doctor: ["ring", "ring is-2"],
    cop: ["beam"],
    maniac: ["cut", "cut is-2", "cut is-3"],
    lover: [],
    civ: ["dawn"]
  };
  var BUZZ = {
    mafia: [["impact", "heavy", 0], ["impact", "heavy", 150]],
    don: [["impact", "heavy", 0], ["note", "success", 280]],
    doctor: [["impact", "medium", 0], ["impact", "light", 180], ["impact", "medium", 520], ["impact", "light", 700]],
    cop: [["impact", "rigid", 0], ["impact", "light", 240]],
    maniac: [["impact", "heavy", 0], ["impact", "rigid", 90], ["impact", "rigid", 180]],
    lover: [["impact", "soft", 0], ["impact", "soft", 170]],
    civ: [["impact", "medium", 0], ["note", "success", 300]]
  };
  var FX_MS = 1500;

  var T = {
    title: "Мафия",
    room: "Комната ",
    lobbySub: ". Собираем игроков, пока город не\u00a0уснул",
    night: "Ночь ",
    day: "День ",
    vote: "Голосование",
    voteDay: "Голосование, день ",
    sub: { night: "Город засыпает. Просыпается мафия", day: "Город просыпается", vote: "Город решает, кого изгнать" },
    till: { lobby: "до закрытия", night: "до утра", day: "до голосования", vote: "до итогов" },
    win: { town: "Победа мирных", mafia: "Победа мафии", maniac: "Победа Маньяка", none: "Комната закрыта" },
    winSub: { town: "Мафия поймана. Город спасён", mafia: "Мафия захватила город", maniac: "В городе остался только Маньяк", none: "Игра так и\u00a0не\u00a0началась" },
    players: "Игроки",
    of: " из ",
    alive: "живы ",
    playerForms: ["игрок", "игрока", "игроков"],
    voteForms: ["голос", "голоса", "голосов"],
    anon: "Игрок",
    you: "вы",
    host: "создатель",
    free: "свободно",
    hostTitle: "Вы создаёте игру",
    needPre: "Нужно ещё ",
    needPost: ", чтобы начать.",
    canStart: "Можно начинать\u00a0— роли раздаст бот.",
    inTitle: "Вы в\u00a0игре",
    inSub: "Ждём, когда создатель начнёт. Роль придёт сюда.",
    outTitle: "Займите место",
    outSub: "Игра начнётся, когда создатель нажмёт «Начать игру».",
    fullTitle: "Мест нет",
    fullSub: "В комнате уже 16 игроков.",
    lobbyHint: "Обсуждение\u00a0— в\u00a0чате комнаты, кнопка внизу экрана. Здесь\u00a0же роли, ходы и\u00a0голоса.",
    join: "Войти в\u00a0игру",
    noSeats: "Мест нет",
    leaveRoom: "Выйти из\u00a0комнаты",
    start: "Начать игру",
    cancel: "Закрыть комнату",
    cancelAsk: "Закрыть комнату? Игра не\u00a0начнётся.",
    cancelYes: "Закрыть",
    ask: {
      kill: ["Выберите жертву", "Убит будет тот, за\u00a0кого больше голосов мафии. При ничьей решает Дон."],
      maniac: ["Кого убить этой ночью", "Доктор может спасти вашу жертву."],
      donCheck: ["Проверить\u00a0— Комиссар?", "Узнаете, Комиссар ли этот игрок."],
      check: ["Кого проверить", "Узнаете, мафия он или нет. Маньяк\u00a0— не\u00a0мафия."],
      heal: ["Кого вылечить", "Себя\u00a0— один раз за\u00a0игру. Одного и\u00a0того\u00a0же две ночи подряд нельзя."],
      visit: ["Кого навестить", "Его ночной ход не\u00a0сработает, а\u00a0днём он не\u00a0голосует. Того\u00a0же\u00a0— не\u00a0две ночи подряд."],
      vote: ["Кого изгнать?", "Выберите игрока или «Никого». Голоса открыты\u00a0— их видят все."]
    },
    segDonCheck: "Проверить\u00a0— Комиссар?",
    chosePre: "Вы выбрали: ",
    skipped: "Вы пропустили ход",
    votedPre: "Ваш голос: ",
    votedNobody: "Ваш голос: никого",
    canChange: "Можно передумать, пока остальные выбирают.",
    doneTitle: "Ход сделан",
    doneWait: "Ждём остальных\u00a0— утро наступит само.",
    teamTitle: "Напарники",
    teamWait: "ещё выбирает",
    teamSkip: "пропускает",
    sleepTitle: "Город спит…",
    sleepSub: "Ваша роль ночью не\u00a0ходит. Утром узнаете, кого не\u00a0стало.",
    calm: "Этой ночью никто не\u00a0погиб",
    victim: "Жертва ночи",
    chatTitle: "Обсуждение\u00a0— в\u00a0чате комнаты",
    chatLead: "Спорьте, кто врёт. Вы ведёте день\u00a0— можете сразу перейти к\u00a0голосованию.",
    chatWait: "Спорьте, кто врёт. Голосование начнётся по\u00a0таймеру.",
    next: "Дальше\u00a0— к\u00a0голосованию",
    nobody: "Никого",
    skip: "Пропустить",
    skipTurn: "Пропустить ход",
    voteNobody: "Голосовать: никого",
    choose: "Выберите игрока",
    change: "Изменить",
    keep: "Отмена",
    lover: "Этой ночью вас навестила Любовница\u00a0— сегодня вы не\u00a0голосуете.",
    loverTitle: "Без голоса",
    votesTitle: "Голоса",
    votesNone: "Пока никто не\u00a0проголосовал",
    gone: "Вы выбыли",
    goneSub: { night: "Вас убили ночью.", vote: "Город изгнал вас.", left: "Вы покинули игру." },
    goneTail: " Досмотрите игру\u00a0— роли откроются в\u00a0конце.",
    watchTitle: "Вы смотрите игру",
    watchSub: "Игра уже идёт. Сыграйте в\u00a0следующей комнате.",
    won: "Вы победили",
    lost: "Вы проиграли",
    yourRole: "Ваша роль\u00a0— ",
    closedSub: "Создатель закрыл комнату или она не\u00a0набралась вовремя. Новую создаёт команда «мафия» в\u00a0чате группы.",
    myRole: "Ваша роль",
    showCard: "Карта роли",
    checks: "Ваши проверки",
    roundShort: "ночь ",
    tapCard: "Нажмите, чтобы открыть",
    secret: "Не показывайте экран соседям",
    gotIt: "Понятно",
    mates: "Ваши напарники",
    log: "Ход игры",
    logMore: "Весь ход игры",
    logLess: "Свернуть",
    logStart: "Роли розданы, игра началась",
    logVoted: "Итог голосования: ",
    logNovote: "Голосование: никого не\u00a0изгнали",
    logLeft: "Покидает игру: ",
    logEnd: "Игра окончена",
    groupStart: "Начало",
    leave: "Покинуть игру",
    leaveAsk: "Покинуть игру? Вы выбываете, а\u00a0ваша роль откроется всем.",
    leaveYes: "Покинуть",
    close: "Закрыть",
    cancelBtn: "Отмена",
    outsideTitle: "Откройте комнату в\u00a0Telegram",
    outsideSub: "Кнопкой под сообщением бота в\u00a0чате группы.",
    authTitle: "Откройте комнату заново",
    authSub: "Ссылка устарела. Нажмите кнопку под сообщением бота ещё раз.",
    noneTitle: "Комнаты больше нет",
    noneSub: "Её закрыли, или игра давно закончилась. Новую комнату создаёт команда «мафия» в\u00a0чате группы.",
    loading: "Загружаем комнату",
    net: "Нет связи\u00a0— пробуем снова",
    err: {
      phase: "Фаза уже сменилась",
      host: "Это может только создатель комнаты",
      full: "Комната уже заполнена",
      few: "Нужно хотя\u00a0бы 4 игрока",
      target: "Этого игрока выбрать нельзя",
      player: "Вы не\u00a0в\u00a0этой игре",
      dead: "Вы выбыли\u00a0— ходить нельзя",
      over: "Игра уже закончилась",
      lead: "Это может только ведущий дня"
    },
    rate: "Слишком часто\u00a0— подождите пару секунд",
    fail: "Не получилось\u00a0— попробуйте ещё раз",
    outAria: { night: "жертва ночи", vote: "изгнание", left: "выход из\u00a0игры" },
    picked: "выбран",
    chosen: "ваш выбор",
    chat: {
      title: "Чат комнаты",
      btn: "Чат",
      all: "Общий",
      mafia: "Мафия",
      close: "Закрыть чат",
      send: "Отправить",
      ph: "Сообщение",
      phMafia: "Сообщение своим",
      me: "Вы: ",
      fresh: "Новые сообщения",
      secret: "Тайный чат: его видят только Мафия и\u00a0Дон",
      lobby: "Сбор игроков",
      empty: { all: "Здесь пока тихо. Напишите первым!", mafia: "Тайный чат пуст. Ночью договоритесь, кого убрать." },
      why: {
        guest: "Писать могут игроки комнаты",
        dead: "Выбывшие только читают",
        night: "Ночью город спит\u00a0— общий чат молчит",
        secret: "Тайный чат\u00a0— только ночью",
        none: "Сейчас писать нельзя"
      },
      gone: "Чат партии удалён\u00a0— после матча история не\u00a0хранится",
      sys: {
        start: "Роли розданы\u00a0— игра началась",
        night: "\u00a0· город засыпает, просыпается мафия",
        day: "\u00a0· город просыпается, обсуждаем",
        vote: "\u00a0· выбираем, кого изгнать",
        calm: "Этой ночью никто не\u00a0погиб",
        novote: "Город не\u00a0договорился\u00a0— никого не\u00a0изгнали",
        dead: ["Этой ночью погибает ", ""],
        voted: ["Город изгоняет ", ""],
        left: ["", " выходит из\u00a0игры"]
      },
      newForms: ["новое", "новых", "новых"],
      err: {
        over: "Игра уже закончилась",
        chan: "В\u00a0этот чат писать нельзя",
        player: "Писать могут игроки комнаты",
        dead: "Выбывшие только читают",
        phase: "Сейчас в\u00a0этот чат писать нельзя",
        empty: "Пустое сообщение: ссылки чат вырезает",
        rate: "Не так быстро\u00a0— не\u00a0больше 20 сообщений в\u00a0минуту"
      }
    }
  };

  var gameId = 0;
  var st = null;
  var offset = 0;
  var ui = null;
  var tiles = {};
  var photos = {};
  var photoAsked = {};
  var photoBusy = false;
  var photoAt = 0;
  var photoTimer = 0;
  var pick = null;
  var cur = 0;
  var busy = false;
  var inflight = false;
  var seq = 0;
  var actSeq = 0;
  var pollTimer = 0;
  var tickTimer = 0;
  var toastTimer = 0;
  var fails = 0;
  var stopped = false;
  var reveal = null;
  var logAll = false;
  var geo = null;
  var lastTime = "";
  var lastColor = "";
  var calm = false;
  var CHAT_MAX = 400;
  var NICK = ["#7ab0ff", "#4fd1c5", "#ffb86b", "#76c6ff", "#5ee0a0", "#a9bdd9", "#8cb4ff", "#45d3bf"];
  var chat = { list: [], has: {}, last: 0, open: false, tab: "all", seen: null, gone: false, busy: false, shown: "", shownId: 0, prev: null };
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
  function icon(name, cls) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tm-i" + (cls ? " " + cls : ""));
    var list = ICONS[name] || [];
    for (var i = 0; i < list.length; i++) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", list[i]);
      s.appendChild(p);
    }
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
  function raf(fn) {
    if (typeof window.requestAnimationFrame === "function") { return window.requestAnimationFrame(fn); }
    return window.setTimeout(fn, 16);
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

  function playerOf(id) {
    var list = st && Array.isArray(st.players) ? st.players : [];
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === id) { return list[i]; } }
    return null;
  }
  function nameOf(id) {
    var p = playerOf(id);
    if (!p) { return T.anon; }
    if (typeof p.name === "string" && p.name.trim() !== "") { return p.name.trim(); }
    if (typeof p.username === "string" && p.username !== "") { return "@" + p.username; }
    return T.anon;
  }
  function roleOf(r) {
    return typeof r === "string" && ROLES[r] ? ROLES[r] : null;
  }
  function teamOf(r) {
    var R = roleOf(r);
    return R ? R.team : "";
  }
  function isMe(id) {
    return !!(st && st.me && st.me.id === id);
  }
  function inGame() {
    return !!(st && (st.phase === "night" || st.phase === "day" || st.phase === "vote"));
  }
  function alivePlayers() {
    var out = [];
    var list = st.players || [];
    for (var i = 0; i < list.length; i++) { if (list[i].alive !== false) { out.push(list[i]); } }
    return out;
  }

  function baseScheme() {
    return tg && tg.colorScheme === "light" ? "light" : "dark";
  }
  function scheme() {
    var night = !!(st && st.phase === "night");
    var eff = night ? "dark" : baseScheme();
    var html = document.documentElement;
    html.setAttribute("data-scheme", eff);
    if (night) { html.setAttribute("data-night", "true"); }
    else { html.removeAttribute("data-night"); }
    if (!inApp()) { return; }
    var c = night ? PAL.night : PAL[eff];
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
    try { key = new URLSearchParams(window.location.search).get("tgWebAppStartParam") || ""; } catch (e) { key = ""; }
    if (!key && tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === "string") {
      key = tg.initDataUnsafe.start_param;
    }
    var m = /^mf([1-9][0-9]{0,9})$/.exec(key);
    return m ? parseInt(m[1], 10) : 0;
  }

  function post(body) {
    body.init = tg.initData;
    body.game = gameId;
    var talk = body.photos !== true;
    if (talk) { body.chat = chat.last; }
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

  function makeTown() {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 360 60");
    s.setAttribute("preserveAspectRatio", "xMidYMax meet");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tm-town");
    function rect(x, y, w, h, cls) {
      var r = document.createElementNS(NS, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", String(y));
      r.setAttribute("width", String(w));
      r.setAttribute("height", String(h));
      r.setAttribute("class", cls);
      s.appendChild(r);
      return r;
    }
    rect(141, 0, 1.6, 8, "tm-bld");
    rect(140, 6, 3.6, 2, "tm-bld");
    for (var i = 0; i < TOWN.length; i++) {
      var b = TOWN[i];
      var top = 60 - b[2];
      rect(b[0], top, b[1], b[2] + 1, "tm-bld");
      var row = 0;
      for (var y = top + 5; y + 4 <= 54; y += 7) {
        var col = 0;
        for (var x = b[0] + 4; x + 3 <= b[0] + b[1] - 3; x += 6) {
          var k = (i * 7 + row * 5 + col * 3 + ((i + row) % 2) * 4) % 9;
          var cls = "tm-w g" + k;
          if (i === 5 && row === 2 && col === 1) { cls = "tm-w is-eye"; }
          rect(x, y, 3, 4, cls);
          col++;
        }
        row++;
      }
    }
    return s;
  }

  function makeSky() {
    var sky = { root: el("header", "tm-sky"), layers: {} };
    var inner = el("div", "tm-sky-in");
    for (var i = 0; i < LOOKS.length; i++) {
      var l = el("span", "tm-sky-l is-" + LOOKS[i]);
      l.setAttribute("aria-hidden", "true");
      sky.layers[LOOKS[i]] = l;
      inner.appendChild(l);
    }
    var stars = el("span", "tm-stars");
    stars.setAttribute("aria-hidden", "true");
    inner.appendChild(stars);
    sky.arc = el("span", "tm-arc");
    sky.arc.setAttribute("aria-hidden", "true");
    inner.appendChild(sky.arc);
    sky.orb = el("span", "tm-orb");
    sky.orb.setAttribute("aria-hidden", "true");
    inner.appendChild(sky.orb);
    inner.appendChild(makeTown());
    sky.emb = el("span", "tm-emb");
    sky.emb.setAttribute("aria-hidden", "true");
    sky.emb.hidden = true;
    inner.appendChild(sky.emb);
    var cap = el("div", "tm-cap");
    sky.title = el("h1", "tm-phase");
    sky.sub = el("p", "tm-sub");
    cap.appendChild(sky.title);
    cap.appendChild(sky.sub);
    inner.appendChild(cap);
    sky.clock = el("div", "tm-clock");
    sky.clock.setAttribute("role", "timer");
    sky.time = el("span", "tm-time");
    sky.till = el("span", "tm-till");
    sky.clock.appendChild(sky.time);
    sky.clock.appendChild(sky.till);
    inner.appendChild(sky.clock);
    sky.inner = inner;
    sky.root.appendChild(inner);
    return sky;
  }

  function setLook(sky, look) {
    sky.root.setAttribute("data-look", look);
    for (var k in sky.layers) {
      if (Object.prototype.hasOwnProperty.call(sky.layers, k)) { sky.layers[k].classList.toggle("is-on", k === look); }
    }
  }

  function skeleton() {
    clear(root);
    root.className = "tm is-skel";
    var col = el("div", "tm-col");
    var sky = makeSky();
    setLook(sky, "lobby");
    sky.clock.hidden = true;
    sky.orb.hidden = true;
    col.appendChild(sky.root);
    var head = el("div", "tm-head");
    head.appendChild(el("span", "tm-sk tm-sk-head"));
    col.appendChild(head);
    var grid = el("ul", "tm-grid");
    grid.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 8; i++) {
      var li = el("li", "tm-p is-skel");
      var box = el("span", "tm-p-hit");
      box.appendChild(el("span", "tm-ava tm-sk"));
      box.appendChild(el("span", "tm-sk tm-sk-name"));
      li.appendChild(box);
      grid.appendChild(li);
    }
    col.appendChild(grid);
    root.appendChild(col);
    root.appendChild(el("p", "tm-sr", T.loading));
    ui = null;
  }

  function screen(kind) {
    closeChat(true);
    stopped = true;
    window.clearTimeout(pollTimer);
    window.clearInterval(tickTimer);
    tickTimer = 0;
    closeReveal();
    clear(root);
    root.className = "tm is-screen";
    root.setAttribute("aria-busy", "false");
    root.removeAttribute("data-phase");
    ui = null;
    var col = el("div", "tm-col");
    var sky = makeSky();
    setLook(sky, "none");
    sky.clock.hidden = true;
    sky.orb.hidden = true;
    sky.arc.hidden = true;
    sky.title.textContent = T.title;
    sky.sub.hidden = true;
    col.appendChild(sky.root);
    var box = el("section", "tm-screen");
    var title = kind === "auth" ? T.authTitle : kind === "none" ? T.noneTitle : T.outsideTitle;
    var sub = kind === "auth" ? T.authSub : kind === "none" ? T.noneSub : T.outsideSub;
    box.appendChild(el("h2", "tm-screen-t", title));
    box.appendChild(el("p", "tm-screen-s", sub));
    if (inTelegram()) {
      var b = btn("tm-btn tm-btn-main", T.close);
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
    root.className = "tm";
    ui = {};
    var col = el("div", "tm-col");
    ui.sky = makeSky();
    col.appendChild(ui.sky.root);
    ui.me = el("section", "tm-me");
    col.appendChild(ui.me);
    ui.panel = el("section", "tm-panel");
    ui.panel.setAttribute("aria-live", "polite");
    col.appendChild(ui.panel);
    ui.head = el("div", "tm-head");
    ui.headT = el("h2", "tm-head-t", T.players);
    ui.headN = el("span", "tm-head-n");
    ui.head.appendChild(ui.headT);
    ui.head.appendChild(ui.headN);
    col.appendChild(ui.head);
    ui.grid = el("ul", "tm-grid");
    col.appendChild(ui.grid);
    ui.votes = el("section", "tm-votes");
    col.appendChild(ui.votes);
    makeDock(col);
    ui.log = el("section", "tm-log");
    col.appendChild(ui.log);
    ui.quit = btn("tm-quit");
    ui.quit.addEventListener("click", function () {
      var k = ui.quit.getAttribute("data-act");
      if (k === "leave") { askLeave(); }
      else if (k === "cancel" && !busy) {
        confirmAsk(T.cancelAsk, T.cancelYes, function () { send({ act: "cancel" }); });
      }
    });
    col.appendChild(ui.quit);
    root.appendChild(col);
    chat.open = false;
    chat.shown = "";
    ui.chat = makeChat();
    root.appendChild(ui.chat);
    ui.toast = el("div", "tm-toast");
    ui.toast.setAttribute("role", "status");
    ui.toast.setAttribute("aria-live", "polite");
    root.appendChild(ui.toast);
    ui.net = el("div", "tm-net");
    ui.net.setAttribute("role", "status");
    ui.net.appendChild(icon("wifi"));
    ui.net.appendChild(el("span", "", T.net));
    root.appendChild(ui.net);
    tiles = {};
    geo = null;
  }

  function acts() {
    var out = [];
    var list = st && Array.isArray(st.acts) ? st.acts : [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a && typeof a.do === "string" && Array.isArray(a.options)) { out.push(a); }
    }
    return out;
  }
  function phaseActs() {
    var list = acts();
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var isVote = list[i].do === "vote";
      if ((st.phase === "vote") === isVote) { out.push(list[i]); }
    }
    return out;
  }
  function firstOpen() {
    var list = phaseActs();
    for (var i = 0; i < list.length; i++) { if (list[i].target === null || list[i].target === undefined) { return i; } }
    return 0;
  }
  function targetOf(a) {
    return typeof a.target === "number" ? a.target : null;
  }
  function mode() {
    if (!st || !st.me || st.me.alive === false) { return null; }
    if (st.phase !== "night" && st.phase !== "vote") { return null; }
    var list = phaseActs();
    if (!list.length) { return null; }
    if (cur >= list.length) { cur = 0; }
    var a = list[cur];
    var opts = {};
    for (var i = 0; i < a.options.length; i++) { opts[a.options[i]] = true; }
    return { a: a, act: a.do, target: targetOf(a), opts: opts, tone: a.do === "kill" ? "kill" : "pick", count: list.length };
  }

  function askFor(a) {
    var role = st.me ? st.me.role : "";
    if (a.do === "kill") { return role === "maniac" ? T.ask.maniac : T.ask.kill; }
    if (a.do === "check") { return role === "don" ? T.ask.donCheck : T.ask.check; }
    return T.ask[a.do] || [VERB[a.do] || "", ""];
  }
  function segLabel(a) {
    if (a.do === "check" && st.me && st.me.role === "don") { return T.segDonCheck; }
    return VERB[a.do] || a.do;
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
    var turned = !prev || prev.phase !== s.phase || prev.round !== s.round;
    if (turned) {
      pick = null;
      cur = firstOpen();
      if (prev) { phaseBuzz(s.phase); }
      if (chat.open) { chat.tab = pickTab(); }
    } else {
      var m = mode();
      if (!m || (pick !== null && pick !== 0 && !m.opts[pick]) || (pick !== null && pick === m.target)) { pick = null; }
    }
    scheme();
    render();
    tick();
    root.setAttribute("aria-busy", "false");
    if (s.phase === "done") {
      stopped = true;
      window.clearTimeout(pollTimer);
      closeReveal();
      wipeChat();
    }
    maybeReveal();
    wantPhotos();
  }

  function phaseBuzz(ph) {
    if (ph === "night") { haptic("impact", "heavy"); }
    else if (ph === "done") { haptic("note", "success"); }
    else { haptic("impact", "medium"); }
  }

  function render() {
    root.setAttribute("data-phase", st.phase);
    renderSky();
    renderMe();
    renderPanel();
    renderHead();
    renderGrid();
    renderVotes();
    renderBar();
    renderLog();
    renderQuit();
    drawChat();
  }

  function lookOf() {
    if (st.phase === "done") { return T.win[st.winner] ? st.winner : "none"; }
    return st.phase === "lobby" || st.phase === "night" || st.phase === "day" || st.phase === "vote" ? st.phase : "night";
  }

  function renderSky() {
    var sky = ui.sky;
    var look = lookOf();
    setLook(sky, look);
    var ph = st.phase;
    var r = typeof st.round === "number" && st.round > 0 ? st.round : 1;
    var title = T.title;
    var sub = "";
    if (ph === "lobby") { sub = T.room + st.id + T.lobbySub; }
    else if (ph === "night") { title = T.night + r; sub = T.sub.night; }
    else if (ph === "day") { title = T.day + r; sub = T.sub.day; }
    else if (ph === "vote") { title = T.vote; sub = T.sub.vote; }
    else if (ph === "done") { title = T.win[look]; sub = T.winSub[look]; }
    sky.title.textContent = title;
    sky.sub.textContent = sub;
    sky.till.textContent = T.till[ph] || "";
    sky.orb.setAttribute("data-kind", ph === "night" ? "moon" : ph === "vote" ? "dusk" : "sun");
    sky.root.classList.toggle("is-final", ph === "done");
    clear(sky.emb);
    var embIcon = ph === "done" ? { town: "civ", mafia: "mafia", maniac: "maniac" }[look] : "";
    if (embIcon) { sky.emb.appendChild(icon(embIcon)); }
    sky.emb.hidden = !embIcon;
    sky.root.classList.toggle("has-emb", !!embIcon);
  }

  function tick() {
    if (!st || !ui) { return; }
    if (chat.open) { chatClock(); }
    var sky = ui.sky;
    var due = typeof st.due === "number" ? st.due : 0;
    var on = due > 0 && st.phase !== "done";
    sky.clock.hidden = !on;
    sky.orb.hidden = !on;
    sky.arc.hidden = st.phase === "done";
    sky.root.classList.toggle("has-clock", on);
    if (!on) { return; }
    var left = Math.max(0, due - now());
    var span = typeof st.span === "number" && st.span > 0 ? st.span : (SPAN[st.phase] || 45000);
    var p = clamp(1 - left / span, 0, 1);
    var txt = fmt(left);
    if (txt !== lastTime) {
      lastTime = txt;
      sky.time.textContent = txt;
    }
    sky.clock.classList.toggle("is-low", st.phase !== "lobby" && left <= 10000 && left > 0);
    placeOrb(p);
  }

  function measure() {
    var sky = ui.sky;
    var a = sky.arc;
    var w = a.offsetWidth;
    var h = a.offsetHeight;
    if (!w || !h) { return null; }
    var o = sky.orb.offsetWidth || 26;
    return { cx: a.offsetLeft + w / 2, cy: a.offsetTop + h / 2, rx: w / 2, ry: h / 2, o: o };
  }

  function placeOrb(p) {
    if (!geo) { geo = measure(); }
    if (!geo) { return; }
    var th = Math.PI * (1 - p);
    var x = geo.cx + geo.rx * Math.cos(th) - geo.o / 2;
    var y = geo.cy - geo.ry * Math.sin(th) - geo.o / 2;
    var orb = ui.sky.orb;
    orb.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
    if (!orb.classList.contains("is-set")) {
      raf(function () { raf(function () { orb.classList.add("is-set"); }); });
    }
  }

  function renderMe() {
    var box = ui.me;
    clear(box);
    var me = st.me;
    var R = me ? roleOf(me.role) : null;
    if (!R || st.phase === "lobby") {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.setAttribute("data-team", R.team);
    box.classList.toggle("is-out", me.alive === false);
    var row = el("div", "tm-me-row");
    var ico = el("span", "tm-me-ico");
    ico.setAttribute("data-role", me.role);
    ico.appendChild(art(me.role, true));
    row.appendChild(ico);
    var who = el("div", "tm-me-who");
    who.appendChild(el("span", "tm-me-k", T.myRole));
    who.appendChild(el("span", "tm-me-name", R.name));
    row.appendChild(who);
    var team = el("span", "tm-me-team", TEAMS[R.team]);
    row.appendChild(team);
    var open = btn("tm-me-card");
    open.setAttribute("aria-label", T.showCard);
    open.appendChild(icon("card"));
    open.addEventListener("click", function () { openReveal(true); });
    row.appendChild(open);
    box.appendChild(row);
    var seen = Array.isArray(st.seen) ? st.seen : [];
    if (seen.length) {
      var list = el("ul", "tm-seen");
      list.setAttribute("aria-label", T.checks);
      for (var i = 0; i < seen.length; i++) {
        var s = seen[i];
        var tag = SEEN_TAG[s.res];
        if (!tag || !playerOf(s.id)) { continue; }
        var li = el("li", "tm-seen-i");
        li.setAttribute("data-tone", tag.tone);
        li.appendChild(el("span", "tm-seen-n", nameOf(s.id)));
        li.appendChild(el("span", "tm-seen-r", tag.line));
        list.appendChild(li);
      }
      if (list.firstChild) { box.appendChild(list); }
    }
  }

  function note(iconName, title, text, tone) {
    var n = el("div", "tm-note");
    if (tone) { n.setAttribute("data-tone", tone); }
    var ic = el("span", "tm-note-i");
    ic.appendChild(icon(iconName));
    n.appendChild(ic);
    var body = el("div", "tm-note-b");
    body.appendChild(el("p", "tm-note-t", title));
    if (text) { body.appendChild(el("p", "tm-note-s", text)); }
    n.appendChild(body);
    return n;
  }

  function mini(id, cls) {
    var a = el("span", "tm-mini" + (cls ? " " + cls : ""));
    a.style.setProperty("--ava", AVA[hash(String(id)) % AVA.length]);
    a.appendChild(el("span", "tm-mini-l", letterOf(nameOf(id))));
    if (photos[id]) {
      var img = new Image();
      img.alt = "";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.className = "tm-img";
      img.src = photos[id];
      a.appendChild(img);
    }
    a.setAttribute("aria-hidden", "true");
    return a;
  }

  function roleTag(role) {
    var R = roleOf(role);
    if (!R) { return null; }
    var t = el("span", "tm-role", R.name);
    t.setAttribute("data-team", R.team);
    return t;
  }

  function renderPanel() {
    var box = ui.panel;
    clear(box);
    var ph = st.phase;
    if (ph === "lobby") { lobbyPanel(box); return; }
    if (ph === "done") { donePanel(box); return; }
    var me = st.me;
    if (ph === "day") { morning(box); }
    if (!me) {
      box.appendChild(note("eye", T.watchTitle, T.watchSub));
    } else if (me.alive === false) {
      var mp = playerOf(me.id);
      var how = mp && T.goneSub[mp.out] ? T.goneSub[mp.out] : "";
      box.appendChild(note(mp && mp.out === "vote" ? "hand" : mp && mp.out === "left" ? "door" : "moon", T.gone, how + T.goneTail, "out"));
    } else if (ph === "night") {
      nightPanel(box);
    } else if (ph === "day") {
      var lead = st.lead === me.id;
      box.appendChild(note("chat", T.chatTitle, lead ? T.chatLead : T.chatWait));
    } else if (ph === "vote") {
      votePanel(box);
    }
  }

  function lobbyPanel(box) {
    var me = st.me;
    var n = st.players.length;
    var min = typeof st.min === "number" ? st.min : 4;
    var max = typeof st.max === "number" ? st.max : 16;
    var need = Math.max(0, min - n);
    if (me && st.host === me.id) {
      box.appendChild(note("users", T.hostTitle, need > 0 ? T.needPre + need + " " + plural(need, T.playerForms) + T.needPost : T.canStart, need > 0 ? "" : "go"));
    } else if (me) {
      box.appendChild(note("check", T.inTitle, T.inSub, "go"));
    } else if (n >= max) {
      box.appendChild(note("users", T.fullTitle, T.fullSub));
    } else {
      box.appendChild(note("users", T.outTitle, T.outSub));
    }
    box.appendChild(el("p", "tm-hint", T.lobbyHint));
  }

  function nightPanel(box) {
    var list = phaseActs();
    if (!list.length) {
      var s = note("moon", T.sleepTitle, T.sleepSub, "sleep");
      s.classList.add("is-sleep");
      box.appendChild(s);
      return;
    }
    var all = true;
    for (var i = 0; i < list.length; i++) { if (targetOf(list[i]) === null) { all = false; } }
    if (list.length > 1) { box.appendChild(segment(list)); }
    var a = list[cur] || list[0];
    var t = targetOf(a);
    var ask = askFor(a);
    if (all && list.length > 1) {
      var lines = [];
      for (var j = 0; j < list.length; j++) {
        var tj = targetOf(list[j]);
        lines.push((VERB[list[j].do] || "") + ": " + (tj === 0 ? T.skip.toLowerCase() : nameOf(tj)));
      }
      box.appendChild(note("check", T.doneTitle, lines.join(". ") + ". " + T.canChange, "done"));
    } else if (t === null) {
      box.appendChild(note(st.me.role, ask[0], ask[1], a.do === "kill" ? "kill" : ""));
    } else if (t === 0) {
      box.appendChild(note("check", T.skipped, T.canChange, "done"));
    } else {
      box.appendChild(note("check", T.chosePre + nameOf(t), T.canChange, "done"));
    }
    if (Array.isArray(st.team) && st.team.length) { box.appendChild(teamBox()); }
  }

  function segment(list) {
    var seg = el("div", "tm-seg");
    seg.setAttribute("role", "tablist");
    var thumb = el("span", "tm-seg-thumb");
    thumb.style.setProperty("--i", String(cur));
    thumb.style.setProperty("--n", String(list.length));
    seg.appendChild(thumb);
    for (var i = 0; i < list.length; i++) {
      (function (k) {
        var a = list[k];
        var b = btn("tm-seg-b");
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", k === cur ? "true" : "false");
        b.setAttribute("data-do", a.do);
        var dot = el("span", "tm-seg-dot" + (targetOf(a) !== null ? " is-done" : ""));
        if (targetOf(a) !== null) { dot.appendChild(icon("check")); }
        b.appendChild(dot);
        b.appendChild(el("span", "tm-seg-t", segLabel(a)));
        b.addEventListener("click", function () {
          if (cur === k) { return; }
          cur = k;
          pick = null;
          haptic("select");
          renderPanel();
          renderGrid();
          renderBar();
        });
        seg.appendChild(b);
      })(i);
    }
    return seg;
  }

  function teamBox() {
    var box = el("div", "tm-team");
    box.appendChild(el("p", "tm-team-t", T.teamTitle));
    var list = el("ul", "tm-team-l");
    for (var i = 0; i < st.team.length; i++) {
      var m = st.team[i];
      if (!m || typeof m.id !== "number") { continue; }
      var li = el("li", "tm-team-i");
      li.appendChild(mini(m.id));
      var mp = playerOf(m.id);
      var nm = el("span", "tm-team-n", nameOf(m.id));
      li.appendChild(nm);
      if (mp && roleOf(mp.role)) { li.appendChild(roleTag(mp.role)); }
      var t = typeof m.target === "number" ? m.target : null;
      var to = el("span", "tm-team-to" + (t === null ? " is-wait" : ""));
      if (t === null) { to.textContent = T.teamWait; }
      else if (t === 0) { to.textContent = T.teamSkip; }
      else {
        to.appendChild(icon("maniac"));
        to.appendChild(el("span", "", nameOf(t)));
      }
      li.appendChild(to);
      list.appendChild(li);
    }
    box.appendChild(list);
    return box;
  }

  function morning(box) {
    var r = st.round;
    var log = Array.isArray(st.log) ? st.log : [];
    var dead = [];
    var calmNight = false;
    for (var i = 0; i < log.length; i++) {
      var e = log[i];
      if (!e || e.r !== r) { continue; }
      if (e.t === "dead" && typeof e.id === "number") { dead.push(e); }
      if (e.t === "calm") { calmNight = true; }
    }
    var news = el("div", "tm-news");
    if (!dead.length) {
      if (!calmNight) { return; }
      var c = el("div", "tm-news-calm");
      c.appendChild(icon("moon"));
      c.appendChild(el("span", "", T.calm));
      news.appendChild(c);
    } else {
      for (var j = 0; j < dead.length; j++) {
        var row = el("div", "tm-news-i");
        row.appendChild(mini(dead[j].id, "is-big"));
        var who = el("div", "tm-news-w");
        who.appendChild(el("span", "tm-news-k", T.victim));
        who.appendChild(el("span", "tm-news-n", nameOf(dead[j].id)));
        row.appendChild(who);
        var tag = roleTag(dead[j].role);
        if (tag) { row.appendChild(tag); }
        news.appendChild(row);
      }
    }
    box.appendChild(news);
  }

  function votePanel(box) {
    var list = phaseActs();
    if (!list.length) {
      box.appendChild(note("lover", T.loverTitle, T.lover, "out"));
      return;
    }
    var a = list[0];
    var t = targetOf(a);
    if (t === null) {
      box.appendChild(note("hand", T.ask.vote[0], T.ask.vote[1]));
    } else if (t === 0) {
      box.appendChild(note("check", T.votedNobody, T.canChange, "done"));
    } else {
      box.appendChild(note("check", T.votedPre + nameOf(t), T.canChange, "done"));
    }
  }

  function donePanel(box) {
    doneResult(box);
    var g = el("p", "tm-chat-gone");
    g.appendChild(icon("chat"));
    g.appendChild(el("span", "", T.chat.gone));
    box.appendChild(g);
  }

  function doneResult(box) {
    var w = st.winner;
    var me = st.me;
    if (w === "none" || !T.win[w]) {
      box.appendChild(note("door", T.win.none, T.closedSub));
      return;
    }
    if (!me || !roleOf(me.role)) { return; }
    var won = teamOf(me.role) === w;
    var res = el("div", "tm-result " + (won ? "is-won" : "is-lost"));
    var ic = el("span", "tm-result-i");
    ic.appendChild(icon(won ? "cup" : me.role));
    res.appendChild(ic);
    var body = el("div", "tm-result-b");
    body.appendChild(el("p", "tm-result-t", won ? T.won : T.lost));
    body.appendChild(el("p", "tm-result-s", T.yourRole + ROLES[me.role].name));
    res.appendChild(body);
    box.appendChild(res);
  }

  function renderHead() {
    var n = st.players.length;
    var max = typeof st.max === "number" ? st.max : 16;
    var txt;
    if (st.phase === "lobby") { txt = n + T.of + max; }
    else if (st.phase === "done") { txt = n + " " + plural(n, T.playerForms); }
    else { txt = T.alive + alivePlayers().length + T.of + n; }
    ui.headN.textContent = txt;
  }

  function voteCounts() {
    var c = { map: {}, top: 0 };
    if (st.phase !== "vote" || !st.votes || typeof st.votes !== "object") { return c; }
    for (var k in st.votes) {
      if (!Object.prototype.hasOwnProperty.call(st.votes, k)) { continue; }
      var t = st.votes[k];
      if (typeof t !== "number") { continue; }
      c.map[t] = (c.map[t] || 0) + 1;
    }
    for (var id in c.map) {
      if (Object.prototype.hasOwnProperty.call(c.map, id) && c.map[id] > c.top) { c.top = c.map[id]; }
    }
    return c;
  }
  function teamPicks() {
    var out = {};
    if (st.phase !== "night" || !Array.isArray(st.team)) { return out; }
    for (var i = 0; i < st.team.length; i++) {
      var m = st.team[i];
      if (m && typeof m.target === "number" && m.target > 0) {
        if (!out[m.target]) { out[m.target] = []; }
        out[m.target].push(m.id);
      }
    }
    return out;
  }
  function seenMap() {
    var out = {};
    var list = Array.isArray(st.seen) ? st.seen : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && SEEN_TAG[list[i].res]) { out[list[i].id] = list[i].res; }
    }
    return out;
  }

  function tileFor(id) {
    var t = tiles[id];
    if (t) { return t; }
    t = { id: id, photo: "" };
    t.li = el("li", "tm-p");
    t.li.setAttribute("data-id", String(id));
    t.hit = btn("tm-p-hit");
    t.ava = el("span", "tm-ava");
    t.letter = el("span", "tm-ava-l");
    t.ava.appendChild(t.letter);
    t.chips = el("span", "tm-chips");
    t.badge = el("span", "tm-badge");
    t.mark = el("span", "tm-mark");
    t.ava.appendChild(t.chips);
    t.ava.appendChild(t.badge);
    t.ava.appendChild(t.mark);
    t.name = el("span", "tm-p-name");
    t.sub = el("span", "tm-p-sub");
    t.hit.appendChild(t.ava);
    t.hit.appendChild(t.name);
    t.hit.appendChild(t.sub);
    t.li.appendChild(t.hit);
    t.hit.addEventListener("click", function () { onTile(id); });
    tiles[id] = t;
    return t;
  }

  function setPhoto(t, url) {
    if (!url || t.photo === url) { return; }
    t.photo = url;
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.className = "tm-img";
    img.onload = function () {
      if (t.photo !== url) { return; }
      var old = t.ava.querySelector(".tm-img");
      if (old) { drop(old); }
      t.ava.insertBefore(img, t.letter.nextSibling);
      t.ava.classList.add("has-img");
    };
    img.src = url;
  }

  function renderGrid() {
    var m = mode();
    var picking = !!m && !busy;
    ui.grid.setAttribute("data-tone", m ? m.tone : "");
    ui.grid.classList.toggle("is-picking", !!m && m.target === null);
    var counts = voteCounts();
    var team = teamPicks();
    var seen = seenMap();
    var keep = {};
    var olds = ui.grid.querySelectorAll(".tm-p.is-empty");
    for (var o = 0; o < olds.length; o++) { drop(olds[o]); }
    var done = st.phase === "done";
    for (var i = 0; i < st.players.length; i++) {
      var p = st.players[i];
      if (!p || typeof p.id !== "number") { continue; }
      var t = tileFor(p.id);
      keep[p.id] = true;
      fillTile(t, p, m, picking, counts, team, seen, done);
      ui.grid.appendChild(t.li);
    }
    for (var id in tiles) {
      if (Object.prototype.hasOwnProperty.call(tiles, id) && !keep[id]) {
        drop(tiles[id].li);
        delete tiles[id];
      }
    }
    if (st.phase === "lobby") {
      var min = typeof st.min === "number" ? st.min : 4;
      for (var k = st.players.length; k < min; k++) {
        var li = el("li", "tm-p is-empty");
        li.setAttribute("aria-hidden", "true");
        var box = el("span", "tm-p-hit");
        box.appendChild(el("span", "tm-ava"));
        box.appendChild(el("span", "tm-p-name", T.free));
        box.appendChild(el("span", "tm-p-sub"));
        li.appendChild(box);
        ui.grid.appendChild(li);
      }
    }
  }

  function fillTile(t, p, m, picking, counts, team, seen, done) {
    var me = isMe(p.id);
    var dead = p.alive === false;
    var R = roleOf(p.role);
    var name = nameOf(p.id);
    var can = !!(m && picking && m.opts[p.id]);
    var chosen = !!(m && m.target === p.id);
    var picked = !!(m && pick === p.id);
    t.name.textContent = name;
    t.letter.textContent = letterOf(name);
    t.ava.style.setProperty("--ava", AVA[hash(String(p.id)) % AVA.length]);
    t.hit.disabled = !can;
    t.li.className = "tm-p";
    var cl = t.li.classList;
    if (me) { cl.add("is-me"); }
    if (dead) { cl.add("is-dead"); }
    if (p.team && !done) { cl.add("is-team"); }
    if (m && m.target === null && !m.opts[p.id] && !dead) { cl.add("is-off"); }
    if (can) { cl.add("is-can"); }
    if (picked) { cl.add("is-pick"); }
    if (chosen) { cl.add("is-chosen"); }
    if (done && R && T.win[st.winner] && st.winner !== "none") { cl.add(R.team === st.winner ? "is-win" : "is-lose"); }
    t.hit.setAttribute("aria-pressed", picked ? "true" : "false");
    clear(t.sub);
    t.sub.removeAttribute("data-team");
    t.sub.removeAttribute("data-tone");
    var subText = "";
    if (st.phase === "lobby") {
      if (st.host === p.id) { subText = T.host; }
      else if (me) { subText = T.you; }
    } else if (R && (done || dead || (p.team && !me))) {
      subText = R.name;
      t.sub.setAttribute("data-team", R.team);
    } else if (me) {
      subText = T.you;
    } else if (seen[p.id]) {
      subText = SEEN_TAG[seen[p.id]].tag;
      t.sub.setAttribute("data-tone", SEEN_TAG[seen[p.id]].tone);
    }
    t.sub.textContent = subText;
    var n = counts.map[p.id] || 0;
    t.badge.textContent = n ? String(n) : "";
    t.badge.hidden = !n;
    t.badge.classList.toggle("is-lead", n > 0 && n === counts.top);
    clear(t.chips);
    var tp = team[p.id] || [];
    for (var i = 0; i < tp.length && i < 3; i++) {
      var c = el("span", "tm-chip", letterOf(nameOf(tp[i])));
      t.chips.appendChild(c);
    }
    t.chips.hidden = !tp.length;
    clear(t.mark);
    var mk = "";
    if (dead) { mk = p.out === "vote" ? "hand" : p.out === "left" ? "door" : "moon"; }
    else if (chosen) { mk = "check"; }
    if (mk) { t.mark.appendChild(icon(mk)); }
    t.mark.hidden = !mk;
    t.mark.setAttribute("data-kind", dead ? "out" : "chosen");
    var aria = name;
    if (subText) { aria += ", " + subText; }
    if (dead && T.outAria[p.out]) { aria += ", " + T.outAria[p.out]; }
    if (n) { aria += ", " + n + " " + plural(n, T.voteForms); }
    if (chosen) { aria += ", " + T.chosen; }
    t.hit.setAttribute("aria-label", aria);
    if (photos[p.id]) { setPhoto(t, photos[p.id]); }
  }

  function onTile(id) {
    var m = mode();
    if (!m || busy || !m.opts[id]) { return; }
    if (m.target === id) { pick = null; }
    else { pick = pick === id ? null : id; }
    haptic("select");
    renderGrid();
    renderBar();
  }

  function renderVotes() {
    var box = ui.votes;
    clear(box);
    if (st.phase !== "vote") {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var votes = st.votes && typeof st.votes === "object" ? st.votes : {};
    var groups = {};
    var order = [];
    var total = 0;
    for (var k in votes) {
      if (!Object.prototype.hasOwnProperty.call(votes, k) || typeof votes[k] !== "number") { continue; }
      var t = votes[k];
      if (!groups[t]) { groups[t] = []; order.push(t); }
      groups[t].push(parseInt(k, 10));
      total++;
    }
    order.sort(function (a, b) {
      if (groups[b].length !== groups[a].length) { return groups[b].length - groups[a].length; }
      return a === 0 ? 1 : b === 0 ? -1 : 0;
    });
    var head = el("div", "tm-votes-h");
    head.appendChild(el("h2", "tm-head-t", T.votesTitle));
    head.appendChild(el("span", "tm-head-n", total + " " + plural(total, T.voteForms)));
    box.appendChild(head);
    if (!order.length) {
      box.appendChild(el("p", "tm-votes-none", T.votesNone));
      return;
    }
    var top = groups[order[0]].length;
    var list = el("ul", "tm-votes-l");
    for (var i = 0; i < order.length; i++) {
      var id = order[i];
      var li = el("li", "tm-vote" + (groups[id].length === top ? " is-lead" : ""));
      if (id === 0) {
        var z = el("span", "tm-mini is-zero");
        z.appendChild(icon("close"));
        li.appendChild(z);
      } else {
        li.appendChild(mini(id));
      }
      var who = el("div", "tm-vote-w");
      who.appendChild(el("span", "tm-vote-n", id === 0 ? T.nobody : nameOf(id)));
      var names = [];
      for (var j = 0; j < groups[id].length; j++) { names.push(isMe(groups[id][j]) ? T.you : nameOf(groups[id][j])); }
      who.appendChild(el("span", "tm-vote-by", names.join(", ")));
      li.appendChild(who);
      li.appendChild(el("span", "tm-vote-c", String(groups[id].length)));
      list.appendChild(li);
    }
    box.appendChild(list);
  }

  function mainBtn(text, cls) {
    var b = btn("tm-btn tm-btn-main" + (cls ? " " + cls : ""));
    if (text) { b.appendChild(el("span", "tm-btn-t", text)); }
    return b;
  }

  function renderBar() {
    var bar = ui.bar;
    clear(bar);
    var me = st.me;
    var ph = st.phase;
    var n = st.players.length;
    var min = typeof st.min === "number" ? st.min : 4;
    var max = typeof st.max === "number" ? st.max : 16;
    if (ph === "lobby") {
      if (!me) {
        var j = mainBtn(n >= max ? T.noSeats : T.join);
        j.disabled = n >= max || busy;
        j.setAttribute("data-act", "join");
        j.addEventListener("click", function () { send({ act: "join" }); });
        bar.appendChild(j);
      } else if (st.host === me.id) {
        var s = mainBtn(T.start);
        s.setAttribute("data-act", "start");
        s.disabled = n < min || busy;
        s.addEventListener("click", function () {
          haptic("impact", "medium");
          send({ act: "start" });
        });
        bar.appendChild(s);
      } else {
        var l = btn("tm-btn tm-btn-ghost is-wide", T.leaveRoom);
        l.setAttribute("data-act", "leave");
        l.disabled = busy;
        l.addEventListener("click", function () { send({ act: "leave" }); });
        bar.appendChild(l);
      }
    } else if (ph === "done") {
      if (inTelegram()) {
        var x = mainBtn(T.close);
        x.setAttribute("data-act", "close");
        x.addEventListener("click", closeApp);
        bar.appendChild(x);
      }
    } else if (ph === "day") {
      if (me && me.alive !== false && st.lead === me.id) {
        var nx = mainBtn(T.next);
        nx.setAttribute("data-act", "next");
        nx.disabled = busy;
        nx.addEventListener("click", function () {
          haptic("impact", "medium");
          send({ act: "next" });
        });
        bar.appendChild(nx);
      }
    } else {
      var m = mode();
      if (m) { pickBar(bar, m); }
    }
    bar.hidden = !bar.firstChild;
    renderDock();
  }

  function pickBar(bar, m) {
    var vote = m.act === "vote";
    var has = m.target !== null;
    if (has && pick === null) { return; }
    var side;
    if (!has) {
      side = btn("tm-btn tm-btn-ghost tm-skip" + (pick === 0 ? " is-on" : ""), vote ? T.nobody : T.skip);
      side.setAttribute("aria-pressed", pick === 0 ? "true" : "false");
      side.setAttribute("data-act", "skip");
      side.addEventListener("click", function () {
        pick = pick === 0 ? null : 0;
        haptic("select");
        renderGrid();
        renderBar();
      });
    } else {
      side = btn("tm-btn tm-btn-ghost tm-skip", T.keep);
      side.setAttribute("data-act", "keep");
      side.addEventListener("click", function () {
        pick = null;
        renderGrid();
        renderBar();
      });
    }
    side.disabled = busy;
    var b = mainBtn("", m.tone === "kill" && pick !== 0 ? "is-kill" : "");
    b.setAttribute("data-act", m.act);
    if (pick === null) {
      b.disabled = true;
      b.appendChild(el("span", "tm-btn-t", T.choose));
    } else if (pick === 0) {
      b.appendChild(el("span", "tm-btn-t", vote ? T.voteNobody : T.skipTurn));
    } else {
      b.appendChild(el("span", "tm-btn-v", (m.target !== null ? T.change : VERB[m.act] || "") + ": "));
      b.appendChild(el("span", "tm-btn-who", nameOf(pick)));
    }
    if (busy) {
      b.disabled = true;
      b.classList.add("is-busy");
    }
    b.addEventListener("click", function () { confirmPick(m); });
    bar.appendChild(side);
    bar.appendChild(b);
  }

  function confirmPick(m) {
    if (pick === null || busy) { return; }
    var body = m.act === "vote" ? { act: "vote", target: pick } : { act: "do", "do": m.act, target: pick };
    haptic("impact", m.tone === "kill" ? "heavy" : "medium");
    var at = cur;
    send(body, function () {
      pick = null;
      var list = phaseActs();
      if (list.length > 1 && list[at] && targetOf(list[at]) !== null) {
        for (var i = 0; i < list.length; i++) {
          if (targetOf(list[i]) === null) { cur = i; break; }
        }
        renderPanel();
        renderGrid();
        renderBar();
      }
    });
  }

  function logGroups() {
    var log = Array.isArray(st.log) ? st.log : [];
    var groups = [];
    var g = null;
    for (var i = 0; i < log.length; i++) {
      var e = log[i];
      if (!e || typeof e.t !== "string") { continue; }
      if (e.t === "night" || e.t === "day" || e.t === "vote") {
        g = { kind: e.t, r: e.r, items: [] };
        groups.push(g);
        continue;
      }
      if (!g) {
        g = { kind: "start", r: 0, items: [] };
        groups.push(g);
      }
      g.items.push(e);
    }
    var out = [];
    for (var j = 0; j < groups.length; j++) { if (groups[j].items.length) { out.push(groups[j]); } }
    return out;
  }

  function logLine(e) {
    var li = el("li", "tm-lg-i");
    li.setAttribute("data-t", e.t);
    var txt = "";
    var who = typeof e.id === "number" ? e.id : 0;
    if (e.t === "start") { txt = T.logStart; }
    else if (e.t === "calm") { txt = T.calm; }
    else if (e.t === "dead") { txt = T.victim + ": "; }
    else if (e.t === "voted") { txt = T.logVoted; }
    else if (e.t === "novote") { txt = T.logNovote; }
    else if (e.t === "left") { txt = T.logLeft; }
    else if (e.t === "end") { txt = T.win[e.win] || T.logEnd; }
    else { return null; }
    var p = el("p", "tm-lg-p");
    p.appendChild(document.createTextNode(txt));
    if (who && (e.t === "dead" || e.t === "voted" || e.t === "left")) {
      p.appendChild(el("b", "tm-lg-n", nameOf(who)));
    }
    li.appendChild(p);
    var tag = (e.t === "dead" || e.t === "voted" || e.t === "left") ? roleTag(e.role) : null;
    if (tag) { li.appendChild(tag); }
    return li;
  }

  function renderLog() {
    var box = ui.log;
    clear(box);
    var groups = logGroups();
    if (!groups.length || st.phase === "lobby") {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var head = el("div", "tm-log-h");
    head.appendChild(el("h2", "tm-head-t", T.log));
    box.appendChild(head);
    var shown = logAll ? groups.length : Math.min(groups.length, 3);
    var list = el("ol", "tm-lg");
    for (var i = groups.length - 1; i >= groups.length - shown; i--) {
      var g = groups[i];
      var gi = el("li", "tm-lg-g");
      gi.setAttribute("data-kind", g.kind);
      var gh = el("p", "tm-lg-h");
      gh.appendChild(icon(g.kind === "night" ? "moon" : g.kind === "day" ? "sun" : g.kind === "vote" ? "hand" : "card"));
      var label = g.kind === "night" ? T.night + g.r : g.kind === "day" ? T.day + g.r : g.kind === "vote" ? T.voteDay + g.r : T.groupStart;
      gh.appendChild(el("span", "", label));
      gi.appendChild(gh);
      var items = el("ul", "tm-lg-l");
      for (var j = 0; j < g.items.length; j++) {
        var line = logLine(g.items[j]);
        if (line) { items.appendChild(line); }
      }
      if (items.firstChild) { gi.appendChild(items); }
      list.appendChild(gi);
    }
    box.appendChild(list);
    if (groups.length > 3) {
      var more = btn("tm-more", logAll ? T.logLess : T.logMore);
      more.setAttribute("aria-expanded", logAll ? "true" : "false");
      more.addEventListener("click", function () {
        logAll = !logAll;
        renderLog();
      });
      box.appendChild(more);
    }
  }

  function renderQuit() {
    var me = st.me;
    var q = ui.quit;
    var kind = "";
    if (me && me.alive !== false && inGame()) { kind = "leave"; }
    else if (me && st.phase === "lobby" && st.host === me.id) { kind = "cancel"; }
    q.hidden = !kind;
    q.disabled = busy;
    if ((q.getAttribute("data-act") || "") !== kind) {
      q.setAttribute("data-act", kind);
      clear(q);
      if (kind) {
        q.appendChild(icon(kind === "leave" ? "door" : "close"));
        q.appendChild(el("span", "", kind === "leave" ? T.leave : T.cancel));
      }
    }
  }

  function askLeave() {
    if (busy) { return; }
    confirmAsk(T.leaveAsk, T.leaveYes, function () { send({ act: "leave" }); });
  }

  function confirmAsk(text, yesText, onYes) {
    if (tg && typeof tg.showConfirm === "function" && ver("6.2") && inTelegram()) {
      call(function () {
        tg.showConfirm(text, function (ok) { if (ok) { onYes(); } });
      });
      return;
    }
    dialog(text, yesText, onYes);
  }

  function dialog(text, yesText, onYes) {
    var back = el("div", "tm-dlg");
    var card = el("div", "tm-dlg-card");
    card.setAttribute("role", "alertdialog");
    card.setAttribute("aria-modal", "true");
    var p = el("p", "tm-dlg-t", text);
    p.id = "tm-dlg-t";
    card.setAttribute("aria-labelledby", "tm-dlg-t");
    var row = el("div", "tm-dlg-btns");
    var no = btn("tm-btn tm-btn-ghost", T.cancelBtn);
    var yes = btn("tm-btn tm-btn-danger", yesText);
    var prev = document.activeElement;
    function close() {
      drop(back);
      document.removeEventListener("keydown", onKey);
      if (prev && prev.focus) { call(function () { prev.focus(); }); }
    }
    function onKey(e) { if (e.key === "Escape") { close(); } }
    no.addEventListener("click", close);
    yes.addEventListener("click", function () {
      close();
      onYes();
    });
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

  function errText(code) {
    return T.err[code] || T.fail;
  }

  function toast(text) {
    if (!ui) { return; }
    ui.toast.textContent = text;
    ui.toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { ui.toast.classList.remove("is-on"); }, 2600);
  }

  function net(on) {
    if (ui && ui.net) { ui.net.classList.toggle("is-on", !!on); }
  }

  function setBusy(v) {
    busy = v;
    if (!ui || !st) { return; }
    renderBar();
    renderGrid();
    renderQuit();
  }

  function send(body, after) {
    if (busy || !st) { return; }
    setBusy(true);
    actSeq = ++seq;
    window.clearTimeout(pollTimer);
    post(body).then(function (res) {
      var h = classify(res);
      busy = false;
      if (h.fatal) { screen(h.fatal); return; }
      if (h.ok) {
        fails = 0;
        net(false);
        adopt(h.state, true);
        haptic("note", "success");
        if (after) { after(); }
      } else if (h.state) {
        adopt(h.state, true);
        toast(h.rate ? T.rate : errText(h.code));
        haptic("note", "error");
      } else {
        setBusy(false);
        toast(h.rate ? T.rate : T.fail);
        haptic("note", "error");
      }
      if (ui && st) { renderBar(); renderGrid(); renderQuit(); }
      schedule(POLL);
    }, function () {
      setBusy(false);
      toast(T.fail);
      haptic("note", "error");
      schedule(POLL);
    });
  }

  function schedule(ms) {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
    if (stopped) { return; }
    pollTimer = window.setTimeout(poll, ms);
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
    if (root.querySelector(".tm-net")) { return; }
    var n = el("div", "tm-net is-on");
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
    for (var i = 0; i < st.players.length; i++) {
      var id = st.players[i] && st.players[i].id;
      if (typeof id === "number" && !photoAsked[id]) { need = true; break; }
    }
    if (!need) { return; }
    window.clearTimeout(photoTimer);
    var wait = photoAt ? Math.max(1200, PHOTO_GAP - (Date.now() - photoAt)) : 0;
    photoTimer = window.setTimeout(loadPhotos, wait);
  }

  function loadPhotos() {
    photoTimer = 0;
    if (!st || photoBusy || !ui) { return; }
    var ids = [];
    for (var i = 0; i < st.players.length; i++) {
      if (st.players[i] && typeof st.players[i].id === "number") { ids.push(st.players[i].id); }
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
      for (var key in map) {
        if (!Object.prototype.hasOwnProperty.call(map, key) || !/^[0-9]+$/.test(key)) { continue; }
        photoAsked[key] = true;
        var u = safeImg(map[key]);
        if (u) { photos[key] = u; }
      }
      if (ui && st) {
        for (var id in tiles) {
          if (Object.prototype.hasOwnProperty.call(tiles, id) && photos[id]) { setPhoto(tiles[id], photos[id]); }
        }
        renderPanel();
        renderVotes();
        chatPhotos();
      }
      wantPhotos();
    }, function () {
      photoBusy = false;
    });
  }

  function hearOf() {
    if (!st || chat.gone) { return []; }
    if (Array.isArray(st.hear)) { return st.hear; }
    return st.phase === "done" ? [] : ["all"];
  }
  function hears(ch) {
    return hearOf().indexOf(ch) >= 0;
  }
  function canTalk(ch) {
    return !!(st && !chat.gone && Array.isArray(st.talk) && st.talk.indexOf(ch) >= 0);
  }
  function chatKey() {
    return "tm-chat-" + gameId;
  }
  function chatSeen() {
    if (chat.seen) { return chat.seen; }
    var s = { all: 0, mafia: 0 };
    var j = null;
    try { j = JSON.parse(load(chatKey()) || "null"); } catch (e) { j = null; }
    if (j && typeof j === "object") {
      if (typeof j.all === "number") { s.all = j.all; }
      if (typeof j.mafia === "number") { s.mafia = j.mafia; }
    }
    chat.seen = s;
    return s;
  }
  function markSeen(ch) {
    var s = chatSeen();
    for (var i = chat.list.length - 1; i >= 0; i--) {
      if (chat.list[i].chan !== ch) { continue; }
      if (chat.list[i].id > s[ch]) {
        s[ch] = chat.list[i].id;
        store(chatKey(), JSON.stringify(s));
      }
      return;
    }
  }
  function unread(ch) {
    if (!hears(ch)) { return 0; }
    var s = chatSeen();
    var n = 0;
    for (var i = chat.list.length - 1; i >= 0 && chat.list[i].id > s[ch]; i--) {
      if (chat.list[i].chan === ch && !chat.list[i].sys && !isMe(chat.list[i].from)) { n++; }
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
      var from = typeof m.from === "number" ? m.from : 0;
      var sys = null;
      if (from === 0) {
        sys = sysOf(m.text);
        if (!sys) { continue; }
      }
      chat.has[m.id] = true;
      chat.list.push({
        id: m.id,
        from: from,
        name: typeof m.name === "string" ? m.name : "",
        chan: m.chan === "mafia" ? "mafia" : "all",
        text: m.text,
        sys: sys,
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
      chat.shown = "";
    }
    if (ui && st) { drawChat(); }
  }

  function wipeChat() {
    if (chat.gone) { return; }
    chat.gone = true;
    chat.list = [];
    chat.has = {};
    chat.shown = "";
    call(function () { window.localStorage.removeItem(chatKey()); });
    if (ui && ui.chat) {
      closeChat(true);
      clear(ui.chatList);
      renderDock();
    }
  }

  function makeDock(col) {
    ui.chatGap = el("div", "tm-chat-gap");
    ui.chatGap.setAttribute("aria-hidden", "true");
    col.appendChild(ui.chatGap);
    ui.dock = el("div", "tm-dock");
    var b = btn("tm-btn tm-chat-btn");
    b.setAttribute("data-act", "chat");
    b.setAttribute("aria-controls", "tm-chat");
    b.setAttribute("aria-expanded", "false");
    b.appendChild(icon("chat"));
    ui.chatLbl = el("span", "tm-chat-lbl");
    b.appendChild(ui.chatLbl);
    ui.chatBadge = el("span", "tm-badge");
    ui.chatBadge.setAttribute("aria-hidden", "true");
    ui.chatBadge.hidden = true;
    b.appendChild(ui.chatBadge);
    b.addEventListener("click", function () {
      if (chat.open) { closeChat(); } else { openChat(); }
    });
    ui.chatBtn = b;
    ui.dock.appendChild(b);
    ui.bar = el("div", "tm-bar");
    ui.dock.appendChild(ui.bar);
    col.appendChild(ui.dock);
  }

  function chatTab(ch) {
    var b = btn("tm-chat-tab");
    b.setAttribute("role", "tab");
    b.setAttribute("data-chan", ch);
    var inn = el("span", "tm-chat-tab-in");
    if (ch === "mafia") { inn.appendChild(icon("lock")); }
    inn.appendChild(el("span", "tm-chat-tab-t", T.chat[ch]));
    var bd = el("span", "tm-badge");
    bd.setAttribute("aria-hidden", "true");
    bd.hidden = true;
    inn.appendChild(bd);
    b.appendChild(inn);
    b.addEventListener("click", function () { setTab(ch, true); });
    ui.chatTabs.appendChild(b);
    return { b: b, badge: bd };
  }

  function makeChat() {
    var box = el("section", "tm-chat");
    box.id = "tm-chat";
    box.hidden = true;
    box.setAttribute("aria-label", T.chat.title);
    var head = el("div", "tm-chat-head");
    ui.chatT = el("h2", "tm-chat-t", T.chat.title);
    head.appendChild(ui.chatT);
    ui.chatTabs = el("div", "tm-chat-tabs");
    ui.chatTabs.setAttribute("role", "tablist");
    ui.chatTabs.setAttribute("aria-label", T.chat.title);
    head.appendChild(ui.chatTabs);
    ui.tabs = { all: chatTab("all"), mafia: chatTab("mafia") };
    ui.chatClock = el("span", "tm-chat-clock");
    ui.chatClockI = el("span", "tm-chat-clock-i");
    ui.chatClock.appendChild(ui.chatClockI);
    ui.chatPh = el("span", "tm-sr");
    ui.chatClock.appendChild(ui.chatPh);
    ui.chatTime = el("span", "tm-chat-time");
    ui.chatClock.appendChild(ui.chatTime);
    head.appendChild(ui.chatClock);
    var x = btn("tm-chat-x");
    x.setAttribute("aria-label", T.chat.close);
    x.appendChild(icon("close"));
    x.addEventListener("click", function () { closeChat(); });
    head.appendChild(x);
    box.appendChild(head);
    ui.chatNote = el("p", "tm-chat-note");
    ui.chatNote.appendChild(icon("lock"));
    ui.chatNote.appendChild(el("span", "", T.chat.secret));
    box.appendChild(ui.chatNote);
    var body = el("div", "tm-chat-body");
    ui.chatList = el("ol", "tm-chat-list");
    ui.chatList.setAttribute("role", "log");
    ui.chatList.setAttribute("aria-live", "polite");
    ui.chatList.setAttribute("tabindex", "0");
    ui.chatList.addEventListener("scroll", onChatScroll);
    body.appendChild(ui.chatList);
    ui.chatEmpty = el("p", "tm-chat-empty");
    body.appendChild(ui.chatEmpty);
    ui.chatNew = btn("tm-chat-new");
    ui.chatNew.appendChild(el("span", "", T.chat.fresh));
    ui.chatNew.appendChild(icon("down"));
    ui.chatNew.hidden = true;
    ui.chatNew.addEventListener("click", function () { chatEnd(true); });
    body.appendChild(ui.chatNew);
    box.appendChild(body);
    ui.chatForm = el("form", "tm-chat-form");
    ui.chatForm.setAttribute("autocomplete", "off");
    ui.chatIn = el("input", "tm-chat-in");
    ui.chatIn.type = "text";
    ui.chatIn.maxLength = 300;
    ui.chatIn.setAttribute("enterkeyhint", "send");
    ui.chatIn.setAttribute("autocomplete", "off");
    ui.chatIn.addEventListener("input", sendState);
    ui.chatIn.addEventListener("focus", function () { window.setTimeout(fitChat, 80); });
    ui.chatIn.addEventListener("blur", function () { window.setTimeout(fitChat, 80); });
    ui.chatForm.appendChild(ui.chatIn);
    ui.chatSend = btn("tm-chat-send");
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
    ui.chatWhy = el("p", "tm-chat-why");
    ui.chatWhyI = el("span", "tm-chat-why-i");
    ui.chatWhy.appendChild(ui.chatWhyI);
    ui.chatWhyT = el("span", "tm-chat-why-t");
    ui.chatWhy.appendChild(ui.chatWhyT);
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
  function newsLabel(base, n) {
    return n ? base + ", " + n + " " + plural(n, T.chat.newForms) : base;
  }
  function paintBadge() {
    if (!ui || !ui.chatBtn) { return; }
    var a = unread("all");
    var m = unread("mafia");
    setBadge(ui.chatBadge, a + m);
    ui.chatBtn.classList.toggle("has-mafia", m > 0);
    ui.chatBtn.setAttribute("aria-label", newsLabel(T.chat.title, a + m));
    setBadge(ui.tabs.all.badge, a);
    setBadge(ui.tabs.mafia.badge, m);
    ui.tabs.all.b.setAttribute("aria-label", newsLabel(T.chat.all, a));
    ui.tabs.mafia.b.setAttribute("aria-label", newsLabel(T.chat.mafia, m));
  }

  function renderDock() {
    if (!ui || !ui.dock) { return; }
    var n = ui.bar.children.length;
    var on = hearOf().length > 0;
    ui.chatBtn.hidden = !on;
    ui.dock.hidden = !on && !n;
    ui.dock.setAttribute("data-n", String(Math.min(n, 2)));
    ui.chatLbl.textContent = n ? T.chat.btn : T.chat.title;
    root.classList.toggle("has-bar", !ui.dock.hidden);
    if (!on && chat.open) { closeChat(true); }
    paintBadge();
    fitChat();
  }

  function pickTab() {
    if (!hears("mafia")) { return "all"; }
    return st.phase === "night" ? "mafia" : "all";
  }
  function setTab(ch, user) {
    if (!hears(ch)) { ch = "all"; }
    if (chat.tab === ch) { return; }
    chat.tab = ch;
    drawChat();
    if (user) { haptic("select"); }
  }

  function onBack() {
    closeChat();
  }
  function backBtn(on) {
    if (!tg || !ver("6.1") || !tg.BackButton) { return; }
    call(function () {
      if (on) {
        tg.BackButton.onClick(onBack);
        tg.BackButton.show();
      } else {
        tg.BackButton.offClick(onBack);
        tg.BackButton.hide();
      }
    });
  }

  function openChat() {
    if (!ui || !ui.chat || !st || chat.open || !hearOf().length) { return; }
    chat.open = true;
    chat.tab = pickTab();
    chat.shown = "";
    ui.chat.hidden = false;
    root.classList.add("is-chat");
    ui.chatBtn.setAttribute("aria-expanded", "true");
    fitChat();
    drawChat();
    chatClock();
    backBtn(true);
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
    backBtn(false);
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
    var h = kb ? avail : Math.min(580, Math.max(Math.min(340, avail), Math.round(avail * 0.64)));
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
    var r = typeof st.round === "number" && st.round > 0 ? st.round : 1;
    var kind = ph === "night" ? "moon" : ph === "vote" ? "hand" : "sun";
    if (ui.chatClock.getAttribute("data-kind") !== kind) {
      ui.chatClock.setAttribute("data-kind", kind);
      clear(ui.chatClockI);
      ui.chatClockI.appendChild(icon(kind));
    }
    var label = ph === "lobby" ? T.chat.lobby : ph === "night" ? T.night + r : ph === "day" ? T.day + r : T.vote;
    ui.chatPh.textContent = label + ", " + (T.till[ph] || "") + " ";
    ui.chatTime.textContent = fmt(left);
    ui.chatClock.classList.toggle("is-low", ph !== "lobby" && left <= 10000 && left > 0);
  }

  function whyNot(ch) {
    var me = st.me;
    if (!me) { return ["eye", T.chat.why.guest]; }
    if (me.alive === false && st.phase !== "lobby") { return ["eye", T.chat.why.dead]; }
    if (ch === "all" && st.phase === "night") { return ["moon", T.chat.why.night]; }
    if (ch === "mafia") { return ["lock", T.chat.why.secret]; }
    return ["lock", T.chat.why.none];
  }
  function sendState() {
    if (!ui || !ui.chatSend) { return; }
    var has = ui.chatIn.value.replace(/\s+/g, "") !== "";
    ui.chatSend.disabled = chat.busy || !has;
    ui.chatForm.classList.toggle("is-busy", chat.busy);
  }
  function compose() {
    var ch = chat.tab;
    var ok = canTalk(ch);
    ui.chatForm.hidden = !ok;
    ui.chatWhy.hidden = ok;
    if (ok) {
      var ph = ch === "mafia" ? T.chat.phMafia : T.chat.ph;
      ui.chatIn.placeholder = ph;
      ui.chatIn.setAttribute("aria-label", ph);
      sendState();
      return;
    }
    if (document.activeElement === ui.chatIn) { ui.chatIn.blur(); }
    var w = whyNot(ch);
    if (ui.chatWhy.getAttribute("data-i") !== w[0]) {
      ui.chatWhy.setAttribute("data-i", w[0]);
      clear(ui.chatWhyI);
      ui.chatWhyI.appendChild(icon(w[0]));
    }
    ui.chatWhyT.textContent = w[1];
  }

  function drawChat() {
    if (!ui || !ui.chat || !st) { return; }
    var two = hears("mafia");
    if (!hears(chat.tab)) { chat.tab = "all"; }
    ui.chatT.hidden = two;
    ui.chatTabs.hidden = !two;
    ui.tabs.all.b.setAttribute("aria-selected", String(chat.tab === "all"));
    ui.tabs.mafia.b.setAttribute("aria-selected", String(chat.tab === "mafia"));
    ui.chat.setAttribute("data-chan", chat.tab);
    ui.chatNote.hidden = chat.tab !== "mafia";
    compose();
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
    markSeen(chat.tab);
    paintBadge();
  }
  function onChatScroll() {
    if (!chat.open || !ui || !nearEnd()) { return; }
    ui.chatNew.hidden = true;
    markSeen(chat.tab);
    paintBadge();
  }

  function drawList() {
    var list = ui.chatList;
    var full = chat.shown !== chat.tab;
    var stick = full || nearEnd();
    if (full) {
      clear(list);
      chat.shown = chat.tab;
      chat.shownId = 0;
      chat.prev = null;
    }
    var news = 0;
    for (var i = 0; i < chat.list.length; i++) {
      var m = chat.list[i];
      if (m.chan !== chat.tab || m.id <= chat.shownId) { continue; }
      list.appendChild(m.sys ? sysLine(m) : bubble(m, chat.prev));
      chat.prev = m;
      chat.shownId = m.id;
      if (!m.sys && !isMe(m.from)) { news++; }
    }
    ui.chatEmpty.hidden = !!list.firstChild;
    ui.chatEmpty.textContent = T.chat.empty[chat.tab];
    if (stick) { chatEnd(false); }
    else if (news) { ui.chatNew.hidden = false; }
  }

  function clockOf(ms) {
    var d = new Date(ms);
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function chatImg(u) {
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.className = "tm-img";
    img.src = u;
    return img;
  }
  function chatAva(m) {
    var a = el("span", "tm-msg-a");
    a.setAttribute("data-from", String(m.from));
    a.setAttribute("aria-hidden", "true");
    a.style.setProperty("--ava", AVA[hash(String(m.from)) % AVA.length]);
    a.appendChild(el("span", "tm-msg-l", letterOf(m.name || nameOf(m.from))));
    if (photos[m.from]) { a.appendChild(chatImg(photos[m.from])); }
    return a;
  }
  function chatPhotos() {
    if (!ui || !ui.chatList) { return; }
    var list = ui.chatList.querySelectorAll(".tm-msg-a");
    for (var i = 0; i < list.length; i++) {
      var id = list[i].getAttribute("data-from");
      if (photos[id] && !list[i].querySelector("img")) { list[i].appendChild(chatImg(photos[id])); }
    }
  }
  function bubble(m, prev) {
    var mine = isMe(m.from);
    var join = !!(prev && prev.from === m.from && m.at - prev.at < 180000);
    var li = el("li", "tm-msg" + (mine ? " is-mine" : "") + (join ? " is-join" : ""));
    li.setAttribute("data-id", String(m.id));
    var who = m.name || nameOf(m.from);
    if (!mine) { li.appendChild(join ? el("span", "tm-msg-gap") : chatAva(m)); }
    var b = el("div", "tm-msg-b");
    if (mine) {
      b.appendChild(el("span", "tm-sr", T.chat.me));
    } else if (join) {
      b.appendChild(el("span", "tm-sr", who + ": "));
    } else {
      var n = el("p", "tm-msg-n", who);
      var c = hash(String(m.from));
      n.style.setProperty("--nick-d", NICK[c % NICK.length]);
      n.style.setProperty("--nick-l", AVA[c % AVA.length]);
      b.appendChild(n);
    }
    var t = el("p", "tm-msg-t", m.text);
    t.appendChild(el("time", "tm-msg-at", clockOf(m.at)));
    b.appendChild(t);
    li.appendChild(b);
    return li;
  }

  var SYS_ICON = { start: "card", night: "moon", day: "sun", vote: "hand", calm: "sun", novote: "hand", dead: "moon", voted: "hand", left: "door" };
  function sysOf(text) {
    var e = null;
    try { e = JSON.parse(text); } catch (x) { e = null; }
    if (!e || typeof e !== "object" || typeof e.t !== "string" || !Object.prototype.hasOwnProperty.call(SYS_ICON, e.t)) { return null; }
    return e;
  }
  function sysLine(m) {
    var e = m.sys;
    var s = T.chat.sys[e.t];
    var r = typeof e.r === "number" ? e.r : 0;
    var phase = e.t === "start" || e.t === "night" || e.t === "day" || e.t === "vote";
    var li = el("li", "tm-sys");
    li.setAttribute("data-id", String(m.id));
    li.setAttribute("data-t", e.t);
    li.setAttribute("data-k", phase ? "phase" : "event");
    var p = el("p", "tm-sys-p");
    p.appendChild(icon(SYS_ICON[e.t]));
    var t = el("span", "tm-sys-t");
    if (e.t === "night") { t.textContent = T.night + r + s; }
    else if (e.t === "day") { t.textContent = T.day + r + s; }
    else if (e.t === "vote") { t.textContent = T.vote + s; }
    else if (typeof s === "string") { t.textContent = s; }
    else {
      if (s[0]) { t.appendChild(document.createTextNode(s[0])); }
      t.appendChild(el("b", "tm-sys-n", nameOf(typeof e.id === "number" ? e.id : 0)));
      if (s[1]) { t.appendChild(document.createTextNode(s[1])); }
    }
    p.appendChild(t);
    var tag = Array.isArray(s) ? roleTag(e.role) : null;
    if (tag) { p.appendChild(tag); }
    li.appendChild(p);
    return li;
  }
  function sendChat() {
    if (chat.busy || !st || chat.gone || !ui) { return; }
    var text = ui.chatIn.value.replace(/\s+/g, " ").trim();
    if (!text) { return; }
    var ch = chat.tab;
    if (!canTalk(ch)) {
      compose();
      return;
    }
    chat.busy = true;
    sendState();
    post({ say: text.slice(0, 300), chan: ch }).then(function (res) {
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

  function artNode(d, parent) {
    var tag = d[0];
    var a = d[1];
    var n = document.createElementNS(NS, tag);
    var keys = null;
    if (tag === "path") { n.setAttribute("d", a); }
    else if (tag === "circle") { keys = ["cx", "cy", "r"]; }
    else if (tag === "ellipse") { keys = ["cx", "cy", "rx", "ry"]; }
    else if (tag === "rect") { keys = ["x", "y", "width", "height", "rx"]; }
    else if (tag === "g" && a) { n.setAttribute("transform", a); }
    if (keys) {
      for (var i = 0; i < keys.length && i < a.length; i++) { n.setAttribute(keys[i], String(a[i])); }
    }
    if (d[2]) { n.setAttribute("class", d[2]); }
    if (tag === "g" && d[3]) {
      for (var j = 0; j < d[3].length; j++) { artNode(d[3][j], n); }
    }
    parent.appendChild(n);
  }

  function art(role, mini) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", mini ? "40 16 120 120" : "-20 0 240 150");
    s.setAttribute("preserveAspectRatio", "xMidYMid slice");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "tm-art" + (mini ? " is-mini" : ""));
    var list = ART[role] || [];
    for (var i = 0; i < list.length; i++) {
      if (mini && list[i][2] && list[i][2].indexOf("fx") !== -1) { continue; }
      artNode(list[i], s);
    }
    return s;
  }

  function fxLayer(role) {
    var fx = el("span", "tm-fx");
    fx.setAttribute("aria-hidden", "true");
    var list = FX[role] || [];
    for (var i = 0; i < list.length; i++) { fx.appendChild(el("span", "tm-fx-" + list[i])); }
    if (role === "lover") {
      for (var k = 0; k < 9; k++) {
        var h = el("span", "tm-fx-heart");
        h.style.setProperty("--x", (6 + k * 10.5) + "%");
        h.style.setProperty("--d", (0.24 + (k % 4) * 0.08 + (k > 4 ? 0.14 : 0)).toFixed(2) + "s");
        h.style.setProperty("--r", ((k % 2 ? 1 : -1) * (8 + k * 3)) + "deg");
        h.style.setProperty("--s", (0.75 + (k % 3) * 0.2).toFixed(2));
        h.appendChild(icon("lover"));
        fx.appendChild(h);
      }
    }
    return fx;
  }

  function roleFace(role, R) {
    var face = el("span", "tm-card-face");
    face.setAttribute("data-team", R.team);
    face.setAttribute("data-role", role);
    var pic = el("span", "tm-cf-art");
    pic.appendChild(art(role, false));
    var ca = el("span", "tm-cf-c is-a");
    ca.appendChild(icon(role));
    var cb = el("span", "tm-cf-c is-b");
    cb.appendChild(icon(role));
    pic.appendChild(ca);
    pic.appendChild(cb);
    face.appendChild(pic);
    var body = el("span", "tm-cf-body");
    body.appendChild(el("span", "tm-card-name", R.name));
    if (TEAMS[R.team] !== R.name) { body.appendChild(el("span", "tm-card-team", TEAMS[R.team])); }
    body.appendChild(el("span", "tm-card-say", R.say));
    var mates = [];
    for (var i = 0; i < st.players.length; i++) {
      var p = st.players[i];
      if (p && p.team && p.id !== st.me.id) { mates.push(nameOf(p.id) + (roleOf(p.role) ? "\u00a0— " + ROLES[p.role].name : "")); }
    }
    if (mates.length && R.team === "mafia") {
      var mb = el("span", "tm-card-mates");
      mb.appendChild(el("span", "tm-card-mk", T.mates));
      for (var j = 0; j < mates.length; j++) { mb.appendChild(el("span", "tm-card-m", mates[j])); }
      body.appendChild(mb);
    }
    face.appendChild(body);
    face.appendChild(fxLayer(role));
    return face;
  }

  function buzz(role, later) {
    var list = BUZZ[role] || [["impact", "heavy", 0]];
    for (var i = 0; i < list.length; i++) {
      (function (b) {
        if (!b[2]) { haptic(b[0], b[1]); }
        else { later(function () { haptic(b[0], b[1]); }, b[2]); }
      })(list[i]);
    }
  }

  function maybeReveal() {
    if (!st || !st.me || !roleOf(st.me.role) || !inGame()) { return; }
    if (load(SEEN_KEY + gameId)) { return; }
    openReveal(false);
  }

  function closeReveal() {
    if (!reveal) { return; }
    var r = reveal;
    reveal = null;
    for (var i = 0; i < r.timers.length; i++) { window.clearTimeout(r.timers[i]); }
    if (r.shuf) { window.clearInterval(r.shuf); }
    document.removeEventListener("keydown", r.onKey);
    drop(r.box);
    document.documentElement.classList.remove("tm-lock");
    if (r.prev && r.prev.focus && document.body.contains(r.prev)) { call(function () { r.prev.focus({ preventScroll: true }); }); }
  }

  function openReveal(shown) {
    if (reveal || !st || !st.me) { return; }
    var role = st.me.role;
    var R = roleOf(role);
    if (!R) { return; }
    var deal = !shown && !calm;
    var box = el("div", "tm-rv" + (shown ? " is-open is-still" : "") + (deal ? " is-deal" : ""));
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "tm-rv-t");
    box.setAttribute("data-role", role);
    box.setAttribute("data-deal", deal ? "run" : "done");
    box.setAttribute("data-fx", shown ? "done" : "wait");
    var top = el("div", "tm-rv-top");
    var lead = el("h2", "tm-rv-t", T.myRole);
    lead.id = "tm-rv-t";
    top.appendChild(lead);
    top.appendChild(el("p", "tm-rv-s", T.secret));
    box.appendChild(top);
    var card = btn("tm-card");
    card.setAttribute("aria-label", shown ? R.name : T.tapCard);
    var inner = el("span", "tm-card-in");
    var back = el("span", "tm-card-back");
    back.setAttribute("aria-hidden", "true");
    var emb = el("span", "tm-card-emb");
    emb.appendChild(icon("ask"));
    back.appendChild(emb);
    back.appendChild(el("span", "tm-card-word", T.title));
    back.appendChild(el("span", "tm-card-tap", T.tapCard));
    inner.appendChild(back);
    inner.appendChild(roleFace(role, R));
    card.appendChild(inner);
    box.appendChild(card);
    var ok = btn("tm-btn tm-btn-main tm-rv-ok", T.gotIt);
    ok.hidden = !shown;
    box.appendChild(ok);
    var r = { box: box, open: !!shown, prev: document.activeElement, onKey: null, timers: [], shuf: 0 };
    function later(fn, ms) {
      r.timers.push(window.setTimeout(function () { if (reveal === r) { fn(); } }, ms));
    }
    function settle() {
      if (r.shuf) {
        window.clearInterval(r.shuf);
        r.shuf = 0;
      }
      back.classList.remove("is-shuffle");
      clear(emb);
      emb.appendChild(icon("ask"));
      box.setAttribute("data-deal", "done");
    }
    function shuffle() {
      var k = 0;
      back.classList.add("is-shuffle");
      r.shuf = window.setInterval(function () {
        if (reveal !== r || r.open) {
          settle();
          return;
        }
        clear(emb);
        emb.appendChild(icon(DECK[k]));
        if (k % 2 === 0) { haptic("select"); }
        k++;
        if (k >= DECK.length) { settle(); }
      }, 80);
    }
    function flip() {
      if (r.open) { return; }
      r.open = true;
      if (box.getAttribute("data-deal") !== "done") { settle(); }
      box.classList.add("is-open");
      store(SEEN_KEY + gameId, "1");
      card.setAttribute("aria-label", R.name);
      buzz(role, later);
      if (calm) {
        box.setAttribute("data-fx", "done");
      } else {
        box.classList.add("is-fx");
        box.setAttribute("data-fx", "run");
        later(function () { box.setAttribute("data-fx", "done"); }, FX_MS);
      }
      ok.hidden = false;
      later(function () { call(function () { ok.focus({ preventScroll: true }); }); }, calm ? 0 : 480);
    }
    card.addEventListener("click", flip);
    ok.addEventListener("click", function () {
      haptic("impact", "light");
      closeReveal();
    });
    r.onKey = function (e) {
      if (e.key === "Escape" && r.open) { closeReveal(); }
    };
    document.addEventListener("keydown", r.onKey);
    reveal = r;
    root.appendChild(box);
    document.documentElement.classList.add("tm-lock");
    if (shown) {
      store(SEEN_KEY + gameId, "1");
      call(function () { ok.focus({ preventScroll: true }); });
    } else {
      call(function () { card.focus({ preventScroll: true }); });
      if (deal) {
        later(function () {
          haptic("impact", "light");
          shuffle();
        }, 500);
      }
    }
  }

  function watchMotion() {
    if (!mq) { return; }
    var on = function () { calm = !!mq.matches; };
    if (typeof mq.addEventListener === "function") { mq.addEventListener("change", on); }
    else if (typeof mq.addListener === "function") { mq.addListener(on); }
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
      call(function () { tg.onEvent("themeChanged", function () { lastColor = ""; scheme(); }); });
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
  if (!gameId) {
    screen("none");
    return;
  }
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("resize", function () {
    geo = null;
    tick();
    fitChat();
  });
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
