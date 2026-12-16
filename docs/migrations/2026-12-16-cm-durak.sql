-- Чат-менеджер: «Дурак» в мини-приложении. Код — api/lib/cm/durak.php
-- (правила и комната), api/cm_durak.php (запросы мини-приложения),
-- js/tg-durak.js; спека — docs/superpowers/specs/2026-12-16-tg-durak-design.md.
-- Запускать один раз, ПОСЛЕ 2026-11-08-chat-manager-games.sql. Пока таблиц
-- нет, «дурак» отвечает «ещё не настроено», остальной бот работает как
-- раньше. Счёт — в cm_game_stats этапа 3 (kind = 'durak').
--
-- Одна строка — одна комната. phase: lobby, play, end, done. round_no — номер
-- партии в комнате («Ещё раз» — следующая). Время — в миллисекундах:
-- phase_at — начало фазы, due_at — срок текущего ожидания (0 — ждать нечего).
-- rules — JSON правил создателя (deck, flip, throw, cheat). players — JSON
-- игроков по местам: имя, рука, просрочки, место выхода, пойман ли, пас.
-- state — JSON стола: колода, козырь, пары на столе с пометкой шулерства,
-- атакующий, защищающийся, «беру», отбой, номер последнего события. Руки и
-- пометки шулерства наружу отдаёт только cm_durak_view. log — последние
-- события партии. fool — id дурака, 0 — ничья, -1 — итога нет; why: fool,
-- late, gave, draw, lobby, host. rev растёт с каждым изменением: запись идёт
-- условием «rev не менялся».
--
-- cm_durak_chat — чат комнаты (игроки и зрители), время в миллисекундах.
-- Строки стираются, как только комната закрылась.

CREATE TABLE IF NOT EXISTS cm_durak (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chat_id     BIGINT           NOT NULL,
  host_id     BIGINT           NOT NULL,
  msg_id      BIGINT           NOT NULL DEFAULT 0,
  phase       VARCHAR(6)       NOT NULL DEFAULT 'lobby',
  round_no    INT UNSIGNED     NOT NULL DEFAULT 0,
  phase_at    BIGINT UNSIGNED  NOT NULL,
  due_at      BIGINT UNSIGNED  NOT NULL DEFAULT 0,
  rules       VARCHAR(255)     NOT NULL,
  players     MEDIUMTEXT       NOT NULL,
  state       MEDIUMTEXT       NOT NULL,
  log         MEDIUMTEXT       NOT NULL,
  fool        BIGINT           NOT NULL DEFAULT -1,
  why         VARCHAR(6)       NOT NULL DEFAULT '',
  rev         INT UNSIGNED     NOT NULL DEFAULT 0,
  created_at  BIGINT UNSIGNED  NOT NULL,
  KEY idx_host (chat_id, host_id, phase),
  KEY idx_due (phase, due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cm_durak_chat (
  id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id INT UNSIGNED    NOT NULL,
  user_id BIGINT          NOT NULL,
  name    VARCHAR(64)     NOT NULL,
  body    VARCHAR(600)    NOT NULL,
  at_ms   BIGINT UNSIGNED NOT NULL,
  KEY idx_game (game_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
