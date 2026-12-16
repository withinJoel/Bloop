import { BandwidthSample, selectedPair } from "./Bandwidth.js";
import { CHANNEL_PROTOCOL, OFFER_BYTES } from "./HybridProtocol.js";
import {
  createKeyWorker,
  handshakeContext,
  startHandshake,
} from "./HybridHandshake.js";
import { SecureChannel, TAG_BYTES } from "./SecureChannel.js";

const DEFAULT_ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
const CHANNEL_LABELS = ["control", "file"];
const FIRST_CONNECTION_MS = 25000;
const DISCONNECTED_GRACE_MS = 4000;
const RESTART_MS = 15000;

function iceFragments(sdp) {
  return new Set(
    Array.from(sdp.matchAll(/^a=ice-ufrag:([^\r\n]+)$/gm), (match) => match[1]),
  );
}

function routeFromTypes(local, remote) {
  if (local === "relay" || remote === "relay") return "relay";
  const direct = ["host", "srflx", "prflx"];
  return direct.includes(local) && direct.includes(remote)
    ? "direct"
    : "unknown";
}

export function selectedRoute(stats) {
  const pair = selectedPair(stats);
  const local = stats.get(pair?.localCandidateId)?.candidateType;
  const remote = stats.get(pair?.remoteCandidateId)?.candidateType;
  return routeFromTypes(local, remote);
}

export class PeerConnection {
  #pc;
  #channels = new Map();
  #earlyOffer;
  #worker;
  #secure;
  #transcript;
  #operations = Promise.resolve();
  #candidates = new Map();
  #candidateKeys = new Set();
  #lastDescription;
  #remoteFragments = new Set();
  #retiredFragments = new Set();
  #ignoredOffer = false;
  #closed = false;
  #online = false;
  #needsNegotiation = false;
  #phase = "initial";
  #timer;
  #leaseTimer;
  #routeTimer;
  #turnTimer;
  #deadline = 0;
  #turnExpiry = 0;
  #checkingRoute = false;
  #bandwidth = new BandwidthSample();
  #status = { state: "connecting", route: "unknown" };

  constructor({
    polite,
    initiator,
    pair,
    createWorker = createKeyWorker,
    send,
    onStatus,
    onRebuild,
    onSample = () => {},
    getTurn,
    allowInitialRestart = true,
    iceServers = DEFAULT_ICE_SERVERS,
    createConnection = (configuration) => new RTCPeerConnection(configuration),
    clock = () => performance.now(),
  }) {
    this.polite = polite;
    this.initiator = initiator;
    this.pair = pair;
    this.createWorker = createWorker;
    this.send = send;
    this.onStatus = onStatus;
    this.onSample = onSample;
    this.onRebuild = onRebuild;
    this.getTurn = getTurn;
    this.iceServers = iceServers;
    this.clock = clock;
    this.allowInitialRestart = allowInitialRestart;
    this.#pc = createConnection({ iceServers });
    const pc = this.#pc;
    pc.onnegotiationneeded = () => {
      this.#needsNegotiation = true;
      this.#negotiate();
    };
    pc.onicecandidate = ({ candidate }) =>
      this.#run(() => {
        if (!candidate?.candidate || !pc.localDescription) return;
        const {
          candidate: value,
          sdpMid,
          sdpMLineIndex,
          usernameFragment,
        } = candidate.toJSON();
        const fragments = iceFragments(pc.localDescription.sdp);
        const fragment =
          usernameFragment ??
          candidate.usernameFragment ??
          /(?:^| )ufrag ([^ ]+)/.exec(value)?.[1] ??
          (fragments.size === 1 ? fragments.values().next().value : null);
        if (fragment && !fragments.has(fragment)) return;
        this.send("ice", {
          candidate: value,
          sdpMid: sdpMid ?? null,
          sdpMLineIndex: sdpMLineIndex ?? null,
          usernameFragment: fragment,
        });
      });
    pc.ondatachannel = ({ channel }) => {
      if (initiator) channel.close();
      else this.#acceptChannel(channel);
    };
    pc.onconnectionstatechange = () => this.#connectionChanged();
    pc.oniceconnectionstatechange = () => this.#connectionChanged();
  }

  start() {
    const openChannels = () => {
      if (this.initiator && this.#live()) {
        for (const label of CHANNEL_LABELS) {
          this.#acceptChannel(
            this.#pc.createDataChannel(label, {
              ordered: true,
              protocol: CHANNEL_PROTOCOL,
            }),
          );
        }
      }
    };
    if (this.allowInitialRestart) openChannels();
    else
      this.#run(async () => {
        await this.#configureRelay();
        openChannels();
      });
    this.#setTimer(() => this.#restart(), FIRST_CONNECTION_MS);
  }

  get channels() {
    if (!this.#live() || this.#status.state !== "connected") return null;
    return this.#secure;
  }

  get maxMessageSize() {
    return this.#pc.sctp?.maxMessageSize - TAG_BYTES;
  }

  // The negotiated descriptions, for the tampering-protection code. Their
  // certificate fingerprints stay the same for the life of this connection.
  get descriptions() {
    const pc = this.#pc;
    const local = pc.currentLocalDescription ?? pc.localDescription;
    const remote = pc.currentRemoteDescription ?? pc.remoteDescription;
    return local?.sdp && remote?.sdp
      ? { local: local.sdp, remote: remote.sdp, transcript: this.#transcript }
      : null;
  }

  authorize(deadline) {
    this.#deadline = deadline;
    clearTimeout(this.#leaseTimer);
    this.#leaseTimer = setTimeout(
      () => this.close("expired"),
      Math.max(0, deadline - this.clock()),
    );
  }

  setSignaling(online) {
    this.#online = online;
    if (!online || !this.#live()) return;
    if (this.#phase === "waiting") this.#restart();
    this.#negotiate();
  }

  receive({ type, payload }) {
    return this.#run(async () => {
      if (type === "ice") {
        await this.#receiveIce(payload);
        return;
      }
      if (type !== "offer" && type !== "answer") return;
      const pc = this.#pc;
      if (
        this.#lastDescription?.type === type &&
        this.#lastDescription.sdp === payload.sdp
      )
        return;
      // The single operation queue serializes offer creation, remote SDP and ICE.
      const collision = type === "offer" && pc.signalingState !== "stable";
      if (collision && !this.polite) {
        this.#ignoredOffer = true;
        return;
      }
      if (type === "answer" && pc.signalingState !== "have-local-offer") return;
      await pc.setRemoteDescription({ type, sdp: payload.sdp });
      if (!this.#live()) return;
      this.#lastDescription = { type, sdp: payload.sdp };
      this.#ignoredOffer = false;
      const nextFragments = iceFragments(payload.sdp);
      for (const fragment of nextFragments)
        this.#retiredFragments.delete(fragment);
      for (const fragment of this.#remoteFragments) {
        if (!nextFragments.has(fragment)) this.#retiredFragments.add(fragment);
      }
      this.#remoteFragments = nextFragments;
      // Bound retired ICE credentials for long-lived connections.
      while (this.#retiredFragments.size > 32)
        this.#retiredFragments.delete(
          this.#retiredFragments.values().next().value,
        );
      for (const [key, candidate] of this.#candidates) {
        if (this.#matchesRemote(candidate)) {
          this.#candidates.delete(key);
          await this.#addIce(candidate);
        } else if (this.#retiredFragments.has(candidate.usernameFragment)) {
          this.#candidates.delete(key);
        }
      }
      if (type === "offer") await this.#sendDescription();
      this.#negotiate();
    });
  }

  close(state = "closed") {
    if (this.#closed) return;
    this.#closed = true;
    clearTimeout(this.#timer);
    clearTimeout(this.#leaseTimer);
    clearTimeout(this.#turnTimer);
    clearInterval(this.#routeTimer);
    const pc = this.#pc;
    pc.onnegotiationneeded = pc.onicecandidate = pc.ondatachannel = null;
    pc.onconnectionstatechange = pc.oniceconnectionstatechange = null;
    this.#worker?.terminate();
    this.#worker = undefined;
    this.#secure?.control.close();
    this.#secure?.file.close();
    this.#secure = undefined;
    this.#transcript = undefined;
    for (const channel of this.#channels.values()) {
      channel.onopen = channel.onclose = channel.onmessage = null;
      channel.close();
    }
    this.#channels.clear();
    this.#earlyOffer = undefined;
    this.#candidates.clear();
    this.#candidateKeys.clear();
    this.#lastDescription = undefined;
    pc.close();
    this.onSample(null);
    this.#publish(state);
  }

  #live() {
    return !this.#closed && this.clock() < this.#deadline;
  }

  #run(work) {
    this.#operations = this.#operations
      .then(async () => {
        if (this.#live()) await work();
      })
      .catch(() => {
        if (this.#live()) this.#rebuild();
      });
    return this.#operations;
  }

  #publish(state, route = "unknown") {
    if (this.#status.state === state && this.#status.route === route) return;
    this.#status = { state, route };
    this.onStatus(this.#status);
  }

  #setTimer(work, delay) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(work, delay);
  }

  #negotiate() {
    if (!this.#needsNegotiation || !this.#online) return;
    this.#run(async () => {
      if (
        !this.#online ||
        !this.#needsNegotiation ||
        this.#pc.signalingState !== "stable"
      )
        return;
      this.#needsNegotiation = false;
      await this.#sendDescription();
    });
  }

  async #sendDescription() {
    const pc = this.#pc;
    if (!this.#live()) return;
    await pc.setLocalDescription();
    if (this.#live())
      this.send(pc.localDescription.type, { sdp: pc.localDescription.sdp });
  }

  #matchesRemote({ usernameFragment }) {
    return (
      this.#pc.remoteDescription &&
      (usernameFragment
        ? this.#remoteFragments.has(usernameFragment)
        : !this.#ignoredOffer)
    );
  }

  async #receiveIce(candidate) {
    const fragment =
      candidate.usernameFragment ??
      /(?:^| )ufrag ([^ ]+)/.exec(candidate.candidate)?.[1] ??
      null;
    if (
      this.#retiredFragments.has(fragment) ||
      (!fragment && this.#ignoredOffer)
    )
      return;
    const key = JSON.stringify([
      fragment,
      candidate.sdpMid ?? candidate.sdpMLineIndex,
      candidate.candidate,
    ]);
    if (this.#candidateKeys.has(key)) return;
    if (
      !this.#matchesRemote({ usernameFragment: fragment }) &&
      this.#candidates.size >= 32
    )
      return;
    if (this.#candidateKeys.size >= 128)
      this.#candidateKeys.delete(this.#candidateKeys.values().next().value);
    this.#candidateKeys.add(key);
    const normalized = { ...candidate, usernameFragment: fragment };
    if (this.#matchesRemote(normalized)) await this.#addIce(normalized);
    else this.#candidates.set(key, normalized);
  }

  async #addIce(candidate) {
    try {
      if (this.#live()) await this.#pc.addIceCandidate(candidate);
    } catch {
      // A malformed or superseded candidate must not abort a usable pair.
    }
  }

  #acceptChannel(channel) {
    if (
      !this.#live() ||
      !CHANNEL_LABELS.includes(channel.label) ||
      channel.protocol !== CHANNEL_PROTOCOL ||
      this.#channels.has(channel.label) ||
      !channel.ordered ||
      channel.maxPacketLifeTime != null ||
      channel.maxRetransmits != null
    ) {
      channel.close();
      return;
    }
    channel.binaryType = "arraybuffer";
    this.#channels.set(channel.label, channel);
    // Ordered control can open before file. Only the owner's committed offer
    // can legitimately arrive before both channels are ready.
    channel.onmessage = ({ data }) => {
      if (!this.#live()) return;
      if (
        this.initiator ||
        channel.label !== "control" ||
        this.#earlyOffer ||
        !(data instanceof ArrayBuffer) ||
        data.byteLength !== OFFER_BYTES
      )
        return this.#rebuild();
      this.#earlyOffer = data;
    };
    channel.onopen = () => this.#connectionChanged();
    channel.onclose = () => this.#rebuild();
    this.#connectionChanged();
  }

  #secureChannels() {
    if (this.#worker) return;
    const control = this.#channels.get("control");
    const live = () => this.#live();
    const fail = () => this.#rebuild();
    try {
      const context = handshakeContext(
        this.descriptions,
        this.initiator,
        this.pair,
      );
      this.#worker = this.createWorker();
      this.#setTimer(fail, 15000);
      startHandshake({
        owner: this.initiator,
        context,
        control,
        worker: this.#worker,
        live,
        fail,
        ready: (keys) => {
          this.#worker = undefined;
          this.#transcript = keys.transcript;
          this.#secure = {
            control: new SecureChannel(control, keys.control, live, fail),
            file: new SecureChannel(
              this.#channels.get("file"),
              keys.file,
              live,
              fail,
            ),
          };
          this.#connectionChanged();
        },
      });
      if (this.#earlyOffer) {
        control.onmessage({ data: this.#earlyOffer });
        this.#earlyOffer = undefined;
      }
    } catch {
      fail();
    }
  }

  #connectionChanged() {
    if (!this.#live()) return;
    const { connectionState, iceConnectionState } = this.#pc;
    if (
      connectionState === "connected" &&
      CHANNEL_LABELS.every(
        (label) => this.#channels.get(label)?.readyState === "open",
      )
    ) {
      if (!this.#secure) return this.#secureChannels();
      clearTimeout(this.#timer);
      this.#phase = "connected";
      this.allowInitialRestart = true;
      if (this.#status.state !== "connected") {
        this.#publish("connected");
        if (!this.#live()) return;
      }
      this.#routeTimer ??= setInterval(() => this.#inspectRoute(), 3000);
      void this.#inspectRoute();
      return;
    }
    if (this.#phase === "connected") {
      this.#phase = "interrupted";
      this.#publish("reconnecting");
      this.#setTimer(() => this.#restart(), DISCONNECTED_GRACE_MS);
    }
    if (connectionState === "failed" || iceConnectionState === "failed")
      this.#restart();
  }

  async #inspectRoute() {
    if (this.#checkingRoute || !this.channels) return;
    this.#checkingRoute = true;
    const active =
      this.#pc
        .getSenders?.()
        .some(({ track }) => track?.readyState === "live" && track.enabled) ??
      false;
    try {
      const stats = await this.#pc.getStats();
      if (!this.channels) return;
      this.onSample(this.#bandwidth.measure(stats, active));
      let route = selectedRoute(stats);
      if (route === "unknown") {
        const pair =
          this.#pc.sctp?.transport?.iceTransport?.getSelectedCandidatePair?.();
        if (pair) route = routeFromTypes(pair.local.type, pair.remote.type);
      }
      if (this.channels) {
        this.#publish("connected", route);
        if (
          route === "relay" &&
          this.#turnExpiry &&
          this.clock() >= this.#turnExpiry - 30000
        )
          this.#restart();
      }
    } catch {
      if (this.channels)
        this.onSample(this.#bandwidth.measure(new Map(), active));
      if (this.channels) this.#publish("connected");
    } finally {
      this.#checkingRoute = false;
    }
  }

  #restart() {
    if (!this.#live() || ["restart", "rebuild"].includes(this.#phase)) return;
    if (!this.allowInitialRestart) {
      this.#rebuild();
      return;
    }
    this.#publish("reconnecting");
    if (!this.#online) {
      this.#phase = "waiting";
      return;
    }
    this.#phase = "restart";
    this.#setTimer(() => this.#rebuild(), RESTART_MS);
    this.#run(async () => {
      await this.#configureRelay();
      if (!this.#live() || this.#phase !== "restart") return;
      // An unanswered local offer cannot be restarted until it becomes stable.
      // The bounded rebuild handles that case without replaying stale offers.
      this.#pc.restartIce();
    });
  }

  async #configureRelay() {
    if (this.clock() + 30000 < this.#turnExpiry) return;
    let turn;
    try {
      turn = await this.getTurn?.();
    } catch {
      /* STUN remains available. */
    }
    if (!this.#live() || (!turn && !this.#turnExpiry)) return;
    const iceServers = turn
      ? [...this.iceServers, turn.server]
      : this.iceServers;
    this.#pc.setConfiguration({ ...this.#pc.getConfiguration(), iceServers });
    clearTimeout(this.#turnTimer);
    this.#turnExpiry = turn?.deadline ?? 0;
    if (turn) {
      this.#turnTimer = setTimeout(
        () => {
          if (this.#status.route === "relay") this.#restart();
        },
        Math.max(0, turn.deadline - this.clock() - 30000),
      );
    }
  }

  #rebuild() {
    if (!this.#live() || this.#phase === "rebuild") return;
    this.#phase = "rebuild";
    this.close("rebuilding");
    this.onRebuild();
  }
}
