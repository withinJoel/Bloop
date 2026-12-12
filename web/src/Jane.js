// Tap Jane on the home screen: she wiggles and says a line.
const LINES = [
  "Hehe, that tickles!",
  "I’m 90% cloud, 10% courier.",
  "Got something for me to carry?",
  "No account? No problem.",
  "Boop! I mean… bloop!",
  "You’re doing great today.",
];

export function attachJane(figure) {
  const button = figure.querySelector(".jane-tap");
  const bubble = figure.querySelector(".jane-bubble");
  const image = figure.querySelector("img");
  let last = -1;
  let timer;
  button.onclick = () => {
    // Step ahead by a random amount so a line never repeats straight away.
    last =
      (last + 1 + Math.floor(Math.random() * (LINES.length - 1))) %
      LINES.length;
    bubble.textContent = LINES[last];
    clearTimeout(timer);
    timer = setTimeout(() => {
      bubble.textContent = "";
    }, 3500);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    image.animate(
      [
        { rotate: "0deg" },
        { rotate: "-12deg" },
        { rotate: "10deg" },
        { rotate: "-6deg" },
        { rotate: "0deg" },
      ],
      { duration: 600, easing: "ease-in-out" },
    );
  };
}
