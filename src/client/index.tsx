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
import { WorkspacePanel } from './features/shells/WorkspacePanel';
import { GlobalPanel } from './features/shells/GlobalPanel';
import { createAutoOpenSidebar, TAB_KIND } from './bridge/autoOpen';
import { TAB_ID, cacheFor, load } from './store/piline-store';

const ALL_STYLES = [tokensCss, primitivesCss, tasksCss, workflowCss, agentsSkillsCss, settingsGateCss].join('\n');
const WorkspaceSidebar = (props: any) => <WorkspacePanel sessionId={props?.sessionId} compact ctx={props?.ctx} />;
const TabTitle = () => <span className="pl-rt-title"><Icon size={16} />PiLine</span>;

const plugin = {
  inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'theme', 'uiWorkspace', 'layout'],
  apply(ctx: any) {
    ctx.effect(() => {
      const style = document.createElement('style');
      style.setAttribute('data-piline', 'plugin'); style.textContent = ALL_STYLES;
      document.head.appendChild(style);
      return () => { style.remove(); };
    }, 'piline: client styles');
    ctx.effect(() => syncHostTheme(), 'piline: plugin theme');
    ctx.effect(() => startSse(), 'piline: sse push');
    ctx.effect(() => {
      const autoOpen = createAutoOpenSidebar({
        sidebarRight: ctx.sidebarRight,
        loadState: async (sid: string) => {
          await load('workspace', sid);
          const c = cacheFor('workspace', sid);
          return c.failed ? null : c.state;
        },
        tabKind: TAB_KIND,
        wideQuery: () => (typeof matchMedia === 'function' ? matchMedia('(width > 768px)').matches : false),
      });
      autoOpen.observe();
      return () => autoOpen.dispose();
    }, 'piline: auto open sidebar');
    ctx.effect(() => ctx.sidebarRightTabs.register({
      id: TAB_ID, kind: TAB_KIND, priority: 'builtin', keepMounted: true,
      title: () => 'PiLine', icon: () => <Icon size={16} />,
      guide: [{ id: 'workspace', order: 15, title: () => tr('nav.workspaceGuide'), description: () => tr('nav.workspaceGuideDesc'), icon: (props: any) => <Icon size={28} {...(props || {})} /> }],
    }), 'piline: workspace tab type');

    ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'piline' }, guarded('nav.slotGlobal', () => <GlobalPanel ctx={ctx} />)));
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'piline', order: 20, label: () => 'PiLine' }, (props: any) => <Icon {...(props || {})} />));
    ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, guarded('nav.slotWorkspace', (props: any) => <WorkspaceSidebar sessionId={props?.sessionId} ctx={ctx} />)));
    ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, TabTitle));

    try {
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'piline.overlay' }, () => <OverlayMount />));
      setOverlayLive(true);
    } catch { setOverlayLive(false); }
  },
};
export default plugin;
