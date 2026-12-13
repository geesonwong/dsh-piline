-- PiLine global migration v22 -> v23 (v0.4 D2: 陈旧 L1 指针与指派修复，映射表与工作区同规则).
-- Geeson 拍板（2026-12-13）：指向已软删 Agent 的指针按「角色语义映射表」修到现代 Agent：
--   neo→auditor、larry→developer、luna→pm、mike/mike_arch/mike-arch→architect、
--   tom/tom_ops/tom-ops→operator；映射表中活 Agent 不存在（或无映射，如 judy/roxy）→ 不动，不猜。
--   A. global_graph_versions.default_l1_agent_id → 映射到的活 Agent；
--   B. global_node_assignments.agent_id（assignee_kind='agent' 且指向软删 Agent）→ 同上；
--      修完后回填 session_key：版本里已有该 Agent 的 agent 会话就复用，
--      没有就新建（key = sessionKeyOf 规则、撞名加 _N，name = L2 <slug>）；
--   C. assignee_kind='l1_owner' 且 session_key 为 NULL → 回填 'l1'。
-- 不碰：软删 Agent 行本身、用户自定义会话名、已发布版本节点内容、human 指派。
-- 幂等：修完指针全指向活 Agent / session_key 非 NULL，重跑零变化。
-- 已发布版本也要修（immutable 触发器先摘后挂）。

DROP TRIGGER IF EXISTS trg_global_gv_published_upd;
DROP TRIGGER IF EXISTS trg_global_gv_published_del;
DROP TRIGGER IF EXISTS trg_global_na_published_ins;
DROP TRIGGER IF EXISTS trg_global_na_published_upd;
DROP TRIGGER IF EXISTS trg_global_na_published_del;
DROP TRIGGER IF EXISTS trg_global_gs_published_ins;
DROP TRIGGER IF EXISTS trg_global_gs_published_upd;
DROP TRIGGER IF EXISTS trg_global_gs_published_del;

CREATE TEMP TABLE IF NOT EXISTS _slug_map (dead TEXT PRIMARY KEY, live_slug TEXT NOT NULL);
DELETE FROM _slug_map;
INSERT INTO _slug_map (dead, live_slug) VALUES
  ('neo', 'auditor'), ('larry', 'developer'), ('luna', 'pm'),
  ('mike', 'architect'), ('mike_arch', 'architect'), ('mike-arch', 'architect'),
  ('tom', 'operator'), ('tom_ops', 'operator'), ('tom-ops', 'operator');
/* 同名自映射：同上（global 侧）。 */
INSERT INTO _slug_map (dead, live_slug)
SELECT a.name, a.name FROM global_agents a
WHERE a.deleted_at IS NOT NULL AND a.kind = 'agent'
  AND EXISTS (SELECT 1 FROM global_agents l WHERE l.name = a.name AND l.deleted_at IS NULL AND l.kind = 'agent')
  AND a.name NOT IN (SELECT dead FROM _slug_map);
CREATE TEMP TABLE IF NOT EXISTS _live_slug (slug TEXT PRIMARY KEY, id TEXT NOT NULL);
DELETE FROM _live_slug;
INSERT INTO _live_slug (slug, id) SELECT DISTINCT m.live_slug, a.id FROM _slug_map m JOIN global_agents a ON a.name = m.live_slug AND a.deleted_at IS NULL AND a.kind = 'agent';

-- ===== A. default_l1 指针修复 =====
CREATE TEMP TABLE IF NOT EXISTS _l1_fix (vid TEXT PRIMARY KEY, old TEXT NOT NULL, new TEXT NOT NULL);
DELETE FROM _l1_fix;
INSERT INTO _l1_fix (vid, old, new)
SELECT gv.id, gv.default_l1_agent_id, ls.id
FROM global_graph_versions gv
JOIN global_agents dead ON dead.id = gv.default_l1_agent_id AND dead.deleted_at IS NOT NULL AND dead.kind = 'agent'
JOIN _slug_map m ON m.dead = dead.name
JOIN _live_slug ls ON ls.slug = m.live_slug;

UPDATE global_graph_versions
SET default_l1_agent_id = (SELECT f.new FROM _l1_fix f WHERE f.vid = global_graph_versions.id),
    updated_at = (CAST(strftime('%s','now') AS INTEGER) * 1000)
WHERE id IN (SELECT vid FROM _l1_fix);

-- ===== B. 指派 agent_id 修复 =====
CREATE TEMP TABLE IF NOT EXISTS _na_fix (id TEXT PRIMARY KEY, vid TEXT NOT NULL, old TEXT NOT NULL, new TEXT NOT NULL);
DELETE FROM _na_fix;
INSERT INTO _na_fix (id, vid, old, new)
SELECT na.id, na.graph_version_id, na.agent_id, ls.id
FROM global_node_assignments na
JOIN global_agents dead ON dead.id = na.agent_id AND dead.deleted_at IS NOT NULL AND dead.kind = 'agent'
JOIN _slug_map m ON m.dead = dead.name
JOIN _live_slug ls ON ls.slug = m.live_slug
WHERE na.assignee_kind = 'agent' AND na.agent_id IS NOT NULL;

UPDATE global_node_assignments
SET agent_id = (SELECT f.new FROM _na_fix f WHERE f.id = global_node_assignments.id),
    updated_at = (CAST(strftime('%s','now') AS INTEGER) * 1000)
WHERE id IN (SELECT id FROM _na_fix);

-- ===== B2/C. session_key 回填 =====
UPDATE global_node_assignments SET session_key = 'l1'
WHERE assignee_kind = 'l1_owner' AND (session_key IS NULL OR session_key = '');

-- 复用版本内已有的 agent 会话
UPDATE global_node_assignments SET session_key = (
  SELECT gs.key FROM global_graph_sessions gs
  WHERE gs.graph_version_id = global_node_assignments.graph_version_id
    AND gs.agent_id = global_node_assignments.agent_id AND gs.kind = 'agent' LIMIT 1)
WHERE assignee_kind = 'agent' AND (session_key IS NULL OR session_key = '') AND agent_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM global_graph_sessions gs2
              WHERE gs2.graph_version_id = global_node_assignments.graph_version_id
                AND gs2.agent_id = global_node_assignments.agent_id AND gs2.kind = 'agent');

-- 为修复后的指派新建会话（key = sessionKeyOf 规则、撞名 _N；name = L2 <slug>）
CREATE TEMP TABLE IF NOT EXISTS _need_sess (vid TEXT NOT NULL, aid TEXT NOT NULL, base TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY (vid, aid));
DELETE FROM _need_sess;
INSERT INTO _need_sess (vid, aid, base, name)
SELECT DISTINCT na.graph_version_id, na.agent_id,
  's_' || CASE WHEN base = '' THEN 'x' ELSE base END,
  'L2 ' || (SELECT a.name FROM global_agents a WHERE a.id = na.agent_id)
FROM (
  SELECT na.graph_version_id, na.agent_id,
    lower(substr(replace(replace(replace(replace(na.agent_id, 'clone:agent:', ''), ':', ''), '-', ''), '_', ''), 1, 8)) AS base
  FROM global_node_assignments na
  WHERE na.assignee_kind = 'agent' AND na.agent_id IS NOT NULL
    AND (na.session_key IS NULL OR na.session_key = '')
    AND na.id IN (SELECT id FROM _na_fix)
) na
WHERE NOT EXISTS (SELECT 1 FROM global_graph_sessions gs
                  WHERE gs.graph_version_id = na.graph_version_id AND gs.agent_id = na.agent_id AND gs.kind = 'agent');

INSERT INTO global_graph_sessions (id, graph_version_id, key, name, kind, agent_id)
WITH ranked AS (
  SELECT vid, aid, base, name, ROW_NUMBER() OVER (PARTITION BY vid, base ORDER BY aid) rn FROM _need_sess
)
SELECT 'gs' || lower(hex(randomblob(16))), vid, base || CASE WHEN rn = 1 THEN '' ELSE '_' || rn END, name, 'agent', aid
FROM ranked;

UPDATE global_node_assignments SET session_key = (
  SELECT gs.key FROM global_graph_sessions gs
  WHERE gs.graph_version_id = global_node_assignments.graph_version_id
    AND gs.agent_id = global_node_assignments.agent_id AND gs.kind = 'agent' LIMIT 1)
WHERE assignee_kind = 'agent' AND (session_key IS NULL OR session_key = '') AND agent_id IS NOT NULL;

DROP TABLE IF EXISTS _need_sess;
DROP TABLE IF EXISTS _na_fix;
DROP TABLE IF EXISTS _l1_fix;
DROP TABLE IF EXISTS _agent_slug;
DROP TABLE IF EXISTS _live_slug;
DROP TABLE IF EXISTS _slug_map;

CREATE TRIGGER trg_global_gv_published_upd
BEFORE UPDATE ON global_graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_global_gv_published_del
BEFORE DELETE ON global_graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_global_na_published_ins
BEFORE INSERT ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_global_na_published_upd
BEFORE UPDATE ON global_node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM global_graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

CREATE TRIGGER trg_global_na_published_del
BEFORE DELETE ON global_node_assignments
FOR EACH ROW WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;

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
