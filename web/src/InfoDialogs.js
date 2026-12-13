import janeUrl from "./Mascot.png";
import { version } from "./Version.json";
import "./InfoDialogs.css";

// The version is the same one the profile shows: Version.json, which the
// Version workflow bumps on every push to main.
const PORTFOLIO_URL = "https://joeljolly.vercel.app";
const TAGLINE = "Made with too much love and one very small cloud named Jane.";
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>';

const HELP_INTRO =
  "Bloop shares files, chats and calls straight between browsers. No account, no app to install.";
const HELP_GROUPS = [
  {
    title: "What each button does",
    items: [
      [
        "Send",
        "Share files and folders from this device. Pick what to share, create a live link, then pass on the link or QR code. Each person joins, you let them in, and they download straight from your browser. Keep Bloop open while they do.",
      ],
      [
        "Connect",
        "A two-way room on one link. Share files in both directions, chat, share your location or start a call. You choose what each device is allowed to do.",
      ],
      [
        "Call",
        "Voice or video calls with screen sharing, for up to four people including you.",
      ],
      [
        "Scan",
        "Opens your camera to read an invitation QR code and takes you straight to that session. If scanning doesn’t work, open the invitation link instead.",
      ],
      [
        "Your profile (top right)",
        "Change your display name and avatar, and switch between light, dark or system appearance.",
      ],
    ],
  },
  {
    title: "Link options",
    items: [
      [
        "Link expiry",
        "Choose how long the link works: this session, 5 minutes, 15 minutes, 1 hour or 24 hours.",
      ],
      [
        "Approve each recipient",
        "When on, nobody gets in until you admit them. Keep it on if it matters who joins.",
      ],
      [
        "Messages, location and calls",
        "In Connect you decide whether people can chat, share their location or call. Location sharing is off until you allow it.",
      ],
      [
        "Set a password",
        "Adds a password that guests must enter to join. Tell them the password separately from the link.",
      ],
      [
        "Tampering protection",
        "An optional four-emoji check on every connection. It’s off to keep things simple. If you turn it on, guests see it too. See the Tampering protection section below for how it works.",
      ],
    ],
  },
  {
    title: "Questions",
    items: [
      [
        "How do I join someone’s session?",
        "Open their link or tap Scan and read their QR code. Enter your display name, add the password if there is one, then wait for the sender to let you in.",
      ],
      [
        "Do I need an account?",
        "No. Your name and avatar are saved only in this browser.",
      ],
      [
        "Do my files go through a server?",
        "No. Files travel directly between the browsers over an encrypted connection. The server only helps the browsers find each other.",
      ],
      [
        "What happens if I close or refresh the page?",
        "The session ends for you. The sender needs to keep Bloop open while others download, and can create a fresh link any time.",
      ],
      [
        "It won’t connect. What can I try?",
        "Use a current browser over HTTPS, try Retry connection, or switch networks. Some strict networks block direct connections.",
      ],
      [
        "How many people can join?",
        "Send allows up to ten recipients. Calls allow up to four people, including the host.",
      ],
      [
        "Is there a file size limit?",
        "It depends on your network, free disk space and browser. Desktop Chrome or Edge is the best place to start for large files.",
      ],
      [
        "Someone joined who shouldn’t have.",
        "As the sender, choose Block device. Bloop disconnects them and makes a new link. Treat invitation links and QR codes like passwords.",
      ],
    ],
  },
];

const TAMPERING_INTRO =
  "An optional extra check that helps you tell whether anyone is tampering with the connection between two devices. It is off unless the sender turns it on.";
const TAMPERING_POINTS = [
  [
    "What it does",
    "When it is on, every connection shows a code of four emojis. Both devices work it out on their own from the secret keys protecting that connection, so nothing extra is sent. If the two screens show the same four, nobody is sitting in the middle.",
  ],
  [
    "How to check it",
    "Look at the four emojis here and on the other person’s screen. Compare them by eye, or read them out in person or over a call.",
  ],
  [
    "Same four?",
    "Then your connection runs straight to that device, and nobody is sitting in the middle changing things.",
  ],
  [
    "Different?",
    "Something may be tampering with the connection. Stop the session, switch to a network you trust and start again.",
  ],
  [
    "What it can’t do",
    "It can’t tell you who the person is, only that this connection really is between these two devices. It’s a quick human check, so for sensitive files also set a password and approve each person.",
  ],
  [
    "Why it changes",
    "A fresh connection makes a fresh code. If you see a new one later, for example after the connection is rebuilt, check it again.",
  ],
];

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createDialog(id, title, closeLabel) {
  const dialog = make("dialog", "info-dialog");
  dialog.id = id;
  dialog.setAttribute("aria-labelledby", `${id}-title`);
  const handle = make("div", "sheet-handle");
  handle.setAttribute("aria-hidden", "true");
  const heading = make("div", "profile-heading");
  const titleNode = make("h2", "", title);
  titleNode.id = `${id}-title`;
  const close = make("button", "icon-button");
  close.type = "button";
  close.setAttribute("aria-label", closeLabel);
  close.innerHTML = CLOSE_ICON;
  close.addEventListener("click", () => dialog.close());
  heading.append(titleNode, close);
  const body = make("div", "info-body");
  dialog.append(handle, heading, body);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  return { dialog, body };
}

function accordion(items) {
  const list = make("div", "help-list");
  for (const [question, answer] of items) {
    const details = make("details");
    details.append(make("summary", "", question), make("p", "", answer));
    list.append(details);
  }
  return list;
}

function buildHelp() {
  const { dialog, body } = createDialog("help-dialog", "Help", "Close help");
  body.append(make("p", "info-intro", HELP_INTRO));
  for (const group of HELP_GROUPS) {
    body.append(make("h3", "", group.title), accordion(group.items));
  }
  body.append(
    make("h3", "", "Tampering protection"),
    make("p", "info-intro", TAMPERING_INTRO),
    accordion(TAMPERING_POINTS),
  );
  return dialog;
}

function buildAbout() {
  const { dialog, body } = createDialog(
    "about-dialog",
    "About Bloop",
    "Close about",
  );
  body.classList.add("about-body");
  const art = make("div", "about-art");
  const jane = make("img");
  jane.src = janeUrl;
  jane.width = 120;
  jane.height = 120;
  jane.alt = "";
  art.append(jane);
  const author = make("a", "", "Joel Jolly");
  author.href = PORTFOLIO_URL;
  author.target = "_blank";
  author.rel = "noopener noreferrer";
  const by = make("p", "about-by");
  by.append("Developed by ", author);
  body.append(
    art,
    by,
    make("p", "about-line", TAGLINE),
    make("p", "about-version", `Version: ${version}`),
  );
  return dialog;
}

function buildTamperingInfo() {
  const { dialog, body } = createDialog(
    "tampering-dialog",
    "Tampering protection",
    "Close tampering protection",
  );
  const sample = make("p", "info-sample", "🦊🌵🎸🍕");
  sample.setAttribute("aria-hidden", "true");
  body.append(make("p", "info-intro", TAMPERING_INTRO), sample);
  for (const [heading, text] of TAMPERING_POINTS) {
    body.append(make("h3", "", heading), make("p", "info-text", text));
  }
  return dialog;
}

let helpDialog;
let aboutDialog;
let tamperingDialog;

function show(dialog) {
  if (dialog.open) return;
  dialog.showModal();
  dialog.scrollTop = 0;
}

export function openHelp() {
  helpDialog ??= buildHelp();
  show(helpDialog);
}

export function openAbout() {
  aboutDialog ??= buildAbout();
  show(aboutDialog);
}

export function openTamperingInfo() {
  tamperingDialog ??= buildTamperingInfo();
  show(tamperingDialog);
}
