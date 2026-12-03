<?php
// Чёрный список: кого человек заблокировал у себя в чате.
//
// Блок взаимный по действию, а не по записи: строка одна (кто → кого), но
// писать друг другу не может ни один из двоих. Иначе заблокировавший мог бы
// продолжать писать тому, кто ответить уже не в силах, — это не защита, а
// трибуна.
//
// Только переписка. Объявления на /trading, профиль, отзывы остаются как
// были: так решил владелец (2026-12-04). Отзыв после сделки в особенности —
// заблокировать мошенника и оставить ему единицу должно быть можно.
//
// Таблицы может не быть (миграция 2026-12-04-user-blocks.sql выполняется
// руками) — тогда никто никого не блокирует, чат работает как раньше, а
// кнопка отвечает 503.

// Потолок списка. Больше — уже не человек, а скрипт, перебирающий id.
const BLOCKS_MAX = 500;

function blocks_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM user_blocks LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

/**
 * Все блоки, где участвует $me: ['mine' => [id => true], 'theirs' => [id => true]].
 * mine — кого заблокировал я, theirs — кто заблокировал меня. Одним запросом:
 * список диалогов спрашивает это про каждого собеседника.
 */
function blocks_of(PDO $pdo, string $me): array {
    $out = ['mine' => [], 'theirs' => []];
    if ($me === '') { return $out; }
    try {
        $st = $pdo->prepare('SELECT user_id, blocked_id FROM user_blocks WHERE user_id = :me OR blocked_id = :me');
        $st->execute([':me' => $me]);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $by = (string)$r['user_id'];
            $to = (string)$r['blocked_id'];
            if ($by === $me) { $out['mine'][$to] = true; }
            if ($to === $me) { $out['theirs'][$by] = true; }
        }
    } catch (PDOException $e) {
        // таблицы ещё нет
    }
    return $out;
}

/**
 * Как обстоит дело между мной и собеседником: 'me' — я его заблокировал,
 * 'peer' — он меня, '' — никто. Если оба, главное — моё: снять его я могу сам.
 */
function block_state_of(array $blocks, string $peer): string {
    if (isset($blocks['mine'][$peer]))   { return 'me'; }
    if (isset($blocks['theirs'][$peer])) { return 'peer'; }
    return '';
}

function block_between(PDO $pdo, string $me, string $peer): string {
    if ($me === '' || $peer === '') { return ''; }
    try {
        $st = $pdo->prepare('SELECT user_id FROM user_blocks
                              WHERE (user_id = :a AND blocked_id = :b) OR (user_id = :b AND blocked_id = :a)');
        $st->execute([':a' => $me, ':b' => $peer]);
        $by = array_map('strval', $st->fetchAll(PDO::FETCH_COLUMN));
    } catch (PDOException $e) {
        return '';
    }
    if (in_array($me, $by, true))   { return 'me'; }
    if (in_array($peer, $by, true)) { return 'peer'; }
    return '';
}

/**
 * Заблокировать ($on) или разблокировать. [код, тело] — как у чата.
 *
 * Повтор безвреден в обе стороны: второй блок не заводит вторую строку,
 * снятие несуществующего — не ошибка. Кнопка из старой вкладки не должна
 * показывать человеку «не получилось» за то, что уже сделано.
 */
function block_set(PDO $pdo, string $me, string $peerRaw, bool $on, int $now): array {
    if ($me === '') { return [401, ['ok' => false, 'error' => 'not_logged_in']]; }
    if (!blocks_ready($pdo)) { return [503, ['ok' => false, 'error' => 'not_ready']]; }

    $peer = preg_match('/^\d{1,20}\z/', $peerRaw) === 1 ? ltrim($peerRaw, '0') : '';
    if ($peer === '')  { return [400, ['ok' => false, 'error' => 'bad_user']]; }
    if ($peer === $me) { return [400, ['ok' => false, 'error' => 'self']]; }

    if (!$on) {
        $pdo->prepare('DELETE FROM user_blocks WHERE user_id = :me AND blocked_id = :p')
            ->execute([':me' => $me, ':p' => $peer]);
        return [200, ['ok' => true, 'user' => $peer, 'blocked' => false]];
    }

    $st = $pdo->prepare('SELECT 1 FROM users WHERE roblox_id = :id');
    $st->execute([':id' => $peer]);
    if ($st->fetchColumn() === false) { return [404, ['ok' => false, 'error' => 'no_user']]; }

    $has = $pdo->prepare('SELECT 1 FROM user_blocks WHERE user_id = :me AND blocked_id = :p');
    $has->execute([':me' => $me, ':p' => $peer]);
    if ($has->fetchColumn() !== false) {
        return [200, ['ok' => true, 'user' => $peer, 'blocked' => true]];
    }

    $n = $pdo->prepare('SELECT COUNT(*) FROM user_blocks WHERE user_id = :me');
    $n->execute([':me' => $me]);
    if ((int)$n->fetchColumn() >= BLOCKS_MAX) { return [400, ['ok' => false, 'error' => 'too_many']]; }

    try {
        $pdo->prepare('INSERT INTO user_blocks (user_id, blocked_id, created_at) VALUES (:me, :p, :at)')
            ->execute([':me' => $me, ':p' => $peer, ':at' => $now]);
    } catch (PDOException $e) {
        // гонка двух вкладок: строку уже вставила соседняя
    }
    return [200, ['ok' => true, 'user' => $peer, 'blocked' => true]];
}

/**
 * Мой чёрный список, свежие сверху: карточки людей (как собеседники в чате)
 * и когда заблокирован. Кто ни разу не входил на сайт, в users нет — такого
 * и заблокировать нельзя, так что пропусков тут не бывает, кроме удалённых.
 */
function block_list(PDO $pdo, string $me, int $now): array {
    if ($me === '') { return []; }
    try {
        $st = $pdo->prepare('SELECT blocked_id, created_at FROM user_blocks WHERE user_id = :me
                           ORDER BY created_at DESC, blocked_id DESC LIMIT ' . (int)BLOCKS_MAX);
        $st->execute([':me' => $me]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (PDOException $e) {
        return [];
    }
    if (!$rows) { return []; }
    $users = chat_users_by_id($pdo, array_column($rows, 'blocked_id'), $now);
    $out = [];
    foreach ($rows as $r) {
        $u = $users[(string)$r['blocked_id']] ?? null;
        if (!$u) { continue; }
        $out[] = [
            'id'     => $u['id'],
            'nick'   => $u['nick'],
            'handle' => $u['handle'],
            'avatar' => $u['avatar'],
            'at'     => (int)$r['created_at'],
        ];
    }
    return $out;
}
