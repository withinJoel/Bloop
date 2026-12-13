import { digest, requireAccess } from "./Auth.js";

export function remember(actor, operationId, now) {
  actor.operations = actor.operations.filter((item) => item.until > now);
  requireAccess(
    !actor.operations.some((item) => item.operationId === operationId),
    409,
  );
  requireAccess(actor.operations.length < 128, 429);
  actor.operations.push({ operationId, until: now + 60000 });
}

export function reset(peer) {
  peer.queue = [];
  peer.ack = peer.sent = peer.sequence;
  peer.reset = true;
}

// The owner has one sequence space across guests. Keep unrelated messages
// when a pair disappears, replacing its queued events with empty markers.
function discard(host, guest) {
  host.queue = host.queue.map((event) =>
    event.fromPeerId === guest.id
      ? {
          v: 1,
          type: "discarded",
          sequence: event.sequence,
          until: event.until,
        }
      : event,
  );
}
export function resetPair(room, guest) {
  const host = room.peers[room.host];
  guest.generation++;
  guest.offer = null;
  guest.established = false;
  reset(guest);
  discard(host, guest);
  delete guest.ticket;
  delete host.ticket;
}

export function removeGuest(room, guest) {
  if (guest.active) {
    const host = room.peers[room.host];
    discard(host, guest);
    delete host.ticket;
  }
  delete room.peers[guest.id];
}

// Whether two devices reached the server from one public address. Only this
// one word leaves the server. Missing data is "unknown", never an error.
// Carrier NAT, VPNs and IPv4/IPv6 differences make it a hint, not a fact.
function sharedNetwork(first, second) {
  if (!first.network || !second.network) return "unknown";
  return first.network === second.network ? "same" : "different";
}

export function grants(room, peer, now) {
  const host = room.peers[room.host];
  const guests = peer === host ? Object.values(room.peers) : [peer];
  return guests
    .filter((guest) => guest !== host && guest.active && guest.scopes.length)
    .map((guest) => ({
      peerId: peer === host ? guest.id : host.id,
      generation: guest.generation,
      scopes: guest.scopes,
      network: sharedNetwork(host, guest),
      until: Math.min(room.until, host.until, guest.until, now + 30000),
    }));
}

export function acknowledge(peer, sequence) {
  requireAccess(sequence >= peer.ack && sequence <= peer.sent, 409);
  peer.ack = sequence;
  peer.queue = peer.queue.filter((event) => event.sequence > sequence);
}

export function drain(room, peer, now) {
  const events = [];
  let bytes = 0;
  for (const event of peer.queue) {
    if (event.sequence <= peer.sent) continue;
    const source = room.peers[event.fromPeerId];
    const guest = peer.id === room.host ? source : peer;
    if (event.type !== "discarded")
      requireAccess(
        source?.active &&
          guest?.generation === event.generation &&
          guest.scopes.length,
      );
    bytes += Buffer.byteLength(JSON.stringify(event));
    if (events.length >= 8 || bytes > 65536) break;
    events.push(event);
    peer.sent = event.sequence;
  }
  const status = {
    v: 1,
    type: "state",
    epoch: room.epoch,
    peerId: peer.id,
    ack: peer.ack,
    reset: !!peer.reset,
    grants: grants(room, peer, now),
    now,
  };
  peer.reset = false;
  return [status, ...events];
}

export function enqueue(room, peer, message, now) {
  const other = room.peers[message.toPeerId];
  requireAccess(
    other?.active &&
      other !== peer &&
      (peer.id === room.host || other.id === room.host),
  );
  const guest = peer.id === room.host ? other : peer;
  const signature = digest("signal", JSON.stringify(message));
  const replay = peer.operations.find(
    (item) => item.operationId === message.operationId && item.until > now,
  );
  if (replay) {
    requireAccess(guest.scopes.length && replay.signature === signature, 409);
    return;
  }
  requireAccess(guest.scopes.length && guest.generation === message.generation);
  remember(peer, message.operationId, now);
  peer.operations.at(-1).signature = signature;
  const offers =
    typeof guest.offer === "string"
      ? { [guest.offer]: true }
      : (guest.offer ?? {});
  switch (message.type) {
    case "offer":
      requireAccess(!offers[peer.id], 409);
      guest.offer = { ...offers, [peer.id]: true };
      break;
    case "answer":
      requireAccess(offers[other.id], 409);
      // Only the higher ID can answer during glare. It rolls back its offer.
      requireAccess(!offers[peer.id] || peer.id > other.id, 409);
      guest.offer = null;
      guest.established = true;
      break;
    case "restart":
      resetPair(room, guest);
      return;
    default:
      requireAccess(guest.offer || guest.established, 409);
  }
  const event = {
    ...message,
    fromPeerId: peer.id,
    epoch: room.epoch,
    sequence: ++other.sequence,
    until: now + 60000,
  };
  other.queue.push(event);
  if (
    other.queue.length > 64 ||
    Buffer.byteLength(JSON.stringify(other.queue)) > 131072
  ) {
    if (other.id === room.host) resetOwner(room);
    else resetPair(room, guest);
  }
}

export function resetOwner(room) {
  const host = room.peers[room.host];
  const affected = new Set(
    host.queue.map((event) => event.fromPeerId).filter(Boolean),
  );
  reset(host);
  for (const peerId of affected) resetPair(room, room.peers[peerId]);
}
