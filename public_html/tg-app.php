<?php
// Мини-приложение бота. Ключ из ссылки t.me/<бот>?startapp=<ключ> Telegram
// дописывает к адресу (?tgWebAppStartParam=…). Ключ раздела сайта
// (api/lib/tg_pages.php: tierlist, stock, …) — страница сразу уходит на этот
// раздел (js/tg-open.js), без экрана розыгрыша. ch<id> — шахматная партия
// чат-менеджера (js/tg-chess.js, api/cm_chess.php). Остальное (gw<id> или
// пусто) — розыгрыш, js/tg-app.js. Карта разделов лежит в <meta> и для
// случая, когда ключ пришёл только в initData: tg-open.js проверит его там и
// партию тоже перезагрузит с ключом в адресе. snake — игра «Змейка»
// (TG_APP_GAMES, js/tg-snake.js): одиночная, рекорд у игрока и в общем топе
// (api/tg_game.php); snake_medium / snake_hard — она же быстрее, уровень в
// data-level. blocks — «Блоксы» (js/tg-blocks.js), так же с общим топом.
// games — меню всех игр с их топами (js/tg-games.js); игра из меню
// открывается своим ключом с from=games в адресе, и тогда кнопка «Назад»
// Telegram в игре ведёт обратно в меню. mf<id> — комната «Мафии»
// чат-менеджера (js/tg-mafia.js, api/cm_mafia.php, api/lib/cm/mafia.php).
// dr<id> — партия в шашки (js/tg-checkers.js, api/cm_checkers.php).
// sb<id> — комната «Морского боя» (js/tg-sea.js, api/cm_sea.php,
// api/lib/cm/sea.php). dk<id> — комната «Дурака» (js/tg-durak.js,
// api/cm_durak.php, api/lib/cm/durak.php). pk<id> — стол «Покера»
// (js/tg-poker.js, api/cm_poker.php, api/lib/cm/poker.php). lab — своя «Лаборатория»
// (js/tg-lab.js, api/cm_lab.php, api/lib/cm/lab.php).
require_once __DIR__ . '/api/lib/tg_pages.php';
header('Cache-Control: no-cache, must-revalidate');
$tgStart = is_string($_GET['tgWebAppStartParam'] ?? null) ? $_GET['tgWebAppStartParam'] : '';
$tgGame = tg_app_kind($tgStart);
$tgBot = $tgGame === 'chessbot';
$tgChess = $tgBot || preg_match('/^ch[1-9][0-9]{0,9}\z/', $tgStart) === 1;
$tgLevel = tg_app_level($tgStart);
$tgSnake = $tgGame === 'snake';
$tgBlocks = $tgGame === 'blocks';
$tgMenu = $tgGame === 'menu';
$tgLab = $tgGame === 'lab';
$tgMafia = preg_match('/^mf[1-9][0-9]{0,9}\z/', $tgStart) === 1;
$tgCheckers = preg_match('/^dr[1-9][0-9]{0,9}\z/', $tgStart) === 1;
$tgSea = preg_match('/^sb[1-9][0-9]{0,9}\z/', $tgStart) === 1;
$tgDurak = preg_match('/^dk[1-9][0-9]{0,9}\z/', $tgStart) === 1;
$tgPoker = preg_match('/^pk[1-9][0-9]{0,9}\z/', $tgStart) === 1;
$tgGo = $tgChess || $tgMafia || $tgCheckers || $tgSea || $tgDurak || $tgPoker || $tgGame !== '' ? '' : tg_page_path($tgStart);
$tgMap = [];
foreach (TG_PAGES as $tgKey => $tgPage) { $tgMap[$tgKey] = $tgPage[0]; }
?>
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="robots" content="noindex, nofollow" />
<meta name="color-scheme" content="dark light" />
<meta name="format-detection" content="telephone=no" />
<?php if ($tgChess): ?>
<title><?= $tgBot ? 'Шахматы со Stockfish' : 'Шахматы' ?> — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-chess.css?v=8" />
<script src="js/tg-chess.js?v=10" defer></script>
<?php elseif ($tgCheckers): ?>
<title>Шашки — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-checkers.css?v=1" />
<script src="js/tg-checkers.js?v=1" defer></script>
<?php elseif ($tgSnake): ?>
<title>Змейка — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-snake.css?v=3" />
<script src="js/tg-snake.js?v=5" defer></script>
<?php elseif ($tgBlocks): ?>
<title>Блоксы — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-blocks.css?v=2" />
<script src="js/tg-blocks.js?v=4" defer></script>
<?php elseif ($tgMafia): ?>
<title>Мафия — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-mafia.css?v=3" />
<script src="js/tg-mafia.js?v=3" defer></script>
<?php elseif ($tgSea): ?>
<title>Морской бой — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-sea.css?v=2" />
<script src="js/tg-sea.js?v=1" defer></script>
<?php elseif ($tgDurak): ?>
<title>Дурак — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-durak.css?v=2" />
<script src="js/tg-durak.js?v=2" defer></script>
<?php elseif ($tgPoker): ?>
<title>Покер — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-poker.css?v=1" />
<script src="js/tg-poker-cards.js?v=1" defer></script>
<script src="js/tg-poker.js?v=1" defer></script>
<?php elseif ($tgLab): ?>
<title>Лаборатория — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-lab.css?v=1" />
<script src="js/tg-lab.js?v=2" defer></script>
<?php elseif ($tgMenu): ?>
<title>Игры — MAKNEMY</title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<base href="/" />
<link rel="stylesheet" href="css/tg-games.css?v=8" />
<script src="js/tg-games.js?v=8" defer></script>
<?php else: ?>
<meta name="nx-tg-pages" content="<?= htmlspecialchars(json_encode($tgMap), ENT_QUOTES, 'UTF-8') ?>" />
<base href="/" />
<title><?= $tgGo !== '' ? 'MAKNEMY' : 'Розыгрыш — MAKNEMY' ?></title>
<script src="https://telegram.org/js/telegram-web-app.js?59"></script>
<link rel="stylesheet" href="css/tg-app.css?v=4" />
<script src="js/tg-open.js?v=5" defer></script>
<?php if ($tgGo === ''): ?>
<script src="js/tg-app.js?v=5" defer></script>
<?php endif; ?>
<?php endif; ?>
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
</head>
<body>
<?php if ($tgChess): ?>
<main class="tc" id="tc"<?= $tgBot ? ' data-mode="bot"' : '' ?> aria-busy="true"></main>
<noscript><p class="tc-noscript">Включите JavaScript, чтобы играть в шахматы.</p></noscript>
<?php elseif ($tgCheckers): ?>
<main class="td" id="td" aria-busy="true"></main>
<noscript><p class="td-noscript">Включите JavaScript, чтобы играть в шашки.</p></noscript>
<?php elseif ($tgSnake): ?>
<main class="ts" id="ts" data-level="<?= htmlspecialchars($tgLevel, ENT_QUOTES, 'UTF-8') ?>" aria-busy="true"></main>
<noscript><p class="ts-noscript">Включите JavaScript, чтобы играть в змейку.</p></noscript>
<?php elseif ($tgBlocks): ?>
<main class="tb" id="tb" aria-busy="true"></main>
<noscript><p class="tb-noscript">Включите JavaScript, чтобы играть в Блоксы.</p></noscript>
<?php elseif ($tgMafia): ?>
<main class="tm" id="tm" aria-busy="true"></main>
<noscript><p class="tm-noscript">Включите JavaScript, чтобы играть в мафию.</p></noscript>
<?php elseif ($tgSea): ?>
<main class="sb" id="sb" aria-busy="true"></main>
<noscript><p class="sb-noscript">Включите JavaScript, чтобы играть в морской бой.</p></noscript>
<?php elseif ($tgDurak): ?>
<main class="dk" id="dk" aria-busy="true"></main>
<noscript><p class="dk-noscript">Включите JavaScript, чтобы играть в дурака.</p></noscript>
<?php elseif ($tgPoker): ?>
<main class="pk" id="pk" aria-busy="true"></main>
<noscript><p class="pk-noscript">Включите JavaScript, чтобы играть в покер.</p></noscript>
<?php elseif ($tgLab): ?>
<main class="tl" id="tl" aria-busy="true"></main>
<noscript><p class="tl-noscript">Включите JavaScript, чтобы открыть лабораторию.</p></noscript>
<?php elseif ($tgMenu): ?>
<main class="tgm" id="tgm" aria-busy="true"></main>
<noscript><p class="tgm-noscript">Включите JavaScript, чтобы открыть игры.</p></noscript>
<?php elseif ($tgGo !== ''): ?>
<main class="ta" id="ta" aria-busy="true"></main>
<noscript><p class="ta-noscript">Включите JavaScript или откройте <a href="<?= htmlspecialchars(TG_PAGES_SITE . $tgGo, ENT_QUOTES, 'UTF-8') ?>">страницу на сайте</a>.</p></noscript>
<?php else: ?>
<main class="ta" id="ta" aria-live="polite" aria-busy="true">
<p class="ta-sr" id="ta-wait"></p>
<div class="ta-skel" aria-hidden="true">
<span class="ta-skel-stage"></span>
<span class="ta-skel-flag"></span>
<span class="ta-skel-card"></span>
<span class="ta-skel-row"></span>
<span class="ta-skel-tiles"><span></span><span></span><span></span></span>
</div>
</main>
<noscript><p class="ta-noscript">Включите JavaScript или откройте <a href="https://maknemy.com/giveaways">розыгрыши на сайте</a>.</p></noscript>
<?php endif; ?>
</body>
</html>
