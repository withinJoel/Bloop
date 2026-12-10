# Protocol

Protocol design is pending implementation and detailed threat review. The product blueprint establishes these requirements:

- Establish one live session address/QR for bidirectional peer sharing; joining a session must not silently expose content.
- Require explicit per-peer requests and user approval before sharing files, screens, cameras, microphones or location.
- Authorize each sender and scope temporary signalling/authorization records to the session and expiry. Expire and revoke access promptly.
- For protected transfers, check password/authorization before revealing file bytes or metadata. Never log passwords or keys; notify senders about failed attempts with receiver-provided display names only.
- Carry file/media payloads over WebRTC peer connections, not the signalling server. Use bounded binary chunks, backpressure, pause/resume checkpoints, incremental integrity hashes and explicit verified-delivery status.
- Use HTTPS/WSS, secure scoped tokens, input validation, rate limits and safe rendering. Treat peer names and messages as untrusted input.
- Keep messages, passwords and cryptographic keys ephemeral. Clear resources and stop media/location sharing on revocation, expiry, disconnect or user stop.

Exact message schemas, negotiation, cryptographic key handling, retry behavior and abuse controls must be specified and tested before protocol implementation. No production protocol is claimed by this setup step.
