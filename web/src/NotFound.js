// The page for addresses that don't exist: Jane and a way home.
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
