# Bloop working rules

Read `Blueprint.html` and this file before making changes. Follow the product requirements in the blueprint and `Docs/`. Inspect the current repository and preserve valid work; reconcile names safely rather than recreating completed work. Work only on the requested step. If a required earlier dependency is missing, report the earliest missing step and its assigned model instead of silently switching models or advancing.

## Scope and handoff
- Implement only the requested step. Update relevant documentation and tests as work proceeds; do not add speculative scaffolding or features.
- Append a short dated entry to `Docs/DevelopmentLog.md` with the actual model/effort, changes, and verification state. Tests remain pending until the user reports results. Never claim unrun tests passed.
- Provide exact Windows CMD test commands and any necessary manual checks. The user runs them and reports failures; address those before moving on.
- Provide Git review/add/commit/push commands for the actual branch and remote. The user performs Git mutations. Never commit or push automatically, and never continue to the next step without a new request.
- Do not install packages unless a later requested step needs them. Check current compatibility, license, engine and deployment support before installing; pin exact versions and retain the lockfile.

## Naming and structure
- Use camelCase for variables, functions and object fields (`fileSize`, `sendChunk()`, `isConnected`).
- Use PascalCase for classes and project-owned filenames (`TransferManager`, `TransferManager.js`, `TransferManager.test.js`, `TransferPanel.css`). Keep ecosystem-required filenames such as `index.html`, `package.json`, `vite.config.js`, `README.md`, `AGENTS.md`, `ci.yml` and Vercel routes unchanged.
- Use UPPER_SNAKE_CASE for true constants and environment keys, not every `const` binding.
- Use lowercase descriptive folders and kebab-case multiword paths; `Docs/` is intentionally capitalized.
- Use ES modules, async/await, two-space indentation, consistent semicolons, strict equality, descriptive names, small modules and explicit error handling. Validate inputs at boundaries, avoid duplicate code and unnecessary dependencies, prefer native APIs, and clean up resources. Use semantic accessible HTML; CSS custom properties/classes use kebab-case.

## Product, security and design boundaries
- Bloop is intended for browser-based sharing without accounts or permanent cloud content storage. The sender stays present and explicitly selects what to share. Do not route file content through the application server.
- Keep content, messages, passwords and keys ephemeral. Apply scoped authorization, expiry/revocation, input validation, safe rendering, rate limits and bounded resource use. Never commit secrets.
- Never claim unlimited size, universal compatibility, verified delivery without verification, or free service without checking current terms. Respect browser/device limitations and avoid silent paid usage.
- Follow `Docs/Design.md`: Material 3 Expressive, violet theme, Jane mascot, responsive accessible layouts, reduced-motion support, truthful feedback and no dark patterns.

## Git and evidence
- Keep commits small and meaningful, preserve `package-lock.json` when one exists, and do not add generated dependency folders or credentials.
- Do not invent test, deployment, review, contest or demo evidence. Keep the development log concise and natural.
- Update relevant documentation for every new feature.
- Add tests for every new feature.
- Convert every new non-logo image to WebP.

- Check earlier steps against the repository and available evidence. If their work is present but the development log is incomplete, update the log from verifiable evidence and continue; do not require the user to maintain it. Keep unreported test results pending and never invent results. Stop only when required earlier work is actually missing, and identify the earliest missing step and its assigned model.
