import { requireValue } from "./FileFrame.js";

export const PREVIEW_KINDS = ["image", "video", "pdf"];
export const PREVIEW_MIME = "image/jpeg";
export const MAX_PREVIEW_BYTES = 16 * 1024;
export const MAX_PREVIEW_EDGE = 192;
export const PREVIEW_PART_BYTES = 2048;
// One part as base64 plus the control envelope. Smaller control limits skip previews.
export const PREVIEW_FRAME_BYTES = 3600;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const BASE64_PART_CHARS = Math.ceil(PREVIEW_PART_BYTES / 3) * 4;
const NON_FRAME_MARKERS = new Set([0xc4, 0xc8, 0xcc]);

function validEdge(value) {
  return Number.isSafeInteger(value) && value >= 1 && value <= MAX_PREVIEW_EDGE;
}

function toBase64(bytes) {
  let text = "";
  for (let index = 0; index < bytes.length; index++)
    text += String.fromCharCode(bytes[index]);
  return btoa(text);
}

function fromBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index);
  return bytes;
}

// Reads the pixel size from the first start-of-frame marker, or returns null.
function jpegSize(bytes) {
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset++;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2) return null;
    if (marker >= 0xc0 && marker <= 0xcf && !NON_FRAME_MARKERS.has(marker)) {
      if (offset + 9 > bytes.length) return null;
      return {
        height: (bytes[offset + 5] << 8) | bytes[offset + 6],
        width: (bytes[offset + 7] << 8) | bytes[offset + 8],
      };
    }
    offset += 2 + length;
  }
  return null;
}

// The sender's picture is untrusted: it must be a small JPEG whose own header
// agrees with the declared size, so the browser never decodes a surprise.
function acceptableJpeg(bytes, width, height) {
  if (
    bytes.length < 4 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes[2] !== 0xff ||
    bytes[bytes.length - 2] !== 0xff ||
    bytes[bytes.length - 1] !== 0xd9
  )
    return false;
  const size = jpegSize(bytes);
  return size?.width === width && size?.height === height;
}

/** Splits an encoded preview into control-frame fields, in order. */
export function previewFrames({ kind, width, height, bytes }) {
  requireValue(
    PREVIEW_KINDS.includes(kind) &&
      validEdge(width) &&
      validEdge(height) &&
      bytes.length > 0 &&
      bytes.length <= MAX_PREVIEW_BYTES,
    "The preview is not valid.",
  );
  const parts = Math.ceil(bytes.length / PREVIEW_PART_BYTES);
  return Array.from({ length: parts }, (_, part) => ({
    kind,
    width,
    height,
    size: bytes.length,
    part,
    parts,
    data: toBase64(
      bytes.subarray(
        part * PREVIEW_PART_BYTES,
        (part + 1) * PREVIEW_PART_BYTES,
      ),
    ),
  }));
}

/**
 * Collects one incoming preview. `add` returns undefined while parts are still
 * missing, null once a complete preview was rejected, and the accepted preview
 * when it is whole. A malformed frame throws, like any other bad control frame.
 */
export class PreviewAssembler {
  #meta;
  #chunks = [];
  #done = false;

  add(fields) {
    requireValue(!this.#done);
    const { kind, width, height, size, part, parts, data } = fields;
    requireValue(
      PREVIEW_KINDS.includes(kind) &&
        validEdge(width) &&
        validEdge(height) &&
        Number.isSafeInteger(size) &&
        size > 0 &&
        size <= MAX_PREVIEW_BYTES &&
        parts === Math.ceil(size / PREVIEW_PART_BYTES) &&
        part === this.#chunks.length &&
        typeof data === "string" &&
        data.length > 0 &&
        data.length <= BASE64_PART_CHARS &&
        BASE64.test(data),
    );
    if (this.#meta) {
      const meta = this.#meta;
      requireValue(
        meta.kind === kind &&
          meta.width === width &&
          meta.height === height &&
          meta.size === size,
      );
    } else this.#meta = { kind, width, height, size };
    const bytes = fromBase64(data);
    requireValue(
      bytes.length ===
        (part < parts - 1
          ? PREVIEW_PART_BYTES
          : size - part * PREVIEW_PART_BYTES),
    );
    this.#chunks.push(bytes);
    if (this.#chunks.length < parts) return undefined;
    this.#done = true;
    const whole = new Uint8Array(size);
    let offset = 0;
    for (const chunk of this.#chunks) {
      whole.set(chunk, offset);
      offset += chunk.length;
    }
    this.#chunks = [];
    return acceptableJpeg(whole, width, height)
      ? { kind, width, height, blob: new Blob([whole], { type: PREVIEW_MIME }) }
      : null;
  }
}
