import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_PREVIEW_BYTES,
  PREVIEW_FRAME_BYTES,
  PreviewAssembler,
  previewFrames,
} from "../../web/src/transfer/PreviewFrame.js";

function jpegBytes(width, height, padding = 0) {
  return Uint8Array.from([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
    ...new Array(padding).fill(0),
    0xff,
    0xd9,
  ]);
}

function assemble(frames) {
  const assembler = new PreviewAssembler();
  let result;
  for (const frame of frames) result = assembler.add(frame);
  return result;
}

test("a preview survives splitting and reassembly", async () => {
  const bytes = jpegBytes(120, 80, 5000);
  const frames = previewFrames({
    kind: "video",
    width: 120,
    height: 80,
    bytes,
  });
  assert.equal(frames.length, 3);
  const preview = assemble(frames);
  assert.equal(preview.kind, "video");
  assert.equal(preview.width, 120);
  assert.equal(preview.height, 80);
  assert.equal(preview.blob.type, "image/jpeg");
  assert.deepEqual(new Uint8Array(await preview.blob.arrayBuffer()), bytes);
});

test("a full-size part still fits in one control frame", () => {
  const [frame] = previewFrames({
    kind: "image",
    width: 192,
    height: 192,
    bytes: jpegBytes(192, 192, 2100),
  });
  const envelope = JSON.stringify({
    v: 1,
    type: "preview",
    operationId: "a".repeat(32),
    generation: 99999,
    payload: { transferId: "b".repeat(32), ...frame },
  });
  assert.ok(new TextEncoder().encode(envelope).length <= PREVIEW_FRAME_BYTES);
});

test("the sender refuses to frame an unusable preview", () => {
  const good = { kind: "image", width: 10, height: 10 };
  for (const bad of [
    { ...good, bytes: new Uint8Array(0) },
    { ...good, bytes: new Uint8Array(MAX_PREVIEW_BYTES + 1) },
    { ...good, kind: "audio", bytes: jpegBytes(10, 10) },
    { ...good, width: 193, bytes: jpegBytes(10, 10) },
  ])
    assert.throws(() => previewFrames(bad));
});

test("the receiver rejects malformed or hostile frames", () => {
  const frames = previewFrames({
    kind: "pdf",
    width: 60,
    height: 80,
    bytes: jpegBytes(60, 80, 4500),
  });
  const attempts = {
    "out of order": (a) => a.add(frames[1]),
    "unknown kind": (a) => a.add({ ...frames[0], kind: "exe" }),
    "oversized declaration": (a) =>
      a.add({ ...frames[0], size: MAX_PREVIEW_BYTES + 1 }),
    "huge dimensions": (a) => a.add({ ...frames[0], width: 4000 }),
    "wrong part count": (a) => a.add({ ...frames[0], parts: 9 }),
    "not base64": (a) => a.add({ ...frames[0], data: "not base64!" }),
    "short part": (a) => a.add({ ...frames[0], data: "AAAA" }),
    "changed metadata": (a) => {
      a.add(frames[0]);
      a.add({ ...frames[1], height: 81 });
    },
    "repeated part": (a) => {
      a.add(frames[0]);
      a.add(frames[0]);
    },
    "frame after completion": (a) => {
      for (const frame of frames) a.add(frame);
      a.add(frames[2]);
    },
  };
  for (const [name, attempt] of Object.entries(attempts))
    assert.throws(
      () => attempt(new PreviewAssembler()),
      undefined,
      name + " was accepted",
    );
});

test("content that is not a JPEG of the declared size is dropped, not shown", () => {
  const cases = {
    "not a JPEG": new Uint8Array(100).fill(7),
    "missing end marker": jpegBytes(60, 80).slice(0, -2),
    "header size differs": jpegBytes(61, 80),
    "oversized header": jpegBytes(4000, 4000),
  };
  for (const [name, bytes] of Object.entries(cases))
    assert.equal(
      assemble(previewFrames({ kind: "image", width: 60, height: 80, bytes })),
      null,
      name,
    );
});
