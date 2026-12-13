// One small picture per file, drawn once and shared by the sender's own list
// and every recipient who asks for it.
import { createFilePreview } from "./FilePreview.js";

const cache = new WeakMap();
// One at a time, so a large selection doesn't decode everything together.
let queue = Promise.resolve();

export function thumbnailFor(source) {
  let result = cache.get(source);
  if (!result) {
    result = queue.then(() => createFilePreview(source));
    queue = result.catch(() => null);
    cache.set(source, result);
  }
  return result;
}

// Puts the picture at the start of a row, replacing any earlier one.
export function showThumbnail(row, blob) {
  row.querySelector(":scope > .file-thumb")?.remove();
  const image = document.createElement("img");
  image.className = "file-thumb";
  image.alt = "";
  const url = URL.createObjectURL(blob);
  image.onload = image.onerror = () => URL.revokeObjectURL(url);
  image.src = url;
  row.prepend(image);
}

export async function showLocalThumbnail(row, source) {
  const preview = await thumbnailFor(source);
  if (preview && row.isConnected)
    showThumbnail(row, new Blob([preview.bytes], { type: "image/jpeg" }));
}
