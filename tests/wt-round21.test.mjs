// 第 21 轮（§6.17）守卫：工作空间文件浏览器（相对路径、撑满高度、类型图标、右键/双击写入输入框、
// 大小+修改时间+排序）、节点画布自适应、基本信息三组（属性平铺/扩展字段/动态 20 条一页）、去掉底部条。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource } from './helpers/client-source.mjs';

const here = new URL('..', import.meta.url).pathname;
const src = readClientSource();
const icons = readFileSync(`${here}src/client/file-icons.ts`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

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
  assert.ok(src.includes("className: 'pl-pane pl-pane-fill'"), 'workspace/flow panes must use the fill pane');
});

test('path is relative to the workspace and the raw absolute path only lives in title', () => {
  assert.ok(src.includes("const relRoot = base && absRoot.startsWith(base + '/') ? absRoot.slice(base.length + 1) : absRoot;"), 'relative-path computation missing');
  assert.match(src, /className: 'pl-ws-path', title: absRoot/, 'absolute path belongs in the tooltip');
});

test('rows: type icons, size, friendly modified time, folders first with name/time sort', () => {
  assert.ok(src.includes('fileIconSvg(entry.name, entry.kind)'), 'file rows must render a type icon');
  assert.ok(src.includes('h(FolderGlyph, { open })'), 'folder rows must render the monochrome folder glyph');
  assert.ok(src.includes('h(WsChevron, { open })'), 'folder rows must render the chevron (U6)');
  assert.ok(!src.includes("content:'·'"), 'the leading dot must be gone');
  assert.ok(src.includes("friendlyTimeText(entry.mtime)"), 'modified time uses the shared friendly formatter (D5 correction)');
  assert.ok(src.includes("if ((a.kind === 'dir') !== (b.kind === 'dir')) return a.kind === 'dir' ? -1 : 1;"), 'folders must always sort first');
  assert.ok(src.includes("localStorage.setItem('piline.wsSort', v)"), 'sort choice must persist');
  /* U4/D8：排序移到列表上方独立表头行；时间列头承担排序切换。 */
  assert.ok(src.includes("className: 'pl-ws-head'"), 'sort header row missing');
  for (const key of ['tasks.detail.sortName', 'tasks.detail.sortByName', 'tasks.file.sizeCol', 'tasks.file.timeCol']) {
    assert.ok(src.includes(`tr('${key}')`), `${key} must be wired through tr()`);
  }
});

test('right-click copies paths and inserts a styled reference; double click opens the file (U9/D3=B)', () => {
  assert.ok(src.includes('function insertPathReference(ctx, sessionId, info)'), 'reference insertion helper missing');
  assert.ok(src.includes('input.addReferences([ref])'), 'must use the official reference API (chip styling)');
  assert.ok(src.includes("appearance: info.kind === 'dir' ? 'folder' : 'file'"), 'reference appearance must distinguish folder/file');
  assert.ok(src.includes("onContextMenu: e => openMenu(e, info)"), 'rows must open the context menu');
  /* 2026-12-08 Geeson 简化：双击＝先在 DSH 文件编辑打开，失败回退系统默认程序。 */
  assert.ok(src.includes('onDoubleClick: e => { e.preventDefault(); openAuto(abs); }'), 'double click must open the file');
  assert.match(src, /const openAuto = async abs => \{\s*if \(openWithDsh\(abs\)\) return;\s*await openWithSystem\(abs\);/, 'auto order must be dsh -> system');
  assert.ok(!src.includes('openWithVscode'), 'the VS Code channel must be gone');
  for (const key of ['tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath', 'tasks.detail.addToInput', 'tasks.file.openDsh', 'tasks.file.openFinder']) {
    assert.ok(src.includes(`tr('${key}')`), `${key} missing`);
  }
});

test('flow canvas scales to the drawer height with the legend pinned below', () => {
  assert.match(src, /function FitToBox\(\{ children, mode = 'contain' \}\)/, 'FitToBox must expose the two fit modes');
  assert.match(src, /\.pl-fit\{[^}]*flex:1 1 auto;min-height:0/, 'fit box must flex');
  /* 2026-12-08 Lead：抽屉窄而高时走 width 模式（纵向滚动，节点保持可读），
     任务页大画布仍走 contain；两种都必须是 FitToBox 包住 Canvas。 */
  assert.ok(src.includes("h(FitToBox, { mode: 'width' }, h(Canvas,"), 'drawer canvas must use the width-fit mode (always vertical layout)');
  assert.ok(src.includes("mode === 'width'"), 'width mode branch missing');
  assert.ok(src.includes('h(CanvasLegend, null)'), 'legend must stay below the canvas');
});

test('basic tab: flat label-over-value attrs, task note KV and 20-per-page dynamics', () => {
  assert.match(src, /\.pl-attr\{[^}]*flex-direction:column/, 'labels sit above values');
  assert.match(src, /\.pl-attrs\{[^}]*flex-wrap:wrap/, 'attributes wrap when narrow');
  /* U1：属性单元最小宽收到 80px，弹性铺满不留空带。 */
  assert.match(src, /\.pl-attr\{[^}]*flex:1 1 80px;min-width:80px/, 'attr cells must shrink to 80px and stretch');
  assert.ok(src.includes("const attr = (k, v) => h('div', { className: 'pl-attr' }"), 'attr cell helper missing');
  /* U2：扩展字段整段移除，改为任务笔记 KV（局部状态 + task.note.set）。 */
  assert.ok(!src.includes('const EXT_KEYS = ['), 'extension field key list must be gone');
  assert.ok(!src.includes("className: 'pl-ext-key'"), 'extension KV markup must be gone');
  assert.ok(src.includes("className: 'pl-note'"), 'task note KV list missing');
  assert.ok(src.includes("act('task.note.set', { taskId: task.id, patch }"), 'note writes must go through task.note.set');
  assert.ok(src.includes('patch[k] = null;'), 'delete must send a null patch');
  assert.ok(src.includes("tr('tasks.note.empty')"), 'empty-state guidance missing');
  assert.ok(src.includes('const DYN_PAGE = 20;'), 'dynamics page size missing');
  assert.ok(src.includes('dynamics.slice(0, dynLimit)'), 'dynamics must page');
  assert.ok(src.includes("setDynLimit(v => v + DYN_PAGE)"), 'show more must add another page');
  assert.ok(!src.includes('const [logsOpen'), 'the old collapse toggle must be gone');
});

test('the redundant bottom bar is gone; the header close button remains', () => {
  assert.ok(!src.includes("className: 'pl-drawer-foot'"), 'bottom bar must be removed');
  assert.ok(src.includes("className: 'pl-drawer-close pl-iconbtn'"), 'header close button must remain');
});

test('round-21 strings exist in both languages', () => {
  for (const key of ['tasks.detail.groupBasic', 'tasks.detail.groupExt', 'tasks.detail.extEmpty', 'tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath', 'tasks.detail.addToInput', 'tasks.detail.sortName', 'tasks.detail.sortTime', 'tasks.detail.dynMore', 'toast.pathAddedToInput', 'toast.pathAddFailed', 'toast.pathNoSession']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
  }
});
