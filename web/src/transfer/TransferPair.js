import {
  ByteBudget,
  CHUNK_BYTES,
  HEADER_BYTES,
  HIGH_WATER,
  LOW_WATER,
  QUEUE_BYTES,
  WINDOW_BYTES,
  chunkLimit,
  decodeFrame,
  fileName,
  hex,
  newId,
  requireValue,
  validId,
} from "./FileFrame.js";
import { HashClient } from "./HashClient.js";
import { openSink } from "../storage/FileSink.js";
import {
  openStreamingDownload,
  warmDownloadWorker,
} from "../storage/StreamingDownload.js";
import { relativePath } from "./FileSelection.js";
import { CATALOG_FIELDS, ShareCatalog } from "./ShareCatalog.js";
import { ReadScheduler } from "./ReadScheduler.js";

const budget = new ByteBudget(QUEUE_BYTES);
const readScheduler = new ReadScheduler();
const directionKeys = ["send", "receive"];
const HASH = /^[0-9a-f]{64}$/;
const DOWNLOAD_HANDOFF_GRACE_MS = 60000;
const CONTROL_KEYS = {
  offer: "name size chunk",
  accept: "chunk credit",
  ack: "writtenOffset credit",
  finish: "size sha256",
  downloadRequested: "size sha256",
  cancel: "",
  failure: "",
  pause: "paused",
};

function windowSize(chunk) {
  return (
    chunk * Math.min(32, Math.floor(WINDOW_BYTES / (chunk + HEADER_BYTES)))
  );
}

function keysMatch(object, keys) {
  return (
    object &&
    typeof object === "object" &&
    !Array.isArray(object) &&
    Object.keys(object).length === keys.length &&
    keys.every((key) => Object.hasOwn(object, key))
  );
}

function releaseWhenDrained(channel, release) {
  if (!channel.bufferedAmount || channel.readyState !== "open")
    return release();
  // A cancelled send can still have bytes in SCTP after its worker has stopped.
  const timer = setInterval(() => {
    if (channel.bufferedAmount && channel.readyState === "open") return;
    clearInterval(timer);
    release();
  }, 100);
}

function requestBrowserDownload(blob, name, release) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.hidden = true;
  try {
    document.body.append(link);
    link.click();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    link.remove();
  }
  // The download manager acquires the staged file asynchronously.
  setTimeout(() => {
    URL.revokeObjectURL(url);
    release();
  }, DOWNLOAD_HANDOFF_GRACE_MS);
}

export class TransferPair {
  constructor({
    control,
    file,
    generation,
    maxMessageSize,
    allowed,
    onChange,
    onFiles = () => {},
    onCatalogError = () => {},
    createHash = () => new HashClient(),
    openStagingSink = openSink,
    openStreamingSink = openStreamingDownload,
    requestDownload = requestBrowserDownload,
    queue = budget,
  }) {
    Object.assign(this, {
      control,
      file,
      generation,
      maxMessageSize,
      allowed,
      onChange,
      createHash,
      openStagingSink,
      openStreamingSink,
      requestDownload,
      queue,
    });
    this.chunk = chunkLimit(maxMessageSize);
    this.tasks = {};
    this.retired = new Set();
    this.events = new AbortController();
    this.catalog = new ShareCatalog({
      send: (id, type, fields) => this.sendEnvelope(id, type, fields),
      allowed: (direction) =>
        !this.events.signal.aborted && this.allowed(direction),
      onFiles,
      onError: onCatalogError,
      offer: ({ source, path }, index) => this.offer(source, path, index),
    });
    const options = { signal: this.events.signal };
    file.bufferedAmountLowThreshold = LOW_WATER;
    file.addEventListener(
      "bufferedamountlow",
      () => {
        if (file.bufferedAmount > LOW_WATER) return;
        this.waitingForDrain = false;
        this.pump(this.tasks.send);
      },
      options,
    );
    file.addEventListener("message", ({ data }) => this.binary(data), options);
    control.addEventListener(
      "message",
      ({ data }) => this.controlMessage(data),
      options,
    );
    this.tokens = 40;
    this.tokenTime = performance.now();
  }

  active(t) {
    return t && this.tasks[t.direction] === t && this.allowed(t.direction);
  }

  make(direction, id, name, size, chunk) {
    requireValue(
      !this.events.signal.aborted &&
        !this.tasks[direction] &&
        this.allowed(direction) &&
        validId(id) &&
        Number.isSafeInteger(size) &&
        size >= 0 &&
        Number.isSafeInteger(chunk) &&
        chunk > 0 &&
        chunk <= CHUNK_BYTES,
    );
    const t = {
      direction,
      id,
      name: fileName(name),
      size,
      chunk,
      state: "offered",
      written: 0,
      cursor: 0,
      credit: 0,
      paused: false,
      remotePaused: false,
      chain: Promise.resolve(),
      speed: 0,
    };
    this.tasks[direction] = t;
    if (direction === "receive") warmDownloadWorker(size);
    this.publish(t);
    return t;
  }

  publish(t, message) {
    this.onChange(t.direction, {
      name: t.name,
      path: t.path,
      catalogIndex: t.catalogIndex,
      directDownload: t.directDownload,
      size: t.size,
      written: t.written,
      state: t.state,
      paused: t.paused,
      remotePaused: t.remotePaused,
      speed: t.speed,
      message,
    });
  }

  startMeter(t) {
    let previousOffset = 0;
    let previousTime = performance.now();
    t.meter = setInterval(() => {
      if (t.state !== "streaming") {
        clearInterval(t.meter);
        return;
      }
      const now = performance.now();
      t.speed =
        (1000 * (t.written - previousOffset)) / Math.max(1, now - previousTime);
      previousOffset = t.written;
      previousTime = now;
      this.publish(t);
    }, 1000);
  }

  sendControl(t, type, fields = {}) {
    requireValue(
      this.active(t) && this.control.readyState === "open",
      "File permission or connection ended.",
    );
    this.sendEnvelope(t.id, type, fields);
  }

  sendEnvelope(id, type, fields) {
    requireValue(this.control.readyState === "open", "The connection ended.");
    const data = JSON.stringify({
      v: 1,
      type,
      operationId: newId(),
      generation: this.generation,
      payload: { transferId: id, ...fields },
    });
    requireValue(
      new TextEncoder().encode(data).length <= this.maxMessageSize &&
        this.control.bufferedAmount < LOW_WATER,
      "Control channel is full.",
    );
    this.control.send(data);
  }

  publishFiles(files) {
    this.catalog.publish(files, this.maxMessageSize);
  }

  requestFile(index) {
    requireValue(!this.tasks.receive, "Finish the active download first.");
    this.catalog.request(index);
  }

  clearFileRequest() {
    this.catalog.clearRequest();
  }

  offer(source, path, catalogIndex) {
    requireValue(
      source instanceof Blob && !this.file.bufferedAmount,
      "Wait for the previous file to drain.",
    );
    const t = this.make("send", newId(), source.name, source.size, this.chunk);
    t.source = source;
    t.path = path;
    t.catalogIndex = catalogIndex;
    if (path) this.publish(t);
    try {
      this.sendControl(t, "offer", {
        name: t.name,
        size: t.size,
        chunk: t.chunk,
        ...(path && { path }),
      });
      return true;
    } catch (error) {
      this.end(t, "failed", error.message);
      return false;
    }
  }

  async accept() {
    const t = this.tasks.receive;
    if (!this.active(t) || t.state !== "offered") return;
    try {
      t.state = "preparing";
      this.publish(t);
      t.release = this.queue.reserve(WINDOW_BYTES + CHUNK_BYTES + HEADER_BYTES);
      t.preparing = new AbortController();
      const streaming = await this.openStreamingSink(
        t.name,
        t.size,
        t.preparing.signal,
      );
      if (!this.active(t)) {
        await streaming?.dispose();
        return;
      }
      const sink = streaming ?? (await this.openStagingSink(t.name, t.size));
      if (!this.active(t)) {
        await sink.dispose();
        return;
      }
      t.sink = sink;
      t.directDownload = Boolean(streaming);
      if (streaming)
        void streaming.closed.catch((error) =>
          this.fail(
            t,
            new Error("The browser download was interrupted.", {
              cause: error,
            }),
          ),
        );
      t.worker = this.createHash();
      t.state = "streaming";
      this.startMeter(t);
      t.credit = Math.min(t.size, windowSize(t.chunk));
      this.sendControl(t, "accept", { chunk: t.chunk, credit: t.credit });
      this.publish(t);
    } catch (error) {
      this.fail(t, error);
    }
  }

  controlMessage(raw) {
    let t;
    try {
      requireValue(typeof raw === "string" && raw.length <= 4096);
      const now = performance.now();
      this.tokens = Math.min(40, this.tokens + (now - this.tokenTime) * 0.02);
      this.tokenTime = now;
      requireValue(this.tokens >= 1);
      this.tokens--;
      const msg = JSON.parse(raw);
      const p = msg.payload;
      requireValue(
        keysMatch(msg, ["v", "type", "operationId", "generation", "payload"]) &&
          typeof msg.type === "string" &&
          msg.v === 1 &&
          msg.generation === this.generation &&
          validId(msg.operationId) &&
          (Object.hasOwn(CONTROL_KEYS, msg.type) ||
            Object.hasOwn(CATALOG_FIELDS, msg.type)) &&
          validId(p?.transferId),
      );
      if (Object.hasOwn(CATALOG_FIELDS, msg.type)) {
        requireValue(keysMatch(p, ["transferId", ...CATALOG_FIELDS[msg.type]]));
        this.catalog.handle(msg.type, p);
        return;
      }
      const fields = CONTROL_KEYS[msg.type].split(" ").filter(Boolean);
      if (msg.type === "offer" && Object.hasOwn(p, "path")) fields.push("path");
      requireValue(keysMatch(p, ["transferId", ...fields]));
      if (msg.type === "offer") {
        requireValue(
          !this.retired.has(p.transferId) &&
            this.tasks.send?.id !== p.transferId,
        );
        const path = p.path === undefined ? undefined : relativePath(p.path);
        const index =
          path === undefined
            ? undefined
            : this.catalog.takeRequest(path, p.size);
        requireValue(
          path === undefined ||
            (index !== undefined && path.split("/").at(-1) === p.name),
        );
        t = this.make(
          "receive",
          p.transferId,
          p.name,
          p.size,
          Math.min(
            this.chunk,
            Number.isSafeInteger(p.chunk) && p.chunk <= CHUNK_BYTES
              ? p.chunk
              : 0,
          ),
        );
        t.path = path;
        t.catalogIndex = index;
        if (path) this.publish(t);
        return;
      }
      t = Object.values(this.tasks).find((item) => item.id === p.transferId);
      if (!t) return; // In flight when a local cancel crossed the other channel.
      requireValue(this.active(t));
      if (msg.type === "cancel")
        return this.end(
          t,
          "cancelled",
          "The other device stopped the transfer.",
        );
      if (msg.type === "failure")
        return this.end(
          t,
          "failed",
          "The other device could not complete the transfer.",
        );
      if (msg.type === "pause") {
        requireValue(typeof p.paused === "boolean");
        if (t.state !== "streaming") return;
        t.remotePaused = p.paused;
        this.publish(t);
        this.pump(this.tasks.send);
        return;
      }
      if (msg.type === "finish") {
        requireValue(
          t.direction === "receive" &&
            t.state === "streaming" &&
            t.written === t.size &&
            p.size === t.size &&
            typeof p.sha256 === "string" &&
            HASH.test(p.sha256),
        );
        t.digest = p.sha256;
        t.state = "checking";
        this.publish(t);
        void this.finishReceive(t);
        return;
      }
      requireValue(t.direction === "send");
      if (msg.type === "downloadRequested") {
        requireValue(
          t.state === "receipt" && p.size === t.size && p.sha256 === t.digest,
        );
        return this.end(t, "downloadRequested");
      }
      if (msg.type === "accept") {
        requireValue(
          t.state === "offered" &&
            Number.isInteger(p.chunk) &&
            p.chunk > 0 &&
            p.chunk <= t.chunk &&
            p.credit === Math.min(t.size, windowSize(p.chunk)),
        );
        t.release = this.queue.reserve(
          HIGH_WATER + 2 * (CHUNK_BYTES + HEADER_BYTES),
        );
        t.worker = this.createHash();
        t.chunk = p.chunk;
        this.startMeter(t);
        t.state = "streaming";
      } else {
        requireValue(
          msg.type === "ack" &&
            t.state === "streaming" &&
            p.writtenOffset === t.credit &&
            p.writtenOffset === t.cursor &&
            p.writtenOffset > t.written &&
            p.credit ===
              Math.min(t.size, p.writtenOffset + windowSize(t.chunk)),
        );
        t.written = p.writtenOffset;
      }
      t.credit = p.credit;
      this.publish(t);
      this.pump(t);
    } catch (error) {
      if (t) this.fail(t, error);
      else this.invalid();
    }
  }

  async pump(t) {
    if (!this.active(t) || t.busy || t.state !== "streaming") return;
    t.busy = true;
    try {
      while (this.active(t) && !t.paused && !t.remotePaused) {
        if (t.written === t.size) {
          t.digest = await t.worker.run({ type: "finish" });
          if (!this.active(t)) return;
          t.worker.close();
          t.state = "receipt";
          this.sendControl(t, "finish", { size: t.size, sha256: t.digest });
          this.publish(t);
          return;
        }
        const length = Math.min(t.chunk, t.credit - t.cursor);
        if (!length || this.waitingForDrain) return;
        if (this.file.bufferedAmount + length + HEADER_BYTES > HIGH_WATER) {
          this.waitingForDrain = true;
          return;
        }
        // Keep a prepared frame if pause arrives during the worker read.
        t.frame ??= await readScheduler.read(() =>
          this.active(t) && !t.paused && !t.remotePaused
            ? t.worker.run({
                type: "read",
                file: t.source,
                id: t.id,
                offset: t.cursor,
                length,
              })
            : null,
        );
        if (!this.active(t) || t.paused || t.remotePaused) return;
        if (!t.frame) continue;
        this.file.send(t.frame);
        t.frame = null;
        t.cursor += length;
      }
    } catch (error) {
      this.fail(t, error);
    } finally {
      t.busy = false;
    }
  }

  binary(buffer) {
    const t = this.tasks.receive;
    if (!t) return;
    if (
      buffer instanceof ArrayBuffer &&
      buffer.byteLength >= HEADER_BYTES &&
      this.retired.has(hex(new Uint8Array(buffer, 1, 16)))
    )
      return;
    try {
      requireValue(this.active(t) && t.state === "streaming");
      const bytes = decodeFrame(
        buffer,
        t.id,
        t.cursor,
        t.credit - t.cursor,
        t.chunk,
      );
      requireValue(bytes.length === Math.min(t.chunk, t.credit - t.cursor));
      t.cursor += bytes.length;
      t.chain = t.chain
        .then(async () => {
          if (!this.active(t)) return;
          const length = bytes.length;
          await t.sink.write(bytes);
          if (!this.active(t)) return;
          await t.worker.run({ type: "write", buffer, start: HEADER_BYTES });
          if (!this.active(t)) return;
          t.written += length;
          if (t.written === t.credit) this.scheduleAck(t);
        })
        .catch((error) => this.fail(t, error));
    } catch (error) {
      this.fail(t, error);
    }
  }

  scheduleAck(t) {
    if (
      !this.active(t) ||
      t.written !== t.credit ||
      !t.written ||
      t.timer ||
      t.paused
    )
      return;
    // Budget control traffic independently of peer speed, including duplex transfers.
    const delay = Math.max(
      0,
      110 - (performance.now() - (t.lastAck ?? -Infinity)),
    );
    t.timer = setTimeout(() => {
      t.timer = null;
      if (!this.active(t) || t.paused) return;
      try {
        t.credit = Math.min(t.size, t.written + windowSize(t.chunk));
        this.sendControl(t, "ack", {
          writtenOffset: t.written,
          credit: t.credit,
        });
        t.lastAck = performance.now();
        t.finalAck = t.written === t.size;
        this.publish(t);
      } catch (error) {
        this.fail(t, error);
      }
    }, delay);
  }

  pause(direction) {
    const t = this.tasks[direction];
    if (
      !this.active(t) ||
      t.state !== "streaming" ||
      t.finalAck ||
      (!t.paused && t.written === t.size)
    )
      return;
    t.paused = !t.paused;
    try {
      this.sendControl(t, "pause", { paused: t.paused });
      if (direction === "send") this.pump(t);
      else if (!t.paused) this.scheduleAck(t);
      this.publish(t);
    } catch (error) {
      this.fail(t, error);
    }
  }

  async finishReceive(t) {
    try {
      const digest = await t.worker.run({ type: "finish" });
      requireValue(
        digest === t.digest,
        "The received file failed its SHA-256 check.",
      );
      if (!this.active(t)) return;
      t.worker.close();
      const sink = t.sink;
      const staged = await sink.finish();
      if (!this.active(t)) return;
      if (!t.directDownload) {
        requireValue(staged.size === t.size, "Staged file size differs.");
        this.requestDownload(staged, t.name, () => {
          void sink.dispose().catch(() => {
            /* The startup sweep can retry abandoned OPFS entries. */
          });
        });
        t.sink = null;
      }
      let message;
      try {
        this.sendControl(t, "downloadRequested", {
          size: t.size,
          sha256: digest,
        });
      } catch {
        message = "Download requested. The sender couldn’t be notified.";
      }
      this.end(t, "downloadRequested", message);
    } catch (error) {
      this.fail(t, error);
    }
  }

  cancel(direction) {
    const t = this.tasks[direction];
    if (t) this.stop(t, "cancelled", "Transfer cancelled.");
  }

  fail(t, error) {
    this.stop(t, "failed", error.message || "File transfer failed.");
  }

  stop(t, state, message) {
    if (this.tasks[t.direction] !== t) return;
    try {
      this.sendControl(t, state === "failed" ? "failure" : "cancel");
    } catch {
      /* Access may already have ended. */
    }
    this.end(t, state, message);
  }

  invalid() {
    for (const t of Object.values(this.tasks))
      this.stop(t, "failed", "Invalid file transfer message.");
  }

  end(t, state, message) {
    delete this.tasks[t.direction];
    if (t.direction === "receive") {
      this.retired.add(t.id);
      if (this.retired.size > 32)
        this.retired.delete(this.retired.values().next().value);
    }
    clearTimeout(t.timer);
    clearInterval(t.meter);
    t.preparing?.abort();
    t.worker?.close();
    t.frame = t.source = null;
    t.state = state;
    this.publish(t, message);
    void (async () => {
      try {
        await t.sink?.dispose();
      } catch {
        if (!this.tasks[t.direction])
          this.publish(t, "Temporary file cleanup could not be confirmed.");
      } finally {
        await t.chain;
        if (t.release && t.direction === "send")
          releaseWhenDrained(this.file, t.release);
        else t.release?.();
      }
    })();
  }

  close() {
    this.events.abort();
    this.catalog.close();
    for (const dir of directionKeys) {
      const t = this.tasks[dir];
      if (t)
        this.end(
          t,
          "failed",
          "Connection ended before the download request was confirmed.",
        );
    }
  }
}
