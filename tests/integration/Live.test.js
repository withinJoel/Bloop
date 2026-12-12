import test from "node:test";
import assert from "node:assert/strict";
import { once, on } from "node:events";
import WebSocket from "ws";
import { id, secret } from "../../server/Auth.js";

const origin = process.env.BLOOP_TEST_ORIGIN;
test(
  "live fragment exchange, approval, WebSocket delivery and stop",
  { skip: !origin, timeout: 40000 },
  async (t) => {
    const url = new URL(origin);
    assert.ok(
      url.origin === origin &&
        (url.protocol === "https:" ||
          (url.protocol === "http:" && url.hostname === "127.0.0.1")),
    );
    const guestOrigin = process.env.BLOOP_TEST_GUEST_ORIGIN || origin;
    if (guestOrigin !== origin) {
      assert.equal(url.hostname, "127.0.0.1");
      assert.match(guestOrigin, /^http:\/\/127\.0\.0\.1:\d+$/);
    }
    async function post(path, input, token, status = 200, origin = url.origin) {
      const headers = { "Content-Type": "application/json", Origin: origin };
      if (token) headers.Authorization = "Bearer " + token;
      const response = await fetch(origin + "/api/" + path, {
        method: "POST",
        headers,
        body: JSON.stringify(input),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      assert.equal(response.status, status, path);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      return response.json();
    }
    async function open(peer, origin = url.origin) {
      const { ticket } = await post(
        "renew",
        { ticket: true },
        peer.peerToken,
        200,
        origin,
      );
      const ws = new WebSocket(origin.replace(/^http/, "ws") + "/api/signal", {
        origin,
        handshakeTimeout: 6000,
      });
      t.after(() => ws.terminate());
      await once(ws, "open");
      ws.send(JSON.stringify({ v: 1, type: "auth", ticket, lastAck: 0 }));
      const [data] = await once(ws, "message");
      assert.ok(JSON.parse(data).peerId === peer.peerId);
      return ws;
    }
    const password = secret();
    const room = await post(
      "create",
      { name: "Test host", expiry: "5m", requireApproval: true, password },
      null,
      201,
    );
    try {
      const link = new URL(room.inviteUrl);
      assert.ok(
        link.origin === origin && link.pathname === "/join" && !link.search,
      );
      const [roomId, inviteToken] = link.hash.slice(1).split(".");
      const input = { roomId, inviteToken, name: "Test guest" };
      await post("join", input, null, 403, guestOrigin);
      const guest = await post(
        "join",
        { ...input, password },
        null,
        200,
        guestOrigin,
      );
      assert.equal(guest.status, "pending");
      await post("renew", { ticket: true }, guest.peerToken, 403, guestOrigin);
      await post(
        "decision",
        {
          peerId: guest.peerId,
          decision: "approve",
          operationId: id(),
          scopes: ["connect"],
        },
        room.ownerToken,
      );
      const sender = await open(room);
      const receiver = await open(guest, guestOrigin);
      const operationId = id();
      sender.send(
        JSON.stringify({
          v: 1,
          type: "offer",
          generation: 1,
          operationId,
          toPeerId: guest.peerId,
          payload: {
            sdp: "v=0\r\ns=-\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n",
          },
        }),
      );
      const signal = AbortSignal.timeout(13000);
      for await (const [data] of on(receiver, "message", { signal })) {
        const event = JSON.parse(data);
        if (event.type === "state") continue;
        assert.ok(
          event.fromPeerId === room.peerId && event.operationId === operationId,
        );
        break;
      }
    } finally {
      await post(
        "revoke",
        { target: "room", operationId: id() },
        room.ownerToken,
      );
    }
    await post("renew", {}, room.peerToken, 403);
  },
);
