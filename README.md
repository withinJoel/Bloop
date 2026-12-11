# Bloop

Bloop is planned as a browser-based way to share files, screens, cameras, audio, messages and locations through one live link or QR code. Its product and implementation plan is in [Blueprint.html](Blueprint.html).

## Status

Step 09 streams individual files over an approved WebRTC connection. Open **Connect → Create live link** and share the invitation. Choose file permissions for the joining device before approving it. Use **Choose file to send** for that peer. The receiver chooses a destination and verifies the saved copy. Keep both pages open until the sender sees **Saved and verified**. Automated and device checks await user reports.

## Run locally

Install the latest [Node.js 24.x LTS](https://nodejs.org/en/download/archive/v24) patch. In Windows CMD, from the repository root, run:

```cmd
node --version
npm ci
npm run dev
```

Open [the development shell](http://127.0.0.1:5173/). Vite proxies same-origin API requests to a local Express listener. To serve the built shell locally, run `npm run build` followed by `npm start` and open [the local build](http://127.0.0.1:3000/). Both modes run without service credentials.

## Repository guide

- `Blueprint.html` — Product blueprint and sequenced build prompts.
- `AGENTS.md` — Shared conventions and working rules for future Codex sessions.
- `CHANGELOG.md` — User-facing change history.
- `SECURITY.md` — Security reporting guidance and current status.
- `web/` — Vite welcome screen and local art.
- `server/`, `api/` — Express endpoints, signalling, local launchers and Redis-backed Vercel functions. See [the Step 07 checks](Docs/TestGuide.md#step-07-sessions-and-authorization) before configuring managed services.
- `tests/` — HTTP integration and browser smoke tests.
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
