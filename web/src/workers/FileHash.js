import { sha256 } from "@noble/hashes/sha2.js";
import { encodeFrame, hex } from "../transfer/FileFrame.js";

export function createHashTask() {
  const hash = sha256.create();
  let source;
  return async ({ type, file, offset, length, id, buffer, start }) => {
    if (type === "finish") return hex(hash.digest());
    if (type === "read") {
      source ??= file;
      const bytes = new Uint8Array(
        await source.slice(offset, offset + length).arrayBuffer(),
      );
      if (bytes.length !== length)
        throw new Error("File changed while reading.");
      hash.update(bytes);
      return id ? encodeFrame(id, offset, bytes) : null;
    }
    if (type !== "write") throw new Error("Unknown hash operation.");
    hash.update(new Uint8Array(buffer, start));
    return null;
  };
}
