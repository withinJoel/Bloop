// A trailing ".p" is a display hint that the sender set a password. It grants
// nothing: the server still checks the password itself.
const INVITE = /^#([\w-]{21}[AQgw])\.([\w-]{42}[AEIMQUYcgkosw048])(\.p)?$/;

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
) {
  return (
    origin +
    "/join#" +
    roomId +
    "." +
    inviteToken +
    (passwordRequired ? ".p" : "")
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
