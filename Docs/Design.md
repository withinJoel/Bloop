# Design

The intended visual direction is Material 3 Expressive with a violet theme, friendly Jane mascot, simple typography and meaningful motion. The four home actions are Send, Connect, Call and Scan. The top-right avatar opens a popover or mobile sheet for inline name editing, light/dark/system theme and sound preference; there is no separate profile screen.

## Theme tokens

| Token | Light | Dark |
| --- | --- | --- |
| Background | `#FAF8FF` | `#13121A` |
| Surface | `#F5EFFA` | `#1D1B24` |
| Primary | `#6750A4` | `#D0BCFF` |
| On primary | `#FFFFFF` | `#381E72` |
| Primary container | `#EADDFF` | `#4F378B` |
| On primary container | `#21005D` | `#EADDFF` |
| Secondary | `#625B71` | `#CCC2DC` |
| Text | `#1D1B20` | `#E6E1E5` |
| Error | `#B3261E` | `#F2B8B5` |
| Success | `#236B50` | `#A1D6BB` |

Use original local SVG illustrations. Jane may welcome, reassure and celebrate without obscuring security warnings. Keep hierarchy clear, reduce cognitive load and provide truthful feedback. Avoid dark patterns and unsupported trust claims. Use tactile feedback around 100–180ms and transitions around 200–350ms; honor reduced-motion preferences. Short original Web Audio tones are enabled only after user interaction. Never celebrate failed or unverified transfers.

Target WCAG 2.2 AA contrast, visible focus, keyboard access, responsive 320px-to-desktop layouts and 44–48px touch targets.
