import { operationId, sessionClock } from "./SessionApi.js";
import {
  encodeRoomFrame,
  isRoomFrame,
  parseRoomFrame,
} from "./RoomProtocol.js";

const HISTORY_LIMIT = 200;
const CONTROL_WATERMARK = 128 * 1024;
const DELIVERY_TIMEOUT = 15000;
const TYPING_TIMEOUT = 3500;
const TYPING_INTERVAL = 1500;

export class RoomConversation {
  history = [];
  locations = new Map();
  #peers = new Map();
  #typing = new Map();
  #typingSent = new Map();
  #onChange;

  constructor({ isOwner, peerName, onChange, clock = sessionClock }) {
    this.isOwner = isOwner;
    this.peerName = peerName;
    this.clock = clock;
    this.#onChange = onChange;
  }

  get peers() {
    return [...this.#peers.keys()].filter((peerId) => this.#active(peerId));
  }

  get typingNames() {
    return [...this.#typing.values()].map(({ name }) => name);
  }

  get locationPeers() {
    return this.peers.filter((id) => this.#peers.get(id).canLocate?.());
  }

  #active(peerId) {
    const peer = this.#peers.get(peerId);
    return peer?.channel.readyState === "open" && peer.allowed() ? peer : null;
  }

  attach(peerId, transport) {
    if (this.#peers.get(peerId)?.channel === transport.channel) return;
    this.detach(peerId);
    const peer = {
      ...transport,
      tokens: 40,
      tokenTime: this.clock(),
      seen: new Set(),
    };
    peer.receive = ({ data }) => this.#receive(peerId, peer, data);
    this.#peers.set(peerId, peer);
    peer.channel.addEventListener("message", peer.receive);
    this.#onChange();
  }

  detach(peerId) {
    const peer = this.#peers.get(peerId);
    if (!peer) return;
    this.#peers.delete(peerId);
    for (const [key, location] of this.locations)
      if (location.peerId === peerId) this.locations.delete(key);
    this.#typingSent.delete(peerId);
    peer.channel.removeEventListener("message", peer.receive);
    for (const [id, typing] of this.#typing)
      if (typing.peerId === peerId) this.#typing.delete(id);
    for (const entry of this.history) {
      const recipient = entry.recipients?.[peerId];
      if (recipient?.status === "sent") recipient.status = "unconfirmed";
      if (entry.peerId === peerId) entry.canReceipt = false;
    }
    this.#onChange();
  }

  clear() {
    this.history.length = 0;
    this.locations.clear();
    for (const peerId of this.#peers.keys()) this.detach(peerId);
    this.#typingSent.clear();
    this.#onChange();
  }

  #send(peerId, type, payload, id = operationId()) {
    const peer = this.#active(peerId);
    if (!peer || peer.channel.bufferedAmount >= CONTROL_WATERMARK) return false;
    const raw = encodeRoomFrame(
      type,
      payload,
      peer.generation,
      id,
      peer.maxMessageSize,
    );
    if (!raw) return false;
    try {
      peer.channel.send(raw);
      return true;
    } catch {
      return false;
    }
  }

  #destinations(target) {
    return target === "group"
      ? this.peers
      : this.#active(target)
        ? [target]
        : [];
  }

  #add(entry) {
    this.history.push(entry);
    if (this.history.length > HISTORY_LIMIT) this.history.shift();
  }

  sendMessage(target, kind, text) {
    const peers = this.#destinations(target);
    const id = operationId();
    const audience = target === "group" ? "group" : "private";
    const recipients = Object.fromEntries(
      peers.map((peerId) => [
        peerId,
        {
          name: this.peerName(peerId),
          status: this.#send(peerId, "message", { audience, kind, text }, id)
            ? "sent"
            : "not sent",
        },
      ]),
    );
    if (!Object.values(recipients).some(({ status }) => status === "sent"))
      return false;
    this.#add({
      id,
      name: "You",
      audience,
      kind,
      text,
      recipients,
      deadline: this.clock() + DELIVERY_TIMEOUT,
    });
    this.#onChange();
    return true;
  }

  // "group" reaches every device allowed to see locations. The sender relays a
  // guest's group location to the other guests, as it does for group messages.
  sendLocation(target, location) {
    const payload =
      target === "group" ? { ...location, audience: "group" } : location;
    let sent = false;
    for (const peerId of this.#destinations(target))
      if (
        this.#active(peerId)?.canLocate?.() &&
        this.#send(peerId, "location", payload)
      )
        sent = true;
    return sent;
  }

  stopLocation(target) {
    const payload = target === "group" ? { audience: "group" } : {};
    let sent = false;
    for (const peerId of this.#destinations(target))
      if (
        this.#active(peerId)?.canLocate?.() &&
        this.#send(peerId, "location-stop", payload)
      )
        sent = true;
    return sent;
  }

  #relayLocation(type, payload, peerId) {
    if (!this.isOwner || payload.audience !== "group") return;
    const relay = {
      ...payload,
      author: { id: peerId, name: this.peerName(peerId) },
    };
    const relayId = operationId();
    for (const destination of this.locationPeers)
      if (destination !== peerId) this.#send(destination, type, relay, relayId);
  }

  sendTyping(target) {
    const now = this.clock();
    for (const peerId of this.#destinations(target)) {
      if (now - (this.#typingSent.get(peerId) ?? -Infinity) < TYPING_INTERVAL)
        continue;
      if (
        this.#send(peerId, "typing", {
          audience: target === "group" ? "group" : "private",
        })
      )
        this.#typingSent.set(peerId, now);
    }
  }

  markRead(entry) {
    if (!entry.canReceipt || !this.history.includes(entry)) return false;
    if (
      !this.#send(entry.peerId, "receipt", {
        messageId: entry.id,
        status: "read",
      })
    )
      return false;
    entry.canReceipt = false;
    entry.read = true;
    this.#onChange();
    return true;
  }

  #receive(peerId, peer, raw) {
    if (!isRoomFrame(raw) || this.#active(peerId) !== peer) return;
    const now = this.clock();
    peer.tokens = Math.min(40, peer.tokens + (now - peer.tokenTime) * 0.02);
    peer.tokenTime = now;
    if (peer.tokens < 1) return;
    peer.tokens--;
    const frame = parseRoomFrame(raw, peer.generation);
    if (!frame || peer.seen.has(frame.operationId)) return;
    peer.seen.add(frame.operationId);
    if (peer.seen.size > HISTORY_LIMIT)
      peer.seen.delete(peer.seen.values().next().value);
    const { type, payload, operationId: id } = frame;
    if (this.isOwner && payload.author) return;

    if (type === "location") {
      if (!peer.canLocate?.()) return;
      if (payload.expiresAt !== null && payload.expiresAt <= Date.now()) return;
      const { latitude, longitude, accuracy, timestamp, author } = payload;
      this.locations.set(author?.id ?? peerId, {
        latitude,
        longitude,
        accuracy,
        timestamp,
        peerId,
        ...(author && { name: author.name }),
        expiresAt:
          payload.expiresAt === null
            ? null
            : Math.min(payload.expiresAt, Date.now() + 3600000),
      });
      this.#relayLocation(type, payload, peerId);
    } else if (type === "location-stop") {
      this.locations.delete(payload.author?.id ?? peerId);
      this.#relayLocation(type, payload, peerId);
    } else if (type === "message" || type === "typing") {
      const author = payload.author ?? {
        id: peerId,
        name: this.peerName(peerId),
      };
      if (type === "typing") {
        const key = JSON.stringify([author.id, payload.audience]);
        if (!this.#typing.has(key) && this.#typing.size >= 20) return;
        this.#typing.set(key, {
          name: author.name,
          peerId,
          deadline: now + TYPING_TIMEOUT,
        });
      } else {
        this.#add({
          ...payload,
          id,
          peerId,
          name: author.name,
          canReceipt: !payload.author,
        });
        if (!payload.author)
          this.#send(peerId, "receipt", { messageId: id, status: "delivered" });
      }
      if (this.isOwner && payload.audience === "group") {
        const relay = { ...payload, author };
        const relayId = operationId();
        for (const destination of this.peers)
          if (destination !== peerId)
            this.#send(destination, type, relay, relayId);
      }
    } else {
      const entry = this.history.find(({ id }) => id === payload.messageId);
      const recipient = entry?.recipients?.[peerId];
      if (
        !recipient ||
        !["sent", "delivered"].includes(recipient.status) ||
        (recipient.status === "sent" && entry.deadline <= now) ||
        (payload.status === "delivered" && recipient.status === "delivered")
      )
        return;
      recipient.status = payload.status;
    }
    this.#onChange();
  }

  expire() {
    const now = this.clock();
    let changed = false;
    for (const [key, location] of this.locations) {
      if (
        !this.#active(location.peerId)?.canLocate?.() ||
        (location.expiresAt !== null && location.expiresAt <= Date.now())
      ) {
        this.locations.delete(key);
        changed = true;
      }
    }
    for (const [id, typing] of this.#typing) {
      if (typing.deadline > now) continue;
      this.#typing.delete(id);
      changed = true;
    }
    for (const peerId of this.#peers.keys())
      if (!this.#active(peerId)) this.detach(peerId);
    for (const entry of this.history) {
      if (!entry.recipients || entry.deadline > now) continue;
      for (const recipient of Object.values(entry.recipients)) {
        if (recipient.status !== "sent") continue;
        recipient.status = "unconfirmed";
        changed = true;
      }
    }
    if (changed) this.#onChange();
  }
}
