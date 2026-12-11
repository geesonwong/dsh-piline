// Domain error with machine code and HTTP status; zero business dependencies.

export class PilineError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'PilineError';
    this.code = code;
    this.status = status;
  }
}
