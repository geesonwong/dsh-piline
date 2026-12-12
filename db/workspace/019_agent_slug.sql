-- PiLine workspace migration v18 -> v19 (v0.3.0 M1/M1.5: Agent Slug ID 数据清洗).
-- Data-only step: no persistent schema objects are created, altered or dropped
-- (the TEMP helper table below is created and dropped inside this migration).
-- Slug rules (Geeson 2026-12-12):
--   charset [a-z0-9_], length 1-48, lowercase; '-' and ' ' fold to '_'.
--   Unusable names (still illegal or empty after folding) fall back to
--   agent_<first 8 id chars, hyphens stripped>.
--   kind='human' rows are forced to slug 'human' (built-in fixed role).
--   Same-scope collisions get _2/_3 suffixes via ROW_NUMBER() OVER
--   (PARTITION BY workspace_id, slug ORDER BY created_at, id).
--   Only live rows (deleted_at IS NULL) participate; soft-deleted rows keep
--   their names (the partial unique index ux_agents_name ignores them).
-- M1.5 多真人收敛（Geeson 2026-12-12 拍板）：
--   真人必须唯一。引用数（human 节点指派 + 版本默认 L1 + 任务 L1 + 节点指派 +
--   Agent 实例）多者优先保留；引用数相同或都为 0 时取 created_at 最早者。
--   其余真人：deleted_at 置为迁移时间戳（软删，可恢复），name 改为
--   human_archived_<id 前 6 位>，避开唯一索引与后续恢复冲突。
--   重定向只动「活动指派」列；历史归因列（task_events.actor_agent_id 等）不动。
-- Slugs are computed once from the CURRENT (original) names into a TEMP mapping
-- table, applied in two stages so the per-row partial unique index never sees a
-- transient clash (staging names carry a '~r<rowid>' marker that can never
-- equal a final slug). Idempotent: re-running recomputes the same fixed points.

-- ===== Step 0: 多真人收敛（引用重定向 + 软删多余真人）=====
CREATE TEMP TABLE IF NOT EXISTS _human_ranked (id TEXT PRIMARY KEY, rn INTEGER NOT NULL);
CREATE TEMP TABLE IF NOT EXISTS _human_keep (id TEXT PRIMARY KEY);
CREATE TEMP TABLE IF NOT EXISTS _human_drop (id TEXT PRIMARY KEY);
DELETE FROM _human_ranked; DELETE FROM _human_keep; DELETE FROM _human_drop;

WITH humans AS (
  SELECT a.id, a.created_at,
    (SELECT count(*) FROM node_assignments na WHERE na.assignee_kind = 'human' AND na.agent_id = a.id)
    + (SELECT count(*) FROM graph_versions gv WHERE gv.default_l1_agent_id = a.id)
    + (SELECT count(*) FROM tasks t WHERE t.l1_agent_id = a.id)
    + (SELECT count(*) FROM nodes n WHERE n.assignee_agent_id = a.id)
    + (SELECT count(*) FROM agent_instances ai WHERE ai.agent_id = a.id) AS refs
  FROM agents a
  WHERE a.kind = 'human' AND a.deleted_at IS NULL
),
ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY refs DESC, created_at ASC, id ASC) AS rn FROM humans
)
INSERT INTO _human_ranked (id, rn) SELECT id, rn FROM ranked;
INSERT INTO _human_keep SELECT id FROM _human_ranked WHERE rn = 1;
INSERT INTO _human_drop SELECT id FROM _human_ranked WHERE rn > 1;

-- 活动指派列统一重定向到保留真人（一个库只服务一个工作区，keep 表至多一行）。
UPDATE node_assignments SET agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE assignee_kind = 'human' AND agent_id IN (SELECT id FROM _human_drop);
UPDATE graph_versions SET default_l1_agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE default_l1_agent_id IN (SELECT id FROM _human_drop);
UPDATE tasks SET l1_agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE l1_agent_id IN (SELECT id FROM _human_drop);
UPDATE nodes SET assignee_agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE assignee_agent_id IN (SELECT id FROM _human_drop);
UPDATE agent_instances SET agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE agent_id IN (SELECT id FROM _human_drop);

UPDATE agents
SET deleted_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    name = 'human_archived_' || lower(substr(replace(id, '-', ''), 1, 6))
WHERE kind = 'human' AND deleted_at IS NULL AND id NOT IN (SELECT id FROM _human_keep);


-- ===== Step 0b: 历史脏引用治理（活动指派指向已软删 Agent 的悬空行，M3.5）=====
-- 真人指派 → 重定向到收敛保留的存活真人；无存活真人则跳过（不造数据）。
-- 机器 Agent 的悬空历史值（如已软删 auditor 的默认 L1）不改：可能是有意的历史版本语义。
UPDATE node_assignments
SET agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE assignee_kind = 'human'
  AND agent_id IN (SELECT id FROM agents WHERE deleted_at IS NOT NULL)
  AND EXISTS (SELECT 1 FROM _human_keep);

UPDATE graph_versions
SET default_l1_agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE default_l1_agent_id IN (SELECT id FROM agents WHERE kind = 'human' AND deleted_at IS NOT NULL)
  AND EXISTS (SELECT 1 FROM _human_keep);

UPDATE nodes
SET assignee_agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE assignee_agent_id IN (SELECT id FROM agents WHERE kind = 'human' AND deleted_at IS NOT NULL)
  AND EXISTS (SELECT 1 FROM _human_keep);

UPDATE tasks
SET l1_agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE l1_agent_id IN (SELECT id FROM agents WHERE kind = 'human' AND deleted_at IS NOT NULL)
  AND EXISTS (SELECT 1 FROM _human_keep);

UPDATE agent_instances
SET agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE agent_id IN (SELECT id FROM agents WHERE kind = 'human' AND deleted_at IS NOT NULL)
  AND EXISTS (SELECT 1 FROM _human_keep);

DROP TABLE IF EXISTS _human_keep;
DROP TABLE IF EXISTS _human_drop;

-- ===== Step 1-2: Slug 清洗（两阶段，见文件头说明）=====
CREATE TEMP TABLE IF NOT EXISTS _slug_final (id TEXT PRIMARY KEY, final TEXT NOT NULL);
DELETE FROM _slug_final;
WITH base AS (
  SELECT id, workspace_id, created_at,
    CASE
      WHEN kind = 'human' THEN 'human'
      ELSE
        CASE
          WHEN replace(replace(lower(name), '-', '_'), ' ', '_') = ''
            OR replace(replace(lower(name), '-', '_'), ' ', '_') GLOB '*[^a-z0-9_]*'
          THEN 'agent_' || replace(substr(id, 1, 8), '-', '')
          ELSE replace(replace(lower(name), '-', '_'), ' ', '_')
        END
    END AS slug
  FROM agents
  WHERE deleted_at IS NULL
),
ranked AS (
  SELECT id, slug, ROW_NUMBER() OVER (PARTITION BY workspace_id, slug ORDER BY created_at, id) AS rn
  FROM base
)
INSERT INTO _slug_final (id, final)
SELECT id, CASE WHEN rn = 1 THEN slug ELSE slug || '_' || rn END FROM ranked;

-- Stage 1: park every mapped row at a unique collision-proof staging name.
UPDATE agents
SET name = (SELECT f.final || '~r' || agents.rowid FROM _slug_final f WHERE f.id = agents.id)
WHERE deleted_at IS NULL AND id IN (SELECT id FROM _slug_final);

-- Stage 2: assign the final slugs.
UPDATE agents
SET name = (SELECT f.final FROM _slug_final f WHERE f.id = agents.id)
WHERE deleted_at IS NULL AND id IN (SELECT id FROM _slug_final);

DROP TABLE IF EXISTS _slug_final;
