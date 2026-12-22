// T023 P1 · M4：右键菜单行为锁定用例 C-1～C-7（在未改动的旧代码上先跑绿，作为 P4 改关闭机制前的行为锁）。
// 取证方式：esbuild 把 WorkspaceFiles（连同真实 TaskDetailDrawer.tsx 里的实现）打成浏览器 IIFE，
// react / react-dom 用真实包（devDependency，18.3.1，与宿主 React 同版），其余宿主依赖（i18n / api /
// store / bridge / 组件）用桩；页面脚本派发真实 DOM 事件后把 DOM 读数写进 <pre>，走 headless Chromium
// --dump-dom 通道（复用 helpers/task-page-fixture.mjs 的二进制解析与 skip 规则）。
// 依赖未安装时显式 fail（不静默 skip）：本套用例是 P4 的前置行为锁，缺渲染器必须让人看见。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, chromiumPath } from './helpers/task-page-fixture.mjs';
import { readFileSync } from 'node:fs';
import { resolve as pathResolve } from 'node:path';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const dict = readJson('docs/i18n-dictionary-v1.json');

let hasReactDom = false;
try { await import('react-dom/client'); hasReactDom = true; } catch { hasReactDom = false; }

/* 桩：按被替模块的真实导出名自动生成（调用返回 null 的 Proxy 兜底），保证任何 import 名都有对应导出。
   少数模块给出定制实现：store/api（queryAction 走 __TREE 夹具树）、store/piline-store（真实 WS_TREE_CACHE Map）。 */
const OVERIDES = {
  'stub:api': `export const queryAction = async (scope, action, payload) => { globalThis.__calls.push({ action, payload }); return { ok: true, data: (globalThis.__TREE || {})[payload && payload.taskId] || null }; };
    export const postAction = async () => ({ ok: true }); export const call = async () => ({ ok: true });`,
  'stub:store': `export const WS_TREE_CACHE = new Map();
    if (typeof globalThis !== 'undefined') globalThis.__WS_CACHE = WS_TREE_CACHE;
    export const useOutsideClose = () => {}; export const useStoreTick = () => 0; export const useResize = () => null; export const useStoreSync = () => null;`,
};
const STUB_RE = [
  [/(^|\/)i18n$/, 'stub:i18n'],
  [/lib\/format$/, 'stub:format'],
  [/store\/api$/, 'stub:api'],
  [/store\/(piline-store|prefs)$/, 'stub:store'],
  [/store\/panel-context$/, 'stub:panel'],
  [/store\/decision-bus$/, 'stub:decision'],
  [/bridge\/(resource|overlay)$/, 'stub:resource'],
  [/components\/(Icons|Avatar|Modal|FlowCanvasCore|FormKit)$/, 'stub:components'],
  [/shells\/PanelShell$/, 'stub:shell'],
  [/TaskTimeline$/, 'stub:timeline'],
  [/lib\/text-utils$/, 'stub:textutils'],
];
const namesOf = (file) => {
  try {
    const src = readFileSync(file, 'utf8');
    const names = new Set();
    for (const m of src.matchAll(/export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
    for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
      for (let part of m[1].split(',')) { part = part.trim(); if (!part) continue; const n = part.split(/\s+as\s+/).pop().trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) names.add(n); }
    }
    return [...names];
  } catch { return []; }
};
const stubValue = 'new Proxy(function(){ return null; }, { get(t, k) { if (k === "__esModule") return false; if (k in t) return t[k]; return function(){ return null; }; }, apply() { return null; } })';
const stubExports = new Map();
const stubFor = (args, spec) => {
  const a = args.path;
  let names = [];
  for (const cand of [a + '.ts', a + '.tsx', join(a, 'index.ts'), join(a, 'index.tsx')]) {
    try { names = namesOf(pathResolve(args.resolveDir, cand)); if (names.length) break; } catch {}
  }
  const prev = stubExports.get(spec) || [];
  stubExports.set(spec, [...new Set([...prev, ...names])]);
  return spec;
};

/* 页面驱动脚本：挂载 WorkspaceFiles（工作空间页签内容）→ 派发事件 → 收 DOM 读数。 */
const DRIVER = `
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const rows = () => $$('.pl-ws-row');
const menu = () => $('.pl-ctxmenu');
const items = () => $$('.pl-ctxmenu [role="menuitem"]');
const out = {};
const flush = () => ReactDOM.flushSync(() => {});
const task1 = { id: 't1', tempDir: '/tmp/ws-t1' };
const task2 = { id: 't2', tempDir: '/tmp/ws-t2' };

(async () => {
  const container = document.getElementById('root');
  globalThis.__WS_CACHE.set('t1', globalThis.__TREE.t1);
  globalThis.__WS_CACHE.set('t2', globalThis.__TREE.t2);
  const root = ReactDOMClient.createRoot(container);
  ReactDOM.flushSync(() => root.render(React.createElement(WorkspaceFiles, {
    task: task1, setToast: () => {}, sessionId: 's1', ctx: {}, workspacePath: '/tmp/ws-t1',
  })));
  flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush(); // 等首帧 effect（微任务）落定

  // C-1：文件行右键 → role=menu 出现，5 个 menuitem，位置 = 指针 +2px
  const fileRow = rows().find(r => r.textContent.includes('a.md'));
  const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 120, clientY: 88 });
  fileRow.dispatchEvent(ev); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  const m1 = menu();
  out.c1 = {
    menuAppears: !!m1, role: m1?.getAttribute('role') || null,
    itemCount: items().length,
    left: m1 ? m1.style.left : null, top: m1 ? m1.style.top : null,
  };

  // C-2：菜单外点击（冒泡阶段）→ 菜单消失
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  out.c2 = { menuGone: !menu() };

  // C-3：点击菜单项 → 动作被调用且菜单消失；点菜单容器非按钮区 → 菜单不消失
  fileRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 80 })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  const beforeCalls = globalThis.__calls.length;
  items()[0].click(); flush(); // 第一项 = tasks.file.openDsh → openWorkspaceResource 桩
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  const actionCalled = globalThis.__calls.length > beforeCalls;
  const goneAfterItem = !menu();
  fileRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 80 })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  const m3 = menu();
  m3.dispatchEvent(new MouseEvent('click', { bubbles: true })); flush(); // 容器非按钮区域（onClick stopPropagation）
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  out.c3 = { actionCalled, goneAfterItem, staysOpenOnContainer: !!menu() };
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); flush();

  // C-4：Escape → 消失
  fileRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 80 })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  out.c4 = { menuGone: !menu() };

  // C-5：窗口 resize → 消失
  fileRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 80 })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  window.dispatchEvent(new Event('resize')); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  out.c5 = { menuGone: !menu() };

  // C-6：切换任务 → 菜单被清空
  fileRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 80 })); flush();
  for (let i = 0; i < 60; i++) await Promise.resolve(); flush();
  ReactDOM.flushSync(() => root.render(React.createElement(WorkspaceFiles, {
    task: task2, setToast: () => {}, sessionId: 's1', ctx: {}, workspacePath: '/tmp/ws-t2',
  })));
  await new Promise(r => setTimeout(r, 50)); // passive effect（setMenu(null)）与 effect 的 setData 是 scheduler 宏任务，等虚拟时间跑完再读
  flush();
  out.c6 = { menuGone: !menu(), menuPresent: !!menu(), rows2: rows().length, kids: document.getElementById('root').childNodes.length };

  document.getElementById('out').textContent = JSON.stringify(out);
})().catch(e => { document.getElementById('out').textContent = JSON.stringify({ driverError: (e && (e.stack || e.message)) || String(e) }); });
`;

/* C-7 在 Node 侧直接对字典断言，不进浏览器。 */
const MENU_KEYS = ['tasks.file.openDsh', 'tasks.file.openFinder', 'tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath', 'tasks.detail.addToInput'];

let pagePromise;
function buildPage() {
  if (!pagePromise) {
    pagePromise = build({
      entryPoints: [join(ROOT, 'src/client/features/tasks/TaskDetailDrawer.tsx')],
      bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022',
      jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', globalName: '__T023_BUNDLE',
      define: { 'process.env.NODE_ENV': '"production"' },
      plugins: [{
        name: 't023-p1-host-stubs',
        setup(b) {
          b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'stub' }));
          b.onResolve({ filter: /\.css$/ }, () => ({ path: 'css', namespace: 'stub' }));
          b.onResolve({ filter: /\.(ts|tsx)$|^\.\.?\// }, (a) => {
            if (a.path.startsWith('react')) return undefined;
            const hit = STUB_RE.find(([re]) => re.test(a.path));
            return hit ? { path: stubFor(a, hit[1]), namespace: 'stub' } : undefined;
          });
          b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => {
            if (a.path === 'react') return { contents: "const R = globalThis.React; export const { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect, createContext, useContext } = R; export default R;", loader: 'js' };
            if (a.path === 'css') return { contents: '', loader: 'css' };
            const over = OVERIDES[a.path] || '';
            const done = new Set(Array.from(over.matchAll(/export\s+(?:const|async function|function)\s+([A-Za-z_$][\w$]*)/g), m => m[1]));
            const names = (stubExports.get(a.path) || []).filter(n => !done.has(n));
            const gen = names.map(n => `export const ${n} = ${stubValue};`).join('\n');
            return { contents: over + '\n' + gen, loader: 'js' };
          });
        },
      }],
    }).then(async (out) => {
      const app = out.outputFiles[0].text;
      const fs = await import('node:fs');
      const reactSrc = fs.readFileSync(join(ROOT, 'node_modules/react/umd/react.production.min.js'), 'utf8');
      const domSrc = fs.readFileSync(join(ROOT, 'node_modules/react-dom/umd/react-dom.production.min.js'), 'utf8');
      const __html = `<!doctype html><meta charset="utf-8"><body><div id="root"></div><pre id="out"></pre>
<script>
const tree = { taskId: 't1', root: '/tmp/ws-t1', entries: [
  { name: 'a.md', kind: 'file', size: 10, mtime: '2026-12-22T00:00:00Z' },
  { name: 'sub', kind: 'dir', children: [] },
], truncated: false, total: 2 };
globalThis.__calls = [];
globalThis.__TREE = { t1: tree, t2: { taskId: 't2', root: '/tmp/ws-t2', entries: [{ name: 'b.md', kind: 'file', size: 1, mtime: '2026-12-22T00:00:00Z' }], truncated: false, total: 1 } };
</script>
<script>${reactSrc}</script>
<script>${domSrc}</script>
<script>
const React = globalThis.React;
const ReactDOM = globalThis.ReactDOM;
const ReactDOMClient = { createRoot: globalThis.ReactDOM.createRoot };
</script>
<script>${app}</script>
<script>const { WorkspaceFiles } = __T023_BUNDLE;</script>
<script>${DRIVER}</script>
</body`;
      return __html;
    });
  }
  return pagePromise;
}

test('C-7 右键菜单 5 个文案 key 在字典 zh/en 成对存在', () => {
  for (const key of MENU_KEYS) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
  }
});

test('C-1～C-6 右键菜单行为（真实挂载 WorkspaceFiles）', async (t) => {
  if (!hasReactDom) {
    assert.fail('react-dom 不可导入（T023-4 批准的 devDependency 尚未安装或被冻结）；P1 行为锁不允许静默 skip，须先解禁安装 react@18.3.1 + react-dom@18.3.1');
    return;
  }
  if (!chromiumPath()) { t.skip('未找到 headless Chromium'); return; }
  // 夹具输出依赖 drivers 写 <pre id="out">；dump-dom 解析沿用 helpers 的读法但此处自含（页面结构与 helpers 不同）。
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, rmSync, readFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { pathToFileURL } = await import('node:url');
  const html = await buildPage();
  const dir = mkdtempSync(join(tmpdir(), 'piline-wsmenu-'));
  try {
    const file = join(dir, 'fixture.html');
    writeFileSync(file, html);
    const dump = execFileSync(chromiumPath(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--virtual-time-budget=3000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
    const raw = new RegExp(`<pre id="out">([\\s\\S]*?)</pre>`).exec(dump)?.[1];
    assert.ok(raw && raw.trim(), `未能从 dump-dom 取到读数（输出长度 ${dump.length}）`);
    const r = JSON.parse(raw);
    if (r.driverError) assert.fail(`页面驱动脚本异常：${r.driverError}`);
    // C-1
    assert.equal(r.c1.menuAppears, true, 'C-1 右键后菜单出现');
    assert.equal(r.c1.role, 'menu', 'C-1 role=menu');
    assert.equal(r.c1.itemCount, 5, 'C-1 五个 menuitem');
    assert.equal(r.c1.left, '122px', 'C-1 left = clientX+2');
    assert.equal(r.c1.top, '90px', 'C-1 top = clientY+2');
    // C-2
    assert.equal(r.c2.menuGone, true, 'C-2 菜单外点击后消失');
    // C-3
    assert.equal(r.c3.actionCalled, true, 'C-3 点菜单项动作被调用');
    assert.equal(r.c3.goneAfterItem, true, 'C-3 点菜单项后菜单消失');
    assert.equal(r.c3.staysOpenOnContainer, true, 'C-3 点菜单容器非按钮区不消失');
    // C-4 / C-5 / C-6
    assert.equal(r.c4.menuGone, true, 'C-4 Escape 后消失');
    assert.equal(r.c5.menuGone, true, 'C-5 resize 后消失');
    assert.equal(r.c6.menuGone, true, `C-6 切任务后清空（读数 ${JSON.stringify(r.c6)}）`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
