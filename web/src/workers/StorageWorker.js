let access;
let position = 0;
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
        position = data.offset ?? 0;
        if (access.getSize() < position) throw new Error("Incomplete partial.");
        access.truncate(position);
        break;
      case "write":
        if (
          access.write(data.bytes, { at: position }) !== data.bytes.byteLength
        )
          throw new Error("Incomplete storage write.");
        position += data.bytes.byteLength;
        break;
      case "flush":
        access.flush();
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
