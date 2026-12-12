-- 全局库种子：只放真人（slug 固定 human，显示名 Boss），而且只在库里还没有真人的时候放。
-- 机器 Agent 与示例工作流由 presets/getting-started.json 在首次打开全局库时导入；
-- 这里不内置任何旧看板体系的角色或流程。
-- 这段种子每次启动都会执行：已有真人的库（例如真人叫别的名字）不会再多出一个 Boss。
INSERT OR IGNORE INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
SELECT 'Boss','human','human','Boss','真人','#475569','g4t7w2h6','',''
WHERE NOT EXISTS (SELECT 1 FROM global_agents WHERE kind='human' AND deleted_at IS NULL);
