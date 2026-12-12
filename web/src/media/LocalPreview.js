const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/ogg", "video/quicktime"];
const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/aac",
  "audio/flac",
  "audio/webm",
  "audio/x-m4a",
];

export function mountLocalPreview(root) {
  root.innerHTML = `<summary>Preview a local file</summary>
    <label>Photo, video or audio
      <input type="file" accept="${[...IMAGE_TYPES, ...VIDEO_TYPES, ...AUDIO_TYPES].join(",")}">
    </label>
    <div class="call-preview"></div>
    <button type="button" class="text-button" hidden>Clear preview</button>
    <p role="status"></p>`;
  const input = root.querySelector("input");
  const status = root.querySelector("p");
  const stage = root.querySelector(".call-preview");
  const remove = root.querySelector("button");
  let url;
  let element;

  function clear() {
    if (element) {
      element.onloadeddata = element.onload = element.onerror = null;
      element.pause?.();
      element.removeAttribute("src");
      element.load?.();
      element.remove();
    }
    if (url) URL.revokeObjectURL(url);
    url = element = undefined;
    remove.hidden = true;
    input.value = "";
    status.textContent = "";
  }

  input.onchange = () => {
    const file = input.files[0];
    clear();
    if (!file) return;
    const type = file.type.toLowerCase();
    const tag = IMAGE_TYPES.includes(type)
      ? "img"
      : VIDEO_TYPES.includes(type)
        ? "video"
        : AUDIO_TYPES.includes(type)
          ? "audio"
          : null;
    if (!tag) {
      status.textContent = "Choose a supported photo, video or audio file.";
      return;
    }
    element = document.createElement(tag);
    const current = element;
    if (tag === "img") element.alt = "Local photo preview";
    else {
      if (!element.canPlayType(type)) {
        clear();
        status.textContent =
          "This browser can’t play the selected file format.";
        return;
      }
      element.controls = true;
      element.preload = "metadata";
      element.playsInline = true;
      element.setAttribute("aria-label", "Local media preview");
    }
    const ready = () => {
      if (element === current)
        status.textContent = "Preview stays on this device.";
    };
    element.onloadeddata = element.onload = ready;
    element.onerror = () => {
      if (element !== current) return;
      clear();
      status.textContent = "This browser couldn’t open the selected file.";
    };
    url = URL.createObjectURL(file);
    element.src = url;
    stage.append(element);
    remove.hidden = false;
  };
  remove.onclick = () => {
    clear();
    input.focus();
  };
  root.ontoggle = () => {
    if (!root.open) clear();
  };
  return clear;
}
