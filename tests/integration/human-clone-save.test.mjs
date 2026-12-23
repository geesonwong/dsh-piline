/* 2026-12-13 真机事故：工作区真人沿用旧克隆 id（clone:agent:Geeson），
   给会话配模型后保存整张图，被 assertWorkspaceAgentId 误判成「全局 Agent 模板」而拒绝
   （toast：全局 Agent 是模板…收到：clone:agent:Geeson）。
   真人不是模板，必须放行；机器 Agent 的模板校验保持不变。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-human-clone-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('v24 回归：真人会话配模型后保存整张图，真人沿用 clone:agent: 前缀 id 也必须放行', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const lead = svc.state('main-1').agents.find(a => a.name === TEST_LEAD);
    const dev = svc.state('main-1').agents.find(a => a.name === TEST_DEV);
    /* 把夹具种下的工作区真人改成 v19 形态：id 带 clone:agent: 前缀（slug 仍为 human）。
       真实库就是这样：v19 迁移把保留下来的真人沿用了旧克隆 id。 */
    const human = svc.db.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL").get();
    assert.ok(human, 'workspace seed has one human');
    svc.db.prepare("UPDATE agents SET id='clone:agent:Geeson' WHERE id=?").run(human.id);
    const g = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '真人克隆保存' } }).graphs.find(x => x.name === '真人克隆保存');
    let caught = null;
    try {
      svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
        versionId: g.versionId, name: g.name, defaultL1AgentId: lead.id,
        nodes: [
          { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
          { key: 'n1', name: '施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: dev.id, sessionKey: 's_dev', prompt: '做', x: 200, y: 0 },
          { key: 'n2', name: '人工确认', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: 'clone:agent:Geeson', sessionKey: 'human', prompt: '看', x: 400, y: 0 },
          { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 600, y: 0 },
        ],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
        sessions: [
          { key: 'l1', name: 'L1 ' + TEST_LEAD, kind: 'l1_owner', model: '' },
          { key: 's_dev', name: 'L2 ' + TEST_DEV, kind: 'agent', agentId: dev.id, model: 'zai/glm-5.4' },
          { key: 'human', name: 'human', kind: 'human', agentId: 'clone:agent:Geeson', model: '' },
        ],
      } });
    } catch (e) { caught = e; }
    assert.equal(caught, null, `human node with clone:agent: id must save, got: ${caught?.message}`);
    const na = svc.db.prepare("SELECT agent_id, assignee_kind, session_key FROM node_assignments WHERE graph_version_id=? AND node_key='n2'").get(g.versionId);
    assert.equal(na.agent_id, 'clone:agent:Geeson', 'human assignment keeps the legacy clone id');
    assert.equal(na.assignee_kind, 'human');
    const sess = svc.db.prepare("SELECT key, model FROM graph_sessions WHERE graph_version_id=? AND key='s_dev'").get(g.versionId);
    assert.equal(sess.model, 'zai/glm-5.4', 'session default model persisted');
    /* 机器 Agent 的模板校验不能被这次放行顺带削弱。 */
    let blocked = null;
    try {
      svc.action({ sessionId: 'main-1', type: 'graph.save', payload: { versionId: g.versionId, name: g.name, defaultL1AgentId: lead.id,
        nodes: [{ key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
          { key: 'n1', name: '施工', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'shared:agent:nope', prompt: '做', x: 200, y: 0 },
          { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 600, y: 0 }],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }] } });
    } catch (e) { blocked = e; }
    assert.ok(blocked, 'a shared:agent: machine assignee is still rejected as a template');
  } finally { close(svc, root); }
});

test('v24 跟进：工作区真人沿用 clone:agent: 旧 id 时 agent.save 必须放行；机器 Agent 的 clone: / shared: 仍只读', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const human = svc.db.prepare("SELECT id FROM agents WHERE kind='human' AND deleted_at IS NULL").get();
    assert.ok(human, 'workspace seed has one human');
    svc.db.prepare("UPDATE agents SET id='clone:agent:Geeson' WHERE id=?").run(human.id);
    svc.action({ sessionId: 'main-1', type: 'agent.save', payload: { agentId: 'clone:agent:Geeson', displayName: 'Geeson 改', avatarSeed: 'seed0001', avatarColor: '#112233' } });
    const row = svc.db.prepare("SELECT display_name, avatar_seed FROM agents WHERE id='clone:agent:Geeson'").get();
    assert.equal(row.display_name, 'Geeson 改', '真人改名落库');
    assert.equal(row.avatar_seed, 'seed0001', '真人头像种子落库');
    /* 机器 Agent 复制残留（clone:agent: 且 kind=agent）仍然只读。 */
    const dev = svc.state('main-1').agents.find(a => a.name === TEST_DEV);
    assert.ok(dev, 'workspace seed has dev agent');
    svc.db.prepare("UPDATE agents SET id='clone:agent:Machine' WHERE id=?").run(dev.id);
    let blocked = null;
    try { svc.action({ sessionId: 'main-1', type: 'agent.save', payload: { agentId: 'clone:agent:Machine', displayName: 'x' } }); } catch (e) { blocked = e; }
    assert.ok(blocked, 'clone: 的机器 Agent 仍被拒');
    assert.equal(blocked.code, 'agent/shared');
  } finally { close(svc, root); }
});
