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
    "This browser can hold at most 32 MiB for a download. Choose a browser with disk saving.",
  );
  const release = blobBudget.reserve(size);
  const parts = [];
  let remaining = size;
  return {
    kind: "download",
    async write(bytes) {
      requireValue(
        bytes.byteLength <= remaining,
        "Download exceeds the offered size.",
      );
      parts.push(new Blob([bytes]));
      remaining -= bytes.byteLength;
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
      parts.length = 0;
      release();
    },
  };
}

async function diskSink(handle, kind, remove = async () => {}) {
  const writer = handle.createWritable
    ? await handle.createWritable()
    : await syncWriter(handle);
  let closed = false;
  return {
    kind,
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
  name = fileName(name);
  requireValue(Number.isSafeInteger(size) && size >= 0);
  if (typeof platform.showSaveFilePicker === "function") {
    const handle = await platform.showSaveFilePicker({ suggestedName: name });
    return diskSink(handle, "selected");
  }
  const storage = platform.navigator.storage;
  if (!storage?.getDirectory || !storage.estimate) return blobSink(size);
  let root;
  try {
    root = await storage.getDirectory();
  } catch {
    return blobSink(size);
  }
  const { quota, usage } = await storage.estimate();
  const needed = 2 * size;
  requireValue(
    Number.isFinite(quota) &&
      Number.isFinite(usage) &&
      needed <= quota - usage - promisedSpace,
    "Insufficient estimated space to stage and export this file.",
  );
  promisedSpace += needed;
  const entry = Date.now() + "-" + newId();
  let directory;
  let created = false;
  let released = false;
  async function remove() {
    try {
      if (created) await directory.removeEntry(entry);
    } finally {
      if (!released) promisedSpace -= needed;
      released = true;
    }
  }
  try {
    directory = await root.getDirectoryHandle(DIRECTORY, { create: true });
    const handle = await directory.getFileHandle(entry, { create: true });
    created = true;
    return await diskSink(handle, "staged", remove);
  } catch (error) {
    await remove();
    if (error.name === "NotSupportedError") return blobSink(size);
    throw error;
  }
}
