import "./Intro.css";

// One right-facing chevron, shared by every "next" button.
export const CHEVRON = `<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;

const FOLDER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
const APPROVE = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/></svg>`;
const CLOCK = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;

// Three short, honest steps. Each is one small yes, and the name comes last,
// after Jane has given something first. The extra markup is fixed text only.
const STEPS = [
  {
    eyebrow: "A little closer, in a bloop.",
    title: "Hi, I’m Jane.",
    text: "I’m a little cloud who carries things between your devices and the people you care about. Three quick taps and we’re done.",
    caption: "Hello there!",
    action: "Nice to meet you",
  },
  {
    title: "Sharing, minus the hassle.",
    text: "No account to create and no cloud copy of your files. Just a link, a hello, and you’re connected.",
    caption: "Easy, right?",
    extra: `<div class="link-art" aria-hidden="true"><b></b><i></i><b></b></div>`,
    action: "That sounds nice",
  },
  {
    title: "You’re always in charge.",
    text: "Bloop only does what you say, and you can stop whenever you like.",
    caption: "Your call, always.",
    extra: `<ul class="intro-points">
      <li><span>${FOLDER}</span>You choose what gets shared</li>
      <li><span>${APPROVE}</span>You approve every guest</li>
      <li><span>${CLOCK}</span>Links expire on their own</li>
    </ul>`,
    action: "Let’s begin",
  },
];

// A short intro for first-time visitors. Skip is always one tap away.
// `onDone` runs after the last step or when the visitor skips.
export function mountIntro(root, { janeUrl, onDone }) {
  root.innerHTML = `<section class="welcome intro" aria-label="Welcome to Bloop">
    <div class="welcome-copy intro-copy">
      <p class="intro-eyebrow"></p>
      <h1 tabindex="-1"></h1>
      <p class="intro-text"></p>
      <div class="intro-extra"></div>
      <div class="intro-actions">
        <button class="primary" type="button" data-next></button>
        <button class="text-button" type="button" data-skip>Skip intro</button>
      </div>
      <ol class="intro-dots" aria-hidden="true">${STEPS.map(() => "<li></li>").join("")}</ol>
      <p class="visually-hidden" role="status" data-progress></p>
    </div>
    <figure class="mascot"><div class="jane" aria-hidden="true"><img src="${janeUrl}" width="272" height="272" alt="" /></div><figcaption></figcaption></figure>
  </section>`;
  const find = (selector) => root.querySelector(selector);
  const title = find("h1");
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  let step = 0;

  function show(index, animate) {
    step = index;
    const data = STEPS[index];
    const eyebrow = find(".intro-eyebrow");
    eyebrow.textContent = data.eyebrow ?? "";
    eyebrow.hidden = !data.eyebrow;
    title.textContent = data.title;
    find(".intro-text").textContent = data.text;
    find(".intro-extra").innerHTML = data.extra ?? "";
    find("[data-next]").innerHTML = `${data.action} ${CHEVRON}`;
    find("figcaption").textContent = data.caption;
    find("[data-progress]").textContent =
      `Step ${index + 1} of ${STEPS.length}`;
    for (const [position, dot] of [...find(".intro-dots").children].entries()) {
      if (position === index) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    }
    if (!animate || reducedMotion()) return;
    // The new words rise in, and Jane gives a little bounce.
    for (const element of root.querySelectorAll(
      ".intro-copy > :is(h1, .intro-text, .intro-extra)",
    ))
      element.animate(
        [
          { opacity: 0, translate: "0 1rem" },
          { opacity: 1, translate: "0 0" },
        ],
        {
          duration: 450,
          easing: "cubic-bezier(.2, 0, 0, 1)",
          fill: "backwards",
        },
      );
    find(".mascot .jane").animate(
      [{ scale: 1 }, { scale: 1.12, rotate: "-5deg" }, { scale: 1 }],
      { duration: 600, easing: "cubic-bezier(.34, 1.56, .64, 1)" },
    );
  }

  find("[data-next]").onclick = () => {
    if (step === STEPS.length - 1) return onDone();
    show(step + 1, true);
    title.focus({ preventScroll: true });
  };
  find("[data-skip]").onclick = () => onDone();
  show(0, false);
  title.focus({ preventScroll: true });
}
