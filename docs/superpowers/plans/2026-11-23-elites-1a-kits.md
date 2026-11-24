# Elites, PR 1a: kits from the roster — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native inline, chosen by the owner's
> standing instruction). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Elites and the bounty's ace fight with a kit from the player's roster: a roster primary in place of a
bolt-firing role's guns, and roster secondaries fired by the player's own weapon code under AI rules with tells.

**Architecture:**
- A new pure module, `src/sim/kits.js`, holds the `KITS` table and `planKit`.
- `planWaves` puts a planned kit on each elite group and on the ace, drawn from a `kits` fork. Today's wave plans do
  not shift.
- The world's secondary firing code takes a shooter, so one implementation per item serves the player and enemies.
- A new `stepEnemyKits` runs each kit secondary through `stepSecondary` with the player as its target.

**Tech Stack:** Three.js 0.170 maths only in the sim, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-elites-design.md`. This plan is "Delivery 1, Kits", split in two (see
Rulings).

## Rulings (the plan's own calls, against the spec)

- **R1. PR 1 is split.** 1a is this plan. 1b is the ace's support item, the hull tell (strobes and the pulsing rim),
  the HUD kit line, the edge chevron and rising tone, and the rewards.
  - Why: PR 1 is the size of three ordinary PRs, and each half plays on its own.
  - Cost if wrong: one more review cycle.
- **R2. A kit primary's damage is derived, not scaled per item.** Each shot deals
  `KIT_DPS × (enemyBoltDamage / fireInterval(role)) × period / pellets × difficulty.damage`, with `KIT_DPS = 1.25`.
  - Why: the anti-goal caps an elite at about 1.5× its role's damage per second. Deriving the damage holds that for
    every primary at every level.
  - Cost if wrong: a rail elite's single slug could feel weak. It is tunable.
- **R3. Per-item scale for kit secondaries:** `ENEMY_SCALE` = { seeker 0.8, swarm 0.75, lance 0.375, flak 0.5,
  mines 0.4 }, applied to the level's `damage`, then × `difficulty.damage`.
  - Why: the spec's intents are seeker ≈ 2×18 = 36 (0.8 × 45) and lance ≈ 1.5 × `SNIPE_DAMAGE` = 45 (0.375 × 120).
    Flak and mines are held near an enemy mine's bite.
  - The EMP's radius and stun are kept as they are; a stun is not applied to the player anyway.
- **R4. The sniper's lance and the frigate's seeker or swarm fire from their existing acts** (`snipe`, `launch`). They
  do not go through `stepEnemyKits`.
  - Why: the spec says "in place of its beam" and "its launch becomes a roster launch". Their cue, aim line and
    cadence already are the tell and the trigger.
- **R5. EMP tell:** once the player has been inside 0.8 × radius for 0.5 s, a 1 s wind-up starts (an `empWind` event
  with the radius), then the pulse fires.
- **R6. Rail tell:** when a rail elite's trigger comes due, it emits `glint` and fires the slug 0.4 s later.
- **R7. A lock or paint that leaves its rule is reset** (`resetSecondary`), never released. A release would fire a
  missile straight ahead.
- **R8. Enemy kit charges:** 1 for an elite and 2 for an ace. Each recharges at the item's rate.

## Global Constraints

- The sim stays node-testable. The run stays reproducible from its seed and route. Kits come from
  `createRng(seed).fork('kits')`, so `planWaves`' groups are unchanged for the same seed.
- One weapon implementation per item. No enemy-only copies of `launchMissiles`, `fireLance`, `launchFlak`, `dropMine`
  or `pulse`.
- No import cycles (`tests/imports.test.js`). Pools stay preallocated. Enemy kit mines share `ENEMY_MINES` with the
  minelayer's.
- `ELITE_FIRE` is deleted.
- No kits for creatures, bosses, boss parts, ground targets or carrier fighters. No elites on surfaces.
- CHANGELOG `[Unreleased]` entry and README enemy and twist text. Semver: **minor**.

## Review Focus

1. A player cloaked or in a storm draws no enemy secondary. Nothing locks onto the player while unseen.
2. An enemy EMP never stuns the player's controls. It strips the shield, wipes the player's shots in its radius and
   resets the player's secondaries.
3. The dense elite-twist wave fires at most one non-ace kit secondary per `KIT_GAP` (1.5 s).
4. An enemy killed mid-lock leaves no live lock, warning or wind-up.
5. The player's own weapons behave exactly as before. The existing suite is the proof.

---

### Task 1: `kits.js` and planned kits

**Files:**
- Create: `src/sim/kits.js`
- Modify: `src/sim/run.js` (`planWaves`)
- Test: `tests/kits.test.js` (new), `tests/twists.test.js` (the ace group's deepEqual)

**Interfaces:**
- **Produces:**
  - `KITS` (frozen `{ role: { primary: string[], secondaries: string[] } }`). The rows:
    - dart: pulse; mines, flak
    - strafer: pulse, scatter; seeker, emp, flak
    - gunboat: rail, pulse; swarm, seeker, flak
    - sniper: none; lance, mines
    - frigate: none; seeker, swarm
    - minelayer: none; flak, emp
    - rammer: none; mines, emp
    - shielder: none; emp
  - `planKit(rng, role, ace = false)` returns `{ primary: id | null, secondaries: id[], level }` or null for a role
    not in `KITS`.
    - An elite gets one secondary at level 1.
    - An ace gets two different secondaries at level 3, drawn from its row widened with the strafer's and the
      gunboat's secondaries. An ace's primary is drawn only if its row has one.
  - `planWaves(rng, s, env, { planet, twist, kitRng })` sets `kit` on elite groups and the ace group, when `kitRng`
    is given and the role has a row.

- [ ] Test: the `KITS` rows above, exactly.
- [ ] Test: `planKit` is deterministic for a seed. Over 200 draws, every elite secondary comes from its row. An ace
  gets two distinct secondaries and level 3. A creature (`jelly`) and a boss (`carrier`) get null.
- [ ] Test: `planWaves` with `kitRng` has the same groups (roles, counts, elite and ace flags) as without it. Only
  elite and ace groups carry `kit`.
- [ ] Run, see RED. Implement. Run, see GREEN. Commit.

### Task 2: firing code that takes a shooter

**Files:** `src/sim/world.js`. Test: the existing suite. This is a refactor with no change for the player.

- [ ] Change these to take a `shooter` (the player, or an enemy):
  - `fireSecondary(shooter, st, shot)`
  - `launchMissiles(shooter, st, targets, per, spread, kind)`
  - `fireLance(shooter, st, kind, dir = null)`
  - `launchFlak(shooter, st, kind)`
  - `dropMine(shooter, st, kind)`
  - `pulse(shooter, st)`
- [ ] The owner is `shooter === player ? 'player' : 'enemy'`. Positions, the nose and velocity come from
  `shooter.flight` and `shooter.radius`.
- [ ] `fireLance` for an enemy:
  - It runs along `dir`, its aim.
  - It hurts the player via `strike(hits, false, kind)`.
  - It burns no rocks or structures: the sniper's beam does not cut them either.
  - It emits `beam` with owner `'enemy'`.
- [ ] `dropMine` for an enemy uses the `ENEMY_MINES` cap, the oldest enemy mine going.
- [ ] `pulse` for an enemy, when the player is within the radius:
  - The player's shield goes to 0, with the regen delay.
  - The player's projectiles and ordnance in the radius are killed.
  - Every player secondary is reset, and so is `cancelHolds`.
  - No stun is applied to the player.
  - It emits `emp` with owner `'enemy'`.
- [ ] Run the full suite: unchanged pass count. Commit.

### Task 3: arming kits, enemy primaries, `ELITE_FIRE` deleted

**Files:** `src/sim/world.js`, `src/sim/kits.js`. Test: `tests/elites.test.js` (new).

**Interfaces:**
- **Consumes:** `planKit` output on `next.kit`.
- **Produces:**
  - `e.kit = { primary: createPrimary | null, secondaries: createSecondary[], ace, glint: 0, empNear: 0, empWind: 0 }`.
  - The secondary's `stats` is its own copy, scaled per R3 and R8. The seeker's and swarm's `lockTime` and
    `paintInterval` are ×1.5.
  - `KIT_DPS` and `ENEMY_SCALE` are exported from `kits.js`.

- [ ] Test: an elite dart's shots in the twist's last wave carry a pulse primary. A pulse elite's damage per second
  (damage × pellets ÷ period) is 1.25× its role's (`enemyBoltDamage / fireInterval × difficulty`), within 1e-9.
  The same holds for scatter and rail.
- [ ] Test: with a rail elite, a `glint` event comes 0.4 s (±DT) before its slug spawns.
- [ ] Test: `ELITE_FIRE` is gone. A kitless elite (a creature) fires at its role's own interval.
- [ ] Implement:
  - `armKit(e, kit)` runs at spawn.
  - `fireEnemy` uses `primaryShot(e.kit.primary, tuning)` for speed, life, pellets (via `scatterPattern`) and
    pierce, with damage per R2. The trigger period is the shot's period.
  - Delete `ELITE_FIRE`.
- [ ] GREEN, full suite, commit.

### Task 4: enemy secondaries — `stepEnemyKits` and the acts

**Files:** `src/sim/world.js`. Test: `tests/elites.test.js`.

**Interfaces:**
- **Produces:**
  - `stepEnemyKits(dt)` runs after `stepSecondaries`.
  - `sim.kitGap` (seconds until the next non-ace kit secondary may fire).
  - `sim.lockingPlayer`: the enemies whose seeker or swarm is locking or painting the player now.
  - Events: `lockWarn { id }` when one starts, `empWind { id, pos, radius }`, `glint { id, pos }`.
  - `KIT_GAP = 1.5`, and the rule constants:
    - `SEEK_RANGE` 600, `SEEK_CONE` 30°
    - `FLAK_RANGE` 400, `FLAK_CONE` 10°
    - `MINE_BEHIND` 250
    - `EMP_IN` 0.8, `EMP_DWELL` 0.5, `EMP_WIND` 1

- [ ] Tests, one per rule, each with an elite held in place and the player placed by hand:
  - **Seeker:** it locks after 1.5 × lockTime, then a missile (owner enemy, target the player) spawns and the charge
    is spent. With the player leaving the cone mid-lock, there is no missile and the phase is idle.
  - **Flak:** it fires when the player is ahead within the cone, and not when the player is outside it.
  - **Mines:** it drops when the player is behind within range, and not when the player is ahead.
  - **EMP:** after 0.5 s inside there is `empWind`, and 1 s later `emp`. The player's shield is then 0, its bolts in
    the radius are gone and its secondaries are reset. The player's controls still steer, its flight responding as
    before.
  - **Unseen player:** a cloaked or stormed player draws no lock, fire or wind-up.
  - **Gap:** two flak elites in reach fire 1.5 s apart, not in the same step. An ace is not held by the gap.
  - **Sniper:** a sniper with a lance kit fires `beam` (owner enemy) on its snipe, hurting the player by
    `0.375 × 120 × difficulty.damage`.
  - **Frigate:** a frigate with a seeker kit launches one roster missile at the player on `launch`.
- [ ] Implement `stepEnemyKits` per the rules above, and switch the two acts by kit (R4).
- [ ] GREEN, full suite, commit.

### Task 5: lock warning on the HUD, docs, wiring

**Files:** `src/ui/hud.js` (`lockWarning(sim)`), `src/main.js` (show it), `CHANGELOG.md`, `README.md`. Test:
`tests/hud.test.js`.

- [ ] Test: `lockWarning({ lockingPlayer: [] })` returns `''`, and with one locker it returns `'LOCK'`.
- [ ] Implement, show it in the HUD under the reticle, add the CHANGELOG entry, and update the README's elite text.
- [ ] Full suite, build, a look in the browser on the bench (an elite-twist sector at sector 4, from its last wave),
  then commit.
