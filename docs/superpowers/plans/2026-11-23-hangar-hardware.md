# Hangar Hardware Implementation Plan (PR 1 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every equipped item puts its own part on your ship, both in flight and in any later preview. It is built
into the ship's plan, and your hull's size and hit area never depend on what you equip.

**Architecture:** The three player designs stop building their guns and return `hardpoints`. `planShip` sizes the hull
as if it carried today's cannons. A new pure module, `src/gen/hardware.js`, then turns the loadout into parts on those
hardpoints, the primary's guns included, and `plan.guns` comes from the primary's own muzzles. Two live pieces, the
docked drone and the overdrive fins, get materials of their own that the view toggles each frame.

**Tech Stack:** Three.js 0.170, plain ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-hangar-dock-design.md`, under "How B is built" and "The hardware per
item".

## Global Constraints

- The hull must stay identical to today's for the same seed. Today's rng draws stay in the same order, and
  `hardware.js` draws no rng.
- The natural radius is measured over the hull plus today's stock (pulse) cannons at the gun hardpoints, whatever is
  equipped. It is never measured over the equipped hardware.
- Enemy plans must not change at all. The `loadout` argument only affects `wayfarer`, `interceptor` and `gunship`.
- The hardware is cosmetic. It changes no hit area: `plan.radius` stays the hull's, and every part stays inside it.
- A slot you haven't bought shows nothing. An open slot with nothing in it shows a bare mount (a small dark plate).
- Module slot 1 is key E and sits on the left (x < 0). Slot 2 is key F and sits on the right (x > 0).
- Every part and its look follows the spec's hardware table.
- No new dependencies. Files are CRLF (`core.autocrlf=true`).

## Review Focus

1. **A loadout from an older save or a garbage loadout** (unknown ids, `null` slots, slot counts out of range): the
   ship builds, with no throw. `planShip` takes the loadout already armed and merged, and `hardwareParts` treats a
   missing or unknown entry as empty. Task 3 adds the test.
2. **Every loadout combination on every ship and seed:** no part floats, every part stays inside the radius, and
   nothing sits in an exhaust or a line of fire. Task 3 sweeps all of them.
3. **A sector's carried loadout** (a later leg of a planet sector): the plan uses the same loadout the sim arms,
   `sim.loadout`, not the argument. Task 4 adds the test.
4. **Cloaking with the new materials:** the drone and heat materials fade with the rest, because `setCloak` loops over
   every material. Task 4 asserts it.
5. **Building the same plan twice:** the result is equal (determinism with a loadout). Task 3 adds the test.

---

### Task 1: Guns become hardpoints, with the stock cannons built by `planShip` (no visible change)

**Files:**
- Modify: `src/gen/shipplan.js` (the three player designs, `cannon`, `planShip`)
- Test: `tests/hardware.test.js` (new)

**Interfaces:**
- Produces: each player design returns `{ design, parts, engines, hardpoints }`, with no `guns` field.
  - `hardpoints.guns` is an array of `{ at: [x, y, z], len, r, rings }` in design units, one entry for each
    `cannon()` call today, in the same order.
  - A gun at `x > 0` is mirrored, as `cannon` mirrors it today.
- `planShip(rng, role, radius = null, loadout = null)` keeps returning `guns` (the muzzle points) for every role.

- [ ] **Step 1: Pin today's player plans.** Before any change, run a scratch script that prints, for each ship and
  seeds 0–39, a SHA-256 over `JSON.stringify` of the plan with its `parts` sorted by `JSON.stringify` of each part.
  The plan covers `parts`, `engines`, `guns` and `radius`.
  - Paste the 120 hashes into `tests/hardware.test.js` as `const TODAY = { wayfarer: [...], interceptor: [...],
    gunship: [...] }`, each 40 long.
  - Write a test, `with no loadout, a player ship plans exactly as it did before hardpoints`. It asserts that the
    same hash of `planShip(createRng(seed), ship)` equals `TODAY[ship][seed]`.
- [ ] **Step 2: Run it:** `node --test tests/hardware.test.js`. Expected: PASS. This is the baseline, taken before the
  refactor on purpose.
- [ ] **Step 3: Write a failing test,** `a player design gives its guns as hardpoints and no gun parts`. Export
  `designsOf(role)` from `shipplan.js` for tests, returning `DESIGNS[role]`. Call the design with `createRng(seed)`,
  then assert:
  - `d.guns === undefined`;
  - `d.hardpoints.guns.length` is 1 for the wayfarer, 1 for the interceptor and 2 for the gunship;
  - no part has `kind === 'gun'`.
- [ ] **Step 4: Run it.** Expected: FAIL, because `designsOf` is not exported.
- [ ] **Step 5: Implement.**
  - Each player design pushes `{ at, len, r, rings }` to `hardpoints.guns` where it called `cannon()`.
  - `cannon` keeps building the parts and returning the muzzle point.
  - `planShip` builds the stock cannons from `hardpoints.guns` (`cannon` with each entry) into the parts before
    measuring `natural`, and sets `guns` from their muzzles, pairing each with its mirror as `pair(...)` did.
  - `cannon` uses no rng, so the hull draws stay in order.
- [ ] **Step 6: Run** `node --test tests/hardware.test.js tests/shipplan.test.js tests/render-pure.test.js`.
  Expected: all PASS, with the Step 1 hashes unchanged.
- [ ] **Step 7: Commit:** "Ship plans: the player's guns as hardpoints".

### Task 2: `hardware.js` and the primaries; `plan.guns` from the primary's muzzles

**Files:**
- Create: `src/gen/hardware.js`
- Modify: `src/gen/shipplan.js` (export the kit `hardware.js` needs: `part`, `cannon`, `pair`, `SINK`; and
  `planShip`)
- Test: `tests/hardware.test.js`

**Interfaces:**
- Consumes: `hardpoints.guns` (Task 1).
- Produces:
  - `export function hardwareParts(hardpoints, loadout) → { parts, guns }`, where `guns` are the muzzle points in
    `plan.guns` order.
  - `loadout` is an armed loadout (`progress.armedLoadout` shape: `{ primary, secondarySlots, secondaries[3],
    shield, moduleSlots, modules[2] }`, each item `{ id, level }` or `null`), or `null`. A `null` loadout gives the
    pulse blasters and nothing else.
  - `planShip(..., loadout)`, for a player role, appends `hardwareParts(...).parts` after measuring the radius and
    takes `guns` from it. For any other role `loadout` is ignored.
  - Every hardware part's `kind` starts with `hw-` (`hw-gun`, `hw-secondary`, `hw-shield`, `hw-module`, `hw-mount`).
    The pulse blasters' parts keep `kind: 'gun'`, so the Task 1 hashes hold.

- [ ] **Step 1: Write failing tests.** Use `const armedDefault = armedLoadout(startingProgress(1), DEFAULT_LOADOUT)` and
  `const kit = (primary) => ({ ...armedDefault, primary: { id: primary, level: 1 } })`.
  - `the pulse blasters are today's guns`: `planShip(createRng(s), ship, null, kit('pulse'))` hashes to `TODAY[ship][s]`,
    for seeds 0–9.
  - `the scatter gun is short triple barrels and the rail driver one long barrel between rails`, on the wayfarer at
    seed 3:
    - the scatter gun has 3 `hw-gun` cylinders per gun side, each shorter than the pulse barrel at that hardpoint;
    - the rail driver has 1 barrel longer than the pulse barrel, plus 2 rail parts with `material: 'glow'`.
  - `the muzzle is the fitted barrel's`: for each ship at seed 3, the scatter gun's `guns[0][2]` is greater (further
    back) than the pulse blasters', which is greater than the rail driver's. `guns.length` is unchanged.
  - `hardware never sizes the hull`: for each primary, `plan.radius` and every non-`hw-` part equal the pulse plan's,
    for seeds 0–9 on all three ships.
- [ ] **Step 2: Run them.** Expected: FAIL, because `hardwareParts` is missing.
- [ ] **Step 3: Implement** `hardwareParts` for `guns` only, in `src/gen/hardware.js`, following the table:
  - **pulse:** `cannon(...)` as today;
  - **scatter:** 3 short barrels (about 0.55 of `len`) around a flared muzzle ring, behind a shroud;
  - **rail:** one barrel about 1.25 of `len`, with 2 thin `glow` rails beside it.
  Each primary returns its muzzle. Build in design units; `planShip` scales them with the hull.
  - The stock cannons from Task 1 are now built only to measure `natural`. They are not kept in `parts`: the parts
    get the hardware's guns, which are pulse for a `null` loadout.
- [ ] **Step 4: Run** `node --test tests/hardware.test.js tests/shipplan.test.js tests/render-pure.test.js`.
  Expected: PASS.
- [ ] **Step 5: Commit:** "Hardware: the primaries' guns, muzzles from the fitted barrel".

### Task 3: Secondaries, shields, modules and bare mounts on every ship

**Files:**
- Modify: `src/gen/shipplan.js` (the hardpoints for each of the three designs)
- Modify: `src/gen/hardware.js`
- Modify: `src/render/ships.js` (the `drone` and `heat` materials, here only so the shapes and materials test passes)
- Test: `tests/hardware.test.js`, `tests/shipplan.test.js` (`MATERIALS` gains `drone` and `heat`)

**Interfaces:**
- Produces: `hardpoints` gains these fields, in design units:
  - `secondary: [{ at, mirror, dir }, { at, mirror: false, dir: 1 }, { at, mirror: false, dir: -1 }]`: slot 1 under
    the wings (a mirrored pair, `dir -1`), slot 2 on the spine, slot 3 on the belly toward the tail. `dir` is +1 for
    a part that sits on top and −1 for one that hangs below.
  - `shield: { tip, edge: [from, to], flank, core, span }`:
    - `tip` is the wingtip point (mirrored);
    - `edge` runs along the wing's leading edge (mirrored);
    - `flank` is a hull side point (mirrored);
    - `core` and `span` are the nova ring's centre and radius.
  - `module: [{ at, dir }, { at, dir }]`: slot 1 at x < 0, slot 2 at x > 0, beside the engines, not mirrored.
  - `unit`: the design's item size scale.
- Produces these materials: `drone` (the docked drone's body) and `heat` (the overdrive fins).
- Each item's part follows the spec table:
  - seeker, penetrator, swarm, lance, flak, mines, emp on a secondary hardpoint;
  - standard, rapid, bulwark, nova on the shield hardpoints;
  - cloak, repair, overdrive (with `heat` fins), drone (a cradle in `dark` plus the drone body in `drone`), flares
    on a module hardpoint;
  - an open, empty slot gets one `hw-mount` dark plate.

- [ ] **Step 1: Write failing tests.**
  - `every item puts its part on its slot`: for each secondary in slot 1, 2 and 3 (3 slots open), each shield and
    each module in slot 1 and 2 (2 slots open), on all three ships at seed 4:
    - the plan has a part whose kind is the slot group's `hw-` kind and whose `item` field equals the item id;
    - secondary parts sit on the side of their hardpoint that `dir` says;
    - module slot 1's parts have x < 0 and slot 2's x > 0.
  - `an open empty slot shows a bare mount; an unbought slot shows nothing`:
    - with `secondarySlots: 2` and `secondaries: [seeker, null, null]`, there is exactly one `hw-mount` at slot 2 and
      none at slot 3;
    - `DEFAULT_LOADOUT` armed gives no `hw-mount` at all.
  - `hardware stays on the ship`, swept over all three ships, seeds 0–5, every primary × each secondary in each slot
    × each shield × each module in each slot (one item varied at a time over a full base kit):
    - every part is inside `plan.radius`;
    - `looseParts(plan)` is `[]`;
    - every part's bounding sphere (`pos`, max `size` / 2) clears the segment from each engine point to 3 units behind
      it by more than 0.1;
    - every non-gun part clears the segment from each muzzle to 6 units ahead of it by more than 0.1.
  - `a garbage loadout builds the default look`: `{ primary: { id: 'nope' }, secondaries: 'x', modules: [null] }`
    through `mergeLoadout` and `armedLoadout` builds with no throw.
  - `hardware is deterministic`: the same seed and loadout give `deepEqual` plans.
  - `enemies ignore a loadout`: for each enemy role, `planShip(createRng(5), role, null, fullKit)` deep-equals
    `planShip(createRng(5), role)`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The hardpoints are placed in each design from its own measures (`w`, `len`, `span`, `root`, `tipLead`, the
    engines).
  - Each item has its own builder in `hardware.js`, keyed by id, taking `(parts, hp, unit)`.
  - A part sits into its surface by `SINK`. Parts carry `item: id` (the renderer ignores it).
  - Add `drone` and `heat` to `materialsFor`:
    - `drone`: the drone's cyan `0x8ff0ff`, as in `render/drone.js`, with `MeshBasicMaterial`, ×2.4, not tone
      mapped;
    - `heat`: a `MeshStandardMaterial` in the palette's dark colour, with a red emissive at intensity 0.
- [ ] **Step 4: Run** `bash $S/t.sh` (the whole suite). Expected: `ℹ fail 0`.
- [ ] **Step 5: Commit:** "Hardware: secondaries, shields, modules and bare mounts".

### Task 4: The sim flies the hardware, and the view runs the live pieces

**Files:**
- Modify: `src/sim/world.js` (the player's `planShip` takes the sim's loadout)
- Modify: `src/render/ships.js` (`setDocked(bool)` and `setHeat(level)` on `userData`)
- Modify: `src/render/view.js` (call them each frame for the player)
- Test: `tests/hardware.test.js`, `tests/render-pure.test.js`

**Interfaces:**
- Consumes: the `drone` and `heat` materials (Task 3).
- Produces:
  - `userData.setDocked(docked)` shows the `drone` mesh only when `docked`.
  - `userData.setHeat(level)` sets `heat` emissive intensity to `level × 2` (0 is off). Both are no-ops on a ship
    without that material.

- [ ] **Step 1: Write failing tests.**
  - `the player's ship carries what the sim armed`: `createSim` with a loadout carrying flak in slot 1 gives
    `sim.player.plan` a part with `item: 'flak'`.
  - Same test, a later leg: a sim with `sector.carry.loadout` holding swarm (via the simkit's leg helper or
    `sectorOptions`) shows swarm, not the argument's flak.
  - `the docked drone hides while the drone is out, and the fins glow in overdrive`, using `buildShipMesh` on a plan
    with drone in slot 1 and overdrive in slot 2:
    - `setDocked(false)` hides the mesh whose material is `drone`, and `setDocked(true)` shows it;
    - `setHeat(1)` makes the `heat` material's `emissiveIntensity` 2, and `setHeat(0)` makes it 0;
    - `setCloak(0.1)` leaves both materials transparent with opacity 0.1.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `world.js` computes `const armed = sector?.carry?.loadout ?? loadout` once. It uses `armed` for `sim.loadout` and
    passes it to the player's `planShip(look, ship.id, null, armed)`.
  - In `view.js`, after `setCloak`:
    - `p.mesh.userData.setDocked(!sim.drone.active)`;
    - `p.mesh.userData.setHeat(player.modules.some((m) => m.id === 'overdrive' && m.active > 0) ? 1 : 0)`.
- [ ] **Step 4: Run** `bash $S/t.sh`. Expected: `ℹ fail 0`.
- [ ] **Step 5: See it.** Build the bench (`node $S/bench/build.mjs`) and look at the player's ship from the chase
  camera on 5182. Check:
  - every slot filled;
  - flak, swarm and lance;
  - each shield;
  - each module, with the drone launched and returning, and overdrive running;
  - no console errors.
- [ ] **Step 6: CHANGELOG.** Under `[Unreleased]` / `### Added`: "Your ship shows what it carries…", one entry
  covering the per-item hardware and noting that shots now leave from the fitted barrel.
- [ ] **Step 7: Commit:** "Hardware: flown in the sim, the docked drone and the overdrive fins live".
