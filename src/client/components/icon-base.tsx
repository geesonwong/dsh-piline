import React from 'react';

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
  sort: { viewBox: '0 0 14 14', paths: ['M2.2 3.6h9.6M2.2 7h6.4M2.2 10.4h3.2'], strokeWidth: 1.3 },
  kindCollab: { viewBox: '0 0 16 16', paths: ['M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5'], strokeWidth: 1.4 },
  archive: { viewBox: '0 0 14 14', paths: ['M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM5.6 7.8h2.8'], strokeWidth: 1.25 },
  unarchive: { viewBox: '0 0 14 14', paths: ['M1.8 3h10.4v2.6H1.8zM3 5.6h8v5.6H3zM7 10.9V7.9M5.4 9.5 7 7.9l1.6 1.6'], strokeWidth: 1.25 },
};

export function PathIcon({ name, size = 14, className, style }: { name: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const { viewBox, paths, strokeWidth, fill, stroke, scale } = PATH_ICONS[name], body = paths.map(S);
  return <Svg size={size} viewBox={viewBox} className={className} style={style} strokeWidth={strokeWidth} fill={fill} stroke={stroke}>{scale ? <g transform={`scale(${scale})`}>{body}</g> : body}</Svg>;
}

export const LangIcon = () => <Svg><circle cx={7} cy={7} r={5.5} /><ellipse cx={7} cy={7} rx={2.5} ry={5.5} />{PATH_ICONS.lang.paths.map(S)}</Svg>;
