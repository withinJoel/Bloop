# Bloop

Bloop turns a file handoff into a live browser session. Share one link or QR code so someone can receive a file, send something back, or talk and share their screen in the same room. Participants use display names and need no account or app installation. The sender keeps Bloop open and chooses what to share. Bloop has no permanent cloud content store.

## Try a local session

1. Open **Send**, select files or a folder, and create a live link. You can set an expiry, require a password and approve each recipient. Share the link or have the recipient use **Scan** with a camera or QR image.
2. Open the link in a separate browser profile, enter a display name and join. Approve the device from the sender, then request a file and choose **Accept for download** on the receiver. The browser uses its own download preferences. Folder paths appear in the shared list and files download individually. Authorized recipients can see thumbnails of supported images, videos and PDFs before requesting the files.
3. Use **Connect** for a two-way room with device permissions, messages, manual clipboard sharing and file, screen or camera requests. Use **Call** for voice or video and share a screen through the browser's picker. A room can also allow one-time or time-limited location sharing with explicit consent.

## Judge quick start

1. Open the hosted link on two devices, or in two browser profiles, and create a session with **Send** or **Connect** on one of them. Share the link or QR code to the other and join.
2. Two tabs on one computer, or two devices on different networks (for example a computer on Wi-Fi and a phone on mobile data), usually connect directly.
3. If both devices share one Wi-Fi, or sit on a work or school network that blocks direct connections, the connection can fail. Bloop then says it couldn’t connect the two devices directly. Press **Retry connection** first. If that doesn’t help, put one device on mobile data or a phone hotspot.
4. Bloop can’t see which network the other device is using, so it only reports that the direct connection failed. A relay is used only when the operator has enabled one, and the failure message says whether one is available.

## Screenshots

- Add the home screen image here, showing **Send**, **Connect**, **Call** and **Scan**.
- Add the Send and recipient progress image here, using sample files and display names. Crop or mask the invite link and QR code.
- Add the mobile room image here, using sample messages and leaving out private content.

## Install and run

Install Node.js 24.x with npm. From the repository root in Windows CMD, run:

```cmd
node --version
npm ci
npm run dev
```

Open [the local development app](http://127.0.0.1:5173/). For the built app, stop the development server and run:

```cmd
npm run build
npm start
```

Open [the local build](http://127.0.0.1:3000/). Both launchers use a loopback-only local store by default and require no service credentials. Test these URLs with separate browser profiles on the same machine. For Vercel preview, production, and hosted checks, see the [deployment runbook](Docs/Deployment.md).

## Run the tests

After `npm ci`, use Windows CMD and Node 24.x:

```cmd
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
npx --no-install playwright install chromium firefox webkit
npm run verify
```

`verify` runs lint, formatting, unit and integration tests, the production build and Playwright. Optional Redis and hosted cases skip in the local run. See the [verification checklist](Docs/TestGuide.md#step-18-documentation-and-evidence-checks) for manual checks and how to report results.

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests without production secrets. It runs lint, formatting, unit and integration tests, the build and Playwright. CI installs Chromium, Firefox and WebKit with their Linux dependencies for the connection tests. Check the [Actions runs](https://github.com/withinJoel/Bloop/actions/workflows/ci.yml) for the commit being reviewed.

For repeatable local verification with Codex, use the repository skill at `.agents/skills/verify-bloop/SKILL.md`. Codex discovers repository skills from `.agents/skills/`; invoke it with `@verify-bloop` (or `/skills` and select **verify-bloop** where the skills picker is available). The skill follows the existing scripts and reports results without changing dependencies.

## Browser support and practical limits

- Start with desktop Chrome or Edge on a recent release. The Playwright suite primarily uses Chromium and includes Firefox and WebKit peer-connection cases. Full feature coverage on desktop Firefox, Safari, Android Chrome and iPhone Safari awaits real-device results. Playwright WebKit coverage is scoped to its test cases and engine.
- Camera, microphone, screen capture, system audio, location and storage depend on browser APIs, permission and the device. Use HTTPS for hosted sessions. Capture choices and background behavior vary, especially on mobile. TV browsers remain unverified.
- **Send** allows up to ten simultaneous recipients sharing the sender's upload. Group calls allow up to four participants including the owner. Restrictive networks can prevent a connection. An operator can enable TURN within an approved budget.
- File size depends on the network, available disk space and browser save APIs. Compatible browsers attempt direct streaming at 64 MiB and above. Other transfers use local staging or a bounded memory fallback. Recovery is opt-in, requires compatible storage and valid authorization, and may require selecting the source again. A successful integrity check and download request leave the final write to the browser.

## Architecture

The vanilla JavaScript client builds with Vite. Express and Vercel functions handle admission, scoped authorization and signalling, with expiring shared Redis state for hosted sessions. Browsers exchange content over encrypted WebRTC. STUN helps find a direct route, and optional TURN can relay encrypted traffic. Workers handle file hashing and staging, and a narrowly scoped service worker supports browser download streaming. [Architecture](Docs/Architecture.md) · [Protocol](Docs/Protocol.md)

## Privacy and security

Treat invite links and QR codes as secrets. Enable approval when the audience matters. Display names are self-declared. Access can expire or be revoked, and recipients can retain anything they already received. The application server never carries file payloads. Temporary signalling records can include connection metadata.

The browser saves the local profile and preferences. Chat stays in memory unless you export it. Opt-in recovery stores partial data and checkpoints on the receiving device until cleanup or expiry. The browser and recipients control downloaded or exported copies. Opening an external map link shares its coordinates with the map provider. [Security and vulnerability reporting](SECURITY.md) · [Threat model](Docs/ThreatModel.md)

## Project records

[Blueprint](Blueprint.html) · [Requirements](Docs/Requirements.md) · [Design](Docs/Design.md) · [Changelog](CHANGELOG.md) · [Contest evidence](Docs/EvidencePack.md) · [Development log](Docs/DevelopmentLog.md) · [Release checklist](Docs/FinalRelease.md)
