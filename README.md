![Bloop · Share a file. Choose who gets in.](Docs/screenshots/Banner.png)

# Bloop · Send files securely

[![Main CI run 103 · passed](https://img.shields.io/badge/Main%20CI%20%23103-passed-14694A?logo=githubactions)](https://github.com/withinJoel/Bloop/actions/runs/49824519568/job/153515728327)
[![Vercel deployment · Open Bloop](https://img.shields.io/badge/Vercel-Open%20Bloop-5A35D0?logo=vercel)](https://bloop-flame.vercel.app/)
[![Service health](https://img.shields.io/website?url=https%3A%2F%2Fbloop-flame.vercel.app%2Fapi%2Fhealth&label=API%20health)](https://bloop-flame.vercel.app/api/health)

Bloop is an [open-source](#license) way to send files from your browser. Choose a file, share a link or QR code, and approve the person who asks to download it. Keep both browsers open. Nobody needs an account or an app.

[**Try Bloop**](https://bloop-flame.vercel.app/) · [**Sharing guide (PDF)**](Docs/Help.pdf) · [**Judge walkthrough**](Docs/Walkthrough.md) · [**Codex evidence**](Docs/EvidencePack.md) · [Compare all 34 features](#how-does-bloop-compare)

See [CONTRIBUTING.md](CONTRIBUTING.md) for development and verification guidance, and [SECURITY.md](SECURITY.md) to report a vulnerability. A concise index for language models is available in [llms.txt](llms.txt).

## Why use Bloop?

**A forwarded link still needs your approval.** Share a draft with a client and Bloop asks you about each new visitor before showing them a filename. Approval is on by default. If the link gets out, block a device and send a replacement link to future guests. Other approved guests can keep downloading.

**Bloop adds an extra layer of encryption.** Of the five apps we compared, only Bloop documented [hybrid post-quantum encryption for files](Docs/Requirements.md#file-encryption-and-peer-verification). It aims to protect transfers recorded today from future decryption. The feature is experimental and awaits independent review.

**One link works for the whole handoff.** Share files or folders with up to ten recipients, set an expiry and stop new access when you’re done. Choose **Connect** to chat or share your screen while you send files. Bloop keeps no cloud copy. Recipients keep whatever they saved.

![Maya admits Alex, who downloads Jane.png. Maya stops the session and Sam cannot reuse the invitation.](Docs/screenshots/Handoff.gif)

[Step through the stills](Docs/Walkthrough.md#the-guest-waits-for-approval) · [Desktop and mobile layouts](Docs/Walkthrough.md#3-explore-the-rest-of-bloop) · [Explore the architecture](#architecture)

The loop shows eight moments from a local Chromium session. The invitation is masked and the timing is condensed.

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

## How does Bloop compare?

With one **Connect** link you can exchange files, chat, make voice or video calls and share your screen. Enable live location sharing to let people choose who can see their location for up to 15 minutes.

**✓ Supported** · **✕ Not supported** · **— Unconfirmed** in the [published sources](Docs/Requirements.md#file-encryption-and-peer-verification) reviewed on 16 December 2026.

| Feature | Bloop | FilePizza | ToffeeShare | Weblink | Miseshare |
| --- | :---: | :---: | :---: | :---: | :---: |
| Video calls | ✓ | — | — | ✓ | — |
| Voice calls | ✓ | — | — | ✓ | — |
| Live location sharing | ✓ | — | — | — | — |
| Tampering protection (12-emoji check) | ✓ | — | — | — | — |
| Hybrid post-quantum encryption for files and messages | ✓ | — | — | — | — |
| Screen sharing | ✓ | — | — | ✓ | ✓ |
| Send files both ways in one room | ✓ | — | — | ✓ | ✓ |
| Text chat | ✓ | — | — | ✓ | ✓ |
| Private messages | ✓ | — | — | ✓ | — |
| Share by link | ✓ | ✓ | ✓ | ✓ | ✓ |
| No account required | ✓ | ✓ | ✓ | ✓ | ✓ |
| Peer-to-peer files | ✓ | ✓ | ✓ | ✓ | ✓ |
| No cloud copy needed | ✓ | ✓ | ✓ | ✓ | ✓ |
| Multiple recipients | ✓ | ✓ | — | ✓ | ✓ |
| QR invitations | ✓ | — | — | ✓ | — |
| Optional password | ✓ | ✓ | — | ✓ | — |
| Set link expiry | ✓ | — | — | — | — |
| Approve guests before they see filenames | ✓ | — | — | — | — |
| Block one device and replace the link | ✓ | — | — | — | — |
| Send a folder directly | ✓ | ✓ | ✕ | ✓ | — |
| Browse a shared file list | ✓ | — | — | ✓ | — |
| Accept individual file offers | ✓ | — | — | ✓ | ✓ |
| Preview images and PDFs | ✓ | — | — | — | — |
| Package files as a ZIP | ✕ | ✓ | ✕ | ✓ | — |
| Pick files within a shared folder before download | ✓ | ✕ | ✕ | ✕ | — |
| Track transfer progress | ✓ | ✓ | ✓ | ✓ | — |
| Pause and resume | ✓ | — | — | ✓ | — |
| Resume after disconnecting | ✓ | — | — | ✓ | — |
| SHA-256 receipts | ✓ | — | — | — | — |
| Export recent messages | ✓ | — | — | — | — |
| Keep chat history between visits | ✕ | — | — | ✓ | ✕ |
| Lossless screen mode for text | ✕ | — | — | — | ✓ |
| Remote desktop control | ✕ | — | — | ✓ | — |
| Built-in recording | ✕ | — | — | ✓ | — |

Bloop’s **Tampering protection** is optional. Compare 12 emojis with your guest over a separate trusted channel. Experimental hybrid post-quantum encryption covers files and messages. Calls and screen sharing use standard WebRTC encryption.

Some features depend on the browser or device. Weblink requires its desktop app on the computer being controlled.

### Sharing a draft with a client

Bloop combines live approval, encrypted transfers and recovery in one browser session. Here’s how that helps with an unreleased draft.

| What could go wrong? | What Bloop lets you do |
| --- | --- |
| The invitation reaches a stranger. | Deny the request before the file list appears. Check the person through a trusted channel and optionally compare 12 emojis to check the connection. |
| Someone records the transfer. | Bloop uses X25519 and ML-KEM-768 together to establish fresh keys. AES-256-GCM protects file chunks, names, previews and messages inside the WebRTC connection. [Protocol](Docs/Protocol.md#hybrid-data-encryption) |
| A download breaks halfway through. | With disk recovery enabled on a supported browser, Bloop checks authorization and verifies the saved bytes before resuming. [Recovery](Docs/Architecture.md#step-11-recovery-and-bandwidth) |
| One guest loses access. | Block that device and rotate the invitation while other approved guests continue. Stop the session to close access for everyone. |

The [comparison notes](Docs/Requirements.md#existing-products) cover FilePizza, ToffeeShare, Weblink and Miseshare. We found no equivalent application-level hybrid key exchange for files in the four sets of documentation reviewed. That finding is specific to the published designs. It does not establish an overall security or speed ranking.

## Engineering highlights

| Problem | What changed | Evidence |
| --- | --- | --- |
| A download resumed only once across two reconnects. | Codex traced the failure to channel startup and teardown. Bloop now waits for key confirmation before recovery offers and preserves checkpoints during teardown. | [Failed CI](https://github.com/withinJoel/Bloop/actions/runs/49120658443) → [fix](https://github.com/withinJoel/Bloop/commit/801f6d3) → [passing rerun](https://github.com/withinJoel/Bloop/actions/runs/49125882432) |
| A slow disk could leave the sender reading ahead. | The sender limits outstanding reads and waits for receiver capacity. Compatible browsers can stream large files to the download manager. | [100 and 256 MiB downloads](tests/e2e/Sharing.spec.js#L228) compare saved sizes and SHA-256 hashes. |
| Blocking a guest could stall during a server outage. | The owner disconnects that guest locally before asking the server to revoke access. Bloop reports a failed server request. | [Simulated HTTP 503](tests/e2e/Calls.spec.js#L426) and a separate [old-link regression](tests/e2e/Sharing.spec.js#L315) after stopping the session. |
| A transfer could fail if the channel filled while preparing a chunk. | Bloop rechecks capacity before sending and holds the prepared chunk until the channel drains. | [Failed pause test](https://github.com/withinJoel/Bloop/actions/runs/49813527413) → [fix](https://github.com/withinJoel/Bloop/commit/64fc662) → [passing rerun](https://github.com/withinJoel/Bloop/actions/runs/49816223484) |

[Main CI run 103](https://github.com/withinJoel/Bloop/actions/runs/49824519568/job/153515728327) passed 166 Node tests and all 43 browser tests. Two optional integration tests skipped. The 256 MiB download matched the original size and SHA-256 and took 33.72 seconds on that runner. [Results by revision](Docs/EvidencePack.md#hybrid-encryption-and-release-checks) · [Repeat the speed check](Docs/TestGuide.md#hybrid-encryption-and-transfer-speed)

## Architecture

![Hosted Bloop with sender and recipient browsers exchanging encrypted file chunks over WebRTC. Vercel functions handle approval and signalling using expiring Redis state.](Docs/Architecture.png)

[Trace a transfer](Docs/Architecture.md#transfer-flow) · [Protocol](Docs/Protocol.md) · [Deployment](Docs/Deployment.md)

<details>
<summary><strong>Sender</strong> · What does a forwarded link reveal?</summary>

With approval on, a visitor can ask to join. The sender keeps the selection in memory and sends the catalog only to an authorized browser. [Admission controls](web/src/session/SessionPanel.js#L122) · [Sharing rules](Docs/Architecture.md#step-10-sharing)

</details>

<details>
<summary><strong>Server</strong> · Where does file content travel?</summary>

The API handles admission and signalling. Hosted Redis records expire. File bytes travel over encrypted WebRTC. STUN helps find a route. Optional TURN can relay encrypted traffic and is off by default. [Connection setup](Docs/Architecture.md#step-08-browser-connections)

</details>

<details>
<summary><strong>Recipient</strong> · Can an interrupted download resume?</summary>

Opt-in recovery keeps partial bytes on the receiving device. Bloop checks the retained data and requires valid access before continuing. [Recovery design](Docs/Architecture.md#step-11-recovery-and-bandwidth) · [Corruption and revocation scenarios](tests/e2e/Recovery.spec.js)

</details>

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

The [CI workflow](.github/workflows/ci.yml) checks local Markdown links and images before installing dependencies, then runs the application checks. Run `node scripts/CheckDocumentation.js` from a Git checkout for just the documentation check. [Actions runs](https://github.com/withinJoel/Bloop/actions/workflows/ci.yml)

Use [verify-bloop](.agents/skills/verify-bloop/SKILL.md) for the local test sequence and [check-bloop-evidence](.agents/skills/check-bloop-evidence/SKILL.md) to reconcile GitHub jobs, reviews and device observations before release. In Codex CLI, select either with `/skills` or mention it by name, for example `$check-bloop-evidence`. [Skill discovery](https://learn.chatgpt.com/docs/build-skills)

## Browser support and practical limits

- Start with desktop Chrome or Edge on a recent release. The Playwright suite primarily uses Chromium and includes Firefox and WebKit peer-connection cases. Full feature coverage on desktop Firefox, Safari, Android Chrome and iPhone Safari awaits real-device results. Playwright WebKit coverage is scoped to its test cases and engine.
- Camera, microphone, screen capture, system audio, location and storage depend on browser APIs, permission and the device. Use HTTPS for hosted sessions. Capture choices and background behavior vary, especially on mobile. TV browsers remain unverified.
- **Send** allows up to ten simultaneous recipients sharing the sender's upload. Group calls allow up to four participants including the owner. Restrictive networks can prevent a connection. An operator can enable TURN within an approved budget.
- File size depends on the network, available disk space and browser save APIs. Compatible browsers attempt direct streaming at 64 MiB and above. Other transfers use local staging or a bounded memory fallback. Recovery is opt-in, requires compatible storage and valid authorization, and may require selecting the source again. A successful integrity check and download request leave the final write to the browser.

## Privacy and security

Both browsers need `bloop-data-v2` for the [commitment-based handshake](Docs/Protocol.md#hybrid-data-encryption). Reload both clients after updating. Open connection details to check whether hybrid encryption is active. For an extra check, enable **Tampering protection** before creating the link and use the QR-style button beside each connected name to compare all 12 emojis over a trusted channel. Stop if they differ. Audio, camera and screen streams use standard WebRTC media encryption.

Treat invite links and QR codes as secrets. Enable approval when the audience matters. Display names are self-declared. Access can expire or be revoked, and recipients can retain anything they already received. The application server never carries file payloads. Temporary signalling records can include connection metadata.

The browser saves the local profile and preferences. Chat stays in memory unless you export it. Opt-in recovery stores partial data and checkpoints on the receiving device until cleanup or expiry. The browser and recipients control downloaded or exported copies. Opening an external map link shares its coordinates with the map provider. [Security and vulnerability reporting](SECURITY.md) · [Threat model](Docs/ThreatModel.md)

## License

Bloop is licensed under the [Apache License, Version 2.0](LICENSE). Third-party dependencies retain their own licenses.

## Project records

[Blueprint](Blueprint.html) · [Requirements](Docs/Requirements.md) · [Design](Docs/Design.md) · [Changelog](CHANGELOG.md) · [Contest evidence](Docs/EvidencePack.md) · [Development log](Docs/DevelopmentLog.md) · [Release checklist](Docs/FinalRelease.md)
