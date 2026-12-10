import { createHmac } from "node:crypto";
import { requireAccess } from "./Auth.js";

// coturn REST shared-secret mechanism. Capacity and zero overage must also
// be enforced by the operator, since an issued credential can be copied.
export function turnIssuer(env) {
  if (env.TURN_ZERO_OVERAGE_APPROVED !== "true") return;
  const { TURN_URL: url, TURN_SHARED_SECRET: key } = env;
  requireAccess(
    /^turns:[a-z0-9.-]+:[0-9]{1,5}$/.test(url) && key?.length >= 32,
    503,
  );
  return (roomId, peerId, now, expiresAt) => {
    const expiry = Math.floor(Math.min(now + 300000, expiresAt) / 1000);
    requireAccess(expiry * 1000 > now, 403);
    const username = expiry + ":" + roomId + ":" + peerId;
    return {
      urls: [url],
      username,
      credential: createHmac("sha1", key).update(username).digest("base64"),
      expiresAt: expiry * 1000,
    };
  };
}
