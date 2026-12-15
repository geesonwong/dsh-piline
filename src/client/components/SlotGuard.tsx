import React from 'react';
import { tr, useLang } from '../i18n';
import { usePluginTheme } from '../store/theme';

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
