/* PiLine browser half (TypeScript source). Built by esbuild into lib/client.js,
   wrapped as window.__ModuleLoader__.load({ id, factory(require) { ... } }) —
   the wrapper lives in the build script banner/footer, not here. */
declare const require: (id: string) => any;
/* 画布几何纯函数共享模块（spec §8.5；node --test 直接测 lib/shared）。
   必须用 ESM import：`require` 在本文件是声明出来的局部绑定，esbuild 不会把它
   当模块解析，写成 require('../shared/…') 会原样留在产物里，浏览器加载器解析
   不了，整个面板空白（2026-12-08 事故，tests/client-bundle.test.mjs 守卫）。 */
import { wfSizeOf, wfHasPos, wfLayout, wfNormalizeCoords, wfRelayoutAll, wfRows, wfReworkBulge } from '../shared/wf-coords';
import { fitCenter, taskFlowLayout } from '../shared/canvas-fit';
import { friendlyTime, absoluteTime } from '../shared/time-format';
import { priorityColorKey, bulkExpandState, collapseToTasksState } from '../shared/task-view';
import { pad2, taskBreakpoint, metaJoin, pluralText } from '../shared/ui-format';
import { l1OwnerOf } from '../shared/l1-owner';
import { fileIconSvg } from './file-icons';
import { renderMarkdown } from './markdown';
import { diffLines } from '../shared/diff-lines';
/* 归属技能的纯规则与宿主共用同一份（src/shared/owned-skills.ts）：技能名校验、文件头解析、
   上传拼装、路径规则都在这里，客户端不再抄一套。 */
import {
  parseOwnedSkills, validateOwnedSkills, skillFromUpload, skillDescriptionOf, skillFilePathError,
  mergeSkillSelection, RESERVED_SKILL_SOURCES, resolveSkillsStats,
  normalizeSkillSources, skillMatchesSource, filterSkillEntriesBySource,
  searchSkillEntries, sortSkillEntries, skillRefsExceptOwners, countSkillSources,
} from '../shared/owned-skills';
import {
  TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS, isReadonlyAction,
} from '../shared/contracts';

export function pilineClientFactory(require) {
    const React = require('react');
    /* 画布几何纯函数共享模块（spec §8.5；node --test 直接测它）。 */
    const { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } = React;
    const h = React.createElement;

    const CSS = `
/* 自有 token 层（视觉底座）：间距/圆角/字号/阴影/时长全部收敛到 --pl-* 变量；
   颜色一律继续走 --dsw-alias-*，此处禁止新增硬编码色值。 */
/* 插件局部主题（docs/ux-global-spec-v1.md §1.4）：只覆盖本插件用到的 12 个
   alias 令牌，只作用于自有两个根；auto 由 JS 解析后再落 light|dark 属性，
   CSS 只认解析值。不改 :root，也不写 DSH 壳与其他插件的 DOM。 */
[data-pl-theme="light"]{
  --pl-todo-color:color-mix(in srgb,var(--dsw-alias-state-idle-primary) 68%,#000);
  --dsw-alias-bg-base:#e9e9e9; --dsw-alias-bg-layer-1:#faf7f1; --dsw-alias-bg-layer-2:#f3efe7;
  --dsw-alias-border-l1:rgba(61,55,48,.12); --dsw-alias-border-l2:rgba(61,55,48,.16);
  --dsw-alias-brand-primary:#0e6e63; --dsw-alias-label-primary:#3d3730; --dsw-alias-label-secondary:#5a5348;
  --dsw-alias-state-error-primary:#9c4436; --dsw-alias-state-idle-primary:#857d70;
  --dsw-alias-state-success-primary:#4e7a4e; --dsw-alias-state-warn-primary:#a97323;
}
[data-pl-theme="dark"]{
  --pl-todo-color:var(--dsw-alias-state-idle-primary);
  --dsw-alias-bg-base:#1e1c1b; --dsw-alias-bg-layer-1:#262322; --dsw-alias-bg-layer-2:#2a2725;
  --dsw-alias-border-l1:rgba(207,199,189,.1); --dsw-alias-border-l2:rgba(207,199,189,.14);
  --dsw-alias-brand-primary:#6db3a3; --dsw-alias-label-primary:#cfc7bd; --dsw-alias-label-secondary:#b0a89c;
  --dsw-alias-state-error-primary:#c76f5e; --dsw-alias-state-idle-primary:#948d83;
  --dsw-alias-state-success-primary:#84b489; --dsw-alias-state-warn-primary:#d3a765;
}
.pl-root,.pl-overlay-host{
  --pl-space-1:4px; --pl-space-2:8px; --pl-space-3:12px; --pl-space-4:16px; --pl-space-5:22px;
  --pl-radius-1:6px; --pl-radius-2:8px; --pl-radius-3:12px;
  --pl-font-micro:9.5px; --pl-font-xs:10.5px; --pl-font-sm:11.5px; --pl-font-md:12.5px; --pl-font-sec:13px; --pl-font-lg:14px; --pl-font-xl:17px; --pl-font-2xl:20px;
  --pl-shadow-1:0 1px 2px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.04); --pl-shadow-2:0 6px 18px rgba(0,0,0,.10);
  --pl-line-height:1.5; --pl-dur-1:120ms; --pl-dur-2:200ms;
  --pl-indent-step:12px;
  /* 优先级徽章（§6.12 S4）：P0 红/白字、P1 橙/深字、P2 黄/黑字、P3 蓝/白字、P4 白/黑字；
     底色由语义令牌派生（error/warn/新增 info），深浅主题自动跟随；文字色按对比度取深/白。 */
  --pl-pri-p0-bg:color-mix(in srgb,var(--dsw-alias-state-error-primary) 72%,#000);
  --pl-pri-p0-fg:#fff;
  --pl-pri-p1-bg:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,#e07a24);
  --pl-pri-p1-fg:#1a1410;
  --pl-pri-p2-bg:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,#ffdf6b);
  --pl-pri-p2-fg:#1a1410;
  --pl-pri-p3-bg:color-mix(in srgb,#3b6ea5 88%,var(--dsw-alias-label-primary));
  --pl-pri-p3-fg:#fff;
  --pl-pri-p4-bg:#fff;
  --pl-pri-p4-fg:#12100e;
  /* 作用域色条（Agent 卡本轮；工作流卡片 ui-wf 复用同一对令牌）：
     独有 = 品牌色，全局 = 品牌色与次要文字色的 45% 混合；禁用琥珀/绿/红，避免与返工边、校验态混淆。 */
  --pl-scope-own:var(--dsw-alias-brand-primary);
  --pl-scope-global:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-label-secondary));
  /* 节点类型标识色（spec §8.3.4）：机器=品牌色，人类=次要文字色，人机协作=两者混合；
     禁用成功/警告/危险状态色（绿/黄/红）区分类型。 */
  --pl-node-agent:var(--dsw-alias-brand-primary);
  --pl-node-human:var(--dsw-alias-label-secondary);
  --pl-node-collab:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-label-secondary));
  /* 负责人列统一规则（选项 B，同时服务任务行与节点行）：
     负责人列定宽（宽档 col.pl-c2=14%、中档 96px、窄档 68px），行内内容不换行不溢出；
     任务行 = 头像 18 + 姓名（可省略）+ L1 徽标；节点行不放 L1 徽标（层级由
     Agent 树与任务行表达），只保留头像 + 完成/确认按钮，保证中档 96px 内零溢出。 */
}
.pl-root{position:relative;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;padding:var(--pl-space-5) 26px 44px;box-sizing:border-box}
/* 页签栏与工具条固定：头部不随内容滚动，滚动只发生在各页的内容区（窄屏回退为整页滚动）。 */
.pl-root.narrow{overflow:auto}
.pl-root.narrow .pl-page{flex:none;overflow:visible}
.pl-root *{box-sizing:border-box}
.pl-root button,.pl-root input,.pl-root select,.pl-root textarea{font:inherit;color:inherit}
.pl-root button,.pl-root input,.pl-root select,.pl-root textarea,
.pl-overlay-host button,.pl-overlay-host input,.pl-overlay-host select,.pl-overlay-host textarea{font:inherit;font-size:var(--pl-font-sm)}
.pl-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;flex:none}
.pl-page{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}
.pl-brand{display:flex;align-items:center;gap:10px}
/* G3：页头最左 16px PiLine 图标（复用 Icon 组件，icon.svg C 字形，单色 currentColor）。 */
.pl-brand>svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pl-brand h1{font-size:var(--pl-font-xl);margin:0;font-weight:750;letter-spacing:-.02em}
.pl-brand p{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tabs{display:flex;gap:2px;margin:0 10px}
.pl-tabs button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-md);padding:6px 11px;border-radius:var(--pl-radius-2);cursor:pointer}
.pl-tabs button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-tabs button.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-spacer{flex:1}
.pl-live{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;cursor:pointer}
.pl-live:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.pl-live .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
.pl-live.on .dot{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.pl-live.on{color:var(--dsw-alias-label-primary)}
.pl-live.wait .dot{background:var(--dsw-alias-state-warn-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-warn-primary) 18%,transparent)}
.pl-workspace{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-sub{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-button{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-button:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.pl-button.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.pl-button.primary:hover{filter:brightness(.96)}
.pl-button.ghost{background:transparent}
.pl-button.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
.pl-mini.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
.pl-button:disabled{opacity:.5;cursor:not-allowed}
.pl-toolbar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:10px}
.pl-seg{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);padding:2px}
.pl-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);padding:var(--pl-space-1) 9px;border-radius:var(--pl-radius-1);cursor:pointer}
.pl-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:650}
.pl-root .pl-zen{height:28px;padding:0 11px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);display:inline-flex;align-items:center;cursor:pointer;letter-spacing:.12em;font-weight:700}
.pl-zen.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);overflow:hidden;box-shadow:var(--pl-shadow-1)}
.pl-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
.pl-table th{height:34px;text-align:left;padding:0 var(--pl-space-3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-table th:last-child{text-align:right;padding-right:20px}
.pl-table td{padding:0 var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-table tr:last-child td{border-bottom:0}
.pl-wf td{height:34px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:650;font-size:var(--pl-font-md)}
.pl-wf:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-task td{min-height:48px;height:auto;background:var(--dsw-alias-bg-layer-1);cursor:pointer;padding-left:24px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent)}
.pl-task:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.pl-node td{height:38px;background:var(--dsw-alias-bg-layer-2);padding-left:52px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);font-size:var(--pl-font-sm)}
.pl-node:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-2))}
.pl-node.active td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}
.pl-node.blocked td{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-chev-btn{border:0;background:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md);width:24px;height:24px;display:grid;place-items:center;padding:0;border-radius:5px;cursor:pointer;flex:none}
.pl-fold-ico{display:block;transition:transform var(--pl-dur-1)}
.pl-fold-ico.open{transform:rotate(90deg)}
.pl-chev-btn:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pl-flex{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}
.pl-wf-name{font-size:var(--pl-font-md);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pl-count{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400}
/* 编号徽章（§6.13 T1）：作用域选择器 (0,2,0) 高于全局 button 重置 (0,1,1)，
   否则 color/font 被重置吃掉，前景与背景同色变成一块色块。 */
.pl-root .pl-id,.pl-overlay-host .pl-id{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);font-weight:700;line-height:1.4;flex:none}
.pl-pri{display:inline-flex;align-items:center;height:16px;padding:0 6px;border-radius:4px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700;border:1px solid transparent;flex:none}
.pl-pri.p0{background:var(--pl-pri-p0-bg);color:var(--pl-pri-p0-fg)}
.pl-pri.p1{background:var(--pl-pri-p1-bg);color:var(--pl-pri-p1-fg)}
.pl-pri.p2{background:var(--pl-pri-p2-bg);color:var(--pl-pri-p2-fg)}
.pl-pri.p3{background:var(--pl-pri-p3-bg);color:var(--pl-pri-p3-fg)}
.pl-pri.p4{background:var(--pl-pri-p4-bg);color:var(--pl-pri-p4-fg);border-color:var(--dsw-alias-border-l2)}
.pl-title{font-weight:650;font-size:var(--pl-font-md);cursor:pointer;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:96px;white-space:nowrap}
.pl-task .pl-flex{flex-wrap:wrap;row-gap:3px}
.pl-title:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
.pl-cycle{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-st{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0}
.pl-st svg{display:block;overflow:visible}
.pl-st .ring{fill:none;stroke:currentColor;stroke-width:2}
.pl-st .track{fill:none;stroke:currentColor;stroke-width:2;opacity:.16}
.pl-st .arc{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.pl-st .dot{fill:currentColor}
.pl-st.todo{color:var(--pl-todo-color,var(--dsw-alias-state-idle-primary))}
.pl-st.todo .ring{stroke-dasharray:2.6 3.4;opacity:.95;animation:plspin 7s linear infinite;transform-origin:12px 12px}
.pl-todo .ring{stroke:var(--dsw-alias-border-l2)}
.pl-st.run{color:var(--dsw-alias-brand-primary)}
.pl-st.run .arc{stroke-dasharray:18 40;animation:plspin 1.15s linear infinite;transform-origin:12px 12px}
.pl-st.run .dot{animation:plpulse 1.15s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.pl-st.done{color:var(--dsw-alias-state-success-primary)}
.pl-st.done .check{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:16;animation:plcheck 640ms ease-out 1 both}
.pl-st.block{color:var(--dsw-alias-state-warn-primary)}
.pl-st.block rect{fill:currentColor;animation:plbreathe 2.2s ease-in-out infinite}
.pl-st.term{color:var(--dsw-alias-label-secondary)}
.pl-st.term rect{fill:currentColor;opacity:1}
.pl-st.term .ring{opacity:.95}
.pl-pstatus{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-pstatus.run{color:var(--dsw-alias-brand-primary)}
.pl-pstatus.done{color:var(--dsw-alias-state-success-primary)}
.pl-pstatus.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-status{display:flex;align-items:center;justify-content:flex-end;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
@keyframes plspin{to{transform:rotate(360deg)}}
@keyframes plbreathe{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes plpulse{0%,100%{opacity:.35;transform:scale(.78)}50%{opacity:1;transform:scale(1.18)}}
@keyframes plcheck{from{stroke-dashoffset:16}to{stroke-dashoffset:0}}
/* 依据 §6.13（Geeson D2=B）：状态图标动画是唯一不受 prefers-reduced-motion 限制的一类；
   抽屉滑入、右侧树抽屉、骨架闪烁仍分别在各自 reduce 块内停用。 */

.pl-time{color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-muted{color:var(--dsw-alias-label-secondary)}
.pl-node-no{width:18px;height:18px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2);display:inline-grid;place-items:center;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);flex:none}
.pl-node-no.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-node-no.cur{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.pl-node-no.blk{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.pl-chip{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1);margin-left:2px}
.pl-mini{height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-mini:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.pl-empty{padding:50px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md)}
.pl-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-lg);margin-bottom:6px}
/* T3：Zen 空态引导按钮组。 */
.pl-empty-actions{display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap}
.pl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:var(--pl-space-3)}
.pl-gcard{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:14px;cursor:pointer}
.pl-gcard:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-gcard.on{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.pl-gcard h3{margin:0 0 var(--pl-space-1);font-size:var(--pl-font-lg)}
.pl-gcard p{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-gmeta{display:flex;align-items:center;gap:6px;margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap}
.pl-gmeta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px}
.pl-gactions{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}
.pl-badge{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;font-size:var(--pl-font-micro);font-weight:600;letter-spacing:.04em;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}
.pl-badge.L1{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-badge.L2{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.pl-badge.both{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent)}
.pl-badge.human{color:var(--dsw-alias-label-secondary)}
.pl-badge.shared{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent)}
`;

    /* ---------- workflow canvas (baseline: interaction-prototype.html) ---------- */
    const CSS2 = `
.pl-canvas-wrap{flex:1;min-width:0;overflow:auto;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 85%,transparent) 1px,transparent 0) 0 0/22px 22px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);position:relative}
.pl-canvas{position:relative;margin:0 auto}
.pl-edges{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.pl-gedge{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.2;opacity:.55}
.pl-gedge.loop{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:5 4;opacity:.95;stroke-width:1.3}
.pl-glabel{fill:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro)}
.pl-gnode{position:absolute;width:120px;min-height:68px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);padding:var(--pl-space-2) 9px;box-shadow:0 1px 2px rgba(16,24,40,.05);cursor:pointer;text-align:left}
.pl-gnode:hover{border-color:var(--dsw-alias-brand-primary)}
.pl-gnode.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.pl-gnode .gname{font-weight:650;font-size:var(--pl-font-sm);display:flex;align-items:center;gap:5px;padding-right:var(--pl-space-5);color:var(--dsw-alias-label-primary)}
.pl-gnode .kind{font-size:var(--pl-font-micro);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-gnode .gagent{display:flex;align-items:center;gap:5px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden}
.pl-gnode .gprompt{margin-top:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-gnode .gstatus{position:absolute;right:6px;top:6px}
.pl-gnode.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.pl-gnode.is-run{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-gnode.is-block{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.pl-gnode.marker{width:44px;min-height:44px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:22px}
.pl-gnode.marker .marker-icon{font-size:var(--pl-font-xs);line-height:1;color:var(--dsw-alias-brand-primary)}
.pl-gnode.marker .marker-label{font-size:var(--pl-font-micro);line-height:1;color:var(--dsw-alias-label-secondary)}
.pl-gnode.marker.start{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}
.pl-gnode.marker.end{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.pl-gnode.marker.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.pl-gnode.marker.is-done .marker-icon{color:var(--dsw-alias-state-success-primary)}
.pl-gnode .gxy{margin-top:var(--pl-space-1);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro)}
.pl-inspector{width:300px;flex:none;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);padding:14px;overflow:auto;border-radius:0 12px 12px 0}
.pl-inspector h3{margin:0 0 3px;font-size:var(--pl-font-lg);font-weight:650}
.pl-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-canvas-split{display:flex;min-height:440px}
.pl-canvas-split .pl-canvas-wrap{border-radius:var(--pl-radius-3) 0 0 12px}
.pl-canvas-foot{display:flex;align-items:center;gap:var(--pl-space-2);padding:9px var(--pl-space-3);border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap}
/* U7/D2：图例区提示文字不得截断——允许换行，禁止省略号。 */
.pl-canvas-foot > span{white-space:normal;overflow-wrap:anywhere;min-width:0}
.pl-edge-list{display:grid;gap:var(--pl-space-1);margin-top:6px}
.pl-edge-row{text-align:left;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);border-radius:var(--pl-radius-1);padding:5px 7px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit}
.pl-edge-row:hover,.pl-edge-row.sel{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.pl-instance-band{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap;font-size:var(--pl-font-sm)}
.pl-instance-band .pl-id{flex:none}
/* workflow gallery/editor two-state (spec §5) */
.pl-wf-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:var(--pl-space-3);flex-wrap:wrap}
.pl-wf-head h2{margin:0;font-size:var(--pl-font-lg)}
.pl-wf-head p{margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}
.pl-gcard.dashed{border-style:dashed;background:transparent;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:150px;color:var(--dsw-alias-label-secondary)}
.pl-gcard.dashed:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.pl-gcard.dashed .plus{font-size:var(--pl-font-2xl);line-height:1;margin-bottom:6px}
.pl-gcard .foot{margin-top:auto;display:flex;align-items:center;gap:6px;padding-top:10px}
.pl-editor-head{display:flex;align-items:center;gap:7px;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap}
.pl-editor-title{font-weight:650;font-size:var(--pl-font-lg);display:flex;align-items:center;gap:7px;min-width:0}
.pl-editor-title .ver{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-sm);font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-check{display:grid;gap:5px;margin-top:10px;font-size:var(--pl-font-sm)}
.pl-check .ok{color:var(--dsw-alias-state-success-primary)}
.pl-check .bad{color:var(--dsw-alias-state-error-primary)}
`;

    /* ---------- drawers, modal, fields, agents, theme ---------- */
    const CSS3 = `
/* 模态走宿主 shell.overlay 插槽渲染（.pl-overlay-host 位于滚动容器之外、列之上；
   插槽容器点击穿透，occupant 自行 opt-in 指针事件）。任务详情抽屉已改为插件页面内
   抽屉（§6.6，见下方 .pl-drawer），不再占用宿主浮层。
   D4-B：.pl-ov-scope 把遮罩与浮层圈在所属面板矩形内（--pl-ov-l/t/w/h 由
   OverlaySlot 实测写入）——对话区不压暗、不拦截；模态居中于面板。 */
.pl-overlay-host{position:fixed;inset:0;z-index:80;pointer-events:none;font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;color:var(--dsw-alias-label-primary)}
.pl-overlay-host *{box-sizing:border-box}
.pl-overlay-host > *{pointer-events:auto}
.pl-ov-scope{position:fixed;left:var(--pl-ov-l,0);top:var(--pl-ov-t,0);width:var(--pl-ov-w,100vw);height:var(--pl-ov-h,100vh);z-index:81;pointer-events:none}
.pl-ov-scope > *{pointer-events:auto}
/* 任务详情抽屉（§6.6）：插件页面内固定定位浮层——打开时实测 .pl-root 可见矩形，用
   inline left/top/width/height 落到面板矩形上（与 .pl-modal-scope 同一套作用域技术），
   遮罩只盖插件面板；宽 min(100%,520px)，面板 <620 时铺满。头部/主体/底部三段，
   主体独立滚动（SSE 更新时滚动位置不动）。 */
.pl-drawer{position:fixed;inset:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:flex;justify-content:flex-end;z-index:60}
.pl-drawer-panel{height:100%;flex:none;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);box-shadow:-12px 0 40px rgba(0,0,0,.12);position:relative;pointer-events:auto;animation:plslide var(--pl-dur-2) ease-out}
.pl-drawer-fresh{padding:6px var(--pl-space-4);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));font-size:var(--pl-font-xs)}
.pl-drawer-head{position:relative;padding:14px 18px 10px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-drawer-kicker{display:flex;align-items:center;gap:6px;min-width:0;margin:0 0 3px;padding-right:34px;color:var(--dsw-alias-label-secondary)}
.pl-drawer-kicker .gk{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-drawer-badges{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pl-drawer-body{flex:1 1 auto;min-height:0;overflow:auto;padding:12px 18px 18px}
.pl-drawer-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;padding:11px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.pl-drawer-meta .item{display:flex;flex-direction:column;gap:2px;min-width:0}
.pl-drawer-meta .k{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-drawer-meta .v{display:flex;align-items:center;gap:5px;min-width:0;font-size:var(--pl-font-sm);overflow:hidden}
.pl-drawer-meta .wide{grid-column:1/-1}
.pl-ws{display:flex;flex-direction:column;gap:8px;height:100%;min-height:0}
.pl-ws-pathrow{display:flex;align-items:center;gap:8px;min-width:0}
.pl-ws-path{flex:1 1 auto;min-width:0;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);white-space:normal;word-break:break-all;line-height:1.45;max-height:2.9em;overflow:hidden;margin:0}
.pl-ws-tree{flex:1 1 auto;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow:auto;font-size:var(--pl-font-sm)}
.pl-ws-row{display:flex;align-items:center;gap:6px;height:26px;padding-right:10px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* U4：大小/修改时间固定列宽、右对齐、列间 ≥10px；时间列右缘与表头严格对齐
   （表头与行共用同一 padding-right）。 */
.pl-ws-size{flex:none;width:58px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-left:10px}
.pl-ws-time{flex:none;width:66px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-left:10px}
/* U4：列表上方独立排序行，带列头 名称/大小/修改时间。 */
.pl-ws-head{display:flex;align-items:center;gap:6px;height:24px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-ws-head button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;text-align:left}
/* 名称列头弹性占位，把大小/时间两列推到与数据行相同右缘。 */
.pl-ws-head > button:first-child{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left}
.pl-ws-head button.on{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-ws-head .pl-ws-hsize,.pl-ws-head .pl-ws-htime{text-align:right;flex:none;margin-left:10px}
.pl-ws-hsize{width:58px}.pl-ws-htime{width:66px}
.pl-ws-row.dir{cursor:pointer}
.pl-ws-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2))}
.pl-ws-row.sel{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
/* 文件类型图标：文件用彩色图标集（material-icon-theme），文件夹用黑白灰单色字形。 */
.pl-ws-ico{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;line-height:0}
.pl-ws-ico svg{width:16px;height:16px;display:block}
.pl-ws-ico.folder{color:var(--dsw-alias-label-secondary);opacity:.85}
.pl-ws-row.dir .pl-ws-name{font-weight:600}
/* U6：文件夹展开图标——明确 chevron（展开旋转 90°）+ 单色文件夹，
   热区 ≥24×24。 */
.pl-ws-chev{flex:none;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}
.pl-ws-chev svg{width:14px;height:14px;display:block;transition:transform var(--pl-dur-1) ease}
.pl-ws-chev-ico{width:14px;height:14px;display:block;transition:transform var(--pl-dur-1) ease}
.pl-ws-chev-ico.open{transform:rotate(90deg)}
.pl-ws-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.pl-ws-meta{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-ws-state{padding:10px 12px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}
.pl-ws-banner{margin:6px 8px;padding:5px 8px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-drawer-primary{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0 2px}
/* 主体只读实例流程画布（环节已上移到任务表子行） */
.pl-drawer-flow{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;margin:0;padding:10px 12px 8px}
.pl-drawer-flow .pl-canvas-wrap{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;align-items:flex-start;justify-content:center}
.pl-derived{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tl-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);flex:none}
.pl-drawer-foot{display:flex;align-items:center;gap:8px;padding:10px 18px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pl-drawer-grip{position:absolute;left:0;top:0;bottom:0;width:7px;cursor:col-resize;z-index:8}
.pl-drawer-grip:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.pl-drawer-a{position:sticky;top:0;z-index:7;flex:none;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-l1);padding:12px 18px 10px}
/* U3：三行结构（标识行/标题行/元信息行）；标题块固定两行高度，
   T001/T006 头部高度差 ≤4px；标识行与标题 ≥8px、标题与元信息 ≥6px。
   标识行高度统一预留两行（382px 下长工作流名 + 状态 + 三按钮必然换行，
   预留两行使长短标题任务的头部高度一致）；工作流名超长省略。 */
.pl-a-kicker{display:flex;align-items:center;gap:6px;flex-wrap:wrap;align-content:flex-start;padding-right:30px;margin-bottom:8px;min-height:62px}
.pl-a-kicker .gk{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-a-kicker .pl-button{padding:4px 9px}
/* U3：三行结构（标识行/标题行/元信息行）；标题块固定两行高度，
   T001/T006 头部高度差 ≤4px；标识行与标题 ≥8px、标题与元信息 ≥6px。 */
.pl-a-title{margin:0 0 6px;font-size:var(--pl-font-lg);font-weight:700;line-height:1.32;min-height:calc(2.64em);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-a-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-a-owner{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
.pl-a-sep{opacity:.5}
.pl-a-node{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px}
.pl-a-link{cursor:pointer;display:inline-flex;align-items:center;min-width:0}
.pl-a-link:hover{filter:brightness(.97)}
.pl-drawer-more{position:relative;margin-left:2px;display:inline-flex}
.pl-drawer-menu{position:absolute;right:0;top:30px;z-index:30;min-width:150px}
.pl-drawer-menu .pl-mi{display:flex;align-items:center;width:100%;border:0;background:none;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);padding:7px 10px;border-radius:6px;cursor:pointer;text-align:left}
.pl-drawer-menu .pl-mi:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.pl-drawer-menu .pl-mi.danger{color:var(--dsw-alias-state-error-primary)}
.pl-drawer-menu .pl-mi:disabled{opacity:.5;cursor:not-allowed}
.pl-drawer-tabs{position:sticky;top:0;z-index:6;flex:none;display:flex;gap:4px;padding:6px 14px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);font-weight:600;padding:6px 12px;border-radius:7px;cursor:pointer}
.pl-tab:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)}
.pl-tab.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.pl-drawer-panes{flex:1 1 auto;min-height:0;position:relative}
.pl-pane{position:absolute;inset:0;overflow:auto;padding:14px 18px 18px}
.pl-pane-fill{padding:10px 14px 12px;display:flex;flex-direction:column;overflow:hidden}
/* 基本信息：label 在上、value 在下，横向排列、窄时换行（Geeson 第 21 轮第 9 条）。 */
.pl-attrs{display:flex;flex-wrap:wrap;gap:14px 18px;margin:0 0 4px}
/* U1：属性单元最小宽收到 80px，弹性铺满——382px 下不留右侧空带，右缘贴容器。 */
.pl-attr{display:flex;flex-direction:column;gap:3px;flex:1 1 80px;min-width:80px;max-width:100%}
.pl-attr .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-attr .v{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:5px;min-width:0}
/* 扩展字段：key 像段标题、value 在下（第 10 条）。 */
/* U2：任务笔记段取代扩展字段。KV 行内：键小字、值正文、长值折行；行内编辑。 */
.pl-note{display:flex;flex-direction:column;gap:10px;margin:0 0 4px}
.pl-note-item{min-width:0;display:flex;flex-direction:column;gap:3px}
.pl-note-head{display:flex;align-items:center;gap:6px;min-width:0}
.pl-note-key{flex:1 1 auto}
.pl-note-acts{display:inline-flex;gap:4px;margin-left:auto;flex:none;opacity:0;pointer-events:none;transition:opacity .12s}
.pl-note-item:hover .pl-note-acts,
.pl-note-item:focus-within .pl-note-acts{opacity:1;pointer-events:auto}
.pl-note-key{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;min-width:0;overflow:hidden;text-overflow:ellipsis}
.pl-note-val{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word;line-height:1.5}
.pl-note-act{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:2px 6px;border-radius:6px;flex:none}
.pl-note-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.pl-note-edit{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2)}
.pl-note-edit input,.pl-note-edit textarea{width:100%;box-sizing:border-box;font-family:inherit;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:6px 9px;resize:vertical}
/* U8：四个段标题统一字体、字号加大、更显眼；标题与正文之间浅分割线；
   「动态」段与上方「任务笔记」之间额外加大间距。 */
.pl-gsec{font-size:var(--pl-font-sec);font-weight:700;color:var(--dsw-alias-label-primary);margin:16px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--dsw-alias-border-l1);letter-spacing:.02em}
.pl-gsec.dyn{margin-top:28px}
/* 画布自适应：按可用宽高等比缩放，图例固定在底部（第 6 条）。 */
/* U7：画布自适应容器——left/top 50% 必须配 translate(-50%,-50%)，scale 由
   shared/canvas-fit 的 fitCenter 计算（下限 0.35），内容水平+垂直居中，
   左右留白差恒 ≤1px（修复 left:50% 无平移导致的整体右移）。 */
.pl-fit{flex:1 1 auto;min-height:0;width:100%;overflow:hidden;position:relative}
.pl-fit-inner{position:absolute;left:50%;top:50%;transform-origin:center center}
.pl-fit.pl-fit-scroll{overflow-y:auto;overflow-x:hidden}
.pl-fit-natural{position:static;width:max-content;margin:0 auto;transform-origin:top center}
.pl-ctxmenu{position:fixed;z-index:60;min-width:170px;padding:5px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.pl-ctxmenu button{display:flex;width:100%;align-items:center;gap:6px;border:0;background:none;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);padding:7px 9px;border-radius:6px;cursor:pointer;text-align:left}
.pl-ctxmenu button:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.pl-ws-sort{display:inline-flex;align-items:center;gap:2px}
.pl-ws-sortbtn{border:1px solid transparent;background:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);padding:2px 7px;border-radius:6px;cursor:pointer}
.pl-ws-sortbtn.on{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-pane[hidden]{display:none}
.pl-desc{white-space:pre-wrap;word-break:break-word;margin:0 0 12px;font-size:var(--pl-font-sm);line-height:1.65;color:var(--dsw-alias-label-primary)}
.pl-desc.clamp{display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden}
.pl-desc-toggle{margin:-6px 0 10px;background:none;border:0;padding:0;color:var(--dsw-alias-brand-primary);cursor:pointer;font-size:var(--pl-font-xs)}
.pl-dyn{display:flex;flex-direction:column;gap:2px}
.pl-dyn-row{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-dyn-ev{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* U5：动态行末尾时间不被长事件文本挤压：固定占位、右对齐、不换行。 */
.pl-dyn-row .pl-time{flex:0 0 auto;min-width:56px;text-align:right;white-space:nowrap}
/* D6：未知事件码降级为等宽小字。 */
.pl-dyn-code{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
@media (prefers-reduced-motion: reduce){.pl-drawer-panel{animation:none}}
.pl-drawer-close{position:absolute;top:10px;right:12px;width:28px;height:28px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:var(--pl-font-lg)}
.pl-drawer-close:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.pl-drawer-panel h2{margin:0 0 2px;font-size:var(--pl-font-xl);padding-right:34px}
.pl-dsec{margin:14px 0 var(--pl-space-2);font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);font-weight:650;letter-spacing:.03em}
.pl-chip-row{display:flex;flex-wrap:wrap;gap:5px}
.pl-chip-node{display:inline-flex;align-items:center;gap:var(--pl-space-1);height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-chip-node .no{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}
.pl-chip-node.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.pl-chip-node.blocked{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent)}
.pl-tl{display:flex;flex-direction:column}
.pl-tl-row{display:flex;align-items:center;gap:var(--pl-space-2);padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-tl-row:last-child{border-bottom:0}
.pl-tl-row .ev{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.pl-tl-row.done .ev{color:var(--dsw-alias-state-success-primary)}
.pl-tl-row.running .ev{color:var(--dsw-alias-brand-primary)}
.pl-tl-row.blocked .ev{color:var(--dsw-alias-state-warn-primary)}
.pl-tl-row .ev{color:var(--dsw-alias-label-secondary)}
.pl-snap-note{margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-modal{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center;z-index:40}
.pl-modal-panel{width:min(440px,calc(var(--pl-ov-w,100vw) - 40px));background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-modal-panel h2{margin:0 0 var(--pl-space-3);font-size:var(--pl-font-lg)}
/* 插件页面内弹框变体（Agent 选择，spec §8.2.4）：absolute 覆盖最近的已定位祖先
   （.pl-root 与 .pl-wf-editor 都声明了 position:relative），遮罩与面板只盖插件页面，
   不压暗/不拦截 DSH 其它区域；编辑器全屏态 .pl-wf-editor.fs 自身是 position:fixed，
   弹框挂在它里面自然覆盖视口。 */
.pl-modal.pl-modal-scope{position:fixed;inset:auto;z-index:60}
.pl-modal.pl-modal-scope .pl-modal-panel{width:min(440px,calc(100% - 32px));max-height:min(78%,560px);display:flex;flex-direction:column;overflow:hidden}
.pl-modal.pl-modal-scope .pl-wf-agentsel-list{max-height:none;flex:1 1 auto;min-height:0}
/* 配置技能弹框（Agent 编辑页与工作流节点属性共用）：两栏 ＋ 宽面板。 */
.pl-modal.pl-modal-scope .pl-modal-panel.pl-modal-wide{width:min(920px,calc(100% - 24px));max-height:min(88%,760px)}
.pl-modal-panel.pl-modal-wide{display:flex;flex-direction:column;overflow:hidden}
.pl-field-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-field-head label{margin:0}
.pl-skill-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:var(--pl-space-3);flex:1 1 auto;min-height:0;overflow:auto;margin-bottom:var(--pl-space-3)}
.pl-skill-col{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px;background:var(--dsw-alias-bg-layer-2)}
.pl-skill-col-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-skill-col-head h3{margin:0;font-size:var(--pl-font-sm)}
.pl-skill-col > .pl-muted{font-size:var(--pl-font-xs);line-height:1.5}
.pl-skill-list{display:flex;flex-direction:column;gap:6px;overflow:auto;min-height:0}
.pl-skill-row{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}
.pl-skill-row.own{align-items:center}
.pl-skill-row-main{min-width:0;flex:1 1 auto}
.pl-skill-name{display:flex;align-items:center;gap:6px;font-size:var(--pl-font-sm);font-weight:600;word-break:break-all}
.pl-skill-desc{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45;margin-top:2px}
.pl-skill-tag{font-size:var(--pl-font-micro);font-weight:600;border-radius:999px;padding:0 6px;line-height:16px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);flex:none}
.pl-skill-tag.own{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-skill-row-acts{display:flex;gap:4px;flex:none}
.pl-skill-editor{display:flex;flex-direction:column;gap:8px;min-height:0}
.pl-skill-editor-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-skill-editor-head h3{margin:0;font-size:var(--pl-font-sm)}
.pl-skill-meta{display:grid;gap:2px;font-size:var(--pl-font-xs)}
.pl-skill-kv{display:flex;gap:8px}
.pl-skill-kv span{color:var(--dsw-alias-label-secondary);flex:none}
.pl-skill-files{display:flex;flex-direction:column;gap:8px;max-height:220px;overflow:auto}
.pl-skill-file{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);padding:6px}
.pl-skill-file-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.pl-skill-file-head code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);word-break:break-all}
.pl-skill-file-body{width:100%;min-height:96px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);resize:vertical}
.pl-skill-addfile{display:flex;gap:6px;align-items:center}
.pl-skill-addfile .pl-input{flex:1 1 auto}
/* ---------- Markdown 渲染面（.pl-md）：全部走令牌，禁止硬编码色值 ---------- */
.pl-md{font-size:var(--pl-font-sm);line-height:1.6;color:var(--dsw-alias-label-primary);white-space:normal;word-break:break-word;min-width:0}
.pl-md > :first-child{margin-top:0}
.pl-md > :last-child{margin-bottom:0}
.pl-md p{margin:0 0 8px}
.pl-md ul,.pl-md ol{margin:0 0 8px;padding-left:20px}
.pl-md li{margin:0 0 4px}
.pl-md h1{margin:14px 0 8px;font-size:var(--pl-font-lg);font-weight:600;line-height:1.3}
.pl-md h2{margin:12px 0 8px;font-size:var(--pl-font-md);font-weight:600;line-height:1.3}
.pl-md h3{margin:10px 0 6px;font-size:var(--pl-font-sm);font-weight:600;line-height:1.3}
.pl-md h4{margin:8px 0 6px;font-size:var(--pl-font-sm);font-weight:600}
.pl-md blockquote{margin:0 0 8px;padding:4px 12px;border-left:3px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.pl-md pre{margin:0 0 8px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.5}
.pl-md code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);background:var(--dsw-alias-bg-layer-2);border-radius:4px;padding:1px 5px}
.pl-md pre code{background:transparent;padding:0}
.pl-md table{border-collapse:collapse;margin:0 0 8px;font-size:var(--pl-font-xs);max-width:100%;display:block;overflow:auto}
.pl-md th,.pl-md td{border:1px solid var(--dsw-alias-border-l1);padding:4px 8px;text-align:left}
.pl-md th{background:var(--dsw-alias-bg-layer-2);font-weight:600}
.pl-md hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:12px 0}
.pl-md a{color:var(--dsw-alias-brand-primary)}
.pl-md strong{font-weight:600}
/* ---------- 提示词内联字段（.pl-pf）与编辑弹框（.pl-pe-*） ---------- */
.pl-pf{display:flex;flex-direction:column;gap:0}
.pl-pf-preview{overflow:auto;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.pl-pf-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
.pl-pe-mask{position:fixed;z-index:92;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center}
.pl-pe-panel{width:75%;height:75%;min-width:320px;min-height:240px;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-pe-head{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-pe-head h2{margin:0;font-size:var(--pl-font-md)}
.pl-pe-head-acts{display:flex;align-items:center;gap:8px}
.pl-pe-body{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr}
.pl-pe-pane{display:flex;flex-direction:column;min-width:0;min-height:0}
.pl-pe-pane + .pl-pe-pane{border-left:1px solid var(--dsw-alias-border-l1)}
.pl-pe-pane-head{padding:8px 14px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-pe-raw,.pl-pe-input{flex:1 1 auto;min-height:0;overflow:auto;margin:0;padding:12px 14px;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;white-space:pre;word-break:normal;resize:none}
.pl-pe-empty{padding:12px 14px}
/* ---------- 行级 diff 对照（2026-12-10 Geeson）：左原值红删、右编辑绿增，整行着色 ----------
   右侧要能继续编辑，所以用「透明背景 textarea + 背后行底色层」：两层字体、字号、
   行高与内边距完全一致，且都禁用软换行（wrap=off / white-space:pre），一行文本
   精确对应一行底色，纵向滚动时靠 onScroll 平移底色层。 */
.pl-pe-rawlane{flex:1 1 auto;min-height:0;overflow:auto;padding:12px 14px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55}
.pl-pe-edit{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;display:flex}
.pl-pe-lines{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.pl-pe-lines-inner{padding:12px 14px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;will-change:transform}
.pl-diff-row{height:1.55em;white-space:pre;overflow:hidden;color:transparent}
.pl-pe-rawlane .pl-diff-row{color:var(--dsw-alias-label-primary);width:max-content;min-width:100%;padding-right:2px}
.pl-diff-row.add{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 20%,transparent);border-radius:3px}
.pl-diff-row.del{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 20%,transparent);border-radius:3px}
.pl-pe-input{position:relative;z-index:1}
/* 行高必须逐像素一致：宿主浮层有 .pl-overlay-host textarea{font:inherit;font-size:var(--pl-font-sm)}
   （特异性 0,1,1），会盖掉单类的 .pl-pe-input，让 textarea 行高与底色行高差一截，
   几十行后整片红绿块错位。这里用 0,2,0 选择器把三层（左原文、右底色、右输入）钉死。 */
.pl-root .pl-pe-rawlane,.pl-overlay-host .pl-pe-rawlane,
.pl-root .pl-pe-lines-inner,.pl-overlay-host .pl-pe-lines-inner,
.pl-root .pl-pe-input,.pl-overlay-host .pl-pe-input{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;letter-spacing:0;word-spacing:0}
/* WS 三段拼装预览：Markdown 化后沿用原 .pl-ws-pre 的外框与滚动上限 */
.pl-ws-preview-md{white-space:normal;margin:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);max-height:320px;overflow:auto;min-width:0}
.pl-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}
.pl-field > label{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-field .pl-input,.pl-field .pl-select{height:30px;font-size:var(--pl-font-sm);width:100%}
.pl-field .pl-textarea{margin-top:0;min-height:60px}
.pl-input{height:28px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:0;outline:none}
.pl-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-input.grow{flex:1}
.pl-select{height:25px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);padding:0 var(--pl-space-1);max-width:220px}
.pl-textarea{width:100%;min-height:44px;margin-top:6px;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);line-height:var(--pl-line-height);resize:vertical;outline:none}
.pl-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-edit-actions{display:flex;align-items:center;gap:6px;margin-top:var(--pl-space-3)}
.pl-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);border-radius:10px;padding:var(--pl-space-3) 14px;font-size:var(--pl-font-md)}
.pl-fresh{display:flex;align-items:center;gap:var(--pl-space-2);flex:none;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-radius:10px;font-size:var(--pl-font-sm);margin-bottom:10px}
.pl-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:120;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-radius:9px;padding:9px 14px;font-size:var(--pl-font-sm);box-shadow:0 8px 24px rgba(0,0,0,.15);max-width:min(520px,80vw);text-align:center}
.pl-toast.error{background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base)}
.pl-theme-btn{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;flex:none;cursor:pointer}
.pl-theme-btn:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
/* 第 10 轮：顶栏只显示图标；窄屏 ⋯ 菜单项需要可读文字，复用同一图标 + 文字。 */
.pl-theme-btn .t{display:none;overflow:hidden;text-overflow:ellipsis}
.pl-menu .pl-theme-btn .t{display:inline}
.pl-theme-btn svg{flex:none}
/* 显式选过亮/暗（非 auto）时用主色描边标出「插件主题已被手动接管」。 */
.pl-theme-btn.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}
/* 2026-12-10：闸门卡样式重做——只用 --dsw-* / --pl-* 令牌，不写死颜色；
   按钮沿用 pl-button 类名体系；窄容器（侧栏 ≈320px）不溢出、不挤压：
   max-width 100% + flex-wrap + 目标列表/文案可换行。 */
.pl-gate-card{box-sizing:border-box;width:100%;max-width:560px;padding:var(--pl-space-4) 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);min-width:0}
.pl-gate-card h3{margin:0 0 6px;font-size:var(--pl-font-lg);color:var(--dsw-alias-label-primary);word-break:break-word}
.pl-gate-card p{margin:0 0 var(--pl-space-3);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height);word-break:break-word}
.pl-gate-card .pl-gate-summary{margin:0 0 var(--pl-space-3);min-width:0}
.pl-gate-card .pl-gate-actions{display:flex;gap:var(--pl-space-2);flex-wrap:wrap}
.pl-gate-card .pl-gate-actions .pl-button{min-width:0}
.pl-gate-targets{display:flex;flex-direction:column;align-items:stretch;gap:var(--pl-space-2);margin-top:var(--pl-space-2);min-width:0}
.pl-gate-targets .pl-button{justify-content:flex-start;text-align:left;overflow-wrap:anywhere}
.pl-gate-hint{margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:var(--pl-line-height)}
.pl-gate-result{margin-top:var(--pl-space-2);color:var(--dsw-alias-state-success-primary);font-size:var(--pl-font-xs);word-break:break-word}
.pl-gate-result.error{color:var(--dsw-alias-state-error-primary)}
.pl-gate-decision{margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-avatar{width:18px;height:18px;min-width:18px;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center;color:var(--dsw-alias-bg-base);font-family:-apple-system,sans-serif;font-size:var(--pl-font-micro);font-weight:700;flex:none;background:var(--dsw-alias-label-secondary)}
.pl-avatar img{width:100%;height:100%;display:block}
.pl-avatar-fallback{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-avatar.big{width:38px;height:38px;font-size:var(--pl-font-lg);border-radius:9px}
.pl-agent{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:14px}
.pl-agent .top{display:flex;align-items:center;gap:10px}
.pl-agent .top .meta{min-width:0}
.pl-agent h3{margin:0;font-size:var(--pl-font-lg);display:flex;align-items:center;gap:6px}
.pl-agent .role{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-top:1px}
.pl-agent p{margin:10px 0 0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-agent .skills{display:flex;flex-wrap:wrap;gap:var(--pl-space-1);margin-top:9px}
.pl-agent .skills span{font-size:var(--pl-font-micro);border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px;color:var(--dsw-alias-label-secondary)}
.pl-agent .acts{display:flex;gap:6px;margin-top:10px;justify-content:flex-end;flex-wrap:wrap}
.pl-tree{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);padding:10px var(--pl-space-3);margin-bottom:14px;font-size:var(--pl-font-sm)}
.pl-tree h4{margin:0 0 var(--pl-space-2);font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);font-weight:600;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4}
.pl-tree-row{display:flex;align-items:center;gap:var(--pl-space-2);padding:var(--pl-space-1) 0 var(--pl-space-1) 0;min-width:0}
.pl-tree-row.child{padding-left:var(--pl-space-5)}
.pl-guide{display:flex;flex-direction:column;gap:6px;padding:6px 0 2px}
.pl-guide-card{display:flex;align-items:center;gap:10px;max-width:560px;padding:8px 10px 8px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);border-left:3px solid var(--dsw-alias-state-warn-primary);border-radius:12px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 1px 3px rgba(0,0,0,.06);min-width:0}
.pl-guide-card .pl-button{flex:none;white-space:nowrap}
.pl-guide-card .pl-badge{white-space:nowrap}
.pl-guide-tx{flex:1 1 auto;min-width:0;overflow:hidden}
.pl-guide-tx .l{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-guide-tx .s{color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-xs);font-weight:600}
.pl-modal.pl-modal-dp{position:fixed;inset:0;z-index:90;display:grid;place-items:center}
.pl-dp-panel,.pl-dp-panel *{box-sizing:border-box}
.pl-dp-panel{width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px 18px;box-shadow:0 18px 48px rgba(0,0,0,.22)}
.pl-dp-panel.wide{width:min(820px,calc(100vw - 32px))}
.pl-dp-head{display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.pl-dp-title{font-weight:650;font-size:var(--pl-font-lg)}
.pl-dp-sub{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}
.pl-dp-body{display:flex;flex-direction:column;gap:10px;min-width:0}
.pl-dp-flow{display:flex;align-items:center;flex-wrap:wrap;gap:2px 0;margin-bottom:4px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-dp-flow .st{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.pl-dp-flow .st i{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-border-l2);font-style:normal}
.pl-dp-flow .st.done i,.pl-dp-flow .st.cur i{background:var(--dsw-alias-brand-primary)}
.pl-dp-flow .st.cur{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-dp-flow .ln{flex:1;min-width:12px;height:2px;background:var(--dsw-alias-border-l2);margin:0 6px}
.pl-dp-flow .ln.done{background:var(--dsw-alias-brand-primary)}
.pl-dp-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px}
.pl-dp-panel:not(.wide) .pl-dp-grid{grid-template-columns:1fr}
@media (max-width:640px){.pl-dp-grid{grid-template-columns:1fr}}
.pl-dp-sec{font-size:var(--pl-font-xs);font-weight:700;color:var(--dsw-alias-label-secondary);margin-top:4px}
.pl-dp-verdict,.pl-dp-check{background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:8px 12px;margin-top:6px;overflow-wrap:anywhere}
.pl-dp-links{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.pl-dp-opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px 12px;margin-top:6px;cursor:pointer}
.pl-dp-opt:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-dp-opt.on{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-dp-opt .dot{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);margin-top:4px;flex:none}
.pl-dp-opt.on .dot{border:4px solid var(--dsw-alias-brand-primary)}
.pl-dp-opt .tx{display:flex;flex-direction:column;min-width:0}
.pl-dp-opt .d{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-dp-dest{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:var(--pl-font-sm)}
.pl-dp-dest.one{color:var(--dsw-alias-state-warn-primary);font-weight:600}
.pl-dp-text{width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:8px 12px;font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);resize:vertical;margin-top:8px}
.pl-dp-bar{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.pl-dp-bar .pl-button.warn{background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base)}
.pl-dp-error{color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-sm)}
.pl-dp-done{color:var(--dsw-alias-state-success-primary);font-weight:600;font-size:var(--pl-font-sm)}
.pl-dp-history{margin-top:12px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px}
.pl-dp-history .h{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:var(--pl-font-sm)}
.pl-dp-meta{display:flex;gap:8px;align-items:center;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}
.pl-dp-bg{background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:10px 12px;white-space:pre-wrap;overflow-wrap:anywhere}
.pl-inbox-q.as-btn{border:0;background:transparent;padding:0;text-align:left;cursor:pointer;font:inherit;width:100%}
.pl-inbox-q.as-btn:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline}

.pl-tree-row .pl-badge{flex:none;min-width:24px;justify-content:center}
.pl-tree-node{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tree-row .pl-chip.mono{font-family:var(--pl-font-mono,monospace);font-size:var(--pl-font-xs)}
.pl-tree-row .pl-tree-pi{flex:none;width:16px;height:16px;border-radius:5px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);display:grid;place-items:center;font-size:var(--pl-font-xs);font-weight:800}
.pl-tree-row .pl-tree-fold{flex:none;margin-left:-6px;display:grid;place-items:center;width:16px;height:16px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px}
.pl-tree-row .pl-tree-fold:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-tree-fold.ph{visibility:hidden}
.pl-tree-group > button{max-width:100%;min-width:0}
.pl-tree-group > button .pl-tree-group-t{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.pl-tree-row .pl-sbadge{margin-left:2px}
.pl-tree-row .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tree-row .s{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex:none}
.pl-global-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:var(--pl-space-3)}
.pl-global-card{padding:14px}
.pl-global-card h3{margin:0 0 10px;font-size:var(--pl-font-md)}
/* WS 设置页布局（§6.30 重构）：一级菜单（.pl-ws-menu）＋ 右侧单栏正文（.pl-ws-stage）；
   宽面板左右分栏（168px 竖向菜单 ＋ 正文），窄面板顶部吸顶横向菜单栏 ＋ 正文；
   卡片间距统一 --pl-space-3，严格分离输入项与只读信息展示。 */
.pl-page-settings{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;min-height:0;overflow:auto}
.pl-page-settings .pl-card{min-width:0}
.pl-ws-shell{display:grid;grid-template-columns:168px minmax(0,1fr);gap:var(--pl-space-4);align-items:start;min-width:0}
.pl-ws-menu{display:flex;flex-direction:column;gap:4px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);min-width:0}
.pl-ws-menu button{display:flex;align-items:center;gap:8px;width:100%;border:0;border-left:3px solid transparent;border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-sm);padding:8px 10px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-ws-menu button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-ws-menu button.on{border-left-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-root.narrow .pl-ws-shell{display:flex;flex-direction:column;gap:var(--pl-space-3)}
.pl-root.narrow .pl-ws-menu{position:sticky;top:0;z-index:6;flex-direction:row;width:100%;overflow-x:auto;scrollbar-width:none;padding:4px;background:var(--dsw-alias-bg-base);border-radius:var(--pl-radius-2)}
.pl-root.narrow .pl-ws-menu::-webkit-scrollbar{display:none}
.pl-root.narrow .pl-ws-menu button{width:auto;flex:none;border-left:0;padding:5px 10px;font-size:var(--pl-font-xs)}
.pl-ws-stage{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;width:100%}
.pl-ws-panel{padding:16px 18px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-1);min-width:0}
.pl-ws-panel h3{margin:0 0 4px;font-size:var(--pl-font-lg);font-weight:650;color:var(--dsw-alias-label-primary)}
.pl-ws-desc{margin:0 0 12px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.5}
.pl-ws-subhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 8px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary)}
.pl-ws-hint-banner{padding:8px 11px;margin:0 0 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}
.pl-ws-actions{display:flex;justify-content:flex-end;align-items:center;gap:var(--pl-space-2);margin-top:10px;flex-wrap:wrap;min-width:0}
.pl-ws-meta-row{display:flex;justify-content:space-between;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-top:10px;min-width:0}
.pl-ws-preview-bar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:var(--pl-space-2);align-items:end;min-width:0}
.pl-root.narrow .pl-ws-preview-bar{grid-template-columns:1fr}
.pl-ws-preview-bar .pl-field{margin-bottom:0;min-width:0}
.pl-ws-pre-wrap{margin-top:12px;min-width:0}
.pl-ws-pre-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-ws-pre{white-space:pre-wrap;margin:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);max-height:320px;overflow:auto;min-width:0}
.pl-ws-pre-empty{margin:12px 0 0;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);text-align:center}
.pl-ws-setting-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0;flex-wrap:wrap}
.pl-ws-setting-row:first-of-type{padding-top:4px}
.pl-ws-setting-row:last-child{border-bottom:0;padding-bottom:0}
.pl-ws-setting-meta{flex:1 1 200px;min-width:0}
.pl-ws-setting-meta .lbl{font-size:var(--pl-font-sm);font-weight:600;color:var(--dsw-alias-label-primary)}
.pl-ws-setting-meta .sub{margin-top:2px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45}
.pl-ws-setting-ctl{display:flex;align-items:center;gap:8px;flex:none;min-width:0;max-width:100%}
.pl-ws-owner-bar{display:flex;align-items:center;gap:var(--pl-space-2);min-width:0;flex-wrap:wrap}
.pl-ws-owner-bar .pl-select{flex:1 1 200px;min-width:0;max-width:320px;height:30px}
.pl-ws-colwrap{position:relative;max-width:100%;min-width:0}
.pl-ws-collist{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;min-width:0}
.pl-ws-colitem{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);font-size:var(--pl-font-sm);min-width:0}
.pl-ws-colitem.over{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}
.pl-ws-colitem.dragging{opacity:.5}
.pl-ws-colitem input{flex:none;accent-color:var(--dsw-alias-brand-primary)}
.pl-ws-colitem label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.pl-ws-colitem input:disabled + label{cursor:default;color:var(--dsw-alias-label-secondary)}
.pl-ws-colitem .req{flex:none;font-size:var(--pl-font-micro);padding:0 5px;height:16px;display:inline-flex;align-items:center;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.pl-ws-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--pl-space-2);min-width:0}
.pl-root.narrow .pl-ws-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.pl-ws-stat{padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:2px;min-width:0}
.pl-ws-stat .v{font-size:var(--pl-font-xl);font-weight:750;font-family:ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-primary);line-height:1.2}
.pl-ws-stat .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-page-settings .pl-field{min-width:0}
.pl-page-settings .pl-select{max-width:100%;width:100%}
.pl-page-settings .pl-kv{min-width:0}
.pl-page-settings .pl-kv code{min-width:0;flex:1;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* 任务目录行（§6.30.5 R1）：编号胶囊｜标题（省略）｜状态（胶囊，不折行），路径按钮独占下一行撑满省略。 */
.pl-taskdirs-list{display:flex;flex-direction:column;min-width:0;max-height:260px;overflow-y:auto;margin-top:6px}
.pl-taskdirs-row{display:flex;align-items:center;flex-wrap:wrap;gap:var(--pl-space-2);min-width:0;padding:7px 0;border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs)}
.pl-taskdirs-row:first-child{border-top:0}
.pl-taskdirs-title{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:550;color:var(--dsw-alias-label-primary)}
.pl-taskdirs-status{flex:none;display:inline-flex;align-items:center;height:18px;padding:0 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);white-space:nowrap}
.pl-taskdirs-row .pl-taskdirs-path{flex-basis:100%;width:100%;min-width:0;display:block;text-align:left;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.pl-taskdirs-row .pl-taskdirs-path:hover{color:var(--dsw-alias-brand-primary)}
.pl-taskdirs-row .pl-taskdirs-path.pl-taskdirs-missing{cursor:default}
.pl-kv{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-kv:last-child{border-bottom:0}
.pl-kv span{color:var(--dsw-alias-label-secondary)}
.pl-kv strong,.pl-kv code{font-size:var(--pl-font-xs);font-weight:550;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-kv code{font-family:ui-monospace,Menlo,monospace}
.pl-ws-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-ws-row:last-child{border-bottom:0}
.pl-ws-row strong{font-size:var(--pl-font-sm)}
.pl-mono{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-global-note{margin-top:14px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.6}
.pl-section-head{display:flex;align-items:center;gap:10px;margin:18px 0 10px;flex-wrap:wrap}
.pl-section-head h2{margin:0;font-size:var(--pl-font-lg)}
.pl-section-head .pl-muted{font-size:var(--pl-font-sm)}
.pl-instances{margin-top:18px}
.pl-instances-head{display:flex;align-items:baseline;gap:var(--pl-space-2);margin-bottom:var(--pl-space-2);font-size:var(--pl-font-md)}
.pl-instances-head .pl-muted{font-size:var(--pl-font-xs)}
.pl-instance-row{display:grid;grid-template-columns:46px minmax(140px,1fr) minmax(100px,180px) 80px 120px;gap:var(--pl-space-2);align-items:center;padding:var(--pl-space-2) var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);white-space:nowrap;overflow:hidden}
.pl-instance-row:last-child{border-bottom:0}
.pl-head-btn{height:26px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-head-btn:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-rt-title{display:inline-flex;align-items:center;gap:5px;font-size:var(--pl-font-sm);font-weight:650}
.pl-rt-title svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pl-root.compact{padding:14px var(--pl-space-3) 28px}
.pl-root.compact .pl-head{gap:var(--pl-space-2);margin-bottom:10px}
.pl-root.compact .pl-brand p{display:none}
/* G3：narrow 档页头只留图标；wide 档「图标 + PiLine」。 */
.pl-root.compact .pl-brand h1{display:none}
.pl-root.compact .pl-workspace{display:none}
.pl-root.compact .pl-toolbar{gap:5px}
.pl-root.compact .pl-toolbar .pl-button{padding:0 7px}
.pl-root.compact .pl-button.primary{padding:0 var(--pl-space-2)}
.pl-root.compact .pl-table th,.pl-root.compact .pl-table td{padding-left:7px;padding-right:7px}
.pl-root.compact .pl-task td{padding-left:var(--pl-space-4)}
.pl-root.compact .pl-node td{padding-left:30px}
.pl-root.compact .pl-workflow-link{display:none}
.pl-workflow-link{flex:none;margin-left:auto;height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);background:transparent;color:var(--dsw-alias-brand-primary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-workflow-link:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-root.compact .pl-instance-row{grid-template-columns:40px minmax(120px,1fr) 70px}
/* WT 左右两栏（§6.2）：左任务区弹性、右 Agent 树列。宽屏展开 500px、
   折叠 32px 竖条；窄屏竖条点击后以 fixed 覆盖层滑入（不挤压任务表）。
   两栏各自滚动：高度由 TaskWorkspace 按 .pl-root 可见矩形实测后内联写入。 */
.pl-task-layout{display:flex;gap:var(--pl-space-4);align-items:stretch;min-height:0}
.pl-task-main{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0;overflow:auto}
.pl-task-main .pl-tv{display:flex;flex-direction:column;flex:1;min-height:0}
/* T1（硬故障修复）：组与工具条等不再被 flex 压缩（flex-shrink:1 曾把超 803px 的组压扁并裁卡）；
   内容自然堆叠撑开 scrollHeight，滚动交给 .pl-task-main。 */
.pl-task-main .pl-tv > *{flex:0 0 auto}
.pl-tree-row[role=button]{cursor:pointer;border-radius:7px;padding:5px 6px}
.pl-tree-row[role=button]:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-root.narrow .pl-canvas-split{flex-direction:column;min-height:0}
/* 窄屏编辑器重排（与任务页同标准）：画布优先且限高 46vh，Inspector 紧随其后
   （点选节点后属性面板一眼可达，不必翻过整幅画布）， */
.pl-root.narrow .pl-canvas-main{order:1;flex:none;max-height:46vh}
.pl-root.narrow .pl-canvas-main .pl-canvas-wrap{min-height:0}
.pl-root.narrow .pl-inspector{order:2;width:100%;max-height:40vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0}
/* agent groups + in-page detail (spec §6), human-gate bell (spec §8) */
.pl-section-label{margin:var(--pl-space-4) 0 var(--pl-space-2);font-size:var(--pl-font-sm);font-weight:650;letter-spacing:.03em;color:var(--dsw-alias-label-secondary)}
.pl-section-label .pl-muted{font-weight:400;letter-spacing:0;margin-left:6px}
.pl-agent.click{cursor:pointer}
.pl-agent.click:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-agent.readonly{background:var(--dsw-alias-bg-layer-2);opacity:.92}
.pl-skill-chip{display:inline-flex;align-items:center;gap:var(--pl-space-1);font-size:var(--pl-font-xs);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);padding:2px 6px;color:var(--dsw-alias-label-secondary)}
.pl-skill-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:0;line-height:1}
.pl-skill-chip button:hover{color:var(--dsw-alias-state-error-primary)}
@media(max-width:800px){.pl-root{padding:var(--pl-space-4) 14px 36px}.pl-table th,.pl-table td{padding-left:var(--pl-space-2);padding-right:var(--pl-space-2)}.pl-task td{padding-left:var(--pl-space-4)}.pl-node td{padding-left:32px}.pl-canvas-split{flex-direction:column}.pl-inspector{width:100%;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}}
/* ---------- B：panel entry chips + ＋ menu ---------- */
.pl-tools{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap}
.pl-vdiv{width:1px;height:16px;background:var(--dsw-alias-border-l1);flex:none;margin:0 3px}
.pl-tools .pl-button.ghost{border-color:var(--dsw-alias-border-l1)}
/* 窄头 ⋯ 菜单里主题按钮变成一整行菜单项（.pl-menu button 的排版接管），
   只补上下留白，保持与其它菜单项同宽。 */
.pl-menu .pl-theme-btn{align-self:stretch;margin:2px 0 6px;justify-content:flex-start}
.pl-owner-name{min-width:44px}
.pl-n td .pl-badge{display:none}
.pl-owner-avatar,.pl-owner-mark-avatar{display:inline-flex;flex:none}
.pl-owner-mark{display:inline-flex;align-items:center;gap:5px;flex:none;min-width:18px}
.pl-m td .pl-owner-avatar,.pl-n td .pl-owner-avatar{display:none}
/* D2/D5：相对短格式已废除，列表时间一律绝对时间（.pl-time）。 */
/* D1：树空态与同高撑满 */
.pl-tree-empty{padding:var(--pl-space-4) var(--pl-space-2);text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-tree-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-md);margin-bottom:var(--pl-space-1)}
.pl-task-main .pl-card{flex:none}
/* D2：行内操作按钮不被压缩省略；节点名可收缩省略 */
.pl-flex > button{flex:none}
.pl-node-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* D3：画布节点内容收进卡片，不越界 */
.pl-gnode{overflow:hidden}
.pl-gnode .gname{flex-wrap:wrap;white-space:normal;padding-right:20px}
.pl-gnode .gagent{flex-wrap:wrap;row-gap:2px}
.pl-addwrap{position:relative;display:inline-flex}
.pl-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:35;min-width:170px;max-width:min(320px,calc(100vw - 24px));max-height:280px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);padding:var(--pl-space-1);display:flex;flex-direction:column}
.pl-menu button{border:0;background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;padding:7px 10px;border-radius:7px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-menu button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.pl-menu-meta{padding:var(--pl-space-1) 10px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);border-bottom:1px dashed var(--dsw-alias-border-l1);margin-bottom:var(--pl-space-1);white-space:nowrap}
.pl-menu-fixed{position:fixed;z-index:60}
.pl-menu button.danger{color:var(--dsw-alias-state-error-primary)}
.pl-menu button.danger:hover{color:var(--dsw-alias-state-error-primary)}
.pl-entries{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.pl-entry{display:inline-flex;align-items:center;height:26px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-entry.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.pl-entry-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);padding:0 var(--pl-space-1) 0 9px;cursor:pointer;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis}
.pl-entry.on .pl-entry-tab{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-entry-x{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-md);padding:0 7px;cursor:pointer;line-height:1}
.pl-entry-x:hover{color:var(--dsw-alias-state-error-primary)}
/* ---------- WT（§6.3–§6.5/§6.9）：工具条 / 6 列表 + 节点子行 / 窄屏卡片 / Zen ---------- */
.pl-task-toolbar{position:sticky;top:0;z-index:7;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:8px;padding:4px 0 8px;background:var(--dsw-alias-bg-base)}
.pl-seg button:disabled{opacity:.45;cursor:not-allowed}
.pl-task-search{flex:1 1 auto;min-width:0;width:100%}
.pl-task-search:disabled{opacity:.45}
.pl-task-searchrow{display:flex;margin-bottom:8px}
.pl-notice{display:flex;align-items:center;gap:var(--pl-space-2);width:100%;margin-bottom:8px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));border-radius:var(--pl-radius-2);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font-family:inherit;text-align:left;cursor:pointer}
.pl-inbox{margin-bottom:10px;max-width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-inbox-head{display:flex;align-items:center;gap:var(--pl-space-2);padding:7px var(--pl-space-3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:650;font-size:var(--pl-font-sm)}
.pl-inbox-badge{display:inline-grid;place-items:center;flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}
.pl-tab-badge{display:inline-grid;place-items:center;flex:none;min-width:16px;height:16px;margin-left:6px;padding:0 4px;border-radius:8px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}
.pl-inbox-row{display:flex;flex-direction:column;align-items:stretch;gap:6px;min-width:0;padding:8px var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-family:inherit}
.pl-inbox-row:last-child{border-bottom:0}
button.pl-inbox-row{width:100%;border-left:0;border-right:0;border-top:0;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
button.pl-inbox-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.pl-inbox-title{display:flex;align-items:center;gap:var(--pl-space-2);min-width:0;max-width:100%}
.pl-inbox-title .pl-inbox-q{flex:1 1 auto}
.pl-inbox-node{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-inbox-meta{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-inbox-q{display:block;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:var(--pl-font-md);color:var(--dsw-alias-label-primary)}
.pl-inbox-row > .pl-inbox-q{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word}
.pl-inbox-expired{display:inline-flex;align-items:center;flex:none;height:16px;padding:0 5px;border-radius:4px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro);font-weight:650}
.pl-inbox-opts{display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-width:0;max-width:100%}
.pl-inbox-actions{display:flex;gap:6px;align-items:center;width:100%;min-width:0}
.pl-inbox-actions .pl-button{flex:none}
.pl-inbox-text{flex:1 1 120px;min-width:0;height:26px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm)}
.pl-notice:hover{border-color:var(--dsw-alias-state-warn-primary)}
.pl-notice .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-warn-primary);flex:none}
.pl-notice .sep{color:var(--dsw-alias-label-secondary)}
.pl-notice-part{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;padding:0;color:inherit;font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-notice-part:hover{color:var(--dsw-alias-state-warn-primary)}
/* 9 列任务表（§6.10）：列由 state.taskColumns 决定；行首折叠图标列固定、不参与列配置。 */
.pl-ttable{width:100%;min-width:0;border-collapse:separate;border-spacing:0;table-layout:fixed}
.pl-ttable th{height:32px;text-align:left;padding:0 var(--pl-space-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}
.pl-ttable td{height:44px;padding:0 var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:var(--pl-font-sm)}
.pl-ttable tbody tr:last-child td{border-bottom:0}
.pl-ttable col.pl-ttc-exp{width:48px}
.pl-ttable col.pl-ttc-id{width:47px}
/* §6.13 T2 修订（Geeson 2026-12-08 第 17 轮补）：编号列保持 78px 宽（4 位编号也放得下，
   实测不截断），改成右对齐并把右侧内边距收到 6px，让编号贴近任务名（间距约 14px）；
   编号增长时向左扩展，不挤压标题。 */
.pl-ttable th.pl-ttc-id,.pl-ttable td.pl-ttc-id{text-align:right;padding-right:6px}
.pl-ttable col.pl-ttc-title{width:auto}
.pl-ttable col.pl-ttc-priority{width:46px}
.pl-ttable col.pl-ttc-module{width:70px}
.pl-ttable col.pl-ttc-stage{width:88px}
.pl-ttable col.pl-ttc-owner{width:88px}
.pl-ttable col.pl-ttc-progress{width:68px}
.pl-ttable col.pl-ttc-updated{width:88px}
.pl-ttable col.pl-ttc-status{width:100px}
/* 层级缩进（§6.11 第三条）：分组行 0 级、任务行 +1 级、环节子行 +2 级；级差固定走 --pl-indent-step。 */
.pl-ttable th.pl-ttc-exp,.pl-ttable td.pl-ttc-exp{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step));padding-right:0}
.pl-tt-title{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;background:none;padding:0;font-family:inherit;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
.pl-tt-title:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
/* 折叠图标（§6.11）：视觉 24px、热区 24×24、hover 有底色；键盘 Enter/Space 由 button 原生支持。 */
.pl-tt-exp{flex:none;width:24px;height:24px;padding:0;display:grid;place-items:center;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;line-height:1;font-size:var(--pl-font-md)}
.pl-tt-exp:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pl-tt-exp:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-tt-exp:disabled{opacity:.35;cursor:default;background:transparent;color:var(--dsw-alias-label-secondary)}
.pl-tt-status{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tt-status .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tt-status.running{color:var(--dsw-alias-brand-primary)}
.pl-tt-status.done{color:var(--dsw-alias-state-success-primary)}
.pl-tt-status.blocked{color:var(--dsw-alias-state-warn-primary)}
/* 编号可点复制（§6.12 S8）：沿用编号徽章观感，去掉按钮默认样式。 */
.pl-id-copy{border:0;cursor:pointer;font-family:ui-monospace,Menlo,monospace}
.pl-id-copy:hover{filter:brightness(1.12)}
.pl-id-copy:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
/* 环节子行：与任务行共用同一套列，每个节点一行、每列一个 <td>（不再自排版、不用 float）。 */
.pl-ttable tr.pl-tsub-row > td.pl-ttc-id{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step))}
.pl-ttable tr.pl-tsub-row > td{height:34px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-ttable tr.pl-tsub-row.on > td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2))}
.pl-ttable tr.pl-tsub-row.dim > td{opacity:.62}
.pl-tsub-no{display:inline-block;min-width:16px;font-family:ui-monospace,Menlo,monospace;font-weight:700;text-align:center}
.pl-tsub-name{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:600}
.pl-tsub-agent{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;padding:0;border:0;border-radius:4px;background:transparent;color:inherit;font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-tsub-agent:hover:not(:disabled){color:var(--dsw-alias-brand-primary)}
.pl-tsub-agent:disabled{cursor:default;color:var(--dsw-alias-label-secondary);opacity:.8}
.pl-tsub-agent .nm2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tsub-agent:hover:not(:disabled) .nm2{text-decoration:underline;text-underline-offset:2px}
/* 分组行左缘：3px 品牌色条 + 5px 内边距 = 正文 8px，与任务行折叠图标相差一个缩进级差。 */
.pl-ttable tr.pl-wf > td{padding-left:5px}
/* 卡片的环节行：一行六栏网格（2026-12-10 D1=A），列配置不作用于卡片（§6.10 R15）。 */
.pl-subrow{display:flex;align-items:center;gap:var(--pl-space-2);height:34px;min-width:0;padding:0 var(--pl-space-2) 0 52px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-subrow.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,transparent)}
.pl-subrow.dim{opacity:.62}
.pl-subrow .no{width:16px;flex:none;text-align:center;font-family:ui-monospace,Menlo,monospace;font-weight:700;color:var(--dsw-alias-label-secondary)}
.pl-subrow .nm{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:600}
.pl-subrow .who{flex:none;display:inline-flex;align-items:center;gap:4px;max-width:120px;min-width:0}
.pl-subrow .who .nm2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-xs)}
.pl-subrow .stt{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:var(--pl-font-xs)}
.pl-subrow .stt.running{color:var(--dsw-alias-brand-primary)}
.pl-subrow .stt.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-subrow .pl-time{flex:none}
.pl-tc-subs{grid-column:1 / -1;grid-row:3;border-top:1px dashed var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);margin:0 -12px -10px;padding:4px 12px 6px 26px;display:flex;flex-direction:column}
.pl-subrow.compact{display:grid;grid-template-columns:16px minmax(0,1fr) 16px minmax(0,96px) 14px minmax(56px,auto);column-gap:6px;align-items:center;height:28px;padding:0;border-bottom:1px dashed var(--dsw-alias-border-l1)}
.pl-subrow.compact:last-child{border-bottom:0}
.pl-subrow.compact .no{width:auto}
.pl-subrow.compact .kind{display:inline-flex;justify-content:center;min-width:0}
.pl-subrow.compact .who{min-width:0;flex-wrap:nowrap}
.pl-subrow.compact .who .pl-avatar{flex:none}
.pl-subrow.compact .stt{justify-self:center}
.pl-subrow.compact .pl-time{justify-self:end;text-align:right;white-space:nowrap}
.pl-kind-badge.icon-only{width:16px;height:16px;padding:0;border:0;gap:0;justify-content:center;background:transparent}
.pl-kind-badge.icon-only svg{width:12px;height:12px}
/* G1（2026-12-08 拍板）narrow 档专属布局（<520，shared/ui-format#taskBreakpoint）：
   列表左右 padding 12→8px、组头与卡片左边缘差 0（组头 3px 色条 + 5px 内边距 = 8px 对齐卡片 8px）、
   工具栏压成一行（D6 图标按钮 + Zen 收成纯图标，title 说明）。 */
.pl-tv.narrow .pl-task-toolbar{flex-wrap:nowrap;gap:5px}
.pl-tv.narrow .pl-task-toolbar .pl-button{padding:0 7px;flex:none}
.pl-tv.narrow .pl-seg{gap:0}
.pl-tv.narrow .pl-seg button{padding:0 7px}
.pl-tv.narrow .pl-zen{padding:0 9px}
.pl-tv.narrow .pl-group-head{padding-left:5px;padding-right:8px}
.pl-tv.narrow .pl-task-card{padding-left:8px;padding-right:8px}
.pl-tv.narrow .pl-tc-subs{margin:0 -8px -7px;padding:4px 8px 6px 22px}
.pl-tv.narrow .pl-notice{padding-left:8px;padding-right:8px}
.pl-tv.narrow .pl-zen-note{padding-left:8px;padding-right:8px}
.pl-tv.narrow .pl-empty{padding-left:8px;padding-right:8px}
/* 列配置浮层（§6.10 R5/R8）：挂在工具条按钮的 .pl-addwrap 内，天然限定 .pl-root。 */
.pl-colpop{position:absolute;top:calc(100% + 6px);z-index:36;width:252px;max-height:min(420px,60vh);overflow:auto;padding:var(--pl-space-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:2px}
.pl-colpop-head{display:flex;align-items:center;gap:6px;padding:2px 4px 6px;margin-bottom:4px;border-bottom:1px dashed var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-colpop-row{display:flex;align-items:center;gap:8px;padding:3px 4px;border-radius:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
.pl-colpop-row.over{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-colpop-row.dragging{opacity:.5}
.pl-colpop-row input{flex:none;accent-color:var(--dsw-alias-brand-primary)}
.pl-colpop-row label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.pl-colpop-row input:disabled + label{cursor:default;color:var(--dsw-alias-label-secondary)}
.pl-colpop-grip{flex:none;width:22px;height:22px;display:grid;place-items:center;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);cursor:grab}
.pl-colpop-grip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-colpop-err{padding:4px;color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-xs)}
.pl-tt-cur{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis}
.pl-tt-cur.running{color:var(--dsw-alias-brand-primary)}
.pl-tt-cur.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-mini.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.pl-mini.primary:hover{color:var(--dsw-alias-bg-base);filter:brightness(.96)}
/* 进度：6px 四态彩条（done 绿 / running 主色 / blocked 琥珀 / todo 灰），
   分段宽度按各态占比；6px 是「一眼看出占比且不压行高」的最小可读厚度。 */
.pl-task-progress{display:flex;flex-direction:column;gap:3px;min-width:0}
.pl-task-progress-bar{display:flex;width:100%;height:6px;border-radius:3px;overflow:hidden;background:var(--dsw-alias-border-l1)}
.pl-task-progress-bar i{display:block;height:100%;flex:none}
.pl-task-progress-bar i.done{background:var(--dsw-alias-state-success-primary)}
.pl-task-progress-bar i.running{background:var(--dsw-alias-brand-primary)}
.pl-task-progress-bar i.blocked{background:var(--dsw-alias-state-warn-primary)}
.pl-task-progress-bar i.todo{background:var(--dsw-alias-border-l2)}
.pl-task-progress-txt{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
/* 状态徽标：行内只出现一次（任务列只放状态图标，不复述文字状态） */
.pl-sbadge{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:5px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);white-space:nowrap}
.pl-sbadge.running{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-sbadge.blocked{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,transparent)}
.pl-sbadge.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-sbadge.todo{color:var(--dsw-alias-label-secondary)}
.pl-sbadge.terminated{color:var(--dsw-alias-label-secondary)}
/* 组头聚合状态 */
.pl-wf .pl-agg{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400;flex:none;white-space:nowrap}
.pl-group-head .pl-wf-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
/* 窄屏三行卡片（<720，实测宽度切换） */
.pl-task-group{margin-bottom:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-group-head{display:flex;align-items:center;gap:7px;width:100%;padding:8px 12px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-md);font-weight:650;text-align:left;cursor:pointer}
.pl-group-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-group-head .pl-agg{margin-left:auto;font-size:var(--pl-font-xs);font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-task-card{display:grid;grid-template-columns:24px minmax(0,1fr) auto minmax(56px,auto);column-gap:6px;row-gap:3px;align-items:center;padding:5px 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pl-task-card:first-of-type{border-top:0}
.pl-task-card:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-tc-exp{grid-column:1;grid-row:1}
.pl-tc-top{display:contents}
.pl-tc-top>*{grid-column:3;grid-row:1}
.pl-tc-top .pl-time{grid-column:4;justify-self:end;text-align:right;white-space:nowrap}
.pl-tc-title{grid-column:2;grid-row:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;background:none;padding:0;font-family:inherit;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
.pl-tc-title:hover{color:var(--dsw-alias-brand-primary)}
.pl-tc-meta{grid-column:2 / span 2;grid-row:2;display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;padding-left:2px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tc-meta .cur{flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pl-tc-prog{grid-column:4;grid-row:2;justify-self:end;white-space:nowrap;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-tc-meta .sep{opacity:.5;flex:none}
.pl-tc-meta .pl-id{flex:none}
/* 右树列（§6.2：展开默认 320、可拖到 240–600；折叠 32） */
.pl-tree-col{width:320px;flex:none;min-height:0;display:flex;position:relative}
/* 拖拽把手：5px 命中带、cursor:col-resize；宽屏落在两栏间隙，覆盖层贴抽屉左缘。
   touch-action:none 让 pointer 拖动在触控板上不被滚动/选中抢走。 */
.pl-tree-grip{position:absolute;top:0;bottom:0;left:-9px;width:5px;z-index:3;cursor:col-resize;touch-action:none;background:transparent}
.pl-tree-grip::after{content:"";position:absolute;left:2px;top:0;bottom:0;width:1px;background:var(--dsw-alias-border-l1);transition:background var(--pl-dur-1)}
.pl-tree-grip:hover::after,.pl-tree-grip.on::after{left:1px;width:3px;border-radius:2px;background:var(--dsw-alias-brand-primary)}
.pl-tree-col .pl-tree{flex:1;min-height:0;overflow:auto;margin:0;padding-bottom:var(--pl-space-5)}
.pl-tree-col .pl-tree h4{padding-right:72px}
.pl-tree-col-body{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.pl-tree-col-head{display:flex;align-items:center;gap:var(--pl-space-2);padding:var(--pl-space-2) var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-tree-collapse{width:24px;min-width:24px;height:22px;padding:0;justify-content:center;font-size:var(--pl-font-md);line-height:1}
.pl-tree-row{position:relative}
/* 悬停浮层：行下方的小矩形卡（两行两列），不覆盖所指向的行本身。 */
.pl-tree-pop{position:absolute;left:20px;top:calc(100% + 2px);z-index:6;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-2);font-size:var(--pl-font-xs);line-height:var(--pl-line-height);pointer-events:none;max-width:calc(100% - 24px)}
.pl-tree-pop .k{color:var(--dsw-alias-label-secondary);white-space:nowrap}
.pl-tree-pop .v{min-width:0;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tree-seg button{padding:2px 3px;font-size:var(--pl-font-xs);gap:1px}
.pl-tree-cnt{margin-left:1px;font-size:var(--pl-font-micro);opacity:.65;font-variant-numeric:tabular-nums}
.pl-tree-rail{width:32px;flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;cursor:pointer}
.pl-tree-rail:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-tree-rail .ic{font-size:var(--pl-font-md);line-height:1}
.pl-tree-rail .lbl{writing-mode:vertical-rl;text-orientation:mixed;letter-spacing:.16em;font-size:var(--pl-font-xs)}
@keyframes plslide{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}}
/* Zen（§6.9）：按任务聚合，只挂 blocked/running 节点 */
.pl-zen-note{padding:8px 12px;margin-bottom:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));border-radius:var(--pl-radius-2);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);font-size:var(--pl-font-sm)}
.pl-zen-task{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);margin-bottom:8px;overflow:hidden}
.pl-zen-task-head{display:flex;align-items:center;gap:7px;width:100%;min-width:0;padding:9px 12px;border:0;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:inherit;text-align:left;cursor:pointer}
.pl-zen-task-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-zen-task-head .t{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-md);font-weight:650}
.pl-zen-task-head .wf{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-zen-node{display:flex;align-items:center;gap:8px;padding:7px 12px 7px 20px;border-top:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-zen-node .nm{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-zen-node .st{flex:none;font-size:var(--pl-font-xs)}
.pl-zen-node .st.running{color:var(--dsw-alias-brand-primary)}
.pl-zen-node .st.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-zen-node .pl-time{flex:none}
/* 新建任务对话框（§6.7）：必填标记与分组工作流下拉 */
.pl-newtask-note{padding:10px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-newtask-actions{display:flex;align-items:center;gap:8px;justify-content:flex-end;margin-top:14px}
.pl-ttable tbody tr.pl-task-row:hover td{background:var(--dsw-alias-bg-layer-2)}
/* F：Agent 树过滤与任务分组 */
/* 筛选条：状态分段＋任务下拉靠左，展开/收起两个图标贴右，单行不换行（2026-12-10 Geeson）。 */
.pl-tree-filters{display:flex;align-items:center;gap:6px;margin-bottom:var(--pl-space-2);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);flex-wrap:nowrap;min-width:0}
.pl-tree-seg{flex:none;min-width:0;gap:0}
.pl-tree-filters-r{display:flex;align-items:center;gap:2px;flex:none;margin-left:auto}
.pl-root .pl-tree-filters .pl-icon-btn{width:22px;height:22px;min-width:22px}
.pl-tree-task{flex:1 1 48px;min-width:44px;max-width:110px;font-size:var(--pl-font-micro);padding-left:2px;padding-right:0}
.pl-tree-group{margin-top:var(--pl-space-2)}
.pl-tree-group > button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;padding:2px 0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-tree-group > button:hover{color:var(--dsw-alias-brand-primary)}
.pl-tree-row.child{padding-left:var(--pl-space-5);border-left:1px solid var(--dsw-alias-border-l1);margin-left:11px}
/* E：抽屉起止 marker 行（淡化）与动作分级 */
.pl-chip-node.marker{opacity:.7;font-size:var(--pl-font-xs)}
.pl-chip-node.marker .no{color:var(--dsw-alias-brand-primary)}
/* ---------- 微交互与状态矩阵（克制） ---------- */
/* 统一过渡：所有按钮/可点行 120ms；focus ring 用 brand 35% 2px */
.pl-root button,.pl-root [role=button]{transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1),box-shadow var(--pl-dur-1),filter var(--pl-dur-1)}
.pl-root button:focus-visible,.pl-root [role=button]:focus-visible,.pl-root input:focus-visible,.pl-root select:focus-visible,.pl-root textarea:focus-visible,.pl-overlay-host button:focus-visible,.pl-overlay-host [role=button]:focus-visible,.pl-overlay-host input:focus-visible,.pl-overlay-host select:focus-visible,.pl-overlay-host textarea:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}
.pl-root button:active:not(:disabled){filter:brightness(.94)}
/* 表格行 hover 统一走 bg-layer-2；选中/展开行保持现有规则 */
.pl-table tbody tr.pl-task:hover td{background:var(--dsw-alias-bg-layer-2)}
.pl-table tbody tr.pl-node:hover td{background:var(--dsw-alias-bg-layer-2)}
/* 按钮三态之 icon：方形 28px，6px 圆角 */
.pl-iconbtn{width:28px;height:28px;padding:0;justify-content:center;border-radius:var(--pl-radius-1)}
/* 骨架加载态：首次进入 3 行灰块，不再空白 */
.pl-skel{display:grid;gap:var(--pl-space-3);padding:var(--pl-space-2) 0}
.pl-skel-row{height:38px;border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);position:relative;overflow:hidden}
.pl-skel-row::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent),transparent);animation:plshimmer 1.4s ease-in-out infinite}
@keyframes plshimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@media (prefers-reduced-motion: reduce){.pl-skel-row::after{animation:none}}
`;

    /* Agent pages (SA/WA): one shared surface, two scopes. WA appends the
       system-Agent block; SA is the same page without the workspace half. */
    const CSS4 = `
/* R22 B3 A1/D11A：Agent 页自身滚动（不再整页顶出面板） */
.pl-agent-page{display:flex;flex-direction:column;gap:12px;min-width:0;flex:1 1 auto;min-height:0}
.pl-agent-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:none}
.pl-agent-body{display:flex;flex-direction:column;gap:12px;flex:1 1 auto;min-height:0;overflow:auto}
.pl-agent-search{width:200px;height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm)!important;outline:none}
.pl-agent-search::placeholder{font-size:var(--pl-font-sm)!important}
.pl-agent-search:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-agent-filters{display:inline-flex;gap:2px;padding:2px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.pl-agent-filters button{height:24px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-agent-filters button:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1)}
.pl-agent-filters button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-brand-primary);font-weight:650;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.pl-agent-count{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-agent-section{display:flex;flex-direction:column;gap:8px;margin-top:4px}
.pl-agent-section-head{display:flex;align-items:baseline;gap:8px;min-width:0}
.pl-agent-section-head h3{margin:0;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-agent-section-head .count{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);opacity:.8}
.pl-agent-section-head .note{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-weight:400;letter-spacing:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* ---------- skills stats pages（阶段 3，只读）：SS 系统技能 / WS 工作区技能 ---------- */
.pl-skills-note{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 12px;margin:10px 0 0;word-break:break-all;flex:none}
.pl-skills-note.warn{color:var(--dsw-alias-state-warn-primary)}
/* 技能统计页（SS/WS）左清单 ＋ 右预览侧栏：行样式与密度沿用工作流页左列表（.pl-wf-node 系），
   预览沿用 .pl-wf-preview-card；颜色间距全走既有令牌。 */
.pl-skill-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;align-items:stretch;min-width:0}
.pl-skill-card{display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:10px 12px;min-width:0;cursor:pointer;transition:border-color .12s,background .12s,box-shadow .12s}
.pl-skill-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.pl-skill-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-skill-card.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary) inset}
.pl-skill-card .head{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap}
.pl-skill-card .name{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-md);font-weight:650;word-break:break-all;min-width:0;flex:1 1 auto}
.pl-skill-card .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none}
.pl-skill-card .desc{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-skill-card .foot{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:auto}
.pl-skill-from{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-seg .cnt{opacity:.7;font-size:var(--pl-font-micro);margin-left:4px}
.pl-sk-preview{gap:10px;flex:1 1 auto;min-height:0}
.pl-sk-preview-body{flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px}
.pl-sk-subject{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;font-size:var(--pl-font-lg);font-weight:700}
.pl-sk-subject .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,Menlo,monospace}
.pl-sk-subject .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none}
.pl-sk-preview .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none}
.pl-sk-desc{margin:0;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);line-height:1.55;word-break:break-word}
.pl-sk-sec{display:flex;flex-direction:column;gap:4px;min-width:0}
.pl-sk-sec-label{font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.04em}
.pl-sk-refs{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5}
.pl-sk-from-list{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5}
.pl-sk-files{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5;max-height:160px;overflow:auto}
/* R22 B3 A1/D11A：Agent 卡单行压缩（≤56px）：头像(24) + 名称 + 短 id + 右侧弱化胶囊（模型 / 技能数 / 被引用数）。
   Own/Global 降级为卡 title 与行尾微标签；同名 Agent 以 id 后 6 位等宽短 id 区分（A2）。 */
.pl-agent-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,320px));justify-content:start;gap:8px;min-width:0;align-items:stretch}
.pl-agent-card{display:grid;grid-template-columns:40px minmax(0,1fr);align-items:start;gap:8px 10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0;cursor:pointer;transition:border-color .12s,background .12s}
.pl-agent-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.pl-agent-card.shared{background:var(--dsw-alias-bg-layer-2)}
.pl-agent-card .av{grid-column:1;grid-row:1;align-self:start;display:flex}
.pl-agent-card .idn{grid-column:2;grid-row:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pl-agent-card .role{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-card .identity{display:flex;align-items:center;gap:6px;min-width:0;flex:0 1 auto}
.pl-agent-card .name{display:flex;align-items:center;gap:6px;font-size:var(--pl-font-lg);font-weight:700;letter-spacing:-.01em;min-width:0}
.pl-agent-card .name .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-card .badge{flex:none}
.pl-agent-card .facts{grid-column:1 / -1;grid-row:2;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}
.pl-agent-card .pill{display:inline-flex;align-items:center;height:18px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:120px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:transparent}
.pl-agent-card .pill.model{font-family:ui-monospace,Menlo,monospace}
.pl-agent-card .nomodel{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);opacity:.75;white-space:nowrap;flex:none}
/* 2026-12-08 Lead：382px 下行内胶囊会横向溢出（实测 356→347 被裁），窄档收掉复制按钮；
   悬停 title 仍能看全来源与完整 id。 */
.pl-root.narrow .pl-agent-card .copy{display:none}
.pl-agent-card .copy{flex:none}
.pl-agent-empty{padding:28px 14px;border:1px dashed var(--dsw-alias-border-l1);border-radius:12px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md);display:flex;flex-direction:column;gap:8px;align-items:center}
.pl-agent-empty strong{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-md)}
/* 第 9 轮（spec v2 §4）：Agent 编辑页与工作流编辑器同构——一块整体面板：
   外框一条、顶条下一条横线、两栏间一条竖线；head / block 不再各自画整圈边框。 */
.pl-agent-detail{display:flex;flex-direction:column;gap:0;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:visible}
/* 面板不能裁溢出：AgentCombo 的下拉是 absolute 定位，overflow:hidden 会把「技能/模型」候选列表切掉一半。
   圆角裁剪由各段自己的背景承担（head/body 背景都是透明的），所以不需要 overflow。 */
.pl-agent-detail-head{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-agent-detail-head .title{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-lg);font-weight:700}
.pl-agent-detail-head .title .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-detail-grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);gap:0;min-width:0}
.pl-agent-block{padding:14px;min-width:0}
.pl-agent-detail-grid > .pl-agent-block:last-child{border-left:1px solid var(--dsw-alias-border-l1)}
.pl-agent-block h4{margin:0 0 10px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary)}
.pl-agent-hint{margin:-4px 0 10px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)}
.pl-agent-identity{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.pl-agent-identity .who{min-width:0;flex:1}
.pl-agent-identity .who .n{font-size:var(--pl-font-lg);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-identity .who .s{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);margin-top:1px}
.pl-agent-form{display:grid;gap:10px}
.pl-agent-form .field{display:flex;flex-direction:column;gap:4px;min-width:0}
.pl-agent-form .field > label{font-size:var(--pl-font-xs);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-agent-form .field input,.pl-agent-form .field select,.pl-agent-form .field textarea{width:100%;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:6px 8px;outline:none}
.pl-agent-form .field input:focus,.pl-agent-form .field select:focus,.pl-agent-form .field textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-agent-form .field textarea{min-height:70px;resize:vertical;line-height:1.5}
.pl-agent-form .field input:disabled,.pl-agent-form .field select:disabled,.pl-agent-form .field textarea:disabled{opacity:.65;cursor:not-allowed}
.pl-model-chips{display:flex;flex-wrap:wrap;gap:5px;min-height:24px;align-items:center}
.pl-model-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-primary);max-width:100%}
.pl-model-chip .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-model-chip .def{font-family:inherit;font-size:var(--pl-font-micro);color:var(--dsw-alias-brand-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);border-radius:4px;padding:0 3px}
.pl-model-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:0;line-height:1}
.pl-model-chip button:hover{color:var(--dsw-alias-state-error-primary)}
.pl-model-add{display:flex;gap:6px;margin-top:6px}
.pl-model-add input{flex:1;min-width:0;height:28px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:0 8px;outline:none}
.pl-model-add input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-agent-advanced{border-top:1px dashed var(--dsw-alias-border-l1);padding-top:10px;margin-top:2px}
.pl-agent-advanced summary{cursor:pointer;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-secondary);list-style:none;display:flex;align-items:center;gap:6px}
.pl-agent-advanced summary::-webkit-details-marker{display:none}
.pl-agent-advanced summary::before{content:'▸';font-size:var(--pl-font-micro);transition:transform .12s}
.pl-agent-advanced[open] summary::before{transform:rotate(90deg)}
.pl-agent-advanced .body{display:grid;gap:10px;margin-top:10px}
.pl-agent-usage-row{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);min-width:0}
.pl-agent-usage-row:last-child{border-bottom:0}
.pl-agent-usage-row .u{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-note{font-size:var(--pl-font-xs);line-height:1.6;color:var(--dsw-alias-label-secondary)}
.pl-agent-leave{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1));font-size:var(--pl-font-sm);color:var(--dsw-alias-state-warn-primary);flex-wrap:wrap}
.pl-agent-leave .spacer{flex:1}
/* 白底头像：SA/WA 以及列表内的小头像统一坐在白色圆/圆角底上 */
.pl-avatar{background:#fff;border:1px solid rgba(15,23,42,.08);color:#0f172a}
.pl-avatar-fallback{background:#fff;color:#0f172a}
.pl-agent-identity .pl-avatar.big{width:52px;height:52px;border-radius:14px}
.pl-root.compact .pl-head{gap:6px}
/* 第 10 轮：宽窄只认容器实测宽度。宽屏 3:1、右栏 ≥240；容器 <620 时上下堆叠，右栏拿满宽
   （3:1 且右栏 ≥240 在 380 面板里会把左表单压到约 113px，不可用）。 */
.pl-root.narrow .pl-agent-detail-grid{grid-template-columns:1fr;gap:0}
.pl-root.narrow .pl-agent-detail-grid > .pl-agent-block:last-child{border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}
.pl-root.compact .pl-agent-detail .pl-agent-block{min-width:0;padding:14px}
.pl-root.compact .pl-agent-detail .pl-agent-block:last-child{padding:12px;word-break:break-word;overflow-wrap:anywhere}
.pl-root.compact .pl-agent-detail .pl-agent-usage-row{white-space:normal;flex-wrap:wrap}
.pl-root.compact .pl-agent-detail .pl-agent-usage-row .u{white-space:normal;overflow:visible;text-overflow:clip;word-break:break-word}
/* 组内真人后置：两段之间用一条虚线分隔（不新增「真人」分组标题）。 */
.pl-agent-human-sep{margin:20px 0 14px;border-top:1px dashed var(--dsw-alias-border-l1)}
.pl-agent-empty-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.pl-agent-toolbar .pl-button{flex:none}
.pl-root.compact .pl-agent-toolbar{gap:6px}
/* Agent page controls use the global control heights (28 / 22) — no page-level
   size override, so 新建/编辑/保存 与其它页严格同高同字号。 */
/* Combobox for live model / skill catalogs */
.pl-combo{position:relative;margin-top:6px}
.pl-combo-input{width:100%;box-sizing:border-box;height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);outline:none}
.pl-combo-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-combo-menu{position:absolute;left:0;right:0;top:calc(100% + 4px);max-height:220px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:30;padding:4px}
.pl-combo-option{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;text-align:left;border:0;background:none;padding:5px 7px;border-radius:6px;cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary)}
.pl-combo-option .t{font-size:var(--pl-font-sm);line-height:1.3}
.pl-combo-option .s{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-combo-option.on,.pl-combo-option:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-combo-group{font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary);letter-spacing:.05em;padding:6px 7px 2px;line-height:1.2;cursor:default}
.pl-combo-group:not(:first-child){margin-top:3px;border-top:1px dashed var(--dsw-alias-border-l1);padding-top:5px}
.pl-combo-empty{padding:6px 8px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-root.narrow .pl-agent-grid{grid-template-columns:minmax(0,1fr)}
.pl-root.narrow .pl-agent-card{max-width:none}
`;

    /* ---------- workflow workspace: library / preview / full-screen editor ---------- */
    const CSS5 = `
/* ---------- workflow page: toolbar → grouped cards → preview → in-tab editor ---------- */
.pl-wfws-bar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;flex:none}
.pl-wf-search{height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:140px;flex:0 1 220px;outline:none}
.pl-wf-search:focus{border-color:var(--dsw-alias-brand-primary)}
/* 第 10 轮（spec v2 §1）：左弹性卡片区 + 右固定 320 预览列；宽窄只认容器实测宽度。
   第 14 轮（spec §8.3.2）：WW 主体撑满到页面底部，两列各自内部滚动、底部对齐；
   预览列与左列分组共用同一标题行形态（.pl-agent-section-head）。 */
.pl-wfws{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;flex:1;min-height:0}
.pl-wfws-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;align-items:stretch;min-width:0;flex:1;min-height:0;overflow:hidden}
.pl-wf-libcol{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;min-height:0;overflow:auto}
.pl-wf-maincol{display:flex;flex-direction:column;gap:var(--pl-space-3);width:320px;min-width:320px;min-height:0}
.pl-wf-maincol-scroll{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column}
/* 卡片区：与 SA 同一网格写法，一行能放几张放几张；卡片自身最大宽度 320，不随页面横向拉伸 */
.pl-wf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));justify-content:start;gap:10px;min-width:0}
.pl-root.narrow .pl-wfws-body{grid-template-columns:1fr}
/* R22 B3 W1：页面自身滚动（narrow 不再放开高度；预览随页内滚动永远可达） */
.pl-root.narrow .pl-wfws-body{flex:none}
.pl-root.narrow .pl-wf-libcol,.pl-root.narrow .pl-wf-maincol-scroll{overflow:visible;flex:none}
.pl-root.narrow .pl-wf-maincol{width:auto;min-width:0;position:static}
.pl-root.narrow .pl-wf-grid{grid-template-columns:minmax(0,1fr)}
.pl-root.narrow .pl-wf-card{max-width:none}
/* 工作流卡片：整卡可点、只更新预览；左侧 3px 色条只表达作用域，hover/选中不改其宽色 */
.pl-wf-card{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:320px;width:100%;max-width:320px;padding:12px 12px 11px 13px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--pl-scope-own);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;transition:border-color var(--pl-dur-1),background var(--pl-dur-1)}
.pl-wf-card:hover{border-top-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-right-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));border-bottom-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.pl-wf-card.on{border-top-color:var(--dsw-alias-brand-primary);border-right-color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}
.pl-wf-card.shared{background:var(--dsw-alias-bg-layer-2);border-left-color:var(--pl-scope-global)}
.pl-wf-card.shared.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-2))}
.pl-wf-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-wf-card .row{display:flex;align-items:center;gap:6px;min-width:0}
.pl-wf-card .name{flex:1;min-width:0;font-size:var(--pl-font-md);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-card .desc{font-size:var(--pl-font-xs);line-height:1.45;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-wf-card .meta{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-badges{display:flex;align-items:center;gap:4px;flex:none}
.pl-wf-src{font-size:var(--pl-font-micro);padding:0 5px;height:16px;display:inline-flex;align-items:center;border:1px dashed var(--dsw-alias-border-l2);border-radius:4px;color:var(--dsw-alias-label-secondary)}
.pl-wf-src.own{border-style:solid;color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.pl-wf-group-empty{padding:2px 1px;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
/* 空态：沿用 Agent 空态外观（.pl-agent-empty*） */
.pl-wf-empty{padding:46px 18px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);display:flex;flex-direction:column;gap:var(--pl-space-2);align-items:center}
.pl-wf-empty strong{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-lg)}
/* 右列预览空态：给足高度，不塌成一条细线 */
.pl-wf-preview-empty{min-height:220px;display:grid;place-content:center;justify-items:center;gap:var(--pl-space-2)}
.pl-wf-libcol .pl-wf-empty{padding:16px 10px;gap:6px}
.pl-wf-libcol .pl-wf-empty strong{font-size:var(--pl-font-sm)}
/* 预览模块：卡片列表下方横向铺满；不画布、不连线 */
.pl-wf-preview-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-preview-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
/* 动作行平铺：编辑 / 导出 / 复制到工作区，窄屏换行不出横向滚动 */
.pl-wf-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.pl-wf-preview-title{display:flex;align-items:center;gap:6px;min-width:0;font-size:var(--pl-font-lg);font-weight:700}
.pl-wf-preview-title .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-ver{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-wf-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-wf-meta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 6px;background:var(--dsw-alias-bg-layer-1)}
.pl-wf-notice{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-wf-valid{display:flex;flex-direction:column;gap:4px;padding:9px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}
.pl-wf-valid .row{display:flex;align-items:flex-start;gap:6px;line-height:1.45}
.pl-wf-valid .ok{color:var(--dsw-alias-state-success-primary)}
.pl-wf-valid .bad{color:var(--dsw-alias-state-error-primary)}
/* 节点摘要（预览专用，spec §8.2.2）：三行式——左色点、中三行（名称 / 描述最多两行）、
   右列头像（垂直占第 1–2 行）+ Agent 名（第 3 行，右对齐）；Start/End 不显示右列。
   行尾不再有「出边 N」。 */
/* 节点摘要（预览专用，R22 B3 W3）：单行式——序号 + 名称 + 角色(AI/人工) + 一行状态；
   不铺完整 prompt 描述（描述进编辑器）。 */
.pl-wf-nodes{display:flex;flex-direction:column;max-height:260px;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-node{display:flex;align-items:center;column-gap:8px;min-width:0;padding:6px 10px;border-bottom:1px dashed var(--dsw-alias-border-l1)}
.pl-wf-node:last-child{border-bottom:0}
.pl-wf-node .idx{flex:none;min-width:16px;text-align:right;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-wf-node .n{flex:0 1 auto;min-width:0;font-size:var(--pl-font-sm);font-weight:650;line-height:1.35;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-node .pl-kind-badge{flex:none}
.pl-wf-node .st{flex:1 1 auto;min-width:0;text-align:right;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-node:last-child{border-bottom:0}
.pl-wf-dot{width:9px;height:9px;border-radius:50%;flex:none;background:var(--dsw-alias-label-secondary)}
.pl-wf-dot.start{background:transparent;border:1.5px solid var(--pl-scope-own)}
.pl-wf-dot.end{background:transparent;border:1.5px solid var(--dsw-alias-label-secondary)}
.pl-wf-dot.agent{background:var(--dsw-alias-brand-primary)}
.pl-wf-dot.human{background:var(--dsw-alias-state-warn-primary)}
.pl-wf-dot.collab{background:var(--pl-node-collab)}
/* 节点类型标识徽章（spec §8.3.4）：内联单色 SVG + 文案，颜色只走 --pl-node-* 令牌。 */
.pl-kind-badge{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 6px;border-radius:5px;border:1px solid color-mix(in srgb,var(--pl-node-color,var(--pl-node-agent)) 45%,transparent);color:var(--pl-node-color,var(--pl-node-agent));font-size:var(--pl-font-micro);line-height:1;white-space:nowrap;background:transparent}
.pl-kind-badge svg{display:block;flex:none;width:10px;height:10px}
.pl-kind-badge.agent{--pl-node-color:var(--pl-node-agent)}
.pl-kind-badge.human{--pl-node-color:var(--pl-node-human)}
.pl-kind-badge.collab{--pl-node-color:var(--pl-node-collab)}
.pl-kind-legend{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
/* canvas */
.pl-wfc-wrap{position:relative;flex:1;min-height:240px;max-width:100%;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 82%,transparent) 1px,transparent 0);background-size:22px 22px}
.pl-wfc-wrap.readonly{min-height:260px}
.pl-wfc-inner{position:relative;transform-origin:top center;margin:0 auto}
.pl-wfc{position:relative}
.pl-wfc-frame > svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.pl-wfc path.wire{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.4;opacity:.75}
.pl-wfc path.wire.rework{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:6 4;opacity:1;stroke-width:1.5}
.pl-wfc path.hit{fill:none;stroke:transparent;stroke-width:16;pointer-events:stroke;cursor:pointer}
.pl-wfc path.wire.sel{stroke:var(--dsw-alias-brand-primary);stroke-width:2.2;opacity:1}
.pl-wfc path.wire.rework.sel{stroke:var(--dsw-alias-state-warn-primary);stroke-width:2.4}
.pl-wfc text.elabel{fill:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);paint-order:stroke;stroke:var(--dsw-alias-bg-layer-1);stroke-width:3px;stroke-linejoin:round}
.pl-wfc text.elabel.rework{fill:var(--dsw-alias-state-warn-primary)}
.pl-wfc-node{position:absolute;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);cursor:grab;overflow:visible;user-select:none;box-shadow:0 1px 2px rgba(16,24,40,.06)}
.pl-wfc-node:active{cursor:grabbing}
.pl-wfc-node.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent)}
/* 节点卡片 240×108（与 wfSizeOf('normal') 同步）：14px 标题左上，32px 头像+名字右上角 */
.pl-wfc-card{position:relative;width:240px;height:108px;display:flex;flex-direction:column;gap:4px;padding:9px 11px 10px;overflow:hidden;border-left:3px solid var(--dsw-alias-brand-primary)}
.pl-wfc-card.human{border-left-color:var(--dsw-alias-state-warn-primary)}
.pl-wfc-card .wfc-who{position:absolute;top:8px;right:8px;width:88px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:0}
.pl-wfc-card .wfc-who .w{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
/* 双击头像打开 Agent 选择弹框（spec §8.2.3）：头像可点，覆盖层加一层 pointer 光标。 */
.pl-wfc-card .wfc-who .pl-wfc-ava{display:inline-flex;cursor:pointer;border-radius:9px}
.pl-wfc-card .n{padding-right:88px;font-size:var(--pl-font-lg);font-weight:650;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pl-wfc-card .badges{display:flex;align-items:center;gap:5px;min-width:0}
/* 「L1 总负责人」徽标：l1_owner 节点解析到图默认 L1 时与真实头像/名字一起出现。 */
.pl-wfc-card .badges .l1{font-size:var(--pl-font-micro);padding:0 5px;height:15px;display:inline-flex;align-items:center;border-radius:4px;flex:none;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);color:var(--dsw-alias-brand-primary)}
.pl-wfc-card .type{font-size:var(--pl-font-micro);padding:0 5px;height:15px;display:inline-flex;align-items:center;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);flex:none}
.pl-wfc-card.human .type{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,transparent)}
.pl-wfc-card .p{margin-top:auto;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:13px}
.pl-wfc-card .miss{color:var(--dsw-alias-state-error-primary)}
.pl-wfc-marker{width:46px;height:46px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));border:1.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-wfc-marker.end{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.pl-wfc-marker .ic{font-size:var(--pl-font-sm);line-height:1}
.pl-wfc-marker .lb{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1;max-width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pl-wfc-anchor{position:absolute;left:50%;bottom:-8px;width:15px;height:15px;margin-left:-8px;border-radius:50%;border:2px solid var(--dsw-alias-bg-layer-1);background:var(--dsw-alias-brand-primary);cursor:crosshair;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);z-index:2}
.pl-wfc-anchor:hover{transform:scale(1.15)}
.pl-wf-foot-hint{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wfc-foot{position:sticky;bottom:0;z-index:3;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:4px 8px;background:var(--dsw-alias-bg-layer-1);border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
/* editor：标签页内临时页面（普通块级卡片，不是浮层、不是模态） */
.pl-wf-editor{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
/* 编辑器全屏：宿主 openRightbar 在部分容器里不生效，这里再保证一层视口覆盖（按钮是开关，非常态）。 */
.pl-wf-editor.fs{position:fixed;inset:0;z-index:96;border:0;border-radius:0;min-height:0;background:var(--dsw-alias-bg-base)}
.pl-wf-editor:not(.fs){min-height:340px}
.pl-wf-editor *{box-sizing:border-box}
.pl-wf-editor-head{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-editor-title{display:flex;align-items:center;gap:7px;min-width:0;max-width:46vw}
.pl-wf-editor-title .t{font-weight:700;font-size:var(--pl-font-lg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-dirty{font-size:var(--pl-font-xs);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);border-radius:4px;padding:1px 5px}
.pl-wf-confirm{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));font-size:var(--pl-font-sm)}
.pl-wf-editor-body{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 318px}
.pl-wf-canvas-main{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0;padding:10px 12px}
.pl-wf-canvas-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-wf-check-pill{height:22px;padding:0 8px;border-radius:11px;font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;cursor:pointer;white-space:nowrap}
.pl-wf-check-pill.ok{color:var(--dsw-alias-state-success-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent)}
.pl-wf-check-pill.bad{color:var(--dsw-alias-state-error-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}
.pl-wf-inline{display:flex;align-items:center;gap:5px;min-width:0}
.pl-wf-inline select{flex:1 1 auto;min-width:0;width:auto;max-width:none}
.pl-wf-inline button{flex:none;white-space:nowrap}
.pl-wf-inspector{display:flex;flex-direction:column;gap:9px;min-width:0;padding:12px;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);overflow:auto}
.pl-wf-inspector h3{margin:0;font-size:var(--pl-font-lg);font-weight:700;display:flex;align-items:center;gap:6px}
.pl-wf-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}
.pl-wf-inspector .field{display:flex;flex-direction:column;gap:3px}
.pl-wf-inspector .field > label{font-size:var(--pl-font-xs);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-wf-inspector .field input,.pl-wf-inspector .field select,.pl-wf-inspector .field textarea{width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:5px 7px;outline:none}
.pl-wf-inspector .field input:focus,.pl-wf-inspector .field select:focus,.pl-wf-inspector .field textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-wf-inspector .field textarea{min-height:64px;resize:vertical;line-height:1.5}
.pl-wf-inspector .field .ro{opacity:.75}
.pl-wf-inspector .sec{font-size:var(--pl-font-xs);font-weight:700;letter-spacing:.05em;color:var(--dsw-alias-label-secondary);margin-top:4px}
.pl-wf-inspector .acts{display:flex;gap:6px;flex-wrap:wrap}
.pl-wf-inspector .check{display:flex;flex-direction:column;gap:3px;font-size:var(--pl-font-xs);line-height:1.45}
.pl-wf-inspector .check .ok{color:var(--dsw-alias-state-success-primary)}
.pl-wf-inspector .check .bad{color:var(--dsw-alias-state-error-primary)}
.pl-wf-inspector .stat{display:flex;gap:6px;flex-wrap:wrap}
.pl-wf-inspector .stat .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-wf-inspector .edge-row{display:flex;align-items:center;gap:6px;width:100%;padding:5px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);text-align:left;cursor:pointer}
.pl-wf-inspector .edge-row:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
/* 节点指派 / 任务负责人：控件显示「头像 18 + 名称 + 描述一行省略」，点击开宿主弹框 */
.pl-wf-agentctl{display:flex;align-items:center;gap:6px;width:100%;min-height:30px;padding:3px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}
.pl-wf-agentctl:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1))}
.pl-wf-agentctl:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-wf-agentctl .n{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-agentctl .d{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-wf-agentctl .ph{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
.pl-wf-agentctl .caret{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}
.pl-wf-agentctl .pl-avatar-fallback{width:18px;height:18px;min-width:18px;border-radius:5px;font-size:var(--pl-font-micro);display:inline-flex;align-items:center;justify-content:center}
/* Agent 选择弹框（宿主居中）：搜索 + 行（头像 32 + 名称 + 角色 + 来源 tag） */
.pl-wf-agentsel{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;min-height:0;flex:1 1 auto}
.pl-wf-agentsel h2{margin:0;font-size:var(--pl-font-lg)}
.pl-wf-agentsel-search{width:100%;box-sizing:border-box;height:30px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);outline:none}
.pl-wf-agentsel-search:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-wf-agentsel-list{display:flex;flex-direction:column;gap:2px;max-height:min(52vh,380px);overflow:auto;padding:4px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-agentsel-row{display:flex;align-items:center;gap:8px;width:100%;padding:5px 7px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}
.pl-wf-agentsel-row:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-wf-agentsel-row.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary)}
.pl-wf-agentsel-row .who{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.pl-wf-agentsel-row .who .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-agentsel-row .who .r{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-wf-agentsel-row .tag{flex:none;font-size:var(--pl-font-micro);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.pl-wf-agentsel .pl-avatar-fallback{width:32px;height:32px;min-width:32px;border-radius:9px;font-size:var(--pl-font-sm);display:inline-flex;align-items:center;justify-content:center}
.pl-wf-agentsel .empty{display:flex;flex-direction:column;gap:2px;padding:10px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)}
.pl-wf-agentsel .empty strong{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
/* 420：编辑器画布在上、Inspector 在下；画布优先 46vh，保底 300px */
.pl-wf-editor.compact{min-height:0}
.pl-wf-editor.compact .pl-wf-editor-body{display:flex;flex-direction:column}
.pl-wf-editor.compact .pl-wf-canvas-main{order:1;flex:1 1 auto;min-height:max(300px,46vh);padding:8px 10px}
.pl-wf-editor.compact .pl-wf-inspector{order:2;width:100%;max-height:42vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}

/* ---------- B3：语言单按钮（与主题按钮同组、同高、零横向溢出） ---------- */
.pl-lang-btn{display:inline-flex;align-items:center;gap:3px;height:26px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;flex:none;cursor:pointer}
.pl-lang-btn:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
/* 顶栏纯图标；文字形态只在窄屏 ⋯ 菜单里出现。 */
.pl-lang-btn .seg,.pl-lang-btn .sep{display:none}
.pl-lang-btn svg{flex:none;display:block}
.pl-menu .pl-lang-btn .seg,.pl-menu .pl-lang-btn .sep{display:inline}
.pl-lang-btn .seg{padding:0 2px;border-radius:4px;line-height:1.2;opacity:.62}
.pl-lang-btn .seg.on{opacity:1;color:var(--dsw-alias-brand-primary);font-weight:700;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.pl-lang-btn .sep{opacity:.4}
.pl-menu .pl-lang-btn{align-self:stretch;margin:2px 0 6px;justify-content:flex-start;gap:6px}
/* 控制字号统一后，工具类按语义收回 xs/micro；页面级 font-size 覆盖已删除。 */
.pl-root .pl-mini,.pl-overlay-host .pl-mini,
.pl-root .pl-live,.pl-overlay-host .pl-live,
.pl-root .pl-theme-btn,.pl-overlay-host .pl-theme-btn,
.pl-root .pl-lang-btn,.pl-overlay-host .pl-lang-btn,
.pl-root .pl-head-btn,.pl-overlay-host .pl-head-btn,
.pl-root .pl-rail-toggle,.pl-overlay-host .pl-rail-toggle,
.pl-root .pl-workflow-link,.pl-overlay-host .pl-workflow-link,
.pl-root .pl-wf-check-pill,.pl-overlay-host .pl-wf-check-pill{font-size:var(--pl-font-xs)}
.pl-root .pl-chev-btn,.pl-overlay-host .pl-chev-btn{font-size:var(--pl-font-md)}
.pl-root .pl-drawer-close,.pl-overlay-host .pl-drawer-close{font-size:var(--pl-font-lg)}
/* 方形图标按钮（顶部条返回）：28×28，居中，hover 底色 */
.pl-root .pl-icon-btn,.pl-overlay-host .pl-icon-btn{width:28px;height:28px;min-width:28px;padding:0;justify-content:center;flex:none;border-radius:var(--pl-radius-1)}
.pl-root .pl-icon-btn:hover,.pl-overlay-host .pl-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.pl-root .pl-icon-btn svg,.pl-overlay-host .pl-icon-btn svg{display:block}
/* Agent 卡左侧作用域色条（3px 实心，与工作流节点卡同形）：hover/选中只换外框色，不动色条颜色与宽度。 */
.pl-agent-card{border-left:3px solid var(--pl-scope-own)}
.pl-agent-card:hover{border-left-color:var(--pl-scope-own)}
.pl-agent-card.shared{border-left-color:var(--pl-scope-global)}
.pl-agent-card.shared:hover{border-left-color:var(--pl-scope-global)}
`;
    /* ================= i18n：中文默认 + 英文切换（docs/ux-global-spec-v1.md §3） =================
       字典正本＝docs/i18n-dictionary-v1.json（447 键 × zh/en）；构建脚本只把本文件
       复制进 .build-client 再 bundle，所以字典必须内嵌在这里，禁新增 src/client/i18n.ts
       （会被构建漏拷）。tests/i18n.test.mjs 逐字比对 I18N_SOURCE 与正本。
       取值 tr(keyOrZh, vars)：key 命中字典；否则按「中文源串」反查同一份字典；
       再否则原样返回并在开发态 console.warn。{n} 占位按 vars 替换，缺变量保留字面量。 */
    const I18N_SOURCE = `{
  "meta": {
    "name": "piline-i18n-dictionary",
    "version": "v1",
    "structure": "{ meta, zh: {key}, en: {key} }；zh/en 键集合必须一致；占位符形如 {n}，切换时由 t(key, vars) 替换",
    "placeholder": "{n} {t} {age} {name} {id} {field} {first} {reason} {message} {error} {v} {m} {s} {d} {pri} {mode} {label} {decision} {done} {total} {target} {kind} {agents} {skills} {skipped}",
    "source": "src/client/index.ts inventory snapshot @ 2026-12-07 20:29 + docs/workflow-spec-v1.md (confirmed) + docs/interaction-spec-v1.md",
    "extraction": "脚本提取全部含 CJK 的字符串字面量（过滤注释行），人工归并到命名空间；排除注释、内部变量、Host 原始错误码、动态数据示例",
    "inventoryStatus": "inventory snapshot / 待 workflow 合并：workflow-build 正在改 src/client/index.ts（工作流页），合并后须复核 workflows.* 与 toast.* 键与最终实现一致",
    "excluded": "品牌名 PiLine、DSH、Start/End/flow/rework 等协议词保留原文不设键；动态数据（Agent 名、任务标题、工作流名、模型名、Skill 名、工作区名、Cycle 名）不翻译",
    "combos": "组合行由键以 “ · ” 拼接，不单设键：工作流元信息「{n} 节点 · {n} 返工边 · {n} 个任务 · 更新 {age}」= workflows.nodeCount + workflows.reworkCount + workflows.taskCount + common.updatedAge；出边行「{target} · {kind}」= workflows.inspector.outEdgeItem；共享后缀 = common.sharedSuffix",
    "totals": {
      "zh": 843,
      "en": 843
    }
  },
  "zh": {
    "prompt.diffSummary": "＋{added} 行　−{removed} 行",
    "prompt.original": "原值（打开时）",
    "prompt.editing": "编辑中",
    "prompt.apply": "应用",
    "prompt.chars": "{used} 字符",
    "nav.globalBadge": "全局共享",
    "nav.tabTasks": "任务",
    "nav.tabWorkflows": "工作流",
    "nav.tabAgents": "Agent",
    "nav.tabSettings": "设置",
    "ws.projectPromptTitle": "项目提示词",
    "ws.projectPromptEmptyHint": "当前项目目录的 AGENTS.md 仍由 DSH 自行注入；配置后项目提示词会作为系统提示词注入本项目 PiLine 派生的 L1/L2。",
    "ws.projectPromptChars": "{used} / {max} 字符",
    "ws.toastSaved": "项目提示词已保存",
    "ws.infoTitle": "工作区信息",
    "ws.infoWorkspacePath": "工作区路径",
    "ws.infoDbPath": "数据库文件",
    "ws.infoSchemaVersion": "数据版本",
    "ws.infoTaskCount": "任务数（未归档）",
    "ws.infoGraphCount": "工作流数（未归档）",
    "ws.infoAgentCount": "Agent 数",
    "ws.infoHumanCount": "真人数",
    "ws.previewTitle": "提示词预览",
    "ws.previewAgentLabel": "Agent",
    "ws.previewNodeLabel": "环节提示词来源",
    "ws.previewNodeNone": "不选（仅看 L1 启动提示词）",
    "ws.previewGenerate": "生成预览",
    "ws.previewCopy": "复制",
    "ws.previewNote": "按运行时同顺序生成的示意（项目提示词 → Agent 提示词 → 环节提示词）；实际运行还会注入任务说明与工作协议。",
    "ws.previewEmpty": "选择 Agent 后点「生成预览」。",
    "ws.previewFailed": "预览失败",
    "nav.backSession": "返回会话",
    "nav.backTasks": "任务",
    "nav.backWorkflows": "工作流",
    "nav.backAgents": "返回 Agent",
    "nav.pageTasks": "DSH · 任务与工作流",
    "nav.pageGlobal": "DSH · 全局共享",
    "nav.viewPiLine": "PiLine 视图",
    "nav.viewGlobal": "PiLine 全局视图",
    "nav.workspaceGuide": "PiLine 工作区",
    "nav.workspaceGuideDesc": "任务 / 工作流 / Agent",
    "nav.slotGlobal": "全局配置",
    "nav.slotWorkspace": "工作区侧栏",
    "common.cancel": "取消",
    "common.confirm": "确定",
    "common.confirmAction": "确认",
    "common.save": "保存",
    "common.saveLeave": "保存并离开",
    "common.delete": "删除",
    "common.close": "关闭",
    "common.retry": "重试",
    "common.refresh": "刷新",
    "common.viewLatest": "查看最新",
    "common.dataMoved": "数据在其他来源有更新",
    "common.dataMovedGuard": "数据在其他来源有更新（当前编辑内容未受影响）",
    "common.all": "全部",
    "common.expandAll": "全部展开",
    "common.collapseAll": "全部折叠",
    "common.expand": "展开",
    "common.collapse": "折叠",
    "common.collapseShort": "« 收起",
    "common.edit": "编辑",
    "common.detail": "详情",
    "common.start": "启动",
    "common.create": "创建",
    "common.add": "添加",
    "common.import": "导入",
    "common.export": "导出",
    "common.new": "新建",
    "common.search": "搜索",
    "common.unset": "未设置",
    "common.unassigned": "未指派",
    "common.unnamed": "未命名",
    "common.loading": "正在加载",
    "common.loadingWorkflow": "正在加载工作流",
    "common.shuffle": "换一个",
    "common.updatedAge": "更新 {age}",
    "common.sharedSuffix": " · 共享",
    "common.closeCanvas": "收起画布",
    "common.publish": "发布",
    "lang.switchAria": "切换界面语言",
    "lang.button": "中文 / EN",
    "theme.label": "主题",
    "theme.auto": "自动",
    "theme.light": "亮色",
    "theme.dark": "暗色",
    "theme.ariaCycle": "主题：{mode}，点击切换",
    "live.badge.live": "实时 · 最后同步 {age}",
    "live.badge.reconnect": "重连中 · 最后同步 {age}",
    "live.badge.offline": "离线 · 最后同步 {age}",
    "live.plain.live": "实时",
    "live.plain.offline": "离线",
    "live.tooltip.live": "已连接：任何写入自动同步；时间为最后一次同步时间，点击立即刷新",
    "live.tooltip.reconnect": "连接中断：正在自动重连，恢复后自动补拉数据",
    "live.tooltip.offline": "未连接：数据暂停自动同步，点击尝试刷新",
    "time.now": "刚刚",
    "time.secondsAgo": "{n} 秒前",
    "time.minutesAgo": "{n} 分钟前",
    "time.hoursAgo": "{n} 小时前",
    "time.yesterday": "昨天 {t}",
    "time.twoDaysAgo": "前天 {t}",
    "time.threeDaysAgo": "三天前 {t}",
    "time.weekFormat": "周{d}",
    "time.weekday.0": "日",
    "time.weekday.1": "一",
    "time.weekday.2": "二",
    "time.weekday.3": "三",
    "time.weekday.4": "四",
    "time.weekday.5": "五",
    "time.weekday.6": "六",
    "canvas.human": "人工",
    "canvas.startLabel": "开始",
    "canvas.endLabel": "完成",
    "canvas.unassigned": "未指定",
    "canvas.l1Owner": "L1 负责人",
    "canvas.l1Badge": "L1 总负责人",
    "canvas.noAgent": "未指定 Agent",
    "canvas.noPrompt": "未写提示词",
    "canvas.reworkTag": "返工 ≤{n}",
    "canvas.edgeFrom": "起点",
    "canvas.edgeTo": "终点",
    "canvas.instanceTitle": "任务实例流程画布",
    "canvas.defTitle": "工作流定义画布",
    "canvas.instanceHint": "点击节点查看状态；返工边为琥珀色虚线。",
    "canvas.instanceSnapshot": "实例快照 · 不随模板变化",
    "canvas.flowLegend": "flow 依赖",
    "canvas.reworkLegend": "rework 返工",
    "canvas.nodeStatus.todo": "未开始",
    "canvas.nodeStatus.running": "进行中",
    "canvas.nodeStatus.blocked": "被阻塞",
    "canvas.nodeStatus.done": "已完成",
    "canvas.nodeStatus.terminated": "已终止",
    "canvas.filterUnlinked": "未关联任务",
    "canvas.filterThisTask": "仅本任务",
    "canvas.filterActive": "仅活跃",
    "pri.p0": "P0 紧急",
    "pri.p1": "P1 高",
    "pri.p2": "P2 中",
    "pri.p3": "P3 低",
    "pri.p4": "P4 不急",
    "pri.rowLabel": "优先级 {pri}",
    "guard.error": "PiLine「{label}」渲染出错：{error}",
    "tasks.newTask": "新建任务",
    "tasks.noWorkflowHint": "先发布一个工作流版本，再创建任务",
    "tasks.workflowField": "工作流（已发布版本）",
    "tasks.titleField": "任务标题",
    "tasks.titlePlaceholder": "例如：完成登录页验收",
    "tasks.priorityField": "优先级",
    "tasks.cycleField": "Cycle / 版本卡",
    "tasks.cyclePlaceholder": "例如 v0.4",
    "tasks.descField": "描述（必填）",
    "tasks.descPlaceholder": "这张任务要解决什么",
    "tasks.notSet": "不设置",
    "tasks.descLabel": "描述",
    "tasks.editTitle": "编辑任务 {id}",
    "tasks.moreTools": "更多工具",
    "tasks.openWorkflowView": "工作流视图（整页实例画布）",
    "tasks.openWorkflowAria": "打开 {id} 工作流视图",
    "tasks.editTask": "编辑任务",
    "tasks.viewDetail": "查看详情",
    "tasks.startTask": "启动任务",
    "tasks.groupCount": "{n} 个任务",
    "tasks.expandGroup": "展开 {name}",
    "tasks.collapseGroup": "折叠 {name}",
    "tasks.headTask": "任务",
    "tasks.headOwner": "负责人",
    "tasks.headUpdated": "更新时间",
    "tasks.headStatus": "状态",
    "tasks.rowExpandAria": "展开 {id}",
    "tasks.rowCollapseAria": "折叠 {id}",
    "tasks.rowDetailAria": "查看任务详情",
    "tasks.progress": "{done}/{total} 环节",
    "tasks.detail.title": "任务 {id}",
    "tasks.detail.noWorkflow": "未关联工作流",
    "tasks.detail.noNodes": "无业务环节",
    "tasks.detail.dynamicLabel": "动态",
    "tasks.detail.openSession": "打开会话",
    "tasks.detail.humanConfirm": "确认 {name}",
    "tasks.detail.abortHint": "再次点击确认终止",
    "tasks.detail.abortDanger": "终止任务（危险操作）",
    "tasks.detail.abortTitle": "确认终止？",
    "tasks.detail.terminateUnsupported": "此版本 Host 不支持终止任务",
    "tasks.detail.abort": "终止任务",
    "tasks.detail.cycleLabel": "版本",
    "tasks.detail.fresh": "数据已更新",
    "tasks.detail.eventDerived": "由节点状态推导",
    "tasks.detail.actorHuman": "由用户操作",
    "tasks.detail.noEvents": "暂无事件记录",
    "inbox.title": "待决策",
    "inbox.humanNode": "待人工确认",
    "inbox.expired": "已超时",
    "inbox.askBy": "{name} 提问",
    "inbox.textPlaceholder": "或输入文字回答",
    "inbox.submit": "提交回答",
    "inbox.answered": "已回答",
    "tasks.detail.terminateAgents": "该任务有 {n} 个运行中的 Agent，将通知它们收尾",
    "tasks.detail.noticeLabel": "告知",
    "consult.askLine": "{from} 问 {to}：{q}",
    "consult.pending": "（等待回复）",
    "consult.replied": "（已回复）",
    "consult.unroutable": "（需续派实例）",
    "consult.replyPrefix": "回复：",
    "tasks.detail.summaryDone": "已完成全部 {done}/{total} 环节",
    "tasks.detail.summaryTerminated": "任务已终止（{done}/{total} 环节完成）",
    "tasks.detail.summaryNode": "{status}：{name}",
    "tasks.detail.badgeAgent": "Agent",
    "agents.tree.title": "Agent 运行树",
    "agents.tree.mainSession": "主会话",
    "agents.tree.unbound": "未绑定",
    "agents.tree.collapse": "收起",
    "agents.tree.expand": "展开",
    "agents.tree.resize": "拖拽调整 Agent 树宽度",
    "agents.openChat": "打开 {name}",
    "agents.kindHuman": "真人",
    "agents.noRole": "未填写角色",
    "agents.noModel": "未配置模型",
    "agents.skillCount": "{n} 个 Skills",
    "agents.usageCount": "{n} 个节点使用",
    "agents.addToken": "添加 “{v}”",
    "agents.maxModels": "最多 12 个模型",
    "agents.nameEmpty": "Agent 名称不能为空",
    "agents.newHuman": "新建真人",
    "agents.newAgent": "新建 Agent",
    "agents.newShared": "新建共享 Agent",
    "agents.unsavedBadge": "有未保存改动",
    "agents.nameField": "名称",
    "agents.namePlaceholder": "例如 验收负责人",
    "agents.roleField": "角色",
    "agents.rolePlaceholder": "例如 验收 / 开发",
    "agents.modelField": "模型",
    "agents.modelDefault": "默认",
    "agents.removeModel": "移除 {m}",
    "agents.modelSearchLabel": "搜索或添加模型",
    "agents.modelPlaceholder": "搜索 Provider / 模型，回车添加",
    "agents.removeSkill": "移除 {s}",
    "agents.skillSearchLabel": "搜索或添加 Skill",
    "agents.skillPlaceholder": "搜索 Skill，回车添加",
    "agents.promptField": "基础提示词",
    "agents.promptPlaceholder": "这个 Agent 的职责与边界",
    "agents.usedByTitle": "被这些节点使用",
    "agents.usedByHint": "引用这个 Agent 的工作流节点",
    "agents.semanticsTitle": "运行语义",
    "agents.humanSemantics": "真人节点是人工闸门：流程在此暂停，等待确认后继续。",
    "agents.agentSemantics": "这是角色配置，不是常驻会话。任何 Agent 都可以承担 L1 或 L2 的职责；同一个 Agent 可以被多个节点引用。",
    "agents.deleteBlocked": "被 {n} 个节点使用，不能删除",
    "agents.softDeleteHint": "软删除该 Agent",
    "agents.deleteConfirm": "确认删除？",
    "agents.count": "{n} 个",
    "agents.humanGateBadge": "真人 · 人工闸门",
    "validation.requiredField": "{field}不能为空",
    "validation.startEnd.rule": "恰好 1 个 Start、1 个 End",
    "validation.startEnd.fail": "Start/End 必须各恰好 1 个",
    "validation.seEdges.rule": "Start 无入边、End 无出边",
    "validation.seEdges.fail": "Start 不能有入边，End 不能有出边",
    "validation.reach.rule": "所有节点从 Start 可达（沿流程边或打回边），且能到 End",
    "validation.reach.failUnreachable": "节点 {node} 从 Start 不可达",
    "validation.reach.failNoExit": "节点 {node} 到不了 End",
    "validation.reach.failMissing": "Start 或 End 缺失，无法判断连通",
    "validation.acyclic.rule": "flow 图无环",
    "validation.acyclic.fail": "flow 边形成了环",
    "validation.nodeKind.rule": "普通节点类型是机器、人类或人机",
    "validation.nodeKind.fail": "节点 {node} 类型不合法",
    "validation.assign.rule": "Agent 节点有指派且写了提示词",
    "validation.assign.fail": "Agent 节点 {node} 缺指派或提示词",
    "validation.humanAssign.rule": "人工节点指派了真人",
    "validation.humanAssign.fail": "人工节点 {node} 需要选真人",
    "validation.defaultL1.rule": "默认 L1 是 Agent",
    "validation.defaultL1.fail": "默认 L1 必须是 Agent",
    "validation.rework.rule": "返工边有打回条件、最大次数且目标是普通节点",
    "validation.rework.fail": "返工边需要打回条件、最大次数 ≥1，且目标为普通节点",
    "validation.nodup.rule": "没有重复边与自环",
    "validation.nodup.fail": "存在重复边、自环或端点缺失的边",
    "workflows.srcGlobal": "全局",
    "workflows.srcOwn": "独有",
    "workflows.groupOwn": "工作区独有",
    "workflows.newShared": "新建共享工作流",
    "workflows.new": "新建工作流",
    "workflows.nameField": "工作流名称",
    "workflows.namePlaceholder": "例如：迭代流水线",
    "workflows.descField": "描述（可选）",
    "workflows.taskCountSwTitle": "任务使用数跨工作区不统计",
    "workflows.taskCountWwTitle": "本工作区引用该模板的任务数",
    "workflows.nodeCount": "{n} 节点",
    "workflows.reworkCount": "{n} 返工边",
    "workflows.noTaskCount": "跨工作区不统计",
    "workflows.taskCount": "{n} 个任务",
    "workflows.defaultL1Line": "默认 L1 {name}",
    "workflows.readonlyBanner": "全局定义只读；复制到工作区后可编辑。",
    "workflows.publishable": "✓ 可发布",
    "workflows.fixCount": "{n} 项待修复：{first}",
    "workflows.fixInEditor": "进编辑器修复",
    "workflows.searchPlaceholder": "搜索工作流",
    "workflows.filterAria": "状态筛选",
    "workflows.filterPublished": "已发布",
    "workflows.filterDraft": "草稿",
    "workflows.libraryTitle": "工作流库",
    "workflows.libraryHint": "搜索与筛选只影响列表；选中项被筛掉时预览回到空态。",
    "workflows.badgePublished": "已发布 v{n}",
    "workflows.badgeDraft": "草稿",
    "workflows.badgeDraftBased": "草稿 · 基于 v{n}",
    "workflows.copyToWorkspace": "复制到工作区",
    "workflows.editNewDraft": "编辑（开新草稿）",
    "workflows.clearSearch": "清除搜索",
    "workflows.globalReadonlyHint": "全局模板只读；复制到工作区后可编辑。",
    "workflows.globalReadonlyAction": "全局模板只读，请先复制到本工作区",
    "workflows.importing": "导入中…",
    "workflows.editor.back": "工作流",
    "workflows.editor.title": "编辑 {name}",
    "workflows.editor.unsaved": "未保存",
    "workflows.editor.undo": "撤销",
    "workflows.editor.redo": "重做",
    "workflows.editor.saveDraft": "保存草稿",
    "workflows.editor.publishAria": "发布当前草稿",
    "workflows.editor.publishBlockedAria": "还不能发布：{reason}",
    "workflows.editor.publishBlockedToast": "发布前还需修复：{first}",
    "workflows.editor.exitConfirm": "有未保存的修改，离开前怎么处理？",
    "workflows.editor.saveExit": "保存并退出",
    "workflows.editor.discard": "放弃",
    "workflows.editor.autoLayout": "自动布局",
    "workflows.editor.autoLayoutAria": "按 flow 拓扑纵向重排（覆盖手动位置）",
    "workflows.editor.editHint": "拖动节点改位置；从节点底部圆点拉到目标节点建 flow 边；点空白清除选中",
    "workflows.editor.dragShortHint": "拖动节点改位置；连线从节点底部圆点拉出",
    "workflows.editor.fitWindow": "适应窗口",
    "workflows.editor.fitAria": "把整张图缩放到可见范围",
    "workflows.editor.canvasTitle": "工作流编辑画布",
    "workflows.editor.previewCanvasTitle": "工作流定义预览",
    "workflows.editor.previewHint": "只读预览：连线是定义关系，不是任务运行状态",
    "workflows.editor.emptyNodes": "这个工作流还没有节点",
    "workflows.editor.dragToConnect": "拖到目标节点创建 flow 边",
    "workflows.editor.humanNodeLabel": "人工环节",
    "workflows.editor.newNodeLabel": "新环节",
    "workflows.editor.unnamedNode": "未命名环节",
    "workflows.editor.humanGate": "人工闸门",
    "workflows.editor.noHumans": "还没有真人，请先在 Agent 页新建真人",
    "workflows.editor.noAgents": "还没有 Agent，请先在 Agent 页新建",
    "workflows.editor.edgeNeedTwo": "连线必须连接两个不同节点",
    "workflows.editor.endNoOut": "End 不能有出边",
    "workflows.editor.flowNoEnterStart": "flow 不能进入 Start",
    "workflows.editor.edgeExists": "这条连线已存在",
    "workflows.editor.newDraftMissing": "开新草稿后找不到版本",
    "workflows.editor.selectAgentFirst": "先在画布上选中一个 Agent 节点",
    "workflows.editor.humanViaInspector": "人工节点请在右侧检查器里选真人",
    "workflows.editor.currentL1": "当前任务 L1",
    "workflows.editor.fullscreen": "全屏",
    "workflows.editor.exitFullscreen": "退出全屏",
    "workflows.palette.title": "Agent 池",
    "workflows.palette.tag": "AGENT 池",
    "workflows.palette.hint": "先选中 Agent 节点，再点这里填入指派。",
    "workflows.palette.searchPlaceholder": "搜索 Agent",
    "workflows.inspector.title": "检查器",
    "workflows.inspector.nameLabel": "名称",
    "workflows.inspector.namePlaceholder": "这个模板做什么",
    "workflows.inspector.ownerLabel": "任务负责人",
    "workflows.inspector.assignedShared": "已指派（共享副本）",
    "workflows.inspector.validationTitle": "校验",
    "workflows.inspector.addNode": "添加节点",
    "workflows.inspector.addAgentNode": "+ Agent 节点",
    "workflows.inspector.addHumanNode": "+ 人工节点",
    "workflows.inspector.startEndFixed": "Start / End 固定各一个，不能添加或删除。",
    "workflows.inspector.startNode": "Start 节点",
    "workflows.inspector.endNode": "End 节点",
    "workflows.inspector.nodeProps": "节点属性",
    "workflows.inspector.edgeProps": "连线属性",
    "workflows.inspector.startDesc": "唯一入口；没有入边，不配 Agent。就绪后由任务负责人执行启动动作。",
    "workflows.inspector.endDesc": "唯一出口；没有出边，所有 flow 入边完成后置为就绪，由任务负责人执行收尾。",
    "workflows.inspector.typeLocked": "类型（创建后不可改）",
    "workflows.inspector.typeAgent": "Agent 执行",
    "workflows.inspector.typeHuman": "人工闸门",
    "workflows.inspector.outcomeField": "完成结果",
    "workflows.inspector.assignField": "指派",
    "workflows.inspector.assignSpecific": "具体 Agent",
    "workflows.inspector.pickAgent": "选择 Agent…",
    "workflows.inspector.noRole": "未设置角色",
    "workflows.inspector.promptField": "提示词（必填）",
    "workflows.inspector.modelPlaceholder": "搜索模型",
    "workflows.inspector.emptyModels": "未配置模型（沿用 Agent 的）",
    "workflows.inspector.skillsLabel": "Skill",
    "workflows.inspector.skillPlaceholder": "添加 Skill",
    "workflows.inspector.emptySkills": "未配置 Skills",
    "workflows.inspector.promptPlaceholder": "这个节点要完成什么",
    "workflows.inspector.assignHumanLabel": "指派真人",
    "workflows.inspector.humanPlaceholder": "选择真人…",
    "workflows.inspector.noteField": "说明（可选）",
    "workflows.inspector.notePlaceholder": "人工闸门要确认什么",
    "workflows.inspector.outEdges": "出边",
    "workflows.inspector.outEdgeItem": "{target} · {kind}",
    "workflows.inspector.noOutEdges": "还没有出边",
    "workflows.inspector.addOutEdge": "添加出边（拖拽的备用入口）",
    "workflows.inspector.targetPlaceholder": "目标节点…",
    "workflows.inspector.clearSelection": "取消选中",
    "workflows.inspector.deleteNode": "删除节点",
    "workflows.inspector.typeLabel": "类型",
    "workflows.inspector.kindFlow": "flow · 依赖下一步",
    "workflows.inspector.kindRework": "rework · 返工打回",
    "workflows.inspector.guardField": "打回条件（必填）",
    "workflows.inspector.guardPlaceholder": "例如：验收不通过",
    "workflows.inspector.maxIterField": "最大次数（≥1）",
    "workflows.inspector.reworkHint": "满足条件时打回终点节点；返工不参与 flow 环判定。",
    "workflows.inspector.labelField": "标签（可选）",
    "workflows.inspector.deleteEdge": "删除连线",
    "settings.sectionWorkflows": "共享工作流",
    "settings.sectionWorkflowsDesc": "全局共享；工作区只读引用，复制后才可编辑",
    "settings.instanceSection": "实例",
    "settings.pluginVersion": "插件版本",
    "settings.globalSchema": "全局 schema",
    "settings.instanceId": "实例 ID",
    "settings.globalLibrary": "全局库",
    "settings.globalSettingsTitle": "全局设置",
    "settings.workspacesTitle": "工作区",
    "settings.sessionCount": "{n} 个会话",
    "settings.workspaceHint": "工作区任务不在这里。进入具体对话后，在右侧 Sidebar 的 PiLine 面板打开当前工作区视图。",
    "gate.title": "PiLine 人工闸门",
    "gate.brief": "请选择通过、打回或终止；选择后写回 PiLine。",
    "gate.approve": "通过",
    "gate.rework": "打回",
    "gate.abort": "终止",
    "gate.dismiss": "暂不",
    "gate.decided": "已记录：{decision}",
    "gate.working": "执行中…",
    "gate.reworked": "已打回",
    "gate.done": "已执行",
    "gate.noReworkTarget": "本环节无返工目标，只能通过或终止",
    "gate.lostReply": "没有收到宿主回执，请刷新后重试",
    "empty.noData": "暂无数据",
    "empty.tree": "暂无运行中的 Agent",
    "empty.treeHint": "任务启动后 L1/L2 会挂在这里",
    "empty.tasksRunning": "没有进行中的任务",
    "empty.tasksRunningHint": "切换到「全部」查看其余任务。",
    "empty.tasksAll": "还没有任务",
    "empty.tasksAllHint": "在工作流页发布一个版本后新建任务。",
    "empty.workflows": "还没有工作流",
    "empty.workflowsOwn": "还没有工作区独有的工作流",
    "empty.workflowsSwHint": "先建一个全局模板，工作区复制后才可编辑。",
    "empty.workflowsWwHint": "定义节点、指派与返工规则；发布版本后即可建任务。",
    "empty.workflowsGlobal": "全局还没有工作流",
    "empty.workflowsGlobalHint": "在全局设置页创建工作流后，可复制到本工作区编辑。",
    "empty.workflowSearch": "没有匹配的工作流",
    "empty.workflowSearchHint": "换个关键词或清除筛选。",
    "empty.preview": "选择上方工作流查看预览",
    "empty.previewHint": "点卡片更新预览；再点「编辑」进入编辑器。",
    "empty.agentsOwn": "还没有独有 Agent",
    "empty.agentsOwnHint": "新建一个 Agent，或从全局 Agent 复制。",
    "empty.agentsShared": "还没有共享 Agent",
    "empty.agentsSharedHint": "共享 Agent 对所有工作区可见；工作区复制后才可改。",
    "empty.agentsGlobal": "全局还没有 Agent",
    "empty.agentsGlobalHint": "左侧 PiLine 的全局 Agent 页可以创建。",
    "empty.noMatchAgents": "没有匹配的 Agent",
    "empty.noMatchItems": "没有匹配项；输入后回车直接添加",
    "empty.models": "还没有模型",
    "empty.skills": "还没有 Skill",
    "empty.usedBy": "还未被任何节点使用",
    "empty.globalSettings": "还没有全局设置。",
    "empty.workspaces": "还没有工作区。",
    "toast.updated": "已更新",
    "toast.taskStarted": "任务已启动",
    "toast.taskStartedFallback": "Host 未提供 task.run，已用 task.start 启动",
    "toast.taskCreated": "任务已创建",
    "toast.taskUpdated": "任务已更新",
    "toast.updateUnsupported": "Host 尚未提供 task.update；标题/描述暂不能改",
    "toast.workflowCreated": "工作流已创建",
    "toast.workflowImported": "工作流已导入",
    "toast.workflowImportedShared": "共享工作流已导入",
    "toast.draftSaved": "草稿已保存",
    "toast.published": "已发布，任务可以钉住这个版本了",
    "toast.newDraftOpened": "已发布版本不可改；正在为你开新草稿",
    "toast.draftCreated": "已创建草稿 v{n}",
    "toast.copiedWorkspace": "已复制到本工作区",
    "toast.copiedEditable": "已复制到本工作区，可编辑",
    "toast.copiedWorkspacePanel": "已复制到工作区，可在对话的 PiLine 面板里编辑",
    "toast.agentCreated": "Agent 已创建",
    "toast.agentSaved": "Agent 已保存",
    "toast.agentDeleted": "Agent 已删除",
    "toast.loadErrorTasks": "PiLine 加载失败：{error}",
    "toast.loadErrorGlobal": "PiLine 全局状态加载失败：{error}",
    "error.notFound": "目标不存在，可能已被删除",
    "error.versionPublished": "已发布版本不可改；已为你开新草稿",
    "error.notPublished": "该工作流还没有已发布版本",
    "error.graphInvalid": "工作流定义不合法：{message}",
    "error.assignment": "指派不合法：{message}",
    "error.stateConflict": "当前状态不允许此操作",
    "error.actionUnsupported": "当前 Host 版本不支持该操作",
    "error.session": "会话绑定失败，请重试",
    "tasks.filterPending": "待我确认",
    "tasks.zen": "ZEN",
    "tasks.zenHint": "Zen 只显示阻塞与运行中的环节，便于聚焦待处理的工作",
    "tasks.zenEmpty": "没有阻塞或运行中的环节",
    "tasks.searchPlaceholder": "搜索任务标题、编号或工作流",
    "tasks.emptyFilter": "没有匹配的任务",
    "tasks.emptyFilterHint": "换个关键词或清除筛选。",
    "tasks.noticePending": "{n} 个待你确认",
    "tasks.noticePendingOne": "1 个待你确认",
    "tasks.noticeBlocked": "{n} 个任务被阻塞",
    "tasks.noticeBlockedOne": "1 个任务被阻塞",
    "tasks.groupCountOne": "1 个任务",
    "tasks.aggPending": "{n} 待确认",
    "tasks.aggBlocked": "{n} 阻塞",
    "tasks.aggRunning": "{n} 进行中",
    "tasks.aggTodo": "{n} 未开始",
    "tasks.colCurrent": "当前环节",
    "tasks.colProgress": "进度",
    "tasks.colUpdated": "更新",
    "tasks.actionStart": "开始",
    "tasks.actionComplete": "完成当前环节",
    "tasks.titleRequired": "任务标题（必填）",
    "tasks.newTaskBlocked": "还没有可用的已发布工作流：到全局面板把模板复制到工作区，或新建并发布一条工作流。",
    "tasks.goWorkflows": "去工作流页",
    "tasks.clearFilter": "清除筛选",
    "workflows.previewTitle": "预览",
    "workflows.archive": "归档",
    "workflows.archiveHint": "归档（软删除）该工作流",
    "workflows.archiveConfirm": "确认归档？",
    "workflows.archiveBlocked": "被 {n} 个 Task 引用；只能归档（软删除），不能彻底删除",
    "toast.workflowArchived": "工作流已归档",
    "validation.collab.rule": "人机节点必须指派一个 Agent",
    "validation.collab.fail": "人机节点 {node} 缺少 Agent 指派",
    "workflows.kind.agent": "机器",
    "workflows.kind.human": "人类",
    "workflows.kind.collab": "人机",
    "workflows.kindLegend": "节点类型",
    "tasks.colButton": "显示",
    "tasks.colDialogTitle": "显示列",
    "tasks.colDragHint": "拖动手柄排序",
    "tasks.colGripAria": "拖动 {name} 列（方向键排序）",
    "tasks.colRequired": "必显列，不可隐藏",
    "tasks.colSaveFailed": "保存列设置失败，已恢复原顺序",
    "tasks.colId": "编号",
    "tasks.colName": "任务名",
    "tasks.colPriority": "优先级",
    "tasks.colModule": "模块",
    "tasks.nodeNoSession": "该节点尚无执行会话",
    "tasks.openNodeSession": "打开 {name} 的会话",
    "tasks.copyIdTitle": "点击复制编号；双击插入当前会话输入框",
    "tasks.copyIdAria": "复制任务编号 {id}",
    "tasks.collapseToTasks": "折叠到任务（保留流水线与任务行）",
    "toast.taskIdCopied": "已复制编号 {id}",
    "toast.taskIdCopyFailed": "复制失败，请手动选择编号",
    "toast.taskIdInserted": "已把 {id} 插入输入框",
    "tasks.insertNoSession": "先打开一个会话，再双击编号插入",
    "toast.taskIdInsertFailed": "无法写入输入框（输入框当前不可编辑）",
    "tasks.detail.moduleLabel": "模块",
    "tasks.detail.createdAtLabel": "创建",
    "tasks.detail.workspaceLabel": "工作空间",
    "toast.taskPathCopied": "已复制路径",
    "toast.taskPathCopyFailed": "复制路径失败",
    "tasks.detail.filesEmpty": "这个任务还没有文件",
    "tasks.detail.filesTruncated": "内容较多，仅显示前 500 项",
    "tasks.detail.filesLoading": "正在读取…",
    "tasks.detail.filesRefresh": "刷新",
    "tasks.detail.dirCount": "{n} 项",
    "tasks.detail.dirCountOne": "1 项",
    "workflows.editor.autoLayoutHint": "保存时会按流程自动排版，手动拖动的位置不会保留。",
    "common.more": "更多",
    "tasks.detail.tabBasic": "基本信息",
    "tasks.detail.tabWorkspace": "工作空间",
    "tasks.detail.tabFlow": "节点流程",
    "tasks.detail.tabsLabel": "详情页签",
    "tasks.detail.descEmpty": "暂无任务描述",
    "tasks.detail.descMore": "展开全文",
    "tasks.detail.descLess": "收起",
    "tasks.detail.logsMore": "查看更多",
    "tasks.detail.logsLess": "收起",
    "tasks.detail.resizeHint": "拖动调整宽度",
    "tasks.detail.groupBasic": "基础属性",
    "tasks.detail.copyRelPath": "复制相对路径",
    "tasks.detail.copyAbsPath": "复制绝对路径",
    "tasks.detail.addToInput": "加入输入框",
    "tasks.detail.sortName": "名称",
    "tasks.detail.sortByName": "按名称排序",
    "tasks.detail.sortByTime": "按修改时间排序",
    "tasks.detail.dynMore": "查看更多",
    "toast.pathAddedToInput": "已加入输入框",
    "toast.pathAddFailed": "无法加入输入框",
    "toast.pathNoSession": "先打开一个会话再试",
    "tasks.detail.groupNote": "任务笔记",
    "tasks.note.empty": "还没有笔记，可记录目标、验收条件或 Spec。",
    "tasks.note.add": "新增字段",
    "tasks.note.hint": "键名 1–64 位，仅字母/数字/._-",
    "tasks.note.keyInvalid": "键名不合法：长度 1–64，仅字母、数字、点、下划线、连字符。",
    "tasks.note.keyPlaceholder": "键名（如 goal / spec）",
    "tasks.note.valuePlaceholder": "内容（支持多行）",
    "tasks.file.openDsh": "在 DSH 中打开",
    "tasks.file.openFinder": "在访达中显示",
    "tasks.file.openFailed": "打开失败",
    "tasks.file.sizeCol": "大小",
    "tasks.file.timeCol": "修改时间",
    "events.nodeReady": "环节就绪",
    "events.nodeComplete": "环节完成",
    "events.nodeBlock": "环节阻塞",
    "events.nodeBlocked": "环节已阻塞",
    "events.nodeClaim": "环节认领",
    "events.nodeProgress": "环节进展",
    "events.nodeReject": "环节驳回",
    "events.nodeRework": "环节返工",
    "events.taskCreate": "任务创建",
    "events.taskStart": "任务开始",
    "events.taskComplete": "任务完成",
    "events.taskTerminate": "任务终止",
    "events.taskTerminated": "任务已终止",
    "events.taskUpdate": "任务更新",
    "events.taskPause": "任务暂停",
    "events.taskResume": "任务恢复",
    "events.taskResumed": "任务已恢复",
    "events.taskRework": "任务返工",
    "events.taskArchive": "任务归档",
    "tasks.detail.groupExt": "扩展字段",
    "tasks.detail.extEmpty": "没有扩展字段",
    "tasks.detail.sortTime": "时间",
    "tasks.detail.copyPath": "复制路径",
    "toast.updateFailed": "更新失败，请重试",
    "tasks.zenShowAll": "显示全部任务",
    "tasks.zenExit": "退出 Zen",
    "common.none": "无",
    "tasks.currentNode": "当前环节",
    "plural.nodeOne": "1 个节点",
    "plural.node": "{n} 个节点",
    "plural.reworkEdgeOne": "1 条返工边",
    "plural.reworkEdge": "{n} 条返工边",
    "plural.usedByOne": "被 1 个节点使用",
    "plural.usedBy": "被 {n} 个节点使用",
    "workflows.scopeOwn": "独有",
    "workflows.scopeGlobal": "全局",
    "workflows.statusDraft": "草稿",
    "workflows.statusPublished": "已发布",
    "workflows.readyToPublish": "可发布",
    "time.just_now": "刚刚",
    "time.minutes_ago": "{n} 分钟前",
    "time.hours_ago": "{n} 小时前",
    "time.yesterday_at": "昨天 {clock}",
    "time.days_ago": "{n} 天前",
    "time.absolute": "{t}",
    "time.minutes_ago_one": "1 分钟前",
    "time.hours_ago_one": "1 小时前",
    "time.days_ago_one": "1 天前",
    "tasks.zenHintTitle": "只显示需要处理的节点",
    "plural.taskOne": "1 个任务",
    "plural.task": "{n} 个任务",
    "plural.skillOne": "1 个 Skill",
    "plural.skill": "{n} 个 Skills",
    "workflows.preview.startRow": "开始节点",
    "workflows.preview.endRow": "结束节点",
    "tasks.emptyValue": "-",
    "tasks.startInstruction": "启动 PiLine 任务 {label}（taskId={id}）：请调用 piline_run 并把 taskId 传给 {id}，由你派生 L1 执行。",
    "toast.taskStartFilled": "启动指令已填入输入框，回车即启动",
    "workflows.inspector.startPromptPlaceholder": "开始时要做什么？例如：建 work/ 与 spec/ 目录，把目标写进 Task Note 的 goal",
    "workflows.inspector.endPromptPlaceholder": "收尾时要做什么？例如：把结论写进 Task Note 的 outcome，清理临时文件",
    "workflows.inspector.markerRunsByL1": "这个节点由任务负责人（L1）执行：就绪后会派给它，它完成后流程才继续。Skill 与模型和普通节点一致。",
    "ws.toastCopied": "已复制到剪贴板",
    "ws.previewAgentPlaceholder": "选择 Agent…",
    "ws.columnsTitle": "任务表列配置",
    "ws.defaultOwnerTitle": "默认任务负责人",
    "ws.defaultOwnerHint": "新建工作流草稿且未显式指定默认负责人时使用此设置；已有工作流与任务不受影响。",
    "ws.defaultOwnerUnset": "不设置",
    "ws.defaultOwnerAgentPlaceholder": "选择 Agent…",
    "ws.taskDirsTitle": "任务目录",
    "ws.taskDirsRootLabel": "目录根",
    "ws.taskDirsNaming": "命名规则：<YYMMDD>-T<三位编号>，日期取任务创建日（北京时间）。",
    "ws.taskDirsEmpty": "暂无未归档任务",
    "ws.taskDirsMissing": "目录不存在",
    "ws.taskDirsOpen": "在侧栏打开",
    "ws.taskDirsCopyFailed": "复制失败",
    "ws.taskDirsLoadFailed": "任务目录读取失败",
    "ws.configTitle": "配置文件",
    "ws.configDesc": "工作区的 Agent 与工作流定义随项目保存在 config/ 目录（一物一文件），保存时自动写入，可随仓库进 Git；导入默认只新增、不覆盖已有定义。",
    "ws.configDirLabel": "配置目录",
    "ws.configAgentFiles": "Agent 文件",
    "ws.configWorkflowFiles": "工作流文件",
    "ws.configLastExport": "上次导出",
    "ws.configLastImport": "上次导入",
    "ws.configNever": "尚未",
    "ws.configExportBtn": "导出到文件",
    "ws.configImportBtn": "从文件导入",
    "ws.configImportConfirmBtn": "确认导入",
    "ws.configImportConfirm": "将从 config/ 目录导入；默认只新增、不覆盖已有定义。确认继续？",
    "ws.configExportError": "上次导出失败",
    "toast.configExported": "已导出到配置文件",
    "toast.configImported": "已从配置文件导入",
    "ws.appearanceTitle": "外观",
    "ws.appearanceThemeLabel": "主题",
    "ws.appearanceLangLabel": "语言",
    "ws.projectPromptDesc": "保存后作为本项目 PiLine 派生 Agent 的系统提示词层；清空并保存即清除。",
    "ws.infoDesc": "只读概览：路径、数据版本与对象计数。",
    "ws.columnsDesc": "改动即时生效，与任务表列配置浮层共用同一份真值。",
    "ws.taskDirsDesc": "最近 10 个未归档任务的本地目录一览；点击路径可在侧栏打开。",
    "ws.appearanceDesc": "浏览器本地设置，改动即时生效。",
    "ws.taskDirsStatusUnknown": "未知状态",
    "ws.sectionNavAria": "设置页区块导航",
    "ws.nav.prompt": "项目提示词",
    "ws.nav.preferences": "默认与表格",
    "ws.nav.appearance": "外观与语言",
    "ws.nav.overview": "工作区概览",
    "ws.preferencesTitle": "默认与表格",
    "ws.preferencesDesc": "设置新建工作流的默认任务负责人，以及任务表的列显隐与排列顺序。",
    "ws.overviewTitle": "工作区概览",
    "ws.overviewDesc": "只读展示当前工作区的统计计数、数据存储路径与最近任务目录。",
    "ws.statTasks": "未归档任务",
    "ws.statWorkflows": "未归档工作流",
    "ws.statAgents": "Agent",
    "ws.statHumans": "真人",
    "ws.envPathsTitle": "环境与路径",
    "ws.colRequiredTag": "必显",
    "dp.gateTitle": "等你裁决",
    "dp.askTitle": "回答提问",
    "dp.close": "关闭",
    "dp.gone": "这条待办已经处理或不存在了。",
    "dp.verdict": "验收结论",
    "dp.check": "请你核对",
    "dp.report": "验收报告",
    "dp.requirements": "需求文档",
    "dp.spec": "验收契约",
    "dp.branch": "工作分支",
    "dp.yourDecision": "你的裁决",
    "dp.approveDesc": "通过，进入下一环节。",
    "dp.reworkDesc": "带上你的意见退回该环节（最多 {max} 次）。",
    "dp.noTarget": "本环节没有返工目的地。",
    "dp.pickTarget": "退回到哪个环节：",
    "dp.reworkCount": "（已打回 {n} / {max} 次）",
    "dp.abortDesc": "通知全部 Agent 收尾，不可恢复。",
    "dp.reworkComment": "打回意见（必填）",
    "dp.reworkPlaceholder": "说说哪里不对、期望改成什么",
    "dp.commentNeed": "请填写打回意见。",
    "dp.decided": "已记录",
    "dp.later": "稍后",
    "dp.working": "提交中…",
    "dp.submitDecision": "提交裁决",
    "dp.submitRework": "确认打回",
    "dp.history": "决策记录",
    "dp.askedBy": "{name} 提问",
    "dp.pick": "选择答案",
    "dp.freeText": "补充说明（可选）",
    "dp.answerNeed": "请选择或输入答案。",
    "dp.submitAnswer": "提交回答",
    "guide.waiting": "{node} 在等你裁决",
    "guide.go": "去裁决",
    "agents.tree.lastActive": "最后活跃：{t}",
    "agents.tree.tier": "第 {t} 层",
    "agents.tree.st.running": "进行中",
    "agents.tree.st.idle": "空闲",
    "agents.tree.st.completed": "已完成",
    "agents.tree.st.blocked": "等待中",
    "agents.tree.st.terminated": "已终止",
    "agents.tree.st.unbound": "未绑定",
    "agents.tree.noActivity": "暂无活跃记录",
    "agents.tree.popLastActive": "最后活跃",
    "agents.tree.f.status": "状态",
    "agents.tree.f.all": "全部",
    "agents.tree.f.task": "全部任务",
    "agents.tree.f.empty": "当前筛选下没有 Agent",
    "agents.tree.f.emptyHint": "换一个状态或任务试试",
    "agents.tree.expandAll": "展开全部",
    "agents.tree.collapseAll": "收起全部",
    "agents.tree.popRole": "角色",
    "agents.tree.popInstance": "实例号",
    "agents.tree.popTask": "任务",
    "agents.tree.popNode": "环节",
    "agents.tree.st.planned": "未开始",
    "agents.tree.noAgents": "本工作区还没有派生的 Agent；启动任务后 L1/L2 会挂在这里",
    "skills.configTitle": "配置 Skill",
    "skills.refTitle": "引用底座 Skill",
    "skills.refHint": "系统 Skill 目录里的 Skill，勾选即引用。",
    "skills.ownTitle": "本主人的 Skill",
    "skills.ownHintGlobal": "Skill 内容随模板保存；复制到工作区后随工作区保存。",
    "skills.ownHintWorkspace": "Skill 内容保存在本工作区，供这里的 Agent 与节点使用。",
    "skills.tagRef": "引用",
    "skills.tagOwn": "自己的",
    "skills.emptyRef": "系统里还没有可引用的 Skill",
    "skills.emptyOwn": "还没有自己的 Skill",
    "skills.upload": "上传 Skill",
    "skills.uploadAria": "选择一个 Skill 目录（需含 SKILL.md）",
    "skills.editingNew": "上传 Skill",
    "skills.editingExisting": "编辑 Skill",
    "skills.nameLabel": "Skill 名",
    "skills.descLabel": "简介",
    "skills.fileAdd": "新增文件",
    "skills.fileAddPlaceholder": "相对路径，如 references/x.md",
    "skills.fileRemove": "删除文件",
    "skills.fileExists": "这个文件已经存在",
    "skills.save": "保存 Skill",
    "skills.back": "返回列表",
    "skills.confirmDelete": "确认删除",
    "skills.ownNames": "自己的：{names}",
    "skills.unavailable": "当前页面不能修改 Skill，请在工作区里操作。",
    "agents.skillField": "Skill",
    "nav.tabSkills": "Skills",
    "skills.wsRootHint": "没有找到含 .git 的项目根，以下路径按当前工作区解析：{path}",
    "skills.workspaceUnavailable": "当前没有绑定的工作区会话，只显示全局引用。",
    "skills.loadError": "Skill 统计读取失败：{error}",
    "skills.count": "{n} 项",
    "skills.refsCount": "{n} 处引用",
    "skills.scopeGlobal": "全局",
    "skills.scopeWorkspace": "工作区",
    "skills.refNode": "{graph} · {node}",
    "skills.statusMissing": "目录不在",
    "skills.missingPath": "目录不在：{path}",
    "skills.emptySystem": "系统 Skill 目录里还没有 Skill",
    "skills.emptyWorkspace": "本工作区还没有归属 Skill",
    "skills.sortLabel": "排序",
    "skills.typeAll": "全部",
    "skills.typeAgent": "Pi Agent Skills",
    "skills.typeNode": "Pi 节点 Skills",
    "skills.sortName": "按名字",
    "skills.sortRefs": "按引用数",
    "skills.emptySearch": "没有匹配「{q}」的 Skill",
    "skills.emptyFiltered": "没有符合当前筛选条件的 Skill",
    "skills.searchPlaceholder": "搜索 Skill",
    "workflows.templateGroup": "模板",
    "workflows.templateTag": "模板",
    "workflows.templateNote": "全局定义都是模板：不能直接建任务或指派，先复制到工作区再使用。",
    "workflows.templateNeedWorkspace": "先在一个项目工作区里打开 PiLine，再复制模板。",
    "instantiate.titleWorkflow": "已复制工作流模板到工作区",
    "instantiate.titleAgent": "已复制 Agent 模板到工作区",
    "instantiate.workflowCreated": "新工作流",
    "instantiate.agentCreated": "新建 Agent",
    "instantiate.agentReused": "复用已有 Agent",
    "instantiate.skills": "写入 Skill",
    "instantiate.skipped": "跳过（同名已存在）",
    "instantiate.warnings": "警告",
    "instantiate.open": "打开工作区",
    "toast.instantiateDone": "已复制到工作区：工作流 1 · Agent {agents} · Skill {skills}（跳过 {skipped}）",
    "skills.disown": "取消归属",
    "skills.confirmDeleteOwn": "确认删除（同时从本主人移除）",
    "skills.workspaceRefsFallback": "工作区引用暂不可用，仅显示全局引用。",
    "skills.typeSystem": "系统 Skills",
    "skills.typeWorkspace": "工作区 Skills",
    "skills.sourceFilterLabel": "按来源筛选",
    "skills.shadowedTag": "同名覆盖",
    "skills.shadowedByWorkspace": "被同名的工作区 Skill 覆盖",
    "skills.shadowedBySystem": "覆盖同名的系统 Skill",
    "skills.previewEmpty": "选择一个 Skill 查看预览",
    "skills.previewError": "预览读取失败",
    "skills.previewTitle": "预览",
    "skills.filesTitle": "文件",
    "skills.binariesNote": "二进制文件只按文件名列出：{names}",
    "skills.refsTitle": "引用",
    "skills.pageTitle": "Skills",
    "skills.fromTitle": "来自",
    "skills.fromSystemPath": "系统目录 {path}",
    "skills.fromProjectPath": "项目目录 {path}",
    "skills.fromSystem": "来自 系统 Skill 目录",
    "skills.fromProject": "来自 项目 .agents/skills",
    "skills.fromOwner": "来自 {who}",
    "skills.fromMore": "来自 {who} 等 {n} 处",
    "skills.refsOnlyNone": "没有其它引用",
    "skills.noneValue": "无"
  },
  "en": {
    "prompt.diffSummary": "+{added} / -{removed} lines",
    "prompt.original": "Original (as opened)",
    "prompt.editing": "Editing",
    "prompt.apply": "Apply",
    "prompt.chars": "{used} characters",
    "nav.globalBadge": "Global",
    "nav.tabTasks": "Tasks",
    "nav.tabWorkflows": "Workflows",
    "nav.tabAgents": "Agents",
    "nav.tabSettings": "Settings",
    "ws.projectPromptTitle": "Project Prompt",
    "ws.projectPromptEmptyHint": "The AGENTS.md in the project directory is still injected by DSH itself; once configured, the project prompt is injected as part of the system prompt into PiLine-derived L1/L2 of this project.",
    "ws.projectPromptChars": "{used} / {max} characters",
    "ws.toastSaved": "Project prompt saved",
    "ws.infoTitle": "Workspace Info",
    "ws.infoWorkspacePath": "Workspace Path",
    "ws.infoDbPath": "Database File",
    "ws.infoSchemaVersion": "Data Version",
    "ws.infoTaskCount": "Tasks (not archived)",
    "ws.infoGraphCount": "Workflows (not archived)",
    "ws.infoAgentCount": "Agents",
    "ws.infoHumanCount": "Humans",
    "ws.previewTitle": "Prompt Preview",
    "ws.previewAgentLabel": "Agent",
    "ws.previewNodeLabel": "Node prompt source",
    "ws.previewNodeNone": "None (L1 startup only)",
    "ws.previewGenerate": "Generate preview",
    "ws.previewCopy": "Copy",
    "ws.previewNote": "A preview assembled in the same order as runtime (project prompt → agent prompt → node prompt); the task mission and working protocol are also injected at runtime.",
    "ws.previewEmpty": "Pick an agent, then generate the preview.",
    "ws.previewFailed": "Preview failed",
    "nav.backSession": "Back to session",
    "nav.backTasks": "Tasks",
    "nav.backWorkflows": "Workflows",
    "nav.backAgents": "Back to Agent",
    "nav.pageTasks": "DSH · Tasks & workflows",
    "nav.pageGlobal": "DSH · Global",
    "nav.viewPiLine": "PiLine view",
    "nav.viewGlobal": "PiLine global view",
    "nav.workspaceGuide": "PiLine workspace",
    "nav.workspaceGuideDesc": "Tasks / Workflows / Agents",
    "nav.slotGlobal": "Global config",
    "nav.slotWorkspace": "Workspace sidebar",
    "common.cancel": "Cancel",
    "common.confirm": "OK",
    "common.confirmAction": "Confirm",
    "common.save": "Save",
    "common.saveLeave": "Save and leave",
    "common.delete": "Delete",
    "common.close": "Close",
    "common.retry": "Retry",
    "common.refresh": "Refresh",
    "common.viewLatest": "View latest",
    "common.dataMoved": "Data updated elsewhere",
    "common.dataMovedGuard": "Data updated elsewhere (your edits are unaffected)",
    "common.all": "All",
    "common.expandAll": "Expand all",
    "common.collapseAll": "Collapse all",
    "common.expand": "Expand",
    "common.collapse": "Collapse",
    "common.collapseShort": "« Collapse",
    "common.edit": "Edit",
    "common.detail": "Details",
    "common.start": "Start",
    "common.create": "Create",
    "common.add": "Add",
    "common.import": "Import",
    "common.export": "Export",
    "common.new": "New",
    "common.search": "Search",
    "common.unset": "Not set",
    "common.unassigned": "Unassigned",
    "common.unnamed": "Unnamed",
    "common.loading": "Loading",
    "common.loadingWorkflow": "Loading workflow",
    "common.shuffle": "Shuffle",
    "common.updatedAge": "Updated {age}",
    "common.sharedSuffix": " · shared",
    "common.closeCanvas": "Collapse canvas",
    "common.publish": "Publish",
    "lang.switchAria": "Switch UI language",
    "lang.button": "中文 / EN",
    "theme.label": "Theme",
    "theme.auto": "Auto",
    "theme.light": "Light",
    "theme.dark": "Dark",
    "theme.ariaCycle": "Theme: {mode}, click to switch",
    "live.badge.live": "Live · synced {age}",
    "live.badge.reconnect": "Reconnecting · synced {age}",
    "live.badge.offline": "Offline · synced {age}",
    "live.plain.live": "Live",
    "live.plain.offline": "Offline",
    "live.tooltip.live": "Connected: every write syncs automatically. The time is the last sync; click to refresh now.",
    "live.tooltip.reconnect": "Connection lost: reconnecting; missed data is backfilled automatically.",
    "live.tooltip.offline": "Disconnected: automatic sync paused; click to try refreshing.",
    "time.now": "just now",
    "time.secondsAgo": "{n}s ago",
    "time.minutesAgo": "{n}m ago",
    "time.hoursAgo": "{n}h ago",
    "time.yesterday": "Yesterday {t}",
    "time.twoDaysAgo": "{t} · 2 days ago",
    "time.threeDaysAgo": "{t} · 3 days ago",
    "time.weekFormat": "{d}",
    "time.weekday.0": "Sun",
    "time.weekday.1": "Mon",
    "time.weekday.2": "Tue",
    "time.weekday.3": "Wed",
    "time.weekday.4": "Thu",
    "time.weekday.5": "Fri",
    "time.weekday.6": "Sat",
    "canvas.human": "Human",
    "canvas.startLabel": "Start",
    "canvas.endLabel": "Done",
    "canvas.unassigned": "Unset",
    "canvas.l1Owner": "L1 owner",
    "canvas.l1Badge": "L1 owner",
    "canvas.noAgent": "No agent",
    "canvas.noPrompt": "No prompt",
    "canvas.reworkTag": "Rework ≤{n}",
    "canvas.edgeFrom": "From",
    "canvas.edgeTo": "To",
    "canvas.instanceTitle": "Task instance canvas",
    "canvas.defTitle": "Workflow definition canvas",
    "canvas.instanceHint": "Click a node to see its status; rework edges are dashed amber.",
    "canvas.instanceSnapshot": "Instance snapshot · independent of template changes",
    "canvas.flowLegend": "flow · dependency",
    "canvas.reworkLegend": "rework · rework",
    "canvas.nodeStatus.todo": "Not started",
    "canvas.nodeStatus.running": "Running",
    "canvas.nodeStatus.blocked": "Blocked",
    "canvas.nodeStatus.done": "Done",
    "canvas.nodeStatus.terminated": "Terminated",
    "canvas.filterUnlinked": "Unlinked tasks",
    "canvas.filterThisTask": "This task only",
    "canvas.filterActive": "Active only",
    "pri.p0": "P0 Urgent",
    "pri.p1": "P1 High",
    "pri.p2": "P2 Medium",
    "pri.p3": "P3 Low",
    "pri.p4": "P4 Later",
    "pri.rowLabel": "Priority {pri}",
    "guard.error": "PiLine “{label}” failed to render: {error}",
    "tasks.newTask": "New task",
    "tasks.noWorkflowHint": "Publish a workflow version first, then create tasks",
    "tasks.workflowField": "Workflow (published version)",
    "tasks.titleField": "Task title",
    "tasks.titlePlaceholder": "e.g. Verify the login page",
    "tasks.priorityField": "Priority",
    "tasks.cycleField": "Cycle / version card",
    "tasks.cyclePlaceholder": "e.g. v0.4",
    "tasks.descField": "Description (required)",
    "tasks.descPlaceholder": "What should this task solve",
    "tasks.notSet": "Not set",
    "tasks.descLabel": "Description",
    "tasks.editTitle": "Edit task {id}",
    "tasks.moreTools": "More tools",
    "tasks.openWorkflowView": "Workflow view (full-page instance canvas)",
    "tasks.openWorkflowAria": "Open workflow view of {id}",
    "tasks.editTask": "Edit task",
    "tasks.viewDetail": "Details",
    "tasks.startTask": "Start task",
    "tasks.groupCount": "{n} tasks",
    "tasks.expandGroup": "Expand {name}",
    "tasks.collapseGroup": "Collapse {name}",
    "tasks.headTask": "Task",
    "tasks.headOwner": "Owner",
    "tasks.headUpdated": "Updated",
    "tasks.headStatus": "Status",
    "tasks.rowExpandAria": "Expand {id}",
    "tasks.rowCollapseAria": "Collapse {id}",
    "tasks.rowDetailAria": "View task details",
    "tasks.progress": "{done}/{total} nodes",
    "tasks.detail.title": "Task {id}",
    "tasks.detail.noWorkflow": "No workflow",
    "tasks.detail.noNodes": "No business nodes",
    "tasks.detail.dynamicLabel": "Dynamics",
    "tasks.detail.openSession": "Open session",
    "tasks.detail.humanConfirm": "Confirm {name}",
    "tasks.detail.abortHint": "Click again to confirm abort",
    "tasks.detail.abortDanger": "Abort task (dangerous)",
    "tasks.detail.abortTitle": "Abort this task?",
    "tasks.detail.terminateUnsupported": "Termination is not supported by this host",
    "tasks.detail.abort": "Abort task",
    "tasks.detail.cycleLabel": "Cycle",
    "tasks.detail.fresh": "Data updated",
    "tasks.detail.eventDerived": "Derived from node status",
    "tasks.detail.actorHuman": "By user action",
    "tasks.detail.noEvents": "No events yet",
    "inbox.title": "Decisions",
    "inbox.humanNode": "Awaiting human decision",
    "inbox.expired": "Timed out",
    "inbox.askBy": "Asked by {name}",
    "inbox.textPlaceholder": "Or type a text answer",
    "inbox.submit": "Submit answer",
    "inbox.answered": "Answered",
    "tasks.detail.terminateAgents": "This task has {n} running agents; they will be notified to wrap up",
    "tasks.detail.noticeLabel": "Notice",
    "consult.askLine": "{from} asked {to}: {q}",
    "consult.pending": "(awaiting reply)",
    "consult.replied": "(replied)",
    "consult.unroutable": "(needs a new instance)",
    "consult.replyPrefix": "Reply: ",
    "tasks.detail.summaryDone": "All {done}/{total} nodes done",
    "tasks.detail.summaryTerminated": "Task terminated ({done}/{total} nodes done)",
    "tasks.detail.summaryNode": "{status}: {name}",
    "tasks.detail.badgeAgent": "Agent",
    "agents.tree.title": "Agent run tree",
    "agents.tree.mainSession": "Main session",
    "agents.tree.unbound": "Unbound",
    "agents.tree.collapse": "Collapse",
    "agents.tree.expand": "Expand",
    "agents.tree.resize": "Drag to resize agent tree",
    "agents.openChat": "Open {name}",
    "agents.kindHuman": "Human",
    "agents.noRole": "No role set",
    "agents.noModel": "No model configured",
    "agents.skillCount": "{n} skills",
    "agents.usageCount": "used by {n} nodes",
    "agents.addToken": "Add “{v}”",
    "agents.maxModels": "Up to 12 models",
    "agents.nameEmpty": "Agent name is required",
    "agents.newHuman": "New human",
    "agents.newAgent": "New agent",
    "agents.newShared": "New shared agent",
    "agents.unsavedBadge": "Unsaved changes",
    "agents.nameField": "Name",
    "agents.namePlaceholder": "e.g. Acceptance owner",
    "agents.roleField": "Role",
    "agents.rolePlaceholder": "e.g. QA / Dev",
    "agents.modelField": "Model",
    "agents.modelDefault": "Default",
    "agents.removeModel": "Remove {m}",
    "agents.modelSearchLabel": "Search or add model",
    "agents.modelPlaceholder": "Search provider / model, Enter to add",
    "agents.removeSkill": "Remove {s}",
    "agents.skillSearchLabel": "Search or add skill",
    "agents.skillPlaceholder": "Search skill, Enter to add",
    "agents.promptField": "Base prompt",
    "agents.promptPlaceholder": "This agent's role and boundaries",
    "agents.usedByTitle": "Used by these nodes",
    "agents.usedByHint": "Workflow nodes that reference this agent",
    "agents.semanticsTitle": "Run semantics",
    "agents.humanSemantics": "A human node is a manual gate: the flow pauses here until it is confirmed.",
    "agents.agentSemantics": "This is a role profile, not a standing session. Any agent can act as L1 or L2; the same agent may be referenced by multiple nodes.",
    "agents.deleteBlocked": "Used by {n} nodes; cannot delete",
    "agents.softDeleteHint": "Soft-delete this agent",
    "agents.deleteConfirm": "Delete?",
    "agents.count": "{n} items",
    "agents.humanGateBadge": "Human · gate",
    "validation.requiredField": "{field} is required",
    "validation.startEnd.rule": "Exactly one Start and one End",
    "validation.startEnd.fail": "Must have exactly one Start and one End",
    "validation.seEdges.rule": "Start has no incoming edges; End has no outgoing edges",
    "validation.seEdges.fail": "Start cannot have incoming edges; End cannot have outgoing edges",
    "validation.reach.rule": "Every node is reachable from Start (via flow or rework edges) and can reach End",
    "validation.reach.failUnreachable": "Node {node} is unreachable from Start",
    "validation.reach.failNoExit": "Node {node} cannot reach End",
    "validation.reach.failMissing": "Start or End is missing; connectivity cannot be checked",
    "validation.acyclic.rule": "The flow graph has no cycles",
    "validation.acyclic.fail": "flow edges form a cycle",
    "validation.nodeKind.rule": "Normal nodes are AI, Human or Co-work",
    "validation.nodeKind.fail": "Node {node} has an invalid type",
    "validation.assign.rule": "Agent nodes have an assignee and a prompt",
    "validation.assign.fail": "Agent node {node} is missing an assignee or a prompt",
    "validation.humanAssign.rule": "Human nodes are assigned to a real person",
    "validation.humanAssign.fail": "Human node {node} needs a real person",
    "validation.defaultL1.rule": "The default L1 is an Agent",
    "validation.defaultL1.fail": "The default L1 must be an Agent",
    "validation.rework.rule": "Rework edges have a guard, a max count, and target normal nodes",
    "validation.rework.fail": "Rework edges need a guard, max count ≥ 1, and a normal-node target",
    "validation.nodup.rule": "No duplicate edges or self-loops",
    "validation.nodup.fail": "Duplicate edges, self-loops, or broken endpoints found",
    "workflows.srcGlobal": "Global",
    "workflows.srcOwn": "Own",
    "workflows.groupOwn": "Workspace-only",
    "workflows.newShared": "New shared workflow",
    "workflows.new": "New workflow",
    "workflows.nameField": "Workflow name",
    "workflows.namePlaceholder": "e.g. Sprint pipeline",
    "workflows.descField": "Description (optional)",
    "workflows.taskCountSwTitle": "Task usage is not counted across workspaces",
    "workflows.taskCountWwTitle": "Tasks in this workspace referencing the template",
    "workflows.nodeCount": "{n} nodes",
    "workflows.reworkCount": "{n} rework edges",
    "workflows.noTaskCount": "not counted across workspaces",
    "workflows.taskCount": "{n} tasks",
    "workflows.defaultL1Line": "Default L1 {name}",
    "workflows.readonlyBanner": "This global definition is read-only; copy it into a workspace to edit.",
    "workflows.publishable": "✓ Ready to publish",
    "workflows.fixCount": "{n} issues to fix: {first}",
    "workflows.fixInEditor": "Fix in editor",
    "workflows.searchPlaceholder": "Search workflows",
    "workflows.filterAria": "Filter by status",
    "workflows.filterPublished": "Published",
    "workflows.filterDraft": "Draft",
    "workflows.libraryTitle": "Workflow library",
    "workflows.libraryHint": "Search and filters affect the list only; the preview resets if the selection is filtered out.",
    "workflows.badgePublished": "Published v{n}",
    "workflows.badgeDraft": "Draft",
    "workflows.badgeDraftBased": "Draft · based on v{n}",
    "workflows.copyToWorkspace": "Copy to workspace",
    "workflows.editNewDraft": "Edit (new draft)",
    "workflows.clearSearch": "Clear search",
    "workflows.globalReadonlyHint": "Global templates are read-only; copy one into a workspace to edit.",
    "workflows.globalReadonlyAction": "Global template is read-only; copy it to this workspace first",
    "workflows.importing": "Importing…",
    "workflows.editor.back": "Workflows",
    "workflows.editor.title": "Edit {name}",
    "workflows.editor.unsaved": "Unsaved",
    "workflows.editor.undo": "Undo",
    "workflows.editor.redo": "Redo",
    "workflows.editor.saveDraft": "Save draft",
    "workflows.editor.publishAria": "Publish current draft",
    "workflows.editor.publishBlockedAria": "Cannot publish yet: {reason}",
    "workflows.editor.publishBlockedToast": "Fix before publishing: {first}",
    "workflows.editor.exitConfirm": "Unsaved changes — what should happen before leaving?",
    "workflows.editor.saveExit": "Save and exit",
    "workflows.editor.discard": "Discard",
    "workflows.editor.autoLayout": "Auto layout",
    "workflows.editor.autoLayoutAria": "Re-stack by flow topology (overrides manual positions)",
    "workflows.editor.editHint": "Drag nodes to move; drag from a node's bottom dot to another node to create a flow edge; click blank space to deselect",
    "workflows.editor.dragShortHint": "Drag nodes to move; connect from a node's bottom dot",
    "workflows.editor.fitWindow": "Fit window",
    "workflows.editor.fitAria": "Zoom the whole graph into view",
    "workflows.editor.canvasTitle": "Workflow editing canvas",
    "workflows.editor.previewCanvasTitle": "Workflow definition preview",
    "workflows.editor.previewHint": "Read-only preview: edges are definition relations, not task run status",
    "workflows.editor.emptyNodes": "This workflow has no nodes yet.",
    "workflows.editor.dragToConnect": "Drag to a target node to create a flow edge",
    "workflows.editor.humanNodeLabel": "Human node",
    "workflows.editor.newNodeLabel": "New node",
    "workflows.editor.unnamedNode": "Unnamed node",
    "workflows.editor.humanGate": "Human gate",
    "workflows.editor.noHumans": "No humans yet; create one on the Agents page first",
    "workflows.editor.noAgents": "No agents yet; create one on the Agents page first",
    "workflows.editor.edgeNeedTwo": "An edge must connect two different nodes",
    "workflows.editor.endNoOut": "End cannot have outgoing edges",
    "workflows.editor.flowNoEnterStart": "flow edges cannot enter Start",
    "workflows.editor.edgeExists": "This edge already exists",
    "workflows.editor.newDraftMissing": "Version not found after opening a new draft",
    "workflows.editor.selectAgentFirst": "Select an Agent node on the canvas first",
    "workflows.editor.humanViaInspector": "Assign a real person to human nodes in the inspector",
    "workflows.editor.currentL1": "Current task L1",
    "workflows.editor.fullscreen": "Fullscreen",
    "workflows.editor.exitFullscreen": "Exit fullscreen",
    "workflows.palette.title": "Agent pool",
    "workflows.palette.tag": "AGENTS",
    "workflows.palette.hint": "Select an Agent node first, then click here to assign it.",
    "workflows.palette.searchPlaceholder": "Search agents",
    "workflows.inspector.title": "Inspector",
    "workflows.inspector.nameLabel": "Name",
    "workflows.inspector.namePlaceholder": "What does this template do",
    "workflows.inspector.ownerLabel": "Task owner",
    "workflows.inspector.assignedShared": "Assigned (shared copy)",
    "workflows.inspector.validationTitle": "Validation",
    "workflows.inspector.addNode": "Add node",
    "workflows.inspector.addAgentNode": "+ Agent node",
    "workflows.inspector.addHumanNode": "+ Human node",
    "workflows.inspector.startEndFixed": "Start and End are fixed — one each; they cannot be added or removed.",
    "workflows.inspector.startNode": "Start node",
    "workflows.inspector.endNode": "End node",
    "workflows.inspector.nodeProps": "Node properties",
    "workflows.inspector.edgeProps": "Edge properties",
    "workflows.inspector.startDesc": "The only entry: no incoming edges and no agent assignment. Once ready, the task owner runs the start step.",
    "workflows.inspector.endDesc": "The only exit: no outgoing edges; once every incoming flow is done it becomes ready and the task owner runs the closing step.",
    "workflows.inspector.typeLocked": "Type (locked after creation)",
    "workflows.inspector.typeAgent": "Agent run",
    "workflows.inspector.typeHuman": "Human gate",
    "workflows.inspector.outcomeField": "Outcome",
    "workflows.inspector.assignField": "Assignee",
    "workflows.inspector.assignSpecific": "Specific agent",
    "workflows.inspector.pickAgent": "Choose an agent…",
    "workflows.inspector.noRole": "No role set",
    "workflows.inspector.promptField": "Prompt (required)",
    "workflows.inspector.modelPlaceholder": "Search models",
    "workflows.inspector.emptyModels": "No models configured (uses the agent's)",
    "workflows.inspector.skillsLabel": "Skills",
    "workflows.inspector.skillPlaceholder": "Add a skill",
    "workflows.inspector.emptySkills": "No skills configured",
    "workflows.inspector.promptPlaceholder": "What this node should do",
    "workflows.inspector.assignHumanLabel": "Assign a person",
    "workflows.inspector.humanPlaceholder": "Choose a person…",
    "workflows.inspector.noteField": "Note (optional)",
    "workflows.inspector.notePlaceholder": "What this gate should confirm",
    "workflows.inspector.outEdges": "Outgoing edges",
    "workflows.inspector.outEdgeItem": "{target} · {kind}",
    "workflows.inspector.noOutEdges": "No outgoing edges",
    "workflows.inspector.addOutEdge": "Add outgoing edge (drag fallback)",
    "workflows.inspector.targetPlaceholder": "Target node…",
    "workflows.inspector.clearSelection": "Deselect",
    "workflows.inspector.deleteNode": "Delete node",
    "workflows.inspector.typeLabel": "Type",
    "workflows.inspector.kindFlow": "flow · next step",
    "workflows.inspector.kindRework": "rework · send back",
    "workflows.inspector.guardField": "Guard (required)",
    "workflows.inspector.guardPlaceholder": "e.g. Acceptance failed",
    "workflows.inspector.maxIterField": "Max runs (≥ 1)",
    "workflows.inspector.reworkHint": "When the guard holds, the target node is sent back; rework edges are excluded from flow cycle checks.",
    "workflows.inspector.labelField": "Label (optional)",
    "workflows.inspector.deleteEdge": "Delete edge",
    "settings.sectionWorkflows": "Shared workflows",
    "settings.sectionWorkflowsDesc": "Global and shared; workspaces reference them read-only until they copy one",
    "settings.instanceSection": "Instance",
    "settings.pluginVersion": "Plugin version",
    "settings.globalSchema": "Global schema",
    "settings.instanceId": "Instance ID",
    "settings.globalLibrary": "Global library",
    "settings.globalSettingsTitle": "Global settings",
    "settings.workspacesTitle": "Workspaces",
    "settings.sessionCount": "{n} sessions",
    "settings.workspaceHint": "Workspace tasks live elsewhere. Open a conversation and use the PiLine panel in the right sidebar.",
    "gate.title": "PiLine human gate",
    "gate.brief": "Choose approve, rework, or abort; the decision is written back to PiLine.",
    "gate.approve": "Approve",
    "gate.rework": "Rework",
    "gate.abort": "Abort",
    "gate.dismiss": "Not now",
    "gate.decided": "Recorded: {decision}",
    "gate.working": "Working…",
    "gate.reworked": "Reworked",
    "gate.done": "Applied",
    "gate.noReworkTarget": "No rework target on this node; approve or abort only",
    "gate.lostReply": "No reply from the host; refresh and retry",
    "empty.noData": "No data",
    "empty.tree": "No agents running",
    "empty.treeHint": "L1/L2 agents appear here once the task starts",
    "empty.tasksRunning": "No running tasks",
    "empty.tasksRunningHint": "Switch to “All” to see the rest.",
    "empty.tasksAll": "No tasks yet",
    "empty.tasksAllHint": "Publish a workflow version, then create a task.",
    "empty.workflows": "No workflows yet",
    "empty.workflowsOwn": "No workspace-only workflows yet",
    "empty.workflowsSwHint": "Create a global template first; copy it into a workspace to edit.",
    "empty.workflowsWwHint": "Define nodes, assignments, and rework rules; publish a version to create tasks.",
    "empty.workflowsGlobal": "No shared workflows yet",
    "empty.workflowsGlobalHint": "Create a workflow on the global settings page, then copy it here to edit.",
    "empty.workflowSearch": "No matching workflows",
    "empty.workflowSearchHint": "Try another keyword or clear the filter.",
    "empty.preview": "Select a workflow above to preview",
    "empty.previewHint": "Click a card to update the preview, then choose Edit to open the editor.",
    "empty.agentsOwn": "No workspace-specific agents",
    "empty.agentsOwnHint": "Create one, or copy from global agents.",
    "empty.agentsShared": "No shared agents",
    "empty.agentsSharedHint": "Shared agents are visible to all workspaces; copy one into a workspace to edit.",
    "empty.agentsGlobal": "No global agents",
    "empty.agentsGlobalHint": "Create them on PiLine's global Agents page (left sidebar).",
    "empty.noMatchAgents": "No matching agents",
    "empty.noMatchItems": "No match; type and press Enter to add",
    "empty.models": "No models yet",
    "empty.skills": "No skills yet",
    "empty.usedBy": "Not used by any node yet",
    "empty.globalSettings": "No global settings yet.",
    "empty.workspaces": "No workspaces yet.",
    "toast.updated": "Updated",
    "toast.taskStarted": "Task started",
    "toast.taskStartedFallback": "task.run unavailable; started via task.start",
    "toast.taskCreated": "Task created",
    "toast.taskUpdated": "Task updated",
    "toast.updateUnsupported": "task.update unavailable; title and description are read-only for now",
    "toast.workflowCreated": "Workflow created",
    "toast.workflowImported": "Workflow imported",
    "toast.workflowImportedShared": "Shared workflow imported",
    "toast.draftSaved": "Draft saved",
    "toast.published": "Published; tasks can now pin this version",
    "toast.newDraftOpened": "Published versions are immutable; opening a new draft for you",
    "toast.draftCreated": "Draft v{n} created",
    "toast.copiedWorkspace": "Copied to this workspace",
    "toast.copiedEditable": "Copied to this workspace; editable now",
    "toast.copiedWorkspacePanel": "Copied to the workspace; edit it in the conversation's PiLine panel",
    "toast.agentCreated": "Agent created",
    "toast.agentSaved": "Agent saved",
    "toast.agentDeleted": "Agent deleted",
    "toast.loadErrorTasks": "Failed to load PiLine: {error}",
    "toast.loadErrorGlobal": "Failed to load PiLine global state: {error}",
    "error.notFound": "Not found; it may have been deleted",
    "error.versionPublished": "Published versions are immutable; a new draft was opened for you",
    "error.notPublished": "This workflow has no published version yet",
    "error.graphInvalid": "Invalid workflow definition: {message}",
    "error.assignment": "Invalid assignment: {message}",
    "error.stateConflict": "This action is not allowed in the current state",
    "error.actionUnsupported": "This action is not supported by the current Host version",
    "error.session": "Session binding failed; please retry",
    "tasks.filterPending": "Needs me",
    "tasks.zen": "ZEN",
    "tasks.zenHint": "Zen shows only blocked and running nodes so you can focus on active work",
    "tasks.zenEmpty": "No blocked or running nodes",
    "tasks.searchPlaceholder": "Search title, ID, or workflow",
    "tasks.emptyFilter": "No matching tasks",
    "tasks.emptyFilterHint": "Try another keyword or clear the filters.",
    "tasks.noticePending": "{n} pending your confirmation",
    "tasks.noticePendingOne": "1 pending your confirmation",
    "tasks.noticeBlocked": "{n} tasks blocked",
    "tasks.noticeBlockedOne": "1 task blocked",
    "tasks.groupCountOne": "1 task",
    "tasks.aggPending": "{n} pending",
    "tasks.aggBlocked": "{n} blocked",
    "tasks.aggRunning": "{n} running",
    "tasks.aggTodo": "{n} not started",
    "tasks.colCurrent": "Current node",
    "tasks.colProgress": "Progress",
    "tasks.colUpdated": "Updated",
    "tasks.actionStart": "Start",
    "tasks.actionComplete": "Complete current node",
    "tasks.titleRequired": "Task title (required)",
    "tasks.newTaskBlocked": "No published workflow available: copy a template from the global panel into this workspace, or create and publish one.",
    "tasks.goWorkflows": "Go to workflows",
    "tasks.clearFilter": "Clear filters",
    "workflows.previewTitle": "Preview",
    "workflows.archive": "Archive",
    "workflows.archiveHint": "Archive (soft-delete) this workflow",
    "workflows.archiveConfirm": "Archive?",
    "workflows.archiveBlocked": "Referenced by {n} tasks; archive-only, cannot be removed",
    "toast.workflowArchived": "Workflow archived",
    "validation.collab.rule": "Collab nodes need an Agent assignee",
    "validation.collab.fail": "Collab node {node} is missing an Agent assignee",
    "workflows.kind.agent": "AI",
    "workflows.kind.human": "Human",
    "workflows.kind.collab": "Co-work",
    "workflows.kindLegend": "Node types",
    "tasks.colButton": "Display",
    "tasks.colDialogTitle": "Visible columns",
    "tasks.colDragHint": "Drag the handle to reorder",
    "tasks.colGripAria": "Reorder the {name} column (arrow keys)",
    "tasks.colRequired": "Required column, cannot be hidden",
    "tasks.colSaveFailed": "Could not save column settings; order restored",
    "tasks.colId": "ID",
    "tasks.colName": "Task name",
    "tasks.colPriority": "Priority",
    "tasks.colModule": "Module",
    "tasks.nodeNoSession": "This node has no session yet",
    "tasks.openNodeSession": "Open {name}'s session",
    "tasks.copyIdTitle": "Click to copy; double-click to insert into the current chat input",
    "tasks.copyIdAria": "Copy task ID {id}",
    "tasks.collapseToTasks": "Collapse to tasks (keep workflows and task rows)",
    "toast.taskIdCopied": "Copied {id}",
    "toast.taskIdCopyFailed": "Copy failed — select the ID manually",
    "toast.taskIdInserted": "Inserted {id} into the input",
    "tasks.insertNoSession": "Open a session first, then double-click the ID to insert",
    "toast.taskIdInsertFailed": "Could not write to the input (the composer is not editable right now)",
    "tasks.detail.moduleLabel": "Module",
    "tasks.detail.createdAtLabel": "Created",
    "tasks.detail.workspaceLabel": "Workspace",
    "toast.taskPathCopied": "Path copied",
    "toast.taskPathCopyFailed": "Could not copy the path",
    "tasks.detail.filesEmpty": "No files in this task yet",
    "tasks.detail.filesTruncated": "Too much content — showing the first 500 entries",
    "tasks.detail.filesLoading": "Loading…",
    "tasks.detail.filesRefresh": "Refresh",
    "tasks.detail.dirCount": "{n} items",
    "tasks.detail.dirCountOne": "1 item",
    "workflows.editor.autoLayoutHint": "Saving re-layouts the whole flow; manual drag positions are not kept.",
    "common.more": "More",
    "tasks.detail.tabBasic": "Overview",
    "tasks.detail.tabWorkspace": "Workspace",
    "tasks.detail.tabFlow": "Flow",
    "tasks.detail.tabsLabel": "Detail tabs",
    "tasks.detail.descEmpty": "No description yet",
    "tasks.detail.descMore": "Show more",
    "tasks.detail.descLess": "Show less",
    "tasks.detail.logsMore": "Show more",
    "tasks.detail.logsLess": "Show less",
    "tasks.detail.resizeHint": "Drag to resize",
    "tasks.detail.groupBasic": "Basics",
    "tasks.detail.copyRelPath": "Copy relative path",
    "tasks.detail.copyAbsPath": "Copy absolute path",
    "tasks.detail.addToInput": "Add to input",
    "tasks.detail.sortName": "Name",
    "tasks.detail.sortByName": "Sort by name",
    "tasks.detail.sortByTime": "Sort by modified time",
    "tasks.detail.dynMore": "Show more",
    "toast.pathAddedToInput": "Added to the input",
    "toast.pathAddFailed": "Could not add to the input",
    "toast.pathNoSession": "Open a conversation first",
    "tasks.detail.groupNote": "Task Note",
    "tasks.note.empty": "No notes yet — record goals, acceptance criteria or specs here.",
    "tasks.note.add": "Add field",
    "tasks.note.hint": "Key: 1–64 chars, letters/digits/._- only",
    "tasks.note.keyInvalid": "Invalid key: 1–64 chars, letters, digits, dot, underscore, hyphen only.",
    "tasks.note.keyPlaceholder": "Key (e.g. goal / spec)",
    "tasks.note.valuePlaceholder": "Content (multi-line supported)",
    "tasks.file.openDsh": "Open in DSH",
    "tasks.file.openFinder": "Reveal in Finder",
    "tasks.file.openFailed": "Could not open the file",
    "tasks.file.sizeCol": "Size",
    "tasks.file.timeCol": "Modified",
    "events.nodeReady": "Node ready",
    "events.nodeComplete": "Node completed",
    "events.nodeBlock": "Node blocked",
    "events.nodeBlocked": "Node blocked",
    "events.nodeClaim": "Node claimed",
    "events.nodeProgress": "Node progress",
    "events.nodeReject": "Node rejected",
    "events.nodeRework": "Node rework",
    "events.taskCreate": "Task created",
    "events.taskStart": "Task started",
    "events.taskComplete": "Task completed",
    "events.taskTerminate": "Task terminating",
    "events.taskTerminated": "Task terminated",
    "events.taskUpdate": "Task updated",
    "events.taskPause": "Task paused",
    "events.taskResume": "Task resuming",
    "events.taskResumed": "Task resumed",
    "events.taskRework": "Task rework",
    "events.taskArchive": "Task archived",
    "tasks.detail.groupExt": "Extended fields",
    "tasks.detail.extEmpty": "No extended fields",
    "tasks.detail.sortTime": "Time",
    "tasks.detail.copyPath": "Copy path",
    "toast.updateFailed": "Could not save, please retry",
    "tasks.zenShowAll": "Show all tasks",
    "tasks.zenExit": "Exit Zen",
    "common.none": "None",
    "tasks.currentNode": "Current node",
    "plural.nodeOne": "1 node",
    "plural.node": "{n} nodes",
    "plural.reworkEdgeOne": "1 rework edge",
    "plural.reworkEdge": "{n} rework edges",
    "plural.usedByOne": "used by 1 node",
    "plural.usedBy": "used by {n} nodes",
    "workflows.scopeOwn": "Own",
    "workflows.scopeGlobal": "Global",
    "workflows.statusDraft": "Draft",
    "workflows.statusPublished": "Published",
    "workflows.readyToPublish": "Ready to publish",
    "time.just_now": "just now",
    "time.minutes_ago": "{n} minutes ago",
    "time.hours_ago": "{n} hours ago",
    "time.yesterday_at": "yesterday {clock}",
    "time.days_ago": "{n} days ago",
    "time.absolute": "{t}",
    "time.minutes_ago_one": "1 minute ago",
    "time.hours_ago_one": "1 hour ago",
    "time.days_ago_one": "1 day ago",
    "tasks.zenHintTitle": "Show only nodes that need attention",
    "plural.taskOne": "1 task",
    "plural.task": "{n} tasks",
    "plural.skillOne": "1 skill",
    "plural.skill": "{n} skills",
    "workflows.preview.startRow": "Start node",
    "workflows.preview.endRow": "End node",
    "tasks.emptyValue": "-",
    "tasks.startInstruction": "Start PiLine task {label} (taskId={id}): call piline_run with taskId {id} so you can spawn its L1.",
    "toast.taskStartFilled": "Start instruction added to the input — press Enter to run",
    "workflows.inspector.startPromptPlaceholder": "What happens at the start? e.g. create work/ and spec/, write the goal into the task note",
    "workflows.inspector.endPromptPlaceholder": "What happens at the end? e.g. write the outcome into the task note and clean up temp files",
    "workflows.inspector.markerRunsByL1": "The task owner (L1) runs this node: it is dispatched when ready, and the flow continues after it reports completion. Skills and models work the same as any other node.",
    "ws.toastCopied": "Copied to clipboard",
    "ws.previewAgentPlaceholder": "Select an agent…",
    "ws.columnsTitle": "Task table columns",
    "ws.defaultOwnerTitle": "Default task owner",
    "ws.defaultOwnerHint": "Used when creating a workflow draft without an explicitly specified default owner; existing workflows and tasks are unaffected.",
    "ws.defaultOwnerUnset": "Not set",
    "ws.defaultOwnerAgentPlaceholder": "Select an agent…",
    "ws.taskDirsTitle": "Task directories",
    "ws.taskDirsRootLabel": "Root",
    "ws.taskDirsNaming": "Naming: <YYMMDD>-T<serial>, dated by the task creation day (Beijing time).",
    "ws.taskDirsEmpty": "No unarchived tasks",
    "ws.taskDirsMissing": "Directory missing",
    "ws.taskDirsOpen": "Open in sidebar",
    "ws.taskDirsCopyFailed": "Copy failed",
    "ws.taskDirsLoadFailed": "Failed to load task directories",
    "ws.configTitle": "Config files",
    "ws.configDesc": "Workspace agent and workflow definitions are saved under config/ (one file each) and written automatically on save; they can live in Git with the repo. Import only adds by default and never overwrites existing definitions.",
    "ws.configDirLabel": "Directory",
    "ws.configAgentFiles": "Agent files",
    "ws.configWorkflowFiles": "Workflow files",
    "ws.configLastExport": "Last export",
    "ws.configLastImport": "Last import",
    "ws.configNever": "Never",
    "ws.configExportBtn": "Export to files",
    "ws.configImportBtn": "Import from files",
    "ws.configImportConfirmBtn": "Confirm import",
    "ws.configImportConfirm": "Import from config/? Existing definitions are not overwritten by default. Continue?",
    "ws.configExportError": "Last export failed",
    "toast.configExported": "Exported to config files",
    "toast.configImported": "Imported from config files",
    "ws.appearanceTitle": "Appearance",
    "ws.appearanceThemeLabel": "Theme",
    "ws.appearanceLangLabel": "Language",
    "ws.projectPromptDesc": "Saved as the system-prompt layer for PiLine-derived agents of this project; save empty to clear.",
    "ws.infoDesc": "Read-only overview: paths, data version and object counts.",
    "ws.columnsDesc": "Changes apply immediately and share the same source of truth as the task table overlay.",
    "ws.taskDirsDesc": "Local directories of the 10 most recent unarchived tasks; click a path to open it in the sidebar.",
    "ws.appearanceDesc": "Browser-local settings; changes apply immediately.",
    "ws.taskDirsStatusUnknown": "Unknown status",
    "ws.sectionNavAria": "Settings section navigation",
    "ws.nav.prompt": "Project Prompt",
    "ws.nav.preferences": "Defaults & Table",
    "ws.nav.appearance": "Appearance",
    "ws.nav.overview": "Overview",
    "ws.preferencesTitle": "Defaults & Table",
    "ws.preferencesDesc": "Configure the default task owner for new workflows and customize task table columns.",
    "ws.overviewTitle": "Workspace Overview",
    "ws.overviewDesc": "Read-only summary of object counts, storage paths, and recent task directories.",
    "ws.statTasks": "Active tasks",
    "ws.statWorkflows": "Active workflows",
    "ws.statAgents": "Agents",
    "ws.statHumans": "Humans",
    "ws.envPathsTitle": "Environment & Paths",
    "ws.colRequiredTag": "Required",
    "dp.gateTitle": "Awaiting your decision",
    "dp.askTitle": "Answer the question",
    "dp.close": "Close",
    "dp.gone": "This item is already handled or no longer exists.",
    "dp.verdict": "Verifier's conclusion",
    "dp.check": "Please check",
    "dp.report": "Report",
    "dp.requirements": "Requirements",
    "dp.spec": "Acceptance contract",
    "dp.branch": "Branch",
    "dp.yourDecision": "Your decision",
    "dp.approveDesc": "Approve and move to the next step.",
    "dp.reworkDesc": "Send back to that step with your note (up to {max} times).",
    "dp.noTarget": "This step has no rework destination.",
    "dp.pickTarget": "Which step to send back to:",
    "dp.reworkCount": "(reworked {n} / {max} times)",
    "dp.abortDesc": "Stop every agent. This cannot be undone.",
    "dp.reworkComment": "Rework note (required)",
    "dp.reworkPlaceholder": "What is wrong and what you expect instead",
    "dp.commentNeed": "Please write a rework note.",
    "dp.decided": "Recorded",
    "dp.later": "Later",
    "dp.working": "Submitting…",
    "dp.submitDecision": "Submit decision",
    "dp.submitRework": "Confirm rework",
    "dp.history": "Decision history",
    "dp.askedBy": "Asked by {name}",
    "dp.pick": "Choose an answer",
    "dp.freeText": "Additional note (optional)",
    "dp.answerNeed": "Choose or type an answer.",
    "dp.submitAnswer": "Submit answer",
    "guide.waiting": "{node} is waiting for your decision",
    "guide.go": "Decide",
    "agents.tree.lastActive": "Last active {t}",
    "agents.tree.tier": "Tier {t}",
    "agents.tree.st.running": "Running",
    "agents.tree.st.idle": "Idle",
    "agents.tree.st.completed": "Done",
    "agents.tree.st.blocked": "Waiting",
    "agents.tree.st.terminated": "Terminated",
    "agents.tree.st.unbound": "Unbound",
    "agents.tree.noActivity": "No activity yet",
    "agents.tree.popLastActive": "Last active",
    "agents.tree.f.status": "Status",
    "agents.tree.f.all": "All",
    "agents.tree.f.task": "All tasks",
    "agents.tree.f.empty": "No agents match the filters",
    "agents.tree.f.emptyHint": "Try another status or task",
    "agents.tree.expandAll": "Expand all",
    "agents.tree.collapseAll": "Collapse all",
    "agents.tree.popRole": "Role",
    "agents.tree.popInstance": "Instance",
    "agents.tree.popTask": "Task",
    "agents.tree.popNode": "Node",
    "agents.tree.st.planned": "Not started",
    "agents.tree.noAgents": "No agents in this workspace yet; L1/L2 appear here once a task starts",
    "skills.configTitle": "Configure skills",
    "skills.refTitle": "Referenced base skills",
    "skills.refHint": "Skills from the system catalog; check to reference.",
    "skills.ownTitle": "This owner's skills",
    "skills.ownHintGlobal": "Skill content is saved with the template, then with the workspace after copying.",
    "skills.ownHintWorkspace": "Skill content is saved in this workspace for its agents and nodes.",
    "skills.tagRef": "Referenced",
    "skills.tagOwn": "Owned",
    "skills.emptyRef": "No base skills available yet",
    "skills.emptyOwn": "No owned skills yet",
    "skills.upload": "Upload skill",
    "skills.uploadAria": "Choose a skill folder (must contain SKILL.md)",
    "skills.editingNew": "Upload skill",
    "skills.editingExisting": "Edit skill",
    "skills.nameLabel": "Name",
    "skills.descLabel": "Description",
    "skills.fileAdd": "Add file",
    "skills.fileAddPlaceholder": "Relative path, e.g. references/x.md",
    "skills.fileRemove": "Remove file",
    "skills.fileExists": "This file already exists",
    "skills.save": "Save skill",
    "skills.back": "Back to list",
    "skills.confirmDelete": "Confirm delete",
    "skills.ownNames": "Owned: {names}",
    "skills.unavailable": "Skills can only be changed in a workspace.",
    "agents.skillField": "Skills",
    "nav.tabSkills": "Skills",
    "skills.wsRootHint": "No project root containing .git was found; paths below resolve against the workspace: {path}",
    "skills.workspaceUnavailable": "No workspace session is bound; only global references are shown.",
    "skills.loadError": "Failed to load skill stats: {error}",
    "skills.count": "{n} items",
    "skills.refsCount": "{n} references",
    "skills.scopeGlobal": "Global",
    "skills.scopeWorkspace": "Workspace",
    "skills.refNode": "{graph} · {node}",
    "skills.statusMissing": "Missing on disk",
    "skills.missingPath": "Directory missing: {path}",
    "skills.emptySystem": "No skills in the system skill directories yet",
    "skills.emptyWorkspace": "No workspace skills yet",
    "skills.sortLabel": "Sort",
    "skills.typeAll": "All",
    "skills.typeAgent": "Pi Agent Skills",
    "skills.typeNode": "Pi Node Skills",
    "skills.sortName": "By name",
    "skills.sortRefs": "By references",
    "skills.emptySearch": "No skills matching “{q}”",
    "skills.emptyFiltered": "No skills match the current filters",
    "skills.searchPlaceholder": "Search Skills",
    "workflows.templateGroup": "Templates",
    "workflows.templateTag": "Template",
    "workflows.templateNote": "Global definitions are templates: copy one to a workspace before creating tasks or assigning.",
    "workflows.templateNeedWorkspace": "Open PiLine in a project workspace first, then copy the template.",
    "instantiate.titleWorkflow": "Workflow template copied to workspace",
    "instantiate.titleAgent": "Agent template copied to workspace",
    "instantiate.workflowCreated": "New workflow",
    "instantiate.agentCreated": "New agent",
    "instantiate.agentReused": "Reused agent",
    "instantiate.skills": "Skills written",
    "instantiate.skipped": "Skipped (same name already exists)",
    "instantiate.warnings": "Warnings",
    "instantiate.open": "Open workspace",
    "toast.instantiateDone": "Copied to workspace: 1 workflow · {agents} agents · {skills} skills ({skipped} skipped)",
    "skills.disown": "Disown",
    "skills.confirmDeleteOwn": "Confirm delete (also removed from this owner)",
    "skills.workspaceRefsFallback": "Workspace references are temporarily unavailable; showing global references only.",
    "skills.typeSystem": "System Skills",
    "skills.typeWorkspace": "WorkSpace Skills",
    "skills.sourceFilterLabel": "Filter by source",
    "skills.shadowedTag": "Shadow",
    "skills.shadowedByWorkspace": "Shadowed by a workspace skill with the same name",
    "skills.shadowedBySystem": "Shadows a system skill with the same name",
    "skills.previewEmpty": "Select a skill to preview",
    "skills.previewError": "Failed to load the preview",
    "skills.previewTitle": "Preview",
    "skills.filesTitle": "Files",
    "skills.binariesNote": "Binary files are listed by name only: {names}",
    "skills.refsTitle": "References",
    "skills.pageTitle": "Skills",
    "skills.fromTitle": "From",
    "skills.fromSystemPath": "System directory {path}",
    "skills.fromProjectPath": "Project directory {path}",
    "skills.fromSystem": "From the system skill catalog",
    "skills.fromProject": "From project .agents/skills",
    "skills.fromOwner": "From {who}",
    "skills.fromMore": "From {who} and {n} more places",
    "skills.refsOnlyNone": "No other references",
    "skills.noneValue": "None"
  }
}`;
    const I18N = JSON.parse(I18N_SOURCE) as { meta: any; zh: Record<string, string>; en: Record<string, string> };
    /* 中文源串 → key：只为「同一中文、同一英文」的键建反查（正本内 6 组同值键英文也相同）。 */
    const I18N_ZH_KEY: Record<string, string> = {};
    for (const i18nKey of Object.keys(I18N.zh)) { const zhValue = I18N.zh[i18nKey]; if (!Object.prototype.hasOwnProperty.call(I18N_ZH_KEY, zhValue)) I18N_ZH_KEY[zhValue] = i18nKey; }
    const PL_LANG_KEY = 'piline.lang';
    /* §6.14 A2：任务页浏览态按工作区落 localStorage（只存可恢复的浏览态，不存抽屉/弹窗/busy）。 */
    const PL_WT_PREFS_PREFIX = 'piline.wt.';
    function readWtPrefs(key) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return {};
        const value = JSON.parse(raw);
        return value && typeof value === 'object' ? value : {};
      } catch { return {}; }
    }
    function writeWtPrefs(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    }
    /* §6.16 E1/E2：抽屉宽度（560–960，默认 720）与上次页签各存一个全局键。 */
    const PL_DRAWER_W_KEY = 'piline.drawerWidth';
    const PL_DRAWER_TAB_KEY = 'piline.drawerTab';
    const DYN_PAGE = 20; /* 动态每页条数（Geeson 第 21 轮第 11 条） */
    /* D6：动态行不再直接暴露内部事件码。已知码给本地化文案；未知码保留原文
       但降级为等宽小字（由调用方以 row.code 标记）。 */
    const EVENT_LABEL_KEYS: any = {
      'node.ready': 'events.nodeReady', 'node.complete': 'events.nodeComplete', 'node.block': 'events.nodeBlock',
      'node.blocked': 'events.nodeBlocked', 'node.claim': 'events.nodeClaim', 'node.progress': 'events.nodeProgress',
      'node.reject': 'events.nodeReject', 'node.rework': 'events.nodeRework',
      'task.create': 'events.taskCreate', 'task.start': 'events.taskStart', 'task.complete': 'events.taskComplete',
      'task.terminate': 'events.taskTerminate', 'task.terminated': 'events.taskTerminated', 'task.update': 'events.taskUpdate',
      'task.pause': 'events.taskPause', 'task.resume': 'events.taskResume', 'task.resumed': 'events.taskResumed',
      'task.rework': 'events.taskRework', 'task.archive': 'events.taskArchive',
    };
    function eventCodeLabel(type: any) {
      const key = EVENT_LABEL_KEYS[String(type || '')];
      if (key) return { known: true, label: tr(key) };
      return { known: false, label: String(type || '') };
    }
    const PL_DRAWER_W = { min: 560, max: 960, def: 720 };
    function readDrawerWidth() {
      try {
        const v = Number(localStorage.getItem(PL_DRAWER_W_KEY));
        if (!Number.isFinite(v) || v <= 0) return PL_DRAWER_W.def;
        return Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, v));
      } catch { return PL_DRAWER_W.def; }
    }
    function readDrawerTab() {
      try { const v = String(localStorage.getItem(PL_DRAWER_TAB_KEY) || ''); return ['b', 'c', 'd'].includes(v) ? v : 'b'; } catch { return 'b'; }
    }
    const PL_LANGS = ['zh', 'en'];
    function readLang() {
      try { const v = String(localStorage.getItem(PL_LANG_KEY) || ''); return PL_LANGS.includes(v) ? v : 'zh'; } catch { return 'zh'; }
    }
    /* Host 错误码 → 字典键（spec §3.3 映射表）；未命中保留 Host 原文，不改错误语义。 */
    const ERROR_CODE_KEY: Record<string, string> = {
      'graph/name': 'validation.requiredField', 'agent/name': 'validation.requiredField',
      'graph/not-found': 'error.notFound', 'version/not-found': 'error.notFound', 'task/not-found': 'error.notFound',
      'node/not-found': 'error.notFound', 'agent/not-found': 'error.notFound',
      'version/published': 'error.versionPublished', 'graph/unpublished': 'error.notPublished',
      'graph/edge': 'error.graphInvalid', 'import/edge': 'error.graphInvalid', 'import/endpoints': 'error.graphInvalid',
      'import/key': 'error.graphInvalid', 'import/nodes': 'error.graphInvalid', 'import/format': 'error.graphInvalid',
      'graph/assignment': 'error.assignment', 'actor/role': 'error.assignment',
      'task/closed': 'error.stateConflict', 'plugin/closed': 'error.stateConflict', 'node/done': 'error.stateConflict', 'node/human-gate': 'error.stateConflict',
      'task/invalid': 'error.actionUnsupported', 'action/missing': 'error.actionUnsupported', 'action/unknown': 'error.actionUnsupported',
      'workspace/session': 'error.session', 'bind/unknown-child': 'error.session',
    };
    const I18N_PROCESS = (globalThis as any).process;
    const I18N_WARN = !I18N_PROCESS || !I18N_PROCESS.env || I18N_PROCESS.env.NODE_ENV !== 'production';
    const i18nWarned = new Set<string>();
    function i18nWarn(what: string, detail: string) {
      if (!I18N_WARN || i18nWarned.has(what + ':' + detail)) return;
      i18nWarned.add(what + ':' + detail);
      try { console.warn('[piline:i18n] ' + what, detail); } catch {}
    }
    const langStore = { lang: readLang(), listeners: new Set<() => void>() };
    function tr(keyOrZh: any, vars?: any): string {
      const src = typeof keyOrZh === 'string' ? keyOrZh : String(keyOrZh == null ? '' : keyOrZh);
      const key = Object.prototype.hasOwnProperty.call(I18N.zh, src) ? src : I18N_ZH_KEY[src];
      let template: string;
      if (key) template = (I18N[langStore.lang] && I18N[langStore.lang][key]) || I18N.zh[key] || key;
      else { i18nWarn('missing key', src); template = src; }
      if (!vars) return template;
      return String(template).replace(/\{([a-zA-Z]+)\}/g, (m: string, name: string) => {
        if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
        i18nWarn('missing placeholder', name + ' @ ' + (key || src));
        return m;
      });
    }
    function errText(message: any, code?: any): string {
      const key = code ? ERROR_CODE_KEY[String(code)] : '';
      if (!key) return message == null ? '' : String(message);
      if (key === 'validation.requiredField') {
        return tr(key, { field: String(code) === 'graph/name' ? tr('workflows.nameField') : tr('agents.nameField') });
      }
      if (key === 'error.graphInvalid' || key === 'error.assignment') return tr(key, { message: message == null ? '' : String(message) });
      return tr(key);
    }
    function notifyLang() { for (const fn of Array.from(langStore.listeners)) { try { fn(); } catch {} } }
    /* 非 React 产生的自有根（SlotGuard 崩溃兜底等）也要带语言属性：切换后全量扫一遍。 */
    function paintPluginLangRoots() {
      const v = langStore.lang === 'en' ? 'en' : 'zh-CN';
      try { for (const el of Array.from(document.querySelectorAll('.pl-root, .pl-overlay-host'))) el.setAttribute('lang', v); } catch {}
    }
    function setLang(next: string) {
      const v = PL_LANGS.includes(next) ? next : 'zh';
      if (v !== langStore.lang) { langStore.lang = v; try { localStorage.setItem(PL_LANG_KEY, v); } catch {} }
      paintPluginLangRoots();
      notifyLang();
      return v;
    }
    function toggleLang() { return setLang(langStore.lang === 'zh' ? 'en' : 'zh'); }
    /* 订阅语言 store：切换后所有已挂载面板／浮层（含 shell.overlay 全屏编辑器）立即重渲染。 */
    function useLang() {
      const [, force] = useState(0);
      useEffect(() => {
        const fn = () => force((x: number) => x + 1);
        langStore.listeners.add(fn);
        return () => { langStore.listeners.delete(fn); };
      }, []);
      return langStore.lang;
    }
    const langAttr = () => langStore.lang === 'en' ? 'en' : 'zh-CN';
    /* 单按钮：14×14 地球图标（圆 + 经线 + 纬线），切换 中文 / EN；
       文字只在窄屏 ⋯ 菜单里出现，主体按钮保持纯图标。 */
    const LANG_BUTTON_PARTS = String(I18N.zh['lang.button'] || '').split(' / ');
    function LangIcon() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' },
        h('circle', { cx: 7, cy: 7, r: 5.5 }),
        h('ellipse', { cx: 7, cy: 7, rx: 2.5, ry: 5.5 }),
        h('path', { d: 'M1.5 7h11M2.7 4.1h8.6M2.7 9.9h8.6' }));
    }
    function LangButton() {
      const lang = useLang();
      return h('button', {
        type: 'button',
        className: 'pl-lang-btn',
        'data-lang': lang,
        title: tr('lang.switchAria'),
        'aria-label': tr('lang.switchAria'),
        onClick: () => toggleLang(),
      },
        h(LangIcon),
        h('span', { className: 'seg zh' + (lang === 'zh' ? ' on' : ''), 'aria-hidden': true }, LANG_BUTTON_PARTS[0] || ''),
        h('span', { className: 'sep', 'aria-hidden': true }, '/'),
        h('span', { className: 'seg en' + (lang === 'en' ? ' on' : ''), 'aria-hidden': true }, LANG_BUTTON_PARTS[1] || ''));
    }
    /* Host 数据枚举值（不是 UI 文案）：Agent.role 用这个字面量表示真人。 */
    const HUMAN_ROLE_ZH = '真人';

    /* ---------- small pure helpers (visuals from the baseline) ---------- */
    const STATUS_LABEL = { todo: 'canvas.nodeStatus.todo', running: 'canvas.nodeStatus.running', blocked: 'canvas.nodeStatus.blocked', done: 'canvas.nodeStatus.done', terminated: 'canvas.nodeStatus.terminated' };
    const formatClock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    /* D5（2026-12-08 口径更正，Lead 正本 shared/time-format.ts）：显示层一律友好相对时间
       （刚刚 / N 分钟前 / N 小时前 / 昨天 {clock} / N 天前，更早走绝对时间，同年不带年份）；
       hover（title）一律绝对时间（12-08 11:17，跨年带年份）。kind/amount 的本地化在 i18n，
       单复数走 pluralText。relativeTime 为历史兼容别名。 */
    const friendlyLabel = f => {
      switch (f.kind) {
        case 'just_now': return tr('time.just_now');
        case 'minutes': return pluralText(f.amount, tr('time.minutes_ago_one'), tr('time.minutes_ago'));
        case 'hours': return pluralText(f.amount, tr('time.hours_ago_one'), tr('time.hours_ago'));
        case 'yesterday': return tr('time.yesterday_at', { clock: f.clock });
        case 'days': return pluralText(f.amount, tr('time.days_ago_one'), tr('time.days_ago'));
        default: return tr('time.absolute', { t: f.absolute });
      }
    };
    const friendlyTimeOf = iso => {
      if (!iso) return null;
      const ms = new Date(iso).getTime();
      return Number.isFinite(ms) ? friendlyTime(ms) : null;
    };
    const timeLabel = iso => { const f = friendlyTimeOf(iso); return f ? friendlyLabel(f) : ''; };
    const relativeTime = iso => timeLabel(iso);
    const timeTitle = value => { if (!value) return ''; const ms = new Date(value).getTime(); return Number.isFinite(ms) ? absoluteTime(ms) : ''; };
    const statusText = s => (s && STATUS_LABEL[s]) ? tr(STATUS_LABEL[s]) : (s || '');
    /* 任务状态（tasks 表实际取值 not_started/running/blocked/completed/terminated，含
       status_reason=paused 归入 blocked）→ 复用既有 canvas.nodeStatus.* 文案键；
       只读展示（WS 任务目录等）禁止回退显示英文原值（阶段 3c §6.30.12 R5）。 */
    const TASK_STATUS_LABEL = { not_started: 'canvas.nodeStatus.todo', running: 'canvas.nodeStatus.running', blocked: 'canvas.nodeStatus.blocked', completed: 'canvas.nodeStatus.done', terminated: 'canvas.nodeStatus.terminated' };
    const taskStatusText = s => (s && TASK_STATUS_LABEL[s]) ? tr(TASK_STATUS_LABEL[s]) : tr('ws.taskDirsStatusUnknown');
    function timeCell(value) { return h('span', { className: 'pl-time', title: timeTitle(value) }, relativeTime(value) || '—'); }
    /* D5 更正（Geeson 2026-12-08）：所有可见时间走 friendlyTime 共享函数——
       正文显示友好相对时间，hover title 用绝对时钟。kind → i18n key 固定映射
       （time.* 由 list-b2 统一维护，本侧不另起 key）。 */
    const TIME_KIND_KEYS = {
      just_now: 'time.just_now', minutes: 'time.minutes_ago', hours: 'time.hours_ago',
      yesterday: 'time.yesterday_at', days: 'time.days_ago', absolute: 'time.absolute',
    };
    function friendlyTimeText(value) {
      const ms = typeof value === 'number' ? value : (value ? Date.parse(value) : NaN);
      const f = friendlyTime(ms);
      const key = TIME_KIND_KEYS[f.kind];
      return tr(key, { n: f.amount ?? '', clock: f.clock || '', absolute: f.absolute });
    }
    function friendlyTimeCell(value) {
      const ms = typeof value === 'number' ? value : (value ? Date.parse(value) : NaN);
      const f = friendlyTime(ms);
      return h('span', { className: 'pl-time', title: f.absolute }, friendlyTimeText(value));
    }
    const PRIORITY_LABEL = ['pri.p0', 'pri.p1', 'pri.p2', 'pri.p3', 'pri.p4'];
    const priorityLabel = p => (p === 0 || p === 1 || p === 2 || p === 3 || p === 4) ? tr(PRIORITY_LABEL[p]) : '';
    const priorityBadge = p => (p === 0 || p === 1 || p === 2 || p === 3 || p === 4) ? `P${p}` : null;

    /* 状态图标（§6.12 S2/S3）：沿用本组件与状态枚举重绘（24 栅格）。
       动效全在 CSS keyframes：running=arc 旋转+中心点节律；blocked=轻微呼吸；
       done/terminated 静态；reduce 偏好下全部停用。颜色走语义令牌。 */
    function StatusIcon({ status, size }) {
      const s = size || 16;
      const ring = h('circle', { className: 'ring', cx: 12, cy: 12, r: 8.4 });
      let cls = 'todo';
      let children = [ring];
      if (status === 'done') {
        cls = 'done';
        children = [ring, h('path', { className: 'check', d: 'M7.6 12.4l3.1 3.2 6.1-7.1' })];
      } else if (status === 'running') {
        cls = 'run';
        children = [
          h('circle', { className: 'track', cx: 12, cy: 12, r: 8.4 }),
          h('circle', { className: 'arc', cx: 12, cy: 12, r: 8.4 }),
          h('circle', { className: 'dot', cx: 12, cy: 12, r: 2.6 }),
        ];
      } else if (status === 'blocked') {
        cls = 'block';
        children = [ring,
          h('rect', { className: 'bar', x: 9.1, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 }),
          h('rect', { className: 'bar', x: 12.6, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 })];
      } else if (status === 'terminated') {
        cls = 'term';
        children = [ring, h('rect', { className: 'bar', x: 8, y: 10.9, width: 8, height: 2.2, rx: 1.1 })];
      }
      return h('span', { className: 'pl-st ' + cls, title: statusText(status), 'aria-label': statusText(status) },
        h('svg', { viewBox: '0 0 24 24', width: s, height: s, style: { width: s + 'px', height: s + 'px' }, 'aria-hidden': true, focusable: 'false' }, children));
    }
    function statusCell(s) {
      return h('span', { className: 'pl-pstatus ' + (s || '') }, h(StatusIcon, { status: s, size: 16 }), statusText(s));
    }

    /* 折叠三角（§6.13 T9）：内联 SVG 三角形，图形本体 12–14px；展开时旋转 90°。
       热区仍由外层 button/span 提供（≥24×24）。 */
    function FoldIcon({ open, size }) {
      const s = size || 14;
      return h('svg', {
        className: 'pl-fold-ico' + (open ? ' open' : ''),
        viewBox: '0 0 12 12', width: s, height: s,
        style: { width: s + 'px', height: s + 'px' },
        'aria-hidden': true, focusable: 'false',
      }, h('path', { d: 'M3.9 2.2 9.4 6l-5.5 3.8z', fill: 'currentColor', stroke: 'none' }));
    }

    /* Avatar: adventurer character on a 12-color light-mid tile (wide hue spread,
       mutually distinct). The tile color is stable per agent (avatar_color when it
       is a palette value, else a hash of the seed — legacy colors fall back to the
       seed); "换一个" also picks a fresh palette color. */
    const MACARON_COLORS = ['#FCA5A5', '#FDBA74', '#FDE68A', '#BEF264', '#86EFAC', '#5EEAD4', '#7DD3FC', '#93C5FD', '#A5B4FC', '#C4B5FD', '#F0ABFC', '#F9A8D4'];
    function macaronFor(seed) {
      let x = 0;
      const s = String(seed || '?');
      for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0;
      return MACARON_COLORS[x % MACARON_COLORS.length];
    }
    function avatarBg(agent) {
      const c = String(agent?.avatarColor || '').toUpperCase();
      return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || '?');
    }
    /* 节点类型标识（spec §8.3.4）：agent=芯片、human=人形、collab=人形+芯片；
       单色内联 SVG，颜色/文字走令牌与 i18n，带 title/aria-label。 */
    function NodeKindIcon({ kind, size, iconOnly }) {
      const k = kind === 'human' ? 'human' : kind === 'collab' ? 'collab' : 'agent';
      const label = tr('workflows.kind.' + k);
      const px = size || 11;
      const shape = {
        agent: h('path', { d: 'M4.5 4.5h7v7h-7zM2.5 6.5h2M11.5 6.5h2M2.5 9.5h2M11.5 9.5h2M6.5 2.5v2M9.5 2.5v2M6.5 11.5v2M9.5 11.5v2' }),
        human: h('path', { d: 'M8 3a2.4 2.4 0 1 1 0 4.8A2.4 2.4 0 0 1 8 3zM3.5 13c.6-2.6 2.4-4 4.5-4 .6 0 1.2.1 1.7.3' }),
        collab: h('path', { d: 'M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5' }),
      }[k];
      return h('span', { className: 'pl-kind-badge ' + k + (iconOnly ? ' icon-only' : ''), title: label, 'aria-label': label, role: 'img' },
        h('svg', { viewBox: '0 0 16 16', width: px, height: px, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true }, shape),
        iconOnly ? null : h('span', null, label));
    }

    function Avatar({ agent, size }) {
      const big = size === 'big';
      const px = typeof size === 'number' ? size : null;
      const name = agent?.displayName || agent?.name || '?';
      const seed = agent?.avatarSeed || agent?.name || name;
      const bg = avatarBg(agent);
      const [broken, setBroken] = useState(false);
      useEffect(() => { setBroken(false); }, [seed]);
      const dims = px || (big ? 38 : 18);
      const box = px ? { width: px, height: px, minWidth: px, borderRadius: Math.round(px * 0.28) } : null;
      if (broken) {
        return h('span', { className: 'pl-avatar pl-avatar-fallback' + (big ? ' big' : ''), title: name, style: { background: bg, color: '#0f172a', ...box } }, name.slice(0, 1).toUpperCase());
      }
      return h('span', { className: 'pl-avatar' + (big ? ' big' : ''), title: name, style: { background: bg, ...box } },
        h('img', { src: `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bg.replace('#', '')}&backgroundType=solid`, alt: name, width: dims, height: dims, loading: 'lazy', onError: () => setBroken(true) }));
    }
    function owner(agent, tier, avatarSize = 18) {
      return h('span', { className: 'pl-flex', style: { display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', overflow: 'hidden' } },
        h('span', { className: 'pl-owner-avatar' }, h(Avatar, { agent, size: avatarSize })),
        h('span', { className: 'pl-owner-name', style: { overflow: 'hidden', textOverflow: 'ellipsis', flex: '0 1 auto' } }, agent?.displayName || agent?.name || '—'),
        tier ? h('span', { className: 'pl-badge ' + String(tier).toLowerCase(), style: { flex: 'none' } }, tier) : null);
    }
    function progress(nodes) {
      const normal = nodes.filter(n => n.nodeRole === 'normal');
      const bar = { display: 'block', width: 9, height: 4, borderRadius: 3 };
      const barColor = n => n.status === 'done' ? 'var(--dsw-alias-state-success-primary)' : n.status === 'running' ? 'var(--dsw-alias-brand-primary)' : n.status === 'blocked' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-border-l1)';
      return h('span', { className: 'pl-prog', style: { display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 2, flex: 'none' } },
        normal.map(n => h('i', { key: n.id, style: { ...bar, background: barColor(n) } })),
        h('span', { style: { color: 'var(--dsw-alias-label-secondary)', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 'var(--pl-font-micro)', marginLeft: 3 } }, `${normal.filter(n => n.status === 'done').length}/${normal.length}`));
    }
    /* 2026-12-08 Lead：单点加固——刷新期间 state 可能只有部分字段（实测 note 保存触发的
       静默刷新里 state.agents 曾为 undefined），agentById(undefined) 会抛 .map of undefined
       并把整个面板打成崩溃边界。这里统一兜底，所有调用点都不再需要重复判空。
       2026-12-11：任务环节记的是共享 Agent 在本工作区的副本（clone:agent:<全局id>），
       而列表给的是共享条目（shared:agent:<全局id>），按 id 查不到就会退回「只有名字」的
       对象、头像按名字文字临时生成。这里把副本 id 别名到共享条目，头像与名称才对得上。 */
    function agentById(agents) {
      const m = new Map((Array.isArray(agents) ? agents : []).map(a => [a.id, a]));
      for (const a of m.values()) {
        if (String(a.id).startsWith('shared:agent:') && a.sourceId) m.set(`clone:agent:${a.sourceId}`, a);
      }
      return m;
    }
    const isShared = id => String(id || '').startsWith('shared:');
    /* 复制模板到工作区的结果摘要（WW 面板 toast 用；SW 全局面板出完整结果弹框）。 */
    const instantiateSummary = (result, tr) => tr('toast.instantiateDone', {
      agents: (result?.agents || []).length,
      skills: (result?.skills || []).length,
      skipped: (result?.skipped || []).length,
    });
    /* 「L1 总负责人」节点显示成真实的人：图的默认 L1 由 shared/l1-owner 解析（剥 shared:
       前缀再匹配），画布、Inspector 与库预览共用同一份结果。 */
    const randomSeed = () => Array.from({ length: 8 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');

    /* Spread onto clickable rows/cards: keyboard operable without extra markup. */
    const pressable = (onClick, extra = {}) => ({
      role: 'button', tabIndex: 0,
      onClick, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e); } },
      ...extra,
    });

    /* ---------- canvas geometry (baseline edge paths) ---------- */
    const sizeOf = role => (role === 'start' || role === 'end') ? { w: 44, h: 44 } : { w: 120, h: 68 };
    /* Deterministic vertical fallback layout when a node lacks x/y. */
    function layoutNodes(nodes) {
      let cursor = 20;
      return nodes.map(n => {
        const key = n.id || n.key;
        const role = n.nodeRole || n.role || 'normal';
        const nx = Number(n.x), ny = Number(n.y);
        const hasXY = Number.isFinite(nx) && Number.isFinite(ny) && !(nx === 0 && ny === 0);
        if (hasXY) return { key, x: nx, y: ny, role };
        const p = { key, x: 40, y: cursor, role };
        cursor += sizeOf(role).h + 26;
        return p;
      });
    }
    function edgePath(a, b, kind, vertical, bulge) {
      const sa = sizeOf(a.role), sb = sizeOf(b.role);
      if (vertical) {
        if (kind === 'rework') {
          const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2;
          /* 2026-12-11 Geeson：多条打回边原来都凸 46px，叠在右侧一条竖带上分不清。
             改为按跨越行数分档（跨得越远弧越靠外），同档再细错开；标签跟着弧顶走。 */
          const mid = Math.max(x1, x2) + (bulge || 46);
          return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, labelX: mid + 2, labelY: (y1 + y2) / 2 };
        }
        return { d: `M${a.x + sa.w / 2},${a.y + sa.h} L${b.x + sb.w / 2},${b.y}`, labelX: 0, labelY: 0 };
      }
      if (kind === 'rework') {
        const x1 = a.x + sa.w / 2, y1 = a.y + sa.h, x2 = b.x + sb.w / 2, y2 = b.y + sb.h;
        const mid = y1 + 52;
        return { d: `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`, labelX: (x1 + x2) / 2, labelY: mid };
      }
      return { d: `M${a.x + sa.w},${a.y + sa.h / 2} L${b.x},${b.y + sb.h / 2}`, labelX: 0, labelY: 0 };
    }
    function canvasSize(nodes, layout) {
      let w = 320, h = 220;
      for (const p of layout) {
        const s = sizeOf(p.role);
        w = Math.max(w, p.x + s.w + 40);
        h = Math.max(h, p.y + s.h + 30);
      }
      return { w, h };
    }

    /* ---------- modal with focus trap + labelled fields ---------- */
    /* scope=true 的弹框限定在插件页面内（.pl-root{position:relative} 下的 absolute
       覆盖，spec §8.2.4）；编辑器全屏态由 .pl-wf-editor.fs 提供定位上下文，自然覆盖视口。 */
    /* 浮层可见矩形：scope 模态挂在 .pl-root 滚动容器里时，absolute/inset:0 会按
       内容高度（1686px）铺开，面板在内容中部、落到可视区外。改为 fixed + 打开时
       实测 .pl-root 可见矩形（编辑器全屏态则用视口），窗口 resize 重算。 */
    function scopeRectOf(el) {
      const fs = el && el.closest ? el.closest('.pl-wf-editor.fs') : null;
      if (fs) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const root = el && el.closest ? el.closest('.pl-root') : null;
      const r = root ? root.getBoundingClientRect() : null;
      return r ? { left: r.left, top: r.top, width: r.width, height: r.height }
        : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    }
    function Modal({ onClose, children, label, scope, wide }) {
      const panelRef = useRef(null);
      const modalRef = useRef(null);
      const [rect, setRect] = useState(null);
      useDialogFocus(panelRef, onClose);
      useEffect(() => {
        if (!scope) return;
        const apply = () => setRect(scopeRectOf(modalRef.current));
        apply();
        window.addEventListener('resize', apply);
        let ro = null;
        const root = modalRef.current && modalRef.current.closest ? modalRef.current.closest('.pl-root') : null;
        if (typeof ResizeObserver !== 'undefined' && root) { ro = new ResizeObserver(apply); ro.observe(root); }
        return () => { window.removeEventListener('resize', apply); if (ro) ro.disconnect(); };
      }, [scope]);
      /* 可见矩形就绪后再补一次首焦点：首帧 visibility:hidden 时焦点陷阱落不到面板。 */
      useEffect(() => {
        if (!scope || !rect) return;
        const panel = panelRef.current;
        if (!panel) return;
        const first = panel.querySelector(FOCUSABLE);
        try { (first || panel).focus(); } catch {}
      }, [scope, rect]);
      const style = scope ? { left: (rect ? rect.left : 0) + 'px', top: (rect ? rect.top : 0) + 'px', width: (rect ? rect.width : 0) + 'px', height: (rect ? rect.height : 0) + 'px', visibility: rect ? 'visible' : 'hidden' } : null;
      return h('div', { ref: modalRef, className: 'pl-modal' + (scope ? ' pl-modal-scope' : ''), style, onClick: onClose, role: 'presentation' },
        h('div', { className: 'pl-modal-panel' + (wide ? ' pl-modal-wide' : ''), ref: panelRef, onClick: e => e.stopPropagation(), role: 'dialog', 'aria-modal': true, 'aria-label': label }, children));
    }

    /* 提示词弹框的作用域矩形：全屏工作流编辑器取视口，否则取最近的面板矩形
       （面板内渲染挂 .pl-root；Agent 编辑页等浮层内渲染挂 .pl-ov-scope /
       .pl-modal-scope，两者都带着面板矩形），兜底整个视口。75%×75% 由
       .pl-pe-panel 的百分比相对这个矩形得出。 */
    function promptScopeRect(el) {
      const fs = el && el.closest ? el.closest('.pl-wf-editor.fs') : null;
      if (fs) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const host = el && el.closest ? el.closest('.pl-root, .pl-ov-scope, .pl-modal-scope') : null;
      const r = host ? host.getBoundingClientRect() : null;
      if (r && r.width > 0 && r.height > 0) return { left: r.left, top: r.top, width: r.width, height: r.height };
      return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    }

    /* ---------- 提示词编辑弹框（任务 B1）：面板矩形 75%×75%，左原值/右编辑，均显示原文 ---------- */
    function PromptEditorDialog({ title, original, value, onApply, onClose }) {
      const panelRef = useRef(null);
      const inputRef = useRef(null);
      const maskRef = useRef(null);
      const backdropRef = useRef(null);
      const [rect, setRect] = useState(null);
      const [draft, setDraft] = useState(value);
      useDialogFocus(panelRef, onClose);
      useEffect(() => {
        const apply = () => setRect(promptScopeRect(maskRef.current));
        apply();
        window.addEventListener('resize', apply);
        let ro = null;
        const host = maskRef.current && maskRef.current.closest
          ? maskRef.current.closest('.pl-root, .pl-ov-scope, .pl-modal-scope, .pl-wf-editor.fs') : null;
        if (typeof ResizeObserver !== 'undefined' && host) { ro = new ResizeObserver(apply); ro.observe(host); }
        return () => { window.removeEventListener('resize', apply); if (ro) ro.disconnect(); };
      }, []);
      /* 可见矩形就绪后再把焦点补到右栏 textarea（首帧 visibility:hidden 时落不到）。 */
      useEffect(() => {
        if (!rect) return;
        const input = inputRef.current;
        try { (input || panelRef.current).focus(); } catch {}
      }, [rect]);
      const applyNow = () => { onApply(draft); onClose(); };
      /* 行级 diff：随每次按键重算（中段过大时纯函数内部退化为整段替换）。 */
      const diff = useMemo(() => diffLines(original, draft), [original, draft]);
      const syncBackdrop = e => {
        const inner = backdropRef.current;
        if (inner) inner.style.transform = 'translateY(' + (-e.currentTarget.scrollTop) + 'px)';
      };
      return h('div', { ref: maskRef, className: 'pl-pe-mask',
        style: { left: (rect ? rect.left : 0) + 'px', top: (rect ? rect.top : 0) + 'px', width: (rect ? rect.width : 0) + 'px', height: (rect ? rect.height : 0) + 'px', visibility: rect ? 'visible' : 'hidden' },
        onClick: onClose, role: 'presentation' },
        h('div', { className: 'pl-pe-panel', ref: panelRef, onClick: e => e.stopPropagation(), role: 'dialog', 'aria-modal': true, 'aria-label': title },
          h('div', { className: 'pl-pe-head' },
            h('h2', null, title),
            h('div', { className: 'pl-pe-head-acts' },
              h('span', { className: 'pl-muted pl-mono pl-pe-diffstat' }, tr('prompt.diffSummary', { added: diff.added, removed: diff.removed })),
              h('span', { className: 'pl-muted pl-mono' }, tr('prompt.chars', { used: [...draft].length })),
              h('button', { className: 'pl-button', onClick: onClose }, tr('common.cancel')),
              h('button', { className: 'pl-button primary', onClick: applyNow }, tr('prompt.apply')))),
          h('div', { className: 'pl-pe-body' },
            h('div', { className: 'pl-pe-pane' },
              h('div', { className: 'pl-pe-pane-head' }, tr('prompt.original')),
              String(original ?? '').trim() === ''
                ? h('div', { className: 'pl-pe-empty pl-muted' }, tr('canvas.noPrompt'))
                : h('div', { className: 'pl-pe-rawlane' },
                    diff.left.map((line, i) => h('div', { key: i, className: 'pl-diff-row' + (line.kind === 'del' ? ' del' : '') }, line.text)))),
            h('div', { className: 'pl-pe-pane' },
              h('div', { className: 'pl-pe-pane-head' }, tr('prompt.editing')),
              h('div', { className: 'pl-pe-edit' },
                h('div', { className: 'pl-pe-lines', 'aria-hidden': 'true' },
                  h('div', { className: 'pl-pe-lines-inner', ref: backdropRef },
                    diff.right.map((line, i) => h('div', { key: i, className: 'pl-diff-row' + (line.kind === 'add' ? ' add' : '') })))),
                h('textarea', { ref: inputRef, className: 'pl-pe-input', value: draft, spellCheck: false, wrap: 'off',
                  onChange: e => setDraft(e.target.value),
                  onScroll: syncBackdrop,
                  onKeyDown: e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); applyNow(); } } }))))));
    }

    /* ---------- 提示词字段（任务 B2）：内联 Markdown 预览 + 编辑按钮 ---------- */
    /* 弹框经 OverlaySlot 发布到宿主浮层，而不是留在字段原位：字段常落在
       .pl-wf-inspector 这类滚动容器里，原位渲染的 fixed 浮层会被容器裁切，
       鼠标命中虽正常，键盘与可访问性工具会判成不可见。 */
    function PromptField({ value, onChange, disabled, height, ariaLabel }) {
      const [snapshot, setSnapshot] = useState(null);
      const slotId = useRef(null);
      if (slotId.current == null) slotId.current = nextOverlayKey();
      const editLabel = ariaLabel || tr('common.edit');
      return h('div', { className: 'pl-pf' },
        h('div', { className: 'pl-pf-preview', style: { height: height || 140 } },
          String(value ?? '').trim() === ''
            ? h('span', { className: 'pl-muted' }, tr('canvas.noPrompt'))
            : h('div', { className: 'pl-md', dangerouslySetInnerHTML: { __html: renderMarkdown(value) } })),
        h('div', { className: 'pl-pf-bar' },
          h('span', { className: 'pl-muted pl-mono' }, tr('prompt.chars', { used: [...(value ?? '')].length })),
          h('button', { className: 'pl-button', disabled, 'aria-label': editLabel,
            onClick: () => setSnapshot(value ?? '') }, tr('common.edit'))),
        h(OverlaySlot, { id: slotId.current },
          snapshot != null ? h(PromptEditorDialog, { title: editLabel, original: snapshot, value: snapshot,
            onApply: next => onChange(next),
            onClose: () => setSnapshot(null) }) : null));
    }

    function Field({ id, label, children }) {
      return h('div', { className: 'pl-field' }, h('label', { htmlFor: id }, label), children);
    }

    function Prompt({ heading, fields, confirmText, busy, onClose, onSubmit }) {
      const [values, setValues] = useState(() => Object.fromEntries(fields.map(f => [f.key, f.value ?? (f.type === 'select' ? (f.options?.[0]?.value ?? '') : '')])));
      const [error, setError] = useState(null);
      const set = (key, v) => setValues(prev => ({ ...prev, [key]: v }));
      const submit = async () => {
        for (const f of fields) if (f.required && !String(values[f.key] ?? '').trim()) { setError(tr('validation.requiredField', { field: f.label })); return; }
        const result = await onSubmit(values);
        if (result && result.ok === false) setError(errText(result.error, result.code));
      };
      return h(Modal, { onClose, label: heading },
        h('h2', null, heading),
        fields.map((f, i) => {
          const id = `pl-f-${f.key}-${i}`;
          return h(Field, { id, label: f.label, key: f.key },
            f.type === 'select'
              ? h('select', { id, className: 'pl-select', value: values[f.key], onChange: e => set(f.key, e.target.value) },
                  (f.options || []).map(o => h('option', { key: o.value, value: o.value }, o.label)))
              : f.type === 'textarea'
                ? h('textarea', { id, className: 'pl-textarea', value: values[f.key], placeholder: f.placeholder || '', onChange: e => set(f.key, e.target.value) })
                : h('input', { id, className: 'pl-input', value: values[f.key], placeholder: f.placeholder || '', onChange: e => set(f.key, e.target.value) }));
        }),
        error ? h('div', { className: 'pl-error', style: { marginBottom: 10 } }, error) : null,
        h('div', { className: 'pl-edit-actions' },
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: onClose }, tr('common.cancel')),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: submit }, confirmText || tr('common.confirm'))));
    }

    function Toast({ text, kind }) { return h('div', { className: 'pl-toast' + (kind === 'error' ? ' error' : ''), role: kind === 'error' ? 'alert' : 'status' }, text); }

    /* ---------- 配置技能弹框（Agent 编辑页与工作流节点属性共用同一份） ----------
       两栏：左＝引用系统技能目录里的底座技能（勾选写入 skills）；右＝本主人的归属技能
       （模板随主人存全文；工作区写项目 .agents/skills/<name>/ 目录，主人只记名字）。
       每一条都标「引用」或「自己的」。规则全部来自 src/shared/owned-skills.ts。 */
    const SKILL_BASE_SOURCES = RESERVED_SKILL_SOURCES.filter(source => source !== 'runtime');

    function skillBaseList(catalog) {
      const seen = new Set();
      const out = [];
      for (const item of (catalog && catalog.skills) || []) {
        const name = String((item && item.name) || '').trim();
        const source = String((item && item.source) || '');
        if (!name || seen.has(name) || !SKILL_BASE_SOURCES.includes(source)) continue;
        seen.add(name);
        out.push({ name, description: String(item.description || '').trim(), source });
      }
      return out.sort((a, b) => a.name.localeCompare(b.name));
    }

    function skillReservedNames(catalog) {
      const names = [];
      for (const item of (catalog && catalog.skills) || []) {
        const name = String((item && item.name) || '').trim();
        const source = String((item && item.source) || '');
        if (name && RESERVED_SKILL_SOURCES.includes(source)) names.push(name);
      }
      return [...new Set(names)];
    }

    function SkillConfigDialog({ scope, skills, ownedSkills, catalog, ownerRef, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }) {
      const baseSkills = useMemo(() => skillBaseList(catalog), [catalog]);
      const baseNames = useMemo(() => baseSkills.map(item => item.name), [baseSkills]);
      const reservedNames = useMemo(() => skillReservedNames(catalog), [catalog]);
      const [refs, setRefs] = useState(() => new Set((skills || []).filter(name => baseNames.includes(name))));
      const [workspaceIndex, setWorkspaceIndex] = useState(() => ((catalog && catalog.ownedSkills) || []).map(item => ({ name: String(item.name || ''), description: String(item.description || '') })));
      const [owned, setOwned] = useState(() => parseOwnedSkills(ownedSkills)
        .map(skill => (scope === 'global' ? { name: skill.name, files: { ...skill.files } } : { name: skill.name }))
        .sort((a, b) => a.name.localeCompare(b.name)));
      const [editing, setEditing] = useState(null);
      const [filePath, setFilePath] = useState('');
      const [confirmName, setConfirmName] = useState('');
      const [error, setError] = useState(null);
      const [busy, setBusy] = useState(false);
      const dirRef = useRef(null);
      const workspace = scope !== 'global';
      const descriptionOf = (name, files) => {
        if (files && files['SKILL.md']) return skillDescriptionOf(files);
        const hit = workspaceIndex.find(item => item.name === name);
        return hit ? hit.description : '';
      };
      const toggleRef = (name, on) => setRefs(prev => {
        const next = new Set(prev);
        if (on) next.add(name); else next.delete(name);
        return next;
      });
      const openEditor = async name => {
        setError(null);
        const current = owned.find(skill => skill.name === name);
        if (!current) return;
        if (scope === 'global') { setEditing({ originalName: name, name, files: { ...(current.files || {}) } }); return; }
        if (!getWorkspaceSkill) { setError(tr('skills.unavailable')); return; }
        setBusy(true);
        const result = await getWorkspaceSkill(name);
        setBusy(false);
        if (!result.ok) { setError(result.error); return; }
        const skill = (result.data && result.data.skill) || {};
        setEditing({ originalName: name, name: String(skill.name || name), files: { ...(skill.files || {}) } });
      };
      const onDirPick = async event => {
        const input = event.target;
        const files = Array.from((input && input.files) || []);
        if (input) input.value = '';
        if (!files.length) return;
        setBusy(true);
        try {
          const entries = await Promise.all((files as any[]).map(async file => ({ path: file.webkitRelativePath || file.name, content: await file.text() })));
          const built = skillFromUpload(entries);
          if (!built.ok) { setError(built.errors.join('；')); return; }
          setEditing({ originalName: '', name: built.name, files: built.files });
          setError(null);
        } catch (e) {
          setError(String((e && e.message) || e));
        } finally { setBusy(false); }
      };
      const setFileContent = (path, value) => setEditing(prev => prev ? { ...prev, files: { ...prev.files, [path]: value } } : prev);
      const removeFile = path => setEditing(prev => {
        if (!prev || path === 'SKILL.md') return prev;
        const files = { ...prev.files };
        delete files[path];
        return { ...prev, files };
      });
      const addFile = () => {
        const path = filePath.trim();
        if (!path) return;
        const pathError = skillFilePathError(path);
        if (pathError) { setError(pathError); return; }
        if (editing && Object.prototype.hasOwnProperty.call(editing.files, path)) { setError(tr('skills.fileExists')); return; }
        setEditing(prev => prev ? { ...prev, files: { ...prev.files, [path]: '' } } : prev);
        setFilePath('');
        setError(null);
      };
      const saveEditing = async () => {
        if (!editing) return;
        const reserved = reservedNames.filter(name => name !== editing.originalName);
        const checked = validateOwnedSkills([{ name: editing.name || 'skill', files: editing.files }], { reservedNames: reserved });
        if (!checked.ok) { setError(checked.errors.join('；')); return; }
        const skill = checked.skills[0];
        if (workspace) {
          if (!saveWorkspaceSkill) { setError(tr('skills.unavailable')); return; }
          setBusy(true);
          if (editing.originalName && editing.originalName !== skill.name && deleteWorkspaceSkill) {
            const removed = await deleteWorkspaceSkill(editing.originalName);
            if (!removed.ok) { setBusy(false); setError(removed.error); return; }
          }
          const saved = await saveWorkspaceSkill({ name: skill.name, files: skill.files });
          setBusy(false);
          if (!saved.ok) { setError(saved.error); return; }
          const list = (saved.data && saved.data.skills) || [];
          setWorkspaceIndex(list.map(item => ({ name: String(item.name || ''), description: String(item.description || '') })));
          setOwned(prev => [...prev.filter(item => item.name !== editing.originalName && item.name !== skill.name), { name: skill.name }].sort((a, b) => a.name.localeCompare(b.name)));
        } else {
          setOwned(prev => [...prev.filter(item => item.name !== editing.originalName && item.name !== skill.name), { name: skill.name, files: skill.files }].sort((a, b) => a.name.localeCompare(b.name)));
        }
        setEditing(null);
        setFilePath('');
        setError(null);
      };
      /* 缺陷二①：取消归属——只把技能从当前主人的归属清单里摘掉（确定并保存主人后
         生效，与其它改动同一批次），磁盘上的目录不动；之后在 WS 统计页里显示为无主。 */
      const disownOwned = name => {
        setOwned(prev => prev.filter(item => item.name !== name));
        setConfirmName('');
        setError(null);
      };
      const removeOwned = async name => {
        if (confirmName !== name) { setConfirmName(name); return; }
        setConfirmName('');
        if (workspace) {
          if (!deleteWorkspaceSkill) { setError(tr('skills.unavailable')); return; }
          setBusy(true);
          const removed = await deleteWorkspaceSkill(name);
          setBusy(false);
          if (!removed.ok) { setError(removed.error); return; }
          const list = (removed.data && removed.data.skills) || [];
          setWorkspaceIndex(list.map(item => ({ name: String(item.name || ''), description: String(item.description || '') })));
        }
        setOwned(prev => prev.filter(item => item.name !== name));
        setError(null);
      };
      /* 引用栏只替换底座技能那一段；不在底座清单里的旧名字与归属技能名都保留。 */
      const apply = () => {
        onApply({
          skills: mergeSkillSelection({
            skills, selectedBase: [...refs], ownedNames: owned.map(item => item.name), baseNames,
            previousOwnedNames: parseOwnedSkills(ownedSkills).map(item => item.name),
          }),
          ownedSkills: workspace ? owned.map(item => ({ name: item.name })) : owned,
        });
        onClose();
      };
      const editorView = editing ? h('div', { className: 'pl-skill-editor' },
        h('div', { className: 'pl-skill-editor-head' },
          h('h3', null, editing.originalName ? tr('skills.editingExisting') : tr('skills.editingNew')),
          h('button', { className: 'pl-mini', onClick: () => { setEditing(null); setFilePath(''); setError(null); } }, tr('skills.back'))),
        h('div', { className: 'pl-skill-meta' },
          h('div', { className: 'pl-skill-kv' }, h('span', null, tr('skills.nameLabel')), h('strong', null, editing.name || '—')),
          h('div', { className: 'pl-skill-kv' }, h('span', null, tr('skills.descLabel')), h('span', null, descriptionOf(editing.name, editing.files) || '—'))),
        h('div', { className: 'pl-skill-files' }, Object.keys(editing.files).sort().map(path => h('div', { className: 'pl-skill-file', key: path },
          h('div', { className: 'pl-skill-file-head' },
            h('code', null, path),
            path === 'SKILL.md' ? null : h('button', { className: 'pl-mini', onClick: () => removeFile(path) }, tr('skills.fileRemove'))),
          h('textarea', { className: 'pl-textarea pl-skill-file-body', value: editing.files[path], spellCheck: false, 'aria-label': path, onChange: e => setFileContent(path, e.target.value) })))),
        h('div', { className: 'pl-skill-addfile' },
          h('input', { className: 'pl-input', value: filePath, placeholder: tr('skills.fileAddPlaceholder'), 'aria-label': tr('skills.fileAddPlaceholder'), onChange: e => setFilePath(e.target.value) }),
          h('button', { className: 'pl-mini', disabled: !filePath.trim(), onClick: addFile }, tr('skills.fileAdd'))),
        h('div', { className: 'pl-edit-actions' },
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: () => { setEditing(null); setFilePath(''); setError(null); } }, tr('common.cancel')),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: saveEditing }, tr('skills.save')))) : null;
      const ownedListView = h('div', { className: 'pl-skill-list' },
        owned.length ? owned.map(item => h('div', { className: 'pl-skill-row own', key: item.name },
          h('div', { className: 'pl-skill-row-main' },
            h('div', { className: 'pl-skill-name' }, item.name, h('span', { className: 'pl-skill-tag own' }, tr('skills.tagOwn'))),
            descriptionOf(item.name, item.files) ? h('div', { className: 'pl-skill-desc' }, descriptionOf(item.name, item.files)) : null),
          h('div', { className: 'pl-skill-row-acts' },
            h('button', { className: 'pl-mini', disabled: busy, onClick: () => openEditor(item.name) }, tr('common.edit')),
            h('button', { className: 'pl-mini', disabled: busy, onClick: () => disownOwned(item.name) }, tr('skills.disown')),
            h('button', { className: 'pl-mini', disabled: busy, onClick: () => removeOwned(item.name) },
              confirmName === item.name ? (workspace ? tr('skills.confirmDeleteOwn') : tr('skills.confirmDelete')) : tr('common.delete')))))
          : h('div', { className: 'pl-agent-note' }, tr('skills.emptyOwn')));
      return h(Modal, { onClose, label: tr('skills.configTitle'), scope: true, wide: true },
        h('h2', null, tr('skills.configTitle')),
        error ? h('div', { className: 'pl-error', style: { marginBottom: 8 } }, error) : null,
        editing ? editorView : h('div', { className: 'pl-skill-cols' },
          h('section', { className: 'pl-skill-col' },
            h('div', { className: 'pl-skill-col-head' }, h('h3', null, tr('skills.refTitle'))),
            h('span', { className: 'pl-muted' }, tr('skills.refHint')),
            h('div', { className: 'pl-skill-list' },
              baseSkills.length ? baseSkills.map(item => h('label', { className: 'pl-skill-row', key: item.name },
                h('input', { type: 'checkbox', checked: refs.has(item.name), onChange: e => toggleRef(item.name, e.target.checked), 'aria-label': item.name }),
                h('div', { className: 'pl-skill-row-main' },
                  h('div', { className: 'pl-skill-name' }, item.name, h('span', { className: 'pl-skill-tag' }, tr('skills.tagRef'))),
                  item.description ? h('div', { className: 'pl-skill-desc' }, item.description) : null)))
                : h('div', { className: 'pl-agent-note' }, tr('skills.emptyRef')))),
          h('section', { className: 'pl-skill-col' },
            h('div', { className: 'pl-skill-col-head' }, h('h3', null, tr('skills.ownTitle')),
              h('button', { className: 'pl-mini', disabled: busy, onClick: () => dirRef.current && dirRef.current.click() }, tr('skills.upload'))),
            h('span', { className: 'pl-muted' }, workspace ? tr('skills.ownHintWorkspace') : tr('skills.ownHintGlobal')),
            ownedListView,
            h('input', { type: 'file', ref: dirRef, multiple: true, webkitdirectory: '', style: { display: 'none' }, 'aria-label': tr('skills.uploadAria'), onChange: onDirPick }))),
        h('div', { className: 'pl-edit-actions' },
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: onClose }, tr('common.cancel')),
          editing ? null : h('button', { className: 'pl-button primary', onClick: apply }, tr('common.confirm'))));
    }

    /* Per-slot crash guard: a render error must not silence the whole entry
       (the host blanks and deactivates a crashed slot entry). The guard keeps
       the other tabs alive and exposes the stack for verification. */
    class SlotGuard extends React.Component {
      constructor(...a) { super(...a); this.state = {}; }
      static getDerivedStateFromError(error) { return { error }; }
      componentDidMount() { (this as any)._plLangOff = () => this.forceUpdate(); langStore.listeners.add((this as any)._plLangOff); }
      componentWillUnmount() { langStore.listeners.delete((this as any)._plLangOff); }
      componentDidCatch(error, info) {
        const key = 'plCrash_' + (this.props.label || 'slot');
        /* 2026-12-08 Lead：栈里第一帧带巨大的插件 URL，会把后续帧挤掉；
           先压掉 URL 再截断，才能看到真正的调用链。 */
        try { window[key] = String(error && error.stack || error).replace(/https?:\/\/[^\s)]+/g, 'URL').slice(0, 1600); } catch {}
        try { window[key + '_tree'] = String((info && info.componentStack) || '').slice(0, 1600); } catch {}
      }
      render() {
        if (this.state.error) {
          return h(PlRoot, null, h('div', { className: 'pl-error' },
            tr('guard.error', { label: this.props.label ? tr(this.props.label) : tr('nav.viewPiLine'), error: String(this.state.error && this.state.error.message || this.state.error) }),
            h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button', onClick: () => this.setState({ error: null }) }, tr('common.retry')))));
        }
        return this.props.children;
      }
    }
    const guarded = (label, component) => props => h(SlotGuard, { label }, h(component, props));

    /* 人工闸门 Action Card：宿主渲染在对话流里，用自己的 React 树；做成组件并在
       内部订阅语言 store，切换语言时卡片就地重渲染（不依赖宿主重渲染）。
       2026-12-10 Geeson：打回必须显示目的地——宿主在 details.reworkTargets 里带
       本节点返工边终点（{nodeId,name}，≤5 条，无边为空数组）。单目标按钮直接
       写「打回 → 目标名」；多目标点击后展开目标列表再执行；零目标置灰并提示。
       点击后有 busy/结果反馈，失败显示错误文案。 */
    function GateCardBody(p) {
      useLang();
      const decision = p?.decision;
      const act = p?.act || (() => {});
      /* 宿主契约（dsh-action-cards ActionCardBodyProps）：卡片内容在 `proposal`
         里（{cardId,title,brief,details}），不是顶层字段。2026-12-10 实测：
         顶层读法全读空 → 标题回落默认值、reworkTargets 恒空、打回恒置灰。 */
      const proposal = p?.proposal || {};
      const detailsRaw = proposal.details && typeof proposal.details === 'object' ? proposal.details : {};
      const targets = Array.isArray(detailsRaw.reworkTargets) ? detailsRaw.reworkTargets.filter(t => t && t.nodeId && t.name).slice(0, 5) : [];
      const [busy, setBusy] = useState(null);
      const [pickOpen, setPickOpen] = useState(false);
      const [result, setResult] = useState(null);
      const done = !!decision;
      const run = async (verb: any, payload: any = undefined) => {
        if (busy || done) return;
        setBusy(verb); setResult(null);
        try {
          const r = await act(verb, payload);
          /* 宿主回执四种：accepted／settled＝成功；refused／unconfirmed＝拒绝；
             undefined＝回执丢失，不能当成功。 */
          if (r === undefined) setResult({ ok: false, verb, error: tr('gate.lostReply') });
          else if (r.status === 'refused' || r.status === 'unconfirmed') setResult({ ok: false, verb, error: String(r.reason || r.status) });
          else setResult({ ok: true, verb });
        } catch (e) { setResult({ ok: false, verb, error: String(e?.message || e) }); }
        finally { setBusy(null); setPickOpen(false); }
      };
      const busyLabel = verb => (busy === verb ? tr('gate.working') : null);
      const single = targets.length === 1 ? targets[0] : null;
      const reworkLabel = single ? `${tr('gate.rework')} → ${single.name}` : tr('gate.rework');
      return h('div', { className: 'pl-gate-card' },
        /* 宿主把标题＋折叠后的说明作为 `summary` 交给正文自行摆放。 */
        p?.summary != null ? h('div', { className: 'pl-gate-summary' }, p.summary) : h('div', null,
          h('h3', null, proposal.title || tr('gate.title')),
          h('p', null, proposal.brief || tr('gate.brief'))),
        h('div', { className: 'pl-gate-actions' },
          h('button', { className: 'pl-button primary', disabled: done || !!busy, onClick: () => run('approve') }, busyLabel('approve') || tr('gate.approve')),
          h('button', {
            className: 'pl-button', disabled: done || !!busy || targets.length === 0,
            title: targets.length === 0 ? tr('gate.noReworkTarget') : (single ? single.name : undefined),
            onClick: () => { if (single) run('rework', { targetNodeId: single.nodeId }); else setPickOpen(v => !v); },
          }, busyLabel('rework') || reworkLabel),
          h('button', { className: 'pl-button', disabled: done || !!busy, onClick: () => run('abort') }, busyLabel('abort') || tr('gate.abort')),
          h('button', { className: 'pl-button', disabled: done || !!busy, onClick: () => run('dismiss') }, tr('gate.dismiss'))),
        pickOpen && targets.length > 1 ? h('div', { className: 'pl-gate-targets' },
          targets.map(t => h('button', { key: t.nodeId, className: 'pl-button', disabled: done || !!busy, onClick: () => run('rework', { targetNodeId: t.nodeId }) },
            `${tr('gate.rework')} → ${t.name}`))) : null,
        targets.length === 0 && !done ? h('div', { className: 'pl-gate-hint' }, tr('gate.noReworkTarget')) : null,
        result ? h('div', { className: 'pl-gate-result' + (result.ok ? '' : ' error') },
          result.ok ? (result.verb === 'rework' ? tr('gate.reworked') : tr('gate.done')) : result.error) : null,
        done ? h('div', { className: 'pl-gate-decision' }, tr('gate.decided', { decision: decision.phase || decision.action || 'decided' })) : null);
    }

    /* ---------- 人机决策面板（A2 / B2，2026-12-10 Geeson 定稿） ----------
       轻决策（Agent 提问）与人工关卡（流程停下等裁决）共用一个面板：列表里点开、
       任务详情里点「确认」、聊天引导卡跳转，都汇到 decisionBus，再由这里呈现。
       数据全部来自工作区快照（tasks / asks），动作走同一个 postAction：
       关卡 → task.gate（applyHumanGate），提问 → ask.answer。面板在 WorkspacePanel
       挂一次；decisionBus 只唤起第一个订阅者，页面与侧栏同时挂载也不会弹两个。 */
    const decisionBus: any = {
      listeners: new Set(),
      open(target) { const first = [...this.listeners][0]; if (first) first(target); },
      subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    };
    const EVENT_LABEL: any = { 'node.complete': 'gate.approve', 'node.rework': 'gate.reworked', 'task.rework': 'gate.reworked', 'task.terminate': 'gate.abort', 'task.terminated': 'gate.abort' };
    const clockOf = ms => { const d = new Date(Number(ms)); return isNaN(d.getTime()) ? '' : d.toTimeString().slice(0, 5); };
    function DecisionPanel({ state, sessionId }) {
      useLang();
      const panelRef = useRef(null);
      const [target, setTarget] = useState(null);
      const [choice, setChoice] = useState('approve');
      const [dest, setDest] = useState(null);
      const [comment, setComment] = useState('');
      const [picked, setPicked] = useState([]);
      const [text, setText] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);
      const [done, setDone] = useState(null);
      useEffect(() => decisionBus.subscribe(t => {
        setTarget(t); setChoice(t.kind === 'gate' ? 'approve' : ''); setDest(null);
        setComment(''); setPicked([]); setText(''); setError(null); setDone(null);
      }), []);
      useDialogFocus(panelRef, () => { if (!busy) setTarget(null); }, !!target);
      if (!target) return null;
      const tasks = state?.tasks || [];
      const asks = state?.asks || [];
      const isGate = target.kind === 'gate';
      const task = isGate ? (tasks.find(t => t.id === target.taskId) || null) : (tasks.find(t => t.id === target.taskId) || null);
      const node = isGate && task ? (task.nodes || []).find(n => n.id === target.nodeId) : null;
      const msg = !isGate ? (asks.find(m => m.id === target.messageId) || target.msg || null) : null;
      const targets = isGate && task
        ? (task.edges || []).filter(e => e.kind === 'rework' && e.fromId === target.nodeId).map(e => {
            const to = (task.nodes || []).find(n => n.id === e.toId);
            return { nodeId: e.toId, name: to?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 };
          }) : [];
      const steps = isGate && task ? (task.nodes || []).filter(n => n.nodeRole !== 'start' && n.nodeRole !== 'end') : [];
      const history = isGate && task
        ? [...(task.decisions || [])].reverse() : [];
      const close = () => { if (!busy) setTarget(null); };
      const toggle = label => setPicked(p => (msg?.multi ? (p.includes(label) ? p.filter(x => x !== label) : [...p, label]) : [label]));
      const answer = picked.length ? (msg?.multi ? JSON.stringify(picked) : picked.join('；')) : text.trim();
      const submit = async () => {
        if (busy) return;
        if (isGate && choice === 'rework') {
          if (!targets.length) return setError(tr('dp.noTarget'));
          if (!comment.trim()) return setError(tr('dp.commentNeed'));
        }
        if (!isGate && !answer) return setError(tr('dp.answerNeed'));
        setBusy(true); setError(null);
        const payload = isGate
          ? { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...(choice === 'rework' ? { targetNodeId: dest || targets[0]?.nodeId } : {}), ...(comment.trim() ? { note: comment.trim() } : {}) }
          : { messageId: target.messageId, answer };
        const r = await postAction('workspace', isGate ? 'task.gate' : 'ask.answer', payload, sessionId);
        setBusy(false);
        if (!r.ok) return setError(errText(r.error, r.code));
        setDone(isGate ? choice : 'answered');
      };
      const Option = (label, desc, on, onClick, key) => h('div', { key, className: 'pl-dp-opt' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on, tabIndex: 0,
        onClick, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } },
        h('span', { className: 'dot' }), h('span', { className: 'tx' }, h('span', { className: 'l' }, label), desc ? h('span', { className: 'd' }, desc) : null));
      return h('div', { className: 'pl-modal pl-modal-dp', onClick: close, role: 'presentation' },
          (() => {
            const head = h('div', { className: 'pl-dp-head' },
              h('span', { className: 'pl-dp-title' }, isGate ? tr('dp.gateTitle') : tr('dp.askTitle')),
              task ? h('span', { className: 'pl-id' }, task.displayId) : null,
              task ? h('span', { className: 'pl-dp-sub' }, task.title) : null,
              h('span', { className: 'pl-spacer' }),
              h('button', { className: 'pl-button ghost', onClick: close, 'aria-label': tr('dp.close') }, '✕'));
            const sec = t => h('div', { className: 'pl-dp-sec' }, t);
            const isStepDone = st => st === 'done' || st === 'completed';
            const flow = h('div', { className: 'pl-dp-flow' }, steps.map((s, i) => [i ? h('span', { key: 'l' + s.id, className: 'ln' + (isStepDone(s.status) ? ' done' : '') }) : null,
              h('span', { key: s.id, className: 'st' + (isStepDone(s.status) ? ' done' : '') + (s.id === node?.id ? ' cur' : '') }, h('i'), s.name)]));
            const verdict = String(task?.note?.verdict || node?.prompt || '');
            const left = h('div', null,
              sec(tr('dp.verdict')),
              verdict ? h('div', { className: 'pl-dp-verdict' }, task?.note?.verdict ? verdict : String(node?.prompt || '')) : null,
              node?.prompt && task?.note?.verdict ? h('div', { className: 'pl-dp-check' }, tr('dp.check'), '：', String(node.prompt).replace(/^人看真实效果[:：]?/, '')) : null,
              h('div', { className: 'pl-dp-links' },
                task?.note?.report ? h('span', { className: 'pl-chip' }, tr('dp.report'), ' · ', String(task.note.report)) : null,
                task?.note?.requirements ? h('span', { className: 'pl-chip' }, tr('dp.requirements')) : null,
                task?.note?.spec ? h('span', { className: 'pl-chip' }, tr('dp.spec')) : null,
                task?.note?.worktree ? h('span', { className: 'pl-chip' }, tr('dp.branch')) : null));
            const pickRework = () => { setChoice('rework'); setDest(targets[0]?.nodeId || null); };
            const right = h('div', null,
              sec(tr('dp.yourDecision')),
              Option(tr('gate.approve'), tr('dp.approveDesc'), choice === 'approve', () => setChoice('approve'), 'a'),
              Option(tr('gate.rework'), targets.length ? tr('dp.reworkDesc', { max: targets[0].max }) : tr('dp.noTarget'), choice === 'rework', pickRework, 'r'),
              choice === 'rework' && targets.length > 1 ? h('div', { className: 'pl-dp-dest' }, tr('dp.pickTarget'),
                targets.map(t => h('button', { key: t.nodeId, className: 'pl-button sm' + (dest === t.nodeId ? ' primary' : ''), onClick: () => setDest(t.nodeId) }, t.name))) : null,
              choice === 'rework' && targets.length === 1 ? h('div', { className: 'pl-dp-dest one' }, '→ ', targets[0].name, ' ', tr('dp.reworkCount', { n: targets[0].used, max: targets[0].max })) : null,
              Option(tr('gate.abort'), tr('dp.abortDesc'), choice === 'abort', () => setChoice('abort'), 'b'),
              choice === 'rework' ? sec(tr('dp.reworkComment')) : null,
              h('textarea', { className: 'pl-dp-text', rows: 3, value: comment, placeholder: tr('dp.reworkPlaceholder'), disabled: busy, onChange: e => setComment(e.target.value) }),
              error ? h('div', { className: 'pl-dp-error', role: 'alert' }, error) : null,
              done ? h('div', { className: 'pl-dp-done' }, tr('dp.decided')) : null,
              h('div', { className: 'pl-dp-bar' },
                h('button', { className: 'pl-button ghost', onClick: close, disabled: busy }, tr('dp.later')),
                h('button', { className: 'pl-button primary' + (choice === 'rework' ? ' warn' : ''), onClick: submit, disabled: busy || !!done },
                  busy ? tr('dp.working') : (done ? tr('dp.decided') : choice === 'approve' ? tr('dp.submitDecision') : choice === 'rework' ? tr('dp.submitRework') : tr('gate.abort')))),
              history.length ? h('div', { className: 'pl-dp-history' }, sec(tr('dp.history')),
                history.map((e, i) => h('div', { key: i, className: 'h' }, h('span', { className: 'pl-chip' }, clockOf(e.createdAt)), h('span', null, tr(EVENT_LABEL[e.type])), e.note ? h('span', { className: 'note' }, String(e.note).slice(0, 80)) : null))) : null);
            const gateBody = h('div', { className: 'pl-dp-body' }, flow, h('div', { className: 'pl-dp-grid' }, left, right));
            const askBody = h('div', { className: 'pl-dp-body' },
              h('div', { className: 'pl-dp-meta' }, tr('dp.askedBy', { name: msg?.fromName || 'Agent' }), msg?.nodeName ? h('span', { className: 'pl-chip' }, msg.nodeName) : null,
                msg?.status === 'expired' ? h('span', { className: 'pl-chip' }, tr('inbox.expired')) : null),
              h('div', { className: 'pl-dp-bg' }, String(msg?.question || '')),
              (msg?.options || []).length ? sec(tr('dp.pick')) : null,
              (msg?.options || []).map((o, i) => Option(o, null, picked.includes(o), () => toggle(o), 'o' + i)),
              h('textarea', { className: 'pl-dp-text', rows: 2, value: text, placeholder: tr('dp.freeText'), disabled: busy || !!done, onChange: e => setText(e.target.value) }),
              error ? h('div', { className: 'pl-dp-error', role: 'alert' }, error) : null,
              done ? h('div', { className: 'pl-dp-done' }, tr('inbox.answered')) : null,
              h('div', { className: 'pl-dp-bar' },
                h('button', { className: 'pl-button ghost', onClick: close, disabled: busy }, tr('dp.later')),
                h('button', { className: 'pl-button primary', onClick: submit, disabled: busy || !!done }, busy ? tr('dp.working') : tr('dp.submitAnswer'))));
            const gone = h('div', { className: 'pl-dp-body' }, tr('dp.gone'),
              h('div', { className: 'pl-dp-bar' }, h('button', { className: 'pl-button', onClick: close }, tr('dp.close'))));
            const body = !task || (isGate ? !node : !msg) ? gone : isGate ? gateBody : askBody;
            return h('div', { className: 'pl-dp-panel' + (isGate ? ' wide' : ''), ref: panelRef, onClick: e => e.stopPropagation(), role: 'dialog', 'aria-modal': true,
              'aria-label': isGate ? tr('dp.gateTitle') : tr('dp.askTitle') }, head, body);
          })());
    }

    /* ---------- 聊天里的关卡引导卡（B1，2026-12-10 Geeson 定稿） ----------
       聊天里只放一张轻引导卡：哪个任务、哪个环节、在等你；点「去裁决」跳到 PiLine
       面板里的完整关卡面板（B2）。卡片由插件按任务状态直接出，不经过模型转抄；
       挂在输入框下方的对话插槽（conversation.composer.dock），有待裁决才出现。 */
    function GateGuide({ sessionId, ctx }) {
      useLang();
      const [hidden, setHidden] = useState(() => new Set());
      /* 对话插槽不一定带会话 id：有就只看本会话，没有就把已加载的工作区快照都看一遍。 */
      const sid = sessionId || latestWorkspaceSessionId();
      const { state } = usePiline('workspace', sid);
      const states = sid && state ? [state] : [...(cache as any).values()].filter((c: any) => c.scope === 'workspace' && c.state).map((c: any) => c.state);
      const pending: any[] = [];
      states.forEach(st => (st?.tasks || []).forEach(t => taskHumanBlocked(t).forEach(n => pending.push({ t, n }))));
      const shown = pending.filter(p => !hidden.has(p.n.id));
      if (!shown.length) return null;
      const go = (t, n) => {
        const target = { kind: 'gate', taskId: t.id, nodeId: n.id };
        decisionBus.open(target);
        try { ctx?.sidebarRight?.openTab?.(TAB_ID, {}); } catch {}
        /* 面板若尚未挂载（侧栏标签第一次打开），等它挂上再唤起一次。 */
        setTimeout(() => decisionBus.open(target), 800);
      };
      return h('div', { className: 'pl-guide', role: 'region', 'aria-label': tr('dp.gateTitle') },
        shown.map(({ t, n }) => h('div', { className: 'pl-guide-card', key: n.id },
          h('span', { className: 'pl-badge l1' }, 'PiLine'),
          h('div', { className: 'pl-guide-tx' },
            h('div', { className: 'l' }, `${t.displayId || ''} ${t.title || ''}`.trim()),
            h('div', { className: 's' }, tr('guide.waiting', { node: n.name }))),
          h('button', { className: 'pl-button primary sm', onClick: () => go(t, n) }, tr('guide.go')),
          h('button', { className: 'pl-button ghost sm', onClick: () => setHidden(prev => new Set(prev).add(n.id)), 'aria-label': tr('dp.later') }, tr('dp.later')))));
    }

    /* ---------- data layer: per-scope snapshot + SSE push ---------- */
    const SCOPES = ['workspace', 'global', 'globalDesign'];
    /* 2026-12-10：缓存按 (scope, sessionId) 分键。此前一个 scope 一个对象，
       页面与侧栏两个挂载点共用：谁后加载就把 cache.workspace.sessionId 改成
       自己的会话，另一个立刻被判 stale（state=null）→ 永久骨架屏。
       workspace 用会话分键，两个挂载点各拿各的；global/globalDesign 没有会话，
       键恒为空串。 */
    const cache = new Map();
    const listeners = Object.fromEntries(SCOPES.map(s => [s, new Set()]));
    function cacheKeyOf(scope, sessionId = undefined) {
      return `${scope}::${scope === 'workspace' ? (sessionId || '') : ''}`;
    }
    function cacheFor(scope, sessionId = undefined) {
      const key = cacheKeyOf(scope, sessionId);
      let c = cache.get(key);
      if (!c) {
        c = { key, scope, sessionId: scope === 'workspace' ? sessionId : undefined, state: null, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null };
        cache.set(key, c);
      }
      return c;
    }
    /* 「最近的工作区会话」：GlobalPanel 的返回会话按钮按 updatedAt 取最新
       有 sessionId 的 workspace 条目（替代旧 cache.workspace.sessionId）。 */
    function latestWorkspaceSessionId() {
      let best: any = null;
      for (const c of Array.from(cache.values()) as any[]) {
        if (c.scope !== 'workspace' || !c.sessionId) continue;
        if (!best || (c.updatedAt || '') > (best.updatedAt || '')) best = c;
      }
      return best ? best.sessionId : undefined;
    }
    /* 某个 scope 当前最新的一份 state（供不持 sessionId 的工具函数读取）。 */
    function latestStateOf(scope) {
      let best: any = null;
      for (const c of Array.from(cache.values()) as any[]) {
        if (c.scope !== scope || !c.state) continue;
        if (!best || (c.updatedAt || '') > (best.updatedAt || '')) best = c;
      }
      return best ? best.state : null;
    }
    let channel = null;
    function notify(scope, sessionId = undefined) {
      cacheFor(scope, sessionId).updatedAt = new Date().toISOString();
      for (const fn of Array.from(listeners[scope] as any) as any[]) { try { fn(); } catch {} }
    }
    function ensureChannel() {
      if (channel || typeof BroadcastChannel === 'undefined') return;
      try {
        channel = new BroadcastChannel('piline:changed');
        channel.onmessage = () => refreshLoadedScopes();
      } catch { channel = null; }
    }
    function subscribe(scope, fn) { listeners[scope].add(fn); ensureChannel(); return () => listeners[scope].delete(fn); }
    /* call() resolves the full JSON envelope ({ ok, data, rev }) so writers can
       adopt the post-commit revision and skip their own SSE echo. */
    async function call(path, options: any = {}) {
      const response = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json', ...(options?.body ? { 'content-type': 'application/json' } : {}) }, ...options });
      let body = null;
      try { body = await response.json(); } catch { throw new Error(`HTTP ${response.status}`); }
      if (!body.ok) {
        /* 保留 Host 错误码：界面用 errText 做本地化映射；未映射时展示原文。 */
        const err: any = new Error(body.error?.message || `HTTP ${response.status}`);
        err.code = body.error?.code;
        throw err;
      }
      return body;
    }
    function pathFor(scope, sessionId) {
      if (scope === 'workspace') return '/api/piline/state' + (sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '');
      if (scope === 'global') return '/api/piline/global';
      return '/api/piline/global/state';
    }
    /* 2026-12-08 Lead：刷新期间曾收到缺少数组字段的 payload，导致
       state.tasks.find(...) 抛「.find of undefined」把整个面板打成崩溃边界
       （实测由任务笔记保存后的静默刷新触发）。这里在唯一入口把已知数组字段
       归一化：缺字段就沿用上一次的值（首次加载则空数组），并留一条 warn
       便于继续追查 Host 侧为什么会少字段。 */
    const STATE_ARRAY_KEYS = ['tasks', 'agents', 'graphs', 'instances', 'workflows', 'taskColumns', 'skills', 'members'];
    function normalizeState(prev, incoming, scope) {
      const next = (incoming && typeof incoming === 'object') ? incoming : {};
      const base = (prev && typeof prev === 'object') ? prev : {};
      const merged = { ...base, ...next };
      const missing = [];
      for (const key of STATE_ARRAY_KEYS) {
        if (Array.isArray(merged[key])) continue;
        merged[key] = Array.isArray(base[key]) ? base[key] : [];
        missing.push(key);
      }
      if (missing.length) { try { console.warn('[piline] state payload missing arrays:', scope, missing.join(',')); } catch {} }
      return merged;
    }

    async function load(scope, sessionId = undefined, opts: any = {}) {
      const c = cacheFor(scope, sessionId);
      /* 请求令牌：同一键并发加载只认最后一次请求的结果，先发后到的不覆盖。 */
      const token = (c.reqToken || 0) + 1;
      c.reqToken = token;
      if (!opts.silent) { c.loading = true; c.failed = false; notify(scope, sessionId); }
      try {
        const res = await call(pathFor(scope, sessionId));
        if (c.reqToken !== token) return;
        c.state = normalizeState(c.state, res.data, scope);
        c.error = null; c.failed = false;
      } catch (e) {
        if (c.reqToken !== token) return;
        /* 2026-12-10：加载失败把该键标为失败；usePiline 据此返回 error，让
           已有错误面板（含重试按钮）出现，而不是永远停在骨架屏。 */
        c.error = e.message || String(e); c.failed = true;
      }
      if (c.reqToken !== token) return;
      c.loading = false;
      notify(scope, sessionId);
    }
    /* 静默补拉所有已加载键：只写 cache + notify，面板自己的草稿、对话框、
       编辑器都是组件本地 state，不受影响（F11 的「数据有更新」提示条照旧）。 */
    function refreshLoadedScopes() {
      for (const c of Array.from(cache.values()) as any[]) if (c.state) load(c.scope, c.sessionId, { silent: true });
    }
    function announceChange() {
      ensureChannel();
      try { channel?.postMessage({ t: Date.now() }); } catch {}
    }
    /* ---------- Host -> Client push: SSE + application-level watchdog ----------
       三层兜底：EventSource 自带连接层重连；Host 每 15s 一帧数据帧心跳
       （{"t":"heartbeat"}）让客户端看得见「还活着」；下面是应用层看门狗，
       处理「连接 open 但再也不来帧」的半开状态。 */
    const SSE_STALE_MS = 45000;        /* ≈3 个心跳周期，容忍单帧抖动 */
    const SSE_WATCHDOG_TICK_MS = 5000; /* 检查频率 */
    const SSE_REBUILD_MIN_GAP_MS = 15000; /* 重建最小间隔，防重连风暴 */
    const sseState = {
      opens: 0, errors: 0, lastRev: null, phase: 'idle',
      lastEventAt: null,   /* 最后一帧（含心跳）到达时间：存活判据 */
      reconnects: 0,       /* 看门狗主动重建次数 */
      lastRebuildAt: 0,
    };
    let stream = null;
    let rebuildNeedsRefetch = false;
    function adoptRevision(rev) {
      if (typeof rev !== 'number') return;
      if (sseState.lastRev === null || rev > sseState.lastRev) sseState.lastRev = rev;
    }
    function ensureStream() {
      if (stream || typeof EventSource === 'undefined') return;
      try {
        /* /events/v2: the v1 exact route leaked into the host process route
           table during a failed activation and cannot be recycled without an
           app restart; the Host now serves this path instead. */
        stream = new EventSource('/api/piline/events/v2');
        stream.onopen = () => {
          sseState.opens += 1;
          sseState.phase = 'open';
          sseState.lastEventAt = Date.now();
          /* 看门狗重建后的首次连通：补拉断线窗口里可能漏掉的写入。 */
          if (rebuildNeedsRefetch) { rebuildNeedsRefetch = false; refreshLoadedScopes(); }
        };
        stream.onerror = () => { sseState.errors += 1; sseState.phase = 'reconnecting'; };
        stream.onmessage = e => {
          sseState.lastEventAt = Date.now(); /* 任何帧（含心跳）都算存活 */
          try {
            const frame = JSON.parse(e.data);
            if (!frame || frame.t === 'heartbeat') return; /* 心跳只续命，不触发拉取 */
            if (typeof frame.rev !== 'number') return;
            if (sseState.lastRev !== null && frame.rev <= sseState.lastRev) return;
            sseState.lastRev = frame.rev;
            /* A revision we have not applied means some other writer committed
               (Agent tool, another tab, external HTTP): pull once per scope. */
            refreshLoadedScopes();
          } catch {}
        };
      } catch { stream = null; }
    }
    /* 半开连接看门狗：onerror 只报连接层错误；Host 卡死或中间层吞帧时连接会
       一直显示 open 却再无任何帧，所以按「最后一帧时间」判死并主动重建。 */
    function watchdogStream() {
      const last = sseState.lastEventAt;
      if (typeof last !== 'number') return;                 /* 还没收到过任何帧 */
      const now = Date.now();
      if (now - last <= SSE_STALE_MS) return;               /* 仍然新鲜 */
      if (now - sseState.lastRebuildAt < SSE_REBUILD_MIN_GAP_MS) return; /* 防风暴 */
      sseState.lastRebuildAt = now;
      sseState.reconnects += 1;
      sseState.phase = 'reconnecting';
      sseState.lastEventAt = now;                           /* 给新连接一个观察窗口 */
      rebuildNeedsRefetch = true;
      try { stream?.close(); } catch {}
      stream = null;
      ensureStream();
    }
    /* Every successful write returns the fresh state: install it, repaint this
       page's views, then tell sibling tabs to pull once. The SSE echo of this
       same write is skipped through the adopted revision. */
    async function postAction(scope, type, payload, sessionId: any = undefined) {
      const path = scope === 'workspace' ? '/api/piline/action' : '/api/piline/global/action';
      /* /global/action returns the design snapshot (agents + graphs), not the
         /global config snapshot; install it where the design page reads it. */
      const target = scope === 'global' ? 'globalDesign' : scope;
      const readonly = isReadonlyAction(scope === 'global' ? 'global' : 'workspace', type, payload);
      try {
        const res = await call(path, { method: 'POST', body: JSON.stringify({ type, payload, sessionId }) });
        /* 只读查询动作返回局部 DTO（如 workspace.taskDirs.get 的 {root, tasks}、
           workspace.prompt.preview、config.status），绝不能流进 normalizeState
           污染 cache.state，也不触发 revision/notify/BroadcastChannel。 */
        if (readonly) return { ok: true, data: res.data };
        const sid = target === 'workspace' ? sessionId : undefined;
        const c = cacheFor(target, sid);
        /* 2026-12-08 Lead：动作响应不一定是完整快照——task.note.set 等写动作只回部分字段。
           统一走 normalizeState：缺字段沿用旧值，绝不让 state 变成半张快照。 */
        c.state = normalizeState(c.state, res.data, target); c.error = null;
        adoptRevision(res.rev);
        notify(target, sid);
        announceChange();
        return { ok: true, data: res.data };
      } catch (e) {
        /* The Host may not ship newer actions yet (task.run, agent.delete,
           task.update): surface the reason so callers can fall back. */
        return { ok: false, error: e.message || String(e), code: (e as any)?.code };
      }
    }
    /* 技能目录动作（skill.save / skill.delete / skill.get）只回技能数据，不是面板快照：
       直接调 action，不把响应当 state 安装，避免把 state.skills 覆盖成技能清单。 */
    async function skillAction(type, payload, sessionId = undefined) {
      try {
        const res = await call('/api/piline/action', { method: 'POST', body: JSON.stringify({ type, payload, sessionId }) });
        adoptRevision(res.rev);
        return { ok: true, data: res.data };
      } catch (e) {
        return { ok: false, error: (e && (e as any).message) || String(e), code: (e && (e as any).code) || undefined };
      }
    }
    async function adoptState(scope, envelope, sessionId = undefined) {
      const c = cacheFor(scope, sessionId);
      c.state = envelope.data; c.error = null; c.failed = false;
      adoptRevision(envelope.rev);
      notify(scope, sessionId);
      announceChange();
    }
    function usePiline(scope, sessionId = undefined) {
      const [, force] = useState(0);
      useEffect(() => {
        ensureChannel();
        const un = subscribe(scope, () => force(x => x + 1));
        const c = cacheFor(scope, sessionId);
        if (!c.state) load(scope, sessionId);
        return un;
      }, [scope, sessionId]);
      const c = cacheFor(scope, sessionId);
      /* 2026-12-10：分键后本挂载点只会看到自己会话的快照，跨会话 stale 已消除。
         失败键返回 error，让错误面板（含重试）出现；有 state 时不因静默刷新
         失败弹错误面板。 */
      const failed = !c.state && (c.failed || c.error);
      return { state: c.state, error: failed ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
    }
    /* Counter of applied store updates, used to surface "data moved" hints
       while a local draft is open instead of silently stale editing. */
    let storeTick = 0;
    function useStoreTick() {
      const [tick, setTick] = useState(storeTick);
      useEffect(() => {
        const un = subscribe('workspace', () => { storeTick += 1; setTick(storeTick); });
        const un2 = subscribe('global', () => { storeTick += 1; setTick(storeTick); });
        const un3 = subscribe('globalDesign', () => { storeTick += 1; setTick(storeTick); });
        return () => { un(); un2(); un3(); };
      }, []);
      return tick;
    }

    /* ---------- overlay store：抽屉/模态渲染在宿主 shell.overlay 插槽 ---------- */
    /* shell.overlay 位于面板组件之外（root 级插槽），与面板不共享 props/state，
       所以面板侧用这个模块级 store + 订阅发布浮层内容，OverlayMount（注册在
       shell.overlay）订阅消费——不复制数据。key 区分多个面板实例的并发浮层。 */
    let overlayLive = false; /* apply() 里成功注入 shell.overlay 后置 true；失败回落为面板内渲染 */
    const overlayStore = { items: new Map(), listeners: new Set() };
    function setOverlay(key, node) {
      if (node) overlayStore.items.set(key, node); else overlayStore.items.delete(key);
      for (const fn of Array.from(overlayStore.listeners) as any[]) { try { fn(); } catch {} }
    }
    function useOverlay() {
      const [, force] = useState(0);
      useEffect(() => {
        const fn = () => force(x => x + 1);
        overlayStore.listeners.add(fn);
        return () => overlayStore.listeners.delete(fn);
      }, []);
      return Array.from(overlayStore.items.values()) as any[];
    }
    function OverlayMount() {
      const items = useOverlay();
      const theme = usePluginTheme();
      useLang(); /* 语言切换后浮层（含 shell.overlay 全屏编辑器）立即重渲染 */
      if (!items.length) return null;
      /* 浮层宿主是第二个自有根：抽屉/模态/全屏工作流编辑器（shell.overlay
         全窗口变体）都挂在这里，所以主题属性挂在这一层，子树全部继承。 */
      return h('div', { className: 'pl-overlay-host', 'data-pl-theme': theme.resolved, lang: langAttr() }, items);
    }
    /* 面板侧出口：overlayLive 时把 children 发布到 shell.overlay（面板内不渲染）；
       注入失败时回落为面板内原位渲染（原 absolute/fixed 行为）。
       D4-B：浮层不遮整页——发布时用隐藏哨兵 span 找到所属 .pl-root，把面板矩形
       写进 --pl-ov-l/t/w/h 四个变量，遮罩与抽屉/模态都被 .pl-ov-scope 圈在面板
       矩形内，对话区不受影响；窗口 resize 时 bump 重算。 */
    function overlayScopeVars(anchorRef) {
      const el: any = anchorRef && anchorRef.current;
      const root = el && el.closest ? el.closest('.pl-root') : null;
      const rect = root ? root.getBoundingClientRect() : null;
      return rect ? {
        '--pl-ov-l': rect.left + 'px', '--pl-ov-t': rect.top + 'px',
        '--pl-ov-w': rect.width + 'px', '--pl-ov-h': rect.height + 'px',
      } : {};
    }
    function OverlaySlot({ id, children }) {
      const anchorRef = useRef(null);
      const [scope, bump] = useState(0);
      useEffect(() => {
        const onResize = () => bump(x => x + 1);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      }, []);
      const sentinel = h('span', { ref: anchorRef, 'aria-hidden': true, style: { display: 'none' } });
      useEffect(() => {
        if (!overlayLive) return;
        const scoped = children
          ? h('div', { className: 'pl-ov-scope', style: overlayScopeVars(anchorRef) as any }, children)
          : null;
        setOverlay(id, scoped);
      }, [id, children, scope]);
      useEffect(() => () => { if (overlayLive) setOverlay(id, null); }, [id]);
      if (overlayLive) return sentinel;
      return children
        ? h('div', { className: 'pl-ov-scope', style: overlayScopeVars(anchorRef) as any }, sentinel, children)
        : null;
    }
    /* 每个面板实例一个稳定 key（useRef 计数即可，模块计数也行）。 */
    let overlayKeySeq = 0;
    function nextOverlayKey() { overlayKeySeq += 1; return 'pl-overlay-' + overlayKeySeq; }

    /* 焦点陷阱：打开时 focus 第一个可聚焦元素，Tab 循环，关闭后归还焦点。 */
    const FOCUSABLE = 'input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])';
    function useDialogFocus(panelRef, onClose, active = true) {
      useEffect(() => {
        if (!active) return;
        const panel = panelRef.current;
        const prev = document.activeElement;
        const first = panel ? panel.querySelector(FOCUSABLE) : null;
        if (first) (first as any).focus();
        const onKey = e => {
          if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
          if (e.key !== 'Tab' || !panel) return;
          const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((x: any) => !(x as any).disabled);
          if (!items.length) return;
          const firstItem = items[0], lastItem = items[items.length - 1];
          if (e.shiftKey && document.activeElement === firstItem) { e.preventDefault(); (lastItem as any).focus(); }
          else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); (firstItem as any).focus(); }
        };
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('keydown', onKey); if (prev && (prev as any).focus) { try { (prev as any).focus(); } catch {} } };
      }, [onClose, active]);
    }

    /* ---------- 插件局部主题（docs/ux-global-spec-v1.md §1）---------- */
    /* 主题只管插件自己：从不调用宿主的主题写入接口，DSH 全局主题永远不被插件改。
       模式 auto|light|dark 存 localStorage；auto 用系统偏好解析成 light|dark，
       两个自有根只带解析后的 data-pl-theme，CSS 侧不回猜 auto。 */
    const PL_THEME_MODES = ['auto', 'light', 'dark'];
    const themeLabel = (mode: string) => tr('theme.' + (PL_THEME_MODES.includes(mode) ? mode : 'auto'));
    const PL_THEME_KEY = 'piline.theme';
    function readThemeMode() {
      try {
        const v = String(localStorage.getItem(PL_THEME_KEY) || '');
        return PL_THEME_MODES.includes(v) ? v : 'auto';
      } catch { return 'auto'; }
    }
    function systemPrefersDark() {
      try { return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; }
    }
    function resolveThemeMode(mode) {
      return mode === 'light' || mode === 'dark' ? mode : (systemPrefersDark() ? 'dark' : 'light');
    }
    /* 模块级 store：首帧就带上已持久化的解析值，避免刷新时先闪一下默认色。 */
    const themeStore = { mode: readThemeMode(), resolved: 'light', listeners: new Set() as any };
    themeStore.resolved = resolveThemeMode(themeStore.mode);
    function notifyTheme() { for (const fn of Array.from(themeStore.listeners) as any[]) { try { fn(); } catch {} } }
    /* React 侧靠 usePluginTheme 重渲染写属性；这次全量扫一遍兜住不是由本次
       重渲染产生的根（例如 SlotGuard 的崩溃兜底根）。 */
    function paintPluginRoots() {
      try { for (const el of Array.from(document.querySelectorAll('[data-pl-theme]'))) el.setAttribute('data-pl-theme', themeStore.resolved); } catch {}
    }
    function setPluginTheme(mode) {
      const next = PL_THEME_MODES.includes(mode) ? mode : 'auto';
      themeStore.mode = next;
      themeStore.resolved = resolveThemeMode(next);
      try { localStorage.setItem(PL_THEME_KEY, next); } catch {}
      paintPluginRoots();
      notifyTheme();
      return next;
    }
    /* 单按钮三态循环：自动 → 亮色 → 暗色 → 自动。 */
    function cyclePluginTheme() {
      const i = PL_THEME_MODES.indexOf(themeStore.mode);
      return setPluginTheme(PL_THEME_MODES[(i + 1) % PL_THEME_MODES.length]);
    }
    function usePluginTheme() {
      const [, force] = useState(0);
      useEffect(() => {
        const fn = () => force(x => x + 1);
        themeStore.listeners.add(fn);
        return () => themeStore.listeners.delete(fn);
      }, []);
      return themeStore;
    }
    /* 插件自有根的兜底外壳：挂载即带当前解析值（错误/骨架态也同色）。
       宽窄只看容器实测宽度（<620 记 narrow），与「是否渲染在右侧栏」的 .compact 无关：
       侧栏被拖宽到 1000+ 时，栅格/左右/比例必须与全局面板一致（workflow-spec §1.6）。 */
    function PlRoot({ className, domRef, children }) {
      const theme = usePluginTheme();
      useLang();
      const localRef = useRef(null);
      const hostRef = domRef || localRef;
      const [narrow, setNarrow] = useState(false);
      useEffect(() => {
        const el: any = hostRef.current;
        if (!el) return;
        const apply = () => setNarrow(el.clientWidth < 620);
        apply();
        if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
        const ro = new ResizeObserver(apply);
        ro.observe(el);
        return () => ro.disconnect();
      }, []);
      return h('div', { ref: hostRef, className: (className || 'pl-root') + (narrow ? ' narrow' : ''), 'data-pl-theme': theme.resolved, lang: langAttr() }, children);
    }

    /* ---------- workflow canvas ---------- */
    const kindRows = (nodes, edges) => wfRows(nodes.map((n: any) => ({ ...n, key: n.id || n.key })), (edges || []).map((e: any) => ({ fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || 'flow' })));
    function Canvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect, layoutOverride }) {
      /* §6.15 C：抽屉实例画布传拓扑布局覆盖（不改库坐标）；编辑器不传，仍用保存坐标。 */
      const layout = useMemo(() => layoutOverride || layoutNodes(nodes), [nodes, layoutOverride]);
      const size = useMemo(() => canvasSize(nodes, layout), [nodes, layout]);
      const pos = useMemo(() => new Map(layout.map(p => [p.key, p])), [layout]);
      /* Callers pass either a Map or the raw agents array; normalize here. */
      const agentMap = useMemo(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
      const keyOf = n => n.id || n.key;
      const fromKey = e => e.fromId || e.fromKey;
      const toKey = e => e.toId || e.toKey;
      const paths = [];
      const labels = [];
      const rows = useMemo(() => kindRows(nodes, edges), [nodes, edges]);
      (edges || []).forEach((e, i) => {
        const a = pos.get(fromKey(e)), b = pos.get(toKey(e));
        if (!a || !b) return;
        const kind = e.kind || 'flow';
        const p = edgePath(a, b, kind, true, kind === 'rework' ? wfReworkBulge(rows, edges, fromKey(e), toKey(e)) : 0);
        paths.push(h('path', {
          key: 'e' + i, className: 'pl-gedge' + (kind === 'rework' ? ' loop' : ''),
          markerEnd: kind === 'rework' ? 'url(#pl-arrow-loop)' : 'url(#pl-arrow)', d: p.d,
        }));
        const label = e.label || (kind === 'rework' && e.maxIterations ? tr('canvas.reworkTag', { n: e.maxIterations }) : '');
        if (label) labels.push(h('text', { key: 'l' + i, className: 'pl-glabel', x: p.labelX, y: p.labelY + 12, textAnchor: 'middle' }, label));
      });
      const cards = (nodes || []).map((n, i) => {
        const key = keyOf(n);
        const p = pos.get(key) || { x: 40 + i * 150, y: 80, role: n.nodeRole || 'normal' };
        const marker = n.nodeRole === 'start' || n.nodeRole === 'end' || n.kind === 'marker';
        if (marker) {
          const done = instance && n.status === 'done';
          return h('div', {
            key, className: 'pl-gnode marker ' + (n.nodeRole === 'start' ? 'start' : 'end') + (done ? ' is-done' : '') + (selectedKey === key ? ' sel' : ''),
            style: { left: p.x, top: p.y }, ...pressable(e => { e.stopPropagation(); onSelect && onSelect(key); }),
          },
            h('div', { className: 'marker-icon' }, n.nodeRole === 'start' ? '▶' : '■'),
            h('div', { className: 'marker-label' }, n.name || (n.nodeRole === 'start' ? tr('canvas.startLabel') : tr('canvas.endLabel'))),
            instance ? h('span', { className: 'gstatus' }, h(StatusIcon, { status: n.status, size: 13 })) : null);
        }
        const statusCls = instance ? (n.status === 'done' ? 'is-done' : n.status === 'running' ? 'is-run' : n.status === 'blocked' ? 'is-block' : '') : '';
        const agent = agentMap ? agentMap.get(n.assigneeAgentId || n.agentId) : null;
        return h('div', {
          key, className: 'pl-gnode ' + statusCls + (selectedKey === key ? ' sel' : ''),
          style: { left: p.x, top: p.y }, ...pressable(e => { e.stopPropagation(); onSelect && onSelect(key); }),
        },
          instance ? h('span', { className: 'gstatus' }, h(StatusIcon, { status: n.status, size: 16 })) : null,
          h('div', { className: 'gname' }, n.displayId ? `${n.displayId} ` : '', n.name, n.nodeRole === 'normal' ? h(NodeKindIcon, { kind: n.kind, size: 10 }) : null),
          h('div', { className: 'gagent' },
            agent ? [h(Avatar, { agent, key: 'a' }), h('span', { key: 'n' }, agent.displayName || agent.name)] : h('span', null, instance ? tr('canvas.unassigned') : (n.assigneeKind === 'l1_owner' ? tr('canvas.l1Owner') : tr('canvas.noAgent')))),
          editable ? h('div', { className: 'gprompt', title: n.prompt || undefined }, n.prompt || tr('canvas.noPrompt')) : null,
          editable ? h('div', { className: 'gxy' }, `x ${Math.round(p.x)} · y ${Math.round(p.y)}`) : null);
      });
      return h('div', {
        className: 'pl-canvas-wrap', onClick: () => onSelect && onSelect(null),
        role: 'application', 'aria-label': instance ? tr('canvas.instanceTitle') : tr('canvas.defTitle'),
      },
        h('div', { className: 'pl-canvas', style: { width: size.w, height: size.h } },
          h('svg', { className: 'pl-edges', viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: 'none', 'aria-hidden': true },
            h('defs', null,
              h('marker', { id: 'pl-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' },
                h('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'var(--dsw-alias-label-secondary)' })),
              h('marker', { id: 'pl-arrow-loop', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' },
                h('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'var(--dsw-alias-state-warn-primary)' })),
            ),
            paths, labels),
          cards));
    }

    function CanvasLegend() {
      return h('div', { style: { display: 'flex', gap: 12, alignItems: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: 'var(--pl-font-xs)', flexWrap: 'wrap' } },
        ['todo', 'running', 'done', 'blocked', 'terminated'].map(s => h('span', { key: s, style: { display: 'inline-flex', gap: 4, alignItems: 'center' } }, h(StatusIcon, { status: s, size: 14 }), statusText(s))));
    }

    /* 画布自适应容器（U7）：scale 与偏移由 shared/canvas-fit 的 fitCenter 计算
       （下限 0.35）；inner 以 left/top 50% + translate(-50%,-50%) 居中，
       左右留白差恒 ≤1px。图例留在底部不参与缩放。 */
    /* mode='contain'：等比装进容器并居中（任务页大画布）。
       mode='width'：只按宽度收敛、允许纵向滚动（抽屉窄而高的流程画布）。
       —— 竖排 8 节点时若强行 contain，会被压到 0.44，节点 46px→20px 肉眼不可读。 */
    function FitToBox({ children, mode = 'contain' }) {
      const boxRef = useRef(null);
      const [fit, setFit] = useState({ scale: 1, dx: 0, dy: 0 });
      useEffect(() => {
        const box = boxRef.current;
        if (!box) return;
        const measure = () => {
          const inner = box.firstElementChild;
          if (!inner) return;
          const cw = inner.scrollWidth || inner.offsetWidth || 1;
          const ch = inner.scrollHeight || inner.offsetHeight || 1;
          const aw = box.clientWidth, ah = box.clientHeight;
          if (!aw || !ah) return;
          if (mode === 'width') {
            setFit({ scale: Math.min(1, aw / Math.max(1, cw)), dx: 0, dy: 0 });
            return;
          }
          setFit(fitCenter(aw, ah, cw, ch));
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(measure);
        ro.observe(box);
        const inner = box.firstElementChild;
        if (inner) ro.observe(inner);
        return () => ro.disconnect();
      }, [children, mode]);
      if (mode === 'width') {
        return h('div', { className: 'pl-fit pl-fit-scroll', ref: boxRef },
          h('div', { className: 'pl-fit-natural', style: { transform: `scale(${fit.scale})` } }, children));
      }
      return h('div', { className: 'pl-fit', ref: boxRef },
        h('div', { className: 'pl-fit-inner', style: { transform: `translate(-50%, -50%) scale(${fit.scale})` } }, children));
    }

    /* Task instance canvas band: what 任务页「工作流视图」opens. */
    function TaskCanvas({ task, agents, onClose, backLabel }) {
      return h(React.Fragment, null,
        h('div', { className: 'pl-instance-band' },
          h('span', { className: 'pl-id' }, task.displayId),
          h('strong', null, task.title),
          statusCell(task.status),
          progress(task.nodes),
          task.priority != null && priorityBadge(task.priority) ? h('span', { className: 'pl-pri p' + task.priority }, 'P' + task.priority) : null,
          task.cycle ? h('span', { className: 'pl-cycle' }, task.cycle) : null,
          h('span', { className: 'pl-time', title: timeTitle(task.updatedAt) }, tr('common.updatedAge', { age: relativeTime(task.updatedAt) || '—' })),
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-mini', onClick: onClose }, backLabel || tr('common.closeCanvas'))),
        h('div', { className: 'pl-canvas-wrap', style: { marginBottom: 12 } },
          h(Canvas, { nodes: task.nodes || [], edges: task.edges || [], agents, instance: true }),
          h('div', { className: 'pl-canvas-foot' },
            h(CanvasLegend, null),
            h('span', null, tr('canvas.instanceHint'))),
        ),
        h('div', { className: 'pl-snap-note' }, tr('canvas.instanceSnapshot')),
      );
    }

    /* ---------- workspace panel ---------- */
    /* Relative age that "walks" every second (C): <5s 刚刚, <60s N 秒前,
       <60min N 分钟前, otherwise the wall clock. Data writes reset the age
       automatically because it is recomputed from updatedAt on every tick. */
    /* LiveBadge「最后同步」：显示层友好时间（每 tick 重算），title 仍是绝对时间。 */
    function ageText(updatedAt, now = Date.now()) {
      if (!updatedAt) return '';
      const ts = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
      if (!Number.isFinite(ts)) return '';
      return friendlyLabel(friendlyTime(ts, now));
    }
    /* Invisible helper: closes transient surfaces (add-entry menu) on Escape. */
    function EscapeCatch({ onEscape }) {
      useEffect(() => {
        const f = e => { if (e.key === 'Escape') onEscape(); };
        window.addEventListener('keydown', f);
        return () => window.removeEventListener('keydown', f);
      }, [onEscape]);
      return null;
    }
    /* D5=A：相对时间短格式（shortAge/timeCellShort）已删除；全插件一律绝对时间。 */
    function useTick(ms) {
      const [, set] = useState(0);
      useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, [ms]);
    }
    /* 徽标语义＝「最后同步」（cache.updatedAt 是最后一次成功拉取/写入落地的时间），
       不再是心跳年龄；phase 三态：open→实时、reconnecting→重连中、其余→离线。
       点击即手动触发一次全 scope 静默刷新。 */
    function LiveBadge({ updatedAt }) {
      useTick(1000);
      const phase = sseState.phase;
      const live = phase === 'open';
      const waiting = phase === 'reconnecting';
      const age = updatedAt ? ageText(updatedAt) : null;
      const text = live ? (age ? tr('live.badge.live', { age: age }) : tr('live.plain.live'))
        : waiting ? (age ? tr('live.badge.reconnect', { age: age }) : tr('live.badge.reconnect', { age: '—' }))
        : (age ? tr('live.badge.offline', { age: age }) : tr('live.plain.offline'));
      const title = live ? tr('live.tooltip.live')
        : waiting ? tr('live.tooltip.reconnect')
        : tr('live.tooltip.offline');
      return h('button', {
        type: 'button',
        className: 'pl-live' + (live ? ' on' : '') + (waiting ? ' wait' : ''),
        title,
        'aria-label': title,
        onClick: () => refreshLoadedScopes(),
      }, h('span', { className: 'dot', 'aria-hidden': true }), h('span', null, text));
    }

    /* 主题单按钮：14×14 内联图标（自动=对比圆 / 亮色=太阳 / 暗色=月亮），
       循环 自动 → 亮色 → 暗色 → 自动；只影响本插件。文字只在窄屏 ⋯ 菜单里出现。 */
    function ThemeIcon({ mode }) {
      const box = { width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' };
      if (mode === 'light') {
        return h('svg', box,
          h('circle', { cx: 7, cy: 7, r: 3 }),
          h('path', { d: 'M7 1.2v1.5M7 11.3v1.5M1.2 7h1.5M11.3 7h1.5M2.9 2.9l1.1 1.1M10 10l1.1 1.1M11.1 2.9L10 4M4 10l-1.1 1.1' }));
      }
      if (mode === 'dark') {
        return h('svg', box, h('path', { d: 'M11 2.6A6 6 0 1 0 13.4 11A5 5 0 0 1 11 2.6' }));
      }
      return h('svg', box,
        h('circle', { cx: 7, cy: 7, r: 5.5 }),
        h('path', { d: 'M7 1.5a5.5 5.5 0 0 1 0 11z', fill: 'currentColor', stroke: 'none' }));
    }
    function ThemeButton() {
      const theme = usePluginTheme();
      const mode = theme.mode || 'auto';
      const label = themeLabel(mode);
      return h('button', {
        type: 'button',
        className: 'pl-theme-btn' + (mode === 'auto' ? '' : ' on'),
        title: tr('theme.ariaCycle', { mode: tr('theme.' + mode) }),
        'aria-label': tr('theme.ariaCycle', { mode: tr('theme.' + mode) }),
        onClick: () => cyclePluginTheme(),
      },
        h(ThemeIcon, { mode }),
        h('span', { className: 't' }, label));
    }

    /* D16=A（2026-12-08 Geeson 拍板）：L1 是 subagent，必须挂在「正在运行的会话」下派生；
       面板点按钮时若该会话空闲，`agents.get(sessionId)` 取不到父 Agent，只能 l1Pending。
       所以「开始」不再直接打 HTTP，而是把一条启动指令**预填进当前会话输入框**——
       用户回车即开跑，模型按指令调 piline_run 完成派生。
       输入框通道不可用时才退回旧的 HTTP 启动（会话恰好 live 时仍能派生）。 */
    async function runTask(act, taskId, setToast, ctx = null, sessionId = null, task = null) {
      const label = task ? `${task.displayId || ''} ${task.title || ''}`.trim() : '';
      const instruction = tr('tasks.startInstruction', { id: taskId, label: label || taskId });
      if (ctx && sessionId) {
        const put = appendToComposer(ctx, sessionId, instruction);
        if (put && put.ok) { if (setToast) setToast({ text: tr('toast.taskStartFilled') }); return { ok: true, filled: true }; }
      }
      let r = await act('task.run', { taskId }, null);
      if (!r.ok && /Unknown action/i.test(r.error || '')) {
        r = await act('task.start', { taskId }, tr('toast.taskStartedFallback'));
        return r;
      }
      if (r.ok) { if (setToast) setToast({ text: tr('toast.taskStarted') }); }
      return r;
    }

    function WorkspacePanel({ sessionId, compact = false, ctx }) {
      const theme = usePluginTheme();
      useLang();
      const { state, error, reload, updatedAt } = usePiline('workspace', sessionId);
      const [tab, setTab] = useState('tasks');
      const [busy, setBusy] = useState(false);
      const [toast, setToast] = useState(null);
      const [selectedGraph, setSelectedGraph] = useState(null);
      const [detail, setDetail] = useState(null);
      const [editTask, setEditTask] = useState(null);
      const [dialog, setDialog] = useState(null);
      /* §6.7：新建任务走独立对话框（工作流分组、必填标记、无已发布工作流阻断态）。 */
      const [newTaskOpen, setNewTaskOpen] = useState(false);
      const [canvasTaskId, setCanvasTaskId] = useState(null);
      const [moreOpen, setMoreOpen] = useState(false);
      /* §6.2：右树宽度跨标签页保持（当次会话记忆，不落 localStorage）。 */
      const [treeW, setTreeW] = useState(320);
      const rootRef = useRef(null);
      const overlayKeyRef = useRef(null);
      if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
      const [headNarrow, setHeadNarrow] = useState(false);
      useEffect(() => {
        const el = rootRef.current;
        if (!el) return;
        const apply = () => setHeadNarrow(el.clientWidth < 620);
        apply();
        if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
        const ro = new ResizeObserver(apply);
        ro.observe(el);
        return () => ro.disconnect();
      }, []);
      const tick = useStoreTick();
      const tickAtEdit = useRef(null);
      useEffect(() => { if (!toast || toast.sticky) return; const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);
      /* Editing guard: when a draft is open and any store update lands from
         another writer, say so instead of silently mixing versions. */
      const draftOpen = !!dialog || !!editTask || newTaskOpen;
      useEffect(() => { if (draftOpen) { if (tickAtEdit.current === null) tickAtEdit.current = tick; } else tickAtEdit.current = null; }, [draftOpen, tick]);
      const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;

      const act = useCallback(async (type, payload, doneMessage, errorKind) => {
        setBusy(true);
        const result = await postAction('workspace', type, payload, sessionId);
        setBusy(false);
        if (result.ok) { if (doneMessage !== false) setToast({ text: doneMessage || tr('toast.updated') }); return { ok: true, data: result.data }; }
        setToast({ text: errText(result.error, result.code), kind: 'error' });
        return result;
      }, [sessionId]);

      const agents = state ? agentById(state.agents) : new Map();
      const openTask = task => setDetail(task);
      const startTask = id => runTask(act, id, setToast, ctx, sessionId, (state?.tasks || []).find(t => t.id === id) || null);
      const publishedGraphs = (state?.graphs || []).filter(g => g.versionStatus === 'published');
      const createTask = () => { setNewTaskOpen(true); };
      /* §6.7：创建成功→关闭对话框、toast、刷新并打开新任务详情。 */
      const submitNewTask = async values => {
        const before = new Set((state?.tasks || []).map(t => t.id));
        const payload: any = { graphId: values.graphId, title: values.title, description: values.description, priority: values.priority === '' ? 2 : Number(values.priority) };
        if (values.cycle) payload.cycle = values.cycle;
        const r = await act('task.create', payload, tr('toast.taskCreated'));
        if (r.ok) {
          setNewTaskOpen(false);
          const created = ((r.data && r.data.tasks) || []).find(t => !before.has(t.id));
          if (created) setDetail(created);
        }
        return r;
      };
      const saveTaskEdit = async values => {
        const payload: any = { taskId: editTask.id, title: values.title, description: values.description };
        if (values.priority !== '') payload.priority = Number(values.priority); else payload.priority = null;
        payload.cycle = values.cycle || null;
        const r = await act('task.update', payload, tr('toast.taskUpdated'));
        if (!r.ok && /Unknown action/i.test(r.error || '')) {
          setToast({ text: tr('toast.updateUnsupported'), kind: 'error' });
          return { ok: false };
        }
        if (r.ok) setEditTask(null);
        return r;
      };

      if (error && !state) return h(PlRoot, { className: 'pl-root' + (compact ? ' compact' : '') }, h('div', { className: 'pl-error' }, tr('toast.loadErrorTasks', { error: error }), h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button primary', onClick: reload }, tr('common.retry')))));
      /* 加载态：首次进入骨架 3 行（灰块），不再空白。 */
      if (!state) return h(PlRoot, { className: 'pl-root' + (compact ? ' compact' : '') }, h('div', { className: 'pl-skel', 'aria-label': tr('common.loading') }, [0, 1, 2].map(i => h('div', { key: i, className: 'pl-skel-row' }))));

      const overlayKey = overlayKeyRef.current;

      /* RP R2 角标：待决策数＝待人工环节 + 未答提问。 */
      const decisionCount = (Array.isArray(state.asks) ? state.asks.length : 0)
        + (state.tasks || []).reduce((acc, t) => acc + taskHumanBlocked(t).length, 0);
      const detailTask = detail ? (state.tasks.find(t => t.id === detail.id) || detail) : null;
      const canvasTask = canvasTaskId ? state.tasks.find(t => t.id === canvasTaskId) : null;
      const treeData = Array.isArray(state.agentTree) ? state.agentTree : (state.agentTree?.roots || state.agentTree?.flat || null);
      return h(PlRoot, { domRef: rootRef, className: 'pl-root' + (compact ? ' compact' : '') },
        h(DecisionPanel, { state, sessionId }),
        h('div', { className: 'pl-head' },
          h('div', { className: 'pl-brand' }, h(Icon, { size: 16 }), h('div', null, h('h1', null, 'PiLine'), h('p', null, tr('nav.pageTasks')))),
          h('div', { className: 'pl-tabs', role: 'tablist', 'aria-label': tr('nav.viewPiLine') },
            ['tasks', 'workflows', 'agents', 'skills', 'settings'].map(key => h('button', { key, role: 'tab', 'aria-selected': tab === key, className: tab === key ? 'on' : '', onClick: () => { setTab(key); setDetail(null); setCanvasTaskId(null); setEditTask(null); setDialog(null); setNewTaskOpen(false); if (key === 'workflows' && !selectedGraph) setSelectedGraph(state.graphs[0]?.id || null); } }, key === 'tasks' ? h(React.Fragment, null, tr('nav.tabTasks'), decisionCount ? h('span', { className: 'pl-tab-badge' }, decisionCount > 99 ? '99+' : decisionCount) : null) : key === 'workflows' ? tr('nav.tabWorkflows') : key === 'agents' ? tr('nav.tabAgents') : key === 'skills' ? tr('nav.tabSkills') : tr('nav.tabSettings')))),
          h('div', { className: 'pl-spacer' }),
          /* §6.3：任务页一级页头右侧只放三件——实时徽标 / 主题 / 语言；新建任务只在工具条。
             窄头部（<620px）把主题与语言收进同一个 ⋯ 菜单，宽屏并排，全程只有一个按钮。 */
          h('div', { className: 'pl-tools' },
            h(LiveBadge, { updatedAt }),
            h('span', { className: 'pl-vdiv', 'aria-hidden': true }),
            headNarrow ? h('div', { className: 'pl-addwrap' },
              h('button', { className: 'pl-button', 'aria-haspopup': 'menu', 'aria-expanded': moreOpen, onClick: () => setMoreOpen(v => !v), 'aria-label': tr('tasks.moreTools'), title: tr('tasks.moreTools') }, '⋯'),
              moreOpen ? h('div', { className: 'pl-menu', role: 'menu', 'aria-label': tr('tasks.moreTools') },
                h(ThemeButton),
                h(LangButton)) : null) : null,
            !headNarrow ? h(ThemeButton) : null,
            !headNarrow ? h(LangButton) : null,
          )
        ),
        /* Esc closes the more-tools menu when open. */
        moreOpen ? h(EscapeCatch, { onEscape: () => setMoreOpen(false) }) : null,
        dataMoved ? h('div', { className: 'pl-fresh' },
          h('span', null, tr('common.dataMovedGuard')),
          h('button', { className: 'pl-mini', onClick: reload }, tr('common.viewLatest'))) : null,
        tab === 'tasks' ? h('div', { className: 'pl-page pl-page-tasks' }, h(TaskWorkspace, { state, agents, act, busy, openTask, setToast, sessionId, openWorkflow: id => { setSelectedGraph(id); setTab('workflows'); }, createTask, runTask: startTask, canvasTaskId, setCanvasTaskId, canvasTask, ctx, treeW, setTreeW })) : null,
        tab === 'workflows' ? h('div', { className: 'pl-page pl-page-workflows' }, state
          ? h(WorkflowWorkspace, {
              scope: 'workspace', graphs: state.graphs || [], agents: state.agents || [], sessionId,
              act, busy, setToast, setDialog, selectedId: selectedGraph, onSelect: setSelectedGraph,
              ctx, surface: 'sidebar',
            })
          : h('div', { className: 'pl-skel', 'aria-label': tr('common.loadingWorkflow') }, [0, 1, 2].map(i => h('div', { key: i, className: 'pl-skel-row' })))) : null,
        tab === 'agents' ? h('div', { className: 'pl-page pl-page-agents' }, h(AgentPage, {
          scope: 'workspace',
          agents: state.agents || [],
          graphs: state.graphs || [],
          act,
          busy,
          sessionId,
          copyAgent: a => act('agent.instantiate', { agentId: a.sourceId || String(a.id).slice('shared:agent:'.length) }, tr('toast.copiedWorkspace')),
        })) : null,
        tab === 'skills' ? h('div', { className: 'pl-page pl-page-skills' }, h(SkillsPage, { scope: 'workspace', sessionId })) : null,
        tab === 'settings' ? h('div', { className: 'pl-page pl-page-settings' }, h(WorkspaceSettingsPage, { state, act, busy, setToast, ctx })) : null,
        /* 任务详情抽屉＝插件页面内浮层（§6.6）：直接挂在 .pl-root 内，自身按 .pl-root
           可见矩形 fixed 定位，不经宿主 shell.overlay。 */
        detailTask ? h(TaskDetail, {
          task: detailTask, agents, act, busy, tick, setToast, sessionId,
          workspacePath: state && state.workspace ? state.workspace.path : '',
          close: () => setDetail(null),
          /* §6.6：编辑走现有任务编辑对话框；抽屉不关，保存成功后由 store 刷新抽屉内容。 */
          onEdit: t => setEditTask(t),
          editOpen: !!editTask && !!detailTask && editTask.id === detailTask.id,
          runTask: startTask, ctx,
          leaderSessionId: (state.instances || []).find(i => i.taskId === detailTask.id && i.isTaskOwner)?.sessionId || null,
        }) : null,
        /* 其余模态走宿主 shell.overlay 插槽（OverlaySlot 发布，OverlayMount 消费）；
           注入失败时 OverlaySlot 回落为面板内原位渲染。 */
        h(OverlaySlot, { id: overlayKey },
          editTask ? h(Prompt, {
            heading: tr('tasks.editTitle', { id: editTask.displayId }), confirmText: tr('common.save'), busy, onClose: () => setEditTask(null), onSubmit: saveTaskEdit,
            fields: [
              { key: 'title', label: tr('tasks.titleField'), type: 'text', required: true, value: editTask.title },
              { key: 'priority', label: tr('tasks.priorityField'), type: 'select', options: [{ value: '', label: tr('tasks.notSet') }, ...[0, 1, 2, 3, 4].map(p => ({ value: String(p), label: priorityLabel(p) }))], value: priorityBadge(editTask.priority) ? String(editTask.priority) : '' },
              { key: 'cycle', label: tr('tasks.cycleField'), type: 'text', value: editTask.cycle || '' },
              { key: 'description', label: tr('tasks.descLabel'), type: 'textarea', value: editTask.description || '' },
            ],
          }) : null,
          newTaskOpen ? h(NewTaskDialog, {
            published: publishedGraphs, busy,
            onClose: () => setNewTaskOpen(false),
            onCreate: submitNewTask,
            onGoWorkflows: () => { setNewTaskOpen(false); setSelectedGraph(state.graphs[0]?.id || null); setTab('workflows'); },
          }) : null,
          dialog ? h(Prompt, { ...dialog, busy, onClose: () => setDialog(null) }) : null),
        toast ? h(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null,
      );
    }

    /* ---------- WT 第 12 轮：任务派生数据与小组件 ---------- */
    const taskNormalNodes = t => (t?.nodes || []).filter(n => n.nodeRole === 'normal');
    const taskHumanBlocked = t => (t?.nodes || []).filter(n => n.status === 'blocked' && n.blockedReason === 'human');
    const taskAnyBlocked = t => (t?.nodes || []).some(n => n.status === 'blocked');
    /* 当前环节：running → blocked → 下一个 ready；都没有返回 null（表格显示 —）。 */
    function taskCurrentNode(t) {
      const normal = taskNormalNodes(t);
      return normal.find(n => n.status === 'running') || normal.find(n => n.status === 'blocked') ||
        normal.find(n => n.status !== 'done' && n.status !== 'terminated' && n.isReady) || null;
    }
    function taskSegments(t) {
      const normal = taskNormalNodes(t);
      const count = st => normal.filter(n => n.status === st).length;
      const done = count('done'), running = count('running'), blocked = count('blocked');
      return { total: normal.length, done, running, blocked, todo: Math.max(0, normal.length - done - running - blocked) };
    }
    /* 6px 四态彩条：段宽按占比，段色按状态；6px 是不压 44px 行高且能看清占比的厚度。 */
    function TaskProgress({ task }) {
      const st = taskSegments(task);
      const pct = c => st.total ? (c / st.total * 100) : 0;
      const seg = (cls, n) => n > 0 ? h('i', { key: cls, className: cls, style: { width: pct(n) + '%' } }) : null;
      return h('div', { className: 'pl-task-progress' },
        h('div', { className: 'pl-task-progress-bar', 'aria-hidden': true },
          st.total ? [seg('done', st.done), seg('running', st.running), seg('blocked', st.blocked), seg('todo', st.todo)] : h('i', { className: 'todo', style: { width: '100%' } })),
        h('span', { className: 'pl-task-progress-txt' }, `${st.done}/${st.total}`));
    }
    /* RP R2 待决策收件箱：① 待人工环节节点 ② pending/expired 提问；数量为 0 整块不渲染。 */
    function DecisionInbox({ state, act, busy, openTask }) {
      const [picked, setPicked] = useState({});
      const [textAnswer, setTextAnswer] = useState({});
      const asks = Array.isArray(state.asks) ? state.asks : [];
      const humanPending = [];
      (state.tasks || []).forEach(t => taskHumanBlocked(t).forEach(n => humanPending.push({ t, n })));
      if (!asks.length && !humanPending.length) return null;
      const toggle = (id, label, multi) => setPicked(pp => {
        const cur = pp[id] || [];
        if (!multi) return { ...pp, [id]: [label] };
        return { ...pp, [id]: cur.includes(label) ? cur.filter(x => x !== label) : [...cur, label] };
      });
      const submit = async m => {
        const sel = picked[m.id] || [];
        const text = String(textAnswer[m.id] || '').trim();
        const answer = sel.length ? (m.multi ? JSON.stringify(sel) : sel.join('；')) : text;
        if (!answer) return;
        await act('ask.answer', { messageId: m.id, answer }, tr('inbox.answered'));
      };
      return h('div', { className: 'pl-inbox', role: 'region', 'aria-label': tr('inbox.title') },
        h('div', { className: 'pl-inbox-head' },
          h('span', { className: 'pl-inbox-badge' }, asks.length + humanPending.length),
          tr('inbox.title')),
        /* Block layout: title-line / meta-line / question / options / input row.
           Human-gate rows and ask rows share the same structure. */
        humanPending.map(({ t, n }) => h('button', { key: 'h' + n.id, className: 'pl-inbox-row', onClick: () => decisionBus.open({ kind: 'gate', taskId: t.id, nodeId: n.id }) },
          h('span', { className: 'pl-inbox-title' },
            h('span', { className: 'pl-id' }, t.displayId),
            h('span', { className: 'pl-inbox-q' }, t.title),
            n.name ? h('span', { className: 'pl-inbox-node' }, n.name) : null,
            h('span', { className: 'pl-inbox-expired' }, tr('inbox.humanNode'))),
          h('span', { className: 'pl-inbox-meta' }, h('span', null, relativeTime(t.updatedAt) || '')))),
        asks.map(m => h('div', { className: 'pl-inbox-row', key: m.id },
          h('span', { className: 'pl-inbox-title' },
            h('span', { className: 'pl-id' }, m.taskTitle || '—'),
            h('span', { className: 'pl-inbox-q' }, m.nodeName || ''),
            m.status === 'expired' ? h('span', { className: 'pl-inbox-expired' }, tr('inbox.expired')) : null),
          h('span', { className: 'pl-inbox-meta' },
            h('span', null, tr('inbox.askBy', { name: m.fromName || 'Agent' })),
            h('span', null, relativeTime(m.createdAt) || '')),
          h('button', { className: 'pl-inbox-q as-btn', onClick: () => decisionBus.open({ kind: 'ask', messageId: m.id, taskId: m.taskId, msg: m }) }, m.question),
          (m.options || []).length ? h('span', { className: 'pl-inbox-opts' },
            m.options.map(o => h('button', {
              key: o, className: 'pl-button' + ((picked[m.id] || []).includes(o) ? ' primary' : ''), disabled: busy,
              onClick: () => toggle(m.id, o, m.multi),
            }, o))) : null,
          h('span', { className: 'pl-inbox-actions' },
            h('input', { className: 'pl-inbox-text', placeholder: tr('inbox.textPlaceholder'), value: textAnswer[m.id] || '', disabled: busy, onChange: e => setTextAnswer(pp => ({ ...pp, [m.id]: e.target.value })) }),
            h('button', { className: 'pl-button primary', disabled: busy || !((picked[m.id] || []).length || String(textAnswer[m.id] || '').trim()), onClick: () => submit(m) }, tr('inbox.submit'))))));
    }
    const statusBadge = s => h('span', { className: 'pl-sbadge ' + (s || '') }, statusText(s));
    /* 组内排序：待确认 → 阻塞 → 进行中 → 未开始 → 完成/终止。 */
    const taskRank = t => taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : t.status === 'running' ? 2 : t.status === 'todo' ? 3 : 4;
    /* G2：单复数函数化（shared/ui-format#pluralText）；中英模板在字典 plural.* 键。 */
    const taskCountText = n => pluralText(n, tr('tasks.groupCountOne'), tr('tasks.groupCount'));
    /* 组头聚合状态：按组内未完成任务真实分布拼，最多两项。 */
    function groupAggregate(groupTasks) {
      const pending = groupTasks.filter(t => taskHumanBlocked(t).length).length;
      const blocked = groupTasks.filter(t => !taskHumanBlocked(t).length && taskAnyBlocked(t)).length;
      const running = groupTasks.filter(t => !taskAnyBlocked(t) && t.status === 'running').length;
      const todo = groupTasks.filter(t => !taskAnyBlocked(t) && t.status === 'todo').length;
      const parts = [];
      if (pending) parts.push(tr('tasks.aggPending', { n: pending }));
      if (blocked) parts.push(tr('tasks.aggBlocked', { n: blocked }));
      if (running) parts.push(tr('tasks.aggRunning', { n: running }));
      if (todo) parts.push(tr('tasks.aggTodo', { n: todo }));
      return parts.slice(0, 2).join(' · ');
    }
    const taskMatches = (t, q) => !q || [t.title, t.displayId, t.graphName].some(v => String(v || '').toLowerCase().includes(q));

    /* §6.7 新建任务：标题必填、工作流只列本工作区的（全局即模板，阶段 4）；
       工作区没有任何已发布工作流时走阻断态（提示去全局面板复制模板）。 */
    function NewTaskDialog({ published, busy, onClose, onCreate, onGoWorkflows }) {
      const own = (published || []).filter(g => !isShared(g.id));
      const first = own[0] || null;
      const [graphId, setGraphId] = useState(first ? first.id : '');
      const [title, setTitle] = useState('');
      const [description, setDescription] = useState('');
      const [priority, setPriority] = useState('2');
      const [cycle, setCycle] = useState('');
      const [error, setError] = useState(null);
      const submit = async () => {
        if (!String(title).trim()) { setError(tr('validation.requiredField', { field: tr('tasks.titleField') })); return; }
        if (!String(description).trim()) { setError(tr('validation.requiredField', { field: tr('tasks.descLabel') })); return; }
        const r = await onCreate({ graphId, title: title.trim(), description, priority, cycle: cycle.trim() });
        if (r && r.ok === false) setError(errText(r.error, r.code));
      };
      const options = list => list.map(g => h('option', { key: g.id, value: g.id }, g.version ? `${g.name} v${g.version}` : g.name));
      return h(Modal, { onClose, label: tr('tasks.newTask') },
        h('h2', null, tr('tasks.newTask')),
        !own.length
          ? h(React.Fragment, null,
              h('div', { className: 'pl-newtask-note' }, tr('tasks.newTaskBlocked')),
              h('div', { className: 'pl-newtask-actions' },
                h('button', { className: 'pl-button', onClick: onClose }, tr('common.cancel')),
                h('button', { className: 'pl-button primary', onClick: () => { onGoWorkflows(); } }, tr('tasks.goWorkflows'))))
          : h(React.Fragment, null,
              h(Field, { id: 'pl-newtask-graph', label: tr('tasks.workflowField') },
                h('select', { id: 'pl-newtask-graph', className: 'pl-select', value: graphId, onChange: e => setGraphId(e.target.value) },
                  h('optgroup', { label: tr('workflows.srcOwn') }, options(own)))),
              h(Field, { id: 'pl-newtask-title', label: tr('tasks.titleRequired') },
                h('input', { id: 'pl-newtask-title', className: 'pl-input', value: title, placeholder: tr('tasks.titlePlaceholder'), 'aria-required': 'true', onChange: e => setTitle(e.target.value) })),
              h(Field, { id: 'pl-newtask-priority', label: tr('tasks.priorityField') },
                h('select', { id: 'pl-newtask-priority', className: 'pl-select', value: priority, onChange: e => setPriority(e.target.value) },
                  [0, 1, 2, 3, 4].map(pr => h('option', { key: pr, value: String(pr) }, priorityLabel(pr))))),
              h(Field, { id: 'pl-newtask-cycle', label: tr('tasks.cycleField') },
                h('input', { id: 'pl-newtask-cycle', className: 'pl-input', value: cycle, placeholder: tr('tasks.cyclePlaceholder'), onChange: e => setCycle(e.target.value) })),
              h(Field, { id: 'pl-newtask-desc', label: tr('tasks.descField') },
                h('textarea', { id: 'pl-newtask-desc', className: 'pl-textarea', value: description, placeholder: tr('tasks.descPlaceholder'), 'aria-required': 'true', onChange: e => setDescription(e.target.value) })),
              error ? h('div', { className: 'pl-error', style: { marginBottom: 10 } }, error) : null,
              h('div', { className: 'pl-newtask-actions' },
                h('button', { className: 'pl-button', onClick: onClose }, tr('common.cancel')),
                h('button', { className: 'pl-button primary', disabled: busy, onClick: submit }, tr('common.create')))));
    }

    /* ---------- §6.10 任务表列模型（第 15 轮） ---------- */
    /* 与 Host 共用 src/shared/contracts.ts 的唯一契约；折叠图标是行首固定控件、
       不参与列配置。tests/wt-task-table-client.test.mjs 做漂移守卫。 */
    const TASK_COLUMNS = TASK_COLUMN_IDS;
    const TASK_COLUMNS_REQUIRED = TASK_REQUIRED_COLUMNS;
    const TASK_COLUMN_LABELS = {
      id: 'tasks.colId', title: 'tasks.colName', priority: 'tasks.colPriority', module: 'tasks.colModule',
      stage: 'tasks.colCurrent', owner: 'tasks.headOwner', progress: 'tasks.colProgress',
      updated: 'tasks.colUpdated', status: 'tasks.headStatus',
    };

    /* §6.10 R5–R8：列配置浮层。勾选控制显隐（四个必显列勾选框禁用且常勾），拖拽把手
       排序（键盘 ↑/↓ 兜底）；每次改动立即回调 onApply，由 Host 校验并持久化，失败由
       调用方回滚并把错误显示在浮层底部，不假装成功。 */
    function ColumnPicker({ columns, onApply, onClose }) {
      const [order, setOrder] = useState(columns);
      const [dragId, setDragId] = useState(null);
      const [overId, setOverId] = useState(null);
      const [error, setError] = useState(false);
      const boxRef = useRef(null);
      const [offset, setOffset] = useState(null);
      useLayoutEffect(() => {
        const box = boxRef.current;
        const wrap = box && box.parentElement;
        const root = box && box.closest('.pl-root');
        if (!box || !wrap || !root) return;
        const w = box.getBoundingClientRect().width || 252;
        const wrapR = wrap.getBoundingClientRect();
        const rootR = root.getBoundingClientRect();
        /* 以 root 左缘为基准夹取，再换成相对 wrapper 的 absolute left。 */
        const leftInRoot = Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8));
        setOffset(leftInRoot - (wrapR.left - rootR.left));
      }, []);
      const orderKey = columns.join(',');
      useEffect(() => { setOrder(columns); }, [orderKey]);
      useEffect(() => {
        const onDown = e => { if (boxRef.current && !boxRef.current.contains(e.target) && !(e.target.closest && e.target.closest('.pl-coltoggle'))) onClose(); };
        document.addEventListener('pointerdown', onDown, true);
        return () => document.removeEventListener('pointerdown', onDown, true);
      }, [onClose]);
      const commit = async next => {
        setOrder(next);
        const ok = await onApply(next);
        setError(!ok);
      };
      const toggle = id => {
        const has = order.includes(id);
        if (has && TASK_COLUMNS_REQUIRED.includes(id)) return;
        commit(has ? order.filter(x => x !== id) : [...order, id]);
      };
      const moved = (from, to) => {
        if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
        const next = order.slice();
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return next;
      };
      const drop = id => {
        if (dragId === null) return;
        const from = order.indexOf(dragId), to = order.indexOf(id);
        setDragId(null); setOverId(null);
        const next = moved(from, to);
        if (next) commit(next);
      };
      const step = (id, delta) => {
        const from = order.indexOf(id);
        const next = moved(from, from + delta);
        if (next) commit(next);
      };
      /* 浮层列出全部列：已显示按当前顺序在前（可拖），被隐藏的按固定顺序列在后面（勾选后可再拖）。 */
      const rows = [...order, ...TASK_COLUMNS.filter(id => !order.includes(id))];
      return h('div', { className: 'pl-colpop', ref: boxRef, role: 'dialog', 'aria-label': tr('tasks.colDialogTitle'), style: offset === null ? { visibility: 'hidden', right: 0 } : { left: offset + 'px' } },
        h('div', { className: 'pl-colpop-head' }, h('span', null, tr('tasks.colDialogTitle')), h('span', { className: 'pl-spacer' }), h('span', null, tr('tasks.colDragHint'))),
        rows.map(id => {
          const shown = order.includes(id);
          const required = TASK_COLUMNS_REQUIRED.includes(id);
          const label = tr(TASK_COLUMN_LABELS[id]);
          return h('div', {
            key: id,
            className: 'pl-colpop-row' + (overId === id ? ' over' : '') + (dragId === id ? ' dragging' : ''),
            draggable: shown,
            onDragStart: e => { if (!shown) return; setDragId(id); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch {} },
            onDragOver: e => { if (!shown || dragId === null) return; e.preventDefault(); if (overId !== id) setOverId(id); },
            onDragLeave: () => setOverId(v => (v === id ? null : v)),
            onDrop: e => { if (!shown) return; e.preventDefault(); drop(id); },
            onDragEnd: () => { setDragId(null); setOverId(null); },
          },
            h('input', { type: 'checkbox', id: 'pl-col-' + id, checked: shown, disabled: required, onChange: () => toggle(id) }),
            h('label', { htmlFor: 'pl-col-' + id, title: required ? tr('tasks.colRequired') : '' }, label),
            h('button', {
              className: 'pl-colpop-grip', type: 'button', 'aria-label': tr('tasks.colGripAria', { name: label }),
              title: tr('tasks.colDragHint'), tabIndex: shown ? 0 : -1,
              onKeyDown: e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(id, e.key === 'ArrowUp' ? -1 : 1); } },
            }, '⠿'));
        }),
        error ? h('div', { className: 'pl-colpop-err' }, tr('tasks.colSaveFailed')) : null);
    }

    /* ---------- §6.14 B：把「编号 + 标题」追加到当前会话草稿（官方 API，禁止 DOM 注入） ---------- */
    const COMPOSER_FROZEN_PHASES = ['adjudicating', 'submitting', 'sending'];

    /* clipboard 投影把每个引用 chip 展成全文，detect 投影折叠为 1 个占位符；
       追加位置必须换算回 detect 坐标，否则带 chip 的草稿会被拒。 */
    function detectAppendOffset(snapshot) {
      const draft = String((snapshot && snapshot.draft) || '');
      const occurrences = Array.isArray(snapshot && snapshot.occurrences) ? snapshot.occurrences : [];
      const claimed = snapshot && snapshot.phase === 'claimed' && snapshot.claim && draft.indexOf(String(snapshot.claim.token)) === 0;
      const token = claimed ? String(snapshot.claim.token) : '';
      const fold = (text, occ, offset) => {
        const target = Math.max(0, Math.min(offset, text.length));
        let shrink = 0;
        for (const item of occ) {
          if (target >= item.offset + item.length) { shrink += item.length - 1; continue; }
          if (target > item.offset) return item.offset - shrink + 1;
          break;
        }
        return target - shrink;
      };
      if (!token) return fold(draft, occurrences, draft.length);
      const rest = draft.slice(token.length);
      const restOcc = occurrences.filter(item => item.offset >= token.length)
        .map(item => ({ offset: item.offset - token.length, length: item.length }));
      return 1 + fold(rest, restOcc, rest.length);
    }

    /* 返回 { ok:true } 或 { ok:false, reason:'no-session'|'refused' }。
       链路：ctx.get('sessions')/ctx.sessions → scope(sessionId) → conversation.input.for(actx)；
       非 retained 会话会 throw，一律捕获后给明确原因，绝不静默。 */
    function appendToComposer(ctx, sessionId, text) {
      if (!sessionId) return { ok: false, reason: 'no-session' };
      const svc = name => { try { return ctx && typeof ctx.get === 'function' ? ctx.get(name) : null; } catch { return null; } };
      const sessions = svc('sessions') || (ctx && ctx.sessions) || null;
      const conversation = svc('conversation') || null;
      if (!sessions || !conversation || typeof sessions.scope !== 'function') return { ok: false, reason: 'no-session' };
      let actx = null;
      try { actx = sessions.scope(sessionId); } catch { actx = null; }
      if (!actx) return { ok: false, reason: 'no-session' };
      let input = null;
      try { input = conversation.input.for(actx); } catch { input = null; }
      if (!input || !input.state || typeof input.state.getSnapshot !== 'function') return { ok: false, reason: 'no-session' };
      let snapshot;
      try { snapshot = input.state.getSnapshot(); } catch { return { ok: false, reason: 'no-session' }; }
      const draft = String(snapshot.draft || '');
      const separator = draft.trim() === '' ? '' : (/\s$/.test(draft) ? '' : ' ');
      const appended = separator + text;
      const frozen = COMPOSER_FROZEN_PHASES.includes(snapshot.phase);
      const hasChips = (Array.isArray(snapshot.occurrences) && snapshot.occurrences.length > 0) || snapshot.phase === 'claimed';
      if (!frozen && hasChips) {
        try {
          const at = detectAppendOffset(snapshot);
          if (snapshot.draftRev !== undefined && at !== undefined) {
            actx.emit('slash/input-insert-text', { text: appended, span: { draftRev: snapshot.draftRev, start: at, end: at } });
            if (input.state.getSnapshot().draftRev !== snapshot.draftRev) {
              try { input.focus(); } catch { /* 焦点失败不影响已写入 */ }
              return { ok: true };
            }
          }
        } catch { /* 落到 setDraft 降级 */ }
      }
      /* 冻结相位或 chip 通道被拒：整段替换降级；仍被拒则如实返回原因。 */
      try {
        input.setDraft(draft + appended);
        const after = String(input.state.getSnapshot().draft || '');
        if (after === draft + appended) {
          try { input.focus(); } catch { /* 焦点失败不影响已写入 */ }
          return { ok: true };
        }
        return { ok: false, reason: 'refused' };
      } catch { return { ok: false, reason: 'refused' }; }
    }

    /* 把工作空间里的路径作为「引用 chip」写进当前会话草稿（Geeson 第 21 轮第 4 条：
       输入框里要像其它插件那样显示成带样式的引用，而不是纯文本）。链路与 §6.14 B 相同：
       ctx.sessions.scope → conversation.input.for(actx) → addReferences；失败退回纯文本追加。 */
    function insertPathReference(ctx, sessionId, info) {
      if (!sessionId) return { ok: false, reason: 'no-session' };
      const svc = name => { try { return ctx && typeof ctx.get === 'function' ? ctx.get(name) : null; } catch { return null; } };
      const sessions = svc('sessions') || (ctx && ctx.sessions) || null;
      const conversation = svc('conversation') || null;
      if (!sessions || !conversation || typeof sessions.scope !== 'function') return { ok: false, reason: 'no-session' };
      let actx = null;
      try { actx = sessions.scope(sessionId); } catch { actx = null; }
      if (!actx) return { ok: false, reason: 'no-session' };
      let input = null;
      try { input = conversation.input.for(actx); } catch { input = null; }
      if (!input) return { ok: false, reason: 'no-session' };
      const rel = String(info.rel || '');
      const ref = {
        source: 'piline',
        ref: String(info.abs || rel),
        label: String(info.label || rel.split('/').pop() || rel),
        appearance: info.kind === 'dir' ? 'folder' : 'file',
        clipboardText: rel,
      };
      try {
        if (typeof input.addReferences === 'function' && input.addReferences([ref])) {
          try { input.focus(); } catch { /* 焦点失败不影响已插入 */ }
          return { ok: true };
        }
      } catch { /* 落到文本追加 */ }
      return appendToComposer(ctx, sessionId, rel);
    }

    function TasksView(props) {
      const { state, agents, busy, openTask, createTask, canvasTaskId, setCanvasTaskId, canvasTask, barWide, act, ctx, setToast, sessionId } = props;
      /* §6.14 A2：按工作区取回浏览态；工作区 id 缺失时退回 path，再退回 default。 */
      const wtPrefsKey = PL_WT_PREFS_PREFIX + String((state.workspace && (state.workspace.id || state.workspace.path)) || 'default');
      const bootPrefsRef = useRef(null);
      if (bootPrefsRef.current === null) bootPrefsRef.current = readWtPrefs(wtPrefsKey);
      const boot = bootPrefsRef.current;
      const [filter, setFilter] = useState(() => (['all', 'running', 'pending', 'done'].includes(boot.filter) ? boot.filter : 'all'));
      const [zen, setZen] = useState(() => boot.zen === true);
      const [query, setQuery] = useState(() => (typeof boot.query === 'string' ? boot.query : ''));
      /* §6.10：列配置以 state.taskColumns 为真值，pendingCols 只做乐观预览；
         写入失败立即回滚到服务器顺序（不假装成功）。 */
      const [colOpen, setColOpen] = useState(false);
      const [pendingCols, setPendingCols] = useState(null);
      const serverColumns = (() => {
        const raw = Array.isArray(state.taskColumns) ? state.taskColumns.filter(id => TASK_COLUMNS.includes(id)) : [];
        return raw.length ? raw : TASK_COLUMNS;
      })();
      const columns = pendingCols || serverColumns;
      const columnsKey = serverColumns.join(',');
      useEffect(() => { setPendingCols(null); }, [columnsKey]);
      const applyColumns = async next => {
        setPendingCols(next);
        const r = await act('task.columns.set', { columns: next }, false);
        if (!r.ok) setPendingCols(null);
        return r.ok;
      };
      const [openedWfs, setOpenedWfs] = useState(() => new Set(Array.isArray(boot.opened) ? boot.opened : []));
      const [closedWfs, setClosedWfs] = useState(() => new Set(Array.isArray(boot.closed) ? boot.closed : []));
      /* §6.4.1 节点子行展开态：本地 Set（任务 id），SSE 刷新只换数据不重建组件，故保持。 */
      const [openNodes, setOpenNodes] = useState(() => new Set(Array.isArray(boot.tasks) ? boot.tasks : []));
      /* §6.14 A2：只落浏览态（展开集合/筛选/搜索/Zen）；抽屉、弹窗、busy 等瞬态不落盘。 */
      useEffect(() => {
        writeWtPrefs(wtPrefsKey, {
          filter, zen, query,
          opened: [...openedWfs], closed: [...closedWfs], tasks: [...openNodes],
        });
      }, [wtPrefsKey, filter, zen, query, openedWfs, closedWfs, openNodes]);
      const mainRef = useRef(null);
      const searchRef = useRef(null);
      const rowRefs = useRef(new Map());
      /* 表格/卡片按左栏实测宽度切换（≥720 六列表格，<720 三行卡片），不依赖视口。 */
      const [mainW, setMainW] = useState(0);
      useLayoutEffect(() => {
        const el = mainRef.current;
        if (!el) return;
        const apply = () => setMainW(el.clientWidth || 0);
        apply();
        if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
        const ro = new ResizeObserver(apply);
        ro.observe(el);
        return () => ro.disconnect();
      }, [canvasTask]);

      const tasks = state.tasks || [];
      const q = query.trim().toLowerCase();
      const tableWide = mainW >= 720;
      /* 搜索框按容器宽度（≥720 常显、窄屏收进 ⋯，§6.3），表格按左栏实测宽度。 */
      const visible = tasks.filter(t => {
        const byFilter = filter === 'all' || (filter === 'running' && t.status === 'running') ||
          (filter === 'pending' && taskHumanBlocked(t).length > 0) || (filter === 'done' && t.status === 'done');
        return byFilter && taskMatches(t, q);
      });
      const groupMap = new Map();
      for (const t of visible) {
        const gid = t.graphId || 'ungrouped';
        if (!groupMap.has(gid)) groupMap.set(gid, { gid, name: t.graphName || tr('tasks.detail.noWorkflow'), tasks: [], latest: t.updatedAt });
        const grp = groupMap.get(gid);
        grp.tasks.push(t);
        if (Number(new Date(t.updatedAt || 0)) > Number(new Date(grp.latest || 0))) grp.latest = t.updatedAt;
      }
      const groups = Array.from(groupMap.values());
      for (const grp of groups) {
        grp.tasks.sort((a, b) => (taskRank(a) - taskRank(b)) || (Number(new Date(b.updatedAt || 0)) - Number(new Date(a.updatedAt || 0))));
      }
      /* 排序：有待确认/阻塞的组优先，其次组内最近更新倒序（§6.5）。 */
      groups.sort((a, b) => {
        const aa = a.tasks.some(t => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
        const bb = b.tasks.some(t => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
        if (aa !== bb) return bb - aa;
        return Number(new Date(b.latest || 0)) - Number(new Date(a.latest || 0));
      });
      const wfOpen = grp => closedWfs.has(grp.gid) ? false : openedWfs.has(grp.gid) ? true : grp.tasks.some(t => t.status !== 'done' && t.status !== 'terminated');
      const toggleWf = gid => {
        const grp = groups.find(x => x.gid === gid);
        const open = grp ? wfOpen(grp) : false;
        if (open) {
          setOpenedWfs(prev => { const n = new Set(prev); n.delete(gid); return n; });
          setClosedWfs(prev => new Set(prev).add(gid));
        } else {
          setClosedWfs(prev => { const n = new Set(prev); n.delete(gid); return n; });
          setOpenedWfs(prev => new Set(prev).add(gid));
        }
      };
      const setRowRef = id => el => { if (el) rowRefs.current.set(id, el); else rowRefs.current.delete(id); };
      const scrollToTask = target => {
        if (!target) return;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const el = rowRefs.current.get(target.id);
          try { if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } catch {}
        }));
      };
      const goPending = () => { setZen(false); setFilter('pending'); scrollToTask(tasks.find(t => taskHumanBlocked(t).length > 0)); };
      const goBlocked = () => { setZen(false); setFilter('all'); scrollToTask(tasks.find(t => taskAnyBlocked(t) && !taskHumanBlocked(t).length) || tasks.find(t => taskAnyBlocked(t))); };
      const groupIds = () => groups.map(g => g.gid);
      /* §6.12 S7：展开=展开全部分组与环节；折叠=折叠到任务级（分组全开、任务行保留、子行全关）。
         两者都只改批量状态，不锁单项：之后仍可单独展开/折叠任意组或任务。 */
      const expandAll = () => {
        const st = bulkExpandState(groups.flatMap(g => g.tasks), groupIds());
        setOpenedWfs(new Set(st.openedGroups)); setClosedWfs(new Set(st.closedGroups)); setOpenNodes(new Set(st.openNodes));
      };
      const collapseAll = () => {
        const st = collapseToTasksState(groupIds());
        setOpenedWfs(new Set(st.openedGroups)); setClosedWfs(new Set(st.closedGroups)); setOpenNodes(new Set(st.openNodes));
      };
      const toggleTaskNodes = (t, e) => {
        if (e) e.stopPropagation();
        setOpenNodes(prev => { const n = new Set(prev); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); return n; });
      };
      /* §6.4.1 节点子行：序号（Start/End 用 S/E）、节点名、Agent/人工徽标、
         负责人头像+名、状态、更新时间；无任何行内操作。表格走扁平一行（跨全宽），
         窄屏卡片走 compact 两行式。 */
      const rowAria = (t, open) => open ? tr('tasks.rowCollapseAria', { id: t.displayId }) : tr('tasks.rowExpandAria', { id: t.displayId });
      const nodeNo = (n, i) => n.nodeRole === 'start' ? 'S' : n.nodeRole === 'end' ? 'E' : (n.displayId || String(i + 1));
      const openNodeSession = sid => { if (!sid) return; try { ctx?.uiWorkspace?.openSession?.(sid); } catch {} };
      /* 窄屏卡片沿用紧凑两行式（§6.10 R15：列配置只作用于宽屏表格，卡片不丢字段）。 */
      const nodeSubRowCompact = (n, i) => {
        const marker = n.nodeRole === 'start' || n.nodeRole === 'end';
        const ag = n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null;
        const who = ag || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
        /* 2026-12-10 Geeson（D1=A）：环节行一行式、六栏网格（序号｜环节名｜类型图标｜负责人｜状态｜时间），
          类型「机器/人类/人机」只用图标表示（悬停有文字），同一栏跨行对齐；放不下时只有环节名和负责人名做省略。 */
        return h('div', { key: n.id || i, className: 'pl-subrow compact' + (n.status === 'done' || n.status === 'terminated' ? ' dim' : '') },
          h('span', { className: 'no' }, nodeNo(n, i)),
          h('span', { className: 'nm', title: n.name }, n.name),
          h('span', { className: 'kind' }, marker ? null : h(NodeKindIcon, { kind: n.kind, size: 12, iconOnly: true })),
          who ? h('span', { className: 'who', title: who.displayName || who.name }, h(Avatar, { agent: who, size: 18 }), h('span', { className: 'nm2' }, who.displayName || who.name)) : h('span', { className: 'who' }),
          h('span', { className: 'stt ' + n.status }, h(StatusIcon, { status: n.status, size: 12 })),
          h('span', { className: 'pl-time', title: timeTitle(n.updatedAt) }, relativeTime(n.updatedAt) || '—'));
      };
      const compactSubRows = t => {
        const nodes = t.nodes || [];
        if (!openNodes.has(t.id) || !nodes.length) return null;
        return h('div', { className: 'pl-tc-subs' }, nodes.map((n, i) => nodeSubRowCompact(n, i)));
      };
      /* 宽屏任务行：按列 id 出单元格（§6.10 R1）；被隐藏的列不生成单元格。 */
      /* §6.12 S8：点编号复制文本，成功/失败都走现有 toast；按钮原生支持 Enter/Space。 */
      const copyTaskId = async (t, e) => {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        const text = String(t.displayId || '');
        const ok = () => { if (setToast) setToast({ text: tr('toast.taskIdCopied', { id: text }) }); };
        const fail = () => { if (setToast) setToast({ text: tr('toast.taskIdCopyFailed'), kind: 'error' }); };
        if (!text) { fail(); return; }
        try {
          if (!(navigator.clipboard && navigator.clipboard.writeText)) throw new Error('clipboard api unavailable');
          await navigator.clipboard.writeText(text);
          ok();
          return;
        } catch { /* 走下面的兜底 */ }
        try {
          const ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          const copied = document.execCommand('copy');
          document.body.removeChild(ta);
          if (!copied) throw new Error('execCommand copy failed');
          ok();
        } catch { fail(); }
      };
      /* §6.14 B3：浏览器先发 click 再发 dblclick；单击延迟 250ms 落复制，双击时取消，
         否则一次双击会先复制两次。 */
      const copyTimerRef = useRef(null);
      useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); }, []);
      const scheduleCopyId = (t, e) => {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => { copyTimerRef.current = null; copyTaskId(t, null); }, 250);
      };
      const insertTaskRef = (t, e) => {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
        const r = appendToComposer(ctx, sessionId, `${t.displayId} ${t.title}`);
        if (r.ok) { if (setToast) setToast({ text: tr('toast.taskIdInserted', { id: t.displayId }) }); return; }
        if (setToast) setToast({ text: r.reason === 'no-session' ? tr('tasks.insertNoSession') : tr('toast.taskIdInsertFailed'), kind: 'error' });
      };
      /* §6.12 S5：点行内非标题区域（含折叠图标）＝展开/折叠；点标题才开详情。 */
      const onRowActivate = (t, hasNodes) => e => {
        if (!hasNodes) return;
        const el = e.target;
        if (el && el.closest && (el.closest('.pl-tt-title') || el.closest('.pl-tt-exp') || el.closest('.pl-id-copy') || el.closest('.pl-tsub-agent'))) return;
        toggleTaskNodes(t, e);
      };
      /* 宽屏任务行：按列 id 出单元格（§6.10 R1）；被隐藏的列不生成单元格。 */
      const taskCell = (id, t, cur, lead) => {
        if (id === 'id') return h('button', {
          type: 'button', className: 'pl-id pl-id-copy', title: tr('tasks.copyIdTitle'),
          'aria-label': tr('tasks.copyIdAria', { id: t.displayId }),
          onClick: e => scheduleCopyId(t, e), onDoubleClick: e => insertTaskRef(t, e),
        }, t.displayId);
        if (id === 'title') return h('button', { className: 'pl-tt-title', onClick: () => openTask(t), title: t.title }, t.title);
        if (id === 'priority') { const key = priorityColorKey(t.priority); const pri = priorityBadge(t.priority); return (key && pri) ? h('span', { className: 'pl-pri ' + key }, pri) : h('span', { className: 'pl-muted' }, '—'); }
        if (id === 'module') return t.module ? h('span', { className: 'pl-module', title: t.module }, t.module) : h('span', { className: 'pl-muted' }, '—');
        if (id === 'stage') return cur ? h('span', { className: 'pl-tt-cur ' + cur.status, title: cur.name }, cur.name) : h('span', { className: 'pl-muted' }, '—');
        if (id === 'owner') return lead ? owner(lead, null, 22) : h('span', { className: 'pl-muted' }, '—');
        if (id === 'progress') return h(TaskProgress, { task: t });
        if (id === 'updated') return h('span', { className: 'pl-time', title: timeTitle(t.updatedAt) }, relativeTime(t.updatedAt) || '—');
        /* §6.12 S1：状态格＝图标＋文字（取代 §6.10 R2 的纯图标口径），仍只此一处。 */
        if (id === 'status') return h('span', { className: 'pl-tt-status ' + t.status },
          h(StatusIcon, { status: t.status, size: 16 }), h('span', { className: 'txt' }, statusText(t.status)));
        return null;
      };
      /* 宽屏环节子行：与任务行同一套列（§6.10 R9）；负责人格点开该 Agent 会话（R10）。 */
      const nodeTableCell = (id, n, i) => {
        if (id === 'id') return h('span', { className: 'pl-tsub-no' }, nodeNo(n, i));
        if (id === 'title') return h('span', { className: 'pl-tsub-name', title: n.name }, n.name,
          (n.nodeRole === 'start' || n.nodeRole === 'end') ? null : h(NodeKindIcon, { kind: n.kind, size: 10 }));
        if (id === 'owner') {
          const ag = n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null;
          const who = ag || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
          if (!who) return h('span', { className: 'pl-muted' }, '—');
          const sid = n.assigneeSessionId || '';
          const label = who.displayName || who.name;
          return h('button', {
            className: 'pl-tsub-agent', type: 'button', disabled: !sid,
            title: sid ? tr('tasks.detail.openSession') : tr('tasks.nodeNoSession'),
            'aria-label': sid ? tr('tasks.openNodeSession', { name: label }) : tr('tasks.nodeNoSession'),
            onClick: e => { e.stopPropagation(); openNodeSession(sid); },
          }, h(Avatar, { agent: who, size: 22 }), h('span', { className: 'nm2' }, label));
        }
        if (id === 'status') return h('span', { className: 'pl-tt-status ' + n.status },
          h(StatusIcon, { status: n.status, size: 13 }), h('span', { className: 'txt' }, statusText(n.status)));
        if (id === 'updated') return h('span', { className: 'pl-time', title: timeTitle(n.updatedAt) }, relativeTime(n.updatedAt) || '—');
        return null;
      };
      const groupHeadInner = grp => {
        const open = wfOpen(grp);
        const agg = groupAggregate(grp.tasks);
        return h(React.Fragment, null,
          h('span', { className: 'pl-chev-btn', 'aria-hidden': true }, h(FoldIcon, { open, size: 13 })),
          h('span', { className: 'pl-wf-name' }, grp.name),
          h('span', { className: 'pl-count' }, taskCountText(grp.tasks.length)),
          agg ? h('span', { className: 'pl-agg' }, agg) : null);
      };
      const groupAria = grp => wfOpen(grp) ? tr('tasks.collapseGroup', { name: grp.name }) : tr('tasks.expandGroup', { name: grp.name });

      /* G1：断点类（shared/ui-format#taskBreakpoint）——narrow <520 / medium 520–760 / wide >760。 */
      const bp = taskBreakpoint(mainW);
      if (canvasTask) return h('div', { ref: mainRef, className: 'pl-tv ' + bp },
        h(TaskCanvas, { task: canvasTask, agents, onClose: () => setCanvasTaskId(null), backLabel: tr('nav.backTasks') }));

      const pendingTasks = tasks.filter(t => taskHumanBlocked(t).length > 0).length;
      const blockedTasks = tasks.filter(t => taskAnyBlocked(t) && !taskHumanBlocked(t).length).length;
      const filters = [['all', 'common.all'], ['running', 'canvas.nodeStatus.running'], ['pending', 'tasks.filterPending'], ['done', 'canvas.nodeStatus.done']];
      const searchInput = h('input', {
        ref: searchRef, className: 'pl-input pl-task-search', type: 'search', value: query, disabled: zen,
        placeholder: tr('tasks.searchPlaceholder'), 'aria-label': tr('tasks.searchPlaceholder'),
        onChange: e => setQuery(e.target.value),
      });
      const zenRows = tasks.map(t => ({ t, nodes: (t.nodes || []).filter(n => n.nodeRole === 'normal' && (n.status === 'blocked' || n.status === 'running')) }))
        .filter(x => x.nodes.length)
        .sort((a, b) => Number(new Date(b.t.updatedAt || 0)) - Number(new Date(a.t.updatedAt || 0)));

      return h('div', { ref: mainRef, className: 'pl-tv ' + bp },
        !zen && (pendingTasks || blockedTasks) ? h('div', { className: 'pl-notice', role: 'status' },
          pendingTasks ? h('button', { className: 'pl-notice-part', onClick: goPending },
            h('span', { className: 'dot' }), tr(pendingTasks === 1 ? 'tasks.noticePendingOne' : 'tasks.noticePending', pendingTasks === 1 ? undefined : { n: pendingTasks })) : null,
          pendingTasks && blockedTasks ? h('span', { className: 'sep' }, '·') : null,
          blockedTasks ? h('button', { className: 'pl-notice-part', onClick: goBlocked },
            h('span', { className: 'dot' }), tr(blockedTasks === 1 ? 'tasks.noticeBlockedOne' : 'tasks.noticeBlocked', blockedTasks === 1 ? undefined : { n: blockedTasks })) : null) : null,
        h(DecisionInbox, { state, act, busy, openTask }),
        h('div', { className: 'pl-task-toolbar' },
          h('div', { className: 'pl-seg', role: 'group' }, filters.map(([key, label]) => h('button', {
            key, className: filter === key && !zen ? 'on' : '', disabled: zen, 'aria-pressed': filter === key && !zen,
            onClick: () => setFilter(key),
          }, tr(label)))),
          h('span', { className: 'pl-spacer' }),
          /* §6.3 + D6（2026-12-08 拍板）：Zen 保留文字（narrow 档收成纯图标档由 CSS 处理）；
             展开/折叠改纯图标按钮（title 说明），工具栏压成一行。 */
          h('button', { className: 'pl-zen' + (zen ? ' on' : ''), 'aria-pressed': zen, onClick: () => setZen(v => !v), title: tr('tasks.zenHintTitle') }, h('span', { className: 'lbl' }, tr('tasks.zen'))),
          h('button', { className: 'pl-button pl-icon-btn', disabled: zen, title: tr('common.expandAll'), 'aria-label': tr('common.expandAll'), onClick: expandAll }, h(ChevronsIcon, { up: false })),
          h('button', { className: 'pl-button pl-icon-btn', disabled: zen, title: tr('tasks.collapseToTasks'), 'aria-label': tr('tasks.collapseToTasks'), onClick: collapseAll }, h(ChevronsIcon, { up: true })),
          /* §6.10 R5：列配置入口只在宽屏表格出现（窄屏卡片无列概念）。 */
          tableWide ? h('div', { className: 'pl-addwrap' },
            h('button', {
              className: 'pl-button pl-coltoggle', 'aria-haspopup': 'dialog', 'aria-expanded': colOpen,
              title: tr('tasks.colButton'), disabled: busy, onClick: () => setColOpen(v => !v),
            }, tr('tasks.colButton')),
            colOpen ? h(ColumnPicker, { columns, onApply: applyColumns, onClose: () => setColOpen(false) }) : null) : null,
          h('button', { className: 'pl-button primary', disabled: busy, onClick: createTask }, tr('tasks.newTask'))),
        colOpen ? h(EscapeCatch, { onEscape: () => setColOpen(false) }) : null,
        /* T4/T5（2026-12-08 拍板）：搜索框独占一行、flex:1 1 auto 满宽；⋯ 菜单只有
           Search 一项且与可见搜索框重复 → 整块删除（按钮与菜单代码一并移除）。 */
        !zen ? h('div', { className: 'pl-task-searchrow' }, searchInput) : null,
        zen ? h(React.Fragment, null,
          h('div', { className: 'pl-zen-note' }, tr('tasks.zenHint')),
          zenRows.length ? zenRows.map(({ t, nodes }) => h('div', { className: 'pl-zen-task', key: t.id },
            h('button', { className: 'pl-zen-task-head', onClick: () => openTask(t), title: t.title },
              h('span', { className: 'pl-id' }, t.displayId),
              h('span', { className: 't' }, t.title),
              h('span', { className: 'wf' }, t.graphName || '')),
            nodes.map(n => {
              const a = agents.get(n.assigneeAgentId);
              return h('div', { className: 'pl-zen-node', key: n.id },
                h(StatusIcon, { status: n.status, size: 14 }),
                h('span', { className: 'nm', title: n.name }, n.name),
                h('span', { className: 'st ' + n.status }, statusText(n.status)),
                a ? owner(a, null) : h('span', { className: 'pl-muted' }, tr('canvas.unassigned')),
                h('span', { className: 'pl-time', title: timeTitle(n.updatedAt) }, relativeTime(n.updatedAt) || '—'));
            }))) : h('div', { className: 'pl-empty' },
              /* T3（2026-12-08 拍板）：空态＝一句面向用户的说明 + 两个引导按钮；
                 旧的开发者口吻英文说明已删除。 */
              h('strong', null, tr('tasks.zenEmpty')),
              tr('tasks.zenHint'),
              h('div', { className: 'pl-empty-actions' },
                h('button', { className: 'pl-button', onClick: () => { setZen(false); setFilter('all'); } }, tr('tasks.zenShowAll')),
                h('button', { className: 'pl-button', onClick: () => setZen(false) }, tr('tasks.zenExit')))))
          : tasks.length === 0
            ? h('div', { className: 'pl-empty' }, h('strong', null, tr('empty.tasksAll')), tr('empty.tasksAllHint'),
                h('div', { style: { marginTop: 10 } }, h('button', { className: 'pl-button primary', onClick: createTask }, tr('tasks.newTask'))))
            : visible.length === 0
              ? h('div', { className: 'pl-empty' }, h('strong', null, tr('tasks.emptyFilter')), tr('tasks.emptyFilterHint'),
                  h('div', { style: { marginTop: 10 } }, h('button', { className: 'pl-button', onClick: () => { setFilter('all'); setQuery(''); } }, tr('tasks.clearFilter'))))
              : tableWide
                ? h('div', { className: 'pl-card' }, h('table', { className: 'pl-ttable' },
                    h('colgroup', null, [h('col', { key: 'exp', className: 'pl-ttc-exp' }), ...columns.map(id => h('col', { key: id, className: 'pl-ttc-' + id }))]),
                    h('thead', null, h('tr', null,
                      h('th', { className: 'pl-ttc-exp', 'aria-hidden': 'true' }, ''),
                      columns.map(id => h('th', { key: id, className: 'pl-ttc-' + id, scope: 'col' }, tr(TASK_COLUMN_LABELS[id]))))),
                    h('tbody', null, groups.map(grp => [
                      h('tr', { className: 'pl-wf', key: 'g-' + grp.gid },
                        h('td', { colSpan: columns.length + 1 }, h('div', { className: 'pl-flex', role: 'button', tabIndex: 0, 'aria-expanded': wfOpen(grp), 'aria-label': groupAria(grp), onClick: () => toggleWf(grp.gid), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleWf(grp.gid); } } }, groupHeadInner(grp)))),
                      wfOpen(grp) ? grp.tasks.map(t => {
                        const cur = taskCurrentNode(t);
                        const lead = agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find(n => n.assigneeAgentId)?.assigneeAgentId);
                        const open = openNodes.has(t.id);
                        const hasNodes = (t.nodes || []).length > 0;
                        return h(React.Fragment, { key: t.id },
                          h('tr', { className: 'pl-task-row', ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) },
                            h('td', { className: 'pl-ttc-exp' },
                              h('button', {
                                className: 'pl-tt-exp', 'aria-expanded': open, disabled: !hasNodes,
                                'aria-label': rowAria(t, open), title: rowAria(t, open),
                                onClick: e => toggleTaskNodes(t, e),
                              }, h(FoldIcon, { open, size: 14 }))),
                            columns.map(id => h('td', { key: id, className: 'pl-ttc-' + id }, taskCell(id, t, cur, lead)))),
                          open && hasNodes ? (t.nodes || []).map((n, i) => h('tr', {
                            key: n.id || i,
                            className: 'pl-tsub-row' + (n.status === 'running' || n.status === 'blocked' ? ' on' : '') + (n.status === 'done' || n.status === 'terminated' ? ' dim' : ''),
                          },
                            h('td', { className: 'pl-ttc-exp' }),
                            columns.map(id => h('td', { key: id, className: 'pl-ttc-' + id }, nodeTableCell(id, n, i)))
                          )) : null);
                      }) : null,
                    ]))) )

                : groups.map(grp => h('div', { className: 'pl-task-group', key: grp.gid },
                    h('div', { className: 'pl-group-head', role: 'button', tabIndex: 0, 'aria-expanded': wfOpen(grp), 'aria-label': groupAria(grp), onClick: () => toggleWf(grp.gid), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleWf(grp.gid); } } }, groupHeadInner(grp)),
                    wfOpen(grp) ? grp.tasks.map(t => {
                      const cur = taskCurrentNode(t);
                      const lead = agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find(n => n.assigneeAgentId)?.assigneeAgentId);
                      const open = openNodes.has(t.id);
                      const hasNodes = (t.nodes || []).length > 0;
                      const st = taskSegments(t);
                      /* Q1（2026-12-08 拍板）：卡片两行化。2026-12-10 Geeson（D2=A）：仍是两行，但不再靠弹性挤压浮动——卡片本身是四栏网格
                         （折叠钮｜主体｜状态｜时间/进度），同类元素各占一栏，跨卡片左缘/右缘对齐：
                         行1＝折叠钮 + 标题（省略）｜｜状态胶囊｜时间（右对齐）
                         行2＝编号 · 当前节点 · 负责人｜｜｜进度 n/m（与时间同栏、右缘一致） */
                      return h('div', { className: 'pl-task-card', key: t.id, ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) },
                        h('button', {
                          className: 'pl-tt-exp pl-tc-exp', 'aria-expanded': open, disabled: !hasNodes,
                          'aria-label': rowAria(t, open), title: rowAria(t, open),
                          onClick: e => toggleTaskNodes(t, e),
                        }, h(FoldIcon, { open, size: 14 })),
                        h('button', { className: 'pl-tc-title', onClick: () => openTask(t), title: t.title }, t.title),
                        h('div', { className: 'pl-tc-top' },
                          statusBadge(t.status),
                          h('span', { className: 'pl-time', title: timeTitle(t.updatedAt) }, relativeTime(t.updatedAt) || '—')),
                        h('div', { className: 'pl-tc-meta', title: metaJoin([cur ? cur.name : '', lead ? (lead.displayName || lead.name) : '']) },
                          h('button', { type: 'button', className: 'pl-id pl-id-copy', title: tr('tasks.copyIdTitle'), 'aria-label': tr('tasks.copyIdAria', { id: t.displayId }), onClick: e => scheduleCopyId(t, e), onDoubleClick: e => insertTaskRef(t, e) }, t.displayId),
                          cur ? [h('span', { className: 'sep', key: 's1' }, '·'), h('span', { className: 'cur', title: cur.name }, cur.name)] : null,
                          lead ? [h('span', { className: 'sep', key: 's2' }, '·'), owner(lead, null, 18)] : null),
                        h('span', { className: 'pl-tc-prog' }, `${st.done}/${st.total}`),
                        compactSubRows(t));
                    }) : null)));
    }

    function TaskWorkspace(props) {
      /* §6.2：右树展开默认 320、可拖 240–600（折叠 32）。宽度存父级本地 state（当次会话记忆）。
         2026-12-10 Geeson：不再有「固定」这个独立开关——侧栏只有展开／收起两态，选定即记住
         （localStorage），刷新、重启、下次进来都按上次的样子；窄屏也一律是贴边栏，不再弹浮层。 */
      const treeW = typeof props.treeW === 'number' ? props.treeW : 320;
      const setTreeW = typeof props.setTreeW === 'function' ? props.setTreeW : () => {};
      const [railOpen, setRailOpen] = useState(() => loadTreeUi().open !== false);
      const [barWide, setBarWide] = useState(true);
      const [avail, setAvail] = useState(null);
      const rootRef = useRef(null);
      const treeData = Array.isArray(props.state.agentTree) ? props.state.agentTree : (props.state.agentTree?.roots || props.state.agentTree?.flat || []);
      useLayoutEffect(() => {
        const el = rootRef.current;
        const root = el && el.closest ? el.closest('.pl-root') : null;
        if (!el) return;
        const apply = () => {
          setBarWide((el.clientWidth || 0) >= 720);
          const rr = (root || el).getBoundingClientRect();
          let padB = 0;
          try { padB = parseFloat(getComputedStyle(root || el).paddingBottom || '0') || 0; } catch {}
          setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
        };
        apply();
        let ro = null;
        if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(apply); ro.observe(el); if (root) ro.observe(root); }
        window.addEventListener('resize', apply);
        return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', apply); };
      }, []);
      const agents = props.state.agents || [];
      const wsName = String(props.state.workspace?.name || '').trim();
      const treeExpanded = railOpen;
      /* 拖拽调宽：pointerdown 记起点，document 上听 pointermove/up（划出把手也跟手），
         松手解绑并复原 body 的 user-select/cursor；左右方向键 ±16 兜底键盘操作。 */
      const [treeResizing, setTreeResizing] = useState(false);
      const dragRef = useRef(null);
      const cleanupRef = useRef(null);
      const startTreeResize = e => {
        if (e.button != null && e.button !== 0) return;
        e.preventDefault();
        /* preventDefault 挡掉了默认的按下聚焦：显式补一次，方向键调宽才可用。 */
        try { e.currentTarget.focus(); } catch {}
        if (cleanupRef.current) cleanupRef.current();
        const startX = e.clientX;
        const startW = treeW;
        dragRef.current = { startX, startW };
        const onMove = ev => {
          const d = dragRef.current;
          if (!d) return;
          setTreeW(Math.max(240, Math.min(600, d.startW + (d.startX - ev.clientX))));
        };
        const finish = () => {
          dragRef.current = null;
          cleanupRef.current = null;
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', finish);
          document.removeEventListener('pointercancel', finish);
          document.body.style.userSelect = '';
          document.body.style.cursor = '';
          setTreeResizing(false);
        };
        cleanupRef.current = finish;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'col-resize';
        setTreeResizing(true);
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', finish);
        document.addEventListener('pointercancel', finish);
      };
      useEffect(() => () => { if (cleanupRef.current) cleanupRef.current(); }, []);
      const onGripKey = e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        setTreeW(Math.max(240, Math.min(600, treeW + (e.key === 'ArrowLeft' ? -16 : 16))));
      };
      const treeGrip = () => h('div', {
        className: 'pl-tree-grip' + (treeResizing ? ' on' : ''),
        role: 'separator', 'aria-orientation': 'vertical', 'aria-label': tr('agents.tree.resize'),
        'aria-valuenow': treeW, 'aria-valuemin': 240, 'aria-valuemax': 600, tabIndex: 0,
        title: tr('agents.tree.resize'), onPointerDown: startTreeResize, onKeyDown: onGripKey,
      });
      /* 展开／收起即状态本身：动一下就记住，下次进来照着上次的样子显示。 */
      const openTree = () => { saveTreeUi({ open: true }); setRailOpen(true); };
      const closeTree = () => { saveTreeUi({ open: false }); setRailOpen(false); };
      const treeBody = hideTitle => treeData.length
        ? h(AgentTree, { treeData, agents, hideTitle, onOpen: sid => { try { props.ctx?.uiWorkspace?.openSession?.(sid); } catch {} } })
        : h('div', { className: 'pl-tree' },
            hideTitle ? null : h('h4', null, tr('agents.tree.title')),
            h('div', { className: 'pl-tree-empty' }, h('strong', null, tr('empty.tree')), h('span', null, tr('empty.treeHint'))));
      return h('div', { className: 'pl-task-layout', ref: rootRef, style: avail ? { height: avail + 'px' } : null },
        h('div', { className: 'pl-task-main' }, h(TasksView, { ...props, barWide })),
        treeExpanded ? h('aside', { className: 'pl-tree-col', style: { width: treeW + 'px' } },
          treeGrip(),
          h('div', { className: 'pl-tree-col-body' },
            h('div', { className: 'pl-tree-col-head' },
              h('strong', { title: tr('agents.tree.title') }, wsName ? `${tr('agents.tree.title')} · ${wsName}` : tr('agents.tree.title')),
              h('span', { className: 'pl-spacer' }),
              h('button', { className: 'pl-mini pl-tree-collapse', onClick: closeTree, 'aria-expanded': true, 'aria-label': tr('agents.tree.collapse'), title: tr('agents.tree.collapse') }, '»')),
            treeBody(true)))
          : h('button', { className: 'pl-tree-rail', onClick: openTree, 'aria-label': tr('agents.tree.expand'), title: tr('agents.tree.expand'), 'aria-expanded': false },
              h('span', { className: 'ic' }, '«'), h('span', { className: 'lbl' }, 'Agent')));
    }

    /* ---------- §6.15 B：任务工作空间文件树（只读，走裸 call 通道） ---------- */
    const WS_TREE_CACHE = new Map();
    function formatBytes(size) {
      const n = Number(size) || 0;
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
      return (n / 1024 / 1024).toFixed(1) + ' MB';
    }
    /* 文件夹图标：黑白灰单色（Geeson 第 21 轮第 3 条），文件图标走彩色图标集。 */
    function FolderGlyph({ open, size }) {
      const s = size || 16;
      return h('svg', { width: s, height: s, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        open
          /* 展开态用成熟的 folder-open 轮廓（24 格坐标）：底板 + 前倾盖板一次画完，
             不再用「斜切角」近似，避免 16px 下盖板与底板错位而看着不像文件夹。 */
          ? h('g', { transform: 'scale(0.6667)' },
              h('path', {
                d: 'M6 14l1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2',
                fill: 'none', stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round', strokeLinejoin: 'round',
              }))
          : h('path', { d: 'M1.6 12.4V3.5h3.9l1.5 1.7h5.3a1 1 0 0 1 1 1v6.2a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1Z', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round' }));
    }

    /* U6：工作空间专用展开箭头——明确的 chevron（不是实心三角），展开旋转 90°；
       热区由 .pl-ws-chev（24×24）提供。不复用 FoldIcon：那是任务表行首的三角，
       属批次 2 的代码区域。 */
    /* 工具栏「全部展开 / 折叠到任务」图标（2026-12-08 Geeson 第 2 次反馈）。
       语义用「箭头方向」而不是「上下叠放」：两枚箭头相背＝张开＝展开全部；
       两枚箭头相向＝收拢＝折叠。与「转换」类图标区分，避免再看成上下滚动的 Chevron。 */
    function ChevronsIcon({ up, size }) {
      const s = size || 14;
      const common = { stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' };
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        up
          /* 折叠：上下箭头相向收拢 —— 上排朝下、下排朝上。 */
          ? h('g', common, h('path', { d: 'm7 3 5 6 5-6' }), h('path', { d: 'm7 21 5-6 5 6' }))
          /* 展开：上下箭头相背张开 —— 上排朝上、下排朝下。 */
          : h('g', common, h('path', { d: 'm7 9 5-6 5 6' }), h('path', { d: 'm7 15 5 6 5-6' })));
    }

    function WsChevron({ open }) {
      return h('svg', {
        className: 'pl-ws-chev-ico' + (open ? ' open' : ''),
        viewBox: '0 0 12 12', width: 14, height: 14, 'aria-hidden': true, focusable: 'false',
      }, h('path', { d: 'M4.2 2.6 8.4 6l-4.2 3.4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }));
    }

    function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }) {
      const [data, setData] = useState(() => WS_TREE_CACHE.get(task.id) || null);
      const [loading, setLoading] = useState(false);
      const [error, setError] = useState(null);
      const [selected, setSelected] = useState(null);
      const [menu, setMenu] = useState(null);
      const [sortBy, setSortBy] = useState(() => {
        try { return localStorage.getItem('piline.wsSort') === 'time' ? 'time' : 'name'; } catch { return 'name'; }
      });
      const [expanded, setExpanded] = useState(() => {
        const entries = (data && Array.isArray(data.entries)) ? data.entries : [];
        return new Set(entries.filter(e => e.kind === 'dir').map(e => String(e.name)));
      });
      const seqRef = useRef(0);
      const load = async (force) => {
        if (!force && WS_TREE_CACHE.has(task.id)) { setData(WS_TREE_CACHE.get(task.id)); return; }
        const seq = ++seqRef.current;
        setLoading(true); setError(null);
        try {
          const body = await call('/api/piline/action', {
            method: 'POST',
            body: JSON.stringify({ type: 'task.dir', payload: { taskId: task.id }, sessionId }),
          });
          if (seq !== seqRef.current) return;
          const next = body && body.data ? body.data : null;
          if (next) WS_TREE_CACHE.set(task.id, next);
          setData(next);
        } catch (e) {
          if (seq !== seqRef.current) return;
          setError(e && e.message ? e.message : String(e));
        } finally {
          if (seq === seqRef.current) setLoading(false);
        }
      };
      useEffect(() => {
        load(false);
        return () => { seqRef.current += 1; };
      }, [task.id]);
      const autoExpandedRef = useRef(false);
      useEffect(() => {
        if (!data || autoExpandedRef.current) return;
        autoExpandedRef.current = true;
        const entries = Array.isArray(data.entries) ? data.entries : [];
        setExpanded(new Set(entries.filter(e => e.kind === 'dir').map(e => String(e.name))));
      }, [data]);
      /* 右键菜单：点别处/滚动/Esc 关闭。 */
      useEffect(() => {
        if (!menu) return;
        const close = () => setMenu(null);
        const onKey = e => { if (e.key === 'Escape') setMenu(null); };
        window.addEventListener('click', close);
        window.addEventListener('keydown', onKey);
        window.addEventListener('resize', close);
        return () => { window.removeEventListener('click', close); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', close); };
      }, [menu]);
      const toggle = rel => setExpanded(prev => {
        const next = new Set(prev);
        if (next.has(rel)) next.delete(rel); else next.add(rel);
        return next;
      });
      const setSort = v => { setSortBy(v); try { localStorage.setItem('piline.wsSort', v); } catch { /* 隐私模式忽略 */ } };
      const base = String(workspacePath || '').replace(/\/+$/, '');
      const absRoot = String(task.tempDir || (data && data.root) || '');
      /* 第 1 条：展示相对工作区的路径，绝对路径只留在 title 里。 */
      const relRoot = base && absRoot.startsWith(base + '/') ? absRoot.slice(base.length + 1) : absRoot;
      const copyText = async text => {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
          else {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px';
            document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
          }
          if (setToast) setToast({ text: tr('toast.taskPathCopied') });
          return true;
        } catch { if (setToast) setToast({ text: tr('toast.taskPathCopyFailed'), kind: 'error' }); return false; }
      };
      const addToInput = info => {
        const r = insertPathReference(ctx, sessionId, info);
        if (!setToast) return;
        if (r.ok) setToast({ text: tr('toast.pathAddedToInput') });
        else setToast({ text: r.reason === 'no-session' ? tr('toast.pathNoSession') : tr('toast.pathAddFailed'), kind: 'error' });
      };
      /* U9（2026-12-08 Geeson 简化）：只保留「在 DSH 打开」与「系统默认程序」两条通道，
         不再接 VS Code —— 装了 DSH 文件编辑插件时它就是主用打开方式。 */
      const [channels, setChannels] = useState({ dsh: true, system: true, probed: false });
      useEffect(() => {
        let dead = false;
        (async () => {
          try {
            const body = await call('/api/piline/action', {
              method: 'POST',
              body: JSON.stringify({ type: 'file.open', payload: { taskId: task.id, path: '.', mode: 'probe' }, sessionId }),
            });
            if (!dead && body && body.data && body.data.channels) setChannels({ ...body.data.channels, probed: true });
            else if (!dead) setChannels(c => ({ ...c, probed: true }));
          } catch { if (!dead) setChannels(c => ({ ...c, probed: true })); }
        })();
        return () => { dead = true; };
      }, [task.id]);
      const dshFileAddress = abs => 'dsh-resource://file/absolute/' + String(abs || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
      const openWithDsh = abs => {
        try {
          const sidebar = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
          if (!sidebar || typeof sidebar.openResource !== 'function') return false;
          sidebar.openResource(dshFileAddress(abs));
          return true;
        } catch { return false; }
      };
      const openWithSystem = async abs => {
        const r = await call('/api/piline/action', {
          method: 'POST',
          body: JSON.stringify({ type: 'file.open', payload: { taskId: task.id, path: abs, mode: 'system' }, sessionId }),
        });
        if (setToast && (!r || !r.ok)) setToast({ text: tr('tasks.file.openFailed'), kind: 'error' });
        return !!(r && r.ok);
      };
      /* 双击默认：先在 DSH 文件编辑里打开（未安装认领该地址的插件时会抛错），失败回退系统默认程序。 */
      const openAuto = async abs => {
        if (openWithDsh(abs)) return;
        await openWithSystem(abs);
      };
      const openMenu = (e, info) => {
        e.preventDefault();
        e.stopPropagation();
        setMenu({ x: e.clientX + 2, y: e.clientY + 2, ...info });
      };
      const entries = data && Array.isArray(data.entries) ? data.entries : [];
      const reason = data && typeof data.reason === 'string' ? data.reason : '';
      /* 第 5 条：文件夹恒在前；组内按名称或修改时间（时间倒序更直观）。 */
      const sortEntries = list => [...(list || [])].sort((a, b) => {
        if ((a.kind === 'dir') !== (b.kind === 'dir')) return a.kind === 'dir' ? -1 : 1;
        if (sortBy === 'time') {
          const t = String(b.mtime || '').localeCompare(String(a.mtime || ''));
          if (t) return t;
        }
        return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
      });
      const rows = [];
      const walk = (list, depth, prefix, parentAbs) => {
        sortEntries(list).forEach(entry => {
          const rel = prefix ? prefix + '/' + entry.name : String(entry.name);
          const abs = (parentAbs || absRoot) + '/' + entry.name;
          const isDir = entry.kind === 'dir';
          const open = isDir && expanded.has(rel);
          const kids = isDir && Array.isArray(entry.children) ? entry.children : [];
          /* U10：复制相对路径的基准＝整个工作区根（不是任务目录）；
             展开态/行 key 仍用任务目录相对的 rel。 */
          const relWs = base && abs.startsWith(base + '/') ? abs.slice(base.length + 1) : abs;
          const info = { rel: relWs, abs, label: String(entry.name), kind: entry.kind };
          rows.push(h('div', {
            key: rel,
            className: 'pl-ws-row' + (isDir ? ' dir' : '') + (selected === rel ? ' sel' : ''),
            style: { paddingLeft: (8 + depth * 14) + 'px' },
            title: rel,
            onClick: () => (isDir ? toggle(rel) : setSelected(rel)),
            onDoubleClick: e => { e.preventDefault(); openAuto(abs); },
            onContextMenu: e => openMenu(e, info),
          },
            h('span', { className: 'pl-ws-chev', 'aria-hidden': true }, isDir ? h(WsChevron, { open }) : null),
            isDir
              ? h('span', { className: 'pl-ws-ico folder' }, h(FolderGlyph, { open }))
              : h('span', { className: 'pl-ws-ico file', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: fileIconSvg(entry.name, entry.kind) } }),
            h('span', { className: 'pl-ws-name' }, entry.name),
            /* U4：大小与时间独立列（固定宽、右对齐）；目录 0 项不显示数量（D9）。 */
            h('span', { className: 'pl-ws-size' }, isDir ? (kids.length > 0 ? (kids.length === 1 ? tr('tasks.detail.dirCountOne') : tr('tasks.detail.dirCount', { n: kids.length })) : '') : formatBytes(entry.size)),
            h('span', { className: 'pl-ws-time', title: friendlyTime(Date.parse(entry.mtime)).absolute }, friendlyTimeText(entry.mtime))));
          if (open) walk(kids, depth + 1, rel, abs);
        });
      };
      walk(entries, 0, '', absRoot);
      const ctxMenu = menu ? h('div', {
        className: 'pl-ctxmenu', style: { left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y },
        role: 'menu', onClick: e => e.stopPropagation(),
      },
        h('button', { role: 'menuitem', onClick: () => { openWithDsh(menu.abs) || openWithSystem(menu.abs); setMenu(null); } }, tr('tasks.file.openDsh')),
        h('button', { role: 'menuitem', onClick: () => { openWithSystem(menu.abs); setMenu(null); } }, tr('tasks.file.openFinder')),
        h('button', { role: 'menuitem', onClick: () => { copyText(menu.rel); setMenu(null); } }, tr('tasks.detail.copyRelPath')),
        h('button', { role: 'menuitem', onClick: () => { copyText(menu.abs); setMenu(null); } }, tr('tasks.detail.copyAbsPath')),
        h('button', { role: 'menuitem', onClick: () => { addToInput({ rel: menu.rel, abs: menu.abs, label: menu.label, kind: menu.kind }); setMenu(null); } }, tr('tasks.detail.addToInput'))) : null;
      return h('div', { className: 'pl-ws' },
        /* U4：路径行只留「路径 + 刷新」；复制路径移入右键菜单（路径行右键即菜单）。 */
        h('div', { className: 'pl-ws-pathrow' },
          h('code', {
            className: 'pl-ws-path', title: absRoot || '',
            onContextMenu: e => openMenu(e, { rel: relRoot, abs: absRoot, label: String(relRoot || '').split('/').pop() || '', kind: 'dir' }),
          }, relRoot || tr('tasks.emptyValue')),
          h('button', { className: 'pl-iconbtn', type: 'button', onClick: () => load(true), title: tr('tasks.detail.filesRefresh'), 'aria-label': tr('tasks.detail.filesRefresh') }, '⟳')),
        loading ? h('div', { className: 'pl-ws-state' }, tr('tasks.detail.filesLoading')) : null,
        error ? h('div', { className: 'pl-ws-state' }, error) : null,
        reason ? h('div', { className: 'pl-ws-state' }, reason) : null,
        !loading && !error && !reason && entries.length === 0 ? h('div', { className: 'pl-ws-state' }, tr('tasks.detail.filesEmpty')) : null,
        !loading && !error && !reason && entries.length
          ? h('div', { className: 'pl-ws-tree', 'aria-label': tr('tasks.detail.workspaceLabel') },
              /* U4/D8：排序独立成行，带列头 名称/大小/修改时间（点击排序）。 */
              h('div', { className: 'pl-ws-head' },
                h('button', {
                  type: 'button', className: sortBy === 'name' ? 'on' : '',
                  title: tr('tasks.detail.sortByName'), onClick: () => setSort('name'),
                }, tr('tasks.detail.sortName')),
                h('button', {
                  type: 'button', className: 'pl-ws-hsize' + (sortBy === 'time' ? ' on' : ''),
                  title: tr('tasks.detail.sortByTime'), onClick: () => setSort('time'),
                }, tr('tasks.file.sizeCol')),
                h('span', { className: 'pl-ws-htime' }, tr('tasks.file.timeCol'))),
              data && data.truncated ? h('div', { className: 'pl-ws-banner' }, tr('tasks.detail.filesTruncated')) : null,
              rows)
          : null,
        ctxMenu);
    }

/* §6.6 任务详情抽屉：插件页面内右侧抽屉（fixed + 实测 .pl-root 可见矩形，与
       .pl-modal-scope 同一套作用域技术）。只读查看态——头部（含编辑/终止）/
       元信息 / 下一步主操作 / 实例流程画布 + 图例 / 动态 / 底部。
       环节不再在这里重复，已上移到任务表子行（§6.4.1）。宿主 shell.overlay 不再承载该抽屉。 */
    function TaskDetail({ task, agents, act, busy, close, onEdit, runTask, ctx, leaderSessionId, tick, editOpen, setToast, sessionId, workspacePath }) {
      const [confirmTerm, setConfirmTerm] = useState(false);
      const [fresh, setFresh] = useState(false);
      /* Host 没有 task.terminate 时置位：按钮禁用并给 tooltip，不假装成功。 */
      const [termUnsupported, setTermUnsupported] = useState(false);
      /* §6.16：抽屉宽度/页签/⋯ 菜单/描述展开/日志展开。 */
      const [drawerW, setDrawerW] = useState(readDrawerWidth);
      const [dragW, setDragW] = useState(null);
      const [tab, setTab] = useState(readDrawerTab);
      const [menuOpen, setMenuOpen] = useState(false);
      const [descOpen, setDescOpen] = useState(false);
      /* 第 11 条：动态不折叠，先给 20 条，每点一次「查看更多」再加 20。 */
      const [dynLimit, setDynLimit] = useState(DYN_PAGE);
      useEffect(() => { setDynLimit(DYN_PAGE); }, [task.id]);
      const panelRef = useRef(null);
      const boxRef = useRef(null);
      const [rect, setRect] = useState(null);
      const seenTick = useRef(tick);
      /* close 每次父级渲染都是新函数：先钉成稳定引用，避免焦点陷阱因 SSE 重渲染
         反复卸载/重装并把焦点抢回首个按钮。 */
      const closeRef = useRef(close);
      closeRef.current = close;
      const closeStable = useCallback(() => closeRef.current(), []);
      /* 编辑对话框开着时抽屉让出焦点陷阱与 Esc（否则两套陷阱互相抢焦点）。 */
      useDialogFocus(panelRef, closeStable, !editOpen);
      /* 可见矩形：抽屉贴 .pl-root 右缘，宽 min(100%,520px)；面板实测 <620 时铺满。 */
      useEffect(() => {
        const apply = () => setRect(scopeRectOf(boxRef.current));
        apply();
        window.addEventListener('resize', apply);
        let ro = null;
        const root = boxRef.current && boxRef.current.closest ? boxRef.current.closest('.pl-root') : null;
        if (typeof ResizeObserver !== 'undefined' && root) { ro = new ResizeObserver(apply); ro.observe(root); }
        return () => { window.removeEventListener('resize', apply); if (ro) ro.disconnect(); };
      }, []);
      /* 可见矩形就绪后再补一次首焦点：首帧 visibility:hidden 时焦点陷阱落不到面板。 */
      useEffect(() => {
        if (!rect) return;
        const panel = panelRef.current;
        if (!panel) return;
        const first = panel.querySelector(FOCUSABLE);
        try { (first || panel).focus(); } catch {}
      }, [rect]);
      /* 终止＝危险操作：首次点击只武装，2.5s 内再点才执行，超时复位。 */
      useEffect(() => { if (!confirmTerm) return; const t = setTimeout(() => setConfirmTerm(false), 2500); return () => clearTimeout(t); }, [confirmTerm]);
      /* 抽屉打开期间外部写入到达：不关闭、不重置滚动，只在顶部提示 2 秒。 */
      useEffect(() => {
        if (tick === seenTick.current) return;
        seenTick.current = tick;
        setFresh(true);
        const t = setTimeout(() => setFresh(false), 2000);
        return () => clearTimeout(t);
      }, [tick]);
      useEffect(() => {
        if (!menuOpen) return;
        const onDoc = ev => {
          const t = ev && ev.target;
          if (t && t.closest && t.closest('.pl-drawer-more,.pl-drawer-menu')) return;
          setMenuOpen(false);
        };
        document.addEventListener('mousedown', onDoc);
        return () => document.removeEventListener('mousedown', onDoc);
      }, [menuOpen]);
      const terminate = async () => {
        if (!confirmTerm) { setConfirmTerm(true); return; }
        setConfirmTerm(false);
        /* 没有 Host action 时如实失败：act 回错误 toast，抽屉不关闭、不假装成功。 */
        const r = await act('task.terminate', { taskId: task.id });
        if (r.ok) { close(); return; }
        if (/Unknown action/i.test(r.error || '')) setTermUnsupported(true);
      };
      const openSession = () => {
        if (!leaderSessionId) return;
        try { ctx?.uiWorkspace?.openSession?.(leaderSessionId); } catch {}
      };
      const nodes = task.nodes || [];
      /* U7（2026-12-08 Geeson 定死）：画布一律竖排——层数落在纵轴、同层横向并排，
         rework 不参与分层；只影响渲染，不回写数据库坐标。 */
      const flowLayout = useMemo(() => {
        const mapped = nodes.map(n => ({ ...n, key: n.id || n.templateKey || n.displayId }));
        const flowEdges = (task.edges || []).map(e => ({ ...e, fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey }));
        const laid = taskFlowLayout(mapped, flowEdges, { vertical: true });
        return mapped.map(n => {
          const p = laid.pos.get(n.key) || { x: 0, y: 0 };
          return { key: n.key, x: p.x, y: p.y, role: n.nodeRole };
        });
      }, [nodes, task.edges]);
      const agentsById = agents instanceof Map ? agents : agentById(agents || []);
      const normal = nodes.filter(n => n.nodeRole === 'normal');
      const st = taskSegments(task);
      const pri = priorityBadge(task.priority);
      const leadAgent = agentsById.get(task.l1AgentId);
      const humanBlocked = taskHumanBlocked(task);
      const runningNode = normal.find(n => n.status === 'running');
      const readyNode = normal.find(n => n.status !== 'done' && n.status !== 'terminated' && n.isReady);
      const finished = task.status === 'done' || task.status === 'terminated';
      const version = task.graphVersion;
      /* §6.16 E1：默认 720、可拖 560–960；面板不足 720 时贴满。 */
      const liveW = dragW || drawerW;
      const panelW = rect ? (rect.width < PL_DRAWER_W.def ? rect.width : Math.min(liveW, rect.width)) : liveW;
      const boxStyle = {
        left: (rect ? rect.left : 0) + 'px', top: (rect ? rect.top : 0) + 'px',
        width: (rect ? rect.width : 0) + 'px', height: (rect ? rect.height : 0) + 'px',
        visibility: rect ? 'visible' : 'hidden',
      };
      /* 主操作与列表同一套「下一步」推导（§6.5）：有 blocked human → 确认；
         todo 有 ready → 开始；running → 完成当前环节；done/terminated → 不显示。 */
      const primary = (() => {
        const human = humanBlocked[0];
        if (human) return { label: tr('common.confirmAction'), title: tr('tasks.detail.humanConfirm', { name: human.name }), run: () => decisionBus.open({ kind: 'gate', taskId: task.id, nodeId: human.id }) };
        /* todo 一律给「开始」：ready 集合由 Host 在 start 时计算，客户端不该用 isReady 把它挡掉
           （实测 todo 任务节点 isReady 全为 false，导致抽屉里没有任何入口）。 */
        if (task.status === 'todo') return { label: tr('tasks.actionStart'), run: () => runTask(task.id, ctx, sessionId, task) };
        if (task.status === 'running') {
          const cur = runningNode || readyNode;
          if (cur) return { label: tr('tasks.actionComplete'), run: () => act('task.complete', { taskId: task.id, nodeId: cur.id }) };
        }
        return null;
      })();
      const attr = (k, v) => h('div', { className: 'pl-attr' }, h('span', { className: 'k' }, k), h('span', { className: 'v' }, v));
      /* U2：任务笔记（Task Note）取代扩展字段。单层 KV、值一律字符串；
         写入/删除走 task.note.set（null 删键），失败在行内回显原因；
         编辑只动本段局部状态，不让整页闪烁。 */
      const [note, setNote] = useState(() => (task.note && typeof task.note === 'object' && !Array.isArray(task.note)) ? task.note : {});
      const [noteEdit, setNoteEdit] = useState(null);
      useEffect(() => {
        setNote((task.note && typeof task.note === 'object' && !Array.isArray(task.note)) ? task.note : {});
        setNoteEdit(null);
      }, [task.id]);
      const NOTE_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
      const applyNoteResult = r => {
        if (r.ok) {
          const next = r.data && r.data.note;
          if (next && typeof next === 'object') setNote(next);
          setNoteEdit(null);
          return true;
        }
        if (noteEdit) setNoteEdit({ ...noteEdit, error: r.error || tr('toast.updateFailed') });
        return false;
      };
      const saveNote = async () => {
        const k = String(noteEdit.key || '').trim();
        if (!NOTE_KEY_RE.test(k)) { setNoteEdit({ ...noteEdit, error: tr('tasks.note.keyInvalid') }); return; }
        const patch: any = {}; patch[k] = String(noteEdit.value ?? '');
        await applyNoteResult(await act('task.note.set', { taskId: task.id, patch }));
      };
      const deleteNoteKey = async k => {
        const patch: any = {}; patch[k] = null;
        await applyNoteResult(await act('task.note.set', { taskId: task.id, patch }));
      };
      /* 动态：有 task.events 就取最近 5 条；没有就由节点状态推导一行摘要，不伪造多条。 */
      const events = Array.isArray(task.events) ? task.events.slice(0, 5) : [];
      const focusNode = runningNode || humanBlocked[0] || normal.find(n => n.status === 'blocked') || readyNode || normal[normal.length - 1] || null;
      const summaryText = finished
        ? (task.status === 'done' ? tr('tasks.detail.summaryDone', { done: st.done, total: st.total }) : tr('tasks.detail.summaryTerminated', { done: st.done, total: st.total }))
        : focusNode ? tr('tasks.detail.summaryNode', { status: statusText(focusNode.status), name: `${focusNode.displayId || ''} ${focusNode.name || ''}`.trim() })
          : tr('tasks.detail.noEvents');
      const tabKeys = ['b', 'c', 'd'];
      const selectTab = key => {
        setTab(key);
        try { localStorage.setItem(PL_DRAWER_TAB_KEY, key); } catch {}
      };
      const onTabsKey = e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const idx = tabKeys.indexOf(tab);
        const next = tabKeys[(idx + (e.key === 'ArrowRight' ? 1 : tabKeys.length - 1)) % tabKeys.length];
        selectTab(next);
        requestAnimationFrame(() => {
          const el = panelRef.current && panelRef.current.querySelector('[role="tab"][aria-selected="true"]');
          if (el) { try { el.focus(); } catch {} }
        });
      };
      const startDrag = e => {
        if (!rect || rect.width < PL_DRAWER_W.def) return;
        e.preventDefault(); e.stopPropagation();
        const startX = e.clientX;
        const startW = panelW;
        const move = ev => {
          const want = startW + (startX - ev.clientX);
          const max = Math.min(PL_DRAWER_W.max, rect.width);
          setDragW(Math.max(PL_DRAWER_W.min, Math.min(max, want)));
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          setDragW(w => {
            if (w) {
              setDrawerW(w);
              try { localStorage.setItem(PL_DRAWER_W_KEY, String(Math.round(w))); } catch {}
            }
            return null;
          });
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };
      /* §6.16 B：日志合并 notices/consults/events，按时间倒序；先显示最近 3 条。 */
      const dynamics = (() => {
        const rows = [];
        (Array.isArray(task.notices) ? task.notices : []).forEach(no => rows.push({
          id: 'n' + (no.id || rows.length), at: no.createdAt,
          text: (no.level === 'warn' ? '⚠ ' : '') + (no.summary || '') + (no.body ? '：' + no.body : ''),
        }));
        (Array.isArray(task.consults) ? task.consults : []).forEach(c => rows.push({
          id: 'c' + (c.id || rows.length), at: c.createdAt,
          text: tr('consult.askLine', { from: c.fromNodeName ? `${c.fromName || ''}（${c.fromNodeName}）` : (c.fromName || ''), to: c.targetNodeName || '', q: c.question || '' })
            + (c.status === 'replied' ? tr('consult.replied') + (c.reply ? tr('consult.replyPrefix') + c.reply : '')
              : c.status === 'unroutable' ? tr('consult.unroutable') : tr('consult.pending')),
        }));
        (Array.isArray(task.events) ? task.events : []).forEach(ev => {
          const lab = eventCodeLabel(ev.type);
          const evText = ev.note || (lab.known ? lab.label : '');
          rows.push({
            id: 'e' + (ev.id || rows.length), at: ev.createdAt || ev.at,
            text: evText + (ev.actorKind === 'human' ? ' · ' + tr('tasks.detail.actorHuman') : ''),
            /* 未知事件码降级：没有 note、码不在本地化表内时，保留原文等宽小字。 */
            code: (!ev.note && evText === '' && ev.type) ? String(ev.type) : null,
          });
        });
        rows.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
        return rows;
      })();
      const dynItems = dynamics.slice(0, dynLimit);
      const desc = String(task.description || '');
      const descLong = desc.length > 320 || desc.split('\n').length > 8;
      /* U3：当前环节只显示节点名——displayId（如「6」）是内部序号，不上界面。 */
      const currentLabel = focusNode ? String(focusNode.name || '') : '';
      return h('div', { ref: boxRef, className: 'pl-drawer', style: boxStyle, onClick: close },
        h('div', { className: 'pl-drawer-panel', ref: panelRef, style: { width: panelW + 'px' }, onClick: e => e.stopPropagation(), role: 'dialog', 'aria-modal': true, 'aria-label': tr('tasks.detail.title', { id: task.displayId }) },
          rect && rect.width >= PL_DRAWER_W.def ? h('div', { className: 'pl-drawer-grip', onPointerDown: startDrag, title: tr('tasks.detail.resizeHint'), role: 'separator', 'aria-orientation': 'vertical' }) : null,
          fresh ? h('div', { className: 'pl-drawer-fresh', role: 'status' }, tr('tasks.detail.fresh')) : null,
          /* A：常驻头部（不随页签滚动）；状态/当前环节在此（D3=A），终止收进 ⋯（D4=A）。 */
          h('div', { className: 'pl-drawer-a' },
            h('button', { className: 'pl-drawer-close pl-iconbtn', onClick: close, 'aria-label': tr('common.close'), title: tr('common.close') }, '✕'),
            /* U3：三行结构——① 标识行（ID + 工作流名，状态胶囊右对齐、按钮同排右侧）
               ② 标题行 ③ 元信息行（负责人 + 当前环节）。行间距见 .pl-a-* CSS。 */
            h('div', { className: 'pl-a-kicker' },
              h('span', { className: 'pl-id' }, task.displayId),
              task.graphName ? h('span', { className: 'gk', style: { fontSize: 'var(--pl-font-sm)' } }, '· ' + task.graphName + (version ? ` v${version}` : '')) : null,
              h('span', { className: 'pl-spacer' }),
              statusCell(task.status),
              h('button', { className: 'pl-button', title: tr('common.edit'), onClick: () => onEdit(task) }, tr('common.edit')),
              leaderSessionId ? h('button', { className: 'pl-button', title: leaderSessionId, onClick: openSession }, tr('tasks.detail.openSession')) : null,
              h('div', { className: 'pl-drawer-more' },
                h('button', {
                  className: 'pl-iconbtn', 'aria-label': tr('common.more'), 'aria-haspopup': 'menu',
                  'aria-expanded': menuOpen ? 'true' : 'false', title: tr('common.more'),
                  onClick: () => setMenuOpen(v => !v),
                }, '⋯'),
                menuOpen ? h('div', { className: 'pl-menu pl-drawer-menu', role: 'menu' },
                  h('button', {
                    role: 'menuitem', className: 'pl-mi danger', disabled: finished || busy || termUnsupported,
                    title: termUnsupported ? tr('tasks.detail.terminateUnsupported') : tr('tasks.detail.abortDanger'),
                    onClick: () => { if (!confirmTerm) { setConfirmTerm(true); return; } setMenuOpen(false); terminate(); },
                  }, confirmTerm ? tr('tasks.detail.abortTitle') : tr('tasks.detail.abort')),
                  h('button', { role: 'menuitem', className: 'pl-mi', onClick: () => { setConfirmTerm(false); setMenuOpen(false); } }, tr('common.cancel'))) : null)),
            h('h2', { className: 'pl-a-title' }, task.title),
            h('div', { className: 'pl-a-meta' },
              h('span', { className: 'pl-a-owner' },
                (leadAgent || task.ownerName) ? owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, null) : h('span', { className: 'pl-muted' }, tr('common.unassigned'))),
              h('span', { className: 'pl-a-sep', 'aria-hidden': true }, '·'),
              h('span', { className: 'pl-a-node', title: currentLabel }, tr('tasks.colCurrent') + ' · ' + (currentLabel || tr('tasks.emptyValue'))),
              primary ? h('button', { className: 'pl-button primary', disabled: busy, title: primary.title || undefined, onClick: primary.run }, primary.label) : null)),
          /* 三页签：默认 B（D5=A 的日志在 B 底部） */
          h('div', { className: 'pl-drawer-tabs', role: 'tablist', 'aria-label': tr('tasks.detail.tabsLabel'), onKeyDown: onTabsKey },
            [['b', tr('tasks.detail.tabBasic')], ['c', tr('tasks.detail.tabWorkspace')], ['d', tr('tasks.detail.tabFlow')]].map(([key, label]) => h('button', {
              key, role: 'tab', type: 'button', className: 'pl-tab' + (tab === key ? ' on' : ''),
              'aria-selected': tab === key ? 'true' : 'false', tabIndex: tab === key ? 0 : -1,
              'aria-controls': 'pl-pane-' + key, id: 'pl-tab-' + key,
              onClick: () => selectTab(key),
            }, label))),
          h('div', { className: 'pl-drawer-panes' },
            h('div', { className: 'pl-pane', role: 'tabpanel', id: 'pl-pane-b', 'aria-labelledby': 'pl-tab-b', hidden: tab !== 'b' },
              desc ? h('div', { className: 'pl-md pl-desc' + (descLong && !descOpen ? ' clamp' : ''), dangerouslySetInnerHTML: { __html: renderMarkdown(desc) } })
                   : h('span', { className: 'pl-muted' }, tr('tasks.detail.descEmpty')),
              descLong ? h('button', { className: 'pl-desc-toggle', onClick: () => setDescOpen(v => !v) }, descOpen ? tr('tasks.detail.descLess') : tr('tasks.detail.descMore')) : null,
              /* 组一：基础属性 —— label 在上、value 在下，横向排列（第 9 条）。 */
              h('div', { className: 'pl-gsec' }, tr('tasks.detail.groupBasic')),
              h('div', { className: 'pl-attrs' },
                /* 2026-12-08 Geeson：空值统一显示 "-"（用专用 key，避免把优先级下拉里的「不设置」也改掉）。 */
                attr(tr('tasks.detail.moduleLabel'), task.module ? h('span', { className: 'pl-module' }, task.module) : h('span', { className: 'pl-muted' }, tr('tasks.emptyValue'))),
                attr(tr('tasks.priorityField'), pri ? h('span', { className: 'pl-pri p' + task.priority }, pri) : h('span', { className: 'pl-muted' }, tr('tasks.emptyValue'))),
                attr(tr('tasks.detail.cycleLabel'), task.cycle ? h('span', { className: 'pl-cycle' }, task.cycle) : h('span', { className: 'pl-muted' }, tr('tasks.emptyValue'))),
                attr(tr('tasks.detail.createdAtLabel'), task.createdAt ? friendlyTimeCell(task.createdAt) : h('span', { className: 'pl-muted' }, tr('tasks.emptyValue'))),
                attr(tr('tasks.colUpdated'), friendlyTimeCell(task.updatedAt)),
                attr(tr('tasks.colProgress'), h('span', { className: 'pl-a-link', title: tr('tasks.detail.tabFlow'), onClick: () => selectTab('d') }, h(TaskProgress, { task })))),
              /* 组二：任务笔记（U2 取代扩展字段）——KV 列表 + 新增/编辑/删除 + 空态引导。 */
              h('div', { className: 'pl-gsec' }, tr('tasks.detail.groupNote')),
              Object.keys(note).length
                ? h('div', { className: 'pl-note' },
                    Object.entries(note).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) =>
                      h('div', { className: 'pl-note-item', key: k },
                        h('div', { className: 'pl-note-head' },
                          h('span', { className: 'pl-note-key', title: k }, k),
                          h('span', { className: 'pl-note-acts' },
                            h('button', { className: 'pl-note-act', onClick: () => setNoteEdit({ key: k, value: String(v), isNew: false, error: null }) }, tr('common.edit')),
                            h('button', { className: 'pl-note-act', title: tr('common.delete'), onClick: () => deleteNoteKey(k) }, tr('common.delete')))),
                        h('div', { className: 'pl-md pl-note-val', dangerouslySetInnerHTML: { __html: renderMarkdown(v) } }))))
                : h('div', { className: 'pl-muted', style: { fontSize: 'var(--pl-font-sm)' } }, tr('tasks.note.empty')),
              h('div', { style: { display: 'flex', gap: 8, marginTop: 8 } },
                h('button', { className: 'pl-mini', onClick: () => setNoteEdit({ key: '', value: '', isNew: true, error: null }) }, tr('tasks.note.add')),
                noteEdit ? h('span', { className: 'pl-muted', style: { fontSize: 'var(--pl-font-xs)', alignSelf: 'center' } }, tr('tasks.note.hint')) : null),
              noteEdit
                ? h('div', { className: 'pl-note-edit', style: { marginTop: 8 } },
                    h('input', {
                      value: noteEdit.key, placeholder: tr('tasks.note.keyPlaceholder'), disabled: !noteEdit.isNew,
                      onChange: e => setNoteEdit({ ...noteEdit, key: e.target.value }),
                    }),
                    h('textarea', {
                      rows: 3, value: noteEdit.value, placeholder: tr('tasks.note.valuePlaceholder'),
                      onChange: e => setNoteEdit({ ...noteEdit, value: e.target.value }),
                    }),
                    noteEdit.error ? h('div', { className: 'pl-ws-banner', role: 'alert' }, noteEdit.error) : null,
                    h('div', { style: { display: 'flex', gap: 8 } },
                      h('button', { className: 'pl-button primary', onClick: saveNote }, tr('common.save')),
                      h('button', { className: 'pl-button', onClick: () => setNoteEdit(null) }, tr('common.cancel'))))
                : null,
              /* 组三：动态（U8：与上方段之间额外加大间距；不折叠，20 条一页）。 */
              h('div', { className: 'pl-gsec dyn' }, tr('tasks.detail.dynamicLabel')),
              h('div', { className: 'pl-dyn' },
                dynItems.length
                  ? dynItems.map((row, i) => h('div', { className: 'pl-dyn-row', key: row.id || i, title: row.text },
                      h('span', { className: 'pl-tl-dot', 'aria-hidden': true }),
                      row.code
                        ? h('code', { className: 'pl-dyn-code' }, row.code)
                        : h('span', { className: 'pl-dyn-ev' }, row.text),
                      friendlyTimeCell(row.at)))
                  : h('div', { className: 'pl-dyn-row' },
                      h(StatusIcon, { status: focusNode ? focusNode.status : 'todo', size: 13 }),
                      h('span', { className: 'pl-dyn-ev' }, summaryText),
                      h('span', { className: 'pl-derived' }, tr('tasks.detail.eventDerived')))),
              dynamics.length > dynLimit
                ? h('button', { className: 'pl-desc-toggle', onClick: () => setDynLimit(v => v + DYN_PAGE) }, tr('tasks.detail.dynMore'))
                : null),
            /* C：工作空间（本轮只搬不改） */
            h('div', { className: 'pl-pane pl-pane-fill', role: 'tabpanel', id: 'pl-pane-c', 'aria-labelledby': 'pl-tab-c', hidden: tab !== 'c' },
              h(WorkspaceFiles, { task, setToast, sessionId, ctx, workspacePath })),
            /* D：节点流程（本轮只搬不改） */
            h('div', { className: 'pl-pane pl-pane-fill', role: 'tabpanel', id: 'pl-pane-d', 'aria-labelledby': 'pl-tab-d', hidden: tab !== 'd' },
              nodes.length
                ? h('div', { className: 'pl-drawer-flow' },
                    h(FitToBox, { mode: 'width' }, h(Canvas, { nodes, edges: task.edges || [], agents: agentsById, instance: true, layoutOverride: flowLayout })),
                    h('div', { className: 'pl-canvas-foot' }, h(CanvasLegend, null), h('span', null, tr('canvas.instanceHint'))))
                : h('div', { className: 'pl-muted', style: { fontSize: 'var(--pl-font-sm)' } }, tr('tasks.detail.noNodes')))),
          ));
    }

    /* ---------- workflow workspace (workflow-spec-v1: library → preview → full-screen editor) ---------- */
    function wfGuardText(raw) {
      if (!raw) return '';
      try {
        const v = JSON.parse(raw);
        if (v && typeof v === 'object') return String(v.condition || v.reason || v.when || v.text || '');
      } catch {}
      return String(raw);
    }
    const wfGuardJson = text => String(text || '').trim() ? JSON.stringify({ condition: String(text).trim() }) : '';
    /* Horizontal axis for a newly added normal card: centered in the same
       single-column layout the canvas uses. */
    const wfAxisX = (nodes, edges) => Math.round((wfLayout(nodes, edges).width - wfSizeOf('normal').w) / 2);
    /* spec §8.5：有手动坐标的节点一律按坐标渲染；重叠归整只在打开草稿时做一次
       （wfNormalizeCoords，见编辑器 draft 初始化），不再有「重叠即全图回退」。 */
    function wfPlace(nodes, edges) {
      const { pos } = wfLayout(nodes, edges);
      return nodes.map(n => {
        if (wfHasPos(n)) return { ...n, x: Number(n.x), y: Number(n.y) };
        const p = pos.get(n.key) || { x: 40, y: 40 };
        return { ...n, x: p.x, y: p.y };
      });
    }
    function wfEdgePath(a, b, kind, bulge) {
      const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
      if (kind === 'rework') {
        const x1 = a.x + sa.w, y1 = a.y + sa.h / 2;
        const x2 = b.x + sb.w, y2 = b.y + sb.h / 2;
        /* 2026-12-11 Geeson：多条打回边原来都凸 44px 叠成一条竖带；改为按跨度分档，各走各道。 */
        const mid = Math.max(x1, x2) + (bulge || 44);
        return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, lx: mid - 8, ly: (y1 + y2) / 2 - 6 };
      }
      const x1 = a.x + sa.w / 2, y1 = a.y + sa.h;
      const x2 = b.x + sb.w / 2, y2 = b.y;
      const my = (y1 + y2) / 2;
      return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, lx: (x1 + x2) / 2, ly: my };
    }
    /* Live publish checklist (spec §7 items 1–10). The preview summary and the
       editor checklist share it, and the Host repeats the same rules. */
    function wfValidate(draft, agents) {
      const nodes = (draft && draft.nodes) || [];
      const edges = (draft && draft.edges) || [];
      const checks = [];
      const push = (key, label, ok, reason) => checks.push({ key, label, ok: !!ok, reason: reason || label });
      const byKey: any = new Map(nodes.map(n => [n.key, n]));
      const flow = edges.filter(e => (e.kind || 'flow') === 'flow');
      const out: any = new Map(nodes.map(n => [n.key, []]));
      const inc: any = new Map(nodes.map(n => [n.key, []]));
      for (const e of flow) { if (!out.has(e.fromKey) || !inc.has(e.toKey)) continue; out.get(e.fromKey).push(e.toKey); inc.get(e.toKey).push(e.fromKey); }
      const reach = (map, root) => { const seen = new Set([root]); const q = [root]; while (q.length) for (const k of map.get(q.shift()) || []) if (!seen.has(k)) { seen.add(k); q.push(k); } return seen; };
      const starts = nodes.filter(n => n.nodeRole === 'start');
      const ends = nodes.filter(n => n.nodeRole === 'end');
      const start = starts[0], end = ends[0];
      push('endpoints', tr('validation.startEnd.rule'), starts.length === 1 && ends.length === 1, tr('validation.startEnd.fail'));
      push('terminals', tr('validation.seEdges.rule'), !(start && edges.some(e => e.toKey === start.key)) && !(end && edges.some(e => e.fromKey === end.key)), tr('validation.seEdges.fail'));
      /* 可达性与引擎同一规则（2026-12-11 Geeson）：打回边也算路。只靠打回边进入的环节
         （发布的「失败裁决」「快速修复」）不该判孤岛。单独建表，out/inc 仍只含流程边供环检测用。 */
      const rOut: any = new Map(nodes.map(n => [n.key, [...(out.get(n.key) || [])]]));
      const rInc: any = new Map(nodes.map(n => [n.key, [...(inc.get(n.key) || [])]]));
      for (const e of edges) { if ((e.kind || 'flow') !== 'rework' || !rOut.has(e.fromKey) || !rInc.has(e.toKey)) continue; rOut.get(e.fromKey).push(e.toKey); rInc.get(e.toKey).push(e.fromKey); }
      const unreachable = start ? nodes.filter(n => !reach(rOut, start.key).has(n.key)) : [];
      const stuck = end ? nodes.filter(n => !reach(rInc, end.key).has(n.key)) : [];
      push('connected', tr('validation.reach.rule'), start && end && !unreachable.length && !stuck.length, unreachable.length ? tr('validation.reach.failUnreachable', { node: unreachable[0].name || unreachable[0].key }) : (stuck.length ? tr('validation.reach.failNoExit', { node: stuck[0].name || stuck[0].key }) : tr('validation.reach.failMissing')));
      const indeg: any = new Map(nodes.map(n => [n.key, 0]));
      for (const n of nodes) for (const to of out.get(n.key) || []) indeg.set(to, (indeg.get(to) || 0) + 1);
      const queue = nodes.filter(n => indeg.get(n.key) === 0).map(n => n.key);
      let seenCount = 0;
      while (queue.length) { const k = queue.shift(); seenCount++; for (const to of out.get(k) || []) { indeg.set(to, indeg.get(to) - 1); if (indeg.get(to) === 0) queue.push(to); } }
      push('acyclic', tr('validation.acyclic.rule'), !nodes.length || seenCount === nodes.length, tr('validation.acyclic.fail'));
      const kindBad = nodes.filter(n => n.nodeRole === 'normal' && n.kind !== 'agent' && n.kind !== 'human' && n.kind !== 'collab');
      push('kinds', tr('validation.nodeKind.rule'), !kindBad.length, tr('validation.nodeKind.fail', { node: kindBad[0]?.name || kindBad[0]?.key }));
      const agentNodes = nodes.filter(n => n.nodeRole === 'normal' && (n.kind === 'agent' || n.kind === 'collab'));
      const assignBad = agentNodes.filter(n => !(n.assigneeKind === 'l1_owner' || n.agentId) || !String(n.prompt || '').trim());
      push('agentNodes', tr('validation.assign.rule'), !assignBad.length, tr('validation.assign.fail', { node: assignBad[0]?.name || assignBad[0]?.key }));
      /* collab（人机协作）必须指派一个机器 Agent（spec §8.3.4）。 */
      const collabBad = nodes.filter(n => n.nodeRole === 'normal' && n.kind === 'collab').filter(n => {
        if (!n.agentId || n.assigneeKind !== 'agent') return true;
        const a = (agents || []).find(x => x.id === n.agentId);
        return a ? a.kind === 'human' : false;
      });
      push('collabNodes', tr('validation.collab.rule'), !collabBad.length, tr('validation.collab.fail', { node: collabBad[0]?.name || collabBad[0]?.key }));
      const humanNodes = nodes.filter(n => n.nodeRole === 'normal' && n.kind === 'human');
      const humanBad = humanNodes.filter(n => { if (!n.agentId) return true; const a = (agents || []).find(x => x.id === n.agentId); return a ? a.kind !== 'human' : false; });
      push('humanNodes', tr('validation.humanAssign.rule'), !humanBad.length, tr('validation.humanAssign.fail', { node: humanBad[0]?.name || humanBad[0]?.key }));
      const l1 = (agents || []).find(a => a.id === draft?.defaultL1AgentId);
      const l1Ok = l1 ? l1.kind !== 'human' : !!(draft && draft.defaultL1AgentId && draft.defaultL1Name);
      push('defaultL1', tr('validation.defaultL1.rule'), l1Ok, tr('validation.defaultL1.fail'));
      const reworkBad = edges.filter(e => (e.kind || 'flow') === 'rework').filter(e => {
        const t = byKey.get(e.toKey);
        return !t || t.nodeRole !== 'normal' || e.toKey === e.fromKey || !String(wfGuardText(e.guardJson)).trim() || !(Number(e.maxIterations) >= 1);
      });
      push('rework', tr('validation.rework.rule'), !reworkBad.length, tr('validation.rework.fail'));
      const sigs = new Set();
      const edgeBad = edges.filter(e => {
        const s = `${e.fromKey}>${e.toKey}>${e.kind || 'flow'}`;
        const dup = sigs.has(s); sigs.add(s);
        return dup || e.fromKey === e.toKey || !byKey.has(e.fromKey) || !byKey.has(e.toKey);
      });
      push('edges', tr('validation.nodup.rule'), !edgeBad.length, tr('validation.nodup.fail'));
      return { checks, errors: checks.filter(c => !c.ok).map(c => c.reason) };
    }
    function wfMetaLine(graph, scope) {
      /* S1 卡面瘦身（2026-12-08 Geeson）：卡面只留四要素——名称、描述、N 个任务、最后更新时间；
         Own/Global、Draft/Published、节点/返工统计一律移入预览/详情，卡面不再渲染。
         单复数走 shared/ui-format#pluralText（W4，禁再写第二份复数逻辑）。 */
      const n = scope === 'global' || graph.taskCount == null ? null : Number(graph.taskCount);
      return [
        n != null && Number.isFinite(n) ? pluralText(n, tr('plural.taskOne'), tr('plural.task')) : null,
        tr('common.updatedAge', { age: relativeTime(graph.updatedAt) || '—' }),
      ].filter(Boolean).join(' · ');
    }
    function wfStatusBadge(graph) {
      return h('span', { className: 'pl-badge' + (graph.versionStatus === 'published' ? ' L1' : '') }, graph.versionStatus === 'published' ? tr('workflows.badgePublished', { n: graph.version }) : tr('workflows.badgeDraft'));
    }
    function WorkflowCanvas({ nodes, edges, agents, defaultL1, selected, onSelect, editable, onMoveStart, onMove, onConnect, onAvatarPick }) {
      const agentMap = useMemo(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
      /* l1_owner 节点要显示真实的人：解析图的默认 L1（shared: 前缀在 helper 里剥掉）。 */
      const l1 = useMemo(() => l1OwnerOf(defaultL1, agents || []), [defaultL1, agents]);
      const display = useMemo(() => wfPlace(nodes || [], edges || []), [nodes, edges]);
      const size = useMemo(() => {
        let w = 340, h = 240;
        for (const n of display) { const s = wfSizeOf(n.nodeRole); w = Math.max(w, n.x + s.w + 34); h = Math.max(h, n.y + s.h + 30); }
        return { w, h };
      }, [display]);
      const pos = useMemo(() => new Map(display.map(n => [n.key, n])), [display]);
      /* 内容盒：负坐标也要看得见——画布向外扩出 minX/minY 的留白，
         节点仍按原始坐标定位在「坐标系帧」(.pl-wfc-frame) 里，换算原点不变。 */
      const span = useMemo(() => {
        let minX = 0, minY = 0;
        for (const n of display) { minX = Math.min(minX, n.x); minY = Math.min(minY, n.y); }
        return { minX, minY, w: size.w - minX, h: size.h - minY };
      }, [display, size]);
      const wrapRef = useRef(null);
      const innerRef = useRef(null);
      /* 画布坐标原点：.pl-wfc 自身就是节点定位的坐标系（transformOrigin: top left）。 */
      const canvasRef = useRef(null);
      const [scale, setScale] = useState(1);
      const [link, setLink] = useState(null);
      const movedRef = useRef(false);
      const selectedNode = selected && selected.kind === 'node' ? selected.key : null;
      const selectedEdge = selected && selected.kind === 'edge' ? selected.index : null;
      const fit = () => {
        const el: any = wrapRef.current;
        if (!el) return;
        const s = Math.min(1, (el.clientHeight - 20) / size.h, (el.clientWidth - 28) / size.w);
        setScale(Number.isFinite(s) && s > 0 ? Math.max(0.35, s) : 1);
      };
      /* 唯一的 client → 画布坐标换算入口（拖动、预览线、命中判定三处共用）：
           canvas = (client - canvasRect.left) / scale
         等价于 spec 要求的 (client - wrapRect.left - borderLeft - paddingLeft - innerOffset + scrollLeft) / scale：
         canvasRect 已随滚动移动、且已扣掉容器 padding/border 与居中留白，所以不需要再单独加 scrollLeft。
         负坐标合法（画布内部坐标可为负，容器负责裁切/滚动）——这是左侧空气墙的修复点。 */
      const canvasRectOf = () => {
        const el: any = canvasRef.current;
        return (el && typeof el.getBoundingClientRect === 'function') ? el.getBoundingClientRect() : null;
      };
      /* rect 传入时冻结原点：拖动会让画布变宽，.pl-wfc-inner 的居中留白随之变化；
         不冻结就会「坐标变大→画布变宽→原点左移→坐标再变大」自前馈。 */
      const clientToCanvas = (clientX, clientY, rect?) => {
        const r = rect || canvasRectOf();
        if (!r) return { x: 0, y: 0 };
        const k = scale > 0 ? scale : 1;
        return { x: (clientX - r.left) / k, y: (clientY - r.top) / k };
      };
      /* 视觉命中：按渲染用的同一份 display 坐标做矩形判定，保证松手命中＝所见。 */
      const nodeAt = (p, skipKey) => {
        for (let i = display.length - 1; i >= 0; i--) {
          const n = display[i];
          if (n.key === skipKey) continue;
          const s = wfSizeOf(n.nodeRole);
          if (p.x >= n.x && p.x <= n.x + s.w && p.y >= n.y && p.y <= n.y + s.h) return n;
        }
        return null;
      };
      /* 拖拽自动滚动（spec §8.2.5-1）：拖动节点或拉连线时，指针进入画布容器
         (.pl-wfc-wrap) 边缘 24px 内按距离滚动（水平/垂直）；用 requestAnimationFrame
         循环，松手或卸载即停；拖拽之外不注册任何监听、不启动循环。 */
      const EDGE = 24;
      const pointerRef = useRef(null);
      const rafRef = useRef(0);
      /* 当前拖拽的「按指针重算」回调：自动滚动每滚一帧就重算一次，
         否则指针不动时画布在滚、节点却不跟着走。 */
      const dragMoveRef = useRef(null);
      const tickScroll = () => {
        rafRef.current = 0;
        const wrap: any = wrapRef.current;
        const p = pointerRef.current;
        if (!wrap || !p) return;
        const r = wrap.getBoundingClientRect();
        const speed = d => Math.min(16, Math.max(2, Math.ceil((EDGE - d) / 2)));
        const dx = p.x < r.left + EDGE ? -speed(p.x - r.left) : (p.x > r.right - EDGE ? speed(r.right - p.x) : 0);
        const dy = p.y < r.top + EDGE ? -speed(p.y - r.top) : (p.y > r.bottom - EDGE ? speed(r.bottom - p.y) : 0);
        if (!dx && !dy) return; /* 指针回到安全区：循环自然停，下一次 move 再启动 */
        const beforeL = wrap.scrollLeft, beforeT = wrap.scrollTop;
        wrap.scrollLeft += dx; wrap.scrollTop += dy;
        const applyFunc = dragMoveRef.current;
        if (applyFunc) applyFunc();
        /* 已到滚动边界：再滚也不会动，停掉循环（避免松手事件在窗口外丢失时空转）。 */
        if (wrap.scrollLeft === beforeL && wrap.scrollTop === beforeT) return;
        rafRef.current = requestAnimationFrame(tickScroll);
      };
      const startAutoScroll = (clientX, clientY) => {
        pointerRef.current = { x: clientX, y: clientY };
        if (!rafRef.current) rafRef.current = requestAnimationFrame(tickScroll);
      };
      const stopAutoScroll = () => {
        pointerRef.current = null;
        dragMoveRef.current = null;
        if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
      };
      useEffect(() => () => stopAutoScroll(), []);
      /* 拖拽原点冻结（见 clientToCanvas 注释）后，自动滚动会让画布 rect 偏移；
         用 scrollLeft/scrollTop 的增量补回，节点与预览线才继续跟着指针。 */
      const scrollAt = () => {
        const el: any = wrapRef.current;
        return { l: el ? el.scrollLeft : 0, t: el ? el.scrollTop : 0 };
      };
      const pointerCanvas = (pt, origin, startScroll) => {
        if (!origin) return { x: 0, y: 0 };
        const k = scale > 0 ? scale : 1;
        const sl = scrollAt();
        /* pt 两种形态：pointerRef 存 {x,y}（startAutoScroll），锚点路径传原生
           MouseEvent（有 clientX/clientY）。此前固定读 clientX 而拖拽路径喂的是
           {x,y} → undefined 参与运算 → NaN 写进节点坐标（NaNpx 无效被浏览器丢弃，
           节点永远拖不动）。此处统一取值。 */
        const cx = pt == null ? 0 : (typeof pt.clientX === 'number' ? pt.clientX : pt.x);
        const cy = pt == null ? 0 : (typeof pt.clientY === 'number' ? pt.clientY : pt.y);
        return {
          x: (cx - origin.left + (sl.l - startScroll.l)) / k,
          y: (cy - origin.top + (sl.t - startScroll.t)) / k,
        };
      };
      const down = (e, n) => {
        if (!editable) return;
        e.stopPropagation(); e.preventDefault();
        onMoveStart && onMoveStart(n.key);
        movedRef.current = false;
        const origin = canvasRectOf();
        const startScroll = scrollAt();
        const start = clientToCanvas(e.clientX, e.clientY, origin);
        /* 抓取偏移：指针相对节点左上角的位移，拖动时保持不变（节点跟随指针）。 */
        const ox = start.x - Number(n.x), oy = start.y - Number(n.y);
        /* 只按当前指针重算一次（mousemove 与自动滚动共用）。 */
        const applyPointer = () => {
          const pt = pointerRef.current;
          if (!pt) return;
          const p = pointerCanvas(pt, origin, startScroll);
          /* fail-safe：非有限坐标一律丢弃，NaN 永不进 draft（历史教训见 pointerCanvas 注释）。 */
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
          if (Math.abs(p.x - start.x) + Math.abs(p.y - start.y) > 2) movedRef.current = true;
          /* 不再钳 x>=0：向左可一直拖，负坐标由容器滚动/裁切承载。 */
          onMove && onMove(n.key, { x: Math.round(p.x - ox), y: Math.round(p.y - oy) });
        };
        dragMoveRef.current = applyPointer;
        startAutoScroll(e.clientX, e.clientY);
        const move = ev => {
          startAutoScroll(ev.clientX, ev.clientY);
          applyPointer();
        };
        /* 松手或窗口失焦都收尾（鼠标在窗口外松开时收不到 mouseup）。 */
        const finish = () => {
          stopAutoScroll();
          window.removeEventListener('mousemove', move);
          window.removeEventListener('mouseup', finish);
          window.removeEventListener('blur', finish);
        };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', finish);
        window.addEventListener('blur', finish);
      };
      const anchorDown = (e, n) => {
        if (!editable) return;
        e.stopPropagation(); e.preventDefault();
        const fromKey = n.key;
        const origin = canvasRectOf();
        const startScroll = scrollAt();
        const start = clientToCanvas(e.clientX, e.clientY, origin);
        setLink({ fromKey, x: start.x, y: start.y });
        const applyPointer = () => {
          const pt = pointerRef.current;
          if (!pt) return;
          const p = pointerCanvas(pt, origin, startScroll);
          setLink(l => (l ? { ...l, x: p.x, y: p.y } : l));
        };
        dragMoveRef.current = applyPointer;
        startAutoScroll(e.clientX, e.clientY);
        const move = ev => {
          startAutoScroll(ev.clientX, ev.clientY);
          applyPointer();
        };
        const detach = () => {
          stopAutoScroll();
          window.removeEventListener('mousemove', move);
          window.removeEventListener('mouseup', up);
          window.removeEventListener('blur', detach);
        };
        const up = ev => {
          detach();
          setLink(null);
          /* 命中判定走同一套换算：松手位置 → 画布坐标 → 与渲染坐标比对。 */
          const target = nodeAt(pointerCanvas(ev, origin, startScroll), fromKey);
          if (target) onConnect && onConnect(fromKey, target.key);
        };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        /* 鼠标在窗口外松开时收不到 mouseup：失焦即收尾（不连线、不残留预览线）。 */
        window.addEventListener('blur', detach);
      };
      const wires = []; const labels = [];
      const rowOf = useMemo(() => wfRows(display, edges || []), [display, edges]);
      (edges || []).forEach((e, i) => {
        const a = pos.get(e.fromKey), b = pos.get(e.toKey);
        if (!a || !b) return;
        const kind = e.kind || 'flow';
        const g = wfEdgePath(a, b, kind, kind === 'rework' ? wfReworkBulge(rowOf, edges, e.fromKey, e.toKey) : 0);
        wires.push(h('path', { key: 'w' + i, className: 'wire' + (kind === 'rework' ? ' rework' : '') + (selectedEdge === i ? ' sel' : ''), d: g.d, markerEnd: kind === 'rework' ? 'url(#pl-wf-arrow-rework)' : 'url(#pl-wf-arrow)' }));
        wires.push(h('path', { key: 'h' + i, className: 'hit', d: g.d, onClick: ev => { ev.stopPropagation(); onSelect && onSelect({ kind: 'edge', index: i }); } }));
        const label = e.label || (kind === 'rework' && e.maxIterations ? tr('canvas.reworkTag', { n: e.maxIterations }) : '');
        if (label) labels.push(h('text', { key: 'l' + i, className: 'elabel' + (kind === 'rework' ? ' rework' : ''), x: g.lx, y: g.ly, textAnchor: 'middle' }, label));
      });
      const cards = display.map(n => {
        const marker = n.nodeRole === 'start' || n.nodeRole === 'end';
        const sel = selectedNode === n.key;
        if (marker) {
          return h('div', {
            key: n.key, className: 'pl-wfc-node pl-wfc-marker' + (n.nodeRole === 'end' ? ' end' : '') + (sel ? ' sel' : ''),
            style: { left: n.x, top: n.y, width: 46, height: 46 },
            onClick: e => { e.stopPropagation(); if (movedRef.current) { movedRef.current = false; return; } onSelect && onSelect({ kind: 'node', key: n.key }); },
            onMouseDown: e => down(e, n),
            ...(editable ? { role: 'button', tabIndex: 0 } : {}),
          },
          h('span', { className: 'ic' }, n.nodeRole === 'start' ? '▶' : '■'), h('span', { className: 'lb' }, n.name || (n.nodeRole === 'start' ? tr('canvas.startLabel') : tr('canvas.endLabel'))),
          editable && n.nodeRole === 'start' ? h('span', { className: 'pl-wfc-anchor', title: tr('workflows.editor.dragToConnect'), onMouseDown: e => anchorDown(e, n) }) : null);
        }
        const l1Node = n.assigneeKind === 'l1_owner';
        const agent = l1Node ? (l1.agent || null) : agentMap.get(n.agentId);
        const who = l1Node
          ? (agent ? (agent.displayName || agent.name) : (l1.name || tr('workflows.editor.currentL1')))
          : (agent ? (agent.displayName || agent.name) : (n.agentName || tr('common.unassigned')));
        return h('div', {
          key: n.key, className: 'pl-wfc-node' + (sel ? ' sel' : ''),
          style: { left: n.x, top: n.y }, onClick: e => { e.stopPropagation(); if (movedRef.current) { movedRef.current = false; return; } onSelect && onSelect({ kind: 'node', key: n.key }); },
          onMouseDown: e => down(e, n),
          ...(editable ? { role: 'button', tabIndex: 0 } : {}),
        },
          h('div', { className: 'pl-wfc-card' + (n.kind === 'human' ? ' human' : n.kind === 'collab' ? ' collab' : '') },
            h('div', { className: 'wfc-who' },
              agent
                ? h('span', {
                    className: 'pl-wfc-ava', title: editable ? tr('workflows.inspector.assignField') : undefined,
                    /* 双击头像直接打开 Agent 选择弹框（spec §8.2.3）；只有有头像的节点响应。 */
                    onDoubleClick: editable && onAvatarPick ? ev => { ev.stopPropagation(); ev.preventDefault(); onAvatarPick(n.key); } : undefined,
                  }, h(Avatar, { agent, size: 32 }))
                : h('span', { className: 'pl-avatar pl-avatar-fallback', style: { width: 32, height: 32, minWidth: 32, borderRadius: 9 } }, l1Node ? 'L1' : '?'),
              h('span', { className: 'w', title: who }, who)),
            h('div', { className: 'n' }, n.name || tr('workflows.editor.unnamedNode')),
            h('div', { className: 'badges' },
              h(NodeKindIcon, { kind: n.kind, size: 10 }),
              l1Node ? h('span', { className: 'l1' }, tr('canvas.l1Badge')) : null),
            h('div', { className: 'p' + (n.kind !== 'human' && !String(n.prompt || '').trim() ? ' miss' : '') }, String(n.prompt || '').trim() || (n.kind === 'human' ? tr('workflows.editor.humanGate') : tr('canvas.noPrompt')))),
          editable && n.nodeRole !== 'end' ? h('span', { className: 'pl-wfc-anchor', title: tr('workflows.editor.dragToConnect'), onMouseDown: e => anchorDown(e, n) }) : null);
      });
      /* 预览线：起点＝锚点（节点底部中点），终点＝指针的画布坐标（clientToCanvas 同一换算），
         所以箭头永远落在指针上；旧写法借 wfEdgePath 拼了一个「虚拟目标卡」，终点被多推了
         半个卡宽 + 卡高，这就是连线偏移的根因。 */
      const linkPath = link && pos.get(link.fromKey)
        ? (() => {
            const a = pos.get(link.fromKey);
            const s = wfSizeOf(a.nodeRole);
            const x1 = a.x + s.w / 2, y1 = a.y + s.h;
            const x2 = link.x, y2 = link.y;
            const my = (y1 + y2) / 2;
            return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
          })()
        : null;
      return h('div', {
        className: 'pl-wfc-wrap' + (editable ? '' : ' readonly'), ref: wrapRef,
        onClick: () => onSelect && onSelect(null), role: 'application', 'aria-label': editable ? tr('workflows.editor.canvasTitle') : tr('workflows.editor.previewCanvasTitle'),
      },
        h('div', { className: 'pl-wfc-inner', ref: innerRef, style: { width: Math.round(span.w * scale), height: Math.round(span.h * scale) } },
          h('div', { className: 'pl-wfc', style: { width: span.w, height: span.h, transform: `scale(${scale})`, transformOrigin: 'top left' } },
            h('div', { className: 'pl-wfc-frame', ref: canvasRef, style: { position: 'absolute', left: -span.minX, top: -span.minY, width: size.w, height: size.h } },
            h('svg', { viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: 'none', 'aria-hidden': true },
              h('defs', null,
                h('marker', { id: 'pl-wf-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, h('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'var(--dsw-alias-label-secondary)' })),
                h('marker', { id: 'pl-wf-arrow-rework', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, h('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'var(--dsw-alias-state-warn-primary)' }))),
              wires, linkPath ? h('path', { className: 'wire sel', d: linkPath, markerEnd: 'url(#pl-wf-arrow)' }) : null, labels),
            cards))),
        h('div', { className: 'pl-wfc-foot', style: { padding: '6px 2px 0' }, onClick: e => e.stopPropagation() },
          h('button', { className: 'pl-mini', onClick: fit, title: tr('workflows.editor.fitAria') }, tr('workflows.editor.fitWindow')),
          h('span', null, editable ? tr('workflows.editor.editHint') : tr('workflows.editor.previewHint')),
          editable ? h('span', { className: 'pl-wf-foot-hint' }, tr('workflows.editor.autoLayoutHint')) : null));
    }

    /* Agent 选择弹框（workflow-spec v2 §8.1.3 / §8.2.4）：复用 Modal（role=dialog、
       Esc 关闭、点遮罩关闭、焦点陷阱），scope 变体限定在插件页面内（不再 fixed 覆盖
       整个 DSH 界面）。搜索按名称/角色过滤；行＝头像 32 + 名称 + 角色一行 + 来源 tag；
       点一行立即回填并关闭。三种用途：节点「指派」(agent 节点，首行固定「当前任务 L1」)、
       节点「指派真人」(human 节点)、图属性「任务负责人」(只列 Agent)。 */
    function AgentPicker({ title, scope, agents, mode, currentL1, currentKey, onPick, onClose }) {
      const [q, setQ] = useState('');
      const needle = q.trim().toLowerCase();
      /* 全局即模板（阶段 4）：指派候选只列本工作区的 Agent/真人，全局共享条目不出现。 */
      const pool = (agents || []).filter(a => !isShared(a.id) && (mode === 'human' ? a.kind === 'human' : a.kind !== 'human'));
      const list = !needle ? pool : pool.filter(a => [a.displayName, a.name, a.role].join(' ').toLowerCase().includes(needle));
      const nameOf = a => a.displayName || a.name || '?';
      const roleOf = a => String(a.role || '').trim() || tr('workflows.inspector.noRole');
      const row = ({ key, agent, label, desc, tag, on, onPick: pick }: any) => h('button', {
        key, type: 'button', role: 'option', 'aria-selected': !!on,
        className: 'pl-wf-agentsel-row' + (on ? ' on' : ''), onClick: pick,
      },
        agent ? h(Avatar, { agent, size: 32 }) : h('span', { className: 'pl-avatar pl-avatar-fallback' }, 'L1'),
        h('span', { className: 'who' },
          h('span', { className: 'n' }, label),
          desc ? h('span', { className: 'r' }, desc) : null),
        tag ? h('span', { className: 'tag' }, tag) : null);
      const emptyText = needle ? tr('empty.noMatchAgents')
        : (mode === 'human' ? tr('workflows.editor.noHumans') : tr('empty.agentsGlobal'));
      return h(Modal, { onClose, label: title, scope: true },
        h('div', { className: 'pl-wf-agentsel' },
          h('h2', null, title),
          h('input', {
            className: 'pl-wf-agentsel-search', value: q,
            placeholder: tr('workflows.palette.searchPlaceholder'),
            'aria-label': tr('workflows.palette.searchPlaceholder'),
            onChange: e => setQ(e.target.value),
          }),
          h('div', { className: 'pl-wf-agentsel-list', role: 'listbox', 'aria-label': title },
            mode === 'agent' ? row({
              key: '__l1', label: tr('workflows.editor.currentL1'), desc: currentL1 || '',
              on: currentKey === '__l1', onPick: () => onPick({ l1: true }),
            }) : null,
            list.map(a => row({
              key: a.id, agent: a, label: nameOf(a), desc: roleOf(a), tag: srcTagOf(a, scope),
              on: currentKey === a.id, onPick: () => onPick({ agent: a }),
            })),
            list.length ? null : h('div', { className: 'empty' },
              h('strong', null, emptyText),
              mode === 'human' ? null : h('span', null, tr('empty.agentsGlobalHint'))))));
    }

    function WorkflowEditor({ scope, graph, agents, act, setToast, onClose, onPublished, ctx, sessionId, surface }) {
      useLang(); /* 标签页内编辑器自订阅：语言切换就地重渲染 */
      let normalizeDirtyFlag = false;
      const [draft, setDraft] = useState(() => {
        const nodes = (graph.nodes || []).map(n => ({
          key: n.key, name: n.name || '', nodeRole: n.nodeRole || 'normal',
          kind: n.nodeRole === 'normal' ? (['agent', 'human', 'collab'].includes(n.kind) ? n.kind : 'agent') : 'marker',
          prompt: n.prompt || '', outcome: n.outcome || '',
          assigneeKind: n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent'),
          agentId: n.agentId || null, agentName: n.agentName || '', x: Number(n.x) || 0, y: Number(n.y) || 0,
          /* 节点级 Skills / 模型（与 Agent 同形：数组，首个模型为默认）；老数据缺键按 [] 处理。
             归属技能：模板里带全文；工作区副本只有名字（内容在项目目录）。 */
          skills: strListOf(n.skills), models: strListOf(n.models), ownedSkills: parseOwnedSkills(n.ownedSkills),
          /* config_json 原样保留：state 的节点查询已返回 configJson，保存时回传，不得丢。 */
          configJson: n.configJson || '{}',
        }));
        /* spec §8.5：打开草稿时一次性归整——旧坐标重叠则把分层坐标写入草稿并标脏，
           用户保存后落库；此后自由拖动。无坐标节点仅渲染用自动坐标，不写库。 */
        const normalized = wfNormalizeCoords(nodes, graph.edges || []);
        normalizeDirtyFlag = normalized.changed;
        const placed = normalized.nodes;
        return {
          name: graph.name || '', description: graph.description || '', defaultL1AgentId: graph.defaultL1AgentId || '', defaultL1Name: graph.defaultL1Name || '',
          nodes: placed,
          edges: (graph.edges || []).map(e => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || 'flow', label: e.label || '', guardJson: e.guardJson || '', maxIterations: Number(e.maxIterations) || 0 })),
        };
      });
      const draftRef = useRef(draft); draftRef.current = draft;
      const undoRef = useRef([]); const redoRef = useRef([]);
      const [, bump] = useState(0); const syncHist = () => bump(x => x + 1);
      const [sel, setSel] = useState(null);
      const [dirty, setDirty] = useState(false);
      /* spec §8.5：打开草稿时做过重叠归整 → 直接标脏（一次性），保存后落库。 */
      useEffect(() => { if (normalizeDirtyFlag) setDirty(true); }, []);
      const [busy, setBusy] = useState(false);
      const [confirmExit, setConfirmExit] = useState(false);
      /* §8.5：归档入口只在右侧预览操作条（本编辑器与卡片均不显示）。 */
      /* 选择弹框：{ mode: 'agent' | 'human' | 'owner', nodeKey? } */
      const [picker, setPicker] = useState(null);
      const [fullscreen, setFullscreen] = useState(false);
      const [catalog, setCatalog] = useState({ providers: [], skills: [] });
      const [modelInput, setModelInput] = useState('');
      /* 节点级「配置技能」弹框：null＝关闭，字符串＝该节点 key。 */
      const [skillTarget, setSkillTarget] = useState(null);
      const [addTarget, setAddTarget] = useState('');
      const [width, setWidth] = useState(1200);
      const rootRef = useRef(null);
      const versionRef = useRef(graph.versionId);
      const [version, setVersion] = useState(graph.version);
      const [status, setStatus] = useState(graph.versionStatus);
      const [baseVersion, setBaseVersion] = useState(graph.versionStatus === 'published' ? graph.version : null);
      const scopeKey = scope === 'global' ? 'globalDesign' : 'workspace';
      useEffect(() => {
        const el: any = rootRef.current; if (!el) return;
        const apply = () => setWidth(el.clientWidth || 1200);
        apply();
        if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
        const ro = new ResizeObserver(apply); ro.observe(el);
        return () => ro.disconnect();
      }, []);
      const compact = width < 1080;
      /* 全屏按钮两种形态都提供（spec §8.2.1）：不再依赖 surface / 宿主 layout API，
         编辑器可渲染就显示。全屏用编辑器自身的视口覆盖层 .pl-wf-editor.fs
         （position:fixed;inset:0），宿主 openRightbar 仅作 best-effort 副作用。 */
      const layoutApi = (ctx && ctx.layout && typeof ctx.layout.openRightbar === 'function') ? ctx.layout : null;
      const canFullscreen = true;
      const fsRef = useRef(false);
      const enterFullscreen = () => {
        /* 最佳努力：宿主 API 存在就调，不存在或抛错都不影响覆盖层全屏。 */
        if (layoutApi) { try { layoutApi.openRightbar(false, true); } catch {} }
        fsRef.current = true; setFullscreen(true);
      };
      const exitFullscreen = () => {
        if (layoutApi) { try { layoutApi.openRightbar(true, false); } catch {} }
        fsRef.current = false; setFullscreen(false);
      };
      /* 卸载/关闭编辑器/切页必须退出全屏，不能把用户留在全屏态（复用同一个退出入口）。 */
      useEffect(() => () => { if (fsRef.current) exitFullscreen(); }, []);
      useEffect(() => {
        if (!fullscreen) return;
        /* 弹框打开时 Esc 归弹框（关闭选择弹框），不退出全屏。 */
        const onKey = (e: any) => { if (e.key === 'Escape' && !picker) { e.stopPropagation(); exitFullscreen(); } };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
      }, [fullscreen, picker]);
      useEffect(() => { setPicker(null); setModelInput(''); }, [sel]);
      useEffect(() => {
        let alive = true;
        const q = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
        call('/api/piline/catalog' + q)
          .then(r => { if (alive) setCatalog((r && r.data) || { providers: [], skills: [] }); })
          .catch(() => {});
        return () => { alive = false; };
      }, [sessionId]);

      const commit = next => {
        if (!next || next === draftRef.current) return false;
        undoRef.current = [...undoRef.current.slice(-49), draftRef.current];
        redoRef.current = [];
        draftRef.current = next; setDraft(next); setDirty(true); syncHist();
        return true;
      };
      const mutate = fn => commit(fn(draftRef.current));
      const undo = () => {
        if (!undoRef.current.length) return;
        const prev = undoRef.current[undoRef.current.length - 1];
        redoRef.current = [...redoRef.current, draftRef.current];
        undoRef.current = undoRef.current.slice(0, -1);
        draftRef.current = prev; setDraft(prev); setDirty(true); syncHist();
      };
      const redo = () => {
        if (!redoRef.current.length) return;
        const next = redoRef.current[redoRef.current.length - 1];
        undoRef.current = [...undoRef.current, draftRef.current];
        redoRef.current = redoRef.current.slice(0, -1);
        draftRef.current = next; setDraft(next); setDirty(true); syncHist();
      };
      const dragHistRef = useRef(false);
      const beginDrag = () => { dragHistRef.current = false; };
      const moveNode = (key, p) => {
        if (!dragHistRef.current) {
          undoRef.current = [...undoRef.current.slice(-49), draftRef.current];
          redoRef.current = [];
          dragHistRef.current = true;
          syncHist();
        }
        const next = { ...draftRef.current, nodes: draftRef.current.nodes.map(n => n.key === key ? { ...n, x: p.x, y: p.y } : n) };
        draftRef.current = next; setDraft(next); setDirty(true);
      };
      const patchNode = (key, patch) => mutate(d => ({ ...d, nodes: d.nodes.map(n => n.key === key ? { ...n, ...patch } : n) }));
      const patchEdge = (index, patch) => mutate(d => ({ ...d, edges: d.edges.map((e, i) => i === index ? { ...e, ...patch } : e) }));
      const selectedNode = sel && sel.kind === 'node' ? draft.nodes.find(n => n.key === sel.key) : null;
      const selectedEdge = sel && sel.kind === 'edge' ? draft.edges[sel.index] : null;
      const nodeName = key => (draft.nodes.find(n => n.key === key) || {}).name || key;
      const addNode = kind => {
        const key = 'n' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
        /* 新建节点的默认指派兜底同样不抓全局 Agent（全局即模板，阶段 4）。 */
        const pool = (agents || []).filter(a => !isShared(a.id) && (kind === 'human' ? a.kind === 'human' : a.kind !== 'human'));
        const a = pool[0];
        const maxY = draftRef.current.nodes.reduce((m, n) => Math.max(m, Number(n.y) || 0), 0);
        const endNode = draftRef.current.nodes.find(n => n.nodeRole === 'end');
        const insertBeforeEnd = !!endNode && Number(endNode.y) >= maxY - 1;
        const y = insertBeforeEnd ? Number(endNode.y) : maxY + 148;
        const x = wfAxisX(draftRef.current.nodes, draftRef.current.edges);
        const node = { key, name: kind === 'human' ? tr('workflows.editor.humanNodeLabel') : tr('workflows.editor.newNodeLabel'), nodeRole: 'normal', kind, prompt: '', outcome: '', assigneeKind: kind === 'human' ? 'human' : 'agent', agentId: a ? a.id : null, x, y };
        mutate(d => ({
          ...d,
          nodes: [...d.nodes.map(n => insertBeforeEnd && n.key === endNode.key ? { ...n, y: y + 148 } : n), node],
        }));
        setSel({ kind: 'node', key });
        if (!a) setToast({ text: kind === 'human' ? tr('workflows.editor.noHumans') : tr('workflows.editor.noAgents'), kind: 'error' });
      };
      const addEdge = (fromKey, toKey, kind = 'flow') => {
        if (!fromKey || !toKey || fromKey === toKey) { setToast({ text: tr('workflows.editor.edgeNeedTwo'), kind: 'error' }); return; }
        const from = draftRef.current.nodes.find(n => n.key === fromKey);
        const to = draftRef.current.nodes.find(n => n.key === toKey);
        if (!from || !to) return;
        if (from.nodeRole === 'end') { setToast({ text: tr('workflows.editor.endNoOut'), kind: 'error' }); return; }
        if (to.nodeRole === 'start') { setToast({ text: tr('workflows.editor.flowNoEnterStart'), kind: 'error' }); return; }
        if (draftRef.current.edges.some(e => e.fromKey === fromKey && e.toKey === toKey && (e.kind || 'flow') === kind)) { setToast({ text: tr('workflows.editor.edgeExists'), kind: 'error' }); return; }
        mutate(d => ({ ...d, edges: [...d.edges, { fromKey, toKey, kind, label: '', guardJson: '', maxIterations: kind === 'rework' ? 1 : 0 }] }));
        setSel({ kind: 'edge', index: draftRef.current.edges.length - 1 });
      };
      const removeSelection = () => {
        if (!sel) return;
        if (sel.kind === 'node') {
          const n = draftRef.current.nodes.find(x => x.key === sel.key);
          if (!n || n.nodeRole === 'start' || n.nodeRole === 'end') return;
          mutate(d => ({ ...d, nodes: d.nodes.filter(x => x.key !== sel.key), edges: d.edges.filter(e => e.fromKey !== sel.key && e.toKey !== sel.key) }));
        } else {
          mutate(d => ({ ...d, edges: d.edges.filter((e, i) => i !== sel.index) }));
        }
        setSel(null);
      };
      /* §8.7（D1=A）：保存即整图重排——拖动过的位置在保存时被算法覆盖。 */
      const relayoutDraft = d => ({ ...d, nodes: wfRelayoutAll(d.nodes, d.edges) });
      const autoLayout = () => mutate(d => relayoutDraft(d));
      const flatten = d => ({
        name: String(d.name || '').trim() || graph.name,
        description: d.description || '',
        defaultL1AgentId: d.defaultL1AgentId || undefined,
        nodes: d.nodes.map(n => ({
          key: n.key, name: n.name || n.key, nodeRole: n.nodeRole,
          kind: n.nodeRole === 'normal' ? n.kind : 'marker',
          x: Math.round(Number(n.x) || 0), y: Math.round(Number(n.y) || 0),
          prompt: n.prompt || '', outcome: n.outcome || undefined,
          assigneeKind: n.nodeRole === 'normal' ? (n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent')) : undefined,
          agentId: n.nodeRole === 'normal' && n.assigneeKind !== 'l1_owner' ? (n.agentId || undefined) : undefined,
          /* 节点级 Skills/模型走独立字段（不进 configJson）。configJson 原样回传：
             打开再保存后 config_json 必须不变（spec §8.2.5）。 */
          /* 2026-12-08 Geeson：开始/结束节点与业务节点字段完全对齐——同样可配 Skills 与模型。 */
          skills: strListOf(n.skills),
          models: strListOf(n.models),
          /* 模板节点带全文，工作区副本按读到的形态原样回传（新加的只记名字）。 */
          ownedSkills: (n.ownedSkills || []).map(skill => (
            skill.files && Object.keys(skill.files).length ? { name: skill.name, files: skill.files } : { name: skill.name }
          )),
          configJson: n.configJson || '{}',
        })),
        edges: d.edges.map(e => ({
          fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || 'flow', label: e.label || '',
          guardJson: (e.kind || 'flow') === 'rework' ? (e.guardJson || undefined) : undefined,
          maxIterations: (e.kind || 'flow') === 'rework' ? Math.max(1, Number(e.maxIterations) || 1) : undefined,
        })),
      });
      const persist = async () => {
        /* §8.7：保存即整图重排——重排结果写进保存 payload，画布立即呈现新坐标。 */
        const relayouted = relayoutDraft(draftRef.current);
        draftRef.current = relayouted;
        setDraft(relayouted);
        const r = await act('graph.save', { versionId: versionRef.current, ...flatten(draftRef.current) }, false);
        if (!r.ok && /immutable|Published/i.test(r.error || '')) {
          setToast({ text: tr('toast.newDraftOpened') });
          const nd = await act('graph.newDraft', { graphId: graph.id }, false);
          if (!nd.ok) return nd;
          const fresh = (latestStateOf(scopeKey)?.graphs || []).find(x => x.id === graph.id);
          if (!fresh || !fresh.versionId) return { ok: false, error: tr('workflows.editor.newDraftMissing') };
          versionRef.current = fresh.versionId;
          setVersion(fresh.version); setStatus('draft'); setBaseVersion(fresh.version - 1);
          return act('graph.save', { versionId: versionRef.current, ...flatten(draftRef.current) }, false);
        }
        return r;
      };
      const saveDraft = async () => {
        setBusy(true);
        const r = await persist();
        setBusy(false);
        if (r.ok) { setDirty(false); setToast({ text: tr('toast.draftSaved') }); }
        return r;
      };
      const publish = async () => {
        const { errors } = wfValidate(draftRef.current, agents || []);
        if (errors.length) { setToast({ text: tr('workflows.editor.publishBlockedToast', { first: errors[0] }), kind: 'error' }); return; }
        setBusy(true);
        const s = await persist();
        if (!s.ok) { setBusy(false); return; }
        const pr = await act('graph.publish', { versionId: versionRef.current }, false);
        setBusy(false);
        if (!pr.ok) return;
        setDirty(false);
        onPublished && onPublished(graph.id);
      };
      const requestClose = () => { if (!dirty) { onClose(); return; } setConfirmExit(true); };
      const saveAndExit = async () => { const r = await saveDraft(); if (r.ok) onClose(); };
      /* 画布快捷键只在「焦点在编辑器内且不在可输入元素」时生效：
         焦点移回 DSH 输入框继续打字时，Backspace/Delete 不得删节点；
         Esc 也不抢系统与输入框的按键（输入框内的 Esc 留给输入框）。 */
      const typingEl = el => {
        if (!el) return false;
        const tag = String(el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
        if (el.isContentEditable === true) return true;
        try { return !!(el.closest && el.closest('[contenteditable="true"],[contenteditable=""],[role="textbox"]')); } catch { return false; }
      };
      const focusInEditor = () => {
        const root: any = rootRef.current;
        const active: any = document.activeElement;
        if (!root || !active) return false;
        return root === active || root.contains(active);
      };
      useEffect(() => {
        const onKey = e => {
          /* 选择弹框打开时不抢键：Esc 归弹框（useDialogFocus 自己关），Delete 不删节点。 */
          if (picker) return;
          const typing = typingEl(document.activeElement) || typingEl(e.target);
          if (e.key === 'Escape') {
            if (typing) return;
            if (!confirmExit && !focusInEditor()) return;
            e.preventDefault();
            if (confirmExit) setConfirmExit(false); else requestClose();
            return;
          }
          if (e.key !== 'Delete' && e.key !== 'Backspace') return;
          if (typing || !focusInEditor() || !sel) return;
          e.preventDefault();
          removeSelection();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [dirty, sel, confirmExit, draft, picker]);
      const checks = wfValidate(draft, agents || []).checks;
      const agentNameOf = a => a ? (a.displayName || a.name) : '';
      const currentAgentOf = n => (agents || []).find(a => a.id === n.agentId) || null;
      /* 图默认 L1（l1_owner 节点的真实身份）：画布、Inspector 与预览共用同一解析。 */
      const l1Owner = l1OwnerOf(draft, agents || []);
      /* Inspector 的 Agent 选择（spec §8.1.3）：控件只显示选中值与描述，
         点击开宿主居中弹框；不再原位展开选择列表。 */
      const roleOfAgent = a => String((a && a.role) || '').trim() || tr('workflows.inspector.noRole');
      const pickerTitleOf = mode => mode === 'owner'
        ? tr('workflows.inspector.ownerLabel')
        : (mode === 'human' ? tr('workflows.inspector.assignHumanLabel') : tr('workflows.inspector.assignField'));
      /* 控件：头像 18 + 名称 + 描述（一行省略）；未选中只显示占位。 */
      const agentCtl = ({ label, agent, fallback, name, desc, placeholder, onOpen }: any) => h('div', { className: 'field' },
        h('label', null, label),
        h('button', {
          type: 'button', className: 'pl-wf-agentctl', 'aria-haspopup': 'dialog', 'aria-label': label,
          title: name || placeholder || '', onClick: onOpen,
        },
          agent ? h(Avatar, { agent, size: 18 }) : (name ? h('span', { className: 'pl-avatar pl-avatar-fallback' }, fallback || '·') : null),
          name ? h('span', { className: 'n' }, name) : h('span', { className: 'ph' }, placeholder || ''),
          name && desc ? h('span', { className: 'd' }, desc) : null,
          h('span', { className: 'caret', 'aria-hidden': true }, '▾')));
      /* 图属性：任务负责人（原「默认 L1」）——只列 Agent，不列真人。 */
      const ownerAgent = (agents || []).find(a => a.id === draft.defaultL1AgentId) || null;
      const ownerField = agentCtl({
        label: tr('workflows.inspector.ownerLabel'),
        agent: ownerAgent,
        name: ownerAgent ? agentNameOf(ownerAgent) : (draft.defaultL1AgentId ? (draft.defaultL1Name || tr('workflows.inspector.assignedShared')) : ''),
        desc: ownerAgent ? roleOfAgent(ownerAgent) : '',
        placeholder: tr('workflows.inspector.pickAgent'),
        onOpen: () => setPicker({ mode: 'owner' }),
      });
      /* 节点指派：agent 节点只列 Agent（首行固定「当前任务 L1」）。 */
      const assignField = n => {
        const isL1 = n.assigneeKind === 'l1_owner' || !n.agentId;
        const a = currentAgentOf(n);
        const label = tr('workflows.inspector.assignField');
        /* l1_owner 显示图默认 L1 的真实头像与名字，并把「L1 总负责人」作为徽标文字；
           解析不到该 Agent 时退回「当前任务 L1」，不留空白。 */
        const l1Agent = isL1 ? l1Owner.agent : null;
        return agentCtl({
          label, agent: isL1 ? l1Agent : a, fallback: 'L1',
          name: isL1 ? (l1Owner.name || tr('workflows.editor.currentL1')) : (a ? agentNameOf(a) : (n.agentName || tr('workflows.inspector.assignedShared'))),
          desc: isL1 ? tr('canvas.l1Badge') : (a ? roleOfAgent(a) : ''),
          placeholder: label,
          onOpen: () => setPicker({ mode: 'agent', nodeKey: n.key }),
        });
      };
      /* 节点指派真人：human 节点只列真人。 */
      const humanField = n => {
        const a = currentAgentOf(n);
        return agentCtl({
          label: tr('workflows.inspector.assignHumanLabel'), agent: a, fallback: '·',
          name: a ? agentNameOf(a) : (n.agentName || ''),
          desc: a ? roleOfAgent(a) : '',
          placeholder: tr('workflows.inspector.humanPlaceholder'),
          onOpen: () => setPicker({ mode: 'human', nodeKey: n.key }),
        });
      };
      /* 节点级 Skills / 模型：与 Agent 编辑页同形——引用 chip（× 移除）+「配置技能」弹框。 */
      const nodeModelOptions = catalogModelOptions(catalog);
      const nodeAssets = n => {
        const models = strListOf(n.models);
        const skills = strListOf(n.skills);
        const addModel = o => {
          const v = String((o && o.value) || '').trim();
          setModelInput('');
          if (!v || models.includes(v)) return;
          if (models.length >= 12) { setToast({ text: tr('agents.maxModels'), kind: 'error' }); return; }
          patchNode(n.key, { models: [...models, v] });
        };
        return h('div', { className: 'pl-agent-form' },
          h('div', { className: 'field' },
            h('label', null, tr('agents.modelField')),
            h('div', { className: 'pl-model-chips' },
              models.length ? models.map((m, i) => h('span', { key: m, className: 'pl-model-chip', title: modelTitleOf(m, nodeModelOptions) },
                i === 0 ? h('span', { className: 'def' }, tr('agents.modelDefault')) : null,
                h('span', { className: 'txt' }, modelValueLabel(m)),
                h('button', { 'aria-label': tr('agents.removeModel', { m }), onClick: () => patchNode(n.key, { models: models.filter(x => x !== m) }) }, '×')))
                : h('span', { className: 'pl-agent-note' }, tr('workflows.inspector.emptyModels'))),
            h(AgentCombo, { value: modelInput, onChange: setModelInput, options: nodeModelOptions, placeholder: tr('workflows.inspector.modelPlaceholder'), ariaLabel: tr('agents.modelSearchLabel'), onPick: addModel })),
          h('div', { className: 'field' },
            h('div', { className: 'pl-field-head' },
              h('label', null, tr('workflows.inspector.skillsLabel')),
              h('button', { className: 'pl-mini', onClick: () => setSkillTarget(n.key) }, tr('skills.configTitle'))),
            (() => {
              const ownedNames = new Set((n.ownedSkills || []).map(item => item.name));
              const refNames = skills.filter(name => !ownedNames.has(name));
              return h(React.Fragment, null,
                h('div', { className: 'pl-chip-row' },
                  refNames.length ? refNames.map(s => h('span', { key: s, className: 'pl-skill-chip' }, s,
                    h('button', { 'aria-label': tr('agents.removeSkill', { s }), onClick: () => patchNode(n.key, { skills: skills.filter(x => x !== s) }) }, '×')))
                    : h('span', { className: 'pl-agent-note' }, tr('workflows.inspector.emptySkills'))),
                (n.ownedSkills || []).length ? h('div', { className: 'pl-agent-note' }, tr('skills.ownNames', { names: (n.ownedSkills || []).map(item => item.name).join('、') })) : null);
            })()));
      };

      /* 弹框选择结果回填：owner→图属性；agent/human→节点指派（l1 行清空 agentId）。 */
      const applyPick = choice => {
        const mode = picker && picker.mode;
        const nodeKey = picker && picker.nodeKey;
        setPicker(null);
        if (!mode) return;
        if (mode === 'owner') {
          const a = choice && choice.agent;
          if (!a) return;
          mutate(d => ({ ...d, defaultL1AgentId: a.id, defaultL1Name: agentNameOf(a) }));
          return;
        }
        if (!nodeKey) return;
        if (choice && choice.l1) { patchNode(nodeKey, { assigneeKind: 'l1_owner', agentId: null }); return; }
        const a = choice && choice.agent;
        if (!a) return;
        patchNode(nodeKey, mode === 'human' ? { agentId: a.id, assigneeKind: 'human' } : { assigneeKind: 'agent', agentId: a.id });
      };
      const pickerNode = picker && picker.nodeKey ? draft.nodes.find(n => n.key === picker.nodeKey) || null : null;
      const pickerCurrentKey = picker
        ? (picker.mode === 'owner' ? draft.defaultL1AgentId
          : (picker.mode === 'agent' && (!pickerNode || pickerNode.assigneeKind === 'l1_owner' || !pickerNode.agentId) ? '__l1' : ((pickerNode && pickerNode.agentId) || '')))
        : '';
      const defaultL1Agent = (agents || []).find(a => a.id === draft.defaultL1AgentId) || null;

      const graphProps = h(React.Fragment, null,
        h('div', { className: 'field' }, h('label', null, tr('agents.nameField')), h('input', { value: draft.name, onChange: e => mutate(d => ({ ...d, name: e.target.value })) })),
        h('div', { className: 'field' }, h('label', null, tr('tasks.descLabel')), h('textarea', { value: draft.description, placeholder: tr('workflows.inspector.namePlaceholder'), onChange: e => mutate(d => ({ ...d, description: e.target.value })) })),
        ownerField,
        h('div', { className: 'stat' },
          h('span', { className: 'pill' }, tr('workflows.nodeCount', { n: draft.nodes.length })),
          h('span', { className: 'pill' }, tr('workflows.reworkCount', { n: draft.edges.filter(e => (e.kind || 'flow') === 'rework').length }))),
        h('div', { className: 'sec' }, tr('workflows.inspector.validationTitle')),
        h('div', { className: 'check' }, checks.map(c => h('span', { key: c.key, className: c.ok ? 'ok' : 'bad', title: c.reason }, `${c.ok ? '✓' : '✗'} ${c.label}`))),
        h('div', { className: 'sec' }, tr('workflows.inspector.addNode')),
        h('div', { className: 'acts' },
          h('button', { className: 'pl-button', onClick: () => addNode('agent') }, tr('workflows.inspector.addAgentNode')),
          h('button', { className: 'pl-button', onClick: () => addNode('human') }, tr('workflows.inspector.addHumanNode'))),
        h('div', { className: 'hint' }, tr('workflows.inspector.startEndFixed')));

      /* 类型三选一（spec §8.3.4）：机器 / 人类 / 人机协作；切人类时清机器指派，
         切机器/协作时清人类指派；collab 强制 assigneeKind='agent'（必须有 Agent）。 */
      const changeNodeKind = (n, kind) => {
        if (kind !== 'agent' && kind !== 'human' && kind !== 'collab') return;
        const cur = currentAgentOf(n);
        const patch: any = { kind };
        if (kind === 'human') {
          patch.assigneeKind = 'human';
          if (cur && cur.kind !== 'human') patch.agentId = null;
        } else {
          patch.assigneeKind = (kind === 'agent' && n.assigneeKind === 'l1_owner') ? 'l1_owner' : 'agent';
          if (cur && cur.kind === 'human') patch.agentId = null;
        }
        patchNode(n.key, patch);
      };

      const nodeProps = selectedNode ? (() => {
        const n = selectedNode;
        const marker = n.nodeRole === 'start' || n.nodeRole === 'end';
        const outs = draft.edges.map((e, i) => ({ e, i })).filter(x => x.e.fromKey === n.key);
        return h(React.Fragment, null,
          h('h3', null, marker ? (n.nodeRole === 'start' ? tr('workflows.inspector.startNode') : tr('workflows.inspector.endNode')) : tr('workflows.inspector.nodeProps')),
          h('div', { className: 'field' }, h('label', null, tr('agents.nameField')), h('input', { value: n.name, onChange: e => patchNode(n.key, { name: e.target.value }) })),
          marker ? h('div', { className: 'hint' }, n.nodeRole === 'start' ? tr('workflows.inspector.startDesc') : tr('workflows.inspector.endDesc')) : h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.typeLabel')), h('select', { value: n.kind, 'aria-label': tr('workflows.inspector.typeLabel'), onChange: e => changeNodeKind(n, e.target.value) },
            h('option', { value: 'agent' }, tr('workflows.kind.agent')),
            h('option', { value: 'human' }, tr('workflows.kind.human')),
            h('option', { value: 'collab' }, tr('workflows.kind.collab')))),
          n.nodeRole === 'end' ? h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.outcomeField')), h('select', { value: n.outcome || 'success', onChange: e => patchNode(n.key, { outcome: e.target.value }) },
            h('option', { value: 'success' }, 'success'), h('option', { value: 'cancel' }, 'cancel'), h('option', { value: 'abort' }, 'abort'))) : null,
          /* 2026-12-08 Geeson：开始/结束节点同样是「任务负责人（L1）要执行的节点」，
             因此与业务节点完全对齐——Skills、模型、系统提示词（prompt）都可配置，
             字段名与数据表列名（prompt / skills / models）一致。 */
          marker ? h(React.Fragment, null,
            nodeAssets(n),
            h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.promptField')), h(PromptField, { value: n.prompt || '', height: 160, onChange: v => patchNode(n.key, { prompt: v }), ariaLabel: tr('workflows.inspector.promptField') })),
            h('div', { className: 'hint' }, tr('workflows.inspector.markerRunsByL1'))) : null,
          n.nodeRole === 'normal' && (n.kind === 'agent' || n.kind === 'collab') ? h(React.Fragment, null,
            assignField(n),
            nodeAssets(n),
            h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.promptField')), h(PromptField, { value: n.prompt || '', height: 160, onChange: v => patchNode(n.key, { prompt: v }), ariaLabel: tr('workflows.inspector.promptField') }))) : null,
          n.nodeRole === 'normal' && n.kind === 'human' ? h(React.Fragment, null,
            humanField(n),
            h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.noteField')), h(PromptField, { value: n.prompt || '', height: 160, onChange: v => patchNode(n.key, { prompt: v }), ariaLabel: tr('workflows.inspector.noteField') }))) : null,
          !marker ? h('div', { className: 'sec' }, tr('workflows.inspector.outEdges')) : null,
          !marker ? h('div', { style: { display: 'grid', gap: 4 } },
            outs.length ? outs.map(({ e, i }) => h('button', { key: i, className: 'edge-row', onClick: () => setSel({ kind: 'edge', index: i }) }, tr('workflows.inspector.outEdgeItem', { target: nodeName(e.toKey), kind: (e.kind || 'flow') === 'rework' ? tr('gate.rework') + (e.maxIterations ? ` ≤${e.maxIterations}` : '') : 'flow' }))) : h('span', { className: 'hint' }, tr('workflows.inspector.noOutEdges'))) : null,
          !marker ? h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.addOutEdge')), h('div', { className: 'pl-wf-inline' },
            h('select', { value: addTarget, onChange: e => setAddTarget(e.target.value) },
              h('option', { value: '' }, tr('workflows.inspector.targetPlaceholder')),
              draft.nodes.filter(x => x.key !== n.key && x.nodeRole !== 'start').map(x => h('option', { key: x.key, value: x.key }, x.name || x.key))),
            h('button', { className: 'pl-mini', disabled: !addTarget, onClick: () => { if (addTarget) addEdge(n.key, addTarget, 'flow'); setAddTarget(''); } }, tr('common.add')))) : null,
          h('div', { className: 'acts', style: { marginTop: 4 } },
            h('button', { className: 'pl-mini', onClick: () => setSel(null) }, tr('workflows.inspector.clearSelection')),
            !marker ? h('button', { className: 'pl-mini', onClick: removeSelection }, tr('workflows.inspector.deleteNode')) : null));
      })() : null;

      const edgeProps = selectedEdge ? (() => {
        const e = selectedEdge;
        const index = sel.index;
        return h(React.Fragment, null,
          h('h3', null, tr('workflows.inspector.edgeProps')),
          h('div', { className: 'field' }, h('label', null, tr('canvas.edgeFrom')), h('select', { value: e.fromKey, onChange: ev => patchEdge(index, { fromKey: ev.target.value }) },
            draft.nodes.filter(n => n.nodeRole !== 'end').map(n => h('option', { key: n.key, value: n.key }, n.name || n.key)))),
          h('div', { className: 'field' }, h('label', null, tr('canvas.edgeTo')), h('select', { value: e.toKey, onChange: ev => patchEdge(index, { toKey: ev.target.value }) },
            draft.nodes.filter(n => n.nodeRole !== 'start').map(n => h('option', { key: n.key, value: n.key }, n.name || n.key)))),
          h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.typeLabel')), h('select', { value: e.kind || 'flow', onChange: ev => patchEdge(index, ev.target.value === 'rework' ? { kind: 'rework', maxIterations: Number(e.maxIterations) || 1 } : { kind: 'flow', guardJson: '', maxIterations: 0 }) },
            h('option', { value: 'flow' }, tr('workflows.inspector.kindFlow')), h('option', { value: 'rework' }, tr('workflows.inspector.kindRework')))),
          (e.kind || 'flow') === 'rework' ? h(React.Fragment, null,
            h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.guardField')), h('input', { value: wfGuardText(e.guardJson), placeholder: tr('workflows.inspector.guardPlaceholder'), onChange: ev => patchEdge(index, { guardJson: wfGuardJson(ev.target.value) }) })),
            h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.maxIterField')), h('input', { type: 'number', min: 1, value: e.maxIterations || 1, onChange: ev => patchEdge(index, { maxIterations: Math.max(1, Number(ev.target.value) || 1) }) })),
            h('div', { className: 'hint' }, tr('workflows.inspector.reworkHint'))) : h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.labelField')), h('input', { value: e.label || '', onChange: ev => patchEdge(index, { label: ev.target.value }) })),
          (e.kind || 'flow') === 'rework' ? h('div', { className: 'field' }, h('label', null, tr('workflows.inspector.labelField')), h('input', { value: e.label || '', onChange: ev => patchEdge(index, { label: ev.target.value }) })) : null,
          h('div', { className: 'acts', style: { marginTop: 4 } },
            h('button', { className: 'pl-mini', onClick: () => setSel(null) }, tr('workflows.inspector.clearSelection')),
            h('button', { className: 'pl-mini', onClick: removeSelection }, tr('workflows.inspector.deleteEdge'))));
      })() : null;

      const inspector = h('aside', { className: 'pl-wf-inspector', 'aria-label': tr('workflows.inspector.title') },
        edgeProps || nodeProps || graphProps);

      /* 顶部条与 Agent 编辑页同形（interaction-spec §3）：左侧 SVG 返回，
         中间名称/vN/状态/未保存，右侧撤销·重做·保存草稿·发布；不再有底部保存。 */
      return h('div', { className: 'pl-wf-editor' + (compact ? ' compact' : '') + (fullscreen ? ' fs' : ''), ref: rootRef, role: 'region', 'aria-label': tr('workflows.editor.title', { name: draft.name || graph.name }) },
        h('div', { className: 'pl-wf-editor-head' },
          h('button', { className: 'pl-button pl-icon-btn', onClick: requestClose, 'aria-label': tr('nav.backWorkflows'), title: tr('nav.backWorkflows') },
            h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
              h('path', { d: 'M10 3 L5 8 L10 13' }))),
          h('div', { className: 'pl-wf-editor-title' }, h('span', { className: 't', title: draft.name }, draft.name || graph.name), h('span', { className: 'pl-wf-ver' }, `v${version}`),
            h('span', { className: 'pl-badge' + (status === 'published' ? ' L1' : '') }, status === 'published' ? tr('workflows.badgePublished', { n: version }) : ((baseVersion || (version > 1 ? version - 1 : null)) ? tr('workflows.badgeDraftBased', { n: baseVersion || (version - 1) }) : tr('workflows.filterDraft'))),
            dirty ? h('span', { className: 'pl-wf-dirty' }, tr('workflows.editor.unsaved')) : null),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', disabled: busy || !undoRef.current.length, onClick: undo, title: tr('workflows.editor.undo') }, tr('workflows.editor.undo')),
          h('button', { className: 'pl-button', disabled: busy || !redoRef.current.length, onClick: redo, title: tr('workflows.editor.redo') }, tr('workflows.editor.redo')),
          /* 全屏：四角括号进入、收拢图标退出；侧栏与主面板都渲染（spec §8.2.1）。 */
          canFullscreen ? h('button', {
            className: 'pl-button pl-icon-btn', onClick: fullscreen ? exitFullscreen : enterFullscreen,
            'aria-pressed': !!fullscreen,
            'aria-label': fullscreen ? tr('workflows.editor.exitFullscreen') : tr('workflows.editor.fullscreen'),
            title: fullscreen ? tr('workflows.editor.exitFullscreen') : tr('workflows.editor.fullscreen'),
          },
            h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
              fullscreen
                ? [h('path', { key: 'a', d: 'M6 2v4H2' }), h('path', { key: 'b', d: 'M14 6h-4V2' }), h('path', { key: 'c', d: 'M10 14v-4h4' }), h('path', { key: 'd', d: 'M2 10h4v4' })]
                : [h('path', { key: 'a', d: 'M2 6V2h4' }), h('path', { key: 'b', d: 'M10 2h4v4' }), h('path', { key: 'c', d: 'M14 10v4h-4' }), h('path', { key: 'd', d: 'M6 14H2v-4' })])) : null,
          h('button', { className: 'pl-button', disabled: busy, onClick: saveDraft }, tr('workflows.editor.saveDraft')),
          h('button', { className: 'pl-button primary', disabled: busy || !checks.every(c => c.ok), title: checks.every(c => c.ok) ? tr('workflows.editor.publishAria') : tr('workflows.editor.publishBlockedAria', { reason: (checks.find(c => !c.ok) || {}).reason || '' }), onClick: publish }, tr('common.publish'))),
        confirmExit ? h('div', { className: 'pl-wf-confirm' },
          h('span', null, tr('workflows.editor.exitConfirm')),
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: saveAndExit }, tr('workflows.editor.saveExit')),
          h('button', { className: 'pl-button danger', disabled: busy, onClick: onClose }, tr('workflows.editor.discard')),
          h('button', { className: 'pl-button', onClick: () => setConfirmExit(false) }, tr('common.cancel'))) : null,
        h('div', { className: 'pl-wf-editor-body' },
          h('div', { className: 'pl-wf-canvas-main' },
            h('div', { className: 'pl-wf-canvas-tools' },
              h('button', { className: 'pl-mini', onClick: autoLayout, title: tr('workflows.editor.autoLayoutAria') }, tr('workflows.editor.autoLayout')),
              h('button', { className: 'pl-mini', onClick: () => addNode('agent') }, tr('workflows.inspector.addAgentNode')),
              h('button', { className: 'pl-mini', onClick: () => addNode('human') }, tr('workflows.inspector.addHumanNode')),
              /* 类型图例（spec §8.3.4）：三种节点类型一眼可辨。 */
              h('span', { className: 'pl-kind-legend', role: 'list', 'aria-label': tr('workflows.kindLegend') },
                h(NodeKindIcon, { kind: 'agent', size: 10 }),
                h(NodeKindIcon, { kind: 'human', size: 10 }),
                h(NodeKindIcon, { kind: 'collab', size: 10 })),
              h('span', { className: 'pl-spacer' }),
              h('button', {
                className: 'pl-wf-check-pill ' + (checks.every(c => c.ok) ? 'ok' : 'bad'),
                onClick: () => setSel(null),
                title: checks.every(c => c.ok) ? tr('workflows.publishable') : tr('workflows.fixCount', { n: checks.filter(c => !c.ok).length, first: (checks.find(c => !c.ok) || {}).reason || '' }),
              }, checks.every(c => c.ok) ? tr('workflows.publishable') : tr('workflows.inspector.validationTitle') + ' ' + checks.filter(c => !c.ok).length)),
            h(WorkflowCanvas, {
              nodes: draft.nodes, edges: draft.edges, agents: agents || [], editable: true, selected: sel, onSelect: setSel,
              defaultL1: draft,
              onMoveStart: beginDrag, onMove: moveNode, onConnect: (from, to) => addEdge(from, to, 'flow'),
              /* 双击节点头像 → 同一个 Agent 选择弹框（mode=agent，带该节点 key）。 */
              onAvatarPick: key => setPicker({ mode: 'agent', nodeKey: key }),
            })),
          inspector),
        picker ? h(AgentPicker, {
          title: pickerTitleOf(picker.mode),
          scope,
          agents: agents || [],
          mode: picker.mode,
          currentL1: defaultL1Agent ? agentNameOf(defaultL1Agent) : (draft.defaultL1Name || ''),
          currentKey: pickerCurrentKey,
          onPick: applyPick,
          onClose: () => setPicker(null),
        }) : null,
        skillTarget && draft.nodes.some(n => n.key === skillTarget) ? (() => {
          const node = draft.nodes.find(n => n.key === skillTarget);
          return h(SkillConfigDialog, {
            scope, skills: strListOf(node.skills), ownedSkills: node.ownedSkills || [], catalog,
            /* 当前主人＝这个节点：删除时宿主用它判定「引用者只有当前主人自己」。 */
            ownerRef: scope === 'workspace' ? { kind: 'node', graphName: graph.name, nodeKey: skillTarget } : null,
            getWorkspaceSkill: scope === 'workspace' ? name => skillAction('skill.get', { name }, sessionId) : null,
            saveWorkspaceSkill: scope === 'workspace' ? payload => skillAction('skill.save', payload, sessionId) : null,
            deleteWorkspaceSkill: scope === 'workspace' ? name => skillAction('skill.delete', { name, owner: { kind: 'node', graphName: graph.name, nodeKey: skillTarget } }, sessionId) : null,
            onApply: result => patchNode(skillTarget, { skills: result.skills, ownedSkills: result.ownedSkills }),
            onClose: () => setSkillTarget(null),
          });
        })() : null);
    }

    /* Workflow workspace（SW/WW 同一套骨架，workflow-spec v2 §1–§3，第 10 轮）：
       工具条（全宽）→ 左右两栏：左列弹性卡片网格（一行多张）+ 右列固定 320 预览；
       容器 <620（.narrow）上下堆叠。预览不画布；选中只更新预览，不自动选中第一张。 */
    function WorkflowWorkspace({ scope, graphs, agents, sessionId, act, busy, setToast, setDialog, selectedId, onSelect, copyToWorkspace, ctx, surface }) {
      const scopeKey = scope === 'global' ? 'globalDesign' : 'workspace';
      const [query, setQuery] = useState('');
      const [filter, setFilter] = useState('all');
      const [activeId, setActiveId] = useState(selectedId || null);
      const [editorGraph, setEditorGraph] = useState(null);
      const [importing, setImporting] = useState(false);
      const inputRef = useRef(null);
      const libColRef = useRef(null);
      /* §8.3.1 归档入口：与 Agent 页同一两次点击确认模式（2.5s 无操作自动复位）。 */
      const [confirmDelId, setConfirmDelId] = useState(null);
      useEffect(() => { if (!confirmDelId) return; const t = setTimeout(() => setConfirmDelId(null), 2500); return () => clearTimeout(t); }, [confirmDelId]);
      const removeGraph = async g => {
        if (!g || scope !== 'workspace' || isShared(g.id)) return;
        if ((Number(g.taskCount) || 0) > 0) { setToast({ text: tr('workflows.archiveBlocked', { n: g.taskCount }), kind: 'error' }); return; }
        if (confirmDelId !== g.id) { setConfirmDelId(g.id); return; }
        setConfirmDelId(null);
        const r = await act('graph.archive', { graphId: g.id, confirm: true }, false);
        if (!r.ok) return;
        if (activeId === g.id) setActiveId(null);
        setToast({ text: tr('toast.workflowArchived') });
      };
      /* 深链：任务页带着 selectedId 进来 → 选中该卡并显示预览；没有值就保持空态。 */
      useEffect(() => {
        if (selectedId && selectedId !== activeId) setActiveId(selectedId);
      }, [selectedId]);
      /* 选中（含新建/复制/导入后自动选中）时把卡片滚进左列视野，预览保持在右列原位。 */
      useEffect(() => {
        const col: any = libColRef.current;
        if (!col || !activeId) return;
        const el = (Array.from(col.querySelectorAll('[data-gid]')) as any[]).find((n: any) => n.getAttribute('data-gid') === activeId);
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
      }, [activeId]);
      const freshGraphs = () => (latestStateOf(scopeKey)?.graphs || []);
      const sorted = [...(graphs || [])].sort((a, b) => {
        const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
        const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
        if (ta !== tb) return tb - ta;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
      const q = query.trim().toLowerCase();
      const filtered = sorted.filter(g => {
        if (q && !(String(g.name || '').toLowerCase().includes(q) || String(g.description || '').toLowerCase().includes(q))) return false;
        if (filter === 'published') return g.versionStatus === 'published';
        if (filter === 'draft') return g.versionStatus !== 'published';
        return true;
      });
      const own = filtered.filter(g => !isShared(g.id));
      const shared = filtered.filter(g => isShared(g.id));
      const active = filtered.find(g => g.id === activeId) || null;
      const filtering = Boolean(q) || filter !== 'all';
      const importClick = () => inputRef.current && inputRef.current.click();
      const openPreview = g => { setActiveId(g.id); onSelect && onSelect(g.id); };
      const editGraph = async g => {
        if (!g) return;
        if (scope === 'workspace' && isShared(g.id)) { setToast({ text: tr('workflows.globalReadonlyAction'), kind: 'error' }); return; }
        let target = g;
        if (g.versionStatus === 'published') {
          const r = await act('graph.newDraft', { graphId: g.id }, false);
          if (!r.ok) return;
          const fresh = freshGraphs().find(x => x.id === g.id);
          if (fresh) target = fresh;
          if (fresh) setToast({ text: tr('toast.draftCreated', { n: fresh.version }) });
        }
        setEditorGraph(target);
      };
      /* 复制模板到工作区（阶段 4）：两个 scope 都走 workflow.instantiate（旧的
         graph.copyGlobal 自动克隆已删）。全局面板没有绑定工作区会话时，按钮层置灰，
         这里再拦一道。 */
      const copyGraph = async g => {
        const id = g.sourceId || String(g.id).replace(/^shared:graph:/, '');
        if (scope === 'global') {
          if (copyToWorkspace) await copyToWorkspace('workflow.instantiate', { graphId: id });
          return;
        }
        const before = new Set(freshGraphs().map(x => x.id));
        const r = await act('workflow.instantiate', { graphId: id }, false);
        if (!r.ok) return;
        const fresh = freshGraphs().find(x => !before.has(x.id));
        if (fresh) { setActiveId(fresh.id); onSelect && onSelect(fresh.id); }
        setToast({ text: instantiateSummary(r.data && r.data.result, tr) });
      };
      const createWorkflow = () => setDialog({
        heading: scope === 'global' ? tr('workflows.newShared') : tr('workflows.new'), confirmText: tr('common.create'),
        fields: [
          { key: 'name', label: tr('workflows.nameField'), type: 'text', required: true, placeholder: tr('workflows.namePlaceholder') },
          { key: 'description', label: tr('workflows.descField'), type: 'textarea' },
        ],
        onSubmit: async values => {
          const before = new Set(freshGraphs().map(g => g.id));
          const r = await act('graph.create', { name: values.name, description: values.description }, false);
          if (!r.ok) return r;
          const fresh = freshGraphs().find(g => !before.has(g.id));
          if (fresh) { setActiveId(fresh.id); onSelect && onSelect(fresh.id); setToast({ text: tr('toast.workflowCreated') }); }
          setDialog(null);
          return { ok: true };
        },
      });
      const importFile = async file => {
        if (!file) return;
        setImporting(true);
        const before = new Set(freshGraphs().map(g => g.id));
        try {
          const body = JSON.parse(await file.text());
          const url = scope === 'global' ? '/api/piline/global/import' : '/api/piline/import';
          const envelope = await call(url, { method: 'POST', body: JSON.stringify({ workflow: body, sessionId }) });
          await adoptState(scopeKey, envelope, sessionId);
          const fresh = freshGraphs().find(g => !before.has(g.id));
          if (fresh) { setActiveId(fresh.id); onSelect && onSelect(fresh.id); }
          setToast({ text: scope === 'global' ? tr('toast.workflowImportedShared') : tr('toast.workflowImported') });
        } catch (e) { setToast({ text: errText((e as any).message || String(e), (e as any).code), kind: 'error' }); }
        finally { setImporting(false); if (inputRef.current) inputRef.current.value = ''; }
      };
      const exportGraph = async g => {
        try {
          const url = scope === 'global'
            ? `/api/piline/global/export?graphId=${encodeURIComponent(g.id)}`
            : `/api/piline/export?graphId=${encodeURIComponent(g.id)}&sessionId=${encodeURIComponent(sessionId || '')}`;
          const res = await call(url);
          const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `${String(g.key || g.name || 'workflow')}.piline.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } catch (e) { setToast({ text: errText((e as any).message || String(e), (e as any).code), kind: 'error' }); }
      };

      const cardOf = g => {
        const sharedRow = isShared(g.id);
        const globalCard = scope === 'global' || sharedRow;
        /* S1 卡面四要素：名称 / 描述（≤2 行省略）/ N 个任务 / 最后更新时间。
           Own/Global 与 Draft/Published 徽标不再上卡面（进入预览）。 */
        return h('div', {
          key: g.id, className: 'pl-wf-card' + (globalCard ? ' shared' : '') + (activeId === g.id ? ' on' : ''),
          'data-gid': g.id,
          /* 单击只更新预览（openPreview 无副作用）；双击直接进编辑器（spec §8.2.3）。
             双击前浏览器会先发两次 click，只更新预览，不会误进两次编辑器。 */
          ...pressable(() => openPreview(g), {
            'aria-pressed': activeId === g.id, 'aria-label': g.name,
            onDoubleClick: () => { editGraph(g); },
          }),
        },
          h('div', { className: 'row' },
            h('span', { className: 'name', title: g.name }, g.name),
            globalCard ? h('span', { className: 'pl-badge shared' }, tr('workflows.templateTag')) : null),
          g.description ? h('div', { className: 'desc' }, g.description) : null,
          h('div', { className: 'meta' }, wfMetaLine(g, scope)));
      };
      const actions = createLabel => h('div', { className: 'pl-agent-empty-actions' },
        h('button', { className: 'pl-button primary', disabled: busy, onClick: createWorkflow }, createLabel),
        h('button', { className: 'pl-button', disabled: importing, onClick: importClick }, importing ? tr('workflows.importing') : tr('common.import')));
      const groupEmpty = key => {
        if (filtering) return h('div', { className: 'pl-wf-group-empty' }, tr('empty.workflowSearch'));
        if (key === 'own') return h('div', { className: 'pl-agent-empty' },
          h('strong', null, tr('empty.workflowsOwn')),
          h('span', null, tr('empty.workflowsWwHint')),
          actions(tr('workflows.new')));
        if (scope === 'global') return h('div', { className: 'pl-agent-empty' },
          h('strong', null, tr('empty.workflows')),
          h('span', null, tr('empty.workflowsSwHint')),
          actions(tr('workflows.newShared')));
        return h('div', { className: 'pl-agent-empty' },
          h('strong', null, tr('empty.workflowsGlobal')),
          h('span', null, tr('empty.workflowsGlobalHint')));
      };
      const groups = scope === 'global'
        ? [{ key: 'global', title: tr('workflows.templateGroup'), list: filtered }]
        : [{ key: 'own', title: tr('workflows.groupOwn'), list: own }, { key: 'global', title: tr('workflows.srcGlobal'), list: shared }];
      const groupsNode = filtering && !filtered.length
        ? h('div', { className: 'pl-wf-empty' },
            h('strong', null, tr('empty.workflowSearch')),
            h('span', null, tr('empty.workflowSearchHint')),
            h('button', { className: 'pl-button', onClick: () => { setQuery(''); setFilter('all'); } }, tr('workflows.clearSearch')))
        : h(React.Fragment, null, groups.map(gr => h('section', { className: 'pl-agent-section', key: gr.key },
            h('div', { className: 'pl-agent-section-head' }, h('h3', null, gr.title), h('span', { className: 'count' }, gr.list.length)),
            gr.list.length ? h('div', { className: 'pl-wf-grid' }, gr.list.map(cardOf)) : groupEmpty(gr.key))));
      const onlyGlobalNotice = scope === 'workspace' && !own.length && shared.length ? h('div', { className: 'pl-wf-notice' }, tr('workflows.globalReadonlyHint')) : null;

      const previewNode = (() => {
        if (!active) return h('div', { className: 'pl-wf-empty pl-wf-preview-empty' }, h('strong', null, tr('empty.preview')), h('span', null, tr('empty.previewHint')));
        const sharedRow = isShared(active.id);
        const readOnly = scope === 'workspace' && sharedRow;
        const checks = wfValidate({ nodes: active.nodes || [], edges: active.edges || [], defaultL1AgentId: active.defaultL1AgentId, defaultL1Name: active.defaultL1Name }, agents || []);
        const l1Preview = l1OwnerOf(active, agents || []);
        const l1Name = l1Preview.name;
        const nodes = active.nodes || [];
        const agentMap: any = agentById(agents || []);
        /* W2/W3（2026-12-08 Geeson）：预览不重复卡面已有的名称/徽标/统计，只保留
           操作按钮、默认 L1、节点摘要。节点摘要 = 序号 + 名称 + 角色(AI/人工) + 一行状态；
           完整 prompt 描述不进预览（进编辑器看）。 */
        const nodeRow = (n, i) => {
          const marker = n.nodeRole === 'start' || n.nodeRole === 'end';
          const title = n.name || (marker ? (n.nodeRole === 'start' ? tr('canvas.startLabel') : tr('canvas.endLabel')) : tr('workflows.editor.unnamedNode'));
          if (marker) {
            const status = n.nodeRole === 'start' ? tr('workflows.preview.startRow') : tr('workflows.preview.endRow');
            return h('div', { className: 'pl-wf-node', key: n.key },
              h('span', { className: 'idx' }, String(i + 1)),
              h('div', { className: 'n', title }, title),
              h('span', { className: 'st' }, status));
          }
          const human = n.kind === 'human';
          const agent = n.agentId ? agentMap.get(n.agentId) : null;
          /* l1_owner 节点在摘要里也显示图默认 L1 的名字（拿不到再退回未指定）。 */
          const isL1 = n.assigneeKind === 'l1_owner';
          const who = isL1 ? l1Name : (agent ? (agent.displayName || agent.name) : (human ? (n.agentName || '') : ''));
          const status = who || (human ? tr('workflows.editor.humanGate') : tr('common.unassigned'));
          return h('div', { className: 'pl-wf-node', key: n.key },
            h('span', { className: 'idx' }, String(i + 1)),
            h('div', { className: 'n', title }, title),
            h(NodeKindIcon, { kind: human ? 'human' : 'agent' }),
            h('span', { className: 'st', title: status }, status));
        };
        const nodeList = nodes.length
          ? h('div', { className: 'pl-wf-nodes', role: 'list' }, nodes.map(nodeRow))
          : h('div', { className: 'pl-wf-empty' }, h('strong', null, tr('workflows.editor.emptyNodes')));
        const primary = readOnly
          ? h('button', { className: 'pl-button primary', disabled: busy, onClick: () => copyGraph(active) }, tr('workflows.copyToWorkspace'))
          : h('button', { className: 'pl-button primary', disabled: busy, onClick: () => editGraph(active) }, active.versionStatus === 'published' ? tr('workflows.editNewDraft') : tr('common.edit'));
        return h('div', { className: 'pl-wf-preview-card' },
          h('div', { className: 'pl-wf-preview-head' },
            h('div', { className: 'pl-wf-actions' },
              primary,
              scope === 'global' && !sharedRow ? h('button', { className: 'pl-button', disabled: busy || !latestWorkspaceSessionId(), title: latestWorkspaceSessionId() ? tr('workflows.copyToWorkspace') : tr('workflows.templateNeedWorkspace'), onClick: () => copyGraph(active) }, tr('workflows.copyToWorkspace')) : null,
              h('button', { className: 'pl-button', disabled: busy, onClick: () => exportGraph(active) }, tr('common.export')),
              (scope === 'workspace' && !sharedRow) ? h('button', {
                className: 'pl-button danger', disabled: busy || (Number(active.taskCount) || 0) > 0,
                title: (Number(active.taskCount) || 0) > 0 ? tr('workflows.archiveBlocked', { n: active.taskCount }) : tr('workflows.archiveHint'),
                onClick: () => removeGraph(active),
              }, confirmDelId === active.id ? tr('workflows.archiveConfirm') : tr('workflows.archive')) : null)),
          h('div', { className: 'pl-wf-meta' },
            h('span', { className: 'pill' }, tr('workflows.defaultL1Line', { name: l1Name || tr('common.unset') }))),
          readOnly ? h('div', { className: 'pl-wf-notice' }, tr('workflows.readonlyBanner')) : null,
          nodeList,
          /* W5：✓ Ready to publish 只在「草稿 + 校验通过」时出现；校验未通过时显示缺什么；
             已发布的工作流不再出现「可发布」，避免与 Published 语义冲突。 */
          active.versionStatus !== 'published' && checks.errors.length === 0
            ? h('div', { className: 'pl-wf-valid' }, h('div', { className: 'row ok' }, tr('workflows.publishable')))
            : checks.errors.length
              ? h('div', { className: 'pl-wf-valid' },
                  h('div', { className: 'row bad' }, tr('workflows.fixCount', { n: checks.errors.length, first: checks.errors[0] })),
                  !readOnly ? h('button', { className: 'pl-mini', style: { alignSelf: 'flex-start', marginTop: 2 }, onClick: () => editGraph(active) }, tr('workflows.fixInEditor')) : null)
              : null);
      })();

      const toolbar = h('div', { className: 'pl-wfws-bar' },
        h('input', { className: 'pl-wf-search', value: query, placeholder: tr('workflows.searchPlaceholder'), 'aria-label': tr('workflows.searchPlaceholder'), onChange: e => setQuery(e.target.value) }),
        h('span', { className: 'pl-seg', role: 'group', 'aria-label': tr('workflows.filterAria') },
          [['all', tr('common.all')], ['draft', tr('workflows.filterDraft')], ['published', tr('workflows.filterPublished')]].map(([id, label]) => h('button', { key: id, className: filter === id ? 'on' : '', 'aria-pressed': filter === id, onClick: () => setFilter(id) }, label))),
        h('div', { className: 'pl-spacer' }),
        h('button', { className: 'pl-button', disabled: importing || busy, onClick: importClick }, importing ? tr('workflows.importing') : tr('common.import')),
        h('button', { className: 'pl-button primary', disabled: busy, onClick: createWorkflow }, scope === 'global' ? tr('workflows.newShared') : tr('workflows.new')),
        h('input', { ref: inputRef, type: 'file', accept: 'application/json', style: { display: 'none' }, onChange: e => importFile(e.target.files && e.target.files[0]) }));

      return h('div', { className: 'pl-wfws' }, editorGraph
        ? h(WorkflowEditor, {
            scope, graph: editorGraph, agents: agents || [], act, setToast,
            ctx, sessionId, surface,
            onClose: () => setEditorGraph(null),
            onPublished: id => { setEditorGraph(null); setActiveId(id); onSelect && onSelect(id); setToast({ text: tr('toast.published') }); },
          })
        : h(React.Fragment, null, toolbar,
            h('div', { className: 'pl-wfws-body' },
              h('div', { className: 'pl-wf-libcol', ref: libColRef },
                scope === 'global' ? h('div', { className: 'pl-wf-notice' }, tr('workflows.templateNote')) : null,
                onlyGlobalNotice, groupsNode),
              h('div', { className: 'pl-wf-maincol' },
                h('div', { className: 'pl-agent-section-head' }, h('h3', null, tr('workflows.previewTitle'))),
                h('div', { className: 'pl-wf-maincol-scroll' }, previewNode)))));
    }

    /* ---------- agents: tree + cards + edit drawer ---------- */
    /* Agent 树的界面偏好（固定侧栏、筛选、折叠）落 localStorage，刷新后原样恢复。
       只存可恢复的浏览态，与 §6.14 的浏览态口径一致。 */
    const PL_TREE_UI_KEY = 'piline.agentTree.ui.v1';
    const loadTreeUi = () => {
      try { const v = JSON.parse(localStorage.getItem(PL_TREE_UI_KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
    };
    const saveTreeUi = patch => { try { localStorage.setItem(PL_TREE_UI_KEY, JSON.stringify({ ...loadTreeUi(), ...patch })); } catch {} };
    /* 树上的状态统一四档（后端给 state）：进行中／空闲／已完成／未开始。
       任务收口后实例已关闭，必须显示「已完成」而不是「空闲」。 */
    const TREE_STATES = ['running', 'idle', 'done', 'planned'];
    const TREE_STATE_LABEL = { running: 'agents.tree.st.running', idle: 'agents.tree.st.idle', done: 'agents.tree.st.completed', planned: 'agents.tree.st.planned' };
    const treeStateOf = t => TREE_STATES.includes(t.state) ? t.state : (t.status === 'running' ? 'running' : 'idle');
    /* 任务下拉在 320 宽的树列里放不下整条标题：只显示卡号，全名留给 title。 */
    const shortTaskLabel = (label, id) => {
      const m = String(label || '').match(/^\S+/);
      return m && /^[A-Za-z]+-?\d+$/.test(m[0]) ? m[0] : (String(label || id || '').trim().slice(0, 10) || tr('agents.tree.f.task'));
    };
    /* Agent 树（2026-12-10 Geeson 定稿）：
       · 每个 Agent 一行：折叠钮、头像、名字、状态（右对齐，悬停显示最后活跃时间）；层级靠缩进；
       · 鼠标停留 1 秒出浮层，显示角色与实例号；
       · 顶部筛选：状态分段（带数量）＋任务下拉＋展开全部／收起全部；
       · 各层级按最近活跃倒序（后端已排）；折叠钮只在有下级的行上。 */
    function AgentTree({ treeData, agents, onOpen, hideTitle }) {
      const ui0 = useRef(null); if (ui0.current === null) ui0.current = loadTreeUi();
      const [statusF, setStatusF] = useState(String(ui0.current.status || 'all'));
      const [taskF, setTaskF] = useState(String(ui0.current.task || 'all'));
      const [collapsed, setCollapsed] = useState(() => new Set(Array.isArray(ui0.current.collapsed) ? ui0.current.collapsed : []));
      const [pop, setPop] = useState(null);
      const popTimer = useRef(null);
      useEffect(() => { saveTreeUi({ status: statusF, task: taskF, collapsed: [...collapsed] }); }, [statusF, taskF, collapsed]);
      useEffect(() => () => clearTimeout(popTimer.current), []);
      const nested = Array.isArray(treeData) ? treeData : [];
      const flatOf = (list, acc = []) => { for (const n of list) { acc.push(n); flatOf(n.children || [], acc); } return acc; };
      /* 只有挂了下级（已派生 Agent）的根才占行：没派生的会话不进树，免得把
         一个没人干活的工作区渲染成一长串「主会话」；那种情况走空态提示。 */
      const roots = nested.filter(n => (n.children || []).length > 0);
      const shown = flatOf(roots);
      const counts = { all: shown.length, running: 0, idle: 0, done: 0 };
      for (const n of shown) { const s = treeStateOf(n); if (s in counts) counts[s]++; }
      const tasks = new Map();
      for (const n of shown) if (n.taskId && !tasks.has(n.taskId)) tasks.set(n.taskId, `${n.taskDisplayId || ''} ${n.taskTitle || ''}`.trim());
      /* 过滤：保留「自己或后代命中」的整条枝；收起的节点在折叠阶段再截断。 */
      const prune = (node, pred) => {
        const kids = (node.children || []).map(c => prune(c, pred)).filter(Boolean);
        return pred(node) || kids.length ? { ...node, children: kids } : null;
      };
      let items = roots;
      if (statusF !== 'all') items = items.map(n => prune(n, x => treeStateOf(x) === statusF)).filter(Boolean);
      if (taskF !== 'all' && tasks.has(taskF)) items = items.map(n => prune(n, x => x.taskId === taskF)).filter(Boolean);
      /* 数据第一次到齐时，如果上次留下的筛选把行全筛掉了，就回到「全部」：
         否则换到哪个工作区都是空的，看着像树坏了（2026-12-10 Geeson 反馈）。 */
      const bootRef = useRef(false);
      useEffect(() => {
        if (bootRef.current || !shown.length) return;
        bootRef.current = true;
        if (!items.length) { setStatusF('all'); setTaskF('all'); }
      }, [shown.length, items.length]);
      const toggle = key => setCollapsed(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
      const expandAll = () => setCollapsed(new Set());
      const collapseAll = () => setCollapsed(new Set(shown.filter(n => (n.children || []).length > 0).map(n => String(n.key || n.sessionId))));
      const row = t => {
        const short = String(t.sessionId || '').replace(/^session-/, '').slice(0, 8);
        const isRoot = !t.depth;
        const name = t.label || t.name || (isRoot ? `${tr('agents.tree.mainSession')} ${short}` : short);
        const kids = t.children || [];
        const open = !collapsed.has(t.key);
        const when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : '';
        return h('div', { className: 'pl-tree-row', key: t.key, role: 'button', tabIndex: 0,
          style: { paddingLeft: (isRoot ? 2 : 2 + t.depth * 16) + 'px' },
          'aria-label': tr('agents.openChat', { name }),
          /* A planned instance that was never spawned has no conversation; its row
           * is informational and must not try to open one. */
          onClick: () => onOpen && t.sessionId && onOpen(t.sessionId),
          onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen && t.sessionId && onOpen(t.sessionId); } },
          onPointerEnter: () => { clearTimeout(popTimer.current); popTimer.current = setTimeout(() => setPop(t.key), 400); },
          onPointerLeave: () => { clearTimeout(popTimer.current); setPop(null); } },
          kids.length ? h('button', { className: 'pl-tree-fold', 'aria-expanded': open, 'aria-label': open ? tr('agents.tree.collapse') : tr('agents.tree.expand'),
            onClick: e => { e.stopPropagation(); toggle(t.key); }, onKeyDown: e => e.stopPropagation() }, h(FoldIcon, { open, size: 13 })) : h('span', { className: 'pl-tree-fold ph' }),
          isRoot ? h('span', { className: 'pl-tree-pi', title: 'PiLine' }, 'P') : h(Avatar, { agent: { name, avatarSeed: t.avatarSeed || t.name || t.sessionId, avatarColor: t.avatarColor }, size: 16 }),
          h('span', { className: 'n' }, name),
          h('span', { className: 's' }, tr(TREE_STATE_LABEL[treeStateOf(t)])),
          /* 停留 0.4 秒后只出这一张卡：角色、实例号、（L1 任务标题／L2+ 环节名）、最后活跃。
             行本身的 title 已撤掉，避免两个提示打架。 */
          pop === t.key ? h('span', { className: 'pl-tree-pop', role: 'tooltip' },
            h('span', { className: 'k' }, tr('agents.tree.popRole')), h('span', { className: 'v' }, t.agentRole || '—'),
            h('span', { className: 'k' }, tr('agents.tree.popInstance')), h('span', { className: 'v' }, t.instanceId || '—'),
            t.depth === 1 ? [h('span', { className: 'k' }, tr('agents.tree.popTask')), h('span', { className: 'v' }, t.taskTitle || '—')] : null,
            t.depth >= 2 ? [h('span', { className: 'k' }, tr('agents.tree.popNode')), h('span', { className: 'v' }, t.nodeName || '—')] : null,
            h('span', { className: 'k' }, tr('agents.tree.popLastActive')), h('span', { className: 'v' }, when || tr('agents.tree.noActivity'))) : null);
      };
      const renderTree = node => { const kids = collapsed.has(node.key) ? [] : (node.children || []); return [row(node), ...kids.flatMap(renderTree)]; };
      /* 一条筛选行：状态分段、任务下拉靠左；展开／收起压成两个双箭头图标贴右。 */
      return h('div', { className: 'pl-tree' },
        hideTitle ? null : h('h4', null, tr('agents.tree.title')),
        h('div', { className: 'pl-tree-filters' },
          h('div', { className: 'pl-seg pl-tree-seg', role: 'group', 'aria-label': tr('agents.tree.f.status') },
            [['all', 'agents.tree.f.all'], ['running', 'agents.tree.st.running'], ['idle', 'agents.tree.st.idle'], ['done', 'agents.tree.st.completed']]
              .map(([k, label]) => h('button', { key: k, className: statusF === k ? 'on' : '', 'aria-pressed': statusF === k, title: tr(label), onClick: () => setStatusF(k) },
                tr(label), h('span', { className: 'pl-tree-cnt' }, counts[k])))),
          tasks.size ? h('select', { className: 'pl-select pl-tree-task', value: taskF, 'aria-label': tr('agents.tree.f.task'), title: taskF === 'all' ? tr('agents.tree.f.task') : (tasks.get(taskF) || ''), onChange: e => setTaskF(e.target.value) },
            h('option', { value: 'all' }, tr('agents.tree.f.task')),
            [...tasks].map(([id, label]) => h('option', { key: id, value: id, title: label }, shortTaskLabel(label, id)))) : null,
          h('div', { className: 'pl-tree-filters-r' },
            h('button', { className: 'pl-button pl-icon-btn', onClick: expandAll, title: tr('agents.tree.expandAll'), 'aria-label': tr('agents.tree.expandAll') }, h(ChevronsIcon, { up: false, size: 13 })),
            h('button', { className: 'pl-button pl-icon-btn', onClick: collapseAll, title: tr('agents.tree.collapseAll'), 'aria-label': tr('agents.tree.collapseAll') }, h(ChevronsIcon, { up: true, size: 13 })))),
        /* 空态分两种：本工作区压根没有派生的 Agent（提示去启动任务）／筛选把行筛没了。 */
        !items.length ? h('div', { className: 'pl-tree-empty' },
          shown.length
            ? [h('strong', null, tr('agents.tree.f.empty')), h('span', null, `${tr('agents.tree.f.status')}：${statusF === 'all' ? tr('agents.tree.f.all') : tr(TREE_STATE_LABEL[statusF] || 'agents.tree.f.all')}`)]
            : [h('strong', null, tr(nested.length ? 'agents.tree.noAgents' : 'empty.tree')), h('span', null, tr('empty.treeHint'))]) :
        items.map(root => h('div', { className: 'pl-tree-group', key: root.key }, renderTree(root))));
    }

    /* "Used by these nodes": derived from graph template assignments (node.agentId). */
    function usageOf(agentId, graphs) {
      const rows = [];
      for (const g of graphs || []) for (const n of g.nodes || []) if (n.agentId === agentId) rows.push({ graph: g.name, node: n.name });
      return rows;
    }

    /* In-page Agent surface shared by SA (global) and WA (workspace). The page
       is the same shape in both scopes; WA appends the read-only system block.
       Detail is a subview (not a Modal), so the two pages stay visually alike. */
    const agentKeyOf = name => String(name || '').trim().toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)
      || `agent-${Date.now().toString(36)}`;
    const modelsOf = a => {
      const list = Array.isArray(a?.models) ? a.models.filter(Boolean) : [];
      if (!list.length && a?.model) list.push(a.model);
      return [...new Set(list.map(x => String(x).trim()).filter(Boolean))];
    };
    /* 仅取字符串数组（节点 skills/models 与 Agent 同形）；缺键/脏值一律按 [] 处理。 */
    const strListOf = v => (Array.isArray(v) ? [...new Set(v.map(x => String(x == null ? '' : x).trim()).filter(Boolean))] : []);
    /* 来源 tag：全局 / 独有。SA 整页是全局定义，不能只看 shared: 前缀。 */
    const srcTagOf = (a, scope) => (scope === 'global' || isShared(a && a.id)) ? tr('workflows.srcGlobal') : tr('workflows.srcOwn');

    /* catalog 选项构造（Agent 编辑页与工作流节点属性共用同一套，替换逻辑只此一份）：
       group = Provider 名（分组标题）；label = Model Name（去 provider 前缀，保留 emoji）；
       value 保留 `provider:modelId` 以便 chip 显示原始 `provider/modelId`。 */
    const modelNameOf = raw => {
      let s = String(raw || '');
      const bar = s.lastIndexOf('|');
      if (bar >= 0) s = s.slice(bar + 1).trim();
      return s.trim() || String(raw || '');
    };
    const catalogModelOptions = catalog => {
      const list = [];
      for (const p of (catalog?.providers || [])) {
        for (const m of (p.models || [])) {
          list.push({
            value: `${p.id}:${m.id}`,
            label: modelNameOf(m.name || m.id),
            group: p.name || p.id,
            keywords: `${p.id} ${p.name || ''} ${m.id} ${m.name || ''}`,
          });
        }
      }
      return list;
    };
    /* chip 文本用原始 provider/modelId；title 用友好 Model Name。 */
    const modelValueLabel = v => String(v || '').replace(':', '/');
    const modelTitleOf = (v, options) => {
      const opt = (options || []).find(o => o.value === v);
      if (opt) return opt.label;
      const s = String(v || '');
      const i = s.indexOf(':');
      return i > 0 ? s.slice(i + 1) : s;
    };

    /* R22 B3 A1/D11A：Agent 卡单行密度目标 ≤56px（一屏 ≥12 张）。
       每行 = 头像(24) + 名称 + 短 id（A2，id 后 6 位等宽小字，title 完整 id）
       + 右侧弱化胶囊：模型 / 技能数 / 被引用数（A4，单复数走 pluralText）。
       Own/Global 降级为行尾微标签 + 卡 title；未配置模型（A3）降级为次要色小字。 */
    function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, catalog }) {
      const human = agent.kind === 'human';
      const models = modelsOf(agent);
      const shared = scope !== 'global' && isShared(agent.id);
      const globalScope = shared || scope === 'global';
      const source = globalScope ? tr('workflows.srcGlobal') : tr('workflows.srcOwn');
      /* 全局即模板（阶段 4）：SA 页的 Agent 模板卡也有「复制到工作区」；真人不是模板，
         全局直接可用，不出复制按钮。没有绑定工作区会话时按钮置灰。 */
      const canCopy = scope === 'global' ? !human : shared;
      const noSession = scope === 'global' && !latestWorkspaceSessionId();
      const modelLabel = v => {
        const s = String(v || '');
        const i = s.indexOf(':');
        const provider = i > 0 ? s.slice(0, i) : '';
        const id = i > 0 ? s.slice(i + 1) : s;
        for (const p of (catalog?.providers || [])) {
          if (provider && p.id !== provider) continue;
          const m = (p.models || []).find(x => x.id === id);
          if (m) {
            let label = String(m.name || m.id);
            const bar = label.lastIndexOf('|');
            if (bar >= 0) label = label.slice(bar + 1).trim();
            return label.replace(/^[^\p{L}\p{N}]+/u, '') || label;
          }
        }
        return id;
      };
      return h('div', {
        className: 'pl-agent-card' + (globalScope ? ' shared' : ''),
        title: `${agent.displayName || agent.name} · ${source} · ${agent.id}`,
        ...pressable(onOpen, { 'aria-label': tr('agents.openChat', { name: agent.displayName || agent.name }) }),
      },
        /* 2026-12-08 Geeson 定稿：头像是固定左上角的 grid 单元（不随内容浮动），
           名字放大一档、角色另起一行；不再显示 6 位随机码与「独有/全局」字眼（退到 title）。 */
        h('div', { className: 'av' }, h(Avatar, { agent, size: 40 })),
        h('div', { className: 'idn' },
          h('div', { className: 'name' },
            h('span', { className: 'txt' }, agent.displayName || agent.name),
            human ? h('span', { className: 'pl-badge human badge' }, tr('agents.kindHuman')) : null),
          h('div', { className: 'role', title: agent.role || '' }, agent.role || '')),
        h('div', { className: 'facts' },
          human ? null : (models.length
            ? h('span', { className: 'pill model', title: models.map(modelLabel).join('\n') }, modelLabel(models[0]), models.length > 1 ? ` +${models.length - 1}` : '')
            : h('span', { className: 'nomodel', title: tr('agents.noModel') }, tr('agents.noModel'))),
          human ? null : h('span', { className: 'pill' }, pluralText((agent.skills || []).length, tr('plural.skillOne'), tr('plural.skill'))),
          h('span', { className: 'pill', title: tr('agents.usedByHint') }, pluralText(usage, tr('plural.usedByOne'), tr('plural.usedBy'))),
          canCopy ? h('button', { className: 'pl-mini copy', disabled: busy || noSession, title: noSession ? tr('workflows.templateNeedWorkspace') : tr('workflows.copyToWorkspace'), onClick: e => { e.stopPropagation(); onCopy && onCopy(agent); } }, tr('workflows.copyToWorkspace')) : null));
    }

    function AgentCombo({ value, onChange, options, placeholder, onPick, ariaLabel }) {
      const [open, setOpen] = useState(false);
      const [active, setActive] = useState(0);
      const boxRef = useRef(null);
      const q = String(value || '').trim().toLowerCase();
      const filtered = useMemo(() => {
        const list = Array.isArray(options) ? options : [];
        if (!q) return list.slice(0, 80);
        return list.filter(o => String(o.keywords || `${o.label} ${o.sub || ''}`).toLowerCase().includes(q)).slice(0, 80);
      }, [q, options]);
      useEffect(() => {
        const onDoc = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', onDoc);
        return () => document.removeEventListener('mousedown', onDoc);
      }, []);
      const pick = o => { if (!o) return; onPick(o); setOpen(false); setActive(0); };
      const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))];
      const onKeyDown = e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, Math.max(0, filtered.length - 1))); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setActive(a => Math.max(a - 1, 0)); }
        else if (e.key === 'Enter') {
          e.preventDefault();
          if (open && current) pick(current);
          else pick({ value: String(value || '').trim(), label: String(value || '').trim(), free: true });
        } else if (e.key === 'Escape') { setOpen(false); }
      };
      return h('div', { className: 'pl-combo', ref: boxRef },
        h('input', { className: 'pl-combo-input', value, placeholder, 'aria-label': ariaLabel, onFocus: () => setOpen(true), onChange: e => { onChange(e.target.value); setOpen(true); setActive(0); }, onKeyDown }),
        open ? h('div', { className: 'pl-combo-menu', role: 'listbox' },
          filtered.length ? (() => {
            /* 选项带 group 时按 Provider 分组渲染：组标题只读（role=presentation）、
               不可点击，不占用键盘 active 索引（索引只指向 option）。 */
            let prevGroup = null;
            return filtered.map((o, i) => {
              const g = o.group || null;
              const head = g && g !== prevGroup ? h('div', { className: 'pl-combo-group', role: 'presentation' }, g) : null;
              prevGroup = g;
              return h(React.Fragment, { key: `${o.value}-${i}` },
                head,
                h('button', { type: 'button', role: 'option', 'aria-selected': i === active, className: 'pl-combo-option' + (i === active ? ' on' : ''), onMouseEnter: () => setActive(i), onClick: () => pick(o) },
                  h('span', { className: 't' }, o.label),
                  o.sub ? h('span', { className: 's' }, o.sub) : null));
            });
          })()
            : (String(value || '').trim()
              ? h('button', { type: 'button', className: 'pl-combo-option', onClick: () => pick({ value: String(value).trim(), label: String(value).trim(), free: true }) }, tr('agents.addToken', { v: String(value).trim() }))
              : h('div', { className: 'pl-combo-empty' }, tr('empty.noMatchItems')))) : null);
    }

    function AgentProfile({ agent, isNew, scope, graphs, act, busy, catalog, onClose, onCopy, initialKind, sessionId }) {
      const shared = scope !== 'global' && agent && isShared(agent.id);
      const readOnly = Boolean(shared);
      const [f, setF] = useState(() => {
        const displayName = agent?.displayName || agent?.name || '';
        const avatarSeed = agent?.avatarSeed || agent?.name || '';
        return {
          displayName,
          role: agent?.role || '',
          /* kind 只来自既有记录或新建入口（initialKind），编辑页没有类型字段。 */
          kind: agent?.kind || initialKind || 'agent',
          models: modelsOf(agent),
          basePrompt: agent?.basePrompt || '',
          avatarSeed,
          avatarColor: avatarBg({ avatarColor: agent?.avatarColor, avatarSeed: avatarSeed || displayName }),
          skills: Array.isArray(agent?.skills) ? [...agent.skills] : [],
          /* 归属技能：模板里带全文；工作区副本只有名字（内容在项目目录）。 */
          ownedSkills: parseOwnedSkills(agent?.ownedSkills),
        };
      });
      const human = f.kind === 'human';
      const [modelInput, setModelInput] = useState('');
      const [skillDialog, setSkillDialog] = useState(false);
      const [error, setError] = useState(null);
      const [dirty, setDirty] = useState(false);
      const [leave, setLeave] = useState(false);
      const [confirmDel, setConfirmDel] = useState(false);
      useEffect(() => { if (!confirmDel) return; const t = setTimeout(() => setConfirmDel(false), 3000); return () => clearTimeout(t); }, [confirmDel]);
      const usage = useMemo(() => agent ? usageOf(agent.id, graphs) : [], [agent, graphs]);
      /* 与工作流节点属性共用同一套 catalog 选项构造函数与显示名逻辑。 */
      const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);
      const modelLabel = v => modelTitleOf(v, modelOptions);
      const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setDirty(true); };
      const pickModel = o => {
        const v = String(o?.value || '').trim();
        if (!v) { setModelInput(''); return; }
        if (f.models.includes(v)) { setModelInput(''); return; }
        if (f.models.length >= 12) { setError(tr('agents.maxModels')); return; }
        set('models', [...f.models, v]); setModelInput('');
      };
      const removeModel = m => set('models', f.models.filter(x => x !== m));
      const shuffleAvatar = () => {
        setF(p => ({ ...p, avatarSeed: randomSeed(), avatarColor: MACARON_COLORS[Math.floor(Math.random() * MACARON_COLORS.length)] }));
        setDirty(true);
      };
      const save = async () => {
        if (readOnly) return;
        if (!String(f.displayName).trim()) { setError(tr('agents.nameEmpty')); return; }
        const models = human ? [] : f.models;
        const payload: any = {
          name: agent?.name || agentKeyOf(f.displayName),
          displayName: f.displayName.trim(),
          role: f.role,
          models,
          basePrompt: f.basePrompt,
          avatarSeed: f.avatarSeed || agentKeyOf(f.displayName),
          avatarColor: f.avatarColor || macaronFor(f.avatarSeed || f.displayName),
        };
        if (!human) {
          payload.skills = f.skills;
          payload.ownedSkills = f.ownedSkills;
        }
        /* 新建由入口（initialKind）决定 kind 并显式提交；既有 Agent/真人保存不提交 kind（不改 kind）。 */
        if (isNew) payload.kind = human ? 'human' : 'agent';
        else payload.agentId = agent.agentId || agent.id;
        const r = await act(isNew ? 'agent.create' : 'agent.save', payload, isNew ? tr('toast.agentCreated') : tr('toast.agentSaved'));
        if (r.ok) { setDirty(false); onClose(); } else setError(errText(r.error, r.code));
      };
      const remove = async () => {
        if (readOnly || !agent) return;
        if (!confirmDel) { setConfirmDel(true); return; }
        const r = await act('agent.delete', { agentId: agent.agentId || agent.id, confirm: true }, tr('toast.agentDeleted'));
        if (r.ok) onClose(); else setError(errText(r.error, r.code));
      };
      const requestClose = () => { if (dirty) setLeave(true); else onClose(); };
      const title = isNew ? (human ? tr('agents.newHuman') : tr('agents.newAgent')) : (f.displayName || 'Agent');
      const source = shared || scope === 'global' ? tr('workflows.srcGlobal') : tr('workflows.srcOwn');
      /* 顶部条（与工作流编辑器同构）：左侧方形图标返回；中间标题 + kind 徽标 + 来源徽标；
         右侧动作只有三种 —— 复制到工作区（仅只读共享卡）/ 删除（仅工作区独有、非新建，
         两段式确认，被引用时 disabled）/ 保存或创建（只读时不渲染）。底部 footer 已删除。 */
      const canDelete = !isNew && !readOnly && scope === 'workspace';
      /* 全局即模板（阶段 4）：SA（全局）里的 Agent 模板与工作区只读共享投影都能复制；
         真人不是模板，不提供复制。 */
      const canCopy = (readOnly || scope === 'global') && !human;
      const canSave = !readOnly;
      return h('div', { className: 'pl-agent-detail' },
        h('div', { className: 'pl-agent-detail-head' },
          h('button', { className: 'pl-button pl-icon-btn', onClick: requestClose, 'aria-label': tr('nav.backAgents'), title: tr('nav.backAgents') },
            h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
              h('path', { d: 'M10 3 L5 8 L10 13' }))),
          h('div', { className: 'title' }, h('span', { className: 'txt' }, title),
            human ? h('span', { className: 'pl-badge human' }, tr('agents.kindHuman')) : h('span', { className: 'pl-badge agent' }, 'Agent'),
            h('span', { className: 'pl-badge shared' }, source)),
          h('div', { className: 'pl-spacer' }),
          canCopy ? h('button', { className: 'pl-button', disabled: busy || (scope === 'global' && !latestWorkspaceSessionId()), title: scope === 'global' && !latestWorkspaceSessionId() ? tr('workflows.templateNeedWorkspace') : tr('workflows.copyToWorkspace'), onClick: () => onCopy && onCopy(agent) }, tr('workflows.copyToWorkspace')) : null,
          canDelete ? h('button', { className: 'pl-button danger', disabled: busy || usage.length > 0, title: usage.length ? tr('agents.deleteBlocked', { n: usage.length }) : tr('agents.softDeleteHint'), onClick: remove }, confirmDel ? tr('agents.deleteConfirm') : tr('common.delete')) : null,
          canSave ? h('button', { className: 'pl-button primary', disabled: busy, onClick: save }, isNew ? tr('common.create') : tr('common.save')) : null),
        leave ? h('div', { className: 'pl-agent-leave' },
          h('span', null, tr('agents.unsavedBadge')),
          h('span', { className: 'spacer' }),
          h('button', { className: 'pl-mini', onClick: () => { setLeave(false); save(); } }, tr('common.saveLeave')),
          h('button', { className: 'pl-mini', onClick: onClose }, tr('workflows.editor.discard')),
          h('button', { className: 'pl-mini', onClick: () => setLeave(false) }, tr('common.cancel'))) : null,
        h('div', { className: 'pl-agent-detail-grid' },
          h('div', { className: 'pl-agent-block' },
            h('div', { className: 'pl-agent-identity' },
              h(Avatar, { agent: { ...agent, ...f, avatarSeed: f.avatarSeed, avatarColor: f.avatarColor }, size: 'big' }),
              h('div', { className: 'who' },
                h('div', { className: 'n' }, f.displayName || tr('common.unnamed')),
                h('div', { className: 's' }, human ? tr('agents.humanGateBadge') : (f.role || tr('agents.noRole')))),
              readOnly ? null : h('button', { className: 'pl-mini', onClick: shuffleAvatar }, tr('common.shuffle'))),
            h('div', { className: 'pl-agent-form' },
              h('div', { className: 'field' }, h('label', null, tr('agents.nameField')), h('input', { value: f.displayName, disabled: readOnly, placeholder: tr('agents.namePlaceholder'), onChange: e => set('displayName', e.target.value) })),
              /* 编辑页不显示类型：kind 只从既有 agent 读取（用于真人卡隐藏模型/Skills/提示词），
                 新建默认 agent；角色字段单列全宽。 */
              h('div', { className: 'field' }, h('label', null, tr('agents.roleField')), h('input', { value: f.role, disabled: readOnly, placeholder: tr('agents.rolePlaceholder'), onChange: e => set('role', e.target.value) })),
              human ? null : h(React.Fragment, null,
                h('div', { className: 'field' },
                  h('label', null, tr('agents.modelField')),
                  h('div', { className: 'pl-model-chips' },
                    f.models.length ? f.models.map((m, i) => h('span', { key: m, className: 'pl-model-chip', title: modelLabel(m) },
                      i === 0 ? h('span', { className: 'def' }, tr('agents.modelDefault')) : null,
                      h('span', { className: 'txt' }, modelValueLabel(m)),
                      readOnly ? null : h('button', { 'aria-label': tr('agents.removeModel', { m: m }), onClick: () => removeModel(m) }, '×'))) : h('span', { className: 'pl-agent-note' }, tr('empty.models'))),
                  readOnly ? null : h(AgentCombo, { value: modelInput, onChange: setModelInput, options: modelOptions, placeholder: tr('agents.modelPlaceholder'), ariaLabel: tr('agents.modelSearchLabel'), onPick: pickModel })),
                h('div', { className: 'field' },
                  h('div', { className: 'pl-field-head' },
                    h('label', null, tr('agents.skillField')),
                    readOnly ? null : h('button', { className: 'pl-mini', disabled: busy, onClick: () => setSkillDialog(true) }, tr('skills.configTitle'))),
                  (() => {
                    const ownedNames = new Set(f.ownedSkills.map(item => item.name));
                    const refNames = f.skills.filter(name => !ownedNames.has(name));
                    return h(React.Fragment, null,
                      h('div', { className: 'pl-chip-row' },
                        refNames.length ? refNames.map(name => h('span', { key: name, className: 'pl-skill-chip' }, name,
                          readOnly ? null : h('button', { 'aria-label': tr('agents.removeSkill', { s: name }), onClick: () => set('skills', f.skills.filter(x => x !== name)) }, '×')))
                          : h('span', { className: 'pl-agent-note' }, tr('empty.skills'))),
                      f.ownedSkills.length ? h('div', { className: 'pl-agent-note' }, tr('skills.ownNames', { names: f.ownedSkills.map(item => item.name).join('、') })) : null);
                  })()),
                h('div', { className: 'field' }, h('label', null, tr('agents.promptField')), h(PromptField, { value: f.basePrompt, onChange: v => set('basePrompt', v), disabled: readOnly, height: 180, ariaLabel: tr('agents.promptField') }))))),
          h('div', { className: 'pl-agent-block' },
            h('h4', null, tr('agents.usedByTitle')),
            h('p', { className: 'pl-agent-hint' }, tr('agents.usedByHint')),
            usage.length
              ? usage.map((u, i) => h('div', { className: 'pl-agent-usage-row', key: i }, h('span', { className: 'u' }, h('strong', null, u.graph), h('span', { className: 'pl-muted' }, ' / '), u.node)))
              : h('div', { className: 'pl-agent-note' }, tr('empty.usedBy')),
            h('h4', { style: { marginTop: 14 } }, tr('agents.semanticsTitle')),
            h('div', { className: 'pl-agent-note' },
              human ? tr('agents.humanSemantics')
                : tr('agents.agentSemantics')),
            error ? h('div', { className: 'pl-error', style: { marginTop: 12 } }, error) : null)),
        skillDialog ? h(SkillConfigDialog, {
          scope, skills: f.skills, ownedSkills: f.ownedSkills, catalog,
          /* 当前主人＝正在编辑的这个 Agent：删除时宿主用它判定「引用者只有当前主人自己」。 */
          ownerRef: scope === 'workspace' && agent ? { kind: 'agent', name: agent.name } : null,
          getWorkspaceSkill: scope === 'workspace' ? name => skillAction('skill.get', { name }, sessionId) : null,
          saveWorkspaceSkill: scope === 'workspace' ? payload => skillAction('skill.save', payload, sessionId) : null,
          deleteWorkspaceSkill: scope === 'workspace' && agent ? name => skillAction('skill.delete', { name, owner: { kind: 'agent', name: agent.name } }, sessionId) : null,
          onApply: result => { setF(prev => ({ ...prev, skills: result.skills, ownedSkills: result.ownedSkills })); setDirty(true); },
          onClose: () => setSkillDialog(false),
        }) : null);
    }

    /* ===== 技能统计页（四来源模型，只读）=====
       全局面板＝系统技能页（SS）：A 系统全局 ＋ 全局模板的 C 节点技能／D Agent 技能；
       工作区面板＝工作区技能页（WS）：A ＋ B 工作区 ＋ 本工作区的 C/D。
       左侧清单（沿用工作流页左列表观感），点一条右侧出预览侧栏。
       来源筛选只有一项（全部／A／B 仅 WS／C／D，单选带数量）；搜索按名字与简介，与筛选是「且」；
       排序按名字／按引用数。合并、筛选、排序、计数、分组都是 src/shared/owned-skills.ts 的纯函数。 */
    function SkillsPage({ scope, sessionId = undefined }) {
      useLang();
      const [data, setData] = useState(null);
      const [error, setError] = useState(null);
      const [loading, setLoading] = useState(true);
      const [query, setQuery] = useState('');
      const [source, setSource] = useState('all');
      const [sortMode, setSortMode] = useState('name');
      const [selectedKey, setSelectedKey] = useState(null);
      const [preview, setPreview] = useState(null);
      const [previewState, setPreviewState] = useState('idle');
      /* 缺陷一加固：全局作用域下绑定会话被宿主拒绝时退回全局路由；workspaceFallback=true
         表示这次数据只含全局部分，页面给一句不刺眼的提示，不显示报错。 */
      const [fallback, setFallback] = useState(false);
      const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
          const r = await resolveSkillsStats({
            scope,
            sessionId,
            boundSessionId: scope === 'workspace' ? sessionId : latestWorkspaceSessionId(),
            workspaceStats: sid => skillAction('skills.stats', {}, sid),
            globalStats: async () => (await call('/api/piline/global/action', { method: 'POST', body: JSON.stringify({ type: 'skills.stats', payload: {} }) })).data,
          });
          if (!r.ok) throw new Error(r.error || 'skills.stats failed');
          setData(r.data);
          setFallback(r.workspaceFallback);
        } catch (e) {
          setError(String((e && e.message) || e));
          setData(null);
          setFallback(false);
        } finally { setLoading(false); }
      }, [scope, sessionId]);
      useEffect(() => { load(); }, [load]);
      const ws = data && data.workspace;
      const system = (data && data.system) || [];
      const globalOwned = (data && data.globalOwned) || [];
      /* SS 页条目 ＝ A（系统全局）＋ 全局模板的 C/D；WS 页条目 ＝ A ＋ B ＋ 本工作区 C/D。 */
      const entries = scope === 'workspace' ? [...system, ...((ws && ws.skills) || [])] : [...system, ...globalOwned];
      const counts = countSkillSources(entries, scope);
      const sourceOptions = [['all', 'common.all'], ['A', 'skills.typeSystem'],
        ...(scope === 'workspace' ? [['B', 'skills.typeWorkspace']] : []),
        ['C', 'skills.typeNode'], ['D', 'skills.typeAgent']];
      const filtered = sortSkillEntries(filterSkillEntriesBySource(searchSkillEntries(entries, query), source), sortMode);
      const sourceBadge = s => s === 'A' ? tr('skills.typeSystem')
        : s === 'B' ? tr('skills.typeWorkspace')
        : s === 'C' ? tr('skills.typeNode')
        : tr('skills.typeAgent');
      const shadowLabel = v => v === 'by-workspace' ? tr('skills.shadowedByWorkspace') : tr('skills.shadowedBySystem');
      const whoLabel = o => o && o.kind === 'agent'
        ? `Agent ${o.displayName || o.name}`
        : tr('skills.refNode', { graph: o && o.graphName, node: (o && (o.nodeName || o.nodeKey)) || '' });
      const scopeLabel = v => v === 'global' ? tr('skills.scopeGlobal') : tr('skills.scopeWorkspace');
      /* 选中条目的预览：skill.read 按条目的第一个来源读内容（C/D 多主人时带第一个主人定位）。 */
      const selected = selectedKey ? filtered.find(s => `${scope}:${s.name}` === selectedKey) || null : null;
      const previewKey = selected ? JSON.stringify([scope, selected.name, selected.sources, (selected.owners || [])[0] || null]) : '';
      useEffect(() => {
        if (!selected) { setPreview(null); setPreviewState('idle'); return undefined; }
        let alive = true;
        setPreview(null);
        setPreviewState('loading');
        const reqSource = (selected.sources && selected.sources[0]) || 'A';
        const firstOwner = (reqSource === 'C' || reqSource === 'D') ? ((selected.owners || [])[0] || null) : null;
        const payload = {
          name: selected.name,
          source: reqSource,
          ...(firstOwner ? { owner: { kind: firstOwner.kind, name: firstOwner.name, graphName: firstOwner.graphName, nodeKey: firstOwner.nodeKey } } : {}),
        };
        const p = scope === 'workspace'
          ? skillAction('skill.read', payload, sessionId)
          : call('/api/piline/global/action', { method: 'POST', body: JSON.stringify({ type: 'skill.read', payload }) });
        p.then(r => {
          if (!alive) return;
          if (r && r.ok === false) throw new Error(r.error || 'skill.read failed');
          setPreview((r && r.data) || null);
          setPreviewState('ok');
        }).catch(() => {
          if (!alive) return;
          setPreview(null);
          setPreviewState('error');
        });
        return () => { alive = false; };
      }, [previewKey]);
      const openKey = k => { setSelectedKey(selectedKey === k ? null : k); };
      const title = tr('skills.pageTitle');
      const emptyKey = filtered.length || !entries.length
        ? (scope === 'workspace' ? 'skills.emptyWorkspace' : 'skills.emptySystem')
        : query.trim() ? 'skills.emptySearch'
        : 'skills.emptyFiltered';
      /* 预览「来自」小节的逐行清单：目录来源写实际路径，主人逐行列出；
         目录不在与同名覆盖的提示也并进这一节。 */
      const fromLines = s => {
        const lines: string[] = [];
        const sources = normalizeSkillSources(s.sources);
        if (sources.includes('A')) lines.push(tr('skills.fromSystemPath', { path: s.path || '' }));
        if (sources.includes('B')) lines.push(tr('skills.fromProjectPath', { path: s.path || `${((ws && ws.dir) || '')}/${s.name}` }));
        for (const o of (s.owners || [])) lines.push(whoLabel(o));
        if (s.missing) lines.push(tr('skills.missingPath', { path: s.path || '' }));
        if (s.shadowed) lines.push(shadowLabel(s.shadowed));
        return lines;
      };
      /* 预览小节：统一的小标题＋内容，每节都在，没有内容的写「无」。 */
      const skSec = (label, body) => h('div', { className: 'pl-sk-sec' },
        h('div', { className: 'pl-sk-sec-label' }, label), body);
      const previewBody = (() => {
        /* 预览窗固定在右列不随页面滚动；「预览」标题在窗体外层（与左侧「Skills」同级），
           内容过长时在预览窗内部滚动；读取失败只写进「文件」小节，不整块报错。 */
        let inner;
        if (!selected) inner = h('div', { className: 'pl-wf-empty pl-wf-preview-empty' }, h('strong', null, tr('skills.previewEmpty')));
        else {
          /* 引用清单剔除主人（D1 A）：主人已在「来自」列出，只列主人以外的使用者。 */
          const refs = skillRefsExceptOwners(selected.refs || [], selected.owners || []);
          const sources = normalizeSkillSources(selected.sources);
          const skillMd = preview && preview.files ? String(preview.files['SKILL.md'] || '') : '';
          const fileNames = preview && preview.files ? Object.keys(preview.files) : [];
          const binaries = preview && Array.isArray(preview.binaries) ? preview.binaries : [];
          const filesBody = previewState === 'error'
            ? h('span', { className: 'pl-skills-note warn' }, tr('skills.previewError'))
            : h(React.Fragment, null,
              fileNames.length ? h('ul', { className: 'pl-sk-files' }, fileNames.map(f => h('li', { key: f }, f)))
                : h('span', { className: 'pl-muted' }, tr('skills.noneValue')),
              binaries.length ? h('div', { className: 'pl-skills-note' }, tr('skills.binariesNote', { names: binaries.join('、') })) : null,
              previewState === 'loading' ? h('div', { className: 'pl-muted', style: { padding: '8px 0' } }, tr('common.loading')) : null,
              previewState === 'ok' && skillMd ? h('div', { className: 'pl-md pl-ws-preview-md pl-sk-body', dangerouslySetInnerHTML: { __html: renderMarkdown(skillMd) } }) : null);
          const lines = fromLines(selected);
          inner = h(React.Fragment, null,
          h('div', { className: 'pl-sk-subject' },
            h('span', { className: 't' }, selected.name),
            h('span', { className: 'badges' },
              sources.map(s => h('span', { key: s, className: 'pl-badge' }, sourceBadge(s))))),
          h('p', { className: 'pl-sk-desc' }, selected.description || tr('skills.noneValue')),
          skSec(tr('skills.fromTitle'), lines.length
            ? h('ul', { className: 'pl-sk-from-list' }, lines.map((t, i) => h('li', { key: `f-${i}` }, t)))
            : h('span', { className: 'pl-muted' }, tr('skills.noneValue'))),
          skSec(tr('skills.refsTitle'), refs.length
            ? h('ul', { className: 'pl-sk-refs' }, refs.map((r, i) => h('li', { key: `r-${i}` }, `${scopeLabel(r.scope)} · ${whoLabel(r)}`)))
            : h('span', { className: 'pl-muted' }, tr('skills.refsOnlyNone'))),
          skSec(tr('skills.filesTitle'), filesBody));
        }
        return h('div', { className: 'pl-wf-preview-card pl-sk-preview' },
          h('div', { className: 'pl-sk-preview-body' }, inner));
      })();
      return h('div', { className: 'pl-agent-page pl-skills-page' },
        h('div', { className: 'pl-agent-toolbar' },
          h('input', { className: 'pl-agent-search', value: query, placeholder: tr('skills.searchPlaceholder'), 'aria-label': tr('skills.searchPlaceholder'), onChange: e => setQuery(e.target.value) }),
          h('div', { className: 'pl-seg', role: 'group', 'aria-label': tr('skills.sourceFilterLabel') },
            sourceOptions.map(([key, i18n]) => h('button', { key, className: source === key ? 'on' : '', 'aria-pressed': source === key, onClick: () => setSource(key) },
              tr(i18n), h('span', { className: 'cnt' }, counts[key] || 0)))),
          h('div', { className: 'pl-seg', role: 'group', 'aria-label': tr('skills.sortLabel') },
            [['name', 'skills.sortName'], ['refs', 'skills.sortRefs']].map(([key, i18n]) => h('button', { key, className: sortMode === key ? 'on' : '', 'aria-pressed': sortMode === key, onClick: () => setSortMode(key) }, tr(i18n)))),
          h('div', { className: 'pl-spacer' }),
          h('span', { className: 'pl-agent-count' }, tr('skills.count', { n: filtered.length })),
          h('button', { className: 'pl-button', disabled: loading, onClick: load }, tr('common.refresh'))),
        scope === 'workspace' && ws && !ws.projectRootFound ? h('div', { className: 'pl-skills-note warn' }, tr('skills.wsRootHint', { path: ws.projectRoot })) : null,
        error ? h('div', { className: 'pl-skills-note warn' }, tr('skills.loadError', { error })) : null,
        !error && !loading && scope === 'global' && !latestWorkspaceSessionId() ? h('div', { className: 'pl-skills-note' }, tr('skills.workspaceUnavailable')) : null,
        !error && !loading && fallback ? h('div', { className: 'pl-skills-note' }, tr('skills.workspaceRefsFallback')) : null,
        h('div', { className: 'pl-wfws-body' },
          h('div', { className: 'pl-wf-libcol' },
            h('section', { className: 'pl-agent-section' },
              h('div', { className: 'pl-agent-section-head' }, h('h3', null, title), h('span', { className: 'count' }, filtered.length)),
              filtered.length ? h('div', { className: 'pl-skill-grid', role: 'list' }, filtered.map(s => {
                const key = `${scope}:${s.name}`;
                const on = selectedKey === key;
                /* 点卡片选中（再点一次取消/换卡切换）；选中态只换描边与底色，不展开简介全文，盒子尺寸不变。全文看右侧预览，悬停 title 显示全文。 */
                /* 归属一行普通小字：多个主人写第一个并加「等 N 处」；无主人时按目录来源写。 */
                const owners = s.owners || [];
                const fromText = owners.length
                  ? (owners.length > 1
                    ? tr('skills.fromMore', { who: whoLabel(owners[0]), n: owners.length })
                    : tr('skills.fromOwner', { who: whoLabel(owners[0]) }))
                  : normalizeSkillSources(s.sources).includes('A') ? tr('skills.fromSystem')
                  : normalizeSkillSources(s.sources).includes('B') ? tr('skills.fromProject')
                  : null;
                return h('div', {
                  className: (on ? 'pl-skill-card on' : 'pl-skill-card'), key, role: 'listitem', 'aria-selected': on, tabIndex: 0,
                  title: s.description || '',
                  onClick: () => openKey(key),
                  onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openKey(key); } },
                },
                  h('div', { className: 'head' },
                    h('span', { className: 'name' }, s.name),
                    h('span', { className: 'badges' },
                      normalizeSkillSources(s.sources).map(x => h('span', { key: x, className: 'pl-badge' }, sourceBadge(x))),
                      s.missing ? h('span', { key: 'missing', className: 'pl-badge both' }, tr('skills.statusMissing')) : null,
                      s.shadowed ? h('span', { key: 'shadow', className: 'pl-badge' }, tr('skills.shadowedTag')) : null)),
                  s.description ? h('div', { className: 'desc' }, s.description) : h('div', { className: 'desc' }, tr('skills.noneValue')),
                  fromText ? h('div', { className: 'foot pl-skill-from' }, fromText) : null);
              })) : h('div', { className: 'pl-empty', style: { padding: '18px 0' } }, loading ? tr('common.loading') : tr(emptyKey, emptyKey === 'skills.emptySearch' ? { q: query.trim() } : undefined)))),
          h('div', { className: 'pl-wf-maincol' },
            h('div', { className: 'pl-agent-section-head' }, h('h3', null, tr('skills.previewTitle'))),
            previewBody)));
    }

    function AgentPage({ scope, agents, graphs, act, busy, copyAgent, sessionId }) {
      const [query, setQuery] = useState('');
      const [detail, setDetail] = useState(null);
      const [catalog, setCatalog] = useState({ providers: [], skills: [] });
      useEffect(() => {
        let alive = true;
        const q = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
        call('/api/piline/catalog' + q).then(r => { if (alive) setCatalog(r.data || { providers: [], skills: [] }); }).catch(() => {});
        return () => { alive = false; };
      }, [sessionId]);
      const all = Array.isArray(agents) ? agents : [];
      const local = scope === 'global' ? [] : all.filter(a => !isShared(a.id));
      const global = all.filter(a => scope === 'global' || isShared(a.id));
      const needle = query.trim().toLowerCase();
      const filter = a => !needle || [a.displayName, a.name, a.role, ...(modelsOf(a)), ...(a.skills || [])].join(' ').toLowerCase().includes(needle);
      const sort = list => [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(a.displayName || a.name || '').localeCompare(String(b.displayName || b.name || '')));
      const localList = sort(local.filter(filter));
      const globalList = sort(global.filter(filter));
      const usageCount = id => usageOf(id, graphs).length;
      const open = (agent, isNew = false, initialKind = 'agent') => setDetail({ agent, isNew, initialKind });
      const onCopy = agent => { if (copyAgent) copyAgent(agent); };
      if (detail) return h('div', { className: 'pl-agent-page' },
        h('div', { className: 'pl-agent-body' },
          h(AgentProfile, { agent: detail.agent, isNew: detail.isNew, initialKind: detail.initialKind, scope, graphs, act, busy, catalog, sessionId, onClose: () => setDetail(null), onCopy })));
      const total = local.length + global.length;
      const groups = scope === 'global'
        ? [{ key: 'global', title: tr('workflows.templateGroup'), list: globalList }]
        : [{ key: 'local', title: tr('workflows.groupOwn'), list: localList }, { key: 'global', title: tr('workflows.srcGlobal'), list: globalList }];
      const empty = g => h('div', { className: 'pl-agent-empty' },
        h('strong', null, g.key === 'local' ? tr('empty.agentsOwn') : (scope === 'global' ? tr('empty.agentsShared') : tr('empty.agentsGlobal'))),
        h('span', null, g.key === 'local' ? tr('empty.agentsOwnHint') : (scope === 'global' ? tr('empty.agentsSharedHint') : tr('empty.agentsGlobalHint'))),
        g.key === 'local' || scope === 'global' ? h('div', { className: 'pl-agent-empty-actions' },
          h('button', { className: 'pl-button primary', disabled: busy, onClick: () => open(null, true, 'agent') }, scope === 'global' ? tr('agents.newShared') : tr('agents.newAgent')),
          h('button', { className: 'pl-button', disabled: busy, onClick: () => open(null, true, 'human') }, tr('agents.newHuman'))) : null);
      /* 组内两段：Agent 在前、真人后置；各自保持 createdAt 倒序（先 sort 后分段），两段之间虚线分隔；
         只有一段时不渲染分隔线；组计数仍是 Agent+真人总数。 */
      const cardGrid = list => h('div', { className: 'pl-agent-grid' }, list.map(a => h(AgentCard, { key: a.id, agent: a, scope, usage: usageCount(a.id), busy, catalog, onOpen: () => open(a), onCopy })));
      const groupBody = g => {
        if (!g.list.length) return empty(g);
        const agents = g.list.filter(a => a.kind !== 'human');
        const humans = g.list.filter(a => a.kind === 'human');
        if (!humans.length) return cardGrid(agents);
        if (!agents.length) return cardGrid(humans);
        return h(React.Fragment, null, cardGrid(agents), h('div', { className: 'pl-agent-human-sep', role: 'presentation' }), cardGrid(humans));
      };
      return h('div', { className: 'pl-agent-page' },
        scope === 'global' ? h('div', { className: 'pl-skills-note' }, tr('workflows.templateNote')) : null,
        h('div', { className: 'pl-agent-toolbar' },
          h('input', { className: 'pl-agent-search', value: query, placeholder: tr('workflows.palette.searchPlaceholder'), 'aria-label': tr('workflows.palette.searchPlaceholder'), onChange: e => setQuery(e.target.value) }),
          h('div', { className: 'pl-spacer' }),
          h('span', { className: 'pl-agent-count' }, tr('agents.count', { n: total })),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: () => open(null, true, 'agent') }, scope === 'global' ? tr('agents.newShared') : tr('agents.newAgent')),
          h('button', { className: 'pl-button', disabled: busy, onClick: () => open(null, true, 'human') }, tr('agents.newHuman'))),
        h('div', { className: 'pl-agent-body' },
          groups.map(g => h('section', { className: 'pl-agent-section', key: g.key },
            h('div', { className: 'pl-agent-section-head' }, h('h3', null, g.title), h('span', { className: 'count' }, g.list.length)),
            groupBody(g)))));
    }

    function GlobalPanel({ ctx }) {
      const theme = usePluginTheme();
      useLang();
      const { state, error, reload, updatedAt }: any = usePiline('global');
      const design = usePiline('globalDesign');
      const [tab, setTab] = useState('workflows');
      const [busy, setBusy] = useState(false);
      const [toast, setToast] = useState(null);
      const [selectedGraph, setSelectedGraph] = useState(null);
      const [dialog, setDialog] = useState(null);
      /* 复制模板到工作区的结果弹框（阶段 4）：列出新建/复用、写入与跳过的技能、警告，
         并给「打开工作区」入口跳到绑定的 WW／WA。 */
      const [copyResult, setCopyResult] = useState(null);
      const overlayKeyRef = useRef(null);
      if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
      const tick = useStoreTick();
      const tickAtEdit = useRef(null);
      useEffect(() => { if (!toast || toast.sticky) return; const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);
      const draftOpen = !!dialog;
      useEffect(() => { if (draftOpen) { if (tickAtEdit.current === null) tickAtEdit.current = tick; } else tickAtEdit.current = null; }, [draftOpen, tick]);
      const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;

      const act = useCallback(async (type, payload, doneMessage) => {
        setBusy(true);
        const result = await postAction('global', type, payload);
        setBusy(false);
        if (result.ok) { if (doneMessage !== false) setToast({ text: doneMessage || tr('toast.updated') }); return { ok: true }; }
        setToast({ text: errText(result.error, result.code), kind: 'error' });
        return result;
      }, []);
      /* Copy a template into the workspace bound to this page (phase 4: templates
         are instantiated, not auto-cloned). No bound workspace session → refuse
         with a hint instead of posting into the void. */
      const copyToWorkspace = async (type, payload) => {
        if (!latestWorkspaceSessionId()) {
          setToast({ text: tr('workflows.templateNeedWorkspace'), kind: 'error' });
          return { ok: false };
        }
        setBusy(true);
        const result = await postAction('workspace', type, payload, latestWorkspaceSessionId());
        setBusy(false);
        if (result.ok) { setCopyResult({ type, result: (result.data && result.data.result) || {} }); return { ok: true }; }
        setToast({ text: errText(result.error, result.code), kind: 'error' });
        return result;
      };

      if (error && !state) return h(PlRoot, null, h('div', { className: 'pl-error' }, tr('toast.loadErrorGlobal', { error: error }), h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button primary', onClick: reload }, tr('common.retry')))));
      if (!state) return h(PlRoot, null, h('div', { className: 'pl-skel', 'aria-label': tr('common.loading') }, [0, 1, 2].map(i => h('div', { key: i, className: 'pl-skel-row' }))));
      const g = state.global || {};
      const meta = g.meta || {};
      const graphs = design.state?.graphs || [];
      const agents = design.state?.agents || [];

      return h(PlRoot, { className: 'pl-root pl-page-global' },
        h('div', { className: 'pl-head' },
          h('div', { className: 'pl-brand' }, h(Icon, { size: 16 }), h('div', null, h('h1', null, 'PiLine'), h('p', null, tr('nav.pageGlobal')))),
          h('div', { className: 'pl-tabs', role: 'tablist', 'aria-label': tr('nav.viewGlobal') },
            [['workflows', tr('nav.tabWorkflows')], ['agents', tr('nav.tabAgents')], ['skills', tr('nav.tabSkills')], ['settings', tr('nav.tabSettings')]].map(([key, label]) => h('button', {
              key, role: 'tab', 'aria-selected': tab === key, className: tab === key ? 'on' : '',
              onClick: () => { setTab(key); setDialog(null); },
            }, label))),
          h('div', { className: 'pl-spacer' }),
          latestWorkspaceSessionId() ? h('button', { className: 'pl-button ghost', title: latestWorkspaceSessionId(), onClick: () => { try { ctx?.uiWorkspace?.openSession?.(latestWorkspaceSessionId()); } catch {} } }, tr('nav.backSession')) : null,
          h(LiveBadge, { updatedAt: design.updatedAt || updatedAt }),
          h(ThemeButton),
          h(LangButton),
          (error || sseState.phase !== 'open') ? h('button', { className: 'pl-button ghost', onClick: () => { reload(); load('globalDesign'); } }, tr('common.refresh')) : null),
        dataMoved ? h('div', { className: 'pl-fresh' }, h('span', null, tr('common.dataMoved')), h('button', { className: 'pl-mini', onClick: () => { reload(); load('globalDesign'); } }, tr('common.viewLatest'))) : null,
        tab === 'workflows' ? h('div', { className: 'pl-page pl-page-workflows' },
          design.state
            ? h(WorkflowWorkspace, {
                scope: 'global', graphs, agents, act, busy, setToast, setDialog,
                selectedId: selectedGraph, onSelect: setSelectedGraph, copyToWorkspace,
                ctx, surface: 'main',
              })
            : h('div', { className: 'pl-skel', 'aria-label': tr('common.loadingWorkflow') }, [0, 1, 2].map(i => h('div', { key: i, className: 'pl-skel-row' }))))
          : tab === 'agents' ? h('div', { className: 'pl-page pl-page-agents' },
            h(AgentPage, {
              scope: 'global',
              agents,
              graphs,
              act,
              busy,
              sessionId: latestWorkspaceSessionId(),
              copyAgent: a => copyToWorkspace('agent.instantiate', { agentId: a.sourceId || a.id }),
            }))
          : tab === 'skills' ? h('div', { className: 'pl-page pl-page-skills' }, h(SkillsPage, { scope: 'global' }))
          : h('div', { className: 'pl-page pl-page-settings' },
            h('div', { className: 'pl-global-grid' },
              h('div', { className: 'pl-card pl-global-card' },
                h('h3', null, tr('settings.instanceSection')),
                h('div', { className: 'pl-kv' }, h('span', null, tr('settings.pluginVersion')), h('strong', null, meta.pluginVersion || '—')),
                h('div', { className: 'pl-kv' }, h('span', null, tr('settings.globalSchema')), h('strong', null, `v${meta.schemaVersion || '—'}`)),
                h('div', { className: 'pl-kv' }, h('span', null, tr('settings.instanceId')), h('code', null, meta.instanceId || '—')),
                h('div', { className: 'pl-kv' }, h('span', null, tr('settings.globalLibrary')), h('code', { title: g.dbPath }, g.dbPath || '—'))),
              h('div', { className: 'pl-card pl-global-card' },
                h('h3', null, tr('settings.globalSettingsTitle')),
                g.settings?.length ? g.settings.map(x => h('div', { className: 'pl-kv' }, h('span', null, x.key), h('strong', null, x.value))) : h('div', { className: 'pl-empty', style: { padding: '18px 0' } }, tr('empty.globalSettings'))),
              h('div', { className: 'pl-card pl-global-card' },
                h('h3', null, tr('settings.workspacesTitle')),
                state.workspaces?.length ? state.workspaces.map(w => h('div', { className: 'pl-ws-row', key: w.id },
                  h('div', null, h('strong', null, w.title || w.path), h('div', { className: 'pl-muted pl-mono', title: w.path }, w.path)),
                  h('span', { className: 'pl-muted' }, tr('settings.sessionCount', { n: w.sessions })))) : h('div', { className: 'pl-empty', style: { padding: '18px 0' } }, tr('empty.workspaces')))),
            h('div', { className: 'pl-global-note' }, tr('settings.workspaceHint'))),
        h(OverlaySlot, { id: overlayKeyRef.current },
          dialog ? h(Prompt, { ...dialog, busy, onClose: () => setDialog(null) }) : null,
          copyResult ? (() => {
            const r = copyResult.result;
            const agents = r.agents || [];
            const skills = r.skills || [];
            const skipped = r.skipped || [];
            const warnings = r.warnings || [];
            const line = (label, names) => h('div', { className: 'pl-kv' },
              h('span', null, label), h('strong', null, names));
            return h(Modal, { onClose: () => setCopyResult(null), label: copyResult.type === 'agent.instantiate' ? tr('instantiate.titleAgent') : tr('instantiate.titleWorkflow') },
              h('h2', null, copyResult.type === 'agent.instantiate' ? tr('instantiate.titleAgent') : tr('instantiate.titleWorkflow')),
              r.graphName ? line(tr('instantiate.workflowCreated'), r.graphName) : null,
              agents.map((a, i) => line(a.reused ? tr('instantiate.agentReused') : tr('instantiate.agentCreated'), a.name || a.agentId)),
              skills.length ? line(tr('instantiate.skills'), skills.join('、')) : null,
              skipped.length ? line(tr('instantiate.skipped'), skipped.join('、')) : null,
              warnings.length ? warnings.map((w, i) => h('div', { key: `w-${i}`, className: 'pl-kv' },
                h('span', null, tr('instantiate.warnings')), h('strong', null, w))) : null,
              h('div', { className: 'pl-newtask-actions' },
                h('button', { className: 'pl-button', onClick: () => setCopyResult(null) }, tr('common.close')),
                h('button', { className: 'pl-button primary', onClick: () => { setCopyResult(null); try { ctx?.uiWorkspace?.openSession?.(latestWorkspaceSessionId()); } catch {} } }, tr('instantiate.open'))));
          })() : null),
        toast ? h(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null);
    }

  /* ---------- WS 设置页（interaction-spec-v1 §6.30 重构） ----------
     一级分组菜单（.pl-ws-menu）＋ 右侧单栏正文（.pl-ws-stage）：
     ① 项目提示词（输入编辑器 ＋ 合成预览工具）
     ② 默认与表格（默认任务负责人 ＋ 任务表列内联排序配置）
     ③ 外观与语言（主题与语言即时切换）
     ④ 工作区概览（纯只读：统计磁贴 ＋ 环境路径 ＋ 最近任务目录）
     与全局 settings 页签（SS，profile 级）互不共用状态。 */
  const WS_MENU_GROUPS = [
    { id: 'prompt', key: 'ws.nav.prompt' },
    { id: 'preferences', key: 'ws.nav.preferences' },
    { id: 'appearance', key: 'ws.nav.appearance' },
    { id: 'overview', key: 'ws.nav.overview' },
  ];
  function InlineColumnList({ columns, onApply }: any) {
    const [order, setOrder] = useState(columns);
    const [dragId, setDragId] = useState(null);
    const [overId, setOverId] = useState(null);
    const [error, setError] = useState(false);
    const orderKey = columns.join(',');
    useEffect(() => { setOrder(columns); }, [orderKey]);
    const commit = async next => {
      setOrder(next);
      const ok = await onApply(next);
      setError(!ok);
    };
    const toggle = id => {
      const has = order.includes(id);
      if (has && TASK_COLUMNS_REQUIRED.includes(id)) return;
      commit(has ? order.filter(x => x !== id) : [...order, id]);
    };
    const moved = (from, to) => {
      if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
      const next = order.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    };
    const drop = id => {
      if (dragId === null) return;
      const from = order.indexOf(dragId), to = order.indexOf(id);
      setDragId(null); setOverId(null);
      const next = moved(from, to);
      if (next) commit(next);
    };
    const step = (id, delta) => {
      const from = order.indexOf(id);
      const next = moved(from, from + delta);
      if (next) commit(next);
    };
    const rows = [...order, ...TASK_COLUMNS.filter(id => !order.includes(id))];
    return h('div', { className: 'pl-ws-colwrap' },
      h('div', { className: 'pl-ws-collist', role: 'list', 'aria-label': tr('ws.columnsTitle') },
        rows.map(id => {
          const shown = order.includes(id);
          const required = TASK_COLUMNS_REQUIRED.includes(id);
          const label = tr(TASK_COLUMN_LABELS[id]);
          return h('div', {
            key: id, role: 'listitem',
            className: 'pl-ws-colitem' + (overId === id ? ' over' : '') + (dragId === id ? ' dragging' : ''),
            draggable: shown,
            onDragStart: e => { if (!shown) return; setDragId(id); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch {} },
            onDragOver: e => { if (!shown || dragId === null) return; e.preventDefault(); if (overId !== id) setOverId(id); },
            onDragLeave: () => setOverId(v => (v === id ? null : v)),
            onDrop: e => { if (!shown) return; e.preventDefault(); drop(id); },
            onDragEnd: () => { setDragId(null); setOverId(null); },
          },
            h('input', { type: 'checkbox', id: 'pl-ws-col-' + id, checked: shown, disabled: required, onChange: () => toggle(id) }),
            h('label', { htmlFor: 'pl-ws-col-' + id, title: required ? tr('tasks.colRequired') : '' }, label),
            required ? h('span', { className: 'req' }, tr('ws.colRequiredTag')) : null,
            h('button', {
              className: 'pl-colpop-grip', type: 'button', 'aria-label': tr('tasks.colGripAria', { name: label }),
              title: tr('tasks.colDragHint'), tabIndex: shown ? 0 : -1,
              onKeyDown: e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(id, e.key === 'ArrowUp' ? -1 : 1); } },
            }, '⠿'));
        })),
      error ? h('div', { className: 'pl-colpop-err' }, tr('tasks.colSaveFailed')) : null);
  }
  function WorkspaceSettingsPage({ state, act, busy, setToast, ctx }: any) {
    const [activeGroup, setActiveGroup] = useState('prompt');
    const maxChars = 131072;
    const saved = String(state?.workspaceSettings?.projectPrompt || '');
    const info = state?.workspaceInfo || {};
    const [draft, setDraft] = useState(saved);
    useEffect(() => { setDraft(saved); }, [saved]);
    const chars = [...draft].length;
    const dirty = draft !== saved;
    const saveDisabled = busy || !dirty || chars > maxChars;
    const savePrompt = async () => {
      const r = await act('workspace.prompt.save', { prompt: draft }, tr('ws.toastSaved'));
      return r.ok;
    };

    /* 运行任务的隐藏快照副本（id 以 clone: 开头）与全局共享 Agent 的只读引用
       （id 以 shared: 开头，宿主按工作区 agents 表校验、选中即 400）都不进用户可选下拉。 */
    const agents = (state?.agents || []).filter(a => a.kind === 'agent' && !/^(clone|shared):/.test(String(a.id || '')));
    /* 下拉选项文案：显示名在候选集合内重名且显示名 ≠ 名称时追加「（名称）」区分；
       显示名等于名称的（含重名）永远只显示一个。 */
    const wsAgentLabel = a => {
      const display = String(a.displayName || a.name || '');
      const name = String(a.name || '');
      const dupes = agents.filter(x => String(x.displayName || x.name || '') === display);
      return (dupes.length > 1 && display !== name) ? `${display}（${name}）` : display;
    };
    const published = (state?.graphs || []).filter(g => g.versionStatus === 'published');
    const nodeOptions: any = [];
    for (const g of published) for (const n of (g.nodes || [])) if (String(n.prompt || '').trim() !== '') nodeOptions.push({ id: n.id, label: `${g.name} · ${n.name}` });
    const [agentId, setAgentId] = useState('');
    const [nodeId, setNodeId] = useState('');
    const [preview, setPreview] = useState(null);
    const [previewError, setPreviewError] = useState('');
    const generate = async () => {
      if (!agentId) return;
      const r = await act('workspace.prompt.preview', { agentId, nodeId: nodeId || undefined }, false);
      if (r.ok) { setPreview(String(r.data?.text ?? '')); setPreviewError(''); }
      else { setPreview(null); setPreviewError(tr('ws.previewFailed') + (r.error ? `：${errText(r.error, r.code)}` : '')); }
    };
    const copyPreview = async () => {
      const text = String(preview ?? '');
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
        else {
          const ta = document.createElement('textarea');
          ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px';
          document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
        }
        setToast({ text: tr('ws.toastCopied') });
      } catch { setToast({ text: tr('ws.taskDirsCopyFailed'), kind: 'error' }); }
    };

    /* 列配置：与任务表列配置共用同一份 state.taskColumns 真值与同一 action task.columns.set，
       内联渲染，即时生效。 */
    const wsServerColumns = (() => {
      const raw = Array.isArray(state?.taskColumns) ? state.taskColumns.filter(id => TASK_COLUMNS.includes(id)) : [];
      return raw.length ? raw : TASK_COLUMNS;
    })();
    const wsApplyColumns = async next => {
      const r = await act('task.columns.set', { columns: next }, tr('ws.toastSaved'));
      return r.ok;
    };
    /* 默认任务负责人：下拉（未删除 kind=agent）＋不设置；脏时才可保存。 */
    const wsAgents = (state?.agents || []).filter(a => a.kind === 'agent' && !/^(clone|shared):/.test(String(a.id || '')));
    const savedOwner = String(state?.workspaceSettings?.defaultL1Agent || '');
    const [ownerDraft, setOwnerDraft] = useState(savedOwner);
    useEffect(() => { setOwnerDraft(savedOwner); }, [savedOwner]);
    const ownerDirty = ownerDraft !== savedOwner;
    const saveOwner = async () => {
      const r = await act('workspace.defaultL1Agent.set', { agentId: ownerDraft }, tr('ws.toastSaved'));
      return r.ok;
    };
    /* 任务目录：只读 action 一次性取回；点击路径沿用 openResource 通道，失败降级复制路径。 */
    const [dirsData, setDirsData] = useState(null);
    const [dirsFailed, setDirsFailed] = useState(false);
    useEffect(() => {
      let dead = false;
      (async () => {
        const r = await act('workspace.taskDirs.get', {}, false);
        if (dead) return;
        if (r.ok) { setDirsData({ root: String(r.data?.root || ''), tasks: Array.isArray(r.data?.tasks) ? r.data.tasks : [] }); setDirsFailed(false); }
        else setDirsFailed(true);
      })();
      return () => { dead = true; };
    }, []);
    const wsDshAddress = abs => 'dsh-resource://file/absolute/' + String(abs || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
    const wsOpenDir = async dir => {
      try {
        const sidebar = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
        if (sidebar && typeof sidebar.openResource === 'function') { sidebar.openResource(wsDshAddress(dir)); return; }
      } catch { /* 落到复制 */ }
      try { await navigator.clipboard.writeText(dir); setToast({ text: tr('ws.toastCopied') }); }
      catch { setToast({ text: tr('ws.taskDirsCopyFailed'), kind: 'error' }); }
    };
    /* 外观：与顶部 ThemeButton / LangButton 共用同一 store 与持久化键。 */
    const wsTheme = usePluginTheme();
    const wsLang = useLang();

    const kv = (labelKey: any, valueNode: any) => h('div', { className: 'pl-kv' }, h('span', null, tr(labelKey)), valueNode);
    const pathNode = (path: any) => h('code', { title: path }, String(path || '—'));

    /* 配置文件（阶段 6「进 Git」）：config/ 目录状态 + 导出 / 导入（导入先确认）。 */
    const cfg = state?.configFiles || null;
    const cfgTs = value => (value ? h('code', { title: String(value) }, new Date(value).toLocaleString()) : h('span', null, tr('ws.configNever')));
    const [cfgConfirm, setCfgConfirm] = useState(false);
    const cfgExport = async () => { setCfgConfirm(false); await act('config.export', {}, tr('toast.configExported')); };
    const cfgImport = async () => { setCfgConfirm(false); await act('config.import', { overwrite: false }, tr('toast.configImported')); };

    const wsMenu = h('nav', { className: 'pl-ws-menu', role: 'tablist', 'aria-label': tr('ws.sectionNavAria') },
      WS_MENU_GROUPS.map(g => h('button', {
        key: g.id, type: 'button', role: 'tab',
        className: activeGroup === g.id ? 'on' : '',
        'aria-selected': activeGroup === g.id,
        onClick: () => setActiveGroup(g.id),
      }, tr(g.key))));

    const promptStage = h('div', { className: 'pl-ws-stage', role: 'tabpanel', 'aria-label': tr('ws.nav.prompt') },
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-prompt' },
        h('h3', null, tr('ws.projectPromptTitle')),
        h('p', { className: 'pl-ws-desc' }, tr('ws.projectPromptDesc')),
        saved === '' ? h('div', { className: 'pl-ws-hint-banner' }, tr('ws.projectPromptEmptyHint')) : null,
        h('div', { className: 'pl-field', style: { marginBottom: 0 } },
          h(PromptField, { value: draft, onChange: setDraft, height: 260, ariaLabel: tr('ws.projectPromptTitle') })),
        h('div', { className: 'pl-ws-meta-row' },
          h('span', { className: 'pl-muted pl-mono' }, tr('ws.projectPromptChars', { used: chars, max: maxChars })),
          h('button', { className: 'pl-button primary', disabled: saveDisabled || busy, onClick: savePrompt }, tr('common.save')))),
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-preview' },
        h('h3', null, tr('ws.previewTitle')),
        h('p', { className: 'pl-ws-desc' }, tr('ws.previewNote')),
        h('div', { className: 'pl-ws-preview-bar' },
          h('div', { className: 'pl-field' },
            h('label', { htmlFor: 'pl-ws-preview-agent' }, tr('ws.previewAgentLabel')),
            h('select', { id: 'pl-ws-preview-agent', className: 'pl-select', value: agentId, onChange: e => { setAgentId(e.target.value); setPreview(null); setPreviewError(''); } },
              h('option', { value: '' }, tr('ws.previewAgentPlaceholder')),
              agents.map(a => h('option', { key: a.id, value: a.id }, wsAgentLabel(a))))),
          h('div', { className: 'pl-field' },
            h('label', { htmlFor: 'pl-ws-preview-node' }, tr('ws.previewNodeLabel')),
            h('select', { id: 'pl-ws-preview-node', className: 'pl-select', value: nodeId, onChange: e => { setNodeId(e.target.value); setPreview(null); setPreviewError(''); } },
              h('option', { value: '' }, tr('ws.previewNodeNone')),
              nodeOptions.map(o => h('option', { key: o.id, value: o.id }, o.label)))),
          h('button', { className: 'pl-button primary', style: { height: 30 }, disabled: busy || !agentId, onClick: generate }, tr('ws.previewGenerate'))),
        previewError ? h('p', { className: 'pl-muted', role: 'alert', style: { marginTop: 10 } }, previewError) : null,
        preview != null && !previewError
          ? h('div', { className: 'pl-ws-pre-wrap' },
              h('div', { className: 'pl-ws-pre-head' },
                h('span', { className: 'pl-mono' }, `${[...preview].length} chars`),
                h('button', { className: 'pl-mini', type: 'button', onClick: copyPreview }, tr('ws.previewCopy'))),
              h('div', { className: 'pl-md pl-ws-preview-md', dangerouslySetInnerHTML: { __html: renderMarkdown(preview) } }))
          : h('div', { className: 'pl-ws-pre-empty' }, tr('ws.previewEmpty'))));

    const preferencesStage = h('div', { className: 'pl-ws-stage', role: 'tabpanel', 'aria-label': tr('ws.nav.preferences') },
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-owner' },
        h('h3', null, tr('ws.defaultOwnerTitle')),
        h('p', { className: 'pl-ws-desc' }, tr('ws.defaultOwnerHint')),
        h('div', { className: 'pl-ws-owner-bar' },
          h('select', { id: 'pl-ws-default-owner', className: 'pl-select', 'aria-label': tr('ws.defaultOwnerTitle'), value: ownerDraft, onChange: e => setOwnerDraft(e.target.value) },
            h('option', { value: '' }, tr('ws.defaultOwnerUnset')),
            wsAgents.map(a => h('option', { key: a.id, value: a.id }, wsAgentLabel(a)))),
          h('button', { className: 'pl-button primary', disabled: busy || !ownerDirty, onClick: saveOwner }, tr('common.save')))),
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-columns' },
        h('div', { className: 'pl-ws-subhead' },
          h('h3', { style: { margin: 0 } }, tr('ws.columnsTitle')),
          h('span', { className: 'pl-muted', style: { fontSize: 'var(--pl-font-xs)', fontWeight: 400 } }, tr('tasks.colDragHint'))),
        h('p', { className: 'pl-ws-desc' }, tr('ws.columnsDesc')),
        h(InlineColumnList, { columns: wsServerColumns, onApply: wsApplyColumns })));

    const appearanceStage = h('div', { className: 'pl-ws-stage', role: 'tabpanel', 'aria-label': tr('ws.nav.appearance') },
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-appearance' },
        h('h3', null, tr('ws.appearanceTitle')),
        h('p', { className: 'pl-ws-desc' }, tr('ws.appearanceDesc')),
        h('div', { className: 'pl-ws-setting-row' },
          h('div', { className: 'pl-ws-setting-meta' },
            h('div', { className: 'lbl' }, tr('ws.appearanceThemeLabel'))),
          h('div', { className: 'pl-ws-setting-ctl' },
            h('div', { className: 'pl-seg', role: 'group', 'aria-label': tr('ws.appearanceThemeLabel') },
              PL_THEME_MODES.map(mode => h('button', {
                key: mode, type: 'button', className: wsTheme.mode === mode ? 'on' : '',
                'aria-pressed': wsTheme.mode === mode, onClick: () => setPluginTheme(mode),
              }, tr('theme.' + mode)))))),
        h('div', { className: 'pl-ws-setting-row' },
          h('div', { className: 'pl-ws-setting-meta' },
            h('div', { className: 'lbl' }, tr('ws.appearanceLangLabel'))),
          h('div', { className: 'pl-ws-setting-ctl' },
            h('div', { className: 'pl-seg', role: 'group', 'aria-label': tr('ws.appearanceLangLabel') },
              PL_LANGS.map(l => h('button', {
                key: l, type: 'button', className: wsLang === l ? 'on' : '',
                'aria-pressed': wsLang === l, onClick: () => setLang(l),
              }, l === 'zh' ? (LANG_BUTTON_PARTS[0] || '中文') : (LANG_BUTTON_PARTS[1] || 'EN'))))))));

    const overviewStage = h('div', { className: 'pl-ws-stage', role: 'tabpanel', 'aria-label': tr('ws.nav.overview') },
      h('div', { className: 'pl-ws-stats', id: 'pl-ws-sec-stats' },
        h('div', { className: 'pl-ws-stat' }, h('span', { className: 'v' }, String(info.taskCount ?? '—')), h('span', { className: 'k' }, tr('ws.statTasks'))),
        h('div', { className: 'pl-ws-stat' }, h('span', { className: 'v' }, String(info.graphCount ?? '—')), h('span', { className: 'k' }, tr('ws.statWorkflows'))),
        h('div', { className: 'pl-ws-stat' }, h('span', { className: 'v' }, String(info.agentCount ?? '—')), h('span', { className: 'k' }, tr('ws.statAgents'))),
        h('div', { className: 'pl-ws-stat' }, h('span', { className: 'v' }, String(info.humanCount ?? '—')), h('span', { className: 'k' }, tr('ws.statHumans')))),
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-info' },
        h('h3', null, tr('ws.envPathsTitle')),
        h('p', { className: 'pl-ws-desc' }, tr('ws.infoDesc')),
        kv('ws.infoWorkspacePath', pathNode(info.workspacePath)),
        kv('ws.infoDbPath', pathNode(info.dbPath)),
        kv('ws.taskDirsRootLabel', pathNode(dirsData?.root || '')),
        kv('ws.infoSchemaVersion', h('strong', null, info.schemaVersion == null ? '—' : `v${info.schemaVersion}`))),
      h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-dirs' },
        h('h3', null, tr('ws.taskDirsTitle')),
        h('p', { className: 'pl-ws-desc' }, tr('ws.taskDirsDesc')),
        dirsFailed
          ? h('p', { className: 'pl-muted', role: 'alert' }, tr('ws.taskDirsLoadFailed'))
          : h(React.Fragment, null,
              h('p', { className: 'pl-muted', style: { margin: '0 0 6px', fontSize: 'var(--pl-font-xs)' } }, tr('ws.taskDirsNaming')),
              !dirsData || (dirsData.tasks || []).length === 0
                ? h('p', { className: 'pl-muted' }, tr('ws.taskDirsEmpty'))
                : h('div', { className: 'pl-taskdirs-list' },
                    dirsData.tasks.map((item, i) => h('div', { className: 'pl-taskdirs-row', key: item.taskId || i },
                      h('span', { className: 'pl-id' }, item.displayId || ''),
                      h('span', { className: 'pl-taskdirs-title', title: item.title }, item.title || ''),
                      h('span', { className: 'pl-taskdirs-status' }, taskStatusText(item.status)),
                      item.exists
                        ? h('button', { type: 'button', className: 'pl-taskdirs-path', title: item.dir, 'aria-label': tr('ws.taskDirsOpen'), onClick: () => wsOpenDir(item.dir) }, item.dir)
                        : h('span', { className: 'pl-taskdirs-path pl-taskdirs-missing' }, tr('ws.taskDirsMissing'))))))));

    /* 配置文件卡片（阶段 6「进 Git」）：与概览各卡同形；导入按钮先确认再提交。 */
    const configCard = h('div', { className: 'pl-card pl-ws-panel', id: 'pl-ws-sec-config' },
      h('h3', null, tr('ws.configTitle')),
      h('p', { className: 'pl-ws-desc' }, tr('ws.configDesc')),
      cfg == null
        ? h('p', { className: 'pl-muted', role: 'alert' }, tr('ws.taskDirsLoadFailed'))
        : h(React.Fragment, null,
            kv('ws.configDirLabel', pathNode(cfg.dir)),
            kv('ws.configAgentFiles', String(cfg.agentCount ?? 0)),
            kv('ws.configWorkflowFiles', String(cfg.workflowCount ?? 0)),
            kv('ws.configLastExport', cfgTs(cfg.lastExportAt)),
            kv('ws.configLastImport', cfgTs(cfg.lastImportAt)),
            cfg.lastError ? h('p', { className: 'pl-muted', role: 'alert', style: { margin: '6px 0 0' } }, `${tr('ws.configExportError')}：${cfg.lastError.message || ''}`) : null,
            h('div', { className: 'pl-ws-owner-bar', style: { marginTop: 10 } },
              h('button', { className: 'pl-button', disabled: busy, onClick: cfgExport }, tr('ws.configExportBtn')),
              cfgConfirm
                ? h('button', { className: 'pl-button danger', disabled: busy, onClick: cfgImport, title: tr('ws.configImportConfirm') }, tr('ws.configImportConfirmBtn'))
                : h('button', { className: 'pl-button', disabled: busy, onClick: () => setCfgConfirm(true) }, tr('ws.configImportBtn')))));

    return h('div', { className: 'pl-ws-shell' },
      wsMenu,
      activeGroup === 'prompt' ? promptStage
        : activeGroup === 'preferences' ? preferencesStage
        : activeGroup === 'appearance' ? appearanceStage
        : h('div', { className: 'pl-ws-stage', role: 'tabpanel', 'aria-label': tr('ws.nav.overview') }, overviewStage, configCard));
  }

    /* ---------- slot-facing components ---------- */
    const TAB_ID = 'piline.workspace';
    const TAB_KIND = 'pilineWorkspace';
    function WorkspaceSidebar(props) { return h(WorkspacePanel, { sessionId: props && props.sessionId, compact: true, ctx: props && props.ctx }); }
    class CrashBoundary extends React.Component { constructor(...a) { super(...a); this.state = {}; } static getDerivedStateFromError(error) { return { error }; } componentDidCatch(error, info) { (window as any).__plCrash = String(error && error.stack || error) + " :: " + String(info && info.componentStack || "").slice(0, 500); } render() { return this.state.error ? h("pre", { style: { whiteSpace: "pre-wrap", fontSize: "var(--pl-font-xs)", color: "var(--dsw-alias-state-error-primary)" } }, String(this.state.error)) : this.props.children; } }
    function TabTitle() { return h('span', { className: 'pl-rt-title' }, h(Icon, { size: 16 }), 'PiLine'); }

    return {
      /* `theme` stays declared for compatibility, but the plugin no longer
         reads or writes it: PiLine paints its own palette (see themeStore). */
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'theme', 'uiWorkspace', 'layout'],
      apply(ctx) {
        // Styles install once per client run; the effect cleanup removes them,
        // so an HMR reload never leaves a stale sheet behind.
        ctx.effect(() => {
          const style = document.createElement('style');
          style.setAttribute('data-piline', 'plugin');
          style.textContent = [CSS, CSS2, CSS3, CSS4, CSS5].join('\n');
          document.head.appendChild(style);
          return () => { style.remove(); };
        }, 'piline: client styles');
        // Plugin-local theme: read the stored mode, resolve `auto` through the
        // OS preference, and follow system switches while in auto. The sweep
        // covers roots that were painted before this effect ran.
        ctx.effect(() => {
          themeStore.mode = readThemeMode();
          themeStore.resolved = resolveThemeMode(themeStore.mode);
          paintPluginRoots();
          notifyTheme();
          let mql = null;
          const onSystemTheme = () => {
            if (themeStore.mode !== 'auto') return;
            const next = resolveThemeMode('auto');
            if (next === themeStore.resolved) return;
            themeStore.resolved = next;
            paintPluginRoots();
            notifyTheme();
          };
          try {
            if (typeof matchMedia === 'function') {
              mql = matchMedia('(prefers-color-scheme: dark)');
              if (mql && typeof mql.addEventListener === 'function') mql.addEventListener('change', onSystemTheme);
            }
          } catch { mql = null; }
          try { (window as any).__pilineTheme = themeStore; } catch {}
          return () => { try { if (mql && typeof mql.removeEventListener === 'function') mql.removeEventListener('change', onSystemTheme); } catch {} };
        }, 'piline: plugin theme');
        // Host -> Client push channel: one EventSource per page, kept for the
        // whole client run and closed by the effect on unload/HMR. The state
        // object doubles as a live probe for verification tools.
        ctx.effect(() => {
          ensureStream();
          try { (window as any).__pilineSse = sseState; } catch {}
          const watchdog = setInterval(watchdogStream, SSE_WATCHDOG_TICK_MS);
          return () => {
            clearInterval(watchdog);
            try { stream?.close(); } catch {}
            stream = null;
            sseState.phase = 'closed';
          };
        }, 'piline: sse push');
        // Backgrounded pages can have their stream parked: on return, refresh
        // every loaded scope once (workspace used to be the only one doing this).
        ctx.effect(() => {
          const onVisible = () => { if (document.visibilityState === 'visible') refreshLoadedScopes(); };
          document.addEventListener('visibilitychange', onVisible);
          return () => document.removeEventListener('visibilitychange', onVisible);
        }, 'piline: visibility refresh');

        /* Custom chat Action Card body for PiLine human gates. The proposal
           fence is emitted by the L0/main session (subagent cards are ignored by
           DSH), the L1 tool requests it through the root session. */
        ctx.effect(() => {
          const ac = ctx.get?.('actionCards') || ctx.actionCards || null;
          try { (window as any).__pilineActionCards = Boolean(ac && typeof ac.register === 'function'); } catch {}
          if (!ac || typeof ac.register !== 'function') return;
          try {
            return ac.register({
              action: 'piline_gate',
              Body: GateCardBody,
            });
          } catch { return; }
        }, 'piline: action card body');

        /* B1：输入框下方的关卡引导卡（按任务状态直接出，不经模型转抄）。 */
        try {
          ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({ name: 'conversation.composer.dock', id: 'piline-gate-guide', order: 5 },
            props => h(GateGuide, { sessionId: props && props.sessionId, ctx })));
        } catch (error) { /* 宿主没有这个插槽时静默跳过，面板入口不受影响 */ try { (window as any).__pilineGuideError = String(error?.message || error); } catch {} }
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID, kind: TAB_KIND, priority: 'builtin', keepMounted: true, title: () => 'PiLine', icon: () => h(Icon, { size: 16 }),
          guide: [{ id: 'workspace', order: 15, title: () => tr('nav.workspaceGuide'), description: () => tr('nav.workspaceGuideDesc'), icon: (props: any) => h(Icon, { size: 28, ...(props || {}) }) }],
        }), 'piline: workspace tab type');
        // Left sidebar entry = global configuration (main#piline).
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'piline' }, guarded('nav.slotGlobal', props => h(GlobalPanel, { ctx }))));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'piline', order: 20, label: () => 'PiLine' }, props => h(Icon, props)));
        // Workspace-scoped right sidebar (compact quick view), like Context.
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, guarded('nav.slotWorkspace', props => h(WorkspaceSidebar, { sessionId: props && props.sessionId, ctx }))));
        ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, TabTitle));
        /* C：浮层插槽——抽屉/模态渲染到宿主 shell.overlay（root 级 list slot，
           位于所有列之上、滚动容器之外、点击穿透，occupant 自行 opt-in 指针事件）。
           id 用自有值 piline.overlay，不覆盖宿主条目。注入失败保持
           overlayLive=false，OverlaySlot 回落为面板内渲染。 */
        try {
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'piline.overlay' }, () => h(OverlayMount, null)));
          overlayLive = true;
        } catch { overlayLive = false; }
        // Workspace entry = the right Sidebar's PiLine tab only; no conversation
        // header button and no conversation.view tab (2026-12-07 entry model).
      },
    };

    function Icon({ size, className }) {
      const s = size || 16;
      /* §6.16 I1：与 icon.svg 同一套 C 版字形（P + 节点圆点）。
         侧栏容器常按 flex + 固定格宽排版，svg 不带显式尺寸与 class 时会被压成 0 宽，
         表现为「PiLine 没有图标」——这里把尺寸、class 与颜色一起写死，走 currentColor 单色。 */
      return h('svg', {
        className: className ? `pl-nav-icon ${className}` : 'pl-nav-icon',
        width: s, height: s, /* 视窗按字形实际范围收：整箱留给 32×32 时，16px 下描边只剩 4px 宽，肉眼近似「没有图标」。 */
        viewBox: '8 6 19 22', fill: 'none',
        style: { width: s, height: s, flex: 'none', display: 'block' }, 'aria-hidden': true,
      },
      h('path', { d: 'M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10', stroke: 'currentColor', strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('circle', { cx: 22.4, cy: 24.4, r: 2.6, fill: 'currentColor' }));
    }

}
