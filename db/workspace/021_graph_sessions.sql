-- PiLine workspace migration v20 -> v21 (v0.4 M1: 会话成为设计层一等实体).
-- Geeson 2026-12-12 拍板：会话是实体，Agent 是会话的属性。
-- 目标不变式：老工作流升级后行为完全不变——同一个 Agent 的节点合并成同一个会话。
-- Step 1: 建 graph_sessions（与 schema.sql v21 终态同 DDL）。
-- Step 2: 加列 node_assignments.session_key / agent_instances.session_key（先可空，
--         由本迁移回填；「v21 起由迁移保证非空」，本文件不加固化 NOT NULL）。
--         注意：ADD COLUMN 不支持原地重跑；幂等性指 ensureDatabase 重入零变化与
--         数据回填幂等（所有回填语句带 IS NULL / NOT EXISTS 守卫）。
-- Step 3: 逐版本建会话——
--         l1_owner：key='l1'、name 取版本 default_l1 Agent 显示名（取不到用「任务负责人」）；
--         agent：按 node_assignments 的 (assignee_kind='agent', agent_id) 去重，
--                key='s_<agent_id 去连字符前 8 位小写>'、name=Agent 显示名；
--         human：key='human'、name=真人 Agent 显示名。
-- Step 4: 回填 node_assignments.session_key（l1_owner→'l1'，agent→按 agent_id 查会话，
--         human→'human'）与 agent_instances.session_key（L1→'l1'，L2 按 (task.graph_version,
--         agent_id) 查会话，找不到留 NULL）。
-- Step 5: 回填后建索引 ix_na_session / ix_ai_session。
-- 每步原子（整文件在一个 withImmediateTx 内由 migrator 执行）、失败整步回滚。

-- ===== Step 1: graph_sessions =====
CREATE TABLE graph_sessions (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  key              TEXT NOT NULL CHECK (length(trim(key)) BETWEEN 1 AND 64),
  name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind             TEXT NOT NULL CHECK (kind IN ('agent','human','l1_owner')),
  agent_id         TEXT,
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, key),
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  CHECK ((kind = 'l1_owner' AND agent_id IS NULL) OR (kind IN ('agent','human') AND agent_id IS NOT NULL))
) STRICT;

-- ===== Step 2a: 摘掉 published-immutable 触发器（老库已发布版本也要回填，结束前原样重建）=====
DROP TRIGGER IF EXISTS trg_na_published_ins;
DROP TRIGGER IF EXISTS trg_na_published_upd;
DROP TRIGGER IF EXISTS trg_na_published_del;

-- ===== Step 2b: 加列 =====
ALTER TABLE node_assignments ADD COLUMN session_key TEXT;
ALTER TABLE agent_instances ADD COLUMN session_key TEXT;

-- ===== Step 3a: L1 会话（每个版本恰好一个 key='l1'）=====
INSERT OR IGNORE INTO graph_sessions (id, graph_version_id, key, name, kind, agent_id)
SELECT 'gs' || lower(hex(randomblob(16))), gv.id, 'l1',
       COALESCE(NULLIF(a.display_name, ''), NULLIF(a.name, ''), '任务负责人'),
       'l1_owner', NULL
FROM graph_versions gv
LEFT JOIN agents a ON a.id = gv.default_l1_agent_id AND a.deleted_at IS NULL;

-- ===== Step 3b: Agent 会话（同 Agent 的节点合并成同一个会话）=====
-- key 规则与 src/host/repo/design-repo.ts 的 sessionKeyBase/sessionKeyOf 逐字对应（改动必须两边同步）：
--   先剥 clone:agent: 前缀，小写后去掉 ':'/'-'/'_'（现实 agent id 只含 [0-9a-f_-:]，与 TS 的
--   去所有非 [a-z0-9] 等价），取前 8 位，空则 'x'。
-- 撞名兜底：同一版本内前 8 位相同的 Agent 按 agent_id 排序追加 _2/_3…（ROW_NUMBER），
--   绝不静默丢会话；重跑时同一 agent 排出同一序号，INSERT OR IGNORE 幂等。
INSERT OR IGNORE INTO graph_sessions (id, graph_version_id, key, name, kind, agent_id)
WITH stripped AS (
  SELECT na.graph_version_id AS vid, na.agent_id AS aid,
         lower(substr(replace(replace(replace(replace(na.agent_id, 'clone:agent:', ''), ':', ''), '-', ''), '_', ''), 1, 8)) AS base
  FROM node_assignments na
  WHERE na.assignee_kind = 'agent' AND na.agent_id IS NOT NULL
    -- v0.4 M2 返工：显式指派了版本 default_l1 Agent 的节点归 l1 会话，不生成多余 agent 会话
    AND na.agent_id <> (SELECT gv.default_l1_agent_id FROM graph_versions gv WHERE gv.id = na.graph_version_id)
),
bases AS (
  SELECT DISTINCT s.vid, s.aid, 's_' || CASE WHEN s.base = '' THEN 'x' ELSE s.base END AS base,
         COALESCE(NULLIF(a.display_name, ''), a.name) AS name
  FROM stripped s
  JOIN agents a ON a.id = s.aid AND a.deleted_at IS NULL
),
ranked AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY vid, base ORDER BY aid) AS rn FROM bases
)
SELECT 'gs' || lower(hex(randomblob(16))), vid, base || CASE WHEN rn = 1 THEN '' ELSE '_' || rn END,
       COALESCE(name, base), 'agent', aid
FROM ranked;

-- ===== Step 3c: 真人会话（key 恒为 'human'，引用工作区真人）=====
INSERT OR IGNORE INTO graph_sessions (id, graph_version_id, key, name, kind, agent_id)
SELECT DISTINCT 'gs' || lower(hex(randomblob(16))), na.graph_version_id, 'human',
       COALESCE(NULLIF(a.display_name, ''), a.name, '真人'),
       'human', na.agent_id
FROM node_assignments na
JOIN agents a ON a.id = na.agent_id
WHERE na.assignee_kind = 'human' AND na.agent_id IS NOT NULL;

-- ===== Step 4a: 回填 node_assignments.session_key =====
UPDATE node_assignments SET session_key = 'l1'
WHERE assignee_kind = 'l1_owner' AND session_key IS NULL;

-- v0.4 M2 返工：显式指派 L1 Agent 的节点直接归 l1 会话（与 3b 的排除规则配套）。
UPDATE node_assignments SET session_key = 'l1'
WHERE assignee_kind = 'agent' AND session_key IS NULL
  AND agent_id = (SELECT gv.default_l1_agent_id FROM graph_versions gv WHERE gv.id = node_assignments.graph_version_id);

UPDATE node_assignments SET session_key = (
  SELECT gs.key FROM graph_sessions gs
  WHERE gs.graph_version_id = node_assignments.graph_version_id
    AND gs.agent_id = node_assignments.agent_id AND gs.kind = 'agent'
)
WHERE assignee_kind = 'agent' AND session_key IS NULL AND agent_id IS NOT NULL;

UPDATE node_assignments SET session_key = 'human'
WHERE assignee_kind = 'human' AND session_key IS NULL;

-- ===== Step 4b: 回填 agent_instances.session_key（按 (task.graph_version, agent_id)）=====
UPDATE agent_instances SET session_key = 'l1'
WHERE kind = 'L1' AND session_key IS NULL AND task_id IS NOT NULL;

UPDATE agent_instances SET session_key = (
  SELECT gs.key FROM tasks t
  JOIN graph_sessions gs ON gs.graph_version_id = t.graph_version_id
    AND gs.agent_id = agent_instances.agent_id AND gs.kind = 'agent'
  WHERE t.id = agent_instances.task_id
)
WHERE kind = 'L2' AND session_key IS NULL AND task_id IS NOT NULL;

-- ===== Step 5: 回填后建索引并重建触发器 =====
CREATE INDEX IF NOT EXISTS ix_na_session ON node_assignments(graph_version_id, session_key);
CREATE INDEX IF NOT EXISTS ix_ai_session ON agent_instances(task_id, session_key);

CREATE TRIGGER trg_gs_published_ins
BEFORE INSERT ON graph_sessions
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_gs_published_upd
BEFORE UPDATE ON graph_sessions
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_gs_published_del
BEFORE DELETE ON graph_sessions
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_na_published_ins
BEFORE INSERT ON node_assignments
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_na_published_upd
BEFORE UPDATE ON node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_na_published_del
BEFORE DELETE ON node_assignments
FOR EACH ROW WHEN (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;
