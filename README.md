# Bloop

**Share a file. Show how it works. Stay in control.**

A designer wants to hand over a cover image and walk a client through the changes. With Bloop, both people can join a temporary browser room, exchange files and share a screen without installing an app or creating an account. The sender stays online and chooses what to share. Bloop keeps no permanent cloud copy of the files.

[Run locally](#install-and-run) · [Hosted preview](https://bloop-flame.vercel.app/) · [Codex evidence](Docs/EvidencePack.md) · [CI run 52](https://github.com/withinJoel/Bloop/actions/runs/49113938412)

![Bloop home with Jane and the Connect, Send, Call and Scan actions](Docs/screenshots/Home.png)

## Try a protected handoff

Use [the local build](#install-and-run) in two separate browser profiles on one computer. The hosted preview still needs an end-to-end device check.

1. **Sender** — Choose **Send**, select a small sample file and open **More options**. Keep **Approve each recipient** enabled, set a password and choose **Create live link**. Keep this page open.
2. **Recipient** — Open the invitation in the second profile and enter a display name. Try a wrong password, then the correct one. Check that the file list stays hidden while waiting for approval.
3. **Sender** — Confirm the request with the other person and choose **Admit**. Display names are self-declared.
4. **Recipient** — Request the file, choose **Accept for download** and open the saved copy. Compare it with the original. The sender sees **Download requested** when the browser takes over.
5. **Sender** — Choose **Stop session** and try the old link again. Ending access cannot erase a saved copy.

For a two-way review, start with **Connect**. Use **Call** for voice or video, or **Scan** to open a QR invitation. If the connection fails, try **Retry connection**. Network restrictions can prevent a direct connection, and a relay is available only when configured.

<details>
<summary>See file selection and access controls on two screen sizes</summary>

| Desktop | Narrow layout |
| --- | --- |
| ![Two sample files with a five-minute expiry and recipient approval](Docs/screenshots/Send.png) | ![The same Send controls in a 390-pixel browser viewport](Docs/screenshots/Mobile.png) |

Captured locally in Chromium using sample files. The narrow view is a resized browser window.

</details>

## What the tests establish

On 13 December the Windows production build succeeded and **all three recovery browser tests passed** after the patch. The tests covered two connection rebuilds, a corrupted checkpoint and a revoked recipient. The [run history](Docs/EvidencePack.md#recorded-runs) separates this focused rerun from earlier full Windows and CI results.

[CI run 52](https://github.com/withinJoel/Bloop/actions/runs/49113938412/job/151079809285) recorded **156 unit and integration passes, 2 skips and 38 browser passes**. The [streaming tests](tests/e2e/Sharing.spec.js) compared sizes and SHA-256 hashes for 100 MiB and 256 MiB downloads. The [recovery tests](tests/e2e/Recovery.spec.js) exercised interruptions, a corrupt checkpoint prefix and revocation. See the [evidence pack](Docs/EvidencePack.md) for the tested revision, skipped services and device limits.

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
