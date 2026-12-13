---
name: verify-bloop
description: Guide Bloop's lint, formatting, unit, integration, build and Playwright checks.
---

# Verify Bloop

Use Windows CMD at the repository root. Follow AGENTS.md and give the maintainer the commands to run. Keep results pending until reported. Preserve any failing Playwright error context outside test-results before another run.

```cmd
git status -sb
git rev-parse HEAD
git diff --check
node -v
```

Confirm Node 24.x. Use `npm ci` for a clean locked install, without changing package versions or the lockfile. Install all three browsers for the locked Playwright version. Connection.spec.js launches Firefox and WebKit alongside Chromium.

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
```

Build before running the browser tests because they serve dist. CI installs Linux dependencies with `npx --no-install playwright install --with-deps chromium firefox webkit`. Check the Actions job for the triggering commit separately from the automatic version bump.

Record the revision, exact failing command, sanitized error and skipped cases. Hosted, Redis, real-device and production checks require separate evidence.
