# Test Guide

## Current status
The user confirmed Step 01 setup. Step 02 and Step 03 documentation checks await user results. There is no package manifest, application or automated test suite yet.

## Step 03 checks (Windows CMD)

Run before staging. The third command includes the new threat model even when it is untracked.

```cmd
cd /d D:\Projects\Bloop
git diff --check
git status --short --untracked-files=all
findstr /b /c:"## " Docs\Architecture.md Docs\Protocol.md Docs\ThreatModel.md
findstr /c:"Step 03" Docs\DevelopmentLog.md
```

Expect no whitespace diagnostics, just the intended documentation files in status, headings from all three design files and the dated log's Step 03 entries. After staging, run `git diff --cached --check` to cover new files too.

### Manual design walkthrough

1. Open the [provider references](Architecture.md#provider-checks). Check Hobby socket lifetime, Redis consistency, TURN overage and the unresolved contest permission. Confirm the plan works without purchasing anything.
2. Trace a protected invite through a wrong password, pending approval and a blocked peer. Locate the first point when a file name can leave the source. Confirm the invite cannot authorize an owner action.
3. Follow a socket from instance A to B with an unacknowledged offer. Check stale ACK rejection, mailbox overflow recovery and the 30-second grant limit if Redis disappears. Verify an eleventh recipient cannot win a race for the last slot.
4. Trace a zero-byte file, disk-full error, interrupted unclosed write and lost receipt against [save rules](Protocol.md#save-resume-and-cleanup). Identify what survives and when verified status is possible. Review [residual risks](ThreatModel.md) against these outcomes.

### Future test strategy

These cases guide later implementation. None has run.

| Layer | Cases and expected evidence |
| --- | --- |
| Node unit tests with fake time | Test TTL boundaries, token scope, malformed QR, schema limits, traversal, duplicate and overflowing frames, zero bytes and hash mismatch. Assert no unauthorized write or success. |
| Supertest and ws integration | Exercise two processes sharing a test store. Race joins for slot ten, replay tickets and decisions, spoof origins and actors, revoke during drain and interrupt a script response. Assert one admission, bounded retries, no stale delivery and no secrets in captured logs. |
| Redis contract and failure injection | Check actual EVAL/expiry semantics, lost ACK replay, 65 events, byte overflow, missing parent, store outage and delayed replicas. Confirm reset or denial, no local fallback and bounded shutdown. Simulate quota failures locally. |
| Playwright and axe | Separate browser contexts for two-way consent, protected metadata, hostile names, keyboard flow and accessible errors. Interrupt disk writes, corrupt checkpoints, lose receipts and repeat stop cycles. Check retained storage, queue maxima and released resources. |
| Authorized device checks | Cross the five-minute socket boundary, switch networks, test direct failure with relay off, a slow peer among ten and a small call. Compare source and saved digests, inspect selected route, measure memory and confirm tracks and watches stop. Test relay only with permission and a hard budget. |

Record actual browser, network, observed result and sanitized failure details when available. Keep adversarial load tests local.

## Step 02 checks (Windows CMD)

```cmd
cd /d D:\Projects\Bloop
git diff --check
git diff --stat
findstr /n /c:"December 22, 2026" /c:"Judging rubric" /c:"Priority requirements" /c:"User journeys" Docs\Requirements.md
```

Expect no output from `git diff --check` and four matching lines from `findstr`. Review the documentation changes before staging.

- Follow the official GFG links and confirm the five scores, attendance-based deadline, listed deliverables and form fields. Compare November 22, 2026 with your attendance confirmation. If the organizer gives an exact cutoff, send it with your results.
- Open the four competitor references. Check that existing overlap is credited and any benefits of Bloop are described as requirements to validate.
- Read the sender, receiver and communication flows against the blueprint. Check for one link or QR, password checks before metadata and bytes, streamed saves with verification, independent recipient controls and clear accessible UI states.

## Step 01 checks (Windows CMD)
From the repository root:

```cmd
dir /a
dir /a Docs
git status --short --branch
git branch --show-current
git remote -v
```

Confirm that `Blueprint.html` remains at the root, all files listed in the README structure exist, `.env.example` contains placeholders only, and `git branch --show-current` reports the branch shown in the Git handoff. Inspect `.gitignore` and confirm that no real credentials are present in `.env.example`.

There are no automated test commands for this setup-only step.

## Step 04 preview checks (Windows CMD)

```cmd
cd /d D:\Projects\Bloop
git diff --check
git status --short --untracked-files=all
start "" "Docs\DesignPreview\index.html"
```

Inspect the welcome, setup, avatar name edit and theme options, four actions, invite and password, per-recipient progress, room and permission/error examples. Toggle both themes, navigate by keyboard, check focus, resize to 320 px, tablet, desktop and a large TV-like viewport, and enable reduced motion in Windows. The controls marked disabled are illustrative. No application functionality or accessibility conformance has been tested. Report actual results and any failures.
