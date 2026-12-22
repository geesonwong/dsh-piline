-- 单向门：v32 -> v33（T019）。通知表（task_notices）、提问表（human_asks）、互问表（agent_consults）
-- 合成一张请求表（task_requests），搬入历史数据、逐类核对条数与状态分布后删老表；事件表（task_events）不动。
-- 影响行数量级：本机工作区库约 13 + 97 + 18 行（2026-12-22 读数）；毫秒级。
-- 本迁移删表且不保留老表副本，回滚旧程序前须用迁移前备份（迁移器自动落在 <dataDir>/backup/）。
-- 向前修的办法：按本文件的搬法从 task_requests 反向重建三张老表（标题/正文/回复一一对应，无损）。
-- 兜底代价：备份文件保留最近 5 份，超出即轮换删除。
-- 本文件由 ensureDatabase 的 withImmediateTx 单事务执行；搬运后的核对用临时触发器 RAISE(ABORT)，
-- 任一核对不过整步回滚（版本停在 32，老表原样保留）。

CREATE TABLE task_requests (
  id                       TEXT PRIMARY KEY NOT NULL,
  kind                     TEXT NOT NULL CHECK (kind IN ('notice','ask','consult')),
  root_session_id          TEXT NOT NULL,
  task_id                  TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  node_id                  TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  actor_agent_id           TEXT REFERENCES agents(id) ON DELETE SET NULL,
  actor_session_id         TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  actor_runtime_session_id TEXT,
  recipient_kind           TEXT NOT NULL CHECK (recipient_kind IN ('human','agent')),
  target_agent_id          TEXT REFERENCES agents(id) ON DELETE SET NULL,
  target_node_id           TEXT REFERENCES nodes(id) ON DELETE SET NULL,
  target_session_id        TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  target_runtime_session_id TEXT,
  title                    TEXT NOT NULL DEFAULT '',
  body                     TEXT NOT NULL DEFAULT '',
  variant                  TEXT NOT NULL DEFAULT '' CHECK (variant IN ('','notify','escalate','report')),
  level                    TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')),
  options_json             TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)),
  multi                    INTEGER NOT NULL DEFAULT 0 CHECK (multi IN (0,1)),
  batch_id                 TEXT NOT NULL DEFAULT '',
  seq                      INTEGER NOT NULL DEFAULT 0 CHECK (seq >= 0),
  timeout_at               INTEGER,
  status                   TEXT NOT NULL CHECK (
                             (kind = 'notice'   AND status = 'none')
                             OR (kind = 'ask'     AND status IN ('pending','answered','expired'))
                             OR (kind = 'consult' AND status IN ('pending','replied','unroutable'))
                           ),
  reply_text               TEXT,
  replied_at               INTEGER,
  answered_by_session      TEXT,
  created_at               INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  CHECK (
    (kind IN ('notice','ask')
      AND recipient_kind = 'human'
      AND target_agent_id IS NULL AND target_node_id IS NULL
      AND target_session_id IS NULL AND target_runtime_session_id IS NULL)
    OR
    (kind = 'consult'
      AND recipient_kind = 'agent'
      AND (target_node_id IS NOT NULL OR target_agent_id IS NOT NULL)
      AND answered_by_session IS NULL)
  )
) STRICT;

-- 通知：类型填通知；子类与级别原样带入；状态恒为「无需回应」。
INSERT INTO task_requests (
  id, kind, root_session_id, task_id, node_id,
  actor_agent_id, actor_session_id, actor_runtime_session_id, recipient_kind,
  title, body, variant, level, status, created_at
)
SELECT
  id, 'notice', root_session_id, task_id, node_id,
  actor_agent_id, actor_session_id, actor_runtime_session_id, 'human',
  title, body, kind, level, 'none', created_at
FROM task_notices;

-- 提问：问题进标题、说明进正文；答案与回答时间、回答人会话带入。
INSERT INTO task_requests (
  id, kind, root_session_id, task_id, node_id,
  actor_agent_id, actor_session_id, actor_runtime_session_id, recipient_kind,
  title, body, level, options_json, multi, batch_id, seq, timeout_at,
  status, reply_text, replied_at, answered_by_session, created_at
)
SELECT
  id, 'ask', root_session_id, task_id, node_id,
  actor_agent_id, actor_session_id, actor_runtime_session_id, 'human',
  question, detail, 'info', options_json, multi, batch_id, seq, timeout_at,
  status, answer, answered_at, answered_by_session, created_at
FROM human_asks;

-- 互问：问句全文进正文、标题留空；回复与回复时间带入。
INSERT INTO task_requests (
  id, kind, root_session_id, task_id, node_id,
  actor_agent_id, actor_session_id, actor_runtime_session_id, recipient_kind,
  target_agent_id, target_node_id, target_session_id, target_runtime_session_id,
  title, body, level, status, reply_text, replied_at, created_at
)
SELECT
  id, 'consult', root_session_id, task_id, from_node_id,
  from_agent_id, from_session_id, from_runtime_session_id, 'agent',
  target_agent_id, target_node_id, target_session_id, target_runtime_session_id,
  '', question, 'info', status, reply_text, replied_at, created_at
FROM agent_consults;

-- 搬运后逐类核对：条数、状态分布、级别分布、已答/已回复条数任一不符即中止整步。
CREATE TEMP TABLE t019_check (ok INTEGER NOT NULL, msg TEXT NOT NULL);
CREATE TEMP TRIGGER t019_abort
BEFORE INSERT ON t019_check
WHEN NEW.ok <> 1
BEGIN
  SELECT RAISE(ABORT, 'v33 task_requests 核对不过：' || NEW.msg);
END;

INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '通知条数 老表 ' || o.n || ' ≠ 请求表 ' || r.n
FROM (SELECT count(*) n FROM task_notices) o, (SELECT count(*) n FROM task_requests WHERE kind = 'notice') r;
INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '通知 状态×级别分布不符：' || coalesce(o.k, r.k)
FROM (SELECT 'none/' || level k, count(*) n FROM task_notices GROUP BY 1) o
FULL OUTER JOIN (SELECT status || '/' || level k, count(*) n FROM task_requests WHERE kind = 'notice' GROUP BY 1) r ON o.k = r.k
WHERE o.n IS NOT r.n;

INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '提问条数 老表 ' || o.n || ' ≠ 请求表 ' || r.n
FROM (SELECT count(*) n FROM human_asks) o, (SELECT count(*) n FROM task_requests WHERE kind = 'ask') r;
INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '提问 状态分布不符：' || coalesce(o.k, r.k)
FROM (SELECT status k, count(*) n FROM human_asks GROUP BY 1) o
FULL OUTER JOIN (SELECT status k, count(*) n FROM task_requests WHERE kind = 'ask' GROUP BY 1) r ON o.k = r.k
WHERE o.n IS NOT r.n;
INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '提问 已答条数 老表 ' || o.n || ' ≠ 请求表 ' || r.n
FROM (SELECT count(*) n FROM human_asks WHERE answer IS NOT NULL) o, (SELECT count(*) n FROM task_requests WHERE kind = 'ask' AND reply_text IS NOT NULL) r;

INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '互问条数 老表 ' || o.n || ' ≠ 请求表 ' || r.n
FROM (SELECT count(*) n FROM agent_consults) o, (SELECT count(*) n FROM task_requests WHERE kind = 'consult') r;
INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '互问 状态分布不符：' || coalesce(o.k, r.k)
FROM (SELECT status k, count(*) n FROM agent_consults GROUP BY 1) o
FULL OUTER JOIN (SELECT status k, count(*) n FROM task_requests WHERE kind = 'consult' GROUP BY 1) r ON o.k = r.k
WHERE o.n IS NOT r.n;
INSERT INTO t019_check
SELECT CASE WHEN o.n = r.n THEN 1 ELSE 0 END, '互问 已回复条数 老表 ' || o.n || ' ≠ 请求表 ' || r.n
FROM (SELECT count(*) n FROM agent_consults WHERE reply_text IS NOT NULL) o, (SELECT count(*) n FROM task_requests WHERE kind = 'consult' AND reply_text IS NOT NULL) r;

DROP TRIGGER t019_abort;
DROP TABLE t019_check;

-- 核对通过后才删老表（随表删除其索引）。
DROP TABLE task_notices;
DROP TABLE human_asks;
DROP TABLE agent_consults;

CREATE INDEX ix_task_requests_task ON task_requests(task_id, created_at);
CREATE INDEX ix_task_requests_open ON task_requests(kind, status, created_at DESC);
CREATE INDEX ix_task_requests_timeout ON task_requests(status, timeout_at) WHERE status = 'pending' AND timeout_at IS NOT NULL;
CREATE INDEX ix_task_requests_target_session ON task_requests(target_runtime_session_id);
CREATE INDEX ix_task_requests_route ON task_requests(task_id, actor_session_id, target_node_id, status) WHERE kind = 'consult';
