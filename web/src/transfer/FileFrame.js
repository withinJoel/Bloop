export const HEADER_BYTES = 29;
export const CHUNK_BYTES = 16 * 1024;
export const HIGH_WATER = 512 * 1024;
export const LOW_WATER = 128 * 1024;
export const WINDOW_BYTES = 256 * 1024;
export const QUEUE_BYTES = 8 * 1024 * 1024;

export function requireValue(
  condition,
  message = "Invalid file transfer message.",
) {
  if (!condition) throw new Error(message);
}

export function chunkLimit(maxMessageSize) {
  requireValue(
    maxMessageSize === Infinity ||
      (Number.isSafeInteger(maxMessageSize) && maxMessageSize > HEADER_BYTES),
    "The connection cannot carry file frames.",
  );
  return Math.min(CHUNK_BYTES, maxMessageSize - HEADER_BYTES);
}

export function fileName(value) {
  requireValue(typeof value === "string");
  const name = value.normalize("NFC");
  requireValue(
    name.length &&
      !/[<>:"/\\|?*\p{Cc}\p{Cf}\p{Cs}]/u.test(name) &&
      !/[. ]$/.test(name) &&
      !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(name) &&
      new TextEncoder().encode(name).length <= 255,
    "Choose a safe single filename.",
  );
  return name;
}

export function validId(id) {
  return typeof id === "string" && /^[a-f0-9]{32}$/.test(id);
}

export function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function newId() {
  return hex(crypto.getRandomValues(new Uint8Array(16)));
}

export function encodeFrame(id, offset, bytes) {
  requireValue(
    validId(id) &&
      Number.isSafeInteger(offset) &&
      offset >= 0 &&
      bytes.length > 0 &&
      bytes.length <= CHUNK_BYTES,
  );
  const buffer = new ArrayBuffer(HEADER_BYTES + bytes.length);
  const header = new DataView(buffer);
  header.setUint8(0, 1);
  for (let index = 0; index < 16; index++)
    header.setUint8(
      1 + index,
      parseInt(id.slice(2 * index, 2 * index + 2), 16),
    );
  header.setBigUint64(17, BigInt(offset));
  header.setUint32(25, bytes.length);
  new Uint8Array(buffer, HEADER_BYTES).set(bytes);
  return buffer;
}

export function decodeFrame(buffer, id, offset, remaining, limit) {
  requireValue(
    buffer instanceof ArrayBuffer &&
      buffer.byteLength > HEADER_BYTES &&
      buffer.byteLength <= HEADER_BYTES + limit,
  );
  const header = new DataView(buffer);
  const length = header.getUint32(25);
  requireValue(
    header.getUint8(0) === 1 &&
      hex(new Uint8Array(buffer, 1, 16)) === id &&
      header.getBigUint64(17) === BigInt(offset) &&
      length === buffer.byteLength - HEADER_BYTES &&
      length <= remaining,
  );
  return new Uint8Array(buffer, HEADER_BYTES);
}

export class ByteBudget {
  used = 0;
  constructor(limit) {
    this.limit = limit;
  }
  reserve(bytes) {
    requireValue(
      Number.isSafeInteger(bytes) &&
        bytes >= 0 &&
        bytes <= this.limit - this.used,
      "The browser's transfer capacity is in use.",
    );
    this.used += bytes;
    return () => {
      this.used -= bytes;
      bytes = 0;
    };
  }
}
