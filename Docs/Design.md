# Bloop experience design

Bloop is the product; Jane is its friendly mascot. This is a design proposal, not a working sharing service. Open [the static preview](DesignPreview/index.html) locally. Its examples are illustrative and do not connect devices, scan, send files or request permissions.

## Visual language

Material 3 Expressive uses a calm violet canvas, generous space, rounded containers and distinct action shapes. Jane (`web/src/Mascot.png`) is used for welcome and reassurance, never as a seal of trust or over a warning. Use system typography with a clear large heading, compact labels and text-first status. Use no unsupported claims. Use 44–48 px targets, clear keyboard focus, semantic controls, WCAG 2.2 AA contrast and labels independent of color.

| Token | Light | Dark |
| --- | --- | --- |
| Background | #FAF8FF | #13121A |
| Surface | #F5EFFA | #1D1B24 |
| Primary | #6750A4 | #D0BCFF |
| On primary | #FFFFFF | #381E72 |
| Primary container | #EADDFF | #4F378B |
| On primary container | #21005D | #EADDFF |
| Secondary | #625B71 | #CCC2DC |
| Text | #1D1B20 | #E6E1E5 |
| Error | #B3261E | #F2B8B5 |
| Success | #236B50 | #A1D6BB |

Tactile state changes last 100–180 ms and transitions 200–350 ms. Respect reduced motion and avoid essential information in animation. Sound is optional, muted until an explicit user gesture and never signals success before verification.

## Expressive components and motion

Implemented in `web/src/Shell.css` (rewritten around morphing blob shapes, a hero Connect tile and a two-device link graphic). Buttons are pills that morph to squircles on press with a spring curve. Added tokens: high surface `#ECE4F8` / `#2A2735`, tertiary `#7D5260` / `#EFB8C8`, tertiary container `#FFD8E4` / `#633B48`. Styled states: segmented theme picker, Material switch, unavailable actions ("Soon"), connection status dots and transfer progress. Progress stripes move only while streaming; success styling appears only after verification. Jane floats and does a jelly squish on hover. Reduced motion removes all animation.

## Journeys and states

- **Welcome and setup:** Explain that sharing starts with an explicit selection and that the sender stays present. Ask for a display name and generate a local SVG avatar. Returning visitors skip setup; preserve an invite in memory through onboarding.
- **Avatar menu:** Top-right popover, mobile sheet. Edit the name inline, choose light/dark/system and sound preference; no profile page. Names are self-declared and are not proof of identity.
- **Home:** Four equally recognizable actions: Send, Connect, Call and Scan. Send selects files or folders; Connect creates a two-way session; Call offers a local preview and device choices; Scan requests camera access only after a gesture and never automatically follows a scanned URL.
- **Invite:** Show expiration, optional password and approval before creating a link. The link and QR represent the same session. Keep the password separate from the link. A protected recipient enters a password before seeing file metadata; wrong password and pending approval have clear recovery. Limit attempts and label the name in notices as self-declared.
- **Transfer:** List individual recipients, progress and status with independent pause, resume, cancel and block. **Accept for download** starts staging and **Download file** hands the staged file to the browser’s download manager. **Verify saved copy** checks the file already downloaded. Distinguish sending, staging, waiting for confirmation, verified, paused and failed. Show verified only after the matching saved-and-verified receipt. Explain that the sender's upload is shared and the browser must remain open.
- **Room:** Provide group and private messages, requests, camera/mic choices, local preview, screen sharing and a prominent stop control. Each new share requires an explicit choice; browser permission is not consent to share everything. End live capture and location on stop or expired permission.
- **Errors:** Explain permission denial with a settings/retry path; show unsupported save/capture, connection failure, expiration, revoked access, storage exhaustion and interrupted or unverified saves without false success. Offer only feasible recovery; already saved copies cannot be recalled.

## Responsive and accessibility behavior

At 320 px stack actions and controls without horizontal scrolling. Use an avatar sheet and full-width dialogs on narrow screens. At tablet/desktop use a bounded content column, two-column action grid and popover. On compatible TVs use enlarged labels and focus rings, generous spacing and keyboard/remote navigation; provide a phone-friendly link or QR alternative where camera or input support is absent. Never assume TV browser compatibility. Maintain logical focus order, announce meaningful status changes without repeated progress chatter, and return focus after dialogs. Verify contrast, zoom, keyboard, screen-reader names and reduced motion on real devices in a later implementation.

## Preview checks

Open `Docs/DesignPreview/index.html` directly. Toggle light and dark; inspect all illustrated states. Use Tab and Shift+Tab and check visible focus. Resize to 320 px, tablet, desktop and a large TV-like viewport. Enable the operating system's reduced-motion preference. The prototype uses example data and disabled illustrative controls where no behavior exists; it does not establish functional, accessibility or browser compatibility evidence.
