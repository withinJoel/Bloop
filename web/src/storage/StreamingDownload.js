import { newId, requireValue } from "../transfer/FileFrame.js";

const DOWNLOAD_SCOPE = "/_bloop-download/";
const WORKER_URL = DOWNLOAD_SCOPE + "DownloadWorker.js";
const STREAM_MIN_BYTES = 64 * 1024 * 1024;
const START_TIMEOUT_MS = 5000;
const FRAME_GRACE_MS = 5000;
let workerRegistration;

export function warmDownloadWorker(size) {
  if (size < STREAM_MIN_BYTES || typeof TransformStream !== "function") return;
  try {
    const serviceWorker = globalThis.navigator?.serviceWorker;
    if (!serviceWorker) return;
    workerRegistration ??= serviceWorker.register(WORKER_URL).catch(() => {
      workerRegistration = undefined;
      return null;
    });
    return workerRegistration;
  } catch {
    return;
  }
}

function abortable(promise, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}

async function activeWorker(registration, signal) {
  signal.throwIfAborted();
  const worker =
    registration.active ?? registration.installing ?? registration.waiting;
  if (!worker || worker.state === "activated" || worker.state === "redundant")
    return worker?.state === "activated" ? worker : null;
  return abortable(
    new Promise((resolve) => {
      const changed = () => {
        if (worker.state === "activated") resolve(worker);
        if (worker.state === "redundant") resolve(null);
      };
      worker.addEventListener("statechange", changed, { signal });
      changed();
    }),
    signal,
  );
}

export function makeDownloadStream(size) {
  requireValue(Number.isSafeInteger(size) && size > 0);
  let streamController;
  const { readable, writable } = new TransformStream({
    start(controller) {
      streamController = controller;
    },
  });
  const writer = writable.getWriter();
  // TransferPair handles cancellation and errors while receiving.
  void writer.closed.catch(() => {});
  let received = 0;
  let lastChunk;
  let complete = false;
  return {
    readable,
    closed: writer.closed,
    async write(bytes) {
      requireValue(bytes.length > 0 && bytes.length <= size - received);
      received += bytes.length;
      // The receiver transfers the original buffer to its hash worker.
      const chunk = bytes.slice();
      if (received === size) {
        // Keep the browser short of Content-Length until integrity is checked.
        lastChunk = chunk;
      } else {
        await writer.write(chunk);
      }
    },
    async finish() {
      requireValue(received === size);
      await writer.write(lastChunk);
      await writer.close();
      complete = true;
      lastChunk = null;
    },
    async dispose() {
      lastChunk = null;
      if (!complete) streamController.error(new Error("Download interrupted."));
    },
  };
}

export async function openStreamingDownload(name, size, transferSignal) {
  const registration = warmDownloadWorker(size);
  if (!registration) return null;
  const setup = new AbortController();
  const signal = AbortSignal.any([
    transferSignal,
    setup.signal,
    AbortSignal.timeout(START_TIMEOUT_MS),
  ]);
  let sink;
  let channel;
  let frame;
  try {
    const registered = await abortable(registration, signal);
    const worker = registered && (await activeWorker(registered, signal));
    if (!worker) return null;
    sink = makeDownloadStream(size);
    const token = newId();
    channel = new MessageChannel();
    const { port1, port2 } = channel;
    frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "Browser download";
    frame.referrerPolicy = "no-referrer";
    const started = new Promise((resolve) => {
      port1.onmessage = ({ data }) => {
        if (signal.aborted) return;
        if (data === "ready" && !frame.isConnected) {
          frame.src = DOWNLOAD_SCOPE + token;
          document.body.append(frame);
        } else if (data === "started") resolve(true);
        else resolve(false);
      };
    });
    worker.postMessage({ token, name, size, stream: sink.readable }, [
      sink.readable,
      port2,
    ]);
    if (!(await abortable(started, signal))) {
      await sink.dispose();
      frame.remove();
      return null;
    }
    // Keep the iframe attached while the browser consumes the response.
    void sink.closed.then(
      () => setTimeout(() => frame.remove(), FRAME_GRACE_MS),
      () => frame.remove(),
    );
    return sink;
  } catch {
    await sink?.dispose();
    frame?.remove();
    return null;
  } finally {
    setup.abort();
    channel?.port1.close();
    channel?.port2.close();
  }
}
