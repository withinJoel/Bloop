# Protocol

## Hybrid data encryption

Both reliable channels require the WebRTC protocol string `bloop-data-v2`. The following experimental handshake runs over the DTLS-protected control channel for each authorized owner and guest. It uses the [X-Wing implementation](https://github.com/paulmillr/noble-post-quantum) combining X25519 and [ML-KEM-768](https://csrc.nist.gov/pubs/fips/203/final). The handshake and record format are Bloop-specific.

The context is the UTF-8 JSON encoding of `[[ownerId,guestId,generation],ownerFingerprints,guestFingerprints]`. Fingerprints are normalized, unique and sorted within each role. Labels below are UTF-8. Each SHA-256 input concatenates its fields in the stated order. Both parties use fresh, independent 32-byte random nonces for every exchange, even when the optional emoji display is off.

1. **Owner commits.** Send the 1,216-byte ephemeral public key and a 32-byte commitment. Hash `bloop-data-v2/owner-commitment`, context, public key and owner nonce. Keep the nonce private until the reply checks out. The guest accepts at most one early 1,248-byte offer.
2. **Guest responds.** After receiving the offer, encapsulate and send the 1,120-byte ciphertext, guest nonce and 32-byte guest confirmation. Both sides derive the transcript hash over the suite label `bloop-data-v2/XWing/HKDF-SHA256/AES-256-GCM`, context, entire offer, ciphertext and guest nonce. HKDF-SHA-256 uses the shared secret, transcript hash as salt and suite label as info. The six 32-byte outputs are owner and guest control keys, owner and guest file keys, then owner and guest confirmations.
3. **Owner opens.** After checking the guest confirmation, send the owner nonce and 32-byte owner confirmation. The guest verifies the confirmation and recomputes the commitment before enabling its channels. An invalid opening, wrong confirmation, unexpected packet, timeout or unavailable crypto fails the exchange. Both channels require v2. There is no downgrade or plaintext fallback.

The comparison transcript hashes `bloop-data-v2/comparison`, the transcript hash and the revealed owner nonce. The existing `bloop-safety-code-v3` digest combines the sorted fingerprint sets with this comparison transcript. Its first 12 bytes select the 12 emojis. Compare every emoji over a separate trusted channel. This Bloop-specific design uses the commitment ordering principle from [Bluetooth Numeric Comparison](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core_v7.0/out/en/br-edr-controller/security-sec--specification.html). It awaits independent review.

After setup, each message is a binary AES-256-GCM record containing ciphertext and a 16-byte tag. The inner protocols below use UTF-8 control text or a complete binary file frame. Each key has an implicit 96-bit big-endian nonce counter starting at zero with a limit of 2²⁴ records. Replay, reordering, authentication failure or exhaustion ends that connection. Rebuilding requires fresh keys. Closing drops key references and stops pending delivery. A rebuilt connection can resume a file only through the ordinary authorized recovery checks.

The negotiated message limit reserves the tag before choosing a chunk size. Each crypto queue accepts up to 128 pending records and 512 KiB per channel and direction, subject to the existing transfer credit and control budgets. No key is stored with a checkpoint. Audio, video and screen streams remain on separate DTLS-SRTP transports.

## Receiver preview

After an authorized recipient receives a shared list, the client automatically requests thumbnails for up to the first 48 matching image, video or PDF entries, one at a time. This happens before any download request. The limit describes the receiving client's queue. The sender checks the current list, entry index and send permission, and pauses thumbnail parts during a transfer. See [ShareCatalog](../web/src/transfer/ShareCatalog.js) and [ShareThumbnails](../web/src/transfer/ShareThumbnails.js).

| Shared list message | Fields beyond the list ID | Purpose |
| --- | --- | --- |
| thumbRequest | index | Request a picture for this entry. |
| thumbPart | index and the preview fields below | Return one part of the JPEG. |
| thumbNone | index | Move to the next entry when no picture is available. |

### Individual offers

Connect's **Choose file to send** can follow an individual `offer` with a preview while the receiver decides. A file selected from a shared list skips this additional offer preview.

| Type | Additional fields | Effect |
| --- | --- | --- |
| preview | kind, width, height, size, part, parts, data | One part of a JPEG preview. `kind` is `image`, `video` or `pdf`. `size` is the JPEG's byte length, at most 16 KiB. Parts are 2,048 bytes each except the last, sent in order from `part` 0 as base64 in `data`. Every part repeats `kind`, `width`, `height` and `size`. |

The sender draws the preview from the file it just offered: an image scaled to fit 192 px, a video frame about a tenth of the way in (at most one second), or the first page of a PDF. It gives up after six seconds, skips images over 32 MiB, PDFs over 64 MiB and control limits below 3,600 bytes, and sends nothing when it cannot draw one. The receiver still has the name and size.

The receiver treats the frames as hostile. It accepts them only while that offer is unanswered. A frame with the wrong keys, order, count, size, base64 or repeated metadata fails the transfer, like any malformed control frame. A complete preview is then dropped, without failing the transfer, unless it starts with the JPEG signature, ends with its end marker and carries a frame header whose width and height equal the declared values. The browser shows only a Blob URL of type `image/jpeg` and releases it when the prompt closes. The picture is the sender's claim, so the prompt says it may not match the file. A late preview, or one that arrives after Accept, is ignored.

## Step 17 enforcement details

- Room signalling accepts a single SCTP data-channel media section. ICE must identify a nonempty mid or media index zero, and any supplied index must be zero. Audio and video negotiate only on the consented call path. WebSocket input is capped at 128 fragments and 1,024 buffered chunks in addition to the 32 KiB payload limit.
- Calls recheck the 45-second invitation deadline before either side accepts. Each media link allows up to 64 queued or running operations and closes on overflow. Losing the last accepted link stops screen capture even if other invitations are pending.
- File control frames are limited to the smaller of 4,096 UTF-8 bytes and the negotiated SCTP limit. A receiver that took new bytes requires its final write ACK before accepting finish. Empty transfers and fully verified retained files need no new write ACK. Reusing a partial cannot extend its original deadline. Check expiry during preparation, writing and final handoff. The 32 MiB Blob fallback packs short frames into blocks of up to 64 KiB.

## Step 13 calls and screen sharing

Call frames use the ordered room control channel with the `bloop-call:` prefix and the v1 envelope `{v,generation,callId,type,payload}`. The receiving browser checks the bilateral `media` scope, live pair generation and lease. Frames are capped at 32 KiB and the negotiated SCTP limit. Each pair has a 160-frame allowance per ten-second window and a 128 KiB outgoing control queue threshold. New invitations from the same peer are spaced at least three seconds apart and expire after 45 seconds.

| Type | Payload and behavior |
| --- | --- |
| `invite` | `{mode,group}`. The mode is `voice` or `video`. The room owner selects up to three guests before starting. A guest may invite the owner to a one-to-one call. |
| `accept`, `reject`, `leave` | `null`. Accept joins the matching invitation. A participant leaves the call and the owner can end it for everyone. These actions leave the room permissions and data channels in place. |
| `link`, `unlink` | `{memberId,name}` or `{memberId}`. In a consented group call the owner introduces accepted participants to one another and removes members who leave or lose access. One-to-one consent cannot be expanded into a group. |
| `leaseQuery`, `lease` | `{nonce}` or `{nonce,members}`. A guest asks the owner about authorized mesh peers every three seconds. Each peer's link expires at most 12 seconds after its introduction or the local send time of a matching lease query if renewal stops. |
| `rtc` | `{memberId,signal}`. Carries one bounded offer and answer, trickled ICE, or the list of current media slots. The owner forwards only between accepted members and derives the sending member from the control channel. |

Each consented pair has a separate media connection with four fixed slots in order: microphone, camera, screen video and optional screen audio. One side offers and the other answers. Later track changes replace the sender's track in its existing slot. A call places no media in the application signalling service or file channel. An unexpected signalling disconnect ends the call. Scheduled socket renewal can preserve an existing call while the current room grant is live. Loss of authorization or an expired lease closes the affected call connection.

## Step 12 messaging and requests

Room actions use the ordered WebRTC control channel with the `bloop-room:` prefix followed by the v1 JSON envelope `{v,type,operationId,generation,payload}`. The receiving browser binds the actor to its pair and checks the current generation, the live lease and the bilateral `messages` scope before acting. Room frames have a separate 40-frame burst budget replenished at 20 per second per peer, a 16 KiB byte ceiling subject to the negotiated limit, and a 128 KiB outgoing control queue threshold. History retains the latest 200 messages in the current tab. Text uses at most 4,096 UTF-16 code units and links must be absolute HTTP(S) URLs without embedded credentials.

| Type | Payload and behavior |
| --- | --- |
| `message` | `{audience,kind,text}`. Audience is `private` or `group`; kind is `text`, `link`, `code` or `clipboard`. |
| `typing` | `{audience}`. The sender throttles updates and the recipient clears the indicator after 3.5 seconds. |
| `receipt` | `{messageId,status}`. `delivered` means the recipient's client accepted the message into memory. `read` is sent only when the recipient chooses **Send read receipt**. An unacknowledged send becomes unconfirmed after 15 seconds or when the connection ends. |
| `request` | `{resource}`. A guest asks the host for `file`, `screen` or `camera`. There is one pending request per guest and the decision window is 60 seconds. |
| `decision` | `{requestId,approved}`. The host explicitly approves or rejects a matching pending request. An approved file request still requires the host's file-send grant and a new local file choice. The recipient accepts the resulting offer through the ordinary transfer flow. Screen and camera approval records intent and can open call controls when the pair has media permission. Capture still requires its own action. |

Private traffic stays on the selected pair. A host group message is sent separately to each connected messaging peer, with per-peer receipts. For a guest group message or typing event, the host's browser fans out to the other currently authorized connections and adds `author: {id,name}` using the source connection and its self-declared name. Guests accept relay attribution only from the host. A guest's group delivery status covers the host's receipt. Relayed copies have no receipt path back to the original guest. There is no server-side content relay or offline retry.

Messages and draft text are kept in tab memory and cleared when the local session ends. **Export recent messages** downloads the visible history as JSON by an explicit user action. **Read clipboard into draft** accesses text only on click and requires a separate **Send message** action. **Copy text** writes only the chosen message. When the Clipboard API is unavailable or denied, use the system Paste command or the provided selectable copy field.

## Step 11 recoverable transfers

The normal acceptance path remains available. Choosing disk recovery sends `identify` instead of granting initial credit. The sender hashes the selected file in bounded worker reads and replies with `identity {sha256}`. The receiver locates an eligible local partial by its opaque local ID on automatic retry, or by full digest and size after explicit acceptance. An exclusive local lock protects the staged file. The IndexedDB record contains the local ID, size, full SHA-256, committed offset, prefix SHA-256 and expiry. Both the current grant and the original storage deadline apply.

The receiver hashes the stored prefix, verifies its length and digest, and truncates the uncommitted tail before appending. It sends `resume {offset,prefix,chunk,credit}`. The sender checks bounds and rehashes that prefix of the selected source before reading the suffix. Both incremental hash states include the prefix. The receiver flushes OPFS at credit boundaries after at least another MiB, and at the final byte. Only then does it commit the new offset and prefix digest to IndexedDB. Recoverable ACKs add `durable` to the ordinary written offset. The last browser handoff uses the complete size and SHA-256.

Recovery messages wait for hybrid key confirmation. The ordered control channel delivers the owner confirmation before any encrypted catalog or recovery offer. A scheduled recovery acknowledgement defers to teardown when its channel is closing.

A surviving ICE transport continues with its current transfer. A rebuilt transport uses `reoffer {recoveryId,name,size,chunk}` with a fresh transfer ID. Only an already accepted matching recovery ID on that peer and direction permits automatic acceptance. A receiver can send `recoverQuery` for an interrupted transfer. The sender reoffers a retained source or answers `recoverEnded`. Bad proofs fail the transfer. Starting over takes another acceptance. Cancel, removal of a shared source, revocation and emergency stop release affected active resources. **Stop and keep partial** explicitly retains a flushed prefix for later recovery. Startup and expiry sweeps remove expired or orphaned recovery data when the browser can run. Privacy controls clear inactive partials. Receipts keep the most recent ten browser handoffs per connection in memory.

Live catalog changes send `catalogReset` for the previous catalog ID, then publish a fresh paged catalog under a new ID when files remain. Requests against a retired catalog cannot select an item by its former index. Removing an active catalog source also stops that transfer. Editing the selection preserves the invitation and directional grants.

Proposed v1 contract for [Bloop](Architecture.md). The numeric limits below are starting budgets to test. All deadlines use server UTC milliseconds. Derive conservative local countdowns with a monotonic clock, subtract request time, and revalidate after suspension.

## Step 10 catalogs and admission UI

Catalog frames use the same control envelope as file transfers. In catalog frames, `payload.transferId` identifies the catalog for that pair generation. After the directional grant becomes active, the sender sends `catalogPage` with `start`, `total` and an array of `{path,size}` entries. An incomplete page sequence is followed by `catalogNext` with the next contiguous `start`. Pages are bounded by the negotiated message limit and 4 KiB control envelope. Each pair holds at most 1,000 entries and 1 MiB of catalog metadata. The receiver validates paths and aliases across pages before allowing a `requestFile` with an `index`. A requested file's offer adds a `path` and must match the selected catalog entry. A transfer that cannot start responds with `requestUnavailable` and its index. Individual offers from Connect keep the Step 09 fields.

Choosing **Download** sends a catalog request and authorizes acceptance of its matching offer. An unsolicited individual offer waits for explicit acceptance. In either case the receiver opens a browser download stream or temporary storage before granting byte credit. The browser applies its configured download settings and resolves duplicate basenames. Relative folder paths identify shared content. Downloads use only the validated basename.

One room admits at most ten guests, including pending requests. The invitation and local QR carry the same fragment. Blocking a device revokes its grant and creates a replacement invitation. Other guests retain their grants. The owner shows throttled wrong-password notices with the attempted self-declared names.

## Step 09 single-file wire contract

The owner selects file directions when approving a device. Each direction supports one live transfer per grant generation. A chooser action sends one normalized filename, size and payload ceiling over the control channel. Both endpoints check the current direction and lease throughout the transfer. The wire IDs for this protocol are 16 random bytes encoded as 32 lowercase hex digits in JSON. Data frames use the raw ID and the 29-byte header specified below.

Every control envelope has exactly `v` (1), `generation`, `operationId`, `type`, and `payload`. Every payload includes `transferId`. The remaining fields and transitions are:

| Type | Additional fields | Effect |
| --- | --- | --- |
| offer | name, size, chunk | Offer a single file. Both sides validate its name and safe integer size. |
| accept | chunk, credit | The user chose a sink. Use the smaller negotiated chunk. Credit is an **exclusive absolute byte offset**. |
| ack | writtenOffset, credit | The complete previous window was written and hashed. The next window ends at credit. |
| pause | paused | Either endpoint can pause. Resume requires both endpoints to release their own pause. Outstanding writes can settle. |
| finish | size, sha256 | Sent after the last write ACK, or immediately after acceptance for an empty file. Digests use 64 lowercase hex characters. |
| downloadRequested | size, sha256 | The receiver checked the data and finished handing it to the browser download manager. The sender matches both fields before showing **Download requested**. |
| cancel / failure | none | End this transfer and dispose of its resources. A new offer starts at zero with a fresh ID. |

Each frame fills the negotiated chunk except at the file end. A credit window fits at most 32 complete frames and 256 KiB including headers. Each ACK grants one more window, clipped to the offered size. The receiver schedules ACKs at window boundaries with a 16 ms spacing target. ACKs for the active send have their own 16-message burst allowance replenished at 80 per second. Other file controls retain the 40-message burst and 20 per second refill. The sender validates the written offset, credit and durable prefix before advancing.

The sender checks the 512 KiB high watermark including the tag before each read and listens for the 128 KiB low-water event. Peer pumps have independent workers and yield between reads. The shared 8 MiB application queue budget reserves space for transport, worker scratch and pending writes before admitting work. Blob retention has a separate shared 32 MiB budget within the page. Browser, OS and device memory usage may exceed these application budgets.

Ordinary downloads use the selected File snapshot and final incremental digest. Pause/resume stays on the live transfer. After a lost generation, ordinary downloads need a fresh acceptance. Disk recovery uses the Step 11 handshake above.

## Step 08 negotiation and recovery

- The higher canonical peer ID is polite, using case-sensitive code-unit order. Both peers may offer. The polite peer accepts a colliding offer with the browser's implicit rollback. The server tracks outstanding offers in both directions and accepts only the polite peer's answer during glare. The owner opens the two channels on every new pair generation.
- ICE payloads may include `usernameFragment` to bind candidates to the matching SDP. The browser keeps up to 32 pending distinct candidates, drops candidates with retired ICE credentials and discards duplicates. It trickles nonempty candidates and leaves gathering completion to the ICE agent. The v1 `end` frame remains recognized. A native `restartIce()` exchanges fresh SDP within the same authorized pair generation. The v1 `restart` frame requests a new server generation for a full rebuild.
- The signalling server sends `{v:1,type:"receipt",operationId}` to the sender after accepting a signal. An identical replay within the retention window receives a receipt without enqueuing a second event. Changing the payload or target under the same operation ID is rejected. The receiver applies contiguous frames and ACKs the applied sequence. A fresh one-use ticket and the applied cursor resume the mailbox after disconnect. An epoch or pair generation change discards obsolete browser state and outgoing frames.
- A healthy pair can stay open while signalling reconnects, through its current grant deadline. The browser stops the pair when authorization expires. Initial negotiation has 25 seconds before recovery. A disconnected peer gets four seconds for a transient recovery, followed by a native ICE restart with up to 15 seconds to recover. Failure triggers one automatic generation rebuild before offering manual retry. Relay credentials are requested only if the active renewal advertises TURN availability. Credentials are held in memory and renewed before expiry while a relay path is selected.

## Step 07 wire details

All POST routes require an exact Origin and JSON body, including an empty object for basic renewal. Health is GET. Create returns 201 and includes `inviteUrl`. Other successful requests return 200. Invalid JSON or fields return 400, invalid credentials or unavailable privileges 403, conflicts or replay 409, excessive body size 413 and unsupported input types 415. An unavailable store returns 503. Never send file metadata, content, chat or application messages here.

- Public IDs use 22 canonical base64url characters. The invite secret uses 43. Owner, peer and ticket strings are `roomId.randomSecret` with independent 32-byte secrets. The prefix locates a record. Only a matching scoped digest authorizes the full credential. Pass the complete string unchanged. Only join accepts an invite.
- Create accepts optional `scopes`, defaulting to `["connect"]` for negotiation only. Approve requires an explicit nonempty list. `sendFiles` and `receiveFiles` describe the owner's direction relative to a recipient. `messages`, `media` and `location` are bilateral permissions. Every nonempty scope list permits negotiation for its actions. Only owner-to-guest pairs exist at this step. No grant substitutes for consent. Browser enforcement before any manifest or bytes belongs to the later data plane.
- Renew with owner bearer and `{}` for the roster and transient notices. Renew separately with peer bearer and `{"ticket":true}` for a socket or `{"turn":true}` for enabled relay access. Pending peers receive status and deadline only. Approval uses `{operationId,peerId,decision:"approve",scopes}`. Omit scopes on deny. Revoke accepts `{operationId,target}` for room or invite, adds peerId for peer removal and invite rotation, or adds peerId and generation for pair revocation. A guest can pass target self to leave. Pair revocation clears its scopes. Rejoin to request a new grant.
- Connect to `/api/signal`. First auth and every subsequent frame use numeric v=1. A state frame returns peerId, epoch, ack, reset, now and grants. Send `{v:1,type:"heartbeat"}` and `{v:1,type:"ack",sequence}` as needed. SDP payload is `{sdp}`, ice uses `{candidate,sdpMid,sdpMLineIndex,usernameFragment?}`, end and restart require null. A restart changes generation. A discarded sequence marker replaces a removed sender's queued event without exposing its contents. ACK it normally. On reset use the supplied cursor and fresh grants. Identical signal replays are idempotent during the one-minute window. Obtain a new ticket after a socket failure.
- Application transport is HTTPS and WSS except for development on 127.0.0.1. No public origin wildcard, cross-origin cookie access, automatic invite exchange or password storage. The browser retains valid invitation fields in memory through onboarding. The live integration test exercises the exchange without implementing the later sharing UI.

## Capabilities and admission

Use independent CSPRNG 256-bit base64url bearer tokens. Keep only domain-separated SHA-256 digests in shared state. Use random 128-bit public IDs for rooms, peers, operations and transfers. IDs locate records and confer no authority. Compare fixed-length secrets in constant time.

| Credential | Authority | End of validity |
| --- | --- | --- |
| Session invite | Request admission under the current policy. Reusable for multiple recipients. | Rotation, room stop or expiry |
| Owner | Manage approval, pair permissions, invite rotation, removal and room stop. Issue a separate peer credential for the owner's own data connection. | Owner loss, room stop or expiry |
| Peer | Renew its own lease, read its own status and mailbox, signal permitted counterparts. Pending peers can only check status or leave. | Revocation, credential replacement, slot or room expiry |
| Socket ticket | Authenticate one WSS connection for one active peer and epoch. | Atomic consumption or 15 seconds |

1. **Create.** HTTPS `POST /api/create` accepts `{name, expiry, requireApproval, password?}`. Return `{roomId, ownerToken, inviteToken, peerId, peerToken, expiresAt}` only to the creator. Options are session, 5m, 15m, 1h and 24h. Session ends on owner departure with a proposed 24h safety ceiling. No renewal extends the hard deadline. Keep owner and peer tokens separate.
2. **Invite.** Encode only `https://<configured-origin>/join#<roomId>.<inviteToken>` in the shared link and QR. Accept the exact HTTPS origin, path and canonical lengths, with no userinfo or query. Parse locally, immediately remove the fragment with history replacement and hold through name setup in memory. No automatic navigation to scanned links. A reload may require reopening the invite. Optional display-hint suffixes (`.p`, `.t`, `.s`, `.c`, in that order) say that a password is set, that the sender turned on tampering protection, or that the link is a Send or Call link. They grant nothing: the server still checks the password and each device's permissions.
3. **Exchange.** `POST /api/join` sends `{roomId, inviteToken, name, password?}` in a no-store HTTPS body. Check quotas, invite, current owner and policy before KDF work. For protected rooms use asynchronous Node scrypt with random 16-byte salt, N = 131072, r = 8, p = 1, 32-byte output and 192 MiB max memory per job per [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). Limit to two concurrent jobs per instance, no waiting queue. Limit passwords to 1–256 UTF-8 bytes when enabled. Discard plaintext immediately. Store only salt, parameters and verifier under room TTL. Recheck invite version, expiry and policy atomically before reserving a slot. Generic denial on bad credentials. On valid invite and wrong password, send the owner only a throttled notice with the unverified name. Never echo the attempt.
4. **Approve.** Return only `{peerId, peerToken, status, expiresAt}` after successful checks. Reserve at most ten non-owner slots including pending and disconnected peers, with 60 seconds for approval. Owner-only `POST /api/decision` takes `{operationId, peerId, decision, scopes}`. Denial frees the slot. With approval disabled, admission permits only the owner's explicitly configured initial scope. Before approval no roster, SDP, ICE, TURN credentials, file names, sizes, hashes, previews or bytes.
5. **Authorize each direction.** `POST /api/renew` with bearer credential returns current status, epoch, lease and permitted counterpart IDs/actions. Active peers may request a socket ticket. Derive room, role and actor from the validated record. Pair grants name source, destination, action and generation. Default deny. Both browsers check current grants before opening a channel, offering metadata, sending each chunk or acting on control. Only the source user selects items or starts capture. Accepting a request never gives filesystem, clipboard or device access. Require a distinct user gesture for downloads, clipboard, camera, mic, screen and location as applicable. Recheck group membership per destination.
6. **Revoke.** Owner-only `POST /api/revoke` targets a peer, pair grant, invite or whole room with an operation ID. Invalidate affected generations and tickets before notifying, purge affected queues and close affected channels. A block invalidates that peer and rotates the invite to prevent simple re-entry. Existing unrelated peers keep their grants. Names cannot ban a person. Emergency stop closes local resources immediately even offline, attempts room invalidation and reports any unconfirmed remote stop. Explicit owner exit ends the room. No owner election.

For credentialed requests use Authorization Bearer over HTTPS, never query parameters. Enforce exact allowed Origin on state-changing HTTP and WSS upgrade, reject missing or null origins, disable cross-origin credentials and caching. Use HTTPS/WSS, HSTS in production, no-referrer, nosniff and CSP restricted to local assets, same-origin API and explicit WSS origin. Disallow framing, objects, base changes and inline script. No request bodies, fragments, authorization headers, SDP, ICE, names or keys in telemetry. Health returns only availability.

## Signalling and recovery

- Accept only JSON bodies up to 8 KiB on HTTP and UTF-8 text WSS messages up to 32 KiB after reassembly. Disable compression. Enforce strict schemas, version, safe integers, field lengths and state transitions before dispatch. First frame `{v, type: "auth", ticket, lastAck}` within five seconds, then consume ticket and increment connection fence atomically. Close on failure. A stale socket cannot write, drain, ACK or clear its replacement's presence.
- Client signal `{v, type, operationId, toPeerId, generation, payload}` permits offer/answer SDP up to 24 KiB, ICE candidate up to 2 KiB, end-of-candidates or restart. Reject unknown fields, binary input, arbitrary forwarding and client-supplied sender IDs. Server stamps authenticated `fromPeerId`, epoch and destination sequence. Validate exact pair, phase, generation and live leases on enqueue and delivery. Owner decisions and lease updates come from authoritative state. A lost notice cannot restore access.
- Use a per-peer FIFO capped at 64 events **and** 128 KiB with 60-second entry deadlines. Drain at most eight events and 64 KiB per poll, one event per frame. Track highest sent and contiguous applied ACK. Accept monotonic ACK only through delivered sequence on current fence. Trim acknowledged entries. Retain last 128 operation IDs per actor for 60 seconds, reject changed retries and require expected version on mutations. Replayed events are idempotent. If overflow, expiry, an impossible cursor or a sequence gap prevents replay, set reset state, discard obsolete negotiation, refresh grants and renegotiate with a new generation. Never silently skip a missing offer.
- Refresh owner presence via owner-authenticated HTTPS renewal every 10 seconds, expire after 45 seconds without renewal. Return the bounded pending list and throttled notices only to the owner. Refresh peer presence on authenticated client heartbeats every 10 seconds or peer renewal. Server polling alone never extends presence. Peer slots allow 45 seconds for reconnect. A data grant lasts at most 30 seconds, bounded by owner, peer and room deadlines. Refresh via authenticated drains or HTTPS renew. On signalling loss suspend new offers, stop media and live location, and allow existing file traffic only while both endpoints have live grants. Stop on explicit denial, expired grant or uncertain time. These are enforcement limits for cooperating clients. Already sent data cannot be recalled.
- Reconnect before the 300-second Hobby cutoff around 240–270 seconds with jitter, or after unexpected close using exponential backoff from 0.5 to 10 seconds with jitter. Obtain a fresh ticket, reconcile server membership and ACK state on any instance and fence the old connection. Stop retries on denial or deadline. Keep a healthy peer connection across routine socket rollover. For glare use perfect negotiation with the higher peer ID polite. Buffer at most 32 deduplicated ICE candidates per generation until remote description. On failure try one ICE restart, then rebuild after 15 seconds without progress. Show retry if still unreachable. Report direct/relay only from selected candidate stats.

## Abuse budgets

Use shared atomic counters with expiry, keyed by trusted ingress IP digest plus action and independently by room or authenticated peer. Do not trust arbitrary forwarded headers. Apply edge limits before allocating sockets or spending Redis commands where available.

| Operation | Proposed ceiling |
| --- | --- |
| Create, join, upgrade | 5 creates, 30 joins and 30 upgrades per IP per minute, 60 joins per room per minute |
| Password | 5 failures per IP and room per 5 minutes, 30 attempts per room per minute, one owner notice per 10 seconds per room |
| Renew and decisions | 30 per credential per minute per action, reserve stop separately |
| WSS signals | 20 messages/second per peer, burst 40, 256 KiB/second per peer, one authenticated socket per peer |
| Peer control | 16 KiB per message, 20/second per peer, 4,096 characters per chat, latest 200 messages in memory per session |

Return 429 with Retry-After on HTTP limits, 503 on unavailable authority. Close abusive sockets or channels and release their queues. Validate names after trimming to 1–40 characters, reject control characters, render all peer text literally and allow only explicit HTTP(S) links. Treat all peer traffic as hostile even after admission.

## Browser data and file frames

Use ordered reliable WebRTC channels `control` and `file` per authorized pair. Bind to authenticated negotiation and current generation. Control messages carry `{v, type, operationId, generation, payload}`. Restrict each type to its schema and state. Private messages go to one peer, group messages fan out only to approved peers. Limit mesh calls to four participants. Location ends at stop, 5m, 15m, 1h or session end, whichever selected deadline or grant ends first.

An authorized offer carries a random `transferId` and safe integer byte size. Catalog offers also carry the relative path. Require a SHA-256 source digest before resuming across source loss. Normalize Unicode and reject absolute paths, drive prefixes, backslashes, empty or dot segments, control characters, reserved names, trailing dots or spaces, collisions and traversal. Limit paths to 1,024 UTF-8 bytes, 32 components and 255 bytes per component. Use a validated basename for browser downloads so an offered path cannot select or overwrite a destination.

Receiver selects a sink and replies accept with byte credit or declines. Bind one active file per direction per peer to the current offer and channel. File messages consist of a 29-byte big-endian header followed by raw bytes.

| Byte offset | Field | Validation |
| --- | --- | --- |
| 0 | version, u8 | Exactly 1 |
| 1–16 | transferId, 16 bytes | Match accepted transfer, sender and live generation |
| 17–24 | offset, u64 | Decode as BigInt, require exact next byte and safe range before conversion |
| 25–28 | length, u32 | Positive, equal to message size minus 29 and within credit, negotiated limit and remaining file size |

Reject truncated, oversized, duplicate, overlapping, skipped or stale frames before writing or allocating from declared sizes. Abort that transfer on violation. Payload ceiling is the lesser of 16 KiB and negotiated SCTP maximum minus header. Treat an unbounded transport as capped locally, refuse unusable limits. Empty files use no data frame.

Use Blob.slice(), transferable buffers and incremental SHA-256 workers. Round-robin ready peers, reserve capacity for media and pause slow peers independently. Stop scheduling before 512 KiB queued per peer, resume below 128 KiB using bufferedamountlow. Limit unacknowledged payload and inbound write queues to 512 KiB each per peer via receiver credit. Enforce 8 MiB aggregate queued payload per browser across channels, reads, workers and pending writes. Reserve before reading and release on drain or cancellation. Bound retained Blob data separately.

## Save, resume and cleanup

1. For files of at least 64 MiB, attempt a direct attachment stream in the browser. Switch to staging if setup fails before transfer acceptance. Preflight OPFS quota and export space for staged downloads, with Blob fallback up to 32 MiB total when OPFS is unavailable. Decline unsupported sizes before accepting bytes.
2. Serialize writes. Return cumulative `writtenOffset` and new credit only after the sink accepts the bytes. Direct streaming acknowledges consumption or the retained final chunk. It cannot create durable recovery offsets. Advance OPFS recovery state only after flushing staging and verifying its prefix. Pause stops new credit, allowing outstanding writes to settle.
3. Store only opaque IDs, size, source digest when available, durable offset, prefix digest and expiry in IndexedDB. On interruption, reauthorize both sides, reopen or reselect source and sink, rehash source identity and matching prefix, truncate untrusted tail with consent and agree on the last common verified durable offset. Use a fresh transfer ID on restart. Without proof, restart at zero with consent. Lost owner credentials require a new room. Never use a checkpoint as authority.
4. Sender finishes with `{transferId, size, sha256}`. After checking the count and incremental hash, the receiver releases the last chunk and closes the direct response, or closes staging and requests the download. It sends `downloadRequested` with the matching digest. The receipt describes the browser handoff. The browser owns the final disk write.
5. On cancel, revocation, expiry or stop, discard affected queues and secrets, abort unfinished writers, remove app-owned partials and checkpoints, close sockets and channels, stop workers and tracks, clear location watches, detach listeners and cancel pending timers. A completed handoff keeps its temporary URL and staging file for one minute for the download manager to acquire them. Sweep expired orphan partials on next startup. Retain recovery data only for an authorized interruption until its deadline.

## Location sharing (Step 14)

Location is sent to one selected connected peer. Step 17 requires both the `messages` and `location` grants. The owner must opt in to location sharing for the link or for that device at approval. A user gesture starts one-time or live browser geolocation; coordinates, accuracy and device timestamp are displayed in memory. Choose 5 minutes, 15 minutes, 1 hour or the session, and stop at any time. Stopping, expiry, peer disconnect or session teardown removes the app's current display and clears a live watch. Coordinates are excluded from message history and export. A recipient can retain what they saw; expiry cannot erase a copy. Device clocks and background timer throttling can affect expiry display. The external OpenStreetMap link is opened only by the user's click and discloses coordinates to that service. No maps API is used. See [recorded runs](EvidencePack.md#recorded-runs) for simulated location coverage. Physical-device permissions require separate observation.

## Same-network hint

Each grant sent to a client, in a `renew` response or a signalling `state` frame, carries `network`: `same`, `different` or `unknown`. The server sets it by comparing two per-room hashes of the public address each device reached it from, taken when the room was created or the device joined. It is `unknown` when either address was unavailable. The raw address and the hashes are never sent to a client. The value is advisory: carrier NAT can make unrelated devices read `same`, and a VPN or an IPv4/IPv6 difference can make devices on one network read `different`. The client only uses `same` to choose the wording of the failed-connection message. It never changes authorization, ICE or retry behaviour.
