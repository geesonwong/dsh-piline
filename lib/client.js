window.__ModuleLoader__.load({
  id: 'dsh-piline',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
    var __hostReact = require('react');
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// host-react:react
var require_react = __commonJS({
  "host-react:react"(exports, module2) {
    module2.exports = __hostReact;
  }
});

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  default: () => index_default
});
module.exports = __toCommonJS(index_exports);
var import_react46 = __toESM(require_react(), 1);

// src/client/styles/tokens.css
var tokens_default = '/* PiLine visual tokens, theme palettes, layout roots & global motion rules */\n[data-pl-theme="light"]{\n  --pl-todo-color:color-mix(in srgb,var(--dsw-alias-state-idle-primary) 68%,#000);\n  --dsw-alias-bg-base:#e9e9e9; --dsw-alias-bg-layer-1:#faf7f1; --dsw-alias-bg-layer-2:#f3efe7; --dsw-alias-border-l1:rgba(61,55,48,.12); --dsw-alias-border-l2:rgba(61,55,48,.16);\n  --dsw-alias-brand-primary:#0e6e63; --dsw-alias-label-primary:#3d3730; --dsw-alias-label-secondary:#5a5348;\n  --dsw-alias-state-error-primary:#9c4436; --dsw-alias-state-idle-primary:#857d70; --dsw-alias-state-success-primary:#4e7a4e; --dsw-alias-state-warn-primary:#a97323;\n}\n[data-pl-theme="dark"]{\n  --pl-todo-color:var(--dsw-alias-state-idle-primary);\n  --dsw-alias-bg-base:#1e1c1b; --dsw-alias-bg-layer-1:#262322; --dsw-alias-bg-layer-2:#2a2725; --dsw-alias-border-l1:rgba(207,199,189,.1); --dsw-alias-border-l2:rgba(207,199,189,.14);\n  --dsw-alias-brand-primary:#6db3a3; --dsw-alias-label-primary:#cfc7bd; --dsw-alias-label-secondary:#b0a89c;\n  --dsw-alias-state-error-primary:#c76f5e; --dsw-alias-state-idle-primary:#948d83; --dsw-alias-state-success-primary:#84b489; --dsw-alias-state-warn-primary:#d3a765;\n}\n.pl-root,.pl-overlay-host{\n  --pl-space-1:4px; --pl-space-2:8px; --pl-space-3:12px; --pl-space-4:16px; --pl-space-5:22px; --pl-radius-1:6px; --pl-radius-2:8px; --pl-radius-3:12px;\n  --pl-font-micro:9.5px; --pl-font-xs:10.5px; --pl-font-sm:11.5px; --pl-font-md:12.5px; --pl-font-sec:13px; --pl-font-lg:14px; --pl-font-xl:17px; --pl-font-2xl:20px;\n  --pl-shadow-1:0 1px 2px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.04); --pl-shadow-2:0 6px 18px rgba(0,0,0,.10); --pl-line-height:1.5; --pl-dur-1:120ms; --pl-dur-2:200ms; --pl-indent-step:12px;\n  --pl-pri-p0-bg:#de2b3a; --pl-pri-p0-fg:#fff; --pl-pri-p1-bg:#f59f0a; --pl-pri-p1-fg:#fff;\n  --pl-pri-p2-bg:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,#ffdf6b); --pl-pri-p2-fg:#fff; --pl-pri-p3-bg:color-mix(in srgb,#3b6ea5 88%,var(--dsw-alias-label-primary)); --pl-pri-p3-fg:#fff;\n  --pl-pri-p4-bg:#fff; --pl-pri-p4-fg:#12100e; --pl-scope-own:var(--dsw-alias-brand-primary); --pl-scope-global:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-label-secondary));\n  --pl-node-agent:var(--dsw-alias-brand-primary); --pl-node-human:var(--dsw-alias-label-secondary); --pl-node-collab:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-label-secondary));\n}\n/* 深色下 P0 白字，P1 / P2 黑字（Geeson 拍板）。放在基础令牌块之后：同等特异度靠后者覆盖，写在上面那个深色块里会被基础块盖掉。 */\n[data-pl-theme="dark"]{--pl-pri-p0-bg:#ff5d5d; --pl-pri-p0-fg:#fff; --pl-pri-p1-bg:#ffa02e; --pl-pri-p1-fg:#12100e; --pl-pri-p2-fg:#12100e}\n\n.pl-root{position:relative;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;padding:var(--pl-space-5) 26px 44px;box-sizing:border-box}\n.pl-overlay-host{position:fixed;inset:0;z-index:80;pointer-events:none;font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;color:var(--dsw-alias-label-primary)}\n.pl-ov-scope{position:fixed;left:var(--pl-ov-l,0);top:var(--pl-ov-t,0);width:var(--pl-ov-w,100vw);height:var(--pl-ov-h,100vh);z-index:81;pointer-events:none}\n.pl-overlay-host > :not(.pl-ov-scope),.pl-ov-scope > *{pointer-events:auto} .pl-root *,.pl-overlay-host *,.pl-dp-panel,.pl-dp-panel *{box-sizing:border-box}\n.pl-root.narrow,.pl-wf-maincol-scroll,.pl-agent-body{overflow:auto} .pl-root.narrow .pl-page,.pl-root.narrow .pl-wf-libcol,.pl-root.narrow .pl-wf-maincol-scroll{flex:none;overflow:visible}\n.pl-root button,.pl-root input,.pl-root select,.pl-root textarea,.pl-overlay-host button,.pl-overlay-host input,.pl-overlay-host select,.pl-overlay-host textarea{font:inherit;font-size:var(--pl-font-sm);color:inherit}\n.pl-root button,.pl-root [role=button]{transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1),box-shadow var(--pl-dur-1),filter var(--pl-dur-1)}\n.pl-root button:focus-visible,.pl-root [role=button]:focus-visible,.pl-root input:focus-visible,.pl-root select:focus-visible,.pl-root textarea:focus-visible,.pl-overlay-host button:focus-visible,.pl-overlay-host [role=button]:focus-visible,.pl-overlay-host input:focus-visible,.pl-overlay-host select:focus-visible,.pl-overlay-host textarea:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}\n.pl-root button:active:not(:disabled){filter:brightness(.94)} .pl-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;flex:none}\n.pl-page{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}\n.pl-brand{display:flex;align-items:center;gap:10px} .pl-brand>svg,.pl-rt-title svg{flex:none;color:var(--dsw-alias-brand-primary)}\n.pl-brand h1{font-size:var(--pl-font-xl);margin:0;font-weight:750;letter-spacing:-.02em} .pl-brand p{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-tabs{display:flex;gap:2px;margin:0 10px} .pl-tabs button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-md);padding:6px 11px;border-radius:var(--pl-radius-2);cursor:pointer}\n.pl-tabs button:hover,.pl-ws-menu button:hover,.pl-colpop-grip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}\n.pl-tabs button.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-root.compact{padding:14px var(--pl-space-3) 28px} .pl-root.compact .pl-head{gap:6px;margin-bottom:10px} .pl-root.compact .pl-brand h1{display:none}\n.pl-root.compact .pl-brand p,.pl-theme-btn .t,.pl-lang-btn .seg,.pl-lang-btn .sep,.pl-root.narrow .pl-agent-card .copy,.pl-root.narrow .pl-ws-menu::-webkit-scrollbar{display:none}\n.pl-root.compact .pl-button.primary{padding:0 var(--pl-space-2)} @media(max-width:800px){.pl-root{padding:var(--pl-space-4) 14px 36px}}\n@keyframes plspin{to{transform:rotate(360deg)}} @keyframes plbreathe{0%,100%{opacity:.45}50%{opacity:1}}\n@keyframes plpulse{0%,100%{opacity:.35;transform:scale(.78)}50%{opacity:1;transform:scale(1.18)}} @keyframes plcheck{from{stroke-dashoffset:16}to{stroke-dashoffset:0}}\n@keyframes plslide{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}} @keyframes plshimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}\n/* §6.13 (Geeson D2=B): status icons keep motion under reduced-motion; drawer & skeleton disable it. */\n@media (prefers-reduced-motion: reduce){.pl-drawer-panel,.pl-skel-row::after{animation:none}}\n';

// src/client/styles/primitives.css
var primitives_default = `/* Shared UI primitives, semantic utilities, forms, modals, markdown, prompt editor & combobox */
.pl-spacer,.pl-input.grow,.pl-agent-leave .spacer{flex:1} .pl-flex{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}
.pl-flex > button,.pl-theme-btn svg,.pl-task-main .pl-card,.pl-subrow .pl-time,.pl-subrow.compact .who .pl-avatar,.pl-tc-meta .pl-id,.pl-instance-band .pl-id,.pl-wf-node .pl-kind-badge,.pl-wfws-bar,.pl-wf-inline button,.pl-tv.narrow .pl-task-toolbar .pl-button,.pl-agent-toolbar .pl-button,.pl-agent-card .badge,.pl-agent-card .copy,.pl-skill-kv span{flex:none}
.pl-kv:last-child,.pl-global-ws-row:last-child,.pl-ttable tbody tr:last-child td,.pl-subrow.compact:last-child,.pl-wf-node:last-child,.pl-agent-usage-row:last-child{border-bottom:0}
.pl-task-card:first-of-type,.pl-taskdirs-row:first-child{border-top:0}
.pl-combo-option.on,.pl-combo-option:hover,.pl-md th,.pl-ttable tbody tr.pl-task-row:hover td,.pl-task-card:hover,.pl-tree-row[role=button]:hover,.pl-tree-row .pl-tree-fold:hover,.pl-wf-agentsel-row:hover,.pl-dp-opt:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-tt-status .txt,.pl-tsub-agent .nm2,.pl-tree-row .n,.pl-tree-pop .v,.pl-wf-agentsel-row .who .n,.pl-wf-agentsel-row .who .r,.pl-agent-card .name .txt,.pl-agent-detail-head .title .txt,.pl-agent-usage-row .u,.pl-model-chip .txt,.pl-sk-subject .t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-dyn-ev,.pl-dyn-code,.pl-ws-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-card .meta,.pl-agent-card .role,.pl-skill-from,.pl-ws-stat .k,.pl-subrow .who .nm2{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-combo-option .s,.pl-wfc-card .wfc-who .w{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tt-exp:focus-visible,.pl-wf-card:focus-visible,.pl-wf-agentctl:focus-visible,.pl-skill-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-input:focus,.pl-textarea:focus,.pl-combo-input:focus,.pl-gnode:hover,.pl-wf-search:focus,.pl-wf-agentsel-search:focus,.pl-agent-search:focus,.pl-wf-inspector .field input:focus,.pl-wf-inspector .field select:focus,.pl-wf-inspector .field textarea:focus,.pl-agent-form .field input:focus,.pl-agent-form .field select:focus,.pl-agent-form .field textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-st.run,.pl-pstatus.run,.pl-md a,.pl-tt-status.running,.pl-tt-cur.running,.pl-subrow .stt.running,.pl-tsub-agent:hover:not(:disabled),.pl-tc-title:hover,.pl-tree-group > button:hover,.pl-taskdirs-row .pl-taskdirs-path:hover{color:var(--dsw-alias-brand-primary)}
.pl-st.done,.pl-pstatus.done,.pl-tt-status.done,.pl-gnode.marker.is-done .marker-icon,.pl-wf-valid .ok,.pl-wf-inspector .check .ok,.pl-dp-done{color:var(--dsw-alias-state-success-primary)}
.pl-st.block,.pl-pstatus.blocked,.pl-tt-status.blocked,.pl-tt-cur.blocked,.pl-subrow .stt.blocked,.pl-skills-note.warn{color:var(--dsw-alias-state-warn-primary)}
.pl-menu button.danger,.pl-menu button.danger:hover,.pl-drawer-menu .pl-mi.danger,.pl-wf-valid .bad,.pl-wf-inspector .check .bad,.pl-wfc-card .miss,.pl-model-chip button:hover,.pl-skill-chip button:hover,.pl-dp-error{color:var(--dsw-alias-state-error-primary)}
.pl-st.term,.pl-muted,.pl-kv span,.pl-time,.pl-tree-pop .k,.pl-skill-kv span,.pl-dp-meta{color:var(--dsw-alias-label-secondary)}
.pl-live.on,.pl-badge.L2,.pl-tree-pop .v{color:var(--dsw-alias-label-primary)} .pl-md th,.pl-md strong,.pl-ws-row.dir .pl-ws-name,.pl-guide-tx .l,.pl-ws-setting-meta .lbl,.pl-dp-done{font-weight:600}
.pl-kv code,.pl-agent-card .pill.model,.pl-dyn-code,.pl-wf-ver{font-family:ui-monospace,Menlo,monospace} .pl-guide-card .pl-button,.pl-guide-card .pl-badge,.pl-wf-inline button,.pl-tree-pop .k{white-space:nowrap}
.pl-rt-title{display:inline-flex;align-items:center;gap:5px;font-size:var(--pl-font-sm);font-weight:650} .pl-vdiv{width:1px;height:16px;background:var(--dsw-alias-border-l1);flex:none;margin:0 3px}
.pl-tools,.pl-wfws-bar,.pl-ws-owner-bar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0}
.pl-button{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;flex:none}
.pl-button:hover,.pl-wfc-marker.end{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)} .pl-button.ghost{background:transparent} .pl-tools .pl-button.ghost{border-color:var(--dsw-alias-border-l1)}
.pl-button.primary,.pl-mini.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.pl-button.primary:hover,.pl-mini.primary:hover{color:var(--dsw-alias-bg-base);filter:brightness(.96)} .pl-button:disabled,.pl-drawer-menu .pl-mi:disabled{opacity:.5;cursor:not-allowed}
.pl-button.danger,.pl-mini.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
/* 两步确认的「已就绪」态：与普通态明显区分，否则用户点第一下会以为没反应（v0.4.2 实机反馈）。 */
.pl-button.armed,.pl-mini.armed{background:var(--dsw-alias-state-error-primary);color:#fff;border-color:var(--dsw-alias-state-error-primary);font-weight:700}
.pl-mini{height:22px;width:auto;padding:0 8px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;flex:none}
.pl-mini:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)} .pl-iconbtn{width:28px;height:28px;padding:0;justify-content:center;border-radius:var(--pl-radius-1)}
.pl-root .pl-icon-btn,.pl-overlay-host .pl-icon-btn{width:28px;height:28px;min-width:28px;padding:0;justify-content:center;flex:none;border-radius:var(--pl-radius-1)}
.pl-root .pl-icon-btn:hover,.pl-overlay-host .pl-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)} .pl-root .pl-icon-btn svg,.pl-overlay-host .pl-icon-btn svg{display:block}
.pl-seg{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);padding:2px}
.pl-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);padding:var(--pl-space-1) 9px;border-radius:var(--pl-radius-1);cursor:pointer}
.pl-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:650} .pl-seg button:disabled,.pl-task-search:disabled{opacity:.45;cursor:not-allowed}
.pl-seg .cnt{opacity:.7;font-size:var(--pl-font-micro);margin-left:4px} .pl-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);overflow:hidden;box-shadow:var(--pl-shadow-1)}
.pl-live{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;cursor:pointer}
.pl-live:hover,.pl-drawer-close:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)} .pl-live .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
.pl-live.on .dot{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.pl-live.wait .dot{background:var(--dsw-alias-state-warn-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-warn-primary) 18%,transparent)}
.pl-theme-btn,.pl-lang-btn{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;flex:none;cursor:pointer}
.pl-theme-btn:hover,.pl-lang-btn:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)} .pl-theme-btn .t{overflow:hidden;text-overflow:ellipsis}
.pl-theme-btn.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-lang-btn svg{flex:none;display:block} .pl-lang-btn .seg{padding:0 2px;border-radius:4px;line-height:1.2;opacity:.62} .pl-lang-btn .sep{opacity:.4}
.pl-lang-btn .seg.on{opacity:1;color:var(--dsw-alias-brand-primary);font-weight:700;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.pl-menu .pl-theme-btn,.pl-menu .pl-lang-btn{align-self:stretch;margin:2px 0 6px;justify-content:flex-start} .pl-menu .pl-lang-btn,.pl-root.compact .pl-agent-toolbar{gap:6px}
.pl-menu .pl-theme-btn .t,.pl-menu .pl-lang-btn .seg,.pl-menu .pl-lang-btn .sep{display:inline}
.pl-root .pl-id,.pl-overlay-host .pl-id{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);font-weight:700;line-height:1.4;flex:none}
.pl-id-copy{border:0;cursor:pointer;font-family:ui-monospace,Menlo,monospace} .pl-id-copy:hover{filter:brightness(1.12)} .pl-id-copy:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.pl-pri{display:inline-flex;align-items:center;height:16px;padding:0 6px;border-radius:4px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700;border:1px solid transparent;flex:none}
.pl-pri.p0{background:var(--pl-pri-p0-bg);color:var(--pl-pri-p0-fg)} .pl-pri.p1{background:var(--pl-pri-p1-bg);color:var(--pl-pri-p1-fg)}
.pl-pri.p2{background:var(--pl-pri-p2-bg);color:var(--pl-pri-p2-fg)} .pl-pri.p3{background:var(--pl-pri-p3-bg);color:var(--pl-pri-p3-fg)}
.pl-pri.p4{background:var(--pl-pri-p4-bg);color:var(--pl-pri-p4-fg);border-color:var(--dsw-alias-border-l2)}
/* v0.3.0 M4：新建任务优先级平铺单选——复用 .pl-pri 令牌配色，选中态用外描边 + 加粗（不只靠色深）。 */
.pl-pri-pick{display:flex;gap:6px;flex-wrap:wrap}
.pl-pri-pick-opt{height:24px;padding:0 10px;border-radius:7px;cursor:pointer;font-size:var(--pl-font-sm)}
.pl-pri-pick-opt[aria-checked="true"]{outline:2px solid var(--pl-scope-own);outline-offset:1px;font-weight:800}
.pl-pri-pick-opt[aria-checked="false"]{font-weight:600;opacity:.82}
.pl-badge{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;font-size:var(--pl-font-micro);font-weight:600;letter-spacing:.04em;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}
.pl-badge.L1,.pl-badge.shared{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-sbadge{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:5px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);white-space:nowrap}
.pl-sbadge.running{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-sbadge.blocked{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,transparent)}
.pl-sbadge.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-st{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0} .pl-st svg{display:block;overflow:visible}
.pl-st .ring,.pl-st .track,.pl-st .arc{fill:none;stroke:currentColor;stroke-width:2} .pl-st .track{opacity:.16} .pl-st .arc{stroke-width:2.4;stroke-linecap:round} .pl-st .dot{fill:currentColor}
.pl-st.todo{color:var(--pl-todo-color,var(--dsw-alias-state-idle-primary))} .pl-st.todo .ring{stroke-dasharray:2.6 3.4;opacity:.95;animation:plspin 7s linear infinite;transform-origin:12px 12px}
.pl-st.run .arc{stroke-dasharray:18 40;animation:plspin 1.15s linear infinite;transform-origin:12px 12px} .pl-st.run .dot{animation:plpulse 1.15s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.pl-st.done .check{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:16;animation:plcheck 640ms ease-out 1 both}
.pl-st.block rect{fill:currentColor;animation:plbreathe 2.2s ease-in-out infinite} .pl-st.term rect{fill:currentColor;opacity:1} .pl-st.term .ring{opacity:.95} .pl-st.ready{color:var(--dsw-alias-brand-primary)} .pl-st.await{color:var(--dsw-alias-state-warn-primary)} .pl-st.pause{color:var(--dsw-alias-label-secondary)}
.pl-st.planned{color:var(--dsw-alias-label-secondary)} .pl-st.idle{color:var(--dsw-alias-state-warn-primary)} .pl-st.closed{color:var(--dsw-alias-state-success-primary)} .pl-st.failed{color:var(--dsw-alias-state-error-primary)}
.pl-st.closed .check{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round} .pl-st.failed .cross{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.pl-pstatus{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-chev-btn{border:0;background:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md);width:24px;height:24px;display:grid;place-items:center;padding:0;border-radius:5px;cursor:pointer;flex:none}
.pl-chev-btn:hover,.pl-tt-exp:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)} .pl-fold-ico{display:block;transition:transform var(--pl-dur-1)} .pl-fold-ico.open{transform:rotate(90deg)}
.pl-count,.pl-wf-ver{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400} .pl-time,.pl-mono,.pl-skill-file-head code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-cycle{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-chip{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1);margin-left:2px}
.pl-chip-row,.pl-model-chips{display:flex;flex-wrap:wrap;gap:5px} .pl-derived,.pl-inbox-node,.pl-tree-row .s{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tl-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);flex:none} .pl-snap-note{margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-owner-name{min-width:44px} .pl-owner-avatar{display:inline-flex;flex:none} .pl-avatar img{width:100%;height:100%;display:block} .pl-avatar-fallback{background:#fff;color:#0f172a}
.pl-avatar{width:18px;height:18px;min-width:18px;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center;font-family:-apple-system,sans-serif;font-size:var(--pl-font-micro);font-weight:700;flex:none;background:#fff;border:1px solid rgba(15,23,42,.08);color:#0f172a}
.pl-avatar.big{width:38px;height:38px;font-size:var(--pl-font-lg);border-radius:9px}
.pl-kind-badge{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 6px;border-radius:5px;border:1px solid color-mix(in srgb,var(--pl-node-color,var(--pl-node-agent)) 45%,transparent);color:var(--pl-node-color,var(--pl-node-agent));font-size:var(--pl-font-micro);line-height:1;white-space:nowrap;background:transparent}
.pl-kind-badge svg{display:block;flex:none;width:10px;height:10px} .pl-kind-badge.agent{--pl-node-color:var(--pl-node-agent)} .pl-kind-badge.human{--pl-node-color:var(--pl-node-human)} .pl-kind-badge.collab{--pl-node-color:var(--pl-node-collab)}
.pl-kind-badge.icon-only{width:16px;height:16px;padding:0;border:0;gap:0;justify-content:center;background:transparent} .pl-kind-badge.icon-only svg{width:12px;height:12px}
.pl-kind-legend{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-empty{padding:50px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md)} .pl-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-lg);margin-bottom:6px}
.pl-empty-actions,.pl-agent-empty-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap} .pl-empty-actions{margin-top:12px}
.pl-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px} .pl-field > label,.pl-agent-count{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-field .pl-input,.pl-field .pl-select{height:30px;font-size:var(--pl-font-sm);width:100%} .pl-field .pl-textarea{margin-top:0;min-height:60px}
.pl-field-head,.pl-pf-bar,.pl-skill-editor-head,.pl-skill-file-head,.pl-ws-pre-head{display:flex;align-items:center;justify-content:space-between;gap:8px} .pl-field-head label,.pl-wf-agentsel h2{margin:0}
.pl-input{height:28px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:0;outline:none}
.pl-select{appearance:none;-webkit-appearance:none;height:25px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%237c8797' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);padding:0 26px 0 var(--pl-space-2);max-width:220px}
[data-pl-theme="dark"] .pl-select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23a8b3c0' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
.pl-textarea{width:100%;min-height:44px;margin-top:6px;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);line-height:var(--pl-line-height);resize:vertical;outline:none}
.pl-edit-actions{display:flex;align-items:center;gap:6px;margin-top:var(--pl-space-3)} .pl-addwrap{position:relative;display:inline-flex}
.pl-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);border-radius:10px;padding:var(--pl-space-3) 14px;font-size:var(--pl-font-md)}
.pl-fresh{display:flex;align-items:center;gap:var(--pl-space-2);flex:none;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-radius:10px;font-size:var(--pl-font-sm);margin-bottom:10px}
.pl-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:120;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-radius:9px;padding:9px 14px;font-size:var(--pl-font-sm);box-shadow:0 8px 24px rgba(0,0,0,.15);max-width:min(520px,80vw);text-align:center}
.pl-toast.error{background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base)}
.pl-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:35;min-width:170px;max-width:min(320px,calc(100vw - 24px));max-height:280px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);padding:var(--pl-space-1);display:flex;flex-direction:column}
.pl-menu button{border:0;background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;padding:7px 10px;border-radius:7px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-menu button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.pl-ctxmenu{position:fixed;z-index:60;min-width:170px;padding:5px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.pl-ctxmenu button,.pl-drawer-menu .pl-mi{display:flex;width:100%;align-items:center;gap:6px;border:0;background:none;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);padding:7px 10px;border-radius:6px;cursor:pointer;text-align:left}
.pl-ctxmenu button:hover,.pl-drawer-menu .pl-mi:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.pl-modal{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center;z-index:40}
.pl-modal-panel{width:min(440px,calc(var(--pl-ov-w,100vw) - 40px));background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-modal-panel h2{margin:0 0 var(--pl-space-3);font-size:var(--pl-font-lg)} .pl-modal.pl-modal-scope{position:fixed;inset:auto;z-index:60}
.pl-modal.pl-modal-scope .pl-modal-panel,.pl-modal-panel.pl-modal-wide{display:flex;flex-direction:column;overflow:hidden}
.pl-modal.pl-modal-scope .pl-modal-panel{width:min(440px,calc(100% - 32px));max-height:min(78%,560px)} .pl-modal.pl-modal-scope .pl-wf-agentsel-list{max-height:none;flex:1 1 auto;min-height:0}
.pl-modal.pl-modal-scope .pl-modal-panel.pl-modal-wide{width:min(920px,calc(100% - 24px));max-height:min(88%,760px)}
/* v0.3.0 M3.5：标准弹框布局——面板 flex 列，内容区滚动、按钮区固定（P0：模板弹框按钮被 560px 裁掉）。
   用法：<Modal wide?> <div className="pl-modal-col"><h2/><div className="pl-modal-body">内容</div><div className="pl-modal-actions">按钮</div></div> */
.pl-modal-col{display:flex;flex-direction:column;min-height:0;flex:1 1 auto}
.pl-modal-body{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:var(--pl-space-2)}
.pl-modal-actions{display:flex;gap:var(--pl-space-2);justify-content:flex-end;flex:none;padding-top:var(--pl-space-3)}
.pl-modal-body .pl-wf-agentsel-list{max-height:none;overflow:visible}
.pl-modal-body .pl-wf-grid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
.pl-kv,.pl-global-ws-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-kv strong,.pl-kv code{font-size:var(--pl-font-xs);font-weight:550;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-skel{display:grid;gap:var(--pl-space-3);padding:var(--pl-space-2) 0} .pl-skel-row{height:38px;border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);position:relative;overflow:hidden}
.pl-skel-row::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent),transparent);animation:plshimmer 1.4s ease-in-out infinite}
.pl-combo{position:relative;margin-top:6px} .pl-combo-empty{padding:6px 8px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-combo-input,.pl-wf-agentsel-search{width:100%;height:30px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);outline:none}
.pl-combo-menu{position:absolute;left:0;right:0;top:calc(100% + 4px);max-height:220px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:30;padding:4px}
/* v0.4.3 修复：下方空间不足时向上弹出（由 SessionModelPicker 按裁切祖先实测可用高度决定），不再靠底部留白硬撑 */
.pl-combo-menu.up{top:auto;bottom:calc(100% + 4px);box-shadow:0 -8px 24px rgba(0,0,0,.14)}
.pl-combo-option{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;text-align:left;border:0;background:none;padding:5px 7px;border-radius:6px;cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary)}
.pl-combo-option .t{font-size:var(--pl-font-sm);line-height:1.3} .pl-combo-group:not(:first-child){margin-top:3px;border-top:1px dashed var(--dsw-alias-border-l1);padding-top:5px}
.pl-combo-group{font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary);letter-spacing:.05em;padding:6px 7px 2px;line-height:1.2;cursor:default}
.pl-md{font-size:var(--pl-font-sm);line-height:1.6;color:var(--dsw-alias-label-primary);white-space:normal;word-break:break-word;min-width:0}
.pl-md > :first-child{margin-top:0} .pl-md > :last-child{margin-bottom:0} .pl-md p,.pl-md ul,.pl-md ol,.pl-md blockquote,.pl-md pre,.pl-md table{margin:0 0 8px}
.pl-md ul,.pl-md ol{padding-left:20px} .pl-md li{margin:0 0 4px} .pl-md h1,.pl-md h2,.pl-md h3,.pl-md h4{font-weight:600;line-height:1.3}
.pl-md h1{margin:14px 0 8px;font-size:var(--pl-font-lg)} .pl-md h2{margin:12px 0 8px;font-size:var(--pl-font-md)} .pl-md h3,.pl-md h4{margin:10px 0 6px;font-size:var(--pl-font-sm)}
.pl-md blockquote{padding:4px 12px;border-left:3px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.pl-md pre{padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.5}
.pl-md code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);background:var(--dsw-alias-bg-layer-2);border-radius:4px;padding:1px 5px} .pl-md pre code{background:transparent;padding:0}
.pl-md table{border-collapse:collapse;font-size:var(--pl-font-xs);max-width:100%;display:block;overflow:auto} .pl-md th,.pl-md td{border:1px solid var(--dsw-alias-border-l1);padding:4px 8px;text-align:left}
.pl-md hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:12px 0} .pl-pf{display:flex;flex-direction:column} .pl-pf-bar{margin-top:6px}
.pl-pf-preview{overflow:auto;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.pl-pe-mask{position:fixed;z-index:92;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center}
.pl-pe-panel{width:75%;height:75%;min-width:320px;min-height:240px;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-pe-head{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l1)} .pl-pe-head h2{margin:0;font-size:var(--pl-font-md)}
.pl-pe-head-acts,.pl-ws-setting-ctl{display:flex;align-items:center;gap:8px;flex:none;min-width:0;max-width:100%} .pl-pe-body{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr}
.pl-pe-pane,.pl-tree-col-body,.pl-wf-maincol-scroll{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0} .pl-pe-pane + .pl-pe-pane,.pl-agent-detail-grid > .pl-agent-block:last-child{border-left:1px solid var(--dsw-alias-border-l1)}
.pl-pe-pane-head{padding:8px 14px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-pe-empty,.pl-pe-rawlane,.pl-pe-lines-inner,.pl-pe-input{padding:12px 14px} .pl-pe-rawlane,.pl-pe-input{flex:1 1 auto;min-height:0;overflow:auto}
.pl-pe-input{position:relative;z-index:1;margin:0;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);white-space:pre;word-break:normal;resize:none}
.pl-pe-edit{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;display:flex} .pl-pe-lines{position:absolute;inset:0;overflow:hidden;pointer-events:none} .pl-pe-lines-inner{will-change:transform}
.pl-diff-row{height:1.55em;white-space:pre;overflow:hidden;color:transparent} .pl-pe-rawlane .pl-diff-row{color:var(--dsw-alias-label-primary);width:max-content;min-width:100%;padding-right:2px}
.pl-diff-row.add{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 20%,transparent);border-radius:3px} .pl-diff-row.del{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 20%,transparent);border-radius:3px}
.pl-root .pl-pe-rawlane,.pl-overlay-host .pl-pe-rawlane,.pl-root .pl-pe-lines-inner,.pl-overlay-host .pl-pe-lines-inner,.pl-root .pl-pe-input,.pl-overlay-host .pl-pe-input{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;letter-spacing:0;word-spacing:0}
.pl-root .pl-mini,.pl-overlay-host .pl-mini,.pl-root .pl-live,.pl-overlay-host .pl-live,.pl-root .pl-theme-btn,.pl-overlay-host .pl-theme-btn,.pl-root .pl-lang-btn,.pl-overlay-host .pl-lang-btn,.pl-root .pl-wf-check-pill,.pl-overlay-host .pl-wf-check-pill,.pl-wf-agentctl .d{font-size:var(--pl-font-xs)}
.pl-root .pl-chev-btn,.pl-overlay-host .pl-chev-btn{font-size:var(--pl-font-md)} .pl-root .pl-drawer-close,.pl-overlay-host .pl-drawer-close{font-size:var(--pl-font-lg)}
/* ===== v0.4 M7 FormKit：统一表单组件（pl-fk-*），全部走既有令牌 ===== */
.pl-fk-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.pl-fk-label{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.3}
.pl-fk-hint{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4}
.pl-fk-error{font-size:var(--pl-font-micro);color:var(--dsw-alias-state-error-primary);line-height:1.4}
.pl-fk-input,.pl-fk-area,.pl-fk-select{width:100%;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);line-height:1.4;outline:none;transition:box-shadow .12s}
.pl-fk-input{height:30px;padding:0 10px}
/* Geeson 2026-12-13：多行框不能太小——描述 96px 起、提示词 200px 起，均可垂直拉伸。 */
.pl-fk-area{min-height:96px;padding:8px 10px;resize:vertical}
/* v0.4 M10 B5：Workflow Edit 描述框高度 ×2（192px），仍可垂直拉伸。 */
.pl-fk-area.pl-wf-desc{min-height:192px;resize:vertical}
.pl-fk-input:focus,.pl-fk-area:focus,.pl-fk-select:focus{box-shadow:0 0 0 2px color-mix(in srgb,var(--pl-scope-own) 35%,transparent)}
.pl-fk-input:disabled,.pl-fk-area:disabled,.pl-fk-select:disabled{opacity:.6}
.pl-fk-select{appearance:none;-webkit-appearance:none;height:30px;padding:0 28px 0 10px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%237c8797' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center}
[data-pl-theme="dark"] .pl-fk-select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23a8b3c0' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
.pl-fk-radio{display:flex;gap:6px;flex-wrap:wrap}
.pl-fk-radio-opt{height:28px;padding:0 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-fk-radio-opt.on{background:var(--pl-scope-own);border-color:var(--pl-scope-own);color:#fff;font-weight:700}
.pl-fk-radio-opt:focus-visible{outline:2px solid var(--pl-scope-own);outline-offset:1px}
.pl-fk-searchpick{display:flex;align-items:center;gap:8px;width:100%;height:30px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;text-align:left}
.pl-fk-searchpick .n,.pl-fk-searchpick .d{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-fk-searchpick .d{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}
.pl-fk-searchpick .caret{margin-left:auto;color:var(--dsw-alias-label-secondary)}
.pl-fk-searchpick .ph{color:var(--dsw-alias-label-secondary)}
.pl-fk-chips{display:flex;flex-wrap:wrap;gap:6px}
.pl-fk-chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 8px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}
.pl-fk-chip .def{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-fk-chip button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0 2px;font-size:var(--pl-font-micro)}
.pl-fk-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);padding:8px 10px}
.pl-fk-card-row{display:flex;align-items:center;gap:8px;min-width:0}
.pl-fk-card-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-fk-card-slug{margin-left:auto;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-fk-rows{display:flex;flex-direction:column}
.pl-fk-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-fk-row:last-child{border-bottom:0}
.pl-fk-row-main,.pl-fk-row-sec{min-width:0}
.pl-fk-row-main{flex:1 1 auto;display:flex;align-items:center;gap:6px;overflow:hidden}
.pl-fk-row-sec{flex:none;display:flex;align-items:center;gap:6px;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-fk-row-actions{flex:none;display:flex;gap:4px}
.pl-fk-section{display:flex;flex-direction:column;gap:10px;margin-top:20px}
.pl-fk-section-head{display:flex;align-items:center;gap:8px}
.pl-fk-section-head h4{margin:0;font-size:var(--pl-font-sm)}
.pl-fk-section .pl-fk-field + .pl-fk-field{margin-top:0}
.pl-fk-btnrow{display:flex;justify-content:flex-end;gap:8px;flex:none}
/* 兜底：任何遗漏 className 的原生 select 也套统一箭头/内边距（防回归）。 */
.pl-root select:not(.pl-fk-select){appearance:none;-webkit-appearance:none;height:25px;padding:0 26px 0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%237c8797' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);max-width:100%}
[data-pl-theme="dark"] .pl-root select:not(.pl-fk-select){background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23a8b3c0' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
/* ===== v0.4 M8 字段三槽位（尺寸规范：控件高 30 / 描述 96 / 提示词 200 / 块内 6 / 块间 20 / chip 24,6）===== */
.pl-fk-block{display:flex;flex-direction:column;gap:6px;min-width:0}
/* Geeson 2026-12-13 规则：块内 6px、块间 20px、只用间距不加分隔线。
   块间用兄弟 margin 精确定义 20px，宿主容器需 gap:0（见 .pl-wf-editor-body / .pl-fk-stack）。 */
.pl-fk-block + .pl-fk-block{margin-top:20px}
.pl-fk-btnrow + .pl-fk-block,.pl-fk-block + .pl-fk-btnrow{margin-top:20px}
/* 概览 pills 属于块级元素，前后都要保持 20px 节奏（否则会出现 0px 的塌陷）。 */
.pl-wf-inspector>.stat{margin:20px 0 0}
/* Section 之后接字段块（如「会话」→「校验」）同样保持 20px，不留 0px 塌陷。 */
.pl-fk-section + .pl-fk-block{margin-top:20px}
.pl-fk-block > .pl-fk-label{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:4px}
.pl-fk-required{color:var(--dsw-alias-state-error-primary)}
.pl-fk-block > .pl-fk-value,.pl-fk-block > .pl-fk-control{display:flex;flex-direction:column;gap:6px;min-width:0}
.pl-fk-block > .pl-fk-control{align-items:stretch}
.pl-fk-block > .pl-fk-control:has(.pl-fk-addaction){flex-direction:row;align-items:center;gap:8px}
.pl-fk-addaction{height:28px;padding:0 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer;flex:none}
.pl-fk-addaction:hover:not(:disabled){color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-secondary)}
.pl-fk-addaction:disabled{opacity:.5;cursor:default}
.pl-fk-valuetext{display:flex;flex-direction:column;gap:2px}
.pl-fk-valuetext-primary{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);line-height:1.45}
.pl-fk-valuetext-sec{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4}
.pl-fk-valueentity{min-width:0}
.pl-fk-radio-opt .pl-kind-ico,.pl-fk-radio-opt svg{vertical-align:-3px;margin-right:5px}
/* 提示词多行框加大：min-height 200px、垂直可拖。 */
.pl-fk-prompt textarea{min-height:200px;resize:vertical}
/* 紧凑动作型选择入口（值区已展示实体，控件区只留「更换」）：不要占满整行。 */
.pl-fk-searchpick.pl-fk-action{align-self:flex-start;display:inline-flex;align-items:center;gap:5px;width:auto;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);cursor:pointer}
.pl-fk-searchpick.pl-fk-action:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.pl-fk-caret{flex:0 0 auto;opacity:.7}
/* ===== v0.4 M9 走查修正 ===== */
/* 任务负责人：值左对齐自适应、按钮普通样式（无 caret/箭头），值与按钮都不拉满整行 */
.pl-owner-value{align-self:flex-start;width:auto;max-width:100%}
.pl-owner-value .pl-fk-valueentity,.pl-owner-value .pl-fk-valuetext{align-self:flex-start;width:auto}
.pl-owner-change{align-self:flex-start;height:28px}
/* 概览 pills 与上方字段衔接 12px */
.pl-wf-inspector .stat{margin-top:12px}
/* 优先级/类型分段：不换行、等宽、高 30 */
.pl-fk-radio{display:flex;flex-wrap:nowrap;gap:6px}
.pl-fk-radio-opt{flex:1 1 0;min-width:0;height:30px;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}
.pl-fk-radio-opt svg,.pl-fk-radio-opt .pl-kind-badge{flex:0 0 auto}
.pl-fk-radio-opt.on{color:#fff}
.pl-fk-radio-opt.on svg{color:#fff}
/* Skill chip：环节独有带主题色边框 */
.pl-fk-chip.owned{border-color:var(--pl-scope-own)}
/* ===== v0.4 M10 会话只读表格 + 管理会话弹框 + 改名输入框修正 ===== */
.pl-fk-section-head .pl-manage-sessions-btn{margin-left:auto}
.pl-session-table{width:100%;border-collapse:collapse;table-layout:fixed;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}
.pl-session-table th{padding:6px 8px;text-align:left;font-size:var(--pl-font-micro);font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-session-table th:last-child{width:40%}
.pl-session-table td{padding:7px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle}
.pl-session-table tbody tr:last-child td{border-bottom:0}
.pl-session-td-main{min-width:0}
.pl-session-tr-name{display:flex;align-items:center;gap:5px;min-width:0;font-size:var(--pl-font-sm);font-weight:600;color:var(--dsw-alias-label-primary)}
.pl-session-tr-name .txt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-session-td-model{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
.pl-session-agent{display:flex;align-items:center;gap:5px;min-width:0;margin-top:2px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-session-agent .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}
.pl-session-agent .slug{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}
/* B3 会话改名输入框：左对齐、透明底、仅 hover/focus 显边框、与只读态同高同字号零行高跳变 */
.pl-session-name,.pl-session-name-input{display:block;width:100%;min-width:140px;height:24px;line-height:22px;padding:0 6px;margin:0;box-sizing:border-box;border:1px solid transparent;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);font-weight:500;text-align:left;outline:none}
.pl-session-name{cursor:text;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-session-name:hover{border-color:var(--dsw-alias-border-l1)}
.pl-session-name-input:hover{border-color:var(--dsw-alias-border-l2)}
.pl-session-name-input:focus{border-color:var(--dsw-alias-brand-primary);background:transparent}
/* B2 管理会话弹框：4 列 grid（下拉菜单由 SessionModelPicker 自动翻转方向，不再留底部空白） */
.pl-session-modal-body{min-height:260px}
.pl-session-modal-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}
.pl-session-modal-head,.pl-session-modal-row{display:grid;grid-template-columns:minmax(140px,1.1fr) minmax(150px,1.2fr) minmax(180px,1.4fr) auto;column-gap:10px;align-items:center;padding:8px 10px}
.pl-session-modal-head{font-size:var(--pl-font-micro);font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2) var(--pl-radius-2) 0 0}
.pl-session-modal-row{border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-session-modal-row:last-child{border-bottom:0}
.pl-session-modal-name,.pl-session-modal-agent,.pl-session-modal-model{min-width:0}
.pl-session-modal-agent .pl-session-agent{margin-top:0}
.pl-session-modal-actions{display:flex;align-items:center;gap:8px;justify-content:flex-end;white-space:nowrap}
.pl-session-used{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-session-model-picker{position:relative;min-width:0}
.pl-session-model-wrap{position:relative;display:flex;align-items:center}
.pl-session-model-input{height:28px;padding-right:24px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-session-model-input.invalid{border-color:var(--dsw-alias-state-error-primary)}
.pl-session-model-clear{position:absolute;right:5px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-sm);line-height:1;padding:2px 4px}
.pl-session-model-clear:hover{color:var(--dsw-alias-label-primary)}
/* v0.4 M9：Skill 配置弹框搜索——命中片段高亮（主题色底），无结果空态由列表自身渲染。
   v0.4.4 返工：删除残留的 .pl-skill-search{margin-bottom:10px}——它把搜索框往下顶 10px 叠进按钮行（真机缺陷）。 */
.pl-fk-hl{background:color-mix(in srgb,var(--pl-scope-own) 30%,transparent);color:var(--dsw-alias-label-primary);border-radius:3px;padding:0 2px;font-weight:700}
/* v0.4.0 M1：Node 显示状态按词表着色（ready / awaiting / unexecuted / paused）。 */
.pl-tt-status.ready,.pl-pstatus.ready,.pl-tt-cur.ready,.pl-subrow .stt.ready,.pl-sbadge.ready{color:var(--dsw-alias-brand-primary)}
.pl-tt-status.awaiting,.pl-pstatus.awaiting,.pl-tt-cur.awaiting,.pl-subrow .stt.awaiting,.pl-sbadge.awaiting{color:var(--dsw-alias-state-warn-primary)}
.pl-tt-status.unexecuted,.pl-pstatus.unexecuted,.pl-tt-cur.unexecuted,.pl-subrow .stt.unexecuted,.pl-sbadge.unexecuted,.pl-tt-status.paused,.pl-pstatus.paused,.pl-tt-cur.paused,.pl-subrow .stt.paused,.pl-sbadge.paused{color:var(--dsw-alias-label-secondary)}
.pl-status-extra{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400}
`;

// src/client/styles/tasks.css
var tasks_default = '/* Tasks view: toolbar (status multi-select + ZEN), inbox, table/subrows, narrow cards, agent tree rail, detail drawer & workspace files */\n.pl-task-layout{display:flex;gap:var(--pl-space-4);align-items:stretch;min-height:0} .pl-task-main{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0;overflow:auto}\n.pl-task-main .pl-tv{display:flex;flex-direction:column;flex:1;min-height:0} .pl-task-main .pl-tv > *{flex:0 0 auto}\n.pl-task-toolbar{position:sticky;top:0;z-index:7;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:8px;padding:4px 0 8px;background:var(--dsw-alias-bg-base)}\n.pl-task-search{flex:1 1 auto;min-width:0;width:100%} .pl-task-searchrow{display:flex;margin-bottom:8px}\n.pl-root .pl-zen{height:28px;padding:0 11px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap}\n.pl-zen .lbl{font-weight:650}\n/* ZEN 三态：未激活普通；待办 = 浅色（品牌色淡底）；待推进 = 深色（品牌色实底反白）。 */\n.pl-zen.on.todo{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}\n.pl-zen.on.focus{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}\n.pl-zen .mode{font-weight:650;letter-spacing:0}\n/* 状态多选：按钮 + 锚定在按钮下方的勾选面板（真实内容，无遮罩）。 */\n.pl-status-filter{position:relative;display:inline-flex;flex:none}\n.pl-status-btn .pl-ws-chev-ico{margin-left:2px}\n.pl-status-pop{position:absolute;left:0;top:calc(100% + 6px);z-index:36;display:flex;flex-direction:column;gap:2px;min-width:148px;padding:var(--pl-space-2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);box-shadow:var(--pl-shadow-2)}\n.pl-status-opt{display:flex;align-items:center;gap:8px;padding:4px 6px;border-radius:var(--pl-radius-1);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);cursor:pointer;white-space:nowrap}\n.pl-status-opt:hover{background:var(--dsw-alias-bg-layer-2)}\n.pl-status-opt input{flex:none;margin:0;accent-color:var(--dsw-alias-brand-primary)}\n.pl-status-opt:has(input:disabled){cursor:not-allowed;color:var(--dsw-alias-label-secondary)}\n.pl-status-opt .txt{flex:1 1 auto}\n.pl-status-all{font-weight:650} .pl-status-sep{height:1px;margin:2px 0 4px;background:var(--dsw-alias-border-l1)}\n.pl-status-pop.locked .pl-status-opt{cursor:not-allowed;color:var(--dsw-alias-label-secondary)}\n.pl-status-lock{padding:4px 6px 0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:var(--pl-line-height)}\n.pl-inbox,.pl-task-group{margin-bottom:10px;max-width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}\n.pl-inbox-head,.pl-tree-col-head{display:flex;align-items:center;gap:var(--pl-space-2);padding:7px var(--pl-space-3);font-size:var(--pl-font-sm)} .pl-inbox-head{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:650}\n.pl-inbox-badge,.pl-tab-badge{display:inline-grid;place-items:center;flex:none;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}\n.pl-inbox-badge{min-width:18px;height:18px;padding:0 5px;border-radius:9px} .pl-tab-badge{min-width:16px;height:16px;margin-left:6px;padding:0 4px;border-radius:8px}\n.pl-inbox-meta{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-skill-addfile .pl-input{flex:1 1 auto} .pl-inbox-q{display:block;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:var(--pl-font-md);color:var(--dsw-alias-label-primary)}\n.pl-root.compact .pl-agent-detail .pl-agent-usage-row .u{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word}\n.pl-inbox-expired{display:inline-flex;align-items:center;flex:none;height:16px;padding:0 5px;border-radius:4px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro);font-weight:650}\n.pl-ttable{width:100%;min-width:0;border-collapse:separate;border-spacing:0;table-layout:fixed}\n.pl-ttable th{height:32px;text-align:left;padding:0 var(--pl-space-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}\n.pl-ttable td{height:44px;padding:0 var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:var(--pl-font-sm)}\n.pl-ttable col.pl-ttc-exp{width:48px} .pl-ttable col.pl-ttc-id{width:47px} .pl-ttable col.pl-ttc-priority{width:46px} .pl-ttable col.pl-ttc-module{width:70px}\n.pl-ttable col.pl-ttc-stage,.pl-ttable col.pl-ttc-owner{width:88px} .pl-ttable col.pl-ttc-progress{width:68px} .pl-ttable col.pl-ttc-updated{width:88px} .pl-ttable col.pl-ttc-status{width:100px}\n.pl-ttable th.pl-ttc-id,.pl-ttable td.pl-ttc-id{text-align:right;padding-right:6px} .pl-ttable th.pl-ttc-exp,.pl-ttable td.pl-ttc-exp{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step));padding-right:0}\n.pl-wf td{height:34px;padding-left:5px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:650;font-size:var(--pl-font-md)}\n.pl-wf:hover td,.pl-group-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}\n.pl-wf-name{font-size:var(--pl-font-md);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0} .pl-wf .pl-agg,.pl-group-head .pl-agg{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400;flex:none;white-space:nowrap}\n.pl-tt-title,.pl-tc-title{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;background:none;padding:0;font-family:inherit;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}\n.pl-tt-exp{flex:none;width:24px;height:24px;padding:0;display:grid;place-items:center;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;line-height:1;font-size:var(--pl-font-md)}\n.pl-tt-exp:disabled{opacity:.35;cursor:default;background:transparent;color:var(--dsw-alias-label-secondary)} .pl-tt-cur{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis}\n.pl-tt-status{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-ttable tr.pl-tsub-row > td.pl-ttc-id{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step))} .pl-ttable tr.pl-tsub-row.dim > td,.pl-subrow.dim{opacity:.62}\n.pl-ttable tr.pl-tsub-row > td{height:34px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-ttable tr.pl-tsub-row.on > td,.pl-ws-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2))}\n.pl-tsub-no{display:inline-block;min-width:16px;font-family:ui-monospace,Menlo,monospace;font-weight:700;text-align:center}\n.pl-tsub-name{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:600}\n.pl-tsub-agent{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;padding:0;border:0;border-radius:4px;background:transparent;color:inherit;font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}\n.pl-tsub-agent:disabled{cursor:default;color:var(--dsw-alias-label-secondary);opacity:.8} .pl-tsub-agent:hover:not(:disabled) .nm2{text-decoration:underline;text-underline-offset:2px}\n.pl-tc-subs{grid-column:1 / -1;grid-row:3;border-top:1px dashed var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);margin:0 -12px -10px;padding:4px 12px 6px 26px;display:flex;flex-direction:column}\n.pl-subrow.compact{display:grid;grid-template-columns:16px minmax(0,1fr) 16px minmax(0,96px) 14px minmax(56px,auto);column-gap:6px;align-items:center;height:28px;min-width:0;padding:0;border-bottom:1px dashed var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-subrow .no{text-align:center;font-family:ui-monospace,Menlo,monospace;font-weight:700;color:var(--dsw-alias-label-secondary)}\n.pl-subrow .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:600}\n.pl-subrow .who{display:inline-flex;align-items:center;gap:4px;max-width:120px;min-width:0;flex-wrap:nowrap} .pl-subrow .stt{display:inline-flex;align-items:center;gap:4px;font-size:var(--pl-font-xs);justify-self:center}\n.pl-subrow.compact .kind{display:inline-flex;justify-content:center;min-width:0} .pl-subrow.compact .pl-time{justify-self:end;text-align:right;white-space:nowrap}\n.pl-colpop{position:absolute;top:calc(100% + 6px);z-index:36;width:252px;max-height:min(420px,60vh);overflow:auto;padding:var(--pl-space-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:2px}\n.pl-colpop-head{display:flex;align-items:center;gap:6px;padding:2px 4px 6px;margin-bottom:4px;border-bottom:1px dashed var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-colpop-row{display:flex;align-items:center;gap:8px;padding:3px 4px;border-radius:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}\n.pl-colpop-row.over{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)} .pl-colpop-row.dragging,.pl-ws-colitem.dragging,.pl-a-sep{opacity:.5}\n.pl-colpop-row input,.pl-ws-colitem input{flex:none;accent-color:var(--dsw-alias-brand-primary)} .pl-colpop-row label,.pl-ws-colitem label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}\n.pl-colpop-row input:disabled + label,.pl-ws-colitem input:disabled + label,.pl-taskdirs-row .pl-taskdirs-path.pl-taskdirs-missing{cursor:default;color:var(--dsw-alias-label-secondary)}\n.pl-colpop-grip{flex:none;width:22px;height:22px;display:grid;place-items:center;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);cursor:grab}\n.pl-colpop-err{padding:4px;color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-xs)} .pl-task-progress,.pl-note-item,.pl-wf-inspector .field,.pl-agent-form .field{display:flex;flex-direction:column;gap:3px;min-width:0}\n.pl-task-progress-bar{display:flex;width:100%;height:6px;border-radius:3px;overflow:hidden;background:var(--dsw-alias-border-l1)} .pl-task-progress-bar i{display:block;height:100%;flex:none}\n.pl-task-progress-bar i.done{background:var(--dsw-alias-state-success-primary)} .pl-task-progress-bar i.running,.pl-dp-flow .st.done i,.pl-dp-flow .st.cur i,.pl-dp-flow .ln.done{background:var(--dsw-alias-brand-primary)}\n.pl-task-progress-bar i.blocked{background:var(--dsw-alias-state-warn-primary)} .pl-task-progress-bar i.todo{background:var(--dsw-alias-border-l2)}\n.pl-task-progress-txt{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-group-head{display:flex;align-items:center;gap:7px;width:100%;padding:8px 12px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-md);font-weight:650;text-align:left;cursor:pointer}\n.pl-task-card{display:grid;grid-template-columns:24px minmax(0,1fr) auto minmax(56px,auto);column-gap:6px;row-gap:3px;align-items:center;padding:5px 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}\n.pl-tc-exp{grid-column:1;grid-row:1} .pl-tc-title{grid-column:2;grid-row:1} .pl-tc-top{display:contents} .pl-tc-top>*{grid-column:3;grid-row:1}\n.pl-tc-top .pl-time{grid-column:4;justify-self:end;text-align:right;white-space:nowrap} .pl-tc-meta .sep{opacity:.5;flex:none}\n.pl-tc-meta{grid-column:2 / span 2;grid-row:2;display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;padding-left:2px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-tc-meta .cur{flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n.pl-tc-prog{grid-column:4;grid-row:2;justify-self:end;white-space:nowrap;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-tv.narrow .pl-task-toolbar{flex-wrap:nowrap;gap:5px} .pl-tv.narrow .pl-task-toolbar .pl-button\n.pl-tv.narrow .pl-group-head{padding-left:5px;padding-right:8px} .pl-tv.narrow .pl-tc-subs{margin:0 -8px -7px;padding:4px 8px 6px 22px}\n.pl-tv.narrow .pl-task-card,.pl-tv.narrow .pl-empty{padding-left:8px;padding-right:8px}\n.pl-newtask-note{padding:10px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}\n.pl-newtask-actions,.pl-dp-bar{display:flex;align-items:center;gap:8px;justify-content:flex-end;margin-top:12px}\n/* v0.4.3：新建任务两步向导（步骤条 + 宽弹窗会话模型表 + 底部留白防下拉裁切） */\n.pl-modal-panel.pl-modal-wide:has(.pl-newtask-wizard){width:min(720px,calc(var(--pl-ov-w,100vw) - 32px));max-height:min(86vh,700px)}\n.pl-wizard-steps{display:flex;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-wizard-step{display:inline-flex;align-items:center;gap:6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-weight:500}\n.pl-wizard-step .num{width:18px;height:18px;border-radius:50%;display:inline-grid;place-items:center;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700;flex:none}\n.pl-wizard-step.active{color:var(--dsw-alias-label-primary);font-weight:650}\n.pl-wizard-step.active .num{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}\n.pl-wizard-step.done{color:var(--dsw-alias-brand-primary)}\n.pl-wizard-step.done .num{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}\n.pl-wizard-sep{flex:0 0 24px;height:1px;background:var(--dsw-alias-border-l1)}\n.pl-newtask-models-body{min-height:260px}\n.pl-newtask-wf-bar{display:flex;flex-direction:column;gap:3px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2)}\n.pl-newtask-wf-bar .wf{font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-primary)}\n.pl-newtask-wf-bar .hint{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45}\n.pl-newtask-models-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}\n.pl-newtask-models-head,.pl-newtask-models-row{display:grid;grid-template-columns:minmax(110px,1fr) minmax(140px,1.2fr) minmax(180px,1.45fr);column-gap:10px;align-items:center;padding:8px 10px}\n.pl-newtask-models-head{font-size:var(--pl-font-micro);font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2) var(--pl-radius-2) 0 0}\n.pl-newtask-models-row{border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-newtask-models-row:last-child{border-bottom:0}\n.pl-newtask-models-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-sm);font-weight:500;color:var(--dsw-alias-label-primary)}\n.pl-newtask-models-agent,.pl-newtask-models-picker{min-width:0}\n.pl-newtask-models-agent .pl-session-agent{margin-top:0}\n.pl-tree{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);padding:10px var(--pl-space-3);margin-bottom:14px;font-size:var(--pl-font-sm)}\n.pl-tree h4{margin:0 0 var(--pl-space-2);font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);font-weight:600;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4}\n.pl-tree-col{width:320px;flex:none;min-height:0;display:flex;position:relative} .pl-tree-col .pl-tree{flex:1;min-height:0;overflow:auto;margin:0;padding-bottom:var(--pl-space-5)}\n.pl-tree-col .pl-tree h4{padding-right:72px} .pl-tree-col-head{border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-tree-collapse{width:24px;min-width:24px;height:22px;padding:0;justify-content:center;font-size:var(--pl-font-md);line-height:1}\n.pl-tree-grip{position:absolute;top:0;bottom:0;left:-9px;width:5px;z-index:3;cursor:col-resize;touch-action:none;background:transparent}\n.pl-tree-grip::after{content:"";position:absolute;left:2px;top:0;bottom:0;width:1px;background:var(--dsw-alias-border-l1);transition:background var(--pl-dur-1)}\n.pl-tree-grip:hover::after,.pl-tree-grip.on::after{left:1px;width:3px;border-radius:2px;background:var(--dsw-alias-brand-primary)}\n.pl-tree-rail{width:32px;flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;cursor:pointer}\n.pl-tree-rail:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}\n.pl-tree-rail .ic{font-size:var(--pl-font-md);line-height:1} .pl-tree-rail .lbl{writing-mode:vertical-rl;text-orientation:mixed;letter-spacing:.16em;font-size:var(--pl-font-xs)}\n.pl-tree-filters{display:flex;align-items:center;gap:6px;margin-bottom:var(--pl-space-2);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);flex-wrap:nowrap;min-width:0}\n.pl-tree-dd{position:relative;display:inline-flex;flex:none;min-width:0}\n.pl-tree-dd .pl-button.pl-tree-dd-btn{width:22px;height:22px;min-width:22px;padding:0}\n.pl-tree-dd-btn.on{color:var(--dsw-alias-brand-primary)}\n.pl-tree-dd-pop{position:absolute;left:0;top:calc(100% + 4px);z-index:36;display:flex;flex-direction:column;gap:1px;min-width:112px;max-width:200px;padding:3px;border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);box-shadow:var(--pl-shadow-2)}\n.pl-tree-dd-opt{display:flex;align-items:center;gap:8px;width:100%;min-width:0;padding:3px 6px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-xs);text-align:left;cursor:pointer}\n.pl-tree-dd-opt:hover{background:var(--dsw-alias-bg-layer-2)} .pl-tree-dd-opt.on{color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-tree-dd-opt .txt{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pl-tree-dd-opt .chk{flex:none;width:10px;font-weight:700} .pl-tree-dd-opt.on .chk::after{content:"✓"}\n/* 勾选项与三个单选项之间隔一条线；勾后打 ✓。 */\n.pl-tree-dd-check{margin-top:2px;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0;padding-top:5px;color:var(--dsw-alias-label-secondary)} .pl-tree-dd-check.on{color:var(--dsw-alias-brand-primary);font-weight:400}\n.pl-tree-group{margin-top:var(--pl-space-2)}\n.pl-tree-group > button{max-width:100%;min-width:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;padding:2px 0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}\n.pl-tree-item{position:relative;min-width:0;display:block}\n.pl-tree-row{position:relative;display:flex;align-items:center;gap:var(--pl-space-2);height:24px;line-height:24px;padding:0;min-width:0;box-sizing:border-box;white-space:nowrap;overflow:visible} .pl-tree-row[role=button]{cursor:pointer;border-radius:7px;padding:0 6px}\n.pl-tree-row .pl-tree-pi{flex:none;width:16px;height:16px;border-radius:5px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);display:grid;place-items:center;font-size:var(--pl-font-xs);font-weight:800}\n.pl-tree-row .pl-tree-sym{flex:none;width:16px;height:16px;display:grid;place-items:center;overflow:hidden}\n.pl-tree-row .pl-tree-fold{flex:none;margin-left:0;display:grid;place-items:center;width:16px;height:16px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px}\n.pl-tree-row .pl-tree-fold.leaf{opacity:.35;cursor:default;pointer-events:none}\n.pl-tree-row .pl-tree-dot{color:var(--pl-node-agent)}\n.pl-tree-row .n{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:inherit}\n.pl-tree-row .pl-tree-sessn{flex:0 1 auto;min-width:0;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:inherit}\n.pl-tree-row .s{flex:none;margin-left:auto;display:inline-flex;align-items:center;line-height:0}\n/* v30 会话归档：按钮绝对定位叠加在状态图标上方，不占流内宽度；仅行悬停或键盘焦点时显示；已归档行整体弱化。 */\n.pl-tree-row .pl-tree-arch{position:absolute;right:0;top:0;bottom:0;width:24px;display:grid;place-items:center;padding:0;border:0;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:0;visibility:hidden;pointer-events:none;z-index:1}\n.pl-tree-row:hover .pl-tree-arch,.pl-tree-row:focus-within .pl-tree-arch,.pl-tree-row .pl-tree-arch:focus-visible{opacity:1;visibility:visible;pointer-events:auto}\n.pl-tree-row .pl-tree-arch:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}\n.pl-tree-row .pl-tree-arch:disabled{opacity:.5;cursor:default}\n.pl-tree-row.is-archived{opacity:.62}\n.pl-tree-row.is-archived:hover,.pl-tree-row.is-archived:focus-within{opacity:.9}\n.pl-tree-error{margin:-2px 0 var(--pl-space-2);font-size:var(--pl-font-xs)}\n.pl-tree-pop{position:absolute;left:20px;top:calc(100% + 2px);z-index:6;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-2);font-size:var(--pl-font-xs);line-height:var(--pl-line-height);pointer-events:none;max-width:calc(100% - 24px);white-space:normal}\n.pl-tree-pop .pl-tree-pop-archived{grid-column:1 / -1;font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-tree-empty{padding:var(--pl-space-4) var(--pl-space-2);text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)} .pl-tree-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-md);margin-bottom:var(--pl-space-1)}\n.pl-drawer{position:fixed;inset:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:flex;justify-content:flex-end;z-index:60}\n.pl-drawer-panel{height:100%;flex:none;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);box-shadow:-12px 0 40px rgba(0,0,0,.12);position:relative;pointer-events:auto;animation:plslide var(--pl-dur-2) ease-out}\n.pl-drawer-close{position:absolute;top:10px;right:12px;width:28px;height:28px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:var(--pl-font-lg)}\n.pl-drawer-fresh{padding:6px var(--pl-space-4);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));font-size:var(--pl-font-xs)}\n.pl-drawer-grip{position:absolute;left:0;top:0;bottom:0;width:7px;cursor:col-resize;z-index:8} .pl-drawer-grip:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}\n.pl-drawer-a{position:sticky;top:0;z-index:7;flex:none;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-l1);padding:12px 18px 10px}\n.pl-a-kicker{display:flex;align-items:center;gap:6px;flex-wrap:wrap;align-content:flex-start;padding-right:30px;margin-bottom:8px;min-height:62px}\n.pl-a-kicker .gk{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-a-kicker .pl-button{padding:4px 9px}\n.pl-a-title{margin:0 0 6px;font-size:var(--pl-font-lg);font-weight:700;line-height:1.32;min-height:calc(2.64em);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n.pl-a-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}\n.pl-a-owner{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)} .pl-a-node{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px}\n.pl-a-link{cursor:pointer;display:inline-flex;align-items:center;min-width:0} .pl-a-link:hover{filter:brightness(.97)} .pl-drawer-more{position:relative;margin-left:2px;display:inline-flex} .pl-drawer-menu{position:absolute;right:0;top:30px;z-index:30;min-width:150px}\n.pl-drawer-tabs{position:sticky;top:0;z-index:6;flex:none;display:flex;gap:4px;padding:6px 14px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);font-weight:600;padding:6px 12px;border-radius:7px;cursor:pointer}\n.pl-tab:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)} .pl-tab.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.08)}\n.pl-drawer-panes{flex:1 1 auto;min-height:0;position:relative} .pl-pane{position:absolute;inset:0;overflow:auto;padding:14px 18px 18px}\n.pl-pane-fill{padding:10px 14px 12px;display:flex;flex-direction:column;overflow:hidden} .pl-pane[hidden]{display:none}\n.pl-drawer-flow{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;margin:0;padding:10px 12px 8px}\n.pl-drawer-flow .pl-canvas-wrap{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;align-items:flex-start;justify-content:center}\n.pl-fit{flex:1 1 auto;min-height:0;width:100%;overflow:hidden;position:relative} .pl-fit-inner{position:absolute;left:50%;top:50%;transform-origin:center center}\n.pl-fit.pl-fit-scroll{overflow-y:auto;overflow-x:hidden} .pl-fit-natural{position:static;width:max-content;margin:0 auto;transform-origin:top center}\n.pl-desc{white-space:pre-wrap;word-break:break-word;margin:0 0 12px;font-size:var(--pl-font-sm);line-height:1.65;color:var(--dsw-alias-label-primary)}\n.pl-desc.clamp{display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden} .pl-desc-toggle{margin:-6px 0 10px;background:none;border:0;padding:0;color:var(--dsw-alias-brand-primary);cursor:pointer;font-size:var(--pl-font-xs)}\n.pl-attrs{display:flex;flex-wrap:wrap;gap:14px 18px;margin:0 0 4px} .pl-attr{display:flex;flex-direction:column;gap:3px;flex:1 1 80px;min-width:80px;max-width:100%}\n.pl-attr .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);letter-spacing:.02em} .pl-attr .v{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:5px;min-width:0}\n.pl-note,.pl-dp-body{display:flex;flex-direction:column;gap:10px;min-width:0} .pl-note-head,.pl-wf-card .row,.pl-skill-addfile{display:flex;align-items:center;gap:6px;min-width:0}\n.pl-note-key{flex:1 1 auto;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;min-width:0;overflow:hidden;text-overflow:ellipsis}\n.pl-note-acts{display:inline-flex;gap:4px;margin-left:auto;flex:none;opacity:0;pointer-events:none;transition:opacity .12s} .pl-note-item:hover .pl-note-acts,.pl-note-item:focus-within .pl-note-acts{opacity:1;pointer-events:auto}\n.pl-note-val{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word;line-height:1.5}\n.pl-note-act{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:2px 6px;border-radius:6px;flex:none}\n.pl-note-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}\n.pl-note-edit{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2)}\n.pl-note-edit input,.pl-note-edit textarea{width:100%;font-family:inherit;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:6px 9px;resize:vertical}\n.pl-gsec{font-size:var(--pl-font-sec);font-weight:700;color:var(--dsw-alias-label-primary);margin:16px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--dsw-alias-border-l1);letter-spacing:.02em}\n.pl-gsec.dyn{margin-top:28px} .pl-dyn{display:flex;flex-direction:column;gap:2px}\n.pl-dyn-row{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)} .pl-dyn-row .pl-time{flex:0 0 auto;min-width:56px;text-align:right;white-space:nowrap}\n.pl-ws,.pl-skill-editor,.pl-agent-section{display:flex;flex-direction:column;gap:8px;min-height:0} .pl-ws{height:100%;min-height:0} .pl-ws-pathrow,.pl-wf-preview-head,.pl-wf-actions{display:flex;align-items:center;gap:8px;min-width:0}\n.pl-ws-path{flex:1 1 auto;min-width:0;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);white-space:normal;word-break:break-all;line-height:1.45;max-height:2.9em;overflow:hidden;margin:0}\n.pl-ws-tree{flex:1 1 auto;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow:auto;font-size:var(--pl-font-sm)}\n.pl-ws-head{display:flex;align-items:center;gap:6px;height:24px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-ws-head button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;text-align:left}\n.pl-ws-head > button:first-child{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left} .pl-ws-head button.on,.pl-dp-flow .st.cur{color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-ws-head .pl-ws-hsize,.pl-ws-head .pl-ws-htime,.pl-ws-size,.pl-ws-time{flex:none;text-align:right;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-left:10px}\n.pl-ws-hsize,.pl-ws-size{width:58px} .pl-ws-htime,.pl-ws-time{width:66px} .pl-ws-row.dir{cursor:pointer}\n.pl-ws-row{display:flex;align-items:center;gap:6px;height:26px;padding-right:10px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-ws-row.sel{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))} .pl-ws-ico{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;line-height:0}\n.pl-ws-ico svg{width:16px;height:16px;display:block} .pl-ws-ico.folder{color:var(--dsw-alias-label-secondary);opacity:.85}\n.pl-ws-chev{flex:none;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}\n.pl-ws-chev svg,.pl-ws-chev-ico{width:14px;height:14px;display:block;transition:transform var(--pl-dur-1) ease} .pl-ws-chev-ico.open{transform:rotate(90deg)}\n.pl-ws-state{padding:10px 12px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)} .pl-ws-banner{margin:6px 8px;padding:5px 8px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n/* v0.4.0 待决策篮子：可折叠；卡片小固定宽度横向流式排列（float 效果），轻询问品牌色、重决策警示色发光边缘 */\n.pl-inbox-head{width:100%;border:0;border-radius:0;padding:6px var(--pl-space-3);cursor:pointer;font:inherit;text-align:left}\n.pl-inbox-sum{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-weight:400;font-size:var(--pl-font-xs)}\n.pl-inbox-hint{flex:none;color:var(--dsw-alias-label-secondary);font-weight:400;font-size:var(--pl-font-micro)}\n.pl-inbox-cards{display:flex;flex-wrap:wrap;gap:8px;padding:8px var(--pl-space-3)}\n.pl-inbox-cards[hidden]{display:none}\n/* ── 待决策卡（轻询问 / 重决策 / 受阻）────────────────────────────────────────\n   三类卡片共用同一套结构与样式，只有强调色与文案不同：每张卡按 kind 设一个 --pl-inbox-accent，\n   下面每条规则都读它。改观感只改这里，不用再逐类加规则。 */\n.pl-inbox-card{--pl-inbox-accent:var(--dsw-alias-brand-primary);--pl-inbox-accent-soft:color-mix(in srgb,var(--pl-inbox-accent) 16%,transparent);display:flex;flex-direction:column;gap:4px;flex:0 1 auto;width:auto;min-width:196px;max-width:264px;min-height:0;padding:9px 11px 8px;border:1px solid color-mix(in srgb,var(--pl-inbox-accent) 34%,transparent);border-left:3px solid var(--pl-inbox-accent);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;box-shadow:var(--pl-shadow-1)}\n.pl-inbox-card:hover{background:color-mix(in srgb,var(--pl-inbox-accent) 5%,var(--dsw-alias-bg-layer-1))}\n.pl-inbox-card.kind-heavy{--pl-inbox-accent:var(--dsw-alias-state-warn-primary);box-shadow:0 0 0 1px color-mix(in srgb,var(--pl-inbox-accent) 22%,transparent),var(--pl-shadow-1)}\n.pl-inbox-card.kind-blocked{--pl-inbox-accent:var(--dsw-alias-state-error-primary);box-shadow:0 0 0 1px color-mix(in srgb,var(--pl-inbox-accent) 22%,transparent),var(--pl-shadow-1)}\n/* 四行统一用 .pl-inbox-row：都不换行、都可收缩，任何一行都不许把别的行挤掉。 */\n.pl-inbox-row{display:flex;align-items:center;gap:6px;flex:0 0 auto;flex-wrap:nowrap;min-width:0;max-width:100%;white-space:nowrap}\n.pl-inbox-card-task{flex:1 1 auto;min-width:0;font-weight:600;font-size:var(--pl-font-sm);overflow:hidden;text-overflow:ellipsis}\n.pl-inbox-card-kind{display:inline-flex;align-items:center;flex:0 0 auto;height:16px;padding:0 5px;border-radius:4px;background:var(--pl-inbox-accent-soft);color:var(--pl-inbox-accent);font-size:var(--pl-font-micro);font-weight:700;line-height:1;white-space:nowrap}\n.pl-inbox-card-kind.sub{background:transparent;border:1px solid color-mix(in srgb,var(--pl-inbox-accent) 42%,transparent)}\n.pl-inbox-card-at{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}\n.pl-inbox-row.src{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden;text-overflow:ellipsis}\n.pl-inbox-node{color:var(--pl-inbox-accent);font-weight:600}\n.pl-inbox-row.reason{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-xs);line-height:1.35;overflow:hidden;text-overflow:ellipsis}\n.pl-inbox-expired{display:inline-flex;align-items:center;flex:0 0 auto;height:16px;padding:0 5px;border-radius:4px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro)}\n.pl-inbox-card .go{flex:0 0 auto;margin-left:auto;color:var(--pl-inbox-accent);font-size:var(--pl-font-xs);font-weight:650;white-space:nowrap}\n/* 「忽略」：比「去回答」轻一档的次要动作，只在 hover/聚焦时显出来，避免和主操作抢注意力。 */\n/* 常显（曾做成 hover 才显，结果 Geeson 找不到）。做成「次要但可见」：颜色比主操作淡，不抢「去回答」。 */\n/* 询问弹框的「忽略」确认：正文保留换行（文案里有分段），说明行不是可点选项。 */\n.pl-dp-qdetail.pre{white-space:pre-line}\n.pl-dp-opt.static{cursor:default}\n.pl-button.ghost.danger{color:var(--dsw-alias-state-error-primary)}\n.pl-button.ghost.danger:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}\n\n/* v0.4.0 M3：任务页关注标记筛选组（可多选叠加）。 */\n\n/* 任务页看板视图（代码内沿用 pipeline 命名）：一个工作流一张图，环节按先后从左到右成列，任务按当前环节落列。整行横向滚动，列内纵向滚动，看板高度贴到底。 */\n.pl-pipe{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;max-width:100%}\n.pl-pipe-bar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-pipe-bar .pl-pipe-hint{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-pipe-board{display:flex;align-items:stretch;flex:1 1 auto;gap:var(--pl-space-2);min-width:0;min-height:0;max-width:100%;overflow-x:auto;padding-bottom:var(--pl-space-1)}\n/* 看板贴底：只在看板模式给 .pl-tv 加 pl-tv-pipe，.pl-pipe 吃掉工具栏 / 搜索行以下的全部剩余高度；外层 .pl-task-main 不再出滚动条，横向滚动在 board、纵向滚动在各列 .pl-pipe-body。 */\n.pl-task-main .pl-tv-pipe{overflow:hidden} .pl-task-main .pl-tv-pipe > .pl-pipe{flex:1 1 auto;min-height:0}\n.pl-pipe-col{flex:1 0 160px;min-width:160px;max-width:288px;max-height:100%;display:flex;flex-direction:column;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}\n/* 空环节列的窄槽：只放竖排环节名与数量，高度与其它列齐平；列头是展开 / 折叠开关。环节名过长截断（title 给全名），数量固定贴槽底，不随字数浮动 */\n.pl-pipe-col.folded{flex:0 0 38px;min-width:38px;max-width:38px}\nbutton.pl-pipe-col-head{appearance:none;font-family:inherit;text-align:left;cursor:pointer;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);width:100%}\nbutton.pl-pipe-col-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-2))}\n.pl-pipe-col.folded .pl-pipe-col-head{position:relative;flex:1 1 auto;min-height:0;flex-direction:column;justify-content:flex-start;gap:var(--pl-space-1);border-bottom:0;padding:var(--pl-space-2) 0;cursor:pointer}\n.pl-pipe-col.folded .pl-pipe-col-name{flex:1 1 auto;min-height:0;writing-mode:vertical-rl;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-pipe-col.folded .pl-pipe-count{position:absolute;left:50%;bottom:var(--pl-space-2);transform:translateX(-50%);flex:none;writing-mode:vertical-rl;overflow:visible}\n.pl-pipe-col.folded .pl-pipe-body{display:none}\n.pl-pipe-col.folded .pl-pipe-opt{writing-mode:vertical-rl}\n.pl-pipe-col.optional{border-style:dashed}\n.pl-pipe-col.active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}\n.pl-pipe-col-head{display:flex;align-items:center;gap:6px;flex:none;padding:7px var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:650;min-width:0}\n.pl-pipe-col.active .pl-pipe-col-head{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}\n.pl-pipe-col-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-pipe-opt{flex:none;padding:0 5px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:600;line-height:16px}\n.pl-pipe-count{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400;font-variant-numeric:tabular-nums}\n.pl-pipe-body{display:flex;flex-direction:column;gap:6px;flex:1 1 auto;min-height:0;overflow-y:auto;padding:var(--pl-space-2)}\n.pl-pipe-card{display:flex;flex-direction:column;gap:2px;min-width:0;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);cursor:pointer}\n.pl-pipe-card:hover,.pl-pipe-card:focus-visible{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}\n.pl-pipe-card.att{border-left-color:var(--dsw-alias-state-warn-primary)}\n.pl-pipe-card.st-running,.pl-pipe-card.st-paused{border-left-color:var(--dsw-alias-brand-primary)}\n.pl-pipe-card.st-done{border-left-color:var(--dsw-alias-state-success-primary)}\n.pl-pipe-card.st-terminated{opacity:.7}\n.pl-pipe-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-xs);font-weight:650;line-height:16px}\n.pl-pipe-row{display:flex;align-items:center;gap:4px;min-width:0;flex-wrap:nowrap;overflow:hidden}\n.pl-pipe-row .pl-tt-status{flex:0 1 auto;min-width:0;overflow:hidden}\n.pl-pipe-row .pl-tt-status .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n/* 第二行（版本 / 优先级 / 模块）：整行单行，放不下时整体省略。 */\n.pl-pipe-row.meta{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-pipe-row.meta > * + *{margin-left:4px}\n.pl-pipe-chip{display:inline-block;vertical-align:middle;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 5px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:600;line-height:14px}\n.pl-pipe-att{display:inline-grid;place-items:center;flex:none;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-size:var(--pl-font-micro);font-weight:700;line-height:1}\n.pl-pipe-id{flex:none;height:16px;padding:0 4px;border:0;cursor:pointer}\n/* 第三行：状态 + 关注标记数，更新时间靠右。 */\n.pl-pipe-foot{display:flex;align-items:center;gap:4px;min-width:0}\n.pl-pipe-foot .pl-tt-status{flex:0 1 auto;min-width:0;overflow:hidden}\n.pl-pipe-foot .pl-tt-status .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-pipe-time{flex:none;margin-left:auto;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}\n/* 列头负责人：一个 → 头像 + 名字（列窄时名字截断，title 给全名由 owner() 的 agent 名保证）；多个 → 头像堆叠（最多 3 个，title 列全部）。折叠窄槽不渲染。 */\n.pl-pipe-owner{flex:0 1 auto;max-width:45%;min-width:0;display:inline-flex;overflow:hidden}\n.pl-pipe-owner .pl-flex{min-width:0}\n.pl-pipe-owners{flex:none;display:inline-flex;align-items:center}\n.pl-pipe-owners > * + *{margin-left:-4px}\n';

// src/client/styles/workflow.css
var workflow_default = "/* Workflows: task instance canvas, workflow gallery/preview, interactive DAG editor & agent selector */\n.pl-canvas-wrap{flex:1;min-width:0;overflow:auto;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 85%,transparent) 1px,transparent 0) 0 0/22px 22px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);position:relative}\n.pl-canvas,.pl-wfc,.pl-wfc-inner,.pl-ws-colwrap{position:relative} .pl-canvas,.pl-wfc-inner{margin:0 auto} .pl-edges,.pl-wfc-frame > svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}\n.pl-gedge{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.2;opacity:.55} .pl-gedge.loop{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:5 4;opacity:.95;stroke-width:1.3} .pl-glabel{fill:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro)}\n.pl-gnode{position:absolute;width:120px;min-height:68px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);padding:var(--pl-space-2) 9px;box-shadow:0 1px 2px rgba(16,24,40,.05);cursor:pointer;text-align:left;overflow:hidden}\n.pl-gnode.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}\n.pl-gnode .gname{font-weight:650;font-size:var(--pl-font-sm);display:flex;align-items:center;gap:5px;flex-wrap:wrap;white-space:normal;padding-right:20px;color:var(--dsw-alias-label-primary)}\n.pl-gnode .kind{font-size:var(--pl-font-micro);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);border-radius:4px;padding:0 var(--pl-space-1)}\n.pl-gnode .gagent{display:flex;align-items:center;gap:5px;flex-wrap:wrap;row-gap:2px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden}\n.pl-gnode .gprompt,.pl-wf-foot-hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pl-gnode .gprompt{margin-top:5px} .pl-gnode .gstatus{position:absolute;right:6px;top:6px}\n.pl-gnode.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}\n.pl-gnode.is-run{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}\n.pl-gnode.is-block{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}\n.pl-gnode.marker{width:44px;min-height:44px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:22px}\n.pl-gnode.marker .marker-icon{font-size:var(--pl-font-xs);line-height:1;color:var(--dsw-alias-brand-primary)} .pl-gnode.marker .marker-label{font-size:var(--pl-font-micro);line-height:1;color:var(--dsw-alias-label-secondary)}\n.pl-gnode.marker.start{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))} .pl-gnode.marker.end{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}\n.pl-gnode.marker.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}\n.pl-gnode .gxy{margin-top:var(--pl-space-1);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro)}\n.pl-canvas-foot{display:flex;align-items:center;gap:var(--pl-space-2);padding:9px var(--pl-space-3);border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap} .pl-canvas-foot > span{white-space:normal;overflow-wrap:anywhere;min-width:0}\n.pl-instance-band{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap;font-size:var(--pl-font-sm)}\n.pl-wf-search{height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:140px;flex:0 1 220px;outline:none}\n.pl-wfws{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;flex:1;min-height:0} .pl-wfws-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;align-items:stretch;min-width:0;flex:1;min-height:0;overflow:hidden}\n.pl-wf-libcol,.pl-page-settings{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;min-height:0;overflow:auto} .pl-wf-maincol{display:flex;flex-direction:column;gap:var(--pl-space-3);width:320px;min-width:320px;min-height:0}\n.pl-wf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));justify-content:start;gap:10px;min-width:0} .pl-root.narrow .pl-wfws-body{grid-template-columns:1fr;flex:none}\n.pl-root.narrow .pl-wf-maincol{width:auto;min-width:0;position:static} .pl-root.narrow .pl-wf-grid,.pl-root.narrow .pl-agent-grid{grid-template-columns:minmax(0,1fr)} .pl-root.narrow .pl-wf-card,.pl-root.narrow .pl-agent-card{max-width:none}\n.pl-wf-card{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:320px;width:100%;padding:12px 12px 11px 13px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--pl-scope-own);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;transition:border-color var(--pl-dur-1),background var(--pl-dur-1)}\n.pl-wf-card:hover{border-top-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-right-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));border-bottom-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}\n.pl-wf-card.on{border-top-color:var(--dsw-alias-brand-primary);border-right-color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}\n.pl-wf-card.shared.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-2))}\n.pl-wf-card .desc{font-size:var(--pl-font-xs);line-height:1.45;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n/* v0.4.3：工作流卡片版本号与变动徽标（不换行、不挤压标题省略号） */\n.pl-wf-card .pl-wf-card-ver,.pl-wf-card .pl-badge{flex:none;white-space:nowrap}\n.pl-wf-card-ver{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:600}\n.pl-badge.pl-wf-unpub{color:var(--dsw-alias-label-secondary);border-style:dashed;background:transparent}\n.pl-badge.pl-wf-changed{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 42%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent)}\n.pl-wf-group-empty{padding:2px 1px;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}\n.pl-wf-empty,.pl-agent-empty{padding:46px 18px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);display:flex;flex-direction:column;gap:var(--pl-space-2);align-items:center}\n.pl-wf-empty strong,.pl-agent-empty strong{color:var(--dsw-alias-label-primary)} .pl-wf-empty strong{font-size:var(--pl-font-lg)} .pl-wf-preview-empty{min-height:220px;display:grid;place-content:center;justify-items:center;gap:var(--pl-space-2)}\n.pl-wf-libcol .pl-wf-empty{padding:16px 10px;gap:6px} .pl-wf-libcol .pl-wf-empty strong,.pl-wf-agentsel .empty strong{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary)}\n.pl-wf-preview-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-preview-head,.pl-wf-actions,.pl-sk-subject{flex-wrap:wrap} .pl-wf-meta,.pl-wf-notice{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-wf-meta .pill,.pl-wf-inspector .stat .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-notice{padding:7px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2)}\n.pl-wf-valid,.pl-sk-sec{display:flex;flex-direction:column;gap:4px;min-width:0} .pl-wf-valid{padding:9px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}\n.pl-wf-valid .row{display:flex;align-items:flex-start;gap:6px;line-height:1.45} .pl-wf-nodes{display:flex;flex-direction:column;max-height:min(60vh,560px);overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-node{display:flex;align-items:center;column-gap:8px;min-width:0;padding:6px 10px;border-bottom:1px dashed var(--dsw-alias-border-l1)}\n.pl-wf-node .idx{flex:none;min-width:16px;text-align:right;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-wf-node .n{flex:0 1 auto;min-width:0;font-size:var(--pl-font-sm);font-weight:650;line-height:1.35;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wf-node .st{flex:1 1 auto;min-width:0;text-align:right;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wfc-wrap{position:relative;flex:1;min-height:240px;max-width:100%;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 82%,transparent) 1px,transparent 0);background-size:22px 22px}\n.pl-wfc-wrap.readonly{min-height:260px} .pl-wfc-inner{transform-origin:top center} .pl-wfc path.wire{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.4;opacity:.75}\n.pl-wfc path.wire.rework{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:6 4;opacity:1;stroke-width:1.5} .pl-wfc path.hit{fill:none;stroke:transparent;stroke-width:16;pointer-events:stroke;cursor:pointer}\n.pl-wfc path.wire.sel{stroke:var(--dsw-alias-brand-primary);stroke-width:2.2;opacity:1} .pl-wfc path.wire.rework.sel{stroke:var(--dsw-alias-state-warn-primary);stroke-width:2.4}\n.pl-wfc text.elabel{fill:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);paint-order:stroke;stroke:var(--dsw-alias-bg-layer-1);stroke-width:3px;stroke-linejoin:round} .pl-wfc text.elabel.rework{fill:var(--dsw-alias-state-warn-primary)}\n.pl-wfc-node{position:absolute;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);cursor:grab;overflow:visible;user-select:none;box-shadow:0 1px 2px rgba(16,24,40,.06)}\n.pl-wfc-node:active{cursor:grabbing} .pl-wfc-node.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent)}\n.pl-wfc-card{position:relative;width:240px;height:108px;display:flex;flex-direction:column;gap:4px;padding:9px 11px 10px;overflow:hidden;border-left:3px solid var(--dsw-alias-brand-primary)} .pl-wfc-card.human{border-left-color:var(--dsw-alias-state-warn-primary)}\n.pl-wfc-card .wfc-who{position:absolute;top:8px;right:8px;width:88px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:0} .pl-wfc-card .wfc-who .pl-wfc-ava{display:inline-flex;cursor:pointer;border-radius:9px}\n.pl-wfc-card .n{padding-right:88px;font-size:var(--pl-font-lg);font-weight:650;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical} .pl-wfc-card .badges,.pl-wf-inline{display:flex;align-items:center;gap:5px;min-width:0}\n.pl-wfc-card .badges .l1,.pl-wfc-card .type{font-size:var(--pl-font-micro);padding:0 5px;height:15px;display:inline-flex;align-items:center;border-radius:4px;flex:none}\n.pl-wfc-card .badges .l1{border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);color:var(--dsw-alias-brand-primary)}\n.pl-wfc-card .type{border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)} .pl-wfc-card.human .type{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,transparent)}\n.pl-wfc-card .p{margin-top:auto;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:13px}\n.pl-wfc-marker{width:46px;height:46px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));border:1.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}\n.pl-wfc-marker .ic{font-size:var(--pl-font-sm);line-height:1} .pl-wfc-marker .lb{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1;max-width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.pl-wfc-anchor{position:absolute;left:50%;bottom:-8px;width:15px;height:15px;margin-left:-8px;border-radius:50%;border:2px solid var(--dsw-alias-bg-layer-1);background:var(--dsw-alias-brand-primary);cursor:crosshair;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);z-index:2}\n.pl-wfc-anchor:hover{transform:scale(1.15)} .pl-wf-foot-hint{opacity:.85}\n.pl-wfc-foot{position:sticky;bottom:0;z-index:3;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:4px 8px;background:var(--dsw-alias-bg-layer-1);border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-wf-editor{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}\n.pl-wf-editor.fs{position:fixed;inset:0;z-index:96;border:0;border-radius:0;min-height:0;background:var(--dsw-alias-bg-base)} .pl-wf-editor:not(.fs){min-height:340px} .pl-wf-editor.compact{min-height:0}\n.pl-wf-editor-head,.pl-agent-detail-head{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-editor-title{display:flex;align-items:center;gap:7px;min-width:0;max-width:46vw} .pl-wf-editor-title .t,.pl-agent-identity .who .n{font-weight:700;font-size:var(--pl-font-lg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wf-dirty{font-size:var(--pl-font-xs);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);border-radius:4px;padding:1px 5px}\n.pl-wf-confirm,.pl-agent-leave{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));font-size:var(--pl-font-sm)} .pl-agent-leave{color:var(--dsw-alias-state-warn-primary)}\n.pl-wf-editor-body{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 318px} .pl-wf-canvas-main{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0;padding:10px 12px}\n.pl-wf-canvas-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-wf-check-pill{height:22px;padding:0 8px;border-radius:11px;font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;cursor:pointer;white-space:nowrap}\n.pl-wf-check-pill.ok{color:var(--dsw-alias-state-success-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent)}\n.pl-wf-check-pill.bad{color:var(--dsw-alias-state-error-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}\n.pl-wf-inline select{flex:1 1 auto;min-width:0;width:auto;max-width:none} .pl-wf-inspector{display:flex;flex-direction:column;gap:0;min-width:0;padding:12px;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);overflow:auto} .pl-wf-inspector>h3{margin:0 0 14px}\n.pl-wf-inspector h3{margin:0;font-size:var(--pl-font-lg);font-weight:700;display:flex;align-items:center;gap:6px} .pl-wf-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}\n.pl-wf-inspector .field > label,.pl-agent-form .field > label{font-size:var(--pl-font-xs);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}\n.pl-wf-inspector .field input,.pl-wf-inspector .field select,.pl-wf-inspector .field textarea,.pl-agent-form .field input,.pl-agent-form .field select,.pl-agent-form .field textarea{width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:5px 8px;outline:none}\n.pl-wf-inspector .field textarea,.pl-agent-form .field textarea{min-height:66px;resize:vertical;line-height:1.5} .pl-wf-inspector .field .ro{opacity:.75}\n.pl-wf-inspector .sec,.pl-dp-sec{font-size:var(--pl-font-xs);font-weight:700;letter-spacing:.05em;color:var(--dsw-alias-label-secondary);margin-top:4px} .pl-wf-inspector .acts,.pl-wf-inspector .stat{display:flex;gap:6px;flex-wrap:wrap}\n.pl-wf-inspector .check,.pl-wf-agentsel .empty{display:flex;flex-direction:column;gap:3px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)}\n.pl-wf-inspector .edge-row{display:flex;align-items:center;gap:6px;width:100%;padding:5px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);text-align:left;cursor:pointer}\n.pl-wf-inspector .edge-row:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}\n.pl-wf-agentctl{display:flex;align-items:center;gap:6px;width:100%;min-height:30px;padding:3px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}\n.pl-wf-agentctl:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1))} .pl-wf-agentctl .n{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wf-agentctl .d,.pl-wf-agentctl .ph{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)} .pl-wf-agentctl .caret{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}\n.pl-wf-agentctl .pl-avatar-fallback{width:18px;height:18px;min-width:18px;border-radius:5px;font-size:var(--pl-font-micro);display:inline-flex;align-items:center;justify-content:center}\n.pl-wf-agentsel{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;min-height:0;flex:1 1 auto} .pl-wf-agentsel .empty{padding:10px}\n.pl-wf-agentsel-list{display:flex;flex-direction:column;gap:2px;max-height:min(52vh,380px);overflow:auto;padding:4px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-agentsel-row{display:flex;align-items:center;gap:8px;width:100%;padding:5px 7px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}\n.pl-wf-agentsel-row.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary)} .pl-wf-agentsel-row .who{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}\n.pl-wf-agentsel-row .who .r,.pl-dp-opt .d{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-wf-agentsel-row .tag{flex:none;font-size:var(--pl-font-micro);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px;color:var(--dsw-alias-label-secondary);white-space:nowrap}\n.pl-wf-agentsel .pl-avatar-fallback{width:32px;height:32px;min-width:32px;border-radius:9px;font-size:var(--pl-font-sm);display:inline-flex;align-items:center;justify-content:center}\n.pl-wf-editor.compact .pl-wf-canvas-main{order:1;flex:1 1 auto;min-height:max(300px,46vh);padding:8px 10px} .pl-wf-editor.compact .pl-wf-inspector{order:2;width:100%;max-height:42vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}\n/* v0.4 M5：Agent 树行内会话名（次要色，超长省略）。 */\n.pl-tree-sessn{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n";

// src/client/styles/agents-skills.css
var agents_skills_default = '/* Agents & Skills pages, agent editor, model chips, skill config modal & read-only skills stats */\n.pl-agent-page,.pl-agent-body{display:flex;flex-direction:column;gap:12px;flex:1 1 auto;min-height:0;min-width:0} .pl-agent-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:none}\n.pl-agent-search{width:200px;height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm)!important;outline:none}\n.pl-agent-section{margin-top:4px} .pl-agent-section-head{display:flex;align-items:baseline;gap:8px;min-width:0}\n.pl-agent-section-head h3{margin:0;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}\n.pl-agent-section-head .count{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);opacity:.8} .pl-agent-section-head .note{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-weight:400;letter-spacing:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-agent-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,320px));justify-content:start;gap:8px;min-width:0;align-items:stretch}\n.pl-agent-card{display:grid;grid-template-columns:40px minmax(0,1fr);align-items:start;gap:8px 10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--pl-scope-own);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0;cursor:pointer;transition:border-color .12s,background .12s}\n.pl-agent-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-left-color:var(--pl-scope-own);background:var(--dsw-alias-bg-layer-2)}\n.pl-wf-card.shared,.pl-agent-card.shared{background:var(--dsw-alias-bg-layer-2);border-left-color:var(--pl-scope-global)} .pl-agent-card.shared:hover{border-left-color:var(--pl-scope-global)}\n.pl-agent-card .av{grid-column:1;grid-row:1;align-self:start;display:flex} .pl-agent-card .idn{grid-column:2;grid-row:1;min-width:0;display:flex;flex-direction:column;gap:2px}\n.pl-agent-card .name{display:flex;align-items:center;gap:6px;font-size:var(--pl-font-lg);font-weight:700;letter-spacing:-.01em;min-width:0} .pl-agent-card .facts{grid-column:1 / -1;grid-row:2;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}\n.pl-agent-card .pill{display:inline-flex;align-items:center;height:18px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:120px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:transparent}\n.pl-agent-card .nomodel{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);opacity:.75;white-space:nowrap;flex:none}\n.pl-agent-human-sep{margin:20px 0 14px;border-top:1px dashed var(--dsw-alias-border-l1)} .pl-agent-empty{padding:28px 14px;font-size:var(--pl-font-md)}\n.pl-agent-detail{display:flex;flex-direction:column;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:visible}\n.pl-agent-detail-head .title,.pl-sk-subject{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-lg);font-weight:700} .pl-agent-detail-grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);min-width:0}\n.pl-agent-block,.pl-global-card{padding:14px;min-width:0} .pl-agent-block h4{margin:0 0 10px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-agent-hint{margin:-4px 0 10px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)} .pl-agent-identity{display:flex;align-items:center;gap:12px;margin-bottom:12px}\n.pl-agent-identity .pl-avatar.big{width:52px;height:52px;border-radius:14px} .pl-agent-identity .who{min-width:0;flex:1} .pl-agent-identity .who .s{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);margin-top:1px}\n.pl-agent-form{display:grid;gap:10px} .pl-agent-form .field input:disabled,.pl-agent-form .field select:disabled,.pl-agent-form .field textarea:disabled{opacity:.65;cursor:not-allowed}\n.pl-agent-usage-row{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);min-width:0} .pl-agent-note,.pl-global-note{font-size:var(--pl-font-xs);line-height:1.6;color:var(--dsw-alias-label-secondary)}\n.pl-root.narrow .pl-agent-detail-grid > .pl-agent-block:last-child{border-left:0;border-top:1px solid var(--dsw-alias-border-l1)} .pl-root.compact .pl-agent-detail .pl-agent-block:last-child{padding:12px;word-break:break-word;overflow-wrap:anywhere}\n.pl-root.compact .pl-agent-detail .pl-agent-usage-row{white-space:normal;flex-wrap:wrap} .pl-model-chips{min-height:24px;align-items:center}\n.pl-model-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-primary);max-width:100%}\n.pl-model-chip .def{font-family:inherit;font-size:var(--pl-font-micro);color:var(--dsw-alias-brand-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);border-radius:4px;padding:0 3px}\n.pl-model-chip button,.pl-skill-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:0;line-height:1}\n.pl-skill-chip{display:inline-flex;align-items:center;gap:var(--pl-space-1);font-size:var(--pl-font-xs);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);padding:2px 6px;color:var(--dsw-alias-label-secondary)}\n/* v0.4.4.2 配置 Skill 弹框（双栏）：左栏「可选 Skill（项目+系统，纯搜索框+单一勾选框）」，右栏「已选 Skill（专属置顶+引用）」，上传移至弹框左下角。\n   关键修复：①勾选框显式提高特异性覆盖 .pl-overlay-host button{color:inherit}，浅色纯白勾/深色炭黑勾高对比度；②专属操作用自适应宽度 .pl-mini，永不溢出。 */\n.pl-skill-modal{min-height:0;flex:1 1 auto}\n.pl-modal-panel.pl-modal-wide:has(.pl-skill-modal){height:min(82vh,680px)}\n.pl-skill-pick{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:var(--pl-space-3);flex:1 1 0;min-height:0;min-width:0;overflow:hidden}\n@media(max-width:680px){.pl-skill-pick{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1.15fr) minmax(0,.85fr)}}\n.pl-skill-pane{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;min-height:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:10px;background:var(--dsw-alias-bg-layer-2)}\n.pl-skill-pane-head{display:flex;align-items:center;justify-content:space-between;gap:var(--pl-space-2);flex:none}\n.pl-skill-editor-head h3,.pl-skill-pane-head h3{margin:0;font-size:var(--pl-font-sm);font-weight:650;display:inline-flex;align-items:center;gap:6px}\n.pl-skill-pick-cnt{display:inline-grid;place-items:center;min-width:18px;height:16px;padding:0 5px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-micro);font-weight:600;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}\n/* 左栏搜索框独立满宽，无外边距干扰 */\n.pl-skill-searchbox{position:relative;flex:none;min-width:0;width:100%;margin:0}\n.pl-skill-pick .pl-skill-search{width:100%;height:30px;margin:0;padding:0 26px 0 9px;display:block}\n.pl-skill-search-clear{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:20px;height:20px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-md);line-height:1;display:grid;place-items:center}\n.pl-skill-search-clear:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}\n.pl-skill-pick-list{display:flex;flex-direction:column;gap:5px;flex:1 1 0;min-height:0;overflow-y:auto;padding-right:2px}\n/* 条目：默认 1 行截断简介；点击正文动效展开，移开焦点自动收回 */\n.pl-skill-item{display:flex;align-items:flex-start;gap:var(--pl-space-2);flex:none;padding:7px 9px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);cursor:pointer;transition:background var(--pl-dur-1),border-color var(--pl-dur-1)}\n.pl-skill-item:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}\n.pl-skill-item:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}\n.pl-skill-item.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1))}\n.pl-skill-item.open{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent)}\n.pl-skill-item-main{flex:1 1 auto;min-width:0}\n/* 高对比度勾选框：提高特异性压过 .pl-overlay-host button{color:inherit}，浅色深青底配纯白勾、深色浅青底配炭黑勾 */\n.pl-root .pl-skill-check,.pl-overlay-host .pl-skill-check{flex:none;width:18px;height:18px;margin-top:1px;padding:0;border-radius:4px;border:1.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);display:inline-grid;place-items:center;color:transparent;cursor:pointer;transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1)}\n.pl-root .pl-skill-check:hover,.pl-overlay-host .pl-skill-check:hover{border-color:var(--dsw-alias-brand-primary)}\n[data-pl-theme="light"] .pl-skill-item.on .pl-skill-check{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}\n[data-pl-theme="dark"] .pl-skill-item.on .pl-skill-check{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}\n.pl-skill-check svg{display:block}\n/* 简介截断 ⇄ 平滑展开：收起 1 行，展开按内容自然撑开（动效过渡） */\n.pl-skill-desc{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45;margin-top:3px}\n.pl-skill-desc-clip{max-height:calc(var(--pl-font-xs) * 1.45 + 1px);overflow:hidden;transition:max-height var(--pl-dur-2) ease}\n.pl-skill-desc-full{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}\n.pl-skill-item.open .pl-skill-desc-clip{max-height:420px}\n.pl-skill-item.open .pl-skill-desc-full{display:block;-webkit-line-clamp:unset;white-space:normal;word-break:break-word}\n/* 条目名称行、来源标与右栏已选操作（专属用自适应宽度 .pl-mini，绝不用定宽图标类） */\n.pl-skill-row-top,.pl-skill-sel-top{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}\n.pl-skill-origin{flex:none;font-size:var(--pl-font-micro);font-weight:600;border-radius:4px;padding:0 5px;line-height:16px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}\n.pl-skill-item.sel{background:var(--dsw-alias-bg-layer-1)}\n.pl-skill-item.sel.own{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}\n.pl-skill-own-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}\n.pl-root .pl-skill-rm,.pl-overlay-host .pl-skill-rm{flex:none;width:22px;height:22px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-md);line-height:1;display:inline-grid;place-items:center}\n.pl-root .pl-skill-rm:hover,.pl-overlay-host .pl-skill-rm:hover{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}\n.pl-skill-kind{flex:none;font-size:var(--pl-font-micro);font-weight:600;border-radius:999px;padding:0 6px;line-height:16px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}\n.pl-skill-kind.own{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}\n@media (prefers-reduced-motion: reduce){.pl-skill-desc-clip{transition:none}}\n.pl-skill-name{display:inline-flex;align-items:center;gap:6px;font-size:var(--pl-font-sm);font-weight:600;word-break:break-word;min-width:0}\n.pl-skill-tag.own{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)} .pl-skill-meta{display:grid;gap:2px;font-size:var(--pl-font-xs)} .pl-skill-kv{display:flex;gap:8px}\n.pl-skill-files{display:flex;flex-direction:column;gap:8px;max-height:220px;overflow:auto} .pl-skill-file{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);padding:6px}\n.pl-skill-file-head{margin-bottom:4px} .pl-skill-file-head code{word-break:break-all} .pl-skill-file-body{width:100%;min-height:96px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);resize:vertical}\n.pl-skills-note{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 12px;margin:10px 0 0;word-break:break-all;flex:none}\n.pl-skill-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;align-items:stretch;min-width:0}\n.pl-skill-card{display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:10px 12px;min-width:0;cursor:pointer;transition:border-color .12s,background .12s,box-shadow .12s}\n.pl-skill-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}\n.pl-skill-card.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary) inset}\n.pl-skill-card .head{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap} .pl-skill-card .name{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-md);font-weight:650;word-break:break-all;min-width:0;flex:1 1 auto}\n.pl-skill-card .badges,.pl-sk-subject .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none} .pl-skill-card .foot{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:auto}\n.pl-skill-card .desc{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n.pl-sk-preview,.pl-sk-preview-body{gap:10px;flex:1 1 auto;min-height:0} .pl-sk-preview-body{overflow:auto;display:flex;flex-direction:column}\n.pl-sk-desc{margin:0;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);line-height:1.55;word-break:break-word} .pl-sk-sec-label{font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.04em}\n.pl-sk-refs,.pl-sk-from-list,.pl-sk-files{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5} .pl-sk-files{max-height:160px;overflow:auto}\n\n/* v29 Agent 直接对话：卡片 / 详情页只留一个「对话」按钮（模型与思考强度进抽屉），与「最近对话」行。只用令牌。 */\n.pl-agent-card > .pl-agent-chat,.pl-agent-card > .pl-agent-chat-block{grid-column:1 / -1;min-width:0}\n.pl-agent-card > .pl-agent-chat{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:6px}\n.pl-agent-chat{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}\n.pl-agent-chat .pl-agent-chat-start{height:24px;padding:0 10px;white-space:nowrap}\n.pl-agent-chat-error{flex-basis:100%}\n.pl-agent-chat-block{min-width:0}\n.pl-agent-card > .pl-agent-chat-block:empty{display:none}\n.pl-agent-chat-block h4{margin:10px 0 2px;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-agent-chat-row{min-width:0}\n.pl-agent-chat-link{width:100%;background:none;border-top:none;border-left:none;border-right:none;color:inherit;text-align:left;cursor:pointer}\n.pl-agent-chat-link:hover .u{color:var(--dsw-alias-brand-primary)}\n.pl-agent-chat-link .when,.pl-agent-chat-link .model{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n\n/* v29 对话抽屉：右侧浮层，自上而下＝标题 → 系统提示词（只读 4 行）→ Skills 胶囊 → 模型 / 思考强度 → 开启对话。 */\n.pl-agent-chat-panel{width:min(420px,100vw)}\n.pl-agent-chat-head{flex:none;display:flex;align-items:center;gap:8px;padding:12px 18px;border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-agent-chat-title{margin:0;min-width:0;font-size:var(--pl-font-lg);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-agent-chat-head .pl-drawer-close{position:static;flex:none;margin-left:auto}\n.pl-agent-chat-body{flex:1 1 auto;min-height:0;overflow:auto;padding:14px 18px;display:flex;flex-direction:column;gap:14px}\n.pl-agent-chat-sec h4{margin:0 0 6px;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-agent-chat-prompt{margin:0;padding:8px 10px;max-height:220px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1)}\n.pl-agent-chat-sec .pl-mini{margin-top:6px}\n.pl-agent-chat-foot{flex:none;display:flex;flex-direction:column;gap:8px;padding:12px 18px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}\n.pl-agent-chat-field{display:flex;align-items:center;gap:8px;min-width:0}\n.pl-agent-chat-field .k{flex:none;width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-agent-chat-field .pl-select{flex:1 1 auto;min-width:0}\n.pl-agent-chat-open{justify-content:center}\n';

// src/client/styles/settings-gate.css
var settings_gate_default = "/* Workspace/Global Settings, Human Gate card, Composer Guide & Decision Panel */\n.pl-page-settings .pl-card,.pl-page-settings .pl-field,.pl-page-settings .pl-kv{min-width:0} .pl-page-settings .pl-select{max-width:100%;width:100%}\n.pl-page-settings .pl-kv code{min-width:0;flex:1;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pl-ws-shell{display:grid;grid-template-columns:168px minmax(0,1fr);gap:var(--pl-space-4);align-items:start;min-width:0}\n.pl-ws-menu{display:flex;flex-direction:column;gap:4px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);min-width:0}\n.pl-ws-menu button{display:flex;align-items:center;gap:8px;width:100%;border:0;border-left:3px solid transparent;border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-sm);padding:8px 10px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-ws-menu button.on{border-left-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-wf-editor.compact .pl-wf-editor-body,.pl-root.narrow .pl-ws-shell{display:flex;flex-direction:column;gap:var(--pl-space-3)}\n.pl-root.narrow .pl-ws-menu{position:sticky;top:0;z-index:6;flex-direction:row;width:100%;overflow-x:auto;scrollbar-width:none;padding:4px;background:var(--dsw-alias-bg-base);border-radius:var(--pl-radius-2)}\n.pl-root.narrow .pl-ws-menu button{width:auto;flex:none;border-left:0;padding:5px 10px;font-size:var(--pl-font-xs)} .pl-ws-stage{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;width:100%}\n.pl-ws-panel{padding:16px 18px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-1);min-width:0}\n.pl-ws-panel h3{margin:0 0 4px;font-size:var(--pl-font-lg);font-weight:650;color:var(--dsw-alias-label-primary)} .pl-ws-desc{margin:0 0 12px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.5}\n.pl-ws-subhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 8px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary)}\n.pl-ws-hint-banner{padding:8px 11px;margin:0 0 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}\n.pl-ws-pre-empty{margin:12px 0 0;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);text-align:center}\n.pl-ws-meta-row{display:flex;justify-content:space-between;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-top:10px;min-width:0}\n.pl-ws-preview-bar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:var(--pl-space-2);align-items:end;min-width:0}\n.pl-root.narrow .pl-agent-detail-grid,.pl-root.narrow .pl-ws-preview-bar,.pl-dp-panel:not(.wide) .pl-dp-grid{grid-template-columns:1fr} .pl-ws-preview-bar .pl-field{margin-bottom:0;min-width:0}\n.pl-ws-pre-wrap{margin-top:12px;min-width:0} .pl-ws-pre-head{margin-bottom:6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-ws-preview-md{white-space:normal;margin:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);max-height:320px;overflow:auto;min-width:0}\n.pl-ws-setting-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0;flex-wrap:wrap}\n.pl-ws-setting-row:first-of-type{padding-top:4px} .pl-ws-setting-row:last-child{border-bottom:0;padding-bottom:0} .pl-ws-setting-meta{flex:1 1 200px;min-width:0}\n.pl-ws-owner-bar .pl-select{flex:1 1 200px;min-width:0;max-width:320px;height:30px} .pl-ws-collist{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;min-width:0}\n.pl-ws-colitem{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);font-size:var(--pl-font-sm);min-width:0}\n.pl-ws-colitem.over{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}\n.pl-ws-colitem .req{flex:none;font-size:var(--pl-font-micro);padding:0 5px;height:16px;display:inline-flex;align-items:center;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}\n.pl-ws-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--pl-space-2);min-width:0} .pl-root.narrow .pl-ws-stats{grid-template-columns:repeat(2,minmax(0,1fr))}\n.pl-ws-stat{padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:2px;min-width:0}\n.pl-ws-stat .v{font-size:var(--pl-font-xl);font-weight:750;font-family:ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-primary);line-height:1.2}\n.pl-taskdirs-list{display:flex;flex-direction:column;min-width:0;max-height:260px;overflow-y:auto;margin-top:6px}\n.pl-taskdirs-row{display:flex;align-items:center;flex-wrap:wrap;gap:var(--pl-space-2);min-width:0;padding:7px 0;border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs)}\n.pl-taskdirs-title{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:550;color:var(--dsw-alias-label-primary)}\n.pl-taskdirs-status{flex:none;display:inline-flex;align-items:center;height:18px;padding:0 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);white-space:nowrap}\n.pl-taskdirs-row .pl-taskdirs-path{flex-basis:100%;width:100%;min-width:0;display:block;text-align:left;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}\n.pl-global-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:var(--pl-space-3)} .pl-global-card h3{margin:0 0 10px;font-size:var(--pl-font-md)} .pl-global-note{margin-top:14px}\n.pl-modal.pl-modal-dp{position:fixed;inset:0;z-index:90;display:grid;place-items:center} .pl-dp-panel.wide{width:min(820px,calc(100vw - 32px))}\n.pl-dp-panel{width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px 18px;box-shadow:0 18px 48px rgba(0,0,0,.22)}\n.pl-dp-head,.pl-dp-links,.pl-dp-dest,.pl-dp-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap} .pl-dp-head{margin-bottom:12px}\n.pl-dp-title{font-weight:650;font-size:var(--pl-font-lg)} .pl-dp-sub{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}\n.pl-dp-flow{display:flex;align-items:center;flex-wrap:wrap;gap:2px 0;margin-bottom:4px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-dp-flow .st{display:inline-flex;align-items:center;gap:5px;white-space:nowrap} .pl-dp-flow .st i{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-border-l2);font-style:normal}\n.pl-dp-flow .ln{flex:1;min-width:12px;height:2px;background:var(--dsw-alias-border-l2);margin:0 6px} .pl-dp-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px}\n@media (max-width:640px){.pl-dp-grid{grid-template-columns:1fr}} .pl-dp-verdict,.pl-dp-check,.pl-dp-bg{background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:8px 12px;margin-top:6px;overflow-wrap:anywhere} .pl-dp-verdict.pre{white-space:pre-wrap} .pl-dp-note{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}\n.pl-dp-bg{padding:10px 12px;margin-top:0;white-space:pre-wrap} .pl-dp-links{gap:6px;margin-top:10px} .pl-dp-opt .tx{display:flex;flex-direction:column;min-width:0}\n.pl-dp-opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px 12px;margin-top:6px;cursor:pointer}\n.pl-dp-opt.on{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}\n.pl-dp-opt .dot{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);margin-top:4px;flex:none} .pl-dp-opt.on .dot{border:4px solid var(--dsw-alias-brand-primary)}\n.pl-dp-dest{gap:6px;margin-top:8px} .pl-dp-dest.one{color:var(--dsw-alias-state-warn-primary);font-weight:600}\n.pl-dp-text{width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:8px 12px;font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);resize:vertical;margin-top:8px}\n.pl-dp-bar .pl-button.warn{background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base)}\n.pl-dp-history{margin-top:12px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px} .pl-dp-history .h{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:var(--pl-font-sm)}\n/* v0.4.0 逐题作答弹框：题号、选项字母与建议标、多选方框 */\n.pl-dp-step{font-size:var(--pl-font-xs);font-weight:600;color:var(--dsw-alias-label-secondary)} .pl-dp-q{font-weight:600;font-size:var(--pl-font-md)}\n.pl-dp-qdetail{display:block;margin-top:4px;font-weight:400;color:var(--dsw-alias-label-secondary)}\n.pl-dp-letter{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-right:6px;border:1px solid var(--dsw-alias-border-l2);border-radius:4px;font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary)}\n.pl-dp-opt.on .pl-dp-letter{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)} .pl-dp-opt .rec{margin-left:6px;font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-brand-primary)}\n.pl-dp-opt.multi .dot{border-radius:4px} .pl-dp-opt.multi.on .dot{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);box-shadow:inset 0 0 0 2px var(--dsw-alias-bg-layer-1)}\n";

// src/client/i18n/index.tsx
var import_react2 = __toESM(require_react(), 1);

// docs/i18n-dictionary-v1.json
var i18n_dictionary_v1_default = {
  meta: {
    name: "piline-i18n-dictionary",
    version: "v1",
    structure: "{ meta, zh: {key}, en: {key} }；zh/en 键集合必须一致；占位符形如 {n}，切换时由 t(key, vars) 替换",
    placeholder: "{n} {t} {age} {name} {id} {field} {first} {reason} {message} {error} {v} {m} {s} {d} {pri} {mode} {label} {decision} {done} {total} {target} {kind} {agents} {skills} {skipped}",
    source: "src/client/index.ts inventory snapshot @ 2026-12-07 20:29 + docs/workflow-spec-v1.md (confirmed) + docs/interaction-spec-v1.md",
    extraction: "脚本提取全部含 CJK 的字符串字面量（过滤注释行），人工归并到命名空间；排除注释、内部变量、Host 原始错误码、动态数据示例",
    inventoryStatus: "inventory snapshot / 待 workflow 合并：workflow-build 正在改 src/client/index.ts（工作流页），合并后须复核 workflows.* 与 toast.* 键与最终实现一致",
    excluded: "品牌名 PiLine、DSH、Start/End/flow/rework 等协议词保留原文不设键；动态数据（Agent 名、任务标题、工作流名、模型名、Skill 名、工作区名、Cycle 名）不翻译",
    combos: "组合行由键以 “ · ” 拼接，不单设键：工作流元信息「{n} 节点 · {n} 返工边 · {n} 个任务 · 更新 {age}」= workflows.nodeCount + workflows.reworkCount + workflows.taskCount + common.updatedAge；出边行「{target} · {kind}」= workflows.inspector.outEdgeItem；共享后缀 = common.sharedSuffix",
    totals: {
      zh: 1033,
      en: 1033
    }
  },
  zh: {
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
    "pipeline.viewList": "列表",
    "pipeline.viewPipeline": "看板",
    "pipeline.viewLabel": "任务视图",
    "pipeline.workflowLabel": "看板工作流",
    "pipeline.workflowNone": "没有可显示的工作流",
    "pipeline.workflowNoneHint": "看板视图只显示已关联工作流的任务；新建任务或清除筛选后再看。",
    "pipeline.workflowEmpty": "这个工作流在当前筛选下没有任务",
    "pipeline.optional": "可选",
    "pipeline.rework": "返工",
    "pipeline.other": "其他",
    "pipeline.otherTitle": "环节不在当前已发布版本里",
    "pipeline.emptyColumn": "暂无任务",
    "pipeline.attentionTitle": "{n} 个关注标记",
    "pipeline.ungrouped": "{n} 个未关联工作流的任务不在看板中显示",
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
    "tasks.cycleField": "版本",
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
    "agents.chat.start": "对话",
    "agents.chat.starting": "开启中…",
    "agents.chat.group": "与 {name} 直接对话",
    "agents.chat.modelLabel": "{name} 的对话模型",
    "agents.chat.modelTitle": "直接对话用的模型；选过的按 Agent 记住，默认沿用宿主默认模型",
    "agents.chat.modelDefault": "默认",
    "agents.chat.hint": "不走任务，直接和这个 Agent 对话；它按需加载自己的 Skill。",
    "agents.chat.openFailed": "会话已创建，但没能切换过去：请在会话列表里打开「{name}」。",
    "agents.chat.recent": "最近对话",
    "agents.chat.recentEmpty": "还没有直接对话。",
    "agents.chat.openSession": "进入这个会话",
    "agents.chat.agentGone": "Agent 已删除",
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
    "workflows.groupOwn": "工作流",
    "workflows.newShared": "新建共享工作流",
    "workflows.new": "新建工作流",
    "workflows.newBlank": "空白创建",
    "workflows.newFromTemplate": "模板创建",
    "workflows.templatePickerTitle": "从模板创建",
    "workflows.templatePickerDesc": "选一个全局模板，复制一份到本工作区；复制后可自由修改。",
    "workflows.templateEmpty": "还没有可用的全局模板。",
    "workflows.templateUse": "使用这个模板",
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
    "workflows.inspector.skillsLabel": "Skills",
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
    "gate.approve": "通过",
    "gate.rework": "打回",
    "gate.abort": "终止",
    "empty.noData": "暂无数据",
    "empty.tree": "暂无运行中的 Agent",
    "empty.treeHint": "任务启动后 L1/L2 会挂在这里",
    "empty.tasksRunning": "没有进行中的任务",
    "empty.tasksRunningHint": "切换到「全部」查看其余任务。",
    "empty.tasksAll": "还没有任务",
    "empty.tasksAllHint": "在工作流页发布一个版本后新建任务。",
    "empty.workflows": "还没有工作流",
    "empty.workflowsOwn": "还没有工作流，从上方入口创建或从模板引入",
    "empty.workflowsSwHint": "先建一个全局模板，工作区复制后才可编辑。",
    "empty.workflowsWwHint": "定义节点、指派与返工规则；发布版本后即可建任务。",
    "empty.workflowsGlobal": "全局还没有工作流",
    "empty.workflowsGlobalHint": "在全局设置页创建工作流后，可复制到本工作区编辑。",
    "empty.workflowSearch": "没有匹配的工作流",
    "empty.workflowSearchHint": "换个关键词或清除筛选。",
    "empty.preview": "选择上方工作流查看预览",
    "empty.previewHint": "点卡片更新预览；再点「编辑」进入编辑器。",
    "empty.agentsOwn": "还没有 Agent，从上方入口创建或从模板引入",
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
    "tasks.zen": "聚焦",
    "tasks.zenMode.focus": "待推进",
    "tasks.zenMode.todo": "待办",
    "tasks.filter.keepOne": "至少保留一个状态",
    "tasks.filter.selectAll": "全选",
    "tasks.filter.statusTitle": "按状态筛选（可多选）",
    "tasks.filter.statusN": "状态 · {n}",
    "tasks.filter.status": "状态",
    "task.status.terminated": "已终止",
    "task.status.completed": "已完成",
    "task.status.paused": "暂停中",
    "task.status.running": "进行中",
    "task.status.not_started": "未开始",
    "tasks.searchPlaceholder": "搜索任务标题、编号或工作流",
    "tasks.emptyFilter": "没有匹配的任务",
    "tasks.emptyFilterHint": "换个关键词或清除筛选。",
    "tasks.emptyFocus": "暂时没有需要你推进的任务",
    "tasks.groupCountOne": "1 个任务",
    "tasks.aggPending": "{n} 待确认",
    "tasks.aggBlocked": "{n} 受阻",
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
    "tasks.zenHintTitle": "点击在 关 → 待办 → 待推进 之间切换。待办：状态只看未开始、进行中、暂停中（与状态下拉联动）；待推进：只看带关注标记的任务，此时状态下拉不可改。",
    "tasks.filter.lockedHint": "聚焦 · 待推进时状态不可改",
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
    "dp.verdictEmpty": "执行者没有写下验收结论。请按环节要求核对它的交付后再裁决。",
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
    "agents.tree.lastActive": "最后活跃：{t}",
    "agents.tree.tier": "第 {t} 层",
    "agents.tree.st.running": "运行中",
    "agents.tree.st.idle": "空闲",
    "agents.tree.st.completed": "已完成",
    "agents.tree.noActivity": "暂无活跃记录",
    "agents.tree.popLastActive": "最后活跃",
    "agents.tree.f.status": "状态",
    "agents.tree.f.all": "全部",
    "agents.tree.f.btn": "筛选",
    "agents.tree.f.showClosed": "显示已完成任务的会话",
    "agents.tree.f.showArchived": "显示已归档",
    "agents.tree.archive": "归档",
    "agents.tree.unarchive": "取消归档",
    "agents.tree.archivedBadge": "已归档",
    "agents.tree.archivedEmpty": "当前只显示未归档会话",
    "agents.tree.archivedEmptyHint": "在筛选中勾选「显示已归档」即可查看已归档会话。",
    "agents.tree.sort.label": "Agent 排序",
    "agents.tree.sort.btn": "排序",
    "agents.tree.sort.recent": "按最近活跃",
    "agents.tree.sort.title": "按标题",
    "agents.tree.f.empty": "当前筛选下没有 Agent",
    "agents.tree.f.emptyHint": "换一个筛选条件试试",
    "agents.tree.popRole": "角色",
    "agents.tree.popInstance": "实例号",
    "agents.tree.popTask": "任务",
    "agents.tree.popNode": "环节",
    "agents.tree.st.planned": "计划中",
    "agents.tree.noAgents": "本工作区还没有派生的 Agent；启动任务后 L1/L2 会挂在这里",
    "skills.configTitle": "配置 Skill",
    "skills.refTitle": "引用底座 Skill",
    "skills.refHint": "系统 Skill 目录里的 Skill，勾选即引用。",
    "skills.ownTitle": "本主人的 Skill",
    "skills.ownHintGlobal": "Skill 内容随模板保存；复制到工作区后随工作区保存。",
    "skills.ownHintWorkspace": "Skill 内容保存在本工作区，供这里的 Agent 与节点使用。",
    "skills.tagRef": "引用",
    "skills.tagOwn": "专属",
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
    "workflows.templateGroup": "全部",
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
    "skills.noneValue": "无",
    "agents.slugField": "Slug ID",
    "agents.slugPlaceholder": "小写字母、数字或下划线",
    "agents.slugHint": "Slug 是跨模板判重的唯一标志，创建后不可修改；默认按显示名生成。",
    "agents.slugInvalid": "Slug 只能包含小写英文字母、数字和下划线，长度 1–48。",
    "agents.templatePickerTitle": "从模板创建 Agent",
    "agents.templatePickerDesc": "选一个全局 Agent 模板，复制一份到本工作区。",
    "agents.templateEmpty": "还没有可用的全局 Agent 模板。",
    "agents.templateUse": "使用这个模板",
    "workflows.templateIntroTitle": "将引入以下内容",
    "workflows.templateIntroWorkflow": "将引入 1 个工作流：{name}",
    "workflows.templateIntroAgents": "同时引入 {n} 个 Agent：{agents}",
    "workflows.templateIntroNoAgents": "工作区已有全部 Agent，无需新建",
    "workflows.templateConfirm": "确认引入",
    "workflows.templateBack": "返回重选",
    "agents.newFromTemplate": "模板创建",
    "workflows.templateWillCreate": "将新建",
    "workflows.templateReused": "复用已有：{names}",
    "workflows.templateIntroSectionWorkflow": "工作流",
    "workflows.templateIntroSectionAgents": "Agent",
    "workflows.sessionField": "会话",
    "workflows.sessionNew": "＋ 新建会话",
    "workflows.sessionUnassigned": "未选择会话",
    "workflows.sessionReuse": "复用 {name} 的会话",
    "workflows.sessionGroupL1": "任务负责人（{name}）",
    "workflows.sessionsTitle": "会话",
    "workflows.sessionUsedBy": "被 {n} 个节点使用",
    "workflows.sessionDeleteBlocked": "先解绑 {n} 个节点",
    "workflows.sessionL1Fixed": "任务负责人会话固定存在，不可删除",
    "workflows.sessionAgentDeleted": "指派的 Agent 已删除，请重新选择会话",
    "validation.sessions.rule": "会话绑定",
    "validation.session.missing.fail": "节点 {node} 还没有绑定会话",
    "validation.session.unknown.fail": "节点 {node} 引用了不存在的会话 {session}",
    "validation.session.kindMismatch.fail": "节点 {node} 与会话 {session} 的类型不匹配",
    "validation.session.bindAgent.fail": "会话 {session}（agent）必须绑定一个 Agent",
    "validation.session.l1Agent.fail": "任务负责人会话 {session} 不能绑定 Agent",
    "validation.session.l1.fail": "必须恰好有一个 key 为 l1 的任务负责人会话",
    "validation.session.dupKey.fail": "会话 key 在同一版本内必须唯一",
    "workflows.sessionClearedOnType": "节点类型已切换，原会话不再适用，已清空",
    "workflows.inspector.toWorkflowEdit": "编辑整个工作流",
    "workflows.inspector.modelInherit": "默认 · 沿用 L1 Agent",
    "workflows.inspector.ownedGroup": "环节独有",
    "workflows.inspector.refGroup": "引用",
    "workflows.inspector.addSkill": "＋ 添加 Skill",
    "common.change": "更换",
    "workflows.inspector.configSkill": "配置 Skill",
    "workflows.inspector.changeOwner": "更换",
    "skills.configSearchPlaceholder": "搜索 Skill（名称或描述）",
    "agents.groupOwn": "Agents",
    "workflows.manageSessions": "管理会话",
    "workflows.manageSessionsTitle": "管理会话",
    "workflows.manageSessionsDesc": "修改会话名、配置每个会话的默认模型，或删除未被引用的会话。",
    "workflows.sessionColSession": "会话",
    "workflows.sessionColAgent": "Agent",
    "workflows.sessionColModel": "默认模型",
    "workflows.sessionColActions": "操作",
    "workflows.sessionModelInherit": "沿用 Agent",
    "workflows.sessionModelPlaceholder": "搜索模型（留空沿用 Agent）",
    "workflows.sessionModelClear": "恢复沿用 Agent",
    "workflows.sessionModelInvalid": "格式应为 provider/model",
    "validation.session.model.fail": "会话 {session} 的默认模型 {model} 不是 provider/model 形态",
    "workflows.filterChanged": "有变动",
    "workflows.badgeUnpublished": "未发布",
    "workflows.badgeChanged": "有变动",
    "tasks.wizard.stepBasic": "基本信息",
    "tasks.wizard.stepModels": "会话模型",
    "tasks.wizard.next": "下一步",
    "tasks.wizard.prev": "上一步",
    "tasks.wizard.modelsDesc": "已预填工作流默认模型，可为本次任务单独调整各会话的模型；留空表示沿用默认。",
    "tasks.wizard.invalidModel": "请修正格式不合法的模型（需为 provider/model）",
    "tasks.wizard.emptySessions": "该工作流没有可配置的会话。",
    "skills.selectedTitle": "已选 Skill",
    "skills.poolTitle": "可选 Skill",
    "skills.emptySelected": "还没有启用任何 Skill，从左侧勾选引用或点击「上传 Skill」。",
    "skills.removeRef": "取消引用",
    "skills.expand": "展开简介",
    "skills.collapse": "收起简介",
    "common.clear": "清空",
    "skills.tagProject": "项目",
    "inbox.kindLight": "询问",
    "inbox.kindHeavy": "等待",
    "inbox.askCount": "{n} 题待答",
    "inbox.openAsk": "去回答",
    "inbox.openGate": "去确认",
    "dp.recommended": "建议",
    "dp.batchStep": "第 {n} / {total} 题",
    "dp.pickMulti": "选择答案（可多选）",
    "dp.freeTextAsk": "文字回答或补充说明（可选）",
    "dp.prev": "上一题",
    "dp.next": "下一题",
    "dp.submitBatch": "确认提交",
    "dp.batchAnswerNeed": "第 {n} 题还没有答案：请选择选项或填写文字。",
    "dp.batchDone": "已提交，答案已发给 {name}，它会继续工作。",
    "inbox.collapse": "收起",
    "inbox.expand": "展开",
    "inbox.kindBlocked": "受阻",
    "inbox.blockedBy": "{name} 执行受阻",
    "inbox.needsHuman": "需人工处理",
    "inbox.openTask": "去处理",
    "inbox.blockedGeneric": "执行者做不下去了，需要人处理",
    "inbox.blockedExternal": "在等外部条件（接口、依赖或授权），需要人处理",
    "inbox.blockedHuman": "需要人工处理",
    "inbox.waitingOn": "在等你就「{node}」给出结论",
    "dp.blockedTitle": "解除受阻",
    "dp.resolveSubmit": "确认解除",
    "dp.resolved": "已解除",
    "dp.batchAnsweredElsewhere": "这组提问已经在别处回答过了，已为你同步最新状态。",
    "dp.resolveGone": "这个环节已经不在受阻状态。",
    "dp.resolveNote": "补充说明（可选）",
    "dp.resolveResume": "已就绪，继续",
    "dp.resolveResumeDesc": "外部条件已满足（接口、依赖、授权…），让原来的执行者接着做这一步。",
    "dp.resolveRespawn": "派生新会话接手",
    "dp.resolveRespawnDesc": "放弃当前反复崩溃的执行会话，由同一个 Agent 新开一个会话从头接手这一步。旧会话的上下文不再沿用。",
    "dp.resolveReassign": "换人重做",
    "dp.resolveReassignDesc": "这一步换一个 Agent 从头做。只能选这个任务里已经有会话的 Agent。",
    "dp.resolveSkip": "跳过这一步",
    "dp.resolveSkipDesc": "判定这一步可以不做：按「已处理」记录并继续后面的流程。会留痕说明是人工跳过的。",
    "dp.resolveTerminate": "终止任务",
    "dp.resolveTerminateDesc": "不做了，结束整个任务。之后的步骤都不会再执行。",
    "dp.pickAgent": "改派给：",
    "dp.noReassignable": "没有可改派的 Agent——这个任务里没有其他带会话的 Agent。",
    "inbox.ignore": "忽略",
    "inbox.ignoreTip": "在聊天里已经聊过、Agent 却没有记录时用：这组问题按「人工忽略」关闭，并通知 Agent 不要再问。",
    "inbox.ignoredNote": "已在聊天中沟通，无需再答",
    "dp.ignoreConfirmTitle": "确认忽略这组提问？",
    "dp.ignoreConfirmBody": "{name} 提的这 {n} 个问题将全部按「人工忽略」关闭，不再等待你作答。{name} 会收到「用户已忽略」的通知，并被明确告知不要再追问这组问题，它会按自己的判断继续往下做。\n\n适用场景：你已经和 {name} 在聊天里把这件事聊清楚了，但它没有记录。如果你只是暂时不想答，请用「稍后再说」。",
    "dp.ignoreNoteLabel": "补充说明（可选，会一并告诉 {name}）",
    "dp.ignoreConfirm": "确认忽略",
    "dp.ignoreCancel": "返回作答",
    "dp.ignoredDone": "已忽略 {name} 的 {n} 个问题，并已通知 {name}。",
    "canvas.nodeStatus.ready": "待领取",
    "canvas.nodeStatus.awaiting": "待确认",
    "canvas.nodeStatus.stuck": "受阻",
    "canvas.nodeStatus.unexecuted": "未执行",
    "canvas.nodeStatus.paused": "已暂停",
    "agents.tree.st.failed": "失败",
    "attention.awaitingConfirm": "待你确认",
    "attention.needsHandling": "待你处理",
    "attention.askPending": "等你回答",
    "attention.reworkLimit": "打回超限",
    "attention.ownerUnavailable": "负责人不可用",
    "task.pausePhase.draining": "收尾中",
    "task.pausePhase.paused": "已暂停",
    "task.outcome.success": "成功",
    "task.outcome.cancel": "取消",
    "task.outcome.abort": "中止",
    "agents.chat.open": "开启对话",
    "agents.chat.drawerLabel": "与 {name} 直接对话",
    "agents.chat.promptTitle": "系统提示词",
    "agents.chat.promptEmpty": "这个 Agent 还没有系统提示词。",
    "agents.chat.previewFailed": "提示词与 Skill 读取失败；不影响开启对话。",
    "agents.chat.skillsTitle": "Skills",
    "agents.chat.skillsEmpty": "这个 Agent 还没有挂 Skill。",
    "agents.chat.expand": "展开",
    "agents.chat.collapse": "收起",
    "agents.chat.effortLabel": "思考强度",
    "agents.chat.effortTitle": "该模型声明的思考强度；默认＝适配器默认值",
    "agents.chat.effortDefault": "默认",
    "agents.tree.chatTag": "对话",
    "agents.tree.popKind": "类型",
    "agents.tree.popSession": "会话名",
    "agents.tree.popAgent": "Agent"
  },
  en: {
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
    "pipeline.viewList": "List",
    "pipeline.viewPipeline": "Board",
    "pipeline.viewLabel": "Task view",
    "pipeline.workflowLabel": "Board workflow",
    "pipeline.workflowNone": "No workflow to show",
    "pipeline.workflowNoneHint": "The board view only shows tasks linked to a workflow. Create a task or clear the filters and come back.",
    "pipeline.workflowEmpty": "This workflow has no tasks under the current filters",
    "pipeline.optional": "Optional",
    "pipeline.rework": "Rework",
    "pipeline.other": "Other",
    "pipeline.otherTitle": "Node not in the current published version",
    "pipeline.emptyColumn": "No tasks",
    "pipeline.attentionTitle": "{n} attention flags",
    "pipeline.ungrouped": "{n} tasks without a workflow are not shown on the board",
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
    "canvas.nodeStatus.done": "Completed",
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
    "tasks.cycleField": "Cycle",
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
    "agents.chat.start": "Chat",
    "agents.chat.starting": "Opening…",
    "agents.chat.group": "Direct chat with {name}",
    "agents.chat.modelLabel": "Chat model for {name}",
    "agents.chat.modelTitle": "Model used for direct chats; your pick is remembered per Agent. Default follows the host default model.",
    "agents.chat.modelDefault": "Default",
    "agents.chat.hint": "Chat with this Agent directly, without a task; it loads its own Skills as needed.",
    "agents.chat.openFailed": "The session was created but could not be opened: find “{name}” in the session list.",
    "agents.chat.recent": "Recent chats",
    "agents.chat.recentEmpty": "No direct chats yet.",
    "agents.chat.openSession": "Open this session",
    "agents.chat.agentGone": "Agent deleted",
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
    "workflows.groupOwn": "Workflows",
    "workflows.newShared": "New shared workflow",
    "workflows.new": "New workflow",
    "workflows.newBlank": "Blank workflow",
    "workflows.newFromTemplate": "From template",
    "workflows.templatePickerTitle": "Create from a template",
    "workflows.templatePickerDesc": "Pick a global template; it is copied into this workspace and becomes fully editable.",
    "workflows.templateEmpty": "No global templates yet.",
    "workflows.templateUse": "Use this template",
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
    "gate.approve": "Approve",
    "gate.rework": "Rework",
    "gate.abort": "Abort",
    "empty.noData": "No data",
    "empty.tree": "No agents running",
    "empty.treeHint": "L1/L2 agents appear here once the task starts",
    "empty.tasksRunning": "No running tasks",
    "empty.tasksRunningHint": "Switch to “All” to see the rest.",
    "empty.tasksAll": "No tasks yet",
    "empty.tasksAllHint": "Publish a workflow version, then create a task.",
    "empty.workflows": "No workflows yet",
    "empty.workflowsOwn": "No workflows yet — create one above or start from a template",
    "empty.workflowsSwHint": "Create a global template first; copy it into a workspace to edit.",
    "empty.workflowsWwHint": "Define nodes, assignments, and rework rules; publish a version to create tasks.",
    "empty.workflowsGlobal": "No shared workflows yet",
    "empty.workflowsGlobalHint": "Create a workflow on the global settings page, then copy it here to edit.",
    "empty.workflowSearch": "No matching workflows",
    "empty.workflowSearchHint": "Try another keyword or clear the filter.",
    "empty.preview": "Select a workflow above to preview",
    "empty.previewHint": "Click a card to update the preview, then choose Edit to open the editor.",
    "empty.agentsOwn": "No agents yet — create one above or start from a template",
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
    "tasks.zen": "Focus",
    "tasks.zenMode.focus": "Follow up",
    "tasks.zenMode.todo": "To do",
    "tasks.filter.keepOne": "Keep at least one status",
    "tasks.filter.selectAll": "Select all",
    "tasks.filter.statusTitle": "Filter by status (multi-select)",
    "tasks.filter.statusN": "Status · {n}",
    "tasks.filter.status": "Status",
    "task.status.terminated": "Terminated",
    "task.status.completed": "Completed",
    "task.status.paused": "Paused",
    "task.status.running": "Running",
    "task.status.not_started": "Not started",
    "tasks.searchPlaceholder": "Search title, ID, or workflow",
    "tasks.emptyFilter": "No matching tasks",
    "tasks.emptyFilterHint": "Try another keyword or clear the filters.",
    "tasks.emptyFocus": "Nothing needs you right now",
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
    "tasks.zenHintTitle": "Click to cycle Off → To do → Follow up. To do: the Status selection shows only not started, running and paused tasks (the two controls are linked). Follow up: only tasks with an attention flag; the Status selection is locked while it is on.",
    "tasks.filter.lockedHint": "Status cannot be changed while Focus · Follow up is on",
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
    "dp.verdictEmpty": "The executor did not record a conclusion. Check its delivery against the node's requirements before deciding.",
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
    "agents.tree.lastActive": "Last active {t}",
    "agents.tree.tier": "Tier {t}",
    "agents.tree.st.running": "Running",
    "agents.tree.st.idle": "Idle",
    "agents.tree.st.completed": "Completed",
    "agents.tree.noActivity": "No activity yet",
    "agents.tree.popLastActive": "Last active",
    "agents.tree.f.status": "Status",
    "agents.tree.f.all": "All",
    "agents.tree.f.btn": "Filter",
    "agents.tree.f.showClosed": "Show sessions of completed tasks",
    "agents.tree.f.showArchived": "Show archived",
    "agents.tree.archive": "Archive",
    "agents.tree.unarchive": "Unarchive",
    "agents.tree.archivedBadge": "Archived",
    "agents.tree.archivedEmpty": "Only unarchived sessions are shown",
    "agents.tree.archivedEmptyHint": "Check “Show archived” in the filter to see archived sessions.",
    "agents.tree.sort.label": "Agent sort",
    "agents.tree.sort.btn": "Sort",
    "agents.tree.sort.recent": "By recent",
    "agents.tree.sort.title": "By title",
    "agents.tree.f.empty": "No agents match the filters",
    "agents.tree.f.emptyHint": "Try another filter",
    "agents.tree.popRole": "Role",
    "agents.tree.popInstance": "Instance",
    "agents.tree.popTask": "Task",
    "agents.tree.popNode": "Node",
    "agents.tree.st.planned": "Planned",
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
    "workflows.templateGroup": "All",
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
    "skills.noneValue": "None",
    "agents.slugField": "Slug ID",
    "agents.slugPlaceholder": "lowercase letters, digits or underscores",
    "agents.slugHint": "The slug is the cross-template identity and cannot be changed after creation; it is derived from the display name by default.",
    "agents.slugInvalid": "Slug may only contain lowercase letters, digits and underscores, length 1–48.",
    "agents.templatePickerTitle": "Create Agent from template",
    "agents.templatePickerDesc": "Pick a global Agent template and copy it into this workspace.",
    "agents.templateEmpty": "No global Agent templates yet.",
    "agents.templateUse": "Use this template",
    "workflows.templateIntroTitle": "About to import",
    "workflows.templateIntroWorkflow": "Importing 1 workflow: {name}",
    "workflows.templateIntroAgents": "Also importing {n} Agents: {agents}",
    "workflows.templateIntroNoAgents": "All Agents already exist in this workspace, nothing to create",
    "workflows.templateConfirm": "Import",
    "workflows.templateBack": "Back to picking",
    "agents.newFromTemplate": "From template",
    "workflows.templateWillCreate": "New",
    "workflows.templateReused": "Reusing existing: {names}",
    "workflows.templateIntroSectionWorkflow": "Workflow",
    "workflows.templateIntroSectionAgents": "Agents",
    "workflows.sessionField": "Session",
    "workflows.sessionNew": "＋ New session",
    "workflows.sessionUnassigned": "No session picked",
    "workflows.sessionReuse": "Reusing session {name}",
    "workflows.sessionGroupL1": "Task owner ({name})",
    "workflows.sessionsTitle": "Sessions",
    "workflows.sessionUsedBy": "used by {n} nodes",
    "workflows.sessionDeleteBlocked": "unbind {n} nodes first",
    "workflows.sessionL1Fixed": "The task-owner session is built-in and cannot be deleted",
    "workflows.sessionAgentDeleted": "The assigned agent was deleted, pick a session again",
    "validation.sessions.rule": "Sessions",
    "validation.session.missing.fail": "Node {node} has no session bound",
    "validation.session.unknown.fail": "Node {node} references unknown session {session}",
    "validation.session.kindMismatch.fail": "Node {node} does not match session {session} kind",
    "validation.session.bindAgent.fail": "Session {session} (agent) must bind an agent",
    "validation.session.l1Agent.fail": "Owner session {session} must not bind an agent",
    "validation.session.l1.fail": "Exactly one task-owner session with key l1 is required",
    "validation.session.dupKey.fail": "Session keys must be unique within a version",
    "workflows.sessionClearedOnType": "Node kind changed; the previous session no longer applies and was cleared",
    "workflows.inspector.toWorkflowEdit": "Edit whole workflow",
    "workflows.inspector.modelInherit": "Default · inherits L1 agent",
    "workflows.inspector.ownedGroup": "Node-owned",
    "workflows.inspector.refGroup": "Referenced",
    "workflows.inspector.addSkill": "＋ Add Skill",
    "common.change": "Change",
    "workflows.inspector.configSkill": "Configure Skill",
    "workflows.inspector.changeOwner": "Change",
    "skills.configSearchPlaceholder": "Search Skills (name or description)",
    "agents.groupOwn": "Agents",
    "workflows.manageSessions": "Manage sessions",
    "workflows.manageSessionsTitle": "Manage sessions",
    "workflows.manageSessionsDesc": "Rename sessions, configure each session's default model, or delete unused sessions.",
    "workflows.sessionColSession": "Session",
    "workflows.sessionColAgent": "Agent",
    "workflows.sessionColModel": "Default model",
    "workflows.sessionColActions": "Actions",
    "workflows.sessionModelInherit": "Inherit Agent",
    "workflows.sessionModelPlaceholder": "Search model (empty inherits Agent)",
    "workflows.sessionModelClear": "Reset to inherit Agent",
    "workflows.sessionModelInvalid": "Format must be provider/model",
    "validation.session.model.fail": "Session {session} model {model} must be in provider/model format",
    "workflows.filterChanged": "Changed",
    "workflows.badgeUnpublished": "Unpublished",
    "workflows.badgeChanged": "Changed",
    "tasks.wizard.stepBasic": "Basic info",
    "tasks.wizard.stepModels": "Session models",
    "tasks.wizard.next": "Next",
    "tasks.wizard.prev": "Back",
    "tasks.wizard.modelsDesc": "Pre-filled with workflow session defaults. Adjust per-session models for this task, or leave blank to inherit default.",
    "tasks.wizard.invalidModel": "Fix invalid model format (expected provider/model)",
    "tasks.wizard.emptySessions": "No configurable sessions in this workflow.",
    "skills.selectedTitle": "Selected Skills",
    "skills.poolTitle": "Available Skills",
    "skills.emptySelected": "No skills selected yet. Check from the left pool or click Upload skill.",
    "skills.removeRef": "Remove reference",
    "skills.expand": "Expand description",
    "skills.collapse": "Collapse description",
    "common.clear": "Clear",
    "skills.tagProject": "Project",
    "inbox.kindLight": "Ask",
    "inbox.kindHeavy": "Waiting",
    "inbox.askCount": "{n} to answer",
    "inbox.openAsk": "Answer",
    "inbox.openGate": "Confirm",
    "dp.recommended": "Suggested",
    "dp.batchStep": "Question {n} of {total}",
    "dp.pickMulti": "Choose answers (multiple allowed)",
    "dp.freeTextAsk": "Type an answer or add a note (optional)",
    "dp.prev": "Previous",
    "dp.next": "Next",
    "dp.submitBatch": "Confirm & submit",
    "dp.batchAnswerNeed": "Question {n} has no answer yet: pick an option or type text.",
    "dp.batchDone": "Submitted. Answers were sent to {name}; it will continue.",
    "inbox.collapse": "Collapse",
    "inbox.expand": "Expand",
    "inbox.kindBlocked": "Blocked",
    "inbox.blockedBy": "Blocked on {name}",
    "inbox.needsHuman": "Needs a human",
    "inbox.openTask": "Resolve",
    "inbox.blockedGeneric": "The executor could not continue; needs a human",
    "inbox.blockedExternal": "Waiting on something external (API, dependency or approval); needs a human",
    "inbox.blockedHuman": "Needs a human",
    "inbox.waitingOn": "Waiting for your verdict on “{node}”",
    "dp.blockedTitle": "Resolve blocked node",
    "dp.resolveSubmit": "Resolve",
    "dp.resolved": "Resolved",
    "dp.batchAnsweredElsewhere": "This question batch was already answered elsewhere; the latest state has been loaded.",
    "dp.resolveGone": "This node is no longer blocked.",
    "dp.resolveNote": "Add a note (optional)",
    "dp.resolveResume": "Ready — continue",
    "dp.resolveResumeDesc": "The external condition is now met (API, dependency, approval…). The same executor picks up where it left off.",
    "dp.resolveRespawn": "Spawn a new session",
    "dp.resolveRespawnDesc": "Give up the executor session that kept crashing; the same Agent starts a fresh session for this step from the beginning. The old session's context is not carried over.",
    "dp.resolveReassign": "Reassign",
    "dp.resolveReassignDesc": "A different Agent redoes this step from the beginning. Only Agents that already have a session in this task can be chosen.",
    "dp.resolveSkip": "Skip this step",
    "dp.resolveSkipDesc": "Decide this step is not needed: it is recorded as handled and the flow continues. A note records that a human skipped it.",
    "dp.resolveTerminate": "Terminate task",
    "dp.resolveTerminateDesc": "Stop here and end the whole task. No later step will run.",
    "dp.pickAgent": "Reassign to:",
    "dp.noReassignable": "No Agent to reassign to — this task has no other Agent with a session.",
    "inbox.ignore": "Ignore",
    "inbox.ignoreTip": "Use when you already settled this in chat but the Agent never recorded it: the group is closed as ignored and the Agent is told not to ask again.",
    "inbox.ignoredNote": "Already settled in chat; no answer needed",
    "dp.ignoreConfirmTitle": "Ignore this question group?",
    "dp.ignoreConfirmBody": `{name}'s {n} question(s) will be closed as ignored and will no longer wait for an answer. {name} is told that the user ignored them and must not ask again; it continues at its own judgement.

Use this when you already settled this with {name} in chat but it was never recorded. If you just want to answer later, use "Later" instead.`,
    "dp.ignoreNoteLabel": "Note (optional, also sent to {name})",
    "dp.ignoreConfirm": "Ignore",
    "dp.ignoreCancel": "Back to answering",
    "dp.ignoredDone": "Ignored {n} question(s) from {name}; {name} has been told.",
    "canvas.nodeStatus.ready": "Ready to claim",
    "canvas.nodeStatus.awaiting": "Awaiting confirmation",
    "canvas.nodeStatus.stuck": "Blocked",
    "canvas.nodeStatus.unexecuted": "Not executed",
    "canvas.nodeStatus.paused": "Paused",
    "agents.tree.st.failed": "Failed",
    "attention.awaitingConfirm": "Needs your confirmation",
    "attention.needsHandling": "Needs your attention",
    "attention.askPending": "Awaiting your answer",
    "attention.reworkLimit": "Rework limit exceeded",
    "attention.ownerUnavailable": "Owner unavailable",
    "task.pausePhase.draining": "Finishing up",
    "task.pausePhase.paused": "Paused",
    "task.outcome.success": "Succeeded",
    "task.outcome.cancel": "Cancelled",
    "task.outcome.abort": "Aborted",
    "agents.chat.open": "Start chat",
    "agents.chat.drawerLabel": "Direct chat with {name}",
    "agents.chat.promptTitle": "System prompt",
    "agents.chat.promptEmpty": "This Agent has no system prompt yet.",
    "agents.chat.previewFailed": "Could not read the prompt or Skills; starting a chat still works.",
    "agents.chat.skillsTitle": "Skills",
    "agents.chat.skillsEmpty": "This Agent has no Skills attached.",
    "agents.chat.expand": "Expand",
    "agents.chat.collapse": "Collapse",
    "agents.chat.effortLabel": "Thinking effort",
    "agents.chat.effortTitle": "Thinking effort declared by this model; Default means the adapter default",
    "agents.chat.effortDefault": "Default",
    "agents.tree.chatTag": "Chat",
    "agents.tree.popKind": "Type",
    "agents.tree.popSession": "Session name",
    "agents.tree.popAgent": "Agent"
  }
};

// src/client/store/prefs.tsx
var PL_LANG_KEY = "piline.lang";
var PL_LANGS = ["zh", "en"];
var PL_THEME_KEY = "piline.theme";
var PL_THEME_MODES = ["auto", "light", "dark"];
var PL_TREE_UI_KEY = "piline.agentTree.ui.v1";
var PL_WT_PREFS_PREFIX = "piline.wt.";
var PL_DRAWER_W_KEY = "piline.drawerWidth";
var PL_DRAWER_TAB_KEY = "piline.drawerTab";
var PL_WS_SORT_KEY = "piline.wsSort";
var PL_DRAWER_W = { min: 560, max: 960, def: 720 };
var readRaw = (key) => {
  try {
    return String(localStorage.getItem(key) || "");
  } catch {
    return "";
  }
};
var writeRaw = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.warn("[piline] prefs best-effort step failed:", e?.message || e);
  }
};
var pick = (raw, allowed, fallback) => allowed.includes(raw) ? raw : fallback;
var loadJson = (key, fallback = {}) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : fallback;
  } catch {
    return fallback;
  }
};
var saveJson = (key, value) => writeRaw(key, JSON.stringify(value));
function loadLang() {
  try {
    const v = readRaw(PL_LANG_KEY);
    return PL_LANGS.includes(v) ? v : "zh";
  } catch {
    return "zh";
  }
}
var saveLang = (lang) => writeRaw(PL_LANG_KEY, pick(lang, PL_LANGS, "zh"));
var loadThemeMode = () => pick(readRaw(PL_THEME_KEY), PL_THEME_MODES, "auto");
var saveThemeMode = (mode) => writeRaw(PL_THEME_KEY, pick(mode, PL_THEME_MODES, "auto"));
var loadTreeUi = () => {
  const v = loadJson(PL_TREE_UI_KEY, null);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
};
var saveTreeUi = (patch) => saveJson(PL_TREE_UI_KEY, { ...loadTreeUi(), ...patch });
var DRAWER_TABS = ["b", "c", "d"];
var loadDrawerWidth = () => {
  const v = Number(readRaw(PL_DRAWER_W_KEY));
  return Number.isFinite(v) && v > 0 ? Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, v)) : PL_DRAWER_W.def;
};
var loadDrawerTab = () => pick(readRaw(PL_DRAWER_TAB_KEY), DRAWER_TABS, "b");
var saveDrawerWidth = (width) => writeRaw(PL_DRAWER_W_KEY, String(Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, Math.round(Number(width) || PL_DRAWER_W.def)))));
var saveDrawerTab = (tab) => {
  if (DRAWER_TABS.includes(tab)) writeRaw(PL_DRAWER_TAB_KEY, tab);
};
var WS_SORTS = ["name", "size", "time"];
var loadWsSort = () => pick(readRaw(PL_WS_SORT_KEY), WS_SORTS, "name");
var saveWsSort = (v) => writeRaw(PL_WS_SORT_KEY, pick(v, WS_SORTS, "name"));
var wtKey = (k) => {
  const s = String(k || "default");
  return s.startsWith(PL_WT_PREFS_PREFIX) ? s : PL_WT_PREFS_PREFIX + s;
};
var loadWtPrefs = (k) => loadJson(wtKey(k), {});
var saveWtPrefs = (k, value) => saveJson(wtKey(k), value);

// src/client/components/icon-base.tsx
var import_react = __toESM(require_react(), 1);
var Svg = ({ size = 14, viewBox = "0 0 14 14", className, style, strokeWidth = 1.6, fill = "none", stroke = "currentColor", children }) => /* @__PURE__ */ import_react.default.createElement(
  "svg",
  {
    width: size,
    height: size,
    viewBox,
    fill,
    stroke,
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    style: { width: size, height: size, display: "block", flex: "none", ...style },
    "aria-hidden": "true",
    focusable: "false"
  },
  children
);
var S = (d) => /* @__PURE__ */ import_react.default.createElement("path", { d });
var PATH_ICONS = {
  lang: { viewBox: "0 0 14 14", paths: ["M1.5 7h11M2.7 4.1h8.6M2.7 9.9h8.6"] },
  back: { viewBox: "0 0 16 16", paths: ["M10 3 L5 8 L10 13"] },
  folder: { viewBox: "0 0 16 16", paths: ["M1.6 12.4V3.5h3.9l1.5 1.7h5.3a1 1 0 0 1 1 1v6.2a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1Z"], strokeWidth: 1.25 },
  folderOpen: { viewBox: "0 0 16 16", paths: ["M6 14l1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"], strokeWidth: 2.1, scale: 0.6667 },
  chevron: { viewBox: "0 0 12 12", paths: ["M4.2 2.6 8.4 6l-4.2 3.4"], strokeWidth: 1.4 },
  fold: { viewBox: "0 0 12 12", paths: ["M3.9 2.2 9.4 6l-5.5 3.8z"], fill: "currentColor", stroke: "none" },
  sun: { viewBox: "0 0 14 14", paths: ["M7 1.2v1.5M7 11.3v1.5M1.2 7h1.5M11.3 7h1.5M2.9 2.9l1.1 1.1M10 10l1.1 1.1M11.1 2.9L10 4M4 10l-1.1 1.1"] },
  moon: { viewBox: "0 0 14 14", paths: ["M11 2.6A6 6 0 1 0 13.4 11A5 5 0 0 1 11 2.6"] },
  chevronsOpen: { viewBox: "0 0 24 24", paths: ["m7 9 5-6 5 6", "m7 15 5 6 5-6"], strokeWidth: 2.2 },
  chevronsClose: { viewBox: "0 0 24 24", paths: ["m7 3 5 6 5-6", "m7 21 5-6 5 6"], strokeWidth: 2.2 },
  kindAgent: { viewBox: "0 0 16 16", paths: ["M4.5 4.5h7v7h-7zM2.5 6.5h2M11.5 6.5h2M2.5 9.5h2M11.5 9.5h2M6.5 2.5v2M9.5 2.5v2M6.5 11.5v2M9.5 11.5v2"], strokeWidth: 1.4 },
  kindHuman: { viewBox: "0 0 16 16", paths: ["M8 3a2.4 2.4 0 1 1 0 4.8A2.4 2.4 0 0 1 8 3zM3.5 13c.6-2.6 2.4-4 4.5-4 .6 0 1.2.1 1.7.3"], strokeWidth: 1.4 },
  funnel: { viewBox: "0 0 14 14", paths: ["M1.6 2.4h10.8L8.5 7.3v4.5L5.5 9.6V7.3z"], strokeWidth: 1.3 },
  sort: { viewBox: "0 0 14 14", paths: ["M2.2 3.6h9.6M2.2 7h6.4M2.2 10.4h3.2"], strokeWidth: 1.3 },
  kindCollab: { viewBox: "0 0 16 16", paths: ["M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5"], strokeWidth: 1.4 },
  archive: { viewBox: "0 0 14 14", paths: ["M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM5.6 7.8h2.8"], strokeWidth: 1.25 },
  unarchive: { viewBox: "0 0 14 14", paths: ["M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM7 10.9V7.9M5.4 9.5 7 7.9l1.6 1.6"], strokeWidth: 1.25 }
};
function PathIcon({ name, size = 14, className, style }) {
  const { viewBox, paths, strokeWidth, fill, stroke, scale } = PATH_ICONS[name], body = paths.map(S);
  return /* @__PURE__ */ import_react.default.createElement(Svg, { size, viewBox, className, style, strokeWidth, fill, stroke }, scale ? /* @__PURE__ */ import_react.default.createElement("g", { transform: `scale(${scale})` }, body) : body);
}
var LangIcon = () => /* @__PURE__ */ import_react.default.createElement(Svg, null, /* @__PURE__ */ import_react.default.createElement("circle", { cx: 7, cy: 7, r: 5.5 }), /* @__PURE__ */ import_react.default.createElement("ellipse", { cx: 7, cy: 7, rx: 2.5, ry: 5.5 }), PATH_ICONS.lang.paths.map(S));

// src/client/i18n/index.tsx
var DICT = i18n_dictionary_v1_default;
var ZH_TO_KEY = {};
for (const [k, v] of Object.entries(DICT.zh)) if (!ZH_TO_KEY[v]) ZH_TO_KEY[v] = k;
var LANG_BUTTON_PARTS = String(DICT.zh["lang.button"] || "").split(" / ");
var EVENT_LABEL_KEYS = {
  "node.ready": "events.nodeReady",
  "node.complete": "events.nodeComplete",
  "node.block": "events.nodeBlock",
  "node.blocked": "events.nodeBlocked",
  "node.claim": "events.nodeClaim",
  "node.progress": "events.nodeProgress",
  "node.reject": "events.nodeReject",
  "node.rework": "events.nodeRework",
  "task.create": "events.taskCreate",
  "task.start": "events.taskStart",
  "task.complete": "events.taskComplete",
  "task.terminate": "events.taskTerminate",
  "task.terminated": "events.taskTerminated",
  "task.update": "events.taskUpdate",
  "task.pause": "events.taskPause",
  "task.resume": "events.taskResume",
  "task.resumed": "events.taskResumed",
  "task.rework": "events.taskRework",
  "task.archive": "events.taskArchive"
};
var EVENT_LABEL = {
  "node.complete": "gate.approve",
  "node.rework": "gate.reworked",
  "task.rework": "gate.reworked",
  "task.terminate": "gate.abort",
  "task.terminated": "gate.abort"
};
var ERROR_CODE_KEY = {
  "graph/name": "validation.requiredField",
  "agent/name": "validation.requiredField",
  "graph/not-found": "error.notFound",
  "version/not-found": "error.notFound",
  "task/not-found": "error.notFound",
  "node/not-found": "error.notFound",
  "agent/not-found": "error.notFound",
  "version/published": "error.versionPublished",
  "graph/unpublished": "error.notPublished",
  "graph/edge": "error.graphInvalid",
  "import/edge": "error.graphInvalid",
  "import/endpoints": "error.graphInvalid",
  "import/key": "error.graphInvalid",
  "import/nodes": "error.graphInvalid",
  "import/format": "error.graphInvalid",
  "graph/assignment": "error.assignment",
  "actor/role": "error.assignment",
  "task/closed": "error.stateConflict",
  "plugin/closed": "error.stateConflict",
  "node/done": "error.stateConflict",
  "node/human-gate": "error.stateConflict",
  "task/invalid": "error.actionUnsupported",
  "action/missing": "error.actionUnsupported",
  "action/unknown": "error.actionUnsupported",
  "workspace/session": "error.session",
  "bind/unknown-child": "error.session"
};
var PROC = globalThis.process;
var WARN_ENABLED = !PROC?.env || PROC.env.NODE_ENV !== "production";
var warned = /* @__PURE__ */ new Set();
var warn = (what, detail) => {
  if (!WARN_ENABLED || warned.has(what + ":" + detail)) return;
  warned.add(what + ":" + detail);
  try {
    console.warn("[piline:i18n] " + what, detail);
  } catch {
  }
};
var langStore = { lang: loadLang(), listeners: /* @__PURE__ */ new Set() };
function tr(keyOrZh, vars) {
  const src = typeof keyOrZh === "string" ? keyOrZh : String(keyOrZh ?? "");
  const key = Object.prototype.hasOwnProperty.call(DICT.zh, src) ? src : ZH_TO_KEY[src];
  let tpl;
  if (key) tpl = (langStore.lang === "en" ? DICT.en : DICT.zh)[key] || DICT.zh[key] || key;
  else {
    warn("missing key", src);
    tpl = src;
  }
  if (!vars) return tpl;
  return String(tpl).replace(/\{([a-zA-Z]+)\}/g, (m, name) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
    warn("missing placeholder", name + " @ " + (key || src));
    return m;
  });
}
function errText(error, code) {
  const isObj2 = error !== null && typeof error === "object";
  const msg = isObj2 ? error.message ?? error.error ?? "" : error;
  const resolvedCode = code ?? (isObj2 ? error.code : void 0);
  const key = resolvedCode ? ERROR_CODE_KEY[String(resolvedCode)] : "";
  const text2 = msg == null ? "" : String(msg);
  if (!key) return text2;
  if (key === "validation.requiredField") return tr(key, { field: String(resolvedCode) === "graph/name" ? tr("workflows.nameField") : tr("agents.nameField") });
  if (key === "error.graphInvalid" || key === "error.assignment") return tr(key, { message: text2 });
  return tr(key);
}
var eventCodeLabel = (code) => {
  const key = EVENT_LABEL_KEYS[String(code || "")];
  return key ? { known: true, label: tr(key) } : { known: false, label: String(code || "") };
};
function formatLocaleDateTime(ms) {
  if (ms == null || ms === "") return "";
  const d = ms instanceof Date ? ms : new Date(ms);
  if (isNaN(d.getTime())) return "";
  try {
    return d.toLocaleString(langStore.lang === "en" ? "en-US" : "zh-CN");
  } catch {
    return d.toLocaleString();
  }
}
var langAttr = () => langStore.lang === "en" ? "en" : "zh-CN";
function setLang(next) {
  const v = PL_LANGS.includes(next) ? next : "zh";
  if (v !== langStore.lang) {
    langStore.lang = v;
    saveLang(v);
  }
  try {
    for (const el of Array.from(document.querySelectorAll(".pl-root, .pl-overlay-host"))) el.setAttribute("lang", langAttr());
  } catch {
  }
  for (const fn2 of Array.from(langStore.listeners)) {
    try {
      fn2();
    } catch {
    }
  }
  return v;
}
function useLang() {
  const [, force] = (0, import_react2.useState)(0);
  (0, import_react2.useEffect)(() => {
    const fn2 = () => force((x2) => x2 + 1);
    langStore.listeners.add(fn2);
    return () => {
      langStore.listeners.delete(fn2);
    };
  }, []);
  return langStore.lang;
}
var h = import_react2.default.createElement;
function LangButton() {
  const lang = useLang();
  const seg = (part, on2) => h("span", { className: "seg " + part + (on2 ? " on" : ""), "aria-hidden": true }, part === "zh" ? LANG_BUTTON_PARTS[0] || "" : LANG_BUTTON_PARTS[1] || "");
  return h(
    "button",
    { type: "button", className: "pl-lang-btn", "data-lang": lang, title: tr("lang.switchAria"), "aria-label": tr("lang.switchAria"), onClick: () => setLang(langStore.lang === "zh" ? "en" : "zh") },
    h(LangIcon),
    seg("zh", lang === "zh"),
    h("span", { className: "sep", "aria-hidden": true }, "/"),
    seg("en", lang === "en")
  );
}

// src/client/store/theme.tsx
var import_react3 = __toESM(require_react(), 1);
var h2 = import_react3.default.createElement;
var systemPrefersDark = () => {
  try {
    return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
};
var resolveThemeMode = (mode) => mode === "light" || mode === "dark" ? mode : systemPrefersDark() ? "dark" : "light";
var paintAndNotify = () => {
  try {
    for (const el of Array.from(document.querySelectorAll("[data-pl-theme]"))) el.setAttribute("data-pl-theme", themeStore.resolved);
  } catch (e) {
    console.warn("[piline] theme best-effort step failed:", e?.message || e);
  }
  for (const fn2 of Array.from(themeStore.listeners)) {
    try {
      fn2();
    } catch {
    }
  }
};
var themeStore = { mode: loadThemeMode(), resolved: "light", listeners: /* @__PURE__ */ new Set() };
themeStore.resolved = resolveThemeMode(themeStore.mode);
function setPluginTheme(mode) {
  themeStore.mode = PL_THEME_MODES.includes(mode) ? mode : "auto";
  themeStore.resolved = resolveThemeMode(themeStore.mode);
  saveThemeMode(themeStore.mode);
  paintAndNotify();
  return themeStore.mode;
}
var cyclePluginTheme = () => setPluginTheme(PL_THEME_MODES[(PL_THEME_MODES.indexOf(themeStore.mode) + 1) % PL_THEME_MODES.length]);
function usePluginTheme() {
  const [, force] = (0, import_react3.useState)(0);
  (0, import_react3.useEffect)(() => {
    const fn2 = () => force((x2) => x2 + 1);
    themeStore.listeners.add(fn2);
    return () => {
      themeStore.listeners.delete(fn2);
    };
  }, []);
  return themeStore;
}
function syncHostTheme() {
  themeStore.mode = loadThemeMode();
  themeStore.resolved = resolveThemeMode(themeStore.mode);
  paintAndNotify();
  const onSystemTheme = () => {
    if (themeStore.mode !== "auto") return;
    const next = resolveThemeMode("auto");
    if (next !== themeStore.resolved) {
      themeStore.resolved = next;
      paintAndNotify();
    }
  };
  let mql = null;
  try {
    if (typeof matchMedia === "function") {
      mql = matchMedia("(prefers-color-scheme: dark)");
      mql?.addEventListener?.("change", onSystemTheme);
    }
  } catch {
    mql = null;
  }
  try {
    window.__pilineTheme = themeStore;
  } catch {
  }
  return () => {
    try {
      mql?.removeEventListener?.("change", onSystemTheme);
    } catch {
    }
  };
}
function PlRoot({ className, domRef, children }) {
  const theme = usePluginTheme();
  useLang();
  const localRef = (0, import_react3.useRef)(null), hostRef = domRef || localRef;
  const [narrow, setNarrow] = (0, import_react3.useState)(false);
  (0, import_react3.useEffect)(() => {
    const el = hostRef.current;
    if (!el) return;
    const apply3 = () => setNarrow(el.clientWidth < 620);
    apply3();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", apply3);
      return () => window.removeEventListener("resize", apply3);
    }
    const ro = new ResizeObserver(apply3);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return h2("div", { ref: hostRef, className: (className || "pl-root") + (narrow ? " narrow" : ""), "data-pl-theme": theme.resolved, lang: langAttr() }, children);
}

// src/client/store/piline-store.tsx
var import_react4 = __toESM(require_react(), 1);

// src/shared/contracts.ts
var TASK_COLUMN_IDS = ["id", "title", "priority", "module", "stage", "owner", "progress", "updated", "status"];
var TASK_REQUIRED_COLUMNS = ["id", "title", "stage", "status"];
var DEFAULT_TASK_COLUMNS = [...TASK_COLUMN_IDS];
var READONLY_WORKSPACE_ACTIONS = /* @__PURE__ */ new Set([
  "skills.stats",
  "skill.read",
  "skill.get",
  "skill.list",
  "task.dir",
  "task.note.get",
  "task.columns.get",
  "workspace.prompt.preview",
  "config.status",
  "piline.diagnostics",
  "workspace.taskDirs.get",
  "agent.chats",
  "agent.chat.preview"
]);
var READONLY_GLOBAL_ACTIONS = /* @__PURE__ */ new Set(["skills.stats", "skill.read"]);
function isReadonlyAction(scope, type, payload) {
  const t = String(type || "");
  if (scope === "global") return READONLY_GLOBAL_ACTIONS.has(t);
  if (READONLY_WORKSPACE_ACTIONS.has(t)) return true;
  return t === "file.open" && (Boolean(payload?.probe) || !payload?.mode || payload.mode === "probe");
}

// src/shared/bounded-map.ts
var BoundedMap = class extends Map {
  stamps = /* @__PURE__ */ new Map();
  maxEntries;
  ttlMs;
  constructor(maxEntries = 1e3, ttlMs = 0) {
    super();
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }
  evict() {
    const now = Date.now();
    if (this.ttlMs > 0) {
      for (const [k, t] of this.stamps) if (now - t > this.ttlMs) {
        this.stamps.delete(k);
        super.delete(k);
      }
    }
    while (super.size > this.maxEntries) {
      const oldest = this.stamps.keys().next();
      if (oldest.done) break;
      this.stamps.delete(oldest.value);
      super.delete(oldest.value);
    }
  }
  set(key, value) {
    this.stamps.set(key, Date.now());
    super.set(key, value);
    this.evict();
    return this;
  }
  get(key) {
    this.evict();
    return super.get(key);
  }
  get size() {
    this.evict();
    return super.size;
  }
  delete(key) {
    this.stamps.delete(key);
    return super.delete(key);
  }
  clear() {
    this.stamps.clear();
    super.clear();
  }
};

// src/client/store/store-core.ts
var SCOPES = ["workspace", "global", "globalDesign"];
var WS_TREE_CACHE = new BoundedMap(50);
var cache = /* @__PURE__ */ new Map();
var listeners = Object.fromEntries(SCOPES.map((s) => [s, /* @__PURE__ */ new Set()]));
var STATE_ARRAY_KEYS = ["tasks", "agents", "graphs", "instances", "workflows", "taskColumns", "skills", "members"];
var channel = null;
var channelMessageHandler = null;
var setChannelMessageHandler = (fn2) => {
  channelMessageHandler = fn2;
};
var ensureChannel = () => {
  if (channel || typeof BroadcastChannel === "undefined") return;
  try {
    channel = new BroadcastChannel("piline:changed");
    channel.onmessage = (ev) => channelMessageHandler?.(ev?.data ?? null);
  } catch {
    channel = null;
  }
};
var newest = (pred) => {
  let best = null;
  for (const c of cache.values()) if (pred(c) && (!best || (c.updatedAt || "") > (best.updatedAt || ""))) best = c;
  return best;
};
function cacheFor(scope, sessionId) {
  const key = `${scope}::${scope === "workspace" ? sessionId || "" : ""}`;
  let c = cache.get(key);
  if (!c) {
    c = { key, scope, sessionId: scope === "workspace" ? sessionId : void 0, state: null, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null, rev: null };
    cache.set(key, c);
  }
  return c;
}
var latestWorkspaceSessionId = () => newest((c) => c.scope === "workspace" && !!c.sessionId)?.sessionId;
var latestStateOf = (scope) => newest((c) => c.scope === scope && !!c.state)?.state ?? null;
var subscribeStore = (scope, fn2) => {
  (listeners[scope] ||= /* @__PURE__ */ new Set()).add(fn2);
  ensureChannel();
  return () => {
    listeners[scope].delete(fn2);
  };
};
function notify(scope, sessionId) {
  cacheFor(scope, sessionId).updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const bucket = listeners[scope];
  if (bucket) for (const fn2 of Array.from(bucket)) {
    try {
      fn2();
    } catch {
    }
  }
}
var announceChange = (meta) => {
  ensureChannel();
  try {
    channel?.postMessage({ t: Date.now(), ...meta || {} });
  } catch {
  }
};
var scopeLoader = null;
var setScopeLoader = (fn2) => {
  scopeLoader = fn2;
};
function refreshLoadedScopesCore(frame) {
  if (!scopeLoader) return;
  for (const c of selectRefreshTargets([...cache.values()], frame || null)) {
    if (typeof frame?.rev === "number") c.rev = frame.rev;
    void scopeLoader(c.scope, c.sessionId, { silent: true });
  }
}
function selectRefreshTargets(entries2, frame) {
  let out = entries2.filter((c) => c.state);
  if (frame?.scopes?.length) out = out.filter((c) => frame.scopes.includes(c.scope));
  if (typeof frame?.rev === "number") out = out.filter((c) => (c.rev ?? 0) < frame.rev);
  return out;
}
var shouldRefetchOnOpen = (opens, rebuilt) => rebuilt || opens > 1;
function normalizeState(prev, incoming, scope) {
  const base = prev && typeof prev === "object" ? prev : {}, merged = { ...base, ...incoming && typeof incoming === "object" ? incoming : {} };
  const missing = STATE_ARRAY_KEYS.filter((key) => {
    if (Array.isArray(merged[key])) return false;
    merged[key] = Array.isArray(base[key]) ? base[key] : [];
    return true;
  });
  if (missing.length) {
    try {
      console.warn("[piline] state payload missing arrays:", scope, missing.join(","));
    } catch {
    }
  }
  return merged;
}
var sseState = { opens: 0, errors: 0, lastRev: null, phase: "idle", lastEventAt: null, reconnects: 0, lastRebuildAt: 0 };
var adoptRevision = (rev) => {
  if (typeof rev === "number" && (sseState.lastRev === null || rev > sseState.lastRev)) sseState.lastRev = rev;
};

// src/client/store/client-errors.ts
var buffer = [];
var flushing = false;
function reportClientError(err, ctx) {
  const e = err;
  const message = String(e?.message ?? err ?? "").slice(0, 500);
  if (!message) return;
  buffer.push(ctx ? { message, at: Date.now(), ctx } : { message, at: Date.now() });
  if (buffer.length > 50) buffer.splice(0, buffer.length - 50);
  void flushClientErrors();
}
async function flushClientErrors() {
  if (flushing || !buffer.length || typeof fetch === "undefined") return;
  flushing = true;
  const batch = buffer.splice(0, buffer.length);
  try {
    await fetch("/api/piline/action", { credentials: "same-origin", method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify({ type: "piline.diagnostics", payload: {}, clientErrors: batch }) });
  } catch {
  } finally {
    flushing = false;
  }
}

// src/client/store/api.tsx
async function call(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: { accept: "application/json", ...options?.body ? { "content-type": "application/json" } : {} },
    ...options
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    throw new Error(`HTTP ${response.status}`);
  }
  if (!body.ok) {
    const err = new Error(body.error?.message || `HTTP ${response.status}`);
    err.code = body.error?.code;
    throw err;
  }
  return body;
}
var actionPath = (scope) => scope === "workspace" ? "/api/piline/action" : "/api/piline/global/action";
var post = (scope, type, payload, sessionId) => call(actionPath(scope), { method: "POST", body: JSON.stringify({ type, payload, sessionId }) });
var failed = (e) => {
  reportClientError(e, "action");
  return { ok: false, error: e?.message || String(e), code: e?.code };
};
async function queryAction(scope, type, payload, sessionId) {
  try {
    return { ok: true, data: (await post(scope, type, payload, sessionId)).data };
  } catch (e) {
    return failed(e);
  }
}
async function postAction(scope, type, payload, sessionId) {
  const target = scope === "global" ? "globalDesign" : scope;
  const readonly = isReadonlyAction(scope === "global" ? "global" : "workspace", type, payload);
  try {
    const res = await post(scope, type, payload, sessionId);
    if (readonly) return { ok: true, data: res.data };
    const sid = target === "workspace" ? sessionId : void 0, c = cacheFor(target, sid);
    c.state = normalizeState(c.state, res.data, target);
    c.error = null;
    adoptRevision(res.rev);
    if (typeof res.rev === "number") c.rev = res.rev;
    notify(target, sid);
    announceChange(typeof res.rev === "number" ? { rev: res.rev, scopes: [target] } : void 0);
    return { ok: true, data: res.data };
  } catch (e) {
    return failed(e);
  }
}
async function skillAction(scopeOrType, typeOrPayload, payloadOrSessionId, maybeSessionId) {
  const hasScope = scopeOrType === "workspace" || scopeOrType === "global";
  const scope = hasScope ? scopeOrType : "workspace", type = hasScope ? String(typeOrPayload || "") : scopeOrType;
  const payload = hasScope ? payloadOrSessionId : typeOrPayload, sessionId = hasScope ? maybeSessionId : payloadOrSessionId;
  try {
    const res = await post(scope, type, payload, sessionId);
    if (!isReadonlyAction(scope, type, payload)) adoptRevision(res.rev);
    return { ok: true, data: res.data };
  } catch (e) {
    return failed(e);
  }
}
var CATALOG_TTL_MS = 3e4;
var EMPTY_CATALOG = { providers: [], skills: [] };
var catalogCache = /* @__PURE__ */ new Map();
var catalogInflight = /* @__PURE__ */ new Map();
async function fetchCatalog(sessionId, opts = {}) {
  const key = String(sessionId || ""), now = Date.now();
  if (!opts.force) {
    const hit = catalogCache.get(key);
    if (hit && now - hit.at < CATALOG_TTL_MS) return hit.data;
    const pending = catalogInflight.get(key);
    if (pending) return pending;
  }
  const req = call("/api/piline/catalog" + (key ? `?sessionId=${encodeURIComponent(key)}` : "")).then((r) => {
    const data = r && r.data || { providers: [], skills: [] };
    catalogCache.set(key, { data, at: Date.now() });
    return data;
  }).catch(() => EMPTY_CATALOG).finally(() => {
    catalogInflight.delete(key);
  });
  catalogInflight.set(key, req);
  return req;
}

// src/client/bridge/autoOpen.ts
var TAB_ID = "piline.workspace";
var TAB_KIND = "pilineWorkspace";
var DEFAULT_DELAY_MS = 150;
var DEFAULT_RETRY_MS = 100;
var DEFAULT_MAX_RETRIES = 20;
function isPilineSession(state, sessionId) {
  if (!state || typeof sessionId !== "string" || !sessionId) return false;
  const flat = state.agentTree?.flat;
  if (Array.isArray(flat) && flat.some((node) => !!node && node.sessionId === sessionId && (node.role === "L1" || node.role === "L2" || node.role === "solo"))) return true;
  return Array.isArray(state.agentChats) && state.agentChats.some((c) => !!c && c.sessionId === sessionId);
}
function shouldAutoOpen(input) {
  const { mounted, isExpanded, activeKind, wide } = input;
  if (!mounted || !wide) return false;
  return !isExpanded || activeKind !== (input.tabKind || TAB_KIND);
}
function createAutoOpenSidebar(opts) {
  const { sidebarRight, loadState, wideQuery } = opts;
  const tabKind = opts.tabKind || TAB_KIND;
  const delayMs = typeof opts.delayMs === "number" ? opts.delayMs : DEFAULT_DELAY_MS;
  const retryMs = typeof opts.retryMs === "number" ? opts.retryMs : DEFAULT_RETRY_MS;
  const maxRetries = Math.max(1, typeof opts.maxRetries === "number" ? Math.floor(opts.maxRetries) : DEFAULT_MAX_RETRIES);
  const setTimeoutFn = opts.setTimeoutFn || ((fn2, ms) => setTimeout(fn2, ms));
  const clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));
  const opened = /* @__PURE__ */ new Set();
  let observed = false;
  let disposed = false;
  let unsubscribe = null;
  let lastMounted;
  let timer = null;
  let pendingSession = null;
  let retryTimer = null;
  let retrySession = null;
  let attempts = 0;
  const currentSession = () => {
    const raw = sidebarRight.mounted.getSnapshot();
    return typeof raw === "string" && raw ? raw : null;
  };
  const isOpen2 = () => sidebarRight.isExpanded() && sidebarRight.active()?.kind === tabKind;
  const cancelRetry = () => {
    if (retryTimer !== null) {
      clearTimeoutFn(retryTimer);
      retryTimer = null;
    }
    retrySession = null;
  };
  const cancelPending = () => {
    if (timer !== null) {
      clearTimeoutFn(timer);
      timer = null;
    }
    pendingSession = null;
    cancelRetry();
  };
  const attemptOpen = (sessionId) => {
    if (disposed || retrySession !== sessionId) return;
    if (currentSession() !== sessionId) {
      cancelRetry();
      return;
    }
    if (isOpen2()) {
      opened.add(sessionId);
      cancelRetry();
      return;
    }
    attempts += 1;
    try {
      sidebarRight.openTabIn(sessionId, tabKind);
    } catch {
      cancelRetry();
      return;
    }
    if (attempts >= maxRetries) {
      cancelRetry();
      return;
    }
    retryTimer = setTimeoutFn(() => {
      retryTimer = null;
      attemptOpen(sessionId);
    }, retryMs);
  };
  const openIfPiline = async (sessionId) => {
    try {
      if (disposed || !wideQuery()) return;
      const state = await loadState(sessionId);
      if (disposed || currentSession() !== sessionId) return;
      if (!isPilineSession(state, sessionId) || opened.has(sessionId)) return;
      if (!shouldAutoOpen({
        mounted: sessionId,
        isExpanded: sidebarRight.isExpanded(),
        activeKind: sidebarRight.active()?.kind,
        wide: true,
        tabKind
      })) {
        if (isOpen2()) opened.add(sessionId);
        return;
      }
      if (retrySession === sessionId) return;
      retrySession = sessionId;
      attempts = 0;
      attemptOpen(sessionId);
    } catch {
    }
  };
  const evaluate = () => {
    if (disposed) return;
    const sessionId = currentSession();
    if (sessionId === lastMounted) return;
    lastMounted = sessionId;
    cancelPending();
    if (!sessionId || opened.has(sessionId)) return;
    pendingSession = sessionId;
    timer = setTimeoutFn(() => {
      timer = null;
      if (disposed || pendingSession !== sessionId) return;
      pendingSession = null;
      void openIfPiline(sessionId);
    }, delayMs);
  };
  const observe = () => {
    if (observed || disposed) return;
    observed = true;
    unsubscribe = sidebarRight.mounted.subscribe(evaluate);
    evaluate();
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    observed = false;
    if (unsubscribe) {
      try {
        unsubscribe();
      } catch {
      }
      unsubscribe = null;
    }
    cancelPending();
  };
  return { observe, dispose };
}

// src/client/store/piline-store.tsx
var pathFor = (scope, sid) => scope === "workspace" ? "/api/piline/state" + (sid ? `?sessionId=${encodeURIComponent(sid)}` : "") : scope === "global" ? "/api/piline/global" : "/api/piline/global/state";
var storeTick = 0;
async function load(scope, sessionId, opts = {}) {
  const c = cacheFor(scope, sessionId), token = (c.reqToken || 0) + 1;
  c.reqToken = token;
  if (!opts.silent) {
    c.loading = true;
    c.failed = false;
    notify(scope, sessionId);
  }
  try {
    const res = await call(pathFor(scope, sessionId));
    if (c.reqToken !== token) return;
    c.state = normalizeState(c.state, res.data, scope);
    c.error = null;
    c.failed = false;
  } catch (e) {
    if (c.reqToken !== token) return;
    c.error = e?.message || String(e);
    c.failed = true;
  }
  if (c.reqToken !== token) return;
  c.loading = false;
  notify(scope, sessionId);
}
var refreshLoadedScopes = (frame) => refreshLoadedScopesCore(frame);
setScopeLoader(load);
setChannelMessageHandler((payload) => refreshLoadedScopes(payload && typeof payload === "object" ? payload : null));
function adoptState(scope, envelope, sessionId) {
  const c = cacheFor(scope, sessionId);
  c.state = normalizeState(c.state, envelope?.data, scope);
  c.error = null;
  c.failed = false;
  if (typeof envelope?.rev === "number") c.rev = envelope.rev;
  adoptRevision(envelope?.rev);
  notify(scope, sessionId);
  announceChange(typeof envelope?.rev === "number" ? { rev: envelope.rev, scopes: [scope] } : void 0);
}
function usePiline(scope, sessionId) {
  const [, force] = (0, import_react4.useState)(0);
  (0, import_react4.useEffect)(() => {
    setChannelMessageHandler((payload) => refreshLoadedScopes(payload && typeof payload === "object" ? payload : null));
    const un2 = subscribeStore(scope, () => force((x2) => x2 + 1));
    if (!cacheFor(scope, sessionId).state) load(scope, sessionId);
    return un2;
  }, [scope, sessionId]);
  const c = cacheFor(scope, sessionId), failed2 = !c.state && (c.failed || c.error);
  return { state: c.state, error: failed2 ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
}
function useStoreTick() {
  const [tick, setTick] = (0, import_react4.useState)(storeTick);
  (0, import_react4.useEffect)(() => {
    setChannelMessageHandler((payload) => refreshLoadedScopes(payload && typeof payload === "object" ? payload : null));
    const uns = SCOPES.map((s) => subscribeStore(s, () => setTick(++storeTick)));
    return () => {
      uns.forEach((un2) => un2());
    };
  }, []);
  return tick;
}
var useTick = (ms) => {
  const [, set] = (0, import_react4.useState)(0);
  (0, import_react4.useEffect)(() => {
    const t = setInterval(() => set((x2) => x2 + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
};

// src/client/store/sse.tsx
var SSE_STALE_MS = 45e3;
var SSE_WATCHDOG_TICK_MS = 5e3;
var SSE_REBUILD_MIN_GAP_MS = 15e3;
var stream = null;
var watchdogTimer = null;
var visibilityBound = false;
var rebuildNeedsRefetch = false;
function ensureSse() {
  if (stream || typeof EventSource === "undefined") return;
  try {
    stream = new EventSource("/api/piline/events/v2");
    stream.onopen = () => {
      sseState.opens += 1;
      sseState.phase = "open";
      sseState.lastEventAt = Date.now();
      if (shouldRefetchOnOpen(sseState.opens, rebuildNeedsRefetch)) {
        rebuildNeedsRefetch = false;
        refreshLoadedScopes();
      }
    };
    stream.onerror = () => {
      sseState.errors += 1;
      sseState.phase = "reconnecting";
      reportClientError(new Error("sse stream error"), "sse");
    };
    stream.onmessage = (e) => {
      sseState.lastEventAt = Date.now();
      try {
        const frame = JSON.parse(e.data);
        if (!frame || frame.t === "heartbeat" || typeof frame.rev !== "number") return;
        if (sseState.lastRev !== null && frame.rev <= sseState.lastRev) return;
        sseState.lastRev = frame.rev;
        refreshLoadedScopes({ rev: frame.rev, scopes: Array.isArray(frame.scopes) ? frame.scopes : null });
      } catch {
      }
    };
  } catch {
    stream = null;
  }
}
function watchdogStream() {
  const last = sseState.lastEventAt, now = Date.now();
  if (typeof last !== "number" || now - last <= SSE_STALE_MS || now - sseState.lastRebuildAt < SSE_REBUILD_MIN_GAP_MS) return;
  sseState.lastRebuildAt = now;
  sseState.reconnects += 1;
  sseState.phase = "reconnecting";
  sseState.lastEventAt = now;
  rebuildNeedsRefetch = true;
  try {
    stream?.close();
  } catch {
  }
  stream = null;
  ensureSse();
}
var onVisibilityChange = () => {
  if (document.visibilityState === "visible") refreshLoadedScopes();
};
function stopSse() {
  if (watchdogTimer !== null) {
    clearInterval(watchdogTimer);
    watchdogTimer = null;
  }
  if (visibilityBound) {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    visibilityBound = false;
  }
  try {
    stream?.close();
  } catch {
  }
  stream = null;
  sseState.phase = "closed";
}
function startSse() {
  ensureSse();
  try {
    window.__pilineSse = sseState;
  } catch {
  }
  watchdogTimer ||= setInterval(watchdogStream, SSE_WATCHDOG_TICK_MS);
  if (!visibilityBound) {
    document.addEventListener("visibilitychange", onVisibilityChange);
    visibilityBound = true;
  }
  return () => stopSse();
}

// src/client/bridge/overlay.tsx
var import_react5 = __toESM(require_react(), 1);
var h3 = import_react5.default.createElement;
var overlayLive = false;
var overlayKeySeq = 0;
var overlayStore = { items: /* @__PURE__ */ new Map(), listeners: /* @__PURE__ */ new Set() };
var setOverlayLive = (live) => {
  overlayLive = Boolean(live);
};
var nextOverlayKey = () => "pl-overlay-" + ++overlayKeySeq;
function setOverlay(key, node) {
  if (node) overlayStore.items.set(key, node);
  else overlayStore.items.delete(key);
  for (const fn2 of Array.from(overlayStore.listeners)) {
    try {
      fn2();
    } catch {
    }
  }
}
function useOverlay() {
  const [, force] = import_react5.default.useState(0);
  import_react5.default.useEffect(() => {
    const fn2 = () => force((x2) => x2 + 1);
    overlayStore.listeners.add(fn2);
    return () => {
      overlayStore.listeners.delete(fn2);
    };
  }, []);
  return Array.from(overlayStore.items.values());
}
function OverlayMount() {
  const items = useOverlay(), theme = usePluginTheme();
  useLang();
  return items.length ? h3("div", { className: "pl-overlay-host", "data-pl-theme": theme.resolved, lang: langAttr() }, items) : null;
}
var viewport = () => ({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
var rectOf = (el, selector) => {
  const r = el?.closest?.(selector)?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
};
var scopeRect = (el, selector) => el?.closest?.(".pl-wf-editor.fs") ? viewport() : rectOf(el, selector) ?? viewport();
var scopeRectOf = (el) => scopeRect(el, ".pl-root");
var promptScopeRect = (el) => scopeRect(el, ".pl-root, .pl-ov-scope, .pl-modal-scope");
var overlayScopeVars = (anchorRef) => {
  const r = rectOf(anchorRef?.current, ".pl-root");
  return r ? { "--pl-ov-l": r.left + "px", "--pl-ov-t": r.top + "px", "--pl-ov-w": r.width + "px", "--pl-ov-h": r.height + "px" } : {};
};
function hasVisibleChild(node) {
  if (node == null || typeof node === "boolean") return false;
  if (Array.isArray(node)) return node.some(hasVisibleChild);
  if (typeof node === "object" && node.type === import_react5.default.Fragment) return hasVisibleChild(node.props?.children);
  return true;
}
function OverlaySlot({ id, children }) {
  const anchorRef = import_react5.default.useRef(null), [scope, bump] = import_react5.default.useState(0);
  const active = hasVisibleChild(children);
  import_react5.default.useEffect(() => {
    const onResize = () => bump((x2) => x2 + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const sentinel = h3("span", { ref: anchorRef, "aria-hidden": true, style: { display: "none" } });
  import_react5.default.useEffect(() => {
    if (!overlayLive) return;
    const scoped = active ? h3("div", { className: "pl-ov-scope", style: overlayScopeVars(anchorRef) }, children) : null;
    setOverlay(id, scoped);
  }, [id, children, scope]);
  import_react5.default.useEffect(() => () => {
    if (overlayLive) setOverlay(id, null);
  }, [id]);
  if (overlayLive) return sentinel;
  return active ? h3("div", { className: "pl-ov-scope", style: overlayScopeVars(anchorRef) }, sentinel, children) : null;
}

// src/client/components/Icons.tsx
var import_react6 = __toESM(require_react(), 1);

// src/shared/status.ts
var TASK_STATUSES = ["not_started", "running", "paused", "completed", "terminated"];
var NODE_DISPLAY_STATUSES = ["not_started", "ready", "running", "awaiting", "blocked", "completed", "unexecuted"];
var NODE_OVERLAY_STATUSES = ["paused"];
var NODE_STATUSES = [...NODE_DISPLAY_STATUSES, ...NODE_OVERLAY_STATUSES];
var SESSION_STATUSES = ["planned", "running", "idle", "closed", "failed"];
var TREE_FILTER_STATES = ["running", "closed"];
var ATTENTION_FLAGS = ["awaiting_confirm", "needs_handling", "ask_pending", "rework_limit", "owner_unavailable"];
var LEGACY_TASK_VIEW_STATUS = {
  not_started: "todo",
  running: "running",
  paused: "paused",
  completed: "done",
  terminated: "terminated"
};
var TASK_STATUS_FROM_VIEW = Object.fromEntries(
  Object.entries(LEGACY_TASK_VIEW_STATUS).map(([k, v]) => [v, k])
);
function taskStatusOf(task) {
  const s = String(task?.status ?? "");
  return TASK_STATUS_FROM_VIEW[s] || s;
}
var TASK_STATUS_LABEL = {
  not_started: "task.status.not_started",
  running: "task.status.running",
  paused: "task.status.paused",
  completed: "task.status.completed",
  terminated: "task.status.terminated"
};
var NODE_STATUS_LABEL = {
  not_started: "canvas.nodeStatus.todo",
  ready: "canvas.nodeStatus.ready",
  running: "canvas.nodeStatus.running",
  awaiting: "canvas.nodeStatus.awaiting",
  blocked: "canvas.nodeStatus.stuck",
  completed: "canvas.nodeStatus.done",
  unexecuted: "canvas.nodeStatus.unexecuted",
  paused: "canvas.nodeStatus.paused"
};
var SESSION_STATUS_LABEL = {
  planned: "agents.tree.st.planned",
  running: "agents.tree.st.running",
  idle: "agents.tree.st.idle",
  closed: "agents.tree.st.completed",
  failed: "agents.tree.st.failed"
};
var ATTENTION_LABEL = {
  awaiting_confirm: "attention.awaitingConfirm",
  needs_handling: "attention.needsHandling",
  ask_pending: "attention.askPending",
  rework_limit: "attention.reworkLimit",
  owner_unavailable: "attention.ownerUnavailable"
};
var LEGACY_STATUS_LABEL = {
  todo: "canvas.nodeStatus.todo",
  running: "canvas.nodeStatus.running",
  blocked: "canvas.nodeStatus.stuck",
  paused: "canvas.nodeStatus.paused",
  done: "canvas.nodeStatus.done",
  terminated: "canvas.nodeStatus.terminated"
};
var isClosedTaskStatus = (s) => s === "completed" || s === "terminated";
var STATUS_TONE = {
  not_started: "todo",
  ready: "ready",
  running: "running",
  awaiting: "awaiting",
  blocked: "blocked",
  completed: "done",
  unexecuted: "unexecuted",
  paused: "paused",
  todo: "todo",
  done: "done",
  terminated: "terminated",
  planned: "planned",
  idle: "idle",
  closed: "closed",
  failed: "failed"
};
var statusTone = (s) => STATUS_TONE[String(s ?? "")] || String(s ?? "");
var TASK_OUTCOME_LABEL = {
  success: "task.outcome.success",
  cancel: "task.outcome.cancel",
  abort: "task.outcome.abort"
};
var PAUSE_PHASE_LABEL = {
  draining: "task.pausePhase.draining",
  paused: "task.pausePhase.paused"
};

// src/client/components/Icons.tsx
var NODE_STATUS_LABEL2 = NODE_STATUS_LABEL;
var statusText = (s) => {
  const k = s && NODE_STATUS_LABEL2[s] || s && LEGACY_STATUS_LABEL[s];
  return k ? tr(k) : s || "";
};
function Icon({ size = 16, className }) {
  return /* @__PURE__ */ import_react6.default.createElement("svg", { className: className ? `pl-nav-icon ${className}` : "pl-nav-icon", width: size, height: size, viewBox: "8 6 19 22", fill: "none", style: { width: size, height: size, flex: "none", display: "block" }, "aria-hidden": "true" }, /* @__PURE__ */ import_react6.default.createElement("path", { d: "M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10", stroke: "currentColor", strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round" }), /* @__PURE__ */ import_react6.default.createElement("circle", { cx: 22.4, cy: 24.4, r: 2.6, fill: "currentColor" }));
}
var RING = /* @__PURE__ */ import_react6.default.createElement("circle", { className: "ring", cx: 12, cy: 12, r: 8.4 });
var STATUS_SHAPES = {
  run: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, /* @__PURE__ */ import_react6.default.createElement("circle", { className: "track", cx: "12", cy: "12", r: "8.4" }), /* @__PURE__ */ import_react6.default.createElement("circle", { className: "arc", cx: "12", cy: "12", r: "8.4" }), /* @__PURE__ */ import_react6.default.createElement("circle", { className: "dot", cx: "12", cy: "12", r: "2.6" })),
  block: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("rect", { className: "bar", x: 9.1, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 }), /* @__PURE__ */ import_react6.default.createElement("rect", { className: "bar", x: 12.6, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 })),
  done: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("path", { className: "check", d: "M7.6 12.4l3.1 3.2 6.1-7.1" })),
  term: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("rect", { className: "bar", x: 8, y: 10.9, width: 8, height: 2.2, rx: 1.1 })),
  ready: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("circle", { className: "dot", cx: "12", cy: "12", r: "2.6" })),
  await: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("path", { d: "M12 7.4V12l3.1 1.8" })),
  pause: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("rect", { className: "bar", x: 9.1, y: 7.8, width: 2.1, height: 8.4, rx: 1.05 }), /* @__PURE__ */ import_react6.default.createElement("rect", { className: "bar", x: 12.8, y: 7.8, width: 2.1, height: 8.4, rx: 1.05 })),
  planned: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING),
  idle: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("circle", { className: "dot", cx: "12", cy: "12", r: "2.6" })),
  closed: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("path", { className: "check", d: "M7.6 12.4l3.1 3.2 6.1-7.1" })),
  failed: /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, RING, /* @__PURE__ */ import_react6.default.createElement("path", { className: "cross", d: "M8.7 8.7l6.6 6.6M15.3 8.7l-6.6 6.6" }))
};
var ICON_TONE = {
  todo: "todo",
  running: "run",
  blocked: "block",
  done: "done",
  terminated: "term",
  not_started: "todo",
  ready: "ready",
  awaiting: "await",
  completed: "done",
  unexecuted: "term",
  paused: "pause",
  planned: "planned",
  idle: "idle",
  closed: "closed",
  failed: "failed"
};
function StatusIcon({ status, size = 16, label }) {
  const key = String(status ?? ""), text2 = label || statusText(key), cls = ICON_TONE[key] || ICON_TONE[statusTone(key)] || "todo";
  return /* @__PURE__ */ import_react6.default.createElement("span", { className: "pl-st " + cls, title: text2, "aria-label": text2 }, /* @__PURE__ */ import_react6.default.createElement("svg", { viewBox: "0 0 24 24", width: size, height: size, style: { width: `${size}px`, height: `${size}px` }, "aria-hidden": "true", focusable: "false" }, STATUS_SHAPES[cls] || RING));
}
function FoldIcon({ open, size = 14 }) {
  return /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "fold", size, className: "pl-fold-ico" + (open ? " open" : "") });
}
function DotIcon({ size = 6, className }) {
  return /* @__PURE__ */ import_react6.default.createElement("svg", { width: size, height: size, viewBox: "0 0 6 6", className, style: { width: size, height: size, display: "block", flex: "none" }, "aria-hidden": "true", focusable: "false" }, /* @__PURE__ */ import_react6.default.createElement("circle", { cx: "3", cy: "3", r: "3", fill: "currentColor" }));
}
function NodeKindIcon({ kind, size = 11, iconOnly }) {
  const k = kind === "human" ? "human" : kind === "collab" ? "collab" : "agent", label = tr("workflows.kind." + k);
  return /* @__PURE__ */ import_react6.default.createElement("span", { className: "pl-kind-badge " + k + (iconOnly ? " icon-only" : ""), title: label, "aria-label": label, role: "img" }, /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "kind" + k[0].toUpperCase() + k.slice(1), size }), iconOnly ? null : /* @__PURE__ */ import_react6.default.createElement("span", null, label));
}
function ThemeIcon({ mode }) {
  if (mode === "light") return /* @__PURE__ */ import_react6.default.createElement(Svg, null, /* @__PURE__ */ import_react6.default.createElement("circle", { cx: 7, cy: 7, r: 3 }), PATH_ICONS.sun.paths.map(S));
  if (mode === "dark") return /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "moon" });
  return /* @__PURE__ */ import_react6.default.createElement(Svg, null, /* @__PURE__ */ import_react6.default.createElement("circle", { cx: 7, cy: 7, r: 5.5 }), /* @__PURE__ */ import_react6.default.createElement("path", { d: "M7 1.5a5.5 5.5 0 0 1 0 11z", fill: "currentColor", stroke: "none" }));
}
var KindAgentIco = ({ size = 16 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "kindAgent", size });
var KindHumanIco = ({ size = 16 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "kindHuman", size });
var KindCollabIco = ({ size = 16 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "kindCollab", size });
var FolderGlyph = ({ open, size = 16 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: open ? "folderOpen" : "folder", size });
var ChevronsIcon = ({ up, size = 14 }) => /* @__PURE__ */ import_react6.default.createElement(Svg, { size, viewBox: "0 0 24 24", strokeWidth: 2.2 }, PATH_ICONS[up ? "chevronsClose" : "chevronsOpen"].paths.map(S));
var WsChevron = ({ open }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "chevron", className: "pl-ws-chev-ico" + (open ? " open" : "") });
var FunnelIcon = ({ size = 13 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "funnel", size });
var SortIcon = ({ size = 13 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "sort", size });
var ArchiveIcon = ({ size = 13 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "archive", size });
var UnarchiveIcon = ({ size = 13 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "unarchive", size });
var BackIcon = ({ size = 14 }) => /* @__PURE__ */ import_react6.default.createElement(PathIcon, { name: "back", size });

// src/client/components/SlotGuard.tsx
var import_react7 = __toESM(require_react(), 1);
var SlotGuard = class extends import_react7.default.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    const key = "plCrash_" + (this.props.label || "slot");
    try {
      window[key] = String(error?.stack || error).replace(/https?:\/\/[^\s)]+/g, "URL").slice(0, 1600);
    } catch {
    }
    try {
      window[key + "_tree"] = String(info?.componentStack || "").slice(0, 1600);
    } catch {
    }
  }
  render() {
    if (!this.state.error) return this.props.children;
    return /* @__PURE__ */ import_react7.default.createElement(CrashRoot, { label: this.props.label, error: this.state.error, onRetry: () => this.setState({ error: null }) });
  }
};
function CrashRoot({ label, error, onRetry }) {
  const lang = useLang(), theme = usePluginTheme();
  return /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-root", "data-pl-theme": theme.resolved, lang: lang === "en" ? "en" : "zh-CN" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-error" }, tr("guard.error", { label: label ? tr(label) : tr("nav.viewPiLine"), error: String(error?.message || error) }), /* @__PURE__ */ import_react7.default.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "pl-button", onClick: onRetry }, tr("common.retry")))));
}
function guarded(label, target) {
  if (typeof target !== "function") return /* @__PURE__ */ import_react7.default.createElement(SlotGuard, { label }, target);
  const Component = target;
  return function Guarded(props) {
    return /* @__PURE__ */ import_react7.default.createElement(SlotGuard, { label }, /* @__PURE__ */ import_react7.default.createElement(Component, { ...props }));
  };
}

// src/client/features/shells/WorkspacePanel.tsx
var import_react44 = __toESM(require_react(), 1);

// src/client/lib/format.tsx
var import_react9 = __toESM(require_react(), 1);

// src/shared/time-format.ts
var MINUTE = 6e4;
var HOUR = 36e5;
var DAY = 864e5;
var pad = (n) => n < 10 ? `0${n}` : String(n);
var parts = (ms) => {
  const d = new Date(ms);
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() };
};
function formatDate(ms, now, mode) {
  if (!Number.isFinite(ms)) return "—";
  const t = parts(ms);
  const dateStr = t.y === parts(now).y ? `${pad(t.mo)}-${pad(t.d)}` : `${t.y}-${pad(t.mo)}-${pad(t.d)}`;
  if (mode === "date") return dateStr;
  return `${dateStr} ${pad(t.h)}:${pad(t.mi)}${mode === "hms" ? `:${pad(t.s)}` : ""}`;
}
function absoluteTime(ms, now = Date.now()) {
  return formatDate(ms, now, "hm");
}
function friendlyTime(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return { kind: "absolute", absolute: "—" };
  const absolute = absoluteTime(ms, now);
  const diff = now - ms;
  if (diff < 0) return { kind: "absolute", absolute };
  if (diff < MINUTE) return { kind: "just_now", absolute };
  if (diff < HOUR) return { kind: "minutes", amount: Math.floor(diff / MINUTE), absolute };
  if (diff < DAY) return { kind: "hours", amount: Math.floor(diff / HOUR), absolute };
  const then = parts(ms), today = parts(now);
  const dayGap = Math.round((new Date(today.y, today.mo - 1, today.d).getTime() - new Date(then.y, then.mo - 1, then.d).getTime()) / DAY);
  if (dayGap === 1) return { kind: "yesterday", clock: `${pad(then.h)}:${pad(then.mi)}`, absolute };
  if (dayGap < 7) return { kind: "days", amount: dayGap, absolute };
  return { kind: "absolute", absolute };
}

// src/shared/ui-format.ts
var taskBreakpoint = (w) => {
  const x2 = Number(w) || 0;
  return x2 < 520 ? "narrow" : x2 <= 760 ? "medium" : "wide";
};
var metaJoin = (parts2) => (parts2 || []).filter((p) => typeof p === "string" && p.length > 0).join(" · ");
var pluralText = (n, one, other) => String(Number(n) === 1 ? one : other).replace(/\{n\}/g, String(n));

// src/client/components/Avatar.tsx
var import_react8 = __toESM(require_react(), 1);

// src/client/lib/task-format.ts
var MACARON_COLORS = ["#FCA5A5", "#FDBA74", "#FDE68A", "#BEF264", "#86EFAC", "#5EEAD4", "#7DD3FC", "#93C5FD", "#A5B4FC", "#C4B5FD", "#F0ABFC", "#F9A8D4"];
var ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function macaronFor(seed) {
  let x2 = 0;
  for (const ch of String(seed || "?")) x2 = x2 * 31 + ch.charCodeAt(0) >>> 0;
  return MACARON_COLORS[x2 % MACARON_COLORS.length];
}
var avatarBg = (agent) => {
  const c = String(agent?.avatarColor || "").toUpperCase();
  return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || "?");
};
var randomSeed = () => Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");
var taskNormalNodes = (t) => (t?.nodes || []).filter((n) => n.nodeRole === "normal");
function taskSegments(t) {
  const ns = taskNormalNodes(t), count = (st2) => ns.filter((n) => n.status === st2).length;
  const done = count("done"), running = count("running"), blocked = count("blocked");
  return { total: ns.length, done, running, blocked, todo: Math.max(0, ns.length - done - running - blocked) };
}

// src/client/components/Avatar.tsx
function Avatar({ agent, size }) {
  const big = size === "big", px = typeof size === "number" ? size : null;
  const name = agent?.displayName || agent?.name || "?", seed = agent?.avatarSeed || agent?.name || name, bg = avatarBg(agent);
  const [broken, setBroken] = (0, import_react8.useState)(false);
  (0, import_react8.useEffect)(() => {
    setBroken(false);
  }, [seed]);
  const cls = "pl-avatar" + (broken ? " pl-avatar-fallback" : "") + (big ? " big" : "");
  const box = px ? { width: px, height: px, minWidth: px, borderRadius: Math.round(px * 0.28) } : void 0;
  if (broken) return /* @__PURE__ */ import_react8.default.createElement("span", { className: cls, title: name, style: { background: bg, color: "#0f172a", ...box } }, name.slice(0, 1).toUpperCase());
  const dims = px || (big ? 38 : 18);
  return /* @__PURE__ */ import_react8.default.createElement("span", { className: cls, title: name, style: { background: bg, ...box } }, /* @__PURE__ */ import_react8.default.createElement(
    "img",
    {
      src: `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bg.replace("#", "")}&backgroundType=solid`,
      alt: name,
      width: dims,
      height: dims,
      loading: "lazy",
      onError: () => setBroken(true)
    }
  ));
}
function TaskProgress({ task }) {
  const st2 = taskSegments(task);
  const seg = (cls, n) => n > 0 ? /* @__PURE__ */ import_react8.default.createElement("i", { key: cls, className: cls, style: { width: `${st2.total ? n / st2.total * 100 : 0}%` } }) : null;
  return /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-task-progress" }, /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-task-progress-bar", "aria-hidden": "true" }, st2.total ? [seg("done", st2.done), seg("running", st2.running), seg("blocked", st2.blocked), seg("todo", st2.todo)] : /* @__PURE__ */ import_react8.default.createElement("i", { className: "todo", style: { width: "100%" } })), /* @__PURE__ */ import_react8.default.createElement("span", { className: "pl-task-progress-txt" }, `${st2.done}/${st2.total}`));
}

// src/client/lib/format.tsx
var h4 = import_react9.default.createElement;
var STATUS_LABEL = LEGACY_STATUS_LABEL;
var statusText2 = (s) => {
  const k = s && (TASK_STATUS_LABEL[s] || NODE_STATUS_LABEL[s] || STATUS_LABEL[s]);
  return k ? tr(k) : s || "";
};
var taskStatusText = (s) => s && TASK_STATUS_LABEL[s] ? tr(TASK_STATUS_LABEL[s]) : tr("ws.taskDirsStatusUnknown");
var nodeDisplayStatus = (n) => n && (n.displayStatus || n.status) || "";
var nodeStatusText = (s) => {
  const k = s && (NODE_STATUS_LABEL[s] || STATUS_LABEL[s]);
  return k ? tr(k) : s || "";
};
var taskStatusExtra = (t) => {
  if (!t) return "";
  if (t.status === "paused" && t.pausePhase === "draining") return tr(PAUSE_PHASE_LABEL.draining);
  if (taskStatusOf(t) === "completed" && t.outcome) {
    const k = TASK_OUTCOME_LABEL[String(t.outcome)];
    return k ? tr(k) : "";
  }
  return "";
};
var statusBadge = (s) => h4("span", { className: "pl-sbadge " + statusTone(s) }, statusText2(s));
var statusCell = (s) => h4("span", { className: "pl-pstatus " + (s || "") }, h4(StatusIcon, { status: s, size: 16 }), statusText2(s));
var PRIORITY_LABEL = ["pri.p0", "pri.p1", "pri.p2", "pri.p3", "pri.p4"];
var isPriority = (p) => p === 0 || p === 1 || p === 2 || p === 3 || p === 4;
var priorityLabel = (p) => isPriority(p) ? tr(PRIORITY_LABEL[p]) : "";
var priorityBadge = (p) => isPriority(p) ? `P${p}` : null;
var toMs = (v) => typeof v === "number" ? v : v instanceof Date ? v.getTime() : v ? Date.parse(v) : NaN;
var TIME_KEYS = { just_now: "time.just_now", minutes: "time.minutes_ago", hours: "time.hours_ago", yesterday: "time.yesterday_at", days: "time.days_ago", absolute: "time.absolute" };
var PLURAL_KEYS = { minutes: ["time.minutes_ago_one", "time.minutes_ago"], hours: ["time.hours_ago_one", "time.hours_ago"], days: ["time.days_ago_one", "time.days_ago"] };
var friendlyLabel = (f) => PLURAL_KEYS[f.kind] ? pluralText(f.amount, tr(PLURAL_KEYS[f.kind][0]), tr(PLURAL_KEYS[f.kind][1])) : f.kind === "yesterday" ? tr(TIME_KEYS.yesterday, { clock: f.clock }) : tr(TIME_KEYS[f.kind] || TIME_KEYS.absolute, { t: f.absolute });
var timeLabel = (iso) => {
  if (!iso) return "";
  const ms = toMs(iso);
  return Number.isFinite(ms) ? friendlyLabel(friendlyTime(ms)) : "";
};
var relativeTime = (iso) => timeLabel(iso);
var timeTitle = (value) => {
  const ms = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(ms) ? absoluteTime(ms) : "";
};
var friendlyTimeText = (value) => {
  const f = friendlyTime(toMs(value));
  return tr(TIME_KEYS[f.kind], { n: f.amount ?? "", clock: f.clock || "", absolute: f.absolute });
};
var friendlyTimeCell = (value) => h4("span", { className: "pl-time", title: friendlyTime(toMs(value)).absolute }, friendlyTimeText(value));
var clockOf = (ms) => {
  const d = new Date(Number(ms));
  return isNaN(d.getTime()) ? "" : d.toTimeString().slice(0, 5);
};
var ageText = (updatedAt, now = Date.now()) => {
  if (!updatedAt) return "";
  const ts4 = toMs(updatedAt);
  return Number.isFinite(ts4) ? friendlyLabel(friendlyTime(ts4, now)) : "";
};
var MACARON_COLORS2 = MACARON_COLORS;
var macaronFor2 = macaronFor;
var avatarBg2 = avatarBg;
var randomSeed2 = randomSeed;
function owner(agent, tier = null, avatarSize = 18) {
  return h4(
    "span",
    { className: "pl-flex", style: { display: "inline-flex", alignItems: "center", gap: 5, maxWidth: "100%", overflow: "hidden" } },
    h4("span", { className: "pl-owner-avatar" }, h4(Avatar, { agent, size: avatarSize })),
    h4("span", { className: "pl-owner-name", style: { overflow: "hidden", textOverflow: "ellipsis", flex: "0 1 auto" } }, agent?.displayName || agent?.name || "—"),
    tier ? h4("span", { className: "pl-badge " + String(tier).toLowerCase(), style: { flex: "none" } }, tier) : null
  );
}
function agentById(agents) {
  const m = new Map((Array.isArray(agents) ? agents : []).map((a) => [a.id, a]));
  for (const a of m.values()) if (String(a.id).startsWith("shared:agent:") && a.sourceId) m.set(`clone:agent:${a.sourceId}`, a);
  return m;
}
var isShared = (id) => String(id || "").startsWith("shared:");
var instantiateSummary = (result, trFn = tr) => trFn("toast.instantiateDone", { agents: (result?.agents || []).length, skills: (result?.skills || []).length, skipped: (result?.skipped || []).length });
var pressable = (onClick, extra = {}) => ({
  role: "button",
  tabIndex: 0,
  onClick,
  onKeyDown: (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick(e);
    }
  },
  ...extra
});
var formatBytes = (size) => {
  const n = Number(size) || 0;
  return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
};
var taskNormalNodes2 = taskNormalNodes;
var taskHumanBlocked = (t) => (t?.nodes || []).filter((n) => n.status === "blocked" && n.blockedReason === "human");
var taskAnyBlocked = (t) => (t?.nodes || []).some((n) => n.status === "blocked");
var taskCurrentNode = (t) => {
  const ns = taskNormalNodes2(t);
  return ns.find((n) => n.status === "running") || ns.find((n) => n.status === "blocked") || ns.find((n) => n.status !== "done" && n.status !== "terminated" && n.isReady) || null;
};
var taskSegments2 = taskSegments;
var taskRank = (t) => {
  const st2 = taskStatusOf(t);
  return taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : st2 === "running" ? 2 : st2 === "not_started" ? 3 : 4;
};
var taskCountText = (n) => pluralText(n, tr("tasks.groupCountOne"), tr("tasks.groupCount"));
function groupAggregate(groupTasks) {
  const count = (pred, key) => {
    const n = groupTasks.filter(pred).length;
    return n ? tr(key, { n }) : "";
  };
  return [
    count((t) => taskHumanBlocked(t).length > 0, "tasks.aggPending"),
    count((t) => !taskHumanBlocked(t).length && taskAnyBlocked(t), "tasks.aggBlocked"),
    count((t) => !taskAnyBlocked(t) && taskStatusOf(t) === "running", "tasks.aggRunning"),
    count((t) => !taskAnyBlocked(t) && taskStatusOf(t) === "not_started", "tasks.aggTodo")
  ].filter(Boolean).slice(0, 2).join(" · ");
}
var taskMatches = (t, q) => !q || [t.title, t.displayId, t.graphName].some((v) => String(v || "").toLowerCase().includes(q));
function wfGuardText(raw) {
  if (!raw) return "";
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === "object") return String(v.condition || v.reason || v.when || v.text || "");
  } catch {
  }
  return String(raw);
}
var wfGuardJson = (text2) => String(text2 || "").trim() ? JSON.stringify({ condition: String(text2).trim() }) : "";
function wfMetaLine(graph, scope) {
  const n = scope === "global" || graph.taskCount == null ? NaN : Number(graph.taskCount);
  return [Number.isFinite(n) ? pluralText(n, tr("plural.taskOne"), tr("plural.task")) : null, tr("common.updatedAge", { age: relativeTime(graph.updatedAt) || "—" })].filter(Boolean).join(" · ");
}
var usageOf = (agentId, graphs) => (graphs || []).flatMap((g) => (g.nodes || []).filter((n) => n.agentId === agentId).map((n) => ({ graph: g.name, node: n.name })));
var agentKeyOf = (name) => String(name || "").trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || `agent-${Date.now().toString(36)}`;
var slugifyName = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48);
var AGENT_SLUG_RE = /^[a-z0-9_]{1,48}$/;
var graphSessionKeyOf = (agentId) => "s_" + (String(agentId || "").replace(/^clone:agent:/i, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "x");
var strListOf = (v) => Array.isArray(v) ? [...new Set(v.map((x2) => String(x2 ?? "").trim()).filter(Boolean))] : [];
var srcTagOf = (a, scope) => scope === "global" || isShared(a && a.id) ? tr("workflows.srcGlobal") : tr("workflows.srcOwn");
var normalizeModelName = (raw) => {
  const s = String(raw || ""), i = s.lastIndexOf("|");
  return (i >= 0 ? s.slice(i + 1).trim() : s.trim()) || String(raw || "");
};
var catalogModelOptions = (catalog) => (catalog?.providers || []).flatMap((p) => (p.models || []).map((m) => ({
  value: `${p.id}/${m.id}`,
  label: normalizeModelName(m.name || m.id),
  sub: `${p.id}/${m.id}`,
  group: p.name || p.id,
  keywords: `${p.id} ${p.name || ""} ${m.id} ${m.name || ""}`
})));
var formatModelOption = (v) => String(v || "").replace(":", "/");
function modelDisplayLabel(v, catalogOrOptions) {
  const s = String(v || "");
  if (Array.isArray(catalogOrOptions)) {
    const o = catalogOrOptions.find((x2) => x2.value === s);
    if (o) return o.label;
  }
  const slash = s.indexOf("/"), colon = s.indexOf(":"), i = slash > 0 ? slash : colon;
  const provider = i > 0 ? s.slice(0, i) : "", id = i > 0 ? s.slice(i + 1) : s;
  for (const p of catalogOrOptions?.providers || []) {
    if (provider && p.id !== provider) continue;
    const m = (p.models || []).find((x2) => x2.id === id);
    if (m) {
      const label = normalizeModelName(m.name || m.id);
      return label.replace(/^[^\p{L}\p{N}]+/u, "") || label;
    }
  }
  return id;
}

// src/client/bridge/composer.tsx
var FROZEN_PHASES = ["adjudicating", "submitting", "sending"];
var NO_SESSION = { ok: false, reason: "no-session" };
var REFUSED = { ok: false, reason: "refused" };
var svc = (ctx, name) => {
  try {
    return ctx && typeof ctx.get === "function" ? ctx.get(name) : null;
  } catch {
    return null;
  }
};
var focus = (input) => {
  try {
    input.focus();
  } catch {
  }
};
function detectAppendOffset(snapshot) {
  const draft = String(snapshot?.draft || ""), occ = Array.isArray(snapshot?.occurrences) ? snapshot.occurrences : [];
  const token = snapshot?.phase === "claimed" && snapshot.claim && draft.indexOf(String(snapshot.claim.token)) === 0 ? String(snapshot.claim.token) : "";
  const fold = (text2, list, offset) => {
    const target = Math.max(0, Math.min(offset, text2.length));
    let shrink = 0;
    for (const item of list) {
      if (target >= item.offset + item.length) {
        shrink += item.length - 1;
        continue;
      }
      if (target > item.offset) return item.offset - shrink + 1;
      break;
    }
    return target - shrink;
  };
  if (!token) return fold(draft, occ, draft.length);
  const rest = draft.slice(token.length);
  return 1 + fold(rest, occ.filter((i) => i.offset >= token.length).map((i) => ({ offset: i.offset - token.length, length: i.length })), rest.length);
}
function resolveComposer(ctx, sessionId) {
  if (!sessionId) return null;
  const sessions = svc(ctx, "sessions") || ctx?.sessions || null, conversation = svc(ctx, "conversation") || null;
  if (!sessions || !conversation || typeof sessions.scope !== "function") return null;
  let actx = null, input = null, snapshot = null;
  try {
    actx = sessions.scope(sessionId);
  } catch {
    actx = null;
  }
  if (!actx) return null;
  try {
    input = conversation.input.for(actx);
  } catch {
    input = null;
  }
  if (!input?.state || typeof input.state.getSnapshot !== "function") return null;
  try {
    snapshot = input.state.getSnapshot();
  } catch {
    return null;
  }
  return { actx, input, snapshot };
}
function appendToComposer(ctx, sessionId, text2) {
  const resolved = resolveComposer(ctx, sessionId);
  if (!resolved) return NO_SESSION;
  const { actx, input, snapshot } = resolved, draft = String(snapshot.draft || "");
  const appended = (draft.trim() === "" || /\s$/.test(draft) ? "" : " ") + text2;
  const hasChips = Array.isArray(snapshot.occurrences) && snapshot.occurrences.length > 0 || snapshot.phase === "claimed";
  if (!FROZEN_PHASES.includes(snapshot.phase) && hasChips) {
    try {
      const at2 = detectAppendOffset(snapshot);
      if (snapshot.draftRev !== void 0) {
        actx.emit("slash/input-insert-text", { text: appended, span: { draftRev: snapshot.draftRev, start: at2, end: at2 } });
        if (input.state.getSnapshot().draftRev !== snapshot.draftRev) {
          focus(input);
          return { ok: true };
        }
      }
    } catch {
    }
  }
  try {
    input.setDraft(draft + appended);
    if (String(input.state.getSnapshot().draft || "") !== draft + appended) return REFUSED;
    focus(input);
    return { ok: true };
  } catch {
    return REFUSED;
  }
}
function insertPathReference(ctx, sessionId, info) {
  const resolved = resolveComposer(ctx, sessionId);
  if (!resolved) return NO_SESSION;
  const rel = String(info.rel || "");
  const ref = { source: "piline", ref: String(info.abs || rel), label: String(info.label || rel.split("/").pop() || rel), appearance: info.kind === "dir" ? "folder" : "file", clipboardText: rel };
  try {
    if (typeof resolved.input.addReferences === "function" && resolved.input.addReferences([ref])) {
      focus(resolved.input);
      return { ok: true };
    }
  } catch {
  }
  return appendToComposer(ctx, sessionId, rel);
}
async function runTask(act, taskId, setToast = null, ctx = null, sessionId = null, task = null) {
  const label = task ? `${task.displayId || ""} ${task.title || ""}`.trim() : "";
  const instruction = tr("tasks.startInstruction", { id: taskId, label: label || taskId });
  if (ctx && sessionId) {
    const put = appendToComposer(ctx, sessionId, instruction);
    if (put.ok) {
      if (setToast) setToast({ text: tr("toast.taskStartFilled") });
      return { ok: true, filled: true };
    }
  }
  const r = await act("task.run", { taskId }, null);
  if (!r.ok && /Unknown action/i.test(r.error || "")) return act("task.start", { taskId }, tr("toast.taskStartedFallback"));
  if (r.ok && setToast) setToast({ text: tr("toast.taskStarted") });
  return r;
}
var runTaskFromPanel = runTask;

// src/client/components/Modal.tsx
var import_react10 = __toESM(require_react(), 1);
var FOCUSABLE = 'input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])';
function useDialogFocus(panelRef, onClose, active = true) {
  (0, import_react10.useEffect)(() => {
    if (!active) return;
    const panel = panelRef.current, prev = document.activeElement, focusIn = (el) => {
      try {
        el?.focus();
      } catch {
      }
    };
    focusIn(panel?.querySelector(FOCUSABLE));
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((x2) => !x2.disabled);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        focusIn(last);
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        focusIn(first);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      focusIn(prev);
    };
  }, [onClose, active]);
}
function EscapeCatch({ onEscape }) {
  (0, import_react10.useEffect)(() => {
    const f = (e) => {
      if (e.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onEscape]);
  return null;
}
function useScopeRect(ref, scopeOf, hostSelector, enabled = true) {
  const [rect, setRect] = (0, import_react10.useState)(null);
  (0, import_react10.useEffect)(() => {
    if (!enabled) return;
    const apply3 = () => setRect(scopeOf(ref.current));
    apply3();
    window.addEventListener("resize", apply3);
    const host = ref.current?.closest?.(hostSelector), ro = typeof ResizeObserver !== "undefined" && host ? new ResizeObserver(apply3) : null;
    ro?.observe(host);
    return () => {
      window.removeEventListener("resize", apply3);
      ro?.disconnect();
    };
  }, [enabled]);
  return rect;
}
var scopedStyle = (rect) => ({
  left: `${rect ? rect.left : 0}px`,
  top: `${rect ? rect.top : 0}px`,
  width: `${rect ? rect.width : 0}px`,
  height: `${rect ? rect.height : 0}px`,
  visibility: rect ? "visible" : "hidden"
});
function Modal({ onClose, children, label, scope, wide }) {
  const panelRef = (0, import_react10.useRef)(null), modalRef = (0, import_react10.useRef)(null);
  const rect = useScopeRect(modalRef, scopeRectOf, ".pl-root", !!scope);
  useDialogFocus(panelRef, onClose);
  (0, import_react10.useEffect)(() => {
    if (scope && rect && panelRef.current) try {
      (panelRef.current.querySelector(FOCUSABLE) || panelRef.current).focus();
    } catch {
    }
  }, [scope, rect]);
  return /* @__PURE__ */ import_react10.default.createElement("div", { ref: modalRef, className: "pl-modal" + (scope ? " pl-modal-scope" : ""), style: scope ? scopedStyle(rect) : void 0, onClick: onClose, role: "presentation" }, /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-modal-panel" + (wide ? " pl-modal-wide" : ""), ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": label }, children));
}
function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  title,
  armedTitle,
  className = "pl-button",
  armedClassName = " danger",
  resetMs,
  timeoutMs,
  role,
  ariaLabel,
  stopPropagation,
  type = "button",
  ...rest
}) {
  const [armed, setArmed] = (0, import_react10.useState)(false), ms = resetMs ?? timeoutMs ?? 3e3;
  (0, import_react10.useEffect)(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), ms);
    return () => clearTimeout(t);
  }, [armed, ms]);
  (0, import_react10.useEffect)(() => {
    if (disabled) setArmed(false);
  }, [disabled]);
  const tip = armed ? armedTitle || title : title;
  return /* @__PURE__ */ import_react10.default.createElement("button", { type, role, className: className + (armed ? armedClassName : ""), disabled, title: tip, "aria-label": ariaLabel || tip, onClick: (e) => {
    if (stopPropagation) e.stopPropagation();
    if (disabled) return;
    if (!armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    onConfirm();
  }, ...rest }, armed ? confirmLabel : label);
}
function PromptDialog({ heading, fields, confirmText, busy, onClose, onSubmit }) {
  const [values, setValues] = (0, import_react10.useState)(() => Object.fromEntries(fields.map((f) => [f.key, f.value ?? (f.type === "select" ? f.options?.[0]?.value ?? "" : "")])));
  const [error, setError] = (0, import_react10.useState)(null);
  const submit = async () => {
    for (const f of fields) if (f.required && !String(values[f.key] ?? "").trim()) {
      setError(tr("validation.requiredField", { field: f.label }));
      return;
    }
    const res = await onSubmit(values);
    if (res && res.ok === false) setError(errText(res.error, res.code));
  };
  return /* @__PURE__ */ import_react10.default.createElement(Modal, { onClose, label: heading }, /* @__PURE__ */ import_react10.default.createElement("h2", null, heading), fields.map((f, i) => {
    const id = `pl-f-${f.key}-${i}`, props = { id, value: values[f.key], onChange: (e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value })) };
    return /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-field", key: f.key }, /* @__PURE__ */ import_react10.default.createElement("label", { htmlFor: id }, f.label), f.type === "select" ? /* @__PURE__ */ import_react10.default.createElement("select", { ...props, className: "pl-select" }, (f.options || []).map((o) => /* @__PURE__ */ import_react10.default.createElement("option", { key: o.value, value: o.value }, o.label))) : f.type === "textarea" ? /* @__PURE__ */ import_react10.default.createElement("textarea", { ...props, className: "pl-textarea", placeholder: f.placeholder || "" }) : /* @__PURE__ */ import_react10.default.createElement("input", { ...props, className: "pl-input", placeholder: f.placeholder || "" }));
  }), error ? /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-error", style: { marginBottom: 10 } }, error) : null, /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-edit-actions" }, /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-button primary", disabled: busy, onClick: submit }, confirmText || tr("common.confirm"))));
}

// src/client/features/tasks/TaskWorkspace.tsx
var import_react23 = __toESM(require_react(), 1);

// src/client/bridge/resource.tsx
var svc2 = (ctx, name) => (ctx && typeof ctx.get === "function" ? ctx.get(name) : null) || ctx?.[name] || null;
var dshFileUri = (absPath) => "dsh-resource://file/absolute/" + String(absPath || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
var openWorkspaceResource = (ctx, absPath) => {
  try {
    const sidebar = svc2(ctx, "sidebarRight");
    if (!absPath || typeof sidebar?.openResource !== "function") return false;
    sidebar.openResource(dshFileUri(absPath));
    return true;
  } catch {
    return false;
  }
};
var openAgentSession = (ctx, sessionId) => {
  try {
    const uiWs = svc2(ctx, "uiWorkspace");
    if (!sessionId || typeof uiWs?.openSession !== "function") return false;
    uiWs.openSession(sessionId);
    try {
      const sidebar = svc2(ctx, "sidebarRight");
      if (typeof sidebar?.openTabIn === "function") sidebar.openTabIn(sessionId, TAB_KIND);
    } catch {
    }
    return true;
  } catch {
    return false;
  }
};
async function copyToClipboard(text2) {
  const value = String(text2 ?? "");
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(ta);
    return Boolean(copied);
  } catch {
    return false;
  }
}

// src/client/features/agents/AgentTree.tsx
var import_react11 = __toESM(require_react(), 1);

// src/client/features/agents/treeSort.ts
var TREE_SORTS = ["recent", "title"];
var normalizeTreeSort = (v) => v === "title" ? "title" : "recent";
var num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
var collate = new Intl.Collator("zh-Hans-CN", { numeric: true, sensitivity: "base" });
function sortTreeRoots(roots, sort, pick2) {
  const list = roots.map((node, i) => ({ node, i }));
  if (sort === "title") {
    list.sort((a, b) => {
      const ta = String(pick2(a.node).title ?? "").trim(), tb = String(pick2(b.node).title ?? "").trim();
      if (!ta || !tb) return ta === tb ? a.i - b.i : ta ? -1 : 1;
      return collate.compare(ta, tb) || a.i - b.i;
    });
  } else {
    list.sort((a, b) => {
      const la = num(pick2(a.node).lastActive), lb = num(pick2(b.node).lastActive);
      if (!la || !lb) return la === lb ? a.i - b.i : la ? -1 : 1;
      return lb - la || a.i - b.i;
    });
  }
  return list.map((x2) => x2.node);
}

// src/client/features/agents/treeFilter.ts
var normalizeTreeShowClosed = (v) => v === true;
var normalizeTreeShowArchived = (v) => v === true;
var isArchived = (node) => node?.archivedAt != null;
function pruneArchivedRows(nodes, showArchived) {
  if (!Array.isArray(nodes)) return [];
  if (showArchived) return [...nodes];
  const out = [];
  for (const node of nodes) {
    if (isArchived(node)) continue;
    const kids = node?.children;
    if (Array.isArray(kids) && kids.length) {
      const kept = pruneArchivedRows(kids, false);
      if (kept.length !== kids.length || kept.some((k, i) => k !== kids[i])) {
        out.push({ ...node, children: kept });
        continue;
      }
    }
    out.push(node);
  }
  return out;
}
var hasArchivedRows = (nodes) => (Array.isArray(nodes) ? nodes : []).some((n) => isArchived(n) || Array.isArray(n?.children) && hasArchivedRows(n.children));
function rootTaskClosed(root, taskById) {
  const t = taskById?.get(String(root?.taskId ?? ""));
  if (t) return isClosedTaskStatus(taskStatusOf(t));
  return root?.taskClosed === true;
}
function visibleTreeRoots(roots, opts) {
  const byId = opts.taskById ?? null, showArchived = opts.showArchived === true;
  const kept = roots.filter((root) => {
    if (!showArchived && isArchived(root)) return false;
    if (byId && !byId.has(String(root?.taskId ?? ""))) return false;
    return !!opts.showClosed || !rootTaskClosed(root, byId);
  });
  return pruneArchivedRows(kept, showArchived);
}
function matchesTreeState(state, filter) {
  if (filter === "all") return true;
  if (filter === "closed") return state === "closed" || state === "failed";
  return String(state ?? "") === filter;
}
function countTreeStates(nodes, opts = {}) {
  const counts = { planned: 0, running: 0, idle: 0, closed: 0, failed: 0 };
  const showArchived = opts.showArchived === true;
  for (const n of nodes) {
    if (!showArchived && isArchived(n)) continue;
    const s = String(n?.state ?? "");
    if (s in counts) counts[s]++;
  }
  return counts;
}
function pruneTree(node, pred) {
  const kids = (node?.children || []).map((c) => pruneTree(c, pred)).filter(Boolean);
  return pred(node) || kids.length ? { ...node, children: kids } : null;
}
function chatTreeRoots(chats, statuses) {
  return (Array.isArray(chats) ? chats : []).filter((c) => c && c.sessionId).map((c) => {
    const name = String(c.agentName || c.displayName || c.sessionId), state = statuses.includes(String(c.status)) ? String(c.status) : "idle";
    return {
      key: `chat-${String(c.id)}`,
      chat: true,
      sessionId: String(c.sessionId),
      sessionRowId: String(c.id),
      role: "solo",
      name,
      label: name,
      agentRef: c.agentRef || null,
      agentName: name,
      avatarSeed: c.avatarSeed || name,
      avatarColor: c.avatarColor || null,
      state,
      status: state,
      lastActive: Number(c.lastActiveAt || c.spawnedAt || 0) || null,
      archivedAt: c.archivedAt ?? null,
      taskId: null,
      taskTitle: null,
      taskClosed: false,
      agentRole: null,
      children: [],
      depth: 0
    };
  });
}
var visibleChatRoots = (roots, opts) => roots.filter((r) => (opts.showArchived === true || !isArchived(r)) && (!!opts.showClosed || !(r?.state === "closed" || r?.state === "failed")));

// src/client/features/agents/AgentTree.tsx
var menuSeq = 0;
function TreeMenu({ label, icon, value, items, onPick, checkItems }) {
  const [open, setOpen] = (0, import_react11.useState)(false);
  const wrapRef = (0, import_react11.useRef)(null);
  const [panelId] = (0, import_react11.useState)(() => "pl-tree-menu-" + ++menuSeq);
  (0, import_react11.useEffect)(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);
  return /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree-dd", ref: wrapRef }, /* @__PURE__ */ import_react11.default.createElement("button", { type: "button", className: "pl-button pl-icon-btn pl-tree-dd-btn" + (open ? " open" : ""), "aria-haspopup": "true", "aria-expanded": open, "aria-controls": panelId, "aria-label": label, title: label, onClick: () => setOpen((v) => !v) }, icon), open ? /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree-dd-pop", id: panelId, role: "listbox", "aria-label": label }, items.map((it2) => /* @__PURE__ */ import_react11.default.createElement("button", { key: it2.key, type: "button", role: "option", "aria-selected": it2.key === value, className: "pl-tree-dd-opt" + (it2.key === value ? " on" : ""), onClick: () => {
    onPick(it2.key);
    setOpen(false);
  } }, /* @__PURE__ */ import_react11.default.createElement("span", { className: "txt" }, it2.text), /* @__PURE__ */ import_react11.default.createElement("span", { className: "chk" }))), (checkItems || []).map((c) => /* @__PURE__ */ import_react11.default.createElement("button", { key: c.text, type: "button", role: "checkbox", "aria-checked": c.checked, className: "pl-tree-dd-opt pl-tree-dd-check" + (c.checked ? " on" : ""), onClick: () => c.onToggle() }, /* @__PURE__ */ import_react11.default.createElement("span", { className: "txt" }, c.text), /* @__PURE__ */ import_react11.default.createElement("span", { className: "chk" })))) : null, open ? /* @__PURE__ */ import_react11.default.createElement(EscapeCatch, { onEscape: () => setOpen(false) }) : null);
}
var TREE_STATE_LABEL = SESSION_STATUS_LABEL;
var SORT_LABEL = { recent: "agents.tree.sort.recent", title: "agents.tree.sort.title" };
var FILTER_KEYS = ["all", ...TREE_FILTER_STATES];
var FILTER_LABEL = { all: "agents.tree.f.all", ...Object.fromEntries(TREE_FILTER_STATES.map((s) => [s, TREE_STATE_LABEL[s]])) };
var treeStateOf = (t) => SESSION_STATUSES.includes(t.state) ? t.state : t.status === "running" ? "running" : "idle";
var bootStatusF = (raw) => raw === "running" || raw === "closed" ? raw : "all";
var treeSortPick = (n) => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });
var flatOf = (list, acc = []) => {
  for (const n of list) {
    acc.push(n);
    flatOf(n.children || [], acc);
  }
  return acc;
};
function AgentTree({ treeData, agents, instances, tasks, chats, onOpen, hideTitle, sessionId, setToast }) {
  void agents;
  const instBySession = new Map((instances || []).map((i) => [String(i.id), i]));
  const ui0 = (0, import_react11.useRef)(null);
  if (ui0.current === null) ui0.current = loadTreeUi();
  const [statusF, setStatusF] = (0, import_react11.useState)(bootStatusF(ui0.current.status));
  const [showClosed, setShowClosed] = (0, import_react11.useState)(() => normalizeTreeShowClosed(ui0.current.showClosed));
  const [showArchived, setShowArchived] = (0, import_react11.useState)(() => normalizeTreeShowArchived(ui0.current.showArchived));
  const [sort, setSort] = (0, import_react11.useState)(() => normalizeTreeSort(ui0.current.sort));
  const [collapsed, setCollapsed] = (0, import_react11.useState)(() => new Set(Array.isArray(ui0.current.collapsed) ? ui0.current.collapsed : [])), [pop, setPop] = (0, import_react11.useState)(null);
  const [pendingId, setPendingId] = (0, import_react11.useState)(null), [actionError, setActionError] = (0, import_react11.useState)(null);
  const popTimer = (0, import_react11.useRef)(null), bootRef = (0, import_react11.useRef)(false);
  (0, import_react11.useEffect)(() => {
    saveTreeUi({ status: statusF, sort, collapsed: [...collapsed], showClosed, showArchived });
  }, [statusF, sort, collapsed, showClosed, showArchived]);
  (0, import_react11.useEffect)(() => () => clearTimeout(popTimer.current), []);
  const nested = Array.isArray(treeData) ? treeData : [];
  const taskById = new Map((Array.isArray(tasks) ? tasks : []).map((t) => [String(t?.id), t]));
  const scoped = visibleTreeRoots(nested, { showClosed, showArchived, taskById });
  const allChatRoots = chatTreeRoots(chats, SESSION_STATUSES);
  const chatScoped = visibleChatRoots(allChatRoots, { showClosed, showArchived });
  const shown = flatOf([...scoped, ...chatScoped]), stateCounts = countTreeStates(shown, { showArchived });
  const counts = { ...stateCounts, all: shown.length, closed: stateCounts.closed + stateCounts.failed };
  const hiddenByArchive = !showArchived && (hasArchivedRows(nested) || hasArchivedRows(allChatRoots));
  let items = sortTreeRoots([...scoped, ...chatScoped], sort, treeSortPick);
  if (statusF !== "all") items = items.map((n) => pruneTree(n, (x2) => matchesTreeState(treeStateOf(x2), statusF))).filter(Boolean);
  (0, import_react11.useEffect)(() => {
    if (!bootRef.current && shown.length) {
      bootRef.current = true;
      if (!items.length) setStatusF("all");
    }
  }, [shown.length, items.length]);
  const toggleArchived = async (t) => {
    const id = String(t.sessionRowId || "");
    if (!id || pendingId) return;
    setPendingId(id);
    setActionError(null);
    const r = await postAction("workspace", isArchived(t) ? "agent.session.unarchive" : "agent.session.archive", { id }, sessionId);
    setPendingId(null);
    if (!r.ok) {
      const msg = errText(r.error, r.code);
      setActionError(msg);
      if (typeof setToast === "function") setToast({ text: msg, kind: "error" });
    }
  };
  const collapseAll = () => setCollapsed(new Set(items.flatMap((n) => (n.children || []).length ? [String(n.key || n.sessionId)] : [])));
  const toggle = (key) => setCollapsed((prev) => {
    const next = new Set(prev);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });
  const renderRow = (t) => {
    const short = String(t.sessionId || "").replace(/^session-/, "").slice(0, 8), isRoot = !t.depth, kids = t.children || [], open = !collapsed.has(t.key);
    const name = t.label || t.name || short || t.key, when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : "";
    const state = treeStateOf(t), stateWord = tr(TREE_STATE_LABEL[state]);
    const sess = t.sessionRowId ? instBySession.get(String(t.sessionRowId)) : null;
    const archived = isArchived(t), canArchive = Boolean(t.sessionRowId) && ["L1", "L2", "solo"].includes(String(t.role || (t.chat ? "solo" : "")));
    return /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree-item", key: t.key }, /* @__PURE__ */ import_react11.default.createElement(
      "div",
      {
        className: "pl-tree-row" + (archived ? " is-archived" : ""),
        role: "button",
        tabIndex: 0,
        style: { paddingLeft: (isRoot ? 2 : 2 + t.depth * 16) + "px" },
        "aria-label": tr("agents.openChat", { name }),
        onClick: () => onOpen && t.sessionId && onOpen(t.sessionId),
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen && t.sessionId && onOpen(t.sessionId);
          }
        },
        onPointerEnter: () => {
          clearTimeout(popTimer.current);
          popTimer.current = setTimeout(() => setPop(t.key), 400);
        },
        onPointerLeave: () => {
          clearTimeout(popTimer.current);
          setPop(null);
        }
      },
      /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-tree-sym" }, t.chat ? /* @__PURE__ */ import_react11.default.createElement(DotIcon, { size: 6, className: "pl-tree-dot" }) : kids.length ? /* @__PURE__ */ import_react11.default.createElement("button", { type: "button", className: "pl-tree-fold", "aria-expanded": open, "aria-label": tr(open ? "agents.tree.collapse" : "agents.tree.expand"), onClick: (e) => {
        e.stopPropagation();
        toggle(t.key);
      }, onKeyDown: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react11.default.createElement(FoldIcon, { open, size: 13 })) : isRoot ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-tree-fold leaf", "aria-hidden": "true" }, /* @__PURE__ */ import_react11.default.createElement(FoldIcon, { size: 13 })) : null),
      /* @__PURE__ */ import_react11.default.createElement(Avatar, { agent: { name, avatarSeed: t.avatarSeed || t.name || t.sessionId || t.key, avatarColor: t.avatarColor }, size: 16 }),
      /* @__PURE__ */ import_react11.default.createElement("span", { className: "n", title: name }, name),
      sess?.sessionName ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-tree-sessn", title: sess.sessionName }, sess.sessionName) : null,
      /* @__PURE__ */ import_react11.default.createElement("span", { className: "s", title: stateWord }, /* @__PURE__ */ import_react11.default.createElement(StatusIcon, { status: state, size: 14, label: stateWord })),
      canArchive ? /* @__PURE__ */ import_react11.default.createElement(
        "button",
        {
          type: "button",
          className: "pl-tree-arch",
          disabled: pendingId === String(t.sessionRowId),
          "aria-label": tr(archived ? "agents.tree.unarchive" : "agents.tree.archive"),
          title: tr(archived ? "agents.tree.unarchive" : "agents.tree.archive"),
          onClick: (e) => {
            e.stopPropagation();
            void toggleArchived(t);
          },
          onKeyDown: (e) => e.stopPropagation()
        },
        archived ? /* @__PURE__ */ import_react11.default.createElement(UnarchiveIcon, null) : /* @__PURE__ */ import_react11.default.createElement(ArchiveIcon, null)
      ) : null
    ), pop === t.key ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-tree-pop", role: "tooltip" }, archived ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-tree-pop-archived" }, tr("agents.tree.archivedBadge")) : null, /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.f.status")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, stateWord), t.chat ? /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popKind")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, tr("agents.tree.chatTag")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popSession")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, name), /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popAgent")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, t.agentName || "—")) : /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popRole")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, t.agentRole || "—"), /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popInstance")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, t.sessionRowId || t.sessionIdRef || "—"), t.depth === 0 ? /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popTask")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, t.taskTitle || "—")) : null, t.depth >= 1 ? /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popNode")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, t.nodeName || "—")) : null), /* @__PURE__ */ import_react11.default.createElement("span", { className: "k" }, tr("agents.tree.popLastActive")), /* @__PURE__ */ import_react11.default.createElement("span", { className: "v" }, when || tr("agents.tree.noActivity"))) : null);
  };
  const renderTree = (node) => [renderRow(node), ...(collapsed.has(node.key) ? [] : node.children || []).flatMap(renderTree)];
  return /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree" }, hideTitle ? null : /* @__PURE__ */ import_react11.default.createElement("h4", null, tr("agents.tree.title")), /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree-filters" }, /* @__PURE__ */ import_react11.default.createElement(
    TreeMenu,
    {
      label: `${tr("agents.tree.f.btn")} · ${tr(FILTER_LABEL[statusF])} (${counts[statusF] || 0})`,
      icon: /* @__PURE__ */ import_react11.default.createElement(FunnelIcon, null),
      value: statusF,
      onPick: setStatusF,
      items: FILTER_KEYS.map((k) => ({ key: k, text: `${tr(FILTER_LABEL[k])} (${counts[k] || 0})` })),
      checkItems: [
        { text: tr("agents.tree.f.showClosed"), checked: showClosed, onToggle: () => setShowClosed((v) => !v) },
        { text: tr("agents.tree.f.showArchived"), checked: showArchived, onToggle: () => setShowArchived((v) => !v) }
      ]
    }
  ), /* @__PURE__ */ import_react11.default.createElement(
    TreeMenu,
    {
      label: tr("agents.tree.sort.btn"),
      icon: /* @__PURE__ */ import_react11.default.createElement(SortIcon, null),
      value: sort,
      onPick: (k) => setSort(normalizeTreeSort(k)),
      items: TREE_SORTS.map((k) => ({ key: k, text: tr(SORT_LABEL[k]) }))
    }
  ), /* @__PURE__ */ import_react11.default.createElement("button", { type: "button", className: "pl-button pl-icon-btn", title: tr("common.collapseAll"), "aria-label": tr("common.collapseAll"), onClick: collapseAll }, /* @__PURE__ */ import_react11.default.createElement(ChevronsIcon, { up: true, size: 13 }))), actionError ? /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-error pl-tree-error", role: "alert" }, actionError) : null, !items.length ? /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree-empty" }, shown.length ? /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("strong", null, tr("agents.tree.f.empty")), /* @__PURE__ */ import_react11.default.createElement("span", null, `${tr("agents.tree.f.status")}：${statusF === "all" ? tr("agents.tree.f.all") : tr(TREE_STATE_LABEL[statusF] || "agents.tree.f.all")}`)) : hiddenByArchive ? /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("strong", null, tr("agents.tree.archivedEmpty")), /* @__PURE__ */ import_react11.default.createElement("span", null, tr("agents.tree.archivedEmptyHint"))) : /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("strong", null, tr(nested.length || chatScoped.length ? "agents.tree.noAgents" : "empty.tree")), /* @__PURE__ */ import_react11.default.createElement("span", null, tr("empty.treeHint")))) : items.map((root) => /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-tree-group", key: root.key }, renderTree(root))));
}

// src/client/features/tasks/TasksView.tsx
var import_react22 = __toESM(require_react(), 1);

// src/client/components/ColumnOrderEditor.tsx
var import_react12 = __toESM(require_react(), 1);
var TASK_COLUMN_LABELS = {
  id: "tasks.colId",
  title: "tasks.colName",
  priority: "tasks.colPriority",
  module: "tasks.colModule",
  stage: "tasks.colCurrent",
  owner: "tasks.headOwner",
  progress: "tasks.colProgress",
  updated: "tasks.colUpdated",
  status: "tasks.headStatus"
};
var asColumn = (id) => TASK_COLUMN_IDS.includes(id) ? id : "title";
function ColumnOrderList({ columns, onApply, variant = "inline" }) {
  const [order, setOrder] = (0, import_react12.useState)(() => columns.map(asColumn));
  const [dragId, setDragId] = (0, import_react12.useState)(null), [overId, setOverId] = (0, import_react12.useState)(null), [error, setError] = (0, import_react12.useState)(false);
  (0, import_react12.useEffect)(() => {
    setOrder(columns.map(asColumn));
  }, [columns.join(",")]);
  const commit = async (next) => {
    setOrder(next);
    setError(!await onApply(next));
  };
  const toggle = (id) => {
    const has = order.includes(id);
    if (has && TASK_REQUIRED_COLUMNS.includes(id)) return;
    commit(has ? order.filter((x2) => x2 !== id) : [...order, id]);
  };
  const moved = (from, to) => {
    if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
    const next = order.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  };
  const drop = (id) => {
    if (dragId === null) return;
    const next = moved(order.indexOf(dragId), order.indexOf(id));
    setDragId(null);
    setOverId(null);
    if (next) commit(next);
  };
  const inline = variant === "inline", prefix = inline ? "pl-ws-col-" : "pl-col-";
  const rows = [...order, ...TASK_COLUMN_IDS.filter((id) => !order.includes(id))];
  const items = rows.map((id) => {
    const shown = order.includes(id), required = TASK_REQUIRED_COLUMNS.includes(id), label = tr(TASK_COLUMN_LABELS[id]);
    return /* @__PURE__ */ import_react12.default.createElement(
      "div",
      {
        key: id,
        role: inline ? "listitem" : void 0,
        draggable: shown,
        className: (inline ? "pl-ws-colitem" : "pl-colpop-row") + (overId === id ? " over" : "") + (dragId === id ? " dragging" : ""),
        onDragStart: (e) => {
          if (!shown) return;
          setDragId(id);
          try {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", id);
          } catch {
          }
        },
        onDragOver: (e) => {
          if (!shown || dragId === null) return;
          e.preventDefault();
          if (overId !== id) setOverId(id);
        },
        onDragLeave: () => setOverId((v) => v === id ? null : v),
        onDrop: (e) => {
          if (!shown) return;
          e.preventDefault();
          drop(id);
        },
        onDragEnd: () => {
          setDragId(null);
          setOverId(null);
        }
      },
      /* @__PURE__ */ import_react12.default.createElement("input", { type: "checkbox", id: prefix + id, checked: shown, disabled: required, onChange: () => toggle(id) }),
      /* @__PURE__ */ import_react12.default.createElement("label", { htmlFor: prefix + id, title: required ? tr("tasks.colRequired") : "" }, label),
      inline && required ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "req" }, tr("ws.colRequiredTag")) : null,
      /* @__PURE__ */ import_react12.default.createElement(
        "button",
        {
          type: "button",
          className: "pl-colpop-grip",
          "aria-label": tr("tasks.colGripAria", { name: label }),
          title: tr("tasks.colDragHint"),
          tabIndex: shown ? 0 : -1,
          onKeyDown: (e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const next = moved(order.indexOf(id), order.indexOf(id) + (e.key === "ArrowUp" ? -1 : 1));
              if (next) commit(next);
            }
          }
        },
        "⠿"
      )
    );
  });
  const err = error ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-colpop-err" }, tr("tasks.colSaveFailed")) : null;
  if (!inline) return /* @__PURE__ */ import_react12.default.createElement(import_react12.default.Fragment, null, items, err);
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-ws-colwrap" }, /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-ws-collist", role: "list", "aria-label": tr("ws.columnsTitle") }, items), err);
}
function ColumnPicker({ columns, onApply, onClose }) {
  const boxRef = (0, import_react12.useRef)(null), [offset, setOffset] = (0, import_react12.useState)(null);
  (0, import_react12.useLayoutEffect)(() => {
    const box = boxRef.current, wrap = box?.parentElement, root = box?.closest(".pl-root");
    if (!box || !wrap || !root) return;
    const w = box.getBoundingClientRect().width || 252, wrapR = wrap.getBoundingClientRect(), rootR = root.getBoundingClientRect();
    setOffset(Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8)) - (wrapR.left - rootR.left));
  }, []);
  (0, import_react12.useEffect)(() => {
    const onDown = (e) => {
      const t = e.target;
      if (boxRef.current && !boxRef.current.contains(t) && !t?.closest(".pl-coltoggle")) onClose();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [onClose]);
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-colpop", ref: boxRef, role: "dialog", "aria-label": tr("tasks.colDialogTitle"), style: offset === null ? { visibility: "hidden", right: 0 } : { left: `${offset}px` } }, /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-colpop-head" }, /* @__PURE__ */ import_react12.default.createElement("span", null, tr("tasks.colDialogTitle")), /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react12.default.createElement("span", null, tr("tasks.colDragHint"))), /* @__PURE__ */ import_react12.default.createElement(ColumnOrderList, { columns, onApply, variant: "popover" }));
}

// src/client/components/TaskCells.tsx
var import_react13 = __toESM(require_react(), 1);

// src/shared/task-view.ts
function priorityColorKey(value) {
  if (value == null || value === "" || value === " ") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}
function bulkExpandState(tasks, groupIds) {
  const ids = Array.isArray(tasks) ? tasks.filter((t) => (t?.nodes || []).length).map((t) => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
function collapseToTasksState(groupIds) {
  return { openNodes: [], openedGroups: (groupIds || []).slice(), closedGroups: [] };
}

// src/client/components/TaskCells.tsx
var TimeCell = ({ at: at2 }) => /* @__PURE__ */ import_react13.default.createElement("span", { className: "pl-time", title: timeTitle(at2) }, relativeTime(at2) || "—");
var StatusCell = ({ row, size }) => {
  const st2 = row.displayStatus || row.status, extra = row.displayStatus ? "" : taskStatusExtra(row);
  return /* @__PURE__ */ import_react13.default.createElement("span", { className: "pl-tt-status " + statusTone(st2) }, /* @__PURE__ */ import_react13.default.createElement(StatusIcon, { status: st2, size }), /* @__PURE__ */ import_react13.default.createElement("span", { className: "txt" }, row.displayStatus ? nodeStatusText(st2) : statusText2(st2), extra ? /* @__PURE__ */ import_react13.default.createElement("span", { className: "pl-status-extra" }, " · " + extra) : null));
};
var PriorityCell = ({ priority }) => {
  const k = priorityColorKey(priority), pri = priorityBadge(priority);
  return k && pri ? /* @__PURE__ */ import_react13.default.createElement("span", { className: "pl-pri " + k }, pri) : null;
};

// src/client/features/tasks/StatusFilterMenu.tsx
var import_react14 = __toESM(require_react(), 1);

// src/shared/task-filter.ts
var ZEN_MODES = ["off", "todo", "focus"];
var isZenMode = (v) => ZEN_MODES.includes(v);
var ZEN_MODE_LABEL = { todo: "tasks.zenMode.todo", focus: "tasks.zenMode.focus" };
var ZEN_TODO_STATUSES = ["not_started", "running", "paused"];
function normalizeStatusSet(v) {
  const picked = Array.isArray(v) ? v : [];
  const list = TASK_STATUSES.filter((s) => picked.includes(s));
  return list.length ? list : [...TASK_STATUSES];
}
var isAllStatuses = (set) => TASK_STATUSES.every((s) => set.includes(s));
var isTodoStatusSet = (set) => set.length === ZEN_TODO_STATUSES.length && ZEN_TODO_STATUSES.every((s) => set.includes(s));
function toggleAllStatuses(_set) {
  return [...TASK_STATUSES];
}
function toggleStatus(set, s) {
  if (!set.includes(s)) return TASK_STATUSES.filter((x2) => x2 === s || set.includes(x2));
  const kept = set.filter((x2) => x2 !== s);
  return kept.length ? TASK_STATUSES.filter((x2) => kept.includes(x2)) : [...set];
}
function nextZenMode(mode) {
  return ZEN_MODES[(ZEN_MODES.indexOf(mode) + 1) % ZEN_MODES.length];
}
function nextFilterOnZenClick(state) {
  const mode = nextZenMode(state.zenMode);
  return { statusSet: mode === "todo" ? [...ZEN_TODO_STATUSES] : [...state.statusSet], zenMode: mode };
}
function zenAfterStatusChange(mode, nextSet) {
  if (mode === "focus") return "focus";
  return isTodoStatusSet(nextSet) ? "todo" : "off";
}
function reconcileTaskFilter(state) {
  if (state.zenMode === "todo") return { statusSet: [...ZEN_TODO_STATUSES], zenMode: "todo" };
  if (state.zenMode === "off" && isTodoStatusSet(state.statusSet)) return { statusSet: [...state.statusSet], zenMode: "todo" };
  return { statusSet: [...state.statusSet], zenMode: state.zenMode };
}
function readTaskFilterPrefs(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  let statusSet;
  if (Array.isArray(p.statusSet)) statusSet = normalizeStatusSet(p.statusSet);
  else {
    const legacy = String(p.filter ?? "all");
    statusSet = TASK_STATUSES.includes(legacy) ? [legacy] : [...TASK_STATUSES];
  }
  let zenMode;
  if (isZenMode(p.zenMode)) zenMode = p.zenMode;
  else zenMode = p.zen === true ? "todo" : "off";
  return { statusSet, zenMode };
}
var resetTaskFilter = () => ({ statusSet: [...TASK_STATUSES], zenMode: "off" });
function hasAttention(task) {
  const att = Array.isArray(task?.attention) ? task.attention : [];
  return att.some((k) => ATTENTION_FLAGS.includes(k));
}
function matchesTaskFilter(task, statusSet, zenMode) {
  const st2 = taskStatusOf(task);
  if (zenMode === "todo") return ZEN_TODO_STATUSES.includes(st2);
  if (zenMode === "focus") return hasAttention(task);
  return statusSet.includes(st2);
}

// src/client/features/tasks/StatusFilterMenu.tsx
var OPEN_DELAY = 120;
var CLOSE_DELAY = 260;
var panelSeq = 0;
function StatusFilterMenu({ statusSet, onChange, locked = false }) {
  const [open, setOpen] = (0, import_react14.useState)(false);
  const wrapRef = (0, import_react14.useRef)(null), timer = (0, import_react14.useRef)(null), hoverOpened = (0, import_react14.useRef)(false);
  const [panelId] = (0, import_react14.useState)(() => "pl-status-pop-" + ++panelSeq);
  const all = isAllStatuses(statusSet);
  const cancel = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  const schedule = (next, ms) => {
    cancel();
    timer.current = setTimeout(() => {
      timer.current = null;
      setOpen((was) => {
        hoverOpened.current = next && !was;
        return next;
      });
    }, ms);
  };
  const onButtonClick = () => {
    cancel();
    const pin = open && hoverOpened.current;
    hoverOpened.current = false;
    if (!pin) setOpen((v) => !v);
  };
  (0, import_react14.useEffect)(() => () => clearTimeout(timer.current), []);
  (0, import_react14.useEffect)(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);
  return /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-status-filter", ref: wrapRef, onPointerEnter: () => schedule(true, OPEN_DELAY), onPointerLeave: () => schedule(false, CLOSE_DELAY) }, /* @__PURE__ */ import_react14.default.createElement(
    "button",
    {
      type: "button",
      className: "pl-button pl-status-btn" + (all ? "" : " on"),
      "aria-haspopup": "true",
      "aria-expanded": open,
      "aria-controls": panelId,
      "aria-disabled": locked || void 0,
      title: tr("tasks.filter.statusTitle"),
      onClick: onButtonClick
    },
    /* @__PURE__ */ import_react14.default.createElement("span", { className: "lbl" }, all ? tr("tasks.filter.status") : tr("tasks.filter.statusN", { n: statusSet.length })),
    /* @__PURE__ */ import_react14.default.createElement(WsChevron, { open })
  ), open ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-status-pop" + (locked ? " locked" : ""), id: panelId, role: "group", "aria-label": tr("tasks.filter.status") }, /* @__PURE__ */ import_react14.default.createElement("label", { className: "pl-status-opt pl-status-all" + (all ? " on" : "") }, /* @__PURE__ */ import_react14.default.createElement("input", { type: "checkbox", checked: all, disabled: locked || all, onChange: () => onChange(toggleAllStatuses(statusSet)) }), /* @__PURE__ */ import_react14.default.createElement("span", { className: "txt" }, tr("tasks.filter.selectAll"))), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-status-sep", role: "separator" }), TASK_STATUSES.map((s) => {
    const on2 = statusSet.includes(s), last = on2 && statusSet.length === 1;
    return /* @__PURE__ */ import_react14.default.createElement("label", { key: s, className: "pl-status-opt" + (on2 ? " on" : ""), title: !locked && last ? tr("tasks.filter.keepOne") : void 0 }, /* @__PURE__ */ import_react14.default.createElement("input", { type: "checkbox", checked: on2, disabled: locked || last, onChange: () => onChange(toggleStatus(statusSet, s)) }), /* @__PURE__ */ import_react14.default.createElement(StatusIcon, { status: s, size: 13 }), /* @__PURE__ */ import_react14.default.createElement("span", { className: "txt" }, tr(TASK_STATUS_LABEL[s])));
  }), locked ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-status-lock" }, tr("tasks.filter.lockedHint")) : null) : null, open ? /* @__PURE__ */ import_react14.default.createElement(EscapeCatch, { onEscape: () => setOpen(false) }) : null);
}

// src/client/features/tasks/ZenButton.tsx
var import_react15 = __toESM(require_react(), 1);
function ZenButton({ mode, onChange }) {
  const on2 = mode !== "off", modeText = on2 ? tr(ZEN_MODE_LABEL[mode]) : "";
  return /* @__PURE__ */ import_react15.default.createElement(
    "button",
    {
      type: "button",
      className: "pl-zen" + (on2 ? " on " + mode : ""),
      "aria-pressed": on2,
      "aria-label": on2 ? `${tr("tasks.zen")} · ${modeText}` : tr("tasks.zen"),
      title: tr("tasks.zenHintTitle"),
      onClick: () => onChange(nextZenMode(mode))
    },
    /* @__PURE__ */ import_react15.default.createElement("span", { className: "lbl" }, tr("tasks.zen")),
    on2 ? /* @__PURE__ */ import_react15.default.createElement("span", { className: "mode" }, " · " + modeText) : null
  );
}

// src/client/components/FlowCanvasCore.tsx
var import_react16 = __toESM(require_react(), 1);

// src/shared/wf-coords.ts
var wfSizeOf = (role) => role === "start" || role === "end" ? { w: 46, h: 46 } : { w: 240, h: 108 };
var wfHasPos = (n) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);
function wfFlowLevels(nodes, edges, includeRework = false) {
  const keys = new Set(nodes.map((n) => n.key));
  const level = new Map(nodes.map((n) => [n.key, null]));
  const start = nodes.find((n) => n.nodeRole === "start");
  if (start) level.set(start.key, 0);
  const relax = (subset, onlyUnplaced) => {
    for (let pass = 0; pass <= nodes.length; pass++) {
      let changed = false;
      for (const e of subset) {
        if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
        const a = level.get(e.fromKey), b = level.get(e.toKey);
        if (a == null || a >= nodes.length) continue;
        if (onlyUnplaced ? b == null : b == null || b < a + 1) {
          level.set(e.toKey, a + 1);
          changed = true;
        }
      }
      if (!changed) break;
    }
  };
  relax((edges || []).filter((e) => (e.kind || "flow") === "flow"), false);
  if (includeRework) {
    relax((edges || []).filter((e) => (e.kind || "flow") === "rework"), true);
    nodes.forEach((n, i) => {
      const lv = level.get(n.key);
      if (lv == null || lv > nodes.length) level.set(n.key, Math.min(nodes.length, i + 1));
    });
  }
  return level;
}
var ordered = (nodes, edges) => {
  const lv = wfFlowLevels(nodes, edges, true);
  return nodes.map((n, i) => ({ n, i, l: Number(lv.get(n.key)) || 0 })).sort((a, b) => a.l - b.l || a.i - b.i);
};
var wfRows = (nodes, edges) => new Map(ordered(nodes, edges).map(({ n }, row) => [n.key, row]));
function wfReworkBulge(rows, edges, fromKey, toKey) {
  const all = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const spanOf = (a, b) => Math.abs((rows.get(a) ?? 0) - (rows.get(b) ?? 0));
  const span = spanOf(fromKey, toKey);
  const same = all.filter((e) => spanOf(e.fromKey, e.toKey) === span);
  const idx = Math.max(0, same.findIndex((e) => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + Math.min(4, Math.max(1, span)) * 22 + idx * 12;
}
function wfLayout(nodes, edges) {
  const width = Math.max(360, ...nodes.map((n) => wfSizeOf(n.nodeRole).w + 56));
  const pos = /* @__PURE__ */ new Map();
  let bottom = 0;
  ordered(nodes, edges).forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y2 = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y: y2 });
    bottom = Math.max(bottom, y2 + s.h);
  });
  return { pos, width, height: bottom + 34 };
}
function wfNormalizeCoords(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map((n) => wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...pos.get(n.key) || { x: 40, y: 40 } });
  const clash = (a, b) => {
    const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
    return a.x < b.x + sb.w + 10 && b.x < a.x + sa.w + 10 && a.y < b.y + sb.h + 10 && b.y < a.y + sa.h + 10;
  };
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j2 = i + 1; j2 < placed.length; j2++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j2]) && clash(placed[i], placed[j2])) {
        overlap = true;
        break;
      }
    }
  }
  return overlap ? { nodes: list.map((n) => wfHasPos(n) ? { ...n, ...pos.get(n.key) || { x: 40, y: 40 } } : n), changed: true } : { nodes: placed, changed: false };
}
function wfRelayoutAll(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map((n) => ({ ...n, ...pos.get(n.key) || { x: 40, y: 40 } }));
}

// src/shared/canvas-fit.ts
var FIT_MIN_SCALE = 0.35;
function fitCenter(containerW, containerH, contentW, contentH, minScale = FIT_MIN_SCALE) {
  const cw = Math.max(1, Number(contentW) || 1);
  const ch = Math.max(1, Number(contentH) || 1);
  const aw = Math.max(0, Number(containerW) || 0);
  const ah = Math.max(0, Number(containerH) || 0);
  const raw = Math.min(aw / cw, ah / ch, 1);
  const scale = Math.max(minScale, Number.isFinite(raw) && raw > 0 ? raw : minScale);
  return { scale, dx: Math.round((aw - cw * scale) / 2), dy: Math.round((ah - ch * scale) / 2) };
}
function taskFlowLayout(nodes, edges, opts = {}) {
  const list = Array.isArray(nodes) ? nodes : [];
  const level = wfFlowLevels(list, edges, false);
  const maxLv = Math.max(0, ...[...level.values()].filter((v) => v != null));
  const tail = list.filter((n) => level.get(n.key) == null);
  for (const n of tail) level.set(n.key, tail.length ? maxLv + 1 : 0);
  const columns = [];
  for (const n of list) {
    const lv = Number(level.get(n.key)) || 0;
    (columns[lv] = columns[lv] || []).push(n);
  }
  for (let i = 0; i < columns.length; i++) columns[i] = columns[i] || [];
  const COL_GAP = 56, ROW_GAP = 44, PAD = 24;
  const colW = Math.max(...list.map((n) => wfSizeOf(n.nodeRole).w), 46);
  const pos = /* @__PURE__ */ new Map();
  let width = 0, height = 0;
  if (opts?.vertical === true) {
    let y2 = PAD;
    for (const col of columns) {
      const levelH = Math.max(...col.map((n) => wfSizeOf(n.nodeRole).h), 24);
      let x2 = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x2), y: Math.round(y2 + (levelH - s.h) / 2) });
        x2 += s.w + ROW_GAP;
      }
      width = Math.max(width, x2 - ROW_GAP + PAD);
      y2 += levelH + 40;
    }
    height = Math.max(height, y2 - 40 + PAD);
  } else {
    columns.forEach((col, lv) => {
      const x2 = PAD + lv * (colW + COL_GAP);
      let y2 = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x2 + (colW - s.w) / 2), y: y2 });
        y2 += s.h + ROW_GAP;
      }
      height = Math.max(height, y2 - ROW_GAP + PAD);
    });
    width = PAD * 2 + Math.max(1, columns.length) * colW + Math.max(0, columns.length - 1) * COL_GAP;
  }
  return { pos, width, height, columns: columns.map((c) => c.length) };
}

// src/client/components/FlowCanvasCore.tsx
var sizeOf = (role) => role === "start" || role === "end" ? { w: 44, h: 44 } : { w: 120, h: 68 };
function layoutNodes(nodes) {
  let cursor = 20;
  return (nodes || []).map((n) => {
    const key = n.id || n.key, role = n.nodeRole || n.role || "normal", nx = Number(n.x), ny = Number(n.y);
    if (Number.isFinite(nx) && Number.isFinite(ny) && !(nx === 0 && ny === 0)) return { key, x: nx, y: ny, role };
    const p = { key, x: 40, y: cursor, role };
    cursor += sizeOf(role).h + 26;
    return p;
  });
}
function edgePath(a, b, kind, bulge) {
  const sa = sizeOf(a.role), sb = sizeOf(b.role);
  if (kind !== "rework") return { d: `M${a.x + sa.w / 2},${a.y + sa.h} L${b.x + sb.w / 2},${b.y}`, labelX: 0, labelY: 0 };
  const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2, mid = Math.max(x1, x2) + (bulge || 46);
  return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, labelX: mid + 2, labelY: (y1 + y2) / 2 };
}
var canvasSize = (layout) => layout.reduce((a, p) => {
  const s = sizeOf(p.role);
  return { w: Math.max(a.w, p.x + s.w + 40), h: Math.max(a.h, p.y + s.h + 30) };
}, { w: 320, h: 220 });
function TaskFlowCanvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect, layoutOverride }) {
  const layout = (0, import_react16.useMemo)(() => layoutOverride || layoutNodes(nodes), [nodes, layoutOverride]);
  const size = (0, import_react16.useMemo)(() => canvasSize(layout), [layout]), pos = (0, import_react16.useMemo)(() => new Map(layout.map((p) => [p.key, p])), [layout]);
  const agentMap = (0, import_react16.useMemo)(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
  const rows = (0, import_react16.useMemo)(() => wfRows(nodes.map((n) => ({ ...n, key: n.id || n.key })), (edges || []).map((e) => ({ fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || "flow" }))), [nodes, edges]);
  const wires = [], labels = [];
  (edges || []).forEach((e, i) => {
    const a = pos.get(e.fromId || e.fromKey), b = pos.get(e.toId || e.toKey);
    if (!a || !b) return;
    const kind = e.kind || "flow", p = edgePath(a, b, kind, kind === "rework" ? wfReworkBulge(rows, edges, e.fromId || e.fromKey, e.toId || e.toKey) : 0);
    wires.push(/* @__PURE__ */ import_react16.default.createElement("path", { key: "e" + i, className: "pl-gedge" + (kind === "rework" ? " loop" : ""), markerEnd: kind === "rework" ? "url(#pl-arrow-loop)" : "url(#pl-arrow)", d: p.d }));
    const label = e.label || (kind === "rework" && e.maxIterations ? tr("canvas.reworkTag", { n: e.maxIterations }) : "");
    if (label) labels.push(/* @__PURE__ */ import_react16.default.createElement("text", { key: "l" + i, className: "pl-glabel", x: p.labelX, y: p.labelY + 12, textAnchor: "middle" }, label));
  });
  const cards = (nodes || []).map((n, i) => {
    const key = n.id || n.key, p = pos.get(key) || { x: 40 + i * 150, y: 80, role: n.nodeRole || "normal" }, sel = selectedKey === key ? " sel" : "";
    const press = pressable((e) => {
      e.stopPropagation();
      onSelect?.(key);
    });
    const st2 = instance ? nodeDisplayStatus(n) : n.status;
    if (n.nodeRole === "start" || n.nodeRole === "end" || n.kind === "marker") {
      return /* @__PURE__ */ import_react16.default.createElement("div", { key, className: "pl-gnode marker " + (n.nodeRole === "start" ? "start" : "end") + (instance && (st2 === "done" || st2 === "completed") ? " is-done" : "") + sel, style: { left: p.x, top: p.y }, ...press }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "marker-icon" }, n.nodeRole === "start" ? "▶" : "■"), /* @__PURE__ */ import_react16.default.createElement("div", { className: "marker-label" }, n.name || tr(n.nodeRole === "start" ? "canvas.startLabel" : "canvas.endLabel")), instance ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "gstatus" }, /* @__PURE__ */ import_react16.default.createElement(StatusIcon, { status: st2, size: 13 })) : null);
    }
    const statusCls = instance ? st2 === "done" || st2 === "completed" ? "is-done" : st2 === "running" ? "is-run" : st2 === "blocked" || st2 === "awaiting" ? "is-block" : "" : "";
    const agent = agentMap.get(n.assigneeAgentId || n.agentId);
    return /* @__PURE__ */ import_react16.default.createElement("div", { key, className: "pl-gnode " + statusCls + sel, style: { left: p.x, top: p.y }, ...press }, instance ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "gstatus" }, /* @__PURE__ */ import_react16.default.createElement(StatusIcon, { status: st2, size: 16 })) : null, /* @__PURE__ */ import_react16.default.createElement("div", { className: "gname" }, n.displayId ? `${n.displayId} ` : "", n.name, n.nodeRole === "normal" ? /* @__PURE__ */ import_react16.default.createElement(NodeKindIcon, { kind: n.kind, size: 10 }) : null), /* @__PURE__ */ import_react16.default.createElement("div", { className: "gagent" }, agent ? [/* @__PURE__ */ import_react16.default.createElement(Avatar, { agent, key: "a" }), /* @__PURE__ */ import_react16.default.createElement("span", { key: "n" }, agent.displayName || agent.name)] : /* @__PURE__ */ import_react16.default.createElement("span", null, instance ? tr("canvas.unassigned") : tr(n.assigneeKind === "l1_owner" ? "canvas.l1Owner" : "canvas.noAgent"))), editable ? /* @__PURE__ */ import_react16.default.createElement("div", { className: "gprompt", title: n.prompt || void 0 }, n.prompt || tr("canvas.noPrompt")) : null, editable ? /* @__PURE__ */ import_react16.default.createElement("div", { className: "gxy" }, `x ${Math.round(p.x)} · y ${Math.round(p.y)}`) : null);
  });
  return /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-canvas-wrap", onClick: () => onSelect?.(null), role: "application", "aria-label": tr(instance ? "canvas.instanceTitle" : "canvas.defTitle") }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-canvas", style: { width: size.w, height: size.h } }, /* @__PURE__ */ import_react16.default.createElement("svg", { className: "pl-edges", viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": "true" }, /* @__PURE__ */ import_react16.default.createElement("defs", null, /* @__PURE__ */ import_react16.default.createElement("marker", { id: "pl-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-label-secondary)" })), /* @__PURE__ */ import_react16.default.createElement("marker", { id: "pl-arrow-loop", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-state-warn-primary)" }))), wires, labels), cards));
}
var CanvasLegend = () => /* @__PURE__ */ import_react16.default.createElement("div", { style: { display: "flex", gap: 12, alignItems: "center", color: "var(--dsw-alias-label-secondary)", fontSize: "var(--pl-font-xs)", flexWrap: "wrap" } }, ["todo", "running", "done", "blocked", "terminated"].map((s) => /* @__PURE__ */ import_react16.default.createElement("span", { key: s, style: { display: "inline-flex", gap: 4, alignItems: "center" } }, /* @__PURE__ */ import_react16.default.createElement(StatusIcon, { status: s, size: 14 }), statusText2(s))));
function FitToBox({ children, mode = "contain" }) {
  const boxRef = (0, import_react16.useRef)(null), [fit, setFit] = (0, import_react16.useState)({ scale: 1, dx: 0, dy: 0 });
  (0, import_react16.useEffect)(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const inner = box.firstElementChild;
      if (!inner) return;
      const cw = inner.scrollWidth || inner.offsetWidth || 1, ch = inner.scrollHeight || inner.offsetHeight || 1, aw = box.clientWidth, ah = box.clientHeight;
      if (!aw || !ah) return;
      setFit(mode === "width" ? { scale: Math.min(1, aw / Math.max(1, cw)), dx: 0, dy: 0 } : fitCenter(aw, ah, cw, ch));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    if (box.firstElementChild) ro.observe(box.firstElementChild);
    return () => ro.disconnect();
  }, [children, mode]);
  return mode === "width" ? /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-fit pl-fit-scroll", ref: boxRef }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-fit-natural", style: { transform: `scale(${fit.scale})` } }, children)) : /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-fit", ref: boxRef }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-fit-inner", style: { transform: `translate(-50%, -50%) scale(${fit.scale})` } }, children));
}
function NodeBars({ nodes }) {
  const normal = (nodes || []).filter((n) => n.nodeRole === "normal");
  const color = (n) => {
    const st2 = n.displayStatus || n.status;
    return st2 === "done" || st2 === "completed" ? "var(--dsw-alias-state-success-primary)" : st2 === "running" ? "var(--dsw-alias-brand-primary)" : st2 === "blocked" || st2 === "awaiting" ? "var(--dsw-alias-state-warn-primary)" : "var(--dsw-alias-border-l1)";
  };
  return /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-prog", style: { display: "inline-flex", gap: 3, alignItems: "center", marginLeft: 2, flex: "none" } }, normal.map((n) => /* @__PURE__ */ import_react16.default.createElement("i", { key: n.id, style: { display: "block", width: 9, height: 4, borderRadius: 3, background: color(n) } })), /* @__PURE__ */ import_react16.default.createElement("span", { style: { color: "var(--dsw-alias-label-secondary)", fontFamily: "ui-monospace,Menlo,monospace", fontSize: "var(--pl-font-micro)", marginLeft: 3 } }, `${normal.filter((n) => n.status === "done").length}/${normal.length}`));
}
var TaskCanvas = ({ task, agents, onClose, backLabel }) => /* @__PURE__ */ import_react16.default.createElement(import_react16.default.Fragment, null, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-instance-band" }, /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-id" }, task.displayId), /* @__PURE__ */ import_react16.default.createElement("strong", null, task.title), /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-pstatus " + (task.status || "") }, /* @__PURE__ */ import_react16.default.createElement(StatusIcon, { status: task.status, size: 16 }), statusText2(task.status), taskStatusExtra(task) ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-status-extra" }, taskStatusExtra(task)) : null), /* @__PURE__ */ import_react16.default.createElement(NodeBars, { nodes: task.nodes }), task.priority != null && priorityBadge(task.priority) ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-pri p" + task.priority }, "P", task.priority) : null, task.cycle ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-cycle" }, task.cycle) : null, /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-time", title: timeTitle(task.updatedAt) }, tr("common.updatedAge", { age: relativeTime(task.updatedAt) || "—" })), /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react16.default.createElement("button", { type: "button", className: "pl-mini", onClick: onClose }, backLabel || tr("common.closeCanvas"))), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-canvas-wrap", style: { marginBottom: 12 } }, /* @__PURE__ */ import_react16.default.createElement(TaskFlowCanvas, { nodes: task.nodes || [], edges: task.edges || [], agents, instance: true }), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-canvas-foot" }, /* @__PURE__ */ import_react16.default.createElement(CanvasLegend, null), /* @__PURE__ */ import_react16.default.createElement("span", null, tr("canvas.instanceHint")))), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-snap-note" }, tr("canvas.instanceSnapshot")));
var wfAxisX = (nodes, edges) => Math.round((wfLayout(nodes, edges).width - wfSizeOf("normal").w) / 2);
var wfPlace = (nodes, edges) => {
  const { pos } = wfLayout(nodes, edges);
  return nodes.map((n) => wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...pos.get(n.key) || { x: 40, y: 40 } });
};
function wfEdgePath(a, b, kind, bulge) {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
  if (kind === "rework") {
    const x12 = a.x + sa.w, y12 = a.y + sa.h / 2, x22 = b.x + sb.w, y22 = b.y + sb.h / 2, mid = Math.max(x12, x22) + (bulge || 44);
    return { d: `M${x12},${y12} C${mid},${y12} ${mid},${y22} ${x22},${y22}`, lx: mid - 8, ly: (y12 + y22) / 2 - 6 };
  }
  const x1 = a.x + sa.w / 2, y1 = a.y + sa.h, x2 = b.x + sb.w / 2, y2 = b.y, my = (y1 + y2) / 2;
  return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, lx: (x1 + x2) / 2, ly: my };
}

// src/client/features/shells/PanelShell.tsx
var import_react19 = __toESM(require_react(), 1);

// src/client/components/FormPrimitives.tsx
var import_react18 = __toESM(require_react(), 1);

// src/client/components/FormKit.tsx
var import_react17 = __toESM(require_react(), 1);
function Field({ id, label, hint, error, className, style, children }) {
  const classic = className !== void 0 || style !== void 0 || id !== void 0 && hint === void 0 && error === void 0;
  if (classic) return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-field" + (className ? " " + className : ""), style }, /* @__PURE__ */ import_react17.default.createElement("label", { htmlFor: id }, label), children);
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-field" }, /* @__PURE__ */ import_react17.default.createElement("label", { className: "pl-fk-label", _htmlFor: id }, label), children, hint && !error ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-hint" }, hint) : null, error ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-error" }, error) : null);
}
function TextInput({ value, onChange, placeholder, disabled, ariaLabel, id, maxLength }) {
  return /* @__PURE__ */ import_react17.default.createElement(
    "input",
    {
      id,
      className: "pl-fk-input",
      value: value ?? "",
      placeholder,
      disabled,
      maxLength,
      "aria-label": ariaLabel || placeholder,
      onChange: (e) => onChange?.(e.target.value)
    }
  );
}
function TextArea({ value, onChange, placeholder, rows = 3, disabled, ariaLabel, id, className }) {
  return /* @__PURE__ */ import_react17.default.createElement(
    "textarea",
    {
      id,
      className: "pl-fk-area" + (className ? " " + className : ""),
      rows,
      value: value ?? "",
      placeholder,
      disabled,
      "aria-label": ariaLabel || placeholder,
      onChange: (e) => onChange?.(e.target.value)
    }
  );
}
function RadioRow({ value, options, onChange, ariaLabel }) {
  return /* @__PURE__ */ import_react17.default.createElement(
    "div",
    {
      className: "pl-fk-radio",
      role: "radiogroup",
      "aria-label": ariaLabel,
      onKeyDown: (e) => {
        const keys = ["ArrowLeft", "ArrowRight"];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const vs = options.map((o) => o.value), i = vs.indexOf(value);
        const next = vs[(i + (e.key === "ArrowLeft" ? vs.length - 1 : 1)) % vs.length];
        onChange?.(next);
        e.currentTarget.querySelector(`[data-value="${next}"]`)?.focus();
      }
    },
    options.map((o) => /* @__PURE__ */ import_react17.default.createElement(
      "button",
      {
        key: o.value,
        type: "button",
        role: "radio",
        "aria-checked": value === o.value,
        "data-value": o.value,
        tabIndex: value === o.value ? 0 : -1,
        className: "pl-fk-radio-opt" + (value === o.value ? " on" : ""),
        onClick: () => onChange?.(o.value)
      },
      o.icon || null,
      o.label
    ))
  );
}
function Select({ value, onChange, children, ariaLabel, disabled, id }) {
  return /* @__PURE__ */ import_react17.default.createElement(
    "select",
    {
      id,
      className: "pl-fk-select",
      value: value ?? "",
      disabled,
      "aria-label": ariaLabel,
      onChange: (e) => onChange?.(e.target.value)
    },
    children
  );
}
var Caret = () => /* @__PURE__ */ import_react17.default.createElement("svg", { className: "pl-fk-caret", width: "10", height: "6", viewBox: "0 0 10 6", "aria-hidden": "true" }, /* @__PURE__ */ import_react17.default.createElement("path", { d: "M1 1l4 4 4-4", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }));
function SearchPick({ onOpen, avatar, name, desc, placeholder, fallback, ariaLabel, compact }) {
  if (compact) return /* @__PURE__ */ import_react17.default.createElement("button", { type: "button", className: "pl-fk-searchpick pl-fk-action", "aria-haspopup": "dialog", "aria-label": ariaLabel || tr("common.change"), onClick: onOpen }, /* @__PURE__ */ import_react17.default.createElement("span", { className: "n" }, tr("common.change")), /* @__PURE__ */ import_react17.default.createElement(Caret, null));
  return /* @__PURE__ */ import_react17.default.createElement("button", { type: "button", className: "pl-fk-searchpick pl-wf-agentctl", "aria-haspopup": "dialog", "aria-label": ariaLabel || name || placeholder || "", onClick: onOpen }, avatar || null, name ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "n" }, name) : /* @__PURE__ */ import_react17.default.createElement("span", { className: "ph" }, placeholder || tr("common.unset")), name && desc ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "d" }, desc) : null, /* @__PURE__ */ import_react17.default.createElement(Caret, null), !name && fallback ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-avatar pl-avatar-fallback" }, fallback) : null);
}
function Chips({ items, emptyText }) {
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-chips" }, items.length ? items.map((it2) => /* @__PURE__ */ import_react17.default.createElement("span", { key: it2.key, className: "pl-fk-chip" + (it2.owned ? " owned" : ""), title: it2.title || "" }, it2.def ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "def" }, it2.def) : null, /* @__PURE__ */ import_react17.default.createElement("span", { className: "txt" }, it2.label), it2.onRemove ? /* @__PURE__ */ import_react17.default.createElement("button", { type: "button", "aria-label": it2.removeLabel || tr("common.delete"), onClick: it2.onRemove }, "×") : null)) : /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-fk-hint" }, emptyText || tr("common.unset")));
}
function RowList({ children, ariaLabel }) {
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-rows", role: "list", "aria-label": ariaLabel }, children);
}
function Row({ keyId, primary, secondary, trailing, className }) {
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-row" + (className ? " " + className : ""), role: "listitem", "data-row": keyId }, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-row-main" }, primary), secondary ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-row-sec" }, secondary) : null, trailing ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-row-actions" }, trailing) : null);
}
function Section({ title, actions, children, ariaLabel }) {
  return /* @__PURE__ */ import_react17.default.createElement("section", { className: "pl-fk-section", "aria-label": ariaLabel || title }, title !== void 0 ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-section-head" }, /* @__PURE__ */ import_react17.default.createElement("h4", null, title), actions || null) : null, children);
}
function ButtonRow({ children }) {
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-btnrow" }, children);
}
function FieldBlock({ label, required, value, control, hint, error }) {
  if (label === void 0 || label === null) throw new Error("FieldBlock requires a label");
  if (value === void 0 && control === void 0) throw new Error("FieldBlock requires value or control");
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-block", "data-field": typeof label === "string" ? label : void 0 }, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-label" }, label, required ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-fk-required", "aria-hidden": "true" }, "*") : null), value !== void 0 ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-value" }, value) : null, control !== void 0 ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-control" }, control) : null, hint && !error ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-hint" }, hint) : null, error ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-error" }, error) : null);
}
function ValueText({ primary, secondary }) {
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-valuetext" }, /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-fk-valuetext-primary" }, primary), secondary ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-fk-valuetext-sec" }, secondary) : null);
}
function ValueEntity({ avatar, name, slug, badge, subline }) {
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-valueentity" }, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-card-row" }, avatar || null, /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-fk-card-name" }, name), slug ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-fk-card-slug" }, slug) : null, badge || null), subline ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-fk-hint" }, subline) : null);
}
function Segment({ value, options, onChange, ariaLabel }) {
  return /* @__PURE__ */ import_react17.default.createElement(RadioRow, { value, options, onChange, ariaLabel });
}
function AddAction({ label, onClick, disabled, ariaLabel }) {
  return /* @__PURE__ */ import_react17.default.createElement("button", { type: "button", className: "pl-fk-addaction", disabled, "aria-label": ariaLabel || label, onClick }, label);
}

// src/client/components/FormPrimitives.tsx
var Toast = ({ text: text2, kind }) => /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-toast" + (kind === "error" ? " error" : ""), role: kind === "error" ? "alert" : "status" }, text2);
function LiveBadge({ updatedAt, onRefresh }) {
  useTick(1e3);
  const phase = sseState?.phase || "idle", live = phase === "open", waiting = phase === "reconnecting", age = updatedAt ? ageText(updatedAt) : null;
  const text2 = live ? age ? tr("live.badge.live", { age }) : tr("live.plain.live") : waiting ? tr("live.badge.reconnect", { age: age || "—" }) : age ? tr("live.badge.offline", { age }) : tr("live.plain.offline");
  const title = live ? tr("live.tooltip.live") : waiting ? tr("live.tooltip.reconnect") : tr("live.tooltip.offline");
  return /* @__PURE__ */ import_react18.default.createElement("button", { type: "button", className: "pl-live" + (live ? " on" : "") + (waiting ? " wait" : ""), title, "aria-label": title, onClick: () => onRefresh ? onRefresh() : refreshLoadedScopes() }, /* @__PURE__ */ import_react18.default.createElement("span", { className: "dot", "aria-hidden": "true" }), /* @__PURE__ */ import_react18.default.createElement("span", null, text2));
}
function ThemeButton({ className }) {
  const mode = usePluginTheme().mode || "auto", tip = tr("theme.ariaCycle", { mode: tr("theme." + mode) });
  return /* @__PURE__ */ import_react18.default.createElement("button", { type: "button", className: "pl-theme-btn" + (mode === "auto" ? "" : " on") + (className ? " " + className : ""), title: tip, "aria-label": tip, onClick: () => cyclePluginTheme() }, /* @__PURE__ */ import_react18.default.createElement(ThemeIcon, { mode }), /* @__PURE__ */ import_react18.default.createElement("span", { className: "t" }, tr("theme." + (PL_THEME_MODES.includes(mode) ? mode : "auto"))));
}
function FilterBar({
  className = "pl-toolbar",
  search,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  searchClassName,
  searchDisabled,
  searchType = "search",
  searchRef,
  segments,
  activeSegment,
  onSegmentChange,
  segmentAriaLabel,
  segmentDisabled,
  segmentClassName,
  extraLeft,
  countText,
  right,
  children,
  style
}) {
  return /* @__PURE__ */ import_react18.default.createElement("div", { className, style }, search !== void 0 && onSearchChange ? /* @__PURE__ */ import_react18.default.createElement("input", { ref: searchRef, className: searchClassName || "pl-input", type: searchType, value: search, disabled: searchDisabled, placeholder: searchPlaceholder, "aria-label": searchAriaLabel || searchPlaceholder, onChange: (e) => onSearchChange(e.target.value) }) : null, extraLeft, segments?.length ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-seg" + (segmentClassName ? " " + segmentClassName : ""), role: "group", "aria-label": segmentAriaLabel }, segments.map((seg) => {
    const on2 = activeSegment === seg.key;
    return /* @__PURE__ */ import_react18.default.createElement("button", { key: seg.key, type: "button", className: on2 ? "on" : "", "aria-pressed": on2, disabled: segmentDisabled || seg.disabled, title: seg.title, onClick: () => onSegmentChange?.(seg.key) }, seg.label, seg.count != null ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "cnt" }, seg.count) : null);
  })) : null, right, /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-spacer" }), countText, children);
}
var EmptyState = ({ title, hint, description, actions, className = "pl-empty", style, children }) => /* @__PURE__ */ import_react18.default.createElement("div", { className, style }, title != null ? /* @__PURE__ */ import_react18.default.createElement("strong", null, title) : null, hint ?? description, actions ? /* @__PURE__ */ import_react18.default.createElement("div", { className: className === "pl-agent-empty" ? "pl-agent-empty-actions" : "pl-empty-actions" }, actions) : null, children);
var SectionHead = ({ title, count, note, actions, className = "pl-agent-section-head", as: Tag = "div", children }) => /* @__PURE__ */ import_react18.default.createElement(Tag, { className }, /* @__PURE__ */ import_react18.default.createElement("h3", null, title), count != null ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "count" }, count) : null, note != null ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "note" }, note) : null, actions ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-spacer" }) : null, actions, children);

// src/client/features/shells/PanelShell.tsx
var Skel = ({ label = tr("common.loading") }) => /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-skel", "aria-label": label }, [0, 1, 2].map((i) => /* @__PURE__ */ import_react19.default.createElement("div", { key: i, className: "pl-skel-row" })));
var toastError = (setToast, error, code) => setToast({ text: errText(error, code), kind: "error" });
async function copyToast(text2, setToast, okText, failText) {
  const ok = text2 ? await copyToClipboard(text2) : false;
  setToast?.(ok ? { text: okText } : { text: failText, kind: "error" });
  return ok;
}
function usePanelAct(scope, setToast, sessionId) {
  const [busy, setBusy] = (0, import_react19.useState)(false);
  const act = (0, import_react19.useCallback)(async (type, payload, doneMsg) => {
    setBusy(true);
    const r = await postAction(scope, type, payload, sessionId);
    setBusy(false);
    if (r.ok) {
      if (doneMsg !== false) setToast({ text: doneMsg || tr("toast.updated") });
      return { ok: true, data: r.data };
    }
    toastError(setToast, r.error, r.code);
    return r;
  }, [scope, sessionId]);
  return { busy, setBusy, act };
}
var TabButton = ({ on: on2, onClick, children }) => /* @__PURE__ */ import_react19.default.createElement("button", { role: "tab", "aria-selected": on2, className: on2 ? "on" : "", onClick }, children);
function PanelShell({
  className = "pl-root",
  subtitle,
  tabsAriaLabel,
  tabsContent,
  updatedAt,
  hasState,
  error,
  errorMessage,
  onReload,
  draftOpen = false,
  dataMovedText,
  onRefreshData,
  collapsibleTools = false,
  extraToolsBefore = null,
  extraToolsAfter = null,
  topSlot = null,
  toast,
  setToast,
  overlays = null,
  children
}) {
  const rootRef = (0, import_react19.useRef)(null), overlayKeyRef = (0, import_react19.useRef)(null);
  if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
  const [moreOpen, setMoreOpen] = (0, import_react19.useState)(false), [headNarrow, setHeadNarrow] = (0, import_react19.useState)(false);
  (0, import_react19.useLayoutEffect)(() => {
    const el = rootRef.current;
    if (!el || !collapsibleTools) return;
    const apply3 = () => setHeadNarrow(el.clientWidth < 620);
    apply3();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply3) : null;
    ro?.observe(el);
    window.addEventListener("resize", apply3);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", apply3);
    };
  }, [collapsibleTools]);
  (0, import_react19.useEffect)(() => {
    if (!toast || toast.sticky) return;
    const t = setTimeout(() => setToast(null), toast.kind === "error" ? 6e3 : 2600);
    return () => clearTimeout(t);
  }, [toast, setToast]);
  const tick = useStoreTick(), tickAtEdit = (0, import_react19.useRef)(null);
  (0, import_react19.useEffect)(() => {
    tickAtEdit.current = draftOpen ? tickAtEdit.current ?? tick : null;
  }, [draftOpen, tick]);
  const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;
  if (error && !hasState) return /* @__PURE__ */ import_react19.default.createElement(PlRoot, { className }, /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-error" }, errorMessage || error, /* @__PURE__ */ import_react19.default.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ import_react19.default.createElement("button", { className: "pl-button primary", onClick: onReload }, tr("common.retry")))));
  if (!hasState) return /* @__PURE__ */ import_react19.default.createElement(PlRoot, { className }, /* @__PURE__ */ import_react19.default.createElement(Skel, null));
  const tools = headNarrow ? /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-addwrap" }, /* @__PURE__ */ import_react19.default.createElement("button", { className: "pl-button", "aria-haspopup": "menu", "aria-expanded": moreOpen, onClick: () => setMoreOpen((v) => !v), "aria-label": tr("tasks.moreTools"), title: tr("tasks.moreTools") }, "⋯"), moreOpen ? /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-menu", role: "menu", "aria-label": tr("tasks.moreTools") }, /* @__PURE__ */ import_react19.default.createElement(ThemeButton, null), /* @__PURE__ */ import_react19.default.createElement(LangButton, null)) : null) : /* @__PURE__ */ import_react19.default.createElement(import_react19.default.Fragment, null, /* @__PURE__ */ import_react19.default.createElement(ThemeButton, null), /* @__PURE__ */ import_react19.default.createElement(LangButton, null));
  return /* @__PURE__ */ import_react19.default.createElement(PlRoot, { domRef: rootRef, className }, topSlot, /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-head" }, /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-brand" }, /* @__PURE__ */ import_react19.default.createElement(Icon, { size: 16 }), /* @__PURE__ */ import_react19.default.createElement("div", null, /* @__PURE__ */ import_react19.default.createElement("h1", null, "PiLine"), /* @__PURE__ */ import_react19.default.createElement("p", null, subtitle))), /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-tabs", role: "tablist", "aria-label": tabsAriaLabel }, tabsContent), /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-spacer" }), collapsibleTools ? /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-tools" }, extraToolsBefore, /* @__PURE__ */ import_react19.default.createElement(LiveBadge, { updatedAt }), /* @__PURE__ */ import_react19.default.createElement("span", { className: "pl-vdiv", "aria-hidden": "true" }), tools, extraToolsAfter) : /* @__PURE__ */ import_react19.default.createElement(import_react19.default.Fragment, null, extraToolsBefore, /* @__PURE__ */ import_react19.default.createElement(LiveBadge, { updatedAt }), /* @__PURE__ */ import_react19.default.createElement(ThemeButton, null), /* @__PURE__ */ import_react19.default.createElement(LangButton, null), extraToolsAfter)), moreOpen ? /* @__PURE__ */ import_react19.default.createElement(EscapeCatch, { onEscape: () => setMoreOpen(false) }) : null, dataMoved ? /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-fresh" }, /* @__PURE__ */ import_react19.default.createElement("span", null, dataMovedText || tr("common.dataMoved")), /* @__PURE__ */ import_react19.default.createElement("button", { className: "pl-mini", onClick: onRefreshData || onReload }, tr("common.viewLatest"))) : null, children, /* @__PURE__ */ import_react19.default.createElement(OverlaySlot, { id: overlayKeyRef.current }, overlays), toast ? /* @__PURE__ */ import_react19.default.createElement(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null);
}

// src/client/features/gate/DecisionInbox.tsx
var import_react20 = __toESM(require_react(), 1);

// src/client/store/decision-bus.tsx
function isInVisiblePlRoot(anchor) {
  const root = anchor?.closest?.(".pl-root");
  const rect = root?.getBoundingClientRect?.();
  return !!rect && rect.width > 0 && rect.height > 0;
}
var decisionBus = {
  listeners: /* @__PURE__ */ new Set(),
  pendingTarget: null,
  open(target) {
    let handled = false;
    for (const fn2 of Array.from(this.listeners)) {
      try {
        if (fn2(target)) handled = true;
      } catch {
      }
    }
    this.pendingTarget = handled ? null : target;
  },
  subscribe(fn2) {
    this.listeners.add(fn2);
    if (this.pendingTarget !== null) {
      const q = this.pendingTarget;
      try {
        if (fn2(q)) this.pendingTarget = null;
      } catch {
      }
    }
    return () => {
      this.listeners.delete(fn2);
    };
  },
  clearPending() {
    this.pendingTarget = null;
  }
};

// src/client/features/gate/DecisionInbox.tsx
var ts = (v) => Number(v) || 0;
var BLOCKED_REASON_KEYS = { external: "inbox.blockedExternal", human: "inbox.blockedHuman" };
var taskNodesStuck = (t) => (t?.nodes || []).filter((n) => n.status === "blocked" && n.blockedReason !== "human");
function decisionCards(state) {
  const cards = [];
  const label = (t) => `${t.displayId || ""} ${t.title || ""}`.trim();
  const open = (t) => !t?.archivedAt && t?.status !== "terminated" && t?.status !== "completed";
  for (const t of state?.tasks || []) {
    if (!open(t)) continue;
    const att = Array.isArray(t.attention) ? t.attention : null;
    if (!att || att.includes("awaiting_confirm")) for (const n of taskHumanBlocked(t)) cards.push({
      key: "g:" + n.id,
      kind: "heavy",
      taskId: t.id,
      nodeId: n.id,
      taskLabel: label(t),
      nodeName: n.name || "",
      fromName: t.ownerName || "Agent",
      at: n.updatedAt || t.updatedAt,
      count: 1,
      expired: false,
      brief: tr("inbox.waitingOn", { node: n.name || "" })
    });
    if (!att || att.includes("needs_handling") || att.includes("rework_limit")) for (const n of taskNodesStuck(t)) {
      const stuckText = (x2) => /受阻/.test(String(x2?.summary || x2?.title || ""));
      const nodeless = (t.notices || []).filter((x2) => !x2.nodeId && stuckText(x2));
      const notice = (t.notices || []).find((x2) => x2.nodeId === n.id && stuckText(x2)) || (nodeless.length === 1 ? nodeless[0] : void 0);
      cards.push({
        key: "b:" + n.id,
        kind: "blocked",
        taskId: t.id,
        nodeId: n.id,
        taskLabel: label(t),
        nodeName: n.name || "",
        fromName: n.assigneeName || t.ownerName || "Agent",
        at: n.updatedAt || t.updatedAt,
        count: 1,
        expired: false,
        /* 原因优先取受阻通知；节点早于「受阻写通知」逻辑被阻塞时没有通知，退回用受阻码翻译一句人话，保证卡片不会空着。 */
        reason: (String(notice?.summary || notice?.title || "").replace(/^环节「[^」]*」受阻\s*(?:（[^）]*）|\([^)]*\))?\s*[：:]?\s*/, "").trim() || tr(BLOCKED_REASON_KEYS[String(n.blockedReason || "")] || "inbox.blockedGeneric")).slice(0, 120)
      });
    }
  }
  const batches = /* @__PURE__ */ new Map();
  for (const m of Array.isArray(state?.asks) ? state.asks : []) {
    if (!m?.batchId || m.status === "answered") continue;
    const taskOpen = (state?.tasks || []).find((t) => t.id === m.taskId);
    if (taskOpen && !open(taskOpen)) continue;
    if (taskOpen && Array.isArray(taskOpen.attention) && !taskOpen.attention.includes("ask_pending")) continue;
    const b = batches.get(m.batchId);
    if (b) {
      b.count += 1;
      b.expired = b.expired || m.status === "expired";
    } else batches.set(m.batchId, { ...m, count: 1, expired: m.status === "expired" });
  }
  for (const b of batches.values()) cards.push({
    key: "a:" + b.batchId,
    kind: "light",
    taskId: b.taskId,
    batchId: b.batchId,
    taskLabel: `${b.taskDisplayId || ""} ${b.taskTitle || ""}`.trim(),
    nodeName: b.batchNodeName || b.nodeName || "",
    fromName: b.batchFromName || b.fromName || "Agent",
    at: b.batchFirstAt || b.createdAt,
    count: b.count,
    expired: b.expired,
    /* 中间一行：这组问题的第一题，让人不点开也知道在问什么。 */
    brief: String(b.title || b.question || "").trim()
  });
  const rank = { blocked: 2, heavy: 1, light: 0 };
  return cards.sort((a, b) => rank[b.kind] - rank[a.kind] || ts(b.at) - ts(a.at));
}
var KIND = {
  light: { badge: "inbox.kindLight", source: (c) => tr("inbox.askBy", { name: c.fromName }), foot: "inbox.askCount", action: "inbox.openAsk", open: (c) => ({ kind: "askBatch", batchId: c.batchId, taskId: c.taskId, fromName: c.fromName }) },
  heavy: { badge: "inbox.kindHeavy", source: (c) => tr("inbox.askBy", { name: c.fromName }), foot: "inbox.humanNode", action: "inbox.openGate", open: (c) => ({ kind: "gate", taskId: c.taskId, nodeId: c.nodeId }) },
  blocked: { badge: "inbox.kindBlocked", source: (c) => tr("inbox.blockedBy", { name: c.fromName }), foot: "inbox.needsHuman", action: "inbox.openTask", open: null }
};
function InboxCard({ card }) {
  const k = KIND[card.kind];
  const words = card.taskLabel.split(" ");
  const foot = card.kind === "light" ? tr(k.foot, { n: card.count }) : tr(k.foot);
  const onClick = () => decisionBus.open(card.kind === "blocked" ? { kind: "blocked", taskId: card.taskId, nodeId: card.nodeId, reason: card.reason } : k.open(card));
  return /* @__PURE__ */ import_react20.default.createElement("button", { type: "button", className: "pl-inbox-card kind-" + card.kind, "data-kind": card.kind, onClick, title: card.reason || void 0 }, /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-row top" }, /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-id" }, words[0]), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-card-task" }, words.slice(1).join(" ")), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-card-kind" }, tr(k.badge)), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-card-at" }, relativeTime(card.at) || "")), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-row src" }, card.nodeName ? /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-node" }, card.nodeName) : null, k.source(card)), (card.kind === "blocked" ? card.reason : card.brief) ? /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-row reason", title: card.kind === "blocked" ? card.reason : card.brief }, card.kind === "blocked" ? card.reason : card.brief) : /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-row reason empty", "aria-hidden": "true" }, " "), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-row foot" }, /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-card-kind sub" }, foot), card.expired ? /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-expired" }, tr("inbox.expired")) : null, /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react20.default.createElement("span", { className: "go" }, tr(k.action), " →")));
}
var COLLAPSE_KEY = "piline.inbox.collapsed";
function DecisionInbox({ state }) {
  const cards = decisionCards(state);
  const [collapsed, setCollapsed] = (0, import_react20.useState)(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () => setCollapsed((v) => {
    const n = !v;
    try {
      localStorage.setItem(COLLAPSE_KEY, n ? "1" : "0");
    } catch {
    }
    return n;
  });
  if (!cards.length) return null;
  const expanded = !collapsed;
  return /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-inbox" + (expanded ? "" : " collapsed"), role: "region", "aria-label": tr("inbox.title") }, /* @__PURE__ */ import_react20.default.createElement("button", { type: "button", className: "pl-inbox-head", onClick: toggle, "aria-expanded": expanded, title: tr(expanded ? "inbox.collapse" : "inbox.expand") }, /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-chev-btn", "aria-hidden": "true" }, /* @__PURE__ */ import_react20.default.createElement(FoldIcon, { open: expanded, size: 13 })), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-badge" }, cards.length), tr("inbox.title"), collapsed ? /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-sum" }, cards.map((c) => c.taskLabel.split(" ")[0]).filter((v, i, a) => a.indexOf(v) === i).join(" · ")) : null, /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-inbox-hint" }, tr(expanded ? "inbox.collapse" : "inbox.expand"))), /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-inbox-cards", hidden: collapsed }, cards.map((c) => /* @__PURE__ */ import_react20.default.createElement(InboxCard, { key: c.key, card: c }))));
}

// src/client/features/tasks/PipelineView.tsx
var import_react21 = __toESM(require_react(), 1);

// src/client/features/tasks/pipelineLayout.ts
var PIPELINE_OTHER = "__other__";
var UNGROUPED = "ungrouped";
var str = (v) => String(v ?? "");
var num2 = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
var ts2 = (v) => {
  const n = Date.parse(str(v));
  return Number.isFinite(n) ? n : 0;
};
var isOpen = (t) => {
  const s = str(t?.status);
  return s !== "done" && s !== "completed" && s !== "terminated";
};
var nodeKeyOf = (n) => str(n?.templateKey || n?.key || n?.id);
function fallbackNodes(nodes) {
  return nodes.map((n, i) => ({ n, i })).sort((a, b) => num2(a.n.x) - num2(b.n.x) || num2(a.n.y) - num2(b.n.y) || a.i - b.i).map((x2) => x2.n);
}
function orderColumns(nodes, edges) {
  const list = (Array.isArray(nodes) ? nodes : []).map((n, i) => ({ n, i }));
  const byKey = /* @__PURE__ */ new Map();
  for (const item of list) {
    const k = nodeKeyOf(item.n);
    if (k && !byKey.has(k)) byKey.set(k, item);
  }
  const order = [...byKey.values()];
  const succ = /* @__PURE__ */ new Map(), indeg = /* @__PURE__ */ new Map();
  for (const k of byKey.keys()) {
    succ.set(k, /* @__PURE__ */ new Set());
    indeg.set(k, 0);
  }
  const reworkOnly = /* @__PURE__ */ new Set();
  for (const e of Array.isArray(edges) ? edges : []) {
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (!byKey.has(a) || !byKey.has(b) || a === b) continue;
    if (e?.kind === "rework") reworkOnly.add(b);
  }
  const flowIn = /* @__PURE__ */ new Set();
  for (const e of Array.isArray(edges) ? edges : []) {
    if (e?.kind === "rework") continue;
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (!byKey.has(a) || !byKey.has(b) || a === b) continue;
    flowIn.add(b);
  }
  for (const k of [...reworkOnly]) if (flowIn.has(k)) reworkOnly.delete(k);
  const noFlowIn = fallbackNodes(order.map((x2) => x2.n)).filter((x2) => !flowIn.has(nodeKeyOf(x2)));
  const entryKey = noFlowIn.length ? nodeKeyOf(noFlowIn.find((x2) => x2.nodeRole === "start") || noFlowIn[0]) : void 0;
  if (entryKey) reworkOnly.delete(entryKey);
  const reworkSrc = /* @__PURE__ */ new Map();
  for (const e of Array.isArray(edges) ? edges : []) {
    if (e?.kind !== "rework") continue;
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (reworkOnly.has(b) && byKey.has(a) && !reworkSrc.has(b)) reworkSrc.set(b, a);
  }
  for (const e of Array.isArray(edges) ? edges : []) {
    if (e?.kind === "rework") continue;
    const a = str(e?.fromKey), b = str(e?.toKey);
    if (!byKey.has(a) || !byKey.has(b) || a === b || reworkOnly.has(a) || reworkOnly.has(b)) continue;
    if (!succ.get(a).has(b)) {
      succ.get(a).add(b);
      indeg.set(b, (indeg.get(b) || 0) + 1);
    }
  }
  const fbIdx = new Map(fallbackNodes(order.map((x2) => x2.n)).map((n, i) => [nodeKeyOf(n), i]));
  const less = (a, b) => (fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0);
  const ready = [];
  for (const k of byKey.keys()) if (!indeg.get(k) && !reworkOnly.has(k)) ready.push(k);
  ready.sort(less);
  const out = [];
  while (ready.length) {
    const k = ready.shift();
    out.push(k);
    for (const s of succ.get(k)) {
      const d = (indeg.get(s) || 1) - 1;
      indeg.set(s, d);
      if (!d) {
        ready.push(s);
        ready.sort(less);
      }
    }
  }
  let cyclic = false;
  const mainCount = byKey.size - reworkOnly.size;
  if (out.length < mainCount) {
    cyclic = true;
    const rest = fallbackNodes(order.filter((x2) => !out.includes(nodeKeyOf(x2.n)) && !reworkOnly.has(nodeKeyOf(x2.n))).map((x2) => x2.n)).map(nodeKeyOf);
    out.push(...rest);
  }
  const posOf = (k) => {
    const i = out.indexOf(k);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const tail = fallbackNodes([...reworkOnly].map((k) => byKey.get(k).n)).map(nodeKeyOf).sort((a, b) => posOf(reworkSrc.get(a) || "") - posOf(reworkSrc.get(b) || "") || (fbIdx.get(a) ?? 0) - (fbIdx.get(b) ?? 0));
  out.push(...tail);
  return { columns: out.map((key, index) => {
    const n = byKey.get(key).n;
    return { key, name: str(n.name) || key, optional: false, rework: reworkOnly.has(key), index };
  }), cyclic };
}
function optionalKeys(nodes, edges) {
  const keys = new Set((Array.isArray(nodes) ? nodes : []).map(nodeKeyOf).filter(Boolean));
  const flow = (Array.isArray(edges) ? edges : []).filter((e) => e?.kind !== "rework").map((e) => [str(e?.fromKey), str(e?.toKey)]);
  const has = new Set(flow.map(([a, b]) => a + "\0" + b));
  const preds = /* @__PURE__ */ new Map(), succs = /* @__PURE__ */ new Map();
  for (const [a, b] of flow) {
    if (!keys.has(a) || !keys.has(b) || a === b) continue;
    if (!preds.has(b)) preds.set(b, /* @__PURE__ */ new Set());
    preds.get(b).add(a);
    if (!succs.has(a)) succs.set(a, /* @__PURE__ */ new Set());
    succs.get(a).add(b);
  }
  const out = /* @__PURE__ */ new Set();
  for (const b of keys) for (const u of preds.get(b) || []) for (const w of succs.get(b) || []) if (has.has(u + "\0" + w)) {
    out.add(b);
    break;
  }
  return out;
}
function columnTemplate(graph, tasks) {
  let nodes = Array.isArray(graph?.nodes) ? graph.nodes : [], edges = Array.isArray(graph?.edges) ? graph.edges : [], source = "graph";
  const pubVid = str(graph?.publishedVersionId), latestIsPublished = !graph || !pubVid || graph.versionStatus === "published" || str(graph?.versionId) === pubVid;
  if (!latestIsPublished || !nodes.length) {
    const list = (Array.isArray(tasks) ? tasks : []).filter((t) => !pubVid || str(t?.graphVersionId) === pubVid);
    const rebuilt = rebuildFromTasks(pubVid ? list : Array.isArray(tasks) ? tasks : []);
    if (rebuilt.nodes.length) {
      nodes = rebuilt.nodes;
      edges = rebuilt.edges;
      source = "tasks";
    } else if (!nodes.length) source = "none";
  }
  const { columns, cyclic } = orderColumns(nodes, edges);
  const opt = optionalKeys(nodes, edges);
  return { columns: columns.map((c) => ({ ...c, optional: opt.has(c.key) })), source, cyclic };
}
function rebuildFromTasks(tasks) {
  const seen = /* @__PURE__ */ new Set(), nodes = [], edges = [], edgeSeen = /* @__PURE__ */ new Set();
  for (const t of tasks) {
    const ns = Array.isArray(t?.nodes) ? t.nodes : [];
    const idToKey = /* @__PURE__ */ new Map();
    for (const n of ns) {
      const k = nodeKeyOf(n);
      if (!k) continue;
      if (n?.id != null) idToKey.set(str(n.id), k);
      if (!seen.has(k)) {
        seen.add(k);
        nodes.push({ key: k, name: n?.name, nodeRole: n?.nodeRole, x: n?.x, y: n?.y });
      }
    }
    for (const e of Array.isArray(t?.edges) ? t.edges : []) {
      const a = idToKey.get(str(e?.fromId)) || str(e?.fromKey), b = idToKey.get(str(e?.toId)) || str(e?.toKey), sig = a + "\0" + b + "\0" + str(e?.kind);
      if (!a || !b || edgeSeen.has(sig)) continue;
      edgeSeen.add(sig);
      edges.push({ fromKey: a, toKey: b, kind: e?.kind });
    }
  }
  return { nodes, edges };
}
function currentKeyOf(task) {
  const ns = Array.isArray(task?.nodes) ? task.nodes : [];
  const normal = ns.filter((n) => n?.nodeRole === "normal"), notDone = (n) => n?.status !== "done" && n?.status !== "completed" && n?.status !== "terminated";
  const cur = normal.find((n) => n?.status === "running") || normal.find((n) => n?.status === "blocked") || normal.find((n) => notDone(n) && n?.isReady);
  if (cur) return nodeKeyOf(cur);
  if (str(task?.status) !== "terminated") {
    const start = ns.find((n) => n?.nodeRole === "start"), end = ns.find((n) => n?.nodeRole === "end"), act = (n) => n?.status === "running" || n?.status === "blocked";
    if (start && act(start)) return nodeKeyOf(start);
    if (end && act(end)) return nodeKeyOf(end);
    return null;
  }
  const next = normal.find(notDone);
  if (next) return nodeKeyOf(next);
  const done = [...normal].reverse().find((n) => !notDone(n));
  if (done) return nodeKeyOf(done);
  return null;
}
function taskColumnKey(task, columns) {
  if (!columns.length) return "";
  const first = columns[0].key, last = columns[columns.length - 1].key, s = str(task?.status);
  if (s === "todo" || s === "not_started") return first;
  if (s === "done" || s === "completed") return last;
  const key = currentKeyOf(task);
  if (s === "terminated") return key && columns.some((c) => c.key === key) ? key : "";
  if (key) {
    if (columns.some((c) => c.key === key)) return key;
    const role = (Array.isArray(task?.nodes) ? task.nodes : []).find((n) => nodeKeyOf(n) === key)?.nodeRole;
    return role === "start" ? first : role === "end" ? last : "";
  }
  const ns = Array.isArray(task?.nodes) ? task.nodes : [];
  const hasDone = ns.some((n) => n?.status === "done" || n?.status === "completed");
  return hasDone ? last : first;
}
function placeTasks(tasks, columns) {
  const out = /* @__PURE__ */ new Map();
  (Array.isArray(tasks) ? tasks : []).forEach((t, order) => {
    if (!t?.id) return;
    const k = taskColumnKey(t, columns);
    const s = str(t?.status);
    out.set(str(t.id), { columnKey: k || PIPELINE_OTHER, rank: { attention: Array.isArray(t?.attention) && t.attention.length > 0, active: s === "running" || s === "paused", updatedAt: ts2(t?.updatedAt), order } });
  });
  return out;
}
function compareByRank(a, b) {
  return Number(b.attention) - Number(a.attention) || Number(b.active) - Number(a.active) || b.updatedAt - a.updatedAt || a.order - b.order;
}
function pipelineWorkflows(tasks, graphs) {
  const nameOf2 = new Map((Array.isArray(graphs) ? graphs : []).map((g) => [str(g?.id), str(g?.name)]));
  const map = /* @__PURE__ */ new Map();
  for (const t of Array.isArray(tasks) ? tasks : []) {
    const id = str(t?.graphId);
    if (!id || id === UNGROUPED) continue;
    if (!map.has(id)) map.set(id, { id, name: str(t?.graphName) || nameOf2.get(id) || id, taskCount: 0, openCount: 0, latest: 0 });
    const o = map.get(id);
    o.taskCount++;
    if (isOpen(t)) o.openCount++;
    o.latest = Math.max(o.latest, ts2(t?.updatedAt));
  }
  return [...map.values()].sort((a, b) => b.openCount - a.openCount || b.taskCount - a.taskCount || b.latest - a.latest || a.id.localeCompare(b.id));
}
function pickWorkflow(options, preferred) {
  const p = str(preferred);
  if (p && options.some((o) => o.id === p)) return p;
  return options.length ? options[0].id : "";
}
function leadIdOf(t) {
  const l1 = str(t?.l1AgentId);
  if (l1) return l1;
  const n = (Array.isArray(t?.nodes) ? t.nodes : []).find((x2) => x2?.nodeRole === "normal" && str(x2?.assigneeAgentId));
  return str(n?.assigneeAgentId);
}
function columnLeadIds(list) {
  const out = [];
  for (const t of list) {
    const id = leadIdOf(t);
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

// src/client/features/tasks/PipelineView.tsx
function PipelineView(props) {
  const { tasks, graphs, agents, preferredId, onSelect, openTask, copyId } = props;
  const options = (0, import_react21.useMemo)(() => pipelineWorkflows(tasks, graphs), [tasks, graphs]);
  const selected = pickWorkflow(options, preferredId);
  const opt = options.find((o) => o.id === selected) || null;
  const graph = (Array.isArray(graphs) ? graphs : []).find((g) => String(g?.id) === selected) || null;
  const own = opt ? tasks.filter((t) => String(t?.graphId) === selected) : [];
  const template = (0, import_react21.useMemo)(() => opt ? columnTemplate(graph, own) : { columns: [], source: "none", cyclic: false }, [graph, opt?.id, own]);
  const placed = (0, import_react21.useMemo)(() => placeTasks(own, template.columns), [own, template]);
  const cols = template.columns;
  const [openedEmpty, setOpenedEmpty] = (0, import_react21.useState)(() => /* @__PURE__ */ new Set());
  const toggleEmpty = (key) => setOpenedEmpty((prev) => {
    const n = new Set(prev);
    n.has(key) ? n.delete(key) : n.add(key);
    return n;
  });
  const byCol = /* @__PURE__ */ new Map();
  for (const t of own) {
    const k = placed.get(String(t.id))?.columnKey || PIPELINE_OTHER;
    if (!byCol.has(k)) byCol.set(k, []);
    byCol.get(k).push(t);
  }
  const rankOf = (t) => placed.get(String(t.id))?.rank || { attention: false, active: false, updatedAt: 0, order: 0 };
  for (const list of byCol.values()) list.sort((a, b) => compareByRank(rankOf(a), rankOf(b)));
  const active = /* @__PURE__ */ new Set();
  for (const [k, list] of byCol) if (list.some((t) => taskStatusOf(t) === "running")) active.add(k);
  const headLeads = (list) => {
    const ids = columnLeadIds(list);
    if (!ids.length) return null;
    const agOf = (id) => agents.get(id) || { name: id };
    const names = ids.map((id) => {
      const a = agOf(id);
      return String(a?.displayName || a?.name || id);
    }).join(" · ");
    if (ids.length === 1) return /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-owner", title: names }, owner(agOf(ids[0]), null, 14));
    return /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-owner pl-pipe-owners", title: names }, ids.slice(0, 3).map((id) => /* @__PURE__ */ import_react21.default.createElement(Avatar, { key: id, agent: agOf(id), size: 14 })));
  };
  const otherCount = (byCol.get(PIPELINE_OTHER) || []).length, ungrouped = tasks.length - options.reduce((n, o) => n + o.taskCount, 0);
  const column = (key, name, optional, isOther, rework = false) => {
    const list = byCol.get(key) || [], on2 = active.has(key), empty = !list.length, folded = empty && !openedEmpty.has(key), nameTitle = isOther ? tr("pipeline.otherTitle") : name;
    const leads = headLeads(list);
    const headInner = /* @__PURE__ */ import_react21.default.createElement(import_react21.default.Fragment, null, /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-col-name", title: nameTitle }, name), !folded && leads ? leads : null, optional ? /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-opt" }, tr("pipeline.optional")) : null, rework ? /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-opt" }, tr("pipeline.rework")) : null, /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-count" }, folded ? list.length : pluralText(list.length, tr("tasks.groupCountOne"), tr("tasks.groupCount"))));
    const head = empty ? /* @__PURE__ */ import_react21.default.createElement("button", { type: "button", className: "pl-pipe-col-head", "aria-expanded": !folded, title: folded ? `${name} · ${tr("pipeline.emptyColumn")}` : `${name} · ${tr("pipeline.emptyColumn")}`, onClick: () => toggleEmpty(key) }, headInner) : /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-col-head" }, headInner);
    return /* @__PURE__ */ import_react21.default.createElement("div", { key, className: "pl-pipe-col" + (optional ? " optional" : "") + (on2 ? " active" : "") + (folded ? " folded" : ""), "data-col": key }, head, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-body" }, list.length ? list.map((t) => {
      const st2 = taskStatusOf(t), flags = Array.isArray(t.attention) ? t.attention : [];
      const meta = [];
      if (t.cycle) meta.push(/* @__PURE__ */ import_react21.default.createElement("span", { key: "cycle", className: "pl-pipe-chip", title: t.cycle }, t.cycle));
      const pri = PriorityCell({ priority: t.priority });
      if (pri) meta.push(pri);
      if (t.module) meta.push(/* @__PURE__ */ import_react21.default.createElement("span", { key: "module", className: "pl-pipe-chip", title: t.module }, t.module));
      const attTitle = tr("pipeline.attentionTitle", { n: flags.length }) + " · " + flags.map((k) => tr(ATTENTION_LABEL[k] || k)).join(" · ");
      return /* @__PURE__ */ import_react21.default.createElement("div", { key: t.id, className: "pl-pipe-card st-" + statusTone(st2) + (flags.length ? " att" : ""), ...pressable(() => openTask(t), { "aria-label": t.title }), title: t.title }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-row head" }, /* @__PURE__ */ import_react21.default.createElement("button", { type: "button", className: "pl-id pl-id-copy pl-pipe-id", title: tr("tasks.copyIdTitle"), "aria-label": tr("tasks.copyIdAria", { id: t.displayId }), onClick: (e) => {
        e.stopPropagation();
        if (copyId) copyId(t);
      } }, t.displayId), /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-title" }, t.title)), meta.length ? /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-row meta" }, meta) : null, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-foot" }, /* @__PURE__ */ import_react21.default.createElement(StatusCell, { row: t, size: 13 }), flags.length ? /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-att", title: attTitle }, flags.length) : null, /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-time" }, /* @__PURE__ */ import_react21.default.createElement(TimeCell, { at: t.updatedAt }))));
    }) : null));
  };
  return /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe" }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-bar" }, /* @__PURE__ */ import_react21.default.createElement("select", { className: "pl-select", "aria-label": tr("pipeline.workflowLabel"), value: selected, disabled: !options.length, onChange: (e) => onSelect?.(e.target.value) }, !options.length ? /* @__PURE__ */ import_react21.default.createElement("option", { value: "" }, tr("pipeline.workflowNone")) : null, options.map((o) => /* @__PURE__ */ import_react21.default.createElement("option", { key: o.id, value: o.id }, o.name))), ungrouped > 0 ? /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-pipe-hint" }, tr("pipeline.ungrouped", { n: ungrouped })) : null), !opt ? /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-empty" }, /* @__PURE__ */ import_react21.default.createElement("strong", null, tr("pipeline.workflowNone")), tr("pipeline.workflowNoneHint")) : !cols.length || !own.length ? /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-empty" }, /* @__PURE__ */ import_react21.default.createElement("strong", null, opt.name), tr("pipeline.workflowEmpty")) : /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-pipe-board", role: "list" }, cols.map((c) => column(c.key, c.name, c.optional, false, c.rework)), otherCount ? column(PIPELINE_OTHER, tr("pipeline.other"), false, true) : null));
}

// src/client/features/tasks/TasksView.tsx
var ts3 = (v) => Number(new Date(v || 0));
var isMarker = (n) => n.nodeRole === "start" || n.nodeRole === "end";
var nodeNo = (n, i) => n.nodeRole === "start" ? "S" : n.nodeRole === "end" ? "E" : n.displayId || String(i + 1);
var nodeOwnerOf = (agents, n) => (n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null) || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
var nameOf = (a) => a.displayName || a.name;
var DASH = /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-muted" }, "—");
var EmptyBox = ({ title, hint, children }) => /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-empty" }, /* @__PURE__ */ import_react22.default.createElement("strong", null, title), hint, children);
function buildGroups(visible) {
  const map = /* @__PURE__ */ new Map();
  for (const t of visible) {
    const gid = t.graphId || "ungrouped";
    if (!map.has(gid)) map.set(gid, { gid, name: t.graphName || tr("tasks.detail.noWorkflow"), tasks: [], latest: t.updatedAt });
    const g = map.get(gid);
    g.tasks.push(t);
    if (ts3(t.updatedAt) > ts3(g.latest)) g.latest = t.updatedAt;
  }
  const groups = Array.from(map.values());
  groups.forEach((g) => g.tasks.sort((a, b) => taskRank(a) - taskRank(b) || ts3(b.updatedAt) - ts3(a.updatedAt)));
  const blocked = (g) => g.tasks.some((t) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
  return groups.sort((a, b) => blocked(b) - blocked(a) || ts3(b.latest) - ts3(a.latest));
}
function TasksView(props) {
  const { state, agents, busy, openTask, createTask, setCanvasTaskId, canvasTask, act, ctx, setToast, sessionId } = props;
  const wsId = String(state.workspace?.id || state.workspace?.path || "default"), bootRef = (0, import_react22.useRef)(null);
  if (bootRef.current === null) bootRef.current = loadWtPrefs(wsId);
  const boot = bootRef.current, bootSet = (v) => new Set(Array.isArray(v) ? v : []);
  const [filter0] = (0, import_react22.useState)(() => reconcileTaskFilter(readTaskFilterPrefs(boot)));
  const [statusSet, setStatusSetRaw] = (0, import_react22.useState)(filter0.statusSet);
  const [zenMode, setZenMode] = (0, import_react22.useState)(filter0.zenMode), [query, setQuery] = (0, import_react22.useState)(() => typeof boot.query === "string" ? boot.query : "");
  const setStatusSet = (next) => {
    setStatusSetRaw(next);
    setZenMode(zenAfterStatusChange(zenMode, next));
  };
  const [colOpen, setColOpen] = (0, import_react22.useState)(false), [pendingCols, setPendingCols] = (0, import_react22.useState)(null);
  const [view, setView] = (0, import_react22.useState)(() => boot.view === "pipeline" ? "pipeline" : "list"), [pipeGraph, setPipeGraph] = (0, import_react22.useState)(() => typeof boot.pipelineGraph === "string" ? boot.pipelineGraph : "");
  const [openedWfs, setOpenedWfs] = (0, import_react22.useState)(() => bootSet(boot.opened)), [closedWfs, setClosedWfs] = (0, import_react22.useState)(() => bootSet(boot.closed));
  const [openNodes, setOpenNodes] = (0, import_react22.useState)(() => bootSet(boot.tasks)), [mainW, setMainW] = (0, import_react22.useState)(0);
  const mainRef = (0, import_react22.useRef)(null), rowRefs = (0, import_react22.useRef)(/* @__PURE__ */ new Map()), copyTimerRef = (0, import_react22.useRef)(null);
  const rawCols = Array.isArray(state.taskColumns) ? state.taskColumns.filter((id) => TASK_COLUMN_IDS.includes(id)) : [];
  const serverColumns = rawCols.length ? rawCols : [...TASK_COLUMN_IDS], columns = pendingCols || serverColumns;
  (0, import_react22.useEffect)(() => {
    setPendingCols(null);
  }, [serverColumns.join(",")]);
  const applyColumns = async (next) => {
    setPendingCols(next);
    const r = await act("task.columns.set", { columns: next }, false);
    if (!r.ok) setPendingCols(null);
    return r.ok;
  };
  (0, import_react22.useEffect)(() => {
    saveWtPrefs(wsId, { statusSet, zenMode, query, view, pipelineGraph: pipeGraph, opened: [...openedWfs], closed: [...closedWfs], tasks: [...openNodes] });
  }, [wsId, statusSet, zenMode, query, view, pipeGraph, openedWfs, closedWfs, openNodes]);
  (0, import_react22.useEffect)(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);
  (0, import_react22.useLayoutEffect)(() => {
    const el = mainRef.current;
    if (!el) return;
    const apply3 = () => setMainW(el.clientWidth || 0);
    apply3();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", apply3);
      return () => window.removeEventListener("resize", apply3);
    }
    const ro = new ResizeObserver(apply3);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasTask]);
  const bp = taskBreakpoint(mainW);
  if (canvasTask) return /* @__PURE__ */ import_react22.default.createElement("div", { ref: mainRef, className: "pl-tv " + bp }, /* @__PURE__ */ import_react22.default.createElement(TaskCanvas, { task: canvasTask, agents, onClose: () => setCanvasTaskId(null), backLabel: tr("nav.backTasks") }));
  const tasks = state.tasks || [], q = query.trim().toLowerCase(), tableWide = mainW >= 720;
  const visible = tasks.filter((t) => matchesTaskFilter(t, statusSet, zenMode) && taskMatches(t, q));
  const groups = buildGroups(visible);
  const wfOpen = (grp) => closedWfs.has(grp.gid) ? false : openedWfs.has(grp.gid) ? true : grp.tasks.some((t) => !isClosedTaskStatus(taskStatusOf(t)));
  const toggleWf = (gid) => {
    const open = wfOpen(groups.find((x2) => x2.gid === gid) || { gid, tasks: [] }), flip = (p, add) => {
      const n = new Set(p);
      add ? n.add(gid) : n.delete(gid);
      return n;
    };
    setOpenedWfs((p) => flip(p, !open));
    setClosedWfs((p) => flip(p, open));
  };
  const setRowRef = (id) => (el) => {
    if (el) rowRefs.current.set(id, el);
    else rowRefs.current.delete(id);
  };
  const applyBulk = (st2) => {
    setOpenedWfs(new Set(st2.openedGroups));
    setClosedWfs(new Set(st2.closedGroups));
    setOpenNodes(new Set(st2.openNodes));
  };
  const toggleTaskNodes = (t, e) => {
    if (e) e.stopPropagation();
    setOpenNodes((p) => {
      const n = new Set(p);
      n.has(t.id) ? n.delete(t.id) : n.add(t.id);
      return n;
    });
  };
  const copyTaskId = (t) => {
    const id = String(t.displayId || "");
    return copyToast(id, setToast, tr("toast.taskIdCopied", { id }), tr("toast.taskIdCopyFailed"));
  };
  const scheduleCopyId = (t, e) => {
    e.stopPropagation();
    e.preventDefault();
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      copyTimerRef.current = null;
      copyTaskId(t);
    }, 250);
  };
  const insertTaskRef = (t, e) => {
    e.stopPropagation();
    e.preventDefault();
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    const r = appendToComposer(ctx, sessionId, `${t.displayId} ${t.title}`);
    setToast?.(r.ok ? { text: tr("toast.taskIdInserted", { id: t.displayId }) } : { text: tr(r.reason === "no-session" ? "tasks.insertNoSession" : "toast.taskIdInsertFailed"), kind: "error" });
  };
  const onRowActivate = (t, hasNodes) => (e) => {
    if (hasNodes && !e.target?.closest?.(".pl-tt-title,.pl-tc-title,.pl-tt-exp,.pl-id-copy,.pl-tsub-agent")) toggleTaskNodes(t, e);
  };
  const leadOf = (t) => agents.get(t.l1AgentId) || agents.get(taskNormalNodes2(t).find((n) => n.assigneeAgentId)?.assigneeAgentId);
  const idBtn = (t) => /* @__PURE__ */ import_react22.default.createElement("button", { type: "button", className: "pl-id pl-id-copy", title: tr("tasks.copyIdTitle"), "aria-label": tr("tasks.copyIdAria", { id: t.displayId }), onClick: (e) => scheduleCopyId(t, e), onDoubleClick: (e) => insertTaskRef(t, e) }, t.displayId);
  const expBtn = (t, open, hasNodes, cls = "pl-tt-exp") => {
    const aria = tr(open ? "tasks.rowCollapseAria" : "tasks.rowExpandAria", { id: t.displayId });
    return /* @__PURE__ */ import_react22.default.createElement("button", { className: cls, "aria-expanded": open, disabled: !hasNodes, "aria-label": aria, title: aria, onClick: (e) => toggleTaskNodes(t, e) }, /* @__PURE__ */ import_react22.default.createElement(FoldIcon, { open, size: 14 }));
  };
  const taskCell = (id, t, cur, lead) => {
    if (id === "id") return idBtn(t);
    if (id === "title") return /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-tt-title", onClick: () => openTask(t), title: t.title }, t.title);
    if (id === "priority") return PriorityCell({ priority: t.priority }) || DASH;
    if (id === "module") return t.module && /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-module", title: t.module }, t.module) || DASH;
    if (id === "stage") return cur && /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-tt-cur " + statusTone(nodeDisplayStatus(cur)), title: cur.name }, cur.name) || DASH;
    if (id === "owner") return lead && owner(lead, null, 22) || DASH;
    if (id === "progress") return /* @__PURE__ */ import_react22.default.createElement(TaskProgress, { task: t });
    if (id === "updated") return /* @__PURE__ */ import_react22.default.createElement(TimeCell, { at: t.updatedAt });
    if (id === "status") return /* @__PURE__ */ import_react22.default.createElement(StatusCell, { row: t, size: 16 });
    return null;
  };
  const nodeTableCell = (id, n, i) => {
    if (id === "id") return /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-tsub-no" }, nodeNo(n, i));
    if (id === "title") return /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-tsub-name", title: n.name }, n.name, isMarker(n) ? null : /* @__PURE__ */ import_react22.default.createElement(NodeKindIcon, { kind: n.kind, size: 10 }));
    if (id === "owner") {
      const who = nodeOwnerOf(agents, n);
      if (!who) return DASH;
      const sid = n.assigneeRuntimeSessionId || "", label = nameOf(who);
      return /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-tsub-agent", type: "button", disabled: !sid, title: tr(sid ? "tasks.detail.openSession" : "tasks.nodeNoSession"), "aria-label": sid ? tr("tasks.openNodeSession", { name: label }) : tr("tasks.nodeNoSession"), onClick: (e) => {
        e.stopPropagation();
        openAgentSession(ctx, sid);
      } }, /* @__PURE__ */ import_react22.default.createElement(Avatar, { agent: who, size: 22 }), /* @__PURE__ */ import_react22.default.createElement("span", { className: "nm2" }, label));
    }
    if (id === "status") return /* @__PURE__ */ import_react22.default.createElement(StatusCell, { row: n, size: 13 });
    if (id === "updated") return /* @__PURE__ */ import_react22.default.createElement(TimeCell, { at: n.updatedAt });
    return null;
  };
  const groupHeadProps = (grp, cls) => ({ className: cls, ...pressable(() => toggleWf(grp.gid), { "aria-expanded": wfOpen(grp), "aria-label": tr(wfOpen(grp) ? "tasks.collapseGroup" : "tasks.expandGroup", { name: grp.name }) }) });
  const groupHeadInner = (grp) => {
    const agg = groupAggregate(grp.tasks);
    return /* @__PURE__ */ import_react22.default.createElement(import_react22.default.Fragment, null, /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-chev-btn", "aria-hidden": "true" }, /* @__PURE__ */ import_react22.default.createElement(FoldIcon, { open: wfOpen(grp), size: 13 })), /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-wf-name" }, grp.name), /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-count" }, taskCountText(grp.tasks.length)), agg ? /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-agg" }, agg) : null);
  };
  const emptyAction = (label, primary, onClick) => /* @__PURE__ */ import_react22.default.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-button" + (primary ? " primary" : ""), onClick }, tr(label)));
  const cell = (id, node) => /* @__PURE__ */ import_react22.default.createElement("td", { key: id, className: "pl-ttc-" + id }, node);
  const viewSeg = /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-seg", role: "group", "aria-label": tr("pipeline.viewLabel") }, /* @__PURE__ */ import_react22.default.createElement("button", { className: view === "list" ? "on" : "", "aria-pressed": view === "list", onClick: () => setView("list") }, tr("pipeline.viewList")), /* @__PURE__ */ import_react22.default.createElement("button", { className: view === "pipeline" ? "on" : "", "aria-pressed": view === "pipeline", onClick: () => setView("pipeline") }, tr("pipeline.viewPipeline")));
  return /* @__PURE__ */ import_react22.default.createElement("div", { ref: mainRef, className: "pl-tv " + bp + (view === "pipeline" ? " pl-tv-pipe" : "") }, /* @__PURE__ */ import_react22.default.createElement(DecisionInbox, { state, act, busy, openTask }), /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-task-toolbar" }, /* @__PURE__ */ import_react22.default.createElement(StatusFilterMenu, { statusSet, onChange: setStatusSet, locked: zenMode === "focus" }), /* @__PURE__ */ import_react22.default.createElement(ZenButton, { mode: zenMode, onChange: () => {
    const n = nextFilterOnZenClick({ statusSet, zenMode });
    setStatusSetRaw(n.statusSet);
    setZenMode(n.zenMode);
  } }), /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-spacer" }), viewSeg, /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-button pl-icon-btn", title: tr("common.expandAll"), "aria-label": tr("common.expandAll"), onClick: () => applyBulk(bulkExpandState(groups.flatMap((g) => g.tasks), groups.map((g) => g.gid))) }, /* @__PURE__ */ import_react22.default.createElement(ChevronsIcon, { up: false })), /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-button pl-icon-btn", title: tr("tasks.collapseToTasks"), "aria-label": tr("tasks.collapseToTasks"), onClick: () => applyBulk(collapseToTasksState(groups.map((g) => g.gid))) }, /* @__PURE__ */ import_react22.default.createElement(ChevronsIcon, { up: true })), tableWide ? /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-addwrap" }, /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-button pl-coltoggle", "aria-haspopup": "dialog", "aria-expanded": colOpen, title: tr("tasks.colButton"), disabled: busy, onClick: () => setColOpen((v) => !v) }, tr("tasks.colButton")), colOpen ? /* @__PURE__ */ import_react22.default.createElement(ColumnPicker, { columns, onApply: applyColumns, onClose: () => setColOpen(false) }) : null) : null, /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: createTask }, tr("tasks.newTask"))), colOpen ? /* @__PURE__ */ import_react22.default.createElement(EscapeCatch, { onEscape: () => setColOpen(false) }) : null, /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-task-searchrow" }, /* @__PURE__ */ import_react22.default.createElement("input", { className: "pl-input pl-task-search", type: "search", value: query, placeholder: tr("tasks.searchPlaceholder"), "aria-label": tr("tasks.searchPlaceholder"), onChange: (e) => setQuery(e.target.value) })), !tasks.length ? /* @__PURE__ */ import_react22.default.createElement(EmptyBox, { title: tr("empty.tasksAll"), hint: tr("empty.tasksAllHint") }, emptyAction("tasks.newTask", true, createTask)) : view === "pipeline" ? /* @__PURE__ */ import_react22.default.createElement(PipelineView, { tasks: visible, graphs: state.graphs || [], agents, preferredId: pipeGraph, onSelect: setPipeGraph, openTask, copyId: copyTaskId }) : !visible.length ? /* @__PURE__ */ import_react22.default.createElement(EmptyBox, { title: tr(zenMode === "focus" ? "tasks.emptyFocus" : "tasks.emptyFilter"), hint: tr("tasks.emptyFilterHint") }, emptyAction("tasks.clearFilter", false, () => {
    setStatusSet(resetTaskFilter().statusSet);
    setZenMode("off");
    setQuery("");
  })) : tableWide ? /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-card" }, /* @__PURE__ */ import_react22.default.createElement("table", { className: "pl-ttable" }, /* @__PURE__ */ import_react22.default.createElement("colgroup", null, /* @__PURE__ */ import_react22.default.createElement("col", { className: "pl-ttc-exp" }), columns.map((id) => /* @__PURE__ */ import_react22.default.createElement("col", { key: id, className: "pl-ttc-" + id }))), /* @__PURE__ */ import_react22.default.createElement("thead", null, /* @__PURE__ */ import_react22.default.createElement("tr", null, /* @__PURE__ */ import_react22.default.createElement("th", { className: "pl-ttc-exp", "aria-hidden": "true" }), columns.map((id) => /* @__PURE__ */ import_react22.default.createElement("th", { key: id, className: "pl-ttc-" + id, scope: "col" }, tr(TASK_COLUMN_LABELS[id]))))), /* @__PURE__ */ import_react22.default.createElement("tbody", null, groups.map((grp) => /* @__PURE__ */ import_react22.default.createElement(import_react22.default.Fragment, { key: "g-" + grp.gid }, /* @__PURE__ */ import_react22.default.createElement("tr", { className: "pl-wf" }, /* @__PURE__ */ import_react22.default.createElement("td", { colSpan: columns.length + 1 }, /* @__PURE__ */ import_react22.default.createElement("div", { ...groupHeadProps(grp, "pl-flex") }, groupHeadInner(grp)))), wfOpen(grp) ? grp.tasks.map((t) => {
    const cur = taskCurrentNode(t), lead = leadOf(t), open = openNodes.has(t.id), hasNodes = (t.nodes || []).length > 0;
    return /* @__PURE__ */ import_react22.default.createElement(import_react22.default.Fragment, { key: t.id }, /* @__PURE__ */ import_react22.default.createElement("tr", { className: "pl-task-row", ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) }, /* @__PURE__ */ import_react22.default.createElement("td", { className: "pl-ttc-exp" }, expBtn(t, open, hasNodes)), columns.map((id) => cell(id, taskCell(id, t, cur, lead)))), open && hasNodes ? (t.nodes || []).map((n, i) => {
      const st2 = nodeDisplayStatus(n);
      return /* @__PURE__ */ import_react22.default.createElement("tr", { key: n.id || i, className: "pl-tsub-row" + (st2 === "running" || st2 === "blocked" || st2 === "awaiting" ? " on" : "") + (st2 === "completed" || st2 === "unexecuted" ? " dim" : "") }, /* @__PURE__ */ import_react22.default.createElement("td", { className: "pl-ttc-exp" }), columns.map((id) => cell(id, nodeTableCell(id, n, i))));
    }) : null);
  }) : null))))) : groups.map((grp) => /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-task-group", key: grp.gid }, /* @__PURE__ */ import_react22.default.createElement("div", { ...groupHeadProps(grp, "pl-group-head") }, groupHeadInner(grp)), wfOpen(grp) ? grp.tasks.map((t) => {
    const cur = taskCurrentNode(t), lead = leadOf(t), open = openNodes.has(t.id), nodes = t.nodes || [], hasNodes = nodes.length > 0, st2 = taskSegments2(t);
    return /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-task-card", key: t.id, ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) }, expBtn(t, open, hasNodes, "pl-tt-exp pl-tc-exp"), /* @__PURE__ */ import_react22.default.createElement("button", { className: "pl-tc-title", onClick: () => openTask(t), title: t.title }, t.title), /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-tc-top" }, statusBadge(t.status), taskStatusExtra(t) ? /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-status-extra" }, taskStatusExtra(t)) : null, /* @__PURE__ */ import_react22.default.createElement(TimeCell, { at: t.updatedAt })), /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-tc-meta", title: metaJoin([cur ? cur.name : "", lead ? nameOf(lead) : ""]) }, idBtn(t), cur ? /* @__PURE__ */ import_react22.default.createElement(import_react22.default.Fragment, null, /* @__PURE__ */ import_react22.default.createElement("span", { className: "sep" }, "·"), /* @__PURE__ */ import_react22.default.createElement("span", { className: "cur", title: cur.name }, cur.name)) : null, lead ? /* @__PURE__ */ import_react22.default.createElement(import_react22.default.Fragment, null, /* @__PURE__ */ import_react22.default.createElement("span", { className: "sep" }, "·"), owner(lead, null, 18)) : null), /* @__PURE__ */ import_react22.default.createElement("span", { className: "pl-tc-prog" }, `${st2.done}/${st2.total}`), open && hasNodes ? /* @__PURE__ */ import_react22.default.createElement("div", { className: "pl-tc-subs" }, nodes.map((n, i) => {
      const who = nodeOwnerOf(agents, n), label = who ? nameOf(who) : "", st3 = nodeDisplayStatus(n);
      return /* @__PURE__ */ import_react22.default.createElement("div", { key: n.id || i, className: "pl-subrow compact" + (st3 === "completed" || st3 === "unexecuted" ? " dim" : "") }, /* @__PURE__ */ import_react22.default.createElement("span", { className: "no" }, nodeNo(n, i)), /* @__PURE__ */ import_react22.default.createElement("span", { className: "nm", title: n.name }, n.name), /* @__PURE__ */ import_react22.default.createElement("span", { className: "kind" }, isMarker(n) ? null : /* @__PURE__ */ import_react22.default.createElement(NodeKindIcon, { kind: n.kind, size: 12, iconOnly: true })), who ? /* @__PURE__ */ import_react22.default.createElement("span", { className: "who", title: label }, /* @__PURE__ */ import_react22.default.createElement(Avatar, { agent: who, size: 18 }), /* @__PURE__ */ import_react22.default.createElement("span", { className: "nm2" }, label)) : /* @__PURE__ */ import_react22.default.createElement("span", { className: "who" }), /* @__PURE__ */ import_react22.default.createElement("span", { className: "stt " + statusTone(st3) }, /* @__PURE__ */ import_react22.default.createElement(StatusIcon, { status: st3, size: 12 })), /* @__PURE__ */ import_react22.default.createElement(TimeCell, { at: n.updatedAt }));
    })) : null);
  }) : null)));
}

// src/client/features/tasks/TaskWorkspace.tsx
var clampTreeW = (w) => Math.max(240, Math.min(600, w));
function TaskWorkspace(props) {
  const treeW = typeof props.treeW === "number" ? props.treeW : 320, setTreeW = typeof props.setTreeW === "function" ? props.setTreeW : () => {
  };
  const [railOpen, setRailOpen] = (0, import_react23.useState)(() => loadTreeUi().open !== false);
  const [barWide, setBarWide] = (0, import_react23.useState)(true), [avail, setAvail] = (0, import_react23.useState)(null), [treeResizing, setTreeResizing] = (0, import_react23.useState)(false);
  const rootRef = (0, import_react23.useRef)(null), cleanupRef = (0, import_react23.useRef)(null);
  const treeData = Array.isArray(props.state.agentTree) ? props.state.agentTree : props.state.agentTree?.roots || props.state.agentTree?.flat || [];
  const treeChats = Array.isArray(props.state.agentChats) ? props.state.agentChats : [];
  const wsName = String(props.state.workspace?.name || "").trim();
  (0, import_react23.useLayoutEffect)(() => {
    const el = rootRef.current, root = el?.closest?.(".pl-root") || null;
    if (!el) return;
    const apply3 = () => {
      setBarWide((el.clientWidth || 0) >= 720);
      const rr = (root || el).getBoundingClientRect();
      let padB = 0;
      try {
        padB = parseFloat(getComputedStyle(root || el).paddingBottom || "0") || 0;
      } catch {
      }
      setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
    };
    apply3();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply3) : null;
    if (ro) {
      ro.observe(el);
      if (root) ro.observe(root);
    }
    window.addEventListener("resize", apply3);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", apply3);
    };
  }, []);
  (0, import_react23.useEffect)(() => () => {
    cleanupRef.current?.();
  }, []);
  const startTreeResize = (e) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.focus();
    } catch {
    }
    cleanupRef.current?.();
    const startX = e.clientX, startW = treeW, onMove = (ev) => setTreeW(clampTreeW(startW + (startX - ev.clientX)));
    const listen = (on2) => {
      for (const ev of ["pointermove", "pointerup", "pointercancel"]) (on2 ? document.addEventListener : document.removeEventListener).call(document, ev, ev === "pointermove" ? onMove : finish);
    };
    const finish = () => {
      cleanupRef.current = null;
      listen(false);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      setTreeResizing(false);
    };
    cleanupRef.current = finish;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    setTreeResizing(true);
    listen(true);
  };
  const setRail = (open) => {
    saveTreeUi({ open });
    setRailOpen(open);
  };
  const onTreeKey = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setTreeW(clampTreeW(treeW + (e.key === "ArrowLeft" ? -16 : 16)));
    }
  };
  return /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-task-layout", ref: rootRef, style: avail ? { height: `${avail}px` } : void 0 }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-task-main" }, /* @__PURE__ */ import_react23.default.createElement(TasksView, { ...props, barWide })), railOpen ? /* @__PURE__ */ import_react23.default.createElement("aside", { className: "pl-tree-col", style: { width: `${treeW}px` } }, /* @__PURE__ */ import_react23.default.createElement(
    "div",
    {
      className: "pl-tree-grip" + (treeResizing ? " on" : ""),
      role: "separator",
      "aria-orientation": "vertical",
      tabIndex: 0,
      onPointerDown: startTreeResize,
      onKeyDown: onTreeKey,
      "aria-label": tr("agents.tree.resize"),
      "aria-valuenow": treeW,
      "aria-valuemin": 240,
      "aria-valuemax": 600,
      title: tr("agents.tree.resize")
    }
  ), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-tree-col-body" }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-tree-col-head" }, /* @__PURE__ */ import_react23.default.createElement("strong", { title: tr("agents.tree.title") }, wsName ? `${tr("agents.tree.title")} · ${wsName}` : tr("agents.tree.title")), /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react23.default.createElement("button", { className: "pl-mini pl-tree-collapse", onClick: () => setRail(false), "aria-expanded": true, "aria-label": tr("agents.tree.collapse"), title: tr("agents.tree.collapse") }, "»")), treeData.length || treeChats.length ? /* @__PURE__ */ import_react23.default.createElement(AgentTree, { treeData, agents: props.state.agents || [], instances: props.state.instances || [], tasks: props.state.tasks || [], chats: treeChats, hideTitle: true, sessionId: props.sessionId, setToast: props.setToast, onOpen: (sid) => openAgentSession(props.ctx, sid) }) : /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-tree" }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-tree-empty" }, /* @__PURE__ */ import_react23.default.createElement("strong", null, tr("empty.tree")), /* @__PURE__ */ import_react23.default.createElement("span", null, tr("empty.treeHint")))))) : /* @__PURE__ */ import_react23.default.createElement("button", { className: "pl-tree-rail", onClick: () => setRail(true), "aria-label": tr("agents.tree.expand"), title: tr("agents.tree.expand"), "aria-expanded": false }, /* @__PURE__ */ import_react23.default.createElement("span", { className: "ic" }, "«"), /* @__PURE__ */ import_react23.default.createElement("span", { className: "lbl" }, "Agent")));
}

// src/client/features/tasks/TaskDetailDrawer.tsx
var import_react25 = __toESM(require_react(), 1);

// node_modules/.pnpm/marked@18.4.1/node_modules/marked/lib/marked.esm.js
function X() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
var $ = X();
function Oe(l3) {
  $ = l3;
}
var W = { exec: () => null };
function Q(l3) {
  let e = [];
  return (t) => {
    let n = Math.max(0, Math.min(3, t - 1)), r = e[n];
    return r || (r = l3(n), e[n] = r), r;
  };
}
function h5(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (r, s) => {
    let i = typeof s == "string" ? s : s.source;
    return i = i.replace(x.caret, "$1"), t = t.replace(r, i), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
var Te = ((l3 = "") => {
  try {
    return !!new RegExp("(?<=1)(?<!1)" + l3);
  } catch {
    return false;
  }
})();
var Ge = "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)";
var x = { codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm, listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/, outputLinkReplace: /\\([\[\]])/g, indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/, beginningSpace: /^[ \t]{1,3}/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, endingSpaceTabChar: /[ \t]$/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, leadingSpaceTab: /^[ \t]+/, multipleSpaceGlobal: /\s+/g, multipleSpaceTabGlobal: /[ \t\r\n]+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm, blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/, blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/, blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/, nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/, listSetextUnderline: /^ {0,3}(?:=+|-+)[ \t]*$/, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\][ \t]+\S/, listReplaceTask: /^\[[ xX]\][ \t]+/, listTaskCheckbox: /\[[ xX]\]/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableHeader: new RegExp(Ge + "(?:\\n|$)"), tableDelimiter: /[:|]/, tableContent: /[^ \t\r\n]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/, numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (l3) => new RegExp(`^( {0,3}${l3})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: Q((l3) => new RegExp(`^ {0,${l3}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)), hrRegex: Q((l3) => new RegExp(`^ {0,${l3}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)), fencesBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)), headingBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}#{1,6}(?:[ \\t\\n]|$)`)), pedanticHeadingBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}#`)), htmlBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}(?:</?(?:${ye})(?:[ \\t]+|\\n|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")), blockquoteBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}>`)), nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/, listTextInterrupt: /^(?:[><]|#{1,6}(?:[ \t]|$)|```|~~~|(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)|(?:=+|-+)[ \t]*$|(?:[-*_][ \t]*){3,}$)|\|/ };
var ct = /^(?:[ \t]*(?:\n|$))+/;
var ht = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
var dt = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
var ie = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
var gt = /^ {0,3}(#{1,6})(?=[ \t\n]|$)(.*)(?:\n+|$)/;
var oe = / {0,3}#{1,6}(?:[ \t\n]|$)/;
var Pe = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
var ye = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var ae = h5(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", ye).getRegex();
var Qe = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
var We = (l3) => h5(Qe).replace(/bull/g, Pe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, l3).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, ae).getRegex();
var ve = We(oe);
var je = h5(Qe).replace(/bull/g, Pe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, oe).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, ae).getRegex();
var Se = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
var kt = /^[^\n]+/;
var _e = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
var ft = h5(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", _e).replace("title", /(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex();
var xt = h5(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, Pe).getRegex();
var Ce = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var mt = h5("^ {0,3}(?:<(script|pre|style|textarea)(?:[\\s>]|$)[\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", Ce).replace("tag", ye).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
var $e = (l3, e = oe) => h5(Se).replace("hr", ie).replace("heading", e).replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", l3).replace("html", ae).getRegex();
var bt = $e(x.listInterruptsParagraph);
var Ue = / {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/;
var Rt = $e(Ue);
var Ze = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
var Ke = (l3) => h5(/^(first)(?:next)*/).replace("first", h5(Ze).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", h5(Ze).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, l3).getRegex();
var Ot = Ke(Rt);
var Ie = { blockquote: Ot, code: ht, def: ft, fences: dt, heading: gt, hr: ie, html: mt, lheading: ve, lheadingAfterDef: h5(ve).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), list: xt, newline: ct, paragraph: bt, table: W, text: kt };
var Tt = h5(Ge + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", ie).replace("heading", oe).replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html", ae).getRegex();
var wt = { ...Ie, lheading: je, lheadingAfterDef: h5(je).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), table: Tt, paragraph: h5(Se).replace("hr", ie).replace("heading", oe).replace("|lheading", "").replace("table", x.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", x.listInterruptsParagraph).replace("html", ae).getRegex() };
var Xe = / {0,3}#{1,6}(?:\s|$)/;
var Pt = We(Xe);
var yt = { ...Ie, blockquote: Ke($e(Ue, Xe)), html: h5(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", Ce).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: W, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: h5(Se).replace("hr", ie).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").replace("lheading", Pt).getRegex() };
var St = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var _t = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var Ve = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
var Ct = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var M = /[\p{P}\p{S}]/u;
var V = /[\s\p{P}\p{S}]/u;
var J = /[^\s\p{P}\p{S}]/u;
var $t = h5(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, V).getRegex();
var It = /[\p{Pi}\p{Ps}"']/u;
var Je = /(?!~)[\p{P}\p{S}]/u;
var Lt = /(?!~)[\s\p{P}\p{S}]/u;
var At = /(?:[^\s\p{P}\p{S}]|~)/u;
var Et = h5(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", Te ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
var Ye = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var zt = h5(Ye, "u").replace(/punct/g, M).getRegex();
var Mt = h5(Ye, "u").replace(/punct/g, Je).getRegex();
var Bt = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
var Dt = h5(Bt, "u").replace(/openQuote/g, It).replace(/punct/g, M).getRegex();
var et = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var qt = h5(et, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Ht = h5(et, "gu").replace(/\(\?=\[\\s\]\|\$\)/g, "(?=~*(?:[\\s]|$))").replace(/\(\?=punctSpace\|\$\)/g, "(?=~*(?:punctSpace|$))").replace(/\(\?=notPunctSpace\)/g, `(?=~*${J.source})`).replace(/\(\?=punct\)/g, "(?=~*punct)").replace(/notPunctSpace/g, At).replace(/punctSpace/g, Lt).replace(/punct/g, Je).getRegex();
var vt = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
var jt = h5(vt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Zt = h5("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Nt = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
var Ft = h5(Nt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Gt = h5(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, M).getRegex();
var Qt = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var Wt = h5(Qt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Ut = h5(/\\(punct)/, "gu").replace(/punct/g, M).getRegex();
var Kt = h5(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, M).getRegex();
var Xt = h5(/^<(scheme:[^ \x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var Vt = h5(Ce).replace("(?:-->|$)", "-->").getRegex();
var Jt = h5("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Vt).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var tt = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
var de = h5(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", tt).getRegex();
var ge = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
var Yt = h5(/\((?:char)*\)/).replace("char", ge).getRegex();
var en = h5(/\((?:char|p1)*\)/).replace("char", ge).replace("p1", Yt).getRegex();
var tn = h5(/\((?:char|p2)*\)/).replace("char", ge).replace("p2", en).getRegex();
var nn = h5(/(?!<)(?:char|p3)+/).replace("char", ge).replace("p3", tn).getRegex();
var rn = h5(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", de).replace("href", h5(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", nn).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)/).getRegex();
var sn = h5(/^!?\[(label)\]\[(ref)\]/).replace("label", de).replace("ref", _e).getRegex();
var on = h5(/^!?\[(ref)\](?:\[\])?/).replace("ref", _e).getRegex();
var Ne = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
var an = h5(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", tt).getRegex();
var ln = h5("reflink|nolink(?!\\()", "g").replace("reflink", h5(/^!?\[(label)\]\[(ref)\]/).replace("label", an).replace("ref", Ne).getRegex()).replace("nolink", h5(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ne).getRegex()).getRegex();
var Fe = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var un = /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
var pn = h5(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, un).getRegex();
var Le = { _backpedal: W, anyPunctuation: Ut, anyPunctuationOutsideCode: Kt, autolink: Xt, blockSkip: Et, br: Ve, code: _t, del: W, delLDelim: W, delRDelim: W, emStrongLDelim: zt, emStrongRDelimAst: qt, emStrongRDelimUnd: Zt, escape: St, link: rn, nolink: on, punctuation: $t, reflink: sn, reflinkSearch: ln, tag: Jt, text: Ct, url: W };
var cn = { ...Le, emStrongLDelim: Dt, emStrongRDelimAst: jt, emStrongRDelimUnd: Ft, link: h5(/^!?\[(label)\]\((.*?)\)/).replace("label", de).getRegex(), reflink: h5(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", de).getRegex() };
var we = { ...Le, emStrongRDelimAst: Ht, emStrongLDelim: Mt, delLDelim: Gt, delRDelim: Wt, url: h5(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", pn).replace("protocol", Fe).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: h5(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocolStart(?:protocol):\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocolStart", Te ? "(?<![a-zA-Z])" : "").replace("protocol", Fe).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", Te ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex() };
var hn = { ...we, br: h5(Ve).replace("{2,}", "*").getRegex(), text: h5(we.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
var le = { normal: Ie, gfm: wt, pedantic: yt };
var Y = { normal: Le, gfm: we, breaks: hn, pedantic: cn };
var dn = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var nt = (l3) => dn[l3];
function P(l3, e) {
  if (e) {
    if (x.escapeTest.test(l3)) return l3.replace(x.escapeReplace, nt);
  } else if (x.escapeTestNoEncode.test(l3)) return l3.replace(x.escapeReplaceNoEncode, nt);
  return l3;
}
function st(l3) {
  return x.numericCharacterReference.test(l3) ? l3.replace(x.numericCharacterReferenceOrAmpersand, (e, t, n) => {
    if (t === void 0 && n === void 0) return "&amp;";
    let r = t === void 0 ? Number.parseInt(n, 16) : Number.parseInt(t, 10);
    return r === 0 || r > 1114111 || r >= 55296 && r <= 57343 ? "�" : r === 38 ? "&amp;" : String.fromCodePoint(r);
  }) : l3;
}
function Ae(l3) {
  try {
    l3 = encodeURI(l3).replace(x.percentDecode, "%");
  } catch {
    return null;
  }
  return l3;
}
function ke(l3, e) {
  let t = l3.replace(x.findPipe, (s, i, o) => {
    let a = false, p = i;
    for (; --p >= 0 && o[p] === "\\"; ) a = !a;
    return a ? "|" : " |";
  }), n = t.split(x.splitPipe), r = 0;
  if (x.tableContent.test(n[0]) || n.shift(), n.length > 0 && !x.tableContent.test(n[n.length - 1]) && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (; r < n.length; r++) {
    let s = n[r], i = s.search(x.tableContent);
    if (i === -1) {
      n[r] = "";
      continue;
    }
    let o = s.length;
    for (; !x.tableContent.test(s[o - 1]); ) o--;
    n[r] = s.slice(i, o).replace(x.slashPipe, "|");
  }
  return n;
}
function B(l3, e, t) {
  let n = l3.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let s = l3.charAt(n - r - 1);
    if (s === e && !t) r++;
    else if (s !== e && t) r++;
    else break;
  }
  return l3.slice(0, n - r);
}
function Ee(l3) {
  let e = l3.split(`
`), t = e.length - 1;
  for (; t >= 0 && x.blankLine.test(e[t]); ) t--;
  return e.length - t <= 2 ? l3 : e.slice(0, t + 1).join(`
`);
}
function te(l3, e = false) {
  let t = e ? x.multipleSpaceGlobal : x.multipleSpaceTabGlobal;
  return l3.trim().replace(t, " ").toLowerCase().toUpperCase().toLowerCase();
}
function ze(l3, e) {
  if (l3.indexOf(e[0]) === -1 && l3.indexOf(e[1]) === -1) return -1;
  let t = 0;
  for (let n = 0; n < l3.length; n++) if (l3[n] === "\\") n++;
  else if (l3[n] === e[0]) t++;
  else if (l3[n] === e[1] && (t--, t < 0)) return n;
  return t > 0 ? -2 : -1;
}
var ee = /* @__PURE__ */ new WeakMap();
function Me(l3) {
  let e = { "*": -1, _: -1 }, t = -1, n = l3.length;
  for (let r = 0; r < n; r++) {
    let s = l3[r];
    if (s !== "*" && s !== "_" && s !== "~") continue;
    let i = r === 0 ? `
` : l3[r - 1], o = r + 1;
    for (; o < n && l3[o] === s; ) o++;
    i !== " " && i !== "	" && i !== `
` && i !== "\r" && i !== "\f" && (s === "~" ? t = r : e[s] = r), r = o - 1;
  }
  return { maskedSrc: l3, lastPossibleEmStrongCloserIndex: e, lastPossibleDelCloserIndex: t };
}
function it(l3, e) {
  let t = Me(e), n = ee.get(l3);
  n ? n.push(t) : ee.set(l3, [t]);
}
function ot(l3) {
  let e = ee.get(l3);
  e && (e.pop(), e.length === 0 && ee.delete(l3));
}
function fe(l3, e, t) {
  let n = ee.get(l3)?.at(-1);
  return n && n.maskedSrc === e ? n.lastPossibleEmStrongCloserIndex[t] : Me(e).lastPossibleEmStrongCloserIndex[t];
}
function xe(l3, e) {
  let t = ee.get(l3)?.at(-1);
  return t && t.maskedSrc === e ? t.lastPossibleDelCloserIndex : Me(e).lastPossibleDelCloserIndex;
}
function ne(l3, e = 0) {
  let t = e, n = "";
  for (let r of l3) if (r === "	") {
    let s = 4 - t % 4;
    n += " ".repeat(s), t += s;
  } else n += r, t++;
  return n;
}
function at(l3) {
  let e, t = false;
  return l3.map((n) => {
    if (t) return n;
    let { depth: r, expanded: s, keptIndent: i, content: o } = gn(n, e?.depth ?? 1 / 0);
    if (e?.depth !== r && (e = void 0), e) {
      let p = x.blockquoteFenceClose.exec(o)?.[1];
      return !p || p[0] !== e.marker[0] || p.length < e.marker.length ? i : (e = void 0, s);
    }
    if (t = x.blockquoteListItemStart.test(o), t) return n;
    let a = x.blockquoteFenceOpen.exec(o)?.[1];
    return a && (e = { marker: a, depth: r }), s;
  }).join(`
`);
}
function gn(l3, e) {
  let t = 0, n = 0, r = 0, s = 0, i = "";
  for (; r < e; ) {
    let u = t, d = n;
    for (; l3[u] === " " || l3[u] === "	"; ) d += rt(l3[u], d), u++;
    if (l3[u] !== ">" || d - s > 3) break;
    i += " ".repeat(d - n) + ">", r++, t = u + 1, n = d + 1, s = l3[t] === " " || l3[t] === "	" ? n + 1 : n;
  }
  if (r === 0) return { depth: r, expanded: l3, keptIndent: l3, content: l3 };
  let o = "", a = "";
  for (; (l3[t] === " " || l3[t] === "	") && n < s + 4; ) {
    let u = rt(l3[t], n);
    o += " ".repeat(u), a += n < s && u > 1 ? " ".repeat(u) : l3[t], n += u, t++;
  }
  let p = l3.slice(t);
  return { depth: r, expanded: i + o + p, keptIndent: i + a + p, content: " ".repeat(Math.max(0, n - s)) + p };
}
function rt(l3, e) {
  return l3 === "	" ? 4 - e % 4 : 1;
}
function kn(l3, e) {
  let t = "";
  for (let n = 0; n < l3.length; n++) {
    if (l3[n] === "`") {
      let r = e.inline.code.exec(l3.slice(n));
      if (r) {
        t += r[0], n += r[0].length - 1;
        continue;
      }
    }
    if (l3[n] === "\\" && (l3[n + 1] === "[" || l3[n + 1] === "]")) {
      t += l3[n + 1], n++;
      continue;
    }
    t += l3[n];
  }
  return t;
}
function lt(l3, e, t, n, r) {
  let s = e.href, i = e.title || null, o = kn(l3[1], r), a = l3[0].charAt(0) === "!", p = n.state.inLink, u = n.state.linkEmitted, d = n.state.inRawBlock;
  n.state.inLink = true, n.state.linkEmitted = false;
  let k = n.inlineTokens(o), g = n.state.linkEmitted;
  if (n.state.linkEmitted = u, n.state.inLink = p, !a) {
    if (g) {
      n.state.inRawBlock = d;
      return;
    }
    n.state.linkEmitted = true;
  }
  return { type: a ? "image" : "link", raw: t, href: s, title: i, text: o, tokens: k };
}
function fn(l3, e, t, n) {
  let r = l3.match(t.other.indentCodeCompensation);
  if (r === null) return e;
  let s = r[1].length;
  return e.split(`
`).map((i) => {
    let o = i.match(t.other.beginningSpace);
    if (o === null) return i;
    let [a] = o, p = a.indexOf("	");
    if (p !== -1 && p < s) {
      if (n) return " ".repeat(4 - s) + i.slice(p + 1);
      if (l3[s] === "~") return i;
    }
    return i.slice(Math.min(a.length, s));
  }).join(`
`);
}
function ut(l3, e, t) {
  let n = l3, r;
  for (; !e.test(n) && (r = t.other.nestedBlockMarker.exec(n)); ) n = n.slice(r[0].length);
  return n;
}
function pt(l3, e, t, n) {
  if (!e.includes("<")) return false;
  for (let r = 0; r < e.length; r++) {
    if (e[r] === "\\") {
      r++;
      continue;
    }
    if (e[r] === "`") {
      let o = n.inline.code.exec(e.slice(r));
      if (o) {
        r += o[0].length - 1;
        continue;
      }
    }
    if (e[r] !== "<") continue;
    let s = l3.slice(t + r), i = n.inline.tag.exec(s) || n.inline.autolink.exec(s);
    if (i) {
      if (i[0].length > e.length - r) return true;
      r += i[0].length - 1;
    }
  }
  return false;
}
var I = class {
  options;
  rules;
  lexer;
  constructor(e) {
    this.options = e || $;
  }
  space(e) {
    let t = this.rules.block.newline.exec(e);
    if (t && t[0].length > 0) return { type: "space", raw: t[0] };
  }
  code(e) {
    if (!this.options.pedantic && this.lexer?.state.lastToken?.type === "def") return;
    let t = this.rules.block.code.exec(e);
    if (t) {
      let n = this.options.pedantic ? t[0] : Ee(t[0]), r = n.replace(this.rules.other.codeRemoveIndent, "");
      return { type: "code", raw: n, codeBlockStyle: "indented", text: r };
    }
  }
  fences(e) {
    let t = this.rules.block.fences.exec(e);
    if (t) {
      let n = t[0], r = fn(n, t[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
      t[3] !== void 0 && (r === "" || r.endsWith(`
`)) && (r += `
`);
      let s = t[2];
      if (s) {
        let i = 0, o = s.length;
        for (; i < o && (s[i] === " " || s[i] === "	"); ) i++;
        for (; o > i && (s[o - 1] === " " || s[o - 1] === "	"); ) o--;
        s = s.slice(i, o).replace(this.rules.inline.anyPunctuation, "$1");
      }
      return { type: "code", raw: n, lang: s, text: r };
    }
  }
  heading(e) {
    let t = this.rules.block.heading.exec(e);
    if (t) {
      let n = t[2].trim();
      if (this.rules.other.endingHash.test(n)) {
        let r = B(n, "#");
        (this.options.pedantic || !r || this.rules.other.endingSpaceTabChar.test(r)) && (n = r.trim());
      }
      return { type: "heading", raw: B(t[0], `
`), depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
    }
  }
  hr(e) {
    let t = this.rules.block.hr.exec(e);
    if (t) return { type: "hr", raw: B(t[0], `
`) };
  }
  blockquote(e) {
    let t = this.rules.block.blockquote.exec(e);
    if (t) {
      let n = B(t[0], `
`).split(`
`), r = "", s = "", i = [];
      for (; n.length > 0; ) {
        let o = false, a = [], p;
        for (p = 0; p < n.length; p++) if (this.rules.other.blockquoteStart.test(n[p])) a.push(n[p]), o = true;
        else if (!o) a.push(n[p]);
        else break;
        n = n.slice(p);
        let u = a.join(`
`), k = (this.lexer.state.top && !this.lexer.state.inBlockquote && u.includes("	") ? at(a) : u).replace(this.rules.other.blockquoteMarkerWhitespace, (R, _, b) => b.startsWith(" ") ? _ + " " + b.slice(1) : _ + ne(b, _.length)).replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
        r = r ? `${r}
${u}` : u, s = s ? `${s}
${k}` : k;
        let g = this.lexer.state.top, c = this.lexer.state.inBlockquote, O = this.lexer.state.lastToken;
        if (this.lexer.state.top = true, this.lexer.state.inBlockquote = true, this.lexer.blockTokens(k, i, true), this.lexer.state.top = g, this.lexer.state.inBlockquote = c, n.length === 0) break;
        let m = i.length - 1;
        for (; !this.options.pedantic && m >= 0 && i[m].type === "space"; ) m--;
        let w = i[m], f = i.slice(m + 1).map((R) => R.raw).join("");
        if (w?.type === "code" || w?.type === "heading" || w?.type === "hr" || w?.type === "html" || w?.type === "table") break;
        if (w?.type === "blockquote") {
          let R = w, _ = n.join(`
`), b = R.raw + f + `
` + _.replace(this.rules.other.blockquoteSetextReplace2, "");
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[m - 1];
          let L = this.blockquote(b);
          this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = O, i.splice(m, i.length - m, L);
          let A = b.substring(L.raw.length).replace(/^\n/, ""), E = A ? A.split(`
`).length : 0, Z = E ? n.slice(0, -E) : n;
          if (Z.length > 0 && (r = `${r}
${Z.join(`
`)}`), s = s.substring(0, s.length - f.length - R.text.length) + L.text, n = n.slice(Z.length), n.length > 0 && this.rules.other.blockquoteStart.test(n[0])) continue;
          break;
        } else if (w?.type === "list") {
          let R = w, _ = R.raw + f + `
` + n.join(`
`);
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[m - 1];
          let b = this.list(_);
          this.lexer.state.top = g, this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = O, i.splice(m, i.length - m, b);
          let L = R.raw.length + f.length, A = b.raw.length > L ? _.slice(L + 1, b.raw.length).split(`
`).length : 0;
          if (A > 0) {
            let E = n.slice(0, A).join(`
`);
            r = `${r}
${E}`, s = `${s}
${E}`;
          }
          if (n = n.slice(A), n.length > 0 && !this.rules.other.blockquoteStart.test(n[0])) break;
          continue;
        }
      }
      return { type: "blockquote", raw: r, tokens: i, text: s };
    }
  }
  list(e) {
    let t = this.rules.block.list.exec(e);
    if (t) {
      if (!this.options.pedantic && this.lexer.state.lastToken?.type === "text" && !this.rules.other.listInterruptsParagraph.test(e)) return;
      let n = e, r = () => n.length - e.length, s = t[1].trim(), i = s.length > 1, o = { type: "list", raw: "", ordered: i, start: i ? +s.slice(0, -1) : "", loose: false, items: [] };
      s = i ? `\\d{1,9}\\${s.slice(-1)}` : `\\${s}`, this.options.pedantic && (s = i ? s : "[*+-]");
      let a = this.rules.other.listItemRegex(s), p = false;
      for (; e; ) {
        let g = false, c = "";
        if (!(t = a.exec(e)) || this.rules.block.hr.test(e)) break;
        let O = r();
        e = e.substring(t[0].length);
        let m = t[2].split(`
`, 1)[0], w = t[1].length, f = this.options.pedantic ? ne(m, w) : m.replace(this.rules.other.leadingSpaceTab, (A) => ne(A, w)), R = e.split(`
`, 1)[0], _ = !f.trim(), b = 0;
        if (this.options.pedantic ? (b = 2, c = f.trimStart()) : _ ? b = w + 1 : (b = f.search(this.rules.other.nonSpaceChar), b = b > 4 ? 1 : b, c = f.slice(b), f = c, b += w), _ && this.rules.other.blankLine.test(R) && (e = e.substring(R.length + 1), g = true), !g) {
          let A = this.rules.other.nextBulletRegex(b), E = this.rules.other.hrRegex(b), Z = this.rules.other.fencesBeginRegex(b), G = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(b) : this.rules.other.headingBeginRegex(b), re = this.rules.other.htmlBeginRegex(b), pe = this.rules.other.blockquoteBeginRegex(b), ce = false, N = this.options.pedantic ? -2 : -1, De = 0, he = 0;
          for (; e; ) {
            let qe = e.split(`
`, 1)[0], q;
            if (R = qe, this.options.pedantic ? (R = R.replace(this.rules.other.listReplaceNesting, "  "), q = R) : q = R.replace(this.rules.other.leadingSpaceTab, (H) => ne(H)), Z.test(R) || G.test(R) || re.test(R) || pe.test(R) || A.test(R) || E.test(R)) break;
            if (q.search(this.rules.other.nonSpaceChar) >= b || !R.trim()) c += `
` + q.slice(b), ce = false;
            else {
              if (_) break;
              if (N > -2 && he <= c.length) {
                for (let C of c.slice(he).split(`
`)) {
                  let K = C.search(this.rules.other.nonSpaceChar);
                  if (N >= 0 && K >= 0 && (K >= N + 4 || !this.rules.other.listTextInterrupt.test(C.slice(K)))) continue;
                  N = -1;
                  let v = C.includes("	") ? C : ut(C, E, this.rules), se = v.search(this.rules.other.nonSpaceChar);
                  if (se < 0 || se > 3) continue;
                  let Re = v.slice(se);
                  if (!this.rules.other.listTextInterrupt.test(Re)) N = C.length - Re.length, De = v === C ? N + 4 : 0;
                  else if ("`~<".includes(Re[0])) {
                    N = -2;
                    break;
                  }
                }
                he = c.length + 1;
              }
              let H = f;
              if (!this.options.pedantic && !c.includes(`
`) && !f.includes("	") && (H = ut(f, E, this.rules), !H.trim())) break;
              let me = H.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4;
              if (me && N < 0 || Z.test(H) || G.test(H) || re.test(H) || E.test(H)) break;
              if (!this.options.pedantic && !ce) {
                let C = f.replace(this.rules.other.nestedContainerMarkers, "");
                if (this.rules.block.fences.test(C) || this.rules.block.heading.test(C) || this.rules.block.hr.test(C)) break;
              }
              let He = !this.options.pedantic && this.rules.other.listSetextUnderline.test(R) && (me || !R.includes("	") && this.rules.block.lheading.test(`${f}
${R}`)) ? " ".repeat(me ? De : 4) + R.trimStart() : R, be = !this.options.pedantic && !ce && q.startsWith("    ") ? this.rules.block.list.exec(f) : null;
              if (be?.[2]) {
                let C = be[1].length, K = be[2].replace(this.rules.other.leadingSpaceTab, (se) => ne(se, C)), v = K.search(this.rules.other.nonSpaceChar);
                v > 0 && v <= 4 && !this.rules.other.nestedBlockMarker.test(K.slice(v)) && q.search(this.rules.other.nonSpaceChar) >= C + v && this.rules.other.listInterruptsParagraph.test(q.slice(C + v)) && (He = `    ${q}`);
              }
              c += `
` + He, he = c.length + 1, ce = true;
            }
            _ = !R.trim(), e = e.substring(qe.length + 1), f = q.slice(b);
          }
        }
        let L = n.slice(O, r());
        o.loose || (p ? o.loose = true : this.rules.other.doubleBlankLine.test(L) && (p = true)), o.items.push({ type: "list_item", raw: L, task: !!this.options.gfm && this.rules.other.listIsTask.test(c), loose: false, text: c, tokens: [] });
      }
      let u = o.items.at(-1);
      if (u) u.raw = u.raw.trimEnd(), u.text = u.text.trimEnd();
      else return;
      o.raw = n.slice(0, r()).trimEnd();
      let d = [], k = this.lexer.state.top;
      for (let g of o.items) if (this.lexer.state.top = false, d.push(this.lexer.inlineQueue.length), g.tokens = this.lexer.blockTokens(g.text, []), !o.loose) {
        let c = g.tokens.filter((m) => m.type === "space"), O = c.length > 0 && c.some((m) => this.rules.other.anyLine.test(m.raw));
        o.loose = O;
      }
      this.lexer.state.top = k;
      for (let g = 0; g < o.items.length; g++) {
        let c = o.items[g], O = c.tokens[0];
        if (c.task && (O?.type === "text" || O?.type === "paragraph")) {
          c.text = c.text.replace(this.rules.other.listReplaceTask, ""), O.raw = O.raw.replace(this.rules.other.listReplaceTask, ""), O.text = O.text.replace(this.rules.other.listReplaceTask, "");
          let m = this.lexer.inlineQueue;
          for (let f = d[g]; f < m.length; f++) if (m[f].tokens === O.tokens) {
            m[f].src = m[f].src.replace(this.rules.other.listReplaceTask, "");
            break;
          }
          let w = this.rules.other.listTaskCheckbox.exec(c.raw);
          if (w) {
            let f = { type: "checkbox", raw: w[0] + " ", checked: w[0] !== "[ ]" };
            c.checked = f.checked, o.loose ? c.tokens[0] && ["paragraph", "text"].includes(c.tokens[0].type) && "tokens" in c.tokens[0] && c.tokens[0].tokens ? (c.tokens[0].raw = f.raw + c.tokens[0].raw, c.tokens[0].text = f.raw + c.tokens[0].text, c.tokens[0].tokens.unshift(f)) : c.tokens.unshift({ type: "paragraph", raw: f.raw, text: f.raw, tokens: [f] }) : c.tokens.unshift(f);
          }
        } else c.task && (c.task = false);
      }
      if (o.loose) for (let g of o.items) {
        g.loose = true;
        for (let c of g.tokens) c.type === "text" && (c.type = "paragraph");
      }
      return o;
    }
  }
  html(e) {
    let t = this.rules.block.html.exec(e);
    if (t) {
      let n = this.lexer.state.lastToken?.type;
      if (!this.options.pedantic && (n === "paragraph" || n === "text") && !this.rules.other.htmlBeginRegex(4).test(e)) return;
      let r = Ee(t[0]);
      return { type: "html", block: true, raw: r, pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: r };
    }
  }
  def(e) {
    let t = this.rules.block.def.exec(e);
    if (t) {
      if (!this.rules.other.startAngleBracket.test(t[2]) && ze(t[2], "()") !== -1) return;
      let n = te(t[1], this.options.pedantic), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", s = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
      return { type: "def", tag: n, raw: B(t[0], `
`), href: r, title: s };
    }
  }
  table(e) {
    let t, n;
    if (this.options.gfm && !this.options.pedantic) {
      let o = this.rules.other.tableHeader.exec(e);
      if (!o || !this.rules.other.tableDelimiter.test(o[2]) || (t = ke(o[1]), n = o[2].replace(this.rules.other.tableAlignChars, "").split("|"), t.length !== n.length)) return;
    }
    let r = this.rules.block.table.exec(e);
    if (!r || !this.rules.other.tableDelimiter.test(r[2])) return;
    t ??= ke(r[1]), n ??= r[2].replace(this.rules.other.tableAlignChars, "").split("|");
    let s = this.rules.other.tableContent.test(r[3] ?? "") ? r[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], i = { type: "table", raw: B(r[0], `
`), header: [], align: [], rows: [] };
    if (t.length === n.length) {
      for (let o of n) this.rules.other.tableAlignRight.test(o) ? i.align.push("right") : this.rules.other.tableAlignCenter.test(o) ? i.align.push("center") : this.rules.other.tableAlignLeft.test(o) ? i.align.push("left") : i.align.push(null);
      for (let o = 0; o < t.length; o++) i.header.push({ text: t[o], tokens: this.lexer.inline(t[o]), header: true, align: i.align[o] });
      for (let o of s) i.rows.push(ke(o, i.header.length).map((a, p) => ({ text: a, tokens: this.lexer.inline(a), header: false, align: i.align[p] })));
      return i;
    }
  }
  lheading(e) {
    let n = (!this.options.pedantic && this.lexer?.state.lastToken?.type === "def" ? this.rules.block.lheadingAfterDef : this.rules.block.lheading).exec(e);
    if (n) {
      let r = n[1].trim();
      return { type: "heading", raw: B(n[0], `
`), depth: n[2].charAt(0) === "=" ? 1 : 2, text: r, tokens: this.lexer.inline(r) };
    }
  }
  paragraph(e) {
    let t = this.rules.block.paragraph.exec(e);
    if (t) {
      let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
      return { type: "paragraph", raw: t[0], text: n, tokens: this.lexer.inline(n) };
    }
  }
  text(e) {
    let t = this.rules.block.text.exec(e);
    if (t) {
      let n = t[0], r = t[0], s = this.rules.other.textIndentedContinuation.exec(e.slice(n.length));
      return s && (n += s[0], r += s[0].replace(this.rules.other.codeRemoveIndent, "")), { type: "text", raw: n, text: r, tokens: this.lexer.inline(r) };
    }
  }
  escape(e) {
    if (e.charCodeAt(0) !== 92) return;
    let t = this.rules.inline.escape.exec(e);
    if (t) return { type: "escape", raw: t[0], text: t[1] };
  }
  tag(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.tag.exec(e);
    if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
  }
  link(e) {
    if (this.lexer.state.linkParenPossible === false) return;
    let t = e.charCodeAt(0);
    if (t !== 91 && t !== 33) return;
    let n = this.rules.inline.link.exec(e);
    if (n) {
      let r = n[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && pt(e, n[1], r, this.rules)) return;
      let s = n[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(s)) {
        if (!this.rules.other.endAngleBracket.test(s)) return;
        let p = B(s.slice(0, -1), "\\");
        if ((s.length - p.length) % 2 === 0) return;
      } else {
        let p = ze(n[2], "()");
        if (p === -2) return;
        if (p > -1) {
          let d = (n[0].indexOf("!") === 0 ? 5 : 4) + n[1].length + p;
          n[2] = n[2].substring(0, p), n[0] = n[0].substring(0, d).trim(), n[3] = "";
        }
      }
      let i = B(n[0].slice(0, -1), "\\");
      if ((n[0].length - i.length) % 2 === 0) return;
      let o = n[2], a = "";
      if (this.options.pedantic) {
        let p = this.rules.other.pedanticHrefTitle.exec(o);
        p && (o = p[1], a = p[3]);
      } else a = n[3] ? n[3].slice(1, -1) : "";
      return this.options.pedantic && (o = o.trim()), this.rules.other.startAngleBracket.test(o) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(s) ? o = o.slice(1) : o = o.slice(1, -1)), lt(n, { href: o && o.replace(this.rules.inline.anyPunctuation, "$1"), title: a && a.replace(this.rules.inline.anyPunctuation, "$1") }, n[0], this.lexer, this.rules);
    }
  }
  reflink(e, t) {
    let n = e.charCodeAt(0);
    if (n !== 91 && n !== 33) return;
    let r;
    if ((r = this.rules.inline.reflink.exec(e)) || (r = this.rules.inline.nolink.exec(e))) {
      let s = r[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && pt(e, r[1], s, this.rules)) return;
      let i = t[te(r[2] || r[1], this.options.pedantic)];
      if (!i) {
        let o = r[0].charAt(0);
        return { type: "text", raw: o, text: o };
      }
      return lt(r, i, r[0], this.lexer, this.rules);
    }
  }
  emStrong(e, t, n = "") {
    let r = this.rules.inline.emStrongLDelim.exec(e);
    if (!r || !r[1] && !r[2] && !r[3] && !r[4]) return;
    let s = r[0][0], i = n === s, o = t.length - e.length, a = o;
    for (; !this.options.pedantic && a > 0 && t[a - 1] === s; ) a--;
    let p = [...t.slice(Math.max(0, a - 2), a)].at(-1) ?? "", u = p === "*" || p === "_" || !!this.rules.inline.punctuation.exec(p);
    a < o && (n = p);
    let d = a < o ? u : n === "*" || n === "_" || !!this.rules.inline.punctuation.exec(n);
    if (r[4] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
    let k = r[1] || r[3] || "";
    if (!k || !n || d) {
      let g = [...r[0]].length - 1, c, O, m = g, w = 0, f = o - a + g, R = !this.options.pedantic && !!p.trim() && (!!k || s === "*" && !u);
      if (s !== "*" && s !== "_") return;
      let _ = s === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, b = fe(this, t, s), L = t.length - e.length + g;
      if (b < L) return;
      t = t.slice(-1 * e.length + g);
      let A = b - L;
      for (_.lastIndex = 0; (r = _.exec(t)) !== null && !(r.index > A); ) {
        if (c = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !c) continue;
        O = [...c].length;
        let E = O > m - g;
        if (r[3] || r[4]) {
          m += O;
          continue;
        } else if ((r[5] || r[6] || R && E) && f % 3 && !((f + O) % 3)) {
          if (i && (r[5] || r[6])) break;
          w += O;
          continue;
        }
        if (m -= O, m > 0) continue;
        O = Math.min(O, O + m + w);
        let Z = [...r[0]][0].length, G = e.slice(0, g + r.index + Z + O);
        if (Math.min(g, O) % 2) {
          let pe = G.slice(1, -1);
          return { type: "em", raw: G, text: pe, tokens: this.lexer.inlineTokens(pe) };
        }
        let re = G.slice(2, -2);
        return { type: "strong", raw: G, text: re, tokens: this.lexer.inlineTokens(re) };
      }
    }
  }
  codespan(e) {
    if (e.charCodeAt(0) !== 96) return;
    let t = this.rules.inline.code.exec(e);
    if (t) {
      let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), s = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
      return r && s && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
    }
  }
  br(e) {
    let t = e.charCodeAt(0);
    if (t !== 32 && t !== 92 && t !== 10) return;
    let n = this.rules.inline.br.exec(e);
    if (n) return { type: "br", raw: n[0] };
  }
  del(e, t, n = "") {
    if (e.charCodeAt(0) !== 126) return;
    let r = this.rules.inline.delLDelim.exec(e);
    if (!r) return;
    if (!(r[1] || "") || !n || this.rules.inline.punctuation.exec(n)) {
      let i = [...r[0]].length - 1, o, a, p = i, u = this.rules.inline.delRDelim, d = xe(this, t), k = t.length - e.length + i;
      if (d < k) return;
      t = t.slice(-1 * e.length + i);
      let g = d - k;
      for (u.lastIndex = 0; (r = u.exec(t)) !== null && !(r.index > g); ) {
        if (o = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !o || (a = [...o].length, a !== i)) continue;
        if (r[3] || r[4]) {
          p += a;
          continue;
        }
        if (p -= a, p > 0) continue;
        a = Math.min(a, a + p);
        let c = [...r[0]][0].length, O = e.slice(0, i + r.index + c + a), m = O.slice(i, -i);
        return { type: "del", raw: O, text: m, tokens: this.lexer.inlineTokens(m) };
      }
    }
  }
  autolink(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.autolink.exec(e);
    if (t) {
      let n, r;
      return t[2] === "@" ? (n = t[1], r = "mailto:" + n) : (n = t[1], r = n), { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  url(e) {
    let t;
    if (t = this.rules.inline.url.exec(e)) {
      let n, r;
      if (t[2] === "@") n = t[0], r = "mailto:" + n;
      else {
        let s;
        do
          s = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
        while (s !== t[0]);
        n = t[0], t[1] === "www." ? r = "http://" + t[0] : r = t[0];
      }
      return { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  inlineText(e) {
    let t = this.rules.inline.text.exec(e);
    if (t) {
      let n = this.lexer.state.inRawBlock;
      return { type: "text", raw: t[0], text: n ? t[0] : st(t[0]), escaped: n };
    }
  }
};
var y = class l {
  tokens;
  options;
  state;
  inlineQueue;
  tokenizer;
  constructor(e) {
    this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || $, this.options.tokenizer = this.options.tokenizer || new I(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, linkEmitted: false, linkParenPossible: true, top: true, inBlockquote: false };
    let t = { other: x, block: le.normal, inline: Y.normal };
    this.options.pedantic ? (t.block = le.pedantic, t.inline = Y.pedantic) : this.options.gfm && (t.block = le.gfm, this.options.breaks ? t.inline = Y.breaks : t.inline = Y.gfm), this.tokenizer.rules = t;
  }
  static get rules() {
    return { block: le, inline: Y };
  }
  static lex(e, t) {
    return new l(t).lex(e);
  }
  static lexInline(e, t) {
    let n = new l(t);
    return e.includes("\r") && (e = e.replace(x.carriageReturn, `
`)), n.inlineTokens(e);
  }
  lex(e) {
    e = e.replace(x.carriageReturn, `
`), this.blockTokens(e, this.tokens);
    for (let t = 0; t < this.inlineQueue.length; t++) {
      let n = this.inlineQueue[t];
      this.state.inRawBlock = false, this.inlineTokens(n.src, n.tokens);
    }
    return this.inlineQueue = [], this.tokens;
  }
  blockTokens(e, t = [], n = false) {
    this.tokenizer.lexer = this;
    let r = this.state.lastToken;
    this.options.pedantic && (e = e.replace(x.tabCharGlobal, "    ").replace(x.spaceLine, ""));
    let s = 1 / 0, i, o = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === I.prototype.paragraph;
    for (; e; ) {
      if (e.length < s) s = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      this.state.lastToken = t.at(-1);
      let a;
      if (this.options.extensions?.block?.some((u) => (a = u.call({ lexer: this }, e, t)) ? (e = e.substring(a.raw.length), t.push(a), true) : false)) continue;
      if (a = this.tokenizer.space(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        a.raw.length === 1 && u !== void 0 ? u.raw += `
` : t.push(a);
        continue;
      }
      if (a = this.tokenizer.code(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.at(-1).src = u.text) : t.push(a);
        continue;
      }
      if (a = this.tokenizer.fences(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.heading(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.hr(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.blockquote(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.list(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.html(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.def(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.raw, this.inlineQueue.at(-1).src = u.text) : (this.tokens.links[a.tag] || (this.tokens.links[a.tag] = { href: a.href, title: a.title }), t.push(a));
        continue;
      }
      if (a = this.tokenizer.table(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.lheading(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startBlock) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startBlock.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (this.state.top && (a = this.tokenizer.paragraph(p))) {
        let u = t.at(-1);
        (n || u === i && o) && u?.type === "paragraph" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text, i = u) : (t.push(a), i = a), n = p.length !== e.length, e = e.substring(a.raw.length);
        continue;
      }
      if (a = this.tokenizer.text(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text) : t.push(a);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return this.state.top = true, this.state.lastToken = r, t;
  }
  inline(e, t = []) {
    return this.inlineQueue.push({ src: e, tokens: t }), t;
  }
  linkInText(e) {
    if (!e.includes("[")) return false;
    let t = this.tokenizer.rules.inline.link;
    for (let n of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (t.test(n[0]) && e.charAt(n.index - 1) !== "!") return true;
    for (let n of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
      let r = n[0], s = r.lastIndexOf("[");
      if (!(r.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, te(r.slice(s + 1, -1), this.options.pedantic))) && !(s > 1 && this.linkInText(r.slice(1, s - 1)))) return true;
    }
    return false;
  }
  inlineTokens(e, t = []) {
    this.tokenizer.lexer = this;
    let n = this.state.linkParenPossible;
    this.state.linkParenPossible = e.includes(")");
    try {
      return this.#t(e, t);
    } finally {
      this.state.linkParenPossible = n;
    }
  }
  #t(e, t) {
    let n = e.includes("*") || e.includes("_") || e.includes("~"), r = n || this.options.hooks?.emStrongMask || this.tokenizer.emStrong !== I.prototype.emStrong || this.tokenizer.del !== I.prototype.del ? this.#r(e) : e;
    if (!n) return this.#e(e, r, t);
    it(this.tokenizer, r);
    try {
      return this.#e(e, r, t);
    } finally {
      ot(this.tokenizer);
    }
  }
  #e(e, t, n) {
    let r = false, s = "", i = 1 / 0;
    for (; e; ) {
      if (e.length < i) i = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      r || (s = ""), r = false;
      let o;
      if (this.options.extensions?.inline?.some((u) => (o = u.call({ lexer: this }, e, n)) ? (e = e.substring(o.raw.length), n.push(o), true) : false)) continue;
      if (o = this.tokenizer.escape(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.tag(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.link(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.reflink(e, this.tokens.links)) {
        e = e.substring(o.raw.length);
        let u = n.at(-1);
        o.type === "text" && u?.type === "text" ? (u.raw += o.raw, u.text += o.text) : n.push(o);
        continue;
      }
      let a = e[0];
      if (a === "*" || a === "_") {
        let u = t.length - e.length;
        if (fe(this.tokenizer, t, a) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === a.charCodeAt(0); ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !!c.escaped === this.state.inRawBlock ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: this.state.inRawBlock }), e = e.substring(k), s = a, r = true;
          continue;
        }
      } else if (a === "~") {
        let u = t.length - e.length;
        if (xe(this.tokenizer, t) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === 126; ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !!c.escaped === this.state.inRawBlock ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: this.state.inRawBlock }), e = e.substring(k), s = a, r = true;
          continue;
        }
      }
      if (o = this.tokenizer.emStrong(e, t, s)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.codespan(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.br(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.del(e, t, s)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.autolink(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (!this.state.inLink && (o = this.tokenizer.url(e))) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startInline) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startInline.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (o = this.tokenizer.inlineText(p)) {
        e = e.substring(o.raw.length), o.raw.slice(-1) !== "_" && (s = o.raw.slice(-1)), r = true;
        let u = n.at(-1);
        u?.type === "text" ? (u.raw += o.raw, u.text += o.text) : n.push(o);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return n;
  }
  #n(e, t) {
    let { blockSkip: n, tag: r, autolink: s } = this.tokenizer.rules.inline, i = "", o = 0, a;
    for (n.lastIndex = 0; a = n.exec(e); ) {
      let p = a.index + (a[2] ? a[2].length : 0), u = a.index + a[0].length;
      if (e.charAt(p) === "<") {
        let d = t.slice(p), k = r.exec(d) || s.exec(d);
        if (!k) {
          n.lastIndex = p + 1;
          continue;
        }
        u = p + k[0].length, n.lastIndex = u;
      }
      i += e.slice(o, p) + "[" + "a".repeat(u - p - 2) + "]", o = u;
    }
    return i + e.slice(o);
  }
  #r(e) {
    let t = e;
    if (this.tokens.links && e.includes("[")) {
      let n = this.tokenizer.rules.inline.reflinkSearch, r = (s) => {
        let i = s.lastIndexOf("[");
        if (!Object.hasOwn(this.tokens.links, te(s.slice(i + 1, -1), this.options.pedantic))) return s;
        if (i > 1 && s.charAt(0) !== "!") {
          let o = s.slice(1, i - 1);
          if (this.linkInText(o)) return "[" + o.replace(n, r) + "][" + "a".repeat(s.length - i - 2) + "]";
        }
        return "[" + "a".repeat(s.length - 2) + "]";
      };
      t = t.replace(n, r);
    }
    return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (n, r, s) => s ? "+".repeat(n.length) : r ? r + n.slice(r.length, -r.length).replace(/`/g, "+") + r : n), t = this.#n(t, e), t = this.options.hooks?.emStrongMask?.call({ lexer: this }, t) ?? t, t;
  }
  infiniteLoopError(e) {
    let t = "Infinite loop on byte: " + e;
    if (this.options.silent) console.error(t);
    else throw new Error(t);
  }
};
function Be(l3, e = false) {
  let t;
  for (let n = 0; n < l3.length; n++) {
    let r = l3[n], s = r;
    if (r.type === "codespan" || r.type === "escape" || e && r.type === "text") {
      let i = P(r.text, true);
      i !== r.text && (s = { ...r, text: i });
    } else if (r.type === "link" && r.autolink) {
      let i = P(r.text, true), o = r.tokens, a = o && (o.length === 1 && o[0].type === "text" && o[0].text === r.text ? i !== r.text ? [{ ...o[0], text: i }] : o : Be(o, true));
      (i !== r.text || a !== o) && (s = a !== o ? { ...r, text: i, tokens: a } : { ...r, text: i });
    } else if ("tokens" in r && r.tokens) {
      let i = Be(r.tokens, e);
      i !== r.tokens && (s = { ...r, tokens: i });
    }
    s !== r ? (t || (t = l3.slice(0, n)), t.push(s)) : t && t.push(r);
  }
  return t || l3;
}
var D = class {
  options;
  parser;
  constructor(e) {
    this.options = e || $;
  }
  space(e) {
    return "";
  }
  code({ text: e, lang: t, escaped: n }) {
    let r = (t || "").trim().match(x.notSpaceStart)?.[0], s = e ? e.replace(x.endingNewline, "") + `
` : "";
    return r ? '<pre><code class="language-' + P(r) + '">' + (n ? s : P(s, true)) + `</code></pre>
` : "<pre><code>" + (n ? s : P(s, true)) + `</code></pre>
`;
  }
  blockquote({ tokens: e }) {
    return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
  }
  html({ text: e }) {
    return e;
  }
  def(e) {
    return "";
  }
  heading({ tokens: e, depth: t }) {
    return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
  }
  hr(e) {
    return `<hr>
`;
  }
  list(e) {
    let t = e.ordered, n = e.start, r = "";
    for (let o = 0; o < e.items.length; o++) {
      let a = e.items[o];
      r += this.listitem(a);
    }
    let s = t ? "ol" : "ul", i = t && n !== 1 ? ' start="' + n + '"' : "";
    return "<" + s + i + `>
` + r + "</" + s + `>
`;
  }
  listitem(e) {
    return `<li>${this.parser.parse(e.tokens)}</li>
`;
  }
  checkbox({ checked: e }) {
    return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
  }
  paragraph({ tokens: e }) {
    return `<p>${this.parser.parseInline(e)}</p>
`;
  }
  table(e) {
    let t = "", n = "";
    for (let s = 0; s < e.header.length; s++) n += this.tablecell(e.header[s]);
    t += this.tablerow({ text: n });
    let r = "";
    for (let s = 0; s < e.rows.length; s++) {
      let i = e.rows[s];
      n = "";
      for (let o = 0; o < i.length; o++) n += this.tablecell(i[o]);
      r += this.tablerow({ text: n });
    }
    return r && (r = `<tbody>${r}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + r + `</table>
`;
  }
  tablerow({ text: e }) {
    return `<tr>
${e}</tr>
`;
  }
  tablecell(e) {
    let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
    return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
  }
  strong({ tokens: e }) {
    return `<strong>${this.parser.parseInline(e)}</strong>`;
  }
  em({ tokens: e }) {
    return `<em>${this.parser.parseInline(e)}</em>`;
  }
  codespan({ text: e }) {
    return `<code>${P(e, true)}</code>`;
  }
  br(e) {
    return "<br>";
  }
  del({ tokens: e }) {
    return `<del>${this.parser.parseInline(e)}</del>`;
  }
  link({ href: e, title: t, text: n, tokens: r, autolink: s }) {
    let i = s ? P(n, true) : this.parser.parseInline(r), o = Ae(e);
    if (o === null) return i;
    e = P(o, s);
    let a = '<a href="' + e + '"';
    return t && (a += ' title="' + P(t) + '"'), a += ">" + i + "</a>", a;
  }
  image({ href: e, title: t, text: n, tokens: r }) {
    r && (n = this.parser.parseInline(Be(r), this.parser.textRenderer));
    let s = Ae(e);
    if (s === null) return P(n);
    e = s;
    let i = `<img src="${P(e)}" alt="${P(n)}"`;
    return t && (i += ` title="${P(t)}"`), i += ">", i;
  }
  text(e) {
    return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : P(e.text);
  }
};
var j = class {
  parser;
  strong({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  em({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  codespan({ text: e }) {
    return e;
  }
  del({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  html({ text: e }) {
    return e;
  }
  text({ text: e }) {
    return e;
  }
  link({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  image({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  br() {
    return `
`;
  }
  checkbox({ raw: e }) {
    return e;
  }
};
var S2 = class l2 {
  options;
  renderer;
  textRenderer;
  constructor(e) {
    this.options = e || $, this.options.renderer = this.options.renderer || new D(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new j(), this.textRenderer.parser = this;
  }
  static parse(e, t) {
    return new l2(t).parse(e);
  }
  static parseInline(e, t) {
    return new l2(t).parseInline(e);
  }
  parse(e) {
    this.renderer.parser = this;
    let t = "";
    for (let n = 0; n < e.length; n++) {
      let r = e[n], s = this.options.extensions?.renderers;
      if (s && Object.hasOwn(s, r.type) && s[r.type]) {
        let o = r, a = s[o.type].call({ parser: this }, o);
        if (a !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(o.type)) {
          t += a === false ? "" : a ?? "";
          continue;
        }
      }
      let i = r;
      switch (i.type) {
        case "space": {
          t += this.renderer.space(i);
          break;
        }
        case "hr": {
          t += this.renderer.hr(i);
          break;
        }
        case "heading": {
          t += this.renderer.heading(i);
          break;
        }
        case "code": {
          t += this.renderer.code(i);
          break;
        }
        case "table": {
          t += this.renderer.table(i);
          break;
        }
        case "blockquote": {
          t += this.renderer.blockquote(i);
          break;
        }
        case "list": {
          t += this.renderer.list(i);
          break;
        }
        case "checkbox": {
          t += this.renderer.checkbox(i);
          break;
        }
        case "html": {
          t += this.renderer.html(i);
          break;
        }
        case "def": {
          t += this.renderer.def(i);
          break;
        }
        case "paragraph": {
          t += this.renderer.paragraph(i);
          break;
        }
        case "text": {
          t += this.renderer.text(i);
          break;
        }
        default: {
          let o = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent) return console.error(o), "";
          throw new Error(o);
        }
      }
    }
    return t;
  }
  parseInline(e, t = this.renderer) {
    t.parser = this;
    let n = "";
    for (let r = 0; r < e.length; r++) {
      let s = e[r], i = this.options.extensions?.renderers;
      if (i && Object.hasOwn(i, s.type) && i[s.type]) {
        let a = i[s.type].call({ parser: this }, s);
        if (a !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(s.type)) {
          n += a === false ? "" : a ?? "";
          continue;
        }
      }
      let o = s;
      switch (o.type) {
        case "escape": {
          n += t.text(o);
          break;
        }
        case "html": {
          n += t.html(o);
          break;
        }
        case "link": {
          n += t.link(o);
          break;
        }
        case "image": {
          n += t.image(o);
          break;
        }
        case "checkbox": {
          n += t.checkbox(o);
          break;
        }
        case "strong": {
          n += t.strong(o);
          break;
        }
        case "em": {
          n += t.em(o);
          break;
        }
        case "codespan": {
          n += t.codespan(o);
          break;
        }
        case "br": {
          n += t.br(o);
          break;
        }
        case "del": {
          n += t.del(o);
          break;
        }
        case "text": {
          n += t.text(o);
          break;
        }
        default: {
          let a = 'Token with "' + o.type + '" type was not found.';
          if (this.options.silent) return console.error(a), "";
          throw new Error(a);
        }
      }
    }
    return n;
  }
};
var z = class {
  options;
  block;
  constructor(e) {
    this.options = e || $;
  }
  static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
  static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
  preprocess(e) {
    return e;
  }
  postprocess(e) {
    return e;
  }
  processAllTokens(e) {
    return e;
  }
  emStrongMask(e) {
    return e;
  }
  provideLexer(e = this.block) {
    return e ? y.lex : y.lexInline;
  }
  provideParser(e = this.block) {
    return e ? S2.parse : S2.parseInline;
  }
};
function F(l3, e) {
  if (Array.isArray(e)) for (let t = 0; t < e.length; t++) l3.push(e[t]);
  else l3.push(e);
}
var ue = class {
  defaults = X();
  options = this.setOptions;
  parse = this.parseMarkdown(true);
  parseInline = this.parseMarkdown(false);
  Parser = S2;
  Renderer = D;
  TextRenderer = j;
  Lexer = y;
  Tokenizer = I;
  Hooks = z;
  constructor(...e) {
    this.use(...e);
  }
  walkTokens(e, t) {
    let n = [];
    for (let r of e) switch (F(n, t.call(this, r)), r.type) {
      case "table": {
        let s = r;
        for (let i of s.header) F(n, this.walkTokens(i.tokens, t));
        for (let i of s.rows) for (let o of i) F(n, this.walkTokens(o.tokens, t));
        break;
      }
      case "list": {
        let s = r;
        F(n, this.walkTokens(s.items, t));
        break;
      }
      default: {
        let s = r;
        this.defaults.extensions?.childTokens?.[s.type] ? this.defaults.extensions.childTokens[s.type].forEach((i) => {
          if (s[i]) {
            let o = s[i].flat(1 / 0);
            F(n, this.walkTokens(o, t));
          }
        }) : s.tokens && F(n, this.walkTokens(s.tokens, t));
      }
    }
    return n;
  }
  use(...e) {
    let t = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
    return e.forEach((n) => {
      let r = { ...n };
      if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((s) => {
        if (!s.name) throw new Error("extension name required");
        if ("renderer" in s && s.renderer) {
          let i = s.renderer, o = t.renderers[s.name];
          o ? t.renderers[s.name] = function(...a) {
            let p = i.apply(this, a);
            return p === false && (p = o.apply(this, a)), p;
          } : t.renderers[s.name] = i;
        }
        if ("tokenizer" in s && s.tokenizer) {
          if (!s.level || s.level !== "block" && s.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
          let i = t[s.level];
          i ? i.unshift(s.tokenizer) : t[s.level] = [s.tokenizer], s.start && (s.level === "block" ? t.startBlock ? t.startBlock.push(s.start) : t.startBlock = [s.start] : s.level === "inline" && (t.startInline ? t.startInline.push(s.start) : t.startInline = [s.start]));
        }
        "childTokens" in s && s.childTokens && (t.childTokens[s.name] = s.childTokens);
      }), r.extensions = t), n.renderer) {
        let s = this.defaults.renderer || new D(this.defaults);
        for (let i in n.renderer) {
          if (!(i in s)) throw new Error(`renderer '${i}' does not exist`);
          if (["options", "parser"].includes(i)) continue;
          let o = i, a = n.renderer[o];
          if (a === void 0) continue;
          let p = s[o];
          s[o] = (...u) => {
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d === false ? "" : d ?? "";
          };
        }
        r.renderer = s;
      }
      if (n.tokenizer) {
        let s = this.defaults.tokenizer || new I(this.defaults);
        for (let i in n.tokenizer) {
          if (!(i in s)) throw new Error(`tokenizer '${i}' does not exist`);
          if (["options", "rules", "lexer"].includes(i)) continue;
          let o = i, a = n.tokenizer[o];
          if (a === void 0) continue;
          let p = s[o];
          s[o] = (...u) => {
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d;
          };
        }
        r.tokenizer = s;
      }
      if (n.hooks) {
        let s = this.defaults.hooks || new z();
        for (let i in n.hooks) {
          if (!(i in s)) throw new Error(`hook '${i}' does not exist`);
          if (["options", "block"].includes(i)) continue;
          let o = i, a = n.hooks[o];
          if (a === void 0) continue;
          let p = s[o];
          if (z.passThroughHooks.has(i)) {
            let u = z.passThroughHooksRespectAsync.has(i);
            s[o] = function(d) {
              let k = (this && typeof this == "object" ? "options" in this && this.options ? this : "lexer" in this ? this.lexer?.options?.hooks : void 0 : void 0) ?? s;
              if (u && k.options.async) return (async () => {
                let c = await a.call(k, d);
                return p.call(k, c);
              })();
              let g = a.call(k, d);
              return p.call(k, g);
            };
          } else s[o] = function(...u) {
            let d = this && typeof this == "object" && this.options ? this : s;
            if (d.options.async) return (async () => {
              let g = await a.apply(d, u);
              return g === false && (g = await p.apply(d, u)), g;
            })();
            let k = a.apply(d, u);
            return k === false && (k = p.apply(d, u)), k;
          };
        }
        r.hooks = s;
      }
      if (n.walkTokens) {
        let s = this.defaults.walkTokens, i = n.walkTokens;
        r.walkTokens = function(o) {
          let a = [];
          return F(a, i.call(this, o)), s && F(a, s.call(this, o)), a;
        };
      }
      this.defaults = { ...this.defaults, ...r };
    }), this;
  }
  setOptions(e) {
    return this.defaults = { ...this.defaults, ...e }, this;
  }
  lexer(e, t) {
    return y.lex(e, t ?? this.defaults);
  }
  parser(e, t) {
    return S2.parse(e, t ?? this.defaults);
  }
  parseMarkdown(e) {
    return (n, r) => {
      let s = { ...r }, i = { ...this.defaults, ...s }, o = this.onError(!!i.silent, !!i.async);
      if (this.defaults.async === true && s.async === false) return o(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
      if (typeof n > "u" || n === null) return o(new Error("marked(): input parameter is undefined or null"));
      if (typeof n != "string") return o(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
      if (i.hooks && ((i.async || i.hooks !== this.defaults.hooks) && Object.getPrototypeOf(i.hooks) === z.prototype && (i.hooks = Object.assign(Object.create(z.prototype), i.hooks)), i.hooks.options = i, i.hooks.block = e), i.async) return (async () => {
        let a = i.hooks ? await i.hooks.preprocess(n) : n, u = await (i.hooks ? await i.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(a, i), d = i.hooks ? await i.hooks.processAllTokens(u) : u;
        i.walkTokens && await Promise.all(this.walkTokens(d, i.walkTokens));
        let g = await (i.hooks ? await i.hooks.provideParser(e) : e ? S2.parse : S2.parseInline)(d, i);
        return i.hooks ? await i.hooks.postprocess(g) : g;
      })().catch(o);
      try {
        i.hooks && (n = i.hooks.preprocess(n));
        let p = (i.hooks ? i.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(n, i);
        i.hooks && (p = i.hooks.processAllTokens(p)), i.walkTokens && this.walkTokens(p, i.walkTokens);
        let d = (i.hooks ? i.hooks.provideParser(e) : e ? S2.parse : S2.parseInline)(p, i);
        return i.hooks && (d = i.hooks.postprocess(d)), d;
      } catch (a) {
        return o(a);
      }
    };
  }
  onError(e, t) {
    return (n) => {
      let r = n instanceof Error ? n : new Error(String(n)), s = r.message + `
Please report this to https://github.com/markedjs/marked.`;
      if (e) {
        let i = "<p>An error occurred:</p><pre>" + P(s, true) + "</pre>";
        return t ? Promise.resolve(i) : i;
      }
      try {
        r.message = s;
      } catch {
      }
      if (t) return Promise.reject(r);
      throw r;
    };
  }
};
var U = new ue();
function T(l3, e) {
  return U.parse(l3, e);
}
function xn(l3, e) {
  return U.parseInline(l3, e);
}
T.options = T.setOptions = function(l3) {
  return U.setOptions(l3), T.defaults = U.defaults, Oe(T.defaults), T;
};
T.getDefaults = X;
T.defaults = $;
function mn(...l3) {
  return U.use(...l3), T.defaults = U.defaults, Oe(T.defaults), T;
}
T.use = mn;
T.walkTokens = function(l3, e) {
  return U.walkTokens(l3, e);
};
T.parseInline = xn;
T.Parser = S2;
T.parser = S2.parse;
T.Renderer = D;
T.TextRenderer = j;
T.Lexer = y;
T.lexer = y.lex;
T.Tokenizer = I;
T.Hooks = z;
T.parse = T;
var lr = T.options;
var ur = T.setOptions;
var pr = T.walkTokens;
var cr = T.parseInline;
var dr = S2.parse;
var gr = y.lex;

// node_modules/.pnpm/dompurify@3.5.1/node_modules/dompurify/dist/purify.es.mjs
function _OverloadYield(e, d) {
  this.v = e, this.k = d;
}
function _arrayLikeToArray(r, a) {
  (null == a || a > r.length) && (a = r.length);
  for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
  return n;
}
function _iterableToArrayLimit(r, t) {
  var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
  if (null != e) {
    var l3, n, i, a, u = [], o = true, f = false;
    try {
      if (i = (e = e.call(r)).next, 0 === t) {
        if (Object(e) !== e) return;
        o = false;
      } else for (; !(o = (l3 = i.call(e)).done) && (u.push(l3.value), u.length !== t); o = true) ;
    } catch (r2) {
      f = true, n = r2;
    } finally {
      try {
        if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return;
      } finally {
        if (f) throw n;
      }
    }
    return u;
  }
}
function _nonIterableRest() {
  throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _slicedToArray(r, e) {
  return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
}
function _unsupportedIterableToArray(r, a) {
  if (r) {
    if ("string" == typeof r) return _arrayLikeToArray(r, a);
    var t = {}.toString.call(r).slice(8, -1);
    return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
  }
}
function AsyncGenerator(e) {
  var t, n;
  function resume(t2, n2) {
    try {
      var r = e[t2](n2), o = r.value, u = o instanceof _OverloadYield;
      Promise.resolve(u ? o.v : o).then(function(n3) {
        if (u) {
          var i = "return" === t2 && o.k ? t2 : "next";
          if (!o.k || n3.done) return resume(i, n3);
          n3 = e[i](n3).value;
        }
        settle(!!r.done, n3);
      }, function(e2) {
        resume("throw", e2);
      });
    } catch (e2) {
      settle(2, e2);
    }
  }
  function settle(e2, r) {
    2 === e2 ? t.reject(r) : t.resolve({
      value: r,
      done: e2
    }), (t = t.next) ? resume(t.key, t.arg) : n = null;
  }
  this._invoke = function(e2, r) {
    return new Promise(function(o, u) {
      var i = {
        key: e2,
        arg: r,
        resolve: o,
        reject: u,
        next: null
      };
      n ? n = n.next = i : (t = n = i, resume(e2, r));
    });
  }, "function" != typeof e.return && (this.return = void 0);
}
AsyncGenerator.prototype["function" == typeof Symbol && Symbol.asyncIterator || "@@asyncIterator"] = function() {
  return this;
}, AsyncGenerator.prototype.next = function(e) {
  return this._invoke("next", e);
}, AsyncGenerator.prototype.throw = function(e) {
  return this._invoke("throw", e);
}, AsyncGenerator.prototype.return = function(e) {
  return this._invoke("return", e);
};
var entries = Object.entries;
var objectKeys = Object.keys;
var setPrototypeOf = Object.setPrototypeOf;
var isFrozen = Object.isFrozen;
var getPrototypeOf = Object.getPrototypeOf;
var getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
var freeze = Object.freeze;
var seal = Object.seal;
var create = Object.create;
var _ref = typeof Reflect !== "undefined" && Reflect;
var apply = _ref.apply;
var construct = _ref.construct;
if (!freeze) freeze = function freeze2(x2) {
  return x2;
};
if (!seal) seal = function seal2(x2) {
  return x2;
};
if (!apply) apply = function apply2(func, thisArg) {
  for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
  return func.apply(thisArg, args);
};
if (!construct) construct = function construct2(Func) {
  for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) args[_key2 - 1] = arguments[_key2];
  return new Func(...args);
};
var arrayForEach = unapply(Array.prototype.forEach);
var arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
var arrayPop = unapply(Array.prototype.pop);
var arrayPush = unapply(Array.prototype.push);
var arraySlice = unapply(Array.prototype.slice);
var arraySplice = unapply(Array.prototype.splice);
var arrayIsArray = Array.isArray;
var setCreate = unconstruct(Set);
var setAdd = unapply(Set.prototype.add);
var setHas = unapply(Set.prototype.has);
var setDelete = unapply(Set.prototype.delete);
var mapCreate = unconstruct(Map);
var mapGet = unapply(Map.prototype.get);
var mapSet = unapply(Map.prototype.set);
var stringToLowerCase = unapply(String.prototype.toLowerCase);
var stringToString = unapply(String.prototype.toString);
var stringMatch = unapply(String.prototype.match);
var stringReplace = unapply(String.prototype.replace);
var stringIndexOf = unapply(String.prototype.indexOf);
var stringTrim = unapply(String.prototype.trim);
var numberToString = unapply(Number.prototype.toString);
var booleanToString = unapply(Boolean.prototype.toString);
var bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
var symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
var objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
var objectToString = unapply(Object.prototype.toString);
var regExpTestRaw = RegExp.prototype.test;
var regExpTest = function regExpTest2(regExp, value) {
  if (regExp instanceof RegExp) regExp.lastIndex = 0;
  return apply(regExpTestRaw, regExp, [value]);
};
var typeErrorCreate = unconstruct(TypeError);
function unapply(func) {
  return function(thisArg) {
    for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) args[_key3 - 1] = arguments[_key3];
    return apply(func, thisArg, args);
  };
}
function unconstruct(Func) {
  return function() {
    for (var _len4 = arguments.length, args = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) args[_key4] = arguments[_key4];
    return construct(Func, args);
  };
}
function addToSet(set, array) {
  let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
  if (setPrototypeOf) setPrototypeOf(set, null);
  if (!arrayIsArray(array)) return set;
  let l3 = array.length;
  while (l3--) {
    let element = array[l3];
    if (typeof element === "string") {
      const lcElement = transformCaseFunc(element);
      if (lcElement !== element) {
        if (!isFrozen(array)) array[l3] = lcElement;
        element = lcElement;
      }
    }
    set[element] = true;
  }
  return set;
}
function cleanArray(array) {
  for (let index = 0; index < array.length; index++) if (!objectHasOwnProperty(array, index)) array[index] = null;
  return array;
}
function clone(object) {
  const newObject = create(null);
  for (const _ref2 of entries(object)) {
    var _ref3 = _slicedToArray(_ref2, 2);
    const property = _ref3[0];
    const value = _ref3[1];
    if (objectHasOwnProperty(object, property)) {
      if (arrayIsArray(value)) newObject[property] = cleanArray(value);
      else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
      else newObject[property] = value;
    }
  }
  return newObject;
}
function cloneSet(set) {
  const newSet = create(null);
  const keys = objectKeys(set);
  let l3 = keys.length;
  while (l3--) newSet[keys[l3]] = set[keys[l3]];
  return newSet;
}
function stringifyValue(value) {
  switch (typeof value) {
    case "string":
      return value;
    case "number":
      return numberToString(value);
    case "boolean":
      return booleanToString(value);
    case "bigint":
      return bigintToString ? bigintToString(value) : "0";
    case "symbol":
      return symbolToString ? symbolToString(value) : "Symbol()";
    case "undefined":
      return objectToString(value);
    case "function":
    case "object": {
      if (value === null) return objectToString(value);
      const valueAsRecord = value;
      const valueToString = lookupGetter(valueAsRecord, "toString");
      if (typeof valueToString === "function") {
        const stringified = valueToString(valueAsRecord);
        return typeof stringified === "string" ? stringified : objectToString(stringified);
      }
      return objectToString(value);
    }
    default:
      return objectToString(value);
  }
}
function lookupGetter(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) {
      if (desc.get) return unapply(desc.get);
      if (typeof desc.value === "function") return unapply(desc.value);
    }
    object = getPrototypeOf(object);
  }
  function fallbackValue() {
    return null;
  }
  return fallbackValue;
}
function lookupAccessor(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) return desc.get ? unapply(desc.get) : null;
    object = getPrototypeOf(object);
  }
  return null;
}
function isRegex(value) {
  if (!value) return false;
  try {
    regExpTest(value, "");
    return true;
  } catch (_unused) {
    return false;
  }
}
var html$1 = freeze([
  "a",
  "abbr",
  "acronym",
  "address",
  "area",
  "article",
  "aside",
  "audio",
  "b",
  "bdi",
  "bdo",
  "big",
  "blink",
  "blockquote",
  "body",
  "br",
  "button",
  "canvas",
  "caption",
  "center",
  "cite",
  "code",
  "col",
  "colgroup",
  "content",
  "data",
  "datalist",
  "dd",
  "decorator",
  "del",
  "details",
  "dfn",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "element",
  "em",
  "fieldset",
  "figcaption",
  "figure",
  "font",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "hgroup",
  "hr",
  "html",
  "i",
  "img",
  "input",
  "ins",
  "kbd",
  "label",
  "legend",
  "li",
  "main",
  "map",
  "mark",
  "marquee",
  "menu",
  "menuitem",
  "meter",
  "nav",
  "nobr",
  "ol",
  "optgroup",
  "option",
  "output",
  "p",
  "picture",
  "pre",
  "progress",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "search",
  "section",
  "select",
  "shadow",
  "slot",
  "small",
  "source",
  "spacer",
  "span",
  "strike",
  "strong",
  "style",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "template",
  "textarea",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "track",
  "tt",
  "u",
  "ul",
  "var",
  "video",
  "wbr"
]);
var svg$1 = freeze([
  "svg",
  "a",
  "altglyph",
  "altglyphdef",
  "altglyphitem",
  "animatecolor",
  "animatemotion",
  "animatetransform",
  "circle",
  "clippath",
  "defs",
  "desc",
  "ellipse",
  "filter",
  "font",
  "g",
  "glyph",
  "glyphref",
  "hkern",
  "image",
  "line",
  "lineargradient",
  "marker",
  "mask",
  "metadata",
  "mpath",
  "path",
  "pattern",
  "polygon",
  "polyline",
  "radialgradient",
  "rect",
  "stop",
  "style",
  "switch",
  "symbol",
  "text",
  "textpath",
  "title",
  "tref",
  "tspan",
  "view",
  "vkern"
]);
var svgFilters = freeze([
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence"
]);
var svgDisallowed = freeze([
  "animate",
  "color-profile",
  "cursor",
  "discard",
  "font-face",
  "font-face-format",
  "font-face-name",
  "font-face-src",
  "font-face-uri",
  "foreignobject",
  "hatch",
  "hatchpath",
  "mesh",
  "meshgradient",
  "meshpatch",
  "meshrow",
  "missing-glyph",
  "script",
  "set",
  "solidcolor",
  "unknown",
  "use"
]);
var mathMl$1 = freeze([
  "math",
  "menclose",
  "merror",
  "mfenced",
  "mfrac",
  "mglyph",
  "mi",
  "mlabeledtr",
  "mmultiscripts",
  "mn",
  "mo",
  "mover",
  "mpadded",
  "mphantom",
  "mroot",
  "mrow",
  "ms",
  "mspace",
  "msqrt",
  "mstyle",
  "msub",
  "msup",
  "msubsup",
  "mtable",
  "mtd",
  "mtext",
  "mtr",
  "munder",
  "munderover",
  "mprescripts"
]);
var mathMlDisallowed = freeze([
  "maction",
  "maligngroup",
  "malignmark",
  "mlongdiv",
  "mscarries",
  "mscarry",
  "msgroup",
  "mstack",
  "msline",
  "msrow",
  "semantics",
  "annotation",
  "annotation-xml",
  "mprescripts",
  "none"
]);
var text = freeze(["#text"]);
var html = freeze([
  "accept",
  "action",
  "align",
  "alt",
  "autocapitalize",
  "autocomplete",
  "autopictureinpicture",
  "autoplay",
  "background",
  "bgcolor",
  "border",
  "capture",
  "cellpadding",
  "cellspacing",
  "checked",
  "cite",
  "class",
  "clear",
  "color",
  "cols",
  "colspan",
  "command",
  "commandfor",
  "controls",
  "controlslist",
  "coords",
  "crossorigin",
  "datetime",
  "decoding",
  "default",
  "dir",
  "disabled",
  "disablepictureinpicture",
  "disableremoteplayback",
  "download",
  "draggable",
  "enctype",
  "enterkeyhint",
  "exportparts",
  "face",
  "for",
  "headers",
  "height",
  "hidden",
  "high",
  "href",
  "hreflang",
  "id",
  "inert",
  "inputmode",
  "integrity",
  "ismap",
  "kind",
  "label",
  "lang",
  "list",
  "loading",
  "loop",
  "low",
  "max",
  "maxlength",
  "media",
  "method",
  "min",
  "minlength",
  "multiple",
  "muted",
  "name",
  "nonce",
  "noshade",
  "novalidate",
  "nowrap",
  "open",
  "optimum",
  "part",
  "pattern",
  "placeholder",
  "playsinline",
  "popover",
  "popovertarget",
  "popovertargetaction",
  "poster",
  "preload",
  "pubdate",
  "radiogroup",
  "readonly",
  "rel",
  "required",
  "rev",
  "reversed",
  "role",
  "rows",
  "rowspan",
  "spellcheck",
  "scope",
  "selected",
  "shape",
  "size",
  "sizes",
  "slot",
  "span",
  "srclang",
  "start",
  "src",
  "srcset",
  "step",
  "style",
  "summary",
  "tabindex",
  "title",
  "translate",
  "type",
  "usemap",
  "valign",
  "value",
  "width",
  "wrap",
  "xmlns"
]);
var svg = freeze([
  "accent-height",
  "accumulate",
  "additive",
  "alignment-baseline",
  "amplitude",
  "ascent",
  "attributename",
  "attributetype",
  "azimuth",
  "basefrequency",
  "baseline-shift",
  "begin",
  "bias",
  "by",
  "class",
  "clip",
  "clippathunits",
  "clip-path",
  "clip-rule",
  "color",
  "color-interpolation",
  "color-interpolation-filters",
  "color-profile",
  "color-rendering",
  "cx",
  "cy",
  "d",
  "dx",
  "dy",
  "diffuseconstant",
  "direction",
  "display",
  "divisor",
  "dominant-baseline",
  "dur",
  "edgemode",
  "elevation",
  "end",
  "exponent",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "filterunits",
  "flood-color",
  "flood-opacity",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  "fx",
  "fy",
  "g1",
  "g2",
  "glyph-name",
  "glyphref",
  "gradientunits",
  "gradienttransform",
  "height",
  "href",
  "id",
  "image-rendering",
  "in",
  "in2",
  "intercept",
  "k",
  "k1",
  "k2",
  "k3",
  "k4",
  "kerning",
  "keypoints",
  "keysplines",
  "keytimes",
  "lang",
  "lengthadjust",
  "letter-spacing",
  "kernelmatrix",
  "kernelunitlength",
  "lighting-color",
  "local",
  "marker-end",
  "marker-mid",
  "marker-start",
  "markerheight",
  "markerunits",
  "markerwidth",
  "maskcontentunits",
  "maskunits",
  "max",
  "mask",
  "mask-type",
  "media",
  "method",
  "mode",
  "min",
  "name",
  "numoctaves",
  "offset",
  "operator",
  "opacity",
  "order",
  "orient",
  "orientation",
  "origin",
  "overflow",
  "paint-order",
  "path",
  "pathlength",
  "patterncontentunits",
  "patterntransform",
  "patternunits",
  "pointer-events",
  "points",
  "preservealpha",
  "preserveaspectratio",
  "primitiveunits",
  "r",
  "rx",
  "ry",
  "radius",
  "refx",
  "refy",
  "repeatcount",
  "repeatdur",
  "restart",
  "result",
  "rotate",
  "scale",
  "seed",
  "shape-rendering",
  "slope",
  "specularconstant",
  "specularexponent",
  "spreadmethod",
  "startoffset",
  "stddeviation",
  "stitchtiles",
  "stop-color",
  "stop-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke",
  "stroke-width",
  "style",
  "surfacescale",
  "systemlanguage",
  "tabindex",
  "tablevalues",
  "targetx",
  "targety",
  "transform",
  "transform-origin",
  "text-anchor",
  "text-decoration",
  "text-orientation",
  "text-rendering",
  "textlength",
  "type",
  "u1",
  "u2",
  "unicode",
  "values",
  "vector-effect",
  "viewbox",
  "visibility",
  "version",
  "vert-adv-y",
  "vert-origin-x",
  "vert-origin-y",
  "width",
  "word-spacing",
  "wrap",
  "writing-mode",
  "xchannelselector",
  "ychannelselector",
  "x",
  "x1",
  "x2",
  "xmlns",
  "y",
  "y1",
  "y2",
  "z",
  "zoomandpan"
]);
var mathMl = freeze([
  "accent",
  "accentunder",
  "align",
  "bevelled",
  "close",
  "columnalign",
  "columnlines",
  "columnspacing",
  "columnspan",
  "denomalign",
  "depth",
  "dir",
  "display",
  "displaystyle",
  "encoding",
  "fence",
  "frame",
  "height",
  "href",
  "id",
  "largeop",
  "length",
  "linethickness",
  "lquote",
  "lspace",
  "mathbackground",
  "mathcolor",
  "mathsize",
  "mathvariant",
  "maxsize",
  "minsize",
  "movablelimits",
  "notation",
  "numalign",
  "open",
  "rowalign",
  "rowlines",
  "rowspacing",
  "rowspan",
  "rspace",
  "rquote",
  "scriptlevel",
  "scriptminsize",
  "scriptsizemultiplier",
  "selection",
  "separator",
  "separators",
  "stretchy",
  "subscriptshift",
  "supscriptshift",
  "symmetric",
  "voffset",
  "width",
  "xmlns"
]);
var xml = freeze([
  "xlink:href",
  "xml:id",
  "xlink:title",
  "xml:space",
  "xmlns:xlink"
]);
var MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
var ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
var TMPLIT_EXPR = seal(/\${[\w\W]*/g);
var TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
var NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
var NUL = seal(/\u0000/g);
var DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
var ARIA_ATTR = seal(/^aria-[\-\w]+$/);
var IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
var IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
var ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
var DOCTYPE_NAME = seal(/^html$/i);
var CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
var ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
var COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
var COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
var FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
var SELF_CLOSING_TAG = seal(/\/>/i);
var ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
var LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
var NODE_TYPE = {
  element: 1,
  text: 3,
  processingInstruction: 7,
  comment: 8,
  document: 9,
  documentFragment: 11
};
var LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
  "style",
  "script",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
  "noscript"
]));
var ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
var VOID_ELEMENTS = freeze(addToSet({}, [
  "area",
  "base",
  "basefont",
  "bgsound",
  "br",
  "col",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
]));
var getGlobal = function getGlobal2() {
  return typeof window === "undefined" ? null : window;
};
var _createTrustedTypesPolicy = function _createTrustedTypesPolicy2(trustedTypes, purifyHostElement) {
  if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
  let suffix = null;
  const ATTR_NAME = "data-tt-policy-suffix";
  if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
  const policyName = "dompurify" + (suffix ? "#" + suffix : "");
  try {
    return trustedTypes.createPolicy(policyName, {
      createHTML(html2) {
        return html2;
      },
      createScriptURL(scriptUrl) {
        return scriptUrl;
      }
    });
  } catch (_) {
    console.warn("TrustedTypes policy " + policyName + " could not be created.");
    return null;
  }
};
var _createHooksMap = function _createHooksMap2() {
  return {
    afterSanitizeAttributes: [],
    afterSanitizeElements: [],
    afterSanitizeShadowDOM: [],
    beforeSanitizeAttributes: [],
    beforeSanitizeElements: [],
    beforeSanitizeShadowDOM: [],
    uponSanitizeAttribute: [],
    uponSanitizeElement: [],
    uponSanitizeShadowNode: []
  };
};
var _resolveSetOption = function _resolveSetOption2(cfg, key, fallback, options) {
  return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options.base ? cloneSet(options.base) : {}, cfg[key], options.transform) : fallback;
};
var _resolveObjectOption = function _resolveObjectOption2(cfg, key, fallback) {
  const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
  return value && typeof value === "object" ? clone(value) : fallback;
};
function createDOMPurify() {
  let window2 = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
  const DOMPurify = (root) => createDOMPurify(root);
  DOMPurify.version = "3.5.1";
  DOMPurify.removed = [];
  if (!window2 || !window2.document || window2.document.nodeType !== NODE_TYPE.document || !window2.Element) {
    DOMPurify.isSupported = false;
    return DOMPurify;
  }
  let document2 = window2.document;
  const originalDocument = document2;
  const currentScript = originalDocument.currentScript;
  const HTMLTemplateElement = window2.HTMLTemplateElement, Node2 = window2.Node, Element = window2.Element, NodeFilter = window2.NodeFilter, DOMParser = window2.DOMParser, MutationObserver = window2.MutationObserver, trustedTypes = window2.trustedTypes;
  const ElementPrototype = Element.prototype;
  const remove = lookupGetter(ElementPrototype, "remove");
  const removeChild = lookupGetter(ElementPrototype, "removeChild");
  const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
  const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
  const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
  const getParentNode = lookupGetter(ElementPrototype, "parentNode");
  const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
  const getAttributes = lookupGetter(ElementPrototype, "attributes");
  const getNodeType = Node2 && Node2.prototype ? lookupGetter(Node2.prototype, "nodeType") : null;
  const getNodeName = Node2 && Node2.prototype ? lookupGetter(Node2.prototype, "nodeName") : null;
  const getOwnerDocument = Node2 && Node2.prototype ? lookupGetter(Node2.prototype, "ownerDocument") : null;
  const _readNodeType = function _readNodeType2(node) {
    return getNodeType ? getNodeType(node) : node.nodeType;
  };
  const _readNodeName = function _readNodeName2(node) {
    return getNodeName ? getNodeName(node) : node.nodeName;
  };
  const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
  const _readNamespaceURI = function _readNamespaceURI2(element) {
    return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
  };
  const _readAttributes = function _readAttributes2(node) {
    return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
  };
  if (typeof HTMLTemplateElement === "function") {
    const template = document2.createElement("template");
    if (template.content && template.content.ownerDocument) document2 = template.content.ownerDocument;
  }
  let trustedTypesPolicy;
  let emptyHTML = "";
  let defaultTrustedTypesPolicy;
  let defaultTrustedTypesPolicyResolved = false;
  let IN_TRUSTED_TYPES_POLICY = 0;
  const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy2() {
    if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate('A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.');
  };
  const _createTrustedHTML = function _createTrustedHTML2(html2) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createHTML(html2);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _signOutput = function _signOutput2(html2) {
    return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html2) : html2;
  };
  const _createTrustedScriptURL = function _createTrustedScriptURL2(scriptUrl) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createScriptURL(scriptUrl);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy2() {
    if (!defaultTrustedTypesPolicyResolved) {
      defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
      defaultTrustedTypesPolicyResolved = true;
    }
    return defaultTrustedTypesPolicy;
  };
  const _document = document2, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
  const importNode = originalDocument.importNode;
  let hooks = _createHooksMap();
  DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
  const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
  let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
  let ALLOWED_TAGS = null;
  const DEFAULT_ALLOWED_TAGS = addToSet({}, [
    ...html$1,
    ...svg$1,
    ...svgFilters,
    ...mathMl$1,
    ...text
  ]);
  let ALLOWED_ATTR = null;
  const DEFAULT_ALLOWED_ATTR = addToSet({}, [
    ...html,
    ...svg,
    ...mathMl,
    ...xml
  ]);
  let CUSTOM_ELEMENT_HANDLING = null;
  let FORBID_TAGS = null;
  let FORBID_ATTR = null;
  const EXTRA_ELEMENT_HANDLING = Object.seal(create(null, {
    tagCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    },
    attributeCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    }
  }));
  let ALLOW_ARIA_ATTR = true;
  let ALLOW_DATA_ATTR = true;
  let ALLOW_UNKNOWN_PROTOCOLS = false;
  let ALLOW_SELF_CLOSE_IN_ATTR = true;
  let SAFE_FOR_TEMPLATES = false;
  let SAFE_FOR_XML = true;
  let WHOLE_DOCUMENT = false;
  let SET_CONFIG = false;
  let SET_CONFIG_ALLOWED_TAGS = null;
  let SET_CONFIG_ALLOWED_ATTR = null;
  let FORCE_BODY = false;
  let RETURN_DOM = false;
  let RETURN_DOM_FRAGMENT = false;
  let RETURN_TRUSTED_TYPE = false;
  let SANITIZE_DOM = true;
  let SANITIZE_NAMED_PROPS = false;
  const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
  let KEEP_CONTENT = true;
  let IN_PLACE = false;
  let IN_PLACE_VISITED = null;
  let IN_PLACE_RETURNS = null;
  let USE_PROFILES = false;
  let FORBID_CONTENTS = null;
  const DEFAULT_FORBID_CONTENTS = addToSet({}, [
    "annotation-xml",
    "audio",
    "colgroup",
    "desc",
    "foreignobject",
    "head",
    "iframe",
    "math",
    "mi",
    "mn",
    "mo",
    "ms",
    "mtext",
    "noembed",
    "noframes",
    "noscript",
    "plaintext",
    "script",
    "selectedcontent",
    "style",
    "svg",
    "template",
    "thead",
    "title",
    "video",
    "xmp"
  ]);
  let DATA_URI_TAGS = null;
  const DEFAULT_DATA_URI_TAGS = addToSet({}, [
    "audio",
    "video",
    "img",
    "source",
    "image",
    "track"
  ]);
  let URI_SAFE_ATTRIBUTES = null;
  const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
    "alt",
    "class",
    "for",
    "id",
    "label",
    "name",
    "pattern",
    "placeholder",
    "role",
    "summary",
    "title",
    "value",
    "style",
    "xmlns"
  ]);
  const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
  let NAMESPACE = HTML_NAMESPACE;
  let IS_EMPTY_INPUT = false;
  let ALLOWED_NAMESPACES = null;
  const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
    MATHML_NAMESPACE,
    SVG_NAMESPACE,
    HTML_NAMESPACE
  ], stringToString);
  const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
    "mi",
    "mo",
    "mn",
    "ms",
    "mtext"
  ]));
  let MATHML_TEXT_INTEGRATION_POINTS = null;
  const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
  let HTML_INTEGRATION_POINTS = null;
  const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
  const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
    "title",
    "style",
    "font",
    "a",
    "script"
  ]);
  let PARSER_MEDIA_TYPE = null;
  const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
  const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
  let transformCaseFunc = null;
  let CONFIG = null;
  let ACTIVE_CONFIG = null;
  const formElement = document2.createElement("form");
  const isRegexOrFunction = function isRegexOrFunction2(testValue) {
    return testValue instanceof RegExp || testValue instanceof Function;
  };
  const _parseConfig = function _parseConfig2() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    if (!cfg || typeof cfg !== "object") cfg = {};
    cfg = clone(cfg);
    PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
    transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
    ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
    ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
    ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
    URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
      transform: transformCaseFunc,
      base: DEFAULT_URI_SAFE_ATTRIBUTES
    });
    DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
      transform: transformCaseFunc,
      base: DEFAULT_DATA_URI_TAGS
    });
    FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
    FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
    FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
    USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
    ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
    ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
    ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
    ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
    SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
    SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
    WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
    RETURN_DOM = cfg.RETURN_DOM || false;
    RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
    RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
    FORCE_BODY = cfg.FORCE_BODY || false;
    SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
    SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
    KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
    IN_PLACE = cfg.IN_PLACE || false;
    IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
    NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
    MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
    HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
    const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
    CUSTOM_ELEMENT_HANDLING = create(null);
    if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
    if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
    if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
    seal(CUSTOM_ELEMENT_HANDLING);
    if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
    if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
    if (USE_PROFILES) {
      if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
      ALLOWED_TAGS = addToSet({}, text);
      ALLOWED_ATTR = create(null);
      if (USE_PROFILES.html === true) {
        addToSet(ALLOWED_TAGS, html$1);
        addToSet(ALLOWED_ATTR, html);
      }
      if (USE_PROFILES.svg === true) {
        addToSet(ALLOWED_TAGS, svg$1);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.svgFilters === true) {
        addToSet(ALLOWED_TAGS, svgFilters);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.mathMl === true) {
        addToSet(ALLOWED_TAGS, mathMl$1);
        addToSet(ALLOWED_ATTR, mathMl);
        addToSet(ALLOWED_ATTR, xml);
      }
    }
    EXTRA_ELEMENT_HANDLING.tagCheck = null;
    EXTRA_ELEMENT_HANDLING.attributeCheck = null;
    if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
      if (typeof cfg.ADD_TAGS === "function") EXTRA_ELEMENT_HANDLING.tagCheck = cfg.ADD_TAGS;
      else if (arrayIsArray(cfg.ADD_TAGS)) {
        if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
        addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
      if (typeof cfg.ADD_ATTR === "function") EXTRA_ELEMENT_HANDLING.attributeCheck = cfg.ADD_ATTR;
      else if (arrayIsArray(cfg.ADD_ATTR)) {
        if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
        addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
      if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
      addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
    }
    if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
    if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
      "html",
      "head",
      "body"
    ]);
    if (ALLOWED_TAGS.table) {
      ALLOWED_TAGS.tbody = true;
      delete FORBID_TAGS.tbody;
    }
    if (cfg.TRUSTED_TYPES_POLICY) {
      if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
      if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
      const previousTrustedTypesPolicy = trustedTypesPolicy;
      trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
      try {
        emptyHTML = _createTrustedHTML("");
      } catch (error) {
        trustedTypesPolicy = previousTrustedTypesPolicy;
        throw error;
      }
    } else if (cfg.TRUSTED_TYPES_POLICY === null) {
      trustedTypesPolicy = void 0;
      emptyHTML = "";
    } else {
      if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
      if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
    }
    CONFIG = freeze(cfg);
  };
  const ALL_SVG_TAGS = addToSet({}, [
    ...svg$1,
    ...svgFilters,
    ...svgDisallowed
  ]);
  const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
  const _checkSvgNamespace = function _checkSvgNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
    if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
    return Boolean(ALL_SVG_TAGS[tagName]);
  };
  const _checkMathMlNamespace = function _checkMathMlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
    if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
    return Boolean(ALL_MATHML_TAGS[tagName]);
  };
  const _checkHtmlNamespace = function _checkHtmlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
    if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
    return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
  };
  const _checkValidNamespace = function _checkValidNamespace2(element) {
    const elementNamespace = _readNamespaceURI(element);
    const tagName = stringToLowerCase(_readNodeName(element));
    const parentNode = getParentNode(element);
    let parentNamespace = NAMESPACE;
    let parentTagName = "template";
    if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
      parentNamespace = _readNamespaceURI(parentNode);
      parentTagName = stringToLowerCase(_readNodeName(parentNode));
    }
    if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
    if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
    return PARSER_MEDIA_TYPE === "application/xhtml+xml";
  };
  const _forceRemove = function _forceRemove2(node) {
    arrayPush(DOMPurify.removed, { element: node });
    _unmarkVisited(node);
    try {
      getParentNode(node).removeChild(node);
    } catch (_) {
      remove(node);
      if (!getParentNode(node)) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
    }
  };
  const _stripAttributeNode = function _stripAttributeNode2(element, attribute, name) {
    try {
      removeAttributeNode(element, attribute);
    } catch (_) {
      try {
        element.removeAttribute(name);
      } catch (_2) {
      }
    }
  };
  const _neutralizeRoot = function _neutralizeRoot2(root) {
    _neutralizeSubtree(root);
    const childNodes = getChildNodes(root);
    if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
      try {
        removeChild(root, child);
      } catch (_) {
      }
    });
    if (_readNodeType(root) === NODE_TYPE.element) _stripAttributes(root, false);
  };
  const _removeAttribute = function _removeAttribute2(name, element, attr) {
    if (!attr) try {
      attr = element.getAttributeNode(name);
    } catch (_) {
      attr = null;
    }
    arrayPush(DOMPurify.removed, {
      attribute: attr || null,
      from: element
    });
    if (attr) _stripAttributeNode(element, attr, name);
    else try {
      element.removeAttribute(name);
    } catch (_) {
    }
    if (name === "is") {
      if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
        _forceRemove(element);
      } catch (_) {
      }
      else try {
        element.setAttribute(name, "");
      } catch (_) {
      }
    }
  };
  const _stripAttributes = function _stripAttributes2(element, keepAllowed) {
    const attributes = getAttributes(element);
    if (!attributes) return;
    for (let i = attributes.length - 1; i >= 0; --i) {
      const attribute = attributes[i];
      const name = attribute && attribute.name;
      if (typeof name === "string" && !(keepAllowed && ALLOWED_ATTR[transformCaseFunc(name)])) _stripAttributeNode(element, attribute, name);
    }
  };
  const _walkTree = function _walkTree2(root, visit) {
    let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
    const stack = [root];
    while (stack.length > 0) {
      const node = stack.pop();
      if (visit(node) === false) continue;
      if (intoShadow && _readNodeType(node) === NODE_TYPE.element) {
        const shadowRoot = getShadowRoot(node);
        if (_isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
      }
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
    }
  };
  const _neutralizeSubtree = function _neutralizeSubtree2(root) {
    _walkTree(root, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) _stripAttributes(node, true);
    });
  };
  const _collectLiveNodes = function _collectLiveNodes2(root) {
    const nodes = [];
    _walkTree(root, (node) => {
      nodes.push(node);
    }, true);
    return nodes;
  };
  const _observeMirrorTargets = function _observeMirrorTargets2(before) {
    let observer = null;
    if (!MutationObserver) return observer;
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && transformCaseFunc(_readNodeName(node)) === "selectedcontent") {
        observer = observer || new MutationObserver(() => void 0);
        observer.observe(node, { childList: true });
      }
    });
    return observer;
  };
  const _neutralizeMirrorCopies = function _neutralizeMirrorCopies2(observer) {
    arrayForEach(observer.takeRecords(), (record) => {
      arrayForEach(record.addedNodes, _neutralizeSubtree);
      arrayForEach(record.removedNodes, _neutralizeSubtree);
    });
    observer.disconnect();
  };
  const _neutralizeEscapedElements = function _neutralizeEscapedElements2(root, before) {
    const reachable = setCreate();
    arrayForEach(_collectLiveNodes(root), (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
    });
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) _stripAttributes(node, true);
    });
  };
  const _neutralizeDiscarded = function _neutralizeDiscarded2(root, before) {
    let rootRemoved = false;
    arrayForEach(DOMPurify.removed, (entry) => {
      if (entry.element) {
        rootRemoved = rootRemoved || entry.element === root;
        _neutralizeSubtree(entry.element);
      }
    });
    _neutralizeEscapedElements(root, before);
    return rootRemoved;
  };
  const _failClosed = function _failClosed2(root, before) {
    _neutralizeRoot(root);
    _neutralizeDiscarded(root, before);
  };
  const MAX_UNVISITED_ROUNDS = 8;
  const _sanitizeUnvisitedNodes = function _sanitizeUnvisitedNodes2(root, before) {
    const visited = IN_PLACE_VISITED;
    let original = null;
    const getOriginal = () => {
      if (!original) {
        original = setCreate();
        arrayForEach(before, (beforeNode) => {
          setAdd(original, beforeNode);
        });
      }
      return original;
    };
    for (let round = 0; ; round++) {
      const live = _collectLiveNodes(root);
      const containers = [root];
      let pending = false;
      arrayForEach(live, (node) => {
        if (_readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
        else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
      });
      if (!pending) return;
      if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
      arrayForEach(containers, (container, index) => {
        _sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
      });
    }
  };
  const _sanitizeUnvisitedIn = function _sanitizeUnvisitedIn2(container, inShadow, root, original) {
    const iterator = _createNodeIterator(container);
    let node;
    while (node = iterator.nextNode()) {
      if (!setHas(original, node) || setHas(IN_PLACE_VISITED, node)) continue;
      if (inShadow) _executeHooks(hooks.uponSanitizeShadowNode, node, null);
      _sanitizeNode(node, root);
    }
  };
  const _markVisited = function _markVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setAdd(IN_PLACE_VISITED, node);
    const returns = mapGet(IN_PLACE_RETURNS, node);
    if (returns === void 0) return;
    if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
    mapSet(IN_PLACE_RETURNS, node, returns + 1);
  };
  const _unmarkVisited = function _unmarkVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setDelete(IN_PLACE_VISITED, node);
    if (mapGet(IN_PLACE_RETURNS, node) === void 0) mapSet(IN_PLACE_RETURNS, node, 0);
  };
  const _isPatchLinkageAttribute = function _isPatchLinkageAttribute2(lcName, lcTag) {
    if (!SAFE_FOR_XML) return false;
    if (lcName === "patchsrc") return true;
    return lcName === "for" && lcTag !== "label" && lcTag !== "output";
  };
  const _neutralizePatchLinkage = function _neutralizePatchLinkage2(root) {
    if (!SAFE_FOR_XML) return;
    _walkTree(root, (node) => {
      const nodeType = _readNodeType(node);
      if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
        try {
          remove(node);
        } catch (_) {
        }
        return false;
      }
      if (nodeType === NODE_TYPE.element) {
        const element = node;
        const lcTag = transformCaseFunc(_readNodeName(node));
        try {
          if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
          if (element.hasAttribute && element.hasAttribute("for") && _isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
        } catch (_) {
        }
      }
      return true;
    });
  };
  const _initDocument = function _initDocument2(dirty) {
    let doc = null;
    let leadingWhitespace = null;
    if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
    else {
      const matches = stringMatch(dirty, LEADING_WHITESPACE);
      leadingWhitespace = matches && matches[0];
    }
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + dirty + "</body></html>";
    const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
    if (NAMESPACE === HTML_NAMESPACE) try {
      doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
    } catch (_) {
    }
    if (!doc || !doc.documentElement) {
      doc = implementation.createDocument(NAMESPACE, "template", null);
      try {
        doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
      } catch (_) {
      }
    }
    const body = doc.body || doc.documentElement;
    if (dirty && leadingWhitespace) body.insertBefore(document2.createTextNode(leadingWhitespace), body.childNodes[0] || null);
    if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
    return WHOLE_DOCUMENT ? doc.documentElement : body;
  };
  const _createNodeIterator = function _createNodeIterator2(root) {
    let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
    const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
    return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
  };
  const _stripTemplateExpressions = function _stripTemplateExpressions2(value) {
    value = stringReplace(value, MUSTACHE_EXPR$1, " ");
    value = stringReplace(value, ERB_EXPR$1, " ");
    value = stringReplace(value, TMPLIT_EXPR$1, " ");
    return value;
  };
  const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
    var _node$querySelectorAl;
    _scrubOwnCharacterData(node);
    const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
    if (templates) arrayForEach(templates, (tmpl) => {
      if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
    });
  };
  const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
  const TABLE_CONTENT = addToSet({}, [
    "caption",
    "colgroup",
    "col",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    "style",
    "script",
    "template"
  ]);
  const _fosterTableContent = function _fosterTableContent2(root) {
    var _root$querySelectorAl;
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
    const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
    if (!structures || structures.length === 0) return;
    arrayForEach(structures, (structure) => {
      arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
        const nodeType = _readNodeType(child);
        if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
        let table = structure;
        while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
        const tableParent = table && table !== root ? getParentNode(table) : null;
        if (tableParent) try {
          tableParent.insertBefore(child, table);
        } catch (_) {
        }
      });
    });
  };
  const _scrubOwnCharacterData = function _scrubOwnCharacterData2(node) {
    _fosterTableContent(node);
    node.normalize();
    const walker = _createNodeIterator(node, true);
    let previousText = null;
    let currentNode = walker.nextNode();
    while (currentNode) {
      let data = currentNode.data;
      if (regExpTest(NUL, data)) {
        data = stringReplace(data, NUL, "");
        currentNode.data = data;
      }
      if (regExpTest(TMPL_MARKER, data)) {
        data = _stripTemplateExpressions(data);
        currentNode.data = data;
      }
      if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
        if (previousText) {
          const tail = previousText.data;
          const boundary = tail[tail.length - 1] + data[0];
          if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
        }
        previousText = currentNode;
      }
      currentNode = walker.nextNode();
    }
  };
  const _isClobbered = function _isClobbered2(element) {
    const realTagName = getNodeName ? getNodeName(element) : null;
    if (typeof realTagName !== "string") return false;
    if (transformCaseFunc(realTagName) !== "form") return false;
    return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
  };
  const _nodeTypeOf = function _nodeTypeOf2(value) {
    if (!getNodeType || typeof value !== "object" || value === null) return null;
    try {
      const nodeType = getNodeType(value);
      return typeof nodeType === "number" ? nodeType : null;
    } catch (_) {
      return null;
    }
  };
  const _isDocumentFragment = function _isDocumentFragment2(value) {
    return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
  };
  const _isNode = function _isNode2(value) {
    return _nodeTypeOf(value) !== null;
  };
  function _executeHooks(hooks2, currentNode, data) {
    if (hooks2.length === 0) return;
    arrayForEach(hooks2, (hook) => {
      hook.call(DOMPurify, currentNode, data, CONFIG);
    });
  }
  const _isMalformedElement = function _isMalformedElement2(currentNode, tagName) {
    const isVoid = Boolean(VOID_ELEMENTS[tagName]);
    const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
    if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
    if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
    if (isVoid) return currentNode.hasChildNodes();
    if (_isNode(currentNode.firstElementChild)) return true;
    return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
  };
  const _isUnsafeNode = function _isUnsafeNode2(currentNode, tagName, nodeType, root) {
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
    if (nodeType === NODE_TYPE.processingInstruction) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
    return false;
  };
  const _matchesNameCheck = function _matchesNameCheck2(check, name) {
    if (check instanceof RegExp) return regExpTest(check, name);
    if (check instanceof Function) {
      for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
      return Boolean(check(name, ...args));
    }
    return false;
  };
  const _sanitizeDisallowedNode = function _sanitizeDisallowedNode2(currentNode, tagName, root) {
    if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
    if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
      const parentNode = getParentNode(currentNode);
      const childNodes = getChildNodes(currentNode);
      if (childNodes && parentNode && currentNode !== root) {
        const childCount = childNodes.length;
        for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
      }
    }
    _forceRemove(currentNode);
    return true;
  };
  const _forkSharedAllowlist = function _forkSharedAllowlist2(hookList, set, defaultSet, setConfigSet) {
    if (hookList.length === 0) return set;
    return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
  };
  const _handleHookDetachedNode = function _handleHookDetachedNode2(currentNode, root) {
    if (currentNode === root || getParentNode(currentNode) !== null) return false;
    if (IN_PLACE) _neutralizeSubtree(currentNode);
    _unmarkVisited(currentNode);
    return true;
  };
  const _sanitizeElements = function _sanitizeElements2(currentNode, root) {
    _markVisited(currentNode);
    _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isClobbered(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    const tagName = transformCaseFunc(_readNodeName(currentNode));
    const nodeType = _readNodeType(currentNode);
    ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
    _executeHooks(hooks.uponSanitizeElement, currentNode, {
      tagName,
      allowedTags: ALLOWED_TAGS
    });
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((FORBID_TAGS[tagName] || !(EXTRA_ELEMENT_HANDLING.tagCheck instanceof Function && EXTRA_ELEMENT_HANDLING.tagCheck(tagName)) && !ALLOWED_TAGS[tagName]) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
    if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
      _forceRemove(currentNode);
      return true;
    }
    if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
      const text2 = currentNode.textContent;
      const content = _stripTemplateExpressions(text2);
      if (text2 !== content) {
        arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
        currentNode.textContent = content;
      }
    }
    _executeHooks(hooks.afterSanitizeElements, currentNode, null);
    return _handleHookDetachedNode(currentNode, root);
  };
  const _isValidAttribute = function _isValidAttribute2(lcTag, lcName, value) {
    if (FORBID_ATTR[lcName]) return false;
    if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
    if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document2 || value in formElement)) return false;
    const nameIsPermitted = ALLOWED_ATTR[lcName] || EXTRA_ELEMENT_HANDLING.attributeCheck instanceof Function && EXTRA_ELEMENT_HANDLING.attributeCheck(lcName, lcTag);
    if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
    if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
    if (!nameIsPermitted) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
    if (URI_SAFE_ATTRIBUTES[lcName]) return true;
    const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
    if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
    if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
    if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
    return !value;
  };
  const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
    "annotation-xml",
    "color-profile",
    "font-face",
    "font-face-format",
    "font-face-name",
    "font-face-src",
    "font-face-uri",
    "missing-glyph"
  ]);
  const _isBasicCustomElement = function _isBasicCustomElement2(tagName) {
    return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
  };
  const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute2(lcTag, lcName, namespaceURI, value) {
    if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
      case "TrustedHTML":
        return _createTrustedHTML(value);
      case "TrustedScriptURL":
        return _createTrustedScriptURL(value);
    }
    return value;
  };
  const _setAttributeValue = function _setAttributeValue2(currentNode, name, namespaceURI, value) {
    try {
      if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
      else currentNode.setAttribute(name, value);
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return false;
      }
      return true;
    } catch (_) {
      _removeAttribute(name, currentNode);
      return false;
    }
  };
  const _isUnsafeAttributeValue = function _isUnsafeAttributeValue2(name, value) {
    if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
    return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
  };
  const _sanitizeAttributes = function _sanitizeAttributes2(currentNode, root) {
    _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return;
    const attributes = _readAttributes(currentNode);
    if (!attributes || _isClobbered(currentNode)) return;
    ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
    const hookEvent = {
      attrName: "",
      attrValue: "",
      keepAttr: true,
      allowedAttributes: ALLOWED_ATTR,
      forceKeepAttr: void 0
    };
    let l3 = attributes.length;
    const lcTag = transformCaseFunc(_readNodeName(currentNode));
    while (l3--) {
      const attr = attributes[l3];
      if (!attr) continue;
      const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
      const lcName = transformCaseFunc(name);
      const initValue = attrValue;
      let value = name === "value" ? initValue : stringTrim(initValue);
      let recreatedNamedProp = false;
      hookEvent.attrName = lcName;
      hookEvent.attrValue = value;
      hookEvent.keepAttr = true;
      hookEvent.forceKeepAttr = void 0;
      _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
      value = hookEvent.attrValue;
      if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
        _removeAttribute(name, currentNode, attr);
        value = SANITIZE_NAMED_PROPS_PREFIX + value;
        recreatedNamedProp = true;
      }
      if (_isUnsafeAttributeValue(name, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (hookEvent.forceKeepAttr) continue;
      if (!hookEvent.keepAttr) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
      if (!_isValidAttribute(lcTag, lcName, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
      if (value !== initValue) {
        if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
      }
    }
    _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
    _handleHookDetachedNode(currentNode, root);
  };
  const _sanitizeNode = function _sanitizeNode2(node, root) {
    _sanitizeElements(node, root);
    _sanitizeAttributes(node, root);
    if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
  };
  const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
    let shadowNode = null;
    const shadowIterator = _createNodeIterator(fragment);
    _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
    while (shadowNode = shadowIterator.nextNode()) {
      _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
      _sanitizeNode(shadowNode, fragment);
      if (_readNodeType(shadowNode) === NODE_TYPE.element) {
        const innerSr = getShadowRoot(shadowNode);
        if (_isDocumentFragment(innerSr)) {
          _sanitizeAttachedShadowRoots(innerSr);
          _sanitizeShadowDOM2(innerSr);
        }
      }
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
    _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
  };
  const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots2(root) {
    const stack = [{
      node: root,
      shadow: null
    }];
    while (stack.length > 0) {
      const item = stack.pop();
      if (item.shadow) {
        _sanitizeShadowDOM2(item.shadow);
        continue;
      }
      const node = item.node;
      const isElement = _readNodeType(node) === NODE_TYPE.element;
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
        node: childNodes[i],
        shadow: null
      });
      if (isElement) {
        const rootName = getNodeName ? getNodeName(node) : null;
        if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
          const content = node.content;
          if (_isDocumentFragment(content)) stack.push({
            node: content,
            shadow: null
          });
        }
      }
      if (isElement) {
        const sr = getShadowRoot(node);
        if (_isDocumentFragment(sr)) stack.push({
          node: null,
          shadow: sr
        }, {
          node: sr,
          shadow: null
        });
      }
    }
  };
  const _sanitize = function _sanitize2(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    let body = null;
    let importedNode = null;
    let currentNode = null;
    let returnNode = null;
    IS_EMPTY_INPUT = !dirty;
    if (IS_EMPTY_INPUT) dirty = "<!-->";
    if (typeof dirty !== "string" && !_isNode(dirty)) {
      dirty = stringifyValue(dirty);
      if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
    }
    if (!DOMPurify.isSupported) return dirty;
    if (SET_CONFIG) {
      ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
      ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
    } else _parseConfig(cfg);
    ACTIVE_CONFIG = CONFIG;
    DOMPurify.removed = [];
    const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
    let inPlaceNodes = [];
    const outerVisited = IN_PLACE_VISITED;
    const outerReturns = IN_PLACE_RETURNS;
    if (inPlace) {
      _neutralizePatchLinkage(dirty);
      inPlaceNodes = _collectLiveNodes(dirty);
      const nn2 = _readNodeName(dirty);
      if (typeof nn2 === "string") {
        const tagName = transformCaseFunc(nn2);
        if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
          _failClosed(dirty, inPlaceNodes);
          throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
        }
      }
      if (_isClobbered(dirty)) {
        _failClosed(dirty, inPlaceNodes);
        throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
      }
      IN_PLACE_VISITED = setCreate();
      IN_PLACE_RETURNS = mapCreate();
    } else if (_isNode(dirty)) {
      body = _initDocument("<!---->");
      const scratchDocument = body.ownerDocument;
      importedNode = scratchDocument.importNode(dirty, true);
      const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
      if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
        scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
        body = importedNode;
      } else if (isHtmlElement && importedNode.nodeName === "HTML") {
        scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
        body = importedNode;
      } else body.appendChild(importedNode);
      _sanitizeAttachedShadowRoots(body);
    } else {
      if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
      body = _initDocument(dirty);
      if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
    }
    if (body && FORCE_BODY) _forceRemove(body.firstChild);
    const walkRoot = inPlace ? dirty : body;
    let mirrorObserver = null;
    try {
      if (inPlace) {
        mirrorObserver = _observeMirrorTargets(inPlaceNodes);
        _sanitizeAttachedShadowRoots(dirty);
      }
      const nodeIterator = _createNodeIterator(walkRoot);
      while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
      if (inPlace) _sanitizeUnvisitedNodes(dirty, inPlaceNodes);
    } catch (error) {
      if (inPlace) _failClosed(dirty, inPlaceNodes);
      throw error;
    } finally {
      if (mirrorObserver) _neutralizeMirrorCopies(mirrorObserver);
      IN_PLACE_VISITED = outerVisited;
      IN_PLACE_RETURNS = outerReturns;
    }
    if (inPlace) {
      if (_neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
      return dirty;
    }
    if (RETURN_DOM) {
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
      if (RETURN_DOM_FRAGMENT) {
        returnNode = createDocumentFragment.call(body.ownerDocument);
        while (body.firstChild) returnNode.appendChild(body.firstChild);
      } else returnNode = body;
      if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
      return returnNode;
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
    let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
    if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
    return _signOutput(serializedHTML);
  };
  DOMPurify.sanitize = function(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    const outerConfig = ACTIVE_CONFIG;
    const outerTags = ALLOWED_TAGS;
    const outerAttr = ALLOWED_ATTR;
    const outerRemoved = DOMPurify.removed;
    ACTIVE_CONFIG = null;
    try {
      return _sanitize(dirty, cfg);
    } finally {
      ACTIVE_CONFIG = outerConfig;
      if (outerConfig) {
        if (!SET_CONFIG) _parseConfig(outerConfig);
        ALLOWED_TAGS = outerTags;
        ALLOWED_ATTR = outerAttr;
        DOMPurify.removed = outerRemoved;
      }
    }
  };
  DOMPurify.setConfig = function() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    _parseConfig(cfg);
    SET_CONFIG = true;
    SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
    SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
  };
  DOMPurify.clearConfig = function() {
    CONFIG = null;
    SET_CONFIG = false;
    SET_CONFIG_ALLOWED_TAGS = null;
    SET_CONFIG_ALLOWED_ATTR = null;
    trustedTypesPolicy = defaultTrustedTypesPolicy;
    emptyHTML = "";
  };
  DOMPurify.isValidAttribute = function(tag, attr, value) {
    if (!CONFIG) _parseConfig({});
    const lcTag = transformCaseFunc(tag);
    const lcName = transformCaseFunc(attr);
    if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
    return _isValidAttribute(lcTag, lcName, value);
  };
  DOMPurify.addHook = function(entryPoint, hookFunction) {
    if (typeof hookFunction !== "function") return;
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    arrayPush(hooks[entryPoint], hookFunction);
  };
  DOMPurify.removeHook = function(entryPoint, hookFunction) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    if (hookFunction !== void 0) {
      const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
      return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
    }
    return arrayPop(hooks[entryPoint]);
  };
  DOMPurify.removeHooks = function(entryPoint) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    hooks[entryPoint] = [];
  };
  DOMPurify.removeAllHooks = function() {
    hooks = _createHooksMap();
  };
  return DOMPurify;
}
var purify_default = createDOMPurify();

// src/client/markdown.ts
T.setOptions({ gfm: true, breaks: true });
function renderMarkdown(text2) {
  const src = typeof text2 === "string" ? text2 : String(text2 == null ? "" : text2);
  if (src.trim() === "") return "";
  return purify_default.sanitize(T.parse(src, { async: false }), { USE_PROFILES: { html: true } });
}

// src/client/features/tasks/WorkspaceFiles.tsx
var import_react24 = __toESM(require_react(), 1);

// src/client/file-icons.ts
var FILE_ICON_SVG = {
  css: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#7e57c2" d="M20 18h-2v-2h-2v2c0 .193 0 .703 1.254 1.033A3.345 3.345 0 0 1 20 22h2v2h2v-2c0-.388-.562-.851-1.254-1.034C20.356 20.34 20 18.84 20 18m-3.254 2.966C14.356 20.34 14 18.84 14 18h-2v-2h-2v8h2v-2h4v2h2v-2c0-.388-.562-.851-1.254-1.034"/><path fill="#7e57c2" d="M24 4H4v20a4 4 0 0 0 4 4h16.16A3.84 3.84 0 0 0 28 24.16V8a4 4 0 0 0-4-4m2 14h-2v-2h-2v2c0 .193 0 .703 1.254 1.033A3.345 3.345 0 0 1 26 22v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2 2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2 2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 2 2 0 0 1 2-2h2a2 2 0 0 1 2 2Z"/></svg>',
  database: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#ffca28" d="M16 24c-5.525 0-10-.9-10-2v4c0 1.1 4.475 2 10 2s10-.9 10-2v-4c0 1.1-4.475 2-10 2m0-8c-5.525 0-10-.9-10-2v4c0 1.1 4.475 2 10 2s10-.9 10-2v-4c0 1.1-4.475 2-10 2m0-12C10.477 4 6 4.895 6 6v4c0 1.1 4.475 2 10 2s10-.9 10-2V6c0-1.105-4.477-2-10-2"/></svg>',
  document: '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/><path fill="#42a5f5" d="M8 16h8v2H8zm0-4h8v2H8zm6-10H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8zm4 18H6V4h7v5h5z"/></svg>',
  file: '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path d="m8.668 6h3.6641l-3.6641-3.668v3.668m-4.668-4.668h5.332l4 4v8c0 0.73828-0.59375 1.3359-1.332 1.3359h-8c-0.73828 0-1.332-0.59766-1.332-1.3359v-10.664c0-0.74219 0.59375-1.3359 1.332-1.3359m3.332 1.3359h-3.332v10.664h8v-6h-4.668z" fill="#90a4ae" /></svg>',
  git: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#e64a19" d="M13.172 2.828 11.78 4.22l1.91 1.91 2 2A2.986 2.986 0 0 1 20 10.81a3.25 3.25 0 0 1-.31 1.31l2.06 2a2.68 2.68 0 0 1 3.37.57 2.86 2.86 0 0 1 .88 2.117 3.02 3.02 0 0 1-.856 2.109A2.9 2.9 0 0 1 23 19.81a2.93 2.93 0 0 1-2.13-.87 2.694 2.694 0 0 1-.56-3.38l-2-2.06a3 3 0 0 1-.31.12V20a3 3 0 0 1 1.44 1.09 2.92 2.92 0 0 1 .56 1.72 2.88 2.88 0 0 1-.878 2.128 2.98 2.98 0 0 1-2.048.871 2.981 2.981 0 0 1-2.514-4.719A3 3 0 0 1 16 20v-6.38a2.96 2.96 0 0 1-1.44-1.09 2.9 2.9 0 0 1-.56-1.72 2.9 2.9 0 0 1 .31-1.31l-3.9-3.9-7.579 7.572a4 4 0 0 0-.001 5.658l10.342 10.342a4 4 0 0 0 5.656 0l10.344-10.344a4 4 0 0 0 0-5.656L18.828 2.828a4 4 0 0 0-5.656 0"/></svg>',
  html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#e65100" d="m4 4 2 22 10 2 10-2 2-22Zm19.72 7H11.28l.29 3h11.86l-.802 9.335L15.99 25l-6.635-1.646L8.93 19h3.02l.19 2 3.86.77 3.84-.77.29-4H8.84L8 8h16Z"/></svg>',
  image: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#26a69a" d="M8.5 6h4l-4-4zM3.875 1H9.5l4 4v8.6c0 .773-.616 1.4-1.375 1.4h-8.25c-.76 0-1.375-.627-1.375-1.4V2.4c0-.777.612-1.4 1.375-1.4M4 13.6h8V8l-2.625 2.8L8 9.4zm1.25-7.7c-.76 0-1.375.627-1.375 1.4s.616 1.4 1.375 1.4c.76 0 1.375-.627 1.375-1.4S6.009 5.9 5.25 5.9"/></svg>',
  javascript: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#ffca28" d="M2 2v12h12V2zm6 6h1v4a1.003 1.003 0 0 1-1 1H7a1.003 1.003 0 0 1-1-1v-1h1v1h1zm3 0h2v1h-2v1h1a1.003 1.003 0 0 1 1 1v1a1.003 1.003 0 0 1-1 1h-2v-1h2v-1h-1a1.003 1.003 0 0 1-1-1V9a1.003 1.003 0 0 1 1-1"/></svg>',
  json: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path fill="#f9a825" d="M560-160v-80h120q17 0 28.5-11.5T720-280v-80q0-38 22-69t58-44v-14q-36-13-58-44t-22-69v-80q0-17-11.5-28.5T680-720H560v-80h120q50 0 85 35t35 85v80q0 17 11.5 28.5T840-560h40v160h-40q-17 0-28.5 11.5T800-360v80q0 50-35 85t-85 35zm-280 0q-50 0-85-35t-35-85v-80q0-17-11.5-28.5T120-400H80v-160h40q17 0 28.5-11.5T160-600v-80q0-50 35-85t85-35h120v80H280q-17 0-28.5 11.5T240-680v80q0 38-22 69t-58 44v14q36 13 58 44t22 69v80q0 17 11.5 28.5T280-240h120v80z"/></svg>',
  lock: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#ffd54f" d="M25 12h-3V8a6 6 0 0 0-12 0v4H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V13a1 1 0 0 0-1-1M14 8a2 2 0 0 1 4 0v4h-4Zm2 17a4 4 0 1 1 4-4 4 4 0 0 1-4 4"/></svg>',
  log: '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/><path fill="#afb42b" d="M19 5v9h-5v5H5V5zm0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h10l6-6V5c0-1.1-.9-2-2-2m-7 11H7v-2h5zm5-4H7V8h10z"/></svg>',
  markdown: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#42a5f5" d="m14 10-4 3.5L6 10H4v12h4v-6l2 2 2-2v6h4V10zm12 6v-6h-4v6h-4l6 8 6-8z"/></svg>',
  pdf: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ef5350" d="M13 9h5.5L13 3.5zM6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m4.93 10.44c.41.9.93 1.64 1.53 2.15l.41.32c-.87.16-2.07.44-3.34.93l-.11.04.5-1.04c.45-.87.78-1.66 1.01-2.4m6.48 3.81c.18-.18.27-.41.28-.66.03-.2-.02-.39-.12-.55-.29-.47-1.04-.69-2.28-.69l-1.29.07-.87-.58c-.63-.52-1.2-1.43-1.6-2.56l.04-.14c.33-1.33.64-2.94-.02-3.6a.85.85 0 0 0-.61-.24h-.24c-.37 0-.7.39-.79.77-.37 1.33-.15 2.06.22 3.27v.01c-.25.88-.57 1.9-1.08 2.93l-.96 1.8-.89.49c-1.2.75-1.77 1.59-1.88 2.12-.04.19-.02.36.05.54l.03.05.48.31.44.11c.81 0 1.73-.95 2.97-3.07l.18-.07c1.03-.33 2.31-.56 4.03-.75 1.03.51 2.24.74 3 .74.44 0 .74-.11.91-.3m-.41-.71.09.11c-.01.1-.04.11-.09.13h-.04l-.19.02c-.46 0-1.17-.19-1.9-.51.09-.1.13-.1.23-.1 1.4 0 1.8.25 1.9.35M7.83 17c-.65 1.19-1.24 1.85-1.69 2 .05-.38.5-1.04 1.21-1.69zm3.02-6.91c-.23-.9-.24-1.63-.07-2.05l.07-.12.15.05c.17.24.19.56.09 1.1l-.03.16-.16.82z"/></svg>',
  python: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#0288d1" d="M9.86 2A2.86 2.86 0 0 0 7 4.86v1.68h4.29c.39 0 .71.57.71.96H4.86A2.86 2.86 0 0 0 2 10.36v3.781a2.86 2.86 0 0 0 2.86 2.86h1.18v-2.68a2.85 2.85 0 0 1 2.85-2.86h5.25c1.58 0 2.86-1.271 2.86-2.851V4.86A2.86 2.86 0 0 0 14.14 2zm-.72 1.61c.4 0 .72.12.72.71s-.32.891-.72.891c-.39 0-.71-.3-.71-.89s.32-.711.71-.711"/><path fill="#fdd835" d="M17.959 7v2.68a2.85 2.85 0 0 1-2.85 2.859H9.86A2.85 2.85 0 0 0 7 15.389v3.75a2.86 2.86 0 0 0 2.86 2.86h4.28A2.86 2.86 0 0 0 17 19.14v-1.68h-4.291c-.39 0-.709-.57-.709-.96h7.14A2.86 2.86 0 0 0 22 13.64V9.86A2.86 2.86 0 0 0 19.14 7zM8.32 11.513l-.004.004.038-.004zm6.54 7.276c.39 0 .71.3.71.89a.71.71 0 0 1-.71.71c-.4 0-.72-.12-.72-.71s.32-.89.72-.89"/></svg>',
  svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#ffb300" d="M29.168 14.03a2.7 2.7 0 0 0-1.968-.83 2.51 2.51 0 0 0-1.929.8h-4.443l3.078-3.078a2.835 2.835 0 0 0 2.857-2.842 2.6 2.6 0 0 0-.831-1.969 2.82 2.82 0 0 0-2.014-.788 2.67 2.67 0 0 0-1.968.788 2.36 2.36 0 0 0-.812 1.922L18 11.17V6.726a2.51 2.51 0 0 0 .8-1.929 2.7 2.7 0 0 0-.832-1.968 2.745 2.745 0 0 0-3.936 0 2.7 2.7 0 0 0-.832 1.968 2.51 2.51 0 0 0 .8 1.93v4.443l-3.138-3.138a2.36 2.36 0 0 0-.812-1.922 2.66 2.66 0 0 0-1.968-.788 2.83 2.83 0 0 0-2.014.788 2.6 2.6 0 0 0-.831 1.969 2.74 2.74 0 0 0 .831 2.013 2.8 2.8 0 0 0 2.026.829l3.078 3.078H6.729a2.51 2.51 0 0 0-1.929-.8 2.7 2.7 0 0 0-1.968.831 2.745 2.745 0 0 0 0 3.937 2.7 2.7 0 0 0 1.968.832 2.51 2.51 0 0 0 1.929-.8h4.443l-3.078 3.077a2.835 2.835 0 0 0-2.857 2.842 2.6 2.6 0 0 0 .831 1.969 2.82 2.82 0 0 0 2.014.788 2.67 2.67 0 0 0 1.968-.788 2.36 2.36 0 0 0 .812-1.922L14 20.827v4.444a2.51 2.51 0 0 0-.8 1.929 2.784 2.784 0 0 0 4.768 1.968A2.7 2.7 0 0 0 18.8 27.2a2.51 2.51 0 0 0-.8-1.929v-4.444l3.138 3.138a2.36 2.36 0 0 0 .812 1.922 2.66 2.66 0 0 0 1.968.788 2.83 2.83 0 0 0 2.014-.788 2.6 2.6 0 0 0 .831-1.969 2.74 2.74 0 0 0-.831-2.013 2.8 2.8 0 0 0-2.026-.829L20.828 18h4.443a2.51 2.51 0 0 0 1.93.8 2.784 2.784 0 0 0 1.967-4.769Z"/></svg>',
  table: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#8bc34a" d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m7 1.5V9h5.5zm4 7.5h-4v2h1l-2 1.67L10 13h1v-2H7v2h1l3 2.5L8 18H7v2h4v-2h-1l2-1.67L14 18h-1v2h4v-2h-1l-3-2.5 3-2.5h1z"/></svg>',
  toml: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#cfd8dc" d="M4 6V4h8v2H9v7H7V6z"/><path fill="#ef5350" d="M4 1v1H2v12h2v1H1V1zm8 0v1h2v12h-2v1h3V1z"/></svg>',
  typescript: '<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" viewBox="0 0 16 16"><path fill="#0288d1" d="M2 2v12h12V2zm4 6h3v1H8v4H7V9H6zm5 0h2v1h-2v1h1a1.003 1.003 0 0 1 1 1v1a1.003 1.003 0 0 1-1 1h-2v-1h2v-1h-1a1.003 1.003 0 0 1-1-1V9a1.003 1.003 0 0 1 1-1"/></svg>',
  xml: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#8bc34a" d="M13 9h5.5L13 3.5zM6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4c0-1.11.89-2 2-2m.12 13.5 3.74 3.74 1.42-1.41-2.33-2.33 2.33-2.33-1.42-1.41zm11.16 0-3.74-3.74-1.42 1.41 2.33 2.33-2.33 2.33 1.42 1.41z"/></svg>',
  yaml: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ff5252" d="M13 9h5.5L13 3.5zM6 2h8l6 6v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2m12 16v-2H9v2zm-4-4v-2H6v2z"/></svg>',
  zip: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#afb42b" d="M14 17h-2v-2h-2v-2h2v2h2m0-6h-2v2h2v2h-2v-2h-2V9h2V7h-2V5h2v2h2m5-4H5c-1.11 0-2 .89-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2"/></svg>'
};
var EXT_MAP = {
  md: "markdown",
  markdown: "markdown",
  mdx: "markdown",
  json: "json",
  jsonc: "json",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  mts: "typescript",
  cts: "typescript",
  py: "python",
  pyi: "python",
  yml: "yaml",
  yaml: "yaml",
  html: "html",
  htm: "html",
  css: "css",
  scss: "css",
  less: "css",
  pdf: "pdf",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  bmp: "image",
  ico: "image",
  svg: "svg",
  zip: "zip",
  gz: "zip",
  tar: "zip",
  tgz: "zip",
  "7z": "zip",
  db: "database",
  sqlite: "database",
  sqlite3: "database",
  sql: "database",
  toml: "toml",
  xml: "xml",
  csv: "table",
  tsv: "table",
  log: "log",
  lock: "lock",
  gitignore: "git",
  gitattributes: "git",
  txt: "document",
  text: "document",
  rst: "document",
  doc: "document",
  docx: "document"
};
var DOTFILE_MAP = {
  ".gitignore": "git",
  ".gitattributes": "git",
  ".git": "git",
  license: "document",
  licence: "document",
  readme: "markdown",
  makefile: "document",
  dockerfile: "document"
};
function iconKeyFor(name, kind) {
  if (kind === "dir") return "folder";
  const lower = String(name || "").toLowerCase();
  if (DOTFILE_MAP[lower]) return DOTFILE_MAP[lower];
  const base = DOTFILE_MAP[lower.replace(/^readme(.|$)/, "readme")];
  if (base) return base;
  const dot = lower.lastIndexOf("."), ext = dot >= 0 ? lower.slice(dot + 1) : "";
  return ext && EXT_MAP[ext] || lower.startsWith(".") && EXT_MAP[lower.slice(1)] || "file";
}
var fileIconSvg = (name, kind) => FILE_ICON_SVG[iconKeyFor(name, kind)] || FILE_ICON_SVG.file;

// src/client/features/tasks/WorkspaceFiles.tsx
var HEAD_COLS = [
  ["name", "", "tasks.detail.sortByName", "tasks.detail.sortName"],
  ["size", "pl-ws-hsize", "tasks.file.sizeCol", "tasks.file.sizeCol"],
  ["time", "pl-ws-htime", "tasks.detail.sortByTime", "tasks.file.timeCol"]
];
var topDirs = (d) => new Set((Array.isArray(d?.entries) ? d.entries : []).filter((e) => e.kind === "dir").map((e) => String(e.name)));
var wsRel = (base, abs) => base && abs.startsWith(base + "/") ? abs.slice(base.length + 1) : abs;
var dirSize = (e) => e.kind === "dir" ? e.children?.length || 0 : Number(e.size) || 0;
function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }) {
  const [data, setData] = (0, import_react24.useState)(() => WS_TREE_CACHE.get(task.id) || null);
  const [loading, setLoading] = (0, import_react24.useState)(false), [error, setError] = (0, import_react24.useState)(null), [sortBy, setSortBy] = (0, import_react24.useState)(loadWsSort);
  const [selected, setSelected] = (0, import_react24.useState)(null), [menu, setMenu] = (0, import_react24.useState)(null), [expanded, setExpanded] = (0, import_react24.useState)(() => topDirs(data));
  const seqRef = (0, import_react24.useRef)(0), autoTaskRef = (0, import_react24.useRef)(data ? task.id : null);
  const load2 = async (force) => {
    if (!force && WS_TREE_CACHE.has(task.id)) {
      setData(WS_TREE_CACHE.get(task.id));
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    const r = await queryAction("workspace", "task.dir", { taskId: task.id }, sessionId);
    if (seq !== seqRef.current) return;
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    const next = r.data || null;
    if (next) WS_TREE_CACHE.set(task.id, next);
    setData(next);
  };
  (0, import_react24.useEffect)(() => {
    setData(WS_TREE_CACHE.get(task.id) || null);
    setError(null);
    setSelected(null);
    setMenu(null);
    autoTaskRef.current = null;
    load2(false);
    return () => {
      seqRef.current += 1;
    };
  }, [task.id]);
  (0, import_react24.useEffect)(() => {
    if (!data || autoTaskRef.current === task.id) return;
    autoTaskRef.current = task.id;
    setExpanded(topDirs(data));
  }, [data, task.id]);
  (0, import_react24.useEffect)(() => {
    if (!menu) return;
    const close = () => setMenu(null), onKey = (e) => {
      if (e.key === "Escape") setMenu(null);
    };
    for (const ev of ["click", "resize"]) window.addEventListener(ev, close);
    window.addEventListener("keydown", onKey);
    return () => {
      for (const ev of ["click", "resize"]) window.removeEventListener(ev, close);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);
  const toggle = (rel) => setExpanded((p) => {
    const n = new Set(p);
    n.has(rel) ? n.delete(rel) : n.add(rel);
    return n;
  });
  const setSort = (v) => {
    setSortBy(v);
    saveWsSort(v);
  };
  const base = String(workspacePath || "").replace(/\/+$/, ""), absRoot = String(task.tempDir || data?.root || ""), relRoot = wsRel(base, absRoot);
  const copyText = (text2) => copyToast(text2, setToast, tr("toast.taskPathCopied"), tr("toast.taskPathCopyFailed"));
  const addToInput = (info) => {
    const r = insertPathReference(ctx, sessionId, info);
    setToast?.(r.ok ? { text: tr("toast.pathAddedToInput") } : { text: tr(r.reason === "no-session" ? "toast.pathNoSession" : "toast.pathAddFailed"), kind: "error" });
  };
  const openWithSystem = async (abs) => {
    const r = await queryAction("workspace", "file.open", { taskId: task.id, path: abs, mode: "system" }, sessionId);
    if (setToast && !r.ok) setToast({ text: tr("tasks.file.openFailed"), kind: "error" });
  };
  const openAuto = async (abs) => {
    if (!openWorkspaceResource(ctx, abs)) await openWithSystem(abs);
  };
  const openMenu = (e, info) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX + 2, y: e.clientY + 2, ...info });
  };
  const entries2 = Array.isArray(data?.entries) ? data.entries : [], reason = typeof data?.reason === "string" ? data.reason : "";
  const sortEntries = (list) => [...list || []].sort((a, b) => {
    if (a.kind === "dir" !== (b.kind === "dir")) return a.kind === "dir" ? -1 : 1;
    if (sortBy === "size") {
      const diff = dirSize(b) - dirSize(a);
      if (diff) return diff;
    } else if (sortBy === "time") {
      const t = String(b.mtime || "").localeCompare(String(a.mtime || ""));
      if (t) return t;
    }
    return String(a.name).localeCompare(String(b.name), void 0, { numeric: true });
  });
  const rows = [];
  const walk = (list, depth, prefix, parentAbs) => sortEntries(list).forEach((entry) => {
    const rel = prefix ? `${prefix}/${entry.name}` : String(entry.name), abs = `${parentAbs || absRoot}/${entry.name}`;
    const isDir = entry.kind === "dir", open = isDir && expanded.has(rel), kids = isDir && Array.isArray(entry.children) ? entry.children : [];
    const info = { rel: wsRel(base, abs), abs, label: String(entry.name), kind: entry.kind };
    const size = isDir ? kids.length ? tr(kids.length === 1 ? "tasks.detail.dirCountOne" : "tasks.detail.dirCount", kids.length === 1 ? void 0 : { n: kids.length }) : "" : formatBytes(entry.size);
    rows.push(/* @__PURE__ */ import_react24.default.createElement(
      "div",
      {
        key: rel,
        className: "pl-ws-row" + (isDir ? " dir" : "") + (selected === rel ? " sel" : ""),
        style: { paddingLeft: `${8 + depth * 14}px` },
        title: rel,
        onClick: () => isDir ? toggle(rel) : setSelected(rel),
        onDoubleClick: (e) => {
          e.preventDefault();
          openAuto(abs);
        },
        onContextMenu: (e) => openMenu(e, info)
      },
      /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-ws-chev", "aria-hidden": "true" }, isDir ? /* @__PURE__ */ import_react24.default.createElement(WsChevron, { open }) : null),
      isDir ? /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-ws-ico folder" }, /* @__PURE__ */ import_react24.default.createElement(FolderGlyph, { open })) : /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-ws-ico file", "aria-hidden": "true", dangerouslySetInnerHTML: { __html: fileIconSvg(entry.name, entry.kind) } }),
      /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-ws-name" }, entry.name),
      /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-ws-size" }, size),
      /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-ws-time", title: timeTitle(entry.mtime) }, friendlyTimeText(entry.mtime))
    ));
    if (open) walk(kids, depth + 1, rel, abs);
  });
  walk(entries2, 0, "", absRoot);
  const stateMsg = loading ? tr("tasks.detail.filesLoading") : error || reason || (!entries2.length ? tr("tasks.detail.filesEmpty") : "");
  const menuActions = menu ? [
    ["tasks.file.openDsh", () => openAuto(menu.abs)],
    ["tasks.file.openFinder", () => openWithSystem(menu.abs)],
    ["tasks.detail.copyRelPath", () => copyText(menu.rel)],
    ["tasks.detail.copyAbsPath", () => copyText(menu.abs)],
    ["tasks.detail.addToInput", () => addToInput({ rel: menu.rel, abs: menu.abs, label: menu.label, kind: menu.kind })]
  ] : [];
  return /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ws" }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ws-pathrow" }, /* @__PURE__ */ import_react24.default.createElement("code", { className: "pl-ws-path", title: absRoot || "", onContextMenu: (e) => openMenu(e, { rel: relRoot, abs: absRoot, label: String(relRoot || "").split("/").pop() || "", kind: "dir" }) }, relRoot || tr("tasks.emptyValue")), /* @__PURE__ */ import_react24.default.createElement("button", { className: "pl-iconbtn", type: "button", onClick: () => load2(true), title: tr("tasks.detail.filesRefresh"), "aria-label": tr("tasks.detail.filesRefresh") }, "⟳")), stateMsg ? /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ws-state" }, stateMsg) : /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ws-tree", "aria-label": tr("tasks.detail.workspaceLabel") }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ws-head" }, HEAD_COLS.map(([k, cls, tip, lbl]) => /* @__PURE__ */ import_react24.default.createElement("button", { key: k, type: "button", className: [cls, sortBy === k && "on"].filter(Boolean).join(" "), title: tr(tip), onClick: () => setSort(k) }, tr(lbl)))), data?.truncated ? /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ws-banner" }, tr("tasks.detail.filesTruncated")) : null, rows), menu ? /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-ctxmenu", style: { left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y }, role: "menu", onClick: (e) => e.stopPropagation() }, menuActions.map(([k, fn2]) => /* @__PURE__ */ import_react24.default.createElement("button", { key: k, role: "menuitem", onClick: () => {
    fn2();
    setMenu(null);
  } }, tr(k)))) : null);
}

// src/client/features/tasks/TaskDetailDrawer.tsx
var DYN_PAGE = 20;
var NOTE_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
var TAB_KEYS = ["b", "c", "d"];
var TABS = [["b", "tasks.detail.tabBasic"], ["c", "tasks.detail.tabWorkspace"], ["d", "tasks.detail.tabFlow"]];
var normalizeNote = (raw) => raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
var smallMuted = (text2, Tag = "span") => /* @__PURE__ */ import_react25.default.createElement(Tag, { className: "pl-muted", style: { fontSize: "var(--pl-font-sm)" } }, text2);
function buildDynamics(task) {
  const rows = [];
  const push = (pre, rawId, at2, text2, code = null) => rows.push({ id: pre + (rawId || rows.length), at: at2, text: text2, code });
  (Array.isArray(task.notices) ? task.notices : []).forEach((no) => push("n", no.id, no.createdAt, (no.level === "warn" ? "⚠ " : "") + (no.summary || "") + (no.body ? ` · ${no.body}` : "")));
  (Array.isArray(task.consults) ? task.consults : []).forEach((c) => push(
    "c",
    c.id,
    c.createdAt,
    tr("consult.askLine", { from: c.fromNodeName ? `${c.fromName || ""} (${c.fromNodeName})` : c.fromName || "", to: c.targetNodeName || "", q: c.question || "" }) + (c.status === "replied" ? tr("consult.replied") + (c.reply ? tr("consult.replyPrefix") + c.reply : "") : tr(c.status === "unroutable" ? "consult.unroutable" : "consult.pending"))
  ));
  (Array.isArray(task.events) ? task.events : []).forEach((ev) => {
    const lab = eventCodeLabel(ev.type), evText = ev.note || (lab.known ? lab.label : "");
    push("e", ev.id, ev.createdAt || ev.at, evText + (ev.actorKind === "human" ? " · " + tr("tasks.detail.actorHuman") : ""), !ev.note && !evText && ev.type ? String(ev.type) : null);
  });
  return rows.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
}
function TaskDetailDrawer({ task, agents, act, busy, close, onClose, onEdit, runTask: runTask2, ctx, leaderSessionId, tick, editOpen, setToast, sessionId, workspacePath }) {
  const storeTick2 = useStoreTick(), liveTick = tick ?? storeTick2;
  const [fresh, setFresh] = (0, import_react25.useState)(false), [termUnsupported, setTermUnsupported] = (0, import_react25.useState)(false), [drawerW, setDrawerW] = (0, import_react25.useState)(loadDrawerWidth);
  const [dragW, setDragW] = (0, import_react25.useState)(null), [tab, setTab] = (0, import_react25.useState)(loadDrawerTab), [menuOpen, setMenuOpen] = (0, import_react25.useState)(false);
  const [descOpen, setDescOpen] = (0, import_react25.useState)(false), [dynLimit, setDynLimit] = (0, import_react25.useState)(DYN_PAGE);
  const serverNote = normalizeNote(task.note), serverNoteSig = JSON.stringify(serverNote);
  const [note, setNote] = (0, import_react25.useState)(serverNote), [noteEdit, setNoteEdit] = (0, import_react25.useState)(null);
  const panelRef = (0, import_react25.useRef)(null), boxRef = (0, import_react25.useRef)(null), dragCleanupRef = (0, import_react25.useRef)(null), seenTick = (0, import_react25.useRef)(liveTick), closeRef = (0, import_react25.useRef)(onClose || close);
  closeRef.current = onClose || close;
  const closeStable = (0, import_react25.useCallback)(() => closeRef.current?.(), []), rect = useScopeRect(boxRef, scopeRectOf, ".pl-root");
  useDialogFocus(panelRef, closeStable, !editOpen);
  (0, import_react25.useEffect)(() => {
    setDynLimit(DYN_PAGE);
    setNoteEdit(null);
  }, [task.id]);
  (0, import_react25.useEffect)(() => {
    setNote(serverNote);
  }, [task.id, serverNoteSig]);
  (0, import_react25.useEffect)(() => () => {
    dragCleanupRef.current?.();
  }, []);
  (0, import_react25.useEffect)(() => {
    if (rect && panelRef.current) try {
      (panelRef.current.querySelector(FOCUSABLE) || panelRef.current).focus();
    } catch {
    }
  }, [rect]);
  (0, import_react25.useEffect)(() => {
    if (liveTick === seenTick.current) return;
    seenTick.current = liveTick;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), 2e3);
    return () => clearTimeout(t);
  }, [liveTick]);
  (0, import_react25.useEffect)(() => {
    if (!menuOpen) return;
    const onDoc = (ev) => {
      if (!ev.target?.closest?.(".pl-drawer-more,.pl-drawer-menu")) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);
  const terminate = async () => {
    setMenuOpen(false);
    const r = await act("task.terminate", { taskId: task.id });
    if (r.ok) {
      closeStable();
      return;
    }
    if (/Unknown action/i.test(r.error || "")) setTermUnsupported(true);
  };
  const nodes = task.nodes || [];
  const flowLayout = (0, import_react25.useMemo)(() => {
    const mapped = nodes.map((n) => ({ ...n, key: n.id || n.templateKey || n.displayId }));
    const laid = taskFlowLayout(mapped, (task.edges || []).map((e) => ({ ...e, fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey })), { vertical: true });
    return mapped.map((n) => {
      const p = laid.pos.get(n.key) || { x: 0, y: 0 };
      return { key: n.key, x: p.x, y: p.y, role: n.nodeRole };
    });
  }, [nodes, task.edges]);
  const agentsById = agents instanceof Map ? agents : agentById(agents || []);
  const normal = nodes.filter((n) => n.nodeRole === "normal"), st2 = taskSegments2(task), pri = priorityBadge(task.priority), leadAgent = agentsById.get(task.l1AgentId);
  const humanBlocked = taskHumanBlocked(task), runningNode = normal.find((n) => n.status === "running");
  const readyNode = normal.find((n) => n.status !== "done" && n.status !== "terminated" && n.isReady), finished = isClosedTaskStatus(taskStatusOf(task));
  const liveW = dragW || drawerW, panelW = rect ? rect.width < PL_DRAWER_W.def ? rect.width : Math.min(liveW, rect.width) : liveW;
  const primary = humanBlocked[0] ? { label: tr("common.confirmAction"), title: tr("tasks.detail.humanConfirm", { name: humanBlocked[0].name }), run: () => decisionBus.open({ kind: "gate", taskId: task.id, nodeId: humanBlocked[0].id }) } : taskStatusOf(task) === "not_started" ? { label: tr("tasks.actionStart"), run: () => runTask2(task.id, ctx, sessionId, task) } : task.status === "running" && (runningNode || readyNode) ? { label: tr("tasks.actionComplete"), run: () => act("task.complete", { taskId: task.id, nodeId: (runningNode || readyNode).id }) } : null;
  const applyNoteResult = (r) => {
    if (r.ok) {
      if (r.data?.note && typeof r.data.note === "object") setNote(r.data.note);
      setNoteEdit(null);
      return;
    }
    if (noteEdit) setNoteEdit({ ...noteEdit, error: r.error || tr("toast.updateFailed") });
  };
  const saveNote = async () => {
    if (!noteEdit) return;
    const k = String(noteEdit.key || "").trim();
    if (!NOTE_KEY_RE.test(k)) {
      setNoteEdit({ ...noteEdit, error: tr("tasks.note.keyInvalid") });
      return;
    }
    applyNoteResult(await act("task.note.set", { taskId: task.id, patch: { [k]: String(noteEdit.value ?? "") } }));
  };
  const deleteNoteKey = async (k) => applyNoteResult(await act("task.note.set", { taskId: task.id, patch: { [k]: null } }));
  const selectTab = (key) => {
    setTab(key);
    saveDrawerTab(key);
  };
  const onTabsKey = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    selectTab(TAB_KEYS[(TAB_KEYS.indexOf(tab) + (e.key === "ArrowRight" ? 1 : TAB_KEYS.length - 1)) % TAB_KEYS.length]);
    requestAnimationFrame(() => {
      try {
        panelRef.current?.querySelector('[role="tab"][aria-selected="true"]')?.focus();
      } catch {
      }
    });
  };
  const startDrag = (e) => {
    if (!rect || rect.width < PL_DRAWER_W.def) return;
    e.preventDefault();
    e.stopPropagation();
    dragCleanupRef.current?.();
    const startX = e.clientX, startW = panelW;
    let latestW = null;
    const move = (ev) => {
      latestW = Math.max(PL_DRAWER_W.min, Math.min(Math.min(PL_DRAWER_W.max, rect.width), startW + (startX - ev.clientX)));
      setDragW(latestW);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      dragCleanupRef.current = null;
      if (latestW != null) {
        setDrawerW(latestW);
        saveDrawerWidth(latestW);
      }
      setDragW(null);
    };
    dragCleanupRef.current = up;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const dynamics = (0, import_react25.useMemo)(() => buildDynamics(task), [task.notices, task.consults, task.events]);
  const focusNode = runningNode || humanBlocked[0] || normal.find((n) => n.status === "blocked") || readyNode || normal[normal.length - 1] || null;
  const summaryText = finished ? tr(taskStatusOf(task) === "completed" ? "tasks.detail.summaryDone" : "tasks.detail.summaryTerminated", { done: st2.done, total: st2.total }) : focusNode ? tr("tasks.detail.summaryNode", { status: nodeStatusText(nodeDisplayStatus(focusNode)), name: `${focusNode.displayId || ""} ${focusNode.name || ""}`.trim() }) : tr("tasks.detail.noEvents");
  const dynItems = dynamics.slice(0, dynLimit), desc = String(task.description || "");
  const descLong = desc.length > 320 || desc.split("\n").length > 8, currentLabel = focusNode ? String(focusNode.name || "") : "", emptyVal = /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-muted" }, tr("tasks.emptyValue"));
  const attrs = [
    [tr("tasks.detail.moduleLabel"), task.module ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-module" }, task.module) : emptyVal],
    [tr("tasks.priorityField"), pri ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-pri p" + task.priority }, pri) : emptyVal],
    [tr("tasks.detail.cycleLabel"), task.cycle ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-cycle" }, task.cycle) : emptyVal],
    [tr("tasks.detail.createdAtLabel"), task.createdAt ? friendlyTimeCell(task.createdAt) : emptyVal],
    [tr("tasks.colUpdated"), friendlyTimeCell(task.updatedAt)],
    [tr("tasks.colProgress"), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-a-link", title: tr("tasks.detail.tabFlow"), onClick: () => selectTab("d") }, /* @__PURE__ */ import_react25.default.createElement(TaskProgress, { task }))]
  ];
  return /* @__PURE__ */ import_react25.default.createElement("div", { ref: boxRef, className: "pl-drawer", style: scopedStyle(rect), onClick: closeStable }, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-panel", ref: panelRef, style: { width: `${panelW}px` }, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": tr("tasks.detail.title", { id: task.displayId }) }, rect && rect.width >= PL_DRAWER_W.def ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-grip", onPointerDown: startDrag, title: tr("tasks.detail.resizeHint"), role: "separator", "aria-orientation": "vertical" }) : null, fresh ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-fresh", role: "status" }, tr("tasks.detail.fresh")) : null, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-a" }, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-drawer-close pl-iconbtn", onClick: closeStable, "aria-label": tr("common.close"), title: tr("common.close") }, "✕"), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-a-kicker" }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-id" }, task.displayId), task.graphName ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "gk", style: { fontSize: "var(--pl-font-sm)" } }, "· " + task.graphName + (task.graphVersion ? ` v${task.graphVersion}` : "")) : null, /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-spacer" }), statusCell(task.status), taskStatusExtra(task) ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-status-extra" }, taskStatusExtra(task)) : null, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-button", title: tr("common.edit"), onClick: () => onEdit(task) }, tr("common.edit")), leaderSessionId ? /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-button", title: leaderSessionId, onClick: () => openAgentSession(ctx, leaderSessionId) }, tr("tasks.detail.openSession")) : null, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-more" }, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-iconbtn", "aria-label": tr("common.more"), "aria-haspopup": "menu", "aria-expanded": menuOpen, title: tr("common.more"), onClick: () => setMenuOpen((v) => !v) }, "⋯"), menuOpen ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-menu pl-drawer-menu", role: "menu" }, /* @__PURE__ */ import_react25.default.createElement(ConfirmButton, { role: "menuitem", className: "pl-mi danger", armedClassName: "", label: tr("tasks.detail.abort"), confirmLabel: tr("tasks.detail.abortTitle"), disabled: finished || busy || termUnsupported, resetMs: 2500, title: tr(termUnsupported ? "tasks.detail.terminateUnsupported" : "tasks.detail.abortDanger"), onConfirm: terminate }), /* @__PURE__ */ import_react25.default.createElement("button", { role: "menuitem", className: "pl-mi", onClick: () => setMenuOpen(false) }, tr("common.cancel"))) : null)), /* @__PURE__ */ import_react25.default.createElement("h2", { className: "pl-a-title" }, task.title), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-a-meta" }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-a-owner" }, leadAgent || task.ownerName ? owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, null) : /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-muted" }, tr("common.unassigned"))), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-a-sep", "aria-hidden": "true" }, "·"), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-a-node", title: currentLabel }, `${tr("tasks.colCurrent")} · ${currentLabel || tr("tasks.emptyValue")}`), primary ? /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-button primary", disabled: busy, title: primary.title, onClick: primary.run }, primary.label) : null)), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-tabs", role: "tablist", "aria-label": tr("tasks.detail.tabsLabel"), onKeyDown: onTabsKey }, TABS.map(([key, lbl]) => /* @__PURE__ */ import_react25.default.createElement("button", { key, role: "tab", type: "button", className: "pl-tab" + (tab === key ? " on" : ""), "aria-selected": tab === key, tabIndex: tab === key ? 0 : -1, "aria-controls": "pl-pane-" + key, id: "pl-tab-" + key, onClick: () => selectTab(key) }, tr(lbl)))), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-panes" }, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-pane", role: "tabpanel", id: "pl-pane-b", "aria-labelledby": "pl-tab-b", hidden: tab !== "b" }, desc ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-md pl-desc" + (descLong && !descOpen ? " clamp" : ""), dangerouslySetInnerHTML: { __html: renderMarkdown(desc) } }) : /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-muted" }, tr("tasks.detail.descEmpty")), descLong ? /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-desc-toggle", onClick: () => setDescOpen((v) => !v) }, tr(descOpen ? "tasks.detail.descLess" : "tasks.detail.descMore")) : null, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-gsec" }, tr("tasks.detail.groupBasic")), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-attrs" }, attrs.map(([k, v]) => /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-attr", key: k }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "k" }, k), /* @__PURE__ */ import_react25.default.createElement("span", { className: "v" }, v)))), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-gsec" }, tr("tasks.detail.groupNote")), Object.keys(note).length ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-note" }, Object.entries(note).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-note-item", key: k }, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-note-head" }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-note-key", title: k }, k), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-note-acts" }, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-note-act", onClick: () => setNoteEdit({ key: k, value: String(v), isNew: false, error: null }) }, tr("common.edit")), /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-note-act", title: tr("common.delete"), onClick: () => deleteNoteKey(k) }, tr("common.delete")))), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-md pl-note-val", dangerouslySetInnerHTML: { __html: renderMarkdown(v) } })))) : smallMuted(tr("tasks.note.empty"), "div"), /* @__PURE__ */ import_react25.default.createElement("div", { style: { display: "flex", gap: 8, marginTop: 8 } }, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-mini", onClick: () => setNoteEdit({ key: "", value: "", isNew: true, error: null }) }, tr("tasks.note.add")), noteEdit ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-muted", style: { fontSize: "var(--pl-font-xs)", alignSelf: "center" } }, tr("tasks.note.hint")) : null), noteEdit ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-note-edit", style: { marginTop: 8 } }, /* @__PURE__ */ import_react25.default.createElement("input", { value: noteEdit.key, placeholder: tr("tasks.note.keyPlaceholder"), disabled: !noteEdit.isNew, onChange: (e) => setNoteEdit({ ...noteEdit, key: e.target.value }) }), /* @__PURE__ */ import_react25.default.createElement("textarea", { rows: 3, value: noteEdit.value, placeholder: tr("tasks.note.valuePlaceholder"), onChange: (e) => setNoteEdit({ ...noteEdit, value: e.target.value }) }), noteEdit.error ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-ws-banner", role: "alert" }, noteEdit.error) : null, /* @__PURE__ */ import_react25.default.createElement("div", { style: { display: "flex", gap: 8 } }, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-button primary", onClick: saveNote }, tr("common.save")), /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-button", onClick: () => setNoteEdit(null) }, tr("common.cancel")))) : null, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-gsec dyn" }, tr("tasks.detail.dynamicLabel")), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-dyn" }, dynItems.length ? dynItems.map((row, i) => /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-dyn-row", key: row.id || i, title: row.text }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-tl-dot", "aria-hidden": "true" }), row.code ? /* @__PURE__ */ import_react25.default.createElement("code", { className: "pl-dyn-code" }, row.code) : /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-dyn-ev" }, row.text), friendlyTimeCell(row.at))) : /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-dyn-row" }, /* @__PURE__ */ import_react25.default.createElement(StatusIcon, { status: focusNode ? nodeDisplayStatus(focusNode) : "todo", size: 13 }), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-dyn-ev" }, summaryText), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-derived" }, tr("tasks.detail.eventDerived")))), dynamics.length > dynLimit ? /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-desc-toggle", onClick: () => setDynLimit((v) => v + DYN_PAGE) }, tr("tasks.detail.dynMore")) : null), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-pane pl-pane-fill", role: "tabpanel", id: "pl-pane-c", "aria-labelledby": "pl-tab-c", hidden: tab !== "c" }, /* @__PURE__ */ import_react25.default.createElement(WorkspaceFiles, { task, setToast, sessionId, ctx, workspacePath })), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-pane pl-pane-fill", role: "tabpanel", id: "pl-pane-d", "aria-labelledby": "pl-tab-d", hidden: tab !== "d" }, nodes.length ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-drawer-flow" }, /* @__PURE__ */ import_react25.default.createElement(FitToBox, { mode: "width" }, /* @__PURE__ */ import_react25.default.createElement(TaskFlowCanvas, { nodes, edges: task.edges || [], agents: agentsById, instance: true, layoutOverride: flowLayout })), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-canvas-foot" }, /* @__PURE__ */ import_react25.default.createElement(CanvasLegend, null), /* @__PURE__ */ import_react25.default.createElement("span", null, tr("canvas.instanceHint")))) : smallMuted(tr("tasks.detail.noNodes"))))));
}

// src/client/features/tasks/NewTaskDialog.tsx
var import_react27 = __toESM(require_react(), 1);

// src/client/features/workflows/SessionManageModal.tsx
var import_react26 = __toESM(require_react(), 1);

// src/shared/l1-owner.ts
function stripSharedId(id) {
  return String(id || "").replace(/^shared:(agent|graph|version):/, "");
}
function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = (agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : []).filter((a) => a?.id);
  const agent = rawId ? list.find((a) => a.id === rawId) || list.find((a) => stripSharedId(a.id) === rawId) || null : null;
  return { agent, name: agent ? agent.displayName || agent.name || "" : String(graph?.defaultL1Name || "") };
}
function findAgentIn(agents, id) {
  if (!id) return null;
  if (agents instanceof Map) return agents.get(id) || agents.get(stripSharedId(id)) || null;
  const list = Array.isArray(agents) ? agents : [];
  const raw = stripSharedId(id);
  return list.find((a) => a?.id === id) || list.find((a) => a?.id && stripSharedId(a.id) === raw) || null;
}
function resolveSessionAgent(session, graph, agents) {
  if (!session) return null;
  if (session.kind === "l1_owner" || session.key === "l1") return l1OwnerOf(graph, agents).agent || null;
  const direct = findAgentIn(agents, session.agentId);
  if (direct) return direct;
  if (session.kind === "human") {
    const list = agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : [];
    return list.find((a) => a?.kind === "human") || null;
  }
  return null;
}
function resolveNodeAgent(node, graph, agents, sessions) {
  const list = Array.isArray(sessions) ? sessions : Array.isArray(graph?.sessions) ? graph.sessions : [];
  const sess = node?.sessionKey ? list.find((s) => s.key === node.sessionKey) || null : null;
  const l1 = l1OwnerOf(graph, agents);
  const isL1 = node?.assigneeKind === "l1_owner" || sess?.kind === "l1_owner" || node?.sessionKey === "l1";
  if (isL1) return { isL1: true, agent: l1.agent || null, name: l1.agent ? l1.agent.displayName || l1.agent.name || "" : l1.name || "", session: sess };
  if (node?.kind === "human") {
    const h6 = (sess?.kind === "human" ? resolveSessionAgent(sess, graph, agents) : null) || findAgentIn(agents, node?.agentId);
    const agent2 = h6 && h6.kind === "human" ? h6 : h6 || null;
    return { isL1: false, agent: agent2, name: agent2 ? agent2.displayName || agent2.name || "" : String(node?.agentName || ""), session: sess };
  }
  const agent = (sess?.agentId ? findAgentIn(agents, sess.agentId) : null) || findAgentIn(agents, node?.agentId);
  return { isL1: false, agent, name: agent ? agent.displayName || agent.name || "" : String(node?.agentName || ""), session: sess };
}

// src/shared/owned-skills.ts
var SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var RESERVED_SKILL_SOURCES = ["user-agents", "user-dsh", "bundled", "runtime"];
var SKILL_SOURCES = ["A", "B", "C", "D"];
var BINARY_EXTENSIONS = /* @__PURE__ */ new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "ico",
  "pdf",
  "zip",
  "gz",
  "tgz",
  "tar",
  "7z",
  "rar",
  "exe",
  "dll",
  "so",
  "dylib",
  "bin",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "mp3",
  "mp4",
  "mov",
  "sqlite",
  "db"
]);
var isObj = (v) => Boolean(v && typeof v === "object" && !Array.isArray(v));
function parseSkillFrontmatter(text2) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(String(text2 ?? ""));
  if (!match) return null;
  const header = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv2 = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv2) continue;
    const raw = kv2[2].trim();
    const quoted = raw.length >= 2 && (raw[0] === '"' && raw.at(-1) === '"' || raw[0] === "'" && raw.at(-1) === "'");
    header[kv2[1]] = quoted ? raw.slice(1, -1) : raw;
  }
  return header;
}
var skillDescriptionOf = (files) => isObj(files) ? String(parseSkillFrontmatter(files["SKILL.md"])?.description || "").trim() : "";
function parseOwnedSkills(raw) {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (!isObj(item)) continue;
    const files = {};
    if (isObj(item.files)) {
      for (const [k, v] of Object.entries(item.files)) if (typeof v === "string") files[k] = v;
    }
    const headerName = files["SKILL.md"] ? String(parseSkillFrontmatter(files["SKILL.md"])?.name || "").trim() : "";
    out.push({ name: headerName || (typeof item.name === "string" ? item.name : ""), files });
  }
  return out;
}
function skillFilePathError(path) {
  const v = String(path ?? "");
  if (!v) return "文件路径不能为空。";
  if (v.includes("..")) return `文件路径「${v}」含 “..”，禁止路径穿越。`;
  if (v.startsWith("/")) return `文件路径「${v}」不能以 / 开头，必须是相对路径。`;
  if (v.includes("\\")) return `文件路径「${v}」不能含反斜杠，路径分隔符统一用 /。`;
  if (v.includes("\0")) return `文件路径「${v}」不能含空字节。`;
  if (v.endsWith("/")) return `文件路径「${v}」是目录，不是文件。`;
  if (v.split("/").some((seg) => seg === "" || seg === ".")) return `文件路径「${v}」不合法：不能有空段或 “.”。`;
  return null;
}
function validateSkillList(input, opts = {}) {
  const label = opts.label ? `${opts.label}：` : "";
  const reserved = new Set(opts.reservedNames || []);
  const errors = [];
  const skills = [];
  if (input == null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills };
    }
  }
  if (!Array.isArray(value)) return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  const seen = /* @__PURE__ */ new Set();
  const fail = (msg) => {
    errors.push(msg);
    return false;
  };
  const checkName = (where, rawName, kind) => {
    if (!rawName) return fail(`${where} ${kind}缺少 name。`);
    if (!SKILL_NAME_RE.test(rawName)) return fail(`${where} ${kind}「${rawName}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
    if (seen.has(rawName)) return fail(`${where} Skill 名「${rawName}」在同一主人内重复。`);
    seen.add(rawName);
    return true;
  };
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!isObj(item)) return void fail(`${where} 必须是 ${opts.allowRefs ? "{ name } 或 " : ""}{ name, files } 对象。`);
    const files = isObj(item.files) ? item.files : null;
    const hasContent = Boolean(files && Object.keys(files).some((k) => typeof files[k] === "string" && files[k].length > 0));
    if (opts.allowRefs && !hasContent) {
      const name = String(item.name || "").trim();
      if (checkName(where, name, "Skill 名")) skills.push({ name, files: {} });
      return;
    }
    if (typeof item.name !== "string" || !item.name.trim()) return void fail(`${where} 缺少 name。`);
    if (!files) return void fail(`${where}（${item.name}）缺少 files 对象。`);
    let filesOk = true;
    for (const p of Object.keys(files)) {
      const err = skillFilePathError(p);
      if (err) filesOk = fail(`${where}（${item.name}）${err}`);
      else if (typeof files[p] !== "string") filesOk = fail(`${where}（${item.name}）的文件「${p}」内容必须是字符串。`);
    }
    if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) return void fail(`${where}（${item.name}）files 里必须有 SKILL.md。`);
    if (typeof files["SKILL.md"] !== "string") return;
    const header = parseSkillFrontmatter(files["SKILL.md"]);
    if (!header) return void fail(`${where}（${item.name}）SKILL.md 开头必须有 --- 包起来的 YAML 文件头。`);
    const eff = String(header.name || "").trim();
    if (!checkName(where, eff, "SKILL.md 文件头 name")) return;
    if (!String(header.description || "").trim()) return void fail(`${where}（${eff}）SKILL.md 文件头缺少 description。`);
    if (reserved.has(eff)) fail(`${where} Skill 名「${eff}」与宿主已有 Skill 同名（系统目录 / 运行时注册），会静默覆盖或失效。`);
    if (filesOk) skills.push({ name: eff, files: { ...files } });
  });
  return { ok: errors.length === 0, errors, skills };
}
var validateOwnedSkills = (input, options = {}) => validateSkillList(input, { ...options, allowRefs: false });
var validateOwnedSkillRefs = (input, options = {}) => validateSkillList(input, { ...options, allowRefs: true });
function ownedSkillsConflictErrors(owners) {
  const errors = [];
  const first = /* @__PURE__ */ new Map();
  for (const owner2 of owners) {
    for (const skill of owner2.skills) {
      const sig = JSON.stringify(Object.keys(skill.files).sort().map((k) => [k, skill.files[k]]));
      const hit = first.get(skill.name);
      if (!hit) first.set(skill.name, { label: owner2.label, sig });
      else if (hit.sig !== sig) errors.push(`Skill「${skill.name}」在本次复制中由 ${hit.label} 与 ${owner2.label} 同时声明，且内容不同；写盘会撞目录，请改成不同名字或统一内容。`);
    }
  }
  return errors;
}
function looksBinary(path, content) {
  if (content.includes("\0") || BINARY_EXTENSIONS.has(String(path || "").split(".").pop()?.toLowerCase() || "")) return true;
  if (!content.length) return false;
  let ctrl = 0;
  for (let i = 0; i < content.length; i++) {
    const c = content.charCodeAt(i);
    if (c < 32 && c !== 9 && c !== 10 && c !== 13) ctrl++;
  }
  return ctrl / content.length > 0.1;
}
function skillFromUpload(entries2) {
  const errors = [];
  const files = {};
  const list = (Array.isArray(entries2) ? entries2 : []).map((e) => ({ path: String(e?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, ""), content: String(e?.content ?? "") })).filter((e) => e.path !== "" && ![".DS_Store", "Thumbs.db"].includes(e.path.split("/").pop() || ""));
  if (!list.length) return { ok: false, errors: ["没有读到任何文件。"], name: "", files };
  const segs = list.map((e) => e.path.split("/"));
  const stripRoot = segs[0].length > 1 && segs.every((p) => p.length > 1 && p[0] === segs[0][0]);
  for (const e of list) {
    const rel = stripRoot ? e.path.split("/").slice(1).join("/") : e.path;
    const err = skillFilePathError(rel);
    if (err) errors.push(err);
    else if (looksBinary(rel, e.content)) errors.push(`文件「${rel}」不是文本文件，暂不支持带二进制内容的 Skill。`);
    else files[rel] = e.content;
  }
  if (errors.length) return { ok: false, errors, name: "", files };
  if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) return { ok: false, errors: ["选中的目录里没有顶层的 SKILL.md。"], name: "", files };
  const checked = validateOwnedSkills([{ name: "__upload__", files }]);
  return checked.ok ? { ok: true, errors: [], name: checked.skills[0].name, files: checked.skills[0].files } : { ok: false, errors: checked.errors, name: "", files };
}
function mergeSkillSelection(input) {
  const drop = /* @__PURE__ */ new Set([...input.baseNames || [], ...input.previousOwnedNames || []]);
  const keep = (input.skills || []).map((n) => String(n || "").trim()).filter((n) => n && !drop.has(n));
  return [...new Set([...keep, ...input.selectedBase || [], ...input.ownedNames || []].map((n) => String(n || "").trim()).filter(Boolean))];
}
var normalizeSkillSources = (raw) => {
  const set = new Set((Array.isArray(raw) ? raw : [raw]).map((i) => String(i ?? "").trim().toUpperCase()));
  return SKILL_SOURCES.filter((s) => set.has(s));
};
var skillMatchesSource = (entry, source) => source === "all" || normalizeSkillSources(entry?.sources).includes(source);
var filterSkillEntriesBySource = (entries2, source) => (Array.isArray(entries2) ? entries2 : []).filter((e) => skillMatchesSource(e, source));
var searchSkillEntries = (entries2, query) => {
  const list = Array.isArray(entries2) ? entries2 : [];
  const needle = String(query || "").trim().toLowerCase();
  return needle ? list.filter((e) => `${String(e?.name || "")} ${String(e?.description || "")}`.toLowerCase().includes(needle)) : [...list];
};
var sortSkillEntries = (entries2, mode) => [...Array.isArray(entries2) ? entries2 : []].sort((a, b) => (mode === "refs" ? (b?.refs?.length || 0) - (a?.refs?.length || 0) : 0) || String(a?.name || "").localeCompare(String(b?.name || "")));
var skillRefIdentity = (ref) => `${String(ref?.scope || "")}:${String(ref?.kind || "")}:${ref?.kind === "agent" ? String(ref?.name || "") : `${String(ref?.graphName || "")}/${String(ref?.nodeKey || "")}`}`;
var skillRefsExceptOwners = (refs, owners) => {
  const ownerKeys = new Set((Array.isArray(owners) ? owners : []).map(skillRefIdentity));
  return (Array.isArray(refs) ? refs : []).filter((item) => isObj(item) && !ownerKeys.has(skillRefIdentity(item)));
};
var countSkillSources = (entries2, scope) => {
  const list = Array.isArray(entries2) ? entries2 : [];
  const keys = scope === "workspace" ? ["all", "A", "B", "C", "D"] : ["all", "A", "C", "D"];
  return Object.fromEntries(keys.map((k) => [k, k === "all" ? list.length : list.filter((e) => skillMatchesSource(e, k)).length]));
};
async function resolveSkillsStats(input) {
  const runGlobal = async (workspaceFallback) => {
    try {
      if (!input.globalStats) throw new Error("skills.stats failed");
      return { ok: true, data: await input.globalStats(), workspaceFallback };
    } catch (e) {
      return { ok: false, workspaceFallback, error: String(e?.message || e) };
    }
  };
  const runWs = async () => {
    if (!input.workspaceStats) throw new Error("skills.stats failed");
    const r = await input.workspaceStats(String(input.boundSessionId || ""));
    if (!r?.ok) throw new Error(r?.error || "skills.stats failed");
    return { ok: true, data: r.data, workspaceFallback: false };
  };
  if (input.scope === "workspace" && input.boundSessionId) {
    try {
      return await runWs();
    } catch (e) {
      return { ok: false, workspaceFallback: false, error: String(e?.message || e) };
    }
  }
  if (input.boundSessionId && input.workspaceStats) {
    try {
      return await runWs();
    } catch {
      return runGlobal(true);
    }
  }
  return runGlobal(false);
}

// src/shared/wf-validate.ts
var NODE_ITEM_MAX = 120;
var parseNodeList = (raw) => {
  if (Array.isArray(raw)) return raw;
  try {
    const v = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
function isProviderModel(value) {
  const text2 = String(value ?? "").trim();
  if (!text2 || text2.length > NODE_ITEM_MAX || /\s/.test(text2)) return false;
  const parts2 = text2.split("/");
  return parts2.length === 2 && parts2.every((p) => p.length > 0);
}
function graphConfigWarnings(input = {}) {
  const warnings = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || "?";
    if (parseNodeList(node?.skills_json ?? node?.skillsJson).some((i) => !String(i ?? "").trim())) {
      warnings.push(`节点 ${label} 的 Skills 含空项，运行时会忽略。`);
    }
  }
  return warnings;
}
function bfsReach(adj, root) {
  const seen = /* @__PURE__ */ new Set([root]);
  for (const cur of seen) {
    for (const next of adj.get(cur) || []) seen.add(next);
  }
  return seen;
}
function validateGraphDefinition(input = {}) {
  const errors = [];
  const nodes = Array.isArray(input.nodes) ? input.nodes : [];
  const edges = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter((n) => n.nodeRole === "start");
  const ends = nodes.filter((n) => n.nodeRole === "end");
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const flowOut = new Map(nodes.map((n) => [n.key, []]));
  const reachOut = new Map(nodes.map((n) => [n.key, []]));
  const reachIn = new Map(nodes.map((n) => [n.key, []]));
  const seen = /* @__PURE__ */ new Set();
  for (const e of edges) {
    const kind = e.kind || "flow";
    if (!byKey.has(e.fromKey) || !byKey.has(e.toKey)) {
      errors.push(`Edge ${e.fromKey} → ${e.toKey} points at a missing node.`);
      continue;
    }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} → ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} → ${e.toKey}.`);
    seen.add(sig);
    reachOut.get(e.fromKey).push(e.toKey);
    reachIn.get(e.toKey).push(e.fromKey);
    if (kind === "flow") flowOut.get(e.fromKey).push(e.toKey);
    else {
      if (byKey.get(e.toKey)?.nodeRole !== "normal") errors.push(`Rework edge ${e.fromKey} → ${e.toKey} must target a normal node.`);
      if (!String(e.guardJson || "").trim()) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs a trigger condition.`);
      if (!(Number(e.maxIterations) >= 1)) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs max iterations ≥ 1.`);
    }
  }
  const [start] = starts;
  const [end] = ends;
  if (start && edges.some((e) => e.toKey === start.key)) errors.push("Start must not have incoming edges.");
  if (end && edges.some((e) => e.fromKey === end.key)) errors.push("End must not have outgoing edges.");
  if (start) {
    const reach = bfsReach(reachOut, start.key);
    for (const n of nodes) if (!reach.has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  }
  if (end) {
    const reach = bfsReach(reachIn, end.key);
    for (const n of nodes) if (!reach.has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  }
  const indeg = new Map(nodes.map((n) => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, indeg.get(to) + 1);
  const q = nodes.filter((n) => indeg.get(n.key) === 0).map((n) => n.key);
  for (let i = 0; i < q.length; i++) {
    for (const to of flowOut.get(q[i]) || []) {
      const next = indeg.get(to) - 1;
      indeg.set(to, next);
      if (next === 0) q.push(to);
    }
  }
  if (nodes.length && q.length !== nodes.length) errors.push("Flow edges must not form a cycle.");
  const sessions = Array.isArray(input.sessions) ? input.sessions : [];
  if (sessions.length) {
    const l1s = sessions.filter((x2) => x2.kind === "l1_owner");
    if (l1s.length !== 1 || l1s[0].key !== "l1") errors.push("Exactly one L1 owner session with key 'l1' is required.");
    if (new Set(sessions.map((x2) => x2.key)).size !== sessions.length) errors.push("Session keys must be unique within a version.");
    for (const x2 of sessions) {
      if (x2.kind === "l1_owner" && x2.agentId) errors.push(`Session ${x2.key} (l1_owner) must not bind an agent.`);
      if (x2.kind === "agent" && !x2.agentId) errors.push(`Session ${x2.key} (agent) must bind an agent.`);
      if (x2.kind !== "l1_owner" && !x2.agentId && String(input.scope || "workspace") === "workspace") errors.push(`Session ${x2.key} (${x2.kind}) must bind an agent.`);
      const m = String(x2.model ?? "").trim();
      if (m && !isProviderModel(m)) errors.push(`Session ${x2.key} model ${m} must be in provider/model format.`);
    }
  }
  const sessionByKey = new Map(sessions.map((x2) => [x2.key, x2]));
  for (const n of nodes) {
    if (n.nodeRole !== "normal") continue;
    if (!["agent", "human", "collab"].includes(n.kind)) {
      errors.push(`Node ${n.key} must be an agent, human or collab node.`);
      continue;
    }
    if (sessions.length && !n.sessionKey && sessions.some((x2) => n.kind === "human" ? x2.kind === "human" : x2.kind === "agent" || x2.kind === "l1_owner"))
      errors.push(`Node ${n.key} has no session.`);
    if (n.sessionKey) {
      const sess = sessionByKey.get(String(n.sessionKey));
      if (!sess) errors.push(`Node ${n.key} references unknown session ${n.sessionKey}.`);
      else if (n.kind === "human" ? sess.kind !== "human" : sess.kind === "human") errors.push(`Node ${n.key} session ${n.sessionKey} kind mismatch.`);
    }
    const ak = n.assigneeKind || null;
    if (n.kind === "human") {
      const scope = String(input.scope || "workspace");
      if (ak !== "human" || !n.agentId && scope === "workspace") errors.push(`Human node ${n.key} needs a human assignee.`);
      else if (n.agentKind && n.agentKind !== "human") errors.push(`Node ${n.key} needs a matching human assignee.`);
    } else {
      if (ak !== "l1_owner") {
        if (ak !== "agent" || !n.agentId) errors.push(`Node ${n.key} needs an Agent assignee.`);
        else if (n.agentKind && n.agentKind !== "agent") errors.push(`Node ${n.key} needs a matching agent assignee.`);
      }
      if (!String(n.prompt || "").trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
    }
  }
  if (input.defaultL1Kind !== "agent") errors.push("Default L1 must be an Agent.");
  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners = nodes.map((n) => ({ label: `节点 ${n.key}`, raw: n.ownedSkillsJson ?? n.ownedSkills }));
  const seenAgents = /* @__PURE__ */ new Set();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({ label: `Agent ${n.agentName || n.agentId}`, raw: n.agentOwnedSkillsJson });
  }
  if (input.defaultL1OwnedSkillsJson !== void 0) {
    owners.push({ label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ""}`.trim(), raw: input.defaultL1OwnedSkillsJson });
  }
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills;
  const present = [];
  for (const o of owners) {
    if (o.raw == null) continue;
    const res = validateOwner(o.raw, { reservedNames, label: o.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: o.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}

// src/client/features/workflows/SessionManageModal.tsx
var sessionLabelOf = (s) => String(s?.name || s?.key || "");
function displayAgentForSession(s, draft, agents) {
  const resolved = resolveSessionAgent(s, draft, agents);
  if (resolved) return resolved;
  if (s?.kind === "l1_owner" || s?.key === "l1") {
    const l1 = l1OwnerOf(draft, agents);
    const id = String(draft?.defaultL1AgentId || "l1");
    return { id, name: id, displayName: l1.name || id, kind: "agent", avatarSeed: id, avatarColor: "#475569" };
  }
  if (s?.kind === "human") {
    const dn2 = String(s?.agentName || "").trim() || "Boss";
    return { id: "human", name: "human", displayName: dn2, kind: "human", avatarSeed: "g4t7w2h6", avatarColor: "#475569" };
  }
  const fallbackId = String(s?.agentId || s?.key || "");
  return { id: fallbackId, name: fallbackId, displayName: String(s?.agentName || fallbackId), kind: "agent", avatarSeed: fallbackId || "agent", avatarColor: "#475569" };
}
function sessionOrderOf(draft, agents) {
  const rank = (x2) => x2.kind === "l1_owner" ? 0 : x2.kind === "human" ? 1 : 2;
  return (a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.kind === "agent" && b.kind === "agent") {
      const aa = displayAgentForSession(a, draft, agents), ba = displayAgentForSession(b, draft, agents);
      const an2 = String(aa?.displayName || aa?.name || ""), bn = String(ba?.displayName || ba?.name || "");
      if (an2 !== bn) return an2.localeCompare(bn);
    }
    return String(a.key).localeCompare(String(b.key));
  };
}
function SessionAgentInline({ agent, size = 16, badge }) {
  const dn2 = agent ? agent.displayName || agent.name || "" : "";
  const slug = agent?.name || "";
  return /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-agent", title: slug ? `${dn2} (${slug})` : dn2 }, /* @__PURE__ */ import_react26.default.createElement(Avatar, { agent, size }), /* @__PURE__ */ import_react26.default.createElement("span", { className: "nm" }, dn2), slug ? /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-mono slug" }, slug) : null, badge || null);
}
function SessionName({ name, editable, onCommit }) {
  const [editing, setEditing] = (0, import_react26.useState)(false);
  const [val, setVal] = (0, import_react26.useState)(name);
  (0, import_react26.useEffect)(() => {
    setVal(name);
  }, [name]);
  if (!editable) return /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-session-name fixed" }, name);
  if (!editing) {
    return /* @__PURE__ */ import_react26.default.createElement("button", { type: "button", className: "pl-session-name", title: name, onClick: () => {
      setVal(name);
      setEditing(true);
    } }, name);
  }
  return /* @__PURE__ */ import_react26.default.createElement(
    "input",
    {
      className: "pl-session-name-input",
      value: val,
      autoFocus: true,
      "aria-label": name,
      onChange: (e) => setVal(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit(val.trim() || name);
          setEditing(false);
        }
        if (e.key === "Escape") {
          e.stopPropagation();
          setVal(name);
          setEditing(false);
        }
      },
      onBlur: () => {
        onCommit(val.trim() || name);
        setEditing(false);
      }
    }
  );
}
function SessionModelPicker({ value, options, disabled, onChange, ariaLabel }) {
  const [open, setOpen] = (0, import_react26.useState)(false);
  const [query, setQuery] = (0, import_react26.useState)("");
  const [active, setActive] = (0, import_react26.useState)(0);
  const [dropUp, setDropUp] = (0, import_react26.useState)(false);
  const [maxMenuH, setMaxMenuH] = (0, import_react26.useState)(220);
  const boxRef = (0, import_react26.useRef)(null);
  const currentVal = String(value || "").trim();
  (0, import_react26.useEffect)(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const MENU_H = 220, MENU_GAP = 8;
  const place = () => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect(), vh = window.innerHeight;
    let clipTop = 0, clipBottom = vh, el = box.parentElement;
    while (el) {
      const o = getComputedStyle(el), cy = o.overflowY;
      if (cy === "auto" || cy === "scroll" || cy === "hidden") {
        const cr2 = el.getBoundingClientRect();
        clipTop = Math.max(clipTop, cr2.top);
        clipBottom = Math.min(clipBottom, cr2.bottom);
        break;
      }
      el = el.parentElement;
    }
    const below = clipBottom - r.bottom - MENU_GAP, above = r.top - clipTop - MENU_GAP;
    const up = below < MENU_H && above > below;
    setDropUp(up);
    setMaxMenuH(Math.max(96, Math.min(MENU_H, up ? above : below)));
  };
  const inheritText = tr("workflows.sessionModelInherit");
  const q = query.trim().toLowerCase();
  const filtered = (0, import_react26.useMemo)(() => {
    const list = Array.isArray(options) ? options : [];
    const matched = q ? list.filter((o) => String(o.keywords || `${o.label} ${o.sub || ""} ${o.value}`).toLowerCase().includes(q)) : list;
    const inheritOpt = { value: "", label: inheritText, sub: "", group: "" };
    const showInherit = !q || inheritText.toLowerCase().includes(q) || "default".includes(q) || "inherit".includes(q);
    return (showInherit ? [inheritOpt, ...matched] : matched).slice(0, 80);
  }, [q, options, inheritText]);
  if (disabled) return /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-muted" }, "—");
  const commit = (raw) => {
    const next = formatModelOption(String(raw || "").trim());
    onChange(next);
    setOpen(false);
    setQuery("");
    setActive(0);
  };
  const openMenu = () => {
    place();
    setOpen(true);
    setQuery("");
    setActive(0);
  };
  const invalid = Boolean(currentVal) && !isProviderModel(currentVal);
  const displayValue = open ? query : currentVal ? formatModelOption(currentVal) : "";
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))];
  let prevGroup = null;
  return /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-model-picker", ref: boxRef }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-model-wrap" }, /* @__PURE__ */ import_react26.default.createElement(
    "input",
    {
      className: "pl-combo-input pl-session-model-input" + (invalid ? " invalid" : ""),
      value: displayValue,
      placeholder: currentVal ? formatModelOption(currentVal) : inheritText,
      "aria-label": ariaLabel || tr("workflows.sessionColModel"),
      onFocus: openMenu,
      onChange: (e) => {
        setQuery(e.target.value);
        if (!open) place();
        setOpen(true);
        setActive(0);
      },
      onKeyDown: (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (!open) place();
          setOpen(true);
          setActive((a) => Math.min(a + 1, Math.max(0, filtered.length - 1)));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (!open) place();
          setOpen(true);
          setActive((a) => Math.max(a - 1, 0));
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (open && current) commit(current.value);
          else if (q) commit(query);
        } else if (e.key === "Escape") {
          e.stopPropagation();
          setOpen(false);
          setQuery("");
        }
      },
      onClick: () => {
        if (!open) openMenu();
      }
    }
  ), currentVal ? /* @__PURE__ */ import_react26.default.createElement(
    "button",
    {
      type: "button",
      className: "pl-session-model-clear",
      "aria-label": tr("workflows.sessionModelClear"),
      title: tr("workflows.sessionModelClear"),
      onClick: () => commit("")
    },
    "×"
  ) : null), invalid ? /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-fk-error" }, tr("workflows.sessionModelInvalid")) : null, open ? /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-combo-menu" + (dropUp ? " up" : ""), role: "listbox", style: { maxHeight: maxMenuH } }, filtered.length ? filtered.map((o, i) => {
    const g = o.group || null;
    const head = g && g !== prevGroup ? /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-combo-group", role: "presentation" }, g) : null;
    prevGroup = g;
    const selected = o.value === currentVal;
    return /* @__PURE__ */ import_react26.default.createElement(import_react26.default.Fragment, { key: `${o.value || "__inherit"}-${i}` }, head, /* @__PURE__ */ import_react26.default.createElement(
      "button",
      {
        type: "button",
        role: "option",
        "aria-selected": selected,
        className: "pl-combo-option" + (i === active ? " on" : ""),
        onMouseEnter: () => setActive(i),
        onClick: () => commit(o.value)
      },
      /* @__PURE__ */ import_react26.default.createElement("span", { className: "t" }, o.label),
      o.sub ? /* @__PURE__ */ import_react26.default.createElement("span", { className: "s pl-mono" }, o.sub) : null
    ));
  }) : q ? /* @__PURE__ */ import_react26.default.createElement("button", { type: "button", className: "pl-combo-option", onClick: () => commit(query) }, tr("agents.addToken", { v: query.trim() })) : /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-combo-empty" }, tr("empty.noMatchItems"))) : null);
}
function SessionManageModal({ draft, agents, catalog, renameSession, removeSession, setSessionModel, onClose }) {
  const list = agents || [];
  const sessions = draft?.sessions || [];
  const order = (0, import_react26.useMemo)(() => sessionOrderOf(draft, list), [draft, list]);
  const modelOptions = (0, import_react26.useMemo)(() => catalogModelOptions(catalog), [catalog]);
  const usageOf2 = (key) => (draft?.nodes || []).filter((n) => n.sessionKey === key).length;
  return /* @__PURE__ */ import_react26.default.createElement(Modal, { onClose, label: tr("workflows.manageSessionsTitle"), scope: true, wide: true }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-modal-col pl-session-modal" }, /* @__PURE__ */ import_react26.default.createElement("h2", null, tr("workflows.manageSessionsTitle")), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-modal-body pl-session-modal-body" }, /* @__PURE__ */ import_react26.default.createElement("p", { className: "pl-ws-desc", style: { marginTop: 0 } }, tr("workflows.manageSessionsDesc")), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-modal-list", role: "list", "aria-label": tr("workflows.manageSessionsTitle") }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-modal-head", role: "presentation" }, /* @__PURE__ */ import_react26.default.createElement("span", null, tr("workflows.sessionColSession")), /* @__PURE__ */ import_react26.default.createElement("span", null, tr("workflows.sessionColAgent")), /* @__PURE__ */ import_react26.default.createElement("span", null, tr("workflows.sessionColModel")), /* @__PURE__ */ import_react26.default.createElement("span", null, tr("workflows.sessionColActions"))), [...sessions].sort(order).map((s) => {
    const used = usageOf2(s.key);
    const fixed = s.kind === "l1_owner" || s.key === "l1";
    const isHuman = s.kind === "human";
    const agent = displayAgentForSession(s, draft, list);
    return /* @__PURE__ */ import_react26.default.createElement("div", { key: s.key, className: "pl-session-modal-row", role: "listitem", "data-session-manage": s.key }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-modal-name" }, /* @__PURE__ */ import_react26.default.createElement(SessionName, { name: sessionLabelOf(s), editable: true, onCommit: (v) => renameSession(s.key, v) })), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-modal-agent" }, /* @__PURE__ */ import_react26.default.createElement(SessionAgentInline, { agent, size: 18, badge: fixed ? /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-badge L1" }, "L1") : null })), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-modal-model" }, /* @__PURE__ */ import_react26.default.createElement(
      SessionModelPicker,
      {
        value: s.model || "",
        options: modelOptions,
        disabled: isHuman,
        ariaLabel: `${sessionLabelOf(s)} ${tr("workflows.sessionColModel")}`,
        onChange: (m) => setSessionModel(s.key, m)
      }
    )), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-session-modal-actions" }, /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-session-used" }, tr("workflows.sessionUsedBy", { n: used })), /* @__PURE__ */ import_react26.default.createElement(
      "button",
      {
        type: "button",
        className: "pl-mini danger",
        disabled: fixed || used > 0,
        title: fixed ? tr("workflows.sessionL1Fixed") : used > 0 ? tr("workflows.sessionDeleteBlocked", { n: used }) : tr("common.delete"),
        onClick: () => removeSession(s.key),
        "aria-label": tr("common.delete")
      },
      tr("common.delete")
    )));
  }))), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react26.default.createElement("button", { type: "button", className: "pl-button primary", onClick: onClose }, tr("common.close")))));
}

// src/client/features/tasks/NewTaskDialog.tsx
function buildDefaultSessionModels(g) {
  const list = g?.publishedSessions ?? g?.sessions ?? [];
  const out = {};
  for (const s of list) {
    if (!s?.key || s.kind === "human") continue;
    out[String(s.key)] = String(s.model || "").trim();
  }
  return out;
}
function NewTaskDialog({ published, agents, sessionId, busy, onClose, onCreate, onGoWorkflows }) {
  const own = (0, import_react27.useMemo)(() => (published || []).filter((g) => !String(g?.id || "").startsWith("shared:")), [published]);
  const [step, setStep] = (0, import_react27.useState)(1);
  const [form, setForm] = (0, import_react27.useState)({ graphId: own[0]?.id || "", title: "", priority: "2", module: "", cycle: "", description: "" });
  const [error, setError] = (0, import_react27.useState)(null);
  const [catalog, setCatalog] = (0, import_react27.useState)({ providers: [], skills: [] });
  const [sessionModels, setSessionModels] = (0, import_react27.useState)(() => buildDefaultSessionModels(own[0]));
  const loadedGraphIdRef = (0, import_react27.useRef)(own[0]?.id || "");
  (0, import_react27.useEffect)(() => {
    let alive = true;
    fetchCatalog(sessionId).then((d) => {
      if (alive && d) setCatalog(d);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [sessionId]);
  (0, import_react27.useEffect)(() => {
    if (!form.graphId && own[0]?.id) setForm((f) => ({ ...f, graphId: own[0].id }));
  }, [own, form.graphId]);
  const selectedGraph = (0, import_react27.useMemo)(() => own.find((g) => g.id === form.graphId) || null, [own, form.graphId]);
  const pubView = (0, import_react27.useMemo)(() => {
    if (!selectedGraph) return null;
    return {
      ...selectedGraph,
      defaultL1AgentId: selectedGraph.publishedDefaultL1AgentId ?? selectedGraph.defaultL1AgentId,
      defaultL1Name: selectedGraph.publishedDefaultL1Name ?? selectedGraph.defaultL1Name,
      sessions: selectedGraph.publishedSessions ?? selectedGraph.sessions ?? []
    };
  }, [selectedGraph]);
  (0, import_react27.useEffect)(() => {
    const gid = form.graphId || "";
    if (gid === loadedGraphIdRef.current) return;
    loadedGraphIdRef.current = gid;
    setSessionModels(buildDefaultSessionModels(selectedGraph));
  }, [form.graphId, selectedGraph]);
  const agentList = agents || [];
  const orderedSessions = (0, import_react27.useMemo)(() => {
    if (!pubView) return [];
    return [...pubView.sessions || []].sort(sessionOrderOf(pubView, agentList));
  }, [pubView, agentList]);
  const modelOptions = (0, import_react27.useMemo)(() => catalogModelOptions(catalog), [catalog]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const goNext = () => {
    if (!form.title.trim()) {
      setError(tr("validation.requiredField", { field: tr("tasks.titleField") }));
      return;
    }
    if (!form.graphId || !selectedGraph) {
      setError(tr("validation.requiredField", { field: tr("tasks.workflowField") }));
      return;
    }
    if (!form.description.trim()) {
      setError(tr("validation.requiredField", { field: tr("tasks.descLabel") }));
      return;
    }
    setError(null);
    setStep(2);
  };
  const goPrev = () => {
    setError(null);
    setStep(1);
  };
  const submit = async () => {
    if (!form.title.trim()) {
      setError(tr("validation.requiredField", { field: tr("tasks.titleField") }));
      setStep(1);
      return;
    }
    if (!form.description.trim()) {
      setError(tr("validation.requiredField", { field: tr("tasks.descLabel") }));
      setStep(1);
      return;
    }
    const cleaned = {};
    for (const s of orderedSessions) {
      if (!s?.key || s.kind === "human") continue;
      const m = String(sessionModels[s.key] ?? "").trim();
      if (m && !isProviderModel(m)) {
        setError(tr("tasks.wizard.invalidModel"));
        return;
      }
      cleaned[String(s.key)] = m;
    }
    setError(null);
    const r = await onCreate({
      ...form,
      title: form.title.trim(),
      module: form.module.trim(),
      cycle: form.cycle.trim(),
      sessionModels: cleaned
    });
    if (r && r.ok === false) setError(errText(r.error, r.code));
  };
  const graphTitle = selectedGraph ? selectedGraph.publishedVersion != null ? `${selectedGraph.name} v${selectedGraph.publishedVersion}` : selectedGraph.name : "";
  const actions = (lbl, onPrimary, disabled, left) => /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-actions" }, left || null, left ? /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-spacer" }) : null, /* @__PURE__ */ import_react27.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react27.default.createElement("button", { type: "button", className: "pl-button primary", disabled, onClick: onPrimary }, tr(lbl)));
  return /* @__PURE__ */ import_react27.default.createElement(Modal, { onClose, label: tr("tasks.newTask"), wide: step === 2 }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-modal-col pl-newtask-wizard" }, /* @__PURE__ */ import_react27.default.createElement("h2", null, tr("tasks.newTask")), own.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wizard-steps", role: "list", "aria-label": tr("tasks.newTask") }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wizard-step" + (step === 1 ? " active" : " done"), role: "listitem", "aria-current": step === 1 ? "step" : void 0 }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "num" }, "1"), /* @__PURE__ */ import_react27.default.createElement("span", { className: "lbl" }, tr("tasks.wizard.stepBasic"))), /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-wizard-sep", "aria-hidden": "true" }), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wizard-step" + (step === 2 ? " active" : ""), role: "listitem", "aria-current": step === 2 ? "step" : void 0 }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "num" }, "2"), /* @__PURE__ */ import_react27.default.createElement("span", { className: "lbl" }, tr("tasks.wizard.stepModels")))) : null, !own.length ? /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-note" }, tr("tasks.newTaskBlocked")), actions("tasks.goWorkflows", () => onGoWorkflows())) : step === 1 ? /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement(Field, { id: "pl-newtask-title", label: tr("tasks.titleRequired") }, /* @__PURE__ */ import_react27.default.createElement("input", { id: "pl-newtask-title", className: "pl-input", value: form.title, placeholder: tr("tasks.titlePlaceholder"), "aria-required": "true", onChange: set("title") })), /* @__PURE__ */ import_react27.default.createElement(Field, { id: "pl-newtask-graph", label: tr("tasks.workflowField") }, /* @__PURE__ */ import_react27.default.createElement("select", { id: "pl-newtask-graph", className: "pl-select", value: form.graphId, onChange: set("graphId") }, /* @__PURE__ */ import_react27.default.createElement("optgroup", { label: tr("workflows.srcOwn") }, own.map((g) => /* @__PURE__ */ import_react27.default.createElement("option", { key: g.id, value: g.id }, g.publishedVersion != null ? `${g.name} v${g.publishedVersion}` : g.name))))), /* @__PURE__ */ import_react27.default.createElement(Field, { id: "pl-newtask-priority", label: tr("tasks.priorityField") }, /* @__PURE__ */ import_react27.default.createElement(
    "div",
    {
      className: "pl-pri-pick",
      role: "radiogroup",
      "aria-label": tr("tasks.priorityField"),
      onKeyDown: (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        const cur = Number(form.priority), next = (cur + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? 4 : 1)) % 5;
        setForm((f) => ({ ...f, priority: String(next) }));
        e.currentTarget.querySelector(`[data-pri="${next}"]`)?.focus();
      }
    },
    [0, 1, 2, 3, 4].map((pr2) => /* @__PURE__ */ import_react27.default.createElement(
      "button",
      {
        key: pr2,
        type: "button",
        role: "radio",
        "aria-checked": form.priority === String(pr2),
        "data-pri": pr2,
        tabIndex: form.priority === String(pr2) ? 0 : -1,
        className: "pl-pri-pick-opt pl-pri p" + pr2,
        onClick: () => setForm((f) => ({ ...f, priority: String(pr2) }))
      },
      priorityLabel(pr2)
    ))
  )), /* @__PURE__ */ import_react27.default.createElement(Field, { id: "pl-newtask-module", label: tr("tasks.detail.moduleLabel") }, /* @__PURE__ */ import_react27.default.createElement("input", { id: "pl-newtask-module", className: "pl-input", maxLength: 100, value: form.module, onChange: set("module") })), /* @__PURE__ */ import_react27.default.createElement(Field, { id: "pl-newtask-cycle", label: tr("tasks.cycleField") }, /* @__PURE__ */ import_react27.default.createElement("input", { id: "pl-newtask-cycle", className: "pl-input", value: form.cycle, placeholder: tr("tasks.cyclePlaceholder"), onChange: set("cycle") })), /* @__PURE__ */ import_react27.default.createElement(Field, { id: "pl-newtask-desc", label: tr("tasks.descField") }, /* @__PURE__ */ import_react27.default.createElement("textarea", { id: "pl-newtask-desc", className: "pl-textarea", value: form.description, placeholder: tr("tasks.descPlaceholder"), "aria-required": "true", onChange: set("description") })), error ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-error", style: { marginBottom: 10 } }, error) : null, actions("tasks.wizard.next", goNext, busy)) : /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-modal-body pl-newtask-models-body" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-wf-bar" }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "wf" }, graphTitle), /* @__PURE__ */ import_react27.default.createElement("span", { className: "hint" }, tr("tasks.wizard.modelsDesc"))), orderedSessions.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-models-list", role: "list", "aria-label": tr("tasks.wizard.stepModels") }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-models-head", role: "presentation" }, /* @__PURE__ */ import_react27.default.createElement("span", null, tr("workflows.sessionColSession")), /* @__PURE__ */ import_react27.default.createElement("span", null, tr("workflows.sessionColAgent")), /* @__PURE__ */ import_react27.default.createElement("span", null, tr("workflows.sessionColModel"))), orderedSessions.map((s) => {
    const fixed = s.kind === "l1_owner" || s.key === "l1";
    const isHuman = s.kind === "human";
    const agent = displayAgentForSession(s, pubView, agentList);
    return /* @__PURE__ */ import_react27.default.createElement("div", { key: s.key, className: "pl-newtask-models-row", role: "listitem", "data-wizard-session": s.key }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-models-name", title: sessionLabelOf(s) }, sessionLabelOf(s)), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-models-agent" }, /* @__PURE__ */ import_react27.default.createElement(SessionAgentInline, { agent, size: 18, badge: fixed ? /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-badge L1" }, "L1") : null })), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-models-picker" }, /* @__PURE__ */ import_react27.default.createElement(
      SessionModelPicker,
      {
        value: sessionModels[s.key] ?? "",
        options: modelOptions,
        disabled: isHuman,
        ariaLabel: `${sessionLabelOf(s)} ${tr("workflows.sessionColModel")}`,
        onChange: (m) => {
          setError(null);
          setSessionModels((prev) => ({ ...prev, [s.key]: m }));
        }
      }
    )));
  })) : /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-newtask-note" }, tr("tasks.wizard.emptySessions"))), error ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-error", style: { marginTop: 10 } }, error) : null, actions("common.create", submit, busy, /* @__PURE__ */ import_react27.default.createElement("button", { type: "button", className: "pl-button", disabled: busy, onClick: goPrev }, tr("tasks.wizard.prev"))))));
}

// src/client/features/gate/DecisionPanel.tsx
var import_react28 = __toESM(require_react(), 1);

// src/shared/ask-batch.ts
var ASK_LETTERS = "ABCDEFGH";

// src/client/features/gate/DecisionPanel.tsx
var isStepDone = (st2) => st2 === "done" || st2 === "completed";
var OptionRow = ({ label, desc, on: on2, onClick, multi = false, letter, recommended = false }) => /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-opt" + (on2 ? " on" : "") + (multi ? " multi" : ""), ...pressable(onClick, { role: multi ? "checkbox" : "radio", "aria-checked": on2 }) }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "dot" }), /* @__PURE__ */ import_react28.default.createElement("span", { className: "tx" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "l" }, letter ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-letter" }, letter) : null, label, recommended ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "rec" }, tr("dp.recommended")) : null), desc ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "d" }, desc) : null));
var answered = (d) => Boolean(d && (d.selected.length || d.text.trim()));
function DecisionPanel({ state, sessionId }) {
  useLang();
  const answeredElsewhere = (code) => {
    if (code !== "ask/answered") return false;
    refreshLoadedScopes();
    setDone(tr("dp.batchAnsweredElsewhere"));
    return true;
  };
  const panelRef = (0, import_react28.useRef)(null), anchorRef = (0, import_react28.useRef)(null), [target, setTarget] = (0, import_react28.useState)(null), [choice, setChoice] = (0, import_react28.useState)("approve"), [dest, setDest] = (0, import_react28.useState)(null);
  const [comment, setComment] = (0, import_react28.useState)(""), [step, setStep] = (0, import_react28.useState)(0), [drafts, setDrafts] = (0, import_react28.useState)({});
  const [busy, setBusy] = (0, import_react28.useState)(false), [error, setError] = (0, import_react28.useState)(null), [done, setDone] = (0, import_react28.useState)(null);
  const [confirmIgnore, setConfirmIgnore] = (0, import_react28.useState)(false), [ignored, setIgnored] = (0, import_react28.useState)(false);
  (0, import_react28.useEffect)(() => decisionBus.subscribe((t) => {
    if (!isInVisiblePlRoot(anchorRef.current)) return false;
    setTarget(t);
    setChoice(t?.kind === "blocked" ? "resume" : "approve");
    setDest(null);
    setComment("");
    setStep(0);
    setDrafts({});
    setError(null);
    setDone(null);
    setConfirmIgnore(false);
    setIgnored(false);
    return true;
  }), []);
  const busyRef = (0, import_react28.useRef)(busy);
  busyRef.current = busy;
  const close = (0, import_react28.useCallback)(() => {
    if (!busyRef.current) setTarget(null);
  }, []);
  useDialogFocus(panelRef, close, !!target);
  const anchor = /* @__PURE__ */ import_react28.default.createElement("span", { ref: anchorRef, "aria-hidden": "true", style: { display: "none" } });
  if (!target) return anchor;
  const isGate = target.kind === "gate", isBatch = target.kind === "askBatch", isBlocked = target.kind === "blocked";
  const task = (state?.tasks || []).find((t) => t.id === target.taskId) || null;
  const node = (isGate || isBlocked) && task ? (task.nodes || []).find((n) => n.id === target.nodeId) : null;
  const RESOLVE_ACTIONS = [
    { id: "resume", label: "dp.resolveResume", desc: "dp.resolveResumeDesc" },
    { id: "respawn", label: "dp.resolveRespawn", desc: "dp.resolveRespawnDesc" },
    { id: "reassign", label: "dp.resolveReassign", desc: "dp.resolveReassignDesc" },
    { id: "skip", label: "dp.resolveSkip", desc: "dp.resolveSkipDesc" },
    { id: "terminate", label: "dp.resolveTerminate", desc: "dp.resolveTerminateDesc" }
  ];
  const agentName = (id) => (state?.agents || []).find((a) => a.id === id)?.displayName || (state?.agents || []).find((a) => a.id === id)?.name || id;
  const reassignable = isBlocked && task ? (task.instances || []).filter((i) => i.kind === "L2" && i.agentId && i.agentId !== node?.assigneeAgentId).map((i) => ({ agentId: i.agentId, name: agentName(i.agentId) })) : [];
  const batch = isBatch ? (state?.asks || []).filter((m) => m.batchId === target.batchId && m.status !== "answered").sort((a, b) => (a.seq || 0) - (b.seq || 0)) : [];
  const cur = batch[step] || batch[0] || null, curDraft = cur ? drafts[cur.id] || { selected: [], text: "" } : { selected: [], text: "" };
  const targets = isGate && task ? (task.edges || []).filter((e) => e.kind === "rework" && e.fromId === target.nodeId).map((e) => ({ nodeId: e.toId, name: (task.nodes || []).find((n) => n.id === e.toId)?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 })) : [];
  const steps = isGate && task ? (task.nodes || []).filter((n) => n.nodeRole !== "start" && n.nodeRole !== "end") : [];
  const history = isGate && task ? [...task.decisions || []].reverse() : [];
  const togglePick = (id, label, multi) => setDrafts((p) => {
    const d = p[id] || { selected: [], text: "" };
    return { ...p, [id]: { ...d, selected: multi ? d.selected.includes(label) ? d.selected.filter((x2) => x2 !== label) : [...d.selected, label] : [label] } };
  });
  const setText = (id, text2) => setDrafts((p) => ({ ...p, [id]: { selected: p[id]?.selected || [], text: text2 } }));
  const submit = async () => {
    if (busy) return;
    let payload, type;
    if (isBlocked) {
      if (choice === "reassign" && !dest) {
        setError(tr("dp.pickAgent"));
        return;
      }
      type = "node.resolveBlocked";
      payload = { taskId: target.taskId, nodeId: target.nodeId, action: choice, ...choice === "reassign" ? { agentId: dest } : {}, ...comment.trim() ? { note: comment.trim() } : {} };
    } else if (isGate) {
      if (choice === "rework") {
        if (!targets.length) {
          setError(tr("dp.noTarget"));
          return;
        }
        if (!comment.trim()) {
          setError(tr("dp.commentNeed"));
          return;
        }
      }
      type = "task.gate";
      payload = { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...choice === "rework" ? { targetNodeId: dest || targets[0]?.nodeId } : {}, ...comment.trim() ? { note: comment.trim() } : {} };
    } else {
      if (!batch.length) {
        setError(tr("dp.gone"));
        return;
      }
      const miss = batch.findIndex((m) => !answered(drafts[m.id]));
      if (miss >= 0) {
        setStep(miss);
        setError(tr("dp.batchAnswerNeed", { n: batch[miss].seq || miss + 1 }));
        return;
      }
      type = "ask.batchAnswer";
      payload = { batchId: target.batchId, answers: batch.map((m) => ({ messageId: m.id, selected: drafts[m.id]?.selected || [], text: drafts[m.id]?.text || "" })) };
    }
    setBusy(true);
    setError(null);
    const r = await postAction("workspace", type, payload, sessionId);
    setBusy(false);
    if (!r.ok) {
      if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code));
      return;
    }
    setDone(isGate ? choice : String(r.data?.result?.receipt || tr("inbox.answered")));
  };
  const ignore = async () => {
    if (busy || !isBatch) return;
    setBusy(true);
    setError(null);
    const r = await postAction("workspace", "ask.ignore", { batchId: target.batchId, note: comment.trim() || tr("inbox.ignoredNote") }, sessionId);
    setBusy(false);
    if (!r.ok) {
      if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code));
      return;
    }
    setIgnored(true);
    setDone(String(r.data?.result?.ignored ?? batch.length));
  };
  const delivered = (task?.events || []).find((e) => e?.nodeId === target.nodeId && ["node.collab-wait", "node.complete"].includes(e.type) && String(e?.payload?.evidence || "").trim());
  const verdict = String(task?.note?.verdict || delivered?.payload?.evidence || node?.prompt || "").trim(), title = tr(isBlocked ? "dp.blockedTitle" : isGate ? "dp.gateTitle" : "dp.askTitle");
  const submitLabel = isBlocked ? busy ? tr("dp.working") : done ? tr("dp.resolved") : tr("dp.resolveSubmit") : isGate ? busy ? tr("dp.working") : done ? tr("dp.decided") : choice === "approve" ? tr("dp.submitDecision") : choice === "rework" ? tr("dp.submitRework") : tr("gate.abort") : busy ? tr("dp.working") : tr("dp.submitBatch");
  const last = step >= batch.length - 1;
  const footer = /* @__PURE__ */ import_react28.default.createElement(import_react28.default.Fragment, null, error ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-error", role: "alert" }, error) : null, done ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-done" }, isBlocked ? tr("dp.resolved") : isGate ? tr("dp.decided") : tr("dp.batchDone", { name: cur?.batchFromName || cur?.fromName || "Agent", receipt: done })) : null, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bar" }, isBatch && !done && !confirmIgnore ? /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button ghost danger", onClick: () => setConfirmIgnore(true), disabled: busy, title: tr("inbox.ignoreTip") }, tr("inbox.ignore")) : null, /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button ghost", onClick: close, disabled: busy }, tr("dp.later")), !isGate && step > 0 ? /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button", onClick: () => setStep((s) => s - 1), disabled: busy }, tr("dp.prev")) : null, !isGate && !last ? /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button primary", onClick: () => setStep((s) => s + 1), disabled: busy }, tr("dp.next")) : null, /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button primary" + (isGate && choice === "rework" || isBlocked && (choice === "skip" || choice === "terminate") ? " warn" : ""), onClick: submit, disabled: busy || !!done || isBatch && !last || isBlocked && choice === "reassign" && !reassignable.length }, submitLabel)));
  return /* @__PURE__ */ import_react28.default.createElement(import_react28.default.Fragment, null, anchor, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-modal pl-modal-dp", onClick: close, role: "presentation" }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-panel" + (isGate ? " wide" : ""), ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": title }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-head" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-title" }, title), task ? /* @__PURE__ */ import_react28.default.createElement(import_react28.default.Fragment, null, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-id" }, task.displayId), /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-sub" }, task.title)) : null, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button ghost", onClick: close, "aria-label": tr("dp.close") }, "✕")), done ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-done" }, isBlocked ? tr("dp.resolved") : ignored ? tr("dp.ignoredDone", { name: target.fromName || cur?.batchFromName || cur?.fromName || "Agent", n: done }) : isGate ? tr("dp.decided") : tr("dp.batchDone", { name: target.fromName || cur?.batchFromName || cur?.fromName || "Agent", receipt: done })), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bar" }, /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button primary", onClick: close }, tr("dp.close")))) : confirmIgnore && isBatch ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.ignoreConfirmTitle")), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-qdetail pre" }, tr("dp.ignoreConfirmBody", { name: target.fromName || cur?.batchFromName || cur?.fromName || "Agent", n: batch.length }))), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-opt static", role: "presentation" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "tx" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "l" }, tr("dp.ignoreNoteLabel", { name: target.fromName || cur?.batchFromName || cur?.fromName || "Agent" })))), /* @__PURE__ */ import_react28.default.createElement("textarea", { className: "pl-dp-text", rows: 2, value: comment, placeholder: tr("dp.resolveNote"), disabled: busy, onChange: (e) => setComment(e.target.value) }), error ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-error", role: "alert" }, error) : null, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bar" }, /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button ghost", onClick: () => {
    setConfirmIgnore(false);
    setError(null);
  }, disabled: busy }, tr("dp.ignoreCancel")), /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button warn", onClick: ignore, disabled: busy }, busy ? tr("dp.working") : tr("dp.ignoreConfirm")))) : (isGate || isBlocked) && (!task || !node) || isBatch && !batch.length ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, tr("dp.gone"), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bar" }, /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button", onClick: close }, tr("dp.close")))) : isBlocked ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, node.status !== "blocked" ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-q" }, tr("dp.resolveGone"))) : /* @__PURE__ */ import_react28.default.createElement(import_react28.default.Fragment, null, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-q" }, node.name), /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-qdetail" }, target.reason || tr("inbox.blockedGeneric"))), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-meta" }, node.assigneeName ? tr("inbox.blockedBy", { name: node.assigneeName }) : null), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.yourDecision")), RESOLVE_ACTIONS.map((a) => /* @__PURE__ */ import_react28.default.createElement(import_react28.default.Fragment, { key: a.id }, /* @__PURE__ */ import_react28.default.createElement(OptionRow, { label: tr(a.label), desc: a.id === "reassign" && !reassignable.length ? tr("dp.noReassignable") : tr(a.desc), on: choice === a.id, onClick: () => {
    setChoice(a.id);
    setDest(a.id === "reassign" ? reassignable[0]?.agentId || null : null);
  } }), a.id === "reassign" && choice === "reassign" && reassignable.length ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-dest" }, tr("dp.pickAgent"), reassignable.map((s) => /* @__PURE__ */ import_react28.default.createElement("button", { key: s.agentId, className: "pl-button sm" + (dest === s.agentId ? " primary" : ""), onClick: () => setDest(s.agentId) }, s.name))) : null)), /* @__PURE__ */ import_react28.default.createElement("textarea", { className: "pl-dp-text", rows: 2, value: comment, placeholder: tr("dp.resolveNote"), disabled: busy || !!done, onChange: (e) => setComment(e.target.value) }), footer)) : isGate ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-flow" }, steps.map((s, i) => /* @__PURE__ */ import_react28.default.createElement(import_react28.default.Fragment, { key: s.id }, i ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "ln" + (isStepDone(s.status) ? " done" : "") }) : null, /* @__PURE__ */ import_react28.default.createElement("span", { className: "st" + (isStepDone(s.status) ? " done" : "") + (s.id === node?.id ? " cur" : "") }, /* @__PURE__ */ import_react28.default.createElement("i", null), s.name)))), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-grid" }, /* @__PURE__ */ import_react28.default.createElement("div", null, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.verdict")), verdict ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-verdict" + (task?.note?.verdict ? "" : " pre") }, verdict) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-note" }, tr("dp.verdictEmpty")), node?.prompt && verdict ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-check" }, tr("dp.check"), " · ", String(node.prompt)) : null, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-links" }, task.note?.report ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-chip" }, tr("dp.report"), " · ", String(task.note.report)) : null, ["requirements", "spec", "worktree"].map((k) => task.note?.[k] ? /* @__PURE__ */ import_react28.default.createElement("span", { key: k, className: "pl-chip" }, tr(k === "worktree" ? "dp.branch" : "dp." + k)) : null))), /* @__PURE__ */ import_react28.default.createElement("div", null, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.yourDecision")), /* @__PURE__ */ import_react28.default.createElement(OptionRow, { label: tr("gate.approve"), desc: tr("dp.approveDesc"), on: choice === "approve", onClick: () => setChoice("approve") }), /* @__PURE__ */ import_react28.default.createElement(OptionRow, { label: tr("gate.rework"), desc: targets.length ? tr("dp.reworkDesc", { max: targets[0].max }) : tr("dp.noTarget"), on: choice === "rework", onClick: () => {
    setChoice("rework");
    setDest(targets[0]?.nodeId || null);
  } }), choice === "rework" && targets.length > 1 ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-dest" }, tr("dp.pickTarget"), targets.map((t) => /* @__PURE__ */ import_react28.default.createElement("button", { key: t.nodeId, className: "pl-button sm" + (dest === t.nodeId ? " primary" : ""), onClick: () => setDest(t.nodeId) }, t.name))) : null, choice === "rework" && targets.length === 1 ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-dest one" }, "→ ", targets[0].name, " ", tr("dp.reworkCount", { n: targets[0].used, max: targets[0].max })) : null, /* @__PURE__ */ import_react28.default.createElement(OptionRow, { label: tr("gate.abort"), desc: tr("dp.abortDesc"), on: choice === "abort", onClick: () => setChoice("abort") }), choice === "rework" ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.reworkComment")) : null, /* @__PURE__ */ import_react28.default.createElement("textarea", { className: "pl-dp-text", rows: 3, value: comment, placeholder: tr("dp.reworkPlaceholder"), disabled: busy, onChange: (e) => setComment(e.target.value) }), footer, history.length ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-history" }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.history")), history.map((e, i) => /* @__PURE__ */ import_react28.default.createElement("div", { key: i, className: "h" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-chip" }, clockOf(e.createdAt)), /* @__PURE__ */ import_react28.default.createElement("span", null, EVENT_LABEL[e.type] ? tr(EVENT_LABEL[e.type]) : String(e.type || "")), e.note ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "note" }, String(e.note).slice(0, 80)) : null))) : null))) : cur ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-meta" }, tr("dp.askedBy", { name: cur.batchFromName || cur.fromName || "Agent" }), cur.batchNodeName || cur.nodeName ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-chip" }, cur.batchNodeName || cur.nodeName) : null, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-chip" }, cur.batchLabel), cur.status === "expired" ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-chip" }, tr("inbox.expired")) : null), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-step" }, tr("dp.batchStep", { n: cur.seq || step + 1, total: batch.length })), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-q" }, String(cur.question || "")), cur.detail ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-dp-qdetail" }, String(cur.detail)) : null), (cur.options || []).length ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-sec" }, tr(cur.multi ? "dp.pickMulti" : "dp.pick")) : null, (cur.options || []).map((o, i) => /* @__PURE__ */ import_react28.default.createElement(OptionRow, { key: "o" + i, label: o.label, desc: o.description, recommended: o.recommended, multi: !!cur.multi, letter: ASK_LETTERS[i], on: curDraft.selected.includes(o.label), onClick: () => togglePick(cur.id, o.label, !!cur.multi) })), /* @__PURE__ */ import_react28.default.createElement("textarea", { className: "pl-dp-text", rows: 3, value: curDraft.text, placeholder: tr("dp.freeTextAsk"), disabled: busy || !!done, onChange: (e) => setText(cur.id, e.target.value) }), footer) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-body" }, tr("dp.gone"), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-dp-bar" }, /* @__PURE__ */ import_react28.default.createElement("button", { className: "pl-button", onClick: close }, tr("dp.close")))))));
}

// src/client/features/settings/WorkspaceSettingsPage.tsx
var import_react30 = __toESM(require_react(), 1);

// src/client/components/PromptEditor.tsx
var import_react29 = __toESM(require_react(), 1);

// src/shared/diff-lines.ts
var DIFF_MAX_LINES = 2e3;
function diffLines(aText, bText) {
  const a = String(aText ?? "").split("\n");
  const b = String(bText ?? "").split("\n");
  const left = [], right = [];
  let added = 0, removed = 0, coarse = false, start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: "equal" });
    right.push({ text: b[start], kind: "equal" });
    start++;
  }
  let endA = a.length - 1, endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA + 1), midB = b.slice(start, endB + 1);
  const n = midA.length, m = midB.length;
  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2--) {
      for (let j3 = m - 1; j3 >= 0; j3--) {
        dp[i2][j3] = midA[i2] === midB[j3] ? dp[i2 + 1][j3 + 1] + 1 : Math.max(dp[i2 + 1][j3], dp[i2][j3 + 1]);
      }
    }
    let i = 0, j2 = 0;
    while (i < n || j2 < m) {
      if (i < n && j2 < m && midA[i] === midB[j2]) {
        left.push({ text: midA[i++], kind: "equal" });
        right.push({ text: midB[j2++], kind: "equal" });
      } else if (i < n && (j2 >= m || dp[i + 1][j2] >= dp[i][j2 + 1])) {
        left.push({ text: midA[i++], kind: "del" });
        removed++;
      } else {
        right.push({ text: midB[j2++], kind: "add" });
        added++;
      }
    }
  } else if (n > 0 || m > 0) {
    coarse = n + m > DIFF_MAX_LINES;
    for (const text2 of midA) {
      left.push({ text: text2, kind: "del" });
      removed++;
    }
    for (const text2 of midB) {
      right.push({ text: text2, kind: "add" });
      added++;
    }
  }
  for (let k = endA + 1; k < a.length; k++) left.push({ text: a[k], kind: "equal" });
  for (let k = endB + 1; k < b.length; k++) right.push({ text: b[k], kind: "equal" });
  return { left, right, added, removed, coarse };
}

// src/client/components/PromptEditor.tsx
function PromptEditorDialog({ title, original, value, onApply, onClose }) {
  const panelRef = (0, import_react29.useRef)(null), inputRef = (0, import_react29.useRef)(null);
  const maskRef = (0, import_react29.useRef)(null), backdropRef = (0, import_react29.useRef)(null);
  const [draft, setDraft] = (0, import_react29.useState)(value);
  const rect = useScopeRect(maskRef, promptScopeRect, ".pl-root, .pl-ov-scope, .pl-modal-scope, .pl-wf-editor.fs");
  useDialogFocus(panelRef, onClose);
  const applyNow = () => {
    onApply(draft);
    onClose();
  };
  const diff = (0, import_react29.useMemo)(() => diffLines(original, draft), [original, draft]);
  const syncBackdrop = (e) => {
    if (backdropRef.current) backdropRef.current.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`;
  };
  return /* @__PURE__ */ import_react29.default.createElement("div", { ref: maskRef, className: "pl-pe-mask", style: scopedStyle(rect), onClick: onClose, role: "presentation" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-panel", ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": title }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-head" }, /* @__PURE__ */ import_react29.default.createElement("h2", null, title), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-head-acts" }, /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-muted pl-mono pl-pe-diffstat" }, tr("prompt.diffSummary", { added: diff.added, removed: diff.removed })), /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-muted pl-mono" }, tr("prompt.chars", { used: [...draft].length })), /* @__PURE__ */ import_react29.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react29.default.createElement("button", { type: "button", className: "pl-button primary", onClick: applyNow }, tr("prompt.apply")))), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-body" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-pane" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-pane-head" }, tr("prompt.original")), String(original ?? "").trim() === "" ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-empty pl-muted" }, tr("canvas.noPrompt")) : /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-rawlane" }, diff.left.map((line, i) => /* @__PURE__ */ import_react29.default.createElement("div", { key: i, className: "pl-diff-row" + (line.kind === "del" ? " del" : "") }, line.text)))), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-pane" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-pane-head" }, tr("prompt.editing")), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-edit" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-lines", "aria-hidden": "true" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pe-lines-inner", ref: backdropRef }, diff.right.map((line, i) => /* @__PURE__ */ import_react29.default.createElement("div", { key: i, className: "pl-diff-row" + (line.kind === "add" ? " add" : "") })))), /* @__PURE__ */ import_react29.default.createElement(
    "textarea",
    {
      ref: inputRef,
      className: "pl-pe-input",
      value: draft,
      spellCheck: false,
      wrap: "off",
      onChange: (e) => setDraft(e.target.value),
      onScroll: syncBackdrop,
      onKeyDown: (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          applyNow();
        }
      }
    }
  ))))));
}
function PromptField({ value, onChange, disabled, height, ariaLabel }) {
  const [snapshot, setSnapshot] = (0, import_react29.useState)(null), slotId = (0, import_react29.useRef)(null);
  if (slotId.current == null) slotId.current = nextOverlayKey();
  const editLabel = ariaLabel || tr("common.edit");
  const html2 = (0, import_react29.useMemo)(() => String(value ?? "").trim() === "" ? "" : renderMarkdown(value), [value]);
  return /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pf" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pf-preview", style: { height: height || 140 } }, html2 === "" ? /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-muted" }, tr("canvas.noPrompt")) : /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-md", dangerouslySetInnerHTML: { __html: html2 } })), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-pf-bar" }, /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-muted pl-mono" }, tr("prompt.chars", { used: [...value ?? ""].length })), /* @__PURE__ */ import_react29.default.createElement("button", { type: "button", className: "pl-button", disabled, "aria-label": editLabel, onClick: () => setSnapshot(value ?? "") }, tr("common.edit"))), /* @__PURE__ */ import_react29.default.createElement(OverlaySlot, { id: slotId.current }, snapshot != null ? /* @__PURE__ */ import_react29.default.createElement(PromptEditorDialog, { title: editLabel, original: snapshot, value: snapshot, onApply: onChange, onClose: () => setSnapshot(null) }) : null));
}

// src/client/features/settings/WorkspaceSettingsPage.tsx
var WS_MENU_GROUPS = [{ id: "preferences", key: "ws.nav.preferences" }, { id: "appearance", key: "ws.nav.appearance" }, { id: "overview", key: "ws.nav.overview" }];
var Panel = ({ id, title, desc, headRight, children }) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-card pl-ws-panel", id }, headRight ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-subhead" }, /* @__PURE__ */ import_react30.default.createElement("h3", { style: { margin: 0 } }, tr(title)), headRight) : /* @__PURE__ */ import_react30.default.createElement("h3", null, tr(title)), /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-ws-desc" }, tr(desc)), children);
var Stage = ({ label, children }) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-stage", role: "tabpanel", "aria-label": label }, children);
var KvList = ({ rows }) => /* @__PURE__ */ import_react30.default.createElement(import_react30.default.Fragment, null, rows.map(([k, v]) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-kv", key: k }, /* @__PURE__ */ import_react30.default.createElement("span", null, tr(k)), v)));
var PathCode = ({ path }) => /* @__PURE__ */ import_react30.default.createElement("code", { title: path }, String(path || "—"));
var SegRow = ({ label, items, active, onSelect }) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-setting-row" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-setting-meta" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "lbl" }, label)), /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-setting-ctl" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-seg", role: "group", "aria-label": label }, items.map(([v, text2]) => /* @__PURE__ */ import_react30.default.createElement("button", { key: v, type: "button", className: active === v ? "on" : "", "aria-pressed": active === v, onClick: () => onSelect(v) }, text2)))));
function PreferencesSection({ state, act, busy, agents, agentLabel }) {
  const savedOwner = String(state?.workspaceSettings?.defaultL1Agent || ""), [ownerDraft, setOwnerDraft] = (0, import_react30.useState)(savedOwner);
  (0, import_react30.useEffect)(() => {
    setOwnerDraft(savedOwner);
  }, [savedOwner]);
  const serverColumns = (0, import_react30.useMemo)(() => {
    const raw = Array.isArray(state?.taskColumns) ? state.taskColumns.filter((id) => TASK_COLUMN_IDS.includes(id)) : [];
    return raw.length ? raw : [...TASK_COLUMN_IDS];
  }, [state?.taskColumns]);
  return /* @__PURE__ */ import_react30.default.createElement(Stage, { label: tr("ws.nav.preferences") }, /* @__PURE__ */ import_react30.default.createElement(Panel, { id: "pl-ws-sec-owner", title: "ws.defaultOwnerTitle", desc: "ws.defaultOwnerHint" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-owner-bar" }, /* @__PURE__ */ import_react30.default.createElement("select", { id: "pl-ws-default-owner", className: "pl-select", "aria-label": tr("ws.defaultOwnerTitle"), value: ownerDraft, onChange: (e) => setOwnerDraft(e.target.value) }, /* @__PURE__ */ import_react30.default.createElement("option", { value: "" }, tr("ws.defaultOwnerUnset")), agents.map((a) => /* @__PURE__ */ import_react30.default.createElement("option", { key: a.id, value: a.id }, agentLabel(a)))), /* @__PURE__ */ import_react30.default.createElement("button", { className: "pl-button primary", disabled: busy || ownerDraft === savedOwner, onClick: () => act("workspace.defaultL1Agent.set", { agentId: ownerDraft }, tr("ws.toastSaved")) }, tr("common.save")))), /* @__PURE__ */ import_react30.default.createElement(Panel, { id: "pl-ws-sec-columns", title: "ws.columnsTitle", desc: "ws.columnsDesc", headRight: /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-muted", style: { fontSize: "var(--pl-font-xs)", fontWeight: 400 } }, tr("tasks.colDragHint")) }, /* @__PURE__ */ import_react30.default.createElement(ColumnOrderList, { columns: serverColumns, onApply: async (next) => (await act("task.columns.set", { columns: next }, tr("ws.toastSaved"))).ok, variant: "inline" })));
}
function AppearanceSection() {
  const theme = usePluginTheme(), lang = useLang(), langLabel = (l3) => l3 === "zh" ? LANG_BUTTON_PARTS[0] || "中文" : LANG_BUTTON_PARTS[1] || "EN";
  return /* @__PURE__ */ import_react30.default.createElement(Stage, { label: tr("ws.nav.appearance") }, /* @__PURE__ */ import_react30.default.createElement(Panel, { id: "pl-ws-sec-appearance", title: "ws.appearanceTitle", desc: "ws.appearanceDesc" }, /* @__PURE__ */ import_react30.default.createElement(SegRow, { label: tr("ws.appearanceThemeLabel"), active: theme.mode, onSelect: setPluginTheme, items: PL_THEME_MODES.map((m) => [m, tr("theme." + m)]) }), /* @__PURE__ */ import_react30.default.createElement(SegRow, { label: tr("ws.appearanceLangLabel"), active: lang, onSelect: setLang, items: PL_LANGS.map((l3) => [l3, langLabel(l3)]) })));
}
function OverviewSection({ state, act, busy, setToast, ctx, sessionId }) {
  const info = state?.workspaceInfo || {}, [dirsData, setDirsData] = (0, import_react30.useState)(null), [dirsFailed, setDirsFailed] = (0, import_react30.useState)(false);
  const [cfg, setCfg] = (0, import_react30.useState)(() => state?.configFiles ?? null);
  (0, import_react30.useEffect)(() => {
    if (state?.configFiles) setCfg(state.configFiles);
  }, [state?.configFiles]);
  const refreshCfg = async () => {
    const r = await queryAction("workspace", "config.status", {}, sessionId);
    if (r.ok && r.data) setCfg(r.data);
  };
  (0, import_react30.useEffect)(() => {
    let dead = false;
    Promise.all([queryAction("workspace", "workspace.taskDirs.get", {}, sessionId), queryAction("workspace", "config.status", {}, sessionId)]).then(([dirsRes, cfgRes]) => {
      if (dead) return;
      if (dirsRes.ok) {
        setDirsData({ root: String(dirsRes.data?.root || ""), tasks: Array.isArray(dirsRes.data?.tasks) ? dirsRes.data.tasks : [] });
        setDirsFailed(false);
      } else setDirsFailed(true);
      if (cfgRes.ok && cfgRes.data) setCfg(cfgRes.data);
    });
    return () => {
      dead = true;
    };
  }, [sessionId]);
  const openDir = async (dir) => {
    if (openWorkspaceResource(ctx, dir)) return;
    copyToast(dir, setToast, tr("ws.toastCopied"), tr("ws.taskDirsCopyFailed"));
  };
  const cfgTs = (v) => v ? /* @__PURE__ */ import_react30.default.createElement("code", { title: String(v) }, formatLocaleDateTime(v)) : /* @__PURE__ */ import_react30.default.createElement("span", null, tr("ws.configNever"));
  const runCfg = async (verb, payload, toast) => {
    await act(verb, payload, toast);
    await refreshCfg();
  };
  return /* @__PURE__ */ import_react30.default.createElement(Stage, { label: tr("ws.nav.overview") }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-stats", id: "pl-ws-sec-stats" }, [[info.taskCount, "ws.statTasks"], [info.graphCount, "ws.statWorkflows"], [info.agentCount, "ws.statAgents"], [info.humanCount, "ws.statHumans"]].map(([val, k]) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-stat", key: k }, /* @__PURE__ */ import_react30.default.createElement("span", { className: "v" }, String(val ?? "—")), /* @__PURE__ */ import_react30.default.createElement("span", { className: "k" }, tr(k))))), /* @__PURE__ */ import_react30.default.createElement(Panel, { id: "pl-ws-sec-info", title: "ws.envPathsTitle", desc: "ws.infoDesc" }, /* @__PURE__ */ import_react30.default.createElement(KvList, { rows: [
    ["ws.infoWorkspacePath", /* @__PURE__ */ import_react30.default.createElement(PathCode, { path: info.workspacePath })],
    ["ws.infoDbPath", /* @__PURE__ */ import_react30.default.createElement(PathCode, { path: info.dbPath })],
    ["ws.taskDirsRootLabel", /* @__PURE__ */ import_react30.default.createElement(PathCode, { path: dirsData?.root || "" })],
    ["ws.infoSchemaVersion", /* @__PURE__ */ import_react30.default.createElement("strong", null, info.schemaVersion == null ? "—" : `v${info.schemaVersion}`)]
  ] })), /* @__PURE__ */ import_react30.default.createElement(Panel, { id: "pl-ws-sec-dirs", title: "ws.taskDirsTitle", desc: "ws.taskDirsDesc" }, dirsFailed ? /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-muted", role: "alert" }, tr("ws.taskDirsLoadFailed")) : /* @__PURE__ */ import_react30.default.createElement(import_react30.default.Fragment, null, /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-muted", style: { margin: "0 0 6px", fontSize: "var(--pl-font-xs)" } }, tr("ws.taskDirsNaming")), !dirsData || !dirsData.tasks.length ? /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-muted" }, tr("ws.taskDirsEmpty")) : /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-taskdirs-list" }, dirsData.tasks.map((item, i) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-taskdirs-row", key: item.taskId || i }, /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-id" }, item.displayId || ""), /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-taskdirs-title", title: item.title }, item.title || ""), /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-taskdirs-status" }, taskStatusText(item.status)), item.exists ? /* @__PURE__ */ import_react30.default.createElement("button", { type: "button", className: "pl-taskdirs-path", title: item.dir, "aria-label": tr("ws.taskDirsOpen"), onClick: () => openDir(item.dir) }, item.dir) : /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-taskdirs-path pl-taskdirs-missing" }, tr("ws.taskDirsMissing"))))))), /* @__PURE__ */ import_react30.default.createElement(Panel, { id: "pl-ws-sec-config", title: "ws.configTitle", desc: "ws.configDesc" }, cfg == null ? /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-muted", role: "alert" }, tr("ws.taskDirsLoadFailed")) : /* @__PURE__ */ import_react30.default.createElement(import_react30.default.Fragment, null, /* @__PURE__ */ import_react30.default.createElement(KvList, { rows: [
    ["ws.configDirLabel", /* @__PURE__ */ import_react30.default.createElement(PathCode, { path: cfg.dir })],
    ["ws.configAgentFiles", String(cfg.agentCount ?? 0)],
    ["ws.configWorkflowFiles", String(cfg.workflowCount ?? 0)],
    ["ws.configLastExport", cfgTs(cfg.lastExportAt)],
    ["ws.configLastImport", cfgTs(cfg.lastImportAt)]
  ] }), cfg.lastError ? /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-muted", role: "alert", style: { margin: "6px 0 0" } }, `${tr("ws.configExportError")} · ${cfg.lastError.message || ""}`) : null, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-owner-bar", style: { marginTop: 10 } }, /* @__PURE__ */ import_react30.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => runCfg("config.export", {}, "toast.configExported") }, tr("ws.configExportBtn")), /* @__PURE__ */ import_react30.default.createElement(ConfirmButton, { className: "pl-button", label: tr("ws.configImportBtn"), confirmLabel: tr("ws.configImportConfirmBtn"), armedTitle: tr("ws.configImportConfirm"), disabled: busy, onConfirm: () => runCfg("config.import", { overwrite: false }, "toast.configImported") })))));
}
function WorkspaceSettingsPage({ state, act, busy, setToast, ctx, sessionId }) {
  const [activeGroup, setActiveGroup] = (0, import_react30.useState)("preferences");
  const selectableAgents = (0, import_react30.useMemo)(() => (state?.agents || []).filter((a) => a.kind === "agent" && !/^(clone|shared):/.test(String(a.id || ""))), [state?.agents]);
  const agentLabel = (a) => {
    const d = String(a.displayName || a.name || ""), n = String(a.name || "");
    return selectableAgents.filter((x2) => String(x2.displayName || x2.name || "") === d).length > 1 && d !== n ? `${d} (${n})` : d;
  };
  const common = { state, act, busy };
  return /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-ws-shell" }, /* @__PURE__ */ import_react30.default.createElement("nav", { className: "pl-ws-menu", role: "tablist", "aria-label": tr("ws.sectionNavAria") }, WS_MENU_GROUPS.map((g) => /* @__PURE__ */ import_react30.default.createElement("button", { key: g.id, type: "button", role: "tab", className: activeGroup === g.id ? "on" : "", "aria-selected": activeGroup === g.id, onClick: () => setActiveGroup(g.id) }, tr(g.key)))), activeGroup === "preferences" ? /* @__PURE__ */ import_react30.default.createElement(PreferencesSection, { ...common, agents: selectableAgents, agentLabel }) : activeGroup === "appearance" ? /* @__PURE__ */ import_react30.default.createElement(AppearanceSection, null) : /* @__PURE__ */ import_react30.default.createElement(OverviewSection, { ...common, setToast, ctx, sessionId }));
}

// src/client/features/workflows/WorkflowWorkspace.tsx
var import_react37 = __toESM(require_react(), 1);

// src/client/features/workflows/useWorkflowDraft.tsx
var import_react31 = __toESM(require_react(), 1);
var CHECK_DEFS = [
  ["endpoints", "validation.startEnd.rule"],
  ["terminals", "validation.seEdges.rule"],
  ["connected", "validation.reach.rule"],
  ["acyclic", "validation.acyclic.rule"],
  ["kinds", "validation.nodeKind.rule"],
  ["agentNodes", "validation.assign.rule"],
  ["collabNodes", "validation.collab.rule"],
  ["humanNodes", "validation.humanAssign.rule"],
  ["defaultL1", "validation.defaultL1.rule"],
  ["rework", "validation.rework.rule"],
  ["edges", "validation.nodup.rule"],
  ["sessions", "validation.sessions.rule"]
];
var SIMPLE_RULES = [
  [/^Workflow needs exactly one (Start|End)/, "endpoints", "validation.startEnd.fail"],
  [/^Default L1 must be an Agent\.$/, "defaultL1", "validation.defaultL1.fail"],
  [/^(Start must not have incoming|End must not have outgoing)/, "terminals", "validation.seEdges.fail"],
  [/^Flow edges must not form a cycle\.$/, "acyclic", "validation.acyclic.fail"],
  [/^Node (.+) is not reachable from Start\.$/, "connected", "validation.reach.failUnreachable", true],
  [/^Node (.+) cannot reach End\.$/, "connected", "validation.reach.failNoExit", true],
  [/^Node (.+) must be an agent, human or collab node\.$/, "kinds", "validation.nodeKind.fail", true],
  [/^Agent node (.+) needs a prompt\.$/, "agentNodes", "validation.assign.fail", true],
  [/^(?:Human node|Node) (.+) needs a (?:matching )?human assignee\.$/, "humanNodes", "validation.humanAssign.fail", true],
  [/^Rework edge /, "rework", "validation.rework.fail"]
];
function wfValidate(draft, agents) {
  const nodes = draft?.nodes || [], edges = draft?.edges || [], byKey = new Map(nodes.map((n) => [n.key, n])), agentMap = agentById(agents || []), labelOf = (k) => byKey.get(k)?.name || k;
  const l1 = (agents || []).find((a) => a.id === draft?.defaultL1AgentId), l1Ok = l1 ? l1.kind !== "human" : !!(draft?.defaultL1AgentId && draft?.defaultL1Name);
  const rawErrors = validateGraphDefinition({
    nodes: nodes.map((n) => {
      const a = n.agentId ? agentMap.get(n.agentId) : null, ak = n.assigneeKind || (n.kind === "human" ? "human" : n.agentId ? "agent" : null);
      return { ...n, assigneeKind: n.kind === "collab" && ak === "l1_owner" ? "" : ak, agentKind: a?.kind, agentName: a ? a.displayName || a.name : n.agentName };
    }),
    edges: edges.map((e) => ({ ...e, guardJson: (e.kind || "flow") === "rework" ? wfGuardText(e.guardJson) : e.guardJson })),
    defaultL1Kind: l1Ok ? "agent" : void 0,
    ownedSkillsRefs: true,
    /* v0.4 M5：会话定义随校验传入——空数组按「未携带会话信息」跳过（兼容旧数据）。 */
    sessions: draft?.sessions || []
  });
  const fail = {}, extra = [], mark = (k, r) => {
    if (!fail[k]) fail[k] = r;
  };
  for (const msg of rawErrors) {
    const hit = SIMPLE_RULES.find(([re]) => re.test(msg));
    if (hit) {
      const m = msg.match(hit[0]);
      mark(hit[1], tr(hit[2], hit[3] ? { node: labelOf(m[1]) } : void 0));
      continue;
    }
    const ma = msg.match(/^Node (.+) needs (?:an Agent|a matching agent) assignee\.$/);
    if (ma) {
      const node = byKey.get(ma[1]), vars = { node: labelOf(ma[1]) };
      if (node?.kind === "collab") {
        mark("collabNodes", tr("validation.collab.fail", vars));
        if (!node.agentId && node.assigneeKind !== "l1_owner") mark("agentNodes", tr("validation.assign.fail", vars));
      } else mark("agentNodes", tr("validation.assign.fail", vars));
      continue;
    }
    if (/^(Edge .+ (?:points at a missing node|is a self-loop)|Duplicate .+ edge )/.test(msg)) {
      mark("edges", tr("validation.nodup.fail"));
      if (/is a self-loop/.test(msg) && edges.some((e) => (e.kind || "flow") === "rework" && e.fromKey === e.toKey)) mark("rework", tr("validation.rework.fail"));
      continue;
    }
    {
      const m = msg.match(/^Node (.+) has no session\.$/);
      if (m) {
        mark("sessions", tr("validation.session.missing.fail", { node: labelOf(m[1]) }));
        continue;
      }
    }
    {
      const m = msg.match(/^Node (.+) references unknown session (.+)\.$/);
      if (m) {
        mark("sessions", tr("validation.session.unknown.fail", { node: labelOf(m[1]), session: m[2] }));
        continue;
      }
    }
    {
      const m = msg.match(/^Node (.+) session (.+) kind mismatch\.$/);
      if (m) {
        mark("sessions", tr("validation.session.kindMismatch.fail", { node: labelOf(m[1]), session: m[2] }));
        continue;
      }
    }
    {
      const m = msg.match(/^Session (.+) \((agent)\) must bind an agent\.$/);
      if (m) {
        mark("sessions", tr("validation.session.bindAgent.fail", { session: m[1] }));
        continue;
      }
    }
    {
      const m = msg.match(/^Session (.+) \(l1_owner\) must not bind an agent\.$/);
      if (m) {
        mark("sessions", tr("validation.session.l1Agent.fail", { session: m[1] }));
        continue;
      }
    }
    {
      const m = msg.match(/^Session (.+) model (.+) must be in provider\/model format\.$/);
      if (m) {
        mark("sessions", tr("validation.session.model.fail", { session: m[1], model: m[2] }));
        continue;
      }
    }
    if (msg === "Exactly one L1 owner session with key 'l1' is required.") {
      mark("sessions", tr("validation.session.l1.fail"));
      continue;
    }
    if (msg === "Session keys must be unique within a version.") {
      mark("sessions", tr("validation.session.dupKey.fail"));
      continue;
    }
    extra.push({ key: `extra-${extra.length}`, label: msg, ok: false, reason: msg });
  }
  if (fail.endpoints && !fail.connected) mark("connected", tr("validation.reach.failMissing"));
  const checks = [...CHECK_DEFS.map(([key, lk]) => {
    const label = tr(lk);
    return { key, label, ok: !fail[key], reason: fail[key] || label };
  }), ...extra];
  return { checks, errors: checks.filter((c) => !c.ok).map((c) => c.reason), warnings: graphConfigWarnings({ nodes }) };
}
function initDraft(graph) {
  const nodes = (graph.nodes || []).map((n) => ({ key: n.key, name: n.name || "", nodeRole: n.nodeRole || "normal", kind: n.nodeRole === "normal" ? ["agent", "human", "collab"].includes(n.kind) ? n.kind : "agent" : "marker", prompt: n.prompt || "", outcome: n.outcome || "", assigneeKind: n.assigneeKind || (n.kind === "human" ? "human" : "agent"), agentId: n.agentId || null, agentName: n.agentName || "", sessionKey: n.sessionKey || null, x: Number(n.x) || 0, y: Number(n.y) || 0, skills: strListOf(n.skills), ownedSkills: parseOwnedSkills(n.ownedSkills), configJson: n.configJson || "{}" }));
  const norm = wfNormalizeCoords(nodes, graph.edges || []);
  return { changed: norm.changed, draft: { name: graph.name || "", description: graph.description || "", defaultL1AgentId: graph.defaultL1AgentId || "", defaultL1Name: graph.defaultL1Name || "", sessions: (graph.sessions || []).map((s) => ({ key: String(s.key || ""), name: String(s.name || s.key || ""), kind: s.kind || "agent", agentId: s.agentId || null, model: String(s.model || "") })), nodes: norm.nodes, edges: (graph.edges || []).map((e) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || "flow", label: e.label || "", guardJson: e.guardJson || "", maxIterations: Number(e.maxIterations) || 0 })) } };
}
function useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }) {
  const boot = (0, import_react31.useRef)(null);
  if (!boot.current) boot.current = initDraft(graph);
  const [draft, setDraft] = (0, import_react31.useState)(boot.current.draft), draftRef = (0, import_react31.useRef)(draft);
  draftRef.current = draft;
  const undoRef = (0, import_react31.useRef)([]), redoRef = (0, import_react31.useRef)([]), dragHistRef = (0, import_react31.useRef)(false), [, bump] = (0, import_react31.useState)(0), syncHist = () => bump((x2) => x2 + 1);
  const baselineRef = (0, import_react31.useRef)(JSON.parse(JSON.stringify(boot.current.draft)));
  const snapshotOf = (d) => JSON.stringify(d);
  const [sel, setSel] = (0, import_react31.useState)(null), [dirty, setDirty] = (0, import_react31.useState)(false), [busy, setBusy] = (0, import_react31.useState)(false), versionRef = (0, import_react31.useRef)(graph.versionId);
  const [version, setVersion] = (0, import_react31.useState)(graph.version), [status, setStatus] = (0, import_react31.useState)(graph.versionStatus), [baseVersion, setBaseVersion] = (0, import_react31.useState)(graph.versionStatus === "published" ? graph.version : null);
  const scopeKey = scope === "global" ? "globalDesign" : "workspace";
  (0, import_react31.useEffect)(() => {
    setDirty(snapshotOf(draftRef.current) !== snapshotOf(baselineRef.current));
  }, [draft]);
  const resetBaseline = () => {
    baselineRef.current = JSON.parse(JSON.stringify(draftRef.current));
    setDirty(false);
  };
  const applyDraft = (next) => {
    draftRef.current = next;
    setDraft(next);
    setDirty(true);
  };
  const pushUndo = () => {
    undoRef.current = [...undoRef.current.slice(-49), draftRef.current];
    redoRef.current = [];
    syncHist();
  };
  const mutate = (0, import_react31.useCallback)((fn2) => {
    const next = fn2(draftRef.current);
    if (!next || next === draftRef.current) return false;
    pushUndo();
    applyDraft(next);
    return true;
  }, []);
  const stepHist = (from, to) => {
    if (!from.current.length) return;
    to.current = [...to.current, draftRef.current];
    const t = from.current[from.current.length - 1];
    from.current = from.current.slice(0, -1);
    applyDraft(t);
    syncHist();
  };
  const undo = () => stepHist(undoRef, redoRef), redo = () => stepHist(redoRef, undoRef), beginDrag = () => {
    dragHistRef.current = false;
  };
  const moveNode = (key, p) => {
    if (!dragHistRef.current) {
      pushUndo();
      dragHistRef.current = true;
    }
    applyDraft({ ...draftRef.current, nodes: draftRef.current.nodes.map((n) => n.key === key ? { ...n, x: p.x, y: p.y } : n) });
  };
  const patchNode = (key, patch) => mutate((d) => ({ ...d, nodes: d.nodes.map((n) => n.key === key ? { ...n, ...patch } : n) }));
  const patchEdge = (i, patch) => mutate((d) => ({ ...d, edges: d.edges.map((e, idx) => idx === i ? { ...e, ...patch } : e) }));
  const addNode = (kind) => {
    const key = "n" + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
    const pool = (agents || []).filter((a2) => !isShared(a2.id) && (kind === "human" ? a2.kind === "human" : a2.kind !== "human"));
    const a = pool[0], cur = draftRef.current.nodes, maxY = cur.reduce((m, n) => Math.max(m, Number(n.y) || 0), 0), endNode = cur.find((n) => n.nodeRole === "end");
    const beforeEnd = !!endNode && Number(endNode.y) >= maxY - 1, y2 = beforeEnd ? Number(endNode.y) : maxY + 148;
    const node = { key, name: tr(kind === "human" ? "workflows.editor.humanNodeLabel" : "workflows.editor.newNodeLabel"), nodeRole: "normal", kind, prompt: "", outcome: "", assigneeKind: kind === "human" ? "human" : "agent", agentId: a?.id || null, x: wfAxisX(cur, draftRef.current.edges), y: y2, skills: [], ownedSkills: [], configJson: "{}" };
    mutate((d) => ({ ...d, nodes: [...d.nodes.map((n) => beforeEnd && n.key === endNode.key ? { ...n, y: y2 + 148 } : n), node] }));
    setSel({ kind: "node", key });
    if (!a) setToast({ text: tr(kind === "human" ? "workflows.editor.noHumans" : "workflows.editor.noAgents"), kind: "error" });
  };
  const addEdge = (fromKey, toKey, kind = "flow") => {
    const err = (k) => setToast({ text: tr(k), kind: "error" });
    if (!fromKey || !toKey || fromKey === toKey) return err("workflows.editor.edgeNeedTwo");
    const from = draftRef.current.nodes.find((n) => n.key === fromKey), to = draftRef.current.nodes.find((n) => n.key === toKey);
    if (!from || !to) return;
    if (from.nodeRole === "end") return err("workflows.editor.endNoOut");
    if (to.nodeRole === "start") return err("workflows.editor.flowNoEnterStart");
    if (draftRef.current.edges.some((e) => e.fromKey === fromKey && e.toKey === toKey && (e.kind || "flow") === kind)) return err("workflows.editor.edgeExists");
    mutate((d) => ({ ...d, edges: [...d.edges, { fromKey, toKey, kind, label: "", guardJson: "", maxIterations: kind === "rework" ? 1 : 0 }] }));
    setSel({ kind: "edge", index: draftRef.current.edges.length - 1 });
  };
  const removeSelection = () => {
    if (!sel) return;
    if (sel.kind === "node") {
      const n = draftRef.current.nodes.find((x2) => x2.key === sel.key);
      if (!n || n.nodeRole === "start" || n.nodeRole === "end") return;
      mutate((d) => ({ ...d, nodes: d.nodes.filter((x2) => x2.key !== sel.key), edges: d.edges.filter((e) => e.fromKey !== sel.key && e.toKey !== sel.key) }));
    } else mutate((d) => ({ ...d, edges: d.edges.filter((_, i) => i !== sel.index) }));
    setSel(null);
  };
  const relayout = (d) => ({ ...d, nodes: wfRelayoutAll(d.nodes, d.edges) }), autoLayout = () => mutate(relayout), isRework = (e) => (e.kind || "flow") === "rework";
  const flatten = (d) => ({
    name: String(d.name || "").trim() || graph.name,
    description: d.description || "",
    defaultL1AgentId: d.defaultL1AgentId || void 0,
    nodes: d.nodes.map((n) => ({
      key: n.key,
      name: n.name || n.key,
      nodeRole: n.nodeRole,
      kind: n.nodeRole === "normal" ? n.kind : "marker",
      x: Math.round(Number(n.x) || 0),
      y: Math.round(Number(n.y) || 0),
      prompt: n.prompt || "",
      outcome: n.outcome || void 0,
      assigneeKind: n.nodeRole === "normal" ? n.assigneeKind || (n.kind === "human" ? "human" : "agent") : void 0,
      agentId: n.nodeRole === "normal" && n.assigneeKind !== "l1_owner" ? n.agentId || void 0 : void 0,
      sessionKey: n.nodeRole === "normal" ? n.sessionKey || void 0 : void 0,
      skills: strListOf(n.skills),
      ownedSkills: (n.ownedSkills || []).map((s) => s.files && Object.keys(s.files).length ? { name: s.name, files: s.files } : { name: s.name }),
      configJson: n.configJson || "{}"
    })),
    edges: d.edges.map((e) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || "flow", label: e.label || "", guardJson: isRework(e) ? e.guardJson || void 0 : void 0, maxIterations: isRework(e) ? Math.max(1, Number(e.maxIterations) || 1) : void 0 })),
    /* v0.4 M3：始终随保存提交 sessions——否则 Host 会按指派自动重生成，覆盖用户自定义会话。 */
    sessions: (d.sessions || []).map((s) => ({ key: s.key, name: s.name, kind: s.kind, agentId: s.agentId || void 0, model: String(s.model || "").trim() }))
  });
  const persist = async () => {
    const next = relayout(draftRef.current);
    draftRef.current = next;
    setDraft(next);
    const r = await act("graph.save", { versionId: versionRef.current, ...flatten(next) }, false);
    if (!r.ok && /immutable|Published/i.test(r.error || "")) {
      setToast({ text: tr("toast.newDraftOpened") });
      const nd = await act("graph.newDraft", { graphId: graph.id }, false);
      if (!nd.ok) return nd;
      const fresh = (latestStateOf(scopeKey)?.graphs || []).find((x2) => x2.id === graph.id);
      if (!fresh?.versionId) return { ok: false, error: tr("workflows.editor.newDraftMissing") };
      versionRef.current = fresh.versionId;
      setVersion(fresh.version);
      setStatus("draft");
      setBaseVersion(fresh.version - 1);
      return act("graph.save", { versionId: versionRef.current, ...flatten(draftRef.current) }, false);
    }
    return r;
  };
  const saveDraft = async () => {
    setBusy(true);
    const r = await persist();
    setBusy(false);
    if (r.ok) {
      resetBaseline();
      setToast({ text: tr("toast.draftSaved") });
    }
    return r;
  };
  const publish = async () => {
    const { errors } = wfValidate(draftRef.current, agents || []);
    if (errors.length) {
      setToast({ text: tr("workflows.editor.publishBlockedToast", { first: errors[0] }), kind: "error" });
      return;
    }
    setBusy(true);
    const s = await persist();
    if (!s.ok) {
      setBusy(false);
      return;
    }
    const pr2 = await act("graph.publish", { versionId: versionRef.current }, false);
    setBusy(false);
    if (pr2.ok) {
      resetBaseline();
      onPublished?.(graph.id);
    }
  };
  const nextSessionKey = (agentId) => {
    const taken = new Set(draftRef.current.sessions.map((s) => s.key)), base = graphSessionKeyOf(agentId);
    let k = base, i = 2;
    while (taken.has(k)) k = base + "_" + i++;
    return k;
  };
  const addSession = (agent, nodeKey) => {
    const key = nextSessionKey(agent.id);
    const slug = agent.name || agent.displayName || key;
    const isHuman = agent.kind === "human";
    const siblings = draftRef.current.sessions.filter((s) => s.agentId === agent.id).length;
    const name = isHuman ? "human" : siblings === 0 ? `L2 ${slug}` : `L2 ${slug} ${siblings + 1}`;
    mutate((d) => ({ ...d, sessions: [...d.sessions || [], { key, name, kind: "agent", agentId: agent.id, model: "" }] }));
    if (nodeKey) patchNode(nodeKey, { sessionKey: key, assigneeKind: "agent", agentId: agent.id });
    return key;
  };
  const renameSession = (key, name) => mutate((d) => ({ ...d, sessions: d.sessions.map((s) => s.key === key ? { ...s, name } : s) }));
  const removeSession = (key) => mutate((d) => ({ ...d, sessions: d.sessions.filter((s) => s.key !== key) }));
  const setSessionModel = (key, model) => mutate((d) => ({ ...d, sessions: d.sessions.map((s) => s.key === key ? { ...s, model: String(model || "").trim() } : s) }));
  const { checks } = (0, import_react31.useMemo)(() => wfValidate(draft, agents || []), [draft, agents]);
  return { draft, sel, setSel, dirty, busy, version, status, baseVersion, checks, canUndo: undoRef.current.length > 0, canRedo: redoRef.current.length > 0, mutate, undo, redo, beginDrag, moveNode, patchNode, patchEdge, addNode, addEdge, removeSelection, autoLayout, saveDraft, publish, addSession, renameSession, removeSession, setSessionModel, resetBaseline };
}

// src/client/features/workflows/WorkflowEditor.tsx
var import_react36 = __toESM(require_react(), 1);

// src/client/components/SkillConfigDialog.tsx
var import_react32 = __toESM(require_react(), 1);
var SYSTEM_SOURCES = /* @__PURE__ */ new Set([...RESERVED_SKILL_SOURCES.filter((s) => s !== "runtime"), "custom"]);
var PROJECT_SOURCES = /* @__PURE__ */ new Set(["project-agents", "project-dsh", "project", "workspace", "ws"]);
var byName = (a, b) => a.name.localeCompare(b.name);
var wsIndex = (data) => (data?.skills || []).map((i) => ({ name: String(i.name || ""), description: String(i.description || "") }));
function skillPoolList(catalog, workspace, wsSkills) {
  const byKey = /* @__PURE__ */ new Map();
  const add = (name, description, source, origin) => {
    if (!name) return;
    const prev = byKey.get(name);
    if (!prev || prev.origin === "system" && origin === "project") {
      byKey.set(name, { name, description: description || prev?.description || "", source, origin });
    }
  };
  for (const i of catalog?.skills || []) {
    const name = String(i?.name || "").trim(), source = String(i?.source || "").trim();
    if (!name || source === "runtime") continue;
    if (workspace && PROJECT_SOURCES.has(source)) add(name, String(i.description || "").trim(), source, "project");
    else if (SYSTEM_SOURCES.has(source)) add(name, String(i.description || "").trim(), source, "system");
  }
  if (workspace) {
    for (const i of wsSkills || []) add(String(i.name || "").trim(), String(i.description || "").trim(), "project-agents", "project");
  }
  return [...byKey.values()].sort((a, b) => (a.origin === "project" ? 0 : 1) - (b.origin === "project" ? 0 : 1) || byName(a, b));
}
var skillReservedNames = (catalog) => [...new Set((catalog?.skills || []).filter((i) => String(i?.name || "").trim() && RESERVED_SKILL_SOURCES.includes(String(i?.source || ""))).map((i) => String(i.name).trim()))];
var CheckSvg = () => /* @__PURE__ */ import_react32.default.createElement("svg", { viewBox: "0 0 12 12", width: 11, height: 11, fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, /* @__PURE__ */ import_react32.default.createElement("path", { d: "M2.2 6.3 4.8 9 9.8 3.2" }));
function SkillConfigDialog({ scope, skills, ownedSkills, catalog, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }) {
  const workspace = scope !== "global", dirRef = (0, import_react32.useRef)(null);
  const [wsSkills, setWsSkills] = (0, import_react32.useState)(() => (catalog?.ownedSkills || []).map((i) => ({ name: String(i.name || ""), description: String(i.description || "") })));
  const poolSkills = (0, import_react32.useMemo)(() => skillPoolList(catalog, workspace, wsSkills), [catalog, workspace, wsSkills]);
  const poolNames = (0, import_react32.useMemo)(() => poolSkills.map((i) => i.name), [poolSkills]);
  const poolByName = (0, import_react32.useMemo)(() => new Map(poolSkills.map((i) => [i.name, i])), [poolSkills]);
  const reservedNames = (0, import_react32.useMemo)(() => skillReservedNames(catalog), [catalog]);
  const initialOwned = (0, import_react32.useMemo)(() => parseOwnedSkills(ownedSkills).map((s) => workspace ? { name: s.name } : { name: s.name, files: { ...s.files } }).sort(byName), [ownedSkills, workspace]);
  const [owned, setOwned] = (0, import_react32.useState)(() => initialOwned);
  const [refs, setRefs] = (0, import_react32.useState)(() => {
    const ownedSet = new Set(initialOwned.map((s) => s.name));
    return new Set((skills || []).filter((n) => poolNames.includes(n) && !ownedSet.has(n)));
  });
  const [editing, setEditing] = (0, import_react32.useState)(null), [skillQuery, setSkillQuery] = (0, import_react32.useState)("");
  const [expanded, setExpanded] = (0, import_react32.useState)(null);
  const pickRef = (0, import_react32.useRef)(null);
  (0, import_react32.useEffect)(() => {
    if (!expanded) return;
    const collapseIfOutside = (target) => {
      const node = target instanceof Node ? target : null;
      const activeEl = pickRef.current?.querySelector(`[data-skill-exp="${CSS.escape(expanded)}"]`);
      if (!activeEl || !node || !activeEl.contains(node)) setExpanded(null);
    };
    const onDown = (e) => collapseIfOutside(e.target);
    const onFocus = (e) => collapseIfOutside(e.target);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("focusin", onFocus);
    };
  }, [expanded]);
  const q = skillQuery.trim().toLowerCase();
  const matches = (item) => !q || String(item.name || "").toLowerCase().includes(q) || String(item.description || "").toLowerCase().includes(q);
  const hl = (text2) => {
    const raw = String(text2 || "");
    if (!q || !raw.toLowerCase().includes(q)) return raw;
    const i = raw.toLowerCase().indexOf(q);
    return /* @__PURE__ */ import_react32.default.createElement(import_react32.default.Fragment, null, raw.slice(0, i), /* @__PURE__ */ import_react32.default.createElement("mark", { className: "pl-fk-hl" }, raw.slice(i, i + q.length)), raw.slice(i + q.length));
  };
  const clearQuery = () => setSkillQuery("");
  const [filePath, setFilePath] = (0, import_react32.useState)(""), [confirmName, setConfirmName] = (0, import_react32.useState)(""), [error, setError] = (0, import_react32.useState)(null), [busy, setBusy] = (0, import_react32.useState)(false);
  const descOf = (name, files) => files?.["SKILL.md"] ? skillDescriptionOf(files) : wsSkills.find((i) => i.name === name)?.description || poolByName.get(name)?.description || "";
  const toggleRef = (name, on2) => setRefs((p) => {
    const n = new Set(p);
    on2 ? n.add(name) : n.delete(name);
    return n;
  });
  const closeEditor = () => {
    setEditing(null);
    setFilePath("");
    setError(null);
  };
  const replaceOwned = (name, skill) => {
    setOwned((p) => [...p.filter((i) => i.name !== name && i.name !== skill.name), skill].sort(byName));
    setRefs((p) => {
      if (!p.has(skill.name)) return p;
      const n = new Set(p);
      n.delete(skill.name);
      return n;
    });
  };
  const runApi = async (fn2, arg) => {
    if (!fn2) {
      setError(tr("skills.unavailable"));
      return null;
    }
    setBusy(true);
    const r = await fn2(arg);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return null;
    }
    return r.data;
  };
  const openEditor = async (name) => {
    setError(null);
    const current = owned.find((s) => s.name === name);
    if (!current) return;
    if (!workspace) {
      setEditing({ originalName: name, name, files: { ...current.files || {} } });
      return;
    }
    const data = await runApi(getWorkspaceSkill, name);
    if (!data) return;
    const skill = data.skill || {};
    setEditing({ originalName: name, name: String(skill.name || name), files: { ...skill.files || {} } });
  };
  const onDirPick = async (e) => {
    const input = e.target, files = Array.from(input?.files || []);
    if (input) input.value = "";
    if (!files.length) return;
    setBusy(true);
    try {
      const built = skillFromUpload(await Promise.all(files.map(async (f) => ({ path: f.webkitRelativePath || f.name, content: await f.text() }))));
      if (!built.ok) {
        setError(built.errors.join("；"));
        return;
      }
      setEditing({ originalName: "", name: built.name, files: built.files });
      setError(null);
    } catch (err) {
      setError(String(err?.message || err));
    } finally {
      setBusy(false);
    }
  };
  const setFileContent = (path, value) => setEditing((p) => p ? { ...p, files: { ...p.files, [path]: value } } : p);
  const removeFile = (path) => setEditing((p) => {
    if (!p || path === "SKILL.md") return p;
    const files = { ...p.files };
    delete files[path];
    return { ...p, files };
  });
  const addFile = () => {
    const path = filePath.trim(), pathErr = skillFilePathError(path);
    if (pathErr) {
      setError(pathErr);
      return;
    }
    if (editing && Object.prototype.hasOwnProperty.call(editing.files, path)) {
      setError(tr("skills.fileExists"));
      return;
    }
    setEditing((p) => p ? { ...p, files: { ...p.files, [path]: "" } } : p);
    setFilePath("");
    setError(null);
  };
  const saveEditing = async () => {
    if (!editing) return;
    const checked = validateOwnedSkills([{ name: editing.name || "skill", files: editing.files }], { reservedNames: reservedNames.filter((n) => n !== editing.originalName) });
    if (!checked.ok) {
      setError(checked.errors.join("；"));
      return;
    }
    const skill = checked.skills[0];
    if (workspace) {
      if (editing.originalName && editing.originalName !== skill.name && deleteWorkspaceSkill && !await runApi(deleteWorkspaceSkill, editing.originalName)) return;
      const data = await runApi(saveWorkspaceSkill, { name: skill.name, files: skill.files });
      if (!data) return;
      setWsSkills(wsIndex(data));
      replaceOwned(editing.originalName, { name: skill.name });
    } else replaceOwned(editing.originalName, { name: skill.name, files: skill.files });
    closeEditor();
  };
  const disownOwned = (name) => {
    setOwned((p) => p.filter((i) => i.name !== name));
    setConfirmName("");
    setError(null);
  };
  const removeOwned = async (name) => {
    if (confirmName !== name) {
      setConfirmName(name);
      return;
    }
    setConfirmName("");
    if (workspace) {
      const data = await runApi(deleteWorkspaceSkill, name);
      if (!data) return;
      setWsSkills(wsIndex(data));
    }
    setOwned((p) => p.filter((i) => i.name !== name));
    setError(null);
  };
  const apply3 = () => {
    onApply({
      skills: mergeSkillSelection({ skills, selectedBase: [...refs], ownedNames: owned.map((i) => i.name), baseNames: poolNames, previousOwnedNames: parseOwnedSkills(ownedSkills).map((i) => i.name) }),
      ownedSkills: workspace ? owned.map((i) => ({ name: i.name })) : owned
    });
    onClose();
  };
  const ownedNameSet = (0, import_react32.useMemo)(() => new Set(owned.map((s) => s.name)), [owned]);
  const selectedRows = (0, import_react32.useMemo)(() => {
    const rows = [];
    for (const s of owned) rows.push({ name: s.name, description: descOf(s.name, s.files), kind: "own" });
    for (const name of refs) {
      if (ownedNameSet.has(name)) continue;
      const hit = poolByName.get(name);
      rows.push({ name, description: hit?.description || "", kind: "ref", origin: hit?.origin });
    }
    return rows.sort((a, b) => (a.kind === "own" ? 0 : 1) - (b.kind === "own" ? 0 : 1) || byName(a, b));
  }, [refs, owned, ownedNameSet, poolByName, wsSkills]);
  const poolRows = (0, import_react32.useMemo)(() => poolSkills.filter((i) => !ownedNameSet.has(i.name) && matches(i)), [poolSkills, ownedNameSet, q]);
  return /* @__PURE__ */ import_react32.default.createElement(Modal, { onClose, label: tr("skills.configTitle"), scope: true, wide: true }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-modal-col pl-skill-modal" }, /* @__PURE__ */ import_react32.default.createElement("h2", null, tr("skills.configTitle")), error ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-error", style: { marginBottom: 8, flex: "none" } }, error) : null, editing ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-editor" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-editor-head" }, /* @__PURE__ */ import_react32.default.createElement("h3", null, tr(editing.originalName ? "skills.editingExisting" : "skills.editingNew")), /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-mini", onClick: closeEditor }, tr("skills.back"))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-meta" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-kv" }, /* @__PURE__ */ import_react32.default.createElement("span", null, tr("skills.nameLabel")), /* @__PURE__ */ import_react32.default.createElement("strong", null, editing.name || "—")), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-kv" }, /* @__PURE__ */ import_react32.default.createElement("span", null, tr("skills.descLabel")), /* @__PURE__ */ import_react32.default.createElement("span", null, descOf(editing.name, editing.files) || "—"))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-files" }, Object.keys(editing.files).sort().map((path) => /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-file", key: path }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-file-head" }, /* @__PURE__ */ import_react32.default.createElement("code", null, path), path === "SKILL.md" ? null : /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-mini", onClick: () => removeFile(path) }, tr("skills.fileRemove"))), /* @__PURE__ */ import_react32.default.createElement("textarea", { className: "pl-textarea pl-skill-file-body", value: editing.files[path], spellCheck: false, "aria-label": path, onChange: (e) => setFileContent(path, e.target.value) })))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-addfile" }, /* @__PURE__ */ import_react32.default.createElement("input", { className: "pl-input", value: filePath, placeholder: tr("skills.fileAddPlaceholder"), "aria-label": tr("skills.fileAddPlaceholder"), onChange: (e) => setFilePath(e.target.value) }), /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-mini", disabled: !filePath.trim(), onClick: addFile }, tr("skills.fileAdd"))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-button", onClick: closeEditor }, tr("common.cancel")), /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-button primary", disabled: busy, onClick: saveEditing }, tr("skills.save")))) : /* @__PURE__ */ import_react32.default.createElement(import_react32.default.Fragment, null, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-pick", ref: pickRef }, /* @__PURE__ */ import_react32.default.createElement("section", { className: "pl-skill-pane pool", "aria-label": tr("skills.poolTitle") }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-pane-head" }, /* @__PURE__ */ import_react32.default.createElement("h3", null, tr("skills.poolTitle"), /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-pick-cnt" }, poolRows.length))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-searchbox" }, /* @__PURE__ */ import_react32.default.createElement(
    "input",
    {
      className: "pl-input pl-skill-search",
      value: skillQuery,
      placeholder: tr("skills.configSearchPlaceholder"),
      "aria-label": tr("skills.configSearchPlaceholder"),
      onKeyDown: (e) => {
        if (e.key === "Escape") {
          setSkillQuery("");
        }
      },
      onChange: (e) => setSkillQuery(e.target.value)
    }
  ), q ? /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-skill-search-clear", "aria-label": tr("common.clear"), title: tr("common.clear"), onClick: clearQuery }, "×") : null), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-pick-list", role: "list" }, poolRows.length ? poolRows.map((item) => {
    const on2 = refs.has(item.name), expKey = "pool:" + item.name, isOpen2 = expanded === expKey;
    return /* @__PURE__ */ import_react32.default.createElement(
      "div",
      {
        key: item.name,
        role: "listitem",
        "data-skill-pool": item.name,
        "data-skill-origin": item.origin,
        "data-skill-exp": expKey,
        className: "pl-skill-item" + (on2 ? " on" : "") + (isOpen2 ? " open" : ""),
        tabIndex: 0,
        "aria-expanded": isOpen2,
        onClick: () => setExpanded(isOpen2 ? null : expKey),
        onKeyDown: (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            setExpanded(isOpen2 ? null : expKey);
          } else if (e.key === " ") {
            e.preventDefault();
            toggleRef(item.name, !on2);
          }
        }
      },
      /* @__PURE__ */ import_react32.default.createElement(
        "button",
        {
          type: "button",
          role: "checkbox",
          "aria-checked": on2,
          "aria-label": item.name,
          className: "pl-skill-check",
          onClick: (e) => {
            e.stopPropagation();
            toggleRef(item.name, !on2);
          }
        },
        on2 ? /* @__PURE__ */ import_react32.default.createElement(CheckSvg, null) : null
      ),
      /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-item-main" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-row-top" }, /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-name" }, hl(item.name)), item.origin === "project" ? /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-origin" }, tr("skills.tagProject")) : null), item.description ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-desc" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-desc-clip" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-desc-full" }, hl(item.description)))) : null)
    );
  }) : /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-agent-note" }, q ? tr("skills.emptySearch", { q: skillQuery.trim() }) : tr("skills.emptyRef")))), /* @__PURE__ */ import_react32.default.createElement("section", { className: "pl-skill-pane selected", "aria-label": tr("skills.selectedTitle") }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-pane-head" }, /* @__PURE__ */ import_react32.default.createElement("h3", null, tr("skills.selectedTitle"), /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-pick-cnt" }, selectedRows.length))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-pick-list", role: "list" }, selectedRows.length ? selectedRows.map((row) => {
    const isOwn = row.kind === "own", expKey = "sel:" + row.name, isOpen2 = expanded === expKey;
    return /* @__PURE__ */ import_react32.default.createElement(
      "div",
      {
        key: row.name,
        role: "listitem",
        "data-skill-sel": row.name,
        "data-skill-kind": row.kind,
        "data-skill-exp": expKey,
        className: "pl-skill-item sel" + (isOwn ? " own" : "") + (isOpen2 ? " open" : ""),
        tabIndex: 0,
        "aria-expanded": isOpen2,
        onClick: () => setExpanded(isOpen2 ? null : expKey),
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded(isOpen2 ? null : expKey);
          }
        }
      },
      /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-item-main" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-sel-top" }, /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-name" }, row.name), /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-kind " + row.kind }, tr(isOwn ? "skills.tagOwn" : "skills.tagRef")), !isOwn && row.origin === "project" ? /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-skill-origin" }, tr("skills.tagProject")) : null), row.description ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-desc" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-desc-clip" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-desc-full" }, row.description))) : null, isOwn ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-skill-own-acts", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-mini", disabled: busy, onClick: () => openEditor(row.name) }, tr("common.edit")), /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-mini", disabled: busy, onClick: () => disownOwned(row.name) }, tr("skills.disown")), /* @__PURE__ */ import_react32.default.createElement(
        "button",
        {
          type: "button",
          className: "pl-mini danger",
          disabled: busy,
          onClick: () => removeOwned(row.name)
        },
        tr(confirmName === row.name ? workspace ? "skills.confirmDeleteOwn" : "skills.confirmDelete" : "common.delete")
      )) : null),
      !isOwn ? /* @__PURE__ */ import_react32.default.createElement(
        "button",
        {
          type: "button",
          className: "pl-skill-rm",
          disabled: busy,
          title: tr("skills.removeRef"),
          "aria-label": tr("skills.removeRef"),
          onClick: (e) => {
            e.stopPropagation();
            toggleRef(row.name, false);
          }
        },
        "×"
      ) : null
    );
  }) : /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-agent-note" }, tr("skills.emptySelected"))))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-button", disabled: busy, onClick: () => dirRef.current?.click() }, tr("skills.upload")), /* @__PURE__ */ import_react32.default.createElement("input", { type: "file", ref: dirRef, multiple: true, webkitdirectory: "", style: { display: "none" }, "aria-label": tr("skills.uploadAria"), onChange: onDirPick }), /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react32.default.createElement("button", { type: "button", className: "pl-button primary", onClick: apply3 }, tr("common.confirm"))))));
}

// src/client/features/workflows/WorkflowCanvas.tsx
var import_react33 = __toESM(require_react(), 1);
var EDGE = 24;
var ArrowMarker = ({ id, color }) => /* @__PURE__ */ import_react33.default.createElement("marker", { id, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" }, /* @__PURE__ */ import_react33.default.createElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: color }));
function WorkflowCanvas({ nodes, edges, agents, defaultL1, sessions, selected, onSelect, editable, onMoveStart, onMove, onConnect, onAvatarPick }) {
  const agentMap = (0, import_react33.useMemo)(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
  const display = (0, import_react33.useMemo)(() => wfPlace(nodes || [], edges || []), [nodes, edges]), rowOf = (0, import_react33.useMemo)(() => wfRows(display, edges || []), [display, edges]);
  const { size, span, pos } = (0, import_react33.useMemo)(() => {
    let w = 340, h6 = 240, minX = 0, minY = 0;
    for (const n of display) {
      const s = wfSizeOf(n.nodeRole);
      w = Math.max(w, n.x + s.w + 34);
      h6 = Math.max(h6, n.y + s.h + 30);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
    }
    return { size: { w, h: h6 }, span: { minX, minY, w: w - minX, h: h6 - minY }, pos: new Map(display.map((n) => [n.key, n])) };
  }, [display]);
  const wrapRef = (0, import_react33.useRef)(null), canvasRef = (0, import_react33.useRef)(null), movedRef = (0, import_react33.useRef)(false);
  const ptrRef = (0, import_react33.useRef)(null), rafRef = (0, import_react33.useRef)(0), dragMoveRef = (0, import_react33.useRef)(null);
  const [scale, setScale] = (0, import_react33.useState)(1), [link, setLink] = (0, import_react33.useState)(null);
  const selNode = selected?.kind === "node" ? selected.key : null, selEdge = selected?.kind === "edge" ? selected.index : null;
  const fit = () => {
    const el = wrapRef.current;
    if (!el) return;
    const s = Math.min(1, (el.clientHeight - 20) / size.h, (el.clientWidth - 28) / size.w);
    setScale(Number.isFinite(s) && s > 0 ? Math.max(0.35, s) : 1);
  };
  const rectOf2 = () => canvasRef.current?.getBoundingClientRect?.() || null, scrollAt = () => ({ l: wrapRef.current?.scrollLeft || 0, t: wrapRef.current?.scrollTop || 0 });
  const toCanvas = (pt2, origin, sc) => {
    if (!origin) return { x: 0, y: 0 };
    const k = scale > 0 ? scale : 1, sl = scrollAt();
    return { x: ((pt2 == null ? 0 : typeof pt2.clientX === "number" ? pt2.clientX : pt2.x) - origin.left + (sl.l - sc.l)) / k, y: ((pt2 == null ? 0 : typeof pt2.clientY === "number" ? pt2.clientY : pt2.y) - origin.top + (sl.t - sc.t)) / k };
  };
  const nodeAt = (p, skip) => {
    for (let i = display.length - 1; i >= 0; i--) {
      const n = display[i], s = wfSizeOf(n.nodeRole);
      if (n.key !== skip && p.x >= n.x && p.x <= n.x + s.w && p.y >= n.y && p.y <= n.y + s.h) return n;
    }
    return null;
  };
  const tickScroll = () => {
    rafRef.current = 0;
    const wrap = wrapRef.current, p = ptrRef.current;
    if (!wrap || !p) return;
    const r = wrap.getBoundingClientRect(), spd = (d) => Math.min(16, Math.max(2, Math.ceil((EDGE - d) / 2)));
    const dx = p.x < r.left + EDGE ? -spd(p.x - r.left) : p.x > r.right - EDGE ? spd(r.right - p.x) : 0, dy = p.y < r.top + EDGE ? -spd(p.y - r.top) : p.y > r.bottom - EDGE ? spd(r.bottom - p.y) : 0;
    if (!dx && !dy) return;
    const bL = wrap.scrollLeft, bT = wrap.scrollTop;
    wrap.scrollLeft += dx;
    wrap.scrollTop += dy;
    dragMoveRef.current?.();
    if (wrap.scrollLeft !== bL || wrap.scrollTop !== bT) rafRef.current = requestAnimationFrame(tickScroll);
  };
  const startScroll = (x2, y2) => {
    ptrRef.current = { x: x2, y: y2 };
    if (!rafRef.current) rafRef.current = requestAnimationFrame(tickScroll);
  };
  const stopScroll = () => {
    ptrRef.current = null;
    dragMoveRef.current = null;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  };
  (0, import_react33.useEffect)(() => () => stopScroll(), []);
  const startDrag = (e, apply3, onUp) => {
    dragMoveRef.current = apply3;
    startScroll(e.clientX, e.clientY);
    const move = (ev) => {
      startScroll(ev.clientX, ev.clientY);
      apply3();
    };
    const detach = () => {
      stopScroll();
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("blur", detach);
    };
    const up = (ev) => {
      detach();
      onUp?.(ev);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    window.addEventListener("blur", detach);
  };
  const down = (e, n) => {
    if (!editable) return;
    e.stopPropagation();
    e.preventDefault();
    onMoveStart?.(n.key);
    movedRef.current = false;
    const origin = rectOf2(), sc = scrollAt(), start = toCanvas(e, origin, sc), ox = start.x - Number(n.x), oy = start.y - Number(n.y);
    startDrag(e, () => {
      if (!ptrRef.current) return;
      const p = toCanvas(ptrRef.current, origin, sc);
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      if (Math.abs(p.x - start.x) + Math.abs(p.y - start.y) > 2) movedRef.current = true;
      onMove?.(n.key, { x: Math.round(p.x - ox), y: Math.round(p.y - oy) });
    });
  };
  const anchorDown = (e, n) => {
    if (!editable) return;
    e.stopPropagation();
    e.preventDefault();
    const fromKey = n.key, origin = rectOf2(), sc = scrollAt(), start = toCanvas(e, origin, sc);
    setLink({ fromKey, x: start.x, y: start.y });
    startDrag(e, () => {
      if (!ptrRef.current) return;
      const p = toCanvas(ptrRef.current, origin, sc);
      setLink((l3) => l3 ? { ...l3, x: p.x, y: p.y } : l3);
    }, (ev) => {
      setLink(null);
      const target = nodeAt(toCanvas(ev, origin, sc), fromKey);
      if (target) onConnect?.(fromKey, target.key);
    });
  };
  const selectNode = (e, key) => {
    e.stopPropagation();
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    onSelect?.({ kind: "node", key });
  };
  const linkPath = (0, import_react33.useMemo)(() => {
    const a = link && pos.get(link.fromKey);
    if (!a || !link) return null;
    const s = wfSizeOf(a.nodeRole), x1 = a.x + s.w / 2, y1 = a.y + s.h, my = (y1 + link.y) / 2;
    return `M${x1},${y1} C${x1},${my} ${link.x},${my} ${link.x},${link.y}`;
  }, [link, pos]);
  return /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-wfc-wrap" + (editable ? "" : " readonly"), ref: wrapRef, onClick: () => onSelect?.(null), role: "application", "aria-label": tr(editable ? "workflows.editor.canvasTitle" : "workflows.editor.previewCanvasTitle") }, /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-wfc-inner", style: { width: Math.round(span.w * scale), height: Math.round(span.h * scale) } }, /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-wfc", style: { width: span.w, height: span.h, transform: `scale(${scale})`, transformOrigin: "top left" } }, /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-wfc-frame", ref: canvasRef, style: { position: "absolute", left: -span.minX, top: -span.minY, width: size.w, height: size.h } }, /* @__PURE__ */ import_react33.default.createElement("svg", { viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": "true" }, /* @__PURE__ */ import_react33.default.createElement("defs", null, /* @__PURE__ */ import_react33.default.createElement(ArrowMarker, { id: "pl-wf-arrow", color: "var(--dsw-alias-label-secondary)" }), /* @__PURE__ */ import_react33.default.createElement(ArrowMarker, { id: "pl-wf-arrow-rework", color: "var(--dsw-alias-state-warn-primary)" })), (edges || []).map((e, i) => {
    const a = pos.get(e.fromKey), b = pos.get(e.toKey);
    if (!a || !b) return null;
    const kind = e.kind || "flow", g = wfEdgePath(a, b, kind, kind === "rework" ? wfReworkBulge(rowOf, edges, e.fromKey, e.toKey) : 0), label = e.label || (kind === "rework" && e.maxIterations ? tr("canvas.reworkTag", { n: e.maxIterations }) : "");
    return /* @__PURE__ */ import_react33.default.createElement(import_react33.default.Fragment, { key: "e" + i }, /* @__PURE__ */ import_react33.default.createElement("path", { className: "wire" + (kind === "rework" ? " rework" : "") + (selEdge === i ? " sel" : ""), d: g.d, markerEnd: kind === "rework" ? "url(#pl-wf-arrow-rework)" : "url(#pl-wf-arrow)" }), /* @__PURE__ */ import_react33.default.createElement("path", { className: "hit", d: g.d, onClick: (ev) => {
      ev.stopPropagation();
      onSelect?.({ kind: "edge", index: i });
    } }), label ? /* @__PURE__ */ import_react33.default.createElement("text", { className: "elabel" + (kind === "rework" ? " rework" : ""), x: g.lx, y: g.ly, textAnchor: "middle" }, label) : null);
  }), linkPath ? /* @__PURE__ */ import_react33.default.createElement("path", { className: "wire sel", d: linkPath, markerEnd: "url(#pl-wf-arrow)" }) : null), display.map((n) => {
    const marker = n.nodeRole === "start" || n.nodeRole === "end", sel = selNode === n.key, btnProps = editable ? { role: "button", tabIndex: 0 } : {};
    if (marker) return /* @__PURE__ */ import_react33.default.createElement("div", { key: n.key, className: "pl-wfc-node pl-wfc-marker" + (n.nodeRole === "end" ? " end" : "") + (sel ? " sel" : ""), style: { left: n.x, top: n.y, width: 46, height: 46 }, onClick: (e) => selectNode(e, n.key), onMouseDown: (e) => down(e, n), ...btnProps }, /* @__PURE__ */ import_react33.default.createElement("span", { className: "ic" }, n.nodeRole === "start" ? "▶" : "■"), /* @__PURE__ */ import_react33.default.createElement("span", { className: "lb" }, n.name || tr(n.nodeRole === "start" ? "canvas.startLabel" : "canvas.endLabel")), editable && n.nodeRole === "start" ? /* @__PURE__ */ import_react33.default.createElement("span", { className: "pl-wfc-anchor", title: tr("workflows.editor.dragToConnect"), onMouseDown: (e) => anchorDown(e, n) }) : null);
    const resolved = resolveNodeAgent(n, defaultL1, agentMap, sessions);
    const l1Node = resolved.isL1;
    const agent = resolved.agent;
    const who = l1Node ? resolved.name || tr("workflows.editor.currentL1") : resolved.name || tr("common.unassigned");
    return /* @__PURE__ */ import_react33.default.createElement("div", { key: n.key, className: "pl-wfc-node" + (sel ? " sel" : ""), style: { left: n.x, top: n.y }, onClick: (e) => selectNode(e, n.key), onMouseDown: (e) => down(e, n), ...btnProps }, /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-wfc-card" + (n.kind === "human" ? " human" : n.kind === "collab" ? " collab" : "") }, /* @__PURE__ */ import_react33.default.createElement("div", { className: "wfc-who" }, agent ? /* @__PURE__ */ import_react33.default.createElement("span", { className: "pl-wfc-ava", title: editable ? tr("workflows.inspector.assignField") : void 0, onDoubleClick: editable && onAvatarPick ? (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      onAvatarPick(n.key);
    } : void 0 }, /* @__PURE__ */ import_react33.default.createElement(Avatar, { agent, size: 32 })) : /* @__PURE__ */ import_react33.default.createElement("span", { className: "pl-avatar pl-avatar-fallback", style: { width: 32, height: 32, minWidth: 32, borderRadius: 9 } }, l1Node ? "L1" : "?"), /* @__PURE__ */ import_react33.default.createElement("span", { className: "w", title: who }, who)), /* @__PURE__ */ import_react33.default.createElement("div", { className: "n" }, n.name || tr("workflows.editor.unnamedNode")), /* @__PURE__ */ import_react33.default.createElement("div", { className: "badges" }, /* @__PURE__ */ import_react33.default.createElement(NodeKindIcon, { kind: n.kind, size: 10 }), l1Node ? /* @__PURE__ */ import_react33.default.createElement("span", { className: "l1" }, tr("canvas.l1Badge")) : null), /* @__PURE__ */ import_react33.default.createElement("div", { className: "p" + (n.kind !== "human" && !String(n.prompt || "").trim() ? " miss" : "") }, String(n.prompt || "").trim() || tr(n.kind === "human" ? "workflows.editor.humanGate" : "canvas.noPrompt"))), editable && n.nodeRole !== "end" ? /* @__PURE__ */ import_react33.default.createElement("span", { className: "pl-wfc-anchor", title: tr("workflows.editor.dragToConnect"), onMouseDown: (e) => anchorDown(e, n) }) : null);
  })))), /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-wfc-foot", style: { padding: "6px 2px 0" }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react33.default.createElement("button", { className: "pl-mini", onClick: fit, title: tr("workflows.editor.fitAria") }, tr("workflows.editor.fitWindow")), /* @__PURE__ */ import_react33.default.createElement("span", null, tr(editable ? "workflows.editor.editHint" : "workflows.editor.previewHint")), editable ? /* @__PURE__ */ import_react33.default.createElement("span", { className: "pl-wf-foot-hint" }, tr("workflows.editor.autoLayoutHint")) : null));
}

// src/client/features/workflows/WorkflowInspector.tsx
var import_react34 = __toESM(require_react(), 1);
var Fld = ({ label, children, hint, error }) => /* @__PURE__ */ import_react34.default.createElement(Field, { label, hint, error }, children);
var AgentSelectField = ({ label, agent, fallback, name, desc, placeholder, onOpen, compact }) => compact ? /* @__PURE__ */ import_react34.default.createElement(SearchPick, { compact: true, onOpen, ariaLabel: label }) : /* @__PURE__ */ import_react34.default.createElement(Fld, { label }, /* @__PURE__ */ import_react34.default.createElement(
  SearchPick,
  {
    onOpen,
    name: name || "",
    desc: desc || "",
    placeholder: placeholder || "",
    ariaLabel: label,
    avatar: agent ? /* @__PURE__ */ import_react34.default.createElement(Avatar, { agent, size: 18 }) : null,
    fallback: fallback || "·"
  }
));
function WorkflowInspector({ draft, agents, checks, sel, onSelect, mutate, patchNode, patchEdge, addEdge, removeSelection, onOpenPicker, onOpenSkillConfig, onError, onNewSession, onManageSessions }) {
  const [addTarget, setAddTarget] = (0, import_react34.useState)("");
  (0, import_react34.useEffect)(() => {
    setAddTarget("");
  }, [sel]);
  const list = agents || [], l1Owner = (0, import_react34.useMemo)(() => l1OwnerOf(draft, list), [draft, list]);
  const agentName = (a) => a ? a.displayName || a.name : "", roleOf = (a) => String(a?.name || "").trim() || tr("workflows.inspector.noRole");
  const nodeName = (key) => (draft.nodes.find((n) => n.key === key) || {}).name || key;
  const sessions = draft.sessions || [];
  const currentAgent = (n) => resolveNodeAgent(n, draft, list, sessions).agent;
  const selectedNode = sel?.kind === "node" ? draft.nodes.find((n) => n.key === sel.key) : null, selectedEdge = sel?.kind === "edge" ? draft.edges[sel.index] : null;
  const allowedSessionKinds = (k) => k === "human" ? ["human"] : ["agent", "l1_owner"];
  const changeKind = (n, kind) => {
    if (kind !== "agent" && kind !== "human" && kind !== "collab") return;
    const cur = currentAgent(n), patch = { kind };
    if (kind === "human") {
      patch.assigneeKind = "human";
      if (cur && cur.kind !== "human") patch.agentId = null;
    } else {
      patch.assigneeKind = kind === "agent" && n.assigneeKind === "l1_owner" ? "l1_owner" : "agent";
      if (cur && cur.kind === "human") patch.agentId = null;
    }
    const sess = sessionOf(n);
    if (sess && !allowedSessionKinds(kind).includes(sess.kind)) {
      patch.sessionKey = null;
      onError(tr("workflows.sessionClearedOnType"));
    }
    patchNode(n.key, patch);
  };
  const sessionOf = (n) => sessions.find((s) => s.key === n.sessionKey) || null;
  const sessionLabel = sessionLabelOf;
  const sessionOrder = (0, import_react34.useMemo)(() => sessionOrderOf(draft, list), [draft, list]);
  const agentSessions = () => sessions.filter((s) => s.kind === "agent" || s.kind === "l1_owner");
  const humanSessions = () => sessions.filter((s) => s.kind === "human");
  const SessionField = ({ n, extraControl }) => {
    const cur = sessionOf(n), isHuman = n.kind === "human";
    const dangling = !cur && n.agentId && !list.find((a) => a.id === n.agentId);
    return /* @__PURE__ */ import_react34.default.createElement(
      FieldBlock,
      {
        label: tr("workflows.sessionField"),
        value: cur ? renderBoundAgent(cur, cur.kind === "l1_owner") : void 0,
        control: /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, /* @__PURE__ */ import_react34.default.createElement(
          Select,
          {
            value: n.sessionKey || "",
            ariaLabel: tr("workflows.sessionField"),
            onChange: (v) => {
              if (v === "__new") {
                onNewSession?.(n.key);
                return;
              }
              const s = sessions.find((x2) => x2.key === v);
              if (s) bindSession(n, s);
            }
          },
          /* @__PURE__ */ import_react34.default.createElement("option", { value: "" }, tr("workflows.sessionUnassigned")),
          cur ? /* @__PURE__ */ import_react34.default.createElement("option", { value: cur.key }, sessionLabel(cur)) : null,
          isHuman ? humanSessions().sort(sessionOrder).filter((s) => s.key !== cur?.key).map((s) => /* @__PURE__ */ import_react34.default.createElement("option", { key: s.key, value: s.key }, sessionLabel(s))) : /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, agentSessions().sort(sessionOrder).filter((s) => s.key !== cur?.key).map((s) => /* @__PURE__ */ import_react34.default.createElement("option", { key: s.key, value: s.key }, sessionLabel(s))), /* @__PURE__ */ import_react34.default.createElement("option", { value: "__new" }, tr("workflows.sessionNew")))
        ), extraControl || null),
        hint: cur ? tr("workflows.sessionReuse", { name: sessionLabel(cur) }) : void 0,
        error: dangling ? tr("workflows.sessionAgentDeleted") : void 0
      }
    );
  };
  const bindSession = (n, s) => patchNode(n.key, s.kind === "l1_owner" ? { sessionKey: "l1", assigneeKind: "l1_owner", agentId: null } : { sessionKey: s.key, assigneeKind: s.kind === "human" ? "human" : "agent", agentId: s.agentId || null });
  const renderEdge = (e, index) => /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, /* @__PURE__ */ import_react34.default.createElement("h3", null, tr("workflows.inspector.edgeProps")), /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("canvas.edgeFrom"),
      value: /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: nodeName(e.fromKey) }),
      control: /* @__PURE__ */ import_react34.default.createElement(Select, { value: e.fromKey, onChange: (v) => patchEdge(index, { fromKey: v }), ariaLabel: tr("canvas.edgeFrom") }, draft.nodes.filter((n) => n.nodeRole !== "end").map((n) => /* @__PURE__ */ import_react34.default.createElement("option", { key: n.key, value: n.key }, n.name || n.key)))
    }
  ), /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("canvas.edgeTo"),
      value: /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: nodeName(e.toKey) }),
      control: /* @__PURE__ */ import_react34.default.createElement(Select, { value: e.toKey, onChange: (v) => patchEdge(index, { toKey: v }), ariaLabel: tr("canvas.edgeTo") }, draft.nodes.filter((n) => n.nodeRole !== "start").map((n) => /* @__PURE__ */ import_react34.default.createElement("option", { key: n.key, value: n.key }, n.name || n.key)))
    }
  ), /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.typeLabel"),
      value: /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: tr((e.kind || "flow") === "rework" ? "workflows.inspector.kindRework" : "workflows.inspector.kindFlow") }),
      control: /* @__PURE__ */ import_react34.default.createElement(Select, { value: e.kind || "flow", onChange: (v) => patchEdge(index, v === "rework" ? { kind: "rework", maxIterations: Number(e.maxIterations) || 1 } : { kind: "flow", guardJson: "", maxIterations: 0 }) }, /* @__PURE__ */ import_react34.default.createElement("option", { value: "flow" }, tr("workflows.inspector.kindFlow")), /* @__PURE__ */ import_react34.default.createElement("option", { value: "rework" }, tr("workflows.inspector.kindRework")))
    }
  ), (e.kind || "flow") === "rework" ? /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.guardField"),
      value: /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: wfGuardText(e.guardJson) || tr("common.unset") }),
      control: /* @__PURE__ */ import_react34.default.createElement(TextArea, { value: wfGuardText(e.guardJson), rows: 2, placeholder: tr("workflows.inspector.guardPlaceholder"), onChange: (v) => patchEdge(index, { guardJson: wfGuardJson(v) }), ariaLabel: tr("workflows.inspector.guardField") })
    }
  ), /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.maxIterField"),
      value: /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: String(e.maxIterations || 1) }),
      control: /* @__PURE__ */ import_react34.default.createElement(TextInput, { value: e.maxIterations || 1, onChange: (v) => patchEdge(index, { maxIterations: Math.max(1, Number(v) || 1) }), ariaLabel: tr("workflows.inspector.maxIterField") })
    }
  ), /* @__PURE__ */ import_react34.default.createElement("div", { className: "pl-fk-hint" }, tr("workflows.inspector.reworkHint"))) : null, /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.labelField"),
      value: /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: e.label || tr("common.unset") }),
      control: /* @__PURE__ */ import_react34.default.createElement(TextInput, { value: e.label || "", onChange: (v) => patchEdge(index, { label: v }), ariaLabel: tr("workflows.inspector.labelField") })
    }
  ), /* @__PURE__ */ import_react34.default.createElement(ButtonRow, null, /* @__PURE__ */ import_react34.default.createElement("button", { className: "pl-mini", onClick: () => onSelect(null) }, tr("workflows.inspector.clearSelection")), /* @__PURE__ */ import_react34.default.createElement("button", { className: "pl-mini danger", onClick: removeSelection }, tr("workflows.inspector.deleteEdge"))));
  const renderBoundAgent = (s, isL1Session) => {
    const agent = displayAgentForSession(s, draft, list);
    return /* @__PURE__ */ import_react34.default.createElement("div", { className: "pl-card pl-bound-agent", "data-bound-agent": s.key, style: { padding: 8 } }, /* @__PURE__ */ import_react34.default.createElement("div", { className: "pl-flex", style: { gap: 8 } }, /* @__PURE__ */ import_react34.default.createElement(Avatar, { agent, size: 22 }), /* @__PURE__ */ import_react34.default.createElement("span", null, agentName(agent)), /* @__PURE__ */ import_react34.default.createElement("span", { className: "pl-muted pl-mono", style: { marginLeft: "auto" } }, agent.name), isL1Session ? /* @__PURE__ */ import_react34.default.createElement("span", { className: "pl-badge L1" }, tr("canvas.l1Badge")) : null), /* @__PURE__ */ import_react34.default.createElement("div", { className: "pl-agent-note", style: { marginTop: 4 } }, tr("workflows.sessionField"), " ", s.name || s.key));
  };
  const renderNode = (n) => {
    const marker = n.nodeRole === "start" || n.nodeRole === "end", outs = draft.edges.map((e, i) => ({ e, i })).filter((x2) => x2.e.fromKey === n.key);
    const assigned = currentAgent(n);
    const curSession = sessionOf(n);
    const isL1 = n.assigneeKind === "l1_owner" || !n.agentId;
    const l1Agent = isL1 ? l1Owner.agent : null;
    const promptLabel = tr(!marker && n.kind === "human" ? "workflows.inspector.noteField" : "workflows.inspector.promptField");
    return /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, /* @__PURE__ */ import_react34.default.createElement("h3", { style: { display: "flex", alignItems: "center", gap: 8 } }, marker ? tr(n.nodeRole === "start" ? "workflows.inspector.startNode" : "workflows.inspector.endNode") : tr("workflows.inspector.nodeProps"), /* @__PURE__ */ import_react34.default.createElement("button", { className: "pl-mini", style: { marginLeft: "auto" }, onClick: () => onSelect(null), title: tr("workflows.inspector.toWorkflowEdit") }, tr("workflows.inspector.toWorkflowEdit"))), /* @__PURE__ */ import_react34.default.createElement(FieldBlock, { label: tr("agents.nameField"), control: /* @__PURE__ */ import_react34.default.createElement(TextInput, { value: n.name, onChange: (v) => patchNode(n.key, { name: v }), ariaLabel: tr("agents.nameField") }) }), marker ? /* @__PURE__ */ import_react34.default.createElement("div", { className: "hint" }, tr(n.nodeRole === "start" ? "workflows.inspector.startDesc" : "workflows.inspector.endDesc")) : /* @__PURE__ */ import_react34.default.createElement(FieldBlock, { label: tr("workflows.inspector.typeLabel"), control: /* @__PURE__ */ import_react34.default.createElement(
      Segment,
      {
        value: n.kind,
        ariaLabel: tr("workflows.inspector.typeLabel"),
        onChange: (v) => changeKind(n, v),
        options: [{ value: "agent", label: tr("workflows.kind.agent"), icon: /* @__PURE__ */ import_react34.default.createElement(KindAgentIco, { size: 16 }) }, { value: "human", label: tr("workflows.kind.human"), icon: /* @__PURE__ */ import_react34.default.createElement(KindHumanIco, { size: 16 }) }, { value: "collab", label: tr("workflows.kind.collab"), icon: /* @__PURE__ */ import_react34.default.createElement(KindCollabIco, { size: 16 }) }]
      }
    ) }), n.nodeRole === "end" ? /* @__PURE__ */ import_react34.default.createElement(Fld, { label: tr("workflows.inspector.outcomeField") }, /* @__PURE__ */ import_react34.default.createElement(Select, { value: n.outcome || "success", onChange: (v) => patchNode(n.key, { outcome: v }), ariaLabel: tr("workflows.inspector.outcomeField") }, /* @__PURE__ */ import_react34.default.createElement("option", { value: "success" }, "success"), /* @__PURE__ */ import_react34.default.createElement("option", { value: "cancel" }, "cancel"), /* @__PURE__ */ import_react34.default.createElement("option", { value: "abort" }, "abort"))) : null, !marker && (n.kind === "agent" || n.kind === "collab") ? /* @__PURE__ */ import_react34.default.createElement(SessionField, { n, extraControl: !curSession ? /* @__PURE__ */ import_react34.default.createElement(
      AgentSelectField,
      {
        label: tr("workflows.inspector.assignField"),
        agent: isL1 ? l1Agent : assigned,
        fallback: "L1",
        name: isL1 ? l1Owner.name || tr("workflows.editor.currentL1") : assigned ? agentName(assigned) : n.agentName || tr("workflows.inspector.assignedShared"),
        desc: isL1 ? tr("canvas.l1Badge") : assigned ? roleOf(assigned) : "",
        placeholder: tr("workflows.inspector.assignField"),
        onOpen: () => onOpenPicker({ mode: "agent", nodeKey: n.key })
      }
    ) : null }) : null, !marker && n.kind === "human" ? /* @__PURE__ */ import_react34.default.createElement(SessionField, { n, extraControl: !curSession ? /* @__PURE__ */ import_react34.default.createElement(AgentSelectField, { label: tr("workflows.inspector.assignHumanLabel"), agent: assigned, fallback: "·", name: assigned ? agentName(assigned) : n.agentName || "", desc: assigned ? roleOf(assigned) : "", placeholder: tr("workflows.inspector.humanPlaceholder"), onOpen: () => onOpenPicker({ mode: "human", nodeKey: n.key }) }) : null }) : null, /* @__PURE__ */ import_react34.default.createElement(FieldBlock, { label: promptLabel, control: /* @__PURE__ */ import_react34.default.createElement("div", { className: "pl-fk-prompt" }, /* @__PURE__ */ import_react34.default.createElement(PromptField, { value: n.prompt || "", height: 200, onChange: (v) => patchNode(n.key, { prompt: v }), ariaLabel: promptLabel })) }), marker || n.kind !== "human" ? /* @__PURE__ */ import_react34.default.createElement(
      FieldBlock,
      {
        label: tr("workflows.inspector.skillsLabel"),
        value: /* @__PURE__ */ import_react34.default.createElement(Chips, { items: (n.ownedSkills || []).map((o) => ({ key: "own:" + o.name, label: o.name, owned: true })).concat(strListOf(n.skills).filter((sk) => !(n.ownedSkills || []).some((o) => o.name === sk)).map((sk) => ({ key: sk, label: sk, onRemove: () => patchNode(n.key, { skills: strListOf(n.skills).filter((x2) => x2 !== sk) }), removeLabel: tr("agents.removeSkill", { s: sk }) }))), emptyText: tr("workflows.inspector.emptySkills") }),
        control: /* @__PURE__ */ import_react34.default.createElement(AddAction, { label: tr("workflows.inspector.configSkill"), onClick: () => onOpenSkillConfig(n.key) })
      }
    ) : null, marker ? /* @__PURE__ */ import_react34.default.createElement("div", { className: "hint" }, tr("workflows.inspector.markerRunsByL1")) : /* @__PURE__ */ import_react34.default.createElement(
      FieldBlock,
      {
        label: tr("workflows.inspector.outEdges"),
        value: outs.length ? /* @__PURE__ */ import_react34.default.createElement(RowList, { ariaLabel: tr("workflows.inspector.outEdges") }, outs.map(({ e, i }) => /* @__PURE__ */ import_react34.default.createElement(Row, { key: i, keyId: i, primary: /* @__PURE__ */ import_react34.default.createElement("button", { className: "edge-row", onClick: () => onSelect({ kind: "edge", index: i }) }, tr("workflows.inspector.outEdgeItem", { target: nodeName(e.toKey), kind: (e.kind || "flow") === "rework" ? tr("gate.rework") + (e.maxIterations ? ` ≤${e.maxIterations}` : "") : "flow" })) }))) : /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: tr("workflows.inspector.noOutEdges") }),
        control: /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, /* @__PURE__ */ import_react34.default.createElement(Select, { value: addTarget, onChange: (v) => setAddTarget(v), ariaLabel: tr("workflows.inspector.addOutEdge") }, /* @__PURE__ */ import_react34.default.createElement("option", { value: "" }, tr("workflows.inspector.targetPlaceholder")), draft.nodes.filter((x2) => x2.key !== n.key && x2.nodeRole !== "start").map((x2) => /* @__PURE__ */ import_react34.default.createElement("option", { key: x2.key, value: x2.key }, x2.name || x2.key))), /* @__PURE__ */ import_react34.default.createElement(AddAction, { label: tr("common.add"), disabled: !addTarget, onClick: () => {
          if (addTarget) addEdge(n.key, addTarget, "flow");
          setAddTarget("");
        } }))
      }
    ), /* @__PURE__ */ import_react34.default.createElement(ButtonRow, null, /* @__PURE__ */ import_react34.default.createElement("button", { className: "pl-mini", onClick: () => onSelect(null) }, tr("workflows.inspector.clearSelection")), !marker ? /* @__PURE__ */ import_react34.default.createElement("button", { className: "pl-mini danger", onClick: removeSelection }, tr("workflows.inspector.deleteNode")) : null));
  };
  const ownerAgent = list.find((a) => a.id === draft.defaultL1AgentId) || null;
  const renderGraph = () => /* @__PURE__ */ import_react34.default.createElement(import_react34.default.Fragment, null, /* @__PURE__ */ import_react34.default.createElement(FieldBlock, { label: tr("agents.nameField"), control: /* @__PURE__ */ import_react34.default.createElement(TextInput, { value: draft.name, onChange: (v) => mutate((d) => ({ ...d, name: v })), ariaLabel: tr("agents.nameField") }) }), /* @__PURE__ */ import_react34.default.createElement(FieldBlock, { label: tr("tasks.descLabel"), control: /* @__PURE__ */ import_react34.default.createElement(TextArea, { value: draft.description, rows: 8, className: "pl-wf-desc", placeholder: tr("workflows.inspector.namePlaceholder"), onChange: (v) => mutate((d) => ({ ...d, description: v })), ariaLabel: tr("tasks.descLabel") }) }), /* @__PURE__ */ import_react34.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.ownerLabel"),
      value: ownerAgent ? /* @__PURE__ */ import_react34.default.createElement(ValueEntity, { avatar: /* @__PURE__ */ import_react34.default.createElement(Avatar, { agent: ownerAgent, size: 22 }), name: agentName(ownerAgent), slug: ownerAgent.name }) : /* @__PURE__ */ import_react34.default.createElement(ValueText, { primary: tr("workflows.inspector.assignedShared") }),
      control: /* @__PURE__ */ import_react34.default.createElement("button", { className: "pl-button pl-owner-change", onClick: () => onOpenPicker({ mode: "owner" }) }, tr("workflows.inspector.changeOwner"))
    }
  ), /* @__PURE__ */ import_react34.default.createElement("div", { className: "stat", style: { fontSize: "var(--pl-font-micro)" } }, /* @__PURE__ */ import_react34.default.createElement("span", { className: "pill" }, tr("workflows.nodeCount", { n: draft.nodes.length })), /* @__PURE__ */ import_react34.default.createElement("span", { className: "pill" }, tr("workflows.reworkCount", { n: draft.edges.filter((e) => (e.kind || "flow") === "rework").length }))), renderSessions(), /* @__PURE__ */ import_react34.default.createElement(FieldBlock, { label: tr("workflows.inspector.validationTitle"), value: /* @__PURE__ */ import_react34.default.createElement("div", { className: "check" }, checks.map((c) => /* @__PURE__ */ import_react34.default.createElement("span", { key: c.key, className: c.ok ? "ok" : "bad", title: c.reason }, `${c.ok ? "✓" : "✗"} ${c.label}`))) }));
  const renderSessions = () => {
    return /* @__PURE__ */ import_react34.default.createElement(
      Section,
      {
        title: tr("workflows.sessionsTitle"),
        ariaLabel: tr("workflows.sessionsTitle"),
        actions: /* @__PURE__ */ import_react34.default.createElement("button", { type: "button", className: "pl-mini pl-manage-sessions-btn", onClick: () => onManageSessions?.() }, tr("workflows.manageSessions"))
      },
      /* @__PURE__ */ import_react34.default.createElement("table", { className: "pl-session-table", "aria-label": tr("workflows.sessionsTitle") }, /* @__PURE__ */ import_react34.default.createElement("thead", null, /* @__PURE__ */ import_react34.default.createElement("tr", null, /* @__PURE__ */ import_react34.default.createElement("th", null, tr("workflows.sessionColSession")), /* @__PURE__ */ import_react34.default.createElement("th", null, tr("workflows.sessionColModel")))), /* @__PURE__ */ import_react34.default.createElement("tbody", null, [...sessions].sort(sessionOrder).map((s) => {
        const isL1 = s.kind === "l1_owner" || s.key === "l1";
        const isHuman = s.kind === "human";
        const agent = displayAgentForSession(s, draft, list);
        const modelText = isHuman ? "—" : s.model ? formatModelOption(s.model) : tr("workflows.sessionModelInherit");
        return /* @__PURE__ */ import_react34.default.createElement("tr", { key: s.key, className: "pl-session-tr", "data-session-row": s.key }, /* @__PURE__ */ import_react34.default.createElement("td", { className: "pl-session-td-main" }, /* @__PURE__ */ import_react34.default.createElement("div", { className: "pl-session-tr-name", title: sessionLabel(s) }, /* @__PURE__ */ import_react34.default.createElement("span", { className: "txt" }, sessionLabel(s)), isL1 ? /* @__PURE__ */ import_react34.default.createElement("span", { className: "pl-badge L1" }, "L1") : null), /* @__PURE__ */ import_react34.default.createElement(SessionAgentInline, { agent, size: 16 })), /* @__PURE__ */ import_react34.default.createElement("td", { className: "pl-session-td-model", title: s.model || modelText }, /* @__PURE__ */ import_react34.default.createElement("span", { className: s.model ? "pl-mono" : "pl-muted" }, modelText)));
      })))
    );
  };
  return /* @__PURE__ */ import_react34.default.createElement("aside", { className: "pl-wf-inspector", "aria-label": tr("workflows.inspector.title") }, selectedEdge ? renderEdge(selectedEdge, sel.index) : selectedNode ? renderNode(selectedNode) : renderGraph());
}

// src/client/features/workflows/AgentPicker.tsx
var import_react35 = __toESM(require_react(), 1);
function AgentPicker({ title, scope, agents, mode, currentL1, currentKey, onPick, onClose }) {
  const [q, setQ] = (0, import_react35.useState)(""), needle = q.trim().toLowerCase();
  const pool = (agents || []).filter((a) => !isShared(a.id) && (mode === "human" ? a.kind === "human" : a.kind !== "human"));
  const list = !needle ? pool : pool.filter((a) => [a.displayName, a.name, a.role].join(" ").toLowerCase().includes(needle));
  const row = (key, agent, label, desc, tag, on2, pick2) => /* @__PURE__ */ import_react35.default.createElement("button", { key, type: "button", role: "option", "aria-selected": on2, className: "pl-wf-agentsel-row" + (on2 ? " on" : ""), onClick: pick2 }, agent ? /* @__PURE__ */ import_react35.default.createElement(Avatar, { agent, size: 32 }) : /* @__PURE__ */ import_react35.default.createElement("span", { className: "pl-avatar pl-avatar-fallback" }, "L1"), /* @__PURE__ */ import_react35.default.createElement("span", { className: "who" }, /* @__PURE__ */ import_react35.default.createElement("span", { className: "n" }, label), desc ? /* @__PURE__ */ import_react35.default.createElement("span", { className: "r" }, desc) : null), tag ? /* @__PURE__ */ import_react35.default.createElement("span", { className: "tag" }, tag) : null);
  const emptyText = needle ? tr("empty.noMatchAgents") : tr(mode === "human" ? "workflows.editor.noHumans" : "empty.agentsGlobal");
  return /* @__PURE__ */ import_react35.default.createElement(Modal, { onClose, label: title, scope: true }, /* @__PURE__ */ import_react35.default.createElement("div", { className: "pl-wf-agentsel" }, /* @__PURE__ */ import_react35.default.createElement("h2", null, title), /* @__PURE__ */ import_react35.default.createElement("input", { className: "pl-wf-agentsel-search", value: q, placeholder: tr("workflows.palette.searchPlaceholder"), "aria-label": tr("workflows.palette.searchPlaceholder"), onChange: (e) => setQ(e.target.value) }), /* @__PURE__ */ import_react35.default.createElement("div", { className: "pl-wf-agentsel-list", role: "listbox", "aria-label": title }, mode === "agent" ? row("__l1", null, tr("workflows.editor.currentL1"), currentL1 || "", null, currentKey === "__l1", () => onPick({ l1: true })) : null, list.map((a) => row(a.id, a, a.displayName || a.name || "?", String(a.name || "").trim() || tr("workflows.inspector.noRole"), srcTagOf(a, scope), currentKey === a.id, () => onPick({ agent: a }))), list.length ? null : /* @__PURE__ */ import_react35.default.createElement("div", { className: "empty" }, /* @__PURE__ */ import_react35.default.createElement("strong", null, emptyText), mode === "human" ? null : /* @__PURE__ */ import_react35.default.createElement("span", null, tr("empty.agentsGlobalHint"))))));
}

// src/client/features/workflows/WorkflowEditor.tsx
function isTypingTarget(el) {
  if (!el) return false;
  const tag = String(el.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable === true) return true;
  try {
    return !!el.closest?.('[contenteditable="true"],[contenteditable=""],[role="textbox"]');
  } catch {
    return false;
  }
}
function WorkflowEditor({ scope, graph, agents, act, setToast, onClose, onPublished, ctx, sessionId }) {
  useLang();
  const wf = useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }), { draft, sel, setSel, dirty, busy, version, status, baseVersion, checks } = wf;
  const [confirmExit, setConfirmExit] = (0, import_react36.useState)(false), [fullscreen, setFullscreen] = (0, import_react36.useState)(false), [picker, setPicker] = (0, import_react36.useState)(null);
  const [catalog, setCatalog] = (0, import_react36.useState)({ providers: [], skills: [] }), [skillTarget, setSkillTarget] = (0, import_react36.useState)(null), [sessionModalOpen, setSessionModalOpen] = (0, import_react36.useState)(false), [width, setWidth] = (0, import_react36.useState)(1200);
  const rootRef = (0, import_react36.useRef)(null), fsRef = (0, import_react36.useRef)(false);
  (0, import_react36.useEffect)(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply3 = () => setWidth(el.clientWidth || 1200);
    apply3();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", apply3);
      return () => window.removeEventListener("resize", apply3);
    }
    const ro = new ResizeObserver(apply3);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const layoutApi = typeof ctx?.layout?.openRightbar === "function" ? ctx.layout : null;
  const toggleFs = (next) => {
    if (layoutApi) try {
      layoutApi.openRightbar(!next, next);
    } catch {
    }
    fsRef.current = next;
    setFullscreen(next);
  };
  (0, import_react36.useEffect)(() => () => {
    if (fsRef.current) toggleFs(false);
  }, []);
  (0, import_react36.useEffect)(() => {
    if (!fullscreen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !picker && !skillTarget && !sessionModalOpen) {
        e.stopPropagation();
        toggleFs(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [fullscreen, picker, skillTarget, sessionModalOpen]);
  (0, import_react36.useEffect)(() => {
    setPicker(null);
  }, [sel]);
  (0, import_react36.useEffect)(() => {
    let alive = true;
    fetchCatalog(sessionId).then((d) => {
      if (alive && d) setCatalog(d);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [sessionId]);
  const requestClose = () => dirty ? setConfirmExit(true) : onClose(), saveAndExit = async () => {
    if ((await wf.saveDraft()).ok) onClose();
  };
  (0, import_react36.useEffect)(() => {
    const inEditor = () => {
      const r = rootRef.current, a = document.activeElement;
      return !!(r && a && (r === a || r.contains(a)));
    };
    const onKey = (e) => {
      if (picker || skillTarget || sessionModalOpen) return;
      const typing = isTypingTarget(document.activeElement) || isTypingTarget(e.target);
      if (e.key === "Escape") {
        if (typing || !confirmExit && !inEditor()) return;
        e.preventDefault();
        confirmExit ? setConfirmExit(false) : requestClose();
      } else if ((e.key === "Delete" || e.key === "Backspace") && !typing && inEditor() && sel) {
        e.preventDefault();
        wf.removeSelection();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, sel, confirmExit, draft, picker, skillTarget, sessionModalOpen]);
  const agentName = (a) => a ? a.displayName || a.name : "";
  const applyPick = (choice) => {
    const cur = picker;
    setPicker(null);
    if (!cur?.mode) return;
    if (cur.mode === "owner") {
      if (choice?.agent) wf.mutate((d) => ({ ...d, defaultL1AgentId: choice.agent.id, defaultL1Name: agentName(choice.agent) }));
      return;
    }
    if (!cur.nodeKey) return;
    if (choice?.l1) wf.patchNode(cur.nodeKey, { assigneeKind: "l1_owner", agentId: null });
    else if (choice?.agent) {
      if (cur.mode === "newSession") {
        wf.addSession(choice.agent, cur.nodeKey);
        return;
      }
      wf.patchNode(cur.nodeKey, cur.mode === "human" ? { agentId: choice.agent.id, assigneeKind: "human" } : { assigneeKind: "agent", agentId: choice.agent.id });
    }
  };
  const pickerNode = picker?.nodeKey ? draft.nodes.find((n) => n.key === picker.nodeKey) || null : null;
  const pickerCurrentKey = picker ? picker.mode === "owner" ? draft.defaultL1AgentId : picker.mode === "agent" && (!pickerNode || pickerNode.assigneeKind === "l1_owner" || !pickerNode.agentId) ? "__l1" : pickerNode?.agentId || "" : "";
  const defaultL1Agent = (agents || []).find((a) => a.id === draft.defaultL1AgentId) || null, skillNode = skillTarget ? draft.nodes.find((n) => n.key === skillTarget) : null;
  const allOk = checks.every((c) => c.ok), firstFail = checks.find((c) => !c.ok), failCount = checks.filter((c) => !c.ok).length;
  const fsLabel = tr(fullscreen ? "workflows.editor.exitFullscreen" : "workflows.editor.fullscreen"), ws = scope === "workspace";
  return /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-editor" + (width < 1080 ? " compact" : "") + (fullscreen ? " fs" : ""), ref: rootRef, role: "region", "aria-label": tr("workflows.editor.title", { name: draft.name || graph.name }) }, /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-editor-head" }, /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button pl-icon-btn", onClick: requestClose, "aria-label": tr("nav.backWorkflows"), title: tr("nav.backWorkflows") }, /* @__PURE__ */ import_react36.default.createElement(BackIcon, null)), /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-editor-title" }, /* @__PURE__ */ import_react36.default.createElement("span", { className: "t", title: draft.name }, draft.name || graph.name), /* @__PURE__ */ import_react36.default.createElement("span", { className: "pl-wf-ver" }, `v${version}`), /* @__PURE__ */ import_react36.default.createElement("span", { className: "pl-badge" + (status === "published" ? " L1" : "") }, status === "published" ? tr("workflows.badgePublished", { n: version }) : baseVersion || (version > 1 ? version - 1 : null) ? tr("workflows.badgeDraftBased", { n: baseVersion || version - 1 }) : tr("workflows.filterDraft")), dirty ? /* @__PURE__ */ import_react36.default.createElement("span", { className: "pl-wf-dirty" }, tr("workflows.editor.unsaved")) : null), /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-spacer" }), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button", disabled: busy || !wf.canUndo, onClick: wf.undo, title: tr("workflows.editor.undo") }, tr("workflows.editor.undo")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button", disabled: busy || !wf.canRedo, onClick: wf.redo, title: tr("workflows.editor.redo") }, tr("workflows.editor.redo")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button pl-icon-btn", onClick: () => toggleFs(!fullscreen), "aria-pressed": fullscreen, "aria-label": fsLabel, title: fsLabel }, /* @__PURE__ */ import_react36.default.createElement("svg", { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, fullscreen ? /* @__PURE__ */ import_react36.default.createElement(import_react36.default.Fragment, null, /* @__PURE__ */ import_react36.default.createElement("path", { d: "M6 2v4H2" }), /* @__PURE__ */ import_react36.default.createElement("path", { d: "M14 6h-4V2" }), /* @__PURE__ */ import_react36.default.createElement("path", { d: "M10 14v-4h4" }), /* @__PURE__ */ import_react36.default.createElement("path", { d: "M2 10h4v4" })) : /* @__PURE__ */ import_react36.default.createElement(import_react36.default.Fragment, null, /* @__PURE__ */ import_react36.default.createElement("path", { d: "M2 6V2h4" }), /* @__PURE__ */ import_react36.default.createElement("path", { d: "M10 2h4v4" }), /* @__PURE__ */ import_react36.default.createElement("path", { d: "M14 10v4h-4" }), /* @__PURE__ */ import_react36.default.createElement("path", { d: "M6 14H2v-4" })))), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button", disabled: busy, onClick: wf.saveDraft }, tr("workflows.editor.saveDraft")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button primary", disabled: busy || !allOk, title: allOk ? tr("workflows.editor.publishAria") : tr("workflows.editor.publishBlockedAria", { reason: firstFail?.reason || "" }), onClick: wf.publish }, tr("common.publish"))), confirmExit ? /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-confirm" }, /* @__PURE__ */ import_react36.default.createElement("span", null, tr("workflows.editor.exitConfirm")), /* @__PURE__ */ import_react36.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: saveAndExit }, tr("workflows.editor.saveExit")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button danger", disabled: busy, onClick: onClose }, tr("workflows.editor.discard")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-button", onClick: () => setConfirmExit(false) }, tr("common.cancel"))) : null, /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-editor-body" }, /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-canvas-main" }, /* @__PURE__ */ import_react36.default.createElement("div", { className: "pl-wf-canvas-tools" }, /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-mini", onClick: wf.autoLayout, title: tr("workflows.editor.autoLayoutAria") }, tr("workflows.editor.autoLayout")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-mini", onClick: () => wf.addNode("agent") }, tr("workflows.inspector.addAgentNode")), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-mini", onClick: () => wf.addNode("human") }, tr("workflows.inspector.addHumanNode")), /* @__PURE__ */ import_react36.default.createElement("span", { className: "pl-kind-legend", role: "list", "aria-label": tr("workflows.kindLegend") }, /* @__PURE__ */ import_react36.default.createElement(NodeKindIcon, { kind: "agent", size: 10 }), /* @__PURE__ */ import_react36.default.createElement(NodeKindIcon, { kind: "human", size: 10 }), /* @__PURE__ */ import_react36.default.createElement(NodeKindIcon, { kind: "collab", size: 10 })), /* @__PURE__ */ import_react36.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react36.default.createElement("button", { className: "pl-wf-check-pill " + (allOk ? "ok" : "bad"), onClick: () => setSel(null), title: allOk ? tr("workflows.publishable") : tr("workflows.fixCount", { n: failCount, first: firstFail?.reason || "" }) }, allOk ? tr("workflows.publishable") : `${tr("workflows.inspector.validationTitle")} ${failCount}`)), /* @__PURE__ */ import_react36.default.createElement(WorkflowCanvas, { nodes: draft.nodes, edges: draft.edges, agents: agents || [], sessions: draft.sessions, editable: true, selected: sel, onSelect: setSel, defaultL1: draft, onMoveStart: wf.beginDrag, onMove: wf.moveNode, onConnect: (from, to) => wf.addEdge(from, to, "flow"), onAvatarPick: (key) => setPicker({ mode: "agent", nodeKey: key }) })), /* @__PURE__ */ import_react36.default.createElement(WorkflowInspector, { draft, agents: agents || [], checks, sel, onSelect: setSel, mutate: wf.mutate, patchNode: wf.patchNode, patchEdge: wf.patchEdge, addEdge: wf.addEdge, removeSelection: wf.removeSelection, onOpenPicker: setPicker, onOpenSkillConfig: setSkillTarget, onError: (text2) => setToast({ text: text2, kind: "error" }), onNewSession: (nodeKey) => setPicker({ mode: "newSession", nodeKey }), onManageSessions: () => setSessionModalOpen(true) })), picker ? /* @__PURE__ */ import_react36.default.createElement(AgentPicker, { title: tr(picker.mode === "owner" ? "workflows.inspector.ownerLabel" : picker.mode === "human" ? "workflows.inspector.assignHumanLabel" : picker.mode === "newSession" ? "workflows.sessionNew" : "workflows.inspector.assignField"), scope, agents: agents || [], mode: picker.mode, currentL1: defaultL1Agent ? agentName(defaultL1Agent) : draft.defaultL1Name || "", currentKey: pickerCurrentKey, onPick: applyPick, onClose: () => setPicker(null) }) : null, sessionModalOpen ? /* @__PURE__ */ import_react36.default.createElement(SessionManageModal, { draft, agents: agents || [], catalog, renameSession: wf.renameSession, removeSession: wf.removeSession, setSessionModel: wf.setSessionModel, onClose: () => setSessionModalOpen(false) }) : null, skillNode ? /* @__PURE__ */ import_react36.default.createElement(
    SkillConfigDialog,
    {
      scope,
      skills: strListOf(skillNode.skills),
      ownedSkills: skillNode.ownedSkills || [],
      catalog,
      ownerRef: ws ? { kind: "node", graphName: graph.name, nodeKey: skillNode.key } : null,
      getWorkspaceSkill: ws ? (name) => skillAction("workspace", "skill.get", { name }, sessionId) : void 0,
      saveWorkspaceSkill: ws ? (payload) => skillAction("workspace", "skill.save", payload, sessionId) : void 0,
      deleteWorkspaceSkill: ws ? (name) => skillAction("workspace", "skill.delete", { name, owner: { kind: "node", graphName: graph.name, nodeKey: skillNode.key } }, sessionId) : void 0,
      onApply: (r) => wf.patchNode(skillNode.key, { skills: r.skills, ownedSkills: r.ownedSkills }),
      onClose: () => setSkillTarget(null)
    }
  ) : null);
}

// src/client/features/workflows/WorkflowWorkspace.tsx
function WorkflowWorkspace({ scope, graphs, agents, sessionId, act, busy, setToast, setDialog, selectedId, onSelect, copyToWorkspace, ctx, surface }) {
  const isGlobal = scope === "global", scopeKey = isGlobal ? "globalDesign" : "workspace";
  const inputRef = (0, import_react37.useRef)(null), libColRef = (0, import_react37.useRef)(null);
  const [query, setQuery] = (0, import_react37.useState)(""), [filter, setFilter] = (0, import_react37.useState)("all"), [activeId, setActiveId] = (0, import_react37.useState)(selectedId || null);
  const [editorGraph, setEditorGraph] = (0, import_react37.useState)(null), [importing, setImporting] = (0, import_react37.useState)(false), [tplOpen, setTplOpen] = (0, import_react37.useState)(false), [tplPicked, setTplPicked] = (0, import_react37.useState)(null), [tplStep, setTplStep] = (0, import_react37.useState)("pick");
  (0, import_react37.useEffect)(() => {
    if (selectedId && selectedId !== activeId) setActiveId(selectedId);
  }, [selectedId]);
  (0, import_react37.useEffect)(() => {
    const col = libColRef.current;
    if (!col || !activeId) return;
    Array.from(col.querySelectorAll("[data-gid]")).find((n) => n.getAttribute("data-gid") === activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [activeId]);
  const freshGraphs = () => latestStateOf(scopeKey)?.graphs || [], selectGraph = (id) => {
    setActiveId(id);
    onSelect?.(id);
  };
  const snapIds = () => new Set(freshGraphs().map((x2) => x2.id));
  const pickFresh = (before) => {
    const f = freshGraphs().find((x2) => !before.has(x2.id));
    if (f) selectGraph(f.id);
    return f;
  };
  const sorted = (0, import_react37.useMemo)(() => [...graphs || []].sort((a, b) => (b.updatedAt ? Date.parse(b.updatedAt) : 0) - (a.updatedAt ? Date.parse(a.updatedAt) : 0) || String(a.name || "").localeCompare(String(b.name || ""))), [graphs]);
  const q = query.trim().toLowerCase(), filtered = sorted.filter((g) => (!q || `${g.name || ""} ${g.description || ""}`.toLowerCase().includes(q)) && (filter === "changed" ? Boolean(g.hasUnpublishedChanges) : true));
  const own = filtered.filter((g) => !isShared(g.id));
  const templates = (0, import_react37.useMemo)(() => (graphs || []).filter((g) => isShared(g.id)), [graphs]);
  const tplIntro = (0, import_react37.useMemo)(() => {
    const g = templates.find((x2) => x2.id === tplPicked);
    if (!g) return null;
    const sharedMap = new Map((agents || []).filter((a) => isShared(a.id)).map((a) => [a.id, a]));
    const localSlugs = new Set((agents || []).filter((a) => !isShared(a.id)).map((a) => String(a.name || "")));
    const ids = new Set([g.defaultL1AgentId, ...(g.nodes || []).map((n) => n.agentId)].filter(Boolean));
    const missing = [], reused = [], seen = /* @__PURE__ */ new Set();
    for (const id of ids) {
      const a = sharedMap.get(id);
      if (!a || a.kind === "human" || seen.has(String(a.name || ""))) continue;
      seen.add(String(a.name || ""));
      if (!localSlugs.has(String(a.name || ""))) missing.push(a);
      else reused.push(a.displayName || a.name);
    }
    return { g, missing, reused };
  }, [tplPicked, templates, agents]);
  const pool = isGlobal ? filtered : own;
  const active = pool.find((g) => g.id === activeId) || null, filtering = Boolean(q) || filter !== "all", importClick = () => inputRef.current?.click();
  const removeGraph = async (g) => {
    if (!g || isGlobal || isShared(g.id)) return;
    if ((Number(g.taskCount) || 0) > 0) return setToast({ text: tr("workflows.archiveBlocked", { n: g.taskCount }), kind: "error" });
    const ar = await act("graph.archive", { graphId: g.id, confirm: true }, false);
    if (!ar.ok) {
      toastError(setToast, ar.error || ar.message || tr("toast.updated"), ar.code);
      return;
    }
    if (activeId === g.id) setActiveId(null);
    setToast({ text: tr("toast.workflowArchived") });
  };
  const editGraph = async (g) => {
    if (!g) return;
    if (!isGlobal && isShared(g.id)) return setToast({ text: tr("workflows.globalReadonlyAction"), kind: "error" });
    let target = g;
    if (g.versionStatus === "published") {
      if (!(await act("graph.newDraft", { graphId: g.id }, false)).ok) return;
      const fresh = freshGraphs().find((x2) => x2.id === g.id);
      if (fresh) {
        target = fresh;
        setToast({ text: tr("toast.draftCreated", { n: fresh.version }) });
      }
    }
    setEditorGraph(target);
  };
  const copyGraph = async (g) => {
    const id = g.sourceId || String(g.id).replace(/^shared:graph:/, "");
    if (isGlobal) {
      if (copyToWorkspace) await copyToWorkspace("workflow.instantiate", { graphId: id });
      return;
    }
    const before = snapIds(), r = await act("workflow.instantiate", { graphId: id }, false);
    if (r.ok) {
      pickFresh(before);
      setToast({ text: instantiateSummary(r.data?.result, tr) });
    }
  };
  const createWorkflow = () => setDialog({
    heading: tr(isGlobal ? "workflows.newShared" : "workflows.new"),
    confirmText: tr("common.create"),
    fields: [{ key: "name", label: tr("workflows.nameField"), type: "text", required: true, placeholder: tr("workflows.namePlaceholder") }, { key: "description", label: tr("workflows.descField"), type: "textarea" }],
    onSubmit: async (v) => {
      const before = snapIds(), r = await act("graph.create", { name: v.name, description: v.description }, false);
      if (!r.ok) return r;
      if (pickFresh(before)) setToast({ text: tr("toast.workflowCreated") });
      setDialog(null);
      return { ok: true };
    }
  });
  const importFile = async (file) => {
    if (!file) return;
    setImporting(true);
    const before = snapIds();
    try {
      const env = await call(isGlobal ? "/api/piline/global/import" : "/api/piline/import", { method: "POST", body: JSON.stringify({ workflow: JSON.parse(await file.text()), sessionId }) });
      await adoptState(scopeKey, env, sessionId);
      pickFresh(before);
      setToast({ text: tr(isGlobal ? "toast.workflowImportedShared" : "toast.workflowImported") });
    } catch (e) {
      toastError(setToast, e?.message || String(e), e?.code);
    } finally {
      setImporting(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  const exportGraph = async (g) => {
    try {
      const res = await call(isGlobal ? `/api/piline/global/export?graphId=${encodeURIComponent(g.id)}` : `/api/piline/export?graphId=${encodeURIComponent(g.id)}&sessionId=${encodeURIComponent(sessionId || "")}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" }));
      a.download = `${String(g.key || g.name || "workflow")}.piline.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
    } catch (e) {
      toastError(setToast, e?.message || String(e), e?.code);
    }
  };
  if (editorGraph) return /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wfws" }, /* @__PURE__ */ import_react37.default.createElement(WorkflowEditor, { scope, graph: editorGraph, agents: agents || [], act, setToast, ctx, sessionId, surface, onClose: () => setEditorGraph(null), onPublished: (id) => {
    setEditorGraph(null);
    selectGraph(id);
    setToast({ text: tr("toast.published") });
  } }));
  const createBtns = isGlobal ? /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, null, /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: importing, onClick: importClick }, importing ? tr("workflows.importing") : tr("common.import")), /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: createWorkflow }, tr("workflows.newShared"))) : /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, null, /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: createWorkflow }, tr("workflows.newBlank")), /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => {
    setTplPicked(null);
    setTplStep("pick");
    setTplOpen(true);
  }, "aria-haspopup": "dialog" }, tr("workflows.newFromTemplate")), /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: importing, onClick: importClick }, importing ? tr("workflows.importing") : tr("common.import")));
  const groupEmpty = () => filtering ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-group-empty" }, tr("empty.workflowSearch")) : isGlobal ? /* @__PURE__ */ import_react37.default.createElement(EmptyState, { className: "pl-agent-empty", title: tr("empty.workflows"), hint: /* @__PURE__ */ import_react37.default.createElement("span", null, tr("empty.workflowsSwHint")), actions: createBtns }) : /* @__PURE__ */ import_react37.default.createElement(EmptyState, { className: "pl-agent-empty", title: tr("empty.workflowsOwn"), hint: /* @__PURE__ */ import_react37.default.createElement("span", null, tr("empty.workflowsWwHint")), actions: createBtns });
  const groups = isGlobal ? [{ key: "global", title: tr("workflows.templateGroup"), list: filtered }] : [{ key: "own", title: tr("workflows.groupOwn"), list: own }];
  const confirmTemplate = async () => {
    const g = tplIntro?.g;
    if (!g) return;
    setTplOpen(false);
    await useTemplate(g);
  };
  const useTemplate = async (g) => {
    const id = g.sourceId || String(g.id).replace(/^shared:graph:/, ""), before = snapIds();
    const r = await act("workflow.instantiate", { graphId: id }, false);
    if (!r.ok) return toastError(setToast, r.error, r.code);
    pickFresh(before);
    setToast({ text: instantiateSummary(r.data?.result, tr) });
    setTplOpen(false);
  };
  const renderPreview = () => {
    if (!active) return /* @__PURE__ */ import_react37.default.createElement(EmptyState, { className: "pl-wf-empty pl-wf-preview-empty", title: tr("empty.preview"), hint: /* @__PURE__ */ import_react37.default.createElement("span", null, tr("empty.previewHint")) });
    const sharedRow = isShared(active.id), readOnly = !isGlobal && sharedRow, blocked = (Number(active.taskCount) || 0) > 0, hasWs = Boolean(latestWorkspaceSessionId());
    const checks = wfValidate({
      nodes: active.nodes || [],
      edges: active.edges || [],
      defaultL1AgentId: active.defaultL1AgentId,
      defaultL1Name: active.defaultL1Name,
      /* v0.4 M5：预览校验必须带上会话定义，否则 sessionKey 全判 unknown */
      sessions: active.sessions || []
    }, agents || []);
    const l1Name = l1OwnerOf(active, agents || []).name, nodes = active.nodes || [], agentMap = agentById(agents || []);
    return /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-preview-card" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-preview-head" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-actions" }, readOnly ? /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: () => copyGraph(active) }, tr("workflows.copyToWorkspace")) : /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: () => editGraph(active) }, tr(active.versionStatus === "published" ? "workflows.editNewDraft" : "common.edit")), isGlobal && !sharedRow ? /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: busy || !hasWs, title: tr(hasWs ? "workflows.copyToWorkspace" : "workflows.templateNeedWorkspace"), onClick: () => copyGraph(active) }, tr("workflows.copyToWorkspace")) : null, /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => exportGraph(active) }, tr("common.export")), !isGlobal && !sharedRow ? /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, { key: active.id }, /* @__PURE__ */ import_react37.default.createElement(ConfirmButton, { label: tr("workflows.archive"), confirmLabel: tr("workflows.archiveConfirm"), className: "pl-button danger", armedClassName: " armed", resetMs: 2500, disabled: busy || blocked, title: blocked ? tr("workflows.archiveBlocked", { n: active.taskCount }) : tr("workflows.archiveHint"), onConfirm: () => removeGraph(active) })) : null)), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-meta" }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "pill" }, tr("workflows.defaultL1Line", { name: l1Name || tr("common.unset") }))), readOnly ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-notice" }, tr("workflows.readonlyBanner")) : null, nodes.length ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-nodes", role: "list" }, nodes.map((n, i) => {
      const marker = n.nodeRole === "start" || n.nodeRole === "end", title = n.name || (marker ? tr(n.nodeRole === "start" ? "canvas.startLabel" : "canvas.endLabel") : tr("workflows.editor.unnamedNode"));
      if (marker) return /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-node", key: n.key }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "idx" }, String(i + 1)), /* @__PURE__ */ import_react37.default.createElement("div", { className: "n", title }, title), /* @__PURE__ */ import_react37.default.createElement("span", { className: "st" }, tr(n.nodeRole === "start" ? "workflows.preview.startRow" : "workflows.preview.endRow")));
      const human = n.kind === "human", resolved = resolveNodeAgent(n, active, agentMap, active.sessions), status = resolved.name || tr(human ? "workflows.editor.humanGate" : "common.unassigned");
      return /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-node", key: n.key }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "idx" }, String(i + 1)), /* @__PURE__ */ import_react37.default.createElement("div", { className: "n", title }, title), /* @__PURE__ */ import_react37.default.createElement(NodeKindIcon, { kind: human ? "human" : "agent" }), /* @__PURE__ */ import_react37.default.createElement("span", { className: "st", title: status }, status));
    })) : /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-empty" }, /* @__PURE__ */ import_react37.default.createElement("strong", null, tr("workflows.editor.emptyNodes"))), active.versionStatus !== "published" && checks.errors.length === 0 ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-valid" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "row ok" }, tr("workflows.publishable"))) : checks.errors.length ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-valid" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "row bad" }, tr("workflows.fixCount", { n: checks.errors.length, first: checks.errors[0] })), !readOnly ? /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-mini", style: { alignSelf: "flex-start", marginTop: 2 }, onClick: () => editGraph(active) }, tr("workflows.fixInEditor")) : null) : null);
  };
  return /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wfws" }, /* @__PURE__ */ import_react37.default.createElement(FilterBar, { className: "pl-wfws-bar", search: query, onSearchChange: setQuery, searchType: "text", searchClassName: "pl-wf-search", searchPlaceholder: tr("workflows.searchPlaceholder"), searchAriaLabel: tr("workflows.searchPlaceholder"), segmentAriaLabel: tr("workflows.filterAria"), activeSegment: filter, onSegmentChange: setFilter, segments: [{ key: "all", label: tr("common.all") }, { key: "changed", label: tr("workflows.filterChanged") }] }, createBtns, /* @__PURE__ */ import_react37.default.createElement("input", { ref: inputRef, type: "file", accept: "application/json", style: { display: "none" }, onChange: (e) => importFile(e.target.files?.[0]) })), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wfws-body" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-libcol", ref: libColRef }, isGlobal ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-notice" }, tr("workflows.templateNote")) : null, filtering && !pool.length ? /* @__PURE__ */ import_react37.default.createElement(EmptyState, { className: "pl-wf-empty", title: tr("empty.workflowSearch"), hint: /* @__PURE__ */ import_react37.default.createElement("span", null, tr("empty.workflowSearchHint")), actions: /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", onClick: () => {
    setQuery("");
    setFilter("all");
  } }, tr("workflows.clearSearch")) }) : groups.map((gr2) => /* @__PURE__ */ import_react37.default.createElement("section", { className: "pl-agent-section", key: gr2.key }, /* @__PURE__ */ import_react37.default.createElement(SectionHead, { title: gr2.title, count: gr2.list.length }), gr2.list.length ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-grid" }, gr2.list.map((g) => {
    const globalCard = isGlobal || isShared(g.id);
    return /* @__PURE__ */ import_react37.default.createElement("div", { key: g.id, className: "pl-wf-card" + (globalCard ? " shared" : "") + (activeId === g.id ? " on" : ""), "data-gid": g.id, ...pressable(() => selectGraph(g.id), { "aria-pressed": activeId === g.id, "aria-label": g.name, onDoubleClick: () => {
      editGraph(g);
    } }) }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "name", title: g.name }, g.name), g.publishedVersion != null ? /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-wf-ver pl-wf-card-ver" }, `v${g.publishedVersion}`) : /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge pl-wf-unpub" }, tr("workflows.badgeUnpublished")), g.hasUnpublishedChanges ? /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge pl-wf-changed" }, tr("workflows.badgeChanged")) : null, globalCard ? /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge shared" }, tr("workflows.templateTag")) : null), g.description ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "desc" }, g.description) : null, /* @__PURE__ */ import_react37.default.createElement("div", { className: "meta" }, wfMetaLine(g, scope)));
  })) : groupEmpty()))), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-maincol" }, /* @__PURE__ */ import_react37.default.createElement(SectionHead, { title: tr("workflows.previewTitle") }), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-maincol-scroll" }, renderPreview())), tplOpen && !isGlobal ? /* @__PURE__ */ import_react37.default.createElement(Modal, { onClose: () => setTplOpen(false), label: tr("workflows.templatePickerTitle"), scope: true, wide: true }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-modal-col" }, /* @__PURE__ */ import_react37.default.createElement("h2", null, tr("workflows.templatePickerTitle")), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-modal-body" }, tplStep === "pick" ? /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, null, /* @__PURE__ */ import_react37.default.createElement("p", { className: "pl-ws-desc", style: { marginTop: 0 } }, tr("workflows.templatePickerDesc")), templates.length ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-grid" }, templates.map((g) => /* @__PURE__ */ import_react37.default.createElement(
    "div",
    {
      key: g.id,
      className: "pl-wf-card" + (tplPicked === g.id ? " on" : ""),
      "data-tpl": g.id,
      ...pressable(() => setTplPicked(g.id), { "aria-pressed": tplPicked === g.id, "aria-label": g.name })
    },
    /* @__PURE__ */ import_react37.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "name", title: g.name }, g.name), (g.publishedVersion ?? g.version) != null ? /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-wf-ver pl-wf-card-ver" }, `v${g.publishedVersion ?? g.version}`) : null, /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge shared" }, tr("workflows.templateTag"))),
    g.description ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "desc" }, g.description) : null,
    /* @__PURE__ */ import_react37.default.createElement("div", { className: "meta" }, wfMetaLine(g, scope)),
    /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-meta", style: { marginTop: 4 } }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "pill" }, tr("workflows.nodeCount", { n: (g.nodes || []).length })), /* @__PURE__ */ import_react37.default.createElement("span", { className: "pill" }, tr("workflows.reworkCount", { n: (g.edges || []).filter((e) => e.kind === "rework").length })))
  ))) : /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-empty" }, /* @__PURE__ */ import_react37.default.createElement("strong", null, tr("workflows.templateEmpty")))) : tplIntro ? /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, null, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-ws-subhead", style: { marginBottom: 0 } }, /* @__PURE__ */ import_react37.default.createElement("h3", { style: { margin: 0 } }, tr("workflows.templateIntroTitle"))), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-card" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-ws-subhead", style: { marginBottom: 4 } }, /* @__PURE__ */ import_react37.default.createElement("h4", { style: { margin: 0 } }, tr("workflows.templateIntroSectionWorkflow")), /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge shared" }, "1")), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-card", "data-tpl-intro": "workflow" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "name", title: tplIntro.g.name }, tplIntro.g.name), (tplIntro.g.publishedVersion ?? tplIntro.g.version) != null ? /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-wf-ver pl-wf-card-ver" }, `v${tplIntro.g.publishedVersion ?? tplIntro.g.version}`) : null, /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge shared" }, tr("workflows.templateTag"))), tplIntro.g.description ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "desc" }, tplIntro.g.description) : null, /* @__PURE__ */ import_react37.default.createElement("div", { className: "meta" }, wfMetaLine(tplIntro.g, scope)))), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-card" }, /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-ws-subhead", style: { marginBottom: 4 } }, /* @__PURE__ */ import_react37.default.createElement("h4", { style: { margin: 0 } }, tr("workflows.templateIntroSectionAgents")), tplIntro.missing.length ? /* @__PURE__ */ import_react37.default.createElement("span", { className: "pl-badge shared" }, tplIntro.missing.length) : null), tplIntro.missing.length ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-wf-agentsel-list", role: "list" }, tplIntro.missing.map((a) => /* @__PURE__ */ import_react37.default.createElement("div", { key: a.id, className: "pl-wf-agentsel-row", "data-tpl-intro": "agent" }, /* @__PURE__ */ import_react37.default.createElement(Avatar, { agent: a, size: 32 }), /* @__PURE__ */ import_react37.default.createElement("span", { className: "who" }, /* @__PURE__ */ import_react37.default.createElement("span", { className: "n" }, a.displayName || a.name || "?"), /* @__PURE__ */ import_react37.default.createElement("span", { className: "r" }, a.name)), /* @__PURE__ */ import_react37.default.createElement("span", { className: "tag" }, tr("workflows.templateWillCreate"))))) : /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-agent-note" }, tr("workflows.templateIntroNoAgents")), tplIntro.reused.length ? /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-agent-note", style: { marginTop: 6 } }, tr("workflows.templateReused", { names: tplIntro.reused.join("、") })) : null)) : null), /* @__PURE__ */ import_react37.default.createElement("div", { className: "pl-modal-actions" }, tplStep === "pick" ? /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, null, /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => setTplOpen(false) }, tr("common.cancel")), /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button primary", disabled: busy || !tplPicked, onClick: () => setTplStep("confirm") }, tr("workflows.templateUse"))) : /* @__PURE__ */ import_react37.default.createElement(import_react37.default.Fragment, null, /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => setTplStep("pick") }, tr("workflows.templateBack")), /* @__PURE__ */ import_react37.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: confirmTemplate }, tr("workflows.templateConfirm")))))) : null));
}

// src/client/features/agents/AgentPage.tsx
var import_react42 = __toESM(require_react(), 1);

// src/client/features/agents/AgentCard.tsx
var import_react39 = __toESM(require_react(), 1);

// src/client/features/agents/AgentChat.tsx
var import_react38 = __toESM(require_react(), 1);

// src/client/features/agents/agentChatLogic.ts
var SHARED_AGENT_PREFIX = "shared:agent:";
function chatAgentKey(agent, scope) {
  const id = String(agent?.id ?? "");
  if (id.startsWith("shared:")) return id;
  return scope === "global" ? `${SHARED_AGENT_PREFIX}${id}` : id;
}
var isGlobalChatAgent = (agent, scope) => scope === "global" || String(agent?.id ?? "").startsWith("shared:");
function chatRefPayload(agent, scope) {
  return { agentId: String(agent?.id ?? "").replace(/^shared:agent:/, ""), scope: isGlobalChatAgent(agent, scope) ? "global" : "workspace" };
}
function chatStartPayload(agent, scope, model, reasoningEffort = "") {
  const effort = String(reasoningEffort ?? "").trim(), base = { ...chatRefPayload(agent, scope), model: String(model ?? "") };
  return effort ? { ...base, reasoningEffort: effort } : base;
}
var chatsOfAgent = (chats, agent, scope) => {
  const key = chatAgentKey(agent, scope);
  return (Array.isArray(chats) ? chats : []).filter((c) => c && c.agentRef === key && c.sessionId);
};
var rememberedChatModel = (models, agent, scope) => String(models?.[chatAgentKey(agent, scope)] ?? "");
var rememberedChatEffort = (efforts, agent, scope) => String(efforts?.[chatAgentKey(agent, scope)] ?? "");
var chatStatusOf = (chat, statuses) => statuses.includes(String(chat?.status)) ? String(chat.status) : "idle";
function chatModelGroups(options) {
  const groups = /* @__PURE__ */ new Map();
  for (const o of Array.isArray(options) ? options : []) {
    if (!o || !o.value) continue;
    const g = String(o.group || ""), list = groups.get(g) || [];
    list.push({ value: String(o.value), label: String(o.label || o.value) });
    groups.set(g, list);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}
function chatEffortOptions(catalog, model) {
  const raw = String(model ?? "").trim(), slash = raw.indexOf("/");
  if (slash <= 0) return null;
  const provider = raw.slice(0, slash), id = raw.slice(slash + 1);
  const p = (catalog?.providers || []).find((x2) => String(x2?.id) === provider);
  const m = (p?.models || []).find((x2) => String(x2?.id) === id), declared = m?.reasoning;
  const efforts = (Array.isArray(declared?.efforts) ? declared.efforts : []).map((e) => ({ id: String(e?.id ?? ""), name: String(e?.name || e?.id || "") })).filter((e) => e.id);
  if (!efforts.length) return null;
  return { efforts, defaultEffort: String(declared?.defaultEffort || "") };
}
function effectiveChatEffort(option, remembered) {
  const v = String(remembered ?? ""), list = option?.efforts || [];
  return list.some((e) => e.id === v) ? v : "";
}
function promptPreview(text2, maxLines = 4) {
  const lines = String(text2 ?? "").split("\n");
  if (lines.length <= maxLines) return { text: lines.join("\n"), clipped: false };
  return { text: lines.slice(0, maxLines).join("\n"), clipped: true };
}

// src/client/features/agents/AgentChat.tsx
function AgentChatButton({ agent, busy, disabled, cannot, onOpen }) {
  if (!agent || agent.kind === "human") return null;
  const off = Boolean(busy) || Boolean(disabled) || Boolean(cannot);
  return /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-chat", role: "group", "aria-label": tr("agents.chat.group", { name: agent.displayName || agent.name }), onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react38.default.createElement(
    "button",
    {
      type: "button",
      className: "pl-button primary pl-agent-chat-start",
      disabled: off,
      title: tr(cannot ? "workflows.templateNeedWorkspace" : "agents.chat.hint"),
      "aria-haspopup": "dialog",
      onClick: (e) => {
        e.stopPropagation();
        if (!off) onOpen?.(agent);
      }
    },
    tr("agents.chat.start")
  ));
}
function AgentChatDrawer({ agent, scope, sessionId, models, efforts, catalog, ctx, busy, cannot, onClose }) {
  const boxRef = (0, import_react38.useRef)(null), panelRef = (0, import_react38.useRef)(null);
  const [picked, setPicked] = (0, import_react38.useState)(null), [pickedEffort, setPickedEffort] = (0, import_react38.useState)(null);
  const [pending, setPending] = (0, import_react38.useState)(false), [error, setError] = (0, import_react38.useState)(null), [expanded, setExpanded] = (0, import_react38.useState)(false);
  const [preview, setPreview] = (0, import_react38.useState)(null), [previewFailed, setPreviewFailed] = (0, import_react38.useState)(false);
  const rect = useScopeRect(boxRef, scopeRectOf, ".pl-root");
  useDialogFocus(panelRef, onClose, Boolean(agent) && agent.kind !== "human");
  const ref = (0, import_react38.useMemo)(() => chatRefPayload(agent, scope), [agent?.id, scope]);
  (0, import_react38.useEffect)(() => {
    let alive = true;
    setPreview(null);
    setPreviewFailed(false);
    queryAction("workspace", "agent.chat.preview", { agentId: ref.agentId, scope: ref.scope }, sessionId).then((r) => {
      if (!alive) return;
      if (r.ok && r.data) setPreview({ text: String(r.data.text ?? ""), skills: Array.isArray(r.data.skills) ? r.data.skills.map(String) : [] });
      else setPreviewFailed(true);
    }).catch(() => {
      if (alive) setPreviewFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [ref.agentId, ref.scope, sessionId]);
  if (!agent || agent.kind === "human") return null;
  const name = agent.displayName || agent.name, model = picked === null ? rememberedChatModel(models, agent, scope) : picked;
  const option = chatEffortOptions(catalog, model), effort = option ? effectiveChatEffort(option, pickedEffort === null ? rememberedChatEffort(efforts, agent, scope) : pickedEffort) : "";
  const disabled = Boolean(busy) || pending || Boolean(cannot), shown = preview ? promptPreview(preview.text, 4) : null;
  const start = async () => {
    if (disabled) return;
    setPending(true);
    setError(null);
    const r = await postAction("workspace", "agent.chat.start", chatStartPayload(agent, scope, model, effort), sessionId);
    setPending(false);
    if (!r.ok) {
      setError(errText(r.error, r.code));
      return;
    }
    const sid = r.data?.chat?.sessionId;
    if (!sid || !openAgentSession(ctx, sid)) {
      setError(tr("agents.chat.openFailed", { name }));
      return;
    }
    onClose?.();
  };
  const skillList = preview?.skills || [];
  return /* @__PURE__ */ import_react38.default.createElement("div", { ref: boxRef, className: "pl-drawer pl-agent-chat-drawer", style: scopedStyle(rect), onClick: onClose, role: "presentation" }, /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-drawer-panel pl-agent-chat-panel", ref: panelRef, role: "dialog", "aria-modal": "true", "aria-label": tr("agents.chat.drawerLabel", { name }), onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-chat-head" }, /* @__PURE__ */ import_react38.default.createElement("h2", { className: "pl-agent-chat-title" }, name), /* @__PURE__ */ import_react38.default.createElement("button", { type: "button", className: "pl-drawer-close pl-iconbtn", onClick: onClose, "aria-label": tr("common.close"), title: tr("common.close") }, "✕")), /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-chat-body" }, /* @__PURE__ */ import_react38.default.createElement("section", { className: "pl-agent-chat-sec" }, /* @__PURE__ */ import_react38.default.createElement("h4", null, tr("agents.chat.promptTitle")), preview ? shown && shown.text.trim() ? /* @__PURE__ */ import_react38.default.createElement(import_react38.default.Fragment, null, /* @__PURE__ */ import_react38.default.createElement("pre", { className: "pl-agent-chat-prompt" }, expanded ? preview.text : shown.text), shown.clipped ? /* @__PURE__ */ import_react38.default.createElement("button", { type: "button", className: "pl-mini", "aria-expanded": expanded, onClick: () => setExpanded((v) => !v) }, tr(expanded ? "agents.chat.collapse" : "agents.chat.expand")) : null) : /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-note" }, tr("agents.chat.promptEmpty")) : /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-note" }, tr(previewFailed ? "agents.chat.previewFailed" : "common.loading"))), /* @__PURE__ */ import_react38.default.createElement("section", { className: "pl-agent-chat-sec" }, /* @__PURE__ */ import_react38.default.createElement("h4", null, tr("agents.chat.skillsTitle")), preview ? skillList.length ? /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-chip-row" }, skillList.map((s) => /* @__PURE__ */ import_react38.default.createElement("span", { key: s, className: "pl-chip" }, s))) : /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-note" }, tr("agents.chat.skillsEmpty")) : /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-note" }, tr(previewFailed ? "agents.chat.previewFailed" : "common.loading")))), /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-chat-foot" }, /* @__PURE__ */ import_react38.default.createElement("label", { className: "pl-agent-chat-field" }, /* @__PURE__ */ import_react38.default.createElement("span", { className: "k" }, tr("agents.chat.modelLabel", { name })), /* @__PURE__ */ import_react38.default.createElement("select", { className: "pl-select", value: model, disabled, title: tr("agents.chat.modelTitle"), onChange: (e) => {
    setPicked(e.target.value);
    setPickedEffort(null);
    setError(null);
  } }, /* @__PURE__ */ import_react38.default.createElement("option", { value: "" }, tr("agents.chat.modelDefault")), chatModelGroups(catalogModelOptions(catalog)).map((g) => g.group ? /* @__PURE__ */ import_react38.default.createElement("optgroup", { key: g.group, label: g.group }, g.items.map((i) => /* @__PURE__ */ import_react38.default.createElement("option", { key: i.value, value: i.value }, i.label))) : g.items.map((i) => /* @__PURE__ */ import_react38.default.createElement("option", { key: i.value, value: i.value }, i.label))))), option ? /* @__PURE__ */ import_react38.default.createElement("label", { className: "pl-agent-chat-field" }, /* @__PURE__ */ import_react38.default.createElement("span", { className: "k" }, tr("agents.chat.effortLabel")), /* @__PURE__ */ import_react38.default.createElement("select", { className: "pl-select pl-agent-chat-effort", value: effort, disabled, title: tr("agents.chat.effortTitle"), onChange: (e) => {
    setPickedEffort(e.target.value);
    setError(null);
  } }, /* @__PURE__ */ import_react38.default.createElement("option", { value: "" }, tr("agents.chat.effortDefault")), option.efforts.map((e) => /* @__PURE__ */ import_react38.default.createElement("option", { key: e.id, value: e.id }, e.name)))) : null, error ? /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-error pl-agent-chat-error", role: "alert" }, error) : null, /* @__PURE__ */ import_react38.default.createElement("button", { type: "button", className: "pl-button primary pl-agent-chat-open", disabled, "aria-busy": pending, onClick: start }, tr(pending ? "agents.chat.starting" : "agents.chat.open")))));
}
function AgentRecentChats({ agent, scope, chats, ctx, limit = 3, title }) {
  if (!agent || agent.kind === "human") return null;
  const list = chatsOfAgent(chats, agent, scope).filter((c) => !isArchived(c)).slice(0, limit);
  const body = list.length ? /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-chats", role: "list", "aria-label": tr("agents.chat.recent") }, list.map((c) => {
    const status = chatStatusOf(c, SESSION_STATUSES);
    return /* @__PURE__ */ import_react38.default.createElement("div", { role: "listitem", key: c.id, className: "pl-agent-chat-row" }, /* @__PURE__ */ import_react38.default.createElement(
      "button",
      {
        type: "button",
        className: "pl-agent-usage-row pl-agent-chat-link",
        title: tr("agents.chat.openSession"),
        "aria-label": tr("agents.chat.openSession"),
        onClick: (e) => {
          e.stopPropagation();
          if (c.sessionId) openAgentSession(ctx, c.sessionId);
        }
      },
      /* @__PURE__ */ import_react38.default.createElement("span", { className: "pl-badge " + status }, tr(SESSION_STATUS_LABEL[status])),
      c.agentGone ? /* @__PURE__ */ import_react38.default.createElement("span", { className: "pl-badge" }, tr("agents.chat.agentGone")) : null,
      c.lastActiveAt ? /* @__PURE__ */ import_react38.default.createElement("span", { className: "when" }, relativeTime(new Date(Number(c.lastActiveAt)).toISOString())) : null,
      /* @__PURE__ */ import_react38.default.createElement("span", { className: "model" }, c.model ? modelDisplayLabel(c.model) : tr("agents.chat.modelDefault"))
    ));
  })) : /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-note" }, tr("agents.chat.recentEmpty"));
  return /* @__PURE__ */ import_react38.default.createElement("div", { className: "pl-agent-chat-block", onClick: (e) => e.stopPropagation() }, title ? /* @__PURE__ */ import_react38.default.createElement("h4", null, tr("agents.chat.recent")) : null, body);
}

// src/client/features/agents/AgentCard.tsx
function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, chats, ctx, onChat, chatDisabled }) {
  const human = agent.kind === "human", shared = scope !== "global" && isShared(agent.id), globalScope = shared || scope === "global";
  const source = tr(globalScope ? "workflows.srcGlobal" : "workflows.srcOwn"), canCopy = scope === "global" ? !human : shared, noSession = scope === "global" && !latestWorkspaceSessionId();
  return /* @__PURE__ */ import_react39.default.createElement("div", { className: "pl-agent-card" + (globalScope ? " shared" : ""), title: `${agent.displayName || agent.name} · ${source} · ${agent.id}`, ...pressable(onOpen, { "aria-label": tr("agents.openChat", { name: agent.displayName || agent.name }) }) }, /* @__PURE__ */ import_react39.default.createElement("div", { className: "av" }, /* @__PURE__ */ import_react39.default.createElement(Avatar, { agent, size: 40 })), /* @__PURE__ */ import_react39.default.createElement("div", { className: "idn" }, /* @__PURE__ */ import_react39.default.createElement("div", { className: "name" }, /* @__PURE__ */ import_react39.default.createElement("span", { className: "txt" }, agent.displayName || agent.name), human ? /* @__PURE__ */ import_react39.default.createElement("span", { className: "pl-badge human badge" }, tr("agents.kindHuman")) : null), /* @__PURE__ */ import_react39.default.createElement("div", { className: "role", title: agent.name }, agent.name)), /* @__PURE__ */ import_react39.default.createElement("div", { className: "facts" }, human ? null : /* @__PURE__ */ import_react39.default.createElement("span", { className: "pill" }, pluralText((agent.skills || []).length, tr("plural.skillOne"), tr("plural.skill"))), /* @__PURE__ */ import_react39.default.createElement("span", { className: "pill", title: tr("agents.usedByHint") }, pluralText(usage, tr("plural.usedByOne"), tr("plural.usedBy"))), canCopy ? /* @__PURE__ */ import_react39.default.createElement("button", { className: "pl-mini copy", disabled: busy || noSession, title: tr(noSession ? "workflows.templateNeedWorkspace" : "workflows.copyToWorkspace"), onClick: (e) => {
    e.stopPropagation();
    onCopy?.(agent);
  } }, tr("workflows.copyToWorkspace")) : null), /* @__PURE__ */ import_react39.default.createElement(AgentRecentChats, { agent, scope, chats, ctx, limit: 3 }), /* @__PURE__ */ import_react39.default.createElement(AgentChatButton, { agent, busy, cannot: chatDisabled, onOpen: onChat }));
}

// src/client/features/agents/AgentProfile.tsx
var import_react41 = __toESM(require_react(), 1);

// src/client/components/AssetFields.tsx
var import_react40 = __toESM(require_react(), 1);
var MAX_MODELS = 12;
var modelValueLabel = (v) => formatModelOption(String(v || ""));
var modelTitleOf = (v, catalogOrOptions) => modelDisplayLabel(String(v || ""), catalogOrOptions);
function AgentCombo({ value, onChange, options, placeholder, onPick, ariaLabel, disabled }) {
  const [open, setOpen] = (0, import_react40.useState)(false), [active, setActive] = (0, import_react40.useState)(0), boxRef = (0, import_react40.useRef)(null);
  const q = String(value || "").trim().toLowerCase();
  const filtered = (0, import_react40.useMemo)(() => {
    const list = Array.isArray(options) ? options : [];
    return (q ? list.filter((o) => String(o.keywords || `${o.label} ${o.sub || ""}`).toLowerCase().includes(q)) : list).slice(0, 80);
  }, [q, options]);
  (0, import_react40.useEffect)(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const pick2 = (o) => {
    if (o) {
      onPick(o);
      setOpen(false);
      setActive(0);
    }
  };
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))], free = String(value || "").trim();
  let prevGroup = null;
  return /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-combo", ref: boxRef }, /* @__PURE__ */ import_react40.default.createElement(
    "input",
    {
      className: "pl-combo-input",
      value,
      placeholder,
      "aria-label": ariaLabel,
      disabled,
      onFocus: () => setOpen(true),
      onChange: (e) => {
        onChange(e.target.value);
        setOpen(true);
        setActive(0);
      },
      onKeyDown: (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setOpen(true);
          setActive((a) => Math.min(a + 1, Math.max(0, filtered.length - 1)));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setOpen(true);
          setActive((a) => Math.max(a - 1, 0));
        } else if (e.key === "Enter") {
          e.preventDefault();
          pick2(open && current ? current : free ? { value: free, label: free, free: true } : null);
        } else if (e.key === "Escape") setOpen(false);
      }
    }
  ), open ? /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-combo-menu", role: "listbox" }, filtered.length ? filtered.map((o, i) => {
    const g = o.group || null, head = g && g !== prevGroup ? /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-combo-group", role: "presentation" }, g) : null;
    prevGroup = g;
    return /* @__PURE__ */ import_react40.default.createElement(import_react40.default.Fragment, { key: `${o.value}-${i}` }, head, /* @__PURE__ */ import_react40.default.createElement("button", { type: "button", role: "option", "aria-selected": i === active, className: "pl-combo-option" + (i === active ? " on" : ""), onMouseEnter: () => setActive(i), onClick: () => pick2(o) }, /* @__PURE__ */ import_react40.default.createElement("span", { className: "t" }, o.label), o.sub ? /* @__PURE__ */ import_react40.default.createElement("span", { className: "s" }, o.sub) : null));
  }) : free ? /* @__PURE__ */ import_react40.default.createElement("button", { type: "button", className: "pl-combo-option", onClick: () => pick2({ value: free, label: free, free: true }) }, tr("agents.addToken", { v: free })) : /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-combo-empty" }, tr("empty.noMatchItems"))) : null);
}
function AssetFields({
  models,
  skills,
  ownedSkills,
  catalog,
  readOnly,
  busy,
  emptyModelsText,
  emptySkillsText,
  modelPlaceholder,
  skillsLabel,
  wrapped = false,
  onChangeModels,
  onChangeSkills,
  onOpenSkillConfig,
  onError,
  modelSearchLabel,
  showModels = true,
  skillsFirst = false
}) {
  const [modelInput, setModelInput] = (0, import_react40.useState)(""), options = (0, import_react40.useMemo)(() => catalogModelOptions(catalog), [catalog]);
  const pickModel = (o) => {
    const v = String(o?.value || "").trim();
    setModelInput("");
    if (!v || models.includes(v)) return;
    if (models.length >= MAX_MODELS) {
      onError?.(tr("agents.maxModels"));
      return;
    }
    onChangeModels([...models, v]);
  };
  const owned = Array.isArray(ownedSkills) ? ownedSkills : [], ownedNames = new Set(owned.map((i) => i.name)), refNames = skills.filter((name) => !ownedNames.has(name));
  const modelsField = /* @__PURE__ */ import_react40.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react40.default.createElement("label", null, tr("agents.modelField")), /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-model-chips" }, models.length ? models.map((m, i) => /* @__PURE__ */ import_react40.default.createElement("span", { key: m, className: "pl-model-chip", title: modelTitleOf(m, options) }, i === 0 ? /* @__PURE__ */ import_react40.default.createElement("span", { className: "def" }, tr("agents.modelDefault")) : null, /* @__PURE__ */ import_react40.default.createElement("span", { className: "txt" }, modelValueLabel(m)), readOnly ? null : /* @__PURE__ */ import_react40.default.createElement("button", { type: "button", "aria-label": tr("agents.removeModel", { m }), onClick: () => onChangeModels(models.filter((x2) => x2 !== m)) }, "×"))) : /* @__PURE__ */ import_react40.default.createElement("span", { className: "pl-agent-note" }, emptyModelsText || tr("empty.models"))), readOnly ? null : /* @__PURE__ */ import_react40.default.createElement(AgentCombo, { value: modelInput, onChange: setModelInput, options, placeholder: modelPlaceholder || tr("agents.modelPlaceholder"), ariaLabel: modelSearchLabel || tr("agents.modelSearchLabel"), onPick: pickModel }));
  const skillsField = /* @__PURE__ */ import_react40.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-field-head" }, /* @__PURE__ */ import_react40.default.createElement("label", null, skillsLabel || tr("agents.skillField")), readOnly || !onOpenSkillConfig ? null : /* @__PURE__ */ import_react40.default.createElement("button", { type: "button", className: "pl-mini", disabled: busy, onClick: onOpenSkillConfig }, tr("skills.configTitle"))), /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-chip-row" }, refNames.length ? refNames.map((name) => /* @__PURE__ */ import_react40.default.createElement("span", { key: name, className: "pl-skill-chip" }, name, readOnly ? null : /* @__PURE__ */ import_react40.default.createElement("button", { type: "button", "aria-label": tr("agents.removeSkill", { s: name }), onClick: () => onChangeSkills(skills.filter((x2) => x2 !== name)) }, "×"))) : /* @__PURE__ */ import_react40.default.createElement("span", { className: "pl-agent-note" }, emptySkillsText || tr("empty.skills"))), owned.length ? /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-agent-note" }, tr("skills.ownNames", { names: owned.map((i) => i.name).join("、") })) : null);
  const body = skillsFirst ? /* @__PURE__ */ import_react40.default.createElement(import_react40.default.Fragment, null, skillsField, showModels ? modelsField : null) : /* @__PURE__ */ import_react40.default.createElement(import_react40.default.Fragment, null, showModels ? modelsField : null, skillsField);
  return wrapped ? /* @__PURE__ */ import_react40.default.createElement("div", { className: "pl-agent-form" }, body) : body;
}

// src/client/features/agents/AgentProfile.tsx
function AgentProfile({ agent, isNew, scope, graphs, act, busy, catalog, onClose, onCopy, initialKind, sessionId, chats, ctx, onChat }) {
  const shared = scope !== "global" && agent && isShared(agent.id), readOnly = Boolean(shared);
  const [f, setF] = (0, import_react41.useState)(() => {
    const displayName = agent?.displayName || agent?.name || "", avatarSeed = agent?.avatarSeed || agent?.name || "";
    return { displayName, role: agent?.role || "", kind: agent?.kind || initialKind || "agent", slug: agent?.name || slugifyName(displayName), basePrompt: agent?.basePrompt || "", avatarSeed, avatarColor: avatarBg2({ avatarColor: agent?.avatarColor, avatarSeed: avatarSeed || displayName }), skills: Array.isArray(agent?.skills) ? [...agent.skills] : [], ownedSkills: parseOwnedSkills(agent?.ownedSkills) };
  });
  const human = f.kind === "human", [skillDialog, setSkillDialog] = (0, import_react41.useState)(false), [error, setError] = (0, import_react41.useState)(null), [slugTouched, setSlugTouched] = (0, import_react41.useState)(false);
  const [dirty, setDirty] = (0, import_react41.useState)(false), [leave, setLeave] = (0, import_react41.useState)(false), usage = (0, import_react41.useMemo)(() => agent ? usageOf(agent.id, graphs) : [], [agent, graphs]);
  const set = (k, v) => {
    setF((p) => ({ ...p, [k]: v }));
    setDirty(true);
  };
  const shuffleAvatar = () => {
    setF((p) => ({ ...p, avatarSeed: randomSeed2(), avatarColor: MACARON_COLORS2[Math.floor(Math.random() * MACARON_COLORS2.length)] }));
    setDirty(true);
  };
  const slugInvalid = !human && !AGENT_SLUG_RE.test(String(f.slug || ""));
  const save = async () => {
    if (readOnly) return;
    if (!String(f.displayName).trim()) {
      setError(tr("agents.nameEmpty"));
      return;
    }
    if (slugInvalid) {
      setError(tr("agents.slugInvalid"));
      return;
    }
    const payload = {
      name: human ? "human" : f.slug || agent?.name || agentKeyOf(f.displayName),
      displayName: f.displayName.trim(),
      role: f.role,
      basePrompt: f.basePrompt,
      avatarSeed: f.avatarSeed || agentKeyOf(f.displayName),
      avatarColor: f.avatarColor || macaronFor2(f.avatarSeed || f.displayName),
      ...!human ? { skills: f.skills, ownedSkills: f.ownedSkills } : {},
      ...isNew ? { kind: human ? "human" : "agent" } : { agentId: agent.agentId || agent.id }
    };
    const r = await act(isNew ? "agent.create" : "agent.save", payload, tr(isNew ? "toast.agentCreated" : "toast.agentSaved"));
    if (r.ok) {
      setDirty(false);
      onClose();
    } else setError(errText(r.error, r.code));
  };
  const remove = async () => {
    if (readOnly || !agent) return;
    const r = await act("agent.delete", { agentId: agent.agentId || agent.id, confirm: true }, tr("toast.agentDeleted"));
    if (r.ok) onClose();
    else setError(errText(r.error, r.code));
  };
  const title = isNew ? tr(human ? "agents.newHuman" : "agents.newAgent") : f.displayName || "Agent", source = tr(shared || scope === "global" ? "workflows.srcGlobal" : "workflows.srcOwn");
  const canDelete = !isNew && !readOnly && scope === "workspace" && !human, canCopy = (readOnly || scope === "global") && !human, noSession = scope === "global" && !latestWorkspaceSessionId(), ws = scope === "workspace";
  return /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-detail" }, /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-detail-head" }, /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-button pl-icon-btn", onClick: () => dirty ? setLeave(true) : onClose(), "aria-label": tr("nav.backAgents"), title: tr("nav.backAgents") }, /* @__PURE__ */ import_react41.default.createElement(BackIcon, null)), /* @__PURE__ */ import_react41.default.createElement("div", { className: "title" }, /* @__PURE__ */ import_react41.default.createElement("span", { className: "txt" }, title), human ? /* @__PURE__ */ import_react41.default.createElement("span", { className: "pl-badge human" }, tr("agents.kindHuman")) : /* @__PURE__ */ import_react41.default.createElement("span", { className: "pl-badge agent" }, "Agent"), /* @__PURE__ */ import_react41.default.createElement("span", { className: "pl-badge shared" }, source)), /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-spacer" }), isNew ? null : /* @__PURE__ */ import_react41.default.createElement(AgentChatButton, { agent, busy, cannot: !sessionId, onOpen: onChat }), canCopy ? /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-button", disabled: busy || noSession, title: tr(noSession ? "workflows.templateNeedWorkspace" : "workflows.copyToWorkspace"), onClick: () => onCopy?.(agent) }, tr("workflows.copyToWorkspace")) : null, canDelete ? /* @__PURE__ */ import_react41.default.createElement(ConfirmButton, { label: tr("common.delete"), confirmLabel: tr("agents.deleteConfirm"), className: "pl-button danger", armedClassName: "", resetMs: 3e3, disabled: busy || usage.length > 0, title: usage.length ? tr("agents.deleteBlocked", { n: usage.length }) : tr("agents.softDeleteHint"), onConfirm: remove }) : null, !readOnly ? /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-button primary", disabled: busy || slugInvalid, onClick: save }, tr(isNew ? "common.create" : "common.save")) : null), leave ? /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-leave" }, /* @__PURE__ */ import_react41.default.createElement("span", null, tr("agents.unsavedBadge")), /* @__PURE__ */ import_react41.default.createElement("span", { className: "spacer" }), /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-mini", onClick: () => {
    setLeave(false);
    save();
  } }, tr("common.saveLeave")), /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-mini", onClick: onClose }, tr("workflows.editor.discard")), /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-mini", onClick: () => setLeave(false) }, tr("common.cancel"))) : null, /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-detail-grid" }, /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-block" }, /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-identity" }, /* @__PURE__ */ import_react41.default.createElement(Avatar, { agent: { ...agent, ...f, avatarSeed: f.avatarSeed, avatarColor: f.avatarColor }, size: "big" }), /* @__PURE__ */ import_react41.default.createElement("div", { className: "who" }, /* @__PURE__ */ import_react41.default.createElement("div", { className: "n" }, f.displayName || tr("common.unnamed")), /* @__PURE__ */ import_react41.default.createElement("div", { className: "s" }, human ? tr("agents.humanGateBadge") : f.slug || agent?.name || tr("agents.noRole"))), readOnly ? null : /* @__PURE__ */ import_react41.default.createElement("button", { className: "pl-mini", onClick: shuffleAvatar }, tr("common.shuffle"))), /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-form" }, /* @__PURE__ */ import_react41.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react41.default.createElement("label", null, tr("agents.nameField")), /* @__PURE__ */ import_react41.default.createElement("input", { value: f.displayName, disabled: readOnly, placeholder: tr("agents.namePlaceholder"), onChange: (e) => {
    if (!slugTouched) setF((p) => ({ ...p, displayName: e.target.value, slug: slugifyName(e.target.value) }));
    else set("displayName", e.target.value);
  } })), /* @__PURE__ */ import_react41.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react41.default.createElement("label", null, tr("agents.slugField")), /* @__PURE__ */ import_react41.default.createElement("input", { value: human ? "human" : f.slug || "", disabled: readOnly || !isNew || human, "aria-label": tr("agents.slugField"), placeholder: tr("agents.slugPlaceholder"), onChange: (e) => {
    setSlugTouched(true);
    set("slug", e.target.value);
  } })), isNew && !human && !slugTouched ? /* @__PURE__ */ import_react41.default.createElement("p", { className: "pl-agent-hint", style: { marginTop: 0 } }, tr("agents.slugHint")) : null, slugInvalid ? /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-error" }, tr("agents.slugInvalid")) : null, human ? null : /* @__PURE__ */ import_react41.default.createElement(import_react41.default.Fragment, null, /* @__PURE__ */ import_react41.default.createElement(
    AssetFields,
    {
      showModels: false,
      models: [],
      skills: f.skills,
      ownedSkills: f.ownedSkills,
      catalog,
      readOnly,
      busy,
      emptyModelsText: tr("empty.models"),
      emptySkillsText: tr("empty.skills"),
      modelPlaceholder: tr("agents.modelPlaceholder"),
      skillsLabel: tr("agents.skillField"),
      onChangeModels: () => {
      },
      onChangeSkills: (skills) => set("skills", skills),
      onOpenSkillConfig: () => setSkillDialog(true),
      onError: setError
    }
  ), /* @__PURE__ */ import_react41.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react41.default.createElement("label", null, tr("agents.promptField")), /* @__PURE__ */ import_react41.default.createElement(PromptField, { value: f.basePrompt, onChange: (v) => set("basePrompt", v), disabled: readOnly, height: 180, ariaLabel: tr("agents.promptField") }))))), /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-block" }, /* @__PURE__ */ import_react41.default.createElement("h4", null, tr("agents.usedByTitle")), /* @__PURE__ */ import_react41.default.createElement("p", { className: "pl-agent-hint" }, tr("agents.usedByHint")), usage.length ? usage.map((u, i) => /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-usage-row", key: i }, /* @__PURE__ */ import_react41.default.createElement("span", { className: "u" }, /* @__PURE__ */ import_react41.default.createElement("strong", null, u.graph), /* @__PURE__ */ import_react41.default.createElement("span", { className: "pl-muted" }, " / "), u.node))) : /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-note" }, tr("empty.usedBy")), isNew ? null : /* @__PURE__ */ import_react41.default.createElement(AgentRecentChats, { agent, scope, chats, ctx, limit: 10, title: true }), /* @__PURE__ */ import_react41.default.createElement("h4", { style: { marginTop: 14 } }, tr("agents.semanticsTitle")), /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-agent-note" }, tr(human ? "agents.humanSemantics" : "agents.agentSemantics")), error ? /* @__PURE__ */ import_react41.default.createElement("div", { className: "pl-error", style: { marginTop: 12 } }, error) : null)), skillDialog ? /* @__PURE__ */ import_react41.default.createElement(
    SkillConfigDialog,
    {
      scope,
      skills: f.skills,
      ownedSkills: f.ownedSkills,
      catalog,
      ownerRef: ws && agent ? { kind: "agent", name: agent.name } : null,
      getWorkspaceSkill: ws ? (name) => skillAction("workspace", "skill.get", { name }, sessionId) : void 0,
      saveWorkspaceSkill: ws ? (payload) => skillAction("workspace", "skill.save", payload, sessionId) : void 0,
      deleteWorkspaceSkill: ws && agent ? (name) => skillAction("workspace", "skill.delete", { name, owner: { kind: "agent", name: agent.name } }, sessionId) : void 0,
      onApply: (r) => {
        setF((prev) => ({ ...prev, skills: r.skills, ownedSkills: r.ownedSkills }));
        setDirty(true);
      },
      onClose: () => setSkillDialog(false)
    }
  ) : null);
}

// src/client/features/agents/AgentPage.tsx
function AgentPage({ scope, agents, graphs, act, busy, copyAgent, sessionId, chats, models, efforts, ctx, chatSessionId }) {
  const [query, setQuery] = (0, import_react42.useState)(""), [detail, setDetail] = (0, import_react42.useState)(null);
  const [catalog, setCatalog] = (0, import_react42.useState)({ providers: [], skills: [] }), [tplOpen, setTplOpen] = (0, import_react42.useState)(false), [tplPicked, setTplPicked] = (0, import_react42.useState)(null);
  const [chatAgent, setChatAgent] = (0, import_react42.useState)(null);
  const chatOverlayRef = (0, import_react42.useRef)(null);
  if (chatOverlayRef.current === null) chatOverlayRef.current = nextOverlayKey();
  const chatDisabled = !chatSessionId;
  (0, import_react42.useEffect)(() => {
    let alive = true;
    fetchCatalog(sessionId).then((d) => {
      if (alive && d) setCatalog(d);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [sessionId]);
  const chatDrawer = chatAgent ? /* @__PURE__ */ import_react42.default.createElement(OverlaySlot, { id: chatOverlayRef.current }, /* @__PURE__ */ import_react42.default.createElement(AgentChatDrawer, { agent: chatAgent, scope, sessionId: chatSessionId, models, efforts, catalog, ctx, busy, cannot: chatDisabled, onClose: () => setChatAgent(null) })) : null;
  const all = Array.isArray(agents) ? agents : [], local = scope === "global" ? [] : all.filter((a) => !isShared(a.id)), global = all.filter((a) => scope === "global" || isShared(a.id));
  const tplPool = all.filter((a) => isShared(a.id) && a.kind !== "human"), tplAgent = tplPool.find((a) => a.id === tplPicked) || null;
  const needle = query.trim().toLowerCase(), match = (a) => !needle || [a.displayName, a.name, a.role, ...a.skills || []].join(" ").toLowerCase().includes(needle);
  const sortList = (list) => [...list].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")) || String(a.displayName || a.name || "").localeCompare(String(b.displayName || b.name || "")));
  const localList = sortList(local.filter(match)), globalList = sortList(global.filter(match));
  const open = (agent, isNew = false, initialKind = "agent") => setDetail({ agent, isNew, initialKind }), onCopy = (agent) => copyAgent?.(agent);
  if (detail) return /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-agent-page" }, /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-agent-body" }, /* @__PURE__ */ import_react42.default.createElement(AgentProfile, { agent: detail.agent, isNew: detail.isNew, initialKind: detail.initialKind, scope, graphs, act, busy, catalog, sessionId: chatSessionId || sessionId, onClose: () => setDetail(null), onCopy, chats, ctx, onChat: setChatAgent })), chatDrawer);
  const groups = scope === "global" ? [{ key: "global", title: tr("workflows.templateGroup"), list: globalList }] : [{ key: "local", title: tr("agents.groupOwn"), list: localList }];
  const grid = (list) => /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-agent-grid" }, list.map((a) => /* @__PURE__ */ import_react42.default.createElement(AgentCard, { key: a.id, agent: a, scope, usage: usageOf(a.id, graphs).length, busy, onOpen: () => open(a), onCopy, chats, ctx, onChat: setChatAgent, chatDisabled })));
  const blankBtn = /* @__PURE__ */ import_react42.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: () => open(null, true, "agent") }, tr(scope === "global" ? "agents.newShared" : "agents.newAgent"));
  const tplBtn = scope === "global" ? null : /* @__PURE__ */ import_react42.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => {
    setTplPicked(null);
    setTplOpen(true);
  }, "aria-haspopup": "dialog" }, tr("agents.newFromTemplate"));
  const createBtns = /* @__PURE__ */ import_react42.default.createElement(import_react42.default.Fragment, null, blankBtn, tplBtn);
  const groupBody = (g) => {
    if (!g.list.length) return /* @__PURE__ */ import_react42.default.createElement(
      EmptyState,
      {
        className: "pl-agent-empty",
        title: tr(g.key === "local" ? "empty.agentsOwn" : scope === "global" ? "empty.agentsShared" : "empty.agentsGlobal"),
        hint: /* @__PURE__ */ import_react42.default.createElement("span", null, tr(g.key === "local" ? "empty.agentsOwnHint" : scope === "global" ? "empty.agentsSharedHint" : "empty.agentsGlobalHint")),
        actions: g.key === "local" || scope === "global" ? createBtns : null
      }
    );
    const ai = g.list.filter((a) => a.kind !== "human"), humans = g.list.filter((a) => a.kind === "human");
    return !humans.length ? grid(ai) : !ai.length ? grid(humans) : /* @__PURE__ */ import_react42.default.createElement(import_react42.default.Fragment, null, grid(ai), /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-agent-human-sep", role: "presentation" }), grid(humans));
  };
  return /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-agent-page" }, scope === "global" ? /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-skills-note" }, tr("workflows.templateNote")) : null, /* @__PURE__ */ import_react42.default.createElement(FilterBar, { className: "pl-agent-toolbar", search: query, onSearchChange: setQuery, searchType: "text", searchClassName: "pl-agent-search", searchPlaceholder: tr("workflows.palette.searchPlaceholder"), searchAriaLabel: tr("workflows.palette.searchPlaceholder"), countText: /* @__PURE__ */ import_react42.default.createElement("span", { className: "pl-agent-count" }, tr("agents.count", { n: scope === "global" ? global.length : local.length })) }, createBtns), /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-agent-body" }, groups.map((g) => /* @__PURE__ */ import_react42.default.createElement("section", { className: "pl-agent-section", key: g.key }, /* @__PURE__ */ import_react42.default.createElement(SectionHead, { title: g.title, count: g.list.length }), groupBody(g)))), tplOpen ? /* @__PURE__ */ import_react42.default.createElement(Modal, { onClose: () => setTplOpen(false), label: tr("agents.templatePickerTitle"), scope: true }, /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-modal-col" }, /* @__PURE__ */ import_react42.default.createElement("h2", null, tr("agents.templatePickerTitle")), /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-modal-body" }, /* @__PURE__ */ import_react42.default.createElement("p", { className: "pl-ws-desc", style: { marginTop: 0 } }, tr("agents.templatePickerDesc")), /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-wf-agentsel-list", role: "listbox", "aria-label": tr("agents.templatePickerTitle") }, tplPool.length ? tplPool.map((a) => /* @__PURE__ */ import_react42.default.createElement(
    "button",
    {
      key: a.id,
      type: "button",
      role: "option",
      "aria-selected": tplPicked === a.id,
      className: "pl-wf-agentsel-row" + (tplPicked === a.id ? " on" : ""),
      onClick: () => setTplPicked(a.id)
    },
    /* @__PURE__ */ import_react42.default.createElement(Avatar, { agent: a, size: 32 }),
    /* @__PURE__ */ import_react42.default.createElement("span", { className: "who" }, /* @__PURE__ */ import_react42.default.createElement("span", { className: "n" }, a.displayName || a.name || "?"), /* @__PURE__ */ import_react42.default.createElement("span", { className: "r" }, a.name || "")),
    /* @__PURE__ */ import_react42.default.createElement("span", { className: "tag" }, tr("workflows.templateTag"))
  )) : /* @__PURE__ */ import_react42.default.createElement("div", { className: "empty" }, /* @__PURE__ */ import_react42.default.createElement("strong", null, tr("agents.templateEmpty"))))), /* @__PURE__ */ import_react42.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react42.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => setTplOpen(false) }, tr("common.cancel")), /* @__PURE__ */ import_react42.default.createElement("button", { className: "pl-button primary", disabled: busy || !tplAgent, onClick: async () => {
    if (!tplAgent) return;
    setTplOpen(false);
    await copyAgent?.(tplAgent);
  } }, tr("agents.templateUse"))))) : null, chatDrawer);
}

// src/client/features/skills/SkillsPage.tsx
var import_react43 = __toESM(require_react(), 1);
var SOURCE_LABELS = { all: "common.all", A: "skills.typeSystem", B: "skills.typeWorkspace", C: "skills.typeNode", D: "skills.typeAgent" };
function SkillsPage({ scope, sessionId = void 0 }) {
  useLang();
  const [data, setData] = (0, import_react43.useState)(null), [error, setError] = (0, import_react43.useState)(null), [loading, setLoading] = (0, import_react43.useState)(true);
  const [query, setQuery] = (0, import_react43.useState)(""), [source, setSource] = (0, import_react43.useState)("all"), [sortMode, setSortMode] = (0, import_react43.useState)("name"), [selectedKey, setSelectedKey] = (0, import_react43.useState)(null);
  const [preview, setPreview] = (0, import_react43.useState)(null), [previewState, setPreviewState] = (0, import_react43.useState)("idle"), [fallback, setFallback] = (0, import_react43.useState)(false);
  const loadStats = (0, import_react43.useCallback)(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await resolveSkillsStats({
        scope,
        sessionId,
        boundSessionId: scope === "workspace" ? sessionId : latestWorkspaceSessionId(),
        workspaceStats: (sid) => queryAction("workspace", "skills.stats", {}, sid),
        globalStats: async () => {
          const res = await queryAction("global", "skills.stats", {});
          if (!res.ok) throw new Error(res.error || "skills.stats failed");
          return res.data;
        }
      });
      if (!r.ok) throw new Error(r.error || "skills.stats failed");
      setData(r.data);
      setFallback(r.workspaceFallback);
    } catch (e) {
      setError(String(e?.message || e));
      setData(null);
      setFallback(false);
    } finally {
      setLoading(false);
    }
  }, [scope, sessionId]);
  (0, import_react43.useEffect)(() => {
    loadStats();
  }, [loadStats]);
  const ws = data?.workspace, entries2 = scope === "workspace" ? [...data?.system || [], ...ws?.skills || []] : [...data?.system || [], ...data?.globalOwned || []];
  const counts = countSkillSources(entries2, scope), sourceKeys = scope === "workspace" ? ["all", "A", "B", "C", "D"] : ["all", "A", "C", "D"];
  const sourceSegments = sourceKeys.map((key) => ({ key, label: tr(SOURCE_LABELS[key]), count: counts[key] || 0 }));
  const filtered = sortSkillEntries(filterSkillEntriesBySource(searchSkillEntries(entries2, query), source), sortMode);
  const sourceBadge = (s) => tr(SOURCE_LABELS[s] || "skills.typeAgent"), scopeLabel = (v) => tr(v === "global" ? "skills.scopeGlobal" : "skills.scopeWorkspace");
  const whoLabel = (o) => o?.kind === "agent" ? `Agent ${o.displayName || o.name}` : tr("skills.refNode", { graph: o?.graphName, node: o?.nodeName || o?.nodeKey || "" });
  const selected = selectedKey ? filtered.find((s) => `${scope}:${s.name}` === selectedKey) || null : null;
  const previewKey = selected ? JSON.stringify([scope, selected.name, selected.sources, selected.owners?.[0] || null]) : "";
  (0, import_react43.useEffect)(() => {
    if (!selected) {
      setPreview(null);
      setPreviewState("idle");
      return;
    }
    let alive = true;
    setPreview(null);
    setPreviewState("loading");
    const reqSource = selected.sources?.[0] || "A", firstOwner = reqSource === "C" || reqSource === "D" ? selected.owners?.[0] || null : null;
    const payload = { name: selected.name, source: reqSource, ...firstOwner ? { owner: { kind: firstOwner.kind, name: firstOwner.name, graphName: firstOwner.graphName, nodeKey: firstOwner.nodeKey } } : {} };
    queryAction(scope === "workspace" ? "workspace" : "global", "skill.read", payload, sessionId).then((r) => {
      if (!alive) return;
      if (!r || r.ok === false) throw new Error(r?.error || "skill.read failed");
      setPreview(r.data || null);
      setPreviewState("ok");
    }).catch(() => {
      if (!alive) return;
      setPreview(null);
      setPreviewState("error");
    });
    return () => {
      alive = false;
    };
  }, [previewKey]);
  const toggleSelect = (k) => setSelectedKey((prev) => prev === k ? null : k);
  const emptyKey = filtered.length || !entries2.length ? scope === "workspace" ? "skills.emptyWorkspace" : "skills.emptySystem" : query.trim() ? "skills.emptySearch" : "skills.emptyFiltered";
  const fromLines = (s) => {
    const lines = [], sources = normalizeSkillSources(s.sources);
    if (sources.includes("A")) lines.push(tr("skills.fromSystemPath", { path: s.path || "" }));
    if (sources.includes("B")) lines.push(tr("skills.fromProjectPath", { path: s.path || `${ws?.dir || ""}/${s.name}` }));
    for (const o of s.owners || []) lines.push(whoLabel(o));
    if (s.missing) lines.push(tr("skills.missingPath", { path: s.path || "" }));
    if (s.shadowed) lines.push(tr(s.shadowed === "by-workspace" ? "skills.shadowedByWorkspace" : "skills.shadowedBySystem"));
    return lines;
  };
  const skSec = (label, body) => /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-sk-sec" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-sk-sec-label" }, label), body);
  const renderPreview = () => {
    if (!selected) return /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-wf-preview-card pl-sk-preview" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-sk-preview-body" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-wf-empty pl-wf-preview-empty" }, /* @__PURE__ */ import_react43.default.createElement("strong", null, tr("skills.previewEmpty")))));
    const refs = skillRefsExceptOwners(selected.refs || [], selected.owners || []), sources = normalizeSkillSources(selected.sources), lines = fromLines(selected);
    const skillMd = preview?.files ? String(preview.files["SKILL.md"] || "") : "", fileNames = preview?.files ? Object.keys(preview.files) : [], binaries = Array.isArray(preview?.binaries) ? preview.binaries : [];
    const filesBody = previewState === "error" ? /* @__PURE__ */ import_react43.default.createElement("span", { className: "pl-skills-note warn" }, tr("skills.previewError")) : /* @__PURE__ */ import_react43.default.createElement(import_react43.default.Fragment, null, fileNames.length ? /* @__PURE__ */ import_react43.default.createElement("ul", { className: "pl-sk-files" }, fileNames.map((f) => /* @__PURE__ */ import_react43.default.createElement("li", { key: f }, f))) : /* @__PURE__ */ import_react43.default.createElement("span", { className: "pl-muted" }, tr("skills.noneValue")), binaries.length ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-skills-note" }, tr("skills.binariesNote", { names: binaries.join("、") })) : null, previewState === "loading" ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-muted", style: { padding: "8px 0" } }, tr("common.loading")) : null, previewState === "ok" && skillMd ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-md pl-ws-preview-md pl-sk-body", dangerouslySetInnerHTML: { __html: renderMarkdown(skillMd) } }) : null);
    return /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-wf-preview-card pl-sk-preview" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-sk-preview-body" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-sk-subject" }, /* @__PURE__ */ import_react43.default.createElement("span", { className: "t" }, selected.name), /* @__PURE__ */ import_react43.default.createElement("span", { className: "badges" }, sources.map((s) => /* @__PURE__ */ import_react43.default.createElement("span", { key: s, className: "pl-badge" }, sourceBadge(s))))), /* @__PURE__ */ import_react43.default.createElement("p", { className: "pl-sk-desc" }, selected.description || tr("skills.noneValue")), skSec(tr("skills.fromTitle"), lines.length ? /* @__PURE__ */ import_react43.default.createElement("ul", { className: "pl-sk-from-list" }, lines.map((t, i) => /* @__PURE__ */ import_react43.default.createElement("li", { key: `f-${i}` }, t))) : /* @__PURE__ */ import_react43.default.createElement("span", { className: "pl-muted" }, tr("skills.noneValue"))), skSec(tr("skills.refsTitle"), refs.length ? /* @__PURE__ */ import_react43.default.createElement("ul", { className: "pl-sk-refs" }, refs.map((r, i) => /* @__PURE__ */ import_react43.default.createElement("li", { key: `r-${i}` }, `${scopeLabel(r.scope)} · ${whoLabel(r)}`))) : /* @__PURE__ */ import_react43.default.createElement("span", { className: "pl-muted" }, tr("skills.refsOnlyNone"))), skSec(tr("skills.filesTitle"), filesBody)));
  };
  return /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-agent-page pl-skills-page" }, /* @__PURE__ */ import_react43.default.createElement(
    FilterBar,
    {
      className: "pl-agent-toolbar",
      search: query,
      onSearchChange: setQuery,
      searchType: "text",
      searchClassName: "pl-agent-search",
      searchPlaceholder: tr("skills.searchPlaceholder"),
      searchAriaLabel: tr("skills.searchPlaceholder"),
      segments: sourceSegments,
      activeSegment: source,
      onSegmentChange: setSource,
      segmentAriaLabel: tr("skills.sourceFilterLabel"),
      right: /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-seg", role: "group", "aria-label": tr("skills.sortLabel") }, [["name", "skills.sortName"], ["refs", "skills.sortRefs"]].map(([k, i18n]) => /* @__PURE__ */ import_react43.default.createElement("button", { key: k, type: "button", className: sortMode === k ? "on" : "", "aria-pressed": sortMode === k, onClick: () => setSortMode(k) }, tr(i18n)))),
      countText: /* @__PURE__ */ import_react43.default.createElement("span", { className: "pl-agent-count" }, tr("skills.count", { n: filtered.length }))
    },
    /* @__PURE__ */ import_react43.default.createElement("button", { className: "pl-button", disabled: loading, onClick: loadStats }, tr("common.refresh"))
  ), scope === "workspace" && ws && !ws.projectRootFound ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-skills-note warn" }, tr("skills.wsRootHint", { path: ws.projectRoot })) : null, error ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-skills-note warn" }, tr("skills.loadError", { error })) : null, !error && !loading && scope === "global" && !latestWorkspaceSessionId() ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-skills-note" }, tr("skills.workspaceUnavailable")) : null, !error && !loading && fallback ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-skills-note" }, tr("skills.workspaceRefsFallback")) : null, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-wfws-body" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-wf-libcol" }, /* @__PURE__ */ import_react43.default.createElement("section", { className: "pl-agent-section" }, /* @__PURE__ */ import_react43.default.createElement(SectionHead, { title: tr("skills.pageTitle"), count: filtered.length }), filtered.length ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-skill-grid", role: "list" }, filtered.map((s) => {
    const key = `${scope}:${s.name}`, on2 = selectedKey === key, owners = s.owners || [], sources = normalizeSkillSources(s.sources);
    const fromText = owners.length ? owners.length > 1 ? tr("skills.fromMore", { who: whoLabel(owners[0]), n: owners.length }) : tr("skills.fromOwner", { who: whoLabel(owners[0]) }) : sources.includes("A") ? tr("skills.fromSystem") : sources.includes("B") ? tr("skills.fromProject") : null;
    return /* @__PURE__ */ import_react43.default.createElement("div", { key, className: on2 ? "pl-skill-card on" : "pl-skill-card", role: "listitem", "aria-selected": on2, tabIndex: 0, title: s.description || "", onClick: () => toggleSelect(key), onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleSelect(key);
      }
    } }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "head" }, /* @__PURE__ */ import_react43.default.createElement("span", { className: "name" }, s.name), /* @__PURE__ */ import_react43.default.createElement("span", { className: "badges" }, sources.map((x2) => /* @__PURE__ */ import_react43.default.createElement("span", { key: x2, className: "pl-badge" }, sourceBadge(x2))), s.missing ? /* @__PURE__ */ import_react43.default.createElement("span", { key: "missing", className: "pl-badge both" }, tr("skills.statusMissing")) : null, s.shadowed ? /* @__PURE__ */ import_react43.default.createElement("span", { key: "shadow", className: "pl-badge" }, tr("skills.shadowedTag")) : null)), /* @__PURE__ */ import_react43.default.createElement("div", { className: "desc" }, s.description || tr("skills.noneValue")), fromText ? /* @__PURE__ */ import_react43.default.createElement("div", { className: "foot pl-skill-from" }, fromText) : null);
  })) : /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-empty", style: { padding: "18px 0" } }, loading ? tr("common.loading") : tr(emptyKey, emptyKey === "skills.emptySearch" ? { q: query.trim() } : void 0)))), /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-wf-maincol" }, /* @__PURE__ */ import_react43.default.createElement("div", { className: "pl-agent-section-head" }, /* @__PURE__ */ import_react43.default.createElement("h3", null, tr("skills.previewTitle"))), renderPreview())));
}

// src/client/features/shells/WorkspacePanel.tsx
var TABS2 = ["tasks", "workflows", "agents", "skills", "settings"];
var TAB_I18N = { workflows: "nav.tabWorkflows", agents: "nav.tabAgents", skills: "nav.tabSkills", settings: "nav.tabSettings" };
function WorkspacePanel({ sessionId, compact = false, ctx }) {
  useLang();
  const { state, error, reload, updatedAt } = usePiline("workspace", sessionId), tick = useStoreTick();
  const [tab, setTab] = (0, import_react44.useState)("tasks"), [toast, setToast] = (0, import_react44.useState)(null), [selectedGraph, setSelectedGraph] = (0, import_react44.useState)(null);
  const [detail, setDetail] = (0, import_react44.useState)(null), [editTask, setEditTask] = (0, import_react44.useState)(null), [dialog, setDialog] = (0, import_react44.useState)(null);
  const [newTaskOpen, setNewTaskOpen] = (0, import_react44.useState)(false), [canvasTaskId, setCanvasTaskId] = (0, import_react44.useState)(null), [treeW, setTreeW] = (0, import_react44.useState)(320);
  const { busy, act } = usePanelAct("workspace", setToast, sessionId);
  const agents = state ? agentById(state.agents) : /* @__PURE__ */ new Map();
  const startTask = (id) => runTaskFromPanel(act, id, setToast, ctx, sessionId, (state?.tasks || []).find((t) => t.id === id) || null);
  const publishedGraphs = (state?.graphs || []).filter((g) => g.publishedVersion != null);
  const submitNewTask = async (v) => {
    const before = new Set((state?.tasks || []).map((t) => t.id));
    const hasSessionModels = v.sessionModels && typeof v.sessionModels === "object" && Object.keys(v.sessionModels).length > 0;
    const r = await act("task.create", {
      graphId: v.graphId,
      title: v.title,
      description: v.description,
      priority: v.priority === "" ? 2 : Number(v.priority),
      ...v.cycle ? { cycle: v.cycle } : {},
      ...v.module ? { module: v.module } : {},
      ...hasSessionModels ? { sessionModels: v.sessionModels } : {}
    }, tr("toast.taskCreated"));
    if (r.ok) {
      setNewTaskOpen(false);
      const created = (r.data?.tasks || []).find((t) => !before.has(t.id));
      if (created) setDetail(created);
    }
    return r;
  };
  const saveTaskEdit = async (v) => {
    const r = await act("task.update", { taskId: editTask.id, title: v.title, description: v.description, priority: v.priority !== "" ? Number(v.priority) : null, cycle: v.cycle || null }, tr("toast.taskUpdated"));
    if (!r.ok && /Unknown action/i.test(r.error || "")) {
      setToast({ text: tr("toast.updateUnsupported"), kind: "error" });
      return { ok: false };
    }
    if (r.ok) setEditTask(null);
    return r;
  };
  const tasks = state?.tasks || [], decisionCount = state ? decisionCards(state).length : 0;
  const detailTask = state && detail ? tasks.find((t) => t.id === detail.id) || detail : null, canvasTask = state && canvasTaskId ? tasks.find((t) => t.id === canvasTaskId) : null;
  const leaderSessionId = state && detailTask ? (state.instances || []).find((i) => i.taskId === detailTask.id && i.isTaskOwner)?.sessionId || null : null;
  const switchTab = (key) => {
    setTab(key);
    setDetail(null);
    setCanvasTaskId(null);
    setEditTask(null);
    setDialog(null);
    setNewTaskOpen(false);
    if (key === "workflows" && !selectedGraph && state) setSelectedGraph(state.graphs[0]?.id || null);
  };
  return /* @__PURE__ */ import_react44.default.createElement(
    PanelShell,
    {
      className: "pl-root" + (compact ? " compact" : ""),
      subtitle: tr("nav.pageTasks"),
      tabsAriaLabel: tr("nav.viewPiLine"),
      tabsContent: TABS2.map((key) => /* @__PURE__ */ import_react44.default.createElement(TabButton, { key, on: tab === key, onClick: () => switchTab(key) }, key === "tasks" ? /* @__PURE__ */ import_react44.default.createElement(import_react44.default.Fragment, null, tr("nav.tabTasks"), decisionCount ? /* @__PURE__ */ import_react44.default.createElement("span", { className: "pl-tab-badge" }, decisionCount > 99 ? "99+" : decisionCount) : null) : tr(TAB_I18N[key]))),
      updatedAt,
      hasState: Boolean(state),
      error,
      errorMessage: tr("toast.loadErrorTasks", { error }),
      onReload: reload,
      draftOpen: Boolean(dialog || editTask || newTaskOpen),
      dataMovedText: tr("common.dataMovedGuard"),
      collapsibleTools: true,
      topSlot: state ? /* @__PURE__ */ import_react44.default.createElement(DecisionPanel, { state, sessionId }) : null,
      toast,
      setToast,
      overlays: editTask || newTaskOpen || dialog ? /* @__PURE__ */ import_react44.default.createElement(import_react44.default.Fragment, null, editTask ? /* @__PURE__ */ import_react44.default.createElement(
        PromptDialog,
        {
          heading: tr("tasks.editTitle", { id: editTask.displayId }),
          confirmText: tr("common.save"),
          busy,
          onClose: () => setEditTask(null),
          onSubmit: saveTaskEdit,
          fields: [
            { key: "title", label: tr("tasks.titleField"), type: "text", required: true, value: editTask.title },
            { key: "priority", label: tr("tasks.priorityField"), type: "select", options: [{ value: "", label: tr("tasks.notSet") }, ...[0, 1, 2, 3, 4].map((p) => ({ value: String(p), label: priorityLabel(p) }))], value: priorityBadge(editTask.priority) ? String(editTask.priority) : "" },
            { key: "cycle", label: tr("tasks.cycleField"), type: "text", value: editTask.cycle || "" },
            { key: "description", label: tr("tasks.descLabel"), type: "textarea", value: editTask.description || "" }
          ]
        }
      ) : null, newTaskOpen ? /* @__PURE__ */ import_react44.default.createElement(NewTaskDialog, { published: publishedGraphs, agents: state?.agents || [], sessionId, busy, onClose: () => setNewTaskOpen(false), onCreate: submitNewTask, onGoWorkflows: () => {
        setNewTaskOpen(false);
        setSelectedGraph(state?.graphs?.[0]?.id || null);
        setTab("workflows");
      } }) : null, dialog ? /* @__PURE__ */ import_react44.default.createElement(PromptDialog, { ...dialog, busy, onClose: () => setDialog(null) }) : null) : null
    },
    tab === "tasks" && state ? /* @__PURE__ */ import_react44.default.createElement("div", { className: "pl-page pl-page-tasks" }, /* @__PURE__ */ import_react44.default.createElement(TaskWorkspace, { state, agents, act, busy, openTask: setDetail, setToast, sessionId, openWorkflow: (id) => {
      setSelectedGraph(id);
      setTab("workflows");
    }, createTask: () => setNewTaskOpen(true), runTask: startTask, canvasTaskId, setCanvasTaskId, canvasTask, ctx, treeW, setTreeW })) : null,
    tab === "workflows" && state ? /* @__PURE__ */ import_react44.default.createElement("div", { className: "pl-page pl-page-workflows" }, /* @__PURE__ */ import_react44.default.createElement(WorkflowWorkspace, { scope: "workspace", graphs: state.graphs || [], agents: state.agents || [], sessionId, act, busy, setToast, setDialog, selectedId: selectedGraph, onSelect: setSelectedGraph, ctx, surface: "sidebar" })) : null,
    tab === "agents" && state ? /* @__PURE__ */ import_react44.default.createElement("div", { className: "pl-page pl-page-agents" }, /* @__PURE__ */ import_react44.default.createElement(AgentPage, { scope: "workspace", agents: state.agents || [], graphs: state.graphs || [], act, busy, sessionId, chats: state.agentChats || [], models: state.agentChatModels || {}, efforts: state.agentChatEfforts || {}, ctx, chatSessionId: sessionId, copyAgent: (a) => act("agent.instantiate", { agentId: a.sourceId || String(a.id).slice("shared:agent:".length) }, tr("toast.copiedWorkspace")) })) : null,
    tab === "skills" ? /* @__PURE__ */ import_react44.default.createElement("div", { className: "pl-page pl-page-skills" }, /* @__PURE__ */ import_react44.default.createElement(SkillsPage, { scope: "workspace", sessionId })) : null,
    tab === "settings" && state ? /* @__PURE__ */ import_react44.default.createElement("div", { className: "pl-page pl-page-settings" }, /* @__PURE__ */ import_react44.default.createElement(WorkspaceSettingsPage, { state, act, busy, setToast, ctx, sessionId })) : null,
    detailTask && state ? /* @__PURE__ */ import_react44.default.createElement(TaskDetailDrawer, { task: detailTask, agents, act, busy, tick, setToast, sessionId, workspacePath: state.workspace?.path || "", close: () => setDetail(null), onEdit: setEditTask, editOpen: Boolean(editTask && editTask.id === detailTask.id), runTask: startTask, ctx, leaderSessionId }) : null
  );
}

// src/client/features/shells/GlobalPanel.tsx
var import_react45 = __toESM(require_react(), 1);
var kv = (label, value) => /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-kv", key: label }, /* @__PURE__ */ import_react45.default.createElement("span", null, label), value);
function GlobalPanel({ ctx }) {
  useLang();
  const { state, error, reload, updatedAt } = usePiline("global"), design = usePiline("globalDesign");
  const [tab, setTab] = (0, import_react45.useState)("workflows"), [toast, setToast] = (0, import_react45.useState)(null), [selectedGraph, setSelectedGraph] = (0, import_react45.useState)(null);
  const [dialog, setDialog] = (0, import_react45.useState)(null), [copyResult, setCopyResult] = (0, import_react45.useState)(null);
  const { busy, setBusy, act } = usePanelAct("global", setToast);
  const copyToWorkspace = async (type, payload) => {
    const sid = latestWorkspaceSessionId();
    if (!sid) {
      setToast({ text: tr("workflows.templateNeedWorkspace"), kind: "error" });
      return { ok: false };
    }
    setBusy(true);
    const r = await postAction("workspace", type, payload, sid);
    setBusy(false);
    if (r.ok) {
      setCopyResult({ type, result: r.data?.result || {} });
      return { ok: true };
    }
    toastError(setToast, r.error, r.code);
    return r;
  };
  const refreshAll = () => {
    reload();
    load("globalDesign");
  }, boundSid = latestWorkspaceSessionId(), g = state?.global || {}, meta = g.meta || {};
  const wsState = usePiline("workspace", boundSid).state;
  const graphs = design.state?.graphs || [], agents = design.state?.agents || [];
  const copyModal = copyResult ? (() => {
    const r = copyResult.result || {}, title = tr(copyResult.type === "agent.instantiate" ? "instantiate.titleAgent" : "instantiate.titleWorkflow");
    const rows = [
      ...r.graphName ? [[tr("instantiate.workflowCreated"), r.graphName]] : [],
      ...(r.agents || []).map((a) => [tr(a.reused ? "instantiate.agentReused" : "instantiate.agentCreated"), a.name || a.agentId]),
      ...r.skills?.length ? [[tr("instantiate.skills"), r.skills.join("、")]] : [],
      ...r.skipped?.length ? [[tr("instantiate.skipped"), r.skipped.join("、")]] : [],
      ...(r.warnings || []).map((w) => [tr("instantiate.warnings"), w])
    ];
    return /* @__PURE__ */ import_react45.default.createElement(Modal, { onClose: () => setCopyResult(null), label: title }, /* @__PURE__ */ import_react45.default.createElement("h2", null, title), rows.map(([k, v], i) => /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-kv", key: i }, /* @__PURE__ */ import_react45.default.createElement("span", null, k), /* @__PURE__ */ import_react45.default.createElement("strong", null, v))), /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-newtask-actions" }, /* @__PURE__ */ import_react45.default.createElement("button", { className: "pl-button", onClick: () => setCopyResult(null) }, tr("common.close")), /* @__PURE__ */ import_react45.default.createElement("button", { className: "pl-button primary", onClick: () => {
      setCopyResult(null);
      openAgentSession(ctx, latestWorkspaceSessionId());
    } }, tr("instantiate.open"))));
  })() : null;
  return /* @__PURE__ */ import_react45.default.createElement(
    PanelShell,
    {
      className: "pl-root pl-page-global",
      subtitle: tr("nav.pageGlobal"),
      tabsAriaLabel: tr("nav.viewGlobal"),
      tabsContent: [["workflows", "nav.tabWorkflows"], ["agents", "nav.tabAgents"], ["skills", "nav.tabSkills"], ["settings", "nav.tabSettings"]].map(([key, i18n]) => /* @__PURE__ */ import_react45.default.createElement(TabButton, { key, on: tab === key, onClick: () => {
        setTab(key);
        setDialog(null);
      } }, tr(i18n))),
      updatedAt: design.updatedAt || updatedAt,
      hasState: Boolean(state),
      error,
      errorMessage: tr("toast.loadErrorGlobal", { error }),
      onReload: reload,
      draftOpen: Boolean(dialog),
      dataMovedText: tr("common.dataMoved"),
      onRefreshData: refreshAll,
      extraToolsBefore: boundSid ? /* @__PURE__ */ import_react45.default.createElement("button", { className: "pl-button ghost", title: boundSid, onClick: () => openAgentSession(ctx, boundSid) }, tr("nav.backSession")) : null,
      extraToolsAfter: error || sseState.phase !== "open" ? /* @__PURE__ */ import_react45.default.createElement("button", { className: "pl-button ghost", onClick: refreshAll }, tr("common.refresh")) : null,
      toast,
      setToast,
      overlays: dialog || copyModal ? /* @__PURE__ */ import_react45.default.createElement(import_react45.default.Fragment, null, dialog ? /* @__PURE__ */ import_react45.default.createElement(PromptDialog, { ...dialog, busy, onClose: () => setDialog(null) }) : null, copyModal) : null
    },
    tab === "workflows" ? /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-page pl-page-workflows" }, design.state ? /* @__PURE__ */ import_react45.default.createElement(WorkflowWorkspace, { scope: "global", graphs, agents, act, busy, setToast, setDialog, selectedId: selectedGraph, onSelect: setSelectedGraph, copyToWorkspace, ctx, surface: "main" }) : /* @__PURE__ */ import_react45.default.createElement(Skel, { label: tr("common.loadingWorkflow") })) : tab === "agents" ? /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-page pl-page-agents" }, /* @__PURE__ */ import_react45.default.createElement(AgentPage, { scope: "global", agents, graphs, act, busy, sessionId: boundSid, chats: wsState?.agentChats || [], models: wsState?.agentChatModels || {}, efforts: wsState?.agentChatEfforts || {}, ctx, chatSessionId: boundSid, copyAgent: (a) => copyToWorkspace("agent.instantiate", { agentId: a.sourceId || a.id }) })) : tab === "skills" ? /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-page pl-page-skills" }, /* @__PURE__ */ import_react45.default.createElement(SkillsPage, { scope: "global" })) : /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-page pl-page-settings" }, /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-global-grid" }, /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-card pl-global-card" }, /* @__PURE__ */ import_react45.default.createElement("h3", null, tr("settings.instanceSection")), kv(tr("settings.pluginVersion"), /* @__PURE__ */ import_react45.default.createElement("strong", null, meta.pluginVersion || "—")), kv(tr("settings.globalSchema"), /* @__PURE__ */ import_react45.default.createElement("strong", null, `v${meta.schemaVersion || "—"}`)), kv(tr("settings.instanceId"), /* @__PURE__ */ import_react45.default.createElement("code", null, meta.instanceId || "—")), kv(tr("settings.globalLibrary"), /* @__PURE__ */ import_react45.default.createElement("code", { title: g.dbPath }, g.dbPath || "—"))), /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-card pl-global-card" }, /* @__PURE__ */ import_react45.default.createElement("h3", null, tr("settings.globalSettingsTitle")), g.settings?.length ? g.settings.map((x2, i) => /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-kv", key: x2.key || i }, /* @__PURE__ */ import_react45.default.createElement("span", null, x2.key), /* @__PURE__ */ import_react45.default.createElement("strong", null, x2.value))) : /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-empty", style: { padding: "18px 0" } }, tr("empty.globalSettings"))), /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-card pl-global-card" }, /* @__PURE__ */ import_react45.default.createElement("h3", null, tr("settings.workspacesTitle")), state?.workspaces?.length ? state.workspaces.map((w) => /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-global-ws-row", key: w.id }, /* @__PURE__ */ import_react45.default.createElement("div", null, /* @__PURE__ */ import_react45.default.createElement("strong", null, w.title || w.path), /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-muted pl-mono", title: w.path }, w.path)), /* @__PURE__ */ import_react45.default.createElement("span", { className: "pl-muted" }, tr("settings.sessionCount", { n: w.sessions })))) : /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-empty", style: { padding: "18px 0" } }, tr("empty.workspaces")))), /* @__PURE__ */ import_react45.default.createElement("div", { className: "pl-global-note" }, tr("settings.workspaceHint")))
  );
}

// src/client/index.tsx
var ALL_STYLES = [tokens_default, primitives_default, tasks_default, workflow_default, agents_skills_default, settings_gate_default].join("\n");
var WorkspaceSidebar = (props) => /* @__PURE__ */ import_react46.default.createElement(WorkspacePanel, { sessionId: props?.sessionId, compact: true, ctx: props?.ctx });
var TabTitle = () => /* @__PURE__ */ import_react46.default.createElement("span", { className: "pl-rt-title" }, /* @__PURE__ */ import_react46.default.createElement(Icon, { size: 16 }), "PiLine");
var plugin = {
  inject: ["slots", "sidebarRight", "sidebarRightTabs", "theme", "uiWorkspace", "layout"],
  apply(ctx) {
    ctx.effect(() => {
      const style = document.createElement("style");
      style.setAttribute("data-piline", "plugin");
      style.textContent = ALL_STYLES;
      document.head.appendChild(style);
      return () => {
        style.remove();
      };
    }, "piline: client styles");
    ctx.effect(() => syncHostTheme(), "piline: plugin theme");
    ctx.effect(() => startSse(), "piline: sse push");
    ctx.effect(() => {
      const autoOpen = createAutoOpenSidebar({
        sidebarRight: ctx.sidebarRight,
        loadState: async (sid) => {
          await load("workspace", sid);
          const c = cacheFor("workspace", sid);
          return c.failed ? null : c.state;
        },
        tabKind: TAB_KIND,
        wideQuery: () => typeof matchMedia === "function" ? matchMedia("(width > 768px)").matches : false
      });
      autoOpen.observe();
      return () => autoOpen.dispose();
    }, "piline: auto open sidebar");
    ctx.effect(() => ctx.sidebarRightTabs.register({
      id: TAB_ID,
      kind: TAB_KIND,
      priority: "builtin",
      keepMounted: true,
      title: () => "PiLine",
      icon: () => /* @__PURE__ */ import_react46.default.createElement(Icon, { size: 16 }),
      guide: [{ id: "workspace", order: 15, title: () => tr("nav.workspaceGuide"), description: () => tr("nav.workspaceGuideDesc"), icon: (props) => /* @__PURE__ */ import_react46.default.createElement(Icon, { size: 28, ...props || {} }) }]
    }), "piline: workspace tab type");
    ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: "piline" }, guarded("nav.slotGlobal", () => /* @__PURE__ */ import_react46.default.createElement(GlobalPanel, { ctx }))));
    ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: "piline", order: 20, label: () => "PiLine" }, (props) => /* @__PURE__ */ import_react46.default.createElement(Icon, { ...props || {} })));
    ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: TAB_ID }, guarded("nav.slotWorkspace", (props) => /* @__PURE__ */ import_react46.default.createElement(WorkspaceSidebar, { sessionId: props?.sessionId, ctx }))));
    ctx.slots.inject("sidebar.right.pane.tab.title", () => ctx.slots.register({ name: "sidebar.right.pane.tab.title", key: TAB_ID }, TabTitle));
    try {
      ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "piline.overlay" }, () => /* @__PURE__ */ import_react46.default.createElement(OverlayMount, null)));
      setOverlayLive(true);
    } catch {
      setOverlayLive(false);
    }
  }
};
var index_default = plugin;
/*! Bundled license information:

dompurify/dist/purify.es.mjs:
  (*! @license DOMPurify 3.5.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.1/LICENSE *)
  (*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE *)
*/

    return module.exports.default || module.exports;
  },
});
