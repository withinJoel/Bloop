import { PeerConnection } from "./PeerConnection.js";
import { SignalingClient } from "./SignalingClient.js";
import { sessionClock } from "./SessionApi.js";
import { TransferPair } from "../transfer/TransferPair.js";

export class ConnectionSession {
  #pairs = new Map();
  #blockedUntil = new Map();
  #online = false;
  #signal;

  constructor({
    peerId,
    peerToken,
    isOwner,
    files,
    onStatus,
    onPeer,
    onTransfer,
    onFiles,
    onCatalogError,
  }) {
    this.peerId = peerId;
    this.isOwner = isOwner;
    this.onPeer = onPeer;
    this.onTransfer = onTransfer;
    this.files = files;
    this.onFiles = onFiles;
    this.onCatalogError = onCatalogError;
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

  transfers(peerId) {
    return this.#pairs.get(peerId)?.transfers;
  }

  #fileAccess(pair, direction) {
    const fromOwner = (direction === "send") === this.isOwner;
    return (
      this.#pairs.get(pair.peerId) === pair &&
      sessionClock() < pair.deadline &&
      pair.scopes.includes(fromOwner ? "sendFiles" : "receiveFiles")
    );
  }

  #syncTransfers(pair) {
    const { connection, peerId, generation } = pair;
    const send = this.#fileAccess(pair, "send");
    const receive = this.#fileAccess(pair, "receive");
    if (connection?.channels && (send || receive) && !pair.transfers) {
      try {
        pair.transfers = new TransferPair({
          ...connection.channels,
          generation,
          maxMessageSize: connection.maxMessageSize,
          allowed: (direction) => this.#fileAccess(pair, direction),
          onChange: (direction, state) =>
            this.onTransfer(peerId, direction, state),
          onFiles: (files) => this.onFiles(peerId, files),
          onCatalogError: (message) => this.onCatalogError(peerId, message),
        });
      } catch {
        return {
          fileError: "File streaming is unavailable on this connection.",
        };
      }
    }
    if (pair.transfers) {
      if (!send) pair.transfers.cancel("send");
      if (!receive) pair.transfers.cancel("receive");
      if (send && this.files?.length) {
        try {
          pair.transfers.publishFiles(this.files);
        } catch {
          return {
            fileError: "Couldn’t share the file list on this connection.",
          };
        }
      }
    }
    return { canSend: Boolean(connection?.channels && send && pair.transfers) };
  }

  close() {
    this.#signal.close();
    this.#clearPairs();
    this.files = undefined;
    this.#blockedUntil.clear();
  }

  disconnect(peerId) {
    this.#blockedUntil.set(peerId, sessionClock() + 30000);
    const pair = this.#pairs.get(peerId);
    if (pair) this.#remove(peerId, pair);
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
    pair.transfers?.close();
    pair.connection?.close("expired");
    this.#pairs.delete(peerId);
    this.onPeer(peerId, null);
    this.onFiles?.(peerId, []);
  }

  #update(grants, newEpoch) {
    for (const [peerId, deadline] of this.#blockedUntil)
      if (sessionClock() >= deadline) this.#blockedUntil.delete(peerId);
    if (newEpoch) this.#clearPairs();
    const allowed = new Set(grants.map((grant) => grant.peerId));
    for (const [peerId, pair] of this.#pairs) {
      if (!allowed.has(peerId)) this.#remove(peerId, pair);
    }
    for (const grant of grants) {
      const { peerId, generation, deadline } = grant;
      if (this.#blockedUntil.has(peerId)) continue;
      const previous = this.#pairs.get(peerId);
      if (previous?.generation === generation) {
        previous.deadline = deadline;
        previous.scopes = grant.scopes;
        if (previous.state === "expired") this.#rebuild(previous);
        else previous.connection?.authorize(deadline);
        if (previous.state === "connected")
          this.onPeer(peerId, this.#syncTransfers(previous));
        continue;
      }
      const pair = {
        peerId,
        generation,
        deadline,
        scopes: grant.scopes,
        rebuilt: Boolean(previous),
        state: "connecting",
      };
      if (previous) {
        clearTimeout(previous.timer);
        previous.transfers?.close();
        previous.connection?.close();
        this.onFiles?.(peerId, []);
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
            if (
              !["connected", "reconnecting", "connecting"].includes(pair.state)
            ) {
              pair.transfers?.close();
              pair.transfers = null;
            }
            this.onPeer(peerId, {
              ...status,
              canSend: false,
              fileError: "",
              ...(pair.state === "connected" && this.#syncTransfers(pair)),
            });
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
