import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { TransferPair } from "../../web/src/transfer/TransferPair.js";
import { makeDownloadStream } from "../../web/src/storage/StreamingDownload.js";
import { createHashTask } from "../../web/src/workers/FileHash.js";
import {
  ByteBudget,
  CHUNK_BYTES,
  HEADER_BYTES,
  HIGH_WATER,
  LOW_WATER,
  QUEUE_BYTES,
  WINDOW_BYTES,
} from "../../web/src/transfer/FileFrame.js";

async function until(check) {
  const untilTime = performance.now() + 4000;
  while (!check()) {
    assert.ok(
      performance.now() < untilTime,
      "Timed out waiting for simulated transfer state",
    );
    await sleep(5);
  }
}

// Simulated RTC data channels and staging keep corruption and backpressure deterministic.
class Channel extends EventTarget {
  readyState = "open";
  bufferedAmount = 0;
  count = 0;
  bytes = 0;
  peak = 0;
  send(data) {
    this.count++;
    if (data instanceof ArrayBuffer) {
      this.bytes += data.byteLength - HEADER_BYTES;
      this.peak = Math.max(this.peak, this.bufferedAmount + data.byteLength);
    }
    const messages = this.map ? this.map(data) : [data];
    for (const item of messages)
      queueMicrotask(() =>
        this.peer.dispatchEvent(new MessageEvent("message", { data: item })),
      );
  }
}
function channels() {
  const left = new Channel(),
    right = new Channel();
  left.peer = right;
  right.peer = left;
  return [left, right];
}

function setup(t, options = {}) {
  const control = channels(),
    file = channels();
  const states = [{}, {}];
  const catalogs = [[], []];
  const downloads = [];
  const parts = [];
  const storage = {
    writes: 0,
    disposed: false,
    async write(bytes) {
      await options.beforeWrite?.();
      this.writes++;
      parts.push(bytes.slice());
    },
    async finish() {
      return new Blob(parts);
    },
    async dispose() {
      this.disposed = true;
    },
  };
  const queue = options.queue ?? new ByteBudget(QUEUE_BYTES);
  const peers = [0, 1].map(
    (i) =>
      new TransferPair({
        control: control[i],
        file: file[i],
        generation: 1,
        maxMessageSize: options.limit ?? 65536,
        allowed: (direction) => options.allowed?.(i, direction) ?? true,
        createHash: () => ({ run: createHashTask(), close() {} }),
        openStreamingSink: options.openStreamingSink,
        openRecovery: options.openRecovery,
        openStagingSink: async () => storage,
        requestDownload: (blob, name, release) => {
          options.beforeDownload?.();
          downloads.push({ blob, name });
          release();
        },
        onChange: (dir, value) => {
          states[i][dir] = value;
        },
        onFiles: (files) => {
          catalogs[i] = files;
        },
        queue,
        createPreview: options.createPreview,
        createThumbnail: options.createThumbnail,
        onThumbnail: options.onThumbnail,
      }),
  );
  t.after(() => {
    for (const channel of file) channel.readyState = "closed";
    for (const peer of peers) peer.close();
  });
  async function offer(size) {
    peers[0].offer(new File([new Uint8Array(size)], "sample.bin"));
    await until(() => states[1].receive?.state === "offered");
  }
  return {
    control,
    file,
    states,
    catalogs,
    storage,
    peers,
    queue,
    offer,
    downloads,
  };
}

for (const size of [0, 1, 2 * CHUNK_BYTES + 73]) {
  test(
    "requests an automatic browser download for " + size + " bytes",
    async (t) => {
      const { peers, states, file, control, offer, queue, downloads } = setup(
        t,
        {
          limit: 1200,
        },
      );
      let receipt;
      control[1].map = (data) => {
        if (JSON.parse(data).type !== "downloadRequested") return [data];
        receipt = data;
        return [];
      };
      await offer(size);
      assert.equal(file[0].count, 0);
      assert.equal(downloads.length, 0);
      await peers[1].accept();
      await until(() => receipt);
      assert.equal(states[0].send.state, "receipt");
      assert.equal(states[1].receive.state, "downloadRequested");
      assert.equal(downloads.length, 1);
      assert.equal(downloads[0].name, "sample.bin");
      assert.equal(downloads[0].blob.size, size);
      assert.equal(file[0].bytes, size);
      assert.ok(file[0].peak <= 1200);
      assert.equal(file[0].count, Math.ceil(size / (1200 - HEADER_BYTES)));
      control[0].dispatchEvent(new MessageEvent("message", { data: receipt }));
      assert.equal(states[0].send.state, "downloadRequested");
      await until(() => queue.used === 0);
    },
  );
}

test("a multi-frame binary download matches the original bytes and independent SHA-256", async (t) => {
  const { peers, states, downloads, queue, file } = setup(t, { limit: 1200 });
  const bytes = Uint8Array.from({ length: 8193 }, (_, i) => i % 251);
  const digest = createHash("sha256").update(bytes).digest("hex");
  peers[0].offer(new File([bytes], "pattern.bin"));
  await until(() => states[1].receive?.state === "offered");
  await peers[1].accept();
  await until(() => states[0].send.state === "downloadRequested");
  assert.ok(file[0].count > 1);
  assert.equal(downloads.length, 1);
  assert.deepEqual(
    new Uint8Array(await downloads[0].blob.arrayBuffer()),
    bytes,
  );
  assert.equal(states[0].send.digest, digest);
  assert.equal(states[1].receive.digest, digest);
  await until(() => queue.used === 0);
});

for (const field of ["size", "sha256"]) {
  test(`a receipt with the wrong ${field} cannot confirm a download`, async (t) => {
    const { peers, control, states, offer, downloads, queue } = setup(t);
    control[1].map = (raw) => {
      const message = JSON.parse(raw);
      if (message.type !== "downloadRequested") return [raw];
      if (field === "size") message.payload.size++;
      else message.payload.sha256 = "0".repeat(64);
      return [JSON.stringify(message)];
    };
    await offer(17);
    await peers[1].accept();
    await until(() => states[0].send.state === "failed");
    assert.equal(states[0].send.digest, undefined);
    assert.equal(states[1].receive.state, "downloadRequested");
    assert.equal(downloads.length, 1);
    await until(() => queue.used === 0);
  });
}

test("a failed second write stops queued writes and releases staging without an ACK", async (t) => {
  let attempts = 0;
  const { peers, states, storage, offer, downloads, control, queue } = setup(
    t,
    {
      beforeWrite() {
        if (++attempts === 2) throw new Error("Storage full");
      },
    },
  );
  const replies = [];
  control[1].map = (raw) => {
    replies.push(JSON.parse(raw).type);
    return [raw];
  };
  await offer(3 * CHUNK_BYTES);
  await peers[1].accept();
  await until(() => states[0].send.state === "failed");
  await until(() => storage.disposed && queue.used === 0);
  assert.equal(states[1].receive.state, "failed");
  assert.match(states[1].receive.message, /Storage full/);
  assert.equal(attempts, 2);
  assert.equal(storage.writes, 1);
  assert.equal(states[0].send.written, 0);
  assert.deepEqual(replies, ["accept", "failure"]);
  assert.equal(downloads.length, 0);
});

for (const kind of ["corrupt", "duplicate", "offset"]) {
  test(
    "simulated " + kind + " frame prevents an automatic download",
    async (t) => {
      const { peers, states, storage, offer, file, downloads, queue } =
        setup(t);
      file[0].map = (data) => {
        if (kind === "corrupt") new Uint8Array(data)[HEADER_BYTES] ^= 1;
        if (kind === "offset") new DataView(data).setBigUint64(17, 1n);
        return kind === "duplicate" ? [data, data.slice(0)] : [data];
      };
      await offer(1);
      await peers[1].accept();
      await until(() => states[1].receive.state === "failed");
      if (kind === "corrupt")
        assert.match(states[1].receive.message, /failed its SHA-256 check/);
      assert.ok(storage.writes <= 1);
      if (kind === "offset") assert.equal(storage.writes, 0);
      assert.equal(downloads.length, 0);
      await until(() => storage.disposed && queue.used === 0);
      assert.notEqual(states[0].send.state, "downloadRequested");
    },
  );
}

test("SHA-256 failure interrupts a direct download before its final byte", async (t) => {
  const size = CHUNK_BYTES + 1;
  const sink = makeDownloadStream(size);
  const { peers, states, file, offer, downloads, queue } = setup(t, {
    openStreamingSink: async () => sink,
  });
  file[0].map = (data) => {
    if (data.byteLength === HEADER_BYTES + 1)
      new Uint8Array(data)[HEADER_BYTES] ^= 1;
    return [data];
  };
  let browserBytes = 0;
  const rejected = assert.rejects(async () => {
    for await (const chunk of sink.readable) browserBytes += chunk.length;
  }, /Download interrupted/);
  await offer(size);
  await peers[1].accept();
  await until(() => states[1].receive.state === "failed");
  await rejected;
  assert.equal(file[0].bytes, size);
  assert.equal(browserBytes, CHUNK_BYTES);
  assert.match(states[1].receive.message, /failed its SHA-256 check/);
  assert.equal(downloads.length, 0);
  assert.notEqual(states[0].send.state, "downloadRequested");
  await until(() => queue.used === 0);
});

test("a blocked write withholds ACKs, bounds queued payload, and cancellation prevents late writes or receipts", async (t) => {
  const gate = Promise.withResolvers();
  let entered = false;
  const { offer, states, peers, file, queue, storage, control, downloads } =
    setup(t, {
      beforeWrite: () => {
        entered = true;
        return gate.promise;
      },
    });
  const replies = [];
  control[1].map = (raw) => {
    replies.push(JSON.parse(raw).type);
    return [raw];
  };
  await offer(2 * WINDOW_BYTES);
  await peers[1].accept();
  await until(() => entered && file[0].bytes >= WINDOW_BYTES - CHUNK_BYTES);
  assert.ok(file[0].bytes <= WINDOW_BYTES);
  assert.equal(states[0].send.written, 0);
  assert.equal(replies.includes("ack"), false);
  assert.ok(queue.used > 0 && queue.used <= QUEUE_BYTES);
  peers[1].cancel("receive");
  gate.resolve();
  await until(() => states[0].send.state === "cancelled" && queue.used === 0);
  assert.equal(storage.disposed, true);
  assert.equal(storage.writes, 1);
  assert.equal(replies.includes("downloadRequested"), false);
  assert.equal(downloads.length, 0);
  assert.equal(replies.includes("ack"), false);
});

test("pause while the final write is pending can resume and grant the last ACK", async (t) => {
  const gate = Promise.withResolvers();
  let entered = false;
  const { offer, states, peers, storage } = setup(t, {
    beforeWrite: () => {
      entered = true;
      return gate.promise;
    },
  });
  await offer(1);
  await peers[1].accept();
  await until(() => entered);
  peers[1].pause("receive");
  gate.resolve();
  await until(
    () => storage.writes === 1 && peers[1].tasks.receive.written === 1,
  );
  assert.equal(states[0].send.written, 0);
  peers[1].pause("receive");
  await until(() => states[0].send.state === "downloadRequested");
});

test("window ACKs have their own budget while other controls remain limited", async (t) => {
  const { peers, offer, states, control } = setup(t);
  await offer(WINDOW_BYTES * 2);
  let acknowledgements = 0;
  control[1].map = (raw) => {
    if (JSON.parse(raw).type === "ack") {
      acknowledgements++;
      peers[0].tokens = 0;
      peers[0].tokenTime = performance.now();
    }
    return [raw];
  };
  control[0].map = (raw) => {
    if (JSON.parse(raw).type === "finish") peers[0].tokens = 1;
    return [raw];
  };
  await peers[1].accept();
  await until(() => states[0].send.state === "downloadRequested");
  assert.equal(acknowledgements, 3);
});

test("high water stalls reads and bufferedamountlow restarts sending", async (t) => {
  const { peers, offer, states, file } = setup(t);
  await offer(CHUNK_BYTES);
  file[0].overhead = 16;
  file[0].bufferedAmount = HIGH_WATER - CHUNK_BYTES - HEADER_BYTES;
  await peers[1].accept();
  await until(() => states[0].send.state === "streaming");
  assert.equal(file[0].count, 0);
  assert.equal(file[0].bufferedAmountLowThreshold, LOW_WATER);
  file[0].bufferedAmount = LOW_WATER + 1;
  file[0].dispatchEvent(new Event("bufferedamountlow"));
  await sleep(5);
  assert.equal(file[0].count, 0);
  file[0].bufferedAmount = LOW_WATER;
  file[0].dispatchEvent(new Event("bufferedamountlow"));
  await until(() => states[0].send.state === "downloadRequested");
  assert.ok(file[0].peak <= HIGH_WATER);
  file[0].bufferedAmount = 0;
});

test("congestion during pacing keeps the hashed frame for a single send after drain", async (t) => {
  const { peers, offer, states, file } = setup(t);
  const sender = peers[0];
  let firstFrame = true;
  sender.pacing = () => {
    if (!firstFrame) return 0;
    firstFrame = false;
    file[0].bufferedAmount = HIGH_WATER;
    return 1;
  };
  await offer(CHUNK_BYTES);
  await peers[1].accept();
  await until(() => sender.waitingForDrain);
  assert.equal(file[0].count, 0);
  assert.equal(sender.tasks.send.cursor, 0);
  assert.equal(sender.tasks.send.frame.byteLength, CHUNK_BYTES + HEADER_BYTES);
  file[0].bufferedAmount = 0;
  file[0].dispatchEvent(new Event("bufferedamountlow"));
  await until(() => states[0].send.state === "downloadRequested");
  assert.equal(file[0].count, 1);
});

test("browser-wide reservations reject an over-budget transfer before reading a file", async (t) => {
  const queue = new ByteBudget(QUEUE_BYTES);
  const release = queue.reserve(QUEUE_BYTES - WINDOW_BYTES);
  const { peers, offer, states, file } = setup(t, { queue });
  await offer(100);
  await peers[1].accept();
  assert.equal(states[1].receive.state, "failed");
  assert.equal(file[0].count, 0);
  assert.equal(queue.used, QUEUE_BYTES - WINDOW_BYTES);
  release();
  release();
  assert.equal(queue.used, 0);
});

test("losing permission during a pending write stops new ACKs", async (t) => {
  let granted = true,
    entered = false;
  const gate = Promise.withResolvers();
  const { peers, offer, control, states } = setup(t, {
    allowed: () => granted,
    beforeWrite: () => {
      entered = true;
      return gate.promise;
    },
  });
  const replies = [];
  control[1].map = (raw) => {
    replies.push(JSON.parse(raw).type);
    return [raw];
  };
  await offer(1);
  await peers[1].accept();
  await until(() => entered);
  granted = false;
  peers[1].close();
  gate.resolve();
  await sleep(5);
  assert.deepEqual(replies, ["accept"]);
  assert.notEqual(states[0].send.state, "downloadRequested");
});

test("nine simulated recipients finish while a tenth is slow and paused", async (t) => {
  const queue = new ByteBudget(QUEUE_BYTES);
  const gate = Promise.withResolvers();
  let entered = false;
  const slow = setup(t, {
    queue,
    beforeWrite() {
      entered = true;
      return gate.promise;
    },
  });
  const others = Array.from({ length: 9 }, () => setup(t, { queue }));
  const size = 2 * WINDOW_BYTES;
  try {
    await Promise.all([slow, ...others].map((pair) => pair.offer(size)));
    await slow.peers[1].accept();
    await until(() => entered);
    slow.peers[1].pause("receive");
    await until(() => slow.states[0].send.remotePaused);
    await Promise.all(others.map((pair) => pair.peers[1].accept()));
    await until(() =>
      others.every((pair) => pair.states[0].send.state === "downloadRequested"),
    );
    for (const pair of others) {
      assert.equal(pair.downloads.length, 1);
      assert.equal(pair.downloads[0].blob.size, size);
      assert.equal(pair.file[0].bytes, size);
    }
    assert.ok(slow.file[0].bytes <= WINDOW_BYTES);
    assert.ok(queue.used > 0 && queue.used <= QUEUE_BYTES);
    gate.resolve();
    await until(() => slow.storage.writes > 0);
    assert.equal(slow.states[0].send.written, 0);
    assert.equal(slow.downloads.length, 0);
    slow.peers[1].pause("receive");
    await until(() => slow.states[0].send.state === "downloadRequested");
    assert.equal(slow.downloads[0].blob.size, size);
    await until(() => queue.used === 0);
  } finally {
    gate.resolve();
  }
});

test("closing control before an ACK keeps recovery for teardown", async (t) => {
  const { peers, control, storage, states, offer } = setup(t, {
    openRecovery: async () => ({
      ...storage,
      offset: 0,
      prefix: createHash("sha256").digest("hex"),
      expiresAt: Date.now() + 60000,
      async checkpoint() {
        control[1].readyState = "closing";
      },
      async suspend() {},
    }),
  });
  await offer(5);
  await peers[1].accept(true);
  await until(() => control[1].readyState === "closing");
  await until(() => !peers[1].tasks.receive?.timer);
  peers[1].close(true);
  assert.equal(states[1].receive.state, "interrupted");
  assert.equal(peers[1].recovery.receive.name, "sample.bin");
  await peers[1].recovery.ready;
  assert.equal(storage.disposed, false);
});

test("recovery refuses a prefix that differs from the selected source before sending bytes", async (t) => {
  const { peers, control, states, offer, file } = setup(t);
  await offer(1024);
  // Simulate a validly shaped resume message with a corrupted prefix digest.
  control[0].map = (raw) => {
    const { type, payload } = JSON.parse(raw);
    if (type !== "identity") return [raw];
    peers[1].sendEnvelope(payload.transferId, "resume", {
      offset: 512,
      prefix: "f".repeat(64),
      chunk: CHUNK_BYTES,
      credit: 1024,
    });
    return [];
  };
  await peers[1].accept(true);
  await until(() => states[0].send.state === "failed");
  assert.match(states[0].send.message, /durable prefix differs/);
  assert.equal(file[0].bytes, 0);
});

test("a failed staging write close prevents a download request", async (t) => {
  const { peers, states, storage, offer, downloads } = setup(t);
  storage.finish = async () => {
    throw new Error("Disk full while committing file.");
  };
  await offer(1);
  await peers[1].accept();
  await until(() => states[0].send.state === "failed");
  assert.match(states[1].receive.message, /Disk full/);
  assert.equal(storage.disposed, true);
  assert.equal(downloads.length, 0);
});

test("original recovery expiry during final close prevents a download and receipt", async (t) => {
  const { peers, states, offer, downloads, storage, queue } = setup(t, {
    openRecovery: async ({ identity }) => ({
      ...storage,
      offset: 0,
      prefix: identity,
      expiresAt: Date.now() + 60000,
      async finish() {
        // Simulate crossing the retained checkpoint deadline during disk I/O.
        this.expiresAt = Date.now();
        return new Blob([]);
      },
      dispose: () => storage.dispose(),
    }),
  });
  await offer(0);
  await peers[1].accept(true);
  await until(() => states[0].send.state === "failed");
  assert.match(states[1].receive.message, /expired/);
  assert.equal(downloads.length, 0);
  await until(() => storage.disposed && queue.used === 0);
});

test("file control byte limits apply to multibyte input before dispatch", (t) => {
  const { peers, catalogs } = setup(t, { limit: 1200 });
  const folder = ("界".repeat(70) + "/").repeat(3);
  const raw = JSON.stringify({
    v: 1,
    generation: 1,
    type: "catalogPage",
    operationId: "0".repeat(32),
    payload: {
      transferId: "1".repeat(32),
      start: 0,
      total: 2,
      entries: ["x", "y"].map((name) => ({ path: folder + name, size: 1 })),
    },
  });
  assert.ok(raw.length < 1200 && Buffer.byteLength(raw) > 1200);
  peers[1].controlMessage(raw);
  assert.deepEqual(catalogs[1], []);
  const wide = setup(t);
  wide.peers[1].controlMessage(raw);
  assert.equal(wide.catalogs[1].length, 2);
});

test("an error while requesting the download fails the transfer and releases staging", async (t) => {
  const { peers, states, storage, offer, downloads } = setup(t, {
    beforeDownload: () => {
      throw new Error("Download handoff failed.");
    },
  });
  await offer(1);
  await peers[1].accept();
  await until(() => states[0].send.state === "failed");
  assert.match(states[1].receive.message, /Download handoff failed/);
  assert.equal(storage.disposed, true);
  assert.equal(downloads.length, 0);
});

test("cancellation during staging close prevents the automatic download", async (t) => {
  let closing = false;
  const close = Promise.withResolvers();
  const { peers, states, storage, offer, downloads } = setup(t);
  const finish = storage.finish;
  storage.finish = async () => {
    closing = true;
    await close.promise;
    return finish();
  };
  await offer(1);
  await peers[1].accept();
  await until(() => closing);
  peers[1].cancel("receive");
  close.resolve();
  await until(() => states[0].send.state === "cancelled");
  assert.equal(states[1].receive.state, "cancelled");
  assert.equal(downloads.length, 0);
});

test("authorized recipients request independently from a paged file catalog", async (t) => {
  const queue = new ByteBudget(QUEUE_BYTES);
  const first = setup(t, { queue, limit: 1200 });
  const second = setup(t, { queue, limit: 1200 });
  const denied = setup(t, { queue, allowed: () => false });
  const sources = Array.from({ length: 20 }, (_, i) => {
    const source = new File([String(i)], `file-${i}.txt`);
    return { source, path: `Root/${"N".repeat(60)}/${source.name}` };
  });
  for (const connection of [first, second, denied])
    connection.peers[0].publishFiles(sources);
  await until(
    () => first.catalogs[1].length === 20 && second.catalogs[1].length === 20,
  );
  assert.deepEqual(first.catalogs[1], second.catalogs[1]);
  assert.equal(denied.control[0].count, 0);
  assert.deepEqual(denied.catalogs[1], []);
  assert.equal(first.file[0].bytes, 0);
  assert.equal(second.file[0].bytes, 0);
  first.peers[1].requestFile(2);
  second.peers[1].requestFile(18);
  await until(
    () =>
      first.states[1].receive?.state === "offered" &&
      second.states[1].receive?.state === "offered",
  );
  assert.equal(first.states[1].receive.path, sources[2].path);
  assert.equal(second.states[1].receive.path, sources[18].path);
  first.peers[0].cancel("send");
  await second.peers[1].accept();
  await until(() => second.states[0].send.state === "downloadRequested");
  assert.equal(first.states[1].receive.state, "cancelled");
  assert.equal(first.file[0].bytes, 0);
  assert.equal(second.file[0].bytes, 2);
  assert.equal(first.downloads.length, 0);
  assert.equal(second.downloads[0].name, sources[18].source.name);
});

function jpegBytes(width, height, padding = 0) {
  return Uint8Array.from([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
    ...new Array(padding).fill(0),
    0xff,
    0xd9,
  ]);
}

test("a sender preview reaches the receiver before it accepts", async (t) => {
  const bytes = jpegBytes(120, 80, 5000);
  let asked;
  const { peers, states, control, offer } = setup(t, {
    createPreview: async (source) => {
      asked = source;
      return { kind: "image", width: 120, height: 80, bytes };
    },
  });
  await offer(10);
  await until(() => states[1].receive.preview);
  const { preview } = states[1].receive;
  assert.equal(asked.name, "sample.bin");
  assert.equal(preview.kind, "image");
  assert.equal(preview.blob.type, "image/jpeg");
  assert.deepEqual(new Uint8Array(await preview.blob.arrayBuffer()), bytes);
  // The offer plus three preview parts.
  assert.equal(control[0].count, 4);
  assert.equal(states[1].receive.state, "offered");
  await peers[1].accept();
  assert.equal(states[1].receive.preview, undefined);
});

test("no preview is sent when none can be made", async (t) => {
  const { control, states, offer } = setup(t, {
    createPreview: async () => null,
  });
  await offer(1);
  await sleep(20);
  assert.equal(control[0].count, 1);
  assert.equal(states[1].receive.preview, undefined);
});

test("a preview that is not a JPEG of the declared size is dropped", async (t) => {
  const { control, states, offer } = setup(t, {
    createPreview: async () => ({
      kind: "pdf",
      width: 50,
      height: 50,
      bytes: new Uint8Array(100).fill(1),
    }),
  });
  await offer(1);
  await until(() => control[0].count === 2);
  await sleep(20);
  assert.equal(states[1].receive.state, "offered");
  assert.equal(states[1].receive.preview, undefined);
});

test("a malformed preview frame fails the offered transfer", async (t) => {
  let transferId;
  const { control, states, offer } = setup(t);
  control[0].map = (data) => {
    const message = JSON.parse(data);
    if (message.type === "offer") transferId = message.payload.transferId;
    return [data];
  };
  await offer(1);
  control[1].dispatchEvent(
    new MessageEvent("message", {
      data: JSON.stringify({
        v: 1,
        type: "preview",
        operationId: "a".repeat(32),
        generation: 1,
        payload: {
          transferId,
          kind: "image",
          width: 500,
          height: 10,
          size: 100,
          part: 0,
          parts: 1,
          data: "AAAA",
        },
      }),
    }),
  );
  await until(() => states[1].receive.state === "failed");
});

test("a shared list sends the receiver a thumbnail", async (t) => {
  const bytes = jpegBytes(120, 80, 100);
  const thumbnails = [];
  const { peers } = setup(t, {
    createThumbnail: async () => ({
      kind: "image",
      width: 120,
      height: 80,
      bytes,
    }),
    onThumbnail: (index, preview) => thumbnails.push({ index, preview }),
  });
  peers[0].publishFiles([
    { source: new File(["a"], "notes.txt"), path: "notes.txt" },
    { source: new File(["b"], "photo.png"), path: "photo.png" },
  ]);
  await until(() => thumbnails.length === 1);
  assert.equal(thumbnails[0].index, 1);
  assert.deepEqual(
    new Uint8Array(await thumbnails[0].preview.blob.arrayBuffer()),
    bytes,
  );
});

test("a file the receiver requested from the catalog gets no preview", async (t) => {
  let made = 0;
  const { peers, states, catalogs } = setup(t, {
    createPreview: async () => {
      made++;
      return null;
    },
  });
  peers[0].publishFiles([
    {
      source: new File([new Uint8Array(2)], "a.png", { type: "image/png" }),
      path: "a.png",
    },
  ]);
  await until(() => catalogs[1].length === 1);
  peers[1].requestFile(0);
  await until(() => states[1].receive?.state === "offered");
  assert.equal(made, 0);
});
