import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const page = (name) => fileURLToPath(new URL("./web/" + name, import.meta.url));

// The dev server would show the home page for any address. Send unknown page
// visits to 404.html instead, as the built app does.
const notFoundPage = {
  name: "bloop-not-found",
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      const path = request.url.split("?")[0];
      if (
        request.headers.accept?.includes("text/html") &&
        !["/", "/join", "/index.html"].includes(path) &&
        !/^\/(@|src\/|node_modules\/|api\/|_bloop-download\/)/.test(path)
      )
        request.url = "/404.html";
      next();
    });
  },
};

export default defineConfig({
  root: fileURLToPath(new URL("./web/", import.meta.url)),
  appType: "spa",
  plugins: [notFoundPage],
  build: {
    rolldownOptions: {
      input: { main: page("index.html"), notFound: page("404.html") },
    },
    assetsInlineLimit: 0,
    outDir: fileURLToPath(new URL("./dist/", import.meta.url)),
    emptyOutDir: true,
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self' ws://127.0.0.1:5173; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    },
  },
});
