import React from 'react';
import { tr, useLang } from '../i18n';
import { usePluginTheme } from '../store/theme';

export interface SlotGuardProps { label?: string; children?: React.ReactNode }

/** 插槽级渲染错误边界：单插槽故障不拖垮其它页签，并把调用栈暴露到 window['plCrash_*'] 探针。 */
export class SlotGuard extends React.Component<SlotGuardProps, { error: any }> {
  state = { error: null as any };
  static getDerivedStateFromError(error: any) { return { error }; }
  componentDidCatch(error: any, info: any) {
    const key = 'plCrash_' + (this.props.label || 'slot');
    try { (window as any)[key] = String((error && error.stack) || error).replace(/https?:\/\/[^\s)]+/g, 'URL').slice(0, 1600); } catch {}
    try { (window as any)[key + '_tree'] = String((info && info.componentStack) || '').slice(0, 1600); } catch {}
  }
  render() {
    if (!this.state.error) return this.props.children as React.ReactElement;
    return (
      <CrashRoot label={this.props.label} error={this.state.error} onRetry={() => this.setState({ error: null })} />
    );
  }
}

/** 崩溃兜底根：自带主题与语言属性，不依赖外部重渲染也能正确着色。 */
function CrashRoot({ label, error, onRetry }: { label?: string; error: any; onRetry: () => void }) {
  const lang = useLang();
  const theme = usePluginTheme();
  return (
    <div className="pl-root" data-pl-theme={theme.resolved} lang={lang === 'en' ? 'en' : 'zh-CN'}>
      <div className="pl-error">
        {tr('guard.error', { label: label ? tr(label) : tr('nav.viewPiLine'), error: String((error && error.message) || error) })}
        <div style={{ marginTop: 8 }}><button type="button" className="pl-button" onClick={onRetry}>{tr('common.retry')}</button></div>
      </div>
    </div>
  );
}

/** 用 SlotGuard 包裹：传组件返回高阶包装，传元素直接包裹。 */
export function guarded(label: string, target: any): any {
  if (typeof target !== 'function') return <SlotGuard label={label}>{target}</SlotGuard>;
  const Component = target;
  return function Guarded(props: any) { return <SlotGuard label={label}><Component {...props} /></SlotGuard>; };
}
