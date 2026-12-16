import { ml_kem768_x25519 as xWing } from "@noble/post-quantum/hybrid.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes } from "@noble/hashes/utils.js";

const encoder = new TextEncoder();
const SUITE = encoder.encode("bloop-data-v1/XWing/HKDF-SHA256/AES-256-GCM");

// Only public values, confirmation tags and non-extractable traffic keys
// leave the worker. The owner keeps its ephemeral seed for one reply.
export function createExchange() {
  let offer;
  return async ({ context, packet }) => {
    if (!packet) {
      offer = xWing.keygen();
      return { publicKey: offer.publicKey };
    }
    const owner = Boolean(offer);
    const publicKey = owner ? offer.publicKey : packet;
    let cipherText, sharedSecret;
    if (owner) {
      cipherText = packet;
      try {
        sharedSecret = xWing.decapsulate(cipherText, offer.secretKey);
      } finally {
        offer.secretKey.fill(0);
        offer = null;
      }
    } else {
      ({ cipherText, sharedSecret } = xWing.encapsulate(publicKey));
    }
    const transcript = sha256(
      concatBytes(SUITE, encoder.encode(context), publicKey, cipherText),
    );
    // Six disjoint 32-byte outputs, in fixed owner/guest order.
    const material = hkdf(sha256, sharedSecret, transcript, SUITE, 6 * 32);
    sharedSecret.fill(0);
    const key = (index, outbound) =>
      crypto.subtle.importKey(
        "raw",
        material.subarray(index * 32, (index + 1) * 32),
        "AES-GCM",
        false,
        [owner === outbound ? "encrypt" : "decrypt"],
      );
    try {
      const [ownerControl, guestControl, ownerFile, guestFile] =
        await Promise.all([
          key(0, true),
          key(1, false),
          key(2, true),
          key(3, false),
        ]);
      const ownerProof = material.slice(128, 160);
      const guestProof = material.slice(160);
      return {
        transcript,
        control: owner
          ? [ownerControl, guestControl]
          : [guestControl, ownerControl],
        file: owner ? [ownerFile, guestFile] : [guestFile, ownerFile],
        send: owner ? ownerProof : concatBytes(cipherText, guestProof),
        expect: owner ? guestProof : ownerProof,
      };
    } finally {
      material.fill(0);
    }
  };
}
