# Development log

## 2026-12-30 — Repository checklist

- GPT-6; reasoning effort unavailable. Added contribution guidance, the Claude pointer to `AGENTS.md`, model discovery notes, and the production sitemap and robots link. Added the requested feature documentation, test and image rules to `AGENTS.md`. Existing README, changelog, security policy, Apache 2.0 license, `.gitignore` and automated tests were retained. Image conversion and checklist-file removal remain pending: no checklist file was present, and the environment has no dedicated converter for the still images or animated GIF. No tests run for this documentation and metadata change.

For current verification use the [recorded runs](EvidencePack.md#recorded-runs). Earlier failures and pending checks describe the status at the time of each entry. Model notes reflect what was visible at the time. The [thread comparison](EvidencePack.md#model-and-effort-record) adds the settings recovered on 13 December. Manual, hosted and device checks are distinct from local browser automation.

## 2026-12-10

- Step 01 — GPT-6 Luna / Low: inspected the repository and preserved `Blueprint.html`; created the initial repository guidance, product documentation and placeholder configuration files.
- Step 01 verification: the user confirmed setup was complete. The required files and setup commit were present. Individual check outputs were not provided.
- Step 02 — GPT-6.2 Sol / Medium: verified GFG's published rubric and submission requirements, recorded the deadline from the reported workshop date, and documented the competitor comparison and priorities for the live sharing experience.
- Step 02 verification: documentation checks pending user results. No application tests exist at this stage.
- Step 03 — GPT-6.2 Astra / High designed shared signalling, peer authorization, streamed saves and recovery. Reviewed provider limits and added a threat model and test strategy. GFG permission for managed services remains unclear.
- Step 03 verification awaits user documentation checks. No application tests or hosted trials ran.
- Prerequisite review: Step 02 requirements and Step 03 architecture, protocol and threat model are present in the repository and committed. Their user-run documentation checks remain pending; no test results were supplied.
- Step 04 — GPT-6.1 Terra / Medium (original prompt and Codex thread): created the experience design and static responsive preview with Jane, both themes and illustrative sharing states; updated prerequisite guidance.
- Step 05 — GPT-6.2 Sol / Medium (user-selected). Added the Vite welcome shell, Express health route, local proxy, Vercel configuration, pinned tooling and HTTP and Chromium smoke tests. Confirmed the committed Step 01–04 deliverables are present.
- Step 05 verification: checked Vercel Node 24.x support and dependency metadata. Generated the lockfile with the workspace's Node 26 installation. CI 52 later built and tested on Node 24.

## 2026-12-10 — Step 06

- Actual model/effort: unavailable to verify from runtime; user selected GPT-6.1 Terra / Medium. Added onboarding, a locally seeded avatar, local preferences, responsive profile and home, and in-memory invite handling. Added browser coverage and local/deployment routing for `/join`.

## 2026-12-10 — Step 07

- GPT-6.2 Astra / High was selected by the user. Runtime model and effort were not independently exposed. Confirmed Steps 01–06 in the repository. Added session admission, scoped credentials, approval, revocation, authenticated signalling, Redis and local storage, optional budget-gated TURN, tests and setup guidance.
- Installed pinned dependencies and formatted the changes using Node 26. No deployment or relay use.

## 2026-12-10 — Step 08

- GPT-6.2 Sol / High was selected for this step. The runtime did not independently expose the model or effort. Confirmed the committed Step 01–07 deliverables and retained the recorded verification status.
- Added WebRTC browser pairs, polite glare handling, ICE recovery and route reporting, with approval, signalling resume, reliable data channels and early Vercel preview configuration. Added unit, signalling and cross-browser tests.

## 2026-12-11 — Step 09

- User-selected GPT-6.2 Astra / High. Exact runtime variant and effort were not independently exposed. Checked commits and files for Steps 01–08. Step 01 setup was user-confirmed.
- Added grant-scoped single-file streaming, bounded queues, SHA-256 workers, file staging, transfer integrity checks and transfer controls. Pinned the hash dependency and added protocol, storage and browser tests. The installation host reported Node 26.13.0.
- Lint, formatting and the Vite production build completed on the installation host. Corrected the existing display-name lint expression and formatted one existing API response to keep the verification command usable.

## 2026-12-11 — Expressive UI pass

- Added `web/src/Expressive.css`, inline animated Jane, SVG action icons and state attributes for peer and transfer styling; updated the design notes and the mascot browser check.

- Same day redesign: rewrote `web/src/Shell.css` with the expressive layout and unlinked `Expressive.css`, which can be deleted. Added the link graphic and removed the all-caps eyebrows.
- Desktop (900px and wider): side-by-side home and Connect layouts sized by viewport height to reduce scrolling. Not visually checked.
- Moved `Bloop.png` into `web/src/` and used it as the header logo and favicon.
- Replaced the Jane SVG with `Mascot.png` on welcome and home and updated the mascot browser check; `Jane.svg` is unused.

## 2026-12-11 — Random avatars

- Runtime model and effort not independently exposed. Replaced the generated SVG avatar with the PNGs in `web/src/Avatars/`. The existing random `avatarSeed` (created once, kept in the local profile) picks one of the five images, so a returning visitor keeps the same avatar. No storage format change.
- Updated avatar image sizing in `Shell.css` and added an image-loaded check to the first-visit browser test.
- Follow-up: removed the dialog backdrop blur (kept the dim). Added a "Change avatar" button and radio picker to the profile dialog; choosing one stores its index as `avatarSeed`, so the saved profile format is unchanged. Added a browser test for changing and persisting the avatar.
- Header: the top bar now spans the full viewport width, so the logo sits at the far left and the profile avatar at the far right; page content keeps its centred width. Not visually checked.
- Footer: added attribution with a portfolio link and a browser check for it.

## 2026-12-11 — Step 10

- User selected GPT-6.2 Sol / High. The runtime did not independently expose the exact model or effort. Reviewed Steps 01–09. After the user confirmed the default download location was intentional, aligned the receiver UI, test and docs with the browser’s download flow.
- Added file and folder selection, reusable links and local QR scanning, access settings and per-recipient controls for up to ten recipients. Shared file lists are grant-scoped and reads are queued fairly across independent transfers. Added regression coverage for QR, safe paths, password and expiry, and recipient isolation and limits.
- Pinned qrcode 1.5.4 and jsQR 1.4.0 after checking browser entry points, licenses and Node requirements. Lint and production build passed on the installation host with Node 26.13.0.
- 2026-12-11 follow-up. GPT-6.2 Sol / High (thread setting). Aligned the receiver’s staging status, storage tests, blueprint and docs with the browser’s normal download flow. Lint and production build passed on Node 26.13.0.
- 2026-12-11 follow-up. GPT-6.2 Sol / High (thread setting). Accepted files now start a browser download automatically after the incoming integrity check. The sender shows the download request. Updated the protocol, interface, blueprint and automated checks. Lint and build passed on Node 26.13.0.
- 2026-12-11 follow-up. GPT-6.2 Sol / High (thread setting). Added a browser-only direct download stream for files of 64 MiB or more, with staging fallback. The last chunk waits for the integrity check. Added stream backpressure and interruption tests, a 64 MiB Chromium scenario and a 1 GiB manual check. Lint and production build passed on Node 26.13.0.
- 2026-12-11 follow-up. Desktop CSS: visible secondary and text buttons, a compact Connect screen with a scrolling device list, and a smaller invitation QR.

## 2026-12-12 — Step 11

- Codex (GPT-6 family). The user selected GPT-6.2 Astra / High. The runtime did not expose the exact variant or effort. Added opt-in OPFS recovery with IndexedDB checkpoints, source and prefix SHA-256 checks, live catalog edits, WebRTC-based pacing, the inspector, handoff receipts and recovery privacy controls.
- Lint and the production build passed. Added repeated-rebuild, corrupt-checkpoint, revocation and scheduling coverage and a Wi-Fi-to-cellular checklist.

## 2026-12-12 — Step 12

- Codex (GPT-6 family). User-selected GPT-6.2 Sol / Medium. The runtime did not expose the exact variant or effort. Added grant-scoped private and group chat, bounded history, typing, delivery and optional read receipts, clipboard gestures and JSON export. Added file, screen and camera request decisions, with a separate file offer after selection.
- Added protocol guidance, unit and browser coverage, and a two-device checklist. Syntax and targeted lint checks passed.

## 2026-12-12 — Step 13

- Codex (GPT-6 family). The user selected GPT-6.2 Sol / High. The runtime did not expose the exact variant or effort. Confirmed the committed Step 01–12 work. Added consent-based voice and video calls, owner-coordinated four-person mesh, device controls, adaptive video, native screen sharing and local previews in the existing room.
- Lint and the production build passed on Node 26.13.0. Added clearly labeled fake-media unit and browser tests and a two-device checklist.

## 2026-12-12 — Step 14

- Codex (GPT-6 family); user selected GPT-6.1 Terra / Medium. Exact runtime variant and effort were not exposed. Added peer-scoped location controls and expiry, responsive and keyboard refinements, opt-in audio, restrained connection feedback, progress announcements and export URL cleanup. Added simulated location and viewport checks and a device checklist.
- Simulated teardown and viewport cases are covered in the recorded runs. Device accessibility requires separate observation.
- Syntax checks (`node --check` on changed application JavaScript) and `git diff --check` completed; these are not test-suite or device results.

## 2026-12-12 — Step 15

- Codex running in the GPT-6 family. The user selected GPT-6.2 Sol / High. The runtime did not expose the exact variant or effort. Reviewed the committed Step 01–14 work and prepared functional and failure coverage for exact expiry, repeated teardown, isolated slow and paused recipients, and staged and streamed downloads. Added generated file fixtures, isolated local browser servers, and the CMD and real-device checklist in `Docs/TestGuide.md`.
- Changed JavaScript passed syntax, lint and formatting checks. Playwright listed 26 cases.

## 2026-12-12 — Step 16

- Codex (GPT-6 family); user selected GPT-6.1 Terra / Medium. Exact runtime variant and effort were not exposed. Prepared production bundle, page experience, transfer, memory, queue, cleanup and visual/accessibility measurement instructions; reviewed the current design source and recorded measurement limits. No speculative optimization.

## 2026-12-12 — Step 17

- Step 17 prompt requested GPT-6.2 Astra / Extra High. The thread now lists GPT-6.3 Astra / High. Reviewed authorization, transfers, signalling, media, dependencies and reachable Git history. Fixed local blocking, recovery expiry, location consent, call lifecycle, input and queue limits, and Redis error disclosure. Added regression cases and documented findings in `SECURITY.md`.
- JavaScript syntax and diff whitespace checked. No PR was open at the time of the workspace review.

## 2026-12-12 — Step 18

- User-selected GPT-6.2 Sol / Medium. The runtime did not independently expose the exact variant or effort. Updated the README, security and verification guidance, changelog and contest evidence. Added screenshot placeholders as requested and verified the version-bump run in GitHub.
- See the README for subsequent captures and the evidence pack for hosted status.

## 2026-12-12 — Step 19

- Codex (GPT-6 family). The user selected GPT-6.2 Sol / Medium. The runtime did not independently expose the exact variant or effort. Confirmed Steps 01–18 in Git, made Fluid Compute and the lockfile-based build explicit, excluded local env files from CLI uploads, and documented deployment and budget checks. Added regression cases for exact HTTPS origin and missing Redis configuration.
- Reviewed provider documentation. Changed JS passed syntax, lint and formatting checks. The user reports an existing deployment. The previously recorded domain could not be reached from this environment.

## 2026-12-12 — Step 20

- GPT-6 Luna / Low (user-selected). Added push and pull-request GitHub Actions CI for npm ci, lint, unit/integration tests, build and configured Chromium Playwright; added the `verify-bloop` repository skill and updated verification, README and evidence guidance. No production secrets or paid automation.
- See [Actions results](EvidencePack.md#recorded-runs) for subsequent runs.

## 2026-12-12 — Step 21

- GPT-6 Luna / Low (user-selected). Reviewed the blueprint, working rules, README, test guide, evidence pack, requirements, deployment notes and reachable Git history. Added a submission readiness checklist and a 90-second demo outline with explicit evidence limits, plus exact local verification and manual checks.
- Confirmed the configured remote and evidence links consistently use the Bloop repository URL. No feature work or publication performed.

## 2026-12-12 — Live link form cleanup

- Moved expiry and permissions under More options, put the password behind a Set a password checkbox, showed Local recovery data only when a checkpoint exists, and updated the affected e2e steps.
- Live session view: files and invitation moved to the left column, call and message panels open one at a time (a live call stays open), and call controls styled.

## 2026-12-12 — Video-call live layout

- Live sessions now use a video-call layout. Left rail (about 20%): invitation link with Copy, Share and a QR popover (hover previews, click pins, Escape or an outside click closes), then the file drop zone, chat, and people with file transfers. Right stage (about 80%): remote tiles in a grid (one fills the stage, two sit side by side, three or more put two on top with the remainder centred beneath), your own view small at the bottom right, and a control bar. Devices and local preview moved into a small settings panel on the stage. On small screens the stage comes first and the rail stacks below.
- The call and message panels are no longer collapsible accordions. "Allow me to send files" is now checked by default for Connect and Call so dropped files are offered to everyone on the call. Recipients still approve and request each file.
- Changed `SessionPanel.js`, `CallPanel.js`, `RoomPanel.js`, their CSS and a new `LiveLayout.css`. Updated the Room and Calls e2e steps that clicked the old panel summaries.

## 2026-12-12 — Logo and avatar on the live stage

- While a session is live, the Bloop logo moves to the bottom-left of the video stage and the profile avatar sits to the right of the Devices and preview menu, so the top bar is hidden and the stage gets more vertical space. The real logo link and avatar button are moved (not copied), so the profile dialog keeps working, and they return to the top bar when the session closes.
- Added fades: the top bar fades out as the live view opens, the logo and avatar fade in on the stage, and the top bar fades back in on exit. All are skipped under reduced motion.
- Changed `SessionPanel.js` and `LiveLayout.css`. The control bar and toasts gain side padding so they don't sit under the logo or avatar.
- Removed the "Preview a local file" feature from the call settings, since it only played a file locally and had no bearing on calls. The menu is now just **Devices** (microphone and camera). Dropped the `LocalPreview.js` module, its import, markup and cleanup calls in `CallPanel.js`, and its `.local-preview` styles in `CallPanel.css`. Removed the matching lines from `TestGuide.md`, `Architecture.md`, `Design.md` and `Requirements.md`. No e2e or unit test referenced it. `LocalPreview.js` itself must be deleted by the user (`del web\src\media\LocalPreview.js`).

- The invitation QR popover no longer opens on mouse hover. It opens only when **Show QR code** is clicked, and closes on a second click, Escape or a click outside. Removed the unused hover state from `SessionPanel.js`.
- Renamed the owner's **Emergency stop session** button to **Stop session** (and the matching hint in the block-device error). Updated the Calls, Room, Sharing and Connection e2e steps that click it, plus two `TestGuide.md` lines. Other docs may still use the old name.
- The join page now shows the password field only when the sender set a password. Links for protected sessions end in a `.p` display hint (`#room.token.p`); the server ignores it and still checks the password itself. If a link lacks the hint but the session is protected, the first failed join reveals the field. The field label is now just **Password**. Changed `Invite.js`, `SessionPanel.js`, `Sharing.spec.js` and `Invite.test.js` (new hint test). Docs that describe the invite format (`Protocol.md`) may need the `.p` note.
- The invitation card's Copy link, Share link and Show QR code buttons are now icon-only (inline Material-style SVG icons: copy, share, QR) in one row. Each keeps its accessible name through `aria-label` and a hover `title`, and the QR button's label still switches between Show and Hide. Changed `SessionPanel.js` and `LiveLayout.css`.

## 2026-12-12 — Expiry chevron and icon call controls

- **Link expiry** now sits in a `.select-wrap` that draws the same chevron as **More options** (a real `::after` identical to `summary::after`, turning up while the list has focus) instead of the browser's filled triangle. Changed `SessionPanel.js` and `Shell.css`. Other selects keep their existing gradient chevron.
- The call bar's microphone, camera and screen-share buttons are icon-only (inline SVG, same style as Copy, Share and QR). Each keeps its accessible name through `aria-label` and a hover `title`, so the labels the e2e steps use (Mute microphone, Turn camera off, Share screen and so on) are unchanged. Muted or off controls show a slashed icon on a red tint; screen sharing shows a stop icon. **End call** stays as text. Changed `CallPanel.js` and `CallPanel.css`.
- Removed the **Include screen audio where available** checkbox. Screen share now always asks the browser for audio, so the browser's own picker offers its share-audio choice, as other video-call sites do. Removed the "no shared audio" notice in `LocalMedia.js` because sharing without audio is a normal choice. Dropped the dead `.approval-choice` call-bar rules from `CallPanel.css` and `LiveLayout.css`. Calls e2e now expects `displayAudio` to be `true`.

## 2026-12-12 — Simpler messages and location sharing

- **Messages** are now one row: a **To** list (Everyone by default, or one person, like a video call's chat), a message box (Enter sends, Shift+Enter adds a line) and a round Material send icon. Removed the Format list, the "Read clipboard into draft" button, the always-visible help paragraph and the per-message **Send read receipt** button (delivered status is still shown; the protocol still accepts read receipts). A message that is only a web address is sent as a link; everything else is text. Each message has a small copy icon, and **Export recent messages** is now a download icon in the panel header. Same accessible names as before, except the removed controls.
- **Location** is a pin icon next to send. It uses the same **To** list: Everyone, one person, or the sender. One tap shares a live location for 15 minutes and the pin turns into a filled stop button; the status line says who is receiving it. Removed the Share location box with its Device, Share and Keep-location-for lists and the Stop button. Only the To choice made when sharing starts is used, so changing the list later does not redirect it. Everyone means every device with location permission.
- Protocol: `location` and `location-stop` frames accept an optional `audience` and, on group frames relayed by the sender, an `author`, validated like group messages. A guest's group location is relayed by the sender to the other guests who have location permission and is never echoed back; the sender's own group location goes straight to each allowed guest. Received locations are keyed by author, so each person's pin updates in place. Changed `RoomPanel.js`, `RoomPanel.css`, `RoomConversation.js` and `RoomProtocol.js`.
- Tests: updated `RoomConversation.test.js` (location entries now carry `peerId` and an optional `name`; new group-relay and frame tests), `Room.spec.js` and `Calls.spec.js` for the new controls. Docs that describe the old Format list, read receipts or location box (`TestGuide.md`, `Protocol.md`, `Design.md`) may need a pass.

## 2026-12-12 — Fullscreen moved to the call bar

- The **Fullscreen** button no longer floats over each video (where it overlapped the Devices menu). It is now an icon button in the bottom call bar, next to microphone, camera and screen share, and switches to **Exit fullscreen** while on. It fullscreens the whole call panel, so the controls stay available. It is hidden in browsers that can't fullscreen an element (for example iPhone Safari). A call ending, or the session closing, leaves fullscreen.
- Removed the per-video button, its hover and fullscreen styles and the `webkitEnterFullscreen` fallback. Changed `CallPanel.js` and `CallPanel.css`. No test referenced the old button.

## 2026-12-12 — Centred decision prompts for joins and files

- Join requests and incoming file offers no longer live in the left rail, where the sender had to scroll to find them. They now appear as a centred pill near the top of the screen, like a video call's "someone wants to join" notice. A join pill shows the device's self-declared name with **Admit** and **Deny**; **More options** expands the per-device permissions (messages, location, calls and screen sharing, send files, receive files). A file pill shows the sender, file name and size with **Accept** and **Decline**; **More options** holds the disk-recovery choice. Several requests stack. The stack is a manual popover, so it sits in the top layer above the stage, rail and profile menu, and names and file names are inserted as text only.
- New `ApprovalPrompts.js` and `ApprovalPrompts.css`. `SessionPanel.js` shows the join pill for pending devices and the file pill through a new `onOffer` callback, and no longer renders Approve and Deny buttons in the rail. Rows still waiting for approval are hidden in the rail and the list stays hidden until someone has been let in. `TransferPanel.js` no longer renders the in-rail **Accept for download** button or recovery checkbox; it reports offers and exposes `accept(recover)`. The accessible name of the file pill's accept button is still **Accept for download**. Removed the old pink pending styles from `LiveLayout.css`.
- Tests: the Connection, Sharing, Room, Recovery and Calls e2e steps now click **Admit** (exact) instead of **Approve**, and open **More options** before ticking a permission or the disk-recovery box. The Approve request and Reject request buttons for sharing requests in the messages panel are unchanged.

## 2026-12-12 — Icon-only End call, logo inside the video, name-only tiles

- **End call** is now an icon-only red button (inline hang-up SVG, same size as the other call controls) on every screen size, so the bar fits on one row on phones. It keeps the accessible name **End call**. I used a drawn icon rather than an emoji so it matches the other controls and looks the same on every device.
- The Bloop logo moved from the bottom of the stage panel into the video area: it is now a grid item of the call panel at the bottom-left of the video, so it no longer sits beside the controls. Removed the call-bar side padding that made room for it, so the controls are centred. The logo is also inside fullscreen now.
- Participant tiles show only the person's name (like Meet). The "Sender · Microphone on/off" text is gone; a small slashed-microphone icon (accessible name **Microphone off**) appears next to the name only while that person is muted. Connection states ("Connecting media…", "Reconnecting media…") are still shown after the name.
- Changed `CallPanel.js`, `CallPanel.css`, `SessionPanel.js`, `LiveLayout.css` and `Calls.spec.js` (new `mutedIcon` helper replaces the three text checks).

## 2026-12-12 — Signalling dot and names at the top right

- Signalling is a green or red dot at the top left of the stage; hover, focus or tap shows the text. A routine renewal stays green. Messages and errors now sit below the dot.
- Participant names moved from the bottom left, where the logo covered them, to the top right of each tile. The top-right tile's name sits below the Devices menu and profile avatar.
- Changed `LiveLayout.css`, `CallPanel.css` and `SessionPanel.js`. The existing e2e text check for "Signalling connected." still applies.

## 2026-12-12 — Send, Call and Connect do different things

- Send is files only (no call stage, chat or location). Call is calls and screen sharing only (no files, chat or location). Connect keeps every option.
- Send and Call sessions use a fixed permission list, so their options and join prompt no longer offer permission checkboxes. Their invite links end in `.s` or `.c` so the joining device shows the same layout.
- Changed `SessionPanel.js`, `Invite.js`, `LiveLayout.css`, `Invite.test.js` and `Calls.spec.js` (steps that need chat or files now start from Connect).

## 2026-12-12 — Styled list of picked files

- Each picked file is now a row with its name and a round × button, in place of a bullet and a large Remove button. The button keeps the accessible name "Remove <path>".
- Changed `FileSelectionPanel.js`, `Shell.css` and `LiveLayout.css`.

## 2026-12-12 — One-tap download of shared files

- The receiver now sees every shared file in a list, each with a download button, in place of the dropdown and **Request file**. Tapping it starts the download with no second Accept prompt. Files the receiver did not ask for still prompt.
- Disk recovery moved from the Accept prompt to a collapsed **Options** under the list, off by default.
- Changed `TransferPanel.js`, `TransferPair.js`, `Shell.css`, `Sharing.spec.js` and `Recovery.spec.js`.

## 2026-12-12 — E2E selector fix after first run

- First user-run `npm run test:e2e`: 16 passed, 10 failed. Two Sharing streaming cases and the Firefox branch of the Connection spec used `page.locator("[data-source]")`, which also matches the hidden local `camera` and `screen` video figures in the call panel (strict-mode violation). Both now use `input[data-source]`, as `Calls.spec.js` already did. Test-only change; no application code changed.
- The Calls specs' `openRoom` read the invitation link before the page had filled it, so the guest navigated to `/` with an empty link and never saw **Join session** (proven from the Playwright trace). It now waits for the link first, as the other specs do. Test-only change.
- The Connection WebKit guest shows the app's "can’t open a WebRTC connection" message, so the form is hidden; the app is behaving as designed and this Playwright WebKit build has no usable WebRTC (trace DOM). The case now skips when the guest lacks WebRTC.
- Second user run (2 workers): 22 passed, 3 failed, 1 skipped (WebKit). Recovery "two rebuilds" and the Sharing streaming cases now pass.
- Calls teardown cycle 2 reused a guest still on `/join` and navigated to a link differing only by fragment, which is a same-document navigation, so the page never reloaded and showed no **Join session**. The test now reloads after `goto`. Test-only.
- Sharing QR: the wrong-password join alert was still empty after the 5 s default (join runs a scrypt check on the server); the assertion now waits 15 s like the next one. Connection Firefox timed out at 95 s but had already reached the transfer receipt and passes in 44 s with one worker; its timeout is now 150 s. Both are timing changes under load, not proven causes.
- Third user run (2 workers): 24 passed, 1 failed, 1 skipped. All Calls, Connection (Firefox), Recovery, Room and Sharing cases passed; WebKit skipped.
- Shell "change their avatar" failed about 1 run in 5: the first avatar is random, and when it already was Avatar 3 the test's `check()` fired no change event (seed 146253632 mod 5 = 2). The test now picks an avatar different from the current one. Test-only.

## 2026-12-12 — Show/hide eye on password fields

- The password field now has an eye button that shows or hides what was typed. It covers both places a password is typed, **Set a password** when creating a link and **Password** when joining, because both use the one input. It hides again on submit and when **Set a password** is unticked, and its state is announced with `aria-pressed`.
- Added `PasswordToggle.js` and `PasswordField.css`; changed `SessionPanel.js`.

## 2026-12-12 — Red hover on the scanner close button

- The × in the Scan panel had no hover colour of its own: it only got the plain surface background and the faint hover overlay all buttons share. The red hover existed only for removing a picked file. It now turns red on hover and keyboard focus, using the same `--error` and `--background` colours.
- Changed `Shell.css`.

## 2026-12-12 — More vivid light theme

- The light palette looked washed out: tiles, containers and the page differed by only a few percent of lightness, and the primary violet was greyish. Light-mode values only are now more saturated and further apart: stronger violet primary, deeper containers, tiles and surfaces, richer pink and mint, darker text and secondary text. Dark values are unchanged.
- Changed `Shell.css`, `Expressive.css` and the token table in `Docs/Design.md`.
- Contrast was estimated by hand for the main text and icon pairs, not measured with a tool. A check with a contrast tool and a visual check in light mode are pending user run.

## 2026-12-12 — Theme picker selection is a full pill

- The selected option in the System / Light / Dark picker had squarer corners (1rem in `Shell.css`, 0.9rem in `Expressive.css`) than the 2rem container. It now uses 2rem like the container, so it is a full pill.
- Changed `Shell.css` and `Expressive.css`.

## 2026-12-12 — Scanner camera view: one close button on the preview

- While the camera is live, the camera, image and close buttons are hidden and only the preview shows, with one × in its top-right corner (accessible name "Stop camera"). It turns the camera off and returns to the camera / image / close choices. Escape does the same while the camera is live, and closes the scanner from the choices. When a QR code is found the camera stops and the choices return with **Open invitation**.
- The light-theme e2e assertion in `Shell.spec.js` still expected the old background `rgb(250, 248, 255)`; it now expects `rgb(245, 239, 255)` after the palette change. Test-only.
- Changed `InviteScanner.js`, `Shell.css` and `Shell.spec.js`.

## 2026-12-12 — Chevron on the welcome Continue button

- The → after **Continue** is replaced by a right-facing chevron. It is an inline svg about as tall as the label's capitals, with no hover movement. It is decorative (`aria-hidden`), so the button's accessible name is unchanged.
- First version was a rotated CSS border: too small and off-centre, and the old arrow's hover slide moved it into the button's clipped edge. Replaced by the svg, which that rule does not match.
- Spacing: the gap between the label and the chevron went from 0.15rem to 0.4rem, and the Continue button's side padding from 1.5rem to 2rem on the left and 1.75rem on the right.
- Changed `Main.js` and `Shell.css`.

## 2026-12-12 — Three new avatars

- Added `Avatars/6.png`, `7.png` and `8.png` to the picker, for eight in total. The picker is now a four-column grid (two rows of four) that shrinks on narrow screens. The avatar e2e test now counts eight.
- A saved avatar chosen from the picker is unchanged. A profile that never chose one may show a different avatar, because the random seed is now divided by eight.
- Changed `Main.js`, `Shell.css` and `Shell.spec.js`.

## 2026-12-12 — Sharper header logo

- The header logo looked soft, most likely because the browser was shrinking the 3012×3413 `Bloop.png` to about 132 px wide. It now uses pre-resized `BloopLogo1x.png`, `BloopLogo2x.png` and `BloopLogo3x.png` through `srcset`. `Bloop.png` remains the favicon.
- Changed `index.html`; added the three logo files (user saves them into `web/src`).

## 2026-12-12 — Hosted health check

- User ran `curl.exe -i https://bloop-flame.vercel.app/api/health` at 15:19 GMT: HTTP 200, `{"status":"ok"}`, `Cache-Control: no-store`. The server started and Redis answered.
- Creating a link, joining from a second device and transferring a file are still pending.
- Changed `EvidencePack.md` and this log.

## 2026-12-12 — Time greeting and tappable Jane

- The home heading now greets by local time (morning, afternoon, evening, or "Hello" at night) on a smaller line above the name. Tapping Jane on the home screen makes her wiggle and say a random line; reduced motion skips the wiggle.
- Updated browser tests for the new greeting. `Shell.spec.js` also now skips the first-visit intro, which its older tests did not expect.
- Changed `Main.js`, `Shell.css`, `Shell.spec.js`, `Calls.spec.js`; added `Greeting.js`, `Jane.js` and `Greeting.test.js`.

## 2026-12-12 — Help and About

- Added two pill buttons under the home greeting (below the action tiles on small screens). **Help** opens a dialog that explains Send, Connect, Call, Scan and the profile button, the link options, and common questions. **About** shows who built Bloop (Joel Jolly, linked to the portfolio), a short line, and the version, which is the same `Version.json` value the profile shows.
- The dialogs are built on first open by `InfoDialogs.js`. Small screens keep the bottom-sheet style; larger screens centre them. Their scrollbar is a slim themed pill (WebKit/Blink pseudo-elements, with a thin themed bar in Firefox).
- Changed `Main.js` and `Shell.spec.js`; added `InfoDialogs.js` and `InfoDialogs.css`.

## 2026-12-12 — Tampering protection

- Once two browsers connect, each connection row shows four emojis (`SafetyCode.js`). It is **optional and off by default**: the sender ticks "Tampering protection" under More options (a plain checkbox like the others; the full explanation lives in Help), and the invitation link then carries a `.t` display hint so guests see the emojis too. With it off, nothing is computed or shown and the link is unchanged. Each browser hashes the two DTLS certificate fingerprints from its negotiated descriptions with SHA-256 (Web Crypto), sorts the two sides so both get the same result, and maps the first four bytes onto a 256-emoji alphabet. If signalling is altered so the fingerprints differ between the two sides, the codes differ. An **i** button beside the emojis on a live connection opens a dialog that explains how to compare them, and Help has a full "Tampering protection" section.
- Limits, stated in `Docs/ThreatModel.md`: the code is about 32 bits, so it is a quick human check and not a proof. It does not say who the person is, and a compromised origin could change the client code that shows it.
- `PeerConnection` gained a read-only `descriptions` getter. `ConnectionSession` computes the code when a connection comes up, keeps it across a brief reconnect and clears it on rebuild or failure.
- Changed `PeerConnection.js`, `ConnectionSession.js`, `SessionPanel.js`, `Invite.js`, `InfoDialogs.js`, `InfoDialogs.css`, `Connection.spec.js`, `Invite.test.js`, `Protocol.md`, `ThreatModel.md` and `CHANGELOG.md`; added `SafetyCode.js`, `SafetyCheck.css` and `SafetyCode.test.js`.

## 2026-12-12 — First-visit intro and welcome celebration

- New visitors at `/` now see a short intro before the name step: three steps with Jane (hello; no account and no cloud copy of your files; you choose what is shared, approve every guest and links expire), a progress pill and a caption from Jane on each step. **Skip intro** is always shown. Finishing or skipping is remembered in `localStorage` (`bloop.introSeen`), or for the visit only when storage is blocked. Invitation links (`/join`) skip the intro and go straight to the name.
- The name step now reads "One last thing…" and says the name can be changed at any time. After the name is saved, a first visit shows "Lovely to meet you, {name}!" with Jane hopping and a confetti burst, then the home screen when the person taps **Let’s go**. It does not advance on a timer, so it can be read at any pace. Invited guests skip the celebration. Motion respects reduced-motion (the global rule leaves the confetti hidden).
- The wording makes no unsupported claims, and nothing is scarce or urgent.
- Fixed the cramped **Continue** chevron: the button could shrink in its flex row so its content spilled past the padding. It is now `flex: none`.
- Tests: `LocalApp.js` exports `skipIntro`, used by every spec's `onboard` helper. `Shell.spec.js` walks the intro and the celebration in the first-visit test, and its helper clicks **Let’s go**.
- Added `Intro.js` and `Intro.css`; changed `Main.js`, `Shell.css`, `LocalApp.js` and the six e2e specs.

## 2026-12-13 — Drop anywhere

- Dragging files anywhere over the window now shows a drop zone with Jane. Her eyes follow the pointer (an SVG laid over `Mascot.png`), springs drive the pop-in, lean and squish, and a drop gives her closed happy eyes and a squish. Reduced motion keeps only the pointer-following eyes.
- On home a drop opens Send with the files selected. In Send or Connect it adds to the shared files. Calls, guests without send permission, an unfinished profile and open dialogs show a short reason instead.
- The drop handling moved from the file picker's box to the window, so there is one path for dropped files.
- Added `web/src/drop/` (`DropZone.js`, `DropZone.css`, `JaneFace.js`, `Motion.js`), `Motion.test.js` and `Drop.spec.js`; changed `Main.js`, `SessionPanel.js`, `FileSelectionPanel.js`, `Shell.css` and `Design.md`.
- Verification: the drop zone alone was checked in a headless Chromium harness with synthetic drags.

## 2026-12-13 — Receiver preview before accept

- The incoming file prompt now shows a small picture of what is being offered: an image, a video frame or a PDF's first page. It is labelled as the sender's picture, which may not match the file.
- The sender draws a JPEG of at most 192 px and 16 KiB when it pushes a file, and sends it as ordered `preview` control frames after the `offer`. The receiver validates every frame, accepts only a JPEG whose header size matches, and shows it from a Blob URL that is released with the prompt. Files a receiver requested from a shared list are not previewed. Nothing is drawn, and nothing is sent, when the file is unsupported, too large, slow to draw or the control limit is too small.
- PDF first pages use a dynamic import of `pdfjs-dist`. The current package manifest pins 6.5.438 and the CI build on d30aa8d completed.
- Added `PreviewFrame.js` and `FilePreview.js`; changed `TransferPair.js`, `TransferPanel.js`, `SessionPanel.js`, `ApprovalPrompts.js`, `ApprovalPrompts.css`, `Protocol.md`, `ThreatModel.md` and `CHANGELOG.md`. Added `PreviewFrame.test.js` and five cases in `TransferPair.test.js`

## 2026-12-13 — Friendly message when browsers can’t connect

- When a browser connection fails, the device row now says “Couldn’t connect these two devices directly” and, under it, a calm explanation: this can happen when both devices are on the same Wi-Fi or on a work or school network that blocks direct connections, the file is fine, try Retry first, then mobile data or a phone hotspot. It never states a cause as fact, because a browser cannot see which network the other device is on.
- **Retry connection** stays the main action and now has a 44 px target. The explanation sits in an always-present `role="status"` paragraph, uses no motion and follows the existing card styling.
- The message adds one truthful relay line. It says the relay is on only when the server reported that it can issue a credential (`ConnectionSession.relayAvailable`, from the signalling ticket), and otherwise says the relay isn’t available right now. This covers the case where the zero-overage guard keeps the relay off.
- Added a Judge quick start to `README.md`. Not done: tailoring the wording from the candidate types the browser reports, which was optional and would need changes in `PeerConnection.js`. No relay or TURN code changed.
- Added `ConnectionHelp.js`, `ConnectionHelp.css` and `ConnectionHelp.test.js`; changed `SessionPanel.js`, `ConnectionSession.js`, `README.md`, `CHANGELOG.md` and `Docs/TestGuide.md`.

## 2026-12-13 — Same-network hint

- The server now tells each client, per grant, whether both devices reached it from one public address: `network` is `same`, `different` or `unknown`. Each device's address is stored only as a per-room hash on the peer record, so it lives and expires with the room. Neither the address nor the hash is sent to anyone. Missing data gives `unknown` and never an error.
- The failed-connection message uses it: when `same`, it says the devices may be on the same network and that some networks block direct connections between devices. Otherwise it keeps the generic wording. The sender also sees “Testing on one computer? Open the invite link in a second tab.”, because only the sender has the link. The hint changes wording only, never authorization, ICE or retry behaviour.
- Not done, on purpose: no connection details panel, no browser-side probe of STUN or mDNS, no early “still connecting” line, no address guessing.
- Added `tests/integration/Network.test.js`; changed `Sessions.js`, `Mailbox.js`, `App.js`, `ConnectionSession.js`, `ConnectionHelp.js`, `SessionPanel.js`, `ConnectionHelp.test.js`, `Protocol.md`, `ThreatModel.md`, `TestGuide.md` and `CHANGELOG.md`.
- A hash of an IPv4 address is guessable, so the hint should not be described as anonymous.

## 2026-12-13 — Tampering protection on the receiver

- Fixed: a guest never saw the four emojis. Submitting the join form reset the choice read from the invitation link to off. A guest now keeps the link's choice.
- Removed the info button beside “Tampering protection” and its now unused dialog. The explanation stays in Help.
- Changed `SessionPanel.js`, `InfoDialogs.js`, `InfoDialogs.css`, `Connection.spec.js` and `CHANGELOG.md`.

## 2026-12-13 — Side column order

- The side column now runs header, invitation, **Files** (picker and each person's transfers, labelled by name), chat, then people. The header and invitation are unchanged.
- A person's row shows the name, their four emojis, then Block device. The emoji box, its title and its note were removed.
- Changed `SessionPanel.js`, `LiveLayout.css`, `Shell.css`, `SafetyCheck.css` and `CHANGELOG.md`.

## 2026-12-13 — User test run and browser test fix

- User-reported results from Windows PowerShell (Node version not reported):
  - `npm run lint`: passed.
  - `npm run format:check`: failed on six files (`PreviewFrame.test.js`, `SafetyCode.test.js`, `TransferPair.test.js`, `Intro.js`, `PreviewFrame.js`, `TransferPair.js`).
  - `npm test`: 122 tests, 120 passed, 0 failed, 2 skipped (live fragment exchange and two-client Redis).
  - `npm run test:e2e`: build passed (main script 59.17 kB gzip, CSS 13.73 kB gzip). Browser tests: 32 run, 20 passed, 12 failed.
- Cause found by reading the code: the two-device tests did not click **Let’s go** on the screen shown after a first visit, so they timed out waiting for the home buttons. Added that step to the onboarding helper in `Calls.spec.js`, `Connection.spec.js`, `Recovery.spec.js`, `Room.spec.js` and `Sharing.spec.js`.

- User rerun of the browser tests (13 December): 32 tests, 29 passed, 2 failed, 1 skipped (Chromium with WebKit). The Chromium with Firefox case passed, including matching emojis on both devices.
- Failed: the call test (the other device still showed **Microphone off** after unmuting) and disk recovery with a corrupt prefix (no bytes received within 30 seconds; the sender still showed **Checking source identity…**). The cause of each is not yet known.
- User ran each failed case alone with one worker, three times: the call test passed 3 of 3 and the corrupt-prefix recovery test passed 3 of 3. The earlier failures may be timing under parallel load; that has not been proven. Format check and lint have not been reported since the test-helper change.
- Moved the local-storage startup notice from `Runtime.js` to `Start.js` and `Dev.js`, so it prints when the app is started and not for every test server. Not run.
- Set Playwright to one worker in `playwright.config.js`, to reduce timeouts from parallel load. Not run.

## 2026-12-13 — Missing-page screen

- Added `web/404.html`, `NotFound.js` and `NotFound.css`, built as a second Vite page. Vercel serves it for unknown addresses; `Start.js` and the test server return it with status 404, and the Vite dev server rewrites unknown page visits to it.
- Added a browser case in `Shell.spec.js`.

## 2026-12-13 — Screen awake, time left and no bubbles

- Added `WakeLock.js` so the screen stays on during a live session, and `TimeLeft.js` for transfer estimates, with a unit test for each.
- Removed the soap bubbles and pop counter from the missing-page screen and updated its browser case.
- Verification: copies of the two new modules passed a two-case Node test outside the repository.

## 2026-12-13 — Total selection size

- The selection status now reads like "3 selected · 240.5 MiB". Changed `FileSelectionPanel.js` and exported the size formatter from `TransferPanel.js`.

## 2026-12-13 — File thumbnails and Clear selection style

- Added `Thumbnails.js`, `ShareThumbnails.js` and `Thumbnails.css`. The shared list now exchanges thumbnails with `thumbRequest`, `thumbPart` and `thumbNone` control messages. Recipients with send permission from the sender see them before downloading.
- Restyled Clear selection, which matched its card's background.
- Added a unit case to `TransferPair.test.js`.
- Verification: a copy of the thumbnail exchange logic passed one Node case outside the repository, with a stand-in for the frame module.

## 2026-12-13 — Release preparation

- Codex (GPT-6.3 Astra / Medium, thread setting). Added the [release checklist](FinalRelease.md) and updated the evidence, README, protocol and audit notes. The maintainer plans to publish on submission day.
- User transcript on Node 26.13.0 showed no lint errors, a successful build, 123 unit/integration passes and two skips, and zero npm audit findings. Prettier flagged WakeLock.js and ShareThumbnails.js. Playwright had 31 passes, one avatar selection failure and one WebKit skip.
- [CI run 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) failed at checkout. CI 52 later passed.

## 2026-12-13 — Step 29

- Codex (GPT-6.3 Astra / Medium, thread setting). Formatted WakeLock.js and ShareThumbnails.js. Saved the original Playwright report. A forced click during panel expansion likely missed Avatar 6. The test now uses normal actionability checks and verifies the saved choice in the header and reopened profile.
- [CI 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) used checkout v4 and failed three fetches of the 64-character SHA. The [version job](https://github.com/withinJoel/Bloop/actions/runs/49105882990) used v7 with SHA-256 and succeeded on the same push. Switched CI to v7, kept the event revision, added formatting and aligned CI and the skill on all three browsers. Version workflow unchanged.
- On 13 December the maintainer reported 10 consecutive passes in 1.5 minutes for the focused avatar test with one worker. The subsequent Windows suite passed this case.

## 2026-12-13 — Transfer and session regression tests

- Codex (GPT-6.3 Astra / Medium, thread setting). Added nine tests for file read limits and recovery, byte integrity, mismatched receipts, failed writes, concurrent approvals, room isolation and guest departure. Updated the focused checks in the test guide.

## 2026-12-13 — Calls, location, chat and browser regression tests

- Codex (GPT-6.3 Astra / Medium, thread setting). Added 24 unit cases for media capture, location watches and chat, plus five Playwright cases for saved profiles and invitations. Updated the test guide.

## 2026-12-13 — Submission evidence

- Codex (GPT-6.3 Astra / Medium, thread setting) used verify-bloop and GitHub job logs to reconcile CI with the version bump. Captured local Chromium views with sample data, revised the README and demo, and linked five engineering decisions to evidence. Added an optional comparative walkthrough.
- [CI 52](https://github.com/withinJoel/Bloop/actions/runs/49113938412/job/151079809285) on d12dab8 recorded 156 unit and integration passes, 2 service skips and 38 browser passes. No new local suite run. See the subsequent Windows results below. Hosted transfers, physical devices and user research require separate evidence.

## 2026-12-13 — In-app Help

- Codex (GPT-6.3 Astra / Medium, thread setting) added illustrated Jane walkthroughs for the four home actions, corrected Scan instructions and added Playwright coverage.
- 2026-12-13 — Codex (GPT-6.3 Astra / Medium, thread setting) replaced the standalone guide with 24 individual FAQ animations, replay controls and still illustrations for reduced motion. Updated Playwright coverage.
- 2026-12-13 — Codex (GPT-6.3 Astra / Medium, thread setting) organized 32 Help answers into seven searchable topics with larger headings, desktop navigation, a mobile picker and eight new Jane scenes. Updated Playwright cases.
- 2026-12-13 — Codex (GPT-6.3 Astra / Medium, thread setting) audited live UI handlers and expanded Help to 49 illustrated FAQs in nine topics. Traced file thumbnails and camera/screen self-views separately from the retired file player. Added Playwright checks for previews and search.

## 2026-12-13 — Recovery and evidence reconciliation

- GPT-6.3 Astra / Medium (Codex thread setting). Reconciled prompts, model selections, GitHub PRs and CI with the maintainer’s Windows transcript. Lint and formatting passed, unit/integration had 156 passes and two service skips, Playwright had 39 passes, one WebKit skip and one two-rebuild timeout. CI on d30aa8d recorded three recovery timeouts.
- Buffered early control messages until both channels open, guarded the closing-channel acknowledgement and removed the secondary download wait failure. Added two regression cases. Node syntax, ESLint and Prettier checks passed for all five changed JavaScript files on Node 26.13.0. [Focused verification](TestGuide.md#recovery-after-channel-startup) applies only to this patch.

## 2026-12-13 — Recovery confirmed and merges verified

- GPT-6.3 Astra / Medium (thread setting). Confirmed the maintainer merged PRs #1 and #2 on GitHub and updated the release checklist and evidence.
- The maintainer’s Windows build succeeded in 7.08 seconds. All three recovery browser tests passed in 1.9 minutes with one worker, including the previously timing-out two-rebuild case.
- 2026-12-13 — GPT-6.3 Astra / Medium (thread setting). Recorded the maintainer’s Windows unit results for PR #3. All 37 tests in PeerConnection and TransferPair passed with zero failures or skips in 2.68 seconds. Both new cases passed again in isolation in 222 ms.

## 2026-12-13 — Submission evidence after PR #3

- GPT-6.3 Astra / Medium (Codex thread setting). Linked three engineering decisions to code and tests, refreshed the README and prepared a device results sheet and Codex walkthrough.
- Verified PR #3 merged and read GitHub Actions logs for runs 70 and 71. Each recorded 158 unit and integration passes, two service skips and 41 browser passes. The hosted main asset matched version 2026.1213.13. Home, join and health returned HTTP 200. Interactive browser access was unavailable. Fresh local tests, hosted transfers and physical-device results remain pending.

## 2026-12-13 — Workflow and publication security

- GPT-6.3 Astra / Medium (Codex thread setting). Replaced the resolved findings table with a link to the fixes. Pinned checkout and setup-node to upstream commits used by run 71, scoped write access to versioning and disabled credential persistence in CI.
- Verified the local Git author and committer use GitHub noreply for future commits. Historical metadata remains unchanged and needs a publication decision. New workflow runs and local tests are pending.

## 2026-12-14 — File handoff and release evidence

- GPT-6 family, user-reported GPT-6.3 Astra / High. Checked the GFG rubric, relay costs, GitHub history and device captures. Used verify-bloop and the new check-bloop-evidence skill to update the walkthrough, model index, release checklist and [evidence pack](EvidencePack.md#release-evidence-checked-on-14-december).
- Traced application, test, worker and preview references. Removed the unlinked Expressive stylesheet and retired LocalPreview player. The stricter unused-argument scan found positional placeholders. Kept the 1,120-line mountSessionPanel function intact because its QR, renewal and teardown paths share state. Extended the QR browser case for hover, Escape and reopening.
- The skill validator, local link check, syntax, lint and focused formatting checks passed. Main CI 77 predates these changes. The hosted health response was ok. New local suite results and a full two-device retest remain pending.

## 2026-12-14 — Session panel refactor

- GPT-6 family, user-reported GPT-6.3 Astra / High. Moved peer status and connection detail formatting into ConnectionHelp.js. Added three unit cases covering approval priority, rounding, zero readings and stale or missing measurements.
- Syntax, ESLint, Prettier and diff checks passed. Unit and browser tests await maintainer results.

## 2026-12-14 — QR codes after a deployment

- GPT-6 family, user-reported GPT-6.3 Astra / High. The reported app and QR asset URLs returned 404 while both current assets returned 200. Bundled the QR encoder with the app and extended the sharing scenario to simulate unavailable JavaScript after link creation.
- Syntax, ESLint, Prettier and diff checks passed. An in-memory production build on Node 26.13.0 included the encoder in 79,328 gzip bytes of initial JavaScript and left scanning lazy. Maintainer tests and hosted verification of the fix remain pending.

## 2026-12-14 — Device results and deployment

- GPT-6 family, user-reported GPT-6.3 Astra / Medium. Updated the [verification record](EvidencePack.md#release-evidence-checked-on-14-december) with the maintainer’s confirmation that saved files opened, voice and video calls worked and expired invitations were rejected. Manual stop before expiry is a separate check.
- Confirmed hosted version `2026.1214.2` and health `ok`. Run 82 passed 161 unit and integration tests and 41 browser tests with two optional service skips. Documentation only, no local suite rerun.

## 2026-12-14 — Screenshot walkthrough

- GPT-6 family, user-reported GPT-6.3 Astra / Medium. Added a [judge walkthrough](Walkthrough.md) covering the desktop-to-phone transfer, guest approval, calls and onboarding. Included 34 original screenshots with maintainer approval, showing each distinct image once. Documentation only, no application tests rerun.

## 2026-12-14 — Hackathon review follow-up

- GPT-6 family, exact variant and effort unavailable. Updated connection advice and unit assertions, added a browser case for a forwarded invitation after manual stop, and clarified the user study, model records and demo.
- Checked PR #6, [main CI run 85 and hosted health](EvidencePack.md#main-and-hosted-health-baseline). Scheduled daily monitoring through 5 January. First scheduled result, volunteer feedback and device verification of manual stop remain pending.
- At the maintainer’s request Codex ran [Windows verification](EvidencePack.md#windows-review-branch-checks) on Node 24.22.1. Lint, formatting, build and all ten avatar repetitions passed. Unit and integration tests passed 162 with one Redis skip. Playwright passed 41 with one WebKit skip. npm audit reported zero known vulnerabilities.

## 2026-12-16 — Sender approval and judge walkthrough

- GPT-6 family, exact variant and reasoning effort unavailable. Made Send the main home action, added a copy assertion and revised the judge walkthrough, comparison, README, release guidance and architecture diagrams.
- Checked first-party competitor sources, local Markdown links, badge responses and static home layouts. The private workflow badge returned 404, so the README identifies verified run 85. Application tests and manual handoff checks await the maintainer.

## 2026-12-16 — README demo and documentation checks

- GPT-6 family, exact variant and effort unavailable. Captured the Send-first layouts and eight handoff states, added three engineering examples and expandable architecture notes, and wired a tracked Markdown link check into CI.
- Local Chromium on Windows with Node 26.13.0 downloaded the sample byte for byte and rejected a new join after stop. The first sandbox capture timed out before download. Reviewed all final frames for visible invite data. Full application tests remain pending.

## 2026-12-16 — Codex activity archive

- GPT-6.3 Astra / Medium. Matched 34 earlier chats to local sessions, documented Step 17’s requested and recorded settings, and kept the searchable transcripts outside Git.
- Request sums matched the session counters. Checked ZIP integrity, script syntax and agreement between HTML and JSON messages. Maintainer documentation and browser checks pending.

## 2026-12-16 — Hybrid encryption for live sharing

- GPT-6, reasoning effort unavailable. Added worker-based X-Wing key exchange, per-direction AES-GCM data channels, transcript-bound emoji codes, separate file ACK pacing, regression coverage and a simpler README. Media encryption is unchanged.
- Node 24.22.3 in-memory Vite compilation emitted the hybrid worker. An isolated Node profile of 550 batches of 15 full frames per run measured 65–144 MiB/s across four in-memory encrypt/decrypt runs. This excludes WebRTC, storage and file hashing. Application tests, browser throughput and independent security review are pending.

## 2026-12-16 — Apache 2.0 and file encryption comparison

- GPT-6, reasoning effort unavailable. Added Apache 2.0 and npm license metadata. Compared Bloop with FilePizza, ToffeeShare, Weblink and Miseshare using project documentation. Distinguished recorded traffic protection from access control and device recognition.
- Checked the official license hash, npm metadata, package formatting and all 285 local link targets on disk. The Git-based checker flags only the new LICENSE until staged. Maintainer checks and application tests remain pending.

## 2026-12-16 — Comparing sharing tools in Help

- GPT-6, Astra, High. Added a searchable Bloop basics comparison, a Jane illustration, mobile search coverage and a 50th answer. Prepared the encryption, license and comparison changes on a new branch for the requested draft PR.
- Changed-file lint, in-memory Vite compilation and all 286 tracked documentation links passed on Node 24.22.3 after staging LICENSE. Maintainer tests, actual browser transfer speeds and independent security review remain pending.

## 2026-12-16 — Backpressure during encryption

- GPT-6, Astra, High. [PR #13 CI](https://github.com/withinJoel/Bloop/actions/runs/49813527413) at f7cc05f passed the Node suite and 42 browser cases. The verified 256 MiB download measured 7.03 MiB/s on that runner. The simulated 100 MiB case timed out waiting for Pause.
- Rechecked available channel capacity after asynchronous reads and pacing. Retain the prepared frame until drain and cover the race with a unit case. Changed-file lint and formatting passed. Follow-up CI and maintainer checks pending.

## 2026-12-16 — Main release and Why use Bloop

- GPT-6, Astra, High. Pulled main through `9c3457c`. The maintainer merged PR #13 and reported that it works. Main run 103 at `f24f5df` passed 166 Node tests and 43 browser cases, with two live-service skips. The served client showed `2026.1216.3` and API health returned `ok`.
- Rewrote Help and the README around Bloop’s sender controls and experimental file encryption. Updated the release evidence, test guide and mobile FAQ case. Changed-file lint, all 304 local documentation links and the in-memory Vite bundle check passed. The revised FAQ still awaits browser verification.

## 2026-12-16 — FAQ feature comparison

- GPT-6, Astra, High. Added a searchable comparison of Bloop and four alternatives, checked published feature descriptions and updated the mobile Help case and manual guide. Unconfirmed features have a separate mark. Maintainer tests and visual checks pending.
- GPT-6, Astra, High. Led the FAQ and table with video and voice calls, live location, Tampering protection and hybrid post-quantum encryption. Added checks for the first five Bloop marks. Maintainer verification pending.
- GPT-6, Astra, High. Added the same 34-feature comparison to the README and a unit test to catch differences from Help. Maintainer tests and rendered Markdown review pending.

## 2026-12-16 — Connection comparison

- GPT-6.3 Astra, Medium (maintainer-reported). Expanded the optional comparison to 12 emojis with a new digest label and a QR-style button beside each connected name. Updated Help, threat notes and tests. Maintainer tests and device checks pending.

- GPT-6, Astra, Medium. Moved the 12 emojis into a hover, focus and tap popover. Updated Help, the walkthrough and browser checks. Maintainer tests and device checks pending.

## 2026-12-16 — Connection comparison protocol

- GPT-6, Astra, Medium. Added a three-message v2 commitment and reveal bound to the hybrid exchange. Updated protocol and threat notes, plus tests for altered fields, message order and legacy rejection. Maintainer tests, device checks and independent security review pending.

## 2026-12-16 — Sharing guide and session buttons

- GPT-6.3 Astra, Medium (maintainer-reported). Added [Help.pdf](Help.pdf) and reviewed all nine rendered pages. Added loading labels, screen reader announcements and a wave to the disabled create and join buttons. Added browser coverage for failed requests and reduced motion. Maintainer tests and device checks pending.

## 2026-12-16 — Security in Help

- GPT-6.3 Astra, Medium (maintainer-reported). Added a Security chapter to the PDF and five searchable, illustrated answers to in-app Help. Reviewed the rendered guide and checked PDF navigation. Updated browser coverage. Maintainer tests and device checks pending.
