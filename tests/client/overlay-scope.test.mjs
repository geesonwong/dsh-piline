// 弹框作用域回归：PiLine 会保留隐藏会话的旧面板（0×0 但挂载），
// 所有浮层必须贴在可见的 .pl-root 内，绝不能在没有可见矩形时回退到整视口。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const overlay = read('src/client/bridge/overlay.tsx');
const modal = read('src/client/components/Modal.tsx');
const decision = read('src/client/features/gate/DecisionPanel.tsx');
const primitives = read('src/client/styles/primitives.css');
const gateCss = read('src/client/styles/settings-gate.css');

test('scopeRect 无可见面板时不回退整视口（全屏编辑器例外）', () => {
  assert.match(overlay, /const scopeRect =[\s\S]*?closest\?\.\('\.pl-wf-editor\.fs'\) \? viewport\(\) : rectOf\(el, selector\)\);/);
  assert.ok(!/rectOf\(el, selector\) \?\? viewport\(\)/.test(overlay), 'missing .pl-root must not become viewport');
  assert.match(overlay, /scopeRectOf = \(el: any\): Rect \| null/);
  assert.match(overlay, /promptScopeRect = \(el: any\): Rect \| null/);
  assert.match(modal, /scopeOf: \(el: HTMLElement\) => Rect \| null/);
});

test('隐藏面板的 OverlaySlot 用 display:none 保住状态，不铺满视口', () => {
  assert.match(overlay, /overlayScopeVars =[\s\S]*?: null;/);
  assert.match(overlay, /useResize\(anchorRef,[\s\S]*?closest\?\.\('\.pl-root'\)/);
  assert.match(overlay, /vars \?\? \{ display: 'none' \}/);
});

test('重决策弹框按面板矩形收口，不再 fixed inset:0', () => {
  assert.match(decision, /useScopeRect\(anchorRef, scopeRectOf, '\.pl-root'\)/);
  assert.match(decision, /className="pl-modal pl-modal-dp" style=\{scopedStyle\(scope\)\}/);
  assert.match(gateCss, /\.pl-modal\.pl-modal-dp\{position:fixed;inset:auto;/);
  assert.ok(!/\.pl-modal\.pl-modal-dp\{[^}]*inset:0/.test(gateCss));
  assert.match(gateCss, /\.pl-dp-panel\.wide\{width:min\(1230px,calc\(100% - 32px\)\)\}/);
});

test('Toast 留在所属面板内，不再全局底部居中', () => {
  assert.match(primitives, /\.pl-toast\{position:absolute;left:50%;bottom:26px;/);
  assert.ok(!/\.pl-toast\{position:fixed/.test(primitives));
});
