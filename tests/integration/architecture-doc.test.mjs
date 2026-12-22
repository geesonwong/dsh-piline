// T014 S7 文档守卫：把 docs/engineering/architecture.md 里可机械核对的数字，跟源码/数据库实测对齐。
// 任一数字写错 → 本条红（R4 已做反向探针：改错一处表数 → 红 → 还原 → 绿）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKSPACE_SCHEMA_VERSION, GLOBAL_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';

const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)).replace(/\/tests\/integration\/$/, '')); // fileURLToPath 解码，中文/空格路径不误报 ENOENT
const doc = readFileSync(join(ROOT, 'docs/engineering/architecture.md'), 'utf8');
const list = (dir, re, acc = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) list(p, re, acc);
    else if (re.test(name)) acc.push(p);
  }
  return acc;
};
const count = (text, re) => (text.match(re) || []).length;

function schemaCounts(sql) {
  return {
    tables: count(sql, /^CREATE TABLE /gm),
    indexes: count(sql, /^CREATE (?:UNIQUE )?INDEX /gm),
    triggers: count(sql, /^CREATE TRIGGER /gm),
  };
}

test('S7 文档守卫：architecture 文件自身存在且含边界/模块地图/找改速查三节', () => {
  for (const h of ['## 1. 总览与硬边界', '## 2. 代码地图', '## 5. 改什么去哪里']) assert.ok(doc.includes(h), `缺章节 ${h}`);
  assert.ok(doc.includes('SQL 只住 repo'), '写清 SQL 只住 repo 的边界');
  assert.ok(doc.includes('改什么去哪里'), '有找/改/写速查');
});

test('S7 文档守卫：源码文件数与 schema 表/索引/触发器计数与实测一致；旧的关节坐标小人已退役', () => {
  assert.equal(existsSync(join(ROOT, 'src/client/lib/runner-poses.ts')), false, 'runner-poses.ts 已退役，不得回来');
  const tsx = list(join(ROOT, 'src'), /\.(ts|tsx)$/);
  const css = list(join(ROOT, 'src'), /\.css$/);
  assert.equal(tsx.length, 108, `src TS/TSX 文件数桩 ${tsx.length}`); // T024 M5 新增 shells/localAddress.ts（契约待定项 3 预告的数桩碰撞，随实测上调）
  assert.equal(css.length, 6, `src CSS 文件数 ${css.length}`);
  assert.ok(doc.includes(`${tsx.length} TS/TSX`), `文档必须写 TS/TSX=${tsx.length}`);
  assert.ok(doc.includes(`${css.length} CSS`), `文档必须写 CSS=${css.length}`);

  const w = schemaCounts(readFileSync(join(ROOT, 'db/workspace/schema.sql'), 'utf8'));
  const g = schemaCounts(readFileSync(join(ROOT, 'db/global/schema.sql'), 'utf8'));
  assert.deepEqual(w, { tables: 22, indexes: 37, triggers: 28 });
  assert.deepEqual(g, { tables: 13, indexes: 9, triggers: 22 });
  assert.ok(doc.includes(`${w.tables} 表 · ${w.indexes} 索引 · ${w.triggers} 触发器`), '工作区表/索引/触发器行必须与 schema 实测一致');
  assert.ok(doc.includes(`${g.tables} 表 · ${g.indexes} 索引 · ${g.triggers} 触发器`), '全局表/索引/触发器行必须与 schema 实测一致');
});

test('S7 文档守卫：schema 版本常量与文档一致（工作区 v33 / 全局 v25）', () => {
  assert.equal(WORKSPACE_SCHEMA_VERSION, 33);
  assert.equal(GLOBAL_SCHEMA_VERSION, 25);
  assert.ok(doc.includes(`工作区 v${WORKSPACE_SCHEMA_VERSION} / 全局 v${GLOBAL_SCHEMA_VERSION}`), '文档中的 schema 版本与 migrator 常量一致');
  assert.equal(doc.includes('工作区 v28'), false, '文档不得再把旧 schema v28 当现行版本');
});

test('S7 文档守卫：action 路由数 13 / 53（合计 66）与 actions.ts 源码一致', () => {
  const src = readFileSync(join(ROOT, 'src/host/transport/actions.ts'), 'utf8');
  const keys = (name) => {
    const m = src.match(new RegExp(`const ${name}: Record<string, Handler> = \\{([\\s\\S]*?)\\n\\};`));
    assert.ok(m, `${name} 表存在`);
    return [...m[1].matchAll(/'([a-zA-Z0-9_.]+)':/g)].map(x => x[1]);
  };
  const g = keys('GLOBAL'), w = keys('WORKSPACE');
  assert.equal(g.length, 13);
  assert.equal(w.length, 53);
  assert.ok(doc.includes('`GLOBAL`（' + g.length + ' 条）'), '文档写 GLOBAL 路由数');
  assert.ok(doc.includes('`WORKSPACE`（' + w.length + ' 条）'), '文档写 WORKSPACE 路由数');
  assert.ok(doc.includes('**66 条 action**'), '文档写合计 65 条 action');
});
