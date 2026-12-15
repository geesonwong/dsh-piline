// 第 16 轮（§6.12）守卫：
// ① 纯逻辑：优先级配色键、展开/折叠归一化（直接加载 src/shared/task-view.ts）；
// ② 令牌：--pl-pri-p0..p4 的底/字令牌在令牌块内定义，徽章类只用 var()；
// ③ 状态列改图标＋文字、状态图标含 CSS 动效并尊重 reduce；
// ④ 复制编号文案键存在且被客户端引用。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const sharedSrc = readFileSync(`${here}src/shared/task-view.ts`, 'utf8');
const clientSrc = readClientSource();
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

async function loadShared() {
  const js = (await transform(sharedSrc, { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}

test('priorityColorKey maps P0..P4 to p0..p4 and rejects everything else', async () => {
  const { priorityColorKey } = await loadShared();
  for (let p = 0; p <= 4; p += 1) assert.equal(priorityColorKey(p), `p${p}`);
  assert.equal(priorityColorKey('3'), 'p3', 'numeric strings are accepted (form select value)');
  for (const bad of [-1, 5, 1.5, 'x', null, undefined, '']) assert.equal(priorityColorKey(bad), null);
});

test('bulkExpandState opens every task that has nodes, and leaves groups open', async () => {
  const { bulkExpandState } = await loadShared();
  const tasks = [{ id: 'a', nodes: [{ id: 'n1' }] }, { id: 'b', nodes: [] }, { id: 'c' }, { id: 'd', nodes: [{ id: 'n2' }] }];
  const st = bulkExpandState(tasks, ['g1', 'g2']);
  assert.deepEqual(st.openNodes, ['a', 'd']);
  assert.deepEqual(st.openedGroups, ['g1', 'g2']);
  assert.deepEqual(st.closedGroups, []);
});

test('collapseToTasksState keeps groups open and clears every node subrow', async () => {
  const { collapseToTasksState } = await loadShared();
  const st = collapseToTasksState(['g1', 'g2']);
  assert.deepEqual(st.openNodes, [], 'no node subrow stays open');
  assert.deepEqual(st.openedGroups, ['g1', 'g2'], 'workflow groups stay expanded (task level)');
  assert.deepEqual(st.closedGroups, []);
  assert.deepEqual(collapseToTasksState().openedGroups, [], 'no group ids degrades safely');
});

test('priority badge tokens are defined in the token block and used through var()', () => {
  const start = clientSrc.indexOf('.pl-root,.pl-overlay-host{');
  const end = clientSrc.indexOf('}', start);
  assert.ok(start > 0 && end > start, 'token block not found');
  const tokenBlock = clientSrc.slice(start, end);
  for (const p of ['p0', 'p1', 'p2', 'p3', 'p4']) {
    for (const part of ['bg', 'fg']) {
      assert.ok(tokenBlock.includes(`--pl-pri-${p}-${part}:`), `missing token --pl-pri-${p}-${part}`);
    }
    const rule = `.pl-pri.${p}{background:var(--pl-pri-${p}-bg);color:var(--pl-pri-${p}-fg)`;
    assert.ok(clientSrc.includes(rule), `badge class must use the tokens: ${rule}`);
  }
  /* 2026-12-15 Geeson 拍板：P0 鲜红、P1 橘红，浅色与深色两套主题各给显式色值（不靠 state 令牌混色，深色下会发闷）。 */
  /* 深色覆盖块可能不止一个（主题别名块在前、优先级覆盖块在基础令牌块之后），取含 P0 令牌的那一个。 */
  const darkBlocks = [...clientSrc.matchAll(/\[data-pl-theme=("?)dark\1\]\{/g)].map(m => clientSrc.slice(m.index, clientSrc.indexOf('}', m.index)));
  const darkBlock = darkBlocks.find(b => b.includes('--pl-pri-p0-bg')) || '';
  for (const [q, fg] of [['p0', '#fff'], ['p1', '#12100e'], ['p2', '#12100e']]) assert.ok(darkBlock.includes(`--pl-pri-${q}-fg:${fg}`), `dark theme ${q.toUpperCase()} text must be ${fg}`);
  for (const q of ['p1', 'p2']) assert.ok(tokenBlock.includes(`--pl-pri-${q}-fg:#fff`), `light theme ${q.toUpperCase()} must use white text`);
  assert.ok(clientSrc.indexOf('--pl-pri-p0-bg:#ff5d5d') > end, 'dark override must come after the base token block (same specificity: the later rule wins)');
  const HEX = '(#(?:[0-9a-f]{6}|[0-9a-f]{3}))', hex = v => /^#(?:[0-9a-f]{6}|[0-9a-f]{3})$/i.test(v);
  for (const [p, lightBg, darkBg] of [['p0', '#de2b3a', '#ff5d5d'], ['p1', '#f59f0a', '#ffa02e']]) {
    for (const part of ['bg', 'fg']) {
      const light = tokenBlock.match(new RegExp(`--pl-pri-${p}-${part}:${HEX}`));
      const dark = darkBlock.match(new RegExp(`--pl-pri-${p}-${part}:${HEX}`));
      assert.ok(light && hex(light[1]), `light theme --pl-pri-${p}-${part} must be an explicit hex`);
      assert.ok(dark && hex(dark[1]), `dark theme --pl-pri-${p}-${part} must be an explicit hex`);
    }
    assert.equal(tokenBlock.match(new RegExp(`--pl-pri-${p}-bg:${HEX}`))[1].toLowerCase(), lightBg);
    assert.equal(darkBlock.match(new RegExp(`--pl-pri-${p}-bg:${HEX}`))[1].toLowerCase(), darkBg);
  }
  /* 五档徽章之外不允许再出现写死色值的 .pl-pri 规则。 */
  const priRules = [...clientSrc.matchAll(/\.pl-pri\.[a-z0-9]+\{[^}]*\}/g)].map(m => m[0]);
  for (const rule of priRules) assert.ok(!/#[0-9a-fA-F]{3,8}/.test(rule), `hardcoded color in ${rule}`);
});

test('status cell renders icon plus text; status icon has CSS motion (reduce exception per §6.13)', () => {
  /* v0.2 模块化：状态单元抽成 StatusCell（图标 + 文字），任务行与环节行共用同一组件。
     2026-12-15：StatusCell 上提到 components/TaskCells.tsx，列表行（TasksView）与看板卡片（PipelineView）共用同一份。 */
  const tv = readClientFile('features/tasks/TasksView.tsx') + readClientFile('components/TaskCells.tsx');
  /* v0.4.0 M1：StatusCell 改读 displayStatus（回退 status），标签按词表 nodeStatusText / statusText。 */
  assert.match(tv, /export const StatusCell = \(\{ row, size \}: any\) => \{\n  const st = row\.displayStatus \|\| row\.status, extra = row\.displayStatus \? '' : taskStatusExtra\(row\);\n  return <span className=\{'pl-tt-status ' \+ statusTone\(st\)\}><StatusIcon status=\{st\} size=\{size\} \/><span className="txt">\{row\.displayStatus \? nodeStatusText\(st\) : statusText\(st\)\}\{extra \? <span className="pl-status-extra">\{' · ' \+ extra\}<\/span> : null\}<\/span><\/span>;\n\};/,
    'status cell must render icon + statusText');
  assert.match(tv, /if \(id === 'status'\) return <StatusCell row=\{t\} /, 'task status cell must render icon + statusText');
  assert.match(tv, /if \(id === 'status'\) return <StatusCell row=\{n\} /, 'node status cell must render icon + statusText');
  assert.ok(clientSrc.includes('@keyframes plspin') && clientSrc.includes('@keyframes plpulse') && clientSrc.includes('@keyframes plcheck'),
    'status motion keyframes must exist');
  /* 第 17 轮（§6.13 T5）起状态图标是 reduce 的唯一例外；其它动画仍在各自 reduce 块内停用。 */
  const reduce = clientSrc.match(/@media \(prefers-reduced-motion: reduce\)\{[^}]*\}/g) || [];
  assert.ok(reduce.length >= 1, 'page-level reduce blocks must still exist');
  for (const body of reduce) assert.ok(!/\.pl-st/.test(body), `status icons must leave the reduce block: ${body}`);
});

test('copy-id strings exist in both languages and are wired through tr()', () => {
  for (const key of ['tasks.copyIdTitle', 'tasks.copyIdAria', 'toast.taskIdCopied', 'toast.taskIdCopyFailed', 'tasks.collapseToTasks']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim().length > 0 && String(dict.en[key]).trim().length > 0, `empty ${key}`);
    assert.ok(clientSrc.includes(`tr('${key}'`), `${key} must be used through tr()`);
  }
  assert.ok(clientSrc.includes('navigator.clipboard') && clientSrc.includes('execCommand'), 'clipboard has a fallback path');
});
