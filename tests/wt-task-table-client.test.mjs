// WT 任务表第二阶段守卫（纯文件读取，不依赖浏览器）：
// ① 客户端列模型必须与 Host 的 TASK_COLUMN_IDS / TASK_REQUIRED_COLUMNS 同序同集合；
// ② 列配置必须走 Host 的 task.columns.set 并以 state.taskColumns 为真值；
// ③ 必显列保护在 UI 侧必须存在（勾选框 disabled + 不可移除）；
// ④ 客户端源码不得出现相对路径 require()（浏览器加载器解析不了，面板会空白）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS } from '../lib/host/tasks.js';
import {
  TASK_COLUMN_IDS as SHARED_TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS as SHARED_TASK_REQUIRED_COLUMNS,
} from '../lib/shared/contracts.js';
import { readClientSource } from './helpers/client-source.mjs';

const source = readClientSource();

test('client column model matches the host contract (same ids, same order)', () => {
  /* Host 与 Client 共用 src/shared/contracts.ts 唯一源，不再维护双份数组字面量。 */
  assert.deepEqual(TASK_COLUMN_IDS, [...SHARED_TASK_COLUMN_IDS]);
  assert.deepEqual(TASK_REQUIRED_COLUMNS, [...SHARED_TASK_REQUIRED_COLUMNS]);
  assert.match(source, /import\s*\{[^}]*\bTASK_COLUMN_IDS\b[^}]*\bTASK_REQUIRED_COLUMNS\b[^}]*\}\s*from\s*['"]\.\.\/shared\/contracts['"]/);
  assert.match(source, /const TASK_COLUMNS = TASK_COLUMN_IDS;/);
  assert.match(source, /const TASK_COLUMNS_REQUIRED = TASK_REQUIRED_COLUMNS;/);
  /* 四个必显列必须真的在列清单里，否则「不可隐藏」无从谈起。 */
  for (const id of TASK_REQUIRED_COLUMNS) assert.ok(TASK_COLUMN_IDS.includes(id), `${id} missing from TASK_COLUMN_IDS`);
});

test('column config reads state.taskColumns and persists through task.columns.set', () => {
  assert.match(source, /Array\.isArray\(state\.taskColumns\)/, 'client must read the host-projected column order');
  assert.match(source, /act\('task\.columns\.set', \{ columns: next \}/, 'column changes must go through the host action');
  /* 写入失败必须回滚（不假装成功），并给浮层提示。 */
  assert.match(source, /if \(!r\.ok\) setPendingCols\(null\)/, 'failed write must fall back to the server order');
  assert.match(source, /tasks\.colSaveFailed/, 'failed write must surface a message');
});

test('required columns are protected in the picker (disabled checkbox, toggling refused)', () => {
  assert.match(source, /disabled: required/, 'required column checkbox must be disabled');
  assert.match(source, /if \(has && TASK_COLUMNS_REQUIRED\.includes\(id\)\) return;/, 'toggling a required column off must be refused');
  /* 行首折叠图标不参与列配置：不在 TASK_COLUMNS 里，且只在行首单元格渲染。 */
  assert.ok(!TASK_COLUMN_IDS.includes('exp'), 'expander must not be a configurable column');
});

test('client source has no relative require() and moves no layout with float', () => {
  /* 注释里引用事故原串不算违规：只在去掉块注释后的代码上扫。 */
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const relative = [...code.matchAll(/require\d*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)].map(m => m[1]);
  assert.deepEqual(relative, [], `relative require in client source: ${relative.join(', ')}`);
  /* §6.10 R9：子行必须用表格单元格/等价列对齐，禁止 float 排版。 */
  const subrowCss = code.slice(code.indexOf('.pl-tsub-no{'), code.indexOf('.pl-colpop{'));
  assert.ok(!/float\s*:/.test(subrowCss), 'subrow layout must not use float');
});
