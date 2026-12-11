const STATES = {
  preparing: "Preparing temporary storage…",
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

export function mountTransfers(container, getPair, sharedCount = 0) {
  container.innerHTML = `<button type="button" class="secondary" data-share hidden>Choose file to send</button>
    <input type="file" data-source hidden><p role="status" data-error></p>
    <div class="shared-files" hidden>
      <label>Shared files <select></select></label>
      <button type="button" class="secondary" data-request>Request file</button>
    </div><p data-completed role="status" hidden></p>`;
  const share = container.querySelector("[data-share]");
  const source = container.querySelector("[data-source]");
  const error = container.querySelector("[data-error]");
  const catalog = container.querySelector(".shared-files");
  const select = catalog.querySelector("select");
  const request = catalog.querySelector("button");
  const completed = container.querySelector("[data-completed]");
  const sent = new Set();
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
  for (const direction of ["send", "receive"]) {
    const section = document.createElement("section");
    section.hidden = true;
    section.innerHTML = `<strong></strong><p role="status"></p><progress max="1"></progress><p data-stats></p>
      <div class="connection-actions"><button type="button" class="primary" data-accept>Accept for download</button>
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
      accept: el("[data-accept]"),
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
    row.accept.onclick = () => void getPair()?.accept();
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
      share.hidden = !canSend || Boolean(sharedCount);
      completed.hidden = !canSend || !sharedCount;
      if (!completed.hidden && !completed.textContent)
        completed.textContent = `0 of ${sharedCount} files verified`;
      if (fileError) error.textContent = fileError;
    },
    files(entries) {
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
      const done = ["verified", "cancelled", "failed"].includes(t.state);
      if (direction === "send") share.disabled = !done;
      if (direction === "receive") {
        receiveBusy = !done;
        enableRequest();
        if (t.state === "verified" && t.catalogIndex !== undefined) {
          const option = select.options[t.catalogIndex];
          if (option && !option.disabled) {
            option.textContent += " · verified";
            option.disabled = true;
          }
          const next = Array.from(select.options).findIndex(
            (option) => !option.disabled,
          );
          select.selectedIndex = next;
          request.disabled = next === -1;
        }
      } else if (t.state === "verified" && t.catalogIndex !== undefined) {
        sent.add(t.catalogIndex);
        completed.textContent = `${sent.size} of ${sharedCount} files verified`;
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
      r.accept.hidden = direction !== "receive" || t.state !== "offered";
      r.pause.hidden =
        t.state !== "streaming" || (!t.paused && t.written === t.size);
      r.pause.textContent = t.paused ? "Resume" : "Pause";
      r.download.hidden = !["export", "exported"].includes(t.state);
      r.check.hidden = t.state !== "exported";
      r.cancel.hidden = done;
    },
  };
}
