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

export function openScanner(root, onInvite) {
  const dialog = document.createElement("dialog");
  dialog.className = "invite-scanner";
  dialog.setAttribute("aria-labelledby", "scanner-title");
  dialog.innerHTML = `<h2 id="scanner-title">Scan a Bloop invite</h2>
    <video muted playsinline hidden aria-label="Camera preview"></video>
    <div class="connection-actions">
      <button type="button" class="secondary" data-camera>Start camera</button>
      <button type="button" class="secondary" data-image>Choose QR image</button>
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <button type="button" class="primary" data-open hidden>Open invitation</button>
      <button type="button" class="text-button" data-close>Close</button>
    </div><p role="status"></p>`;
  root.append(dialog);
  const video = dialog.querySelector("video");
  const image = dialog.querySelector("input");
  const status = dialog.querySelector("p");
  const camera = dialog.querySelector("[data-camera]");
  const imageButton = dialog.querySelector("[data-image]");
  const open = dialog.querySelector("[data-open]");
  const close = dialog.querySelector("[data-close]");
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
    video.hidden = true;
    camera.disabled = false;
    camera.textContent = "Start camera";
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
    if (!dialog.open || current !== version) return;
    try {
      if (video.videoWidth) {
        const decode = await decoder;
        const values = await decode(video, video.videoWidth, video.videoHeight);
        if (current !== version || !dialog.open) return;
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
      if (current !== version || !dialog.open) {
        for (const track of selected.getTracks()) track.stop();
        return;
      }
      stream = selected;
      video.hidden = false;
      video.srcObject = stream;
      await video.play();
      if (current !== version) return;
      status.textContent = "Hold the QR code in the camera preview.";
      void scan(current);
    } catch {
      if (current !== version || !dialog.open) return;
      stop();
      status.textContent =
        "The camera is unavailable. Choose a QR image instead.";
    }
  };
  imageButton.onclick = () => image.click();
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
      if (current !== version || !dialog.open) return;
      const decode = await decoder;
      const values = await decode(bitmap, bitmap.width, bitmap.height);
      if (current === version && dialog.open) read(values);
    } catch {
      if (current === version && dialog.open)
        status.textContent =
          "Choose a readable PNG, JPEG, or WebP image up to 12 MiB.";
    } finally {
      bitmap?.close();
    }
  };
  const pagehide = () => {
    stop();
    if (dialog.open) dialog.close();
  };
  window.addEventListener("pagehide", pagehide);
  dialog.addEventListener(
    "close",
    () => {
      stop();
      window.removeEventListener("pagehide", pagehide);
      dialog.remove();
    },
    { once: true },
  );
  close.onclick = () => {
    stop();
    dialog.close();
  };
  dialog.addEventListener("cancel", stop);
  open.onclick = () => {
    if (!invitation) return;
    const selected = invitation;
    dialog.close();
    onInvite(selected);
  };
  dialog.showModal();
}
