/* 列表/全局壳共用格式化纯函数（R22 批次 B2：G1 断点、T2 元信息拼接、G2 复数）。
   时间格式化一律走 shared/time-format.ts（Lead 正本），本文件不再另写一份。
   不依赖 React / i18n / DOM；client bundle 与 node --test 共用。 */

export const pad2 = (n: number) => String(n).padStart(2, '0');

/* 任务列表左栏断点（G1）：narrow <520 / medium 520–760 / wide >760。 */
export function taskBreakpoint(w: number): 'narrow' | 'medium' | 'wide' {
  const x = Number(w) || 0;
  if (x < 520) return 'narrow';
  if (x <= 760) return 'medium';
  return 'wide';
}

/* 元信息拼接（T2）：空项整项省略，不产生 `—` 与多余 `·`。 */
export function metaJoin(parts: (string | null | undefined)[]): string {
  return (parts || []).filter(p => typeof p === 'string' && p.length > 0).join(' · ');
}

/* 复数（G2）：n=1 取单数模板，否则取复数模板；模板可含 {n} 占位。 */
export function pluralText(n: number, one: string, other: string): string {
  const tpl = Number(n) === 1 ? one : other;
  return String(tpl).replace(/\{n\}/g, String(n));
}
