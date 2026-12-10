import { once } from "node:events";
import { createServer } from "vite";
import app from "../server/App.js";

const apiServer = app.listen(0, "127.0.0.1");
let vite;

try {
  await once(apiServer, "listening");
  const { port } = apiServer.address();
  vite = await createServer({
    server: {
      proxy: {
        "^/api(?:/|\\?|$)": `http://127.0.0.1:${port}`,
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
