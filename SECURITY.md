# Security

## Reporting a vulnerability

Please do not publish sensitive exploit details or credentials in a public issue. Contact the repository maintainer privately through the GitHub account or organization security reporting channel associated with this repository. Include affected files/versions, impact and reproduction details that do not expose real user data.

## Current security status

Version `2026.1216.3` includes an experimental [hybrid data protocol](Docs/Protocol.md#hybrid-data-encryption). A fresh X25519 and ML-KEM-768 exchange establishes AES-256-GCM keys for files and messages. Both clients must support the protocol. Audio, video and shared screens retain WebRTC media encryption. This release does not encrypt saved copies or local recovery files on disk.

The working tree uses `bloop-data-v2` with a [commitment and reveal](Docs/Protocol.md#hybrid-data-encryption) for the emoji comparison. Both clients need v2. Earlier release and CI evidence does not cover this change.

Confirm the person separately before approving them. The catalog may appear immediately after approval. When tampering protection is enabled, compare all 12 emojis over a trusted channel. Stop if they differ. [CI results](Docs/EvidencePack.md#hybrid-encryption-and-release-checks) cover functionality and regression cases. Independent security review remains pending. See the [trust boundaries](Docs/ThreatModel.md#trust-boundaries).

Treat invitation fragments and every bearer or ticket as secrets. Disable body, URL fragment, header and frame capture in telemetry and proxies. Use a dedicated single-region Redis database, HTTPS and WSS on the configured origin. Supply the bare HTTPS Redis origin and a separate server-side token. Never expose the local adapter to a network. Rotation stops new joins with the old link. Revocation cannot recall issued relay credentials or previously disclosed content.

Never commit credentials. Keep future service secrets server-side, use placeholders in `.env.example`, and review staged changes before committing.

## Publishing evidence

Use disposable sessions, sample files and fictitious display names. Remove live invite URLs and QR codes, passwords, keys, personal data, network identifiers and account details from screenshots, demos and test reports. Summarize failures in prose. Keep raw network captures, headers and service logs private.

The repository is public. Review tracked files, links, author attribution, workflow logs and Git history before publishing updates. The history contains a personal email address in commit metadata. Using a [GitHub noreply address](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address) for future commits leaves existing commits unchanged.

## Step 17 review · 12 December 2026

Codex fixed all seven application findings in [the Step 17 security review](https://github.com/withinJoel/Bloop/commit/0e7f4842ff32e60c98399d961f4e16a22759a5d4dd61249ec347d27575434b89). See the [regression results](Docs/EvidencePack.md#recorded-runs) and [manual checks](Docs/TestGuide.md#step-17-security-and-regression-checks).

On 13 December, Codex pinned the actions in [CI](.github/workflows/ci.yml) and [versioning](.github/workflows/Version.yml) to full commit IDs. Only the version bump job needs repository write access.

## Operational limits

- Keep approval enabled. A new identity can still request access through a valid invitation. Stop the session if revocation is uncertain.
- Configure provider rate and budget controls. Each health request contacts Redis. Hosted load and failover checks remain pending.
- Browsers can delay timers or retain downloads and temporary data after a crash. See the [threat model](Docs/ThreatModel.md) and [deployment checks](Docs/Deployment.md).
