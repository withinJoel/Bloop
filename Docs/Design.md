# Bloop experience design

Bloop is the product; Jane is its friendly mascot. The preview below is an early design study. The current home screen leads with **Send** so the visual order matches keyboard navigation. Open [the static preview](DesignPreview/index.html) locally. Its examples are illustrative and do not connect devices, scan, send files or request permissions.

## Visual language

Material 3 Expressive uses a calm violet canvas, generous space, rounded containers and distinct action shapes. Jane (`web/src/Mascot.png`) is used for welcome and reassurance, never as a seal of trust or over a warning. Use system typography with a clear large heading, compact labels and text-first status. Use no unsupported claims. Use 44–48 px targets, clear keyboard focus, semantic controls, WCAG 2.2 AA contrast and labels independent of color.

| Token | Light | Dark |
| --- | --- | --- |
| Background | #F5EFFF | #13121A |
| Surface | #EBE0FC | #1D1B24 |
| Primary | #5A35D0 | #D0BCFF |
| On primary | #FFFFFF | #381E72 |
| Primary container | #D8C5FF | #4F378B |
| On primary container | #1C0066 | #EADDFF |
| Secondary | #54497A | #CCC2DC |
| Text | #16112B | #E6E1E5 |
| Error | #B3261E | #F2B8B5 |
| Success | #14694A | #A1D6BB |

Tactile state changes last 100–180 ms and transitions 200–350 ms. Respect reduced motion and avoid essential information in animation. Sound is optional and muted until an explicit user gesture. Use neutral feedback for browser download requests.

**Drop anywhere.** Dragging files over the window shows Jane in a full-window drop zone (`web/src/drop/`). Her eyes follow the pointer, spring physics drive her lean and squish, and a drop gets a happy squish. On home a drop opens Send; in a session it adds to the shared files; where files can’t go (calls, a guest without permission) the zone says why. Reduced motion keeps only the eyes following the pointer.

## Expressive components and motion

Implemented in `web/src/Shell.css` (rewritten around morphing blob shapes, a primary Send tile and a two-device link graphic). Buttons are pills that morph to squircles on press with a spring curve. Added tokens: high surface `#DCCFFA` / `#2B2933`, tertiary `#9C2A56` / `#EFB8C8`, tertiary container `#FFC1DA` / `#633B48`. Styled states: segmented theme picker, Material switch, unavailable actions ("Soon"), connection status dots and transfer progress. Progress stripes move only while streaming. Jane floats and does a jelly squish on hover. Reduced motion removes all animation.

## Journeys and states

**Help** groups 55 FAQs into ten numbered topics. Start with Bloop basics, choose an action, set link options, invite or join, review security, check the connection, transfer files, use messages and location, explore calls and screens, then troubleshoot. Each topic has a large heading and a short introduction. Next follows that order. The desktop dialog spans up to 59rem with a topic sidebar. Phones use a topic picker. Search covers every topic and clearing it returns to the previous one.

In Bloop basics, “Why use Bloop instead of other file-sharing apps?” explains sender approval and distinguishes experimental file and message protection from media encryption. Search by app or feature. The comparison keeps feature names on the left and app names at the top as you scroll. Use ✓ for support, ✕ for an established limitation and — when the [published sources](Requirements.md#file-encryption-and-peer-verification) leave support unclear.

Each answer includes a short Jane animation and a caption. Opening the answer plays it once. Replay repeats it, and closing the answer stops it. Reduced motion shows the final illustration without a replay control. The scenes use example data and never start a session or request permissions.

- **Welcome and setup:** A first visit at `/` starts with a short, skippable intro of three steps led by Jane: who she is, that sharing needs no account and leaves no cloud copy, and that the sender chooses what is shared, approves each guest and sets expiry. Each step is one small, honest action, with a progress pill and a caption from Jane; claims stay factual and nothing is scarce or urgent. The name is asked last ("One last thing…"), with a reminder that it can be changed at any time. After the name, a first visit shows a brief celebration ("Lovely to meet you, {name}!") before home, and invited guests skip both the intro and the celebration. Generate a local SVG avatar. Returning visitors skip setup; preserve an invite in memory through onboarding.
- **Avatar menu:** Top-right popover, mobile sheet. Edit the name inline, choose light/dark/system and sound preference; no profile page. Names are self-declared and are not proof of identity.
- **Home:** Four equally recognizable actions: Send, Connect, Call and Scan. Send selects files or folders; Connect creates a two-way session; Call offers device choices; Scan requests camera access only after a gesture and never automatically follows a scanned URL.
- **Invite:** Show expiration, optional password and approval before creating a link. The link and QR represent the same session. Keep the password separate from the link. A protected recipient enters a password before seeing file metadata; wrong password and pending approval have clear recovery. Limit attempts and label the name in notices as self-declared.
- **Transfer.** List individual recipients, progress and status with independent pause, resume, cancel and block. Use **Download** for a listed file or **Accept** for an individual offer. Either action can start a direct download or prepare temporary storage. Show when Bloop is streaming to the browser downloads manager. Staged files download automatically after the integrity check. Explain that the sender's upload is shared and the browser must remain open.
- **Room:** Keep calls, messages, requests and files in the same session. Open **Calls and screen sharing** for an incoming invitation. Show the caller and group scope before the accept and decline actions. Keep microphone, camera, share and end controls together, with a per-source fullscreen button when available. Each new capture requires an explicit action. End live capture on stop or expired permission.
- **Errors.** Explain permission denial with a settings or retry path. Show unsupported downloads or capture, connection failures, expiration, revoked access, storage exhaustion and interrupted transfers. Offer recovery actions the browser supports.

## Responsive and accessibility behavior

At 320 px stack actions and controls without horizontal scrolling. Use an avatar sheet and full-width dialogs on narrow screens. At tablet/desktop use a bounded content column, two-column action grid and popover. On compatible TVs use enlarged labels and focus rings, generous spacing and keyboard/remote navigation; provide a phone-friendly link or QR alternative where camera or input support is absent. Never assume TV browser compatibility. Maintain logical focus order, announce meaningful status changes without repeated progress chatter, and return focus after dialogs. Verify contrast, zoom, keyboard, screen-reader names and reduced motion on real devices in a later implementation.

## Preview checks

Open `Docs/DesignPreview/index.html` directly. Toggle light and dark; inspect all illustrated states. Use Tab and Shift+Tab and check visible focus. Resize to 320 px, tablet, desktop and a large TV-like viewport. Enable the operating system's reduced-motion preference. The prototype uses example data and disabled illustrative controls where no behavior exists; it does not establish functional, accessibility or browser compatibility evidence.
