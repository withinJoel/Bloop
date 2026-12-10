# Bloop

Bloop is planned as a browser-based way to share files, screens, cameras, audio, messages and locations through one live link or QR code. Its product and implementation plan is in [Blueprint.html](Blueprint.html).

## Status

Repository setup (Step 01) is in progress. The repository currently contains the blueprint and setup documentation; no application features or automated tests have been implemented. No packages have been installed. Test results are pending user verification.

## Repository guide

- `Blueprint.html` — Product blueprint and sequenced build prompts.
- `AGENTS.md` — Shared conventions and working rules for future Codex sessions.
- `CHANGELOG.md` — User-facing change history.
- `SECURITY.md` — Security reporting guidance and current status.
- `Docs/Requirements.md` — Product requirements and constraints.
- `Docs/Architecture.md` — Planned system architecture.
- `Docs/Design.md` — Visual and accessibility direction.
- `Docs/Protocol.md` — Protocol requirements and open design work.
- `Docs/TestGuide.md` — Current verification steps and future test guidance.
- `Docs/DevelopmentLog.md` — Concise dated development notes.

## Verify this setup

From Windows CMD in the repository root, run `dir /a`, `dir /a Docs`, and `git status --short --branch`. The [test guide](Docs/TestGuide.md) lists the expected files and checks. There is no application to run yet.

## GitHub remote

This checkout currently has an `origin` remote tracking `https://github.com/withinJoel/ShareAnything.git` on branch `main`. Review it with `git remote -v`. If you intend to use a different GitHub repository, set its URL with `git remote set-url origin https://github.com/OWNER/REPOSITORY.git`, then verify with `git remote -v`. For a repository with no remote, use `git remote add origin https://github.com/OWNER/REPOSITORY.git`. Replace the placeholders with your repository URL.
