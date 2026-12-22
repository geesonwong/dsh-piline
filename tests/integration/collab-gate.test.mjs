/* 人机协作（collab）节点的运行语义（Geeson 2026-12-10 订：人说可以就行，也可以在
   界面点）。三条不被允许含糊的事：
   ① Agent 把活干完 ≠ 节点结束——完成后节点停在人工闸门（blocked/human）；
   ② 只有人能给裁决：applyHumanGate 放行才推进，Agent 再调 complete 也推不动；
   ③ 两条通道等价：界面点选与「人在对话里说了」都落到同一个 applyHumanGate。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-collab-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  let n = 0;
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => ({ childId: `child-${++n}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

/* start → c1（collab，人机共创）→ end */
function collabGraph(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: '人机共创图' } });
  const graph = created.graphs.find(g => g.name === '人机共创图');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'c1', name: '需求共创', nodeRole: 'normal', kind: 'collab', assigneeKind: 'agent', agentId: 'test_dev', prompt: '与人一起把需求问清楚' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'c1' }, { fromKey: 'c1', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

async function startOnCollab(svc) {
  const graph = collabGraph(svc);
  const run = await svc.runTask({ graphId: graph.id, title: '人机共创', description: '和人一起定需求' }, { id: 'main-1' });
  passStartNode(svc, run.l1SessionId, run.taskId);
  const node = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='c1'").get(run.taskId);
  /* collab 节点的指派对象是机器 Agent（DB CHECK 如此），所以要绑定一个 L2 来领活。 */
  svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'dev1', parentSessionId: run.l1SessionId, nodeId: node.id, agentId: 'test_dev' });
  return { run, l1: run.l1SessionId, dev: 'dev1', node };
}

test('collab: agent finishing the work parks the node on the human gate and asks the human, not the L1', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, dev, node } = await startOnCollab(svc);
    svc.claimNode(dev, { nodeId: node.id });
    const out = svc.completeNode(dev, { nodeId: node.id, evidence: '需求文档已与人对齐：docs/product/x.md' });

    assert.equal(out.pendingHuman, true, 'collab completion must not pass through');
    const row = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(node.id);
    assert.equal(row.status, 'blocked', 'node waits, it does not complete');
    assert.equal(row.blocked_reason, 'human');
    assert.equal(row.is_ready, 0);

    const runRow = svc.db.prepare('SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1').get(node.id);
    assert.equal(runRow.status, 'completed', 'the attempt itself is recorded as delivered');
    assert.equal(JSON.parse(runRow.result_json).pendingHuman, true, 'evidence kept with a pending-human marker');

    /* v0.4.0 消息机制：人机环节交付后不叫醒 L1 去跑闸门——需要人介入的事项只进待决策卡片。 */
    /* L1 名下只应有它自己环节的派工（开始节点的 node.ready），不得有「去跑闸门」这类调度消息。 */
    const toL1 = svc.db.prepare("SELECT type FROM dispatches WHERE task_id=? AND target_role='L1'").all(run.taskId).map(r => r.type);
    assert.deepEqual([...new Set(toL1)], ['node.ready'], 'the L1 only ever receives its own node work');
    assert.equal(toL1.includes('node.human-gate'), false, 'the L1 is not woken to run a human gate');
    const notice = svc.db.prepare("SELECT * FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate' ORDER BY created_at DESC LIMIT 1").get(run.taskId);
    assert.ok(notice && notice.title.includes('等你确认'), 'the human is told through a notice (surfaced as a decision card)');
  } finally { close(svc, root); }
});

test('collab: the human verdict from a UI click or a spoken "可以" both advance the node', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, l1, dev, node } = await startOnCollab(svc);
    svc.claimNode(dev, { nodeId: node.id });
    svc.completeNode(dev, { nodeId: node.id, evidence: '约定：先做列表页' });

    /* 界面点选与「人说可以」走同一个 applyHumanGate。 */
    svc.applyHumanGate({ taskId: run.taskId, nodeId: node.id, verdict: 'approve', note: '人已确认：可以', sessionId: l1 });

    const done = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(node.id);
    assert.equal(done.status, 'completed', 'human approval closes the collab node');
    assert.equal(done.blocked_reason, null);
    const endNode = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='end'").get(run.taskId);
    assert.equal(endNode.is_ready, 1, 'the graph advances only after the human verdict');
    const ev = svc.db.prepare("SELECT * FROM task_events WHERE task_id=? AND type='node.complete' AND node_id=?").get(run.taskId, node.id);
    assert.equal(ev.actor_kind, 'human', 'the verdict is attributed to the human, not the agent');
  } finally { close(svc, root); }
});

test('collab: an agent cannot push the node through on its own', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { dev, node } = await startOnCollab(svc);
    svc.claimNode(dev, { nodeId: node.id });
    svc.completeNode(dev, { nodeId: node.id, evidence: '第一版' });

    /* 停在闸门后，租约已释放、is_ready=0：Agent 连活都领不回来，
       更不可能绕过人把节点推过去。 */
    assert.throws(() => svc.claimNode(dev, { nodeId: node.id }), /not ready|ready/i,
      'a parked collab node cannot be claimed again');
    const row = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(node.id);
    assert.equal(row.status, 'blocked');
    assert.equal(row.blocked_reason, 'human');
    assert.equal(row.is_ready, 0);
    assert.equal(svc.db.prepare('SELECT count(*) c FROM node_leases WHERE node_id=?').get(node.id).c, 0, 'lease released while waiting');
  } finally { close(svc, root); }
});

test('collab: the final card offers no rework — a rework verdict is refused and points to approve / feedback', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const { run, dev, node } = await startOnCollab(svc);
    svc.claimNode(dev, { nodeId: node.id });
    svc.completeNode(dev, { nodeId: node.id, evidence: '需求初稿' });

    /* 2026-12-21 起人机节点的最终卡只有「完成 / 补充意见继续修改」：rework 与 abort 一律被拒，并指明可用项（见 collab-feedback.test.mjs）。 */
    assert.throws(() => svc.applyHumanGate({ taskId: run.taskId, nodeId: node.id, verdict: 'rework', note: '再谈谈' }),
      /approve.*feedback/, 'rework is refused on a collab node');
    assert.throws(() => svc.applyHumanGate({ taskId: run.taskId, nodeId: node.id, verdict: 'abort' }),
      /approve.*feedback/, 'abort is refused on a collab node');
  } finally { close(svc, root); }
});