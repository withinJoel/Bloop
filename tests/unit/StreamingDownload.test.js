import assert from "node:assert/strict";
import test from "node:test";
import { makeDownloadStream } from "../../web/src/storage/StreamingDownload.js";

test("download streaming follows consumer demand and holds back the last chunk", async () => {
  const sink = makeDownloadStream(4);
  const reader = sink.readable.getReader();
  let firstWritten = false;
  const incoming = new Uint8Array([1, 2]);
  const first = sink.write(incoming).then(() => {
    firstWritten = true;
  });
  incoming.fill(0);
  await Promise.resolve();
  assert.equal(firstWritten, false);
  assert.deepEqual(await reader.read(), {
    done: false,
    value: new Uint8Array([1, 2]),
  });
  await first;

  await sink.write(new Uint8Array([3, 4]));
  let lastRead = false;
  const last = reader.read().then((chunk) => {
    lastRead = true;
    return chunk;
  });
  await Promise.resolve();
  assert.equal(lastRead, false);
  const finish = sink.finish();
  assert.deepEqual(await last, { done: false, value: new Uint8Array([3, 4]) });
  await finish;
  assert.equal((await reader.read()).done, true);
  await sink.dispose();
});

test("an interrupted stream errors the download and releases a blocked write", async () => {
  const sink = makeDownloadStream(4);
  const reader = sink.readable.getReader();
  const write = assert.rejects(
    sink.write(new Uint8Array([1, 2])),
    /interrupted/,
  );
  await sink.dispose();
  await write;
  await assert.rejects(reader.read(), /interrupted/);
});
