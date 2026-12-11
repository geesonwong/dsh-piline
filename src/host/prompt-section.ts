// System prompt section channel (`piline/project-context`) injecting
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
  try { sp = ctx?.systemPrompt; } catch (error: any) {
    service?.recordPromptSection?.('unavailable', `ctx.systemPrompt 读取失败：${error?.message || error}`);
    warnOnce('[piline] systemPrompt service unreadable; piline/project-context section not registered');
    return null;
  }
  if (!sp || typeof sp.section !== 'function') {
    service?.recordPromptSection?.('unavailable', '宿主没有可用的 ctx.systemPrompt 服务（或签名不符）');
    warnOnce('[piline] systemPrompt service unavailable; piline/project-context section not registered');
    return null;
  }
  try {
    const dispose = sp.section({
      name: PROJECT_CONTEXT_SECTION_NAME,
      order: PROJECT_CONTEXT_SECTION_ORDER,
      interpolate: false,
      text: (assemblyContext: any) => projectContextSectionText(service, assemblyContext),
    });
    service?.recordPromptSection?.('registered');
    return typeof dispose === 'function' ? dispose : null;
  } catch (error: any) {
    service?.recordPromptSection?.('failed', error?.message || error);
    warnOnce(`[piline] piline/project-context section registration failed: ${error?.message || error}`);
    return null;
  }
}

export function projectContextSectionText(service: any, assemblyContext: any): string {
  try {
    const session = assemblyContext?.session;
    const cwd = session?.header?.cwd;
    if (typeof cwd !== 'string' || cwd.trim() === '') return '';
    const abs = resolve(String(cwd));
    let hit: any = null;
    for (const store of service.stores.values()) {
      const root = resolve(String(store?.workspace?.path ?? ''));
      if (root && (abs === root || abs.startsWith(root + '/'))) { hit = store; break; }
    }
    if (!hit) return '';
    const parts: string[] = [];
    const projectPrompt = projectPromptOfDb(hit.db);
    if (projectPrompt.trim() !== '') parts.push(`${PROMPT_LAYER_PROJECT_TITLE}\n${projectPrompt}`);
    const sessionId = String(session.id ?? '');
    if (sessionId) {
      const binding = hit.db.prepare('SELECT node_id,agent_id FROM agent_sessions WHERE session_id=?').get(sessionId);
      if (binding) {
        const agentRow = binding.agent_id ? hit.db.prepare('SELECT * FROM agents WHERE id=?').get(binding.agent_id) : null;
        const agentPrompt = agentBasePrompt(agentRow);
        if (agentPrompt !== '') parts.push(`${PROMPT_LAYER_AGENT_TITLE}\n${agentPrompt}`);
        const nodeRow = binding.node_id ? hit.db.prepare('SELECT prompt FROM nodes WHERE id=?').get(binding.node_id) : null;
        const nodePrompt = typeof nodeRow?.prompt === 'string' ? nodeRow.prompt : '';
        if (nodePrompt.trim() !== '') parts.push(`${PROMPT_LAYER_NODE_TITLE}\n${nodePrompt}`);
      }
    }
    return parts.join('\n\n');
  } catch (error: any) {
    warnOnce(`[piline] piline/project-context section text failed: ${error?.message || error}`);
    service?.recordPromptSectionTextError?.(error?.message || error);
    return '';
  }
}
