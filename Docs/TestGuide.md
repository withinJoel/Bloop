# Test Guide

## Current status

The user confirmed Step 01 setup. Reviews for Steps 02–04 and the Step 05 smoke tests await user results.

## Step 05 setup and automated checks (Windows CMD)

Use the latest Node.js 24.x LTS patch. Expect `node --version` to report `v24.x.x`.

```cmd
cd /d D:\Projects\Bloop
node --version
npm ci
npx --no-install playwright install chromium
npm run verify
```

`verify` runs ESLint, Prettier, the Node test runner with Supertest, and the Vite build followed by a Playwright Chromium smoke test against the built app. Leave port 4173 free for Playwright. Use `npm test` for the HTTP tests or `npm run test:e2e` for the build and browser check separately.

### Step 05 manual checks (Windows CMD)

Run this in one CMD window and leave it open:

```cmd
cd /d D:\Projects\Bloop
npm run dev
```

Open a second CMD window:

```cmd
start "" "http://127.0.0.1:5173/"
curl.exe -i "http://127.0.0.1:5173/api/health"
```

Expect the Bloop welcome screen, Jane, and a notice that sharing is unavailable. Check light and dark system themes and that the page fits at 320 px without horizontal scrolling. The health request should return HTTP 200, `Cache-Control: no-store` and `{"status":"ok"}`. In the first window press Ctrl+C, then check the built app:

```cmd
npm run build
npm start
```

In the second window:

```cmd
start "" "http://127.0.0.1:3000/"
curl.exe -i "http://127.0.0.1:3000/api/health"
```

Expect the same page and health response. These commands assume the default `PORT` of 3000 with no local overrides. Stop the server with Ctrl+C and report any failures. Hosted routing verification remains pending a deployment.

### Step 05 dependency metadata

The npm registry reported the following exact versions, Node engines and licenses before installation. Each direct dependency supports Node 24.x.

- `express@5.3.0` requires Node `>=18` (MIT).
- `vite@8.4.2` requires Node `^20.19.0 || >=22.12.0` (MIT).
- `eslint@10.16.0` and `@eslint/js@10.0.1` require Node `^20.19.0 || ^22.13.0 || >=24` (MIT).
- `globals@17.15.0` requires Node `>=18` (MIT).
- `prettier@3.10.2` requires Node `>=14` (MIT).
- `supertest@7.3.2` requires Node `>=14.18.0` (MIT).
- `@playwright/test@1.65.2` requires Node `>=20` (Apache-2.0).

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

| Layer                                | Cases and expected evidence                                                                                                                                                                                                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node unit tests with fake time       | Test TTL boundaries, token scope, malformed QR, schema limits, traversal, duplicate and overflowing frames, zero bytes and hash mismatch. Assert no unauthorized write or success.                                                                                                                   |
| Supertest and ws integration         | Exercise two processes sharing a test store. Race joins for slot ten, replay tickets and decisions, spoof origins and actors, revoke during drain and interrupt a script response. Assert one admission, bounded retries, no stale delivery and no secrets in captured logs.                         |
| Redis contract and failure injection | Check actual EVAL/expiry semantics, lost ACK replay, 65 events, byte overflow, missing parent, store outage and delayed replicas. Confirm reset or denial, no local fallback and bounded shutdown. Simulate quota failures locally.                                                                  |
| Playwright and axe                   | Separate browser contexts for two-way consent, protected metadata, hostile names, keyboard flow and accessible errors. Interrupt disk writes, corrupt checkpoints, lose receipts and repeat stop cycles. Check retained storage, queue maxima and released resources.                                |
| Authorized device checks             | Cross the five-minute socket boundary, switch networks, test direct failure with relay off, a slow peer among ten and a small call. Compare source and saved digests, inspect selected route, measure memory and confirm tracks and watches stop. Test relay only with permission and a hard budget. |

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

## Step 06 checks (Windows CMD)

With Node 24.x installed, run the Step 05 setup above, then:

```cmd
cd /d D:\Projects\Bloop
npm run verify
```

The browser suite covers onboarding, return visits, direct invitations, name editing, theme and sound preferences, blocked storage, and the health endpoint. All results remain pending until reported. For manual checks run `npm run dev`, open `http://127.0.0.1:5173/`, and use a fresh browser profile. Check welcome and name validation, return visits and stable avatar, keyboard focus and Escape, editing save/cancel, all themes and sound, 320 px/mobile sheet, dark system preference, reduced motion, and browser storage blocked. Open `http://127.0.0.1:5173/join#example-invite` in a fresh profile: confirm the compact prompt, fragment removal, and unavailable invitation notice after naming. Reloading loses the in-memory invite. Do not use a real invite for this check.
