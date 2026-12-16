# Bloop · Live file sharing with sender approval

[![Main CI run 85 · passed](https://img.shields.io/badge/Main%20CI%20%2385-passed-14694A?logo=githubactions)](https://github.com/withinJoel/Bloop/actions/runs/49313842545/job/151738331538)
[![Vercel deployment · Open Bloop](https://img.shields.io/badge/Vercel-Open%20Bloop-5A35D0?logo=vercel)](https://bloop-flame.vercel.app/)
[![Service health](https://img.shields.io/website?url=https%3A%2F%2Fbloop-flame.vercel.app%2Fapi%2Fhealth&label=API%20health)](https://bloop-flame.vercel.app/api/health)

**What if a client forwards your draft link?** With Bloop’s default approval setting, the next visitor has to ask you before they can even see the filename. You can admit the client, deny another request and close the link when you’re done. Anyone who saved a copy keeps it.

[**Try Bloop**](https://bloop-flame.vercel.app/) · [**Judge walkthrough**](Docs/Walkthrough.md) · [**Codex evidence**](Docs/EvidencePack.md) · [Compare alternatives](Docs/Requirements.md#existing-products)

## Try a protected handoff

Use two browser profiles or a computer and a phone. Pick a small sample file. Both browsers stay open during the transfer. No account is required.

1. **Send.** Choose **Send**, select the file and choose **Create live link**. **More options** lets you check **Approve each recipient**, set an expiry or add a password.
2. **Wait.** Open the link in the second browser and choose **Join session**. Look for the waiting message. The file list should still be hidden.
3. **Admit.** Check who asked through a channel you trust. Names are self-declared. Choose **Admit** on the sender, then **Download** on the recipient. Open the saved copy.
4. **Stop.** Choose **Stop session**. Try joining with the original link in a fresh profile. Access should fail while the saved copy still opens.

[See the phone receive a file](Docs/Walkthrough.md#the-phone-receives-the-file) · [Run locally](#install-and-run) if a restrictive network blocks WebRTC. The health badge checks the API only.

<details>
<summary>See the sender’s file selection and approval settings</summary>

| Desktop | Narrow window |
| --- | --- |
| ![Two sample files with a five-minute expiry and approval enabled](Docs/screenshots/Send.png) | ![Send settings in a 390-pixel Chromium window](Docs/screenshots/Mobile.png) |

These are local Chromium captures. The [device walkthrough](Docs/Walkthrough.md#the-guest-waits-for-approval) shows the recipient’s phone.

</details>

## Engineering highlights

| Question | What to inspect |
| --- | --- |
| Can a forwarded link be reused after the sender stops? | A [fresh browser submits the old invitation](tests/e2e/Sharing.spec.js#L307). The test expects HTTP 403 and a hidden filename. |
| Can a slow receiver exhaust the sender’s memory? | [Bounded reads and per-peer credit](Docs/Architecture.md#step-10-sharing) limit queued bytes. [100 and 256 MiB tests](tests/e2e/Sharing.spec.js#L228) compare saved sizes and SHA-256 hashes. |
| Can a transfer resume safely? | [Recovery tests](tests/e2e/Recovery.spec.js) exercise two reconnects, a corrupt partial and revoked access. Follow the Codex investigation from [failed CI](https://github.com/withinJoel/Bloop/actions/runs/49120658443) to [fix](https://github.com/withinJoel/Bloop/commit/801f6d3) to [passing rerun](https://github.com/withinJoel/Bloop/actions/runs/49125882432). |

[Latest CI runs](https://github.com/withinJoel/Bloop/actions/workflows/ci.yml) · [Main CI run 85](https://github.com/withinJoel/Bloop/actions/runs/49313842545/job/151738331538) recorded 161 unit and integration passes, two skips and 41 browser passes on 14 December 2026. It predates the forwarded-link test. [Results by revision and device](Docs/EvidencePack.md#recorded-runs)

## Architecture

![Hosted Bloop with sender and recipient browsers exchanging encrypted file chunks over WebRTC. Vercel functions handle approval and signalling using expiring Redis state.](Docs/Architecture.png)

The sender keeps the source file open. The recipient’s browser handles storage and optional recovery. STUN helps find a route. TURN is off by default and can relay encrypted traffic when configured. [Transfer sequence](Docs/Architecture.md#transfer-flow) · [Protocol](Docs/Protocol.md) · [Deployment](Docs/Deployment.md)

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

## Privacy and security

Treat invite links and QR codes as secrets. Enable approval when the audience matters. Display names are self-declared. Access can expire or be revoked, and recipients can retain anything they already received. The application server never carries file payloads. Temporary signalling records can include connection metadata.

The browser saves the local profile and preferences. Chat stays in memory unless you export it. Opt-in recovery stores partial data and checkpoints on the receiving device until cleanup or expiry. The browser and recipients control downloaded or exported copies. Opening an external map link shares its coordinates with the map provider. [Security and vulnerability reporting](SECURITY.md) · [Threat model](Docs/ThreatModel.md)

## Project records

[Blueprint](Blueprint.html) · [Requirements](Docs/Requirements.md) · [Design](Docs/Design.md) · [Changelog](CHANGELOG.md) · [Contest evidence](Docs/EvidencePack.md) · [Development log](Docs/DevelopmentLog.md) · [Release checklist](Docs/FinalRelease.md)
