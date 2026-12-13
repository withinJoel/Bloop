// What to say when two browsers could not connect. A browser cannot see which
// network the other device is on. The server can only say whether both devices
// reached it from one public address, so the wording stays hedged ("may") and
// never states a cause as fact. It does not blame the person.
export const FAILED_TITLE = "Couldn’t connect these two devices directly";

const GENERIC_CAUSE =
  "This can happen when both devices are on the same Wi-Fi, or on a work or school network that blocks direct connections.";
const SAME_NETWORK_CAUSE =
  "These two devices may be on the same network, and some networks block direct connections between devices.";
const NEXT_STEPS =
  "Your file is fine. Try Retry first. If it still doesn’t work, switch one device to mobile data or a phone hotspot.";
// Only the sender has the invitation link, so only the sender sees this.
const TESTING_ALONE =
  "Testing on one computer? Open the invite link in a second tab.";
const RELAY_ON =
  "Bloop’s relay is on for this session, so Retry can use it too.";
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
