/* 无损 JSON 校验（真机 T012 缺陷回归底座）：宿主对工具输出做 lossless JSON
   校验，键值为 undefined/函数/符号/非有限数字都会判整个输出非法。
   递归检查：只允许 null / 布尔 / 有限 number / 字符串 / 数组 / 纯对象；
   对象键值出现 undefined 视为违规（键值缺失必须整键省略）。 */

export function losslessJsonViolations(value, path = '$', out = []) {
  if (value === null) return out;
  const kind = typeof value;
  if (kind === 'undefined') { out.push(`${path} = undefined`); return out; }
  if (kind === 'function' || kind === 'symbol' || kind === 'bigint') { out.push(`${path} = ${kind}`); return out; }
  if (kind === 'number') { if (!Number.isFinite(value)) out.push(`${path} = ${value}`); return out; }
  if (kind === 'string' || kind === 'boolean') return out;
  if (Array.isArray(value)) { value.forEach((v, i) => losslessJsonViolations(v, `${path}[${i}]`, out)); return out; }
  if (kind === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) out.push(`${path}.${k} = undefined`);
      else losslessJsonViolations(v, `${path}.${k}`, out);
    }
    return out;
  }
  out.push(`${path} = unsupported ${kind}`);
  return out;
}

export function assertLosslessJson(assert, value, label = 'value') {
  const violations = losslessJsonViolations(value);
  assert.deepEqual(violations, [], `${label} 必须无损 JSON，违规：${violations.join('；')}`);
  return value;
}
