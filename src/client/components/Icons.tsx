import React from 'react';
import { tr } from '../i18n';
import { STATUS_LABEL } from '../lib/format';

const statusText = (s: any): string => (s && STATUS_LABEL[s]) ? tr(STATUS_LABEL[s]) : (s || '');

interface SvgProps { size?: number; viewBox?: string; className?: string; style?: React.CSSProperties; strokeWidth?: number; fill?: string; stroke?: string; children?: React.ReactNode }

/** 单色图标底座：currentColor 描边一次写死；个别图标按原值覆盖 strokeWidth / fill。 */
function Svg({ size = 14, viewBox = '0 0 14 14', className, style, strokeWidth = 1.6, fill = 'none', stroke = 'currentColor', children }: SvgProps) {
  return (
    <svg width={size} height={size} viewBox={viewBox} fill={fill} stroke={stroke} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className}
      style={{ width: size, height: size, display: 'block', flex: 'none', ...style }} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const S = (d: string) => <path d={d} />;

/** 纯路径单色图标登记表：名字 → (viewBox, 路径数组, 可选描边/填充/缩放覆盖)。 */
const PATH_ICONS: Record<string, { viewBox: string; paths: string[]; strokeWidth?: number; fill?: string; stroke?: string; scale?: number }> = {
  lang: { viewBox: '0 0 14 14', paths: ['M1.5 7h11M2.7 4.1h8.6M2.7 9.9h8.6'] },
  back: { viewBox: '0 0 16 16', paths: ['M10 3 L5 8 L10 13'] },
  folder: { viewBox: '0 0 16 16', paths: ['M1.6 12.4V3.5h3.9l1.5 1.7h5.3a1 1 0 0 1 1 1v6.2a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1Z'], strokeWidth: 1.25 },
  // 展开态沿用 24 格原路径 + scale(0.6667)，不手改坐标以免走形。
  folderOpen: { viewBox: '0 0 16 16', paths: ['M6 14l1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2'], strokeWidth: 2.1, scale: 0.6667 },
  chevron: { viewBox: '0 0 12 12', paths: ['M4.2 2.6 8.4 6l-4.2 3.4'], strokeWidth: 1.4 },
  fold: { viewBox: '0 0 12 12', paths: ['M3.9 2.2 9.4 6l-5.5 3.8z'], fill: 'currentColor', stroke: 'none' },
  sun: { viewBox: '0 0 14 14', paths: ['M7 1.2v1.5M7 11.3v1.5M1.2 7h1.5M11.3 7h1.5M2.9 2.9l1.1 1.1M10 10l1.1 1.1M11.1 2.9L10 4M4 10l-1.1 1.1'] },
  moon: { viewBox: '0 0 14 14', paths: ['M11 2.6A6 6 0 1 0 13.4 11A5 5 0 0 1 11 2.6'] },
  chevronsOpen: { viewBox: '0 0 24 24', paths: ['m7 9 5-6 5 6', 'm7 15 5 6 5-6'], strokeWidth: 2.2 },
  chevronsClose: { viewBox: '0 0 24 24', paths: ['m7 3 5 6 5-6', 'm7 21 5-6 5 6'], strokeWidth: 2.2 },
  kindAgent: { viewBox: '0 0 16 16', paths: ['M4.5 4.5h7v7h-7zM2.5 6.5h2M11.5 6.5h2M2.5 9.5h2M11.5 9.5h2M6.5 2.5v2M9.5 2.5v2M6.5 11.5v2M9.5 11.5v2'], strokeWidth: 1.4 },
  kindHuman: { viewBox: '0 0 16 16', paths: ['M8 3a2.4 2.4 0 1 1 0 4.8A2.4 2.4 0 0 1 8 3zM3.5 13c.6-2.6 2.4-4 4.5-4 .6 0 1.2.1 1.7.3'], strokeWidth: 1.4 },
  kindCollab: { viewBox: '0 0 16 16', paths: ['M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5'], strokeWidth: 1.4 },
};

function PathIcon({ name, size = 14, className, style }: { name: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const { viewBox, paths, strokeWidth, fill, stroke, scale } = PATH_ICONS[name];
  const body = paths.map(S);
  return (
    <Svg size={size} viewBox={viewBox} className={className} style={style} strokeWidth={strokeWidth} fill={fill} stroke={stroke}>
      {scale ? <g transform={`scale(${scale})`}>{body}</g> : body}
    </Svg>
  );
}

/** PiLine 侧栏与页头 C 字形标志（P + 节点圆点）。 */
export function Icon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg className={className ? `pl-nav-icon ${className}` : 'pl-nav-icon'} width={size} height={size} viewBox="8 6 19 22" fill="none"
      style={{ width: size, height: size, flex: 'none', display: 'block' }} aria-hidden="true">
      <path d="M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={22.4} cy={24.4} r={2.6} fill="currentColor" />
    </svg>
  );
}

const RING = <circle className="ring" cx={12} cy={12} r={8.4} />;
const STATUS_SHAPES: Record<string, React.ReactNode> = {
  running: <><circle className="track" cx={12} cy={12} r={8.4} /><circle className="arc" cx={12} cy={12} r={8.4} /><circle className="dot" cx={12} cy={12} r={2.6} /></>,
  blocked: <>{RING}<rect className="bar" x={9.1} y={7.8} width={2.3} height={8.4} rx={1.15} /><rect className="bar" x={12.6} y={7.8} width={2.3} height={8.4} rx={1.15} /></>,
  done: <>{RING}<path className="check" d="M7.6 12.4l3.1 3.2 6.1-7.1" /></>,
  terminated: <>{RING}<rect className="bar" x={8} y={10.9} width={8} height={2.2} rx={1.1} /></>,
};

/** 24 栅格五态状态图标（动效走 CSS keyframes，颜色走语义令牌）。 */
export function StatusIcon({ status, size = 16 }: { status?: any; size?: number }) {
  const label = statusText(status);
  const cls = status === 'done' ? 'done' : status === 'running' ? 'run' : status === 'blocked' ? 'block' : status === 'terminated' ? 'term' : 'todo';
  return (
    <span className={'pl-st ' + cls} title={label} aria-label={label}>
      <svg viewBox="0 0 24 24" width={size} height={size} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" focusable="false">
        {STATUS_SHAPES[status as string] || RING}
      </svg>
    </span>
  );
}

/** 行首折叠三角（展开旋转 90°）。 */
export function FoldIcon({ open, size = 14 }: { open?: boolean; size?: number }) {
  return <PathIcon name="fold" size={size} className={'pl-fold-ico' + (open ? ' open' : '')} />;
}

/** 节点类型标识：agent=芯片 / human=人形 / collab=人机协作。 */
export function NodeKindIcon({ kind, size = 11, iconOnly }: { kind?: any; size?: number; iconOnly?: boolean }) {
  const k = kind === 'human' ? 'human' : kind === 'collab' ? 'collab' : 'agent';
  const label = tr('workflows.kind.' + k);
  return (
    <span className={'pl-kind-badge ' + k + (iconOnly ? ' icon-only' : '')} title={label} aria-label={label} role="img">
      <PathIcon name={'kind' + k[0].toUpperCase() + k.slice(1)} size={size} />
      {iconOnly ? null : <span>{label}</span>}
    </span>
  );
}

/** 主题图标：auto=对比圆 / light=太阳 / dark=月亮。 */
export function ThemeIcon({ mode }: { mode?: string }) {
  if (mode === 'light') return <Svg><circle cx={7} cy={7} r={3} />{PATH_ICONS.sun.paths.map(S)}</Svg>;
  if (mode === 'dark') return <PathIcon name="moon" />;
  return <Svg><circle cx={7} cy={7} r={5.5} /><path d="M7 1.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" stroke="none" /></Svg>;
}
/** 语言地球图标（i18n 的 LangButton 共用）。 */
export const LangIcon = () => (
  <Svg><circle cx={7} cy={7} r={5.5} /><ellipse cx={7} cy={7} rx={2.5} ry={5.5} />{PATH_ICONS.lang.paths.map(S)}</Svg>
);
/** 单色文件夹字形（收起/展开双态）。 */
export const FolderGlyph = ({ open, size = 16 }: { open?: boolean; size?: number }) => <PathIcon name={open ? 'folderOpen' : 'folder'} size={size} />;
/** 全部展开（相背）/ 折叠到任务（相向）双箭头。 */
export const ChevronsIcon = ({ up, size = 14 }: { up?: boolean; size?: number }) => (
  <Svg size={size} viewBox="0 0 24 24" strokeWidth={2.2}>{PATH_ICONS[up ? 'chevronsClose' : 'chevronsOpen'].paths.map(S)}</Svg>
);
/** 工作空间文件树展开箭头。 */
export const WsChevron = ({ open }: { open?: boolean }) => <PathIcon name="chevron" className={'pl-ws-chev-ico' + (open ? ' open' : '')} />;
/** 统一返回箭头。 */
export const BackIcon = ({ size = 14 }: { size?: number }) => <PathIcon name="back" size={size} />;
