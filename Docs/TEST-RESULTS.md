# Test results

Results are recorded per step in `Docs/Evidence/NN/`. Do not infer PASS from missing or unrun checks.

## Step 01 — 2026-12-09

- `node --test tests/step01-governance.test.mjs` — exit 0; 6 passed, 0 failed.
- `node scripts/check-step.mjs --step 1 --model "GPT-6 Luna" --effort Low` — exit 0; active Step 01 accepted.
- Final `node scripts/check-step.mjs --step 01 --model "GPT-6 Luna" --effort Low` — exit 0 with `READY_FOR_REVIEW` ledger state.
- Ledger JSON parse and entry count — exit 0; 21 steps.
- Blueprint-to-plan/ledger titles, models and effort comparison — exit 0; 21/21 match.
- One inline metadata-update command failed with a shell quoting syntax error before touching files; it was logged and rerun successfully with PowerShell JSON handling.
- `git diff --check` — exit 0 (Git emitted only its Windows line-ending advisory for README.md).
- Evidence: `Docs/Evidence/01/test.log`, `Docs/Evidence/01/transcription-check.txt`.
- No browser or real-device product test applies to governance scaffolding. Remote connectivity check was not required for implementation and could not resolve GitHub in this environment; push is reserved for Joel's handoff.
