---
name: check-bloop-evidence
description: Reconcile Bloop release claims with GitHub runs, PR discussions, hosted health and device captures before updating the evidence pack or reviewing a release.
---

# Check Bloop evidence

Start from the claim the reader should be able to reproduce. Return a short list of supported claims, corrections and remaining checks. Use [the release checklist](../../../Docs/FinalRelease.md) for test instructions.

1. Match a GitHub Actions job to its event and full commit. Inspect the final job log for counts and skips. Check whether a later version commit changed only `web/src/Version.json`. Keep the tested revision and deployed version separate.
2. Look at both review submissions and the PR timeline. Distinguish workspace review, deployment bot messages, a review request and an actual Codex response. Link the finding, fix and rerun only where they exist.
3. For a hosted claim, distinguish the health response from room creation, admission, receipt, a saved file opening and rejection of an old invite. Check the current UI labels against the browser test. Record device, network and version only if observed or supplied.
4. Before including any capture, check for names, filenames, QR codes, invite fragments, browser chrome and personal content. Summarize safe observations when the raw image is unsuitable. Keep private captures out of Git.
5. Trace model and effort back to the [development log](../../../Docs/DevelopmentLog.md) and recorded selections. Preserve conflicting records and label gaps. Verify relative links and identify anything a signed-out reader cannot access.

Keep publication, posting a review, changing visibility and submitting forms separate from this read-only check.
