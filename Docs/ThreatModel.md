# Threat model

Step 03 design review. Controls are planned. See [architecture](Architecture.md), [protocol](Protocol.md) and [test strategy](TestGuide.md).

## Trust boundaries

Protect selected content, credentials, file metadata, device access, peer privacy, disk space and the hosting budget. Treat invite holders, QR input, other browsers and every network message as untrusted. Trust the delivered client, browser sandbox, HTTPS origin, signalling operator and shared authorization store for correct peer binding. The application server briefly sees entered passwords. ICE can disclose network addresses to counterparties and providers. TURN can observe timing and volume. A compromised origin can substitute signalling or client code.

| Threat | Control and residual risk |
| --- | --- |
| Forwarded link, name spoofing or brute force | Fragment exchange, separate owner and peer tokens, optional password and approval, bounded scrypt work, generic errors and throttled notices. A copied invite can be reused until rotated. A leaked verifier permits offline guessing. Names are self-declared. |
| Cross-room signalling, stale reconnect or eleventh recipient | Derive actor from credentials, atomically check live pair grants and slot counts, fence sockets and reject stale generations. Refuse uncertain state. Eventual replication makes failover a deployment risk. |
| Revocation while peers are connected | Stop locally first, invalidate grants, notify counterparts and enforce short leases independently in each browser. During partition a cooperating remote may continue up to its remaining grant. Colluding peers can bypass client controls. Saved copies and recordings cannot be recalled. |
| Script injection, hostile QR or unwanted capture | Strict origin and CSP, exact invite URL validation, literal text rendering, user gestures, browser prompts and visible stop controls. Never auto-open files or follow links. Browser permission alone cannot authorize a new share. |
| Chat disclosure, false attribution or unsolicited clipboard access | The messaging grant gates both directions. The host fans out guest group messages with source attribution drawn from the granted pair. Names and chat receipts are peer reports. Messages render as text, code or user-opened HTTP(S) links. Clipboard reads populate an unsent draft on click and copy writes require a separate click. The recent history is held in memory unless exported. Recipients can keep their own copies. |
| Malformed chunks, traversal, disk exhaustion or forged receipt | Bound buffers and credit, validate paths, lengths and offsets, and check the digest before releasing the last direct chunk or exporting from staging. Direct attachments use an expiring single-use token in a download-only service worker scope. The remote client reports the handoff and the browser manages the final write. |
| Flooding, relay theft or provider exhaustion | Bound pending slots, KDF work, message rates, mailbox size and credential lifetimes. Disable unbudgeted relay and fail closed on authority loss. Distributed traffic can still exhaust free capacity or deny service to shared IPs. |
| Sensitive remnants | Exclude secrets and content from logs, use TTLs, clean app-owned partials and sweep after crashes. Provider retention, browser history sync, clipboard copies and user-owned files are outside guaranteed erasure. |

Before hosted use, resolve service permission and cost controls, demonstrate current authorization across two instances and verify cleanup on a real browser. No security audit or deployment result is claimed.
