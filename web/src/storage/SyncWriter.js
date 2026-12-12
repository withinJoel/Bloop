// Some OPFS implementations expose writable handles only inside a dedicated worker.
export async function syncWriter(handle, offset) {
  const worker = new Worker(
    new URL("../workers/StorageWorker.js", import.meta.url),
    { type: "module" },
  );
  let pending;
  let stopped = false;
  function stop() {
    stopped = true;
    worker.terminate();
    pending?.reject(new Error("Temporary file writer stopped."));
    pending = null;
  }
  worker.onerror = worker.onmessageerror = stop;
  worker.onmessage = ({ data }) => {
    const request = pending;
    pending = null;
    if (data.ok) request?.resolve();
    else
      request?.reject(
        new DOMException(
          "Could not write the temporary file. Check available space.",
          data.name,
        ),
      );
  };
  function call(message) {
    return new Promise((resolve, reject) => {
      if (stopped || pending) throw new Error("Temporary writer unavailable.");
      pending = { resolve, reject };
      worker.postMessage(message);
    });
  }
  try {
    await call({ type: "open", handle, offset });
  } catch (error) {
    stop();
    throw error;
  }
  return {
    write: (bytes) => call({ type: "write", bytes }),
    flush: () => call({ type: "flush" }),
    async close() {
      try {
        await call({ type: "close" });
      } finally {
        stop();
      }
    },
    abort: stop,
  };
}
