import { z } from "zod";

const object = z.strictObject;
const id = z.string().regex(/^[\w-]{21}[AQgw]$/);
const secret = z.string().regex(/^[\w-]{42}[AEIMQUYcgkosw048]$/);
export const credential = z
  .string()
  .length(66)
  .refine((value) => {
    const [room, token] = value.split(".");
    return id.safeParse(room).success && secret.safeParse(token).success;
  });
const name = z
  .string()
  .regex(/^[^\p{Cc}]+$/u)
  .trim()
  .min(1)
  .max(40);
const password = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && Buffer.byteLength(value) <= 256)
  .optional();
const scopes = z
  .array(
    z.enum([
      "connect",
      "sendFiles",
      "receiveFiles",
      "messages",
      "media",
      "location",
    ]),
  )
  .min(1)
  .max(6)
  .refine((values) => new Set(values).size === values.length);
const operationId = id;
const peerId = id;
const generation = z.int().positive();
export const routes = {
  create: object({
    name,
    expiry: z.enum(["session", "5m", "15m", "1h", "24h"]),
    requireApproval: z.boolean(),
    password,
    scopes: scopes.default(["connect"]),
  }),
  join: object({ roomId: id, inviteToken: secret, name, password }),
  renew: object({
    ticket: z.boolean().optional(),
    turn: z.boolean().optional(),
  }),
  decision: z.discriminatedUnion("decision", [
    object({ operationId, peerId, decision: z.literal("approve"), scopes }),
    object({ operationId, peerId, decision: z.literal("deny") }),
  ]),
  revoke: z.discriminatedUnion("target", [
    object({ operationId, target: z.literal("room") }),
    object({ operationId, target: z.literal("invite") }),
    object({ operationId, target: z.literal("peer"), peerId }),
    object({ operationId, target: z.literal("pair"), peerId, generation }),
    object({ operationId, target: z.literal("self") }),
  ]),
};
const v = z.literal(1);
const cursor = z.int().nonnegative();
export const authentication = object({
  v,
  type: z.literal("auth"),
  ticket: credential,
  lastAck: cursor,
});
const signal = { v, operationId, toPeerId: id, generation };
const sdp = z
  .string()
  .startsWith("v=0")
  .refine((value) => {
    if (Buffer.byteLength(value) > 24576) return false;
    const lines = value.replace(/\r?\n$/, "").split(/\r?\n/);
    const media = lines.filter((line) => line.startsWith("m="));
    // Calls negotiate separately, after consent, over the room channel.
    return (
      lines[0] === "v=0" &&
      lines.every((line) => /^[a-z]=[^\p{Cc}]+$/u.test(line)) &&
      media.length === 1 &&
      /^m=application \d{1,5} (?:UDP\/|TCP\/)?DTLS\/SCTP (?:webrtc-datachannel|\d{1,5})$/.test(
        media[0],
      )
    );
  });
export const frame = z.discriminatedUnion("type", [
  object({ v, type: z.literal("heartbeat") }),
  object({ v, type: z.literal("ack"), sequence: cursor }),
  object({
    ...signal,
    type: z.enum(["offer", "answer"]),
    payload: object({ sdp }),
  }),
  object({
    ...signal,
    type: z.literal("ice"),
    payload: object({
      candidate: z.string().regex(/^candidate:[^\p{Cc}]+$/u),
      sdpMid: z
        .string()
        .regex(/^[^\s\p{Cc}]{1,64}$/u)
        .nullable(),
      sdpMLineIndex: z.literal(0).nullable(),
      usernameFragment: z
        .string()
        .regex(/^[a-zA-Z0-9+/]{4,256}$/)
        .nullable()
        .optional(),
    }).refine(
      (value) =>
        (value.sdpMid !== null || value.sdpMLineIndex !== null) &&
        Buffer.byteLength(JSON.stringify(value)) <= 2048,
    ),
  }),
  object({ ...signal, type: z.enum(["end", "restart"]), payload: z.null() }),
]);
