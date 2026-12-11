// Some OPFS implementations expose writable handles only inside a dedicated worker.
export async function syncWriter(handle) {
  const worker = new Worker(
    new URL("../workers/StorageWorker.js", import.meta.url),
    { type: "module" },
  );
  let pending;
  function stop() {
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
      pending = { resolve, reject };
      worker.postMessage(message);
    });
  }
  try {
    await call({ type: "open", handle });
  } catch (error) {
    stop();
    throw error;
  }
  return {
    write: (bytes) => call({ type: "write", bytes }),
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
