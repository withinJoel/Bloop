import {
  ByteBudget,
  fileName,
  newId,
  requireValue,
} from "../transfer/FileFrame.js";
import { syncWriter } from "./SyncWriter.js";

export const BLOB_LIMIT = 32 * 1024 * 1024;
const blobBudget = new ByteBudget(BLOB_LIMIT);
const DIRECTORY = "bloop-transfers-v1";
const MAX_AGE_MS = 25 * 60 * 60 * 1000;
let promisedSpace = 0;

export async function reserveDiskSpace(storage, needed) {
  const { quota, usage } = await storage.estimate();
  requireValue(
    Number.isFinite(quota) &&
      Number.isFinite(usage) &&
      needed <= quota - usage - promisedSpace,
    "Insufficient estimated space to stage and export this file.",
  );
  promisedSpace += needed;
  return () => {
    promisedSpace -= needed;
    needed = 0;
  };
}

export async function sweepPartials(storage = navigator.storage) {
  if (!storage?.getDirectory) return;
  try {
    const root = await storage.getDirectory();
    const directory = await root.getDirectoryHandle(DIRECTORY);
    for await (const name of directory.keys()) {
      const match = /^(\d{13})-[0-9a-f]{32}$/.exec(name);
      if (match && Date.now() - Number(match[1]) > MAX_AGE_MS)
        await directory.removeEntry(name);
    }
  } catch {
    /* Storage may be disabled or the directory may not exist yet. */
  }
}

function blobSink(size) {
  requireValue(
    size <= BLOB_LIMIT,
    "This browser can stage at most 32 MiB in memory. Larger downloads need temporary browser file storage.",
  );
  const release = blobBudget.reserve(size);
  // A peer may negotiate tiny frames. Bound retained objects as well as bytes.
  const blockSize = 64 * 1024;
  const parts = [];
  let block;
  let used = 0;
  let remaining = size;
  return {
    async write(bytes) {
      requireValue(
        bytes.byteLength > 0 && bytes.byteLength <= remaining,
        "Download exceeds the offered size.",
      );
      let start = 0;
      while (start < bytes.byteLength) {
        block ??= new Uint8Array(Math.min(blockSize, remaining));
        const count = Math.min(block.length - used, bytes.byteLength - start);
        block.set(bytes.subarray(start, start + count), used);
        start += count;
        used += count;
        remaining -= count;
        if (used === block.length) {
          parts.push(new Blob([block]));
          block = undefined;
          used = 0;
        }
      }
    },
    async finish() {
      requireValue(remaining === 0, "Incomplete download.");
      remaining = -1;
      const blob = new Blob(parts, { type: "application/octet-stream" });
      parts.length = 0;
      return blob;
    },
    async dispose() {
      remaining = -1;
      block = undefined;
      parts.length = 0;
      release();
    },
  };
}

async function opfsSink(handle, remove) {
  const writer = handle.createWritable
    ? await handle.createWritable()
    : await syncWriter(handle);
  let closed = false;
  return {
    write: (bytes) => writer.write(bytes),
    async finish() {
      await writer.close();
      closed = true;
      return handle.getFile();
    },
    async dispose() {
      try {
        if (!closed) await writer.abort();
      } catch {
        /* An errored or committed stream may already be closed. */
      }
      await remove();
    },
  };
}

export async function openSink(name, size, platform = globalThis) {
  fileName(name);
  requireValue(Number.isSafeInteger(size) && size >= 0);
  const storage = platform.navigator.storage;
  if (!storage?.getDirectory || !storage.estimate) return blobSink(size);
  let root;
  try {
    root = await storage.getDirectory();
  } catch {
    return blobSink(size);
  }
  const releaseSpace = await reserveDiskSpace(storage, 2 * size);
  const entry = Date.now() + "-" + newId();
  let directory;
  let created = false;
  async function remove() {
    try {
      if (created) await directory.removeEntry(entry);
    } finally {
      releaseSpace();
    }
  }
  try {
    directory = await root.getDirectoryHandle(DIRECTORY, { create: true });
    const handle = await directory.getFileHandle(entry, { create: true });
    created = true;
    return await opfsSink(handle, remove);
  } catch (error) {
    await remove();
    if (error.name === "NotSupportedError") return blobSink(size);
    throw error;
  }
}
