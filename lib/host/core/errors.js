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
export {
  PilineError
};
