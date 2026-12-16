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

**What happens when someone forwards the link?** For a designer sharing an unreleased draft, the decision that matters comes before anyone sees a filename. Bloop starts with a file selection and asks the sender to admit each visitor by default. The sender can stop new access while the client keeps the delivered copy.

Checked 16 December 2026 against first-party documentation and Bloop’s code. Each row describes a documented workflow. An unmentioned feature may still exist.

| Product and source | How sharing starts | What the user controls |
| --- | --- | --- |
| [FilePizza](https://github.com/kern/filepizza) | Select files and share a peer-to-peer download link. | The sender can add a password. Multiple files arrive as a ZIP. |
| [ToffeeShare](https://toffeeshare.com/faq/) | Keep the browser open for a direct transfer. | Receiver browser choice affects whether large downloads stream to disk or use memory. |
| [Weblink](https://docs.webl.ink/guide/files) | Send an attachment to a room or private chat. | Inspect each recipient’s progress and resume eligible interrupted transfers in the original room. |
| [Miseshare](https://www.lohr.dev/projects/miseshare) | Invite people to a screen-sharing room with chat and file drops. | Each recipient accepts a file before transfer. The host keeps the room open. |
| **Bloop** · [defaults](../web/src/session/SessionPanel.js#L122) · [browser scenario](../tests/e2e/Sharing.spec.js#L315) | Choose a draft in **Send**, then create a live invitation. | The sender approves access to the list. The recipient chooses what to download. **Stop session** closes the invitation for everyone. |

**Where Bloop fits.** A sender can [block one device and rotate the invitation](Architecture.md#step-10-sharing) while other authorized guests continue. If a transfer breaks, [opt-in recovery](Architecture.md#step-11-recovery-and-bandwidth) checks retained data and requires renewed authorization. Neither a forwarded link nor a partial file alone entitles a new visitor to the draft.

Weblink already supports recovery and individual progress. The question for the [planned comparison](FinalRelease.md#optional-comparison-with-weblink) is whether people can finish the handoff and demonstrate that access ended with less help. No comparative usability or speed results are available. For delivery while the sender is offline, use an asynchronous service.

### File encryption and peer verification

Reviewed 16 December 2026. The [comparison table](../README.md#how-does-bloop-compare) covers browser file transfers. All five projects describe WebRTC. Its [data channels use DTLS](https://www.rfc-editor.org/rfc/rfc8831.html#section-3) to protect traffic against eavesdropping and modification. The project sources below describe different protections on top of that common foundation.

| Concern | What the evidence supports |
| --- | --- |
| Someone records encrypted traffic for later decryption | Bloop’s [hybrid handshake](Protocol.md#hybrid-data-encryption) combines X25519 with [ML-KEM-768](https://csrc.nist.gov/pubs/fips/203/final) and derives separate AES-256-GCM keys for file and control traffic. The other four projects’ sources reviewed here do not document an equivalent application-level post-quantum exchange for files. Browser transport capabilities can change independently. |
| An invitation reaches the wrong person | [FilePizza](https://github.com/kern/filepizza#security-notes) documents link access and an optional password checked by the uploader. [ToffeeShare](https://toffeeshare.com/) reports DTLS 1.3 and [advises keeping links private](https://toffeeshare.com/privacy/). Bloop defaults to sender approval before releasing the file list. A visitor’s chosen name alone cannot establish identity. |
| A returning device has changed | [Weblink](https://docs.webl.ink/architecture/overview) documents [signed device proofs and saved public-key fingerprints](https://docs.webl.ink/architecture/device-trust). It can detect a changed identity on a later visit. Bloop’s optional emoji check applies to the current connection. Compare the code through a trusted channel. |
| An unwanted file arrives in a shared room | [Miseshare](https://github.com/michidk/miseshare) documents optional room passwords and individual acceptance of file drops. In Bloop’s Send flow, the recipient chooses which approved files to download. |

The strongest documented case for Bloop is protecting recorded file traffic while keeping access under the sender’s control. Weblink has a stronger documented mechanism for recognizing previously paired devices. A universal security ranking would require comparable implementation reviews and testing. This review used published descriptions and local Bloop code. It did not inspect live network sessions or audit the products. Bloop’s [threat model](ThreatModel.md#trust-boundaries) covers its experimental implementation, trusted signalling, separate media encryption and risks after download.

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
