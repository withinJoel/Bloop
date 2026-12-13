# Bloop contest evidence

Updated 13 December 2026. This pack covers the eight [challenge stages](Requirements.md). The repository is intentionally private until submission day. GitHub links require access until then. See the [release checklist](FinalRelease.md) and [development log](DevelopmentLog.md).

[Try the handoff](../README.md#try-a-protected-handoff) · [Eight stages](#lifecycle) · [Model choices](#model-and-effort-record) · [Engineering decisions](#engineering-decisions) · [Demo plan](#90-second-demo-story)

## What ran on 13 December

[GitHub Actions run 52](https://github.com/withinJoel/Bloop/actions/runs/49113938412/job/151079809285) succeeded on [d12dab8](https://github.com/withinJoel/Bloop/commit/d12dab8cf30bb664b7180e6c5769fc48573d56510196bb3975c04aa0caa865c8) with Node 24.22.3 on Linux. The next commit, [d76ce0b](https://github.com/withinJoel/Bloop/commit/d76ce0bdd6e2701e62de789a474eca22cd0e314fce473e15f4f84e64bf155df7), changed only `web/src/Version.json`. The counts belong to the earlier revision.

| Check | Observed result | Scope |
| --- | --- | --- |
| Lint, formatting and build | Passed | Includes the two files flagged in the earlier Windows run |
| Unit and integration | 156 passed, 0 failed, 2 skipped | Live WebSocket delivery and two independent Redis clients were skipped |
| Playwright | 38 passed in 9.7 minutes | Local app with isolated browser contexts, including [Firefox and WebKit connection cases](../tests/e2e/Connection.spec.js) |

The [regression additions](https://github.com/withinJoel/Bloop/commit/05f865da93e75215629208b823adb402a7c6423097c6a1f6500a579c589d6be3) preceded this run. Hosted link creation, physical phones, separate networks and comparative usability still need direct observations.

## Lifecycle

| Stage | Work and evidence |
| --- | --- |
| Understand | Steps 01–02 established the repository rules, documented the challenge and compared four existing tools. Bloop focused on keeping a file handoff and the follow-on conversation in one sender-controlled session. The user confirmed the repository setup. [Requirements](Requirements.md) · [Step 02 commit](https://github.com/withinJoel/Bloop/commit/6cfe619943afc1da7b85c705c24f634715669c35869dd86284156d2df5383a73) |
| Plan | Steps 03–04 separated expiring signalling from the WebRTC content path, designed admission and recovery, and prototyped the violet, responsive interface and permission states. [Architecture](Architecture.md) · [Threat model](ThreatModel.md) · [Design](Design.md) · [Architecture commit](https://github.com/withinJoel/Bloop/commit/566f478cfeba59768bc5111bcfae5ddf992ff3ac1f380e73a39bbda984e547dc) |
| Build | Steps 05–14 added the browser app, admission, WebRTC, streaming, QR invites, recovery, messages, calls and location. The receiver uses normal browser downloads after accepting. Large files can stream with bounded buffers and a final integrity check. Recovery is opt-in and stored on the receiver. [Streaming commit](https://github.com/withinJoel/Bloop/commit/e8a3ca44b7da984511ed6b3dcd3a9b5808dccb5eb72e3f0a2301164e0de461c9) · [Recovery commit](https://github.com/withinJoel/Bloop/commit/2c174d1d7550667618a9766b071f2013fc222ad1dfca755cdbac94ee8d94c0fe) · [Calls commit](https://github.com/withinJoel/Bloop/commit/8a370e7b92f16f13e5879abbf1b8b6323629f343690f440d791de823aeefe0c2) |
| Test | Steps 15–16 prepared unit, integration and browser cases, synthetic file fixtures, and a manual plan for real browsers, restrictive networks, recovery, performance and accessibility. Fake media and simulated location are identified in the guide. See the [reported results](#earlier-maintainer-reports) for failures and skips. [Test guide](TestGuide.md) · [Functional test commit](https://github.com/withinJoel/Bloop/commit/0c33b49fb4674b2900439566d1cb30a8413180a6316f9d833655900da71243b9) · [Performance verification commit](https://github.com/withinJoel/Bloop/commit/24a0bb057012818b3f218ee6c6903ae9d982e5481f28787c8b04613f4ab5c317) |
| Review | Step 17 reviewed source, dependency metadata and reachable Git history. Fixes include immediate local isolation when blocking, enforced recovery deadlines, a separate location grant, media teardown and bounded input and queues. The latest local browser run had one failure. The GitHub PR search returned no results and there is no PR review link. [Security review](../SECURITY.md#step-17-review--12-december-2026) · [Review commit](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89) |
| Document | Step 18 updated setup, testing, browser limits, security, the changelog and this pack. The [README walkthrough](../README.md#try-a-protected-handoff) now includes local Chromium captures with sample data. [Step 18 commit](https://github.com/withinJoel/Bloop/commit/38cbaed84f370873e2f780afd697dc5579b62636e75c95198665bf319f5462c5) · [README](../README.md) · [Changelog](../CHANGELOG.md) · [Dated log](DevelopmentLog.md#2026-12-12--step-18) |
| Ship | The maintainer reports an existing Vercel deployment. The previously recorded domain was [bloop-flame.vercel.app](https://bloop-flame.vercel.app/). An earlier create attempt returned 503, and Step 19 could not reach the domain to retest it. On 12 December the user's health check returned HTTP 200 with `{"status":"ok"}`; link creation has not been retested. Step 19 prepared the repository settings and hosted smoke checks. Hosted end-to-end results and demo footage remain pending. [Deployment configuration commit](https://github.com/withinJoel/Bloop/commit/40f4a3b7b177e9e08a7a36786845d2136697024d37a908350f3afd69eda98e95) · [Deployment runbook](Deployment.md) |
| Automate | [Step 20](https://github.com/withinJoel/Bloop/commit/444ab3b0e0c68bace490f761d0a3ecfbec150ef367bc57e03c4fb2eeaf071338) added [CI](../.github/workflows/ci.yml) and the [verification skill](../.agents/skills/verify-bloop/SKILL.md). [CI run 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) failed during checkout of `98086e4` with a missing remote ref. All project checks were skipped. The separate [version workflow](../.github/workflows/Version.yml) succeeded for that push. [Run 52](#what-ran-on-13-december) completed all CI steps after the checkout change. |

## Model and effort record

These are choices recorded in the development log or specified by the user. Exact runtime variants and effort could not be independently verified. Step 04 has a blueprint assignment and no verified selection in its log entry.

| Steps | Recorded selection |
| --- | --- |
| 01, 20, 21 | GPT-6 Luna / Low |
| 02, 05, 12, 18, 19 | GPT-6.2 Sol / Medium |
| 03, 07, 09, 11 | GPT-6.2 Astra / High |
| 04 | Unknown actual selection. Blueprint assigns GPT-6.1 Terra / Medium. |
| 06, 14, 16 | GPT-6.1 Terra / Medium |
| 08, 10, 13, 15 | GPT-6.2 Sol / High |
| 17 | GPT-6.2 Astra / Extra High |

The recorded choices used lower effort for initial setup, medium effort for requirements, UI and documentation, and higher effort for work such as scoped authorization, transport, recovery and failure testing. Extra High was selected for the security review. Some UI and download follow-ups have no separately verified model record.

## Codex work

- Repository instructions and sequenced prompts kept implementation scoped to one step at a time. Codex inspected existing files and commits before editing. The maintainer runs the handoff commands and controls publication. [Working rules](../AGENTS.md) · [Blueprint](../Blueprint.html)
- Codex used web research for the contest requirements and for package and infrastructure checks, then edited source, docs and tests in the workspace. Tool runs recorded in the log include lint, build, syntax checks and Playwright test discovery. [Requirements](Requirements.md) · [Development log](DevelopmentLog.md)
- Codex used Git history and GitHub metadata to trace the security fixes and verify the version workflow run. The repository review was a workspace review. [Review commit](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89)

## Engineering decisions

These are summaries of the work and its rationale. The linked changes and tests are the primary evidence. Later fixes have their own model records where available.

### How much file data should the browser hold?

Step 09 used Astra / High for the interaction between reading, sending and saving. If the receiving browser stalls, reading ahead can consume memory without advancing the download. Codex implemented [bounded transfer queues](../web/src/transfer/TransferPair.js) and incremental hashing. Later work added a direct streaming path and a staging fallback. The [100 MiB case](../tests/e2e/Sharing.spec.js) simulates backpressure and pauses the transfer. Both the 100 and 256 MiB cases compare saved length and SHA-256 with the source. This distinction matters because the sender can report a download request before the recipient confirms a saved copy.

### When is a partial download safe to resume?

Step 11 used Astra / High to reason about retained bytes, a changing connection and expiring access together. A saved offset alone cannot establish that the retained bytes match or that the recipient still has access. Inspect the [recovery implementation](../web/src/storage/RecoveryFile.js) alongside [three browser scenarios](../tests/e2e/Recovery.spec.js). They exercise two connection rebuilds, a corrupt prefix and a revoked peer. These controlled failures leave a real Wi-Fi-to-cellular transition as a separate check.

### What can still happen after a user blocks someone?

Step 17 used Astra / Extra High for a review across the browser, transport and server. Waiting for a server response could leave local activity running. The [review and fixes](../SECURITY.md#step-17-review--12-december-2026) covered immediate local isolation, recovery deadlines and media teardown. The [remediation commit](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89) records a workspace review. There is no independent PR review claimed here.

### Did the avatar fail to save?

The original browser test failed **before** it checked persistence. The failure snapshot showed a closed dialog after a forced click during expansion. Codex used that evidence to [replace the forced interaction and strengthen the reload checks](https://github.com/withinJoel/Bloop/commit/14b434ede030a209c6a702b4db4e95ee51230657fcef90a7786bc770caa75d71). The maintainer reported ten consecutive focused passes. The [full browser suite](#what-ran-on-13-december) subsequently passed in CI. The animation timing remains a likely explanation.

### Why did checkout fail when versioning succeeded?

Codex compared [failed CI](https://github.com/withinJoel/Bloop/actions/runs/49105882945) with the [successful version job](https://github.com/withinJoel/Bloop/actions/runs/49105882990) on the same push. The jobs used different checkout versions for a 64-character commit ID. The [fix](../.github/workflows/ci.yml) aligned checkout on v7 while retaining the triggering revision. The [verification skill](../.agents/skills/verify-bloop/SKILL.md) guided this evidence review, including separating the tested commit from the version bump and reporting skipped services. The GitHub connector supplied the run status and job log. Local reruns remain with the maintainer.

## Earlier maintainer reports

- The user confirmed Step 01 setup was complete. Individual command outputs were unavailable.
- On 11 December, the user reported HTTP 503 when creating a live link on the hosted preview. A separate read-only health request also returned 503 at the time. The device walkthrough ended before any transfer, and a successful hosted retest of link creation has yet to be reported.
- On 12 December at 15:19 GMT, the user ran `curl.exe -i https://bloop-flame.vercel.app/api/health`: HTTP 200, `{"status":"ok"}`. This shows the server started and Redis answered. It does not cover link creation, joining or transfer.
- The maintainer confirmed use of the browser’s download preferences. Real-device, separate-network and accessibility measurements remain pending.
- Earlier runs on 13 December are in the [development log](DevelopmentLog.md). The later Windows PowerShell 5.1 transcript shows Node **26.13.0**. The project targets Node **24.x**. The transcript does not identify a commit.
- Lint reported no errors. Prettier flagged `WakeLock.js` and `ShareThumbnails.js`. The build succeeded. `npm audit` reported zero vulnerabilities for that run.
- Unit and integration tests had **123 passes, 0 failures and 2 skips** out of 125. The live WebSocket flow and two-client Redis case were skipped.
- Playwright had **31 passes, 1 failure and 1 skip** out of 33. The avatar radio did not change state at [the original forced check](https://github.com/withinJoel/Bloop/blob/98086e45d1ad6511340df00fdf5639584af33194253a18a06ef9707a4567b3cb/tests/e2e/Shell.spec.js#L93), before persistence was checked. The Chromium–Firefox case passed and Chromium–WebKit was skipped. The failure snapshot showed a closed dialog after the forced click on Avatar 6. The revised test waits for the expanding picker to accept the click.
- Step 29 focused rerun on 13 December 2026 — the maintainer reported **10 of 10 passes** in 1.5 minutes with one worker. The full suite rerun remains pending.

## Publication status

Repository access, final screenshot approval, a usable live URL or runnable release, and reported verification results still need confirmation. Review existing Git metadata and history before any visibility change. Use sample files and display names in captures and remove live links, QR codes, credentials, private names and personal content. [Security guidance](../SECURITY.md#publishing-evidence)

## Step 21 — submission

Use [FinalRelease.md](FinalRelease.md) for the remaining checks, public links and submission-day order. The demo below is a script, not a record of completed tests.

### 90-second demo story

Record two visible browser views with sample names and a harmless cover image. Identify the device and network setup accurately. Mask invite fragments, QR contents and passwords. This is a recording plan.

| Time | Action and narration |
| --- | --- |
| 0–10 s | Show the sample cover. “I want a client to see this draft while we’re both here. I want to decide who gets in and when the invitation stops working.” |
| 10–25 s | Choose **Send**, select the cover and enable approval and a password. Create the link. Keep the sender visible. |
| 25–42 s | Open the invitation in the other browser. Try the wrong password, then the correct one. Show the empty waiting view and the sender’s approval request side by side. |
| 42–62 s | Choose **Admit**. Have the recipient request and accept the file, then open the saved image. Explain why the sender sees **Download requested**. |
| 62–75 s | Stop the session and retry the old invitation. Show that the recipient still has the saved file. |
| 75–90 s | Show the [streaming assertions](../tests/e2e/Sharing.spec.js) and [CI job](https://github.com/withinJoel/Bloop/actions/runs/49113938412/job/151079809285). “For larger files I used Codex to build a test that slows the transfer and checks the saved bytes against the source.” |

If the handoff fails, record the failure for debugging and repeat after fixing it. Keep any two-way **Connect** walkthrough separate so the footage never implies that a new room used the previous invitation.
