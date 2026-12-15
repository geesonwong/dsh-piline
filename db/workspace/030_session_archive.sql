-- PiLine workspace migration v29 -> v30 (v0.4.0: 会话归档).
-- 归档只是显示标记，不是状态：不改 status 枚举（planned/running/idle/closed/failed），
-- 只给 agent_sessions 增加可空时间戳 archived_at（NULL = 未归档；正整数毫秒时间戳 = 已归档）。
-- 适用范围为 solo / L1 / L2 全部会话角色；SQLite 可原地 ADD COLUMN，CHECK 保证非法值被数据库拒绝。
ALTER TABLE agent_sessions ADD COLUMN archived_at INTEGER CHECK (archived_at IS NULL OR archived_at > 0);
