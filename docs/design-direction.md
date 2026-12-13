# Design direction — Wall Board

Method: frontend-design skill (plan → review against defaults → build → critique).
Status: 3 directions mocked up, owner to pick.

## Subject, audience, job

- **Subject:** a home wall board with a retro-game soul — 8-bit sprites (incl.
  Ben, the owner's black dog), a calm charcoal room at night.
- **Audience:** one adult with ADHD, glancing from across a room, touching it
  in passing; also their phone.
- **Primary job:** in one glance — *the one thing*, *what's next*, *what's
  left*. Everything else is secondary and quiet.

## Pinned by the owner (the brief wins)

Charcoal base `#121417` · rounded corners · calm, low clutter · big touch
targets · urgency color groups · retro animated sprites · Ben is black ·
dimming at night · Art Mode.

## Shared tokens

| Name | Hex | Role |
|---|---|---|
| Night | `#121417` | page |
| Slate | `#1B1F25` | raised surfaces |
| Chalk | `#E4E1D8` | primary text (warm, not white) |
| Fog | `#8C939C` | secondary text |
| Quest gold | `#F2C94C` | the Focus star / the one bold accent |
| Group colors | `#D9776B` `#E39B5B` `#7FB8A4` `#D9C26A` `#6FA3C7` | urgent, important, health, routine, normal |

**Type** (self-hosted woff2, OFL licensed, ~60 KB total):
- **Atkinson Hyperlegible** — all reading text. Designed by the Braille
  Institute for maximum letter distinction; fits "glance from across the
  room" and tired eyes.
- **Pixelify Sans** — the pixel voice, used in *one or two* places only
  (clock and/or Focus), never for paragraphs.
- Scale (px): 15 / 18 / 22 / 30 / 44 / 96. Sentence case everywhere; no
  tracked-out caps.

**Sprites:** 16×16 pixel art at integer scale (×2 = 32 px, ×3 = 48 px),
sitting on small rounded "chips" (`#2B3038`) so dark sprites like Ben read.

## The three directions

### A — "Quest log"
The Focus box is a quest card: gold pixel star sprite, Pixelify title
"Today's quest", the one thing in large Atkinson. Pixel clock top-left.
Tasks are a log with sprite chips; calendar is an agenda list. Boldness spent
on: **the quest card**.
```
┌ 2:15 PM (pixel) ──────── 64° ☀ ┐
│ ★ Today's quest                │
│   Call the pharmacy  [Done]    │
├─────────────┬──────────┬───────┤
│ Next up ... │ Tasks    │ Agenda│
│ Plan        │ log      │ month │
└─────────────┴──────────┴───────┘
```

### B — "Quiet console"
Almost no chrome: no cards, content floats on Night with hairline group
bars. A single oversized "Next up" countdown (96 px Atkinson) is the hero;
Focus sits under it as one sentence. Pixel font only for tiny section
markers? No — none; pixel only in sprites. Boldness spent on: **the
countdown**.
```
  Next up                       2:15 PM
  Dentist in 45 min  (huge)     Tue, Dec 15   64°
  The one thing: Call the pharmacy  ○
  ───────────────────────────────────────
  Tasks            Plan            Calendar
```

### C — "Game HUD"
The screen reads like a calm game HUD: a pixel "day progress" bar
(3 of 6 done) with Ben sitting at the end of it, a pixel clock, chunky
pixel-bordered panels (2 px stepped corners drawn with box-shadow, still
rounded overall). Boldness spent on: **progress bar + Ben**.
```
  2:15 PM  ▓▓▓▓▓▓░░░░ 3 of 6 done  🐕     64°
  ┌ Quest ★ Call the pharmacy ───── [Done] ┐
  ┌ Tasks ─────────┐┌ Next up ┐┌ Plan ────┐
```

## Review against the generic defaults

- v1 had tracked ALL-CAPS eyebrows on every panel → removed in all three.
- v1 put every section in an identical card → A uses cards only for the
  quest; B uses none; C uses one distinctive pixel frame style with
  different sizes by importance.
- "A · B · C" meta strings → replaced with plain sentences.
- Near-black + single acid accent (default #2) → avoided: warm chalk text,
  gold only on the Focus star, group colors carry meaning not decoration.
- Pixel font everywhere would be a gimmick and hurt reading → limited to
  1–2 elements; Atkinson does the reading.
- Revised during review: B originally used pixel section markers; cut so
  B is genuinely the quiet option.

## Decision

**Owner picked B, "Quiet console" (2026-12-13)**, with two changes:

1. **Only the icons are pixel art.** Everything else stays clean and modern: Atkinson type everywhere (including the clock), no pixel fonts, no game framing (no quest card, no HUD bar). The 8-bit sprites (pill, trash, tooth, Ben, etc.) sit on soft chips.
2. **The background follows the sun instead of staying dark.** `js/sky.js` computes the real sun elevation for Green Valley locally (NOAA formula, no network) and themes the page through CSS variables:
   - Sun above 18°: pale sky over warm paper, dark ink.
   - Sun 0–18°: blends into warm gold near sunrise and sunset.
   - At the horizon the ink flips from dark to light. We blend only within the light side or the dark side, never across, so text never goes grey-on-grey.
   - Sun below 0°: dusk blue with a rose horizon, then blue hour, then deep night (#0F1115) at −18°.
   - Group colours have a darker set for light backgrounds (`SKY_INK.light`) so they keep contrast.
   - Night dimming (22:00–06:30) and Art Mode stay as they are.

Mockup: `mockups/b.html` (tap the times at the bottom to preview the day). A and C are kept for reference only.

**For the build:**
- Re-theme on each clock tick (every 15 s), since the change per tick is tiny.
- At the horizon flip, cross-fade the text and background over a few seconds instead of snapping.
