import { PeerConnection } from "./PeerConnection.js";
import { SignalingClient } from "./SignalingClient.js";
import { sessionClock } from "./SessionApi.js";
import { TransferPair } from "../transfer/TransferPair.js";
import { forgetRecovery } from "../storage/RecoveryFile.js";
import { frameDelay } from "./Bandwidth.js";
import { safetyCode } from "./SafetyCode.js";

export class ConnectionSession {
  #pairs = new Map();
  #blockedUntil = new Map();
  #online = false;
  #rotating = false;
  #signal;
  #roomTimer;

  constructor({
    peerId,
    peerToken,
    isOwner,
    files,
    expiresAt,
    tamperProtection = false,
    onStatus,
    onPeer,
    onTransfer,
    onFiles,
    onCatalogError,
    onThumbnail,
    conversation,
    call,
  }) {
    this.peerId = peerId;
    this.isOwner = isOwner;
    this.onPeer = onPeer;
    this.onTransfer = onTransfer;
    this.files = files;
    this.expiresAt = expiresAt;
    this.tamperProtection = tamperProtection;
    this.onFiles = onFiles;
    this.onCatalogError = onCatalogError;
    this.onThumbnail = onThumbnail;
    this.conversation = conversation;
    this.call = call;
    this.#signal = new SignalingClient({
      peerId,
      peerToken,
      onStatus: (status) => {
        this.#rotating = status === "rotating";
        if (status !== "online" && !this.#rotating)
          this.call?.end("The call ended when signalling disconnected.");
        this.#online = status === "online";
        for (const pair of this.#pairs.values()) {
          pair.connection?.setSignaling(this.#online);
          this.#syncCall(pair);
        }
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
    if (this.conversation || this.call)
      this.#roomTimer = setInterval(() => {
        this.conversation?.expire();
        this.call?.expire();
      }, 500);
    this.#signal.start();
  }

  // True only when the server said it can issue a relay credential.
  get relayAvailable() {
    return this.#signal.turnAvailable === true;
  }

  transfers(peerId) {
    return this.#pairs.get(peerId)?.transfers;
  }

  cancel(peerId, direction) {
    const pair = this.#pairs.get(peerId);
    if (pair?.transfers) return pair.transfers.cancel(direction);
    const saved = pair && forgetRecovery(pair.recovery, direction);
    if (!saved) return;
    this.onTransfer(peerId, direction, {
      ...saved,
      written: 0,
      state: "cancelled",
    });
  }

  setFiles(files) {
    this.files = files;
    for (const pair of this.#pairs.values()) {
      const task = pair.transfers?.tasks.send ?? pair.recovery.send;
      if (
        task?.path &&
        !files.some(
          (entry) => entry.path === task.path && entry.source === task.source,
        )
      ) {
        this.cancel(pair.peerId, "send");
      }
      if (pair.state === "connected")
        this.onPeer(pair.peerId, this.#syncTransfers(pair));
    }
  }

  #pace(bytes, pair) {
    const connected = [...this.#pairs.values()].filter(
      (p) => p.state === "connected",
    );
    return frameDelay(
      bytes,
      connected
        .filter(
          (p) => p.sample && (p.sample.activeMedia || p.transfers?.tasks.send),
        )
        .map((p) => p.sample)
        .concat(this.call?.samples ?? []),
      Math.max(
        1,
        connected.filter((p) => p.transfers?.tasks.send?.state === "streaming")
          .length,
      ),
      pair.sample,
    );
  }

  #fileAccess(pair, direction) {
    const fromOwner = (direction === "send") === this.isOwner;
    return (
      this.#pairs.get(pair.peerId) === pair &&
      sessionClock() < pair.deadline &&
      pair.scopes.includes(fromOwner ? "sendFiles" : "receiveFiles")
    );
  }

  #syncRoom(pair) {
    if (!this.conversation) return;
    const { connection, peerId, generation } = pair;
    const allowed = () =>
      this.#pairs.get(peerId) === pair &&
      pair.state === "connected" &&
      sessionClock() < pair.deadline &&
      pair.scopes.includes("messages");
    const channel = connection?.channels?.control;
    if (!channel || !allowed()) {
      this.conversation.detach(peerId);
      return;
    }
    this.conversation.attach(peerId, {
      channel,
      generation,
      allowed,
      canLocate: () => allowed() && pair.scopes.includes("location"),
      maxMessageSize: connection.maxMessageSize,
    });
  }

  #syncCall(pair) {
    if (!this.call) return;
    const { connection, peerId, generation } = pair;
    const channel = connection?.channels?.control;
    const allowed = () =>
      (this.#online || this.#rotating) &&
      this.#pairs.get(peerId) === pair &&
      pair.state === "connected" &&
      sessionClock() < pair.deadline &&
      pair.scopes.includes("media");
    if (!channel || !allowed()) {
      this.call.detach(peerId);
      return;
    }
    this.call.attach(peerId, {
      channel,
      generation,
      allowed,
      maxMessageSize: connection.maxMessageSize,
      getTurn: () => this.#signal.getTurn(),
    });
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
          recovery: pair.recovery,
          expiresAt: this.expiresAt,
          pacing: (bytes) => this.#pace(bytes, pair),
          maxMessageSize: connection.maxMessageSize,
          allowed: (direction) => this.#fileAccess(pair, direction),
          onChange: (direction, state) =>
            this.onTransfer(peerId, direction, state),
          onFiles: (files) => this.onFiles(peerId, files),
          onCatalogError: (message) => this.onCatalogError(peerId, message),
          onThumbnail: (index, preview) =>
            this.onThumbnail?.(peerId, index, preview),
        });
        pair.transfers.restore();
      } catch {
        return {
          fileError: "File streaming is unavailable on this connection.",
        };
      }
    }
    if (pair.transfers) {
      if (!send) pair.transfers.cancel("send");
      if (!receive) pair.transfers.cancel("receive");
      if (send && this.files) {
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

  close(retain = false) {
    clearInterval(this.#roomTimer);
    this.call?.close();
    this.conversation?.clear();
    this.#signal.close();
    for (const [peerId, pair] of this.#pairs)
      this.#remove(peerId, pair, retain);
    this.files = undefined;
    this.#blockedUntil.clear();
  }

  disconnect(peerId) {
    this.#blockedUntil.set(peerId, Infinity);
    const pair = this.#pairs.get(peerId);
    if (pair) this.#remove(peerId, pair);
  }

  confirmRemoval(peerId) {
    // A state frame issued before confirmation can live for at most 30s.
    if (this.#blockedUntil.has(peerId))
      this.#blockedUntil.set(peerId, sessionClock() + 30000);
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

  #remove(peerId, pair, retain = false) {
    clearTimeout(pair.timer);
    this.#pairs.delete(peerId);
    this.conversation?.detach(peerId);
    this.call?.detach(peerId);
    pair.transfers?.close(retain);
    if (!retain) this.#forget(pair);
    pair.connection?.close("expired");
    this.onPeer(peerId, null);
    this.onFiles?.(peerId, []);
  }

  #forget(pair) {
    forgetRecovery(pair.recovery, "send");
    forgetRecovery(pair.recovery, "receive");
  }

  #update(grants, newEpoch) {
    for (const [peerId, deadline] of this.#blockedUntil)
      if (sessionClock() >= deadline) this.#blockedUntil.delete(peerId);
    const allowed = new Set(grants.map((grant) => grant.peerId));
    for (const [peerId, pair] of this.#pairs) {
      if (!allowed.has(peerId)) this.#remove(peerId, pair);
    }
    for (const grant of grants) {
      const { peerId, generation, deadline } = grant;
      if (this.#blockedUntil.has(peerId)) continue;
      const previous = this.#pairs.get(peerId);
      if (!newEpoch && previous?.generation === generation) {
        previous.deadline = deadline;
        previous.scopes = grant.scopes;
        previous.network = grant.network;
        if (previous.state === "expired") this.#rebuild(previous);
        else previous.connection?.authorize(deadline);
        if (previous.state === "connected")
          this.onPeer(peerId, this.#syncTransfers(previous));
        this.#syncRoom(previous);
        this.#syncCall(previous);
        continue;
      }
      const pair = {
        peerId,
        generation,
        deadline,
        scopes: grant.scopes,
        network: grant.network,
        recovery: previous?.recovery ?? {},
        rebuilt: Boolean(previous),
        state: "connecting",
      };
      this.#pairs.set(peerId, pair);
      if (previous) {
        this.conversation?.detach(peerId);
        this.call?.detach(peerId);
        clearTimeout(previous.timer);
        previous.transfers?.close(true);
        previous.connection?.close();
        this.onFiles?.(peerId, []);
      }
      for (const direction of ["send", "receive"])
        if (!this.#fileAccess(pair, direction))
          forgetRecovery(pair.recovery, direction);
      this.onPeer(peerId, {
        state: "connecting",
        route: "unknown",
        network: pair.network,
        safetyCode: null,
      });
      try {
        pair.connection = new PeerConnection({
          polite: this.peerId > peerId,
          initiator: this.isOwner,
          pair: this.isOwner
            ? [this.peerId, peerId, generation]
            : [peerId, this.peerId, generation],
          clock: sessionClock,
          allowInitialRestart: !pair.rebuilt,
          getTurn: () => this.#signal.getTurn(),
          send: (type, payload) =>
            this.#signal.send(peerId, generation, type, payload),
          onStatus: (status) => {
            if (this.#pairs.get(peerId) !== pair) return;
            const wasConnected = pair.state === "connected";
            pair.state = status.state;
            if (pair.state === "connected") pair.rebuilt = false;
            if (
              this.tamperProtection &&
              pair.state === "connected" &&
              !wasConnected
            )
              void this.#showSafetyCode(pair);
            if (
              !["connected", "reconnecting", "connecting"].includes(pair.state)
            ) {
              pair.transfers?.close(
                ["rebuilding", "expired"].includes(pair.state),
              );
              pair.transfers = null;
            }
            this.onPeer(peerId, {
              ...status,
              network: pair.network,
              canSend: false,
              fileError: "",
              ...(pair.state === "connected" && this.#syncTransfers(pair)),
              // The code belongs to one connection. It survives a brief
              // reconnect but not a rebuild or failure.
              ...(!["connected", "reconnecting"].includes(pair.state) && {
                safetyCode: null,
              }),
            });
            this.#syncRoom(pair);
            this.#syncCall(pair);
          },
          onSample: (sample) => {
            if (this.#pairs.get(peerId) !== pair) return;
            pair.sample = sample;
            this.onPeer(peerId, { sample });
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

  async #showSafetyCode(pair) {
    const descriptions = pair.connection?.descriptions;
    if (!descriptions) return;
    try {
      const code = await safetyCode(
        descriptions.local,
        descriptions.remote,
        descriptions.transcript,
      );
      if (
        code &&
        this.#pairs.get(pair.peerId) === pair &&
        pair.state === "connected"
      )
        this.onPeer(pair.peerId, { safetyCode: code });
    } catch {
      // The code is an extra check. The connection works without it.
    }
  }

  #fail(pair) {
    pair.state = "failed";
    this.onPeer(pair.peerId, {
      state: "failed",
      route: "unknown",
      network: pair.network,
      safetyCode: null,
    });
  }

  #rebuild(pair) {
    pair.connection?.close("rebuilding");
    pair.state = "rebuilding";
    this.onPeer(pair.peerId, {
      state: "rebuilding",
      route: "unknown",
      safetyCode: null,
    });
    this.#signal.send(pair.peerId, pair.generation, "restart", null);
    clearTimeout(pair.timer);
    pair.timer = setTimeout(() => this.#fail(pair), 15000);
  }
}
