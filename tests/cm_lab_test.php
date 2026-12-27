<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/giveaway.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/../public_html/api/cm_lab.php';
require __DIR__ . '/cm_helpers.php';

// «Лаборатория»: api/lib/cm/lab.php, api/cm_lab.php, таблицы cm_lab и cm_lab_ill
// (docs/migrations/2026-12-21-cm-lab.sql).

const LB_LIVE = 1000000;   // бросок проверки: выжил
const LB_DIE  = 1;         // умер

function lb_pdo(): PDO {
    $pdo = cm_test_pdo();
    foreach ([[7, 'vasya', 'Вася'], [8, 'petya', 'Петя'], [9, 'kolya', 'Коля'], [10, 'anya', 'Аня'], [11, 'dima', 'Дима']] as $p) {
        cm_person($pdo, $p[0], $p[1], $p[2]);
        cm_member_touch($pdo, CM_CHAT, $p[0], CM_NOW);
    }
    return $pdo;
}

function lb_reply(int $to, string $name = 'Петя', array $extra = []): array {
    return ['reply_to_message' => $extra + ['message_id' => 70, 'from' => ['id' => $to, 'first_name' => $name]]];
}

function lb_run(PDO $pdo, array &$log, int $actor, string $text, array $extra = [], int $now = CM_NOW, ?callable $rand = null): bool {
    $ctx = cm_ctx_for($pdo, $log, $actor, $text, $extra, [], $now);
    if ($rand !== null) { $ctx['rand'] = $rand; }
    return cm_run_command($ctx, cm_parse($text, CM_BOT));
}

function lb_set(PDO $pdo, int $id, array $f): void {
    cm_lab_ensure($pdo, $id, CM_NOW);
    foreach ($f as $k => $v) { $pdo->prepare("UPDATE cm_lab SET $k = :v WHERE user_id = :u")->execute([':v' => $v, ':u' => $id]); }
}

function lb_ill(PDO $pdo, int $victim, int $owner): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_lab_ill WHERE user_id = :u AND owner_id = :o');
    $st->execute([':u' => $victim, ':o' => $owner]);
    return $st->fetch(PDO::FETCH_ASSOC) ?: null;
}

function lb_rand(int $v): callable {
    return function (int $min, int $max) use ($v): int { return $v; };
}

function lb_api(PDO $pdo, int $uid, array $body, int $now = CM_NOW, ?callable $rand = null): array {
    return cm_lab_api($pdo, $body, ['id' => $uid, 'first_name' => 'U' . $uid], $now, function () { return true; }, $rand ?? lb_rand(LB_LIVE));
}

test('шансы: старт, потолки и спека', function () {
    assert_eq(55, cm_lab_p_hit(1, 1));
    assert_eq(95, cm_lab_p_hit(10, 1), 'не больше 95');
    assert_eq(64, cm_lab_p_hit(10, 10));
    assert_eq(19, cm_lab_p_hit(1, 10));
    assert_eq(25, cm_lab_p_die(1, 1, 1));
    assert_eq(70, cm_lab_p_die(10, 1, 1));
    assert_eq(25, cm_lab_p_die(10, 10, 10));
    assert_eq(3, cm_lab_p_die(1, 10, 10), 'не меньше 3');
    foreach ([3, 25, 70, 85] as $p) {
        $hour = cm_lab_p_part($p, 1) / 1000000;
        assert_true(abs((1 - pow(1 - $hour, 6)) * 100 - $p) < 0.01, "шесть часовых проверок вместе — $p%");
        assert_eq($p, (int)round(cm_lab_p_part($p, 6) / 10000));
    }
    assert_eq(0, cm_lab_p_spread(3, 1, 0), 'до 4 уровня не ходит сам');
    assert_eq(600, cm_lab_p_spread(4, 1, 0));
    assert_eq(1800, cm_lab_p_spread(10, 1, 0));
    assert_eq(900, cm_lab_p_spread(10, 1, 1), 'передача вдвое слабее');
    assert_eq(450, cm_lab_p_spread(10, 1, 2));
    assert_eq(900, cm_lab_p_spread(10, 10, 0), 'иммунитет снижает');
    assert_eq(100, cm_lab_p_spread(4, 10, 9), 'не меньше 1%');
});

test('цены: по таблице, последний уровень — null', function () {
    assert_eq([10, 10, 10, 10, 10, 8], array_map('cm_lab_max', array_keys(CM_LAB_UPS)));
    assert_eq([1, 30, null], [cm_lab_cost('contag', 1), cm_lab_cost('contag', 9), cm_lab_cost('contag', 10)]);
    assert_eq([200, 4500, null], [cm_lab_cost('tubes', 3), cm_lab_cost('tubes', 9), cm_lab_cost('tubes', 10)]);
    assert_eq([150, 3600, null], [cm_lab_cost('speed', 0), cm_lab_cost('speed', 7), cm_lab_cost('speed', 8)]);
    assert_eq([3600, 1200], [cm_lab_tube_every(0), cm_lab_tube_every(8)], 'от часа до 20 минут');
});

test('«заразить» ответом: болезнь, пробирка, сообщение на час', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_set($pdo, 7, ['virus' => 'Чумка']);
    assert_eq(true, lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, lb_rand(55)));
    assert_eq("🦠 U7 заразил(а) Петя вирусом «Чумка»!\nБолезнь — 6 часов, раз в час проверка, выживет ли. Пробирок осталось: 2 из 3.", cm_last_text($log));
    $i = lb_ill($pdo, 8, 7);
    assert_eq(['ill', 0, 0, CM_NOW, CM_NOW + 3600, 7], [$i['status'], (int)$i['checks'], (int)$i['hop'], (int)$i['at'], (int)$i['next_at'], (int)$i['from_id']]);
    assert_eq([1, 0], [cm_lab_row($pdo, 7)['hits'], cm_lab_row($pdo, 7)['kills']]);
    assert_eq(CM_NOW + CM_LAB_KEEP, (int)$pdo->query('SELECT delete_at FROM cm_queue')->fetchColumn(), 'сообщение живёт час');
    assert_eq(true, lb_run($pdo, $log, 7, 'заразить', lb_reply(8)));
    assert_eq('Петя уже болеет вашим вирусом.', cm_last_text($log));
    assert_eq(2, cm_lab_tubes(cm_lab_row($pdo, 7), CM_NOW)['free'], 'на отказ пробирка не тратится');
});

test('промах тратит пробирку; кончились — ждать свою, каждая поспевает отдельно', function () {
    $pdo = lb_pdo();
    $log = [];
    $miss = lb_rand(56);
    assert_eq(true, lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, $miss));
    assert_eq(true, strpos(cm_last_text($log), '💨 Петя: иммунитет справился') === 0, cm_last_text($log));
    assert_eq(true, strpos(cm_last_text($log), 'Шанс был 55%. Пробирок осталось: 2 из 3.') !== false);
    assert_eq(null, lb_ill($pdo, 8, 7));
    lb_run($pdo, $log, 7, 'заразить @petya', [], CM_NOW + 600, $miss);
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW + 1200, $miss);
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW + 1800, $miss);
    assert_eq('🧫 Пробирок нет: следующая через 30 мин. Больше и быстрее — в «лаборатории».', cm_last_text($log));
    $row = cm_lab_row($pdo, 7);
    assert_eq([0, 1, 2, 3], array_map(function ($t) use ($row) { return cm_lab_tubes($row, CM_NOW + $t)['free']; }, [3599, 3600, 4200, 4800]));
    lb_set($pdo, 7, ['speed' => 8]);
    assert_eq(1, cm_lab_tubes(cm_lab_row($pdo, 7), CM_NOW + 1200)['free'], 'скорость ускоряет и уже потраченные');
});

test('кого не заразить: себя, бота, канал, давно молчащего, вышедшего, больного тремя', function () {
    $pdo = lb_pdo();
    $log = [];
    $hit = lb_rand(1);
    lb_run($pdo, $log, 7, 'заразить', lb_reply(7, 'Вася'), CM_NOW, $hit);
    assert_eq(cm_t('lab_self'), cm_last_text($log));
    lb_run($pdo, $log, 7, 'заразить', ['reply_to_message' => ['message_id' => 5, 'from' => ['id' => 555, 'is_bot' => true, 'first_name' => 'Бот']]], CM_NOW, $hit);
    assert_eq(cm_t('target_bot'), cm_last_text($log));
    lb_run($pdo, $log, 7, 'заразить', lb_reply(136817688, 'Channel', ['sender_chat' => ['id' => -100500, 'type' => 'channel']]), CM_NOW, $hit);
    assert_eq(cm_t('lab_no_chan'), cm_last_text($log));
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW + CM_LAB_SEEN + 1, $hit);
    assert_eq(true, strpos(cm_last_text($log), 'давно не писал') !== false);
    lb_run($pdo, $log, 9, '-лаборатория');
    assert_eq(cm_t('lab_quit'), cm_last_text($log));
    lb_run($pdo, $log, 7, 'заразить', lb_reply(9, 'Коля'), CM_NOW, $hit);
    assert_eq('🚫 U7, Коля не играет в лабораторию — сообщение удалено.', cm_last_text($log));
    lb_run($pdo, $log, 9, 'заразить', lb_reply(8), CM_NOW, $hit);
    assert_eq(cm_t('lab_off_me'), cm_last_text($log), 'вышедший и сам не заражает');
    foreach ([9001, 9002, 9003] as $o) {
        cm_lab_ensure($pdo, $o, CM_NOW);
        assert_eq(true, cm_lab_infect($pdo, 8, $o, $o, CM_CHAT, 0, CM_NOW));
    }
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, $hit);
    assert_eq(true, strpos(cm_last_text($log), 'тремя вирусами') !== false);
    assert_eq(3, cm_lab_tubes(cm_lab_row($pdo, 7), CM_NOW)['free'], 'ни одной пробирки не потрачено');
});

test('болезнь: шесть проверок пережил — здоров и 4 часа защищён от этого вируса', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, lb_rand(1));
    $live = lb_rand(LB_LIVE);
    assert_eq(0, cm_lab_checks($pdo, CM_NOW + 3599, $live));
    assert_eq(1, cm_lab_checks($pdo, CM_NOW + 3600, $live));
    assert_eq(0, cm_lab_checks($pdo, CM_NOW + 3601, $live), 'одна проверка в час');
    assert_eq(4, cm_lab_checks($pdo, CM_NOW + 5 * 3600, $live), 'cron стоял — часы догоняются');
    assert_eq('ill', lb_ill($pdo, 8, 7)['status']);
    assert_eq(1, cm_lab_checks($pdo, CM_NOW + 6 * 3600, $live));
    $i = lb_ill($pdo, 8, 7);
    assert_eq(['well', CM_NOW + 6 * 3600, 1], [$i['status'], (int)$i['end_at'], (int)$i['said']]);
    assert_eq([0, 0], [cm_lab_row($pdo, 7)['kills'], cm_lab_row($pdo, 7)['muts']]);
    cm_member_touch($pdo, CM_CHAT, 8, CM_NOW + 7 * 3600);
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW + 7 * 3600, lb_rand(1));
    assert_eq('Петя под защитой от вашего вируса: ещё 3 ч.', cm_last_text($log));
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW + 10 * 3600, lb_rand(1));
    assert_eq('ill', lb_ill($pdo, 8, 7)['status'], 'через 4 часа — снова можно');
    assert_eq(2, cm_lab_row($pdo, 7)['hits']);
});

test('смерть: +1 мутация хозяину, тем же вирусом 4 часа нельзя, другими — сразу', function () {
    $pdo = lb_pdo();
    $log = [];
    cm_lab_ensure($pdo, 8, CM_NOW);
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, lb_rand(1));
    lb_run($pdo, $log, 9, 'заразить', lb_reply(8), CM_NOW + 60, lb_rand(1));
    assert_eq(1, cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_DIE)));
    assert_eq([1, 1, 1], [cm_lab_row($pdo, 7)['muts'], cm_lab_row($pdo, 7)['kills'], cm_lab_row($pdo, 8)['deaths']]);
    assert_eq([0, 0], [cm_lab_row($pdo, 9)['muts'], cm_lab_row($pdo, 9)['kills']], 'мутация — только тому, чей вирус убил');
    assert_eq(['died', 'well'], [lb_ill($pdo, 8, 7)['status'], lb_ill($pdo, 8, 9)['status']], 'смерть обрывает остальные болезни');
    $t = CM_NOW + 3700;
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), $t, lb_rand(1));
    assert_eq(true, strpos(cm_last_text($log), 'под защитой') !== false);
    assert_eq('', cm_lab_block($pdo, 8, 9, $t), 'другим вирусом — можно сразу');
    assert_eq('', cm_lab_block($pdo, 8, 10, $t));
    assert_eq('', cm_lab_block($pdo, 8, 7, CM_NOW + 3600 + CM_LAB_SAFE));
    assert_eq(0, cm_lab_checks($pdo, $t, lb_rand(LB_DIE)), 'второй раз не умирают');
});

test('множитель мутаций — свой, не монет; смертей в топе — одна', function () {
    $pdo = lb_pdo();
    $log = [];
    $pdo->exec('INSERT INTO cm_coins (user_id, boost, boost_mut) VALUES (7, 1, 2), (9, 3, 1)');
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, lb_rand(1));
    lb_run($pdo, $log, 9, 'заразить', lb_reply(10, 'Аня'), CM_NOW, lb_rand(1));
    assert_eq(2, cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_DIE)));
    assert_eq([2, 1], [cm_lab_row($pdo, 7)['muts'], cm_lab_row($pdo, 7)['kills']]);
    assert_eq([1, 1], [cm_lab_row($pdo, 9)['muts'], cm_lab_row($pdo, 9)['kills']], 'остальным — по одной');
    [$code, $s] = lb_api($pdo, 7, ['act' => 'farm'], CM_NOW + 3700, lb_rand(1000000));
    assert_eq([200, 160, 160, 2], [$code, $s['got'], $s['coins'], $s['boost']], 'монеты — без множителя мутаций');
    $s = lb_api($pdo, 9, ['act' => 'farm'], CM_NOW + 3700, lb_rand(1000000))[1];
    assert_eq([480, 1], [$s['got'], $s['boost']], 'и наоборот');
});

test('множитель мутаций: столбца ещё нет — общий с монетами', function () {
    $pdo = lb_pdo();
    $pdo->exec('DROP TABLE cm_coins');
    $pdo->exec('CREATE TABLE cm_coins (user_id INTEGER PRIMARY KEY, coins INTEGER NOT NULL DEFAULT 0, farms INTEGER NOT NULL DEFAULT 0,
        farm_at INTEGER NOT NULL DEFAULT 0, boost INTEGER NOT NULL DEFAULT 1)');
    $pdo->exec('INSERT INTO cm_coins (user_id, boost) VALUES (7, 2)');
    assert_eq([2, 1], [cm_boost_mut($pdo, 7), cm_boost_mut($pdo, 8)]);
});

test('проверка — по часовому шансу; прокачка помогает во время болезни', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, lb_rand(1));
    $edge = cm_lab_p_part(25, 1);
    assert_true($edge > 46000 && $edge < 48000, "в час около 4,7%, а не $edge");
    lb_set($pdo, 8, ['immun' => 10, 'lab' => 10]);
    cm_lab_checks($pdo, CM_NOW + 3600, lb_rand($edge));
    assert_eq('ill', lb_ill($pdo, 8, 7)['status'], 'с иммунитетом тот же бросок пережил');
    lb_set($pdo, 8, ['immun' => 1, 'lab' => 1]);
    cm_lab_checks($pdo, CM_NOW + 7200, lb_rand($edge));
    assert_eq('died', lb_ill($pdo, 8, 7)['status']);
});

test('переносчик: ответ больному заражает, передача слабеет, хозяин мутацию получит', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_set($pdo, 7, ['virus' => 'Чумка', 'contag' => 10]);
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW, lb_rand(1));
    $n = count(cm_calls($log, 'sendMessage'));
    $spread = function (int $who, int $to, string $name, int $roll, array $extra = []) use ($pdo, &$log): void {
        $ctx = cm_ctx_for($pdo, $log, $who, 'привет', $extra + lb_reply($to, $name));
        $ctx['rand'] = lb_rand($roll);
        cm_lab_spread($ctx);
    };
    $spread(9, 8, 'Петя', 1801);
    assert_eq(null, lb_ill($pdo, 9, 7), 'не повезло вирусу');
    $spread(7, 8, 'Петя', 1);
    assert_eq(null, lb_ill($pdo, 7, 7), 'свой вирус хозяина не берёт');
    $spread(9, 8, 'Петя', 1800);
    $i = lb_ill($pdo, 9, 7);
    assert_eq(['ill', 1, 8], [$i['status'], (int)$i['hop'], (int)$i['from_id']]);
    assert_eq($n + 1, count(cm_calls($log, 'sendMessage')));
    assert_eq(true, strpos(cm_last_text($log), '🦠 U9 подхватил(а) «Чумка» от Петя') === 0, cm_last_text($log));
    $spread(10, 9, 'Коля', 901);
    assert_eq(null, lb_ill($pdo, 10, 7), 'вторая передача вдвое слабее');
    $spread(10, 9, 'Коля', 900);
    assert_eq(2, (int)lb_ill($pdo, 10, 7)['hop']);
    assert_eq(3, cm_lab_row($pdo, 7)['hits']);
    $spread(11, 10, 'Аня', 1, ['reply_to_message' => ['message_id' => 5, 'from' => ['id' => 10, 'is_bot' => true, 'first_name' => 'Бот']]]);
    assert_eq(null, lb_ill($pdo, 11, 7), 'бот не переносчик');
    cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_DIE));
    assert_eq(3, cm_lab_row($pdo, 7)['muts'], 'мутации идут хозяину вируса со всей цепочки');
});

test('переносчик: до 4 уровня вирус сам не ходит; выключенный раздел — тоже', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_set($pdo, 7, ['contag' => 3]);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    $go = function () use ($pdo, &$log): void {
        $ctx = cm_ctx_for($pdo, $log, 9, 'привет', lb_reply(8));
        $ctx['rand'] = lb_rand(1);
        cm_lab_spread($ctx);
    };
    $go();
    assert_eq(null, lb_ill($pdo, 9, 7));
    lb_set($pdo, 7, ['contag' => 4]);
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк лаборатория 6');
    $go();
    assert_eq(null, lb_ill($pdo, 9, 7), 'раздел выключен');
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк лаборатория 0');
    $go();
    assert_eq('ill', lb_ill($pdo, 9, 7)['status']);
});

test('роутер: ответ больному через cm_handle_update — бросок; правка — нет', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_set($pdo, 7, ['contag' => 10]);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    $send = cm_rec($log);
    $n = 0;
    for ($i = 0; $i < 400 && lb_ill($pdo, 9, 7) === null; $i++) {
        cm_handle_update($pdo, cm_cfg(), $send, ['edited_message' => cm_gmsg(9, 'слово ' . $i, lb_reply(8))], CM_NOW);
    }
    assert_eq(null, lb_ill($pdo, 9, 7), 'правкой не заразиться');
    for ($i = 0; $i < 400 && lb_ill($pdo, 9, 7) === null; $i++) {
        cm_handle_update($pdo, cm_cfg(), $send, ['message' => cm_gmsg(9, 'слово ' . $i, lb_reply(8))], CM_NOW);
        $n++;
    }
    assert_eq('ill', lb_ill($pdo, 9, 7)['status'], "за $n ответов при 18%");
});

test('сводка смертей: одна на чат, когда старшей 10 минут; живёт час', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_set($pdo, 7, ['virus' => 'Чумка']);
    foreach ([8, 9] as $v) { cm_lab_infect($pdo, $v, 7, 7, CM_CHAT, 0, CM_NOW); }
    cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_DIE));
    $send = cm_rec($log);
    cm_lab_tick($pdo, cm_cfg(), $send, CM_NOW + 3600 + 599);
    assert_eq(0, count(cm_calls($log, 'sendMessage')));
    cm_lab_tick($pdo, cm_cfg(), $send, CM_NOW + 3600 + 600);
    assert_eq("☠️ Сводка лаборатории\n• Петя — «Чумка», Вася +1 🧬\n• Коля — «Чумка», Вася +1 🧬", cm_last_text($log));
    $sent = cm_calls($log, 'sendMessage');
    assert_eq(false, in_array('text_mention', array_column($sent[0][1]['entities'] ?? [], 'type'), true), 'никого не будит');
    cm_lab_tick($pdo, cm_cfg(), $send, CM_NOW + 3600 + 1300);
    assert_eq(1, count(cm_calls($log, 'sendMessage')), 'второй раз не повторяется');
    assert_eq(CM_NOW + 4200 + CM_LAB_KEEP, (int)$pdo->query('SELECT delete_at FROM cm_queue')->fetchColumn());
});

test('сводка: длинная режется до 10 имён; выключенный раздел — без сообщения', function () {
    $pdo = lb_pdo();
    $log = [];
    cm_lab_ensure($pdo, 7, CM_NOW);
    for ($i = 100; $i < 113; $i++) { cm_lab_infect($pdo, $i, 7, 7, CM_CHAT, 0, CM_NOW); }
    cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_DIE));
    cm_lab_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 5000);
    assert_eq(12, substr_count(cm_last_text($log), "\n") + 1, 'заголовок, 10 имён и «ещё»');
    assert_eq(true, strpos(cm_last_text($log), '…и ещё 3') !== false);
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк лаборатория 6');
    cm_lab_infect($pdo, 200, 7, 7, CM_CHAT, 0, CM_NOW);
    cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_DIE));
    $n = count(cm_calls($log, 'sendMessage'));
    cm_lab_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 5000);
    assert_eq($n, count(cm_calls($log, 'sendMessage')));
    assert_eq(0, (int)$pdo->query('SELECT COUNT(*) FROM cm_lab_ill WHERE said = 0')->fetchColumn());
});

test('карточка, название, топ', function () {
    $pdo = lb_pdo();
    $log = [];
    assert_eq(true, lb_run($pdo, $log, 7, 'топ лаб'));
    assert_eq(cm_t('lab_top_empty'), cm_last_text($log));
    assert_eq(true, lb_run($pdo, $log, 7, 'лаб'));
    $text = cm_last_text($log);
    assert_eq(true, strpos($text, "🧪 Лаборатория: U7\n\n🦠 Вирус «Штамм С-100»") === 0, $text);
    assert_eq(true, strpos($text, '🧫 Пробирки: 3 из 3') !== false);
    assert_eq(true, strpos($text, '💚 Вы здоровы') !== false);
    $c = cm_calls($log, 'sendMessage');
    assert_eq('https://t.me/MaknemyBot?startapp=lab', $c[count($c) - 1][1]['reply_markup']['inline_keyboard'][0][0]['url']);
    assert_eq(true, lb_run($pdo, $log, 7, '+вирус  Чёрная   Чумка '));
    assert_eq('🦠 Ваш вирус теперь — «Чёрная Чумка».', cm_last_text($log));
    foreach (['+вирус', '+вирус я', '+вирус evil.ru/x', '+вирус <b>', '+вирус 123', '+вирус ' . str_repeat('а', 25)] as $bad) {
        lb_run($pdo, $log, 7, $bad);
        assert_eq(cm_t('lab_name_bad'), cm_last_text($log), $bad);
    }
    assert_eq('Чёрная Чумка', cm_lab_row($pdo, 7)['virus']);
    cm_lab_infect($pdo, 7, 8, 8, CM_CHAT, 0, CM_NOW);
    cm_lab_ensure($pdo, 8, CM_NOW);
    lb_run($pdo, $log, 7, 'лаба', [], CM_NOW + 3600);
    assert_eq(true, strpos(cm_last_text($log), '🤒 Вы болеете: «Штамм Т-100», ещё 5 ч, риск умереть 25%') !== false, cm_last_text($log));
    lb_set($pdo, 7, ['kills' => 1, 'hits' => 5]);
    lb_set($pdo, 9, ['kills' => 12, 'hits' => 41, 'virus' => 'Гроб']);
    lb_run($pdo, $log, 7, 'топ лаб');
    assert_eq("🦠 Самые смертельные вирусы:\n1. Коля — «Гроб»: 12 смертей, 41 заражение\n2. Вася — «Чёрная Чумка»: 1 смерть, 5 заражений", cm_last_text($log));
});

test('без префикса: обычная речь — не команда', function () {
    $pdo = lb_pdo();
    $log = [];
    foreach (['лаба по физике', 'лаборатория закрыта', 'заразить всех', 'заразить', 'топ лаб сегодня'] as $text) {
        assert_eq(false, lb_run($pdo, $log, 7, $text), $text);
    }
    assert_eq([], cm_texts($log));
    assert_eq(true, lb_run($pdo, $log, 7, '!заразить'), 'с префиксом — подсказка');
    assert_eq(cm_t('need_target'), cm_last_text($log));
});

test('выход: болезни обрываются, вернуться — через сутки', function () {
    $pdo = lb_pdo();
    $log = [];
    cm_lab_ensure($pdo, 7, CM_NOW);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    lb_run($pdo, $log, 8, '-лаба');
    assert_eq('well', lb_ill($pdo, 8, 7)['status']);
    lb_run($pdo, $log, 8, '-лаборатория');
    assert_eq(cm_t('lab_off_me'), cm_last_text($log));
    lb_run($pdo, $log, 8, '+лаборатория', [], CM_NOW + 3600);
    assert_eq('Вернуться можно через 23 ч.', cm_last_text($log));
    lb_run($pdo, $log, 8, '+лаба', [], CM_NOW + CM_LAB_BACK);
    assert_eq(cm_t('lab_join'), cm_last_text($log));
    assert_eq(0, cm_lab_row($pdo, 8)['off_at']);
});

test('«-лаб»: «заразить» в адрес вышедшего удаляется, вернулся — снова игра', function () {
    $pdo = lb_pdo();
    $log = [];
    $gone = function () use (&$log): array { return array_column(array_column(cm_calls($log, 'deleteMessage'), 1), 'message_id'); };
    assert_eq(true, lb_run($pdo, $log, 8, '-лаб'));
    assert_eq(cm_t('lab_quit'), cm_last_text($log));
    assert_eq(CM_NOW, cm_lab_row($pdo, 8)['off_at']);
    assert_eq([], $gone(), 'само «-лаб» остаётся');

    assert_eq(true, lb_run($pdo, $log, 7, 'заразить', lb_reply(8) + ['message_id' => 901]));
    assert_eq(true, lb_run($pdo, $log, 7, 'Заразить @petya', ['message_id' => 902]));
    assert_eq(true, lb_run($pdo, $log, 8, '!заразить', lb_reply(7, 'Вася') + ['message_id' => 903]));
    assert_eq([901, 902], $gone(), 'сам вышедший получает ответ, его сообщение на месте');
    lb_run($pdo, $log, 9, '-лаб');
    lb_run($pdo, $log, 9, 'заразить', lb_reply(8) + ['message_id' => 904]);
    assert_eq([901, 902, 904], $gone(), 'и от того, кто сам не играет');
    $note = cm_calls($log, 'sendMessage');
    $ments = array_filter((array)(end($note)[1]['entities'] ?? []), function ($e) { return ($e['user']['id'] ?? 0) === 8; });
    assert_eq([], $ments, 'вышедшего не упоминаем');
    assert_eq(null, lb_ill($pdo, 8, 7));
    assert_eq(false, cm_lab_row($pdo, 7)['has'], 'пробирка цела');

    lb_run($pdo, $log, 8, '+лаб', [], CM_NOW + CM_LAB_BACK);
    assert_eq(cm_t('lab_join'), cm_last_text($log));
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8) + ['message_id' => 905], CM_NOW + CM_LAB_BACK, lb_rand(1));
    assert_eq('ill', lb_ill($pdo, 8, 7)['status']);
    assert_eq([901, 902, 904], $gone());
});

test('«-лаб»: удаление и в карантин; нет права удалять — обычный ответ', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_run($pdo, $log, 8, '-лаб');
    $ctx = cm_ctx_for($pdo, $log, 7, 'заразить', lb_reply(8));
    $ctx['chat']['settings']['quarantine'] = CM_NOW + 3600;
    cm_cmd_lab_infect($ctx, cm_parse('заразить', CM_BOT));
    assert_eq(1, count(cm_calls($log, 'deleteMessage')));
    assert_eq(true, strpos(cm_last_text($log), 'сообщение удалено') !== false);

    $log = [];
    cm_cmd_lab_infect(cm_ctx_for($pdo, $log, 7, 'заразить @petya', ['is_topic_message' => true, 'message_thread_id' => 44]), cm_parse('заразить @petya', CM_BOT));
    $p = cm_calls($log, 'sendMessage')[0][1];
    assert_eq([44, false], [$p['message_thread_id'] ?? 0, isset($p['reply_parameters'])], 'в форуме — в ту же тему');

    $log = [];
    $no = ['deleteMessage' => ['ok' => false, 'error_code' => 400, 'description' => "Bad Request: message can't be deleted"]];
    $ctx = cm_ctx_for($pdo, $log, 7, 'заразить', lb_reply(8), $no);
    cm_cmd_lab_infect($ctx, cm_parse('заразить', CM_BOT));
    assert_eq('Петя не играет в лабораторию.', cm_last_text($log));
});

test('«-лаб» и «+лаб» — ровно команда, «-лаб завтра» — речь', function () {
    $pdo = lb_pdo();
    $log = [];
    foreach (['-лаб завтра', '+лаб по химии', '-лабуда'] as $text) {
        $cmd = cm_parse($text, CM_BOT);
        assert_eq(true, $cmd === null || lb_run($pdo, $log, 7, $text) === false, $text);
    }
    assert_eq([], cm_texts($log));
});

test('прокачка: мутации и монеты, без двойной покупки', function () {
    $pdo = lb_pdo();
    lb_set($pdo, 7, ['muts' => 3]);
    assert_eq('poor', cm_lab_up($pdo, 8, 'contag', 1, CM_NOW));
    assert_eq('', cm_lab_up($pdo, 7, 'contag', 1, CM_NOW));
    assert_eq('level', cm_lab_up($pdo, 7, 'contag', 1, CM_NOW), 'второе нажатие видит старый уровень');
    assert_eq('', cm_lab_up($pdo, 7, 'contag', 2, CM_NOW));
    assert_eq([3, 0], [cm_lab_row($pdo, 7)['contag'], cm_lab_row($pdo, 7)['muts']]);
    assert_eq('poor', cm_lab_up($pdo, 7, 'immun', 1, CM_NOW));
    assert_eq('poor', cm_lab_up($pdo, 7, 'tubes', 3, CM_NOW), 'кошелька ещё нет');
    $pdo->exec('INSERT INTO cm_coins (user_id, coins, farms, farm_at) VALUES (7, 350, 5, 0)');
    assert_eq('', cm_lab_up($pdo, 7, 'tubes', 3, CM_NOW));
    assert_eq('', cm_lab_up($pdo, 7, 'speed', 0, CM_NOW));
    assert_eq([4, 1, 0], [cm_lab_row($pdo, 7)['tubes'], cm_lab_row($pdo, 7)['speed'], cm_coins_get($pdo, 7)['coins']]);
    assert_eq('poor', cm_lab_up($pdo, 7, 'lab', 1, CM_NOW));
    assert_eq(false, $pdo->inTransaction());
    lb_set($pdo, 7, ['lethal' => 10, 'muts' => 100]);
    assert_eq('max', cm_lab_up($pdo, 7, 'lethal', 10, CM_NOW));
    assert_eq('act', cm_lab_up($pdo, 7, 'muts', 100, CM_NOW), 'чужой столбец не прокачать');
    cm_lab_quit($pdo, 7, CM_NOW);
    assert_eq('off', cm_lab_up($pdo, 7, 'immun', 1, CM_NOW));
});

// $n заражений в чате $chat вирусом Васи (7), по одному раз в $step секунд,
// последнее — в $last. Люди — с $first.
function lb_burst(PDO $pdo, int $n, int $last, int $step = 20, int $first = 1000, int $chat = CM_CHAT): void {
    cm_lab_ensure($pdo, 7, CM_NOW);
    for ($i = 0; $i < $n; $i++) {
        assert_eq(true, cm_lab_infect($pdo, $first + $i, 7, 7, $chat, 0, $last - $step * ($n - 1 - $i)));
    }
}

function lb_quar(PDO $pdo, int $chat = CM_CHAT): int {
    return cm_chat_row($pdo, $chat)['settings']['quarantine'];
}

test('карантин: вспышка — больше 20 заражений за 10 минут, ввести можно ещё 10 минут', function () {
    $pdo = lb_pdo();
    $see = function (int $now, int $chat = CM_CHAT) use ($pdo): bool { return cm_lab_burst(cm_lab_recent($pdo, $chat, $now), $now); };
    assert_eq(false, $see(CM_NOW), 'заражений не было');
    lb_burst($pdo, 20, CM_NOW);
    assert_eq(false, $see(CM_NOW), 'ровно 20 — ещё не вспышка');
    cm_lab_infect($pdo, 5000, 7, 7, CM_CHAT, 1, CM_NOW + 1);
    assert_eq(true, $see(CM_NOW + 1), 'двадцать первое, ответом — тоже заражение');
    assert_eq(false, $see(CM_NOW + 1, -100999), 'в другом чате вспышки нет');
    assert_eq(true, $see(CM_NOW + 600), 'первые уже выпали из 10 минут, но на решение есть время');
    assert_eq(false, $see(CM_NOW + 601));
    $pdo = lb_pdo();
    lb_burst($pdo, 21, CM_NOW, 30);
    assert_eq(true, cm_lab_burst(cm_lab_recent($pdo, CM_CHAT, CM_NOW), CM_NOW), '21 ровно за 10 минут');
    $pdo = lb_pdo();
    lb_burst($pdo, 40, CM_NOW, 31);
    assert_eq(false, cm_lab_burst(cm_lab_recent($pdo, CM_CHAT, CM_NOW), CM_NOW), 'много, но медленно');
});

test('карантин: без вспышки не ввести; после — срок админа, никто не заражает, пробирка цела', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_set($pdo, 7, ['virus' => 'Чумка', 'contag' => 10]);
    cm_lvl($pdo, 20, 3);
    assert_eq(true, lb_run($pdo, $log, 20, 'карантин 2 часа'));
    assert_eq(cm_t('lab_quar_calm', ['n' => 20]), cm_last_text($log));
    assert_eq(0, lb_quar($pdo));
    lb_burst($pdo, 21, CM_NOW);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    assert_eq(true, lb_run($pdo, $log, 20, 'карантин 2 часа'));
    assert_eq(CM_NOW + 7200, lb_quar($pdo));
    assert_eq(true, strpos(cm_last_text($log), '😷 Карантин на 2 ч — до ' . cm_date(CM_NOW + 7200) . '.') === 0, cm_last_text($log));
    $spread = function (int $now) use ($pdo, &$log): void {
        $ctx = cm_ctx_for($pdo, $log, 9, 'привет', lb_reply(8), [], $now);
        $ctx['rand'] = lb_rand(1);
        cm_lab_spread($ctx);
    };
    lb_run($pdo, $log, 7, 'заразить', lb_reply(9, 'Коля'), CM_NOW + 3600, lb_rand(1));
    assert_eq('😷 В чате карантин: заразить никого нельзя ещё 1 ч.', cm_last_text($log));
    $spread(CM_NOW + 7199);
    assert_eq(null, lb_ill($pdo, 9, 7), 'ни пробиркой, ни ответом');
    assert_eq(3, cm_lab_tubes(cm_lab_row($pdo, 7), CM_NOW + 3600)['free'], 'пробирка не потрачена');
    assert_eq(true, cm_lab_checks($pdo, CM_NOW + 3600, lb_rand(LB_LIVE)) > 0, 'болезни идут дальше');
    $spread(CM_NOW + 7200);
    assert_eq('ill', lb_ill($pdo, 9, 7)['status'], 'срок вышел — снова заразно');
});

test('карантин: только с ранга 3, «дк карантин» меняет; админ Telegram без ранга — нет', function () {
    $pdo = lb_pdo();
    $log = [];
    lb_burst($pdo, 21, CM_NOW);
    cm_lvl($pdo, 20, 2);
    foreach ([7, 20, CM_ADMIN] as $who) {
        foreach (['!карантин 1 час', '-карантин', 'снять карантин'] as $text) {
            assert_eq(false, lb_run($pdo, $log, $who, $text), "$who: $text");
            assert_eq(cm_t('no_rank', ['need' => 3]), cm_last_text($log));
        }
    }
    assert_eq(0, lb_quar($pdo));
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк лаборатория 0');
    assert_eq(false, lb_run($pdo, $log, 7, '!карантин 1 час'), '«дк лаборатория» карантин игрокам не открывает');
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк карантин 2');
    assert_eq(true, lb_run($pdo, $log, 20, 'карантин 1 час'));
    assert_eq(CM_NOW + 3600, lb_quar($pdo));
});

test('карантин: сроки, смена срока, снятие, обычная речь', function () {
    $pdo = lb_pdo();
    $log = [];
    $say = function (string $text, int $now = CM_NOW) use ($pdo, &$log): bool { return lb_run($pdo, $log, CM_OWNER, $text, [], $now); };
    $say('-карантин');
    assert_eq(cm_t('lab_quar_none'), cm_last_text($log));
    $say('карантин');
    assert_eq(cm_t('lab_quar_how', ['n' => 20]), cm_last_text($log));
    lb_burst($pdo, 21, CM_NOW);
    foreach (['!карантин навсегда', '!карантин 5 сек', '!карантин 400 дней', '!карантин 1 час 30 минут', '!карантин скоро'] as $bad) {
        assert_eq(true, $say($bad), $bad);
        assert_eq(cm_t('lab_quar_term'), cm_last_text($log), $bad);
    }
    assert_eq(0, lb_quar($pdo));
    $n = count(cm_calls($log, 'sendMessage'));
    foreach (['карантин закончился', 'карантин был 2 года назад', 'карантин на улице', '-карантин и хватит'] as $speech) {
        assert_eq(false, $say($speech), $speech);
    }
    assert_eq($n, count(cm_calls($log, 'sendMessage')), 'в речи молчим');
    foreach (['карантин 30' => 1800, 'карантин 45 минут' => 2700, 'карантин на 2 часа' => 7200, 'Карантин На час' => 3600,
              'карантин 1 день' => 86400, 'карантин 2 недели' => 1209600, '/карантин 1ч' => 3600] as $text => $secs) {
        assert_eq(true, $say($text, CM_NOW + 300), $text);
        assert_eq(CM_NOW + 300 + $secs, lb_quar($pdo), $text);
    }
    assert_eq(true, $say('карантин 2 часа', CM_NOW + 1800), 'идёт — срок меняют и без новой вспышки');
    $say('карантин', CM_NOW + 1800);
    assert_eq(true, strpos(cm_last_text($log), 'осталось 2 ч.') !== false, cm_last_text($log));
    $say('снять карантин', CM_NOW + 1900);
    assert_eq([0, cm_t('lab_quar_off')], [lb_quar($pdo), cm_last_text($log)]);
    $say('карантин 2 часа', CM_NOW + 2000);
    assert_eq(cm_t('lab_quar_calm', ['n' => 20]), cm_last_text($log), 'сняли — нужна новая вспышка');
});

test('вспышка: cron говорит о ней один раз; лимит сообщений — повтор через минуту', function () {
    $alarm = cm_t('lab_burst', ['n' => 20]);
    $pdo = null;
    $log = [];
    $tick = function (int $now) use (&$pdo, &$log, $alarm): int {
        cm_lab_tick($pdo, cm_cfg(), cm_rec($log), $now);
        return count(array_keys(cm_texts($log), $alarm, true));
    };
    $pdo = lb_pdo();
    lb_burst($pdo, 20, CM_NOW);
    assert_eq(0, $tick(CM_NOW + 30), 'двадцать — рано');
    lb_run($pdo, $log, 7, 'заразить', lb_reply(8), CM_NOW + 40, lb_rand(1));
    assert_eq(1, $tick(CM_NOW + 60));
    assert_eq(CM_NOW + 60 + CM_LAB_KEEP, (int)$pdo->query('SELECT MAX(delete_at) FROM cm_queue')->fetchColumn(), 'висит час');
    assert_eq(1, $tick(CM_NOW + 120), 'та же вспышка');
    lb_burst($pdo, 21, CM_NOW + 1300, 20, 2000);
    assert_eq(2, $tick(CM_NOW + 1320), 'новая вспышка — новое объявление');

    $pdo = lb_pdo();
    $log = [];
    lb_burst($pdo, 21, CM_NOW);
    $pdo->prepare('UPDATE cm_chats SET sent_window = :w, sent_count = 15')->execute([':w' => intdiv(CM_NOW, 60)]);
    assert_eq(0, $tick(CM_NOW), 'лимит минуты исчерпан');
    assert_eq(1, $tick(CM_NOW + 60), 'через минуту ушло');

    foreach (['дк карантин 6', 'дк лаборатория 6', 'карантин 2 часа'] as $text) {
        $pdo = lb_pdo();
        $log = [];
        lb_burst($pdo, 21, CM_NOW);
        cm_do(cm_ctx_for($pdo, $log, CM_OWNER), $text);
        assert_eq(0, $tick(CM_NOW + 60), $text . ' — звать незачем');
    }
});

test('карантин — у каждого чата свой: соседний чат сети не закрывается', function () {
    $pdo = lb_pdo();
    $log = [];
    cm_seed_chat($pdo, -100222, true);
    lb_burst($pdo, 21, CM_NOW);
    lb_run($pdo, $log, CM_OWNER, 'карантин 2 часа');
    assert_eq([CM_NOW + 7200, 0], [lb_quar($pdo), lb_quar($pdo, -100222)]);
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк бан 3');
    assert_eq([CM_NOW + 7200, 0], [lb_quar($pdo), lb_quar($pdo, -100222)], 'общая настройка карантин не переносит');
});

test('API: состояние новичка — по контракту', function () {
    $pdo = lb_pdo();
    [$code, $s] = lb_api($pdo, 7, []);
    assert_eq(200, $code);
    assert_eq(['ok', 'now', 'me', 'off', 'back', 'virus', 'named', 'muts', 'coins', 'boost', 'farm', 'ups', 'tubes', 'carrier', 'ills', 'victims',
               'sick', 'stats', 'top', 'place'], array_keys($s));
    assert_eq([false, null, false, 0, 0, true], [$s['off'], $s['back'], $s['named'], $s['muts'], $s['coins'], $s['farm']['ready']]);
    assert_eq(['lvl' => 1, 'max' => 10, 'cur' => 'mut', 'cost' => 1, 'now' => 55, 'next' => 60], $s['ups']['contag']);
    assert_eq(['lvl' => 0, 'max' => 8, 'cur' => 'coin', 'cost' => 150, 'now' => 60, 'next' => 55], $s['ups']['speed']);
    assert_eq(['cap' => 3, 'free' => 3, 'every' => 3600, 'ready' => []], $s['tubes']);
    assert_eq(['from' => 4, 'on' => false, 'chance' => 0, 'next' => 0], $s['carrier']);
    assert_eq([[], [], 0, [], null], [$s['ills'], $s['victims'], $s['sick'], $s['top'], $s['place']]);
    assert_eq('U7', cm_user_name($pdo, 7), 'имя запомнено для топа');
});

test('API: болезни, заражённые, топ', function () {
    $pdo = lb_pdo();
    lb_set($pdo, 7, ['virus' => 'Чумка', 'contag' => 10, 'kills' => 2, 'hits' => 3]);
    lb_set($pdo, 9, ['virus' => 'Гроб', 'kills' => 5]);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    cm_lab_infect($pdo, 10, 7, 8, CM_CHAT, 1, CM_NOW + 60);
    cm_lab_infect($pdo, 7, 9, 8, CM_CHAT, 2, CM_NOW);
    $s = lb_api($pdo, 7, [], CM_NOW + 3600)[1];
    assert_eq([['virus' => 'Гроб', 'owner' => 'Коля', 'from' => 'Петя', 'since' => CM_NOW, 'until' => CM_NOW + 6 * 3600,
        'check' => CM_NOW + 7200, 'left' => 5, 'risk' => 21]], $s['ills']);
    assert_eq([['name' => 'Аня', 'status' => 'ill', 'at' => CM_NOW + 60, 'until' => CM_NOW + 60 + 6 * 3600, 'hop' => 1, 'from' => 'Петя'],
               ['name' => 'Петя', 'status' => 'ill', 'at' => CM_NOW, 'until' => CM_NOW + 6 * 3600, 'hop' => 0, 'from' => null]], $s['victims']);
    assert_eq([2, ['from' => 4, 'on' => true, 'chance' => 18, 'next' => null]], [$s['sick'], $s['carrier']]);
    assert_eq([['n' => 1, 'name' => 'Коля', 'virus' => 'Гроб', 'kills' => 5, 'hits' => 1, 'me' => false],
               ['n' => 2, 'name' => 'Вася', 'virus' => 'Чумка', 'kills' => 2, 'hits' => 5, 'me' => true]], $s['top']);
    assert_eq(['n' => 2, 'kills' => 2], $s['place']);
    assert_eq(null, $s['ups']['contag']['cost']);
    assert_eq(null, $s['ups']['contag']['next']);
});

test('API: действия и отказы', function () {
    $pdo = lb_pdo();
    lb_set($pdo, 7, ['muts' => 1]);
    [$code, $s] = lb_api($pdo, 7, ['act' => 'up', 'what' => 'immun', 'from' => 1]);
    assert_eq([200, 2, 0], [$code, $s['ups']['immun']['lvl'], $s['muts']]);
    [$code, $s] = lb_api($pdo, 7, ['act' => 'up', 'what' => 'immun', 'from' => 2]);
    assert_eq([409, 'poor', 2], [$code, $s['error'], $s['state']['ups']['immun']['lvl']]);
    [$code, $s] = lb_api($pdo, 7, ['act' => 'farm'], CM_NOW, lb_rand(1000000));
    assert_eq([200, 160, 160, false, CM_NOW + CM_FARM_EVERY], [$code, $s['got'], $s['coins'], $s['farm']['ready'], $s['farm']['at']]);
    assert_eq([409, 'wait'], [lb_api($pdo, 7, ['act' => 'farm'])[0], lb_api($pdo, 7, ['act' => 'farm'])[1]['error']]);
    assert_eq('Чумка', lb_api($pdo, 7, ['act' => 'name', 'name' => ' Чумка '])[1]['virus']);
    foreach ([['act' => 'name', 'name' => 'x'], ['act' => 'name', 'name' => 5], ['act' => 'name']] as $b) {
        assert_eq('name', lb_api($pdo, 7, $b)[1]['error']);
    }
    foreach ([['act' => 'boom'], ['act' => null], ['act' => 'up'], ['act' => 'up', 'what' => 'immun', 'from' => '2']] as $b) {
        assert_eq([409, 'act'], [lb_api($pdo, 7, $b)[0], lb_api($pdo, 7, $b)[1]['error']]);
    }
    assert_eq([true, CM_NOW + CM_LAB_BACK], [lb_api($pdo, 7, ['act' => 'quit'])[1]['off'], lb_api($pdo, 7, [])[1]['back']]);
    assert_eq('off', lb_api($pdo, 7, ['act' => 'quit'])[1]['error']);
    assert_eq('wait', lb_api($pdo, 7, ['act' => 'join'], CM_NOW + 60)[1]['error']);
    assert_eq(false, lb_api($pdo, 7, ['act' => 'join'], CM_NOW + CM_LAB_BACK)[1]['off']);
    assert_eq(429, cm_lab_api($pdo, [], ['id' => 7], CM_NOW, function () { return false; })[0]);
});

test('API: запрос проводит созревшие проверки', function () {
    $pdo = lb_pdo();
    cm_lab_ensure($pdo, 7, CM_NOW);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    $s = lb_api($pdo, 7, [], CM_NOW + 3600, lb_rand(LB_DIE))[1];
    assert_eq([1, 0, 'died'], [$s['muts'], $s['sick'], $s['victims'][0]['status']]);
});

test('нет таблиц: «ещё не настроено», ответы и cron молчат, API — 404', function () {
    $pdo = lb_pdo();
    $pdo->exec('DROP TABLE cm_lab_ill');
    $log = [];
    foreach (['лаб', 'топ лаб', '+вирус Чумка', '-лаборатория', '+лаборатория'] as $text) {
        assert_eq(true, lb_run($pdo, $log, 7, $text), $text);
        assert_eq(cm_t('not_ready2'), cm_last_text($log), $text);
    }
    $n = count(cm_calls($log, 'sendMessage'));
    cm_lab_spread(cm_ctx_for($pdo, $log, 9, 'привет', lb_reply(8)));
    assert_eq(0, cm_lab_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW));
    assert_eq($n, count(cm_calls($log, 'sendMessage')), 'ни одного сообщения');
    assert_eq(404, lb_api($pdo, 7, [])[0]);
});

test('чат переехал в супергруппу — болезни переезжают за ним', function () {
    $pdo = lb_pdo();
    cm_lab_ensure($pdo, 7, CM_NOW);
    cm_lab_infect($pdo, 8, 7, 7, CM_CHAT, 0, CM_NOW);
    cm_migrate($pdo, CM_CHAT, -1007777777);
    assert_eq(-1007777777, (int)lb_ill($pdo, 8, 7)['chat_id']);
});

run_tests();
