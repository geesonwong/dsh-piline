class PilineError extends Error {
  code;
  status;
  constructor(code, message, status = 400) {
    super(message);
    this.name = "PilineError";
    this.code = code;
    this.status = status;
  }
}
function mustGet(value, code, message, status = 404) {
  if (value === null || value === void 0) throw new PilineError(code, message, status);
  return value;
}
function assertCond(cond, code, message, status = 400) {
  if (!cond) throw new PilineError(code, message, status);
}
export {
  PilineError,
  assertCond,
  mustGet
};
