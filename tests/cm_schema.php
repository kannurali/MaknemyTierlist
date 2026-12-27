<?php
// Таблицы чат-менеджера для SQLite (тесты). Зеркалят
// docs/migrations/2026-11-07-chat-manager.sql: колонки и ключи те же, типы
// упрощены. Меняешь миграцию — меняй и здесь. tg_links — чужая таблица
// (docs/migrations/2026-09-23-telegram.sql): по ней узнаём сотрудников сайта.

function cm_sqlite_tables(PDO $pdo): void {
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_chats (
        chat_id INTEGER PRIMARY KEY, title TEXT NOT NULL DEFAULT '', username TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1, owner_id INTEGER NOT NULL DEFAULT 0, tg_owner_id INTEGER NOT NULL DEFAULT 0,
        admins TEXT NULL, admins_at INTEGER NOT NULL DEFAULT 0, settings TEXT NULL,
        report_chat_id INTEGER NOT NULL DEFAULT 0, rights_warned_at INTEGER NOT NULL DEFAULT 0,
        sent_window INTEGER NOT NULL DEFAULT 0, sent_count INTEGER NOT NULL DEFAULT 0,
        added_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_members (
        chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL, lvl INTEGER NOT NULL DEFAULT 0,
        joined_at INTEGER NOT NULL DEFAULT 0, last_seen INTEGER NOT NULL DEFAULT 0,
        greeted_at INTEGER NOT NULL DEFAULT 0, left_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (chat_id, user_id))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_users (
        user_id INTEGER PRIMARY KEY, username TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_msgs (
        chat_id INTEGER NOT NULL, message_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
        text_hash TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, PRIMARY KEY (chat_id, message_id))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_punishments (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
        kind TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', by_id INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, until_at INTEGER NOT NULL DEFAULT 0,
        lifted_at INTEGER NOT NULL DEFAULT 0, lifted_by INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_rank_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
        by_id INTEGER NOT NULL DEFAULT 0, old_lvl INTEGER NOT NULL DEFAULT 0, new_lvl INTEGER NOT NULL DEFAULT 0,
        at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, message_id INTEGER NOT NULL,
        reporter_id INTEGER NOT NULL, target_id INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open', handled_by INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, handled_at INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_spam (
        user_id INTEGER PRIMARY KEY, reason TEXT NOT NULL DEFAULT '', added_by TEXT NOT NULL DEFAULT '',
        added_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_words (
        chat_id INTEGER NOT NULL, word TEXT NOT NULL, PRIMARY KEY (chat_id, word))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_notes (
        chat_id INTEGER NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, entities TEXT NULL,
        by_id INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, PRIMARY KEY (chat_id, name))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_timers (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, run_at INTEGER NOT NULL,
        body TEXT NOT NULL, by_id INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
        done_at INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_queue (
        chat_id INTEGER NOT NULL, message_id INTEGER NOT NULL, delete_at INTEGER NOT NULL,
        PRIMARY KEY (chat_id, message_id))");
    // этап 2 — docs/migrations/2026-11-08-chat-manager-activity.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_stats (
        chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL, day INTEGER NOT NULL,
        msgs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (chat_id, user_id, day))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_profiles (
        user_id INTEGER PRIMARY KEY, gender TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
        birthday TEXT NOT NULL DEFAULT '', about TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_rep (
        chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL, score INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (chat_id, user_id))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_rep_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, from_id INTEGER NOT NULL,
        to_id INTEGER NOT NULL, delta INTEGER NOT NULL, at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_awards (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
        level INTEGER NOT NULL, reason TEXT NOT NULL, by_id INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, until_at INTEGER NOT NULL DEFAULT 0, removed_at INTEGER NOT NULL DEFAULT 0)");
    // этап 3 — docs/migrations/2026-11-08-chat-manager-games.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_offers (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, kind TEXT NOT NULL,
        from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, ref_id INTEGER NOT NULL DEFAULT 0,
        msg_id INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_games (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, kind TEXT NOT NULL,
        a_id INTEGER NOT NULL, b_id INTEGER NOT NULL, turn_id INTEGER NOT NULL, state TEXT NOT NULL DEFAULT '{}',
        msg_id INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'on', winner_id INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_game_stats (
        chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL, kind TEXT NOT NULL, wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0, draws INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (chat_id, user_id, kind))");
    // шахматы — docs/migrations/2026-11-08-cm-chess.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_chess (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, white_id INTEGER NOT NULL,
        black_id INTEGER NOT NULL, base_ms INTEGER NOT NULL, white_ms INTEGER NOT NULL, black_ms INTEGER NOT NULL,
        fen TEXT NOT NULL, moves TEXT NOT NULL, san TEXT NOT NULL, turn_at INTEGER NOT NULL,
        due_at INTEGER NOT NULL DEFAULT 0, draw_by TEXT NOT NULL DEFAULT '', msg_id INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'on', result TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '',
        rev INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
    // docs/migrations/2026-11-28-cm-chess960.sql
    $pdo->exec("ALTER TABLE cm_chess ADD COLUMN start_fen TEXT NOT NULL DEFAULT ''");
    // docs/migrations/2026-12-07-cm-chess-premove.sql
    $pdo->exec("ALTER TABLE cm_chess ADD COLUMN premove TEXT NOT NULL DEFAULT ''");
    // docs/migrations/2026-12-15-cm-chess-fog.sql
    $pdo->exec("ALTER TABLE cm_chess ADD COLUMN fog INTEGER NOT NULL DEFAULT 0");
    // docs/migrations/2026-12-17-cm-chess-times.sql
    $pdo->exec("ALTER TABLE cm_chess ADD COLUMN times TEXT NULL");
    // шашки — docs/migrations/2026-12-07-cm-checkers.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_checkers (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, white_id INTEGER NOT NULL,
        black_id INTEGER NOT NULL, base_ms INTEGER NOT NULL, white_ms INTEGER NOT NULL, black_ms INTEGER NOT NULL,
        board TEXT NOT NULL, turn TEXT NOT NULL DEFAULT 'w', quiet INTEGER NOT NULL DEFAULT 0, moves TEXT NOT NULL,
        turn_at INTEGER NOT NULL, due_at INTEGER NOT NULL DEFAULT 0, draw_by TEXT NOT NULL DEFAULT '',
        msg_id INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'on', result TEXT NOT NULL DEFAULT '',
        reason TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
    // мафия — docs/migrations/2026-12-03-cm-mafia.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_mafia (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, host_id INTEGER NOT NULL,
        msg_id INTEGER NOT NULL DEFAULT 0, phase TEXT NOT NULL DEFAULT 'lobby', round_no INTEGER NOT NULL DEFAULT 0,
        phase_at INTEGER NOT NULL, due_at INTEGER NOT NULL DEFAULT 0, players TEXT NOT NULL, acts TEXT NOT NULL,
        log TEXT NOT NULL, winner TEXT NOT NULL DEFAULT '', idle INTEGER NOT NULL DEFAULT 0,
        rev INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_mafia_chat (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL, chan TEXT NOT NULL,
        user_id INTEGER NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, at_ms INTEGER NOT NULL)");
    // морской бой — docs/migrations/2026-12-07-cm-sea.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_sea (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, host_id INTEGER NOT NULL,
        invite_id INTEGER NOT NULL DEFAULT 0, invite_name TEXT NOT NULL DEFAULT '', msg_id INTEGER NOT NULL DEFAULT 0,
        phase TEXT NOT NULL DEFAULT 'lobby', turn_id INTEGER NOT NULL DEFAULT 0, first_id INTEGER NOT NULL DEFAULT 0,
        phase_at INTEGER NOT NULL, due_at INTEGER NOT NULL DEFAULT 0, players TEXT NOT NULL, log TEXT NOT NULL,
        winner INTEGER NOT NULL DEFAULT 0, why TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_sea_chat (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
        name TEXT NOT NULL, body TEXT NOT NULL, at_ms INTEGER NOT NULL)");
    // дурак — docs/migrations/2026-12-16-cm-durak.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_durak (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, host_id INTEGER NOT NULL,
        msg_id INTEGER NOT NULL DEFAULT 0, phase TEXT NOT NULL DEFAULT 'lobby', round_no INTEGER NOT NULL DEFAULT 0,
        phase_at INTEGER NOT NULL, due_at INTEGER NOT NULL DEFAULT 0, rules TEXT NOT NULL, players TEXT NOT NULL,
        state TEXT NOT NULL, log TEXT NOT NULL, fool INTEGER NOT NULL DEFAULT -1, why TEXT NOT NULL DEFAULT '',
        rev INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_durak_chat (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
        name TEXT NOT NULL, body TEXT NOT NULL, at_ms INTEGER NOT NULL)");
    // покер — docs/migrations/2026-12-28-cm-poker.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_poker (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, host_id INTEGER NOT NULL,
        msg_id INTEGER NOT NULL DEFAULT 0, phase TEXT NOT NULL DEFAULT 'lobby', hand_no INTEGER NOT NULL DEFAULT 0,
        phase_at INTEGER NOT NULL, due_at INTEGER NOT NULL DEFAULT 0, buy INTEGER NOT NULL, players TEXT NOT NULL,
        state TEXT NOT NULL, log TEXT NOT NULL, why TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_couples (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, a_id INTEGER NOT NULL, b_id INTEGER NOT NULL,
        since INTEGER NOT NULL, xp INTEGER NOT NULL DEFAULT 0, xp_day INTEGER NOT NULL DEFAULT 0,
        xp_today INTEGER NOT NULL DEFAULT 0, ended_at INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_marriages (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, a_id INTEGER NOT NULL, b_id INTEGER NOT NULL,
        since INTEGER NOT NULL, ended_at INTEGER NOT NULL DEFAULT 0, ended_by INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_clans (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, name TEXT NOT NULL, name_key TEXT NOT NULL,
        owner_id INTEGER NOT NULL, about TEXT NOT NULL DEFAULT '', is_open INTEGER NOT NULL DEFAULT 1,
        called_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, UNIQUE (chat_id, name_key))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_clan_members (
        chat_id INTEGER NOT NULL, user_id INTEGER NOT NULL, clan_id INTEGER NOT NULL, joined_at INTEGER NOT NULL,
        PRIMARY KEY (chat_id, user_id))");
    // docs/migrations/2026-11-08-cm-coins.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_coins (
        user_id INTEGER PRIMARY KEY, coins INTEGER NOT NULL DEFAULT 0, farms INTEGER NOT NULL DEFAULT 0,
        farm_at INTEGER NOT NULL DEFAULT 0, boost INTEGER NOT NULL DEFAULT 1,
        boost_mut INTEGER NOT NULL DEFAULT 1)");
    // docs/migrations/2026-12-21-cm-lab.sql
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_lab (
        user_id INTEGER PRIMARY KEY, virus TEXT NOT NULL DEFAULT '', contag INTEGER NOT NULL DEFAULT 1,
        lethal INTEGER NOT NULL DEFAULT 1, immun INTEGER NOT NULL DEFAULT 1, lab INTEGER NOT NULL DEFAULT 1,
        tubes INTEGER NOT NULL DEFAULT 3, speed INTEGER NOT NULL DEFAULT 0, used TEXT NOT NULL DEFAULT '[]',
        muts INTEGER NOT NULL DEFAULT 0, kills INTEGER NOT NULL DEFAULT 0, hits INTEGER NOT NULL DEFAULT 0,
        deaths INTEGER NOT NULL DEFAULT 0, off_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cm_lab_ill (
        user_id INTEGER NOT NULL, owner_id INTEGER NOT NULL, from_id INTEGER NOT NULL, chat_id INTEGER NOT NULL,
        hop INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'ill', checks INTEGER NOT NULL DEFAULT 0,
        at INTEGER NOT NULL, next_at INTEGER NOT NULL, end_at INTEGER NOT NULL DEFAULT 0,
        said INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (user_id, owner_id))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS tg_links (
        user_id INTEGER PRIMARY KEY, chat_id INTEGER NOT NULL, tg_name TEXT NOT NULL DEFAULT '',
        lang TEXT NOT NULL DEFAULT 'ru', linked_at INTEGER NOT NULL)");
}
