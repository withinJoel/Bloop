// Trailing marks are display hints: ".p" says the sender set a password, ".s"
// that this is a Send link and ".c" a Call link. They grant nothing: the server
// still checks the password and each device's permissions.
const INVITE =
  /^#([\w-]{21}[AQgw])\.([\w-]{42}[AEIMQUYcgkosw048])(\.p)?(\.[sc])?$/;
const MODE_MARKS = { send: ".s", call: ".c" };

export function parseInvite(value, origin) {
  if (typeof value !== "string" || value.length > 2300) return null;
  try {
    const url = new URL(value);
    if (
      url.origin !== origin ||
      (url.protocol !== "https:" &&
        !(url.protocol === "http:" && url.hostname === "127.0.0.1")) ||
      url.username ||
      url.password ||
      url.pathname !== "/join" ||
      value !== url.origin + "/join" + url.hash
    )
      return null;
    const match = INVITE.exec(url.hash);
    return match
      ? {
          roomId: match[1],
          inviteToken: match[2],
          ...(match[3] && { passwordRequired: true }),
          ...(match[4] && { mode: match[4] === ".s" ? "send" : "call" }),
        }
      : null;
  } catch {
    return null;
  }
}

export function inviteUrl(
  origin,
  roomId,
  inviteToken,
  passwordRequired = false,
  mode,
) {
  return (
    origin +
    "/join#" +
    roomId +
    "." +
    inviteToken +
    (passwordRequired ? ".p" : "") +
    (MODE_MARKS[mode] ?? "")
  );
}

export async function drawInvite(canvas, value) {
  const { default: qr } = await import("qrcode");
  await qr.toCanvas(canvas, value, {
    errorCorrectionLevel: "M",
    width: 264,
    margin: 4,
  });
}
