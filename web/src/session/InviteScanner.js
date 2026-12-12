import { parseInvite } from "./Invite.js";

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_SIDE = 1024;

async function makeDecoder() {
  let native;
  try {
    if (
      (await globalThis.BarcodeDetector?.getSupportedFormats())?.includes(
        "qr_code",
      )
    )
      native = new globalThis.BarcodeDetector({ formats: ["qr_code"] });
  } catch {
    // Native format detection can be unavailable on this device.
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return async (source, width, height) => {
    if (native) {
      try {
        const matches = await native.detect(source);
        if (matches.length) return matches.map(({ rawValue }) => rawValue);
      } catch {
        native = undefined;
      }
    }
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const { default: jsQR } = await import("jsqr");
    const result = jsQR(pixels.data, pixels.width, pixels.height);
    return result ? [result.data] : [];
  };
}

// Fills `slot` (the Scan tile's grid cell) with the scanner controls.
// Returns a function that closes it; pass true to fade out.
export function openScanner(slot, onInvite, onClose) {
  const panel = document.createElement("div");
  panel.className = "invite-scanner";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-labelledby", "scanner-title");
  panel.innerHTML = `<h2 class="visually-hidden" id="scanner-title">Scan a Bloop invite</h2>
    <div class="scan-stage" hidden>
      <video muted playsinline aria-label="Camera preview"></video>
      <button type="button" class="scan-icon scan-stage-close" data-stop aria-label="Stop camera" title="Stop camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <div class="connection-actions">
      <button type="button" class="secondary scan-icon" data-camera aria-label="Start camera" title="Start camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l1.5-2h7L17 7h3v12H4zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/></svg></button>
      <button type="button" class="secondary scan-icon" data-image aria-label="Choose QR image" title="Choose QR image"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 16l4.5-4.5 4 4 3-3L20 17M15.5 9h.01"/></svg></button>
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <button type="button" class="primary" data-open hidden>Open invitation</button>
      <button type="button" class="text-button scan-icon" data-close aria-label="Close" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div><p role="status"></p>`;
  slot.append(panel);
  const video = panel.querySelector("video");
  // While the camera is live only the preview shows, with its own close button.
  const stage = panel.querySelector(".scan-stage");
  const stageClose = panel.querySelector("[data-stop]");
  const actions = panel.querySelector(".connection-actions");
  const image = panel.querySelector("input");
  const status = panel.querySelector("p");
  const camera = panel.querySelector("[data-camera]");
  const imageButton = panel.querySelector("[data-image]");
  const open = panel.querySelector("[data-open]");
  const close = panel.querySelector("[data-close]");
  let closed = false;
  const decoder = makeDecoder();
  let stream;
  let timer;
  let version = 0;
  let invitation;

  function stop() {
    version++;
    clearTimeout(timer);
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = undefined;
    video.srcObject = null;
    stage.hidden = true;
    actions.hidden = false;
    camera.disabled = false;
  }

  function read(values) {
    invitation = values
      .map((value) => parseInvite(value, location.origin))
      .find(Boolean);
    open.hidden = !invitation;
    if (invitation) {
      stop();
      status.textContent = "Bloop invitation found.";
      open.focus();
    } else
      status.textContent = values.length
        ? "That QR code is for a different site or an invalid invite."
        : "No QR code found. Try another image or move closer.";
  }

  async function scan(current) {
    if (closed || current !== version) return;
    try {
      if (video.videoWidth) {
        const decode = await decoder;
        const values = await decode(video, video.videoWidth, video.videoHeight);
        if (current !== version || closed) return;
        if (values.length) read(values);
      }
    } catch {
      if (current !== version) return;
      stop();
      status.textContent =
        "The camera scan stopped. You can choose a QR image.";
    }
    if (current === version) timer = setTimeout(() => void scan(current), 280);
  }

  camera.onclick = async () => {
    stop();
    invitation = undefined;
    open.hidden = true;
    status.textContent = "Allow camera access to scan a QR code.";
    const current = version;
    camera.disabled = true;
    try {
      const selected = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 960 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (current !== version || closed) {
        for (const track of selected.getTracks()) track.stop();
        return;
      }
      stream = selected;
      stage.hidden = false;
      actions.hidden = true;
      video.srcObject = stream;
      await video.play();
      if (current !== version) return;
      status.textContent = "Hold the QR code in the camera preview.";
      stageClose.focus({ preventScroll: true });
      void scan(current);
    } catch {
      if (current !== version || closed) return;
      stop();
      status.textContent =
        "The camera is unavailable. Choose a QR image instead.";
    }
  };
  imageButton.onclick = () => image.click();
  // The preview's close button turns the camera off and returns to the choices.
  stageClose.onclick = () => {
    stop();
    status.textContent = "";
    camera.focus({ preventScroll: true });
  };
  image.onchange = async () => {
    const file = image.files[0];
    image.value = "";
    if (!file) return;
    stop();
    invitation = undefined;
    open.hidden = true;
    const current = version;
    let bitmap;
    try {
      if (
        file.size > MAX_IMAGE_BYTES ||
        !/^image\/(png|jpeg|webp)$/.test(file.type)
      )
        throw new Error("Unsupported QR image");
      bitmap = await createImageBitmap(file);
      if (current !== version || closed) return;
      const decode = await decoder;
      const values = await decode(bitmap, bitmap.width, bitmap.height);
      if (current === version && !closed) read(values);
    } catch {
      if (current === version && !closed)
        status.textContent =
          "Choose a readable PNG, JPEG, or WebP image up to 12 MiB.";
    } finally {
      bitmap?.close();
    }
  };
  function dismiss(fade = false) {
    if (closed) return;
    closed = true;
    version++;
    window.removeEventListener("pagehide", pagehide);
    const remove = () => {
      stop();
      panel.remove();
    };
    // The Scan tile fades back in underneath while this fades out.
    onClose();
    if (!fade || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return remove();
    panel.inert = true;
    panel
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 250,
        fill: "forwards",
      })
      .finished.then(remove, remove);
  }
  const pagehide = () => dismiss();
  window.addEventListener("pagehide", pagehide);
  close.onclick = () => dismiss(true);
  panel.onkeydown = (event) => {
    if (event.key !== "Escape") return;
    if (stage.hidden) dismiss(true);
    else stageClose.click();
  };
  open.onclick = () => {
    if (!invitation) return;
    const selected = invitation;
    dismiss();
    onInvite(selected);
  };
  camera.focus({ preventScroll: true });
  return dismiss;
}
