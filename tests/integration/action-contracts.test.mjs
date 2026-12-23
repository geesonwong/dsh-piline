// T014 S4 守卫（C2：ST-13/ST-16）：action 路由注册表 ↔ 共享契约表一致性（65/65 可枚举）。
// 读 lib/ 产物不行（actions 未导出表）——以源码静态枚举为准（同一真身、可复跑）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ACTIONS_SRC = fileURLToPath(new URL('../../src/host/transport/actions.ts', import.meta.url));
const CONTRACTS_SRC = fileURLToPath(new URL('../../src/shared/action-contracts.ts', import.meta.url));

const tableKeys = (src, name) => {
  const m = src.match(new RegExp(`const ${name}: Record<string, Handler> = \\{([\\s\\S]*?)\\n\\};`));
  assert.ok(m, `${name} 表存在`);
  return [...m[1].matchAll(/'([a-zA-Z0-9_.]+)':/g)].map(x => x[1]);
};

test('ST-13a: 路由 66 条（GLOBAL 13 + WORKSPACE 53），每条在共享契约表都有 payload 规格', () => {
  const src = readFileSync(ACTIONS_SRC, 'utf8');
  const g = tableKeys(src, 'GLOBAL'), w = tableKeys(src, 'WORKSPACE');
  assert.equal(g.length, 13, `GLOBAL 路由数 ${g.length}`);
  assert.equal(w.length, 53, `WORKSPACE 路由数 ${w.length}`);
  const contracts = readFileSync(CONTRACTS_SRC, 'utf8');
  const missing = [...new Set([...g, ...w])].filter(name => !new RegExp(`'${name}':\\s*\\{`).test(contracts));
  assert.deepEqual(missing, [], `缺共享 request 规格的路由: ${missing.join(', ')}`);
});

test('ST-13b: 共享契约表条目 = 去重后的路由名全集（无幽灵条目）', () => {
  const src = readFileSync(ACTIONS_SRC, 'utf8');
  const names = new Set([...tableKeys(src, 'GLOBAL'), ...tableKeys(src, 'WORKSPACE')]);
  const contracts = readFileSync(CONTRACTS_SRC, 'utf8');
  const schemaNames = [...contracts.matchAll(/^  '([a-zA-Z0-9_.]+)':\s*\{(?:[^}]*)\},?$/gm)].map(x => x[1]);
  assert.equal(schemaNames.length, names.size, `契约表条目 ${schemaNames.length} 应等于去重路由名 ${names.size}`);
  const ghost = schemaNames.filter(n => !names.has(n));
  assert.deepEqual(ghost, [], `契约表幽灵条目: ${ghost.join(', ')}`);
});

test('ST-16 反向探针对象: 契约表缺一条路由 → ST-13a 红（此处验证探针工具本身可用）', () => {
  const src = readFileSync(ACTIONS_SRC, 'utf8');
  const contracts = readFileSync(CONTRACTS_SRC, 'utf8');
  const g = tableKeys(src, 'GLOBAL');
  const probe = g[0];
  const wouldFail = !new RegExp(`'${probe}':\\s*\\{`).test(contracts.replace(new RegExp(`  '${probe}':\\s*\\{[^}]*\\},\\n`), ''));
  assert.equal(wouldFail, true, '移除契约条目后 ST-13a 的 missing 非空（红）');
});
