-- Чат-менеджер: множитель мутаций отдельно от множителя монет. Код —
-- cm_boost_mut в api/lib/cm/farm.php; описание — docs/chat-manager.md.
-- Запускать один раз, ПОСЛЕ 2026-12-25-cm-boost.sql (без его столбца boost
-- первый же запрос откажет, ничего не поменяв). Пока столбца нет, множитель
-- мутаций — тот же boost, что у монет.
--
-- boost — во сколько раз больше монет с фермы, boost_mut — мутаций за смерть от
-- вируса этого человека (1 — как у всех). У кого множитель уже стоит, он
-- переносится на мутации как есть; дальше каждый меняют своим запросом.

ALTER TABLE cm_coins ADD COLUMN boost_mut TINYINT UNSIGNED NOT NULL DEFAULT 1 AFTER boost;
UPDATE cm_coins SET boost_mut = boost WHERE boost > 1;
