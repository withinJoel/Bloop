import janeUrl from "../Mascot.png";
import { ConnectionSession } from "./ConnectionSession.js";
import { operationId, sessionRequest } from "./SessionApi.js";
import { mountTransfers } from "../transfer/TransferPanel.js";
import { sweepPartials } from "../storage/FileSink.js";
import { countRecovery, sweepRecovery } from "../storage/RecoveryFile.js";
import { mountFileSelection } from "../transfer/FileSelectionPanel.js";
import { drawInvite, inviteUrl } from "./Invite.js";
import { RoomConversation } from "./RoomConversation.js";
import { mountRoomPanel } from "./RoomPanel.js";
import { mountApprovalPrompts } from "./ApprovalPrompts.js";
import { CallSession } from "../media/CallSession.js";
import { mountCallPanel } from "../media/CallPanel.js";
import "./LiveLayout.css";
import "./WaitingRoom.css";
import "./SafetyCheck.css";
import "./ConnectionHelp.css";
import "../transfer/Thumbnails.css";
import {
  connectionDetails,
  failureHelp,
  peerStatus,
} from "./ConnectionHelp.js";
import { mountPasswordToggle } from "./PasswordToggle.js";
import { keepScreenAwake } from "./WakeLock.js";

// What each mode does and when to pick it, shown above the Create button.
const MODE_ABOUT = {
  connect: [
    "Share files, chat and call from one link.",
    "Use it to chat or call while you share files.",
  ],
  send: [
    "Send files and folders from this device.",
    "Use it when you only need to hand something over.",
  ],
  call: [
    "Voice or video calls with screen sharing.",
    "Use it to talk with up to three others.",
  ],
};
// The same two lines from the guest's side, shown above Join session.
const INVITE_ABOUT = {
  connect: [
    "You’re invited to share files, chat and call.",
    "Join to get started. The sender may need to let you in.",
  ],
  send: [
    "You’re invited to receive files.",
    "Join to see them and download what you need.",
  ],
  call: ["You’re invited to a call.", "Join to talk with voice or video."],
};
const SIGNAL_STATES = {
  online: "Signalling connected.",
  reconnecting: "Signalling disconnected. Reconnecting…",
  rotating: "Renewing signalling…",
};
// Send and Call each do one thing. Connect has no fixed list: the sender chooses.
const MODE_SCOPES = {
  send: ["connect", "sendFiles"],
  call: ["connect", "media"],
};

function safetyCells(code) {
  return code.map((emoji) => {
    const cell = document.createElement("span");
    cell.textContent = emoji;
    return cell;
  });
}

function requestError(error, joining) {
  if (error.status === 503)
    return "The session service is unavailable. Try again after the service is restored.";
  if (error.status === 403 && joining)
    return "Couldn’t join. Check the invitation and password, and ask the sender to keep Bloop open.";
  if (error.status === 409 && joining)
    return "This session is full. Ask the sender when a spot is available.";
  if (error.status === 429)
    return "There have been too many attempts. Wait a few minutes before retrying.";
  if (error.status === 400 && joining)
    return "Check the invitation and password length, then try again.";
  return "Couldn’t reach the session service. Check your connection and try again.";
}

export function mountSessionPanel(
  root,
  { invite, name, sending, calling, onExit },
) {
  void sweepPartials();
  const joining = Boolean(invite);
  const mode = joining
    ? (invite.mode ?? "connect")
    : sending
      ? "send"
      : calling
        ? "call"
        : "connect";
  const fixedScopes = MODE_SCOPES[mode];
  // Tampering protection is the sender's choice. Guests learn of it from the
  // invitation link, so both screens show the emojis or neither does.
  let tamperProtection = joining && Boolean(invite.tamperProtection);
  const [aboutTitle, aboutText] = (joining ? INVITE_ABOUT : MODE_ABOUT)[mode];
  root.innerHTML = `<section class="session-panel" aria-labelledby="session-title">
    <div class="session-side"><div class="session-head"><h1 id="session-title" tabindex="-1">${joining ? "Your invitation" : sending ? "Send" : calling ? "Call" : "Connect"}</h1>
    <div class="link-art" aria-hidden="true"><b></b><i></i><b></b></div>
    <p class="session-intro">${joining ? "Join with your display name and the password, if the sender set one." : "Create a live link and keep this page open while other devices connect."}</p>
    </div></div><div class="session-main"><div class="stage-profile" data-stage-profile></div><p class="signal-status" role="status" tabindex="0" data-signal hidden><span class="signal-dot" aria-hidden="true"></span><span class="signal-text"></span></p><form class="session-form">
      <p class="session-about"><strong>${aboutTitle}</strong><span>${aboutText}</span></p>
      <div data-selection ${sending ? "" : "hidden"}></div>
      ${
        joining
          ? `<div data-join-password ${invite.passwordRequired ? "" : "hidden"}><label for="join-password">Password</label>
      <input id="join-password" type="password" autocomplete="off" maxlength="256" /></div>`
          : `<details class="more-options"><summary>More options</summary><div class="option-grid">
        <div class="option-wide"><label for="link-expiry">Link expiry</label>
        <div class="select-wrap"><select id="link-expiry"><option value="session">This session</option><option value="5m">5 minutes</option>
        <option value="15m">15 minutes</option><option value="1h">1 hour</option><option value="24h">24 hours</option></select></div></div>
        <label class="approval-choice"><input id="require-approval" type="checkbox" checked> Approve each recipient</label>
        ${
          fixedScopes
            ? ""
            : `<label class="approval-choice"><input id="allow-messages" type="checkbox" checked> Allow messages</label>
        <label class="approval-choice"><input id="allow-location" type="checkbox"> Allow location sharing</label>
        <label class="approval-choice"><input id="allow-media" type="checkbox" checked> Allow calls</label>`
        }
        <label class="approval-choice"><input id="use-tampering" type="checkbox"> Tampering protection</label>
        <label class="approval-choice"><input id="use-password" type="checkbox"> Set a password</label>
        <div class="slide option-wide" data-password inert><div><div class="password-field"><label for="join-password">Password</label>
        <input id="join-password" type="password" autocomplete="off" maxlength="256" /></div></div></div>
        </div></details>`
      }
      <button class="primary" type="submit">
        <b>${joining ? "Join session" : "Create live link"}</b>
        <b data-loading>${joining ? "Joining…" : "Creating link…"}</b>
      </button>
    </form>
    <p class="visually-hidden" role="status" data-submit-status></p>
    <section class="session-invite" hidden>
      <h2>Invite people</h2>
      <label class="visually-hidden" for="session-link">Invitation link</label>
      <div class="session-link"><input id="session-link" readonly /></div>
      <div class="connection-actions"><button class="secondary" type="button" data-copy aria-label="Copy link" title="Copy link"><span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg></span></button>
        <button class="secondary" type="button" data-share-link aria-label="Share link" title="Share link"><span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8 15.8 6.7M8.2 13.2l7.6 4.1"/></svg></span></button>
        <button class="secondary" type="button" data-qr aria-label="Show QR code" title="Show QR code" aria-expanded="false" aria-controls="invite-qr-pop"><span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><path d="M14 14h2v2h-2zM19 14h1M14 19h1M18 18h2v2h-2z"/></svg></span></button></div>
      <div class="invite-qr-pop" id="invite-qr-pop" popover="manual">
        <canvas class="invite-qr" role="img" aria-label="Live invitation QR code"></canvas>
        <p>Scan to join</p>
      </div>
      <p class="invite-expiry"></p>
    </section>
    <p class="session-feedback" role="status"></p>
    <p class="error session-error" role="alert"></p>
    <details data-recovery hidden><summary>Local recovery data</summary>
      <p>Disk recovery keeps a temporary copy on this device. After a refresh, rejoin and have the sender choose the source again.</p>
      <button type="button" class="secondary" data-forget>Clear inactive partial downloads</button></details>
    <p class="recipient-count" hidden></p>
    <ul class="password-notices" aria-label="Failed password attempts" aria-live="polite" hidden></ul>
    <div data-call></div>
    <div data-room></div>
    <ul class="connection-list" role="list" aria-label="Browser connections" hidden></ul>
    <button class="text-button" type="button" data-exit>${joining ? "Back to Bloop" : "Back"}</button></div>
  </section>
  <section class="waiting-room" aria-labelledby="waiting-title" hidden>
    <div class="waiting-art" aria-hidden="true"><i></i><i></i><i></i><b></b><span></span><img src="${janeUrl}" width="240" height="240" alt="" /></div>
    <h2 id="waiting-title" tabindex="-1" aria-describedby="waiting-note"></h2>
    <p id="waiting-note">Your request is with the host. You’ll join as soon as they let you in.</p>
    <p class="waiting-status"><span class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></span><span role="status" data-waiting-status></span></p>
    <button class="text-button" type="button" data-leave>Leave session</button>
  </section>`;

  const form = root.querySelector("form");
  // The one password field, in Create and in Join, gets a show/hide eye.
  const passwordToggle = mountPasswordToggle(
    form.querySelector("#join-password"),
  );
  function bindLocationPermission(messages, locationChoice) {
    const update = () => {
      locationChoice.disabled = !messages.checked;
      if (!messages.checked) locationChoice.checked = false;
    };
    messages.onchange = update;
    update();
  }
  if (!joining) {
    // More options sits below the Create button, in both visual and tab order.
    form.append(form.querySelector(".more-options"));
    if (!fixedScopes)
      bindLocationPermission(
        form.querySelector("#allow-messages"),
        form.querySelector("#allow-location"),
      );
    const usePassword = form.querySelector("#use-password");
    const slide = form.querySelector("[data-password]");
    const field = form.querySelector("#join-password");
    // A required field inside closed options must be shown, or submit fails silently.
    field.oninvalid = () => {
      field.closest("details").open = true;
    };
    usePassword.onchange = () => {
      const on = usePassword.checked;
      slide.toggleAttribute("data-open", on);
      slide.inert = !on;
      field.required = on;
      if (on) field.focus({ preventScroll: true });
      else {
        field.value = "";
        passwordToggle.hide();
      }
    };
  }
  const intro = root.querySelector(".session-intro");
  const feedback = root.querySelector(".session-feedback");
  const signalStatus = root.querySelector("[data-signal]");
  // Signalling shows as a coloured dot on the stage. The words appear on hover,
  // focus or tap, and stay available to screen readers.
  function showSignal(state, text) {
    const label = signalStatus.querySelector(".signal-text");
    signalStatus.hidden = false;
    signalStatus.dataset.state = state;
    if (label.textContent !== text) label.textContent = text;
  }
  const error = root.querySelector(".session-error");
  const exit = root.querySelector("[data-exit]");
  // The waiting room stands in for the whole session until the host admits us.
  const sessionPanel = root.querySelector(".session-panel");
  const waitingRoom = root.querySelector(".waiting-room");
  const waitingStatus = waitingRoom.querySelector("[data-waiting-status]");
  const leave = waitingRoom.querySelector("[data-leave]");
  leave.onclick = () => {
    leave.disabled = true;
    exit.click();
  };
  function showWaitingRoom() {
    const title = waitingRoom.querySelector("h2");
    title.textContent = `Hang tight, ${name}`;
    sessionPanel.hidden = true;
    waitingRoom.hidden = false;
    waitingStatus.textContent =
      "Waiting for the sender to approve this device…";
    title.focus();
  }
  function hideWaitingRoom() {
    waitingRoom.hidden = true;
    sessionPanel.hidden = false;
  }
  // Same room, different ending: the host said no, or the request ran out.
  function showDeclined() {
    close();
    room = undefined;
    waitingRoom.dataset.state = "declined";
    waitingRoom.querySelector(".waiting-status").hidden = true;
    waitingRoom.querySelector("#waiting-note").textContent =
      "This request ended or was declined. Ask the sender for a new invitation.";
    leave.textContent = "Back to Bloop";
    leave.className = "primary";
    leave.disabled = false;
    const title = waitingRoom.querySelector("h2");
    title.textContent = `Not this time, ${name}`;
    title.focus();
  }
  // While live, the logo and profile avatar leave the top bar and sit on the
  // video stage, which frees the vertical space the bar used.
  const topbar = document.querySelector(".topbar");
  const brandLink = topbar?.querySelector(".brand");
  const profileButton = topbar?.querySelector("#profile-button");
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  let chromeOnStage = false;
  function adoptChrome() {
    if (chromeOnStage || !brandLink || !profileButton) return;
    chromeOnStage = true;
    // On the stage the logo is a plain picture: no link, no hover, no animation.
    brandLink.removeAttribute("href");
    brandLink.setAttribute("role", "img");
    root.querySelector("[data-stage-brand]").append(brandLink);
    root.querySelector("[data-stage-profile]").append(profileButton);
    document.body.classList.add("stage-chrome");
    for (const animation of topbar.getAnimations()) animation.cancel();
    if (reducedMotion()) return;
    profileButton.animate(
      [
        { opacity: 0, scale: 0.85 },
        { opacity: 1, scale: 1 },
      ],
      {
        duration: 450,
        delay: 80,
        easing: "cubic-bezier(.2, 0, 0, 1)",
        fill: "backwards",
      },
    );
  }
  function restoreChrome() {
    if (!topbar) return;
    for (const animation of topbar.getAnimations()) animation.cancel();
    if (!chromeOnStage) return;
    chromeOnStage = false;
    brandLink.setAttribute("href", "/");
    brandLink.removeAttribute("role");
    topbar.prepend(brandLink);
    topbar.append(profileButton);
    document.body.classList.remove("stage-chrome");
    if (!reducedMotion())
      topbar.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 350,
        easing: "cubic-bezier(.2, 0, 0, 1)",
      });
  }
  const invitation = root.querySelector(".session-invite");
  const link = root.querySelector("#session-link");
  const qr = root.querySelector(".invite-qr");
  const qrPop = root.querySelector(".invite-qr-pop");
  const qrButton = root.querySelector("[data-qr]");
  const count = root.querySelector(".recipient-count");
  const notices = root.querySelector(".password-notices");
  const list = root.querySelector(".connection-list");
  const controller = new AbortController();
  const picker = root.querySelector("[data-selection]");
  const selection = mountFileSelection(picker, controller.signal, (files) => {
    connections?.setFiles(files);
  });
  const rows = new Map();
  // Adding files and following their progress share one card. Each person gets
  // their own block in it, so people rows stay about the person.
  const filesCard = document.createElement("section");
  filesCard.className = "session-files";
  const filesTitle = document.createElement("h2");
  filesTitle.textContent = "Files";
  const transferList = document.createElement("div");
  transferList.className = "transfer-list";
  const peerName = (peerId) =>
    rows.get(peerId)?.name ?? (joining ? "Sender" : "Approved device");
  // Join requests and incoming files are decided in a centred pill, not in the
  // rail, so nobody has to scroll to find them.
  const prompts = mountApprovalPrompts(root, {
    signal: controller.signal,
    restoreFocus: () => root.querySelector("h1")?.focus(),
  });
  const callPanel = mountCallPanel(root.querySelector("[data-call]"), {
    signal: controller.signal,
    isOwner: !joining,
    peerName,
  });
  const roomPanel = mountRoomPanel(root.querySelector("[data-room]"), {
    signal: controller.signal,
    peerName,
  });
  let room;
  let passwordProtected = false;
  let connections;
  let renewTimer;
  let rosterReady = false;
  let online = false;
  let busy = false;
  let closed = false;
  let rotating = false;
  let refreshInvite = false;
  const pendingBlocks = new Set();
  // Recovery controls only matter when a partial download is actually saved.
  const recovery = root.querySelector("[data-recovery]");
  async function showRecovery() {
    try {
      recovery.hidden = !(await countRecovery());
    } catch {
      recovery.hidden = true;
    }
  }
  if (mode !== "call") void showRecovery();
  root.querySelector("[data-forget]").onclick = async () => {
    try {
      const removed = await sweepRecovery(true);
      feedback.textContent = `Cleared ${removed} inactive partial downloads.`;
      await showRecovery();
    } catch {
      error.textContent =
        "Couldn’t clear recovery storage. Check this browser’s site data settings.";
    }
  };

  const supported =
    globalThis.isSecureContext &&
    typeof globalThis.RTCPeerConnection === "function";
  if (!supported) {
    form.hidden = true;
    error.textContent =
      "This browser can’t open a WebRTC connection. Open Bloop in a current browser over HTTPS.";
  }
  root.querySelector("h1").focus();

  let visibleSafety;
  let safetyPinned = false;

  function hideSafety() {
    if (!visibleSafety) return;
    const { safety, safetyToggle } = visibleSafety;
    visibleSafety = undefined;
    safetyPinned = false;
    safety.hidePopover?.();
    safety.hidden = true;
    safetyToggle.setAttribute("aria-expanded", "false");
  }

  function showSafety(row) {
    if (row.safetyToggle.hidden || visibleSafety === row) return;
    hideSafety();
    visibleSafety = row;
    const { safety, safetyToggle } = row;
    safety.hidden = false;
    safety.showPopover?.();
    safetyToggle.setAttribute("aria-expanded", "true");
    const button = safetyToggle.getBoundingClientRect();
    const width = safety.offsetWidth;
    const height = safety.offsetHeight;
    const left = button.left + (button.width - width) / 2;
    const top =
      button.bottom + height <= innerHeight - 8
        ? button.bottom
        : button.top - height;
    safety.style.left =
      Math.max(8, Math.min(left, innerWidth - width - 8)) + "px";
    safety.style.top = Math.max(8, top) + "px";
  }

  function updateRow(peerId, details) {
    let row = rows.get(peerId);
    if (!row) {
      const element = document.createElement("li");
      element.innerHTML = `<div class="connection-peer"><strong><bdi></bdi></strong>
          <div class="safety-anchor" hidden>
            <button type="button" class="safety-toggle" hidden aria-expanded="false">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path fill-rule="evenodd" d="M2 2h9v9H2zM4 4v5h5V4zM13 2h9v9h-9zM15 4v5h5V4zM2 13h9v9H2zM4 15v5h5v-5z"/>
                <path d="M5.5 5.5h2v2h-2zm11 0h2v2h-2zm-11 11h2v2h-2zM13 13h5v5h-2v-3h-3zm7 0h2v4h-2zm-7 4h2v5h-2zm4 3h3v-2h2v4h-5z"/>
              </svg>
            </button>
            <div class="safety-check" data-safety popover="manual" hidden>
              <div class="safety-code" data-safety-code dir="ltr"></div>
              Compare all 12 emojis in order over a separate trusted channel. Stop if any differ.
            </div>
          </div><p role="status"></p></div>
        <fieldset hidden><legend>Device permissions</legend>
          <label><input type="checkbox" value="messages" ${form.querySelector("#allow-messages")?.checked ? "checked" : ""}> Allow messages</label>
          <label><input type="checkbox" value="location" ${form.querySelector("#allow-location")?.checked ? "checked" : ""}> Allow location sharing</label>
          <label><input type="checkbox" value="media" ${form.querySelector("#allow-media")?.checked ? "checked" : ""}> Allow calls</label>
          <label><input type="checkbox" value="receiveFiles"> Let them send me files</label></fieldset>
        <div class="connection-actions"><button class="connection-info" type="button" data-info hidden aria-label="Connection details"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg></button>
        <p class="connection-details" role="tooltip" data-inspector></p>
        <button class="secondary" type="button" data-retry hidden>Retry connection</button>
        <button class="text-button" type="button" data-block hidden>Block device</button></div>
        <p class="connection-help" role="status" data-help></p>`;
      const files = document.createElement("div");
      files.className = "peer-transfers";
      files.innerHTML = `<strong><bdi></bdi></strong><div class="file-transfers"></div>`;
      row = {
        element,
        files,
        name: joining ? "Sender" : "Approved device",
        pending: false,
      };
      row.retry = element.querySelector("[data-retry]");
      row.help = element.querySelector("[data-help]");
      row.block = element.querySelector("[data-block]");
      row.info = element.querySelector("[data-info]");
      row.inspector = element.querySelector("[data-inspector]");
      row.safety = element.querySelector("[data-safety]");
      row.safetyCells = element.querySelector("[data-safety-code]");
      row.safetyToggle = element.querySelector(".safety-toggle");
      row.safety.id = `safety-${peerId}`;
      row.safetyToggle.setAttribute("aria-controls", row.safety.id);
      row.anchor = element.querySelector(".safety-anchor");
      row.anchor.onpointerenter = (event) => {
        if (event.pointerType === "mouse") showSafety(row);
      };
      row.anchor.onpointerleave = () => {
        if (visibleSafety === row && !safetyPinned) hideSafety();
      };
      row.safetyToggle.onfocus = () => {
        showSafety(row);
      };
      row.safetyToggle.onblur = () => {
        if (visibleSafety === row) hideSafety();
      };
      row.safetyToggle.onclick = () => {
        if (visibleSafety === row && safetyPinned) return hideSafety();
        showSafety(row);
        safetyPinned = true;
      };
      row.inspector.id = `connection-details-${peerId}`;
      row.info.setAttribute("aria-describedby", row.inspector.id);
      row.permissions = element.querySelector("fieldset");
      bindLocationPermission(
        row.permissions.querySelector('[value="messages"]'),
        row.permissions.querySelector('[value="location"]'),
      );
      row.transfers = mountTransfers(
        files.querySelector(".file-transfers"),
        () => connections?.transfers(peerId),
        selection.files,
        (direction) => connections?.cancel(peerId, direction),
        (offer) => showOfferPrompt(peerId, offer),
      );
      row.retry.onclick = () => connections?.retry(peerId);
      row.block.onclick = () => void block(peerId);
      rows.set(peerId, row);
      list.append(element);
      transferList.append(files);
    }
    Object.assign(row, details);
    row.element.querySelector("bdi").textContent = row.name;
    row.files.querySelector("bdi").textContent = row.name;
    row.files.hidden = Boolean(row.pending);
    const description = peerStatus(row);
    const message = row.element.querySelector("p");
    if (message.textContent !== description) message.textContent = description;
    // Once connected the words shrink to a green dot, shown again on hover.
    message.title =
      row.state === "connected" && !row.pending ? description : "";
    row.permissions.hidden = !row.pending || Boolean(fixedScopes);
    if (row.pending) showJoinPrompt(peerId, row);
    else dismissJoinPrompt(row);
    row.inspector.textContent = connectionDetails(row);
    row.info.hidden = row.state !== "connected" || Boolean(row.pending);
    // The tampering-protection code only shows while this connection is up.
    const code =
      tamperProtection && row.state === "connected" && !row.pending
        ? row.safetyCode
        : null;
    row.anchor.hidden = !code;
    row.safetyToggle.hidden = !code;
    row.safetyToggle.setAttribute(
      "aria-label",
      `Compare emojis with ${row.name}`,
    );
    const codeKey = code?.join("") ?? "";
    if (codeKey !== row.safetyKey) {
      if (visibleSafety === row) hideSafety();
      row.safetyKey = codeKey;
      row.safetyCells.replaceChildren(...safetyCells(code ?? []));
    }
    row.transfers.access(
      row.canSend && !row.pending,
      row.fileError,
      selection.files,
    );
    if (row.canSend && !closed) picker.hidden = false;
    row.retry.hidden = row.state !== "failed";
    // Calm advice under the row, only while the connection has failed.
    const help =
      row.state === "failed" && !row.pending
        ? failureHelp({
            relayAvailable: connections?.relayAvailable,
            sameNetwork: row.network === "same",
            isOwner: !joining,
          })
        : "";
    if (row.help.textContent !== help) row.help.textContent = help;
    row.element.dataset.state = row.pending
      ? "pending"
      : (row.state ?? "waiting");
    row.retry.disabled = !online;
    row.block.hidden = joining || row.pending;
    row.block.disabled = rotating;
    if (Object.hasOwn(details, "name")) {
      roomPanel.update();
      callPanel.update();
    }
    syncList();
  }

  // Devices still waiting for approval are decided in the prompt, so the list
  // only shows once somebody has been let in.
  function syncList() {
    list.hidden = ![...rows.values()].some((row) => !row.pending);
  }

  function showJoinPrompt(peerId, row) {
    if (row.joinPrompt) {
      row.joinPrompt.update({ name: row.name });
      return;
    }
    row.joinPrompt = prompts.show({
      kind: "join",
      iconUrl: janeUrl,
      name: row.name,
      message: "wants to join",
      detail:
        mode === "send"
          ? "They can download your files."
          : mode === "call"
            ? "They can join calls with you."
            : "Choose what this device can do.",
      options: fixedScopes ? undefined : row.permissions,
      allowLabel: "Admit",
      denyLabel: "Deny",
      onAllow: () => void decide(peerId, row, "approve"),
      onDeny: () => void decide(peerId, row, "deny"),
    });
  }

  function dismissJoinPrompt(row) {
    if (!row.joinPrompt) return;
    row.joinPrompt.remove();
    row.joinPrompt = undefined;
    // The permission checkboxes go back to the row they belong to.
    row.element.querySelector(".connection-actions").before(row.permissions);
  }

  function showOfferPrompt(peerId, offer) {
    const row = rows.get(peerId);
    if (!row) return;
    if (!offer) {
      row.offerPrompt?.remove();
      row.offerPrompt = undefined;
      return;
    }
    if (row.offerPrompt) {
      // The sender's preview can arrive just after the offer itself.
      row.offerPrompt.update({ preview: offer.preview });
      return;
    }
    const recovery = document.createElement("div");
    recovery.className = "prompt-option-list";
    recovery.innerHTML = `<label><input type="checkbox"> Allow disk recovery and reuse matching saved bytes until link expiry</label>`;
    row.offerPrompt = prompts.show({
      kind: "file",
      icon: "file",
      name: peerName(peerId),
      message: "wants to send you a file",
      detail: `${offer.name} · ${offer.size}`,
      preview: offer.preview,
      options: recovery,
      allowLabel: "Accept",
      allowAriaLabel: "Accept for download",
      denyLabel: "Decline",
      denyAriaLabel: "Decline file",
      onAllow: () =>
        row.transfers.accept(recovery.querySelector("input").checked),
      onDeny: () => connections?.cancel(peerId, "receive"),
    });
  }

  function removeRow(peerId) {
    const row = rows.get(peerId);
    if (
      row?.element.contains(document.activeElement) ||
      row?.files.contains(document.activeElement)
    )
      exit.focus();
    if (row) {
      dismissJoinPrompt(row);
      row.offerPrompt?.remove();
      row.offerPrompt = undefined;
    }
    if (visibleSafety === row) hideSafety();
    row?.transfers.dispose();
    row?.element.remove();
    row?.files.remove();
    rows.delete(peerId);
    syncList();
  }

  function startConnections() {
    if (connections) return;
    const conversation = new RoomConversation({
      isOwner: !joining,
      peerName,
      onChange: roomPanel.update,
    });
    roomPanel.bind(conversation);
    const call = new CallSession({
      peerId: room.peerId,
      isOwner: !joining,
      peerName,
      onChange: () => {
        callPanel.update();
        roomPanel.update();
      },
    });
    callPanel.bind(call);
    connections = new ConnectionSession({
      peerId: room.peerId,
      peerToken: room.peerToken,
      isOwner: !joining,
      files: selection?.files,
      expiresAt: room.expiresAt,
      tamperProtection,
      conversation,
      call,
      onTransfer: (peerId, direction, state) =>
        rows.get(peerId)?.transfers.update(direction, state),
      onFiles: (peerId, files) => rows.get(peerId)?.transfers.files(files),
      onCatalogError: (peerId, message) =>
        rows.get(peerId)?.transfers.catalogError(message),
      onThumbnail: (peerId, index, preview) =>
        rows.get(peerId)?.transfers.thumbnail(index, preview),
      onStatus: (status) => {
        online = status === "online";
        for (const row of rows.values()) row.retry.disabled = !online;
        if (status === "denied" || status === "unavailable") {
          endUnavailable(
            status === "denied"
              ? "This session ended or your access was removed."
              : "Signalling is unavailable. Check your connection and start or reopen the invitation.",
          );
        } else {
          // A routine renewal keeps the dot green.
          showSignal(
            status === "online" || status === "rotating" ? "online" : "offline",
            SIGNAL_STATES[status] ?? "Connecting to signalling…",
          );
        }
      },
      onPeer: (peerId, status) => {
        if (closed) return;
        if (status) updateRow(peerId, { ...status, pending: false });
        else if (joining)
          endUnavailable("The sender ended this connection or access expired.");
        else if (rows.has(peerId))
          updateRow(peerId, { state: "expired", route: "unknown" });
      },
    });
    connections.start();
  }

  // The QR code floats over the call as a popover: a click opens it, another click closes it.
  let qrPinned = false;
  let qrFor = "";
  const popoverSupported = typeof qrPop.showPopover === "function";
  if (!popoverSupported) qrPop.hidden = true;

  function placeQr() {
    const button = qrButton.getBoundingClientRect();
    const card = invitation.getBoundingClientRect();
    const width = qrPop.offsetWidth;
    const height = qrPop.offsetHeight;
    const beside = matchMedia("(min-width: 900px)").matches;
    const left = beside ? card.right + 12 : button.left;
    const top = beside ? button.top - 8 : button.bottom + 8;
    const fits = top + height <= innerHeight - 8;
    qrPop.style.left = `${Math.max(8, Math.min(left, innerWidth - width - 8))}px`;
    qrPop.style.top = `${Math.max(8, fits ? top : innerHeight - height - 8)}px`;
  }

  function setQrOpen(open) {
    if (popoverSupported) {
      if (open && !qrPop.matches(":popover-open")) qrPop.showPopover();
      else if (!open && qrPop.matches(":popover-open")) qrPop.hidePopover();
    } else qrPop.hidden = !open;
    if (open) placeQr();
    const label = qrPinned ? "Hide QR code" : "Show QR code";
    qrButton.setAttribute("aria-label", label);
    qrButton.title = label;
    qrButton.setAttribute("aria-expanded", String(open));
  }

  function resetQr() {
    qrPinned = false;
    qrFor = "";
    qr.width = qr.height = 0;
    setQrOpen(false);
  }

  async function ensureQr() {
    const value = link.value;
    if (!value) return false;
    if (qrFor === value) return true;
    const draft = document.createElement("canvas");
    try {
      await drawInvite(draft, value);
      if (closed || value !== link.value) return false;
      qr.width = draft.width;
      qr.height = draft.height;
      qr.getContext("2d").drawImage(draft, 0, 0);
      qrFor = value;
      return true;
    } catch {
      if (!closed)
        error.textContent =
          "Couldn’t show a QR code. You can still copy the link.";
      return false;
    }
  }

  async function syncQr() {
    if (!qrPinned) return setQrOpen(false);
    if (!(await ensureQr())) {
      qrPinned = false;
      return setQrOpen(false);
    }
    if (!closed) setQrOpen(qrPinned);
  }

  const inviteLink = (token) =>
    inviteUrl(
      location.origin,
      room.roomId,
      token,
      passwordProtected,
      mode,
      tamperProtection,
    );

  function updateLink(value) {
    resetQr();
    link.value = value;
    invitation.hidden = false;
  }

  function setRotating(value) {
    rotating = value;
    for (const row of rows.values()) row.block.disabled = value;
  }

  async function rotateAfterUnknownResult() {
    if (!refreshInvite || rotating || closed || pendingBlocks.size) return;
    setRotating(true);
    try {
      const result = await sessionRequest(
        "revoke",
        { operationId: operationId(), target: "invite" },
        room.ownerToken,
        controller,
      );
      if (closed) return;
      refreshInvite = false;
      error.textContent = "";
      updateLink(inviteLink(result.inviteToken));
      feedback.textContent =
        "New link created. Share it with future recipients.";
    } catch {
      if (!closed)
        error.textContent =
          "Couldn’t refresh the invitation. Bloop will retry.";
    } finally {
      setRotating(false);
    }
  }

  async function block(peerId) {
    if (rotating || closed) return;
    setRotating(true);
    pendingBlocks.add(peerId);
    connections?.disconnect(peerId);
    updateRow(peerId, { state: "blocked", canSend: false, pending: false });
    resetQr();
    link.value = "";
    invitation.hidden = true;
    error.textContent = "";
    try {
      const result = await sessionRequest(
        "revoke",
        { operationId: operationId(), target: "peer", peerId },
        room.ownerToken,
        controller,
      );
      if (closed) return;
      pendingBlocks.delete(peerId);
      connections?.confirmRemoval(peerId);
      removeRow(peerId);
      count.textContent = `${rows.size} of 10 recipient slots in use`;
      if (pendingBlocks.size) {
        error.textContent = "Other blocks still need server confirmation.";
        return;
      }
      refreshInvite = false;
      updateLink(inviteLink(result.inviteToken));
      feedback.textContent =
        "Device blocked. Share the new link with future recipients.";
    } catch {
      if (closed) return;
      refreshInvite = true;
      error.textContent =
        "Disconnected locally. The old link may still work. Retry Block device or use Stop session.";
    } finally {
      setRotating(false);
    }
  }

  async function decide(peerId, row, decision) {
    row.joinPrompt?.setBusy(true);
    error.textContent = "";
    try {
      await sessionRequest(
        "decision",
        {
          operationId: operationId(),
          peerId,
          decision,
          ...(decision === "approve" && {
            scopes: fixedScopes ?? [
              "connect",
              "sendFiles",
              ...Array.from(
                row.permissions.querySelectorAll(":checked"),
                (input) => input.value,
              ),
            ],
          }),
        },
        room.ownerToken,
        controller,
      );
      if (closed) return;
      if (decision === "deny") removeRow(peerId);
      else updateRow(peerId, { pending: false });
    } catch (failure) {
      if (!closed)
        error.textContent =
          failure.status === 409
            ? "This request was already handled."
            : requestError(failure, false);
    } finally {
      row.joinPrompt?.setBusy(false);
    }
  }

  async function renew() {
    const pending = joining && room.status === "pending";
    const awaitingConfirmation = [...pendingBlocks];
    try {
      const state = await sessionRequest(
        "renew",
        {},
        joining ? room.peerToken : room.ownerToken,
        controller,
      );
      if (closed) return;
      // Clears any earlier retry message.
      if (pending)
        waitingStatus.textContent =
          "Waiting for the sender to approve this device…";
      if (pending && state.status === "active") {
        room.status = "active";
        hideWaitingRoom();
        if (mode !== "send") adoptChrome();
        root.querySelector("h1").focus();
        startConnections();
      } else if (!joining) {
        const ids = new Set(state.peers.map((peer) => peer.peerId));
        for (const id of awaitingConfirmation) {
          if (!ids.has(id) && pendingBlocks.delete(id))
            connections?.confirmRemoval(id);
        }
        for (const id of rows.keys()) if (!ids.has(id)) removeRow(id);
        for (const peer of state.peers)
          updateRow(peer.peerId, {
            name: peer.name,
            pending: peer.status === "pending",
          });
        count.hidden = false;
        count.textContent = `${state.peers.length} of 10 recipient slots in use`;
        for (const notice of state.notices ?? []) {
          if (notice.type !== "wrongPassword") continue;
          const item = document.createElement("li");
          const attemptedName = document.createElement("bdi");
          attemptedName.textContent = notice.selfDeclaredName;
          item.append("Wrong password from ", attemptedName, ".");
          notices.append(item);
          if (notices.children.length > 6) notices.firstElementChild.remove();
        }
        notices.hidden = !notices.children.length;
        void rotateAfterUnknownResult();
        if (!rosterReady) startConnections();
        rosterReady = true;
      }
    } catch (failure) {
      if (closed) return;
      if (failure.status === 403) {
        if (pending) showDeclined();
        else endUnavailable("This session has ended.");
      } else
        feedback.textContent = waitingStatus.textContent =
          "Couldn’t refresh access. Retrying…";
    }
    if (!closed && (!joining || room.status === "pending"))
      renewTimer = setTimeout(renew, pending ? 3000 : 10000);
  }

  function close(retain = false) {
    if (closed) return;
    closed = true;
    window.removeEventListener("pagehide", onPageHide);
    controller.abort();
    restoreChrome();
    invite = null;
    form.querySelector("#join-password").value = "";
    pendingBlocks.clear();
    clearTimeout(renewTimer);
    picker.hidden = true;
    delete exit.dataset.danger;
    connections?.close(retain);
    for (const id of rows.keys()) removeRow(id);
    invitation.hidden = true;
    count.hidden = notices.hidden = true;
    notices.replaceChildren();
    resetQr();
    link.value = "";
    feedback.textContent = "";
    signalStatus.hidden = true;
  }

  function endUnavailable(message) {
    if (closed) return;
    close();
    hideWaitingRoom();
    room = undefined;
    exit.textContent = "Back to Bloop";
    error.textContent = message;
  }

  async function stop(retain = false) {
    const token = joining ? room?.peerToken : room?.ownerToken;
    room = undefined;
    close(retain);
    if (token)
      await sessionRequest(
        "revoke",
        { operationId: operationId(), target: joining ? "self" : "room" },
        token,
        { keepalive: true },
      );
  }

  function onPageHide() {
    hideWaitingRoom();
    form.hidden = true;
    exit.textContent = "Back to Bloop";
    error.textContent =
      "Create or reopen a link, get fresh approval and choose the source file again.";
    void stop(true).catch(() => {});
  }

  window.addEventListener("pagehide", onPageHide);
  // What files dropped anywhere on the window would do right now.
  function dropTarget() {
    if (closed) return { refusal: "This session has ended." };
    if (!supported) return { refusal: "This browser can’t share files here." };
    if (mode === "call") return { refusal: "Calls don’t carry files." };
    if (
      joining &&
      ![...rows.values()].some((row) => row.canSend && !row.pending)
    )
      return { refusal: "The sender hasn’t let you send files." };
    if (busy || selection.selecting)
      return { refusal: "Hang on, Bloop is still busy." };
    return {
      title: "Drop it!",
      detail: "Files and folders both work.",
      accept(data) {
        // Connect hides the picker until there is something to show in it.
        picker.hidden = false;
        selection.addDrop(data);
      },
    };
  }
  exit.onclick = async () => {
    exit.disabled = true;
    try {
      await stop();
      onExit();
    } catch {
      hideWaitingRoom();
      exit.disabled = false;
      exit.textContent = "Back to Bloop";
      error.textContent =
        "This browser disconnected. The server couldn’t confirm the stop; access will expire.";
    }
  };
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link.value);
      if (!closed) feedback.textContent = "Invitation link copied.";
    } catch {
      if (closed) return;
      link.select();
      feedback.textContent = "Select and copy the link to share it.";
    }
  }
  root.querySelector("[data-copy]").onclick = copyLink;
  root.querySelector("[data-share-link]").onclick = async () => {
    try {
      await navigator.share({ title: "Join me on Bloop", url: link.value });
    } catch (failure) {
      if (!closed && failure.name !== "AbortError") await copyLink();
    }
  };
  qrButton.onclick = () => {
    qrPinned = !qrPinned;
    void syncQr();
  };
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!visibleSafety?.anchor.contains(event.target)) hideSafety();
      if (!qrPinned || qrPop.contains(event.target)) return;
      if (qrButton.contains(event.target)) return;
      qrPinned = false;
      void syncQr();
    },
    { signal: controller.signal },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") return;
      hideSafety();
      if (!qrPinned) return;
      qrPinned = false;
      void syncQr();
    },
    { signal: controller.signal },
  );
  window.addEventListener("resize", hideSafety, { signal: controller.signal });
  document.addEventListener(
    "scroll",
    (event) => {
      if (visibleSafety && event.target.contains(visibleSafety.anchor))
        hideSafety();
    },
    { capture: true, signal: controller.signal },
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!supported || busy || closed) return;
    if (sending && (selection.selecting || !selection.files.length)) {
      error.textContent = selection.selecting
        ? "Wait for Bloop to finish reading the selection."
        : "Choose at least one file.";
      return;
    }
    const field = form.querySelector("#join-password");
    const password = field.value;
    passwordProtected = !joining && password.length > 0;
    // A guest keeps the choice carried by the invitation link.
    tamperProtection = joining
      ? Boolean(invite.tamperProtection)
      : form.querySelector("#use-tampering").checked;
    if (new TextEncoder().encode(password).length > 256) {
      error.textContent = "Use a password of up to 256 bytes.";
      field.focus();
      return;
    }
    busy = true;
    const submit = form.querySelector("[type=submit]");
    const submitStatus = root.querySelector("[data-submit-status]");
    field.value = "";
    const expiry = form.querySelector("#link-expiry")?.value;
    const requireApproval = form.querySelector("#require-approval")?.checked;
    const selectionFieldset = form.querySelector(".share-selection");
    if (selectionFieldset) selectionFieldset.disabled = true;
    submit.disabled = true;
    form.inert = true;
    // The inert form is hidden from assistive technology during the request.
    submitStatus.textContent =
      submit.querySelector("[data-loading]").textContent;
    error.textContent = "";
    try {
      const admitted = joining
        ? await sessionRequest(
            "join",
            {
              roomId: invite.roomId,
              inviteToken: invite.inviteToken,
              name,
              ...(password && { password }),
            },
            null,
            controller,
          )
        : await sessionRequest(
            "create",
            {
              name,
              expiry,
              requireApproval,
              scopes: fixedScopes ?? [
                "connect",
                "sendFiles",
                ...(form.querySelector("#allow-messages").checked
                  ? ["messages"]
                  : []),
                ...(form.querySelector("#allow-location").checked
                  ? ["location"]
                  : []),
                ...(form.querySelector("#allow-media").checked
                  ? ["media"]
                  : []),
              ],
              ...(password && { password }),
            },
            null,
            controller,
          );
      if (closed) return;
      invite = null;
      room = admitted;
      // Ends with the session: close() aborts the controller.
      keepScreenAwake(controller.signal);
      // A guest still needing approval keeps the top bar until they get in.
      const waiting = joining && room.status !== "active";
      // Fade the connect dots and form away before the live view fades in.
      const art = root.querySelector(".link-art");
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        for (const element of [art, form])
          element.animate([{ opacity: 0, scale: 0.92 }], {
            duration: 350,
            fill: "forwards",
          });
        // Send has no video stage, so its top bar stays.
        if (mode !== "send" && !waiting)
          topbar?.animate([{ opacity: 0 }], {
            duration: 350,
            fill: "forwards",
          });
        // A timer, so a background tab can't stall the connection.
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (closed) return;
      }
      art.hidden = true;
      form.hidden = true;
      if (mode !== "send" && !waiting) adoptChrome();
      // Video-call layout: invitation, files and chat in a left rail, the call
      // stage taking the wide side. Send is files only, in one column.
      const panel = root.querySelector(".session-panel");
      panel.classList.add("is-live");
      panel.classList.toggle("is-files-only", mode === "send");
      root.querySelector("[data-call]").hidden = mode === "send";
      root.querySelector("[data-room]").hidden = Boolean(fixedScopes);
      const side = root.querySelector(".session-side");
      // With no stage in Send, the signalling dot goes right after the title.
      if (mode === "send") side.querySelector("h1").after(signalStatus);
      const people = document.createElement("section");
      people.className = "session-people";
      const peopleTitle = document.createElement("h2");
      peopleTitle.textContent = "People";
      people.append(peopleTitle, count, notices, list, recovery);
      if (!joining) side.append(invitation);
      // Files, then chat, then people last.
      filesCard.append(filesTitle, picker, transferList);
      filesCard.hidden = mode === "call";
      side.append(filesCard, root.querySelector("[data-room]"), people);
      picker.hidden = joining || mode === "call";
      intro.textContent = joining
        ? "Keep this page open to connect to the sender."
        : sending
          ? "Keep Bloop open. Your upload is shared across connected recipients."
          : "Keep this page open while recipients connect.";
      exit.textContent = joining ? "Leave session" : "Stop session";
      intro.after(exit);
      exit.className = joining ? "text-button" : "secondary";
      exit.dataset.danger = "";
      root.querySelector("h1").focus();
      if (!joining) {
        updateLink(inviteLink(room.inviteToken));
        delete room.inviteUrl;
        delete room.inviteToken;
        root.querySelector(".invite-expiry").textContent =
          expiry === "session"
            ? "Valid while this session is open, for up to 24 hours."
            : `Expires at ${new Date(room.expiresAt).toLocaleString()}, or when you end the session.`;
      }
      if (joining && room.status === "active") startConnections();
      else {
        if (waiting) showWaitingRoom();
        void renew();
      }
    } catch (failure) {
      if (!closed) {
        error.textContent = requestError(failure, joining);
        // A link without the password hint can still open a protected session.
        const passwordRow = form.querySelector("[data-join-password]");
        if (joining && failure.status === 403 && passwordRow?.hidden)
          passwordRow.hidden = false;
      }
    } finally {
      busy = false;
      form.inert = false;
      submit.disabled = false;
      submitStatus.textContent = "";
      if (selectionFieldset) selectionFieldset.disabled = false;
    }
  };
  return { dropTarget };
}
