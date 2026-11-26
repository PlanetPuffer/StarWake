# Ironmaw 1: the body, the railgun and the machines — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Ironmaw boss's body, its capacitor-charged railgun and its detaching shockwave machines, each
mechanic a reusable part.

**Architecture:** Four general mechanics (the shockwave shell, the detaching part, the capacitor charge, the rail
shot) land in the sim first, each tested with a host that isn't the Ironmaw; then the `ironmaw`, `capacitor` and
`pulser` roles are data plus thin behaviours that combine them; then the view, entries and harness.

**Tech Stack:** Three.js 0.170 (math only in the sim), ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md`

## Global Constraints

- Deterministic: no `Math.random`; new draws from the sim's own forks.
- Every boss damage multiplies by `sim.difficulty.damage`.
- The jelly's and ringfort's pulse numbers stay 110 / 70 / 12 / 35 / band 3.
- No boss over 17 ships; the Ironmaw is 12 in PR 1 (hull, 6 banks, 2 vents, 3 machines).
- Bosses arrive by hyperspace: tests wrap `spawnBoss` in simkit's `landed()`.
- CHANGELOG `## [Unreleased]` entry; semver minor recommended in the PR body only.

## Review Focus

1. A missile already exploding (inactive slot) or a mine/flak/glob inside a discharging shell: only active `missile`
   ordnance goes off. Test in Task 1.
2. A bank destroyed mid-charge: the lit count drops, the charge already filled stays, the shot still comes when the
   rest light. Test in Task 2.
3. All banks destroyed mid-charge: the charge stops and never fires. Test in Task 2.
4. A freed machine when the boss dies: it goes with the boss (no orphan flier). Test in Task 3.
5. Rail stopped by a rock between it and the player: no hurt. Test in Task 4.

---

### Task 1: The shockwave shell

**Files:** Modify `src/sim/world.js` (RING_* constants, ACTS.pulse, stepRings), `src/sim/ai.js` (ROLE_STATS jelly,
ringfort `wave`; `pulseClock`, `pulseGlow`), `tests/curve.test.js`, `tests/curvekit.js`. Test: `tests/shockwave.test.js`.

**Interfaces:**
- Produces: `JELLY_WAVE` (ai.js, frozen `{ max: 110, speed: 70, damage: 12, shove: 35, band: 3, discharge: false }`);
  `ROLE_STATS[role].wave`; world `emitWave(ship, wave)` and `sim.emitWave(ship, wave)` (for tests);
  `pulseClock(ai, pulse, may, dt) -> boolean` (true: pulse now; resets `ai.pulse` to `pulse.every`); `pulseGlow(ai, pulse) -> 0..1`.
- `shockRing` events carry `max` and `speed` from the wave (the view already reads them).

- [ ] Tests: a wave with its own numbers (max 200, speed 100, damage 20, shove 50) hits a player 150 out once for
  20×scale and shoves outward; a discharging wave passing an active enemy missile and an active player missile kills
  both and emits `ordnanceHit` with `targetId: null` at each, and a mine in its shell survives; a non-discharging one
  leaves the missile; `pulseClock` fires after `every`, holds at `tell` while `may` is false.
- [ ] Run, see them fail. Implement. Replace `RING_DAMAGE` imports in curve tests with `JELLY_WAVE.damage`.
- [ ] `npm test` green (creatures, ringfort, curve unchanged). Commit.

### Task 2: The capacitor charge

**Files:** Create `src/sim/charge.js`. Test `tests/charge.test.js`.

**Interfaces:**
- `createCharge(first) -> { mode: 'idle', timer: first, charge: 0, lock: 0 }`.
- `stepCharge(state, standing, total, spec, cooldown, dt) -> null | 'charge' | 'lock' | 'fire'`: idle runs `timer`
  (only with `standing > 0`), then `'charge'` as it starts; charging adds `standing / total / spec.time * dt`;
  reaching 1 returns `'lock'` and runs `spec.lock`; then `'fire'`, back to idle with `timer = cooldown`.
  `standing === 0` while charging: holds (no fill).
- `litCount(state, standing) -> integer`: banks lit of the standing ones (`floor(charge * standing + 1e-9)`, all while
  locking).

- [ ] Tests: 6 of 6 standing, time 6: lights one a second, locks at 6 s, fires `lock` later; 3 of 6: twice as long;
  0: never charges from idle, and a charge in progress holds; bank lost mid-charge: the lit count drops, the shot still
  comes.
- [ ] Fail, implement, pass, commit.

### Task 3: The detaching part

**Files:** Modify `src/sim/boss.js` (`createMount` keeps `detach`, `free: false`), `src/sim/world.js` (`anchored`,
pin loop, `launchPart`, socket rebuild, `bossDown`), `src/sim/ai.js` (nothing). Test `tests/detach.test.js`.

**Interfaces:**
- Mount fields `detach` (bool) and `free` (bool). Part role stat `rebuild` (seconds).
- World `launchPart(host) -> ship | null` (oldest riding part on a detaching mount; sets `free`, velocity host's plus
  `LAUNCH_SPEED` along `mount.up`; emits `scramble` with the part's id) and `sim.launchPart(host)`.
- Rebuild: `host.sockets` (one per detaching mount, `{ mount, ship, at }`); when its ship is dead, `rebuild` seconds
  later a new part is added on that mount (`addPart`), as each step runs.

- [ ] Tests (a dreadnought whose broadside mounts are marked `detach` through `bossParts`' output, with
  `ROLE_STATS.broadside` unchanged, by spawning with a stubbed plan via `sim.spawnBoss` then setting
  `mount.detach = true`; and a `rebuild` read from the role or the default): a launched part is no longer pinned (it
  moves off its mount), still in `host.parts`, not counted by `freeEnemies`; destroyed, its socket gets a new part
  `rebuild` later; the boss down takes freed parts with it.
- [ ] Fail, implement, pass, commit.

### Task 4: The rail shot and `curveAhead`

**Files:** Modify `src/sim/ai.js` (`curveAhead`), `src/sim/world.js` (`fireRail`, `sim.fireRail`). Test
`tests/rail.test.js`.

**Interfaces:**
- `curveAhead(pos, vel, accel, t, out) -> out`: the point a target turning as `leadCurve` reads is at `t` on;
  straight on with no turn.
- World `fireRail(ship, from, dir, spec)` with `spec = { reach, width, damage }`: hurts the player once if within
  `width + radius·HIT_SCALE` of the segment (stopped by `hitsTerrain`), shoves along `dir` by `RAIL_SHOVE` (40);
  emits `beam` `{ from, to, owner: 'enemy', heavy: true }`.

- [ ] Tests: `curveAhead` matches a circle's point after a quarter turn; straight with no accel. A rail through the
  player hurts `damage × scale`; one 10 off with width 5 misses; a rock between stops it (bare sim with a placed rock).
- [ ] Fail, implement, pass, commit.

### Task 5: The roles and the Ironmaw's design

**Files:** `src/gen/shipplan.js` (`ROLE_RADIUS` ironmaw [115,125], capacitor [6,7], pulser [3.6,4.2];
`ironmawDesign`, `capacitorDesign`, `pulserDesign`; `RAIL_MOUNT`; plan fields `muzzle`-free: the rail is
`pivots[0]` with `guns: [0]`), `src/gen/palettes.js` (ironmaw paint, gold group), `src/sim/ai.js` (`ROLE_STATS`:
ironmaw hull 2000 shield 200, capacitor 110, pulser 45/15 with `wave`, `pulse`, `rebuild: 15`), `src/sim/world.js`
(`POINTS` 4500 / 200 / 100). Tests `tests/ironmaw.test.js` (plan), `tests/shipplan.test.js` if it lists roles.

**Interfaces:** mounts in order: 2 vents (belly, normal −Y), 6 capacitors (`order` 0–5, stern first, alternating
sides, normals ±X tipped up), 3 pulsers (`detach: true`). The plan has `pivots[0]` (the rail, guns [0]) and `furnace`
parts with material `heat`.

- [ ] Tests: radius in [115,125] and above the ringfort's max; 11 parts from `bossParts` (2 vents, 6 capacitors with
  orders 0–5, 3 detaching pulsers); hit boxes present; the rail pivot exists; 12 ships including the hull, ≤ 17.
- [ ] Fail, implement, pass, commit.

### Task 6: The behaviours and acts

**Files:** `src/sim/ai.js` (`BOSS_PHASES.ironmaw` in boss.js; `RAIL` `{ first: 4, time: 6, lock: 0.8, reach: 1500,
width: 5, damage: 110 }`; behaviours `ironmaw`, `capacitor: HOLD`, `pulser`; `roleState`), `src/sim/world.js`
(ACTS `rail`, `railLock`, `detach`; `pulse` reads the role's wave). Test `tests/ironmaw.test.js`.

**Interfaces:** `ai.charge` (charge.js state), `ai.aim` (unit, the rail's aim), `ai.launch` (seconds to next
launch). Acts: `'railCharge'` (emit `railCharge`), `'railLock'` (sets `ai.aim` from `curveAhead` at `RAIL.lock`,
emits `railLock`), `'rail'` (fireRail from `gunPoint(ship, 0)` along `ai.aim`), `'detach'` (launchPart). One act a
step: rail acts first, a due launch waits a step. Pulser: riding or free, `pulseClock` with `may` = sees the player
within `wave.max`; free, flies to `PULSER_STAND` (90) off the player.

- [ ] Tests: the rail fires about `first + time + lock` after landing with all banks; never with all destroyed; locked
  aim leads a circling player; a launch happens at phase `launch` and stops at `machines` flying; a pulser near the
  player pulses after its tell and its wave hurts.
- [ ] Fail, implement, pass, commit.

### Task 7: The view, entries, pool, HUD and keys

**Files:** `src/render/actors.js` (LOOKS ironmaw furnace via `setHeat`, capacitor lit, pulser glow), `src/render/lines.js`
(rail aim line while locking), `src/render/effects.js` (heavy beam), `src/main.js` (phase notes, Shift+], audio for
`railCharge`/`railLock`), `src/ui/hud.js` (`BOSS_NAMES`), `src/sim/encounters.js`, `src/sim/encounterfacts.js`
(ironmaw, capacitor, pulser, vent's line generalised), `src/sim/run.js` (`BOSS_FROM.ironmaw = 8`), `src/sim/world.js`
EVENT_TYPES. Tests: the existing encounters/show/variants tests extended where they list bosses.

- [ ] Run `npm test`; fix what lists the bosses. Commit.

### Task 8: The harness and bands

**Files:** `tests/fightkit.js` (FIGHT_SECTORS.ironmaw 8, RINGS.ironmaw 450, ace branch, `rails`/`railed` tallies),
`tests/ironmawfight.test.js`.

- [ ] Write bands from the spec; run; tune "about" numbers; record the table in the spec's "Built: PR 1"; CHANGELOG.
- [ ] Full `npm test`, commit.
