/* v0.4 M10 B6 行为守卫：换负责人后节点视图函数实时返回新 Agent（resolveNodeAgent 统一入口）。
   A6 校准：源码/JSX/CSS 形状断言已退役，见 R3/shape-guard-ledger.md。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveNodeAgent } from '../../lib/client/lib/text-utils.js';

test('M10 B6: 换负责人后画布节点视图函数实时返回新 Agent（含 l1_owner 与 sessionKey=l1）', () => {
  const a1 = { id: 'a1', name: 'auditor', displayName: 'Neo（Aud）', avatarSeed: 's1' };
  const a2 = { id: 'a2', name: 'developer', displayName: 'Larry（Dev）', avatarSeed: 's2' };
  const sessions = [{ key: 'l1', kind: 'l1_owner', name: 'L1 auditor', agentId: null, model: '' }];
  const n = { key: 'n1', kind: 'agent', assigneeKind: 'agent', agentId: 'a1', sessionKey: 'l1' };
  const before = resolveNodeAgent(n, { defaultL1AgentId: 'a1', sessions }, [a1, a2], sessions);
  const after = resolveNodeAgent(n, { defaultL1AgentId: 'a2', sessions }, [a1, a2], sessions);
  assert.equal(before.agent.id, 'a1');
  assert.equal(after.agent.id, 'a2');
  assert.equal(after.name, 'Larry（Dev）');
});
