# Changelog

Changes to Bloop are recorded here. The blueprint describes planned work and is not evidence that a feature has shipped.

## Unreleased

- Rewrote “Why use Bloop?” in Help and the README around sender approval, blocking a device without interrupting other guests and the extra encryption layer for files. The comparison sources stay in the documentation.

## 2026.1216.3 · 16 December 2026

- Added a searchable comparison in Help under Bloop basics and a 50th Jane illustration.

- Licensed Bloop under Apache 2.0 and added a comparison of file encryption, sender approval and device verification across five sharing tools.

- Added experimental hybrid encryption to the file and control channels. Both peers need an updated client. Live media keeps its existing WebRTC encryption. File acknowledgements now use a separate rate limit so faster connections can advance sooner.

- Fixed a pause and resume failure when the channel fills during a file read. The sender holds the prepared chunk until the channel drains. [CI and release checks](Docs/EvidencePack.md#hybrid-encryption-and-release-checks)

## Earlier changes

- Removed the retired call file player and the unused Expressive stylesheet. File thumbnails and live camera previews remain available.

- Queued early control messages until both WebRTC channels open and preserved recovery state when a queued acknowledgement encounters a closing channel. Added startup and teardown regression cases.

- Set up repository guidance and initial product, architecture, design, protocol and test documentation.
- Added the Bloop welcome screen, health endpoint, local development commands and automated smoke checks.
- Added name-only onboarding, saved local preferences, theme switching and a responsive profile.
- Added approved WebRTC connections through live links, with browser-reported direct or relay status and signalling recovery.
- Added single-file streaming in Connect, per-device file permissions, write-based progress, pause and cancel, and SHA-256 integrity checks for incoming files.
- Added file and folder catalogs, QR invites and independent transfer controls for up to ten recipients.
- Accepted transfers download automatically. On compatible browsers, large files stream directly to Downloads while they arrive.
- Added opt-in local recovery, live catalog edits, adaptive transfer pacing and a connection inspector.
- Added Help and About dialogs on the home screen.
- Added optional tampering protection (off by default, under More options): each connection shows a four-emoji code that both browsers work out from their connection fingerprints, explained in Help.
- Fixed the tampering-protection code not appearing on the receiving device, and removed the info button beside its title.
- Rearranged the live session's side column: files and their transfer progress share one card, then chat, then people. Each person's tampering-protection emojis sit under their name.
- Added a page for missing addresses, with Jane and a button home.
- The screen now stays awake during a live session on browsers that support it, and transfers show time left in minutes and hours.
- The file selection now shows its total size.
- Images, videos and PDFs now have thumbnails in the sender's selection and in the recipient's shared list (the first 48 such files). Clear selection now looks like a button.
- Added private and group chat, manual clipboard sharing, file and media requests, voice and video calls, screen sharing and optional location sharing.
- Tightened revocation, recovery deadlines, location permissions, media teardown and transfer buffering. See [regression results](Docs/EvidencePack.md#recorded-runs).
- Documented local setup, browser support, limits and privacy. Added the contest evidence pack and local Chromium screenshots.
- Moved the invitation, files, chat and people beside the call stage. Activate **Show QR code** to open the invitation. Activate the button again, press Escape or click outside to close it. Hovering leaves the code hidden.
- Added a sender-supplied preview to the incoming file prompt: a small picture of an image, a video frame or a PDF's first page, labelled as possibly not matching the file. Files a receiver requested from a shared list are not prompted for again. PDF previews need the `pdfjs-dist` package.
- Replaced the generic failed-connection text with a calm message that says what can happen (same Wi-Fi, or a work or school network that blocks direct connections), keeps **Retry connection** as the main action and says truthfully whether a relay is available. Added a Judge quick start to the README.
- Added a same-network hint: the server tells each device whether both reached it from one public address (`same`, `different` or `unknown`, never the address). The failed-connection message says the devices may be on the same network when it reads `same`, and the sender is told they can test alone by opening the invite link in a second tab.
