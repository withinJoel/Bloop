import { PeerConnection } from "./PeerConnection.js";
import { SignalingClient } from "./SignalingClient.js";
import { sessionClock } from "./SessionApi.js";

export class ConnectionSession {
  #pairs = new Map();
  #online = false;
  #signal;

  constructor({ peerId, peerToken, isOwner, onStatus, onPeer }) {
    this.peerId = peerId;
    this.isOwner = isOwner;
    this.onPeer = onPeer;
    this.#signal = new SignalingClient({
      peerId,
      peerToken,
      onStatus: (status) => {
        this.#online = status === "online";
        for (const pair of this.#pairs.values())
          pair.connection?.setSignaling(this.#online);
        onStatus(status);
      },
      onState: (grants, newEpoch) => {
        if (!this.isOwner && grants.length === 0) {
          this.close();
          onStatus("denied");
          return;
        }
        this.#update(grants, newEpoch);
      },
      onSignal: (signal) =>
        this.#pairs.get(signal.fromPeerId)?.connection?.receive(signal),
    });
  }

  start() {
    this.#signal.start();
  }

  close() {
    this.#signal.close();
    this.#clearPairs();
  }

  retry(peerId) {
    const pair = this.#pairs.get(peerId);
    if (
      this.#online &&
      pair?.state === "failed" &&
      sessionClock() < pair.deadline
    )
      this.#rebuild(pair);
  }

  #clearPairs() {
    for (const [peerId, pair] of this.#pairs) this.#remove(peerId, pair);
  }

  #remove(peerId, pair) {
    clearTimeout(pair.timer);
    pair.connection?.close("expired");
    this.#pairs.delete(peerId);
    this.onPeer(peerId, null);
  }

  #update(grants, newEpoch) {
    if (newEpoch) this.#clearPairs();
    const allowed = new Set(grants.map((grant) => grant.peerId));
    for (const [peerId, pair] of this.#pairs) {
      if (!allowed.has(peerId)) this.#remove(peerId, pair);
    }
    for (const grant of grants) {
      const { peerId, generation, deadline } = grant;
      const previous = this.#pairs.get(peerId);
      if (previous?.generation === generation) {
        previous.deadline = deadline;
        if (previous.state === "expired") this.#rebuild(previous);
        else previous.connection?.authorize(deadline);
        continue;
      }
      const pair = {
        peerId,
        generation,
        deadline,
        rebuilt: Boolean(previous),
        state: "connecting",
      };
      if (previous) {
        clearTimeout(previous.timer);
        previous.connection?.close();
      }
      this.#pairs.set(peerId, pair);
      this.onPeer(peerId, { state: "connecting", route: "unknown" });
      try {
        pair.connection = new PeerConnection({
          polite: this.peerId > peerId,
          initiator: this.isOwner,
          clock: sessionClock,
          allowInitialRestart: !pair.rebuilt,
          getTurn: () => this.#signal.getTurn(),
          send: (type, payload) =>
            this.#signal.send(peerId, generation, type, payload),
          onStatus: (status) => {
            pair.state = status.state;
            if (pair.state === "connected") pair.rebuilt = false;
            this.onPeer(peerId, status);
          },
          onRebuild: () => {
            if (pair.rebuilt) this.#fail(pair);
            else this.#rebuild(pair);
          },
        });
        pair.connection.authorize(deadline);
        pair.connection.setSignaling(this.#online);
        pair.connection.start();
      } catch {
        pair.connection?.close();
        this.#fail(pair);
      }
    }
  }

  #fail(pair) {
    pair.state = "failed";
    this.onPeer(pair.peerId, { state: "failed", route: "unknown" });
  }

  #rebuild(pair) {
    pair.connection?.close("rebuilding");
    pair.state = "rebuilding";
    this.onPeer(pair.peerId, { state: "rebuilding", route: "unknown" });
    this.#signal.send(pair.peerId, pair.generation, "restart", null);
    clearTimeout(pair.timer);
    pair.timer = setTimeout(() => this.#fail(pair), 15000);
  }
}
