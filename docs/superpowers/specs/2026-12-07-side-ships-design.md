# Side ships: the Compact's Shepherd and the Hegemony's Ironclad

Designed 2026-12-07. Builds on `2026-11-26-sides-design.md` (§5 side abilities, §6 side gear), the ships and perks in
`src/sim/progress.js`, the Wingman drone module (`src/sim/arsenal.js`, `world.js stepDrone`) and the wing's targeting
(`src/sim/wing.js`). The owner's decisions are marked *(Owner)*; the coordinating session's proposals the owner
approved in outline are marked *(Approved)*; everything else is a ruling of this spec *(Ruling)*. Numbers are this
spec's, measured in the curve's model (§11); the builder re-measures them in the sim where §11 says.

## Intent

*(Owner, 2026-12-07)* Two new player ships, each unique to one side:

- a **drone ship for the Compact**: "whatever user clicks at/holds click, will have drones flying towards to attack.
  Upgrades to it make the drones smarter (protect user when attacked, act like the wingmen)";
- a **turret ship for the Hegemony**.

"We can spec a bloom specific one later": the Bloom gets no ship here; its side-only ship is planned later.

## 1. The side-only rule *(Owner)*

- A side ship flies only while you fly for its side, as a side ability arms only for its side. You keep it when you
  switch sides; it is locked until you switch back. Everything else (the six ships, items, credits) stays shared.
- *(Ruling)* `SHIPS[id]` gains `side` and `rank` (absent on the six). `flyable(progress, id)` is owned and (no side,
  or `side === progress.side`). An unaligned pilot or a Bloom pilot flies neither.
- *(Ruling)* Switching sides while flying a side ship of the side you leave sets the flown ship to the Wayfarer;
  switching back does not re-select it. `mergeProgress` does the same for a saved flown ship that is not flyable.
- *(Ruling)* The shop sells it (`quote` kind `'ship'`) only while you fly for its side and from its rank, refusing
  `'side'` or `'rank'` as `gearRefusal` does for side gear. Its tracks, slots and perks can be bought or chosen while
  it is locked (you own it), as a locked side item's levels cannot (`gearRefusal`): a ship's upgrades are the ship's.
- *(Ruling)* Landing's change of ship aboard lists only flyable ships.

## 2. The ship order *(Ruling)*

- One new bound action, **Ship order**, default key **V**, rebindable in Controls. The side ability keeps X: the
  coordinator's "X signature" would have cost these ships their side ability, which every ship of a side flies with.
- A tap is a press released within 0.3 s; a hold is longer. What each does is the ship's (§3, §4). On the six ships
  the key does nothing and the HUD shows no order slot.

## 3. The Shepherd (`shepherd`, the Compact's drone carrier)

### The ship

| | |
|---|---|
| Role, blurb | Drone carrier. "A broad ivory carrier with a pack of drones that go for whatever you fire at." |
| Flight | speed 1, turn 1.05, boost 1 |
| Toughness | hull 0.9, shield 1 |
| Primary | fire rate 1, range 1, damage **0.75** (*Approved*: your click stays your primary, weaker to pay for the pack) |
| Slots | secondary [1, 2], module [1, 2] |
| Signature track | **Hangar** (`hangar`): +30% drone damage per level (step 0.3) |
| Trait | **Drone bay**: a pack of six drones flies with you; a lost drone is rebuilt in 5 s, one at a time. `{ id: 'dronebay', count: 6, rebuild: 5 }` |
| Sold | rank 3 with the Compact (Lieutenant, 60 standing), 2,400 credits, no boss milestone |

### The pack *(Approved in outline; the details are rulings)*

- **Drones**: small, nameless, disposable machines. Each: hull 12 (two enemy bolts or any blast), top speed 1.4 times
  yours, guns reaching 300, 3 bolts a second of damage 5 times the Hangar track (5 to 11), energy, your shots (your
  refit's lean applies). Bolts are player bolts through the existing pool (`sim.projectiles`), led as `stepDrone`
  leads; drones fire at their target when it is in reach, whatever way they face.
- **What they do** (the owner's rule first):
  - *Follow your fire* (the default): while you fire with a target (`player.target`, the enemy nearest your aim), the
    whole pack flies at it and attacks. They stay on the last ship you fired at until it dies, passes 700 from you
    (their leash), or you fire at another.
  - *Tap the order*: **send** the pack onto the enemy under your aim (`player.target`): pinned, they stay on it until
    it dies or leaves the leash, whatever you fire at meanwhile, so you can split your fire from theirs. A tap with no
    enemy under the aim cancels a send or a recall: back to following your fire.
  - *Hold the order*: **recall**. The pack closes to a tight ring (radius 15) and shoots only enemies within 250 of
    you, until your next tap.
  - *Idle* (nothing sent, nothing fired at): a loose ring 25 to 35 from you, firing at anything that comes within
    their reach.
- **Losing them** *(Approved)*: enemy bolts that touch a drone and enemy blasts (missiles, mines, a rammer's, a boss's)
  destroy it; your own fire never does. Enemies never target drones, and enemy missiles do not detonate on them: the
  enemy AI's targeting is unchanged. The bay rebuilds one lost drone at a time, 5 s each, launching it from your hull.
- **Flight** *(Approved: cheap pooled steering)*: a fixed pool of 9 (8 drones and the module's drone, §3 below),
  allocated with the world. Each steers to a point (its slot on a ring around you or round its target, the slot offset
  keeping them apart) with capped acceleration; no avoidance between drones, no rock or structure tests (they pass
  through), only a clamp above the ground at the wing's `LOW_CLEARANCE`. Cloaked, they cloak with you and hold fire.
- **Not your shots for anything else** *(Ruling)*: overdrive, an overcharge cell, Beam surge's pierce and Siege lock
  raise your primary only. The pack takes the Hangar track, your refit's lean and its own perks, not the gun tracks.
- **The Wingman drone module** *(Ruling: folded in)*: on the Shepherd, while the module runs, its drone joins the pack
  as one more member: it takes the pack's orders and ring, fires at its own module numbers, cannot be destroyed (as
  today), and leaves when the module ends. On every other ship it is unchanged.

### Its perks (the "smarter" growth, mastery ranks 1 to 3) *(Approved in outline; choices are rulings)*

| Rank | a | b |
|---|---|---|
| 1 | **Big pack**: eight drones, not six; −25% drone damage. | **Hardened drones**: drones take three times the hits (a blast no longer kills one outright); −10% drone fire rate. |
| 2 | **Guard**: drones not sent anywhere go for whatever shot you in the last `GUARD_TIME` (4 s), as a guardian mate does (`wing.js guardOf`); −10% drone damage. | **Hunt**: drones with nothing to do hunt on their own like wingmen: the nearest fair enemy within 600 of you, your target counted nearer (`NUDGE`), re-picked each second; −10% drone damage. |
| 3 | **Swarm**: +20% drone fire rate on a ship you sent them onto; −15% otherwise. | **Quick bays**: a lost drone is rebuilt in half the time; −5% drone damage. |

Guard and Hunt are the owner's "protect user when attacked, act like the wingmen". Record edits: a `pack` record on
the ship stats (`count`, `damage`, `rate`, `hull`, `rebuild`, `guard`, `hunt`, `sent`, `free`), each perk `[path, op,
value]` on it as the six ships' perks are.

### Not the Brood, the Shoal or Needles *(Approved)*

Drones are disposable machines you command. The Brood (the Bloom's) are named creatures that grow, fall and regrow,
and take no orders; the Shoal is a timed burst of skimmers hunting the nearest enemy; Call Needles are two interceptors
for a while that screen missiles and never chase. The Shepherd's pack is always there, rebuilt, and goes where you say.

## 4. The Ironclad (`ironclad`, the Hegemony's turret ship)

### The ship

| | |
|---|---|
| Role, blurb | Turret ship. "A graphite battleship with bronze turrets on both flanks that fire on their own while you aim ahead." |
| Flight | speed 0.85, turn 0.8, boost 0.85 |
| Toughness | hull 1.1, shield 1 |
| Primary | fire rate 1, range 1, damage **0.75** |
| Slots | secondary [1, 3], module [1, 2] |
| Signature track | **Mounts** (`mounts`): +30% turret damage per level (step 0.3), the broadside's too |
| Trait | **Flank batteries**: a heavy turret on each flank fires on its own at enemies off your nose. `{ id: 'batteries', count: 2 }` |
| Sold | rank 3 with the Hegemony (Lieutenant, 60 standing), 2,400 credits, no boss milestone |

### The turrets *(Approved in outline; the details are rulings)*

- **Arcs**: each turret covers its own flank, from 20° off the nose round to 20° off the tail and 60° above and below
  the wing plane: it never fires straight ahead (your gun's) or straight behind. Reach 600, traverse 120° a second.
- **Fire**: kinetic slugs (the Hegemony's way), 1.5 a second, damage 16 times the Mounts track (16 to 35), speed 700,
  led; player bolts through the existing pool. Each re-picks every 0.25 s: your target if it is in its arc and reach,
  else the nearest enemy in it. They hold fire while you are cloaked.
- **Full broadside** (the order, tap or hold alike): every turret fires 3 explosive shells (damage 40 times Mounts,
  blast 25, speed 500), 0.15 s apart, at its pick, through the ordnance pool. A turret with nothing in its arc fires
  none; the 15 s cooldown starts if any turret fired. Explosive shells, kinetic slugs: kinetic and explosive *(Approved)*.
- **Not your shots for anything else** *(Ruling)*: as the pack (§3): Siege lock, overdrive and an overcharge raise your
  primary only; the turrets take Mounts, your refit's lean and their perks.

### Its perks *(Approved in outline; choices are rulings)*

| Rank | a | b |
|---|---|---|
| 1 | **Twin mounts**: four turrets, two a flank; −45% turret damage, the broadside's shells too. | **Heavy bore**: +40% turret damage a slug; −25% turret fire rate. |
| 2 | **Wide arcs**: turrets reach round to 5° off the nose and the tail; −15% turret damage. | **Fast traverse**: turrets track twice as fast; −15% turret damage. |
| 3 | **Heavy volley**: five shells a turret in a broadside; its cooldown 24 s. | **Quick reload**: the broadside's cooldown 10 s; two shells a turret. |

Record edits on a `turrets` record (`count`, `damage`, `rate`, `arc`, `traverse`, `volley.shells`, `volley.cooldown`).

### Not Call Talons, Siege lock or Ram prow *(Approved)*

- **Call Talons**: two fighters warp in for a while and chase your target anywhere. The turrets are bolted on, always
  there, cannot chase, and fire only across your flanks at what you are not aiming at.
- **Siege lock**: you stop dead and your primary hits harder. The turrets work while you fly, and Siege lock does not
  raise them.
- **Ram prow**: a boosted blow with your nose. The turrets never fire ahead, and work at range.

## 5. The look *(Ruling)*

Each a parts design in `src/gen/shipplan.js`, worn and lopsided like the six, in its side's player livery.

- **Shepherd** (`ROLE_RADIUS` [3, 3.6]): a broad, flat ivory hull with azure stripes; a raised dorsal spine with two
  open bay mouths aft, one each side, where drones launch and land; docking cradles along the spine. **Drone**
  (`ROLE_RADIUS` [0.5, 0.6]): an ivory teardrop with an azure light and a thin engine glow, one shared geometry.
- **Ironclad** (`ROLE_RADIUS` [3.8, 4.4]): a long, slab-sided graphite hull with polished bronze trim; a sponson on
  each flank carrying a squat bronze dome turret with twin short barrels (two sponsons a flank with Twin mounts); the
  turret heads turn to the sim's aim each frame.

## 6. Who else flies them *(Ruling: nobody, for now)*

No anonymous wingman, elite wingman, squadron mate, named pilot or ace flies a side ship. `wing.js` arrivals and
`squadron.js mateShip` draw from the six shared ships (a new `SHARED_SHIPS`), so seeded wing draws and every saved
mate's ship stay as they are. An enemy pack or turret ship would need its own AI and threat terms; a side's veterans
flying one is left for a later spec, if the owner wants it.

## 7. Dock, Encounters and HUD *(Ruling)*

- **Shop**: the side's ship card is in the Shop's "Your side" category beside its gear and abilities, and in Ships.
  Ships lists the six and the side ship of the side you fly for; a side ship you own from another side shows there
  locked ("Compact only: fly for the Compact to fly it"). A card before its rank shows its price and "Lieutenant with
  the Compact".
- **Ship sheet** (the Loadout tab's blueprint band): the trait and signature track as the six show them, and one line
  for the order ("V: tap to send the pack, hold to call it home"; "V: full broadside").
- **Encounters**: no entry; no enemy flies them.
- **HUD**: an order slot beside the ability slot, on these two ships only: the Shepherd's shows its drones as pips
  (alive, rebuilding) and the mode (following, sent, recalled); a sent target gets a small pack bracket. The
  Ironclad's shows the broadside's cooldown ring. Drones are not on the radar.

## 8. Save compatibility *(Ruling)*

- `SHIP_IDS` grows to eight (fleet, mastery, loadouts, landing, the dock); older saves lack the two and load as they
  are. `SHARED_SHIPS` keeps the wing's and mates' draws on the six (§6).
- A saved flown ship that is not flyable falls back to the Wayfarer (§1).
- An older build reading a newer save drops the two ships (`mergeFleet` keeps known ids only), as with any new ship.
- The dock's stat bars scale over every ship (`dockmodel.js`): no bar's maximum moves (no new stat tops the six), only
  the fleet's mean a little.

## 9. Per-quality budget *(Ruling)*

- **Sim**: at most 9 drones (8 and the module's) and 4 turrets. A drone steers to its point and checks only its own
  target; Guard and Hunt re-pick at most once a second through the broadphase; turrets re-pick every 0.25 s from the
  broadphase. Enemy bolts test the pack only inside one sphere bounding it. Target: under 0.05 ms a frame for a full
  pack or four turrets on the bench, with no allocation in the frame loop.
- **Render**: the pack is one instanced mesh and one instanced glow (two draw calls, whatever the count); turret heads
  are children of the ship's group (at most 4 meshes). Low quality: no drone glow or trails, no turret muzzle flash.
  Medium: the glow. High: the glow and short pooled trails. The drone count never changes with quality (it is the
  sim's).
- The perf tests (`tests/*perf.test.js`) gain a full Shepherd pack and a four-turret Ironclad in their scene; no
  baseline is raised. PR 1 and PR 3 run `npm run bench` and put the numbers in the PR.

## 10. Unlocks *(Ruling)*

Both from **rank 3 with their side** (Lieutenant, 60 standing) at **2,400 credits**: after the rank-2 gear, before
Call Needles and Call Talons (rank 4), dearer than the Tender (1,800) and under the Mattock (2,600). No boss
milestone: the rank is the gate, as for side gear.

## 11. The harness

### The terms *(Approved; details are rulings)*

- `tests/curvekit.js pilot` gains a `ship` option (default the Wayfarer, its numbers unchanged to the last digit): the
  ship's record through `shipStats`, its signature track at the pilot's level. The six can then be measured too.
- **The pack**, damage per second of energy, your fire (your refit's lean on it, as armedCost takes a second weapon in
  its own kind): `count × rate × damage × Hangar × PACK_LANDS × PACK_UP`, with `PACK_LANDS` 0.35 (as `TALON_LANDS`:
  fighters on your target) and `PACK_UP` 0.85 (the share of the pack alive).
- **The turrets**: `count × rate × damage × Mounts × TURRET_LANDS` kinetic, `TURRET_LANDS` 0.3; and the broadside,
  `count × shells × damage × Mounts × VOLLEY_CATCHES / cooldown` explosive, `VOLLEY_CATCHES` 0.5 (as `STRIKE_CATCHES`).
- The pack and the turrets take the signature track only (not the gun tracks), so a stock ship's are under half a
  maxed one's (×2.2 over the track), as a primary's are (the pulse blasters' ×2.4 over their levels).
- **Perks** as the model takes them: Big pack count 8 and damage ×0.75; Hardened `PACK_UP` 0.95 and rate ×0.9; Guard
  damage ×0.9 and what lands on you ×0.97 (the ships shooting you die sooner); Hunt `PACK_LANDS` ×1.12 and damage ×0.9;
  Swarm rate ×1.025 (half the time sent); Quick bays `PACK_UP` 0.925 and damage ×0.95. Twin mounts count 4 and damage
  ×0.55; Heavy bore damage ×1.4 and rate ×0.75; Wide arcs and Fast traverse `TURRET_LANDS` ×1.2 and damage ×0.85;
  Heavy volley 5 shells every 24 s; Quick reload 2 every 10 s. Reach, traverse and speed costs are not seen.
- **Measured in the sim** (PR 1 for the pack, PR 3 for the turrets), as `WING_FIRE` was: a Shepherd and an Ironclad
  flying for their side, sectors 4, 8 and 12, five seeds, the wave phase. If the measured share differs, the builder
  sets the drone's or turret's damage so the landed figure stays the model's, and records it.

### The bands *(Approved: held where each is first flown, never loosened)*

Every band of `curve.test.js` (and the squadron's in `squadbands.js`) holds for each ship flying for its side, in
every territory and squadron sector that side meets, at rank 3's lift. Measured (fraction of the band used for the
upper bands; the floors as multiples of the reference):

| At rank 3, maxed | attrition | kill time | step (≤1.08) | upgrades (≥3) | gunned (≥0.9) |
|---|---|---|---|---|---|
| Shepherd, no perks | 0.887 | 0.939 | 1.074 | 3.40 | 0.977 |
| Shepherd, every perk choice (8) | 0.877 to 0.903 | 0.928 to 0.984 | 1.074 | 3.36 to 3.50 | 0.963 to 1.003 |
| Ironclad, no perks | 0.899 | 0.948 | 1.071 | 3.58 | 0.984 |
| Ironclad, every perk choice (8) | 0.875 to 0.890 | 0.919 to 0.937 | 1.071 | 3.49 to 3.55 | 0.960 to 0.975 |
| Wayfarer, Compact, rank 0 (for scale) | 0.897 | 0.993 | 1.074 | 3.53 | 0.916 |
| Wayfarer, Hegemony, rank 0 | 0.933 | 0.944 | 1.072 | 3.81 | 0.976 |

The tightest: the Shepherd's kill time with Hardened, Guard and Quick bays (0.984), from a squadron's defence of two
in sector 12. At a Colonel's rank (your capital launching regulars) both still hold, the Ironclad's upgrades floor
closest (3.01 against 3); that is above its first rank, so it is recorded, not held.

### Parity *(Approved; the reference is a ruling)*

Sector 12 maxed attrition, as a gain over a Wayfarer for the same side (`abilityGain`'s measure):

| | Wayfarer | Interceptor | Gunship | Tender | Nightjar | Mattock | Side ship |
|---|---|---|---|---|---|---|---|
| Compact | ×1.000 | ×0.924 | ×1.807 | ×0.990 | ×1.035 | ×1.131 | Shepherd ×1.011 (perks ×0.993 to ×1.024) |
| Hegemony | ×1.000 | ×0.911 | ×1.807 | ×0.990 | ×1.035 | ×1.156 | Ironclad ×1.038 (perks ×1.050 to ×1.071) |

The model prices a ship on hull, shield and gun only, never speed, turn, range or its trait, so it rates the Gunship
nearly twice the Wayfarer, and by it four of the six break a band (the Gunship's gunned floor 0.51 for the Compact and
0.54 for the Hegemony; the Mattock's 0.82 and 0.80; the Tender's kill time 1.10 for the Compact; the Nightjar's gunned
0.885 for the Compact; the Interceptor's attrition 1.06 for the Hegemony). A side ship at the Gunship's figure would
break the bands, and bands never loosen. **Ruling**: parity is held against the side's best ship **that holds every
band**: the Compact's Wayfarer (×1.000; the Shepherd +1.1%) and the Hegemony's Nightjar (×1.035; the Ironclad +0.3%,
every perk choice within +3.5%). The test names those two as constants, which `tests/tools/sideships.mjs ships`
re-finds.

### The tool

The numbers above come from a scratch prototype. **PR 1 commits it as `tests/tools/sideships.mjs`** (listed in
`CLAUDE.md`'s Commands): `node tests/tools/sideships.mjs ['<overrides>'] [parity|bands|perks|ships|rank6]` prints each
ship's gain and parity, its bands at its rank in every territory with the worst sector of each, every perk choice,
and the six ships' bands; `tests/curve.test.js` stays the authority.

## 12. PR plan *(Ruling)*

1. **PR 1, full**: the side-only rule (§1), the ship order (§2), `SHARED_SHIPS` (§6), the dock and HUD (§7), saves
   (§8); the Shepherd with its trait, Hangar track, pack (follow, send, recall, losses, rebuild), the module's drone
   folded in, its look and perf budget; curvekit's `ship` option and the pack term, `PACK_LANDS` and `PACK_UP`
   measured, its band and parity tests; `tests/tools/sideships.mjs`.
2. **PR 2, full**: the Shepherd's perks (Big pack or Hardened; Guard or Hunt; Swarm or Quick bays), each in the model
   and every choice held to the bands.
3. **PR 3, full**: the Ironclad: trait, Mounts track, turrets, full broadside, perks, look, perf; the turret terms,
   `TURRET_LANDS` and `VOLLEY_CATCHES` measured; its band and parity tests.

## For the owner

- **The order is on V, not X** (§2): X stays the side ability.
- **Parity against the best band-holding ship** (§11): by the model the Gunship and the Mattock are far stronger than
  the bands allow (it cannot see their slowness), so the side ships match the Wayfarer (Compact) and the Nightjar
  (Hegemony) instead. The six ships were never measured against the bands before; whether to measure them (or teach
  the model speed and turn) is the owner's.
- **Nobody else flies them for now** (§6), and **no Bloom ship** until it is specced.
