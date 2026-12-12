import {
  MAX_ROOM_TEXT,
  renderRoomContent,
  safeRoomLink,
} from "./RoomProtocol.js";
import { LocationShare } from "./LocationShare.js";
import "./RoomPanel.css";

// Material icons (Apache 2.0), filled, drawn with currentColor.
const ICONS = {
  send: "M2.01 21 23 12 2.01 3 2 10l15 2-15 2z",
  pin: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z",
  copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
  download: "M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z",
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[name]}"/></svg>`;
// One tap shares a live location. It stops by itself after this long.
const LOCATION_DURATION = 900000;

export function mountRoomPanel(
  root,
  { signal, isOwner, peerName, canCall, openCall },
) {
  root.innerHTML = `<section class="room-panel" hidden>
    <div class="room-head">
      <h2 tabindex="-1">Messages and requests</h2>
      <button type="button" class="room-icon" data-export disabled aria-label="Export recent messages" title="Export recent messages">${icon("download")}</button>
    </div>
    <ol class="room-history" role="log" aria-label="Recent messages" tabindex="0"></ol>
    <p role="status" data-typing></p>
    <form class="room-composer" autocomplete="off">
      <fieldset>
        <legend>Send a message</legend>
        <div class="room-to">
          <span aria-hidden="true">To</span>
          <span class="select-wrap"><select data-room-target aria-label="To"></select></span>
        </div>
        <div class="room-input-row">
          <textarea rows="1" maxlength="${MAX_ROOM_TEXT}" spellcheck="false" aria-label="Message" placeholder="Message"></textarea>
          <button type="button" class="room-icon" data-location-toggle hidden aria-label="Share location" title="Share location">${icon("pin")}</button>
          <button type="submit" class="room-icon room-send" aria-label="Send message" title="Send message">${icon("send")}</button>
        </div>
      </fieldset>
    </form>
    <p role="status" data-location-status></p>
    <ul data-locations aria-label="Shared locations"></ul>
    <div data-manual-copy hidden><label>Text to copy manually
      <textarea readonly rows="2"></textarea></label>
      <button type="button" class="text-button">Done</button></div>
    ${
      isOwner
        ? ""
        : `<form class="room-request" aria-label="Request anything">
      <label>Ask the sender for <select><option value="file">A file</option>
        <option value="screen">Their screen</option><option value="camera">Their camera</option></select></label>
      <button type="submit" class="secondary">Send request</button>
    </form>`
    }
    <ul class="room-requests" aria-label="Sharing requests" hidden></ul>
    <p role="status" data-room-status></p>
  </section>`;
  const details = root.querySelector(".room-panel");
  const history = root.querySelector(".room-history");
  const typing = root.querySelector("[data-typing]");
  const form = root.querySelector(".room-composer");
  const target = form.querySelector("[data-room-target]");
  const draft = form.querySelector("textarea");
  const manualCopy = root.querySelector("[data-manual-copy]");
  const copyField = manualCopy.querySelector("textarea");
  const exportButton = root.querySelector("[data-export]");
  const requestForm = root.querySelector(".room-request");
  const requests = root.querySelector(".room-requests");
  const status = root.querySelector("[data-room-status]");
  const messages = new Map();
  const requestRows = new Map();
  let conversation;
  let targetOptions = "";
  let manualEntry;
  const exportUrls = new Map();
  // Where the live location goes: "group" or one device. Fixed when sharing
  // starts, so changing the To list afterwards doesn't redirect it.
  let locationTarget;
  const locationButton = root.querySelector("[data-location-toggle]");
  const locationStatus = root.querySelector("[data-location-status]");
  const locationList = root.querySelector("[data-locations]");

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function targetLabel(id) {
    return id === "group" ? "everyone" : peerName(id);
  }

  const locationShare = new LocationShare({
    geolocation: globalThis.isSecureContext ? navigator.geolocation : null,
    onPosition(position) {
      if (!conversation?.sendLocation(locationTarget, position)) {
        locationShare.stop("Location could not be sent. Check the connection.");
        return;
      }
      setText(
        locationStatus,
        `Sharing your live location with ${targetLabel(locationTarget)}. Tap the pin to stop.`,
      );
    },
    onStatus(message, stillActive = false) {
      setText(locationStatus, message);
      if (stillActive) return;
      if (locationTarget) conversation?.stopLocation(locationTarget);
      locationTarget = undefined;
      syncLocationButton();
    },
  });

  function canLocate(id) {
    const peers = conversation?.locationPeers ?? [];
    return id === "group" ? peers.length > 0 : peers.includes(id);
  }

  function syncLocationButton() {
    const active = Boolean(locationShare.active);
    const label = active ? "Stop sharing location" : "Share location";
    locationButton.toggleAttribute("data-active", active);
    locationButton.setAttribute("aria-label", label);
    locationButton.title = label;
    locationButton.disabled = !active && !canLocate(target.value);
  }

  locationButton.onclick = () => {
    if (locationShare.active) {
      locationShare.stop();
      return;
    }
    if (!canLocate(target.value)) {
      setText(locationStatus, "Choose someone who can receive locations.");
      return;
    }
    locationTarget = target.value;
    setText(locationStatus, "Waiting for location permission…");
    if (!locationShare.start({ live: true, duration: LOCATION_DURATION }))
      locationTarget = undefined;
    syncLocationButton();
  };

  function button(label, action, name) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = name ? "room-copy" : "text-button";
    if (name) {
      element.innerHTML = icon(name);
      element.setAttribute("aria-label", label);
      element.title = label;
    } else element.textContent = label;
    element.onclick = action;
    return element;
  }

  function clearManualCopy() {
    manualEntry = undefined;
    copyField.value = "";
    manualCopy.hidden = true;
    status.textContent = "";
  }

  manualCopy.querySelector("button").onclick = () => {
    clearManualCopy();
    exportButton.focus();
  };

  async function copy(entry) {
    clearManualCopy();
    try {
      await navigator.clipboard.writeText(entry.text);
      if (!signal.aborted) status.textContent = "Text copied.";
    } catch {
      if (signal.aborted || !conversation.history.includes(entry)) return;
      manualEntry = entry;
      manualCopy.hidden = false;
      copyField.value = entry.text;
      copyField.focus();
      copyField.select();
      status.textContent =
        "Use your device’s Copy command on the selected text.";
    }
  }

  function renderHistory() {
    const entries = new Set(conversation.history);
    if (manualEntry && !entries.has(manualEntry)) clearManualCopy();
    const atEnd =
      history.scrollHeight - history.scrollTop - history.clientHeight < 24;
    for (const [entry, row] of messages) {
      if (entries.has(entry)) continue;
      if (row.item.contains(document.activeElement)) history.focus();
      row.item.remove();
      messages.delete(entry);
    }
    for (const entry of entries) {
      let row = messages.get(entry);
      if (!row) {
        const item = document.createElement("li");
        const meta = document.createElement("div");
        meta.className = "room-meta";
        const author = document.createElement("bdi");
        const audience = document.createElement("span");
        const delivery = document.createElement("small");
        author.textContent = entry.name;
        audience.textContent =
          entry.audience === "group" ? "· Everyone" : "· Private";
        meta.append(
          author,
          audience,
          button("Copy text", () => void copy(entry), "copy"),
        );
        item.append(meta, renderRoomContent(document, entry), delivery);
        row = { item, delivery };
        messages.set(entry, row);
        history.append(item);
      }
      setText(
        row.delivery,
        entry.recipients
          ? Object.values(entry.recipients)
              .map(({ name, status }) => `${name}: ${status}`)
              .join(" · ")
          : "",
      );
    }
    if (atEnd) history.scrollTop = history.scrollHeight;
    exportButton.disabled = !entries.size;
  }

  function requestRow(request) {
    const item = document.createElement("li");
    const description = document.createElement("p");
    const chooseFile = document.createElement("input");
    chooseFile.type = "file";
    chooseFile.hidden = true;
    chooseFile.onchange = () => {
      const file = chooseFile.files[0];
      chooseFile.value = "";
      if (!file) return;
      try {
        if (conversation.offerFile(request, file)) return;
      } catch (error) {
        status.textContent = error.message;
        return;
      }
      status.textContent =
        "Couldn’t offer the file. Check the connection and try again.";
    };
    const decision = (approved) => {
      if (!conversation.decide(request, approved))
        status.textContent =
          "Couldn’t send the decision. Check the connection and try again.";
    };
    const approve = button("Approve request", () => decision(true));
    const reject = button("Reject request", () => decision(false));
    const choose = button("Choose file for request", () => chooseFile.click());
    const call = button("Open call controls", () => openCall(request.peerId));
    item.append(description, approve, reject, choose, chooseFile, call);
    requests.append(item);
    return { item, description, approve, reject, choose, call };
  }

  function renderRequests() {
    const current = new Set(conversation.requests);
    for (const [request, row] of requestRows) {
      if (current.has(request)) continue;
      if (row.item.contains(document.activeElement))
        details.querySelector("h2").focus();
      row.item.remove();
      requestRows.delete(request);
    }
    for (const request of current) {
      const { incoming, resource, status: state, peerId } = request;
      const row = requestRows.get(request) ?? requestRow(request);
      requestRows.set(request, row);
      const canOfferFile =
        resource === "file" && incoming && conversation.canOfferFile(request);
      const waiting = incoming && state === "pending";
      row.approve.hidden = row.reject.hidden = !waiting;
      row.approve.disabled = resource === "file" && !canOfferFile;
      row.choose.hidden = !canOfferFile || state !== "approved";
      row.call.hidden =
        resource === "file" || state !== "approved" || !canCall(peerId);
      const next =
        resource === "file"
          ? incoming
            ? "Choose a file to offer."
            : "The sender can now choose a file."
          : canCall(peerId)
            ? "Use the call controls to choose what to share."
            : "Both devices need a live connection with call permission.";
      setText(
        row.description,
        `${incoming ? "From" : "To"} ${peerName(peerId)} · ${resource} request · ${state}.${
          state === "approved"
            ? ` ${next}`
            : waiting && resource === "file" && !canOfferFile
              ? " This device needs permission to receive files."
              : ""
        }`,
      );
      if (
        row.item.contains(document.activeElement) &&
        document.activeElement.hidden
      ) {
        if (!row.choose.hidden) row.choose.focus();
        else if (!row.call.hidden) row.call.focus();
        else details.querySelector("h2").focus();
      }
    }
    requests.hidden = !current.size;
  }

  function update() {
    if (!conversation || signal.aborted) return;
    const peers = conversation.peers;
    details.hidden = !peers.length && !conversation.history.length;
    const options = peers.length
      ? [["group", "Everyone"], ...peers.map((id) => [id, peerName(id)])]
      : [];
    const serialized = JSON.stringify(options);
    if (serialized !== targetOptions) {
      const selected = target.value;
      targetOptions = serialized;
      target.replaceChildren(
        ...options.map(([id, label]) => new Option(label, id)),
      );
      target.value = options.some(([id]) => id === selected)
        ? selected
        : options.length
          ? "group"
          : "";
    }
    const locationPeers = conversation.locationPeers;
    if (
      locationTarget &&
      (locationTarget === "group"
        ? !locationPeers.length
        : !locationPeers.includes(locationTarget))
    )
      locationShare.stop(
        "Location sharing stopped because the device disconnected.",
      );
    locationButton.hidden = !locationPeers.length && !locationShare.active;
    syncLocationButton();
    locationList.replaceChildren();
    for (const position of conversation.locations.values()) {
      const item = document.createElement("li");
      const text = document.createElement("p");
      text.textContent = `${position.name ?? peerName(position.peerId)}: ${position.latitude.toFixed(6)}, ${position.longitude.toFixed(6)} · accuracy ${Math.round(position.accuracy)} m · ${new Date(position.timestamp).toLocaleString()}`;
      const link = document.createElement("a");
      link.textContent = "Open in OpenStreetMap";
      link.href = `https://www.openstreetmap.org/?mlat=${position.latitude}&mlon=${position.longitude}#map=16/${position.latitude}/${position.longitude}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      item.append(text, link);
      locationList.append(item);
    }
    form.querySelector("fieldset").disabled = !peers.length;
    setText(
      typing,
      conversation.typingNames.length
        ? `${[...new Set(conversation.typingNames)].join(", ")} typing…`
        : "",
    );
    if (requestForm)
      requestForm.querySelector("button").disabled =
        !peers.length ||
        conversation.requests.some(({ status }) => status === "pending");
    renderHistory();
    renderRequests();
  }

  target.onchange = syncLocationButton;
  draft.oninput = () => {
    if (draft.value.trim()) conversation?.sendTyping(target.value);
  };
  // Enter sends, Shift+Enter starts a new line.
  draft.onkeydown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    form.requestSubmit();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const text = draft.value;
    if (!text.trim()) return;
    // A message that is just a web address is sent as a link.
    const link = safeRoomLink(text.trim());
    if (
      !conversation?.sendMessage(
        target.value,
        link ? "link" : "text",
        link ? text.trim() : text,
      )
    ) {
      status.textContent =
        "Message couldn’t be sent. Check the connection and message length.";
      return;
    }
    draft.value = "";
    status.textContent = "";
  };

  if (requestForm)
    requestForm.onsubmit = (event) => {
      event.preventDefault();
      status.textContent = conversation?.request(
        conversation.peers[0],
        requestForm.querySelector("select").value,
      )
        ? ""
        : "Couldn’t send the request. Check the connection and try again.";
    };

  exportButton.onclick = () => {
    const entries = conversation.history.map(
      ({ name, audience, kind, text, recipients }) => ({
        name,
        audience,
        kind,
        text,
        ...(recipients && { recipients: Object.values(recipients) }),
      }),
    );
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Bloop-Messages.json";
    link.click();
    const timer = setTimeout(() => {
      URL.revokeObjectURL(url);
      exportUrls.delete(url);
    }, 1000);
    exportUrls.set(url, timer);
  };

  signal.addEventListener(
    "abort",
    () => {
      locationShare.stop();
      for (const [url, timer] of exportUrls) {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      }
      exportUrls.clear();
      locationList.replaceChildren();
      details.hidden = true;
      draft.value = "";
      clearManualCopy();
      history.replaceChildren();
      requests.replaceChildren();
      messages.clear();
      requestRows.clear();
      conversation = undefined;
    },
    { once: true },
  );
  return {
    bind(value) {
      conversation = value;
      update();
    },
    update,
  };
}
