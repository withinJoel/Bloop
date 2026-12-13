import {
  MAX_CATALOG_BYTES,
  MAX_FILES,
  PathSet,
  catalogEntryBytes,
} from "./FileSelection.js";
import { newId, requireValue } from "./FileFrame.js";
import { ShareThumbnails } from "./ShareThumbnails.js";

const PAGE_BYTES = 3700;
const PAGE_INTERVAL = 150;
export const CATALOG_FIELDS = {
  catalogReset: [],
  catalogPage: ["start", "total", "entries"],
  catalogNext: ["start"],
  requestFile: ["index"],
  requestUnavailable: ["index"],
  thumbRequest: ["index"],
  thumbPart: [
    "index",
    "kind",
    "width",
    "height",
    "size",
    "part",
    "parts",
    "data",
  ],
  thumbNone: ["index"],
};

export class ShareCatalog {
  #outgoing;
  #incoming;
  #timer;
  #thumbnails;

  constructor({
    send,
    allowed,
    onFiles,
    onError,
    offer,
    thumbnail,
    onThumbnail,
    busy,
  }) {
    Object.assign(this, { send, allowed, onFiles, onError, offer });
    this.#thumbnails = new ShareThumbnails({
      send,
      make: thumbnail,
      onThumbnail,
      busy,
    });
  }

  publish(files, maxMessageSize) {
    if (!this.allowed("send") || this.#outgoing?.files === files) return;
    if (this.#outgoing) {
      clearTimeout(this.#timer);
      this.#timer = undefined;
      const previous = this.#outgoing;
      this.#outgoing = undefined;
      this.send(previous.id, "catalogReset", {});
    }
    if (!files.length) return;
    const pages = new Map();
    const limit = Math.min(PAGE_BYTES, maxMessageSize - 256);
    let page = [];
    let start = 0;
    let used = 2;
    for (const { source, path } of files) {
      const entry = { path, size: source.size };
      const size = catalogEntryBytes(path, source.size);
      requireValue(
        size + 2 <= limit,
        "This connection cannot carry the file list.",
      );
      if (used + size > limit) {
        pages.set(start, page);
        start += page.length;
        page = [];
        used = 2;
      }
      used += size;
      page.push(entry);
    }
    pages.set(start, page);
    this.#outgoing = { id: newId(), files, pages, next: 0 };
    this.#page(0);
  }

  #page(start) {
    const outgoing = this.#outgoing;
    const entries = outgoing.pages.get(start);
    outgoing.next = start + entries.length;
    this.send(outgoing.id, "catalogPage", {
      start,
      total: outgoing.files.length,
      entries,
    });
  }

  request(index) {
    const incoming = this.#incoming;
    requireValue(
      this.allowed("receive") &&
        incoming?.entries[index] &&
        incoming.requested === undefined,
    );
    incoming.requested = index;
    try {
      this.send(incoming.id, "requestFile", { index });
    } catch (error) {
      this.clearRequest();
      throw error;
    }
  }

  clearRequest() {
    if (this.#incoming) delete this.#incoming.requested;
  }

  takeRequest(path, size) {
    const incoming = this.#incoming;
    const index = incoming?.requested;
    if (index === undefined) return;
    const entry = incoming.entries[index];
    requireValue(entry.path === path && entry.size === size);
    delete incoming.requested;
    return index;
  }

  handle(type, payload) {
    const { transferId, start, total, entries, index } = payload;
    if (type === "thumbPart" || type === "thumbNone") {
      requireValue(this.allowed("receive"));
      let fields = null;
      if (type === "thumbPart") {
        fields = { ...payload };
        delete fields.transferId;
        delete fields.index;
      }
      this.#thumbnails.receive(transferId, index, fields);
      return;
    }
    if (type === "catalogReset") {
      requireValue(this.allowed("receive"));
      if (this.#incoming?.id === transferId) {
        this.#incoming = undefined;
        this.#thumbnails.reset();
        this.onFiles([]);
      }
      return;
    }
    if (type === "catalogPage") {
      requireValue(
        this.allowed("receive") &&
          Number.isInteger(total) &&
          total > 0 &&
          total <= MAX_FILES &&
          Array.isArray(entries) &&
          entries.length > 0,
      );
      this.#incoming ??= {
        id: transferId,
        total,
        paths: new PathSet(),
        entries: [],
        bytes: 2,
      };
      const incoming = this.#incoming;
      requireValue(
        incoming.id === transferId &&
          incoming.total === total &&
          start === incoming.entries.length &&
          start + entries.length <= total,
      );
      for (const entry of entries) {
        requireValue(
          entry &&
            Object.keys(entry).length === 2 &&
            Object.hasOwn(entry, "path") &&
            Number.isSafeInteger(entry.size) &&
            entry.size >= 0,
        );
        const path = incoming.paths.add(entry.path);
        incoming.bytes += catalogEntryBytes(path, entry.size);
        requireValue(incoming.bytes <= MAX_CATALOG_BYTES);
        incoming.entries.push({ path, size: entry.size });
      }
      if (incoming.entries.length < total)
        this.send(transferId, "catalogNext", {
          start: incoming.entries.length,
        });
      else {
        this.onFiles(incoming.entries);
        this.#thumbnails.start(transferId, incoming.entries);
      }
      return;
    }
    if (type === "requestUnavailable") {
      const incoming = this.#incoming;
      requireValue(this.allowed("receive") && incoming?.id === transferId);
      if (incoming.requested === index) {
        this.clearRequest();
        this.onError("This file is temporarily unavailable. Request it again.");
      }
      return;
    }
    const outgoing = this.#outgoing;
    requireValue(this.allowed("send"));
    if (outgoing?.id !== transferId) return;
    if (type === "thumbRequest") {
      requireValue(Number.isInteger(index) && outgoing.files[index]);
      void this.#thumbnails.serve(
        outgoing,
        index,
        () => this.#outgoing === outgoing && this.allowed("send"),
      );
      return;
    }
    if (type === "requestFile") {
      requireValue(Number.isInteger(index) && outgoing.files[index]);
      try {
        if (this.offer(outgoing.files[index], index)) return;
      } catch {
        // A previous file can still be draining when the next request arrives.
      }
      this.send(outgoing.id, "requestUnavailable", { index });
      return;
    }
    requireValue(
      outgoing.next === start && outgoing.pages.has(start) && !this.#timer,
    );
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      if (!this.allowed("send")) return;
      try {
        this.#page(start);
      } catch {
        this.onError("Couldn’t send the file list to this device.");
      }
    }, PAGE_INTERVAL);
  }

  close() {
    clearTimeout(this.#timer);
    this.#thumbnails.reset();
    this.#outgoing = this.#incoming = undefined;
  }
}
