import { isIP } from "node:net";
import { LocalStore, RedisStore } from "./SessionStore.js";
import { Sessions } from "./Sessions.js";
import { turnIssuer } from "./Turn.js";

export function runtime(origin, store, env = {}, hosted = false) {
  const url = new URL(origin);
  if (
    url.origin !== origin ||
    (hosted ? url.protocol !== "https:" : url.hostname !== "127.0.0.1")
  )
    throw new Error("Invalid Bloop origin");
  return {
    origin,
    sessions: new Sessions(store, turnIssuer(env)),
    allowed(request) {
      return (
        request.headers.origin === origin &&
        request.headers.host === url.host &&
        (hosted
          ? request.headers["x-forwarded-proto"] === "https"
          : request.socket.remoteAddress === "127.0.0.1" ||
            request.socket.remoteAddress === "::ffff:127.0.0.1")
      );
    },
    source(request) {
      const address = hosted
        ? request.headers["x-vercel-forwarded-for"]
        : request.socket.remoteAddress;
      if (!isIP(address)) throw new Error("Missing ingress address");
      return address;
    },
  };
}
export function localRuntime(port, env = process.env) {
  if (env.VERCEL || env.NODE_ENV === "production")
    throw new Error("Local adapter disabled");
  const mode = env.BLOOP_STORE ?? "local";
  const store =
    mode === "redis"
      ? new RedisStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
      : mode === "local"
        ? new LocalStore()
        : null;
  if (mode === "local")
    console.info("Bloop uses temporary local-only session storage.");
  if (!store) throw new Error("Select BLOOP_STORE=local or redis");
  return runtime("http://127.0.0.1:" + port, store, env);
}
export function hostedRuntime(env = process.env) {
  try {
    if (env.VERCEL !== "1" || env.BLOOP_STORE !== "redis") throw new Error();
    const previewOrigin =
      env.VERCEL_ENV === "preview" &&
      /^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? "")
        ? `https://${env.VERCEL_URL}`
        : undefined;
    return runtime(
      env.BLOOP_ORIGIN || previewOrigin,
      new RedisStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN),
      env,
      true,
    );
  } catch {
    return { allowed: () => false };
  }
}
