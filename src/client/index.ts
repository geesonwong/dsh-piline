/* PiLine browser half (TypeScript source). Built by esbuild into lib/client.js,
   wrapped as window.__ModuleLoader__.load({ id, factory(require) { ... } }) —
   the wrapper lives in the build script banner/footer, not here. */
declare const require: (id: string) => any;

export function pilineClientFactory(require) {
    const React = require('react');
    const { useState, useEffect, useMemo, useCallback, useRef } = React;
    const h = React.createElement;

    const CSS = `
/* 自有 token 层（视觉底座）：间距/圆角/字号/阴影/时长全部收敛到 --pl-* 变量；
   颜色一律继续走 --dsw-alias-*，此处禁止新增硬编码色值。 */
.pl-root{
  --pl-space-1:4px; --pl-space-2:8px; --pl-space-3:12px; --pl-space-4:16px; --pl-space-5:22px;
  --pl-radius-1:6px; --pl-radius-2:8px; --pl-radius-3:12px;
  --pl-font-xs:10.5px; --pl-font-sm:11.5px; --pl-font-md:12.5px; --pl-font-lg:13px; --pl-font-xl:18px;
  --pl-shadow-1:var(--pl-shadow-1); --pl-shadow-2:0 6px 18px rgba(0,0,0,.10);
  --pl-line-height:var(--pl-line-height); --pl-dur-1:120ms; --pl-dur-2:200ms;
  /* 负责人列统一规则（选项 B，同时服务任务行与节点行）：
     负责人列定宽（宽档 col.pl-c2=14%、中档 96px、窄档 68px），行内内容不换行不溢出；
     任务行 = 头像 18 + 姓名（可省略）+ L1 徽标；节点行不放 L1 徽标（层级由
     Agent 树与任务行表达），只保留头像 + 完成/确认按钮，保证中档 96px 内零溢出。 */
}
.pl-root{height:100%;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--pl-font-lg)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;padding:var(--pl-space-5) 26px 44px;box-sizing:border-box}
.pl-root *{box-sizing:border-box}
.pl-root button,.pl-root input,.pl-root select,.pl-root textarea{font:inherit;color:inherit}
.pl-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px}
.pl-brand{display:flex;align-items:center;gap:10px}
.pl-mark{width:30px;height:30px;border-radius:9px;background:linear-gradient(145deg,var(--dsw-alias-brand-primary),color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,#7c5cff));color:var(--dsw-alias-bg-base);display:grid;place-items:center;font-weight:800;font-size:var(--pl-font-lg);letter-spacing:.04em}
.pl-brand h1{font-size:var(--pl-font-xl);margin:0;font-weight:750;letter-spacing:-.02em}
.pl-brand p{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px}
.pl-tabs{display:flex;gap:2px;margin:0 10px}
.pl-tabs button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-md);padding:6px 11px;border-radius:var(--pl-radius-2);cursor:pointer}
.pl-tabs button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-tabs button.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-spacer{flex:1}
.pl-live{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-live .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
.pl-live.on .dot{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.pl-live.on{color:var(--dsw-alias-label-primary)}
.pl-live .t{font-family:ui-monospace,Menlo,monospace;font-size:9.5px}
.pl-workspace{font-family:ui-monospace,Menlo,monospace;font-size:11px;color:var(--dsw-alias-label-secondary);max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-sub{color:var(--dsw-alias-label-secondary);font-size:11px}
.pl-button{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-button:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.pl-button.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.pl-button.primary:hover{filter:brightness(.96)}
.pl-button.ghost{background:transparent}
.pl-button.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
.pl-button:disabled{opacity:.5;cursor:not-allowed}
.pl-toolbar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:10px}
.pl-seg{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);padding:2px}
.pl-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);padding:var(--pl-space-1) 9px;border-radius:var(--pl-radius-1);cursor:pointer}
.pl-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:650}
.pl-focus{height:28px;padding:0 10px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);display:inline-flex;align-items:center;gap:7px;cursor:pointer}
.pl-focus .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-border-l2)}
.pl-focus.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-focus.on .dot{background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.pl-focus .en{font-family:ui-monospace,Menlo,monospace;font-size:9px;color:var(--dsw-alias-label-secondary);letter-spacing:.04em}
.pl-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);overflow:hidden;box-shadow:var(--pl-shadow-1)}
.pl-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
.pl-table th{height:34px;text-align:left;padding:0 var(--pl-space-3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-table th:last-child{text-align:right;padding-right:20px}
.pl-table td{padding:0 var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-table tr:last-child td{border-bottom:0}
.pl-wf td{height:34px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:650;font-size:12px}
.pl-wf:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-task td{min-height:48px;height:auto;background:var(--dsw-alias-bg-layer-1);cursor:pointer;padding-left:24px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent)}
.pl-task:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.pl-node td{height:38px;background:var(--dsw-alias-bg-layer-2);padding-left:52px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);font-size:var(--pl-font-sm)}
.pl-node:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-2))}
.pl-node.active td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}
.pl-node.blocked td{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-chev-btn{border:0;background:none;color:var(--dsw-alias-label-secondary);font-size:9px;width:13px;padding:0;cursor:pointer;flex:none}
.pl-chev-btn:hover{color:var(--dsw-alias-brand-primary)}
.pl-flex{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}
.pl-wf-name{font-size:12px}
.pl-count{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400}
.pl-id{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);font-weight:700;flex:none}
.pl-pri{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;font-family:ui-monospace,Menlo,monospace;font-size:9px;font-weight:700;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);flex:none}
.pl-pri.p0{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.pl-pri.p1{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.pl-pri.p4{color:var(--dsw-alias-state-idle-primary)}
.pl-title{font-weight:650;font-size:var(--pl-font-md);cursor:pointer;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:96px;white-space:nowrap}
.pl-task .pl-flex{flex-wrap:wrap;row-gap:3px}
.pl-title:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
.pl-cycle{font-family:ui-monospace,Menlo,monospace;font-size:9.5px;color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-st{display:inline-grid;place-items:center;width:20px;height:20px;flex:none}
.pl-st svg{width:18px;height:18px;overflow:visible}
.pl-st .ring{fill:none;stroke:currentColor;stroke-width:2}
.pl-st.done{color:var(--dsw-alias-state-success-primary)}
.pl-st.done path{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pl-st.run{color:var(--dsw-alias-brand-primary)}
.pl-st.run .arc{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-dasharray:14 36;animation:plspin 1.1s linear infinite;transform-origin:center}
.pl-st.run .dot{fill:currentColor}
.pl-st.block{color:var(--dsw-alias-state-warn-primary)}
.pl-st.block rect{fill:currentColor;animation:plbreathe 2s ease-in-out infinite}
.pl-st.term{color:var(--dsw-alias-label-secondary)}
.pl-st.term rect{fill:currentColor}
.pl-st.todo{color:var(--dsw-alias-border-l2)}
.pl-todo .ring{stroke:var(--dsw-alias-border-l2)}
.pl-pstatus{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-pstatus.run{color:var(--dsw-alias-brand-primary)}
.pl-pstatus.done{color:var(--dsw-alias-state-success-primary)}
.pl-pstatus.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-status{display:flex;align-items:center;justify-content:flex-end;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
@keyframes plspin{to{transform:rotate(360deg)}}
@keyframes plbreathe{0%,100%{opacity:.5}50%{opacity:1}}
@media (prefers-reduced-motion: reduce){.pl-st.run .arc,.pl-st.block rect{animation:none}}
.pl-time{color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:10px}
.pl-muted{color:var(--dsw-alias-label-secondary)}
.pl-node-no{width:18px;height:18px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2);display:inline-grid;place-items:center;font-family:ui-monospace,Menlo,monospace;font-size:9px;color:var(--dsw-alias-label-secondary);flex:none}
.pl-node-no.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-node-no.cur{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.pl-node-no.blk{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.pl-chip{font-size:9.5px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1);margin-left:2px}
.pl-mini{height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-mini:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.pl-empty{padding:50px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px}
.pl-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:14px;margin-bottom:6px}
.pl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:var(--pl-space-3)}
.pl-gcard{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:14px;cursor:pointer}
.pl-gcard:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-gcard.on{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.pl-gcard h3{margin:0 0 var(--pl-space-1);font-size:var(--pl-font-lg)}
.pl-gcard p{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:var(--pl-line-height)}
.pl-gmeta{display:flex;align-items:center;gap:6px;margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:10px;flex-wrap:wrap}
.pl-gmeta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px}
.pl-gactions{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}
.pl-badge{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;font-size:9.5px;font-weight:600;letter-spacing:.04em;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}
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
.pl-glabel{fill:var(--dsw-alias-state-warn-primary);font-size:9px}
.pl-gnode{position:absolute;width:120px;min-height:68px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);padding:var(--pl-space-2) 9px;box-shadow:0 1px 2px rgba(16,24,40,.05);cursor:pointer;text-align:left}
.pl-gnode:hover{border-color:var(--dsw-alias-brand-primary)}
.pl-gnode.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.pl-gnode .gname{font-weight:650;font-size:var(--pl-font-sm);display:flex;align-items:center;gap:5px;padding-right:var(--pl-space-5);color:var(--dsw-alias-label-primary)}
.pl-gnode .kind{font-size:9px;color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-gnode .gagent{display:flex;align-items:center;gap:5px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden}
.pl-gnode .gprompt{margin-top:5px;color:var(--dsw-alias-label-secondary);font-size:9.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-gnode .gstatus{position:absolute;right:6px;top:6px}
.pl-gnode.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.pl-gnode.is-run{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-gnode.is-block{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.pl-gnode.marker{width:44px;min-height:44px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:22px}
.pl-gnode.marker .marker-icon{font-size:10px;line-height:1;color:var(--dsw-alias-brand-primary)}
.pl-gnode.marker .marker-label{font-size:8.5px;line-height:1;color:var(--dsw-alias-label-secondary)}
.pl-gnode.marker.start{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}
.pl-gnode.marker.end{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.pl-gnode.marker.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.pl-gnode.marker.is-done .marker-icon{color:var(--dsw-alias-state-success-primary)}
.pl-gnode .gxy{margin-top:var(--pl-space-1);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:8.5px}
.pl-inspector{width:300px;flex:none;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);padding:14px;overflow:auto;border-radius:0 12px 12px 0}
.pl-inspector h3{margin:0 0 3px;font-size:var(--pl-font-lg);font-weight:650}
.pl-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:var(--pl-line-height)}
.pl-canvas-split{display:flex;min-height:440px}
.pl-canvas-split .pl-canvas-wrap{border-radius:var(--pl-radius-3) 0 0 12px}
.pl-canvas-foot{display:flex;align-items:center;gap:var(--pl-space-2);padding:9px var(--pl-space-3);border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap}
.pl-edge-list{display:grid;gap:var(--pl-space-1);margin-top:6px}
.pl-edge-row{text-align:left;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);border-radius:var(--pl-radius-1);padding:5px 7px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit}
.pl-edge-row:hover,.pl-edge-row.sel{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.pl-instance-band{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap;font-size:var(--pl-font-sm)}
.pl-instance-band .pl-id{flex:none}
/* workflow gallery/editor two-state (spec §5) */
.pl-wf-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:var(--pl-space-3);flex-wrap:wrap}
.pl-wf-head h2{margin:0;font-size:15px}
.pl-wf-head p{margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:11px}
.pl-gcard.dashed{border-style:dashed;background:transparent;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:150px;color:var(--dsw-alias-label-secondary)}
.pl-gcard.dashed:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.pl-gcard.dashed .plus{font-size:24px;line-height:1;margin-bottom:6px}
.pl-gcard .foot{margin-top:auto;display:flex;align-items:center;gap:6px;padding-top:10px}
.pl-editor-head{display:flex;align-items:center;gap:7px;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap}
.pl-editor-title{font-weight:650;font-size:var(--pl-font-lg);display:flex;align-items:center;gap:7px;min-width:0}
.pl-editor-title .ver{font-family:ui-monospace,Menlo,monospace;font-size:11px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-agent-pool{width:190px;flex:none;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);padding:var(--pl-space-3);overflow:auto}
.pl-agent-pool .label{font-size:10px;font-weight:650;letter-spacing:.05em;color:var(--dsw-alias-label-secondary)}
.pl-agent-pool .hint{color:var(--dsw-alias-label-secondary);font-size:10px;line-height:var(--pl-line-height);margin:var(--pl-space-1) 0 var(--pl-space-2)}
.pl-pool-row{display:flex;align-items:center;gap:var(--pl-space-2);width:100%;padding:6px;border:0;border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-primary);text-align:left;font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-pool-row:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-pool-row .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-check{display:grid;gap:5px;margin-top:10px;font-size:11px}
.pl-check .ok{color:var(--dsw-alias-state-success-primary)}
.pl-check .bad{color:var(--dsw-alias-state-error-primary)}
.pl-root.compact .pl-agent-pool{width:100%}
`;

    /* ---------- drawers, modal, fields, agents, theme ---------- */
    const CSS3 = `
/* E：抽屉迁到宿主 shell.overlay 插槽渲染（.pl-overlay-host 位于滚动容器之外、
   列之上；插槽容器点击穿透，occupant 自行 opt-in 指针事件）。
   D4-B：.pl-ov-scope 把遮罩与浮层圈在所属面板矩形内（--pl-ov-l/t/w/h 由
   OverlaySlot 实测写入）——对话区不压暗、不拦截；抽屉贴面板右缘、模态居中于面板。 */
.pl-overlay-host{position:fixed;inset:0;z-index:80;pointer-events:none}
.pl-overlay-host > *{pointer-events:auto}
.pl-ov-scope{position:fixed;left:var(--pl-ov-l,0);top:var(--pl-ov-t,0);width:var(--pl-ov-w,100vw);height:var(--pl-ov-h,100vh);z-index:81;pointer-events:none}
.pl-ov-scope > *{pointer-events:auto}
.pl-drawer{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:flex;justify-content:flex-end;z-index:30}
.pl-drawer-panel{width:min(392px,var(--pl-ov-w,92vw));height:100%;overflow:auto;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);padding:var(--pl-space-5);box-shadow:-12px 0 40px rgba(0,0,0,.12);position:relative;pointer-events:auto}
.pl-drawer-close{position:absolute;top:14px;right:14px;width:28px;height:28px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:var(--pl-font-lg)}
.pl-drawer-close:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.pl-drawer-panel h2{margin:0 0 2px;font-size:17px;padding-right:34px}
.pl-drawer-panel .meta{color:var(--dsw-alias-label-secondary);font-size:11px;margin-bottom:14px}
.pl-dsec{margin:14px 0 var(--pl-space-2);font-size:11px;color:var(--dsw-alias-label-secondary);font-weight:650;letter-spacing:.03em}
.pl-kv-group{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:var(--pl-space-1) var(--pl-space-3);background:var(--dsw-alias-bg-layer-1)}
.pl-chip-row{display:flex;flex-wrap:wrap;gap:5px}
.pl-chip-node{display:inline-flex;align-items:center;gap:var(--pl-space-1);height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-chip-node .no{font-family:ui-monospace,Menlo,monospace;font-size:9px;font-weight:700}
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
.pl-drawer-panel .row{display:flex;align-items:center;justify-content:space-between;gap:var(--pl-space-3);padding:9px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12px}
.pl-drawer-actions{display:flex;gap:var(--pl-space-2);flex-wrap:wrap;margin-top:18px}
.pl-modal{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center;z-index:40}
.pl-modal-panel{width:min(440px,calc(var(--pl-ov-w,100vw) - 40px));background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-modal-panel h2{margin:0 0 var(--pl-space-3);font-size:15px}
.pl-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}
.pl-field > label{font-size:11px;color:var(--dsw-alias-label-secondary)}
.pl-field .pl-input,.pl-field .pl-select{height:30px;font-size:12px;width:100%}
.pl-field .pl-textarea{margin-top:0;min-height:60px}
.pl-input{height:28px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:0;outline:none}
.pl-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-input.grow{flex:1}
.pl-select{height:25px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-xs);padding:0 var(--pl-space-1);max-width:220px}
.pl-textarea{width:100%;min-height:44px;margin-top:6px;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:11px;line-height:var(--pl-line-height);resize:vertical;outline:none}
.pl-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-edit-actions{display:flex;align-items:center;gap:6px;margin-top:var(--pl-space-3)}
.pl-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);border-radius:10px;padding:var(--pl-space-3) 14px;font-size:12px}
.pl-fresh{display:flex;align-items:center;gap:var(--pl-space-2);padding:var(--pl-space-2) var(--pl-space-3);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-radius:10px;font-size:var(--pl-font-sm);margin-bottom:10px}
.pl-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:45;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-radius:9px;padding:9px 14px;font-size:var(--pl-font-sm);box-shadow:0 8px 24px rgba(0,0,0,.15);max-width:min(520px,80vw);text-align:center}
.pl-toast.error{background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base)}
.pl-theme{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);padding:2px;gap:2px}
.pl-theme button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);padding:3px var(--pl-space-2);border-radius:var(--pl-radius-1);cursor:pointer}
.pl-theme button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:650}
.pl-gate-card{padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);max-width:560px}
.pl-gate-card h3{margin:0 0 6px;font-size:var(--pl-font-lg)}
.pl-gate-card p{margin:0 0 var(--pl-space-3);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-gate-card .pl-gate-actions{display:flex;gap:var(--pl-space-2);flex-wrap:wrap}
.pl-gate-card .pl-gate-actions button{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:var(--pl-radius-2);padding:6px var(--pl-space-3);font:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-gate-card .pl-gate-actions button.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}
.pl-gate-card .pl-gate-decision{margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-avatar{width:18px;height:18px;min-width:18px;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center;color:var(--dsw-alias-bg-base);font-family:-apple-system,sans-serif;font-size:9px;font-weight:700;flex:none;background:var(--dsw-alias-label-secondary)}
.pl-avatar img{width:100%;height:100%;display:block}
.pl-avatar-fallback{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-avatar.big{width:38px;height:38px;font-size:15px;border-radius:9px}
.pl-agent{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:14px}
.pl-agent .top{display:flex;align-items:center;gap:10px}
.pl-agent .top .meta{min-width:0}
.pl-agent h3{margin:0;font-size:var(--pl-font-lg);display:flex;align-items:center;gap:6px}
.pl-agent .role{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-top:1px}
.pl-agent p{margin:10px 0 0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:var(--pl-line-height)5}
.pl-agent .skills{display:flex;flex-wrap:wrap;gap:var(--pl-space-1);margin-top:9px}
.pl-agent .skills span{font-size:9.5px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px;color:var(--dsw-alias-label-secondary)}
.pl-agent .acts{display:flex;gap:6px;margin-top:10px;justify-content:flex-end;flex-wrap:wrap}
.pl-tree{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);padding:10px var(--pl-space-3);margin-bottom:14px;font-size:var(--pl-font-sm)}
.pl-tree h4{margin:0 0 var(--pl-space-2);font-size:11px;color:var(--dsw-alias-label-secondary);font-weight:600;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4}
.pl-tree-row{display:flex;align-items:center;gap:var(--pl-space-2);padding:var(--pl-space-1) 0 var(--pl-space-1) 0;min-width:0}
.pl-tree-row.child{padding-left:var(--pl-space-5)}
.pl-tree-row .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tree-row .s{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:10px;flex:none}
.pl-global-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:var(--pl-space-3)}
.pl-global-card{padding:14px}
.pl-global-card h3{margin:0 0 10px;font-size:12px}
.pl-kv{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:11px}
.pl-kv:last-child{border-bottom:0}
.pl-kv span{color:var(--dsw-alias-label-secondary)}
.pl-kv strong,.pl-kv code{font-size:var(--pl-font-xs);font-weight:550;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-kv code{font-family:ui-monospace,Menlo,monospace}
.pl-ws-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:11px}
.pl-ws-row:last-child{border-bottom:0}
.pl-ws-row strong{font-size:var(--pl-font-sm)}
.pl-mono{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-global-note{margin-top:14px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.6}
.pl-section-head{display:flex;align-items:center;gap:10px;margin:18px 0 10px;flex-wrap:wrap}
.pl-section-head h2{margin:0;font-size:14px}
.pl-section-head .pl-muted{font-size:11px}
.pl-instances{margin-top:18px}
.pl-instances-head{display:flex;align-items:baseline;gap:var(--pl-space-2);margin-bottom:var(--pl-space-2);font-size:12px}
.pl-instances-head .pl-muted{font-size:var(--pl-font-xs)}
.pl-instance-row{display:grid;grid-template-columns:46px minmax(140px,1fr) minmax(100px,180px) 80px 120px;gap:var(--pl-space-2);align-items:center;padding:var(--pl-space-2) var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-size:11px;white-space:nowrap;overflow:hidden}
.pl-instance-row:last-child{border-bottom:0}
.pl-head-btn{height:26px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-head-btn:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-rt-title{font-size:11px;font-weight:650}
.pl-root.compact{padding:14px var(--pl-space-3) 28px}
.pl-root.compact .pl-head{gap:var(--pl-space-2);margin-bottom:10px}
.pl-root.compact .pl-brand p{display:none}
.pl-root.compact .pl-brand h1{font-size:16px}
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
.pl-task-layout{display:flex;gap:var(--pl-space-4);align-items:flex-start}
.pl-task-rail{width:230px;flex:none;position:sticky;top:12px}
.pl-task-main{flex:1;min-width:0}
.pl-tree-row[role=button]{cursor:pointer;border-radius:7px;padding:5px 6px}
.pl-tree-row[role=button]:hover{background:var(--dsw-alias-bg-layer-2)}
@media(max-width:900px){.pl-task-layout{flex-direction:column}.pl-task-rail{width:100%;position:static}}
.pl-root.compact .pl-canvas-split{flex-direction:column;min-height:0}
/* compact 编辑器重排（与任务页同标准）：画布优先且限高 46vh，Inspector 紧随其后
   （点选节点后属性面板一眼可达，不必翻过整幅画布），Agent 池沉底限高 180px。 */
.pl-root.compact .pl-canvas-main{order:1;flex:none;max-height:46vh}
.pl-root.compact .pl-canvas-main .pl-canvas-wrap{min-height:0}
.pl-root.compact .pl-inspector{order:2;width:100%;max-height:40vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0}
.pl-root.compact .pl-agent-pool{order:3;width:100%;max-height:180px}
/* agents tier sections + in-page detail (spec §6), human-gate bell (spec §8) */
.pl-bell{height:26px;padding:0 9px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1));border-radius:var(--pl-radius-2);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.pl-bell:hover{border-color:var(--dsw-alias-state-error-primary)}
.pl-bell .dotdot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-error-primary);flex:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-error-primary) 18%,transparent)}
.pl-section-label{margin:var(--pl-space-4) 0 var(--pl-space-2);font-size:11px;font-weight:650;letter-spacing:.03em;color:var(--dsw-alias-label-secondary)}
.pl-section-label .pl-muted{font-weight:400;letter-spacing:0;margin-left:6px}
.pl-agent.click{cursor:pointer}
.pl-agent.click:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-agent.readonly{background:var(--dsw-alias-bg-layer-2);opacity:.92}
.pl-agent-meta{display:flex;align-items:center;gap:6px;margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:10px;flex-wrap:wrap}
.pl-agent-meta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px}
.pl-agent-meta .model{font-family:ui-monospace,Menlo,monospace}
.pl-agent-detail-grid{display:grid;grid-template-columns:minmax(300px,1fr) minmax(280px,1fr);gap:var(--pl-space-3);align-items:start}
.pl-agent-detail-card{padding:14px}
.pl-skill-chip{display:inline-flex;align-items:center;gap:var(--pl-space-1);font-size:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);padding:2px 6px;color:var(--dsw-alias-label-secondary)}
.pl-skill-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:10px;padding:0;line-height:1}
.pl-skill-chip button:hover{color:var(--dsw-alias-state-error-primary)}
.pl-skill-add{display:flex;gap:6px;margin-top:var(--pl-space-2)}
.pl-usage-row{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);min-width:0}
.pl-usage-row:last-child{border-bottom:0}
.pl-usage-row .u{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:900px){.pl-agent-detail-grid{grid-template-columns:1fr}}
@media(max-width:800px){.pl-root{padding:var(--pl-space-4) 14px 36px}.pl-table th,.pl-table td{padding-left:var(--pl-space-2);padding-right:var(--pl-space-2)}.pl-task td{padding-left:var(--pl-space-4)}.pl-node td{padding-left:32px}.pl-canvas-split{flex-direction:column}.pl-inspector{width:100%;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}}
/* ---------- B：panel entry chips + ＋ menu ---------- */
.pl-tools{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap}
.pl-vdiv{width:1px;height:16px;background:var(--dsw-alias-border-l1);flex:none;margin:0 3px}
.pl-tools .pl-button.ghost{border-color:var(--dsw-alias-border-l1)}
.pl-menu .pl-theme{align-self:flex-start;margin:2px var(--pl-space-1) 6px}
/* D4：主题三段恢复胶囊观感——当前项品牌着色有底 */
.pl-theme button.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);font-weight:650;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.pl-owner-name{min-width:44px}
.pl-n td .pl-badge{display:none}
.pl-owner-avatar,.pl-owner-mark-avatar{display:inline-flex;flex:none}
.pl-owner-mark{display:inline-flex;align-items:center;gap:5px;flex:none;min-width:18px}
.pl-m td .pl-owner-avatar,.pl-n td .pl-owner-avatar{display:none}
/* D2：更新时间列短格式，绝不省略 */
.pl-time-short{color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:10px;white-space:nowrap}
/* D1：树空态与同高撑满 */
.pl-tree-empty{padding:var(--pl-space-4) var(--pl-space-2);text-align:center;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:var(--pl-line-height)}
.pl-tree-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:12px;margin-bottom:var(--pl-space-1)}
.pl-task-layout{align-items:stretch}
.pl-task-main{display:flex;flex-direction:column}
.pl-task-main .pl-tv{display:flex;flex-direction:column;flex:1;min-height:0}
.pl-task-main .pl-card{flex:1;min-height:0}
.pl-task-rail{display:flex;flex-direction:column}
.pl-task-rail .pl-tree{flex:1;min-height:0}
/* D2：行内操作按钮不被压缩省略；节点名可收缩省略 */
.pl-flex > button{flex:none}
.pl-node-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* D3：画布节点内容收进卡片，不越界 */
.pl-gnode{overflow:hidden}
.pl-gnode .gname{flex-wrap:wrap;white-space:normal;padding-right:20px}
.pl-gnode .gagent{flex-wrap:wrap;row-gap:2px}
.pl-addwrap{position:relative;display:inline-flex}
.pl-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:35;min-width:170px;max-height:280px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);padding:var(--pl-space-1);display:flex;flex-direction:column}
.pl-menu button{border:0;background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;padding:7px 10px;border-radius:7px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-menu button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.pl-menu-meta{padding:var(--pl-space-1) 10px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);border-bottom:1px dashed var(--dsw-alias-border-l1);margin-bottom:var(--pl-space-1);white-space:nowrap}
.pl-menu-fixed{position:fixed;z-index:60}
.pl-entries{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.pl-entry{display:inline-flex;align-items:center;height:26px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-entry.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.pl-entry-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:11px;padding:0 var(--pl-space-1) 0 9px;cursor:pointer;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis}
.pl-entry.on .pl-entry-tab{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-entry-x{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;padding:0 7px;cursor:pointer;line-height:1}
.pl-entry-x:hover{color:var(--dsw-alias-state-error-primary)}
/* ---------- D：任务页三档宽度（容器实测，class 加在 .pl-task-main） ---------- */
.pl-table th{white-space:nowrap}
.pl-card{overflow-x:auto}
/* D：列宽全部由 colgroup 控制（table-layout:fixed，tbody 首行 colspan 不再干扰分栏） */
.pl-table col.pl-c1{width:52%}.pl-table col.pl-c2{width:14%}.pl-table col.pl-c3{width:12%}.pl-table col.pl-c4{width:22%}
.pl-m .pl-table col.pl-c1{width:auto}.pl-m .pl-table col.pl-c2{width:96px}.pl-m .pl-table col.pl-c3{width:64px}.pl-m .pl-table col.pl-c4{width:120px}
.pl-n .pl-table col.pl-c1{width:50%}.pl-n .pl-table col.pl-c2{width:68px}.pl-n .pl-table col.pl-c3{display:none}.pl-n .pl-table col.pl-c4{width:72px}
.pl-n .pl-table{min-width:320px}
.pl-n .pl-pri{display:none}
.pl-n td.pl-c3-cell{display:none}
.pl-n .pl-prog{display:none}
.pl-n .pl-wfav{display:none}
.pl-n .pl-mini{padding:0 var(--pl-space-1)}
.pl-row-time{display:none}
.pl-n .pl-row-time{display:inline}
/* 窄档：更新时间折到标题下方的副信息行，不再占横排宽度 */
.pl-n .pl-task .pl-flex{flex-wrap:wrap}
.pl-n .pl-row-time{display:block;flex-basis:100%;padding-left:17px;white-space:nowrap}
.pl-n .pl-title{min-width:60px}
.pl-act-icon{display:none}
.pl-m .pl-act-text,.pl-n .pl-act-text{display:none}
.pl-m .pl-act-icon,.pl-n .pl-act-icon{display:inline-flex}
.pl-m .pl-title,.pl-n .pl-title{min-width:96px}
.pl-m .pl-flex,.pl-n .pl-flex{gap:3px}
.pl-m .pl-mini,.pl-n .pl-mini{padding:0 var(--pl-space-1)}
.pl-m .pl-c1{width:52%}.pl-m .pl-c2{width:12%}.pl-m .pl-c3{width:12%}.pl-m .pl-c4{width:24%}
.pl-task .pl-flex{flex-wrap:nowrap}
/* D：Agent 树 180–200px 且可折叠 */
.pl-task-rail{width:190px}
.pl-rail-head{position:absolute;top:0;right:0;z-index:2;margin:0}
.pl-task-rail{position:relative;top:0;padding-top:41px}
.pl-task-rail .pl-tree h4{padding-right:64px}
.pl-rail-toggle{height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-rail-toggle:hover{color:var(--dsw-alias-brand-primary)}
.pl-rail-collapsed{width:30px;flex:none;display:flex;justify-content:center}
/* F：Agent 树过滤与任务分组 */
.pl-tree-filters{display:flex;align-items:center;gap:10px;margin-bottom:var(--pl-space-2);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);flex-wrap:wrap}
.pl-tree-filters label{display:inline-flex;align-items:center;gap:var(--pl-space-1);cursor:pointer}
.pl-tree-group{margin-top:var(--pl-space-2)}
.pl-tree-group > button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;padding:2px 0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-tree-group > button:hover{color:var(--dsw-alias-brand-primary)}
.pl-tree-row.child{padding-left:var(--pl-space-5);border-left:1px solid var(--dsw-alias-border-l1);margin-left:11px}
/* E：抽屉起止 marker 行（淡化）与动作分级 */
.pl-chip-node.marker{opacity:.7;font-size:10px}
.pl-chip-node.marker .no{color:var(--dsw-alias-brand-primary)}
/* ---------- 微交互与状态矩阵（克制） ---------- */
/* 统一过渡：所有按钮/可点行 120ms；focus ring 用 brand 35% 2px */
.pl-root button,.pl-root [role=button]{transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1),box-shadow var(--pl-dur-1),filter var(--pl-dur-1)}
.pl-root button:focus-visible,.pl-root [role=button]:focus-visible,.pl-root input:focus-visible,.pl-root select:focus-visible,.pl-root textarea:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}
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

    /* ---------- small pure helpers (visuals from the baseline) ---------- */
    const STATUS_LABEL = { todo: '未开始', running: '进行中', blocked: '被阻塞', done: '已完成', terminated: '已终止' };
    /* B：panel entry chips persistence (localStorage, refresh-safe). */
    const ENTRY_STORE_KEY = 'piline.panel.entries.v1';
    function loadEntryStore() {
      try {
        const v = JSON.parse(localStorage.getItem(ENTRY_STORE_KEY) || '');
        return v && Array.isArray(v.list) ? { list: v.list.filter(e => e && e.id && e.kind), active: v.active || null } : { list: [], active: null };
      } catch { return { list: [], active: null }; }
    }
    const pad2 = n => String(n).padStart(2, '0');
    const formatClock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    const formatAbsolute = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${formatClock(d)}:${pad2(d.getSeconds())}`;
    function dayDiff(now, d) { const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()); const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return Math.round((Number(a) - Number(b)) / 86400000); }
    function formatTimestamp(d, now = new Date()) {
      const n = dayDiff(now, d);
      if (n === 0) return formatClock(d);
      if (n === 1) return `昨天 ${formatClock(d)}`;
      if (n === 2) return `前天 ${formatClock(d)}`;
      if (n === 3) return `三天前 ${formatClock(d)}`;
      if (n >= 4 && n <= 6) return `周${'日一二三四五六'[d.getDay()]} ${formatClock(d)}`;
      if (d.getFullYear() === now.getFullYear()) return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${formatClock(d)}`;
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }
    function relativeTime(iso) {
      if (!iso) return '';
      const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
      const now = new Date(); const diff = Number(now) - Number(d);
      if (diff < 0) return formatTimestamp(d, now);
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
      return formatTimestamp(d, now);
    }
    const timeTitle = value => value ? formatAbsolute(new Date(value)) : '';
    const statusText = s => STATUS_LABEL[s] || s || '';
    function timeCell(value) { return h('span', { className: 'pl-time', title: timeTitle(value) }, relativeTime(value) || '—'); }
    const PRIORITY_LABEL = ['P0 紧急', 'P1 高', 'P2 中', 'P3 低', 'P4 不急'];
    const priorityBadge = p => (p === 0 || p === 1 || p === 2 || p === 3 || p === 4) ? `P${p}` : null;

    /* Baseline status icons as SVG, colored through state tokens. */
    function StatusIcon({ status, size }) {
      const s = size || 18;
      const ring = { className: 'ring', cx: 11, cy: 11, r: 8 };
      let cls = 'todo', body = null, withRing = true;
      if (status === 'done') {
        cls = 'done';
        body = { d: 'M6.6 11.4l3.1 3.1 6-7', tag: 'path' };
      } else if (status === 'running') {
        cls = 'run'; withRing = false;
        body = [{ tag: 'circle', className: 'arc', cx: 11, cy: 11, r: 8 }, { tag: 'circle', className: 'dot', cx: 11, cy: 11, r: 2.6 }];
      } else if (status === 'blocked') {
        cls = 'block'; withRing = false;
        body = [{ tag: 'rect', x: 8.2, y: 7, width: 2.4, height: 8, rx: 1.2 }, { tag: 'rect', x: 11.4, y: 7, width: 2.4, height: 8, rx: 1.2 }];
      } else if (status === 'terminated') {
        cls = 'term';
        body = { tag: 'rect', x: 7.2, y: 9.8, width: 7.6, height: 2.4, rx: 1.2 };
      }
      const mk = spec => h(spec.tag || 'circle', { ...spec });
      const children = [];
      if (withRing) children.push(h('circle', ring));
      if (Array.isArray(body)) body.forEach(b => children.push(mk(b)));
      else if (body) children.push(mk(body));
      return h('span', { className: 'pl-st ' + cls, title: statusText(status), 'aria-label': statusText(status) },
        h('svg', { viewBox: '0 0 22 22', width: s, height: s, 'aria-hidden': true }, children));
    }
    function statusCell(s) {
      return h('span', { className: 'pl-pstatus ' + (s || '') }, h(StatusIcon, { status: s, size: 16 }), statusText(s));
    }

    /* Avatar: DiceBear bottts over the agent seed, falling back to the colored
       initial when the network or CSP refuses the image. Never blank. */
    const AVATAR_FALLBACK = ['#64748b', '#2563eb', '#7c3aed', '#0d9488', '#a35a00', '#c62828', '#334155', '#168a4a'];
    function seedHue(seed) {
      let x = 0;
      const s = String(seed || '?');
      for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0;
      return AVATAR_FALLBACK[x % AVATAR_FALLBACK.length];
    }
    function Avatar({ agent, size }) {
      const big = size === 'big';
      const name = agent?.displayName || agent?.name || '?';
      const seed = agent?.avatarSeed || agent?.name || name;
      const [broken, setBroken] = useState(false);
      useEffect(() => { setBroken(false); }, [seed]);
      const dims = big ? 38 : 18;
      if (broken) {
        return h('span', { className: 'pl-avatar pl-avatar-fallback' + (big ? ' big' : ''), title: name }, name.slice(0, 1).toUpperCase());
      }
      return h('span', { className: 'pl-avatar' + (big ? ' big' : ''), title: name },
        h('img', { src: `https://api.dicebear.com/9.x/bottts/svg?seed=${encodeURIComponent(seed)}`, alt: name, width: dims, height: dims, loading: 'lazy', onError: () => setBroken(true) }));
    }
    function owner(agent, tier) {
      return h('span', { className: 'pl-flex', style: { display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', overflow: 'hidden' } },
        h('span', { className: 'pl-owner-avatar' }, h(Avatar, { agent })),
        h('span', { className: 'pl-owner-name', style: { overflow: 'hidden', textOverflow: 'ellipsis', flex: '0 1 auto' } }, agent?.displayName || agent?.name || '—'),
        tier ? h('span', { className: 'pl-badge ' + String(tier).toLowerCase(), style: { flex: 'none' } }, tier) : null);
    }
    function progress(nodes) {
      const normal = nodes.filter(n => n.nodeRole === 'normal');
      const bar = { display: 'block', width: 9, height: 4, borderRadius: 3 };
      const barColor = n => n.status === 'done' ? 'var(--dsw-alias-state-success-primary)' : n.status === 'running' ? 'var(--dsw-alias-brand-primary)' : n.status === 'blocked' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-border-l1)';
      return h('span', { className: 'pl-prog', style: { display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 2, flex: 'none' } },
        normal.map(n => h('i', { key: n.id, style: { ...bar, background: barColor(n) } })),
        h('span', { style: { color: 'var(--dsw-alias-label-secondary)', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 9.5, marginLeft: 3 } }, `${normal.filter(n => n.status === 'done').length}/${normal.length}`));
    }
    function agentById(agents) { return new Map(agents.map(a => [a.id, a])); }
    const isShared = id => String(id || '').startsWith('shared:');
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
    function edgePath(a, b, kind, vertical) {
      const sa = sizeOf(a.role), sb = sizeOf(b.role);
      if (vertical) {
        if (kind === 'rework') {
          const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2;
          const mid = Math.max(x1, x2) + 46;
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
    function Modal({ onClose, children, label }) {
      const panelRef = useRef(null);
      useDialogFocus(panelRef, onClose);
      return h('div', { className: 'pl-modal', onClick: onClose, role: 'presentation' },
        h('div', { className: 'pl-modal-panel', ref: panelRef, onClick: e => e.stopPropagation(), role: 'dialog', 'aria-modal': true, 'aria-label': label }, children));
    }

    function Field({ id, label, children }) {
      return h('div', { className: 'pl-field' }, h('label', { htmlFor: id }, label), children);
    }

    function Prompt({ heading, fields, confirmText, busy, onClose, onSubmit }) {
      const [values, setValues] = useState(() => Object.fromEntries(fields.map(f => [f.key, f.value ?? (f.type === 'select' ? (f.options?.[0]?.value ?? '') : '')])));
      const [error, setError] = useState(null);
      const set = (key, v) => setValues(prev => ({ ...prev, [key]: v }));
      const submit = async () => {
        for (const f of fields) if (f.required && !String(values[f.key] ?? '').trim()) { setError(`${f.label}不能为空`); return; }
        const result = await onSubmit(values);
        if (result && result.ok === false) setError(result.error);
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
          h('button', { className: 'pl-button', onClick: onClose }, '取消'),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: submit }, confirmText || '确定')));
    }

    function Toast({ text, kind }) { return h('div', { className: 'pl-toast' + (kind === 'error' ? ' error' : ''), role: kind === 'error' ? 'alert' : 'status' }, text); }

    /* Per-slot crash guard: a render error must not silence the whole entry
       (the host blanks and deactivates a crashed slot entry). The guard keeps
       the other tabs alive and exposes the stack for verification. */
    class SlotGuard extends React.Component {
      constructor(...a) { super(...a); this.state = {}; }
      static getDerivedStateFromError(error) { return { error }; }
      componentDidCatch(error) {
        const key = 'plCrash_' + (this.props.label || 'slot');
        try { window[key] = String(error && error.stack || error).slice(0, 1200); } catch {}
      }
      render() {
        if (this.state.error) {
          return h('div', { className: 'pl-root' }, h('div', { className: 'pl-error' },
            `PiLine「${this.props.label || '视图'}」渲染出错：${String(this.state.error && this.state.error.message || this.state.error)}`,
            h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button', onClick: () => this.setState({ error: null }) }, '重试'))));
        }
        return this.props.children;
      }
    }
    const guarded = (label, component) => props => h(SlotGuard, { label }, h(component, props));

    /* ---------- data layer: per-scope snapshot + SSE push ---------- */
    const SCOPES = ['workspace', 'global', 'globalDesign'];
    const cache = Object.fromEntries(SCOPES.map(s => [s, { state: null, error: null, loading: false, sessionId: undefined, updatedAt: null }]));
    const listeners = Object.fromEntries(SCOPES.map(s => [s, new Set()]));
    let channel = null;
    function notify(scope) {
      cache[scope].updatedAt = new Date().toISOString();
      for (const fn of Array.from(listeners[scope] as any) as any[]) { try { fn(); } catch {} }
    }
    function ensureChannel() {
      if (channel || typeof BroadcastChannel === 'undefined') return;
      try {
        channel = new BroadcastChannel('piline:changed');
        channel.onmessage = () => { for (const scope of SCOPES) if (cache[scope].state) load(scope, cache[scope].sessionId, { silent: true }); };
      } catch { channel = null; }
    }
    function subscribe(scope, fn) { listeners[scope].add(fn); ensureChannel(); return () => listeners[scope].delete(fn); }
    /* call() resolves the full JSON envelope ({ ok, data, rev }) so writers can
       adopt the post-commit revision and skip their own SSE echo. */
    async function call(path, options: any = {}) {
      const response = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json', ...(options?.body ? { 'content-type': 'application/json' } : {}) }, ...options });
      let body = null;
      try { body = await response.json(); } catch { throw new Error(`HTTP ${response.status}`); }
      if (!body.ok) throw new Error(body.error?.message || `HTTP ${response.status}`);
      return body;
    }
    function pathFor(scope, sessionId) {
      if (scope === 'workspace') return '/api/piline/state' + (sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '');
      if (scope === 'global') return '/api/piline/global';
      return '/api/piline/global/state';
    }
    async function load(scope, sessionId = undefined, opts: any = {}) {
      const c = cache[scope];
      if (scope === 'workspace') c.sessionId = sessionId;
      if (!opts.silent) { c.loading = true; notify(scope); }
      try {
        const res = await call(pathFor(scope, sessionId));
        c.state = res.data;
        c.error = null;
      } catch (e) { c.error = e.message || String(e); }
      c.loading = false;
      notify(scope);
    }
    function announceChange() {
      ensureChannel();
      try { channel?.postMessage({ t: Date.now() }); } catch {}
    }
    /* ---------- Host -> Client push: SSE with automatic reconnect ---------- */
    const sseState = { opens: 0, errors: 0, lastRev: null, phase: 'idle' };
    let stream = null;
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
        stream.onopen = () => { sseState.opens += 1; sseState.phase = 'open'; };
        stream.onerror = () => { sseState.errors += 1; sseState.phase = 'reconnecting'; };
        stream.onmessage = e => {
          try {
            const frame = JSON.parse(e.data);
            if (typeof frame.rev !== 'number') return;
            if (sseState.lastRev !== null && frame.rev <= sseState.lastRev) return;
            sseState.lastRev = frame.rev;
            /* A revision we have not applied means some other writer committed
               (Agent tool, another tab, external HTTP): pull once per scope. */
            for (const scope of SCOPES) if (cache[scope].state) load(scope, cache[scope].sessionId, { silent: true });
          } catch {}
        };
      } catch { stream = null; }
    }
    /* Every successful write returns the fresh state: install it, repaint this
       page's views, then tell sibling tabs to pull once. The SSE echo of this
       same write is skipped through the adopted revision. */
    async function postAction(scope, type, payload, sessionId: any = undefined) {
      const path = scope === 'workspace' ? '/api/piline/action' : '/api/piline/global/action';
      try {
        const res = await call(path, { method: 'POST', body: JSON.stringify({ type, payload, sessionId }) });
        const c = cache[scope];
        c.state = res.data; c.error = null;
        adoptRevision(res.rev);
        notify(scope);
        announceChange();
        return { ok: true };
      } catch (e) {
        /* The Host may not ship newer actions yet (task.run, agent.delete,
           task.update): surface the reason so callers can fall back. */
        return { ok: false, error: e.message || String(e) };
      }
    }
    async function adoptState(scope, envelope) {
      const c = cache[scope];
      c.state = envelope.data; c.error = null;
      adoptRevision(envelope.rev);
      notify(scope);
      announceChange();
    }
    function usePiline(scope, sessionId = undefined) {
      const [, force] = useState(0);
      useEffect(() => {
        ensureChannel();
        const un = subscribe(scope, () => force(x => x + 1));
        if (!cache[scope].state || (scope === 'workspace' && cache[scope].sessionId !== sessionId)) load(scope, sessionId);
        return un;
      }, [scope, sessionId]);
      const c = cache[scope];
      /* A snapshot fetched for another sessionId must not render here: show
         the loading state until this panel's own fetch lands. */
      const stale = scope === 'workspace' && c.state && c.sessionId !== sessionId;
      return { state: stale ? null : c.state, error: c.error, loading: c.loading || stale, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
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
      if (!items.length) return null;
      return h('div', { className: 'pl-overlay-host' }, items);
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
      const [, bump] = useState(0);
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
        return () => setOverlay(id, null);
      });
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
    function useDialogFocus(panelRef, onClose) {
      useEffect(() => {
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
      }, [onClose]);
    }

    /* ---------- theme (host service; persists light/dark/system) ---------- */    function useThemeMode(ctx) {
      const [mode, setMode] = useState(() => { try { return ctx.theme?.getTheme?.()?.id || null; } catch { return null; } });
      const pick = id => {
        try { ctx.theme?.setTheme?.(id); setMode(id); return true; } catch { return false; }
      };
      return { mode, pick };
    }

    /* ---------- workflow canvas ---------- */
    function Canvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect }) {
      const layout = useMemo(() => layoutNodes(nodes), [nodes]);
      const size = useMemo(() => canvasSize(nodes, layout), [nodes, layout]);
      const pos = useMemo(() => new Map(layout.map(p => [p.key, p])), [layout]);
      /* Callers pass either a Map or the raw agents array; normalize here. */
      const agentMap = useMemo(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
      const keyOf = n => n.id || n.key;
      const fromKey = e => e.fromId || e.fromKey;
      const toKey = e => e.toId || e.toKey;
      const paths = [];
      const labels = [];
      (edges || []).forEach((e, i) => {
        const a = pos.get(fromKey(e)), b = pos.get(toKey(e));
        if (!a || !b) return;
        const kind = e.kind || 'flow';
        const p = edgePath(a, b, kind, true);
        paths.push(h('path', {
          key: 'e' + i, className: 'pl-gedge' + (kind === 'rework' ? ' loop' : ''),
          markerEnd: kind === 'rework' ? 'url(#pl-arrow-loop)' : 'url(#pl-arrow)', d: p.d,
        }));
        const label = e.label || (kind === 'rework' && e.maxIterations ? `返工 ≤${e.maxIterations}` : '');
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
            h('div', { className: 'marker-label' }, n.name || (n.nodeRole === 'start' ? '开始' : '完成')),
            instance ? h('span', { className: 'gstatus' }, h(StatusIcon, { status: n.status, size: 13 })) : null);
        }
        const statusCls = instance ? (n.status === 'done' ? 'is-done' : n.status === 'running' ? 'is-run' : n.status === 'blocked' ? 'is-block' : '') : '';
        const agent = agentMap ? agentMap.get(n.assigneeAgentId || n.agentId) : null;
        return h('div', {
          key, className: 'pl-gnode ' + statusCls + (selectedKey === key ? ' sel' : ''),
          style: { left: p.x, top: p.y }, ...pressable(e => { e.stopPropagation(); onSelect && onSelect(key); }),
        },
          instance ? h('span', { className: 'gstatus' }, h(StatusIcon, { status: n.status, size: 16 })) : null,
          h('div', { className: 'gname' }, n.displayId ? `${n.displayId} ` : '', n.name, n.kind === 'human' ? h('span', { className: 'kind' }, '人工') : null),
          h('div', { className: 'gagent' },
            agent ? [h(Avatar, { agent, key: 'a' }), h('span', { key: 'n' }, agent.displayName || agent.name)] : h('span', null, instance ? '未指定' : (n.assigneeKind === 'l1_owner' ? 'L1 负责人' : '未指定 Agent'))),
          editable ? h('div', { className: 'gprompt', title: n.prompt || undefined }, n.prompt || '未写提示词') : null,
          editable ? h('div', { className: 'gxy' }, `x ${Math.round(p.x)} · y ${Math.round(p.y)}`) : null);
      });
      return h('div', {
        className: 'pl-canvas-wrap', onClick: () => onSelect && onSelect(null),
        role: 'application', 'aria-label': instance ? '任务实例流程画布' : '工作流定义画布',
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
      return h('div', { style: { display: 'flex', gap: 12, alignItems: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: 10.5, flexWrap: 'wrap' } },
        ['todo', 'running', 'done', 'blocked', 'terminated'].map(s => h('span', { key: s, style: { display: 'inline-flex', gap: 4, alignItems: 'center' } }, h(StatusIcon, { status: s, size: 14 }), statusText(s))));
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
          h('span', { className: 'pl-time', title: timeTitle(task.updatedAt) }, '更新 ' + (relativeTime(task.updatedAt) || '—')),
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-mini', onClick: onClose }, backLabel || '收起画布')),
        h('div', { className: 'pl-canvas-wrap', style: { marginBottom: 12 } },
          h(Canvas, { nodes: task.nodes || [], edges: task.edges || [], agents, instance: true }),
          h('div', { className: 'pl-canvas-foot' },
            h(CanvasLegend, null),
            h('span', null, '点击节点查看状态；返工边为琥珀色虚线。')),
        ),
        h('div', { className: 'pl-snap-note' }, '实例快照 · 不随模板变化'),
      );
    }

    /* ---------- workspace panel ---------- */
    /* Relative age that "walks" every second (C): <5s 刚刚, <60s N 秒前,
       <60min N 分钟前, otherwise the wall clock. Data writes reset the age
       automatically because it is recomputed from updatedAt on every tick. */
    function ageText(updatedAt, now = Date.now()) {
      if (!updatedAt) return '';
      const ts = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
      if (!Number.isFinite(ts)) return '';
      const diff = now - ts;
      if (diff < 0) return formatClock(new Date(ts));
      if (diff < 5000) return '刚刚';
      if (diff < 60000) return `${Math.floor(diff / 1000)} 秒前`;
      if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
      return formatClock(new Date(ts));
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
    /* D2：表格「更新时间」列短格式（刚刚/Nm/Nh/Nd），永不省略；完整时间在 title。 */
    function shortAge(value, now = Date.now()) {
      if (!value) return '';
      const ts = value instanceof Date ? value.getTime() : new Date(value).getTime();
      if (!Number.isFinite(ts)) return '';
      const diff = now - ts;
      if (diff < 0) return formatClock(new Date(ts));
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
      const days = Math.floor(diff / 86400000);
      if (days <= 30) return `${days}d`;
      const d = new Date(ts);
      return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }
    const timeCellShort = value => h('span', { className: 'pl-time-short', title: timeTitle(value) }, shortAge(value) || '—');
    function useTick(ms) {
      const [, set] = useState(0);
      useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, [ms]);
    }
    function LiveBadge({ updatedAt }) {
      useTick(1000);
      const live = sseState.phase === 'open';
      const age = updatedAt ? ageText(updatedAt) : null;
      const text = live ? (age ? `实时 · ${age}更新` : '实时') : (age ? `离线 · 最后更新 ${age}` : '离线');
      return h('span', { className: 'pl-live' + (live ? ' on' : ''), title: live ? 'SSE 已连接，任何写入自动更新' : 'SSE 未连接；数据暂停自动同步' },
        h('span', { className: 'dot' }),
        h('span', null, text));
    }

    function ThemeSeg({ theme }) {
      const opts = [['system', '自动'], ['light', '亮色'], ['dark', '暗色']];
      const [mode, setMode] = useState(() => theme.mode);
      useEffect(() => { setMode(theme.mode); }, [theme]);
      if (!theme.mode) return null;
      const pick = id => { if (theme.pick(id)) setMode(id); };
      return h('span', { className: 'pl-theme', role: 'group', 'aria-label': '主题' },
        opts.map(([id, label]) => h('button', { key: id, className: mode === id ? 'on' : '', onClick: () => pick(id), 'aria-pressed': mode === id }, label)));
    }

    async function runTask(act, taskId, setToast) {
      let r = await act('task.run', { taskId }, null);
      if (!r.ok && /Unknown action/i.test(r.error || '')) {
        r = await act('task.start', { taskId }, 'Host 未提供 task.run，已用 task.start 启动');
        return r;
      }
      if (r.ok) setToast({ text: '任务已启动' });
      return r;
    }

    function WorkspacePanel({ sessionId, compact = false, theme, ctx }) {
      const { state, error, reload, updatedAt } = usePiline('workspace', sessionId);
      const [tab, setTab] = useState('tasks');
      const [busy, setBusy] = useState(false);
      const [toast, setToast] = useState(null);
      const [selectedGraph, setSelectedGraph] = useState(null);
      const [detail, setDetail] = useState(null);
      const [editTask, setEditTask] = useState(null);
      const [dialog, setDialog] = useState(null);
      const [canvasTaskId, setCanvasTaskId] = useState(null);
      const [agentDrawer, setAgentDrawer] = useState(null);
      /* B：面板内「＋ 添加入口」多开。Entries persist in localStorage; each one
         remembers its own tab + selection and can be switched/closed. There is
         no host API to open extra right-pane tabs programmatically, so this is
         the in-panel equivalent. */
      const [entryState, setEntryState] = useState(loadEntryStore);
      const [addOpen, setAddOpen] = useState(false);
      const [moreOpen, setMoreOpen] = useState(false);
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
      useEffect(() => { try { localStorage.setItem(ENTRY_STORE_KEY, JSON.stringify(entryState)); } catch { /* storage may be unavailable */ } }, [entryState]);
      const activeEntry = entryState.active ? entryState.list.find(e => e.id === entryState.active) || null : null;
      const applyEntry = entry => {
        setDetail(null); setCanvasTaskId(null); setEditTask(null); setDialog(null); setAgentDrawer(null);
        setTab(entry.tab === 'global' ? 'global' : (entry.tab || 'tasks'));
        if (entry.tab === 'workflows') setSelectedGraph(entry.graphId || state.graphs?.[0]?.id || null);
        if (entry.kind === 'task' && entry.taskId) { const t = (state.tasks || []).find(x => x.id === entry.taskId); if (t) setDetail(t); }
      };
      const addEntry = kind => {
        const id = `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const entry: any = { id, kind, tab: 'tasks', label: kind === 'task' ? '任务' : (kind === 'workflows' ? '工作流' : kind === 'agents' ? 'Agent' : kind === 'global' ? '全局' : '任务') };
        if (kind === 'workflows') { entry.tab = 'workflows'; entry.graphId = state.graphs?.[0]?.id || null; }
        if (kind === 'agents') entry.tab = 'agents';
        if (kind === 'global') entry.tab = 'global';
        setEntryState(s => ({ list: [...s.list, entry], active: id }));
        applyEntry(entry);
        setAddOpen(false);
      };
      const addTaskEntry = task => {
        const id = `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const entry = { id, kind: 'task', tab: 'tasks', taskId: task.id, label: `任务 · ${task.displayId}` };
        setEntryState(s => ({ list: [...s.list, entry], active: id }));
        applyEntry(entry);
        setAddOpen(false);
      };
      const selectEntry = id => {
        /* Hand the current tab/selection to the entry being left so each entry
           keeps its own memory of where it was. */
        setEntryState(s => ({ list: s.list.map(e => (e.id === s.active && e) ? { ...e, tab, graphId: selectedGraph } : e), active: id }));
        const target = entryState.list.find(e => e.id === id);
        if (target) applyEntry(target);
        setAddOpen(false);
      };
      const closeEntry = id => {
        setEntryState(s => ({ list: s.list.filter(e => e.id !== id), active: s.active === id ? null : s.active }));
      };
      const tick = useStoreTick();
      const tickAtEdit = useRef(null);
      useEffect(() => { if (!toast || toast.sticky) return; const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);
      useEffect(() => {
        const onVisible = () => { if (document.visibilityState === 'visible') load('workspace', cache.workspace.sessionId, { silent: true }); };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
      }, []);
      /* Editing guard: when a draft is open and any store update lands from
         another writer, say so instead of silently mixing versions. */
      const draftOpen = !!dialog || !!editTask || !!agentDrawer;
      useEffect(() => { if (draftOpen) { if (tickAtEdit.current === null) tickAtEdit.current = tick; } else tickAtEdit.current = null; }, [draftOpen, tick]);
      const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;

      const act = useCallback(async (type, payload, doneMessage, errorKind) => {
        setBusy(true);
        const result = await postAction('workspace', type, payload, sessionId);
        setBusy(false);
        if (result.ok) { if (doneMessage !== false) setToast({ text: doneMessage || '已更新' }); return { ok: true }; }
        setToast({ text: result.error, kind: 'error' });
        return result;
      }, [sessionId]);

      const agents = state ? agentById(state.agents) : new Map();
      const openTask = task => setDetail(task);
      const openEditTask = task => setEditTask(task);
      const startTask = id => runTask(act, id, setToast);
      const createTask = () => {
        const published = (state?.graphs || []).filter(g => g.versionStatus === 'published');
        if (!published.length) { setToast({ text: '先发布一个工作流版本，再创建任务', kind: 'error' }); return; }
        setDialog({
          heading: '新建任务',
          confirmText: '创建',
          fields: [
            { key: 'graphId', label: '工作流（已发布版本）', type: 'select', options: published.map(g => ({ value: g.id, label: `${g.name}${isShared(g.id) ? ' · 共享' : ''}` })) },
            { key: 'title', label: '任务标题', type: 'text', required: true, placeholder: '例如：完成登录页验收' },
            { key: 'priority', label: '优先级', type: 'select', options: [0, 1, 2, 3, 4].map(p => ({ value: String(p), label: PRIORITY_LABEL[p] })), value: '2' },
            { key: 'cycle', label: 'Cycle / 版本卡', type: 'text', placeholder: '例如 v0.4' },
            { key: 'description', label: '描述（必填）', type: 'textarea', required: true, placeholder: '这张任务要解决什么' },
          ],
          onSubmit: async values => {
            const payload: any = { graphId: values.graphId, title: values.title, description: values.description, priority: values.priority === '' ? 2 : Number(values.priority) };
            if (values.cycle) payload.cycle = values.cycle;
            const r = await act('task.create', payload, '任务已创建');
            if (r.ok) setDialog(null);
            return r;
          },
        });
      };
      const saveTaskEdit = async values => {
        const payload: any = { taskId: editTask.id, title: values.title, description: values.description };
        if (values.priority !== '') payload.priority = Number(values.priority); else payload.priority = null;
        payload.cycle = values.cycle || null;
        const r = await act('task.update', payload, '任务已更新');
        if (!r.ok && /Unknown action/i.test(r.error || '')) {
          setToast({ text: 'Host 尚未提供 task.update；标题/描述暂不能改', kind: 'error' });
          return { ok: false };
        }
        if (r.ok) setEditTask(null);
        return r;
      };

      if (error && !state) return h('div', { className: 'pl-root' + (compact ? ' compact' : '') }, h('div', { className: 'pl-error' }, `PiLine 加载失败：${error}`, h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button primary', onClick: reload }, '重试'))));
      /* 加载态：首次进入骨架 3 行（灰块），不再空白。 */
      if (!state) return h('div', { className: 'pl-root' + (compact ? ' compact' : '') }, h('div', { className: 'pl-skel', 'aria-label': '正在加载' }, [0, 1, 2].map(i => h('div', { key: i, className: 'pl-skel-row' }))));

      const overlayKey = overlayKeyRef.current;

      const detailTask = detail ? (state.tasks.find(t => t.id === detail.id) || detail) : null;
      const canvasTask = canvasTaskId ? state.tasks.find(t => t.id === canvasTaskId) : null;
      /* Human-gate bell (spec §8): real Host field is node.blockedReason — set
         to 'human' exactly when a human gate parks the node in 'blocked'
         (service.mjs node serialization; never a fabricated `reason`). */
      const pendingHuman = [];
      for (const t of state.tasks || []) for (const n of t.nodes || []) if (n.status === 'blocked' && n.blockedReason === 'human') pendingHuman.push({ t, n });
      const treeData = Array.isArray(state.agentTree) ? state.agentTree : (state.agentTree?.flat || state.agentTree?.roots || null);
      return h('div', { ref: rootRef, className: 'pl-root' + (compact ? ' compact' : '') },
        h('div', { className: 'pl-head' },
          h('div', { className: 'pl-brand' }, h('span', { className: 'pl-mark' }, 'P'), h('div', null, h('h1', null, 'PiLine'), h('p', null, 'DSH · 任务与工作流'))),
          h('div', { className: 'pl-tabs', role: 'tablist', 'aria-label': 'PiLine 视图' },
            ['tasks', 'workflows', 'agents'].map(key => h('button', { key, role: 'tab', 'aria-selected': tab === key, className: tab === key ? 'on' : '', onClick: () => { setEntryState(s => ({ ...s, active: null })); setTab(key); setDetail(null); setCanvasTaskId(null); setEditTask(null); setDialog(null); setAgentDrawer(null); if (key === 'workflows' && !selectedGraph) setSelectedGraph(state.graphs[0]?.id || null); } }, key === 'tasks' ? '任务' : key === 'workflows' ? '工作流' : 'Agent'))),
          h('div', { className: 'pl-spacer' }),
          /* G：右侧工具组（窄时整体换行不重叠）：实时徽标 / 待确认 / 主题 / 新建任务 / ＋添加入口。
             路径 pill 与常驻「刷新」已移除（出错态仍提供重试按钮）。 */
          /* D4：窄头部（<620px）把主题与新建任务收进 ⋯ 溢出菜单，避免拥挤。 */
          h('div', { className: 'pl-tools' },
            h(LiveBadge, { updatedAt }),
            pendingHuman.length ? h('button', {
              className: 'pl-bell', title: `${pendingHuman.length} 个待确认环节`,
              'aria-label': `${pendingHuman.length} 个待确认环节`,
              onClick: () => { setTab('tasks'); setCanvasTaskId(null); openTask(pendingHuman[0].t); },
            }, '待确认', h('span', { className: 'dotdot', 'aria-hidden': true })) : null,
            h('span', { className: 'pl-vdiv', 'aria-hidden': true }),
            headNarrow ? h('div', { className: 'pl-addwrap' },
              h('button', { className: 'pl-button', 'aria-haspopup': 'menu', 'aria-expanded': moreOpen, onClick: () => setMoreOpen(v => !v), 'aria-label': '更多工具', title: '更多工具' }, '⋯'),
              moreOpen ? h('div', { className: 'pl-menu', role: 'menu', 'aria-label': '更多工具' },
                h(ThemeSeg, { theme }),
                tab === 'tasks' ? h('button', { role: 'menuitem', onClick: () => { setMoreOpen(false); createTask(); } }, '新建任务') : null) : null) : null,
            !headNarrow ? h(ThemeSeg, { theme }) : null,
            !headNarrow && tab === 'tasks' ? h('button', { className: 'pl-button ghost', onClick: createTask, disabled: busy, title: '新建任务' }, '新建任务') : null,
            h('div', { className: 'pl-addwrap' },
              h('button', { className: 'pl-button', 'aria-haspopup': 'menu', 'aria-expanded': addOpen, onClick: () => setAddOpen(v => !v), title: '添加面板入口（可多开）' }, '＋ 添加入口'),
              addOpen ? h('div', { className: 'pl-menu', role: 'menu', 'aria-label': '添加面板入口' },
                h('button', { role: 'menuitem', onClick: () => addEntry('tasks') }, '任务列表'),
                h('button', { role: 'menuitem', onClick: () => addEntry('workflows') }, '工作流'),
                h('button', { role: 'menuitem', onClick: () => addEntry('agents') }, 'Agent'),
                h('button', { role: 'menuitem', onClick: () => addEntry('global') }, '全局库'),
                (state.tasks || []).slice(0, 12).map(t => h('button', { key: t.id, role: 'menuitem', onClick: () => addTaskEntry(t) }, `任务 · ${t.displayId} ${t.title}`.slice(0, 30))),
              ) : null),
          )
        ),
        entryState.list.length ? h('div', { className: 'pl-entries', role: 'tablist', 'aria-label': '面板入口' },
          entryState.list.map(e => h('span', { key: e.id, className: 'pl-entry' + (entryState.active === e.id ? ' on' : '') },
            h('button', { role: 'tab', 'aria-selected': entryState.active === e.id, className: 'pl-entry-tab', onClick: () => selectEntry(e.id) }, e.label),
            h('button', { className: 'pl-entry-x', 'aria-label': `关闭入口 ${e.label}`, title: `关闭入口 ${e.label}`, onClick: () => closeEntry(e.id) }, '×')))) : null,
        /* Esc closes the add-entry / more-tools menus when open. */
        (addOpen || moreOpen) ? h(EscapeCatch, { onEscape: () => { setAddOpen(false); setMoreOpen(false); } }) : null,
        dataMoved ? h('div', { className: 'pl-fresh' },
          h('span', null, '数据在其他来源有更新（当前编辑内容未受影响）'),
          h('button', { className: 'pl-mini', onClick: reload }, '查看最新')) : null,
        tab === 'tasks' ? h('div', { className: 'pl-page pl-page-tasks' }, h(TaskWorkspace, { state, agents, act, busy, openTask, openEditTask, openWorkflow: id => { setSelectedGraph(id); setTab('workflows'); }, createTask, runTask: startTask, canvasTaskId, setCanvasTaskId, canvasTask, ctx })) : null,
        tab === 'workflows' ? h('div', { className: 'pl-page pl-page-workflows' }, h(WorkflowsView, { state, act, busy, selectedGraph, setSelectedGraph, sessionId, setToast, setDialog })) : null,
        tab === 'agents' ? h('div', { className: 'pl-page pl-page-agents' }, h(AgentsView, { state, act, busy, agentDrawer, setAgentDrawer, treeData })) : null,
        tab === 'global' ? h(GlobalPanel, { theme, ctx }) : null,
        /* 抽屉与全部模态统一走宿主 shell.overlay 插槽（OverlaySlot 发布，
           OverlayMount 消费）；注入失败时 OverlaySlot 回落为面板内原位渲染。 */
        h(OverlaySlot, { id: overlayKey },
          detailTask ? h(TaskDetail, { task: detailTask, agents, act, busy, close: () => setDetail(null), onEdit: t => { setDetail(null); setEditTask(t); }, runTask: startTask, ctx, leaderSessionId: (state.instances || []).find(i => i.taskId === detailTask.id && i.isTaskOwner)?.sessionId || null }) : null,
          editTask ? h(Prompt, {
            heading: `编辑任务 ${editTask.displayId}`, confirmText: '保存', busy, onClose: () => setEditTask(null), onSubmit: saveTaskEdit,
            fields: [
              { key: 'title', label: '任务标题', type: 'text', required: true, value: editTask.title },
              { key: 'priority', label: '优先级', type: 'select', options: [{ value: '', label: '不设置' }, ...[0, 1, 2, 3, 4].map(p => ({ value: String(p), label: PRIORITY_LABEL[p] }))], value: priorityBadge(editTask.priority) ? String(editTask.priority) : '' },
              { key: 'cycle', label: 'Cycle / 版本卡', type: 'text', value: editTask.cycle || '' },
              { key: 'description', label: '描述', type: 'textarea', value: editTask.description || '' },
            ],
          }) : null,
          agentDrawer ? h(AgentDrawer, { agent: agentDrawer.agent, isNew: agentDrawer.isNew, scope: 'workspace', act, busy, onClose: () => setAgentDrawer(null), agents: state.agents || [] }) : null,
          dialog ? h(Prompt, { ...dialog, busy, onClose: () => setDialog(null) }) : null),
        toast ? h(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null,
      );
    }

    function TasksView({ state, agents, act, busy, openTask, openEditTask, openWorkflow, createTask, runTask, canvasTaskId, setCanvasTaskId, canvasTask }) {
      const [filter, setFilter] = useState('all');
      const [focus, setFocus] = useState(true);
      const [closedTasks, setClosedTasks] = useState(() => new Set());
      const [closedWfs, setClosedWfs] = useState(() => new Set());
      const mainRef = useRef(null);
      /* D：三档宽度按容器实测（宽 ≥700 / 中 520–700 / 窄 <520），不依赖视口。 */
      const [sizeCls, setSizeCls] = useState('');
      useEffect(() => {
        const el = mainRef.current;
        if (!el) return;
        const apply = () => { const w = el.clientWidth || 0; setSizeCls(w >= 700 ? 'pl-w' : w >= 520 ? 'pl-m' : 'pl-n'); };
        apply();
        if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
        const ro = new ResizeObserver(apply);
        ro.observe(el);
        return () => ro.disconnect();
      }, []);
      const tasks = state.tasks || [];
      const graphs = state.graphs || [];
      const visible = tasks.filter(t => filter === 'all' || t.status === 'running');
      const groups = graphs.map(g => ({ g, tasks: visible.filter(t => t.graphId === g.id) })).filter(x => x.tasks.length);
      const focusNode = n => n.nodeRole === 'normal' && (n.isReady || n.status === 'running' || n.status === 'blocked');
      /* Node rows follow the unified owner-cell rule (CSS 顶部注释，选项 B)：
         节点行不放 L1 徽标——层级由 Agent 树与任务行表达；节点行负责人格
         只保留头像（全名在 title），后接完成/确认按钮，保证定宽列内零溢出。 */
      const nodeOwnerOf = n => {
        const a = agents.get(n.assigneeAgentId);
        const nm = a?.displayName || a?.name || '未指定';
        return h('span', { className: 'pl-owner-mark', title: nm, 'aria-label': nm },
          h('span', { className: 'pl-owner-mark-avatar' }, h(Avatar, { agent: a })));
      };
      const toggleTask = id => setClosedTasks(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
      const toggleWf = id => setClosedWfs(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
      /* D3：工作流视图 = 原型交互——整面板切到实例画布，「← 任务」返回。 */
      if (canvasTask) return h('div', { ref: mainRef, className: 'pl-tv ' + sizeCls },
        h(TaskCanvas, { task: canvasTask, agents, onClose: () => setCanvasTaskId(null), backLabel: '← 任务' }));
      /* D2-2「标题优先」：宽档全部平铺；中/窄档把 P2 徽标、cycle 与「流程/编辑/详情」
         收进 ⋯ 溢出菜单（fixed 定位，避免被 td overflow 裁切），标题保底 96px。 */
      const [menuTask, setMenuTask] = useState(null);
      const wide = sizeCls === 'pl-w';
      const openTaskMenu = (t, e) => {
        e.stopPropagation();
        if (menuTask?.id === t.id) { setMenuTask(null); return; }
        const r = e.currentTarget.getBoundingClientRect();
        setMenuTask({ id: t.id, x: r.right, y: r.bottom + 4 });
      };
      const taskActions = t => h(React.Fragment, null,
        h('button', { className: 'pl-mini', onClick: e => { e.stopPropagation(); setCanvasTaskId(t.id); }, title: '工作流视图（整页实例画布）', 'aria-label': `打开 ${t.displayId} 工作流视图` }, h('span', { className: 'pl-act-text' }, '流程'), h('span', { className: 'pl-act-icon' }, '▦')),
        h('button', { className: 'pl-mini pl-act-text', onClick: e => { e.stopPropagation(); openEditTask(t); }, title: '编辑任务' }, '编辑'),
        h('button', { className: 'pl-mini pl-act-text', onClick: e => { e.stopPropagation(); openTask(t); }, title: '查看详情' }, '详情'),
        h('button', { className: 'pl-mini pl-act-icon', 'aria-label': '编辑任务', title: '编辑任务', onClick: e => { e.stopPropagation(); openEditTask(t); } }, '✎'),
        h('button', { className: 'pl-mini pl-act-icon', 'aria-label': '查看详情', title: '查看详情', onClick: e => { e.stopPropagation(); openTask(t); } }, 'ⓘ'));
      const taskMoreMenu = (t, taskClosed: any = null) => h('div', { className: 'pl-menu pl-menu-fixed', role: 'menu', 'aria-label': `任务 ${t.displayId} 更多操作`, style: { top: menuTask.y, left: Math.max(8, menuTask.x - 180) } },
        h('div', { className: 'pl-menu-meta' },
          priorityBadge(t.priority) ? `优先级 ${PRIORITY_LABEL[t.priority]}` : null,
          ` · ${t.nodes.filter(n => n.nodeRole === 'normal').filter(n => n.status === 'done').length}/${t.nodes.filter(n => n.nodeRole === 'normal').length} 环节`),
        h('button', { role: 'menuitem', onClick: e => { e.stopPropagation(); setMenuTask(null); setCanvasTaskId(t.id); } }, '工作流视图（整页实例画布）'),
        h('button', { role: 'menuitem', onClick: e => { e.stopPropagation(); setMenuTask(null); openEditTask(t); } }, '编辑任务'),
        h('button', { role: 'menuitem', onClick: e => { e.stopPropagation(); setMenuTask(null); openTask(t); } }, '查看详情'),
        t.status === 'todo' ? h('button', { role: 'menuitem', onClick: e => { e.stopPropagation(); setMenuTask(null); runTask(t.id); } }, '启动任务') : null);
      const rowMoreBtn = (t, e) => openTaskMenu(t, e);
      return h('div', { ref: mainRef, className: 'pl-tv ' + sizeCls },
        h('div', { className: 'pl-toolbar' },
          h('div', { className: 'pl-seg' }, h('button', { className: filter === 'all' ? 'on' : '', onClick: () => setFilter('all') }, '全部'), h('button', { className: filter === 'running' ? 'on' : '', onClick: () => setFilter('running') }, '进行中')),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: () => { setClosedTasks(new Set()); setClosedWfs(new Set()); } }, '全部展开'),
          h('button', { className: 'pl-button', onClick: () => { setClosedTasks(new Set(visible.map(t => t.id))); setClosedWfs(new Set()); } }, '全部折叠'),
          h('button', { className: 'pl-focus' + (focus ? ' on' : ''), onClick: () => setFocus(v => !v), 'aria-pressed': focus }, h('span', { className: 'dot' }), '聚焦', h('span', { className: 'en' }, 'Focus'))
        ),

        h('div', { className: 'pl-card' },
          h('table', { className: 'pl-table' },
            h('colgroup', null, ['pl-c1', 'pl-c2', 'pl-c3', 'pl-c4'].map(c => h('col', { key: c, className: c }))),
            h('thead', null, h('tr', null, h('th', { className: 'pl-c1' }, '任务 / 环节'), h('th', { className: 'pl-c2' }, '负责人'), h('th', { className: 'pl-c3' }, '更新时间'), h('th', { className: 'pl-c4' }, '状态'))),
            h('tbody', null,
              groups.length === 0 ? h('tr', null, h('td', { colSpan: 4, className: 'pl-empty' }, h('strong', null, filter === 'running' ? '没有进行中的任务' : '还没有任务'), filter === 'running' ? '切换到「全部」查看其余任务。' : '在工作流页发布一个版本后新建任务；首次打开会带一个示例任务。')) : groups.map(({ g, tasks: groupTasks }) => {
                const wfClosed = closedWfs.has(g.id);
                return h(React.Fragment, { key: g.id },
                  h('tr', { className: 'pl-wf' }, h('td', { colSpan: 4 }, h('div', { className: 'pl-flex' }, h('button', { className: 'pl-chev-btn', 'aria-expanded': !wfClosed, 'aria-label': wfClosed ? `展开 ${g.name}` : `折叠 ${g.name}`, onClick: e => { e.stopPropagation(); toggleWf(g.id); } }, wfClosed ? '▸' : '▾'), h('span', { className: 'pl-wf-name' }, g.name), h('span', { className: 'pl-count' }, `${groupTasks.length} 个任务`)))),
                  wfClosed ? null : groupTasks.map(t => {
                    const taskClosed = closedTasks.has(t.id);
                    const nodes = taskClosed ? [] : (focus ? t.nodes.filter(focusNode) : t.nodes);
                    const leadAgent = agents.get(t.nodes.find(n => n.nodeRole === 'normal' && n.assigneeAgentId)?.assigneeAgentId);
                    const pri = priorityBadge(t.priority);
                    return h(React.Fragment, { key: t.id },
                      h('tr', { className: 'pl-task' },
                        h('td', null, h('div', { className: 'pl-flex' }, h('button', { className: 'pl-chev-btn', 'aria-expanded': !taskClosed, 'aria-label': taskClosed ? `展开 ${t.displayId}` : `折叠 ${t.displayId}`, onClick: e => { e.stopPropagation(); toggleTask(t.id); } }, taskClosed ? '▸' : '▾'), h('span', { className: 'pl-id' }, t.displayId), wide && pri ? h('span', { className: 'pl-pri p' + t.priority }, pri) : null, wide && t.cycle ? h('span', { className: 'pl-cycle' }, t.cycle) : null, h('span', { className: 'pl-title', ...pressable(e => { e.stopPropagation(); openTask(t); }), title: '查看任务详情' }, t.title), progress(t.nodes), h('span', { className: 'pl-row-time pl-time', title: timeTitle(t.updatedAt) }, relativeTime(t.updatedAt)), t.status === 'todo' && wide ? h('button', { className: 'pl-mini', disabled: busy, onClick: e => { e.stopPropagation(); runTask(t.id); } }, '启动') : null, wide ? taskActions(t) : h('button', { className: 'pl-mini', 'aria-haspopup': 'menu', 'aria-expanded': menuTask?.id === t.id, 'aria-label': `任务 ${t.displayId} 更多操作`, title: '更多操作', onClick: e => openTaskMenu(t, e) }, '⋯'))),
                        h('td', null, owner(leadAgent, leadAgent?.tier === 'L1' ? 'L1' : null)),
                        h('td', { className: 'pl-c3-cell' }, timeCellShort(t.updatedAt)),
                        h('td', null, statusCell(t.status)),
                      ),
                      nodes.map(n => h('tr', { key: n.id, className: 'pl-node ' + (n.status === 'running' ? 'active' : n.status === 'blocked' ? 'blocked' : '') },
                        h('td', null, h('div', { className: 'pl-flex' }, h('span', { className: 'pl-node-no ' + (n.status === 'done' ? 'done' : n.status === 'running' ? 'cur' : n.status === 'blocked' ? 'blk' : '') }, n.displayId), h('span', { className: 'pl-node-name' }, n.name), n.kind === 'human' ? h('span', { className: 'pl-chip' }, '人工') : null, n.nodeRole !== 'normal' ? h('span', { className: 'pl-chip' }, n.nodeRole === 'start' ? '起点' : '终点') : null)),
                        h('td', null, h('span', { className: 'pl-flex' }, n.kind === 'marker' ? h('span', { className: 'pl-muted' }, '—') : nodeOwnerOf(n), n.kind === 'human' && n.status !== 'done' ? h('button', { className: 'pl-mini', disabled: busy, onClick: e => { e.stopPropagation(); act('task.complete', { taskId: t.id, nodeId: n.id }); } }, '确认') : null, n.kind === 'agent' && (n.status === 'running' || n.status === 'blocked' || n.isReady) ? h('button', { className: 'pl-mini', disabled: busy, onClick: e => { e.stopPropagation(); act('task.complete', { taskId: t.id, nodeId: n.id }); } }, '完成') : null)),
                        h('td', { className: 'pl-c3-cell' }, timeCellShort(n.updatedAt)),
                        h('td', null, statusCell(n.status))
                      ))
                    );
                  })
                );
              })
            )
          )
        ),
        /* ⋯ 菜单 fixed 定位在面板外层渲染，避开 td overflow:hidden 裁切 */
        menuTask && tasks.some(t => t.id === menuTask.id) ? h(React.Fragment, null,
          h(EscapeCatch, { onEscape: () => setMenuTask(null) }),
          taskMoreMenu(tasks.find((t: any) => t.id === menuTask.id)),
        ) : null,
      );
    }

    function TaskWorkspace(props) {
      /* D4：Agent 树保留可见但可折叠（localStorage 记忆）。 */
      const [railOpen, setRailOpen] = useState(() => { try { return localStorage.getItem('piline.task.rail') !== 'closed'; } catch { return true; } });
      const treeData = Array.isArray(props.state.agentTree) ? props.state.agentTree : (props.state.agentTree?.flat || props.state.agentTree?.roots || []);
      const toggleRail = () => setRailOpen(v => { try { localStorage.setItem('piline.task.rail', v ? 'closed' : 'open'); } catch {} return !v; });
      return h('div', { className: 'pl-task-layout' },
        railOpen ? h('aside', { className: 'pl-task-rail' },
          h('div', { className: 'pl-rail-head' }, h('button', { className: 'pl-rail-toggle', onClick: toggleRail, 'aria-label': '折叠 Agent 树', title: '折叠 Agent 树' }, '« 收起')),
          treeData.length ? h(AgentTree, { treeData, agents: props.state.agents || [], onOpen: sid => { try { props.ctx?.uiWorkspace?.openSession?.(sid); } catch {} } }) : h('div', { className: 'pl-tree' },
            h('h4', null, 'Agent 运行树'),
            h('div', { className: 'pl-tree-empty' }, h('strong', null, '暂无运行中的 Agent'), h('span', null, '任务启动后 L1/L2 会挂在这里')))) : null,
        !railOpen ? h('div', { className: 'pl-rail-collapsed' }, h('button', { className: 'pl-rail-toggle', onClick: toggleRail, 'aria-label': '展开 Agent 树', title: '展开 Agent 树' }, '»')) : null,
        h('div', { className: 'pl-task-main' }, h(TasksView, props)));
    }

    function TaskDetail({ task, agents, act, busy, close, onEdit, runTask, ctx, leaderSessionId }) {
      const [confirmTerm, setConfirmTerm] = useState(false);
      const [canvas, setCanvas] = useState(false);
      /* 焦点陷阱：打开即 focus 首个可聚焦元素，Esc 关闭，关闭后归还焦点。 */
      const panelRef = useRef(null);
      useDialogFocus(panelRef, close);
      useEffect(() => { if (!confirmTerm) return; const t = setTimeout(() => setConfirmTerm(false), 3000); return () => clearTimeout(t); }, [confirmTerm]);
      const terminate = async () => {
        if (!confirmTerm) { setConfirmTerm(true); return; }
        const r = await act('task.terminate', { taskId: task.id });
        if (r.ok) close();
      };
      const openSession = () => {
        if (!leaderSessionId) { return; }
        try { ctx?.uiWorkspace?.openSession?.(leaderSessionId); } catch {}
      };
      const pri = priorityBadge(task.priority);
      const nodes = task.nodes || [];
      const normal = nodes.filter(n => n.nodeRole === 'normal');
      const doneCount = normal.filter(n => n.status === 'done').length;
      const currentNode = normal.find(n => n.status === 'running') || normal.find(n => n.status !== 'done') || null;
      const leadAgent = agents.get(task.l1AgentId);
      const humanBlocked = nodes.filter(n => n.kind === 'human' && n.status === 'blocked');
      const kvRow = (k, v) => h('div', { className: 'pl-kv', key: k }, h('span', null, k), v);
      /* E4：空值给明确文案与悬停说明，不再显示破折号。 */
      const empty = (text, why) => h('span', { className: 'pl-muted', title: why || '暂无数据' }, text);
      const eventText = n => n.status === 'blocked' ? (n.kind === 'human' ? '等待人工确认' : '被阻塞') : n.status === 'done' ? '完成' : n.status === 'running' ? '开始执行' : n.status === 'terminated' ? '已终止' : '等待前序环节完成';
      const normalNodes = nodes.filter(n => n.nodeRole === 'normal');
      const markerNodes = nodes.filter(n => n.nodeRole !== 'normal');
      return h('div', { className: 'pl-drawer', onClick: close }, h('div', { className: 'pl-drawer-panel', ref: panelRef, onClick: e => e.stopPropagation(), role: 'dialog', 'aria-modal': true, 'aria-label': `任务 ${task.displayId}` },
        h('button', { className: 'pl-drawer-close pl-iconbtn', onClick: close, 'aria-label': '关闭' }, '✕'),
        /* kicker: displayId · graphName */
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 } }, h('span', { className: 'pl-id' }, task.displayId), h('span', { className: 'pl-muted', style: { fontSize: 11 } }, task.graphName)),
        h('h2', null, task.title),
        /* meta: status + priority + cycle + updated */
        h('div', { className: 'meta', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          statusCell(task.status),
          pri ? h('span', { className: 'pl-pri p' + task.priority }, pri) : null,
          task.cycle ? h('span', { className: 'pl-cycle' }, task.cycle) : null,
          h('span', null, '更新'), timeCell(task.updatedAt)),
        h('div', { style: { marginBottom: 4 } }, h('button', { className: 'pl-button', onClick: () => setCanvas(v => !v) }, canvas ? '收起画布' : '查看流程画布')),
        canvas ? h('div', { style: { marginBottom: 12 } }, h(Canvas, { nodes, edges: task.edges || [], agents, instance: true }), h('div', { className: 'pl-canvas-foot' }, h(CanvasLegend, null))) : null,
        /* kv field group (spec §4): empty fields render explicit copy, never a dash */
        h('div', { className: 'pl-dsec' }, '字段'),
        h('div', { className: 'pl-kv-group' },
          kvRow('状态', statusCell(task.status)),
          kvRow('负责人', leadAgent || task.ownerName ? owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, leadAgent?.tier === 'L1' ? 'L1' : null) : empty('未指派', '尚未指派负责人 Agent')),
          kvRow('Graph', task.graphName ? h('span', null, task.graphName) : empty('未关联工作流', '任务未记录关联的工作流')),
          kvRow('Root Session', leaderSessionId ? h('code', { className: 'pl-mono', title: leaderSessionId }, leaderSessionId) : empty('未绑定', '任务尚未启动或未记录')),
          kvRow('当前环节', currentNode ? h('span', null, `${currentNode.displayId} ${currentNode.name}`) : empty('未开始', '尚无进行中或待处理的环节')),
          kvRow('完成进度', h('span', null, `${doneCount}/${normal.length} 环节`)),
          kvRow('更新时间', timeCell(task.updatedAt))),
        /* E3：环节 chip 与起止 marker 分行表达——上面只列业务节点（1 2 3…），下面「起止」列 S/E，marker 淡化 */
        h('div', { className: 'pl-dsec' }, '环节'),
        h('div', { className: 'pl-chip-row' }, normalNodes.length ? normalNodes.map(n => h('span', {
          key: n.id, className: 'pl-chip-node ' + (n.status === 'done' ? 'done' : n.status === 'blocked' ? 'blocked' : ''),
          title: `${n.name} · ${statusText(n.status)}`,
        },
          h('span', { className: 'no' }, n.displayId),
          n.name, h('span', null, '·'), statusText(n.status))) : h('span', { className: 'pl-muted', style: { fontSize: 11 } }, '无业务环节')),
        h('div', { className: 'pl-dsec' }, '起止'),
        h('div', { className: 'pl-chip-row' }, markerNodes.map(n => h('span', {
          key: n.id, className: 'pl-chip-node marker ' + (n.status === 'done' ? 'done' : ''),
          title: `${n.name} · ${statusText(n.status)}`,
        },
          h('span', { className: 'no' }, n.nodeRole === 'start' ? 'S' : 'E'),
          n.name, h('span', null, '·'), statusText(n.status)))),
        /* event timeline: derived from node status (Host has no event stream) */
        h('div', { className: 'pl-dsec' }, '动态'),
        h('div', { className: 'pl-tl' }, nodes.map(n => h('div', { key: n.id, className: 'pl-tl-row ' + (n.status || 'todo') },
          h(StatusIcon, { status: n.status, size: 14 }),
          h('span', { className: 'n' }, `${n.displayId} ${n.name}`),
          h('span', { className: 'ev' }, eventText(n)),
          timeCell(n.updatedAt)))),
        /* E5：动作分级——左侧常规动作；右侧「编辑」+「终止任务」（danger 常态红，二次确认保留） */
        h('div', { className: 'pl-drawer-actions' },
          h('button', { className: 'pl-button', onClick: close }, '关闭'),
          leaderSessionId ? h('button', { className: 'pl-button', onClick: openSession, title: leaderSessionId }, '打开会话') : null,
          task.status === 'todo' ? h('button', { className: 'pl-button primary', disabled: busy, onClick: () => runTask(task.id) }, '启动任务') : null,
          humanBlocked.map(n => h('button', { key: n.id, className: 'pl-button primary', disabled: busy, title: `确认 ${n.name}`, onClick: () => act('task.complete', { taskId: task.id, nodeId: n.id }) }, '确认通过')),
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: () => onEdit(task) }, '编辑'),
          task.status !== 'done' && task.status !== 'terminated' ? h('button', { className: 'pl-button danger', disabled: busy, onClick: terminate, title: confirmTerm ? '再次点击确认终止' : '终止任务（危险操作）' }, confirmTerm ? '确认终止？' : '终止任务') : null)
      ));
    }

    /* ---------- workflows: gallery + editor two-state (spec §5) ---------- */
    function WorkflowsView({ state, act, busy, selectedGraph, setSelectedGraph, sessionId, setToast, setDialog }) {
      const graphs = state.graphs || [];
      const agents = state.agents || [];
      const agentMap = useMemo(() => agentById(agents), [agents]);
      const graph = graphs.find(g => g.id === selectedGraph) || graphs[0] || null;
      const [editing, setEditing] = useState(false);
      const [draft, setDraft] = useState(null);
      const [undoStack, setUndoStack] = useState([]);
      const [redoStack, setRedoStack] = useState([]);
      const [selNodeKey, setSelNodeKey] = useState(null);
      const [selEdgeIndex, setSelEdgeIndex] = useState(null);
      const [importing, setImporting] = useState(false);
      const inputRef = useRef(null);
      useEffect(() => { if (!selectedGraph && graphs[0]) setSelectedGraph(graphs[0].id); }, [graphs, selectedGraph, setSelectedGraph]);
      useEffect(() => { resetEdit(); }, [graph?.id]);

      const resetEdit = () => {
        setEditing(false); setDraft(null); setSelNodeKey(null); setSelEdgeIndex(null);
        setUndoStack([]); setRedoStack([]);
      };
      const startEdit = g => {
        setDraft({ name: g.name, description: g.description || '', nodes: (g.nodes || []).map(n => ({ ...n })), edges: (g.edges || []).map(e => ({ ...e })), defaultL1AgentId: g.defaultL1AgentId });
        setEditing(true);
        setSelNodeKey(null); setSelEdgeIndex(null); setUndoStack([]); setRedoStack([]);
      };
      /* Draft mutations keep an in-memory undo/redo snapshot stack; dropped on
         exit (spec §5 降级：不持久化). The draft itself is local state, so SSE
         refreshes repaint around it without clobbering in-progress edits. */
      const mutate = fn => { if (!draft) return; setUndoStack(s => [...s, draft]); setRedoStack([]); setDraft(fn(draft)); };
      const undo = () => { if (!undoStack.length || !draft) return; setRedoStack(r => [...r, draft]); setDraft(undoStack[undoStack.length - 1]); setUndoStack(s => s.slice(0, -1)); };
      const redo = () => { if (!redoStack.length || !draft) return; setUndoStack(s => [...s, draft]); setDraft(redoStack[redoStack.length - 1]); setRedoStack(r => r.slice(0, -1)); };

      const updateNode = (key, patch) => mutate(d => ({ ...d, nodes: d.nodes.map(n => (n.id || n.key) === key ? { ...n, ...patch } : n) }));
      const updateEdgeAt = (index, patch) => mutate(d => ({ ...d, edges: d.edges.map((e, i) => i === index ? { ...e, ...patch } : e) }));
      const removeNode = key => {
        mutate(d => ({ ...d, nodes: d.nodes.filter(n => (n.id || n.key) !== key), edges: d.edges.filter(e => (e.fromId || e.fromKey) !== key && (e.toId || e.toKey) !== key) }));
        setSelNodeKey(null);
      };
      const removeEdgeAt = index => {
        mutate(d => ({ ...d, edges: d.edges.filter((e, i) => i !== index) }));
        setSelEdgeIndex(null);
      };
      const addNode = () => {
        const key = 'n' + Date.now().toString(36);
        const a = agents.find(x => x.kind === 'agent');
        mutate(d => ({ ...d, nodes: [...d.nodes, { key, name: '新环节', nodeRole: 'normal', kind: 'agent', prompt: '', assigneeKind: 'agent', agentId: a?.id, x: 180, y: 90 + d.nodes.length * 20 }] }));
        setSelNodeKey(key); setSelEdgeIndex(null);
      };
      const addEdge = (fromKey, toKey, kind) => {
        if (!fromKey || !toKey || fromKey === toKey) return;
        const nextIndex = draft ? draft.edges.length : null;
        mutate(d => {
          if (d.edges.some(e => (e.fromId || e.fromKey) === fromKey && (e.toId || e.toKey) === toKey && (e.kind || 'flow') === kind)) return d;
          return { ...d, edges: [...d.edges, { fromKey, toKey, kind: kind || 'flow', label: '' }] };
        });
        setSelNodeKey(null);
        setSelEdgeIndex(nextIndex);
      };
      const assignAgent = agent => {
        if (!selNodeKey || !draft) { setToast({ text: '先在画布上选中一个环节，再从 Agent 池填入', kind: 'error' }); return; }
        const node = draft.nodes.find(n => (n.id || n.key) === selNodeKey);
        if (!node || node.nodeRole !== 'normal') { setToast({ text: '标记节点（开始/完成）不需要指派', kind: 'error' }); return; }
        updateNode(selNodeKey, { kind: agent.kind === 'human' ? 'human' : 'agent', assigneeKind: agent.kind === 'human' ? 'human' : 'agent', agentId: agent.id });
        setToast({ text: `已把「${agent.displayName || agent.name}」填入选中环节` });
      };
      /* Persist the canvas layout back into the draft before saving so nodes
         without explicit x/y land where the fallback layout drew them. */
      const withLayout = d => {
        const layout = layoutNodes(d.nodes);
        const byKey: any = new Map(layout.map((p: any) => [p.key, p]));
        return { ...d, nodes: d.nodes.map(n => { const p = byKey.get(n.id || n.key); return { ...n, x: p ? Math.round(p.x) : Number(n.x) || 0, y: p ? Math.round(p.y) : Number(n.y) || 0 }; }) };
      };
      const reworkMissing = d => (d.edges || []).find(e => (e.kind || 'flow') === 'rework' && (!String(e.guardJson || '').trim() || !(Number(e.maxIterations) >= 1)));
      const save = async () => {
        if (!draft || !graph) return;
        const bad = reworkMissing(draft);
        if (bad) { setToast({ text: 'rework 需要 guard 与 max_iterations', kind: 'error' }); return; }
        const d = withLayout(draft);
        const r = await act('graph.save', { versionId: graph.versionId, name: d.name, description: d.description, nodes: d.nodes, edges: d.edges, defaultL1AgentId: d.defaultL1AgentId }, false);
        if (r.ok) { setToast({ text: '草稿已保存' }); resetEdit(); }
        return r;
      };
      const saveAndPublish = async () => {
        if (!draft || !graph) return;
        const bad = reworkMissing(draft);
        if (bad) { setToast({ text: 'rework 需要 guard 与 max_iterations', kind: 'error' }); return; }
        const d = withLayout(draft);
        const r = await act('graph.save', { versionId: graph.versionId, name: d.name, description: d.description, nodes: d.nodes, edges: d.edges, defaultL1AgentId: d.defaultL1AgentId }, false);
        if (!r.ok) return;
        /* postAction already installed the post-save state; read the fresh
           versionId from it before publishing. */
        const fresh = (cache.workspace.state?.graphs || []).find(x => x.id === graph.id);
        if (!fresh?.versionId) { setToast({ text: '保存后未找到版本，无法发布', kind: 'error' }); return; }
        const pr = await act('graph.publish', { versionId: fresh.versionId }, `已发布 v${fresh.version}`);
        if (pr.ok) resetEdit();
      };
      /* Published graphs are immutable: editing them opens a cloned draft via
         graph.newDraft (Host-side publish→draft clone semantics). */
      const newDraft = async g => {
        if (!g || isShared(g.id)) return;
        const r = await act('graph.newDraft', { graphId: g.id }, '已创建新版本草稿');
        if (r.ok) {
          const fresh = (cache.workspace.state?.graphs || []).find(x => x.id === g.id);
          if (fresh && fresh.versionStatus !== 'published') startEdit(fresh);
        }
      };
      const editGraph = g => {
        setSelectedGraph(g.id);
        if (g.versionStatus === 'published') newDraft(g);
        else startEdit(g);
      };
      const exportOne = async g => {
        try {
          const res = await call(`/api/piline/export?graphId=${encodeURIComponent(g.id)}&sessionId=${encodeURIComponent(sessionId || '')}`);
          const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${String(g.key || g.name || 'workflow')}.piline.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } catch (e) { setToast({ text: e.message || String(e), kind: 'error' }); }
      };
      const importFile = async file => {
        if (!file) return;
        setImporting(true);
        try {
          const text = await file.text();
          const body = JSON.parse(text);
          const envelope = await call('/api/piline/import', { method: 'POST', body: JSON.stringify({ workflow: body, sessionId }) });
          await adoptState('workspace', envelope);
          setToast({ text: '工作流已导入' });
        } catch (e) { setToast({ text: e.message || String(e), kind: 'error' }); } finally { setImporting(false); }
      };
      const createWorkflow = () => setDialog({
        heading: '新建工作流',
        confirmText: '创建',
        fields: [
          { key: 'name', label: '工作流名称', type: 'text', required: true, placeholder: '例如：迭代流水线' },
          { key: 'description', label: '描述（可选）', type: 'textarea' },
        ],
        onSubmit: async values => {
          const r = await act('graph.create', { name: values.name, description: values.description }, '工作流已创建');
          if (r.ok) setDialog(null);
          return r;
        },
      });
      const copyShared = g => act('graph.copyGlobal', { globalId: g.sourceId || String(g.id).slice('shared:graph:'.length) }, '已复制到本工作区');

      const keyOf = n => n.id || n.key;
      const fromKey = e => e.fromId || e.fromKey;
      const toKey = e => e.toId || e.toKey;
      const nameOf = key => ((draft ? draft.nodes : graph?.nodes) || []).find(n => keyOf(n) === key)?.name || key;
      const selNode = editing && draft && selNodeKey ? draft.nodes.find(n => keyOf(n) === selNodeKey) : null;
      const selEdge = editing && draft && selEdgeIndex != null ? draft.edges[selEdgeIndex] : null;
      const l1Name = id => { const a = agentMap.get(id); return a ? (a.displayName || a.name) : '未设置'; };
      /* Validation checklist, computed live from the draft (spec §5 default inspector). */
      const checks = draft ? (() => {
        const starts = draft.nodes.filter(n => n.nodeRole === 'start').length;
        const ends = draft.nodes.filter(n => n.nodeRole === 'end').length;
        const reworkOk = draft.edges.every(e => (e.kind || 'flow') !== 'rework' || (String(e.guardJson || '').trim() && Number(e.maxIterations) >= 1));
        const assignedOk = draft.nodes.filter(n => n.nodeRole === 'normal').every(n => n.assigneeKind === 'l1_owner' || n.agentId);
        const promptOk = draft.nodes.filter(n => n.nodeRole === 'normal' && n.kind === 'agent').every(n => String(n.prompt || '').trim());
        return [
          { ok: starts === 1 && ends === 1, text: `Start ${starts} / End ${ends}（各 1）` },
          { ok: reworkOk, text: '返工边有守卫与上限' },
          { ok: assignedOk, text: '环节已指派（Agent / 人工 / L1 负责人）' },
          { ok: promptOk, text: 'Agent 环节提示词已写' },
        ];
      })() : [];
      const checkRow = c => h('span', { key: c.text, className: c.ok ? 'ok' : 'bad' }, `${c.ok ? '✓' : '✗'} ${c.text}`);

      const statusBadgeOf = g => h('span', { className: 'pl-badge ' + (g.versionStatus === 'published' ? 'L1' : '') },
        g.versionStatus === 'published' ? `已发布 v${g.version}` : `草稿 · v${g.version || 1}`);

      const inspector = !editing ? null
        : selEdge && !selNode ? h(React.Fragment, null,
            h('h3', null, '连线属性'),
            h('div', { className: 'hint pl-mono' }, `${nameOf(fromKey(selEdge))} → ${nameOf(toKey(selEdge))}`),
            h(Field, { id: 'pl-e-from', label: '起点' }, h('select', { id: 'pl-e-from', className: 'pl-select', value: fromKey(selEdge) || '', onChange: e => updateEdgeAt(selEdgeIndex, { fromKey: e.target.value }) }, (draft.nodes || []).map(n => h('option', { key: keyOf(n), value: keyOf(n) }, n.name)))),
            h(Field, { id: 'pl-e-to', label: '终点' }, h('select', { id: 'pl-e-to', className: 'pl-select', value: toKey(selEdge) || '', onChange: e => updateEdgeAt(selEdgeIndex, { toKey: e.target.value }) }, (draft.nodes || []).map(n => h('option', { key: keyOf(n), value: keyOf(n) }, n.name)))),
            h(Field, { id: 'pl-e-kind', label: '类型' }, h('select', { id: 'pl-e-kind', className: 'pl-select', value: selEdge.kind || 'flow', onChange: e => updateEdgeAt(selEdgeIndex, { kind: e.target.value }) }, h('option', { value: 'flow' }, 'flow · 正常下一步'), h('option', { value: 'rework' }, 'rework · 返工打回'))),
            h('div', { className: 'hint' }, (selEdge.kind || 'flow') === 'rework' ? '当前环节不通过时打回上游，需要触发条件与上限。' : '顺序流转到下一环节。'),
            (selEdge.kind || 'flow') === 'rework' ? h(React.Fragment, null,
              h(Field, { id: 'pl-e-guard', label: '触发条件（guardJson，必填）' }, h('textarea', { id: 'pl-e-guard', className: 'pl-textarea', value: selEdge.guardJson || '', placeholder: '{"failed": true}', onChange: e => updateEdgeAt(selEdgeIndex, { guardJson: e.target.value }) })),
              h(Field, { id: 'pl-e-max', label: '最多返工次数（必填）' }, h('input', { id: 'pl-e-max', className: 'pl-input', type: 'number', min: 1, value: selEdge.maxIterations || '', onChange: e => updateEdgeAt(selEdgeIndex, { maxIterations: e.target.value ? Number(e.target.value) : undefined }) })),
            ) : h(Field, { id: 'pl-e-label', label: '标签（可选）' }, h('input', { id: 'pl-e-label', className: 'pl-input', value: selEdge.label || '', onChange: e => updateEdgeAt(selEdgeIndex, { label: e.target.value }) })),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
              h('button', { className: 'pl-mini', onClick: () => setSelEdgeIndex(null) }, '取消选中'),
              h('button', { className: 'pl-mini', onClick: () => removeEdgeAt(selEdgeIndex) }, '删除连线')),
          )
        : selNode && selNode.nodeRole === 'end' ? h(React.Fragment, null,
            h('h3', null, 'End 节点'),
            h('div', { className: 'hint' }, '全图唯一；不配 Agent；所有 flow 入边完成后自动完成。'),
            h(Field, { id: 'pl-end-name', label: '名称' }, h('input', { id: 'pl-end-name', className: 'pl-input', value: selNode.name || '', onChange: e => updateNode(keyOf(selNode), { name: e.target.value }) })),
            h(Field, { id: 'pl-end-outcome', label: 'outcome' }, h('select', { id: 'pl-end-outcome', className: 'pl-select', value: selNode.outcome || 'success', onChange: e => updateNode(keyOf(selNode), { outcome: e.target.value }) },
              h('option', { value: 'success' }, 'success'), h('option', { value: 'cancel' }, 'cancel'), h('option', { value: 'abort' }, 'abort'))),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
              h('button', { className: 'pl-mini', onClick: () => setSelNodeKey(null) }, '取消选中')),
          )
        : selNode && selNode.nodeRole === 'start' ? h(React.Fragment, null,
            h('h3', null, 'Start 节点'),
            h('div', { className: 'hint' }, '全图唯一；不配 Agent；任务从这里开始。'),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
              h('button', { className: 'pl-mini', onClick: () => setSelNodeKey(null) }, '取消选中')),
          )
        : selNode ? h(React.Fragment, null,
            h('h3', null, '环节属性'),
            h('div', { className: 'hint' }, selNode.kind === 'human' ? '人工节点（只能派真人，作为人工闸门）' : 'Agent 节点（只能派 Agent）'),
            h(Field, { id: 'pl-n-name', label: '环节名称' }, h('input', { id: 'pl-n-name', className: 'pl-input', value: selNode.name || '', onChange: e => updateNode(keyOf(selNode), { name: e.target.value }) })),
            h(Field, { id: 'pl-n-kind', label: '执行类型' }, h('select', { id: 'pl-n-kind', className: 'pl-select', value: selNode.kind || 'agent', onChange: e => { const kind = e.target.value; const a = agents.find(x => x.kind === (kind === 'human' ? 'human' : 'agent')); updateNode(keyOf(selNode), { kind, assigneeKind: kind === 'human' ? 'human' : 'agent', agentId: a?.id }); } }, h('option', { value: 'agent' }, 'Agent'), h('option', { value: 'human' }, '人工'))),
            h(Field, { id: 'pl-n-assignee', label: '指派' }, h('select', { id: 'pl-n-assignee', className: 'pl-select', value: selNode.assigneeKind || (selNode.kind === 'human' ? 'human' : 'agent'), onChange: e => { const v = e.target.value; updateNode(keyOf(selNode), { assigneeKind: v, agentId: v === 'l1_owner' ? undefined : (agents.find(a => a.kind === (selNode.kind === 'human' ? 'human' : 'agent'))?.id) }); } }, selNode.kind === 'human' ? h('option', { value: 'human' }, '人工') : [h('option', { key: 'agent', value: 'agent' }, '指定 Agent'), h('option', { key: 'l1', value: 'l1_owner' }, 'L1 自带')])),
            (selNode.assigneeKind !== 'l1_owner') ? h(Field, { id: 'pl-n-agent', label: '负责人' }, h('select', { id: 'pl-n-agent', className: 'pl-select', value: selNode.agentId || '', onChange: e => updateNode(keyOf(selNode), { agentId: e.target.value }) }, h('option', { value: '' }, '选择…'), agents.filter(a => selNode.kind === 'human' ? a.kind === 'human' : a.kind === 'agent').map(a => h('option', { key: a.id, value: a.id }, a.displayName || a.name)))) : null,
            h(Field, { id: 'pl-n-prompt', label: '提示词' }, h('textarea', { id: 'pl-n-prompt', className: 'pl-textarea', value: selNode.prompt || '', placeholder: '这个环节要做什么', onChange: e => updateNode(keyOf(selNode), { prompt: e.target.value }) })),
            h('div', { style: { display: 'flex', gap: 6 } },
              h(Field, { id: 'pl-n-x', label: 'x' }, h('input', { id: 'pl-n-x', className: 'pl-input', type: 'number', value: Math.round(Number(selNode.x) || 0), onChange: e => updateNode(keyOf(selNode), { x: Number(e.target.value) }) })),
              h(Field, { id: 'pl-n-y', label: 'y' }, h('input', { id: 'pl-n-y', className: 'pl-input', type: 'number', value: Math.round(Number(selNode.y) || 0), onChange: e => updateNode(keyOf(selNode), { y: Number(e.target.value) }) }))),
            h('div', { className: 'pl-dsec' }, '出边'),
            h('div', { className: 'pl-edge-list' },
              (() => {
                const outs = draft.edges.map((e, i) => ({ e, i })).filter(({ e }) => fromKey(e) === keyOf(selNode));
                return outs.length ? outs.map(({ e, i }) => h('button', {
                  key: i, className: 'pl-edge-row' + (selEdgeIndex === i ? ' sel' : ''),
                  onClick: () => { setSelEdgeIndex(i); },
                }, `→ ${nameOf(toKey(e))} · ${(e.kind || 'flow') === 'rework' ? '返工' : '顺序'}${e.maxIterations ? ` ≤${e.maxIterations}` : ''}`)) : [h('span', { className: 'hint', key: 'none' }, '还没有出边')];
              })()),
            h(Field, { id: 'pl-n-addedge', label: '添加出边' }, h('div', { style: { display: 'flex', gap: 6 } },
              h('select', { id: 'pl-n-addedge-target', className: 'pl-select', defaultValue: '', 'aria-label': '出边目标' }, draft.nodes.filter(n => keyOf(n) !== keyOf(selNode) && n.nodeRole !== 'start').map(n => h('option', { key: keyOf(n), value: keyOf(n) }, n.name + (n.nodeRole === 'end' ? '（End）' : '')))),
              h('button', { className: 'pl-mini', onClick: () => { const el = document.getElementById('pl-n-addedge-target'); addEdge(keyOf(selNode), (el as any)?.value, 'flow'); } }, '添加'))),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
              h('button', { className: 'pl-mini', onClick: () => setSelNodeKey(null) }, '取消选中'),
              h('button', { className: 'pl-mini', onClick: () => removeNode(keyOf(selNode)) }, '删除环节')),
          )
        : h(React.Fragment, null,
            h('h3', null, '工作流属性'),
            h('div', { className: 'hint' }, '点画布上的环节、标记或边查看属性；从左侧 Agent 池点击填入选中环节。'),
            h(Field, { id: 'pl-wf-name', label: '名称' }, h('input', { id: 'pl-wf-name', className: 'pl-input', value: draft.name, onChange: e => mutate(d => ({ ...d, name: e.target.value })) })),
            h(Field, { id: 'pl-wf-desc', label: '描述' }, h('textarea', { id: 'pl-wf-desc', className: 'pl-textarea', value: draft.description, onChange: e => mutate(d => ({ ...d, description: e.target.value })) })),
            h(Field, { id: 'pl-wf-l1', label: '本图默认 L1 负责人' }, h('select', { id: 'pl-wf-l1', className: 'pl-select', value: draft.defaultL1AgentId || '', onChange: e => mutate(d => ({ ...d, defaultL1AgentId: e.target.value || undefined })) }, h('option', { value: '' }, '选择…'), agents.filter(a => a.kind === 'agent' && ['L1', 'both'].includes(String(a.tier))).map(a => h('option', { key: a.id, value: a.id }, `${a.displayName || a.name}${a.role ? ` · ${a.role}` : ''}`)))),
            h('div', { className: 'pl-dsec' }, '校验'),
            h('div', { className: 'pl-check' }, checks.map(checkRow)),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 12 } },
              h('button', { className: 'pl-mini', onClick: addNode }, '+ 环节')));

      const agentPool = h('aside', { className: 'pl-agent-pool', 'aria-label': 'Agent 池' },
        h('div', { className: 'label' }, 'AGENT 池'),
        h('div', { className: 'hint' }, '点击填入选中环节；一个 Agent 可指多个节点。'),
        agents.map(a => h('button', { key: a.id, className: 'pl-pool-row', onClick: () => assignAgent(a), title: '填入当前选中环节' },
          h(Avatar, { agent: a }),
          h('span', { className: 'n' }, a.displayName || a.name),
          a.tier ? h('span', { className: 'pl-badge ' + String(a.tier).toLowerCase() }, a.tier) : null)));

      const gallery = h(React.Fragment, null,
        h('div', { className: 'pl-wf-head' },
          h('div', null, h('h2', null, '工作流'), h('p', null, 'Graph 是模板；任务在创建时钉住版本，模板后续改版不影响运行中的任务。')),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button primary', onClick: createWorkflow, disabled: busy }, '新建工作流'),
          h('button', { className: 'pl-button', onClick: () => inputRef.current?.click(), disabled: importing }, importing ? '导入中…' : '导入工作流'),
          h('input', { ref: inputRef, type: 'file', accept: 'application/json', style: { display: 'none' }, onChange: e => importFile(e.target.files?.[0]) })),
        h('div', { className: 'pl-grid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' } },
          graphs.length === 0 ? h('div', { className: 'pl-empty' }, h('strong', null, '还没有工作流'), '先创建一个工作流，定义节点、指派与返工规则；发布版本后即可新建任务。') : graphs.map(g => {
            const taskCount = (state.tasks || []).filter(t => t.graphId === g.id).length;
            const reworkCount = (g.edges || []).filter(e => (e.kind || 'flow') === 'rework').length;
            return h('div', { key: g.id, className: 'pl-gcard', style: { display: 'flex', flexDirection: 'column' }, ...pressable(() => setSelectedGraph(g.id), { 'aria-pressed': graph?.id === g.id }) },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                h('h3', { style: { margin: 0, fontSize: 13, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, g.name),
                statusBadgeOf(g),
                isShared(g.id) ? h('span', { className: 'pl-badge shared' }, '共享库') : null),
              h('p', null, g.description || '—'),
              h('div', { className: 'pl-gmeta' }, `${g.nodes?.length || 0} 个节点 · ${reworkCount} 条返工边 · 默认 L1 ${l1Name(g.defaultL1AgentId)} · 更新 ${relativeTime(g.updatedAt) || '—'}`),
              h('div', { className: 'foot' },
                h('span', { className: 'pl-muted', style: { fontSize: 10.5 } }, `${taskCount} 个任务`),
                h('span', { className: 'pl-spacer' }),
                h('button', { className: 'pl-mini', onClick: e => { e.stopPropagation(); exportOne(g); }, title: '导出此工作流' }, '导出'),
                isShared(g.id) ? h('button', { className: 'pl-mini', disabled: busy, onClick: e => { e.stopPropagation(); copyShared(g); } }, '复制到本工作区') : null,
                h('button', { className: 'pl-mini', disabled: busy || isShared(g.id), title: isShared(g.id) ? '共享定义只读；请先复制到本工作区' : (g.versionStatus === 'published' ? '开新版本草稿并进入编辑' : '进入编辑'), onClick: e => { e.stopPropagation(); editGraph(g); } }, '编辑')));
          }),
          h('div', { className: 'pl-gcard dashed', ...pressable(createWorkflow) },
            h('div', { className: 'plus' }, '＋'),
            h('div', null, h('strong', null, '新建工作流')),
            h('div', { style: { fontSize: 11, marginTop: 3 } }, '定义节点、指派与返工规则，先建草稿再局部编辑'))));

      const editor = editing && draft && graph ? h(React.Fragment, null,
        h('div', { className: 'pl-editor-head' },
          h('button', { className: 'pl-button', onClick: resetEdit }, '← 工作流'),
          h('div', { className: 'pl-editor-title' }, draft.name || graph.name, h('span', { className: 'ver' }, `v${graph.version}`),
            graph.versionStatus === 'published' ? statusBadgeOf(graph)
              : h('span', { className: 'pl-badge' }, graph.version > 1 ? `草稿 · 基于 v${graph.version - 1}` : '草稿')),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: addNode }, '+ 环节'),
          h('button', { className: 'pl-button', disabled: !undoStack.length, onClick: undo, title: '撤销上一次修改（编辑态内存栈）' }, '撤销'),
          h('button', { className: 'pl-button', disabled: !redoStack.length, onClick: redo, title: '重做（编辑态内存栈）' }, '重做'),
          h('button', { className: 'pl-button', disabled: busy, onClick: save }, '保存草稿'),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: saveAndPublish }, `发布 v${graph.version}`)),
        h('div', { className: 'pl-canvas-split' },
          agentPool,
          h('div', { className: 'pl-canvas-main', style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' } },
            h(Canvas, {
              nodes: draft.nodes || [],
              edges: draft.edges || [],
              agents, instance: false, editable: true,
              selectedKey: selNodeKey,
              onSelect: key => { setSelNodeKey(key); setSelEdgeIndex(null); },
            }),
            h('div', { className: 'pl-canvas-foot' },
              h(CanvasLegend, null),
              h('span', null, '编辑中：点节点或边选中，右侧面板改属性。'))),
          h('div', { className: 'pl-inspector' }, inspector)))
        : h('div', { className: 'pl-card pl-empty' }, graph ? [h('strong', { key: 't' }, '选择上方工作流卡片进入编辑'), h('span', { key: 'd' }, '点卡片或「编辑」进入画布编辑态。')] : [h('strong', { key: 't' }, '还没有工作流'), h('span', { key: 'd' }, '先创建一个工作流，发布版本后即可新建任务。')]);

      return editing ? editor : gallery;
    }

    /* ---------- agents: tree + cards + edit drawer ---------- */
    function AgentTree({ treeData, agents, onOpen }) {
      /* F4：仅本任务（默认开：隐藏未绑定任务的噪声会话）与仅活跃（默认关）。Hooks first. */
      const [onlyTask, setOnlyTask] = useState(true);
      const [onlyActive, setOnlyActive] = useState(false);
      const [closedGroups, setClosedGroups] = useState(() => new Set());
      if (!treeData || !treeData.length) return null;
      let items = treeData.map(t => ({ ...t, key: String(t.sessionId || t.name || Math.random()) }));
      if (onlyTask) items = items.filter(t => t.taskId);
      if (onlyActive) items = items.filter(t => t.status === 'running');
      const known = new Set(items.map(i => i.sessionId));
      const roots = items.filter(i => !i.parentSessionId || !known.has(i.parentSessionId));
      const childrenOf = sid => items.filter(i => i.parentSessionId && i.parentSessionId === sid);
      /* F4：按任务分组的可折叠分区（工作流/任务名作分组标题）。 */
      const groups = new Map();
      for (const r of roots) {
        const key = r.taskId || '';
        if (!groups.has(key)) groups.set(key, { key, title: r.taskTitle ? `${r.taskDisplayId || ''} ${r.taskTitle}`.trim() : (r.taskDisplayId || '未关联任务'), items: [] });
        groups.get(key).items.push(r);
      }
      const row = (t, child) => { const idPrefix = String(t.sessionId || '').replace(/^session-/, '').slice(0, 8);
        /* F3：名称已是 id 前 8 位时不再重复显示 ID 胶囊；仅 fallback 且名称另有来源时显示。 */
        const shown = t.label || ((t.name && !/^session-/.test(t.name)) ? t.name : idPrefix);
        const showIdChip = Boolean(t.fallback && !t.label && t.name && t.name !== idPrefix);
        return h('div', { className: 'pl-tree-row' + (child ? ' child' : ''), key: t.key, role: onOpen ? 'button' : undefined, tabIndex: onOpen ? 0 : undefined, title: t.label ? t.sessionId : undefined, onClick: onOpen ? () => onOpen(t.sessionId) : undefined, onKeyDown: onOpen ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(t.sessionId); } } : undefined },
        h(Avatar, { agent: { name: t.name, avatarSeed: t.sessionId || t.name }, size: 16 }),
        h('span', { className: 'n' }, shown, t.tier ? h('span', { className: 'pl-badge ' + String(t.tier).toLowerCase(), style: { marginLeft: 6 } }, t.tier) : null, showIdChip ? h('span', { className: 'pl-chip', style: { marginLeft: 6 }, title: t.sessionId || '' }, 'ID') : null, t.role && t.role !== t.tier ? h('span', { className: 'pl-chip' }, t.role) : null),
        h('span', { className: 's' }, statusText(t.status || 'todo'))); };
      const renderTree = node => [row(node, Boolean(node.parentSessionId && known.has(node.parentSessionId))), ...childrenOf(node.sessionId).flatMap(renderTree)];
      const toggleGroup = key => setClosedGroups(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
      return h('div', { className: 'pl-tree' },
        h('h4', null, 'Agent 运行树'),
        h('div', { className: 'pl-tree-filters' },
          h('label', null, h('input', { type: 'checkbox', checked: onlyTask, onChange: e => setOnlyTask(e.target.checked) }), '仅本任务'),
          h('label', null, h('input', { type: 'checkbox', checked: onlyActive, onChange: e => setOnlyActive(e.target.checked) }), '仅活跃')),
        /* D1：过滤后 0 行给空态，不再只剩过滤条浮在表格旁 */
        items.length === 0 ? h('div', { className: 'pl-tree-empty' },
          h('strong', null, '暂无运行中的 Agent'), h('span', null, '任务启动后 L1/L2 会挂在这里')) :
        [...groups.values()].map(gr => h('div', { className: 'pl-tree-group', key: gr.key || 'none' },
          h('button', { 'aria-expanded': !closedGroups.has(gr.key), onClick: () => toggleGroup(gr.key) }, closedGroups.has(gr.key) ? '▸' : '▾', gr.title, h('span', { className: 'pl-count' }, ` ${gr.items.length}`)),
          closedGroups.has(gr.key) ? null : gr.items.flatMap(renderTree))));
    }

    function AgentDrawer({ agent, isNew, scope, act, busy, onClose, agents }) {
      const [f, setF] = useState(() => ({
        name: agent?.name || '', displayName: agent?.displayName || '', role: agent?.role || '',
        tier: agent?.tier || 'L2', model: agent?.model || '', basePrompt: agent?.basePrompt || '', avatarSeed: agent?.avatarSeed || agent?.name || '',
      }));
      const [error, setError] = useState(null);
      const [confirmDel, setConfirmDel] = useState(false);
      useEffect(() => { if (!confirmDel) return; const t = setTimeout(() => setConfirmDel(false), 3000); return () => clearTimeout(t); }, [confirmDel]);
      const set = (key, v) => setF(prev => ({ ...prev, [key]: v }));
      const isHuman = f.tier === 'human';
      const save = async () => {
        if (!String(f.name).trim()) { setError('Agent 名称不能为空'); return; }
        const payload = { ...f };
        if (isNew) payload.kind = f.tier === 'human' ? 'human' : 'agent';
        if (!isNew) payload.agentId = agent.agentId || agent.id;
        const r = await act(scope === 'global' ? 'agent.create' : 'agent.save', payload, isNew ? 'Agent 已创建' : 'Agent 已保存');
        /* For an existing agent the workspace route takes agent.save; the global
           route also uses agent.save when the agent already exists. Retry with
           the save verb when create was wrong for a non-new drawer. */
        if (!r.ok && isNew && /exists|duplicate/i.test(r.error || '')) {
          const r2 = await act('agent.save', { ...payload, agentId: undefined }, 'Agent 已保存');
          if (r2.ok) { onClose(); return; }
        }
        if (r.ok) onClose(); else setError(r.error);
      };
      const remove = async () => {
        if (!confirmDel) { setConfirmDel(true); return; }
        const r = await act('agent.delete', { agentId: agent.agentId || agent.id, confirm: true });
        if (r.ok) { onClose(); return; }
        if (/Unknown action/i.test(r.error || '')) setError('Host 尚未提供 agent.delete（软删）；请稍后重试或由 Host 侧补齐。');
        else setError(r.error);
      };
      return h(Modal, { onClose, label: isNew ? '新建 Agent' : `编辑 Agent ${agent?.displayName || agent?.name || ''}` },
        h('h2', null, isNew ? '新建 Agent' : `编辑 ${agent?.displayName || agent?.name || ''}`),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 } },
          h(Avatar, { agent: { ...agent, ...f, avatarSeed: f.avatarSeed }, size: 'big' }),
          h('div', null,
            h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, '头像由 seed 生成（DiceBear）'),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 4 } },
              h('input', { className: 'pl-input', value: f.avatarSeed, onChange: e => set('avatarSeed', e.target.value), style: { width: 150 }, 'aria-label': '头像 seed' }),
              h('button', { className: 'pl-mini', onClick: () => set('avatarSeed', randomSeed()), title: '随机 8 位 seed 换头像' }, '随机'),
              h('button', { className: 'pl-mini', onClick: () => set('avatarSeed', agent?.avatarSeed || agent?.name || '') }, '还原'))),
          scope === 'global' ? h('span', { className: 'pl-badge shared', style: { marginLeft: 'auto' } }, '全局共享') : null),
        h(Field, { id: 'pl-a-name', label: '名称（唯一标识）' }, h('input', { id: 'pl-a-name', className: 'pl-input', value: f.name, disabled: !isNew && Boolean(agent?.name) && !isNew, onChange: e => set('name', e.target.value) })),
        h(Field, { id: 'pl-a-display', label: '显示名' }, h('input', { id: 'pl-a-display', className: 'pl-input', value: f.displayName, onChange: e => set('displayName', e.target.value) })),
        h(Field, { id: 'pl-a-role', label: '角色' }, h('input', { id: 'pl-a-role', className: 'pl-input', value: f.role, placeholder: '例如 Auditor / Developer', onChange: e => set('role', e.target.value) })),
        h(Field, { id: 'pl-a-tier', label: '层级' }, h('select', { id: 'pl-a-tier', className: 'pl-select', value: f.tier, onChange: e => set('tier', e.target.value) },
          h('option', { value: 'L1' }, 'L1（卡负责人）'), h('option', { value: 'L2' }, 'L2（开发者）'), h('option', { value: 'both' }, 'L1+L2 兼任'), h('option', { value: 'human' }, '人工'))),
        h(Field, { id: 'pl-a-model', label: '模型（可选）' }, h('input', { id: 'pl-a-model', className: 'pl-input', value: f.model, placeholder: '例如 glm-5.3-flash', onChange: e => set('model', e.target.value) })),
        h(Field, { id: 'pl-a-prompt', label: '基础提示词' }, h('textarea', { id: 'pl-a-prompt', className: 'pl-textarea', value: f.basePrompt, placeholder: '这个 Agent 的职责与边界', onChange: e => set('basePrompt', e.target.value) })),
        error ? h('div', { className: 'pl-error', style: { marginBottom: 10 } }, error) : null,
        h('div', { className: 'pl-edit-actions' },
          !isNew ? h('button', { className: 'pl-button danger', disabled: busy, onClick: remove }, confirmDel ? '确认删除？' : '删除') : null,
          h('span', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: onClose }, '取消'),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: save }, isNew ? '创建' : '保存')));
    }

    /* Tier sections in the fixed spec order; agents without a usable tier get
       a trailing bucket so no card is ever dropped from the grid. */
    const TIER_SECTIONS = [['L1', 'L1 · 卡负责人'], ['L2', 'L2 · 开发者'], ['both', 'L1+L2 · 兼任'], ['human', '人工']];
    const tierOf = a => (a.tier ? String(a.tier).toLowerCase() : (a.kind === 'human' ? 'human' : null));

    /* "Used by these nodes": derived from graph template assignments (node.agentId). */
    function usageOf(agentId, graphs) {
      const rows = [];
      for (const g of graphs || []) for (const n of g.nodes || []) if (n.agentId === agentId) rows.push({ graph: g.name, node: n.name });
      return rows;
    }

    /* In-page detail state (not a Modal): left = profile editor, right = usage
       list + run semantics. Draft lives in local state so SSE repaints never
       clobber in-progress inputs; a store tick shows the dataMoved hint. */
    function AgentDetail({ agent, state, act, busy, onClose }) {
      const isHuman = agent.kind === 'human' || agent.tier === 'human';
      const [f, setF] = useState(() => ({
        name: agent.name || '', displayName: agent.displayName || '', role: agent.role || '',
        tier: agent.tier || 'L2', model: agent.model || '', basePrompt: agent.basePrompt || '',
        avatarSeed: agent.avatarSeed || agent.name || '', avatarColor: agent.avatarColor || '',
        skills: Array.isArray(agent.skills) ? [...agent.skills] : [],
      }));
      const [skillInput, setSkillInput] = useState('');
      const [error, setError] = useState(null);
      const tick = useStoreTick();
      const tickAtEdit = useRef(null);
      useEffect(() => { if (tickAtEdit.current === null) tickAtEdit.current = tick; }, []);
      const dataMoved = tickAtEdit.current !== null && tick > tickAtEdit.current;
      const usage = useMemo(() => usageOf(agent.id, state?.graphs), [agent.id, state?.graphs]);
      const set = (k, v) => setF(p => ({ ...p, [k]: v }));
      const addSkill = () => {
        const v = String(skillInput).trim();
        if (!v || f.skills.includes(v)) { setSkillInput(''); return; }
        set('skills', [...f.skills, v]); setSkillInput('');
      };
      const removeSkill = s => set('skills', f.skills.filter(x => x !== s));
      const save = async () => {
        if (!String(f.displayName || f.name).trim()) { setError('Agent 名称不能为空'); return; }
        const payload: any = { agentId: agent.agentId || agent.id, name: f.name, displayName: f.displayName, role: f.role, tier: f.tier, model: f.model, basePrompt: f.basePrompt, avatarSeed: f.avatarSeed };
        if (f.avatarColor) payload.avatarColor = f.avatarColor;
        if (!isHuman) payload.skills = f.skills;
        const r = await act('agent.save', payload, 'Agent 已保存');
        if (r.ok) onClose(); else setError(r.error);
      };
      const tierBadge = f.tier ? h('span', { className: 'pl-badge ' + String(f.tier).toLowerCase() }, f.tier) : null;
      return h('div', { className: 'pl-agent-detail' },
        h('div', { className: 'pl-editor-head' },
          h('button', { className: 'pl-button', onClick: onClose }, '← Agent'),
          h('div', { className: 'pl-editor-title' }, f.displayName || f.name, tierBadge),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button primary', disabled: busy, onClick: save }, '保存')),
        dataMoved ? h('div', { className: 'pl-fresh' },
          h('span', null, '数据在其他来源有更新（当前编辑内容未受影响）'),
          h('button', { className: 'pl-mini', onClick: () => load('workspace', cache.workspace.sessionId, { silent: true }) }, '查看最新')) : null,
        h('div', { className: 'pl-agent-detail-grid' },
          h('div', { className: 'pl-card pl-agent-detail-card' },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 } },
              h(Avatar, { agent: { ...agent, ...f, avatarSeed: f.avatarSeed }, size: 'big' }),
              h('div', null,
                h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, '头像由 seed 生成（DiceBear）'),
                h('div', { className: 'pl-mono', style: { fontSize: 10, color: 'var(--dsw-alias-label-secondary)', marginTop: 2 } }, `seed: ${f.avatarSeed}`)),
              h('div', { style: { display: 'flex', gap: 6, marginLeft: 'auto' } },
                h('button', { className: 'pl-mini', disabled: isHuman, onClick: () => set('avatarSeed', randomSeed()), title: '随机 8 位 seed 换头像' }, '换一个'),
                h('button', { className: 'pl-mini', disabled: isHuman, onClick: () => set('avatarSeed', agent.avatarSeed || agent.name || '') }, '还原'))),
            h(Field, { id: 'pl-ad-name', label: '显示名' }, h('input', { id: 'pl-ad-name', className: 'pl-input', value: f.displayName, disabled: isHuman, onChange: e => set('displayName', e.target.value) })),
            h(Field, { id: 'pl-ad-key', label: '名称（唯一标识）' }, h('input', { id: 'pl-ad-key', className: 'pl-input', value: f.name, disabled: isHuman || Boolean(agent.name), onChange: e => set('name', e.target.value) })),
            h(Field, { id: 'pl-ad-role', label: '角色' }, h('input', { id: 'pl-ad-role', className: 'pl-input', value: f.role, disabled: isHuman, placeholder: '例如 Auditor / Developer', onChange: e => set('role', e.target.value) })),
            !isHuman ? h(Field, { id: 'pl-ad-tier', label: '层级' }, h('select', { id: 'pl-ad-tier', className: 'pl-select', value: f.tier, onChange: e => set('tier', e.target.value) },
              h('option', { value: 'L1' }, 'L1（卡负责人）'), h('option', { value: 'L2' }, 'L2（开发者）'), h('option', { value: 'both' }, 'L1+L2 兼任'))) : null,
            h(Field, { id: 'pl-ad-model', label: '模型（可选）' }, h('input', { id: 'pl-ad-model', className: 'pl-input', value: f.model, disabled: isHuman, placeholder: '例如 glm-5.3-flash', onChange: e => set('model', e.target.value) })),
            h(Field, { id: 'pl-ad-color', label: '头像颜色（图片加载失败时的兜底底色）' }, h('input', { id: 'pl-ad-color', className: 'pl-input', value: f.avatarColor, disabled: isHuman, placeholder: '例如 #2563eb', onChange: e => set('avatarColor', e.target.value) })),
            h(Field, { id: 'pl-ad-prompt', label: '基础提示词' }, h('textarea', { id: 'pl-ad-prompt', className: 'pl-textarea', value: f.basePrompt, disabled: isHuman, placeholder: '这个 Agent 的职责与边界', onChange: e => set('basePrompt', e.target.value) })),
            isHuman
              ? h('div', { className: 'hint', style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 11 } }, '真人不可配置 Skills。')
              : h(React.Fragment, null,
                  h('div', { className: 'pl-dsec' }, 'Skills'),
                  h('div', { className: 'pl-chip-row' },
                    f.skills.length ? f.skills.map(s => h('span', { key: s, className: 'pl-skill-chip' }, s,
                      h('button', { 'aria-label': `移除 ${s}`, onClick: () => removeSkill(s) }, '×'))) : h('span', { className: 'pl-muted', style: { fontSize: 11 } }, '还没有 Skill'),
                  ),
                  h('div', { className: 'pl-skill-add' },
                    h('input', { className: 'pl-input grow', value: skillInput, placeholder: '添加 skill key，如 role-auditor', onChange: e => setSkillInput(e.target.value), onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } } }),
                    h('button', { className: 'pl-mini', onClick: addSkill }, '添加')))),
          h('div', { className: 'pl-card pl-agent-detail-card' },
            h('div', { className: 'pl-dsec' }, '被这些节点使用'),
            usage.length
              ? h('div', null, usage.map((u, i) => h('div', { className: 'pl-usage-row', key: i },
                  h('span', { className: 'u' }, h('strong', null, u.graph), h('span', { className: 'pl-muted' }, ' / '), u.node))))
              : h('div', { className: 'pl-muted', style: { fontSize: 11.5 } }, '还未被任何节点使用'),
            h('div', { className: 'pl-dsec' }, '运行语义'),
            h('div', { className: 'pl-muted', style: { fontSize: 11.5, lineHeight: 1.6 } },
              isHuman ? '真人节点是人工闸门：流程在此暂停，等待确认后继续。'
                : ['L1 可作为任务负责人，也可作为专家节点被指派；', 'L2 由 L1 在任务运行中按需派生，不直接挂在模板上；', '同一个 Agent 可以被多个节点引用。'].map((t, i) => h('div', { key: i }, '· ', t))),
            error ? h('div', { className: 'pl-error', style: { marginTop: 12 } }, error) : null,
            h('div', { className: 'pl-edit-actions' },
              h('span', { className: 'pl-spacer' }),
              h('button', { className: 'pl-button', onClick: onClose }, '关闭'),
              h('button', { className: 'pl-button primary', disabled: busy, onClick: save }, '保存')))),
      );
    }

    function AgentsView({ state, act, busy, agentDrawer, setAgentDrawer, treeData }) {
      const instances = state.instances || [];
      const local = (state.agents || []).filter(a => !isShared(a.id));
      const shared = (state.agents || []).filter(a => isShared(a.id));
      const [agentEditId, setAgentEditId] = useState(null);
      const agentEdit = agentEditId ? local.find(a => a.id === agentEditId) : null;
      useEffect(() => { if (agentEditId && !agentEdit) setAgentEditId(null); }, [agentEditId, agentEdit]);
      const newAgent = () => setAgentDrawer({ agent: null, isNew: true, scope: 'workspace' });
      const usageCount = id => usageOf(id, state.graphs).length;
      /* Tier card: avatar + name + tier + role + meta; whole card opens the
         in-page detail (human cards open read-only). */
      const tierCard = a => {
        const human = a.kind === 'human' || a.tier === 'human';
        return h('div', { key: a.id, className: 'pl-agent' + (human ? ' readonly' : ' click'), ...pressable(() => setAgentEditId(a.id), { 'aria-label': `查看 ${a.displayName || a.name}` }) },
          h('div', { className: 'top' },
            h(Avatar, { agent: a, size: 'big' }),
            h('div', { className: 'meta' },
              h('h3', null, a.displayName || a.name, a.tier ? h('span', { className: 'pl-badge ' + String(a.tier).toLowerCase() }, a.tier) : null),
              h('div', { className: 'role' }, a.role || (a.kind === 'human' ? '真人' : a.tier || '—')))),
          h('div', { className: 'pl-agent-meta' },
            h('span', { className: 'pill' }, human ? '真人不可配置 Skills' : `${(a.skills || []).length} 个 Skill`),
            h('span', { className: 'pill' }, `${usageCount(a.id)} 个节点使用`),
            a.model ? h('span', { className: 'pill model' }, a.model) : null));
      };
      /* Shared agents keep the Modal editor (global scope) on the card. */
      const sharedCard = a => h('div', { key: a.id, className: 'pl-agent' },
        h('div', { className: 'top' },
          h(Avatar, { agent: a, size: 'big' }),
          h('div', { className: 'meta' },
            h('h3', null, a.displayName || a.name, a.tier ? h('span', { className: 'pl-badge ' + String(a.tier).toLowerCase() }, a.tier) : null, h('span', { className: 'pl-badge shared' }, '共享库')),
            h('div', { className: 'role' }, a.role || (a.kind === 'human' ? '真人' : a.tier)))),
        h('div', { className: 'pl-agent-meta' },
          h('span', { className: 'pill' }, `${(a.skills || []).length} 个 Skill`),
          a.model ? h('span', { className: 'pill model' }, a.model) : null),
        h('div', { className: 'acts' },
          h('button', { className: 'pl-mini', disabled: busy, onClick: () => act('agent.copyGlobal', { agentId: a.sourceId || String(a.id).slice('shared:agent:'.length) }, '已复制到本工作区') }, '复制到本工作区'),
          h('button', { className: 'pl-mini', disabled: busy, onClick: () => setAgentDrawer({ agent: { ...a, agentId: a.sourceId || String(a.id).slice('shared:agent:'.length) }, isNew: false, scope: 'global' }) }, '编辑（全局）')));
      const sections = TIER_SECTIONS.map(([tier, label]) => ({ tier, label, list: local.filter(a => tierOf(a) === tier) }));
      const unsectioned = local.filter(a => !tierOf(a) && !sections.some(s => s.list.includes(a)));
      return h(React.Fragment, null,
        h(AgentTree, { treeData, agents: state.agents || [] }),
        agentEdit ? h(AgentDetail, { agent: agentEdit, state, act, busy, onClose: () => setAgentEditId(null) })
          : h(React.Fragment, null,
            h('div', { className: 'pl-toolbar' },
              h('div', { className: 'pl-muted', style: { fontSize: 11.5 } }, '点卡片进入 Agent 详情；层级只作分区展示'),
              h('div', { className: 'pl-spacer' }),
              h('button', { className: 'pl-button primary', onClick: newAgent, disabled: busy }, '新建 Agent')),
            sections.filter(s => s.list.length).map(s => h('div', { key: s.tier },
              h('div', { className: 'pl-section-label' }, s.label, h('span', { className: 'pl-muted' }, `${s.list.length}`)),
              h('div', { className: 'pl-grid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))' } }, s.list.map(tierCard)))),
            unsectioned.length ? h('div', { key: 'other' },
              h('div', { className: 'pl-section-label' }, '未分层', h('span', { className: 'pl-muted' }, `${unsectioned.length}`)),
              h('div', { className: 'pl-grid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))' } }, unsectioned.map(tierCard))) : null,
            shared.length ? h('div', { className: 'pl-instances' },
              h('div', { className: 'pl-instances-head' }, h('strong', null, '共享 Agent 库'), h('span', { className: 'pl-muted' }, '来自全局共享，可编辑（全局生效）或复制进本工作区')),
              h('div', { className: 'pl-grid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))' } }, shared.map(sharedCard)),
            ) : null),
        h('div', { className: 'pl-instances' },
          h('div', { className: 'pl-instances-head' }, h('strong', null, '本地 Agent 实例'), h('span', { className: 'pl-muted' }, '由任务创建的 L1/L2 运行记录')),
          instances.length === 0 ? h('div', { className: 'pl-empty', style: { padding: '24px 12px' } }, h('strong', null, '还没有实例'), '新建任务后会生成 L1/L2 运行记录。') : h('div', { className: 'pl-card' }, instances.map(i => h('div', { key: i.id, className: 'pl-instance-row' },
            h('span', { className: 'pl-id' }, i.kind), h('span', { className: 'pl-flex' }, h('strong', null, i.displayName || i.agentName), h('span', { className: 'pl-muted' }, i.taskDisplay || '—')), h('span', { className: 'pl-muted pl-mono' }, i.runtimeName), h('span', { className: 'pl-pstatus ' + (i.status === 'active' ? 'run' : 'term') }, h(StatusIcon, { status: i.status === 'active' ? 'running' : 'terminated', size: 14 }), i.status === 'active' ? 'active' : i.status), h('span', { className: 'pl-muted', style: { fontSize: 10 } }, i.sessionId || '未绑定会话'))))
        ));
    }

    /* ---------- global management panel ---------- */
    function GlobalPanel({ theme, ctx }) {
      const { state, error, reload, updatedAt }: any = usePiline('global');
      const design = usePiline('globalDesign');
      const [busy, setBusy] = useState(false);
      const [toast, setToast] = useState(null);
      const [selectedGraph, setSelectedGraph] = useState(null);
      const [agentDrawer, setAgentDrawer] = useState(null);
      const [dialog, setDialog] = useState(null);
      const [importing, setImporting] = useState(false);
      const inputRef = useRef(null);
      const overlayKeyRef = useRef(null);
      if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
      const tick = useStoreTick();
      const tickAtEdit = useRef(null);
      useEffect(() => { if (!toast || toast.sticky) return; const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);
      const draftOpen = !!dialog || !!agentDrawer;
      useEffect(() => { if (draftOpen) { if (tickAtEdit.current === null) tickAtEdit.current = tick; } else tickAtEdit.current = null; }, [draftOpen, tick]);
      const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;

      const act = useCallback(async (type, payload, doneMessage) => {
        setBusy(true);
        const result = await postAction('global', type, payload);
        setBusy(false);
        if (result.ok) { if (doneMessage !== false) setToast({ text: doneMessage || '已更新' }); return { ok: true }; }
        setToast({ text: result.error, kind: 'error' });
        return result;
      }, []);
      /* Copy a shared definition into the workspace bound to this page; falls
         back to the first workspace when no session is attached. */
      const copyToWorkspace = async (type, payload) => {
        setBusy(true);
        const result = await postAction('workspace', type, payload, cache.workspace.sessionId);
        setBusy(false);
        if (result.ok) { setToast({ text: '已复制到工作区，可在对话的 PiLine 标签里编辑' }); return { ok: true }; }
        setToast({ text: result.error, kind: 'error' });
        return result;
      };

      if (error && !state) return h('div', { className: 'pl-root' }, h('div', { className: 'pl-error' }, `PiLine 全局状态加载失败：${error}`, h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button primary', onClick: reload }, '重试'))));
      /* 加载态：骨架 3 行，不再空白。 */
      if (!state) return h('div', { className: 'pl-root' }, h('div', { className: 'pl-skel', 'aria-label': '正在加载' }, [0, 1, 2].map(i => h('div', { key: i, className: 'pl-skel-row' }))));
      const g = state.global || {};
      const meta = g.meta || {};
      const graphs = (design.state?.graphs) || [];
      const agents = (design.state?.agents) || [];
      const graph = graphs.find(x => x.id === selectedGraph) || graphs[0] || null;
      const agentsMap = agentById(agents);

      const exportOne = async gd => {
        try {
          const res = await call(`/api/piline/global/export?graphId=${encodeURIComponent(gd.id)}`);
          const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${String(gd.key || gd.name || 'workflow')}.piline.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } catch (e) { setToast({ text: e.message || String(e), kind: 'error' }); }
      };
      const importFile = async file => {
        if (!file) return;
        setImporting(true);
        try {
          const text = await file.text();
          const body = JSON.parse(text);
          const envelope = await call('/api/piline/global/import', { method: 'POST', body: JSON.stringify({ workflow: body }) });
          await adoptState('globalDesign', envelope);
          setToast({ text: '共享工作流已导入' });
        } catch (e) { setToast({ text: e.message || String(e), kind: 'error' }); } finally { setImporting(false); }
      };
      const createGraph = () => setDialog({
        heading: '新建共享工作流', confirmText: '创建',
        fields: [
          { key: 'name', label: '工作流名称', type: 'text', required: true, placeholder: '例如：迭代流水线' },
          { key: 'description', label: '描述（可选）', type: 'textarea' },
        ],
        onSubmit: async values => {
          const r = await act('graph.create', { name: values.name, description: values.description }, '共享工作流已创建');
          if (r.ok) setDialog(null);
          return r;
        },
      });
      const newAgent = () => setAgentDrawer({ agent: null, isNew: true, scope: 'global' });
      const openEditor = a => setAgentDrawer({ agent: { ...a, agentId: a.sourceId || String(a.id).slice('shared:agent:'.length) }, isNew: false, scope: 'global' });

      return h('div', { className: 'pl-root pl-page-global' },
        h('div', { className: 'pl-head' },
          h('div', { className: 'pl-brand' }, h('span', { className: 'pl-mark' }, 'P'), h('div', null, h('h1', null, 'PiLine'), h('p', null, 'DSH · 全局配置与共享库'))),
          cache.workspace.sessionId ? h('button', { className: 'pl-button ghost', title: cache.workspace.sessionId, onClick: () => { try { ctx?.uiWorkspace?.openSession?.(cache.workspace.sessionId); } catch {} } }, '← 返回会话') : null,
          h('div', { className: 'pl-spacer' }),
          h(LiveBadge, { updatedAt: design.updatedAt || updatedAt }),
          h(ThemeSeg, { theme }),
          /* 与工作区头部同口径：路径 pill 与常驻「刷新」移除；SSE 离线或出错态才给手动同步。 */
          (error || sseState.phase !== 'open') ? h('button', { className: 'pl-button ghost', onClick: () => { reload(); load('globalDesign'); } }, '刷新') : null),
        dataMoved ? h('div', { className: 'pl-fresh' }, h('span', null, '数据在其他来源有更新'), h('button', { className: 'pl-mini', onClick: () => { reload(); load('globalDesign'); } }, '查看最新')) : null,
        h('div', { className: 'pl-global-grid' },
          h('div', { className: 'pl-card pl-global-card' },
            h('h3', null, '实例'),
            h('div', { className: 'pl-kv' }, h('span', null, '插件版本'), h('strong', null, meta.pluginVersion || '—')),
            h('div', { className: 'pl-kv' }, h('span', null, '全局 schema'), h('strong', null, `v${meta.schemaVersion || '—'}`)),
            h('div', { className: 'pl-kv' }, h('span', null, '实例 ID'), h('code', null, meta.instanceId || '—')),
            h('div', { className: 'pl-kv' }, h('span', null, '全局库'), h('code', { title: g.dbPath }, g.dbPath || '—'))),
          h('div', { className: 'pl-card pl-global-card' },
            h('h3', null, '全局设置'),
            g.settings?.length ? g.settings.map(x => h('div', { className: 'pl-kv' }, h('span', null, x.key), h('strong', null, x.value))) : h('div', { className: 'pl-empty', style: { padding: '18px 0' } }, '还没有全局设置。')),
          h('div', { className: 'pl-card pl-global-card' },
            h('h3', null, '工作区'),
            state.workspaces?.length ? state.workspaces.map(w => h('div', { className: 'pl-ws-row', key: w.id },
              h('div', null, h('strong', null, w.title || w.path), h('div', { className: 'pl-muted pl-mono', title: w.path }, w.path)),
              h('span', { className: 'pl-muted' }, `${w.sessions} 个会话`))) : h('div', { className: 'pl-empty', style: { padding: '18px 0' } }, '还没有工作区。'))),
        h('div', { className: 'pl-section-head' },
          h('h2', null, '共享工作流'),
          h('span', { className: 'pl-muted' }, '全局定义只读；复制到工作区后才可编辑'),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button primary', onClick: createGraph, disabled: busy }, '新建共享工作流'),
          h('button', { className: 'pl-button', onClick: () => inputRef.current?.click(), disabled: importing }, importing ? '导入中…' : '导入'),
          h('input', { ref: inputRef, type: 'file', accept: 'application/json', style: { display: 'none' }, onChange: e => importFile(e.target.files?.[0]) })),
        h('div', { className: 'pl-canvas-split' },
          h('div', { style: { width: 280, flex: 'none' } },
            h('div', { className: 'pl-grid', style: { gridTemplateColumns: '1fr' } }, graphs.length === 0 ? h('div', { className: 'pl-empty' }, h('strong', null, '还没有共享工作流'), '在这里创建全局共享的工作流定义；工作区复制后才可编辑。') : graphs.map(gd => h('div', { key: gd.id, className: 'pl-gcard' + (graph?.id === gd.id ? ' on' : ''), ...pressable(() => setSelectedGraph(gd.id), { 'aria-pressed': graph?.id === gd.id }) },
              h('h3', null, gd.name), h('p', null, gd.description || '—'),
              h('div', { className: 'pl-gmeta' }, h('span', { className: 'pl-badge ' + (gd.versionStatus === 'published' ? 'L1' : '') }, gd.versionStatus === 'published' ? `已发布 v${gd.version}` : '草稿'), h('span', { className: 'pl-badge' }, `${gd.nodes?.length || 0} 节点`))),
            ))),
          h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' } },
            graph ? h(React.Fragment, null,
              h(Canvas, { nodes: graph.nodes || [], edges: graph.edges || [], agents: agentsMap, instance: false }),
              h('div', { className: 'pl-canvas-foot' },
                h(CanvasLegend, null),
                h('span', { className: 'pl-spacer' }),
                graph.versionStatus !== 'published' ? h('button', { className: 'pl-mini', disabled: busy, onClick: () => act('graph.publish', { versionId: graph.versionId }) }, '发布') : null,
                graph.versionStatus === 'published' ? h('button', { className: 'pl-mini', disabled: busy, onClick: () => act('graph.newDraft', { graphId: graph.id }, '已创建新草稿') }, '开新草稿') : null,
                h('button', { className: 'pl-mini', onClick: () => exportOne(graph) }, '导出'),
                h('button', { className: 'pl-mini', disabled: busy, onClick: () => copyToWorkspace('graph.copyGlobal', { globalId: graph.id }) }, '复制到工作区'))) : h('div', { className: 'pl-card pl-empty' }, '选择左侧共享工作流'))),
        h('div', { className: 'pl-section-head' },
          h('h2', null, '共享 Agent'),
          h('span', { className: 'pl-muted' }, '全局生效；也可复制进工作区做本地副本'),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button primary', onClick: newAgent, disabled: busy }, '新建共享 Agent')),
        agents.length ? h('div', { className: 'pl-grid' }, agents.map(a => h('div', { key: a.id, className: 'pl-agent' },
          h('div', { className: 'top' },
            h(Avatar, { agent: a, size: 'big' }),
            h('div', { className: 'meta' },
              h('h3', null, a.displayName || a.name, a.tier ? h('span', { className: 'pl-badge ' + String(a.tier).toLowerCase() }, a.tier) : null),
              h('div', { className: 'role' }, a.role || (a.kind === 'human' ? '真人' : a.tier)))),
          h('p', null, a.basePrompt || '尚未填写基础提示词。'),
          (a.skills || []).length ? h('div', { className: 'skills' }, a.skills.map(s => h('span', { key: s }, s))) : null,
          h('div', { className: 'acts' },
            a.kind === 'agent' ? h('button', { className: 'pl-mini', disabled: busy, onClick: () => act('agent.avatar', { agentId: a.id, seed: randomSeed() }, '头像已更新') }, '随机头像') : null,
            h('button', { className: 'pl-mini', disabled: busy, onClick: () => copyToWorkspace('agent.copyGlobal', { agentId: a.id }) }, '复制到工作区'),
            h('button', { className: 'pl-mini', disabled: busy, onClick: () => openEditor(a) }, '编辑（全局）'))))) : h('div', { className: 'pl-empty' }, h('strong', null, '还没有共享 Agent'), '全局共享的 Agent 库为空；可新建或由工作区上传。'),
        h('div', { className: 'pl-global-note' }, '工作区任务不在这里。进入具体对话后，在对话顶部的 PiLine 标签或右上角按钮打开当前工作区视图。'),
        /* 抽屉与模态统一走 shell.overlay 插槽（OverlaySlot 发布/回落）。 */
        h(OverlaySlot, { id: overlayKeyRef.current },
          agentDrawer ? h(AgentDrawer, { agent: agentDrawer.agent, isNew: agentDrawer.isNew, scope: agentDrawer.scope, act, busy, onClose: () => setAgentDrawer(null), agents }) : null,
          dialog ? h(Prompt, { ...dialog, busy, onClose: () => setDialog(null) }) : null),
        toast ? h(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null);
    }

    /* ---------- slot-facing components ---------- */
    const TAB_ID = 'piline.workspace';
    const TAB_KIND = 'pilineWorkspace';
    function WorkspaceSidebar(props) { return h(WorkspacePanel, { sessionId: props && props.sessionId, compact: true, theme: props && props.theme }); }
    class CrashBoundary extends React.Component { constructor(...a) { super(...a); this.state = {}; } static getDerivedStateFromError(error) { return { error }; } componentDidCatch(error, info) { (window as any).__plCrash = String(error && error.stack || error) + " :: " + String(info && info.componentStack || "").slice(0, 500); } render() { return this.state.error ? h("pre", { style: { whiteSpace: "pre-wrap", fontSize: 10, color: "var(--dsw-alias-state-error-primary)" } }, String(this.state.error)) : this.props.children; } }
    function TabTitle() { return h('span', { className: 'pl-rt-title' }, 'PiLine'); }

    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'theme', 'uiWorkspace'],
      apply(ctx) {
        const theme = useThemeModeHost(ctx);
        // Styles install once per client run; the effect cleanup removes them,
        // so an HMR reload never leaves a stale sheet behind.
        ctx.effect(() => {
          const style = document.createElement('style');
          style.setAttribute('data-piline', 'plugin');
          style.textContent = [CSS, CSS2, CSS3].join('\n');
          document.head.appendChild(style);
          return () => { style.remove(); };
        }, 'piline: client styles');
        // Host -> Client push channel: one EventSource per page, kept for the
        // whole client run and closed by the effect on unload/HMR. The state
        // object doubles as a live probe for verification tools.
        ctx.effect(() => {
          ensureStream();
          try { (window as any).__pilineSse = sseState; } catch {}
          return () => { try { stream?.close(); } catch {} stream = null; sseState.phase = 'closed'; };
        }, 'piline: sse push');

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
              Body: p => {
                const d = p?.details || p?.proposal?.details || {};
                const decision = p?.decision;
                const act = p?.act || (() => {});
                return h('div', { className: 'pl-gate-card' },
                  h('h3', null, p?.title || 'PiLine 人工闸门'),
                  h('p', null, p?.brief || '请选择通过、打回或终止；选择后写回 PiLine。'),
                  h('div', { className: 'pl-gate-actions' },
                    h('button', { className: 'primary', disabled: !!decision, onClick: () => act('approve') }, '通过'),
                    h('button', { disabled: !!decision, onClick: () => act('rework') }, '打回'),
                    h('button', { disabled: !!decision, onClick: () => act('abort') }, '终止'),
                    h('button', { disabled: !!decision, onClick: () => act('dismiss') }, 'Not now')),
                  decision ? h('div', { className: 'pl-gate-decision' }, `已记录：${decision.phase || decision.action || 'decided'}`) : null);
              },
            });
          } catch { return; }
        }, 'piline: action card body');

        ctx.effect(() => ctx.sidebarRightTabs.register({ id: TAB_ID, kind: TAB_KIND, priority: 'builtin', title: () => 'PiLine' }), 'piline: workspace tab type');
        // Left sidebar entry = global configuration (main#piline).
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'piline' }, guarded('全局配置', props => h(GlobalPanel, { theme, ctx }))));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'piline', order: 20, label: () => 'PiLine' }, props => h(Icon, props)));
        // Workspace-scoped right sidebar (compact quick view), like Context.
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, guarded('工作区侧栏', props => h(WorkspaceSidebar, { sessionId: props && props.sessionId, theme }))));
        ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, TabTitle));
        /* C：浮层插槽——抽屉/模态渲染到宿主 shell.overlay（root 级 list slot，
           位于所有列之上、滚动容器之外、点击穿透，occupant 自行 opt-in 指针事件）。
           id 用自有值 piline.overlay，不覆盖宿主条目。注入失败保持
           overlayLive=false，OverlaySlot 回落为面板内渲染。 */
        try {
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'piline.overlay' }, () => h(OverlayMount, null)));
          overlayLive = true;
        } catch { overlayLive = false; }
        // Header button that opens the right sidebar tab for this Session.
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: 'piline-open', order: -3, label: () => 'PiLine',
        }, ({ sessionId }) => h('button', { className: 'pl-head-btn', onClick: () => { ctx.sidebarRight.openTab(TAB_KIND, { params: { sessionId } }); if (!ctx.sidebarRight.isExpanded()) ctx.sidebarRight.toggleExpanded(); }, 'aria-label': '打开 PiLine 工作区侧栏', title: '打开 PiLine 工作区侧栏（当前工作区任务速览）' }, h(Icon, { size: 16 }))));
        // A: first-class conversation.view tab removed (entry count = 4).
      },
    };

    /* Theme mode reads/writes the host theme service outside React (the slot
       owner is not a component); the persisted preference is light/dark/system. */
    function useThemeModeHost(ctx) {
      let cached = null;
      return {
        get mode() { try { return ctx.theme?.getTheme?.()?.preference || cached; } catch { return cached; } },
        pick(id) { try { ctx.theme?.setTheme?.(id); cached = id; return true; } catch { return false; } },
      };
    }
    function Icon({ size }) {
      const s = size || 16;
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true }, h('path', { d: 'M6 4v16M6 4h7a4 4 0 0 1 0 8H6', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }), h('circle', { cx: 18, cy: 7, r: 2, fill: 'currentColor' }), h('circle', { cx: 18, cy: 17, r: 2, fill: 'currentColor' }), h('path', { d: 'M18 9v6', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }));
    }

}
