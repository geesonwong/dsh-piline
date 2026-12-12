// System prompt section (`piline/project-context`) injecting Project -> Agent -> Node Prompt.
import { resolve } from 'node:path';
import { PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_NODE_TITLE, PROMPT_LAYER_PROJECT_TITLE } from './domain/task-engine.js';
import { agentBasePrompt, projectPromptOfDb } from './domain/skills-config.js';

export const PROJECT_CONTEXT_SECTION_NAME = 'piline/project-context', PROJECT_CONTEXT_SECTION_ORDER = 4000;
const warned = new Set<string>(), warnOnce = (msg: string) => { if (!warned.has(msg)) { warned.add(msg); console.warn(msg); } };

export function registerProjectPromptSection(ctx: any, service: any) {
  const fail = (state: string, err: any, warn: string) => { service?.recordPromptSection?.(state, err); warnOnce(warn); return null; };
  let sp: any;
  try { sp = ctx?.systemPrompt; } catch (e: any) { return fail('unavailable', `ctx.systemPrompt 读取失败：${e?.message || e}`, '[piline] systemPrompt service unreadable; piline/project-context section not registered'); }
  if (!sp?.section) return fail('unavailable', '宿主没有可用的 ctx.systemPrompt 服务（或签名不符）', '[piline] systemPrompt service unavailable; piline/project-context section not registered');
  try {
    const dispose = sp.section({ name: PROJECT_CONTEXT_SECTION_NAME, order: PROJECT_CONTEXT_SECTION_ORDER, interpolate: false, text: (ac: any) => projectContextSectionText(service, ac) });
    service?.recordPromptSection?.('registered');
    return typeof dispose === 'function' ? dispose : null;
  } catch (e: any) { return fail('failed', e?.message || e, `[piline] piline/project-context section registration failed: ${e?.message || e}`); }
}

export function projectContextSectionText(service: any, assemblyContext: any): string {
  try {
    const session = assemblyContext?.session, cwd = session?.header?.cwd;
    if (typeof cwd !== 'string' || !cwd.trim()) return '';
    const abs = resolve(cwd), hit = [...service.stores.values()].find((s: any) => { const r = resolve(String(s?.workspace?.path ?? '')); return r && (abs === r || abs.startsWith(r + '/')); });
    if (!hit) return '';
    const parts: string[] = [], pp = projectPromptOfDb(hit.db), sid = String(session.id ?? '');
    if (pp.trim()) parts.push(`${PROMPT_LAYER_PROJECT_TITLE}\n${pp}`);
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
