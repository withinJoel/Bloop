import { newId, requireValue, validId } from "../transfer/FileFrame.js";
import { syncWriter } from "./SyncWriter.js";
import { reserveDiskSpace } from "./FileSink.js";

const DATABASE = "bloop-recovery";
const STORE = "checkpoints";
const EMPTY =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const DIGEST = /^[a-f0-9]{64}$/;
let database;
let sweepTimer;
let nextSweep = Infinity;

function sweepAt(expiresAt) {
  if (expiresAt >= nextSweep) return;
  nextSweep = expiresAt;
  clearTimeout(sweepTimer);
  sweepTimer = setTimeout(
    () => {
      nextSweep = Infinity;
      void sweepRecovery().catch(() => {});
    },
    Math.max(0, expiresAt - Date.now()),
  );
}

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result
        .createObjectStore(STORE, { keyPath: "id" })
        .createIndex("identity", "identity");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = undefined;
    throw error;
  });
  return database;
}

async function transaction(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      STORE,
      mode,
      mode === "readwrite" ? { durability: "strict" } : undefined,
    );
    const request = operation(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () =>
      reject(tx.error ?? new Error("Checkpoint storage unavailable."));
  });
}

function directory() {
  return navigator.storage
    .getDirectory()
    .then((root) => root.getDirectoryHandle(DATABASE, { create: true }));
}

export function verifyCheckpoint(row, id, identity, size) {
  requireValue(
    row &&
      validId(id) &&
      row.id === id &&
      typeof identity === "string" &&
      DIGEST.test(identity) &&
      row.identity === identity &&
      row.size === size &&
      Number.isSafeInteger(size) &&
      size >= 0 &&
      Number.isSafeInteger(row.offset) &&
      row.offset >= 0 &&
      row.offset <= size &&
      typeof row.prefix === "string" &&
      DIGEST.test(row.prefix) &&
      Number.isSafeInteger(row.expiresAt) &&
      row.expiresAt > Date.now(),
    "The recovery checkpoint is invalid or expired. Accept a new transfer to restart.",
  );
}

async function remove(id) {
  requireValue(validId(id));
  const dir = await directory();
  try {
    await dir.removeEntry(id);
  } catch (error) {
    if (error.name !== "NotFoundError") throw error;
  }
  await transaction("readwrite", (store) => store.delete(id));
}

// Keep a single tab responsible for verifying, writing and removing each partial.
async function lock(id) {
  const acquired = Promise.withResolvers();
  const held = Promise.withResolvers();
  void navigator.locks
    .request(DATABASE + id, { ifAvailable: true }, async (lock) => {
      acquired.resolve(lock ? held.resolve : null);
      if (lock) await held.promise;
    })
    .catch(acquired.reject);
  return acquired.promise;
}

export async function discardPartial(id) {
  if (!validId(id)) return;
  const unlock = await lock(id);
  if (unlock) {
    try {
      await remove(id);
    } finally {
      unlock();
    }
  }
}

export function forgetRecovery(recovery, direction) {
  const saved = recovery[direction];
  delete recovery[direction];
  if (saved?.partialId) {
    recovery.ready = Promise.resolve(recovery.ready)
      .then(() => discardPartial(saved.partialId))
      .catch(() => {});
  }
  return saved;
}

export async function countRecovery() {
  if (
    !globalThis.indexedDB ||
    !navigator.storage?.getDirectory ||
    !navigator.locks
  )
    return 0;
  return transaction("readonly", (store) => store.count());
}

export async function sweepRecovery(clear = false) {
  if (
    !globalThis.indexedDB ||
    !navigator.storage?.getDirectory ||
    !navigator.locks
  )
    return 0;
  const dir = await directory();
  let removed = 0;
  // Each file is preceded by its IndexedDB record. Include records whose file
  // was never created or was already removed when the browser stopped.
  let after;
  for (;;) {
    const ids = await transaction("readonly", (store) =>
      store.getAllKeys(
        after === undefined ? undefined : IDBKeyRange.lowerBound(after, true),
        64,
      ),
    );
    if (!ids.length) break;
    after = ids.at(-1);
    for (const id of ids) {
      if (!validId(id)) {
        await transaction("readwrite", (store) => store.delete(id));
        continue;
      }
      const unlock = await lock(id);
      if (!unlock) continue;
      try {
        const row = await transaction("readonly", (store) => store.get(id));
        if (!row) continue;
        if (
          clear ||
          !Number.isSafeInteger(row.expiresAt) ||
          row.expiresAt <= Date.now()
        ) {
          await remove(id);
          removed++;
        } else sweepAt(row.expiresAt);
      } finally {
        unlock();
      }
    }
  }
  for await (const id of dir.keys()) {
    if (!validId(id)) continue;
    const unlock = await lock(id);
    if (!unlock) continue;
    try {
      if (!(await transaction("readonly", (store) => store.getKey(id))))
        await dir.removeEntry(id);
    } finally {
      unlock();
    }
  }
  return removed;
}

export async function openRecoveryFile({
  id,
  identity,
  size,
  expiresAt,
  worker,
  active,
  keepOnInterrupt,
}) {
  requireValue(
    globalThis.indexedDB && navigator.storage?.getDirectory && navigator.locks,
    "Recovery storage is unavailable. Request the file again and use a normal download.",
  );
  // A manual acceptance may reuse an explicitly retained, unlocked local partial.
  const matches = id
    ? []
    : await transaction("readonly", (store) =>
        store.index("identity").getAll(identity, 10),
      );
  let unlock;
  if (!id) {
    for (const row of matches) {
      if (row.expiresAt <= Date.now() || row.size !== size || !validId(row.id))
        continue;
      unlock = await lock(row.id);
      if (unlock) {
        id = row.id;
        break;
      }
    }
  }
  const existing = Boolean(id);
  id ??= newId();
  unlock ??= await lock(id);
  requireValue(unlock, "Another tab is using this partial file.");
  let writer;
  let releaseSpace;
  let closed = false;
  function requireLive() {
    requireValue(
      !closed && active() && Date.now() < expiresAt,
      "File access expired.",
    );
  }
  async function release(keep) {
    if (closed) return;
    closed = true;
    try {
      try {
        await writer?.close();
      } finally {
        if (!keep) await remove(id);
        else sweepAt(expiresAt);
      }
    } finally {
      releaseSpace?.();
      unlock();
    }
  }
  try {
    const row = existing
      ? await transaction("readonly", (store) => store.get(id))
      : { id, identity, size, expiresAt, offset: 0, prefix: EMPTY };
    verifyCheckpoint(row, id, identity, size);
    row.expiresAt = Math.min(row.expiresAt, expiresAt);
    expiresAt = row.expiresAt;
    requireLive();
    releaseSpace = await reserveDiskSpace(
      navigator.storage,
      2 * size - row.offset,
    );
    // Record ownership before creating bytes so a crash can be swept.
    requireLive();
    await transaction("readwrite", (store) => store.put(row));
    const handle = await (
      await directory()
    ).getFileHandle(id, { create: !existing });
    const partial = await handle.getFile();
    requireValue(
      partial.size >= row.offset &&
        (await worker.run({
          type: "seed",
          file: partial,
          length: row.offset,
        })) === row.prefix,
      "The saved bytes failed their prefix check. Request the file again to restart.",
    );
    requireLive();
    writer = await syncWriter(handle, row.offset);
    requireLive();
    return {
      id,
      expiresAt,
      offset: row.offset,
      prefix: row.prefix,
      write(bytes) {
        requireLive();
        return writer.write(bytes);
      },
      async checkpoint(offset, prefix) {
        await writer.flush();
        requireLive();
        await transaction("readwrite", (store) =>
          store.put({ ...row, offset, prefix }),
        );
      },
      async finish() {
        requireLive();
        await writer.close();
        writer = undefined;
        const file = await handle.getFile();
        requireLive();
        return file;
      },
      suspend: () => release(true),
      dispose: () => release(false),
    };
  } catch (error) {
    await release(Boolean(keepOnInterrupt?.()));
    throw error;
  }
}
