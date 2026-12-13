# Bloop final release checklist

Keep the repository private until submission day. The maintainer controls visibility and submits the form. This file tracks preparation. Record actual results in the [evidence pack](EvidencePack.md) and [development log](DevelopmentLog.md).

To resume with Codex, ask “Read Docs/FinalRelease.md, check each item against the current repository, GitHub Actions and my latest results, then tell me what still blocks submission. Leave visibility and submission to me.”

## Recorded verification

- [x] Recorded the maintainer’s Windows lint, formatting, unit, integration and browser results alongside [CI on d30aa8d](EvidencePack.md#recorded-runs). The avatar and Help cases passed.
- [x] The maintainer built the patched app and passed all three [recovery browser tests](EvidencePack.md#recorded-runs) on Windows in 1.9 minutes.
- [x] All 37 peer connection and transfer unit tests passed on Windows. Both [recovery regressions](EvidencePack.md#recorded-runs) also passed in isolation.
- [x] Confirmed the maintainer merged [PR #1 and PR #2](EvidencePack.md#pull-request-history) into main.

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

### Optional comparison with Weblink

Test the [shorter sender-led flow hypothesis](Requirements.md#existing-products) with five consenting volunteers and the same recipient, devices, network and sample file. Alternate which tool goes first. Start each attempt on the home screen with a fresh profile. Give the same prompt each time.

> Send me this sample cover. Check that I can open it. End the session and show me what happens when I try the original invitation again.

Start timing when the participant sees the prompt. Record seconds to opening the saved file and seconds to completing the whole task. Stop at five minutes and record unfinished tasks. Count requests for help and note the first point of confusion. After both attempts ask which experience they preferred and why. Avoid coaching unless asked.

Record one row per attempt privately using this header. Exclude invites, passwords and personal identifiers.

```csv
participantCode,tool,order,browser,network,openSeconds,finishSeconds,completed,oldInviteDenied,helpRequests,firstObstacle
```

Report completions out of attempts, failures and median times for completed tasks with their sample sizes. Label any conclusions as observations from this small study. If the other tool wins, include that result and what it changes about Bloop’s priorities.

## 4. Submission day

- [ ] While still private, review tracked files, history, author metadata, workflow logs and media using the [publication guidance](../SECURITY.md#publishing-evidence). Resolve any sensitive disclosures before changing visibility. Confirm the latest evidence and README are on GitHub.
- [ ] Recheck the form and prepare registration details privately. Confirm the final app or release works without your signed-in session.
- [ ] When ready to submit, the maintainer makes the repository public. Update time-sensitive visibility wording in the evidence pack and verify the published revision.
- [ ] In a signed-out window, open the [repository](https://github.com/withinJoel/Bloop), [evidence pack](https://github.com/withinJoel/Bloop/blob/main/Docs/EvidencePack.md) and chosen app or release URL. Confirm the source, history, tests and AGENTS.md are visible and links work.
- [ ] Paste the verified URLs into the official form, submit manually and save the confirmation privately. Record submission only after confirmation.
