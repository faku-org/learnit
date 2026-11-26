import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DB_UNAVAILABLE_MESSAGE, redactMongoUri } from "../../api/src/db-errors";
import { memDb } from "./memdb";
import { app, limiter, state } from "./harness";

const get = (path: string, init?: RequestInit) =>
  app.handle(new Request(`http://localhost${path}`, init));

beforeEach(() => {
  state.db = memDb();
  state.down = false;
  limiter.reset();
});
afterEach(() => {
  state.down = false;
});

describe("health and ready", () => {
  test("health is liveness: 200 even with the database down", async () => {
    state.down = true;
    expect((await get("/api/health")).status).toBe(200);
  });

  test("ready is 200 with the database up", async () => {
    const res = await get("/api/ready");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ready" });
  });

  test("ready is 503 db_unavailable with the database down", async () => {
    state.down = true;
    const res = await get("/api/ready");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      error: { code: "db_unavailable", message: DB_UNAVAILABLE_MESSAGE },
    });
  });
});

describe("routes with the database down", () => {
  test("a plugin route (sign-up) answers 503 db_unavailable, not a stack trace", async () => {
    state.down = true;
    const res = await get("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ handle: "anna", displayName: "A", password: "Correcto-Caballo-9" }),
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: { code: "db_unavailable" } });
  });

  test("an app route answers 503 db_unavailable", async () => {
    state.down = true;
    const res = await get("/api/goals", { headers: { cookie: "learnit_session=whatever" } });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: { code: "db_unavailable" } });
  });
});

describe("redactMongoUri", () => {
  test("drops credentials, keeps host and options", () => {
    expect(redactMongoUri("mongodb://user:p%40ss@db.example:27017/learnit?authSource=admin")).toBe(
      "mongodb://db.example:27017/learnit?authSource=admin",
    );
    expect(redactMongoUri("mongodb+srv://u:p@cluster.mongodb.net")).toBe(
      "mongodb+srv://cluster.mongodb.net",
    );
    expect(redactMongoUri("mongodb://localhost:27017")).toBe("mongodb://localhost:27017");
  });
});
