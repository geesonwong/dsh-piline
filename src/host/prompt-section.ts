// System prompt section (`piline/project-context`) injecting
// Project Prompt -> Agent Prompt -> Node Prompt into matching sessions.

import { resolve } from 'node:path';
import { PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_NODE_TITLE, PROMPT_LAYER_PROJECT_TITLE } from './domain/task-engine.js';
import { agentBasePrompt, projectPromptOfDb } from './domain/skills-config.js';

export const PROJECT_CONTEXT_SECTION_NAME = 'piline/project-context';
export const PROJECT_CONTEXT_SECTION_ORDER = 4000;

const warned = new Set<string>();
const warnOnce = (msg: string) => { if (!warned.has(msg)) { warned.add(msg); console.warn(msg); } };

export function registerProjectPromptSection(ctx: any, service: any) {
  let sp: any;
  try { sp = ctx?.systemPrompt; } catch (e: any) {
    service?.recordPromptSection?.('unavailable', `ctx.systemPrompt 读取失败：${e?.message || e}`);
    warnOnce('[piline] systemPrompt service unreadable; piline/project-context section not registered');
    return null;
  }
  if (!sp?.section) {
    service?.recordPromptSection?.('unavailable', '宿主没有可用的 ctx.systemPrompt 服务（或签名不符）');
    warnOnce('[piline] systemPrompt service unavailable; piline/project-context section not registered');
    return null;
  }
  try {
    const dispose = sp.section({
      name: PROJECT_CONTEXT_SECTION_NAME,
      order: PROJECT_CONTEXT_SECTION_ORDER,
      interpolate: false,
      text: (ac: any) => projectContextSectionText(service, ac),
    });
    service?.recordPromptSection?.('registered');
    return typeof dispose === 'function' ? dispose : null;
  } catch (e: any) {
    service?.recordPromptSection?.('failed', e?.message || e);
    warnOnce(`[piline] piline/project-context section registration failed: ${e?.message || e}`);
    return null;
  }
}

export function projectContextSectionText(service: any, assemblyContext: any): string {
  try {
    const session = assemblyContext?.session;
    const cwd = session?.header?.cwd;
    if (typeof cwd !== 'string' || !cwd.trim()) return '';
    const abs = resolve(cwd);
    let hit: any = null;
    for (const store of service.stores.values()) {
      const root = resolve(String(store?.workspace?.path ?? ''));
      if (root && (abs === root || abs.startsWith(root + '/'))) { hit = store; break; }
    }
    if (!hit) return '';
    const parts: string[] = [];
    const pp = projectPromptOfDb(hit.db);
    if (pp.trim()) parts.push(`${PROMPT_LAYER_PROJECT_TITLE}\n${pp}`);
    const sid = String(session.id ?? '');
    const binding = sid ? hit.db.prepare('SELECT node_id,agent_id FROM agent_sessions WHERE session_id=?').get(sid) : null;
    if (binding) {
      const ap = binding.agent_id ? agentBasePrompt(hit.db.prepare('SELECT * FROM agents WHERE id=?').get(binding.agent_id)) : '';
      if (ap) parts.push(`${PROMPT_LAYER_AGENT_TITLE}\n${ap}`);
      const np = binding.node_id ? String(hit.db.prepare('SELECT prompt FROM nodes WHERE id=?').get(binding.node_id)?.prompt || '') : '';
      if (np.trim()) parts.push(`${PROMPT_LAYER_NODE_TITLE}\n${np}`);
    }
    return parts.join('\n\n');
  } catch (e: any) {
    warnOnce(`[piline] piline/project-context section text failed: ${e?.message || e}`);
    service?.recordPromptSectionTextError?.(e?.message || e);
    return '';
  }
}
