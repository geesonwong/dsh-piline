import { getSetting } from "../repo/collab-repo.js";
const AGENT_PRESET_SETTING_KEY = "agent_preset";
const AGENT_PRESET_ENV = "PILINE_AGENT_PRESET";
const clean = (v) => typeof v === "string" ? v.trim() : "";
function resolveAgentPreset(wctx, explicit) {
  const fromCaller = clean(explicit);
  if (fromCaller) return fromCaller;
  const fromSetting = clean(getSetting(wctx?.globalDb, "global_settings", AGENT_PRESET_SETTING_KEY));
  if (fromSetting) return fromSetting;
  return clean(process.env[AGENT_PRESET_ENV]);
}
export {
  AGENT_PRESET_ENV,
  AGENT_PRESET_SETTING_KEY,
  resolveAgentPreset
};
