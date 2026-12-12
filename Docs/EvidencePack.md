# Bloop contest evidence

Updated 12 December 2026. This pack follows the eight stages in the [contest requirements](Requirements.md) and uses the [dated development log](DevelopmentLog.md) for session notes and verification status. GitHub identified the repository as private on this date. The commit and Actions links require repository access.

## Lifecycle

| Stage | Work and evidence |
| --- | --- |
| Understand | Steps 01–02 established the repository rules, documented the challenge and compared four existing tools. Bloop focused on keeping a file handoff and the follow-on conversation in one sender-controlled session. The user confirmed the repository setup. [Requirements](Requirements.md) · [Step 02 commit](https://github.com/withinJoel/Bloop/commit/6cfe619943afc1da7b85c705c24f634715669c35869dd86284156d2df5383a73) |
| Plan | Steps 03–04 separated expiring signalling from the WebRTC content path, designed admission and recovery, and prototyped the violet, responsive interface and permission states. [Architecture](Architecture.md) · [Threat model](ThreatModel.md) · [Design](Design.md) · [Architecture commit](https://github.com/withinJoel/Bloop/commit/566f478cfeba59768bc5111bcfae5ddf992ff3ac1f380e73a39bbda984e547dc) |
| Build | Steps 05–14 added the browser app, admission, WebRTC, streaming, QR invites, recovery, messages, calls and location. The receiver uses normal browser downloads after accepting. Large files can stream with bounded buffers and a final integrity check. Recovery is opt-in and stored on the receiver. [Streaming commit](https://github.com/withinJoel/Bloop/commit/e8a3ca44b7da984511ed6b3dcd3a9b5808dccb5eb72e3f0a2301164e0de461c9) · [Recovery commit](https://github.com/withinJoel/Bloop/commit/2c174d1d7550667618a9766b071f2013fc222ad1dfca755cdbac94ee8d94c0fe) · [Calls commit](https://github.com/withinJoel/Bloop/commit/8a370e7b92f16f13e5879abbf1b8b6323629f343690f440d791de823aeefe0c2) |
| Test | Steps 15–16 prepared unit, integration and browser cases, synthetic file fixtures, and a manual plan for real browsers, restrictive networks, recovery, performance and accessibility. Fake media and simulated location are identified in the guide. User results are pending. [Test guide](TestGuide.md) · [Functional test commit](https://github.com/withinJoel/Bloop/commit/0c33b49fb4674b2900439566d1cb30a8413180a6316f9d833655900da71243b9) · [Performance verification commit](https://github.com/withinJoel/Bloop/commit/24a0bb057012818b3f218ee6c6903ae9d982e5481f28787c8b04613f4ab5c317) |
| Review | Step 17 reviewed source, dependency metadata and reachable Git history. Fixes include immediate local isolation when blocking, enforced recovery deadlines, a separate location grant, media teardown and bounded input and queues. Regression results are pending. The GitHub PR search returned no results and there is no PR review link. [Security review](../SECURITY.md#step-17-review--12-december-2026) · [Review commit](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89) |
| Document | Step 18 updated setup, testing, browser limits, security, the changelog and this pack. README screenshot placeholders await approved captures. The Step 18 commit link awaits the maintainer's commit and push. [README](../README.md) · [Changelog](../CHANGELOG.md) · [Dated log](DevelopmentLog.md#2026-12-12--step-18) |
| Ship | The maintainer reports an existing Vercel deployment. The previously recorded domain was [bloop-flame.vercel.app](https://bloop-flame.vercel.app/). An earlier create attempt returned 503, and Step 19 could not reach the domain to retest it. Step 19 prepared the repository settings and hosted smoke checks. Hosted results, public repository authorization, and a demo recording remain pending. [Deployment runbook](Deployment.md) |
| Automate | The existing push workflow updates the displayed version. GitHub returned a successful version-bump run for the Step 17 push. Step 20 adds push and pull-request verification CI and a reusable repository skill. The first CI result and Step 20 commit/workflow links are pending; no result is claimed. [Version workflow](../.github/workflows/Version.yml) · [CI workflow](../.github/workflows/ci.yml) · [Codex skill](../.agents/skills/verify-bloop/SKILL.md) · [Earlier version-bump run](https://github.com/withinJoel/Bloop/actions/runs/48939030009) |

## Model and effort record

These are choices recorded in the development log or specified by the user. Exact runtime variants and effort could not be independently verified. Step 04 has a blueprint assignment and no verified selection in its log entry.

| Steps | Recorded selection |
| --- | --- |
| 01 | GPT-6 Luna / Low |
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

## What the user reported

- The user confirmed Step 01 setup was complete. Individual command outputs were unavailable.
- On 11 December, the user reported HTTP 503 when creating a live link on the hosted preview. A separate read-only health request also returned 503 at the time. The device walkthrough ended before any transfer, and a successful hosted retest has yet to be reported.
- The browser's default download location was confirmed as intended behavior. This was a product decision. Node 24 suite results, real-device and separate-network results, browser and accessibility measurements, and registry audit results remain pending. Earlier Codex-side tooling checks are recorded separately in the [development log](DevelopmentLog.md).

## Publication status

Repository access, approved screenshots, a usable live URL or runnable release, and reported verification results still need confirmation. Review existing Git metadata and history before any visibility change. Use sample files and display names in captures and remove live links, QR codes, credentials, private names and personal content. [Security guidance](../SECURITY.md#publishing-evidence)
