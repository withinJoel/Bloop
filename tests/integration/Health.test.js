import test from "node:test";
import request from "supertest";
import { createApp } from "../../server/App.js";
import { localRuntime } from "../../server/Runtime.js";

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
