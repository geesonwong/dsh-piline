/* 本机地址映射下拉的纯逻辑（T024 M5 / RQ-T024-2）：候选 → 下拉项与状态；labels 由组件按 tr 组装。
   旧手填值不在候选里 → manualMode（显示手动输入框，旧值原样保留）。 */
export type AddressCandidate = { type: 'lan' | 'tailscale'; address: string };
export const ADDRESS_MANUAL = '__manual__';
export type AddressOption = { value: string; kind: 'none' | 'lan' | 'tailscale' | 'manual' };
export function addressState(candidates: AddressCandidate[] | null, mapping: string): { options: AddressOption[]; manualMode: boolean; empty: boolean } {
  const list = candidates || [];
  const options: AddressOption[] = [{ value: '', kind: 'none' }, ...list.map((c) => ({ value: c.address, kind: c.type })), { value: ADDRESS_MANUAL, kind: 'manual' }];
  const manualMode = mapping !== '' && !list.some((c) => c.address === mapping);
  return { options, manualMode, empty: list.length === 0 };
}
