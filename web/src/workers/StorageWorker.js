let access;
self.onmessage = async ({ data }) => {
  try {
    switch (data.type) {
      case "open":
        if (!data.handle.createSyncAccessHandle)
          throw new DOMException(
            "OPFS writing is unavailable.",
            "NotSupportedError",
          );
        access = await data.handle.createSyncAccessHandle();
        break;
      case "write":
        if (access.write(data.bytes) !== data.bytes.byteLength)
          throw new Error("Incomplete storage write.");
        break;
      case "close":
        access.flush();
        access.close();
        access = null;
        break;
      default:
        throw new Error("Unknown storage operation.");
    }
    self.postMessage({ ok: true });
  } catch (error) {
    access?.close();
    self.postMessage({ ok: false, name: error.name });
  }
};
