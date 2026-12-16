import { equalBytes } from "@noble/post-quantum/utils.js";
import { fingerprintsOf } from "./SafetyCode.js";

export const CHANNEL_PROTOCOL = "bloop-data-v1";
export const OFFER_BYTES = 1216;
const CIPHER_BYTES = 1120;
const PROOF_BYTES = 32;

export function handshakeContext({ local, remote }, owner, pair) {
  const sides = [fingerprintsOf(local), fingerprintsOf(remote)];
  if (!sides.every((side) => side.length) || !pair)
    throw new Error("Missing peer binding.");
  if (!owner) sides.reverse();
  return JSON.stringify([pair, ...sides]);
}

export function createKeyWorker() {
  return new Worker(new URL("../workers/HybridWorker.js", import.meta.url), {
    type: "module",
  });
}

export function startHandshake({
  owner,
  context,
  control,
  worker,
  live,
  ready,
  fail,
}) {
  let proof;
  const expectPacket = (length, receive) => {
    control.onmessage = ({ data }) => {
      if (!live()) return;
      control.onmessage = fail;
      if (!(data instanceof ArrayBuffer) || data.byteLength !== length)
        return fail();
      try {
        receive(new Uint8Array(data));
      } catch {
        fail();
      }
    };
  };
  const post = (packet) => worker.postMessage({ context, packet });
  worker.onerror = worker.onmessageerror = fail;
  worker.onmessage = ({ data }) => {
    if (!live()) return;
    try {
      if (data.error) return fail();
      if (data.publicKey) {
        expectPacket(CIPHER_BYTES + PROOF_BYTES, (reply) => {
          proof = reply.slice(CIPHER_BYTES);
          post(reply.subarray(0, CIPHER_BYTES));
        });
        control.send(data.publicKey);
        return;
      }
      worker.terminate();
      const finish = (received) => {
        if (!equalBytes(data.expect, received)) return fail();
        if (owner) control.send(data.send);
        ready(data);
      };
      if (owner) finish(proof);
      else {
        expectPacket(PROOF_BYTES, finish);
        control.send(data.send);
      }
    } catch {
      fail();
    }
  };
  if (owner) post();
  else expectPacket(OFFER_BYTES, post);
}
