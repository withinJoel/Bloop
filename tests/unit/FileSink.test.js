import test from "node:test";
import assert from "node:assert/strict";
import { BLOB_LIMIT, openSink } from "../../web/src/storage/FileSink.js";

test("quota preflight reserves concurrent OPFS staging and export space and removes partials", async () => {
  const removed = [];
  let aborted = false;
  const dir = {
    getFileHandle: async () => ({
      createWritable: async () => ({
        write: async () => {
          throw new DOMException("Storage full", "QuotaExceededError");
        },
        abort: async () => {
          aborted = true;
        },
      }),
    }),
    removeEntry: async (name) => removed.push(name),
  };
  const platform = {
    navigator: {
      storage: {
        estimate: async () => ({ quota: 100, usage: 20 }),
        getDirectory: async () => ({ getDirectoryHandle: async () => dir }),
      },
    },
  };
  await assert.rejects(openSink("x", 41, platform), /space/);
  const sink = await openSink("x", 40, platform);
  await assert.rejects(openSink("y", 1, platform), /space/);
  await assert.rejects(sink.write(new Uint8Array(40)), /Storage full/);
  await sink.dispose();
  assert.equal(aborted, true);
  assert.match(removed[0], /^\d{13}-[0-9a-f]{32}$/);
  const next = await openSink("y", 40, platform);
  await next.dispose();
});

test("Blob fallback enforces the shared 32 MiB limit before acceptance, including simultaneous saves", async () => {
  const platform = { navigator: {} };
  await assert.rejects(openSink("x", BLOB_LIMIT + 1, platform), /32 MiB/);
  const sink = await openSink("x", BLOB_LIMIT, platform);
  await assert.rejects(openSink("y", 1, platform), /capacity/);
  await sink.dispose();
  const small = await openSink("y", 1, platform);
  await small.write(new Uint8Array([7]));
  assert.equal((await small.finish()).size, 1);
  await small.dispose();
});

test("cancelling a save picker never selects a fallback", async () => {
  await assert.rejects(
    openSink("x", 10, {
      showSaveFilePicker: async () => {
        throw new DOMException("Dismissed", "AbortError");
      },
    }),
    /Dismissed/,
  );
});
