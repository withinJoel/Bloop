import assert from "node:assert/strict";
import { test } from "node:test";
import { lookAt, Spring } from "../../web/src/drop/Motion.js";

const run = (spring, frames, seconds = 1 / 60) => {
  const values = [];
  for (let index = 0; index < frames; index++)
    values.push(spring.step(seconds));
  return values;
};

test("a spring overshoots its target and then settles on it", () => {
  const spring = new Spring(0, { stiffness: 260, damping: 14 });
  spring.target = 1;
  const values = run(spring, 180);
  assert.ok(Math.max(...values) > 1);
  assert.ok(Math.abs(values.at(-1) - 1) < 0.001);
});

test("a long stalled frame does not make a spring fly off", () => {
  const spring = new Spring(0, { stiffness: 420, damping: 11 });
  spring.target = 1;
  for (const value of run(spring, 100, 30))
    assert.ok(Number.isFinite(value) && value > -1 && value < 3);
});

test("reset leaves no motion behind", () => {
  const spring = new Spring();
  spring.target = 5;
  run(spring, 5);
  spring.reset(2);
  assert.equal(spring.step(1 / 60), 2);
  assert.equal(spring.velocity, 0);
});

test("eyes look toward a point without passing their limit", () => {
  assert.deepEqual(lookAt(0, 0, 16), { x: 0, y: 0 });
  assert.deepEqual(lookAt(1000, 0, 16), { x: 16, y: 0 });
  assert.deepEqual(lookAt(0, -130, 16, 260), { x: 0, y: -8 });
  const diagonal = lookAt(900, 900, 16);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 16) < 1e-9);
});
