// Tampering protection: a short emoji code that both browsers work out on their
// own from the two DTLS certificate fingerprints and hybrid handshake.
// Signalling carries those fingerprints, so a tampered signalling path leaves
// the two screens showing different codes.

export const SAFETY_CODE_LENGTH = 4;
const DOMAIN = "bloop-safety-code-v2";

// 256 single-code-point emojis, so each hash byte picks exactly one.
export const SAFETY_ALPHABET = Array.from(
  [
    "🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔",
    "🐧🐦🦆🦉🦇🐺🐗🐴🦄🐝🐛🦋🐌🐞🐜🐢",
    "🐍🦎🐙🦑🦀🐠🐟🐬🐳🦈🐊🦓🦍🐘🦏🐪",
    "🦒🦘🦙🐑🐐🦌🦔🦡🦃🦢🦜🦚🐡🦞🦅🦐",
    "🍎🍐🍊🍋🍌🍉🍇🍓🍒🍑🍍🥝🥭🥥🍅🥑",
    "🥕🌽🥔🍄🥦🥒🍞🧀🍳🥞🥓🍔🍟🍕🌭🌮",
    "🍣🍙🍜🍝🍤🍦🍩🍪🎂🍫🍬🍭🍿🥨🥐🍯",
    "☕🍵🍺🍷🥛🍹🥤🧁🥧🥟🥠🥡🍡🍢🍘🍱",
    "🌵🌴🌲🌳🌱🍀🍁🍂🌻🌹🌷🌼🌸🌺🌾🌿",
    "🌞🌝🌙⭐🌟⚡🔥💧🌈🌊🌋🌍🌠🌅💎🌰",
    "🎸🎹🎺🎻🥁🎷🎤🎧🎮🎲🎯🎳🎨🎬🎭🎪",
    "⚽🏀🏈⚾🎾🏐🏉🎱🏓🏸🥊🥋⛳🛹🏆🥇",
    "🚗🚤🚌🚓🚑🚒🚜🚲🛵🚂🚀🚁⛵🚢🛸🎈",
    "🏠🏰🗼🗽🌉⛺🎡🎢🎠⛲🏯🗿🚪🔑🔔🎁",
    "📱💻📷📺📻🔦💡🔋🔭🔬📡💾⌚⏰🧭📞",
    "📚📖📝📌📎🔒🔨🔧⚓🧲🧪🔮🧸🎀👑🎩",
  ].join(""),
);

// Every fingerprint line in a session description, normalised and in a fixed
// order. Bundled media can repeat a line, so duplicates are dropped.
export function fingerprintsOf(sdp) {
  const lines = String(sdp ?? "").matchAll(/^a=fingerprint:([^\r\n]+)$/gm);
  return [
    ...new Set(
      Array.from(lines, (match) =>
        match[1].trim().toLowerCase().replace(/\s+/g, " "),
      ),
    ),
  ].sort();
}

// The same four emojis on both sides: the two sides are sorted, so it does not
// matter which browser is "local". Returns null if either side has no
// fingerprint to work from.
export async function safetyCode(localSdp, remoteSdp, transcript) {
  const local = fingerprintsOf(localSdp);
  const remote = fingerprintsOf(remoteSdp);
  if (
    !local.length ||
    !remote.length ||
    !(transcript instanceof Uint8Array) ||
    transcript.length !== 32
  )
    return null;
  const sides = [local.join(","), remote.join(",")].sort();
  const input = new TextEncoder().encode(
    [DOMAIN, ...sides, transcript.join(",")].join("\n"),
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  return Array.from(
    digest.subarray(0, SAFETY_CODE_LENGTH),
    (byte) => SAFETY_ALPHABET[byte],
  );
}
