// What to say when two browsers could not connect. A browser cannot see which
// network the other device is on. The server can only say whether both devices
// reached it from one public address, so the wording stays hedged ("may") and
// never states a cause as fact. It does not blame the person.
export const FAILED_TITLE = "Couldn’t connect these two devices directly";

const PEER_STATES = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Recovering the browser connection…",
  rebuilding: "Opening a fresh browser connection…",
  closed: "Connection closed.",
  expired: "Connection paused because permission could not be renewed.",
  blocked: "Disconnected locally. Waiting for the server to confirm the block.",
  failed: FAILED_TITLE,
};
const ROUTES = {
  direct: "Direct",
  relay: "TURN relay",
  unknown: "Route unknown",
};

export function peerStatus({ pending, state }) {
  return pending
    ? "Waiting for approval"
    : (PEER_STATES[state] ?? "Waiting for signalling…");
}

export function connectionDetails({ route, state, sample }) {
  const label = ROUTES[route] ?? ROUTES.unknown;
  if (state !== "connected") return label;
  sample ??= {};

  // A reported zero is meaningful. Omit only missing measurements.
  return [
    label,
    "Files and messages use hybrid post-quantum encryption",
    sample.rtt != null && `Round trip ${Math.round(sample.rtt)} ms`,
    sample.available != null &&
      `Estimated outgoing capacity ${Math.round(sample.available / 1000)} kbit/s`,
    sample.media != null &&
      `Outgoing media ${Math.round(sample.media / 1000)} kbit/s`,
  ]
    .filter(Boolean)
    .join(" · ");
}

const GENERIC_CAUSE =
  "This can happen when both devices are on the same Wi-Fi, or on a work or school network that blocks direct connections.";
const SAME_NETWORK_CAUSE =
  "These two devices may be on the same network, and some networks block direct connections between devices.";
const NEXT_STEPS =
  "Keep both pages open and choose Retry connection. If that fails, try another permitted network. A phone hotspot may incur data charges.";
// Only the sender has the invitation link, so only the sender sees this.
const TESTING_ALONE =
  "Testing on one computer? Open the invitation in another browser profile.";
const RELAY_ON =
  "A relay is available for another attempt. Check connection details after connecting to see the route used.";
const RELAY_OFF = "Bloop’s relay isn’t available right now.";

// `sameNetwork` is true only when the server said both devices reached it from
// one public address. `relayAvailable` is true only when the server said a
// relay credential can be issued. Anything else is treated as not known.
export function failureHelp({
  relayAvailable = false,
  sameNetwork = false,
  isOwner = false,
} = {}) {
  return [
    sameNetwork === true ? SAME_NETWORK_CAUSE : GENERIC_CAUSE,
    NEXT_STEPS,
    isOwner === true && TESTING_ALONE,
    relayAvailable === true ? RELAY_ON : RELAY_OFF,
  ]
    .filter(Boolean)
    .join(" ");
}
