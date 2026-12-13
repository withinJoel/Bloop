// The page for addresses that don't exist: Jane, some soap bubbles and a way home.
const BUBBLE_COUNT = 10;
const RESPAWN_MS = 2500;
const LINES = [
  "Hehe, that tickles!",
  "I looked behind every cloud. Twice.",
  "Maybe the page is in the wash?",
  "Home is just one tap away.",
  "Bloop! Still not here.",
];

// Keep the theme chosen in the app.
try {
  const theme = JSON.parse(localStorage.getItem("bloop.profile"))?.theme;
  if (theme === "light" || theme === "dark")
    document.documentElement.dataset.theme = theme;
} catch {
  // Blocked or damaged storage: follow the system theme.
}

const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const jane = document.querySelector(".lost-jane");
const speech = document.querySelector(".lost-speech");
let line = 0;
jane.querySelector("button").onclick = () => {
  speech.textContent = LINES[line++ % LINES.length];
  if (reducedMotion()) return;
  jane.querySelector("img").animate(
    [
      { rotate: "0deg", scale: "1" },
      { rotate: "-14deg", scale: "1.12 0.9" },
      { rotate: "12deg", scale: "0.92 1.1" },
      { rotate: "0deg", scale: "1" },
    ],
    { duration: 650, easing: "ease-in-out" },
  );
};

// Jane leans towards the pointer.
addEventListener("pointermove", ({ clientX }) => {
  if (reducedMotion()) return;
  const lean = (clientX / innerWidth - 0.5) * 16;
  jane.style.setProperty("--lean", `${lean.toFixed(1)}deg`);
});

const layer = document.querySelector(".bubbles");
const score = document.querySelector(".lost-score");
let popped = 0;

// Bubbles stay near the two sides, so they don't sit on top of the words.
function place(bubble, index) {
  const side = index % 2 ? 76 : 2;
  const row = Math.floor(index / 2);
  bubble.style.setProperty("--x", `${side + Math.random() * 16}%`);
  bubble.style.setProperty("--y", `${2 + row * 18 + Math.random() * 6}%`);
  bubble.style.setProperty("--size", `${2.75 + Math.random() * 2.5}rem`);
  bubble.style.setProperty("--delay", `${-Math.random() * 6}s`);
}

function pop(bubble, index) {
  // A keyboard user moves on to the next bubble instead of losing their place.
  if (document.activeElement === bubble)
    [...layer.children]
      .find((other) => other !== bubble && !other.disabled)
      ?.focus();
  bubble.disabled = true;
  bubble.classList.add("is-popped");
  popped++;
  score.textContent =
    popped >= 10
      ? `Squeaky clean! ${popped} bubbles popped ✨`
      : `${popped} ${popped === 1 ? "bubble" : "bubbles"} popped`;
  setTimeout(() => {
    place(bubble, index);
    bubble.classList.remove("is-popped");
    bubble.disabled = false;
  }, RESPAWN_MS);
}

for (let index = 0; index < BUBBLE_COUNT; index++) {
  const bubble = document.createElement("button");
  bubble.type = "button";
  bubble.className = "bubble";
  bubble.setAttribute("aria-label", "Pop a bubble");
  place(bubble, index);
  bubble.onclick = () => pop(bubble, index);
  layer.append(bubble);
}
