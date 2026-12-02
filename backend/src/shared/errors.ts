/**
 * HTTP errors that services can throw. The global error handler
 * (middleware/error-handler.ts) turns them into JSON responses.
 */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Optional machine-readable code the frontend can react to. */
    public code?: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const unauthorized = (message = "Not authenticated") => new HttpError(401, message);
export const forbidden = (message = "You don't have permission to do that") => new HttpError(403, message);
export const notFound = (what = "Resource") => new HttpError(404, `${what} not found`);
export const conflict = (message: string) => new HttpError(409, message);
