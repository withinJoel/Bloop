import express from "express";

import helmet from "helmet";
import { Denial, requireAccess } from "./Auth.js";
import { credential, routes } from "./Schemas.js";
import { hostedRuntime } from "./Runtime.js";

export function createApp({ origin, sessions, allowed, source }) {
  const app = express();
  app.disable("x-powered-by");
  app.enable("strict routing");
  app.enable("case sensitive routing");
  app.use(
    helmet({
      strictTransportSecurity: origin?.startsWith("https:") ? undefined : false,
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", "blob:"],
          mediaSrc: ["'self'", "blob:"],
          objectSrc: ["'none'"],
          baseUri: ["'none'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
          connectSrc: origin
            ? ["'self'", origin.replace(/^http/, "ws")]
            : ["'self'"],
        },
      },
    }),
  );
  app.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/health", async (_request, response) => {
    requireAccess(sessions, 503);
    await sessions.store.health();
    response.json({ status: "ok" });
  });
  for (const [action, schema] of Object.entries(routes)) {
    app.post(
      "/api/" + action,
      async (request, response, next) => {
        requireAccess(sessions, 503);
        requireAccess(
          allowed(request) && request.originalUrl === "/api/" + action,
        );
        requireAccess(request.is("application/json"), 415);
        const ip = source(request);
        response.locals.ip = ip;
        const budget = action === "create" ? 5 : action === "join" ? 30 : 360;
        await sessions.store.limit(action + ":" + ip, budget);
        next();
      },
      express.json({ limit: 8192, inflate: false }),
      async (request, response) => {
        const parsed = schema.safeParse(request.body);
        request.body = undefined;
        requireAccess(parsed.success, 400);
        const input = parsed.data;
        if (action === "create") {
          const result = await sessions.create(input, response.locals.ip);
          response.status(201).json({
            ...result,
            inviteUrl:
              origin + "/join#" + result.roomId + "." + result.inviteToken,
          });
        } else if (action === "join") {
          response.json(await sessions.join(input, response.locals.ip));
        } else {
          const token = request
            .get("authorization")
            ?.match(/^Bearer (\S+)$/)?.[1];
          requireAccess(credential.safeParse(token).success);
          response.json(await sessions.authorized(action, input, token));
        }
      },
    );
  }
  app.use("/api", (_request, response) =>
    response.status(404).json({ error: "Not found" }),
  );
  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    const status =
      error instanceof Denial
        ? error.status
        : [400, 413, 415].includes(error.status)
          ? error.status
          : 503;
    if (status === 429) response.set("Retry-After", "300");
    response
      .status(status)
      .json({ error: status === 503 ? "Unavailable" : "Request denied" });
  });
  return app;
}
export default createApp(hostedRuntime());
