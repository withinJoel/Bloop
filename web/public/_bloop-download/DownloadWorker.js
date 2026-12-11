const DOWNLOAD_PATH = /^\/_bloop-download\/([0-9a-f]{32})$/;
const TOKEN = /^[0-9a-f]{32}$/;
const MAX_PENDING = 16;
const CLAIM_TIMEOUT_MS = 8000;
const pending = new Map();

function disposition(name) {
  const fallback = name.replace(/[^\w. -]/g, "_");
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (character) => "%" + character.charCodeAt(0).toString(16).toUpperCase(),
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

self.addEventListener("message", (event) => {
  const { token, name, size, stream } = event.data ?? {};
  const port = event.ports[0];
  if (!port) return;
  if (
    typeof token !== "string" ||
    !TOKEN.test(token) ||
    pending.has(token) ||
    pending.size >= MAX_PENDING ||
    typeof name !== "string" ||
    !name.length ||
    !name.isWellFormed() ||
    new TextEncoder().encode(name).length > 255 ||
    /[/\\\p{Cc}]/u.test(name) ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    !(stream instanceof ReadableStream)
  ) {
    port.postMessage("rejected");
    port.close();
    return;
  }
  let timer;
  event.waitUntil(
    new Promise((resolve) => {
      const release = (status) => {
        clearTimeout(timer);
        pending.delete(token);
        port.postMessage(status);
        port.close();
        resolve();
      };
      pending.set(token, { name, size, stream, release });
      timer = setTimeout(() => {
        void stream.cancel().catch(() => {});
        release("expired");
      }, CLAIM_TIMEOUT_MS);
      port.postMessage("ready");
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const match =
    url.origin === self.location.origin && DOWNLOAD_PATH.exec(url.pathname);
  if (!match) return;
  const job = pending.get(match[1]);
  if (
    !job ||
    url.search ||
    event.request.mode !== "navigate" ||
    event.request.method !== "GET"
  ) {
    event.respondWith(
      new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      }),
    );
    return;
  }
  event.respondWith(
    new Response(job.stream, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/octet-stream",
        "Content-Disposition": disposition(job.name),
        "Content-Length": String(job.size),
        "X-Content-Type-Options": "nosniff",
      },
    }),
  );
  job.release("started");
});
