# Bloop model choices

The [blueprint](../Blueprint.html) records planned selections. The [Codex activity report](CodexActivity.md) adds local request and turn records from 16 December. The table below preserves the earlier feature mapping. Some later changes still lack a direct link to a turn or a documented reason for the selection.

## What the results tell us

These are retrospective observations. They do not reconstruct missing decisions.

- **High for broad failure analysis.** Step 15 had to distinguish a slow receiver from a disconnected one. The [streaming test](../tests/e2e/Sharing.spec.js#L228) deliberately slows one transfer and checks saved bytes. A progress indicator alone could hide corruption.
- **Medium once the problem narrowed.** After the Windows and CI failures, the [recovery repair](EvidencePack.md#when-is-a-partial-download-safe-to-resume) targeted startup ordering and checkpoint retention. Two regression cases let the maintainer check that narrower change.
- **Low for existing scripts.** Step 20 connected commands that already existed. [Run 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) failed before any tests started. A real checkout on Actions was essential to evaluating the result.

For future entries, record the selected model, effort and reason before starting. Afterward, link the result and note any change of approach. Distinguish a requested setting from one actually visible in the session.

## Selection record

| Feature or task | Recorded model and effort | Reason for the choice, where documented |
| --- | --- | --- |
| 01 · Repository setup | GPT-6 Luna / Low | Not recorded |
| 02 · Problem and contest research | GPT-6.2 Sol / Medium | Not recorded |
| 03 · Architecture and security plan | GPT-6.2 Astra / High | Not recorded |
| 04 · Experience prototype | GPT-6.1 Terra / Medium | The brief fixed the layout and design constraints. |
| 05 · Application setup | GPT-6.2 Sol / Medium | Not recorded |
| 06 · Onboarding, profile and themes | GPT-6.1 Terra / Medium | Not recorded |
| 07 · Admission and authorization | GPT-6.2 Astra / High | Not recorded |
| 08 · WebRTC connections | GPT-6.2 Sol / High | Not recorded |
| 09 · File streaming | GPT-6.2 Astra / High | Reads, network queues and browser writes had to stay bounded together. |
| 10 · Invitations, QR, recipients and download changes | GPT-6.2 Sol / High | Not recorded |
| 11 · Recovery and pacing | GPT-6.2 Astra / High | A restart must check retained bytes and current access together. |
| 12 · Messages, requests and clipboard | GPT-6.2 Sol / Medium | Not recorded |
| 13 · Calls and screen sharing | GPT-6.2 Sol / High | Not recorded |
| 14 · Location and responsive layouts | GPT-6.1 Terra / Medium | Not recorded |
| 15 · Failure tests | GPT-6.2 Sol / High | The tests had to separate slow, paused and disconnected recipients. |
| 16 · Performance and visual checks | GPT-6.1 Terra / Medium | Not recorded |
| 17 · Security review | GPT-6.2 Astra / Extra High requested, GPT-6.3 Astra / High recorded in session | Traced revocation through server grants, browser state and media cleanup. |
| 18–19 · Documentation and deployment | GPT-6.2 Sol / Medium | Not recorded |
| 20 · CI and verification skill | GPT-6 Luna / Low | Existing scripts already defined the checks. |
| 21 · Submission checklist | GPT-6 Luna / Low | Not recorded |
| Later interface changes, wake lock and thumbnails | Not recorded | Not recorded |
| Release preparation, Help, extra tests and workflow hardening | GPT-6.3 Astra / Medium | Not recorded |
| Avatar test repair | GPT-6.3 Astra / Medium | The failure snapshot narrowed the problem to the interaction. |
| Recovery regression repair | GPT-6.3 Astra / Medium | Windows and CI logs narrowed the failing paths. |
| Release research and evidence review | GPT-6.3 Astra / High, user-reported | The maintainer selected High for the breadth of the review. |
| Hackathon review follow-up | GPT-6 family, variant and effort unavailable | No separate model choice recorded for this follow-up. |

The [dated log](DevelopmentLog.md) and [thread comparison](EvidencePack.md#model-and-effort-record) record selections. [Retrospective explanations](EvidencePack.md#effort-and-outcomes) describe task fit where available. The exact backend for each turn could not be verified.
