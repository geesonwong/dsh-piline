/* T019 · 「动态」时间线的逻辑层自测（内环单测；不作验收依据）。
   ① 正文折叠阈值（契约 §0：纯文本 > 300 字，或源 Markdown 换行 ≥ 8）；
   ② 条目组织：成组提问、交付与裁决分别是独立消息、连续系统事件成组、孤立单条不并组；
   ③ 页签与旧清单：页签顺序 基本信息｜动态｜工作空间｜节点流程；基本信息里不再有旧动态清单；
   ④ 只读：时间线组件源码里没有 input / textarea / contenteditable / 作答回调。
   组件经 esbuild 打包，react / i18n / api / 头像等宿主依赖用桩替掉，只测纯函数。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
let modPromise;
function loadTimeline() {
  if (!modPromise) {
    modPromise = build({
      entryPoints: [join(ROOT, 'src/client/features/tasks/TaskTimeline.tsx')],
      bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', jsx: 'transform',
      plugins: [{
        name: 'stub-host-deps',
        setup(b) {
          const stubs = {
            react: "export default { createElement(){ return null; } }; export const useState = (v) => [typeof v === 'function' ? v() : v, () => {}]; export const useEffect = () => {}; export const useRef = (v) => ({ current: v }); export const useMemo = (fn) => fn(); export const useCallback = (fn) => fn;",
            i18n: "export const tr = (key, vars) => vars ? key + ':' + JSON.stringify(vars) : key;",
            format: "export const owner = () => null;",
          };
          b.onResolve({ filter: /^react$|^(\.\.\/)+i18n$|^(\.\/|\.\.\/)+lib\/format(\.tsx)?$/ }, (a) => ({ path: a.path.endsWith('i18n') ? 'i18n' : /format/.test(a.path) ? 'format' : 'react', namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path], loader: 'js' }));
        },
      }],
    }).then((out) => import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')));
  }
  return modPromise;
}

test('① 折叠阈值：301 字单行折叠、300 字不折叠；9 行折叠、8 行不折叠', async () => {
  const { needFold } = await loadTimeline();
  const A = '字'.repeat(301), B = '字'.repeat(300);
  const C = Array.from({ length: 9 }, (_, i) => `第${i}行`).join('\n'), D = Array.from({ length: 8 }, (_, i) => `第${i}行`).join('\n');
  assert.equal(needFold(A), true, 'A 301 字单行 → 折叠');
  assert.equal(needFold(B), false, 'B 300 字单行 → 不折叠');
  assert.equal(needFold(C), true, 'C 9 行 → 折叠');
  assert.equal(needFold(D), false, 'D 8 行 → 不折叠');
  assert.equal(needFold('- **加粗**列表'.repeat(80)), true, 'Markdown 标记不计入字数，但正文够长仍折叠');
  assert.equal(needFold('#'.repeat(400) + '短'), false, 'Markdown 标记本身不计入字数');
  assert.equal(needFold('**短**正文'), false, '短正文不折叠');
});

test('② 条目组织：提问成组、交付/裁决拆两条独立消息、连续系统事件成组、孤立单条不并组', async () => {
  const { groupTimeline } = await loadTimeline();
  const it = (src, id, kind, extra = {}) => ({ src, id, at: Number(id.slice(1)), kind, batchId: '', ...extra });
  const items = [
    it('e', 't01', 'system', { note: '任务开始' }),
    it('r', 't02', 'notice', { title: '通知', body: 'x' }),
    it('r', 't03', 'ask', { batchId: 'b1', seq: 1, status: 'pending' }),
    it('r', 't04', 'ask', { batchId: 'b1', seq: 2, status: 'pending' }),
    it('e', 't05', 'system', { note: '认领' }),
    it('e', 't06', 'system', { note: '催办' }),
    it('e', 't07', 'verdict', { part: 'delivery', nodeId: 'n9', evidence: '交付证据' }),
    it('r', 't08', 'consult', { status: 'replied' }),
    it('e', 't09', 'verdict', { part: 'verdict', nodeId: 'n9', verdict: 'approve' }),
    it('e', 't10', 'system', { note: '孤立一条' }),
    it('e', 't11', 'verdict', { part: 'verdict', nodeId: 'nX', verdict: 'abort' }),
  ];
  const b = groupTimeline(items);
  assert.deepEqual(b.map((x) => x.kind), ['sys', 'msg', 'ask', 'sys', 'verdict', 'msg', 'verdict', 'sys', 'verdict'], '块顺序与类型（交付/裁决各自成块）');
  assert.deepEqual(b[2].rows.map((r) => r.id), ['t03', 't04'], '同组两道题合成一张卡');
  assert.deepEqual(b[3].rows.map((r) => r.id), ['t05', 't06'], '连续两条系统事件成组');
  assert.equal(b[0].rows.length, 1, '通知前的单条系统事件自成一组（不跨消息合并）');
  assert.equal(b[4].delivery?.id, 't07', '交付自成一块');
  assert.equal(b[4].verdict, null, '交付块不携带裁决（拆分后各自一条）');
  assert.equal(b[6].delivery, null, '裁决块不挂交付（拆分后各自一条）');
  assert.equal(b[6].verdict?.verdict, 'approve', '裁决块承载 t09 的裁决');
  assert.deepEqual(b[7].rows.map((r) => r.id), ['t10'], '孤立单条系统事件单独成组');
  assert.equal(b[8].delivery, null, '找不到对应交付的裁决单独成块');
  assert.equal(b.filter((x) => x.kind === 'verdict' && x.delivery?.id === 't07').length, 1, '同一条交付只出现一次');
  assert.equal(b.filter((x) => x.kind === 'verdict' && x.verdict?.id === 't09').length, 1, '同一条裁决只出现一次');
});

test('③ 页签顺序与旧清单移除', () => {
  const drawer = readFileSync(join(ROOT, 'src/client/features/tasks/TaskDetailDrawer.tsx'), 'utf8');
  assert.deepEqual([...drawer.matchAll(/\['([a-z])', '(tasks\.detail\.tab\w+)'\]/g)].map((m) => m[2]), ['tasks.detail.tabBasic', 'tasks.detail.tabActivity', 'tasks.detail.tabWorkspace', 'tasks.detail.tabFlow'], '页签顺序：基本信息｜动态｜工作空间｜节点流程');
  assert.equal(drawer.includes("'tasks.detail.dynamicLabel'"), false, '基本信息里旧「动态」标题已删');
  assert.equal(drawer.includes("'tasks.detail.dynMore'"), false, '旧「查看更多」已删');
  assert.equal(drawer.includes('buildDynamics'), false, '旧动态拼装函数已删');
  assert.equal(drawer.includes('<TaskTimeline'), true, '新页签挂的是 TaskTimeline');
  const prefs = readFileSync(join(ROOT, 'src/client/store/prefs.tsx'), 'utf8');
  assert.ok(prefs.includes("['b', 'e', 'c', 'd']"), '页签记忆认得新页签');
  const dict = JSON.parse(readFileSync(join(ROOT, 'docs/i18n-dictionary-v1.json'), 'utf8'));
  assert.equal(dict.zh['tasks.detail.tabActivity'], '动态'); assert.equal(dict.en['tasks.detail.tabActivity'], 'Activity');
});

test('④ 只读：时间线里没有任何输入或作答控件', () => {
  const src = readFileSync(join(ROOT, 'src/client/features/tasks/TaskTimeline.tsx'), 'utf8');
  for (const bad of [/<input/, /<textarea/, /contentEditable/, /answerBatch\(/, /runHumanGate\(/, /applyGate\(/, /postAction\(/]) assert.equal(bad.test(src), false, `不得出现 ${bad}`);
  assert.equal((src.match(/queryAction\(/g) || []).length, 1, '只经只读通道取数');
  assert.ok(src.includes("queryAction('workspace', 'task.timeline'"), '取数走只读 action task.timeline');
  assert.equal((src.match(/decisionBus\.open\(/g) || []).length, 2, '去回答/去裁决各一处，直达既有决策卡');
});
