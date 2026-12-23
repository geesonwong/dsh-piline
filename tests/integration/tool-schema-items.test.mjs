/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「tool-schema-items」。
   2026-12-09 真机缺陷回归：Gemini 入参校验要求数组必须带 items。
   piline_workflow_update 的 nodes/edges 曾声明为裸数组，导致走 Gemini 的会话
   整包请求 400 INVALID_ARGUMENT（模型未开始生成就被拒）。本用例扫描全部已注册
   工具的 parameters，递归断言任何 type:'array' 都带 items。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';

function captureToolDefs() {
  const defs = {};
  const svc = newTestService({ profileContext: { dir: mkdtempSync(join(tmpdir(), 'piline-schema-')) }, workspaceRegistry: { list: () => [] } }, {});
  const fakeCtx = {
    inject: null, get: () => null, skills: null, commands: null,
    tools: { register: def => { defs[def.name] = def; } },
    on: () => {},
    effect: fn => { fn(); return () => {}; },
    profileContext: svc.ctx.profileContext, workspaceRegistry: svc.ctx.workspaceRegistry,
  };
  registerAutomation(fakeCtx, svc);
  return { defs, svc };
}

function bareArrays(schema, path, out) {
  if (!schema || typeof schema !== 'object') return out;
  if (Array.isArray(schema)) { schema.forEach((s, i) => bareArrays(s, `${path}[${i}]`, out)); return out; }
  if (schema.type === 'array' && (schema.items === undefined || schema.items === null)) out.push(path);
  for (const k of Object.keys(schema)) bareArrays(schema[k], `${path}.${k}`, out);
  return out;
}

test('全部工具的数组参数都声明 items（Gemini 入参校验兼容）', () => {
  const { defs, svc } = captureToolDefs();
  try {
    const names = Object.keys(defs);
    assert.ok(names.includes('piline_workflow_update'), `已注册工具应包含 piline_workflow_update，实际 ${names.length} 个`);
    const bare = [];
    for (const name of names) bareArrays(defs[name].parameters, `${name}.parameters`, bare);
    assert.deepEqual(bare, [], `存在未声明 items 的数组：\n${bare.join('\n')}`);
  } finally {
    rmSync(svc.ctx.profileContext.dir, { recursive: true, force: true });
  }
});

test('piline_workflow_update 的 nodes/edges 元素定义与 graph.save 落库字段对齐', () => {
  const { defs, svc } = captureToolDefs();
  try {
    const p = defs.piline_workflow_update.parameters.properties;
    assert.equal(p.nodes.items.type, 'object');
    assert.deepEqual(p.nodes.items.required, ['key']);
    for (const k of ['name', 'nodeRole', 'kind', 'x', 'y', 'prompt', 'outcome', 'configJson', 'assigneeKind', 'agentId', 'sessionKey', 'skills'])
      assert.ok(k in p.nodes.items.properties, `nodes.items 缺字段 ${k}`);
    assert.equal('models' in p.nodes.items.properties, false, 'v24: nodes.items 不再含 models');
    assert.equal(p.sessions.items.type, 'object');
    assert.deepEqual(p.sessions.items.required, ['key']);
    for (const k of ['key', 'name', 'kind', 'agentId', 'model'])
      assert.ok(k in p.sessions.items.properties, `sessions.items 缺字段 ${k}`);
    assert.equal(p.edges.items.type, 'object');
    assert.deepEqual(p.edges.items.required, ['fromKey', 'toKey']);
    for (const k of ['kind', 'guardJson', 'maxIterations', 'label'])
      assert.ok(k in p.edges.items.properties, `edges.items 缺字段 ${k}`);
  } finally {
    rmSync(svc.ctx.profileContext.dir, { recursive: true, force: true });
  }
});
