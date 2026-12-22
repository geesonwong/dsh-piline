import React from 'react';
import tokensCss from './styles/tokens.css';
import primitivesCss from './styles/primitives.css';
import tasksCss from './styles/tasks.css';
import workflowCss from './styles/workflow.css';
import agentsSkillsCss from './styles/agents-skills.css';
import settingsGateCss from './styles/settings-gate.css';
import { tr, useLang } from './i18n';
import { syncHostTheme, usePluginTheme } from './store/theme';
import { startSse } from './store/sse';
import { OverlayMount, setOverlayLive } from './bridge/overlay';
import { ChatInboxButton, FullscreenDecisionMount } from './features/gate/ChatInboxButton';
import { installMarkdownLinkHandler } from './bridge/resource';
import { Icon } from './components/Icons';
import { WorkspacePanel } from './features/shells/WorkspacePanel';
import { GlobalPanel } from './features/shells/GlobalPanel';
import { createAutoOpenSidebar, TAB_KIND } from './bridge/autoOpen';
import { TAB_ID, cacheFor, load } from './store/piline-store';

const ALL_STYLES = [tokensCss, primitivesCss, tasksCss, workflowCss, agentsSkillsCss, settingsGateCss].join('\n');
const WorkspaceSidebar = (props: any) => <WorkspacePanel sessionId={props?.sessionId} compact ctx={props?.ctx} />;
const TabTitle = () => <span className="pl-rt-title"><Icon size={16} />PiLine</span>;


type SlotGuardProps = { label?: string; children?: React.ReactNode };

export class SlotGuard extends React.Component<SlotGuardProps, { error: any }> {
  state = { error: null as any };
  static getDerivedStateFromError(error: any) { return { error }; }
  componentDidCatch(error: any, info: any) {
    const key = 'plCrash_' + (this.props.label || 'slot');
    try { (window as any)[key] = String(error?.stack || error).replace(/https?:\/\/[^\s)]+/g, 'URL').slice(0, 1600); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    try { (window as any)[key + '_tree'] = String(info?.componentStack || '').slice(0, 1600); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  }
  render() {
    if (!this.state.error) return this.props.children as React.ReactElement;
    return <CrashRoot label={this.props.label} error={this.state.error} onRetry={() => this.setState({ error: null })} />;
  }
}

function CrashRoot({ label, error, onRetry }: { label?: string; error: any; onRetry: () => void }) {
  const lang = useLang(), theme = usePluginTheme();
  return (
    <div className="pl-root" data-pl-theme={theme.resolved} lang={lang === 'en' ? 'en' : 'zh-CN'}>
      <div className="pl-error">
        {tr('guard.error', { label: label ? tr(label) : tr('nav.viewPiLine'), error: String(error?.message || error) })}
        <div style={{ marginTop: 8 }}><button type="button" className="pl-button" onClick={onRetry}>{tr('common.retry')}</button></div>
      </div>
    </div>
  );
}

export function guarded(label: string, target: any): any {
  if (typeof target !== 'function') return <SlotGuard label={label}>{target}</SlotGuard>;
  const Component = target;
  return function Guarded(props: any) { return <SlotGuard label={label}><Component {...props} /></SlotGuard>; };
}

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
    ctx.effect(() => installMarkdownLinkHandler(), 'piline: markdown link clicks');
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
    /* T022 M6：聊天区右上角「待决策」按钮（conversation.session.header.actions， PiLine 会话才显示）
       与全屏决策弹框（shell.overlay frame-wide 浮层位，盖住整个 DSH）。 */
    try {
      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register(
      /* 会话作用域挂载位：宿主渲染 occupant 时 props 为空对象，会话号经 register 的 inject 回调注入（S4 退回清单 §四-1）。 */
      { name: 'conversation.session.header.utilities', id: 'piline.inbox', order: 900, inject: (sessionId: unknown) => ({ sessionId: String(sessionId || '') }) },
      (props: { sessionId?: string } | undefined) => <ChatInboxButton sessionId={props?.sessionId} ctx={ctx} />));
    } catch { /* 宿主版本缺该挂载位时按钮缺席，不阻塞插件（需求 2.4 风险节） */ }
    try {
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'piline.fullscreenDecision' }, () => <FullscreenDecisionMount />));
    } catch { /* 同上 */ }
  },
};
export default plugin;
