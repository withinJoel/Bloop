// Motion maths for the drop zone. Pure, so it can be tested without a page.
const MAX_SLICE = 1 / 120;
const MAX_FRAME = 1 / 15;

// A damped spring. It is stepped in small slices so a slow frame cannot make it
// fly off.
export class Spring {
  constructor(value = 0, { stiffness = 200, damping = 18 } = {}) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.reset(value);
  }

  // Jump to a value with no motion left over.
  reset(value, target = value) {
    this.value = value;
    this.target = target;
    this.velocity = 0;
  }

  step(seconds) {
    let left = Math.min(Math.max(seconds, 0), MAX_FRAME);
    while (left > 0) {
      const slice = Math.min(left, MAX_SLICE);
      this.velocity +=
        ((this.target - this.value) * this.stiffness -
          this.velocity * this.damping) *
        slice;
      this.value += this.velocity * slice;
      left -= slice;
    }
    return this.value;
  }
}

// How far a pupil moves toward a point (dx, dy) away: never further than max,
// and only partway when the point is closer than reach.
export function lookAt(dx, dy, max, reach = 260) {
  const distance = Math.hypot(dx, dy);
  if (!distance) return { x: 0, y: 0 };
  const scale = (Math.min(distance / reach, 1) * max) / distance;
  return { x: dx * scale, y: dy * scale };
}
