-- 工作区库种子：只放真人（slug 固定 human，显示名 Boss），不预置任何机器 Agent；库里已有真人时不再插入。
-- 需要 workspace_meta(id=1) 先存在；workspace_id 取自 meta。
INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'Boss', workspace_id, 'human', 'human', 'Boss', '真人', '#475569', 'g4t7w2h6', '', ''
FROM workspace_meta
WHERE id = 1 AND NOT EXISTS (SELECT 1 FROM agents WHERE kind='human' AND deleted_at IS NULL);
