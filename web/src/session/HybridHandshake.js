import { equalBytes } from "@noble/post-quantum/utils.js";
import {
  OFFER_BYTES,
  REPLY_BYTES,
  OPENING_BYTES,
  PUBLIC_KEY_BYTES,
  NONCE_BYTES,
  ownerCommitment,
  comparisonTranscript,
} from "./HybridProtocol.js";
import { fingerprintsOf } from "./SafetyCode.js";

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
  // Accept exactly one packet per turn, including while the worker is busy.
  const post = (packet) => {
    control.onmessage = fail;
    worker.postMessage({ context, packet });
  };
  const expectPacket = (length, receive) => {
    control.onmessage = ({ data }) => {
      if (!live()) return;
      if (!(data instanceof ArrayBuffer) || data.byteLength !== length)
        return fail();
      try {
        control.onmessage = fail;
        receive(new Uint8Array(data));
      } catch {
        fail();
      }
    };
  };
  let offer;
  worker.onerror = worker.onmessageerror = fail;
  worker.onmessage = ({ data }) => {
    if (!live()) return;
    try {
      if (data.error) return fail();
      if (owner && !data.control) {
        expectPacket(REPLY_BYTES, post);
        control.send(data.send);
        return;
      }
      worker.terminate();
      const complete = (nonce) => {
        data.transcript = comparisonTranscript(data.transcript, nonce);
        ready(data);
      };
      if (owner) {
        control.send(data.send);
        complete(data.send.subarray(0, NONCE_BYTES));
        return;
      }
      // Install the encrypted receiver synchronously before the next record.
      expectPacket(OPENING_BYTES, (opening) => {
        const nonce = opening.subarray(0, NONCE_BYTES);
        const publicKey = offer.subarray(0, PUBLIC_KEY_BYTES);
        if (
          !equalBytes(data.expect, opening.subarray(NONCE_BYTES)) ||
          !equalBytes(
            offer.subarray(PUBLIC_KEY_BYTES),
            ownerCommitment(context, publicKey, nonce),
          )
        )
          return fail();
        complete(nonce);
      });
      control.send(data.send);
    } catch {
      fail();
    }
  };
  if (owner) post();
  else
    expectPacket(OFFER_BYTES, (packet) => {
      offer = packet;
      post(packet);
    });
}
