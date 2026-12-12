const STATES = {
  preparing: "Preparing download…",
  checking: "Checking received bytes…",
  receipt: "Waiting for the browser download request…",
  downloadRequested: "Download requested",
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

export function mountTransfers(
  container,
  getPair,
  sharedFiles = [],
  cancelTransfer,
) {
  container.innerHTML = `<button type="button" class="secondary" data-share hidden>Choose file to send</button>
    <input type="file" data-source hidden><p role="status" data-error></p>
    <div class="shared-files" hidden>
      <label>Shared files <select></select></label>
      <button type="button" class="secondary" data-request>Request file</button>
    </div><p data-completed role="status" hidden></p>
    <details hidden data-receipt><summary>Transfer receipts</summary><ul></ul></details>`;
  const share = container.querySelector("[data-share]");
  const source = container.querySelector("[data-source]");
  const error = container.querySelector("[data-error]");
  const catalog = container.querySelector(".shared-files");
  const select = catalog.querySelector("select");
  const request = catalog.querySelector("button");
  const completed = container.querySelector("[data-completed]");
  const sent = new Set();
  const receipts = container.querySelector("[data-receipt]");
  let pending;
  let receiveBusy = false;
  const enableRequest = () => {
    clearTimeout(pending);
    pending = undefined;
    request.disabled = receiveBusy;
  };
  request.onclick = () => {
    try {
      const pair = getPair();
      if (!pair) throw new Error("Wait for the sender to reconnect.");
      pair.requestFile(select.selectedIndex);
      error.textContent = "";
      request.disabled = true;
      pending = setTimeout(() => {
        pair.clearFileRequest();
        enableRequest();
        error.textContent = "The sender hasn’t responded. Try again.";
      }, 12000);
    } catch (failure) {
      error.textContent = failure.message;
    }
  };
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
  let catalogEntries = [];
  for (const direction of ["send", "receive"]) {
    const section = document.createElement("section");
    section.hidden = true;
    section.innerHTML = `<strong></strong><p role="status"></p><progress max="1"></progress><p data-stats></p><p class="visually-hidden" role="status" data-progress-announcement></p>
      <div class="connection-actions"><button type="button" class="primary" data-accept>Accept for download</button>
      <label data-recovery><input type="checkbox"> Allow disk recovery and reuse matching saved bytes until link expiry</label>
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
      accept: el("[data-accept]"),
      recovery: el("[data-recovery]"),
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
    row.accept.onclick = () =>
      void getPair()?.accept(row.recovery.querySelector("input").checked);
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
      catalogEntries = entries;
      catalog.hidden = !entries.length;
      select.replaceChildren(
        ...entries.map(
          ({ path, size }) => new Option(`${path} (${bytes(size)})`),
        ),
      );
      enableRequest();
    },
    dispose() {
      clearTimeout(pending);
    },
    catalogError(message) {
      error.textContent = message;
      enableRequest();
    },
    update(direction, t) {
      const r = rows[direction];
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
          const index = catalogEntries.findIndex(
            (entry) => entry.path === t.path && entry.size === t.size,
          );
          const option = select.options[index];
          if (option && !option.hasAttribute("data-download-requested")) {
            option.textContent += " · download requested";
            option.setAttribute("data-download-requested", "");
          }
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
            Math.ceil((t.size - t.written) / t.speed) +
            " s remaining"
          : "") +
        (t.durable !== undefined
          ? ` · Last verified disk offset: ${t.durable} bytes`
          : "") +
        (t.resumedFrom ? ` · Resumed from ${t.resumedFrom} bytes` : "");
      r.accept.hidden = direction !== "receive" || t.state !== "offered";
      r.recovery.hidden = r.accept.hidden;
      r.retain.hidden =
        direction !== "receive" || t.state !== "streaming" || !t.durable;
      r.pause.hidden =
        t.state !== "streaming" || (!t.paused && t.written === t.size);
      r.pause.textContent = t.paused ? "Resume" : "Pause";
      r.cancel.hidden = done;
    },
  };
}
