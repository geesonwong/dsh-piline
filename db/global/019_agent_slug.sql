-- PiLine global migration v18 -> v19 (v0.3.0 M1/M1.5: Agent Slug ID 数据清洗).
-- Data-only step: no persistent schema objects are created, altered or dropped
-- (the TEMP helper table below is created and dropped inside this migration).
-- Same slug rules as db/workspace/019_agent_slug.sql; the global library has a
-- single scope, so ROW_NUMBER partitions by slug only (no workspace_id).
-- M1.5 多真人收敛：真人必须唯一。保留规则＝human 节点指派引用数多者优先，
--   引用数相同或都为 0 时取 created_at 最早者；其余真人软删并改名
--   human_archived_<id 前 6 位>；global_node_assignments 的 human 指派先统一
--   重定向到保留者。global_graph_versions.default_l1_agent_id 受 CHECK 约束
--   不可能指向真人，无需重定向。
-- Two stages (park at collision-proof staging names, then assign finals) keep
-- the partial unique index ux_global_agents_name free of transient clashes.
-- Idempotent: re-running recomputes the same fixed points.

CREATE TEMP TABLE IF NOT EXISTS _human_ranked (id TEXT PRIMARY KEY, rn INTEGER NOT NULL);
CREATE TEMP TABLE IF NOT EXISTS _human_keep (id TEXT PRIMARY KEY);
CREATE TEMP TABLE IF NOT EXISTS _human_drop (id TEXT PRIMARY KEY);
CREATE TEMP TABLE IF NOT EXISTS _slug_final (id TEXT PRIMARY KEY, final TEXT NOT NULL);
DELETE FROM _human_ranked; DELETE FROM _human_keep; DELETE FROM _human_drop; DELETE FROM _slug_final;

WITH humans AS (
  SELECT a.id, a.created_at,
    (SELECT count(*) FROM global_node_assignments na
     WHERE na.assignee_kind = 'human' AND na.agent_id = a.id) AS refs
  FROM global_agents a
  WHERE a.kind = 'human' AND a.deleted_at IS NULL
),
ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY refs DESC, created_at ASC, id ASC) AS rn FROM humans
)
INSERT INTO _human_ranked (id, rn) SELECT id, rn FROM ranked;
INSERT INTO _human_keep SELECT id FROM _human_ranked WHERE rn = 1;
INSERT INTO _human_drop SELECT id FROM _human_ranked WHERE rn > 1;

UPDATE global_node_assignments
SET agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE assignee_kind = 'human' AND agent_id IN (SELECT id FROM _human_drop);

UPDATE global_agents
SET deleted_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    name = 'human_archived_' || lower(substr(replace(id, '-', ''), 1, 6))
WHERE kind = 'human' AND deleted_at IS NULL AND id NOT IN (SELECT id FROM _human_keep);


-- ===== Step 0b: 历史脏引用治理（human 指派指向已软删 Agent 的悬空行，M3.5）=====
-- global_graph_versions.default_l1_agent_id 受 CHECK 约束不可能指向真人；
-- global_node_assignments 的 human 指派若指向已软删 Agent，重定向到保留真人。
UPDATE global_node_assignments
SET agent_id = (SELECT id FROM _human_keep LIMIT 1)
WHERE assignee_kind = 'human'
  AND agent_id IN (SELECT id FROM global_agents WHERE deleted_at IS NOT NULL)
  AND EXISTS (SELECT 1 FROM _human_keep);

DROP TABLE IF EXISTS _human_keep;
DROP TABLE IF EXISTS _human_drop;

WITH base AS (
  SELECT id, created_at,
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
  FROM global_agents
  WHERE deleted_at IS NULL
),
ranked AS (
  SELECT id, slug, ROW_NUMBER() OVER (PARTITION BY slug ORDER BY created_at, id) AS rn
  FROM base
)
INSERT INTO _slug_final (id, final)
SELECT id, CASE WHEN rn = 1 THEN slug ELSE slug || '_' || rn END FROM ranked;

UPDATE global_agents
SET name = (SELECT f.final || '~r' || global_agents.rowid FROM _slug_final f WHERE f.id = global_agents.id)
WHERE deleted_at IS NULL AND id IN (SELECT id FROM _slug_final);

UPDATE global_agents
SET name = (SELECT f.final FROM _slug_final f WHERE f.id = global_agents.id)
WHERE deleted_at IS NULL AND id IN (SELECT id FROM _slug_final);

DROP TABLE IF EXISTS _slug_final;
