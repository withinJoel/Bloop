import { once } from "node:events";
import { createServer } from "vite";
import { createApp } from "../server/App.js";
import { localRuntime } from "../server/Runtime.js";
import { attachSignaling } from "../server/Signaling.js";

const config = localRuntime(5173);
if ((process.env.BLOOP_STORE ?? "local") === "local")
  console.info("Bloop uses temporary local-only session storage.");
const apiServer = attachSignaling(
  createApp(config).listen(0, "127.0.0.1"),
  config,
);
let vite;

try {
  await once(apiServer, "listening");
  const { port } = apiServer.address();
  vite = await createServer({
    server: {
      proxy: {
        "^/api(?:/|\\?|$)": { target: `http://127.0.0.1:${port}`, ws: true },
      },
    },
  });
  vite.httpServer.once("close", () => apiServer.close());
  await vite.listen();
  vite.printUrls();
} catch (error) {
  apiServer.close();
  await vite?.close();
  console.error(error.message);
  process.exitCode = 1;
}
