import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";
import express from "express";
import { createApp } from "../../server/App.js";
import { localRuntime } from "../../server/Runtime.js";
import { attachSignaling } from "../../server/Signaling.js";

const BUILD_DIRECTORY = fileURLToPath(new URL("../../dist/", import.meta.url));
const INDEX_PAGE = fileURLToPath(
  new URL("../../dist/index.html", import.meta.url),
);

const NOT_FOUND_PAGE = fileURLToPath(
  new URL("../../dist/404.html", import.meta.url),
);

export { expect } from "@playwright/test";

// First-time visitors see a short intro before the name step. Most tests only
// want the name step, so they skip it. An invitation link has no intro.
export async function skipIntro(page) {
  const skip = page.getByRole("button", { name: "Skip intro" });
  if (await skip.isVisible()) await skip.click();
}

export const test = base.extend({
  // Keep the real HTTP and signalling handlers. Isolate the simulated local
  // authority and IP rate limits for each case, including parallel workers.
  // eslint-disable-next-line no-empty-pattern -- Playwright reads fixture dependencies from this binding.
  baseURL: async ({}, use) => {
    const app = express();
    app.disable("x-powered-by");
    const server = createServer(app);
    const sockets = new Set();
    server.on("connection", (socket) => {
      sockets.add(socket);
      socket.once("close", () => sockets.delete(socket));
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const runtime = localRuntime(server.address().port, {
      BLOOP_STORE: "local",
    });
    try {
      app.use(createApp(runtime));
      app.use(express.static(BUILD_DIRECTORY));
      app.get("/join", (_request, response) => response.sendFile(INDEX_PAGE));
      app.use((_request, response) =>
        response.status(404).sendFile(NOT_FOUND_PAGE),
      );
      attachSignaling(server, runtime);
      await use(runtime.origin);
    } finally {
      const closed = once(server, "close");
      server.close();
      for (const socket of sockets) socket.destroy();
      await closed;
      clearInterval(runtime.sessions.store.sweep);
    }
  },
});
