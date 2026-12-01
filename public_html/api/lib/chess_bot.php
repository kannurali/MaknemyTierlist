<?php
// Шахматы против Stockfish (просьба владельца 01.12.2026: «Сделай возможность
// игры против Stockfish»). Движок — Stockfish 19 lite (js/stockfish-19-lite-
// single.js + .wasm, GPLv3, /licenses/stockfish/) — думает в браузере игрока,
// в Web Worker, сервер его не запускает. Партия на сервере не хранится:
// доска присылает все ходы от начальной позиции (api/chess_bot.php), сервер
// по правилам api/lib/chess.php отвечает состоянием той же формы, что у
// партий чат-менеджера (cm_chess_view), — так доска js/tg-chess.js рисует обе
// одинаково.
//
// Силу бота игрок выбирает шкалой Elo (решение владельца): UCI_Elo движка —
// от 1320 до 3190, правый край шкалы — без ограничения силы. Топ побед —
// по уровням (решение владельца): шкала делится на четыре полосы, у каждой
// свой топ в tg_game_scores (ключи chessbot_1 … chessbot_4, вид chess в
// TG_GAME_SCORED): best — сколько раз игрок выиграл на этой полосе,
// line_count — самый сильный побеждённый Elo на ней.

require_once __DIR__ . '/chess.php';

const CHESS_BOT_ELO_MIN = 1320;
const CHESS_BOT_ELO_MAX = 3190;
const CHESS_BOT_MAX_PLIES = 600;

// Ключ топа => [Elo от, Elo до, название уровня].
const CHESS_BOT_BANDS = [
    'chessbot_1' => [1320, 1599, 'Новичок'],
    'chessbot_2' => [1600, 1999, 'Любитель'],
    'chessbot_3' => [2000, 2399, 'Сильный'],
    'chessbot_4' => [2400, 3190, 'Мастер'],
];

// Ключ топа для силы бота или '' — вне шкалы.
function chess_bot_band(int $elo): string {
    foreach (CHESS_BOT_BANDS as $key => [$lo, $hi]) {
        if ($elo >= $lo && $elo <= $hi) { return $key; }
    }
    return '';
}

// Состояние партии по ходам от начальной позиции. ['ok' => false, 'error'
// => 'illegal', 'at' => номер хода] — ход нельзя сделать (или партия уже
// кончилась до него); 'long' — ходов больше CHESS_BOT_MAX_PLIES; 'bad' —
// не список строк.
function chess_bot_state(array $moves): array {
    if (count($moves) > CHESS_BOT_MAX_PLIES) { return ['ok' => false, 'error' => 'long']; }
    if (array_values($moves) !== $moves) { return ['ok' => false, 'error' => 'bad']; }
    $p = chess_from_fen(CHESS_START);
    $keys = [chess_key($p)];
    $legal = chess_legal($p);
    $uci = [];
    $san = [];
    $end = '';
    foreach ($moves as $i => $m) {
        if (!is_string($m)) { return ['ok' => false, 'error' => 'bad']; }
        $m = strtolower($m);
        if ($end !== '' || !isset($legal[$m])) { return ['ok' => false, 'error' => 'illegal', 'at' => $i]; }
        $s = chess_bot_san_base($p, $legal, $m);
        $p = chess_make($p, $legal[$m][0], $legal[$m][1], $legal[$m][2]);
        $keys[] = chess_key($p);
        $legal = chess_legal($p);
        $check = chess_in_check($p);
        $san[] = $s . ($check ? ($legal ? '+' : '#') : '');
        $uci[] = $m;
        if (!$legal) {
            $end = $check ? 'mate' : 'stalemate';
        } elseif (chess_dead_draw($p['b'])) {
            $end = 'material';
        } elseif ($p['h'] >= 100) {
            $end = 'fifty';
        } elseif (count(array_keys($keys, $keys[count($keys) - 1], true)) >= 3) {
            $end = 'repeat';
        }
    }
    $turn = $p['t'];
    $result = $end === '' ? null : ($end === 'mate' ? ($turn === 'w' ? '0-1' : '1-0') : '1/2');
    $n = count($uci);
    return [
        'ok' => true, 'fen' => chess_to_fen($p), 'turn' => $turn, 'moves' => $uci, 'san' => $san,
        'last' => $n ? $uci[$n - 1] : null,
        'check' => chess_in_check($p) ? chess_sq_name(chess_king_sq($p['b'], $turn)) : null,
        'legal' => $end === '' ? array_keys($legal) : [],
        'status' => $end === '' ? 'on' : 'done', 'result' => $result, 'reason' => $end === '' ? null : $end,
        'winner' => $result === '1-0' ? 'w' : ($result === '0-1' ? 'b' : null),
    ];
}

// SAN хода без «+»/«#» (их ставит chess_bot_state по следующей позиции) —
// как chess_san, но по уже посчитанному списку ходов: генератор ходов
// на каждый полуход партии зовётся один раз, а не четыре.
function chess_bot_san_base(array $p, array $legal, string $uci): string {
    [$from, $to, $promo] = $legal[$uci];
    $pc = $p['b'][$from];
    $kind = strtoupper($pc);
    if (chess_is_castle($p, $from, $to)) { return $to > $from ? 'O-O' : 'O-O-O'; }
    $capture = $p['b'][$to] !== '' || ($kind === 'P' && $to === $p['ep'] && $from % 8 !== $to % 8);
    $s = '';
    if ($kind === 'P') {
        if ($capture) { $s = chr(97 + $from % 8); }
    } else {
        $s = $kind;
        $fileClash = false;
        $rankClash = false;
        $same = false;
        foreach ($legal as $o) {
            if ($o[1] !== $to || $o[0] === $from || $p['b'][$o[0]] !== $pc) { continue; }
            $same = true;
            if ($o[0] % 8 === $from % 8) { $fileClash = true; }
            if (intdiv($o[0], 8) === intdiv($from, 8)) { $rankClash = true; }
        }
        if ($same) {
            $sq = chess_sq_name($from);
            $s .= !$fileClash ? $sq[0] : (!$rankClash ? $sq[1] : $sq);
        }
    }
    return $s . ($capture ? 'x' : '') . chess_sq_name($to) . ($promo !== '' ? '=' . strtoupper($promo) : '');
}

// Победа над ботом для топа: партия по правилам от начала, мат поставил
// игрок (сделал последний ход), сторона под матом — бот. Не меньше 10
// полуходов (быстрее бот не проигрывает) и не быстрее 0,25 с на полуход.
// Возвращает цвет игрока ('w' | 'b') или '' — победа не засчитывается.
function chess_bot_win(array $moves, int $dur): string {
    if (count($moves) < 10) { return ''; }
    $s = chess_bot_state($moves);
    if (!$s['ok'] || $s['reason'] !== 'mate' || $s['winner'] === null) { return ''; }
    if ($dur < count($moves) * 0.25) { return ''; }
    return $s['winner'];
}
