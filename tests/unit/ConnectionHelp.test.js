import assert from "node:assert/strict";
import test from "node:test";
import {
  connectionDetails,
  FAILED_TITLE,
  failureHelp,
  peerStatus,
} from "../../web/src/session/ConnectionHelp.js";

test("approval takes priority over the peer connection state", () => {
  assert.equal(
    peerStatus({ pending: true, state: "connected" }),
    "Waiting for approval",
  );
  assert.equal(peerStatus({ state: "connected" }), "Connected");
  assert.equal(peerStatus({ state: "failed" }), FAILED_TITLE);
  assert.equal(peerStatus({}), "Waiting for signalling…");
});

test("connection details round browser measurements and preserve zero", () => {
  assert.equal(
    connectionDetails({
      state: "connected",
      route: "relay",
      sample: { rtt: 12.7, available: 125600, media: 0 },
    }),
    "TURN relay · Files and messages use hybrid post-quantum encryption · Round trip 13 ms · Estimated outgoing capacity 126 kbit/s · Outgoing media 0 kbit/s",
  );
});

test("connection details omit missing and stale measurements", () => {
  const sample = { rtt: 20, available: null };
  assert.equal(
    connectionDetails({ state: "connected", sample }),
    "Route unknown · Files and messages use hybrid post-quantum encryption · Round trip 20 ms",
  );
  assert.equal(
    connectionDetails({ state: "reconnecting", route: "direct", sample }),
    "Direct",
  );
});

test("the failed title is calm and names no cause", () => {
  assert.equal(FAILED_TITLE, "Couldn’t connect these two devices directly");
  assert.doesNotMatch(FAILED_TITLE, /your network|you are|you’re/i);
});

test("the advice says what can happen, keeps Retry first", () => {
  const text = failureHelp();
  assert.match(text, /This can happen when both devices/);
  assert.match(text, /same Wi-Fi/);
  assert.match(text, /work or school network/);
  assert.doesNotMatch(text, /Your file is fine/);
  assert.match(text, /Keep both pages open and choose Retry connection/);
  assert.ok(text.indexOf("Retry") < text.indexOf("hotspot"));
  assert.match(text, /phone hotspot may incur data charges/);
  // Never states a cause as fact.
  assert.doesNotMatch(text, /because|is on the same network|your network is/i);
});

test("a same-network hint is worded as a possibility", () => {
  const text = failureHelp({ sameNetwork: true });
  assert.match(text, /may be on the same network/);
  assert.doesNotMatch(text, /are on the same network|because/i);
  assert.match(text, /choose Retry connection/);
  assert.match(text, /phone hotspot/);
  for (const value of [false, undefined, null, "same", 1]) {
    const other = failureHelp({ sameNetwork: value });
    assert.doesNotMatch(other, /may be on the same network/);
    assert.match(other, /This can happen when both devices/);
  }
});

test("only the sender is told how to test alone", () => {
  assert.match(failureHelp({ isOwner: true }), /another browser profile/);
  for (const value of [false, undefined, null, "yes"])
    assert.doesNotMatch(failureHelp({ isOwner: value }), /browser profile/);
  assert.doesNotMatch(failureHelp(), /browser profile/);
});

test("relay availability does not claim the connection used it", () => {
  const on = failureHelp({ relayAvailable: true });
  assert.match(on, /relay is available for another attempt/);
  assert.doesNotMatch(on, /relay is on/);
  assert.doesNotMatch(on, /isn’t available/);
  for (const value of [false, undefined, null, "true", 1]) {
    const text = failureHelp({ relayAvailable: value });
    assert.match(text, /relay isn’t available right now/);
    assert.doesNotMatch(text, /relay is available/);
  }
  assert.match(failureHelp(), /relay isn’t available right now/);
});
