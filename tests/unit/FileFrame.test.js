import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  chunkLimit,
  CHUNK_BYTES,
  HEADER_BYTES,
  encodeFrame,
  decodeFrame,
  fileName,
  newId,
} from "../../web/src/transfer/FileFrame.js";
import { createHashTask } from "../../web/src/workers/FileHash.js";

test("worker SHA-256 matches independent vectors across block and chunk boundaries", async () => {
  for (const size of [0, 1, 55, 56, 64, 65, 16384, 32769]) {
    const bytes = Uint8Array.from({ length: size }, (_, index) => index % 251);
    const expected = createHash("sha256").update(bytes).digest("hex");
    const source = createHashTask();
    const receiver = createHashTask();
    const file = new Blob([bytes]);
    const id = newId();
    for (let offset = 0; offset < size; offset += CHUNK_BYTES) {
      const length = Math.min(CHUNK_BYTES, size - offset);
      const buffer = await source({ type: "read", file, id, offset, length });
      assert.deepEqual(
        decodeFrame(buffer, id, offset, length, CHUNK_BYTES),
        bytes.subarray(offset, offset + length),
      );
      await receiver({ type: "write", buffer, start: HEADER_BYTES });
    }
    assert.equal(await source({ type: "finish" }), expected);
    assert.equal(await receiver({ type: "finish" }), expected);
  }
});

test("v1 big-endian frames reject wrong identity, unsafe offsets, version, truncated or excessive lengths", () => {
  const id = newId();
  const offset = 2 ** 40;
  const buffer = encodeFrame(id, offset, new Uint8Array([9]));
  assert.equal(new DataView(buffer).getBigUint64(17), BigInt(offset));
  const decode = (b) => decodeFrame(b, id, offset, 1, 1);
  assert.equal(decode(buffer)[0], 9);
  for (const mutate of [
    (v) => v.setUint8(0, 2),
    (v) => v.setUint8(1, v.getUint8(1) ^ 1),
    (v) => v.setBigUint64(17, 2n ** 63n),
    (v) => v.setUint32(25, 0),
    (v) => v.setUint32(25, 2),
  ]) {
    const copy = buffer.slice(0);
    mutate(new DataView(copy));
    assert.throws(() => decode(copy));
  }
  assert.throws(() => decode(buffer.slice(0, HEADER_BYTES)));
  assert.throws(() => decodeFrame(buffer, id, offset, 0, 1));
  assert.equal(chunkLimit(1200), 1200 - HEADER_BYTES);
  assert.equal(chunkLimit(Infinity), CHUNK_BYTES);
  for (const limit of [HEADER_BYTES, undefined, NaN, -1])
    assert.throws(() => chunkLimit(limit));
});

test("only one portable normalized filename is accepted", () => {
  assert.equal(fileName("e\u0301.txt"), "é.txt");
  for (const value of [
    "../x",
    "C:\\file",
    "/x",
    "a/b",
    "..",
    "con.txt",
    "Lpt1",
    "name.",
    "x ",
    "a\u0000b",
    "x\u202Ey",
    "é".repeat(128),
  ])
    assert.throws(() => fileName(value));
});
