import test from "node:test";
import request from "supertest";
import app from "../../api/health.js";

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
