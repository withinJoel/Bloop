import { timeLeft } from "./TimeLeft.js";
import { showLocalThumbnail, showThumbnail } from "./Thumbnails.js";

const STATES = {
  preparing: "Preparing download…",
  checking: "Checking received bytes…",
  receipt: "Waiting for the browser download request…",
  downloadRequested: "Download requested",
  cancelled: "Transfer cancelled",
  failed: "Transfer failed",
};

export function bytes(value) {
  if (value < 1024) return value + " B";
  const units = ["KiB", "MiB", "GiB", "TiB", "PiB"];
  let index = -1;
  do {
    value /= 1024;
    index++;
  } while (value >= 1024 && index < units.length - 1);
  return value.toFixed(1) + " " + units[index];
}

export function mountTransfers(
  container,
  getPair,
  sharedFiles = [],
  cancelTransfer,
  onOffer = () => {},
) {
  container.innerHTML = `<button type="button" class="secondary" data-share hidden>Choose file to send</button>
    <input type="file" data-source hidden><p role="status" data-error></p>
    <div class="shared-files" hidden>
      <ul aria-label="Shared files"></ul>
      <details><summary>Options</summary>
        <label><input type="checkbox" data-recover> Allow disk recovery and reuse matching saved bytes until link expiry</label></details>
    </div><p data-completed role="status" hidden></p>
    <details hidden data-receipt><summary>Transfer receipts</summary><ul></ul></details>`;
  const share = container.querySelector("[data-share]");
  const source = container.querySelector("[data-source]");
  const error = container.querySelector("[data-error]");
  const catalog = container.querySelector(".shared-files");
  const list = catalog.querySelector("ul");
  const recover = catalog.querySelector("[data-recover]");
  const requested = new Set();
  const completed = container.querySelector("[data-completed]");
  const sent = new Set();
  const receipts = container.querySelector("[data-receipt]");
  let pending;
  let receiveBusy = false;
  // One file downloads at a time, so every button waits for the active one.
  const syncButtons = () => {
    for (const button of list.querySelectorAll("button"))
      button.disabled = receiveBusy || pending !== undefined;
  };
  const enableRequest = () => {
    clearTimeout(pending);
    pending = undefined;
    syncButtons();
  };
  function download(index) {
    try {
      const pair = getPair();
      if (!pair) throw new Error("Wait for the sender to reconnect.");
      pair.requestFile(index);
      error.textContent = "";
      pending = setTimeout(() => {
        pair.clearFileRequest();
        enableRequest();
        error.textContent = "The sender hasn’t responded. Try again.";
      }, 12000);
      syncButtons();
    } catch (failure) {
      error.textContent = failure.message;
    }
  }
  const fileKey = (path, size) => JSON.stringify([path, size]);
  function markRequested() {
    for (const item of list.children)
      item.toggleAttribute(
        "data-download-requested",
        requested.has(item.dataset.key),
      );
  }
  function fileRow({ path, size }, index) {
    const item = document.createElement("li");
    item.dataset.key = fileKey(path, size);
    const details = document.createElement("span");
    const name = document.createElement("bdi");
    name.textContent = path;
    const meta = document.createElement("small");
    meta.textContent = bytes(size);
    details.append(name, meta);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "shared-download";
    button.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
    button.setAttribute("aria-label", "Download " + path);
    button.title = "Download";
    button.onclick = () => download(index);
    item.append(details, button);
    return item;
  }
  share.onclick = () => source.click();
  source.onchange = () => {
    const file = source.files[0];
    source.value = "";
    if (!file) return;
    try {
      error.textContent = "";
      if (getPair()?.offer(file))
        void showLocalThumbnail(rows.send.section, file);
    } catch (failure) {
      error.textContent = failure.message;
    }
  };
  const rows = {};
  for (const direction of ["send", "receive"]) {
    const section = document.createElement("section");
    section.hidden = true;
    section.innerHTML = `<strong></strong><p role="status"></p><progress max="1"></progress><p data-stats></p><p class="visually-hidden" role="status" data-progress-announcement></p>
      <div class="connection-actions">
      <button type="button" class="secondary" data-pause>Pause</button>
      <button type="button" class="secondary" data-retain hidden>Stop and keep partial</button>
      <button type="button" class="text-button" data-cancel>Cancel</button></div>`;
    container.append(section);
    const el = (selector) => section.querySelector(selector);
    const row = {
      section,
      title: el("strong"),
      status: el("p"),
      stats: el("[data-stats]"),
      announcement: el("[data-progress-announcement]"),
      announcedAt: 0,
      announcedPercent: -10,
      progress: el("progress"),
      pause: el("[data-pause]"),
      retain: el("[data-retain]"),
      cancel: el("[data-cancel]"),
    };
    row.progress.setAttribute(
      "aria-label",
      direction === "send"
        ? "File bytes accepted by receiver"
        : "File bytes received",
    );
    row.pause.onclick = () => getPair()?.pause(direction);
    row.retain.onclick = () => getPair()?.retain();
    row.cancel.onclick = () => cancelTransfer(direction);
    rows[direction] = row;
  }
  return {
    access(canSend, fileError, files = sharedFiles) {
      sharedFiles = files;
      const sharedCount = sharedFiles.length;
      for (const source of sent)
        if (!sharedFiles.some((entry) => entry.source === source))
          sent.delete(source);
      share.hidden = !canSend || Boolean(sharedCount);
      completed.hidden = !canSend || !sharedCount;
      if (!completed.hidden)
        completed.textContent = `${sent.size} of ${sharedCount} downloads requested`;
      if (fileError) error.textContent = fileError;
    },
    files(entries) {
      catalog.hidden = !entries.length;
      list.replaceChildren(...entries.map(fileRow));
      markRequested();
      enableRequest();
    },
    // Rows are in the sender's list order, so the index finds the file.
    thumbnail(index, preview) {
      const item = list.children[index];
      if (item) showThumbnail(item, preview.blob);
    },
    dispose() {
      clearTimeout(pending);
    },
    // The accept decision is made in the session's offer prompt.
    accept(recover = false) {
      void getPair()?.accept(recover);
    },
    catalogError(message) {
      error.textContent = message;
      enableRequest();
    },
    update(direction, t) {
      const r = rows[direction];
      // A shared-list download has its picture in the list, not here.
      if (t.path !== undefined)
        r.section.querySelector(":scope > .file-thumb")?.remove();
      const done = [
        "downloadRequested",
        "cancelled",
        "retained",
        "failed",
      ].includes(t.state);
      if (direction === "send") share.disabled = !done;
      if (direction === "receive") {
        receiveBusy = !done;
        enableRequest();
        if (t.state === "downloadRequested" && t.catalogIndex !== undefined) {
          requested.add(fileKey(t.path, t.size));
          markRequested();
        }
      } else if (
        t.state === "downloadRequested" &&
        t.catalogIndex !== undefined
      ) {
        const entry = sharedFiles.find((item) => item.path === t.path);
        if (entry) sent.add(entry.source);
        completed.textContent = `${sent.size} of ${sharedFiles.length} downloads requested`;
      }
      if (t.state === "downloadRequested" && t.digest) {
        const item = document.createElement("li");
        item.textContent = `${direction === "send" ? "Peer reported" : "This browser requested"} download · ${t.name} · ${t.size} bytes · SHA-256 ${t.digest}`;
        receipts.querySelector("ul").prepend(item);
        if (receipts.querySelector("ul").children.length > 10)
          receipts.querySelector("ul").lastChild.remove();
        receipts.hidden = false;
      }
      r.section.hidden = false;
      r.section.dataset.state = t.state;
      r.section.toggleAttribute(
        "data-paused",
        Boolean(t.paused || t.remotePaused),
      );
      r.title.textContent =
        (direction === "send" ? "Sending " : "Receiving ") + (t.path ?? t.name);
      const status =
        t.message ??
        (t.paused && t.state === "streaming"
          ? "Paused on this device"
          : t.remotePaused && t.state === "streaming"
            ? "Paused on the other device"
            : (STATES[t.state] ??
              (t.state === "identifying"
                ? "Checking source identity…"
                : t.state === "streaming"
                  ? t.directDownload
                    ? "Streaming to browser downloads"
                    : "Transferring"
                  : direction === "send"
                    ? "Waiting for acceptance…"
                    : "Incoming file offer")));
      if (r.status.textContent !== status) r.status.textContent = status;
      r.progress.value = t.size
        ? t.written / t.size
        : Number(t.state === "downloadRequested");
      const percent = t.size ? Math.floor((t.written / t.size) * 100) : 0;
      const now = Date.now();
      if (
        t.state === "streaming" &&
        percent >= r.announcedPercent + 10 &&
        now - r.announcedAt >= 5000
      ) {
        r.announcement.textContent = `${direction === "send" ? "Sending" : "Receiving"}: ${percent}%`;
        r.announcedPercent = percent;
        r.announcedAt = now;
      }
      if (done) {
        r.announcedPercent = -10;
        r.announcedAt = 0;
      }
      const measuring =
        t.state === "streaming" && !t.paused && !t.remotePaused && t.speed > 0;
      r.stats.textContent =
        bytes(t.written) +
        " of " +
        bytes(t.size) +
        " received" +
        (measuring
          ? " · " +
            bytes(t.speed) +
            "/s · " +
            timeLeft((t.size - t.written) / t.speed)
          : "") +
        (t.durable !== undefined
          ? ` · Last verified disk offset: ${t.durable} bytes`
          : "") +
        (t.resumedFrom ? ` · Resumed from ${t.resumedFrom} bytes` : "");
      if (direction === "receive") {
        const offered = t.state === "offered";
        // Tapping Download already said yes. Other offers still ask.
        const chosen = t.catalogIndex !== undefined;
        if (offered && chosen)
          queueMicrotask(() => void getPair()?.accept(recover.checked));
        onOffer(
          offered && !chosen
            ? {
                name: t.path ?? t.name,
                size: bytes(t.size),
                preview: t.preview,
              }
            : null,
        );
      }
      r.retain.hidden =
        direction !== "receive" || t.state !== "streaming" || !t.durable;
      r.pause.hidden =
        t.state !== "streaming" || (!t.paused && t.written === t.size);
      r.pause.textContent = t.paused ? "Resume" : "Pause";
      r.cancel.hidden = done;
    },
  };
}
