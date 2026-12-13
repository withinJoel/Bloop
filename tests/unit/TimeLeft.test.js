import assert from "node:assert/strict";
import test from "node:test";
import { timeLeft } from "../../web/src/transfer/TimeLeft.js";

test("time left reads in minutes and hours", () => {
  for (const [seconds, expected] of [
    [1, "under a minute left"],
    [59, "under a minute left"],
    [60, "1 min left"],
    [120, "2 min left"],
    [3599, "1 h left"],
    [3600, "1 h left"],
    [5400, "1 h 30 min left"],
  ])
    assert.equal(timeLeft(seconds), expected, `${seconds} seconds`);
});
