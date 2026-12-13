import assert from "node:assert/strict";
import test from "node:test";
import { ReadScheduler } from "../../web/src/transfer/ReadScheduler.js";

test("four reads run while twenty wait in order and overflow never starts", async () => {
  const scheduler = new ReadScheduler();
  const gate = Promise.withResolvers();
  const started = [];
  const reads = Array.from({ length: 24 }, (_, index) =>
    scheduler.read(async () => {
      started.push(index);
      await gate.promise;
      return index;
    }),
  );
  const overflow = scheduler.read(() => started.push(24));
  gate.resolve();
  assert.deepEqual(started, [0, 1, 2, 3]);
  await assert.rejects(overflow, /queue is full/);
  const expected = Array.from({ length: 24 }, (_, index) => index);
  assert.deepEqual(await Promise.all(reads), expected);
  assert.deepEqual(started, expected);
  assert.equal(await scheduler.read(() => "next"), "next");
});

test("rejected and throwing reads both release the next waiting reader", async () => {
  const scheduler = new ReadScheduler(1);
  const gate = Promise.withResolvers();
  const first = scheduler.read(() => gate.promise);
  const second = scheduler.read(() => {
    throw new Error("File removed");
  });
  const third = scheduler.read(() => "readable");
  gate.reject(new Error("Read interrupted"));
  await Promise.all([
    assert.rejects(first, /Read interrupted/),
    assert.rejects(second, /File removed/),
  ]);
  assert.equal(await third, "readable");
});
