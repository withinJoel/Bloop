import assert from "node:assert/strict";
import test from "node:test";
import jsQR from "jsqr";
import qr from "qrcode";
import { parseInvite, inviteUrl } from "../../web/src/session/Invite.js";

const origin = "https://bloop.example";
const roomId = "A".repeat(22);
const inviteToken = "A".repeat(43);
const url = inviteUrl(origin, roomId, inviteToken);

test("a locally generated QR round-trips through the fallback decoder", () => {
  const { modules } = qr.create(url, { errorCorrectionLevel: "M" });
  const scale = 5;
  const margin = 4;
  const width = (modules.size + 2 * margin) * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let row = 0; row < modules.size; row++)
    for (let column = 0; column < modules.size; column++) {
      if (!modules.get(row, column)) continue;
      for (let y = (row + margin) * scale; y < (row + margin + 1) * scale; y++)
        for (
          let x = (column + margin) * scale;
          x < (column + margin + 1) * scale;
          x++
        ) {
          const offset = 4 * (y * width + x);
          pixels.fill(0, offset, offset + 3);
        }
    }
  assert.equal(jsQR(pixels, width, width)?.data, url);
  assert.deepEqual(parseInvite(url, origin), { roomId, inviteToken });
});

test("only a canonical invite on the current Bloop origin is accepted", () => {
  for (const input of [
    url.replace("bloop.example", "other.example"),
    url.replace("https", "http"),
    url.replace("/join", "/different/../join"),
    url.replace("/join", "/join?"),
    url.replace("://", "://name:pw@"),
    url.replace("#", "#%41"),
    url + "B",
    " " + url,
    "/join#" + roomId + "." + inviteToken,
  ])
    assert.equal(parseInvite(input, origin), null, input);
  const local = "http://127.0.0.1:4173";
  assert.deepEqual(parseInvite(inviteUrl(local, roomId, inviteToken), local), {
    roomId,
    inviteToken,
  });
});

test("Send and Call links carry a mode hint, Connect links do not", () => {
  for (const [mode, mark] of [
    ["send", ".s"],
    ["call", ".c"],
  ]) {
    const marked = inviteUrl(origin, roomId, inviteToken, true, mode);
    assert.equal(marked, url + ".p" + mark);
    assert.deepEqual(parseInvite(marked, origin), {
      roomId,
      inviteToken,
      passwordRequired: true,
      mode,
    });
  }
  assert.equal(inviteUrl(origin, roomId, inviteToken, false, "connect"), url);
  for (const input of [url + ".x", url + ".s.c", url + ".s.p"])
    assert.equal(parseInvite(input, origin), null, input);
});

test("the tampering hint sits between the password and mode hints", () => {
  const marked = inviteUrl(origin, roomId, inviteToken, true, "send", true);
  assert.equal(marked, url + ".p.t.s");
  assert.deepEqual(parseInvite(marked, origin), {
    roomId,
    inviteToken,
    passwordRequired: true,
    tamperProtection: true,
    mode: "send",
  });
  const plain = inviteUrl(origin, roomId, inviteToken, false, undefined, true);
  assert.equal(plain, url + ".t");
  assert.deepEqual(parseInvite(plain, origin), {
    roomId,
    inviteToken,
    tamperProtection: true,
  });
  for (const input of [url + ".t.p", url + ".s.t", url + ".t.t", url + ".T"])
    assert.equal(parseInvite(input, origin), null, input);
});

test("the password hint is optional and only the exact marker is accepted", () => {
  const protectedUrl = inviteUrl(origin, roomId, inviteToken, true);
  assert.equal(protectedUrl, url + ".p");
  assert.deepEqual(parseInvite(protectedUrl, origin), {
    roomId,
    inviteToken,
    passwordRequired: true,
  });
  assert.deepEqual(parseInvite(url, origin), { roomId, inviteToken });
  for (const input of [url + ".q", url + ".P", url + ".p.p", url + "."])
    assert.equal(parseInvite(input, origin), null, input);
});
