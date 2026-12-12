import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { id } from "../../server/Auth.js";
import { createApp } from "../../server/App.js";
import { LocalStore, RedisStore } from "../../server/SessionStore.js";
import { runtime } from "../../server/Runtime.js";
import { Sessions } from "../../server/Sessions.js";
import { attachSignaling } from "../../server/Signaling.js";
import { frame } from "../../server/Schemas.js";

const origin = "http://127.0.0.1:3000";
const create = {
  name: "Owner",
  expiry: "5m",
  requireApproval: false,
  scopes: ["connect"],
};
const renew = (api, token) => api.authorized("renew", { ticket: true }, token);
const invite = ({ roomId, inviteToken }) => ({
  roomId,
  inviteToken,
  name: "Guest",
});
const offer = (toPeerId) => ({
  v: 1,
  type: "offer",
  generation: 1,
  toPeerId,
  operationId: id(),
  payload: {
    sdp: "v=0\r\ns=-\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n",
  },
});
const connect = async (api, token) =>
  api.connect({ ticket: (await renew(api, token)).ticket, lastAck: 0 });
const denied = { status: 403 };

test("signalling permits one data section and requires an ICE destination", () => {
  const message = offer(id());
  assert.ok(frame.safeParse(message).success);
  for (const sdp of [
    "v=0\r\ns=-\r\n",
    message.payload.sdp + "m=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
    message.payload.sdp.repeat(2),
    message.payload.sdp + "a=x\u0000\r\n",
  ]) {
    assert.equal(
      frame.safeParse({ ...message, payload: { sdp } }).success,
      false,
    );
  }
  const ice = (sdpMid, sdpMLineIndex) =>
    frame.safeParse({
      ...message,
      type: "ice",
      payload: { candidate: "candidate:1", sdpMid, sdpMLineIndex },
    }).success;
  assert.ok(ice(null, 0));
  assert.ok(ice("data", null));
  assert.equal(ice(null, null), false);
  assert.equal(ice("0", 1), false);
  assert.equal(ice("data\n", 0), false);
});

async function distributed(a, b) {
  const room = await a.create(create);
  try {
    const guest = await b.join(invite(room), "example");
    const first = await connect(a, room.peerToken);
    const second = await connect(b, guest.peerToken);
    const message = offer(guest.peerId);
    await a.socket(first, message, 150);
    await a.socket(first, message, 150);
    await assert.rejects(
      a.socket(
        first,
        { ...message, payload: { sdp: "v=0\r\ns=changed\r\n" } },
        150,
      ),
      { status: 409 },
    );
    const [, event] = await b.socket(second);
    assert.equal(event.fromPeerId, room.peerId);
    const replacement = await connect(a, guest.peerToken);
    await assert.rejects(b.socket(second), denied);
    assert.equal((await a.socket(replacement))[1].sequence, event.sequence);
    await a.socket(replacement, { type: "ack", sequence: event.sequence }, 40);
    assert.equal((await b.socket(replacement)).length, 1);
    await assert.rejects(
      b.socket(replacement, { type: "ack", sequence: event.sequence + 1 }, 40),
      { status: 409 },
    );
    await a.authorized(
      "revoke",
      {
        operationId: id(),
        target: "pair",
        generation: 1,
        peerId: guest.peerId,
      },
      room.ownerToken,
    );
    await assert.rejects(b.socket(replacement), denied);
    await assert.rejects(a.socket(first, offer(guest.peerId), 150), denied);
  } finally {
    await a.authorized(
      "revoke",
      { operationId: id(), target: "room" },
      room.ownerToken,
    );
  }
  await assert.rejects(renew(b, room.peerToken), denied);
}
test("cross-instance delivery, replay, ACK, fencing and revocation", async () => {
  const store = new LocalStore();
  await distributed(new Sessions(store), new Sessions(store));
});

test("crossed offers admit only the polite peer's answer", async () => {
  const api = new Sessions(new LocalStore());
  const room = await api.create(create);
  const guest = await api.join(invite(room), "example");
  const peers = [room, guest].sort((a, b) => (a.peerId > b.peerId ? 1 : -1));
  const [impolite, polite] = await Promise.all(
    peers.map(({ peerToken }) => connect(api, peerToken)),
  );
  await api.socket(impolite, offer(polite.peerId), 150);
  await api.socket(polite, offer(impolite.peerId), 150);
  const [, first] = await api.socket(impolite);
  const [, second] = await api.socket(polite);
  assert.equal(first.fromPeerId, polite.peerId);
  assert.equal(second.fromPeerId, impolite.peerId);
  await assert.rejects(
    api.socket(impolite, { ...offer(polite.peerId), type: "answer" }, 150),
    { status: 409 },
  );
  const answer = { ...offer(impolite.peerId), type: "answer" };
  await api.socket(polite, answer, 150);
  const replacement = await connect(api, peers[1].peerToken);
  await api.socket(replacement, answer, 150);
  const [, ...replies] = await api.socket(impolite);
  assert.deepEqual(
    replies.map((event) => event.operationId),
    [answer.operationId],
  );
});
test(
  "two independent Redis clients share admission, fences and mailboxes",
  { skip: process.env.BLOOP_TEST_REDIS !== "1" },
  async () => {
    const instance = () =>
      new Sessions(
        new RedisStore(
          process.env.UPSTASH_REDIS_REST_URL,
          process.env.UPSTASH_REDIS_REST_TOKEN,
        ),
      );
    const a = instance(),
      b = instance();
    await distributed(a, b);
    const room = await a.create(create);
    try {
      for (let i = 0; i < 9; i++) await a.join(invite(room), "test");
      const results = await Promise.allSettled([
        a.join(invite(room), "test"),
        b.join(invite(room), "test"),
      ]);
      assert.equal(
        results.filter((item) => item.status === "fulfilled").length,
        1,
      );
      assert.equal(
        results.find((item) => item.status === "rejected").reason.status,
        409,
      );
    } finally {
      await b.authorized(
        "revoke",
        { target: "room", operationId: id() },
        room.ownerToken,
      );
    }
  },
);
test("tickets expire, other rooms are isolated and a peer cannot burst indefinitely", async () => {
  let time = Date.now();
  const api = new Sessions(new LocalStore(() => time));
  const first = await api.create(create),
    second = await api.create(create);
  const { ticket } = await renew(api, first.peerToken);
  time += 15000;
  await assert.rejects(api.connect({ ticket, lastAck: 0 }), denied);
  const actor = await connect(api, first.peerToken);
  await assert.rejects(api.socket(actor, offer(second.peerId), 150), denied);
  for (let i = 0; i < 40; i++)
    await api.socket(actor, { type: "heartbeat" }, 30);
  await assert.rejects(api.socket(actor, { type: "heartbeat" }, 30), {
    status: 429,
  });
});

test("expired offers force a new generation and cannot reach a renewed peer", async () => {
  let time = Date.now();
  const api = new Sessions(new LocalStore(() => time));
  const room = await api.create(create);
  const guest = await api.join(invite(room), "example");
  const sender = await connect(api, room.peerToken);
  const receiver = await connect(api, guest.peerToken);
  await api.socket(sender, offer(guest.peerId), 150);
  time += 30000;
  await api.authorized("renew", {}, room.ownerToken);
  await api.socket(receiver, { type: "heartbeat" }, 30);
  time += 30000;
  const batch = await api.socket(receiver);
  assert.equal(batch.length, 1);
  assert.equal(batch[0].reset, true);
  assert.equal(batch[0].grants[0].generation, 2);
  await assert.rejects(api.socket(sender, offer(guest.peerId), 150), denied);
  time += 15000;
  await assert.rejects(api.socket(receiver), denied);
});

test("an oversized mailbox resets negotiation and other pairs stay isolated", async () => {
  let time = Date.now();
  const api = new Sessions(new LocalStore(() => time));
  const room = await api.create(create);
  const guest = await api.join(invite(room), "example");
  const other = await api.join(invite(room), "example");
  const sender = await connect(api, room.peerToken);
  const receiver = await connect(api, guest.peerToken);
  await assert.rejects(api.socket(receiver, offer(other.peerId), 150), denied);
  await api.socket(sender, offer(guest.peerId), 150);
  for (let i = 0; i < 64; i++) {
    time += 100;
    await api.socket(
      sender,
      {
        ...offer(guest.peerId),
        type: "ice",
        payload: { candidate: "candidate:1", sdpMid: "0", sdpMLineIndex: 0 },
      },
      200,
    );
  }
  const [state, ...events] = await api.socket(receiver);
  assert.equal(state.reset, true);
  assert.equal(events.length, 0);
  assert.equal(
    (await api.socket(sender))[0].grants.find(
      (grant) => grant.peerId === other.peerId,
    ).generation,
    1,
  );
});

async function listen(t, config) {
  const server = attachSignaling(createServer(createApp(config)), config);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return async (ticket, originHeader = origin) => {
    const ws = new WebSocket(
      "ws://127.0.0.1:" + server.address().port + "/api/signal",
      { origin: originHeader, headers: { Host: "127.0.0.1:3000" } },
    );
    t.after(() => ws.terminate());
    await once(ws, "open");
    ws.send(JSON.stringify({ v: 1, type: "auth", ticket, lastAck: 0 }));
    return ws;
  };
}
test(
  "real sockets reject foreign origins, replay, spoofed senders, binary and oversized frames",
  { timeout: 15000 },
  async (t) => {
    const config = runtime(origin, new LocalStore());
    const open = await listen(t, config);
    const api = config.sessions;
    const room = await api.create(create);
    const guest = await api.join(invite(room), "example");
    await assert.rejects(open("invalid", "https://example.invalid"));
    for (const [data, code] of [
      [
        JSON.stringify({ ...offer(guest.peerId), fromPeerId: guest.peerId }),
        1008,
      ],
      ["{", 1008],
      [Buffer.from("binary"), 1008],
      ["x".repeat(32769), 1009],
    ]) {
      const { ticket } = await renew(api, room.peerToken);
      const ws = await open(ticket);
      const [state] = await once(ws, "message");
      assert.equal(JSON.parse(state).peerId, room.peerId);
      const replay = await open(ticket);
      assert.equal((await once(replay, "close"))[0], 1008);
      ws.send(data);
      assert.equal((await once(ws, "close"))[0], code);
    }
  },
);
