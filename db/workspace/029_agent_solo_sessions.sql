-- PiLine workspace migration v28 -> v29 (v0.4.0: Agent 直接对话).
-- 1) 新表 agent_sessions_new = v28 的 17 列 + global_agent_id；约束变化：
--    task_id 改为可空；role 的 CHECK 增加 'solo'；
--    行级 CHECK 增加第三支：solo 行 task_id / parent_session_id 必空、is_task_owner=0、
--    agent_id 与 global_agent_id 恰有一个非空；L1 / L2 行 task_id 仍必非空且 global_agent_id 必空。
--    其余列、UNIQUE、FK（task_id→tasks CASCADE、agent_id→agents RESTRICT）不变。
-- 2) 全量拷入（v28 只有 L1 / L2 行，global_agent_id 取 NULL）。
-- 3) 删旧表、新表改名，重建 v28 的 5 个索引 + v29 新增的两条部分索引
--    ix_agent_sessions_solo（工作区 Agent）/ ix_agent_sessions_solo_global（共享 Agent）。
--    新表改回同名 agent_sessions，子表对 agent_sessions(id) 的外键引用不变。
-- 外键参照 agent_sessions 的子表由迁移器 ensureDatabase 在事务外 PRAGMA foreign_keys=OFF 后重建，
-- 并在 COMMIT 前 foreign_key_check。整文件在 withImmediateTx 单事务执行，任一步失败整步回滚。

CREATE TABLE agent_sessions_new (
  id                TEXT PRIMARY KEY NOT NULL,
  workspace_id      TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  task_id           TEXT,
  session_key       TEXT,
  role              TEXT NOT NULL CHECK (role IN ('L1','L2','solo')),
  parent_session_id TEXT,
  agent_id          TEXT,
  global_agent_id   TEXT,
  session_id        TEXT,
  status            TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','running','idle','closed','failed')),
  last_active_at    INTEGER,
  model             TEXT NOT NULL DEFAULT '',
  display_name      TEXT NOT NULL DEFAULT '',
  runtime_name      TEXT NOT NULL CHECK (length(trim(runtime_name)) > 0),
  seq               INTEGER NOT NULL DEFAULT 0 CHECK (seq >= 0),
  is_task_owner     INTEGER NOT NULL DEFAULT 0 CHECK (is_task_owner IN (0,1)),
  spawned_at        INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  closed_at         INTEGER,
  UNIQUE (workspace_id, runtime_name),
  UNIQUE (task_id, session_key),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  CHECK (
    (role = 'L1' AND parent_session_id IS NULL AND is_task_owner = 1 AND task_id IS NOT NULL AND global_agent_id IS NULL)
    OR (role = 'L2' AND is_task_owner = 0 AND task_id IS NOT NULL AND global_agent_id IS NULL)
    OR (role = 'solo' AND task_id IS NULL AND parent_session_id IS NULL AND is_task_owner = 0
        AND (agent_id IS NOT NULL) + (global_agent_id IS NOT NULL) = 1)
  )
) STRICT;

INSERT INTO agent_sessions_new (
  id, workspace_id, task_id, session_key, role, parent_session_id, agent_id, global_agent_id, session_id, status,
  last_active_at, model, display_name, runtime_name, seq, is_task_owner, spawned_at, closed_at
)
SELECT
  id, workspace_id, task_id, session_key, role, parent_session_id, agent_id, NULL, session_id, status,
  last_active_at, model, display_name, runtime_name, seq, is_task_owner, spawned_at, closed_at
FROM agent_sessions;

DROP TABLE agent_sessions;
ALTER TABLE agent_sessions_new RENAME TO agent_sessions;

CREATE UNIQUE INDEX ux_ai_session ON agent_sessions(session_id) WHERE session_id IS NOT NULL;
CREATE UNIQUE INDEX ux_ai_owner ON agent_sessions(task_id) WHERE is_task_owner = 1 AND task_id IS NOT NULL;
CREATE INDEX ix_ai_task ON agent_sessions(task_id);
CREATE INDEX ix_agent_sessions_task ON agent_sessions(task_id, role);
CREATE INDEX ix_agent_sessions_parent ON agent_sessions(parent_session_id);
CREATE INDEX ix_agent_sessions_solo ON agent_sessions(agent_id, last_active_at DESC) WHERE role = 'solo' AND agent_id IS NOT NULL;
CREATE INDEX ix_agent_sessions_solo_global ON agent_sessions(global_agent_id, last_active_at DESC) WHERE role = 'solo' AND global_agent_id IS NOT NULL;
