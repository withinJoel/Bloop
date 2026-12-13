import express from "express";
import { once } from "node:events";
import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createApp } from "./App.js";
import { localRuntime } from "./Runtime.js";
import { attachSignaling } from "./Signaling.js";

const HOST = "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);
const buildDirectory = new URL("../dist/", import.meta.url);

try {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  try {
    await access(new URL("index.html", buildDirectory));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    throw new Error("Frontend build missing. Run npm run build first.", {
      cause: error,
    });
  }

  const localApp = express();
  localApp.disable("x-powered-by");
  const config = localRuntime(port);
  if ((process.env.BLOOP_STORE ?? "local") === "local")
    console.info("Bloop uses temporary local-only session storage.");
  localApp.use(createApp(config));
  localApp.use(express.static(fileURLToPath(buildDirectory)));
  localApp.get("/join", (_request, response) => {
    response.sendFile(fileURLToPath(new URL("index.html", buildDirectory)));
  });
  // Anything else is a missing page. Vercel serves 404.html by itself.
  localApp.use((_request, response) => {
    response
      .status(404)
      .sendFile(fileURLToPath(new URL("404.html", buildDirectory)));
  });

  const server = attachSignaling(localApp.listen(port, HOST), config);
  await once(server, "listening");
  console.log(`Bloop is available at http://${HOST}:${port}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
