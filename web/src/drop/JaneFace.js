// Jane with eyes that can move. Her artwork is a flat picture, so an SVG of the
// same size sits on top: it paints over the drawn eyes and adds live ones.
// Numbers are pixels of the 1254 px source, Mascot.png. Measure them again if
// the artwork changes. The colours are the artwork's own, in every theme.
const EYES = [
  {
    id: "left",
    cx: 429,
    cy: 648,
    tilt: 14.8,
    iris: [419, 722, 80, 55],
    glint: [464.5, 592],
    dot: [402.5, 643],
  },
  {
    id: "right",
    cx: 816,
    cy: 649,
    tilt: -10.2,
    iris: [821, 722, 78, 55],
    glint: [785, 594],
    dot: [846.5, 642],
  },
];
const RADIUS_X = 98;
const RADIUS_Y = 110;

function eye({ id, cx, cy, tilt, iris, glint, dot }) {
  const shape = `cx="${cx}" cy="${cy}" transform="rotate(${tilt} ${cx} ${cy})"`;
  const clip = `drop-jane-${id}`;
  return `<clipPath id="${clip}"><ellipse ${shape} rx="${RADIUS_X}" ry="${RADIUS_Y}"/></clipPath>
    <ellipse ${shape} rx="${RADIUS_X + 3}" ry="${RADIUS_Y + 3}" fill="#fbf9fd"/>
    <g class="jane-eye" data-ball>
      <ellipse ${shape} rx="${RADIUS_X}" ry="${RADIUS_Y}" fill="#460962"/>
      <g clip-path="url(#${clip})"><g data-iris>
        <ellipse cx="${iris[0]}" cy="${iris[1]}" rx="${iris[2]}" ry="${iris[3]}" fill="#b55aee"/>
        <circle cx="${glint[0]}" cy="${glint[1]}" r="33" fill="#fdfcfd"/>
        <circle cx="${dot[0]}" cy="${dot[1]}" r="13.5" fill="#fdfcfd"/>
      </g></g>
    </g>
    <path class="jane-smile" d="M${cx - 72} ${cy + 28}Q${cx} ${cy - 72} ${cx + 72} ${cy + 28}"/>`;
}

export function createJaneFace(janeUrl) {
  const element = document.createElement("div");
  element.className = "jane-face";
  element.innerHTML = `<img src="${janeUrl}" width="288" height="288" alt="" />
    <svg viewBox="0 0 1254 1254" aria-hidden="true">${EYES.map(eye).join("")}</svg>`;
  const balls = element.querySelectorAll("[data-ball]");
  const irises = element.querySelectorAll("[data-iris]");
  return {
    element,
    // Offsets are in source pixels. The iris travels further than the eye.
    look(x, y) {
      for (const ball of balls)
        ball.setAttribute("transform", `translate(${x} ${y})`);
      for (const iris of irises)
        iris.setAttribute("transform", `translate(${x * 0.8} ${y * 0.8})`);
    },
    setHappy(happy) {
      element.classList.toggle("is-happy", happy);
    },
  };
}
