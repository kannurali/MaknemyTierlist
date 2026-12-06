<?php
// Мафия (просьба владельца 03.12.2026: «начни делать мафию, игра для бота
// нашего. С комнатой»). Решения владельца: комната в мини-приложении, а
// обсуждение — в чате группы; роли — классика (Мафия, Дон, Доктор,
// Комиссар, Мирные) плюс Маньяк и Любовница; фазы идут по таймерам.
// Спека — docs/superpowers/specs/2026-12-03-tg-mafia-design.md.
//
// «мафия» в группе → сообщение комнаты с кнопкой t.me/<бот>?startapp=mf<id>
// (tg-app.php → js/tg-mafia.js, запросы — api/cm_mafia.php). В лобби
// игроки входят сами, создатель начинает игру. Дальше круги: ночь (ходы
// ролей) → день (обсуждение в чате) → голосование. Фазу двигает любой запрос
// комнаты (мини-приложение спрашивает раз в 2 с), а когда в комнате никого —
// cron (cm_mafia_tick). Ход партии (ночь, кто погиб, день, голосование и его
// итог, кто вышел) идёт строками в общий чат комнаты (просьба владельца
// 07.12.2026: «все такие сообщения внутри чата игры, а не засорять общий
// чат»). В группу бот пишет только итог партии; сообщение комнаты правит
// при старте и в конце.
//
// Правила — чистые функции mf_* над массивом игры, без базы и Telegram.
// Хранение, сообщения и команда — cm_mafia_*. Комната — одна строка
// cm_mafia: игроки, ходы текущей фазы и журнал событий лежат в JSON.
// Изменение пишется условием «rev не менялся», столкновение — повтор.
//
// Сроки фаз — в миллисекундах (phase_at, due_at), как у шахмат. Ходы фазы
// (acts) — id игрока => [действие => цель], 0 — «пропустить» / «никого».
// Журнал (log) — события по порядку, его же читает мини-приложение:
// start, night, calm, dead, day, vote, voted, novote, left, end.
//
// Игроки разошлись: CM_MAFIA_IDLE фаз подряд (ночь, голосование) без
// единого хода — игра закрывается без победителя, иначе cron гонял бы
// пустые круги и писал в чат вечно.

const CM_MAFIA_MIN   = 4;
const CM_MAFIA_MAX   = 16;
const CM_MAFIA_SPAN  = ['lobby' => 900, 'night' => 45, 'day' => 120, 'vote' => 45];
const CM_MAFIA_IDLE  = 3;
const CM_MAFIA_TEAM  = ['mafia', 'don'];
const CM_MAFIA_ROLES = ['mafia', 'don', 'doctor', 'cop', 'maniac', 'lover', 'civ'];
const CM_MAFIA_ACTS_PER_HOUR = 300;
const CM_MAFIA_PHOTOS_PER_HOUR = 30;
const CM_MAFIA_CHANS = ['all', 'mafia'];
const CM_MAFIA_SAY_MAX = 300;
const CM_MAFIA_SAY_PER_MIN = 20;
const CM_MAFIA_CHAT_LAST = 200;
const CM_MAFIA_CHAT_EVENTS = ['start', 'night', 'dead', 'calm', 'day', 'vote', 'voted', 'novote', 'left'];

// --------------------------------------------------------------------------
//  Правила
// --------------------------------------------------------------------------

// Роли на $n игроков (решение по таблице спеки): Дон — от 6, Комиссар — от
// 5, Маньяк и Любовница — от 8, простых мафий 1 / 2 (от 10) / 3 (от 13).
function mf_roles_for(int $n): array {
    if ($n < CM_MAFIA_MIN || $n > CM_MAFIA_MAX) { return []; }
    $roles = $n >= 6 ? ['don'] : [];
    $plain = $n >= 13 ? 3 : ($n >= 10 ? 2 : 1);
    for ($i = 0; $i < $plain; $i++) { $roles[] = 'mafia'; }
    $roles[] = 'doctor';
    if ($n >= 5) { $roles[] = 'cop'; }
    if ($n >= 8) {
        $roles[] = 'maniac';
        $roles[] = 'lover';
    }
    while (count($roles) < $n) { $roles[] = 'civ'; }
    return $roles;
}

function mf_team(string $role): bool {
    return in_array($role, CM_MAFIA_TEAM, true);
}

// last — прошлая цель Доктора / Любовницы (одного и того же две ночи подряд
// нельзя), self — Доктор уже лечил себя, mute — круг, в котором Любовница
// лишила голоса, seen — проверки Комиссара / Дона [id, итог, круг].
function mf_new_player(int $id, string $name, string $username): array {
    return ['id' => $id, 'name' => $name, 'u' => $username, 'role' => '', 'alive' => true, 'out' => '',
            'mute' => 0, 'last' => 0, 'self' => false, 'seen' => []];
}

function mf_idx(array $g, int $uid): int {
    foreach ($g['players'] as $k => $p) {
        if ($p['id'] === $uid) { return $k; }
    }
    return -1;
}

function mf_role_of(array $g, int $uid): string {
    $k = mf_idx($g, $uid);
    return $k >= 0 ? $g['players'][$k]['role'] : '';
}

// Живой игрок с ролью $role (Доктор, Комиссар, Маньяк, Любовница, Дон — по
// одному); 0 — нет такого.
function mf_alive_role(array $g, string $role): int {
    foreach ($g['players'] as $p) {
        if ($p['alive'] && $p['role'] === $role) { return $p['id']; }
    }
    return 0;
}

// Ведущий дня («Дальше» — сразу к голосованию): создатель, а если он
// выбыл — первый живой игрок по порядку входа. 0 — живых нет.
function mf_lead(array $g): int {
    $k = mf_idx($g, $g['host_id']);
    if ($k >= 0 && $g['players'][$k]['alive']) { return $g['host_id']; }
    foreach ($g['players'] as $p) {
        if ($p['alive']) { return $p['id']; }
    }
    return 0;
}

// Новая фаза: срок по CM_MAFIA_SPAN, ходы прошлой фазы стираются.
function mf_phase(array $g, string $phase, int $nowMs): array {
    $g['phase'] = $phase;
    $g['phase_at'] = $nowMs;
    $g['due_at'] = $nowMs + CM_MAFIA_SPAN[$phase] * 1000;
    $g['acts'] = [];
    return $g;
}

// Конец игры. $win — town, mafia, maniac или none (без победителя: комнату
// закрыли, игроки разошлись); $why — для none: lobby, host, idle.
function mf_end(array $g, string $win, int $nowMs, string $why = ''): array {
    $g['phase'] = 'done';
    $g['phase_at'] = $nowMs;
    $g['due_at'] = 0;
    $g['acts'] = [];
    $g['winner'] = $win;
    $g['log'][] = $why !== '' ? ['t' => 'end', 'win' => $win, 'why' => $why] : ['t' => 'end', 'win' => $win];
    return $g;
}

// Победа (по порядку спеки): нет ни мафии, ни Маньяка — мирные; Маньяк жив
// и живых не больше двух — Маньяк; Маньяка нет и мафии не меньше остальных
// — мафия. '' — игра идёт.
function mf_winner(array $players): string {
    $alive = 0;
    $team = 0;
    $maniac = false;
    foreach ($players as $p) {
        if (!$p['alive']) { continue; }
        $alive++;
        if (mf_team($p['role'])) { $team++; }
        if ($p['role'] === 'maniac') { $maniac = true; }
    }
    if ($team === 0 && !$maniac) { return 'town'; }
    if ($maniac && $alive <= 2) { return 'maniac'; }
    if (!$maniac && $team >= $alive - $team) { return 'mafia'; }
    return '';
}

// Победил ли игрок с ролью $role (живой или выбывший — вся команда).
function mf_won(string $role, string $win): bool {
    if ($win === 'mafia') { return mf_team($role); }
    if ($win === 'maniac') { return $role === 'maniac'; }
    return $win === 'town' && !mf_team($role) && $role !== 'maniac';
}

// Раздача: роли перемешиваются (Фишер — Йетс на $rand), игроки — с нуля.
function mf_deal(array $g, callable $rand): array {
    $roles = mf_roles_for(count($g['players']));
    for ($i = count($roles) - 1; $i > 0; $i--) {
        $j = (int)$rand(0, $i);
        $t = $roles[$i];
        $roles[$i] = $roles[$j];
        $roles[$j] = $t;
    }
    foreach ($g['players'] as $k => $p) {
        $g['players'][$k] = mf_new_player($p['id'], $p['name'], $p['u']);
        $g['players'][$k]['role'] = $roles[$k];
    }
    return $g;
}

// Что игрок может сделать в эту фазу: ночью — по роли, в голосовании —
// голос, если жив и Любовница не лишила его голоса в этом круге.
function mf_actions(array $g, array $p): array {
    if (!$p['alive']) { return []; }
    if ($g['phase'] === 'vote') { return $p['mute'] === $g['round'] ? [] : ['vote']; }
    if ($g['phase'] !== 'night') { return []; }
    $by = ['mafia' => ['kill'], 'don' => ['kill', 'check'], 'cop' => ['check'], 'doctor' => ['heal'],
           'maniac' => ['kill'], 'lover' => ['visit']];
    return $by[$p['role']] ?? [];
}

// Кого игрок $p может выбрать для действия $do (0 — «пропустить» — всегда можно).
function mf_options(array $g, array $p, string $do): array {
    $team = mf_team($p['role']);
    $out = [];
    foreach ($g['players'] as $q) {
        if (!$q['alive']) { continue; }
        $self = $q['id'] === $p['id'];
        if ($do === 'heal') {
            if (($self && $p['self']) || $q['id'] === $p['last']) { continue; }
        } elseif ($self) {
            continue;
        } elseif ($do === 'visit' && $q['id'] === $p['last']) {
            continue;
        } elseif ($team && ($do === 'kill' || $do === 'check') && mf_team($q['role'])) {
            continue;
        }
        $out[] = $q['id'];
    }
    return $out;
}

// Выбор игрока $uid: действие $do на цель $target. Ответ — [ошибка, игра].
function mf_choose(array $g, int $uid, string $do, int $target): array {
    if ($g['phase'] !== 'night' && $g['phase'] !== 'vote') { return ['phase', $g]; }
    $k = mf_idx($g, $uid);
    if ($k < 0) { return ['player', $g]; }
    $p = $g['players'][$k];
    if (!$p['alive']) { return ['dead', $g]; }
    if (!in_array($do, mf_actions($g, $p), true)) { return ['phase', $g]; }
    if ($target !== 0 && !in_array($target, mf_options($g, $p, $do), true)) { return ['target', $g]; }
    $g['acts'][$uid][$do] = $target;
    return ['', $g];
}

// Все, кому есть что делать в эту фазу, выбрали.
function mf_ready(array $g): bool {
    foreach ($g['players'] as $p) {
        foreach (mf_actions($g, $p) as $do) {
            if (!isset($g['acts'][$p['id']][$do])) { return false; }
        }
    }
    return true;
}

// Победитель есть — конец, иначе следующая фаза $next.
function mf_go_on(array $g, string $next, int $nowMs): array {
    $win = mf_winner($g['players']);
    if ($win !== '') { return mf_end($g, $win, $nowMs); }
    if ($next === 'night') {
        $g['round']++;
        $g = mf_phase($g, 'night', $nowMs);
        $g['log'][] = ['t' => 'night', 'r' => $g['round']];
        return $g;
    }
    $g = mf_phase($g, $next, $nowMs);
    $g['log'][] = ['t' => $next, 'r' => $g['round']];
    return $g;
}

// Счётчик фаз без единого действия; на CM_MAFIA_IDLE — конец без
// победителя, иначе — следующая фаза $next.
function mf_idle_or_go(array $g, bool $active, string $next, int $nowMs): array {
    $g['idle'] = $active ? 0 : $g['idle'] + 1;
    return $g['idle'] >= CM_MAFIA_IDLE ? mf_end($g, 'none', $nowMs, 'idle') : mf_go_on($g, $next, $nowMs);
}

// Утро. Сначала Любовница: ход отвлечённого не срабатывает, днём он без
// голоса. Потом жертва мафии (больше всех голосов; ничья — выбор Дона, если
// он среди равных, иначе никого) и жертва Маньяка, кроме вылеченного
// Доктором. Потом проверки: Комиссар — мафия или нет (Маньяк — «нет»), Дон —
// Комиссар или нет. Проверяющий, убитый этой ночью, итог всё равно получает.
function mf_resolve_night(array $g, int $nowMs): array {
    $acts = $g['acts'];
    $round = $g['round'];
    $lover = mf_alive_role($g, 'lover');
    $blocked = $lover > 0 ? (int)($acts[$lover]['visit'] ?? 0) : 0;
    $act = function (int $uid, string $do) use ($acts, $blocked): int {
        return $uid === $blocked ? 0 : (int)($acts[$uid][$do] ?? 0);
    };
    $don = mf_alive_role($g, 'don');
    $votes = [];
    foreach ($g['players'] as $p) {
        if (!$p['alive'] || !mf_team($p['role'])) { continue; }
        $t = $act($p['id'], 'kill');
        if ($t > 0) { $votes[$t] = ($votes[$t] ?? 0) + 1; }
    }
    $victim = 0;
    if ($votes) {
        $lead = array_keys($votes, max($votes), true);
        if (count($lead) === 1) {
            $victim = (int)$lead[0];
        } elseif ($don > 0 && in_array($act($don, 'kill'), $lead, true)) {
            $victim = $act($don, 'kill');
        }
    }
    $doc = mf_alive_role($g, 'doctor');
    $heal = $doc > 0 ? $act($doc, 'heal') : 0;
    $maniac = mf_alive_role($g, 'maniac');
    $dead = [];
    foreach ([$victim, $maniac > 0 ? $act($maniac, 'kill') : 0] as $t) {
        if ($t > 0 && $t !== $heal && !in_array($t, $dead, true)) { $dead[] = $t; }
    }
    if ($doc > 0) {
        $k = mf_idx($g, $doc);
        $g['players'][$k]['last'] = $heal;
        if ($heal === $doc) { $g['players'][$k]['self'] = true; }
    }
    if ($lover > 0) { $g['players'][mf_idx($g, $lover)]['last'] = $blocked; }
    $cop = mf_alive_role($g, 'cop');
    $c = $cop > 0 ? $act($cop, 'check') : 0;
    if ($c > 0) { $g['players'][mf_idx($g, $cop)]['seen'][] = [$c, mf_team(mf_role_of($g, $c)) ? 'mafia' : 'town', $round]; }
    $d = $don > 0 ? $act($don, 'check') : 0;
    if ($d > 0) { $g['players'][mf_idx($g, $don)]['seen'][] = [$d, mf_role_of($g, $d) === 'cop' ? 'cop' : 'not_cop', $round]; }
    if ($blocked > 0 && mf_idx($g, $blocked) >= 0) { $g['players'][mf_idx($g, $blocked)]['mute'] = $round; }
    foreach ($dead as $t) {
        $k = mf_idx($g, $t);
        $g['players'][$k]['alive'] = false;
        $g['players'][$k]['out'] = 'night';
        $g['log'][] = ['t' => 'dead', 'r' => $round, 'id' => $t, 'role' => $g['players'][$k]['role']];
    }
    if (!$dead) { $g['log'][] = ['t' => 'calm', 'r' => $round]; }
    return mf_idle_or_go($g, count($acts) > 0, 'day', $nowMs);
}

// Итог голосования: у одного игрока голосов больше всех — изгнан; ничья
// или больше всех «никого» — никто.
function mf_resolve_vote(array $g, int $nowMs): array {
    $votes = [];
    foreach ($g['players'] as $p) {
        if (!in_array('vote', mf_actions($g, $p), true) || !isset($g['acts'][$p['id']]['vote'])) { continue; }
        $t = (int)$g['acts'][$p['id']]['vote'];
        $votes[$t] = ($votes[$t] ?? 0) + 1;
    }
    $out = 0;
    if ($votes) {
        $lead = array_keys($votes, max($votes), true);
        if (count($lead) === 1 && (int)$lead[0] > 0) { $out = (int)$lead[0]; }
    }
    if ($out > 0) {
        $k = mf_idx($g, $out);
        $g['players'][$k]['alive'] = false;
        $g['players'][$k]['out'] = 'vote';
        $g['log'][] = ['t' => 'voted', 'r' => $g['round'], 'id' => $out, 'role' => $g['players'][$k]['role']];
    } else {
        $g['log'][] = ['t' => 'novote', 'r' => $g['round']];
    }
    return mf_idle_or_go($g, count($votes) > 0, 'night', $nowMs);
}

// Шаг по времени: вышел срок фазы (или ночью / в голосовании все выбрали).
// null — менять нечего.
function mf_advance(array $g, int $nowMs): ?array {
    $due = $g['due_at'] > 0 && $nowMs >= $g['due_at'];
    switch ($g['phase']) {
        case 'lobby':
            return $due ? mf_end($g, 'none', $nowMs, 'lobby') : null;
        case 'night':
            return ($due || mf_ready($g)) ? mf_resolve_night($g, $nowMs) : null;
        case 'day':
            return $due ? mf_go_on($g, 'vote', $nowMs) : null;
        case 'vote':
            return ($due || mf_ready($g)) ? mf_resolve_vote($g, $nowMs) : null;
    }
    return null;
}

// Выбывает игрок $k (вышел сам): роль открыта, его ходы стёрты, проверка победы.
function mf_leave_game(array $g, int $k, int $nowMs): array {
    $p = $g['players'][$k];
    $g['players'][$k]['alive'] = false;
    $g['players'][$k]['out'] = 'left';
    unset($g['acts'][$p['id']]);
    $g['log'][] = ['t' => 'left', 'r' => $g['round'], 'id' => $p['id'], 'role' => $p['role']];
    $win = mf_winner($g['players']);
    return $win !== '' ? mf_end($g, $win, $nowMs) : $g;
}

/**
 * Действие из мини-приложения. $body — тело запроса (act, do, target), $user
 * — человек из initData. Ответ — [ошибка, игра или null — менять нечего].
 * Ошибки: phase — не та фаза, host — только создатель, full / few —
 * игроков много / мало, target — эту цель нельзя, player — не в комнате,
 * dead — выбыл, over — игра закончена.
 */
function mf_apply(array $g, array $user, array $body, int $nowMs, callable $rand): array {
    $uid = (int)($user['id'] ?? 0);
    $act = is_string($body['act'] ?? null) ? $body['act'] : '';
    if ($g['phase'] === 'done') { return ['over', null]; }
    $k = mf_idx($g, $uid);
    $lobby = $g['phase'] === 'lobby';
    $host = $uid === $g['host_id'];
    if ($act === 'join') {
        if (!$lobby) { return ['phase', null]; }
        if ($k >= 0) { return ['', null]; }
        if (count($g['players']) >= CM_MAFIA_MAX) { return ['full', null]; }
        $u = (string)($user['username'] ?? '');
        $g['players'][] = mf_new_player($uid, cm_display_name($user), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '');
        return ['', $g];
    }
    if ($act === 'leave') {
        if ($k < 0) { return [$lobby ? '' : 'player', null]; }
        if ($lobby) {
            if ($host) { return ['', mf_end($g, 'none', $nowMs, 'host')]; }
            array_splice($g['players'], $k, 1);
            return ['', $g];
        }
        return $g['players'][$k]['alive'] ? ['', mf_leave_game($g, $k, $nowMs)] : ['', null];
    }
    if ($act === 'start' || $act === 'cancel') {
        if (!$lobby) { return ['phase', null]; }
        if (!$host) { return ['host', null]; }
        if ($act === 'cancel') { return ['', mf_end($g, 'none', $nowMs, 'host')]; }
        if (count($g['players']) < CM_MAFIA_MIN) { return ['few', null]; }
        $g = mf_deal($g, $rand);
        $g['round'] = 1;
        $g['log'][] = ['t' => 'start'];
        $g = mf_phase($g, 'night', $nowMs);
        $g['log'][] = ['t' => 'night', 'r' => 1];
        return ['', $g];
    }
    if ($act === 'next') {
        if ($g['phase'] !== 'day') { return ['phase', null]; }
        if ($uid !== mf_lead($g)) { return ['host', null]; }
        return ['', mf_go_on($g, 'vote', $nowMs)];
    }
    if ($act === 'do' || $act === 'vote') {
        $do = $act === 'vote' ? 'vote' : (is_string($body['do'] ?? null) ? $body['do'] : '');
        $target = $body['target'] ?? null;
        if (!is_int($target) || $target < 0) { return ['target', null]; }
        if (($act === 'vote') !== ($g['phase'] === 'vote')) { return ['phase', null]; }
        [$err, $n] = mf_choose($g, $uid, $do, $target);
        return $err !== '' ? [$err, null] : ['', $n];
    }
    return ['phase', null];
}

// Чат комнаты. Писать: в лобби — всем вошедшим, днём и в голосование —
// живым; ночью общий чат молчит, а мафия (Мафия и Дон) пишет в свой.
// Выбывшие и зрители только читают. После конца партии переписка стирается.
function mf_talk(array $g, int $uid): array {
    $k = mf_idx($g, $uid);
    if ($k < 0) { return []; }
    $p = $g['players'][$k];
    switch ($g['phase']) {
        case 'lobby':
            return ['all'];
        case 'day':
        case 'vote':
            return $p['alive'] ? ['all'] : [];
        case 'night':
            return $p['alive'] && mf_team($p['role']) ? ['mafia'] : [];
    }
    return [];
}

// Что видно: общий чат — всем, кто открыл комнату; чат мафии — её команде,
// в том числе выбывшим.
function mf_hear(array $g, int $uid): array {
    if ($g['phase'] === 'done') { return []; }
    $k = mf_idx($g, $uid);
    return $k >= 0 && $g['phase'] !== 'lobby' && mf_team($g['players'][$k]['role']) ? ['all', 'mafia'] : ['all'];
}

// Почему нельзя написать в $chan: '' — можно.
function mf_say_error(array $g, int $uid, string $chan): string {
    if ($g['phase'] === 'done') { return 'over'; }
    if (!in_array($chan, CM_MAFIA_CHANS, true)) { return 'chan'; }
    $k = mf_idx($g, $uid);
    if ($k < 0) { return 'player'; }
    if (in_array($chan, mf_talk($g, $uid), true)) { return ''; }
    if (!$g['players'][$k]['alive']) { return 'dead'; }
    $team = $g['phase'] !== 'lobby' && mf_team($g['players'][$k]['role']);
    return $chan === 'mafia' && !$team ? 'chan' : 'phase';
}

// --------------------------------------------------------------------------
//  Хранение
// --------------------------------------------------------------------------

function cm_mafia_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_mafia LIMIT 1');
        $pdo->query('SELECT 1 FROM cm_mafia_chat LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

function cm_mafia_json($v): string {
    return (string)json_encode($v, JSON_UNESCAPED_UNICODE);
}

function cm_mafia_decode(string $s): array {
    $v = json_decode($s, true);
    return is_array($v) ? $v : [];
}

function cm_mafia_get(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_mafia WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    $g = ['id' => (int)$r['id'], 'chat_id' => (int)$r['chat_id'], 'host_id' => (int)$r['host_id'], 'msg_id' => (int)$r['msg_id'],
          'phase' => (string)$r['phase'], 'round' => (int)$r['round_no'], 'phase_at' => (int)$r['phase_at'],
          'due_at' => (int)$r['due_at'], 'winner' => (string)$r['winner'], 'idle' => (int)$r['idle'],
          'rev' => (int)$r['rev'], 'created_at' => (int)$r['created_at'], 'players' => [], 'acts' => [],
          'log' => cm_mafia_decode((string)$r['log'])];
    foreach (cm_mafia_decode((string)$r['players']) as $p) {
        $g['players'][] = ['id' => (int)$p['id'], 'name' => (string)$p['name'], 'u' => (string)($p['u'] ?? ''),
            'role' => (string)($p['role'] ?? ''), 'alive' => (bool)($p['alive'] ?? true), 'out' => (string)($p['out'] ?? ''),
            'mute' => (int)($p['mute'] ?? 0), 'last' => (int)($p['last'] ?? 0), 'self' => (bool)($p['self'] ?? false),
            'seen' => array_values((array)($p['seen'] ?? []))];
    }
    foreach (cm_mafia_decode((string)$r['acts']) as $uid => $a) {
        foreach ((array)$a as $do => $t) { $g['acts'][(int)$uid][(string)$do] = (int)$t; }
    }
    return $g;
}

// Незаконченная комната чата (лобби или игра); null — нет.
function cm_mafia_open(PDO $pdo, int $chatId): ?array {
    $st = $pdo->prepare("SELECT id FROM cm_mafia WHERE chat_id = :c AND phase <> 'done' ORDER BY id DESC LIMIT 1");
    $st->execute([':c' => $chatId]);
    $id = $st->fetchColumn();
    return $id !== false ? cm_mafia_get($pdo, (int)$id) : null;
}

// Записать $new поверх $old, если с чтения её никто не менял.
function cm_mafia_save(PDO $pdo, array $old, array $new): bool {
    $st = $pdo->prepare('UPDATE cm_mafia SET phase = :ph, round_no = :r, phase_at = :pa, due_at = :d, players = :p,
        acts = :a, log = :l, winner = :w, idle = :i, rev = :nrev WHERE id = :id AND rev = :rev');
    $st->execute([':ph' => $new['phase'], ':r' => $new['round'], ':pa' => $new['phase_at'], ':d' => $new['due_at'],
                  ':p' => cm_mafia_json($new['players']), ':a' => cm_mafia_json((object)$new['acts']),
                  ':l' => cm_mafia_json($new['log']), ':w' => $new['winner'], ':i' => $new['idle'],
                  ':nrev' => $old['rev'] + 1, ':id' => $old['id'], ':rev' => $old['rev']]);
    return $st->rowCount() > 0;
}

// Счёт в cm_game_stats (вид mafia): победа или поражение каждому игроку.
function cm_mafia_score(PDO $pdo, array $g): void {
    if (!in_array($g['winner'], ['town', 'mafia', 'maniac'], true)) { return; }
    foreach ($g['players'] as $p) {
        cm_game_score($pdo, $g['chat_id'], $p['id'], 'mafia', mf_won($p['role'], $g['winner']) ? 'wins' : 'losses');
    }
}

/**
 * Изменить комнату $id: сначала шаг по времени, потом действие $body
 * человека $user (null — только опрос), потом снова шаг (все выбрали — фаза
 * кончается сразу). Пишется, только если что-то поменялось; столкновение с
 * другим запросом — до 3 повторов. Ответ — [ошибка, игра, новые события
 * журнала]; ошибка 'none' — комнаты нет, 'busy' — не удалось записать.
 */
function cm_mafia_do(PDO $pdo, int $id, ?array $user, ?array $body, int $nowMs, ?callable $rand = null): array {
    $rand = $rand ?? function (int $min, int $max): int { return random_int($min, $max); };
    for ($try = 0; $try < 3; $try++) {
        $g = cm_mafia_get($pdo, $id);
        if ($g === null) { return ['none', null, []]; }
        $n = $g;
        $changed = false;
        $a = mf_advance($n, $nowMs);
        if ($a !== null) {
            $n = $a;
            $changed = true;
        }
        $err = '';
        if ($user !== null && $body !== null) {
            [$err, $b] = mf_apply($n, $user, $body, $nowMs, $rand);
            if ($b !== null) {
                $n = $b;
                $changed = true;
            }
        }
        $c = mf_advance($n, $nowMs);
        if ($c !== null) {
            $n = $c;
            $changed = true;
        }
        if (!$changed) { return [$err, $g, []]; }
        if (!cm_mafia_save($pdo, $g, $n)) { continue; }
        $n = cm_mafia_get($pdo, $id);
        $events = array_slice($n['log'], count($g['log']));
        if ($g['phase'] !== 'done' && $n['phase'] === 'done') {
            cm_mafia_score($pdo, $n);
            cm_mafia_chat_drop($pdo, $id);
        } elseif ($n['phase'] !== 'done') {
            cm_mafia_chat_events($pdo, $id, $events, $nowMs);
        }
        return [$err, $n, $events];
    }
    return ['busy', cm_mafia_get($pdo, $id), []];
}

// --------------------------------------------------------------------------
//  Комната глазами игрока — контракт мини-приложения (js/tg-mafia.js)
// --------------------------------------------------------------------------

function cm_mafia_view(array $g, int $uid, int $nowMs): array {
    $k = mf_idx($g, $uid);
    $me = $k >= 0 ? $g['players'][$k] : null;
    $lobby = $g['phase'] === 'lobby';
    $done = $g['phase'] === 'done';
    $myTeam = $me !== null && !$lobby && mf_team($me['role']);
    $players = [];
    foreach ($g['players'] as $p) {
        $team = $myTeam && mf_team($p['role']);
        $open = !$lobby && ($done || $p['id'] === $uid || $p['out'] !== '' || $team);
        $players[] = ['id' => $p['id'], 'name' => $p['name'], 'username' => $p['u'] !== '' ? $p['u'] : null,
                      'alive' => $p['alive'], 'out' => $p['out'] !== '' ? $p['out'] : null,
                      'role' => $open ? $p['role'] : null, 'team' => $team];
    }
    $acts = [];
    $team = [];
    $seen = [];
    if ($me !== null && !$done) {
        foreach (mf_actions($g, $me) as $do) {
            $acts[] = ['do' => $do, 'target' => $g['acts'][$uid][$do] ?? null, 'options' => mf_options($g, $me, $do)];
        }
        if ($myTeam && $g['phase'] === 'night') {
            foreach ($g['players'] as $p) {
                if ($p['id'] !== $uid && $p['alive'] && mf_team($p['role'])) {
                    $team[] = ['id' => $p['id'], 'target' => $g['acts'][$p['id']]['kill'] ?? null];
                }
            }
        }
    }
    if ($me !== null) {
        foreach ($me['seen'] as $s) { $seen[] = ['id' => (int)$s[0], 'res' => (string)$s[1], 'round' => (int)$s[2]]; }
    }
    $votes = [];
    if ($g['phase'] === 'vote') {
        foreach ($g['acts'] as $voter => $a) {
            if (isset($a['vote'])) { $votes[(string)$voter] = (int)$a['vote']; }
        }
    }
    return [
        'ok' => true, 'id' => $g['id'], 'rev' => $g['rev'], 'now' => $nowMs,
        'phase' => $g['phase'], 'round' => $g['round'],
        'due' => $g['due_at'] > 0 ? $g['due_at'] : null,
        'span' => $done ? 0 : CM_MAFIA_SPAN[$g['phase']] * 1000,
        'host' => $g['host_id'], 'lead' => $lobby || $done ? null : mf_lead($g), 'min' => CM_MAFIA_MIN, 'max' => CM_MAFIA_MAX,
        'me' => $me === null ? null : ['id' => $uid, 'role' => $lobby ? null : $me['role'], 'alive' => $me['alive'],
                                       'canVote' => $g['phase'] === 'vote' && in_array('vote', mf_actions($g, $me), true)],
        'players' => $players, 'acts' => $acts, 'team' => $team,
        'talk' => mf_talk($g, $uid), 'hear' => mf_hear($g, $uid),
        'votes' => $votes ? $votes : new stdClass(), 'seen' => $seen, 'log' => $g['log'],
        'winner' => $done ? $g['winner'] : null,
    ];
}

// --------------------------------------------------------------------------
//  Чат комнаты
// --------------------------------------------------------------------------

// Текст сообщения: одна строка без управляющих символов, не длиннее
// CM_MAFIA_SAY_MAX. Ссылки (кроме своего сайта) и слова из /admin/chat-filter
// прячутся сразу при записи: переписка живёт одну партию, исходник модератору
// не понадобится. '' — писать нечего.
function cm_mafia_text(string $text, array $rules): string {
    if (!mb_check_encoding($text, 'UTF-8')) { return ''; }
    $t = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $text);
    $t = trim((string)preg_replace('/\s{2,}/u', ' ', (string)$t));
    if ($t === '') { return ''; }
    $t = mb_substr($t, 0, CM_MAFIA_SAY_MAX);
    $f = chat_filter_fold($t);
    $c = $f === null ? null : chat_filter_links($f);
    $w = $c === null ? null : chat_filter_words($c, $rules);
    if ($w === null) { return CHAT_LINK_CUT; }
    return $c === $f && $w === $c ? $t : $w;
}

/**
 * Сообщение $user в канал $chan ('all' — общий, 'mafia' — тайный) комнаты $g.
 * Ответ — [ошибка, сообщение]: 'over', 'chan', 'player', 'dead', 'phase',
 * 'empty'. Если партия кончилась, пока писали, строка тут же стирается.
 */
function cm_mafia_say(PDO $pdo, array $g, array $user, string $chan, string $text, int $nowMs): array {
    $uid = (int)($user['id'] ?? 0);
    $err = mf_say_error($g, $uid, $chan);
    if ($err !== '') { return [$err, null]; }
    $body = cm_mafia_text($text, chat_filter_rules($pdo));
    if ($body === '') { return ['empty', null]; }
    $name = mb_substr($g['players'][mf_idx($g, $uid)]['name'], 0, 64);
    $pdo->prepare('INSERT INTO cm_mafia_chat (game_id, chan, user_id, name, body, at_ms) VALUES (:g, :c, :u, :n, :b, :at)')
        ->execute([':g' => $g['id'], ':c' => $chan, ':u' => $uid, ':n' => $name, ':b' => $body, ':at' => $nowMs]);
    $mid = (int)$pdo->lastInsertId();
    $st = $pdo->prepare('SELECT phase FROM cm_mafia WHERE id = :id');
    $st->execute([':id' => $g['id']]);
    if ($st->fetchColumn() === 'done') {
        $pdo->prepare('DELETE FROM cm_mafia_chat WHERE id = :id')->execute([':id' => $mid]);
        return ['over', null];
    }
    return ['', ['id' => $mid, 'from' => $uid, 'name' => $name, 'chan' => $chan, 'text' => $body, 'at' => $nowMs]];
}

// Переписка глазами $uid: сообщения новее $after (0 — последние
// CM_MAFIA_CHAT_LAST) из каналов, которые ему видны, по порядку.
function cm_mafia_chat(PDO $pdo, array $g, int $uid, int $after): array {
    $hear = mf_hear($g, $uid);
    if (!$hear) { return []; }
    $chan = in_array('mafia', $hear, true) ? "chan IN ('all', 'mafia')" : "chan = 'all'";
    $cols = 'SELECT id, chan, user_id, name, body, at_ms FROM cm_mafia_chat WHERE game_id = :g AND ' . $chan;
    if ($after > 0) {
        $st = $pdo->prepare($cols . ' AND id > :a ORDER BY id LIMIT ' . CM_MAFIA_CHAT_LAST);
        $st->execute([':g' => $g['id'], ':a' => $after]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    } else {
        $st = $pdo->prepare($cols . ' ORDER BY id DESC LIMIT ' . CM_MAFIA_CHAT_LAST);
        $st->execute([':g' => $g['id']]);
        $rows = array_reverse($st->fetchAll(PDO::FETCH_ASSOC));
    }
    $out = [];
    foreach ($rows as $r) {
        $out[] = ['id' => (int)$r['id'], 'from' => (int)$r['user_id'], 'name' => (string)$r['name'],
                  'chan' => (string)$r['chan'], 'text' => (string)$r['body'], 'at' => (int)$r['at_ms']];
    }
    return $out;
}

function cm_mafia_chat_drop(PDO $pdo, int $id): void {
    $pdo->prepare('DELETE FROM cm_mafia_chat WHERE game_id = :g')->execute([':g' => $id]);
}

// События партии из CM_MAFIA_CHAT_EVENTS — строками общего чата комнаты:
// user_id 0, имени нет, тело — JSON события из журнала (в журнале нет
// тайного: роль открыта только у выбывших). Текст и вид строки собирает
// мини-приложение. Конец партии сюда не попадает — чат тут же стирается.
function cm_mafia_chat_events(PDO $pdo, int $id, array $events, int $nowMs): void {
    $st = null;
    foreach ($events as $e) {
        if (!in_array((string)($e['t'] ?? ''), CM_MAFIA_CHAT_EVENTS, true)) { continue; }
        $st = $st ?? $pdo->prepare("INSERT INTO cm_mafia_chat (game_id, chan, user_id, name, body, at_ms) VALUES (:g, 'all', 0, '', :b, :at)");
        $st->execute([':g' => $id, ':b' => json_encode($e, JSON_UNESCAPED_UNICODE), ':at' => $nowMs]);
    }
}

// --------------------------------------------------------------------------
//  Сообщения в группе
// --------------------------------------------------------------------------

function cm_mafia_link(string $bot, int $id): string {
    return 'https://t.me/' . ltrim($bot, '@') . '?startapp=mf' . $id;
}

function cm_mafia_buttons(string $bot, int $id, string $key): array {
    return [[['text' => cm_t($key), 'url' => cm_mafia_link($bot, $id)]]];
}

function cm_mafia_role(string $role): string {
    return cm_t('mafia_r_' . (in_array($role, CM_MAFIA_ROLES, true) ? $role : 'civ'));
}

function cm_mafia_who(array $g, int $uid): string {
    $k = mf_idx($g, $uid);
    return $k >= 0 ? cm_who($uid, $g['players'][$k]['name']) : cm_who($uid, 'id' . $uid);
}

function cm_mafia_room_text(array $g): string {
    return cm_t('mafia_room', ['host' => cm_mafia_who($g, $g['host_id']), 'min' => CM_MAFIA_MIN, 'max' => CM_MAFIA_MAX]);
}

function cm_mafia_start_text(array $g): string {
    $names = [];
    foreach ($g['players'] as $p) { $names[] = cm_who($p['id'], $p['name']); }
    return cm_t('mafia_start', ['n' => count($names), 'names' => implode(', ', $names)]);
}

// Итог: кто победил и все роли (выбывшие — с пометкой).
function cm_mafia_result_text(array $g): string {
    $lines = [cm_t('mafia_win_' . $g['winner']), '', cm_t('mafia_roles')];
    foreach ($g['players'] as $p) {
        $lines[] = cm_t('mafia_role_line', ['name' => cm_who($p['id'], $p['name']), 'role' => cm_mafia_role($p['role']),
            'mark' => $p['alive'] ? '' : ' ' . cm_t('mafia_out_mark')]);
    }
    return implode("\n", $lines);
}

/**
 * События $events (только что записанные) — в группу. start — правка
 * сообщения комнаты; конец игры с победителем — итог с ролями отдельным
 * сообщением и правка сообщения комнаты; комната закрыта без игры или
 * игроки разошлись — только правка. Ход партии (ночь, утро, голосование,
 * кто выбыл) в группу не идёт — он в чате комнаты (cm_mafia_chat_events).
 * Бота в чате больше нет — молча.
 */
function cm_mafia_announce(PDO $pdo, array $cfg, callable $send, array $g, array $events, int $now): void {
    $edit = '';
    $line = '';
    foreach ($events as $e) {
        $t = (string)($e['t'] ?? '');
        if ($t === 'start') {
            $edit = cm_mafia_start_text($g);
        } elseif ($t === 'end') {
            $why = (string)($e['why'] ?? '');
            if ($why === 'lobby' || $why === 'host') {
                $edit = cm_t('mafia_closed');
            } elseif ($why === 'idle') {
                $edit = cm_t('mafia_idle');
            } else {
                $line = cm_mafia_result_text($g);
                $edit = cm_mafia_start_text($g) . "\n\n" . $line;
            }
        }
    }
    if ($edit === '' && $line === '') { return; }
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $g['chat_id'], $now);
    if ($ctx === null || $ctx['bot'] === '') { return; }
    $buttons = cm_mafia_buttons((string)$ctx['bot'], $g['id'], $g['phase'] === 'done' ? 'mafia_btn_view' : 'mafia_btn_open');
    if ($line !== '') {
        cm_say($ctx, $g['chat_id'], $line, ['buttons' => $buttons]);
    }
    if ($edit !== '') {
        cm_edit($ctx, $g['msg_id'], $edit, $buttons);
    }
}

// Из cm_games_tick раз в минуту: комнаты, где вышел срок фазы, а в
// мини-приложении никто не сидит. Сколько сдвинуто.
function cm_mafia_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_mafia_ready($pdo)) { return 0; }
    $st = $pdo->prepare("SELECT id FROM cm_mafia WHERE phase <> 'done' AND due_at > 0 AND due_at <= :ms ORDER BY id LIMIT 50");
    $st->execute([':ms' => $now * 1000]);
    $n = 0;
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        [, $g, $events] = cm_mafia_do($pdo, (int)$id, null, null, $now * 1000);
        if ($g === null || !$events) { continue; }
        cm_mafia_announce($pdo, $cfg, $send, $g, $events, $now);
        $n++;
    }
    // Строки, записанные в миг конца партии, мимо cm_mafia_chat_drop.
    $pdo->exec("DELETE FROM cm_mafia_chat WHERE game_id IN (SELECT id FROM cm_mafia WHERE phase = 'done')");
    return $n;
}

// --------------------------------------------------------------------------
//  Команда
// --------------------------------------------------------------------------

// «мафия» / «/mafia» в группе — комната с кнопкой. Уже есть незаконченная —
// её кнопка (сначала шаг по времени: лобби могло истечь).
function cm_cmd_mafia(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_mafia_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $bot = (string)$ctx['bot'];
    if (!preg_match('/^[A-Za-z0-9_]{3,64}\z/', $bot)) {
        cm_reply($ctx, cm_t('mafia_no_bot'));
        return;
    }
    $chatId = (int)$ctx['chat']['chat_id'];
    $nowMs = (int)$ctx['now'] * 1000;
    $open = cm_mafia_open($pdo, $chatId);
    if ($open !== null) {
        [, $g, $events] = cm_mafia_do($pdo, $open['id'], null, null, $nowMs);
        if ($g !== null && $events) { cm_mafia_announce($pdo, $ctx['cfg'], $ctx['send'], $g, $events, (int)$ctx['now']); }
        if ($g !== null && $g['phase'] !== 'done') {
            cm_reply($ctx, cm_t('mafia_busy'), true, ['buttons' => cm_mafia_buttons($bot, $g['id'], 'mafia_btn_room')]);
            return;
        }
    }
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : ['id' => $ctx['actor']];
    $u = (string)($from['username'] ?? '');
    $host = mf_new_player((int)$ctx['actor'], cm_display_name($from), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '');
    $pdo->prepare("INSERT INTO cm_mafia (chat_id, host_id, msg_id, phase, round_no, phase_at, due_at, players, acts, log,
                   winner, idle, rev, created_at)
                   VALUES (:c, :h, 0, 'lobby', 0, :pa, :d, :p, '{}', '[]', '', 0, 0, :n)")
        ->execute([':c' => $chatId, ':h' => $host['id'], ':pa' => $nowMs, ':d' => $nowMs + CM_MAFIA_SPAN['lobby'] * 1000,
                   ':p' => cm_mafia_json([$host]), ':n' => (int)$ctx['now']]);
    $g = cm_mafia_get($pdo, (int)$pdo->lastInsertId());
    $mid = cm_reply($ctx, cm_mafia_room_text($g), false, ['buttons' => cm_mafia_buttons($bot, $g['id'], 'mafia_btn_room')]);
    if ($mid <= 0) {
        $pdo->prepare('DELETE FROM cm_mafia WHERE id = :id')->execute([':id' => $g['id']]);
        return;
    }
    $pdo->prepare('UPDATE cm_mafia SET msg_id = :m WHERE id = :id')->execute([':m' => $mid, ':id' => $g['id']]);
}
