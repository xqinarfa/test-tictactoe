# Design System — Game Gabut CCMUK

<!-- Direction contract: Tactile Tabletop Club Board (seed key: 24a9c876) -->

## Visual World

**Meja Taktik Klub** (*Tactile Tabletop Board*) — warm tournament paper and stone in Light Mode, obsidian-charcoal felt in Dark Mode. The board itself acts as the visual centerpiece via a crisp 8-way SVG rail matrix connecting all 9 adjacent nodes, paired with dimensional puck tokens for **X** and **O** and an analog chess-style evaluation strip.

## Color Tokens

Defined in [src/style.css](src/style.css) under `:root` (Light) and `:root.dark` (Dark):

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg` | `#f2ede3` | `#111419` | Page ground (tournament stone / charcoal felt) |
| `--surface` | `#faf7f1` | `#1a1f27` | Elevated board stage, cards, modal |
| `--surface-sunk` | `#e7e0d2` | `#13171d` | Segmented control trays, subtle wells |
| `--surface-cell` | `#f5f0e6` | `#212731` | Board tiles and inputs |
| `--ink` | `#171a20` | `#f3efe6` | Primary text and active selection |
| `--ink-muted` | `#525965` | `#a6adb9` | Secondary labels and legends |
| `--ink-faint` | `#59606c` | `#8c95a4` | Coordinate indices and counters |
| `--rail` | `#cbbda6` | `#323b4a` | Permanent 8-way SVG board rails |
| `--x` / `--x-ink` / `--x-soft` | `#2355e0` / `#ffffff` / `#e2e9fc` | `#6695ff` / `#0b1020` / `rgba(102,149,255,0.16)` | Player X puck, active card border, eval bar |
| `--o` / `--o-ink` / `--o-soft` | `#c83523` / `#ffffff` / `#fde5e1` | `#ff715c` / `#1c0c09` / `rgba(255,113,91,0.16)` | Player O puck, active card border, eval bar |
| `--valid` / `--valid-soft` | `#0a6e4c` / `#ddf3ea` | `#34d399` / `rgba(52,211,153,0.14)` | Highlighted slide rails and legal target cells |
| `--amber` / `--amber-soft` | `#a86b04` / `#faecd0` | `#f5b83d` / `rgba(245,184,61,0.15)` | GM Mode, Trophy, streak, toast warnings |

## Typography

- **Display & UI:** `Bricolage Grotesque` (weights 500–800) — bold, crisp, slightly playful character without feeling corporate.
- **Data & Measurements:** `JetBrains Mono` (`.font-mono-data` with `tabular-nums`) — used strictly for room codes, numeric scores, evaluation values (`+0.5`, `+M2`), piece counts (`2/3`), and leaderboard stats.

## Elevation & Surface Grammar

- Declare elevation cleanly via **shadow OR border**, never heavy 1px ghost borders under wide blurs:
  - `.board-stage`: `--shadow-board` (soft offset shadow anchoring the playing surface)
  - `.desk-card`: `--shadow-card` (supporting panels, score cards, status readout, header controls)
  - `.desk-tray`: flat recessed `--surface-sunk` well for segmented controls
  - `.piece-puck`: soft drop shadow + subtle top inner highlight (`--shadow-puck`)

## Responsive Layout

Defined via `.game-layout` in [src/style.css](src/style.css):
- **Desktop (`>= 1024px`):** Balanced 2-column split inside `max-w-[920px]` — **Board Stage + EvalBar + Legend** on the left (`1.06fr`), **Match Desk** (mode, difficulty/online panel, scorecards, status, reset controls) on the right (`0.94fr`).
- **Mobile (`< 1024px`):** Ergonomic single-column flow inside `max-w-md` — Match Desk → Board Stage + EvalBar → Reset Controls directly beneath the board for easy thumb reach.

## Signature Board & Motion

- **8-way SVG Rails (`src/components/Board.tsx`):** Permanent lines show all 1-step orthogonal and diagonal connections. Selecting a piece illuminates the valid destination lines in dashed emerald `--valid`. Winning draws a bold SVG strike line across the 3-in-a-row.
- **Motion:** GPU-friendly `seg-pill` sliding indicator, `scaleX` eval bar fill, blur-bridged theme icon crossfade, `@starting-style` panel/modal entrances, touch-safe `@media (hover: hover) and (pointer: fine)` hover states, GSAP place/slide/dot/win/confetti/poop choreography with tween cleanup, and full `prefers-reduced-motion` support.
