// 第 21 轮（§6.17）守卫：工作空间文件浏览器（相对路径、撑满高度、类型图标、右键/双击写入输入框、
// 大小+修改时间+排序）、节点画布自适应、基本信息三组（属性平铺/扩展字段/动态 20 条一页）、去掉底部条。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const src = readClientSource();
const icons = readFileSync(`${here}src/client/file-icons.ts`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));
/* v0.2 模块化：抽屉 / 工作空间文件树 / 持久化各自成模块，按文件读取。 */
const drawer = readClientFile('features/tasks/TaskDetailDrawer.tsx');
const wsFiles = readClientFile('features/tasks/WorkspaceFiles.tsx');
const prefs = readClientFile('store/prefs.tsx');

test('file-type icons: folders are monochrome, files map by extension', async () => {
  const { transform } = await import('esbuild');
  const js = (await transform(icons, { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  assert.equal(mod.iconKeyFor('S2.md'), 'markdown');
  assert.equal(mod.iconKeyFor('a.json'), 'json');
  assert.equal(mod.iconKeyFor('run.log'), 'log');
  assert.equal(mod.iconKeyFor('notes', 'dir'), 'folder');
  assert.equal(mod.iconKeyFor('unknown.xyz'), 'file');
  assert.match(mod.fileIconSvg('a.md'), /^<svg/);
  assert.match(mod.fileIconSvg('dir', 'dir'), /^<svg/);
});

test('workspace tree fills the pane and drops the fixed max-height', () => {
  assert.match(src, /\.pl-ws\{[^}]*height:100%;min-height:0/, 'workspace block must fill its pane');
  assert.match(src, /\.pl-ws-tree\{[^}]*flex:1 1 auto;min-height:0/, 'tree must flex to fill');
  assert.ok(!/\.pl-ws-tree\{[^}]*max-height:220px/.test(src), 'the fixed 220px height must be gone');
  /* v0.2 模块化：抽屉在 features/tasks/TaskDetailDrawer.tsx（TSX）；工作区与流程两个页签都用撑满页签。 */
  assert.equal((drawer.match(/className="pl-pane pl-pane-fill"/g) || []).length, 2, 'workspace/flow panes must use the fill pane');
});

test('path is relative to the workspace and the raw absolute path only lives in title', () => {
  /* v0.2 模块化：切片逻辑抽成 wsRel(base, abs)，路径行与每一行共用它。 */
  assert.ok(wsFiles.includes("const wsRel = (base: string, abs: string) => (base && abs.startsWith(base + '/') ? abs.slice(base.length + 1) : abs);"), 'relative-path slicer missing');
  assert.ok(wsFiles.includes('relRoot = wsRel(base, absRoot);'), 'relative-path computation missing');
  assert.ok(wsFiles.includes('rel: wsRel(base, abs)'), 'rows must compute their relative path with the same slicer');
  assert.match(wsFiles, /<code className="pl-ws-path" title=\{absRoot \|\| ''\}/, 'absolute path belongs in the tooltip');
});

test('rows: type icons, size, friendly modified time, folders first with name/time sort', () => {
  assert.ok(src.includes('fileIconSvg(entry.name, entry.kind)'), 'file rows must render a type icon');
  assert.ok(wsFiles.includes('<FolderGlyph open={open} />'), 'folder rows must render the monochrome folder glyph');
  assert.ok(wsFiles.includes('<WsChevron open={open} />'), 'folder rows must render the chevron (U6)');
  assert.ok(!src.includes("content:'·'"), 'the leading dot must be gone');
  assert.ok(src.includes("friendlyTimeText(entry.mtime)"), 'modified time uses the shared friendly formatter (D5 correction)');
  assert.ok(src.includes("if ((a.kind === 'dir') !== (b.kind === 'dir')) return a.kind === 'dir' ? -1 : 1;"), 'folders must always sort first');
  assert.ok(wsFiles.includes('const setSort = (v: SortKey) => { setSortBy(v); saveWsSort(v); };'), 'sort choice must be persisted on every change');
  assert.match(prefs, /const PL_WS_SORT_KEY = 'piline\.wsSort';/, 'sort choice must persist under the same localStorage key');
  /* U4/D8：排序移到列表上方独立表头行；时间列头承担排序切换。 */
  assert.ok(wsFiles.includes('className="pl-ws-head"'), 'sort header row missing');
  const headCols = sliceBetween(wsFiles, 'const HEAD_COLS', '];');
  assert.ok(wsFiles.includes('title={tr(tip)}') && wsFiles.includes('{tr(lbl)}'), 'header buttons must take their tooltip and label through tr()');
  for (const key of ['tasks.detail.sortName', 'tasks.detail.sortByName', 'tasks.file.sizeCol', 'tasks.file.timeCol']) {
    assert.ok(headCols.includes(`'${key}'`), `${key} must be wired through tr()`);
  }
});

test('right-click copies paths and inserts a styled reference; double click opens the file (U9/D3=B)', () => {
  assert.match(src, /function insertPathReference\(/, 'reference insertion helper missing');
  assert.ok(src.includes('input.addReferences([ref])'), 'must use the official reference API (chip styling)');
  assert.ok(src.includes("appearance: info.kind === 'dir' ? 'folder' : 'file'"), 'reference appearance must distinguish folder/file');
  assert.ok(wsFiles.includes('onContextMenu={e => openMenu(e, info)}'), 'rows must open the context menu');
  /* 2026-12-08 Geeson 简化：双击＝先在 DSH 文件编辑打开，失败回退系统默认程序。 */
  assert.ok(wsFiles.includes('onDoubleClick={e => { e.preventDefault(); openAuto(abs); }}'), 'double click must open the file');
  /* openWithDsh → bridge/resource.tsx 的 openWorkspaceResource（同一 sidebarRight.openResource 通道） */
  assert.match(wsFiles, /const openAuto = async \(abs: string\) => \{ if \(!openWorkspaceResource\(ctx, abs\)\) await openWithSystem\(abs\); \};/, 'auto order must be dsh -> system');
  assert.match(src, /const openWithSystem = async \(abs: string\) => \{[\s\S]{0,160}'workspace', 'file\.open', \{ taskId: task\.id, path: abs, mode: 'system' \}, sessionId\)/, 'system fallback goes through the file.open action');
  assert.ok(src.includes("sidebar.openResource(dshFileUri(absPath))"), 'DSH-side open must use the host sidebar resource channel');
  assert.ok(!src.includes('openWithVscode'), 'the VS Code channel must be gone');
  const menuActions = sliceBetween(wsFiles, 'const menuActions: Array<[string, () => void]>', '\n  return (');
  for (const key of ['tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath', 'tasks.detail.addToInput', 'tasks.file.openDsh', 'tasks.file.openFinder']) {
    assert.ok(menuActions.includes(`['${key}', `) && wsFiles.includes('{tr(k)}'), `${key} missing`);
  }
});

test('flow canvas scales to the drawer height with the legend pinned below', () => {
  assert.match(src, /export function FitToBox\(\{ children, mode = 'contain' \}(?::[^)]+)?\)/, 'FitToBox must expose the two fit modes');
  assert.match(src, /\.pl-fit\{[^}]*flex:1 1 auto;min-height:0/, 'fit box must flex');
  /* 2026-12-08 Lead：抽屉窄而高时走 width 模式（纵向滚动，节点保持可读），
     任务页大画布仍走 contain；两种都必须是 FitToBox 包住 Canvas。 */
  assert.ok(drawer.includes('<FitToBox mode="width"><TaskFlowCanvas'), 'drawer canvas must use the width-fit mode (always vertical layout)');
  assert.ok(drawer.includes('{ vertical: true }'), 'drawer layout must stay vertical');
  assert.ok(src.includes("mode === 'width'"), 'width mode branch missing');
  assert.match(drawer, /<\/FitToBox>\s*<div className="pl-canvas-foot"><CanvasLegend \/>/, 'legend must stay below the canvas');
});

test('basic tab: flat label-over-value attrs, task note KV and 20-per-page dynamics', () => {
  assert.match(src, /\.pl-attr\{[^}]*flex-direction:column/, 'labels sit above values');
  assert.match(src, /\.pl-attrs\{[^}]*flex-wrap:wrap/, 'attributes wrap when narrow');
  /* U1：属性单元最小宽收到 80px，弹性铺满不留空带。 */
  assert.match(src, /\.pl-attr\{[^}]*flex:1 1 80px;min-width:80px/, 'attr cells must shrink to 80px and stretch');
  assert.ok(src.includes('<div className="pl-attr" key={k}><span className="k">{k}</span><span className="v">{v}</span></div>'), 'attr cell helper missing');
  /* U2：扩展字段整段移除，改为任务笔记 KV（局部状态 + task.note.set）。 */
  assert.ok(!src.includes('const EXT_KEYS = ['), 'extension field key list must be gone');
  assert.ok(!src.includes("className: 'pl-ext-key'"), 'extension KV markup must be gone');
  assert.ok(drawer.includes('className="pl-note"'), 'task note KV list missing');
  /* v0.2 模块化：新增/改值与删除各自内联 patch 对象，两处都必须经 task.note.set。 */
  assert.equal((drawer.match(/act\('task\.note\.set', \{ taskId: task\.id, patch: \{/g) || []).length, 2, 'note writes (set + delete) must go through task.note.set');
  assert.ok(drawer.includes("act('task.note.set', { taskId: task.id, patch: { [k]: null } })"), 'delete must send a null patch');
  assert.ok(src.includes("tr('tasks.note.empty')"), 'empty-state guidance missing');
  assert.match(drawer, /const DYN_PAGE = 20[,;]/, 'dynamics page size missing');
  assert.ok(src.includes('dynamics.slice(0, dynLimit)'), 'dynamics must page');
  assert.ok(src.includes("setDynLimit(v => v + DYN_PAGE)"), 'show more must add another page');
  assert.ok(!src.includes('const [logsOpen'), 'the old collapse toggle must be gone');
});

test('the redundant bottom bar is gone; the header close button remains', () => {
  assert.ok(!src.includes('pl-drawer-foot'), 'bottom bar must be removed');
  assert.ok(drawer.includes('className="pl-drawer-close pl-iconbtn"'), 'header close button must remain');
});

test('round-21 strings exist in both languages', () => {
  for (const key of ['tasks.detail.groupBasic', 'tasks.detail.groupExt', 'tasks.detail.extEmpty', 'tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath', 'tasks.detail.addToInput', 'tasks.detail.sortName', 'tasks.detail.sortTime', 'tasks.detail.dynMore', 'toast.pathAddedToInput', 'toast.pathAddFailed', 'toast.pathNoSession']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
  }
});
