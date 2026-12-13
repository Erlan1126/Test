/** An error with the HTTP status and the message the person should see. */
export class HttpError extends Error {
  status: number;
  /** Optional machine-readable code the app can branch on, e.g. "ai_consent". */
  code?: string;
  constructor(status: number, message: string, code?: string) { super(message); this.status = status; this.code = code; }
}
