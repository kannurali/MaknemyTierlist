<?php
// Разделы сайта, которые бот открывает в мини-приложении (решение владельца
// 08.11.2026): «тирлист», «сток» и т. п. в группе или в личке — бот отвечает
// кнопкой, кнопка открывает страницу сайта поверх чата. Дизайн, данные и
// реклама — самой страницы, своей вёрстки у мини-приложения для них нет.
//
// Кнопка — ссылка https://t.me/<бот>?startapp=<ключ>: в группе Telegram не
// пускает кнопки web_app, а ссылка на главное мини-приложение бота
// (@BotFather → Configure Mini App, https://maknemy.com/tg-app) работает
// везде и переживает пересылку. Telegram дописывает ключ к адресу
// мини-приложения (?tgWebAppStartParam=<ключ>), tg-app.php по нему отдаёт
// переход на страницу (js/tg-open.js). Ключи розыгрышей — gw<id>, с ними
// не пересекаются.
//
// Отвечают: чат-менеджер в группах (cm_cmd_site, api/lib/cm/router.php) и
// личка бота (tg_handle_update, api/lib/telegram.php). Слова команд в
// чат-менеджере — CM_COMMANDS (parse.php), тест сверяет их с TG_PAGE_WORDS.
//
// Игры (TG_APP_GAMES, просьба владельца 28.11.2026: змейка) идут той же
// кнопкой, но страницы на сайте у них нет: tg-app.php по ключу сам рисует
// игру (js/tg-snake.js), а путь в TG_PAGES — тот же tg-app с ключом, чтобы
// ссылка без имени бота открыла игру в браузере.
//
// Уровни змейки (просьба владельца 29.11.2026): просто «змейка» — лёгкий,
// «змейка средний» / «змейка сложный» — свой ключ. Уровень едет в
// data-level, скорость по уровню задаёт js/tg-snake.js. В меню команд
// бота — только /snake (лёгкий).
//
// «Блоксы» (просьба владельца 29.11.2026, «добавим тетрис»; сначала звались
// «Фруктопад», имя «Блоксы» выбрал владелец): падающие фигуры из фруктов,
// js/tg-blocks.js. Своё имя и свой вид — чужую марку в интерфейсе и в
// словах команд не берём. Уровней по ключу нет: скорость
// растёт сама, каждые 10 линий.
//
// «Игры» (просьба владельца 01.12.2026): одна кнопка на все игры — меню
// (js/tg-games.js) со списком игр и общим топом каждой; из меню игра
// открывается своим ключом. Ключ games — тоже TG_APP_GAMES, вид menu: меню
// рисует сам tg-app.php, перехода на сайт нет.
//
// Шахматы против Stockfish (просьба владельца 01.12.2026): ключ chessbot —
// та же доска js/tg-chess.js, но соперник — движок в браузере, силу и цвет
// игрок выбирает перед партией (api/lib/chess_bot.php). Слова — «шахматы
// бот», «stockfish»; в меню команд бота — /stockfish.

//
// «Лаборатория» (просьба владельца 21.12.2026): ключ lab — экран своей
// лаборатории (js/tg-lab.js, api/cm_lab.php). В группе её слова — не кнопка, а
// карточка с кнопкой (cm_cmd_lab, api/lib/cm/lab.php); в личке — кнопка.

// ключ startapp => [путь на сайте, текст сообщения, надпись кнопки]
const TG_PAGES = [
    'tierlist'  => ['/tierlist', '📊 Тирлист Blox Fruits — цены и спрос на фрукты.', 'Открыть тирлист'],
    'stock'     => ['/stock', '🍎 Сток Blox Fruits — что сейчас у дилера и в Mirage.', 'Открыть сток'],
    'calc'      => ['/calculator', '🧮 Калькулятор трейдов — выгоден ли обмен.', 'Открыть калькулятор'],
    'trading'   => ['/trading', '🤝 Трейды — объявления игроков об обмене.', 'Открыть трейды'],
    'news'      => ['/news', '📰 Новости Blox Fruits и Maknemy.', 'Открыть новости'],
    'giveaways' => ['/giveaways', '🎁 Розыгрыши фруктов на Maknemy.', 'Открыть розыгрыши'],
    'snake'     => ['/tg-app?tgWebAppStartParam=snake', "🐍 Змейка — собирай фрукты и не врезайся в стены и в свой хвост.\nУровень лёгкий. Быстрее: «змейка средний» или «змейка сложный».", 'Играть в змейку'],
    'snake_medium' => ['/tg-app?tgWebAppStartParam=snake_medium', '🐍 Змейка, средний уровень — змейка ползёт быстрее. Собирай фрукты и не врезайся.', 'Играть: средний'],
    'snake_hard'   => ['/tg-app?tgWebAppStartParam=snake_hard', '🐍 Змейка, сложный уровень — самая быстрая змейка. Собирай фрукты и не врезайся.', 'Играть: сложный'],
    'blocks'       => ['/tg-app?tgWebAppStartParam=blocks', '🍉 Блоксы — складывай падающие фигуры из фруктов в ровные линии, пока поле не заполнилось.', 'Играть в Блоксы'],
    'games'        => ['/tg-app?tgWebAppStartParam=games', '🎮 Игры Maknemy — змейка и Блоксы прямо в Telegram. В каждой игре — общий топ игроков.', 'Открыть игры'],
    'chessbot'     => ['/tg-app?tgWebAppStartParam=chessbot', '♟ Шахматы против Stockfish — выбери силу бота от 1320 до 3190 Elo и цвет фигур. Победы попадают в общий топ.', 'Играть со Stockfish'],
    'lab'          => ['/tg-app?tgWebAppStartParam=lab', '🧪 Лаборатория — вырастите свой вирус. Заражать — в чатах Maknemy: ответьте «заразить» на сообщение.', 'Открыть лабораторию'],
];

// Ключи-игры => [игра, уровень]: мини-приложение показывает их само, без
// перехода на сайт. Уровень '' — у игры уровней нет. menu — не игра, а
// меню всех игр.
const TG_APP_GAMES = [
    'snake'        => ['snake', 'easy'],
    'snake_medium' => ['snake', 'medium'],
    'snake_hard'   => ['snake', 'hard'],
    'blocks'       => ['blocks', ''],
    'games'        => ['menu', ''],
    'chessbot'     => ['chessbot', ''],
    'lab'          => ['lab', ''],
];

// Слово команды (нижний регистр, «е» вместо «ё») => ключ. Латинские — они же
// команды меню бота: /tierlist, /stock, /calc, /trading, /news, /giveaways.
const TG_PAGE_WORDS = [
    'тирлист'     => 'tierlist',
    'тир лист'    => 'tierlist',
    'tierlist'    => 'tierlist',
    'сток'        => 'stock',
    'stock'       => 'stock',
    'калькулятор' => 'calc',
    'калк'        => 'calc',
    'calc'        => 'calc',
    'трейды'      => 'trading',
    'трейдинг'    => 'trading',
    'trading'     => 'trading',
    'новости'     => 'news',
    'news'        => 'news',
    'розыгрыши'   => 'giveaways',
    'giveaways'   => 'giveaways',
    'игры'        => 'games',
    'games'       => 'games',
    'змейка'      => 'snake',
    'змейку'      => 'snake',
    'snake'       => 'snake',
    'змейка легкий'  => 'snake',
    'змейка легкая'  => 'snake',
    'snake easy'     => 'snake',
    'змейка средний' => 'snake_medium',
    'змейка средняя' => 'snake_medium',
    'snake medium'   => 'snake_medium',
    'змейка сложный' => 'snake_hard',
    'змейка сложная' => 'snake_hard',
    'snake hard'     => 'snake_hard',
    'блоксы'         => 'blocks',
    'блокс'          => 'blocks',
    'blocks'         => 'blocks',
    'stockfish'      => 'chessbot',
    'стокфиш'        => 'chessbot',
    'шахматы бот'    => 'chessbot',
    'шахматы с ботом' => 'chessbot',
    'lab'            => 'lab',
    'лаборатория'    => 'lab',
    'лаба'           => 'lab',
    'лаб'            => 'lab',
];

const TG_PAGES_SITE = 'https://maknemy.com';

// Ссылка кнопки. Имя бота неизвестно — сразу страница сайта: откроется в
// браузере, но откроется.
function tg_page_link(string $bot, string $key): string {
    $bot = ltrim($bot, '@');
    if ($bot === '' || !preg_match('/^[A-Za-z0-9_]{3,64}\z/', $bot)) { return TG_PAGES_SITE . TG_PAGES[$key][0]; }
    return 'https://t.me/' . $bot . '?startapp=' . $key;
}

// Ключ раздела по сообщению лички: «сток», «Сток», «/stock», «/stock@бот»,
// «!сток». Только сообщение целиком — иначе null.
function tg_page_from_text(string $text, string $bot): ?string {
    $t = trim(str_replace('ё', 'е', mb_strtolower($text)));
    if ($t !== '' && strpos('/!.', $t[0]) !== false) { $t = ltrim(substr($t, 1)); }
    if (preg_match('~^(.+?)@(\w+)\z~u', $t, $m)) {
        if (strcasecmp($m[2], ltrim($bot, '@')) !== 0) { return null; }
        $t = $m[1];
    }
    $t = (string)preg_replace('~\s+~u', ' ', $t);
    return TG_PAGE_WORDS[$t] ?? null;
}

// Куда мини-приложению перейти по ключу из ссылки; '' — ключ не раздел сайта
// (розыгрыш, партия или игра, которую tg-app.php рисует сам).
function tg_page_path(string $start): string {
    if (tg_app_game($start)) { return ''; }
    return isset(TG_PAGES[$start]) ? TG_PAGES[$start][0] : '';
}

function tg_app_game(string $start): bool {
    return isset(TG_APP_GAMES[$start]);
}

// Какая игра по ключу: snake, blocks, menu (меню игр); '' — ключ не игра.
function tg_app_kind(string $start): string {
    return TG_APP_GAMES[$start][0] ?? '';
}

// Уровень игры по ключу: easy, medium, hard; '' — ключ не игра или у игры
// нет уровней.
function tg_app_level(string $start): string {
    return TG_APP_GAMES[$start][1] ?? '';
}

// Команды для меню бота (setMyCommands): латинские слова по разделам.
function tg_page_commands(): array {
    $out = [];
    foreach (TG_PAGE_WORDS as $word => $key) {
        if (preg_match('/^[a-z]+\z/', $word) && !isset($out[$key])) {
            $out[$key] = ['command' => $word, 'description' => TG_PAGES[$key][2]];
        }
    }
    return array_values($out);
}
