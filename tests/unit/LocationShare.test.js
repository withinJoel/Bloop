import test from "node:test";
import assert from "node:assert/strict";
import { LocationShare } from "../../web/src/session/LocationShare.js";

test("location requires explicit start and clears live watch on stop", () => {
  let success;
  let cleared;
  const positions = [];
  const geo = {
    watchPosition(callback) {
      success = callback;
      return 7;
    },
    clearWatch(id) {
      cleared = id;
    },
  };
  const share = new LocationShare({
    geolocation: geo,
    now: () => 1000,
    onPosition: (value) => positions.push(value),
    onStatus() {},
  });
  assert.equal(success, undefined);
  share.start({ live: true, duration: 300000 });
  success({
    coords: { latitude: 1, longitude: 2, accuracy: 3 },
    timestamp: 900,
  });
  assert.deepEqual(positions[0], {
    latitude: 1,
    longitude: 2,
    accuracy: 3,
    timestamp: 900,
    expiresAt: 301000,
  });
  share.stop();
  assert.equal(cleared, 7);
  success({
    coords: { latitude: 1, longitude: 2, accuracy: 3 },
    timestamp: 900,
  });
  assert.equal(positions.length, 1);
});

test("denial and expiry stop a watch and discard late positions", () => {
  let failure;
  let success;
  let now = 0;
  let cleared = 0;
  const statuses = [];
  const positions = [];
  const geo = {
    watchPosition(ok, fail) {
      success = ok;
      failure = fail;
      return 1;
    },
    clearWatch() {
      cleared++;
    },
  };
  const share = new LocationShare({
    geolocation: geo,
    now: () => now,
    onPosition: (value) => positions.push(value),
    onStatus: (value) => statuses.push(value),
  });
  share.start({ live: true, duration: 300000 });
  failure({ code: 1 });
  assert.match(statuses.at(-1), /denied/);
  share.start({ live: true, duration: 300000 });
  now = 300000;
  success({
    coords: { latitude: 1, longitude: 2, accuracy: 3 },
    timestamp: now,
  });
  assert.equal(positions.length, 0);
  assert.equal(cleared, 2);
  assert.match(statuses.at(-1), /expired/);
});

test("one-time sharing waits for permission and ignores a late result after stop", () => {
  let success;
  let calls = 0;
  const positions = [];
  const share = new LocationShare({
    geolocation: {
      getCurrentPosition(callback) {
        calls++;
        success = callback;
      },
    },
    onPosition: (value) => positions.push(value),
    onStatus() {},
  });
  assert.equal(calls, 0);
  share.start({ live: false, duration: 0 });
  assert.equal(calls, 1);
  share.stop();
  success({ coords: { latitude: 1, longitude: 2, accuracy: 3 }, timestamp: 4 });
  assert.equal(positions.length, 0);
});

test("missing location support reports an actionable status", () => {
  const statuses = [];
  const share = new LocationShare({
    geolocation: null,
    onPosition() {},
    onStatus: (message) => statuses.push(message),
  });
  assert.equal(share.start({ live: false, duration: 0 }), false);
  assert.match(statuses.at(-1), /unavailable/);
});
