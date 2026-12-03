-- Чёрный список в чате. Запускать один раз на боевой базе, после
-- 2026-09-09-chat.sql.
--
-- Одна строка — «user_id заблокировал blocked_id». Пока они есть, писать
-- друг другу не может ни один из двоих (block_between в api/lib/blocks.php):
-- новый диалог не заводится, в старом не отправить ни текст, ни фото.
-- Объявления, профиль и отзывы блок не трогает.
--
-- Пока таблицы нет, чат работает как раньше, кнопка «Заблокировать» честно
-- отвечает 503 not_ready, а список в профиле пуст.
CREATE TABLE IF NOT EXISTS user_blocks (
  user_id    BIGINT UNSIGNED NOT NULL,
  blocked_id BIGINT UNSIGNED NOT NULL,
  created_at BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, blocked_id),
  KEY idx_blocked (blocked_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
