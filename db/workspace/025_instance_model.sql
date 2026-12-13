-- PiLine workspace migration v24 -> v25 (v0.4.3: 任务级会话模型实例化).
-- 每个任务实例（agent_instances）保存本次任务选定的会话模型（provider/model，空串表示沿用默认），
-- 支持新建任务时按会话覆盖工作流默认模型（含显式清空为 ''）。
-- 全局库无 agent_instances 表，保持 v24。

ALTER TABLE agent_instances ADD COLUMN model TEXT NOT NULL DEFAULT '';

UPDATE agent_instances
SET model = COALESCE(
  (
    SELECT gs.model
    FROM tasks t
    JOIN graph_sessions gs
      ON gs.graph_version_id = t.graph_version_id
     AND gs.key = agent_instances.session_key
    WHERE t.id = agent_instances.task_id
    LIMIT 1
  ),
  ''
)
WHERE task_id IS NOT NULL
  AND session_key IS NOT NULL;
