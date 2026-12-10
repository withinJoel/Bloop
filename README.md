# Bloop

Bloop is planned as a browser-based way to share files, screens, cameras, audio, messages and locations through one live link or QR code. Its product and implementation plan is in [Blueprint.html](Blueprint.html).

## Status

Repository setup (Step 01) is complete. Step 02 defines the [requirements](Docs/Requirements.md). Step 03 describes the [architecture](Docs/Architecture.md) and security design. Both documentation reviews await user results. No application has been implemented.

## Repository guide

- `Blueprint.html` — Product blueprint and sequenced build prompts.
- `AGENTS.md` — Shared conventions and working rules for future Codex sessions.
- `CHANGELOG.md` — User-facing change history.
- `SECURITY.md` — Security reporting guidance and current status.
- `Docs/Requirements.md` — Product requirements and constraints.
- `Docs/Architecture.md` — Planned system architecture.
- `Docs/Design.md` — Visual and accessibility direction.
- `Docs/Protocol.md` — Admission, signalling, transfer and recovery rules.
- `Docs/ThreatModel.md` — Trust boundaries, planned controls and residual risks.
- `Docs/TestGuide.md` — Current verification steps and future test guidance.
- `Docs/DevelopmentLog.md` — Concise dated development notes.

## Verify the current step

Use the Windows CMD commands and manual checklist in the [test guide](Docs/TestGuide.md).

## GitHub remote

This checkout currently has an `origin` remote tracking `https://github.com/withinJoel/ShareAnything.git` on branch `main`. Review it with `git remote -v`. If you intend to use a different GitHub repository, set its URL with `git remote set-url origin https://github.com/OWNER/REPOSITORY.git`, then verify with `git remote -v`. For a repository with no remote, use `git remote add origin https://github.com/OWNER/REPOSITORY.git`. Replace the placeholders with your repository URL.
