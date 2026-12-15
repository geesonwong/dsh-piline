import { randomUUID } from "node:crypto";
import { PilineError, assertCond, mustGet } from "../core/errors.js";
import { insertRow, table, withImmediateTx } from "../core/db.js";
import { syncGlobalSkillPackages } from "../core/migrator.js";
import { compactOwnedSkills, ownedSkillNames } from "../../shared/owned-skills.js";
import { SCOPE_TABLES, countAgentReferences, listDesignAgents, replaceAgentSkills } from "../repo/design-repo.js";
import { deleteSetting, getSetting, insertTaskEvent, setSetting } from "../repo/collab-repo.js";
import { DEFAULT_L1_AGENT_KEY, validateOwnedSkillListSync } from "./skills-config.js";
const ROLE_CN_TOKEN = { "产品策划": "pm", "开发": "dev", "验收": "aud", "架构": "arch", "设计": "design", "调研": "research" };
const AGENT_SLUG_RE = /^[a-z0-9_]{1,48}$/;
const SLUG_RE = AGENT_SLUG_RE;
const asciiToken = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
const ownedJsonFor = (scope, owned) => JSON.stringify(scope === "workspace" ? compactOwnedSkills(owned) : owned);
const findAgent = (db, scope, id, onlyLive = false) => mustGet(
  table(db, SCOPE_TABLES[scope].agents).findOne(`id=?${onlyLive ? " AND deleted_at IS NULL" : ""}`, scope === "global" ? globalBareId(id, "shared:agent:") : String(id || "")),
  "agent/not-found",
  scope === "global" ? "Shared agent not found." : "Agent not found."
);
const liveWorkspaceAgentKindOf = (db, id) => table(db, "agents").findOne("id=? AND deleted_at IS NULL AND kind='agent'", String(id))?.kind ?? null;
const liveWorkspaceAgentExists = (db, id) => table(db, "agents").exists("id=? AND deleted_at IS NULL AND kind='agent'", id);
const firstAvailableAgentId = (db, scope = "workspace") => (scope === "global" ? table(db, "global_agents").findOne("deleted_at IS NULL AND kind='agent' ORDER BY created_at, rowid") : table(db, "agents").findOne("deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid"))?.id ?? null;
const assertEditableAgent = (scope, id) => assertCond(!(scope === "workspace" && /^(clone|shared):/.test(String(id))), "agent/shared", "Shared agents are read-only; copy them into the workspace first.", 409);
function instanceRoleToken(a) {
  const paren = String(a?.display_name || "").match(/[（(]\s*([A-Za-z]{1,12})\s*[)）]/);
  if (paren && asciiToken(paren[1])) return asciiToken(paren[1]);
  const role = String(a?.role || ""), roleAscii = role.match(/[A-Za-z]{2,12}/g)?.map(asciiToken).filter((t) => t && t !== "agent");
  if (roleAscii?.length) return roleAscii[roleAscii.length - 1];
  for (const [cn, tok] of Object.entries(ROLE_CN_TOKEN)) if (role.includes(cn)) return tok;
  return asciiToken(a?.name) || "agent";
}
const taskNumOf = (displayId) => String(displayId || "").replace(/\D/g, "").padStart(3, "0") || "000";
const instanceHandleOf = (displayId, roleToken) => `T${taskNumOf(displayId)}-${roleToken}`;
const dshSpawnNameOf = (handle) => String(handle || "").toLowerCase().replace(/^[^a-z]+/, "");
const l1DisplayName = (displayId, title) => {
  const t = String(title || "").replace(/\s+/g, " ").trim();
  return `${taskNumOf(displayId)}-${t.length > 30 ? t.slice(0, 30) + "…" : t}`;
};
function normalizeScope(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return "workspace";
  assertCond(s === "workspace" || s === "global", "scope/invalid", `scope 只能是 workspace 或 global（省略＝workspace），收到「${raw}」`);
  return s;
}
function templateGuardError(kind, raw) {
  throw new PilineError("template/global", `${kind === "graph" ? "全局工作流" : "全局 Agent"} 是模板，不能直接使用：请先在全局面板点「复制到工作区」。（收到：${raw}）`, 400);
}
function assertWorkspaceGraphId(raw) {
  const id = String(raw ?? "").trim();
  if (id.startsWith("shared:graph:")) templateGuardError("graph", id);
  return id;
}
function assertWorkspaceAgentId(raw) {
  const id = String(raw ?? "").trim();
  if (/^(shared|clone):agent:/.test(id)) templateGuardError("agent", id);
  return id;
}
function globalBareId(raw, ...prefixes) {
  const s = String(raw ?? "").trim();
  for (const p of prefixes) if (s.startsWith(p)) return s.slice(p.length);
  return s;
}
function firstAvailableAgent(db, scope = "workspace") {
  const msg = scope === "global" ? "没有可用的共享 Agent：请先新建一个共享 Agent，再新建工作流。" : "没有可用的 Agent：请先在 Agent 页新建一个 Agent，或从全局面板把模板复制到工作区，再新建工作流或任务。";
  return mustGet(firstAvailableAgentId(db, scope), "agent/none-available", msg, 400);
}
function assertDefaultL1Agent(db, id) {
  assertWorkspaceAgentId(id);
  mustGet(liveWorkspaceAgentKindOf(db, id), "workspace.defaultL1Agent/invalid", `默认任务负责人必须是本工作区未删除的机器 Agent：${id}`, 400);
  return String(id);
}
function setDefaultL1AgentDomain(wctx, p = {}) {
  const value = String(p.agentId ?? p.defaultL1Agent ?? "").trim();
  if (value) assertDefaultL1Agent(wctx.db, value);
  withImmediateTx(wctx.db, (tx) => {
    if (!value) deleteSetting(tx, "workspace_settings", DEFAULT_L1_AGENT_KEY);
    else setSetting(tx, "workspace_settings", DEFAULT_L1_AGENT_KEY, value);
    insertTaskEvent(tx, { subject: "workspace", type: "workspace.defaultL1Agent.save", note: value ? "默认任务负责人已设置" : "默认任务负责人已清除" });
  });
}
function resolveCreateGraphDefaultL1(tx, p = {}) {
  if (p.defaultL1AgentId !== void 0 && String(p.defaultL1AgentId ?? "").trim() !== "") return assertDefaultL1Agent(tx, assertWorkspaceAgentId(p.defaultL1AgentId));
  const stored = getSetting(tx, "workspace_settings", DEFAULT_L1_AGENT_KEY).trim();
  return stored && liveWorkspaceAgentExists(tx, stored) ? stored : firstAvailableAgent(tx, "workspace");
}
const sharedAgentsProjection = (globalDb) => listDesignAgents(globalDb, "global").filter((a) => a.kind !== "human").map((a) => ({ ...a, id: `shared:agent:${a.id}`, sourceId: a.id }));
function createAgentDomain(db, scope, workspaceId, p = {}) {
  const d = db;
  const t = SCOPE_TABLES[scope];
  const kind = p.kind === "human" ? "human" : "agent";
  assertCond(!(scope === "global" && kind === "human"), "agent/human-global-forbidden", "全局库不允许创建真人：真人只存在于工作区，模板里的真人节点用 assignee_kind 表达。", 400);
  const name = kind === "human" ? "human" : String(p.name || "").trim();
  assertCond(name, "agent/name", "Agent name is required.");
  assertCond(SLUG_RE.test(name), "agent/slug-invalid", "Slug 只能包含小写英文字母、数字和下划线，长度 1–48。", 400);
  const owned = validateOwnedSkillListSync(p.ownedSkills, `Agent ${name}`, scope === "workspace"), id = randomUUID();
  const skillKeys = [...Array.isArray(p.skills) ? p.skills : [], ...scope === "workspace" ? owned.map((s) => s.name) : []];
  try {
    withImmediateTx(d, (tx) => {
      insertRow(tx, t.agents, {
        id,
        ...t.hasWorkspaceId ? { workspace_id: workspaceId } : {},
        kind,
        name,
        display_name: p.displayName || p.name || name,
        role: p.role || "",
        avatar_color: p.avatarColor || "#64748b",
        avatar_seed: p.avatarSeed || name,
        base_prompt: p.basePrompt || "",
        owned_skills_json: ownedJsonFor(scope, owned)
      });
      if (skillKeys.length) replaceAgentSkills(tx, scope, id, skillKeys);
      if (scope === "global") syncGlobalSkillPackages(tx);
    });
  } catch (e) {
    if (/UNIQUE constraint failed/.test(String(e?.message || "")) && /\.name|agents\.name|global_agents\.name/.test(String(e?.message || "")))
      throw new PilineError("agent/slug-taken", `Slug「${name}」已被本库另一个未删除的 Agent 使用。`, 409);
    throw e;
  }
  return { id, name };
}
function saveAgentDomain(db, scope, p = {}) {
  const d = db;
  const t = SCOPE_TABLES[scope], a = findAgent(d, scope, p.agentId);
  assertEditableAgent(scope, a.id);
  const name = String(a.name);
  const owned = p.ownedSkills !== void 0 ? validateOwnedSkillListSync(p.ownedSkills, `Agent ${name}`, scope === "workspace") : null, ownedJson = owned ? ownedJsonFor(scope, owned) : null;
  withImmediateTx(d, (tx) => {
    table(tx, t.agents).patch(a.id, { name, display_name: p.displayName || name, role: p.role ?? a.role, avatar_color: p.avatarColor || a.avatar_color, avatar_seed: p.avatarSeed || a.avatar_seed, base_prompt: p.basePrompt ?? a.base_prompt, owned_skills_json: ownedJson ?? a.owned_skills_json, updated_at: Date.now() });
    if (Array.isArray(p.skills) || scope === "workspace" && owned) {
      const base = Array.isArray(p.skills) ? p.skills : table(tx, t.agentSkills).findAll("agent_id=?", a.id).map((r) => r.skill_key);
      replaceAgentSkills(tx, scope, a.id, [...base, ...scope === "workspace" ? ownedSkillNames(ownedJson ?? a.owned_skills_json) : []]);
    }
    if (scope === "global") syncGlobalSkillPackages(tx);
  });
  return { id: a.id, previousName: a.name, name };
}
function setAvatarDomain(db, scope, p = {}) {
  const d = db;
  const a = findAgent(d, scope, p.agentId), seed = String(p.seed || "").trim();
  assertCond(seed, "agent/seed", "Seed is required.");
  table(d, SCOPE_TABLES[scope].agents).patch(a.id, { avatar_seed: seed, updated_at: Date.now() });
  return { id: a.id };
}
function deleteAgentDomain(db, scope, p = {}) {
  const d = db;
  const a = findAgent(d, scope, p.agentId, true);
  assertEditableAgent(scope, a.id);
  assertCond(a.kind !== "human", "agent/human-fixed", "真人是内置角色，不能删除。", 409);
  if (!p.confirm) return { confirmationNeeded: true, message: scope === "global" ? `将软删共享 Agent ${a.name}；请向用户确认后带 confirm:true 重试。` : `将软删 Agent ${a.name}；请确认后带 confirm:true 重试。` };
  const refs = countAgentReferences(d, scope, a.id);
  assertCond(!refs, "agent/in-use", scope === "global" ? `仍被 ${refs} 处活动引用使用（未归档共享工作流的默认 L1/节点指派），禁止删除。请先归档相关共享工作流。` : `仍被 ${refs} 处活动引用使用（未归档工作流的默认 L1/节点指派，或未结束任务的负责人/节点/会话），禁止删除。已归档工作流与已结束/已归档任务不阻止删除；请先归档相关流程或结束相关任务。`, 409);
  table(d, SCOPE_TABLES[scope].agents).patch(a.id, { deleted_at: Date.now() });
  return { deleted: a.id, name: a.name };
}
export {
  AGENT_SLUG_RE,
  assertDefaultL1Agent,
  assertWorkspaceAgentId,
  assertWorkspaceGraphId,
  createAgentDomain,
  deleteAgentDomain,
  dshSpawnNameOf,
  firstAvailableAgent,
  globalBareId,
  instanceHandleOf,
  instanceRoleToken,
  l1DisplayName,
  normalizeScope,
  resolveCreateGraphDefaultL1,
  saveAgentDomain,
  setAvatarDomain,
  setDefaultL1AgentDomain,
  sharedAgentsProjection,
  taskNumOf,
  templateGuardError
};
