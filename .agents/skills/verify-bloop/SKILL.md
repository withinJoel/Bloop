---
name: verify-bloop
description: Run Bloop's existing lint, unit and integration, build, and Playwright verification commands.
---

# Verify Bloop

Run from the repository root with Node.js 24.x. Do not install or update packages; use the committed lockfile.

1. Check the working tree and patch with `git status --short` and `git diff --check`.
2. Install locked dependencies with `npm ci` when needed.
3. Install the configured Playwright browser once if it is missing: `npx --no-install playwright install chromium`.
4. Run `npm run lint`.
5. Run `npm test` for unit and integration tests.
6. Run `npm run build`.
7. Run the configured browser suite with `npx playwright test`.

Report the exact command and first failure. Do not describe verification as passing until its output is available. Hosted, Redis, real-device and production checks are separate; do not imply this local suite covers them. The GitHub Actions CI workflow runs these same checks for pushes and pull requests without production secrets.
