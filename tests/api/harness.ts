import { mock } from "bun:test";
import { DbUnavailableError } from "../../api/src/db-errors";
import { memDb } from "./memdb";

/**
 * One in-memory Mongo shared by every API test file. `mock.module` is process-wide and the API modules
 * capture `getDB` when first loaded, so the database is swapped through `state.db` instead of re-mocked per file.
 */
export const state: { db: ReturnType<typeof memDb>; down: boolean } = { db: memDb(), down: false };

/** `state.down = true` makes every database call fail the way an unreachable Mongo does. */
const reach = async () => {
  if (state.down)
    throw new DbUnavailableError("MongoDB is not reachable at mongodb://test (db test)");
  return state.db;
};

mock.module("../../api/src/db", () => ({
  getDB: reach,
  connectDB: reach,
  pingDB: async () => void (await reach()),
  onConnected: () => {},
  mongoTarget: () => "mongodb://test (db test)",
}));

// Read when the account modules load: set before the dynamic imports below.
process.env.LEARNIT_SECRET_KEY = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
  "base64url",
);
process.env.APP_URL = "http://localhost:4321";
delete process.env.LEARNIT_INSECURE_COOKIES;

export const { app } = await import("../../api/src/app");
export const { accounts, limiter, backfillLegacyUser } = await import("../../api/src/accounts");
