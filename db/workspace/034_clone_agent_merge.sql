-- PiLine workspace migration v33 -> v34 (旧「clone:agent:<uuid>」机器 Agent 行并入现行副本).
-- Geeson 拍板（2026-12-24）：早期「从全局模板复制」留下 id 形如 clone:agent:<uuid> 的机器 Agent 行
-- （kind='agent'）。现行复制生成裸 uuid 新行并用 origin_template_id 指回全局 Agent，于是同一 Agent
-- 在工作区有两行：旧行被任务/环节引用，新行显示在 Agent 列表，两处名字与头像对不上。
-- 规则：
--   1. 合并目标 = 同库 kind='agent' 且（id = <uuid> 或 origin_template_id = <uuid>）的行，<uuid> = id 第 13 位起的后缀。
--      恰好一个目标才处理；零个或多个保持原样（不猜）。
--   2. 对旧行的引用改指目标行：tasks.l1_agent_id / nodes.assignee_agent_id / node_assignments.agent_id /
--      graph_versions.default_l1_agent_id / graph_sessions.agent_id / agent_sessions.agent_id /
--      task_requests.actor_agent_id / task_requests.target_agent_id / task_events.actor_agent_id。
--      不动：agent_skills.agent_id（专属 Skill 是各自行的数据，不是身份引用；并入会撞 UNIQUE(agent_id, skill_key)）、
--      node_assignments.agent_snapshot_json（历史快照）、agent_sessions.global_agent_id（指向全局库）。
--   3. 旧行软删：deleted_at 为空时置为迁移时刻（毫秒），已有值保留；不物理删除。
--   4. 目标行的名字与头像**不改**：目标是 Agent 列表里在用的那一行，就是工作区当前的配置；
--      旧行多半早已软删（用户已不认那份身份）。用旧行覆盖会把已删除的身份复活到在用的 Agent 上。
--   kind='human' 的 clone:agent:<名字> 是合法真人 id（v19 保留），本迁移不碰，其引用也不碰。
-- 幂等：映射表只由旧行与目标行决定；重跑时旧行的引用已全部指向目标行、旧行已软删，零变更。
-- 已发布版本里的指针也要修：三只 immutability UPDATE 触发器先摘、改完按 schema.sql 原文挂回。
-- 映射表为 TEMP 表，建、用、删都在本迁移内；每步由 ensureDatabase 包单个写事务，失败整步回滚。

DROP TRIGGER IF EXISTS trg_gv_published_upd;
DROP TRIGGER IF EXISTS trg_gs_published_upd;
DROP TRIGGER IF EXISTS trg_na_published_upd;

-- ===== Step 1: 合并映射（仅「恰好一个目标」的旧行入表）=====
CREATE TEMP TABLE IF NOT EXISTS _clone_merge (old TEXT PRIMARY KEY, new TEXT NOT NULL);
DELETE FROM _clone_merge;
INSERT INTO _clone_merge (old, new)
SELECT o.id, t.id
FROM agents o
JOIN agents t
  ON t.kind = 'agent'
 AND (t.id = substr(o.id, 13) OR t.origin_template_id = substr(o.id, 13))
WHERE o.kind = 'agent'
  AND o.id LIKE 'clone:agent:%'
  AND substr(o.id, 13) <> ''
  AND (SELECT count(*)
       FROM agents t2
       WHERE t2.kind = 'agent'
         AND (t2.id = substr(o.id, 13) OR t2.origin_template_id = substr(o.id, 13))) = 1;

-- ===== Step 2: 引用改指目标行 =====
UPDATE tasks
SET l1_agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = tasks.l1_agent_id)
WHERE l1_agent_id IN (SELECT old FROM _clone_merge);

UPDATE nodes
SET assignee_agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = nodes.assignee_agent_id)
WHERE assignee_agent_id IN (SELECT old FROM _clone_merge);

UPDATE node_assignments
SET agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = node_assignments.agent_id),
    updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
WHERE agent_id IN (SELECT old FROM _clone_merge);

UPDATE graph_versions
SET default_l1_agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = graph_versions.default_l1_agent_id),
    updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
WHERE default_l1_agent_id IN (SELECT old FROM _clone_merge);

UPDATE graph_sessions
SET agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = graph_sessions.agent_id)
WHERE agent_id IN (SELECT old FROM _clone_merge);

UPDATE agent_sessions
SET agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = agent_sessions.agent_id)
WHERE agent_id IN (SELECT old FROM _clone_merge);

UPDATE task_requests
SET actor_agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = task_requests.actor_agent_id)
WHERE actor_agent_id IN (SELECT old FROM _clone_merge);

UPDATE task_requests
SET target_agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = task_requests.target_agent_id)
WHERE target_agent_id IN (SELECT old FROM _clone_merge);

UPDATE task_events
SET actor_agent_id = (SELECT m.new FROM _clone_merge m WHERE m.old = task_events.actor_agent_id)
WHERE actor_agent_id IN (SELECT old FROM _clone_merge);

-- ===== Step 3: 旧行软删（已有 deleted_at 保留原值）=====
UPDATE agents
SET deleted_at = COALESCE(deleted_at, CAST(strftime('%s', 'now') AS INTEGER) * 1000)
WHERE kind = 'agent' AND id IN (SELECT old FROM _clone_merge);

DROP TABLE IF EXISTS _clone_merge;

-- ===== 挂回已发布版本的不可变触发器（与 schema.sql 原文一致）=====
CREATE TRIGGER trg_gv_published_upd
BEFORE UPDATE ON graph_versions
FOR EACH ROW WHEN OLD.status = 'published'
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

CREATE TRIGGER trg_na_published_upd
BEFORE UPDATE ON node_assignments
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;
