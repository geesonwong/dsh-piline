export const pad2 = (n: number) => String(n).padStart(2, '0');
export const taskBreakpoint = (w: number): 'narrow' | 'medium' | 'wide' => {
  const x = Number(w) || 0;
  return x < 520 ? 'narrow' : (x <= 760 ? 'medium' : 'wide');
};
export const metaJoin = (parts: (string | null | undefined)[]): string =>
  (parts || []).filter(p => typeof p === 'string' && p.length > 0).join(' · ');
export const pluralText = (n: number, one: string, other: string): string =>
  String(Number(n) === 1 ? one : other).replace(/\{n\}/g, String(n));
