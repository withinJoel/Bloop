import janeUrl from "./Mascot.png";
import "./HelpGuide.css";

const INVITE = [
  "link",
  "Share your invitation",
  "Select Create live link. Send the link privately or show the QR code on your screen.",
];
const GUIDES = {
  Send: [
    [
      "file",
      "Pick a file",
      "Open Send. Select Choose files or Choose folder, then check the list before sharing.",
    ],
    INVITE,
    [
      "download",
      "Stay until it’s saved",
      "If asked, admit only the guest you expect. Keep Bloop open while they accept and download the file.",
    ],
  ],
  Connect: [
    [
      "options",
      "Choose what’s allowed",
      "Open Connect, then More options. Choose whether guests can message, share location or call.",
    ],
    INVITE,
    [
      "chat",
      "Share both ways",
      "Admit the guest you expect if prompted. You can both share files and, if enabled, chat in the same room.",
    ],
  ],
  Call: [
    [
      "link",
      "Invite someone",
      "Open Call and select Create live link. Share the link privately and admit your guest if prompted.",
    ],
    [
      "video",
      "Choose voice or video",
      "Once connected, select Start voice call or Start video call. Allow the microphone and camera as needed.",
    ],
    [
      "phone",
      "Wait for an answer",
      "Your guest chooses Accept call to talk. When you’re finished, select End call.",
    ],
  ],
  Scan: [
    [
      "qr",
      "Find the QR code",
      "Open Scan. Choose Start camera and point it at the invitation, or use Choose QR image for a screenshot.",
    ],
    [
      "link",
      "Open the invitation",
      "When Bloop finds the code, select Open invitation if you trust the sender.",
    ],
    [
      "join",
      "Join the session",
      "Enter your name or password if asked. Select Join session and wait for approval if required.",
    ],
  ],
};

// Small illustrations only. The guide never opens a session or requests access.
const ICONS = {
  file: "M6 2h8l5 5v15H6z M14 2v6h5M10 13h5m-5 4h4",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  options:
    "M3 7h4m5 0h9M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3 17h9m5 0h4m-9 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  chat: "M4 5h16v12h-9l-6 4v-4H4zM8 10h8m-8 3h4",
  video: "M3 6h12v12H3zM15 10l6-4v12l-6-4",
  phone: "M4 4h5l1 5-3 2q2 4 6 6l2-3 5 1v5Q4 20 4 4z",
  qr: "M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 15v2m-6 4h2m4 0h.01",
  join: "M3 12h12m-5-5 5 5-5 5M14 3h7v18h-7",
};

export function createHelpGuide() {
  const guide = document.createElement("section");
  guide.className = "help-guide";
  guide.setAttribute("aria-labelledby", "guide-title");
  guide.innerHTML = `
    <h3 id="guide-title">Learn with Jane</h3>
    <div class="guide-topics" role="group" aria-label="Choose a walkthrough"></div>
    <div class="guide-scene" aria-hidden="true"></div>
    <div role="status" aria-atomic="true">
      <small></small>
      <h4></h4>
      <p></p>
    </div>
    <div class="guide-controls">
      <button type="button" class="secondary">Back</button>
      <button type="button" class="primary">Next</button>
    </div>`;
  const topics = guide.querySelector(".guide-topics");
  const [back, next] = guide.querySelectorAll(".guide-controls button");
  let topic = "Send";
  let step = 0;

  function render() {
    const steps = GUIDES[topic];
    const [icon, heading, instruction] = steps[step];
    for (const button of topics.children) {
      button.setAttribute("aria-pressed", String(button.textContent === topic));
    }
    guide.querySelector("small").textContent =
      `${topic} · ${step + 1} of ${steps.length}`;
    guide.querySelector("h4").textContent = heading;
    guide.querySelector("p").textContent = instruction;
    guide.querySelector(".guide-scene").innerHTML = `
      <img src="${janeUrl}" alt="" width="96" height="96">
      <div class="guide-route">
        <svg viewBox="0 0 24 24" data-icon="${icon}"><path d="${ICONS[icon]}"/></svg>
      </div>
      <div class="guide-device"></div>`;
    if (step === 0 && document.activeElement === back) next.focus();
    back.disabled = step === 0;
    next.textContent = step === steps.length - 1 ? "Replay" : "Next";
  }

  for (const name of Object.keys(GUIDES)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.onclick = () => {
      topic = name;
      step = 0;
      render();
    };
    topics.append(button);
  }
  back.onclick = () => {
    step--;
    render();
  };
  next.onclick = () => {
    step = (step + 1) % GUIDES[topic].length;
    render();
  };
  render();
  return guide;
}
