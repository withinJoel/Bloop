import janeUrl from "./Mascot.png";
import { mountSessionPanel } from "./session/SessionPanel.js";

const STORAGE_KEY = "bloop.profile";
const app = document.querySelector("#app");
const profileButton = document.querySelector("#profile-button");
const dialog = document.querySelector("#profile-dialog");
const editForm = document.querySelector("#edit-form");
const editInput = document.querySelector("#edit-input");
let storageAvailable = true;
let sessionPanelOpen = false;
function takeInvite() {
  if (location.pathname !== "/join") return null;
  const { hash, search, protocol, hostname, username, password } = location;
  history.replaceState(null, "", "/join");
  if (
    search ||
    username ||
    password ||
    (protocol !== "https:" && hostname !== "127.0.0.1")
  )
    return null;
  const match = /^#([\w-]{21}[AQgw])\.([\w-]{42}[AEIMQUYcgkosw048])$/.exec(
    hash,
  );
  return match ? { roomId: match[1], inviteToken: match[2] } : null;
}
const invite = takeInvite();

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
  const colors = ["#b9a0f0", "#a6d4c5", "#f2b9a7", "#e5c37a", "#b5c7ef"];
  const color = colors[seed % colors.length];
  const eyes = 22 + (seed % 4);
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${color}"/><path d="M10 61c2-17 12-24 22-24s20 7 22 24" fill="#4f378b"/><circle cx="32" cy="27" r="16" fill="#fff8ef"/><circle cx="${eyes}" cy="27" r="2" fill="#211b2c"/><circle cx="${64 - eyes}" cy="27" r="2" fill="#211b2c"/><path d="M27 34q5 4 10 0" fill="none" stroke="#211b2c" stroke-width="2" stroke-linecap="round"/></svg>`;
}
function updateProfile() {
  profileButton.innerHTML = avatar(profile.avatarSeed);
  document.querySelector("#profile-avatar").innerHTML = avatar(
    profile.avatarSeed,
  );
  document.querySelector("#profile-name").textContent = profile.name;
  document.querySelector("#sound").checked = profile.sound;
  applyTheme();
}

function openSession(invitation) {
  sessionPanelOpen = true;
  mountSessionPanel(app, {
    invite: invitation,
    name: profile.name,
    onExit: () => {
      sessionPanelOpen = false;
      if (invitation) history.replaceState(null, "", "/");
      render();
      app.querySelector("#connect").focus();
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
    openSession(invite);
    return;
  }
  app.innerHTML = `<section class="home"><div class="home-intro"><div><h1 tabindex="-1"></h1><p>${joining ? "This invitation is missing or invalid. Reopen the full link from the sender." : "What would you like to do today?"}</p></div><div class="jane home-jane" aria-hidden="true"><img src="${janeUrl}" width="240" height="240" alt="" /></div></div><p class="availability">Use Connect to share a file with an approved device. Calls and scanning are in development.</p><div class="actions"><button disabled><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 18 18 6M8 6h10v10"/></svg></span><strong>Send</strong><small>Share files and folders</small></button><button id="connect"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg></span><strong>Connect</strong><small>Start a live link</small></button><button disabled><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/></svg></span><strong>Call</strong><small>Talk face to face</small></button><button disabled><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M7 12h10"/></svg></span><strong>Scan</strong><small>Open an invitation</small></button></div><p class="home-footer">Made for the moments you want to share <span aria-hidden="true">✳</span></p></section>`;
  document.querySelector("h1").textContent = joining
    ? "Your invitation"
    : `Hi, ${profile.name}.`;
  app.querySelector("#connect").onclick = () => openSession();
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
dialog.addEventListener("close", () => {
  editForm.hidden = true;
  document.querySelector("#edit-name").hidden = false;
  profileButton.focus();
});
document.querySelector("#edit-name").addEventListener("click", () => {
  editForm.hidden = false;
  document.querySelector("#edit-name").hidden = true;
  editInput.value = profile.name;
  document.querySelector("#edit-error").textContent = "";
  editInput.focus();
});
document.querySelector("#cancel-edit").addEventListener("click", () => {
  editForm.hidden = true;
  document.querySelector("#edit-name").hidden = false;
  document.querySelector("#edit-name").focus();
});
editForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = validName(editInput.value);
  if (!name) {
    document.querySelector("#edit-error").textContent =
      "Enter a name of 1–40 characters without control characters.";
    editInput.focus();
    return;
  }
  profile.name = name;
  saveProfile();
  render();
  editForm.hidden = true;
  document.querySelector("#edit-name").hidden = false;
  document.querySelector("#edit-name").focus();
});
document.querySelectorAll('input[name="theme"]').forEach((input) =>
  input.addEventListener("change", () => {
    profile.theme = input.value;
    applyTheme();
    saveProfile();
  }),
);
document.querySelector("#sound").addEventListener("change", (event) => {
  profile.sound = event.target.checked;
  saveProfile();
});
applyTheme();
render();
