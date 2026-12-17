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
  SlotGuard: () => SlotGuard,
  default: () => index_default,
  guarded: () => guarded
});
module.exports = __toCommonJS(index_exports);
var import_react33 = __toESM(require_react(), 1);

// src/client/styles/tokens.css
var tokens_default = '/* PiLine visual tokens, theme palettes, layout roots & global motion rules */\n[data-pl-theme="light"]{\n  --pl-todo-color:color-mix(in srgb,var(--dsw-alias-state-idle-primary) 68%,#000);\n  --dsw-alias-bg-base:#e9e9e9; --dsw-alias-bg-layer-1:#faf7f1; --dsw-alias-bg-layer-2:#f3efe7; --dsw-alias-border-l1:rgba(61,55,48,.12); --dsw-alias-border-l2:rgba(61,55,48,.16);\n  --dsw-alias-brand-primary:#0e6e63; --dsw-alias-label-primary:#3d3730; --dsw-alias-label-secondary:#5a5348;\n  --dsw-alias-state-error-primary:#9c4436; --dsw-alias-state-idle-primary:#857d70; --dsw-alias-state-success-primary:#4e7a4e; --dsw-alias-state-warn-primary:#a97323;\n}\n[data-pl-theme="dark"]{\n  --pl-todo-color:var(--dsw-alias-state-idle-primary);\n  --dsw-alias-bg-base:#1e1c1b; --dsw-alias-bg-layer-1:#262322; --dsw-alias-bg-layer-2:#2a2725; --dsw-alias-border-l1:rgba(207,199,189,.1); --dsw-alias-border-l2:rgba(207,199,189,.14);\n  --dsw-alias-brand-primary:#6db3a3; --dsw-alias-label-primary:#cfc7bd; --dsw-alias-label-secondary:#b0a89c;\n  --dsw-alias-state-error-primary:#c76f5e; --dsw-alias-state-idle-primary:#948d83; --dsw-alias-state-success-primary:#84b489; --dsw-alias-state-warn-primary:#d3a765;\n}\n.pl-root,.pl-overlay-host{\n  --pl-space-1:4px; --pl-space-2:8px; --pl-space-3:12px; --pl-space-4:16px; --pl-space-5:22px; --pl-radius-1:6px; --pl-radius-2:8px; --pl-radius-3:12px;\n  --pl-font-micro:9.5px; --pl-font-xs:10.5px; --pl-font-sm:11.5px; --pl-font-md:12.5px; --pl-font-sec:13px; --pl-font-lg:14px; --pl-font-xl:17px; --pl-font-2xl:20px;\n  --pl-shadow-1:0 1px 2px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.04); --pl-shadow-2:0 6px 18px rgba(0,0,0,.10); --pl-line-height:1.5; --pl-dur-1:120ms; --pl-dur-2:200ms; --pl-indent-step:12px;\n  --pl-pri-p0-bg:#de2b3a; --pl-pri-p0-fg:#fff; --pl-pri-p1-bg:#f59f0a; --pl-pri-p1-fg:#fff;\n  --pl-pri-p2-bg:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,#ffdf6b); --pl-pri-p2-fg:#fff; --pl-pri-p3-bg:color-mix(in srgb,#3b6ea5 88%,var(--dsw-alias-label-primary)); --pl-pri-p3-fg:#fff;\n  --pl-pri-p4-bg:#fff; --pl-pri-p4-fg:#12100e; --pl-scope-own:var(--dsw-alias-brand-primary); --pl-scope-global:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-label-secondary));\n  --pl-node-agent:var(--dsw-alias-brand-primary); --pl-node-human:var(--dsw-alias-label-secondary); --pl-node-collab:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-label-secondary));\n  --pl-track-cell-min:200px; --pl-track-dim-opacity:.55;\n  --pl-track-success:var(--dsw-alias-state-success-primary); --pl-track-current:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 60%,var(--dsw-alias-state-success-primary)); --pl-track-warn:var(--dsw-alias-state-warn-primary); --pl-track-danger:var(--dsw-alias-state-error-primary); --pl-track-off:var(--dsw-alias-border-l2); --pl-track-skip:var(--dsw-alias-state-idle-primary);\n  --pl-runway-bg:color-mix(in srgb,var(--dsw-alias-label-secondary) 28%,var(--dsw-alias-bg-layer-2)); --pl-runway-dash:color-mix(in srgb,var(--dsw-alias-label-secondary) 36%,transparent);\n  --pl-flora-grass:color-mix(in srgb,var(--dsw-alias-state-success-primary) 78%,var(--dsw-alias-label-secondary)); --pl-flora-flower:var(--dsw-alias-state-warn-primary); --pl-flora-center:var(--dsw-alias-bg-layer-1); --pl-runner-dust:color-mix(in srgb,var(--dsw-alias-label-secondary) 45%,transparent);\n}\n/* 深色下 P0 白字，P1 / P2 黑字（Geeson 拍板）。放在基础令牌块之后：同等特异度靠后者覆盖，写在上面那个深色块里会被基础块盖掉。 */\n[data-pl-theme="dark"]{--pl-pri-p0-bg:#ff5d5d; --pl-pri-p0-fg:#fff; --pl-pri-p1-bg:#ffa02e; --pl-pri-p1-fg:#12100e; --pl-pri-p2-fg:#12100e}\n\n.pl-root{position:relative;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;padding:var(--pl-space-5) 26px 44px;box-sizing:border-box}\n.pl-overlay-host{position:fixed;inset:0;z-index:80;pointer-events:none;font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;color:var(--dsw-alias-label-primary)}\n.pl-ov-scope{position:fixed;left:var(--pl-ov-l,0);top:var(--pl-ov-t,0);width:var(--pl-ov-w,100vw);height:var(--pl-ov-h,100vh);z-index:81;pointer-events:none}\n.pl-overlay-host > :not(.pl-ov-scope),.pl-ov-scope > *{pointer-events:auto} .pl-root *,.pl-overlay-host *,.pl-dp-panel,.pl-dp-panel *{box-sizing:border-box}\n.pl-root.narrow,.pl-wf-maincol-scroll,.pl-agent-body{overflow:auto} .pl-root.narrow .pl-page,.pl-root.narrow .pl-wf-libcol,.pl-root.narrow .pl-wf-maincol-scroll{flex:none;overflow:visible}\n.pl-root button,.pl-root input,.pl-root select,.pl-root textarea,.pl-overlay-host button,.pl-overlay-host input,.pl-overlay-host select,.pl-overlay-host textarea{font:inherit;font-size:var(--pl-font-sm);color:inherit}\n.pl-root button,.pl-root [role=button]{transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1),box-shadow var(--pl-dur-1),filter var(--pl-dur-1)}\n.pl-root button:focus-visible,.pl-root [role=button]:focus-visible,.pl-root input:focus-visible,.pl-root select:focus-visible,.pl-root textarea:focus-visible,.pl-overlay-host button:focus-visible,.pl-overlay-host [role=button]:focus-visible,.pl-overlay-host input:focus-visible,.pl-overlay-host select:focus-visible,.pl-overlay-host textarea:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}\n.pl-root button:active:not(:disabled){filter:brightness(.94)} .pl-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;flex:none}\n.pl-page{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}\n.pl-brand{display:flex;align-items:center;gap:10px} .pl-brand>svg,.pl-rt-title svg{flex:none;color:var(--dsw-alias-brand-primary)}\n.pl-brand h1{font-size:var(--pl-font-xl);margin:0;font-weight:750;letter-spacing:-.02em} .pl-brand p{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-tabs{display:flex;gap:2px;margin:0 10px} .pl-tabs button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-md);padding:6px 11px;border-radius:var(--pl-radius-2);cursor:pointer}\n.pl-tabs button:hover,.pl-ws-menu button:hover,.pl-colpop-grip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}\n.pl-tabs button.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-root.compact{padding:14px var(--pl-space-3) 28px} .pl-root.compact .pl-head{gap:6px;margin-bottom:10px}.pl-root.compact .pl-brand h1,.pl-root.compact .pl-brand p,.pl-theme-btn .t,.pl-lang-btn .seg,.pl-lang-btn .sep,.pl-root.narrow .pl-agent-card .copy,.pl-root.narrow .pl-ws-menu::-webkit-scrollbar{display:none}\n.pl-root.compact .pl-button.primary{padding:0 var(--pl-space-2)} @media(max-width:800px){.pl-root{padding:var(--pl-space-4) 14px 36px}}\n@keyframes plspin{to{transform:rotate(360deg)}} @keyframes plbreathe{0%,100%{opacity:.45}50%{opacity:1}}\n@keyframes plpulse{0%,100%{opacity:.35;transform:scale(.78)}50%{opacity:1;transform:scale(1.18)}} @keyframes plcheck{from{stroke-dashoffset:16}to{stroke-dashoffset:0}}\n@keyframes plslide{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}} @keyframes plshimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}\n/* §6.13 (Geeson D2=B): status icons keep motion under reduced-motion; drawer & skeleton disable it. */\n@media (prefers-reduced-motion: reduce){.pl-drawer-panel,.pl-skel-row::after{animation:none}}\n';

// src/client/styles/primitives.css
var primitives_default = `/* Shared UI primitives, semantic utilities, forms, modals, markdown, prompt editor & combobox */.pl-spacer,.pl-agent-leave .spacer{flex:1} .pl-flex{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}.pl-flex > button,.pl-theme-btn svg,.pl-task-main .pl-card,.pl-tc-meta .pl-id,.pl-instance-band .pl-id,.pl-wf-node .pl-kind-badge,.pl-wfws-bar,.pl-tv.narrow .pl-task-toolbar .pl-button,.pl-agent-toolbar .pl-button,.pl-agent-card .badge,.pl-agent-card .copy,.pl-skill-kv span{flex:none}.pl-kv:last-child,.pl-global-ws-row:last-child,.pl-ttable tbody tr:last-child td,.pl-wf-node:last-child,.pl-agent-usage-row:last-child,.pl-fk-row:last-child,.pl-session-table tbody tr:last-child td,.pl-session-modal-row:last-child{border-bottom:0}
.pl-task-card:first-of-type,.pl-taskdirs-row:first-child{border-top:0}
.pl-combo-option.on,.pl-combo-option:hover,.pl-md th,.pl-ttable tbody tr.pl-task-row:hover td,.pl-task-card:hover,.pl-tree-row[role=button]:hover,.pl-wf-agentsel-row:hover,.pl-dp-opt:hover{background:var(--dsw-alias-bg-layer-2)}.pl-tt-status .txt,.pl-tree-row .n,.pl-tree-pop .v,.pl-wf-agentsel-row .who .n,.pl-wf-agentsel-row .who .r,.pl-agent-card .name .txt,.pl-agent-detail-head .title .txt,.pl-agent-usage-row .u,.pl-sk-subject .t,.pl-fk-searchpick .n,.pl-fk-searchpick .d,.pl-fk-card-name,.pl-session-tr-name .txt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-dyn-ev,.pl-dyn-code,.pl-ws-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-card .meta,.pl-agent-card .role,.pl-skill-from,.pl-ws-stat .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-combo-option .s,.pl-wfc-card .wfc-who .w{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tt-exp:focus-visible,.pl-wf-card:focus-visible,.pl-wf-agentctl:focus-visible,.pl-skill-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-input:focus,.pl-textarea:focus,.pl-combo-input:focus,.pl-gnode:hover,.pl-wf-search:focus,.pl-wf-agentsel-search:focus,.pl-agent-search:focus,.pl-wf-inspector .field input:focus,.pl-wf-inspector .field select:focus,.pl-wf-inspector .field textarea:focus,.pl-agent-form .field input:focus,.pl-agent-form .field select:focus,.pl-agent-form .field textarea:focus{border-color:var(--dsw-alias-brand-primary)}.pl-st.run,.pl-pstatus.run,.pl-md a,.pl-tt-status.running,.pl-tt-cur.running,.pl-tc-title:hover,.pl-tree-group > button:hover,.pl-taskdirs-row .pl-taskdirs-path:hover,.pl-st.ready,/* v0.4.0 M1：Node 显示状态按词表着色（ready / awaiting / unexecuted / paused）。 */
.pl-tt-status.ready,.pl-pstatus.ready,.pl-tt-cur.ready,.pl-sbadge.ready{color:var(--dsw-alias-brand-primary)}.pl-st.done,.pl-pstatus.done,.pl-tt-status.done,.pl-gnode.marker.is-done .marker-icon,.pl-wf-valid .ok,.pl-wf-inspector .check .ok,.pl-st.closed{color:var(--dsw-alias-state-success-primary)}.pl-st.block,.pl-pstatus.blocked,.pl-tt-status.blocked,.pl-tt-cur.blocked,.pl-skills-note.warn,.pl-st.await,.pl-st.idle,.pl-tt-status.awaiting,.pl-pstatus.awaiting,.pl-tt-cur.awaiting,.pl-sbadge.awaiting{color:var(--dsw-alias-state-warn-primary)}.pl-menu button.danger,.pl-menu button.danger:hover,.pl-drawer-menu .pl-mi.danger,.pl-wf-valid .bad,.pl-wf-inspector .check .bad,.pl-wfc-card .miss,.pl-skill-chip button:hover,.pl-dp-error,.pl-st.failed,.pl-fk-required{color:var(--dsw-alias-state-error-primary)}.pl-st.term,.pl-muted,.pl-kv span,.pl-time,.pl-tree-pop .k,.pl-skill-kv span,.pl-dp-meta,.pl-st.pause,.pl-st.planned,.pl-fk-searchpick .ph,.pl-tt-status.unexecuted,.pl-pstatus.unexecuted,.pl-tt-cur.unexecuted,.pl-sbadge.unexecuted,.pl-tt-status.paused,.pl-pstatus.paused,.pl-tt-cur.paused,.pl-sbadge.paused{color:var(--dsw-alias-label-secondary)}.pl-live.on,.pl-badge.L2,.pl-tree-pop .v,.pl-session-model-clear:hover{color:var(--dsw-alias-label-primary)}.pl-md th,.pl-md strong,.pl-ws-row.dir .pl-ws-name,.pl-ws-setting-meta .lbl{font-weight:600}
.pl-kv code,.pl-agent-card .pill.model,.pl-dyn-code,.pl-wf-ver{font-family:ui-monospace,Menlo,monospace}.pl-tree-pop .k{white-space:nowrap}
.pl-rt-title{display:inline-flex;align-items:center;gap:5px;font-size:var(--pl-font-sm);font-weight:650} .pl-vdiv{width:1px;height:16px;background:var(--dsw-alias-border-l1);flex:none;margin:0 3px}
.pl-tools,.pl-wfws-bar,.pl-ws-owner-bar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0}
.pl-button{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;flex:none}
.pl-button:hover,.pl-wfc-marker.end{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)} .pl-button.ghost{background:transparent}.pl-tools .pl-button.ghost,.pl-session-name:hover{border-color:var(--dsw-alias-border-l1)}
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
.pl-live{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;cursor:pointer}.pl-live:hover,.pl-drawer-close:hover,.pl-fk-searchpick.pl-fk-action:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)} .pl-live .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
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
.pl-pri.p4{background:var(--pl-pri-p4-bg);color:var(--pl-pri-p4-fg);border-color:var(--dsw-alias-border-l2)}/* v0.3.0 M4：新建任务优先级平铺单选——复用 .pl-pri 令牌配色，选中态用外描边 + 加粗（不只靠色深）。 */
.pl-pri-pick,.pl-fk-radio{display:flex;gap:6px;flex-wrap:wrap}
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
.pl-st.block rect{fill:currentColor;animation:plbreathe 2.2s ease-in-out infinite} .pl-st.term rect{fill:currentColor;opacity:1} .pl-st.term .ring{opacity:.95}
.pl-st.closed .check{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round} .pl-st.failed .cross{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.pl-pstatus{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-chev-btn{border:0;background:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md);width:24px;height:24px;display:grid;place-items:center;padding:0;border-radius:5px;cursor:pointer;flex:none}
.pl-chev-btn:hover,.pl-tt-exp:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)} .pl-fold-ico{display:block;transition:transform var(--pl-dur-1)} .pl-fold-ico.open{transform:rotate(90deg)}.pl-count,.pl-wf-ver,.pl-status-extra{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400} .pl-time,.pl-mono,.pl-skill-file-head code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-cycle{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-chip{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1);margin-left:2px}
.pl-chip-row{display:flex;flex-wrap:wrap;gap:5px} .pl-derived,.pl-inbox-node{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tl-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);flex:none} .pl-snap-note{margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-owner-name{min-width:44px} .pl-owner-avatar{display:inline-flex;flex:none} .pl-avatar img{width:100%;height:100%;display:block} .pl-avatar-fallback{background:#fff;color:#0f172a}
.pl-avatar{width:18px;height:18px;min-width:18px;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center;font-family:-apple-system,sans-serif;font-size:var(--pl-font-micro);font-weight:700;flex:none;background:#fff;border:1px solid rgba(15,23,42,.08);color:#0f172a}
.pl-avatar.big{width:38px;height:38px;font-size:var(--pl-font-lg);border-radius:9px}
.pl-kind-badge{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 6px;border-radius:5px;border:1px solid color-mix(in srgb,var(--pl-node-color,var(--pl-node-agent)) 45%,transparent);color:var(--pl-node-color,var(--pl-node-agent));font-size:var(--pl-font-micro);line-height:1;white-space:nowrap;background:transparent}
.pl-kind-badge svg{display:block;flex:none;width:10px;height:10px} .pl-kind-badge.agent{--pl-node-color:var(--pl-node-agent)} .pl-kind-badge.human{--pl-node-color:var(--pl-node-human)} .pl-kind-badge.collab{--pl-node-color:var(--pl-node-collab)}
.pl-kind-badge.icon-only{width:16px;height:16px;padding:0;border:0;gap:0;justify-content:center;background:transparent} .pl-kind-badge.icon-only svg{width:12px;height:12px}
.pl-kind-legend{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-empty{padding:50px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md)} .pl-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-lg);margin-bottom:6px}
.pl-empty-actions,.pl-agent-empty-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.pl-empty-actions,/* 概览 pills 与上方字段衔接 12px */
.pl-wf-inspector .stat{margin-top:12px}
.pl-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px} .pl-field > label,.pl-agent-count{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-field .pl-input,.pl-field .pl-select{height:30px;font-size:var(--pl-font-sm);width:100%} .pl-field .pl-textarea{margin-top:0;min-height:60px}
.pl-field-head,.pl-pf-bar,.pl-skill-editor-head,.pl-skill-file-head{display:flex;align-items:center;justify-content:space-between;gap:8px} .pl-field-head label,.pl-wf-agentsel h2{margin:0}
.pl-input{height:28px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:0;outline:none}
.pl-select{appearance:none;-webkit-appearance:none;height:25px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%237c8797' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);padding:0 26px 0 var(--pl-space-2);max-width:220px}[data-pl-theme="dark"] .pl-select,[data-pl-theme="dark"] .pl-fk-select,[data-pl-theme="dark"] .pl-root select:not(.pl-fk-select){background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23a8b3c0' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
.pl-textarea{width:100%;min-height:44px;margin-top:6px;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);line-height:var(--pl-line-height);resize:vertical;outline:none}
.pl-edit-actions{display:flex;align-items:center;gap:6px;margin-top:var(--pl-space-3)} .pl-addwrap{position:relative;display:inline-flex}
.pl-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);border-radius:10px;padding:var(--pl-space-3) 14px;font-size:var(--pl-font-md)}
.pl-fresh{display:flex;align-items:center;gap:var(--pl-space-2);flex:none;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-radius:10px;font-size:var(--pl-font-sm);margin-bottom:10px}
.pl-toast{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);z-index:120;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-radius:9px;padding:9px 14px;font-size:var(--pl-font-sm);box-shadow:0 8px 24px rgba(0,0,0,.15);max-width:min(520px,80%);text-align:center}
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
.pl-combo-empty{padding:6px 8px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-combo-input,.pl-wf-agentsel-search{width:100%;height:30px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);outline:none}
.pl-combo-menu{position:absolute;left:0;right:0;top:calc(100% + 4px);max-height:220px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:30;padding:4px}
/* v0.4.3 修复：下方空间不足时向上弹出（由 SessionModelPicker 按裁切祖先实测可用高度决定），不再靠底部留白硬撑 */
.pl-combo-menu.up{top:auto;bottom:calc(100% + 4px);box-shadow:0 -8px 24px rgba(0,0,0,.14)}
.pl-combo-option{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;text-align:left;border:0;background:none;padding:5px 7px;border-radius:6px;cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary)}
.pl-combo-option .t{font-size:var(--pl-font-sm);line-height:1.3} .pl-combo-group:not(:first-child){margin-top:3px;border-top:1px dashed var(--dsw-alias-border-l1);padding-top:5px}
.pl-combo-group{font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary);letter-spacing:.05em;padding:6px 7px 2px;line-height:1.2;cursor:default}
.pl-md{font-size:var(--pl-font-sm);line-height:1.6;color:var(--dsw-alias-label-primary);white-space:normal;word-break:break-word;min-width:0}.pl-md > :first-child,.pl-fk-section .pl-fk-field + .pl-fk-field,.pl-session-modal-agent .pl-session-agent{margin-top:0} .pl-md > :last-child{margin-bottom:0} .pl-md p,.pl-md ul,.pl-md ol,.pl-md blockquote,.pl-md pre,.pl-md table{margin:0 0 8px}
.pl-md ul,.pl-md ol{padding-left:20px} .pl-md li{margin:0 0 4px} .pl-md h1,.pl-md h2,.pl-md h3,.pl-md h4{font-weight:600;line-height:1.3}
.pl-md h1{margin:14px 0 8px;font-size:var(--pl-font-lg)} .pl-md h2{margin:12px 0 8px;font-size:var(--pl-font-md)} .pl-md h3,.pl-md h4{margin:10px 0 6px;font-size:var(--pl-font-sm)}
.pl-md blockquote{padding:4px 12px;border-left:3px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.pl-md pre{padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.5}
.pl-md code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);background:var(--dsw-alias-bg-layer-2);border-radius:4px;padding:1px 5px} .pl-md pre code{background:transparent;padding:0}
.pl-md table{border-collapse:collapse;font-size:var(--pl-font-xs);max-width:100%;display:block;overflow:auto} .pl-md th,.pl-md td{border:1px solid var(--dsw-alias-border-l1);padding:4px 8px;text-align:left}
.pl-md hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:12px 0}.pl-pf,.pl-fk-rows{display:flex;flex-direction:column} .pl-pf-bar{margin-top:6px}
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
.pl-fk-label{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.3}.pl-fk-hint,.pl-fk-valuetext-sec{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4}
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
.pl-fk-radio-opt{height:28px;padding:0 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-fk-radio-opt.on{background:var(--pl-scope-own);border-color:var(--pl-scope-own);color:#fff;font-weight:700}
.pl-fk-radio-opt:focus-visible{outline:2px solid var(--pl-scope-own);outline-offset:1px}
.pl-fk-searchpick{display:flex;align-items:center;gap:8px;width:100%;height:30px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;text-align:left}
.pl-fk-searchpick .d{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}
.pl-fk-chips{display:flex;flex-wrap:wrap;gap:6px}
.pl-fk-chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 8px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}.pl-fk-chip .def,.pl-session-used{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-fk-chip button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0 2px;font-size:var(--pl-font-micro)}
.pl-fk-card-row{display:flex;align-items:center;gap:8px;min-width:0}
.pl-fk-card-slug{margin-left:auto;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-fk-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1)}.pl-fk-row-main,.pl-fk-row-sec,.pl-fk-valueentity,.pl-session-td-main,.pl-session-modal-name,.pl-session-modal-agent,.pl-session-modal-model{min-width:0}
.pl-fk-row-main{flex:1 1 auto;display:flex;align-items:center;gap:6px;overflow:hidden}
.pl-fk-row-sec{flex:none;display:flex;align-items:center;gap:6px;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-fk-row-actions{flex:none;display:flex;gap:4px}
.pl-fk-section{display:flex;flex-direction:column;gap:10px;margin-top:20px}
.pl-fk-section-head{display:flex;align-items:center;gap:8px}
.pl-fk-section-head h4{margin:0;font-size:var(--pl-font-sm)}
.pl-fk-btnrow{display:flex;justify-content:flex-end;gap:8px;flex:none}
/* 兜底：任何遗漏 className 的原生 select 也套统一箭头/内边距（防回归）。 */
.pl-root select:not(.pl-fk-select){appearance:none;-webkit-appearance:none;height:25px;padding:0 26px 0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%237c8797' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);max-width:100%}/* ===== v0.4 M8 字段三槽位（尺寸规范：控件高 30 / 描述 96 / 提示词 200 / 块内 6 / 块间 20 / chip 24,6）===== */
.pl-fk-block,.pl-fk-block > .pl-fk-value,.pl-fk-block > .pl-fk-control{display:flex;flex-direction:column;gap:6px;min-width:0}/* Geeson 2026-12-13 规则：块内 6px、块间 20px、只用间距不加分隔线。
   块间用兄弟 margin 精确定义 20px，宿主容器需 gap:0（见 .pl-wf-editor-body）。 */
.pl-fk-block + .pl-fk-block,.pl-fk-btnrow + .pl-fk-block,.pl-fk-block + .pl-fk-btnrow,/* Section 之后接字段块（如「会话」→「校验」）同样保持 20px，不留 0px 塌陷。 */
.pl-fk-section + .pl-fk-block{margin-top:20px}
/* 概览 pills 属于块级元素，前后都要保持 20px 节奏（否则会出现 0px 的塌陷）。 */
.pl-wf-inspector>.stat{margin:20px 0 0}
.pl-fk-block > .pl-fk-label{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:4px}
.pl-fk-block > .pl-fk-control{align-items:stretch}
.pl-fk-block > .pl-fk-control:has(.pl-fk-addaction){flex-direction:row;align-items:center;gap:8px}
.pl-fk-addaction{height:28px;padding:0 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer;flex:none}
.pl-fk-addaction:hover:not(:disabled){color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-secondary)}
.pl-fk-addaction:disabled{opacity:.5;cursor:default}
.pl-fk-valuetext{display:flex;flex-direction:column;gap:2px}
.pl-fk-valuetext-primary{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);line-height:1.45}
.pl-fk-radio-opt svg{vertical-align:-3px;margin-right:5px}
/* 提示词多行框加大：min-height 200px、垂直可拖。 */
.pl-fk-prompt textarea{min-height:200px;resize:vertical}
/* 紧凑动作型选择入口（值区已展示实体，控件区只留「更换」）：不要占满整行。 */
.pl-fk-searchpick.pl-fk-action{align-self:flex-start;display:inline-flex;align-items:center;gap:5px;width:auto;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);cursor:pointer}
.pl-fk-caret{flex:0 0 auto;opacity:.7}
.pl-owner-change{align-self:flex-start;height:28px}
/* 优先级/类型分段：不换行、等宽、高 30 */
.pl-fk-radio{display:flex;flex-wrap:nowrap;gap:6px}
.pl-fk-radio-opt{flex:1 1 0;min-width:0;height:30px;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}
.pl-fk-radio-opt svg,.pl-fk-radio-opt .pl-kind-badge{flex:0 0 auto}.pl-fk-radio-opt.on,.pl-fk-radio-opt.on svg{color:#fff}
/* Skill chip：环节独有带主题色边框 */
.pl-fk-chip.owned{border-color:var(--pl-scope-own)}
/* ===== v0.4 M10 会话只读表格 + 管理会话弹框 + 改名输入框修正 ===== */
.pl-fk-section-head .pl-manage-sessions-btn{margin-left:auto}
.pl-session-table{width:100%;border-collapse:collapse;table-layout:fixed;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}
.pl-session-table th{padding:6px 8px;text-align:left;font-size:var(--pl-font-micro);font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-session-table th:last-child{width:40%}
.pl-session-table td{padding:7px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle}
.pl-session-tr-name{display:flex;align-items:center;gap:5px;min-width:0;font-size:var(--pl-font-sm);font-weight:600;color:var(--dsw-alias-label-primary)}
.pl-session-td-model{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
.pl-session-agent{display:flex;align-items:center;gap:5px;min-width:0;margin-top:2px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-session-agent .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}
.pl-session-agent .slug{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}
/* B3 会话改名输入框：左对齐、透明底、仅 hover/focus 显边框、与只读态同高同字号零行高跳变 */
.pl-session-name,.pl-session-name-input{display:block;width:100%;min-width:140px;height:24px;line-height:22px;padding:0 6px;margin:0;box-sizing:border-box;border:1px solid transparent;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);font-weight:500;text-align:left;outline:none}
.pl-session-name{cursor:text;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-session-name-input:hover{border-color:var(--dsw-alias-border-l2)}
.pl-session-name-input:focus{border-color:var(--dsw-alias-brand-primary);background:transparent}
/* B2 管理会话弹框：4 列 grid（下拉菜单由 SessionModelPicker 自动翻转方向，不再留底部空白） */
.pl-session-modal-body{min-height:260px}
.pl-session-modal-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}
.pl-session-modal-head,.pl-session-modal-row{display:grid;grid-template-columns:minmax(140px,1.1fr) minmax(150px,1.2fr) minmax(180px,1.4fr) auto;column-gap:10px;align-items:center;padding:8px 10px}
.pl-session-modal-head{font-size:var(--pl-font-micro);font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2) var(--pl-radius-2) 0 0}
.pl-session-modal-row{border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-session-modal-actions{display:flex;align-items:center;gap:8px;justify-content:flex-end;white-space:nowrap}
.pl-session-model-picker{position:relative;min-width:0}
.pl-session-model-wrap{position:relative;display:flex;align-items:center}
.pl-session-model-input{height:28px;padding-right:24px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-session-model-input.invalid{border-color:var(--dsw-alias-state-error-primary)}
.pl-session-model-clear{position:absolute;right:5px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-sm);line-height:1;padding:2px 4px}
/* v0.4 M9：Skill 配置弹框搜索——命中片段高亮（主题色底），无结果空态由列表自身渲染。
   v0.4.4 返工：删除残留的 .pl-skill-search{margin-bottom:10px}——它把搜索框往下顶 10px 叠进按钮行（真机缺陷）。 */
.pl-fk-hl{background:color-mix(in srgb,var(--pl-scope-own) 30%,transparent);color:var(--dsw-alias-label-primary);border-radius:3px;padding:0 2px;font-weight:700}
`;

// src/client/styles/tasks.css
var tasks_default = '/* Tasks view: toolbar (status multi-select with quick filters and per-status focus), inbox, table/subrows, narrow cards, agent tree rail, detail drawer & workspace files */\n.pl-task-layout{display:flex;gap:var(--pl-space-4);align-items:stretch;min-height:0} .pl-task-main{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0;overflow:auto}\n.pl-task-main .pl-tv{display:flex;flex-direction:column;flex:1;min-height:0} .pl-task-main .pl-tv > *{flex:0 0 auto}\n.pl-task-toolbar{position:sticky;top:0;z-index:7;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:8px;padding:4px 0 8px;background:var(--dsw-alias-bg-base)}\n.pl-task-search{flex:1 1 auto;min-width:0;width:100%} .pl-task-searchrow{display:flex;margin-bottom:8px}\n.pl-status-all{font-weight:650}\n/* 状态多选：按钮 + 锚定在按钮下方的勾选面板（真实内容，无遮罩）。 */\n.pl-status-filter{position:relative;display:inline-flex;flex:none}\n.pl-status-btn .pl-ws-chev-ico{margin-left:2px}\n.pl-status-pop{position:absolute;left:0;top:calc(100% + 6px);z-index:36;display:flex;flex-direction:column;gap:2px;min-width:148px;padding:var(--pl-space-2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);box-shadow:var(--pl-shadow-2)}\n.pl-status-opt{display:flex;align-items:center;gap:8px;padding:4px 6px;border-radius:var(--pl-radius-1);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);cursor:pointer;white-space:nowrap}.pl-status-opt:hover,.pl-tree-dd-opt:hover{background:var(--dsw-alias-bg-layer-2)}\n.pl-status-opt input{flex:none;margin:0;accent-color:var(--dsw-alias-brand-primary)}.pl-status-opt:has(input:disabled):not(.pl-status-row),.pl-status-check:has(input:disabled){cursor:not-allowed;color:var(--dsw-alias-label-secondary)}.pl-status-opt .txt,.pl-skill-addfile .pl-input{flex:1 1 auto} .pl-status-sep{height:1px;margin:2px 0 4px;background:var(--dsw-alias-border-l1)}\n.pl-status-opt.pl-status-row{padding:0;gap:0;cursor:default}.pl-status-opt.pl-status-row:hover{background:transparent}\n.pl-status-check{display:flex;align-items:center;gap:8px;flex:1 1 auto;min-width:0;padding:4px 6px;border-radius:var(--pl-radius-1);cursor:pointer}.pl-status-check:hover{background:var(--dsw-alias-bg-layer-2)}\n.pl-status-focus{flex:none;display:inline-grid;place-items:center;width:20px;height:20px;margin-right:2px;padding:0;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}\n.pl-status-focus:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}.pl-status-focus.on{color:var(--dsw-alias-brand-primary)}\n.pl-inbox,.pl-task-group{margin-bottom:10px;max-width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}\n.pl-inbox-head,.pl-tree-col-head{display:flex;align-items:center;gap:var(--pl-space-2);padding:7px var(--pl-space-3);font-size:var(--pl-font-sm)} .pl-inbox-head{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:650}\n.pl-inbox-badge,.pl-tab-badge{display:inline-grid;place-items:center;flex:none;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}\n.pl-inbox-badge{min-width:18px;height:18px;padding:0 5px;border-radius:9px} .pl-tab-badge{min-width:16px;height:16px;margin-left:6px;padding:0 4px;border-radius:8px}\n.pl-root.compact .pl-agent-detail .pl-agent-usage-row .u{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word}\n.pl-ttable{width:100%;min-width:0;border-collapse:separate;border-spacing:0;table-layout:fixed}\n.pl-ttable th{height:32px;text-align:left;padding:0 var(--pl-space-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}\n.pl-ttable td{height:44px;padding:0 var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:var(--pl-font-sm)}\n.pl-ttable col.pl-ttc-exp{width:48px} .pl-ttable col.pl-ttc-id{width:47px} .pl-ttable col.pl-ttc-priority{width:46px} .pl-ttable col.pl-ttc-module{width:70px}.pl-ttable col.pl-ttc-stage,.pl-ttable col.pl-ttc-owner,.pl-ttable col.pl-ttc-updated{width:88px} .pl-ttable col.pl-ttc-progress{width:102px} .pl-ttable col.pl-ttc-status{width:100px}\n.pl-ttable th.pl-ttc-id,.pl-ttable td.pl-ttc-id{text-align:right;padding-right:6px} .pl-ttable th.pl-ttc-exp,.pl-ttable td.pl-ttc-exp{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step));padding-right:0}\n.pl-wf td{height:34px;padding-left:5px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:650;font-size:var(--pl-font-md)}.pl-wf:hover td,.pl-group-head:hover,.pl-pipe-col.active .pl-pipe-col-head{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}\n.pl-wf-name{font-size:var(--pl-font-md);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0} .pl-wf .pl-agg,.pl-group-head .pl-agg{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400;flex:none;white-space:nowrap}\n.pl-tt-title,.pl-tc-title{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;background:none;padding:0;font-family:inherit;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}\n.pl-tt-exp{flex:none;width:24px;height:24px;padding:0;display:grid;place-items:center;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;line-height:1;font-size:var(--pl-font-md)}\n.pl-tt-exp:disabled{opacity:.35;cursor:default;background:transparent;color:var(--dsw-alias-label-secondary)} .pl-tt-cur{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis}\n.pl-tt-status{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-tree-row.is-archived{opacity:.62} .pl-ws-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2))}\n/* v0.5 调整 7：分段亮灯进度 + 平铺叠放环节卡片（左栏头像+名字，右栏完整信息）；跑道小人保持现状。 */\n.pl-ttable tr.pl-track-row > td.pl-track-td{height:auto;padding:0;white-space:normal;overflow:visible;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-tc-track{grid-column:1 / -1;grid-row:3;margin:2px -12px -5px;padding:6px 12px 4px;border-top:1px dashed var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}\n.pl-tv.narrow .pl-tc-track{margin:2px -8px -5px;padding:4px 8px 4px}\n.pl-track{width:100%;min-width:0}\n.pl-track-scroll{width:100%;overflow-x:auto;overflow-y:hidden}\n.pl-track-inner{position:relative;width:100%;min-width:0;vertical-align:top;padding:36px 24px 0}\n.pl-tv.narrow .pl-track-inner{padding:36px 12px 0}\n.pl-track-cells{position:relative;width:100%;height:104px}\n.pl-track-cell{position:absolute;top:0;display:flex;align-items:stretch;gap:10px;min-width:var(--pl-track-cell-min);height:100%;padding:9px 11px;border:1px solid var(--pl-track-tone);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);cursor:pointer;opacity:var(--pl-track-dim-opacity);transition:opacity var(--pl-dur-2),border-color var(--pl-dur-2),background var(--pl-dur-2),box-shadow var(--pl-dur-2)}\n.pl-track-cell.tone-success,.pl-track-pcell.tone-success{--pl-track-tone:var(--pl-track-success)}\n.pl-track-cell.tone-current,.pl-track-pcell.tone-current{--pl-track-tone:var(--pl-track-current)}\n.pl-track-cell.tone-warn,.pl-track-pcell.tone-warn{--pl-track-tone:var(--pl-track-warn)}\n.pl-track-cell.tone-danger,.pl-track-pcell.tone-danger{--pl-track-tone:var(--pl-track-danger)}\n.pl-track-cell.tone-off,.pl-track-pcell.tone-off{--pl-track-tone:var(--pl-track-off)}\n.pl-track-cell.tone-skip,.pl-track-pcell.tone-skip{--pl-track-tone:var(--pl-track-skip)}\n.pl-track-cell.tone-success{border-color:var(--pl-track-tone)}\n.pl-track-cell.is-live{opacity:1;border-color:var(--pl-track-tone);background:color-mix(in srgb,var(--pl-track-tone) 8%,var(--dsw-alias-bg-layer-1))}\n.pl-track-cell.tone-skip{border-style:dashed}\n.pl-track-cell:hover,.pl-track-cell:focus-within{opacity:1;border-color:var(--pl-track-tone);background:color-mix(in srgb,var(--pl-track-tone) 10%,var(--dsw-alias-bg-layer-1));box-shadow:var(--pl-shadow-1)}\n.pl-track-cell.tone-skip:hover,.pl-track-cell.tone-skip:focus-within{border-style:dashed}\n.pl-track-left{flex:0 0 64px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;min-width:0;height:100%;padding-right:8px;border-right:1px solid var(--dsw-alias-border-l1)}\n.pl-track-right{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:4px}\n.pl-track-line{display:flex;align-items:center;gap:5px;min-width:0}\n.pl-track-seq{flex:none;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary)}\n.pl-track-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-primary)}\n.pl-track-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--pl-track-tone);box-shadow:0 0 0 2px color-mix(in srgb,var(--pl-track-tone) 20%,transparent)}\n.pl-track-status-txt{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-track-line.meta{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}\n.pl-track-line.meta.role .pl-track-meta-txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n.pl-track-line.meta.time .pl-time{font-size:var(--pl-font-micro);white-space:nowrap}\n.pl-track-person{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;min-width:0;padding:0;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}\n.pl-root .pl-track-person{font-size:var(--pl-font-xs)}\n.pl-track-person.is-human,.pl-track-person.is-empty{cursor:default;color:var(--dsw-alias-label-secondary)}\n.pl-track-person .nm2{width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;text-align:center;font-size:var(--pl-font-xs);line-height:1.25}\nbutton.pl-track-person:hover .nm2{text-decoration:underline;text-underline-offset:2px}\n.pl-track-ava{display:block;flex:none;line-height:0}\n.pl-track-ava.dim{opacity:.45}\n.pl-track-person.is-human svg{display:block;flex:none;color:var(--dsw-alias-label-secondary)}\n/* 调整 8：跑道贴卡片上沿；小人脚踩卡片顶边、身体在上沿之上；花草只长在已过路段，奔跑时脚下扬灰/喷气。 */\n.pl-track-runway{position:absolute;left:0;right:0;top:-4px;height:5px;border-radius:3px;background:var(--pl-runway-bg);box-shadow:inset 0 -1px 0 color-mix(in srgb,var(--dsw-alias-label-secondary) 30%,transparent);z-index:18;pointer-events:none}\n.pl-track-runway::after{content:"";position:absolute;left:4px;right:4px;top:calc(50% - .5px);height:1px;background:repeating-linear-gradient(90deg,var(--pl-runway-dash) 0 5px,transparent 5px 11px)}\n.pl-track-flora{position:absolute;left:0;right:0;top:-4px;height:0;z-index:22;pointer-events:none}\n.pl-flora-item{position:absolute;bottom:0;display:block;line-height:0;transform-origin:bottom center;animation:pl-flora-grow .55s cubic-bezier(.22,1.3,.36,1) both}\n.pl-flora-item svg{display:block;height:100%;width:auto;overflow:visible}\n.pl-flora-item svg path{fill:none;stroke:currentColor;stroke-width:1.2;stroke-linecap:round}\n.pl-flora-item.is-grass{color:var(--pl-flora-grass)}\n.pl-flora-item.is-flower{color:var(--pl-flora-flower)}\n.pl-flora-item.is-flower .pl-flora-petal{fill:currentColor;stroke:none}\n.pl-flora-item.is-flower .pl-flora-center{fill:var(--pl-flora-center);stroke:none}\n@keyframes pl-flora-grow{from{transform:scaleY(.08) scaleX(.7);opacity:.2}to{transform:scaleY(1) scaleX(1);opacity:1}}\n.pl-track-runner{position:absolute;left:0;bottom:100%;width:34px;height:32px;margin-left:-17px;z-index:32;color:var(--dsw-alias-brand-primary);pointer-events:none;will-change:transform;transition:transform .5s cubic-bezier(.34,1.56,.64,1)}\n.pl-track-runner-figure,.pl-track-runner-pose{display:block;width:34px;height:32px}\n.pl-track-runner svg{display:block;overflow:visible}\n.pl-track-runner svg path{fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}\n.pl-track-runner svg .pl-run-head{fill:currentColor;stroke:none}\n.pl-run-torso{transform-box:fill-box;transform-origin:center bottom;transform:rotate(-10deg)}\n.pl-run-arm,.pl-run-leg{transform-box:fill-box}\n.pl-run-arm.back{transform-origin:100% 20%}\n.pl-run-arm.front{transform-origin:0% 15%}\n.pl-run-leg.back{transform-origin:100% 0%}\n.pl-run-leg.front{transform-origin:0% 0%}\n.pl-track-runner-figure.run.move-run{animation:pl-track-bob .48s ease-in-out infinite}\n.pl-track-runner-figure.run.move-run .pl-run-arm.front,.pl-track-runner-figure.run.move-run .pl-run-leg.back{animation:pl-track-swing-a .48s ease-in-out infinite}\n.pl-track-runner-figure.run.move-run .pl-run-arm.back,.pl-track-runner-figure.run.move-run .pl-run-leg.front{animation:pl-track-swing-b .48s ease-in-out infinite}\n.pl-track-runner-figure.run.move-jump .pl-track-runner-pose{animation:pl-track-jump .46s cubic-bezier(.34,1.4,.64,1)}\n.pl-track-runner-figure.run.move-jump .pl-run-arm.front,.pl-track-runner-figure.run.move-jump .pl-run-leg.back{transform:rotate(24deg)}\n.pl-track-runner-figure.run.move-jump .pl-run-arm.back,.pl-track-runner-figure.run.move-jump .pl-run-leg.front{transform:rotate(-24deg)}\n.pl-track-runner-figure.run.move-wipe .pl-run-arm.front{animation:pl-run-wipe .45s ease-in-out infinite alternate}\n.pl-track-runner-figure.run.move-pant .pl-track-runner-pose{animation:pl-run-pant .42s ease-in-out infinite alternate}\n.pl-track-runner-figure.run.move-drink .pl-run-arm.front{animation:pl-run-drink .5s ease-in-out infinite alternate}\n.pl-track-runner-figure.is-halt{animation:none}\n.pl-track-runner-figure.is-halt .pl-run-arm,.pl-track-runner-figure.is-halt .pl-run-leg{animation:none}\n.pl-track-fx{position:absolute;left:0;bottom:0;width:0;height:0;z-index:-1;pointer-events:none}\n.pl-track-fx i{position:absolute;display:block;pointer-events:none;opacity:0}\n.pl-dust{width:5px;height:5px;border-radius:50%;background:var(--pl-runner-dust)}\n.pl-dust.a{left:-4px;bottom:1px;animation:pl-dust-puff .62s ease-out infinite}\n.pl-dust.b{left:-8px;bottom:3px;width:4px;height:4px;animation:pl-dust-puff .72s ease-out .18s infinite}\n.pl-dust.c{left:-11px;bottom:0;width:3px;height:3px;animation:pl-dust-puff .8s ease-out .36s infinite}\n.pl-jet{left:-6px;bottom:4px;width:9px;height:3px;border-radius:3px;background:var(--pl-runner-dust);animation:pl-dust-jet .55s ease-out infinite}\n@keyframes pl-track-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}\n@keyframes pl-track-swing-a{0%,100%{transform:rotate(28deg)}50%{transform:rotate(-28deg)}}\n@keyframes pl-track-swing-b{0%,100%{transform:rotate(-28deg)}50%{transform:rotate(28deg)}}\n@keyframes pl-track-jump{0%{transform:translate(0,0)}40%{transform:translate(5px,-10px)}100%{transform:translate(0,0)}}\n@keyframes pl-run-wipe{from{transform:rotate(0)}to{transform:rotate(-105deg)}}\n@keyframes pl-run-drink{from{transform:rotate(0)}to{transform:rotate(-95deg)}}\n@keyframes pl-run-pant{from{transform:translateY(0) scaleY(.97)}to{transform:translateY(-1px) scaleY(1.03)}}\n@keyframes pl-dust-puff{0%{transform:translate(0,0) scale(.5);opacity:.75}70%{opacity:.35}100%{transform:translate(-14px,-8px) scale(1.5);opacity:0}}\n@keyframes pl-dust-jet{0%{transform:translate(0,0) scaleX(.4);opacity:.7}100%{transform:translate(-16px,-1px) scaleX(1.6);opacity:0}}\n@media (prefers-reduced-motion: reduce){.pl-track-runner-figure,.pl-track-runner-pose,.pl-run-arm,.pl-run-leg,.pl-flora-item,.pl-track-fx i{animation:none!important}.pl-track-fx{display:none}}\n.pl-task-progress-cells{display:flex;align-items:center;gap:2px;width:100%;height:7px}\n.pl-track-pcell{display:block;flex:1 1 0;min-width:3px;height:100%;border-radius:2px;border:1px solid var(--pl-track-tone);background:var(--dsw-alias-bg-layer-1)}\n.pl-track-pcell.lit{background:var(--pl-track-tone);border-color:var(--pl-track-tone);box-shadow:0 0 4px color-mix(in srgb,var(--pl-track-tone) 55%,transparent)}\n.pl-track-pcell.tone-skip{border-style:dashed;border-color:var(--pl-track-skip);background:var(--dsw-alias-bg-layer-1)}\n.pl-track-pcell.is-dim{opacity:var(--pl-track-dim-opacity)}\n.pl-colpop{position:absolute;top:calc(100% + 6px);z-index:36;width:252px;max-height:min(420px,60vh);overflow:auto;padding:var(--pl-space-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:2px}\n.pl-colpop-head{display:flex;align-items:center;gap:6px;padding:2px 4px 6px;margin-bottom:4px;border-bottom:1px dashed var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-colpop-row{display:flex;align-items:center;gap:8px;padding:3px 4px;border-radius:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}\n.pl-colpop-row.over{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)} .pl-colpop-row.dragging,.pl-ws-colitem.dragging,.pl-a-sep{opacity:.5}\n.pl-colpop-row input,.pl-ws-colitem input{flex:none;accent-color:var(--dsw-alias-brand-primary)} .pl-colpop-row label,.pl-ws-colitem label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}\n.pl-colpop-row input:disabled + label,.pl-ws-colitem input:disabled + label,.pl-taskdirs-row .pl-taskdirs-path.pl-taskdirs-missing{cursor:default;color:var(--dsw-alias-label-secondary)}\n.pl-colpop-grip{flex:none;width:22px;height:22px;display:grid;place-items:center;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);cursor:grab}\n.pl-colpop-err{padding:4px;color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-xs)} .pl-task-progress,.pl-note-item,.pl-wf-inspector .field,.pl-agent-form .field{display:flex;flex-direction:column;gap:3px;min-width:0}\n.pl-task-progress-bar{display:flex;width:100%;height:6px;border-radius:3px;overflow:hidden;background:var(--dsw-alias-border-l1)} .pl-task-progress-bar i{display:block;height:100%;flex:none}\n.pl-task-progress-bar i.done{background:var(--dsw-alias-state-success-primary)} .pl-task-progress-bar i.running,.pl-dp-flow .st.done i,.pl-dp-flow .st.cur i,.pl-dp-flow .ln.done{background:var(--dsw-alias-brand-primary)}\n.pl-task-progress-bar i.blocked{background:var(--dsw-alias-state-warn-primary)} .pl-task-progress-bar i.todo{background:var(--dsw-alias-border-l2)}\n.pl-task-progress-txt{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-group-head{display:flex;align-items:center;gap:7px;width:100%;padding:8px 12px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-md);font-weight:650;text-align:left;cursor:pointer}\n.pl-task-card{display:grid;grid-template-columns:24px minmax(0,1fr) auto minmax(56px,auto);column-gap:6px;row-gap:3px;align-items:center;padding:5px 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}\n.pl-tc-exp{grid-column:1;grid-row:1} .pl-tc-title{grid-column:2;grid-row:1} .pl-tc-top{display:contents} .pl-tc-top>*{grid-column:3;grid-row:1}\n.pl-tc-top .pl-time{grid-column:4;justify-self:end;text-align:right;white-space:nowrap} .pl-tc-meta .sep{opacity:.5;flex:none}\n.pl-tc-meta{grid-column:2 / span 2;grid-row:2;display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;padding-left:2px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-tc-meta .cur{flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n.pl-tc-prog{grid-column:4;grid-row:2;justify-self:end;white-space:nowrap;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-tv.narrow .pl-task-toolbar{flex-wrap:nowrap;gap:5px} .pl-tv.narrow .pl-task-toolbar .pl-button\n.pl-tv.narrow .pl-group-head{padding-left:5px;padding-right:8px}\n.pl-tv.narrow .pl-task-card,.pl-tv.narrow .pl-empty{padding-left:8px;padding-right:8px}\n.pl-newtask-note{padding:10px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}\n.pl-newtask-actions,.pl-dp-bar{display:flex;align-items:center;gap:8px;justify-content:flex-end;margin-top:12px}\n/* v0.4.3：新建任务两步向导（步骤条 + 宽弹窗会话模型表 + 底部留白防下拉裁切） */\n.pl-modal-panel.pl-modal-wide:has(.pl-newtask-wizard){width:min(720px,calc(var(--pl-ov-w,100vw) - 32px));max-height:min(86vh,700px)}\n.pl-wizard-steps{display:flex;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-wizard-step{display:inline-flex;align-items:center;gap:6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-weight:500}\n.pl-wizard-step .num{width:18px;height:18px;border-radius:50%;display:inline-grid;place-items:center;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700;flex:none}\n.pl-wizard-step.active{color:var(--dsw-alias-label-primary);font-weight:650}\n.pl-wizard-step.active .num{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}.pl-wizard-step.done,.pl-tree-dd-btn.on{color:var(--dsw-alias-brand-primary)}\n.pl-wizard-step.done .num{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}\n.pl-wizard-sep{flex:0 0 24px;height:1px;background:var(--dsw-alias-border-l1)}\n.pl-newtask-models-body{min-height:260px}\n.pl-newtask-wf-bar{display:flex;flex-direction:column;gap:3px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2)}\n.pl-newtask-wf-bar .wf{font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-primary)}\n.pl-newtask-wf-bar .hint{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45}\n.pl-newtask-models-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}\n.pl-newtask-models-head,.pl-newtask-models-row{display:grid;grid-template-columns:minmax(110px,1fr) minmax(140px,1.2fr) minmax(180px,1.45fr);column-gap:10px;align-items:center;padding:8px 10px}\n.pl-newtask-models-head{font-size:var(--pl-font-micro);font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2) var(--pl-radius-2) 0 0}.pl-newtask-models-row,.pl-tree-col-head{border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-newtask-models-row:last-child{border-bottom:0}\n.pl-newtask-models-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-sm);font-weight:500;color:var(--dsw-alias-label-primary)}.pl-newtask-models-agent,.pl-newtask-models-picker,.pl-pipe-owner .pl-flex{min-width:0}\n.pl-newtask-models-agent .pl-session-agent{margin-top:0}\n.pl-tree{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);padding:10px var(--pl-space-3);margin-bottom:14px;font-size:var(--pl-font-sm)}\n.pl-tree h4{margin:0 0 var(--pl-space-2);font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);font-weight:600;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4}\n.pl-tree-col{width:320px;flex:none;min-height:0;display:flex;position:relative} .pl-tree-col .pl-tree{flex:1;min-height:0;overflow:auto;margin:0;padding-bottom:var(--pl-space-5)}\n.pl-tree-col .pl-tree h4{padding-right:72px}\n.pl-tree-collapse{width:24px;min-width:24px;height:22px;padding:0;justify-content:center;font-size:var(--pl-font-md);line-height:1}\n.pl-tree-grip{position:absolute;top:0;bottom:0;left:-9px;width:5px;z-index:3;cursor:col-resize;touch-action:none;background:transparent}\n.pl-tree-grip::after{content:"";position:absolute;left:2px;top:0;bottom:0;width:1px;background:var(--dsw-alias-border-l1);transition:background var(--pl-dur-1)}\n.pl-tree-grip:hover::after,.pl-tree-grip.on::after{left:1px;width:3px;border-radius:2px;background:var(--dsw-alias-brand-primary)}\n.pl-tree-rail{width:32px;flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;cursor:pointer}\n.pl-tree-rail:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}\n.pl-tree-rail .ic{font-size:var(--pl-font-md);line-height:1} .pl-tree-rail .lbl{writing-mode:vertical-rl;text-orientation:mixed;letter-spacing:.16em;font-size:var(--pl-font-xs)}\n.pl-tree-tabs{display:flex;align-items:stretch;gap:2px;margin-bottom:var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-tree-tab{flex:1 1 0;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:5px 6px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);font-weight:600;cursor:pointer;white-space:nowrap}\n.pl-tree-tab:hover{color:var(--dsw-alias-label-primary)} .pl-tree-tab.on{color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary)}\n.pl-tree-tab-count{flex:none;display:inline-grid;place-items:center;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:650;line-height:1}\n.pl-tree-tab.on .pl-tree-tab-count{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-tree-wf-group{margin-top:var(--pl-space-3)} .pl-tree-wf-group:first-child{margin-top:var(--pl-space-2)}\n.pl-tree-wf-head{display:flex;align-items:center;gap:6px;min-width:0;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-xs);font-weight:650;line-height:var(--pl-line-height)}\n.pl-tree-wf-head strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}\n.pl-tree-wf-count{flex:none;color:var(--dsw-alias-label-secondary);font-weight:400}\n.pl-tree-wf-sep{height:1px;margin:3px 0;background:var(--dsw-alias-border-l1)}\n.pl-tree-filters{display:flex;align-items:center;gap:6px;margin-bottom:var(--pl-space-2);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);flex-wrap:nowrap;min-width:0}\n.pl-tree-dd{position:relative;display:inline-flex;flex:none;min-width:0}\n.pl-tree-dd .pl-button.pl-tree-dd-btn{width:22px;height:22px;min-width:22px;padding:0}\n.pl-tree-dd-pop{position:absolute;left:0;top:calc(100% + 4px);z-index:36;display:flex;flex-direction:column;gap:1px;min-width:112px;max-width:200px;padding:3px;border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);box-shadow:var(--pl-shadow-2)}\n.pl-tree-dd-opt{display:flex;align-items:center;gap:8px;width:100%;min-width:0;padding:3px 6px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-xs);text-align:left;cursor:pointer}.pl-tree-dd-opt.on,.pl-ws-head button.on,.pl-dp-flow .st.cur{color:var(--dsw-alias-brand-primary);font-weight:650}.pl-tree-dd-opt .txt,.pl-pipe-col-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pl-tree-dd-opt .chk{flex:none;width:10px;font-weight:700} .pl-tree-dd-opt.on .chk::after{content:"✓"}\n/* 勾选项与三个单选项之间隔一条线；勾后打 ✓。 */\n.pl-tree-dd-check{margin-top:2px;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0;padding-top:5px;color:var(--dsw-alias-label-secondary)} .pl-tree-dd-check.on{color:var(--dsw-alias-brand-primary);font-weight:400}\n.pl-tree-group{margin-top:var(--pl-space-2)}\n.pl-tree-group > button{max-width:100%;min-width:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;padding:2px 0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}\n.pl-tree-item{position:relative;min-width:0;display:block}\n.pl-tree-row{position:relative;display:flex;align-items:center;gap:8px;height:48px;line-height:1.25;padding:0;min-width:0;box-sizing:border-box;white-space:nowrap;overflow:visible} .pl-tree-row[role=button]{cursor:pointer;border-radius:7px;padding:0 6px}\n.pl-tree-avatar-btn{position:relative;flex:none;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:transparent;display:grid;place-items:center;cursor:pointer;line-height:0}\n.pl-tree-avatar-btn .pl-avatar{box-shadow:0 0 0 1px var(--dsw-alias-border-l1)}\n.pl-tree-badge{position:absolute;right:-4px;bottom:-4px;min-width:15px;height:15px;padding:0 3px;box-sizing:border-box;border:1px solid var(--dsw-alias-bg-layer-1);border-radius:8px;display:inline-grid;place-items:center;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:var(--pl-font-micro);font-weight:700;line-height:1}\n.pl-tree-badge svg{display:block;width:9px;height:9px}\n.pl-tree-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:1px}\n.pl-tree-line1{display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden}\n.pl-tree-row .n{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-sec);font-weight:600;color:var(--dsw-alias-label-primary)}\n.pl-tree-row.is-agent-group .n{font-weight:650}\n.pl-tree-row .pl-tree-sessn{flex:0 1 auto;min-width:0;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-tree-line2{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.35}\n.pl-tree-right{flex:none;display:flex;align-items:center;gap:4px;margin-left:auto}\n.pl-tree-state{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:36px;line-height:1}\n.pl-tree-state .pl-st{display:inline-flex}\n.pl-tree-state-txt{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.15;text-align:center;white-space:nowrap}\n/* v30 会话归档：按钮在状态区左侧、仅悬停/键盘焦点时显示，不遮挡状态图标。 */\n.pl-tree-row .pl-tree-arch{flex:none;width:22px;height:22px;display:grid;place-items:center;padding:0;border:0;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:0;visibility:hidden;pointer-events:none}\n.pl-tree-row:hover .pl-tree-arch,.pl-tree-row:focus-within .pl-tree-arch,.pl-tree-row .pl-tree-arch:focus-visible{opacity:1;visibility:visible;pointer-events:auto}\n.pl-tree-row .pl-tree-arch:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}\n.pl-tree-row .pl-tree-arch:disabled{opacity:.5;cursor:default}\n.pl-tree-row.is-archived:hover,.pl-tree-row.is-archived:focus-within{opacity:.9}\n.pl-tree-kids{margin-left:10px;padding-left:10px;border-left:1px solid var(--dsw-alias-border-l2)}\n.pl-tree-solo-group{margin-top:var(--pl-space-2)} .pl-tree-solo-group:first-child{margin-top:0}\n.pl-tree-error{margin:-2px 0 var(--pl-space-2);font-size:var(--pl-font-xs)}\n.pl-tree-pop{position:absolute;left:20px;top:calc(100% + 2px);z-index:6;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-2);font-size:var(--pl-font-xs);line-height:var(--pl-line-height);pointer-events:none;max-width:calc(100% - 24px);white-space:normal}\n.pl-tree-pop .pl-tree-pop-archived{grid-column:1 / -1;font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-tree-empty{padding:var(--pl-space-4) var(--pl-space-2);text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)} .pl-tree-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-md);margin-bottom:var(--pl-space-1)}\n.pl-drawer{position:fixed;inset:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:flex;justify-content:flex-end;z-index:60}\n.pl-drawer-panel{height:100%;flex:none;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);box-shadow:-12px 0 40px rgba(0,0,0,.12);position:relative;pointer-events:auto;animation:plslide var(--pl-dur-2) ease-out}\n.pl-drawer-close{position:absolute;top:10px;right:12px;width:28px;height:28px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:var(--pl-font-lg)}\n.pl-drawer-fresh{padding:6px var(--pl-space-4);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));font-size:var(--pl-font-xs)}\n.pl-drawer-grip{position:absolute;left:0;top:0;bottom:0;width:7px;cursor:col-resize;z-index:8} .pl-drawer-grip:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}\n.pl-drawer-a{position:sticky;top:0;z-index:7;flex:none;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-l1);padding:12px 18px 10px}\n.pl-a-kicker{display:flex;align-items:center;gap:6px;flex-wrap:wrap;align-content:flex-start;padding-right:30px;margin-bottom:8px;min-height:62px}\n.pl-a-kicker .gk{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-a-kicker .pl-button{padding:4px 9px}\n.pl-a-title{margin:0 0 6px;font-size:var(--pl-font-lg);font-weight:700;line-height:1.32;min-height:calc(2.64em);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n.pl-a-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}\n.pl-a-owner{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)} .pl-a-node{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px}\n.pl-a-link{cursor:pointer;display:inline-flex;align-items:center;min-width:0} .pl-a-link:hover{filter:brightness(.97)} .pl-drawer-more{position:relative;margin-left:2px;display:inline-flex} .pl-drawer-menu{position:absolute;right:0;top:30px;z-index:30;min-width:150px}\n.pl-drawer-tabs{position:sticky;top:0;z-index:6;flex:none;display:flex;gap:4px;padding:6px 14px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);font-weight:600;padding:6px 12px;border-radius:7px;cursor:pointer}\n.pl-tab:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)} .pl-tab.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.08)}\n.pl-drawer-panes{flex:1 1 auto;min-height:0;position:relative} .pl-pane{position:absolute;inset:0;overflow:auto;padding:14px 18px 18px}\n.pl-pane-fill{padding:10px 14px 12px;display:flex;flex-direction:column;overflow:hidden}.pl-pane[hidden],.pl-inbox-cards[hidden],.pl-pipe-col.folded .pl-pipe-body{display:none}\n.pl-drawer-flow{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;margin:0;padding:10px 12px 8px}\n.pl-drawer-flow .pl-canvas-wrap{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;align-items:flex-start;justify-content:center}\n.pl-fit{flex:1 1 auto;min-height:0;width:100%;overflow:hidden;position:relative} .pl-fit-inner{position:absolute;left:50%;top:50%;transform-origin:center center}\n.pl-fit.pl-fit-scroll{overflow-y:auto;overflow-x:hidden} .pl-fit-natural{position:static;width:max-content;margin:0 auto;transform-origin:top center}\n.pl-desc{white-space:pre-wrap;word-break:break-word;margin:0 0 12px;font-size:var(--pl-font-sm);line-height:1.65;color:var(--dsw-alias-label-primary)}\n.pl-desc.clamp{display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden} .pl-desc-toggle{margin:-6px 0 10px;background:none;border:0;padding:0;color:var(--dsw-alias-brand-primary);cursor:pointer;font-size:var(--pl-font-xs)}\n.pl-attrs{display:flex;flex-wrap:wrap;gap:14px 18px;margin:0 0 4px} .pl-attr{display:flex;flex-direction:column;gap:3px;flex:1 1 80px;min-width:80px;max-width:100%}\n.pl-attr .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);letter-spacing:.02em} .pl-attr .v{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:5px;min-width:0}\n.pl-note,.pl-dp-body{display:flex;flex-direction:column;gap:10px;min-width:0} .pl-note-head,.pl-wf-card .row,.pl-skill-addfile{display:flex;align-items:center;gap:6px;min-width:0}\n.pl-note-key{flex:1 1 auto;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;min-width:0;overflow:hidden;text-overflow:ellipsis}\n.pl-note-acts{display:inline-flex;gap:4px;margin-left:auto;flex:none;opacity:0;pointer-events:none;transition:opacity .12s} .pl-note-item:hover .pl-note-acts,.pl-note-item:focus-within .pl-note-acts{opacity:1;pointer-events:auto}\n.pl-note-val{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word;line-height:1.5}\n.pl-note-act{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:2px 6px;border-radius:6px;flex:none}\n.pl-note-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}\n.pl-note-edit{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2)}\n.pl-note-edit input,.pl-note-edit textarea{width:100%;font-family:inherit;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:6px 9px;resize:vertical}\n.pl-gsec{font-size:var(--pl-font-sec);font-weight:700;color:var(--dsw-alias-label-primary);margin:16px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--dsw-alias-border-l1);letter-spacing:.02em}\n.pl-gsec.dyn{margin-top:28px} .pl-dyn{display:flex;flex-direction:column;gap:2px}\n.pl-dyn-row{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)} .pl-dyn-row .pl-time{flex:0 0 auto;min-width:56px;text-align:right;white-space:nowrap}\n.pl-ws,.pl-skill-editor,.pl-agent-section{display:flex;flex-direction:column;gap:8px;min-height:0} .pl-ws{height:100%;min-height:0} .pl-ws-pathrow,.pl-wf-preview-head,.pl-wf-actions{display:flex;align-items:center;gap:8px;min-width:0}\n.pl-ws-path{flex:1 1 auto;min-width:0;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);white-space:normal;word-break:break-all;line-height:1.45;max-height:2.9em;overflow:hidden;margin:0}\n.pl-ws-tree{flex:1 1 auto;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow:auto;font-size:var(--pl-font-sm)}\n.pl-ws-head{display:flex;align-items:center;gap:6px;height:24px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}\n.pl-ws-head button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;text-align:left}\n.pl-ws-head > button:first-child{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left}\n.pl-ws-head .pl-ws-hsize,.pl-ws-head .pl-ws-htime,.pl-ws-size,.pl-ws-time{flex:none;text-align:right;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-left:10px}\n.pl-ws-hsize,.pl-ws-size{width:58px} .pl-ws-htime,.pl-ws-time{width:66px} .pl-ws-row.dir{cursor:pointer}\n.pl-ws-row{display:flex;align-items:center;gap:6px;height:26px;padding-right:10px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-ws-row.sel{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))} .pl-ws-ico{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;line-height:0}\n.pl-ws-ico svg{width:16px;height:16px;display:block} .pl-ws-ico.folder{color:var(--dsw-alias-label-secondary);opacity:.85}\n.pl-ws-chev{flex:none;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}\n.pl-ws-chev svg,.pl-ws-chev-ico{width:14px;height:14px;display:block;transition:transform var(--pl-dur-1) ease} .pl-ws-chev-ico.open{transform:rotate(90deg)}\n.pl-ws-state{padding:10px 12px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)} .pl-ws-banner{margin:6px 8px;padding:5px 8px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n/* v0.4.0 待决策篮子：可折叠；卡片小固定宽度横向流式排列（float 效果），轻询问品牌色、重决策警示色发光边缘 */\n.pl-inbox-head{width:100%;border:0;border-radius:0;padding:6px var(--pl-space-3);cursor:pointer;font:inherit;text-align:left}\n.pl-inbox-sum{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-weight:400;font-size:var(--pl-font-xs)}\n.pl-inbox-hint{flex:none;color:var(--dsw-alias-label-secondary);font-weight:400;font-size:var(--pl-font-micro)}\n.pl-inbox-cards{display:flex;flex-wrap:wrap;gap:8px;padding:8px var(--pl-space-3)}\n/* ── 待决策卡（轻询问 / 重决策 / 受阻）────────────────────────────────────────\n   三类卡片共用同一套结构与样式，只有强调色与文案不同：每张卡按 kind 设一个 --pl-inbox-accent，\n   下面每条规则都读它。改观感只改这里，不用再逐类加规则。 */\n.pl-inbox-card{--pl-inbox-accent:var(--dsw-alias-brand-primary);--pl-inbox-accent-soft:color-mix(in srgb,var(--pl-inbox-accent) 16%,transparent);display:flex;flex-direction:column;gap:4px;flex:0 1 auto;width:auto;min-width:196px;max-width:264px;min-height:0;padding:9px 11px 8px;border:1px solid color-mix(in srgb,var(--pl-inbox-accent) 34%,transparent);border-left:3px solid var(--pl-inbox-accent);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;box-shadow:var(--pl-shadow-1)}\n.pl-inbox-card:hover{background:color-mix(in srgb,var(--pl-inbox-accent) 5%,var(--dsw-alias-bg-layer-1))}\n.pl-inbox-card.kind-heavy{--pl-inbox-accent:var(--dsw-alias-state-warn-primary);box-shadow:0 0 0 1px color-mix(in srgb,var(--pl-inbox-accent) 22%,transparent),var(--pl-shadow-1)}\n.pl-inbox-card.kind-blocked{--pl-inbox-accent:var(--dsw-alias-state-error-primary);box-shadow:0 0 0 1px color-mix(in srgb,var(--pl-inbox-accent) 22%,transparent),var(--pl-shadow-1)}\n/* 四行统一用 .pl-inbox-row：都不换行、都可收缩，任何一行都不许把别的行挤掉。 */\n.pl-inbox-row{display:flex;align-items:center;gap:6px;flex:0 0 auto;flex-wrap:nowrap;min-width:0;max-width:100%;white-space:nowrap}\n.pl-inbox-card-task{flex:1 1 auto;min-width:0;font-weight:600;font-size:var(--pl-font-sm);overflow:hidden;text-overflow:ellipsis}\n.pl-inbox-card-kind{display:inline-flex;align-items:center;flex:0 0 auto;height:16px;padding:0 5px;border-radius:4px;background:var(--pl-inbox-accent-soft);color:var(--pl-inbox-accent);font-size:var(--pl-font-micro);font-weight:700;line-height:1;white-space:nowrap}\n.pl-inbox-card-kind.sub{background:transparent;border:1px solid color-mix(in srgb,var(--pl-inbox-accent) 42%,transparent)}\n.pl-inbox-card-at{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}\n.pl-inbox-row.src{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden;text-overflow:ellipsis}\n.pl-inbox-node{color:var(--pl-inbox-accent);font-weight:600}\n.pl-inbox-row.reason{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-xs);line-height:1.35;overflow:hidden;text-overflow:ellipsis}\n.pl-inbox-expired{display:inline-flex;align-items:center;flex:0 0 auto;height:16px;padding:0 5px;border-radius:4px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro);font-weight:650}\n.pl-inbox-card .go{flex:0 0 auto;margin-left:auto;color:var(--pl-inbox-accent);font-size:var(--pl-font-xs);font-weight:650;white-space:nowrap}\n/* 「忽略」：比「去回答」轻一档的次要动作，只在 hover/聚焦时显出来，避免和主操作抢注意力。 */\n/* 常显（曾做成 hover 才显，结果 Geeson 找不到）。做成「次要但可见」：颜色比主操作淡，不抢「去回答」。 */\n/* 询问弹框的「忽略」确认：正文保留换行（文案里有分段），说明行不是可点选项。 */\n.pl-dp-qdetail.pre{white-space:pre-line}\n.pl-dp-opt.static{cursor:default}\n.pl-button.ghost.danger{color:var(--dsw-alias-state-error-primary)}\n.pl-button.ghost.danger:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}\n\n/* v0.4.0 M3：任务页关注标记筛选组（可多选叠加）。 */\n\n/* 任务页看板视图（代码内沿用 pipeline 命名）：一个工作流一张图，环节按先后从左到右成列，任务按当前环节落列。整行横向滚动，列内纵向滚动，看板高度贴到底。 */\n.pl-pipe{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;max-width:100%}\n.pl-pipe-bar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-pipe-bar .pl-pipe-hint{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-pipe-board{display:flex;align-items:stretch;flex:1 1 auto;gap:var(--pl-space-2);min-width:0;min-height:0;max-width:100%;overflow-x:auto;padding-bottom:var(--pl-space-1)}\n/* 看板贴底：只在看板模式给 .pl-tv 加 pl-tv-pipe，.pl-pipe 吃掉工具栏 / 搜索行以下的全部剩余高度；外层 .pl-task-main 不再出滚动条，横向滚动在 board、纵向滚动在各列 .pl-pipe-body。 */\n.pl-task-main .pl-tv-pipe{overflow:hidden} .pl-task-main .pl-tv-pipe > .pl-pipe{flex:1 1 auto;min-height:0}\n.pl-pipe-col{flex:1 0 160px;min-width:160px;max-width:288px;max-height:100%;display:flex;flex-direction:column;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}\n/* 空环节列的窄槽：只放竖排环节名与数量，高度与其它列齐平；列头是展开 / 折叠开关。环节名过长截断（title 给全名），数量固定贴槽底，不随字数浮动 */\n.pl-pipe-col.folded{flex:0 0 38px;min-width:38px;max-width:38px}\nbutton.pl-pipe-col-head{appearance:none;font-family:inherit;text-align:left;cursor:pointer;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);width:100%}\nbutton.pl-pipe-col-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-2))}\n.pl-pipe-col.folded .pl-pipe-col-head{position:relative;flex:1 1 auto;min-height:0;flex-direction:column;justify-content:flex-start;gap:var(--pl-space-1);border-bottom:0;padding:var(--pl-space-2) 0;cursor:pointer}\n.pl-pipe-col.folded .pl-pipe-col-name{flex:1 1 auto;min-height:0;writing-mode:vertical-rl;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-pipe-col.folded .pl-pipe-count{position:absolute;left:50%;bottom:var(--pl-space-2);transform:translateX(-50%);flex:none;writing-mode:vertical-rl;overflow:visible}\n.pl-pipe-col.folded .pl-pipe-opt{writing-mode:vertical-rl}\n.pl-pipe-col.optional{border-style:dashed}.pl-pipe-col.active,.pl-pipe-card:hover,.pl-pipe-card:focus-visible{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}\n.pl-pipe-col-head{display:flex;align-items:center;gap:6px;flex:none;padding:7px var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:650;min-width:0}\n.pl-pipe-opt{flex:none;padding:0 5px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:600;line-height:16px}\n.pl-pipe-count{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400;font-variant-numeric:tabular-nums}\n.pl-pipe-body{display:flex;flex-direction:column;gap:6px;flex:1 1 auto;min-height:0;overflow-y:auto;padding:var(--pl-space-2)}\n.pl-pipe-card{display:flex;flex-direction:column;gap:2px;min-width:0;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);cursor:pointer}\n.pl-pipe-card.att{border-left-color:var(--dsw-alias-state-warn-primary)}\n.pl-pipe-card.st-running,.pl-pipe-card.st-paused{border-left-color:var(--dsw-alias-brand-primary)}\n.pl-pipe-card.st-done{border-left-color:var(--dsw-alias-state-success-primary)}\n.pl-pipe-card.st-terminated{opacity:.7}\n.pl-pipe-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-xs);font-weight:650;line-height:16px}\n.pl-pipe-row{display:flex;align-items:center;gap:4px;min-width:0;flex-wrap:nowrap;overflow:hidden}.pl-pipe-row .pl-tt-status,.pl-pipe-foot .pl-tt-status{flex:0 1 auto;min-width:0;overflow:hidden}.pl-pipe-row .pl-tt-status .txt,.pl-pipe-foot .pl-tt-status .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n/* 第二行（版本 / 优先级 / 模块）：整行单行，放不下时整体省略。 */\n.pl-pipe-row.meta{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-pipe-row.meta > * + *{margin-left:4px}\n.pl-pipe-chip{display:inline-block;vertical-align:middle;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 5px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:600;line-height:14px}\n.pl-pipe-att{display:inline-grid;place-items:center;flex:none;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-size:var(--pl-font-micro);font-weight:700;line-height:1}\n.pl-pipe-id{flex:none;height:16px;padding:0 4px;border:0;cursor:pointer}\n/* 第三行：状态 + 关注标记数，更新时间靠右。 */\n.pl-pipe-foot{display:flex;align-items:center;gap:4px;min-width:0}\n.pl-pipe-time{flex:none;margin-left:auto;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}\n/* 列头负责人：一个 → 头像 + 名字（列窄时名字截断，title 给全名由 owner() 的 agent 名保证）；多个 → 头像堆叠（最多 3 个，title 列全部）。折叠窄槽不渲染。 */\n.pl-pipe-owner{flex:0 1 auto;max-width:45%;min-width:0;display:inline-flex;overflow:hidden}\n.pl-pipe-owners{flex:none;display:inline-flex;align-items:center}\n.pl-pipe-owners > * + *{margin-left:-4px}\n';

// src/client/styles/workflow.css
var workflow_default = "/* Workflows: task instance canvas, workflow gallery/preview, interactive DAG editor & agent selector */\n.pl-canvas-wrap{flex:1;min-width:0;overflow:auto;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 85%,transparent) 1px,transparent 0) 0 0/22px 22px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);position:relative}\n.pl-canvas,.pl-wfc,.pl-wfc-inner,.pl-ws-colwrap{position:relative} .pl-canvas,.pl-wfc-inner{margin:0 auto} .pl-edges,.pl-wfc-frame > svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}\n.pl-gedge{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.2;opacity:.55} .pl-gedge.loop{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:5 4;opacity:.95;stroke-width:1.3} .pl-glabel{fill:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro)}\n.pl-gnode{position:absolute;width:120px;min-height:68px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);padding:var(--pl-space-2) 9px;box-shadow:0 1px 2px rgba(16,24,40,.05);cursor:pointer;text-align:left;overflow:hidden}\n.pl-gnode.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}\n.pl-gnode .gname{font-weight:650;font-size:var(--pl-font-sm);display:flex;align-items:center;gap:5px;flex-wrap:wrap;white-space:normal;padding-right:20px;color:var(--dsw-alias-label-primary)}\n.pl-gnode .kind{font-size:var(--pl-font-micro);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);border-radius:4px;padding:0 var(--pl-space-1)}\n.pl-gnode .gagent{display:flex;align-items:center;gap:5px;flex-wrap:wrap;row-gap:2px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden}\n.pl-gnode .gprompt,.pl-wf-foot-hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pl-gnode .gprompt{margin-top:5px} .pl-gnode .gstatus{position:absolute;right:6px;top:6px}\n.pl-gnode.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}\n.pl-gnode.is-run{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}\n.pl-gnode.is-block{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}\n.pl-gnode.marker{width:44px;min-height:44px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:22px}\n.pl-gnode.marker .marker-icon{font-size:var(--pl-font-xs);line-height:1;color:var(--dsw-alias-brand-primary)} .pl-gnode.marker .marker-label{font-size:var(--pl-font-micro);line-height:1;color:var(--dsw-alias-label-secondary)}\n.pl-gnode.marker.start{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))} .pl-gnode.marker.end{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}\n.pl-gnode.marker.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}\n.pl-gnode .gxy{margin-top:var(--pl-space-1);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro)}\n.pl-canvas-foot{display:flex;align-items:center;gap:var(--pl-space-2);padding:9px var(--pl-space-3);border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap} .pl-canvas-foot > span{white-space:normal;overflow-wrap:anywhere;min-width:0}\n.pl-instance-band{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap;font-size:var(--pl-font-sm)}\n.pl-wf-search{height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:140px;flex:0 1 220px;outline:none}\n.pl-wfws{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;flex:1;min-height:0} .pl-wfws-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;align-items:stretch;min-width:0;flex:1;min-height:0;overflow:hidden}\n.pl-wf-libcol,.pl-page-settings{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;min-height:0;overflow:auto} .pl-wf-maincol{display:flex;flex-direction:column;gap:var(--pl-space-3);width:320px;min-width:320px;min-height:0}\n.pl-wf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));justify-content:start;gap:10px;min-width:0} .pl-root.narrow .pl-wfws-body{grid-template-columns:1fr;flex:none}\n.pl-root.narrow .pl-wf-maincol{width:auto;min-width:0;position:static} .pl-root.narrow .pl-wf-grid,.pl-root.narrow .pl-agent-grid{grid-template-columns:minmax(0,1fr)} .pl-root.narrow .pl-wf-card,.pl-root.narrow .pl-agent-card{max-width:none}\n.pl-wf-card{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:320px;width:100%;padding:12px 12px 11px 13px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--pl-scope-own);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;transition:border-color var(--pl-dur-1),background var(--pl-dur-1)}\n.pl-wf-card:hover{border-top-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-right-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));border-bottom-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}\n.pl-wf-card.on{border-top-color:var(--dsw-alias-brand-primary);border-right-color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}\n.pl-wf-card.shared.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-2))}\n.pl-wf-card .desc{font-size:var(--pl-font-xs);line-height:1.45;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n/* v0.4.3：工作流卡片版本号与变动徽标（不换行、不挤压标题省略号） */\n.pl-wf-card .pl-wf-card-ver,.pl-wf-card .pl-badge{flex:none;white-space:nowrap}\n.pl-wf-card-ver{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);font-weight:600}\n.pl-badge.pl-wf-unpub{color:var(--dsw-alias-label-secondary);border-style:dashed;background:transparent}\n.pl-badge.pl-wf-changed{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 42%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent)}\n.pl-wf-group-empty{padding:2px 1px;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}\n.pl-wf-empty,.pl-agent-empty{padding:46px 18px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);display:flex;flex-direction:column;gap:var(--pl-space-2);align-items:center}\n.pl-wf-empty strong,.pl-agent-empty strong{color:var(--dsw-alias-label-primary)} .pl-wf-empty strong{font-size:var(--pl-font-lg)} .pl-wf-preview-empty{min-height:220px;display:grid;place-content:center;justify-items:center;gap:var(--pl-space-2)}\n.pl-wf-libcol .pl-wf-empty{padding:16px 10px;gap:6px} .pl-wf-libcol .pl-wf-empty strong,.pl-wf-agentsel .empty strong{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary)}\n.pl-wf-preview-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-preview-head,.pl-wf-actions,.pl-sk-subject{flex-wrap:wrap} .pl-wf-meta,.pl-wf-notice{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-wf-meta .pill,.pl-wf-inspector .stat .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-notice{padding:7px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2)}\n.pl-wf-valid,.pl-sk-sec{display:flex;flex-direction:column;gap:4px;min-width:0} .pl-wf-valid{padding:9px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}\n.pl-wf-valid .row{display:flex;align-items:flex-start;gap:6px;line-height:1.45} .pl-wf-nodes{display:flex;flex-direction:column;max-height:min(60vh,560px);overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-node{display:flex;align-items:center;column-gap:8px;min-width:0;padding:6px 10px;border-bottom:1px dashed var(--dsw-alias-border-l1)}\n.pl-wf-node .idx{flex:none;min-width:16px;text-align:right;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}\n.pl-wf-node .n{flex:0 1 auto;min-width:0;font-size:var(--pl-font-sm);font-weight:650;line-height:1.35;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wf-node .st{flex:1 1 auto;min-width:0;text-align:right;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wfc-wrap{position:relative;flex:1;min-height:240px;max-width:100%;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 82%,transparent) 1px,transparent 0);background-size:22px 22px}\n.pl-wfc-wrap.readonly{min-height:260px} .pl-wfc-inner{transform-origin:top center} .pl-wfc path.wire{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.4;opacity:.75}\n.pl-wfc path.wire.rework{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:6 4;opacity:1;stroke-width:1.5} .pl-wfc path.hit{fill:none;stroke:transparent;stroke-width:16;pointer-events:stroke;cursor:pointer}\n.pl-wfc path.wire.sel{stroke:var(--dsw-alias-brand-primary);stroke-width:2.2;opacity:1} .pl-wfc path.wire.rework.sel{stroke:var(--dsw-alias-state-warn-primary);stroke-width:2.4}\n.pl-wfc text.elabel{fill:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);paint-order:stroke;stroke:var(--dsw-alias-bg-layer-1);stroke-width:3px;stroke-linejoin:round} .pl-wfc text.elabel.rework{fill:var(--dsw-alias-state-warn-primary)}\n.pl-wfc-node{position:absolute;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);cursor:grab;overflow:visible;user-select:none;box-shadow:0 1px 2px rgba(16,24,40,.06)}\n.pl-wfc-node:active{cursor:grabbing} .pl-wfc-node.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent)}\n.pl-wfc-card{position:relative;width:240px;height:108px;display:flex;flex-direction:column;gap:4px;padding:9px 11px 10px;overflow:hidden;border-left:3px solid var(--dsw-alias-brand-primary)} .pl-wfc-card.human{border-left-color:var(--dsw-alias-state-warn-primary)}\n.pl-wfc-card .wfc-who{position:absolute;top:8px;right:8px;width:88px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:0} .pl-wfc-card .wfc-who .pl-wfc-ava{display:inline-flex;cursor:pointer;border-radius:9px}\n.pl-wfc-card .n{padding-right:88px;font-size:var(--pl-font-lg);font-weight:650;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.pl-wfc-card .badges{display:flex;align-items:center;gap:5px;min-width:0}\n.pl-wfc-card .badges .l1,.pl-wfc-card .type{font-size:var(--pl-font-micro);padding:0 5px;height:15px;display:inline-flex;align-items:center;border-radius:4px;flex:none}\n.pl-wfc-card .badges .l1{border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);color:var(--dsw-alias-brand-primary)}\n.pl-wfc-card .type{border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)} .pl-wfc-card.human .type{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,transparent)}\n.pl-wfc-card .p{margin-top:auto;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:13px}\n.pl-wfc-marker{width:46px;height:46px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));border:1.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}\n.pl-wfc-marker .ic{font-size:var(--pl-font-sm);line-height:1} .pl-wfc-marker .lb{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1;max-width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.pl-wfc-anchor{position:absolute;left:50%;bottom:-8px;width:15px;height:15px;margin-left:-8px;border-radius:50%;border:2px solid var(--dsw-alias-bg-layer-1);background:var(--dsw-alias-brand-primary);cursor:crosshair;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);z-index:2}\n.pl-wfc-anchor:hover{transform:scale(1.15)} .pl-wf-foot-hint{opacity:.85}\n.pl-wfc-foot{position:sticky;bottom:0;z-index:3;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:4px 8px;background:var(--dsw-alias-bg-layer-1);border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-wf-editor{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}\n.pl-wf-editor.fs{position:fixed;inset:0;z-index:96;border:0;border-radius:0;min-height:0;background:var(--dsw-alias-bg-base)} .pl-wf-editor:not(.fs){min-height:340px} .pl-wf-editor.compact{min-height:0}\n.pl-wf-editor-head,.pl-agent-detail-head{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-editor-title{display:flex;align-items:center;gap:7px;min-width:0;max-width:46vw} .pl-wf-editor-title .t,.pl-agent-identity .who .n{font-weight:700;font-size:var(--pl-font-lg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wf-dirty{font-size:var(--pl-font-xs);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);border-radius:4px;padding:1px 5px}\n.pl-wf-confirm,.pl-agent-leave{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));font-size:var(--pl-font-sm)} .pl-agent-leave{color:var(--dsw-alias-state-warn-primary)}\n.pl-wf-editor-body{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 318px} .pl-wf-canvas-main{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0;padding:10px 12px}\n.pl-wf-canvas-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-wf-check-pill{height:22px;padding:0 8px;border-radius:11px;font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;cursor:pointer;white-space:nowrap}\n.pl-wf-check-pill.ok{color:var(--dsw-alias-state-success-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent)}\n.pl-wf-check-pill.bad{color:var(--dsw-alias-state-error-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)} .pl-wf-inspector{display:flex;flex-direction:column;gap:0;min-width:0;padding:12px;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);overflow:auto} .pl-wf-inspector>h3{margin:0 0 14px}\n.pl-wf-inspector h3{margin:0;font-size:var(--pl-font-lg);font-weight:700;display:flex;align-items:center;gap:6px} .pl-wf-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}\n.pl-wf-inspector .field > label,.pl-agent-form .field > label{font-size:var(--pl-font-xs);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}\n.pl-wf-inspector .field input,.pl-wf-inspector .field select,.pl-wf-inspector .field textarea,.pl-agent-form .field input,.pl-agent-form .field select,.pl-agent-form .field textarea{width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:5px 8px;outline:none}\n.pl-wf-inspector .field textarea,.pl-agent-form .field textarea{min-height:66px;resize:vertical;line-height:1.5} .pl-wf-inspector .field .ro{opacity:.75}\n.pl-dp-sec{font-size:var(--pl-font-xs);font-weight:700;letter-spacing:.05em;color:var(--dsw-alias-label-secondary);margin-top:4px} .pl-wf-inspector .acts,.pl-wf-inspector .stat{display:flex;gap:6px;flex-wrap:wrap}\n.pl-wf-inspector .check,.pl-wf-agentsel .empty{display:flex;flex-direction:column;gap:3px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)}\n.pl-wf-inspector .edge-row{display:flex;align-items:center;gap:6px;width:100%;padding:5px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);text-align:left;cursor:pointer}\n.pl-wf-inspector .edge-row:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}\n.pl-wf-agentctl{display:flex;align-items:center;gap:6px;width:100%;min-height:30px;padding:3px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}\n.pl-wf-agentctl:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1))} .pl-wf-agentctl .n{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-wf-agentctl .d,.pl-wf-agentctl .ph{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}\n.pl-wf-agentctl .pl-avatar-fallback{width:18px;height:18px;min-width:18px;border-radius:5px;font-size:var(--pl-font-micro);display:inline-flex;align-items:center;justify-content:center}\n.pl-wf-agentsel{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;min-height:0;flex:1 1 auto} .pl-wf-agentsel .empty{padding:10px}\n.pl-wf-agentsel-list{display:flex;flex-direction:column;gap:2px;max-height:min(52vh,380px);overflow:auto;padding:4px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}\n.pl-wf-agentsel-row{display:flex;align-items:center;gap:8px;width:100%;padding:5px 7px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}\n.pl-wf-agentsel-row.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary)} .pl-wf-agentsel-row .who{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}\n.pl-wf-agentsel-row .who .r,.pl-dp-opt .d{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}\n.pl-wf-agentsel-row .tag{flex:none;font-size:var(--pl-font-micro);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px;color:var(--dsw-alias-label-secondary);white-space:nowrap}\n.pl-wf-agentsel .pl-avatar-fallback{width:32px;height:32px;min-width:32px;border-radius:9px;font-size:var(--pl-font-sm);display:inline-flex;align-items:center;justify-content:center}\n.pl-wf-editor.compact .pl-wf-canvas-main{order:1;flex:1 1 auto;min-height:max(300px,46vh);padding:8px 10px} .pl-wf-editor.compact .pl-wf-inspector{order:2;width:100%;max-height:42vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}\n/* v0.4 M5：Agent 树行内会话名（次要色，超长省略）。 */\n.pl-tree-sessn{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n";

// src/client/styles/agents-skills.css
var agents_skills_default = '/* Agents & Skills pages, agent editor, model chips, skill config modal & read-only skills stats */\n.pl-agent-page,.pl-agent-body{display:flex;flex-direction:column;gap:12px;flex:1 1 auto;min-height:0;min-width:0} .pl-agent-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:none}\n.pl-agent-search{width:200px;height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm)!important;outline:none}\n.pl-agent-section{margin-top:4px} .pl-agent-section-head{display:flex;align-items:baseline;gap:8px;min-width:0}\n.pl-agent-section-head h3{margin:0;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}\n.pl-agent-section-head .count{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);opacity:.8} .pl-agent-section-head .note{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-weight:400;letter-spacing:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-agent-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,320px));justify-content:start;gap:8px;min-width:0;align-items:stretch}\n.pl-agent-card{position:relative;display:grid;grid-template-columns:40px minmax(0,1fr);align-items:start;gap:8px 10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--pl-scope-own);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0;cursor:pointer;transition:border-color .12s,background .12s}\n.pl-agent-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-left-color:var(--pl-scope-own);background:var(--dsw-alias-bg-layer-2)}\n.pl-wf-card.shared,.pl-agent-card.shared{background:var(--dsw-alias-bg-layer-2);border-left-color:var(--pl-scope-global)} .pl-agent-card.shared:hover{border-left-color:var(--pl-scope-global)}\n.pl-agent-card .av{grid-column:1;grid-row:1;align-self:start;display:flex} .pl-agent-card .idn{grid-column:2;grid-row:1;min-width:0;display:flex;flex-direction:column;gap:2px}\n.pl-agent-card .name{display:flex;align-items:center;gap:6px;font-size:var(--pl-font-lg);font-weight:700;letter-spacing:-.01em;min-width:0} .pl-agent-card .facts{grid-column:1 / -1;grid-row:2;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}\n.pl-agent-card .pill{display:inline-flex;align-items:center;height:18px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:120px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:transparent}\n\n.pl-agent-human-sep{margin:20px 0 14px;border-top:1px dashed var(--dsw-alias-border-l1)} .pl-agent-empty{padding:28px 14px;font-size:var(--pl-font-md)}\n.pl-agent-detail{display:flex;flex-direction:column;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:visible}\n.pl-agent-detail-head .title,.pl-sk-subject{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-lg);font-weight:700} .pl-agent-detail-grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);min-width:0}\n.pl-agent-block,.pl-global-card{padding:14px;min-width:0} .pl-agent-block h4{margin:0 0 10px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-agent-hint{margin:-4px 0 10px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)} .pl-agent-identity{display:flex;align-items:center;gap:12px;margin-bottom:12px}\n.pl-agent-identity .pl-avatar.big{width:52px;height:52px;border-radius:14px} .pl-agent-identity .who{min-width:0;flex:1} .pl-agent-identity .who .s{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);margin-top:1px}\n.pl-agent-form{display:grid;gap:10px} .pl-agent-form .field input:disabled,.pl-agent-form .field select:disabled,.pl-agent-form .field textarea:disabled{opacity:.65;cursor:not-allowed}\n.pl-agent-usage-row{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);min-width:0} .pl-agent-note,.pl-global-note{font-size:var(--pl-font-xs);line-height:1.6;color:var(--dsw-alias-label-secondary)}\n.pl-root.narrow .pl-agent-detail-grid > .pl-agent-block:last-child{border-left:0;border-top:1px solid var(--dsw-alias-border-l1)} .pl-root.compact .pl-agent-detail .pl-agent-block:last-child{padding:12px;word-break:break-word;overflow-wrap:anywhere}\n.pl-root.compact .pl-agent-detail .pl-agent-usage-row{white-space:normal;flex-wrap:wrap}\n.pl-skill-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:0;line-height:1}\n.pl-skill-chip{display:inline-flex;align-items:center;gap:var(--pl-space-1);font-size:var(--pl-font-xs);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);padding:2px 6px;color:var(--dsw-alias-label-secondary)}\n/* v0.4.4.2 配置 Skill 弹框（双栏）：左栏「可选 Skill（项目+系统，纯搜索框+单一勾选框）」，右栏「已选 Skill（专属置顶+引用）」，上传移至弹框左下角。\n   关键修复：①勾选框显式提高特异性覆盖 .pl-overlay-host button{color:inherit}，浅色纯白勾/深色炭黑勾高对比度；②专属操作用自适应宽度 .pl-mini，永不溢出。 */\n.pl-skill-modal{min-height:0;flex:1 1 auto}\n.pl-modal-panel.pl-modal-wide:has(.pl-skill-modal){height:min(82vh,680px)}\n.pl-skill-pick{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:var(--pl-space-3);flex:1 1 0;min-height:0;min-width:0;overflow:hidden}\n@media(max-width:680px){.pl-skill-pick{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1.15fr) minmax(0,.85fr)}}\n.pl-skill-pane{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;min-height:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:10px;background:var(--dsw-alias-bg-layer-2)}\n.pl-skill-pane-head{display:flex;align-items:center;justify-content:space-between;gap:var(--pl-space-2);flex:none}\n.pl-skill-editor-head h3,.pl-skill-pane-head h3{margin:0;font-size:var(--pl-font-sm);font-weight:650;display:inline-flex;align-items:center;gap:6px}\n.pl-skill-pick-cnt{display:inline-grid;place-items:center;min-width:18px;height:16px;padding:0 5px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-micro);font-weight:600;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}\n/* 左栏搜索框独立满宽，无外边距干扰 */\n.pl-skill-searchbox{position:relative;flex:none;min-width:0;width:100%;margin:0}\n.pl-skill-pick .pl-skill-search{width:100%;height:30px;margin:0;padding:0 26px 0 9px;display:block}\n.pl-skill-search-clear{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:20px;height:20px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-md);line-height:1;display:grid;place-items:center}\n.pl-skill-search-clear:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}\n.pl-skill-pick-list{display:flex;flex-direction:column;gap:5px;flex:1 1 0;min-height:0;overflow-y:auto;padding-right:2px}\n/* 条目：默认 1 行截断简介；点击正文动效展开，移开焦点自动收回 */\n.pl-skill-item{display:flex;align-items:flex-start;gap:var(--pl-space-2);flex:none;padding:7px 9px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);cursor:pointer;transition:background var(--pl-dur-1),border-color var(--pl-dur-1)}\n.pl-skill-item:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}\n.pl-skill-item:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}\n.pl-skill-item.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1))}\n.pl-skill-item.open{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent)}\n.pl-skill-item-main,.pl-agent-chat-field .pl-select{flex:1 1 auto;min-width:0}\n/* 高对比度勾选框：提高特异性压过 .pl-overlay-host button{color:inherit}，浅色深青底配纯白勾、深色浅青底配炭黑勾 */\n.pl-root .pl-skill-check,.pl-overlay-host .pl-skill-check{flex:none;width:18px;height:18px;margin-top:1px;padding:0;border-radius:4px;border:1.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);display:inline-grid;place-items:center;color:transparent;cursor:pointer;transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1)}\n.pl-root .pl-skill-check:hover,.pl-overlay-host .pl-skill-check:hover{border-color:var(--dsw-alias-brand-primary)}\n[data-pl-theme="light"] .pl-skill-item.on .pl-skill-check{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}\n[data-pl-theme="dark"] .pl-skill-item.on .pl-skill-check{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}\n.pl-skill-check svg{display:block}\n/* 简介截断 ⇄ 平滑展开：收起 1 行，展开按内容自然撑开（动效过渡） */\n.pl-skill-desc{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45;margin-top:3px}\n.pl-skill-desc-clip{max-height:calc(var(--pl-font-xs) * 1.45 + 1px);overflow:hidden;transition:max-height var(--pl-dur-2) ease}\n.pl-skill-desc-full{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}\n.pl-skill-item.open .pl-skill-desc-clip{max-height:420px}\n.pl-skill-item.open .pl-skill-desc-full{display:block;-webkit-line-clamp:unset;white-space:normal;word-break:break-word}\n/* 条目名称行、来源标与右栏已选操作（专属用自适应宽度 .pl-mini，绝不用定宽图标类） */\n.pl-skill-row-top,.pl-skill-sel-top{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}\n.pl-skill-origin{flex:none;font-size:var(--pl-font-micro);font-weight:600;border-radius:4px;padding:0 5px;line-height:16px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}\n.pl-skill-item.sel{background:var(--dsw-alias-bg-layer-1)}\n.pl-skill-item.sel.own{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}\n.pl-skill-own-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}\n.pl-root .pl-skill-rm,.pl-overlay-host .pl-skill-rm{flex:none;width:22px;height:22px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-md);line-height:1;display:inline-grid;place-items:center}\n.pl-root .pl-skill-rm:hover,.pl-overlay-host .pl-skill-rm:hover{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}\n.pl-skill-kind{flex:none;font-size:var(--pl-font-micro);font-weight:600;border-radius:999px;padding:0 6px;line-height:16px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}\n.pl-skill-kind.own{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}\n@media (prefers-reduced-motion: reduce){.pl-skill-desc-clip{transition:none}}\n.pl-skill-name{display:inline-flex;align-items:center;gap:6px;font-size:var(--pl-font-sm);font-weight:600;word-break:break-word;min-width:0}\n .pl-skill-meta{display:grid;gap:2px;font-size:var(--pl-font-xs)} .pl-skill-kv{display:flex;gap:8px}\n.pl-skill-files{display:flex;flex-direction:column;gap:8px;max-height:220px;overflow:auto} .pl-skill-file{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);padding:6px}\n.pl-skill-file-head{margin-bottom:4px} .pl-skill-file-head code{word-break:break-all} .pl-skill-file-body{width:100%;min-height:96px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);resize:vertical}\n.pl-skills-note{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 12px;margin:10px 0 0;word-break:break-all;flex:none}\n.pl-skill-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;align-items:stretch;min-width:0}\n.pl-skill-card{display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:10px 12px;min-width:0;cursor:pointer;transition:border-color .12s,background .12s,box-shadow .12s}\n.pl-skill-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}\n.pl-skill-card.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary) inset}\n.pl-skill-card .head{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap} .pl-skill-card .name{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-md);font-weight:650;word-break:break-all;min-width:0;flex:1 1 auto}\n.pl-skill-card .badges,.pl-sk-subject .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none} .pl-skill-card .foot{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:auto}\n.pl-skill-card .desc{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n.pl-sk-preview,.pl-sk-preview-body{gap:10px;flex:1 1 auto;min-height:0} .pl-sk-preview-body{overflow:auto;display:flex;flex-direction:column}\n.pl-sk-desc{margin:0;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);line-height:1.55;word-break:break-word} .pl-sk-sec-label{font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.04em}\n.pl-sk-refs,.pl-sk-from-list,.pl-sk-files{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5} .pl-sk-files{max-height:160px;overflow:auto}\n\n/* v29 Agent 直接对话：卡片 / 详情页只留一个「对话」按钮（模型与思考强度进弹框），与「最近对话」行。只用令牌。 */\n.pl-agent-card > .pl-agent-chat-block{grid-column:1 / -1;min-width:0}\n/* v0.4.0（2026-12-16）：「对话」不再占独立一行，右对齐浮动在卡片右下角；卡片留出底部内边距，不与内容重叠。 */\n.pl-agent-card:has(> .pl-agent-chat){padding-bottom:40px}\n.pl-agent-card > .pl-agent-chat{position:absolute;right:10px;bottom:8px;z-index:1;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:6px}\n.pl-agent-card > .pl-agent-chat .pl-agent-chat-start{height:26px;padding:0 12px;border-radius:999px;box-shadow:0 2px 8px color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent)}\n.pl-agent-chat{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}\n.pl-agent-chat .pl-agent-chat-start{height:24px;padding:0 10px;white-space:nowrap}\n.pl-agent-chat-error{flex-basis:100%}\n.pl-agent-chat-block,.pl-agent-chat-row{min-width:0}\n.pl-agent-card > .pl-agent-chat-block:empty{display:none}\n.pl-agent-chat-block h4{margin:10px 0 2px;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-secondary)}\n\n.pl-agent-chat-link{width:100%;background:none;border-top:none;border-left:none;border-right:none;color:inherit;text-align:left;cursor:pointer}\n.pl-agent-chat-link:hover .u{color:var(--dsw-alias-brand-primary)}\n.pl-agent-chat-link .when,.pl-agent-chat-link .model{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n\n/* v0.4.0 对话弹框（2026-12-16）：居中、宽 720 上限；系统提示词直接按 Markdown 只读展示，不截断。 */\n.pl-modal.pl-modal-scope .pl-modal-panel.pl-modal-wide:has(.pl-agent-chat-modal){width:min(720px,calc(100% - 24px))}\n.pl-agent-chat-modal .pl-modal-body{gap:14px}\n.pl-agent-chat-sec h4{margin:0 0 6px;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-secondary)}\n.pl-agent-chat-prompt{margin:0;padding:12px 14px;word-break:break-word;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1)}\n.pl-agent-chat-foot{flex:none;display:flex;flex-direction:column;gap:8px;padding:12px 0 0;border-top:1px solid var(--dsw-alias-border-l1)}\n.pl-agent-chat-field{display:flex;align-items:center;gap:8px;min-width:0}\n.pl-agent-chat-field .k{flex:none;width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n\n.pl-agent-chat-open{justify-content:center}\n';

// src/client/styles/settings-gate.css
var settings_gate_default = "/* Workspace/Global Settings, Human Gate card, Composer Guide & Decision Panel */\n.pl-page-settings .pl-card,.pl-page-settings .pl-field,.pl-page-settings .pl-kv{min-width:0} .pl-page-settings .pl-select{max-width:100%;width:100%}\n.pl-page-settings .pl-kv code{min-width:0;flex:1;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pl-ws-shell{display:grid;grid-template-columns:168px minmax(0,1fr);gap:var(--pl-space-4);align-items:start;min-width:0}\n.pl-ws-menu{display:flex;flex-direction:column;gap:4px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);min-width:0}\n.pl-ws-menu button{display:flex;align-items:center;gap:8px;width:100%;border:0;border-left:3px solid transparent;border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-sm);padding:8px 10px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pl-ws-menu button.on{border-left-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}\n.pl-wf-editor.compact .pl-wf-editor-body,.pl-root.narrow .pl-ws-shell{display:flex;flex-direction:column;gap:var(--pl-space-3)}\n.pl-root.narrow .pl-ws-menu{position:sticky;top:0;z-index:6;flex-direction:row;width:100%;overflow-x:auto;scrollbar-width:none;padding:4px;background:var(--dsw-alias-bg-base);border-radius:var(--pl-radius-2)}\n.pl-root.narrow .pl-ws-menu button{width:auto;flex:none;border-left:0;padding:5px 10px;font-size:var(--pl-font-xs)} .pl-ws-stage{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;width:100%}\n.pl-ws-panel{padding:16px 18px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-1);min-width:0}\n.pl-ws-panel h3{margin:0 0 4px;font-size:var(--pl-font-lg);font-weight:650;color:var(--dsw-alias-label-primary)} .pl-ws-desc{margin:0 0 12px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.5}\n.pl-ws-subhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 8px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary)}\n.pl-root.narrow .pl-agent-detail-grid,.pl-dp-panel:not(.wide) .pl-dp-grid{grid-template-columns:1fr}\n.pl-ws-setting-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0;flex-wrap:wrap}\n.pl-ws-setting-row:first-of-type{padding-top:4px} .pl-ws-setting-row:last-child{border-bottom:0;padding-bottom:0} .pl-ws-setting-meta{flex:1 1 200px;min-width:0}\n.pl-ws-owner-bar .pl-select{flex:1 1 200px;min-width:0;max-width:320px;height:30px} .pl-ws-collist{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;min-width:0}\n.pl-ws-colitem{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);font-size:var(--pl-font-sm);min-width:0}\n.pl-ws-colitem.over{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}\n.pl-ws-colitem .req{flex:none;font-size:var(--pl-font-micro);padding:0 5px;height:16px;display:inline-flex;align-items:center;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}\n.pl-ws-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--pl-space-2);min-width:0} .pl-root.narrow .pl-ws-stats{grid-template-columns:repeat(2,minmax(0,1fr))}\n.pl-ws-stat{padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:2px;min-width:0}\n.pl-ws-stat .v{font-size:var(--pl-font-xl);font-weight:750;font-family:ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-primary);line-height:1.2}\n.pl-taskdirs-list{display:flex;flex-direction:column;min-width:0;max-height:260px;overflow-y:auto;margin-top:6px}\n.pl-taskdirs-row{display:flex;align-items:center;flex-wrap:wrap;gap:var(--pl-space-2);min-width:0;padding:7px 0;border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs)}\n.pl-taskdirs-title{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:550;color:var(--dsw-alias-label-primary)}\n.pl-taskdirs-status{flex:none;display:inline-flex;align-items:center;height:18px;padding:0 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);white-space:nowrap}\n.pl-taskdirs-row .pl-taskdirs-path{flex-basis:100%;width:100%;min-width:0;display:block;text-align:left;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}\n.pl-global-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:var(--pl-space-3)} .pl-global-card h3{margin:0 0 10px;font-size:var(--pl-font-md)} .pl-global-note{margin-top:14px}\n.pl-modal.pl-modal-dp{position:fixed;inset:auto;z-index:90;display:grid;place-items:center} .pl-dp-panel.wide{width:min(820px,calc(100% - 32px))}\n.pl-dp-panel{width:min(560px,calc(100% - 32px));max-height:calc(100% - 48px);overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px 18px;box-shadow:0 18px 48px rgba(0,0,0,.22)}\n.pl-dp-head,.pl-dp-links,.pl-dp-dest,.pl-dp-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap} .pl-dp-head{margin-bottom:12px}\n.pl-dp-title{font-weight:650;font-size:var(--pl-font-lg)} .pl-dp-sub{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}\n.pl-dp-flow{display:flex;align-items:center;flex-wrap:wrap;gap:2px 0;margin-bottom:4px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}\n.pl-dp-flow .st{display:inline-flex;align-items:center;gap:5px;white-space:nowrap} .pl-dp-flow .st i{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-border-l2);font-style:normal}\n.pl-dp-flow .ln{flex:1;min-width:12px;height:2px;background:var(--dsw-alias-border-l2);margin:0 6px} .pl-dp-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px}\n@media (max-width:640px){.pl-dp-grid{grid-template-columns:1fr}} .pl-dp-verdict,.pl-dp-check,.pl-dp-bg{background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:8px 12px;margin-top:6px;overflow-wrap:anywhere} .pl-dp-verdict.pre{white-space:pre-line} .pl-dp-note{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}\n.pl-dp-bg{padding:10px 12px;margin-top:0;white-space:normal} .pl-dp-bg .pre{white-space:pre-line} .pl-dp-links{gap:6px;margin-top:10px} .pl-dp-opt .tx{display:flex;flex-direction:column;min-width:0}\n.pl-dp-opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px 12px;margin-top:6px;cursor:pointer}\n.pl-dp-opt.on{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}\n.pl-dp-opt .dot{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);margin-top:4px;flex:none} .pl-dp-opt.on .dot{border:4px solid var(--dsw-alias-brand-primary)}\n.pl-dp-dest{gap:6px;margin-top:8px} .pl-dp-dest.one{color:var(--dsw-alias-state-warn-primary);font-weight:600}\n.pl-dp-text{width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:8px 12px;font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);resize:vertical;margin-top:8px}\n.pl-dp-bar .pl-button.warn{background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base)}\n.pl-dp-error{margin-top:10px;padding:8px 10px;border-left:3px solid var(--dsw-alias-state-error-primary);border-radius:var(--pl-radius-1);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height);white-space:pre-wrap;overflow-wrap:anywhere}\n.pl-dp-history{margin-top:12px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px} .pl-dp-history .h{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:var(--pl-font-sm)}\n/* v0.4.0 逐题作答弹框：题号、选项字母与建议标、多选方框 */\n.pl-dp-step{font-size:var(--pl-font-xs);font-weight:600;color:var(--dsw-alias-label-secondary)} .pl-dp-q{font-weight:600;font-size:var(--pl-font-md)}\n.pl-dp-qdetail{display:block;margin-top:4px;font-weight:400;color:var(--dsw-alias-label-secondary)}\n.pl-dp-letter{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-right:6px;border:1px solid var(--dsw-alias-border-l2);border-radius:4px;font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary)}\n.pl-dp-opt.on .pl-dp-letter{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)} .pl-dp-opt .rec{margin-left:6px;font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-brand-primary)}\n.pl-dp-opt.multi .dot{border-radius:4px} .pl-dp-opt.multi.on .dot{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);box-shadow:inset 0 0 0 2px var(--dsw-alias-bg-layer-1)}\n";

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
      zh: 1039,
      en: 1039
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
    "agents.tree.tab.tasks": "任务会话",
    "agents.tree.tab.solo": "Solo",
    "agents.tree.scopeEmpty": "当前筛选下没有任务会话",
    "agents.tree.groupTasks": "{n} 个任务",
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
    "tasks.filter.keepOne": "至少保留一个状态",
    "tasks.filter.selectAll": "全选",
    "tasks.filter.incomplete": "未完成",
    "tasks.filter.focusOnly": "只看{status}",
    "tasks.filter.restoreAll": "恢复全部状态",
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
    "tasks.track.cellAria": "环节 {seq} {name}，{status}，负责人 {owner}",
    "tasks.track.runnerAria": "进度小人",
    "tasks.track.humanSelf": "由你处理",
    "tasks.track.noSession": "该环节尚未开始，还没有会话",
    "tasks.copyIdTitle": "点击复制编号；双击插入当前会话输入框",
    "tasks.copyIdAria": "复制任务编号 {id}",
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
    "plural.taskOne": "1 个任务",
    "plural.task": "{n} 个任务",
    "plural.skillOne": "1 个 Skill",
    "plural.skill": "{n} 个 Skills",
    "workflows.preview.startRow": "开始节点",
    "workflows.preview.endRow": "结束节点",
    "tasks.emptyValue": "-",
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
    "ws.configDesc": "工作区的 Agent 与工作流定义随项目保存在 config/ 目录（一物一文件），保存时自动写入，可随项目目录备份或纳入版本管理；导入默认只新增、不覆盖已有定义。",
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
    "agents.tree.f.showClosed": "显示已结束的对话",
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
    "agents.tree.chatCount": "{n} 个对话",
    "agents.tree.moreNodes": "{a}、{b} 等 {n} 个",
    "agents.tree.nodePair": "{a}、{b}",
    "agents.tree.badgeCount": "{n} 个下级",
    "agents.tree.badgeExpanded": "已展开",
    "agents.tree.popKind": "类型",
    "agents.tree.popSession": "会话名",
    "agents.tree.popAgent": "Agent",
    "dp.workspace": "工作目录",
    "dp.goToChat": "去会话回答",
    "toast.askSubmitted": "已提交 {label} · 回执 {receipt}",
    "toast.askIgnored": "已忽略 {label}，已通知 {name} 停止追问",
    "toast.gateDecided": "已裁决：{verdict}",
    "toast.blockResolved": "已处理：{action}",
    "toast.askAnsweredElsewhere": "这组提问已在别处回答，已为你同步最新状态"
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
    "agents.tree.tab.tasks": "Task sessions",
    "agents.tree.tab.solo": "Solo",
    "agents.tree.scopeEmpty": "No task sessions match the current filter",
    "agents.tree.groupTasks": "{n} tasks",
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
    "tasks.filter.keepOne": "Keep at least one status",
    "tasks.filter.selectAll": "Select all",
    "tasks.filter.incomplete": "Incomplete",
    "tasks.filter.focusOnly": "Show only {status}",
    "tasks.filter.restoreAll": "Restore all statuses",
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
    "tasks.track.cellAria": "Node {seq} {name}, {status}, owner {owner}",
    "tasks.track.runnerAria": "Progress runner",
    "tasks.track.humanSelf": "You handle this",
    "tasks.track.noSession": "This node hasn't started yet, so there is no session yet",
    "tasks.copyIdTitle": "Click to copy; double-click to insert into the current chat input",
    "tasks.copyIdAria": "Copy task ID {id}",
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
    "plural.taskOne": "1 task",
    "plural.task": "{n} tasks",
    "plural.skillOne": "1 skill",
    "plural.skill": "{n} skills",
    "workflows.preview.startRow": "Start node",
    "workflows.preview.endRow": "End node",
    "tasks.emptyValue": "-",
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
    "ws.configDesc": "Workspace agent and workflow definitions are saved under config/ (one file each) and written automatically on save; they can be backed up or version-controlled with the project directory. Import only adds by default and never overwrites existing definitions.",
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
    "agents.tree.f.showClosed": "Show ended chats",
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
    "agents.tree.chatCount": "{n} chats",
    "agents.tree.moreNodes": "{a}, {b} and {n} more",
    "agents.tree.nodePair": "{a} and {b}",
    "agents.tree.badgeCount": "{n} children",
    "agents.tree.badgeExpanded": "Expanded",
    "agents.tree.popKind": "Type",
    "agents.tree.popSession": "Session name",
    "agents.tree.popAgent": "Agent",
    "dp.workspace": "Workspace",
    "dp.goToChat": "Answer in chat",
    "toast.askSubmitted": "Submitted {label} · receipt {receipt}",
    "toast.askIgnored": "Ignored {label}; {name} has been told to stop asking",
    "toast.gateDecided": "Decided: {verdict}",
    "toast.blockResolved": "Resolved: {action}",
    "toast.askAnsweredElsewhere": "This question batch was already answered elsewhere; the latest state has been loaded."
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
    const raw = readRaw(key);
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
  const s2 = String(k || "default");
  return s2.startsWith(PL_WT_PREFS_PREFIX) ? s2 : PL_WT_PREFS_PREFIX + s2;
};
var loadWtPrefs = (k) => loadJson(wtKey(k), {});
var saveWtPrefs = (k, value) => saveJson(wtKey(k), value);

// src/client/store/piline-store.tsx
var import_react = __toESM(require_react(), 1);

// src/shared/action-contracts.ts
var s = (required = false) => ({ kind: "string", required });
var b = (required = false) => ({ kind: "boolean", required });
var a = (required = false) => ({ kind: "array", required });
var o = (required = false) => ({ kind: "object", required });
var ACTION_PAYLOAD_SCHEMAS = {
  // —— GLOBAL（11 条；shared 与 workspace 同名共用） ——
  "skills.stats": {},
  "skill.read": { name: s(true) },
  "agent.avatar": { agentId: s(true), seed: s(true) },
  "agent.save": { agentId: s(true) },
  "agent.create": { name: s(true) },
  "agent.delete": { agentId: s(true), confirm: b() },
  "graph.create": { name: s(true) },
  "graph.newDraft": { graphId: s(true) },
  "graph.save": { versionId: s(true) },
  "graph.publish": { versionId: s(true) },
  "graph.archive": { graphId: s(), confirm: b() },
  // —— WORKSPACE ——
  "piline.diagnostics": {},
  "task.create": { graphId: s(true), title: s(true) },
  "task.run": { taskId: s(), graphId: s(), title: s(), description: s(), sessionModels: o() },
  "task.start": { taskId: s(true) },
  "task.update": { taskId: s(true) },
  "task.dir": { taskId: s(true) },
  "task.note.get": { taskId: s(true) },
  "task.note.set": { taskId: s(true), patch: o(true) },
  "file.open": { taskId: s(true), path: s(true) },
  "task.columns.get": { taskId: s(true) },
  "task.columns.set": { taskId: s(), columns: a(true) },
  "workspace.prompt.save": { prompt: s() },
  "workspace.prompt.preview": {},
  "skill.save": { files: o(true), name: s() },
  "skill.delete": { name: s(true) },
  "skill.list": {},
  "config.status": {},
  "config.export": {},
  "config.import": { agents: a(), workflows: a() },
  "skill.get": { name: s(true) },
  "workspace.defaultL1Agent.set": { agentId: s() },
  "workspace.taskDirs.get": {},
  "task.archive": { taskId: s(true) },
  "task.pause": { taskId: s(true) },
  "task.resume": { taskId: s(true) },
  "task.gate": { taskId: s(true), verdict: s(true) },
  "ask.answer": { messageId: s(true), answer: s(true) },
  "ask.batchAnswer": { batchId: s(true), answers: a(true) },
  "task.complete": { taskId: s(true), nodeId: s(true), evidence: s() },
  "task.terminate": { taskId: s(true) },
  "task.rework": { taskId: s(true), nodeId: s(true) },
  "node.resolveBlocked": { taskId: s(true), action: s(true) },
  "ask.ignore": { batchId: s(true) },
  "workflow.instantiate": { graphId: s(), globalId: s() },
  "agent.chats": {},
  "agent.chat.preview": {},
  "agent.chat.start": { agentId: s(), scope: s(), model: s(), reasoningEffort: s(), message: s() },
  "agent.session.archive": { id: s() },
  "agent.session.unarchive": { id: s() },
  "agent.instantiate": { agentId: s(), globalId: s() }
};
var READONLY_GLOBAL_ACTIONS = /* @__PURE__ */ new Set(["skills.stats", "skill.read"]);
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
function isReadonlyAction(scope, type, payload) {
  const t = String(type || "");
  if (scope === "global") return READONLY_GLOBAL_ACTIONS.has(t);
  if (READONLY_WORKSPACE_ACTIONS.has(t)) return true;
  return t === "file.open" && (Boolean(payload?.probe) || !payload?.mode || payload.mode === "probe");
}

// src/shared/contracts.ts
var TASK_COLUMN_IDS = ["id", "title", "priority", "module", "stage", "owner", "progress", "updated", "status"];
var TASK_REQUIRED_COLUMNS = ["id", "title", "stage", "status"];
var DEFAULT_TASK_COLUMNS = [...TASK_COLUMN_IDS];
var sessionKeyBase = (agentId) => String(agentId || "").replace(/^clone:agent:/i, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "x";
var sessionKeyOf = (agentId) => "s_" + sessionKeyBase(agentId);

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
var listeners = Object.fromEntries(SCOPES.map((s2) => [s2, /* @__PURE__ */ new Set()]));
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
    const prevRev = c.rev;
    if (typeof frame?.rev === "number") c.rev = frame.rev;
    const done = () => {
      if (c.failed && c.rev === frame?.rev) c.rev = prevRev;
    };
    try {
      Promise.resolve(scopeLoader(c.scope, c.sessionId, { silent: true })).then(done, done);
    } catch {
      done();
    }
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
    const rev = typeof res.rev === "number" ? res.rev : null;
    if (rev === null || c.rev === null || rev >= c.rev) {
      c.state = normalizeState(c.state, res.data, target);
      if (rev !== null) c.rev = rev;
    }
    c.error = null;
    notify(target, sid);
    if (rev !== null) {
      const scopes = scope === "global" ? ["global", "globalDesign"] : ["workspace"];
      refreshLoadedScopesCore({ rev, scopes });
      announceChange({ rev, scopes });
    }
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
    if (!isReadonlyAction(scope, type, payload) && typeof res.rev === "number") {
      const scopes = scope === "global" ? ["global", "globalDesign"] : ["workspace"];
      refreshLoadedScopesCore({ rev: res.rev, scopes });
      announceChange({ rev: res.rev, scopes });
    }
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
function isPilineSession(state, sessionId) {
  if (!state || typeof sessionId !== "string" || !sessionId) return false;
  const flat = state.agentTree?.flat;
  if (Array.isArray(flat) && flat.some((n) => !!n && n.sessionId === sessionId && ["L1", "L2", "solo"].includes(String(n.role)))) return true;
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
  const delayMs = typeof opts.delayMs === "number" ? opts.delayMs : 150;
  const retryMs = typeof opts.retryMs === "number" ? opts.retryMs : 100;
  const maxRetries = Math.max(1, typeof opts.maxRetries === "number" ? Math.floor(opts.maxRetries) : 20);
  const setTimeoutFn = opts.setTimeoutFn || ((fn2, ms) => setTimeout(fn2, ms));
  const clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));
  const opened = /* @__PURE__ */ new Set();
  let observed = false, disposed = false, unsubscribe = null, lastMounted;
  let timer = null, pending = null;
  let retryTimer = null, retrySession = null, attempts = 0;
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
    pending = null;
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
      if (!shouldAutoOpen({ mounted: sessionId, isExpanded: sidebarRight.isExpanded(), activeKind: sidebarRight.active()?.kind, wide: true, tabKind })) {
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
    pending = sessionId;
    timer = setTimeoutFn(() => {
      timer = null;
      if (disposed || pending !== sessionId) return;
      pending = null;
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
  let catchUp = false;
  try {
    const res = await call(pathFor(scope, sessionId));
    if (c.reqToken !== token) return;
    const serverRev = typeof res.rev === "number" ? res.rev : null;
    if (serverRev === null || c.rev === null || serverRev >= c.rev) {
      c.state = normalizeState(c.state, res.data, scope);
      if (serverRev !== null) c.rev = serverRev;
    }
    c.error = null;
    c.failed = false;
    if (serverRev !== null) {
      adoptRevision(serverRev);
      catchUp = sseState.lastRev !== null && c.rev !== null && sseState.lastRev > c.rev;
    }
  } catch (e) {
    if (c.reqToken !== token) return;
    c.error = e?.message || String(e);
    c.failed = true;
  }
  if (c.reqToken !== token) return;
  c.loading = false;
  notify(scope, sessionId);
  if (catchUp) void load(scope, sessionId, { silent: true });
}
var refreshLoadedScopes = (frame) => refreshLoadedScopesCore(frame);
setScopeLoader(load);
setChannelMessageHandler((payload) => refreshLoadedScopes(payload && typeof payload === "object" ? payload : null));
function adoptState(scope, envelope, sessionId) {
  const c = cacheFor(scope, sessionId), rev = typeof envelope?.rev === "number" ? envelope.rev : null;
  if (rev === null || c.rev === null || rev >= c.rev) {
    c.state = normalizeState(c.state, envelope?.data, scope);
    if (rev !== null) c.rev = rev;
  }
  c.error = null;
  c.failed = false;
  notify(scope, sessionId);
  if (rev !== null) {
    refreshLoadedScopes({ rev, scopes: [scope] });
    announceChange({ rev, scopes: [scope] });
  }
}
function usePiline(scope, sessionId) {
  const [, force] = (0, import_react.useState)(0);
  (0, import_react.useEffect)(() => {
    setChannelMessageHandler((payload) => refreshLoadedScopes(payload && typeof payload === "object" ? payload : null));
    const un2 = subscribeStore(scope, () => force((x2) => x2 + 1));
    if (!cacheFor(scope, sessionId).state) load(scope, sessionId);
    return un2;
  }, [scope, sessionId]);
  const c = cacheFor(scope, sessionId), failed2 = !c.state && (c.failed || c.error);
  return { state: c.state, error: failed2 ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
}
function useStoreTick() {
  const [tick, setTick] = (0, import_react.useState)(storeTick);
  (0, import_react.useEffect)(() => {
    setChannelMessageHandler((payload) => refreshLoadedScopes(payload && typeof payload === "object" ? payload : null));
    const uns = SCOPES.map((s2) => subscribeStore(s2, () => setTick(++storeTick)));
    return () => {
      uns.forEach((un2) => un2());
    };
  }, []);
  return tick;
}
var useTick = (ms) => {
  const [, set] = (0, import_react.useState)(0);
  (0, import_react.useEffect)(() => {
    const t = setInterval(() => set((x2) => x2 + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
};
function useStoreSync(store) {
  const [, force] = (0, import_react.useState)(0);
  (0, import_react.useEffect)(() => {
    const fn2 = () => force((x2) => x2 + 1);
    store.listeners.add(fn2);
    return () => {
      store.listeners.delete(fn2);
    };
  }, [store]);
}
function useResize(ref, apply3, deps, targets) {
  (0, import_react.useLayoutEffect)(() => {
    const el = ref.current;
    if (!el) return;
    const list = (targets ? targets(el) : [el]).filter(Boolean);
    if (!list.length) return;
    apply3();
    window.addEventListener("resize", apply3);
    if (typeof ResizeObserver === "undefined") return () => window.removeEventListener("resize", apply3);
    const ro = new ResizeObserver(apply3);
    for (const node of list) ro.observe(node);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply3);
    };
  }, deps);
}
function useOutsideClose(ref, onOutside, opts = {}) {
  const { active = true, event = "mousedown", capture = false, ignore } = opts;
  const handler = (0, import_react.useRef)(onOutside);
  handler.current = onOutside;
  (0, import_react.useEffect)(() => {
    if (!active) return;
    const on2 = (e) => {
      const t = e.target;
      if (ignore ? ignore(t) : ref?.current?.contains(t)) return;
      handler.current(e);
    };
    document.addEventListener(event, on2, capture);
    return () => document.removeEventListener(event, on2, capture);
  }, [active, event, capture]);
}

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
  useStoreSync(langStore);
  return langStore.lang;
}

// src/client/store/theme.tsx
var import_react2 = __toESM(require_react(), 1);
var h = import_react2.default.createElement;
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
  useStoreSync(themeStore);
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
  const localRef = (0, import_react2.useRef)(null), hostRef = domRef || localRef;
  const [narrow, setNarrow] = (0, import_react2.useState)(false);
  useResize(hostRef, () => {
    const el = hostRef.current;
    if (el) setNarrow(el.clientWidth < 620);
  }, []);
  return h("div", { ref: hostRef, className: (className || "pl-root") + (narrow ? " narrow" : ""), "data-pl-theme": theme.resolved, lang: langAttr() }, children);
}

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
var import_react3 = __toESM(require_react(), 1);
var h2 = import_react3.default.createElement;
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
  useStoreSync(overlayStore);
  return Array.from(overlayStore.items.values());
}
function OverlayMount() {
  const items = useOverlay(), theme = usePluginTheme();
  useLang();
  return items.length ? h2("div", { className: "pl-overlay-host", "data-pl-theme": theme.resolved, lang: langAttr() }, items) : null;
}
var viewport = () => ({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
var rectOf = (el, selector) => {
  const r = el?.closest?.(selector)?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
};
var scopeRect = (el, selector) => el?.closest?.(".pl-wf-editor.fs") ? viewport() : rectOf(el, selector);
var scopeRectOf = (el) => scopeRect(el, ".pl-root, .pl-ov-scope");
var promptScopeRect = (el) => scopeRect(el, ".pl-root, .pl-ov-scope, .pl-modal-scope");
var overlayScopeVars = (anchorRef) => {
  const r = rectOf(anchorRef?.current, ".pl-root");
  return r ? { "--pl-ov-l": r.left + "px", "--pl-ov-t": r.top + "px", "--pl-ov-w": r.width + "px", "--pl-ov-h": r.height + "px" } : null;
};
function hasVisibleChild(node) {
  if (node == null || typeof node === "boolean") return false;
  if (Array.isArray(node)) return node.some(hasVisibleChild);
  if (typeof node === "object" && node.type === import_react3.default.Fragment) return hasVisibleChild(node.props?.children);
  return true;
}
function OverlaySlot({ id, children }) {
  const anchorRef = import_react3.default.useRef(null), [scope, bump] = import_react3.default.useState(0);
  const active = hasVisibleChild(children);
  useResize(anchorRef, () => bump((x2) => x2 + 1), [], (el) => [el, el.closest?.(".pl-root")]);
  const sentinel = h2("span", { ref: anchorRef, "aria-hidden": true, style: { display: "none" } });
  import_react3.default.useEffect(() => {
    if (!overlayLive) return;
    const vars2 = overlayScopeVars(anchorRef);
    const scoped = active ? h2("div", { className: "pl-ov-scope", style: vars2 ?? { display: "none" } }, children) : null;
    setOverlay(id, scoped);
  }, [id, children, scope]);
  import_react3.default.useEffect(() => () => {
    if (overlayLive) setOverlay(id, null);
  }, [id]);
  if (overlayLive) return sentinel;
  const vars = overlayScopeVars(anchorRef);
  return active ? h2("div", { className: "pl-ov-scope", style: vars ?? { display: "none" } }, sentinel, children) : null;
}

// src/client/components/Icons.tsx
var import_react4 = __toESM(require_react(), 1);

// src/shared/status.ts
var TASK_STATUSES = ["not_started", "running", "paused", "completed", "terminated"];
var NODE_DISPLAY_STATUSES = [
  "not_started",
  "ready",
  "running",
  "awaiting",
  "blocked",
  "completed",
  "unexecuted"
];
var NODE_OVERLAY_STATUSES = ["paused"];
var NODE_STATUSES = [...NODE_DISPLAY_STATUSES, ...NODE_OVERLAY_STATUSES];
var SESSION_STATUSES = ["planned", "running", "idle", "closed", "failed"];
var LEGACY_TASK_VIEW_STATUS = {
  not_started: "todo",
  running: "running",
  paused: "paused",
  completed: "done",
  terminated: "terminated"
};
var TASK_STATUS_FROM_VIEW = Object.fromEntries(Object.entries(LEGACY_TASK_VIEW_STATUS).map(([k, v]) => [
  v,
  k
]));
var taskStatusOf = (task) => {
  const s2 = String(task?.status ?? "");
  return TASK_STATUS_FROM_VIEW[s2] || s2;
};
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
var isClosedTaskStatus = (s2) => s2 === "completed" || s2 === "terminated";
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
var statusTone = (s2) => STATUS_TONE[String(s2 ?? "")] || String(s2 ?? "");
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
var statusText = (s2) => {
  const k = s2 && NODE_STATUS_LABEL2[s2] || s2 && LEGACY_STATUS_LABEL[s2];
  return k ? tr(k) : s2 || "";
};
function Icon({ size = 16, className }) {
  return /* @__PURE__ */ import_react4.default.createElement(Svg, { size, viewBox: "8 6 19 22", strokeWidth: 3.4, className: className ? `pl-nav-icon ${className}` : "pl-nav-icon" }, /* @__PURE__ */ import_react4.default.createElement("path", { d: "M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10", stroke: "currentColor", strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round" }), /* @__PURE__ */ import_react4.default.createElement("circle", { cx: 22.4, cy: 24.4, r: 2.6, fill: "currentColor" }));
}
var RING = /* @__PURE__ */ import_react4.default.createElement("circle", { className: "ring", cx: 12, cy: 12, r: 8.4 });
var STATUS_SHAPES = {
  run: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement("circle", { className: "track", cx: "12", cy: "12", r: "8.4" }), /* @__PURE__ */ import_react4.default.createElement("circle", { className: "arc", cx: "12", cy: "12", r: "8.4" }), /* @__PURE__ */ import_react4.default.createElement("circle", { className: "dot", cx: "12", cy: "12", r: "2.6" })),
  block: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("rect", { className: "bar", x: 9.1, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 }), /* @__PURE__ */ import_react4.default.createElement("rect", { className: "bar", x: 12.6, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 })),
  done: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("path", { className: "check", d: "M7.6 12.4l3.1 3.2 6.1-7.1" })),
  term: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("rect", { className: "bar", x: 8, y: 10.9, width: 8, height: 2.2, rx: 1.1 })),
  ready: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("circle", { className: "dot", cx: "12", cy: "12", r: "2.6" })),
  await: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("path", { d: "M12 7.4V12l3.1 1.8" })),
  pause: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("rect", { className: "bar", x: 9.1, y: 7.8, width: 2.1, height: 8.4, rx: 1.05 }), /* @__PURE__ */ import_react4.default.createElement("rect", { className: "bar", x: 12.8, y: 7.8, width: 2.1, height: 8.4, rx: 1.05 })),
  planned: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING),
  idle: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("circle", { className: "dot", cx: "12", cy: "12", r: "2.6" })),
  closed: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("path", { className: "check", d: "M7.6 12.4l3.1 3.2 6.1-7.1" })),
  failed: /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, RING, /* @__PURE__ */ import_react4.default.createElement("path", { className: "cross", d: "M8.7 8.7l6.6 6.6M15.3 8.7l-6.6 6.6" }))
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
  return /* @__PURE__ */ import_react4.default.createElement("span", { className: "pl-st " + cls, title: text2, "aria-label": text2 }, /* @__PURE__ */ import_react4.default.createElement("svg", { viewBox: "0 0 24 24", width: size, height: size, style: { width: `${size}px`, height: `${size}px` }, "aria-hidden": "true", focusable: "false" }, STATUS_SHAPES[cls] || RING));
}
function FoldIcon({ open, size = 14 }) {
  return /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "fold", size, className: "pl-fold-ico" + (open ? " open" : "") });
}
function NodeKindIcon({ kind, size = 11, iconOnly }) {
  const k = kind === "human" ? "human" : kind === "collab" ? "collab" : "agent", label = tr("workflows.kind." + k);
  return /* @__PURE__ */ import_react4.default.createElement("span", { className: "pl-kind-badge " + k + (iconOnly ? " icon-only" : ""), title: label, "aria-label": label, role: "img" }, /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "kind" + k[0].toUpperCase() + k.slice(1), size }), iconOnly ? null : /* @__PURE__ */ import_react4.default.createElement("span", null, label));
}
function ThemeIcon({ mode }) {
  if (mode === "light") return /* @__PURE__ */ import_react4.default.createElement(Svg, null, /* @__PURE__ */ import_react4.default.createElement("circle", { cx: 7, cy: 7, r: 3 }), PATH_ICONS.sun.paths.map(S));
  if (mode === "dark") return /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "moon" });
  return /* @__PURE__ */ import_react4.default.createElement(Svg, null, /* @__PURE__ */ import_react4.default.createElement("circle", { cx: 7, cy: 7, r: 5.5 }), /* @__PURE__ */ import_react4.default.createElement("path", { d: "M7 1.5a5.5 5.5 0 0 1 0 11z", fill: "currentColor", stroke: "none" }));
}
var KindAgentIco = ({ size = 16 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "kindAgent", size });
var KindHumanIco = ({ size = 16 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "kindHuman", size });
var KindCollabIco = ({ size = 16 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "kindCollab", size });
var FolderGlyph = ({ open, size = 16 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: open ? "folderOpen" : "folder", size });
var ChevronsIcon = ({ up, size = 14 }) => /* @__PURE__ */ import_react4.default.createElement(Svg, { size, viewBox: "0 0 24 24", strokeWidth: 2.2 }, PATH_ICONS[up ? "chevronsClose" : "chevronsOpen"].paths.map(S));
var WsChevron = ({ open }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "chevron", className: "pl-ws-chev-ico" + (open ? " open" : "") });
var FunnelIcon = ({ size = 13 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "funnel", size });
var FocusIcon = ({ size = 13 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "focus", size });
var SortIcon = ({ size = 13 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "sort", size });
var ArchiveIcon = ({ size = 13 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "archive", size });
var UnarchiveIcon = ({ size = 13 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "unarchive", size });
var BackIcon = ({ size = 14 }) => /* @__PURE__ */ import_react4.default.createElement(PathIcon, { name: "back", size });
var Svg = ({ size = 14, viewBox = "0 0 14 14", className, style, strokeWidth = 1.6, fill = "none", stroke = "currentColor", children }) => /* @__PURE__ */ import_react4.default.createElement(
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
var S = (d) => /* @__PURE__ */ import_react4.default.createElement("path", { d });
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
  focus: { viewBox: "0 0 14 14", paths: ["M7 2.1a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Z", "M7 5.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"], strokeWidth: 1.3 },
  sort: { viewBox: "0 0 14 14", paths: ["M2.2 3.6h9.6M2.2 7h6.4M2.2 10.4h3.2"], strokeWidth: 1.3 },
  kindCollab: { viewBox: "0 0 16 16", paths: ["M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5"], strokeWidth: 1.4 },
  archive: { viewBox: "0 0 14 14", paths: ["M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM5.6 7.8h2.8"], strokeWidth: 1.25 },
  unarchive: { viewBox: "0 0 14 14", paths: ["M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM7 10.9V7.9M5.4 9.5 7 7.9l1.6 1.6"], strokeWidth: 1.25 }
};
function PathIcon({ name, size = 14, className, style }) {
  const { viewBox, paths, strokeWidth, fill, stroke, scale } = PATH_ICONS[name], body = paths.map(S);
  return /* @__PURE__ */ import_react4.default.createElement(Svg, { size, viewBox, className, style, strokeWidth, fill, stroke }, scale ? /* @__PURE__ */ import_react4.default.createElement("g", { transform: `scale(${scale})` }, body) : body);
}
var LangIcon = () => /* @__PURE__ */ import_react4.default.createElement(Svg, null, /* @__PURE__ */ import_react4.default.createElement("circle", { cx: 7, cy: 7, r: 5.5 }), /* @__PURE__ */ import_react4.default.createElement("ellipse", { cx: 7, cy: 7, rx: 2.5, ry: 5.5 }), PATH_ICONS.lang.paths.map(S));

// src/client/features/shells/WorkspacePanel.tsx
var import_react31 = __toESM(require_react(), 1);

// src/client/lib/format.tsx
var import_react6 = __toESM(require_react(), 1);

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
function h3(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (r, s2) => {
    let i = typeof s2 == "string" ? s2 : s2.source;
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
var ae = h3(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", ye).getRegex();
var Qe = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
var We = (l3) => h3(Qe).replace(/bull/g, Pe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, l3).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, ae).getRegex();
var ve = We(oe);
var je = h3(Qe).replace(/bull/g, Pe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, oe).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, ae).getRegex();
var Se = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
var kt = /^[^\n]+/;
var _e = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
var ft = h3(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", _e).replace("title", /(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex();
var xt = h3(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, Pe).getRegex();
var Ce = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var mt = h3("^ {0,3}(?:<(script|pre|style|textarea)(?:[\\s>]|$)[\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", Ce).replace("tag", ye).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
var $e = (l3, e = oe) => h3(Se).replace("hr", ie).replace("heading", e).replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", l3).replace("html", ae).getRegex();
var bt = $e(x.listInterruptsParagraph);
var Ue = / {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/;
var Rt = $e(Ue);
var Ze = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
var Ke = (l3) => h3(/^(first)(?:next)*/).replace("first", h3(Ze).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", h3(Ze).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, l3).getRegex();
var Ot = Ke(Rt);
var Ie = { blockquote: Ot, code: ht, def: ft, fences: dt, heading: gt, hr: ie, html: mt, lheading: ve, lheadingAfterDef: h3(ve).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), list: xt, newline: ct, paragraph: bt, table: W, text: kt };
var Tt = h3(Ge + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", ie).replace("heading", oe).replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html", ae).getRegex();
var wt = { ...Ie, lheading: je, lheadingAfterDef: h3(je).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), table: Tt, paragraph: h3(Se).replace("hr", ie).replace("heading", oe).replace("|lheading", "").replace("table", x.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", x.listInterruptsParagraph).replace("html", ae).getRegex() };
var Xe = / {0,3}#{1,6}(?:\s|$)/;
var Pt = We(Xe);
var yt = { ...Ie, blockquote: Ke($e(Ue, Xe)), html: h3(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", Ce).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: W, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: h3(Se).replace("hr", ie).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").replace("lheading", Pt).getRegex() };
var St = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var _t = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var Ve = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
var Ct = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var M = /[\p{P}\p{S}]/u;
var V = /[\s\p{P}\p{S}]/u;
var J = /[^\s\p{P}\p{S}]/u;
var $t = h3(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, V).getRegex();
var It = /[\p{Pi}\p{Ps}"']/u;
var Je = /(?!~)[\p{P}\p{S}]/u;
var Lt = /(?!~)[\s\p{P}\p{S}]/u;
var At = /(?:[^\s\p{P}\p{S}]|~)/u;
var Et = h3(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", Te ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
var Ye = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var zt = h3(Ye, "u").replace(/punct/g, M).getRegex();
var Mt = h3(Ye, "u").replace(/punct/g, Je).getRegex();
var Bt = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
var Dt = h3(Bt, "u").replace(/openQuote/g, It).replace(/punct/g, M).getRegex();
var et = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var qt = h3(et, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Ht = h3(et, "gu").replace(/\(\?=\[\\s\]\|\$\)/g, "(?=~*(?:[\\s]|$))").replace(/\(\?=punctSpace\|\$\)/g, "(?=~*(?:punctSpace|$))").replace(/\(\?=notPunctSpace\)/g, `(?=~*${J.source})`).replace(/\(\?=punct\)/g, "(?=~*punct)").replace(/notPunctSpace/g, At).replace(/punctSpace/g, Lt).replace(/punct/g, Je).getRegex();
var vt = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
var jt = h3(vt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Zt = h3("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Nt = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
var Ft = h3(Nt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Gt = h3(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, M).getRegex();
var Qt = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var Wt = h3(Qt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Ut = h3(/\\(punct)/, "gu").replace(/punct/g, M).getRegex();
var Kt = h3(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, M).getRegex();
var Xt = h3(/^<(scheme:[^ \x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var Vt = h3(Ce).replace("(?:-->|$)", "-->").getRegex();
var Jt = h3("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Vt).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var tt = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
var de = h3(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", tt).getRegex();
var ge = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
var Yt = h3(/\((?:char)*\)/).replace("char", ge).getRegex();
var en = h3(/\((?:char|p1)*\)/).replace("char", ge).replace("p1", Yt).getRegex();
var tn = h3(/\((?:char|p2)*\)/).replace("char", ge).replace("p2", en).getRegex();
var nn = h3(/(?!<)(?:char|p3)+/).replace("char", ge).replace("p3", tn).getRegex();
var rn = h3(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", de).replace("href", h3(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", nn).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)/).getRegex();
var sn = h3(/^!?\[(label)\]\[(ref)\]/).replace("label", de).replace("ref", _e).getRegex();
var on = h3(/^!?\[(ref)\](?:\[\])?/).replace("ref", _e).getRegex();
var Ne = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
var an = h3(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", tt).getRegex();
var ln = h3("reflink|nolink(?!\\()", "g").replace("reflink", h3(/^!?\[(label)\]\[(ref)\]/).replace("label", an).replace("ref", Ne).getRegex()).replace("nolink", h3(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ne).getRegex()).getRegex();
var Fe = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var un = /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
var pn = h3(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, un).getRegex();
var Le = { _backpedal: W, anyPunctuation: Ut, anyPunctuationOutsideCode: Kt, autolink: Xt, blockSkip: Et, br: Ve, code: _t, del: W, delLDelim: W, delRDelim: W, emStrongLDelim: zt, emStrongRDelimAst: qt, emStrongRDelimUnd: Zt, escape: St, link: rn, nolink: on, punctuation: $t, reflink: sn, reflinkSearch: ln, tag: Jt, text: Ct, url: W };
var cn = { ...Le, emStrongLDelim: Dt, emStrongRDelimAst: jt, emStrongRDelimUnd: Ft, link: h3(/^!?\[(label)\]\((.*?)\)/).replace("label", de).getRegex(), reflink: h3(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", de).getRegex() };
var we = { ...Le, emStrongRDelimAst: Ht, emStrongLDelim: Mt, delLDelim: Gt, delRDelim: Wt, url: h3(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", pn).replace("protocol", Fe).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: h3(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocolStart(?:protocol):\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocolStart", Te ? "(?<![a-zA-Z])" : "").replace("protocol", Fe).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", Te ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex() };
var hn = { ...we, br: h3(Ve).replace("{2,}", "*").getRegex(), text: h3(we.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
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
  let t = l3.replace(x.findPipe, (s2, i, o2) => {
    let a2 = false, p = i;
    for (; --p >= 0 && o2[p] === "\\"; ) a2 = !a2;
    return a2 ? "|" : " |";
  }), n = t.split(x.splitPipe), r = 0;
  if (x.tableContent.test(n[0]) || n.shift(), n.length > 0 && !x.tableContent.test(n[n.length - 1]) && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (; r < n.length; r++) {
    let s2 = n[r], i = s2.search(x.tableContent);
    if (i === -1) {
      n[r] = "";
      continue;
    }
    let o2 = s2.length;
    for (; !x.tableContent.test(s2[o2 - 1]); ) o2--;
    n[r] = s2.slice(i, o2).replace(x.slashPipe, "|");
  }
  return n;
}
function B(l3, e, t) {
  let n = l3.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let s2 = l3.charAt(n - r - 1);
    if (s2 === e && !t) r++;
    else if (s2 !== e && t) r++;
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
    let s2 = l3[r];
    if (s2 !== "*" && s2 !== "_" && s2 !== "~") continue;
    let i = r === 0 ? `
` : l3[r - 1], o2 = r + 1;
    for (; o2 < n && l3[o2] === s2; ) o2++;
    i !== " " && i !== "	" && i !== `
` && i !== "\r" && i !== "\f" && (s2 === "~" ? t = r : e[s2] = r), r = o2 - 1;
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
    let s2 = 4 - t % 4;
    n += " ".repeat(s2), t += s2;
  } else n += r, t++;
  return n;
}
function at(l3) {
  let e, t = false;
  return l3.map((n) => {
    if (t) return n;
    let { depth: r, expanded: s2, keptIndent: i, content: o2 } = gn(n, e?.depth ?? 1 / 0);
    if (e?.depth !== r && (e = void 0), e) {
      let p = x.blockquoteFenceClose.exec(o2)?.[1];
      return !p || p[0] !== e.marker[0] || p.length < e.marker.length ? i : (e = void 0, s2);
    }
    if (t = x.blockquoteListItemStart.test(o2), t) return n;
    let a2 = x.blockquoteFenceOpen.exec(o2)?.[1];
    return a2 && (e = { marker: a2, depth: r }), s2;
  }).join(`
`);
}
function gn(l3, e) {
  let t = 0, n = 0, r = 0, s2 = 0, i = "";
  for (; r < e; ) {
    let u = t, d = n;
    for (; l3[u] === " " || l3[u] === "	"; ) d += rt(l3[u], d), u++;
    if (l3[u] !== ">" || d - s2 > 3) break;
    i += " ".repeat(d - n) + ">", r++, t = u + 1, n = d + 1, s2 = l3[t] === " " || l3[t] === "	" ? n + 1 : n;
  }
  if (r === 0) return { depth: r, expanded: l3, keptIndent: l3, content: l3 };
  let o2 = "", a2 = "";
  for (; (l3[t] === " " || l3[t] === "	") && n < s2 + 4; ) {
    let u = rt(l3[t], n);
    o2 += " ".repeat(u), a2 += n < s2 && u > 1 ? " ".repeat(u) : l3[t], n += u, t++;
  }
  let p = l3.slice(t);
  return { depth: r, expanded: i + o2 + p, keptIndent: i + a2 + p, content: " ".repeat(Math.max(0, n - s2)) + p };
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
  let s2 = e.href, i = e.title || null, o2 = kn(l3[1], r), a2 = l3[0].charAt(0) === "!", p = n.state.inLink, u = n.state.linkEmitted, d = n.state.inRawBlock;
  n.state.inLink = true, n.state.linkEmitted = false;
  let k = n.inlineTokens(o2), g = n.state.linkEmitted;
  if (n.state.linkEmitted = u, n.state.inLink = p, !a2) {
    if (g) {
      n.state.inRawBlock = d;
      return;
    }
    n.state.linkEmitted = true;
  }
  return { type: a2 ? "image" : "link", raw: t, href: s2, title: i, text: o2, tokens: k };
}
function fn(l3, e, t, n) {
  let r = l3.match(t.other.indentCodeCompensation);
  if (r === null) return e;
  let s2 = r[1].length;
  return e.split(`
`).map((i) => {
    let o2 = i.match(t.other.beginningSpace);
    if (o2 === null) return i;
    let [a2] = o2, p = a2.indexOf("	");
    if (p !== -1 && p < s2) {
      if (n) return " ".repeat(4 - s2) + i.slice(p + 1);
      if (l3[s2] === "~") return i;
    }
    return i.slice(Math.min(a2.length, s2));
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
      let o2 = n.inline.code.exec(e.slice(r));
      if (o2) {
        r += o2[0].length - 1;
        continue;
      }
    }
    if (e[r] !== "<") continue;
    let s2 = l3.slice(t + r), i = n.inline.tag.exec(s2) || n.inline.autolink.exec(s2);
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
      let s2 = t[2];
      if (s2) {
        let i = 0, o2 = s2.length;
        for (; i < o2 && (s2[i] === " " || s2[i] === "	"); ) i++;
        for (; o2 > i && (s2[o2 - 1] === " " || s2[o2 - 1] === "	"); ) o2--;
        s2 = s2.slice(i, o2).replace(this.rules.inline.anyPunctuation, "$1");
      }
      return { type: "code", raw: n, lang: s2, text: r };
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
`), r = "", s2 = "", i = [];
      for (; n.length > 0; ) {
        let o2 = false, a2 = [], p;
        for (p = 0; p < n.length; p++) if (this.rules.other.blockquoteStart.test(n[p])) a2.push(n[p]), o2 = true;
        else if (!o2) a2.push(n[p]);
        else break;
        n = n.slice(p);
        let u = a2.join(`
`), k = (this.lexer.state.top && !this.lexer.state.inBlockquote && u.includes("	") ? at(a2) : u).replace(this.rules.other.blockquoteMarkerWhitespace, (R, _, b2) => b2.startsWith(" ") ? _ + " " + b2.slice(1) : _ + ne(b2, _.length)).replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
        r = r ? `${r}
${u}` : u, s2 = s2 ? `${s2}
${k}` : k;
        let g = this.lexer.state.top, c = this.lexer.state.inBlockquote, O = this.lexer.state.lastToken;
        if (this.lexer.state.top = true, this.lexer.state.inBlockquote = true, this.lexer.blockTokens(k, i, true), this.lexer.state.top = g, this.lexer.state.inBlockquote = c, n.length === 0) break;
        let m = i.length - 1;
        for (; !this.options.pedantic && m >= 0 && i[m].type === "space"; ) m--;
        let w = i[m], f = i.slice(m + 1).map((R) => R.raw).join("");
        if (w?.type === "code" || w?.type === "heading" || w?.type === "hr" || w?.type === "html" || w?.type === "table") break;
        if (w?.type === "blockquote") {
          let R = w, _ = n.join(`
`), b2 = R.raw + f + `
` + _.replace(this.rules.other.blockquoteSetextReplace2, "");
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[m - 1];
          let L = this.blockquote(b2);
          this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = O, i.splice(m, i.length - m, L);
          let A = b2.substring(L.raw.length).replace(/^\n/, ""), E = A ? A.split(`
`).length : 0, Z = E ? n.slice(0, -E) : n;
          if (Z.length > 0 && (r = `${r}
${Z.join(`
`)}`), s2 = s2.substring(0, s2.length - f.length - R.text.length) + L.text, n = n.slice(Z.length), n.length > 0 && this.rules.other.blockquoteStart.test(n[0])) continue;
          break;
        } else if (w?.type === "list") {
          let R = w, _ = R.raw + f + `
` + n.join(`
`);
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[m - 1];
          let b2 = this.list(_);
          this.lexer.state.top = g, this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = O, i.splice(m, i.length - m, b2);
          let L = R.raw.length + f.length, A = b2.raw.length > L ? _.slice(L + 1, b2.raw.length).split(`
`).length : 0;
          if (A > 0) {
            let E = n.slice(0, A).join(`
`);
            r = `${r}
${E}`, s2 = `${s2}
${E}`;
          }
          if (n = n.slice(A), n.length > 0 && !this.rules.other.blockquoteStart.test(n[0])) break;
          continue;
        }
      }
      return { type: "blockquote", raw: r, tokens: i, text: s2 };
    }
  }
  list(e) {
    let t = this.rules.block.list.exec(e);
    if (t) {
      if (!this.options.pedantic && this.lexer.state.lastToken?.type === "text" && !this.rules.other.listInterruptsParagraph.test(e)) return;
      let n = e, r = () => n.length - e.length, s2 = t[1].trim(), i = s2.length > 1, o2 = { type: "list", raw: "", ordered: i, start: i ? +s2.slice(0, -1) : "", loose: false, items: [] };
      s2 = i ? `\\d{1,9}\\${s2.slice(-1)}` : `\\${s2}`, this.options.pedantic && (s2 = i ? s2 : "[*+-]");
      let a2 = this.rules.other.listItemRegex(s2), p = false;
      for (; e; ) {
        let g = false, c = "";
        if (!(t = a2.exec(e)) || this.rules.block.hr.test(e)) break;
        let O = r();
        e = e.substring(t[0].length);
        let m = t[2].split(`
`, 1)[0], w = t[1].length, f = this.options.pedantic ? ne(m, w) : m.replace(this.rules.other.leadingSpaceTab, (A) => ne(A, w)), R = e.split(`
`, 1)[0], _ = !f.trim(), b2 = 0;
        if (this.options.pedantic ? (b2 = 2, c = f.trimStart()) : _ ? b2 = w + 1 : (b2 = f.search(this.rules.other.nonSpaceChar), b2 = b2 > 4 ? 1 : b2, c = f.slice(b2), f = c, b2 += w), _ && this.rules.other.blankLine.test(R) && (e = e.substring(R.length + 1), g = true), !g) {
          let A = this.rules.other.nextBulletRegex(b2), E = this.rules.other.hrRegex(b2), Z = this.rules.other.fencesBeginRegex(b2), G = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(b2) : this.rules.other.headingBeginRegex(b2), re = this.rules.other.htmlBeginRegex(b2), pe = this.rules.other.blockquoteBeginRegex(b2), ce = false, N = this.options.pedantic ? -2 : -1, De = 0, he = 0;
          for (; e; ) {
            let qe = e.split(`
`, 1)[0], q;
            if (R = qe, this.options.pedantic ? (R = R.replace(this.rules.other.listReplaceNesting, "  "), q = R) : q = R.replace(this.rules.other.leadingSpaceTab, (H) => ne(H)), Z.test(R) || G.test(R) || re.test(R) || pe.test(R) || A.test(R) || E.test(R)) break;
            if (q.search(this.rules.other.nonSpaceChar) >= b2 || !R.trim()) c += `
` + q.slice(b2), ce = false;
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
            _ = !R.trim(), e = e.substring(qe.length + 1), f = q.slice(b2);
          }
        }
        let L = n.slice(O, r());
        o2.loose || (p ? o2.loose = true : this.rules.other.doubleBlankLine.test(L) && (p = true)), o2.items.push({ type: "list_item", raw: L, task: !!this.options.gfm && this.rules.other.listIsTask.test(c), loose: false, text: c, tokens: [] });
      }
      let u = o2.items.at(-1);
      if (u) u.raw = u.raw.trimEnd(), u.text = u.text.trimEnd();
      else return;
      o2.raw = n.slice(0, r()).trimEnd();
      let d = [], k = this.lexer.state.top;
      for (let g of o2.items) if (this.lexer.state.top = false, d.push(this.lexer.inlineQueue.length), g.tokens = this.lexer.blockTokens(g.text, []), !o2.loose) {
        let c = g.tokens.filter((m) => m.type === "space"), O = c.length > 0 && c.some((m) => this.rules.other.anyLine.test(m.raw));
        o2.loose = O;
      }
      this.lexer.state.top = k;
      for (let g = 0; g < o2.items.length; g++) {
        let c = o2.items[g], O = c.tokens[0];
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
            c.checked = f.checked, o2.loose ? c.tokens[0] && ["paragraph", "text"].includes(c.tokens[0].type) && "tokens" in c.tokens[0] && c.tokens[0].tokens ? (c.tokens[0].raw = f.raw + c.tokens[0].raw, c.tokens[0].text = f.raw + c.tokens[0].text, c.tokens[0].tokens.unshift(f)) : c.tokens.unshift({ type: "paragraph", raw: f.raw, text: f.raw, tokens: [f] }) : c.tokens.unshift(f);
          }
        } else c.task && (c.task = false);
      }
      if (o2.loose) for (let g of o2.items) {
        g.loose = true;
        for (let c of g.tokens) c.type === "text" && (c.type = "paragraph");
      }
      return o2;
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
      let n = te(t[1], this.options.pedantic), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", s2 = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
      return { type: "def", tag: n, raw: B(t[0], `
`), href: r, title: s2 };
    }
  }
  table(e) {
    let t, n;
    if (this.options.gfm && !this.options.pedantic) {
      let o2 = this.rules.other.tableHeader.exec(e);
      if (!o2 || !this.rules.other.tableDelimiter.test(o2[2]) || (t = ke(o2[1]), n = o2[2].replace(this.rules.other.tableAlignChars, "").split("|"), t.length !== n.length)) return;
    }
    let r = this.rules.block.table.exec(e);
    if (!r || !this.rules.other.tableDelimiter.test(r[2])) return;
    t ??= ke(r[1]), n ??= r[2].replace(this.rules.other.tableAlignChars, "").split("|");
    let s2 = this.rules.other.tableContent.test(r[3] ?? "") ? r[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], i = { type: "table", raw: B(r[0], `
`), header: [], align: [], rows: [] };
    if (t.length === n.length) {
      for (let o2 of n) this.rules.other.tableAlignRight.test(o2) ? i.align.push("right") : this.rules.other.tableAlignCenter.test(o2) ? i.align.push("center") : this.rules.other.tableAlignLeft.test(o2) ? i.align.push("left") : i.align.push(null);
      for (let o2 = 0; o2 < t.length; o2++) i.header.push({ text: t[o2], tokens: this.lexer.inline(t[o2]), header: true, align: i.align[o2] });
      for (let o2 of s2) i.rows.push(ke(o2, i.header.length).map((a2, p) => ({ text: a2, tokens: this.lexer.inline(a2), header: false, align: i.align[p] })));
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
      let n = t[0], r = t[0], s2 = this.rules.other.textIndentedContinuation.exec(e.slice(n.length));
      return s2 && (n += s2[0], r += s2[0].replace(this.rules.other.codeRemoveIndent, "")), { type: "text", raw: n, text: r, tokens: this.lexer.inline(r) };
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
      let s2 = n[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(s2)) {
        if (!this.rules.other.endAngleBracket.test(s2)) return;
        let p = B(s2.slice(0, -1), "\\");
        if ((s2.length - p.length) % 2 === 0) return;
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
      let o2 = n[2], a2 = "";
      if (this.options.pedantic) {
        let p = this.rules.other.pedanticHrefTitle.exec(o2);
        p && (o2 = p[1], a2 = p[3]);
      } else a2 = n[3] ? n[3].slice(1, -1) : "";
      return this.options.pedantic && (o2 = o2.trim()), this.rules.other.startAngleBracket.test(o2) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(s2) ? o2 = o2.slice(1) : o2 = o2.slice(1, -1)), lt(n, { href: o2 && o2.replace(this.rules.inline.anyPunctuation, "$1"), title: a2 && a2.replace(this.rules.inline.anyPunctuation, "$1") }, n[0], this.lexer, this.rules);
    }
  }
  reflink(e, t) {
    let n = e.charCodeAt(0);
    if (n !== 91 && n !== 33) return;
    let r;
    if ((r = this.rules.inline.reflink.exec(e)) || (r = this.rules.inline.nolink.exec(e))) {
      let s2 = r[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && pt(e, r[1], s2, this.rules)) return;
      let i = t[te(r[2] || r[1], this.options.pedantic)];
      if (!i) {
        let o2 = r[0].charAt(0);
        return { type: "text", raw: o2, text: o2 };
      }
      return lt(r, i, r[0], this.lexer, this.rules);
    }
  }
  emStrong(e, t, n = "") {
    let r = this.rules.inline.emStrongLDelim.exec(e);
    if (!r || !r[1] && !r[2] && !r[3] && !r[4]) return;
    let s2 = r[0][0], i = n === s2, o2 = t.length - e.length, a2 = o2;
    for (; !this.options.pedantic && a2 > 0 && t[a2 - 1] === s2; ) a2--;
    let p = [...t.slice(Math.max(0, a2 - 2), a2)].at(-1) ?? "", u = p === "*" || p === "_" || !!this.rules.inline.punctuation.exec(p);
    a2 < o2 && (n = p);
    let d = a2 < o2 ? u : n === "*" || n === "_" || !!this.rules.inline.punctuation.exec(n);
    if (r[4] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
    let k = r[1] || r[3] || "";
    if (!k || !n || d) {
      let g = [...r[0]].length - 1, c, O, m = g, w = 0, f = o2 - a2 + g, R = !this.options.pedantic && !!p.trim() && (!!k || s2 === "*" && !u);
      if (s2 !== "*" && s2 !== "_") return;
      let _ = s2 === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, b2 = fe(this, t, s2), L = t.length - e.length + g;
      if (b2 < L) return;
      t = t.slice(-1 * e.length + g);
      let A = b2 - L;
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
      let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), s2 = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
      return r && s2 && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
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
      let i = [...r[0]].length - 1, o2, a2, p = i, u = this.rules.inline.delRDelim, d = xe(this, t), k = t.length - e.length + i;
      if (d < k) return;
      t = t.slice(-1 * e.length + i);
      let g = d - k;
      for (u.lastIndex = 0; (r = u.exec(t)) !== null && !(r.index > g); ) {
        if (o2 = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !o2 || (a2 = [...o2].length, a2 !== i)) continue;
        if (r[3] || r[4]) {
          p += a2;
          continue;
        }
        if (p -= a2, p > 0) continue;
        a2 = Math.min(a2, a2 + p);
        let c = [...r[0]][0].length, O = e.slice(0, i + r.index + c + a2), m = O.slice(i, -i);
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
        let s2;
        do
          s2 = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
        while (s2 !== t[0]);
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
    let s2 = 1 / 0, i, o2 = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === I.prototype.paragraph;
    for (; e; ) {
      if (e.length < s2) s2 = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      this.state.lastToken = t.at(-1);
      let a2;
      if (this.options.extensions?.block?.some((u) => (a2 = u.call({ lexer: this }, e, t)) ? (e = e.substring(a2.raw.length), t.push(a2), true) : false)) continue;
      if (a2 = this.tokenizer.space(e)) {
        e = e.substring(a2.raw.length);
        let u = t.at(-1);
        a2.raw.length === 1 && u !== void 0 ? u.raw += `
` : t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.code(e)) {
        e = e.substring(a2.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a2.raw, u.text += `
` + a2.text, this.inlineQueue.at(-1).src = u.text) : t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.fences(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.heading(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.hr(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.blockquote(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.list(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.html(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.def(e)) {
        e = e.substring(a2.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a2.raw, u.text += `
` + a2.raw, this.inlineQueue.at(-1).src = u.text) : (this.tokens.links[a2.tag] || (this.tokens.links[a2.tag] = { href: a2.href, title: a2.title }), t.push(a2));
        continue;
      }
      if (a2 = this.tokenizer.table(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      if (a2 = this.tokenizer.lheading(e)) {
        e = e.substring(a2.raw.length), t.push(a2);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startBlock) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startBlock.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (this.state.top && (a2 = this.tokenizer.paragraph(p))) {
        let u = t.at(-1);
        (n || u === i && o2) && u?.type === "paragraph" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a2.raw, u.text += `
` + a2.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text, i = u) : (t.push(a2), i = a2), n = p.length !== e.length, e = e.substring(a2.raw.length);
        continue;
      }
      if (a2 = this.tokenizer.text(e)) {
        e = e.substring(a2.raw.length);
        let u = t.at(-1);
        u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a2.raw, u.text += `
` + a2.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text) : t.push(a2);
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
      let r = n[0], s2 = r.lastIndexOf("[");
      if (!(r.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, te(r.slice(s2 + 1, -1), this.options.pedantic))) && !(s2 > 1 && this.linkInText(r.slice(1, s2 - 1)))) return true;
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
    let r = false, s2 = "", i = 1 / 0;
    for (; e; ) {
      if (e.length < i) i = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      r || (s2 = ""), r = false;
      let o2;
      if (this.options.extensions?.inline?.some((u) => (o2 = u.call({ lexer: this }, e, n)) ? (e = e.substring(o2.raw.length), n.push(o2), true) : false)) continue;
      if (o2 = this.tokenizer.escape(e)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.tag(e)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.link(e)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.reflink(e, this.tokens.links)) {
        e = e.substring(o2.raw.length);
        let u = n.at(-1);
        o2.type === "text" && u?.type === "text" ? (u.raw += o2.raw, u.text += o2.text) : n.push(o2);
        continue;
      }
      let a2 = e[0];
      if (a2 === "*" || a2 === "_") {
        let u = t.length - e.length;
        if (fe(this.tokenizer, t, a2) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === a2.charCodeAt(0); ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !!c.escaped === this.state.inRawBlock ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: this.state.inRawBlock }), e = e.substring(k), s2 = a2, r = true;
          continue;
        }
      } else if (a2 === "~") {
        let u = t.length - e.length;
        if (xe(this.tokenizer, t) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === 126; ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !!c.escaped === this.state.inRawBlock ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: this.state.inRawBlock }), e = e.substring(k), s2 = a2, r = true;
          continue;
        }
      }
      if (o2 = this.tokenizer.emStrong(e, t, s2)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.codespan(e)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.br(e)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.del(e, t, s2)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (o2 = this.tokenizer.autolink(e)) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      if (!this.state.inLink && (o2 = this.tokenizer.url(e))) {
        e = e.substring(o2.raw.length), n.push(o2);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startInline) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startInline.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (o2 = this.tokenizer.inlineText(p)) {
        e = e.substring(o2.raw.length), o2.raw.slice(-1) !== "_" && (s2 = o2.raw.slice(-1)), r = true;
        let u = n.at(-1);
        u?.type === "text" ? (u.raw += o2.raw, u.text += o2.text) : n.push(o2);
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
    let { blockSkip: n, tag: r, autolink: s2 } = this.tokenizer.rules.inline, i = "", o2 = 0, a2;
    for (n.lastIndex = 0; a2 = n.exec(e); ) {
      let p = a2.index + (a2[2] ? a2[2].length : 0), u = a2.index + a2[0].length;
      if (e.charAt(p) === "<") {
        let d = t.slice(p), k = r.exec(d) || s2.exec(d);
        if (!k) {
          n.lastIndex = p + 1;
          continue;
        }
        u = p + k[0].length, n.lastIndex = u;
      }
      i += e.slice(o2, p) + "[" + "a".repeat(u - p - 2) + "]", o2 = u;
    }
    return i + e.slice(o2);
  }
  #r(e) {
    let t = e;
    if (this.tokens.links && e.includes("[")) {
      let n = this.tokenizer.rules.inline.reflinkSearch, r = (s2) => {
        let i = s2.lastIndexOf("[");
        if (!Object.hasOwn(this.tokens.links, te(s2.slice(i + 1, -1), this.options.pedantic))) return s2;
        if (i > 1 && s2.charAt(0) !== "!") {
          let o2 = s2.slice(1, i - 1);
          if (this.linkInText(o2)) return "[" + o2.replace(n, r) + "][" + "a".repeat(s2.length - i - 2) + "]";
        }
        return "[" + "a".repeat(s2.length - 2) + "]";
      };
      t = t.replace(n, r);
    }
    return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (n, r, s2) => s2 ? "+".repeat(n.length) : r ? r + n.slice(r.length, -r.length).replace(/`/g, "+") + r : n), t = this.#n(t, e), t = this.options.hooks?.emStrongMask?.call({ lexer: this }, t) ?? t, t;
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
    let r = l3[n], s2 = r;
    if (r.type === "codespan" || r.type === "escape" || e && r.type === "text") {
      let i = P(r.text, true);
      i !== r.text && (s2 = { ...r, text: i });
    } else if (r.type === "link" && r.autolink) {
      let i = P(r.text, true), o2 = r.tokens, a2 = o2 && (o2.length === 1 && o2[0].type === "text" && o2[0].text === r.text ? i !== r.text ? [{ ...o2[0], text: i }] : o2 : Be(o2, true));
      (i !== r.text || a2 !== o2) && (s2 = a2 !== o2 ? { ...r, text: i, tokens: a2 } : { ...r, text: i });
    } else if ("tokens" in r && r.tokens) {
      let i = Be(r.tokens, e);
      i !== r.tokens && (s2 = { ...r, tokens: i });
    }
    s2 !== r ? (t || (t = l3.slice(0, n)), t.push(s2)) : t && t.push(r);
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
    let r = (t || "").trim().match(x.notSpaceStart)?.[0], s2 = e ? e.replace(x.endingNewline, "") + `
` : "";
    return r ? '<pre><code class="language-' + P(r) + '">' + (n ? s2 : P(s2, true)) + `</code></pre>
` : "<pre><code>" + (n ? s2 : P(s2, true)) + `</code></pre>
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
    for (let o2 = 0; o2 < e.items.length; o2++) {
      let a2 = e.items[o2];
      r += this.listitem(a2);
    }
    let s2 = t ? "ol" : "ul", i = t && n !== 1 ? ' start="' + n + '"' : "";
    return "<" + s2 + i + `>
` + r + "</" + s2 + `>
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
    for (let s2 = 0; s2 < e.header.length; s2++) n += this.tablecell(e.header[s2]);
    t += this.tablerow({ text: n });
    let r = "";
    for (let s2 = 0; s2 < e.rows.length; s2++) {
      let i = e.rows[s2];
      n = "";
      for (let o2 = 0; o2 < i.length; o2++) n += this.tablecell(i[o2]);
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
  link({ href: e, title: t, text: n, tokens: r, autolink: s2 }) {
    let i = s2 ? P(n, true) : this.parser.parseInline(r), o2 = Ae(e);
    if (o2 === null) return i;
    e = P(o2, s2);
    let a2 = '<a href="' + e + '"';
    return t && (a2 += ' title="' + P(t) + '"'), a2 += ">" + i + "</a>", a2;
  }
  image({ href: e, title: t, text: n, tokens: r }) {
    r && (n = this.parser.parseInline(Be(r), this.parser.textRenderer));
    let s2 = Ae(e);
    if (s2 === null) return P(n);
    e = s2;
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
      let r = e[n], s2 = this.options.extensions?.renderers;
      if (s2 && Object.hasOwn(s2, r.type) && s2[r.type]) {
        let o2 = r, a2 = s2[o2.type].call({ parser: this }, o2);
        if (a2 !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(o2.type)) {
          t += a2 === false ? "" : a2 ?? "";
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
          let o2 = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent) return console.error(o2), "";
          throw new Error(o2);
        }
      }
    }
    return t;
  }
  parseInline(e, t = this.renderer) {
    t.parser = this;
    let n = "";
    for (let r = 0; r < e.length; r++) {
      let s2 = e[r], i = this.options.extensions?.renderers;
      if (i && Object.hasOwn(i, s2.type) && i[s2.type]) {
        let a2 = i[s2.type].call({ parser: this }, s2);
        if (a2 !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(s2.type)) {
          n += a2 === false ? "" : a2 ?? "";
          continue;
        }
      }
      let o2 = s2;
      switch (o2.type) {
        case "escape": {
          n += t.text(o2);
          break;
        }
        case "html": {
          n += t.html(o2);
          break;
        }
        case "link": {
          n += t.link(o2);
          break;
        }
        case "image": {
          n += t.image(o2);
          break;
        }
        case "checkbox": {
          n += t.checkbox(o2);
          break;
        }
        case "strong": {
          n += t.strong(o2);
          break;
        }
        case "em": {
          n += t.em(o2);
          break;
        }
        case "codespan": {
          n += t.codespan(o2);
          break;
        }
        case "br": {
          n += t.br(o2);
          break;
        }
        case "del": {
          n += t.del(o2);
          break;
        }
        case "text": {
          n += t.text(o2);
          break;
        }
        default: {
          let a2 = 'Token with "' + o2.type + '" type was not found.';
          if (this.options.silent) return console.error(a2), "";
          throw new Error(a2);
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
        let s2 = r;
        for (let i of s2.header) F(n, this.walkTokens(i.tokens, t));
        for (let i of s2.rows) for (let o2 of i) F(n, this.walkTokens(o2.tokens, t));
        break;
      }
      case "list": {
        let s2 = r;
        F(n, this.walkTokens(s2.items, t));
        break;
      }
      default: {
        let s2 = r;
        this.defaults.extensions?.childTokens?.[s2.type] ? this.defaults.extensions.childTokens[s2.type].forEach((i) => {
          if (s2[i]) {
            let o2 = s2[i].flat(1 / 0);
            F(n, this.walkTokens(o2, t));
          }
        }) : s2.tokens && F(n, this.walkTokens(s2.tokens, t));
      }
    }
    return n;
  }
  use(...e) {
    let t = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
    return e.forEach((n) => {
      let r = { ...n };
      if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((s2) => {
        if (!s2.name) throw new Error("extension name required");
        if ("renderer" in s2 && s2.renderer) {
          let i = s2.renderer, o2 = t.renderers[s2.name];
          o2 ? t.renderers[s2.name] = function(...a2) {
            let p = i.apply(this, a2);
            return p === false && (p = o2.apply(this, a2)), p;
          } : t.renderers[s2.name] = i;
        }
        if ("tokenizer" in s2 && s2.tokenizer) {
          if (!s2.level || s2.level !== "block" && s2.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
          let i = t[s2.level];
          i ? i.unshift(s2.tokenizer) : t[s2.level] = [s2.tokenizer], s2.start && (s2.level === "block" ? t.startBlock ? t.startBlock.push(s2.start) : t.startBlock = [s2.start] : s2.level === "inline" && (t.startInline ? t.startInline.push(s2.start) : t.startInline = [s2.start]));
        }
        "childTokens" in s2 && s2.childTokens && (t.childTokens[s2.name] = s2.childTokens);
      }), r.extensions = t), n.renderer) {
        let s2 = this.defaults.renderer || new D(this.defaults);
        for (let i in n.renderer) {
          if (!(i in s2)) throw new Error(`renderer '${i}' does not exist`);
          if (["options", "parser"].includes(i)) continue;
          let o2 = i, a2 = n.renderer[o2];
          if (a2 === void 0) continue;
          let p = s2[o2];
          s2[o2] = (...u) => {
            let d = a2.apply(s2, u);
            return d === false && (d = p.apply(s2, u)), d === false ? "" : d ?? "";
          };
        }
        r.renderer = s2;
      }
      if (n.tokenizer) {
        let s2 = this.defaults.tokenizer || new I(this.defaults);
        for (let i in n.tokenizer) {
          if (!(i in s2)) throw new Error(`tokenizer '${i}' does not exist`);
          if (["options", "rules", "lexer"].includes(i)) continue;
          let o2 = i, a2 = n.tokenizer[o2];
          if (a2 === void 0) continue;
          let p = s2[o2];
          s2[o2] = (...u) => {
            let d = a2.apply(s2, u);
            return d === false && (d = p.apply(s2, u)), d;
          };
        }
        r.tokenizer = s2;
      }
      if (n.hooks) {
        let s2 = this.defaults.hooks || new z();
        for (let i in n.hooks) {
          if (!(i in s2)) throw new Error(`hook '${i}' does not exist`);
          if (["options", "block"].includes(i)) continue;
          let o2 = i, a2 = n.hooks[o2];
          if (a2 === void 0) continue;
          let p = s2[o2];
          if (z.passThroughHooks.has(i)) {
            let u = z.passThroughHooksRespectAsync.has(i);
            s2[o2] = function(d) {
              let k = (this && typeof this == "object" ? "options" in this && this.options ? this : "lexer" in this ? this.lexer?.options?.hooks : void 0 : void 0) ?? s2;
              if (u && k.options.async) return (async () => {
                let c = await a2.call(k, d);
                return p.call(k, c);
              })();
              let g = a2.call(k, d);
              return p.call(k, g);
            };
          } else s2[o2] = function(...u) {
            let d = this && typeof this == "object" && this.options ? this : s2;
            if (d.options.async) return (async () => {
              let g = await a2.apply(d, u);
              return g === false && (g = await p.apply(d, u)), g;
            })();
            let k = a2.apply(d, u);
            return k === false && (k = p.apply(d, u)), k;
          };
        }
        r.hooks = s2;
      }
      if (n.walkTokens) {
        let s2 = this.defaults.walkTokens, i = n.walkTokens;
        r.walkTokens = function(o2) {
          let a2 = [];
          return F(a2, i.call(this, o2)), s2 && F(a2, s2.call(this, o2)), a2;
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
      let s2 = { ...r }, i = { ...this.defaults, ...s2 }, o2 = this.onError(!!i.silent, !!i.async);
      if (this.defaults.async === true && s2.async === false) return o2(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
      if (typeof n > "u" || n === null) return o2(new Error("marked(): input parameter is undefined or null"));
      if (typeof n != "string") return o2(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
      if (i.hooks && ((i.async || i.hooks !== this.defaults.hooks) && Object.getPrototypeOf(i.hooks) === z.prototype && (i.hooks = Object.assign(Object.create(z.prototype), i.hooks)), i.hooks.options = i, i.hooks.block = e), i.async) return (async () => {
        let a2 = i.hooks ? await i.hooks.preprocess(n) : n, u = await (i.hooks ? await i.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(a2, i), d = i.hooks ? await i.hooks.processAllTokens(u) : u;
        i.walkTokens && await Promise.all(this.walkTokens(d, i.walkTokens));
        let g = await (i.hooks ? await i.hooks.provideParser(e) : e ? S2.parse : S2.parseInline)(d, i);
        return i.hooks ? await i.hooks.postprocess(g) : g;
      })().catch(o2);
      try {
        i.hooks && (n = i.hooks.preprocess(n));
        let p = (i.hooks ? i.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(n, i);
        i.hooks && (p = i.hooks.processAllTokens(p)), i.walkTokens && this.walkTokens(p, i.walkTokens);
        let d = (i.hooks ? i.hooks.provideParser(e) : e ? S2.parse : S2.parseInline)(p, i);
        return i.hooks && (d = i.hooks.postprocess(d)), d;
      } catch (a2) {
        return o2(a2);
      }
    };
  }
  onError(e, t) {
    return (n) => {
      let r = n instanceof Error ? n : new Error(String(n)), s2 = r.message + `
Please report this to https://github.com/markedjs/marked.`;
      if (e) {
        let i = "<p>An error occurred:</p><pre>" + P(s2, true) + "</pre>";
        return t ? Promise.resolve(i) : i;
      }
      try {
        r.message = s2;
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
function _arrayLikeToArray(r, a2) {
  (null == a2 || a2 > r.length) && (a2 = r.length);
  for (var e = 0, n = Array(a2); e < a2; e++) n[e] = r[e];
  return n;
}
function _iterableToArrayLimit(r, t) {
  var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
  if (null != e) {
    var l3, n, i, a2, u = [], o2 = true, f = false;
    try {
      if (i = (e = e.call(r)).next, 0 === t) {
        if (Object(e) !== e) return;
        o2 = false;
      } else for (; !(o2 = (l3 = i.call(e)).done) && (u.push(l3.value), u.length !== t); o2 = true) ;
    } catch (r2) {
      f = true, n = r2;
    } finally {
      try {
        if (!o2 && null != e.return && (a2 = e.return(), Object(a2) !== a2)) return;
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
function _unsupportedIterableToArray(r, a2) {
  if (r) {
    if ("string" == typeof r) return _arrayLikeToArray(r, a2);
    var t = {}.toString.call(r).slice(8, -1);
    return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a2) : void 0;
  }
}
function AsyncGenerator(e) {
  var t, n;
  function resume(t2, n2) {
    try {
      var r = e[t2](n2), o2 = r.value, u = o2 instanceof _OverloadYield;
      Promise.resolve(u ? o2.v : o2).then(function(n3) {
        if (u) {
          var i = "return" === t2 && o2.k ? t2 : "next";
          if (!o2.k || n3.done) return resume(i, n3);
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
    return new Promise(function(o2, u) {
      var i = {
        key: e2,
        arg: r,
        resolve: o2,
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

// src/client/lib/text-utils.ts
T.setOptions({ gfm: true, breaks: true });
function renderMarkdown(text2) {
  const src = typeof text2 === "string" ? text2 : String(text2 == null ? "" : text2);
  if (src.trim() === "") return "";
  return purify_default.sanitize(T.parse(src, { async: false }), { USE_PROFILES: { html: true } });
}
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
  const absolute = absoluteTime(ms, now), diff = now - ms;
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
var taskBreakpoint = (w) => {
  const x2 = Number(w) || 0;
  return x2 < 520 ? "narrow" : x2 <= 760 ? "medium" : "wide";
};
var metaJoin = (parts2) => (parts2 || []).filter((p) => typeof p === "string" && p.length > 0).join(" · ");
var pluralText = (n, one, other) => String(Number(n) === 1 ? one : other).replace(/\{n\}/g, String(n));
function agentListOf(agents) {
  if (agents instanceof Map) return [...new Set(agents.values())];
  return Array.isArray(agents) ? agents : [];
}
function stripSharedId(id) {
  return String(id || "").replace(/^shared:(agent|graph|version):/, "");
}
function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph?.defaultL1AgentId);
  const list = (agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : []).filter((a2) => a2?.id);
  const agent = rawId ? list.find((a2) => a2.id === rawId) || list.find((a2) => stripSharedId(a2.id) === rawId) || null : null;
  return { agent, name: agent ? agent.displayName || agent.name || "" : String(graph?.defaultL1Name || "") };
}
function findAgentIn(agents, id) {
  if (!id) return null;
  if (agents instanceof Map) return agents.get(id) || agents.get(stripSharedId(id)) || null;
  const list = Array.isArray(agents) ? agents : [];
  const raw = stripSharedId(id);
  return list.find((a2) => a2?.id === id) || list.find((a2) => a2?.id && stripSharedId(a2.id) === raw) || null;
}
function resolveSessionAgent(session, graph, agents) {
  if (!session) return null;
  if (session.kind === "l1_owner" || session.key === "l1") return l1OwnerOf(graph, agents).agent || null;
  const direct = findAgentIn(agents, session.agentId);
  if (direct) return direct;
  if (session.kind === "human") {
    const list = agents instanceof Map ? [...agents.values()] : Array.isArray(agents) ? agents : [];
    return list.find((a2) => a2?.kind === "human") || null;
  }
  return null;
}
function resolveNodeAgent(node, graph, agents, sessions) {
  const list = Array.isArray(sessions) ? sessions : Array.isArray(graph?.sessions) ? graph.sessions : [];
  const sess = node?.sessionKey ? list.find((s2) => s2?.key === node.sessionKey) || null : null;
  const l1 = l1OwnerOf(graph, agents);
  const isL1 = node?.assigneeKind === "l1_owner" || sess?.kind === "l1_owner" || node?.sessionKey === "l1";
  if (isL1) {
    return { isL1: true, agent: l1.agent || null, name: l1.agent ? l1.agent.displayName || l1.agent.name || "" : l1.name || "", session: sess };
  }
  if (node?.kind === "human") {
    const h5 = (sess?.kind === "human" ? resolveSessionAgent(sess, graph, agents) : null) || findAgentIn(agents, node?.agentId);
    const agent2 = h5 && h5.kind === "human" ? h5 : h5 || null;
    return { isL1: false, agent: agent2, name: agent2 ? agent2.displayName || agent2.name || "" : String(node?.agentName || ""), session: sess };
  }
  const agent = (sess?.agentId ? findAgentIn(agents, sess.agentId) : null) || findAgentIn(agents, node?.agentId);
  return { isL1: false, agent, name: agent ? agent.displayName || agent.name || "" : String(node?.agentName || ""), session: sess };
}

// src/client/components/Avatar.tsx
var import_react5 = __toESM(require_react(), 1);

// src/client/lib/task-logic.ts
var INCOMPLETE_STATUSES = ["not_started", "running", "paused"];
function normalizeStatusSet(v) {
  const picked = Array.isArray(v) ? v : [];
  const list = TASK_STATUSES.filter((s2) => picked.includes(s2));
  return list.length ? list : [...TASK_STATUSES];
}
var isAllStatuses = (set) => TASK_STATUSES.every((s2) => set.includes(s2));
var isIncompleteStatusSet = (set) => set.length === INCOMPLETE_STATUSES.length && INCOMPLETE_STATUSES.every((s2) => set.includes(s2));
var toggleAllStatuses = (_set) => [...TASK_STATUSES];
function toggleStatus(set, s2) {
  if (!set.includes(s2)) return TASK_STATUSES.filter((x2) => x2 === s2 || set.includes(x2));
  const kept = set.filter((x2) => x2 !== s2);
  return kept.length ? TASK_STATUSES.filter((x2) => kept.includes(x2)) : [...set];
}
function focusOnlyStatus(set, s2) {
  return set.length === 1 && set.includes(s2) ? [...TASK_STATUSES] : [s2];
}
function readTaskFilterPrefs(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  if (Array.isArray(p.statusSet)) return { statusSet: normalizeStatusSet(p.statusSet) };
  const legacyZen = p.zenMode === "todo" || p.zen === true ? "todo" : p.zenMode === "focus" ? "focus" : "";
  if (legacyZen === "todo") return { statusSet: [...INCOMPLETE_STATUSES] };
  if (legacyZen === "focus") return { statusSet: [...TASK_STATUSES] };
  const legacy = String(p.filter ?? "all");
  const statusSet = TASK_STATUSES.includes(legacy) ? [legacy] : [...TASK_STATUSES];
  return { statusSet };
}
var resetTaskFilter = () => ({ statusSet: [...TASK_STATUSES] });
function matchesTaskFilter(task, statusSet) {
  return statusSet.includes(taskStatusOf(task));
}
function priorityColorKey(value) {
  if (value == null || value === "" || value === " ") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}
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
var DIFF_MAX_LINES = 2e3;
function diffLines(aText, bText) {
  const a2 = String(aText ?? "").split("\n"), b2 = String(bText ?? "").split("\n");
  const left = [], right = [];
  let added = 0, removed = 0, coarse = false, start = 0;
  while (start < a2.length && start < b2.length && a2[start] === b2[start]) {
    left.push({ text: a2[start], kind: "equal" });
    right.push({ text: b2[start], kind: "equal" });
    start++;
  }
  let endA = a2.length - 1, endB = b2.length - 1;
  while (endA >= start && endB >= start && a2[endA] === b2[endB]) {
    endA--;
    endB--;
  }
  const midA = a2.slice(start, endA + 1), midB = b2.slice(start, endB + 1);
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
  for (let k = endA + 1; k < a2.length; k++) left.push({ text: a2[k], kind: "equal" });
  for (let k = endB + 1; k < b2.length; k++) right.push({ text: b2[k], kind: "equal" });
  return { left, right, added, removed, coarse };
}

// src/client/components/Avatar.tsx
function Avatar({ agent, size }) {
  const big = size === "big", px = typeof size === "number" ? size : null;
  const name = agent?.displayName || agent?.name || "?", seed = agent?.avatarSeed || agent?.name || name, bg = avatarBg(agent);
  const [broken, setBroken] = (0, import_react5.useState)(false);
  (0, import_react5.useEffect)(() => {
    setBroken(false);
  }, [seed]);
  const cls = "pl-avatar" + (broken ? " pl-avatar-fallback" : "") + (big ? " big" : "");
  const box = px ? { width: px, height: px, minWidth: px, borderRadius: Math.round(px * 0.28) } : void 0;
  if (broken) return /* @__PURE__ */ import_react5.default.createElement("span", { className: cls, title: name, style: { background: bg, color: "#0f172a", ...box } }, name.slice(0, 1).toUpperCase());
  const dims = px || (big ? 38 : 18);
  return /* @__PURE__ */ import_react5.default.createElement("span", { className: cls, title: name, style: { background: bg, ...box } }, /* @__PURE__ */ import_react5.default.createElement(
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
  const seg = (cls, n) => n > 0 ? /* @__PURE__ */ import_react5.default.createElement("i", { key: cls, className: cls, style: { width: `${st2.total ? n / st2.total * 100 : 0}%` } }) : null;
  return /* @__PURE__ */ import_react5.default.createElement("div", { className: "pl-task-progress" }, /* @__PURE__ */ import_react5.default.createElement("div", { className: "pl-task-progress-bar", "aria-hidden": "true" }, st2.total ? [seg("done", st2.done), seg("running", st2.running), seg("blocked", st2.blocked), seg("todo", st2.todo)] : /* @__PURE__ */ import_react5.default.createElement("i", { className: "todo", style: { width: "100%" } })), /* @__PURE__ */ import_react5.default.createElement("span", { className: "pl-task-progress-txt" }, `${st2.done}/${st2.total}`));
}

// src/client/lib/format.tsx
var h4 = import_react6.default.createElement;
var STATUS_LABEL = LEGACY_STATUS_LABEL;
var statusText2 = (s2) => {
  const k = s2 && (TASK_STATUS_LABEL[s2] || NODE_STATUS_LABEL[s2] || STATUS_LABEL[s2]);
  return k ? tr(k) : s2 || "";
};
var taskStatusText = (s2) => s2 && TASK_STATUS_LABEL[s2] ? tr(TASK_STATUS_LABEL[s2]) : tr("ws.taskDirsStatusUnknown");
var nodeDisplayStatus = (n) => n && (n.displayStatus || n.status) || "";
var nodeStatusText = (s2) => {
  const k = s2 && (NODE_STATUS_LABEL[s2] || STATUS_LABEL[s2]);
  return k ? tr(k) : s2 || "";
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
var statusBadge = (s2) => h4("span", { className: "pl-sbadge " + statusTone(s2) }, statusText2(s2));
var statusCell = (s2) => h4("span", { className: "pl-pstatus " + (s2 || "") }, h4(StatusIcon, { status: s2, size: 16 }), statusText2(s2));
var PRIORITY_LABEL = ["pri.p0", "pri.p1", "pri.p2", "pri.p3", "pri.p4"];
var isPriority = (p) => p === 0 || p === 1 || p === 2 || p === 3 || p === 4;
var priorityLabel = (p) => isPriority(p) ? tr(PRIORITY_LABEL[Number(p)]) : "";
var priorityBadge = (p) => isPriority(p) ? `P${p}` : null;
var toMs = (v) => typeof v === "number" ? v : v instanceof Date ? v.getTime() : v ? Date.parse(v) : NaN;
var TIME_KEYS = { just_now: "time.just_now", minutes: "time.minutes_ago", hours: "time.hours_ago", yesterday: "time.yesterday_at", days: "time.days_ago", absolute: "time.absolute" };
var PLURAL_KEYS = { minutes: ["time.minutes_ago_one", "time.minutes_ago"], hours: ["time.hours_ago_one", "time.hours_ago"], days: ["time.days_ago_one", "time.days_ago"] };
var friendlyLabel = (f) => PLURAL_KEYS[f.kind] ? pluralText(f.amount ?? 0, tr(PLURAL_KEYS[f.kind][0]), tr(PLURAL_KEYS[f.kind][1])) : f.kind === "yesterday" ? tr(TIME_KEYS.yesterday, { clock: f.clock }) : tr(TIME_KEYS[f.kind] || TIME_KEYS.absolute, { t: f.absolute });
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
  const m = new Map((Array.isArray(agents) ? agents : []).map((a2) => [a2.id, a2]));
  for (const a2 of m.values()) if (String(a2.id).startsWith("shared:agent:") && a2.sourceId) m.set(`clone:agent:${a2.sourceId}`, a2);
  return m;
}
var nodeOwnerOf = (agents, n) => (n.assigneeAgentId ? agents.get(String(n.assigneeAgentId)) : null) || (n.assigneeName ? { name: String(n.assigneeName), displayName: String(n.assigneeName) } : null);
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
    const v = JSON.parse(String(raw));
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
var graphSessionKeyOf = sessionKeyOf;
var strListOf = (v) => Array.isArray(v) ? [...new Set(v.map((x2) => String(x2 ?? "").trim()).filter(Boolean))] : [];
var srcTagOf = (a2, scope) => scope === "global" || isShared(a2 && a2.id) ? tr("workflows.srcGlobal") : tr("workflows.srcOwn");
var normalizeModelName = (raw) => {
  const s2 = String(raw || ""), i = s2.lastIndexOf("|");
  return (i >= 0 ? s2.slice(i + 1).trim() : s2.trim()) || String(raw || "");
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
  const s2 = String(v || "");
  if (Array.isArray(catalogOrOptions)) {
    const o2 = catalogOrOptions.find((x2) => x2.value === s2);
    if (o2) return o2.label;
  }
  const slash = s2.indexOf("/"), colon = s2.indexOf(":"), i = slash > 0 ? slash : colon;
  const provider = i > 0 ? s2.slice(0, i) : "", id = i > 0 ? s2.slice(i + 1) : s2;
  for (const p of (Array.isArray(catalogOrOptions) ? void 0 : catalogOrOptions?.providers) || []) {
    if (provider && p.id !== provider) continue;
    const m = (p.models || []).find((x2) => x2.id === id);
    if (m) {
      const label = normalizeModelName(m.name || m.id);
      return label.replace(/^[^\p{L}\p{N}]+/u, "") || label;
    }
  }
  return id;
}
var TimeCell = ({ at: at2 }) => /* @__PURE__ */ import_react6.default.createElement("span", { className: "pl-time", title: timeTitle(at2) }, relativeTime(at2) || "—");
var StatusCell = ({ row, size }) => {
  const st2 = row.displayStatus || row.status, extra = row.displayStatus ? "" : taskStatusExtra(row);
  return /* @__PURE__ */ import_react6.default.createElement("span", { className: "pl-tt-status " + statusTone(st2) }, /* @__PURE__ */ import_react6.default.createElement(StatusIcon, { status: st2, size }), /* @__PURE__ */ import_react6.default.createElement("span", { className: "txt" }, row.displayStatus ? nodeStatusText(st2) : statusText2(st2), extra ? /* @__PURE__ */ import_react6.default.createElement("span", { className: "pl-status-extra" }, " · " + extra) : null));
};
var PriorityCell = ({ priority }) => {
  const k = priorityColorKey(priority), pri = priorityBadge(priority);
  return k && pri ? /* @__PURE__ */ import_react6.default.createElement("span", { className: "pl-pri " + k }, pri) : null;
};

// src/client/bridge/resource.tsx
var svc = (ctx, name) => (ctx && typeof ctx.get === "function" ? ctx.get(name) : null) || ctx?.[name] || null;
var dshFileUri = (absPath) => "dsh-resource://file/absolute/" + String(absPath || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
var openWorkspaceResource = (ctx, absPath) => {
  try {
    const sidebar = svc(ctx, "sidebarRight");
    if (!absPath || typeof sidebar?.openResource !== "function") return false;
    sidebar.openResource(dshFileUri(absPath));
    return true;
  } catch {
    return false;
  }
};
var openAgentSession = (ctx, sessionId) => {
  try {
    const uiWs = svc(ctx, "uiWorkspace");
    if (!sessionId || typeof uiWs?.openSession !== "function") return false;
    uiWs.openSession(sessionId);
    try {
      const sidebar = svc(ctx, "sidebarRight");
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
var FROZEN_PHASES = ["adjudicating", "submitting", "sending"];
var NO_SESSION = { ok: false, reason: "no-session" };
var REFUSED = { ok: false, reason: "refused" };
var ctxSvc = (ctx, name) => {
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
  const sessions = ctxSvc(ctx, "sessions") || ctx?.sessions || null, conversation = ctxSvc(ctx, "conversation") || null;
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
async function runTask(act, taskId, setToast = null, _ctx = null, _sessionId = null, _task = null) {
  const r = await act("task.run", { taskId }, null);
  if (!r.ok && /Unknown action/i.test(r.error || "")) return act("task.start", { taskId }, tr("toast.taskStartedFallback"));
  if (r.ok && setToast) setToast({ text: tr("toast.taskStarted") });
  return r;
}
var runTaskFromPanel = runTask;

// src/client/components/Modal.tsx
var import_react7 = __toESM(require_react(), 1);
var FOCUSABLE = 'input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])';
function useDialogFocus(panelRef, onClose, active = true) {
  (0, import_react7.useEffect)(() => {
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
  (0, import_react7.useEffect)(() => {
    const f = (e) => {
      if (e.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onEscape]);
  return null;
}
function useScopeRect(ref, scopeOf, hostSelector, enabled = true) {
  const [rect, setRect] = (0, import_react7.useState)(null);
  useResize(ref, () => setRect(scopeOf(ref.current)), [enabled], (el) => enabled ? [el, el.closest?.(hostSelector)] : []);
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
  const panelRef = (0, import_react7.useRef)(null), modalRef = (0, import_react7.useRef)(null);
  const rect = useScopeRect(modalRef, scopeRectOf, ".pl-root, .pl-ov-scope", !!scope);
  useDialogFocus(panelRef, onClose);
  (0, import_react7.useEffect)(() => {
    if (scope && rect && panelRef.current) try {
      (panelRef.current.querySelector(FOCUSABLE) || panelRef.current).focus();
    } catch {
    }
  }, [scope, rect]);
  return /* @__PURE__ */ import_react7.default.createElement("div", { ref: modalRef, className: "pl-modal" + (scope ? " pl-modal-scope" : ""), style: scope ? scopedStyle(rect) : void 0, onClick: onClose, role: "presentation" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-modal-panel" + (wide ? " pl-modal-wide" : ""), ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": label }, children));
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
  const [armed, setArmed] = (0, import_react7.useState)(false), ms = resetMs ?? timeoutMs ?? 3e3;
  (0, import_react7.useEffect)(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), ms);
    return () => clearTimeout(t);
  }, [armed, ms]);
  (0, import_react7.useEffect)(() => {
    if (disabled) setArmed(false);
  }, [disabled]);
  const tip = armed ? armedTitle || title : title;
  return /* @__PURE__ */ import_react7.default.createElement("button", { type, role, className: className + (armed ? armedClassName : ""), disabled, title: tip, "aria-label": ariaLabel || tip, onClick: (e) => {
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
  const [values, setValues] = (0, import_react7.useState)(() => Object.fromEntries(fields.map((f) => [f.key, f.value ?? (f.type === "select" ? f.options?.[0]?.value ?? "" : "")])));
  const [error, setError] = (0, import_react7.useState)(null);
  const submit = async () => {
    for (const f of fields) if (f.required && !String(values[f.key] ?? "").trim()) {
      setError(tr("validation.requiredField", { field: f.label }));
      return;
    }
    const res = await onSubmit(values);
    if (res && res.ok === false) setError(errText(res.error, res.code));
  };
  return /* @__PURE__ */ import_react7.default.createElement(Modal, { onClose, label: heading }, /* @__PURE__ */ import_react7.default.createElement("h2", null, heading), fields.map((f, i) => {
    const id = `pl-f-${f.key}-${i}`, props = { id, value: values[f.key], onChange: (e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value })) };
    return /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-field", key: f.key }, /* @__PURE__ */ import_react7.default.createElement("label", { htmlFor: id }, f.label), f.type === "select" ? /* @__PURE__ */ import_react7.default.createElement("select", { ...props, className: "pl-select" }, (f.options || []).map((o2) => /* @__PURE__ */ import_react7.default.createElement("option", { key: o2.value, value: o2.value }, o2.label))) : f.type === "textarea" ? /* @__PURE__ */ import_react7.default.createElement("textarea", { ...props, className: "pl-textarea", placeholder: f.placeholder || "" }) : /* @__PURE__ */ import_react7.default.createElement("input", { ...props, className: "pl-input", placeholder: f.placeholder || "" }));
  }), error ? /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-error", style: { marginBottom: 10 } }, error) : null, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-edit-actions" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "pl-button primary", disabled: busy, onClick: submit }, confirmText || tr("common.confirm"))));
}
function PromptEditorDialog({ title, original, value, onApply, onClose }) {
  const panelRef = (0, import_react7.useRef)(null), inputRef = (0, import_react7.useRef)(null);
  const maskRef = (0, import_react7.useRef)(null), backdropRef = (0, import_react7.useRef)(null);
  const [draft, setDraft] = (0, import_react7.useState)(value);
  const rect = useScopeRect(maskRef, promptScopeRect, ".pl-root, .pl-ov-scope, .pl-modal-scope, .pl-wf-editor.fs");
  useDialogFocus(panelRef, onClose);
  const applyNow = () => {
    onApply(draft);
    onClose();
  };
  const diff = (0, import_react7.useMemo)(() => diffLines(original, draft), [original, draft]);
  const syncBackdrop = (e) => {
    if (backdropRef.current) backdropRef.current.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`;
  };
  return /* @__PURE__ */ import_react7.default.createElement("div", { ref: maskRef, className: "pl-pe-mask", style: scopedStyle(rect), onClick: onClose, role: "presentation" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-panel", ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": title }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-head" }, /* @__PURE__ */ import_react7.default.createElement("h2", null, title), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-head-acts" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "pl-muted pl-mono pl-pe-diffstat" }, tr("prompt.diffSummary", { added: diff.added, removed: diff.removed })), /* @__PURE__ */ import_react7.default.createElement("span", { className: "pl-muted pl-mono" }, tr("prompt.chars", { used: [...draft].length })), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "pl-button primary", onClick: applyNow }, tr("prompt.apply")))), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-body" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-pane" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-pane-head" }, tr("prompt.original")), String(original ?? "").trim() === "" ? /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-empty pl-muted" }, tr("canvas.noPrompt")) : /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-rawlane" }, diff.left.map((line, i) => /* @__PURE__ */ import_react7.default.createElement("div", { key: i, className: "pl-diff-row" + (line.kind === "del" ? " del" : "") }, line.text)))), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-pane" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-pane-head" }, tr("prompt.editing")), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-edit" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-lines", "aria-hidden": "true" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pe-lines-inner", ref: backdropRef }, diff.right.map((line, i) => /* @__PURE__ */ import_react7.default.createElement("div", { key: i, className: "pl-diff-row" + (line.kind === "add" ? " add" : "") })))), /* @__PURE__ */ import_react7.default.createElement(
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
  const [snapshot, setSnapshot] = (0, import_react7.useState)(null), slotId = (0, import_react7.useRef)(null);
  if (slotId.current == null) slotId.current = nextOverlayKey();
  const editLabel = ariaLabel || tr("common.edit");
  const html2 = (0, import_react7.useMemo)(() => String(value ?? "").trim() === "" ? "" : renderMarkdown(value), [value]);
  return /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pf" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pf-preview", style: { height: height || 140 } }, html2 === "" ? /* @__PURE__ */ import_react7.default.createElement("span", { className: "pl-muted" }, tr("canvas.noPrompt")) : /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-md", dangerouslySetInnerHTML: { __html: html2 } })), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-pf-bar" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "pl-muted pl-mono" }, tr("prompt.chars", { used: [...value ?? ""].length })), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "pl-button", disabled, "aria-label": editLabel, onClick: () => setSnapshot(value ?? "") }, tr("common.edit"))), /* @__PURE__ */ import_react7.default.createElement(OverlaySlot, { id: slotId.current }, snapshot != null ? /* @__PURE__ */ import_react7.default.createElement(PromptEditorDialog, { title: editLabel, original: snapshot, value: snapshot, onApply: onChange, onClose: () => setSnapshot(null) }) : null));
}
function TemplateModal({ label, desc, footer, onClose, children }) {
  return /* @__PURE__ */ import_react7.default.createElement(Modal, { onClose, label, scope: true, wide: true }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-modal-col" }, /* @__PURE__ */ import_react7.default.createElement("h2", null, label), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-modal-body" }, desc ? /* @__PURE__ */ import_react7.default.createElement("p", { className: "pl-ws-desc", style: { marginTop: 0 } }, desc) : null, children), /* @__PURE__ */ import_react7.default.createElement("div", { className: "pl-modal-actions" }, footer)));
}

// src/client/features/tasks/TasksView.tsx
var import_react17 = __toESM(require_react(), 1);

// src/client/components/ColumnOrderEditor.tsx
var import_react8 = __toESM(require_react(), 1);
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
  const [order, setOrder] = (0, import_react8.useState)(() => columns.map(asColumn));
  const [dragId, setDragId] = (0, import_react8.useState)(null), [overId, setOverId] = (0, import_react8.useState)(null), [error, setError] = (0, import_react8.useState)(false);
  (0, import_react8.useEffect)(() => {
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
    return /* @__PURE__ */ import_react8.default.createElement(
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
      /* @__PURE__ */ import_react8.default.createElement("input", { type: "checkbox", id: prefix + id, checked: shown, disabled: required, onChange: () => toggle(id) }),
      /* @__PURE__ */ import_react8.default.createElement("label", { htmlFor: prefix + id, title: required ? tr("tasks.colRequired") : "" }, label),
      inline && required ? /* @__PURE__ */ import_react8.default.createElement("span", { className: "req" }, tr("ws.colRequiredTag")) : null,
      /* @__PURE__ */ import_react8.default.createElement(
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
  const err = error ? /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-colpop-err" }, tr("tasks.colSaveFailed")) : null;
  if (!inline) return /* @__PURE__ */ import_react8.default.createElement(import_react8.default.Fragment, null, items, err);
  return /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-ws-colwrap" }, /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-ws-collist", role: "list", "aria-label": tr("ws.columnsTitle") }, items), err);
}
function ColumnPicker({ columns, onApply, onClose }) {
  const boxRef = (0, import_react8.useRef)(null), [offset, setOffset] = (0, import_react8.useState)(null);
  (0, import_react8.useLayoutEffect)(() => {
    const box = boxRef.current, wrap = box?.parentElement, root = box?.closest(".pl-root");
    if (!box || !wrap || !root) return;
    const w = box.getBoundingClientRect().width || 252, wrapR = wrap.getBoundingClientRect(), rootR = root.getBoundingClientRect();
    setOffset(Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8)) - (wrapR.left - rootR.left));
  }, []);
  useOutsideClose(boxRef, onClose, { event: "pointerdown", capture: true, ignore: (t) => Boolean(boxRef.current?.contains(t) || t?.closest?.(".pl-coltoggle")) });
  return /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-colpop", ref: boxRef, role: "dialog", "aria-label": tr("tasks.colDialogTitle"), style: offset === null ? { visibility: "hidden", right: 0 } : { left: `${offset}px` } }, /* @__PURE__ */ import_react8.default.createElement("div", { className: "pl-colpop-head" }, /* @__PURE__ */ import_react8.default.createElement("span", null, tr("tasks.colDialogTitle")), /* @__PURE__ */ import_react8.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react8.default.createElement("span", null, tr("tasks.colDragHint"))), /* @__PURE__ */ import_react8.default.createElement(ColumnOrderList, { columns, onApply, variant: "popover" }));
}

// src/client/store/panel-context.tsx
var import_react9 = __toESM(require_react(), 1);
var PanelContext = null;
var panelCtx = () => PanelContext ||= (0, import_react9.createContext)(null);
var usePanel = () => (0, import_react9.useContext)(panelCtx());
function PanelProvider({ value, children }) {
  const Ctx = panelCtx();
  return /* @__PURE__ */ import_react9.default.createElement(Ctx.Provider, { value }, children);
}
function useAsyncAction(initialBusy = false) {
  const [busy, setBusy] = (0, import_react9.useState)(initialBusy), [error, setError] = (0, import_react9.useState)(null);
  const run = (0, import_react9.useCallback)(async (fn2, onError) => {
    setBusy(true);
    setError(null);
    try {
      return await fn2();
    } catch (e) {
      onError?.(e);
      setError(errText(e));
      return null;
    } finally {
      setBusy(false);
    }
  }, []);
  const send = (0, import_react9.useCallback)(async (scope, type, payload, sessionId, onFail) => {
    return run(async () => {
      const r = await postAction(scope, type, payload, sessionId);
      if (!r.ok) onFail?.(r);
      return r;
    });
  }, [run]);
  return { busy, error, setError, setBusy, run, send };
}

// src/client/features/agents/AgentTree.tsx
var import_react10 = __toESM(require_react(), 1);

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
var normalizeTreeTab = (v) => v === "solo" ? "solo" : "tasks";
var readTreeTab = (prefs) => normalizeTreeTab(prefs && typeof prefs === "object" ? prefs.tab : void 0);
var readOpenTaskId = (prefs) => {
  const raw = prefs && typeof prefs === "object" ? prefs.tasks : void 0;
  if (!Array.isArray(raw)) return null;
  const first = raw[0];
  return typeof first === "string" && first ? first : null;
};
var toggleOpenTaskId = (current, id) => {
  const key = String(id ?? "");
  return !key ? current : current === key ? null : key;
};
function scopedTreeGroups(roots, scope, opts = {}) {
  const byTask = /* @__PURE__ */ new Map();
  for (const r of Array.isArray(roots) ? roots : []) {
    const id = String(r?.taskId ?? "");
    if (!id) continue;
    const list = byTask.get(id);
    if (list) list.push(r);
    else byTask.set(id, [r]);
  }
  const showArchived = opts.showArchived === true, seen = /* @__PURE__ */ new Set();
  const groups = [];
  for (const g of Array.isArray(scope) ? scope : []) {
    const ids = [];
    for (const raw of Array.isArray(g?.taskIds) ? g.taskIds : []) {
      const id = String(raw);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    const picked = [];
    for (const id of ids) for (const r of byTask.get(id) || []) picked.push(r);
    groups.push({
      graphId: String(g?.graphId ?? ""),
      graphName: String(g?.graphName ?? ""),
      taskIds: ids,
      taskCount: ids.length,
      roots: pruneArchivedRows(picked, showArchived)
    });
  }
  return groups;
}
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
    list.sort((a2, b2) => {
      const ta = String(pick2(a2.node).title ?? "").trim(), tb = String(pick2(b2.node).title ?? "").trim();
      if (!ta || !tb) return ta === tb ? a2.i - b2.i : ta ? -1 : 1;
      return collate.compare(ta, tb) || a2.i - b2.i;
    });
  } else {
    list.sort((a2, b2) => {
      const la = num(pick2(a2.node).lastActive), lb = num(pick2(b2.node).lastActive);
      if (!la || !lb) return la === lb ? a2.i - b2.i : la ? -1 : 1;
      return lb - la || a2.i - b2.i;
    });
  }
  return list.map((x2) => x2.node);
}
var DEFAULT_TREE_TAB_PREFS = { showArchived: false, showClosed: false, collapsed: [], sort: "recent" };
var normalizeTreeCollapsed = (v) => {
  if (!Array.isArray(v)) return [];
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const raw of v) {
    if (typeof raw !== "string" || !raw || seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
  }
  return out;
};
var readTabSection = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o2 = raw;
  return {
    showArchived: normalizeTreeShowArchived(o2.showArchived),
    showClosed: normalizeTreeShowClosed(o2.showClosed),
    collapsed: normalizeTreeCollapsed(o2.collapsed),
    sort: normalizeTreeSort(o2.sort)
  };
};
function readTreeTabPrefs(prefs, tab) {
  const root = prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs : {};
  const scoped = readTabSection(root[tab]);
  if (scoped) return scoped;
  if (tab === "tasks") {
    const legacy = readTabSection(root);
    if (legacy) return legacy;
  }
  return { ...DEFAULT_TREE_TAB_PREFS, collapsed: [] };
}
function readTreePrefs(prefs) {
  return { tab: readTreeTab(prefs), tasks: readTreeTabPrefs(prefs, "tasks"), solo: readTreeTabPrefs(prefs, "solo") };
}
var childCountOf = (row) => {
  const kids = row?.children;
  return Array.isArray(kids) ? kids.length : 0;
};
var nodeNamesOf = (row) => {
  const r = row;
  const raw = Array.isArray(r?.nodeNames) ? r.nodeNames : r?.nodeName ? [r.nodeName] : [];
  return raw.map((x2) => String(x2 ?? "").trim()).filter(Boolean);
};
function nodeNamesText(names, t) {
  const clean = names.map((x2) => String(x2 ?? "").trim()).filter(Boolean);
  if (!clean.length) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return t("agents.tree.nodePair", { a: clean[0], b: clean[1] });
  return t("agents.tree.moreNodes", { a: clean[0], b: clean[1], n: clean.length });
}
function treeRowSubline(row, when, t) {
  const r = row;
  if (!r) return "";
  if (r.soloGroup) return t("agents.tree.chatCount", { n: childCountOf(r) });
  const time = when || t("agents.tree.noActivity");
  if (r.chat) return `${t("agents.tree.chatTag")} · ${time}`;
  const parts2 = [];
  if (Number(r.depth || 0) === 0) {
    if (r.taskDisplayId) parts2.push(String(r.taskDisplayId));
    if (r.taskTitle) parts2.push(String(r.taskTitle));
  } else {
    const names = nodeNamesOf(r);
    if (names.length) parts2.push(nodeNamesText(names, t));
  }
  parts2.push(time);
  return parts2.join(" · ");
}
function soloAgentGroups(chats, statuses, opts = {}) {
  const sort = opts.sort || "recent";
  const visible = visibleChatRoots(chatTreeRoots(chats, statuses), { showClosed: opts.showClosed === true, showArchived: opts.showArchived === true });
  const buckets = /* @__PURE__ */ new Map();
  for (const chat of visible) {
    const ref = String(chat?.agentRef || "");
    const name = String(chat?.agentName || chat?.name || "");
    const gk = ref || name || String(chat?.key || "agent");
    let g = buckets.get(gk);
    if (!g) {
      g = { key: `agent-${gk}`, name, ref: ref || null, seed: chat?.avatarSeed, color: chat?.avatarColor, chats: [], last: 0 };
      buckets.set(gk, g);
    }
    if (!g.seed && chat?.avatarSeed) g.seed = chat.avatarSeed;
    if (!g.color && chat?.avatarColor) g.color = chat.avatarColor;
    g.chats.push(chat);
    g.last = Math.max(g.last, Number(chat?.lastActive) || 0);
  }
  const groups = [...buckets.values()].map((g) => {
    const children = sortTreeRoots(g.chats, sort, (c) => ({ title: c.label || c.name || c.agentName, lastActive: c.lastActive })).map((c) => ({ ...c, depth: 1 }));
    return {
      key: g.key,
      soloGroup: true,
      agentGroup: true,
      chat: false,
      agentRef: g.ref,
      ref: g.ref,
      name: g.name,
      label: g.name,
      agentName: g.name,
      avatarSeed: g.seed || g.name,
      avatarColor: g.color || null,
      state: null,
      status: null,
      lastActive: g.last || null,
      archivedAt: null,
      taskId: null,
      taskTitle: null,
      taskClosed: false,
      agentRole: null,
      children,
      depth: 0
    };
  });
  return sortTreeRoots(groups, sort, (g) => ({ title: g.label || g.name, lastActive: g.lastActive }));
}

// src/client/features/agents/AgentTree.tsx
var menuSeq = 0;
function TreeMenu({ label, icon, value, items, onPick, checkItems }) {
  const [open, setOpen] = (0, import_react10.useState)(false);
  const wrapRef = (0, import_react10.useRef)(null);
  const [panelId] = (0, import_react10.useState)(() => "pl-tree-menu-" + ++menuSeq);
  useOutsideClose(wrapRef, () => setOpen(false), { active: open, event: "pointerdown", capture: true });
  return /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-dd", ref: wrapRef }, /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-button pl-icon-btn pl-tree-dd-btn" + (open ? " open" : ""), "aria-haspopup": "true", "aria-expanded": open, "aria-controls": panelId, "aria-label": label, title: label, onClick: () => setOpen((v) => !v) }, icon), open ? /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-dd-pop", id: panelId, role: "listbox", "aria-label": label }, items.map((it2) => /* @__PURE__ */ import_react10.default.createElement("button", { key: it2.key, type: "button", role: "option", "aria-selected": it2.key === value, className: "pl-tree-dd-opt" + (it2.key === value ? " on" : ""), onClick: () => {
    onPick(it2.key);
    setOpen(false);
  } }, /* @__PURE__ */ import_react10.default.createElement("span", { className: "txt" }, it2.text), /* @__PURE__ */ import_react10.default.createElement("span", { className: "chk" }))), (checkItems || []).map((c) => /* @__PURE__ */ import_react10.default.createElement("button", { key: c.text, type: "button", role: "checkbox", "aria-checked": c.checked, className: "pl-tree-dd-opt pl-tree-dd-check" + (c.checked ? " on" : ""), onClick: () => c.onToggle() }, /* @__PURE__ */ import_react10.default.createElement("span", { className: "txt" }, c.text), /* @__PURE__ */ import_react10.default.createElement("span", { className: "chk" })))) : null, open ? /* @__PURE__ */ import_react10.default.createElement(EscapeCatch, { onEscape: () => setOpen(false) }) : null);
}
var TREE_STATE_LABEL = SESSION_STATUS_LABEL;
var SORT_LABEL = { recent: "agents.tree.sort.recent", title: "agents.tree.sort.title" };
var treeStateOf = (t) => SESSION_STATUSES.includes(t.state) ? t.state : t.status === "running" ? "running" : "idle";
var treeSortPick = (n) => ({ title: n.label || n.taskTitle, lastActive: n.lastActive });
function AgentTree({ treeData, agents, instances, tasks, chats, scope, onOpen, hideTitle, sessionId, setToast }) {
  void agents;
  const instBySession = new Map((instances || []).map((i) => [String(i.id), i]));
  const ui0 = (0, import_react10.useRef)(null);
  if (ui0.current === null) ui0.current = loadTreeUi();
  const [tab, setTab] = (0, import_react10.useState)(() => readTreePrefs(ui0.current).tab);
  const [tabPrefs, setTabPrefs] = (0, import_react10.useState)(() => {
    const p = readTreePrefs(ui0.current);
    return { tasks: p.tasks, solo: p.solo };
  });
  const tasksPrefs = tabPrefs.tasks, soloPrefs = tabPrefs.solo;
  const collapsedSet = new Set(tabPrefs[tab].collapsed);
  const [pop, setPop] = (0, import_react10.useState)(null);
  const [pendingId, setPendingId] = (0, import_react10.useState)(null);
  const { error: actionError, setError: setActionError, run } = useAsyncAction();
  const popTimer = (0, import_react10.useRef)(null);
  (0, import_react10.useEffect)(() => {
    saveTreeUi({ tab, tasks: tabPrefs.tasks, solo: tabPrefs.solo });
  }, [tab, tabPrefs]);
  (0, import_react10.useEffect)(() => () => clearTimeout(popTimer.current), []);
  const patchTab = (patch) => setTabPrefs((prev) => ({ ...prev, [tab]: { ...prev[tab], ...patch } }));
  const toggle = (key) => setTabPrefs((prev) => {
    const p = prev[tab], next = new Set(p.collapsed);
    next.has(key) ? next.delete(key) : next.add(key);
    return { ...prev, [tab]: { ...p, collapsed: [...next] } };
  });
  const nested = Array.isArray(treeData) ? treeData : [];
  const taskById = new Map((Array.isArray(tasks) ? tasks : []).map((t) => [String(t?.id), t]));
  const scopeGroups = Array.isArray(scope) ? scope : null;
  const taskGroups = scopeGroups ? scopedTreeGroups(nested, scopeGroups, { showArchived: tasksPrefs.showArchived }) : [];
  const visibleTaskGroups = taskGroups.filter((g) => g.roots.length > 0);
  const fallbackRoots = scopeGroups ? [] : sortTreeRoots(visibleTreeRoots(nested, { showClosed: tasksPrefs.showClosed, showArchived: tasksPrefs.showArchived, taskById }), tasksPrefs.sort, treeSortPick);
  const taskRootCount = scopeGroups ? visibleTaskGroups.reduce((n, g) => n + g.roots.length, 0) : fallbackRoots.length;
  const hiddenByArchiveTasks = !tasksPrefs.showArchived && (scopeGroups ? scopedTreeGroups(nested, scopeGroups, { showArchived: true }).reduce((n, g) => n + g.roots.length, 0) > 0 && taskRootCount === 0 : hasArchivedRows(nested));
  const allChatRoots = chatTreeRoots(chats, SESSION_STATUSES);
  const soloGroups = soloAgentGroups(chats, SESSION_STATUSES, { showClosed: soloPrefs.showClosed, showArchived: soloPrefs.showArchived, sort: soloPrefs.sort });
  const soloCount = soloGroups.reduce((n, g) => n + childCountOf(g), 0);
  const hiddenChatsByArchive = !soloPrefs.showArchived && hasArchivedRows(allChatRoots);
  const toggleArchived = async (t) => {
    const id = String(t.sessionRowId || "");
    if (!id || pendingId) return;
    setPendingId(id);
    const r = await run(() => postAction("workspace", isArchived(t) ? "agent.session.unarchive" : "agent.session.archive", { id }, sessionId));
    setPendingId(null);
    if (r && !r.ok) {
      const msg = errText(r.error, r.code);
      setActionError(msg);
      if (typeof setToast === "function") setToast({ text: msg, kind: "error" });
    }
  };
  const shownRoots = tab === "tasks" ? scopeGroups ? visibleTaskGroups.flatMap((g) => g.roots) : fallbackRoots : soloGroups;
  const collapseAll = () => {
    const keys = shownRoots.flatMap((n) => (n.children || []).length ? [String(n.key || n.sessionId)] : []);
    setTabPrefs((prev) => ({ ...prev, [tab]: { ...prev[tab], collapsed: keys } }));
  };
  const renderRow = (t) => {
    const short = String(t.sessionId || "").replace(/^session-/, "").slice(0, 8), kids = t.children || [], hasKids = kids.length > 0, open = !collapsedSet.has(String(t.key));
    const name = t.label || t.name || short || t.key, when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : "";
    const state = treeStateOf(t), stateWord = tr(TREE_STATE_LABEL[state]);
    const sess = t.sessionRowId ? instBySession.get(String(t.sessionRowId)) : null;
    const archived = isArchived(t), canArchive = Boolean(t.sessionRowId) && ["L1", "L2", "solo"].includes(String(t.role || (t.chat ? "solo" : "")));
    const isGroup = Boolean(t.soloGroup), subline = treeRowSubline(t, when, tr);
    const avatarAgent = { name, avatarSeed: t.avatarSeed || t.name || t.sessionId || t.key, avatarColor: t.avatarColor };
    const toggleLabel = `${tr(open ? "agents.tree.collapse" : "agents.tree.expand")} ${name}`;
    const openRow = () => {
      if (isGroup) {
        toggle(String(t.key));
        return;
      }
      if (onOpen && t.sessionId) onOpen(t.sessionId);
    };
    return /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-item", key: t.key }, /* @__PURE__ */ import_react10.default.createElement(
      "div",
      {
        className: "pl-tree-row" + (archived ? " is-archived" : "") + (isGroup ? " is-agent-group" : ""),
        role: "button",
        tabIndex: 0,
        ...isGroup ? { "aria-expanded": open } : {},
        "aria-label": isGroup ? toggleLabel : tr("agents.openChat", { name }),
        onClick: openRow,
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openRow();
          }
        },
        onPointerEnter: () => {
          if (isGroup) return;
          clearTimeout(popTimer.current);
          popTimer.current = setTimeout(() => setPop(t.key), 400);
        },
        onPointerLeave: () => {
          if (isGroup) return;
          clearTimeout(popTimer.current);
          setPop(null);
        }
      },
      hasKids ? /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-tree-avatar-btn", "aria-expanded": open, "aria-label": toggleLabel, title: toggleLabel, onClick: (e) => {
        e.stopPropagation();
        toggle(String(t.key));
      }, onKeyDown: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react10.default.createElement(Avatar, { agent: avatarAgent, size: 28 }), /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-badge" + (open ? " open" : ""), role: "img", "aria-label": open ? tr("agents.tree.badgeExpanded") : tr("agents.tree.badgeCount", { n: kids.length }) }, open ? /* @__PURE__ */ import_react10.default.createElement("svg", { viewBox: "0 0 12 12", "aria-hidden": "true", focusable: "false" }, /* @__PURE__ */ import_react10.default.createElement("path", { d: "M2.5 4.5 6 8l3.5-3.5", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" })) : kids.length)) : /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-tree-avatar-btn", "aria-label": tr("agents.openChat", { name }), title: tr("agents.openChat", { name }), onClick: (e) => {
        e.stopPropagation();
        openRow();
      }, onKeyDown: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react10.default.createElement(Avatar, { agent: avatarAgent, size: 28 })),
      /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-main" }, /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-line1" }, /* @__PURE__ */ import_react10.default.createElement("span", { className: "n", title: name }, name), sess?.sessionName ? /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-sessn", title: sess.sessionName }, sess.sessionName) : null), /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-line2", title: subline }, subline || "—")),
      !isGroup ? /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-right" }, canArchive ? /* @__PURE__ */ import_react10.default.createElement(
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
        archived ? /* @__PURE__ */ import_react10.default.createElement(UnarchiveIcon, null) : /* @__PURE__ */ import_react10.default.createElement(ArchiveIcon, null)
      ) : null, /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-state", title: stateWord }, /* @__PURE__ */ import_react10.default.createElement(StatusIcon, { status: state, size: 22, label: stateWord }), /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-state-txt" }, stateWord))) : null
    ), pop === t.key && !isGroup ? /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-pop", role: "tooltip" }, archived ? /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-pop-archived" }, tr("agents.tree.archivedBadge")) : null, /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.f.status")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, stateWord), t.chat ? /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popKind")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, tr("agents.tree.chatTag")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popSession")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, name), /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popAgent")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, t.agentName || "—")) : /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popRole")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, t.agentRole || "—"), /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popInstance")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, t.sessionRowId || t.sessionIdRef || "—"), t.depth === 0 ? /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popTask")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, t.taskTitle || "—")) : null, t.depth >= 1 ? /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popNode")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, nodeNamesText(nodeNamesOf(t), tr) || "—")) : null), /* @__PURE__ */ import_react10.default.createElement("span", { className: "k" }, tr("agents.tree.popLastActive")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "v" }, when || tr("agents.tree.noActivity"))) : null);
  };
  const renderTree = (node) => [renderRow(node), ...collapsedSet.has(String(node.key)) ? [] : [/* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-kids", key: node.key + "-kids" }, (node.children || []).flatMap(renderTree))]];
  const emptyBox = (titleKey, hintKey) => /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-empty" }, /* @__PURE__ */ import_react10.default.createElement("strong", null, tr(titleKey)), hintKey ? /* @__PURE__ */ import_react10.default.createElement("span", null, tr(hintKey)) : null);
  const renderRoots = (roots) => roots.map((root) => /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-group", key: root.key }, renderTree(root)));
  const renderSoloGroup = (group) => /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-solo-group", key: group.key }, renderRow(group), /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-wf-sep", role: "separator" }), collapsedSet.has(String(group.key)) ? null : /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-kids" }, (group.children || []).flatMap(renderTree)));
  const tasksBody = () => {
    if (scopeGroups) {
      if (!scopeGroups.length) return emptyBox("agents.tree.scopeEmpty");
      if (!visibleTaskGroups.length) return hiddenByArchiveTasks ? emptyBox("agents.tree.archivedEmpty", "agents.tree.archivedEmptyHint") : emptyBox("agents.tree.scopeEmpty");
      return visibleTaskGroups.map((g) => /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-wf-group", key: g.graphId || g.graphName }, /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-wf-head" }, /* @__PURE__ */ import_react10.default.createElement("strong", { title: g.graphName }, g.graphName), /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-wf-count" }, tr("agents.tree.groupTasks", { n: g.taskCount }))), /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-wf-sep", role: "separator" }), renderRoots(g.roots)));
    }
    if (!fallbackRoots.length) return hiddenByArchiveTasks ? emptyBox("agents.tree.archivedEmpty", "agents.tree.archivedEmptyHint") : nested.length ? emptyBox("agents.tree.f.empty", "agents.tree.f.emptyHint") : emptyBox("empty.tree", "empty.treeHint");
    return renderRoots(fallbackRoots);
  };
  const soloBody = () => {
    if (!soloGroups.length) {
      if (!allChatRoots.length) return emptyBox("empty.tree", "empty.treeHint");
      if (hiddenChatsByArchive) return emptyBox("agents.tree.archivedEmpty", "agents.tree.archivedEmptyHint");
      return emptyBox("agents.tree.f.empty", "agents.tree.f.emptyHint");
    }
    return soloGroups.map(renderSoloGroup);
  };
  const filterBar = tab === "tasks" ? /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement(
    TreeMenu,
    {
      label: tr("agents.tree.f.btn"),
      icon: /* @__PURE__ */ import_react10.default.createElement(FunnelIcon, null),
      value: "",
      onPick: () => {
      },
      items: [],
      checkItems: [{ text: tr("agents.tree.f.showArchived"), checked: tasksPrefs.showArchived, onToggle: () => patchTab({ showArchived: !tasksPrefs.showArchived }) }]
    }
  ), /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-button pl-icon-btn", title: tr("common.collapseAll"), "aria-label": tr("common.collapseAll"), onClick: collapseAll }, /* @__PURE__ */ import_react10.default.createElement(ChevronsIcon, { up: true, size: 13 }))) : /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement(
    TreeMenu,
    {
      label: tr("agents.tree.sort.btn"),
      icon: /* @__PURE__ */ import_react10.default.createElement(SortIcon, null),
      value: soloPrefs.sort,
      onPick: (k) => patchTab({ sort: normalizeTreeSort(k) }),
      items: TREE_SORTS.map((k) => ({ key: k, text: tr(SORT_LABEL[k]) }))
    }
  ), /* @__PURE__ */ import_react10.default.createElement(
    TreeMenu,
    {
      label: tr("agents.tree.f.btn"),
      icon: /* @__PURE__ */ import_react10.default.createElement(FunnelIcon, null),
      value: "",
      onPick: () => {
      },
      items: [],
      checkItems: [
        { text: tr("agents.tree.f.showClosed"), checked: soloPrefs.showClosed, onToggle: () => patchTab({ showClosed: !soloPrefs.showClosed }) },
        { text: tr("agents.tree.f.showArchived"), checked: soloPrefs.showArchived, onToggle: () => patchTab({ showArchived: !soloPrefs.showArchived }) }
      ]
    }
  ), /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", className: "pl-button pl-icon-btn", title: tr("common.collapseAll"), "aria-label": tr("common.collapseAll"), onClick: collapseAll }, /* @__PURE__ */ import_react10.default.createElement(ChevronsIcon, { up: true, size: 13 })));
  return /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree" }, hideTitle ? null : /* @__PURE__ */ import_react10.default.createElement("h4", null, tr("agents.tree.title")), /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-tabs", role: "tablist", "aria-label": tr("agents.tree.title") }, /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", role: "tab", "aria-selected": tab === "tasks", className: "pl-tree-tab" + (tab === "tasks" ? " on" : ""), onClick: () => setTab("tasks") }, /* @__PURE__ */ import_react10.default.createElement("span", null, tr("agents.tree.tab.tasks")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-tab-count" }, taskRootCount)), /* @__PURE__ */ import_react10.default.createElement("button", { type: "button", role: "tab", "aria-selected": tab === "solo", className: "pl-tree-tab" + (tab === "solo" ? " on" : ""), onClick: () => setTab("solo") }, /* @__PURE__ */ import_react10.default.createElement("span", null, tr("agents.tree.tab.solo")), /* @__PURE__ */ import_react10.default.createElement("span", { className: "pl-tree-tab-count" }, soloCount))), /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-tree-filters" }, filterBar), actionError ? /* @__PURE__ */ import_react10.default.createElement("div", { className: "pl-error pl-tree-error", role: "alert" }, actionError) : null, tab === "tasks" ? tasksBody() : soloBody());
}

// src/client/components/FlowCanvasCore.tsx
var import_react11 = __toESM(require_react(), 1);

// src/client/lib/canvas-math.ts
var FIT_MIN_SCALE = 0.35;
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
        const a2 = level.get(e.fromKey), b2 = level.get(e.toKey);
        if (a2 == null || a2 >= nodes.length) continue;
        if (onlyUnplaced ? b2 == null : b2 == null || b2 < a2 + 1) {
          level.set(e.toKey, a2 + 1);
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
  return nodes.map((n, i) => ({ n, i, l: Number(lv.get(n.key)) || 0 })).sort((a2, b2) => a2.l - b2.l || a2.i - b2.i);
};
var wfRows = (nodes, edges) => new Map(ordered(nodes, edges).map(({ n }, row) => [n.key, row]));
function wfReworkBulge(rows, edges, fromKey, toKey) {
  const all = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const spanOf = (a2, b2) => Math.abs((rows.get(a2) ?? 0) - (rows.get(b2) ?? 0));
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
    const s2 = wfSizeOf(n.nodeRole);
    const y2 = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s2.w) / 2), y: y2 });
    bottom = Math.max(bottom, y2 + s2.h);
  });
  return { pos, width, height: bottom + 34 };
}
function wfNormalizeCoords(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map((n) => wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...pos.get(n.key) || { x: 40, y: 40 } });
  const clash = (a2, b2) => {
    const sa = wfSizeOf(a2.nodeRole), sb = wfSizeOf(b2.nodeRole);
    return a2.x < b2.x + sb.w + 10 && b2.x < a2.x + sa.w + 10 && a2.y < b2.y + sb.h + 10 && b2.y < a2.y + sa.h + 10;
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
var wfAxisX = (nodes, edges) => Math.round((wfLayout(nodes, edges).width - wfSizeOf("normal").w) / 2);
function wfPlace(nodes, edges) {
  const { pos } = wfLayout(nodes, edges);
  return nodes.map((n) => wfHasPos(n) ? { ...n, x: Number(n.x), y: Number(n.y) } : { ...n, ...pos.get(n.key) || { x: 40, y: 40 } });
}
function wfEdgePath(a2, b2, kind, bulge) {
  const sa = wfSizeOf(a2.nodeRole), sb = wfSizeOf(b2.nodeRole);
  if (kind === "rework") {
    const x12 = a2.x + sa.w, y12 = a2.y + sa.h / 2, x22 = b2.x + sb.w, y22 = b2.y + sb.h / 2;
    const mid = Math.max(x12, x22) + (bulge || 44);
    return { d: `M${x12},${y12} C${mid},${y12} ${mid},${y22} ${x22},${y22}`, lx: mid - 8, ly: (y12 + y22) / 2 - 6 };
  }
  const x1 = a2.x + sa.w / 2, y1 = a2.y + sa.h, x2 = b2.x + sb.w / 2, y2 = b2.y, my = (y1 + y2) / 2;
  return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, lx: (x1 + x2) / 2, ly: my };
}
function fitCenter(containerW, containerH, contentW, contentH, minScale = FIT_MIN_SCALE) {
  const cw = Math.max(1, Number(contentW) || 1), ch = Math.max(1, Number(contentH) || 1);
  const aw = Math.max(0, Number(containerW) || 0), ah = Math.max(0, Number(containerH) || 0);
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
        const s2 = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x2), y: Math.round(y2 + (levelH - s2.h) / 2) });
        x2 += s2.w + ROW_GAP;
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
        const s2 = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x2 + (colW - s2.w) / 2), y: y2 });
        y2 += s2.h + ROW_GAP;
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
function edgePath(a2, b2, kind, bulge) {
  const sa = sizeOf(a2.role), sb = sizeOf(b2.role);
  if (kind !== "rework") return { d: `M${a2.x + sa.w / 2},${a2.y + sa.h} L${b2.x + sb.w / 2},${b2.y}`, labelX: 0, labelY: 0 };
  const x1 = a2.x + sa.w, y1 = a2.y + sa.h / 2, x2 = b2.x + sb.w, y2 = b2.y + sb.h / 2, mid = Math.max(x1, x2) + (bulge || 46);
  return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, labelX: mid + 2, labelY: (y1 + y2) / 2 };
}
var canvasSize = (layout) => layout.reduce((a2, p) => {
  const s2 = sizeOf(p.role);
  return { w: Math.max(a2.w, p.x + s2.w + 40), h: Math.max(a2.h, p.y + s2.h + 30) };
}, { w: 320, h: 220 });
function CanvasArrows({ arrow, loop, width = 6 }) {
  const marker = { viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: width, markerHeight: width, orient: "auto-start-reverse" };
  return /* @__PURE__ */ import_react11.default.createElement("defs", null, /* @__PURE__ */ import_react11.default.createElement("marker", { id: arrow, ...marker }, /* @__PURE__ */ import_react11.default.createElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-label-secondary)" })), /* @__PURE__ */ import_react11.default.createElement("marker", { id: loop, ...marker }, /* @__PURE__ */ import_react11.default.createElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-state-warn-primary)" })));
}
function CanvasEdgeLayer({ wires }) {
  return /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, wires.map((w) => /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, { key: w.key }, /* @__PURE__ */ import_react11.default.createElement("path", { className: w.className, d: w.d, markerEnd: w.markerEnd }), w.hit ? /* @__PURE__ */ import_react11.default.createElement("path", { className: "hit", d: w.d, onClick: w.hit }) : null, w.label ? /* @__PURE__ */ import_react11.default.createElement("text", { className: w.labelClass, x: w.labelX, y: w.labelY, textAnchor: "middle" }, w.label) : null)));
}
function CanvasNodeFrame({ className, style, attrs, onClick, onMouseDown, children }) {
  return /* @__PURE__ */ import_react11.default.createElement("div", { className, style, onClick, onMouseDown, ...attrs }, children);
}
function TaskFlowCanvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect, layoutOverride }) {
  const layout = (0, import_react11.useMemo)(() => layoutOverride || layoutNodes(nodes), [nodes, layoutOverride]);
  const size = (0, import_react11.useMemo)(() => canvasSize(layout), [layout]), pos = (0, import_react11.useMemo)(() => new Map(layout.map((p) => [p.key, p])), [layout]);
  const agentMap = (0, import_react11.useMemo)(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
  const rows = (0, import_react11.useMemo)(() => wfRows(nodes.map((n) => ({ ...n, key: n.id || n.key })), (edges || []).map((e) => ({ fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || "flow" }))), [nodes, edges]);
  const wires = [];
  (edges || []).forEach((e, i) => {
    const a2 = pos.get(e.fromId || e.fromKey), b2 = pos.get(e.toId || e.toKey);
    if (!a2 || !b2) return;
    const kind = e.kind || "flow", p = edgePath(a2, b2, kind, kind === "rework" ? wfReworkBulge(rows, edges, e.fromId || e.fromKey, e.toId || e.toKey) : 0);
    const label = e.label || (kind === "rework" && e.maxIterations ? tr("canvas.reworkTag", { n: e.maxIterations }) : "");
    wires.push({
      key: "e" + i,
      d: p.d,
      className: "pl-gedge" + (kind === "rework" ? " loop" : ""),
      markerEnd: kind === "rework" ? "url(#pl-arrow-loop)" : "url(#pl-arrow)",
      ...label ? { label, labelClass: "pl-glabel", labelX: p.labelX, labelY: p.labelY + 12 } : {}
    });
  });
  const cards = (nodes || []).map((n, i) => {
    const key = n.id || n.key, p = pos.get(key) || { x: 40 + i * 150, y: 80, role: n.nodeRole || "normal" }, sel = selectedKey === key ? " sel" : "";
    const press = pressable((e) => {
      e.stopPropagation();
      onSelect?.(key);
    });
    const st2 = instance ? nodeDisplayStatus(n) : n.status;
    if (n.nodeRole === "start" || n.nodeRole === "end" || n.kind === "marker") {
      return /* @__PURE__ */ import_react11.default.createElement(CanvasNodeFrame, { key, className: "pl-gnode marker " + (n.nodeRole === "start" ? "start" : "end") + (instance && (st2 === "done" || st2 === "completed") ? " is-done" : "") + sel, style: { left: p.x, top: p.y }, attrs: press }, /* @__PURE__ */ import_react11.default.createElement("div", { className: "marker-icon" }, n.nodeRole === "start" ? "▶" : "■"), /* @__PURE__ */ import_react11.default.createElement("div", { className: "marker-label" }, n.name || tr(n.nodeRole === "start" ? "canvas.startLabel" : "canvas.endLabel")), instance ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "gstatus" }, /* @__PURE__ */ import_react11.default.createElement(StatusIcon, { status: st2, size: 13 })) : null);
    }
    const statusCls = instance ? st2 === "done" || st2 === "completed" ? "is-done" : st2 === "running" ? "is-run" : st2 === "blocked" || st2 === "awaiting" ? "is-block" : "" : "";
    const agent = agentMap.get(n.assigneeAgentId || n.agentId);
    return /* @__PURE__ */ import_react11.default.createElement(CanvasNodeFrame, { key, className: "pl-gnode " + statusCls + sel, style: { left: p.x, top: p.y }, attrs: press }, instance ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "gstatus" }, /* @__PURE__ */ import_react11.default.createElement(StatusIcon, { status: st2, size: 16 })) : null, /* @__PURE__ */ import_react11.default.createElement("div", { className: "gname" }, n.displayId ? `${n.displayId} ` : "", n.name, n.nodeRole === "normal" ? /* @__PURE__ */ import_react11.default.createElement(NodeKindIcon, { kind: n.kind, size: 10 }) : null), /* @__PURE__ */ import_react11.default.createElement("div", { className: "gagent" }, agent ? [/* @__PURE__ */ import_react11.default.createElement(Avatar, { agent, key: "a" }), /* @__PURE__ */ import_react11.default.createElement("span", { key: "n" }, agent.displayName || agent.name)] : /* @__PURE__ */ import_react11.default.createElement("span", null, instance ? tr("canvas.unassigned") : tr(n.assigneeKind === "l1_owner" ? "canvas.l1Owner" : "canvas.noAgent"))), editable ? /* @__PURE__ */ import_react11.default.createElement("div", { className: "gprompt", title: n.prompt || void 0 }, n.prompt || tr("canvas.noPrompt")) : null, editable ? /* @__PURE__ */ import_react11.default.createElement("div", { className: "gxy" }, `x ${Math.round(p.x)} · y ${Math.round(p.y)}`) : null);
  });
  return /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-canvas-wrap", onClick: () => onSelect?.(null), role: "application", "aria-label": tr(instance ? "canvas.instanceTitle" : "canvas.defTitle") }, /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-canvas", style: { width: size.w, height: size.h } }, /* @__PURE__ */ import_react11.default.createElement("svg", { className: "pl-edges", viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": "true" }, /* @__PURE__ */ import_react11.default.createElement(CanvasArrows, { arrow: "pl-arrow", loop: "pl-arrow-loop", width: 6 }), /* @__PURE__ */ import_react11.default.createElement(CanvasEdgeLayer, { wires })), cards));
}
var CanvasLegend = () => /* @__PURE__ */ import_react11.default.createElement("div", { style: { display: "flex", gap: 12, alignItems: "center", color: "var(--dsw-alias-label-secondary)", fontSize: "var(--pl-font-xs)", flexWrap: "wrap" } }, ["todo", "running", "done", "blocked", "terminated"].map((s2) => /* @__PURE__ */ import_react11.default.createElement("span", { key: s2, style: { display: "inline-flex", gap: 4, alignItems: "center" } }, /* @__PURE__ */ import_react11.default.createElement(StatusIcon, { status: s2, size: 14 }), statusText2(s2))));
function FitToBox({ children, mode = "contain" }) {
  const boxRef = (0, import_react11.useRef)(null), [fit, setFit] = (0, import_react11.useState)({ scale: 1, dx: 0, dy: 0 });
  const measure = () => {
    const box = boxRef.current;
    if (!box) return;
    const inner = box.firstElementChild;
    if (!inner) return;
    const cw = inner.scrollWidth || inner.offsetWidth || 1, ch = inner.scrollHeight || inner.offsetHeight || 1, aw = box.clientWidth, ah = box.clientHeight;
    if (!aw || !ah) return;
    setFit(mode === "width" ? { scale: Math.min(1, aw / Math.max(1, cw)), dx: 0, dy: 0 } : fitCenter(aw, ah, cw, ch));
  };
  useResize(boxRef, measure, [children, mode], (box) => [box, box.firstElementChild]);
  return mode === "width" ? /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-fit pl-fit-scroll", ref: boxRef }, /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-fit-natural", style: { transform: `scale(${fit.scale})` } }, children)) : /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-fit", ref: boxRef }, /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-fit-inner", style: { transform: `translate(-50%, -50%) scale(${fit.scale})` } }, children));
}
function NodeBars({ nodes }) {
  const normal = (nodes || []).filter((n) => n.nodeRole === "normal");
  const color = (n) => {
    const st2 = n.displayStatus || n.status;
    return st2 === "done" || st2 === "completed" ? "var(--dsw-alias-state-success-primary)" : st2 === "running" ? "var(--dsw-alias-brand-primary)" : st2 === "blocked" || st2 === "awaiting" ? "var(--dsw-alias-state-warn-primary)" : "var(--dsw-alias-border-l1)";
  };
  return /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-prog", style: { display: "inline-flex", gap: 3, alignItems: "center", marginLeft: 2, flex: "none" } }, normal.map((n) => /* @__PURE__ */ import_react11.default.createElement("i", { key: n.id, style: { display: "block", width: 9, height: 4, borderRadius: 3, background: color(n) } })), /* @__PURE__ */ import_react11.default.createElement("span", { style: { color: "var(--dsw-alias-label-secondary)", fontFamily: "ui-monospace,Menlo,monospace", fontSize: "var(--pl-font-micro)", marginLeft: 3 } }, `${normal.filter((n) => n.status === "done").length}/${normal.length}`));
}
var TaskCanvas = ({ task, agents, onClose, backLabel }) => /* @__PURE__ */ import_react11.default.createElement(import_react11.default.Fragment, null, /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-instance-band" }, /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-id" }, task.displayId), /* @__PURE__ */ import_react11.default.createElement("strong", null, task.title), /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-pstatus " + (task.status || "") }, /* @__PURE__ */ import_react11.default.createElement(StatusIcon, { status: task.status, size: 16 }), statusText2(task.status), taskStatusExtra(task) ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-status-extra" }, taskStatusExtra(task)) : null), /* @__PURE__ */ import_react11.default.createElement(NodeBars, { nodes: task.nodes || [] }), task.priority != null && priorityBadge(task.priority) ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-pri p" + task.priority }, "P", task.priority) : null, task.cycle ? /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-cycle" }, task.cycle) : null, /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-time", title: timeTitle(task.updatedAt) }, tr("common.updatedAge", { age: relativeTime(task.updatedAt) || "—" })), /* @__PURE__ */ import_react11.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react11.default.createElement("button", { type: "button", className: "pl-mini", onClick: onClose }, backLabel || tr("common.closeCanvas"))), /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-canvas-wrap", style: { marginBottom: 12 } }, /* @__PURE__ */ import_react11.default.createElement(TaskFlowCanvas, { nodes: task.nodes || [], edges: task.edges || [], agents, instance: true }), /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-canvas-foot" }, /* @__PURE__ */ import_react11.default.createElement(CanvasLegend, null), /* @__PURE__ */ import_react11.default.createElement("span", null, tr("canvas.instanceHint")))), /* @__PURE__ */ import_react11.default.createElement("div", { className: "pl-snap-note" }, tr("canvas.instanceSnapshot")));

// src/client/features/shells/PanelShell.tsx
var import_react13 = __toESM(require_react(), 1);

// src/client/components/FormKit.tsx
var import_react12 = __toESM(require_react(), 1);
function Field({ id, label, hint, error, className, style, children }) {
  const classic = className !== void 0 || style !== void 0 || id !== void 0 && hint === void 0 && error === void 0;
  if (classic) return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-field" + (className ? " " + className : ""), style }, /* @__PURE__ */ import_react12.default.createElement("label", { htmlFor: id }, label), children);
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-field" }, /* @__PURE__ */ import_react12.default.createElement("label", { className: "pl-fk-label", _htmlFor: id }, label), children, hint && !error ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-hint" }, hint) : null, error ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-error" }, error) : null);
}
function TextInput({ value, onChange, placeholder, disabled, ariaLabel, id, maxLength }) {
  return /* @__PURE__ */ import_react12.default.createElement(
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
  return /* @__PURE__ */ import_react12.default.createElement(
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
  return /* @__PURE__ */ import_react12.default.createElement(
    "div",
    {
      className: "pl-fk-radio",
      role: "radiogroup",
      "aria-label": ariaLabel,
      onKeyDown: (e) => {
        if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault();
        const vs = options.map((o2) => o2.value), i = vs.indexOf(value);
        const next = vs[(i + (e.key === "ArrowLeft" ? vs.length - 1 : 1)) % vs.length];
        onChange?.(next);
        e.currentTarget.querySelector(`[data-value="${next}"]`)?.focus();
      }
    },
    options.map((o2) => /* @__PURE__ */ import_react12.default.createElement(
      "button",
      {
        key: o2.value,
        type: "button",
        role: "radio",
        "aria-checked": value === o2.value,
        "data-value": o2.value,
        tabIndex: value === o2.value ? 0 : -1,
        className: "pl-fk-radio-opt" + (value === o2.value ? " on" : ""),
        onClick: () => onChange?.(o2.value)
      },
      o2.icon || null,
      o2.label
    ))
  );
}
function Select({ value, onChange, children, ariaLabel, disabled, id }) {
  return /* @__PURE__ */ import_react12.default.createElement(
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
var Caret = () => /* @__PURE__ */ import_react12.default.createElement("svg", { className: "pl-fk-caret", width: "10", height: "6", viewBox: "0 0 10 6", "aria-hidden": "true" }, /* @__PURE__ */ import_react12.default.createElement("path", { d: "M1 1l4 4 4-4", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }));
function SearchPick({ onOpen, avatar, name, desc, placeholder, fallback, ariaLabel, compact }) {
  if (compact) return /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-fk-searchpick pl-fk-action", "aria-haspopup": "dialog", "aria-label": ariaLabel || tr("common.change"), onClick: onOpen }, /* @__PURE__ */ import_react12.default.createElement("span", { className: "n" }, tr("common.change")), /* @__PURE__ */ import_react12.default.createElement(Caret, null));
  return /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-fk-searchpick pl-wf-agentctl", "aria-haspopup": "dialog", "aria-label": ariaLabel || name || placeholder || "", onClick: onOpen }, avatar || null, name ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "n" }, name) : /* @__PURE__ */ import_react12.default.createElement("span", { className: "ph" }, placeholder || tr("common.unset")), name && desc ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "d" }, desc) : null, /* @__PURE__ */ import_react12.default.createElement(Caret, null), !name && fallback ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-avatar pl-avatar-fallback" }, fallback) : null);
}
function Chips({ items, emptyText }) {
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-chips" }, items.length ? items.map((it2) => /* @__PURE__ */ import_react12.default.createElement("span", { key: it2.key, className: "pl-fk-chip" + (it2.owned ? " owned" : ""), title: it2.title || "" }, it2.def ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "def" }, it2.def) : null, /* @__PURE__ */ import_react12.default.createElement("span", { className: "txt" }, it2.label), it2.onRemove ? /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", "aria-label": it2.removeLabel || tr("common.delete"), onClick: it2.onRemove }, "×") : null)) : /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-fk-hint" }, emptyText || tr("common.unset")));
}
var RowList = ({ children, ariaLabel }) => /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-rows", role: "list", "aria-label": ariaLabel }, children);
function Row({ keyId, primary, secondary, trailing, className }) {
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-row" + (className ? " " + className : ""), role: "listitem", "data-row": keyId }, /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-row-main" }, primary), secondary ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-row-sec" }, secondary) : null, trailing ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-row-actions" }, trailing) : null);
}
function Section({ title, actions, children, ariaLabel }) {
  return /* @__PURE__ */ import_react12.default.createElement("section", { className: "pl-fk-section", "aria-label": ariaLabel || title }, title !== void 0 ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-section-head" }, /* @__PURE__ */ import_react12.default.createElement("h4", null, title), actions || null) : null, children);
}
var ButtonRow = ({ children }) => /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-btnrow" }, children);
function FieldBlock({ label, required, value, control, hint, error }) {
  if (label === void 0 || label === null) throw new Error("FieldBlock requires a label");
  if (value === void 0 && control === void 0) throw new Error("FieldBlock requires value or control");
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-block", "data-field": typeof label === "string" ? label : void 0 }, /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-label" }, label, required ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-fk-required", "aria-hidden": "true" }, "*") : null), value !== void 0 ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-value" }, value) : null, control !== void 0 ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-control" }, control) : null, hint && !error ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-hint" }, hint) : null, error ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-error" }, error) : null);
}
function ValueText({ primary, secondary }) {
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-valuetext" }, /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-fk-valuetext-primary" }, primary), secondary ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-fk-valuetext-sec" }, secondary) : null);
}
function ValueEntity({ avatar, name, slug, badge, subline }) {
  return /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-valueentity" }, /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-card-row" }, avatar || null, /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-fk-card-name" }, name), slug ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-fk-card-slug" }, slug) : null, badge || null), subline ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-hint" }, subline) : null);
}
var Segment = RadioRow;
function AddAction({ label, onClick, disabled, ariaLabel }) {
  return /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-fk-addaction", disabled, "aria-label": ariaLabel || label, onClick }, label);
}
var Toast = ({ text: text2, kind }) => /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-toast" + (kind === "error" ? " error" : ""), role: kind === "error" ? "alert" : "status" }, text2);
function LiveBadge({ updatedAt, onRefresh }) {
  useTick(1e3);
  const phase = sseState?.phase || "idle", live = phase === "open", waiting = phase === "reconnecting", age = updatedAt ? ageText(updatedAt) : null;
  const text2 = live ? age ? tr("live.badge.live", { age }) : tr("live.plain.live") : waiting ? tr("live.badge.reconnect", { age: age || "—" }) : age ? tr("live.badge.offline", { age }) : tr("live.plain.offline");
  const title = live ? tr("live.tooltip.live") : waiting ? tr("live.tooltip.reconnect") : tr("live.tooltip.offline");
  return /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-live" + (live ? " on" : "") + (waiting ? " wait" : ""), title, "aria-label": title, onClick: () => onRefresh ? onRefresh() : refreshLoadedScopes() }, /* @__PURE__ */ import_react12.default.createElement("span", { className: "dot", "aria-hidden": "true" }), /* @__PURE__ */ import_react12.default.createElement("span", null, text2));
}
function ThemeButton({ className }) {
  const mode = usePluginTheme().mode || "auto", tip = tr("theme.ariaCycle", { mode: tr("theme." + mode) });
  return /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-theme-btn" + (mode === "auto" ? "" : " on") + (className ? " " + className : ""), title: tip, "aria-label": tip, onClick: () => cyclePluginTheme() }, /* @__PURE__ */ import_react12.default.createElement(ThemeIcon, { mode }), /* @__PURE__ */ import_react12.default.createElement("span", { className: "t" }, tr("theme." + (PL_THEME_MODES.includes(mode) ? mode : "auto"))));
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
  return /* @__PURE__ */ import_react12.default.createElement("div", { className, style }, search !== void 0 && onSearchChange ? /* @__PURE__ */ import_react12.default.createElement("input", { ref: searchRef, className: searchClassName || "pl-input", type: searchType, value: search, disabled: searchDisabled, placeholder: searchPlaceholder, "aria-label": searchAriaLabel || searchPlaceholder, onChange: (e) => onSearchChange(e.target.value) }) : null, extraLeft, segments?.length ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-seg" + (segmentClassName ? " " + segmentClassName : ""), role: "group", "aria-label": segmentAriaLabel }, segments.map((seg) => {
    const on2 = activeSegment === seg.key;
    return /* @__PURE__ */ import_react12.default.createElement("button", { key: seg.key, type: "button", className: on2 ? "on" : "", "aria-pressed": on2, disabled: segmentDisabled || seg.disabled, title: seg.title, onClick: () => onSegmentChange?.(seg.key) }, seg.label, seg.count != null ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "cnt" }, seg.count) : null);
  })) : null, right, /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-spacer" }), countText, children);
}
var EmptyState = ({ title, hint, description, actions, className = "pl-empty", style, children }) => /* @__PURE__ */ import_react12.default.createElement("div", { className, style }, title != null ? /* @__PURE__ */ import_react12.default.createElement("strong", null, title) : null, hint ?? description, actions ? /* @__PURE__ */ import_react12.default.createElement("div", { className: className === "pl-agent-empty" ? "pl-agent-empty-actions" : "pl-empty-actions" }, actions) : null, children);
var SectionHead = ({ title, count, note, actions, className = "pl-agent-section-head", as: Tag = "div", children }) => /* @__PURE__ */ import_react12.default.createElement(Tag, { className }, /* @__PURE__ */ import_react12.default.createElement("h3", null, title), count != null ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "count" }, count) : null, note != null ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "note" }, note) : null, actions ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-spacer" }) : null, actions, children);
function SearchableCombo({
  value,
  options,
  onSelect,
  formatValue = (v) => v,
  placeholder,
  ariaLabel,
  disabled,
  invalid,
  errorText,
  inheritLabel,
  clearLabel,
  className = "pl-session-model-picker"
}) {
  const [open, setOpen] = (0, import_react12.useState)(false), [query, setQuery] = (0, import_react12.useState)(""), [active, setActive] = (0, import_react12.useState)(0);
  const [dropUp, setDropUp] = (0, import_react12.useState)(false), [maxMenuH, setMaxMenuH] = (0, import_react12.useState)(220);
  const boxRef = (0, import_react12.useRef)(null);
  const currentVal = String(value || "").trim(), q = query.trim().toLowerCase();
  const filtered = (0, import_react12.useMemo)(() => {
    const list = Array.isArray(options) ? options : [];
    const matched = q ? list.filter((o2) => String(o2.keywords || `${o2.label} ${o2.sub || ""} ${o2.value}`).toLowerCase().includes(q)) : list;
    const inheritOpt = inheritLabel ? { value: "", label: inheritLabel, sub: "", group: "" } : null;
    const showInherit = inheritOpt && (!q || inheritLabel.toLowerCase().includes(q) || "default".includes(q) || "inherit".includes(q));
    return (showInherit ? [inheritOpt, ...matched] : matched).slice(0, 80);
  }, [q, options, inheritLabel]);
  useOutsideClose(boxRef, () => {
    setOpen(false);
    setQuery("");
  });
  const place = () => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    let clipTop = 0, clipBottom = window.innerHeight, el = box.parentElement;
    while (el) {
      const cy = getComputedStyle(el).overflowY;
      if (cy === "auto" || cy === "scroll" || cy === "hidden") {
        const cr2 = el.getBoundingClientRect();
        clipTop = Math.max(clipTop, cr2.top);
        clipBottom = Math.min(clipBottom, cr2.bottom);
        break;
      }
      el = el.parentElement;
    }
    const below = clipBottom - r.bottom - 8, above = r.top - clipTop - 8, up = below < 220 && above > below;
    setDropUp(up);
    setMaxMenuH(Math.max(96, Math.min(220, up ? above : below)));
  };
  const commit = (raw) => {
    onSelect(formatValue(String(raw || "").trim()));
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
  if (disabled) return /* @__PURE__ */ import_react12.default.createElement("span", { className: "pl-muted" }, "—");
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))], shown = open ? query : currentVal ? formatValue(currentVal) : "";
  let prevGroup = null;
  return /* @__PURE__ */ import_react12.default.createElement("div", { className, ref: boxRef }, /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-session-model-wrap" }, /* @__PURE__ */ import_react12.default.createElement(
    "input",
    {
      className: "pl-combo-input pl-session-model-input" + (invalid ? " invalid" : ""),
      value: shown,
      placeholder,
      "aria-label": ariaLabel,
      disabled,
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
          setActive((a2) => Math.min(a2 + 1, Math.max(0, filtered.length - 1)));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (!open) place();
          setOpen(true);
          setActive((a2) => Math.max(a2 - 1, 0));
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
  ), currentVal ? /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-session-model-clear", "aria-label": clearLabel, title: clearLabel, onClick: () => commit("") }, "×") : null), invalid ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-fk-error" }, errorText) : null, open ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-combo-menu" + (dropUp ? " up" : ""), role: "listbox", style: { maxHeight: maxMenuH } }, filtered.length ? filtered.map((o2, i) => {
    const g = o2.group || null, head = g && g !== prevGroup ? /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-combo-group", role: "presentation" }, g) : null;
    prevGroup = g;
    return /* @__PURE__ */ import_react12.default.createElement(import_react12.default.Fragment, { key: `${o2.value || "__inherit"}-${i}` }, head, /* @__PURE__ */ import_react12.default.createElement(
      "button",
      {
        type: "button",
        role: "option",
        "aria-selected": o2.value === currentVal,
        className: "pl-combo-option" + (i === active ? " on" : ""),
        onMouseEnter: () => setActive(i),
        onClick: () => commit(o2.value)
      },
      /* @__PURE__ */ import_react12.default.createElement("span", { className: "t" }, o2.label),
      o2.sub ? /* @__PURE__ */ import_react12.default.createElement("span", { className: "s pl-mono" }, o2.sub) : null
    ));
  }) : q ? /* @__PURE__ */ import_react12.default.createElement("button", { type: "button", className: "pl-combo-option", onClick: () => commit(query) }, tr("agents.addToken", { v: query.trim() })) : /* @__PURE__ */ import_react12.default.createElement("div", { className: "pl-combo-empty" }, tr("empty.noMatchItems"))) : null);
}

// src/client/features/shells/PanelShell.tsx
var Skel = ({ label = tr("common.loading") }) => /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-skel", "aria-label": label }, [0, 1, 2].map((i) => /* @__PURE__ */ import_react13.default.createElement("div", { key: i, className: "pl-skel-row" })));
var toastError = (setToast, error, code) => setToast({ text: errText(error, code), kind: "error" });
async function copyToast(text2, setToast, okText, failText) {
  const ok = text2 ? await copyToClipboard(text2) : false;
  setToast?.(ok ? { text: okText } : { text: failText, kind: "error" });
  return ok;
}
function usePanelAct(scope, setToast, sessionId) {
  const [busy, setBusy] = (0, import_react13.useState)(false);
  const act = (0, import_react13.useCallback)(async (type, payload, doneMsg) => {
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
var TabButton = ({ on: on2, onClick, children }) => /* @__PURE__ */ import_react13.default.createElement("button", { role: "tab", "aria-selected": on2, className: on2 ? "on" : "", onClick }, children);
function LangButton() {
  const lang = useLang();
  const seg = (part, on2) => /* @__PURE__ */ import_react13.default.createElement("span", { className: "seg " + part + (on2 ? " on" : ""), "aria-hidden": true }, part === "zh" ? LANG_BUTTON_PARTS[0] || "" : LANG_BUTTON_PARTS[1] || "");
  return /* @__PURE__ */ import_react13.default.createElement("button", { type: "button", className: "pl-lang-btn", "data-lang": lang, title: tr("lang.switchAria"), "aria-label": tr("lang.switchAria"), onClick: () => setLang(lang === "zh" ? "en" : "zh") }, /* @__PURE__ */ import_react13.default.createElement(LangIcon, null), seg("zh", lang === "zh"), /* @__PURE__ */ import_react13.default.createElement("span", { className: "sep", "aria-hidden": true }, "/"), seg("en", lang === "en"));
}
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
  panel,
  children
}) {
  const rootRef = (0, import_react13.useRef)(null), overlayKeyRef = (0, import_react13.useRef)(null);
  if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
  const [moreOpen, setMoreOpen] = (0, import_react13.useState)(false), [headNarrow, setHeadNarrow] = (0, import_react13.useState)(false);
  useResize(rootRef, () => {
    if (collapsibleTools) setHeadNarrow((rootRef.current?.clientWidth || 0) < 620);
  }, [collapsibleTools]);
  (0, import_react13.useEffect)(() => {
    if (!toast || toast.sticky) return;
    const t = setTimeout(() => setToast(null), toast.kind === "error" ? 6e3 : 3e3);
    return () => clearTimeout(t);
  }, [toast, setToast]);
  const tick = useStoreTick(), tickAtEdit = (0, import_react13.useRef)(null);
  (0, import_react13.useEffect)(() => {
    tickAtEdit.current = draftOpen ? tickAtEdit.current ?? tick : null;
  }, [draftOpen, tick]);
  const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;
  if (error && !hasState) return /* @__PURE__ */ import_react13.default.createElement(PlRoot, { className }, /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-error" }, errorMessage || error, /* @__PURE__ */ import_react13.default.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ import_react13.default.createElement("button", { className: "pl-button primary", onClick: onReload }, tr("common.retry")))));
  if (!hasState) return /* @__PURE__ */ import_react13.default.createElement(PlRoot, { className }, /* @__PURE__ */ import_react13.default.createElement(Skel, null));
  const tools = headNarrow ? /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-addwrap" }, /* @__PURE__ */ import_react13.default.createElement("button", { className: "pl-button", "aria-haspopup": "menu", "aria-expanded": moreOpen, onClick: () => setMoreOpen((v) => !v), "aria-label": tr("tasks.moreTools"), title: tr("tasks.moreTools") }, "⋯"), moreOpen ? /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-menu", role: "menu", "aria-label": tr("tasks.moreTools") }, /* @__PURE__ */ import_react13.default.createElement(ThemeButton, null), /* @__PURE__ */ import_react13.default.createElement(LangButton, null)) : null) : /* @__PURE__ */ import_react13.default.createElement(import_react13.default.Fragment, null, /* @__PURE__ */ import_react13.default.createElement(ThemeButton, null), /* @__PURE__ */ import_react13.default.createElement(LangButton, null));
  const content = /* @__PURE__ */ import_react13.default.createElement(PlRoot, { domRef: rootRef, className }, topSlot, /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-head" }, /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-brand" }, /* @__PURE__ */ import_react13.default.createElement(Icon, { size: 16 }), /* @__PURE__ */ import_react13.default.createElement("div", null, /* @__PURE__ */ import_react13.default.createElement("h1", null, "PiLine"), /* @__PURE__ */ import_react13.default.createElement("p", null, subtitle))), /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-tabs", role: "tablist", "aria-label": tabsAriaLabel }, tabsContent), /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-spacer" }), collapsibleTools ? /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-tools" }, extraToolsBefore, /* @__PURE__ */ import_react13.default.createElement(LiveBadge, { updatedAt }), /* @__PURE__ */ import_react13.default.createElement("span", { className: "pl-vdiv", "aria-hidden": "true" }), tools, extraToolsAfter) : /* @__PURE__ */ import_react13.default.createElement(import_react13.default.Fragment, null, extraToolsBefore, /* @__PURE__ */ import_react13.default.createElement(LiveBadge, { updatedAt }), /* @__PURE__ */ import_react13.default.createElement(ThemeButton, null), /* @__PURE__ */ import_react13.default.createElement(LangButton, null), extraToolsAfter)), moreOpen ? /* @__PURE__ */ import_react13.default.createElement(EscapeCatch, { onEscape: () => setMoreOpen(false) }) : null, dataMoved ? /* @__PURE__ */ import_react13.default.createElement("div", { className: "pl-fresh" }, /* @__PURE__ */ import_react13.default.createElement("span", null, dataMovedText || tr("common.dataMoved")), /* @__PURE__ */ import_react13.default.createElement("button", { className: "pl-mini", onClick: onRefreshData || onReload }, tr("common.viewLatest"))) : null, children, /* @__PURE__ */ import_react13.default.createElement(OverlaySlot, { id: overlayKeyRef.current }, overlays), toast ? /* @__PURE__ */ import_react13.default.createElement(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null);
  return panel ? /* @__PURE__ */ import_react13.default.createElement(PanelProvider, { value: panel }, content) : content;
}

// src/client/features/gate/DecisionPanel.tsx
var import_react14 = __toESM(require_react(), 1);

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

// src/shared/ask-batch.ts
var ASK_LETTERS = "ABCDEFGH";

// src/client/features/gate/decisionMessage.ts
var GATE_VERDICT_KEYS = { approve: "gate.approve", rework: "gate.rework", abort: "gate.abort" };
var BLOCKED_ACTION_KEYS = {
  resume: "dp.resolveResume",
  respawn: "dp.resolveRespawn",
  reassign: "dp.resolveReassign",
  skip: "dp.resolveSkip",
  terminate: "dp.resolveTerminate"
};
function decisionSuccessToast(message, t) {
  if (message.kind === "ask") return t("toast.askSubmitted", { label: message.label, receipt: message.receipt });
  if (message.kind === "ignored") return t("toast.askIgnored", { label: message.label, name: message.name });
  if (message.kind === "gate") {
    const key = GATE_VERDICT_KEYS[message.verdict];
    return t("toast.gateDecided", { verdict: key ? t(key) : message.verdict });
  }
  if (message.kind === "blocked") {
    const key = BLOCKED_ACTION_KEYS[message.action];
    return t("toast.blockResolved", { action: key ? t(key) : message.action });
  }
  return t("toast.askAnsweredElsewhere");
}

// src/client/features/gate/DecisionPanel.tsx
var isStepDone = (st2) => st2 === "done" || st2 === "completed";
var RESOLVE_ACTIONS = [
  ["resume", "dp.resolveResume", "dp.resolveResumeDesc"],
  ["respawn", "dp.resolveRespawn", "dp.resolveRespawnDesc"],
  ["reassign", "dp.resolveReassign", "dp.resolveReassignDesc"],
  ["skip", "dp.resolveSkip", "dp.resolveSkipDesc"],
  ["terminate", "dp.resolveTerminate", "dp.resolveTerminateDesc"]
];
var OptionRow = ({ label, desc, on: on2, onClick, multi = false, letter, recommended = false }) => /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-opt" + (on2 ? " on" : "") + (multi ? " multi" : ""), ...pressable(onClick, { role: multi ? "checkbox" : "radio", "aria-checked": on2 }) }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "dot" }), /* @__PURE__ */ import_react14.default.createElement("span", { className: "tx" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "l" }, letter ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-dp-letter" }, letter) : null, label, recommended ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "rec" }, tr("dp.recommended")) : null), desc ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "d" }, desc) : null));
var answered = (d) => Boolean(d && (d.selected.length || d.text.trim()));
function DecisionPanel(props) {
  const panel = usePanel(), state = props.state ?? panel?.state, sessionId = props.sessionId ?? panel?.sessionId;
  useLang();
  const panelRef = (0, import_react14.useRef)(null), anchorRef = (0, import_react14.useRef)(null), [target, setTarget] = (0, import_react14.useState)(null), [choice, setChoice] = (0, import_react14.useState)("approve"), [dest, setDest] = (0, import_react14.useState)(null);
  const [comment, setComment] = (0, import_react14.useState)(""), [step, setStep] = (0, import_react14.useState)(0), [drafts, setDrafts] = (0, import_react14.useState)({});
  const { busy, error, setError, run } = useAsyncAction();
  const [confirmIgnore, setConfirmIgnore] = (0, import_react14.useState)(false);
  (0, import_react14.useEffect)(() => decisionBus.subscribe((t) => {
    if (!isInVisiblePlRoot(anchorRef.current)) return false;
    setTarget(t);
    setChoice(t?.kind === "blocked" ? "resume" : "approve");
    setDest(null);
    setComment("");
    setStep(0);
    setDrafts({});
    setError(null);
    setConfirmIgnore(false);
    return true;
  }), []);
  const busyRef = (0, import_react14.useRef)(busy);
  busyRef.current = busy;
  const close = (0, import_react14.useCallback)(() => {
    if (!busyRef.current) setTarget(null);
  }, []);
  const finish = (text2) => {
    setTarget(null);
    panel?.setToast?.({ text: text2 });
  };
  const answeredElsewhere = (code) => {
    if (code !== "ask/answered") return false;
    refreshLoadedScopes();
    finish(tr("toast.askAnsweredElsewhere"));
    return true;
  };
  useDialogFocus(panelRef, close, !!target);
  const scope = useScopeRect(anchorRef, scopeRectOf, ".pl-root");
  const anchor = /* @__PURE__ */ import_react14.default.createElement("span", { ref: anchorRef, "aria-hidden": "true", style: { display: "none" } });
  if (!target) return anchor;
  const isGate = target.kind === "gate", isBatch = target.kind === "askBatch", isBlocked = target.kind === "blocked";
  const task = (state?.tasks || []).find((t) => t.id === target.taskId) || null;
  const node = (isGate || isBlocked) && task ? (task.nodes || []).find((n) => n.id === target.nodeId) : null;
  const agentName2 = (id) => (state?.agents || []).find((a2) => a2.id === id)?.displayName || (state?.agents || []).find((a2) => a2.id === id)?.name || id;
  const reassignable = isBlocked && task ? (task.instances || []).filter((i) => i.kind === "L2" && i.agentId && i.agentId !== node?.assigneeAgentId).map((i) => ({ agentId: i.agentId, name: agentName2(i.agentId) })) : [];
  const batch = isBatch ? (state?.asks || []).filter((m) => m.batchId === target.batchId && m.status !== "answered").sort((a2, b2) => (a2.seq || 0) - (b2.seq || 0)) : [];
  const cur = batch[step] || batch[0] || null, curDraft = cur ? drafts[cur.id] || { selected: [], text: "" } : { selected: [], text: "" }, asker = target.fromName || cur?.batchFromName || cur?.fromName || "Agent";
  const goChatId = isBatch ? String(cur?.actorRuntimeSessionId || batch.find((m) => String(m.actorRuntimeSessionId || "").trim())?.actorRuntimeSessionId || "").trim() : "";
  const goChat = () => {
    if (!goChatId) return;
    setTarget(null);
    openAgentSession(panel?.ctx || {}, goChatId);
  };
  const targets = isGate && task ? (task.edges || []).filter((e) => e.kind === "rework" && e.fromId === target.nodeId).map((e) => ({ nodeId: e.toId, name: (task.nodes || []).find((n) => n.id === e.toId)?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 })) : [];
  const steps = isGate && task ? (task.nodes || []).filter((n) => n.nodeRole !== "start" && n.nodeRole !== "end") : [], history = isGate && task ? [...task.decisions || []].reverse() : [];
  const togglePick = (id, label, multi) => setDrafts((p) => {
    const d = p[id] || { selected: [], text: "" };
    return { ...p, [id]: { ...d, selected: multi ? d.selected.includes(label) ? d.selected.filter((x2) => x2 !== label) : [...d.selected, label] : [label] } };
  });
  const setText = (id, text2) => setDrafts((p) => ({ ...p, [id]: { selected: p[id]?.selected || [], text: text2 } }));
  const request = (type, payload) => run(async () => {
    setError(null);
    const r = await postAction("workspace", type, payload, sessionId);
    return r;
  });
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
    const r = await request(type, payload);
    if (!r) return;
    if (!r.ok) {
      if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code));
      return;
    }
    if (isBatch) {
      const label = String(r.data?.result?.batchLabel || batch[0]?.batchLabel || target.batchId || ""), receipt = String(r.data?.result?.receipt || tr("inbox.answered"));
      finish(decisionSuccessToast({ kind: "ask", label, receipt }, tr));
    } else if (isGate) {
      finish(decisionSuccessToast({ kind: "gate", verdict: choice }, tr));
    } else {
      finish(decisionSuccessToast({ kind: "blocked", action: choice }, tr));
    }
  };
  const ignore = async () => {
    if (busy || !isBatch) return;
    const r = await request("ask.ignore", { batchId: target.batchId, note: comment.trim() || tr("inbox.ignoredNote") });
    if (!r) return;
    if (!r.ok) {
      if (!answeredElsewhere(r.code)) setError(errText(r.error, r.code));
      return;
    }
    finish(decisionSuccessToast({ kind: "ignored", label: String(batch[0]?.batchLabel || target.batchId || ""), name: asker }, tr));
  };
  const delivered = (task?.events || []).find((e) => e?.nodeId === target.nodeId && ["node.collab-wait", "node.complete"].includes(e.type) && String(e?.payload?.evidence || "").trim());
  const verdict = String(task?.note?.verdict || delivered?.payload?.evidence || node?.prompt || "").trim(), title = tr(isBlocked ? "dp.blockedTitle" : isGate ? "dp.gateTitle" : "dp.askTitle");
  const submitLabel = busy ? tr("dp.working") : isBlocked ? tr("dp.resolveSubmit") : isGate ? choice === "approve" ? tr("dp.submitDecision") : choice === "rework" ? tr("dp.submitRework") : tr("gate.abort") : tr("dp.submitBatch");
  const last = step >= batch.length - 1;
  const closeBar = (label = tr("dp.close")) => /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bar" }, /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button", onClick: close }, label));
  const gone = /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-body" }, tr("dp.gone"), closeBar());
  const area = (rows, placeholder, disabled, value, onChange) => /* @__PURE__ */ import_react14.default.createElement("textarea", { className: "pl-dp-text", rows, value, placeholder, disabled, onChange: (e) => onChange(e.target.value) });
  const footer = /* @__PURE__ */ import_react14.default.createElement(import_react14.default.Fragment, null, error ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-error", role: "alert" }, error) : null, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bar" }, isBatch && !confirmIgnore ? /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button ghost danger", onClick: () => setConfirmIgnore(true), disabled: busy, title: tr("inbox.ignoreTip") }, tr("inbox.ignore")) : null, isBatch && goChatId ? /* @__PURE__ */ import_react14.default.createElement("button", { type: "button", className: "pl-button", onClick: goChat, disabled: busy }, tr("dp.goToChat")) : null, /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button ghost", onClick: close, disabled: busy }, tr("dp.later")), !isGate && step > 0 ? /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button", onClick: () => setStep((s2) => s2 - 1), disabled: busy }, tr("dp.prev")) : null, !isGate && !last ? /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button primary", onClick: () => setStep((s2) => s2 + 1), disabled: busy }, tr("dp.next")) : null, /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button primary" + (isGate && choice === "rework" || isBlocked && (choice === "skip" || choice === "terminate") ? " warn" : ""), onClick: submit, disabled: busy || isBatch && !last || isBlocked && choice === "reassign" && !reassignable.length }, submitLabel)));
  return /* @__PURE__ */ import_react14.default.createElement(import_react14.default.Fragment, null, anchor, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-modal pl-modal-dp", style: scopedStyle(scope), onClick: close, role: "presentation" }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-panel" + (isGate ? " wide" : ""), ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": title }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-head" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-dp-title" }, title), task ? /* @__PURE__ */ import_react14.default.createElement(import_react14.default.Fragment, null, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-id" }, task.displayId), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-dp-sub" }, task.title)) : null, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button ghost", onClick: close, "aria-label": tr("dp.close") }, "✕")), confirmIgnore && isBatch ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.ignoreConfirmTitle")), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-qdetail pl-md", dangerouslySetInnerHTML: { __html: renderMarkdown(tr("dp.ignoreConfirmBody", { name: asker, n: batch.length })) } })), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-opt static", role: "presentation" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "tx" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "l" }, tr("dp.ignoreNoteLabel", { name: asker })))), area(2, tr("dp.resolveNote"), busy, comment, setComment), error ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-error", role: "alert" }, error) : null, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bar" }, /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button ghost", onClick: () => {
    setConfirmIgnore(false);
    setError(null);
  }, disabled: busy }, tr("dp.ignoreCancel")), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react14.default.createElement("button", { className: "pl-button warn", onClick: ignore, disabled: busy }, busy ? tr("dp.working") : tr("dp.ignoreConfirm")))) : (isGate || isBlocked) && (!task || !node) || isBatch && !batch.length ? gone : isBlocked ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-body" }, node.status !== "blocked" ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-dp-q pre" }, tr("dp.resolveGone"))) : /* @__PURE__ */ import_react14.default.createElement(import_react14.default.Fragment, null, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bg" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-dp-q" }, node.name), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-qdetail pl-md", dangerouslySetInnerHTML: { __html: renderMarkdown(target.reason || tr("inbox.blockedGeneric")) } })), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-meta" }, node.assigneeName ? tr("inbox.blockedBy", { name: node.assigneeName }) : null), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.yourDecision")), RESOLVE_ACTIONS.map(([id, label, desc]) => /* @__PURE__ */ import_react14.default.createElement(import_react14.default.Fragment, { key: id }, /* @__PURE__ */ import_react14.default.createElement(OptionRow, { label: tr(label), desc: id === "reassign" && !reassignable.length ? tr("dp.noReassignable") : tr(desc), on: choice === id, onClick: () => {
    setChoice(id);
    setDest(id === "reassign" ? reassignable[0]?.agentId || null : null);
  } }), id === "reassign" && choice === "reassign" && reassignable.length ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-dest" }, tr("dp.pickAgent"), reassignable.map((s2) => /* @__PURE__ */ import_react14.default.createElement("button", { key: s2.agentId, className: "pl-button sm" + (dest === s2.agentId ? " primary" : ""), onClick: () => setDest(s2.agentId) }, s2.name))) : null)), area(2, tr("dp.resolveNote"), busy, comment, setComment), footer)) : isGate ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-flow" }, steps.map((s2, i) => /* @__PURE__ */ import_react14.default.createElement(import_react14.default.Fragment, { key: s2.id }, i ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "ln" + (isStepDone(s2.status) ? " done" : "") }) : null, /* @__PURE__ */ import_react14.default.createElement("span", { className: "st" + (isStepDone(s2.status) ? " done" : "") + (s2.id === node?.id ? " cur" : "") }, /* @__PURE__ */ import_react14.default.createElement("i", null), s2.name)))), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-grid" }, /* @__PURE__ */ import_react14.default.createElement("div", null, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.verdict")), verdict ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-verdict pl-md", dangerouslySetInnerHTML: { __html: renderMarkdown(verdict) } }) : /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-note" }, tr("dp.verdictEmpty")), node?.prompt && verdict ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-check" }, tr("dp.check"), " · ", String(node.prompt)) : null, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-links" }, task.note?.report ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-chip" }, tr("dp.report"), " · ", String(task.note.report)) : null, ["requirements", "spec", "worktree"].map((k) => task.note?.[k] ? /* @__PURE__ */ import_react14.default.createElement("span", { key: k, className: "pl-chip" }, tr(k === "worktree" ? "dp.workspace" : "dp." + k)) : null))), /* @__PURE__ */ import_react14.default.createElement("div", null, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.yourDecision")), /* @__PURE__ */ import_react14.default.createElement(OptionRow, { label: tr("gate.approve"), desc: tr("dp.approveDesc"), on: choice === "approve", onClick: () => setChoice("approve") }), /* @__PURE__ */ import_react14.default.createElement(OptionRow, { label: tr("gate.rework"), desc: targets.length ? tr("dp.reworkDesc", { max: targets[0].max }) : tr("dp.noTarget"), on: choice === "rework", onClick: () => {
    setChoice("rework");
    setDest(targets[0]?.nodeId || null);
  } }), choice === "rework" && targets.length > 1 ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-dest" }, tr("dp.pickTarget"), targets.map((t) => /* @__PURE__ */ import_react14.default.createElement("button", { key: t.nodeId, className: "pl-button sm" + (dest === t.nodeId ? " primary" : ""), onClick: () => setDest(t.nodeId) }, t.name))) : null, choice === "rework" && targets.length === 1 ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-dest one" }, "→ ", targets[0].name, " ", tr("dp.reworkCount", { n: targets[0].used, max: targets[0].max })) : null, /* @__PURE__ */ import_react14.default.createElement(OptionRow, { label: tr("gate.abort"), desc: tr("dp.abortDesc"), on: choice === "abort", onClick: () => setChoice("abort") }), choice === "rework" ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.reworkComment")) : null, area(3, tr("dp.reworkPlaceholder"), busy, comment, setComment), footer, history.length ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-history" }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr("dp.history")), history.map((e, i) => /* @__PURE__ */ import_react14.default.createElement("div", { key: i, className: "h" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-chip" }, clockOf(e.createdAt)), /* @__PURE__ */ import_react14.default.createElement("span", null, EVENT_LABEL[e.type] ? tr(EVENT_LABEL[e.type]) : String(e.type || "")), e.note ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "note" }, String(e.note).slice(0, 80)) : null))) : null))) : cur ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-body" }, /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-meta" }, tr("dp.askedBy", { name: cur.batchFromName || cur.fromName || "Agent" }), cur.batchNodeName || cur.nodeName ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-chip" }, cur.batchNodeName || cur.nodeName) : null, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-chip" }, cur.batchLabel), cur.status === "expired" ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-chip" }, tr("inbox.expired")) : null), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-step" }, tr("dp.batchStep", { n: cur.seq || step + 1, total: batch.length })), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-bg" }, cur.question ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-q pl-md", dangerouslySetInnerHTML: { __html: renderMarkdown(cur.question) } }) : null, cur.detail ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-qdetail pl-md", dangerouslySetInnerHTML: { __html: renderMarkdown(cur.detail) } }) : null), (cur.options || []).length ? /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-dp-sec" }, tr(cur.multi ? "dp.pickMulti" : "dp.pick")) : null, (cur.options || []).map((o2, i) => /* @__PURE__ */ import_react14.default.createElement(OptionRow, { key: "o" + i, label: o2.label, desc: o2.description, recommended: o2.recommended, multi: !!cur.multi, letter: ASK_LETTERS[i], on: curDraft.selected.includes(o2.label), onClick: () => togglePick(cur.id, o2.label, !!cur.multi) })), area(3, tr("dp.freeTextAsk"), busy, curDraft.text, (v) => setText(cur.id, v)), footer) : gone)));
}
var ts = (v) => Number(v) || 0;
var BLOCKED_REASON_KEYS = { external: "inbox.blockedExternal", human: "inbox.blockedHuman" };
var taskNodesStuck = (t) => (t?.nodes || []).filter((n) => n.status === "blocked" && n.blockedReason !== "human");
var stuckText = (x2) => /受阻/.test(String(x2?.summary || x2?.title || ""));
function decisionCards(state) {
  const cards = [];
  const label = (t) => `${t.displayId || ""} ${t.title || ""}`.trim();
  const open = (t) => !t?.archivedAt && t?.status !== "terminated" && t?.status !== "completed";
  const tasks = state?.tasks || [], taskById = new Map(tasks.map((t) => [String(t.id), t]));
  for (const t of tasks) {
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
    const taskOpen = taskById.get(m.taskId);
    if (taskOpen && !open(taskOpen)) continue;
    if (taskOpen && Array.isArray(taskOpen.attention) && !taskOpen.attention.includes("ask_pending")) continue;
    const b2 = batches.get(m.batchId);
    if (b2) {
      b2.count += 1;
      b2.expired = b2.expired || m.status === "expired";
    } else batches.set(m.batchId, { ...m, count: 1, expired: m.status === "expired" });
  }
  for (const b2 of batches.values()) cards.push({
    key: "a:" + b2.batchId,
    kind: "light",
    taskId: b2.taskId,
    batchId: b2.batchId,
    taskLabel: `${b2.taskDisplayId || ""} ${b2.taskTitle || ""}`.trim(),
    nodeName: b2.batchNodeName || b2.nodeName || "",
    fromName: b2.batchFromName || b2.fromName || "Agent",
    at: b2.batchFirstAt || b2.createdAt,
    count: b2.count,
    expired: b2.expired,
    /* 中间一行：这组问题的第一题，让人不点开也知道在问什么。 */
    brief: String(b2.title || b2.question || "").trim()
  });
  const rank = { blocked: 2, heavy: 1, light: 0 };
  return cards.sort((a2, b2) => rank[b2.kind] - rank[a2.kind] || ts(b2.at) - ts(a2.at));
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
  return /* @__PURE__ */ import_react14.default.createElement("button", { type: "button", className: "pl-inbox-card kind-" + card.kind, "data-kind": card.kind, onClick, title: card.reason || void 0 }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-row top" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-id" }, words[0]), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-card-task" }, words.slice(1).join(" ")), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-card-kind" }, tr(k.badge)), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-card-at" }, relativeTime(card.at) || "")), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-row src" }, card.nodeName ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-node" }, card.nodeName) : null, k.source(card)), (card.kind === "blocked" ? card.reason : card.brief) ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-row reason", title: card.kind === "blocked" ? card.reason : card.brief }, card.kind === "blocked" ? card.reason : card.brief) : /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-row reason empty", "aria-hidden": "true" }, " "), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-row foot" }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-card-kind sub" }, foot), card.expired ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-expired" }, tr("inbox.expired")) : null, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react14.default.createElement("span", { className: "go" }, tr(k.action), " →")));
}
var COLLAPSE_KEY = "piline.inbox.collapsed";
function DecisionInbox({ state }) {
  const cards = decisionCards(state);
  const [collapsed, setCollapsed] = (0, import_react14.useState)(() => {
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
  return /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-inbox" + (expanded ? "" : " collapsed"), role: "region", "aria-label": tr("inbox.title") }, /* @__PURE__ */ import_react14.default.createElement("button", { type: "button", className: "pl-inbox-head", onClick: toggle, "aria-expanded": expanded, title: tr(expanded ? "inbox.collapse" : "inbox.expand") }, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-chev-btn", "aria-hidden": "true" }, /* @__PURE__ */ import_react14.default.createElement(FoldIcon, { open: expanded, size: 13 })), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-badge" }, cards.length), tr("inbox.title"), collapsed ? /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-sum" }, cards.map((c) => c.taskLabel.split(" ")[0]).filter((v, i, a2) => a2.indexOf(v) === i).join(" · ")) : null, /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react14.default.createElement("span", { className: "pl-inbox-hint" }, tr(expanded ? "inbox.collapse" : "inbox.expand"))), /* @__PURE__ */ import_react14.default.createElement("div", { className: "pl-inbox-cards", hidden: collapsed }, cards.map((c) => /* @__PURE__ */ import_react14.default.createElement(InboxCard, { key: c.key, card: c }))));
}

// src/client/features/tasks/PipelineView.tsx
var import_react15 = __toESM(require_react(), 1);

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
  const s2 = str(t?.status);
  return s2 !== "done" && s2 !== "completed" && s2 !== "terminated";
};
var nodeKeyOf = (n) => str(n?.templateKey || n?.key || n?.id);
function fallbackNodes(nodes) {
  return nodes.map((n, i) => ({ n, i })).sort((a2, b2) => num2(a2.n.x) - num2(b2.n.x) || num2(a2.n.y) - num2(b2.n.y) || a2.i - b2.i).map((x2) => x2.n);
}
var arr = (v) => Array.isArray(v) ? v : [];
function orderColumns(nodes, edges) {
  const list = arr(nodes).map((n, i) => ({ n, i }));
  const byKey = /* @__PURE__ */ new Map();
  for (const item of list) {
    const k = nodeKeyOf(item.n);
    if (k && !byKey.has(k)) byKey.set(k, item);
  }
  const order = [...byKey.values()];
  const allEdges = arr(edges).map((e) => ({ a: str(e?.fromKey), b: str(e?.toKey), kind: str(e?.kind) || "flow" })).filter((e) => byKey.has(e.a) && byKey.has(e.b) && e.a !== e.b);
  const flowIn = new Set(allEdges.filter((e) => e.kind !== "rework").map((e) => e.b));
  const reworkOnly = new Set(allEdges.filter((e) => e.kind === "rework" && !flowIn.has(e.b)).map((e) => e.b));
  const fb = fallbackNodes(order.map((x2) => x2.n)), fbIdx = new Map(fb.map((n, i) => [nodeKeyOf(n), i]));
  const noFlowIn = fb.filter((x2) => !flowIn.has(nodeKeyOf(x2)));
  const entryKey = noFlowIn.length ? nodeKeyOf(noFlowIn.find((x2) => x2.nodeRole === "start") || noFlowIn[0]) : void 0;
  if (entryKey) reworkOnly.delete(entryKey);
  const reworkSrc = /* @__PURE__ */ new Map();
  for (const e of allEdges) if (e.kind === "rework" && reworkOnly.has(e.b) && !reworkSrc.has(e.b)) reworkSrc.set(e.b, e.a);
  const succ = /* @__PURE__ */ new Map(), indeg = /* @__PURE__ */ new Map();
  for (const k of byKey.keys()) {
    succ.set(k, /* @__PURE__ */ new Set());
    indeg.set(k, 0);
  }
  for (const e of allEdges) {
    if (e.kind === "rework" || reworkOnly.has(e.a) || reworkOnly.has(e.b) || succ.get(e.a).has(e.b)) continue;
    succ.get(e.a).add(e.b);
    indeg.set(e.b, (indeg.get(e.b) || 0) + 1);
  }
  const less = (a2, b2) => (fbIdx.get(a2) ?? 0) - (fbIdx.get(b2) ?? 0);
  const ready = [...byKey.keys()].filter((k) => !indeg.get(k) && !reworkOnly.has(k)).sort(less);
  const out = [];
  while (ready.length) {
    const k = ready.shift();
    out.push(k);
    for (const s2 of succ.get(k)) {
      const d = (indeg.get(s2) || 1) - 1;
      indeg.set(s2, d);
      if (!d) {
        ready.push(s2);
        ready.sort(less);
      }
    }
  }
  let cyclic = false;
  if (out.length < byKey.size - reworkOnly.size) {
    cyclic = true;
    out.push(...fallbackNodes(order.filter((x2) => !out.includes(nodeKeyOf(x2.n)) && !reworkOnly.has(nodeKeyOf(x2.n))).map((x2) => x2.n)).map(nodeKeyOf));
  }
  const posOf = (k) => {
    const i = out.indexOf(k);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  out.push(...[...reworkOnly].sort((a2, b2) => posOf(reworkSrc.get(a2) || "") - posOf(reworkSrc.get(b2) || "") || (fbIdx.get(a2) ?? 0) - (fbIdx.get(b2) ?? 0)));
  return { columns: out.map((key, index) => {
    const n = byKey.get(key).n;
    return { key, name: str(n.name) || key, optional: false, rework: reworkOnly.has(key), index };
  }), cyclic };
}
function optionalKeys(nodes, edges) {
  const keys = new Set(arr(nodes).map(nodeKeyOf).filter(Boolean));
  const flow = arr(edges).filter((e) => e?.kind !== "rework").map((e) => [str(e?.fromKey), str(e?.toKey)]);
  const has = new Set(flow.map(([a2, b2]) => a2 + "\0" + b2)), preds = /* @__PURE__ */ new Map(), succs = /* @__PURE__ */ new Map();
  for (const [a2, b2] of flow) {
    if (!keys.has(a2) || !keys.has(b2) || a2 === b2) continue;
    if (!preds.has(b2)) preds.set(b2, /* @__PURE__ */ new Set());
    preds.get(b2).add(a2);
    if (!succs.has(a2)) succs.set(a2, /* @__PURE__ */ new Set());
    succs.get(a2).add(b2);
  }
  const out = /* @__PURE__ */ new Set();
  for (const b2 of keys) for (const u of preds.get(b2) || []) for (const w of succs.get(b2) || []) if (has.has(u + "\0" + w)) {
    out.add(b2);
    break;
  }
  return out;
}
function columnTemplate(graph, tasks) {
  let nodes = arr(graph?.nodes), edges = arr(graph?.edges), source = "graph";
  const pubVid = str(graph?.publishedVersionId), latestIsPublished = !graph || !pubVid || graph.versionStatus === "published" || str(graph?.versionId) === pubVid;
  if (!latestIsPublished || !nodes.length) {
    const list = arr(tasks).filter((t) => !pubVid || str(t?.graphVersionId) === pubVid);
    const rebuilt = rebuildFromTasks(pubVid ? list : arr(tasks));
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
    const idToKey = /* @__PURE__ */ new Map();
    for (const n of arr(t?.nodes)) {
      const k = nodeKeyOf(n);
      if (!k) continue;
      if (n?.id != null) idToKey.set(str(n.id), k);
      if (!seen.has(k)) {
        seen.add(k);
        nodes.push({ key: k, name: n?.name, nodeRole: n?.nodeRole, x: n?.x, y: n?.y });
      }
    }
    for (const e of arr(t?.edges)) {
      const a2 = idToKey.get(str(e?.fromId)) || str(e?.fromKey), b2 = idToKey.get(str(e?.toId)) || str(e?.toKey), sig = a2 + "\0" + b2 + "\0" + str(e?.kind);
      if (!a2 || !b2 || edgeSeen.has(sig)) continue;
      edgeSeen.add(sig);
      edges.push({ fromKey: a2, toKey: b2, kind: e?.kind });
    }
  }
  return { nodes, edges };
}
function currentKeyOf(task) {
  const ns = arr(task?.nodes), normal = ns.filter((n) => n?.nodeRole === "normal");
  const notDone = (n) => n?.status !== "done" && n?.status !== "completed" && n?.status !== "terminated";
  const cur = normal.find((n) => n?.status === "running") || normal.find((n) => n?.status === "blocked") || normal.find((n) => notDone(n) && n?.isReady);
  if (cur) return nodeKeyOf(cur);
  if (str(task?.status) !== "terminated") {
    const act = (n) => n?.status === "running" || n?.status === "blocked";
    const start = ns.find((n) => n?.nodeRole === "start"), end = ns.find((n) => n?.nodeRole === "end");
    if (start && act(start)) return nodeKeyOf(start);
    if (end && act(end)) return nodeKeyOf(end);
    return null;
  }
  const next = normal.find(notDone);
  if (next) return nodeKeyOf(next);
  const done = [...normal].reverse().find((n) => !notDone(n));
  return done ? nodeKeyOf(done) : null;
}
function taskColumnKey(task, columns) {
  if (!columns.length) return "";
  const first = columns[0].key, last = columns[columns.length - 1].key, s2 = str(task?.status);
  if (s2 === "todo" || s2 === "not_started") return first;
  if (s2 === "done" || s2 === "completed") return last;
  const key = currentKeyOf(task);
  if (s2 === "terminated") return key && columns.some((c) => c.key === key) ? key : "";
  if (key) {
    if (columns.some((c) => c.key === key)) return key;
    const role = arr(task?.nodes).find((n) => nodeKeyOf(n) === key)?.nodeRole;
    return role === "start" ? first : role === "end" ? last : "";
  }
  return arr(task?.nodes).some((n) => n?.status === "done" || n?.status === "completed") ? last : first;
}
function placeTasks(tasks, columns) {
  const out = /* @__PURE__ */ new Map();
  arr(tasks).forEach((t, order) => {
    if (!t?.id) return;
    const s2 = str(t?.status);
    out.set(str(t.id), { columnKey: taskColumnKey(t, columns) || PIPELINE_OTHER, rank: { attention: Array.isArray(t?.attention) && t.attention.length > 0, active: s2 === "running" || s2 === "paused", updatedAt: ts2(t?.updatedAt), order } });
  });
  return out;
}
function compareByRank(a2, b2) {
  return Number(b2.attention) - Number(a2.attention) || Number(b2.active) - Number(a2.active) || b2.updatedAt - a2.updatedAt || a2.order - b2.order;
}
function pipelineWorkflows(tasks, graphs) {
  const nameOf2 = new Map(arr(graphs).map((g) => [str(g?.id), str(g?.name)]));
  const map = /* @__PURE__ */ new Map();
  for (const t of arr(tasks)) {
    const id = str(t?.graphId);
    if (!id || id === UNGROUPED) continue;
    if (!map.has(id)) map.set(id, { id, name: str(t?.graphName) || nameOf2.get(id) || id, taskCount: 0, openCount: 0, latest: 0 });
    const o2 = map.get(id);
    o2.taskCount++;
    if (isOpen(t)) o2.openCount++;
    o2.latest = Math.max(o2.latest, ts2(t?.updatedAt));
  }
  return [...map.values()].sort((a2, b2) => b2.openCount - a2.openCount || b2.taskCount - a2.taskCount || b2.latest - a2.latest || a2.id.localeCompare(b2.id));
}
function pickWorkflow(options, preferred) {
  const p = str(preferred);
  return p && options.some((o2) => o2.id === p) ? p : options.length ? options[0].id : "";
}
function leadIdOf(t) {
  const l1 = str(t?.l1AgentId);
  if (l1) return l1;
  return str(arr(t?.nodes).find((x2) => x2?.nodeRole === "normal" && str(x2?.assigneeAgentId))?.assigneeAgentId);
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
  const options = (0, import_react15.useMemo)(() => pipelineWorkflows(tasks, graphs), [tasks, graphs]);
  const selected = pickWorkflow(options, preferredId);
  const opt = options.find((o2) => o2.id === selected) || null;
  const graph = (Array.isArray(graphs) ? graphs : []).find((g) => String(g?.id) === selected) || null;
  const own = opt ? tasks.filter((t) => String(t?.graphId) === selected) : [];
  const template = (0, import_react15.useMemo)(() => opt ? columnTemplate(graph, own) : { columns: [], source: "none", cyclic: false }, [graph, opt?.id, own]);
  const placed = (0, import_react15.useMemo)(() => placeTasks(own, template.columns), [own, template]);
  const cols = template.columns;
  const [openedEmpty, setOpenedEmpty] = (0, import_react15.useState)(() => /* @__PURE__ */ new Set());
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
  for (const list of byCol.values()) list.sort((a2, b2) => compareByRank(rankOf(a2), rankOf(b2)));
  const active = /* @__PURE__ */ new Set();
  for (const [k, list] of byCol) if (list.some((t) => taskStatusOf(t) === "running")) active.add(k);
  const headLeads = (list) => {
    const ids = columnLeadIds(list);
    if (!ids.length) return null;
    const agOf = (id) => agents.get(id) || { name: id };
    const names = ids.map((id) => {
      const a2 = agOf(id);
      return String(a2?.displayName || a2?.name || id);
    }).join(" · ");
    if (ids.length === 1) return /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-owner", title: names }, owner(agOf(ids[0]), null, 14));
    return /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-owner pl-pipe-owners", title: names }, ids.slice(0, 3).map((id) => /* @__PURE__ */ import_react15.default.createElement(Avatar, { key: id, agent: agOf(id), size: 14 })));
  };
  const otherCount = (byCol.get(PIPELINE_OTHER) || []).length, ungrouped = tasks.length - options.reduce((n, o2) => n + o2.taskCount, 0);
  const column = (key, name, optional, isOther, rework = false) => {
    const list = byCol.get(key) || [], on2 = active.has(key), empty = !list.length, folded = empty && !openedEmpty.has(key), nameTitle = isOther ? tr("pipeline.otherTitle") : name;
    const leads = headLeads(list);
    const headInner = /* @__PURE__ */ import_react15.default.createElement(import_react15.default.Fragment, null, /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-col-name", title: nameTitle }, name), !folded && leads ? leads : null, optional ? /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-opt" }, tr("pipeline.optional")) : null, rework ? /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-opt" }, tr("pipeline.rework")) : null, /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-count" }, folded ? list.length : pluralText(list.length, tr("tasks.groupCountOne"), tr("tasks.groupCount"))));
    const head = empty ? /* @__PURE__ */ import_react15.default.createElement("button", { type: "button", className: "pl-pipe-col-head", "aria-expanded": !folded, title: folded ? `${name} · ${tr("pipeline.emptyColumn")}` : `${name} · ${tr("pipeline.emptyColumn")}`, onClick: () => toggleEmpty(key) }, headInner) : /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-col-head" }, headInner);
    return /* @__PURE__ */ import_react15.default.createElement("div", { key, className: "pl-pipe-col" + (optional ? " optional" : "") + (on2 ? " active" : "") + (folded ? " folded" : ""), "data-col": key }, head, /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-body" }, list.length ? list.map((t) => {
      const st2 = taskStatusOf(t), flags = Array.isArray(t.attention) ? t.attention : [];
      const meta = [];
      if (t.cycle) meta.push(/* @__PURE__ */ import_react15.default.createElement("span", { key: "cycle", className: "pl-pipe-chip", title: t.cycle }, t.cycle));
      const pri = PriorityCell({ priority: t.priority });
      if (pri) meta.push(pri);
      if (t.module) meta.push(/* @__PURE__ */ import_react15.default.createElement("span", { key: "module", className: "pl-pipe-chip", title: t.module }, t.module));
      const attTitle = tr("pipeline.attentionTitle", { n: flags.length }) + " · " + flags.map((k) => tr(ATTENTION_LABEL[k] || k)).join(" · ");
      return /* @__PURE__ */ import_react15.default.createElement("div", { key: t.id, className: "pl-pipe-card st-" + statusTone(st2) + (flags.length ? " att" : ""), ...pressable(() => openTask(t), { "aria-label": t.title }), title: t.title }, /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-row head" }, /* @__PURE__ */ import_react15.default.createElement("button", { type: "button", className: "pl-id pl-id-copy pl-pipe-id", title: tr("tasks.copyIdTitle"), "aria-label": tr("tasks.copyIdAria", { id: t.displayId }), onClick: (e) => {
        e.stopPropagation();
        if (copyId) copyId(t);
      } }, t.displayId), /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-title" }, t.title)), meta.length ? /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-row meta" }, meta) : null, /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-foot" }, /* @__PURE__ */ import_react15.default.createElement(StatusCell, { row: t, size: 13 }), flags.length ? /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-att", title: attTitle }, flags.length) : null, /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-time" }, /* @__PURE__ */ import_react15.default.createElement(TimeCell, { at: t.updatedAt }))));
    }) : null));
  };
  return /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe" }, /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-bar" }, /* @__PURE__ */ import_react15.default.createElement("select", { className: "pl-select", "aria-label": tr("pipeline.workflowLabel"), value: selected, disabled: !options.length, onChange: (e) => onSelect?.(e.target.value) }, !options.length ? /* @__PURE__ */ import_react15.default.createElement("option", { value: "" }, tr("pipeline.workflowNone")) : null, options.map((o2) => /* @__PURE__ */ import_react15.default.createElement("option", { key: o2.id, value: o2.id }, o2.name))), ungrouped > 0 ? /* @__PURE__ */ import_react15.default.createElement("span", { className: "pl-pipe-hint" }, tr("pipeline.ungrouped", { n: ungrouped })) : null), !opt ? /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-empty" }, /* @__PURE__ */ import_react15.default.createElement("strong", null, tr("pipeline.workflowNone")), tr("pipeline.workflowNoneHint")) : !cols.length || !own.length ? /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-empty" }, /* @__PURE__ */ import_react15.default.createElement("strong", null, opt.name), tr("pipeline.workflowEmpty")) : /* @__PURE__ */ import_react15.default.createElement("div", { className: "pl-pipe-board", role: "list" }, cols.map((c) => column(c.key, c.name, c.optional, false, c.rework)), otherCount ? column(PIPELINE_OTHER, tr("pipeline.other"), false, true) : null));
}

// src/client/features/tasks/NodeTrack.tsx
var import_react16 = __toESM(require_react(), 1);

// src/client/lib/node-track.ts
var TRACK_TONES = {
  completed: { tone: "success", lit: true, dim: false },
  running: { tone: "current", lit: true, dim: false },
  paused: { tone: "current", lit: true, dim: true },
  awaiting: { tone: "warn", lit: true, dim: false },
  blocked: { tone: "danger", lit: true, dim: false },
  not_started: { tone: "off", lit: false, dim: false },
  ready: { tone: "off", lit: false, dim: false },
  unexecuted: { tone: "skip", lit: false, dim: false }
};
function trackToneOf(status) {
  return TRACK_TONES[String(status || "")] || TRACK_TONES.not_started;
}
var isLiveTrackStatus = (status) => ["running", "paused", "awaiting", "blocked"].includes(String(status || ""));
function trackToneClass(status) {
  const t = trackToneOf(status);
  const live = isLiveTrackStatus(status);
  return `tone-${t.tone}${t.lit ? " lit" : ""}${t.dim ? " is-dim" : ""}${live ? " is-live" : ""}`;
}
var TRACK_CELL_MIN_WIDTH = 200;
function trackCardLayout(containerWidth, count, minWidth = TRACK_CELL_MIN_WIDTH) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const min = Number.isFinite(minWidth) && minWidth > 0 ? minWidth : TRACK_CELL_MIN_WIDTH;
  if (!n) return { boxes: [], topZ: 1, overlap: false };
  let w = Number(containerWidth);
  if (!Number.isFinite(w) || w <= 0) w = n * min;
  if (w >= n * min) {
    const each = w / n;
    return { boxes: Array.from({ length: n }, (_, i) => ({ width: each, left: each * i, z: i + 1 })), topZ: n + 1, overlap: false };
  }
  if (n === 1) return { boxes: [{ width: min, left: 0, z: 1 }], topZ: 2, overlap: true };
  const step = (w - min) / (n - 1);
  return { boxes: Array.from({ length: n }, (_, i) => ({ width: min, left: step * i, z: i + 1 })), topZ: n + 1, overlap: true };
}
var isCurrentTrackStatus = (status) => {
  const s2 = String(status || "");
  return s2 === "running" || s2 === "awaiting" || s2 === "blocked";
};
function trackCells(task, statusOf) {
  const raw = Array.isArray(task?.nodes) ? task.nodes : [];
  const normal = raw.filter((n) => !!n && n.nodeRole === "normal");
  const mapped = normal.map((node, i) => {
    const rawSeq = node.displayId == null ? "" : String(node.displayId).trim();
    const seq = rawSeq || String(i + 1);
    const status = String(statusOf(node) || "");
    return { order: i, cell: { id: String(node.id ?? node.displayId ?? seq), seq, status, node } };
  });
  mapped.sort((a2, b2) => {
    const na = Number(a2.cell.seq), nb = Number(b2.cell.seq);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a2.order - b2.order;
  });
  return mapped.map((x2) => x2.cell);
}
function runnerAnchor(taskStatus, cells) {
  if (!cells.length) return null;
  const st2 = String(taskStatus || "");
  if (st2 === "not_started") return { mode: "start", cellIndex: -1, cellId: null, running: true };
  if (st2 === "completed" || st2 === "terminated") return { mode: "end", cellIndex: cells.length, cellId: null, running: false };
  const current = cells.findIndex((c) => isCurrentTrackStatus(c.status));
  if (current >= 0) {
    return { mode: "cell", cellIndex: current, cellId: cells[current].id, running: st2 !== "paused" };
  }
  if (st2 === "paused") {
    const paused = cells.findIndex((c) => c.status === "paused");
    const idx = paused >= 0 ? paused : 0;
    return { mode: "cell", cellIndex: idx, cellId: cells[idx].id, running: false };
  }
  return { mode: "cell", cellIndex: 0, cellId: cells[0].id, running: st2 !== "paused" };
}
function runnerX(anchor, boxes, edgeGap = 10) {
  if (!anchor || !boxes.length) return null;
  if (anchor.mode === "start") return boxes[0].left - edgeGap;
  if (anchor.mode === "end") {
    const last = boxes[boxes.length - 1];
    return last.left + last.width + edgeGap;
  }
  const box = boxes[anchor.cellIndex];
  return box ? box.left + box.width / 2 : null;
}
var floraHash = (seed) => {
  let h5 = 2166136261 >>> 0;
  for (const ch of String(seed ?? "")) {
    h5 ^= ch.charCodeAt(0);
    h5 = Math.imul(h5, 16777619);
  }
  return h5 >>> 0;
};
var floraRand = (hash, n) => {
  let x2 = (hash ^ Math.imul(n + 1, 2654435761)) >>> 0;
  x2 ^= x2 << 13;
  x2 >>>= 0;
  x2 ^= x2 >>> 17;
  x2 ^= x2 << 5;
  x2 >>>= 0;
  return x2 / 4294967296;
};
function trackFlora(trackWidth, seed, passedX) {
  const w = Number(trackWidth);
  if (!Number.isFinite(w) || w <= 0) return [];
  const limit = Number.isFinite(passedX) ? passedX : 0;
  if (limit <= 0) return [];
  const hash = floraHash(seed);
  const items = [];
  let x2 = 6 + floraRand(hash, 0) * 6;
  let i = 0;
  while (x2 < w && i < 400) {
    const kindRand = floraRand(hash, i * 5 + 1);
    const heightRand = floraRand(hash, i * 5 + 2);
    const bladesRand = floraRand(hash, i * 5 + 3);
    const stepRand = floraRand(hash, i * 5 + 4);
    const kind = kindRand < 0.34 ? "flower" : "grass";
    const height = Math.round(kind === "flower" ? 11 + heightRand * 6 : 6 + heightRand * 6);
    const blades = 2 + Math.floor(bladesRand * 3);
    if (x2 <= limit) items.push({ x: Math.round(x2 * 10) / 10, kind, height, blades });
    x2 += (kind === "flower" ? 17 : 13) + stepRand * 9;
    i++;
  }
  return items;
}

// src/client/lib/runner-moves.ts
var RUNNER_MOVE_PARAMS = { runMin: 2600, runMax: 5800, jumpMs: 460, haltMs: 1e3 };
var SPECIAL_MOVES = ["jump", "wipe", "pant", "drink"];
var clamp01 = (v) => !Number.isFinite(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v;
function runnerMoveDuration(move, params = RUNNER_MOVE_PARAMS) {
  if (move === "jump") return params.jumpMs;
  if (move === "wipe" || move === "pant" || move === "drink") return params.haltMs;
  return params.runMin;
}
function runnerMoveState(move, random, params = RUNNER_MOVE_PARAMS) {
  if (move === "run") {
    const t = clamp01(random());
    const duration = params.runMin + Math.round(t * (params.runMax - params.runMin));
    return { move, duration };
  }
  return { move, duration: runnerMoveDuration(move, params) };
}
function nextRunnerMove(state, elapsed, random, params = RUNNER_MOVE_PARAMS) {
  const t = Number.isFinite(elapsed) ? elapsed : 0;
  if (t < state.duration) return state;
  if (state.move === "run") {
    const idx = Math.min(SPECIAL_MOVES.length - 1, Math.floor(clamp01(random()) * SPECIAL_MOVES.length));
    const move = SPECIAL_MOVES[idx];
    return { move, duration: runnerMoveDuration(move, params) };
  }
  return runnerMoveState("run", random, params);
}
function runnerMoveIsHalt(move) {
  return move === "wipe" || move === "pant" || move === "drink";
}

// src/client/features/tasks/NodeTrack.tsx
var agentName = (a2) => String(a2?.displayName || a2?.name || "");
function RunnerFigure({ running, move }) {
  const halt = running && runnerMoveIsHalt(move);
  const cls = "pl-track-runner-figure" + (running ? " run" : " stand") + " move-" + (running ? move : "stand") + (halt ? " is-halt" : "");
  return /* @__PURE__ */ import_react16.default.createElement("span", { className: cls }, /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-runner-pose" }, /* @__PURE__ */ import_react16.default.createElement("svg", { viewBox: "0 0 36 34", width: "34", height: "32", "aria-hidden": "true", focusable: "false" }, /* @__PURE__ */ import_react16.default.createElement("circle", { className: "pl-run-head", cx: "26", cy: "7", r: "3.4" }), /* @__PURE__ */ import_react16.default.createElement("g", { className: "pl-run-torso" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M22.4 11.5 L14 19.5" })), /* @__PURE__ */ import_react16.default.createElement("g", { className: "pl-run-arm back" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M21 12.6 L14.5 10.4 L10.5 13" })), /* @__PURE__ */ import_react16.default.createElement("g", { className: "pl-run-arm front" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M22 12.8 L27.2 17 L31.4 15.2" })), /* @__PURE__ */ import_react16.default.createElement("g", { className: "pl-run-leg back" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M14 19.5 L7.2 20.6 L3.4 27" })), /* @__PURE__ */ import_react16.default.createElement("g", { className: "pl-run-leg front" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M14 19.5 L20.4 24.2 L19.6 31" })))));
}
function GrassGlyph({ blades }) {
  const d = blades >= 4 ? ["M8 17 L4 6", "M8 17 L7 3", "M8 17 L10 4", "M8 17 L13 7"] : blades === 3 ? ["M8 17 L4.4 6.6", "M8 17 L8 3.4", "M8 17 L12 7"] : ["M8 17 L5 6", "M8 17 L11.4 5.4"];
  return /* @__PURE__ */ import_react16.default.createElement("svg", { viewBox: "0 0 16 18", "aria-hidden": "true", focusable: "false" }, d.map((p, i) => /* @__PURE__ */ import_react16.default.createElement("path", { key: i, d: p })));
}
function FlowerGlyph() {
  return /* @__PURE__ */ import_react16.default.createElement("svg", { viewBox: "0 0 16 18", "aria-hidden": "true", focusable: "false" }, /* @__PURE__ */ import_react16.default.createElement("path", { d: "M8 18 L8 8 M8 12 L5 9 M8 11 L11 8" }), /* @__PURE__ */ import_react16.default.createElement("circle", { className: "pl-flora-petal", cx: "8", cy: "5.4", r: "2.7" }), /* @__PURE__ */ import_react16.default.createElement("circle", { className: "pl-flora-center", cx: "8", cy: "5.4", r: "1.1" }));
}
function NodeTrack({ task, agents, ctx, openTask, setToast }) {
  const cells = trackCells(task, nodeDisplayStatus);
  const taskStatus = taskStatusOf(task);
  const anchor = runnerAnchor(taskStatus, cells);
  const [runnerPos, setRunnerPos] = (0, import_react16.useState)(null);
  const [move, setMove] = (0, import_react16.useState)(() => runnerMoveState("run", Math.random));
  const [hoveredId, setHoveredId] = (0, import_react16.useState)(null);
  const [viewport2, setViewport] = (0, import_react16.useState)({ width: 0, min: TRACK_CELL_MIN_WIDTH });
  const [grown, setGrown] = (0, import_react16.useState)({ key: "", x: -Infinity });
  const cellsRef = (0, import_react16.useRef)(null);
  const cellRefs = (0, import_react16.useRef)([]);
  const cellsKey = cells.map((c) => c.id + ":" + c.status).join("|");
  const anchorKey = anchor ? `${anchor.mode}:${anchor.cellIndex}:${anchor.running ? "run" : "stand"}` : "";
  const recalcRunner = () => {
    if (!anchor) {
      setRunnerPos(null);
      return;
    }
    const boxes = [];
    for (let i = 0; i < cells.length; i++) {
      const el = cellRefs.current[i];
      if (!el) {
        setRunnerPos(null);
        return;
      }
      boxes.push({ left: el.offsetLeft, width: el.offsetWidth });
    }
    const next = runnerX(anchor, boxes);
    setRunnerPos((prev) => prev === next ? prev : next);
  };
  const applyLayout = () => {
    const el = cellsRef.current;
    if (el) {
      const width = el.clientWidth;
      const raw = parseFloat(getComputedStyle(el).getPropertyValue("--pl-track-cell-min"));
      const min = Number.isFinite(raw) && raw > 0 ? raw : TRACK_CELL_MIN_WIDTH;
      setViewport((prev) => prev.width === width && prev.min === min ? prev : { width, min });
    }
    recalcRunner();
  };
  useResize(cellsRef, applyLayout, [task.id, task.status, task.updatedAt, cellsKey, anchorKey, viewport2.width, viewport2.min]);
  const running = !!anchor?.running;
  (0, import_react16.useEffect)(() => {
    setMove(runnerMoveState("run", Math.random));
  }, [task.id]);
  (0, import_react16.useEffect)(() => {
    if (!running) setMove((prev) => prev.move === "run" ? prev : runnerMoveState("run", Math.random));
  }, [running]);
  (0, import_react16.useEffect)(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      setMove((prev) => nextRunnerMove(prev, prev.duration, Math.random));
    }, move.duration);
    return () => clearTimeout(timer);
  }, [running, task.id, move.move, move.duration]);
  const floraSeed = String(task.id || task.displayId || "track");
  const grownKey = floraSeed + ":" + viewport2.width;
  (0, import_react16.useEffect)(() => {
    if (runnerPos == null) return;
    setGrown((prev) => {
      if (prev.key !== grownKey) return { key: grownKey, x: runnerPos };
      return runnerPos > prev.x ? { key: grownKey, x: runnerPos } : prev;
    });
  }, [runnerPos, grownKey]);
  const onCellKey = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openTask?.(task);
    }
  };
  const whoOf = (c) => {
    const found = nodeOwnerOf(agents, c.node);
    return { who: found, label: found ? agentName(found) : "—" };
  };
  if (!cells.length) return null;
  const layout = trackCardLayout(viewport2.width, cells.length, viewport2.min);
  const passed = Math.min(viewport2.width, grown.key === grownKey ? grown.x : runnerPos ?? -Infinity);
  const flora = trackFlora(viewport2.width, floraSeed, passed);
  const showDust = running && move.move === "run";
  return /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-scroll" }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-inner" }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-cells", ref: cellsRef }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-runway", "aria-hidden": "true" }), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-flora", "aria-hidden": "true" }, flora.map((f, i) => /* @__PURE__ */ import_react16.default.createElement("span", { key: i, className: "pl-flora-item is-" + f.kind, style: { left: f.x, height: f.height } }, f.kind === "flower" ? /* @__PURE__ */ import_react16.default.createElement(FlowerGlyph, null) : /* @__PURE__ */ import_react16.default.createElement(GrassGlyph, { blades: f.blades })))), cells.map((c, i) => {
    const { who, label } = whoOf(c);
    const statusWord = nodeStatusText(c.status);
    const isHuman = String(c.node.kind || "") === "human" || String(c.node.assigneeKind || "") === "human";
    const sid = String(c.node.assigneeRuntimeSessionId || "");
    const box = layout.boxes[i] || { width: viewport2.min, left: 0, z: i + 1 };
    const role = String(c.node.assigneeRole || "");
    const instance = String(c.node.assigneeSessionName || c.node.assigneeRuntimeName || "");
    const meta = [role, instance].filter(Boolean).join(" · ") || String(c.node.assigneeName || "—");
    const ownerWord = isHuman ? tr("tasks.track.humanSelf") : label;
    const aria = tr("tasks.track.cellAria", { seq: c.seq, name: String(c.node.name || ""), status: statusWord || c.status, owner: ownerWord });
    const person = isHuman ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-person is-human", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react16.default.createElement(KindHumanIco, { size: 26 }), /* @__PURE__ */ import_react16.default.createElement("span", { className: "nm2" }, tr("tasks.track.humanSelf"))) : who ? /* @__PURE__ */ import_react16.default.createElement(
      "button",
      {
        type: "button",
        className: "pl-track-person" + (sid ? "" : " no-session"),
        title: sid ? tr("tasks.detail.openSession") : tr("tasks.track.noSession"),
        "aria-label": sid ? tr("tasks.openNodeSession", { name: label }) : tr("tasks.track.noSession"),
        onClick: (e) => {
          e.stopPropagation();
          if (!sid) {
            setToast?.({ text: tr("tasks.track.noSession") });
            return;
          }
          if (ctx) openAgentSession(ctx, sid);
        }
      },
      /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-ava" + (sid ? "" : " dim") }, /* @__PURE__ */ import_react16.default.createElement(Avatar, { agent: who, size: 40 })),
      /* @__PURE__ */ import_react16.default.createElement("span", { className: "nm2" }, label)
    ) : /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-person is-empty" }, "—");
    return /* @__PURE__ */ import_react16.default.createElement(
      "div",
      {
        key: c.id,
        ref: (el) => {
          cellRefs.current[i] = el;
        },
        className: "pl-track-cell " + trackToneClass(c.status),
        style: { width: box.width, left: box.left, zIndex: hoveredId === c.id ? layout.topZ : box.z },
        role: "button",
        tabIndex: 0,
        "aria-label": aria,
        onClick: () => openTask?.(task),
        onKeyDown: onCellKey,
        onMouseEnter: () => setHoveredId(c.id),
        onMouseLeave: () => setHoveredId((prev) => prev === c.id ? null : prev)
      },
      /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-left" }, person),
      /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-right" }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-line main" }, /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-seq" }, c.seq), /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-name", title: String(c.node.name || "") }, String(c.node.name || ""))), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-line status" }, /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-dot", "aria-hidden": "true" }), /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-status-txt" }, statusWord)), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-line meta role", title: meta }, /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-meta-txt" }, meta)), /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-line meta time" }, /* @__PURE__ */ import_react16.default.createElement(TimeCell, { at: c.node.assigneeLastActiveAt })))
    );
  }), anchor && runnerPos != null ? /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-track-runner", style: { transform: `translateX(${runnerPos}px)` }, role: "img", "aria-label": tr("tasks.track.runnerAria") }, showDust ? /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-track-fx", "aria-hidden": "true" }, /* @__PURE__ */ import_react16.default.createElement("i", { className: "pl-dust a" }), /* @__PURE__ */ import_react16.default.createElement("i", { className: "pl-dust b" }), /* @__PURE__ */ import_react16.default.createElement("i", { className: "pl-dust c" }), /* @__PURE__ */ import_react16.default.createElement("i", { className: "pl-jet" })) : null, /* @__PURE__ */ import_react16.default.createElement(RunnerFigure, { running, move: move.move })) : null))));
}
function TrackProgress({ task }) {
  const cells = trackCells(task, nodeDisplayStatus);
  const st2 = taskSegments2(task);
  return /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-task-progress" }, /* @__PURE__ */ import_react16.default.createElement("div", { className: "pl-task-progress-cells", "aria-hidden": "true" }, cells.length ? cells.map((c) => /* @__PURE__ */ import_react16.default.createElement("i", { key: c.id, className: "pl-track-pcell " + trackToneClass(c.status) })) : /* @__PURE__ */ import_react16.default.createElement("i", { className: "pl-track-pcell tone-off" })), /* @__PURE__ */ import_react16.default.createElement("span", { className: "pl-task-progress-txt" }, `${st2.done}/${st2.total}`));
}

// src/client/features/tasks/TasksView.tsx
var ts3 = (v) => Number(new Date(v || 0));
var nameOf = (a2) => a2.displayName || a2.name;
var DASH = /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-muted" }, "—");
var EmptyBox = ({ title, hint, children }) => /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-empty" }, /* @__PURE__ */ import_react17.default.createElement("strong", null, title), hint, children);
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
  groups.forEach((g) => g.tasks.sort((a2, b2) => taskRank(a2) - taskRank(b2) || ts3(b2.updatedAt) - ts3(a2.updatedAt)));
  const blocked = (g) => g.tasks.some((t) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
  return groups.sort((a2, b2) => blocked(b2) - blocked(a2) || ts3(b2.latest) - ts3(a2.latest));
}
function TasksView(props) {
  const panel = usePanel();
  const state = props.state ?? panel?.state, agents = props.agents ?? panel?.agents ?? /* @__PURE__ */ new Map();
  const busy = props.busy ?? panel?.busy ?? false, act = props.act ?? panel?.act, ctx = props.ctx ?? panel?.ctx;
  const setToast = props.setToast ?? panel?.setToast, sessionId = props.sessionId ?? panel?.sessionId;
  const { openTask, createTask, setCanvasTaskId, canvasTask, onScopeChange } = props;
  const wsId = String(state.workspace?.id || state.workspace?.path || "default"), bootRef = (0, import_react17.useRef)(null);
  if (bootRef.current === null) bootRef.current = loadWtPrefs(wsId);
  const boot = bootRef.current, bootSet = (v) => new Set(Array.isArray(v) ? v : []);
  const [statusSet, setStatusSet] = (0, import_react17.useState)(() => readTaskFilterPrefs(boot).statusSet);
  const [query, setQuery] = (0, import_react17.useState)(() => typeof boot.query === "string" ? boot.query : "");
  const [colOpen, setColOpen] = (0, import_react17.useState)(false), [pendingCols, setPendingCols] = (0, import_react17.useState)(null);
  const [view, setView] = (0, import_react17.useState)(() => boot.view === "pipeline" ? "pipeline" : "list"), [pipeGraph, setPipeGraph] = (0, import_react17.useState)(() => typeof boot.pipelineGraph === "string" ? boot.pipelineGraph : "");
  const [openedWfs, setOpenedWfs] = (0, import_react17.useState)(() => bootSet(boot.opened)), [closedWfs, setClosedWfs] = (0, import_react17.useState)(() => bootSet(boot.closed));
  const [openTaskId, setOpenTaskId] = (0, import_react17.useState)(() => readOpenTaskId(boot)), [mainW, setMainW] = (0, import_react17.useState)(0);
  const mainRef = (0, import_react17.useRef)(null), rowRefs = (0, import_react17.useRef)(/* @__PURE__ */ new Map()), copyTimerRef = (0, import_react17.useRef)(null);
  const rawCols = Array.isArray(state.taskColumns) ? state.taskColumns.filter((id) => TASK_COLUMN_IDS.includes(id)) : [];
  const serverColumns = rawCols.length ? rawCols : [...TASK_COLUMN_IDS], columns = pendingCols || serverColumns;
  (0, import_react17.useEffect)(() => {
    setPendingCols(null);
  }, [serverColumns.join(",")]);
  const applyColumns = async (next) => {
    setPendingCols(next);
    const r = await act("task.columns.set", { columns: next }, false);
    if (!r.ok) setPendingCols(null);
    return r.ok;
  };
  (0, import_react17.useEffect)(() => {
    saveWtPrefs(wsId, { statusSet, query, view, pipelineGraph: pipeGraph, opened: [...openedWfs], closed: [...closedWfs], tasks: openTaskId ? [openTaskId] : [] });
  }, [wsId, statusSet, query, openTaskId, view, pipeGraph, openedWfs, closedWfs]);
  (0, import_react17.useEffect)(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);
  useResize(mainRef, () => setMainW(mainRef.current?.clientWidth || 0), [canvasTask]);
  const tasks = state.tasks || [], q = query.trim().toLowerCase(), tableWide = mainW >= 720;
  const visible = tasks.filter((t) => matchesTaskFilter(t, statusSet) && taskMatches(t, q));
  const groups = buildGroups(visible);
  const scope = groups.map((g) => ({ graphId: g.gid, graphName: g.name, taskIds: g.tasks.map((t) => String(t.id)) }));
  const scopeKey = JSON.stringify(scope);
  (0, import_react17.useEffect)(() => {
    if (typeof onScopeChange === "function") onScopeChange(scope);
  }, [onScopeChange, scopeKey]);
  const bp = taskBreakpoint(mainW);
  if (canvasTask) return /* @__PURE__ */ import_react17.default.createElement("div", { ref: mainRef, className: "pl-tv " + bp }, /* @__PURE__ */ import_react17.default.createElement(TaskCanvas, { task: canvasTask, agents, onClose: () => setCanvasTaskId(null), backLabel: tr("nav.backTasks") }));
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
  const collapseAll = () => {
    setOpenTaskId(null);
    setOpenedWfs(/* @__PURE__ */ new Set());
    setClosedWfs(new Set(groups.map((g) => g.gid)));
  };
  const toggleTaskOpen = (t, e) => {
    if (e) e.stopPropagation();
    setOpenTaskId((p) => toggleOpenTaskId(p, t.id));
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
    if (hasNodes && !e.target?.closest?.(".pl-tt-title,.pl-tc-title,.pl-tt-exp,.pl-id-copy")) toggleTaskOpen(t, e);
  };
  const leadOf = (t) => agents.get(t.l1AgentId) || agents.get(taskNormalNodes2(t).find((n) => n.assigneeAgentId)?.assigneeAgentId);
  const idBtn = (t) => /* @__PURE__ */ import_react17.default.createElement("button", { type: "button", className: "pl-id pl-id-copy", title: tr("tasks.copyIdTitle"), "aria-label": tr("tasks.copyIdAria", { id: t.displayId }), onClick: (e) => scheduleCopyId(t, e), onDoubleClick: (e) => insertTaskRef(t, e) }, t.displayId);
  const expBtn = (t, open, hasNodes, cls = "pl-tt-exp") => {
    const aria = tr(open ? "tasks.rowCollapseAria" : "tasks.rowExpandAria", { id: t.displayId });
    return /* @__PURE__ */ import_react17.default.createElement("button", { className: cls, "aria-expanded": open, disabled: !hasNodes, "aria-label": aria, title: aria, onClick: (e) => toggleTaskOpen(t, e) }, /* @__PURE__ */ import_react17.default.createElement(FoldIcon, { open, size: 14 }));
  };
  const taskCell = (id, t, cur, lead) => {
    if (id === "id") return idBtn(t);
    if (id === "title") return /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-tt-title", onClick: () => openTask(t), title: t.title }, t.title);
    if (id === "priority") return PriorityCell({ priority: t.priority }) || DASH;
    if (id === "module") return t.module && /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-module", title: t.module }, t.module) || DASH;
    if (id === "stage") return cur && /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-tt-cur " + statusTone(nodeDisplayStatus(cur)), title: cur.name }, cur.name) || DASH;
    if (id === "owner") return lead && owner(lead, null, 22) || DASH;
    if (id === "progress") return /* @__PURE__ */ import_react17.default.createElement(TrackProgress, { task: t });
    if (id === "updated") return /* @__PURE__ */ import_react17.default.createElement(TimeCell, { at: t.updatedAt });
    if (id === "status") return /* @__PURE__ */ import_react17.default.createElement(StatusCell, { row: t, size: 16 });
    return null;
  };
  const groupHeadProps = (grp, cls) => ({ className: cls, ...pressable(() => toggleWf(grp.gid), { "aria-expanded": wfOpen(grp), "aria-label": tr(wfOpen(grp) ? "tasks.collapseGroup" : "tasks.expandGroup", { name: grp.name }) }) });
  const groupHeadInner = (grp) => {
    const agg = groupAggregate(grp.tasks);
    return /* @__PURE__ */ import_react17.default.createElement(import_react17.default.Fragment, null, /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-chev-btn", "aria-hidden": "true" }, /* @__PURE__ */ import_react17.default.createElement(FoldIcon, { open: wfOpen(grp), size: 13 })), /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-wf-name" }, grp.name), /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-count" }, taskCountText(grp.tasks.length)), agg ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-agg" }, agg) : null);
  };
  const emptyAction = (label, primary, onClick) => /* @__PURE__ */ import_react17.default.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-button" + (primary ? " primary" : ""), onClick }, tr(label)));
  const cell = (id, node) => /* @__PURE__ */ import_react17.default.createElement("td", { key: id, className: "pl-ttc-" + id }, node);
  const viewSeg = /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-seg", role: "group", "aria-label": tr("pipeline.viewLabel") }, /* @__PURE__ */ import_react17.default.createElement("button", { className: view === "list" ? "on" : "", "aria-pressed": view === "list", onClick: () => setView("list") }, tr("pipeline.viewList")), /* @__PURE__ */ import_react17.default.createElement("button", { className: view === "pipeline" ? "on" : "", "aria-pressed": view === "pipeline", onClick: () => setView("pipeline") }, tr("pipeline.viewPipeline")));
  return /* @__PURE__ */ import_react17.default.createElement("div", { ref: mainRef, className: "pl-tv " + bp + (view === "pipeline" ? " pl-tv-pipe" : "") }, /* @__PURE__ */ import_react17.default.createElement(DecisionInbox, { state, act, busy, openTask }), /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-task-toolbar" }, /* @__PURE__ */ import_react17.default.createElement(StatusFilterMenu, { statusSet, onChange: setStatusSet }), /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-spacer" }), viewSeg, /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-button pl-icon-btn", title: tr("common.collapseAll"), "aria-label": tr("common.collapseAll"), onClick: collapseAll }, /* @__PURE__ */ import_react17.default.createElement(ChevronsIcon, { up: true })), tableWide ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-addwrap" }, /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-button pl-coltoggle", "aria-haspopup": "dialog", "aria-expanded": colOpen, title: tr("tasks.colButton"), disabled: busy, onClick: () => setColOpen((v) => !v) }, tr("tasks.colButton")), colOpen ? /* @__PURE__ */ import_react17.default.createElement(ColumnPicker, { columns, onApply: applyColumns, onClose: () => setColOpen(false) }) : null) : null, /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: createTask }, tr("tasks.newTask"))), colOpen ? /* @__PURE__ */ import_react17.default.createElement(EscapeCatch, { onEscape: () => setColOpen(false) }) : null, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-task-searchrow" }, /* @__PURE__ */ import_react17.default.createElement("input", { className: "pl-input pl-task-search", type: "search", value: query, placeholder: tr("tasks.searchPlaceholder"), "aria-label": tr("tasks.searchPlaceholder"), onChange: (e) => setQuery(e.target.value) })), !tasks.length ? /* @__PURE__ */ import_react17.default.createElement(EmptyBox, { title: tr("empty.tasksAll"), hint: tr("empty.tasksAllHint") }, emptyAction("tasks.newTask", true, createTask)) : view === "pipeline" ? /* @__PURE__ */ import_react17.default.createElement(PipelineView, { tasks: visible, graphs: state.graphs || [], agents, preferredId: pipeGraph, onSelect: setPipeGraph, openTask, copyId: copyTaskId }) : !visible.length ? /* @__PURE__ */ import_react17.default.createElement(EmptyBox, { title: tr("tasks.emptyFilter"), hint: tr("tasks.emptyFilterHint") }, emptyAction("tasks.clearFilter", false, () => {
    setStatusSet(resetTaskFilter().statusSet);
    setQuery("");
  })) : tableWide ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-card" }, /* @__PURE__ */ import_react17.default.createElement("table", { className: "pl-ttable" }, /* @__PURE__ */ import_react17.default.createElement("colgroup", null, /* @__PURE__ */ import_react17.default.createElement("col", { className: "pl-ttc-exp" }), columns.map((id) => /* @__PURE__ */ import_react17.default.createElement("col", { key: id, className: "pl-ttc-" + id }))), /* @__PURE__ */ import_react17.default.createElement("thead", null, /* @__PURE__ */ import_react17.default.createElement("tr", null, /* @__PURE__ */ import_react17.default.createElement("th", { className: "pl-ttc-exp", "aria-hidden": "true" }), columns.map((id) => /* @__PURE__ */ import_react17.default.createElement("th", { key: id, className: "pl-ttc-" + id, scope: "col" }, tr(TASK_COLUMN_LABELS[id]))))), /* @__PURE__ */ import_react17.default.createElement("tbody", null, groups.map((grp) => /* @__PURE__ */ import_react17.default.createElement(import_react17.default.Fragment, { key: "g-" + grp.gid }, /* @__PURE__ */ import_react17.default.createElement("tr", { className: "pl-wf" }, /* @__PURE__ */ import_react17.default.createElement("td", { colSpan: columns.length + 1 }, /* @__PURE__ */ import_react17.default.createElement("div", { ...groupHeadProps(grp, "pl-flex") }, groupHeadInner(grp)))), wfOpen(grp) ? grp.tasks.map((t) => {
    const cur = taskCurrentNode(t), lead = leadOf(t), open = openTaskId === String(t.id), hasNodes = taskNormalNodes2(t).length > 0;
    return /* @__PURE__ */ import_react17.default.createElement(import_react17.default.Fragment, { key: t.id }, /* @__PURE__ */ import_react17.default.createElement("tr", { className: "pl-task-row", ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) }, /* @__PURE__ */ import_react17.default.createElement("td", { className: "pl-ttc-exp" }, expBtn(t, open, hasNodes)), columns.map((id) => cell(id, taskCell(id, t, cur, lead)))), open && hasNodes ? /* @__PURE__ */ import_react17.default.createElement("tr", { className: "pl-track-row" }, /* @__PURE__ */ import_react17.default.createElement("td", { className: "pl-track-td", colSpan: columns.length + 1 }, /* @__PURE__ */ import_react17.default.createElement(NodeTrack, { task: t, agents, ctx, openTask, setToast }))) : null);
  }) : null))))) : groups.map((grp) => /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-task-group", key: grp.gid }, /* @__PURE__ */ import_react17.default.createElement("div", { ...groupHeadProps(grp, "pl-group-head") }, groupHeadInner(grp)), wfOpen(grp) ? grp.tasks.map((t) => {
    const cur = taskCurrentNode(t), lead = leadOf(t), open = openTaskId === String(t.id), hasNodes = taskNormalNodes2(t).length > 0, st2 = taskSegments2(t);
    return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-task-card", key: t.id, ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) }, expBtn(t, open, hasNodes, "pl-tt-exp pl-tc-exp"), /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-tc-title", onClick: () => openTask(t), title: t.title }, t.title), /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tc-top" }, statusBadge(t.status), taskStatusExtra(t) ? /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-status-extra" }, taskStatusExtra(t)) : null, /* @__PURE__ */ import_react17.default.createElement(TimeCell, { at: t.updatedAt })), /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tc-meta", title: metaJoin([cur ? cur.name : "", lead ? nameOf(lead) : ""]) }, idBtn(t), cur ? /* @__PURE__ */ import_react17.default.createElement(import_react17.default.Fragment, null, /* @__PURE__ */ import_react17.default.createElement("span", { className: "sep" }, "·"), /* @__PURE__ */ import_react17.default.createElement("span", { className: "cur", title: cur.name }, cur.name)) : null, lead ? /* @__PURE__ */ import_react17.default.createElement(import_react17.default.Fragment, null, /* @__PURE__ */ import_react17.default.createElement("span", { className: "sep" }, "·"), owner(lead, null, 18)) : null), /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-tc-prog" }, `${st2.done}/${st2.total}`), open && hasNodes ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tc-track" }, /* @__PURE__ */ import_react17.default.createElement(NodeTrack, { task: t, agents, ctx, openTask, setToast })) : null);
  }) : null)));
}
var OPEN_DELAY = 120;
var CLOSE_DELAY = 260;
var panelSeq = 0;
function StatusFilterMenu({ statusSet, onChange }) {
  const [open, setOpen] = (0, import_react17.useState)(false);
  const wrapRef = (0, import_react17.useRef)(null), timer = (0, import_react17.useRef)(null), hoverOpened = (0, import_react17.useRef)(false);
  const [panelId] = (0, import_react17.useState)(() => "pl-status-pop-" + ++panelSeq);
  const all = isAllStatuses(statusSet), incomplete = isIncompleteStatusSet(statusSet);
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
  (0, import_react17.useEffect)(() => () => clearTimeout(timer.current), []);
  useOutsideClose(wrapRef, () => setOpen(false), { active: open, event: "pointerdown", capture: true });
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-status-filter", ref: wrapRef, onPointerEnter: () => schedule(true, OPEN_DELAY), onPointerLeave: () => schedule(false, CLOSE_DELAY) }, /* @__PURE__ */ import_react17.default.createElement(
    "button",
    {
      type: "button",
      className: "pl-button pl-status-btn" + (all ? "" : " on"),
      "aria-haspopup": "true",
      "aria-expanded": open,
      "aria-controls": panelId,
      title: tr("tasks.filter.statusTitle"),
      onClick: onButtonClick
    },
    /* @__PURE__ */ import_react17.default.createElement("span", { className: "lbl" }, all ? tr("tasks.filter.status") : tr("tasks.filter.statusN", { n: statusSet.length })),
    /* @__PURE__ */ import_react17.default.createElement(WsChevron, { open })
  ), open ? /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-status-pop", id: panelId, role: "group", "aria-label": tr("tasks.filter.status") }, /* @__PURE__ */ import_react17.default.createElement("label", { className: "pl-status-opt pl-status-all" + (all ? " on" : "") }, /* @__PURE__ */ import_react17.default.createElement("input", { type: "checkbox", checked: all, disabled: all, onChange: () => onChange(toggleAllStatuses(statusSet)) }), /* @__PURE__ */ import_react17.default.createElement("span", { className: "txt" }, tr("tasks.filter.selectAll"))), /* @__PURE__ */ import_react17.default.createElement("label", { className: "pl-status-opt pl-status-quick" + (incomplete ? " on" : "") }, /* @__PURE__ */ import_react17.default.createElement("input", { type: "checkbox", checked: incomplete, disabled: incomplete, onChange: () => onChange([...INCOMPLETE_STATUSES]) }), /* @__PURE__ */ import_react17.default.createElement("span", { className: "txt" }, tr("tasks.filter.incomplete"))), /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-status-sep", role: "separator" }), TASK_STATUSES.map((s2) => {
    const on2 = statusSet.includes(s2), last = on2 && statusSet.length === 1;
    const focusable = s2 === "not_started" || s2 === "running";
    const focused = last;
    const focusLabel = focused ? tr("tasks.filter.restoreAll") : tr("tasks.filter.focusOnly", { status: tr(TASK_STATUS_LABEL[s2]) });
    return /* @__PURE__ */ import_react17.default.createElement("div", { key: s2, className: "pl-status-opt pl-status-row" + (on2 ? " on" : "") }, /* @__PURE__ */ import_react17.default.createElement("label", { className: "pl-status-check", title: last ? tr("tasks.filter.keepOne") : void 0 }, /* @__PURE__ */ import_react17.default.createElement("input", { type: "checkbox", checked: on2, disabled: last, onChange: () => onChange(toggleStatus(statusSet, s2)) }), /* @__PURE__ */ import_react17.default.createElement(StatusIcon, { status: s2, size: 13 }), /* @__PURE__ */ import_react17.default.createElement("span", { className: "txt" }, tr(TASK_STATUS_LABEL[s2]))), focusable ? /* @__PURE__ */ import_react17.default.createElement(
      "button",
      {
        type: "button",
        className: "pl-status-focus" + (focused ? " on" : ""),
        title: focusLabel,
        "aria-label": focusLabel,
        "aria-pressed": focused,
        onClick: () => onChange(focusOnlyStatus(statusSet, s2))
      },
      /* @__PURE__ */ import_react17.default.createElement(FocusIcon, { size: 12 })
    ) : null);
  })) : null, open ? /* @__PURE__ */ import_react17.default.createElement(EscapeCatch, { onEscape: () => setOpen(false) }) : null);
}
var clampTreeW = (w) => Math.max(240, Math.min(600, w));
function TaskWorkspace(props) {
  const panel = usePanel(), p = panel ? { ...props, state: props.state ?? panel.state, agents: props.agents ?? panel.agents, act: props.act ?? panel.act, busy: props.busy ?? panel.busy, ctx: props.ctx ?? panel.ctx, setToast: props.setToast ?? panel.setToast, sessionId: props.sessionId ?? panel.sessionId } : props;
  const treeW = typeof props.treeW === "number" ? props.treeW : 320, setTreeW = typeof props.setTreeW === "function" ? props.setTreeW : () => {
  };
  const [railOpen, setRailOpen] = (0, import_react17.useState)(() => loadTreeUi().open !== false), [treeScope, setTreeScope] = (0, import_react17.useState)(null);
  const [barWide, setBarWide] = (0, import_react17.useState)(true), [avail, setAvail] = (0, import_react17.useState)(null), [treeResizing, setTreeResizing] = (0, import_react17.useState)(false);
  const rootRef = (0, import_react17.useRef)(null), cleanupRef = (0, import_react17.useRef)(null);
  const treeData = Array.isArray(p.state.agentTree) ? p.state.agentTree : p.state.agentTree?.roots || p.state.agentTree?.flat || [];
  const treeChats = Array.isArray(p.state.agentChats) ? p.state.agentChats : [];
  const wsName = String(p.state.workspace?.name || "").trim();
  useResize(rootRef, () => {
    const el = rootRef.current;
    if (!el) return;
    const root = el.closest?.(".pl-root") || null;
    setBarWide((el.clientWidth || 0) >= 720);
    const rr = (root || el).getBoundingClientRect();
    let padB = 0;
    try {
      padB = parseFloat(getComputedStyle(root || el).paddingBottom || "0") || 0;
    } catch {
    }
    setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
  }, [], (el) => [el, el.closest?.(".pl-root")]);
  (0, import_react17.useEffect)(() => () => {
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
  return /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-task-layout", ref: rootRef, style: avail ? { height: `${avail}px` } : void 0 }, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-task-main" }, /* @__PURE__ */ import_react17.default.createElement(TasksView, { ...p, barWide, onScopeChange: setTreeScope })), railOpen ? /* @__PURE__ */ import_react17.default.createElement("aside", { className: "pl-tree-col", style: { width: `${treeW}px` } }, /* @__PURE__ */ import_react17.default.createElement(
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
  ), /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tree-col-body" }, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tree-col-head" }, /* @__PURE__ */ import_react17.default.createElement("strong", { title: tr("agents.tree.title") }, wsName ? `${tr("agents.tree.title")} · ${wsName}` : tr("agents.tree.title")), /* @__PURE__ */ import_react17.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-mini pl-tree-collapse", onClick: () => setRail(false), "aria-expanded": true, "aria-label": tr("agents.tree.collapse"), title: tr("agents.tree.collapse") }, "»")), treeData.length || treeChats.length || treeScope !== null ? /* @__PURE__ */ import_react17.default.createElement(AgentTree, { treeData, agents: p.state.agents || [], instances: p.state.instances || [], tasks: p.state.tasks || [], chats: treeChats, scope: treeScope, hideTitle: true, sessionId: p.sessionId, setToast: p.setToast, onOpen: (sid) => openAgentSession(p.ctx, sid) }) : /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tree" }, /* @__PURE__ */ import_react17.default.createElement("div", { className: "pl-tree-empty" }, /* @__PURE__ */ import_react17.default.createElement("strong", null, tr("empty.tree")), /* @__PURE__ */ import_react17.default.createElement("span", null, tr("empty.treeHint")))))) : /* @__PURE__ */ import_react17.default.createElement("button", { className: "pl-tree-rail", onClick: () => setRail(true), "aria-label": tr("agents.tree.expand"), title: tr("agents.tree.expand"), "aria-expanded": false }, /* @__PURE__ */ import_react17.default.createElement("span", { className: "ic" }, "«"), /* @__PURE__ */ import_react17.default.createElement("span", { className: "lbl" }, "Agent")));
}

// src/client/features/tasks/TaskDetailDrawer.tsx
var import_react18 = __toESM(require_react(), 1);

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

// src/client/features/tasks/TaskDetailDrawer.tsx
var DYN_PAGE = 20;
var NOTE_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
var TAB_KEYS = ["b", "c", "d"];
var TABS = [["b", "tasks.detail.tabBasic"], ["c", "tasks.detail.tabWorkspace"], ["d", "tasks.detail.tabFlow"]];
var normalizeNote = (raw) => raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
var smallMuted = (text2, Tag = "span") => /* @__PURE__ */ import_react18.default.createElement(Tag, { className: "pl-muted", style: { fontSize: "var(--pl-font-sm)" } }, text2);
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
  return rows.sort((a2, b2) => String(b2.at || "").localeCompare(String(a2.at || "")));
}
function TaskDetailDrawer(props) {
  const panel = usePanel(), { task, close, onClose, onEdit, runTask: runTask2, leaderSessionId, tick, editOpen, workspacePath } = props;
  const agents = props.agents ?? panel?.agents ?? /* @__PURE__ */ new Map(), act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false;
  const ctx = props.ctx ?? panel?.ctx, setToast = props.setToast ?? panel?.setToast, sessionId = props.sessionId ?? panel?.sessionId;
  const storeTick2 = useStoreTick(), liveTick = tick ?? storeTick2;
  const [fresh, setFresh] = (0, import_react18.useState)(false), [termUnsupported, setTermUnsupported] = (0, import_react18.useState)(false), [drawerW, setDrawerW] = (0, import_react18.useState)(loadDrawerWidth);
  const [dragW, setDragW] = (0, import_react18.useState)(null), [tab, setTab] = (0, import_react18.useState)(loadDrawerTab), [menuOpen, setMenuOpen] = (0, import_react18.useState)(false);
  const [descOpen, setDescOpen] = (0, import_react18.useState)(false), [dynLimit, setDynLimit] = (0, import_react18.useState)(DYN_PAGE);
  const serverNote = normalizeNote(task.note), serverNoteSig = JSON.stringify(serverNote);
  const [note, setNote] = (0, import_react18.useState)(serverNote), [noteEdit, setNoteEdit] = (0, import_react18.useState)(null);
  const panelRef = (0, import_react18.useRef)(null), boxRef = (0, import_react18.useRef)(null), dragCleanupRef = (0, import_react18.useRef)(null), seenTick = (0, import_react18.useRef)(liveTick), closeRef = (0, import_react18.useRef)(onClose || close);
  closeRef.current = onClose || close;
  const closeStable = (0, import_react18.useCallback)(() => closeRef.current?.(), []), rect = useScopeRect(boxRef, scopeRectOf, ".pl-root");
  useDialogFocus(panelRef, closeStable, !editOpen);
  (0, import_react18.useEffect)(() => {
    setDynLimit(DYN_PAGE);
    setNoteEdit(null);
  }, [task.id]);
  (0, import_react18.useEffect)(() => {
    setNote(serverNote);
  }, [task.id, serverNoteSig]);
  (0, import_react18.useEffect)(() => () => {
    dragCleanupRef.current?.();
  }, []);
  (0, import_react18.useEffect)(() => {
    if (rect && panelRef.current) try {
      (panelRef.current.querySelector(FOCUSABLE) || panelRef.current).focus();
    } catch {
    }
  }, [rect]);
  (0, import_react18.useEffect)(() => {
    if (liveTick === seenTick.current) return;
    seenTick.current = liveTick;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), 2e3);
    return () => clearTimeout(t);
  }, [liveTick]);
  useOutsideClose(null, () => setMenuOpen(false), { active: menuOpen, ignore: (t) => Boolean(t?.closest?.(".pl-drawer-more,.pl-drawer-menu")) });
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
  const flowLayout = (0, import_react18.useMemo)(() => {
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
  const dynamics = (0, import_react18.useMemo)(() => buildDynamics(task), [task.notices, task.consults, task.events]);
  const focusNode = runningNode || humanBlocked[0] || normal.find((n) => n.status === "blocked") || readyNode || normal[normal.length - 1] || null;
  const summaryText = finished ? tr(taskStatusOf(task) === "completed" ? "tasks.detail.summaryDone" : "tasks.detail.summaryTerminated", { done: st2.done, total: st2.total }) : focusNode ? tr("tasks.detail.summaryNode", { status: nodeStatusText(nodeDisplayStatus(focusNode)), name: `${focusNode.displayId || ""} ${focusNode.name || ""}`.trim() }) : tr("tasks.detail.noEvents");
  const dynItems = dynamics.slice(0, dynLimit), desc = String(task.description || "");
  const descLong = desc.length > 320 || desc.split("\n").length > 8, currentLabel = focusNode ? String(focusNode.name || "") : "", emptyVal = /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-muted" }, tr("tasks.emptyValue"));
  const attrs = [
    [tr("tasks.detail.moduleLabel"), task.module ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-module" }, task.module) : emptyVal],
    [tr("tasks.priorityField"), pri ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-pri p" + task.priority }, pri) : emptyVal],
    [tr("tasks.detail.cycleLabel"), task.cycle ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-cycle" }, task.cycle) : emptyVal],
    [tr("tasks.detail.createdAtLabel"), task.createdAt ? friendlyTimeCell(task.createdAt) : emptyVal],
    [tr("tasks.colUpdated"), friendlyTimeCell(task.updatedAt)],
    [tr("tasks.colProgress"), /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-a-link", title: tr("tasks.detail.tabFlow"), onClick: () => selectTab("d") }, /* @__PURE__ */ import_react18.default.createElement(TaskProgress, { task }))]
  ];
  return /* @__PURE__ */ import_react18.default.createElement("div", { ref: boxRef, className: "pl-drawer", style: scopedStyle(rect), onClick: closeStable }, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-panel", ref: panelRef, style: { width: `${panelW}px` }, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": "true", "aria-label": tr("tasks.detail.title", { id: task.displayId }) }, rect && rect.width >= PL_DRAWER_W.def ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-grip", onPointerDown: startDrag, title: tr("tasks.detail.resizeHint"), role: "separator", "aria-orientation": "vertical" }) : null, fresh ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-fresh", role: "status" }, tr("tasks.detail.fresh")) : null, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-a" }, /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-drawer-close pl-iconbtn", onClick: closeStable, "aria-label": tr("common.close"), title: tr("common.close") }, "✕"), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-a-kicker" }, /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-id" }, task.displayId), task.graphName ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "gk", style: { fontSize: "var(--pl-font-sm)" } }, "· " + task.graphName + (task.graphVersion ? ` v${task.graphVersion}` : "")) : null, /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-spacer" }), statusCell(task.status), taskStatusExtra(task) ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-status-extra" }, taskStatusExtra(task)) : null, /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-button", title: tr("common.edit"), onClick: () => onEdit(task) }, tr("common.edit")), leaderSessionId ? /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-button", title: leaderSessionId, onClick: () => openAgentSession(ctx, leaderSessionId) }, tr("tasks.detail.openSession")) : null, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-more" }, /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-iconbtn", "aria-label": tr("common.more"), "aria-haspopup": "menu", "aria-expanded": menuOpen, title: tr("common.more"), onClick: () => setMenuOpen((v) => !v) }, "⋯"), menuOpen ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-menu pl-drawer-menu", role: "menu" }, /* @__PURE__ */ import_react18.default.createElement(ConfirmButton, { role: "menuitem", className: "pl-mi danger", armedClassName: "", label: tr("tasks.detail.abort"), confirmLabel: tr("tasks.detail.abortTitle"), disabled: finished || busy || termUnsupported, resetMs: 2500, title: tr(termUnsupported ? "tasks.detail.terminateUnsupported" : "tasks.detail.abortDanger"), onConfirm: terminate }), /* @__PURE__ */ import_react18.default.createElement("button", { role: "menuitem", className: "pl-mi", onClick: () => setMenuOpen(false) }, tr("common.cancel"))) : null)), /* @__PURE__ */ import_react18.default.createElement("h2", { className: "pl-a-title" }, task.title), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-a-meta" }, /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-a-owner" }, leadAgent || task.ownerName ? owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, null) : /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-muted" }, tr("common.unassigned"))), /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-a-sep", "aria-hidden": "true" }, "·"), /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-a-node", title: currentLabel }, `${tr("tasks.colCurrent")} · ${currentLabel || tr("tasks.emptyValue")}`), primary ? /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-button primary", disabled: busy, title: primary.title, onClick: primary.run }, primary.label) : null)), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-tabs", role: "tablist", "aria-label": tr("tasks.detail.tabsLabel"), onKeyDown: onTabsKey }, TABS.map(([key, lbl]) => /* @__PURE__ */ import_react18.default.createElement("button", { key, role: "tab", type: "button", className: "pl-tab" + (tab === key ? " on" : ""), "aria-selected": tab === key, tabIndex: tab === key ? 0 : -1, "aria-controls": "pl-pane-" + key, id: "pl-tab-" + key, onClick: () => selectTab(key) }, tr(lbl)))), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-panes" }, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-pane", role: "tabpanel", id: "pl-pane-b", "aria-labelledby": "pl-tab-b", hidden: tab !== "b" }, desc ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-md pl-desc" + (descLong && !descOpen ? " clamp" : ""), dangerouslySetInnerHTML: { __html: renderMarkdown(desc) } }) : /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-muted" }, tr("tasks.detail.descEmpty")), descLong ? /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-desc-toggle", onClick: () => setDescOpen((v) => !v) }, tr(descOpen ? "tasks.detail.descLess" : "tasks.detail.descMore")) : null, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-gsec" }, tr("tasks.detail.groupBasic")), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-attrs" }, attrs.map(([k, v]) => /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-attr", key: k }, /* @__PURE__ */ import_react18.default.createElement("span", { className: "k" }, k), /* @__PURE__ */ import_react18.default.createElement("span", { className: "v" }, v)))), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-gsec" }, tr("tasks.detail.groupNote")), Object.keys(note).length ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-note" }, Object.entries(note).sort(([a2], [b2]) => a2.localeCompare(b2)).map(([k, v]) => /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-note-item", key: k }, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-note-head" }, /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-note-key", title: k }, k), /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-note-acts" }, /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-note-act", onClick: () => setNoteEdit({ key: k, value: String(v), isNew: false, error: null }) }, tr("common.edit")), /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-note-act", title: tr("common.delete"), onClick: () => deleteNoteKey(k) }, tr("common.delete")))), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-md pl-note-val", dangerouslySetInnerHTML: { __html: renderMarkdown(v) } })))) : smallMuted(tr("tasks.note.empty"), "div"), /* @__PURE__ */ import_react18.default.createElement("div", { style: { display: "flex", gap: 8, marginTop: 8 } }, /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-mini", onClick: () => setNoteEdit({ key: "", value: "", isNew: true, error: null }) }, tr("tasks.note.add")), noteEdit ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-muted", style: { fontSize: "var(--pl-font-xs)", alignSelf: "center" } }, tr("tasks.note.hint")) : null), noteEdit ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-note-edit", style: { marginTop: 8 } }, /* @__PURE__ */ import_react18.default.createElement("input", { value: noteEdit.key, placeholder: tr("tasks.note.keyPlaceholder"), disabled: !noteEdit.isNew, onChange: (e) => setNoteEdit({ ...noteEdit, key: e.target.value }) }), /* @__PURE__ */ import_react18.default.createElement("textarea", { rows: 3, value: noteEdit.value, placeholder: tr("tasks.note.valuePlaceholder"), onChange: (e) => setNoteEdit({ ...noteEdit, value: e.target.value }) }), noteEdit.error ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws-banner", role: "alert" }, noteEdit.error) : null, /* @__PURE__ */ import_react18.default.createElement("div", { style: { display: "flex", gap: 8 } }, /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-button primary", onClick: saveNote }, tr("common.save")), /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-button", onClick: () => setNoteEdit(null) }, tr("common.cancel")))) : null, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-gsec dyn" }, tr("tasks.detail.dynamicLabel")), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-dyn" }, dynItems.length ? dynItems.map((row, i) => /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-dyn-row", key: row.id || i, title: row.text }, /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-tl-dot", "aria-hidden": "true" }), row.code ? /* @__PURE__ */ import_react18.default.createElement("code", { className: "pl-dyn-code" }, row.code) : /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-dyn-ev" }, row.text), friendlyTimeCell(row.at))) : /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-dyn-row" }, /* @__PURE__ */ import_react18.default.createElement(StatusIcon, { status: focusNode ? nodeDisplayStatus(focusNode) : "todo", size: 13 }), /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-dyn-ev" }, summaryText), /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-derived" }, tr("tasks.detail.eventDerived")))), dynamics.length > dynLimit ? /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-desc-toggle", onClick: () => setDynLimit((v) => v + DYN_PAGE) }, tr("tasks.detail.dynMore")) : null), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-pane pl-pane-fill", role: "tabpanel", id: "pl-pane-c", "aria-labelledby": "pl-tab-c", hidden: tab !== "c" }, /* @__PURE__ */ import_react18.default.createElement(WorkspaceFiles, { task, setToast, sessionId, ctx, workspacePath })), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-pane pl-pane-fill", role: "tabpanel", id: "pl-pane-d", "aria-labelledby": "pl-tab-d", hidden: tab !== "d" }, nodes.length ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-drawer-flow" }, /* @__PURE__ */ import_react18.default.createElement(FitToBox, { mode: "width" }, /* @__PURE__ */ import_react18.default.createElement(TaskFlowCanvas, { nodes, edges: task.edges || [], agents: agentsById, instance: true, layoutOverride: flowLayout })), /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-canvas-foot" }, /* @__PURE__ */ import_react18.default.createElement(CanvasLegend, null), /* @__PURE__ */ import_react18.default.createElement("span", null, tr("canvas.instanceHint")))) : smallMuted(tr("tasks.detail.noNodes"))))));
}
var HEAD_COLS = [
  ["name", "", "tasks.detail.sortByName", "tasks.detail.sortName"],
  ["size", "pl-ws-hsize", "tasks.file.sizeCol", "tasks.file.sizeCol"],
  ["time", "pl-ws-htime", "tasks.detail.sortByTime", "tasks.file.timeCol"]
];
var topDirs = (d) => new Set((Array.isArray(d?.entries) ? d.entries : []).filter((e) => e.kind === "dir").map((e) => String(e.name)));
var wsRel = (base, abs) => base && abs.startsWith(base + "/") ? abs.slice(base.length + 1) : abs;
var dirSize = (e) => e.kind === "dir" ? e.children?.length || 0 : Number(e.size) || 0;
function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }) {
  const [data, setData] = (0, import_react18.useState)(() => WS_TREE_CACHE.get(task.id) || null);
  const [loading, setLoading] = (0, import_react18.useState)(false), [error, setError] = (0, import_react18.useState)(null), [sortBy, setSortBy] = (0, import_react18.useState)(loadWsSort);
  const [selected, setSelected] = (0, import_react18.useState)(null), [menu, setMenu] = (0, import_react18.useState)(null), [expanded, setExpanded] = (0, import_react18.useState)(() => topDirs(data));
  const seqRef = (0, import_react18.useRef)(0), autoTaskRef = (0, import_react18.useRef)(data ? task.id : null);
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
  (0, import_react18.useEffect)(() => {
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
  (0, import_react18.useEffect)(() => {
    if (!data || autoTaskRef.current === task.id) return;
    autoTaskRef.current = task.id;
    setExpanded(topDirs(data));
  }, [data, task.id]);
  (0, import_react18.useEffect)(() => {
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
  const sortEntries = (list) => [...list || []].sort((a2, b2) => {
    if (a2.kind === "dir" !== (b2.kind === "dir")) return a2.kind === "dir" ? -1 : 1;
    if (sortBy === "size") {
      const diff = dirSize(b2) - dirSize(a2);
      if (diff) return diff;
    } else if (sortBy === "time") {
      const t = String(b2.mtime || "").localeCompare(String(a2.mtime || ""));
      if (t) return t;
    }
    return String(a2.name).localeCompare(String(b2.name), void 0, { numeric: true });
  });
  const rows = [];
  const walk = (list, depth, prefix, parentAbs) => sortEntries(list).forEach((entry) => {
    const rel = prefix ? `${prefix}/${entry.name}` : String(entry.name), abs = `${parentAbs || absRoot}/${entry.name}`;
    const isDir = entry.kind === "dir", open = isDir && expanded.has(rel), kids = isDir && Array.isArray(entry.children) ? entry.children : [];
    const info = { rel: wsRel(base, abs), abs, label: String(entry.name), kind: entry.kind };
    const size = isDir ? kids.length ? tr(kids.length === 1 ? "tasks.detail.dirCountOne" : "tasks.detail.dirCount", kids.length === 1 ? void 0 : { n: kids.length }) : "" : formatBytes(entry.size);
    rows.push(/* @__PURE__ */ import_react18.default.createElement(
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
      /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-ws-chev", "aria-hidden": "true" }, isDir ? /* @__PURE__ */ import_react18.default.createElement(WsChevron, { open }) : null),
      isDir ? /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-ws-ico folder" }, /* @__PURE__ */ import_react18.default.createElement(FolderGlyph, { open })) : /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-ws-ico file", "aria-hidden": "true", dangerouslySetInnerHTML: { __html: fileIconSvg(entry.name, entry.kind) } }),
      /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-ws-name" }, entry.name),
      /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-ws-size" }, size),
      /* @__PURE__ */ import_react18.default.createElement("span", { className: "pl-ws-time", title: timeTitle(entry.mtime) }, friendlyTimeText(entry.mtime))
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
  return /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws" }, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws-pathrow" }, /* @__PURE__ */ import_react18.default.createElement("code", { className: "pl-ws-path", title: absRoot || "", onContextMenu: (e) => openMenu(e, { rel: relRoot, abs: absRoot, label: String(relRoot || "").split("/").pop() || "", kind: "dir" }) }, relRoot || tr("tasks.emptyValue")), /* @__PURE__ */ import_react18.default.createElement("button", { className: "pl-iconbtn", type: "button", onClick: () => load2(true), title: tr("tasks.detail.filesRefresh"), "aria-label": tr("tasks.detail.filesRefresh") }, "⟳")), stateMsg ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws-state" }, stateMsg) : /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws-tree", "aria-label": tr("tasks.detail.workspaceLabel") }, /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws-head" }, HEAD_COLS.map(([k, cls, tip, lbl]) => /* @__PURE__ */ import_react18.default.createElement("button", { key: k, type: "button", className: [cls, sortBy === k && "on"].filter(Boolean).join(" "), title: tr(tip), onClick: () => setSort(k) }, tr(lbl)))), data?.truncated ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ws-banner" }, tr("tasks.detail.filesTruncated")) : null, rows), menu ? /* @__PURE__ */ import_react18.default.createElement("div", { className: "pl-ctxmenu", style: { left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y }, role: "menu", onClick: (e) => e.stopPropagation() }, menuActions.map(([k, fn2]) => /* @__PURE__ */ import_react18.default.createElement("button", { key: k, role: "menuitem", onClick: () => {
    fn2();
    setMenu(null);
  } }, tr(k)))) : null);
}

// src/client/features/tasks/NewTaskDialog.tsx
var import_react20 = __toESM(require_react(), 1);

// src/client/features/workflows/SessionManageModal.tsx
var import_react19 = __toESM(require_react(), 1);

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
  return (content.match(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g) || []).length / content.length > 0.1;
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
  return SKILL_SOURCES.filter((s2) => set.has(s2));
};
var skillMatchesSource = (entry, source) => source === "all" || normalizeSkillSources(entry?.sources).includes(source);
var filterSkillEntriesBySource = (entries2, source) => (Array.isArray(entries2) ? entries2 : []).filter((e) => skillMatchesSource(e, source));
var searchSkillEntries = (entries2, query) => {
  const list = Array.isArray(entries2) ? entries2 : [];
  const needle = String(query || "").trim().toLowerCase();
  return needle ? list.filter((e) => `${String(e?.name || "")} ${String(e?.description || "")}`.toLowerCase().includes(needle)) : [...list];
};
var sortSkillEntries = (entries2, mode) => [...Array.isArray(entries2) ? entries2 : []].sort((a2, b2) => (mode === "refs" ? (b2?.refs?.length || 0) - (a2?.refs?.length || 0) : 0) || String(a2?.name || "").localeCompare(String(b2?.name || "")));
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
  const text2 = String(value ?? "").trim(), parts2 = text2.split("/");
  return Boolean(text2) && text2.length <= NODE_ITEM_MAX && !/\s/.test(text2) && parts2.length === 2 && parts2.every((p) => p.length > 0);
}
function graphConfigWarnings(input = {}) {
  const warnings = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || "?";
    if (parseNodeList(node?.skills_json ?? node?.skillsJson).some((i) => !String(i ?? "").trim())) warnings.push(`节点 ${label} 的 Skills 含空项，运行时会忽略。`);
  }
  return warnings;
}
function bfsReach(adj, root) {
  const seen = /* @__PURE__ */ new Set([root]);
  for (const cur of seen) for (const next of adj.get(cur) || []) seen.add(next);
  return seen;
}
function validateGraphDefinition(input = {}) {
  const errors = [], nodes = Array.isArray(input.nodes) ? input.nodes : [], edges = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter((n) => n.nodeRole === "start"), ends = nodes.filter((n) => n.nodeRole === "end");
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);
  const byKey = new Map(nodes.map((n) => [
    n.key,
    n
  ])), flowOut = new Map(nodes.map((n) => [
    n.key,
    []
  ])), reachOut = new Map(nodes.map((n) => [
    n.key,
    []
  ])), reachIn = new Map(nodes.map((n) => [
    n.key,
    []
  ])), seen = /* @__PURE__ */ new Set();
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
  const [start] = starts, [end] = ends;
  if (start && edges.some((e) => e.toKey === start.key)) errors.push("Start must not have incoming edges.");
  if (end && edges.some((e) => e.fromKey === end.key)) errors.push("End must not have outgoing edges.");
  if (start) {
    for (const n of nodes) if (!bfsReach(
      reachOut,
      start.key
    ).has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  }
  if (end) {
    for (const n of nodes) if (!bfsReach(
      reachIn,
      end.key
    ).has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  }
  const indeg = new Map(nodes.map((n) => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, indeg.get(to) + 1);
  const q = nodes.filter((n) => indeg.get(n.key) === 0).map((n) => n.key);
  for (let i = 0; i < q.length; i++) for (const to of flowOut.get(q[i]) || []) {
    const next = indeg.get(to) - 1;
    indeg.set(to, next);
    if (next === 0) q.push(to);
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
    if (![
      "agent",
      "human",
      "collab"
    ].includes(n.kind)) {
      errors.push(`Node ${n.key} must be an agent, human or collab node.`);
      continue;
    }
    if (sessions.length && !n.sessionKey && sessions.some((x2) => n.kind === "human" ? x2.kind === "human" : x2.kind === "agent" || x2.kind === "l1_owner")) errors.push(`Node ${n.key} has no session.`);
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
  const owners = nodes.map((n) => ({
    label: `节点 ${n.key}`,
    raw: n.ownedSkillsJson ?? n.ownedSkills
  })), seenAgents = /* @__PURE__ */ new Set();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({
      label: `Agent ${n.agentName || n.agentId}`,
      raw: n.agentOwnedSkillsJson
    });
  }
  if (input.defaultL1OwnedSkillsJson !== void 0) owners.push({
    label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ""}`.trim(),
    raw: input.defaultL1OwnedSkillsJson
  });
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills, present = [];
  for (const o2 of owners) {
    if (o2.raw == null) continue;
    const res = validateOwner(o2.raw, { reservedNames, label: o2.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: o2.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}

// src/client/features/workflows/SessionManageModal.tsx
var sessionLabelOf = (s2) => String(s2?.name || s2?.key || "");
function displayAgentForSession(s2, draft, agents) {
  const resolved = resolveSessionAgent(s2, draft, agents);
  if (resolved) return resolved;
  if (s2?.kind === "l1_owner" || s2?.key === "l1") {
    const l1 = l1OwnerOf(draft, agents), id = String(draft?.defaultL1AgentId || "l1");
    return { id, name: id, displayName: l1.name || id, kind: "agent", avatarSeed: id, avatarColor: "#475569" };
  }
  if (s2?.kind === "human") {
    const dn2 = String(s2?.agentName || "").trim() || "Boss";
    return { id: "human", name: "human", displayName: dn2, kind: "human", avatarSeed: "g4t7w2h6", avatarColor: "#475569" };
  }
  const fallbackId = String(s2?.agentId || s2?.key || "");
  return { id: fallbackId, name: fallbackId, displayName: String(s2?.agentName || fallbackId), kind: "agent", avatarSeed: fallbackId || "agent", avatarColor: "#475569" };
}
function sessionOrderOf(draft, agents) {
  const rank = (x2) => x2.kind === "l1_owner" ? 0 : x2.kind === "human" ? 1 : 2;
  return (a2, b2) => {
    if (rank(a2) !== rank(b2)) return rank(a2) - rank(b2);
    if (a2.kind === "agent" && b2.kind === "agent") {
      const aa = displayAgentForSession(a2, draft, agents), ba = displayAgentForSession(b2, draft, agents);
      const an2 = String(aa?.displayName || aa?.name || ""), bn = String(ba?.displayName || ba?.name || "");
      if (an2 !== bn) return an2.localeCompare(bn);
    }
    return String(a2.key).localeCompare(String(b2.key));
  };
}
function SessionAgentInline({ agent, size = 16, badge }) {
  const dn2 = agent ? agent.displayName || agent.name || "" : "", slug = agent?.name || "";
  return /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-session-agent", title: slug ? `${dn2} (${slug})` : dn2 }, /* @__PURE__ */ import_react19.default.createElement(Avatar, { agent, size }), /* @__PURE__ */ import_react19.default.createElement("span", { className: "nm" }, dn2), slug ? /* @__PURE__ */ import_react19.default.createElement("span", { className: "pl-mono slug" }, slug) : null, badge || null);
}
function SessionName({ name, editable, onCommit }) {
  const [editing, setEditing] = (0, import_react19.useState)(false), [val, setVal] = (0, import_react19.useState)(name);
  (0, import_react19.useEffect)(() => {
    setVal(name);
  }, [name]);
  if (!editable) return /* @__PURE__ */ import_react19.default.createElement("span", { className: "pl-session-name fixed" }, name);
  if (!editing) return /* @__PURE__ */ import_react19.default.createElement("button", { type: "button", className: "pl-session-name", title: name, onClick: () => {
    setVal(name);
    setEditing(true);
  } }, name);
  return /* @__PURE__ */ import_react19.default.createElement(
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
  const currentVal = String(value || "").trim(), inheritText = tr("workflows.sessionModelInherit");
  return /* @__PURE__ */ import_react19.default.createElement(
    SearchableCombo,
    {
      value,
      options,
      onSelect: onChange,
      formatValue: formatModelOption,
      placeholder: currentVal ? formatModelOption(currentVal) : inheritText,
      ariaLabel: ariaLabel || tr("workflows.sessionColModel"),
      disabled,
      invalid: Boolean(currentVal) && !isProviderModel(currentVal),
      errorText: tr("workflows.sessionModelInvalid"),
      inheritLabel: inheritText,
      clearLabel: tr("workflows.sessionModelClear")
    }
  );
}
function SessionGridRow({ variant, session, agent, fixed, human, label, model, options, onModelChange, onRename, onRemove, used }) {
  const manage = variant === "manage", p = manage ? "pl-session-modal" : "pl-newtask-models";
  const attrs = manage ? { "data-session-manage": session.key } : { "data-wizard-session": session.key };
  return /* @__PURE__ */ import_react19.default.createElement("div", { className: p + "-row", role: "listitem", ...attrs }, /* @__PURE__ */ import_react19.default.createElement("div", { className: manage ? "pl-session-modal-name" : "pl-newtask-models-name", title: label }, manage ? /* @__PURE__ */ import_react19.default.createElement(SessionName, { name: label, editable: true, onCommit: (v) => onRename?.(v) }) : label), /* @__PURE__ */ import_react19.default.createElement("div", { className: p + "-agent" }, /* @__PURE__ */ import_react19.default.createElement(SessionAgentInline, { agent, size: 18, badge: fixed ? /* @__PURE__ */ import_react19.default.createElement("span", { className: "pl-badge L1" }, "L1") : null })), /* @__PURE__ */ import_react19.default.createElement("div", { className: p + (manage ? "-model" : "-picker") }, /* @__PURE__ */ import_react19.default.createElement(SessionModelPicker, { value: model, options, disabled: human, ariaLabel: `${label} ${tr("workflows.sessionColModel")}`, onChange: onModelChange })), manage ? /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-session-modal-actions" }, /* @__PURE__ */ import_react19.default.createElement("span", { className: "pl-session-used" }, tr("workflows.sessionUsedBy", { n: used || 0 })), /* @__PURE__ */ import_react19.default.createElement(
    "button",
    {
      type: "button",
      className: "pl-mini danger",
      disabled: fixed || (used || 0) > 0,
      title: fixed ? tr("workflows.sessionL1Fixed") : (used || 0) > 0 ? tr("workflows.sessionDeleteBlocked", { n: used }) : tr("common.delete"),
      onClick: onRemove,
      "aria-label": tr("common.delete")
    },
    tr("common.delete")
  )) : null);
}
function SessionManageModal({ draft, agents, catalog, renameSession, removeSession, setSessionModel, onClose }) {
  const list = agents || [], sessions = draft?.sessions || [];
  const order = (0, import_react19.useMemo)(() => sessionOrderOf(draft, list), [draft, list]);
  const modelOptions = (0, import_react19.useMemo)(() => catalogModelOptions(catalog), [catalog]);
  const usageOf2 = (key) => (draft?.nodes || []).filter((n) => n.sessionKey === key).length;
  const cols = ["workflows.sessionColSession", "workflows.sessionColAgent", "workflows.sessionColModel", "workflows.sessionColActions"];
  return /* @__PURE__ */ import_react19.default.createElement(Modal, { onClose, label: tr("workflows.manageSessionsTitle"), scope: true, wide: true }, /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-modal-col pl-session-modal" }, /* @__PURE__ */ import_react19.default.createElement("h2", null, tr("workflows.manageSessionsTitle")), /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-modal-body pl-session-modal-body" }, /* @__PURE__ */ import_react19.default.createElement("p", { className: "pl-ws-desc", style: { marginTop: 0 } }, tr("workflows.manageSessionsDesc")), /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-session-modal-list", role: "list", "aria-label": tr("workflows.manageSessionsTitle") }, /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-session-modal-head", role: "presentation" }, cols.map((k) => /* @__PURE__ */ import_react19.default.createElement("span", { key: k }, tr(k)))), [...sessions].sort(order).map((s2) => {
    const used = usageOf2(s2.key), fixed = s2.kind === "l1_owner" || s2.key === "l1";
    return /* @__PURE__ */ import_react19.default.createElement(
      SessionGridRow,
      {
        key: s2.key,
        variant: "manage",
        session: s2,
        agent: displayAgentForSession(s2, draft, list),
        fixed,
        human: s2.kind === "human",
        label: sessionLabelOf(s2),
        model: s2.model || "",
        options: modelOptions,
        onModelChange: (m) => setSessionModel(s2.key, m),
        onRename: (v) => renameSession(s2.key, v),
        onRemove: () => removeSession(s2.key),
        used
      }
    );
  }))), /* @__PURE__ */ import_react19.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react19.default.createElement("button", { type: "button", className: "pl-button primary", onClick: onClose }, tr("common.close")))));
}

// src/client/features/tasks/NewTaskDialog.tsx
var FIELD_LABELS = { title: "tasks.titleRequired", graph: "tasks.workflowField", desc: "tasks.descLabel" };
function buildDefaultSessionModels(g) {
  const out = {};
  for (const s2 of g?.publishedSessions ?? g?.sessions ?? []) {
    if (s2?.key && s2.kind !== "human") out[String(s2.key)] = String(s2.model || "").trim();
  }
  return out;
}
function NewTaskDialog({ published, agents, sessionId, busy, onClose, onCreate, onGoWorkflows }) {
  const own = (0, import_react20.useMemo)(() => (published || []).filter((g) => !String(g?.id || "").startsWith("shared:")), [published]);
  const [step, setStep] = (0, import_react20.useState)(1);
  const [form, setForm] = (0, import_react20.useState)(() => ({ graphId: own[0]?.id || "", title: "", priority: "2", module: "", cycle: "", description: "" }));
  const [error, setError] = (0, import_react20.useState)(null);
  const [catalog, setCatalog] = (0, import_react20.useState)({ providers: [], skills: [] });
  const [sessionModels, setSessionModels] = (0, import_react20.useState)(() => buildDefaultSessionModels(own[0]));
  const loadedGraphIdRef = (0, import_react20.useRef)(own[0]?.id || "");
  (0, import_react20.useEffect)(() => {
    let alive = true;
    fetchCatalog(sessionId).then((d) => {
      if (alive && d) setCatalog(d);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [sessionId]);
  (0, import_react20.useEffect)(() => {
    if (!form.graphId && own[0]?.id) setForm((f) => ({ ...f, graphId: own[0].id }));
  }, [own, form.graphId]);
  const selectedGraph = (0, import_react20.useMemo)(() => own.find((g) => g.id === form.graphId) || null, [own, form.graphId]);
  const pubView = (0, import_react20.useMemo)(() => {
    if (!selectedGraph) return null;
    return {
      ...selectedGraph,
      defaultL1AgentId: selectedGraph.publishedDefaultL1AgentId ?? selectedGraph.defaultL1AgentId,
      defaultL1Name: selectedGraph.publishedDefaultL1Name ?? selectedGraph.defaultL1Name,
      sessions: selectedGraph.publishedSessions ?? selectedGraph.sessions ?? []
    };
  }, [selectedGraph]);
  (0, import_react20.useEffect)(() => {
    const gid = form.graphId || "";
    if (gid === loadedGraphIdRef.current) return;
    loadedGraphIdRef.current = gid;
    setSessionModels(buildDefaultSessionModels(selectedGraph));
  }, [form.graphId, selectedGraph]);
  const agentList = agents || [];
  const orderedSessions = (0, import_react20.useMemo)(() => pubView ? [...pubView.sessions || []].sort(sessionOrderOf(pubView, agentList)) : [], [pubView, agentList]);
  const modelOptions = (0, import_react20.useMemo)(() => catalogModelOptions(catalog), [catalog]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const missingLabel = () => !form.title.trim() ? FIELD_LABELS.title : !form.graphId || !selectedGraph ? FIELD_LABELS.graph : !form.description.trim() ? FIELD_LABELS.desc : "";
  const goNext = () => {
    const m = missingLabel();
    if (m) {
      setError(tr("validation.requiredField", { field: tr(m) }));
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
    const m = missingLabel();
    if (m) {
      setError(tr("validation.requiredField", { field: tr(m) }));
      setStep(1);
      return;
    }
    const cleaned = {};
    for (const s2 of orderedSessions) {
      if (!s2?.key || s2.kind === "human") continue;
      const model = String(sessionModels[s2.key] ?? "").trim();
      if (model && !isProviderModel(model)) {
        setError(tr("tasks.wizard.invalidModel"));
        return;
      }
      cleaned[String(s2.key)] = model;
    }
    setError(null);
    const r = await onCreate({ ...form, title: form.title.trim(), module: form.module.trim(), cycle: form.cycle.trim(), sessionModels: cleaned });
    if (r && r.ok === false) setError(errText(r.error, r.code));
  };
  const graphTitle = selectedGraph ? selectedGraph.publishedVersion != null ? `${selectedGraph.name} v${selectedGraph.publishedVersion}` : selectedGraph.name : "";
  const actions = (lbl, onPrimary, disabled, left) => /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-newtask-actions" }, left || null, left ? /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-spacer" }) : null, /* @__PURE__ */ import_react20.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react20.default.createElement("button", { type: "button", className: "pl-button primary", disabled, onClick: onPrimary }, tr(lbl)));
  const errorBox = (style) => error ? /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-error", style }, error) : null;
  const onPriorityKey = (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const cur = Number(form.priority), next = (cur + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? 4 : 1)) % 5;
    setForm((f) => ({ ...f, priority: String(next) }));
    e.currentTarget.querySelector(`[data-pri="${next}"]`)?.focus();
  };
  const steps = [[1, "tasks.wizard.stepBasic"], [2, "tasks.wizard.stepModels"]];
  return /* @__PURE__ */ import_react20.default.createElement(Modal, { onClose, label: tr("tasks.newTask"), wide: step === 2 }, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-modal-col pl-newtask-wizard" }, /* @__PURE__ */ import_react20.default.createElement("h2", null, tr("tasks.newTask")), own.length ? /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-wizard-steps", role: "list", "aria-label": tr("tasks.newTask") }, steps.map(([n, key], i) => /* @__PURE__ */ import_react20.default.createElement(import_react20.default.Fragment, { key: n }, i ? /* @__PURE__ */ import_react20.default.createElement("span", { className: "pl-wizard-sep", "aria-hidden": "true" }) : null, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-wizard-step" + (step === n ? " active" : n === 1 ? " done" : ""), role: "listitem", "aria-current": step === n ? "step" : void 0 }, /* @__PURE__ */ import_react20.default.createElement("span", { className: "num" }, n), /* @__PURE__ */ import_react20.default.createElement("span", { className: "lbl" }, tr(key)))))) : null, !own.length ? /* @__PURE__ */ import_react20.default.createElement(import_react20.default.Fragment, null, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-newtask-note" }, tr("tasks.newTaskBlocked")), actions("tasks.goWorkflows", () => onGoWorkflows())) : step === 1 ? /* @__PURE__ */ import_react20.default.createElement(import_react20.default.Fragment, null, /* @__PURE__ */ import_react20.default.createElement(Field, { id: "pl-newtask-title", label: tr("tasks.titleRequired") }, /* @__PURE__ */ import_react20.default.createElement("input", { id: "pl-newtask-title", className: "pl-input", value: form.title, placeholder: tr("tasks.titlePlaceholder"), "aria-required": "true", onChange: set("title") })), /* @__PURE__ */ import_react20.default.createElement(Field, { id: "pl-newtask-graph", label: tr("tasks.workflowField") }, /* @__PURE__ */ import_react20.default.createElement("select", { id: "pl-newtask-graph", className: "pl-select", value: form.graphId, onChange: set("graphId") }, /* @__PURE__ */ import_react20.default.createElement("optgroup", { label: tr("workflows.srcOwn") }, own.map((g) => /* @__PURE__ */ import_react20.default.createElement("option", { key: g.id, value: g.id }, g.publishedVersion != null ? `${g.name} v${g.publishedVersion}` : g.name))))), /* @__PURE__ */ import_react20.default.createElement(Field, { id: "pl-newtask-priority", label: tr("tasks.priorityField") }, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-pri-pick", role: "radiogroup", "aria-label": tr("tasks.priorityField"), onKeyDown: onPriorityKey }, [0, 1, 2, 3, 4].map((pr2) => /* @__PURE__ */ import_react20.default.createElement(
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
  )))), /* @__PURE__ */ import_react20.default.createElement(Field, { id: "pl-newtask-module", label: tr("tasks.detail.moduleLabel") }, /* @__PURE__ */ import_react20.default.createElement("input", { id: "pl-newtask-module", className: "pl-input", maxLength: 100, value: form.module, onChange: set("module") })), /* @__PURE__ */ import_react20.default.createElement(Field, { id: "pl-newtask-cycle", label: tr("tasks.cycleField") }, /* @__PURE__ */ import_react20.default.createElement("input", { id: "pl-newtask-cycle", className: "pl-input", value: form.cycle, placeholder: tr("tasks.cyclePlaceholder"), onChange: set("cycle") })), /* @__PURE__ */ import_react20.default.createElement(Field, { id: "pl-newtask-desc", label: tr("tasks.descField") }, /* @__PURE__ */ import_react20.default.createElement("textarea", { id: "pl-newtask-desc", className: "pl-textarea", value: form.description, placeholder: tr("tasks.descPlaceholder"), "aria-required": "true", onChange: set("description") })), errorBox({ marginBottom: 10 }), actions("tasks.wizard.next", goNext, busy)) : /* @__PURE__ */ import_react20.default.createElement(import_react20.default.Fragment, null, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-modal-body pl-newtask-models-body" }, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-newtask-wf-bar" }, /* @__PURE__ */ import_react20.default.createElement("span", { className: "wf" }, graphTitle), /* @__PURE__ */ import_react20.default.createElement("span", { className: "hint" }, tr("tasks.wizard.modelsDesc"))), orderedSessions.length ? /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-newtask-models-list", role: "list", "aria-label": tr("tasks.wizard.stepModels") }, /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-newtask-models-head", role: "presentation" }, /* @__PURE__ */ import_react20.default.createElement("span", null, tr("workflows.sessionColSession")), /* @__PURE__ */ import_react20.default.createElement("span", null, tr("workflows.sessionColAgent")), /* @__PURE__ */ import_react20.default.createElement("span", null, tr("workflows.sessionColModel"))), orderedSessions.map((s2) => /* @__PURE__ */ import_react20.default.createElement(
    SessionGridRow,
    {
      key: s2.key,
      variant: "wizard",
      session: s2,
      agent: displayAgentForSession(s2, pubView, agentList),
      fixed: s2.kind === "l1_owner" || s2.key === "l1",
      human: s2.kind === "human",
      label: sessionLabelOf(s2),
      model: sessionModels[s2.key] ?? "",
      options: modelOptions,
      onModelChange: (m) => {
        setError(null);
        setSessionModels((prev) => ({ ...prev, [s2.key]: m }));
      }
    }
  ))) : /* @__PURE__ */ import_react20.default.createElement("div", { className: "pl-newtask-note" }, tr("tasks.wizard.emptySessions"))), errorBox({ marginTop: 10 }), actions("common.create", submit, busy, /* @__PURE__ */ import_react20.default.createElement("button", { type: "button", className: "pl-button", disabled: busy, onClick: goPrev }, tr("tasks.wizard.prev"))))));
}

// src/client/features/settings/WorkspaceSettingsPage.tsx
var import_react21 = __toESM(require_react(), 1);
var WS_MENU_GROUPS = [{ id: "preferences", key: "ws.nav.preferences" }, { id: "appearance", key: "ws.nav.appearance" }, { id: "overview", key: "ws.nav.overview" }];
var Panel = ({ id, title, desc, headRight, children }) => /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-card pl-ws-panel", id }, headRight ? /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-subhead" }, /* @__PURE__ */ import_react21.default.createElement("h3", { style: { margin: 0 } }, tr(title)), headRight) : /* @__PURE__ */ import_react21.default.createElement("h3", null, tr(title)), /* @__PURE__ */ import_react21.default.createElement("p", { className: "pl-ws-desc" }, tr(desc)), children);
var Stage = ({ label, children }) => /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-stage", role: "tabpanel", "aria-label": label }, children);
var KvList = ({ rows }) => /* @__PURE__ */ import_react21.default.createElement(import_react21.default.Fragment, null, rows.map(([k, v]) => /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-kv", key: k }, /* @__PURE__ */ import_react21.default.createElement("span", null, tr(k)), v)));
var PathCode = ({ path }) => /* @__PURE__ */ import_react21.default.createElement("code", { title: path }, String(path || "—"));
var SegRow = ({ label, items, active, onSelect }) => /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-setting-row" }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-setting-meta" }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "lbl" }, label)), /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-setting-ctl" }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-seg", role: "group", "aria-label": label }, items.map(([v, text2]) => /* @__PURE__ */ import_react21.default.createElement("button", { key: v, type: "button", className: active === v ? "on" : "", "aria-pressed": active === v, onClick: () => onSelect(v) }, text2)))));
function PreferencesSection({ state, act, busy, agents, agentLabel }) {
  const savedOwner = String(state?.workspaceSettings?.defaultL1Agent || ""), [ownerDraft, setOwnerDraft] = (0, import_react21.useState)(savedOwner);
  (0, import_react21.useEffect)(() => {
    setOwnerDraft(savedOwner);
  }, [savedOwner]);
  const serverColumns = (0, import_react21.useMemo)(() => {
    const raw = Array.isArray(state?.taskColumns) ? state.taskColumns.filter((id) => TASK_COLUMN_IDS.includes(id)) : [];
    return raw.length ? raw : [...TASK_COLUMN_IDS];
  }, [state?.taskColumns]);
  return /* @__PURE__ */ import_react21.default.createElement(Stage, { label: tr("ws.nav.preferences") }, /* @__PURE__ */ import_react21.default.createElement(Panel, { id: "pl-ws-sec-owner", title: "ws.defaultOwnerTitle", desc: "ws.defaultOwnerHint" }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-owner-bar" }, /* @__PURE__ */ import_react21.default.createElement("select", { id: "pl-ws-default-owner", className: "pl-select", "aria-label": tr("ws.defaultOwnerTitle"), value: ownerDraft, onChange: (e) => setOwnerDraft(e.target.value) }, /* @__PURE__ */ import_react21.default.createElement("option", { value: "" }, tr("ws.defaultOwnerUnset")), agents.map((a2) => /* @__PURE__ */ import_react21.default.createElement("option", { key: a2.id, value: a2.id }, agentLabel(a2)))), /* @__PURE__ */ import_react21.default.createElement("button", { className: "pl-button primary", disabled: busy || ownerDraft === savedOwner, onClick: () => act("workspace.defaultL1Agent.set", { agentId: ownerDraft }, tr("ws.toastSaved")) }, tr("common.save")))), /* @__PURE__ */ import_react21.default.createElement(Panel, { id: "pl-ws-sec-columns", title: "ws.columnsTitle", desc: "ws.columnsDesc", headRight: /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-muted", style: { fontSize: "var(--pl-font-xs)", fontWeight: 400 } }, tr("tasks.colDragHint")) }, /* @__PURE__ */ import_react21.default.createElement(ColumnOrderList, { columns: serverColumns, onApply: async (next) => (await act("task.columns.set", { columns: next }, tr("ws.toastSaved"))).ok, variant: "inline" })));
}
function AppearanceSection() {
  const theme = usePluginTheme(), lang = useLang(), langLabel = (l3) => l3 === "zh" ? LANG_BUTTON_PARTS[0] || "中文" : LANG_BUTTON_PARTS[1] || "EN";
  return /* @__PURE__ */ import_react21.default.createElement(Stage, { label: tr("ws.nav.appearance") }, /* @__PURE__ */ import_react21.default.createElement(Panel, { id: "pl-ws-sec-appearance", title: "ws.appearanceTitle", desc: "ws.appearanceDesc" }, /* @__PURE__ */ import_react21.default.createElement(SegRow, { label: tr("ws.appearanceThemeLabel"), active: theme.mode, onSelect: setPluginTheme, items: PL_THEME_MODES.map((m) => [m, tr("theme." + m)]) }), /* @__PURE__ */ import_react21.default.createElement(SegRow, { label: tr("ws.appearanceLangLabel"), active: lang, onSelect: setLang, items: PL_LANGS.map((l3) => [l3, langLabel(l3)]) })));
}
function OverviewSection({ state, act, busy, setToast, ctx, sessionId }) {
  const info = state?.workspaceInfo || {}, [dirsData, setDirsData] = (0, import_react21.useState)(null), [dirsFailed, setDirsFailed] = (0, import_react21.useState)(false);
  const [cfg, setCfg] = (0, import_react21.useState)(() => state?.configFiles ?? null);
  (0, import_react21.useEffect)(() => {
    if (state?.configFiles) setCfg(state.configFiles);
  }, [state?.configFiles]);
  const { run } = useAsyncAction();
  const refreshCfg = async () => {
    const r = await run(() => queryAction("workspace", "config.status", {}, sessionId));
    if (r?.ok && r.data) setCfg(r.data);
  };
  (0, import_react21.useEffect)(() => {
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
  const cfgTs = (v) => v ? /* @__PURE__ */ import_react21.default.createElement("code", { title: String(v) }, formatLocaleDateTime(v)) : /* @__PURE__ */ import_react21.default.createElement("span", null, tr("ws.configNever"));
  const runCfg = async (verb, payload, toast) => {
    await act(verb, payload, toast);
    await refreshCfg();
  };
  return /* @__PURE__ */ import_react21.default.createElement(Stage, { label: tr("ws.nav.overview") }, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-stats", id: "pl-ws-sec-stats" }, [[info.taskCount, "ws.statTasks"], [info.graphCount, "ws.statWorkflows"], [info.agentCount, "ws.statAgents"], [info.humanCount, "ws.statHumans"]].map(([val, k]) => /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-stat", key: k }, /* @__PURE__ */ import_react21.default.createElement("span", { className: "v" }, String(val ?? "—")), /* @__PURE__ */ import_react21.default.createElement("span", { className: "k" }, tr(k))))), /* @__PURE__ */ import_react21.default.createElement(Panel, { id: "pl-ws-sec-info", title: "ws.envPathsTitle", desc: "ws.infoDesc" }, /* @__PURE__ */ import_react21.default.createElement(KvList, { rows: [
    ["ws.infoWorkspacePath", /* @__PURE__ */ import_react21.default.createElement(PathCode, { path: info.workspacePath })],
    ["ws.infoDbPath", /* @__PURE__ */ import_react21.default.createElement(PathCode, { path: info.dbPath })],
    ["ws.taskDirsRootLabel", /* @__PURE__ */ import_react21.default.createElement(PathCode, { path: dirsData?.root || "" })],
    ["ws.infoSchemaVersion", /* @__PURE__ */ import_react21.default.createElement("strong", null, info.schemaVersion == null ? "—" : `v${info.schemaVersion}`)]
  ] })), /* @__PURE__ */ import_react21.default.createElement(Panel, { id: "pl-ws-sec-dirs", title: "ws.taskDirsTitle", desc: "ws.taskDirsDesc" }, dirsFailed ? /* @__PURE__ */ import_react21.default.createElement("p", { className: "pl-muted", role: "alert" }, tr("ws.taskDirsLoadFailed")) : /* @__PURE__ */ import_react21.default.createElement(import_react21.default.Fragment, null, /* @__PURE__ */ import_react21.default.createElement("p", { className: "pl-muted", style: { margin: "0 0 6px", fontSize: "var(--pl-font-xs)" } }, tr("ws.taskDirsNaming")), !dirsData || !dirsData.tasks.length ? /* @__PURE__ */ import_react21.default.createElement("p", { className: "pl-muted" }, tr("ws.taskDirsEmpty")) : /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-taskdirs-list" }, dirsData.tasks.map((item, i) => /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-taskdirs-row", key: item.taskId || i }, /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-id" }, item.displayId || ""), /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-taskdirs-title", title: item.title }, item.title || ""), /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-taskdirs-status" }, taskStatusText(item.status)), item.exists ? /* @__PURE__ */ import_react21.default.createElement("button", { type: "button", className: "pl-taskdirs-path", title: item.dir, "aria-label": tr("ws.taskDirsOpen"), onClick: () => openDir(item.dir) }, item.dir) : /* @__PURE__ */ import_react21.default.createElement("span", { className: "pl-taskdirs-path pl-taskdirs-missing" }, tr("ws.taskDirsMissing"))))))), /* @__PURE__ */ import_react21.default.createElement(Panel, { id: "pl-ws-sec-config", title: "ws.configTitle", desc: "ws.configDesc" }, cfg == null ? /* @__PURE__ */ import_react21.default.createElement("p", { className: "pl-muted", role: "alert" }, tr("ws.taskDirsLoadFailed")) : /* @__PURE__ */ import_react21.default.createElement(import_react21.default.Fragment, null, /* @__PURE__ */ import_react21.default.createElement(KvList, { rows: [
    ["ws.configDirLabel", /* @__PURE__ */ import_react21.default.createElement(PathCode, { path: cfg.dir })],
    ["ws.configAgentFiles", String(cfg.agentCount ?? 0)],
    ["ws.configWorkflowFiles", String(cfg.workflowCount ?? 0)],
    ["ws.configLastExport", cfgTs(cfg.lastExportAt)],
    ["ws.configLastImport", cfgTs(cfg.lastImportAt)]
  ] }), cfg.lastError ? /* @__PURE__ */ import_react21.default.createElement("p", { className: "pl-muted", role: "alert", style: { margin: "6px 0 0" } }, `${tr("ws.configExportError")} · ${cfg.lastError.message || ""}`) : null, /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-owner-bar", style: { marginTop: 10 } }, /* @__PURE__ */ import_react21.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => runCfg("config.export", {}, "toast.configExported") }, tr("ws.configExportBtn")), /* @__PURE__ */ import_react21.default.createElement(ConfirmButton, { className: "pl-button", label: tr("ws.configImportBtn"), confirmLabel: tr("ws.configImportConfirmBtn"), armedTitle: tr("ws.configImportConfirm"), disabled: busy, onConfirm: () => runCfg("config.import", { overwrite: false }, "toast.configImported") })))));
}
function WorkspaceSettingsPage(props) {
  const panel = usePanel();
  const state = props.state ?? panel?.state, act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false;
  const setToast = props.setToast ?? panel?.setToast, ctx = props.ctx ?? panel?.ctx, sessionId = props.sessionId ?? panel?.sessionId;
  const [activeGroup, setActiveGroup] = (0, import_react21.useState)("preferences");
  const selectableAgents = (0, import_react21.useMemo)(() => (state?.agents || []).filter((a2) => a2.kind === "agent" && !/^(clone|shared):/.test(String(a2.id || ""))), [state?.agents]);
  const agentLabel = (a2) => {
    const d = String(a2.displayName || a2.name || ""), n = String(a2.name || "");
    return selectableAgents.filter((x2) => String(x2.displayName || x2.name || "") === d).length > 1 && d !== n ? `${d} (${n})` : d;
  };
  const common = { state, act, busy };
  return /* @__PURE__ */ import_react21.default.createElement("div", { className: "pl-ws-shell" }, /* @__PURE__ */ import_react21.default.createElement("nav", { className: "pl-ws-menu", role: "tablist", "aria-label": tr("ws.sectionNavAria") }, WS_MENU_GROUPS.map((g) => /* @__PURE__ */ import_react21.default.createElement("button", { key: g.id, type: "button", role: "tab", className: activeGroup === g.id ? "on" : "", "aria-selected": activeGroup === g.id, onClick: () => setActiveGroup(g.id) }, tr(g.key)))), activeGroup === "preferences" ? /* @__PURE__ */ import_react21.default.createElement(PreferencesSection, { ...common, agents: selectableAgents, agentLabel }) : activeGroup === "appearance" ? /* @__PURE__ */ import_react21.default.createElement(AppearanceSection, null) : /* @__PURE__ */ import_react21.default.createElement(OverviewSection, { ...common, setToast, ctx, sessionId }));
}

// src/client/features/workflows/WorkflowWorkspace.tsx
var import_react27 = __toESM(require_react(), 1);

// src/client/features/workflows/useWorkflowDraft.tsx
var import_react22 = __toESM(require_react(), 1);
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
  [/^Node (.+) is not reachable from Start\.$/, "connected", "validation.reach.failUnreachable", (m, l3) => ({ node: l3(m[1]) })],
  [/^Node (.+) cannot reach End\.$/, "connected", "validation.reach.failNoExit", (m, l3) => ({ node: l3(m[1]) })],
  [/^Node (.+) must be an agent, human or collab node\.$/, "kinds", "validation.nodeKind.fail", (m, l3) => ({ node: l3(m[1]) })],
  [/^Agent node (.+) needs a prompt\.$/, "agentNodes", "validation.assign.fail", (m, l3) => ({ node: l3(m[1]) })],
  [/^(?:Human node|Node) (.+) needs a (?:matching )?human assignee\.$/, "humanNodes", "validation.humanAssign.fail", (m, l3) => ({ node: l3(m[1]) })],
  [/^Rework edge /, "rework", "validation.rework.fail"],
  [/^Node (.+) has no session\.$/, "sessions", "validation.session.missing.fail", (m, l3) => ({ node: l3(m[1]) })],
  [/^Node (.+) references unknown session (.+)\.$/, "sessions", "validation.session.unknown.fail", (m, l3) => ({ node: l3(m[1]), session: m[2] })],
  [/^Node (.+) session (.+) kind mismatch\.$/, "sessions", "validation.session.kindMismatch.fail", (m, l3) => ({ node: l3(m[1]), session: m[2] })],
  [/^Session (.+) \(agent\) must bind an agent\.$/, "sessions", "validation.session.bindAgent.fail", (m) => ({ session: m[1] })],
  [/^Session (.+) \(l1_owner\) must not bind an agent\.$/, "sessions", "validation.session.l1Agent.fail", (m) => ({ session: m[1] })],
  [/^Session (.+) model (.+) must be in provider\/model format\.$/, "sessions", "validation.session.model.fail", (m) => ({ session: m[1], model: m[2] })],
  [/^Exactly one L1 owner session with key 'l1' is required\.$/, "sessions", "validation.session.l1.fail"],
  [/^Session keys must be unique within a version\.$/, "sessions", "validation.session.dupKey.fail"]
];
function wfValidate(draft, agents) {
  const nodes = draft?.nodes || [], edges = draft?.edges || [], byKey = new Map(nodes.map((n) => [n.key, n])), agentMap = agentById(agents || []), labelOf = (k) => byKey.get(k)?.name || k;
  const l1 = (agents || []).find((a2) => a2.id === draft?.defaultL1AgentId), l1Ok = l1 ? l1.kind !== "human" : !!(draft?.defaultL1AgentId && draft?.defaultL1Name);
  const rawErrors = validateGraphDefinition({
    nodes: nodes.map((n) => {
      const a2 = n.agentId ? agentMap.get(n.agentId) : null, ak = n.assigneeKind || (n.kind === "human" ? "human" : n.agentId ? "agent" : null);
      return { ...n, assigneeKind: n.kind === "collab" && ak === "l1_owner" ? "" : ak, agentKind: a2?.kind, agentName: a2 ? a2.displayName || a2.name : n.agentName };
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
      mark(hit[1], tr(hit[2], hit[3]?.(m, labelOf)));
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
  return { changed: norm.changed, draft: { name: graph.name || "", description: graph.description || "", defaultL1AgentId: graph.defaultL1AgentId || "", defaultL1Name: graph.defaultL1Name || "", sessions: (graph.sessions || []).map((s2) => ({ key: String(s2.key || ""), name: String(s2.name || s2.key || ""), kind: s2.kind || "agent", agentId: s2.agentId || null, model: String(s2.model || "") })), nodes: norm.nodes, edges: (graph.edges || []).map((e) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || "flow", label: e.label || "", guardJson: e.guardJson || "", maxIterations: Number(e.maxIterations) || 0 })) } };
}
function useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }) {
  const boot = (0, import_react22.useRef)(null);
  if (!boot.current) boot.current = initDraft(graph);
  const [draft, setDraft] = (0, import_react22.useState)(boot.current.draft), draftRef = (0, import_react22.useRef)(draft);
  draftRef.current = draft;
  const undoRef = (0, import_react22.useRef)([]), redoRef = (0, import_react22.useRef)([]), dragHistRef = (0, import_react22.useRef)(false), [, bump] = (0, import_react22.useState)(0), syncHist = () => bump((x2) => x2 + 1);
  const baselineRef = (0, import_react22.useRef)(JSON.parse(JSON.stringify(boot.current.draft)));
  const snapshotOf = (d) => JSON.stringify(d);
  const [sel, setSel] = (0, import_react22.useState)(null), [dirty, setDirty] = (0, import_react22.useState)(false), [busy, setBusy] = (0, import_react22.useState)(false), versionRef = (0, import_react22.useRef)(graph.versionId);
  const [version, setVersion] = (0, import_react22.useState)(graph.version), [status, setStatus] = (0, import_react22.useState)(graph.versionStatus), [baseVersion, setBaseVersion] = (0, import_react22.useState)(graph.versionStatus === "published" ? graph.version : null);
  const scopeKey = scope === "global" ? "globalDesign" : "workspace";
  (0, import_react22.useEffect)(() => {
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
  const mutate = (0, import_react22.useCallback)((fn2) => {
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
    const pool = (agents || []).filter((a3) => !isShared(a3.id) && (kind === "human" ? a3.kind === "human" : a3.kind !== "human"));
    const a2 = pool[0], cur = draftRef.current.nodes, maxY = cur.reduce((m, n) => Math.max(m, Number(n.y) || 0), 0), endNode = cur.find((n) => n.nodeRole === "end");
    const beforeEnd = !!endNode && Number(endNode.y) >= maxY - 1, y2 = beforeEnd ? Number(endNode.y) : maxY + 148;
    const node = { key, name: tr(kind === "human" ? "workflows.editor.humanNodeLabel" : "workflows.editor.newNodeLabel"), nodeRole: "normal", kind, prompt: "", outcome: "", assigneeKind: kind === "human" ? "human" : "agent", agentId: a2?.id || null, x: wfAxisX(cur, draftRef.current.edges), y: y2, skills: [], ownedSkills: [], configJson: "{}" };
    mutate((d) => ({ ...d, nodes: [...d.nodes.map((n) => beforeEnd && n.key === endNode.key ? { ...n, y: y2 + 148 } : n), node] }));
    setSel({ kind: "node", key });
    if (!a2) setToast({ text: tr(kind === "human" ? "workflows.editor.noHumans" : "workflows.editor.noAgents"), kind: "error" });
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
      ownedSkills: (n.ownedSkills || []).map((s2) => s2.files && Object.keys(s2.files).length ? { name: s2.name, files: s2.files } : { name: s2.name }),
      configJson: n.configJson || "{}"
    })),
    edges: d.edges.map((e) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || "flow", label: e.label || "", guardJson: isRework(e) ? e.guardJson || void 0 : void 0, maxIterations: isRework(e) ? Math.max(1, Number(e.maxIterations) || 1) : void 0 })),
    /* v0.4 M3：始终随保存提交 sessions——否则 Host 会按指派自动重生成，覆盖用户自定义会话。 */
    sessions: (d.sessions || []).map((s2) => ({ key: s2.key, name: s2.name, kind: s2.kind, agentId: s2.agentId || void 0, model: String(s2.model || "").trim() }))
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
    const s2 = await persist();
    if (!s2.ok) {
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
    const taken = new Set(draftRef.current.sessions.map((s2) => s2.key)), base = graphSessionKeyOf(agentId);
    let k = base, i = 2;
    while (taken.has(k)) k = base + "_" + i++;
    return k;
  };
  const addSession = (agent, nodeKey) => {
    const key = nextSessionKey(agent.id);
    const slug = agent.name || agent.displayName || key;
    const isHuman = agent.kind === "human";
    const siblings = draftRef.current.sessions.filter((s2) => s2.agentId === agent.id).length;
    const name = isHuman ? "human" : siblings === 0 ? `L2 ${slug}` : `L2 ${slug} ${siblings + 1}`;
    mutate((d) => ({ ...d, sessions: [...d.sessions || [], { key, name, kind: "agent", agentId: agent.id, model: "" }] }));
    if (nodeKey) patchNode(nodeKey, { sessionKey: key, assigneeKind: "agent", agentId: agent.id });
    return key;
  };
  const renameSession = (key, name) => mutate((d) => ({ ...d, sessions: d.sessions.map((s2) => s2.key === key ? { ...s2, name } : s2) }));
  const removeSession = (key) => mutate((d) => ({ ...d, sessions: d.sessions.filter((s2) => s2.key !== key) }));
  const setSessionModel = (key, model) => mutate((d) => ({ ...d, sessions: d.sessions.map((s2) => s2.key === key ? { ...s2, model: String(model || "").trim() } : s2) }));
  const { checks } = (0, import_react22.useMemo)(() => wfValidate(draft, agents || []), [draft, agents]);
  return { draft, sel, setSel, dirty, busy, version, status, baseVersion, checks, canUndo: undoRef.current.length > 0, canRedo: redoRef.current.length > 0, mutate, undo, redo, beginDrag, moveNode, patchNode, patchEdge, addNode, addEdge, removeSelection, autoLayout, saveDraft, publish, addSession, renameSession, removeSession, setSessionModel, resetBaseline };
}

// src/client/features/workflows/WorkflowEditor.tsx
var import_react26 = __toESM(require_react(), 1);

// src/client/components/SkillConfigDialog.tsx
var import_react23 = __toESM(require_react(), 1);
var SYSTEM_SOURCES = /* @__PURE__ */ new Set([...RESERVED_SKILL_SOURCES.filter((s2) => s2 !== "runtime"), "custom"]);
var PROJECT_SOURCES = /* @__PURE__ */ new Set(["project-agents", "project-dsh", "project", "workspace", "ws"]);
var byName = (a2, b2) => a2.name.localeCompare(b2.name);
var wsIndex = (data) => (data?.skills || []).map((i) => ({ name: String(i.name || ""), description: String(i.description || "") }));
function skillPoolList(catalog, workspace, wsSkills) {
  const byKey = /* @__PURE__ */ new Map();
  const add = (name, description, source, origin) => {
    if (!name) return;
    const prev = byKey.get(name);
    if (!prev || prev.origin === "system" && origin === "project") byKey.set(name, { name, description: description || prev?.description || "", source, origin });
  };
  for (const i of catalog?.skills || []) {
    const name = String(i?.name || "").trim(), source = String(i?.source || "").trim();
    if (!name || source === "runtime") continue;
    if (workspace && PROJECT_SOURCES.has(source)) add(name, String(i.description || "").trim(), source, "project");
    else if (SYSTEM_SOURCES.has(source)) add(name, String(i.description || "").trim(), source, "system");
  }
  if (workspace) for (const i of wsSkills || []) add(String(i.name || "").trim(), String(i.description || "").trim(), "project-agents", "project");
  return [...byKey.values()].sort((a2, b2) => (a2.origin === "project" ? 0 : 1) - (b2.origin === "project" ? 0 : 1) || byName(a2, b2));
}
var skillReservedNames = (catalog) => [...new Set((catalog?.skills || []).filter((i) => String(i?.name || "").trim() && RESERVED_SKILL_SOURCES.includes(String(i?.source || ""))).map((i) => String(i.name).trim()))];
var CheckSvg = () => /* @__PURE__ */ import_react23.default.createElement("svg", { viewBox: "0 0 12 12", width: 11, height: 11, fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, /* @__PURE__ */ import_react23.default.createElement("path", { d: "M2.2 6.3 4.8 9 9.8 3.2" }));
function SkillRow({ row, expKey, expanded, onExpand, className, dataAttrs, leading, trailing, onKeyDown, highlight, children }) {
  const isOpen2 = expanded === expKey;
  return /* @__PURE__ */ import_react23.default.createElement(
    "div",
    {
      role: "listitem",
      ...dataAttrs,
      "data-skill-exp": expKey,
      className: "pl-skill-item" + (className ? " " + className : "") + (isOpen2 ? " open" : ""),
      tabIndex: 0,
      "aria-expanded": isOpen2,
      onClick: () => onExpand(isOpen2 ? null : expKey),
      onKeyDown
    },
    leading || null,
    /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-item-main" }, children, row.description ? /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-desc" }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-desc-clip" }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-desc-full" }, highlight ? highlight(row.description) : row.description))) : null),
    trailing || null
  );
}
function SkillConfigDialog({ scope, skills, ownedSkills, catalog, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }) {
  const workspace = scope !== "global", dirRef = (0, import_react23.useRef)(null), pickRef = (0, import_react23.useRef)(null);
  const [wsSkills, setWsSkills] = (0, import_react23.useState)(() => (catalog?.ownedSkills || []).map((i) => ({ name: String(i.name || ""), description: String(i.description || "") })));
  const poolSkills = (0, import_react23.useMemo)(() => skillPoolList(catalog, workspace, wsSkills), [catalog, workspace, wsSkills]);
  const poolNames = (0, import_react23.useMemo)(() => poolSkills.map((i) => i.name), [poolSkills]), poolByName = (0, import_react23.useMemo)(() => new Map(poolSkills.map((i) => [i.name, i])), [poolSkills]);
  const reservedNames = (0, import_react23.useMemo)(() => skillReservedNames(catalog), [catalog]);
  const initialOwned = (0, import_react23.useMemo)(() => parseOwnedSkills(ownedSkills).map((s2) => workspace ? { name: s2.name } : { name: s2.name, files: { ...s2.files } }).sort(byName), [ownedSkills, workspace]);
  const [owned, setOwned] = (0, import_react23.useState)(() => initialOwned);
  const [refs, setRefs] = (0, import_react23.useState)(() => {
    const ownedSet = new Set(initialOwned.map((s2) => s2.name));
    return new Set((skills || []).filter((n) => poolNames.includes(n) && !ownedSet.has(n)));
  });
  const [editing, setEditing] = (0, import_react23.useState)(null), [skillQuery, setSkillQuery] = (0, import_react23.useState)("");
  const [expanded, setExpanded] = (0, import_react23.useState)(null);
  const activeSkillEl = () => pickRef.current?.querySelector(`[data-skill-exp="${CSS.escape(expanded || "")}"]`);
  const isActiveSkill = (t) => Boolean(activeSkillEl()?.contains(t instanceof Node ? t : null));
  useOutsideClose(pickRef, () => setExpanded(null), { active: !!expanded, ignore: isActiveSkill });
  useOutsideClose(pickRef, () => setExpanded(null), { active: !!expanded, event: "focusin", ignore: isActiveSkill });
  const q = skillQuery.trim().toLowerCase();
  const matches = (item) => !q || String(item.name || "").toLowerCase().includes(q) || String(item.description || "").toLowerCase().includes(q);
  const hl = (text2) => {
    const raw = String(text2 || "");
    if (!q || !raw.toLowerCase().includes(q)) return raw;
    const i = raw.toLowerCase().indexOf(q);
    return /* @__PURE__ */ import_react23.default.createElement(import_react23.default.Fragment, null, raw.slice(0, i), /* @__PURE__ */ import_react23.default.createElement("mark", { className: "pl-fk-hl" }, raw.slice(i, i + q.length)), raw.slice(i + q.length));
  };
  const [filePath, setFilePath] = (0, import_react23.useState)(""), [confirmName, setConfirmName] = (0, import_react23.useState)(""), [error, setError] = (0, import_react23.useState)(null), [busy, setBusy] = (0, import_react23.useState)(false);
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
    const current = owned.find((s2) => s2.name === name);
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
  const ownedNameSet = (0, import_react23.useMemo)(() => new Set(owned.map((s2) => s2.name)), [owned]);
  const selectedRows = (0, import_react23.useMemo)(() => {
    const rows = [];
    for (const s2 of owned) rows.push({ name: s2.name, description: descOf(s2.name, s2.files), kind: "own" });
    for (const name of refs) {
      if (ownedNameSet.has(name)) continue;
      const hit = poolByName.get(name);
      rows.push({ name, description: hit?.description || "", kind: "ref", origin: hit?.origin });
    }
    return rows.sort((a2, b2) => (a2.kind === "own" ? 0 : 1) - (b2.kind === "own" ? 0 : 1) || byName(a2, b2));
  }, [refs, owned, ownedNameSet, poolByName, wsSkills]);
  const poolRows = (0, import_react23.useMemo)(() => poolSkills.filter((i) => !ownedNameSet.has(i.name) && matches(i)), [poolSkills, ownedNameSet, q]);
  const expandOnKey = (expKey) => (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setExpanded(expanded === expKey ? null : expKey);
    }
  };
  return /* @__PURE__ */ import_react23.default.createElement(Modal, { onClose, label: tr("skills.configTitle"), scope: true, wide: true }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-modal-col pl-skill-modal" }, /* @__PURE__ */ import_react23.default.createElement("h2", null, tr("skills.configTitle")), error ? /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-error", style: { marginBottom: 8, flex: "none" } }, error) : null, editing ? /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-editor" }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-editor-head" }, /* @__PURE__ */ import_react23.default.createElement("h3", null, tr(editing.originalName ? "skills.editingExisting" : "skills.editingNew")), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-mini", onClick: closeEditor }, tr("skills.back"))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-meta" }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-kv" }, /* @__PURE__ */ import_react23.default.createElement("span", null, tr("skills.nameLabel")), /* @__PURE__ */ import_react23.default.createElement("strong", null, editing.name || "—")), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-kv" }, /* @__PURE__ */ import_react23.default.createElement("span", null, tr("skills.descLabel")), /* @__PURE__ */ import_react23.default.createElement("span", null, descOf(editing.name, editing.files) || "—"))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-files" }, Object.keys(editing.files).sort().map((path) => /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-file", key: path }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-file-head" }, /* @__PURE__ */ import_react23.default.createElement("code", null, path), path === "SKILL.md" ? null : /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-mini", onClick: () => removeFile(path) }, tr("skills.fileRemove"))), /* @__PURE__ */ import_react23.default.createElement("textarea", { className: "pl-textarea pl-skill-file-body", value: editing.files[path], spellCheck: false, "aria-label": path, onChange: (e) => setFileContent(path, e.target.value) })))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-addfile" }, /* @__PURE__ */ import_react23.default.createElement("input", { className: "pl-input", value: filePath, placeholder: tr("skills.fileAddPlaceholder"), "aria-label": tr("skills.fileAddPlaceholder"), onChange: (e) => setFilePath(e.target.value) }), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-mini", disabled: !filePath.trim(), onClick: addFile }, tr("skills.fileAdd"))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-button", onClick: closeEditor }, tr("common.cancel")), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-button primary", disabled: busy, onClick: saveEditing }, tr("skills.save")))) : /* @__PURE__ */ import_react23.default.createElement(import_react23.default.Fragment, null, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-pick", ref: pickRef }, /* @__PURE__ */ import_react23.default.createElement("section", { className: "pl-skill-pane pool", "aria-label": tr("skills.poolTitle") }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-pane-head" }, /* @__PURE__ */ import_react23.default.createElement("h3", null, tr("skills.poolTitle"), /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-pick-cnt" }, poolRows.length))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-searchbox" }, /* @__PURE__ */ import_react23.default.createElement(
    "input",
    {
      className: "pl-input pl-skill-search",
      value: skillQuery,
      placeholder: tr("skills.configSearchPlaceholder"),
      "aria-label": tr("skills.configSearchPlaceholder"),
      onKeyDown: (e) => {
        if (e.key === "Escape") setSkillQuery("");
      },
      onChange: (e) => setSkillQuery(e.target.value)
    }
  ), q ? /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-skill-search-clear", "aria-label": tr("common.clear"), title: tr("common.clear"), onClick: () => setSkillQuery("") }, "×") : null), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-pick-list", role: "list" }, poolRows.length ? poolRows.map((item) => {
    const on2 = refs.has(item.name), expKey = "pool:" + item.name;
    return /* @__PURE__ */ import_react23.default.createElement(
      SkillRow,
      {
        key: item.name,
        row: item,
        className: on2 ? "on" : "",
        expKey,
        expanded,
        onExpand: setExpanded,
        highlight: hl,
        dataAttrs: { "data-skill-pool": item.name, "data-skill-origin": item.origin },
        leading: /* @__PURE__ */ import_react23.default.createElement(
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
          on2 ? /* @__PURE__ */ import_react23.default.createElement(CheckSvg, null) : null
        ),
        onKeyDown: (e) => {
          if (e.key === " ") {
            e.preventDefault();
            toggleRef(item.name, !on2);
          } else expandOnKey(expKey)(e);
        }
      },
      /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-row-top" }, /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-name" }, hl(item.name)), item.origin === "project" ? /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-origin" }, tr("skills.tagProject")) : null)
    );
  }) : /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-agent-note" }, q ? tr("skills.emptySearch", { q: skillQuery.trim() }) : tr("skills.emptyRef")))), /* @__PURE__ */ import_react23.default.createElement("section", { className: "pl-skill-pane selected", "aria-label": tr("skills.selectedTitle") }, /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-pane-head" }, /* @__PURE__ */ import_react23.default.createElement("h3", null, tr("skills.selectedTitle"), /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-pick-cnt" }, selectedRows.length))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-pick-list", role: "list" }, selectedRows.length ? selectedRows.map((row) => {
    const isOwn = row.kind === "own", expKey = "sel:" + row.name;
    return /* @__PURE__ */ import_react23.default.createElement(
      SkillRow,
      {
        key: row.name,
        row,
        className: "sel" + (isOwn ? " own" : ""),
        expKey,
        expanded,
        onExpand: setExpanded,
        dataAttrs: { "data-skill-sel": row.name, "data-skill-kind": row.kind },
        onKeyDown: expandOnKey(expKey),
        trailing: !isOwn ? /* @__PURE__ */ import_react23.default.createElement(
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
      },
      /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-sel-top" }, /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-name" }, row.name), /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-kind " + row.kind }, tr(isOwn ? "skills.tagOwn" : "skills.tagRef")), !isOwn && row.origin === "project" ? /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-skill-origin" }, tr("skills.tagProject")) : null),
      isOwn ? /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-skill-own-acts", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-mini", disabled: busy, onClick: () => openEditor(row.name) }, tr("common.edit")), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-mini", disabled: busy, onClick: () => disownOwned(row.name) }, tr("skills.disown")), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-mini danger", disabled: busy, onClick: () => removeOwned(row.name) }, tr(confirmName === row.name ? workspace ? "skills.confirmDeleteOwn" : "skills.confirmDelete" : "common.delete"))) : null
    );
  }) : /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-agent-note" }, tr("skills.emptySelected"))))), /* @__PURE__ */ import_react23.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-button", disabled: busy, onClick: () => dirRef.current?.click() }, tr("skills.upload")), /* @__PURE__ */ import_react23.default.createElement("input", { type: "file", ref: dirRef, multiple: true, webkitdirectory: "", style: { display: "none" }, "aria-label": tr("skills.uploadAria"), onChange: onDirPick }), /* @__PURE__ */ import_react23.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.cancel")), /* @__PURE__ */ import_react23.default.createElement("button", { type: "button", className: "pl-button primary", onClick: apply3 }, tr("common.confirm"))))));
}

// src/client/features/workflows/WorkflowCanvas.tsx
var import_react24 = __toESM(require_react(), 1);
var EDGE = 24;
function WorkflowCanvas({ nodes, edges, agents, defaultL1, sessions, selected, onSelect, editable, onMoveStart, onMove, onConnect, onAvatarPick }) {
  const agentMap = (0, import_react24.useMemo)(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
  const display = (0, import_react24.useMemo)(() => wfPlace(nodes || [], edges || []), [nodes, edges]), rowOf = (0, import_react24.useMemo)(() => wfRows(display, edges || []), [display, edges]);
  const { size, span, pos } = (0, import_react24.useMemo)(() => {
    let w = 340, h5 = 240, minX = 0, minY = 0;
    for (const n of display) {
      const s2 = wfSizeOf(n.nodeRole);
      w = Math.max(w, n.x + s2.w + 34);
      h5 = Math.max(h5, n.y + s2.h + 30);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
    }
    return { size: { w, h: h5 }, span: { minX, minY, w: w - minX, h: h5 - minY }, pos: new Map(display.map((n) => [n.key, n])) };
  }, [display]);
  const wrapRef = (0, import_react24.useRef)(null), canvasRef = (0, import_react24.useRef)(null), movedRef = (0, import_react24.useRef)(false);
  const ptrRef = (0, import_react24.useRef)(null), rafRef = (0, import_react24.useRef)(0), dragMoveRef = (0, import_react24.useRef)(null);
  const [scale, setScale] = (0, import_react24.useState)(1), [link, setLink] = (0, import_react24.useState)(null);
  const selNode = selected?.kind === "node" ? selected.key : null, selEdge = selected?.kind === "edge" ? selected.index : null;
  const fit = () => {
    const el = wrapRef.current;
    if (!el) return;
    const s2 = Math.min(1, (el.clientHeight - 20) / size.h, (el.clientWidth - 28) / size.w);
    setScale(Number.isFinite(s2) && s2 > 0 ? Math.max(0.35, s2) : 1);
  };
  const rectOf2 = () => canvasRef.current?.getBoundingClientRect?.() || null, scrollAt = () => ({ l: wrapRef.current?.scrollLeft || 0, t: wrapRef.current?.scrollTop || 0 });
  const toCanvas = (pt2, origin, sc) => {
    if (!origin) return { x: 0, y: 0 };
    const k = scale > 0 ? scale : 1, sl = scrollAt();
    return { x: ((pt2 == null ? 0 : typeof pt2.clientX === "number" ? pt2.clientX : pt2.x) - origin.left + (sl.l - sc.l)) / k, y: ((pt2 == null ? 0 : typeof pt2.clientY === "number" ? pt2.clientY : pt2.y) - origin.top + (sl.t - sc.t)) / k };
  };
  const nodeAt = (p, skip) => {
    for (let i = display.length - 1; i >= 0; i--) {
      const n = display[i], s2 = wfSizeOf(n.nodeRole);
      if (n.key !== skip && p.x >= n.x && p.x <= n.x + s2.w && p.y >= n.y && p.y <= n.y + s2.h) return n;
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
  (0, import_react24.useEffect)(() => () => stopScroll(), []);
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
  const linkPath = (0, import_react24.useMemo)(() => {
    const a2 = link && pos.get(link.fromKey);
    if (!a2 || !link) return null;
    const s2 = wfSizeOf(a2.nodeRole), x1 = a2.x + s2.w / 2, y1 = a2.y + s2.h, my = (y1 + link.y) / 2;
    return `M${x1},${y1} C${x1},${my} ${link.x},${my} ${link.x},${link.y}`;
  }, [link, pos]);
  const wires = [];
  (edges || []).forEach((e, i) => {
    const a2 = pos.get(e.fromKey), b2 = pos.get(e.toKey);
    if (!a2 || !b2) return;
    const kind = e.kind || "flow", g = wfEdgePath(a2, b2, kind, kind === "rework" ? wfReworkBulge(rowOf, edges, e.fromKey, e.toKey) : 0);
    const label = e.label || (kind === "rework" && e.maxIterations ? tr("canvas.reworkTag", { n: e.maxIterations }) : "");
    wires.push({
      key: "e" + i,
      d: g.d,
      className: "wire" + (kind === "rework" ? " rework" : "") + (selEdge === i ? " sel" : ""),
      markerEnd: kind === "rework" ? "url(#pl-wf-arrow-rework)" : "url(#pl-wf-arrow)",
      hit: (ev) => {
        ev.stopPropagation();
        onSelect?.({ kind: "edge", index: i });
      },
      ...label ? { label, labelClass: "elabel" + (kind === "rework" ? " rework" : ""), labelX: g.lx, labelY: g.ly } : {}
    });
  });
  return /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-wfc-wrap" + (editable ? "" : " readonly"), ref: wrapRef, onClick: () => onSelect?.(null), role: "application", "aria-label": tr(editable ? "workflows.editor.canvasTitle" : "workflows.editor.previewCanvasTitle") }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-wfc-inner", style: { width: Math.round(span.w * scale), height: Math.round(span.h * scale) } }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-wfc", style: { width: span.w, height: span.h, transform: `scale(${scale})`, transformOrigin: "top left" } }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-wfc-frame", ref: canvasRef, style: { position: "absolute", left: -span.minX, top: -span.minY, width: size.w, height: size.h } }, /* @__PURE__ */ import_react24.default.createElement("svg", { viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": "true" }, /* @__PURE__ */ import_react24.default.createElement(CanvasArrows, { arrow: "pl-wf-arrow", loop: "pl-wf-arrow-rework", width: 7 }), /* @__PURE__ */ import_react24.default.createElement(CanvasEdgeLayer, { wires }), linkPath ? /* @__PURE__ */ import_react24.default.createElement("path", { className: "wire sel", d: linkPath, markerEnd: "url(#pl-wf-arrow)" }) : null), display.map((n) => {
    const marker = n.nodeRole === "start" || n.nodeRole === "end", sel = selNode === n.key, btnProps = editable ? { role: "button", tabIndex: 0 } : {};
    if (marker) return /* @__PURE__ */ import_react24.default.createElement(CanvasNodeFrame, { key: n.key, className: "pl-wfc-node pl-wfc-marker" + (n.nodeRole === "end" ? " end" : "") + (sel ? " sel" : ""), style: { left: n.x, top: n.y, width: 46, height: 46 }, attrs: btnProps, onClick: (e) => selectNode(e, n.key), onMouseDown: (e) => down(e, n) }, /* @__PURE__ */ import_react24.default.createElement("span", { className: "ic" }, n.nodeRole === "start" ? "▶" : "■"), /* @__PURE__ */ import_react24.default.createElement("span", { className: "lb" }, n.name || tr(n.nodeRole === "start" ? "canvas.startLabel" : "canvas.endLabel")), editable && n.nodeRole === "start" ? /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-wfc-anchor", title: tr("workflows.editor.dragToConnect"), onMouseDown: (e) => anchorDown(e, n) }) : null);
    const resolved = resolveNodeAgent(n, defaultL1, agentMap, sessions);
    const l1Node = resolved.isL1;
    const agent = resolved.agent;
    const who = l1Node ? resolved.name || tr("workflows.editor.currentL1") : resolved.name || tr("common.unassigned");
    return /* @__PURE__ */ import_react24.default.createElement(CanvasNodeFrame, { key: n.key, className: "pl-wfc-node" + (sel ? " sel" : ""), style: { left: n.x, top: n.y }, attrs: btnProps, onClick: (e) => selectNode(e, n.key), onMouseDown: (e) => down(e, n) }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-wfc-card" + (n.kind === "human" ? " human" : n.kind === "collab" ? " collab" : "") }, /* @__PURE__ */ import_react24.default.createElement("div", { className: "wfc-who" }, agent ? /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-wfc-ava", title: editable ? tr("workflows.inspector.assignField") : void 0, onDoubleClick: editable && onAvatarPick ? (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      onAvatarPick(n.key);
    } : void 0 }, /* @__PURE__ */ import_react24.default.createElement(Avatar, { agent, size: 32 })) : /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-avatar pl-avatar-fallback", style: { width: 32, height: 32, minWidth: 32, borderRadius: 9 } }, l1Node ? "L1" : "?"), /* @__PURE__ */ import_react24.default.createElement("span", { className: "w", title: who }, who)), /* @__PURE__ */ import_react24.default.createElement("div", { className: "n" }, n.name || tr("workflows.editor.unnamedNode")), /* @__PURE__ */ import_react24.default.createElement("div", { className: "badges" }, /* @__PURE__ */ import_react24.default.createElement(NodeKindIcon, { kind: n.kind, size: 10 }), l1Node ? /* @__PURE__ */ import_react24.default.createElement("span", { className: "l1" }, tr("canvas.l1Badge")) : null), /* @__PURE__ */ import_react24.default.createElement("div", { className: "p" + (n.kind !== "human" && !String(n.prompt || "").trim() ? " miss" : "") }, String(n.prompt || "").trim() || tr(n.kind === "human" ? "workflows.editor.humanGate" : "canvas.noPrompt"))), editable && n.nodeRole !== "end" ? /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-wfc-anchor", title: tr("workflows.editor.dragToConnect"), onMouseDown: (e) => anchorDown(e, n) }) : null);
  })))), /* @__PURE__ */ import_react24.default.createElement("div", { className: "pl-wfc-foot", style: { padding: "6px 2px 0" }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react24.default.createElement("button", { className: "pl-mini", onClick: fit, title: tr("workflows.editor.fitAria") }, tr("workflows.editor.fitWindow")), /* @__PURE__ */ import_react24.default.createElement("span", null, tr(editable ? "workflows.editor.editHint" : "workflows.editor.previewHint")), editable ? /* @__PURE__ */ import_react24.default.createElement("span", { className: "pl-wf-foot-hint" }, tr("workflows.editor.autoLayoutHint")) : null));
}

// src/client/features/workflows/WorkflowInspector.tsx
var import_react25 = __toESM(require_react(), 1);
var Fld = ({ label, children, hint, error }) => /* @__PURE__ */ import_react25.default.createElement(Field, { label, hint, error }, children);
var AgentFieldControl = ({ label, agent, fallback, name, desc, placeholder, onOpen, compact }) => compact ? /* @__PURE__ */ import_react25.default.createElement(SearchPick, { compact: true, onOpen, ariaLabel: label }) : /* @__PURE__ */ import_react25.default.createElement(Fld, { label }, /* @__PURE__ */ import_react25.default.createElement(
  SearchPick,
  {
    onOpen,
    name: name || "",
    desc: desc || "",
    placeholder: placeholder || "",
    ariaLabel: label,
    avatar: agent ? /* @__PURE__ */ import_react25.default.createElement(Avatar, { agent, size: 18 }) : null,
    fallback: fallback || "·"
  }
));
var FieldControl = ({ label, value, onChange, valueText, options, rows, placeholder, areaClass }) => /* @__PURE__ */ import_react25.default.createElement(
  FieldBlock,
  {
    label,
    value: valueText === void 0 ? void 0 : /* @__PURE__ */ import_react25.default.createElement(ValueText, { primary: valueText }),
    control: options ? /* @__PURE__ */ import_react25.default.createElement(Select, { value, onChange, ariaLabel: label }, options) : rows ? /* @__PURE__ */ import_react25.default.createElement(TextArea, { value, rows, placeholder, className: areaClass, onChange, ariaLabel: label }) : /* @__PURE__ */ import_react25.default.createElement(TextInput, { value, onChange, ariaLabel: label })
  }
);
function WorkflowInspector({ draft, agents, checks, sel, onSelect, mutate, patchNode, patchEdge, addEdge, removeSelection, onOpenPicker, onOpenSkillConfig, onError, onNewSession, onManageSessions }) {
  const [addTarget, setAddTarget] = (0, import_react25.useState)("");
  (0, import_react25.useEffect)(() => {
    setAddTarget("");
  }, [sel]);
  const list = agents || [], l1Owner = (0, import_react25.useMemo)(() => l1OwnerOf(draft, list), [draft, list]);
  const agentName2 = (a2) => a2 ? a2.displayName || a2.name : "", roleOf = (a2) => String(a2?.name || "").trim() || tr("workflows.inspector.noRole");
  const nodeName = (key) => (draft.nodes.find((n) => n.key === key) || {}).name || key;
  const optionsOf = (pred) => draft.nodes.filter(pred).map((n) => /* @__PURE__ */ import_react25.default.createElement("option", { key: n.key, value: n.key }, n.name || n.key));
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
  const sessionOf = (n) => sessions.find((s2) => s2.key === n.sessionKey) || null;
  const sessionLabel = sessionLabelOf;
  const sessionOrder = (0, import_react25.useMemo)(() => sessionOrderOf(draft, list), [draft, list]);
  const agentSessions = () => sessions.filter((s2) => s2.kind === "agent" || s2.kind === "l1_owner");
  const humanSessions = () => sessions.filter((s2) => s2.kind === "human");
  const SessionField = ({ n, extraControl }) => {
    const cur = sessionOf(n), isHuman = n.kind === "human";
    const dangling = !cur && n.agentId && !list.find((a2) => a2.id === n.agentId);
    return /* @__PURE__ */ import_react25.default.createElement(
      FieldBlock,
      {
        label: tr("workflows.sessionField"),
        value: cur ? renderBoundAgent(cur, cur.kind === "l1_owner") : void 0,
        control: /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement(
          Select,
          {
            value: n.sessionKey || "",
            ariaLabel: tr("workflows.sessionField"),
            onChange: (v) => {
              if (v === "__new") {
                onNewSession?.(n.key);
                return;
              }
              const s2 = sessions.find((x2) => x2.key === v);
              if (s2) bindSession(n, s2);
            }
          },
          /* @__PURE__ */ import_react25.default.createElement("option", { value: "" }, tr("workflows.sessionUnassigned")),
          cur ? /* @__PURE__ */ import_react25.default.createElement("option", { value: cur.key }, sessionLabel(cur)) : null,
          isHuman ? humanSessions().sort(sessionOrder).filter((s2) => s2.key !== cur?.key).map((s2) => /* @__PURE__ */ import_react25.default.createElement("option", { key: s2.key, value: s2.key }, sessionLabel(s2))) : /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, agentSessions().sort(sessionOrder).filter((s2) => s2.key !== cur?.key).map((s2) => /* @__PURE__ */ import_react25.default.createElement("option", { key: s2.key, value: s2.key }, sessionLabel(s2))), /* @__PURE__ */ import_react25.default.createElement("option", { value: "__new" }, tr("workflows.sessionNew")))
        ), extraControl || null),
        hint: cur ? tr("workflows.sessionReuse", { name: sessionLabel(cur) }) : void 0,
        error: dangling ? tr("workflows.sessionAgentDeleted") : void 0
      }
    );
  };
  const bindSession = (n, s2) => patchNode(n.key, s2.kind === "l1_owner" ? { sessionKey: "l1", assigneeKind: "l1_owner", agentId: null } : { sessionKey: s2.key, assigneeKind: s2.kind === "human" ? "human" : "agent", agentId: s2.agentId || null });
  const renderEdge = (e, index) => /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement("h3", null, tr("workflows.inspector.edgeProps")), /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("canvas.edgeFrom"), value: e.fromKey, valueText: nodeName(e.fromKey), onChange: (v) => patchEdge(index, { fromKey: v }), options: optionsOf((n) => n.nodeRole !== "end") }), /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("canvas.edgeTo"), value: e.toKey, valueText: nodeName(e.toKey), onChange: (v) => patchEdge(index, { toKey: v }), options: optionsOf((n) => n.nodeRole !== "start") }), /* @__PURE__ */ import_react25.default.createElement(
    FieldControl,
    {
      label: tr("workflows.inspector.typeLabel"),
      value: e.kind || "flow",
      valueText: tr((e.kind || "flow") === "rework" ? "workflows.inspector.kindRework" : "workflows.inspector.kindFlow"),
      onChange: (v) => patchEdge(index, v === "rework" ? { kind: "rework", maxIterations: Number(e.maxIterations) || 1 } : { kind: "flow", guardJson: "", maxIterations: 0 }),
      options: /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement("option", { value: "flow" }, tr("workflows.inspector.kindFlow")), /* @__PURE__ */ import_react25.default.createElement("option", { value: "rework" }, tr("workflows.inspector.kindRework")))
    }
  ), (e.kind || "flow") === "rework" ? /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.guardField"),
      value: /* @__PURE__ */ import_react25.default.createElement(ValueText, { primary: wfGuardText(e.guardJson) || tr("common.unset") }),
      control: /* @__PURE__ */ import_react25.default.createElement(TextArea, { value: wfGuardText(e.guardJson), rows: 2, placeholder: tr("workflows.inspector.guardPlaceholder"), onChange: (v) => patchEdge(index, { guardJson: wfGuardJson(v) }), ariaLabel: tr("workflows.inspector.guardField") })
    }
  ), /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("workflows.inspector.maxIterField"), value: e.maxIterations || 1, valueText: String(e.maxIterations || 1), onChange: (v) => patchEdge(index, { maxIterations: Math.max(1, Number(v) || 1) }) }), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-fk-hint" }, tr("workflows.inspector.reworkHint"))) : null, /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("workflows.inspector.labelField"), value: e.label || "", valueText: e.label || tr("common.unset"), onChange: (v) => patchEdge(index, { label: v }) }), /* @__PURE__ */ import_react25.default.createElement(ButtonRow, null, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-mini", onClick: () => onSelect(null) }, tr("workflows.inspector.clearSelection")), /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-mini danger", onClick: removeSelection }, tr("workflows.inspector.deleteEdge"))));
  const renderBoundAgent = (s2, isL1Session) => {
    const agent = displayAgentForSession(s2, draft, list);
    return /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-card pl-bound-agent", "data-bound-agent": s2.key, style: { padding: 8 } }, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-flex", style: { gap: 8 } }, /* @__PURE__ */ import_react25.default.createElement(Avatar, { agent, size: 22 }), /* @__PURE__ */ import_react25.default.createElement("span", null, agentName2(agent)), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-muted pl-mono", style: { marginLeft: "auto" } }, agent.name), isL1Session ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-badge L1" }, tr("canvas.l1Badge")) : null), /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-agent-note", style: { marginTop: 4 } }, tr("workflows.sessionField"), " ", s2.name || s2.key));
  };
  const renderNode = (n) => {
    const marker = n.nodeRole === "start" || n.nodeRole === "end", outs = draft.edges.map((e, i) => ({ e, i })).filter((x2) => x2.e.fromKey === n.key);
    const assigned = currentAgent(n);
    const curSession = sessionOf(n);
    const isL1 = n.assigneeKind === "l1_owner" || !n.agentId;
    const l1Agent = isL1 ? l1Owner.agent : null;
    const promptLabel = tr(!marker && n.kind === "human" ? "workflows.inspector.noteField" : "workflows.inspector.promptField");
    return /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement("h3", { style: { display: "flex", alignItems: "center", gap: 8 } }, marker ? tr(n.nodeRole === "start" ? "workflows.inspector.startNode" : "workflows.inspector.endNode") : tr("workflows.inspector.nodeProps"), /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-mini", style: { marginLeft: "auto" }, onClick: () => onSelect(null), title: tr("workflows.inspector.toWorkflowEdit") }, tr("workflows.inspector.toWorkflowEdit"))), /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("agents.nameField"), value: n.name, onChange: (v) => patchNode(n.key, { name: v }) }), marker ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "hint" }, tr(n.nodeRole === "start" ? "workflows.inspector.startDesc" : "workflows.inspector.endDesc")) : /* @__PURE__ */ import_react25.default.createElement(FieldBlock, { label: tr("workflows.inspector.typeLabel"), control: /* @__PURE__ */ import_react25.default.createElement(
      Segment,
      {
        value: n.kind,
        ariaLabel: tr("workflows.inspector.typeLabel"),
        onChange: (v) => changeKind(n, v),
        options: [{ value: "agent", label: tr("workflows.kind.agent"), icon: /* @__PURE__ */ import_react25.default.createElement(KindAgentIco, { size: 16 }) }, { value: "human", label: tr("workflows.kind.human"), icon: /* @__PURE__ */ import_react25.default.createElement(KindHumanIco, { size: 16 }) }, { value: "collab", label: tr("workflows.kind.collab"), icon: /* @__PURE__ */ import_react25.default.createElement(KindCollabIco, { size: 16 }) }]
      }
    ) }), n.nodeRole === "end" ? /* @__PURE__ */ import_react25.default.createElement(Fld, { label: tr("workflows.inspector.outcomeField") }, /* @__PURE__ */ import_react25.default.createElement(Select, { value: n.outcome || "success", onChange: (v) => patchNode(n.key, { outcome: v }), ariaLabel: tr("workflows.inspector.outcomeField") }, /* @__PURE__ */ import_react25.default.createElement("option", { value: "success" }, "success"), /* @__PURE__ */ import_react25.default.createElement("option", { value: "cancel" }, "cancel"), /* @__PURE__ */ import_react25.default.createElement("option", { value: "abort" }, "abort"))) : null, !marker && (n.kind === "agent" || n.kind === "collab") ? /* @__PURE__ */ import_react25.default.createElement(SessionField, { n, extraControl: !curSession ? /* @__PURE__ */ import_react25.default.createElement(
      AgentFieldControl,
      {
        label: tr("workflows.inspector.assignField"),
        agent: isL1 ? l1Agent : assigned,
        fallback: "L1",
        name: isL1 ? l1Owner.name || tr("workflows.editor.currentL1") : assigned ? agentName2(assigned) : n.agentName || tr("workflows.inspector.assignedShared"),
        desc: isL1 ? tr("canvas.l1Badge") : assigned ? roleOf(assigned) : "",
        placeholder: tr("workflows.inspector.assignField"),
        onOpen: () => onOpenPicker({ mode: "agent", nodeKey: n.key })
      }
    ) : null }) : null, !marker && n.kind === "human" ? /* @__PURE__ */ import_react25.default.createElement(SessionField, { n, extraControl: !curSession ? /* @__PURE__ */ import_react25.default.createElement(AgentFieldControl, { label: tr("workflows.inspector.assignHumanLabel"), agent: assigned, fallback: "·", name: assigned ? agentName2(assigned) : n.agentName || "", desc: assigned ? roleOf(assigned) : "", placeholder: tr("workflows.inspector.humanPlaceholder"), onOpen: () => onOpenPicker({ mode: "human", nodeKey: n.key }) }) : null }) : null, /* @__PURE__ */ import_react25.default.createElement(FieldBlock, { label: promptLabel, control: /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-fk-prompt" }, /* @__PURE__ */ import_react25.default.createElement(PromptField, { value: n.prompt || "", height: 200, onChange: (v) => patchNode(n.key, { prompt: v }), ariaLabel: promptLabel })) }), marker || n.kind !== "human" ? /* @__PURE__ */ import_react25.default.createElement(
      FieldBlock,
      {
        label: tr("workflows.inspector.skillsLabel"),
        value: /* @__PURE__ */ import_react25.default.createElement(Chips, { items: (n.ownedSkills || []).map((o2) => ({ key: "own:" + o2.name, label: o2.name, owned: true })).concat(strListOf(n.skills).filter((sk) => !(n.ownedSkills || []).some((o2) => o2.name === sk)).map((sk) => ({ key: sk, label: sk, onRemove: () => patchNode(n.key, { skills: strListOf(n.skills).filter((x2) => x2 !== sk) }), removeLabel: tr("agents.removeSkill", { s: sk }) }))), emptyText: tr("workflows.inspector.emptySkills") }),
        control: /* @__PURE__ */ import_react25.default.createElement(AddAction, { label: tr("workflows.inspector.configSkill"), onClick: () => onOpenSkillConfig(n.key) })
      }
    ) : null, marker ? /* @__PURE__ */ import_react25.default.createElement("div", { className: "hint" }, tr("workflows.inspector.markerRunsByL1")) : /* @__PURE__ */ import_react25.default.createElement(
      FieldBlock,
      {
        label: tr("workflows.inspector.outEdges"),
        value: outs.length ? /* @__PURE__ */ import_react25.default.createElement(RowList, { ariaLabel: tr("workflows.inspector.outEdges") }, outs.map(({ e, i }) => /* @__PURE__ */ import_react25.default.createElement(Row, { key: i, keyId: i, primary: /* @__PURE__ */ import_react25.default.createElement("button", { className: "edge-row", onClick: () => onSelect({ kind: "edge", index: i }) }, tr("workflows.inspector.outEdgeItem", { target: nodeName(e.toKey), kind: (e.kind || "flow") === "rework" ? tr("gate.rework") + (e.maxIterations ? ` ≤${e.maxIterations}` : "") : "flow" })) }))) : /* @__PURE__ */ import_react25.default.createElement(ValueText, { primary: tr("workflows.inspector.noOutEdges") }),
        control: /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement(Select, { value: addTarget, onChange: (v) => setAddTarget(v), ariaLabel: tr("workflows.inspector.addOutEdge") }, /* @__PURE__ */ import_react25.default.createElement("option", { value: "" }, tr("workflows.inspector.targetPlaceholder")), optionsOf((x2) => x2.key !== n.key && x2.nodeRole !== "start")), /* @__PURE__ */ import_react25.default.createElement(AddAction, { label: tr("common.add"), disabled: !addTarget, onClick: () => {
          if (addTarget) addEdge(n.key, addTarget, "flow");
          setAddTarget("");
        } }))
      }
    ), /* @__PURE__ */ import_react25.default.createElement(ButtonRow, null, /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-mini", onClick: () => onSelect(null) }, tr("workflows.inspector.clearSelection")), !marker ? /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-mini danger", onClick: removeSelection }, tr("workflows.inspector.deleteNode")) : null));
  };
  const ownerAgent = list.find((a2) => a2.id === draft.defaultL1AgentId) || null;
  const renderGraph = () => /* @__PURE__ */ import_react25.default.createElement(import_react25.default.Fragment, null, /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("agents.nameField"), value: draft.name, onChange: (v) => mutate((d) => ({ ...d, name: v })) }), /* @__PURE__ */ import_react25.default.createElement(FieldControl, { label: tr("tasks.descLabel"), value: draft.description, rows: 8, areaClass: "pl-wf-desc", placeholder: tr("workflows.inspector.namePlaceholder"), onChange: (v) => mutate((d) => ({ ...d, description: v })) }), /* @__PURE__ */ import_react25.default.createElement(
    FieldBlock,
    {
      label: tr("workflows.inspector.ownerLabel"),
      value: ownerAgent ? /* @__PURE__ */ import_react25.default.createElement(ValueEntity, { avatar: /* @__PURE__ */ import_react25.default.createElement(Avatar, { agent: ownerAgent, size: 22 }), name: agentName2(ownerAgent), slug: ownerAgent.name }) : /* @__PURE__ */ import_react25.default.createElement(ValueText, { primary: tr("workflows.inspector.assignedShared") }),
      control: /* @__PURE__ */ import_react25.default.createElement("button", { className: "pl-button pl-owner-change", onClick: () => onOpenPicker({ mode: "owner" }) }, tr("workflows.inspector.changeOwner"))
    }
  ), /* @__PURE__ */ import_react25.default.createElement("div", { className: "stat", style: { fontSize: "var(--pl-font-micro)" } }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "pill" }, tr("workflows.nodeCount", { n: draft.nodes.length })), /* @__PURE__ */ import_react25.default.createElement("span", { className: "pill" }, tr("workflows.reworkCount", { n: draft.edges.filter((e) => (e.kind || "flow") === "rework").length }))), renderSessions(), /* @__PURE__ */ import_react25.default.createElement(FieldBlock, { label: tr("workflows.inspector.validationTitle"), value: /* @__PURE__ */ import_react25.default.createElement("div", { className: "check" }, checks.map((c) => /* @__PURE__ */ import_react25.default.createElement("span", { key: c.key, className: c.ok ? "ok" : "bad", title: c.reason }, `${c.ok ? "✓" : "✗"} ${c.label}`))) }));
  const renderSessions = () => {
    return /* @__PURE__ */ import_react25.default.createElement(
      Section,
      {
        title: tr("workflows.sessionsTitle"),
        ariaLabel: tr("workflows.sessionsTitle"),
        actions: /* @__PURE__ */ import_react25.default.createElement("button", { type: "button", className: "pl-mini pl-manage-sessions-btn", onClick: () => onManageSessions?.() }, tr("workflows.manageSessions"))
      },
      /* @__PURE__ */ import_react25.default.createElement("table", { className: "pl-session-table", "aria-label": tr("workflows.sessionsTitle") }, /* @__PURE__ */ import_react25.default.createElement("thead", null, /* @__PURE__ */ import_react25.default.createElement("tr", null, /* @__PURE__ */ import_react25.default.createElement("th", null, tr("workflows.sessionColSession")), /* @__PURE__ */ import_react25.default.createElement("th", null, tr("workflows.sessionColModel")))), /* @__PURE__ */ import_react25.default.createElement("tbody", null, [...sessions].sort(sessionOrder).map((s2) => {
        const isL1 = s2.kind === "l1_owner" || s2.key === "l1";
        const isHuman = s2.kind === "human";
        const agent = displayAgentForSession(s2, draft, list);
        const modelText = isHuman ? "—" : s2.model ? formatModelOption(s2.model) : tr("workflows.sessionModelInherit");
        return /* @__PURE__ */ import_react25.default.createElement("tr", { key: s2.key, className: "pl-session-tr", "data-session-row": s2.key }, /* @__PURE__ */ import_react25.default.createElement("td", { className: "pl-session-td-main" }, /* @__PURE__ */ import_react25.default.createElement("div", { className: "pl-session-tr-name", title: sessionLabel(s2) }, /* @__PURE__ */ import_react25.default.createElement("span", { className: "txt" }, sessionLabel(s2)), isL1 ? /* @__PURE__ */ import_react25.default.createElement("span", { className: "pl-badge L1" }, "L1") : null), /* @__PURE__ */ import_react25.default.createElement(SessionAgentInline, { agent, size: 16 })), /* @__PURE__ */ import_react25.default.createElement("td", { className: "pl-session-td-model", title: s2.model || modelText }, /* @__PURE__ */ import_react25.default.createElement("span", { className: s2.model ? "pl-mono" : "pl-muted" }, modelText)));
      })))
    );
  };
  return /* @__PURE__ */ import_react25.default.createElement("aside", { className: "pl-wf-inspector", "aria-label": tr("workflows.inspector.title") }, selectedEdge ? renderEdge(selectedEdge, sel.index) : selectedNode ? renderNode(selectedNode) : renderGraph());
}

// src/client/features/workflows/WorkflowEditor.tsx
function isTypingTarget(el) {
  if (!el) return false;
  const t = el, tag = String(t.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable === true) return true;
  try {
    return !!t.closest?.('[contenteditable="true"],[contenteditable=""],[role="textbox"]');
  } catch {
    return false;
  }
}
function WorkflowEditor({ scope, graph, agents, act, setToast, onClose, onPublished, ctx, sessionId }) {
  useLang();
  const wf = useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }), { draft, sel, setSel, dirty, busy, version, status, baseVersion, checks } = wf;
  const [confirmExit, setConfirmExit] = (0, import_react26.useState)(false), [fullscreen, setFullscreen] = (0, import_react26.useState)(false), [picker, setPicker] = (0, import_react26.useState)(null);
  const [catalog, setCatalog] = (0, import_react26.useState)({ providers: [], skills: [] }), [skillTarget, setSkillTarget] = (0, import_react26.useState)(null), [sessionModalOpen, setSessionModalOpen] = (0, import_react26.useState)(false), [width, setWidth] = (0, import_react26.useState)(1200);
  const rootRef = (0, import_react26.useRef)(null), fsRef = (0, import_react26.useRef)(false);
  useResize(rootRef, () => setWidth(rootRef.current?.clientWidth || 1200), []);
  const layoutApi = typeof ctx?.layout?.openRightbar === "function" ? ctx.layout : null;
  const toggleFs = (next) => {
    if (layoutApi) try {
      layoutApi.openRightbar(!next, next);
    } catch {
    }
    fsRef.current = next;
    setFullscreen(next);
  };
  (0, import_react26.useEffect)(() => () => {
    if (fsRef.current) toggleFs(false);
  }, []);
  (0, import_react26.useEffect)(() => {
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
  (0, import_react26.useEffect)(() => {
    setPicker(null);
  }, [sel]);
  (0, import_react26.useEffect)(() => {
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
  (0, import_react26.useEffect)(() => {
    const inEditor = () => {
      const r = rootRef.current, a2 = document.activeElement;
      return !!(r && a2 && (r === a2 || r.contains(a2)));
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
  const agentName2 = (a2) => a2 ? a2.displayName || a2.name : "";
  const applyPick = (choice) => {
    const cur = picker;
    setPicker(null);
    if (!cur?.mode) return;
    if (cur.mode === "owner") {
      if (choice?.agent) wf.mutate((d) => ({ ...d, defaultL1AgentId: choice.agent.id, defaultL1Name: agentName2(choice.agent) }));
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
  const defaultL1Agent = (agents || []).find((a2) => a2.id === draft.defaultL1AgentId) || null, skillNode = skillTarget ? draft.nodes.find((n) => n.key === skillTarget) : null;
  const allOk = checks.every((c) => c.ok), firstFail = checks.find((c) => !c.ok), failCount = checks.filter((c) => !c.ok).length;
  const fsLabel = tr(fullscreen ? "workflows.editor.exitFullscreen" : "workflows.editor.fullscreen"), ws = scope === "workspace";
  return /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-editor" + (width < 1080 ? " compact" : "") + (fullscreen ? " fs" : ""), ref: rootRef, role: "region", "aria-label": tr("workflows.editor.title", { name: draft.name || graph.name }) }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-editor-head" }, /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button pl-icon-btn", onClick: requestClose, "aria-label": tr("nav.backWorkflows"), title: tr("nav.backWorkflows") }, /* @__PURE__ */ import_react26.default.createElement(BackIcon, null)), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-editor-title" }, /* @__PURE__ */ import_react26.default.createElement("span", { className: "t", title: draft.name }, draft.name || graph.name), /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-wf-ver" }, `v${version}`), /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-badge" + (status === "published" ? " L1" : "") }, status === "published" ? tr("workflows.badgePublished", { n: version }) : baseVersion || (version > 1 ? version - 1 : null) ? tr("workflows.badgeDraftBased", { n: baseVersion || version - 1 }) : tr("workflows.filterDraft")), dirty ? /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-wf-dirty" }, tr("workflows.editor.unsaved")) : null), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-spacer" }), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button", disabled: busy || !wf.canUndo, onClick: wf.undo, title: tr("workflows.editor.undo") }, tr("workflows.editor.undo")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button", disabled: busy || !wf.canRedo, onClick: wf.redo, title: tr("workflows.editor.redo") }, tr("workflows.editor.redo")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button pl-icon-btn", onClick: () => toggleFs(!fullscreen), "aria-pressed": fullscreen, "aria-label": fsLabel, title: fsLabel }, /* @__PURE__ */ import_react26.default.createElement("svg", { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, fullscreen ? /* @__PURE__ */ import_react26.default.createElement(import_react26.default.Fragment, null, /* @__PURE__ */ import_react26.default.createElement("path", { d: "M6 2v4H2" }), /* @__PURE__ */ import_react26.default.createElement("path", { d: "M14 6h-4V2" }), /* @__PURE__ */ import_react26.default.createElement("path", { d: "M10 14v-4h4" }), /* @__PURE__ */ import_react26.default.createElement("path", { d: "M2 10h4v4" })) : /* @__PURE__ */ import_react26.default.createElement(import_react26.default.Fragment, null, /* @__PURE__ */ import_react26.default.createElement("path", { d: "M2 6V2h4" }), /* @__PURE__ */ import_react26.default.createElement("path", { d: "M10 2h4v4" }), /* @__PURE__ */ import_react26.default.createElement("path", { d: "M14 10v4h-4" }), /* @__PURE__ */ import_react26.default.createElement("path", { d: "M6 14H2v-4" })))), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button", disabled: busy, onClick: wf.saveDraft }, tr("workflows.editor.saveDraft")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button primary", disabled: busy || !allOk, title: allOk ? tr("workflows.editor.publishAria") : tr("workflows.editor.publishBlockedAria", { reason: firstFail?.reason || "" }), onClick: wf.publish }, tr("common.publish"))), confirmExit ? /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-confirm" }, /* @__PURE__ */ import_react26.default.createElement("span", null, tr("workflows.editor.exitConfirm")), /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: saveAndExit }, tr("workflows.editor.saveExit")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button danger", disabled: busy, onClick: onClose }, tr("workflows.editor.discard")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-button", onClick: () => setConfirmExit(false) }, tr("common.cancel"))) : null, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-editor-body" }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-canvas-main" }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-canvas-tools" }, /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-mini", onClick: wf.autoLayout, title: tr("workflows.editor.autoLayoutAria") }, tr("workflows.editor.autoLayout")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-mini", onClick: () => wf.addNode("agent") }, tr("workflows.inspector.addAgentNode")), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-mini", onClick: () => wf.addNode("human") }, tr("workflows.inspector.addHumanNode")), /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-kind-legend", role: "list", "aria-label": tr("workflows.kindLegend") }, /* @__PURE__ */ import_react26.default.createElement(NodeKindIcon, { kind: "agent", size: 10 }), /* @__PURE__ */ import_react26.default.createElement(NodeKindIcon, { kind: "human", size: 10 }), /* @__PURE__ */ import_react26.default.createElement(NodeKindIcon, { kind: "collab", size: 10 })), /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-spacer" }), /* @__PURE__ */ import_react26.default.createElement("button", { className: "pl-wf-check-pill " + (allOk ? "ok" : "bad"), onClick: () => setSel(null), title: allOk ? tr("workflows.publishable") : tr("workflows.fixCount", { n: failCount, first: firstFail?.reason || "" }) }, allOk ? tr("workflows.publishable") : `${tr("workflows.inspector.validationTitle")} ${failCount}`)), /* @__PURE__ */ import_react26.default.createElement(WorkflowCanvas, { nodes: draft.nodes, edges: draft.edges, agents: agents || [], sessions: draft.sessions, editable: true, selected: sel, onSelect: setSel, defaultL1: draft, onMoveStart: wf.beginDrag, onMove: wf.moveNode, onConnect: (from, to) => wf.addEdge(from, to, "flow"), onAvatarPick: (key) => setPicker({ mode: "agent", nodeKey: key }) })), /* @__PURE__ */ import_react26.default.createElement(WorkflowInspector, { draft, agents: agents || [], checks, sel, onSelect: setSel, mutate: wf.mutate, patchNode: wf.patchNode, patchEdge: wf.patchEdge, addEdge: wf.addEdge, removeSelection: wf.removeSelection, onOpenPicker: setPicker, onOpenSkillConfig: setSkillTarget, onError: (text2) => setToast({ text: text2, kind: "error" }), onNewSession: (nodeKey) => setPicker({ mode: "newSession", nodeKey }), onManageSessions: () => setSessionModalOpen(true) })), picker ? /* @__PURE__ */ import_react26.default.createElement(AgentPicker, { title: tr(picker.mode === "owner" ? "workflows.inspector.ownerLabel" : picker.mode === "human" ? "workflows.inspector.assignHumanLabel" : picker.mode === "newSession" ? "workflows.sessionNew" : "workflows.inspector.assignField"), scope, agents: agents || [], mode: picker.mode, currentL1: defaultL1Agent ? agentName2(defaultL1Agent) : draft.defaultL1Name || "", currentKey: pickerCurrentKey, onPick: applyPick, onClose: () => setPicker(null) }) : null, sessionModalOpen ? /* @__PURE__ */ import_react26.default.createElement(SessionManageModal, { draft, agents: agents || [], catalog, renameSession: wf.renameSession, removeSession: wf.removeSession, setSessionModel: wf.setSessionModel, onClose: () => setSessionModalOpen(false) }) : null, skillNode ? /* @__PURE__ */ import_react26.default.createElement(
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
function AgentPicker({ title, scope, agents, mode, currentL1, currentKey, onPick, onClose }) {
  const [q, setQ] = (0, import_react26.useState)(""), needle = q.trim().toLowerCase();
  const pool = (agents || []).filter((a2) => !isShared(a2.id) && (mode === "human" ? a2.kind === "human" : a2.kind !== "human"));
  const list = !needle ? pool : pool.filter((a2) => [a2.displayName, a2.name, a2.role].join(" ").toLowerCase().includes(needle));
  const row = (key, agent, label, desc, tag, on2, pick2) => /* @__PURE__ */ import_react26.default.createElement("button", { key, type: "button", role: "option", "aria-selected": on2, className: "pl-wf-agentsel-row" + (on2 ? " on" : ""), onClick: pick2 }, agent ? /* @__PURE__ */ import_react26.default.createElement(Avatar, { agent, size: 32 }) : /* @__PURE__ */ import_react26.default.createElement("span", { className: "pl-avatar pl-avatar-fallback" }, "L1"), /* @__PURE__ */ import_react26.default.createElement("span", { className: "who" }, /* @__PURE__ */ import_react26.default.createElement("span", { className: "n" }, label), desc ? /* @__PURE__ */ import_react26.default.createElement("span", { className: "r" }, desc) : null), tag ? /* @__PURE__ */ import_react26.default.createElement("span", { className: "tag" }, tag) : null);
  const emptyText = needle ? tr("empty.noMatchAgents") : tr(mode === "human" ? "workflows.editor.noHumans" : "empty.agentsGlobal");
  return /* @__PURE__ */ import_react26.default.createElement(Modal, { onClose, label: title, scope: true }, /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-agentsel" }, /* @__PURE__ */ import_react26.default.createElement("h2", null, title), /* @__PURE__ */ import_react26.default.createElement("input", { className: "pl-wf-agentsel-search", value: q, placeholder: tr("workflows.palette.searchPlaceholder"), "aria-label": tr("workflows.palette.searchPlaceholder"), onChange: (e) => setQ(e.target.value) }), /* @__PURE__ */ import_react26.default.createElement("div", { className: "pl-wf-agentsel-list", role: "listbox", "aria-label": title }, mode === "agent" ? row("__l1", null, tr("workflows.editor.currentL1"), currentL1 || "", null, currentKey === "__l1", () => onPick({ l1: true })) : null, list.map((a2) => row(a2.id, a2, a2.displayName || a2.name || "?", String(a2.name || "").trim() || tr("workflows.inspector.noRole"), srcTagOf(a2, scope), currentKey === a2.id, () => onPick({ agent: a2 }))), list.length ? null : /* @__PURE__ */ import_react26.default.createElement("div", { className: "empty" }, /* @__PURE__ */ import_react26.default.createElement("strong", null, emptyText), mode === "human" ? null : /* @__PURE__ */ import_react26.default.createElement("span", null, tr("empty.agentsGlobalHint"))))));
}

// src/client/features/workflows/WorkflowWorkspace.tsx
function WorkflowCard({ g, scope, cls, attrs, badge, extra }) {
  return /* @__PURE__ */ import_react27.default.createElement("div", { className: cls, ...attrs }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "name", title: g.name }, g.name), badge, attrs["data-gid"] && g.hasUnpublishedChanges ? /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-badge pl-wf-changed" }, tr("workflows.badgeChanged")) : null), g.description ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "desc" }, g.description) : null, /* @__PURE__ */ import_react27.default.createElement("div", { className: "meta" }, wfMetaLine(g, scope)), extra || null);
}
var templateBadge = /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-badge shared" }, tr("workflows.templateTag"));
function WorkflowWorkspace(props) {
  const panel = usePanel(), { graphs, setDialog, selectedId, onSelect, copyToWorkspace, surface } = props;
  const scope = props.scope ?? panel?.scope ?? "workspace", sessionId = props.sessionId ?? panel?.sessionId;
  const agents = agentListOf(props.agents ?? panel?.agents);
  const act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false, setToast = props.setToast ?? panel?.setToast, ctx = props.ctx ?? panel?.ctx;
  const isGlobal = scope === "global", scopeKey = isGlobal ? "globalDesign" : "workspace";
  const inputRef = (0, import_react27.useRef)(null), libColRef = (0, import_react27.useRef)(null);
  const [query, setQuery] = (0, import_react27.useState)(""), [filter, setFilter] = (0, import_react27.useState)("all"), [activeId, setActiveId] = (0, import_react27.useState)(selectedId || null);
  const [editorGraph, setEditorGraph] = (0, import_react27.useState)(null), [importing, setImporting] = (0, import_react27.useState)(false), [tplOpen, setTplOpen] = (0, import_react27.useState)(false), [tplPicked, setTplPicked] = (0, import_react27.useState)(null), [tplStep, setTplStep] = (0, import_react27.useState)("pick");
  (0, import_react27.useEffect)(() => {
    if (selectedId && selectedId !== activeId) setActiveId(selectedId);
  }, [selectedId]);
  (0, import_react27.useEffect)(() => {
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
  const sorted = (0, import_react27.useMemo)(() => [...graphs || []].sort((a2, b2) => (b2.updatedAt ? Date.parse(b2.updatedAt) : 0) - (a2.updatedAt ? Date.parse(a2.updatedAt) : 0) || String(a2.name || "").localeCompare(String(b2.name || ""))), [graphs]);
  const q = query.trim().toLowerCase(), filtered = sorted.filter((g) => (!q || `${g.name || ""} ${g.description || ""}`.toLowerCase().includes(q)) && (filter === "changed" ? Boolean(g.hasUnpublishedChanges) : true));
  const own = filtered.filter((g) => !isShared(g.id));
  const templates = (0, import_react27.useMemo)(() => (graphs || []).filter((g) => isShared(g.id)), [graphs]);
  const tplIntro = (0, import_react27.useMemo)(() => {
    const g = templates.find((x2) => x2.id === tplPicked);
    if (!g) return null;
    const sharedMap = new Map((agents || []).filter((a2) => isShared(a2.id)).map((a2) => [a2.id, a2]));
    const localSlugs = new Set((agents || []).filter((a2) => !isShared(a2.id)).map((a2) => String(a2.name || "")));
    const ids = new Set([g.defaultL1AgentId, ...(g.nodes || []).map((n) => n.agentId)].filter(Boolean));
    const missing = [], reused = [], seen = /* @__PURE__ */ new Set();
    for (const id of ids) {
      const a2 = sharedMap.get(id);
      if (!a2 || a2.kind === "human" || seen.has(String(a2.name || ""))) continue;
      seen.add(String(a2.name || ""));
      if (!localSlugs.has(String(a2.name || ""))) missing.push(a2);
      else reused.push(a2.displayName || a2.name);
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
      const a2 = document.createElement("a");
      a2.href = URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" }));
      a2.download = `${String(g.key || g.name || "workflow")}.piline.json`;
      a2.click();
      setTimeout(() => URL.revokeObjectURL(a2.href), 1e3);
    } catch (e) {
      toastError(setToast, e?.message || String(e), e?.code);
    }
  };
  if (editorGraph) return /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wfws" }, /* @__PURE__ */ import_react27.default.createElement(WorkflowEditor, { scope, graph: editorGraph, agents: agents || [], act, setToast, ctx, sessionId, surface, onClose: () => setEditorGraph(null), onPublished: (id) => {
    setEditorGraph(null);
    selectGraph(id);
    setToast({ text: tr("toast.published") });
  } }));
  const createBtns = isGlobal ? /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: importing, onClick: importClick }, importing ? tr("workflows.importing") : tr("common.import")), /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: createWorkflow }, tr("workflows.newShared"))) : /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: createWorkflow }, tr("workflows.newBlank")), /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => {
    setTplPicked(null);
    setTplStep("pick");
    setTplOpen(true);
  }, "aria-haspopup": "dialog" }, tr("workflows.newFromTemplate")), /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: importing, onClick: importClick }, importing ? tr("workflows.importing") : tr("common.import")));
  const groupEmpty = () => filtering ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-group-empty" }, tr("empty.workflowSearch")) : /* @__PURE__ */ import_react27.default.createElement(
    EmptyState,
    {
      className: "pl-agent-empty",
      title: tr(isGlobal ? "empty.workflows" : "empty.workflowsOwn"),
      hint: /* @__PURE__ */ import_react27.default.createElement("span", null, tr(isGlobal ? "empty.workflowsSwHint" : "empty.workflowsWwHint")),
      actions: createBtns
    }
  );
  const groups = isGlobal ? [{ key: "global", title: tr("workflows.templateGroup"), list: filtered }] : [{ key: "own", title: tr("workflows.groupOwn"), list: own }];
  const useTemplate = async (g) => {
    const id = g.sourceId || String(g.id).replace(/^shared:graph:/, ""), before = snapIds();
    const r = await act("workflow.instantiate", { graphId: id }, false);
    if (!r.ok) return toastError(setToast, r.error, r.code);
    pickFresh(before);
    setToast({ text: instantiateSummary(r.data?.result, tr) });
    setTplOpen(false);
  };
  const confirmTemplate = async () => {
    const g = tplIntro?.g;
    if (!g) return;
    setTplOpen(false);
    await useTemplate(g);
  };
  const renderPreview = () => {
    if (!active) return /* @__PURE__ */ import_react27.default.createElement(EmptyState, { className: "pl-wf-empty pl-wf-preview-empty", title: tr("empty.preview"), hint: /* @__PURE__ */ import_react27.default.createElement("span", null, tr("empty.previewHint")) });
    const sharedRow = isShared(active.id), readOnly = !isGlobal && sharedRow, blocked = (Number(active.taskCount) || 0) > 0, hasWs = Boolean(latestWorkspaceSessionId());
    const checks = wfValidate({ nodes: active.nodes || [], edges: active.edges || [], defaultL1AgentId: active.defaultL1AgentId, defaultL1Name: active.defaultL1Name, sessions: active.sessions || [] }, agents || []);
    const l1Name = l1OwnerOf(active, agents || []).name, nodes = active.nodes || [], agentMap = agentById(agents || []);
    return /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-preview-card" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-preview-head" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-actions" }, readOnly ? /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: () => copyGraph(active) }, tr("workflows.copyToWorkspace")) : /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: () => editGraph(active) }, tr(active.versionStatus === "published" ? "workflows.editNewDraft" : "common.edit")), isGlobal && !sharedRow ? /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: busy || !hasWs, title: tr(hasWs ? "workflows.copyToWorkspace" : "workflows.templateNeedWorkspace"), onClick: () => copyGraph(active) }, tr("workflows.copyToWorkspace")) : null, /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => exportGraph(active) }, tr("common.export")), !isGlobal && !sharedRow ? /* @__PURE__ */ import_react27.default.createElement(ConfirmButton, { label: tr("workflows.archive"), confirmLabel: tr("workflows.archiveConfirm"), className: "pl-button danger", armedClassName: " armed", resetMs: 2500, disabled: busy || blocked, title: blocked ? tr("workflows.archiveBlocked", { n: active.taskCount }) : tr("workflows.archiveHint"), onConfirm: () => removeGraph(active) }) : null)), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-meta" }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "pill" }, tr("workflows.defaultL1Line", { name: l1Name || tr("common.unset") }))), readOnly ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-notice" }, tr("workflows.readonlyBanner")) : null, nodes.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-nodes", role: "list" }, nodes.map((n, i) => {
      const marker = n.nodeRole === "start" || n.nodeRole === "end", title = n.name || (marker ? tr(n.nodeRole === "start" ? "canvas.startLabel" : "canvas.endLabel") : tr("workflows.editor.unnamedNode"));
      if (marker) return /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-node", key: n.key }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "idx" }, String(i + 1)), /* @__PURE__ */ import_react27.default.createElement("div", { className: "n", title }, title), /* @__PURE__ */ import_react27.default.createElement("span", { className: "st" }, tr(n.nodeRole === "start" ? "workflows.preview.startRow" : "workflows.preview.endRow")));
      const human = n.kind === "human", resolved = resolveNodeAgent(n, active, agentMap, active.sessions), status = resolved.name || tr(human ? "workflows.editor.humanGate" : "common.unassigned");
      return /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-node", key: n.key }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "idx" }, String(i + 1)), /* @__PURE__ */ import_react27.default.createElement("div", { className: "n", title }, title), /* @__PURE__ */ import_react27.default.createElement(NodeKindIcon, { kind: human ? "human" : "agent" }), /* @__PURE__ */ import_react27.default.createElement("span", { className: "st", title: status }, status));
    })) : /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-empty" }, /* @__PURE__ */ import_react27.default.createElement("strong", null, tr("workflows.editor.emptyNodes"))), active.versionStatus !== "published" && checks.errors.length === 0 ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-valid" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "row ok" }, tr("workflows.publishable"))) : checks.errors.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-valid" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "row bad" }, tr("workflows.fixCount", { n: checks.errors.length, first: checks.errors[0] })), !readOnly ? /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-mini", style: { alignSelf: "flex-start", marginTop: 2 }, onClick: () => editGraph(active) }, tr("workflows.fixInEditor")) : null) : null);
  };
  const verBadge = (g) => (g.publishedVersion ?? g.version) != null ? /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-wf-ver pl-wf-card-ver" }, `v${g.publishedVersion ?? g.version}`) : null;
  return /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wfws" }, /* @__PURE__ */ import_react27.default.createElement(FilterBar, { className: "pl-wfws-bar", search: query, onSearchChange: setQuery, searchType: "text", searchClassName: "pl-wf-search", searchPlaceholder: tr("workflows.searchPlaceholder"), searchAriaLabel: tr("workflows.searchPlaceholder"), segmentAriaLabel: tr("workflows.filterAria"), activeSegment: filter, onSegmentChange: setFilter, segments: [{ key: "all", label: tr("common.all") }, { key: "changed", label: tr("workflows.filterChanged") }] }, createBtns, /* @__PURE__ */ import_react27.default.createElement("input", { ref: inputRef, type: "file", accept: "application/json", style: { display: "none" }, onChange: (e) => importFile(e.target.files?.[0]) })), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wfws-body" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-libcol", ref: libColRef }, isGlobal ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-notice" }, tr("workflows.templateNote")) : null, filtering && !pool.length ? /* @__PURE__ */ import_react27.default.createElement(EmptyState, { className: "pl-wf-empty", title: tr("empty.workflowSearch"), hint: /* @__PURE__ */ import_react27.default.createElement("span", null, tr("empty.workflowSearchHint")), actions: /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", onClick: () => {
    setQuery("");
    setFilter("all");
  } }, tr("workflows.clearSearch")) }) : groups.map((gr2) => /* @__PURE__ */ import_react27.default.createElement("section", { className: "pl-agent-section", key: gr2.key }, /* @__PURE__ */ import_react27.default.createElement(SectionHead, { title: gr2.title, count: gr2.list.length }), gr2.list.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-grid" }, gr2.list.map((g) => {
    const globalCard = isGlobal || isShared(g.id);
    return /* @__PURE__ */ import_react27.default.createElement(
      WorkflowCard,
      {
        key: g.id,
        g,
        scope,
        cls: "pl-wf-card" + (globalCard ? " shared" : "") + (activeId === g.id ? " on" : ""),
        attrs: { "data-gid": g.id, ...pressable(() => selectGraph(g.id), { "aria-pressed": activeId === g.id, "aria-label": g.name, onDoubleClick: () => editGraph(g) }) },
        badge: /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, g.publishedVersion != null ? /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-wf-ver pl-wf-card-ver" }, `v${g.publishedVersion}`) : /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-badge pl-wf-unpub" }, tr("workflows.badgeUnpublished")), globalCard ? templateBadge : null)
      }
    );
  })) : groupEmpty()))), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-maincol" }, /* @__PURE__ */ import_react27.default.createElement(SectionHead, { title: tr("workflows.previewTitle") }), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-maincol-scroll" }, renderPreview())), tplOpen && !isGlobal ? /* @__PURE__ */ import_react27.default.createElement(
    TemplateModal,
    {
      onClose: () => setTplOpen(false),
      label: tr("workflows.templatePickerTitle"),
      desc: tplStep === "pick" ? tr("workflows.templatePickerDesc") : void 0,
      footer: tplStep === "pick" ? /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => setTplOpen(false) }, tr("common.cancel")), /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button primary", disabled: busy || !tplPicked, onClick: () => setTplStep("confirm") }, tr("workflows.templateUse"))) : /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => setTplStep("pick") }, tr("workflows.templateBack")), /* @__PURE__ */ import_react27.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: confirmTemplate }, tr("workflows.templateConfirm")))
    },
    tplStep === "pick" ? templates.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-grid" }, templates.map((g) => /* @__PURE__ */ import_react27.default.createElement(
      WorkflowCard,
      {
        key: g.id,
        g,
        scope,
        cls: "pl-wf-card" + (tplPicked === g.id ? " on" : ""),
        attrs: { "data-tpl": g.id, ...pressable(() => setTplPicked(g.id), { "aria-pressed": tplPicked === g.id, "aria-label": g.name }) },
        badge: /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, verBadge(g), templateBadge),
        extra: /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-meta", style: { marginTop: 4 } }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "pill" }, tr("workflows.nodeCount", { n: (g.nodes || []).length })), /* @__PURE__ */ import_react27.default.createElement("span", { className: "pill" }, tr("workflows.reworkCount", { n: (g.edges || []).filter((e) => e.kind === "rework").length })))
      }
    ))) : /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-empty" }, /* @__PURE__ */ import_react27.default.createElement("strong", null, tr("workflows.templateEmpty"))) : tplIntro ? /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-ws-subhead", style: { marginBottom: 0 } }, /* @__PURE__ */ import_react27.default.createElement("h3", { style: { margin: 0 } }, tr("workflows.templateIntroTitle"))), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-card" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-ws-subhead", style: { marginBottom: 4 } }, /* @__PURE__ */ import_react27.default.createElement("h4", { style: { margin: 0 } }, tr("workflows.templateIntroSectionWorkflow")), /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-badge shared" }, "1")), /* @__PURE__ */ import_react27.default.createElement(WorkflowCard, { g: tplIntro.g, scope, cls: "pl-wf-card", attrs: { "data-tpl-intro": "workflow" }, badge: /* @__PURE__ */ import_react27.default.createElement(import_react27.default.Fragment, null, verBadge(tplIntro.g), templateBadge) })), /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-card" }, /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-ws-subhead", style: { marginBottom: 4 } }, /* @__PURE__ */ import_react27.default.createElement("h4", { style: { margin: 0 } }, tr("workflows.templateIntroSectionAgents")), tplIntro.missing.length ? /* @__PURE__ */ import_react27.default.createElement("span", { className: "pl-badge shared" }, tplIntro.missing.length) : null), tplIntro.missing.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-wf-agentsel-list", role: "list" }, tplIntro.missing.map((a2) => /* @__PURE__ */ import_react27.default.createElement("div", { key: a2.id, className: "pl-wf-agentsel-row", "data-tpl-intro": "agent" }, /* @__PURE__ */ import_react27.default.createElement(Avatar, { agent: a2, size: 32 }), /* @__PURE__ */ import_react27.default.createElement("span", { className: "who" }, /* @__PURE__ */ import_react27.default.createElement("span", { className: "n" }, a2.displayName || a2.name || "?"), /* @__PURE__ */ import_react27.default.createElement("span", { className: "r" }, a2.name)), /* @__PURE__ */ import_react27.default.createElement("span", { className: "tag" }, tr("workflows.templateWillCreate"))))) : /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-agent-note" }, tr("workflows.templateIntroNoAgents")), tplIntro.reused.length ? /* @__PURE__ */ import_react27.default.createElement("div", { className: "pl-agent-note", style: { marginTop: 6 } }, tr("workflows.templateReused", { names: tplIntro.reused.join("、") })) : null)) : null
  ) : null));
}

// src/client/features/agents/AgentPage.tsx
var import_react29 = __toESM(require_react(), 1);

// src/client/features/agents/AgentChat.tsx
var import_react28 = __toESM(require_react(), 1);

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
var chatStatusOf = (chat, statuses) => statuses.includes(String(chat?.status)) ? String(chat?.status) : "idle";
function chatModelGroups(options) {
  const groups = /* @__PURE__ */ new Map();
  for (const o2 of Array.isArray(options) ? options : []) {
    if (!o2 || !o2.value) continue;
    const g = String(o2.group || ""), list = groups.get(g) || [];
    list.push({ value: String(o2.value), label: String(o2.label || o2.value) });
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

// src/client/features/agents/AgentChat.tsx
function AgentChatButton({ agent, busy, disabled, cannot, onOpen }) {
  if (!agent || agent.kind === "human") return null;
  const off = Boolean(busy) || Boolean(disabled) || Boolean(cannot);
  return /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-chat", role: "group", "aria-label": tr("agents.chat.group", { name: agent.displayName || agent.name }), onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react28.default.createElement(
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
function AgentChatModal({ agent, scope, sessionId, models, efforts, catalog, ctx, busy, cannot, onClose }) {
  const [picked, setPicked] = (0, import_react28.useState)(null), [pickedEffort, setPickedEffort] = (0, import_react28.useState)(null);
  const { busy: pending, error, setError, run } = useAsyncAction();
  const [preview, setPreview] = (0, import_react28.useState)(null), [previewFailed, setPreviewFailed] = (0, import_react28.useState)(false);
  const ref = (0, import_react28.useMemo)(() => chatRefPayload(agent, scope), [agent?.id, scope]);
  (0, import_react28.useEffect)(() => {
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
  const disabled = Boolean(busy) || pending || Boolean(cannot);
  const start = async () => {
    if (disabled) return;
    const r = await run(() => postAction("workspace", "agent.chat.start", chatStartPayload(agent, scope, model, effort), sessionId));
    if (!r) return;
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
  return /* @__PURE__ */ import_react28.default.createElement(Modal, { onClose, label: tr("agents.chat.drawerLabel", { name }), scope: true, wide: true }, /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-modal-col pl-agent-chat-modal" }, /* @__PURE__ */ import_react28.default.createElement("h2", null, name), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-modal-body" }, /* @__PURE__ */ import_react28.default.createElement("section", { className: "pl-agent-chat-sec" }, /* @__PURE__ */ import_react28.default.createElement("h4", null, tr("agents.chat.promptTitle")), preview ? String(preview.text ?? "").trim() ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-md pl-agent-chat-prompt", dangerouslySetInnerHTML: { __html: renderMarkdown(preview.text) } }) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-note" }, tr("agents.chat.promptEmpty")) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-note" }, tr(previewFailed ? "agents.chat.previewFailed" : "common.loading"))), /* @__PURE__ */ import_react28.default.createElement("section", { className: "pl-agent-chat-sec" }, /* @__PURE__ */ import_react28.default.createElement("h4", null, tr("agents.chat.skillsTitle")), preview ? skillList.length ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-chip-row" }, skillList.map((s2) => /* @__PURE__ */ import_react28.default.createElement("span", { key: s2, className: "pl-chip" }, s2))) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-note" }, tr("agents.chat.skillsEmpty")) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-note" }, tr(previewFailed ? "agents.chat.previewFailed" : "common.loading")))), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-chat-foot" }, /* @__PURE__ */ import_react28.default.createElement("label", { className: "pl-agent-chat-field" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "k" }, tr("agents.chat.modelLabel", { name })), /* @__PURE__ */ import_react28.default.createElement("select", { className: "pl-select", value: model, disabled, title: tr("agents.chat.modelTitle"), onChange: (e) => {
    setPicked(e.target.value);
    setPickedEffort(null);
    setError(null);
  } }, /* @__PURE__ */ import_react28.default.createElement("option", { value: "" }, tr("agents.chat.modelDefault")), chatModelGroups(catalogModelOptions(catalog)).map((g) => g.group ? /* @__PURE__ */ import_react28.default.createElement("optgroup", { key: g.group, label: g.group }, g.items.map((i) => /* @__PURE__ */ import_react28.default.createElement("option", { key: i.value, value: i.value }, i.label))) : g.items.map((i) => /* @__PURE__ */ import_react28.default.createElement("option", { key: i.value, value: i.value }, i.label))))), option ? /* @__PURE__ */ import_react28.default.createElement("label", { className: "pl-agent-chat-field" }, /* @__PURE__ */ import_react28.default.createElement("span", { className: "k" }, tr("agents.chat.effortLabel")), /* @__PURE__ */ import_react28.default.createElement("select", { className: "pl-select pl-agent-chat-effort", value: effort, disabled, title: tr("agents.chat.effortTitle"), onChange: (e) => {
    setPickedEffort(e.target.value);
    setError(null);
  } }, /* @__PURE__ */ import_react28.default.createElement("option", { value: "" }, tr("agents.chat.effortDefault")), option.efforts.map((e) => /* @__PURE__ */ import_react28.default.createElement("option", { key: e.id, value: e.id }, e.name)))) : null, error ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-error pl-agent-chat-error", role: "alert" }, error) : null), /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-modal-actions" }, /* @__PURE__ */ import_react28.default.createElement("button", { type: "button", className: "pl-button", onClick: onClose }, tr("common.close")), /* @__PURE__ */ import_react28.default.createElement("button", { type: "button", className: "pl-button primary pl-agent-chat-open", disabled, "aria-busy": pending, onClick: start }, tr(pending ? "agents.chat.starting" : "agents.chat.open")))));
}
function AgentRecentChats({ agent, scope, chats, ctx, limit = 3, title }) {
  if (!agent || agent.kind === "human") return null;
  const list = chatsOfAgent(chats, agent, scope).filter((c) => !isArchived(c)).slice(0, limit);
  const body = list.length ? /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-chats", role: "list", "aria-label": tr("agents.chat.recent") }, list.map((c) => {
    const status = chatStatusOf(c, SESSION_STATUSES);
    return /* @__PURE__ */ import_react28.default.createElement("div", { role: "listitem", key: c.id, className: "pl-agent-chat-row" }, /* @__PURE__ */ import_react28.default.createElement(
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
      /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-badge " + status }, tr(SESSION_STATUS_LABEL[status])),
      c.agentGone ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "pl-badge" }, tr("agents.chat.agentGone")) : null,
      c.lastActiveAt ? /* @__PURE__ */ import_react28.default.createElement("span", { className: "when" }, relativeTime(new Date(Number(c.lastActiveAt)).toISOString())) : null,
      /* @__PURE__ */ import_react28.default.createElement("span", { className: "model" }, c.model ? modelDisplayLabel(c.model) : tr("agents.chat.modelDefault"))
    ));
  })) : /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-note" }, tr("agents.chat.recentEmpty"));
  return /* @__PURE__ */ import_react28.default.createElement("div", { className: "pl-agent-chat-block", onClick: (e) => e.stopPropagation() }, title ? /* @__PURE__ */ import_react28.default.createElement("h4", null, tr("agents.chat.recent")) : null, body);
}

// src/client/features/agents/AgentPage.tsx
function AgentPage(props) {
  const panel = usePanel(), { graphs, copyAgent, chats, models, efforts } = props;
  const scope = props.scope ?? panel?.scope ?? "workspace", sessionId = props.sessionId ?? panel?.sessionId, chatSessionId = props.chatSessionId ?? panel?.sessionId;
  const agents = agentListOf(props.agents ?? panel?.agents);
  const act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false, ctx = props.ctx ?? panel?.ctx;
  const [query, setQuery] = (0, import_react29.useState)(""), [detail, setDetail] = (0, import_react29.useState)(null);
  const [catalog, setCatalog] = (0, import_react29.useState)({ providers: [], skills: [] }), [tplOpen, setTplOpen] = (0, import_react29.useState)(false), [tplPicked, setTplPicked] = (0, import_react29.useState)(null);
  const [chatAgent, setChatAgent] = (0, import_react29.useState)(null);
  const chatOverlayRef = (0, import_react29.useRef)(null);
  if (chatOverlayRef.current === null) chatOverlayRef.current = nextOverlayKey();
  const chatDisabled = !chatSessionId;
  (0, import_react29.useEffect)(() => {
    let alive = true;
    fetchCatalog(sessionId).then((d) => {
      if (alive && d) setCatalog(d);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [sessionId]);
  const chatModal = chatAgent ? /* @__PURE__ */ import_react29.default.createElement(OverlaySlot, { id: chatOverlayRef.current }, /* @__PURE__ */ import_react29.default.createElement(AgentChatModal, { agent: chatAgent, scope, sessionId: chatSessionId, models, efforts, catalog, ctx, busy, cannot: chatDisabled, onClose: () => setChatAgent(null) })) : null;
  const all = Array.isArray(agents) ? agents : [], local = scope === "global" ? [] : all.filter((a2) => !isShared(a2.id)), global = all.filter((a2) => scope === "global" || isShared(a2.id));
  const tplPool = all.filter((a2) => isShared(a2.id) && a2.kind !== "human"), tplAgent = tplPool.find((a2) => a2.id === tplPicked) || null;
  const needle = query.trim().toLowerCase(), match = (a2) => !needle || [a2.displayName, a2.name, a2.role, ...a2.skills || []].join(" ").toLowerCase().includes(needle);
  const sortList = (list) => [...list].sort((a2, b2) => String(b2.createdAt || "").localeCompare(String(a2.createdAt || "")) || String(a2.displayName || a2.name || "").localeCompare(String(b2.displayName || b2.name || "")));
  const localList = sortList(local.filter(match)), globalList = sortList(global.filter(match));
  const open = (agent, isNew = false, initialKind = "agent") => setDetail({ agent, isNew, initialKind }), onCopy = (agent) => copyAgent?.(agent);
  if (detail) return /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-page" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-body" }, /* @__PURE__ */ import_react29.default.createElement(AgentProfile, { agent: detail.agent, isNew: detail.isNew, initialKind: detail.initialKind, scope, graphs, act, busy, catalog, sessionId: chatSessionId || sessionId, onClose: () => setDetail(null), onCopy, chats, ctx, onChat: setChatAgent })), chatModal);
  const groups = scope === "global" ? [{ key: "global", title: tr("workflows.templateGroup"), list: globalList }] : [{ key: "local", title: tr("agents.groupOwn"), list: localList }];
  const grid = (list) => /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-grid" }, list.map((a2) => /* @__PURE__ */ import_react29.default.createElement(AgentCard, { key: a2.id, agent: a2, scope, usage: usageOf(a2.id, graphs).length, busy, onOpen: () => open(a2), onCopy, chats, ctx, onChat: setChatAgent, chatDisabled })));
  const blankBtn = /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button primary", disabled: busy, onClick: () => open(null, true, "agent") }, tr(scope === "global" ? "agents.newShared" : "agents.newAgent"));
  const tplBtn = scope === "global" ? null : /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => {
    setTplPicked(null);
    setTplOpen(true);
  }, "aria-haspopup": "dialog" }, tr("agents.newFromTemplate"));
  const createBtns = /* @__PURE__ */ import_react29.default.createElement(import_react29.default.Fragment, null, blankBtn, tplBtn);
  const groupBody = (g) => {
    if (!g.list.length) return /* @__PURE__ */ import_react29.default.createElement(
      EmptyState,
      {
        className: "pl-agent-empty",
        title: tr(g.key === "local" ? "empty.agentsOwn" : scope === "global" ? "empty.agentsShared" : "empty.agentsGlobal"),
        hint: /* @__PURE__ */ import_react29.default.createElement("span", null, tr(g.key === "local" ? "empty.agentsOwnHint" : scope === "global" ? "empty.agentsSharedHint" : "empty.agentsGlobalHint")),
        actions: g.key === "local" || scope === "global" ? createBtns : null
      }
    );
    const ai = g.list.filter((a2) => a2.kind !== "human"), humans = g.list.filter((a2) => a2.kind === "human");
    return !humans.length ? grid(ai) : !ai.length ? grid(humans) : /* @__PURE__ */ import_react29.default.createElement(import_react29.default.Fragment, null, grid(ai), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-human-sep", role: "presentation" }), grid(humans));
  };
  return /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-page" }, scope === "global" ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-skills-note" }, tr("workflows.templateNote")) : null, /* @__PURE__ */ import_react29.default.createElement(FilterBar, { className: "pl-agent-toolbar", search: query, onSearchChange: setQuery, searchType: "text", searchClassName: "pl-agent-search", searchPlaceholder: tr("workflows.palette.searchPlaceholder"), searchAriaLabel: tr("workflows.palette.searchPlaceholder"), countText: /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-agent-count" }, tr("agents.count", { n: scope === "global" ? global.length : local.length })) }, createBtns), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-body" }, groups.map((g) => /* @__PURE__ */ import_react29.default.createElement("section", { className: "pl-agent-section", key: g.key }, /* @__PURE__ */ import_react29.default.createElement(SectionHead, { title: g.title, count: g.list.length }), groupBody(g)))), tplOpen ? /* @__PURE__ */ import_react29.default.createElement(
    TemplateModal,
    {
      onClose: () => setTplOpen(false),
      label: tr("agents.templatePickerTitle"),
      desc: tr("agents.templatePickerDesc"),
      footer: /* @__PURE__ */ import_react29.default.createElement(import_react29.default.Fragment, null, /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button", disabled: busy, onClick: () => setTplOpen(false) }, tr("common.cancel")), /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button primary", disabled: busy || !tplAgent, onClick: async () => {
        if (tplAgent) {
          setTplOpen(false);
          await copyAgent?.(tplAgent);
        }
      } }, tr("agents.templateUse")))
    },
    /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-wf-agentsel-list", role: "listbox", "aria-label": tr("agents.templatePickerTitle") }, tplPool.length ? tplPool.map((a2) => /* @__PURE__ */ import_react29.default.createElement(
      "button",
      {
        key: a2.id,
        type: "button",
        role: "option",
        "aria-selected": tplPicked === a2.id,
        className: "pl-wf-agentsel-row" + (tplPicked === a2.id ? " on" : ""),
        onClick: () => setTplPicked(a2.id)
      },
      /* @__PURE__ */ import_react29.default.createElement(Avatar, { agent: a2, size: 32 }),
      /* @__PURE__ */ import_react29.default.createElement("span", { className: "who" }, /* @__PURE__ */ import_react29.default.createElement("span", { className: "n" }, a2.displayName || a2.name || "?"), /* @__PURE__ */ import_react29.default.createElement("span", { className: "r" }, a2.name || "")),
      /* @__PURE__ */ import_react29.default.createElement("span", { className: "tag" }, tr("workflows.templateTag"))
    )) : /* @__PURE__ */ import_react29.default.createElement("div", { className: "empty" }, /* @__PURE__ */ import_react29.default.createElement("strong", null, tr("agents.templateEmpty"))))
  ) : null, chatModal);
}
function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, chats, ctx, onChat, chatDisabled }) {
  const human = agent.kind === "human", shared = scope !== "global" && isShared(agent.id), globalScope = shared || scope === "global";
  const source = tr(globalScope ? "workflows.srcGlobal" : "workflows.srcOwn"), canCopy = scope === "global" ? !human : shared, noSession = scope === "global" && !latestWorkspaceSessionId();
  return /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-card" + (globalScope ? " shared" : ""), title: `${agent.displayName || agent.name} · ${source} · ${agent.id}`, ...pressable(onOpen, { "aria-label": tr("agents.openChat", { name: agent.displayName || agent.name }) }) }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "av" }, /* @__PURE__ */ import_react29.default.createElement(Avatar, { agent, size: 40 })), /* @__PURE__ */ import_react29.default.createElement("div", { className: "idn" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "name" }, /* @__PURE__ */ import_react29.default.createElement("span", { className: "txt" }, agent.displayName || agent.name), human ? /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-badge human badge" }, tr("agents.kindHuman")) : null), /* @__PURE__ */ import_react29.default.createElement("div", { className: "role", title: agent.name }, agent.name)), /* @__PURE__ */ import_react29.default.createElement("div", { className: "facts" }, human ? null : /* @__PURE__ */ import_react29.default.createElement("span", { className: "pill" }, pluralText((agent.skills || []).length, tr("plural.skillOne"), tr("plural.skill"))), /* @__PURE__ */ import_react29.default.createElement("span", { className: "pill", title: tr("agents.usedByHint") }, pluralText(usage, tr("plural.usedByOne"), tr("plural.usedBy"))), canCopy ? /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-mini copy", disabled: busy || noSession, title: tr(noSession ? "workflows.templateNeedWorkspace" : "workflows.copyToWorkspace"), onClick: (e) => {
    e.stopPropagation();
    onCopy?.(agent);
  } }, tr("workflows.copyToWorkspace")) : null), /* @__PURE__ */ import_react29.default.createElement(AgentRecentChats, { agent, scope, chats, ctx, limit: 3 }), /* @__PURE__ */ import_react29.default.createElement(AgentChatButton, { agent, busy, cannot: chatDisabled, onOpen: onChat }));
}
function AssetFields({
  skills,
  ownedSkills,
  readOnly,
  busy,
  emptySkillsText,
  skillsLabel,
  onChangeSkills,
  onOpenSkillConfig,
  wrapped = false
}) {
  const owned = Array.isArray(ownedSkills) ? ownedSkills : [], ownedNames = new Set(owned.map((i) => i.name));
  const refNames = skills.filter((name) => !ownedNames.has(name));
  const field = /* @__PURE__ */ import_react29.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-field-head" }, /* @__PURE__ */ import_react29.default.createElement("label", null, skillsLabel || tr("agents.skillField")), readOnly || !onOpenSkillConfig ? null : /* @__PURE__ */ import_react29.default.createElement("button", { type: "button", className: "pl-mini", disabled: busy, onClick: onOpenSkillConfig }, tr("skills.configTitle"))), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-chip-row" }, refNames.length ? refNames.map((name) => /* @__PURE__ */ import_react29.default.createElement("span", { key: name, className: "pl-skill-chip" }, name, readOnly ? null : /* @__PURE__ */ import_react29.default.createElement("button", { type: "button", "aria-label": tr("agents.removeSkill", { s: name }), onClick: () => onChangeSkills(skills.filter((x2) => x2 !== name)) }, "×"))) : /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-agent-note" }, emptySkillsText || tr("empty.skills"))), owned.length ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-note" }, tr("skills.ownNames", { names: owned.map((i) => i.name).join("、") })) : null);
  return wrapped ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-form" }, field) : field;
}
function AgentProfile({ agent, isNew, scope, graphs, act, busy, catalog, onClose, onCopy, initialKind, sessionId, chats, ctx, onChat }) {
  const shared = scope !== "global" && agent && isShared(agent.id), readOnly = Boolean(shared);
  const [f, setF] = (0, import_react29.useState)(() => {
    const displayName = agent?.displayName || agent?.name || "", avatarSeed = agent?.avatarSeed || agent?.name || "";
    return { displayName, role: agent?.role || "", kind: agent?.kind || initialKind || "agent", slug: agent?.name || slugifyName(displayName), basePrompt: agent?.basePrompt || "", avatarSeed, avatarColor: avatarBg2({ avatarColor: agent?.avatarColor, avatarSeed: avatarSeed || displayName }), skills: Array.isArray(agent?.skills) ? [...agent.skills] : [], ownedSkills: parseOwnedSkills(agent?.ownedSkills) };
  });
  const human = f.kind === "human", [skillDialog, setSkillDialog] = (0, import_react29.useState)(false), [error, setError] = (0, import_react29.useState)(null), [slugTouched, setSlugTouched] = (0, import_react29.useState)(false);
  const [dirty, setDirty] = (0, import_react29.useState)(false), [leave, setLeave] = (0, import_react29.useState)(false), usage = (0, import_react29.useMemo)(() => agent ? usageOf(agent.id, graphs) : [], [agent, graphs]);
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
  return /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-detail" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-detail-head" }, /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button pl-icon-btn", onClick: () => dirty ? setLeave(true) : onClose(), "aria-label": tr("nav.backAgents"), title: tr("nav.backAgents") }, /* @__PURE__ */ import_react29.default.createElement(BackIcon, null)), /* @__PURE__ */ import_react29.default.createElement("div", { className: "title" }, /* @__PURE__ */ import_react29.default.createElement("span", { className: "txt" }, title), human ? /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-badge human" }, tr("agents.kindHuman")) : /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-badge agent" }, "Agent"), /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-badge shared" }, source)), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-spacer" }), isNew ? null : /* @__PURE__ */ import_react29.default.createElement(AgentChatButton, { agent, busy, cannot: !sessionId, onOpen: onChat }), canCopy ? /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button", disabled: busy || noSession, title: tr(noSession ? "workflows.templateNeedWorkspace" : "workflows.copyToWorkspace"), onClick: () => onCopy?.(agent) }, tr("workflows.copyToWorkspace")) : null, canDelete ? /* @__PURE__ */ import_react29.default.createElement(ConfirmButton, { label: tr("common.delete"), confirmLabel: tr("agents.deleteConfirm"), className: "pl-button danger", armedClassName: "", resetMs: 3e3, disabled: busy || usage.length > 0, title: usage.length ? tr("agents.deleteBlocked", { n: usage.length }) : tr("agents.softDeleteHint"), onConfirm: remove }) : null, !readOnly ? /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-button primary", disabled: busy || slugInvalid, onClick: save }, tr(isNew ? "common.create" : "common.save")) : null), leave ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-leave" }, /* @__PURE__ */ import_react29.default.createElement("span", null, tr("agents.unsavedBadge")), /* @__PURE__ */ import_react29.default.createElement("span", { className: "spacer" }), /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-mini", onClick: () => {
    setLeave(false);
    save();
  } }, tr("common.saveLeave")), /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-mini", onClick: onClose }, tr("workflows.editor.discard")), /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-mini", onClick: () => setLeave(false) }, tr("common.cancel"))) : null, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-detail-grid" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-block" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-identity" }, /* @__PURE__ */ import_react29.default.createElement(Avatar, { agent: { ...agent, ...f, avatarSeed: f.avatarSeed, avatarColor: f.avatarColor }, size: "big" }), /* @__PURE__ */ import_react29.default.createElement("div", { className: "who" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "n" }, f.displayName || tr("common.unnamed")), /* @__PURE__ */ import_react29.default.createElement("div", { className: "s" }, human ? tr("agents.humanGateBadge") : f.slug || agent?.name || tr("agents.noRole"))), readOnly ? null : /* @__PURE__ */ import_react29.default.createElement("button", { className: "pl-mini", onClick: shuffleAvatar }, tr("common.shuffle"))), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-form" }, /* @__PURE__ */ import_react29.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react29.default.createElement("label", null, tr("agents.nameField")), /* @__PURE__ */ import_react29.default.createElement("input", { value: f.displayName, disabled: readOnly, placeholder: tr("agents.namePlaceholder"), onChange: (e) => {
    if (!slugTouched) setF((p) => ({ ...p, displayName: e.target.value, slug: slugifyName(e.target.value) }));
    else set("displayName", e.target.value);
  } })), /* @__PURE__ */ import_react29.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react29.default.createElement("label", null, tr("agents.slugField")), /* @__PURE__ */ import_react29.default.createElement("input", { value: human ? "human" : f.slug || "", disabled: readOnly || !isNew || human, "aria-label": tr("agents.slugField"), placeholder: tr("agents.slugPlaceholder"), onChange: (e) => {
    setSlugTouched(true);
    set("slug", e.target.value);
  } })), isNew && !human && !slugTouched ? /* @__PURE__ */ import_react29.default.createElement("p", { className: "pl-agent-hint", style: { marginTop: 0 } }, tr("agents.slugHint")) : null, slugInvalid ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-error" }, tr("agents.slugInvalid")) : null, human ? null : /* @__PURE__ */ import_react29.default.createElement(import_react29.default.Fragment, null, /* @__PURE__ */ import_react29.default.createElement(
    AssetFields,
    {
      skills: f.skills,
      ownedSkills: f.ownedSkills,
      readOnly,
      busy,
      emptySkillsText: tr("empty.skills"),
      skillsLabel: tr("agents.skillField"),
      onChangeSkills: (skills) => set("skills", skills),
      onOpenSkillConfig: () => setSkillDialog(true)
    }
  ), /* @__PURE__ */ import_react29.default.createElement("div", { className: "field" }, /* @__PURE__ */ import_react29.default.createElement("label", null, tr("agents.promptField")), /* @__PURE__ */ import_react29.default.createElement(PromptField, { value: f.basePrompt, onChange: (v) => set("basePrompt", v), disabled: readOnly, height: 180, ariaLabel: tr("agents.promptField") }))))), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-block" }, /* @__PURE__ */ import_react29.default.createElement("h4", null, tr("agents.usedByTitle")), /* @__PURE__ */ import_react29.default.createElement("p", { className: "pl-agent-hint" }, tr("agents.usedByHint")), usage.length ? usage.map((u, i) => /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-usage-row", key: i }, /* @__PURE__ */ import_react29.default.createElement("span", { className: "u" }, /* @__PURE__ */ import_react29.default.createElement("strong", null, u.graph), /* @__PURE__ */ import_react29.default.createElement("span", { className: "pl-muted" }, " / "), u.node))) : /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-note" }, tr("empty.usedBy")), isNew ? null : /* @__PURE__ */ import_react29.default.createElement(AgentRecentChats, { agent, scope, chats, ctx, limit: 10, title: true }), /* @__PURE__ */ import_react29.default.createElement("h4", { style: { marginTop: 14 } }, tr("agents.semanticsTitle")), /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-agent-note" }, tr(human ? "agents.humanSemantics" : "agents.agentSemantics")), error ? /* @__PURE__ */ import_react29.default.createElement("div", { className: "pl-error", style: { marginTop: 12 } }, error) : null)), skillDialog ? /* @__PURE__ */ import_react29.default.createElement(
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

// src/client/features/skills/SkillsPage.tsx
var import_react30 = __toESM(require_react(), 1);
var SOURCE_LABELS = { all: "common.all", A: "skills.typeSystem", B: "skills.typeWorkspace", C: "skills.typeNode", D: "skills.typeAgent" };
function SkillsPage(props) {
  const panel = usePanel();
  const scope = props.scope ?? panel?.scope ?? "workspace";
  const sessionId = props.sessionId !== void 0 ? props.sessionId : scope === "workspace" ? panel?.sessionId : void 0;
  useLang();
  const [data, setData] = (0, import_react30.useState)(null), { error, setError, busy: loading, run } = useAsyncAction(true);
  const [query, setQuery] = (0, import_react30.useState)(""), [source, setSource] = (0, import_react30.useState)("all"), [sortMode, setSortMode] = (0, import_react30.useState)("name"), [selectedKey, setSelectedKey] = (0, import_react30.useState)(null);
  const [preview, setPreview] = (0, import_react30.useState)(null), [previewState, setPreviewState] = (0, import_react30.useState)("idle"), [fallback, setFallback] = (0, import_react30.useState)(false);
  const loadStats = (0, import_react30.useCallback)(async () => {
    const r = await run(async () => {
      const res = await resolveSkillsStats({
        scope,
        sessionId,
        boundSessionId: scope === "workspace" ? sessionId : latestWorkspaceSessionId(),
        workspaceStats: (sid) => queryAction("workspace", "skills.stats", {}, sid),
        globalStats: async () => {
          const res2 = await queryAction("global", "skills.stats", {});
          if (!res2.ok) throw new Error(res2.error || "skills.stats failed");
          return res2.data;
        }
      });
      if (!res.ok) throw new Error(res.error || "skills.stats failed");
      return res;
    }, () => {
      setData(null);
      setFallback(false);
    });
    if (r) {
      setData(r.data);
      setFallback(r.workspaceFallback);
    }
  }, [scope, sessionId]);
  (0, import_react30.useEffect)(() => {
    loadStats();
  }, [loadStats]);
  const ws = data?.workspace, entries2 = scope === "workspace" ? [...data?.system || [], ...ws?.skills || []] : [...data?.system || [], ...data?.globalOwned || []];
  const counts = countSkillSources(entries2, scope), sourceKeys = scope === "workspace" ? ["all", "A", "B", "C", "D"] : ["all", "A", "C", "D"];
  const sourceSegments = sourceKeys.map((key) => ({ key, label: tr(SOURCE_LABELS[key]), count: counts[key] || 0 }));
  const filtered = sortSkillEntries(filterSkillEntriesBySource(searchSkillEntries(entries2, query), source), sortMode);
  const sourceBadge = (s2) => tr(SOURCE_LABELS[s2] || "skills.typeAgent"), scopeLabel = (v) => tr(v === "global" ? "skills.scopeGlobal" : "skills.scopeWorkspace");
  const whoLabel = (o2) => o2?.kind === "agent" ? `Agent ${o2.displayName || o2.name}` : tr("skills.refNode", { graph: o2?.graphName, node: o2?.nodeName || o2?.nodeKey || "" });
  const selected = selectedKey ? filtered.find((s2) => `${scope}:${s2.name}` === selectedKey) || null : null;
  const previewKey = selected ? JSON.stringify([scope, selected.name, selected.sources, selected.owners?.[0] || null]) : "";
  (0, import_react30.useEffect)(() => {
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
  const fromLines = (s2) => {
    const lines = [], sources = normalizeSkillSources(s2.sources);
    if (sources.includes("A")) lines.push(tr("skills.fromSystemPath", { path: s2.path || "" }));
    if (sources.includes("B")) lines.push(tr("skills.fromProjectPath", { path: s2.path || `${ws?.dir || ""}/${s2.name}` }));
    for (const o2 of s2.owners || []) lines.push(whoLabel(o2));
    if (s2.missing) lines.push(tr("skills.missingPath", { path: s2.path || "" }));
    if (s2.shadowed) lines.push(tr(s2.shadowed === "by-workspace" ? "skills.shadowedByWorkspace" : "skills.shadowedBySystem"));
    return lines;
  };
  const skSec = (label, body) => /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-sk-sec" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-sk-sec-label" }, label), body);
  const renderPreview = () => {
    if (!selected) return /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-wf-preview-card pl-sk-preview" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-sk-preview-body" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-wf-empty pl-wf-preview-empty" }, /* @__PURE__ */ import_react30.default.createElement("strong", null, tr("skills.previewEmpty")))));
    const refs = skillRefsExceptOwners(selected.refs || [], selected.owners || []), sources = normalizeSkillSources(selected.sources), lines = fromLines(selected);
    const skillMd = preview?.files ? String(preview.files["SKILL.md"] || "") : "", fileNames = preview?.files ? Object.keys(preview.files) : [], binaries = Array.isArray(preview?.binaries) ? preview.binaries : [];
    const filesBody = previewState === "error" ? /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-skills-note warn" }, tr("skills.previewError")) : /* @__PURE__ */ import_react30.default.createElement(import_react30.default.Fragment, null, fileNames.length ? /* @__PURE__ */ import_react30.default.createElement("ul", { className: "pl-sk-files" }, fileNames.map((f) => /* @__PURE__ */ import_react30.default.createElement("li", { key: f }, f))) : /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-muted" }, tr("skills.noneValue")), binaries.length ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-skills-note" }, tr("skills.binariesNote", { names: binaries.join("、") })) : null, previewState === "loading" ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-muted", style: { padding: "8px 0" } }, tr("common.loading")) : null, previewState === "ok" && skillMd ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-md pl-ws-preview-md pl-sk-body", dangerouslySetInnerHTML: { __html: renderMarkdown(skillMd) } }) : null);
    return /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-wf-preview-card pl-sk-preview" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-sk-preview-body" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-sk-subject" }, /* @__PURE__ */ import_react30.default.createElement("span", { className: "t" }, selected.name), /* @__PURE__ */ import_react30.default.createElement("span", { className: "badges" }, sources.map((s2) => /* @__PURE__ */ import_react30.default.createElement("span", { key: s2, className: "pl-badge" }, sourceBadge(s2))))), /* @__PURE__ */ import_react30.default.createElement("p", { className: "pl-sk-desc" }, selected.description || tr("skills.noneValue")), skSec(tr("skills.fromTitle"), lines.length ? /* @__PURE__ */ import_react30.default.createElement("ul", { className: "pl-sk-from-list" }, lines.map((t, i) => /* @__PURE__ */ import_react30.default.createElement("li", { key: `f-${i}` }, t))) : /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-muted" }, tr("skills.noneValue"))), skSec(tr("skills.refsTitle"), refs.length ? /* @__PURE__ */ import_react30.default.createElement("ul", { className: "pl-sk-refs" }, refs.map((r, i) => /* @__PURE__ */ import_react30.default.createElement("li", { key: `r-${i}` }, `${scopeLabel(r.scope)} · ${whoLabel(r)}`))) : /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-muted" }, tr("skills.refsOnlyNone"))), skSec(tr("skills.filesTitle"), filesBody)));
  };
  return /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-agent-page pl-skills-page" }, /* @__PURE__ */ import_react30.default.createElement(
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
      right: /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-seg", role: "group", "aria-label": tr("skills.sortLabel") }, [["name", "skills.sortName"], ["refs", "skills.sortRefs"]].map(([k, i18n]) => /* @__PURE__ */ import_react30.default.createElement("button", { key: k, type: "button", className: sortMode === k ? "on" : "", "aria-pressed": sortMode === k, onClick: () => setSortMode(k) }, tr(i18n)))),
      countText: /* @__PURE__ */ import_react30.default.createElement("span", { className: "pl-agent-count" }, tr("skills.count", { n: filtered.length }))
    },
    /* @__PURE__ */ import_react30.default.createElement("button", { className: "pl-button", disabled: loading, onClick: loadStats }, tr("common.refresh"))
  ), error ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-skills-note warn" }, tr("skills.loadError", { error })) : null, !error && !loading && scope === "global" && !latestWorkspaceSessionId() ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-skills-note" }, tr("skills.workspaceUnavailable")) : null, !error && !loading && fallback ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-skills-note" }, tr("skills.workspaceRefsFallback")) : null, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-wfws-body" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-wf-libcol" }, /* @__PURE__ */ import_react30.default.createElement("section", { className: "pl-agent-section" }, /* @__PURE__ */ import_react30.default.createElement(SectionHead, { title: tr("skills.pageTitle"), count: filtered.length }), filtered.length ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-skill-grid", role: "list" }, filtered.map((s2) => {
    const key = `${scope}:${s2.name}`, on2 = selectedKey === key, owners = s2.owners || [], sources = normalizeSkillSources(s2.sources);
    const fromText = owners.length ? owners.length > 1 ? tr("skills.fromMore", { who: whoLabel(owners[0]), n: owners.length }) : tr("skills.fromOwner", { who: whoLabel(owners[0]) }) : sources.includes("A") ? tr("skills.fromSystem") : sources.includes("B") ? tr("skills.fromProject") : null;
    return /* @__PURE__ */ import_react30.default.createElement("div", { key, className: on2 ? "pl-skill-card on" : "pl-skill-card", role: "listitem", "aria-selected": on2, tabIndex: 0, title: s2.description || "", onClick: () => toggleSelect(key), onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleSelect(key);
      }
    } }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "head" }, /* @__PURE__ */ import_react30.default.createElement("span", { className: "name" }, s2.name), /* @__PURE__ */ import_react30.default.createElement("span", { className: "badges" }, sources.map((x2) => /* @__PURE__ */ import_react30.default.createElement("span", { key: x2, className: "pl-badge" }, sourceBadge(x2))), s2.missing ? /* @__PURE__ */ import_react30.default.createElement("span", { key: "missing", className: "pl-badge both" }, tr("skills.statusMissing")) : null, s2.shadowed ? /* @__PURE__ */ import_react30.default.createElement("span", { key: "shadow", className: "pl-badge" }, tr("skills.shadowedTag")) : null)), /* @__PURE__ */ import_react30.default.createElement("div", { className: "desc" }, s2.description || tr("skills.noneValue")), fromText ? /* @__PURE__ */ import_react30.default.createElement("div", { className: "foot pl-skill-from" }, fromText) : null);
  })) : /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-empty", style: { padding: "18px 0" } }, loading ? tr("common.loading") : tr(emptyKey, emptyKey === "skills.emptySearch" ? { q: query.trim() } : void 0)))), /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-wf-maincol" }, /* @__PURE__ */ import_react30.default.createElement("div", { className: "pl-agent-section-head" }, /* @__PURE__ */ import_react30.default.createElement("h3", null, tr("skills.previewTitle"))), renderPreview())));
}

// src/client/features/shells/WorkspacePanel.tsx
var TABS2 = ["tasks", "workflows", "agents", "skills", "settings"];
var TAB_I18N = { workflows: "nav.tabWorkflows", agents: "nav.tabAgents", skills: "nav.tabSkills", settings: "nav.tabSettings" };
function WorkspacePanel({ sessionId, compact = false, ctx }) {
  useLang();
  const { state, error, reload, updatedAt } = usePiline("workspace", sessionId), tick = useStoreTick();
  const [tab, setTab] = (0, import_react31.useState)("tasks"), [toast, setToast] = (0, import_react31.useState)(null), [selectedGraph, setSelectedGraph] = (0, import_react31.useState)(null);
  const [detail, setDetail] = (0, import_react31.useState)(null), [editTask, setEditTask] = (0, import_react31.useState)(null), [dialog, setDialog] = (0, import_react31.useState)(null);
  const [newTaskOpen, setNewTaskOpen] = (0, import_react31.useState)(false), [canvasTaskId, setCanvasTaskId] = (0, import_react31.useState)(null), [treeW, setTreeW] = (0, import_react31.useState)(320);
  const { busy, act } = usePanelAct("workspace", setToast, sessionId);
  const agents = state ? agentById(state.agents) : /* @__PURE__ */ new Map();
  const panel = { scope: "workspace", sessionId, act, busy, setToast, ctx, state: state || void 0, agents };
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
  return /* @__PURE__ */ import_react31.default.createElement(
    PanelShell,
    {
      panel,
      className: "pl-root" + (compact ? " compact" : ""),
      subtitle: tr("nav.pageTasks"),
      tabsAriaLabel: tr("nav.viewPiLine"),
      tabsContent: TABS2.map((key) => /* @__PURE__ */ import_react31.default.createElement(TabButton, { key, on: tab === key, onClick: () => switchTab(key) }, key === "tasks" ? /* @__PURE__ */ import_react31.default.createElement(import_react31.default.Fragment, null, tr("nav.tabTasks"), decisionCount ? /* @__PURE__ */ import_react31.default.createElement("span", { className: "pl-tab-badge" }, decisionCount > 99 ? "99+" : decisionCount) : null) : tr(TAB_I18N[key]))),
      updatedAt,
      hasState: Boolean(state),
      error,
      errorMessage: tr("toast.loadErrorTasks", { error }),
      onReload: reload,
      draftOpen: Boolean(dialog || editTask || newTaskOpen),
      dataMovedText: tr("common.dataMovedGuard"),
      collapsibleTools: true,
      topSlot: state ? /* @__PURE__ */ import_react31.default.createElement(DecisionPanel, null) : null,
      toast,
      setToast,
      overlays: editTask || newTaskOpen || dialog ? /* @__PURE__ */ import_react31.default.createElement(import_react31.default.Fragment, null, editTask ? /* @__PURE__ */ import_react31.default.createElement(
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
      ) : null, newTaskOpen ? /* @__PURE__ */ import_react31.default.createElement(NewTaskDialog, { published: publishedGraphs, agents: state?.agents || [], sessionId, busy, onClose: () => setNewTaskOpen(false), onCreate: submitNewTask, onGoWorkflows: () => {
        setNewTaskOpen(false);
        setSelectedGraph(state?.graphs?.[0]?.id || null);
        setTab("workflows");
      } }) : null, dialog ? /* @__PURE__ */ import_react31.default.createElement(PromptDialog, { ...dialog, busy, onClose: () => setDialog(null) }) : null) : null
    },
    tab === "tasks" && state ? /* @__PURE__ */ import_react31.default.createElement("div", { className: "pl-page pl-page-tasks" }, /* @__PURE__ */ import_react31.default.createElement(TaskWorkspace, { state, agents, openTask: setDetail, openWorkflow: (id) => {
      setSelectedGraph(id);
      setTab("workflows");
    }, createTask: () => setNewTaskOpen(true), runTask: startTask, canvasTaskId, setCanvasTaskId, canvasTask, treeW, setTreeW })) : null,
    tab === "workflows" && state ? /* @__PURE__ */ import_react31.default.createElement("div", { className: "pl-page pl-page-workflows" }, /* @__PURE__ */ import_react31.default.createElement(WorkflowWorkspace, { graphs: state.graphs || [], setDialog, selectedId: selectedGraph, onSelect: setSelectedGraph, surface: "sidebar" })) : null,
    tab === "agents" && state ? /* @__PURE__ */ import_react31.default.createElement("div", { className: "pl-page pl-page-agents" }, /* @__PURE__ */ import_react31.default.createElement(AgentPage, { graphs: state.graphs || [], chats: state.agentChats || [], models: state.agentChatModels || {}, efforts: state.agentChatEfforts || {}, copyAgent: (a2) => act("agent.instantiate", { agentId: a2.sourceId || String(a2.id).slice("shared:agent:".length) }, tr("toast.copiedWorkspace")) })) : null,
    tab === "skills" ? /* @__PURE__ */ import_react31.default.createElement("div", { className: "pl-page pl-page-skills" }, /* @__PURE__ */ import_react31.default.createElement(SkillsPage, null)) : null,
    tab === "settings" && state ? /* @__PURE__ */ import_react31.default.createElement("div", { className: "pl-page pl-page-settings" }, /* @__PURE__ */ import_react31.default.createElement(WorkspaceSettingsPage, null)) : null,
    detailTask && state ? /* @__PURE__ */ import_react31.default.createElement(TaskDetailDrawer, { task: detailTask, agents, tick, workspacePath: state.workspace?.path || "", close: () => setDetail(null), onEdit: setEditTask, editOpen: Boolean(editTask && editTask.id === detailTask.id), runTask: startTask, leaderSessionId }) : null
  );
}

// src/client/features/shells/GlobalPanel.tsx
var import_react32 = __toESM(require_react(), 1);
var kv = (label, value) => /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-kv", key: label }, /* @__PURE__ */ import_react32.default.createElement("span", null, label), value);
function GlobalPanel({ ctx }) {
  useLang();
  const { state, error, reload, updatedAt } = usePiline("global"), design = usePiline("globalDesign");
  const [tab, setTab] = (0, import_react32.useState)("workflows"), [toast, setToast] = (0, import_react32.useState)(null), [selectedGraph, setSelectedGraph] = (0, import_react32.useState)(null);
  const [dialog, setDialog] = (0, import_react32.useState)(null), [copyResult, setCopyResult] = (0, import_react32.useState)(null);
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
  const panel = { scope: "global", sessionId: boundSid, act, busy, setToast, ctx, state: design.state || void 0, agents };
  const copyModal = copyResult ? (() => {
    const r = copyResult.result || {}, title = tr(copyResult.type === "agent.instantiate" ? "instantiate.titleAgent" : "instantiate.titleWorkflow");
    const rows = [
      ...r.graphName ? [[tr("instantiate.workflowCreated"), r.graphName]] : [],
      ...(r.agents || []).map((a2) => [tr(a2.reused ? "instantiate.agentReused" : "instantiate.agentCreated"), a2.name || a2.agentId]),
      ...r.skills?.length ? [[tr("instantiate.skills"), r.skills.join("、")]] : [],
      ...r.skipped?.length ? [[tr("instantiate.skipped"), r.skipped.join("、")]] : [],
      ...(r.warnings || []).map((w) => [tr("instantiate.warnings"), w])
    ];
    return /* @__PURE__ */ import_react32.default.createElement(Modal, { onClose: () => setCopyResult(null), label: title }, /* @__PURE__ */ import_react32.default.createElement("h2", null, title), rows.map(([k, v], i) => /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-kv", key: i }, /* @__PURE__ */ import_react32.default.createElement("span", null, k), /* @__PURE__ */ import_react32.default.createElement("strong", null, v))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-newtask-actions" }, /* @__PURE__ */ import_react32.default.createElement("button", { className: "pl-button", onClick: () => setCopyResult(null) }, tr("common.close")), /* @__PURE__ */ import_react32.default.createElement("button", { className: "pl-button primary", onClick: () => {
      setCopyResult(null);
      openAgentSession(ctx, latestWorkspaceSessionId());
    } }, tr("instantiate.open"))));
  })() : null;
  return /* @__PURE__ */ import_react32.default.createElement(
    PanelShell,
    {
      panel,
      className: "pl-root pl-page-global",
      subtitle: tr("nav.pageGlobal"),
      tabsAriaLabel: tr("nav.viewGlobal"),
      tabsContent: [["workflows", "nav.tabWorkflows"], ["agents", "nav.tabAgents"], ["skills", "nav.tabSkills"], ["settings", "nav.tabSettings"]].map(([key, i18n]) => /* @__PURE__ */ import_react32.default.createElement(TabButton, { key, on: tab === key, onClick: () => {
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
      extraToolsBefore: boundSid ? /* @__PURE__ */ import_react32.default.createElement("button", { className: "pl-button ghost", title: boundSid, onClick: () => openAgentSession(ctx, boundSid) }, tr("nav.backSession")) : null,
      extraToolsAfter: error || sseState.phase !== "open" ? /* @__PURE__ */ import_react32.default.createElement("button", { className: "pl-button ghost", onClick: refreshAll }, tr("common.refresh")) : null,
      toast,
      setToast,
      overlays: dialog || copyModal ? /* @__PURE__ */ import_react32.default.createElement(import_react32.default.Fragment, null, dialog ? /* @__PURE__ */ import_react32.default.createElement(PromptDialog, { ...dialog, busy, onClose: () => setDialog(null) }) : null, copyModal) : null
    },
    tab === "workflows" ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-page pl-page-workflows" }, design.state ? /* @__PURE__ */ import_react32.default.createElement(WorkflowWorkspace, { graphs, agents, setDialog, selectedId: selectedGraph, onSelect: setSelectedGraph, copyToWorkspace, surface: "main" }) : /* @__PURE__ */ import_react32.default.createElement(Skel, { label: tr("common.loadingWorkflow") })) : tab === "agents" ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-page pl-page-agents" }, /* @__PURE__ */ import_react32.default.createElement(AgentPage, { agents, graphs, chats: wsState?.agentChats || [], models: wsState?.agentChatModels || {}, efforts: wsState?.agentChatEfforts || {}, copyAgent: (a2) => copyToWorkspace("agent.instantiate", { agentId: a2.sourceId || a2.id }) })) : tab === "skills" ? /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-page pl-page-skills" }, /* @__PURE__ */ import_react32.default.createElement(SkillsPage, { scope: "global" })) : /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-page pl-page-settings" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-global-grid" }, /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-card pl-global-card" }, /* @__PURE__ */ import_react32.default.createElement("h3", null, tr("settings.instanceSection")), kv(tr("settings.pluginVersion"), /* @__PURE__ */ import_react32.default.createElement("strong", null, meta.pluginVersion || "—")), kv(tr("settings.globalSchema"), /* @__PURE__ */ import_react32.default.createElement("strong", null, `v${meta.schemaVersion || "—"}`)), kv(tr("settings.instanceId"), /* @__PURE__ */ import_react32.default.createElement("code", null, meta.instanceId || "—")), kv(tr("settings.globalLibrary"), /* @__PURE__ */ import_react32.default.createElement("code", { title: g.dbPath }, g.dbPath || "—"))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-card pl-global-card" }, /* @__PURE__ */ import_react32.default.createElement("h3", null, tr("settings.globalSettingsTitle")), g.settings?.length ? g.settings.map((x2, i) => /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-kv", key: x2.key || i }, /* @__PURE__ */ import_react32.default.createElement("span", null, x2.key), /* @__PURE__ */ import_react32.default.createElement("strong", null, x2.value))) : /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-empty", style: { padding: "18px 0" } }, tr("empty.globalSettings"))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-card pl-global-card" }, /* @__PURE__ */ import_react32.default.createElement("h3", null, tr("settings.workspacesTitle")), state?.workspaces?.length ? state.workspaces.map((w) => /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-global-ws-row", key: w.id }, /* @__PURE__ */ import_react32.default.createElement("div", null, /* @__PURE__ */ import_react32.default.createElement("strong", null, w.title || w.path), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-muted pl-mono", title: w.path }, w.path)), /* @__PURE__ */ import_react32.default.createElement("span", { className: "pl-muted" }, tr("settings.sessionCount", { n: w.sessions })))) : /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-empty", style: { padding: "18px 0" } }, tr("empty.workspaces")))), /* @__PURE__ */ import_react32.default.createElement("div", { className: "pl-global-note" }, tr("settings.workspaceHint")))
  );
}

// src/client/index.tsx
var ALL_STYLES = [tokens_default, primitives_default, tasks_default, workflow_default, agents_skills_default, settings_gate_default].join("\n");
var WorkspaceSidebar = (props) => /* @__PURE__ */ import_react33.default.createElement(WorkspacePanel, { sessionId: props?.sessionId, compact: true, ctx: props?.ctx });
var TabTitle = () => /* @__PURE__ */ import_react33.default.createElement("span", { className: "pl-rt-title" }, /* @__PURE__ */ import_react33.default.createElement(Icon, { size: 16 }), "PiLine");
var SlotGuard = class extends import_react33.default.Component {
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
    return /* @__PURE__ */ import_react33.default.createElement(CrashRoot, { label: this.props.label, error: this.state.error, onRetry: () => this.setState({ error: null }) });
  }
};
function CrashRoot({ label, error, onRetry }) {
  const lang = useLang(), theme = usePluginTheme();
  return /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-root", "data-pl-theme": theme.resolved, lang: lang === "en" ? "en" : "zh-CN" }, /* @__PURE__ */ import_react33.default.createElement("div", { className: "pl-error" }, tr("guard.error", { label: label ? tr(label) : tr("nav.viewPiLine"), error: String(error?.message || error) }), /* @__PURE__ */ import_react33.default.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ import_react33.default.createElement("button", { type: "button", className: "pl-button", onClick: onRetry }, tr("common.retry")))));
}
function guarded(label, target) {
  if (typeof target !== "function") return /* @__PURE__ */ import_react33.default.createElement(SlotGuard, { label }, target);
  const Component = target;
  return function Guarded(props) {
    return /* @__PURE__ */ import_react33.default.createElement(SlotGuard, { label }, /* @__PURE__ */ import_react33.default.createElement(Component, { ...props }));
  };
}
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
      icon: () => /* @__PURE__ */ import_react33.default.createElement(Icon, { size: 16 }),
      guide: [{ id: "workspace", order: 15, title: () => tr("nav.workspaceGuide"), description: () => tr("nav.workspaceGuideDesc"), icon: (props) => /* @__PURE__ */ import_react33.default.createElement(Icon, { size: 28, ...props || {} }) }]
    }), "piline: workspace tab type");
    ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: "piline" }, guarded("nav.slotGlobal", () => /* @__PURE__ */ import_react33.default.createElement(GlobalPanel, { ctx }))));
    ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: "piline", order: 20, label: () => "PiLine" }, (props) => /* @__PURE__ */ import_react33.default.createElement(Icon, { ...props || {} })));
    ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: TAB_ID }, guarded("nav.slotWorkspace", (props) => /* @__PURE__ */ import_react33.default.createElement(WorkspaceSidebar, { sessionId: props?.sessionId, ctx }))));
    ctx.slots.inject("sidebar.right.pane.tab.title", () => ctx.slots.register({ name: "sidebar.right.pane.tab.title", key: TAB_ID }, TabTitle));
    try {
      ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "piline.overlay" }, () => /* @__PURE__ */ import_react33.default.createElement(OverlayMount, null)));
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
