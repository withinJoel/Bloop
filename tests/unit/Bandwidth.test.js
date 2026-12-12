import assert from "node:assert/strict";
import test from "node:test";
import {
  BandwidthSample,
  frameDelay,
} from "../../web/src/session/Bandwidth.js";
import { verifyCheckpoint } from "../../web/src/storage/RecoveryFile.js";
import { ReadScheduler } from "../../web/src/transfer/ReadScheduler.js";

function reports(bytesSent, timestamp) {
  return new Map([
    ["transport", { type: "transport", selectedCandidatePairId: "path" }],
    ["other", { type: "candidate-pair", availableOutgoingBitrate: 10 }],
    [
      "path",
      {
        type: "candidate-pair",
        availableOutgoingBitrate: 800000,
        currentRoundTripTime: 0.05,
      },
    ],
    ["audio", { id: "audio", type: "outbound-rtp", bytesSent, timestamp }],
  ]);
}

test("simulated selected-pair and RTP counters reserve uplink for media across peers", () => {
  const meter = new BandwidthSample();
  const idle = meter.measure(reports(200, 0), false);
  assert.equal(idle.media, null);
  assert.equal(idle.rtt, 50);
  assert.equal(frameDelay(1000, [idle], 1), 10);
  const active = meter.measure(reports(50200, 1000), true);
  assert.equal(active.media, 400000);
  assert.equal(frameDelay(1000, [idle, active], 2), 16000 / 300);
  const reset = meter.measure(reports(0, 2000), false);
  assert.equal(reset.media, null);
  const unknown = meter.measure(new Map(), true);
  assert.equal(unknown.available, null);
  assert.equal(frameDelay(1000, [unknown], 1), 250);
  assert.equal(frameDelay(1000, [], 1), 0);
  const slow = { ...idle, available: 1000 };
  assert.equal(frameDelay(1000, [slow, idle], 2, slow), 8000);
  assert.equal(frameDelay(1000, [slow, idle], 2, idle), 20);
});

test("a stalled reader cannot grow the FIFO beyond its admission bound", async () => {
  const scheduler = new ReadScheduler(1);
  const gate = Promise.withResolvers();
  const first = scheduler.read(() => gate.promise);
  const order = [];
  const queued = Array.from({ length: 20 }, (_, i) =>
    scheduler.read(() => order.push(i)),
  );
  await assert.rejects(
    scheduler.read(() => {}),
    /queue is full/,
  );
  gate.resolve();
  await Promise.all([first, ...queued]);
  assert.deepEqual(
    order,
    Array.from({ length: 20 }, (_, i) => i),
  );
});

test("invalid, mismatched or expired recovery records cannot seed a transfer", () => {
  const id = "a".repeat(32);
  const identity = "b".repeat(64);
  const record = {
    id,
    identity,
    size: 20,
    offset: 10,
    prefix: "c".repeat(64),
    expiresAt: Date.now() + 60000,
  };
  verifyCheckpoint(record, id, identity, 20);
  for (const change of [
    { offset: 21 },
    { offset: -1 },
    { offset: 0.5 },
    { size: 30 },
    { expiresAt: 0 },
    { prefix: "corrupt" },
    { identity: "d".repeat(64) },
    { id: "../file" },
  ]) {
    assert.throws(() =>
      verifyCheckpoint({ ...record, ...change }, id, identity, 20),
    );
  }
});
