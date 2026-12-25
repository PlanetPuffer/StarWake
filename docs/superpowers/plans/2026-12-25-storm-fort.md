# Storm Fort Implementation Plan

**Goal:** the Storm Fort of `docs/superpowers/specs/2026-12-25-storm-fort-design.md`, in five PRs, met by no run until the last.

**Architecture:** the hull is a warship design (`src/gen/warships/stormfort.js`) that the sim's plan and the picture both read. Its fight is
its own file (`src/sim/stormfortfight.js`: mind and rules, pure), called from `ai.js` through `HELM` and from `world.js` through one act, as
`arsenalfight.js` is. What it aims goes through `bossquarry.js`. Its attacks are drawn in `src/render/stormlight.js`.

## Rules that hold in every PR

- Deterministic: every draw from `createRng(seed).fork('stormfort')`.
- `src/sim/world.js` changes are small and local; the rules live in the fort's own files.
- No band or performance limit loosened; nothing in the middle of the screen; no flicker, and Reduce flashing honoured.

## PRs

- [x] **1. Hull.** Design, sim plan and parts, role at weight 0, debug key, falls in four. Tests: `stormforthull.test.js`, `stormfort.test.js`.
- [x] **2. Spears, bolts, balls.** The round clock and who each is meant for; dart, wire and shocks; gas and strike; balls as homing ordnance any
  weapon breaks. Their pictures. Tests: beat, tells, what each lands on you and on a mate, how each is dodged, one dart a ship.
- [ ] **3. Walls and the surge.** Rods as ships any weapon breaks, the cable's order, no wall for a speared ship nor in a surge. Tests: room, times, breaking.
- [ ] **4. The bubble, coils, the inside, the end.** Armour by place and by coils; arcs and pulse; hull and time tuned. Tests: every way to win, far off, hanging back.
- [ ] **5. The switch.** Weight, pay, guide, comms, sounds, music, the curve's model of it; the Ringfort deleted. Sector 5, 8 and 12 beside the Maelstrom and
  the Prism; the full suite; a film.
