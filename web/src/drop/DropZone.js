// The whole window is one drop target. Jane appears while files are dragged
// over it, follows the pointer with her eyes and squishes happily on a drop.
import "./DropZone.css";
import { createJaneFace } from "./JaneFace.js";
import { lookAt, Spring } from "./Motion.js";

// Browsers repeat dragover while a drag is over the page. Silence this long
// means it left without telling us.
const STALL_MS = 700;
const CELEBRATE_MS = 900;
const EYE_TRAVEL = 16;

const carriesFiles = (event) =>
  Array.from(event.dataTransfer?.types ?? []).includes("Files");

// getTarget() says what a drop would do right now: either
// { title, detail, accept(dataTransfer) } or { refusal }.
export function mountDropZone({ janeUrl, getTarget }) {
  const zone = document.createElement("div");
  zone.className = "drop-zone";
  zone.innerHTML = `<div class="drop-card"><div class="drop-face"></div>
    <p class="drop-words" role="status"><strong></strong><span></span></p></div>`;
  const card = zone.querySelector(".drop-card");
  const blob = zone.querySelector(".drop-face");
  const title = zone.querySelector("strong");
  const detail = zone.querySelector("span");
  const jane = createJaneFace(janeUrl);
  blob.append(jane.element);
  // A popover sits in the top layer, above dialogs and prompts.
  const layered = typeof zone.showPopover === "function";
  if (layered) zone.popover = "manual";
  else zone.hidden = true;
  document.body.append(zone);

  const appear = new Spring(1, { stiffness: 260, damping: 17 });
  const squash = new Spring(0, { stiffness: 420, damping: 11 });
  const driftX = new Spring(0, { stiffness: 140, damping: 14 });
  const driftY = new Spring(0, { stiffness: 140, damping: 14 });
  const eyeX = new Spring(0, { stiffness: 300, damping: 24 });
  const eyeY = new Spring(0, { stiffness: 300, damping: 24 });
  const pointer = { x: 0, y: 0 };
  let open = false;
  let accepted = false;
  let reduced = false;
  let depth = 0;
  let frame = 0;
  let last = 0;
  let stallTimer;
  let doneTimer;

  function setVisible(visible) {
    if (!layered) zone.hidden = !visible;
    else if (visible !== zone.matches(":popover-open")) {
      if (visible) zone.showPopover();
      else zone.hidePopover();
    }
  }

  function words(heading, text) {
    title.textContent = heading;
    detail.textContent = text;
  }

  function tick(now) {
    const seconds = (now - last) / 1000;
    last = now;
    const face = jane.element.getBoundingClientRect();
    const look = accepted
      ? { x: 0, y: 0 }
      : lookAt(
          pointer.x - (face.left + face.width * 0.5),
          pointer.y - (face.top + face.height * 0.52),
          EYE_TRAVEL,
        );
    // Reduced motion keeps the eyes, which only move with the pointer.
    if (reduced) jane.look(look.x, look.y);
    else {
      eyeX.target = look.x;
      eyeY.target = look.y;
      jane.look(eyeX.step(seconds), eyeY.step(seconds));
      // Jane leans a little toward whatever is being carried in.
      driftX.target = accepted ? 0 : (pointer.x - innerWidth / 2) * 0.12;
      driftY.target = accepted ? 0 : (pointer.y - innerHeight / 2) * 0.12;
      card.style.transform = `translate(${driftX.step(seconds)}px, ${driftY.step(seconds)}px) scale(${appear.step(seconds)})`;
      const squish = squash.step(seconds);
      const tilt = Math.max(-12, Math.min(12, driftX.velocity * 0.04));
      blob.style.transform = `rotate(${tilt}deg) scale(${1 + squish}, ${1 - squish})`;
    }
    frame = requestAnimationFrame(tick);
  }

  function show(event) {
    clearTimeout(doneTimer);
    cancelAnimationFrame(frame);
    const target = getTarget();
    open = true;
    accepted = false;
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    zone.dataset.state = target.refusal ? "refused" : "ready";
    words(
      target.refusal ? "Not just now" : target.title,
      target.refusal ?? target.detail,
    );
    jane.setHappy(false);
    jane.look(0, 0);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    appear.reset(0.6, 1);
    squash.reset(0);
    for (const spring of [driftX, driftY, eyeX, eyeY]) spring.reset(0);
    card.style.transform = blob.style.transform = "";
    setVisible(true);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function hide() {
    clearTimeout(stallTimer);
    clearTimeout(doneTimer);
    cancelAnimationFrame(frame);
    open = accepted = false;
    depth = 0;
    setVisible(false);
  }

  function keepAlive() {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(hide, STALL_MS);
  }

  window.addEventListener("dragenter", (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    depth++;
    if (!open || accepted) show(event);
    keepAlive();
  });
  window.addEventListener("dragover", (event) => {
    if (!carriesFiles(event)) return;
    // Always claimed, so a stray drop never makes the browser open the file.
    event.preventDefault();
    if (!open || accepted) show(event);
    event.dataTransfer.dropEffect =
      zone.dataset.state === "refused" ? "none" : "copy";
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    keepAlive();
  });
  window.addEventListener("dragleave", (event) => {
    if (!open || accepted || !carriesFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) hide();
  });
  window.addEventListener("drop", (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    // Asked again: the session may have changed while the files hovered.
    const target = getTarget();
    if (target.refusal) return hide();
    // Synchronous on purpose: dropped items can only be read inside this event.
    target.accept(event.dataTransfer);
    if (!open) return;
    clearTimeout(stallTimer);
    depth = 0;
    accepted = true;
    zone.dataset.state = "done";
    words("Got it!", "Jane is reading your selection.");
    jane.setHappy(true);
    squash.velocity = 7;
    doneTimer = setTimeout(hide, CELEBRATE_MS);
  });
}
