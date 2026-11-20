# Flares and the Penetration Missile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the flares module (lures enemy homing missiles, soaks enemy shots) and the penetration missile (a lock-on secondary whose hit breaches its target so every player hit on it is multiplied).

**Architecture:** Flares get their own preallocated pool (`src/sim/flares.js`) whose slots look like a ship to the ordnance pool's homing (`alive`, `id`, `flight.position`, `flight.velocity`), so a lured missile simply has a flare as its target. The breach is a small pure record (`src/sim/breach.js`) on every enemy and breakable structure, read at the two places player damage already lands (`hurt` and `hurtStructure`), so every player damage path is boosted without touching any of them.

**Tech Stack:** Three.js 0.170, plain ES modules, `node --test`, esbuild single-file build.

**Spec:** `docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md`

## Global Constraints

- Flares, level 1 → 5: count 6 → 12, cooldown 18 s → 10 s, burn 4 s → 6 s, lure radius 250 → 350; touch radius 4; unlock 450 credits.
- Penetration missile, level 1 → 5: damage 20 → 35, lock 0.9 s → 0.5 s, charges 1 → 2, recharge 8 s → 5 s, breach factor ×1.4 → ×1.6, breach time on big targets 10 s → 14 s; kinetic; `use: 'lock'`; unlock 550 credits.
- The breach multiplies only damage the player deals (`byPlayer`), on top of the matchups table, a ward and a boss's armour; enemy fire is unchanged; the missile's own hit is dealt before it breaches; a guard's 12% tear is not boosted.
- Big: carrier, dreadnought, leviathan, turret, hangar, vent, node, generator, flak (the ground gun role), hive; structure silo. Everything else is small. `big: true` is data beside `class`.
- Small: breached until death. Big: breached for the breach time, then shrugs off a new breach for as long; a hit while breached or shrugging breaches nothing; breaches never stack.
- Flares never touch beams, a rammer's blast, creature attacks, ramming, the ground, or anything of the player's.
- No existing weapon's, enemy's or price's numbers change. Old saves load (the two items are simply not owned).
- Files are CRLF; commits use the repo-local identity; no attribution lines.

## Review Focus

1. **Flares thrown low over a surface** must stay above the ground (a flare under the terrain lures missiles into the ground and cannot be seen). Test in Task 2.
2. **A full flare pool** (two flare modules, level 5, pressed back to back) throws what fits and still cools down; nothing throws. Test in Task 2.
3. **A penetration hit that kills its target** breaches nothing and raises no breach event (a dead ship wearing a mark, or a breach event for it, is a bug the player sees). Test in Task 5.
4. **A penetration missile on cover, a rock or a fallen structure** breaches nothing. Test in Task 5.
5. **An older save** without the two items loads, and the hangar offers both for unlock at their prices. Test in Task 1.

---

### Task 1: The two items, their data and prices

**Files:**
- Modify: `src/sim/arsenal.js` (two items; `count` joins `COUNTS`)
- Modify: `src/sim/ai.js` (`big: true` on the big roles)
- Modify: `src/gen/sites.js` (`big: true` on the silo)
- Modify: `src/sim/progress.js` (`PRICES.unlock`)
- Modify: `src/ui/loadout.js` (`SHOWN` rows)
- Test: `tests/arsenal.test.js`, `tests/progress.test.js`, `tests/loadout.test.js`

**Interfaces:**
- Produces: `ITEMS.flares` (`kind: 'module'`, `base: { duration: 0, touch: 4 }`, `l1: { count: 6, cooldown: 18, burn: 4, lure: 250 }`, `l5: { count: 12, cooldown: 10, burn: 6, lure: 350 }`); `ITEMS.penetrator` (`kind: 'secondary'`, `damageKind: 'kinetic'`, `use: 'lock'`, name "Penetration missile", `base: { speed: 150, life: 6, turnRate: 3 }`, `l1: { lockTime: 0.9, damage: 20, charges: 1, recharge: 8, breachFactor: 1.4, breachTime: 10 }`, `l5: { lockTime: 0.5, damage: 35, charges: 2, recharge: 5, breachFactor: 1.6, breachTime: 14 }`). `ROLE_STATS[role].big` and `STRUCTURES[kind].big` (true or absent).
- Order: `penetrator` sits after `seeker` in `ITEMS`; `flares` after `drone`.

- [ ] **Step 1: Write the failing tests**

In `tests/arsenal.test.js`, extend the id-list test: `SECONDARY_IDS` is `['seeker', 'penetrator', 'swarm', 'lance', 'flak', 'mines', 'emp']`, `MODULE_IDS` is `['cloak', 'repair', 'overdrive', 'drone', 'flares']`. Add:

```js
test("the flares and the penetration missile carry the spec's numbers", () => {
  assert.deepEqual(pick(statsFor('flares', 1), ['count', 'cooldown', 'burn', 'lure', 'touch', 'duration']), [6, 18, 4, 250, 4, 0]);
  assert.deepEqual(pick(statsFor('flares', 5), ['count', 'cooldown', 'burn', 'lure']), [12, 10, 6, 350]);
  assert.deepEqual(pick(statsFor('penetrator', 1), ['damage', 'lockTime', 'charges', 'recharge', 'breachFactor', 'breachTime']), [20, 0.9, 1, 8, 1.4, 10]);
  assert.deepEqual(pick(statsFor('penetrator', 5), ['damage', 'lockTime', 'charges', 'recharge', 'breachFactor', 'breachTime']), [35, 0.5, 2, 5, 1.6, 14]);
  assert.equal(statsFor('flares', 2).count, 8, 'a count rounds to a whole flare');
  assert.equal(ITEMS.penetrator.damageKind, 'kinetic');
  assert.equal(ITEMS.penetrator.use, 'lock');
});

test('the bosses, their parts, the required ground targets and the silo are big; nothing else is', () => {
  const big = ['carrier', 'dreadnought', 'leviathan', 'turret', 'hangar', 'vent', 'node', 'generator', 'flak', 'hive'];
  for (const role of Object.keys(ROLE_STATS)) assert.equal(ROLE_STATS[role].big === true, big.includes(role), role);
  for (const kind of Object.keys(STRUCTURES)) assert.equal(STRUCTURES[kind].big === true, kind === 'silo', kind);
});
```

(`pick(o, keys)` is a local helper returning `keys.map((k) => o[k])`.) In `tests/progress.test.js` add `flares: 450, penetrator: 550` to the `unlocks` table, and add:

```js
test('an older save without the new items loads, and both are offered for unlock', () => {
  const old = loadProgress(JSON.stringify({ ...startingProgress(1), items: { pulse: 1, seeker: 1, standard: 1, cloak: 1 } }));
  assert.equal(old.items.flares, undefined);
  assert.equal(priceOf(old, { kind: 'unlock', id: 'flares' }), 450);
  assert.equal(priceOf(old, { kind: 'unlock', id: 'penetrator' }), 550);
});
```

(Use whichever load function `progress.js` exports for saved text; the builder reads its name.) In `tests/loadout.test.js` add a test that `loadoutRows` with `flares` level 1 in module slot 0 and `penetrator` level 1 in secondary slot 0 gives rows whose labels include `'Flares'`, `'Cooldown'`, `'Burn time'`, `'Lure radius'` and `'Damage'`, `'Lock time'`, `'Breach'`, `'Breach time (big)'`, with texts `'6'`, `'18 s'`, `'4 s'`, `'250'` and `'×1.4'`, `'10 s'`.

- [ ] **Step 2: Run the tests to watch them fail**

Run: `node --test tests/arsenal.test.js tests/progress.test.js tests/loadout.test.js`
Expected: FAIL (`unknown item: flares`, id lists differ, `big` missing).

- [ ] **Step 3: Implement the data**

Add both items with blurbs ("Throw a fan of flares behind you: enemy missiles chase them, and enemy shots that touch one go off on it." / "Hold on a target until the lock lands, then release: a light missile that breaches its target, so everything you hit it with hurts more."). Add `'count'` to `COUNTS`. Add `big: true` beside `class` on the ten roles and the silo. Add the prices. Add `SHOWN` rows: `flares: [['count', 'Flares', round2], ['cooldown', 'Cooldown', seconds], ['burn', 'Burn time', seconds], ['lure', 'Lure radius', round2]]`, `penetrator: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds], ['breachFactor', 'Breach', times], ['breachTime', 'Breach time (big)', seconds], ...CHARGES]`.

- [ ] **Step 4: Run the tests to watch them pass, then the suite**

Run: `node --test tests/arsenal.test.js tests/progress.test.js tests/loadout.test.js` then `bash $S/t.sh`
Expected: PASS; the full suite passes (the hangar lists the two items by itself; a hangar test that counts items is updated to the new count, nothing else).

- [ ] **Step 5: Commit**

```bash
git add src/sim/arsenal.js src/sim/ai.js src/gen/sites.js src/sim/progress.js src/ui/loadout.js tests/
git commit -m "Flares and the penetration missile: the items, their data and prices"
```

### Task 2: Flares thrown, drifting and burning out

**Files:**
- Modify: `src/sim/modules.js` (`stepModule`: an instant module)
- Create: `src/sim/flares.js`
- Modify: `src/sim/world.js` (`sim.flares`, throw on the module's start, step, floor, events)
- Test: `tests/modules.test.js`, `tests/flares.test.js` (new)

**Interfaces:**
- Consumes: `ITEMS.flares` stats (`count`, `burn`, `lure`, `touch`, `cooldown`, `duration: 0`).
- Produces: `createFlares(max = 32)` → `{ max, activeCount, spawn({ pos, vel, life, lure }) → slot | null, kill(slot), step(dt, onExpire), forEachAlive(fn) }`. A slot is `{ index, id, alive, life, lure, prev: Vector3, flight: { position: Vector3, velocity: Vector3 } }`; `id` is unique across spawns (a counter in the pool), so the ordnance pool's homing drops a recycled flare as it drops a recycled ship. `step` keeps `FLARE_DRAG = 0.35` of a flare's speed each second. `sim.flares` is the pool. Events `flares { pos, count }` (a throw) and `flareOut { pos, soaked }` (a flare gone; `soaked` true when a shot took it). World function `flareOut(f, soaked)` kills a flare and raises the event; Task 3 extends it.

- [ ] **Step 1: Write the failing tests**

In `tests/modules.test.js`:

```js
test('a module with no duration cools down from the press', () => {
  const m = createModule('flares', 1);
  stepModule(m, false, DT);
  assert.equal(stepModule(m, true, DT), 'start');
  assert.equal(m.active, 0);
  assert.equal(m.cooldown, 18);
  assert.equal(stepModule(m, false, DT), null, 'no end: it never ran');
});
```

In `tests/flares.test.js` (arena with `modules: [{ id: 'flares', level: 1 }]`, pressing key E with `controls(sim, { modules: [true] })` after a step with it up):

- `a press throws the level's count of flares behind the ship and starts the cooldown`: after the press, `sim.flares.activeCount === 6`; every flare lies behind the ship (`(f.position − ship) · forward < 0` within 2 steps); the events hold one `flares` with `count: 6`; the module's `cooldown` is 18.
- `flares drift apart, slow, and burn out after their burn time`: after 1 s every flare's speed is under the throw speed; at 3.9 s 6 are alive, at 4.1 s none, with 6 `flareOut` events, `soaked: false`.
- `flares are not solid to the player's bolts`: a player bolt through a flare (`shoot(sim, from, flare.position + 10 past)`) leaves the flare alive.
- Review Focus 1, `a flare thrown low over a surface stays above the ground`: in `inRun('verdant', 1)` with the flares module, the player held 3 units over the surface, nose down 30°; after the press and 2 s, every alive flare's `y ≥ terrain.surfaceAt(x, z)`.
- Review Focus 2, `a full flare pool throws what fits and still cools down`: two flare modules at level 5 (`moduleSlots: 2`), fill the pool to `max − 5` with spawned flares, press E: 5 more are thrown (the pool is full), the module cools down (10 s), and nothing throws.

- [ ] **Step 2: Run them to watch them fail**

Run: `node --test tests/modules.test.js tests/flares.test.js`
Expected: FAIL (`NaN` active, `sim.flares` undefined).

- [ ] **Step 3: Implement**

`stepModule`: on a press set `m.active = m.stats.duration`; when that is 0, set `m.cooldown = m.stats.cooldown` at once (still return `'start'`). The module's start announces as every module does; an instant module never announces an end.

`flares.js` as in Interfaces (modelled on `ordnance.js`: preallocated slots, a free list, no allocation per spawn).

World: `sim.flares = createFlares()`. In `stepModules`, on `'start'` for `m.id === 'flares'` call `throwFlares(m.stats)`: `count` flares from the ship's tail (`position − forward × radius`), directions spread evenly over a 140° arc centred on straight back in the ship's wing plane (about `up`), each tilted 10° up, at `FLARE_THROW = 40` (the ship's own velocity is not added: they fall away behind it), `life: burn`, `lure: lure`; raise `flares { pos, count: thrown }` when at least one was thrown. Throwing flares does not break the cloak (it is no weapon). Each step, after the drone: `sim.flares.step(dt, (f) => flareOut(f, false))`, then over a surface raise any flare below `terrain.surfaceAt(x, z) + 1` to that height and zero its downward speed.

- [ ] **Step 4: Run them to watch them pass, then the suite**

Run: `node --test tests/modules.test.js tests/flares.test.js` then `bash $S/t.sh`
Expected: PASS; the suite passes (`EVENT_TYPES` gains `'flares'` and `'flareOut'`).

- [ ] **Step 5: Commit**

```bash
git add src/sim/modules.js src/sim/flares.js src/sim/world.js tests/modules.test.js tests/flares.test.js
git commit -m "Flares: thrown behind the ship, drifting and burning out"
```

### Task 3: Flares lure missiles and soak shots

**Files:**
- Modify: `src/sim/ordnance.js` (a `lured` slot field, false on spawn)
- Modify: `src/sim/world.js` (`lureMissiles`, `soakBolts`, `soakOrdnance`, `flareOut` pops its lured missiles, `collideOrdnance` skips the player for a lured missile)
- Test: `tests/flares.test.js`

**Interfaces:**
- Consumes: `sim.flares`, `flareOut(f, soaked)` (Task 2); `ENEMY_MISSILE`; `burst(o, at, 'mine')`.
- Produces: `slot.lured` on ordnance (true once a flare took the missile). A popped lured missile raises `ordnanceHit { targetId: null, pos }`.

- [ ] **Step 1: Write the failing tests** (in `tests/flares.test.js`; enemy missiles spawned with `sim.ordnance.spawn({ kind: 'missile', ... ENEMY_MISSILE's numbers, target: sim.player, targetId: sim.player.id, owner: 'enemy' })`, `sim.invincible = false`)

- `a missile chasing the player turns to a flare inside the lure radius and bursts on it`: a missile 150 behind the player closing; press E; within 4 s the missile is gone, one `flareOut` has `soaked: true`, the player's hull and shield are full, and no `playerHit` event was raised.
- `a lured missile from ahead passes the player without fusing`: a missile 120 ahead coming head-on, a flare placed 60 behind the player (spawned directly); after 3 s no `playerHit`, and the missile went off on the flare or popped.
- `a lured missile whose flare burns out pops harmlessly`: a missile lured to a flare with 0.2 s left, far from the player; after 0.5 s the missile is gone, one `ordnanceHit` with `targetId: null` at its place, no `playerHit`.
- `a missile outside every flare's lure radius keeps chasing the player`: a flare 400 from the missile at level 1 (lure 250): after 0.5 s the missile's `target` is still the player.
- `an enemy bolt that touches a flare stops on it and burns it out`: an enemy bolt through a flare toward the player: the bolt is gone, the flare is out (`soaked: true`), no `playerHit`.
- `an enemy mine that touches a flare blows there, and the flare goes`: an enemy mine spawned 2 from a flare: one `burst` with `kind: 'mine'` whose `pos` is the flare's, the flare out.
- `the player's missiles and mines, and enemy beams, ignore flares`: a player seeker missile through a flare keeps flying; a player mine beside a flare stays; a dreadnought's or sniper's beam path is untouched (assert `traceAim`/`fireSnipe` still hurts the player with a flare on the line).

- [ ] **Step 2: Run them to watch them fail**

Run: `node --test tests/flares.test.js`
Expected: FAIL on the new tests (the missile hits the player; bolts pass flares).

- [ ] **Step 3: Implement**

`lureMissiles()`: for every active enemy `missile` not yet lured, the nearest alive flare whose distance to the missile is within that flare's `lure`; if found set `target = flare`, `targetId = flare.id`, `lured = true`. `soakOrdnance()`: an enemy missile whose step segment passes within `touch` (4) of an alive flare goes off there (`ordnanceHit` at the flare, killed) and `flareOut(flare, true)`; an enemy mine within `touch` of a flare: `burst(o, flare.flight.position, 'mine')` then `flareOut(flare, true)`. `soakBolts()`: an enemy bolt whose segment passes within `touch + radius` of a flare is killed and `flareOut(flare, true)`. One flare stops one shot. `flareOut` also pops every active ordnance with `lured && targetId === flare.id` (killed, `ordnanceHit` at its place). In `collideOrdnance`, a lured missile is not tested against the player (it has no foes left). Order in `step`: `soakBolts()` just before `collideBolts()`; `lureMissiles()` and `soakOrdnance()` just before `collideOrdnance()`.

- [ ] **Step 4: Run them to watch them pass, then the suite**

Run: `node --test tests/flares.test.js` then `bash $S/t.sh`
Expected: PASS; the suite passes.

- [ ] **Step 5: Commit**

```bash
git add src/sim/ordnance.js src/sim/world.js tests/flares.test.js
git commit -m "Flares: lure enemy missiles and soak the shots that touch them"
```

### Task 4: The breach on every enemy and structure

**Files:**
- Create: `src/sim/breach.js`
- Modify: `src/sim/world.js` (`breach` on ships and structures; `stepBreaches`; `hurt` and `hurtStructure` multiply; rename the guard's tear)
- Modify: `src/sim/boss.js` (rename `BREACH` → `GUARD_TEAR`)
- Test: `tests/breach.test.js` (new)

**Interfaces:**
- Produces, in `breach.js` (pure):
  - `createBreach() → { factor: 1, left: 0, shrug: 0, lasted: 0 }`
  - `applyBreach(b, factor, time, big) → boolean`: false while `left > 0` or `shrug > 0`; otherwise `factor`, `left = big ? time : Infinity`, `lasted = time`, true.
  - `stepBreach(b, dt)`: a timed breach runs down; at 0 it ends (`factor = 1`) and `shrug = lasted`; a shrug runs down to 0. An endless breach never ends.
  - `breachFactor(b) → number`: `b.factor` while `left > 0`, else 1.
  - `isBig(role)`, `structureBig(kind)` → boolean (from the data of Task 1).
- `ship.breach` (every ship from `makeShip`) and `structure.breach` (every structure); the world steps all of them each step (`stepBreaches(dt)`). In `hurt`, `byPlayer && ship !== player` multiplies the amount by `breachFactor(ship.breach)` beside the ward and the armour; a segment's relay reaches the head's breach because it calls `hurt` on the head. `hurtStructure` multiplies by `breachFactor(s.breach)` (only the player hurts structures).
- The guard's tear: world `breach(host, …)` → `tearHull(host, …)`; `BREACH` → `GUARD_TEAR` in `boss.js` and its importers.

- [ ] **Step 1: Write the failing tests** (`tests/breach.test.js`)

- `a small target's breach lasts until it dies`: `applyBreach(b, 1.4, 10, false)` → true; after `stepBreach(b, 1000)`, `breachFactor(b) === 1.4`.
- `a big target's breach runs its time, then shrugs one off for as long`: `applyBreach(b, 1.5, 10, true)`; at 9.9 s factor 1.5; at 10.1 s factor 1 and `applyBreach` → false; at 20.1 s `applyBreach(b, 1.6, 14, true)` → true and the factor is 1.6.
- `a breach never stacks`: a second `applyBreach` while breached → false, factor unchanged.
- `every player damage path is multiplied on a breached target`: on a dart with `breach` set (factor 1.5, small), each of these deals 1.5 × what it deals to an unbreached twin (same class, same shield state): a pulse bolt (`shoot`), a seeker missile, a flak burst, a mine, the lance, the drone's bolt, the nova's shockwave, and a fuel tank's blast the player set off (`inRun` site, a gunboat beside a tank shot by the player). Compare the hull lost on the twin pair, within 1e-9.
- `a ward and a boss's armour still apply under a breach`: a warded dart, breached ×1.4, takes `amount × WARD_FACTOR × 1.4` from a player bolt.
- `a breach never boosts damage to the player`: a fuel tank's blast (player-set) that reaches both a breached gunboat and the player hurts the player by exactly what it does with no breach anywhere. (No enemy fire reaches an enemy today, so the `byPlayer` gate has no other path to test; it stays in `hurt` for the spec's "enemy fire is unchanged".)
- `a segment's hit reaches a breached head boosted`: a leviathan with its head breached ×1.5; a player bolt on a segment takes `amount × relay × 1.5` off the head (with the table's creature entry).
- `a breached structure takes the factor from every player hit`: a silo breached ×1.5 loses 1.5 × a bolt's damage (with the table's structure entry).
- `a guard's death tears the same share of its boss as before, breach or not`: a carrier breached ×1.6; a hangar dies; the carrier loses exactly `GUARD_TEAR × hullMax`.
- `a timed breach runs down in the sim`: a carrier breached (big, 10 s) reads factor 1 after 10.1 s of `settle`.

- [ ] **Step 2: Run them to watch them fail**

Run: `node --test tests/breach.test.js`
Expected: FAIL (`breach.js` missing).

- [ ] **Step 3: Implement** as in Interfaces.

- [ ] **Step 4: Run them to watch them pass, then the suite**

Run: `node --test tests/breach.test.js` then `bash $S/t.sh`
Expected: PASS; the suite passes (the boss tests read `GUARD_TEAR`).

- [ ] **Step 5: Commit**

```bash
git add src/sim/breach.js src/sim/world.js src/sim/boss.js tests/
git commit -m "The breach: a multiplier on player damage to a marked enemy or structure"
```

### Task 5: The penetration missile breaches what it hits

**Files:**
- Modify: `src/sim/ordnance.js` (`breachFactor`, `breachTime` slot fields, 0 by default)
- Modify: `src/sim/world.js` (`fireSecondary` case, `launchMissiles` carries the breach, `collideOrdnance` breaches)
- Test: `tests/penetrator.test.js` (new)

**Interfaces:**
- Consumes: `applyBreach`, `isBig`, `structureBig` (Task 4); `ITEMS.penetrator` (Task 1).
- Produces: event `breach { targetId, pos, big }` (`targetId` null for a structure). `launchMissiles(st, targets, per, spread, kind)` passes `st.breachFactor ?? 0` and `st.breachTime ?? 0` to the spawn.

- [ ] **Step 1: Write the failing tests** (`tests/penetrator.test.js`, arena with `secondaries: [{ id: 'penetrator', level: 1 }]`)

- `it locks and fires one missile as the seeker does`: hold the trigger on a dart for 0.9 s, release: one `lock`, one `missile` event with `count: 1`, a player missile with `damageKind: 'kinetic'`.
- `its hit deals kinetic damage by the table, unboosted by the breach it makes`: on a gunboat with no shield (armoured, ×1.25) the hull loses exactly 25 (20 × 1.25), and the gunboat's breach is ×1.4 afterwards (small: `left === Infinity`); one `breach` event with `big: false`.
- `a level-5 missile breaches at its level`: factor 1.6, and on a carrier (big) `left === 14`.
- `a hit on a big target that is breached or shrugging breaches nothing`: a second penetration hit on a breached carrier, and one during its shrug: no `breach` event, the factor and `left` unchanged.
- `a segment's hit breaches the head`: the leviathan's head wears the breach, the segment none.
- `it breaches a breakable structure it hits`: a missile flown into a mast: `mast.breach` factor 1.4, endless; into a silo: 10 s.
- Review Focus 3, `a hit that kills breaches nothing`: a dart with 5 hull: it dies, no `breach` event.
- Review Focus 4, `cover, rocks and fallen structures are not breached`: a missile into a wall, into a rock and into a downed tank: no `breach` event, and no breach on any of them.

- [ ] **Step 2: Run them to watch them fail**

Run: `node --test tests/penetrator.test.js`
Expected: FAIL (`fireSecondary` returns false for `penetrator`; no breach).

- [ ] **Step 3: Implement**

`fireSecondary`: `case 'penetrator': return launchMissiles(st, [shot.target], 1, 0, kind);`. In `collideOrdnance`, after `hurt(e, …)`, when `o.breachFactor > 0` and the body (`bodyOf(e)`) is alive, `applyBreach(body.breach, o.breachFactor, o.breachTime, isBig(body.role))` and on true raise `breach`. On the terrain branch, after the player's missile hurts a structure, when the structure is alive and breakable, the same with `structureBig(s.kind)`. Read `o`'s fields before `sim.ordnance.kill(o)` frees the slot.

- [ ] **Step 4: Run them to watch them pass, then the suite**

Run: `node --test tests/penetrator.test.js` then `bash $S/t.sh`
Expected: PASS; the suite passes (`EVENT_TYPES` gains `'breach'`).

- [ ] **Step 5: Commit**

```bash
git add src/sim/ordnance.js src/sim/world.js tests/penetrator.test.js
git commit -m "The penetration missile: a light kinetic hit that breaches its target"
```

### Task 6: How flares and breaches look and sound

**Files:**
- Create: `src/render/flares.js`, `src/render/breachmarks.js`
- Modify: `src/render/view.js` (create, sync, dispose; `breach` and `flareOut` events)
- Modify: `src/render/effects.js` (`breachHit(p)`: a bright crack spark)
- Modify: `src/audio/audio.js` (`flares()`, `breach(gain)`), `src/main.js` (route `flares`, `breach`, `flareOut`)
- Modify: `CHANGELOG.md` (`[Unreleased]`)
- Test: `tests/effects.test.js`, `tests/audio.test.js`, `tests/render-pure.test.js`

**Interfaces:**
- Consumes: `sim.flares` slots; `ship.breach`, `structure.breach`, `breachFactor`; events `flares`, `flareOut`, `breach`.
- Produces: `createFlaresView(root, max)` → `{ sync(flares, time), dispose() }`: each alive flare a hot white-orange additive glow (`0xffd9a0` × 3) with a short grey smoke trail of its last positions. `createBreachMarks(root, max = 24)` → `{ sync(targets, time, camera), dispose() }` with `targets` a list of `{ pos, radius, breach }`: a jagged ring (a `LineLoop` of 24 points alternating radius 1.0 and 0.82) in the hull colour `0xffb24a`, facing the camera, at 1.6 × the target's radius, pulsing at 3 Hz, opacity scaled by `markOpacity(breach)`. Pure, exported from `breachmarks.js`: `markOpacity(b) → number` is 0 unbreached, 1 while more than 1 s is left (and endless), `left` in the last second.

- [ ] **Step 1: Write the failing tests**

- `tests/render-pure.test.js`: `markOpacity(createBreach()) === 0`; endless → 1; `left: 5` → 1; `left: 0.4` → 0.4.
- `tests/effects.test.js`: `breachHit` adds sparks brighter than a strong `hullHit` (by the existing helpers that read the spark pool).
- `tests/audio.test.js`: `flares()` and `breach(1)` each start sound sources (by the existing fake audio context) and throw nothing.

- [ ] **Step 2: Run them to watch them fail**

Run: `node --test tests/render-pure.test.js tests/effects.test.js tests/audio.test.js`
Expected: FAIL (missing exports).

- [ ] **Step 3: Implement** as in Interfaces. `view.js` feeds the marks every alive enemy with a breach (`breachFactor > 1`, drawn at the ship's interpolated pose) and every alive structure with one (at its middle); `breach` events throw `effects.breachHit(pos)`; `flareOut` with `soaked` throws a small spark burst. `main.js`: `flares` → `audio.flares()`; `breach` → `audio.breach(falloff(ev.pos))`; a soaked `flareOut` → `audio.explosion(0.2, falloff(ev.pos))`. Sounds: the flares a hiss (highpass noise, 0.5 s) under three quick pops; the breach a metallic punch (a short square-wave ping at ~900 Hz falling to 300 over a low thud). The CHANGELOG entry names both items, their prices, what flares do and do not stop, and how the breach works on small and big targets.

- [ ] **Step 4: Run them to watch them pass, then the suite and the build**

Run: `node --test tests/render-pure.test.js tests/effects.test.js tests/audio.test.js` then `bash $S/t.sh`
Expected: PASS; the suite passes (the build test builds with the new files).

- [ ] **Step 5: Commit**

```bash
git add src/render/ src/audio/audio.js src/main.js CHANGELOG.md tests/
git commit -m "Flares and breaches: how they look and sound"
```

## Built

- `stepModule` runs a zero-duration module (flares) as a press: it returns 'start', then the cooldown starts at
  once.
- **The flare pool** (sim/flares.js, 32 slots):
  - gives each flare a new `id`, so a missile lured to one never follows the next flare in its slot;
  - shapes a flare like a ship (`alive`, `id`, `flight`), so ordnance homing takes it as a target unchanged.
- **Every way a flare dies goes through `flareOut`:** burning out, soaking a bolt, soaking a missile, soaking a mine.
  It pops the missiles lured to that flare, so none chases a reused slot.
- **A lured missile** has no foes in `collideOrdnance`, so one flying through the player passes.
- **Flares over a surface** are floored after the pool's step, in the same step they are thrown, so a flare thrown
  into the ground is lifted before anything soaks on it or is lured to it.
- **One flares module per loadout:** a loadout cannot hold an item twice. Review Focus 2 is tested against a pool
  with room for 5 and with none.
- **The breach's multiplier** is read only for a hit the player deals (`hurt`'s `byPlayer`), and for every hit on a
  structure, since only the player's fire reaches one. A test pins that a crash or scrape on a breached enemy is
  not multiplied.
- **`breachTarget`:**
  - reads the target's size only for a breaching hit, so an enemy missile on the player never asks the player's
    role;
  - is called after the hit lands, and does nothing on a target that is dead or that is cover.
- **The guard's tear** was renamed `GUARD_TEAR` (from `BREACH`) and `tearHull()`. Its 12% does not go through `hurt`.
- **How flares and breach marks look:**
  - Flares are drawn as instanced additive spheres (a core and a halo), not sprites, so the view is testable under
    node. Smoke is laid by time burnt.
  - Breach marks are camera-facing jagged line loops. Their rings grow on demand, so no breached target goes
    unmarked.
- **The hangar, loadout and HUD** list the two items through the generic id lists. The flares module gained its HUD
  icon after the bench found an SVG path of undefined.
