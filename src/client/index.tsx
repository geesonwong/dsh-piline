// Thin DSH Web Client entry: injects scoped CSS sheets, mounts theme/SSE
// lifecycles, and registers PiLine's 8 DSH UI slots and Action Card body.

import React from 'react';
import tokensCss from './styles/tokens.css';
import primitivesCss from './styles/primitives.css';
import tasksCss from './styles/tasks.css';
import workflowCss from './styles/workflow.css';
import agentsSkillsCss from './styles/agents-skills.css';
import settingsGateCss from './styles/settings-gate.css';
import { tr } from './i18n';
import { syncHostTheme } from './store/theme';
import { startSse } from './store/sse';
import { OverlayMount, setOverlayLive } from './bridge/overlay';
import { Icon } from './components/Icons';
import { guarded } from './components/SlotGuard';
import { GateCardBody } from './features/gate/GateCardBody';
import { GateGuide } from './features/gate/GateGuide';
import { WorkspacePanel } from './features/shells/WorkspacePanel';
import { GlobalPanel } from './features/shells/GlobalPanel';

const ALL_STYLES = [tokensCss, primitivesCss, tasksCss, workflowCss, agentsSkillsCss, settingsGateCss].join('\n');
const TAB_ID = 'piline.workspace';
const TAB_KIND = 'pilineWorkspace';

function WorkspaceSidebar(props: any) {
  return <WorkspacePanel sessionId={props && props.sessionId} compact ctx={props && props.ctx} />;
}

function TabTitle() {
  return <span className="pl-rt-title"><Icon size={16} />PiLine</span>;
}

const plugin = {
  inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'theme', 'uiWorkspace', 'layout'],
  apply(ctx: any) {
    ctx.effect(() => {
      const style = document.createElement('style');
      style.setAttribute('data-piline', 'plugin');
      style.textContent = ALL_STYLES;
      document.head.appendChild(style);
      return () => { style.remove(); };
    }, 'piline: client styles');

    ctx.effect(() => syncHostTheme(), 'piline: plugin theme');
    ctx.effect(() => startSse(), 'piline: sse push');

    ctx.effect(() => {
      const ac = ctx.get?.('actionCards') || ctx.actionCards || null;
      try { (window as any).__pilineActionCards = Boolean(ac && typeof ac.register === 'function'); } catch {}
      if (!ac || typeof ac.register !== 'function') return;
      try {
        return ac.register({ action: 'piline_gate', Body: GateCardBody });
      } catch { return; }
    }, 'piline: action card body');

    try {
      ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register(
        { name: 'conversation.composer.dock', id: 'piline-gate-guide', order: 5 },
        (props: any) => <GateGuide sessionId={props && props.sessionId} ctx={ctx} />,
      ));
    } catch (error: any) {
      try { (window as any).__pilineGuideError = String(error?.message || error); } catch {}
    }

    ctx.effect(() => ctx.sidebarRightTabs.register({
      id: TAB_ID,
      kind: TAB_KIND,
      priority: 'builtin',
      keepMounted: true,
      title: () => 'PiLine',
      icon: () => <Icon size={16} />,
      guide: [{
        id: 'workspace',
        order: 15,
        title: () => tr('nav.workspaceGuide'),
        description: () => tr('nav.workspaceGuideDesc'),
        icon: (props: any) => <Icon size={28} {...(props || {})} />,
      }],
    }), 'piline: workspace tab type');

    ctx.slots.inject('main', () => ctx.slots.register(
      { name: 'main', key: 'piline' },
      guarded('nav.slotGlobal', () => <GlobalPanel ctx={ctx} />),
    ));
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
      { name: 'sidebar.panellist', id: 'piline', order: 20, label: () => 'PiLine' },
      (props: any) => <Icon {...(props || {})} />,
    ));
    ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
      { name: 'sidebar.right.pane.tab', key: TAB_ID },
      guarded('nav.slotWorkspace', (props: any) => <WorkspaceSidebar sessionId={props && props.sessionId} ctx={ctx} />),
    ));
    ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
      { name: 'sidebar.right.pane.tab.title', key: TAB_ID },
      TabTitle,
    ));

    try {
      ctx.slots.inject('shell.overlay', () => ctx.slots.register(
        { name: 'shell.overlay', id: 'piline.overlay' },
        () => <OverlayMount />,
      ));
      setOverlayLive(true);
    } catch {
      setOverlayLive(false);
    }
  },
};

export default plugin;
