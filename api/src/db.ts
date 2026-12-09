import { MongoClient, type Db } from "mongodb";
import { DbUnavailableError, redactMongoUri } from "./db-errors";

const MONGO_URI = process.env.MONGO_URI ?? "mongodb://localhost:27017";
const DB_NAME = process.env.DB_NAME ?? "learnit";
/** How long to look for a server before giving up. Short: a request should fail fast, not hang. */
const SELECTION_TIMEOUT_MS = Number(process.env.MONGO_TIMEOUT_MS ?? 3000);

let client: MongoClient | undefined;
let db: Db | undefined;
let connecting: Promise<Db> | undefined;
const listeners: Array<(db: Db) => Promise<void>> = [];

/** Where we are connecting to, without credentials. */
export const mongoTarget = (): string => `${redactMongoUri(MONGO_URI)} (db ${DB_NAME})`;

/**
 * Runs once each time a connection is first established (indexes, seeds), now or whenever Mongo comes up.
 * Listeners run sequentially in registration order, each awaited before the next starts, on every first
 * connection. A listener may rely on earlier listeners having completed, so never parallelize this loop
 * without splitting the registry into ordered and independent lists.
 */
export function onConnected(fn: (db: Db) => Promise<void>): void {
  listeners.push(fn);
}

export async function connectDB(): Promise<Db> {
  if (db) return db;
  connecting ??= (async () => {
    const next = new MongoClient(MONGO_URI, {
      serverSelectionTimeoutMS: SELECTION_TIMEOUT_MS,
      connectTimeoutMS: SELECTION_TIMEOUT_MS,
    });
    try {
      await next.connect();
      await next.db(DB_NAME).command({ ping: 1 });
    } catch (cause) {
      await next.close().catch(() => {});
      throw new DbUnavailableError(`MongoDB is not reachable at ${mongoTarget()}`, { cause });
    }
    client = next;
    db = next.db(DB_NAME);
    console.log(`MongoDB connected: ${mongoTarget()}`);
    // eslint-disable-next-line react-doctor/async-await-in-loop -- sequential by contract: a listener may rely on earlier ones having completed (see onConnected)
    for (const fn of listeners) await fn(db);
    return db;
  })().finally(() => {
    connecting = undefined;
  });
  return connecting;
}

export async function getDB(): Promise<Db> {
  return db ?? connectDB();
}

/** Round trip to the server. Throws `DbUnavailableError` when it does not answer in time. */
export async function pingDB(timeoutMs = 2000): Promise<void> {
  try {
    const live = await getDB();
    await live.command({ ping: 1 }, { timeoutMS: timeoutMs });
  } catch (cause) {
    if (cause instanceof DbUnavailableError) throw cause;
    throw new DbUnavailableError(`MongoDB did not answer at ${mongoTarget()}`, { cause });
  }
}

export async function disconnectDB(): Promise<void> {
  if (client) await client.close();
  client = undefined;
  db = undefined;
}
