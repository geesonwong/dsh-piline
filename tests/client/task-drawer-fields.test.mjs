// 第 19 轮（§6.15）守卫：抽屉补字段、工作空间只读文件树、抽屉画布拓扑自动布局。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientFile, readClientSource, sliceBetween, usesI18nKey } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;
const src = readClientSource();
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

const drawerMeta = (() => {
  /* 第 21 轮起属性改为 label 在上/值在下的 .pl-attrs 组（不再是 .pl-drawer-meta 栅格）。 */
  const drawer = readClientFile('features/tasks/TaskDetailDrawer.tsx');
  return sliceBetween(drawer, 'const attrs: Array<[string, React.ReactNode]> = [', '<span className="pl-a-link"');
})();

test('drawer B pane keeps module and created time in the agreed grid order', () => {
  /* 第 20 轮起 owner 移到 A 模块，B 属性栅格顺序＝模块/优先级/Cycle/创建/更新/进度。 */
  assert.ok(drawerMeta.includes("tr('tasks.detail.moduleLabel')"), 'module field missing');
  assert.ok(drawerMeta.includes('task.module'), 'module value missing');
  assert.ok(drawerMeta.includes("tr('tasks.detail.createdAtLabel')"), 'created-at field missing');
  assert.ok(drawerMeta.includes('friendlyTimeCell(task.createdAt)'), 'created-at uses the shared friendly formatter (D5 correction)');
  const order = ["tasks.detail.moduleLabel", "tasks.priorityField", "tasks.detail.cycleLabel", "tasks.detail.createdAtLabel", "tasks.colUpdated", "tasks.colProgress"];
  let last = -1;
  for (const key of order) {
    const at = drawerMeta.indexOf(`tasks.${key.replace('tasks.', '')}`);
    assert.ok(at > last, `${key} out of order`);
    last = at;
  }
});

test('workspace block renders tempDir, copy path and a read-only tree via the raw action channel', () => {
  /* v0.2 模块化：组件在 features/tasks/WorkspaceFiles.tsx，原始 HTTP 通道是 store/api.tsx 的 queryAction（只读、不落 state）。 */
  const wsFiles = readClientFile('features/tasks/WorkspaceFiles.tsx'), api = readClientFile('store/api.tsx');
  assert.ok(wsFiles.includes('function WorkspaceFiles('), 'workspace tree component missing');
  assert.ok(wsFiles.includes("queryAction('workspace', 'task.dir', { taskId: task.id }, sessionId)"), 'must use the raw read-only call channel');
  assert.ok(api.includes("scope === 'workspace' ? '/api/piline/action'") && api.includes('/** 只读动作通道：从不触碰 state 缓存'), 'raw channel posts to the workspace action endpoint without touching state');
  assert.ok(wsFiles.includes("'task.dir'"), 'task.dir action missing');
  assert.ok(!src.includes('postAction(\'workspace\', \'task.dir\''), 'must not go through the mutating action path');
  /* U4/D8：复制路径收进路径行右键菜单（相对+绝对两项）。 */
  /* v0.2 模块：菜单项收成 menuActions 表（键 → 动作），统一经 {tr(k)} 渲染。 */
  const menuActions = sliceBetween(wsFiles, 'const menuActions: Array<[string, () => void]>', '\n  return (');
  for (const key of ['tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath']) {
    assert.ok(menuActions.includes(`['${key}', () => copyText(`), `copy path lives in the context menu: ${key}`);
  }
  assert.ok(wsFiles.includes('{menuActions.map(([k, fn]) =>'), 'context menu renders its action table through tr()');
  assert.match(wsFiles, /role="menu"[\s\S]{0,200}\{menuActions\.map\(\(\[k, fn\]\) => <button key=\{k\} role="menuitem"[^\n]*\{tr\(k\)\}/, 'menu rows go through tr()');
  assert.ok(src.includes("tr('tasks.detail.filesEmpty')") && src.includes("tr('tasks.detail.filesTruncated')") && src.includes("tr('tasks.detail.filesLoading')"), 'state copy missing');
  assert.ok(src.includes('data.reason') || src.includes('typeof data.reason'), 'reason passthrough missing');
  assert.ok(src.includes('formatBytes('), 'human readable size missing');
  assert.match(readClientFile('lib/format.tsx'), /n < 1024 \? `\$\{n\} B` : n < 1024 \* 1024 \? `\$\{\(n \/ 1024\)\.toFixed\(1\)\} KB` : `\$\{\(n \/ 1024 \/ 1024\)\.toFixed\(1\)\} MB`/, 'size units missing');
  assert.ok(src.includes('children'), 'nested dirs missing');
  /* 只读：树内只允许展开/选中，不出现写操作（file.open 的 system 通道经 call 通道，不落 act）。 */
  const tree = wsFiles;
  assert.ok(!/task\.(create|delete|update)|removeFile|renameFile|deleteFile|createFile|act\(/.test(tree), 'tree must stay read-only');
});

test('same task requests the dir once per open and caches; closed drawer sends nothing', () => {
  const comp = readClientFile('features/tasks/WorkspaceFiles.tsx');
  assert.ok(comp.includes('if (!force && WS_TREE_CACHE.has(task.id))'), 'cache short-circuit missing');
  assert.ok(comp.includes('WS_TREE_CACHE.set(task.id, next)'), 'cache write missing');
  assert.match(comp, /useEffect\(\(\) => \{[^}]*?\bload\(false\);\s*return \(\) => \{ seqRef\.current \+= 1; \};?\s*\}, \[task\.id\]\)/, 'fetch effect must depend on task.id only');
});

test('drawer canvas uses a topological override and keeps instance decorations', () => {
  assert.ok(src.includes('layoutOverride'), 'Canvas must accept a layout override');
  assert.ok(src.includes('const flowLayout = useMemo('), 'drawer must compute a flow layout');
  assert.match(src, /taskFlowLayout\(mapped, \(task\.edges \|\| \[\]\)\.map\([\s\S]{0,160}?\{ vertical: true \}\)/, 'must reuse the shared flow layout (U7)；可带方向选项');
  const flow = src.slice(src.indexOf('const flowLayout = useMemo('), src.indexOf('const agentsById ='));
  assert.ok(flow.includes('n.id || n.templateKey'), 'node keys must map to canvas keys');
  assert.ok(flow.includes("fromKey: e.fromId || e.fromKey"), 'edge keys must map to flow edges');
  assert.ok(!flow.includes('task.nodes ='), 'must not mutate task nodes');
  assert.ok(src.includes('layoutOverride={flowLayout}'), 'drawer Canvas must receive the override');
  const canvas = sliceBetween(src, 'export function TaskFlowCanvas(', '/** 兼容旧名。 */');
  assert.ok(canvas.includes('StatusIcon'), 'status icons must stay on the canvas');
});

test('new strings exist in both languages and go through tr()', () => {
  for (const key of ['tasks.detail.moduleLabel', 'tasks.detail.createdAtLabel', 'tasks.detail.workspaceLabel', 'toast.taskPathCopied', 'toast.taskPathCopyFailed', 'tasks.detail.filesEmpty', 'tasks.detail.filesTruncated', 'tasks.detail.filesLoading', 'tasks.detail.filesRefresh', 'tasks.detail.dirCount']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
    assert.ok(usesI18nKey(src, key), `${key} must be used through tr()`);
  }
});
