-- Чат-менеджер: «Покер» в мини-приложении. Код — api/lib/cm/poker.php
-- (правила и комната), api/cm_poker.php (запросы мини-приложения),
-- js/tg-poker.js; спека — docs/superpowers/specs/2026-12-28-tg-poker-design.md.
-- Запускать один раз, ПОСЛЕ 2026-11-08-cm-coins.sql: игра идёт на монеты. Пока
-- таблицы нет, «покер» отвечает «ещё не настроено», остальной бот работает как
-- раньше. Счёт — в cm_game_stats этапа 3 (kind = 'poker').
--
-- Одна строка — один стол. phase: lobby, play, done. hand_no — номер раздачи.
-- Время — в миллисекундах: phase_at — начало фазы, due_at — срок текущего
-- ожидания (0 — ждать нечего). buy — вход в монетах. players — JSON игроков по
-- местам: имя, фишки, карты, ставка. state — JSON раздачи: колода, карты
-- стола, чей ход, итог, а также сколько каждый внёс и забрал (tot). Чужие карты
-- и колоду наружу не отдаёт никто, кроме cm_poker_view при вскрытии. log —
-- последние события. rev растёт с каждым изменением: запись идёт условием «rev
-- не менялся», и в той же транзакции ходят монеты cm_coins.
--
-- Фишки незакрытых столов — это монеты игроков. Удалять строки с phase = 'play'
-- нельзя: монеты с них в кошельки не вернутся.

CREATE TABLE IF NOT EXISTS cm_poker (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chat_id     BIGINT           NOT NULL,
  host_id     BIGINT           NOT NULL,
  msg_id      BIGINT           NOT NULL DEFAULT 0,
  phase       VARCHAR(6)       NOT NULL DEFAULT 'lobby',
  hand_no     INT UNSIGNED     NOT NULL DEFAULT 0,
  phase_at    BIGINT UNSIGNED  NOT NULL,
  due_at      BIGINT UNSIGNED  NOT NULL DEFAULT 0,
  buy         INT UNSIGNED     NOT NULL,
  players     MEDIUMTEXT       NOT NULL,
  state       MEDIUMTEXT       NOT NULL,
  log         MEDIUMTEXT       NOT NULL,
  why         VARCHAR(6)       NOT NULL DEFAULT '',
  rev         INT UNSIGNED     NOT NULL DEFAULT 0,
  created_at  BIGINT UNSIGNED  NOT NULL,
  KEY idx_host (chat_id, host_id, phase),
  KEY idx_due (phase, due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
