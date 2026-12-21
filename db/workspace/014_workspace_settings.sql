-- PiLine workspace migration v13 -> v14：workspace_settings（工作区设置 KV）。
-- 用途：每个工作区（项目目录）一份「项目提示词」等设置；本迁移只建容器，
-- 键值语义由 Host 服务层定义（见 docs/engineering/runtime-protocol-v1.md「项目提示词」节）。
-- 现有键：project_prompt（提示词原文，不包 JSON；空串/缺行 = 未配置）。
-- STRICT 表：key/value 必须 TEXT，updated_at 必须 INTEGER（毫秒时间戳）。
CREATE TABLE IF NOT EXISTS workspace_settings (
  key        TEXT PRIMARY KEY NOT NULL,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;
