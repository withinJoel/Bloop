export const ROOM_PREFIX = "bloop-room:";
export const MAX_ROOM_TEXT = 4096;
export const MAX_ROOM_FRAME = 16 * 1024;

const ID = /^[A-Za-z0-9_-]{21}[AQgw]$/;
const KINDS = ["text", "code", "link", "clipboard"];
const RESOURCES = ["file", "screen", "camera"];
const encoder = new TextEncoder();

function fields(value, required, optional = []) {
  return (
    value &&
    typeof value === "object" &&
    required.every((key) => Object.hasOwn(value, key)) &&
    Object.keys(value).every(
      (key) => required.includes(key) || optional.includes(key),
    )
  );
}

export function safeRoomLink(text) {
  if (!/^https?:\/\//i.test(text) || /[\s\\\p{Cc}]/u.test(text)) return null;
  try {
    const url = new URL(text);
    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}

function validAuthor(payload) {
  return (
    !Object.hasOwn(payload, "author") ||
    (payload.audience === "group" &&
      fields(payload.author, ["id", "name"]) &&
      typeof payload.author.id === "string" &&
      ID.test(payload.author.id) &&
      typeof payload.author.name === "string" &&
      payload.author.name.length > 0 &&
      payload.author.name.length <= 80)
  );
}

function validOptionalAudience(payload) {
  return (
    !Object.hasOwn(payload, "audience") ||
    ["private", "group"].includes(payload.audience)
  );
}

function validPayload(type, payload) {
  switch (type) {
    case "message":
    case "typing":
      return (
        fields(
          payload,
          type === "message" ? ["audience", "kind", "text"] : ["audience"],
          ["author"],
        ) &&
        ["private", "group"].includes(payload.audience) &&
        validAuthor(payload) &&
        (type === "typing" ||
          (KINDS.includes(payload.kind) &&
            typeof payload.text === "string" &&
            payload.text.length <= MAX_ROOM_TEXT &&
            payload.text.trim().length > 0 &&
            (payload.kind !== "link" || safeRoomLink(payload.text))))
      );
    case "location":
      return (
        fields(
          payload,
          ["latitude", "longitude", "accuracy", "timestamp", "expiresAt"],
          ["audience", "author"],
        ) &&
        validOptionalAudience(payload) &&
        validAuthor(payload) &&
        [
          payload.latitude,
          payload.longitude,
          payload.accuracy,
          payload.timestamp,
        ].every(Number.isFinite) &&
        Math.abs(payload.latitude) <= 90 &&
        Math.abs(payload.longitude) <= 180 &&
        payload.accuracy >= 0 &&
        (payload.expiresAt === null ||
          (Number.isFinite(payload.expiresAt) && payload.expiresAt > 0))
      );
    case "location-stop":
      return (
        fields(payload, [], ["audience", "author"]) &&
        validOptionalAudience(payload) &&
        validAuthor(payload)
      );
    case "receipt":
      return (
        fields(payload, ["messageId", "status"]) &&
        typeof payload.messageId === "string" &&
        ID.test(payload.messageId) &&
        ["delivered", "read"].includes(payload.status)
      );
    case "request":
      return (
        fields(payload, ["resource"]) && RESOURCES.includes(payload.resource)
      );
    case "decision":
      return (
        fields(payload, ["requestId", "approved"]) &&
        typeof payload.requestId === "string" &&
        ID.test(payload.requestId) &&
        typeof payload.approved === "boolean"
      );
    default:
      return false;
  }
}

export function isRoomFrame(raw) {
  return typeof raw === "string" && raw.startsWith(ROOM_PREFIX);
}

export function parseRoomFrame(raw, generation) {
  if (
    !isRoomFrame(raw) ||
    raw.length > MAX_ROOM_FRAME ||
    encoder.encode(raw).length > MAX_ROOM_FRAME
  )
    return null;
  try {
    const frame = JSON.parse(raw.slice(ROOM_PREFIX.length));
    if (
      fields(frame, ["v", "type", "operationId", "generation", "payload"]) &&
      frame.v === 1 &&
      frame.generation === generation &&
      typeof frame.operationId === "string" &&
      ID.test(frame.operationId) &&
      validPayload(frame.type, frame.payload)
    )
      return frame;
  } catch {
    // Invalid wire data is ignored.
  }
  return null;
}

export function encodeRoomFrame(type, payload, generation, operationId, limit) {
  if (!ID.test(operationId) || !validPayload(type, payload)) return null;
  const raw =
    ROOM_PREFIX +
    JSON.stringify({ v: 1, type, operationId, generation, payload });
  return encoder.encode(raw).length <=
    Math.min(limit || MAX_ROOM_FRAME, MAX_ROOM_FRAME)
    ? raw
    : null;
}

export function renderRoomContent(document, { kind, text }) {
  if (kind === "link") {
    const href = safeRoomLink(text);
    if (href) {
      const link = document.createElement("a");
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = text;
      return link;
    }
  }
  if (kind === "code") {
    const block = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = text;
    block.append(code);
    return block;
  }
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  return paragraph;
}
