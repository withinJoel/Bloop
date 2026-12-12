import assert from "node:assert/strict";
import test from "node:test";
import { greetingFor } from "../../web/src/Greeting.js";

test("the greeting follows the local hour", () => {
  for (const [hour, expected] of [
    [0, "Hello"],
    [4, "Hello"],
    [5, "Good morning"],
    [11, "Good morning"],
    [12, "Good afternoon"],
    [16, "Good afternoon"],
    [17, "Good evening"],
    [21, "Good evening"],
    [22, "Hello"],
  ])
    assert.equal(greetingFor(hour), expected, `hour ${hour}`);
});
