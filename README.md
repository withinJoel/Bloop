# Bloop

Bloop is planned as a browser-based way to share files, screens, cameras, audio, messages and locations through one live link or QR code. Its product and implementation plan is in [Blueprint.html](Blueprint.html).

## Status

Open **Send** to select files or folders and share one live link or QR with up to ten recipients. Choose a password, expiry and whether to approve each recipient. Keep the sender’s page open while recipients request files. On the receiver, click **Accept for download** once. When the browser supports streaming, files of 64 MiB or larger start downloading while the bytes arrive and finish after the integrity check. Staged transfers download automatically after that check. The browser uses its configured download location and preferences. The shared list shows folder paths. Files download individually with their original filenames.

Use **Scan** to read an invitation from the camera or an image. To manually choose a file for just one device, use **Connect**, approve the relevant file permissions and choose a file from that device’s row. Automated and device checks await user reports.

Use **Call** to create a live link for a voice or video call. The room owner can invite up to three approved devices into a group call. Participants can choose a camera or microphone, share a screen with the browser's native picker and keep chatting or transferring files in the same session. System audio, fullscreen and local photo, video and audio previews depend on browser and device support. The [real-device checklist](Docs/TestGuide.md#two-device-audiovideoscreen-sharing-checklist) covers these limits.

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
