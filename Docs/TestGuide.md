# Test Guide

See the [merged build checks](EvidencePack.md#hybrid-encryption-and-release-checks), [earlier device observations](EvidencePack.md#release-evidence-checked-on-14-december) and [release checklist](FinalRelease.md). The procedures below explain how to repeat checks.

## Hybrid encryption and transfer speed

Use Node 24.x. Preserve earlier failure traces before starting another Playwright run. The commands below use local services and the locked dependencies. The last command repeats the large uninterrupted download alone so that unrelated tests do not compete for disk and CPU.

```cmd
cd /d D:\Projects\Bloop
node -v
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
npm ci
npx --no-install playwright install chromium firefox webkit
node scripts\CheckDocumentation.js
npm run verify
npx --no-install playwright test tests/e2e/Sharing.spec.js -g "256 MiB" --workers=1 --repeat-each=3 --reporter=list --output=trace-speed
```

The 256 MiB case prints elapsed time and MiB/s from accepting the offer until the saved path is available. It reports speed only after checking size and SHA-256. Record all three results, the median, browser version and hardware. The 100 MiB case deliberately stalls the channel and pauses the transfer. Keep it out of throughput comparisons.

For a real-device comparison use the same sender, recipient, 256 MiB fixture, route, storage mode and browser versions on the previous build and this build. Keep both tabs foregrounded and compare three runs per build. Record admission-to-connected time separately from download time. Check responsiveness while chatting, pausing and resuming, including on a phone. Record any slowdown or failure before release. Local crypto throughput alone cannot predict end-to-end speed.

Enable tampering protection. Hover over the QR-style button beside each connected name. Move onto the popup, then away. It should stay open over the emojis and close when you leave. Check keyboard focus, Escape and tapping twice on mobile. Compare all 12 emojis in three rows of four on both screens. Check that each button toggles only its own code, that a disconnect hides it, and the connection details describe hybrid encryption. A fresh session should negotiate new keys. Verify the downloaded digest with `certutil -hashfile "path-to-file" SHA256` on both Windows devices. Pair a v1 client with a v2 client and check that no usable data connection or catalog appears. Reload both clients on v2 and compare again. Check that a blocked browser cannot resume. Never include a link, packet contents or keys in a report.

## Recovery after channel startup

On 13 December the maintainer reported 37 unit passes across both files, a successful production build and three recovery browser passes. The [run record](EvidencePack.md#recorded-runs) includes timings. These Windows CMD commands reproduce the checks. The filtered command repeats only the two new regressions.

```cmd
cd /d D:\Projects\Bloop
node --test tests\unit\PeerConnection.test.js tests\unit\TransferPair.test.js
node --test --test-name-pattern="early hybrid offer|closing control before an ACK" tests\unit\PeerConnection.test.js tests\unit\TransferPair.test.js
npm run build
npx --no-install playwright test tests/e2e/Recovery.spec.js --workers=1 --output=trace-recovery-startup
```

The two-rebuild case checks fresh IDs, durable offsets, saved SHA-256 and a receipt. The other cases reject a damaged prefix and remove checkpoints after revocation.

## Calls, location, chat and browser recovery

With Node 24.x, locked dependencies and Playwright browsers installed, run these focused checks from Windows CMD. Use a fresh output directory for each browser run so earlier failure reports stay available.

```cmd
cd /d D:\Projects\Bloop
node --test tests\unit\CallSession.test.js tests\unit\LocationShare.test.js tests\unit\RoomConversation.test.js
npm run build
npx --no-install playwright test tests/e2e/Shell.spec.js --output=trace-shell-%RANDOM%
```

The unit tests simulate device changes, location callbacks, message congestion and channel replacement. The browser cases exercise damaged profile recovery, theme fallback and reloading an invitation after its secret has been removed from the URL.

On two devices, mute the microphone and switch cameras. Check that audio stays muted and that stopping screen sharing leaves the call connected. Use a simulated location to confirm the other device loses the pin when sharing stops and can still receive chat.

## Focused transfer and session checks

With Node 24.x and the locked dependencies installed, run these tests in Windows CMD.

```cmd
cd /d D:\Projects\Bloop
node --test tests\unit\ReadScheduler.test.js tests\unit\TransferPair.test.js tests\integration\Sessions.test.js
```

The scheduler tests hold reads open to check concurrency, queue overflow and recovery after errors. The simulated transfers compare binary data and both peers’ digests with Node’s SHA-256, alter receipt fields and interrupt a staging write. The HTTP tests use two local app instances with one in-memory store to check concurrent approvals, room isolation and same-name guests leaving and rejoining.

For a browser check, join one room from two separate browser profiles using the same display name. Have one guest leave. Confirm the other can still download a small synthetic file and compare the source and saved copies with `fc /b "source.bin" "saved.bin"`. With approval enabled, confirm the returning guest needs approval again.

## Step 21 final submission verification

From Windows CMD, run from the repository root with Node 24.x. This performs the project's configured local verification; it does not prove hosted, separate-network, media-device or public-access behavior.

```cmd
cd /d D:\Projects\Bloop
node --version
git status --short --branch
git diff --check
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
npm ci
npx --no-install playwright install chromium firefox webkit
npm run verify
```

Report the first failing command and sanitized output, or the exact successful command list and skipped cases. Then complete the manual checks in [Deployment](Deployment.md#hosted-smoke-checks): publicly open the repository and evidence pack in a signed-out browser; verify the live URL and `/api/health`; test a wrong and correct password, approval, a small synthetic file with a digest comparison, screen sharing and stop; use a second device on cellular with Wi-Fi disabled; and record actual per-recipient and recovery behavior. Do not report any item as verified unless observed. A Vercel error, inaccessible private repository, or missing second network is a blocker to the corresponding submission claim.

Review [the release checklist](FinalRelease.md) and [demo script](EvidencePack.md#90-second-demo-story), check the screenshots and reconcile links before submitting. Confirm the [previously recorded fields and deadline](Requirements.md#gfg-build-with-codex-challenge) against the live form before entry.

## Current status

[Main CI run 103](EvidencePack.md#hybrid-encryption-and-release-checks) tested the merge of PR #13 before the new Help wording. The hosted invitation and two-client Redis cases skipped. Check those environments separately.

### Why use Bloop in Help

Check that the first five rows show ✓ for Bloop’s video calls, voice calls, live location sharing, optional Tampering protection and hybrid post-quantum encryption for files and messages. The introduction should explain how to compare 12 emojis over a separate trusted channel.

On a narrow screen and a desktop, open **Help → Bloop basics**. Search for `why use Bloop`, `approval filename`, `post quantum` and `ToffeeShare folder` in turn. Each search should find the same answer. Confirm approval before filenames, device blocking and the separate encryption explanation for calls.

Scroll the comparison by touch and keyboard in both themes. Check that the feature column and app headers stay visible, Miseshare is reachable and the dialog fits the screen. For sending a folder directly, expect ✓ for Bloop, FilePizza and Weblink, ✕ for ToffeeShare and — for Miseshare. Confirm a screen reader announces the headers and mark meanings. Check Jane with reduced motion on and off.

```cmd
npm run build
npx --no-install playwright test tests/e2e/Shell.spec.js -g "Help" --workers=1 --output=trace-help
```

## Step 18 documentation and evidence checks

Run `node scripts/CheckDocumentation.js` in a Git checkout after adding new assets to the index. CI runs this before dependency installation. It checks inline relative Markdown links and images against tracked paths with exact casing, plus Markdown heading fragments. External URLs, source line numbers and rendered diagrams need separate inspection.

In GitHub’s rendered README, check all eight GIF frames for readable labels and masked invitations. Open the stills and expand the sender, server and recipient sections with the keyboard.

Use Node 24.x and Windows CMD. Keep optional Redis and hosted checks disabled for the local run.

```cmd
cd /d D:\Projects\Bloop
node --version
git diff --check
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
npm ci
npx --no-install playwright install chromium firefox webkit
npm run verify
```

1. Preview the README and evidence pack. Open local document links and the commit and workflow links with repository access. Confirm that the version-bump run is described as version automation.
2. Follow the README's local quick start in two browser profiles. Use sample display names and a generated file. Check that approval, download and stop-sharing instructions match the app.
3. Use approved images with descriptive alt text. Check each capture for live invite links, readable QR codes, credentials, private names and personal content.
4. Report the first failing command or manual check, along with Node and browser versions and a sanitized error. Include skipped cases and any known limits when reporting a successful run.

## Step 20 CI and reusable Codex skill

[CI](../.github/workflows/ci.yml) runs on pushes and pull requests with read-only contents access and no production secrets. The [verification skill](../.agents/skills/verify-bloop/SKILL.md) and [release checklist](FinalRelease.md#2-verify-the-release-candidate) cover the local commands. CI adds Linux system dependencies for Chromium, Firefox and WebKit. The default page uses Chromium and Connection.spec.js launches the other two engines directly.

[Run 50](https://github.com/withinJoel/Bloop/actions/runs/49105882945) stopped at checkout. On the next push, confirm checkout initializes SHA-256 and checks out the event commit. Review lint, formatting, Node tests, build, browser installation and Playwright results, including skips. Record the run URL and distinguish the tested revision from any later version bump.

### Workflow security checks

Run in Windows CMD. Every action reference should end in a 40-character commit ID before its version comment.

```cmd
git diff --check
git grep -n "uses: actions/" -- .github/workflows
```

Compare the IDs with the upstream [checkout](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1) and [setup-node](https://github.com/actions/setup-node/commit/49933ea5288caeca8642d1e84afbd3f7d6820020) commits. Check the PR job log for those revisions, read-only contents access and a successful checkout with credential persistence disabled. After the next merge to main, verify that only the bump job has contents write access and that its commit changes only `web/src/Version.json`.

## Step 17 security and regression checks

See [findings and limitations](../SECURITY.md). Use Node 24.x and the Step 15 setup below if locked dependencies or Playwright engines are missing. Keep optional Redis and hosted tests disabled for this local run. The [npm advisory check](https://docs.npmjs.com/cli/v11/commands/npm-audit/) sends dependency metadata to the configured registry. Investigate each finding without applying automatic fixes. A failed registry request leaves the result unknown.

```cmd
cd /d D:\Projects\Bloop
node --version
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
git diff --check
npm audit --package-lock-only --ignore-scripts
npm run lint
npm test
npm run test:e2e -- --workers=1
```

For focused reruns, use the following commands. The live-origin and two-client Redis cases normally skip locally.

```cmd
node --test tests\integration\Sessions.test.js tests\integration\Signaling.test.js tests\unit\Invite.test.js tests\unit\FileFrame.test.js tests\unit\FileSelection.test.js tests\unit\FileSink.test.js tests\unit\TransferPair.test.js tests\unit\StreamingDownload.test.js tests\unit\RoomConversation.test.js tests\unit\LocationShare.test.js tests\unit\CallSession.test.js
npm run test:e2e -- Calls.spec.js Room.spec.js Recovery.spec.js Sharing.spec.js --workers=1
```

If [Gitleaks v8.19 or newer](https://github.com/gitleaks/gitleaks) is already available, independently rescan reachable history and the staged patch after staging. Treat tool absence as a skipped check. Keep matches private and report only rule, path, line and commit.

```cmd
where gitleaks
gitleaks git --redact=100 --log-opts="--all" .
gitleaks git --redact=100 --staged .
```

### Manual checks

Use disposable profiles and synthetic data. For a built loopback server, run `set "BLOOP_STORE=local"`, `set "TURN_ZERO_OVERAGE_APPROVED=false"`, `set "PORT=3000"` and `npm start` after building. Open `http://127.0.0.1:3000/` in two or three independent profiles. Stop the server with Ctrl+C.

1. Try a wrong password, pending approval and a foreign QR. Check for a generic denial, no premature catalog or capture, no navigation to the foreign site and no fragment after opening a valid link. Confirm no invite, bearer, chat or coordinates in localStorage. Verify CSP, no-referrer and no-store on the built page.
2. Approve a messages-only peer. Location controls should stay hidden and markup-like chat should display literally. In a new session enable location explicitly. Use simulated coordinates and check stop, denial and teardown. Test a call invitation after 45 seconds and confirm it cannot start capture.
3. With two approved recipients, block one during sharing. Check that local media and transfers for that peer stop immediately, the other connection survives and the original invite fails after confirmation. The repeated teardown browser case simulates a failed revoke. For a manual repeat, block only `*/api/revoke` in the owner's DevTools, verify the local-disconnect warning and hidden link, unblock the request and retry. Do not leave request blocking enabled.
4. Reuse an opted-in retained partial under a later session. Leave it paused through the first deadline and verify no handoff or receipt, then inspect the recovery store after cleanup. Repeat cancel and emergency stop, including with a pending screen picker. Check device indicators, workers and watches. A completed handoff has a one-minute cleanup grace period.

Send only sanitized failures, command names and environment details. Keep live URLs with fragments, HAR files, headers, QR images, device identifiers, addresses and real content private.

## Step 16 performance and visual verification

Use Node 24 and the existing locked dependencies; no new package is needed. Run the commands below in Windows CMD from the project root. The build output is production code, but `npm run dev` serves development code: use an already authorized production HTTPS deployment for browser timings and real-device tests. Record the exact build/commit and URL privately; do not publish invite fragments, credentials, IP addresses or personal content. If a production deployment is unavailable, report that limitation rather than treating dev-server timings as production.

```cmd
cd /d D:\Projects\Bloop
node --version
npm run build
git diff --check
npm run lint
npm test
npm run test:e2e -- --workers=1
```

Use the existing Step 15 setup if dependencies or browser engines are missing.

### Initial JavaScript and page experience

1. On the production build, open Chrome or Edge DevTools Network, enable Disable cache, open a fresh profile at the home URL, and reload without interacting. Filter JS and record every script actually requested through initial load, including static imports and any preloaded module; exclude scripts first requested only after an optional feature is opened. Inspect initiators and the generated `dist/index.html` to identify them. Report filenames and whether a feature was already activated. Vite's individual gzip output is useful for comparison, but its whole-build total includes lazy chunks.
2. For each initial JS asset identified above, substitute its path under `dist` in this CMD command and add the printed gzip bytes. Use the same Node version for repeatability. Compare the sum of individually gzipped assets with **102400 bytes** (100 KiB); report exact bytes and each asset. This is a reproducible gzip estimate, not the server's actual transfer encoding or a concatenated gzip stream. Record actual Network transferred sizes and encoding separately if available.

   ```cmd
   node -e "const fs=require('node:fs'),z=require('node:zlib');const p=process.argv[1];console.log(p,fs.statSync(p).size,'raw bytes',z.gzipSync(fs.readFileSync(p)).length,'gzip bytes')" "dist\assets\REPLACE_WITH_INITIAL_FILE.js"
   ```

3. Run Lighthouse Performance in DevTools against the production welcome page with the same mobile preset, throttling, viewport and clean profile on each run. Make three separate navigation runs and retain the reports; record each LCP and CLS, median and spread. Targets are LCP ≤2.5 s and CLS ≤0.1. These are lab observations, not proof of field performance. Note if the page changes from first visit to returning user and run both separately. Capture a Performance trace for a slow case and its LCP element and layout shifts.
4. In DevTools Performance, record an interaction trace while using onboarding, profile, opening the session and controlling an active transfer; inspect long tasks and interaction latency. Report individual lab observations, device and throttling. Field INP ≤200 ms is a 75th-percentile target across real page visits, segmented mobile/desktop where sufficient data exists; only report it if an actual privacy-respecting field dataset supplies a representative p75 and sample/window. A single interaction, Lighthouse run or local trace is not field INP. If no such data exists, mark field INP unavailable; do not add telemetry for this step.

### Transfers, throughput, memory and queues

Create synthetic fixtures in a new temporary directory with the following command; it prints the location. Files may be sparse or compressible and are not representative of every disk workload. Ensure adequate free space on both devices, including staging and downloaded copies. A 10 GB file means 10,000,000,000 bytes; 1 GiB means 1,073,741,824 bytes. Delete the printed temporary directory and received fixtures manually after recording results.

```cmd
node -e "const f=require('node:fs'),o=require('node:os'),p=require('node:path'),d=f.mkdtempSync(p.join(o.tmpdir(),'bloop-step16-'));for(const [n,s] of [['1GiB.bin',1073741824],['10GB.bin',10000000000]]){const h=f.openSync(p.join(d,n),'wx');try{f.ftruncateSync(h,s)}finally{f.closeSync(h)}}console.log(d)"
certutil -hashfile "PATH_TO_SOURCE_FILE" SHA256
certutil -hashfile "PATH_TO_DOWNLOADED_FILE" SHA256
```

1. On two desktops with the same reachable authorized HTTPS build, approve the recipient and transfer each fixture separately with sender and recipient in the foreground. Note direct browser streaming versus staging or recovery, free disk space, start and completion times, observed progress and errors. Compute average payload throughput as verified file bytes divided by elapsed seconds; record units (MiB/s or Mbit/s), not just the progress display. Compare actual saved size and `certutil` SHA-256 on both sides; a download request alone is not verified delivery. Record a failure or incomplete test if streaming falls back, storage fills or the download cannot be verified. Repeat three times when practical, reporting each result and median.
2. Use ten independently approved recipients with sufficient storage and choose a non-sensitive file suited to the available network. Record per-recipient bytes, completion time and throughput, aggregate payload bytes/time, sender upload capacity and route; try an eleventh and record the outcome. Pause or block one while others continue. Do not infer ten-device performance from simulated tests or ten tabs sharing one machine: label the actual setup.
3. During an opted-in disk-recovery transfer, record **Last verified disk offset**, interrupt the network or switch between Wi-Fi and cellular, then record interruption duration, route, reconnect state, **Resumed from** offset and final hash. An intact connection may continue without a rebuild; a direct-only route may fail. Test a separate direct-stream interruption and record browser download cleanup; do not claim it resumed without evidence. Avoid exposing candidates or link tokens.
4. In Chrome/Edge Task Manager (Shift+Esc) record the Bloop tab's memory footprint at idle, peak during each transfer, after cancel/complete, and after five start/stop sessions with one minute idle after each. Note browser-wide processes, OS memory, any retained tabs, download manager activity and GC uncertainty. Optionally take DevTools heap snapshots at idle and after the fifth session after using the same garbage-collection procedure; JS heap excludes native, browser and OS buffers. Record trends and screenshots, not a leak conclusion from one sample.
5. Use `chrome://webrtc-internals` or `edge://webrtc-internals` to inspect the active peer connection and available data-channel statistics; sample sent/received bytes at known timestamps. If the browser exposes buffered amount, record its peak and sampling interval. Internal read queue length, shared byte reservations and all native buffers are not displayed by Bloop and may be unavailable in browser diagnostics: mark them unavailable, not zero. Code limits are configuration, not observed peaks. Capture sanitized diagnostics without candidate addresses, device IDs or session secrets.
6. Repeat on a real constrained device or a documented CPU/network-throttled desktop, including a transfer while using controls. Record actual device or emulation, browser, power mode, throttling, route, memory if available, dropped/stalled interactions and completion/hash. Browser network throttling may not constrain WebRTC; verify actual throughput or use a controlled network and describe the method.
7. After five repeated sessions exercise cancel, block and emergency stop, plus scan, call and location if supported. Confirm capture indicators turn off, no stale progress reappears, and a fresh session works. Check DevTools Application storage for inactive recovery checkpoints/OPFS data after cleanup; intentional retained partials and the reusable download service-worker registration are not by themselves leaks. Allow at least one minute for download handoff cleanup. Record observable workers, storage and memory before/after; unavailable counts remain unavailable.

### Visual and accessibility review

Static source review found violet tokens, expressive rounded shapes, Jane imagery, focus-visible styling and a reduced-motion rule in `Shell.css`; this does not establish rendered contrast, usability or conformance. `Docs/Design.md` describes a generated SVG avatar, while the current app uses local PNG avatars; evaluate the actual interface. Inspect welcome, home, invite, pending/approved, transfer, error, room and dialogs in light and dark at 320, 768 and 1440 CSS px and at 200% zoom. Capture sanitized screenshots, note overflow, clipped labels, 44–48 px targets, visual hierarchy, state clarity and whether Jane obscures warnings. Compare with Material 3 Expressive principles in `Docs/Design.md`.

Use DevTools color picker/contrast inspection on rendered text and its actual adjacent background in both themes, including buttons, status and focus indicators. Record ratios and affected states: WCAG AA normally requires 4.5:1 for normal text, 3:1 for large text and applicable non-text UI boundaries/focus indicators. Check gradients and transparency against the rendered background. Keyboard-only Tab/Shift+Tab, Enter, Space and Escape through onboarding, profile, session, transfer and dialogs; check visible focus, order, no trap, focus return and scroll/zoom. Enable OS reduced motion, reload and check decorative motion and transitions stop while all information and controls remain usable. Report actual findings and screenshots; source inspection is not a full accessibility audit.

### Results to send back

For every run provide date, commit/build, OS and device model/CPU/RAM, browser version, sender/recipient roles, connection and network conditions, viewport/throttling, storage mode and free space as actually observed. Include build gzip asset list, Lighthouse reports and traces, transfer sizes/hashes/times, queue availability, memory samples, screenshots and failures. Sanitize secrets and private information. Do not fill in hardware, browser, network or results before measuring. Proven bottlenecks can be investigated after these results arrive.

## Step 15 functional and failure tests

### Windows CMD setup and commands

Use Node 24.x and the pinned dependencies. Install the Playwright browser engines if they are missing or from a different Playwright version. Allow at least 1 GiB of free temporary disk space for the test files and browser downloads. Playwright builds the frontend and starts an isolated loopback server on an available port for each test. No preview, Redis or TURN settings are required.

```cmd
cd /d D:\Projects\Bloop
node --version
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
npm ci
npx --no-install playwright install chromium firefox webkit
npm run lint
npm test
npm run test:e2e -- --workers=1
```

Skip `npm ci` and the browser install if the checkout already has the locked dependencies and matching engines. The unset variables keep the optional hosted and Redis tests skipped. To repeat the new large-file and cleanup scenarios:

```cmd
npm run test:e2e -- Sharing.spec.js Calls.spec.js --workers=1 -g "streaming download|repeated teardown"
```

### Expected outcomes and test boundaries

| Area | Expected outcome |
| --- | --- |
| Onboarding and themes | First-time invite visitors keep their destination and the fragment is removed. Returning visitors keep their local profile. Explicit themes persist and system mode responds to emulated light and dark preferences. |
| Password, approval, QR, expiry and revocation | A wrong password gives a generic denial and a throttled self-declared-name notice. QR decoding waits for an explicit open. File metadata is hidden until approval. The invite and existing grants are rejected at hard expiry. Blocking removes one guest and rotates the link, and room stop invalidates all retired credentials. |
| Files, folders and integrity | The nested path appears in the catalog. The zero-byte file is empty and the one-byte file contains the expected byte. The 100 MiB and 256 MiB Chromium cases use the download service worker and match the source size and SHA-256. In the simulated corrupt direct stream, the stream errors before the final byte and the sender gets no download request receipt. |
| Slow, paused, interrupted and concurrent receivers | Ten active guests are admitted and the eleventh is rejected in the local HTTP integration. Nine simulated transfers finish while the tenth holds its write window, then the paused transfer resumes and the shared byte budget returns to zero. The 100 MiB browser case pauses and resumes after simulated congestion. Recovery tests check partial offsets, corrupt checkpoints and blocking during a transfer. |
| Messages, requests, calls, screen and location | Private messages stay with their recipient. Approved guests can receive group chat. Denying a screen request and approving a camera request leave capture off. An approved file request still needs a selected file and separate acceptance. Fake media flows over WebRTC after call consent. Simulated location is peer-scoped and clears on stop, expiry or disconnect. Two consecutive browser sessions exercise room stop and peer block, checking for closed connections and sockets, ended tracks, cancelled location watches and empty room state. |

Unit tests simulate RTC channels, clocks, browser storage and capture where applicable. HTTP integration uses Supertest and the simulated local authority by default. Playwright uses installed browser engines with real local WebRTC and browser storage and downloads. Its local authority, fake camera and microphone, canvas screen, denied permissions, synthetic geolocation, file-channel congestion and forced channel/socket closures are test simulations. Chromium, bundled Firefox and Playwright WebKit results do not establish results for installed Chrome, Edge, Firefox or Safari, phones or separate networks.

### Real browsers, devices and networks

For two profiles on one PC, run `npm run dev` from the project root and open `http://127.0.0.1:5173/`. For physical devices, use the same authorized, reachable HTTPS build on each device and check that `/api/health` returns HTTP 200. Use [the Step 08 preview setup](#step-08-vercel-preview-and-separate-networks) if a preview is already authorized. Leave TURN off by default. Keep the sender open and use disposable profiles and synthetic files.

Create fixtures in a fresh temp folder from Windows CMD. The command prints its path. It generates an empty file, a one-byte nested file, a 100 MiB file and a 256 MiB file.

```cmd
node -e "const fs=require('node:fs'),os=require('node:os'),p=require('node:path');const d=fs.mkdtempSync(p.join(os.tmpdir(),'bloop-step15-'));fs.mkdirSync(p.join(d,'FixtureFolder','nested'),{recursive:true});fs.writeFileSync(p.join(d,'FixtureFolder','nested','one.bin'),Buffer.from([66]));for(const [name,size] of [['empty.bin',0],['100MiB.bin',104857600],['256MiB.bin',268435456]]){const fd=fs.openSync(p.join(d,name),'wx');try{fs.ftruncateSync(fd,size)}finally{fs.closeSync(fd)}}console.log(d)"
certutil -hashfile "PATH_TO_SOURCE_FILE" SHA256
certutil -hashfile "PATH_TO_DOWNLOADED_FILE" SHA256
```

| Setup | Manual check |
| --- | --- |
| Desktop Chrome, Edge and Firefox, plus Safari on macOS | Run each as a recipient and reverse at least one pairing. Check name setup, light/dark/system, keyboard focus and reduced motion. Scan the sender QR by image and by camera where supported. Try wrong then correct password, approval and a five-minute expiry. Choose and drop a nested folder. Download the empty and one-byte files and compare contents. |
| Desktop streaming and concurrency | Transfer both large fixtures and compare actual saved sizes and SHA-256. Record direct download versus staging fallback. Pause, resume and cancel separate attempts. Use ten independent recipients on one link, try an eleventh, and confirm that pausing or blocking one recipient leaves the others running. Check that an interrupted file is absent or marked incomplete by the browser. |
| Android Chrome and iPhone Safari | Join by QR or link and approve. Try file download, chat and a request, then calls with camera and microphone permission denied and allowed. Try screen sharing where offered, including picker cancel and stop. Exercise once/live location, deny and allow permission, and check stop or expiry after backgrounding. Record unavailable pickers, save options or capture modes as observed. |
| Two separate networks | Keep one device on Wi-Fi and the other on cellular or another Wi-Fi network. Check admission, messaging, real file SHA-256 and call audio/video. Switch networks during an opted-in recoverable transfer and record reconnect, offset and outcome. Record the inspector route and any direct-only failure. Repeat block, expiry and emergency stop. Check camera, mic and location indicators turn off and that a new room starts cleanly. |

For each attempt record browser and OS versions, network pairing, expected and observed outcome, and any failure output. Keep invitation secrets and coordinates out of reports. The browser download status is an application handoff. Check the actual file to confirm delivery.

## Step 13 checks (Windows CMD)

Use Node 24.x. If dependencies or Playwright Chromium are missing, use the setup commands below before running the checks.

```cmd
cd /d D:\Projects\Bloop
npm ci
npx --no-install playwright install chromium
```

```cmd
cd /d D:\Projects\Bloop
node --version
npm run lint
node --test tests\unit\CallSession.test.js
npm test
npm run test:e2e -- Calls.spec.js Room.spec.js --workers=1
```

The call unit tests use fake capture tracks, grants, channels and link state. Chromium uses fake camera and microphone devices and a synthetic canvas stream for the simulated screen picker. The browser tests check actual WebRTC delivery of that media, denial behavior, the four-person mesh and continued chat and file exchange. Native picker behavior, system audio, hardware switching and real-network quality require the manual checks.

### Two-device audio/video/screen-sharing checklist

1. Open the same reachable HTTPS build on a desktop and a second device. The local test server is loopback-only. Choose **Call** on the desktop. Create a live link with call, messaging and file-send permissions. Open it on the second device and approve the individual grant. Check that a device approved without call permission cannot be invited. If testing across networks, start with the same network and repeat with the second device on mobile data or another Wi-Fi network.
2. Start a **voice call** on desktop. On the second device confirm the invitation names the sender and the browser has yet to open any capture permission prompt. Decline and confirm no remote audio plays and any desktop microphone indicator goes away. Start another voice call and accept. Speak both ways with headphones and mute/unmute either microphone. End the call and repeat from the second device using **Start video call**. Check picture and sound both ways, camera on/off and microphone/camera selection with a second input or a device with front and rear cameras. Switch microphone inputs while muted and confirm the remote side stays silent.
3. Deny camera or microphone permission at the browser prompt. Confirm the permission message is visible, the recipient can still receive the other device's media, and controls can retry after changing site permission. Also try **Start with microphone and camera off** and turn on just the needed device.
4. On desktop choose **Share screen**, cancel the picker and confirm no remote screen appears. Reopen it and share a harmless browser tab. Where available, repeat with a window and the entire screen. Verify the chosen content, camera alongside the screen and fullscreen entry/exit on the receiver. Repeat with **Include screen audio where available**, enabling audio in the native picker if it offers the option. Play a harmless test sound and verify it on the receiver independently of the microphone. Record the browser, OS and selected source if audio is unavailable. Stop from the browser's capture UI, then repeat and stop from Bloop. The remote screen and any screen audio should disappear while the call continues.
5. During the call send a message and transfer a harmless file over the same link. Verify the received file content. If testing adaptive quality, use browser WebRTC statistics and a controllable network with reduced upstream capacity. Check that video adapts and record the observed frame rate, bitrate and audio behavior during the transfer.
6. End the call and confirm camera, mic and screen indicators go away on both devices while chat and files remain usable. Start another call and repeat using **Block device**, **Stop session**, link expiry and an unexpected signalling disconnect. Confirm remote output, local capture and media connections close. On a phone, check that unsupported screen capture is visibly unavailable and camera/voice controls can still be used where supported.
7. For mesh verification, add two more approved browser profiles or devices for four people total. Select the three guests, accept on each, and verify that guest-to-guest audio and video reach each other. Have one guest leave and check the others continue. End from the owner and confirm all participants stop. Record the actual browser versions and network setup with any failure.

## Step 12 checks (Windows CMD)

Use Node 24.x, the checkout's locked dependencies and Playwright Chromium. Setup commands for missing dependencies or browser binaries are in the [Step 11 checks](#step-11-checks-windows-cmd).

```cmd
cd /d D:\Projects\Bloop
node --version
node --test tests\unit\RoomConversation.test.js
npm run lint
npm test
npm run test:e2e -- Room.spec.js --workers=1
```

### Two-device manual checks

1. Open the same authorized HTTPS build containing Step 12 on a desktop and phone. On desktop, choose **Connect**, enable **Allow messages and requests** and **Allow me to send files**, then create a link with approval enabled. Open the link on the phone. Verify the room stays hidden until desktop approval and both devices connect. Repeat with **Allow messages and requests** unchecked for the pending device. It should still connect without chat or requests.
2. With messaging allowed, open **Messages and requests**, select each other under **To** and exchange plain text, a **Code** message containing `<b>literal</b>` and a **Link** using `https://example.org/`. Confirm markup remains literal, the link opens only on click, a non-HTTP(S) link is rejected and an overlong draft cannot send as one message. Confirm typing appears and clears when typing stops, delivery appears before any read receipt, and **Send read receipt** changes the sender's status. Open the link in another browser profile on desktop and approve it. Send private and group messages from the phone. Confirm the extra profile receives only the group message.
3. Copy a harmless value on one device, choose **Read clipboard into draft** and confirm nothing arrives until **Send message**. On the other device, choose **Copy text** and paste into a local text field. If access is denied or unavailable, use the system Paste command for the draft or the selectable copy field on receipt.
4. On the phone, request the screen and have the desktop choose **Reject request**. Confirm rejection is shown and no capture opens. Approve a camera request and verify the decision appears without a browser camera prompt. Request a file, approve it on desktop and verify the phone has no offer until the desktop chooses a file. Choose a harmless file, accept it on the phone and compare the downloaded content.
5. On the phone, choose **Export recent messages** and inspect the JSON. Stop the session from desktop and confirm the phone's messages and requests disappear. Reopen Bloop and confirm that recent chat is empty in a new session.

## Step 11 checks (Windows CMD)

Use Node 24.x. If the checkout already has its locked dependencies and browser binaries, skip the two setup commands.

```cmd
cd /d D:\Projects\Bloop
node --version
npm ci
npx --no-install playwright install chromium firefox webkit
node --test tests\unit\Bandwidth.test.js tests\unit\TransferPair.test.js tests\unit\FileSink.test.js tests\unit\PeerConnection.test.js tests\integration\Sessions.test.js
npm run test:e2e -- Recovery.spec.js Sharing.spec.js --workers=1
```

For the full regression run:

```cmd
npm run lint
npm test
npm run test:e2e -- --workers=1
```

The Chromium recovery tests use real WebRTC, IndexedDB and OPFS on one computer. They close the control channel to force generation rebuilds, change a checkpoint digest to exercise rejection, and revoke a live transfer. The two-rebuild case checks fresh transfer IDs, nonzero offsets and the exported bytes. Unit tests use simulated media counters, slow writers and a blocked read scheduler. Actual call quality requires the later call implementation and real devices.

### Wi-Fi to mobile data

1. Open the same reachable HTTPS build on a desktop and a phone with mobile data enabled. Use a test link whose expiry leaves time for the transfer. The local Playwright server is loopback-only. Use a non-sensitive 100 MiB or larger file, enough free receiver storage for staging and export, and keep both browsers in the foreground. This CMD command creates a fixture and prints its path.

   ```cmd
   node -e "const f=require('node:fs'),p=require('node:path'),d=f.mkdtempSync(p.join(require('node:os').tmpdir(),'bloop-recovery-')),s=p.join(d,'handoff.bin'),fd=f.openSync(s,'wx');f.ftruncateSync(fd,104857600);f.closeSync(fd);console.log(s)"
   ```

   Run `certutil -hashfile "FULL_PATH_PRINTED_ABOVE" SHA256`. Keep the hash and the original file.

2. On desktop choose **Send**, select the file and create a link. On the phone join via Wi-Fi. Admit the phone. On the phone, expand **Options**, check **Allow disk recovery** and then choose **Download** next to the file. Inspect **Connection details** under People and record the route and the first positive **Last verified disk offset**.
3. While the transfer is active, turn off Wi-Fi on the phone. Leave cellular data on. Keep the original tabs open and note the interruption time. A surviving ICE transport may continue in place. A rebuilt connection should show **Resumed from** a positive byte offset, then progress beyond it. Repeat by switching back to Wi-Fi before completion. The automated channel-close case forces a rebuild even when a real network switch preserves the transport.
4. Compare the receipt's byte count and SHA-256 on both devices. Copy the phone's actual downloaded file back to the desktop and run `certutil -hashfile "PATH_TO_RECEIVED_FILE" SHA256`. All three digests should match. Record browser versions, route before and after, observed offsets and outcome. Keep link tokens and candidate addresses out of reports.
5. If cellular cannot establish a permitted route, record the displayed state and retry while the grant is live. The existing direct-only configuration can fail across carrier NAT. A missing grant or expired room should prevent further bytes. A transfer waiting for a route is an incomplete test.

### Additional manual checks

- **Refresh and source identity.** After a positive disk offset, choose **Stop and keep partial** on the receiver. Refresh the owner and create a new room. Reselect the same file, authorize the receiver again and accept with recovery. Check that the resumed offset is positive. Repeat with a different file of the same name and size. Its different digest should start at zero.
- **Cleanup and privacy.** Cancel an active recoverable transfer. Inspect the receiver’s `bloop-recovery/checkpoints` store and OPFS directory for removal. Repeat using **Block device**, a five-minute link expiry and **Stop session**. A retained partial can be removed with **Local recovery data → Clear inactive partial downloads**. Close and reopen the app after expiry to check the startup sweep. After a completed download allow one minute for browser handoff cleanup.
- **Universal link and isolation.** Keep two approved recipients on the same link. Pause one and continue the other. Add a file, remove the file being sent, then clear the selection. Check both catalogs, cancellation of the removed source, and the original URL. Grant the reverse file direction to a recipient and repeat from that device. Collapse invitation sharing to hide the link and QR.
- **Inspector.** Check direct, relay or unknown against the selected route exposed by browser WebRTC diagnostics. Missing bitrate or RTT should read unavailable. Use an already-authorized relay only where configured. Record actual contention with media when calls become available.

## Step 10 checks (Windows CMD)

Use Node 24.x.

```cmd
cd /d D:\Projects\Bloop
npm ci
npx --no-install playwright install chromium firefox webkit
npm run lint
npm test
npm run test:e2e
```

For the focused tests, run:

```cmd
node --test tests/unit/Invite.test.js tests/unit/FileSelection.test.js tests/unit/FileSink.test.js tests/unit/TransferPair.test.js tests/integration/Sessions.test.js
npm run test:e2e -- tests/e2e/Sharing.spec.js
```

The QR tests decode a generated image and confirm that scanning waits for an explicit **Open invitation** action. The suites also cover password rejection and notices, all expiry options, traversal and path collisions, ten active and pending slots, and independent approvals, downloads, cancellation and blocking. The integration tests simulate shared authority using the local adapter.

### Large downloads

Run the streaming and receiver tests in Windows CMD on Node 24.x:

```cmd
cd /d D:\Projects\Bloop
node --test tests\unit\StreamingDownload.test.js tests\unit\TransferPair.test.js tests\unit\FileSink.test.js
npm run test:e2e -- Sharing.spec.js --workers=1 -g "streaming download"
```

The Chromium cases check 100 MiB and 256 MiB browser downloads and compare the resulting digests. The 100 MiB case checks that the download starts before all bytes arrive. For a real-device check, start `npm run dev` in a separate CMD window and test with two browser profiles. Generate a 1 GiB fixture with:

```cmd
node -e "const fs=require('node:fs'),os=require('node:os'),p=require('node:path');const file=p.join(fs.mkdtempSync(p.join(os.tmpdir(),'bloop-1gib-')),'bloop-1gib.bin');const fd=fs.openSync(file,'wx');fs.ftruncateSync(fd,1073741824);fs.closeSync(fd);console.log(file)"
```

Choose **Download** from the shared list or **Accept** for an individual offer. When supported, the browser’s downloads list should show the active download while Bloop shows **Streaming to browser downloads**. Keep both tabs open, check the final file size and compare SHA-256 with `certutil` as below. In a separate run, cancel mid-transfer and check the browser does not list a successfully completed file. To exercise fallback, block service workers in a test profile and offer the file again. Expect temporary storage requirements and an automatic download after staging. Record the browser, transfer time and which path was used.

### Concurrent devices

1. On one PC, run `npm run dev` and use separate browser profiles at `http://127.0.0.1:5173/`. For physical devices, use the same authorized HTTPS preview at every device, following the [preview setup](#step-08-vercel-preview-and-separate-networks). Keep the sender open. Repeat with one phone on mobile data and record the actual connection state and route.
2. Start **Send**, choose several files and a folder with nested files, then try a separate folder drop. Confirm the selected paths and create a link. In a protected session use a wrong password, check the sender notice, then join with the correct password. Verify that the guest sees no file list until the sender chooses **Admit**. Also try a short expiry and a session with approval off.
3. Open the same link in ten independent browser contexts or devices. For the capacity run, leave the password blank and approve each recipient, or disable approval when creating the link. Join with an eleventh context and expect a full-session message. Keep all ten open and request the same large test file in each. Pause and resume one transfer, cancel another and confirm the others continue. Verify that written bytes, speed and ETA follow the actual transfer and that each accepted file starts downloading automatically when it arrives.
4. Block one device. Confirm it is disconnected, the old link is denied, the replacement link fills the freed slot and other active transfers continue. Compare the QR to the current link after rotation.
5. Scan a QR with a camera and with a saved PNG or JPEG. Deny camera permission and check that the image input still works. Close or press Escape during camera preview and confirm the browser’s camera indicator turns off. Try a QR for another origin and check that **Open invitation** stays hidden.
6. Choose **Download** beside the file. Confirm the browser download starts without a second approval prompt. Direct streaming can appear in the browser’s downloads before transfer completion. Check the basename and configured download folder. Once the integrity check and handoff finish, the session should show **Download requested**.

## Step 09 automated checks (Windows CMD)

Use Node 24.x. Run these in a fresh CMD:

```cmd
cd /d D:\Projects\Bloop
node --version
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
set "BLOOP_STORE=local"
set "TURN_ZERO_OVERAGE_APPROVED=false"
npm ci
npx --no-install playwright install chromium firefox webkit
node --test tests/unit/FileFrame.test.js tests/unit/FileSink.test.js tests/unit/TransferPair.test.js
npm run verify
```

The focused tests use an independent Node SHA-256 reference, simulated channels, controlled writes, and simulated storage pressure. The full suite adds a local Chromium-to-Firefox file offer through the UI with an automatic download and a check of the downloaded bytes. Suppressing the download request receipt leaves the sender waiting. A hash mismatch, invalid frame, write failure or cancellation prevents the browser handoff. The optional hosted Redis/live checks skip with the environment above.

### Step 09 real-device checks

1. For two profiles on one PC, run `npm run dev` and open [the loopback app](http://127.0.0.1:5173/). For a phone or second computer, use the same authorized HTTPS preview on both devices, following the [Step 08 preview setup](#step-08-vercel-preview-and-separate-networks). Keep both pages open. Test on Wi-Fi and then with one device on mobile data. Record OS, browser/version and the actual route label.
2. Generate non-sensitive fixtures in a fresh temporary folder. This CMD command prints the folder path:

   ```cmd
   node -e "const fs=require('node:fs'),p=require('node:path');const d=fs.mkdtempSync(p.join(require('node:os').tmpdir(),'bloop-'));for(const [n,s] of [['empty.bin',0],['one.bin',1],['large.bin',104857600]]){const fd=fs.openSync(p.join(d,n),'wx');fs.ftruncateSync(fd,s);fs.closeSync(fd)}console.log(d)"
   ```

3. Create a link in **Connect**, open it and join on the second device. With approval on, leave **Let them send me files** unchecked and admit the guest. Check that the owner can offer a file and the guest cannot send one back. On the owner's side, select **Choose file to send**. The guest should see the name and size before any file bytes are written. Choose **Accept**. In a fresh session enable **Let them send me files** before admitting the guest and test the reverse direction.
4. Try each fixture on desktop Chrome or Edge. The empty file should download automatically with zero bytes. During the large file, inspect written bytes, speed and ETA. Pause on the receiver, let already-sent bytes settle, resume, and repeat from the sender. Cancel a second large transfer while writing. Retry with a fresh offer. Cancel before the handoff and confirm the browser receives no download.
5. Repeat in Firefox, Safari or a mobile browser. After acceptance, check that the browser starts the download automatically and uses its normal filename and download preferences. On a browser without direct streaming or OPFS writing, try a small file and then the 100 MiB fixture. Only the small file should be accepted. On a constrained test device record any quota refusal before data or write failure during transfer.
6. On Windows, compare the complete digests independently. Replace the example paths with the generated and saved paths:

   ```cmd
   certutil -hashfile "C:\path\to\source\large.bin" SHA256
   certutil -hashfile "C:\path\to\downloads\large.bin" SHA256
   ```

7. Offer a large file separately to two approved devices. Pause one while the other finishes. Use browser tooling to observe memory over repeated transfers, worker lifetime, OPFS staging entries and network traffic. After completion/cancellation, file workers should stop and staging entries should disappear. Application HTTP/WSS requests should contain no filename or file bytes. Record observed memory and disk behavior separately from the 8 MiB application queue budget. Report the browser, fixture size, hashes and any failing step or console error. Omit invitation URLs and credentials.

### If the hosted Create live link action returns 503

From CMD, run `curl.exe -i https://bloop-flame.vercel.app/api/health` for the reported deployment. HTTP 200 with `{"status":"ok"}` means the runtime initialized and Redis answered PING. A 503 with the application's JSON error and a CSP ending in `connect-src 'self'` matches the runtime's configuration fallback. The public response omits the failing setting.

In the Vercel project, check the environment serving the tested domain. For the production alias, set `BLOOP_STORE=redis`, `BLOOP_ORIGIN=https://bloop-flame.vercel.app` (no trailing slash), and the matching Upstash REST URL and read/write token under `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Enable Vercel system environment variables and keep `TURN_ZERO_OVERAGE_APPROVED=false` for direct-only testing. Preview settings apply only to Preview deployments. Apply changes with a new deployment, repeat the health check, then click **Create live link** and look for HTTP 201. If health succeeds but create still fails, inspect the create function logs and Redis write availability for that request. Keep credentials and invite links private.

## Step 08 automated checks (Windows CMD)

Use Node 24.x. The browser suite starts its own loopback servers.

```cmd
cd /d D:\Projects\Bloop
node --version
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
set "BLOOP_STORE=local"
set "TURN_ZERO_OVERAGE_APPROVED=false"
npm ci
npx --no-install playwright install chromium firefox webkit
npm run verify
```

`verify` runs lint, formatting, Node tests, the build and the Playwright suite. The unit tests simulate collision, early and duplicate ICE, lease expiry, restart, and route stats. Integration tests check offer glare, replay with the same operation ID, and rejection of changed replays. Playwright pairs Chromium with Firefox and WebKit, exchanges small synthetic payloads on both native data channels, interrupts signalling, then checks that stopping the room closes the peer connection. These browser tests use one machine and a temporary local store. The optional Redis and live tests skip in this configuration. For targeted checks after setup, run `node --test tests/unit/PeerConnection.test.js tests/integration/Signaling.test.js` or `npm run test:e2e -- Connection.spec.js`.

### Step 08 local manual check

Run `npm run dev` and open [the loopback app](http://127.0.0.1:5173/) in two separate browser profiles. Use **Connect → Create live link**, open the link in the second profile and confirm the URL fragment is removed. Explicitly join, then approve from the sender. Both should show `Connected`. Expect `Direct` when both browsers report a selected host path. `Route unknown` means the browser did not expose enough selected-pair stats. Stop or leave and confirm the other browser loses its connection. Repeat and deny the join to check the waiting and rejection messages. Check tab order and the live announcement of status.

### Step 08 Vercel preview and separate networks

For the existing deployment and the current Preview and Production setup, use the [Step 19 deployment runbook](Deployment.md). The steps below record the original connection checks.

1. Use a Vercel project for the repository root with Node.js 24.x, Fluid Compute, and a disposable shared Upstash Redis database. Confirm organizer permission and provider spending limits first. Configure Preview-only `BLOOP_STORE=redis`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` and `TURN_ZERO_OVERAGE_APPROVED=false` in the dashboard. Enable exposure of Vercel system environment variables. Leave `BLOOP_ORIGIN` unset to use the exact generated deployment URL. Set it to the exact HTTPS origin without a trailing slash only if intentionally testing an alternate domain. Keep tokens in server-side environment settings.
2. From an installed and signed-in Vercel CLI, run `vercel link` in `D:\Projects\Bloop` to select that project, then `vercel deploy` for a Preview. Use the generated deployment URL shown by the CLI on both devices. Keep deployment protection in place and give both test devices authorized access. Open `/api/health` on that URL and confirm HTTP 200. The signalling route is configured for up to 300 seconds. [Vercel preview deployments](https://vercel.com/docs/deployments/environments) · [WebSocket duration and limits](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections#websocket-limits-and-pricing-on-vercel).
3. From a laptop on Wi-Fi, create a live link. On a phone with Wi-Fi off, use mobile data to open that invitation, join, and wait for approval. Approve on the laptop. Record each browser and OS, the network types, the actual connection and path labels, and approximate time to connect. A restrictive network may prevent a direct path. Try another permitted network if direct ICE fails. A reusable test may also reverse the roles. These checks use the connection UI and synthetic test traffic only.
4. Keep both pages in the foreground for at least five minutes to cover signalling rollover. Switch the phone to a different permitted network and record whether it reconnects, shows a retry, or loses access. Try **Retry connection** when available. Stop from the laptop and confirm the phone reports ended access. Report any console error without URLs containing invite fragments, credentials, SDP or ICE addresses.
5. An optional second test can enable the server's TURN settings only with authorization and an enforced zero-overage quota. Use a permitted network that blocks direct ICE but allows the configured `turns:` relay. Confirm `TURN relay` when the selected pair actually uses it, check that the connection recovers through signalling rollover, and disable the relay after the test. The default run keeps TURN off.

## Step 07 sessions and authorization

Use a fresh Windows CMD with Node 24.x and leave port 5173 free for local development. The installation environment here reported Node 26.13.0 and an engine warning. npm metadata identified MIT packages ws 8.23.2 (Node >=10), helmet 9.0.0 (>=22), zod 4.6.7 and @upstash/redis 1.41.1 (no declared Node engine for the last two). See [Upstash Node deployment](https://upstash.com/docs/redis/sdks/ts/deployment) and the provider notes in Architecture.

```cmd
cd /d D:\Projects\Bloop
node --version
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_REDIS="
set "BLOOP_STORE=local"
set "TURN_ZERO_OVERAGE_APPROVED=false"
npm ci
npx --no-install playwright install chromium firefox webkit
npm run verify
npm run dev
```

The default suite exercises independent Express and session instances sharing memory, real loopback WebSockets, rate limits, malformed data, approval, password handling, isolation, expiry and replay. The live and Redis checks skip unless explicitly selected. Loopback launchers default to local mode and announce it. Never use a public tunnel. Keep the first window open. In a second CMD run

```cmd
cd /d D:\Projects\Bloop
set "BLOOP_TEST_ORIGIN=http://127.0.0.1:5173"
curl.exe -i "%BLOOP_TEST_ORIGIN%/api/health"
curl.exe -i -H "Origin: https://example.invalid" -H "Content-Type: application/json" -d "{}" "%BLOOP_TEST_ORIGIN%/api/create"
node --test tests/integration/Live.test.js
set "BLOOP_TEST_ORIGIN="
```

Expect 200 with no-store and no-referrer, then 403 without any allowed cross-origin response. The live test creates a disposable protected room, checks denial and approval, exchanges a synthetic SDP frame and stops the room. Give the create and join windows a minute to reset after repeated runs. Stop Vite with Ctrl+C. To check the built shell run `npm run build && npm start` and repeat the second window with port 3000. Check Jane renders and a malformed fragment at `/join#bad` disappears and shows an invalid invitation after onboarding. The browser suite supplies a correctly shaped synthetic fragment. Reload must lose the invitation. Never send real credentials in reports.

### Optional Redis and hosted checks

Only use services after confirming organizer permission, provider support and hard spending limits. Use a dedicated, disposable single-region Upstash Redis database. Keep its REST URL and write token in an ignored root .env with the keys from .env.example. Leave TURN disabled. Do not send these values to the browser. With those two variables supplied, run

```cmd
cd /d D:\Projects\Bloop
set "BLOOP_TEST_REDIS=1"
node --env-file=.env --test tests/integration/Signaling.test.js
set "BLOOP_TEST_REDIS="
```

Confirm the two-client Redis test ran without a skip. It checks delivery, reconnect, replay, revocation and competing joins for the last slot. Check the provider console for expiring counters and no stopped room hash. To test actual separate processes, start two CMD windows in the project, set `set "BLOOP_STORE=redis"` in both, then run `npm run dev` in one and `npm run build && npm start` in the other. Use the split-origin live command below, which directs the guest to the second instance. Each request uses its own matching Origin.

```cmd
cd /d D:\Projects\Bloop
set "BLOOP_TEST_ORIGIN=http://127.0.0.1:5173"
set "BLOOP_TEST_GUEST_ORIGIN=http://127.0.0.1:3000"
node --test tests/integration/Live.test.js
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_ORIGIN="
```

For an authorized Vercel preview use Node 24, Fluid Compute, system environment variables, the repository root and existing vercel.json. Configure server-only BLOOP_STORE=redis, BLOOP_ORIGIN equal to the exact preview HTTPS origin without trailing slash, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Keep TURN_ZERO_OVERAGE_APPROVED=false. Do not disable access protections to run tests. On an accessible approved deployment replace the example origin and run

```cmd
cd /d D:\Projects\Bloop
set "BLOOP_TEST_ORIGIN=https://your-approved-preview.example"
curl.exe -i "%BLOOP_TEST_ORIGIN%/api/health"
node --test tests/integration/Live.test.js
set "BLOOP_TEST_ORIGIN="
```

Inspect HTTPS headers, WSS upgrade support, rejection of foreign origins, no secret capture in logs, TTLs and provider usage. With missing Redis credentials on an isolated test deployment expect 503 and no socket access. Check that a stopped owner cannot renew and a room without owner renewal disappears after 45 seconds. A single preview run cannot prove separate instances or failover. Recheck provider consistency and cost before broader use.

Only with operator approval and an enforced no-overage relay quota, configure TURN_ZERO_OVERAGE_APPROVED=true, TURN_URL such as turns:relay.example:5349 and TURN_SHARED_SECRET matching coturn (at least 32 high-entropy characters). Request turn on active peer renewal and confirm expiry is within five minutes and the room deadline. Confirm pending and revoked peers are denied. No paid service or relay is needed for ordinary verification.

## Step 05 setup and automated checks (Windows CMD)

Use the latest Node.js 24.x LTS patch. Expect `node --version` to report `v24.x.x`.

```cmd
cd /d D:\Projects\Bloop
node --version
npm ci
npx --no-install playwright install chromium firefox webkit
npm run verify
```

`verify` runs ESLint, Prettier, the Node test runner with Supertest, and the Vite build followed by Playwright against the built app. Use `npm test` for the HTTP tests or `npm run test:e2e` for the build and browser check separately.

### Step 05 manual checks (Windows CMD)

Run this in one CMD window and leave it open:

```cmd
cd /d D:\Projects\Bloop
npm run dev
```

Open a second CMD window:

```cmd
start "" "http://127.0.0.1:5173/"
curl.exe -i "http://127.0.0.1:5173/api/health"
```

Expect the Bloop welcome screen, Jane, and the Connect action after onboarding. Check light and dark system themes and that the page fits at 320 px without horizontal scrolling. The health request should return HTTP 200, `Cache-Control: no-store` and `{"status":"ok"}`. In the first window press Ctrl+C, then check the built app:

```cmd
npm run build
npm start
```

In the second window:

```cmd
start "" "http://127.0.0.1:3000/"
curl.exe -i "http://127.0.0.1:3000/api/health"
```

Expect the same page and health response. These commands assume the default `PORT` of 3000 with no local overrides. Stop the server with Ctrl+C and report any failures. Hosted routing verification remains pending a deployment.

### Step 05 dependency metadata

The npm registry reported the following exact versions, Node engines and licenses before installation. Each direct dependency supports Node 24.x.

- `express@5.3.0` requires Node `>=18` (MIT).
- `vite@8.4.2` requires Node `^20.19.0 || >=22.12.0` (MIT).
- `eslint@10.16.0` and `@eslint/js@10.0.1` require Node `^20.19.0 || ^22.13.0 || >=24` (MIT).
- `globals@17.15.0` requires Node `>=18` (MIT).
- `prettier@3.10.2` requires Node `>=14` (MIT).
- `supertest@7.3.2` requires Node `>=14.18.0` (MIT).
- `@playwright/test@1.65.2` requires Node `>=20` (Apache-2.0).

## Step 03 checks (Windows CMD)

Run before staging. The third command includes the new threat model even when it is untracked.

```cmd
cd /d D:\Projects\Bloop
git diff --check
git status --short --untracked-files=all
findstr /b /c:"## " Docs\Architecture.md Docs\Protocol.md Docs\ThreatModel.md
findstr /c:"Step 03" Docs\DevelopmentLog.md
```

Expect no whitespace diagnostics, just the intended documentation files in status, headings from all three design files and the dated log's Step 03 entries. After staging, run `git diff --cached --check` to cover new files too.

### Manual design walkthrough

1. Open the [provider references](Architecture.md#provider-checks). Check Hobby socket lifetime, Redis consistency, TURN overage and the unresolved contest permission. Confirm the plan works without purchasing anything.
2. Trace a protected invite through a wrong password, pending approval and a blocked peer. Locate the first point when a file name can leave the source. Confirm the invite cannot authorize an owner action.
3. Follow a socket from instance A to B with an unacknowledged offer. Check stale ACK rejection, mailbox overflow recovery and the 30-second grant limit if Redis disappears. Verify an eleventh recipient cannot win a race for the last slot.
4. Trace a zero-byte file, disk-full error, interrupted unclosed write and lost receipt against [save rules](Protocol.md#save-resume-and-cleanup). Identify what survives and when a browser download may be requested. Review [residual risks](ThreatModel.md) against these outcomes.

### Future test strategy

These cases guide later implementation. None has run.

| Layer                                | Cases and expected evidence                                                                                                                                                                                                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node unit tests with fake time       | Test TTL boundaries, token scope, malformed QR, schema limits, traversal, duplicate and overflowing frames, zero bytes and hash mismatch. Assert no unauthorized write or success.                                                                                                                   |
| Supertest and ws integration         | Exercise two processes sharing a test store. Race joins for slot ten, replay tickets and decisions, spoof origins and actors, revoke during drain and interrupt a script response. Assert one admission, bounded retries, no stale delivery and no secrets in captured logs.                         |
| Redis contract and failure injection | Check actual EVAL/expiry semantics, lost ACK replay, 65 events, byte overflow, missing parent, store outage and delayed replicas. Confirm reset or denial, no local fallback and bounded shutdown. Simulate quota failures locally.                                                                  |
| Playwright and axe                   | Separate browser contexts for two-way consent, protected metadata, hostile names, keyboard flow and accessible errors. Interrupt disk writes, corrupt checkpoints, lose receipts and repeat stop cycles. Check retained storage, queue maxima and released resources.                                |
| Authorized device checks             | Cross the five-minute socket boundary, switch networks, test direct failure with relay off, a slow peer among ten and a small call. Compare source and saved digests, inspect selected route, measure memory and confirm tracks and watches stop. Test relay only with permission and a hard budget. |

Record actual browser, network, observed result and sanitized failure details when available. Keep adversarial load tests local.

## Step 02 checks (Windows CMD)

```cmd
cd /d D:\Projects\Bloop
git diff --check
git diff --stat
findstr /n /c:"December 22, 2026" /c:"Judging rubric" /c:"Priority requirements" /c:"User journeys" Docs\Requirements.md
```

Expect no output from `git diff --check` and four matching lines from `findstr`. Review the documentation changes before staging.

- Follow the official GFG links and confirm the five scores, attendance-based deadline, listed deliverables and form fields. Compare November 22, 2026 with your attendance confirmation. If the organizer gives an exact cutoff, send it with your results.
- Open the four competitor references. Check that existing overlap is credited and any benefits of Bloop are described as requirements to validate.
- Read the sender, receiver and communication flows against the blueprint. Check for one link or QR, password checks before metadata and bytes, automatic downloads after an integrity check, independent recipient controls and clear accessible UI states.

## Step 01 checks (Windows CMD)

From the repository root:

```cmd
dir /a
dir /a Docs
git status --short --branch
git branch --show-current
git remote -v
```

Confirm that `Blueprint.html` remains at the root, all files listed in the README structure exist, `.env.example` contains placeholders only, and `git branch --show-current` reports the branch shown in the Git handoff. Inspect `.gitignore` and confirm that no real credentials are present in `.env.example`.

There are no automated test commands for this setup-only step.

## Step 04 preview checks (Windows CMD)

```cmd
cd /d D:\Projects\Bloop
git diff --check
git status --short --untracked-files=all
start "" "Docs\DesignPreview\index.html"
```

Inspect the welcome, setup, avatar name edit and theme options, four actions, invite and password, per-recipient progress, room and permission/error examples. Toggle both themes, navigate by keyboard, check focus, resize to 320 px, tablet, desktop and a large TV-like viewport, and enable reduced motion in Windows. The controls marked disabled are illustrative. No application functionality or accessibility conformance has been tested. Report actual results and any failures.

## Step 06 checks (Windows CMD)

With Node 24.x installed, run the Step 05 setup above, then:

```cmd
cd /d D:\Projects\Bloop
npm run verify
```

The browser suite covers onboarding, return visits, direct invitations, name editing, theme and sound preferences, blocked storage, and the health endpoint. For manual checks run `npm run dev`, open `http://127.0.0.1:5173/`, and use a fresh browser profile. Check welcome and name validation, return visits and stable avatar, keyboard focus and Escape, editing save/cancel, all themes and sound, 320 px/mobile sheet, dark system preference, reduced motion, and browser storage blocked. Open `http://127.0.0.1:5173/join#example-invite` in a fresh profile and confirm the compact prompt, fragment removal, and invalid invitation notice after naming. Reloading loses the in-memory invite.

## Step 14 location and responsive checks

Use Node 24 and existing dependencies. In Windows CMD, from the project root:

```cmd
cd /d D:\Projects\Bloop
node --version
npm ci
npx --no-install playwright install chromium firefox webkit
set "BLOOP_TEST_ORIGIN="
set "BLOOP_TEST_GUEST_ORIGIN="
set "BLOOP_TEST_REDIS="
set "BLOOP_STORE=local"
set "TURN_ZERO_OVERAGE_APPROVED=false"
npm run verify
```

For targeted checks: `node --test tests/unit/LocationShare.test.js tests/unit/RoomConversation.test.js` and `npm run test:e2e -- Shell.spec.js`. These use simulated location and local browsers; they do not establish real permission or device behavior.

Start `npm run dev` and use two separate local browser profiles, create a session with messages enabled, join, select **Allow location sharing in messages** and approve the other device. Under Messages and requests choose the other device in Share location. Permission is requested only after Share location. Try denial, then allow using browser settings; verify a single position shows coordinates, accuracy and timestamp. Try live mode and Stop, disconnect, block the device and end the session. Verify updates stop and displayed locations disappear. Repeat for 5 minutes, 15 minutes, 1 hour and session expiry, and after backgrounding the tab. Browser clock and background scheduling may affect expiry timing. Reopen the page and verify coordinates did not appear in chat export or local profile. Click the map link only if willing to disclose coordinates to OpenStreetMap. A recipient can copy or record coordinates before they disappear.

- **320px phone:** inspect welcome, home, session, room controls and location fields for horizontal overflow; check touch targets and browser permission denial/retry. On real Android and iPhone repeat live sharing and stop with location services enabled, then background the browser.
- **Tablet (about 768px):** check rotation, room and call controls, long labels, scrolling, focus and map link behavior. Repeat permission and stop with another device.
- **Desktop (about 1440px):** use keyboard only for onboarding, profile dialog, Escape and focus return, destination and location controls. Inspect light/dark themes, 200% zoom, reduced motion, meaningful status announcements, sound enable/mute and connection/failure tones. Confirm a download request is not called verified delivery.
- **Compatible TV presentation browser (about 1920px):** inspect readable text, focus ring and remote/keyboard navigation, long session screens and video fullscreen. If features are unsupported, check the explanation and use a phone or computer for interaction; do not assume TV browser support.
- **Cleanup:** repeatedly start and stop a scan, call and location watch, disconnect and exit. Check browser camera/microphone/location indicators turn off, stale results do not reappear, and a new session works. Browser developer tools can help inspect active workers and retained memory. Record browser/OS and actual outcomes without sharing coordinates or invite secrets.

## Failed-connection message checks

In Windows CMD from the project root:

```cmd
cd /d D:\Projects\Bloop
node --test tests/unit/ConnectionHelp.test.js
npm run verify
```

The unit test covers the wording and the relay line only. It does not open a real connection.

Manual check, since a real blocked network cannot be simulated reliably here:

- Join a session from a network that blocks direct connections (some work or school networks do), or block UDP with a firewall rule on one test device. When the connection fails, the device row should say “Couldn’t connect these two devices directly” with the explanation underneath and **Retry connection** beside it.
- Check that the advice avoids diagnosing the network or claiming the file is intact. A relay can be offered only when available. Check the actual route in **Connection details** after connecting.
- Check with a screen reader that the message is announced, with keyboard that Retry is reachable, at 320 px and 200% zoom for wrapping, in light and dark themes, and with reduced motion on. Retry should be at least 44 px tall.
- Check the data charge warning. Use another permitted network within your budget, choose **Retry connection** and confirm the message disappears if the connection succeeds. Record browser, OS, network type and the actual outcome.

### Forwarded invitation after a manual stop

Run from the repository root in Windows CMD with Node 24 and the project dependencies installed.

```cmd
node --test tests/unit/ConnectionHelp.test.js
npm run build
npx --no-install playwright test tests/e2e/Sharing.spec.js --grep "Stop session rejects"
```

The browser case first proves the invitation works after approval, then expects HTTP 403 from a fresh browser using the same link after **Stop session**. For the [device check](FinalRelease.md#device-results-sheet), also save and open the sample before stopping. Confirm it still opens locally afterward. A timeout or offline device is inconclusive.

### Same-network hint

```cmd
cd /d D:\Projects\Bloop
node --test tests/integration/Network.test.js tests/unit/ConnectionHelp.test.js
```

- These tests use simulated addresses. The local test server sees every browser as 127.0.0.1, so a real check needs the hosted app. Open it on two devices on the same Wi-Fi and fail the connection (for example by blocking UDP on one device). The message should say the devices **may be on the same network**. Repeat with one device on mobile data: the generic wording should appear instead.
- Only the sender should see “Testing on one computer? Open the invitation in another browser profile.”
- A VPN, carrier NAT or an IPv4/IPv6 difference can make the hint read the other way. Record what you see rather than assuming it is wrong.
