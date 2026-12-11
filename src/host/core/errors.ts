// Domain error + assertion helpers; zero business dependencies.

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

export function mustGet<T>(value: T | null | undefined, code: string, message: string, status = 404): T {
  if (value === null || value === undefined) throw new PilineError(code, message, status);
  return value;
}

export function assertCond(cond: unknown, code: string, message: string, status = 400): void {
  if (!cond) throw new PilineError(code, message, status);
}
