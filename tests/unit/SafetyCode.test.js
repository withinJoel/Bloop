import assert from "node:assert/strict";
import test from "node:test";
import {
  SAFETY_ALPHABET,
  SAFETY_CODE_LENGTH,
  fingerprintsOf,
  safetyCode,
} from "../../web/src/session/SafetyCode.js";

const description = (...prints) =>
  [
    "v=0",
    ...prints.map((print) => `a=fingerprint:sha-256 ${print}`),
    "a=setup:actpass",
    "",
  ].join("\r\n");

const ALICE = "AA:11:22:33:44:55:66:77";
const BOB = "BB:88:99:AA:BB:CC:DD:EE";
const MALLORY = "CC:01:02:03:04:05:06:07";
const MALLORY_TOWARD_BOB = "DD:0A:0B:0C:0D:0E:0F:10";

test("the alphabet has 256 distinct single emojis", () => {
  assert.equal(SAFETY_ALPHABET.length, 256);
  assert.equal(new Set(SAFETY_ALPHABET).size, 256);
  for (const emoji of SAFETY_ALPHABET)
    assert.equal(Array.from(emoji).length, 1, emoji);
});

test("both browsers work out the same four emojis", async () => {
  const onAlice = await safetyCode(description(ALICE), description(BOB));
  const onBob = await safetyCode(description(BOB), description(ALICE));
  assert.equal(onAlice.length, SAFETY_CODE_LENGTH);
  assert.deepEqual(onAlice, onBob);
  for (const emoji of onAlice) assert.ok(SAFETY_ALPHABET.includes(emoji));
});

test("a changed fingerprint on the way gives the two screens different codes", async () => {
  const honest = await safetyCode(description(ALICE), description(BOB));
  const aliceSide = await safetyCode(
    description(ALICE),
    description(MALLORY),
  );
  const bobSide = await safetyCode(
    description(BOB),
    description(MALLORY_TOWARD_BOB),
  );
  assert.notDeepEqual(aliceSide, honest);
  assert.notDeepEqual(aliceSide, bobSide);
});

test("there is no code until both sides have a fingerprint", async () => {
  assert.equal(await safetyCode("v=0\r\n", description(BOB)), null);
  assert.equal(await safetyCode(description(ALICE), undefined), null);
});

test("fingerprints are normalised, de-duplicated and ordered", () => {
  assert.deepEqual(
    fingerprintsOf(description("EF:01", "AB:CD", "ab:cd")),
    ["sha-256 ab:cd", "sha-256 ef:01"],
  );
  assert.deepEqual(fingerprintsOf("a=setup:active\r\n"), []);
});
