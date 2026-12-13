-- PiLine workspace migration v19 -> v20 (v0.3.0 M2: Agent Slug 改角色全称).
-- 与 db/global/020_role_slugs.sql 同一套规则：display_name 与 role 拼接后不分
-- 大小写匹配，按 developer / pm / architect / auditor / operator 优先级取首个命中：
--   dev / 开发 / developer -> developer
--   pm / 产品              -> pm
--   arch / 架构            -> architect
--   aud / 审计 / 验收       -> auditor
--   ops / 运维             -> operator
-- 只处理 kind='agent' AND deleted_at IS NULL；真人 slug 恒为 human，不动。
-- 冲突处理：目标 slug 已被本工作区另一个活 Agent 占用，或同目标多候选时
-- （created_at 最早者优先），其余行保留原 name 不动。
-- Idempotent: 重跑时 name 已等于 target 的行被排除，零变化。

CREATE TEMP TABLE IF NOT EXISTS _role_cand (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, target TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TEMP TABLE IF NOT EXISTS _role_ranked (id TEXT PRIMARY KEY, target TEXT NOT NULL, rn INTEGER NOT NULL);
DELETE FROM _role_cand; DELETE FROM _role_ranked;

INSERT INTO _role_cand (id, workspace_id, target, created_at)
WITH base AS (
  SELECT id, workspace_id, created_at,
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
  FROM agents
  WHERE kind = 'agent' AND deleted_at IS NULL
)
SELECT id, workspace_id, target, created_at FROM base WHERE target IS NOT NULL;

INSERT INTO _role_ranked (id, target, rn)
-- 主 Agent 优先于 shared_<uuid> 克隆件（clone: 前缀），同目标冲突时主 Agent 先得 slug。
SELECT id, target, ROW_NUMBER() OVER (PARTITION BY workspace_id, target ORDER BY CASE WHEN id LIKE 'clone:%' THEN 1 ELSE 0 END, created_at, id) FROM _role_cand;

UPDATE agents
SET name = (SELECT r.target FROM _role_ranked r WHERE r.id = agents.id),
    updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
WHERE kind = 'agent' AND deleted_at IS NULL
  AND id IN (SELECT id FROM _role_ranked WHERE rn = 1)
  AND name <> (SELECT r.target FROM _role_ranked r WHERE r.id = agents.id)
  AND NOT EXISTS (
    SELECT 1 FROM agents other
    WHERE other.kind = 'agent' AND other.deleted_at IS NULL AND other.workspace_id = agents.workspace_id
      AND other.id <> agents.id
      AND other.name = (SELECT r.target FROM _role_ranked r WHERE r.id = agents.id)
  );

DROP TABLE IF EXISTS _role_ranked;
DROP TABLE IF EXISTS _role_cand;
