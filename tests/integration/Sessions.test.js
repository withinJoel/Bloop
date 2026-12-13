import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../../server/App.js";
import { id, secret } from "../../server/Auth.js";
import { LocalStore } from "../../server/SessionStore.js";
import { runtime, hostedRuntime, localRuntime } from "../../server/Runtime.js";

const origin = "http://127.0.0.1:3000";
const options = { name: "Host", expiry: "5m", requireApproval: false };
const admission = ({ roomId, inviteToken }, extra = {}) => ({
  roomId,
  inviteToken,
  name: "Guest",
  ...extra,
});
function setup(env = {}) {
  let now = Date.now();
  // Two HTTP app instances share a simulated local authority and clock.
  const store = new LocalStore(() => now);
  const apps = [0, 1].map(() => createApp(runtime(origin, store, env)));
  let index = 0;
  function post(path, data, token) {
    const req = request(apps[index++ % 2])
      .post("/api/" + path)
      .set("Host", "127.0.0.1:3000")
      .set("Origin", origin);
    if (token) req.auth(token, { type: "bearer" });
    return req.send(data);
  }
  const create = async (extra = {}) =>
    (await post("create", { ...options, ...extra }).expect(201)).body;
  const join = async (room) =>
    (await post("join", admission(room)).expect(200)).body;
  return { post, create, join, store, advance: (ms) => (now += ms) };
}
test("only the configured origin, JSON schema and bounded bodies are accepted", async () => {
  const { post } = setup();
  await post("create", options).unset("Origin").expect(403);
  await post("create", options).set("Origin", "null").expect(403);
  await post("create", options).set("Host", "attacker.invalid").expect(403);
  await post("create", { ...options, name: "\tbad" }).expect(400);
  await post("create", { ...options, password: "💜".repeat(65) }).expect(400);
  await post("create", { ...options, manifest: [] }).expect(400);
  await post("create", { ...options, name: "x".repeat(8200) }).expect(413);
  const response = await post("create", options)
    .expect("Cache-Control", "no-store")
    .expect("Referrer-Policy", "no-referrer")
    .expect("Content-Security-Policy", /frame-ancestors 'none'/)
    .expect(201);
  assert.equal(response.headers["access-control-allow-origin"], undefined);
  await post("create", options)
    .set("X-Forwarded-For", "192.0.2.1")
    .expect("Retry-After", /\d+/)
    .expect(429);
});
test("fragment, secrets, throttled self-declared notices and password protection", async () => {
  const { create, post, store } = setup();
  const password = "do not store me";
  const room = await create({ password });
  assert.equal(
    room.inviteUrl,
    origin + "/join#" + room.roomId + "." + room.inviteToken,
  );
  await post("join", admission(room, { inviteToken: secret() })).expect(403);
  for (let i = 0; i < 2; i++)
    await post("join", admission(room, { password: "incorrect" })).expect(403, {
      error: "Request denied",
    });
  const { body } = await post("renew", {}, room.ownerToken).expect(200);
  assert.equal(body.notices.length, 1);
  assert.equal(body.notices[0].selfDeclaredName, "Guest");
  assert.deepEqual(body.peers, []);
  const peer = (await post("join", admission(room, { password })).expect(200))
    .body;
  const recorded = JSON.stringify([...store.records]);
  for (const value of [
    password,
    "incorrect",
    room.inviteToken,
    room.ownerToken,
    room.peerToken,
    peer.peerToken,
  ])
    assert.ok(!recorded.includes(value));
  for (let i = 0; i < 3; i++) await post("join", admission(room)).expect(403);
  await post("join", admission(room, { password })).expect(429);
});
test("pending has no grants, owner decisions are scoped and cannot be replayed", async () => {
  const { post, create, join } = setup();
  const room = await create({ requireApproval: true });
  const peer = await join(room);
  assert.equal(peer.status, "pending");
  const pending = await post("renew", {}, peer.peerToken).expect(200);
  assert.deepEqual(Object.keys(pending.body).sort(), ["status", "until"]);
  await post("renew", { ticket: true }, peer.peerToken).expect(403);
  await post("renew", { ticket: true }, room.ownerToken).expect(403);
  await post("renew", { roomId: room.roomId }, room.peerToken).expect(400);
  const approve = {
    operationId: id(),
    decision: "approve",
    peerId: peer.peerId,
    scopes: ["sendFiles"],
  };
  await post("decision", approve, room.peerToken).expect(403);
  await post("decision", approve, peer.peerToken).expect(403);
  await post("decision", approve, room.ownerToken).expect(200);
  await post("decision", approve, room.ownerToken).expect(409);
  const active = await post("renew", { ticket: true }, peer.peerToken).expect(
    200,
  );
  assert.equal(active.body.grants[0].peerId, room.peerId);
  await post("renew", { turn: true }, peer.peerToken).expect(403);
  const block = { operationId: id(), target: "peer", peerId: peer.peerId };
  await post("revoke", block, room.ownerToken).expect(200);
  await post("renew", {}, peer.peerToken).expect(403);
  await post("join", admission(room)).expect(403);
  await post(
    "revoke",
    { operationId: id(), target: "room" },
    room.ownerToken,
  ).expect(200);
  await post("renew", {}, room.peerToken).expect(403);
});
test("concurrent approvals grant only the winning set of permissions", async () => {
  const { post, create, join } = setup();
  const room = await create({ requireApproval: true });
  const guest = await join(room);
  const choices = [["messages"], ["sendFiles"]];
  const results = await Promise.all(
    choices.map((scopes) =>
      post(
        "decision",
        {
          operationId: id(),
          decision: "approve",
          peerId: guest.peerId,
          scopes,
        },
        room.ownerToken,
      ),
    ),
  );
  const statuses = results.map((result) => result.status);
  assert.deepEqual(statuses.toSorted(), [200, 409]);
  const winningScopes = choices[statuses.indexOf(200)];
  for (const token of [guest.peerToken, room.peerToken]) {
    const { body } = await post("renew", {}, token).expect(200);
    assert.deepEqual(
      body.grants.map((grant) => grant.scopes),
      [winningScopes],
    );
  }
});

test("an owner cannot approve or remove a guest in a different room", async () => {
  const { post, create, join } = setup();
  const first = await create({ requireApproval: true });
  const second = await create({ requireApproval: true });
  const guest = await join(second);
  const approve = {
    operationId: id(),
    decision: "approve",
    peerId: guest.peerId,
    scopes: ["messages"],
  };
  await post("decision", approve, first.ownerToken).expect(403);
  const pending = await post("renew", {}, guest.peerToken).expect(200);
  assert.equal(pending.body.status, "pending");
  await post("decision", approve, second.ownerToken).expect(200);
  await post(
    "revoke",
    { operationId: id(), target: "peer", peerId: guest.peerId },
    first.ownerToken,
  ).expect(403);
  const active = await post("renew", {}, guest.peerToken).expect(200);
  assert.deepEqual(
    active.body.grants.map((grant) => grant.peerId),
    [second.peerId],
  );
});

test("leaving retires only that guest even when two guests share a name", async () => {
  const { post, create, join } = setup();
  const room = await create();
  const leaving = await join(room);
  const staying = await join(room);
  const leave = () => ({ operationId: id(), target: "self" });
  await post("revoke", leave(), room.peerToken).expect(403);
  await post("revoke", leave(), leaving.peerToken).expect(200);
  await post("renew", { ticket: true }, leaving.peerToken).expect(403);
  await post("renew", { ticket: true }, staying.peerToken).expect(200);
  const host = await post("renew", {}, room.peerToken).expect(200);
  assert.deepEqual(
    host.body.grants.map((grant) => grant.peerId),
    [staying.peerId],
  );
  const returning = await join(room);
  assert.notEqual(returning.peerId, leaving.peerId);
  await post("renew", {}, leaving.peerToken).expect(403);
});

test("ten simultaneous pending slots across two apps, pruning and hard expiry", async () => {
  const { create, post, advance } = setup();
  const room = await create({ requireApproval: true });
  const results = await Promise.all(
    Array.from({ length: 11 }, () => post("join", admission(room))),
  );
  assert.equal(results.filter((result) => result.status === 200).length, 10);
  assert.equal(results.filter((result) => result.status === 409).length, 1);
  for (let step = 1; step < 10; step++) {
    advance(30000);
    await post("renew", {}, room.ownerToken).expect(200);
    if (step === 2) await post("join", admission(room)).expect(200);
  }
  advance(30000);
  await post("renew", {}, room.ownerToken).expect(403);
});

test("ten active recipients share one link with isolated grants through a block", async () => {
  const { create, post } = setup();
  const room = await create({ scopes: ["sendFiles"] });
  const joins = await Promise.all(
    Array.from({ length: 11 }, (_, index) =>
      post("join", admission(room, { name: `Recipient ${index + 1}` })),
    ),
  );
  assert.equal(joins.filter((result) => result.status === 409).length, 1);
  const guests = joins
    .filter((result) => result.status === 200)
    .map(({ body }) => body);
  assert.equal(guests.length, 10);
  const before = await post("renew", {}, room.peerToken).expect(200);
  assert.equal(before.body.grants.length, guests.length);
  const [blocked, ...others] = guests;
  const { body: rotated } = await post(
    "revoke",
    {
      operationId: id(),
      target: "peer",
      peerId: blocked.peerId,
    },
    room.ownerToken,
  ).expect(200);
  await post("renew", {}, blocked.peerToken).expect(403);
  await post("join", admission(room)).expect(403);
  for (const guest of others) {
    const { body } = await post("renew", {}, guest.peerToken).expect(200);
    assert.deepEqual(
      body.grants.map(({ peerId, scopes }) => ({ peerId, scopes })),
      [{ peerId: room.peerId, scopes: ["sendFiles"] }],
    );
  }
  await post(
    "join",
    admission({ ...room, inviteToken: rotated.inviteToken }),
  ).expect(200);
});

test("every expiry option has its specified hard cap while the owner remains online", async () => {
  const { post, create } = setup();
  const durations = {
    session: 86400000,
    "5m": 300000,
    "15m": 900000,
    "1h": 3600000,
    "24h": 86400000,
  };
  for (const [expiry, duration] of Object.entries(durations)) {
    const room = await create({ expiry });
    const { body } = await post("renew", {}, room.ownerToken).expect(200);
    assert.equal(room.expiresAt - body.now, duration);
  }
});

test("hard expiry rejects the invite, owner, and active peer at the exact boundary", async () => {
  const { create, join, post, advance } = setup();
  const room = await create({ scopes: ["connect", "sendFiles", "messages"] });
  const guest = await join(room);
  for (let step = 0; step < 10; step++) {
    advance(step === 9 ? 29999 : 30000);
    await post("renew", {}, room.ownerToken).expect(200);
    const { body } = await post("renew", {}, guest.peerToken).expect(200);
    assert.equal(body.grants.length, 1);
  }
  const justBefore = await post(
    "renew",
    { ticket: true },
    guest.peerToken,
  ).expect(200);
  assert.equal(justBefore.body.until, room.expiresAt);
  assert.equal(justBefore.body.now, room.expiresAt - 1);
  advance(1);
  await post("join", admission(room)).expect(403);
  await post("renew", {}, room.ownerToken).expect(403);
  await post("renew", { ticket: true }, guest.peerToken).expect(403);
});

test("repeated room stop clears local authority and retired rooms stay denied", async () => {
  const { create, join, post, store } = setup();
  const retired = [];
  for (let cycle = 0; cycle < 3; cycle++) {
    const room = await create({ scopes: ["connect", "sendFiles"] });
    const guest = await join(room);
    const { body } = await post("renew", {}, guest.peerToken).expect(200);
    assert.deepEqual(
      body.grants.map(({ peerId }) => peerId),
      [room.peerId],
    );
    for (const old of retired) {
      await post("join", admission(old.room)).expect(403);
      await post("renew", { ticket: true }, old.guest.peerToken).expect(403);
    }
    const stop = { operationId: id(), target: "room" };
    await post("revoke", stop, guest.peerToken).expect(403);
    await post("revoke", stop, room.ownerToken).expect(200, {
      status: "stopped",
    });
    await post("revoke", stop, room.ownerToken).expect(403);
    await post("renew", {}, room.peerToken).expect(403);
    await post("renew", {}, guest.peerToken).expect(403);
    await post("join", admission(room)).expect(403);
    assert.equal(store.records.has(room.roomId), false);
    retired.push({ room, guest });
  }
});
test("owner presence is independent of peer heartbeats and relay issuance is gated", async () => {
  const { create, join, post, advance } = setup({
    TURN_ZERO_OVERAGE_APPROVED: "true",
    TURN_URL: "turns:example.invalid:5349",
    TURN_SHARED_SECRET: secret(),
  });
  const room = await create();
  const peer = await join(room);
  advance(30000);
  const { body } = await post("renew", { turn: true }, peer.peerToken).expect(
    200,
  );
  assert.ok(body.turn.expiresAt <= room.expiresAt);
  assert.ok(body.turn.username.endsWith(":" + room.roomId + ":" + peer.peerId));
  advance(15000);
  await post("renew", {}, peer.peerToken).expect(403);
});
test("store failures deny renewal without leaking infrastructure details", async () => {
  const { post, store, create } = setup();
  const room = await create();
  store.change = async () => {
    throw new Error("private provider detail");
  };
  await post("renew", { ticket: true }, room.peerToken).expect(503, {
    error: "Unavailable",
  });
});

test("denial frees pending authority and invite rotation only permits the new secret", async () => {
  const { create, post, join } = setup();
  const room = await create({ requireApproval: true });
  const guest = await join(room);
  await post(
    "decision",
    { operationId: id(), decision: "deny", peerId: guest.peerId },
    room.ownerToken,
  ).expect(200);
  await post("renew", {}, guest.peerToken).expect(403);
  const rotated = await post(
    "revoke",
    { operationId: id(), target: "invite" },
    room.ownerToken,
  ).expect(200);
  await post("join", admission(room)).expect(403);
  await join({ ...room, inviteToken: rotated.body.inviteToken });
});

test("hosted configuration never falls back to in-memory authority", async () => {
  assert.throws(() => localRuntime(3000, { NODE_ENV: "production" }));
  const app = createApp(hostedRuntime({ VERCEL: "1", BLOOP_STORE: "local" }));
  await request(app).get("/api/health").expect(503);
  await request(app).post("/api/create").send(options).expect(503);
});

test("invalid Redis configuration fails without exposing the supplied value", () => {
  const marker = secret();
  for (const endpoint of [
    "invalid " + marker,
    "https://user:" + marker + "@example.invalid",
    "https://example.invalid/?key=" + marker,
  ]) {
    assert.throws(
      () =>
        localRuntime(3000, {
          BLOOP_STORE: "redis",
          UPSTASH_REDIS_REST_URL: endpoint,
          UPSTASH_REDIS_REST_TOKEN: marker,
        }),
      (error) =>
        error.status === 503 &&
        !error.input &&
        !error.cause &&
        !error.stack.includes(marker),
    );
  }
});
