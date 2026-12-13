import janeUrl from "./Mascot.png";
import avatarOne from "./Avatars/1.png";
import avatarTwo from "./Avatars/2.png";
import avatarThree from "./Avatars/3.png";
import avatarFour from "./Avatars/4.png";
import avatarFive from "./Avatars/5.png";
import avatarSix from "./Avatars/6.png";
import avatarSeven from "./Avatars/7.png";
import avatarEight from "./Avatars/8.png";
import { mountSessionPanel } from "./session/SessionPanel.js";
import { sweepRecovery } from "./storage/RecoveryFile.js";
import { parseInvite } from "./session/Invite.js";
import { mountIntro, CHEVRON } from "./Intro.js";
import { version } from "./Version.json";
import { greetingFor } from "./Greeting.js";
import { attachJane } from "./Jane.js";
import { openAbout, openHelp } from "./InfoDialogs.js";
import { mountDropZone } from "./drop/DropZone.js";

const STORAGE_KEY = "bloop.profile";
void sweepRecovery().catch(() => {});
const AVATAR_URLS = [
  avatarOne,
  avatarTwo,
  avatarThree,
  avatarFour,
  avatarFive,
  avatarSix,
  avatarSeven,
  avatarEight,
];
const app = document.querySelector("#app");
const profileButton = document.querySelector("#profile-button");
const dialog = document.querySelector("#profile-dialog");
const editForm = document.querySelector("#edit-form");
const editInput = document.querySelector("#edit-input");
const avatarPicker = document.querySelector("#avatar-picker");
const changeAvatarButton = document.querySelector("#change-avatar");
let storageAvailable = true;
let sessionPanelOpen = false;
let session;
// Set while the scanner is open, so leaving the home screen turns the camera off.
let closeScanner;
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
  for (const input of avatarPicker.querySelectorAll("input")) {
    input.checked =
      Number(input.value) === profile.avatarSeed % AVATAR_URLS.length;
  }
  applyTheme();
}

function openSession(invitation, entry = "connect") {
  sessionPanelOpen = true;
  closeScanner?.();
  session = mountSessionPanel(app, {
    invite: invitation,
    name: profile.name,
    sending: entry === "send",
    calling: entry === "call",
    onExit: () => {
      sessionPanelOpen = false;
      if (location.pathname === "/join") history.replaceState(null, "", "/");
      invite = null;
      render();
      app.querySelector("#" + entry).focus();
    },
  });
}

// What files dropped anywhere on the window would do on the current screen.
function dropTarget() {
  if (!profile.onboarded) return { refusal: "Tell Jane your name first." };
  if (document.querySelector("dialog[open]"))
    return { refusal: "Close this window first." };
  if (sessionPanelOpen) return session.dropTarget();
  return {
    title: "Drop to send",
    detail: "Jane will open Send with your files.",
    accept(data) {
      openSession(null, "send");
      // Still inside the drop event, so the new panel can read the items.
      session.dropTarget().accept?.(data);
    },
  };
}

// The intro is for first-time visitors. Skipping or finishing it is remembered
// when storage allows, and for this visit when it does not.
const INTRO_KEY = "bloop.introSeen";
function readIntroSeen() {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}
let introSeen = readIntroSeen();
function markIntroSeen() {
  introSeen = true;
  try {
    localStorage.setItem(INTRO_KEY, "1");
  } catch {
    // Remembered for this visit only.
  }
}

// A short celebration once the first name is saved, then the home screen.
function celebrate() {
  updateProfile();
  const colors = ["--primary", "--pink", "--mint", "--container"];
  const pieces = Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    const distance = 9 + (index % 3) * 2.5;
    const x = (Math.cos(angle) * distance).toFixed(2);
    const y = (Math.sin(angle) * distance).toFixed(2);
    return `<i style="--x:${x}rem;--y:${y}rem;--c:var(${colors[index % colors.length]});--delay:${(index % 4) * 60}ms"></i>`;
  }).join("");
  app.innerHTML = `<section class="welcome celebrate"><div class="welcome-copy"><h1 tabindex="-1"></h1><p>Your space is ready. Let’s share something.</p><button class="primary" id="celebrate-go" type="button">Let’s go ${CHEVRON}</button></div><figure class="mascot"><div class="confetti" aria-hidden="true">${pieces}</div><div class="jane" aria-hidden="true"><img src="${janeUrl}" width="272" height="272" alt="" /></div><figcaption>Yay, you’re in!</figcaption></figure></section>`;
  const title = app.querySelector("h1");
  title.textContent = `Lovely to meet you, ${profile.name}!`;
  title.focus();
  // No timer: the screen stays until the person chooses to go on, so it can
  // be read at any pace.
  app.querySelector("#celebrate-go").onclick = () => {
    render();
    document.querySelector("h1").focus();
  };
}

function render() {
  profileButton.hidden = !profile.onboarded;
  if (!profile.onboarded) {
    const compact = location.pathname === "/join";
    // First visit: a short, skippable intro before asking for a name. People
    // arriving from an invitation go straight to the name.
    if (!compact && !introSeen) {
      mountIntro(app, {
        janeUrl,
        onDone: () => {
          markIntroSeen();
          render();
          document.querySelector("h1").focus();
        },
      });
      return;
    }
    app.innerHTML = `<section class="welcome ${compact ? "compact" : ""}"><div class="welcome-copy"><h1 tabindex="-1">${compact ? "First, what’s your name?" : "One last thing…"}</h1><p>${compact ? "Choose a display name to continue to your invitation." : "What should Jane call you? Any name works, and you can change it whenever you like."}</p><form id="welcome-form" novalidate><label for="welcome-name">Display name</label><div class="welcome-input"><input id="welcome-name" autocomplete="nickname" maxlength="40" placeholder="What should we call you?" required /><button class="primary" type="submit">Continue ${CHEVRON}</button></div><p class="error" id="welcome-error" role="alert"></p></form><p class="storage-note" id="welcome-storage"></p></div><figure class="mascot"><div class="jane" aria-hidden="true"><img src="${janeUrl}" width="272" height="272" alt="" /></div><figcaption>Meet Jane, your Bloop companion</figcaption></figure></section>`;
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
        // Invited guests go straight on. A first visit gets a small celebration.
        if (compact) {
          render();
          document.querySelector("h1").focus();
        } else celebrate();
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
  closeScanner?.();
  app.innerHTML = `<section class="home"><div class="home-intro"><div><h1 tabindex="-1"></h1><p>${joining ? "This invitation is missing or invalid. Reopen the full link from the sender." : "What would you like to do today?"}</p></div><div class="jane home-jane"><img src="${janeUrl}" width="240" height="240" alt="" /><button type="button" class="jane-tap" aria-label="Say hi to Jane"></button><p class="jane-bubble" role="status"></p></div></div><div class="actions"><button id="send"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 18 18 6M8 6h10v10"/></svg></span><strong>Send</strong><small>Share files and folders</small></button><button id="connect"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg></span><strong>Connect</strong><small>Start a live link</small></button><button id="call"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/></svg></span><strong>Call</strong><small>Talk face to face</small></button><div class="scan-slot"><button id="scan"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M7 12h10"/></svg></span><strong>Scan</strong><small>Open an invitation</small></button></div></div><div class="home-links"><button type="button" id="help"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7M12 17h.01"/></svg>Help</button><button type="button" id="about"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>About</button></div><p class="home-footer">Made for the moments you want to share <span aria-hidden="true">✳</span></p></section>`;
  const title = document.querySelector("h1");
  if (joining) title.textContent = "Your invitation";
  else {
    // The greeting sits on its own smaller line so long names still fit.
    const greeting = document.createElement("span");
    greeting.className = "greeting";
    greeting.textContent = `${greetingFor(new Date().getHours())}, `;
    title.replaceChildren(greeting, `${profile.name}.`);
  }
  attachJane(app.querySelector(".home-jane"));
  app.querySelector("#connect").onclick = () => openSession();
  app.querySelector("#send").onclick = () => openSession(null, "send");
  app.querySelector("#call").onclick = () => openSession(null, "call");
  app.querySelector("#help").onclick = openHelp;
  app.querySelector("#about").onclick = openAbout;
  const scan = app.querySelector("#scan");
  scan.onclick = async () => {
    scan.disabled = true;
    try {
      const { openScanner } = await import("./session/InviteScanner.js");
      if (scan.isConnected) {
        scan.classList.add("is-scanning");
        closeScanner = openScanner(
          scan.parentElement,
          (invitation) => {
            history.replaceState(null, "", "/join");
            openSession(invitation);
          },
          () => {
            closeScanner = undefined;
            scan.classList.remove("is-scanning");
            scan.disabled = false;
            scan.focus({ preventScroll: true });
          },
        );
      }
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
document.querySelector("#build-version").textContent = `Version: ${version}`;
applyTheme();
render();
mountDropZone({ janeUrl, getTarget: dropTarget });
