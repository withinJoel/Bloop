import { operationId, sessionClock, sessionRequest } from "./SessionApi.js";

const OUTAGE_MS = 45000;
const SOCKET_IDLE_MS = 18000;
const OUTBOX_LIMIT = 96;
const OUTBOX_BYTES = 196608;

export class SignalingClient {
  #controller = new AbortController();
  #socket;
  #ready = false;
  #cursor = 0;
  #anchor;
  #outbox = [];
  #outboxBytes = 0;
  #inFlight;
  #grants = new Map();
  #epoch;
  #retryTimer;
  #retryCount = 0;
  #outageSince;
  #watchdog;
  #heartbeat;
  #rotation;
  #receiptTimer;

  constructor({ peerId, peerToken, onStatus, onState, onSignal }) {
    this.peerId = peerId;
    this.peerToken = peerToken;
    this.onStatus = onStatus;
    this.onState = onState;
    this.onSignal = onSignal;
  }

  start() {
    this.#outageSince = sessionClock();
    this.onStatus("connecting");
    void this.#connect();
  }

  close() {
    this.#controller.abort();
    clearTimeout(this.#retryTimer);
    this.#detach();
    this.#outbox = [];
    this.#outboxBytes = 0;
    this.#grants.clear();
    this.peerToken = null;
  }

  send(peerId, generation, type, payload) {
    if (
      this.#controller.signal.aborted ||
      this.#grants.get(peerId)?.generation !== generation
    )
      return;
    const encoder = new TextEncoder();
    if (
      (["offer", "answer"].includes(type) &&
        encoder.encode(payload.sdp).length > 24576) ||
      (type === "ice" && encoder.encode(JSON.stringify(payload)).length > 2048)
    )
      throw new Error("Signal exceeds the server limit");
    const message = {
      v: 1,
      type,
      toPeerId: peerId,
      generation,
      operationId: operationId(),
      payload,
    };
    const data = JSON.stringify(message);
    const bytes = encoder.encode(data).length;
    if (
      bytes > 32768 ||
      this.#outbox.length >= OUTBOX_LIMIT ||
      this.#outboxBytes + bytes > OUTBOX_BYTES
    ) {
      this.#finish("unavailable");
      return;
    }
    this.#outbox.push({ message, data, bytes, attempts: 0 });
    this.#outboxBytes += bytes;
    this.#flush();
  }

  async getTurn() {
    if (!this.turnAvailable || !this.#ready) return;
    const start = sessionClock();
    const { turn, now } = await sessionRequest(
      "renew",
      { turn: true },
      this.peerToken,
      this.#controller,
    );
    const deadline = start + (turn.expiresAt - now);
    if (deadline > sessionClock() + 30000) {
      return {
        server: {
          urls: turn.urls,
          username: turn.username,
          credential: turn.credential,
        },
        deadline,
      };
    }
  }

  async #connect() {
    try {
      const { status, ticket, turnAvailable } = await sessionRequest(
        "renew",
        { ticket: true },
        this.peerToken,
        this.#controller,
      );
      if (this.#controller.signal.aborted) return;
      if (status !== "active" || !ticket) {
        this.#finish("denied");
        return;
      }
      this.turnAvailable = turnAvailable;
      const url = new URL("/api/signal", location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(url);
      this.#socket = socket;
      this.#watchdog = setTimeout(() => this.#retry(), 8000);
      let operations = Promise.resolve();
      let queued = 0;
      socket.onopen = () => {
        this.#anchor = { local: sessionClock(), server: null };
        this.#sendFrame({ v: 1, type: "auth", ticket, lastAck: this.#cursor });
      };
      socket.onmessage = ({ data }) => {
        if (++queued > 72 || typeof data !== "string" || data.length > 32768) {
          this.#retry();
          return;
        }
        operations = operations
          .then(async () => {
            if (this.#socket !== socket) return;
            await this.#receive(JSON.parse(data), socket);
          })
          .catch(() => {
            if (this.#socket === socket) this.#retry();
          })
          .finally(() => queued--);
      };
      socket.onclose = socket.onerror = () => this.#retry();
    } catch (error) {
      if (this.#controller.signal.aborted) return;
      if (error.status === 403) this.#finish("denied");
      else this.#scheduleRetry();
    }
  }

  async #receive(frame, socket) {
    if (frame?.v !== 1) throw new Error("Invalid signalling version");
    clearTimeout(this.#watchdog);
    this.#watchdog = setTimeout(() => this.#retry(), SOCKET_IDLE_MS);
    if (frame.type === "state") {
      if (
        frame.peerId !== this.peerId ||
        !Number.isSafeInteger(frame.now) ||
        !Array.isArray(frame.grants) ||
        !Number.isSafeInteger(frame.ack) ||
        frame.ack < 0
      )
        throw new Error("Invalid signalling state");
      const newEpoch = this.#epoch && this.#epoch !== frame.epoch;
      if (frame.reset || newEpoch) this.#cursor = frame.ack;
      else if (frame.ack > this.#cursor)
        throw new Error("Invalid signalling cursor");
      this.#epoch = frame.epoch;
      this.#anchor.server ??= frame.now;
      const grants = frame.grants
        .map((grant) => ({
          ...grant,
          deadline: this.#anchor.local + grant.until - this.#anchor.server,
        }))
        .filter((grant) => grant.deadline > sessionClock());
      this.#grants = new Map(grants.map((grant) => [grant.peerId, grant]));
      this.#outbox = this.#outbox.filter(
        ({ message }) =>
          !newEpoch &&
          this.#grants.get(message.toPeerId)?.generation === message.generation,
      );
      this.#outboxBytes = this.#outbox.reduce(
        (sum, item) => sum + item.bytes,
        0,
      );
      this.onState(grants, Boolean(newEpoch));
      if (this.#socket !== socket) return;
      if (!this.#ready) {
        this.#ready = true;
        this.#retryCount = 0;
        this.#outageSince = null;
        this.#sendFrame({ v: 1, type: "heartbeat" });
        this.#heartbeat = setInterval(
          () => this.#sendFrame({ v: 1, type: "heartbeat" }),
          10000,
        );
        this.#rotation = setTimeout(
          () => this.#retry(true),
          240000 + Math.random() * 30000,
        );
        this.onStatus("online");
      }
      this.#flush();
      return;
    }
    if (!this.#ready) throw new Error("Signalling state required");
    if (frame.type === "receipt") {
      if (this.#inFlight?.message.operationId !== frame.operationId) return;
      clearTimeout(this.#receiptTimer);
      if (this.#outbox[0] === this.#inFlight)
        this.#outboxBytes -= this.#outbox.shift().bytes;
      this.#inFlight = null;
      this.#flush();
      return;
    }
    if (
      !Number.isSafeInteger(frame.sequence) ||
      frame.sequence > this.#cursor + 1
    )
      throw new Error("Signalling sequence gap");
    if (frame.sequence === this.#cursor + 1) {
      if (frame.type !== "discarded" && frame.epoch === this.#epoch) {
        const grant = this.#grants.get(frame.fromPeerId);
        if (
          grant?.generation === frame.generation &&
          grant.deadline > sessionClock()
        )
          await this.onSignal(frame);
      }
      if (this.#socket !== socket) return;
      this.#cursor = frame.sequence;
    }
    if (this.#socket === socket)
      this.#sendFrame({ v: 1, type: "ack", sequence: this.#cursor });
  }

  #sendFrame(frame) {
    this.#socket.send(JSON.stringify(frame));
  }

  #flush() {
    if (!this.#ready || this.#inFlight || !this.#outbox.length) return;
    const next = this.#outbox[0];
    if (++next.attempts > 3) {
      this.#finish("unavailable");
      return;
    }
    this.#inFlight = next;
    this.#socket.send(this.#inFlight.data);
    this.#receiptTimer = setTimeout(() => this.#retry(), 12000);
  }

  #detach() {
    const socket = this.#socket;
    this.#socket = undefined;
    this.#ready = false;
    this.#inFlight = null;
    clearTimeout(this.#watchdog);
    clearTimeout(this.#rotation);
    clearTimeout(this.#receiptTimer);
    clearInterval(this.#heartbeat);
    if (socket) {
      socket.onopen = socket.onclose = socket.onerror = socket.onmessage = null;
      socket.close();
    }
  }

  #retry(immediate = false) {
    this.#detach();
    this.#scheduleRetry(immediate);
  }

  #scheduleRetry(immediate) {
    if (this.#controller.signal.aborted) return;
    this.#outageSince ??= sessionClock();
    if (sessionClock() - this.#outageSince >= OUTAGE_MS) {
      this.#finish("unavailable");
      return;
    }
    this.onStatus(immediate ? "rotating" : "reconnecting");
    const delay = immediate
      ? 0
      : Math.min(8000, 500 * 2 ** this.#retryCount++) * (1 + Math.random() / 4);
    this.#retryTimer = setTimeout(() => void this.#connect(), delay);
  }

  #finish(status) {
    this.close();
    this.onStatus(status);
  }
}
