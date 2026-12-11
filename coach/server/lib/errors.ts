/** An error with the HTTP status and the message the person should see. */
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
