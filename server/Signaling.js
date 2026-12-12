import { WebSocketServer, WebSocket } from "ws";
import { Denial, requireAccess } from "./Auth.js";
import { authentication, frame } from "./Schemas.js";

export function attachSignaling(server, { sessions, allowed, source }) {
  const sockets = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false,
    maxPayload: 32768,
    maxFragments: 128,
    maxBufferedChunks: 1024,
  });
  let pending = 0;
  server.on("upgrade", async (request, socket, head) => {
    socket.on("error", () => socket.destroy());
    if (
      request.url !== "/api/signal" ||
      !allowed(request) ||
      !sessions ||
      pending + sockets.clients.size >= 128
    ) {
      socket.destroy();
      return;
    }
    pending++;
    socket.setTimeout(5000, () => socket.destroy());
    try {
      await sessions.store.limit("upgrade:" + source(request), 30);
      socket.setTimeout(0);
      sockets.handleUpgrade(request, socket, head, (ws) => serve(ws, sessions));
    } catch {
      socket.destroy();
    } finally {
      pending--;
    }
  });
  return server;
}

function serve(ws, sessions) {
  let connection,
    timer,
    queued = 0,
    work = Promise.resolve(),
    busyUntil = Date.now() + 15000;
  const timeout = setTimeout(() => ws.terminate(), 5000);
  ws.on("error", () => ws.terminate());
  ws.once("close", () => {
    clearTimeout(timeout);
    clearTimeout(timer);
  });
  function schedule(job) {
    if (++queued > 40) {
      ws.terminate();
      return;
    }
    work = work
      .then(async () => {
        if (ws.readyState === WebSocket.OPEN) await job();
      })
      .catch((error) => ws.close(error instanceof Denial ? 1008 : 1011))
      .finally(() => queued--);
  }
  async function poll() {
    const batch = await sessions.socket(connection);
    if (ws.readyState !== WebSocket.OPEN) return;
    if (batch[0].grants.some((grant) => grant.until <= Date.now()))
      throw new Denial();
    if (batch.length > 1) busyUntil = Date.now() + 15000;
    for (const event of batch) {
      requireAccess(ws.bufferedAmount <= 131072, 429);
      ws.send(JSON.stringify(event));
    }
    timer = setTimeout(
      () => schedule(poll),
      Date.now() < busyUntil ? 1000 : 10000,
    );
  }
  ws.on("message", (data, binary) =>
    schedule(async () => {
      requireAccess(!binary);
      let payload;
      try {
        payload = JSON.parse(data.toString());
      } catch {
        throw new Denial(400);
      }
      const parsed = (connection ? frame : authentication).safeParse(payload);
      requireAccess(parsed.success, 400);
      if (!connection) {
        connection = await sessions.connect(parsed.data);
        clearTimeout(timeout);
        await poll();
      } else {
        await sessions.socket(connection, parsed.data, data.length);
        if (!["heartbeat", "ack"].includes(parsed.data.type)) {
          busyUntil = Date.now() + 15000;
          requireAccess(ws.bufferedAmount <= 131072, 429);
          ws.send(
            JSON.stringify({
              v: 1,
              type: "receipt",
              operationId: parsed.data.operationId,
            }),
          );
        }
      }
    }),
  );
}
