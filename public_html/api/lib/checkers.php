<?php
// Правила русских шашек для партий чат-менеджера (api/lib/cm/checkers.php)
// — только логика, без базы и Telegram. Сервер — единственный судья:
// мини-приложение (js/tg-checkers.js) получает позицию и список разрешённых
// ходов, правил само не знает.
//
// Доска 8×8, игра на тёмных полях (a1 тёмное). Позиция — массив: b — 64
// клетки (индекс = горизонталь * 8 + вертикаль, a1 = 0, h1 = 7, a8 = 56), в
// клетке '' или шашка: w — белая простая, W — белая дамка, b / B — чёрные;
// t — чей ход 'w' | 'b' (первыми ходят белые); q — полуходы подряд только
// дамками без взятий (правило 15 ходов).
//
// Правила (русские шашки):
// - простая ходит на одно поле вперёд по диагонали, бьёт вперёд и назад;
// - дамка ходит и бьёт на любое расстояние по диагонали («дальнобойная»);
// - бить обязательно; из нескольких взятий игрок выбирает любое (не обязан
//   брать больше), но выбранное доводит до конца;
// - побитые шашки снимаются после хода («турецкий удар»): через побитую
//   второй раз не перепрыгнуть, она загораживает линию;
// - простая, дошедшая до последней горизонтали, сразу становится дамкой, а
//   если это случилось во время взятия — продолжает бить уже как дамка;
// - дамка после взятия встаёт на любое свободное поле за побитой шашкой, но
//   если с какого-то из них бой продолжается — только на такое;
// - проигрывает тот, кому нечем ходить (все шашки побиты или заперты).
// Ничья: по согласию, позиция повторилась трижды, 15 ходов каждой стороны
// (30 полуходов) только дамками без взятий и ходов простыми.
//
// Ходы — нотацией полей: c3-d4 — тихий ход, c3:e5:g3 — взятие с каждым
// полем, где шашка остановилась (так у дамки однозначно, куда она встала).

const CHECKERS_DIRS  = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
const CHECKERS_QUIET = 30;

function checkers_sq(string $s): int {
    if (!preg_match('/^[a-h][1-8]\z/', $s)) { return -1; }
    return (ord($s[1]) - 49) * 8 + (ord($s[0]) - 97);
}

function checkers_sq_name(int $i): string {
    return chr(97 + $i % 8) . chr(49 + intdiv($i, 8));
}

function checkers_dark(int $sq): bool {
    return ($sq % 8 + intdiv($sq, 8)) % 2 === 0;
}

// 'w', 'b' или '' для пустой клетки.
function checkers_color(string $pc): string {
    if ($pc === '') { return ''; }
    return strtolower($pc) === 'w' ? 'w' : 'b';
}

function checkers_other(string $c): string {
    return $c === 'w' ? 'b' : 'w';
}

function checkers_is_king(string $pc): bool {
    return $pc === 'W' || $pc === 'B';
}

// Клетка со сдвигом (df по вертикали, dr по горизонтали) или -1 за краем доски.
function checkers_step(int $sq, int $df, int $dr): int {
    $f = $sq % 8 + $df;
    $r = intdiv($sq, 8) + $dr;
    return ($f < 0 || $f > 7 || $r < 0 || $r > 7) ? -1 : $r * 8 + $f;
}

// Горизонталь, где простая $side становится дамкой.
function checkers_last_row(string $side): int {
    return $side === 'w' ? 7 : 0;
}

function checkers_start(): array {
    $b = array_fill(0, 64, '');
    for ($sq = 0; $sq < 64; $sq++) {
        if (!checkers_dark($sq)) { continue; }
        $r = intdiv($sq, 8);
        if ($r <= 2) { $b[$sq] = 'w'; }
        elseif ($r >= 5) { $b[$sq] = 'b'; }
    }
    return ['b' => $b, 't' => 'w', 'q' => 0];
}

// Доска строкой: 64 знака от a1 до h8, '.' — пусто.
function checkers_board_str(array $b): string {
    $s = '';
    foreach ($b as $pc) { $s .= $pc === '' ? '.' : $pc; }
    return $s;
}

function checkers_board_from(string $s): ?array {
    if (!preg_match('/^[.wWbB]{64}\z/', $s)) { return null; }
    $b = [];
    for ($i = 0; $i < 64; $i++) { $b[] = $s[$i] === '.' ? '' : $s[$i]; }
    return $b;
}

function checkers_key(array $p): string {
    return checkers_board_str($p['b']) . $p['t'];
}

/**
 * Продолжения взятия шашкой стороны $side с поля $sq (она начинала ход с
 * $origin — это поле уже свободно). $taken — побитые за этот ход поля: они
 * ещё на доске, второй раз их не бьют. Возвращает список продолжений
 * ['to' => [поля остановок], 'x' => [побитые поля], 'k' => дамка ли в конце];
 * пусто — бить дальше нечего.
 */
function checkers_jumps(array $b, int $origin, int $sq, string $side, bool $king, array $taken): array {
    $free = function (int $s) use ($b, $origin): bool { return $s === $origin || $b[$s] === ''; };
    $res = [];
    foreach (CHECKERS_DIRS as [$df, $dr]) {
        if (!$king) {
            $over = checkers_step($sq, $df, $dr);
            $land = $over < 0 ? -1 : checkers_step($over, $df, $dr);
            if ($land < 0 || isset($taken[$over]) || $over === $origin) { continue; }
            $c = checkers_color($b[$over]);
            if ($c === '' || $c === $side || !$free($land)) { continue; }
            $crown = intdiv($land, 8) === checkers_last_row($side);
            $t2 = $taken;
            $t2[$over] = true;
            $sub = checkers_jumps($b, $origin, $land, $side, $crown, $t2);
            if (!$sub) {
                $res[] = ['to' => [$land], 'x' => [$over], 'k' => $crown];
                continue;
            }
            foreach ($sub as $s) {
                $res[] = ['to' => array_merge([$land], $s['to']), 'x' => array_merge([$over], $s['x']), 'k' => $s['k']];
            }
            continue;
        }
        $over = checkers_step($sq, $df, $dr);
        while ($over >= 0 && $free($over)) { $over = checkers_step($over, $df, $dr); }
        if ($over < 0 || isset($taken[$over])) { continue; }
        $c = checkers_color($b[$over]);
        if ($c === $side) { continue; }
        $t2 = $taken;
        $t2[$over] = true;
        $cont = [];
        $ends = [];
        for ($land = checkers_step($over, $df, $dr); $land >= 0 && $free($land); $land = checkers_step($land, $df, $dr)) {
            $sub = checkers_jumps($b, $origin, $land, $side, true, $t2);
            if (!$sub) {
                $ends[] = ['to' => [$land], 'x' => [$over], 'k' => true];
                continue;
            }
            foreach ($sub as $s) {
                $cont[] = ['to' => array_merge([$land], $s['to']), 'x' => array_merge([$over], $s['x']), 'k' => true];
            }
        }
        foreach ($cont ? $cont : $ends as $m) { $res[] = $m; }
    }
    return $res;
}

/**
 * Разрешённые ходы стороны, чей ход: [нотация => ['from' => поле,
 * 'to' => [поля остановок], 'x' => [побитые], 'k' => дамка ли после хода]].
 * Если можно бить — только взятия.
 */
function checkers_legal(array $p): array {
    $b = $p['b'];
    $side = $p['t'];
    $caps = [];
    for ($sq = 0; $sq < 64; $sq++) {
        if (checkers_color($b[$sq]) !== $side) { continue; }
        foreach (checkers_jumps($b, $sq, $sq, $side, checkers_is_king($b[$sq]), []) as $j) {
            $key = checkers_sq_name($sq) . ':' . implode(':', array_map('checkers_sq_name', $j['to']));
            $caps[$key] = ['from' => $sq] + $j;
        }
    }
    if ($caps) { return $caps; }
    $out = [];
    $fwd = $side === 'w' ? 1 : -1;
    for ($sq = 0; $sq < 64; $sq++) {
        $pc = $b[$sq];
        if (checkers_color($pc) !== $side) { continue; }
        if (!checkers_is_king($pc)) {
            foreach ([1, -1] as $df) {
                $to = checkers_step($sq, $df, $fwd);
                if ($to < 0 || $b[$to] !== '') { continue; }
                $out[checkers_sq_name($sq) . '-' . checkers_sq_name($to)] =
                    ['from' => $sq, 'to' => [$to], 'x' => [], 'k' => intdiv($to, 8) === checkers_last_row($side)];
            }
            continue;
        }
        foreach (CHECKERS_DIRS as [$df, $dr]) {
            for ($to = checkers_step($sq, $df, $dr); $to >= 0 && $b[$to] === ''; $to = checkers_step($to, $df, $dr)) {
                $out[checkers_sq_name($sq) . '-' . checkers_sq_name($to)] = ['from' => $sq, 'to' => [$to], 'x' => [], 'k' => true];
            }
        }
    }
    return $out;
}

// Позиция после хода $m из checkers_legal.
function checkers_make(array $p, array $m): array {
    $b = $p['b'];
    $pc = $b[$m['from']];
    $wasKing = checkers_is_king($pc);
    $b[$m['from']] = '';
    foreach ($m['x'] as $x) { $b[$x] = ''; }
    $to = $m['to'][count($m['to']) - 1];
    $b[$to] = $m['k'] ? strtoupper($pc) : $pc;
    return ['b' => $b, 't' => checkers_other($p['t']), 'q' => ($wasKing && !$m['x']) ? $p['q'] + 1 : 0];
}

// Ход нотацией: новая позиция или null, если так ходить нельзя.
function checkers_move(array $p, string $mv): ?array {
    $legal = checkers_legal($p);
    return isset($legal[$mv]) ? checkers_make($p, $legal[$mv]) : null;
}

/**
 * Ход по уже проверенной нотации без генератора ходов — для ключей позиций
 * длинной партии: побитые — шашки между соседними полями остановок.
 */
function checkers_apply(array $p, string $mv): array {
    $cap = strpos($mv, ':') !== false;
    $path = array_map('checkers_sq', preg_split('/[-:]/', $mv));
    $from = $path[0];
    $b = $p['b'];
    $pc = $b[$from];
    $side = checkers_color($pc);
    $king = checkers_is_king($pc);
    $x = [];
    $crown = $king;
    for ($i = 1, $n = count($path); $i < $n; $i++) {
        $a = $path[$i - 1];
        $z = $path[$i];
        if ($cap) {
            $df = ($z % 8) <=> ($a % 8);
            $dr = intdiv($z, 8) <=> intdiv($a, 8);
            for ($s = checkers_step($a, $df, $dr); $s >= 0 && $s !== $z; $s = checkers_step($s, $df, $dr)) {
                if ($s !== $from && $b[$s] !== '') { $x[] = $s; }
            }
        }
        if (intdiv($z, 8) === checkers_last_row($side)) { $crown = true; }
    }
    return checkers_make($p, ['from' => $from, 'to' => array_slice($path, 1), 'x' => $x, 'k' => $crown]);
}

// Ключи всех позиций партии по уже проверенным ходам, включая начальную.
function checkers_keys(array $moves): array {
    $p = checkers_start();
    $keys = [checkers_key($p)];
    foreach ($moves as $mv) {
        $p = checkers_apply($p, (string)$mv);
        $keys[] = checkers_key($p);
    }
    return $keys;
}

// Партия с начала по списку ходов: [позиция, ключи] или null, если
// какой-то ход нельзя сделать.
function checkers_replay(array $moves): ?array {
    $p = checkers_start();
    $keys = [checkers_key($p)];
    foreach ($moves as $mv) {
        $p = checkers_move($p, (string)$mv);
        if ($p === null) { return null; }
        $keys[] = checkers_key($p);
    }
    return [$p, $keys];
}

// Шашек стороны на доске.
function checkers_count(array $b, string $side): int {
    $n = 0;
    foreach ($b as $pc) {
        if (checkers_color($pc) === $side) { $n++; }
    }
    return $n;
}

/**
 * Итог позиции после хода: 'wipe' — у ходящего не осталось шашек, 'blocked'
 * — шашки есть, но ходить нечем (в обоих случаях ходящий проиграл),
 * 'repeat' — позиция третий раз, 'kings' — 15 ходов только дамками, '' —
 * партия идёт. $keys — ключи всех позиций партии, включая текущую.
 */
function checkers_outcome(array $p, array $keys): string {
    if (!checkers_legal($p)) { return checkers_count($p['b'], $p['t']) === 0 ? 'wipe' : 'blocked'; }
    if ($p['q'] >= CHECKERS_QUIET) { return 'kings'; }
    $now = checkers_key($p);
    $n = 0;
    foreach ($keys as $k) {
        if ($k === $now) { $n++; }
    }
    return $n >= 3 ? 'repeat' : '';
}

function checkers_perft(array $p, int $depth): int {
    if ($depth === 0) { return 1; }
    $legal = checkers_legal($p);
    if ($depth === 1) { return count($legal); }
    $n = 0;
    foreach ($legal as $m) { $n += checkers_perft(checkers_make($p, $m), $depth - 1); }
    return $n;
}
