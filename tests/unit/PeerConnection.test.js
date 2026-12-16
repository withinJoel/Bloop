import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { once } from "node:events";
import { createExchange } from "../../web/src/workers/HybridKeys.js";
import {
  PeerConnection,
  selectedRoute,
} from "../../web/src/session/PeerConnection.js";

const description = (type, fragment) => ({
  type,
  payload: { sdp: `v=0\r\na=ice-ufrag:${fragment}\r\n` },
});
const candidate = (fragment, foundation = "1") => ({
  type: "ice",
  payload: {
    usernameFragment: fragment,
    sdpMid: "0",
    sdpMLineIndex: 0,
    candidate: `candidate:${foundation}`,
  },
});

class FakePeer {
  signalingState = "stable";
  connectionState = "new";
  iceConnectionState = "new";
  candidates = [];
  descriptions = [];
  restarts = 0;
  channels = [];

  createDataChannel(label, { ordered, protocol }) {
    const channel = {
      label,
      ordered,
      protocol,
      bufferedAmount: 0,
      readyState: "connecting",
      close() {
        this.readyState = "closed";
      },
    };
    this.channels.push(channel);
    return channel;
  }

  async setRemoteDescription(value) {
    this.descriptions.push(value);
    this.remoteDescription = value;
    this.signalingState =
      value.type === "offer" ? "have-remote-offer" : "stable";
  }

  async setLocalDescription() {
    const type =
      this.signalingState === "have-remote-offer" ? "answer" : "offer";
    this.localDescription = { type, ...description(type, "local").payload };
    this.signalingState = type === "offer" ? "have-local-offer" : "stable";
  }

  async addIceCandidate(value) {
    this.candidates.push(value);
  }
  async getStats() {
    return new Map();
  }
  setConfiguration(configuration) {
    this.configuration = configuration;
  }
  getConfiguration() {
    return this.configuration;
  }
  restartIce() {
    this.restarts++;
  }
  close() {
    this.connectionState = "closed";
  }
}

function harness(t, options = {}) {
  const peer = new FakePeer();
  const sent = [];
  const states = [];
  const rebuilds = [];
  const manager = new PeerConnection({
    polite: true,
    initiator: true,
    clock: () => 0,
    send: (type, payload) => sent.push({ type, payload }),
    onStatus: (status) => states.push(status),
    onRebuild: () => rebuilds.push(true),
    createConnection: (configuration) => {
      peer.setConfiguration(configuration);
      return peer;
    },
    ...options,
  });
  t.after(() => manager.close());
  manager.authorize(60000);
  manager.setSignaling(true);
  manager.start();
  return { manager, peer, sent, states, rebuilds };
}

test("queues ICE up to the bound, deduplicates it, and drops the retired fragment", async (t) => {
  const { manager, peer } = harness(t);
  for (let index = 0; index < 34; index++) {
    await manager.receive(candidate("first", String(index)));
    await manager.receive(candidate("first", String(index)));
  }
  assert.equal(peer.candidates.length, 0);
  await manager.receive(description("offer", "first"));
  peer.remoteDescription = {
    ...peer.remoteDescription,
    sdp: peer.remoteDescription.sdp + "a=candidate:1\r\n",
  };
  await manager.receive(description("offer", "first"));
  assert.equal(peer.descriptions.length, 1);
  assert.equal(peer.candidates.length, 32);
  await manager.receive(candidate("second"));
  assert.equal(peer.candidates.length, 32);
  await manager.receive(description("offer", "second"));
  await manager.receive(candidate("first", "late"));
  assert.equal(peer.candidates.length, 33);
  assert.equal(peer.candidates.at(-1).usernameFragment, "second");
});

test("the polite peer answers a collision and the impolite peer keeps its local offer", async (t) => {
  for (const polite of [true, false]) {
    const { manager, peer, sent } = harness(t, { polite });
    peer.onnegotiationneeded();
    await manager.receive(description("offer", "crossed"));
    assert.deepEqual(
      sent.map(({ type }) => type),
      polite ? ["offer", "answer"] : ["offer"],
    );
    if (!polite) {
      await manager.receive(candidate("crossed"));
      await manager.receive(description("answer", "accepted"));
      await manager.receive(candidate("accepted"));
      assert.equal(peer.candidates.length, 1);
      assert.equal(peer.candidates[0].usernameFragment, "accepted");
    }
    assert.equal(peer.descriptions.length, 1);
  }
});

test("a recovered signalling socket permits one ICE restart before rebuilding", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const turn = {
    urls: ["turns:relay.example:5349"],
    username: "temporary",
    credential: "example",
  };
  const { manager, peer, rebuilds, states } = harness(t, {
    getTurn: async () => ({ server: turn, deadline: 120000 }),
  });
  assert.match(peer.getConfiguration().iceServers[0].urls, /^stun:/);
  manager.setSignaling(false);
  t.mock.timers.tick(25000);
  assert.equal(peer.restarts, 0);
  manager.setSignaling(true);
  await manager.receive({ type: "end" });
  assert.equal(peer.restarts, 1);
  assert.deepEqual(peer.getConfiguration().iceServers.at(-1), turn);
  assert.equal(states.at(-1).state, "reconnecting");
  t.mock.timers.tick(15000);
  assert.equal(rebuilds.length, 1);
  assert.equal(states.at(-1).state, "rebuilding");
  assert.equal(peer.connectionState, "closed");
});

function createWorker() {
  const run = createExchange();
  return {
    postMessage(message) {
      run(message).then(
        (data) => this.onmessage({ data }),
        () => this.onerror(),
      );
    },
    terminate() {},
  };
}

function connect(t, generation = 1, inspect = () => {}) {
  const offer = Promise.withResolvers();
  const ready = Promise.withResolvers();
  const failed = Promise.withResolvers();
  const pair = ["sender", "receiver", 1];
  const sender = harness(t, { pair, createWorker });
  const receiver = harness(t, {
    initiator: false,
    pair: ["sender", "receiver", generation],
    createWorker,
    onStatus: ({ state }) => {
      if (state === "connected") ready.resolve();
    },
  });
  for (const [local, remote] of [
    [sender, receiver],
    [receiver, sender],
  ]) {
    local.peer.connectionState = "connected";
    local.peer.localDescription = remote.peer.remoteDescription = {
      sdp: "a=fingerprint:sha-256 " + (local === sender ? "AA" : "BB"),
    };
    local.peer.sctp = { maxMessageSize: 65536 };
    local.manager.onRebuild = () => failed.resolve(local);
  }
  const packets = { control: [], file: [] };
  for (const outgoing of sender.peer.channels) {
    const incoming = receiver.peer.createDataChannel(outgoing.label, outgoing);
    receiver.peer.ondatachannel({ channel: incoming });
    const forward = (channel, data) => {
      const packet = data instanceof ArrayBuffer ? data : data.slice().buffer;
      queueMicrotask(() => channel.onmessage?.({ data: packet }));
    };
    outgoing.send = (data) => {
      if (outgoing.label === "control") {
        data = data.slice();
        inspect("owner", data);
      }
      packets[outgoing.label].push(data);
      forward(incoming, data);
      offer.resolve();
    };
    incoming.send = (data) => {
      if (incoming.label === "control") {
        data = data.slice();
        inspect("guest", data);
      }
      forward(outgoing, data);
    };
    if (incoming.label === "control") {
      incoming.readyState = "open";
      incoming.onopen();
    }
    outgoing.readyState = "open";
    outgoing.onopen();
  }
  return {
    sender,
    receiver,
    packets,
    offer: offer.promise,
    ready: ready.promise,
    failed: failed.promise,
  };
}

function openFile(receiver) {
  const file = receiver.peer.channels[1];
  file.readyState = "open";
  file.onopen();
}

test("a single early hybrid offer gates both channels and lease expiry discards keys", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const { sender, receiver, offer, ready } = connect(t);
  await offer;
  const { manager, states, peer } = sender;
  assert.equal(manager.channels, null);
  assert.equal(receiver.manager.channels, null);
  openFile(receiver);
  await ready;
  assert.deepEqual(
    manager.descriptions.transcript,
    receiver.manager.descriptions.transcript,
  );
  assert.equal(manager.maxMessageSize, 65520);
  assert.equal(states.at(-1).state, "connected");
  assert.deepEqual(Object.keys(manager.channels), ["control", "file"]);
  const old = manager.channels.control;
  manager.authorize(1000);
  t.mock.timers.tick(1000);
  assert.equal(manager.channels, null);
  assert.throws(() => old.send("after expiry"));
  assert.equal(states.at(-1).state, "expired");
  assert.ok(peer.channels.every((channel) => channel.readyState === "closed"));
});

test("v2 sends a committed offer, guest response and matching opening", async (t) => {
  const frames = [];
  const { sender, receiver, ready, failed } = connect(t, 1, (role, data) => {
    frames.push([role, data]);
  });
  openFile(receiver);
  await Promise.race([ready, failed]);
  assert.ok(receiver.manager.channels);
  assert.equal(sender.peer.channels[0].protocol, "bloop-data-v2");
  assert.deepEqual(
    frames.map(([role, packet]) => [role, packet.length]),
    [
      ["owner", 1248],
      ["guest", 1184],
      ["owner", 64],
    ],
  );

  // Independently reconstruct the wire hashes, including both nonce positions.
  const [[, offer], [, reply], [, opening]] = frames;
  const context = JSON.stringify([
    ["sender", "receiver", 1],
    ["sha-256 aa"],
    ["sha-256 bb"],
  ]);
  function hash(...parts) {
    const digest = createHash("sha256");
    for (const part of parts) digest.update(part);
    return new Uint8Array(digest.digest());
  }
  const ownerNonce = opening.subarray(0, 32);
  assert.deepEqual(
    offer.subarray(1216),
    hash(
      "bloop-data-v2/owner-commitment",
      context,
      offer.subarray(0, 1216),
      ownerNonce,
    ),
  );
  const transcript = hash(
    "bloop-data-v2/XWing/HKDF-SHA256/AES-256-GCM",
    context,
    offer,
    reply.subarray(0, 1152),
  );
  assert.deepEqual(
    receiver.manager.descriptions.transcript,
    hash("bloop-data-v2/comparison", transcript, ownerNonce),
  );
});

for (const [field, turn, offset] of [
  ["commitment", 1, 1216],
  ["guest nonce", 2, 1120],
  ["guest confirmation", 2, 1152],
  ["owner opening", 3, 0],
  ["owner confirmation", 3, 32],
]) {
  test(`a changed ${field} prevents guest readiness`, async (t) => {
    let count = 0;
    const { sender, receiver, ready, failed } = connect(t, 1, (_, packet) => {
      if (++count === turn) packet[offset] ^= 1;
    });
    openFile(receiver);
    assert.equal(
      await Promise.race([ready, failed]),
      turn === 3 ? receiver : sender,
    );
    assert.equal(receiver.manager.channels, null);
    assert.equal(count, turn === 1 ? 2 : turn);
    if (turn < 3) assert.equal(sender.manager.channels, null);
  });
}

test("a guest rejects a legacy data channel and an opening before the offer", (t) => {
  const { peer, rebuilds, manager } = harness(t, { initiator: false });
  const channel = (protocol) => {
    const incoming = peer.createDataChannel("control", {
      ordered: true,
      protocol,
    });
    peer.ondatachannel({ channel: incoming });
    return incoming;
  };
  assert.equal(channel("bloop-data-v1").readyState, "closed");
  channel("bloop-data-v2").onmessage({ data: new ArrayBuffer(64) });
  assert.equal(rebuilds.length, 1);
  assert.equal(manager.channels, null);
});

test("different grant generations cannot confirm keys", async (t) => {
  const { sender, receiver, failed } = connect(t, 2);
  openFile(receiver);
  assert.equal(await failed, sender);
  assert.equal(sender.manager.channels, null);
  assert.equal(receiver.manager.channels, null);
});

test("plaintext before setup is rejected", (t) => {
  const { peer, rebuilds } = harness(t);
  peer.channels[0].onmessage({ data: "catalogPage" });
  assert.equal(rebuilds.length, 1);
});

test("encrypted data preserves order, counts queue bytes and rejects replay", async (t) => {
  const { sender, receiver, packets, ready, failed } = connect(t);
  openFile(receiver);
  await ready;
  const out = sender.manager.channels;
  const incoming = receiver.manager.channels;
  const messages = [];
  incoming.control.addEventListener("message", ({ data }) =>
    messages.push(data),
  );
  const delivered = once(incoming.file, "message");
  const bytes = new Uint8Array(16384).fill(42);
  out.file.send(bytes.buffer);
  assert.equal(out.file.bufferedAmount, bytes.length + 16);
  const [event] = await delivered;
  assert.deepEqual(new Uint8Array(event.data), bytes);
  assert.equal(packets.file[0].byteLength, bytes.length + 16);
  assert.notDeepEqual(packets.file[0].slice(0, bytes.length), bytes.buffer);
  const done = Promise.withResolvers();
  incoming.control.addEventListener("message", () => {
    if (messages.length === 3) done.resolve();
  });
  for (const value of ["catalogPage", "reoffer", "reoffer"])
    out.control.send(value);
  await done.promise;
  assert.deepEqual(messages, ["catalogPage", "reoffer", "reoffer"]);
  assert.notDeepEqual(packets.control.at(-2), packets.control.at(-1));
  receiver.peer.channels[0].onmessage({ data: packets.control.at(-1) });
  assert.equal(await failed, receiver);
  assert.equal(messages.length, 3);
});

test("modified file records cannot reach the receiving sink", async (t) => {
  const { sender, receiver, ready, failed } = connect(t);
  openFile(receiver);
  await ready;
  const file = sender.peer.channels[1];
  const forward = file.send;
  file.send = (packet) => {
    new Uint8Array(packet)[0] ^= 1;
    forward(packet);
  };
  let writes = 0;
  receiver.manager.channels.file.addEventListener("message", () => writes++);
  sender.manager.channels.file.send(new ArrayBuffer(128));
  assert.equal(await failed, receiver);
  assert.equal(writes, 0);
});

test("route uses only the selected pair and considers both ends", () => {
  const stats = new Map([
    [
      "pair",
      {
        type: "candidate-pair",
        localCandidateId: "local",
        remoteCandidateId: "remote",
        nominated: true,
      },
    ],
    ["local", { candidateType: "host" }],
    ["remote", { candidateType: "relay" }],
  ]);
  assert.equal(selectedRoute(stats), "unknown");
  stats.set("transport", {
    type: "transport",
    selectedCandidatePairId: "pair",
  });
  assert.equal(selectedRoute(stats), "relay");
  stats.set("remote", { candidateType: "srflx" });
  assert.equal(selectedRoute(stats), "direct");
});
