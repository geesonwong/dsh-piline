/* 系统提示词分区通道（阶段 2）：向宿主 ctx.systemPrompt 注册全局分区
   piline/project-context，把「项目提示词 → Agent 提示词 → 环节提示词」注入
   每个会话的系统提示词，不依赖 L0/L1 的派工单是否被原文转交。

   事实来源（均已实测查证，非推断）：
   - PromptSection 契约来自 node_modules/@deepseek-ai/dsh-system-prompt/src/index.ts
     （随 DSH app.asar 分发）：section({ name, order, text })，text 可为
     (context: AssembleContext) => string，context.session 是 dsh-session 的 Session，
     session.header 含可选 cwd/parentSession/origin；返回 disposer。
   - 宿主内置分区 order（SECTION_ORDERS 实测）：-1000…3100 与 5000…10200。
     本分区取 4000，落在 MCP_SERVERS(3100) 与 TOOLS_SDK(5000) 之间的空带，
     不与任何内置分区冲突。
   - 插件 ctx 是严格代理：未在 inject 声明的属性连读都抛错（见
     tests/strict-ctx-sim.test.mjs）。宿主没有 systemPrompt 服务时不得炸掉插件
     加载，故读取用 try/catch 防御，缺服务即返回 null（不注册）。
   - interpolate:false：项目/Agent 提示词是用户原文，可能含 {{…}}，禁变量插值。 */

import { resolve } from 'node:path';
import { PROMPT_LAYER_NODE_TITLE, PROMPT_LAYER_PROJECT_TITLE, PROMPT_LAYER_AGENT_TITLE } from './tasks.js';
import { agentBasePrompt, projectPromptOfDb } from './service.js';

export const PROJECT_CONTEXT_SECTION_NAME = 'piline/project-context';
export const PROJECT_CONTEXT_SECTION_ORDER = 4000;

/* R1：分区绝不能静默失败。同一错误信息只 console.warn 一次（warnOnce，同
   tools.ts 思路），全部异常计数进 piline.diagnostics 的 promptSection 字段。 */
const warned = new Set();
const warnOnce = (message: string) => { if (!warned.has(message)) { warned.add(message); console.warn(message); } };

/* 注册全局分区；宿主无 systemPrompt 服务（或签名不符）时降级为 unavailable，
   注册抛错降级为 failed——两种都记诊断，不炸插件加载。 */
export function registerProjectPromptSection(ctx: any, service: any) {
  let sp: any;
  try { sp = ctx?.systemPrompt; } catch (error) {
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
  } catch (error) {
    service?.recordPromptSection?.('failed', error?.message || error);
    warnOnce(`[piline] piline/project-context section registration failed: ${error?.message || error}`);
    return null;
  }
}

/* 分区文本（阶段 2 需求 B）：
   1. 会话 cwd 落在某个已打开 PiLine 工作区（store.workspace.path）根或其下 →
      否则返回空串，绝不影响用户其他项目。
   2. 第 1 层 = 该项目提示词（空则省略）。
   3. 在所有已打开工作区里按 session_id 查 agent_sessions 绑定（禁用 roleOf 等
      会切换 currentSessionId 的方法——分区对所有工作区的会话都会被调用）：
      查到 → 追加第 2 层（绑定 Agent 提示词）与第 3 层（绑定节点 prompt，
      未绑节点/空 prompt 省略）；未绑定 → 只带第 1 层。
   标题与派工单通道同一套（tasks.ts 常量），任何异常降级为空串。 */
export function projectContextSectionText(service: any, assemblyContext: any): string {
  try {
    const session = assemblyContext?.session;
    const cwd = session?.header?.cwd;
    if (typeof cwd !== 'string' || cwd.trim() === '') return '';
    const abs = resolve(String(cwd));
    let hit: any = null;
    for (const store of service.stores.values()) {
      const root = resolve(String(store?.workspace?.path ?? ''));
      if (!root) continue;
      if (abs === root || abs.startsWith(root + '/')) { hit = store; break; }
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
        if (nodePrompt.trim() !== '') {
          parts.push(`${PROMPT_LAYER_NODE_TITLE}\n${nodePrompt}`);
        }
      }
    }
    return parts.join('\n\n');
  } catch (error) {
    /* R1：不抛出、返回空串，但必须留下痕迹——限频告警 + 诊断计数。 */
    const message = `[piline] piline/project-context section text failed: ${error?.message || error}`;
    warnOnce(message);
    service?.recordPromptSectionTextError?.(error?.message || error);
    return '';
  }
}
