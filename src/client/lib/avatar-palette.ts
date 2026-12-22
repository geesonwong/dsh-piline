/* 头像底色色板（T022 需求 2.1）：用户可选的数据色值，全客户端只在这一处出现 HEX 字面量。
   取值出处：docs/product/requirements/T022.md §2.1 色板定稿值；改色先改需求再改这里。 */
export type PaletteKey = 'pop' | 'macaron' | 'neon';
export type PaletteSet = { key: PaletteKey; colors: readonly string[] };

export const AVATAR_PALETTES: readonly PaletteSet[] = [
  { key: 'pop', colors: ['#FF3B30', '#FF8A00', '#FFC400', '#1DB954', '#00B8D9', '#2D6BFF', '#8B3DFF', '#FF2D8A'] },
  { key: 'macaron', colors: ['#FCA5A5', '#FDBA74', '#FDE68A', '#86EFAC', '#5EEAD4', '#93C5FD', '#C4B5FD', '#F9A8D4'] },
  { key: 'neon', colors: ['#00E5A0', '#00D4FF', '#4D6BFF', '#A855F7', '#FF4F9A', '#FF6B35', '#FFD60A', '#C0FF3D'] },
];

export const AVATAR_PALETTE_COLORS: readonly string[] = AVATAR_PALETTES.flatMap(p => p.colors);

const HEX_RE = /^#[0-9A-F]{6}$/;

/** 是否是色板内的颜色（大小写不敏感）。 */
export const inAvatarPalette = (color: unknown): boolean => { const c = String(color || '').trim().toUpperCase(); return HEX_RE.test(c) && AVATAR_PALETTE_COLORS.includes(c); };

/** 按名字稳定推导一个色板内的颜色：同一个名字永远得到同一个颜色，不随刷新改变。 */
export const paletteColorFor = (name: unknown): string => {
  let x = 0; for (const ch of String(name || '?')) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_PALETTE_COLORS[x % AVATAR_PALETTE_COLORS.length];
};
