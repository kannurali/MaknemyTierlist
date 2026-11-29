-- Рекорды игр мини-приложения: общий топ «Фруктопада» и змейки (просьба
-- владельца 29.11.2026). Код — api/lib/tg_game.php, api/tg_game.php,
-- js/tg-blocks.js, js/tg-snake.js; в чате — «фруктопад топ», «змейка топ».
-- Запускать один раз. Пока таблицы нет, игры идут как раньше, только без
-- топа, а команды топа отвечают «ещё не настроено».
--
-- Строка — игрок Telegram в одной игре: blocks или уровень змейки (snake,
-- snake_medium, snake_hard). best — рекорд (очки или фрукты), line_count и
-- level — линии и уровень той партии фруктопада (у змейки 0 и 1), games —
-- сколько партий сыграно. name — имя из Telegram на момент последней игры. Время — unix,
-- секунды; best_at решает, кто выше при равном рекорде.

CREATE TABLE IF NOT EXISTS tg_game_scores (
  game       VARCHAR(16)     NOT NULL,
  user_id    BIGINT          NOT NULL,
  name       VARCHAR(64)     NOT NULL DEFAULT '',
  best       INT UNSIGNED    NOT NULL DEFAULT 0,
  line_count INT UNSIGNED    NOT NULL DEFAULT 0,
  level      SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  games      INT UNSIGNED    NOT NULL DEFAULT 0,
  best_at    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (game, user_id),
  KEY idx_top (game, best)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
