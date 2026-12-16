# Requirements

## Problem

When a designer sends a draft, a forwarded link can reach someone else. Bloop’s **Send** flow lets the designer approve each recipient, share selected files while both browsers are open and close the invitation afterwards. Recipients keep saved copies. A display name alone cannot verify identity. **Connect** adds a two-way conversation or walkthrough when needed.

## GFG Build with Codex challenge

The rubric below comes from the [challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code). The submission fields reflect the form supplied by the maintainer on 16 December 2026. Recheck the accepted file types and closing time before uploading.

- **Eligibility.** The workshop is invite-only for working software professionals with at least one year of full-time experience. Prior AI experience is optional. The challenge is for workshop attendees who use Codex to build a new public project individually, starting and submitting within their workshop-based month. Public materials must exclude confidential employer code, customer data and credentials. [GFG program](https://www.geeksforgeeks.org/build-with-codex) · [Access-code page](https://www.geeksforgeeks.org/build-with-codex-access-code) · [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)
- **Deadline.** GFG says to submit within one month of workshop attendance. The participant reported attending on **November 22, 2026**, giving a calendar-month deadline of **December 22, 2026**. The exact cutoff hour, time zone and whether submissions are accepted throughout that day are unknown. The public program FAQ also mentions a short post-workshop submission window in its certificate guidance. It gives no cutoff for that window. [GFG program FAQ](https://www.geeksforgeeks.org/build-with-codex#faq) · [Challenge deadline](https://www.geeksforgeeks.org/build-with-codex-access-code) · [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)
- **Required deliverables.** A public GitHub repository with source code, commit history, `AGENTS.md` and tests. A Codex evidence pack covering lifecycle stages, capabilities and models used. A live project URL or a runnable release with clear setup instructions. Cover all eight stages in order: Understand, Plan, Build, Test, Review, Document, Ship and Automate. PRs with `@codex` review, scheduled tasks, skills and GitHub Actions are welcome additions. [Access-code page](https://www.geeksforgeeks.org/build-with-codex-access-code) · [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)
- **Required form fields.** Response email, name, Codex registration email, workshop attendance date, project title, GitHub repository link, one evidence-pack file (10 MB maximum) and a live project or runnable release link. The form asks for conversation details, times, models, efforts, tokens and capabilities. Report gaps explicitly and sanitize records before upload. [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)
- **Other unknowns.** The sources reviewed leave prize-specific geography and eligibility, tie-breakers, the allowed extent of reuse from earlier work, and any prescribed evidence-pack format unspecified. The earliest commit in the local branch history is dated December 9, 2026 (`a4edb4f`), within the reported window. The commit date alone cannot establish when work began, so compliance with the new-project rule remains unverified. Before submission, confirm the actual project start against the workshop window and cite only genuine commits, reviews, runs, test results and release links. [GFG program](https://www.geeksforgeeks.org/build-with-codex) · [Access-code page](https://www.geeksforgeeks.org/build-with-codex-access-code) · [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)

### Judging rubric

- **30 points** for coverage and depth across the lifecycle.
- **25 points** for choosing and using appropriate Codex capabilities.
- **20 points** for disciplined choices of model and reasoning effort.
- **15 points** for a working result and engineering quality.
- **10 points** for the value of the problem and originality.

The five criteria total 100 points. [Official rubric](https://www.geeksforgeeks.org/build-with-codex-access-code)

## Existing products

**What can a sender do with Bloop?** Admit a visitor before disclosing the file list, protect the transfer with a hybrid key exchange, then revoke that visitor’s access while other guests keep downloading. The recipient can choose individual files and, where supported, opt into [verified disk recovery](Architecture.md#step-11-recovery-and-bandwidth). The sender stays online. A saved copy remains with its recipient.

### File encryption and peer verification

**The clearest distinction is the extra protection for recorded file transfers.** All five projects use WebRTC, whose [data channels use DTLS](https://www.rfc-editor.org/rfc/rfc8831.html#section-3). Bloop also performs a [hybrid key exchange](Protocol.md#hybrid-data-encryption) combining X25519 and [ML-KEM-768](https://csrc.nist.gov/pubs/fips/203/final). The browsers derive separate AES-256-GCM keys for file and control traffic before exchanging the list. The four other projects’ documentation reviewed on 16 December 2026 did not describe an equivalent application-level hybrid exchange for files.

| Bloop capability | Why it matters | Evidence |
| --- | --- | --- |
| Approval before filenames appear | A forwarded invitation alone cannot reveal the catalog under the default settings. | [Default](../web/src/session/SessionPanel.js#L122) · [Approval scenario](../tests/e2e/Sharing.spec.js#L94) |
| Optional four-emoji comparison | Two people can check the current connection over a trusted channel. A display name or code cannot establish personal identity. | [Code derivation](../web/src/session/SafetyCode.js) |
| Block one device and replace the invitation | Other admitted recipients can continue. A successful session stop rejects new joins even before the invitation expires. | [Sharing rules](Architecture.md#step-10-sharing) · [Stop scenario](../tests/e2e/Sharing.spec.js#L315) |
| Authorization and integrity checks on resume | A partial file alone cannot grant access. Bloop verifies the local prefix and the selected source before continuing. | [Recovery scenarios](../tests/e2e/Recovery.spec.js) |

**Sources and limits.** We reviewed [FilePizza’s security notes](https://github.com/kern/filepizza#security-notes), [ToffeeShare’s encryption description](https://toffeeshare.com/), [Weblink’s architecture](https://docs.webl.ink/architecture/overview) and [device trust model](https://docs.webl.ink/architecture/device-trust), and [Miseshare’s transfer design](https://github.com/michidk/miseshare). An undocumented capability may exist. The comparison covers published designs, without a comparative audit, usability study or speed test. The [threat model](ThreatModel.md#trust-boundaries) explains trusted signalling, experimental encryption, separate media protection and risks after download. The [proposed handoff study](FinalRelease.md#optional-comparison-with-weblink) remains open.

The [Help comparison](../web/src/HelpComparison.js) also uses [FilePizza’s folder picker](https://file.pizza/), [ToffeeShare’s folder and download FAQ](https://toffeeshare.com/faq/), and Weblink’s guides to [rooms](https://docs.webl.ink/guide/rooms), [files](https://docs.webl.ink/guide/files) and [recording](https://docs.webl.ink/guide/recording). Folder input includes apps that automatically create a ZIP. Selecting individual files inside that folder before download is a separate capability. A dash leaves support open where the sources are inconclusive.

## Priority requirements

1. **One live link.** A link and its QR code lead to the same live session. Preserve invite context during name setup, and allow authorized participants to share or request more content in either direction without regenerating the invite.
2. **Password safety and sender control.** Support optional passwords, approval and expiry. Check protected access before exposing any file metadata or bytes. Keep passwords and keys ephemeral and out of invite URLs, persistent browser storage and logs. Use scoped authorization, bounded retries and rate limits. Notify the sender about failed password attempts using the receiver's self-declared display name, clearly treating it as unverified. Give the sender per-peer block and revocation plus a session-wide stop.
3. **Large-file streaming.** Send bounded binary chunks with backpressure. Stream large files to the browser download manager when supported, with temporary storage as a fallback. Check incremental hashes before finishing the direct download or exporting a staged file. Use staging checkpoints for resumable transfers. Show the sender the browser handoff status and surface known storage and quota limits.
4. **Multiple recipients.** Target up to ten simultaneous file recipients with independent authorization, progress, pause, resume, cancel and block. A slow or disconnected receiver should have its own recovery state. The sender's upload is shared, and ten file recipients do not imply a ten-person call limit or guarantee.
5. **Polished UI.** Follow [Design.md](Design.md) for Material 3 Expressive, violet theme and Jane. Make Send, Connect, Call and Scan easy to find. Keep protected, connecting, streaming, paused, failed and download request states actionable and visually distinct. Support keyboard navigation, visible focus, WCAG 2.2 AA contrast, 44–48 px touch targets, reduced motion and layouts from 320 px to desktop.

## User journeys

- **Sender.** Set a display name and get a randomly selected local avatar on first use. Returning visitors skip setup. Select or drop files and folders, configure optional password, expiry or approval, then share the live link or QR. Keep the browser active and monitor each recipient's transfer. Pause, resume, cancel or block independently, or stop sharing for everyone.
- **Receiver.** Open the link or scan its QR code. Complete name setup in place, enter the password if required and wait for approval when enabled. Once authorized, choose **Download** in the shared list or **Accept** for an individual offer. The browser handles the automatic download using its configured settings. Get clear feedback for integrity checks, interruption, expiry, revocation or insufficient storage. Resume when the session, source and receiver checkpoint still allow it.
- **Communication.** In the same session, exchange text, code, links and manually shared clipboard content through private or group messages. Request a file, screen or camera and let the other participant approve. Make voice or video calls, choose a microphone or camera, and share a screen, window or tab with audio where supported. Support small group calls and fullscreen viewing. Share location once or for a limited time with explicit device permission and a visible stop control.

## Limits and evidence

- Bloop requires the sender to stay connected and explicitly select what to expose. Reconnect and resume depend on valid authorization, available sources and retained checkpoints. Revocation or expiry ends future access and cannot remove copies recipients already saved.
- Connection setup can fail on restrictive networks. The application server handles ephemeral signalling and authorization without carrying file payloads. Optional TURN can relay encrypted traffic separately when configured, subject to provider permissions, quotas and budget. Avoid silent paid usage and paid maps. Keep messages, passwords and keys ephemeral. Store only local identity/preferences and the transfer state needed for recovery.
- Supported size and speed depend on browser save APIs, device memory, disk space, quotas and the network. Screen capture, system audio, background operation and TV viewing vary by platform. Show unsupported features in context. Establish size, concurrency and compatibility claims from real tests on named devices, browsers and networks.
- Acceptance evidence should include joining by link or QR across networks, protected access withholding metadata and bytes, an automatic download after acceptance on a supported browser, independent receiver progress and recovery, and usable keyboard and mobile flows. See the [functional and failure tests](TestGuide.md#step-15-functional-and-failure-tests).
- The [evidence pack](EvidencePack.md) records which artifacts and reported results are available for each lifecycle stage.
