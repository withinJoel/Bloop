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

function watchFixture(t, onWatch) {
  const watches = [];
  const cleared = [];
  const positions = [];
  const statuses = [];
  const share = new LocationShare({
    geolocation: {
      watchPosition(success, failure) {
        const id = watches.length;
        watches.push({ success, failure });
        onWatch?.(failure);
        return id;
      },
      clearWatch: (id) => cleared.push(id),
    },
    now: () => 1000,
    onPosition: (value) => positions.push(value),
    onStatus: (message) => statuses.push(message),
  });
  t.after(() => share.stop());
  const start = (duration = 300000) => share.start({ live: true, duration });
  return { share, start, watches, cleared, positions, statuses };
}

const validPosition = {
  coords: { latitude: -90, longitude: 180, accuracy: 0 },
  timestamp: 900,
};

for (const [field, value] of [
  ["latitude", -90.001],
  ["longitude", 180.001],
  ["accuracy", -1],
  ["latitude", NaN],
  ["longitude", Infinity],
  ["accuracy", "5"],
  ["timestamp", NaN],
]) {
  test(`invalid location ${field} (${value}) ends sharing without publishing`, (t) => {
    const { start, watches, cleared, positions, statuses } = watchFixture(t);
    start();
    const invalid = structuredClone(validPosition);
    if (field === "timestamp") invalid.timestamp = value;
    else invalid.coords[field] = value;
    watches[0].success(invalid);
    watches[0].success(validPosition);
    assert.deepEqual(cleared, [0]);
    assert.deepEqual(positions, []);
    assert.match(statuses.at(-1), /invalid location/);
  });
}

test("restarting a watch ignores old fixes and errors and uses the new deadline", (t) => {
  const { start, watches, cleared, positions, share } = watchFixture(t);
  start();
  start(900000);
  watches[0].success(validPosition);
  watches[0].failure({ code: 1 });
  assert.deepEqual(positions, []);
  assert.deepEqual(cleared, [0]);
  watches[1].success(validPosition);
  assert.deepEqual(positions, [
    { ...validPosition.coords, timestamp: 900, expiresAt: 901000 },
  ]);
  share.stop();
  share.stop();
  assert.deepEqual(cleared, [0, 1]);
});

test("a synchronous denial clears the watch even before its ID is returned", (t) => {
  const { start, statuses, cleared, share } = watchFixture(t, (deny) =>
    deny({ code: 1 }),
  );
  start();
  assert.equal(share.active, false);
  assert.deepEqual(cleared, [0]);
  assert.match(statuses.at(-1), /denied/);
});

test("unsupported duration stops the previous watch without opening another", (t) => {
  const { start, watches, cleared, positions } = watchFixture(t);
  start();
  assert.equal(start(-1), false);
  assert.equal(watches.length, 1);
  assert.deepEqual(cleared, [0]);
  watches[0].success(validPosition);
  assert.deepEqual(positions, []);
});

test("a live watch expires on time even without a GPS fix", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { start, cleared, statuses } = watchFixture(t);
  start(3600000);
  t.mock.timers.tick(3599999);
  assert.deepEqual(cleared, []);
  t.mock.timers.tick(1);
  assert.deepEqual(cleared, [0]);
  assert.match(statuses.at(-1), /expired/);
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
