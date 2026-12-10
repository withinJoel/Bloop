# Requirements

## Product intent
Bloop is a browser-based sharing and communication app. People can share files, screens, cameras, audio, messages and locations through a live link or QR code. No account, app installation, same-network requirement or permanent cloud content storage is intended. The sender keeps the browser open and explicitly chooses what to expose. One session supports additional sharing without creating another link.

## Planned capabilities
- Welcome with name-only setup, a locally generated SVG avatar and returning-visitor handling.
- Send files/folders to up to ten simultaneous recipients, with optional password, expiry and approval; per-recipient progress; pause, resume, cancel and block; verified delivery; failed-password notification using the receiver's self-declared name.
- Connect through a bidirectional live link with QR generation/scanning, requests for files/screens/cameras, manual clipboard, text/code/links and private/group messaging.
- Voice/video calls, camera/microphone selection, screen/window/tab capture, local previews, fullscreen viewing and small group calls.
- Explicit one-time or time-limited location sharing with a stop control.
- Per-peer permissions, expiry/revocation, emergency stop, connection inspector, accurate statistics, reconnect/resume, and file integrity verification.

## Product constraints
- No permanent accounts or content database; avoid routing file content through the application server.
- Do not claim unlimited file size or universal compatibility. Browser/device capabilities vary.
- Avoid paid maps. Verify external service terms and free-tier limits before use; disable paid usage rather than silently incur costs.
- Use accessible, responsive interfaces: 320px-to-desktop, keyboard support, visible focus, 44–48px touch targets, WCAG 2.2 AA contrast and reduced-motion support.
- Do not install dependencies or implement application features during Step 01.
