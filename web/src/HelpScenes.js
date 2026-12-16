import janeUrl from "./Mascot.png";
import "./HelpScenes.css";

// Each prop is drawn around its own centre on a 300 × 112 stage.
const JANE = `<image href="${janeUrl}" x="-40" y="-40" width="80" height="80"/>`;
const PHONE =
  '<rect x="-22" y="-37" width="44" height="74" rx="10" fill="var(--pink)"/><path d="M-5 30H5"/>';
const FILE =
  '<path d="M-15-21H5L15-11V21H-15Z" fill="var(--container)"/><path d="M5-21V-11H15M-8-3H7M-8 4H4M-8 11H1"/>';
const LINK =
  '<path d="M-5 4a9 9 0 0 0 13 0l8-8A9 9 0 0 0 3-17L0-14M5-4A9 9 0 0 0-8-4l-8 8a9 9 0 0 0 13 13l3-3" stroke-width="5"/>';
const GLASS =
  '<circle r="16" fill="var(--container)" fill-opacity=".35"/><path d="M12 12L26 26" stroke-width="6"/>';
const DOOR =
  '<path d="M-23 35V-35H23V35Z" fill="var(--container)"/><circle cx="13" r="2"/>';
const CODE = "🍒 🌙 🐸 🍕";

function label(text, size = 23) {
  return `<text y="1" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="800" stroke="none" fill="var(--text)">${text}</text>`;
}

function codeCard(code, width) {
  return (
    card("", width) +
    code
      .split(" ")
      .map(
        (icon, index) =>
          `<g transform="translate(${index * 30 - 45} 0)">${label(icon, 19)}</g>`,
      )
      .join("")
  );
}

function card(text, width = 80) {
  return `<rect x="${-width / 2}" y="-18" width="${width}" height="36" rx="14" fill="var(--surface)"/>${label(text, 17)}`;
}

// The resting pose doubles as the complete reduced-motion illustration.
// Motion frames are offsets from it in SVG units, degrees and scale.
function prop(art, x, y, frames = []) {
  return { art, x, y, frames };
}

function jane(x, y, frames, size = 1) {
  return prop(`<g transform="scale(${size})">${JANE}</g>`, x, y, frames);
}

const POP = [[0, 8, 0, 0], [0, 8, 0, 0], [0, -3, 8, 1.2], []];
const HOP = [[], [0, 5, -8, 0.9], [0, -14, 10], []];
const PEEK = [[0, 65], [0, 65], [0, -5, -8], []];
const NOD = [[], [0, 0, -12], [0, 6, 8], []];

export const scenes = {
  guestCheck: [
    "A familiar name deserves a second look.",
    jane(49, 58, NOD),
    prop(card("Alex"), 137, 56),
    prop(GLASS, 155, 51, [[-43, 0], [-20, 0], []]),
    prop(DOOR, 247, 56),
  ],
  fileRoute: [
    "Keep both tabs open while the file travels.",
    prop(PHONE, 35, 56),
    jane(150, 72, NOD, 0.77),
    prop(PHONE, 265, 56),
    prop(FILE, 265, 53, [[-230, 0], [-115, -29], []]),
  ],
  hybridKeys: [
    "Two methods help the browsers agree on fresh keys.",
    jane(56, 58, HOP),
    prop(card("1 + 2"), 149, 56, POP),
    prop(label("🔑", 36), 246, 56, PEEK),
  ],
  beforeSharing: [
    "Check all twelve before you add the first file.",
    jane(45, 59, NOD),
    prop(card("12 / 12", 94), 145, 56),
    prop(FILE, 246, 56, PEEK),
  ],
  savedCopy: [
    "The session ended. The saved file is still there.",
    jane(54, 59, NOD),
    prop(card("Ended"), 147, 56, POP),
    prop(PHONE, 247, 56),
    prop(FILE, 247, 53),
  ],
  whyBloop: [
    "The link got around. The guest list is still yours.",
    jane(50, 58, NOD),
    prop(LINK, 119, 54, [[-44, 0, -35, 0], [], []]),
    prop(label("🐰", 29), 181, 30, HOP),
    prop(label("🐢", 29), 181, 81, PEEK),
    prop(card("Admit", 72), 249, 30, POP),
    prop(label("🔒", 26), 249, 81, [[0, -51, 0, 0], [0, -51, 0, 0], []]),
  ],
  about: [
    "My version? Mostly water, with a few patches.",
    jane(78, 60, HOP),
    prop(card("About"), 203, 54, [[0, 90], [0, -8], []]),
    prop(GLASS, 237, 60, [[-67, 0], [-67, 0], []]),
  ],
  selection: [
    "Packing the photos. Unpacking my diary.",
    jane(52, 60, NOD),
    prop(label("📁", 44), 222, 71),
    prop(label("🌄", 28), 222, 34, [[-112, 12], [-51, -15], []]),
    prop(label("📔", 30), 120, 73, [[100, -20], [100, -20], []]),
  ],
  preview: [
    "Tiny trailer. No popcorn required.",
    jane(58, 62, HOP),
    prop(FILE, 147, 56, [[0, 0, 0, 1.8], [], []]),
    prop(PHONE, 243, 56),
    prop(label("🌅"), 243, 52, [[-96, 0, 0, 0], [-96, 0], [-47, -24], []]),
  ],
  admit: [
    "The duck can send files. The goose is still on probation.",
    jane(48, 60, NOD),
    prop(label("🦆", 31), 126, 30, HOP),
    prop(label("🪿", 31), 126, 81),
    prop(card("Admit"), 214, 30, POP),
    prop(card("Deny"), 214, 81, [[90, 0], [90, 0], []]),
  ],
  offer: [
    "One special delivery for the cat. Please sign with a paw.",
    jane(51, 57, NOD),
    prop(label("🐱", 37), 245, 36),
    prop(label("🐶", 34), 245, 84),
    prop(FILE, 184, 36, [[-105, 30], [-56, -4, -20], []]),
    prop(label("🐾"), 179, 83, POP),
  ],
  recovery: [
    "A bookmark for your download. No folded corners.",
    jane(58, 60, PEEK),
    prop(FILE, 195, 59, [
      [0, 0, 0, 0],
      [0, 0, 0, 1.6],
      [0, 0, 0, 1.6],
    ]),
    prop(label("🔖", 31), 215, 37, [[0, -72], [0, -72], [0, 6], []]),
  ],
  cleanup: [
    "Sweeping up leftover bytes. Mind your toes.",
    jane(51, 60, HOP),
    prop(label("🗑️", 42), 250, 71),
    prop(label("▪ ▪ ▪"), 244, 42, [
      [-110, 40],
      [-52, 40],
      [-8, -12],
      [0, 20, 0, 0],
    ]),
    prop(label("🧹", 43), 187, 66, [[-85, 0, -35], [0, 0, 20], []]),
  ],
  receipt: [
    "The receipt says one file. Sadly, no loyalty points.",
    jane(71, 60, NOD),
    prop(label("🧾", 55), 207, 53, [[0, -96], [0, 7], []]),
    prop(GLASS, 222, 67, [[0, -38, 0, 0], [0, -38], []]),
  ],
  message: [
    "Check the audience before sending the surprise party plans.",
    jane(50, 60, HOP),
    prop(label("🐰", 32), 246, 33),
    prop(label("🐢", 32), 246, 80),
    prop(card("Psst…"), 175, 32, [[-95, 21, 0, 0.3], [-31, -6, -14], []]),
  ],
  delivery: [
    "Message delivered. The cat is typing with all four paws.",
    jane(49, 60, HOP),
    prop(label("🐱", 38), 237, 58),
    prop(label("✉️"), 182, 33, [[-93, 21], [-48, -7], []]),
    prop(card("…", 52), 166, 78, POP),
  ],
  export: [
    "My best jokes, now available in JSON.",
    jane(48, 57, NOD),
    prop(label("💬", 32), 125, 40, [[0, 0], [70, 13, 0, 0.1], []]),
    prop(FILE, 217, 41, POP),
    prop(card(".json"), 217, 83, [[0, 60], [0, 60], []]),
  ],
  map: [
    "The treasure was at the bakery all along.",
    jane(54, 58, NOD),
    prop(label("🗺️", 67), 197, 65),
    prop(label("📍", 29), 203, 41, [[0, -74], [0, 7], []]),
    prop(label("🥐"), 249, 65, POP),
  ],
  ring: [
    "Hello? Yes, this is cloud services.",
    jane(66, 62, HOP),
    prop(label("☎️", 44), 204, 68, [
      [0, 0, -14],
      [0, 0, 14],
      [0, 0, -14],
      [0, 0, 14],
      [],
    ]),
    prop(label("♫"), 247, 28, POP),
  ],
  devices: [
    "Muted just in time for my thunderous sneeze.",
    jane(66, 60, [[0, 0, -14], [0, 0, -20], [8, 6, 13], []]),
    prop(label("🎙️", 45), 204, 58),
    prop(
      '<path d="M-23-23L23 23" stroke="var(--error)" stroke-width="5"/>',
      204,
      58,
      POP,
    ),
  ],
  selfView: [
    "Oh good, my cloud hair is behaving.",
    prop(PHONE, 224, 56),
    jane(75, 60, [[], [0, 0, 16], [0, 0, -16], []]),
    jane(224, 53, [[], [0, 0, 16], [0, 0, -16], []], 0.48),
  ],
  lock: [
    "Double-check the password. My caps lock has trust issues.",
    jane(54, 61, NOD),
    prop(card("•••••"), 163, 55, [[0, 0], [6, 0], [-6, 0], []]),
    prop(label("🔐", 35), 248, 55, [[0, 0, 0, 0.6], [0, -10, -10], []]),
  ],
  route: [
    "Round trip measured. Still waiting for my souvenir.",
    jane(44, 58, NOD),
    prop(PHONE, 252, 55),
    prop(label("🏓", 27), 106, 51, [
      [0, 0],
      [108, -22, 125],
      [0, 0, 360],
    ]),
    prop(card("ms", 55), 164, 82, POP),
  ],
  basics: [
    "Two browsers walk into a Bloop. I’ll introduce you.",
    prop(PHONE, 47, 56, [[-80, 0], [10, 0], []]),
    prop(PHONE, 253, 56, [[80, 0], [-10, 0], []]),
    jane(150, 66, PEEK),
    prop(label("👋"), 188, 32, POP),
  ],
  invite: [
    "One invitation, two outfits.",
    jane(67, 62, HOP),
    prop(LINK, 161, 55, [[-80, 0, -45], [0, 0, 30], []]),
    prop(PHONE, 245, 56, [[-84, 0, 0, 0], [-84, 0, 0, 0], []]),
    prop(label("✉️"), 245, 53, POP),
  ],
  wait: [
    "I brought a book. Let the host know you’re here.",
    prop(DOOR, 223, 56),
    jane(94, 49, [[-120, 0], [0, 0], [0, 6, -10], []]),
    prop(label("📖", 44), 96, 81, [[0, 70], [0, 70], [0, -5], []]),
  ],
  download: [
    "Your browser has a downloads tray. Mine has crumbs.",
    prop('<path d="M-44-6V14H44V-6" stroke-width="6"/>', 204, 80),
    prop(FILE, 204, 64, [[0, -100], [0, -30], [0, 6], []]),
    jane(72, 63, NOD),
    prop(GLASS, 170, 54, [[-66, 14], [-30, -23], []]),
  ],
  pause: [
    "Snack break. Even files need a little buffering.",
    jane(59, 56, NOD),
    prop(label("🍿", 36), 105, 76, POP),
    prop(FILE, 252, 53, [[-151, 0], [-83, 0], [-83, 0], [-83, 0], []]),
    prop(label("Ⅱ"), 171, 19, [[0, 0, 0, 0], [], [], [], [0, 0, 0, 0]]),
  ],
  location: [
    "You found me. I’m at the bakery. Again.",
    prop('<path d="M0 54L38 10L109 40L175 0" stroke-dasharray="5 7"/>', 60, 36),
    prop(label("🥐", 41), 236, 66),
    jane(168, 69, [[-108, 17], [-70, -23], []], 0.68),
    prop(label("📍", 31), 168, 29, POP),
  ],
  screen: [
    "Share one window. Keep the surprise party a surprise.",
    prop(
      '<rect x="-55" y="-35" width="110" height="70" rx="10" fill="var(--container)"/><path d="M-25 44H25M0 35V44"/>',
      85,
      52,
    ),
    jane(85, 52, HOP, 0.72),
    prop(card("🎉 🥳 🎂", 106), 225, 56, [
      [-137, 0],
      [0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]),
    prop(label("🤫", 38), 225, 56, POP),
  ],
  camera: [
    "Permission first. Then my good side. They’re both good.",
    jane(74, 59, [[], [0, 0, -22], [0, 0, 22], []]),
    prop(label("📷", 48), 209, 60),
    prop(label("🔒", 34), 209, 60, [[], [], [0, -90], [0, -90]]),
    prop(label("✨"), 246, 29, POP),
  ],
  send: [
    "Special delivery! Keep my runway open.",
    jane(51, 64, [[0, 0, -14], [9, 0, 12], [-5, 3, -10], []]),
    prop(PHONE, 251, 56),
    prop(FILE, 246, 53, [
      [-175, 6, -20, 0.5],
      [-157, -12, 12],
      [-90, -29, 35],
      [-12, 2, -9],
      [],
    ]),
  ],
  connect: [
    "I sent a cookie. I got a recipe.",
    jane(43, 62, HOP),
    prop(PHONE, 255, 56),
    prop(label("🍪"), 209, 32, [
      [-138, 0],
      [-70, -10, 180],
      [0, 0, 360],
      [0, 0, 360],
    ]),
    prop(FILE, 98, 76, [[150, 0, 0, 0], [150, 0, 0, 0.6], [80, 8, -18], []]),
  ],
  call: [
    "Four callers. Three of them are me.",
    ...[JANE, JANE, label("🐥", 36), JANE].map((face, i) =>
      prop(
        `<rect x="-31" y="-32" width="62" height="64" rx="18" fill="var(--container)"/><g transform="scale(.74)">${face}</g>`,
        45 + 70 * i,
        56,
        [...Array(i).fill([0, 100]), [0, 100], [0, -9, i % 2 ? 8 : -8], []],
      ),
    ),
  ],
  scan: [
    "Found it! My turn to hold still.",
    jane(78, 60, [[-18, 3, -10], [12, 0, 14], [12, 0, 14], []]),
    prop(
      '<path d="M-32-15V-32H-15M15-32H32V-15M32 15V32H15M-15 32H-32V15M-20-20H-5V-5H-20ZM5-20H20V-5H5ZM-20 5H-5V20H-20ZM6 5H12V12H6ZM20 18H14"/>',
      206,
      56,
    ),
    prop(
      '<path d="M-36 0H36" stroke="var(--success)" stroke-width="4"/>',
      206,
      56,
      [[0, -31], [0, 31], [0, -31], []],
    ),
  ],
  profile: [
    "New look. Same cloud.",
    prop(label("☀️", 32), 64, 49, [[85, -10], [45, -20], []]),
    prop(label("🌙", 32), 237, 49, [[0, 100], [0, 100], [0, -8], []]),
    jane(150, 66, NOD),
    prop(label("🎩", 39), 150, 30, [
      [-55, -80, -70],
      [-25, -22, -24],
      [0, 8, 10],
      [],
    ]),
  ],
  expiry: [
    "When time’s up, the link turns into a pumpkin.",
    jane(57, 61, NOD),
    prop(
      '<circle r="23" fill="var(--pink)"/><path d="M0-16V0L11 5"/>',
      147,
      55,
      [[0, 0, -360], [0, 0, -90], []],
    ),
    prop(LINK, 234, 54, [[], [], [0, 0, 130, 0], [0, 0, 130, 0]]),
    prop(label("🎃", 44), 234, 54, POP),
  ],
  approval: [
    "Even ducks need an invitation.",
    jane(57, 61, NOD),
    prop(DOOR, 232, 56),
    prop(label("🦆", 34), 230, 66, [
      [-99, 0],
      [-84, -10, 12],
      [-84, 0],
      [-38, -12],
      [],
    ]),
    prop(card("Admit"), 146, 31, POP),
  ],
  permissions: [
    "Chat’s in. Calls are in. My secret pond stays secret.",
    jane(52, 62, HOP),
    ...["💬", "📞", "📍"].map((icon, i) =>
      prop(label(icon, 31), 124 + i * 63, 40, [[0, -80], [0, i * 7 - 10], []]),
    ),
    prop(label("✓"), 124, 79, POP),
    prop(label("✓"), 187, 79, POP),
    prop(label("🔒"), 250, 79, [[0, 30], [0, 30], [0, -10, -15], []]),
  ],
  password: [
    "Link by pigeon. Password by snail.",
    jane(44, 60, NOD),
    prop(label("🕊️", 32), 237, 31, [[-159, 25], [-90, -6], [], []]),
    prop(LINK, 193, 30, [[-115, 25, 0, 0.5], [-90, -6], [], []]),
    prop(label("🐌", 32), 144, 81, [[-60, 0], [-55, 0], [-35, 0], []]),
    prop(card("••••", 58), 197, 81, [[-60, 0], [-55, 0], [-35, 0], []]),
  ],
  protection: [
    "Four tiny detectives, reporting for duty.",
    jane(47, 61, NOD),
    ...["🍒", "🌙", "🐸", "🍕"].map((icon, i) =>
      prop(label(icon, 28), 110 + i * 48, 56, [
        ...Array(i).fill([0, -85]),
        [0, -85],
        [0, 14, 20],
        [],
      ]),
    ),
  ],
  join: [
    "Knock knock. Who’s there? A very small cloud.",
    prop(DOOR, 220, 56, [[], [3, 0, 3], [], [3, 0, 3], []]),
    jane(154, 65, [[-103, 0], [-48, -10], [8, 0, 15], [-9, 0], [8, 0, 15], []]),
    prop(label("♪"), 179, 23, POP),
  ],
  account: [
    "No signup form can catch me.",
    prop(card("Sign up", 94), 64, 60, [
      [-135, 0],
      [-58, -10, 6],
      [22, 4, -10],
      [],
    ]),
    prop(label("✕", 45), 64, 60, POP),
    jane(226, 60, [[-157, 0], [-87, -18, 15], [14, 5, 20], []]),
  ],
  direct: [
    "I’m a cloud. I still don’t keep your files.",
    prop(PHONE, 35, 56),
    prop(PHONE, 265, 56),
    jane(150, 79, [[0, -35], [0, 0, 0, 0.82], [0, 0, 0, 0.82], []], 0.77),
    prop(FILE, 265, 53, [
      [-230, 0],
      [-190, -15, -15],
      [-115, -28, 10],
      [-40, -15, 20],
      [],
    ]),
  ],
  close: [
    "Close the tab and I take a bow.",
    prop(
      '<rect x="-74" y="-40" width="148" height="80" rx="12" fill="var(--container)"/><path d="M-74-20H74M56-34L64-26M64-34L56-26"/>',
      150,
      56,
    ),
    jane(150, 65, [[], [0, 9, 15, 0.65], [75, -25, 22], [108, 5, -12]], 0.7),
    prop(card("Bye!", 80), 150, 66, POP),
  ],
  retry: [
    "Tried talking to the wall. It’s still blocking me.",
    prop(label("🧱", 40), 150, 77),
    prop(PHONE, 257, 56),
    jane(
      207,
      61,
      [
        [-155, 9],
        [-105, 8, 14],
        [-125, 8, -12],
        [-98, -22],
        [-54, -33, 15],
        [],
      ],
      0.72,
    ),
  ],
  capacity: [
    "Ten recipients. Four callers. Pretty good counting for a cloud with no fingers.",
    jane(50, 60, NOD),
    prop(card("Send × 10", 116), 186, 32, [[160, 0], [-8, 0], []]),
    prop(card("Call × 4", 116), 186, 80, [[-260, 0], [-260, 0], [8, 0], []]),
  ],
  size: [
    "I can squish. Your disk space can’t.",
    prop('<path d="M-38-14V29H38V-14" stroke-width="6"/>', 208, 71),
    prop(FILE, 208, 54, [
      [0, -76, 0, 2],
      [0, -16, -9, 1.8],
      [0, -26, 10, 1.7],
      [],
    ]),
    jane(71, 66, [[], [0, 7, -12, 0.75], [0, 2, 9, 1.08], []]),
  ],
  block: [
    "Unexpected guest? Block the device and use the new link.",
    jane(52, 62, NOD),
    prop(label("🚪", 47), 146, 58),
    prop(label("👻", 35), 233, 57, [
      [-42, 0],
      [-20, -8],
      [120, 0, 45],
      [120, 0, 45],
    ]),
    prop(LINK, 233, 57, POP),
  ],
  code: [
    "Two screens. One very unusual lunch order.",
    jane(54, 60, HOP),
    prop(codeCard(CODE, 145), 192, 33, [[0, -70], [0, 7], []]),
    prop(codeCard(CODE, 145), 192, 79, [[0, 70], [0, -7], []]),
  ],
  compare: [
    "Cherry, moon, frog… now I want pizza.",
    jane(51, 62, NOD),
    prop(codeCard(CODE, 158), 193, 56),
    prop(GLASS, 238, 54, [[-90, 0], [-60, 0], [-30, 0], []]),
  ],
  same: [
    "Even the pizza is in the right place.",
    prop(codeCard(CODE, 139), 76, 35, [[-160, 0], [0, 0], []]),
    prop(codeCard(CODE, 139), 224, 35, [[160, 0], [0, 0], []]),
    jane(150, 82, PEEK, 0.7),
  ],
  different: [
    "A banana snuck in. Stop and check before sharing.",
    jane(47, 60, [[], [0, -12, -16], [0, 0, 14], []]),
    prop(codeCard(CODE, 148), 191, 31),
    prop(codeCard("🍒 🌙 🍌 🍕", 148), 191, 81, [
      [0, 0],
      [6, 0],
      [-6, 0],
      [6, 0],
      [],
    ]),
    prop(
      '<circle r="15" stroke="var(--error)" stroke-width="3"/>',
      206,
      81,
      POP,
    ),
  ],
  identity: [
    "A matching code can’t tell you who’s under the hat.",
    jane(75, 66, HOP),
    jane(225, 66, NOD),
    prop(label("🎩", 35), 75, 31, [[150, 0], [74, -20, -24], []]),
    prop(label("🎩", 35), 225, 31, [[-150, 0], [-74, 5, 24], []]),
    prop(label("?", 32), 150, 60, POP),
  ],
  fresh: [
    "New connection, new lineup. Count me in again.",
    jane(51, 61, HOP),
    prop(codeCard(CODE, 152), 192, 56, [[], [], [0, -120, 25], [0, -120, 25]]),
    prop(codeCard("🌵 🥨 🐋 🎈", 152), 192, 56, [
      [0, 120],
      [0, 120],
      [0, -7, -5],
      [],
    ]),
  ],
};

function transformFrame([x = 0, y = 0, angle = 0, scale = 1]) {
  return {
    transform: `translate(${x}px,${y}px) rotate(${angle}deg) scale(${scale})`,
  };
}

export function attachScene(details, scene) {
  const [caption, ...props] = scene;
  const figure = document.createElement("figure");
  figure.className = "help-scene";
  // Artwork and captions are fixed local illustrations, never session data.
  figure.innerHTML = `
    <svg aria-hidden="true" viewBox="0 0 300 112">
      ${props.map(({ art, x, y }) => `<g transform="translate(${x} ${y})"><g>${art}</g></g>`).join("")}
    </svg>
    <figcaption>${caption}</figcaption>
    <button type="button" aria-label="Replay animation">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>
    </button>`;
  const actors = figure.querySelector("svg").children;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const animations = [];
  function play() {
    for (const animation of animations) animation.cancel();
    animations.length = 0;
    if (!details.open || motion.matches) return;
    props.forEach(({ frames }, index) => {
      if (frames.length) {
        animations.push(
          actors[index].firstElementChild.animate(frames.map(transformFrame), {
            duration: 1900,
            easing: "ease-in-out",
          }),
        );
      }
    });
  }
  props.forEach(({ frames }, index) => {
    if (frames.length) {
      actors[index].firstElementChild.style.transform = transformFrame(
        frames.at(-1),
      ).transform;
    }
  });
  figure.querySelector("button").onclick = play;
  details.addEventListener("toggle", () => {
    if (details.open) {
      details.append(figure);
      motion.addEventListener("change", play);
    } else {
      motion.removeEventListener("change", play);
      figure.remove();
    }
    play();
  });
}
