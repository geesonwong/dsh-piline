import React from 'react';
import { tr } from '../i18n';
import { LEGACY_STATUS_LABEL as STATUS_LABEL, NODE_STATUS_LABEL as WORD_NODE_STATUS_LABEL, statusTone } from '../../shared/status';
const NODE_STATUS_LABEL: Record<string, string> = WORD_NODE_STATUS_LABEL;

const statusText = (s: any): string => { const k = (s && NODE_STATUS_LABEL[s]) || (s && STATUS_LABEL[s]); return k ? tr(k) : (s || ''); };

export function Icon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <Svg size={size} viewBox="8 6 19 22" strokeWidth={3.4} className={className ? `pl-nav-icon ${className}` : 'pl-nav-icon'}>
      <path d="M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={22.4} cy={24.4} r={2.6} fill="currentColor" />
    </Svg>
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
  return <Svg size={size} viewBox="0 0 6 6" className={className} stroke="none" fill="currentColor"><circle cx="3" cy="3" r="3" fill="currentColor" /></Svg>;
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

export const FocusIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="focus" size={size} />;

export const SortIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="sort" size={size} />;

export const ArchiveIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="archive" size={size} />;

export const UnarchiveIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="unarchive" size={size} />;

export const BackIcon = ({ size = 14 }: { size?: number }) => <PathIcon name="back" size={size} />;

export const ColumnsAllIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="colsAll" size={size} />;

export const BoltIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="bolt" size={size} />;

export const ColumnsMinIcon = ({ size = 13 }: { size?: number }) => <PathIcon name="colsMin" size={size} />;

/* ===== 图标基座（原 icon-base.tsx） ===== */
// 破环（T014 S1）：从 Icons.tsx 下沉的图标基座（Svg/PathIcon/PATH_ICOS/LangIcon），供 i18n 与 Icons 单向依赖。
type SvgProps = { size?: number; viewBox?: string; className?: string; style?: React.CSSProperties; strokeWidth?: number; fill?: string; stroke?: string; children?: React.ReactNode };

export const Svg = ({ size = 14, viewBox = '0 0 14 14', className, style, strokeWidth = 1.6, fill = 'none', stroke = 'currentColor', children }: SvgProps) => (
  <svg width={size} height={size} viewBox={viewBox} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
    className={className} style={{ width: size, height: size, display: 'block', flex: 'none', ...style }} aria-hidden="true" focusable="false">{children}</svg>
);

export const S = (d: string) => <path d={d} />;

export const PATH_ICONS: Record<string, { viewBox: string; paths: string[]; strokeWidth?: number; fill?: string; stroke?: string; scale?: number }> = {
  lang: { viewBox: '0 0 14 14', paths: ['M1.5 7h11M2.7 4.1h8.6M2.7 9.9h8.6'] },
  back: { viewBox: '0 0 16 16', paths: ['M10 3 L5 8 L10 13'] },
  folder: { viewBox: '0 0 16 16', paths: ['M1.6 12.4V3.5h3.9l1.5 1.7h5.3a1 1 0 0 1 1 1v6.2a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1Z'], strokeWidth: 1.25 },
  folderOpen: { viewBox: '0 0 16 16', paths: ['M6 14l1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2'], strokeWidth: 2.1, scale: 0.6667 },
  chevron: { viewBox: '0 0 12 12', paths: ['M4.2 2.6 8.4 6l-4.2 3.4'], strokeWidth: 1.4 },
  fold: { viewBox: '0 0 12 12', paths: ['M3.9 2.2 9.4 6l-5.5 3.8z'], fill: 'currentColor', stroke: 'none' },
  sun: { viewBox: '0 0 14 14', paths: ['M7 1.2v1.5M7 11.3v1.5M1.2 7h1.5M11.3 7h1.5M2.9 2.9l1.1 1.1M10 10l1.1 1.1M11.1 2.9L10 4M4 10l-1.1 1.1'] },
  moon: { viewBox: '0 0 14 14', paths: ['M11 2.6A6 6 0 1 0 13.4 11A5 5 0 0 1 11 2.6'] },
  chevronsOpen: { viewBox: '0 0 24 24', paths: ['m7 9 5-6 5 6', 'm7 15 5 6 5-6'], strokeWidth: 2.2 },
  chevronsClose: { viewBox: '0 0 24 24', paths: ['m7 3 5 6 5-6', 'm7 21 5-6 5 6'], strokeWidth: 2.2 },
  kindAgent: { viewBox: '0 0 16 16', paths: ['M4.5 4.5h7v7h-7zM2.5 6.5h2M11.5 6.5h2M2.5 9.5h2M11.5 9.5h2M6.5 2.5v2M9.5 2.5v2M6.5 11.5v2M9.5 11.5v2'], strokeWidth: 1.4 },
  kindHuman: { viewBox: '0 0 16 16', paths: ['M8 3a2.4 2.4 0 1 1 0 4.8A2.4 2.4 0 0 1 8 3zM3.5 13c.6-2.6 2.4-4 4.5-4 .6 0 1.2.1 1.7.3'], strokeWidth: 1.4 },
  funnel: { viewBox: '0 0 14 14', paths: ['M1.6 2.4h10.8L8.5 7.3v4.5L5.5 9.6V7.3z'], strokeWidth: 1.3 },
  focus: { viewBox: '0 0 14 14', paths: ['M7 2.1a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Z', 'M7 5.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z'], strokeWidth: 1.3 },
  sort: { viewBox: '0 0 14 14', paths: ['M2.2 3.6h9.6M2.2 7h6.4M2.2 10.4h3.2'], strokeWidth: 1.3 },
  colsAll: { viewBox: '0 0 14 14', paths: ['M1.8 2.2h2.6v9.6H1.8zM5.7 2.2h2.6v9.6H5.7zM9.6 2.2h2.6v9.6H9.6z'], strokeWidth: 1.2 },
  bolt: { viewBox: '0 0 14 14', paths: ['M7.8 1.4 3 8h3.2l-.6 4.6L11.4 6H8.2z'], strokeWidth: 1.2 },
  colsMin: { viewBox: '0 0 14 14', paths: ['M1.8 4.2h10.4M1.8 9.8h5.2'], strokeWidth: 1.4 },
  kindCollab: { viewBox: '0 0 16 16', paths: ['M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5'], strokeWidth: 1.4 },
  archive: { viewBox: '0 0 14 14', paths: ['M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM5.6 7.8h2.8'], strokeWidth: 1.25 },
  unarchive: { viewBox: '0 0 14 14', paths: ['M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM7 10.9V7.9M5.4 9.5 7 7.9l1.6 1.6'], strokeWidth: 1.25 },
  inbox: { viewBox: '0 0 16 16', paths: ['M2.4 9.2V12.6h11.2V9.2', 'M2.4 9.2h3.2l.9 1.7h3l.9-1.7h3.2', 'M3.4 3.4h9.2a.8.8 0 0 1 .8.7l.8 5.1M2.4 9.2l.8-5.1a.8.8 0 0 1 .8-.7'], strokeWidth: 1.3 },
};

export function PathIcon({ name, size = 14, className, style }: { name: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const { viewBox, paths, strokeWidth, fill, stroke, scale } = PATH_ICONS[name], body = paths.map(S);
  return <Svg size={size} viewBox={viewBox} className={className} style={style} strokeWidth={strokeWidth} fill={fill} stroke={stroke}>{scale ? <g transform={`scale(${scale})`}>{body}</g> : body}</Svg>;
}

export const LangIcon = () => <Svg><circle cx={7} cy={7} r={5.5} /><ellipse cx={7} cy={7} rx={2.5} ry={5.5} />{PATH_ICONS.lang.paths.map(S)}</Svg>;
