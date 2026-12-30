# Contributing to Bloop

Read [AGENTS.md](AGENTS.md), [Blueprint.html](Blueprint.html), and the relevant files in [Docs](Docs/) before making a change. Keep contributions within the requested blueprint step and preserve existing work.

## Development

- Use the Node version in `package.json` and the existing lockfile. Do not add dependencies without checking compatibility, license, engine and deployment support.
- Keep changes focused. Update relevant documentation and add regression tests for new behavior.
- Follow the naming, accessibility, privacy and security requirements in `AGENTS.md` and `Docs/`.
- Do not add credentials, generated dependency folders, or unverified claims.

## Verification

From a Windows CMD prompt at the repository root, run the checks relevant to your change:

```cmd
npm ci
npm run lint
npm run format:check
npm test
npm run build
npm run test:e2e
```

See [Docs/TestGuide.md](Docs/TestGuide.md) for browser, service and device checks. Report which commands ran and their actual results; do not describe pending checks as passing.

## Pull requests

Explain the user-visible change, link the related issue or blueprint step, summarize verification, and include screenshots only when they show a real result without exposing private session data. The maintainer reviews and performs Git mutations.
