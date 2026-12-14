# Bloop

**Bloop lets you send a file directly between browsers, approve who gets it and close the invitation when you’re done.**

Imagine sending a draft to a client. With approval on, someone who gets a forwarded link still has to wait for you to let them in. You can see the download request and end future access. The client keeps any copy they saved. Both browsers stay open, with no account, installation or permanent cloud copy on Bloop.

[Screenshot walkthrough](Docs/Walkthrough.md) · [Run locally](#install-and-run) · [Live app](https://bloop-flame.vercel.app/) · [Codex evidence](Docs/EvidencePack.md) · [CI run 85](https://github.com/withinJoel/Bloop/actions/runs/49313842545/job/151738331538)

![Bloop home with Jane and the Connect, Send, Call and Scan actions](Docs/screenshots/Home.png)

## Try a protected handoff

The [live app](https://bloop-flame.vercel.app/) was serving version `2026.1214.2` on 14 December 2026. The maintainer [confirmed on real devices](Docs/EvidencePack.md#release-evidence-checked-on-14-december) that shared files opened, voice and video calls worked, and expired invitations were rejected.

Try the live app on two devices or use [the local build](#install-and-run) in two browser profiles on one computer.

1. **Sender** — Choose **Send**, select a small sample file and open **More options**. Keep **Approve each recipient** enabled, set a password and choose **Create live link**. Keep this page open.
2. **Recipient** — Open the invitation in the second profile and enter a display name. Try a wrong password, then the correct one. Check that the file list stays hidden while waiting for approval.
3. **Sender** — Confirm the request with the other person and choose **Admit**. Display names are self-declared.
4. **Recipient** — Choose **Download** beside the file. That click accepts it. Open the saved copy and compare it with the original. The sender sees a download request count when the browser takes over.
5. **Sender** — Choose **Stop session** and try the old link again. Ending access cannot erase a saved copy.

Some mobile, office and school networks block direct connections. **TURN relay is off by default.** Try **Retry connection** on another permitted network or run the local walkthrough. See [relay costs and limits](Docs/Deployment.md#optional-turn).

**When to use Bloop.** Choose Send when you can stay online and want to admit each recipient yourself. If someone needs the file after you leave, choose an asynchronous sharing method. [How we plan to compare this workflow with Weblink](Docs/FinalRelease.md#optional-comparison-with-weblink)

For a two-way review with chat and screen sharing, start with **Connect**. Use **Call** for voice or video, or **Scan** to open a QR invitation.

<details>
<summary>See file selection and access controls on two screen sizes</summary>

| Desktop | Narrow layout |
| --- | --- |
| ![Two sample files with a five-minute expiry and recipient approval](Docs/screenshots/Send.png) | ![The same Send controls in a 390-pixel browser viewport](Docs/screenshots/Mobile.png) |

Captured locally in Chromium using sample files. The narrow view is a resized browser window.

</details>

## What the tests establish

[CI run 85](https://github.com/withinJoel/Bloop/actions/runs/49313842545/job/151738331538) tested the [PR #7 merge](https://github.com/withinJoel/Bloop/pull/7) on 14 December 2026. **161 unit and integration tests passed, 2 service tests were skipped and all 41 browser tests passed.** The skipped tests require live WebSocket delivery and independent Redis clients.

The [streaming tests](tests/e2e/Sharing.spec.js) compare the size and SHA-256 of 100 MiB and 256 MiB downloads with their sources. The [recovery tests](tests/e2e/Recovery.spec.js) cover two connection rebuilds, a corrupt checkpoint and a revoked recipient. See the [evidence pack](Docs/EvidencePack.md#recorded-runs) for the original failures, Windows reruns and hosted checks.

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

Use [verify-bloop](.agents/skills/verify-bloop/SKILL.md) for the local test sequence and [check-bloop-evidence](.agents/skills/check-bloop-evidence/SKILL.md) to reconcile GitHub jobs, reviews and device observations before release. In Codex CLI, select either with `/skills` or mention it by name, for example `$check-bloop-evidence`. [Skill discovery](https://learn.chatgpt.com/docs/build-skills)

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
