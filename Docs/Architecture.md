# Architecture

This is the planned architecture from `Blueprint.html`; it is not implemented yet.

## Planned stack and data flow
- Vanilla HTML/CSS/JavaScript frontend built with Vite.
- Node/Express signalling service deployed on Vercel, using WebSockets where supported.
- WebRTC data channels and media for peer-to-peer encrypted transfers and calls, with STUN and optional TURN.
- Redis may hold temporary signalling and authorization records with TTL. It must not store file content.
- Browser localStorage is limited to the display name, avatar seed and preferences. IndexedDB stores transfer checkpoints. OPFS or a user-selected file supports incremental disk writes.

## Boundaries and constraints
Messages, passwords and keys should remain ephemeral. Use scoped tokens, sender authorization, password checks before exposing bytes/metadata, HTTPS/WSS, CSP, rate limits and safe rendering. Bound memory using binary chunks, backpressure, incremental hashes and cleanup. Direct peer-to-peer transfer reduces hosting bandwidth; TURN, Redis and Vercel have quotas and possible costs. Direct-only mode may fail on restrictive networks. Verify service plans and permissions before connecting services.

## Planned top-level layout
See `Blueprint.html` for the full planned layout. Step 01 creates only the requested root guidance files and `Docs/`; application folders are created when needed.
