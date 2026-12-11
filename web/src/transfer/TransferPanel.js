const STATES = {
  choosing: "Choosing a destination…",
  checking: "Checking received bytes…",
  verifying: "Checking saved file…",
  export: "Ready to download",
  exported: "Download requested. Select the saved copy to verify delivery.",
  receipt: "Waiting for the receiver to verify the saved file…",
  verified: "Saved and verified",
  cancelled: "Transfer cancelled",
  failed: "Transfer failed",
};

function bytes(value) {
  if (value < 1024) return value + " B";
  const units = ["KiB", "MiB", "GiB", "TiB", "PiB"];
  let index = -1;
  do {
    value /= 1024;
    index++;
  } while (value >= 1024 && index < units.length - 1);
  return value.toFixed(1) + " " + units[index];
}

export function mountTransfers(container, getPair) {
  container.innerHTML = `<button type="button" class="secondary" data-share hidden>Choose file to send</button>
    <input type="file" data-source hidden><p role="status" data-error></p>`;
  const share = container.querySelector("[data-share]");
  const source = container.querySelector("[data-source]");
  const error = container.querySelector("[data-error]");
  share.onclick = () => source.click();
  source.onchange = () => {
    const file = source.files[0];
    source.value = "";
    if (!file) return;
    try {
      error.textContent = "";
      getPair()?.offer(file);
    } catch (failure) {
      error.textContent = failure.message;
    }
  };
  const rows = {};
  for (const direction of ["send", "receive"]) {
    const section = document.createElement("section");
    section.hidden = true;
    section.innerHTML = `<strong></strong><p role="status"></p><progress max="1"></progress><p data-stats></p>
      <div class="connection-actions"><button type="button" class="primary" data-save>Choose where to save</button>
      <button type="button" class="secondary" data-pause>Pause</button>
      <button type="button" class="secondary" data-download>Download file</button>
      <button type="button" class="secondary" data-check>Verify saved copy</button>
      <input type="file" hidden>
      <button type="button" class="text-button" data-cancel>Cancel</button></div>`;
    container.append(section);
    const el = (selector) => section.querySelector(selector);
    const row = {
      section,
      title: el("strong"),
      status: el("p"),
      stats: el("[data-stats]"),
      progress: el("progress"),
      save: el("[data-save]"),
      pause: el("[data-pause]"),
      download: el("[data-download]"),
      check: el("[data-check]"),
      cancel: el("[data-cancel]"),
    };
    row.progress.setAttribute(
      "aria-label",
      direction === "send"
        ? "Sent file written by receiver"
        : "Received file written",
    );
    if (typeof globalThis.showSaveFilePicker !== "function")
      row.save.textContent = "Accept for download";
    row.save.onclick = () => void getPair()?.accept();
    row.pause.onclick = () => getPair()?.pause(direction);
    row.cancel.onclick = () => getPair()?.cancel(direction);
    row.download.onclick = () => getPair()?.download();
    const input = el("input");
    row.check.onclick = () => input.click();
    input.onchange = () => {
      if (input.files[0]) void getPair()?.verifySaved(input.files[0]);
      input.value = "";
    };
    rows[direction] = row;
  }
  return {
    access(canSend, fileError) {
      share.hidden = !canSend;
      if (fileError) error.textContent = fileError;
    },
    update(direction, t) {
      const r = rows[direction];
      const done = ["verified", "cancelled", "failed"].includes(t.state);
      if (direction === "send") share.disabled = !done;
      r.section.hidden = false;
      r.section.dataset.state = t.state;
      r.section.toggleAttribute(
        "data-paused",
        Boolean(t.paused || t.remotePaused),
      );
      r.title.textContent =
        (direction === "send" ? "Sending " : "Receiving ") + t.name;
      const status =
        t.message ??
        (t.paused && t.state === "streaming"
          ? "Paused on this device"
          : t.remotePaused && t.state === "streaming"
            ? "Paused on the other device"
            : (STATES[t.state] ??
              (t.state === "streaming"
                ? "Transferring"
                : direction === "send"
                  ? "Waiting for acceptance…"
                  : "Incoming file offer")));
      if (r.status.textContent !== status) r.status.textContent = status;
      r.progress.value = t.size
        ? t.written / t.size
        : Number(t.state === "verified");
      const measuring =
        t.state === "streaming" && !t.paused && !t.remotePaused && t.speed > 0;
      r.stats.textContent =
        bytes(t.written) +
        " of " +
        bytes(t.size) +
        " written" +
        (measuring
          ? " · " +
            bytes(t.speed) +
            "/s · " +
            Math.ceil((t.size - t.written) / t.speed) +
            " s remaining"
          : "");
      r.save.hidden = direction !== "receive" || t.state !== "offered";
      r.pause.hidden =
        t.state !== "streaming" || (!t.paused && t.written === t.size);
      r.pause.textContent = t.paused ? "Resume" : "Pause";
      r.download.hidden = !["export", "exported"].includes(t.state);
      r.check.hidden = t.state !== "exported";
      r.cancel.hidden = done;
    },
  };
}
