# Architecture

## Transfer flow

A **Send** session with recipient approval enabled follows this path. The sender repeats the admission decision for each new visitor.

```mermaid
sequenceDiagram
    participant S as Sender browser
    participant A as Bloop API
    participant R as Recipient browser
    S->>A: Create session with approval enabled
    A-->>S: Invitation
    S-->>R: Share link or QR outside Bloop
    R->>A: Request access
    A-->>S: Pending request
    Note over R: File list stays hidden
    alt Sender denies
        S->>A: Deny this request
        A-->>R: Access denied
    else Sender admits
        S->>A: Admit this device
        A-->>R: Issue scoped access
        Note over S,R: Browsers negotiate WebRTC via the API
        S->>R: Send ephemeral hybrid public key
        R->>S: Return encapsulated key and guest confirmation
        S->>R: Confirm owner key
        Note over S,R: Each side checks its peer's confirmation
        S->>R: Share encrypted file list over WebRTC
        R->>S: Request selected file
        S->>R: Send chunks within receiver credit
        Note over R: Check integrity and request download
    end
    S->>A: Stop session
    R->>A: Attempt fresh join with old link
    A-->>R: Reject join
```

A successful stop closes future access. The recipient can still open saved files. A download request alone cannot prove a file opened. [Browser regression](../tests/e2e/Sharing.spec.js#L315) · [Hosted diagram](Architecture.png)

## Run modes and data flow

In development, Vite proxies same-origin API requests to loopback Express. The built app can also run from the loopback Express server. Both default to in-process session state. Use an approved HTTPS deployment when testing across devices. Hosted Vercel functions require Redis and one exact HTTPS origin. Keep provider credentials in the server environment and use `.env.example` for the supported setting names.

Admission, scoped grants and signalling use the application server and expiring session state. Files and room messages use WebRTC data channels. Calls use separate WebRTC media connections. STUN helps peers discover a route and budget-approved TURN can relay encrypted WebRTC traffic. Browser download staging and opt-in recovery stay on the receiver. See [local setup](../README.md#install-and-run) and [hosted checks](TestGuide.md#step-08-vercel-preview-and-separate-networks).

## Step 17 security boundaries

The owner's local connection manager disconnects a blocked peer before HTTP revocation. It suppresses that peer across signalling updates until revocation succeeds or a subsequent owner roster confirms removal, then holds the suppression for the remaining maximum grant lifetime of 30 seconds. Invite rotation alone cannot confirm peer removal. Location uses the room channel and requires a separate location grant in addition to messaging. Recovery staging enforces the earlier of its original deadline and the current room deadline through the final download request. See the [security review](../SECURITY.md) for residual risks and pending checks.

## Step 13 calls and screen sharing

The room grants call access separately from messaging and files. One-to-one calls and owner-coordinated groups of up to four use separate WebRTC media connections. In a group, the owner forwards bounded negotiation frames over existing room control channels. Each accepted participant sends media directly to each other accepted participant over DTLS-SRTP, with the existing optional budget-approved TURN configuration when available. The owner must stay in the room and call. Restrictive routes can prevent individual mesh links from connecting. File pacing incorporates outgoing media samples when available, and video senders cap bitrate and frame rate using observed capacity, latency and mesh size. Browsers can fall back to their own congestion control if sender parameters or statistics are unavailable. [WebRTC sender parameters](https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpSender/setParameters)

The browser opens the native screen, window or tab picker from the share button. Audio is an explicit request and depends on the browser, OS and chosen source. Camera, screen and both audio sources have independent tracks. Finishing a call closes its media connections and releases local devices and player attachments while the room remains available for chat and file transfers. [Screen capture API](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)

## Step 11 recovery and bandwidth

The receiver can choose disk recovery before accepting a file. This uses IndexedDB for checkpoint metadata, OPFS for partial bytes, a lock per local partial and a dedicated worker for positioned writes and flushes. Both staging modes reserve estimated space for the staged file and export against the same page budget. The regular direct-download and bounded Blob paths keep their existing acceptance flow.

The session owns interrupted transfers separately from their WebRTC connection generation. A fresh grant for the same peer and direction permits a new offer with a fresh wire ID. Source files, room credentials and automatic-retry associations live in memory. Reloading the owner requires a new room and source selection. A receiver who chose **Stop and keep partial** can accept the same content in a freshly authorized session before the original deadline. The app also attempts to retain opted-in partials when the receiver leaves by refreshing. Browser storage availability and abrupt process termination affect recovery.

The connection inspector samples the selected ICE pair and outbound RTP reports every three seconds. It exposes route, available outgoing bitrate and current round-trip time when the browser supplies them. Media bitrate comes from successive timestamped byte counters. Each data sender takes a share of one observed capacity budget, capped by its own path estimate. An active outbound track or increasing RTP bytes reserves at least half of that budget, or 125% of measured media traffic when larger. A depleted estimate permits occasional probe frames. With active media and no capacity estimate, the scheduler limits the group to roughly four frames per second. Those limits are pacing policy. The inspector displays only measurements. Each sending transfer holds at most one pending frame read, with four concurrent reads, a 20-job FIFO limit, and the existing per-peer credit and page byte bounds.

## Step 10 sharing

Send holds one in-memory selection for the room. Each approved, send-scoped browser gets its own bounded catalog and can request a file independently. A page-at-a-time catalog stays on the ordered WebRTC control channel. Each transfer retains its own worker, byte credit, verification and controls. Sender reads enter a first-in, first-out queue with at most four reads in progress, one outstanding read per transfer. A receiver waiting on its disk or user keeps only its own transfer window occupied. All recipients still share the sender’s upload and application queue budget.

The browser draws the invite QR locally and decodes camera or image inputs locally. The scanner loads jsQR on demand and checks the decoded value against the current Bloop origin before enabling **Open invitation**. The invite is reusable until the room ends, expires or the owner blocks a device. Blocking rotates the link and QR and leaves unrelated grants active.

Step 03 design, 10 December 2026. No deployment, provider account or runtime test is implied. [Requirements](Requirements.md) define the user journeys. [Protocol](Protocol.md) defines the wire rules and proposed limits.

## Step 09 file streaming

`TransferPair` binds file offers and bytes to Step 08's ordered channels, peer generation and current directional grant. Each sender worker reads one Blob slice, hashes it, frames it and transfers the ArrayBuffer to the main thread. On receipt, validated frames wait in a credit-limited serial queue. After the sink accepts each chunk, its buffer transfers to the receiver hash worker. The receiver compares final digests before closing a direct download or exporting a staged transfer. [Wire contract](Protocol.md#step-09-single-file-wire-contract)

For a shared list, **Download** authorizes the matching offer. A separate individual offer requires **Accept** before file bytes start. For files of at least 64 MiB, Bloop attempts to transfer a readable stream to a same-origin service worker scoped to `/_bloop-download/`. It serves a single-use attachment response with the offered byte length. The file stream stays in the receiving browser. Consumer demand limits the write rate, and the receiver holds the final chunk until size and hash match. Cancel or corruption errors the response stream. [Service worker fetch handling](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/fetch_event)

Smaller files and browsers where the direct stream cannot open use OPFS with a quota preflight, or a bounded Blob where OPFS is unavailable. After the integrity check, Bloop hands the staged file to the download manager and retains its temporary URL and staging for one minute. Opening a session sweeps abandoned staging entries older than 25 hours. The browser controls its download preferences, OS disk use and final disk write for both paths.

The browser build pins the MIT-licensed `@noble/hashes@2.2.0` SHA-256 implementation in a bundled worker. Its Node requirement is at least 20.19.0, which includes the Node 24 deployment target. No hash service or external worker script is involved. [Library and audit history](https://github.com/paulmillr/noble-hashes)

## Step 08 browser connections

`ConnectionSession` opens a `PeerConnection` for each live owner–guest grant. Both ordered channels must open with the same required protocol. A short-lived module worker performs the [hybrid key exchange](Protocol.md#hybrid-data-encryption) once per connection. After key confirmation, `PeerConnection` exposes only encrypted channel adapters to the application. The browser uses the selected ICE candidate pair to report `Direct`, `TURN relay`, or `Route unknown` if the browser lacks usable stats.

Web Crypto encrypts each file frame and control message asynchronously. Operations can overlap while delivery stays ordered within each channel. The sender counts pending encrypted bytes and SCTP buffered bytes together. The existing file workers still hash plaintext and transfer individual buffers. A new peer connection always gets new keys, including during disk recovery. A signalling renewal or ICE restart on the same connection preserves counters.

Direct ICE includes host candidates and addresses discovered through STUN. The default is the public STUN endpoint listed in the [WebRTC getting-started guide](https://webrtc.org/getting-started/peer-connections). STUN sees connection metadata such as public IP. A restrictive firewall, carrier network, VPN or proxy may prevent a direct connection. If expressly enabled by the operator, the existing grant-gated endpoint issues temporary TURN credentials for the recovery attempt. Transport payload on that path is encrypted WebRTC traffic through TURN. Express and Redis carry admission and signalling data only.

The Vite preview build and Node functions share an HTTPS origin. Vercel's generated preview URL can serve as the one allowed origin when no override is configured. The signalling function has a 300-second maximum duration and the browser rotates sockets in 240–270 seconds. Hosted preview setup and network checks are [in the test guide](TestGuide.md#step-08-vercel-preview-and-separate-networks). [Vercel WebSocket limits](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections#websocket-limits-and-pricing-on-vercel).

## Step 07 implementation

The local launchers bind to loopback and explicitly construct a development runtime. The local adapter sweeps expired records and has a 2,048-record cap. Redis mode never switches to memory on failure. Hosted functions require the Vercel environment, Redis and an exact HTTPS origin. Only the hosted entry trusts the platform's [ingress headers](https://vercel.com/docs/headers/request-headers). Each API file maps to its corresponding route. `api/signal.js` exports a Node [HTTP server with upgrade support](https://vercel.com/changelog/websocket-support-is-now-in-public-beta). The Vite proxy preserves Host and Origin. Production pages use a same-origin CSP. Vite alone allows inline styles for development CSS injection.

The design below describes logical records. Step 07 packs a bounded room, peer leases, single-use ticket digests, operation IDs and mailboxes into one versioned Redis hash per room. Rate counters have separate expiring keys. A Redis TIME snapshot supplies the clock. The mutation script checks the observed version and earliest live deadline, writes the next state or confirms an unchanged version, and sets the remaining owner TTL. A concurrent change causes a fresh authorization check. No state or event is returned before a successful commit. Internal deadlines are checked on access and pruned during transactions. A room stop deletes the hash. Use one primary, without replica reads or eviction of live authority.

This trades extra bandwidth for a single authorization boundary and the same transition code locally. Each poll needs two EVAL calls before contention, plus applicable abuse counters on requests. The estimates below count polls, not the full command or bandwidth bill. Validate maximum record sizes, EVAL/TIME, latency, contention and provider accounting on an approved test database before hosting. A failed write can have an unknown outcome. Reconcile with renewal before retrying, especially after invite rotation. If the new secret was lost, rotate again with a fresh operation ID.

Optional TURN uses a separately operated coturn REST shared secret with TLS. The issuing server signs a username containing expiry, room and peer IDs for at most five minutes or the remaining hard lifetime. New issuance requires an active grant. Configure a hard zero-overage limit at the relay and protect its management interface. A signed username supports attribution, not enforcement of destinations. No managed relay or paid provider has been activated.

## Step 05 application baseline

`npm run dev` runs Vite at `127.0.0.1:5173` and proxies `/api` requests to Express on a loopback port assigned by the OS. `npm start` serves the built `dist/` and the Express app on loopback port 3000 by default. Vercel is configured to build from the repository root, serve `dist/` as static output, and map `/api/health` to `api/health.js`. The function exports the Express handler without opening a listener. Both use the same health implementation.

The manifest targets Node 24.x, which Node lists as LTS and Vercel supports for builds and functions. [Node releases](https://nodejs.org/en/about/previous-releases) · [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Vercel Vite routing](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Node function entries](https://vercel.com/docs/functions/runtimes/node-js)

## Two paths through one live session

| Path          | Participants                                                                      | What crosses the boundary                                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Control plane | Browser ↔ same-origin HTTPS/WSS ↔ Vercel Node function ↔ Upstash Redis over HTTPS | Admission, scoped permissions, presence, short-lived routing and WebRTC negotiation. The server sees passwords transiently during checks and SDP/ICE network metadata.                                    |
| Data plane    | Authorized browser ↔ WebRTC ↔ authorized browser                                  | Manifests, files, receipts, requests, chat, clipboard and location use AES-256-GCM on top of DTLS after hybrid key confirmation. Media uses DTLS-SRTP. STUN helps find a route. Optional TURN forwards encrypted packets separately. |

The sender keeps the source open. No uploads, message history, previews or file proxy in Express, Redis or Vercel storage. Losing signalling cannot turn a transfer into a server download. Transport encryption depends on trusted signalling for peer binding. A display name does not establish identity.

- **Browser.** Vite builds vanilla HTML, CSS and ES modules. Under `web/src/`, `session/` owns grants and peer connections, `transfer/` schedules independent readers, `workers/` hashes incrementally with `@noble/hashes`, `storage/` manages sinks and checkpoints, and `media/` owns tracks. The browser loads `qrcode` with the app so an open session can draw the invitation locally even after a deployment replaces older assets. Scanning uses BarcodeDetector or lazy `jsqr`. Apply [Design](Design.md) to keyboard, reduced-motion and status feedback.
- **Function.** Route HTTPS and HTTP upgrade to the same Node HTTP server with Express and `ws`. Under `server/`, App applies Helmet and origin/body policy, Schemas uses strict Zod types, Auth handles credentials and KDF, Signaling handles sockets, and SessionStore alone runs Redis operations. The API entry point must preserve upgrade headers. Keep the Redis REST URL/token and TURN key in server configuration only.
- **Browser storage.** localStorage holds only name, avatar seed and preferences. IndexedDB holds minimal expiring checkpoints. OPFS holds temporary partial bytes. User-selected files remain under user control. Keep chat, bearer secrets, passwords, ICE credentials and live keys in memory. Never persist them in checkpoints, URLs after invite consumption, analytics or logs.

## Shared state and reconnects

Every instance can service any room. An instance owns only its sockets, bounded buffers and timers. Use one primary region and `@upstash/redis` REST. Group keys by random room ID. Use server time and enforce deadlines on every operation even if physical TTL deletion lags.

| Shared record           | Contents and lifetime                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Room                    | Owner and invite digests, password salt/verifier if enabled, policy, epoch, owner presence and hard deadline. Expire at the earlier of owner lease end and room deadline.                                                                         |
| Membership              | Peer token digest, status, allowed pairs/actions, generation, socket fence and lease. Pending and active slots include their deadlines. Keep at most one unused ticket digest per peer with a 15-second TTL. Prune expired slots before counting. |
| Mailbox per destination | Bounded ordered signalling entries, sequence, acknowledged cursor and reset marker. Entries live at most 60 seconds. Keep sequence and reset state with membership.                                                                               |
| Abuse counters          | Short-lived keyed digests of trusted ingress IP, room or peer and operation. Expire at window end. Never store raw IP in application counters.                                                                                                    |

Cap child TTLs at the hard room deadline, renew live children explicitly and require a live parent for every read. On stop invalidate the parent first, then remove the bounded children. TTL covers crashes. No keyspace scans or reliance on disconnect callbacks.

Use short, fixed Lua EVAL scripts for conditional writes. Check credentials, authoritative time, epoch, capacity, pair and fence in the same operation as admission, enqueue, authorized drain or ACK. Validate before mutation because a script error need not roll back earlier writes. Keep password work outside scripts and recheck policy version on admission. Use a write operation against the room leader for authorization, including lease refresh during drain. Never authorize from a replica read, pipeline or process cache. On ambiguous writes retry with the same operation ID or reconcile from fresh state. Never recreate missing authority.

Each socket polls its own mailbox through the accepting instance, every second during negotiation and every 10 seconds idle, combining authorization refresh and bounded drain. Piggyback ACKs. No pub/sub delivery dependency. A reconnect to instance B fences instance A, fetches current grants, then replays unacknowledged events or resets negotiation on a gap. A lost WebSocket alone need not tear down healthy WebRTC while grants remain valid. See [recovery rules](Protocol.md#signalling-and-recovery).

## Provider checks

Published terms reviewed 10 December 2026. Recheck plan, region, project settings and permissions before connecting. These are documentation findings.

- **Contest permission remains unresolved.** The [GFG program](https://www.geeksforgeeks.org/build-with-codex), [rules](https://www.geeksforgeeks.org/build-with-codex-access-code) and [submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform) accept a live URL or runnable release. They neither explicitly approve nor ban managed signalling, Redis or relay providers. Confirm with the organizer before use. If unavailable, provide a runnable local release with explicit single-process development mode and host ICE candidates only. This cannot demonstrate distributed or cross-network operation.
- **Vercel.** The [GA announcement](https://vercel.com/changelog/websocket-support-is-now-generally-available) supersedes older beta wording in the [WebSocket guide](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections). Use Fluid Compute and supported [Node 24.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). A socket pins to one invocation. Hobby defaults to and caps at 300 seconds. Pro/Enterprise default to 300 seconds, allow 800 seconds and document a Node extended beta up to 1,800 seconds. [Function limits](https://vercel.com/docs/functions/limitations) include Hobby 2 GB/1 vCPU, 1,024 shared file descriptors including runtime use and default 4.5 MB HTTP bodies. Set smaller protocol limits independently. Check [Hobby eligibility](https://vercel.com/legal/terms) for personal or non-commercial use and [fair use](https://vercel.com/docs/limits/fair-use-guidelines) before deploying. No proxy or media hosting.
- **Redis.** [Compatibility](https://upstash.com/docs/redis/overall/rediscompatibility) and [SDK EVAL](https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval) support the proposed HTTPS client and [atomic scripting](https://upstash.com/blog/lua-scripting-on-upstash-redis-atomic-operations-over-http). Use hashes, bounded lists and expiry. [Replication is eventually consistent](https://upstash.com/docs/redis/features/consistency). Validate script routing, expiry, concurrent admission and failover on the selected service before accepting hosted use. If fresh authority cannot be established, refuse access. TTL limits logical access. [Provider disk persistence](https://upstash.com/docs/redis/help/faq) precludes a promise of immediate physical erasure.
- **ICE.** Cloudflare lists free, unmetered [STUN](https://developers.cloudflare.com/realtime/turn/faq/) at `stun:stun.cloudflare.com:3478` ([endpoint table](https://developers.cloudflare.com/realtime/turn/)). [Realtime pricing](https://developers.cloudflare.com/realtime/pricing/) includes 1,000 GB monthly egress shared with SFU, then USD 0.05/GB. This allowance is no spending cap. Keep TURN off unless permitted and a provider-enforced zero-overage limit is verified. Only then issue [temporary credentials](https://developers.cloudflare.com/realtime/turn/generate-credentials/) to active peers via HTTPS, bound in the issuer's records to peer and room, for at most five minutes or remaining room life. Refresh before expiry with reauthorization and ICE restart as needed. Revoke on stop where possible. Copied credentials may be usable elsewhere until invalidated.

## Free-tier failure mode

Hobby includes 1 million invocations, 4 active CPU hours and 360 GB-hours provisioned memory per month under the linked guidelines. Open sockets consume memory time and signalling counts toward transfer. [Upstash Free](https://upstash.com/pricing/redis) lists 500,000 commands/month and 10 GB bandwidth. Budget 250 MB storage conservatively given the page's 250/256 MB figures. Excess commands return errors. Eleven idle sockets polling every ten seconds already mean 3,960 drain requests/hour before retries, writes and script accounting. Measure actual billed usage.

Use only verified no-overage plans. Reserve headroom for teardown, limit admission before exhaustion and disable optional relay first. Alerts and estimates alone cannot prevent bills. When direct ICE fails without TURN, explain that this network cannot connect and offer retry on another network. On store failure, exhaustion or host outage, deny new grants, report temporary unavailability where reachable, back off and stop active sharing by lease expiry. Never fall back to private instance state in production, silently upgrade, or report unconfirmed delivery. See [threat model](ThreatModel.md) and [verification plan](TestGuide.md).

## Step 06 onboarding and preferences

The browser stores a validated display name, random avatar seed, onboarding flag, theme and sound preference in `bloop.profile` in localStorage. If storage is blocked, the profile works only for the current visit. Display names are self-declared. The system theme follows the browser preference.

An invite at `/join` is retained in memory for the current page visit while its fragment is removed from the address bar. Reloading loses it and requires reopening the link. No invite credentials are persisted. The local server and deployment configuration route `/join` to the application shell. [Hosted route check](EvidencePack.md#hosted-preview)
