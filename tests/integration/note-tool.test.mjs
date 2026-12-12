/* piline_note（Task Note 的 Agent 入口）：注册形态 + 与 Host 校验的复用关系。
   2026-12-08 Geeson：Task Note 必须做成 Tool 给 Agent 用；不记录作者/时间。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
const toolsSrc = readFileSync(join(here, 'src/host/transport/tools.ts'), 'utf8');
const taskEngineSrc = readFileSync(join(here, 'src/host/domain/task-engine.ts'), 'utf8');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-note-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}

test('piline_note is registered for L1/L2 with get/set/delete', () => {
  assert.ok(toolsSrc.includes("'piline_note'"), 'piline_note tool missing');
  const at = toolsSrc.indexOf("'piline_note'");
  const block = toolsSrc.slice(at, at + 900);
  assert.ok(/action: str\('get \| set \| delete/.test(block), 'action enum documented');
  assert.ok(block.includes("'L1', 'L2'"), 'available to L1 and L2');
  assert.ok(block.includes('service.agentNote(s, a)'), 'must route through service.agentNote');
});

test('agentNote reuses the Host note validation instead of its own copy', () => {
  const at = taskEngineSrc.indexOf('export function agentNoteDomain(');
  assert.ok(at > 0, 'agentNoteDomain missing');
  const body = taskEngineSrc.slice(at, at + 1200);
  assert.ok(body.includes('taskNoteGetDomain('), 'get must reuse taskNoteGetDomain');
  assert.ok(body.includes('taskNoteSetDomain('), 'set/delete must reuse taskNoteSetDomain (same key/value/size rules)');
  assert.ok(/delete/.test(body) && /patch\[k\] = null/.test(body), 'delete maps keys to null patch');
});

test('agentNote rejects a session that is not bound to a task', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    let code = '';
    try { svc.agentNote('unbound-session', { action: 'get' }); } catch (e) { code = e.code || e.message; }
    /* 未绑定的会话在这里会先撞 workspace/session（会话不在本工作区），
       绑定但无 Task 的会话才会撞 actor/*；两者都必须是明确错误而非静默成功。 */
    assert.ok(/actor|task|bound|session/i.test(String(code)), `expected an actor/task/session error, got: ${code}`);
  } finally {
    try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
});
