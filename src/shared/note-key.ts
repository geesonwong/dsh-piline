/* Task Note 键名规则的唯一真身（Host 写入校验与客户端输入校验同源，避免漂移）。
   键名语义由各工作流自己的提示词约定，插件不规定命名：任意 Unicode 文字皆可（中英文、emoji 都行），
   只限长度 1–64 个字符（按 Unicode 码点计），且不含控制字符与空白。值的上限另见 Host 的 taskNoteSetDomain。 */

export const NOTE_KEY_MAX = 64;

/** 键名里不允许出现的字符：ASCII / Unicode 控制字符与各类空白。 */
export const NOTE_KEY_INVALID_RE = /[\u0000-\u001f\u007f-\u009f\s]/u;

export const noteKeyLength = (key: string): number => Array.from(key).length;

/** 键名是否合法。 */
export const isNoteKeyValid = (key: unknown): key is string => typeof key === 'string' && noteKeyLength(key) >= 1 && noteKeyLength(key) <= NOTE_KEY_MAX && !NOTE_KEY_INVALID_RE.test(key);

/** 不合法时返回原因（中文，供 Host 报错），合法返回 null。 */
export const noteKeyError = (key: string): string | null => {
  if (noteKeyLength(key) > NOTE_KEY_MAX) return `超过 ${NOTE_KEY_MAX} 个字符`;
  if (NOTE_KEY_INVALID_RE.test(key)) return '含控制字符或空白';
  return null;
};
