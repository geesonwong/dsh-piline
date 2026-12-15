// Avatar/avatar-color/task-segment pure primitives (no upward imports; shared by Avatar & format).
// 破环（T014 S1）：从 client/lib/format.tsx 下沉，Avatar 改依此处，不再与 format 互引。
export const MACARON_COLORS = ['#FCA5A5', '#FDBA74', '#FDE68A', '#BEF264', '#86EFAC', '#5EEAD4', '#7DD3FC', '#93C5FD', '#A5B4FC', '#C4B5FD', '#F0ABFC', '#F9A8D4'];
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export function macaronFor(seed: any): string { let x = 0; for (const ch of String(seed || '?')) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return MACARON_COLORS[x % MACARON_COLORS.length]; }
export const avatarBg = (agent: any): string => { const c = String(agent?.avatarColor || '').toUpperCase(); return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || '?'); };
export const randomSeed = (): string => Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

export const taskNormalNodes = (t: any) => (t?.nodes || []).filter((n: any) => n.nodeRole === 'normal'); export function taskSegments(t: any) {
  const ns = taskNormalNodes(t), count = (st: string) => ns.filter((n: any) => n.status === st).length;
  const done = count('done'), running = count('running'), blocked = count('blocked');
  return { total: ns.length, done, running, blocked, todo: Math.max(0, ns.length - done - running - blocked) };
}
