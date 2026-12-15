import React from 'react';
import { tr } from '../i18n';
import { LEGACY_STATUS_LABEL as STATUS_LABEL, NODE_STATUS_LABEL as WORD_NODE_STATUS_LABEL, statusTone } from '../../shared/status';
import { PATH_ICONS, PathIcon, S, Svg, LangIcon } from './icon-base';
const NODE_STATUS_LABEL: Record<string, string> = WORD_NODE_STATUS_LABEL;

const statusText = (s: any): string => { const k = (s && NODE_STATUS_LABEL[s]) || (s && STATUS_LABEL[s]); return k ? tr(k) : (s || ''); };
export { PathIcon, LangIcon };

export function Icon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg className={className ? `pl-nav-icon ${className}` : 'pl-nav-icon'} width={size} height={size} viewBox="8 6 19 22" fill="none" style={{ width: size, height: size, flex: 'none', display: 'block' }} aria-hidden="true">
      <path d="M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={22.4} cy={24.4} r={2.6} fill="currentColor" />
    </svg>
  );
}

const RING = <circle className="ring" cx={12} cy={12} r={8.4} />;
const STATUS_SHAPES: Record<string, React.ReactNode> = {
  run: <><circle className="track" cx="12" cy="12" r="8.4" /><circle className="arc" cx="12" cy="12" r="8.4" /><circle className="dot" cx="12" cy="12" r="2.6" /></>,
  block: <>{RING}<rect className="bar" x={9.1} y={7.8} width={2.3} height={8.4} rx={1.15} /><rect className="bar" x={12.6} y={7.8} width={2.3} height={8.4} rx={1.15} /></>,
  done: <>{RING}<path className="check" d="M7.6 12.4l3.1 3.2 6.1-7.1" /></>,
  term: <>{RING}<rect className="bar" x={8} y={10.9} width={8} height={2.2} rx={1.1} /></>,
  ready: <>{RING}<circle className="dot" cx="12" cy="12" r="2.6" /></>,
  await: <>{RING}<path d="M12 7.4V12l3.1 1.8" /></>,
  pause: <>{RING}<rect className="bar" x={9.1} y={7.8} width={2.1} height={8.4} rx={1.05} /><rect className="bar" x={12.8} y={7.8} width={2.1} height={8.4} rx={1.05} /></>,
  planned: <>{RING}</>,
  idle: <>{RING}<circle className="dot" cx="12" cy="12" r="2.6" /></>,
  closed: <>{RING}<path className="check" d="M7.6 12.4l3.1 3.2 6.1-7.1" /></>,
  failed: <>{RING}<path className="cross" d="M8.7 8.7l6.6 6.6M15.3 8.7l-6.6 6.6" /></>,
};
const ICON_TONE: Record<string, string> = {
  todo: 'todo', running: 'run', blocked: 'block', done: 'done', terminated: 'term',
  not_started: 'todo', ready: 'ready', awaiting: 'await', completed: 'done', unexecuted: 'term', paused: 'pause',
  planned: 'planned', idle: 'idle', closed: 'closed', failed: 'failed',
};

/** 24 栅格状态图标（动效走 CSS keyframes，颜色走语义令牌）；v0.4.0 M1 起同时认识 Node 显示状态。 */
export function StatusIcon({ status, size = 16, label }: { status?: any; size?: number; label?: string }) {
  const key = String(status ?? ''), text = label || statusText(key), cls = ICON_TONE[key] || ICON_TONE[statusTone(key)] || 'todo';
  return (
    <span className={'pl-st ' + cls} title={text} aria-label={text}>
      <svg viewBox="0 0 24 24" width={size} height={size} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" focusable="false">{STATUS_SHAPES[cls] || RING}</svg>
    </span>
  );
}

export function FoldIcon({ open, size = 14 }: { open?: boolean; size?: number }) {
  return <PathIcon name="fold" size={size} className={'pl-fold-ico' + (open ? ' open' : '')} />;
}

/** Agent 树 solo 根行符号槽：直径 6px 的实心小圆点（与 L1 折叠三角符区分，颜色走 --pl-node-agent / currentColor）。 */
export function DotIcon({ size = 6, className }: { size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 6 6" className={className} style={{ width: size, height: size, display: 'block', flex: 'none' }} aria-hidden="true" focusable="false"><circle cx="3" cy="3" r="3" fill="currentColor" /></svg>;
}

export function NodeKindIcon({ kind, size = 11, iconOnly }: { kind?: any; size?: number; iconOnly?: boolean }) {
  const k = kind === 'human' ? 'human' : kind === 'collab' ? 'collab' : 'agent', label = tr('workflows.kind.' + k);
  return (
    <span className={'pl-kind-badge ' + k + (iconOnly ? ' icon-only' : '')} title={label} aria-label={label} role="img">
      <PathIcon name={'kind' + k[0].toUpperCase() + k.slice(1)} size={size} />
      {iconOnly ? null : <span>{label}</span>}
    </span>
  );
}

export function ThemeIcon({ mode }: { mode?: string }) {
  if (mode === 'light') return <Svg><circle cx={7} cy={7} r={3} />{PATH_ICONS.sun.paths.map(S)}</Svg>;
  if (mode === 'dark') return <PathIcon name="moon" />;
  return <Svg><circle cx={7} cy={7} r={5.5} /><path d="M7 1.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" stroke="none" /></Svg>;
}
export const KindAgentIco = ({ size = 16 }: { size?: number }) => <PathIcon name="kindAgent" size={size} />;
export const KindHumanIco = ({ size = 16 }: { size?: number }) => <PathIcon name="kindHuman" size={size} />;
export const KindCollabIco = ({ size = 16 }: { size?: number }) => <PathIcon name="kindCollab" size={size} />;
export const FolderGlyph = ({ open, size = 16 }: { open?: boolean; size?: number }) => <PathIcon name={open ? 'folderOpen' : 'folder'} size={size} />;
export const ChevronsIcon = ({ up, size = 14 }: { up?: boolean; size?: number }) => <Svg size={size} viewBox="0 0 24 24" strokeWidth={2.2}>{PATH_ICONS[up ? 'chevronsClose' : 'chevronsOpen'].paths.map(S)}</Svg>;
export const WsChevron = ({ open }: { open?: boolean }) => <PathIcon name="chevron" className={'pl-ws-chev-ico' + (open ? ' open' : '')} />;
export const FunnelIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="funnel" size={size} />;
export const SortIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="sort" size={size} />;
export const ArchiveIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="archive" size={size} />;
export const UnarchiveIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="unarchive" size={size} />;
export const BackIcon = ({ size = 14 }: { size?: number }) => <PathIcon name="back" size={size} />;
