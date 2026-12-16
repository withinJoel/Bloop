import {
  CHUNK_BYTES,
  HEADER_BYTES,
  HIGH_WATER,
} from "../transfer/FileFrame.js";

export const TAG_BYTES = 16;
const CONTROL_BYTES = 32 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

// Ordered reliable delivery and independent direction/channel keys let both
// ends reconstruct the nonce. A lost or invalid record ends the connection.
function parameters(sequence) {
  if (sequence >= 2 ** 24) throw new Error("Traffic key exhausted.");
  const iv = new Uint8Array(12);
  new DataView(iv.buffer).setUint32(8, sequence);
  return { name: "AES-GCM", iv };
}

class RecordQueue {
  #tail = Promise.resolve();
  #count = 0;
  #sequence = 0;
  bytes = 0;

  push(size, transform, deliver, fail) {
    if (this.#count >= 128 || this.bytes + size > HIGH_WATER)
      throw new Error("Encrypted channel queue full.");
    // Submit to Web Crypto immediately. Serialize delivery, not computation.
    const work = transform(parameters(this.#sequence++));
    this.bytes += size;
    this.#count++;
    this.#tail = Promise.all([this.#tail, work])
      .then(([, result]) => deliver(result))
      .catch(fail)
      .finally(() => {
        this.bytes -= size;
        this.#count--;
      });
  }
}

export class SecureChannel extends EventTarget {
  #outgoing = new RecordQueue();
  #incoming = new RecordQueue();
  #raw;
  #keys;
  #live;
  #fail;
  #text;
  #limit;
  overhead = TAG_BYTES;

  constructor(raw, keys, live, fail) {
    super();
    this.#raw = raw;
    this.#keys = keys;
    this.#live = live;
    this.#fail = fail;
    this.#text = raw.label === "control";
    this.#limit = this.#text ? CONTROL_BYTES : CHUNK_BYTES + HEADER_BYTES;
    raw.onmessage = ({ data }) => this.#receive(data);
    raw.onbufferedamountlow = () =>
      this.dispatchEvent(new Event("bufferedamountlow"));
  }

  get readyState() {
    return this.#keys && this.#live() ? this.#raw.readyState : "closed";
  }

  get bufferedAmount() {
    return this.#raw.bufferedAmount + this.#outgoing.bytes;
  }

  set bufferedAmountLowThreshold(value) {
    this.#raw.bufferedAmountLowThreshold = value;
  }

  send(data) {
    const bytes =
      this.#text && typeof data === "string" ? encoder.encode(data) : data;
    if (
      this.readyState !== "open" ||
      !(this.#text
        ? bytes instanceof Uint8Array
        : bytes instanceof ArrayBuffer) ||
      !bytes.byteLength ||
      bytes.byteLength > this.#limit ||
      this.bufferedAmount + bytes.byteLength + TAG_BYTES > HIGH_WATER
    )
      throw new Error("Cannot queue encrypted data.");
    try {
      this.#outgoing.push(
        bytes.byteLength + TAG_BYTES,
        (params) => crypto.subtle.encrypt(params, this.#keys[0], bytes),
        (packet) => {
          if (this.readyState === "open") this.#raw.send(packet);
        },
        this.#fail,
      );
    } catch (error) {
      this.#fail();
      throw error;
    }
  }

  #receive(data) {
    if (this.readyState !== "open") return;
    try {
      if (
        !(data instanceof ArrayBuffer) ||
        data.byteLength <= TAG_BYTES ||
        data.byteLength > this.#limit + TAG_BYTES
      )
        throw new Error("Invalid encrypted record.");
      this.#incoming.push(
        data.byteLength,
        (params) => crypto.subtle.decrypt(params, this.#keys[1], data),
        (bytes) => {
          if (this.readyState !== "open") return;
          const value = this.#text ? decoder.decode(bytes) : bytes;
          this.dispatchEvent(new MessageEvent("message", { data: value }));
        },
        this.#fail,
      );
    } catch {
      this.#fail();
    }
  }

  close() {
    this.#keys = null;
    this.#raw.onmessage = this.#raw.onbufferedamountlow = null;
  }
}
