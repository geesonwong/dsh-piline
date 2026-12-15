// 多面板决策唤起回归：DSH 会保留已打开会话的右侧栏 PiLine 面板，旧面板仍挂载但尺寸归零。
// 待决策卡在可见面板点击时，弹框必须由可见面板打开；隐藏面板不能吞掉目标，也不能留下切回旧会话才出现的残留弹框。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

const busSource = readFileSync(new URL('../../src/client/store/decision-bus.tsx', import.meta.url), 'utf8');
const panelSource = readFileSync(new URL('../../src/client/features/gate/DecisionPanel.tsx', import.meta.url), 'utf8');
const js = (await transform(busSource, { loader: 'tsx', format: 'esm', target: 'es2022' })).code;
const { decisionBus, isInVisiblePlRoot } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

const reset = () => { decisionBus.listeners.clear(); decisionBus.clearPending(); };
const anchorIn = (rect) => ({ closest: (selector) => selector === '.pl-root' ? { getBoundingClientRect: () => rect } : null });

test('① 可见性判断：真实尺寸的 .pl-root 内才接受，0×0 隐藏面板与游离节点一律忽略', () => {
  assert.equal(isInVisiblePlRoot(anchorIn({ width: 769, height: 930 })), true);
  assert.equal(isInVisiblePlRoot(anchorIn({ width: 0, height: 0 })), false);
  assert.equal(isInVisiblePlRoot({ closest: () => null }), false);
  assert.equal(isInVisiblePlRoot(null), false);
  assert.equal(isInVisiblePlRoot(undefined), false);
});

test('② 隐藏订阅者先挂载也不吞点击：open 广播到全部订阅者，可见者接受后清空待处理目标', () => {
  reset();
  const calls = [];
  const offHidden = decisionBus.subscribe(() => { calls.push('hidden'); return false; });
  const offVisible = decisionBus.subscribe(() => { calls.push('visible'); return true; });
  const target = { kind: 'askBatch', batchId: 'B1', taskId: 'T015' };
  decisionBus.open(target);
  assert.deepEqual(calls, ['hidden', 'visible'], 'old buggy behavior only called the first (hidden) subscriber');
  assert.equal(decisionBus.pendingTarget, null, 'a visible subscriber handled it');
  offHidden(); offVisible();
});

test('③ 没有可见订阅者接受时保留 pending；后来的可见订阅者接手并清空', () => {
  reset();
  const target = { kind: 'askBatch', batchId: 'B2', taskId: 'T015' };
  const offHidden = decisionBus.subscribe(() => false);
  decisionBus.open(target);
  assert.equal(decisionBus.pendingTarget, target, 'unhandled target waits for a visible subscriber');
  const seen = [];
  const offVisible = decisionBus.subscribe((t) => { seen.push(t); return true; });
  assert.deepEqual(seen, [target]);
  assert.equal(decisionBus.pendingTarget, null);
  offHidden(); offVisible();
});

test('④ 退订后不再接收；返回 false 的订阅者不会错误清空 pending', () => {
  reset();
  const calls = [];
  const off = decisionBus.subscribe(() => { calls.push('old'); return true; });
  off();
  const offHidden = decisionBus.subscribe(() => { calls.push('hidden'); return false; });
  const target = { kind: 'gate', taskId: 'T015' };
  decisionBus.open(target);
  assert.deepEqual(calls, ['hidden']);
  assert.equal(decisionBus.pendingTarget, target);
  offHidden();
});

test('⑤ DecisionPanel 源码守卫：常驻锚点 + 可见性检查 + 接受后才返回 true', () => {
  assert.match(panelSource, /import \{ decisionBus, isInVisiblePlRoot \} from '\.\.\/\.\.\/store\/decision-bus';/);
  assert.match(panelSource, /anchorRef = useRef<HTMLSpanElement>\(null\)/);
  assert.match(panelSource, /const anchor = <span ref=\{anchorRef\}[^>]*style=\{\{ display: 'none' \}\}[^>]*\/>;/);
  assert.match(panelSource, /if \(!target\) return anchor;/);
  assert.match(panelSource, /return \(<>\{anchor\}<div className="pl-modal pl-modal-dp"/);
  assert.match(panelSource, /useEffect\(\(\) => decisionBus\.subscribe\(\(t: any\) => \{\n\s+if \(!isInVisiblePlRoot\(anchorRef\.current\)\) return false;\n[\s\S]*?\n\s+return true;\n\s+\}\), \[\]\);/);
});
