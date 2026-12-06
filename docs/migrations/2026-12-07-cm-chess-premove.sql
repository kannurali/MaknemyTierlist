-- Чат-менеджер: pre-move в шахматах (как на chess.com). Код —
-- api/lib/cm/chess.php (cm_chess_premove, cm_chess_pre_fire),
-- api/cm_chess.php, js/tg-chess.js.
-- Запускать один раз, ПОСЛЕ 2026-11-08-cm-chess.sql. Пока колонки нет,
-- pre-move работает в самом мини-приложении: ход уходит, как только
-- приложение увидит ход соперника (опрос раз в пару секунд). С колонкой
-- цепочка хранится на сервере и срабатывает сразу после хода соперника.
--
-- premove — цепочка заранее сделанных ходов стороны, которая ждёт:
-- «b e7e5 g8f6» (сторона, потом ходы UCI через пробел, до 10 ходов); '' —
-- цепочки нет.

ALTER TABLE cm_chess ADD COLUMN premove VARCHAR(72) NOT NULL DEFAULT '' AFTER draw_by;
