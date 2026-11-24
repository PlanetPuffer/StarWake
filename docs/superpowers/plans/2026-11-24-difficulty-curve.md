# The difficulty curve Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Later sectors that a fully upgraded ship can clear. Wave sizes stop growing at sector 6 and hull growth halves after it; later sectors get harder through their mix instead (a second lone elite from sector 7, more creatures, creature wave caps one higher from sector 9). A node harness measures every sector against a stock and a maxed Wayfarer and holds the owner's bands. Sectors 1–6 do not change.

**Architecture:** The curve stays in `src/sim/run.js`. `CURVE_TOP` (6) bounds `waveSize`'s sector term and the full hull step in `difficulty`; `MAX_WAVE` goes. The mix shift is one function, `mixShift(s)`: `{ creatures, secondElite, capRise }`, 1/0/0 up to sector 6. `roleMix` grows the creature shares by `creatures`, taking the room from darts and strafers only; `planWave` and `extraGroup` read the wave caps with `capRise` added to the creatures' caps; `planWaves` rolls a second lone elite on the `elites` fork just after a wave's first lands. `planWaves` takes the shift as an option (default `mixShift(s)`), so the harness can measure a sector without it. The harness is `tests/curvekit.js` (the model) and `tests/curve.test.js` (the bands, and the printed table).

**Spec:** `docs/superpowers/specs/2026-11-24-difficulty-curve-design.md`: The curve, The harness (the model and the bands), What the model says, Delivery, Left to the builder.

**As built** (this plan is as written before the harness ran; the spec's Built section has the rulings): damage holds at sector 6 rather than its step halving, and `DAMAGE_CAP` goes; creatures grow 0.05 a sector, not 0.1; the creature caps do not rise, so there is no `capRise` and `planWave` and `extraGroup` are unchanged; surfaces take no mix shift (`surfaceMix`); "no wall" is checked from sector 7.

## Global Constraints

- Sectors 1–6: `waveSize`, `difficulty`, `roleMix`, the wave caps and every seed's waves exactly as today.
- `waveSize(s, w)` reads `min(s, 6)`; `difficulty(s).hull = 1 + 0.12 (min(s, 6) − 1) + 0.06 max(0, s − 6)`, capped at 2.5. Damage stays unless the harness needs its step halved after 6 the same way.
- Mix shift: second lone elite from sector 7 at `min(0.6, 0.15 (s − 6))`; creature shares × `min(1.5, 1 + 0.1 (s − 6))`, room from darts and strafers only; creature caps +1 from sector 9. Constants tuned to the bands.
- Harness: sectors 1–15, many seeds × five environments, no twist; a stock and a maxed Wayfarer (Hull, Engines, Boost, pulse, standard shield at 5); reference a stock Wayfarer in sector 3.
- Bands: maxed attrition ≤ 1.5× and wave kill time ≤ 1.8× to sector 12; ≤ 2× and ≤ 2.1× to 15; ≤ 8% a sector from 6; sector 12 above 6; the shift adds ≥ 5% at 12; stock sector 8 ≥ 3×.
- The sim stays deterministic: every draw from its own fork; no draw added before sector 7.

## Review Focus

1. Sectors 1–6 are bit-for-bit unchanged: sizes, multipliers, mixes, caps, and the elite stream's draws.
2. The mix shift is right: shares still sum to 1, never negative; only darts and strafers give room; creature caps (not raiders') rise from sector 9, in `extraGroup` too.
3. The second elite: rolled only after a first lands, never on the twist's wave, never the same group, never the ace.
4. The harness reads the real numbers (`planWaves`, `difficulty`, `ROLE_STATS`, `bossParts`, `ITEMS`) and its model is honest: work, threat, kill time, attrition as the spec defines them; the bands are asserted, not only printed.
5. Tests that pinned sectors past 6 are updated, not weakened.

### Task 1: The harness, failing
- `tests/curvekit.js`: the player (stock, maxed), the sector model (work, boss work, threat per slot, field fullness), the threat table from each role's own numbers.
- `tests/curve.test.js`: the eight bands and the printed table. Watched failing on today's curve.

### Task 2: The curve
- `run.js`: `CURVE_TOP`, `waveSize`, `difficulty`, `MAX_WAVE` deleted, `mixShift`, `roleMix`, the caps, the second elite, `extraGroup`; `world.js` the relay's call.
- Tests: run and elite-wave tests updated where they pinned a sector past 6; the shift's own tests (shares, caps, the second elite).
- Tune the constants to the bands; record each ruling in the spec's Built section.

### Task 3: Docs
- CHANGELOG `[Unreleased]` Changed; README where it describes the curve; spec Built notes; backlog minors.
