-- Чат-менеджер: «Морской бой» в мини-приложении. Код — api/lib/cm/sea.php
-- (правила и комната), api/cm_sea.php (запросы мини-приложения),
-- js/tg-sea.js; спека — docs/superpowers/specs/2026-12-07-tg-seabattle-design.md.
-- Запускать один раз, ПОСЛЕ 2026-11-08-chat-manager-games.sql. Пока таблиц
-- нет, «морской бой» отвечает «ещё не настроено», остальной бот работает
-- как раньше. Счёт — в cm_game_stats этапа 3 (kind = 'sea').
--
-- Одна строка — одна комната. phase: lobby, place, battle, done. invite_id —
-- вызванный командой ответом / @ником (0 — сесть может любой). turn_id — чей
-- выстрел, first_id — кто стрелял первым. Время — в миллисекундах: phase_at
-- — начало фазы, due_at — срок фазы или выстрела (0 — партия кончилась).
-- players — JSON двух игроков (флот, клетки поля, просрочки, выстрелы), log —
-- журнал (посадка, начало боя, выстрелы, конец). winner — id победителя или
-- 0; why: fleet, late, gave, idle, lobby, host. rev растёт с каждым
-- изменением: запись идёт условием «rev не менялся».
--
-- cm_sea_chat — чат комнаты на время партии (игроки и зрители), время в
-- миллисекундах. Строки партии стираются, как только она закончилась.

CREATE TABLE IF NOT EXISTS cm_sea (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chat_id     BIGINT           NOT NULL,
  host_id     BIGINT           NOT NULL,
  invite_id   BIGINT           NOT NULL DEFAULT 0,
  invite_name VARCHAR(64)      NOT NULL DEFAULT '',
  msg_id      BIGINT           NOT NULL DEFAULT 0,
  phase       VARCHAR(6)       NOT NULL DEFAULT 'lobby',
  turn_id     BIGINT           NOT NULL DEFAULT 0,
  first_id    BIGINT           NOT NULL DEFAULT 0,
  phase_at    BIGINT UNSIGNED  NOT NULL,
  due_at      BIGINT UNSIGNED  NOT NULL DEFAULT 0,
  players     TEXT             NOT NULL,
  log         MEDIUMTEXT       NOT NULL,
  winner      BIGINT           NOT NULL DEFAULT 0,
  why         VARCHAR(6)       NOT NULL DEFAULT '',
  rev         INT UNSIGNED     NOT NULL DEFAULT 0,
  created_at  BIGINT UNSIGNED  NOT NULL,
  KEY idx_host (chat_id, host_id, phase),
  KEY idx_due (phase, due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cm_sea_chat (
  id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id INT UNSIGNED    NOT NULL,
  user_id BIGINT          NOT NULL,
  name    VARCHAR(64)     NOT NULL,
  body    VARCHAR(600)    NOT NULL,
  at_ms   BIGINT UNSIGNED NOT NULL,
  KEY idx_game (game_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
