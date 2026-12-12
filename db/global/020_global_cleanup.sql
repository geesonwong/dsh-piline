-- 说明：本文件合并了原「020_no_global_human」与「020_role_slugs」两步。
-- schema_migrations 以 version 为主键，同版本多个文件会互相覆盖审计记录，故合并为单文件。

-- PiLine global migration v19 -> v20 (v0.3.0 M2: 全局库去真人).
-- Geeson 2026-12-12：系统全局的 Agent 里不允许出现真人。
-- 注意：global_node_assignments 的第二条 CHECK 在 v19 里要求
--   assignee_kind IN ('agent','human') 时 agent_id IS NOT NULL，因此「human 指派
--   agent_id 置 NULL」必须重建该表（沿用 010_collab_node_kind.sql 的重建先例），
--   索引与 5 个触发器按 schema.sql v20 原样重建。
-- Step 1: 软删全部活真人（deleted_at 置迁移时间戳，name 改 human_archived_<id 前 6 位>
--         避开唯一索引与恢复冲突；已是软删的不动）。
-- Step 2: 重建 global_node_assignments，放宽 CHECK：assignee_kind='human' 允许
--         agent_id 为 NULL——模板里的真人节点靠 assignee_kind + agent_snapshot_json
--         表达，工作区复制时再映射到本地真人。
-- Step 3: human 指派 agent_id 统一置 NULL，保留 assignee_kind 与 agent_snapshot_json。
-- Idempotent: 重跑零变化。

-- ===== Step 1: 软删全部活真人 =====
UPDATE global_agents
SET deleted_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    name = 'human_archived_' || lower(substr(replace(id, '-', ''), 1, 6))
WHERE kind = 'human' AND deleted_at IS NULL;

-- ===== Step 2: 重建 global_node_assignments（放宽 human 指派 CHECK）=====
CREATE TABLE global_node_assignments_v20 (
  id                 TEXT PRIMARY KEY NOT NULL,
  graph_version_id   TEXT NOT NULL,
  node_key           TEXT NOT NULL,
  node_kind          TEXT NOT NULL CHECK (node_kind IN ('agent','human','collab')),
  assignee_kind      TEXT NOT NULL CHECK (assignee_kind IN ('l1_owner','agent','human')),
  agent_id           TEXT,
  agent_snapshot_json TEXT NOT NULL DEFAULT '{}',
  created_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at         INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  UNIQUE (graph_version_id, node_key),
  FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
  FOREIGN KEY (graph_version_id, node_key, node_kind) REFERENCES global_graph_nodes(graph_version_id, key, kind) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
  CHECK ((node_kind = 'agent' AND assignee_kind IN ('l1_owner','agent')) OR (node_kind = 'human' AND assignee_kind = 'human') OR (node_kind = 'collab' AND assignee_kind = 'agent')),
  CHECK ((assignee_kind = 'l1_owner' AND agent_id IS NULL) OR (assignee_kind = 'agent' AND agent_id IS NOT NULL) OR (assignee_kind = 'human' AND agent_id IS NULL))
) STRICT;

-- 注意：新表 CHECK 已生效，复制阶段就要把 human 指派的 agent_id 置 NULL（Step 3 兜底幂等）。
INSERT INTO global_node_assignments_v20 (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json,created_at,updated_at)
  SELECT id,graph_version_id,node_key,node_kind,assignee_kind,
         CASE WHEN assignee_kind = 'human' THEN NULL ELSE agent_id END,
         agent_snapshot_json,created_at,updated_at FROM global_node_assignments;
DROP TABLE global_node_assignments;
ALTER TABLE global_node_assignments_v20 RENAME TO global_node_assignments;

CREATE INDEX IF NOT EXISTS ix_global_na_agent ON global_node_assignments(agent_id);

-- 按 schema.sql v20 原样重建本表触发器（DROP TABLE 时随表一起消失）。
DROP TRIGGER IF EXISTS trg_global_assign_kind_ins;
CREATE TRIGGER trg_global_assign_kind_ins
BEFORE INSERT ON global_node_assignments
FOR EACH ROW
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

DROP TRIGGER IF EXISTS trg_global_assign_kind_upd;
CREATE TRIGGER trg_global_assign_kind_upd
BEFORE UPDATE OF node_kind, assignee_kind, agent_id ON global_node_assignments
FOR EACH ROW
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
  AND NOT (NEW.node_kind = 'collab' AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) = 'agent')
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

DROP TRIGGER IF EXISTS trg_global_na_published_ins;
CREATE TRIGGER trg_global_na_published_ins
BEFORE INSERT ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

DROP TRIGGER IF EXISTS trg_global_na_published_upd;
CREATE TRIGGER trg_global_na_published_upd
BEFORE UPDATE ON global_node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

DROP TRIGGER IF EXISTS trg_global_na_published_del;
CREATE TRIGGER trg_global_na_published_del
BEFORE DELETE ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global assignment is immutable'); END;

-- ===== Step 3: human 指派 agent_id 置 NULL（保留 assignee_kind 与快照）=====
UPDATE global_node_assignments
SET agent_id = NULL, updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
WHERE assignee_kind = 'human' AND agent_id IS NOT NULL;

-- PiLine global migration v19 -> v20 (v0.3.0 M2: Agent Slug 改角色全称).
-- Geeson 2026-12-12：Agent 的 slug 一律用角色全称，不用人名缩写。
-- 识别规则（display_name 与 role 拼接后不分大小写匹配，按此优先级取首个命中）：
--   dev / 开发 / developer -> developer
--   pm / 产品              -> pm
--   arch / 架构            -> architect
--   aud / 审计 / 验收       -> auditor
--   ops / 运维             -> operator
-- 只处理 kind='agent' AND deleted_at IS NULL；真人已在 020_no_global_human.sql 里
-- 全部软删（软删行不参与，也不改 slug）。
-- 冲突处理：目标 slug 已被本库另一个活 Agent 占用，或同目标有多个候选时
-- （created_at 最早者优先），其余行保留原 name 不动。
-- Idempotent: 重跑时 name 已等于 target 的行被排除，零变化。

CREATE TEMP TABLE IF NOT EXISTS _role_cand (id TEXT PRIMARY KEY, target TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TEMP TABLE IF NOT EXISTS _role_ranked (id TEXT PRIMARY KEY, target TEXT NOT NULL, rn INTEGER NOT NULL);
DELETE FROM _role_cand; DELETE FROM _role_ranked;

INSERT INTO _role_cand (id, target, created_at)
WITH base AS (
  SELECT id, created_at,
    CASE
      WHEN lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%dev%'
        OR lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%开发%' THEN 'developer'
      WHEN lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%pm%'
        OR lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%产品%' THEN 'pm'
      WHEN lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%arch%'
        OR lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%架构%' THEN 'architect'
      WHEN lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%aud%'
        OR lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%审计%'
        OR lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%验收%' THEN 'auditor'
      WHEN lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%ops%'
        OR lower(coalesce(display_name,'') || '|' || coalesce(role,'')) LIKE '%运维%' THEN 'operator'
    END AS target
  FROM global_agents
  WHERE kind = 'agent' AND deleted_at IS NULL
)
SELECT id, target, created_at FROM base WHERE target IS NOT NULL;

INSERT INTO _role_ranked (id, target, rn)
SELECT id, target, ROW_NUMBER() OVER (PARTITION BY target ORDER BY created_at, id) FROM _role_cand;

UPDATE global_agents
SET name = (SELECT r.target FROM _role_ranked r WHERE r.id = global_agents.id),
    updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
WHERE kind = 'agent' AND deleted_at IS NULL
  AND id IN (SELECT id FROM _role_ranked WHERE rn = 1)
  AND name <> (SELECT r.target FROM _role_ranked r WHERE r.id = global_agents.id)
  AND NOT EXISTS (
    SELECT 1 FROM global_agents other
    WHERE other.kind = 'agent' AND other.deleted_at IS NULL AND other.id <> global_agents.id
      AND other.name = (SELECT r.target FROM _role_ranked r WHERE r.id = global_agents.id)
  );

DROP TABLE IF EXISTS _role_ranked;
DROP TABLE IF EXISTS _role_cand;
