import { MAX_PREVIEW_BYTES, MAX_PREVIEW_EDGE } from "./PreviewFrame.js";

const MIB = 1024 * 1024;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/avif",
]);
const MAX_IMAGE_SOURCE_BYTES = 32 * MIB;
const MAX_IMAGE_PIXELS = 100_000_000;
const MAX_PDF_SOURCE_BYTES = 64 * MIB;
const PREVIEW_TIMEOUT_MS = 6000;
const JPEG_QUALITIES = [0.72, 0.55, 0.4, 0.28];

/** Which preview a file can have, judged by the browser's own type guess. */
export function previewKind(source) {
  const type = String(source?.type ?? "").toLowerCase();
  if (IMAGE_TYPES.has(type)) return "image";
  if (type.startsWith("video/")) return "video";
  if (type === "application/pdf") return "pdf";
  return null;
}

function fit(width, height) {
  const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function newCanvas(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  // JPEG has no transparency, so transparent pixels become white.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size.width, size.height);
  return { canvas, context, ...size };
}

function paint(image, width, height) {
  const frame = newCanvas(fit(width, height));
  frame.context.drawImage(image, 0, 0, frame.width, frame.height);
  return frame;
}

function once(target, type, signal) {
  return new Promise((resolve, reject) => {
    const finish = (action, value) => {
      target.removeEventListener(type, onDone);
      target.removeEventListener("error", onError);
      signal.removeEventListener("abort", onAbort);
      action(value);
    };
    const onDone = () => finish(resolve);
    const onError = () => finish(reject, new Error("The file could not load."));
    const onAbort = () => finish(reject, new Error("The preview timed out."));
    if (signal.aborted) return onAbort();
    target.addEventListener(type, onDone, { once: true });
    target.addEventListener("error", onError, { once: true });
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function drawImage(source, signal) {
  if (source.size > MAX_IMAGE_SOURCE_BYTES) return null;
  const bitmap = await createImageBitmap(source);
  try {
    signal.throwIfAborted();
    if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) return null;
    return paint(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

async function drawVideo(source, signal) {
  const url = URL.createObjectURL(source);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    video.src = url;
    await once(video, "loadedmetadata", signal);
    if (!video.videoWidth || !video.videoHeight) return null;
    // A frame a little way in usually beats the black first frame.
    const target = Number.isFinite(video.duration)
      ? Math.min(1, video.duration / 10)
      : 0;
    if (target > 0) {
      video.currentTime = target;
      await once(video, "seeked", signal);
    } else if (video.readyState < 2) await once(video, "loadeddata", signal);
    return paint(video, video.videoWidth, video.videoHeight);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function drawPdf(source, signal) {
  if (source.size > MAX_PDF_SOURCE_BYTES) return null;
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc ||= new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const data = new Uint8Array(await source.arrayBuffer());
  signal.throwIfAborted();
  const task = getDocument({
    data,
    isEvalSupported: false,
    disableFontFace: true,
    enableXfa: false,
  });
  const stop = () => void task.destroy();
  signal.addEventListener("abort", stop, { once: true });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    signal.throwIfAborted();
    const natural = page.getViewport({ scale: 1 });
    const size = fit(natural.width, natural.height);
    const viewport = page.getViewport({ scale: size.width / natural.width });
    const frame = newCanvas(size);
    await page.render({
      canvas: frame.canvas,
      canvasContext: frame.context,
      viewport,
    }).promise;
    return frame;
  } finally {
    signal.removeEventListener("abort", stop);
    await task.destroy();
  }
}

const DRAW = { image: drawImage, video: drawVideo, pdf: drawPdf };

async function encode(frame, kind, signal) {
  for (const quality of JPEG_QUALITIES) {
    const blob = await new Promise((resolve) =>
      frame.canvas.toBlob(resolve, "image/jpeg", quality),
    );
    signal.throwIfAborted();
    if (blob?.type === "image/jpeg" && blob.size <= MAX_PREVIEW_BYTES)
      return {
        kind,
        width: frame.width,
        height: frame.height,
        bytes: new Uint8Array(await blob.arrayBuffer()),
      };
  }
  return null;
}

/**
 * Draws a small JPEG of an image, a video frame or a PDF's first page. A
 * preview is a courtesy: any failure, timeout or unsupported file gives null.
 */
export async function createFilePreview(source, signal) {
  const kind = previewKind(source);
  if (!kind) return null;
  const limit = new AbortController();
  const stop = () => limit.abort();
  const timer = setTimeout(stop, PREVIEW_TIMEOUT_MS);
  signal?.addEventListener("abort", stop, { once: true });
  try {
    const frame = await DRAW[kind](source, limit.signal);
    return frame ? await encode(frame, kind, limit.signal) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}
