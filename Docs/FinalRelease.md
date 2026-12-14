# Bloop final release checklist

Keep the repository private until submission day. The maintainer controls visibility and authorizes submission. This file tracks preparation. Record actual results in the [evidence pack](EvidencePack.md) and [development log](DevelopmentLog.md).

To resume with Codex, ask “Read Docs/FinalRelease.md, check each item against the current repository, GitHub Actions and my latest results, then tell me what still blocks submission. Leave visibility to me and wait for my shipping-day request before entering anything.”

## Recorded verification

- [x] Checked the [PR #5 merge and subsequent version change](EvidencePack.md#release-evidence-checked-on-14-december). The 14 December hosted health response and private device captures are recorded separately.
- [x] Recorded the maintainer’s Windows lint, formatting, unit, integration and browser results alongside [CI on d30aa8d](EvidencePack.md#recorded-runs). The avatar and Help cases passed.
- [x] The maintainer built the patched app and passed all three [recovery browser tests](EvidencePack.md#recorded-runs) on Windows in 1.9 minutes.
- [x] All 37 peer connection and transfer unit tests passed on Windows. Both [recovery regressions](EvidencePack.md#recorded-runs) also passed in isolation.
- [x] Confirmed the maintainer merged PRs #1, #2 and [#3](https://github.com/withinJoel/Bloop/pull/3) into main.
- [x] Checked [runs 70 and 71](EvidencePack.md#merged-recovery-fix) and compared the merge with the version bump. Both jobs passed with two service skips each.
- [x] Matched the [hosted asset](EvidencePack.md#hosted-preview) to version `2026.1213.13` and received HTTP 200 from home, join and health. The device checks below remain open.

## 1. Prepare privately

- [ ] Check the [program page](https://www.geeksforgeeks.org/build-with-codex-access-code) and [submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform) now. Confirm eligibility and timing. [Requirements](Requirements.md) estimates 22 December 2026 from attendance on 22 November. The exact cutoff is unconfirmed. Submit early.
- [x] [CI run 52](https://github.com/withinJoel/Bloop/actions/runs/49113938412/job/151079809285) passed formatting on `d12dab8`, including WakeLock.js and ShareThumbnails.js.
- [x] Focused avatar test passed 10 consecutive runs with one worker on 13 December 2026.
- [ ] Manually choose a different second-row avatar with animations enabled, close the profile, reload and reopen it. Check the header, preview and selected radio. The original error context was saved outside test-results.
- [x] Investigated [CI run 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) and updated checkout, browser installation and the [verification skill](../.agents/skills/verify-bloop/SKILL.md). [Run 52](EvidencePack.md#what-ran-on-13-december) reached Playwright and passed. Recheck the submission revision separately.

## 2. Verify the release candidate

Use Windows CMD with Node 24.x. Run the first block and confirm the version before continuing. Save the commit ID with the results and record any local edits.

```cmd
cd /d D:\Projects\Bloop
git status -sb
git rev-parse HEAD
node -v
```

Use a clean checkout for the locked install. Run each check separately so a formatting failure cannot hide the other results.

```cmd
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
npm ci
npx --no-install playwright install chromium firefox webkit
npm run lint
npm run format:check
npm test
npm run build
npx --no-install playwright test
npm audit
```

- [ ] Record passes, failures, skips and audit findings. Investigate failures and rerun the full suite after fixes. A focused avatar rerun is available below.

```cmd
npx --no-install playwright test tests/e2e/Shell.spec.js -g "a visitor can change their avatar and it persists" --workers=1 --repeat-each=10 --output=trace-step29-avatar
```

- [ ] Verify the [CI job](https://github.com/withinJoel/Bloop/actions/workflows/ci.yml) ran through browser tests for the intended revision. Record its URL. If a version bump followed, compare the commits and identify which revision was deployed.

## 3. Prove the handoff

- [ ] Choose a tested live URL or runnable release. For a local release, follow the [README](../README.md) from a clean checkout and complete a transfer in two browser profiles. Include setup steps and limitations.
- [ ] For a hosted demo, check the [deployment runbook](Deployment.md) and open the [previously recorded deployment](https://bloop-flame.vercel.app/). Confirm the intended build. Create a password-protected link with approval on a laptop. Join from a phone on mobile data, then repeat on shared Wi-Fi.
- [ ] Try a wrong password, then the correct one. Confirm the recipient cannot see the list before approval. After approval check thumbnails, accept a sample file, open it and compare the saved content. Stop sharing and confirm the old invite no longer works.
- [ ] Test each additional claim used in the demo, including screen capture and stop, multiple recipients or interrupted transfer recovery. Record browser, device, network, file size and outcome. Mark untested cases explicitly. See the [test guide](TestGuide.md).
- [ ] Review the [README captures](../README.md#try-a-protected-handoff) and confirm the preview URL matches the intended deployment. If recording a demo, follow the [90-second outline](EvidencePack.md#90-second-demo-story). Hide live invites, QR codes, personal details and credentials.

### Device results sheet

Use sample data. Record the version shown in the profile, both OS and browser versions and the date. Keep one row per attempt, including failures. Begin with a small image. Use a larger fixture on unmetered networks only when both devices have enough storage. Keep timing and memory fields blank when unavailable.

| Setup | File size | Create / join | Hidden pending approval | Saved copy opens | Old link denied | First failure or limitation |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop and phone on shared Wi-Fi | | Pending | | | | |
| Laptop on Wi-Fi and phone on mobile data | | Pending | | | | |
| Larger file on unmetered networks | | Pending | | | | |

Time link creation from pressing **Create live link** to seeing the invite. Time the transfer from acceptance to browser download completion. Report the file size in bytes and elapsed seconds. Compare SHA-256 on both devices when available. Opening an image establishes readability only. For recovery, record the interruption, elapsed time to resumed progress and whether the transfer restarted from zero. For memory readings, record the tool, process and sampling period.

### Two-minute Codex walkthrough

1. **0–20 seconds** — Show the [problem](Requirements.md#problem), the sender’s approval decision and the [working rules](../AGENTS.md). Explain which decisions the maintainer kept.
2. **20–45 seconds** — Pair the [streaming request](EvidencePack.md#original-exchanges) with the [100 MiB test](../tests/e2e/Sharing.spec.js#L224). Explain why the slow receiver matters.
3. **45–85 seconds** — Show the [earlier failures](EvidencePack.md#full-suites-before-the-recovery-patch), the [recovery diff](https://github.com/withinJoel/Bloop/pull/3/files) and the two focused regression cases. Explain how the logs narrowed the work.
4. **85–105 seconds** — Compare [effort decisions](EvidencePack.md#effort-and-outcomes) for the test harness and CI setup. Acknowledge where the selection record is uncertain.
5. **105–120 seconds** — Show [merged CI](https://github.com/withinJoel/Bloop/actions/runs/49125882432/job/151117411925), name the two skipped checks and finish with the strongest verified device result available. Preview the edited recording for secrets and identifying details.

### Optional comparison with Weblink

Test the [sender-led handoff hypothesis](Requirements.md#existing-products) with five consenting volunteers and the same recipient, devices, network and sample file. Alternate which tool goes first. Start each attempt on the home screen with a fresh profile. Give the same prompt each time.

> Send me this sample cover. Check that I can open it. End the session and show me what happens when I try the original invitation again.

Start timing when the participant sees the prompt. Record seconds to opening the saved file and seconds to completing the whole task. Stop at five minutes and record unfinished tasks. Count requests for help and note the first point of confusion. After both attempts ask which experience they preferred and why. Avoid coaching unless asked.

Record one row per attempt privately using this header. Exclude invites, passwords and personal identifiers.

```csv
participantCode,tool,order,browser,network,openSeconds,finishSeconds,completed,oldInviteDenied,helpRequests,firstObstacle
```

Report completions out of attempts, failures and median times for completed tasks with their sample sizes. Label any conclusions as observations from this small study. If the other tool wins, include that result and what it changes about Bloop’s priorities.

## Review and automation evidence

- [ ] For a GitHub Codex review, verify that [code review is enabled](https://learn.chatgpt.com/docs/third-party/github) and covered by the existing allowance. Request `@codex review` on the open PR. Save the actual response and link each confirmed finding to its fix and repeat check. If it finds nothing, keep that outcome. A workspace self-review and a bot request are separate evidence.
- [x] [Run 77](https://github.com/withinJoel/Bloop/actions/runs/49128833533/job/151126953830) shows push automation including the local health test. The [version workflow](https://github.com/withinJoel/Bloop/actions/runs/49128833536) ran separately.
- Optional [scheduled check](https://learn.chatgpt.com/docs/automations?surface=app) if authorized and covered by existing allowances. Once daily through submission, read the latest main CI conclusion and its tested commit, compare any version bump, and make one request to the hosted health URL. Flag failures, unknowns or a stale run. Keep the run link and date, stop at submission and avoid writing to GitHub or creating sessions. A local task needs the computer and app running. No scheduled run is claimed.

## 4. Submission day

- [ ] While still private, review tracked files, history, author metadata, workflow logs and media using the [publication guidance](../SECURITY.md#publishing-evidence). Resolve any sensitive disclosures before changing visibility. Confirm the latest evidence and README are on GitHub.
- [ ] Recheck the form and prepare registration details privately. Confirm the final app or release works without your signed-in session.
- [ ] When ready to submit, the maintainer makes the repository public. Update time-sensitive visibility wording in the evidence pack and verify the published revision.
- [ ] In a signed-out window, open the [repository](https://github.com/withinJoel/Bloop), [evidence pack](https://github.com/withinJoel/Bloop/blob/main/Docs/EvidencePack.md) and chosen app or release URL. Confirm the source, history, tests and AGENTS.md are visible and links work.
- [ ] When the maintainer says they are shipping today, open the form from the [official challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code). The 14 December visit required Google sign-in. Leave sign-in to the maintainer. Check that responses are open and compare the current fields with [Requirements](Requirements.md).
- [ ] Ask privately for missing answers, including the response and registration emails, name, attendance date and preferred project title. Confirm the intended account, details and three verified URLs before entering them. Keep personal details out of Git.
- [ ] Show the completed form to the maintainer. With their final approval, submit once on their behalf. Verify the confirmation and save it privately. If the result is ambiguous, check the response status before any retry.
