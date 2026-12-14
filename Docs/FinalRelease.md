# Bloop final release checklist

Keep the repository private until submission day. The maintainer controls visibility and authorizes submission. This file tracks preparation. Record actual results in the [evidence pack](EvidencePack.md) and [development log](DevelopmentLog.md).

To resume with Codex, ask “Read Docs/FinalRelease.md, check each item against the current repository, GitHub Actions and my latest results, then tell me what still blocks submission. Leave visibility to me and wait for my shipping-day request before entering anything.”

## Recorded verification

- [x] **Deployed** · The [live site](https://bloop-flame.vercel.app/) served `2026.1214.2` on 14 December 2026. Health returned `ok`.
- [x] **Real devices** · The maintainer confirmed shared files opened, voice and video calls worked and expired invitations were rejected. [Device evidence](EvidencePack.md#release-evidence-checked-on-14-december)
- [x] **CI** · [Run 82](https://github.com/withinJoel/Bloop/actions/runs/49308817212/job/151720494574) passed 161 unit and integration tests and all 41 browser tests. Two optional service checks skipped. Only the version file changed between tested commit `301d25e` and `17b63c1`.

### Earlier checks

- [x] Checked the [PR #5 merge and subsequent version change](EvidencePack.md#release-evidence-checked-on-14-december). The 14 December hosted health response and [device screenshots](Walkthrough.md) are recorded separately.
- [x] Recorded the maintainer’s Windows lint, formatting, unit, integration and browser results alongside [CI on d30aa8d](EvidencePack.md#recorded-runs). The avatar and Help cases passed.
- [x] The maintainer built the patched app and passed all three [recovery browser tests](EvidencePack.md#recorded-runs) on Windows in 1.9 minutes.
- [x] All 37 peer connection and transfer unit tests passed on Windows. Both [recovery regressions](EvidencePack.md#recorded-runs) also passed in isolation.
- [x] Confirmed the maintainer merged PRs #1, #2 and [#3](https://github.com/withinJoel/Bloop/pull/3) into main.
- [x] Checked [runs 70 and 71](EvidencePack.md#merged-recovery-fix) and compared the merge with the version bump. Both jobs passed with two service skips each.
- [x] Matched the [hosted asset](EvidencePack.md#hosted-preview) to version `2026.1213.13` and received HTTP 200 from home, join and health.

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

- [ ] If the submission revision changes, compare it with the tested commit above and record the CI job and served version for that revision.

## 3. Additional demo checks

- [x] Confirm the [live deployment](https://bloop-flame.vercel.app/) and desktop-to-phone transfer. The recipient opened the saved file.
- [x] Confirm an expired invitation denies access.
- [ ] For a password-protected demo, try an incorrect password and then the correct one. Confirm the file list stays hidden until approval.
- [ ] For immediate revocation, choose **Stop session** before expiry and retry the invitation. This checks the sender’s action separately from automatic expiry.
- [ ] Test each additional claim used in the demo, including screen capture and stop, multiple recipients or interrupted transfer recovery. Record browser, device, network, file size and outcome. Mark untested cases explicitly. See the [test guide](TestGuide.md).
- [ ] Review the [original screenshot guide](Walkthrough.md) before making the repository public. Review the [README captures](../README.md#try-a-protected-handoff) and confirm the preview URL matches the intended deployment. If recording a demo, follow the [90-second outline](EvidencePack.md#90-second-demo-story). Hide live invites, QR codes, personal details and credentials.

### Device results sheet

The [completed device checks](EvidencePack.md#release-evidence-checked-on-14-december) establish the basic handoff. Use this sheet only for additional network or file-size claims. Record the date, app version, OS and browser versions for each attempt. Use sample data.

| Additional scenario | What to record |
| --- | --- |
| Both devices on shared Wi-Fi | File size, transfer outcome and any connection issue |
| Laptop on Wi-Fi and phone on mobile data | Same details with the two networks identified |
| Larger file on an unmetered connection | File size, available space and saved file comparison |

Time link creation from pressing **Create live link** to seeing the invite. Time the transfer from acceptance to browser download completion. Report the file size in bytes and elapsed seconds. Compare SHA-256 on both devices when available. Opening an image establishes readability only. For recovery, record the interruption, elapsed time to resumed progress and whether the transfer restarted from zero. For memory readings, record the tool, process and sampling period.

### Two-minute Codex walkthrough

1. **0–20 seconds** — Show the [problem](Requirements.md#problem), the sender’s approval decision and the [working rules](../AGENTS.md). Explain which decisions the maintainer kept.
2. **20–45 seconds** — Pair the [streaming request](EvidencePack.md#original-exchanges) with the [100 MiB test](../tests/e2e/Sharing.spec.js#L228). Explain why the slow receiver matters.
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

Before showing either tool, ask “When did you last share a file that you wanted to stop sharing later? What happened?” Accept “never”. This checks whether the problem matters before testing how easily people can complete the task.

After each attempt ask “What can the recipient still open now?” Record whether they distinguish a saved copy from a fresh download. If a participant mistakes a network failure for revoked access, mark the result inconclusive and retry on a working connection.

For the most frequent obstacle, record the number affected, the observed behavior, a link to the change and the outcome when volunteers repeat the task. Keep first attempts separate from retests. Publish only anonymous totals with consent. No volunteer trials have been reported yet.

## Review and automation evidence

- [ ] [PR #6's review request failed](https://github.com/withinJoel/Bloop/pull/6#issuecomment-7700812677). On the next open PR, check that [review is enabled](https://learn.chatgpt.com/docs/third-party/github) and covered by the existing allowance. Ask `@codex review` to check whether the forwarded invitation case could pass on a network failure or invalid original link. Link the response and any fixes and reruns. If the integration fails again, preserve the error.
- [x] [Run 77](https://github.com/withinJoel/Bloop/actions/runs/49128833533/job/151126953830) shows push automation including the local health test. The [version workflow](https://github.com/withinJoel/Bloop/actions/runs/49128833536) ran separately.
- [x] Scheduled a device-only Codex check at 09:00 India time daily through 5 January 2027 inclusive. It compares the latest main push CI job with the main revision and checks hosted health once. Keep the device and app available. [Baseline](EvidencePack.md#main-and-hosted-health-baseline)
- [ ] After the first scheduled execution, record the date, run link, tested revision, skips and health result separately from the baseline. Record a missed or failed run accurately.

## 4. Submission day

- [ ] While still private, review tracked files, history, author metadata, workflow logs and media using the [publication guidance](../SECURITY.md#publishing-evidence). Resolve any sensitive disclosures before changing visibility. Confirm the latest evidence and README are on GitHub.
- [ ] Recheck the form and prepare registration details privately. Confirm the final app or release works without your signed-in session.
- [ ] When ready to submit, the maintainer makes the repository public. Update time-sensitive visibility wording in the evidence pack and verify the published revision.
- [ ] In a signed-out window, open the [repository](https://github.com/withinJoel/Bloop), [evidence pack](https://github.com/withinJoel/Bloop/blob/main/Docs/EvidencePack.md) and chosen app or release URL. Confirm the source, history, tests and AGENTS.md are visible and links work.
- [ ] When the maintainer says they are shipping today, open the form from the [official challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code). The 14 December visit required Google sign-in. Leave sign-in to the maintainer. Check that responses are open and compare the current fields with [Requirements](Requirements.md).
- [ ] Ask privately for missing answers, including the response and registration emails, name, attendance date and preferred project title. Confirm the intended account, details and three verified URLs before entering them. Keep personal details out of Git.
- [ ] Show the completed form to the maintainer. With their final approval, submit once on their behalf. Verify the confirmation and save it privately. If the result is ambiguous, check the response status before any retry.
