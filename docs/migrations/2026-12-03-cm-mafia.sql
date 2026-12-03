-- Чат-менеджер: «Мафия» в мини-приложении. Код — api/lib/cm/mafia.php
-- (правила и комната), api/cm_mafia.php (запросы мини-приложения),
-- js/tg-mafia.js; спека — docs/superpowers/specs/2026-12-03-tg-mafia-design.md.
-- Запускать один раз, ПОСЛЕ 2026-11-08-chat-manager-games.sql. Пока таблицы
-- нет, «мафия» отвечает «ещё не настроено», остальной бот работает как
-- раньше. Счёт — в cm_game_stats этапа 3 (kind = 'mafia').
--
-- Одна строка — одна комната. phase: lobby, night, day, vote, done.
-- Время — в миллисекундах: phase_at — начало фазы, due_at — её срок (0 —
-- игра закончена). players — JSON-список игроков с ролями, acts — ходы
-- текущей фазы, log — журнал событий. winner: town, mafia, maniac, none
-- (закрыта без игры или игроки разошлись). idle — фаз подряд без ходов.
-- rev растёт с каждым изменением: запись идёт условием «rev не менялся».
--
-- cm_mafia_chat — чат комнаты на время партии: chan all (общий) или mafia
-- (тайный чат мафии), время в миллисекундах. Строки партии стираются, как
-- только она закончилась, — история после матча не хранится.

CREATE TABLE IF NOT EXISTS cm_mafia (
  id         INT UNSIGNED      NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chat_id    BIGINT            NOT NULL,
  host_id    BIGINT            NOT NULL,
  msg_id     BIGINT            NOT NULL DEFAULT 0,
  phase      VARCHAR(5)        NOT NULL DEFAULT 'lobby',
  round_no   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  phase_at   BIGINT UNSIGNED   NOT NULL,
  due_at     BIGINT UNSIGNED   NOT NULL DEFAULT 0,
  players    TEXT              NOT NULL,
  acts       TEXT              NOT NULL,
  log        TEXT              NOT NULL,
  winner     VARCHAR(6)        NOT NULL DEFAULT '',
  idle       TINYINT UNSIGNED  NOT NULL DEFAULT 0,
  rev        INT UNSIGNED      NOT NULL DEFAULT 0,
  created_at BIGINT UNSIGNED   NOT NULL,
  KEY idx_chat (chat_id, phase),
  KEY idx_due (phase, due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cm_mafia_chat (
  id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id INT UNSIGNED    NOT NULL,
  chan    VARCHAR(5)      NOT NULL,
  user_id BIGINT          NOT NULL,
  name    VARCHAR(64)     NOT NULL,
  body    VARCHAR(600)    NOT NULL,
  at_ms   BIGINT UNSIGNED NOT NULL,
  KEY idx_game (game_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
