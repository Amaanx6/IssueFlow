import { it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { health, ready } from "@issueflow/shared";
const origin = "http://localhost:5173";
const app = createApp(origin, {
  state: () => "disconnected",
  ping: async () => {
    throw Error("private");
  },
});
it("keeps health alive and sanitizes a failed ping", async () => {
  const live = await request(app).get("/api/health").expect(200);
  expect(health.parse(live.body).data.database).toBe("disconnected");
  const res = await request(app).get("/api/ready").expect(503);
  expect(res.body.error.code).toBe("DB_UNAVAILABLE");
  expect(res.body.error.requestId).toBe(res.headers["x-request-id"]);
  expect(res.text).not.toContain("private");
});
it("requires successful ping", async () => {
  const up = createApp(origin, {
    state: () => "connected",
    ping: async () => true,
  });
  ready.parse((await request(up).get("/api/ready").expect(200)).body);
});
it("rejects foreign origins and missing mutation headers", async () => {
  await request(app)
    .get("/api/health")
    .set("Origin", "https://example.com")
    .expect(403);
  await request(app).post("/api/unknown").set("Origin", origin).expect(403);
});
it("returns JSON for missing paths and rejects invalid bodies", async () => {
  await request(app)
    .get("/api/unknown")
    .expect(404)
    .expect("Content-Type", /json/);
  const post = () =>
    request(app)
      .post("/api/unknown")
      .set({ Origin: origin, "X-IssueFlow-Request": "1" })
      .type("json");
  await post().send("{").expect(400);
  await post()
    .send({ value: "a".repeat(65536) })
    .expect(413);
});
