import { MAX_CALL_GUESTS } from "./CallProtocol.js";
import "./CallPanel.css";

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

// Icon-only call controls, drawn like the invitation actions. The label stays
// on the button for screen readers and as the hover title.
const ICONS = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  micOff:
    '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>',
  camera: '<path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/>',
  cameraOff: '<path d="M3 7h12v10H3zM15 11l6-4v10l-6-4M4 4l16 16"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  screenStop:
    '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M9.5 7.5l5 5M14.5 7.5l-5 5"/>',
  fullscreen: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  fullscreenExit: '<path d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5"/>',
  endCall:
    // Shifted up so the handset sits in the middle of its 24px box.
    '<path transform="translate(0 -2.4)" d="M3 14.5c5.5-5 12.5-5 18 0 .4.4.4 1 0 1.4l-1.9 1.9a1 1 0 0 1-1.2.2l-2.6-1.3a1 1 0 0 1-.55-.9v-1.6a9 9 0 0 0-5.5 0v1.6a1 1 0 0 1-.55.9l-2.6 1.3a1 1 0 0 1-1.2-.2L3 15.9a1 1 0 0 1 0-1.4z"/>',
};

function setAction(button, label, icon, off = false) {
  if (button.getAttribute("aria-label") !== label) {
    button.setAttribute("aria-label", label);
    button.title = label;
  }
  if (button.dataset.icon !== icon) {
    button.dataset.icon = icon;
    button.innerHTML = `<span aria-hidden="true"><svg viewBox="0 0 24 24">${ICONS[icon]}</svg></span>`;
  }
  button.toggleAttribute("data-off", off);
}

export function mountCallPanel(root, { isOwner, peerName, signal }) {
  root.innerHTML = `<section class="call-panel" hidden>
    <h2 class="visually-hidden" tabindex="-1" data-call-title>Calls and screen sharing</h2>
    <div class="stage-brand" data-stage-brand></div>
    <div class="call-notices">
      <p role="status" data-call-message></p>
      <p role="status" data-media-message></p>
    </div>
    <details class="call-settings">
      <summary aria-label="Devices" title="Devices"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"/></svg></summary>
      <div class="call-settings-body">
        <div class="call-devices">
          <label>Microphone <select data-mic-device><option value="">Default microphone</option></select></label>
          <label>Camera <select data-camera-device><option value="">Default camera</option></select></label>
        </div>
      </div>
    </details>
    <div class="call-lobby">
      <div data-call-invite hidden>
        <p role="status" data-caller></p>
        <div class="connection-actions">
          <button type="button" class="primary" data-accept-call>Accept call</button>
          <button type="button" class="text-button" data-reject-call>Decline call</button>
        </div>
      </div>
      <div data-call-start>
        <p data-call-help></p>
        <fieldset data-call-targets hidden><legend>Invite up to three devices</legend></fieldset>
        <div class="connection-actions">
          <button type="button" class="primary" data-voice disabled>Start voice call</button>
          <button type="button" class="secondary" data-video disabled>Start video call</button>
        </div>
      </div>
      <label class="approval-choice" data-join-muted><input type="checkbox"> Start with microphone and camera off</label>
    </div>
    <div data-call-controls hidden>
      <div class="connection-actions call-bar">
        <button type="button" class="text-button call-icon" data-mic aria-label="Turn microphone on"></button>
        <button type="button" class="text-button call-icon" data-camera aria-label="Turn camera on"></button>
        <button type="button" class="secondary call-icon" data-screen aria-label="Share screen"></button>
        <button type="button" class="text-button call-icon" data-fullscreen aria-label="Fullscreen" hidden></button>
        <button type="button" class="call-stop call-icon" data-end aria-label="End call"></button>
        <button type="button" class="secondary" data-play hidden>Play call media</button>
      </div>
      <div class="call-streams" data-local-streams></div>
      <div class="call-participants"></div>
    </div>
  </section>`;
  const details = root.firstElementChild;
  const get = (selector) => details.querySelector(selector);
  const invite = get("[data-call-invite]");
  const start = get("[data-call-start]");
  const targets = get("[data-call-targets]");
  const voice = get("[data-voice]");
  const video = get("[data-video]");
  const controls = get("[data-call-controls]");
  const play = get("[data-play]");
  const screen = get("[data-screen]");
  const fullscreen = get("[data-fullscreen]");
  const mic = get("[data-mic]");
  const camera = get("[data-camera]");
  const micSelect = get("[data-mic-device]");
  const cameraSelect = get("[data-camera-device]");
  const joinMuted = get("[data-join-muted] input");
  const participants = get(".call-participants");
  const callStatus = get("[data-call-message]");
  const summary = details.querySelector("[data-call-title]");
  const lobby = get(".call-lobby");
  const settings = get(".call-settings");
  const callBar = get(".call-bar");
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!settings.contains(event.target)) settings.open = false;
    },
    { signal },
  );
  setAction(get("[data-end]"), "End call", "endCall");
  const mediaDevices = navigator.mediaDevices;
  const rows = new Map();
  const targetRows = new Map();
  const blockedPlayback = new Set();
  const tracksByElement = new WeakMap();
  let call;

  function playMedia(element) {
    const stream = element.srcObject;
    void element
      .play()
      .then(() => {
        if (element.srcObject !== stream) return;
        blockedPlayback.delete(element);
        play.hidden = !blockedPlayback.size;
      })
      .catch(() => {
        if (element.srcObject !== stream || element.muted) return;
        blockedPlayback.add(element);
        play.hidden = false;
      });
  }

  function setMedia(element, tracks) {
    const previous = tracksByElement.get(element) ?? [];
    if (
      previous.length === tracks.length &&
      tracks.every((track, i) => track === previous[i])
    )
      return;
    tracksByElement.set(element, tracks);
    element.pause();
    element.srcObject = null;
    blockedPlayback.delete(element);
    play.hidden = !blockedPlayback.size;
    if (tracks.length) {
      element.srcObject = new MediaStream(tracks);
      playMedia(element);
    }
  }

  function videoView(parent, name, muted) {
    const view = document.createElement("figure");
    const label = document.createElement("figcaption");
    const element = document.createElement("video");
    element.autoplay = true;
    element.playsInline = true;
    element.muted = muted;
    view.dataset.source = name;
    view.append(label, element);
    parent.append(view);
    return {
      update(tracks) {
        view.hidden = !tracks.length;
        setMedia(element, tracks);
      },
      rename(person) {
        setText(label, `${person} · ${name}`);
      },
    };
  }

  const localStage = get("[data-local-streams]");
  const selfCamera = videoView(localStage, "camera", true);
  const selfScreen = videoView(localStage, "screen", true);
  selfCamera.rename("You");
  selfScreen.rename("You");

  function participantRow() {
    const tile = document.createElement("section");
    tile.className = "call-tile";
    const initial = document.createElement("span");
    initial.className = "tile-avatar";
    initial.setAttribute("aria-hidden", "true");
    const description = document.createElement("p");
    description.setAttribute("role", "status");
    const label = document.createElement("span");
    // Like other video calls: just the name, plus a small icon while muted.
    const muted = document.createElement("span");
    muted.className = "tile-muted";
    muted.setAttribute("role", "img");
    muted.setAttribute("aria-label", "Microphone off");
    muted.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.micOff}</svg>`;
    muted.hidden = true;
    description.append(label, muted);
    const audio = document.createElement("audio");
    audio.autoplay = true;
    tile.append(initial, description, audio);
    const videoStage = document.createElement("div");
    videoStage.className = "call-streams";
    tile.append(videoStage);
    const cameraView = videoView(videoStage, "camera", false);
    const screenView = videoView(videoStage, "screen", false);
    participants.append(tile);
    return {
      render({ name, link }) {
        const { mic, camera, screen, screenAudio } = link.remoteTracks;
        const connected = link.state === "connected";
        setText(
          label,
          connected
            ? name
            : `${name} · ${link.state === "reconnecting" ? "Reconnecting media…" : "Connecting media…"}`,
        );
        muted.hidden = !connected || Boolean(mic);
        setText(initial, Array.from(name)[0]?.toUpperCase() ?? "?");
        setMedia(audio, mic ? [mic] : []);
        cameraView.rename(name);
        cameraView.update(camera ? [camera] : []);
        screenView.rename(name);
        screenView.update(
          screen ? [screen, ...(screenAudio ? [screenAudio] : [])] : [],
        );
      },
      dispose() {
        if (tile.contains(document.activeElement)) summary.focus();
        setMedia(audio, []);
        cameraView.update([]);
        screenView.update([]);
        tile.remove();
      },
    };
  }

  function deviceOptions(select, kind, label) {
    const original = select.value;
    const options = call.local.devices.filter(
      (device) => device.kind === kind && device.deviceId,
    );
    const identity = JSON.stringify(
      options.map(({ deviceId, label }) => [deviceId, label]),
    );
    if (select.dataset.options === identity) return;
    select.dataset.options = identity;
    select.replaceChildren(
      new Option(`Default ${label.toLowerCase()}`, ""),
      ...options.map(
        ({ label: deviceName, deviceId }, index) =>
          new Option(deviceName || `${label} ${index + 1}`, deviceId),
      ),
    );
    if (options.some(({ deviceId }) => deviceId === original))
      select.value = original;
  }

  function selected() {
    return isOwner
      ? [...targetRows].filter(([, row]) => row.input.checked).map(([id]) => id)
      : call.peers.slice(0, 1);
  }

  function startButtons() {
    const count = selected().length;
    voice.disabled = video.disabled = !count;
    for (const { input } of targetRows.values())
      input.disabled = !input.checked && count >= MAX_CALL_GUESTS;
  }

  function updateTargets() {
    const peers = call.peers;
    for (const [id, row] of targetRows) {
      if (peers.includes(id)) continue;
      if (row.label.contains(document.activeElement)) summary.focus();
      row.label.remove();
      targetRows.delete(id);
    }
    if (isOwner) {
      for (const id of peers) {
        if (!targetRows.has(id)) {
          const label = document.createElement("label");
          label.className = "approval-choice";
          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = !targetRows.size && peers.length === 1;
          input.onchange = startButtons;
          const name = document.createElement("bdi");
          label.append(input, name);
          targets.append(label);
          targetRows.set(id, { label, input, name });
        }
        setText(targetRows.get(id).name, peerName(id));
      }
    }
    targets.hidden = !isOwner || !peers.length;
    setText(
      get("[data-call-help]"),
      !peers.length
        ? isOwner
          ? "Waiting for someone to join. Share the invitation link on the left."
          : "Waiting for the sender to connect."
        : isOwner
          ? ""
          : "Call the sender.",
    );
    startButtons();
  }

  // Fullscreen covers the whole call, so the controls stay in reach.
  function syncFullscreen() {
    const on = document.fullscreenElement === details;
    setAction(
      fullscreen,
      on ? "Exit fullscreen" : "Fullscreen",
      on ? "fullscreenExit" : "fullscreen",
    );
  }

  function update() {
    if (!call || signal.aborted) return;
    fullscreen.hidden = !details.requestFullscreen;
    if (!call.active && document.fullscreenElement === details)
      void document.exitFullscreen().catch(() => {});
    syncFullscreen();
    const incoming = call.incoming;
    invite.hidden = !incoming;
    lobby.hidden = call.active && !incoming;
    start.hidden = Boolean(incoming || call.active);
    controls.hidden = !call.active;
    get("[data-join-muted]").hidden = call.active;
    // Device settings sit beside End call during a call, else top right.
    if (call.active !== (settings.parentElement === callBar)) {
      settings.open = false;
      if (call.active) callBar.insertBefore(settings, get("[data-end]"));
      else lobby.before(settings);
    }
    if (
      details.contains(document.activeElement) &&
      document.activeElement.closest("[hidden]")
    )
      (incoming
        ? get("[data-accept-call]")
        : call.active
          ? get("[data-end]")
          : summary
      ).focus();
    if (incoming) {
      const type = `${incoming.group ? "group " : ""}${incoming.mode} call`;
      setText(
        get("[data-caller]"),
        `${peerName(incoming.peerId)} invited you to a ${type}.${incoming.group ? " Up to four people can share audio, video and screens in this call." : ""}`,
      );
    }
    updateTargets();
    const { tracks, pending, message } = call.local;
    setText(
      summary,
      tracks.screen
        ? "Calls and screen sharing · Sharing screen"
        : call.active
          ? "Calls and screen sharing · Call open"
          : "Calls and screen sharing",
    );
    setText(
      callStatus,
      [
        call.message,
        ...call.waiting.map((id) => `Waiting for ${peerName(id)}.`),
      ]
        .filter(Boolean)
        .join(" "),
    );
    setText(get("[data-media-message]"), message);
    deviceOptions(micSelect, "audioinput", "Microphone");
    deviceOptions(cameraSelect, "videoinput", "Camera");
    mic.disabled = !mediaDevices?.getUserMedia || pending.has("mic");
    camera.disabled = !mediaDevices?.getUserMedia || pending.has("camera");
    micSelect.disabled = mic.disabled;
    cameraSelect.disabled = camera.disabled;
    const micLive = Boolean(tracks.mic?.enabled);
    setAction(
      mic,
      tracks.mic
        ? tracks.mic.enabled
          ? "Mute microphone"
          : "Unmute microphone"
        : "Turn microphone on",
      micLive ? "mic" : "micOff",
      !micLive,
    );
    setAction(
      camera,
      tracks.camera ? "Turn camera off" : "Turn camera on",
      tracks.camera ? "camera" : "cameraOff",
      !tracks.camera,
    );
    screen.disabled = !mediaDevices?.getDisplayMedia || !call.participants.size;
    const sharing = Boolean(tracks.screen || pending.has("screen"));
    setAction(
      screen,
      !mediaDevices?.getDisplayMedia
        ? "Screen capture unavailable"
        : tracks.screen
          ? "Stop sharing screen"
          : pending.has("screen")
            ? "Cancel screen share"
            : "Share screen",
      sharing ? "screenStop" : "screen",
    );
    selfCamera.update(tracks.camera ? [tracks.camera] : []);
    selfScreen.update(tracks.screen ? [tracks.screen] : []);
    for (const [id, row] of rows) {
      if (call.participants.has(id)) continue;
      row.dispose();
      rows.delete(id);
    }
    for (const [id, participant] of call.participants) {
      if (!rows.has(id)) rows.set(id, participantRow());
      rows.get(id).render(participant);
    }
  }

  const devices = () => ({
    micId: micSelect.value,
    cameraId: cameraSelect.value,
    muted: joinMuted.checked,
  });
  voice.onclick = () => call.start(selected(), "voice", devices());
  video.onclick = () => call.start(selected(), "video", devices());
  get("[data-accept-call]").onclick = () => call.accept(devices());
  get("[data-reject-call]").onclick = () => call.reject();
  get("[data-end]").onclick = () => call.end();
  mic.onclick = () => call.toggleMic(micSelect.value);
  camera.onclick = () => {
    if (!call.active) return;
    if (call.local.tracks.camera) call.local.stop("camera");
    else
      void call.local.capture({ camera: true, cameraId: cameraSelect.value });
  };
  micSelect.onchange = () => {
    if (call.active && call.local.tracks.mic)
      void call.local.capture({ mic: true, micId: micSelect.value });
  };
  cameraSelect.onchange = () => {
    if (call.active && call.local.tracks.camera) {
      call.local.stop("camera");
      void call.local.capture({ camera: true, cameraId: cameraSelect.value });
    }
  };
  screen.onclick = () => {
    if (!call.active || !call.participants.size) return;
    if (call.local.tracks.screen || call.local.pending.has("screen"))
      call.local.stop("screen");
    // Like other video calls, the browser's own picker offers the audio choice.
    else void call.local.shareScreen(true);
  };
  play.onclick = () => [...blockedPlayback].forEach(playMedia);
  fullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement === details) await document.exitFullscreen();
      else await details.requestFullscreen();
    } catch {
      setText(callStatus, "Fullscreen is unavailable here.");
    }
  };
  details.addEventListener("fullscreenchange", syncFullscreen, { signal });
  mediaDevices?.addEventListener?.(
    "devicechange",
    () => {
      if (call) void call.local.enumerate();
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    () => {
      if (document.fullscreenElement === details)
        void document.exitFullscreen().catch(() => {});
      selfCamera.update([]);
      selfScreen.update([]);
      for (const row of rows.values()) row.dispose();
      rows.clear();
      details.hidden = true;
    },
    { once: true },
  );
  return {
    bind(session) {
      call = session;
      details.hidden = false;
      void call.local.enumerate();
      update();
    },
    update,
    canCall: (peerId) => call?.peers.includes(peerId),
    openFor(peerId) {
      if (!call?.peers.includes(peerId)) return;
      if (!call.active && !call.incoming) {
        for (const [id, row] of targetRows) row.input.checked = id === peerId;
        startButtons();
      }
      summary.focus();
    },
  };
}
