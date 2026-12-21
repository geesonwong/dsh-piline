const NOTE_KEY_MAX = 64;
const NOTE_KEY_INVALID_RE = /[\u0000-\u001f\u007f-\u009f\s]/u;
const noteKeyLength = (key) => Array.from(key).length;
const isNoteKeyValid = (key) => typeof key === "string" && noteKeyLength(key) >= 1 && noteKeyLength(key) <= NOTE_KEY_MAX && !NOTE_KEY_INVALID_RE.test(key);
const noteKeyError = (key) => {
  if (noteKeyLength(key) > NOTE_KEY_MAX) return `超过 ${NOTE_KEY_MAX} 个字符`;
  if (NOTE_KEY_INVALID_RE.test(key)) return "含控制字符或空白";
  return null;
};
export {
  NOTE_KEY_INVALID_RE,
  NOTE_KEY_MAX,
  isNoteKeyValid,
  noteKeyError,
  noteKeyLength
};
