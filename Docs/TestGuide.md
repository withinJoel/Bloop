# Test Guide

## Current status
Steps 01 and 02 cover repository setup and requirements. The user confirmed Step 01 setup was complete. Step 02 checks are pending user results. There is no package manifest, application or automated test suite yet.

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
