# Bloop · Build with Codex

**Bloop lets you send a file directly between browsers, approve who gets it and close the invitation when you’re done.** A forwarded link still needs approval when that setting is on. Closing access leaves saved copies with the recipient.

[**See the desktop-to-phone walkthrough and video call**](Walkthrough.md)

**Three places to start** · [Check the approval gate](../tests/e2e/Sharing.spec.js#L94) · [See the recovery fix](https://github.com/withinJoel/Bloop/pull/3/files) · [Inspect main CI run 103](https://github.com/withinJoel/Bloop/actions/runs/49824519568/job/153515728327)

| Stage | What changed and why |
| --- | --- |
| Understand | A designer sending a draft needs to control a forwarded invitation. |
| Plan | The server handles access. WebRTC carries the file between browsers. |
| Build | Astra / High addressed the risk of buffering a whole file behind a slow receiver. |
| Test | Sol / High isolated recipients and compared saved bytes with the source. |
| Review | A workspace review led to immediate local disconnection even if server revocation fails. |
| Document | The walkthrough separates a download request from a file opened on disk. |
| Ship | [PR #13](https://github.com/withinJoel/Bloop/pull/13) merged on 16 December. The [live site](https://bloop-flame.vercel.app/) served `2026.1216.3`. The maintainer confirmed the merged app worked. |
| Automate | [Main run 103](https://github.com/withinJoel/Bloop/actions/runs/49824519568/job/153515728327) passed 166 Node tests and 43 browser tests. Two live-service cases skipped. [Checks by revision](#hybrid-encryption-and-release-checks) |

[Compare the sender workflow](Requirements.md#existing-products) · [Test a forwarded invitation](Walkthrough.md#test-the-forwarded-link) [Try the handoff](../README.md#try-a-protected-handoff) · [Stage evidence](#lifecycle) · [Model choices](ModelUsage.md) · [Demo](#90-second-demo-story) · [Release checklist](FinalRelease.md)

## Three decisions to inspect

| Decision | What the developer and Codex did | Where to verify it |
| --- | --- | --- |
| [Stream large files](#how-much-file-data-should-the-browser-hold) | The maintainer questioned the cost of staging a full copy. Codex added browser-managed streaming with a fallback and tested a slow receiver. | [Change](https://github.com/withinJoel/Bloop/commit/e8a3ca4) · [Byte and hash checks](../tests/e2e/Sharing.spec.js#L228) |
| [Recover after interruption](#when-is-a-partial-download-safe-to-resume) | The maintainer supplied a failing Windows run. Codex traced a startup race, buffered early messages and protected the checkpoint during teardown. | [Failing CI](https://github.com/withinJoel/Bloop/actions/runs/49120658443/job/151101063958) · [Patch](https://github.com/withinJoel/Bloop/commit/801f6d3) · [Passing CI](https://github.com/withinJoel/Bloop/actions/runs/49125882432/job/151117411925) |
| [Block a participant during an outage](#what-can-still-happen-after-a-user-blocks-someone) | Codex reviewed how long local sharing could continue while waiting for the server. The browser now disconnects locally and tells the sender when server revocation fails. | [Review findings](../SECURITY.md#step-17-review--12-december-2026) · [Simulated 503 and media checks](../tests/e2e/Calls.spec.js#L426) |

## Recorded runs

### Hybrid encryption and release checks

On 16 December 2026 the maintainer merged [PR #13](https://github.com/withinJoel/Bloop/pull/13) and reported that the app worked. The report did not specify a device, network or transfer speed. The [earlier device results](#release-evidence-checked-on-14-december) remain separate.

| Revision | Result | What it demonstrates |
| --- | --- | --- |
| [Initial PR run](https://github.com/withinJoel/Bloop/actions/runs/49813527413) · `f7cc05f` | 42 browser cases passed. The simulated 100 MiB transfer timed out waiting for Pause. | A chunk could finish preparation after the channel filled. The [fix](https://github.com/withinJoel/Bloop/commit/64fc662) checks capacity again before sending and retains that frame until the queue drains. |
| [PR rerun](https://github.com/withinJoel/Bloop/actions/runs/49816223484/job/153486109149) · `64fc662` | 166 Node tests passed, two skipped and all 43 browser cases passed. The 256 MiB download took 28.83 s (8.88 MiB/s). | The congestion case passed alongside recovery, receipt and integrity checks. |
| [Main push run 103](https://github.com/withinJoel/Bloop/actions/runs/49824519568/job/153515728327) · [`f24f5df`](https://github.com/withinJoel/Bloop/commit/f24f5df) | Lint, formatting, build, 166 Node tests and all 43 browser cases passed. Two integration cases skipped. The verified 256 MiB transfer took 33.72 s (7.59 MiB/s). | The merge was tested on Linux. The skips covered the hosted invitation and WebSocket flow and two independent Redis clients. |
| [Version workflow](https://github.com/withinJoel/Bloop/actions/runs/49824519445) · [`9c3457c`](https://github.com/withinJoel/Bloop/commit/9c3457c) | Only `web/src/Version.json` changed after the tested merge. | The production home page returned HTTP 200. Its referenced client bundle contained `2026.1216.3` and `bloop-data-v1`. The [health endpoint](https://bloop-flame.vercel.app/api/health) returned `ok`. |

The [browser timing](../tests/e2e/Sharing.spec.js#L228) runs from accepting the offer until the saved path is available. Size and SHA-256 must match before the speed is reported. These are separate CI samples. The [controlled comparison on real devices](TestGuide.md#hybrid-encryption-and-transfer-speed) remains open. The production checks covered the served client and API health only.

The [PR timeline](https://github.com/withinJoel/Bloop/pull/13) shows a deployment bot comment and a maintainer merge. GitHub listed no submitted reviews when checked. The [experimental handshake](Protocol.md#hybrid-data-encryption) still needs independent security review.

### Windows review branch checks

At the maintainer’s request, Codex ran the checks locally on Windows with Node 24.22.1. The tested code is [88f67ce](https://github.com/withinJoel/Bloop/commit/88f67ce24ef7510432d90aaf47e3ee7dd86253fbe75da2e263240607a2dcff18). The locked install, lint, formatting and production build succeeded. npm audit reported zero known vulnerabilities.

| Check | Observed result |
| --- | --- |
| Unit and integration | 162 passed, including live WebSocket delivery using a local Bloop server. The independent Redis clients case skipped because no test credentials were configured. |
| Playwright | 41 passed, including [manual stop and forwarded link rejection](../tests/e2e/Sharing.spec.js#L315). One skipped. The focused rerun confirmed Firefox connected and the Windows WebKit build lacked WebRTC. |

The browser test admitted one guest and displayed the download action. After the sender stopped the session, a fresh browser submitted the same invitation and received HTTP 403. Testing this on separate physical devices is still pending.

### Main and hosted health baseline

On 14 December 2026, [push run 85](https://github.com/withinJoel/Bloop/actions/runs/49313842545/job/151738331538) tested the [PR #7 merge](https://github.com/withinJoel/Bloop/pull/7) at `2432bd9`. The job log shows 161 unit and integration passes, two skips and 41 browser passes. The next commit `f352fbb` changed only Version.json to `2026.1214.3`. This run predates the [manual stop regression test](../tests/e2e/Sharing.spec.js#L315).

A separate read-only [health check](https://bloop-flame.vercel.app/api/health) returned HTTP 200 with `{"status":"ok"}`. It confirms service health only. It cannot identify the deployed version or demonstrate a transfer.

Codex scheduled a daily check of main CI and hosted health at 09:00 India time through 5 January 2027. The baseline above was checked manually. Scheduled execution evidence is pending.

### Release evidence checked on 14 December

**Real devices.** The maintainer confirmed these results on 14 December 2026. The device sessions were not tied to a specific build or network setup.

| Check | Result | Evidence |
| --- | --- | --- |
| Desktop-to-phone sharing | Passed | [Device captures](Walkthrough.md#the-guest-waits-for-approval) show the waiting guest, admission prompt and phone receiving 553.8 KiB of 553.8 KiB. The maintainer confirmed saved files opened. |
| Voice call | Passed | The maintainer confirmed the call worked. |
| Video call | Passed | A [call screenshot](Walkthrough.md#2-talk-while-you-review) shows both video views. The maintainer confirmed the call worked. |
| Expired invitation | Passed | The maintainer confirmed the expired invitation no longer granted access. |

The phone showed **Download requested** and a verified disk offset of 567,137 bytes. Opening the saved copy was confirmed separately. The [streaming tests](../tests/e2e/Sharing.spec.js#L228) compare saved file hashes in automation. The [release checklist](FinalRelease.md#device-results-sheet) tracks other scenarios, including manually stopping a session before expiry. The maintainer approved including the original screenshots with their display names, face and expired invitations.

**Deployment.** The [live site](https://bloop-flame.vercel.app/) returned HTTP 200 and [health](https://bloop-flame.vercel.app/api/health) returned `{"status":"ok"}`. The served asset `main-DNT0-9Pp.js` contained version `2026.1214.2`. [17b63c1](https://github.com/withinJoel/Bloop/commit/17b63c186a0f39954243f40eb56402321c81b03e13422540a28b382ab43e6d0a) changed only `web/src/Version.json` after the tested commit.

**Automated checks.** [Main push run 82](https://github.com/withinJoel/Bloop/actions/runs/49308817212/job/151720494574) tested [301d25e](https://github.com/withinJoel/Bloop/commit/301d25ef657045e418633c492e35a57d4425b75c5dbbc7159d8f324a28cea48f). Lint, formatting and build passed. Unit and integration tests recorded 161 passes, zero failures and two skips (live WebSocket delivery and independent Redis clients). All 41 Playwright tests passed in 9.5 minutes.

### Earlier CI on 13 December

[PR #4](https://github.com/withinJoel/Bloop/pull/4) updated the case studies. [PR #5](https://github.com/withinJoel/Bloop/pull/5) pinned the workflow actions and narrowed permissions. On 13 December [main run 77](https://github.com/withinJoel/Bloop/actions/runs/49128833533/job/151126953830) tested the merge **62deb9c** on Node 24.22.3. The log records 158 passes, zero failures and two skips (live WebSocket delivery and independent Redis clients), then 41 Playwright passes in 9.5 minutes. The [version job](https://github.com/withinJoel/Bloop/actions/runs/49128833536) was separate. [5c0c14f](https://github.com/withinJoel/Bloop/commit/5c0c14f) changed only Version.json to 2026.1213.15.

### Merged recovery fix

| GitHub Actions on 13 December | Unit and integration | Browser suite |
| --- | --- | --- |
| [PR #3 run 70](https://github.com/withinJoel/Bloop/actions/runs/49125602637/job/151116615743) on `6576bc4` | 158 passed, 2 skipped | 41 passed in 10.4 min |
| [Main run 71](https://github.com/withinJoel/Bloop/actions/runs/49125882432/job/151117411925) on [1a2ef11](https://github.com/withinJoel/Bloop/commit/1a2ef11) | 158 passed, 2 skipped | 41 passed in 9.4 min |

Both jobs passed lint, formatting and build. The live WebSocket delivery and two-client Redis cases were skipped in both. Main used Node 24.22.3. The browser suite served the local build. Its elapsed time measures the suite as a whole.

### Hosted preview

The [version workflow](https://github.com/withinJoel/Bloop/actions/runs/49125882453) followed the PR #3 merge. [f3d373a](https://github.com/withinJoel/Bloop/commit/f3d373a) changed only `web/src/Version.json` to `2026.1213.13`. GitHub reported Vercel success for both commits. Run 71 covers the merge before that bump.

On 13 December Codex read the [home page](https://bloop-flame.vercel.app/), [join page](https://bloop-flame.vercel.app/join) and [health endpoint](https://bloop-flame.vercel.app/api/health). All returned HTTP 200 with `Cache-Control: no-store`. The main asset `main-DXbcuupb.js` contained the matching version and health reported `ok`. These checks establish shell availability and Redis health. See the [subsequent device observations](#release-evidence-checked-on-14-december) for admission and transfer progress.

### Focused Windows checks

**13 December 2026 · Recovery verified on Windows.** The maintainer built the patched app with Vite 8.4.2 (110 modules in 7.08 seconds). All three [recovery scenarios](../tests/e2e/Recovery.spec.js) passed with one worker in 1.9 minutes. Two rebuilds took 43.7 seconds, corrupt prefix took 27.4 seconds and revoked peer took 24.0 seconds.

The maintainer also ran [PeerConnection.test.js](../tests/unit/PeerConnection.test.js) and [TransferPair.test.js](../tests/unit/TransferPair.test.js) on Windows. **All 37 tests passed** in 2.68 seconds with no failures or skips. A filtered rerun confirmed both new regressions in 222 ms. Early control messages reached listeners once and in order, and closing the control channel before an acknowledgement preserved recovery state. These two cases are included in the 37.

### Full suites before the recovery patch

The Windows transcripts identify neither a commit nor a Node version. The focused rerun above is recorded separately from these full suites.

| Source | Lint and formatting | Unit and integration | Playwright |
| --- | --- | --- | --- |
| Maintainer’s Windows output | Passed both | 156 passed, 0 failed, 2 skipped | 39 passed, 1 failed, 1 skipped in 11.5 min |
| [GitHub Actions on d30aa8d](https://github.com/withinJoel/Bloop/actions/runs/49120658443/job/151101063958) | Passed both and built | 156 passed, 0 failed, 2 skipped | 38 passed, 3 failed in 11.9 min |

Windows passed the avatar, Help, corrupt-prefix and revoked-peer cases. Chromium–WebKit was skipped locally. Both environments skipped the live WebSocket and two-client Redis tests.

The Windows two-rebuild case observed one resume instead of two after 40 seconds. Closing the guest then rejected the outstanding download wait. CI also timed out on the corrupt-prefix assertion and on opening Options for revocation. These results predate the [connection](../web/src/session/PeerConnection.js) and [acknowledgement](../web/src/transfer/TransferPair.js) changes. The logs establish symptoms, not the precise order of network events. The [focused checks](TestGuide.md#recovery-after-channel-startup) cover the patch.

## What ran on 13 December

### Earlier baseline

[GitHub Actions run 52](https://github.com/withinJoel/Bloop/actions/runs/49113938412/job/151079809285) succeeded on [d12dab8](https://github.com/withinJoel/Bloop/commit/d12dab8cf30bb664b7180e6c5769fc48573d56510196bb3975c04aa0caa865c8) with Node 24.22.3 on Linux. The next commit, [d76ce0b](https://github.com/withinJoel/Bloop/commit/d76ce0bdd6e2701e62de789a474eca22cd0e314fce473e15f4f84e64bf155df7), changed only `web/src/Version.json`. The counts belong to the earlier revision.

| Check | Observed result | Scope |
| --- | --- | --- |
| Lint, formatting and build | Passed | Includes the two files flagged in the earlier Windows run |
| Unit and integration | 156 passed, 0 failed, 2 skipped | Live WebSocket delivery and two independent Redis clients were skipped |
| Playwright | 38 passed in 9.7 minutes | Local app with isolated browser contexts, including [Firefox and WebKit connection cases](../tests/e2e/Connection.spec.js) |

The [regression additions](https://github.com/withinJoel/Bloop/commit/05f865da93e75215629208b823adb402a7c6423097c6a1f6500a579c589d6be3) preceded this run. See [later phone and deployment results](#release-evidence-checked-on-14-december). This baseline did not compare networks or usability.

## Lifecycle

| Stage | Work and evidence |
| --- | --- |
| Understand | Steps 01–02 established the repository rules, documented the challenge and compared four existing tools. Bloop focused on keeping a file handoff and the follow-on conversation in one sender-controlled session. The user confirmed the repository setup. [Requirements](Requirements.md) · [Step 02 commit](https://github.com/withinJoel/Bloop/commit/6cfe619943afc1da7b85c705c24f634715669c35869dd86284156d2df5383a73) |
| Plan | Steps 03–04 separated expiring signalling from the WebRTC content path, designed admission and recovery, and prototyped the violet, responsive interface and permission states. [Architecture](Architecture.md) · [Threat model](ThreatModel.md) · [Design](Design.md) · [Architecture commit](https://github.com/withinJoel/Bloop/commit/566f478cfeba59768bc5111bcfae5ddf992ff3ac1f380e73a39bbda984e547dc) |
| Build | Steps 05–14 added the browser app, admission, WebRTC, streaming, QR invites, recovery, messages, calls and location. The receiver uses normal browser downloads after accepting. Large files can stream with bounded buffers and a final integrity check. Recovery is opt-in and stored on the receiver. [Streaming commit](https://github.com/withinJoel/Bloop/commit/e8a3ca44b7da984511ed6b3dcd3a9b5808dccb5eb72e3f0a2301164e0de461c9) · [Recovery commit](https://github.com/withinJoel/Bloop/commit/2c174d1d7550667618a9766b071f2013fc222ad1dfca755cdbac94ee8d94c0fe) · [Calls commit](https://github.com/withinJoel/Bloop/commit/8a370e7b92f16f13e5879abbf1b8b6323629f343690f440d791de823aeefe0c2) |
| Test | Steps 15–16 prepared unit, integration and browser cases, synthetic file fixtures, and a manual plan for real browsers, restrictive networks, recovery, performance and accessibility. Fake media and simulated location are identified in the guide. See the [reported results](#earlier-maintainer-reports) for failures and skips. [Test guide](TestGuide.md) · [Functional test commit](https://github.com/withinJoel/Bloop/commit/0c33b49fb4674b2900439566d1cb30a8413180a6316f9d833655900da71243b9) · [Performance verification commit](https://github.com/withinJoel/Bloop/commit/24a0bb057012818b3f218ee6c6903ae9d982e5481f28787c8b04613f4ab5c317) |
| Review | Step 17 reviewed source, dependency metadata and reachable Git history. Fixes include immediate local isolation when blocking, enforced recovery deadlines, a separate location grant, media teardown and bounded input and queues. See the [PR history](#pull-request-history) for subsequent work. [Security review](../SECURITY.md#step-17-review--12-december-2026) · [Review commit](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89) |
| Document | Step 18 updated setup, testing, browser limits, security, the changelog and this pack. The [README walkthrough](../README.md#try-a-protected-handoff) now includes local Chromium captures with sample data. [Step 18 commit](https://github.com/withinJoel/Bloop/commit/38cbaed84f370873e2f780afd697dc5579b62636e75c95198665bf319f5462c5) · [README](../README.md) · [Changelog](../CHANGELOG.md) · [Dated log](DevelopmentLog.md#2026-12-12--step-18) |
| Ship | Step 19 prepared [deployment settings](https://github.com/withinJoel/Bloop/commit/40f4a3b7b177e9e08a7a36786845d2136697024d37a908350f3afd69eda98e95) and [hosted smoke checks](Deployment.md). [Deployment and device results](#release-evidence-checked-on-14-december) cover the live build, file sharing, calls and expired invitations. |
| Automate | [Step 20](https://github.com/withinJoel/Bloop/commit/444ab3b0e0c68bace490f761d0a3ecfbec150ef367bc57e03c4fb2eeaf071338) added [CI](../.github/workflows/ci.yml) and the [verification skill](../.agents/skills/verify-bloop/SKILL.md). [CI run 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) failed during checkout of `98086e4` with a missing remote ref. All project checks were skipped. The separate [version workflow](../.github/workflows/Version.yml) succeeded for that push. [Run 52](#what-ran-on-13-december) completed all CI steps after the checkout change. |

## Model and effort record

The [Codex activity report](CodexActivity.md) covers 34 local chats through 16 December, including 1,491 model requests. It lists timestamps, effort, token counts and tool use. Full transcripts stay private.

The [feature index](ModelUsage.md) covers the original steps and follow-ups. The [development log](DevelopmentLog.md) preserves the dated record.

On 13 December Codex compared the original step prompts with the Codex desktop thread list. The table reports thread settings. A thread’s current setting cannot certify the backend used for every earlier turn. The prompt and setting agree for Step 04. Step 17 has two different records, retained below.

| Steps | Recorded selection |
| --- | --- |
| 01, 20, 21 | GPT-6 Luna / Low |
| 02, 05, 12, 18, 19 | GPT-6.2 Sol / Medium |
| 03, 07, 09, 11 | GPT-6.2 Astra / High |
| 04 | GPT-6.1 Terra / Medium · original design prompt and thread metadata · [design commit](https://github.com/withinJoel/Bloop/commit/538a368) |
| 06, 14, 16 | GPT-6.1 Terra / Medium |
| 08, 10, 13, 15 | GPT-6.2 Sol / High |
| 17 | Prompt requested GPT-6.2 Astra / Extra High. Local request records show GPT-6.3 Astra and the turn context records High. |
| Step 10 download revisions | GPT-6.2 Sol / High in the sharing-links thread |
| Release preparation, Step 29, additional tests, submission evidence, Help and this recovery patch | GPT-6.3 Astra / Medium in the corresponding threads |

### Effort and outcomes

Elapsed times come from completed Codex turn durations, rounded to seconds. They include tool work. The tasks differ, so these observations cannot rank models by speed, price or accuracy.

| Work | Recorded time | Why the effort fit or where it was wasted |
| --- | ---: | --- |
| Step 20 · Luna / Low | 212 s | Existing npm scripts defined the workflow. The later checkout failure shows why a real Actions run mattered even for a small configuration change. |
| Step 04 · Terra / Medium | 38 s + 166 s | The prototype had fixed design constraints. The first turn stopped over missing reports despite existing prerequisites. Clarifying the repository rule removed that avoidable round trip. |
| Step 15 · Sol / High | 587 s | The test harness had to isolate recipients and distinguish slow, paused and disconnected transfers. Separate browser contexts and hash comparisons made these outcomes observable. |
| Step 17 · disputed setting above | 929 s | The review traced permission changes across the server, browser and media teardown. The [findings](../SECURITY.md) identify the affected code and fixes. The record cannot establish a benefit from Extra High. |
| Step 29 · Astra / Medium | 269 s | A failure snapshot and two workflow logs narrowed the task. A targeted interaction change produced ten consecutive avatar passes without rewriting profile persistence. |

The Help thread spent 279 s on a standalone guide and another 269 s placing scenes under individual answers after clarification. Agreeing on placement before animating would have reduced rework. These are observed iterations, not an estimate of token savings.

### Original exchanges

Short verbatim excerpts from Codex desktop conversations, selected on 13 December. The linked changes are independently inspectable. The quotes are transcribed here so readers need no access to private chats.

| Maintainer prompt | Codex response | What changed |
| --- | --- | --- |
| “Execute only Step 04: Design the Bloop experience.” | “Step 04 is blocked by pending verification for Step 02” | Codex confused missing test reports with missing work. After the maintainer asked it to check the files, Codex replied “Step 04 is ready for your review.” See [prerequisite rules](../AGENTS.md) and [preview](DesignPreview/). |
| “if possible allow streaming directly of the download because i am concerned about huge files” | “Bloop now tries to stream files **64 MiB and larger directly to the browser’s download manager**.” | The maintainer chose browser-managed downloads. Codex added [streaming and a staging fallback](https://github.com/withinJoel/Bloop/commit/e8a3ca4). Staging every file would require a full temporary copy. |
| “more tests dude i dont need any issues dude please add more tests” | “Added **29 more automated tests**, bringing the total additions across both rounds to **38 tests**.” | Codex added [coverage](https://github.com/withinJoel/Bloop/commit/05f865d) for media, location, messaging, profile recovery and invitations after nine transfer and session cases. Counts here describe additions, not run results. |
| “below every single faq drop down i need a different animation” | “**All 24 FAQ dropdowns have their own unique Jane animation**, directly beneath the answer.” | The [first guide](https://github.com/withinJoel/Bloop/commit/360d91a) missed the intended placement. Codex [moved the scenes](https://github.com/withinJoel/Bloop/commit/a8d0614) and later [expanded to 49 answers](https://github.com/withinJoel/Bloop/commit/d30aa8d). The Windows run passed the scene and reduced-motion cases. |

### Pull request history

For PR #6 the [review request](https://github.com/withinJoel/Bloop/pull/6#issuecomment-7700791959) received a [Git ref error](https://github.com/withinJoel/Bloop/pull/6#issuecomment-7700812677). Checking both the timeline and submitted reviews with [check-bloop-evidence](../.agents/skills/check-bloop-evidence/SKILL.md) distinguished that failure from the [workspace self-review](https://github.com/withinJoel/Bloop/pull/6#pullrequestreview-6331821580). No successful GitHub Codex review is claimed.

On 14 December, [check-bloop-evidence](../.agents/skills/check-bloop-evidence/SKILL.md) guided a check of the review submissions and timelines for PRs #1–5. They contained deployment comments and no submitted reviews or Codex review responses. The same check caught a walkthrough error. [Download in the shared list](../web/src/transfer/TransferPanel.js#L285) already accepts the file. A separate incoming offer requires its own acceptance.

On 13 December the maintainer merged [PR #1](https://github.com/withinJoel/Bloop/pull/1) for the handoff and evidence (`10486c4`) and [PR #2](https://github.com/withinJoel/Bloop/pull/2) for Help (`d0b764d`) into main. GitHub confirms both merges. The review records contain no submitted reviews or inline review threads. Codex performed the Step 17 review in the workspace. [PR #3](https://github.com/withinJoel/Bloop/pull/3) merged the recovery patch as `1a2ef11`. GitHub listed no submitted reviews for this PR. The [two CI jobs](#merged-recovery-fix) provide automated verification.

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

The failure surfaced when Windows observed only one of two expected resumes and CI timed out in three scenarios. With those logs available, the follow-up used Astra / Medium. Codex changed [channel startup](../web/src/session/PeerConnection.js) and [acknowledgement handling](../web/src/transfer/TransferPair.js). The [focused Windows checks](#focused-windows-checks) isolated the fixes before the full suite passed on the merge.

### What can still happen after a user blocks someone?

Step 17 requested Astra / Extra High for a review across the browser, transport and server. Waiting for a server response could leave local activity running. The [review and fixes](../SECURITY.md#step-17-review--12-december-2026) covered immediate local isolation, recovery deadlines and media teardown. The [remediation commit](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89) records a workspace review. There is no independent PR review claimed here.

### Did the avatar fail to save?

The original browser test failed **before** it checked persistence. The failure snapshot showed a closed dialog after a forced click during expansion. Codex used that evidence to [replace the forced interaction and strengthen the reload checks](https://github.com/withinJoel/Bloop/commit/14b434ede030a209c6a702b4db4e95ee51230657fcef90a7786bc770caa75d71). The maintainer reported ten consecutive focused passes. The [full browser suite](#what-ran-on-13-december) subsequently passed in CI. The animation timing remains a likely explanation.

### Why did checkout fail when versioning succeeded?

Codex compared [failed CI](https://github.com/withinJoel/Bloop/actions/runs/49105882945) with the [successful version job](https://github.com/withinJoel/Bloop/actions/runs/49105882990) on the same push. The jobs used different checkout versions for a 64-character commit ID. The [fix](../.github/workflows/ci.yml) aligned checkout on v7 while retaining the triggering revision. The [verification skill](../.agents/skills/verify-bloop/SKILL.md) guided this evidence review, including separating the tested commit from the version bump and reporting skipped services. The GitHub connector supplied the run status and job log. Local reruns remain with the maintainer.

## Earlier maintainer reports

- The user confirmed Step 01 setup was complete. Individual command outputs were unavailable.
- On 11 December, the user reported HTTP 503 when creating a live link on the hosted preview. A separate read-only health request also returned 503 at the time. That walkthrough ended before any transfer. [Later device checks](#release-evidence-checked-on-14-december) confirmed receipt and opening of shared files.
- On 12 December at 15:19 GMT, the user ran `curl.exe -i https://bloop-flame.vercel.app/api/health`: HTTP 200, `{"status":"ok"}`. This shows the server started and Redis answered. It does not cover link creation, joining or transfer.
- The maintainer confirmed use of the browser’s download preferences. See the [device results](#release-evidence-checked-on-14-december) for subsequent testing.
- Earlier runs on 13 December are in the [development log](DevelopmentLog.md). The later Windows PowerShell 5.1 transcript shows Node **26.13.0**. The project targets Node **24.x**. The transcript does not identify a commit.
- Lint reported no errors. Prettier flagged `WakeLock.js` and `ShareThumbnails.js`. The build succeeded. `npm audit` reported zero vulnerabilities for that run.
- Unit and integration tests had **123 passes, 0 failures and 2 skips** out of 125. The live WebSocket flow and two-client Redis case were skipped.
- Playwright had **31 passes, 1 failure and 1 skip** out of 33. The avatar radio did not change state at [the original forced check](https://github.com/withinJoel/Bloop/blob/98086e45d1ad6511340df00fdf5639584af33194253a18a06ef9707a4567b3cb/tests/e2e/Shell.spec.js#L93), before persistence was checked. The Chromium–Firefox case passed and Chromium–WebKit was skipped. The failure snapshot showed a closed dialog after the forced click on Avatar 6. The revised test waits for the expanding picker to accept the click.
- Step 29 focused rerun on 13 December 2026 — the maintainer reported **10 of 10 passes** in 1.5 minutes with one worker. The avatar case also passed in the subsequent Windows suite and CI.

## Publication status

GitHub reported the [repository](https://github.com/withinJoel/Bloop) as public on 16 December 2026. It includes the [Apache 2.0 license](../LICENSE). Before submitting, check signed-out access to the final revision, the [live site](https://bloop-flame.vercel.app/) and the [walkthrough](Walkthrough.md). Use sample files and display names in future captures and remove active invitations, QR codes, credentials and personal data. [Security guidance](../SECURITY.md#publishing-evidence)

## Step 21 — submission

Use [FinalRelease.md](FinalRelease.md) for the remaining checks, public links and submission-day order. The demo below is a script, not a record of completed tests.

### 90-second demo story

Record two visible browser views with sample names and a harmless cover image. Identify the device and network setup accurately. Mask invite fragments, QR contents and passwords. This is a recording plan.

| Time | Action and narration |
| --- | --- |
| 0–10 s | Show the sample cover. “I want a client to see this draft while we’re both here. I want to decide who gets in and when the invitation stops working.” |
| 10–25 s | Choose **Send**, select the cover and enable approval and a password. Create the link. Keep the sender visible. |
| 25–42 s | Open the invitation in the other browser. Try the wrong password, then the correct one. Show the empty waiting view and the sender’s approval request side by side. |
| 42–62 s | Choose **Admit**. Have the recipient choose **Download** beside the file, then open the saved image. Explain why the sender can see a request without knowing the image opened. |
| 62–75 s | Stop the session and retry the old invitation. Show that the recipient still has the saved file. |
| 75–90 s | Show the [failed run](https://github.com/withinJoel/Bloop/actions/runs/49120658443/job/151101063958), [repair](https://github.com/withinJoel/Bloop/commit/801f6d3) and [rerun](https://github.com/withinJoel/Bloop/actions/runs/49125882432/job/151117411925). “I gave Codex the failing Windows run. We traced a startup race, buffered early messages and tested what happens when a transfer reconnects twice.” |

If the handoff fails, record the failure for debugging and repeat after fixing it. Keep any two-way **Connect** walkthrough separate so the footage never implies that a new room used the previous invitation.
