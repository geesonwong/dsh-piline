// L1 / L2 会话使用的 DSH preset（Agent 预设）解析：插件不内置任何具体 preset id。
import { getSetting } from '../repo/collab-repo.js';
import type { SqlDb } from '../repo/sql-types.js';

/** 全局设置里的键（global_settings 表，键值表，无需迁移）。 */
export const AGENT_PRESET_SETTING_KEY = 'agent_preset';
/** 环境变量入口（DSH 子进程环境变量的正身是 `~/.dsh/dsh-env.sh`）。 */
export const AGENT_PRESET_ENV = 'PILINE_AGENT_PRESET';

type PresetScope = { globalDb?: SqlDb | null };

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** 解析顺序：调用方显式指定 → 全局设置 `agent_preset` → 环境变量 `PILINE_AGENT_PRESET` → 空（沿用宿主默认，不传 agentPreset）。 */
export function resolveAgentPreset(wctx: PresetScope | null | undefined, explicit?: string | null): string {
  const fromCaller = clean(explicit);
  if (fromCaller) return fromCaller;
  const fromSetting = clean(getSetting(wctx?.globalDb as SqlDb, 'global_settings', AGENT_PRESET_SETTING_KEY));
  if (fromSetting) return fromSetting;
  return clean(process.env[AGENT_PRESET_ENV]);
}
