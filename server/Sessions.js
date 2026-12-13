import {
  digest,
  id,
  matches,
  requireAccess,
  secret,
  verifier,
} from "./Auth.js";
import {
  acknowledge,
  drain,
  enqueue,
  grants,
  remember,
  removeGuest,
  resetPair,
  resetOwner,
} from "./Mailbox.js";

const DURATIONS = {
  "5m": 300000,
  "15m": 900000,
  "1h": 3600000,
  "24h": 86400000,
  session: 86400000,
};
// A per-room hash of the address a device reached the server from. It is only
// ever compared with another device's hash in the same room. Nobody receives it.
const networkId = (roomId, ip) => (ip ? digest("network:" + roomId, ip) : null);
function newPeer(name, token, now, scopes, active = true, network = null) {
  return {
    id: id(),
    name,
    key: digest("peer", token),
    network,
    until: now + (active ? 45000 : 60000),
    active,
    scopes,
    generation: 1,
    fence: 0,
    operations: [],
    queue: [],
    sequence: 0,
    sent: 0,
    ack: 0,
  };
}
function current(room, now) {
  requireAccess(room.until > now);
  room.guard = room.until;
  for (const peer of Object.values(room.peers)) {
    if (peer.until <= now) {
      requireAccess(peer.id !== room.host);
      removeGuest(room, peer);
    } else room.guard = Math.min(room.guard, peer.until);
  }
  for (const peer of Object.values(room.peers)) {
    if (peer.ticket?.until <= now) delete peer.ticket;
    const first = peer.queue[0];
    if (first?.until <= now) {
      if (peer.id === room.host) resetOwner(room);
      else resetPair(room, peer);
    } else if (first) room.guard = Math.min(room.guard, first.until);
  }
}
function identify(room, key, scope = "peer") {
  const hash = digest(scope, key);
  const peer = Object.values(room.peers).find((item) =>
    matches(scope === "ticket" ? item.ticket?.hash : item.key, hash),
  );
  requireAccess(peer);
  return peer;
}
function checkInvite(room, input, now) {
  current(room, now);
  requireAccess(matches(room.invite, digest("invite", input.inviteToken)));
}
function roster(room, now) {
  const peers = Object.values(room.peers)
    .filter((peer) => peer.id !== room.host)
    .map((peer) => ({
      peerId: peer.id,
      name: peer.name,
      status: peer.active ? "active" : "pending",
      generation: peer.generation,
    }));
  const notices = room.notices.filter((notice) => notice.at + 60000 > now);
  room.notices = [];
  return { peers, notices };
}
export class Sessions {
  constructor(store, turn) {
    this.store = store;
    this.turn = turn;
  }
  async create(input, ip) {
    const roomId = id(),
      ownerToken = roomId + "." + secret(),
      peerToken = roomId + "." + secret(),
      inviteToken = secret();
    const password = input.password ? await verifier(input.password) : null;
    delete input.password;
    return this.store.change(roomId, (room, now) => {
      requireAccess(!room.host, 409);
      const host = newPeer(
        input.name,
        peerToken,
        now,
        [],
        true,
        networkId(roomId, ip),
      );
      const expiresAt = now + DURATIONS[input.expiry];
      Object.assign(room, {
        host: host.id,
        peers: { [host.id]: host },
        owner: digest("owner", ownerToken),
        invite: digest("invite", inviteToken),
        epoch: id(),
        password,
        requireApproval: input.requireApproval,
        scopes: input.scopes,
        expiresAt,
        until: Math.min(host.until, expiresAt),
        operations: [],
        notices: [],
        attempts: [],
      });
      return {
        roomId,
        ownerToken,
        peerToken,
        peerId: host.id,
        inviteToken,
        expiresAt,
      };
    });
  }
  async join(input, ip) {
    const { roomId } = input;
    await this.store.limit("room:" + roomId, 60);
    const attempt = id(),
      source = digest("source", ip);
    const policy = await this.store.change(roomId, (room, now) => {
      checkInvite(room, input, now);
      if (room.password) {
        room.passwordWindow ??= { until: now + 60000, count: 0 };
        if (room.passwordWindow.until <= now)
          room.passwordWindow = { until: now + 60000, count: 0 };
        requireAccess(++room.passwordWindow.count <= 30, 429);
        room.attempts = room.attempts.filter((item) => item.until > now);
        requireAccess(
          room.attempts.filter((item) => item.source === source).length < 5,
          429,
        );
        room.attempts.push({ attempt, source, until: now + 300000 });
      }
      return room.password;
    });

    const valid =
      !policy ||
      matches(
        policy.hash,
        (await verifier(input.password ?? "", policy.salt)).hash,
      );
    delete input.password;
    const peerToken = roomId + "." + secret();
    const result = await this.store.change(roomId, (room, now) => {
      checkInvite(room, input, now);
      requireAccess(room.password?.salt === policy?.salt);
      if (!valid) {
        if (!room.lastNotice || now - room.lastNotice >= 10000) {
          room.lastNotice = now;
          room.notices = room.notices.slice(-5);
          room.notices.push({
            type: "wrongPassword",
            selfDeclaredName: input.name,
            at: now,
          });
        }
        return null;
      }
      room.attempts = room.attempts.filter((item) => item.attempt !== attempt);
      if (Object.keys(room.peers).length > 10) return { full: true };
      const peer = newPeer(
        input.name,
        peerToken,
        now,
        room.requireApproval ? [] : room.scopes,
        !room.requireApproval,
        networkId(roomId, ip),
      );
      room.peers[peer.id] = peer;
      return {
        peerId: peer.id,
        peerToken,
        status: peer.active ? "active" : "pending",
        expiresAt: room.expiresAt,
      };
    });
    requireAccess(result);
    requireAccess(!result.full, 409);
    return result;
  }
  async authorized(action, input, token) {
    const roomId = token.split(".")[0];
    const bucket =
      action === "revoke" && input.target === "room" ? "stop" : action;
    await this.store.limit(bucket + ":" + token, 30);
    return this.store.change(roomId, (room, now) => {
      current(room, now);
      if (action === "renew") {
        if (matches(room.owner, digest("owner", token))) {
          requireAccess(!input.ticket && !input.turn);
          room.until = Math.min(room.expiresAt, now + 45000);
          room.peers[room.host].until = room.until;
          return {
            status: "owner",
            epoch: room.epoch,
            until: room.until,
            now,
            ...roster(room, now),
          };
        }
        const peer = identify(room, token);
        if (!peer.active) {
          requireAccess(!input.ticket && !input.turn);
          return { status: "pending", until: Math.min(room.until, peer.until) };
        }
        if (peer.id !== room.host) peer.until = now + 45000;
        const result = {
          status: "active",
          peerId: peer.id,
          epoch: room.epoch,
          until: Math.min(room.until, peer.until),
          now,
          grants: grants(room, peer, now),
          turnAvailable: Boolean(this.turn),
        };
        if (input.ticket) {
          result.ticket = roomId + "." + secret();
          peer.ticket = {
            hash: digest("ticket", result.ticket),
            until: Math.min(now + 15000, result.until),
          };
        }
        if (input.turn) {
          requireAccess(this.turn && result.grants.length);
          result.turn = this.turn(roomId, peer.id, now, room.expiresAt);
        }
        return result;
      }
      if (input.target === "self") {
        const peer = identify(room, token);
        requireAccess(peer.id !== room.host);
        removeGuest(room, peer);
        return { status: "left" };
      }
      requireAccess(matches(room.owner, digest("owner", token)));
      remember(room, input.operationId, now);
      if (input.target === "room") {
        room.stopped = true;
        return { status: "stopped" };
      }
      if (input.target !== "invite") {
        const peer = room.peers[input.peerId];
        requireAccess(peer && peer.id !== room.host);
        if (action === "decision") {
          requireAccess(!peer.active, 409);
          if (input.decision === "deny") removeGuest(room, peer);
          else {
            peer.active = true;
            peer.scopes = input.scopes;
            peer.until = now + 45000;
          }
          return { status: peer.active ? "active" : "denied" };
        }
        if (input.target === "pair") {
          requireAccess(
            peer.active && peer.generation === input.generation,
            409,
          );
          resetPair(room, peer);
          peer.scopes = [];
          peer.fence++;
          return { status: "revoked" };
        }
        removeGuest(room, peer);
      }
      const inviteToken = secret();
      room.invite = digest("invite", inviteToken);
      return { status: "rotated", inviteToken };
    });
  }
  async connect({ ticket, lastAck }) {
    const roomId = ticket.split(".")[0];
    return this.store.change(roomId, (room, now) => {
      current(room, now);
      const peer = identify(room, ticket, "ticket");
      requireAccess(peer.active);
      room.guard = Math.min(room.guard, peer.ticket.until);
      delete peer.ticket;
      if (!peer.reset && lastAck < peer.ack) {
        if (peer.id === room.host) resetOwner(room);
        else resetPair(room, peer);
      }
      if (!peer.reset) acknowledge(peer, lastAck);
      peer.sent = peer.ack;
      return { roomId, peerId: peer.id, fence: ++peer.fence };
    });
  }
  async socket(connection, message, bytes) {
    return this.store.change(connection.roomId, (room, now) => {
      current(room, now);
      const peer = room.peers[connection.peerId];
      requireAccess(peer?.active && peer.fence === connection.fence);
      if (!message) return drain(room, peer, now);
      const rate = (peer.rate ??= { at: now, tokens: 40, bytes: 262144 });
      const delta = Math.max(0, now - rate.at) / 1000;
      rate.tokens = Math.min(40, rate.tokens + delta * 20) - 1;
      rate.bytes = Math.min(262144, rate.bytes + delta * 262144) - bytes;
      rate.at = now;
      requireAccess(rate.tokens >= 0 && rate.bytes >= 0, 429);
      if (message.type === "heartbeat") {
        if (peer.id !== room.host) peer.until = now + 45000;
      } else if (message.type === "ack") acknowledge(peer, message.sequence);
      else enqueue(room, peer, message, now);
    });
  }
}
