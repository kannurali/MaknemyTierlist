-- Чат-менеджер: русские шашки в мини-приложении. Код — api/lib/checkers.php
-- (правила), api/lib/cm/checkers.php (партия), api/cm_checkers.php (запросы
-- мини-приложения), js/tg-checkers.js; описание — docs/chat-manager.md.
-- Запускать один раз, ПОСЛЕ 2026-11-08-chat-manager-games.sql. Пока таблицы
-- нет, «шашки» отвечают «ещё не настроено», остальной бот работает как
-- раньше. Счёт партий — в cm_game_stats этапа 3 (kind = 'checkers').
--
-- board — доска строкой: 64 знака от a1 до h8 ('.' пусто, w/b — простые,
-- W/B — дамки); turn — чей ход (w, b); quiet — полуходы подряд только
-- дамками без взятий (правило 15 ходов). moves — ходы через пробел (c3-d4,
-- c3:e5:g3). Время — в миллисекундах, как у cm_chess: turn_at — начало
-- текущего хода, due_at — когда у ходящего кончится время или срок первого
-- хода (0 — партия закончена). draw_by — кто предлагает ничью: w, b или ''.
-- status: on, done; result: 1-0, 0-1, 1/2, abort; reason: wipe, blocked,
-- resign, time, repeat, kings, agreed, abort. rev растёт с каждым
-- изменением: ход пишется условием «rev не менялся».

CREATE TABLE IF NOT EXISTS cm_checkers (
  id         INT UNSIGNED    NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chat_id    BIGINT          NOT NULL,
  white_id   BIGINT          NOT NULL,
  black_id   BIGINT          NOT NULL,
  base_ms    INT UNSIGNED    NOT NULL,
  white_ms   INT             NOT NULL,
  black_ms   INT             NOT NULL,
  board      CHAR(64)        NOT NULL,
  turn       CHAR(1)         NOT NULL DEFAULT 'w',
  quiet      SMALLINT        NOT NULL DEFAULT 0,
  moves      TEXT            NOT NULL,
  turn_at    BIGINT UNSIGNED NOT NULL,
  due_at     BIGINT UNSIGNED NOT NULL DEFAULT 0,
  draw_by    CHAR(1)         NOT NULL DEFAULT '',
  msg_id     BIGINT          NOT NULL DEFAULT 0,
  status     VARCHAR(4)      NOT NULL DEFAULT 'on',
  result     VARCHAR(5)      NOT NULL DEFAULT '',
  reason     VARCHAR(9)      NOT NULL DEFAULT '',
  rev        INT UNSIGNED    NOT NULL DEFAULT 0,
  created_at BIGINT UNSIGNED NOT NULL,
  KEY idx_due (status, due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
