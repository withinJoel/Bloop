import assert from "node:assert/strict";
import test from "node:test";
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

  createDataChannel(label, { ordered }) {
    const channel = {
      label,
      ordered,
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

test("early control messages reach connected listeners once in order", (t) => {
  const received = [];
  const { peer } = harness(t, {
    onStatus({ state }) {
      if (state === "connected")
        peer.channels[0].dispatchEvent = ({ data }) => received.push(data);
    },
  });
  const [control, file] = peer.channels;
  peer.connectionState = "connected";
  control.readyState = "open";
  control.onopen();
  control.onmessage({ data: "reoffer" });
  control.onmessage({ data: "catalogPage" });
  assert.deepEqual(received, []);
  file.readyState = "open";
  file.onopen();
  peer.onconnectionstatechange();
  assert.equal(control.onmessage, null);
  assert.deepEqual(received, ["reoffer", "catalogPage"]);
});

test("both reliable channels must open, and lease expiry closes them", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const { manager, peer, states } = harness(t);
  peer.connectionState = "connected";
  peer.onconnectionstatechange();
  assert.equal(manager.channels, null);
  for (const channel of peer.channels) {
    channel.readyState = "open";
    channel.onopen();
  }
  assert.equal(states.at(-1).state, "connected");
  assert.deepEqual(Object.keys(manager.channels), ["control", "file"]);
  manager.authorize(1000);
  t.mock.timers.tick(1000);
  assert.equal(manager.channels, null);
  assert.equal(states.at(-1).state, "expired");
  assert.ok(peer.channels.every((channel) => channel.readyState === "closed"));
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
