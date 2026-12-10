# Architecture

Step 03 design, 10 December 2026. No deployment, provider account or runtime test is implied. [Requirements](Requirements.md) define the user journeys. [Protocol](Protocol.md) defines the wire rules and proposed limits.

## Step 05 application baseline

`npm run dev` runs Vite at `127.0.0.1:5173` and proxies `/api` requests to Express on a loopback port assigned by the OS. `npm start` serves the built `dist/` and the Express app on loopback port 3000 by default. Vercel is configured to build from the repository root, serve `dist/` as static output, and map `/api/health` to `api/health.js`. The function exports the Express handler without opening a listener. Both use the same health implementation.

The manifest targets Node 24.x, which Node lists as LTS and Vercel supports for builds and functions. [Node releases](https://nodejs.org/en/about/previous-releases) · [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Vercel Vite routing](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Node function entries](https://vercel.com/docs/functions/runtimes/node-js)

## Two paths through one live session

| Path | Participants | What crosses the boundary |
| --- | --- | --- |
| Control plane | Browser ↔ same-origin HTTPS/WSS ↔ Vercel Node function ↔ Upstash Redis over HTTPS | Admission, scoped permissions, presence, short-lived routing and WebRTC negotiation. The server sees passwords transiently during checks and SDP/ICE network metadata. |
| Data plane | Authorized browser ↔ WebRTC ↔ authorized browser | Manifests, files, receipts, requests, chat, clipboard and location over DTLS-protected data channels. Media uses DTLS-SRTP. STUN helps find a route. Optional TURN forwards encrypted packets separately. |

The sender keeps the source open. No uploads, message history, previews or file proxy in Express, Redis or Vercel storage. Losing signalling cannot turn a transfer into a server download. Transport encryption depends on trusted signalling for peer binding. A display name does not establish identity.

- **Browser.** Vite builds vanilla HTML, CSS and ES modules. Under `web/src/`, `session/` owns grants and peer connections, `transfer/` schedules independent readers, `workers/` hashes incrementally with `@noble/hashes`, `storage/` manages sinks and checkpoints, and `media/` owns tracks. The UI generates QR locally with `qrcode` and scans with BarcodeDetector or lazy `jsqr`. Apply [Design](Design.md) to keyboard, reduced-motion and status feedback.
- **Function.** Route HTTPS and HTTP upgrade to the same Node HTTP server with Express and `ws`. Under `server/`, App applies Helmet and origin/body policy, Schemas uses strict Zod types, Auth handles credentials and KDF, Signaling handles sockets, and SessionStore alone runs Redis operations. The API entry point must preserve upgrade headers. Keep the Redis REST URL/token and TURN key in server configuration only.
- **Browser storage.** localStorage holds only name, avatar seed and preferences. IndexedDB holds minimal expiring checkpoints. OPFS holds temporary partial bytes. User-selected files remain under user control. Keep chat, bearer secrets, passwords, ICE credentials and live keys in memory. Never persist them in checkpoints, URLs after invite consumption, analytics or logs.

## Shared state and reconnects

Every instance can service any room. An instance owns only its sockets, bounded buffers and timers. Use one primary region and `@upstash/redis` REST. Group keys by random room ID. Use server time and enforce deadlines on every operation even if physical TTL deletion lags.

| Shared record | Contents and lifetime |
| --- | --- |
| Room | Owner and invite digests, password salt/verifier if enabled, policy, epoch, owner presence and hard deadline. Expire at the earlier of owner lease end and room deadline. |
| Membership | Peer token digest, status, allowed pairs/actions, generation, socket fence and lease. Pending and active slots include their deadlines. Keep at most one unused ticket digest per peer with a 15-second TTL. Prune expired slots before counting. |
| Mailbox per destination | Bounded ordered signalling entries, sequence, acknowledged cursor and reset marker. Entries live at most 60 seconds. Keep sequence and reset state with membership. |
| Abuse counters | Short-lived keyed digests of trusted ingress IP, room or peer and operation. Expire at window end. Never store raw IP in application counters. |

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
