import { PreviewAssembler, previewFrames } from "./PreviewFrame.js";

export const MAX_THUMBNAILS = 48;
// Slow enough to leave room on the control channel for transfer messages.
const FRAME_INTERVAL = 150;
const PREVIEWABLE =
  /\.(jpe?g|png|webp|gif|bmp|avif|mp4|webm|mov|m4v|ogv|pdf)$/i;

/**
 * Small pictures for a shared file list. The receiver asks for one file at a
 * time; the sender answers in parts and waits while a file is transferring.
 */
export class ShareThumbnails {
  #wanted;

  constructor({ send, make, onThumbnail, busy, interval = FRAME_INTERVAL }) {
    Object.assign(this, { send, make, onThumbnail, busy, interval });
  }

  // Receiver: the whole list has arrived.
  start(id, entries) {
    const queue = entries
      .flatMap(({ path }, index) => (PREVIEWABLE.test(path) ? [index] : []))
      .slice(0, MAX_THUMBNAILS);
    this.#wanted = { id, queue };
    this.#next();
  }

  #next() {
    const wanted = this.#wanted;
    wanted.index = wanted.queue.shift();
    if (wanted.index === undefined) return;
    wanted.assembler = new PreviewAssembler();
    try {
      this.send(wanted.id, "thumbRequest", { index: wanted.index });
    } catch {
      // A picture is a courtesy. The list works without it.
    }
  }

  // Receiver: one part, or null when the sender has no picture.
  receive(id, index, fields) {
    const wanted = this.#wanted;
    if (wanted?.id !== id || wanted.index !== index) return;
    if (fields) {
      const preview = wanted.assembler.add(fields);
      if (preview === undefined) return;
      if (preview) this.onThumbnail(index, preview);
    }
    this.#next();
  }

  reset() {
    this.#wanted = undefined;
  }

  // Sender. `current` turns false when the list or permission changes.
  async serve(list, index, current) {
    if (list.serving) return;
    list.serving = true;
    const pause = () =>
      new Promise((resolve) => setTimeout(resolve, this.interval));
    try {
      const preview = await this.make(list.files[index].source);
      const frames = preview ? previewFrames(preview) : [];
      for (const fields of frames) {
        do await pause();
        while (current() && this.busy());
        if (!current()) return;
        this.send(list.id, "thumbPart", { index, ...fields });
      }
      if (!frames.length && current())
        this.send(list.id, "thumbNone", { index });
    } catch {
      try {
        if (current()) this.send(list.id, "thumbNone", { index });
      } catch {
        // The connection is busy or gone.
      }
    } finally {
      list.serving = false;
    }
  }
}
