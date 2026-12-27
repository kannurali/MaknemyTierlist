<?php
// «Лаборатория»: у каждого свой вирус, которым заражают чат, и прокачка за
// мутации и монеты фермы. Спека — docs/superpowers/specs/
// 2026-12-21-tg-lab-design.md, таблицы — docs/migrations/2026-12-21-cm-lab.sql,
// экран — api/cm_lab.php и js/tg-lab.js.
//
// Лаборатория одна на человека во всех чатах Maknemy, как кошелёк cm_coins.
// Нет строки в cm_lab — все уровни начальные: заразить можно и того, кто не
// играет. Болезнь — строка «человек — вирус» в cm_lab_ill: ключ по паре не даёт
// заразить дважды сразу и хранит защиту после болезни.

const CM_LAB_SECTION = 'лаборатория';
const CM_LAB_QUAR_SECTION = 'карантин';

const CM_LAB_HOUR    = 3600;
const CM_LAB_CHECKS  = 6;        // проверок «выжил ли» за болезнь, по одной в час
const CM_LAB_SAFE    = 14400;    // 4 ч защиты от того же вируса после болезни
const CM_LAB_MAX_ILL = 3;        // столько вирусов сразу
const CM_LAB_SEEN    = 604800;   // заразить можно того, кто писал за 7 дней
const CM_LAB_BACK    = 86400;    // вернуться в игру — не раньше чем через сутки
const CM_LAB_CARRIER = 4;        // с этой заразности больной — переносчик
const CM_LAB_KEEP    = 3600;     // сколько живут в чате заражения и сводки
const CM_LAB_DIGEST  = 600;      // смерти — одной сводкой раз в 10 минут
const CM_LAB_LINES   = 10;       // имён в сводке и мест в «топ лаб»
const CM_LAB_TOP     = 20;       // мест в топе на экране
const CM_LAB_VICTIMS = 30;
const CM_LAB_NAME    = 24;
const CM_LAB_TUBE    = 3600;     // пробирка восстанавливается час…
const CM_LAB_FASTER  = 300;      // …минус 5 минут за уровень скорости
const CM_LAB_BURST   = 20;       // вспышка — БОЛЬШЕ стольких заражений в чате…
const CM_LAB_BURST_IN = 600;     // …за 10 минут; столько же после неё можно ввести карантин

const CM_LAB_MUT = [1, 2, 3, 5, 8, 12, 17, 23, 30];

// Что прокачивают: ключ — он же столбец cm_lab. costs[0] — цена первого шага
// с уровня min; последний уровень — min + число цен.
const CM_LAB_UPS = [
    'contag' => ['cur' => 'mut', 'min' => 1, 'costs' => CM_LAB_MUT],
    'lethal' => ['cur' => 'mut', 'min' => 1, 'costs' => CM_LAB_MUT],
    'immun'  => ['cur' => 'mut', 'min' => 1, 'costs' => CM_LAB_MUT],
    'lab'    => ['cur' => 'coin', 'min' => 1, 'costs' => [150, 300, 500, 800, 1200, 1800, 2600, 3600, 5000]],
    'tubes'  => ['cur' => 'coin', 'min' => 3, 'costs' => [200, 400, 800, 1400, 2200, 3200, 4500]],
    'speed'  => ['cur' => 'coin', 'min' => 0, 'costs' => [150, 300, 500, 800, 1200, 1800, 2600, 3600]],
];

const CM_LAB_INTS = ['contag', 'lethal', 'immun', 'lab', 'tubes', 'speed', 'muts', 'kills', 'hits', 'deaths', 'off_at'];

function cm_lab_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_lab LIMIT 1');
        $pdo->query('SELECT 1 FROM cm_lab_ill LIMIT 1');
    } catch (PDOException $e) {
        return false;
    }
    return cm_ready_coins($pdo);
}

function cm_need_lab(array $ctx): bool {
    if (cm_lab_ready($ctx['pdo'])) { return true; }
    cm_reply($ctx, cm_t('not_ready2'));
    return false;
}

// --------------------------------------------------------------------------
//  Числа игры
// --------------------------------------------------------------------------

function cm_lab_max(string $what): int {
    return CM_LAB_UPS[$what]['min'] + count(CM_LAB_UPS[$what]['costs']);
}

// Цена шага с уровня $lvl; null — уровень последний.
function cm_lab_cost(string $what, int $lvl): ?int {
    return CM_LAB_UPS[$what]['costs'][$lvl - CM_LAB_UPS[$what]['min']] ?? null;
}

// Шанс заразить пробиркой, %.
function cm_lab_p_hit(int $contag, int $immun): int {
    return max(10, min(95, 55 + 5 * ($contag - 1) - 4 * ($immun - 1)));
}

// Шанс умереть за всю болезнь, %.
function cm_lab_p_die(int $lethal, int $immun, int $lab): int {
    return max(3, min(85, 25 + 5 * ($lethal - 1) - 3 * ($immun - 1) - 2 * ($lab - 1)));
}

// Шанс умереть за $checks проверок из CM_LAB_CHECKS при шансе $p % за все,
// в миллионных: одна проверка — часовой шанс, все оставшиеся — риск на экране.
function cm_lab_p_part(int $p, int $checks): int {
    return (int)round((1 - pow(1 - $p / 100, $checks / CM_LAB_CHECKS)) * 1000000);
}

// Шанс заразиться ответом больному, в сотых долях процента; 0 — вирус ещё не
// передаётся. С каждой передачей от хозяина ($hop) — вдвое меньше.
function cm_lab_p_spread(int $contag, int $immun, int $hop): int {
    if ($contag < CM_LAB_CARRIER) { return 0; }
    $base = 100 * (6 + 2 * ($contag - CM_LAB_CARRIER) - ($immun - 1));
    return max(100, intdiv(max(0, $base), 1 << min(20, max(0, $hop))));
}

// Что даёт уровень — числом для экрана (смысл по ключу — в спеке).
function cm_lab_effect(string $what, int $lvl): int {
    if ($what === 'contag') { return cm_lab_p_hit($lvl, 1); }
    if ($what === 'lethal') { return cm_lab_p_die($lvl, 1, 1); }
    if ($what === 'immun') { return 4 * ($lvl - 1); }
    if ($what === 'lab') { return 2 * ($lvl - 1); }
    if ($what === 'speed') { return intdiv(cm_lab_tube_every($lvl), 60); }
    return $lvl;
}

function cm_lab_tube_every(int $speed): int {
    return CM_LAB_TUBE - CM_LAB_FASTER * $speed;
}

// --------------------------------------------------------------------------
//  Лаборатория человека
// --------------------------------------------------------------------------

function cm_lab_row(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT * FROM cm_lab WHERE user_id = :u');
    $st->execute([':u' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    $out = ['user_id' => $id, 'has' => (bool)$r, 'virus' => (string)($r['virus'] ?? ''), 'used' => (string)($r['used'] ?? '[]')];
    foreach (CM_LAB_INTS as $k) { $out[$k] = (int)($r[$k] ?? (CM_LAB_UPS[$k]['min'] ?? 0)); }
    return $out;
}

function cm_lab_ensure(PDO $pdo, int $id, int $now): array {
    $row = cm_lab_row($pdo, $id);
    if ($row['has']) { return $row; }
    try {
        $pdo->prepare('INSERT INTO cm_lab (user_id, created_at) VALUES (:u, :n)')->execute([':u' => $id, ':n' => $now]);
    } catch (PDOException $e) {
        // завелась параллельно
    }
    return cm_lab_row($pdo, $id);
}

// Название вируса; пока хозяин не назвал — «Штамм К-417», у каждого свой.
function cm_lab_virus(int $ownerId, string $name): string {
    if ($name !== '') { return $name; }
    $abc = ['А', 'Б', 'В', 'Г', 'К', 'М', 'Р', 'С', 'Т', 'Х', 'Э', 'Ю'];
    return 'Штамм ' . $abc[abs($ownerId) % 12] . '-' . (100 + intdiv(abs($ownerId), 12) % 900);
}

// Название без лишних пробелов; '' — не годится: длина, знаки, ссылка, мат.
function cm_lab_name(string $raw): string {
    $s = trim((string)preg_replace('~\s+~u', ' ', $raw));
    if (mb_strlen($s) < 2 || mb_strlen($s) > CM_LAB_NAME) { return ''; }
    if (!preg_match('~^[\p{L}\p{N} .,!?&\'’«»+-]+$~u', $s) || !preg_match('~\p{L}~u', $s)) { return ''; }
    if (cm_has_link(['text' => $s], []) || cm_has_mat($s, chat_filter_compile(CM_MAT_WORDS))) { return ''; }
    return $s;
}

function cm_lab_rename(PDO $pdo, int $id, string $raw, int $now): string {
    $name = cm_lab_name($raw);
    if ($name === '') { return 'name'; }
    cm_lab_ensure($pdo, $id, $now);
    $pdo->prepare('UPDATE cm_lab SET virus = :v WHERE user_id = :u')->execute([':v' => $name, ':u' => $id]);
    return '';
}

// Пробирки: сколько всего, сколько готово и когда поспеют остальные. Срок — от
// времени траты по нынешней скорости.
function cm_lab_tubes(array $row, int $now): array {
    $every = cm_lab_tube_every($row['speed']);
    $used = json_decode($row['used'], true);
    $used = array_values(array_filter(array_map('intval', is_array($used) ? $used : []), function ($t) use ($now, $every) {
        return $t + $every > $now;
    }));
    sort($used);
    $ready = array_map(function ($t) use ($every) { return $t + $every; }, $used);
    return ['cap' => $row['tubes'], 'free' => max(0, $row['tubes'] - count($used)), 'every' => $every,
            'ready' => $ready, 'used' => $used];
}

// Потратить пробирку: пробирки после траты или null — готовых нет. Условие на
// прежнее значение used: два нажатия подряд не потратят одну и ту же.
function cm_lab_tube_take(PDO $pdo, int $id, int $now): ?array {
    $up = $pdo->prepare('UPDATE cm_lab SET used = :v WHERE user_id = :u AND used = :old');
    for ($i = 0; $i < 5; $i++) {
        $row = cm_lab_row($pdo, $id);
        $t = cm_lab_tubes($row, $now);
        if ($t['free'] <= 0) { return null; }
        $next = json_encode(array_merge($t['used'], [$now]));
        $up->execute([':v' => $next, ':u' => $id, ':old' => $row['used']]);
        if ($up->rowCount() > 0) { return cm_lab_tubes(['used' => $next] + $row, $now); }
    }
    return null;
}

/**
 * Прокачать $what с уровня $from. '' — готово, иначе код отказа (спека). Трата и
 * уровень — под условием «уровень прежний и хватает»: повтор не купит дважды.
 */
function cm_lab_up(PDO $pdo, int $id, string $what, int $from, int $now): string {
    if (!isset(CM_LAB_UPS[$what])) { return 'act'; }
    $row = cm_lab_ensure($pdo, $id, $now);
    if ($row['off_at'] > 0) { return 'off'; }
    if ($row[$what] !== $from) { return 'level'; }
    $cost = cm_lab_cost($what, $from);
    if ($cost === null) { return 'max'; }
    if (CM_LAB_UPS[$what]['cur'] === 'mut') {
        if ($row['muts'] < $cost) { return 'poor'; }
        $st = $pdo->prepare("UPDATE cm_lab SET $what = $what + 1, muts = muts - :c WHERE user_id = :u AND $what = :l AND muts >= :c2");
        $st->execute([':c' => $cost, ':c2' => $cost, ':u' => $id, ':l' => $from]);
        return $st->rowCount() > 0 ? '' : 'level';
    }
    $pdo->beginTransaction();
    try {
        $err = '';
        $st = $pdo->prepare('UPDATE cm_coins SET coins = coins - :c WHERE user_id = :u AND coins >= :c2');
        $st->execute([':c' => $cost, ':c2' => $cost, ':u' => $id]);
        if ($st->rowCount() === 0) { $err = 'poor'; }
        if ($err === '') {
            $st = $pdo->prepare("UPDATE cm_lab SET $what = $what + 1 WHERE user_id = :u AND $what = :l");
            $st->execute([':u' => $id, ':l' => $from]);
            if ($st->rowCount() === 0) { $err = 'level'; }
        }
        if ($err === '') { $pdo->commit(); } else { $pdo->rollBack(); }
        return $err;
    } catch (PDOException $e) {
        $pdo->rollBack();
        throw $e;
    }
}

// Выйти из игры: болезни обрываются, и вернуться можно только через сутки —
// иначе выходом лечились бы.
function cm_lab_quit(PDO $pdo, int $id, int $now): string {
    cm_lab_ensure($pdo, $id, $now);
    $st = $pdo->prepare('UPDATE cm_lab SET off_at = :n WHERE user_id = :u AND off_at = 0');
    $st->execute([':n' => $now, ':u' => $id]);
    if ($st->rowCount() === 0) { return 'off'; }
    cm_lab_cure($pdo, $id);
    return '';
}

function cm_lab_join(PDO $pdo, int $id, int $now): string {
    $row = cm_lab_ensure($pdo, $id, $now);
    if ($row['off_at'] === 0) { return ''; }
    if ($row['off_at'] + CM_LAB_BACK > $now) { return 'wait'; }
    $pdo->prepare('UPDATE cm_lab SET off_at = 0 WHERE user_id = :u')->execute([':u' => $id]);
    return '';
}

// --------------------------------------------------------------------------
//  Болезни
// --------------------------------------------------------------------------

// Оборвать болезни человека без защиты от них: он умер от другого вируса или
// вышел из игры.
function cm_lab_cure(PDO $pdo, int $id): void {
    $pdo->prepare("UPDATE cm_lab_ill SET status = 'well', end_at = 0 WHERE user_id = :u AND status = 'ill'")->execute([':u' => $id]);
}

/**
 * Почему вирус $owner не возьмёт $victim: '' — возьмёт; own — свой; off — кто-то
 * из них вне игры; ill — уже болеет им; safe — защищён (до $until); full —
 * болеет тремя.
 */
function cm_lab_block(PDO $pdo, int $victim, int $owner, int $now, ?int &$until = null): string {
    $until = null;
    if ($victim === $owner) { return 'own'; }
    if (cm_lab_row($pdo, $victim)['off_at'] > 0 || cm_lab_row($pdo, $owner)['off_at'] > 0) { return 'off'; }
    $st = $pdo->prepare("SELECT owner_id, status, end_at FROM cm_lab_ill WHERE user_id = :u AND (status = 'ill' OR owner_id = :o)");
    $st->execute([':u' => $victim, ':o' => $owner]);
    $ill = 0;
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ($r['status'] === 'ill') {
            if ((int)$r['owner_id'] === $owner) { return 'ill'; }
            $ill++;
        } elseif ((int)$r['end_at'] + CM_LAB_SAFE > $now) {
            $until = (int)$r['end_at'] + CM_LAB_SAFE;
        }
    }
    if ($until !== null) { return 'safe'; }
    return $ill >= CM_LAB_MAX_ILL ? 'full' : '';
}

// Заболеть. false — опередили: этим вирусом уже болеет или защищён.
function cm_lab_infect(PDO $pdo, int $victim, int $owner, int $from, int $chatId, int $hop, int $now): bool {
    $p = [':u' => $victim, ':o' => $owner, ':f' => $from, ':c' => $chatId, ':h' => min(255, $hop), ':n' => $now, ':x' => $now + CM_LAB_HOUR];
    $up = $pdo->prepare("UPDATE cm_lab_ill SET from_id = :f, chat_id = :c, hop = :h, status = 'ill', checks = 0, at = :n,
        next_at = :x, end_at = 0, said = 1 WHERE user_id = :u AND owner_id = :o AND status <> 'ill' AND end_at <= :e");
    $up->execute($p + [':e' => $now - CM_LAB_SAFE]);
    if ($up->rowCount() === 0) {
        try {
            $pdo->prepare("INSERT INTO cm_lab_ill (user_id, owner_id, from_id, chat_id, hop, status, checks, at, next_at, end_at, said)
                VALUES (:u, :o, :f, :c, :h, 'ill', 0, :n, :x, 0, 1)")->execute($p);
        } catch (PDOException $e) {
            return false;
        }
    }
    $pdo->prepare('UPDATE cm_lab SET hits = hits + 1 WHERE user_id = :o')->execute([':o' => $owner]);
    return true;
}

/**
 * Созревшие проверки болезней: сколько прошло. Проверка занимается условием
 * «номер прежний», поэтому cron и экран одну и ту же не проведут дважды. Cron
 * стоял — пропущенные часы догоняются по одному.
 */
function cm_lab_checks(PDO $pdo, int $now, ?callable $rand = null): int {
    $st = $pdo->prepare("SELECT i.user_id, i.owner_id, i.checks, i.next_at, o.lethal, v.immun, v.lab
        FROM cm_lab_ill i LEFT JOIN cm_lab o ON o.user_id = i.owner_id LEFT JOIN cm_lab v ON v.user_id = i.user_id
        WHERE i.status = 'ill' AND i.next_at <= :n ORDER BY i.next_at, i.user_id, i.owner_id LIMIT 500");
    $claim = $pdo->prepare("UPDATE cm_lab_ill SET checks = checks + 1, next_at = :x
        WHERE user_id = :u AND owner_id = :o AND status = 'ill' AND checks = :c");
    $end = $pdo->prepare("UPDATE cm_lab_ill SET status = :s, end_at = :e, said = :d WHERE user_id = :u AND owner_id = :o AND status = 'ill'");
    $n = 0;
    for ($pass = 0; $pass < 40; $pass++) {
        $st->execute([':n' => $now]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        if (!$rows) { break; }
        foreach ($rows as $r) {
            $key = [':u' => (int)$r['user_id'], ':o' => (int)$r['owner_id']];
            $at = (int)$r['next_at'];
            $claim->execute($key + [':x' => $at + CM_LAB_HOUR, ':c' => (int)$r['checks']]);
            if ($claim->rowCount() === 0) { continue; }
            $n++;
            $p = cm_lab_p_part(cm_lab_p_die((int)($r['lethal'] ?? 1), (int)($r['immun'] ?? 1), (int)($r['lab'] ?? 1)), 1);
            if (cm_rand(['rand' => $rand], 1, 1000000) <= $p) {
                $end->execute($key + [':s' => 'died', ':e' => $at, ':d' => 0]);
                if ($end->rowCount() === 0) { continue; }
                $pdo->prepare('UPDATE cm_lab SET muts = muts + :m, kills = kills + 1 WHERE user_id = :o')
                    ->execute([':m' => cm_boost_mut($pdo, $key[':o']), ':o' => $key[':o']]);
                $pdo->prepare('UPDATE cm_lab SET deaths = deaths + 1 WHERE user_id = :u')->execute([':u' => $key[':u']]);
                cm_lab_cure($pdo, $key[':u']);
            } elseif ((int)$r['checks'] + 1 >= CM_LAB_CHECKS) {
                $end->execute($key + [':s' => 'well', ':e' => $at, ':d' => 1]);
            }
        }
    }
    return $n;
}

/**
 * Ответ на сообщение больного (cm_on_message): каждый его вирус с заразностью
 * от CM_LAB_CARRIER — бросок. Больше одного заражения за сообщение не бывает.
 * Таблиц ещё нет — молча мимо.
 */
function cm_lab_spread(array $ctx): void {
    $r = cm_reply_of($ctx['msg']);
    $f = is_array($r['from'] ?? null) ? $r['from'] : [];
    $sick = (int)($f['id'] ?? 0);
    $me = (int)$ctx['actor'];
    if ($sick <= 0 || $sick === $me || !empty($f['is_bot']) || is_array($r['sender_chat'] ?? null)) { return; }
    $pdo = $ctx['pdo'];
    $now = (int)$ctx['now'];
    if (!cm_section_on($ctx['chat'], CM_LAB_SECTION) || cm_lab_quar_until($ctx['chat'], $now) > 0) { return; }
    try {
        $st = $pdo->prepare("SELECT i.owner_id, i.hop, o.contag, o.virus FROM cm_lab_ill i JOIN cm_lab o ON o.user_id = i.owner_id
            WHERE i.user_id = :u AND i.status = 'ill' AND o.contag >= :c ORDER BY i.at, i.owner_id");
        $st->execute([':u' => $sick, ':c' => CM_LAB_CARRIER]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (PDOException $e) {
        return;
    }
    if (!$rows) { return; }
    $immun = cm_lab_row($pdo, $me)['immun'];
    foreach ($rows as $v) {
        $owner = (int)$v['owner_id'];
        $hop = (int)$v['hop'];
        if (cm_lab_block($pdo, $me, $owner, $now) !== '') { continue; }
        if (cm_rand($ctx, 1, 10000) > cm_lab_p_spread((int)$v['contag'], $immun, $hop)) { continue; }
        if (!cm_lab_infect($pdo, $me, $owner, $sick, (int)$ctx['chat']['chat_id'], $hop + 1, $now)) { continue; }
        cm_reply($ctx, cm_t('lab_caught', ['name' => cm_who_from($ctx['msg']['from']),
            'verb' => cm_lab_verb($pdo, $me, 'подхватил', 'подхватила'), 'virus' => cm_lab_virus($owner, (string)$v['virus']),
            'from' => cm_user_tag($pdo, $sick, cm_display_name($f)), 'owner' => cm_user_who($pdo, $owner, true)]));
        return;
    }
}

// --------------------------------------------------------------------------
//  Карантин
// --------------------------------------------------------------------------
// Пока он идёт, в этом чате никто никого не заражает — ни пробиркой, ни
// ответами; болезни текут дальше. Ввести его можно только после вспышки. Срок —
// в настройках чата (settings.quarantine, у каждого чата свой), вспышка
// считается по cm_lab_ill, поэтому миграции не нужно.

// До какого времени в чате карантин; 0 — карантина нет.
function cm_lab_quar_until(array $chat, int $now): int {
    $until = (int)($chat['settings']['quarantine'] ?? 0);
    return $until > $now ? $until : 0;
}

// Времена заражений в чате, по которым ещё может быть видна вспышка, по порядку.
function cm_lab_recent(PDO $pdo, int $chatId, int $now): array {
    $st = $pdo->prepare('SELECT at FROM cm_lab_ill WHERE chat_id = :c AND at > :t ORDER BY at');
    $st->execute([':c' => $chatId, ':t' => $now - 2 * CM_LAB_BURST_IN]);
    return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
}

// Была ли вспышка, после которой карантин ещё можно ввести: больше
// CM_LAB_BURST заражений за 10 минут, последнее из них — не раньше чем 10 минут
// назад. Без этого запаса возможность пропадала бы через секунды: первые
// заражения уже выпали бы из десяти минут.
function cm_lab_burst(array $recent, int $now): bool {
    for ($i = count($recent) - 1; $i >= CM_LAB_BURST; $i--) {
        if ($recent[$i] <= $now - CM_LAB_BURST_IN) { return false; }
        if ($recent[$i] - $recent[$i - CM_LAB_BURST] <= CM_LAB_BURST_IN) { return true; }
    }
    return false;
}

// Раз в минуту (cm_lab_tick): сказать о вспышке, пока карантин можно ввести.
// Не сразу при заражении: там толпа в одну секунду повторила бы объявление, а
// лимит сообщений чата мог его проглотить. Здесь оно одно, и не ушло — новая
// попытка через минуту. Пока вспышка тянется, повтор — не чаще чем раз в 20 минут.
function cm_lab_burst_tick(PDO $pdo, array $cfg, callable $send, int $now): void {
    $gap = 2 * CM_LAB_BURST_IN;
    $st = $pdo->query('SELECT chat_id FROM cm_lab_ill WHERE at > ' . ($now - $gap) . ' GROUP BY chat_id HAVING COUNT(*) > ' . CM_LAB_BURST);
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $chatId) {
        $chatId = (int)$chatId;
        if (!cm_lab_burst(cm_lab_recent($pdo, $chatId, $now), $now)) { continue; }
        $ctx = cm_tick_ctx($pdo, $cfg, $send, $chatId, $now);
        if ($ctx === null || !cm_is_ours($ctx['chat']) || !cm_section_on($ctx['chat'], CM_LAB_SECTION)
            || !cm_section_on($ctx['chat'], CM_LAB_QUAR_SECTION) || cm_lab_quar_until($ctx['chat'], $now) > 0
            || $ctx['chat']['settings']['burst_at'] > $now - $gap) { continue; }
        $id = cm_say($ctx, $chatId, cm_t('lab_burst', ['n' => CM_LAB_BURST]));
        if ($id <= 0) { continue; }
        cm_lab_keep($ctx, $id);
        // перечитать: пока сообщение уходило, админ мог поменять настройки
        $chat = cm_chat_row($pdo, $chatId) ?? $ctx['chat'];
        cm_settings_save($pdo, $chat, ['burst_at' => $now] + $chat['settings'], $now);
    }
}

// «карантин 2 часа» — ввести (после вспышки) или сменить срок идущего; без
// срока — сколько осталось или подсказка.
function cm_cmd_lab_quar(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $now = (int)$ctx['now'];
    $on = cm_lab_quar_until($ctx['chat'], $now);
    $args = trim((string)preg_replace('~^на\s+~iu', '', $cmd['args']));
    if ($args === '') {
        cm_reply($ctx, $on > 0 ? cm_t('lab_quar_left', ['left' => cm_wait_text($on - $now)]) : cm_t('lab_quar_how', ['n' => CM_LAB_BURST]));
        return;
    }
    $secs = cm_take_term($args);
    if ($secs === null || $secs <= 0 || trim($args) !== '') {
        cm_reply($ctx, cm_t('lab_quar_term'));
        return;
    }
    if ($on === 0 && !cm_lab_burst(cm_lab_recent($ctx['pdo'], (int)$ctx['chat']['chat_id'], $now), $now)) {
        cm_reply($ctx, cm_t('lab_quar_calm', ['n' => CM_LAB_BURST]));
        return;
    }
    cm_save($ctx, ['quarantine' => $now + $secs] + $ctx['chat']['settings']);
    cm_reply($ctx, cm_t('lab_quar_on', ['term' => cm_term_text($secs), 'until' => cm_date($now + $secs)]), false);
}

function cm_cmd_lab_quar_off(array $ctx, array $cmd): void {
    if (cm_lab_quar_until($ctx['chat'], (int)$ctx['now']) === 0) {
        cm_reply($ctx, cm_t('lab_quar_none'));
        return;
    }
    cm_save($ctx, ['quarantine' => 0] + $ctx['chat']['settings']);
    cm_reply($ctx, cm_t('lab_quar_off'), false);
}

// Раз в минуту (cm_games_tick): проверки болезней, вспышки и сводки смертей по чатам —
// когда самой старой неназванной смерти уже 10 минут.
function cm_lab_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_lab_ready($pdo)) { return 0; }
    $n = cm_lab_checks($pdo, $now);
    cm_lab_burst_tick($pdo, $cfg, $send, $now);
    $st = $pdo->query('SELECT chat_id FROM cm_lab_ill WHERE said = 0 GROUP BY chat_id HAVING MIN(end_at) <= ' . ($now - CM_LAB_DIGEST));
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $chatId) { cm_lab_digest($pdo, $cfg, $send, (int)$chatId, $now); }
    return $n;
}

function cm_lab_digest(PDO $pdo, array $cfg, callable $send, int $chatId, int $now): void {
    $st = $pdo->prepare('SELECT i.user_id, i.owner_id, o.virus FROM cm_lab_ill i LEFT JOIN cm_lab o ON o.user_id = i.owner_id
        WHERE i.said = 0 AND i.chat_id = :c ORDER BY i.end_at, i.user_id');
    $st->execute([':c' => $chatId]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $mark = $pdo->prepare('UPDATE cm_lab_ill SET said = 1 WHERE user_id = :u AND owner_id = :o');
    foreach ($rows as $r) { $mark->execute([':u' => (int)$r['user_id'], ':o' => (int)$r['owner_id']]); }
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $chatId, $now);
    if ($ctx === null || !$rows || !cm_is_ours($ctx['chat']) || !cm_section_on($ctx['chat'], CM_LAB_SECTION)) { return; }
    $lines = [];
    foreach (array_slice($rows, 0, CM_LAB_LINES) as $r) {
        $owner = (int)$r['owner_id'];
        $lines[] = cm_t('lab_dead_line', ['name' => cm_user_who($pdo, (int)$r['user_id'], true),
            'virus' => cm_lab_virus($owner, (string)$r['virus']), 'owner' => cm_user_who($pdo, $owner, true)]);
    }
    if (count($rows) > CM_LAB_LINES) { $lines[] = cm_t('lab_dead_more', ['n' => count($rows) - CM_LAB_LINES]); }
    cm_lab_keep($ctx, cm_say($ctx, $chatId, cm_t('lab_dead_head') . "\n" . implode("\n", $lines)));
}

// --------------------------------------------------------------------------
//  Команды
// --------------------------------------------------------------------------

function cm_lab_verb(PDO $pdo, int $id, string $m, string $f): string {
    $g = cm_profile_get($pdo, $id)['gender'];
    return $g === 'm' ? $m : ($g === 'f' ? $f : $m . '(а)');
}

// Сообщение игры живёт в чате час: минуты мало, чтобы его увидели, а насовсем
// таких слишком много. Автоудаление выключено — остаётся.
function cm_lab_keep(array $ctx, int $msgId): void {
    $chatId = (int)$ctx['chat']['chat_id'];
    if ($msgId <= 0 || $chatId >= 0 || empty($ctx['chat']['settings']['autodelete'])) { return; }
    cm_queue_add($ctx['pdo'], $chatId, $msgId, (int)$ctx['now'] + CM_LAB_KEEP);
}

function cm_lab_buttons(array $ctx): array {
    return ['buttons' => [[['text' => TG_PAGES['lab'][2], 'url' => tg_page_link((string)$ctx['bot'], 'lab')]]]];
}

// «лаб» — карточка своей лаборатории и кнопка экрана.
function cm_cmd_lab(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $pdo = $ctx['pdo'];
    $me = (int)$ctx['actor'];
    $now = (int)$ctx['now'];
    $row = cm_lab_ensure($pdo, $me, $now);
    if ($row['off_at'] > 0) {
        cm_reply($ctx, cm_t('lab_off_me'));
        return;
    }
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : [];
    $t = cm_lab_tubes($row, $now);
    $sick = [];
    foreach (cm_lab_ills($pdo, $me, $row) as $i) {
        $sick[] = cm_t('lab_card_ill', ['virus' => $i['virus'], 'left' => cm_wait_text($i['until'] - $now), 'risk' => $i['risk']]);
    }
    $id = cm_reply($ctx, cm_t('lab_card', [
        'name' => cm_who_from($from), 'virus' => cm_lab_virus($me, $row['virus']),
        'contag' => $row['contag'], 'lethal' => $row['lethal'], 'immun' => $row['immun'], 'lab' => $row['lab'],
        'free' => $t['free'], 'cap' => $t['cap'],
        'next' => $t['ready'] ? cm_t('lab_card_next', ['left' => cm_wait_text($t['ready'][0] - $now)]) : '',
        'muts' => cm_num($row['muts']), 'coins' => cm_num(cm_coins_get($pdo, $me)['coins']),
        'sick' => $sick ? implode("\n", $sick) : cm_t('lab_card_well'),
        'hits' => cm_num($row['hits']), 'kills' => cm_num($row['kills']), 'deaths' => cm_num($row['deaths'])]),
        false, cm_lab_buttons($ctx));
    cm_lab_keep($ctx, $id);
}

// Писал ли человек в чаты сети за последние 7 дней и не вышел ли из всех.
function cm_lab_seen(array $ctx, int $id): bool {
    $st = $ctx['pdo']->prepare('SELECT MAX(last_seen) FROM cm_members WHERE user_id = :u AND left_at = 0
        AND chat_id IN (' . cm_in(cm_scope($ctx)) . ')');
    $st->execute([':u' => $id]);
    return (int)$st->fetchColumn() >= (int)$ctx['now'] - CM_LAB_SEEN;
}

// «заразить» того, кто вышел из игры: сообщение убрать, автору — почему, одной
// строкой на минуту и без упоминания вышедшего. Не удалилось (нет прав, старое)
// — просто ответ на него.
function cm_lab_drop(array $ctx, array $t): void {
    $res = ($ctx['send'])('deleteMessage', ['chat_id' => (int)$ctx['chat']['chat_id'], 'message_id' => (int)($ctx['msg']['message_id'] ?? 0)]);
    $err = cm_tg_error($res);
    if ($err === '') {
        // не ответом: сообщения уже нет, и в форуме ответ на него ушёл бы мимо темы
        cm_say($ctx, (int)$ctx['chat']['chat_id'], cm_t('lab_dropped', ['name' => $t['tag'], 'who' => cm_who_from($ctx['msg']['from'])]), ['temp' => true]);
        return;
    }
    if ($err === 'no_rights') { cm_rights_warn($ctx); }
    cm_reply($ctx, cm_t('lab_no_off', ['name' => $t['tag']]));
}

// «заразить» ответом или @ником. Пробирка тратится, только когда заразить
// можно; промах её тоже тратит. Вышедшего из игры проверяем первым: сообщение в
// его адрес убирается и в карантин, и от того, кто сам не играет.
function cm_cmd_lab_infect(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $args = $cmd['args'];
    $t = cm_need_target($ctx, $args);
    if ($t === null) { return; }
    $pdo = $ctx['pdo'];
    $me = (int)$ctx['actor'];
    $now = (int)$ctx['now'];
    $id = (int)$t['id'];
    if ($id !== $me && empty($t['chan']) && cm_lab_row($pdo, $id)['off_at'] > 0) {
        cm_lab_drop($ctx, $t);
        return;
    }
    $quar = cm_lab_quar_until($ctx['chat'], $now);
    if ($quar > 0) {
        cm_reply($ctx, cm_t('lab_quar_no', ['left' => cm_wait_text($quar - $now)]));
        return;
    }
    if (!empty($t['chan'])) {
        cm_reply($ctx, cm_t('lab_no_chan'));
        return;
    }
    if (cm_botlike($t) || $id === $me) {
        cm_reply($ctx, cm_t($id === $me ? 'lab_self' : 'target_bot'));
        return;
    }
    $row = cm_lab_ensure($pdo, $me, $now);
    if ($row['off_at'] > 0) {
        cm_reply($ctx, cm_t('lab_off_me'));
        return;
    }
    $until = null;
    $why = cm_lab_block($pdo, $id, $me, $now, $until);
    if ($why === '' && !cm_lab_seen($ctx, $id)) { $why = 'gone'; }
    if ($why !== '') {
        cm_reply($ctx, cm_t('lab_no_' . $why, ['name' => $t['tag'], 'left' => $until === null ? '' : cm_wait_text($until - $now)]));
        return;
    }
    $tubes = cm_lab_tube_take($pdo, $me, $now);
    if ($tubes === null) {
        $ready = cm_lab_tubes($row, $now)['ready'];
        cm_reply($ctx, cm_t('lab_no_tube', ['left' => cm_wait_text(($ready[0] ?? $now) - $now)]));
        return;
    }
    $p = cm_lab_p_hit($row['contag'], cm_lab_row($pdo, $id)['immun']);
    $say = ['name' => cm_who_from($ctx['msg']['from']), 'virus' => cm_lab_virus($me, $row['virus']), 'p' => $p,
            'free' => $tubes['free'], 'cap' => $tubes['cap']];
    if (cm_rand($ctx, 1, 100) > $p || !cm_lab_infect($pdo, $id, $me, $me, (int)$ctx['chat']['chat_id'], 0, $now)) {
        cm_reply($ctx, cm_t('lab_miss', $say + ['to' => $t['tag']]));
        return;
    }
    cm_lab_keep($ctx, cm_reply($ctx, cm_t('lab_hit', $say + ['to' => $t['who'],
        'verb' => cm_lab_verb($pdo, $me, 'заразил', 'заразила')]), false));
}

function cm_cmd_lab_name(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $raw = trim($cmd['args'] . ' ' . $cmd['body']);
    $err = cm_lab_rename($ctx['pdo'], (int)$ctx['actor'], $raw, (int)$ctx['now']);
    cm_reply($ctx, $err === '' ? cm_t('lab_named', ['virus' => cm_lab_name($raw)]) : cm_t('lab_name_bad'));
}

// «топ лаб» — чьи вирусы убили больше, по всем чатам; ники тихие.
function cm_cmd_lab_top(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $pdo = $ctx['pdo'];
    $lines = [];
    foreach (cm_lab_top($pdo, 0, CM_LAB_LINES) as $r) {
        $lines[] = cm_t('lab_top_line', ['n' => $r['n'], 'name' => cm_user_who($pdo, $r['id'], true), 'virus' => $r['virus'],
            'kills' => cm_num($r['kills']) . ' ' . cm_plural($r['kills'], ['смерть', 'смерти', 'смертей']),
            'hits' => cm_num($r['hits']) . ' ' . cm_plural($r['hits'], ['заражение', 'заражения', 'заражений'])]);
    }
    $text = $lines ? cm_t('lab_top_head') . "\n" . implode("\n", $lines) : cm_t('lab_top_empty');
    cm_lab_keep($ctx, cm_reply($ctx, $text, false, cm_lab_buttons($ctx)));
}

function cm_cmd_lab_quit(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $err = cm_lab_quit($ctx['pdo'], (int)$ctx['actor'], (int)$ctx['now']);
    cm_reply($ctx, cm_t($err === '' ? 'lab_quit' : 'lab_off_me'));
}

function cm_cmd_lab_join(array $ctx, array $cmd): void {
    if (!cm_need_lab($ctx)) { return; }
    $pdo = $ctx['pdo'];
    $me = (int)$ctx['actor'];
    if (cm_lab_join($pdo, $me, (int)$ctx['now']) === '') {
        cm_reply($ctx, cm_t('lab_join'), true, cm_lab_buttons($ctx));
        return;
    }
    cm_reply($ctx, cm_t('lab_join_wait', ['left' => cm_wait_text(cm_lab_row($pdo, $me)['off_at'] + CM_LAB_BACK - (int)$ctx['now'])]));
}

// --------------------------------------------------------------------------
//  Экран (api/cm_lab.php)
// --------------------------------------------------------------------------

// id → имя из cm_users одним запросом; незнакомый — «id123».
function cm_lab_names(PDO $pdo, array $ids): array {
    $out = [];
    foreach ($ids as $id) { $out[(int)$id] = 'id' . (int)$id; }
    if (!$out) { return $out; }
    $st = $pdo->query('SELECT user_id, name FROM cm_users WHERE user_id IN (' . cm_in(array_keys($out)) . ')');
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ((string)$r['name'] !== '') { $out[(int)$r['user_id']] = (string)$r['name']; }
    }
    return $out;
}

// Болезни человека ($row — его лаборатория): чем, от кого, сколько осталось и
// какой риск умереть за оставшиеся проверки.
function cm_lab_ills(PDO $pdo, int $id, array $row): array {
    $st = $pdo->prepare("SELECT i.owner_id, i.from_id, i.at, i.next_at, i.checks, o.virus, o.lethal
        FROM cm_lab_ill i LEFT JOIN cm_lab o ON o.user_id = i.owner_id
        WHERE i.user_id = :u AND i.status = 'ill' ORDER BY i.at, i.owner_id");
    $st->execute([':u' => $id]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $names = cm_lab_names($pdo, array_merge(array_column($rows, 'owner_id'), array_column($rows, 'from_id')));
    $out = [];
    foreach ($rows as $r) {
        $owner = (int)$r['owner_id'];
        $left = max(1, CM_LAB_CHECKS - (int)$r['checks']);
        $p = cm_lab_p_die((int)($r['lethal'] ?? 1), $row['immun'], $row['lab']);
        $out[] = ['virus' => cm_lab_virus($owner, (string)$r['virus']), 'owner' => $names[$owner],
                  'from' => (int)$r['from_id'] === $owner ? null : $names[(int)$r['from_id']],
                  'since' => (int)$r['at'], 'until' => (int)$r['next_at'] + CM_LAB_HOUR * ($left - 1), 'check' => (int)$r['next_at'],
                  'left' => $left, 'risk' => (int)round(cm_lab_p_part($p, $left) / 10000)];
    }
    return $out;
}

function cm_lab_top(PDO $pdo, int $me, int $limit): array {
    $rows = $pdo->query('SELECT user_id, virus, kills, hits FROM cm_lab WHERE kills > 0 ORDER BY kills DESC, hits DESC, user_id LIMIT ' . $limit)
        ->fetchAll(PDO::FETCH_ASSOC);
    $names = cm_lab_names($pdo, array_column($rows, 'user_id'));
    $out = [];
    foreach ($rows as $i => $r) {
        $id = (int)$r['user_id'];
        $out[] = ['n' => $i + 1, 'id' => $id, 'name' => $names[$id], 'virus' => cm_lab_virus($id, (string)$r['virus']),
                  'kills' => (int)$r['kills'], 'hits' => (int)$r['hits'], 'me' => $id === $me];
    }
    return $out;
}

function cm_lab_victims(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT user_id, from_id, status, checks, at, next_at, hop FROM cm_lab_ill
        WHERE owner_id = :o ORDER BY at DESC, user_id LIMIT ' . CM_LAB_VICTIMS);
    $st->execute([':o' => $id]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $names = cm_lab_names($pdo, array_merge(array_column($rows, 'user_id'), array_column($rows, 'from_id')));
    $out = [];
    foreach ($rows as $r) {
        $out[] = ['name' => $names[(int)$r['user_id']], 'status' => (string)$r['status'], 'at' => (int)$r['at'],
                  'until' => $r['status'] === 'ill' ? (int)$r['next_at'] + CM_LAB_HOUR * max(0, CM_LAB_CHECKS - 1 - (int)$r['checks']) : null,
                  'hop' => (int)$r['hop'], 'from' => (int)$r['from_id'] === $id ? null : $names[(int)$r['from_id']]];
    }
    return $out;
}

function cm_lab_place(PDO $pdo, array $row): ?array {
    if ($row['kills'] <= 0) { return null; }
    $st = $pdo->prepare('SELECT COUNT(*) FROM cm_lab WHERE kills > :k
        OR (kills = :k2 AND (hits > :h OR (hits = :h2 AND user_id < :u)))');
    $st->execute([':k' => $row['kills'], ':k2' => $row['kills'], ':h' => $row['hits'], ':h2' => $row['hits'], ':u' => $row['user_id']]);
    return ['n' => (int)$st->fetchColumn() + 1, 'kills' => $row['kills']];
}

// Состояние экрана — контракт в спеке.
function cm_lab_state(PDO $pdo, int $id, string $name, int $now): array {
    $row = cm_lab_ensure($pdo, $id, $now);
    $w = cm_coins_get($pdo, $id);
    $ups = [];
    foreach (CM_LAB_UPS as $k => $u) {
        $cost = cm_lab_cost($k, $row[$k]);
        $ups[$k] = ['lvl' => $row[$k], 'max' => cm_lab_max($k), 'cur' => $u['cur'], 'cost' => $cost,
                    'now' => cm_lab_effect($k, $row[$k]), 'next' => $cost === null ? null : cm_lab_effect($k, $row[$k] + 1)];
    }
    $t = cm_lab_tubes($row, $now);
    unset($t['used']);
    $top = array_map(function ($r) { unset($r['id']); return $r; }, cm_lab_top($pdo, $id, CM_LAB_TOP));
    $st = $pdo->prepare("SELECT COUNT(*) FROM cm_lab_ill WHERE owner_id = :o AND status = 'ill'");
    $st->execute([':o' => $id]);
    $farmAt = $w['farm_at'] + CM_FARM_EVERY;
    $c = $row['contag'];
    return ['ok' => true, 'now' => $now, 'me' => ['id' => $id, 'name' => $name],
        'off' => $row['off_at'] > 0, 'back' => $row['off_at'] > 0 ? $row['off_at'] + CM_LAB_BACK : null,
        'virus' => cm_lab_virus($id, $row['virus']), 'named' => $row['virus'] !== '',
        'muts' => $row['muts'], 'coins' => $w['coins'], 'boost' => cm_boost_mut($pdo, $id), 'farm' => ['ready' => $farmAt <= $now, 'at' => $farmAt],
        'ups' => $ups, 'tubes' => $t,
        'carrier' => ['from' => CM_LAB_CARRIER, 'on' => $c >= CM_LAB_CARRIER, 'chance' => intdiv(cm_lab_p_spread($c, 1, 0), 100),
            'next' => $c >= cm_lab_max('contag') ? null : intdiv(cm_lab_p_spread($c + 1, 1, 0), 100)],
        'ills' => cm_lab_ills($pdo, $id, $row), 'victims' => cm_lab_victims($pdo, $id), 'sick' => (int)$st->fetchColumn(),
        'stats' => ['hits' => $row['hits'], 'kills' => $row['kills'], 'deaths' => $row['deaths']],
        'top' => $top, 'place' => cm_lab_place($pdo, $row)];
}

// Действие экрана: [код отказа или '', добавка к ответу].
function cm_lab_do(PDO $pdo, int $id, array $body, int $now, ?callable $rand = null): array {
    $act = $body['act'] ?? null;
    if ($act === 'up') {
        $what = $body['what'] ?? null;
        $from = $body['from'] ?? null;
        return [is_string($what) && is_int($from) ? cm_lab_up($pdo, $id, $what, $from, $now) : 'act', []];
    }
    if ($act === 'name') {
        return [is_string($body['name'] ?? null) ? cm_lab_rename($pdo, $id, $body['name'], $now) : 'name', []];
    }
    if ($act === 'farm') {
        $got = cm_farm_take($pdo, $id, $now, cm_rand(['rand' => $rand], 0, 1000000));
        return $got > 0 ? ['', ['got' => $got]] : ['wait', []];
    }
    if ($act === 'quit') { return [cm_lab_quit($pdo, $id, $now), []]; }
    if ($act === 'join') { return [cm_lab_join($pdo, $id, $now), []]; }
    return ['act', []];
}
