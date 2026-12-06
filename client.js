/* PiLine browser half. Plain JS on purpose: the bundle installs without a build step. */
window.__ModuleLoader__.load({
  id: '@local/piline',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useMemo, useCallback } = React;
    const h = React.createElement;

    const CSS = `
.pl-root{height:100%;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;padding:22px 26px 44px;box-sizing:border-box}
.pl-root *{box-sizing:border-box}
.pl-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px}
.pl-brand{display:flex;align-items:center;gap:10px}
.pl-mark{width:30px;height:30px;border-radius:9px;background:linear-gradient(145deg,#0f172a,#334155);color:#f8fafc;display:grid;place-items:center;font-weight:800;font-size:13px;letter-spacing:.04em}
.pl-brand h1{font-size:18px;margin:0;font-weight:750;letter-spacing:-.02em}
.pl-brand p{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px}
.pl-tabs{display:flex;gap:2px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:2px}
.pl-tabs button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:6px 12px;border-radius:8px;cursor:pointer}
.pl-tabs button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.06);font-weight:650}
.pl-spacer{flex:1}
.pl-workspace{font:11px ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-secondary);max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-sub{color:var(--dsw-alias-label-secondary);font-size:11px}
.pl-button{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-button:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.pl-button.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff;font-weight:650}
.pl-button.primary:hover{filter:brightness(.96)}
.pl-button.ghost{background:transparent}
.pl-button:disabled{opacity:.5;cursor:not-allowed}
.pl-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.pl-seg{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:2px;gap:2px}
.pl-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;padding:4px 9px;border-radius:6px;cursor:pointer}
.pl-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:650}
.pl-focus{height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;display:inline-flex;align-items:center;gap:7px;cursor:pointer}
.pl-focus .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-border-l2)}
.pl-focus.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-focus.on .dot{background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.pl-focus .en{font:9px ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-secondary);letter-spacing:.04em}
.pl-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.03)}
.pl-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
.pl-table th{height:34px;text-align:left;padding:0 12px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:10.5px;letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-table th:last-child{text-align:right;padding-right:20px}
.pl-table td{padding:0 12px;border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-table tr:last-child td{border-bottom:0}
.pl-wf td{height:34px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));border-left:3px solid var(--dsw-alias-brand-primary);cursor:pointer;color:var(--dsw-alias-label-primary);font-weight:650;font-size:12px}
.pl-wf:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-task td{height:48px;background:var(--dsw-alias-bg-layer-1);cursor:pointer;padding-left:24px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent)}
.pl-task:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.pl-node td{height:38px;background:var(--dsw-alias-bg-layer-2);padding-left:52px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);font-size:11.5px}
.pl-node:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-2))}
.pl-node.active td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}
.pl-node.blocked td{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-chev{display:inline-block;width:13px;color:var(--dsw-alias-label-secondary);font-size:9px;flex:none}
.pl-flex{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}
.pl-wf-name{font-size:12px}
.pl-count{color:var(--dsw-alias-label-secondary);font-size:10.5px;font-weight:400}
.pl-id{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font:10.5px ui-monospace,Menlo,monospace;font-weight:700;flex:none}
.pl-title{font-weight:650;font-size:12.5px;cursor:pointer;overflow:hidden;text-overflow:ellipsis}
.pl-title:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
.pl-progress{display:inline-flex;gap:3px;align-items:center;margin-left:2px;flex:none}
.pl-progress i{display:block;width:9px;height:4px;border-radius:3px;background:var(--dsw-alias-border-l1)}
.pl-progress i.done{background:var(--dsw-alias-state-success-primary)}
.pl-progress i.cur{background:var(--dsw-alias-brand-primary)}
.pl-progress i.blk{background:var(--dsw-alias-state-warn-primary)}
.pl-progress span{color:var(--dsw-alias-label-secondary);font:9.5px ui-monospace,Menlo,monospace;margin-left:3px}
.pl-workflow-link{margin-left:auto;height:24px;padding:0 8px;border-radius:7px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);font:11px;font-weight:650;cursor:pointer;flex:none}
.pl-owner{display:inline-flex;align-items:center;gap:6px;max-width:100%;overflow:hidden;color:var(--dsw-alias-label-primary)}
.pl-avatar{width:18px;height:18px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font:9px/1 -apple-system,sans-serif;font-weight:700;flex:none}
.pl-l1{font:8.5px ui-monospace,Menlo,monospace;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border-radius:4px;padding:1px 4px;flex:none}
.pl-status{display:flex;align-items:center;justify-content:flex-end;gap:5px;color:var(--dsw-alias-label-secondary);font-size:10.5px}
.pl-status .ring{width:9px;height:9px;border-radius:50%;border:2px solid currentColor;flex:none}
.pl-status.run{color:var(--dsw-alias-brand-primary)}
.pl-status.run .ring{border-top-color:transparent;animation:plspin 1s linear infinite}
.pl-status.done{color:var(--dsw-alias-state-success-primary)}
.pl-status.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-status.terminated{color:var(--dsw-alias-label-secondary)}
@keyframes plspin{to{transform:rotate(360deg)}}
.pl-time{color:var(--dsw-alias-label-secondary);font:10px ui-monospace,Menlo,monospace}
.pl-muted{color:var(--dsw-alias-label-secondary)}
.pl-node-no{width:18px;height:18px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2);display:inline-grid;place-items:center;font:9px ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-secondary);flex:none}
.pl-node-no.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-node-no.cur{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}
.pl-node-no.blk{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.pl-chip{font-size:9.5px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px;margin-left:2px}
.pl-mini{height:22px;padding:0 7px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:10.5px;cursor:pointer}
.pl-mini:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.pl-empty{padding:50px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px}
.pl-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:14px;margin-bottom:6px}
.pl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.pl-gcard{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px;cursor:pointer}
.pl-gcard:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-gcard.on{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.pl-gcard h3{margin:0 0 4px;font-size:13px}
.pl-gcard p{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.5}
.pl-gmeta{display:flex;align-items:center;gap:6px;margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:10px}
.pl-gmeta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px}
.pl-flow{display:flex;flex-direction:column;gap:0;padding:16px 18px}
.pl-fnode{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-2);min-width:0}
.pl-fnode .line{width:2px;height:16px;background:var(--dsw-alias-border-l2);margin-left:20px}
.pl-fnode .kind{font-size:9px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px}
.pl-fnode .assign{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:10.5px}
.pl-editor{padding:14px 16px}
.pl-edit-head{display:flex;gap:6px;margin-bottom:10px}
.pl-input{height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;min-width:0;outline:none}
.pl-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-input.grow{flex:1}
.pl-pool{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:8px 0 10px;border-bottom:1px solid var(--dsw-alias-border-l1);margin-bottom:10px}
.pl-pool-chip{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:10.5px;cursor:pointer}
.pl-pool-chip:hover{border-color:var(--dsw-alias-brand-primary)}
.pl-pool-chip.human{border-style:dashed}
.pl-edit-list{display:flex;flex-direction:column;gap:7px}
.pl-edit-node{border:1px solid var(--dsw-alias-border-l1);border-radius:9px;padding:8px;background:var(--dsw-alias-bg-layer-2)}
.pl-edit-node.on{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.pl-select{height:25px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:10.5px;padding:0 4px;max-width:120px}
.pl-textarea{width:100%;min-height:44px;margin-top:6px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:11px/1.5 inherit;resize:vertical;outline:none}
.pl-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-edit-actions{display:flex;align-items:center;gap:6px;margin-top:12px}
.pl-edit-edges{border-top:1px solid var(--dsw-alias-border-l1);margin-top:12px;padding-top:10px}
.pl-instances{margin-top:18px}
.pl-instances-head{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;font-size:12px}
.pl-instances-head .pl-muted{font-size:10.5px}
.pl-instance-row{display:grid;grid-template-columns:46px minmax(140px,1fr) minmax(100px,180px) 80px 120px;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:11px;white-space:nowrap;overflow:hidden}
.pl-instance-row:last-child{border-bottom:0}
.pl-side{display:grid;grid-template-columns:minmax(240px,320px) minmax(0,1fr);gap:14px}
.pl-agent{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px}
.pl-agent .top{display:flex;align-items:center;gap:10px}
.pl-agent .big{width:38px;height:38px;font-size:15px}
.pl-agent h3{margin:0;font-size:13px}
.pl-agent .role{color:var(--dsw-alias-label-secondary);font-size:10.5px;margin-top:1px}
.pl-agent p{margin:10px 0 0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.55}
.pl-agent .skills{display:flex;flex-wrap:wrap;gap:4px;margin-top:9px}
.pl-agent .skills span{font-size:9.5px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px;color:var(--dsw-alias-label-secondary)}
.pl-drawer{position:fixed;inset:0;background:rgba(10,15,25,.28);display:flex;justify-content:flex-end;z-index:50}
.pl-drawer-panel{width:min(520px,100%);height:100%;overflow:auto;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);padding:22px;box-shadow:-12px 0 40px rgba(0,0,0,.12)}
.pl-drawer-panel h2{margin:0 0 2px;font-size:17px}
.pl-drawer-panel .meta{color:var(--dsw-alias-label-secondary);font-size:11px;margin-bottom:16px}
.pl-drawer-panel .row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12px}
.pl-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);border-radius:10px;padding:12px 14px;font-size:12px}
.pl-toast{position:fixed;right:22px;bottom:22px;z-index:60;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-radius:9px;padding:9px 13px;font-size:11.5px;box-shadow:0 8px 24px rgba(0,0,0,.15)}
@media(max-width:800px){.pl-root{padding:16px 14px 36px}.pl-side{grid-template-columns:1fr}.pl-table th,.pl-table td{padding-left:8px;padding-right:8px}.pl-task td{padding-left:16px}.pl-node td{padding-left:32px}}
`;

    const STATUS_LABEL = { todo: '未开始', running: '进行中', blocked: '被阻塞', done: '已完成', terminated: '已终止' };
    const STATUS_CLASS = { running: 'run', blocked: 'blocked', done: 'done', terminated: 'terminated', todo: 'todo' };
    const pad2 = n => String(n).padStart(2, '0');
    const formatClock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    const formatAbsolute = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${formatClock(d)}:${pad2(d.getSeconds())}`;
    function dayDiff(now, d) { const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()); const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return Math.round((a - b) / 86400000); }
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
      const now = new Date(); const diff = now - d;
      if (diff < 0) return formatTimestamp(d, now);
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
      return formatTimestamp(d, now);
    }
    const timeTitle = iso => iso ? formatAbsolute(new Date(iso)) : '';
    const statusText = s => STATUS_LABEL[s] || s || '';
    const statusClass = s => STATUS_CLASS[s] || 'todo';

    function avatar(agent, size) {
      const name = agent?.displayName || agent?.name || '?';
      const color = agent?.avatarColor || '#64748b';
      return h('span', { className: 'pl-avatar' + (size === 'big' ? ' big' : ''), style: { background: color, width: size === 'big' ? 38 : 18, height: size === 'big' ? 38 : 18, fontSize: size === 'big' ? 15 : 9 }, title: name }, name.slice(0, 1).toUpperCase());
    }
    function owner(agent, tier) {
      return h('span', { className: 'pl-owner' }, avatar(agent), h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, agent?.displayName || agent?.name || '—'), tier ? h('span', { className: 'pl-l1' }, tier) : null);
    }
    function status(s) {
      return h('span', { className: 'pl-status ' + statusClass(s) }, h('span', { className: 'ring' }), statusText(s));
    }
    function timeCell(iso) { return h('span', { className: 'pl-time', title: timeTitle(iso) }, relativeTime(iso) || '—'); }
    function progress(nodes) {
      const normal = nodes.filter(n => n.nodeRole === 'normal');
      return h('span', { className: 'pl-progress' }, normal.map(n => h('i', { key: n.id, className: n.status === 'done' ? 'done' : n.status === 'running' ? 'cur' : n.status === 'blocked' ? 'blk' : '' })), h('span', null, `${normal.filter(n => n.status === 'done').length}/${normal.length}`));
    }
    function agentById(agents) { return new Map(agents.map(a => [a.id, a])); }

    async function call(path, options) {
      const response = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json', ...(options?.body ? { 'content-type': 'application/json' } : {}) }, ...options });
      let body = null;
      try { body = await response.json(); } catch { throw new Error(`HTTP ${response.status}`); }
      if (!body.ok) throw new Error(body.error?.message || `HTTP ${response.status}`);
      return body.data;
    }

    function Page() {
      const [state, setState] = useState(null);
      const [tab, setTab] = useState('tasks');
      const [error, setError] = useState(null);
      const [busy, setBusy] = useState(false);
      const [toast, setToast] = useState(null);
      const [selectedGraph, setSelectedGraph] = useState(null);
      const [detail, setDetail] = useState(null);

      const load = useCallback(async () => {
        try { setError(null); setState(await call('/api/piline/state')); }
        catch (e) { setError(e.message || String(e)); }
      }, []);
      useEffect(() => { load(); }, [load]);
      useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);

      const act = useCallback(async (type, payload) => {
        setBusy(true);
        try { setState(await call('/api/piline/action', { method: 'POST', body: JSON.stringify({ type, payload }) })); setToast('已更新'); }
        catch (e) { setToast(e.message || String(e)); }
        finally { setBusy(false); }
      }, []);
      const openTask = task => setDetail(task);
      const agents = state ? agentById(state.agents) : new Map();

      if (error) return h('div', { className: 'pl-root' }, h('div', { className: 'pl-error' }, `PiLine 加载失败：${error}`, h('div', { style: { marginTop: 8 } }, h('button', { className: 'pl-button', onClick: load }, '重试'))));
      if (!state) return h('div', { className: 'pl-root' }, h('div', { className: 'pl-empty' }, '正在读取当前工作区…'));

      return h('div', { className: 'pl-root' },
        h('style', null, CSS),
        h('div', { className: 'pl-head' },
          h('div', { className: 'pl-brand' }, h('span', { className: 'pl-mark' }, 'P'), h('div', null, h('h1', null, 'PiLine'), h('p', null, 'DSH · 任务与工作流'))),
          h('div', { className: 'pl-tabs' },
            ['tasks', 'workflows', 'agents'].map(key => h('button', { key, className: tab === key ? 'on' : '', onClick: () => { setTab(key); setDetail(null); if (key === 'workflows' && !selectedGraph) setSelectedGraph(state.graphs[0]?.id || null); } }, key === 'tasks' ? '任务' : key === 'workflows' ? '工作流' : 'Agent'))),
          h('div', { className: 'pl-spacer' }),
          h('span', { className: 'pl-workspace', title: state.workspace?.path }, state.workspace?.name || state.workspace?.path || 'workspace'),
          h('button', { className: 'pl-button ghost', onClick: load, disabled: busy }, '刷新')
        ),
        tab === 'tasks' ? h(TasksView, { state, agents, act, busy, openTask, openWorkflow: id => { setSelectedGraph(id); setTab('workflows'); } }) : null,
        tab === 'workflows' ? h(WorkflowsView, { state, act, busy, selectedGraph, setSelectedGraph, reload: load }) : null,
        tab === 'agents' ? h(AgentsView, { state, act, busy }) : null,
        detail ? h(TaskDetail, { task: state.tasks.find(t => t.id === detail.id) || detail, agents, act, busy, close: () => setDetail(null) }) : null,
        toast ? h('div', { className: 'pl-toast' }, toast) : null
      );
    }

    function TasksView({ state, agents, act, busy, openTask, openWorkflow }) {
      const [filter, setFilter] = useState('all');
      const [focus, setFocus] = useState(true);
      const [closedTasks, setClosedTasks] = useState(() => new Set());
      const [closedWfs, setClosedWfs] = useState(() => new Set());
      const tasks = state.tasks || [];
      const graphs = state.graphs || [];
      const visible = tasks.filter(t => filter === 'all' || t.status === 'running');
      const groups = graphs.map(g => ({ g, tasks: visible.filter(t => t.graphId === g.id) })).filter(x => x.tasks.length);
      const focusNode = n => n.isReady || n.status === 'running' || n.status === 'blocked';
      const toggleTask = id => setClosedTasks(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
      const toggleWf = id => setClosedWfs(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
      const createTask = async () => {
        const graph = graphs.find(g => g.versionStatus === 'published');
        if (!graph) { alert('先发布一个工作流版本'); return; }
        const title = prompt('任务标题'); if (!title) return;
        await act('task.create', { graphId: graph.id, title });
      };
      return h(React.Fragment, null,
        h('div', { className: 'pl-toolbar' },
          h('div', { className: 'pl-seg' }, h('button', { className: filter === 'all' ? 'on' : '', onClick: () => setFilter('all') }, '全部'), h('button', { className: filter === 'running' ? 'on' : '', onClick: () => setFilter('running') }, '进行中')),
          h('div', { className: 'pl-spacer' }),
          h('button', { className: 'pl-button', onClick: () => { setClosedTasks(new Set()); setClosedWfs(new Set()); } }, '全部展开'),
          h('button', { className: 'pl-button', onClick: () => { setClosedTasks(new Set(visible.map(t => t.id))); setClosedWfs(new Set()); } }, '全部折叠'),
          h('button', { className: 'pl-focus' + (focus ? ' on' : ''), onClick: () => setFocus(v => !v), 'aria-pressed': focus }, h('span', { className: 'dot' }), '聚焦', h('span', { className: 'en' }, 'Focus')),
          h('button', { className: 'pl-button primary', onClick: createTask, disabled: busy }, '新建任务')
        ),
        h('div', { className: 'pl-card' },
          h('table', { className: 'pl-table' },
            h('thead', null, h('tr', null, h('th', { style: { width: '58%' } }, '任务 / 环节'), h('th', { style: { width: '18%' } }, '负责人'), h('th', { style: { width: '14%' } }, '更新时间'), h('th', { style: { width: '10%' } }, '状态'))),
            h('tbody', null,
              groups.length === 0 ? h('tr', null, h('td', { colSpan: 4, className: 'pl-empty' }, h('strong', null, '还没有任务'), '在工作流页发布一个版本后新建任务；首次打开会带一个示例任务。')) : groups.map(({ g, tasks }) => {
                const wfClosed = closedWfs.has(g.id);
                return h(React.Fragment, { key: g.id },
                  h('tr', { className: 'pl-wf', onClick: () => toggleWf(g.id) }, h('td', { colSpan: 4 }, h('div', { className: 'pl-flex' }, h('span', { className: 'pl-chev' }, wfClosed ? '▸' : '▾'), h('span', { className: 'pl-wf-name' }, g.name), h('span', { className: 'pl-count' }, `${tasks.length} 个任务`)))),
                  wfClosed ? null : tasks.map(t => {
                    const taskClosed = closedTasks.has(t.id);
                    const nodes = taskClosed ? [] : (focus ? t.nodes.filter(focusNode) : t.nodes);
                    return h(React.Fragment, { key: t.id },
                      h('tr', { className: 'pl-task', onClick: () => toggleTask(t.id) },
                        h('td', null, h('div', { className: 'pl-flex' }, h('span', { className: 'pl-chev' }, taskClosed ? '▸' : '▾'), h('span', { className: 'pl-id' }, t.displayId), h('span', { className: 'pl-title', onClick: e => { e.stopPropagation(); openTask(t); }, title: '查看任务详情' }, t.title), progress(t.nodes), h('button', { className: 'pl-workflow-link', onClick: e => { e.stopPropagation(); openWorkflow(t.graphId); } }, '工作流视图'))),
                        h('td', null, owner(agents.get(t.nodes.find(n => n.nodeRole === 'normal' && n.assigneeAgentId)?.assigneeAgentId), 'L1')),
                        h('td', null, timeCell(t.updatedAt)),
                        h('td', null, status(t.status))
                      ),
                      nodes.map(n => h('tr', { key: n.id, className: 'pl-node ' + (n.status === 'running' ? 'active' : n.status === 'blocked' ? 'blocked' : '') },
                        h('td', null, h('div', { className: 'pl-flex' }, h('span', { className: 'pl-node-no ' + (n.status === 'done' ? 'done' : n.status === 'running' ? 'cur' : n.status === 'blocked' ? 'blk' : '') }, n.displayId), h('span', null, n.name), n.kind === 'human' ? h('span', { className: 'pl-chip' }, '人工') : null, n.nodeRole !== 'normal' ? h('span', { className: 'pl-chip' }, n.nodeRole === 'start' ? '起点' : '终点') : null)),
                        h('td', null, h('span', { className: 'pl-flex' }, n.kind === 'marker' ? h('span', { className: 'pl-muted' }, '—') : owner(agents.get(n.assigneeAgentId)), n.kind === 'human' && n.status !== 'done' ? h('button', { className: 'pl-mini', disabled: busy, onClick: e => { e.stopPropagation(); act('task.complete', { taskId: t.id, nodeId: n.id }); } }, '确认') : null, n.kind === 'agent' && (n.status === 'running' || n.status === 'blocked' || n.isReady) ? h('button', { className: 'pl-mini', disabled: busy, onClick: e => { e.stopPropagation(); act('task.complete', { taskId: t.id, nodeId: n.id }); } }, '完成') : null)),
                        h('td', null, timeCell(n.updatedAt)),
                        h('td', null, status(n.status))
                      ))
                    );
                  })
                );
              })
            )
          )
        )
      );
    }

    function WorkflowsView({ state, act, busy, selectedGraph, setSelectedGraph, reload }) {
      const graphs = state.graphs || [];
      const agents = state.agents || [];
      const graph = graphs.find(g => g.id === selectedGraph) || graphs[0] || null;
      const [editing, setEditing] = useState(false);
      const [draft, setDraft] = useState(null);
      const [selectedNode, setSelectedNode] = useState(null);
      const [importing, setImporting] = useState(false);
      const inputRef = React.useRef(null);
      useEffect(() => { if (!selectedGraph && graphs[0]) setSelectedGraph(graphs[0].id); }, [graphs, selectedGraph, setSelectedGraph]);
      useEffect(() => { setEditing(false); setDraft(null); setSelectedNode(null); }, [graph?.id]);

      const startEdit = () => {
        setDraft({ name: graph.name, description: graph.description || '', nodes: (graph.nodes || []).map(n => ({ ...n })), edges: (graph.edges || []).map(e => ({ ...e })) });
        setEditing(true);
      };
      const updateNode = (key, patch) => setDraft(d => ({ ...d, nodes: d.nodes.map(n => n.key === key ? { ...n, ...patch } : n) }));
      const addNode = () => {
        const key = 'n' + Date.now().toString(36);
        const a = agents.find(x => x.kind === 'agent');
        setDraft(d => ({ ...d, nodes: [...d.nodes, { key, name: '新环节', nodeRole: 'normal', kind: 'agent', prompt: '', assigneeKind: 'agent', agentId: a?.id, x: 180, y: 90 }] }));
        setSelectedNode(key);
      };
      const removeNode = key => setDraft(d => ({ ...d, nodes: d.nodes.filter(n => n.key !== key), edges: d.edges.filter(e => e.fromKey !== key && e.toKey !== key) }));
      const addEdge = () => {
        setDraft(d => {
          const from = d.nodes.find(n => n.nodeRole === 'start') || d.nodes[0];
          const to = d.nodes.find(n => n.nodeRole === 'end') || d.nodes[d.nodes.length - 1];
          if (!from || !to || from.key === to.key) return d;
          if (d.edges.some(e => e.fromKey === from.key && e.toKey === to.key)) return d;
          return { ...d, edges: [...d.edges, { fromKey: from.key, toKey: to.key, kind: 'flow', label: '' }] };
        });
      };
      const updateEdge = (index, patch) => setDraft(d => ({ ...d, edges: d.edges.map((e, i) => i === index ? { ...e, ...patch } : e) }));
      const removeEdge = index => setDraft(d => ({ ...d, edges: d.edges.filter((_, i) => i !== index) }));
      const save = async () => { if (!draft) return; await act('graph.save', { versionId: graph.versionId, name: draft.name, description: draft.description, nodes: draft.nodes, edges: draft.edges }); setEditing(false); };
      const assignAgent = agent => {
        if (!selectedNode || !draft) return;
        const node = draft.nodes.find(n => n.key === selectedNode);
        if (!node || node.nodeRole !== 'normal') return;
        updateNode(selectedNode, { kind: agent.kind === 'human' ? 'human' : 'agent', assigneeKind: agent.kind === 'human' ? 'human' : 'agent', agentId: agent.id });
      };
      const exportOne = async g => {
        try {
          const data = await call(`/api/piline/export?graphId=${encodeURIComponent(g.id)}`);
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${g.key}.piline.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } catch (e) { alert(e.message || String(e)); }
      };
      const importFile = async file => {
        if (!file) return;
        setImporting(true);
        try { const text = await file.text(); const body = JSON.parse(text); await call('/api/piline/import', { method: 'POST', body: JSON.stringify({ workflow: body }) }); await reload(); }
        catch (e) { alert(e.message || String(e)); } finally { setImporting(false); }
      };
      const create = async () => { const name = prompt('工作流名称'); if (!name) return; await act('graph.create', { name }); };

      const editor = editing && draft ? h('div', { className: 'pl-editor' },
        h('div', { className: 'pl-edit-head' },
          h('input', { className: 'pl-input', value: draft.name, onChange: e => setDraft({ ...draft, name: e.target.value }), placeholder: '工作流名称' }),
          h('input', { className: 'pl-input grow', value: draft.description, onChange: e => setDraft({ ...draft, description: e.target.value }), placeholder: '描述' })
        ),
        h('div', { className: 'pl-pool' },
          h('span', { className: 'pl-muted', style: { fontSize: 10.5 } }, 'Agent 池'),
          agents.map(a => h('button', { key: a.id, className: 'pl-pool-chip' + (a.kind === 'human' ? ' human' : ''), onClick: () => assignAgent(a), title: '填入当前选中环节' }, h('span', { className: 'pl-avatar', style: { width: 16, height: 16, fontSize: 8, background: a.avatarColor } }, (a.displayName || a.name).slice(0, 1)), a.displayName || a.name))
        ),
        h('div', { className: 'pl-edit-list' }, draft.nodes.map(n => {
          const selected = selectedNode === n.key;
          const isNormal = n.nodeRole === 'normal';
          const candidates = agents.filter(a => n.kind === 'human' ? a.kind === 'human' : a.kind === 'agent');
          return h('div', { key: n.key, className: 'pl-edit-node' + (selected ? ' on' : ''), onClick: () => setSelectedNode(n.key) },
            h('div', { className: 'pl-flex', style: { gap: 6 } },
              h('span', { className: 'pl-node-no ' + (n.nodeRole === 'start' ? 'done' : n.nodeRole === 'end' ? 'blk' : '') }, n.nodeRole === 'start' ? 'S' : n.nodeRole === 'end' ? 'E' : '•'),
              isNormal ? h('input', { className: 'pl-input', value: n.name, onChange: e => updateNode(n.key, { name: e.target.value }), onClick: e => e.stopPropagation() }) : h('strong', { style: { fontSize: 12 } }, n.name),
              isNormal ? h('select', { className: 'pl-select', value: n.kind, onClick: e => e.stopPropagation(), onChange: e => { const kind = e.target.value; const a = agents.find(x => x.kind === (kind === 'human' ? 'human' : 'agent')); updateNode(n.key, { kind, assigneeKind: kind === 'human' ? 'human' : 'agent', agentId: a?.id }); } }, h('option', { value: 'agent' }, 'Agent'), h('option', { value: 'human' }, '人工')) : null,
              isNormal ? h('select', { className: 'pl-select', value: n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent'), onClick: e => e.stopPropagation(), onChange: e => { const v = e.target.value; updateNode(n.key, { assigneeKind: v, agentId: v === 'l1_owner' ? undefined : (agents.find(a => a.kind === (n.kind === 'human' ? 'human' : 'agent'))?.id) }); } }, n.kind === 'human' ? h('option', { value: 'human' }, '人工') : [h('option', { key: 'agent', value: 'agent' }, '指定 Agent'), h('option', { key: 'l1', value: 'l1_owner' }, 'L1 自带')]) : null,
              isNormal && n.assigneeKind !== 'l1_owner' ? h('select', { className: 'pl-select', value: n.agentId || '', onClick: e => e.stopPropagation(), onChange: e => updateNode(n.key, { agentId: e.target.value }) }, h('option', { value: '' }, '选择…'), candidates.map(a => h('option', { key: a.id, value: a.id }, a.displayName || a.name))) : null,
              isNormal ? h('button', { className: 'pl-mini', onClick: e => { e.stopPropagation(); removeNode(n.key); } }, '删') : null
            ),
            isNormal ? h('textarea', { className: 'pl-textarea', value: n.prompt || '', onClick: e => e.stopPropagation(), onChange: e => updateNode(n.key, { prompt: e.target.value }), placeholder: '这个环节要做什么' }) : null
          );
        })),
        h('div', { className: 'pl-edit-actions' }, h('button', { className: 'pl-button', onClick: addNode }, '+ 环节'), h('button', { className: 'pl-button', onClick: addEdge }, '+ 连线'), h('span', { className: 'pl-spacer' }), h('button', { className: 'pl-button', onClick: () => { setEditing(false); setDraft(null); } }, '取消'), h('button', { className: 'pl-button primary', disabled: busy, onClick: save }, '保存草稿')),
        h('div', { className: 'pl-edit-edges' }, h('div', { className: 'pl-muted', style: { fontSize: 10.5, marginBottom: 6 } }, '连线'), draft.edges.length === 0 ? h('span', { className: 'pl-muted', style: { fontSize: 11 } }, '暂无') : draft.edges.map((e, i) => h('div', { key: i, className: 'pl-flex', style: { gap: 4, marginBottom: 4 } },
          h('select', { className: 'pl-select', value: e.fromKey, onChange: ev => updateEdge(i, { fromKey: ev.target.value }) }, draft.nodes.map(n => h('option', { key: n.key, value: n.key }, n.name))),
          h('span', { className: 'pl-muted' }, '→'),
          h('select', { className: 'pl-select', value: e.toKey, onChange: ev => updateEdge(i, { toKey: ev.target.value }) }, draft.nodes.map(n => h('option', { key: n.key, value: n.key }, n.name))),
          h('button', { className: 'pl-mini', onClick: () => removeEdge(i) }, '删')
        )))
      ) : h('div', { className: 'pl-flow' }, (graph?.nodes || []).length === 0 ? h('div', { className: 'pl-empty' }, '空工作流') : (graph.nodes || []).map((n, i) => h(React.Fragment, { key: n.id || n.key },
        i ? h('div', { className: 'line', key: (n.id || n.key) + '-line' }) : null,
        h('div', { className: 'pl-fnode', key: n.id || n.key }, h('span', { className: 'pl-node-no ' + (n.nodeRole === 'start' ? 'done' : n.nodeRole === 'end' ? 'blk' : '') }, n.nodeRole === 'start' ? 'S' : n.nodeRole === 'end' ? 'E' : String(i)), h('span', null, n.name), h('span', { className: 'kind' }, n.kind === 'marker' ? '标记' : n.kind === 'human' ? '人工' : 'Agent'), h('span', { className: 'assign' }, n.agentName || (n.assigneeKind === 'l1_owner' ? 'L1 负责人' : '—')))
      )));

      return h(React.Fragment, null,
        h('div', { className: 'pl-toolbar' },
          h('button', { className: 'pl-button primary', onClick: create, disabled: busy }, '新建工作流'),
          h('button', { className: 'pl-button', onClick: () => inputRef.current?.click(), disabled: importing }, importing ? '导入中…' : '导入工作流'),
          h('input', { ref: inputRef, type: 'file', accept: 'application/json', style: { display: 'none' }, onChange: e => importFile(e.target.files?.[0]) }),
          h('div', { className: 'pl-spacer' }),
          graph ? h('button', { className: 'pl-button', onClick: () => exportOne(graph) }, '导出') : null
        ),
        h('div', { className: 'pl-side' },
          h('div', { className: 'pl-grid', style: { gridTemplateColumns: '1fr' } }, graphs.length === 0 ? h('div', { className: 'pl-empty' }, '还没有工作流') : graphs.map(g => h('div', { key: g.id, className: 'pl-gcard' + (graph?.id === g.id ? ' on' : ''), onClick: () => setSelectedGraph(g.id) },
            h('h3', null, g.name), h('p', null, g.description || '—'),
            h('div', { className: 'pl-gmeta' }, h('span', { className: 'pill' }, g.version ? `v${g.version}` : '未建版本'), h('span', { className: 'pill' }, g.versionStatus === 'published' ? '已发布' : '草稿'), h('span', { className: 'pill' }, `${g.nodes?.length || 0} 节点`))
          ))),
          graph ? h('div', { className: 'pl-card' },
            h('div', { style: { padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
              h('strong', { style: { fontSize: 13 } }, graph.name), h('span', { className: 'pl-muted', style: { fontSize: 10.5 } }, graph.versionStatus === 'published' ? `已发布 v${graph.version}` : `草稿 v${graph.version || 1}`), h('div', { className: 'pl-spacer' }),
              graph.versionStatus !== 'published' && !editing ? h('button', { className: 'pl-button', onClick: startEdit }, '编辑') : null,
              graph.versionStatus !== 'published' && !editing ? h('button', { className: 'pl-button primary', disabled: busy, onClick: () => act('graph.publish', { versionId: graph.versionId }) }, '发布') : null,
              editing ? h('button', { className: 'pl-button', onClick: () => { setEditing(false); setDraft(null); } }, '退出编辑') : null
            ),
            editor
          ) : h('div', { className: 'pl-card pl-empty' }, '选择左侧工作流')
        )
      );
    }

    function AgentsView({ state, act, busy }) {
      const instances = state.instances || [];
      return h(React.Fragment, null,
        h('div', { className: 'pl-grid' }, (state.agents || []).map(a => h('div', { key: a.id, className: 'pl-agent' },
          h('div', { className: 'top' }, avatar(a, 'big'), h('div', null, h('h3', null, a.displayName || a.name), h('div', { className: 'role' }, `${a.tier} · ${a.role || (a.kind === 'human' ? '真人' : 'Agent')}`))),
          h('p', null, a.basePrompt || (a.kind === 'human' ? '人工闸门与最终裁决。' : '尚未填写基础提示词。')),
          h('div', { className: 'skills' }, (a.skills || []).map(s => h('span', { key: s }, s))),
          a.kind === 'agent' ? h('div', { style: { marginTop: 10, display: 'flex', justifyContent: 'flex-end' } }, h('button', { className: 'pl-mini', disabled: busy, onClick: () => act('agent.avatar', { agentId: a.id, seed: Math.random().toString(36).slice(2, 10) }) }, '换一个头像')) : null
        ))),
        h('div', { className: 'pl-instances' },
          h('div', { className: 'pl-instances-head' }, h('strong', null, '本地 Agent 实例'), h('span', { className: 'pl-muted' }, '会话绑定待接入 DSH Agent 运行时')),
          instances.length === 0 ? h('div', { className: 'pl-empty', style: { padding: '24px 12px' } }, '还没有实例；新建任务后会生成 L1/L2 记录。') : h('div', { className: 'pl-card' }, instances.map(i => h('div', { key: i.id, className: 'pl-instance-row' },
            h('span', { className: 'pl-id' }, i.kind), h('span', { className: 'pl-flex' }, h('strong', null, i.displayName || i.agentName), h('span', { className: 'pl-muted' }, i.taskDisplay || '—')), h('span', { className: 'pl-muted', style: { font: '10px ui-monospace,Menlo,monospace' } }, i.runtimeName), h('span', { className: 'pl-status ' + (i.status === 'active' ? 'run' : 'terminated') }, h('span', { className: 'ring' }), i.status === 'active' ? 'active' : i.status), h('span', { className: 'pl-muted', style: { fontSize: 10 } }, i.sessionId || '未绑定会话'))))
        )
      );
    }

    function TaskDetail({ task, agents, act, busy, close }) {
      return h('div', { className: 'pl-drawer', onClick: close }, h('div', { className: 'pl-drawer-panel', onClick: e => e.stopPropagation() },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 } }, h('span', { className: 'pl-id' }, task.displayId), h('span', { className: 'pl-muted', style: { fontSize: 11 } }, task.graphName)),
        h('h2', null, task.title), h('div', { className: 'meta' }, statusText(task.status), ' · 更新 ', timeCell(task.updatedAt)),
        h('div', null, task.nodes.map(n => h('div', { className: 'row', key: n.id }, h('span', { className: 'pl-flex' }, h('span', { className: 'pl-node-no ' + (n.status === 'done' ? 'done' : n.status === 'running' ? 'cur' : n.status === 'blocked' ? 'blk' : '') }, n.displayId), n.name), h('span', { className: 'pl-flex' }, n.kind === 'marker' ? h('span', { className: 'pl-muted' }, '—') : owner(agents.get(n.assigneeAgentId)), status(n.status))))),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 18 } }, h('button', { className: 'pl-button', onClick: close }, '关闭'), h('button', { className: 'pl-button', disabled: busy, onClick: () => act('task.terminate', { taskId: task.id }).then(close), style: { marginLeft: 'auto' } }, '终止任务'))
      ));
    }

    function Icon({ size }) {
      const s = size || 16;
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true }, h('path', { d: 'M6 4v16M6 4h7a4 4 0 0 1 0 8H6', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }), h('circle', { cx: 18, cy: 7, r: 2, fill: 'currentColor' }), h('circle', { cx: 18, cy: 17, r: 2, fill: 'currentColor' }), h('path', { d: 'M18 9v6', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'piline' }, Page));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'piline', order: 20, label: () => 'PiLine' }, Icon));
      },
    };
  },
});
