import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../../server/App.js";
import { hostedRuntime, localRuntime } from "../../server/Runtime.js";
import { RedisStore } from "../../server/SessionStore.js";

const app = createApp(localRuntime(3000, { BLOOP_STORE: "local" }));

test("GET /api/health returns uncached JSON", async () => {
  await request(app)
    .get("/api/health")
    .expect("Content-Type", /application\/json/)
    .expect("Cache-Control", "no-store")
    .expect(200, { status: "ok" });
});

test("an unknown API route returns 404 JSON", async () => {
  await request(app).get("/api/unknown").expect(404, { error: "Not found" });
});

const previewEnv = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_URL: "bloop-test.vercel.app",
  BLOOP_STORE: "redis",
  UPSTASH_REDIS_REST_URL: "https://redis.example.invalid",
  UPSTASH_REDIS_REST_TOKEN: "test-placeholder",
};

test("hosted runtime selects Redis and accepts one exact HTTPS origin", () => {
  const preview = hostedRuntime(previewEnv);
  const production = hostedRuntime({
    ...previewEnv,
    VERCEL_ENV: "production",
    BLOOP_ORIGIN: "https://bloop.example.invalid",
  });
  assert.equal(preview.origin, `https://${previewEnv.VERCEL_URL}`);
  assert.equal(production.origin, "https://bloop.example.invalid");
  assert.ok(preview.sessions.store instanceof RedisStore);
  assert.ok(production.sessions.store instanceof RedisStore);

  const headers = {
    origin: production.origin,
    host: new URL(production.origin).host,
    "x-forwarded-proto": "https",
  };
  assert.equal(production.allowed({ headers }), true);
  assert.equal(preview.allowed({ headers }), false);
  assert.equal(
    production.allowed({
      headers: { ...headers, host: previewEnv.VERCEL_URL },
    }),
    false,
  );
  assert.equal(
    production.allowed({
      headers: { ...headers, "x-forwarded-proto": "http" },
    }),
    false,
  );
});

test("hosted health fails closed when Redis or the required origin is missing", async () => {
  for (const override of [
    { VERCEL: undefined },
    { VERCEL_ENV: "production" },
    { VERCEL_URL: undefined },
    { BLOOP_ORIGIN: "https://bloop.example.invalid/" },
    { BLOOP_STORE: "local" },
    { UPSTASH_REDIS_REST_TOKEN: undefined },
  ]) {
    const config = hostedRuntime({ ...previewEnv, ...override });
    assert.equal(config.allowed({}), false);
    await request(createApp(config))
      .get("/api/health")
      .expect(503, { error: "Unavailable" });
  }
});
