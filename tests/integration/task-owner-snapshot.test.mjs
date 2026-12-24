/* 任务快照带负责人的头像种子/底色/kind（Host 一条 SELECT 带出）。
   负责人（L1）软删后不再出现在 Agent 列表，但 tasks 行仍在——前端据此画「真头像」而不是按名字现算。
   判据：① 在任负责人 → 快照三字段 = agents 行；② 负责人软删后仍能取到同样三字段（LEFT JOIN 不过滤 deleted_at）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

const SESSION = 'main-1';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'piline-owner-snapshot-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  const svc = newTestService(ctx, {});
  svc.ensure(SESSION);
  return { root, svc };
}

function publishGraph(svc, name, leadId) {
  const created = svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name } });
  const g = created.graphs.find((x) => x.name === name);
  svc.action({ sessionId: SESSION, type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: leadId,
    nodes: [
      { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
      { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
  } });
  svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
  return g;
}

const agentAvatar = (svc, id) => svc.db.prepare('SELECT display_name, avatar_seed, avatar_color, kind FROM agents WHERE id=?').get(id);

test('任务快照带负责人的 ownerAvatarSeed / ownerAvatarColor / ownerKind，负责人软删后仍取得到', () => {
  const { root, svc } = setup();
  try {
    const g = publishGraph(svc, '快照流程', TEST_LEAD);
    const t = svc.createTaskRow({ graphId: g.id, title: '有负责人', description: 'D' });
    const snap = () => svc.state(SESSION).tasks.find((x) => x.id === t.id);
    const row = agentAvatar(svc, TEST_LEAD);

    assert.deepEqual(
      (({ ownerName, ownerAvatarSeed, ownerAvatarColor, ownerKind }) => ({ ownerName, ownerAvatarSeed, ownerAvatarColor, ownerKind }))(snap()),
      { ownerName: row.display_name, ownerAvatarSeed: row.avatar_seed, ownerAvatarColor: row.avatar_color, ownerKind: row.kind },
      '在任负责人：三字段来自 agents 行');

    /* 直接软删（绕过引用守卫，模拟历史任务的负责人被删） */
    svc.db.prepare('UPDATE agents SET deleted_at=? WHERE id=?').run(Date.now(), TEST_LEAD);
    assert.equal(svc.state(SESSION).agents.some((a) => a.id === TEST_LEAD), false, '前置：软删后不再出现在 Agent 列表');
    assert.deepEqual(
      (({ ownerAvatarSeed, ownerAvatarColor, ownerKind }) => ({ ownerAvatarSeed, ownerAvatarColor, ownerKind }))(snap()),
      { ownerAvatarSeed: row.avatar_seed, ownerAvatarColor: row.avatar_color, ownerKind: row.kind },
      '负责人已软删：快照仍带同一组头像字段');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
