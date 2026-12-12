import janeUrl from "./Mascot.png";
import avatarOne from "./Avatars/1.png";
import avatarTwo from "./Avatars/2.png";
import avatarThree from "./Avatars/3.png";
import avatarFour from "./Avatars/4.png";
import avatarFive from "./Avatars/5.png";
import { mountSessionPanel } from "./session/SessionPanel.js";
import { sweepRecovery } from "./storage/RecoveryFile.js";
import { parseInvite } from "./session/Invite.js";
import { version } from "./Version.json";

const STORAGE_KEY = "bloop.profile";
void sweepRecovery().catch(() => {});
const AVATAR_URLS = [avatarOne, avatarTwo, avatarThree, avatarFour, avatarFive];
const app = document.querySelector("#app");
const profileButton = document.querySelector("#profile-button");
const dialog = document.querySelector("#profile-dialog");
const editForm = document.querySelector("#edit-form");
const editInput = document.querySelector("#edit-input");
const avatarPicker = document.querySelector("#avatar-picker");
const changeAvatarButton = document.querySelector("#change-avatar");
let storageAvailable = true;
let sessionPanelOpen = false;
function takeInvite() {
  if (location.pathname !== "/join") return null;
  const invitation = parseInvite(location.href, location.origin);
  history.replaceState(null, "", "/join");
  return invitation;
}
let invite = takeInvite();

function validName(value) {
  const name = value.trim();
  return name.length >= 1 && name.length <= 40 && !/\p{Cc}/u.test(name)
    ? name
    : "";
}

function createSeed() {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0];
}

function loadProfile() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (
      stored &&
      stored.onboarded === true &&
      validName(stored.name) &&
      Number.isInteger(stored.avatarSeed) &&
      stored.avatarSeed >= 0 &&
      stored.avatarSeed <= 4294967295
    ) {
      return {
        name: validName(stored.name),
        avatarSeed: stored.avatarSeed,
        onboarded: true,
        theme: ["system", "light", "dark"].includes(stored.theme)
          ? stored.theme
          : "system",
        sound: stored.sound === true,
      };
    }
  } catch {
    storageAvailable = false;
  }
  return {
    name: "",
    avatarSeed: createSeed(),
    onboarded: false,
    theme: "system",
    sound: false,
  };
}

let profile = loadProfile();
function saveProfile() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  document.querySelector("#profile-storage").textContent = storageAvailable
    ? ""
    : "Your settings are available only for this visit because browser storage is unavailable.";
}
function applyTheme() {
  document.documentElement.dataset.theme = profile.theme;
  document.querySelector(
    `input[name="theme"][value="${profile.theme}"]`,
  ).checked = true;
}
function avatar(seed) {
  const url = AVATAR_URLS[seed % AVATAR_URLS.length];
  return `<img src="${url}" width="56" height="56" alt="" />`;
}
function updateProfile() {
  profileButton.innerHTML = avatar(profile.avatarSeed);
  document.querySelector("#profile-avatar").innerHTML = avatar(
    profile.avatarSeed,
  );
  document.querySelector("#profile-name").textContent = profile.name;
  document.querySelector("#sound").checked = profile.sound;
  for (const input of avatarPicker.querySelectorAll("input")) {
    input.checked =
      Number(input.value) === profile.avatarSeed % AVATAR_URLS.length;
  }
  applyTheme();
}

function openSession(invitation, entry = "connect") {
  sessionPanelOpen = true;
  mountSessionPanel(app, {
    invite: invitation,
    name: profile.name,
    sending: entry === "send",
    calling: entry === "call",
    onExit: () => {
      sessionPanelOpen = false;
      if (invitation || location.pathname === "/join")
        history.replaceState(null, "", "/");
      invite = null;
      render();
      app.querySelector("#" + entry).focus();
    },
  });
}

function render() {
  profileButton.hidden = !profile.onboarded;
  if (!profile.onboarded) {
    const compact = location.pathname === "/join";
    app.innerHTML = `<section class="welcome ${compact ? "compact" : ""}"><div class="welcome-copy"><h1>${compact ? "First, what’s your name?" : "A little closer, in a bloop."}</h1><p>${compact ? "Choose a display name to continue to your invitation." : "Share the things you choose, while you’re here. Let’s start with your name."}</p><form id="welcome-form" novalidate><label for="welcome-name">Display name</label><div class="welcome-input"><input id="welcome-name" autocomplete="nickname" maxlength="40" placeholder="What should we call you?" required /><button class="primary" type="submit">Continue <span aria-hidden="true">→</span></button></div><p class="error" id="welcome-error" role="alert"></p></form><p class="storage-note" id="welcome-storage"></p></div><figure class="mascot"><div class="jane" aria-hidden="true"><img src="${janeUrl}" width="272" height="272" alt="" /></div><figcaption>Meet Jane, your Bloop companion</figcaption></figure></section>`;
    document.querySelector("#welcome-storage").textContent = storageAvailable
      ? ""
      : "Browser storage is unavailable; your settings will last only for this visit.";
    document
      .querySelector("#welcome-form")
      .addEventListener("submit", (event) => {
        event.preventDefault();
        const input = document.querySelector("#welcome-name");
        const name = validName(input.value);
        if (!name) {
          document.querySelector("#welcome-error").textContent =
            "Enter a name of 1–40 characters without control characters.";
          input.focus();
          return;
        }
        profile.name = name;
        profile.onboarded = true;
        saveProfile();
        render();
        document.querySelector("h1").focus();
      });
    return;
  }
  updateProfile();
  if (sessionPanelOpen) return;
  const joining = location.pathname === "/join";
  if (joining && invite) {
    const pending = invite;
    invite = null;
    openSession(pending);
    return;
  }
  app.innerHTML = `<section class="home"><div class="home-intro"><div><h1 tabindex="-1"></h1><p>${joining ? "This invitation is missing or invalid. Reopen the full link from the sender." : "What would you like to do today?"}</p></div><div class="jane home-jane" aria-hidden="true"><img src="${janeUrl}" width="240" height="240" alt="" /></div></div><div class="actions"><button id="send"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 18 18 6M8 6h10v10"/></svg></span><strong>Send</strong><small>Share files and folders</small></button><button id="connect"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg></span><strong>Connect</strong><small>Start a live link</small></button><button id="call"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/></svg></span><strong>Call</strong><small>Talk face to face</small></button><button id="scan"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M7 12h10"/></svg></span><strong>Scan</strong><small>Open an invitation</small></button></div><p class="home-footer">Made for the moments you want to share <span aria-hidden="true">✳</span></p></section>`;
  document.querySelector("h1").textContent = joining
    ? "Your invitation"
    : `Hi, ${profile.name}.`;
  app.querySelector("#connect").onclick = () => openSession();
  app.querySelector("#send").onclick = () => openSession(null, "send");
  app.querySelector("#call").onclick = () => openSession(null, "call");
  const scan = app.querySelector("#scan");
  scan.onclick = async () => {
    scan.disabled = true;
    try {
      const { openScanner } = await import("./session/InviteScanner.js");
      if (scan.isConnected)
        openScanner(app, (invitation) => {
          history.replaceState(null, "", "/join");
          openSession(invitation);
        });
    } catch {
      if (scan.isConnected) {
        const status = document.createElement("p");
        status.setAttribute("role", "alert");
        status.textContent =
          "Couldn’t start the scanner. Open the invitation link instead.";
        scan.closest(".actions").after(status);
      }
    } finally {
      scan.disabled = false;
    }
  };
}
profileButton.addEventListener("click", () => {
  updateProfile();
  dialog.showModal();
});
document
  .querySelector("#close-profile")
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
const avatarSlide = document.querySelector("#avatar-panel");
const nameSlide = document.querySelector("#name-panel");
const editNameButton = document.querySelector("#edit-name");
// Only one profile panel is open at a time: "avatar", "name" or null.
function setPanel(which) {
  for (const [slide, key, button] of [
    [avatarSlide, "avatar", changeAvatarButton],
    [nameSlide, "name", editNameButton],
  ]) {
    const open = which === key;
    slide.toggleAttribute("data-open", open);
    slide.inert = !open;
    button.setAttribute("aria-expanded", String(open));
  }
}
dialog.addEventListener("close", () => {
  setPanel(null);
  profileButton.focus();
});
avatarPicker.querySelector(".avatar-options").innerHTML = AVATAR_URLS.map(
  (url, index) =>
    `<label><input type="radio" name="avatar" value="${index}" aria-label="Avatar ${index + 1}" /><img src="${url}" width="64" height="64" alt="" /></label>`,
).join("");
changeAvatarButton.addEventListener("click", () => {
  if (avatarSlide.hasAttribute("data-open")) return setPanel(null);
  // Switching from the name editor saves the name first.
  if (nameSlide.hasAttribute("data-open") && !commitName(false)) return;
  setPanel("avatar");
  avatarPicker.querySelector("input:checked").focus({ preventScroll: true });
});
avatarPicker.addEventListener("change", (event) => {
  const index = Number(event.target.value);
  if (!Number.isInteger(index) || index < 0 || index >= AVATAR_URLS.length)
    return;
  profile.avatarSeed = index;
  saveProfile();
  updateProfile();
});
editNameButton.addEventListener("click", () => {
  if (nameSlide.hasAttribute("data-open")) return setPanel(null);
  setPanel("name");
  editInput.value = profile.name;
  document.querySelector("#edit-error").textContent = "";
  editInput.focus({ preventScroll: true });
});
document.querySelector("#cancel-edit").addEventListener("click", () => {
  setPanel(null);
  editNameButton.focus();
});
function commitName(refocus) {
  const name = validName(editInput.value);
  if (!name) {
    document.querySelector("#edit-error").textContent =
      "Enter a name of 1–40 characters without control characters.";
    editInput.focus();
    return false;
  }
  profile.name = name;
  saveProfile();
  render();
  setPanel(null);
  if (refocus) editNameButton.focus();
  return true;
}
editForm.addEventListener("submit", (event) => {
  event.preventDefault();
  commitName(true);
});
let themeOrigin = null;
function switchTheme(apply, origin) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce || !origin) return apply();
  const { x, y } = origin;
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  const transition = document.startViewTransition(apply);
  const root = document.documentElement;
  root.classList.add("theme-switching");
  transition.finished.finally(() => root.classList.remove("theme-switching"));
  transition.ready
    .then(() =>
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 750,
          easing: "cubic-bezier(.2, 0, 0, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    )
    .catch(() => {});
}
document.querySelectorAll('input[name="theme"]').forEach((input) => {
  input.addEventListener("click", (event) => {
    if (event.detail > 0) {
      themeOrigin = { x: event.clientX, y: event.clientY };
    } else {
      const box = input.closest("label").getBoundingClientRect();
      themeOrigin = {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
      };
    }
  });
  input.addEventListener("change", () => {
    profile.theme = input.value;
    switchTheme(applyTheme, themeOrigin);
    saveProfile();
  });
});
let audioContext;
let audioUnlocked = false;
function unlockAudio() {
  if (!profile.sound || audioUnlocked) return;
  const AudioContextClass =
    globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    audioContext = new AudioContextClass();
    audioUnlocked = true;
    void audioContext.resume().catch(() => {});
  } catch {
    audioContext = undefined;
  }
}
document.addEventListener("pointerdown", unlockAudio);
document.addEventListener("keydown", unlockAudio);
document.addEventListener("bloop-feedback", (event) => {
  if (!profile.sound || !audioContext || audioContext.state !== "running")
    return;
  const start = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(
    event.detail === "success" ? 660 : 330,
    start,
  );
  oscillator.frequency.linearRampToValueAtTime(
    event.detail === "success" ? 880 : 220,
    start + 0.12,
  );
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.06, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(start + 0.21);
});
window.addEventListener("pagehide", () => {
  if (audioContext) void audioContext.close();
  audioContext = undefined;
  audioUnlocked = false;
});
document.querySelector("#sound").addEventListener("change", (event) => {
  profile.sound = event.target.checked;
  if (profile.sound) unlockAudio();
  saveProfile();
});
document.querySelector("#build-version").textContent = `Version: ${version}`;
applyTheme();
render();
