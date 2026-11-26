/**
 * "The database is not there", as one error the whole API understands. Kept out of `db.ts` (which tests replace
 * wholesale) so the HTTP layer can recognise it either way.
 */
export class DbUnavailableError extends Error {
  override readonly name = "DbUnavailableError";
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

/** Driver errors that mean "could not reach a server", as opposed to a bad query. */
const DRIVER_NAMES = new Set([
  "MongoServerSelectionError",
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoTopologyClosedError",
]);

export function isDbUnavailable(error: unknown): boolean {
  if (error instanceof DbUnavailableError) return true;
  return error instanceof Error && DRIVER_NAMES.has(error.name);
}

export const DB_UNAVAILABLE_MESSAGE =
  "The database is not reachable right now. Try again in a moment.";

export const dbUnavailableBody = () => ({
  error: { code: "db_unavailable", message: DB_UNAVAILABLE_MESSAGE },
});

/** The URI with its credentials removed, safe to log. Works on multi-host and `+srv` URIs. */
export function redactMongoUri(uri: string): string {
  return uri.replace(/^(mongodb(?:\+srv)?:\/\/)[^@/]*@/i, "$1");
}
