import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
let running = 0;
export class Denial extends Error {
  constructor(status = 403) {
    super("Request denied");
    this.status = status;
  }
}
export function requireAccess(condition, status) {
  if (!condition) throw new Denial(status);
}
export const id = () => randomBytes(16).toString("base64url");
export const secret = () => randomBytes(32).toString("base64url");
export const digest = (scope, value) =>
  createHash("sha256")
    .update(scope + "\0" + value)
    .digest("hex");
export function matches(left, right) {
  return (
    !!left &&
    !!right &&
    timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"))
  );
}
export async function verifier(password, salt = id()) {
  requireAccess(running < 2, 503);
  running++;
  try {
    const key = await derive(password, Buffer.from(salt, "base64url"), 32, {
      N: 131072,
      r: 8,
      p: 1,
      maxmem: 192 * 1024 * 1024,
    });
    return { salt, hash: key.toString("hex") };
  } finally {
    running--;
  }
}
