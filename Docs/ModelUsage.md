# Bloop model choices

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
| 17 · Security review | GPT-6.2 Astra / Extra High requested, GPT-6.3 Astra / High in thread | Traced revocation through server grants, browser state and media cleanup. Actual setting unresolved. |
| 18–19 · Documentation and deployment | GPT-6.2 Sol / Medium | Not recorded |
| 20 · CI and verification skill | GPT-6 Luna / Low | Existing scripts already defined the checks. |
| 21 · Submission checklist | GPT-6 Luna / Low | Not recorded |
| Later interface changes, wake lock and thumbnails | Not recorded | Not recorded |
| Release preparation, Help, extra tests and workflow hardening | GPT-6.3 Astra / Medium | Not recorded |
| Avatar test repair | GPT-6.3 Astra / Medium | The failure snapshot narrowed the problem to the interaction. |
| Recovery regression repair | GPT-6.3 Astra / Medium | Windows and CI logs narrowed the failing paths. |
| Release research and evidence review | GPT-6.3 Astra / High, user-reported | The maintainer selected High for the breadth of the review. |

The [dated log](DevelopmentLog.md) and [thread comparison](EvidencePack.md#model-and-effort-record) record selections. [Retrospective explanations](EvidencePack.md#effort-and-outcomes) describe task fit where available. The exact backend for each turn could not be verified.
