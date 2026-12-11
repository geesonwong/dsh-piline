// Unified dual-scope Agent domain service + instance naming & scope guards.

import { randomUUID } from 'node:crypto';
import { PilineError } from '../core/errors.js';
import { insertRow, withImmediateTx } from '../core/db.js';
import { syncGlobalSkillPackages } from '../core/migrator.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { compactOwnedSkills, ownedSkillNames } from '../../shared/owned-skills.js';
import {
  SCOPE_TABLES, Scope, agentModels, countAgentReferences, listDesignAgents,
  replaceAgentSkills, sanitizeModels,
} from '../repo/design-repo.js';
import { deleteSetting, getSetting, insertTaskEvent, setSetting } from '../repo/collab-repo.js';
import { DEFAULT_L1_AGENT_KEY, validateOwnedSkillListSync } from './skills-config.js';

const ROLE_CN_TOKEN: Record<string, string> = { '产品策划': 'pm', '开发': 'dev', '验收': 'aud', '架构': 'arch', '设计': 'design', '调研': 'research' };
const asciiToken = (v: any) => String(v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-+|-+$/g, '');

export function instanceRoleToken(a: any): string {
  const paren = String(a?.display_name || '').match(/[（(]\s*([A-Za-z]{1,12})\s*[)）]/);
  if (paren && asciiToken(paren[1])) return asciiToken(paren[1]);
  const role = String(a?.role || '');
  const roleAscii = role.match(/[A-Za-z]{2,12}/g)?.map(asciiToken).filter(t => t && t !== 'agent');
  if (roleAscii?.length) return roleAscii[roleAscii.length - 1];
  for (const [cn, tok] of Object.entries(ROLE_CN_TOKEN)) if (role.includes(cn)) return tok;
  return asciiToken(a?.name) || 'agent';
}

export const taskNumOf = (displayId: any) => String(displayId || '').replace(/\D/g, '').padStart(3, '0') || '000';
export const instanceHandleOf = (displayId: any, roleToken: string) => `T${taskNumOf(displayId)}-${roleToken}`;
export const dshSpawnNameOf = (handle: any) => String(handle || '').toLowerCase().replace(/^[^a-z]+/, '');
export const l1DisplayName = (displayId: any, title: any) => {
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  return `${taskNumOf(displayId)}-${t.length > 30 ? t.slice(0, 30) + '…' : t}`;
};

export function normalizeScope(raw: any): Scope {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return 'workspace';
  if (s !== 'workspace' && s !== 'global') {
    throw new PilineError('scope/invalid', `scope 只能是 workspace 或 global（省略＝workspace），收到「${raw}」`, 400);
  }
  return s;
}

export function templateGuardError(kind: 'graph' | 'agent', raw: any): never {
  const label = kind === 'graph' ? '全局工作流' : '全局 Agent';
  throw new PilineError('template/global', `${label} 是模板，不能直接使用：请先在全局面板点「复制到工作区」。（收到：${raw}）`, 400);
}

export function assertWorkspaceGraphId(raw: any): string {
  const id = String(raw ?? '').trim();
  if (id.startsWith('shared:graph:')) templateGuardError('graph', id);
  return id;
}

export function assertWorkspaceAgentId(raw: any): string {
  const id = String(raw ?? '').trim();
  if (id.startsWith('shared:agent:') || id.startsWith('clone:agent:')) templateGuardError('agent', id);
  return id;
}

export function globalBareId(raw: any, ...prefixes: string[]): string {
  const s = String(raw ?? '').trim();
  for (const p of prefixes) if (s.startsWith(p)) return s.slice(p.length);
  return s;
}

export function firstAvailableAgent(db: any, scope: Scope = 'workspace'): string {
  const sql = scope === 'global'
    ? "SELECT id FROM global_agents WHERE deleted_at IS NULL AND kind='agent' ORDER BY created_at, rowid"
    : "SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid";
  const row = db.prepare(sql).get();
  if (row) return row.id;
  throw new PilineError('agent/none-available', scope === 'global'
    ? '没有可用的共享 Agent：请先新建一个共享 Agent，再新建工作流。'
    : '没有可用的 Agent：请先在 Agent 页新建一个 Agent，或从全局面板把模板复制到工作区，再新建工作流或任务。', 400);
}

export function assertDefaultL1Agent(db: any, id: any): string {
  assertWorkspaceAgentId(id);
  if (!db.prepare("SELECT kind FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(String(id))) {
    throw new PilineError('workspace.defaultL1Agent/invalid', `默认任务负责人必须是本工作区未删除的机器 Agent：${id}`, 400);
  }
  return String(id);
}

export function setDefaultL1AgentDomain(wctx: WorkspaceContext, p: any = {}) {
  const value = String(p.agentId ?? p.defaultL1Agent ?? '').trim();
  if (value) assertDefaultL1Agent(wctx.db, value);
  withImmediateTx(wctx.db, tx => {
    if (!value) deleteSetting(tx, 'workspace_settings', DEFAULT_L1_AGENT_KEY);
    else setSetting(tx, 'workspace_settings', DEFAULT_L1_AGENT_KEY, value);
    insertTaskEvent(tx, { subject: 'workspace', type: 'workspace.defaultL1Agent.save', note: value ? '默认任务负责人已设置' : '默认任务负责人已清除' });
  });
}

export function resolveCreateGraphDefaultL1(tx: any, p: any = {}): string {
  if (p.defaultL1AgentId !== undefined && String(p.defaultL1AgentId ?? '').trim() !== '') {
    return assertDefaultL1Agent(tx, assertWorkspaceAgentId(p.defaultL1AgentId));
  }
  const stored = getSetting(tx, 'workspace_settings', DEFAULT_L1_AGENT_KEY).trim();
  if (stored && tx.prepare("SELECT 1 FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(stored)) return stored;
  return firstAvailableAgent(tx, 'workspace');
}

export const sharedAgentsProjection = (globalDb: any) =>
  listDesignAgents(globalDb, 'global').map(a => ({ ...a, id: `shared:agent:${a.id}`, sourceId: a.id }));

export function createAgentDomain(db: any, scope: Scope, workspaceId: string | null, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const name = String(p.name || '').trim();
  if (!name) throw new PilineError('agent/name', 'Agent name is required.');
  const kind = p.kind === 'human' ? 'human' : 'agent';
  const models = kind === 'human' ? [] : sanitizeModels(p.models ?? (p.model ? [p.model] : []));
  const owned = validateOwnedSkillListSync(p.ownedSkills, `Agent ${name}`, scope === 'workspace');
  const id = randomUUID();
  const skillKeys = new Set<string>([
    ...(Array.isArray(p.skills) ? p.skills : []).map((k: any) => String(k || '').trim()).filter(Boolean),
    ...(scope === 'workspace' ? owned.map((s: any) => s.name) : []),
  ]);
  withImmediateTx(db, tx => {
    insertRow(tx, t.agents, {
      id, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}),
      kind, name, display_name: p.displayName || name, role: p.role || '',
      avatar_color: p.avatarColor || '#64748b', avatar_seed: p.avatarSeed || name, base_prompt: p.basePrompt || '',
      model: models[0] || '', models_json: JSON.stringify(models),
      owned_skills_json: JSON.stringify(scope === 'workspace' ? compactOwnedSkills(owned) : owned),
    });
    if (skillKeys.size) replaceAgentSkills(tx, scope, id, skillKeys);
    if (scope === 'global') syncGlobalSkillPackages(tx);
  });
  return { id, name };
}

export function saveAgentDomain(db: any, scope: Scope, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const rawId = scope === 'global' ? globalBareId(p.agentId, 'shared:agent:') : String(p.agentId || '');
  const a = db.prepare(`SELECT * FROM ${t.agents} WHERE id=?`).get(rawId);
  if (!a) throw new PilineError('agent/not-found', scope === 'global' ? 'Shared agent not found.' : 'Agent not found.', 404);
  if (scope === 'workspace' && String(a.id).startsWith('clone:')) throw new PilineError('agent/shared', 'Shared agents are read-only; copy them into the workspace first.', 409);
  const name = String(p.name || a.name).trim();
  if (!name) throw new PilineError('agent/name', 'Agent name is required.');
  const owned = p.ownedSkills !== undefined ? validateOwnedSkillListSync(p.ownedSkills, `Agent ${name}`, scope === 'workspace') : null;
  const ownedJson = owned ? JSON.stringify(scope === 'workspace' ? compactOwnedSkills(owned) : owned) : null;
  const models = a.kind === 'human' ? []
    : (Array.isArray(p.models) ? sanitizeModels(p.models) : (p.model !== undefined ? sanitizeModels([p.model]) : agentModels(a)));
  withImmediateTx(db, tx => {
    tx.prepare(`UPDATE ${t.agents} SET name=?,display_name=?,role=?,model=?,models_json=?,avatar_color=?,avatar_seed=?,base_prompt=?,owned_skills_json=COALESCE(?,owned_skills_json),updated_at=? WHERE id=?`)
      .run(name, p.displayName || name, p.role ?? a.role, models[0] || '', JSON.stringify(models), p.avatarColor || a.avatar_color, p.avatarSeed || a.avatar_seed, p.basePrompt ?? a.base_prompt, ownedJson, Date.now(), a.id);
    if (Array.isArray(p.skills) || (scope === 'workspace' && owned)) {
      const base = Array.isArray(p.skills) ? p.skills : tx.prepare(`SELECT skill_key FROM ${t.agentSkills} WHERE agent_id=?`).all(a.id).map((r: any) => r.skill_key);
      const merged = new Set<string>(base.map((k: any) => String(k || '').trim()).filter(Boolean));
      if (scope === 'workspace') for (const on of ownedSkillNames(ownedJson ?? a.owned_skills_json)) merged.add(on);
      replaceAgentSkills(tx, scope, a.id, merged);
    }
    if (scope === 'global') syncGlobalSkillPackages(tx);
  });
  return { id: a.id, previousName: a.name, name };
}

export function setAvatarDomain(db: any, scope: Scope, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const a = db.prepare(`SELECT * FROM ${t.agents} WHERE id=?`).get(p.agentId);
  if (!a) throw new PilineError('agent/not-found', scope === 'global' ? 'Shared agent not found.' : 'Agent not found.', 404);
  const seed = String(p.seed || '').trim();
  if (!seed) throw new PilineError('agent/seed', 'Seed is required.');
  db.prepare(`UPDATE ${t.agents} SET avatar_seed=?, updated_at=? WHERE id=?`).run(seed, Date.now(), a.id);
  return { id: a.id };
}

export function deleteAgentDomain(db: any, scope: Scope, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const rawId = scope === 'global' ? globalBareId(p.agentId, 'shared:agent:') : String(p.agentId || '');
  const a = db.prepare(`SELECT * FROM ${t.agents} WHERE id=? AND deleted_at IS NULL`).get(rawId);
  if (!a) throw new PilineError('agent/not-found', scope === 'global' ? 'Shared agent not found.' : 'Agent not found.', 404);
  if (scope === 'workspace' && /^(clone|shared):/.test(String(a.id))) throw new PilineError('agent/shared', 'Shared agents are read-only; copy them into the workspace first.', 409);
  if (!p.confirm) return { confirmationNeeded: true, message: scope === 'global' ? `将软删共享 Agent ${a.name}；请向用户确认后带 confirm:true 重试。` : `将软删 Agent ${a.name}；请确认后带 confirm:true 重试。` };
  const refs = countAgentReferences(db, scope, a.id);
  if (refs) throw new PilineError('agent/in-use', scope === 'global' ? `被 ${refs} 处引用（共享图版本默认 L1/节点指派），禁止删除。` : `被 ${refs} 处引用（版本默认 L1/Task/节点指派/任务实例），禁止删除。`, 409);
  db.prepare(`UPDATE ${t.agents} SET deleted_at=? WHERE id=?`).run(Date.now(), a.id);
  return { deleted: a.id, name: a.name };
}
