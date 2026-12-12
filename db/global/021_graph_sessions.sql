-- PiLine global migration v20 -> v21 (v0.4 M1: 会话成为设计层一等实体).
-- 与 db/workspace/021_graph_sessions.sql 同一套规则，作用于全局模板库：
--   l1_owner：key='l1'、name 取版本 default_l1 Agent 显示名（取不到用「任务负责人」）；
--   agent：按 (assignee_kind='agent', agent_id) 去重，key='s_<agent_id 去连字符前 8 位小写>'；
--   human：key='human'、name 取 agent_snapshot_json 的 name（v20 起 global human 指派
--          agent_id 为 NULL），取不到用「真人」。
-- global_node_assignments.session_key 由本迁移回填（l1_owner→'l1'，agent→按 agent_id 查会话，
-- human→'human'）；全局库没有 agent_instances。
-- ADD COLUMN 不支持原地重跑；幂等性指 ensureDatabase 重入零变化与数据回填幂等。

-- ===== Step 1: global_graph_sessions =====
CREATE TABLE global_graph_sessions (
  id               TEXT PRIMARY KEY NOT NULL,
  graph_version_id TEXT NOT NULL,
  key              TEXT NOT NULL CHECK (length(trim(key)) BETWEEN 1 AND 64),
  name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind             TEXT NOT NULL CHECK (kind IN ('agent','human','l1_owner')),
  agent_id         TEXT,
  created_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at       INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((kind = 'l1_owner' AND agent_id IS NULL) OR (kind = 'agent' AND agent_id IS NOT NULL) OR (kind = 'human'))
) STRICT;

-- ===== Step 2a: 摘掉 published-immutable 触发器（老库已发布模板也要回填，结束前原样重建）=====
DROP TRIGGER IF EXISTS trg_global_na_published_ins;
DROP TRIGGER IF EXISTS trg_global_na_published_upd;
DROP TRIGGER IF EXISTS trg_global_na_published_del;

-- ===== Step 2b: 加列 =====
ALTER TABLE global_node_assignments ADD COLUMN session_key TEXT;

-- ===== Step 3a: L1 会话 =====
INSERT OR IGNORE INTO global_graph_sessions (id, graph_version_id, key, name, kind, agent_id)
SELECT 'gs' || lower(hex(randomblob(16))), gv.id, 'l1',
       COALESCE(NULLIF(a.display_name, ''), NULLIF(a.name, ''), '任务负责人'),
       'l1_owner', NULL
FROM global_graph_versions gv
LEFT JOIN global_agents a ON a.id = gv.default_l1_agent_id AND a.deleted_at IS NULL;

-- ===== Step 3b: Agent 会话 =====
-- key 规则与 src/host/repo/design-repo.ts 的 sessionKeyBase/sessionKeyOf 逐字对应（改动必须两边同步）：
--   先剥 clone:agent: 前缀，小写后去掉 ':'/'-'/'_'（现实 agent id 只含 [0-9a-f_-:]，与 TS 的
--   去所有非 [a-z0-9] 等价），取前 8 位，空则 'x'。
-- 撞名兜底：同一版本内前 8 位相同的 Agent 按 agent_id 排序追加 _2/_3…（ROW_NUMBER），
--   绝不静默丢会话；重跑时同一 agent 排出同一序号，INSERT OR IGNORE 幂等。
INSERT OR IGNORE INTO global_graph_sessions (id, graph_version_id, key, name, kind, agent_id)
WITH stripped AS (
  SELECT na.graph_version_id AS vid, na.agent_id AS aid,
         lower(substr(replace(replace(replace(replace(na.agent_id, 'clone:agent:', ''), ':', ''), '-', ''), '_', ''), 1, 8)) AS base
  FROM global_node_assignments na
  WHERE na.assignee_kind = 'agent' AND na.agent_id IS NOT NULL
    -- v0.4 M2 返工：显式指派了版本 default_l1 Agent 的节点归 l1 会话，不生成多余 agent 会话
    AND na.agent_id <> (SELECT gv.default_l1_agent_id FROM global_graph_versions gv WHERE gv.id = na.graph_version_id)
),
bases AS (
  SELECT DISTINCT s.vid, s.aid, 's_' || CASE WHEN s.base = '' THEN 'x' ELSE s.base END AS base,
         COALESCE(NULLIF(a.display_name, ''), a.name) AS name
  FROM stripped s
  JOIN global_agents a ON a.id = s.aid AND a.deleted_at IS NULL
),
ranked AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY vid, base ORDER BY aid) AS rn FROM bases
)
SELECT 'gs' || lower(hex(randomblob(16))), vid, base || CASE WHEN rn = 1 THEN '' ELSE '_' || rn END,
       COALESCE(name, base), 'agent', aid
FROM ranked;

-- ===== Step 3c: 真人会话（v20：global human 指派 agent_id 为 NULL，名字在快照里）=====
INSERT OR IGNORE INTO global_graph_sessions (id, graph_version_id, key, name, kind, agent_id)
SELECT DISTINCT 'gs' || lower(hex(randomblob(16))), na.graph_version_id, 'human',
       COALESCE(NULLIF(json_extract(na.agent_snapshot_json, '$.name'), ''), '真人'),
       'human', NULL
FROM global_node_assignments na
WHERE na.assignee_kind = 'human';

-- ===== Step 4: 回填 global_node_assignments.session_key =====
UPDATE global_node_assignments SET session_key = 'l1'
WHERE assignee_kind = 'l1_owner' AND session_key IS NULL;

-- v0.4 M2 返工：显式指派 L1 Agent 的节点直接归 l1 会话（与 3b 的排除规则配套）。
UPDATE global_node_assignments SET session_key = 'l1'
WHERE assignee_kind = 'agent' AND session_key IS NULL
  AND agent_id = (SELECT gv.default_l1_agent_id FROM global_graph_versions gv WHERE gv.id = global_node_assignments.graph_version_id);

UPDATE global_node_assignments SET session_key = (
  SELECT gs.key FROM global_graph_sessions gs
  WHERE gs.graph_version_id = global_node_assignments.graph_version_id
    AND gs.agent_id = global_node_assignments.agent_id AND gs.kind = 'agent'
)
WHERE assignee_kind = 'agent' AND session_key IS NULL AND agent_id IS NOT NULL;

UPDATE global_node_assignments SET session_key = 'human'
WHERE assignee_kind = 'human' AND session_key IS NULL;

-- ===== Step 5: 回填后建索引并重建触发器 =====
CREATE INDEX IF NOT EXISTS ix_global_gna_session ON global_node_assignments(graph_version_id, session_key);

CREATE TRIGGER trg_global_gs_published_ins
BEFORE INSERT ON global_graph_sessions
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global graph_version is immutable');
END;

CREATE TRIGGER trg_global_gs_published_upd
BEFORE UPDATE ON global_graph_sessions
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global graph_version is immutable');
END;

CREATE TRIGGER trg_global_gs_published_del
BEFORE DELETE ON global_graph_sessions
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global graph_version is immutable');
END;

CREATE TRIGGER trg_global_na_published_ins
BEFORE INSERT ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global assignment is immutable');
END;

CREATE TRIGGER trg_global_na_published_upd
BEFORE UPDATE ON global_node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global assignment is immutable');
END;

CREATE TRIGGER trg_global_na_published_del
BEFORE DELETE ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published global assignment is immutable');
END;
