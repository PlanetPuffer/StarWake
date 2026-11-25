# Damage 1: ships show damage — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every drawn ship shows its hull share: smoke from 50%, fire, sparks and pops from 25%, heavy smoke and loose panels from 10%; a boss sheds panels at each phase mark.

**Architecture:** A render-only module, `src/render/damagelook.js`, holds the state thresholds, picks each ship's wound points from its plan and emits through `effects.js` (its existing smoke and light pools, plus a new pooled panel `InstancedMesh`). `actors.js` calls it per ship per frame. The sim is read, never written.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-27-damage-and-wrecks-design.md` (section 1)

## Global Constraints

- Thresholds inclusive: smoking at share ≤ 0.5, burning ≤ 0.25, critical ≤ 0.1.
- Wounds open 1 / 2 / 3 by state; a ship of radius ≥ 15 has twice as many.
- Damage effects stand aside while either particle pool is over 70% live.
- Panel pool: at most 48, one `InstancedMesh`, its colour buffer made at build (no mid-fight compile).
- Phase mark: 8 panels and sparks.
- No emission for a hidden or cloaked or arriving ship, or one without `dmg`.
- Player puffs capped small and short (it sits in front of the chase camera).
- Rates by carried accumulators, not per-frame dice.

## Review Focus

- A floored ship (the show's, at exactly 0.25) reads as burning: test `damageState(0.25) === 2`.
- A ship with `hullMax` 0 or a dead ship: no NaN state; `damageState` of a non-finite share is intact.
- Many burning bosses at once: pools never exceed their max; test in Task 2.
- A cloaked player at 10% hull does not smoke: test in Task 3.
- Frame-rate independence: one 0.1 s update lays as many puffs as ten 0.01 s updates: test in Task 2.

---

### Task 1: States, wounds and the panel pool

**Files:**
- Create: `src/render/damagelook.js`
- Modify: `src/render/effects.js` (panel pool; damage emitters; `room()`)
- Test: `tests/damagelook.test.js`

**Interfaces:**
- Produces: `damageState(share: number) -> 0|1|2|3`; `SMOKING_AT = 0.5`, `BURNING_AT = 0.25`, `CRITICAL_AT = 0.1`;
  `woundPoints(plan, id, count) -> Vector3[]` (ship frame, deterministic per id, from non-glow parts);
  effects: `damageSmoke(p, size, life, dark)`, `damageFlame(p, size)`, `pop(p, size)`, `panel(p, vel, color, size)`, `room() -> boolean`, `livePanels`.

- [x] Tests: `damageState` at 1, 0.51, 0.5, 0.26, 0.25, 0.11, 0.1, 0, NaN → 0,0,1,1,2,2,3,3,0. `woundPoints` same id twice → same points; points lie within the plan radius; count honoured. Panel storm of 500 → `livePanels ≤ 48`, all burn out.
- [x] Run, see fail; implement; run, see pass; commit.

### Task 2: The damage emitter

**Files:**
- Modify: `src/render/damagelook.js` — `createDamageLook(effects)` → `{ update(entry, dt), shed(entry) }`; entry carries `ship`, `mesh`, and its own `damage` record (wounds, carries).
- Test: `tests/damagelook.test.js`

- [x] Tests: a ship at 0.6 lays nothing; at 0.5 smoke only (light pool unchanged); at 0.2 flames too; at 0.05 panels appear over a few seconds. Ten updates of 0.01 s lay the same puff count as one of 0.1 s. Forty critical bosses for 10 s keep smoke ≤ 1500, light ≤ 3000, panels ≤ 48. `shed` on a boss lays 8 panels.
- [x] Implement; pass; commit.

### Task 3: Wire into the actors

**Files:**
- Modify: `src/render/actors.js` — call `damage.update(entry, dt)` per live ship after posing; on `bossPhase` call `damage.shed` for `sim.boss`.
- Test: `tests/actors.test.js`

- [x] Tests: a dart at 0.2 hull smokes in the scene after some frames; the cloaked player at 0.05 lays none; a `bossPhase` event sheds panels.
- [x] Full `npm test`; browser check on port 5200 (screenshots per state); CHANGELOG; commit.

### Found in the browser check

- A moving ship's smoke laid by time alone came out as separate puffs: smoke is also laid by distance (every 0.6 of a
  puff's width, capped at 40 a second). Test: a cruising ship lays more than a still one, a racing one at most the cap.
- The encounters show's 30° camera drew every particle at about half its world size (the point scale was fixed at
  0.9 × the view's height, tuned for the game's 70° camera). The scale now follows the camera's projection, held equal
  to the old one at 70°. Test in `tests/effects.test.js`.
- Black smoke vanished against space: the dark shades were lifted to the darkest that still shows.
