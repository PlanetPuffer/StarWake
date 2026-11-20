# Surface Sites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The required ground targets stand in 2–3 built sites on levelled pads, among optional structures that pay
points (fuel tanks that blow up in chains, masts, silos), cover that soaks shots (walls, bunkers, bone spires), and a
few optional flak guns, without making the objective harder.

**Architecture:** `src/gen/sites.js` plans the sites from the seed on the unflattened terrain (pure, like
`props.js`); `createTerrain(plan, pads)` levels the ground under them; the sim spawns the targets and flak as today
and keeps the pieces as **structures** (`sim.structures`), each with hp, points and spheres in the obstacle grid;
`src/render/sites.js` draws them. What counts for the objective becomes a flag on the ship, not "grounded".

**Tech Stack:** Three.js 0.170, plain ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-surface-detail-design.md`, section C (sites). The landmark (also section
C) is its own PR after this one.

## Global Constraints

- Required targets are unchanged in how they fight, score and count, and stay as open as today: nothing taller than
  a target within about 40 of it, nothing over it, and one low approach clear of cover.
- Only the player's weapons damage a structure: bolts, beams, and the player's missile and mine blasts. An enemy bolt
  stops on a structure and does it no harm.
- A fuel tank's blast damages everything in range: ships of both sides (the player too), other structures, required
  targets.
- A structure's points are multiplied by the combo and keep its timer running, but never raise it. It is not a kill.
- Optional flak: none before sector 4, one per site from sector 4, two per site from sector 9. They pay like any flak
  and never count for the objective.
- Only required targets are marked on the HUD.
- Determinism: the sim and the view see the same sites and the same levelled ground.

## Review Focus

1. **A pad on a slope or by the water:** the levelled pad must not leave a target or a structure floating or sunk,
   nor put a site in the liquid. Task 2 tests a pad is flat and dry under its site, and the ground far off unchanged.
2. **A tank chain reaching the player or a target:** the blast hurts both, counts a target destroyed by it for the
   objective, and never loops forever. Task 4 tests the chain and the target.
3. **An enemy weapon setting off a tank:** enemy bolts, beams and blasts never damage a structure. Task 4 tests an
   enemy bolt.
4. **The objective with optional flak alive:** the objective completes with every required target down even while
   optional flak stand, and destroying optional flak never moves `objective.left`. Task 1 tests it.
5. **A blocked approach:** every required target can be hit from straight above and along its open approach.
   Task 3 tests it with bolts.

---

### Task 1: What counts for the objective

**Files:** Modify `src/sim/world.js` (`destroy`, `placeGround`, the enemy record), `src/ui/hud.js` (target marks).
Test: `tests/objective.test.js`.

**Interfaces:** Produces `ship.objective: boolean` on every enemy (false unless set); `sim.spawnGround(role, x, z,
look, { objective = true } = {})`.

- [x] **Step 1: Failing test** `"a grounded enemy that is not an objective target leaves the objective alone"`: on a
  surface run, spawn a grounded flak with `{ objective: false }`, destroy it by the player: `objective.left`
  unchanged, the kill paid `POINTS.flak`; destroy every objective target: `objective.done` while the optional flak
  still stands.
- [x] **Step 2:** run, expect FAIL (option ignored, `left` drops).
- [x] **Step 3:** the record gets `objective: false`; `spawnGround` sets `e.objective` from the option; `destroy` calls
  `targetDown` for `ship.objective`; the HUD marks `e.objective` (not `e.grounded`).
- [x] **Step 4:** run the suite, expect all pass. **Step 5:** commit "Surface sites: the objective flag".

### Task 2: Pads level the ground

**Files:** Modify `src/gen/terrain.js` (`createTerrain(plan, pads = [])`). Test: `tests/surface.test.js`.

**Interfaces:** Produces `createTerrain(plan, pads)` where a pad is `{ x, z, radius, rim, level }`: inside `radius`
the ground is `level`; over the `rim` past it, it blends back to the raw ground by `smooth`.

- [x] **Step 1: Failing tests** `"a pad is flat across its radius and the ground past its rim is untouched"` (every
  sample inside the radius equals the level within 1e-9; samples past radius + rim equal the padless terrain's) and
  `"the same plan and pads give the same ground"`.
- [x] **Step 2–4:** FAIL, implement (the raw shape wrapped only when pads are given), PASS. **Step 5:** commit.

### Task 3: Site planning

**Files:** Create `src/gen/sites.js`. Test: `tests/sites.test.js`.

**Interfaces:**
- Consumes `createTerrain` (raw, then with pads).
- Produces `planSites(terrain, seed, { roles, sector, start }) → Site[]`, `STRUCTURES` (the kinds table) and
  `structureSpheres(piece) → [{ pos: [x, y, z], radius }]`.
  - `Site = { kind: 'outpost' | 'camp' | 'nest', x, z, pad, approach, targets: [{ role, x, z }], pieces: [{ kind, x, z,
    yaw }], flak: [{ x, z }] }`, where `approach` is the open direction (radians).
  - A piece's `y` is taken by the sim from the padded ground.
- Values:
  - `PAD_RADIUS` 100, `PAD_RIM` 45. Sites stand within 1400 of the centre, at least 500 from the start and 450 from
    each other, on dry ground whose raw height varies at most 35 across the pad. The level is the mean raw height,
    and must be at least 3 over any liquid.
  - 2 sites for up to 4 targets, else 3, the roles dealt round. In a site, targets stand side by side across the
    approach, 25 apart and centred.
  - Pieces stand in the ring 70–88 from the centre, outside a 70° sector round the approach. Walls are on the ring at
    95, in 30-unit segments, outside the approach sector.
  - The approach is the direction whose ground 150 out is lowest.
  - Kinds by the targets in the site:
    - **nest**: any hive. Bone spires (cover) and spore pods.
    - **camp**: rocky, desert or lava, generators only. Silos, a row of tanks, masts and a bunker; no walls.
    - **outpost**: everything else. Walls, bunkers, a row of tanks, masts, a silo.
- `STRUCTURES` (my values to tune at the bench):

  | kind | hp | points | radius | height | blast |
  |---|---|---|---|---|---|
  | tank | 30 | 50 | 5 | 8 | 30 / 50 |
  | pod | 30 | 50 | 4 | 7 | 25 / 40 |
  | mast | 90 | 100 | 1.5 | 45 | — |
  | silo | 300 | 250 | 10 | 30 | — |
  | wall | ∞ | 0 | 30 × 3 | 8 | — |
  | bunker | ∞ | 0 | 9 | 6 | — |
  | spire | ∞ | 0 | 4 | 40 | — |

- [x] **Step 1: Failing tests:**
  - deterministic;
  - 2 or 3 sites holding every role once;
  - sites apart, clear of the start, on dry pads;
  - every piece at least 40 from every target;
  - nothing in the approach sector;
  - flak count per sector rule;
  - the structure spheres cover each kind's footprint.
- [x] **Step 2–4:** FAIL, implement, PASS. **Step 5:** commit.

### Task 4: Structures in the sim

**Files:** Modify `src/sim/world.js`. Test: `tests/sites.test.js`.

**Interfaces:** Produces `sim.sites`, and `sim.structures` as `[{ id, kind, x, y, z, yaw, hp, hpMax, points, alive }]`. Each
structure sphere goes in the obstacle grid as `{ pos, radius, hp, hpMax, alive, structure }`. Events: `structureDown
{ id, kind, points, pos }` (plus an `explode` for the effect). The terrain is built with the sites' pads; sites
become clearings for props; mimics keep to open ground away from sites.

- [x] **Step 1: Failing tests:**
  - every required target stands in a site and counts;
  - optional flak do not count;
  - a player bolt wears a silo down to a `structureDown` that pays its points × the combo without raising it (kills
    unchanged);
  - an enemy bolt stops on a tank and leaves it whole;
  - a tank shot down sets off its neighbour and hurts a ship in range (the player too);
  - a target in a tank's blast can be destroyed by it and counts;
  - cover never breaks and stops bolts;
  - a player missile's blast damages a structure;
  - from straight above each target, and along its approach, a player bolt hits the target;
  - the pilot still clears a planet sector.
- [x] **Step 2–4:** FAIL, implement, PASS:
  - obstacle damage dispatches by kind: a rock shatters, a structure takes player damage only;
  - the lance damages destructible structures it burns through, once each;
  - the player's blasts reach structures;
  - a tank's blast hurts every ship in range and the other structures;
  - `grind` leaves structures alone.
- [x] **Step 5:** commit.

### Task 5: Sites on screen

**Files:** Create `src/render/sites.js`; modify `src/render/view.js`. Test: `tests/render-pure.test.js`.

**Interfaces:** `sitesGeometry(structure) → BufferGeometry` (vertex-coloured, flat), `createSites(sim, root) → {
remove(id), dispose() }`. The view adds it on a surface and removes a structure's mesh on `structureDown`.

- [x] **Step 1: Failing test:** every kind draws a shape whose box holds its spheres' centres and is at most 1.6× their
  extent.
- [x] **Step 2–4:** FAIL, implement, PASS. **Step 5:** commit.

### Task 6: Bench, budget, docs

- [x] By eye on every biome: sites read as places, pads flat, tanks chain, nothing floating; no console errors.
- [x] GPU A/B against main within +0.5 ms at High.
- [x] CHANGELOG `[Unreleased]` "Surface sites"; the plan's Built section. Commit.

## Built

- Sites are searched in relief tiers: dry ground varying at most 35 under the pad, then 60, then 90 (all 450 apart),
  then 90 at 250 apart, and last a pad built out from a shore over the shallows (relief 75, raised to 3 over the
  water). Ocean islands are hilly and sparse within 1400: several seeds had no spot at 35, one had none at 90. With
  the tiers, every biome gets three sites on each of 200 seeds tried.
- A candidate is judged on 33 points of ground (its centre and two rings of 16), and if those pass, on 385 (eight
  rings of 48, about 13 apart at the pad's edge): the 33 alone passed a rocky pad over 168 of relief. Judged on
  points of the test's own between those, no pad on 120 seeds of any biome exceeds its limit by more than 10. The
  shallows tier was 60 when only the 33 judged it; at 60 on the 385, five ocean seeds in 200 came short of three.
- A site holds at most three targets. With fewer sites than planned, the roles that do not fit are dropped, as the
  old ground spots dropped targets when they ran short; no seed tried comes short.
- Pieces stand 65–88 from a site's centre (plan: 70–88): 65 keeps 40 clear of three targets 25 apart, and 88 keeps
  them inside the walls' spheres (95 − 4.5).
- A missile has no blast, so a player missile that meets a structure hurts it by its damage; the player's flak and
  mine blasts reach structures, and enemy blasts never do.
- What a tank's blast destroys is the player's (only the player sets one off): a structure pays, a ship is a kill.
- The ground's rng draws the roles first (they decide the sites, which the terrain's pads need), then target looks,
  the optional flak and the mimics' spots. Mimics lie at least 350 from every site.
- The site search samples each candidate cell once for every tier, coarse and fine. It costs once, as the leg starts:
  ice 52 ms median (86 at worst, its crevassed ground failing many cells on the fine points), ocean 27 (31), rocky 3
  (20), sand and lava about 1.
- Structures are solid with spheres fitted to the shapes drawn (a column up a tank, silo, mast or spire; rows along a
  wall or bunker): no drawn point stands more than 1 outside them, and no point of them more than 1.5 from what is
  drawn, so a shot stops where it is seen to hit.
- An enemy breaking a nova shield never sets off a structure: only the player's own flak and mines blast them.
- Each site draws as one merged mesh (its paving and standing structures), rebuilt without a structure when it goes
  down: three draws, not about a hundred.
- GPU time, the sites drawn against hidden, from 260 out at the same view, 240 frames each at High: no difference
  past noise (0.30–0.35 ms either way on every biome). Measured in place rather than against main, since the sites
  are the only thing drawn that main lacks.
