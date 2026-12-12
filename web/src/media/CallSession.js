import { operationId, sessionClock } from "../session/SessionApi.js";
import {
  encodeCallFrame,
  isCallFrame,
  MAX_CALL_GUESTS,
  parseCallFrame,
} from "./CallProtocol.js";
import { LocalMedia } from "./LocalMedia.js";
import { MediaLink } from "./MediaLink.js";

const INVITE_TIMEOUT = 45000;
const CONTROL_LIMIT = 128 * 1024;
const INVITE_INTERVAL = 3000;
const GROUP_LEASE = 12000;
const GROUP_RENEW = 3000;

export class CallSession {
  #peers = new Map();
  #pending = new Set();
  #incoming;
  #timer;
  #inviteDeadline;
  #id;
  #group = false;
  #lastStart = -Infinity;
  #closed = false;
  #turn;
  #leaseRequest;
  participants = new Map();
  message = "";

  constructor({
    peerId,
    isOwner,
    peerName,
    onChange,
    mediaDevices = globalThis.navigator?.mediaDevices,
    createLink = (options) => new MediaLink(options),
    clock = sessionClock,
  }) {
    Object.assign(this, {
      peerId,
      isOwner,
      peerName,
      onChange,
      createLink,
      clock,
    });
    this.local = new LocalMedia({ mediaDevices, onChange: () => this.#sync() });
  }

  get peers() {
    return [...this.#peers.keys()].filter((peerId) => this.#peer(peerId));
  }

  get incoming() {
    return this.#incoming;
  }

  get waiting() {
    return [...this.#pending.keys()];
  }

  get active() {
    return Boolean(this.#id && !this.#incoming);
  }

  get samples() {
    return [...this.participants.values()].flatMap(({ link }) =>
      link.hasMedia
        ? [{ available: null, media: null, ...link.sample, activeMedia: true }]
        : [],
    );
  }

  #peer(peerId) {
    const peer = this.#peers.get(peerId);
    return peer?.channel?.readyState === "open" && peer.allowed() ? peer : null;
  }

  attach(peerId, transport) {
    if (this.#closed || this.#peers.get(peerId)?.channel === transport.channel)
      return;
    this.detach(peerId);
    const peer = {
      ...transport,
      budget: 160,
      window: this.clock(),
      lastInvite: -Infinity,
    };
    peer.receive = ({ data }) => this.#receive(peerId, peer, data);
    this.#peers.set(peerId, peer);
    peer.channel.addEventListener("message", peer.receive);
    this.onChange();
  }

  detach(peerId) {
    const peer = this.#peers.get(peerId);
    if (!peer) return;
    this.#peers.delete(peerId);
    peer.channel.removeEventListener("message", peer.receive);
    this.#leave(peerId, "The call connection ended.");
    this.onChange();
  }

  #send(peerId, type, payload = null, callId = this.#id) {
    const peer = this.#peer(peerId);
    if (!peer || peer.channel.bufferedAmount >= CONTROL_LIMIT) return false;
    const raw = encodeCallFrame(
      { v: 1, generation: peer.generation, callId, type, payload },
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

  start(peers, mode, devices) {
    const targets = [...new Set(peers)];
    if (
      this.#closed ||
      this.#id ||
      !["voice", "video"].includes(mode) ||
      !targets.length ||
      targets.length > (this.isOwner ? MAX_CALL_GUESTS : 1)
    )
      return;
    if (this.clock() - this.#lastStart < INVITE_INTERVAL) {
      this.message = "Wait a few seconds before calling again.";
      this.onChange();
      return;
    }
    this.#lastStart = this.clock();
    this.#id = operationId();
    this.#group = targets.length > 1;
    for (const peerId of targets) {
      if (this.#send(peerId, "invite", { mode, group: this.#group }))
        this.#pending.add(peerId);
    }
    if (!this.#pending.size) {
      this.end("Couldn’t send the call invitation.");
      return;
    }
    this.message = "Waiting for an answer…";
    this.#schedule();
    this.#prepare(mode, devices);
    this.onChange();
  }

  accept(devices) {
    this.#expireInvites();
    const invite = this.#incoming;
    if (!invite) return;
    if (!this.#send(invite.peerId, "accept")) {
      this.end("The caller is no longer available.");
      return;
    }
    this.#incoming = undefined;
    clearTimeout(this.#timer);
    this.message = "";
    this.#connect(invite.peerId, this.peerName(invite.peerId));
    if (this.active) this.#prepare(invite.mode, devices);
    this.onChange();
  }

  reject() {
    if (!this.#incoming) return;
    this.#send(this.#incoming.peerId, "reject");
    this.#reset("Call declined.");
  }

  #prepare(mode, { micId, cameraId, muted } = {}) {
    if (!muted)
      void this.local.capture({
        mic: true,
        camera: mode === "video",
        micId,
        cameraId,
      });
  }

  toggleMic(micId) {
    if (!this.active) return;
    const track = this.local.tracks.mic;
    if (!track) {
      void this.local.capture({ mic: true, micId });
      return;
    }
    track.enabled = !track.enabled;
    this.#sync();
  }

  #schedule() {
    clearTimeout(this.#timer);
    this.#inviteDeadline = this.clock() + INVITE_TIMEOUT;
    this.#timer = setTimeout(() => this.#expireInvites(), INVITE_TIMEOUT);
  }

  #expireInvites() {
    if (
      (!this.#incoming && !this.#pending.size) ||
      this.clock() < this.#inviteDeadline
    )
      return;
    clearTimeout(this.#timer);
    if (this.#incoming) {
      this.#send(this.#incoming.peerId, "reject");
      this.#reset("The call invitation expired.");
      return;
    }
    for (const peerId of this.#pending) this.#send(peerId, "leave");
    this.#pending.clear();
    if (!this.participants.size) this.#reset("The call was unanswered.");
    else {
      this.message = "Unanswered invitations expired.";
      this.onChange();
    }
  }

  #receive(peerId, peer, raw) {
    if (!isCallFrame(raw) || this.#peer(peerId) !== peer) return;
    const now = this.clock();
    if (now - peer.window >= 10000) {
      peer.budget = 160;
      peer.window = now;
    }
    if (peer.budget <= 0) return;
    peer.budget--;
    const frame = parseCallFrame(raw, peer.generation);
    if (!frame) return;
    this.#expireInvites();
    const { callId, type, payload } = frame;
    if (type === "invite") {
      if (
        now - peer.lastInvite < INVITE_INTERVAL ||
        peer.lastCallId === callId ||
        (this.isOwner && payload.group)
      )
        return;
      peer.lastInvite = now;
      peer.lastCallId = callId;
      // The room owner wins simultaneous invitations along the same link.
      if (!this.isOwner && this.#pending.has(peerId) && !this.participants.size)
        this.#reset("");
      if (this.#id) {
        if (this.#id !== callId) this.#send(peerId, "reject", null, callId);
        return;
      }
      this.#id = callId;
      this.#group = payload.group;
      this.#incoming = { peerId, ...payload };
      this.message = "";
      this.#schedule();
      this.onChange();
      return;
    }
    if (callId !== this.#id) return;
    if (type === "leave" || type === "reject") {
      if (type === "leave" || this.#pending.has(peerId))
        this.#leave(
          peerId,
          type === "reject"
            ? "The invitation was declined or the device is busy."
            : "The other device ended the call.",
        );
      return;
    }
    if (type === "accept" && this.#pending.delete(peerId)) {
      if (!this.#pending.size) clearTimeout(this.#timer);
      const previous = [...this.participants.keys()];
      this.message = "";
      this.#connect(peerId, this.peerName(peerId));
      if (this.isOwner && this.participants.has(peerId)) {
        for (const other of previous) {
          if (!this.participants.has(other)) continue;
          const introduced = this.#send(other, "link", {
            memberId: peerId,
            name: this.peerName(peerId),
          });
          if (
            introduced &&
            !this.#send(peerId, "link", {
              memberId: other,
              name: this.peerName(other),
            })
          )
            this.#send(other, "unlink", { memberId: peerId });
        }
      }
      this.onChange();
      return;
    }
    if (!this.participants.has(peerId)) return;
    if (this.isOwner && this.#group && type === "leaseQuery") {
      const members = [...this.participants.keys()].filter(
        (id) => id !== peerId && this.#peer(id),
      );
      this.#send(peerId, "lease", { nonce: payload.nonce, members });
    } else if (!this.isOwner && this.#group && type === "lease") {
      const request = this.#leaseRequest;
      if (request?.nonce !== payload.nonce) return;
      const deadline = request.sentAt + GROUP_LEASE;
      for (const [id, participant] of this.participants) {
        if (participant.direct) continue;
        if (
          payload.members.includes(id) &&
          this.clock() < Math.min(participant.deadline, deadline)
        )
          participant.deadline = Math.max(participant.deadline, deadline);
        else this.#drop(id);
      }
    } else if (type === "rtc") {
      if (payload.memberId === this.peerId) {
        this.participants.get(peerId).link.receive(payload.signal);
      } else if (
        this.isOwner &&
        payload.memberId !== peerId &&
        this.participants.has(payload.memberId)
      ) {
        this.#send(payload.memberId, "rtc", {
          memberId: peerId,
          signal: payload.signal,
        });
      } else if (
        !this.isOwner &&
        this.#group &&
        !this.participants.get(payload.memberId)?.direct
      ) {
        this.participants.get(payload.memberId)?.link.receive(payload.signal);
      }
    } else if (
      !this.isOwner &&
      this.#group &&
      type === "link" &&
      payload.memberId !== this.peerId
    ) {
      this.#connect(payload.memberId, payload.name, peerId);
    } else if (
      !this.isOwner &&
      type === "unlink" &&
      !this.participants.get(payload.memberId)?.direct
    ) {
      this.#drop(payload.memberId);
    }
  }

  #connect(memberId, name, relayId) {
    if (
      this.participants.has(memberId) ||
      this.participants.size >= MAX_CALL_GUESTS
    )
      return;
    const via = relayId ?? memberId;
    const callId = this.#id;
    const live = () =>
      this.#id === callId &&
      Boolean(this.#peer(via)) &&
      (!relayId || this.clock() < this.participants.get(memberId)?.deadline);
    try {
      const link = this.createLink({
        initiator: this.peerId < memberId,
        send: (signal) => this.#send(via, "rtc", { memberId, signal }, callId),
        getTurn: () => (this.#turn ??= this.#peer(via)?.getTurn?.()),
        change: () => this.onChange(),
        failed: () => {
          if (this.#id !== callId) return;
          if (!relayId) this.#send(memberId, "leave");
          this.#leave(
            memberId,
            "A media connection failed. Try a new call or another network.",
          );
        },
        live,
      });
      this.participants.set(memberId, {
        name,
        link,
        direct: !relayId,
        deadline: relayId ? this.clock() + GROUP_LEASE : Infinity,
      });
      this.#sync();
    } catch {
      if (!relayId) {
        this.#send(memberId, "leave");
        if (!this.participants.size && !this.#pending.size) {
          this.#reset("This browser couldn’t open the call.");
          return;
        }
      }
      this.message = "This browser couldn’t open a media connection.";
      this.onChange();
    }
  }

  #sync() {
    const links = [...this.participants.values()];
    for (const { link } of links) link.sync(this.local.tracks, links.length);
    this.onChange();
  }

  #drop(peerId) {
    const participant = this.participants.get(peerId);
    if (!participant) return;
    this.participants.delete(peerId);
    participant.link.close();
    if (!this.participants.size) this.local.stop("screen");
    if (this.isOwner) {
      for (const memberId of this.participants.keys())
        this.#send(memberId, "unlink", { memberId: peerId });
    }
    this.#sync();
  }

  #leave(peerId, message) {
    const participant = this.participants.get(peerId);
    const involved =
      this.#pending.delete(peerId) ||
      Boolean(participant) ||
      this.#incoming?.peerId === peerId;
    if (!involved) return;
    if (!this.#pending.size) clearTimeout(this.#timer);
    if (
      (!this.isOwner && participant?.direct) ||
      (this.participants.size <= Number(Boolean(participant)) &&
        !this.#pending.size)
    ) {
      this.#reset(message);
    } else {
      this.message = message;
      this.#drop(peerId);
      this.onChange();
    }
  }

  #reset(message) {
    this.#id = undefined;
    this.#group = false;
    this.#turn = undefined;
    this.#leaseRequest = undefined;
    this.#incoming = undefined;
    this.#pending.clear();
    clearTimeout(this.#timer);
    for (const { link } of this.participants.values()) link.close();
    this.participants.clear();
    this.local.clear();
    this.message = message;
    this.onChange();
  }

  end(message = "Call ended.") {
    if (!this.#id) return;
    for (const peerId of [
      ...this.#pending.keys(),
      ...[...this.participants]
        .filter(([, participant]) => participant.direct)
        .map(([id]) => id),
      ...(this.#incoming ? [this.#incoming.peerId] : []),
    ])
      this.#send(peerId, "leave");
    this.#reset(message);
  }

  expire() {
    this.#expireInvites();
    for (const peerId of this.#peers.keys())
      if (!this.#peer(peerId)) this.detach(peerId);
    if (this.isOwner || !this.#group || !this.active) return;
    const now = this.clock();
    const host = [...this.participants].find(
      ([, participant]) => participant.direct,
    )?.[0];
    let relayCount = 0;
    for (const [id, participant] of this.participants) {
      if (participant.direct) continue;
      if (now < participant.deadline) relayCount++;
      else {
        this.message = "A group member’s call permission expired.";
        this.#drop(id);
      }
    }
    if (
      !host ||
      !relayCount ||
      now - (this.#leaseRequest?.sentAt ?? -Infinity) < GROUP_RENEW
    )
      return;
    const nonce = operationId();
    this.#leaseRequest = { nonce, sentAt: now };
    this.#send(host, "leaseQuery", { nonce });
  }

  close() {
    this.#closed = true;
    this.end();
    for (const peerId of this.#peers.keys()) this.detach(peerId);
  }
}
