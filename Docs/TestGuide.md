# Test Guide

## Current status
Step 01 creates documentation and placeholder configuration only. There is no package manifest, application, or automated test suite yet. Do not install packages for this step. Repository structure checks are pending user execution.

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

There are no automated test commands for this setup-only step. Later test commands will be documented when a runnable application and tests exist. Record results only after the user runs the checks.
