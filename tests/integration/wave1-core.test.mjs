// Wave 1 core infrastructure & regression tests:
//   1. BoundedMap capacity eviction & TTL expiry
//   2. canonicalPath & StoreManager symlink deduplication + immutable WorkspaceContext
//   3. acquireLock atomic linkSync creation (no 0-byte window) & dead-lock reclaim
//   4. adoptLegacyDatabase VACUUM INTO folds uncheckpointed WAL frames losslessly
//   5. Multi-workspace sweepExpiredAsks targets each ask's owning workspace DB
//   6. End-to-end Rework rounds 2 & 3 enqueue distinct causal dispatches (never swallowed)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BoundedMap, ChangeBus } from '../../lib/host/core/change-bus.js';
import { canonicalPath, adoptLegacyDatabase } from '../../lib/host/core/paths.js';
import { acquireLock } from '../../lib/host/core/lock.js';
import { StoreManager } from '../../lib/host/core/store-manager.js';
import { ensureDatabase } from '../../lib/host/core/migrator.js';
import { sweepExpiredAsks } from '../../lib/host/dispatch.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { createLegacyWorkspaceDb } from '../fixtures/legacy-db.mjs';

const here = new URL('../..', import.meta.url).pathname;
const workspaceSchema = join(here, 'db/workspace/schema.sql');
const workspaceSeed = join(here, 'db/workspace/seed.sql');
const globalSchema = join(here, 'db/global/schema.sql');
const globalSeed = join(here, 'db/global/seed.sql');

function tmp(prefix = 'piline-w1-') {
  return mkdtempSync(join(tmpdir(), prefix));
}

test('BoundedMap evicts oldest entries at maxEntries and expires by TTL', async () => {
  const m = new BoundedMap(3);
  m.set('a', 1).set('b', 2).set('c', 3).set('d', 4);
  assert.equal(m.size, 3);
  assert.equal(m.get('a'), undefined, 'oldest entry evicted');
  assert.deepEqual([...m.keys()], ['b', 'c', 'd']);

  const ttl = new BoundedMap(10, 20);
  ttl.set('k', 'v');
  assert.equal(ttl.get('k'), 'v');
  await new Promise(r => setTimeout(r, 35));
  assert.equal(ttl.get('k'), undefined, 'expired entry removed');
  assert.equal(ttl.size, 0);
});

test('ChangeBus bumps revision, notifies listeners, and fires onClose cleanly', () => {
  const bus = new ChangeBus();
  const seen = [];
  let closed = 0;
  const unsub = bus.subscribeChanges(rev => seen.push(rev), () => { closed += 1; });
  assert.equal(bus.currentRevision(), 0);
  assert.equal(bus.noteChange(), 1);
  assert.equal(bus.noteChange(), 2);
  assert.deepEqual(seen, [1, 2]);
  bus.close();
  assert.equal(closed, 1);
  assert.equal(bus.changeListeners.size, 0);
  assert.equal(bus.closeListeners.size, 0);
  unsub();
});

test('canonicalPath & StoreManager unify symlink aliases to one store and immutable context', () => {
  const root = tmp();
  const mgr = new StoreManager();
  try {
    const realWs = join(root, 'real-ws');
    const linkWs = join(root, 'link-ws');
    mkdirSync(realWs, { recursive: true });
    symlinkSync(realWs, linkWs);
    assert.equal(canonicalPath(linkWs), canonicalPath(realWs));

    const ctx = { profileContext: { dir: join(root, 'profile') } };
    mgr.openGlobal(ctx, { schemaPath: globalSchema, seedPath: globalSeed });
    const s1 = mgr.openWorkspace({ id: 'ws-1', path: realWs }, { schemaPath: workspaceSchema, seedPath: workspaceSeed });
    const s2 = mgr.openWorkspace({ id: 'ws-1', path: linkWs }, { schemaPath: workspaceSchema, seedPath: workspaceSeed });
    assert.equal(s1, s2, 'symlink resolves to the same cached workspace store');
    assert.equal(mgr.stores.size, 1);

    const wctx = mgr.contextFor(s1, 'sess-1');
    assert.equal(Object.isFrozen(wctx), true, 'WorkspaceContext is immutable');
    assert.equal(wctx.workspaceId, s1.workspaceId);
    assert.equal(wctx.sessionId, 'sess-1');
  } finally {
    mgr.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('acquireLock writes complete JSON atomically and reclaims dead owner without clobbering live lock', () => {
  const dir = tmp();
  try {
    const lock = acquireLock(dir, { timeoutMs: 50, owner: { owner: 'unit' } });
    const body = JSON.parse(readFileSync(join(dir, 'piline.lock'), 'utf8'));
    assert.equal(body.pid, process.pid);
    assert.equal(body.token, lock.token);
    assert.equal(body.owner, 'unit');
    assert.throws(() => acquireLock(dir, { timeoutMs: 30 }), /already open/);
    lock.release();
    assert.equal(existsSync(join(dir, 'piline.lock')), false);

    // Dead lock is atomically reclaimed
    writeFileSync(join(dir, 'piline.lock'), JSON.stringify({ token: 'dead', pid: 99999999, startedAt: 1 }));
    const reclaimed = acquireLock(dir, { timeoutMs: 100 });
    assert.notEqual(reclaimed.token, 'dead');
    reclaimed.release();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('adoptLegacyDatabase uses VACUUM INTO so uncheckpointed WAL data survives intact', () => {
  const root = tmp();
  let openLegacy = null;
  try {
    const legacy = join(root, '.dsh', 'dsh-piline', 'piline.db');
    const target = join(root, '.piline', 'db', 'piline.db');
    mkdirSync(join(root, '.dsh', 'dsh-piline'), { recursive: true });
    openLegacy = new DatabaseSync(legacy);
    openLegacy.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; CREATE TABLE notes (k TEXT PRIMARY KEY, v TEXT);');
    openLegacy.prepare("INSERT INTO notes VALUES ('wal-only', 'persisted-in-wal')").run();
    // Keep WAL file present while closing cleanly or before checkpoint
    openLegacy.close();
    openLegacy = null;

    const res = adoptLegacyDatabase(legacy, target);
    assert.equal(res.adopted, true);
    assert.ok(existsSync(target));
    assert.ok(!existsSync(legacy), 'legacy db removed after verified VACUUM adoption');
    const check = new DatabaseSync(target, { readOnly: true });
    assert.equal(check.prepare("SELECT v FROM notes WHERE k='wal-only'").get()?.v, 'persisted-in-wal');
    check.close();
  } finally {
    try { openLegacy?.close(); } catch {}
    rmSync(root, { recursive: true, force: true });
  }
});

test('multi-workspace sweepExpiredAsks expires overdue asks in non-active workspace A while svc.db points to B', async () => {
  const root = tmp();
  const wsA = join(root, 'wsA');
  const wsB = join(root, 'wsB');
  mkdirSync(wsA, { recursive: true });
  mkdirSync(wsB, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: {
      list: () => [
        { id: 'ws-a', path: wsA, sessionIds: ['main-a'] },
        { id: 'ws-b', path: wsB, sessionIds: ['main-b'] },
      ],
    },
  };
  const svc = newTestService(ctx, {});
  const fake = {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => ({ childId: `l1-${spec.name}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      sendMessage: async () => 'ok',
      rootOf: () => ({ id: 'main-a' }),
      listDescendants: async () => [],
    },
    agents: { get: id => ({ id }) },
  };
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    // Create a task and an overdue ask in workspace A
    const sA = svc.action({ sessionId: 'main-a', type: 'graph.create', payload: { name: '图A' } });
    const gA = sA.graphs.find(g => g.name === '图A');
    svc.action({
      sessionId: 'main-a', type: 'graph.save',
      payload: {
        versionId: gA.versionId,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'n1', name: '步骤', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做' },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      },
    });
    svc.action({ sessionId: 'main-a', type: 'graph.publish', payload: { versionId: gA.versionId } });
    const runA = await svc.runTask({ graphId: gA.id, title: 'A任务', description: '正文' }, { id: 'main-a' });
    const askA = await svc.askUser(runA.l1SessionId, { question: 'A区问题？' });
    const dbA = svc.db;
    dbA.prepare('UPDATE task_requests SET timeout_at=? WHERE kind=\'ask\' AND id=?').run(Date.now() - 1000, askA.messageId);

    // Now switch active service.db to workspace B
    svc.state('main-b');
    assert.notEqual(svc.db, dbA, 'svc.db now points to workspace B');

    // Sweep must still expire workspace A's ask without touching workspace B
    const expired = await sweepExpiredAsks(svc);
    assert.equal(expired, 1, 'expired workspace A ask even while active db is workspace B');
    assert.equal(dbA.prepare('SELECT status FROM task_requests WHERE kind=\'ask\' AND id=?').get(askA.messageId).status, 'expired');
    assert.equal(dbA.prepare("SELECT count(*) n FROM task_requests WHERE kind='notice' AND task_id=? AND variant='escalate'").get(runA.taskId).n, 1);
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('Rework rounds 2 and 3 enqueue distinct causal dispatches without being swallowed by dedupe_key', async () => {
  const root = tmp();
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
  };
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions({
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => ({ childId: 'l1-rw', name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} }),
      sendMessage: async () => 'ok',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => ({ id }) },
  }));
  try {
    const created = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '多轮返工图' } });
    const g = created.graphs.find(x => x.name === '多轮返工图');
    svc.action({
      sessionId: 'main-1', type: 'graph.save',
      payload: {
        versionId: g.versionId,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'dev', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '写' },
          { key: 'qa', name: '评审', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '审' },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [
          { fromKey: 'start', toKey: 'dev' },
          { fromKey: 'dev', toKey: 'qa' },
          { fromKey: 'qa', toKey: 'end' },
          { fromKey: 'qa', toKey: 'dev', kind: 'rework', guardJson: '{"on":"reject"}', maxIterations: 3 },
        ],
      },
    });
    svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await svc.runTask({ graphId: g.id, title: '多轮返工任务', description: '测 3 轮返工' }, { id: 'main-1' });
    const startNode = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(run.taskId);
    const devNode = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='dev'").get(run.taskId);
    const qaNode = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='qa'").get(run.taskId);

    svc.claimNode(run.l1SessionId, { nodeId: startNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: startNode.id, evidence: 'started' });

    // Round 1: dev passes -> qa rejects (rework #1)
    svc.claimNode(run.l1SessionId, { nodeId: devNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: devNode.id, evidence: 'v1' });
    svc.claimNode(run.l1SessionId, { nodeId: qaNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: qaNode.id, verdict: 'reject', targetNodeKey: 'dev', reason: '第1次打回', evidence: 'r1' });

    // Round 2: dev passes -> qa rejects (rework #2)
    svc.claimNode(run.l1SessionId, { nodeId: devNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: devNode.id, evidence: 'v2' });
    svc.claimNode(run.l1SessionId, { nodeId: qaNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: qaNode.id, verdict: 'reject', targetNodeKey: 'dev', reason: '第2次打回', evidence: 'r2' });

    // Round 3: dev passes -> qa rejects (rework #3)
    svc.claimNode(run.l1SessionId, { nodeId: devNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: devNode.id, evidence: 'v3' });
    svc.claimNode(run.l1SessionId, { nodeId: qaNode.id });
    svc.completeNode(run.l1SessionId, { nodeId: qaNode.id, verdict: 'reject', targetNodeKey: 'dev', reason: '第3次打回', evidence: 'r3' });

    /* v0.4.0 消息机制：不再有发给 L1 的 node.rework。被打回的原因跟着 dev 环节自己的 node.ready 走，
       逐轮不同（去重键含轮次），重新执行的人直接看到为什么被打回。 */
    assert.equal(svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND type='node.rework'").get(run.taskId).n, 0, 'no node.rework dispatch to the L1');
    const devReadyRows = svc.db.prepare("SELECT cause_id, payload_json FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid").all(run.taskId, devNode.id);
    const devReadiesWithReason = devReadyRows.map(r => ({ cause: r.cause_id, p: JSON.parse(r.payload_json) })).filter(r => r.p.rework);
    assert.deepEqual(devReadiesWithReason.map(r => r.p.rework.reworkReason), ['第1次打回', '第2次打回', '第3次打回'], 'every rework round carries its own reason to whoever re-runs the node');
    assert.deepEqual(devReadiesWithReason.map(r => r.p.rework.reworkIteration), [1, 2, 3], 'and the iteration number');
    assert.equal(new Set(devReadiesWithReason.map(r => r.cause)).size, 3, 'each round is a distinct causal dispatch');

    const devReadies = svc.db.prepare("SELECT cause_id FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid").all(run.taskId, devNode.id);
    assert.equal(devReadies.length, 4, 'initial + 3 rework node.ready dispatches for dev');
    assert.equal(new Set(devReadies.map(r => r.cause_id)).size, 4, 'each round carries a unique causal key');

    const qaReadies = svc.db.prepare("SELECT cause_id FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready' ORDER BY rowid").all(run.taskId, qaNode.id);
    assert.equal(qaReadies.length, 3, 'all 3 qa re-entry node.ready dispatches enqueued');
  } finally {
    svc.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('v17 -> v18 migration heals pre-existing orphan FK rows cleanly with zero residual violations', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-w1-orphan-'));
  try {
    const dbPath = join(root, 'piline.db');
    const old = createLegacyWorkspaceDb(dbPath, 17);
    old.exec('PRAGMA foreign_keys=OFF');
    old.exec(`
      INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES ('a1','ws','agent','dev','Dev');
      INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','Flow');
      INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id,published_at,published_by) VALUES ('gv1','g1',1,'published','a1',1000,'u');
      INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t-live','ws','T001','piline','g1','gv1','Live Task','a1');
      INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,assignee_agent_id,assignee_agent_instance_id) VALUES ('n-live','t-live','N1','Do','agent','normal','a1','ai-gone');
      INSERT INTO nodes (id,task_id,display_id,name,kind,node_role) VALUES ('n-orphan','t-deleted','N1','Ghost','agent','normal'),('n-orphan-2','t-deleted','N2','Ghost2','agent','normal');
      INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind) VALUES ('e-orphan','t-deleted','n-orphan','n-orphan-2','flow');
    `);
    old.close();
    const opened = ensureDatabase(dbPath, {
      kind: 'workspace',
      schemaPath: join(here, 'db/workspace/schema.sql'),
      migrationsDir: join(here, 'db/workspace'),
    });
    try {
      assert.equal(opened.schemaVersion, 33);
      assert.deepEqual(opened.db.prepare('PRAGMA foreign_key_check').all(), [], 'zero FK violations after upgrade');
      assert.equal(opened.db.prepare("SELECT count(*) n FROM tasks WHERE id='t-live'").get().n, 1, 'live task preserved');
      assert.equal(opened.db.prepare("SELECT assignee_session_id FROM nodes WHERE id='n-live'").get().assignee_session_id, null, 'dangling instance ref nulled');
      assert.equal(opened.db.prepare("SELECT count(*) n FROM nodes WHERE id='n-orphan'").get().n, 0, 'orphan node removed');
      assert.equal(opened.db.prepare("SELECT count(*) n FROM node_edges WHERE id='e-orphan'").get().n, 0, 'orphan edge removed');
    } finally {
      opened.db.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
