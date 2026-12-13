/* 局部保存（graph.save 缺省即保留）：只传 nodes 时边必须原样留，只传 edges 时
   节点、提示词、Skills 与指派必须原样留。此前缺省数组被当成「清空」，一次只传
   nodes 的保存会把整张图的边删光（校验器随即报「所有节点不可达」）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-partial-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function nodes(prompt = '第一版') {
  return [
    { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
    { key: 's1', name: '步骤一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt, x: 200, y: 0, skills: ['piline-lifecycle'] },
    { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 400, y: 0 },
  ];
}
const edges = () => [
  { fromKey: 'start', toKey: 's1' }, { fromKey: 's1', toKey: 'end' },
];

test('workspace graph: saving nodes only keeps existing edges', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const created = svc.action({ type: 'graph.create', payload: { name: '局部保存图' } });
    const graph = created.graphs.find(g => g.name === '局部保存图');
    svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: nodes(), edges: edges() } });

    /* 只传 nodes：边必须还在，且提示词已更新、指派未丢。 */
    const out = svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: nodes('第二版') } });
    const saved = out.graphs.find(g => g.id === graph.id);
    assert.deepEqual(saved.edges.map(e => `${e.fromKey}>${e.toKey}`).sort(), ['s1>end', 'start>s1'], 'edges survive a nodes-only save');
    assert.equal(saved.nodes.find(n => n.key === 's1').prompt, '第二版', 'prompt update still applies');
    const assignee = svc.db.prepare('SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?').get(graph.versionId, 's1');
    assert.equal(assignee.assignee_kind, 'l1_owner', 'assignment survives the re-insert');
    const skills = svc.db.prepare('SELECT skills_json FROM graph_nodes WHERE graph_version_id=? AND key=?').get(graph.versionId, 's1');
    assert.equal(skills.skills_json, '["piline-lifecycle"]', 'node skills survive the re-insert');

    /* 只传 edges：节点与提示词必须原样留。 */
    const out2 = svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, edges: edges() } });
    const saved2 = out2.graphs.find(g => g.id === graph.id);
    assert.deepEqual(saved2.nodes.map(n => n.key), ['start', 's1', 'end'], 'nodes survive an edges-only save');
    assert.equal(saved2.nodes.find(n => n.key === 's1').prompt, '第二版');
    assert.equal(saved2.edges.length, 2);
  } finally { close(svc, root); }
});

test('global graph: saving nodes only keeps existing edges', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const created = svc.globalAction({ type: 'graph.create', payload: { name: '全局局部保存图' } });
    const graph = created.graphs.find(g => g.name === '全局局部保存图');
    svc.globalAction({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: nodes(), edges: edges() } });

    const out = svc.globalAction({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: nodes('全局第二版') } });
    const saved = out.graphs.find(g => g.id === graph.id);
    assert.deepEqual(saved.edges.map(e => `${e.fromKey}>${e.toKey}`).sort(), ['s1>end', 'start>s1'], 'global edges survive a nodes-only save');
    assert.equal(saved.nodes.find(n => n.key === 's1').prompt, '全局第二版');
    const skills = svc.global.prepare('SELECT skills_json FROM global_graph_nodes WHERE graph_version_id=? AND key=?').get(graph.versionId, 's1');
    assert.equal(skills.skills_json, '["piline-lifecycle"]');
  } finally { close(svc, root); }
});
/* 2026-12-10 重画全局发布线时发现：工具层（piline_workflow_update）的节点字段叫 assigneeAgentId，
   全局 graph.save 却只认 agentId，一改指派就报「Node x needs an agent」。工作区路径早已做了映射，全局路径补齐。 */
test('global graph: assigneeAgentId from the tool layer is honoured on save', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const created = svc.globalAction({ type: 'graph.create', payload: { name: '全局指派映射图' } });
    const graph = created.graphs.find(g => g.name === '全局指派映射图');
    const ops = svc.globalAction({ type: 'agent.create', payload: { name: 'tom_x', displayName: 'Tom（Ops）', kind: 'agent', role: '运维·Ops' } });
    const opsId = ops.agents.find(a => a.name === 'tom_x').id;

    const toolShaped = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'r1', name: 'R1', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '建环境', x: 200, y: 0 },
      { key: 'g1', name: 'G1', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentName: 'Boss', prompt: '确认', x: 400, y: 0 },
      { key: 'r2', name: 'R2', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', assigneeAgentId: opsId, prompt: '上线', x: 600, y: 0 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 800, y: 0 },
    ];
    const out = svc.globalAction({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: toolShaped,
      edges: [{ fromKey: 'start', toKey: 'r1' }, { fromKey: 'r1', toKey: 'g1' }, { fromKey: 'g1', toKey: 'r2' }, { fromKey: 'r2', toKey: 'end' }] } });
    const saved = out.graphs.find(g => g.id === graph.id);
    /* v20：全局 human 指派 agent_id 必为 NULL，名字进快照。 */
    assert.equal(saved.nodes.find(n => n.key === 'g1').agentId, null, 'global human assignment stores agent_id NULL');
    const g1row = svc.global.prepare("SELECT agent_id, agent_snapshot_json FROM global_node_assignments WHERE node_key='g1'").get();
    assert.equal(g1row.agent_id, null, 'global_node_assignments human row agent_id NULL');
    assert.deepEqual(JSON.parse(g1row.agent_snapshot_json), { name: 'Boss' }, 'snapshot keeps the human name for workspace mapping');
    assert.equal(saved.nodes.find(n => n.key === 'r2').agentId, opsId, 'agent node keeps its assignee');

    /* 错配仍要被拒：人工节点不能指派给机器 Agent（v20 仍拒绝，只是不再落 agent_id）。 */
    const bad = toolShaped.map(n => n.key === 'g1' ? { ...n, assigneeAgentId: opsId } : n);
    assert.throws(() => svc.globalAction({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: bad } }), /needs a matching human assignee/);
  } finally { close(svc, root); }
});
