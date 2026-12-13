# Security

## Reporting a vulnerability

Please do not publish sensitive exploit details or credentials in a public issue. Contact the repository maintainer privately through the GitHub account or organization security reporting channel associated with this repository. Include affected files/versions, impact and reproduction details that do not expose real user data.

## Current security status

Treat invitation fragments and every bearer or ticket as secrets. Disable body, URL fragment, header and frame capture in telemetry and proxies. Use a dedicated single-region Redis database, HTTPS and WSS on the configured origin. Supply the bare HTTPS Redis origin and a separate server-side token. Never expose the local adapter to a network. Rotation stops new joins with the old link. Revocation cannot recall issued relay credentials or previously disclosed content.

Never commit credentials. Keep future service secrets server-side, use placeholders in `.env.example`, and review staged changes before committing.

## Publishing evidence

Use disposable sessions, sample files and fictitious display names. Remove live invite URLs and QR codes, passwords, keys, personal data, network identifiers and account details from screenshots, demos and test reports. Summarize failures in prose. Keep raw network captures, headers and service logs private.

Review tracked files, public links and reachable Git history before changing repository visibility. The Step 17 review identified Git metadata that warrants a privacy check. Review any existing author attribution in the app before including it in captures. The [evidence pack](Docs/EvidencePack.md) records the current repository access and verification status.

## Step 17 review · 12 December 2026

Source review against [Architecture](Docs/Architecture.md), [Protocol](Docs/Protocol.md) and the [threat model](Docs/ThreatModel.md). Locations refer to the reviewed revision `1ad0c1d` before edits. See [recorded regression results](Docs/EvidencePack.md#recorded-runs) and [device checks](Docs/TestGuide.md#step-17-security-and-regression-checks).

| Severity | Location | Finding and disposition |
| --- | --- | --- |
| High | `web/src/session/SessionPanel.js:363–395`, `web/src/session/ConnectionSession.js:239–242,272–281` | Blocking waited for HTTP success. A failed request could leave media, location and transfers running. The owner now disconnects locally before sending, hides the invitation and rejects renewed grants for that ID until removal is confirmed and old grants age out. An unconfirmed block displays a retry warning. |
| High | `web/src/storage/RecoveryFile.js:249–291`, `web/src/transfer/TransferPair.js:427–439,621–638,846–860` | A reopened partial could outlive its original deadline between checkpoints or during export. Recovery now checks the earlier deadline around writes and final handoff, times out paused transfers and requires the final ACK for new bytes before finish. |
| Medium | `web/src/session/ConnectionSession.js:139–160`, `web/src/session/RoomConversation.js:151–157,267–277` | Messaging alone enabled location frames despite the separate scope. Require both grants, default location off and check each direction. Sending still requires a local gesture. |
| Medium | `web/src/media/CallSession.js:153–165,195–210,260–265,393–403` | Timer delays could allow late acceptance. A pending invitation could also keep a screen live after the last connected member left. Recheck deadlines at acceptance and on incoming frames, and stop screen capture when the last media link drops. |
| Medium | `server/Schemas.js:75–107`, `server/Signaling.js:6–10`, `web/src/media/MediaLink.js:85–91` | Room SDP admitted media sections, ICE could omit its target and stalled media operations could accumulate. Limit room negotiation to one data section, validate ICE targeting and cap socket fragmentation and queued media work. |
| Medium | `web/src/storage/FileSink.js:45–68`, `web/src/transfer/TransferPair.js:265–269,477–487` | Tiny frames could create one retained Blob per byte. File control used character counts on receive. Coalesce fallback data into 64 KiB blocks and enforce UTF-8 and negotiated byte limits. |
| Medium | `server/SessionStore.js:34–43`, `scripts/Dev.js:7` | Invalid Redis configuration could reach startup diagnostics with the input attached. Reject credentials in URLs and replace constructor errors with a generic denial. |
| Low · open | Git author/committer metadata, including `24a0bb0` | One non-noreply address is present. Confirm it is intentional before publishing history. No address is reproduced here and no history was rewritten. |
| Low · open | `.github/workflows/Version.yml:19` | The existing push workflow uses a mutable checkout tag with contents-write permission. Review and pin the trusted action revision before public use. Workflow changes are outside this step. |

### Coverage and limits

- Reviewed scoped random tokens and digests, bounded scrypt admission, owner/peer separation, expiry, atomic room updates, replay, socket fencing, rate buckets and TURN gating. The health endpoint pings storage for each request. Apply provider-side abuse and budget controls, including on health. Shared IP limits can affect unrelated users. Hosted ingress, Redis contention and failover remain unverified.
- Traced peer text, links, invitation parsing, scanner cleanup, production CSP, normalized paths, opaque storage names, service-worker scope, credit, hashes, cancellation, device prompts and teardown. SDP shape checks leave detailed parsing to WebRTC. A browser may throttle timers, retain download copies or fail to remove storage after a crash. Memory budgets cover application data and exclude native browser queues. A new peer identity can use a still-valid link. Keep approval on and use emergency stop if revocation is uncertain.
- Reviewed all 15 direct pins and 244 lockfile entries. Direct versions matched the lock, registry URLs used HTTPS at npm, and every entry had SHA-512 integrity metadata. Only optional macOS dependency `fsevents` declared an install script. On 13 December 2026 the maintainer reported that `npm audit` found zero vulnerabilities. This result covers advisories available to that run. Metadata alone cannot establish package safety.
- GitHub reported the repository private and its main tip matched the local tracking ref. No open PR was available. Scanned 46 reachable commits, 420 unique blobs, historical paths, commit messages, environment examples and extracted text from the earlier PDF for common credential patterns. No confirmed live credential surfaced. Pattern scans can miss encoded data, images and unfamiliar secrets. Unreachable objects, forks, earlier public copies and provider logs were outside this review.
