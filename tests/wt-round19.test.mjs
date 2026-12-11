// 第 19 轮（§6.15）守卫：抽屉补字段、工作空间只读文件树、抽屉画布拓扑自动布局。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource } from './helpers/client-source.mjs';

const here = new URL('..', import.meta.url).pathname;
const src = readClientSource();
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

const drawerMeta = (() => {
  /* 第 21 轮起属性改为 label 在上/值在下的 .pl-attrs 组（不再是 .pl-drawer-meta 栅格）。 */
  const i = src.indexOf("h('div', { className: 'pl-attrs' }");
  return src.slice(i, i + 3200);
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
  assert.ok(src.includes('function WorkspaceFiles('), 'workspace tree component missing');
  assert.ok(src.includes("call('/api/piline/action'"), 'must use the raw call channel');
  assert.ok(src.includes("type: 'task.dir'"), 'task.dir action missing');
  assert.ok(!src.includes('postAction(\'workspace\', \'task.dir\''), 'must not go through the mutating action path');
  /* U4/D8：复制路径收进路径行右键菜单（相对+绝对两项）。 */
  assert.ok(src.includes("tr('tasks.detail.copyRelPath')") && src.includes("tr('tasks.detail.copyAbsPath')"), 'copy path lives in the context menu');
  assert.ok(src.includes("tr('tasks.detail.filesEmpty')") && src.includes("tr('tasks.detail.filesTruncated')") && src.includes("tr('tasks.detail.filesLoading')"), 'state copy missing');
  assert.ok(src.includes('data.reason') || src.includes('typeof data.reason'), 'reason passthrough missing');
  assert.ok(src.includes('formatBytes('), 'human readable size missing');
  assert.ok(src.includes("' B'") && src.includes("' KB'") && src.includes("' MB'"), 'size units missing');
  assert.ok(src.includes('children'), 'nested dirs missing');
  /* 只读：树内只允许展开/选中，不出现写操作（file.open 的 system 通道经 call 通道，不落 act）。 */
  const tree = src.slice(src.indexOf('function WorkspaceFiles('), src.indexOf('/* §6.6 任务详情抽屉'));
  assert.ok(!/task\.(create|delete|update)|removeFile|renameFile|deleteFile|createFile|act\(/.test(tree), 'tree must stay read-only');
});

test('same task requests the dir once per open and caches; closed drawer sends nothing', () => {
  const comp = src.slice(src.indexOf('function WorkspaceFiles('), src.indexOf('/* §6.6 任务详情抽屉'));
  assert.ok(comp.includes('if (!force && WS_TREE_CACHE.has(task.id))'), 'cache short-circuit missing');
  assert.ok(comp.includes('WS_TREE_CACHE.set(task.id, next)'), 'cache write missing');
  assert.match(comp, /useEffect\(\(\) => \{\s*load\(false\);\s*return \(\) => \{ seqRef\.current \+= 1; \};?\s*\}, \[task\.id\]\)/, 'fetch effect must depend on task.id only');
});

test('drawer canvas uses a topological override and keeps instance decorations', () => {
  assert.ok(src.includes('layoutOverride'), 'Canvas must accept a layout override');
  assert.ok(src.includes('const flowLayout = useMemo('), 'drawer must compute a flow layout');
  assert.match(src, /taskFlowLayout\(mapped, flowEdges(?:, \{[^)]*\})?\)/, 'must reuse the shared flow layout (U7)；可带方向选项');
  const flow = src.slice(src.indexOf('const flowLayout = useMemo('), src.indexOf('const agentsById ='));
  assert.ok(flow.includes('n.id || n.templateKey'), 'node keys must map to canvas keys');
  assert.ok(flow.includes("fromKey: e.fromId || e.fromKey"), 'edge keys must map to flow edges');
  assert.ok(!flow.includes('task.nodes ='), 'must not mutate task nodes');
  assert.ok(src.includes('layoutOverride: flowLayout'), 'drawer Canvas must receive the override');
  const canvas = src.slice(src.indexOf('function Canvas('), src.indexOf('function Canvas(') + 5200);
  assert.ok(canvas.includes('StatusIcon'), 'status icons must stay on the canvas');
});

test('new strings exist in both languages and go through tr()', () => {
  for (const key of ['tasks.detail.moduleLabel', 'tasks.detail.createdAtLabel', 'tasks.detail.workspaceLabel', 'toast.taskPathCopied', 'toast.taskPathCopyFailed', 'tasks.detail.filesEmpty', 'tasks.detail.filesTruncated', 'tasks.detail.filesLoading', 'tasks.detail.filesRefresh', 'tasks.detail.dirCount']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
    assert.ok(src.includes(`tr('${key}'`), `${key} must be used through tr()`);
  }
});
