/* T025 跟进：任务编辑可改各会话默认模型（task.update.sessionModels）。
   判据：
   1. 会话运行时实例未创建（agent_sessions.session_id 为空）→ 可改，写入 agent_sessions.model，state 立即回显；
   2. 会话实例已创建（session_id 非空）→ 拒绝（task/session-model-locked, 409），DB 不变；
   3. 只改未锁定会话时，已锁定会话与其他未列会话不受影响；
   4. 非法格式 / 未知会话 key → task/invalid-model, 400，不落库；
   5. pickTaskPatch 对 sessionModels 的形状与格式做校验。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';
import { pickTaskPatch } from '../../lib/host/domain/task-fields.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-model-edit-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('task.update.sessionModels：未创建会话可改并生效，已创建会话锁定不可改', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g0 = svc.action({ sessionId: 'main-1', type: 'graph.create', payload: { name: '模型编辑流' } }).graphs.find(x => x.name === '模型编辑流');
    svc.action({ sessionId: 'main-1', type: 'graph.save', payload: {
      versionId: g0.versionId, name: g0.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n_dev', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_dev', prompt: '实现功能' },
        { key: 'n_qa', name: '复核', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 's_qa', prompt: '复核质量' },
        { key: 'n_l1', name: '总控', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', sessionKey: 'l1', prompt: 'L1 总结' },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [
        { fromKey: 'start', toKey: 'n_dev' }, { fromKey: 'start', toKey: 'n_qa' },
        { fromKey: 'n_dev', toKey: 'n_l1' }, { fromKey: 'n_qa', toKey: 'n_l1' }, { fromKey: 'n_l1', toKey: 'end' },
      ],
      sessions: [
        { key: 'l1', name: 'L1 test_lead', kind: 'l1_owner', model: 'zai/glm-5.4' },
        { key: 's_dev', name: 'L2 dev', kind: 'agent', agentId: TEST_DEV, model: 'bailian/qwen-max' },
        { key: 's_qa', name: 'L2 qa', kind: 'agent', agentId: TEST_DEV, model: 'openai/gpt-5' },
      ],
    } });
    await svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: g0.versionId } });

    const s1 = svc.action({ sessionId: 'main-1', type: 'task.create', payload: { graphId: g0.id, title: '模型编辑任务', description: '验证任务编辑默认模型' } });
    const task = s1.tasks.find(x => x.title === '模型编辑任务');
    const inst1 = s1.instances.filter(i => i.taskId === task.id);
    assert.equal(inst1.length, 3, 'L1 + 两个 L2 会话实例');
    assert.equal(inst1.every(i => !i.sessionId), true, '新任务会话均未创建运行时 session');
    assert.deepEqual(Object.fromEntries(inst1.map(i => [i.sessionKey, i.model])), { l1: 'zai/glm-5.4', s_dev: 'bailian/qwen-max', s_qa: 'openai/gpt-5' });

    /* 1. 未创建会话 → 可改；显式空串表示清空覆盖（沿用默认）；未列出的会话保持原值。 */
    const s2 = svc.action({ sessionId: 'main-1', type: 'task.update', payload: { taskId: task.id, sessionModels: { l1: 'anthropic/claude-sonnet', s_dev: '' } } });
    const map2 = Object.fromEntries(s2.instances.filter(i => i.taskId === task.id).map(i => [i.sessionKey, i.model]));
    assert.deepEqual(map2, { l1: 'anthropic/claude-sonnet', s_dev: '', s_qa: 'openai/gpt-5' }, 'state 回显新的会话模型');
    const dbMap = Object.fromEntries(svc.db.prepare('SELECT session_key, model FROM agent_sessions WHERE task_id=?').all(task.id).map(r => [r.session_key, r.model]));
    assert.deepEqual(dbMap, map2, 'agent_sessions.model 已落库');
    assert.ok(s2.tasks.find(t => t.id === task.id).revision > task.revision, '更新任务字段会推进 revision');
    const event = svc.db.prepare("SELECT payload_json FROM task_events WHERE task_id=? AND type='task.update' ORDER BY seq DESC LIMIT 1").get(task.id);
    assert.match(String(event?.payload_json || ''), /sessionModels/, 'revision 载荷记录 sessionModels');

    /* 2. 已创建会话 → 锁定（409），且其他字段/其他会话不落半截。 */
    svc.db.prepare("UPDATE agent_sessions SET session_id='child-x', status='running' WHERE task_id=? AND session_key='s_dev'").run(task.id);
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'task.update', payload: { taskId: task.id, sessionModels: { s_dev: 'openai/gpt-5' } } }),
      (e) => e.code === 'task/session-model-locked' && e.status === 409, '已创建会话的模型不可再改');
    assert.equal(svc.db.prepare("SELECT model FROM agent_sessions WHERE task_id=? AND session_key='s_dev'").get(task.id).model, '', '被拒的更新不落库');

    /* 3. 同一批里既有锁定又有未锁定 → 整批拒绝（事务回滚）。 */
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'task.update', payload: { taskId: task.id, sessionModels: { l1: 'openai/gpt-5', s_dev: 'openai/gpt-5' } } }),
      (e) => e.code === 'task/session-model-locked' && e.status === 409);
    assert.equal(svc.db.prepare("SELECT model FROM agent_sessions WHERE task_id=? AND session_key='l1'").get(task.id).model, 'anthropic/claude-sonnet', '混合批次整批回滚，l1 不变');

    /* 4. 只改未锁定会话仍然成功。 */
    const s3 = svc.action({ sessionId: 'main-1', type: 'task.update', payload: { taskId: task.id, sessionModels: { l1: 'openai/gpt-5' } } });
    assert.equal(s3.instances.find(i => i.taskId === task.id && i.sessionKey === 'l1').model, 'openai/gpt-5');
    assert.equal(s3.instances.find(i => i.taskId === task.id && i.sessionKey === 's_dev').model, '', '锁定会话保持原值');
    assert.equal(svc.db.prepare("SELECT model FROM agent_sessions WHERE task_id=? AND session_key='s_dev'").get(task.id).model, '', '锁定会话 DB 不变');

    /* 5. 非法格式 / 未知会话 key → 400，不落库。 */
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'task.update', payload: { taskId: task.id, sessionModels: { l1: 'not-a-model' } } }),
      (e) => e.code === 'task/invalid-model' && e.status === 400);
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'task.update', payload: { taskId: task.id, sessionModels: { s_nope: 'openai/gpt-5' } } }),
      (e) => e.code === 'task/invalid-model' && e.status === 400);
    assert.equal(svc.db.prepare("SELECT model FROM agent_sessions WHERE task_id=? AND session_key='l1'").get(task.id).model, 'openai/gpt-5', '非法更新不改已有模型');

    /* 6. pickTaskPatch 形状与格式校验。 */
    assert.throws(() => pickTaskPatch({ sessionModels: [] }), /sessionModels must be an object/);
    assert.throws(() => pickTaskPatch({ sessionModels: { l1: 'nope' } }), /provider\/model/);
    assert.deepEqual(pickTaskPatch({ sessionModels: { ' l1 ': ' openai/gpt-5 ', s_dev: '' } }), { sessionModels: { l1: 'openai/gpt-5', s_dev: '' } });
  } finally { close(svc, root); }
});
