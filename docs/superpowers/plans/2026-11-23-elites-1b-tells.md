# Elites, PR 1b: the ace's support item, tells and rewards — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native inline, chosen by the owner's
> standing instruction). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish delivery 1 of the elites design. Each ace carries a support item. Elites and aces can be read on the
hull and on the HUD. A seeker or swarm locking you is pointed out and heard. An elite pays more.

**Architecture:**
- `planKit` draws an ace's support item.
- The world runs it on the ace: `armKit` sets up a shield item, and `stepEnemyKits` steps repair and overdrive.
  `hurt` fires the nova.
- The render side gets an elite tell on the ship mesh: wingtip strobes and a pulsing rim.
- The HUD gets two pure helpers:
  - `kitLine(ship)` for the kit line under the target bracket;
  - `enemyLock(sim)` for the lock chevron and its rising tone.
- `destroy` and `scoreKill` pay an elite's rewards.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-elites-design.md`, the remaining half of "Delivery 1, Kits". 1a's plan is
`docs/superpowers/plans/2026-11-23-elites-1a-kits.md`, and its R1 split delivery 1 in two.

## Rulings (the plan's own calls, against the spec)

- **R1. No flare pips on the kit line yet.** Flares come in PR 2, and the pips come with them.
  - Cost if wrong: none; PR 2 adds the pips.
- **R2. Overdrive only for an ace with a roster primary** (a strafer or gunboat). A sniper or frigate ace draws from
  repair, bulwark and nova.
  - Why: overdrive boosts the primary, and those two roles have none. They would carry a dead item.
- **R3. An enemy's overdrive multiplies its fire rate by `rateMul` (1.6); each shot's damage stays as it was.**
  - Its damage per second while overdrive runs is 1.6 × the kit's 1.25 = 2× its role's, for the item's duration.
  - Why: the full player boost (×1.6 rate, ×1.25 damage) would make it 2.5×. The ace is a bounty fight, but the
    anti-goal's budget still guides.
  - It starts once the player is inside `OVERDRIVE_RANGE` (500) and `SEEK_CONE`, when the item is off cooldown.
- **R4. Repair heals a share of the ace's own hull.**
  - The share is the item's `amount / tuning.playerHull`: 37.5% at level 3, over its 3 s.
  - It starts once the hull is at or below half and the item is off cooldown. It runs while stunned (the player's
    does too).
- **R5. Bulwark reshapes the ace's shield at arming.**
  - Its shield maximum and its regen rate are multiplied by the bulwark/standard ratios at level 3.
  - Its regen delay becomes the bulwark's (5 s).
- **R6. Nova:** when the ace's shield breaks, it bursts at `novaRadius` from the ace.
  - The burst deals `NOVA_SCALE` (0.5) × `novaDamage` × the difficulty's damage, to the player only.
  - It re-arms once the ace's shield is full again, as the player's nova does.
  - Its tell: the rim flickers while the nova is armed and the shield is under `NOVA_TELL` (25%).
- **R7. The ace wears the elite tell too.** It keeps its red mark and name.
- **R8. The kit line reads `ELITE · PULSE BLASTERS · SEEKER MISSILE`.**
  - An ace's line starts `ACE` and ends with its support item.
  - It is drawn under the target bracket while the target carries a kit.
- **R9. The lock chevron points at the first enemy locking or painting you.**
  - Off screen it is an edge arrow; on screen it is a chevron above the ship. "LOCK" stays under the reticle.
  - The tone ticks faster and higher as the furthest lock closes (`enemyLock(sim).progress`), in a lower, harsher
    voice than your own lock tick.

## Global Constraints

- The sim stays node-testable and deterministic. The support item is drawn after the secondaries from the same
  `kits` fork, so 1a's planned primaries and secondaries do not change.
- One implementation per item where one exists: overdrive goes through `primaryShot`'s `boost`, and the nova through
  `blast`.
- Pools stay preallocated. No import cycles. CHANGELOG `[Unreleased]` entry, README where it describes elites.
- **Semver:** minor.

## Review Focus

1. An ace whose repair starts while it is dying: a kill mid-heal must still count once and stop the heal.
2. A nova ace whose shield breaks from the player's own nova or EMP: one burst, and none while its shield is down.
3. A bulwark ace in an ion storm: the twist's regen penalty is not undone by the reshape.
4. The kit line on a target that dies or loses its kit mid-frame: no throw, no stale line.
5. An overdrive running when the ace is stunned: no shots while stunned, and the boost ends on time.

---

### Task 1: The ace's support item

**Files:**
- Modify: `src/sim/kits.js`, `src/sim/world.js` (`armKit`, `stepEnemyKits`, `hurt`, `enemyShot`).
- Test: `tests/kits.test.js`, `tests/elites.test.js`.

**Interfaces:**
- Produces:
  - `ACE_SUPPORT = ['repair', 'overdrive', 'bulwark', 'nova']`.
  - `planKit(...)` gives an ace a `support` id (an elite's is `null`), with no overdrive for a role without a primary.
  - `kitShot(primary, tuning, roleDps, rateMul = 1)`.
  - `e.kit.support = { id, stats, active, cooldown }` or `null`, and `e.kit.novaArmed`.
  - Events `{ type: 'support', id, item, on }` on start and end.

Tests:
- `planKit`: an ace's `support` is in `ACE_SUPPORT`, never overdrive for a sniper or frigate, and an elite's is null.
  Seeded runs repeat; the first three draws match 1a's.
- Repair: an ace at 40% hull heals 37.5% of its maximum over 3 s, and not again within its cooldown.
- Overdrive: a strafer ace with a pulse primary, with the player in its cone, fires 1.6× as often while it runs. Each
  shot's damage is unchanged.
- Bulwark: the shield maximum scales by the ratio, and the regen delay is 5.
- Nova: a broken shield bursts once on the player within reach, for `0.5 × novaDamage × difficulty`. It does not
  burst again until the shield is full.
- `kitShot` with `rateMul` keeps damage per shot and divides the period.

### Task 2: The rewards

**Files:**
- Modify: `src/sim/world.js` (`destroy`, `scoreKill`).
- Test: `tests/elites.test.js`.

**Interfaces:** produces `ELITE_POINTS = 2` and `ACE_POINTS = 3` (exported).

Tests:
- An elite always leaves a credit chip.
- An elite scores 2 × `POINTS[role]` and an ace 3 ×, both times the combo.
- A plain kill still rolls `dropFrom` and scores 1×.

### Task 3: The HUD's kit line and lock chevron, and the tone

**Files:**
- Modify: `src/ui/hud.js`, `src/index.template.html` (CSS), `src/audio/audio.js` (`lockWarn(progress)`), `src/main.js`.
- Test: `tests/hud.test.js`, `tests/audio.test.js`.

**Interfaces:**
- Produces:
  - `kitLine(ship)` returns the string, or `''` for a ship without a kit.
  - `enemyLock(sim)` returns `{ ship, progress }` (0 to 1) or `null`.
  - `audio.lockWarn(progress)`.

Tests:
- `kitLine` for an elite and for an ace, and `''` for a plain ship.
- `enemyLock`:
  - `null` with no lock;
  - the first locking ship, with the furthest progress across locks and paints;
  - a dead ship is skipped.
- `lockWarn` is a no-op without audio and plays a tone with it, as `lockTick` does.

### Task 4: The hull tell

**Files:**
- Modify: `src/render/ships.js` (`buildShipMesh(plan, palette, { elite })` and `setElite(time, flicker)`) and
  `src/render/view.js`:
  - pass `elite` at `addShip`;
  - call `setElite` each frame;
  - a glow boost while overdrive runs;
  - green sparks while repair runs.
- Test: `tests/hardware.test.js`, beside the other `buildShipMesh` tests.

Tests:
- An elite mesh has two strobe sprites and a plain one none.
- `setElite` turns the strobes on and off over a second.
- The rim colour rises over its base and comes back.
- A flicker makes the rim drop below its base.

### Task 5: Docs and the deferred note

- CHANGELOG `[Unreleased]` entry and README's elites paragraph.
- Backlog: drop the EMP ring line, since the ring still stands; keep the note that the ring should follow the elite.
- Full suite, bench check, review, PR.
