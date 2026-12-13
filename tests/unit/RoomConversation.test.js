import assert from "node:assert/strict";
import test from "node:test";
import { RoomConversation } from "../../web/src/session/RoomConversation.js";
import {
  encodeRoomFrame,
  MAX_ROOM_TEXT,
  parseRoomFrame,
  renderRoomContent,
  ROOM_PREFIX,
  safeRoomLink,
} from "../../web/src/session/RoomProtocol.js";
import { operationId } from "../../web/src/session/SessionApi.js";

const GENERATION = 1;
const HOST = "A".repeat(22);
const GUEST = "B".repeat(21) + "A";
const OTHER = "C".repeat(21) + "A";

function fixture() {
  let now = 0;
  const clock = () => now;
  const create = (isOwner) =>
    new RoomConversation({
      isOwner,
      peerName: (id) =>
        ({ [HOST]: "Host", [GUEST]: "Guest", [OTHER]: "Other" })[id],
      clock,
      onChange() {},
    });
  return {
    host: create(true),
    guest: create(false),
    other: create(false),
    advance: (ms) => (now += ms),
  };
}

class Channel extends EventTarget {
  readyState = "open";
  bufferedAmount = 0;
  frames = [];

  send(raw) {
    this.frames.push(raw);
  }

  flush(destination) {
    for (const data of this.frames.splice(0))
      destination.dispatchEvent(new MessageEvent("message", { data }));
  }
}

function connect(host, guest, guestId = GUEST) {
  const outbound = new Channel();
  const inbound = new Channel();
  const access = {
    host: true,
    guest: true,
    hostLocation: false,
    guestLocation: false,
  };
  host.attach(guestId, {
    channel: outbound,
    generation: GENERATION,
    allowed: () => access.host,
    canLocate: () => access.hostLocation,
  });
  guest.attach(HOST, {
    channel: inbound,
    generation: GENERATION,
    allowed: () => access.guest,
    canLocate: () => access.guestLocation,
  });
  return {
    outbound,
    inbound,
    access,
    toGuest: () => outbound.flush(inbound),
    toHost: () => inbound.flush(outbound),
  };
}

test("room frames validate schema, generations, and byte and character budgets", () => {
  const id = operationId();
  const frame = (type, payload, limit) =>
    encodeRoomFrame(type, payload, GENERATION, id, limit);
  const message = {
    audience: "group",
    kind: "code",
    text: "x".repeat(MAX_ROOM_TEXT),
  };
  const raw = frame("message", message);
  assert.deepEqual(parseRoomFrame(raw, GENERATION)?.payload, message);
  assert.equal(parseRoomFrame(raw, 2), null);
  assert.equal(parseRoomFrame(raw.replace('"v":1', '"v":2'), GENERATION), null);
  assert.equal(
    parseRoomFrame(raw.replace('"payload"', '"extra":0,"payload"'), GENERATION),
    null,
  );
  assert.equal(parseRoomFrame(ROOM_PREFIX + "{", GENERATION), null);
  assert.equal(
    frame("message", { ...message, text: message.text + "x" }),
    null,
  );
  assert.equal(
    frame("message", { ...message, text: "\u0001".repeat(MAX_ROOM_TEXT) }),
    null,
  );
  assert.equal(frame("message", message, 1024), null);
  assert.equal(frame("message", { ...message, kind: "html" }), null);
  assert.equal(
    frame("message", { ...message, kind: "link", text: "file:///local" }),
    null,
  );
  assert.equal(frame("typing", { audience: "private", text: "draft" }), null);
});

test("message content uses text nodes and only valid HTTP(S) links become anchors", () => {
  const document = {
    createElement(tag) {
      return {
        tag,
        children: [],
        append(child) {
          this.children.push(child);
        },
        set innerHTML(value) {
          assert.fail(value);
        },
      };
    },
  };
  const text = "<b>literal markup</b>";
  assert.equal(
    renderRoomContent(document, { kind: "text", text }).textContent,
    text,
  );
  assert.equal(
    renderRoomContent(document, { kind: "clipboard", text }).tag,
    "p",
  );
  const code = renderRoomContent(document, { kind: "code", text });
  assert.equal(code.children[0].tag, "code");
  assert.equal(code.children[0].textContent, text);
  for (const bad of [
    "javascript:",
    "//example.org",
    "https://user@host.example",
    "https:\\example.org",
  ])
    assert.equal(
      renderRoomContent(document, { kind: "link", text: bad }).tag,
      "p",
    );
  assert.equal(safeRoomLink("http://example.org"), "http://example.org/");
  const link = renderRoomContent(document, {
    kind: "link",
    text: "https://example.org",
  });
  assert.equal(link.href, "https://example.org/");
  assert.equal(link.rel, "noopener noreferrer");
});

test("private stays on its pair, and only currently authorized guests receive group chat", () => {
  const { host, guest, other } = fixture();
  const first = connect(host, guest);
  const second = connect(host, other, OTHER);
  assert.equal(guest.sendMessage(HOST, "text", "private"), true);
  first.toHost();
  assert.deepEqual(
    host.history.map(({ text }) => text),
    ["private"],
  );
  assert.equal(second.outbound.frames.length, 0);

  assert.equal(guest.sendMessage("group", "text", "group"), true);
  first.toHost();
  second.toGuest();
  assert.deepEqual(
    other.history.map(({ text, name }) => [text, name]),
    [["group", "Guest"]],
  );
  assert.equal(other.markRead(other.history[0]), false);

  second.access.host = false;
  guest.sendMessage("group", "text", "restricted");
  first.toHost();
  assert.equal(second.outbound.frames.length, 0);

  first.access.host = false;
  assert.equal(host.sendMessage(GUEST, "text", "restricted"), false);
  guest.sendMessage(HOST, "text", "restricted inbound");
  first.toHost();
  assert.equal(
    host.history.some(({ text }) => text === "restricted inbound"),
    false,
  );
  first.access.host = true;
  first.inbound.send(
    encodeRoomFrame(
      "message",
      {
        audience: "group",
        kind: "text",
        text: "invalid relay",
        author: { id: OTHER, name: "Other" },
      },
      GENERATION,
      operationId(),
    ),
  );
  first.toHost();
  assert.equal(
    host.history.some(({ text }) => text === "invalid relay"),
    false,
  );
});

test("delivery and optional read receipts apply only to the original recipient", () => {
  const { host, guest, other, advance } = fixture();
  const first = connect(host, guest);
  const second = connect(host, other, OTHER);
  host.sendMessage(GUEST, "text", "Hello");
  const entry = host.history[0];
  assert.equal(entry.recipients[GUEST].status, "sent");
  second.inbound.send(
    encodeRoomFrame(
      "receipt",
      {
        messageId: entry.id,
        status: "read",
      },
      GENERATION,
      operationId(),
    ),
  );
  second.toHost();
  assert.equal(entry.recipients[GUEST].status, "sent");
  first.toGuest();
  first.toHost();
  assert.equal(entry.recipients[GUEST].status, "delivered");
  assert.equal(guest.markRead(guest.history[0]), true);
  assert.equal(guest.markRead(guest.history[0]), false);
  first.toHost();
  assert.equal(entry.recipients[GUEST].status, "read");

  host.sendMessage(GUEST, "text", "No receipt");
  advance(15000);
  host.expire();
  assert.equal(host.history[1].recipients[GUEST].status, "unconfirmed");
  host.detach(GUEST);
  assert.equal(host.sendMessage(GUEST, "text", "offline"), false);
});

test("typing expires, duplicate messages are ignored, and history is capped in both browsers", () => {
  const { host, guest, advance } = fixture();
  const pair = connect(host, guest);
  host.sendTyping(GUEST);
  host.sendTyping(GUEST);
  assert.equal(pair.outbound.frames.length, 1);
  pair.toGuest();
  assert.deepEqual(guest.typingNames, ["Host"]);
  advance(3500);
  guest.expire();
  assert.deepEqual(guest.typingNames, []);
  for (let index = 0; index < 205; index++) {
    host.sendMessage(GUEST, "text", String(index));
    pair.outbound.frames.push(pair.outbound.frames[0]);
    pair.toGuest();
    pair.toHost();
    advance(125);
  }
  for (const conversation of [host, guest]) {
    assert.equal(conversation.history.length, 200);
    assert.equal(conversation.history[0].text, "5");
    assert.equal(conversation.history.at(-1).text, "204");
    conversation.clear();
    assert.equal(conversation.history.length, 0);
    assert.deepEqual(conversation.peers, []);
  }
});

test("a congested peer does not prevent group delivery to another guest", () => {
  const { host, guest, other } = fixture();
  const slow = connect(host, guest);
  const fast = connect(host, other, OTHER);
  slow.outbound.bufferedAmount = 128 * 1024;
  assert.equal(host.sendMessage("group", "text", "hello"), true);
  fast.toGuest();
  fast.toHost();
  const { recipients } = host.history[0];
  assert.equal(recipients[GUEST].status, "not sent");
  assert.equal(recipients[OTHER].status, "delivered");
  assert.deepEqual(slow.outbound.frames, []);
  slow.outbound.bufferedAmount--;
  assert.equal(host.sendMessage(GUEST, "text", "retry"), true);
  slow.toGuest();
  assert.deepEqual(
    guest.history.map(({ text }) => text),
    ["retry"],
  );
});

test("a transport exception leaves no phantom message and permits retry", () => {
  const { host, guest } = fixture();
  const wire = connect(host, guest);
  wire.outbound.send = () => {
    throw new Error("closed during send");
  };
  assert.equal(host.sendMessage(GUEST, "text", "first"), false);
  assert.deepEqual(host.history, []);
  delete wire.outbound.send;
  assert.equal(host.sendMessage(GUEST, "text", "retry"), true);
  wire.toGuest();
  assert.equal(guest.history[0].text, "retry");
});

test("a delivery receipt at the exact deadline cannot confirm a timed-out message", () => {
  const { host, guest, advance } = fixture();
  const wire = connect(host, guest);
  host.sendMessage(GUEST, "text", "late");
  wire.toGuest();
  assert.equal(wire.inbound.frames.length, 1);
  advance(15000);
  wire.toHost();
  host.expire();
  const recipient = host.history[0].recipients[GUEST];
  assert.equal(recipient.status, "unconfirmed");
  assert.equal(guest.markRead(guest.history[0]), true);
  wire.toHost();
  assert.equal(recipient.status, "unconfirmed");
});

test("a read receipt can be retried once after congestion clears", () => {
  const { host, guest } = fixture();
  const wire = connect(host, guest);
  host.sendMessage(GUEST, "text", "read me");
  wire.toGuest();
  wire.toHost();
  const entry = guest.history[0];
  wire.inbound.bufferedAmount = 128 * 1024;
  assert.equal(guest.markRead(entry), false);
  assert.equal(entry.canReceipt, true);
  assert.deepEqual(wire.inbound.frames, []);
  wire.inbound.bufferedAmount = 0;
  assert.equal(guest.markRead(entry), true);
  assert.equal(guest.markRead(entry), false);
  wire.toHost();
  assert.equal(host.history[0].recipients[GUEST].status, "read");
});

test("replacing a channel drops queued traffic and retires old read actions", () => {
  const { host, guest } = fixture();
  const old = connect(host, guest);
  host.sendMessage(GUEST, "text", "seen");
  old.toGuest();
  host.sendMessage(GUEST, "text", "in flight");
  const replacement = connect(host, guest);
  old.toGuest();
  old.toHost();
  assert.equal(guest.history.length, 1);
  assert.equal(guest.markRead(guest.history[0]), false);
  assert.deepEqual(
    host.history.map((entry) => entry.recipients[GUEST].status),
    ["unconfirmed", "unconfirmed"],
  );
  host.sendMessage(GUEST, "text", "new");
  replacement.toGuest();
  replacement.toHost();
  assert.equal(host.history.at(-1).recipients[GUEST].status, "delivered");
  assert.deepEqual(
    guest.history.map((entry) => entry.text),
    ["seen", "new"],
  );
});

test("the inbound burst limit is per peer and restores one frame after 50 ms", () => {
  const { host, guest, other, advance } = fixture();
  const first = connect(host, guest);
  const second = connect(host, other, OTHER);
  for (let i = 0; i < 41; i++) guest.sendMessage(HOST, "text", String(i));
  first.toHost();
  assert.equal(host.history.length, 40);
  assert.equal(host.history.at(-1).text, "39");
  other.sendMessage(HOST, "text", "unaffected");
  second.toHost();
  assert.equal(host.history.at(-1).text, "unaffected");
  advance(49);
  guest.sendMessage(HOST, "text", "early");
  first.toHost();
  assert.equal(host.history.length, 41);
  advance(1);
  guest.sendMessage(HOST, "text", "ready");
  guest.sendMessage(HOST, "text", "too soon");
  first.toHost();
  assert.equal(host.history.length, 42);
  assert.equal(host.history.at(-1).text, "ready");
});

test("losing location access removes a pin while chat remains available", () => {
  const { host, guest } = fixture();
  const wire = connect(host, guest);
  wire.access.hostLocation = true;
  wire.access.guestLocation = true;
  const fix = {
    latitude: 1,
    longitude: 2,
    accuracy: 3,
    timestamp: Date.now(),
    expiresAt: null,
  };
  assert.equal(host.sendLocation(GUEST, fix), true);
  wire.toGuest();
  assert.equal(guest.locations.size, 1);
  wire.access.guestLocation = false;
  guest.expire();
  assert.equal(guest.locations.size, 0);
  assert.equal(guest.sendLocation(HOST, fix), false);
  assert.equal(guest.sendMessage(HOST, "text", "still connected"), true);
  wire.toHost();
  assert.equal(host.history[0].text, "still connected");
});

test("location frames are scoped to the peer and removed on stop or detach", () => {
  const { host, guest } = fixture();
  const wire = connect(host, guest);
  const position = {
    latitude: 12,
    longitude: 34,
    accuracy: 10,
    timestamp: Date.now(),
    expiresAt: Date.now() + 300000,
  };
  assert.deepEqual(host.locationPeers, []);
  assert.equal(host.sendLocation(GUEST, position), false);
  wire.access.hostLocation = true;
  assert.deepEqual(host.locationPeers, [GUEST]);
  assert.equal(host.sendLocation(GUEST, position), true);
  wire.toGuest();
  assert.equal(guest.locations.size, 0);
  wire.access.guestLocation = true;
  assert.equal(host.sendLocation(GUEST, position), true);
  wire.toGuest();
  assert.deepEqual(guest.locations.get(HOST), { ...position, peerId: HOST });
  assert.equal(guest.history.length, 0);
  host.stopLocation(GUEST);
  wire.toGuest();
  assert.equal(guest.locations.size, 0);
  host.sendLocation(GUEST, position);
  wire.toGuest();
  wire.access.guestLocation = false;
  guest.expire();
  assert.equal(guest.locations.size, 0);
  wire.access.guestLocation = true;
  host.sendLocation(GUEST, position);
  wire.toGuest();
  guest.detach(HOST);
  assert.equal(guest.locations.size, 0);
});

test("a group location reaches other guests only through the sender, only when allowed, and is never echoed back", () => {
  const { host, guest, other } = fixture();
  const first = connect(host, guest);
  const second = connect(host, other, OTHER);
  const position = {
    latitude: 12,
    longitude: 34,
    accuracy: 10,
    timestamp: Date.now(),
    expiresAt: Date.now() + 300000,
  };
  for (const wire of [first, second]) {
    wire.access.hostLocation = true;
    wire.access.guestLocation = true;
  }
  assert.equal(guest.sendLocation("group", position), true);
  first.toHost();
  assert.equal(host.locations.get(GUEST).peerId, GUEST);
  assert.equal(first.outbound.frames.length, 0);
  second.toGuest();
  assert.deepEqual(other.locations.get(GUEST), {
    ...position,
    peerId: HOST,
    name: "Guest",
  });
  guest.stopLocation("group");
  first.toHost();
  second.toGuest();
  assert.equal(host.locations.size, 0);
  assert.equal(other.locations.size, 0);

  second.access.hostLocation = false;
  assert.equal(guest.sendLocation("group", position), true);
  first.toHost();
  assert.equal(second.outbound.frames.length, 0);

  second.access.hostLocation = true;
  assert.equal(host.sendLocation("group", position), true);
  first.toGuest();
  second.toGuest();
  assert.equal(guest.locations.get(HOST).peerId, HOST);
  assert.equal(other.locations.get(HOST).name, undefined);
  other.detach(HOST);
  assert.equal(other.locations.size, 0);
});

test("location frames accept an audience, and an author only on group frames", () => {
  const location = {
    latitude: 1,
    longitude: 2,
    accuracy: 3,
    timestamp: 4,
    expiresAt: null,
  };
  const author = { id: OTHER, name: "Other" };
  const frame = (type, payload) =>
    encodeRoomFrame(type, payload, GENERATION, operationId());
  assert.ok(frame("location", { ...location, audience: "group" }));
  assert.ok(frame("location", { ...location, audience: "group", author }));
  assert.equal(frame("location", { ...location, author }), null);
  assert.equal(
    frame("location", { ...location, audience: "private", author }),
    null,
  );
  assert.equal(frame("location", { ...location, audience: "all" }), null);
  assert.ok(frame("location-stop", {}));
  assert.ok(frame("location-stop", { audience: "group", author }));
  assert.equal(frame("location-stop", { author }), null);
});
