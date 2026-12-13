// What to say when two browsers could not connect. A browser cannot see which
// network the other device is on, so the wording says what can happen and never
// states a cause as fact. It does not blame the person.
export const FAILED_TITLE = "Couldn’t connect these two devices directly";

const FAILED_BODY =
  "This can happen when both devices are on the same Wi-Fi, or on a work or school network that blocks direct connections. Your file is fine. Try Retry first. If it still doesn’t work, switch one device to mobile data or a phone hotspot.";

const RELAY_ON =
  "Bloop’s relay is on for this session, so Retry can use it too.";
const RELAY_OFF = "Bloop’s relay isn’t available right now.";

// `relayAvailable` is true only when the server said a relay credential can be
// issued for this session. Anything else is reported as unavailable.
export function failureHelp({ relayAvailable = false } = {}) {
  return `${FAILED_BODY} ${relayAvailable === true ? RELAY_ON : RELAY_OFF}`;
}
