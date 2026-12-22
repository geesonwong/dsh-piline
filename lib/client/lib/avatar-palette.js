const AVATAR_PALETTES = [
  { key: "pop", colors: ["#FF3B30", "#FF8A00", "#FFC400", "#1DB954", "#00B8D9", "#2D6BFF", "#8B3DFF", "#FF2D8A"] },
  { key: "macaron", colors: ["#FCA5A5", "#FDBA74", "#FDE68A", "#86EFAC", "#5EEAD4", "#93C5FD", "#C4B5FD", "#F9A8D4"] },
  { key: "neon", colors: ["#00E5A0", "#00D4FF", "#4D6BFF", "#A855F7", "#FF4F9A", "#FF6B35", "#FFD60A", "#C0FF3D"] }
];
const AVATAR_PALETTE_COLORS = AVATAR_PALETTES.flatMap((p) => p.colors);
const HEX_RE = /^#[0-9A-F]{6}$/;
const inAvatarPalette = (color) => {
  const c = String(color || "").trim().toUpperCase();
  return HEX_RE.test(c) && AVATAR_PALETTE_COLORS.includes(c);
};
const paletteColorFor = (name) => {
  let x = 0;
  for (const ch of String(name || "?")) x = x * 31 + ch.charCodeAt(0) >>> 0;
  return AVATAR_PALETTE_COLORS[x % AVATAR_PALETTE_COLORS.length];
};
export {
  AVATAR_PALETTES,
  AVATAR_PALETTE_COLORS,
  inAvatarPalette,
  paletteColorFor
};
