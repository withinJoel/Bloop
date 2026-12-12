import assert from "node:assert/strict";
import { test } from "node:test";
import { CallSession } from "../../web/src/media/CallSession.js";
import {
  encodeCallFrame,
  parseCallFrame,
} from "../../web/src/media/CallProtocol.js";
import { LocalMedia } from "../../web/src/media/LocalMedia.js";
import { MediaLink, videoProfile } from "../../web/src/media/MediaLink.js";

function fakeTrack(kind) {
  return {
    kind,
    enabled: true,
    readyState: "live",
    onended: null,
    stop() {
      this.readyState = "ended";
    },
    endFromBrowser() {
      this.stop();
      this.onended?.();
    },
  };
}

function fakeStream(...tracks) {
  return {
    getTracks: () => tracks,
    getAudioTracks: () => tracks.filter(({ kind }) => kind === "audio"),
    getVideoTracks: () => tracks.filter(({ kind }) => kind === "video"),
  };
}

test("fake media permission denial and screen cancellation leave capture off", async () => {
  const denied = () =>
    Promise.reject(new DOMException("Simulated denial", "NotAllowedError"));
  const media = new LocalMedia({
    mediaDevices: { getUserMedia: denied, getDisplayMedia: denied },
    onChange() {},
  });
  await media.capture({ mic: true, camera: true });
  assert.match(media.message, /permission was denied/);
  assert.deepEqual(media.tracks, {});
  assert.equal(media.pending.size, 0);
  await media.shareScreen(true);
  assert.match(media.message, /denied or canceled/);
  assert.deepEqual(media.tracks, {});
  assert.equal(media.pending.size, 0);
});

test("fake device switch preserves mute and native screen stop releases screen audio", async () => {
  const firstMic = fakeTrack("audio");
  const secondMic = fakeTrack("audio");
  const screen = fakeTrack("video");
  const systemAudio = fakeTrack("audio");
  const constraints = [];
  const media = new LocalMedia({
    mediaDevices: {
      async getUserMedia(options) {
        constraints.push(options);
        return fakeStream(constraints.length === 1 ? firstMic : secondMic);
      },
      async getDisplayMedia(options) {
        assert.equal(options.audio, true);
        assert.equal(options.systemAudio, "include");
        return fakeStream(screen, systemAudio);
      },
    },
    onChange() {},
  });
  await media.capture({ mic: true });
  firstMic.enabled = false;
  await media.capture({ mic: true, micId: "fake-second-mic" });
  assert.deepEqual(constraints[1].audio.deviceId, { exact: "fake-second-mic" });
  assert.equal(firstMic.readyState, "ended");
  assert.equal(secondMic.enabled, false);
  await media.shareScreen(true);
  assert.equal(media.tracks.screenAudio, systemAudio);
  screen.endFromBrowser();
  assert.equal(media.tracks.screen, undefined);
  assert.equal(media.tracks.screenAudio, undefined);
  assert.equal(systemAudio.readyState, "ended");
  assert.equal(secondMic.readyState, "live");
  media.clear();
  assert.equal(secondMic.readyState, "ended");
});

test("late fake capture after teardown stops every track and cannot restore media", async () => {
  const device = Promise.withResolvers();
  const screen = fakeTrack("video");
  const audio = fakeTrack("audio");
  const media = new LocalMedia({
    mediaDevices: { getDisplayMedia: () => device.promise },
    onChange() {},
  });
  const capture = media.shareScreen(true);
  media.clear();
  device.resolve(fakeStream(screen, audio));
  await capture;
  assert.equal(screen.readyState, "ended");
  assert.equal(audio.readyState, "ended");
  assert.deepEqual(media.tracks, {});
  assert.equal(media.pending.size, 0);
});

const id = (letter) => letter.repeat(21) + "A";
class FakeCallChannel extends EventTarget {
  readyState = "open";
  bufferedAmount = 0;

  send(data) {
    queueMicrotask(() =>
      this.other.dispatchEvent(new MessageEvent("message", { data })),
    );
  }
}

function wire(a, b, generation = 2) {
  const aChannel = new FakeCallChannel();
  const bChannel = new FakeCallChannel();
  aChannel.other = bChannel;
  bChannel.other = aChannel;
  a.attach(b.peerId, { channel: aChannel, generation, allowed: () => true });
  b.attach(a.peerId, { channel: bChannel, generation, allowed: () => true });
  return aChannel;
}

function fakeMember(letter, isOwner, clock) {
  const links = [];
  const microphone = fakeTrack("audio");
  let captures = 0;
  const session = new CallSession({
    peerId: id(letter),
    isOwner,
    peerName: (peerId) => peerId[0],
    clock,
    onChange() {},
    mediaDevices: {
      async getUserMedia() {
        captures++;
        return fakeStream(microphone);
      },
    },
    createLink(options) {
      const link = {
        ...options,
        signals: [],
        receive(signal) {
          this.signals.push(signal);
        },
        sync() {},
        close() {
          this.closed = true;
        },
      };
      links.push(link);
      return link;
    },
  });
  return { session, links, microphone, captures: () => captures };
}

const flush = () => new Promise(setImmediate);

test("stalled simulated media negotiation closes on queue overflow", async (t) => {
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    "RTCPeerConnection",
  );
  let closed = 0;
  let failed = 0;
  const pending = Promise.withResolvers();
  class FakeConnection {
    close() {
      closed++;
    }
  }
  Object.defineProperty(globalThis, "RTCPeerConnection", {
    configurable: true,
    value: FakeConnection,
  });
  t.after(() => {
    if (original)
      Object.defineProperty(globalThis, "RTCPeerConnection", original);
    else delete globalThis.RTCPeerConnection;
  });
  const link = new MediaLink({
    initiator: false,
    live: () => true,
    getTurn: () => pending.promise,
    failed: () => failed++,
    change() {},
  });
  t.after(() => link.close());
  await flush();
  for (let i = 0; i < 70; i++) link.receive({ type: "state", slots: [] });
  pending.resolve();
  await flush();
  assert.equal(closed, 1);
  assert.equal(failed, 1);
});

test("a delayed timer cannot reopen an expired call or start fake capture", async (t) => {
  let now = 0;
  const caller = fakeMember("A", true, () => now);
  const guest = fakeMember("B", false, () => now);
  t.after(() => [caller, guest].forEach(({ session }) => session.close()));
  wire(caller.session, guest.session);
  caller.session.start([guest.session.peerId], "voice", { muted: true });
  await flush();
  assert.ok(guest.session.incoming);
  now += 45000;
  guest.session.accept();
  await flush();
  assert.equal(guest.captures(), 0);
  assert.equal(guest.session.incoming, undefined);
  assert.equal(caller.links.length, 0);

  caller.session.start([guest.session.peerId], "voice");
  await flush();
  guest.session.accept({ muted: true });
  now += 45000;
  await flush();
  assert.equal(caller.links.length, 0);
  assert.equal(caller.microphone.readyState, "ended");
});

test("fake call media attaches after invitation consent and stops on rejection or authorization loss", async (t) => {
  let now = 1000;
  const caller = fakeMember("A", false, () => now);
  const owner = fakeMember("B", true, () => now);
  t.after(() => [caller, owner].forEach(({ session }) => session.close()));
  const channel = wire(caller.session, owner.session);
  caller.session.start([owner.session.peerId], "voice", { muted: true });
  await flush();
  assert.equal(owner.session.incoming.mode, "voice");
  assert.equal(owner.captures(), 0);
  assert.equal(owner.links.length, 0);
  owner.session.reject();
  await flush();
  assert.equal(caller.session.active, false);
  assert.equal(owner.captures(), 0);

  now += 5000;
  caller.session.start([owner.session.peerId], "voice", { muted: true });
  await flush();
  owner.session.accept();
  await flush();
  assert.equal(caller.links.length, 1);
  assert.equal(owner.links.length, 1);
  assert.equal(owner.captures(), 1);
  owner.session.toggleMic();
  assert.equal(owner.microphone.enabled, false);
  owner.session.toggleMic();
  assert.equal(owner.microphone.enabled, true);
  channel.readyState = "closed";
  owner.session.detach(caller.session.peerId);
  assert.equal(owner.microphone.readyState, "ended");
  assert.equal(owner.links[0].closed, true);
  assert.equal(owner.session.active, false);
});

test("fake mesh uses three links per device and forwards SDP-slot state only between accepted participants", async (t) => {
  const host = fakeMember("A", true);
  const guests = ["B", "C", "D", "E"].map((letter) =>
    fakeMember(letter, false),
  );
  t.after(() => [host, ...guests].forEach(({ session }) => session.close()));
  guests.forEach(({ session }) => wire(host.session, session));
  host.session.start(
    guests.map(({ session }) => session.peerId),
    "voice",
    { muted: true },
  );
  assert.equal(host.session.active, false);
  const invited = guests.slice(0, 3);
  host.session.start(
    invited.map(({ session }) => session.peerId),
    "voice",
    { muted: true },
  );
  await flush();
  assert.ok(invited.every(({ session }) => session.incoming.group));
  assert.equal(guests[3].session.incoming, undefined);
  invited.forEach(({ session }) => session.accept({ muted: true }));
  await flush();
  for (const { session } of [host, ...invited])
    assert.equal(session.participants.size, 3);
  const [first, second, third] = invited.map(({ session }) => session);
  const signal = { type: "state", slots: ["screen"] };
  first.participants.get(second.peerId).link.send(signal);
  await flush();
  assert.deepEqual(second.participants.get(first.peerId).link.signals, [
    signal,
  ]);
  assert.deepEqual(third.participants.get(first.peerId).link.signals, []);
  first.end();
  await flush();
  assert.equal(host.session.participants.size, 2);
  assert.equal(second.participants.has(first.peerId), false);
  assert.equal(third.participants.has(first.peerId), false);
  host.session.end();
  await flush();
  assert.equal(second.active, false);
  assert.equal(third.active, false);
});

test("a pending group invitation cannot keep screen capture alive alone", async (t) => {
  const host = fakeMember("A", true);
  const first = fakeMember("B", false);
  const waiting = fakeMember("C", false);
  t.after(() =>
    [host, first, waiting].forEach(({ session }) => session.close()),
  );
  wire(host.session, first.session);
  wire(host.session, waiting.session);
  host.session.start([first.session.peerId, waiting.session.peerId], "voice", {
    muted: true,
  });
  await flush();
  first.session.accept({ muted: true });
  await flush();
  const screen = fakeTrack("video");
  const audio = fakeTrack("audio");
  host.session.local.mediaDevices.getDisplayMedia = async () =>
    fakeStream(screen, audio);
  await host.session.local.shareScreen(true);
  assert.equal(screen.readyState, "live");
  first.session.end();
  await flush();
  assert.deepEqual(host.session.waiting, [waiting.session.peerId]);
  assert.equal(screen.readyState, "ended");
  assert.equal(audio.readyState, "ended");
});

test("fake one-to-one consent cannot be expanded by a group introduction", async (t) => {
  const host = fakeMember("A", true);
  const guest = fakeMember("B", false);
  t.after(() => [host, guest].forEach(({ session }) => session.close()));
  const hostChannel = wire(host.session, guest.session);
  let callId;
  hostChannel.other.addEventListener("message", ({ data }) => {
    const frame = parseCallFrame(data, 2);
    if (frame?.type === "invite") callId = frame.callId;
  });
  host.session.start([guest.session.peerId], "voice", { muted: true });
  await flush();
  guest.session.accept({ muted: true });
  await flush();
  hostChannel.send(
    encodeCallFrame({
      v: 1,
      generation: 2,
      callId,
      type: "link",
      payload: { memberId: id("C"), name: "Unexpected participant" },
    }),
  );
  await flush();
  assert.equal(guest.session.participants.size, 1);
  assert.equal(guest.links.length, 1);
});

test("fake group link expires when revocation and lease replies cannot reach a guest", async (t) => {
  let now = 1000;
  const clock = () => now;
  const host = fakeMember("A", true, clock);
  const first = fakeMember("B", false, clock);
  const other = fakeMember("C", false, clock);
  t.after(() => [host, first, other].forEach(({ session }) => session.close()));
  const firstChannel = wire(host.session, first.session);
  wire(host.session, other.session);

  host.session.start([first.session.peerId, other.session.peerId], "voice", {
    muted: true,
  });
  await flush();
  first.session.accept({ muted: true });
  other.session.accept({ muted: true });
  await flush();
  const { link, deadline } = first.session.participants.get(
    other.session.peerId,
  );
  now += 4000;
  first.session.expire();
  await flush();
  assert.ok(
    first.session.participants.get(other.session.peerId).deadline > deadline,
  );

  firstChannel.bufferedAmount = 128 * 1024;
  host.session.detach(other.session.peerId);
  now += 12001;
  first.session.expire();
  assert.equal(link.closed, true);
  assert.equal(first.session.participants.has(other.session.peerId), false);
  assert.equal(first.session.participants.has(host.session.peerId), true);
});

test("media wire caps frames, verifies generation and rejects unrecognized media slots", () => {
  const frame = {
    v: 1,
    callId: id("A"),
    generation: 2,
    type: "rtc",
    payload: {
      memberId: id("B"),
      signal: { type: "state", slots: ["camera"] },
    },
  };
  assert.deepEqual(parseCallFrame(encodeCallFrame(frame), 2), frame);
  assert.equal(parseCallFrame(encodeCallFrame(frame), 3), null);
  assert.equal(encodeCallFrame(frame, 16), null);
  frame.payload.signal.slots = ["desktopControl"];
  assert.equal(parseCallFrame(encodeCallFrame(frame), 2), null);
});

test("simulated low capacity, high latency and additional peers reduce video budgets", () => {
  const good = { available: 2100000, rtt: 60 };
  const baseline = videoProfile(good, 1, true, false);
  assert.ok(videoProfile(good, 3, true, false).camera < baseline.camera);
  assert.ok(
    videoProfile({ available: 300000, rtt: 60 }, 1, true, false).camera <
      baseline.camera,
  );
  assert.ok(
    videoProfile({ ...good, rtt: 700 }, 1, false, true).screen <
      baseline.screen,
  );
});
