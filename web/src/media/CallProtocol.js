export const MEDIA_SLOTS = ["mic", "camera", "screen", "screenAudio"];
export const MAX_CALL_GUESTS = 3;
const PREFIX = "bloop-call:";
const MAX_FRAME = 32 * 1024;
const ID = /^[A-Za-z0-9_-]{21}[AQgw]$/;
const encoder = new TextEncoder();

function fields(value, keys) {
  return (
    value &&
    typeof value === "object" &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function validId(value) {
  return typeof value === "string" && ID.test(value);
}

function validSignal(value) {
  if (fields(value, ["type", "sdp"])) {
    return (
      ["offer", "answer"].includes(value.type) &&
      typeof value.sdp === "string" &&
      /^v=0\r?\n/.test(value.sdp) &&
      encoder.encode(value.sdp).length <= 24576 &&
      value.sdp.match(/^m=audio /gm)?.length === 2 &&
      value.sdp.match(/^m=video /gm)?.length === 2 &&
      value.sdp.match(/^m=/gm)?.length === MEDIA_SLOTS.length
    );
  }
  if (fields(value, ["type", "candidate", "sdpMid", "sdpMLineIndex"])) {
    return (
      value.type === "ice" &&
      typeof value.candidate === "string" &&
      value.candidate.startsWith("candidate:") &&
      value.candidate.length <= 1024 &&
      (value.sdpMid === null ||
        (typeof value.sdpMid === "string" && value.sdpMid.length <= 32)) &&
      ((value.sdpMLineIndex === null && Boolean(value.sdpMid)) ||
        (Number.isInteger(value.sdpMLineIndex) &&
          value.sdpMLineIndex >= 0 &&
          value.sdpMLineIndex < MEDIA_SLOTS.length))
    );
  }
  return (
    fields(value, ["type", "slots"]) &&
    value.type === "state" &&
    Array.isArray(value.slots) &&
    value.slots.length <= MEDIA_SLOTS.length &&
    new Set(value.slots).size === value.slots.length &&
    value.slots.every((slot) => MEDIA_SLOTS.includes(slot))
  );
}

function validPayload(type, payload) {
  switch (type) {
    case "invite":
      return (
        fields(payload, ["mode", "group"]) &&
        ["voice", "video"].includes(payload.mode) &&
        typeof payload.group === "boolean"
      );
    case "link":
      return (
        fields(payload, ["memberId", "name"]) &&
        validId(payload.memberId) &&
        typeof payload.name === "string" &&
        payload.name.length > 0 &&
        payload.name.length <= 80 &&
        !/[\p{Cc}]/u.test(payload.name)
      );
    case "unlink":
      return fields(payload, ["memberId"]) && validId(payload.memberId);
    case "leaseQuery":
      return fields(payload, ["nonce"]) && validId(payload.nonce);
    case "lease":
      return (
        fields(payload, ["nonce", "members"]) &&
        validId(payload.nonce) &&
        Array.isArray(payload.members) &&
        payload.members.length < MAX_CALL_GUESTS &&
        new Set(payload.members).size === payload.members.length &&
        payload.members.every(validId)
      );
    case "rtc":
      return (
        fields(payload, ["memberId", "signal"]) &&
        validId(payload.memberId) &&
        validSignal(payload.signal)
      );
    case "accept":
    case "reject":
    case "leave":
      return payload === null;
    default:
      return false;
  }
}

export function isCallFrame(raw) {
  return typeof raw === "string" && raw.startsWith(PREFIX);
}

export function encodeCallFrame(frame, limit) {
  const raw = PREFIX + JSON.stringify(frame);
  const maximum = limit > 0 ? Math.min(limit, MAX_FRAME) : MAX_FRAME;
  return encoder.encode(raw).length <= maximum ? raw : null;
}

export function parseCallFrame(raw, generation) {
  if (
    !isCallFrame(raw) ||
    raw.length > MAX_FRAME ||
    encoder.encode(raw).length > MAX_FRAME
  )
    return null;
  try {
    const frame = JSON.parse(raw.slice(PREFIX.length));
    if (
      fields(frame, ["v", "generation", "callId", "type", "payload"]) &&
      frame.v === 1 &&
      frame.generation === generation &&
      validId(frame.callId) &&
      validPayload(frame.type, frame.payload)
    )
      return frame;
  } catch {
    // Malformed control messages are ignored.
  }
  return null;
}
