import React from 'react';
import { tr } from '../i18n';
import { useTick, refreshLoadedScopes, sseState } from '../store/piline-store';
import { usePluginTheme, cyclePluginTheme, PL_THEME_MODES } from '../store/theme';
import { ageText } from '../lib/format';
import { ThemeIcon } from './Icons';

/** 标签在上的表单字段容器。 */
export const Field = ({ id, label, children, className, style }: {
  id?: string; label?: React.ReactNode; children?: React.ReactNode; className?: string; style?: React.CSSProperties;
}) => <div className={'pl-field' + (className ? ' ' + className : '')} style={style}><label htmlFor={id}>{label}</label>{children}</div>;

/** 轻提示（底部居中，非阻断）。 */
export const Toast = ({ text, kind }: { text: React.ReactNode; kind?: string }) => (
  <div className={'pl-toast' + (kind === 'error' ? ' error' : '')} role={kind === 'error' ? 'alert' : 'status'}>{text}</div>
);

/** 实时徽标：最后同步时间每秒重算，点击静默刷新全部 scope。 */
export function LiveBadge({ updatedAt, onRefresh }: { updatedAt?: string | null; onRefresh?: () => void }) {
  useTick(1000);
  const phase = sseState?.phase || 'idle';
  const live = phase === 'open', waiting = phase === 'reconnecting';
  const age = updatedAt ? ageText(updatedAt) : null;
  const text = live ? (age ? tr('live.badge.live', { age }) : tr('live.plain.live')) : waiting
    ? (age ? tr('live.badge.reconnect', { age }) : tr('live.badge.reconnect', { age: '—' }))
    : (age ? tr('live.badge.offline', { age }) : tr('live.plain.offline'));
  const title = live ? tr('live.tooltip.live') : waiting ? tr('live.tooltip.reconnect') : tr('live.tooltip.offline');
  return (
    <button type="button" className={'pl-live' + (live ? ' on' : '') + (waiting ? ' wait' : '')} title={title} aria-label={title}
      onClick={() => (onRefresh ? onRefresh() : refreshLoadedScopes())}>
      <span className="dot" aria-hidden="true" /><span>{text}</span>
    </button>
  );
}

/** 主题单按钮：自动 → 亮色 → 暗色 → 自动，只影响本插件。 */
export function ThemeButton({ className }: { className?: string }) {
  const mode = usePluginTheme().mode || 'auto';
  const tip = tr('theme.ariaCycle', { mode: tr('theme.' + mode) });
  return (
    <button type="button" className={'pl-theme-btn' + (mode === 'auto' ? '' : ' on') + (className ? ' ' + className : '')}
      title={tip} aria-label={tip} onClick={() => cyclePluginTheme()}>
      <ThemeIcon mode={mode} /><span className="t">{tr('theme.' + (PL_THEME_MODES.includes(mode) ? mode : 'auto'))}</span>
    </button>
  );
}

export interface FilterSegment { key: string; label: string; count?: number; disabled?: boolean; title?: string }

/** 工具条：搜索框 + 分段筛选 + 右侧操作槽（搜索/分段/计数都可省略）。 */
export function FilterBar({ className = 'pl-toolbar', search, onSearchChange, searchPlaceholder, searchAriaLabel, searchClassName,
  searchDisabled, searchType = 'search', searchRef, segments, activeSegment, onSegmentChange, segmentAriaLabel, segmentDisabled,
  segmentClassName, extraLeft, countText, right, children, style }: {
  className?: string; search?: string; onSearchChange?: (v: string) => void; searchPlaceholder?: string; searchAriaLabel?: string;
  searchClassName?: string; searchDisabled?: boolean; searchType?: string; searchRef?: React.Ref<any>;
  segments?: FilterSegment[]; activeSegment?: string; onSegmentChange?: (k: string) => void; segmentAriaLabel?: string;
  segmentDisabled?: boolean; segmentClassName?: string; extraLeft?: React.ReactNode; countText?: React.ReactNode;
  right?: React.ReactNode; children?: React.ReactNode; style?: React.CSSProperties;
}) {
  return (
    <div className={className} style={style}>
      {search !== undefined && onSearchChange ? (
        <input ref={searchRef as any} className={searchClassName || 'pl-input'} type={searchType} value={search} disabled={searchDisabled}
          placeholder={searchPlaceholder} aria-label={searchAriaLabel || searchPlaceholder} onChange={e => onSearchChange(e.target.value)} />
      ) : null}
      {extraLeft}
      {segments?.length ? (
        <span className={'pl-seg' + (segmentClassName ? ' ' + segmentClassName : '')} role="group" aria-label={segmentAriaLabel}>
          {segments.map(seg => {
            const on = activeSegment === seg.key;
            return (
              <button key={seg.key} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={segmentDisabled || seg.disabled}
                title={seg.title} onClick={() => onSegmentChange?.(seg.key)}>
                {seg.label}{seg.count != null ? <span className="cnt">{seg.count}</span> : null}
              </button>
            );
          })}
        </span>
      ) : null}
      {right}<span className="pl-spacer" />{countText}{children}
    </div>
  );
}

/** 空态：标题 + 说明 + 可选操作。className 传 'pl-agent-empty' 时走 Agent 页空态样式。 */
export function EmptyState({ title, hint, description, actions, className = 'pl-empty', style, children }: {
  title?: React.ReactNode; hint?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode;
  className?: string; style?: React.CSSProperties; children?: React.ReactNode;
}) {
  return (
    <div className={className} style={style}>
      {title != null ? <strong>{title}</strong> : null}{hint ?? description}
      {actions ? <div className={className === 'pl-agent-empty' ? 'pl-agent-empty-actions' : 'pl-empty-actions'}>{actions}</div> : null}
      {children}
    </div>
  );
}

/** 分区标题行：标题 + 计数 + 备注 + 右侧动作。 */
export function SectionHead({ title, count, note, actions, className = 'pl-agent-section-head', as: Tag = 'div', children }: {
  title: React.ReactNode; count?: React.ReactNode; note?: React.ReactNode; actions?: React.ReactNode; className?: string; as?: any; children?: React.ReactNode;
}) {
  return (
    <Tag className={className}>
      <h3>{title}</h3>{count != null ? <span className="count">{count}</span> : null}{note != null ? <span className="note">{note}</span> : null}
      {actions ? <span className="pl-spacer" /> : null}{actions}{children}
    </Tag>
  );
}
