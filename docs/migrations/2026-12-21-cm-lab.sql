-- Чат-менеджер: «Лаборатория» — свой вирус, заражение чата, прокачка. Код —
-- api/lib/cm/lab.php, api/cm_lab.php (экран мини-приложения), js/tg-lab.js;
-- спека — docs/superpowers/specs/2026-12-21-tg-lab-design.md. Запускать один
-- раз, ПОСЛЕ 2026-11-08-chat-manager-games.sql и 2026-11-08-cm-coins.sql. Пока
-- таблиц нет, «лаборатория» отвечает «ещё не настроено», ответами никто не
-- заражается, остальной бот работает как раньше.
--
-- cm_lab — одна лаборатория на человека во всех чатах Maknemy. virus — название
-- ('' — ещё не назвал). contag, lethal, immun, lab — уровни 1–10, tubes —
-- сколько пробирок (3–10), speed — скорость (0–8). used — JSON времён, когда
-- потрачены пробирки, которые ещё восстанавливаются. muts — мутации на руках,
-- kills — сколько смертей от вируса (столько мутаций и получено), hits —
-- сколько заражений, deaths — сколько раз умирал сам. off_at — когда вышел из
-- игры (0 — играет).
--
-- cm_lab_ill — болезнь человека user_id вирусом хозяина owner_id; одна строка
-- на пару, новая болезнь её переписывает. from_id — кто передал, hop — которая
-- по счёту передача (0 — пробиркой). checks — сколько часовых проверок прошло,
-- next_at — следующая. status: ill, died, well. end_at — когда умер или
-- выздоровел: от него 4 часа защиты от этого вируса (0 — без защиты). said = 0
-- — смерть ещё не названа в сводке чата chat_id.

CREATE TABLE IF NOT EXISTS cm_lab (
  user_id    BIGINT           NOT NULL PRIMARY KEY,
  virus      VARCHAR(24)      NOT NULL DEFAULT '',
  contag     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  lethal     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  immun      TINYINT UNSIGNED NOT NULL DEFAULT 1,
  lab        TINYINT UNSIGNED NOT NULL DEFAULT 1,
  tubes      TINYINT UNSIGNED NOT NULL DEFAULT 3,
  speed      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  used       VARCHAR(255)     NOT NULL DEFAULT '[]',
  muts       INT UNSIGNED     NOT NULL DEFAULT 0,
  kills      INT UNSIGNED     NOT NULL DEFAULT 0,
  hits       INT UNSIGNED     NOT NULL DEFAULT 0,
  deaths     INT UNSIGNED     NOT NULL DEFAULT 0,
  off_at     BIGINT UNSIGNED  NOT NULL DEFAULT 0,
  created_at BIGINT UNSIGNED  NOT NULL,
  KEY idx_top (kills, hits)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cm_lab_ill (
  user_id  BIGINT           NOT NULL,
  owner_id BIGINT           NOT NULL,
  from_id  BIGINT           NOT NULL,
  chat_id  BIGINT           NOT NULL,
  hop      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status   VARCHAR(4)       NOT NULL DEFAULT 'ill',
  checks   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  at       BIGINT UNSIGNED  NOT NULL,
  next_at  BIGINT UNSIGNED  NOT NULL,
  end_at   BIGINT UNSIGNED  NOT NULL DEFAULT 0,
  said     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, owner_id),
  KEY idx_owner (owner_id, at),
  KEY idx_due (status, next_at),
  KEY idx_said (said, chat_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
