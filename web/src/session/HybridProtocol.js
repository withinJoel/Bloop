import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes } from "@noble/hashes/utils.js";

export const CHANNEL_PROTOCOL = "bloop-data-v2";
export const PUBLIC_KEY_BYTES = 1216;
export const CIPHER_BYTES = 1120;
export const NONCE_BYTES = 32;
const COMMITMENT_BYTES = 32;
const PROOF_BYTES = 32;
export const OFFER_BYTES = PUBLIC_KEY_BYTES + COMMITMENT_BYTES;
export const REPLY_BYTES = CIPHER_BYTES + NONCE_BYTES + PROOF_BYTES;
export const OPENING_BYTES = NONCE_BYTES + PROOF_BYTES;

const encoder = new TextEncoder();
const COMMIT = encoder.encode(`${CHANNEL_PROTOCOL}/owner-commitment`);
const COMPARE = encoder.encode(`${CHANNEL_PROTOCOL}/comparison`);

export function ownerCommitment(context, publicKey, ownerNonce) {
  return sha256(
    concatBytes(COMMIT, encoder.encode(context), publicKey, ownerNonce),
  );
}

export function comparisonTranscript(transcript, ownerNonce) {
  return sha256(concatBytes(COMPARE, transcript, ownerNonce));
}
