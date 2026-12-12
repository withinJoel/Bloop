import {
  MAX_ROOM_TEXT,
  renderRoomContent,
  safeRoomLink,
} from "./RoomProtocol.js";
import { LocationShare } from "./LocationShare.js";
import "./RoomPanel.css";

export function mountRoomPanel(
  root,
  { signal, isOwner, peerName, canCall, openCall },
) {
  root.innerHTML = `<details class="room-panel" name="session-panels" hidden>
    <summary>Messages and requests</summary>
    <p data-room-help></p>
    <ol class="room-history" role="log" aria-label="Recent messages" tabindex="0"></ol>
    <p role="status" data-typing></p>
    <form class="room-composer" autocomplete="off">
      <fieldset>
        <legend>Send a message</legend>
        <div class="room-fields">
          <label>To <select data-room-target></select></label>
          <label>Format <select data-room-format>
            <option value="text">Text</option><option value="link">Link</option>
            <option value="code">Code</option><option value="clipboard">Clipboard text</option>
          </select></label>
        </div>
        <label>Message <textarea rows="3" maxlength="${MAX_ROOM_TEXT}" required spellcheck="false"></textarea></label>
        <div class="connection-actions">
          <button type="submit" class="primary">Send message</button>
          <button type="button" class="secondary" data-paste>Read clipboard into draft</button>
        </div>
      </fieldset>
    </form>
    <fieldset class="location-panel"><legend>Share location</legend>
      <p>Choose one connected device. Your browser will ask for location permission. Coordinates are shared with that device.</p>
      <label>Device <select data-location-target></select></label>
      <label>Share <select data-location-mode><option value="once">Once</option><option value="live">Live</option></select></label>
      <label>Keep location for <select data-location-duration><option value="300000">5 minutes</option><option value="900000">15 minutes</option><option value="3600000">1 hour</option><option value="0">This session</option></select></label>
      <button type="button" class="secondary" data-location-start>Share location</button>
      <button type="button" class="text-button" data-location-stop disabled>Stop sharing location</button>
      <p role="status" data-location-status></p><ul data-locations aria-label="Shared locations"></ul>
    </fieldset>
    <div data-manual-copy hidden><label>Text to copy manually
      <textarea readonly rows="2"></textarea></label>
      <button type="button" class="text-button">Done</button></div>
    <button type="button" class="text-button" data-export disabled>Export recent messages</button>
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
  </details>`;
  const details = root.querySelector("details");
  const history = root.querySelector(".room-history");
  const typing = root.querySelector("[data-typing]");
  const form = root.querySelector(".room-composer");
  const target = form.querySelector("[data-room-target]");
  const format = form.querySelector("[data-room-format]");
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
  let draftRevision = 0;
  let manualEntry;
  const exportUrls = new Map();
  let locationPeer;
  let liveLocation = false;
  const locationTarget = root.querySelector("[data-location-target]");
  const locationStart = root.querySelector("[data-location-start]");
  const locationStop = root.querySelector("[data-location-stop]");
  const locationStatus = root.querySelector("[data-location-status]");
  const locationList = root.querySelector("[data-locations]");
  const locationShare = new LocationShare({
    geolocation: globalThis.isSecureContext ? navigator.geolocation : null,
    onPosition(position) {
      if (!conversation?.sendLocation(locationPeer, position)) {
        locationShare.stop("Location could not be sent. Check the connection.");
      }
    },
    onStatus(message, stillActive = false) {
      if (stillActive) {
        locationStatus.textContent = message;
        return;
      }
      if (locationPeer) conversation?.stopLocation(locationPeer);
      locationStatus.textContent = message;
      locationStop.disabled = true;
      locationStart.disabled = false;
      locationTarget.disabled = false;
      locationPeer = undefined;
      liveLocation = false;
    },
  });
  locationStart.onclick = () => {
    if (!conversation?.locationPeers.includes(locationTarget.value)) {
      locationStatus.textContent = "Choose a connected device.";
      locationTarget.focus();
      return;
    }
    locationPeer = locationTarget.value;
    liveLocation = root.querySelector("[data-location-mode]").value === "live";
    locationStatus.textContent = "Waiting for location permission…";
    locationStart.disabled = true;
    locationTarget.disabled = true;
    locationStop.disabled = false;
    if (
      !locationShare.start({
        live: liveLocation,
        duration: Number(root.querySelector("[data-location-duration]").value),
      })
    ) {
      locationStart.disabled = false;
      locationTarget.disabled = false;
      locationStop.disabled = true;
    }
  };
  locationStop.onclick = () => locationShare.stop();

  root.querySelector("[data-room-help]").textContent = isOwner
    ? "Group messages go to connected devices with messaging permission. Private messages go to the selected device."
    : "Private messages go to the sender. Group messages also go to other connected devices through the sender. Group delivery status shows the sender’s receipt.";

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function button(text, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "text-button";
    element.textContent = text;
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
        const author = document.createElement("bdi");
        const delivery = document.createElement("small");
        const read = button("Send read receipt", () => {
          if (conversation.markRead(entry)) history.focus();
          else status.textContent = "Couldn’t send a read receipt.";
        });
        const share = button("Copy text", () => void copy(entry));
        author.textContent = entry.name;
        item.append(
          author,
          ` · ${entry.audience}${entry.kind === "clipboard" ? " · clipboard" : ""}`,
          renderRoomContent(document, entry),
          delivery,
          share,
          read,
        );
        row = { item, delivery, read };
        messages.set(entry, row);
        history.append(item);
      }
      row.read.hidden = !entry.canReceipt;
      setText(
        row.delivery,
        entry.recipients
          ? Object.values(entry.recipients)
              .map(({ name, status }) => `${name}: ${status}`)
              .join(" · ")
          : entry.read
            ? "Read receipt sent"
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
        details.querySelector("summary").focus();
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
        else details.querySelector("summary").focus();
      }
    }
    requests.hidden = !current.size;
  }

  function update() {
    if (!conversation || signal.aborted) return;
    const peers = conversation.peers;
    details.hidden = !peers.length && !conversation.history.length;
    const options = peers.map((id) => [id, peerName(id)]);
    if (peers.length) options.push(["group", "Group"]);
    const serialized = JSON.stringify(options);
    if (serialized !== targetOptions) {
      const selected = target.value;
      targetOptions = serialized;
      target.replaceChildren(
        new Option("Choose a destination", ""),
        ...options.map(([id, label]) => new Option(label, id)),
      );
      target.value = options.some(([id]) => id === selected) ? selected : "";
    }
    const locationPeers = conversation.locationPeers;
    if (locationPeer && !locationPeers.includes(locationPeer))
      locationShare.stop(
        "Location sharing stopped because the device disconnected.",
      );
    if (!locationTarget.disabled) {
      const selectedLocation = locationTarget.value;
      locationTarget.replaceChildren(
        new Option("Choose a device", ""),
        ...locationPeers.map((id) => new Option(peerName(id), id)),
      );
      locationTarget.value = locationPeers.includes(selectedLocation)
        ? selectedLocation
        : "";
    }
    locationStart.disabled = !locationPeers.length || locationShare.active;
    root.querySelector(".location-panel").hidden = !locationPeers.length;
    locationList.replaceChildren();
    for (const [peerId, position] of conversation.locations) {
      const item = document.createElement("li");
      const text = document.createElement("p");
      text.textContent = `${peerName(peerId)}: ${position.latitude.toFixed(6)}, ${position.longitude.toFixed(6)} · accuracy ${Math.round(position.accuracy)} m · ${new Date(position.timestamp).toLocaleString()}`;
      const link = document.createElement("a");
      link.textContent = "Open coordinates in OpenStreetMap";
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

  draft.oninput = () => {
    draftRevision++;
    if (draft.value.trim() && format.value !== "clipboard")
      conversation?.sendTyping(target.value);
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!target.value) {
      status.textContent = "Choose a destination.";
      return target.focus();
    }
    if (format.value === "link" && !safeRoomLink(draft.value)) {
      status.textContent = "Enter a complete HTTP or HTTPS link.";
      return draft.focus();
    }
    if (!conversation?.sendMessage(target.value, format.value, draft.value)) {
      status.textContent =
        "Message couldn’t be sent. Check the connection and message length.";
      return;
    }
    draft.value = "";
    draftRevision++;
    status.textContent = "";
  };

  form.querySelector("[data-paste]").onclick = async () => {
    if (draft.value) {
      status.textContent =
        "Clear the draft first, or paste using your device’s Paste command.";
      return;
    }
    const revision = draftRevision;
    try {
      const text = await navigator.clipboard.readText();
      if (signal.aborted || revision !== draftRevision) return;
      if (!text || text.length > MAX_ROOM_TEXT) {
        status.textContent = text
          ? "Clipboard text is too long. Paste up to 4,096 characters."
          : "The clipboard has no text.";
        return;
      }
      draft.value = text;
      draftRevision++;
      format.value = "clipboard";
      status.textContent =
        "Clipboard text is in your draft. Review it before sending.";
      draft.focus();
    } catch {
      if (signal.aborted) return;
      format.value = "clipboard";
      status.textContent =
        "Use your device’s Paste command in the message field.";
      draft.focus();
    }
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
