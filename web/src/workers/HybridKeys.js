import { ml_kem768_x25519 as xWing } from "@noble/post-quantum/hybrid.js";
import { equalBytes } from "@noble/post-quantum/utils.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes } from "@noble/hashes/utils.js";
import {
  CHANNEL_PROTOCOL,
  CIPHER_BYTES,
  NONCE_BYTES,
  OFFER_BYTES,
  ownerCommitment,
  PUBLIC_KEY_BYTES,
  REPLY_BYTES,
} from "../session/HybridProtocol.js";

const encoder = new TextEncoder();
const SUITE = encoder.encode(
  `${CHANNEL_PROTOCOL}/XWing/HKDF-SHA256/AES-256-GCM`,
);
const nonce = () => crypto.getRandomValues(new Uint8Array(NONCE_BYTES));

function requirePacket(packet, length) {
  if (!(packet instanceof Uint8Array) || packet.length !== length)
    throw new Error("Invalid handshake packet.");
}

function derive(sharedSecret, context, offer, cipherText, guestNonce) {
  try {
    const transcript = sha256(
      concatBytes(SUITE, context, offer, cipherText, guestNonce),
    );
    const material = hkdf(sha256, sharedSecret, transcript, SUITE, 6 * 32);
    return { transcript, material };
  } finally {
    sharedSecret.fill(0);
  }
}

async function finish(owner, { material, transcript }, value, proof) {
  // Four directional traffic keys, then owner and guest confirmations.
  const ownerProof = material.subarray(128, 160);
  const guestProof = material.subarray(160);
  const key = (index, outbound) =>
    crypto.subtle.importKey(
      "raw",
      material.subarray(index * 32, (index + 1) * 32),
      "AES-GCM",
      false,
      [owner === outbound ? "encrypt" : "decrypt"],
    );
  try {
    if (owner && !equalBytes(guestProof, proof))
      throw new Error("Invalid guest confirmation.");
    const [ownerControl, guestControl, ownerFile, guestFile] =
      await Promise.all([
        key(0, true),
        key(1, false),
        key(2, true),
        key(3, false),
      ]);
    return {
      transcript,
      control: owner
        ? [ownerControl, guestControl]
        : [guestControl, ownerControl],
      file: owner ? [ownerFile, guestFile] : [guestFile, ownerFile],
      send: concatBytes(value, owner ? ownerProof : guestProof),
      ...(!owner && { expect: ownerProof.slice() }),
    };
  } finally {
    material.fill(0);
  }
}

// The owner retains its opening until the guest confirms the complete reply.
export function createExchange() {
  let offer, secretKey, ownerNonce;
  let finished = false;
  return async ({ context, packet }) => {
    if (finished) throw new Error("Unexpected handshake message.");
    if (!offer && packet === undefined) {
      const pair = xWing.keygen();
      secretKey = pair.secretKey;
      ownerNonce = nonce();
      offer = concatBytes(
        pair.publicKey,
        ownerCommitment(context, pair.publicKey, ownerNonce),
      );
      return { send: offer };
    }
    finished = true;
    const binding = encoder.encode(context);
    if (offer) {
      try {
        requirePacket(packet, REPLY_BYTES);
        const cipherText = packet.subarray(0, CIPHER_BYTES);
        const proofStart = CIPHER_BYTES + NONCE_BYTES;
        const guestNonce = packet.subarray(CIPHER_BYTES, proofStart);
        const secret = xWing.decapsulate(cipherText, secretKey);
        const keys = derive(secret, binding, offer, cipherText, guestNonce);
        return finish(true, keys, ownerNonce, packet.subarray(proofStart));
      } finally {
        secretKey.fill(0);
      }
    }

    requirePacket(packet, OFFER_BYTES);
    const publicKey = packet.subarray(0, PUBLIC_KEY_BYTES);
    const guestNonce = nonce();
    const { cipherText, sharedSecret } = xWing.encapsulate(publicKey);
    const keys = derive(sharedSecret, binding, packet, cipherText, guestNonce);
    return finish(false, keys, concatBytes(cipherText, guestNonce));
  };
}
