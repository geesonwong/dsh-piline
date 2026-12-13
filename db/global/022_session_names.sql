-- PiLine global migration v21 -> v22 (v0.4 M5: 会话默认名 = 层级 + Agent slug).
-- Geeson 2026-12-13 拍板：默认名「Ln AgentSlug」，同版本同目标第 N 个 → 名字加「 空格 + N」。
-- 只改「看起来是自动生成」的名字（白名单），用户改过的名字一律不动：
--   l1_owner（key='l1'）：'任务负责人'，或 = 本版本 L1 Agent 的 display_name / name；
--   agent：= 该 Agent 的 display_name / name，或 display_name + ' ' + 数字（M3/M4 自动默认形态）；
--   human：'真人'，或 = 真人 Agent 的 display_name，或 = agent_snapshot_json 的 $.name（迁移生成名）。
-- slug 解析（-- slug-resolve，与 autoGraphSessions 同规则）：Agent name 以 shared_ 开头（克隆件）
--   时，取同库 display_name 相同、name 不以 shared_ 开头且未软删的主 Agent 的 name；找不到退回自身。
-- 克隆件与主 Agent 是两个不同 Agent，会话保持独立不合并；同目标重名按 key 排序追加 ' 2'、' 3'。
-- 幂等：改名后名字脱离白名单，重跑零变化。已发布版本也要改名（immutable 触发器先摘后挂）。

DROP TRIGGER IF EXISTS trg_global_gs_published_ins;
DROP TRIGGER IF EXISTS trg_global_gs_published_upd;
DROP TRIGGER IF EXISTS trg_global_gs_published_del;

CREATE TEMP TABLE IF NOT EXISTS _agent_slug (id TEXT PRIMARY KEY, slug TEXT NOT NULL);
DELETE FROM _agent_slug;
INSERT INTO _agent_slug (id, slug)
SELECT a.id,
  CASE WHEN a.name GLOB 'shared_*'                      -- slug-resolve：克隆件解析到主 Agent slug
    THEN COALESCE((SELECT p.name FROM global_agents p
                   WHERE p.display_name = a.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL
                   ORDER BY p.created_at, p.rowid LIMIT 1), a.name)
    ELSE a.name END
FROM global_agents a;

CREATE TEMP TABLE IF NOT EXISTS _sess_ren (id TEXT PRIMARY KEY, vid TEXT NOT NULL, target TEXT NOT NULL);
CREATE TEMP TABLE IF NOT EXISTS _sess_rank (id TEXT PRIMARY KEY, target TEXT NOT NULL, rn INTEGER NOT NULL);
DELETE FROM _sess_ren; DELETE FROM _sess_rank;

INSERT INTO _sess_ren (id, vid, target)
SELECT gs.id, gs.graph_version_id, 'L1 ' || a.name
FROM global_graph_sessions gs
JOIN global_graph_versions gv ON gv.id = gs.graph_version_id
JOIN global_agents a ON a.id = gv.default_l1_agent_id
WHERE gs.kind = 'l1_owner' AND gs.key = 'l1'
  AND (gs.name = '任务负责人' OR gs.name = a.display_name OR gs.name = a.name);

INSERT INTO _sess_ren (id, vid, target)
SELECT gs.id, gs.graph_version_id, 'L2 ' || sl.slug
FROM global_graph_sessions gs
JOIN global_agents a ON a.id = gs.agent_id
JOIN _agent_slug sl ON sl.id = a.id
WHERE gs.kind = 'agent'
  AND (gs.name = a.display_name OR gs.name = a.name
    OR (length(a.display_name) >= 1 AND length(gs.name) > length(a.display_name) + 1
        AND substr(gs.name, 1, length(a.display_name) + 1) = a.display_name || ' '
        AND length(substr(gs.name, length(a.display_name) + 2)) >= 1
        AND substr(gs.name, length(a.display_name) + 2) NOT GLOB '*[^0-9]*'));

INSERT INTO _sess_ren (id, vid, target)
SELECT gs.id, gs.graph_version_id, 'human'
FROM global_graph_sessions gs LEFT JOIN global_agents a ON a.id = gs.agent_id
WHERE gs.kind = 'human'
  AND (gs.name = '真人'
    OR (a.id IS NOT NULL AND gs.name = a.display_name)
    OR EXISTS (SELECT 1 FROM global_node_assignments na WHERE na.graph_version_id = gs.graph_version_id
        AND na.assignee_kind = 'human' AND gs.name = COALESCE(json_extract(na.agent_snapshot_json, '$.name'), '')));

INSERT INTO _sess_rank (id, target, rn)
SELECT r.id, r.target, ROW_NUMBER() OVER (PARTITION BY r.vid, r.target ORDER BY gs.key)
FROM _sess_ren r JOIN global_graph_sessions gs ON gs.id = r.id;

UPDATE global_graph_sessions
SET name = (SELECT CASE WHEN rk.rn = 1 THEN rk.target ELSE rk.target || ' ' || rk.rn END FROM _sess_rank rk WHERE rk.id = global_graph_sessions.id),
    updated_at = (CAST(strftime('%s','now') AS INTEGER) * 1000)
WHERE id IN (SELECT id FROM _sess_rank);

DROP TABLE IF EXISTS _sess_rank;
DROP TABLE IF EXISTS _sess_ren;
DROP TABLE IF EXISTS _agent_slug;

CREATE TRIGGER trg_global_gs_published_ins
BEFORE INSERT ON global_graph_sessions
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_global_gs_published_upd
BEFORE UPDATE ON global_graph_sessions
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_global_gs_published_del
BEFORE DELETE ON global_graph_sessions
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;
