# Flares that seek Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flares become interceptors. A press releases them one after another. Each flies to meet the nearest threat no other flare has taken: an enemy missile on you, a leech, a spore or a running needlefin, or, for an elite's flares, your missile on it. A met missile is destroyed and a met creature burnt, with a latched leech shed first. With no threat in range, a flare strikes the nearest hostile as a small missile. Luring is deleted.

**Architecture:** The pool (`flares.js`) flies its flares. Each one carries `from` (its thrower), `target`/`targetId`, `speed`, `accel`, `turnRate`, `prev` and `goal`. The pool homes a flare on its `goal` when `homing` is set, as `ordnance.js` homes a missile, and drags it otherwise. The world (`world.js`) owns three pieces:
- **The release:** `throwFlares` queues a stream, and `releaseFlares(dt)` lets one flare out each `FLARE_STAGGER`.
- **The targets:** `aimFlares()` picks each flare's target (threats spread by fewest takers, then nearest, else the strike) and sets its goal from `leadTarget`.
- **The meeting:** `meetFlares()` burns or strikes ship targets after the flares move, and `soakOrdnance` destroys any other-side missile whose path touches a flare's path over the step.

The lure goes from `world.js`, `ai.js` and `ordnance.js`.

**Tech Stack:** Three.js 0.170 (Vector3 only in the sim), ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-24-flares-seek-design.md`

## Global Constraints

- Deterministic: no random draws for flares. Targets are chosen by distance, the pool's slot order and `sim.enemies`' order.
- No allocation per flare or per step in the pool or the aim. Scratch vectors and reused arrays only.
- Per-level `count`, `cooldown` and `burn` unchanged. `lure` → `seek` (250 / 350), and `base.damage` is 10.
- Numbers: `FLARE_STAGGER` 0.12, `FLARE_SPLAY` 20°, `FLARE_SPEED` 160, `FLARE_ACCEL` 240, `FLARE_TURN` 4. `FLARE_THROW` (40), `FLARE_TILT` (10°), `FLARE_TOUCH` (4) and `FLARE_LIFT` (1) stay.
- Never sought: anything not `targetable`, a ground target or one in a storm (the player's strike), and the player while `unseen` (an elite's strike).
- CHANGELOG `[Unreleased]` → Changed. README: the flares lines. Semver: **minor** (PR body only; no version file edits).

## Review Focus

1. **A missile slot reused:** a flare chasing missile A must drop it when A's slot is reused by missile B, which its `serial` shows. Test in Task 3.
2. **A thrower that dies mid-stream:** no more flares come out of a dead elite or a destroyed player. Test in Task 2.
3. **A cloaked player against an elite's striking flares:** the flares don't seek them. Test in Task 3.
4. **A head-on meeting at full speed:** a flare and a missile closing at about 250 u/s must not pass through each other between steps (the swept test on both paths). Test in Task 4.
5. **A burnt creature that lives** (a leech at a later sector's hull) stays a threat and draws the next flare. Test in Task 4.

---

### Task 1: The pool flies

**Files:** Modify `src/sim/flares.js`. Test `tests/flares.test.js`.

**Interfaces:**
- Produces `spawn({ pos, vel, life, owner = 'player', from = null, speed = 0, accel = 0, turnRate = 0 })`. A slot gains `prev`, `from`, `fromId`, `target` (null), `targetId` (-1), `homing` (false), `goal` (Vector3), `speed`, `accel` and `turnRate`. `lure` goes.
- `step(dt, onExpire)`: copies `prev`, then homes the flare when `homing` (turning toward `goal` by `turnRate·dt` and gaining `accel·dt` up to `speed`), or drags it by `FLARE_DRAG ** dt` when not, then moves it.

- [ ] Test (pool level): a homing flare turns toward its goal by at most `turnRate·dt`, and its speed climbs by `accel·dt` up to `speed`. A flare that isn't homing slows by `FLARE_DRAG`. `prev` holds the position from before the step.
- [ ] Implement. Commit.

### Task 2: The release

**Files:** Modify `src/sim/world.js` (`throwFlares`, a new `releaseFlares`, `stepFlares`). Test `tests/flares.test.js`.

**Interfaces:**
- `throwFlares(shooter, st, count = st.count)` → the number queued. The room is `max − activeCount − queued`. The player's press is clipped to the room. An elite's is refused when `room − count < FLARE_RESERVE`. It emits `flares` with the count queued, and no longer sheds leeches.
- `releaseFlares(dt)`, the first thing in `stepFlares`: each stream releases one flare at once and then one each `FLARE_STAGGER`, from the tail at `FLARE_THROW`, `FLARE_TILT` up and `±FLARE_SPLAY` in turn, with `from: shooter`, `speed: FLARE_SPEED`, `accel: FLARE_ACCEL` and `turnRate: FLARE_TURN`. A stream whose shooter is dead is dropped.

- [ ] Tests: a press releases one flare at once and the rest one each 0.12 s (count after steps), all behind the ship; one `flares` event with the count; the crowded-pool tests count queued flares; a player destroyed mid-stream releases no more.
- [ ] Implement; delete `FLARE_ARC`. Commit.

### Task 3: Seeking

**Files:** Modify `src/sim/world.js` (a new `aimFlares`, called in `stepFlares` before `sim.flares.step`). Test `tests/flares.test.js`, `tests/eliteflares.test.js`.

**Interfaces:**
- A threat for flare `fl` is one of these:
  - a missile `o` of the other side with `o.target === fl.from` and `o.targetId === fl.from.id`;
  - for the player's flares, a targetable leech, spore, or needlefin with `ai.shoal.mode === 'run'` and not `ai.past`.
- The threat must be within `seek` of the flare. The flare stores a missile by its `serial` in `targetId`, and a ship by its `id`.
- The pick: the fewest takers among the live flares, then the nearest. A flare keeps a valid threat. A striking flare switches to a threat when one is in range.
- The strike target:
  - for the player's flares, the nearest `targetable`, non-grounded, non-stormy enemy within `seek`;
  - for an elite's flares, the player (if alive and not `unseen`) or a live wingman within `seek`.
- `fl.threat` records which kind the flare holds (true for a threat). With no target, `homing` is false.

- [ ] Tests: two missiles and two flares: each takes its own (the nearest untaken); one missile and three flares: all three on it; a flare drops a missile whose slot is reused; no threat in range → it strikes the nearest enemy; a hidden (veiled) ship nearer than a seen one is never sought; an elite's flares don't seek you while cloaked.
- [ ] Implement. Commit.

### Task 4: Meeting

**Files:** Modify `src/sim/world.js` (`meetFlares`, `soakOrdnance`, `soakBolts`, `flareOut`), `src/sim/arsenal.js` (`base.damage: 10`, `seek`). Test `tests/flares.test.js`, `tests/eliteflares.test.js`.

**Interfaces:**
- `meetFlares()` runs after `sim.flares.step`. A flare holding a ship target whose path `prev→pos` passes within `target.radius + FLARE_TOUCH` of it acts on it:
  - **a creature threat:** a latched leech is `shed(e)` first, then `hurt(e, damage, …, 'player')`;
  - **a strike:** `hurt(t, damage × (enemy ? sim.difficulty.damage : 1), …, credit(owner), null, fl.fromId)`.
  - Then `flareOut(fl, true)`.
- `soakOrdnance`: a missile of either side touching a flare of the other side, or an enemy mine touching a player's flare, tested on both paths. The relative segment `(o.prev − fl.prev) → (o.pos − fl.pos)` is checked against `FLARE_TOUCH`.
- `soakBolts`: the same relative test for an enemy bolt against a player's flare.

- [ ] Tests: a met enemy missile is destroyed and the player is unhurt; a head-on meeting at full speed is caught; a latched leech is shed, burnt (hull down 10) and, at sector 1, destroyed by its second flare; a spore is burnt and scored; with no threat, a flare damages the nearest enemy by 10; an elite's flares meet your seeker and the elite is unhurt; the EMP still douses an elite's flares; the sim is deterministic (two runs, the same flare and enemy states).
- [ ] Implement. Commit.

### Task 5: The lure deleted

**Files:** Modify `src/sim/world.js`, `src/sim/ai.js`, `src/sim/ordnance.js` and `src/ui/hud.js` (a comment). Tests: `tests/flares.test.js`, `tests/needlefins.test.js`, `tests/defenses.test.js`, `tests/missilewarning.test.js`, `tests/barbshell.test.js`, `tests/effects.test.js`, `tests/eliteflares.test.js`.

- [ ] Delete what the spec's "What goes" lists. Rewrite the lure tests as meeting tests (battery missiles met by a flare; the warning ends when a flare meets the missile; a running fin is met and burnt), and drop the ones whose behaviour is gone (lured passes, a creature keeping its first flare, and so on). Drop the `lure:` argument from the tests' `spawn` calls.
- [ ] `grep -n "lure" src` finds only the changed copy. Full suite green. Commit.

### Task 6: The item, the copy and the docs

**Files:** `src/sim/arsenal.js` (the blurb), `src/ui/loadout.js` (the rows), `src/sim/encounterfacts.js` (the tips), `README.md`, `CHANGELOG.md`. Tests `tests/arsenal.test.js`, `tests/loadout.test.js`.

- [ ] The item's expected numbers; the loadout rows Flares, Cooldown, Burn time, Seek range, Damage; the blurb verbatim from the spec; the tips for the leech, spore, needlefin and elite say "meet" or "burn", not "lure".
- [ ] The CHANGELOG entry under Changed; the README lines. Commit.
