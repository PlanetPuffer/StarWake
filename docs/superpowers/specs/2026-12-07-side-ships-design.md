# Side ships: the Compact's Shepherd and the Hegemony's Ironclad

Designed 2026-12-07; amended the same day after the owner's review of PR #226 (no new button, a simple pack that grows
smarter through its perks, an automatic broadside, 3,000 credits, the parity rule accepted). Builds on
`2026-11-26-sides-design.md` (§5 side abilities, §6 side gear), the ships and perks in `src/sim/progress.js`, the
Wingman drone module (`src/sim/arsenal.js`, `world.js stepDrone`) and the wing's mind (`src/sim/wing.js`). The
owner's decisions are marked *(Owner)*; the coordinating session's proposals the owner approved are marked
*(Approved)*; everything else is a ruling of this spec *(Ruling)*. Numbers are this spec's, measured in the curve's
model (§10); the builder re-measures them in the sim where §10 says.

## Intent

*(Owner, 2026-12-07)* Two new player ships, each unique to one side:

- a **drone ship for the Compact**: "whatever user clicks at/holds click, will have drones flying towards to attack.
  Upgrades to it make the drones smarter (protect user when attacked, act like the wingmen)";
- a **turret ship for the Hegemony**.

On review: "Lets not have the orders. So it starts pretty simple, then with upgrades it becomes smarter, like the squad
wingmen. Make both cost 3k credits. Can we also do something about broadside? I dont want another button." Neither
ship adds a key: the side ability stays on X, and everything else these ships do is automatic.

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
  it is locked (you own it), unlike a locked side item's levels: a ship's upgrades are the ship's.
- *(Ruling)* Landing's change of ship aboard lists only flyable ships.

## 2. The Shepherd (`shepherd`, the Compact's drone carrier)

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
| Sold | rank 3 with the Compact (Lieutenant, 60 standing), **3,000 credits** *(Owner)*, no boss milestone |

### The pack, as it comes *(Owner: "it starts pretty simple")*

- **Drones**: small, nameless, disposable machines. Each: hull 12 (two enemy bolts or any blast), top speed 1.4 times
  yours, guns reaching 300, 3 bolts a second of damage 5.5 times the Hangar track (5.5 to 12.1), energy, your shots
  (your refit's lean applies). Bolts are player bolts through the existing pool (`sim.projectiles`), led as
  `stepDrone` leads; a drone fires at its target when it is in reach, whatever way it faces.
- **What they do** (the owner's rule, and nothing else): while you fire and have a target (`player.target`, the enemy
  nearest your aim), the whole pack flies at it and attacks; fire at another and they follow. When you stop firing, or
  the target dies or passes 700 from you (their leash), they come back to circle you in a loose ring 25 to 35 out, and
  hold fire. There is no key and no order.
- **Losing them** *(Approved)*: enemy bolts that touch a drone and enemy blasts (missiles, mines, a rammer's, a boss's)
  destroy it; your own fire never does. Enemies never target drones, and enemy missiles do not detonate on them: the
  enemy AI's targeting is unchanged. The bay rebuilds one lost drone at a time, 5 s each, launching it from your hull.
- **Flight** *(Approved: cheap pooled steering)*: a fixed pool of 7 (the six drones and the module's drone, below),
  allocated with the world. Each steers to a point (its slot on a ring around you or round its target, the slot offset
  keeping them apart) with capped acceleration; no avoidance between drones, no rock or structure tests (they pass
  through), only a clamp above the ground at the wing's `LOW_CLEARANCE`. Cloaked, they cloak with you and hold fire.
- **Not your shots for anything else** *(Ruling)*: overdrive, an overcharge cell, Beam surge's pierce and Siege lock
  raise your primary only. The pack takes the Hangar track, your refit's lean and its perks, not the gun tracks.
- **The Wingman drone module** *(Ruling: folded in)*: on the Shepherd, while the module runs, its drone joins the pack
  as one more member, flying and choosing as the pack does, at its own module numbers; it cannot be destroyed (as
  today) and leaves when the module ends. On every other ship it is unchanged.

### Its perks: the pack grows smarter *(Owner: "with upgrades it becomes smarter, like the squad wingmen")*

**Ruling: every pair is a choice between two smart behaviours, never a behaviour against a number buff.** Each tier
adds a rule from the wing's mind (`wing.js`), so every pick changes what the pack visibly does; the costs are small
cuts to the drones' numbers. The tiers stack, so by the third the pack fights much as a squad wingman does: the
attacker first, else hunting near you with your target counted nearer, and only with nothing to fight, back on your
wing.

| Rank | a | b |
|---|---|---|
| 1, when you stop firing | **Finish the job**: the pack stays on the last ship you fired at until it dies or passes the leash, instead of coming home; a lost drone takes 6 s to rebuild. | **Picket**: circling drones fire at any enemy within 300 of you; −3% drone damage. |
| 2, the attacker first | **Guard**: whenever you are not firing, drones go for whatever shot you in the last `GUARD_TIME` (4 s) within 600 of you, as a guardian mate does (`wing.js guardOf`, the world's `hurtYou`); −3% drone damage. | **Hunt**: with nothing else to do, drones hunt the nearest fair enemy within 600 of you, your target counted nearer (`NUDGE`), re-picking each second, as a hunting wingman does; −5% drone damage. |
| 3, a wingman's mind | **Wingman's mind**: the pack picks its own fight by the wing's whole rule, firing or not: the enemy that last shot a drone or you first, else hunting within 600 with your target nudged, and only with nothing to fight, your ring. Your fire is now a nudge, not an order; −7% drone damage. | **Pack tactics**: drones spread over the enemies as a wing does (`CROWD`: an enemy another drone is on counts farther; `SWITCH`: change only for one much nearer), each flies its own temperament (roam and re-pick drawn from the wing's ranges, from the pack's seed), and a drone under half its hull breaks off to your ring (as `PILOT_BREAK`), so fewer are lost; −5% drone damage. |

Record edits on a `pack` record in the ship stats (`count`, `damage`, `rate`, `hull`, `rebuild`, `finish`, `picket`,
`guard`, `hunt`, `mind`, `tactics`), each perk `[path, op, value]` as the six ships' perks are. The pack's choices use
the wing's pure functions where they fit (`guardOf`, `pickQuarry`, the `NUDGE`, `CROWD` and `SWITCH` weights), re-picked
at most once a second, seeded from the world's rng forked for the pack.

### Not the Brood, the Shoal or Needles *(Approved)*

Drones are disposable machines that follow your fire. The Brood (the Bloom's) are named creatures that grow, fall and
regrow; the Shoal is a timed burst of skimmers hunting the nearest enemy; Call Needles are two interceptors for a while
that screen missiles and never chase. The Shepherd's pack is always there, rebuilt, and learns to fight on its own.

## 3. The Ironclad (`ironclad`, the Hegemony's turret ship)

### The ship

| | |
|---|---|
| Role, blurb | Turret ship. "A graphite battleship with bronze turrets on both flanks that fire on their own while you aim ahead." |
| Flight | speed 0.85, turn 0.8, boost 0.85 |
| Toughness | hull 1.1, shield 1 |
| Primary | fire rate 1, range 1, damage **0.75** |
| Slots | secondary [1, 3], module [1, 2] |
| Signature track | **Mounts** (`mounts`): +30% turret damage per level (step 0.3), the broadside's too |
| Trait | **Flank batteries**: a heavy turret on each flank fires on its own at enemies off your nose, and each flank looses a broadside when it is loaded. `{ id: 'batteries', count: 2 }` |
| Sold | rank 3 with the Hegemony (Lieutenant, 60 standing), **3,000 credits** *(Owner)*, no boss milestone |

### The turrets *(Approved in outline; the details are rulings)*

- **Arcs**: each turret covers its own flank, from 20° off the nose round to 20° off the tail and 60° above and below
  the wing plane: it never fires straight ahead (your gun's) or straight behind. Reach 600, traverse 120° a second.
- **Fire**: kinetic slugs (the Hegemony's way), 1.5 a second, damage 16 times the Mounts track (16 to 35), speed 700,
  led; player bolts through the existing pool. Each re-picks every 0.25 s: your target if it is in its arc and reach,
  else the nearest enemy in it. They hold fire while you are cloaked.

### The broadside: automatic, by flank *(Ruling, on the coordinator's proposal)*

- Each flank loads one heavy volley over **15 s**. Once loaded it waits, and fires on its own at the first enemy that
  comes inside that flank's arc **within 450** (closer than the turrets' 600): every turret on that flank fires 3
  explosive shells (damage 45 times Mounts, blast 25, speed 500), 0.15 s apart, led, through the ordnance pool. Then
  that flank loads again. The flanks load and fire apart, so a pass between two enemies can fire both.
- It holds while you are cloaked, as the turrets do. Kinetic slugs, explosive volleys: kinetic and explosive, the
  Hegemony's way *(Approved)*.
- **Why this one**: it keeps the broadside's feel with no key, and rewards the classic pass, flying alongside an enemy
  rather than nose-on. The shorter trigger reach (450 against the turrets' 600) makes it a close pass, not a shot at
  whatever drifts through the edge of the arc. Firing both flanks together, or on a timer, was rejected: the first
  wastes a flank with nothing beside it, the second fires blind.

### Its perks *(Approved in outline; choices are rulings)*

| Rank | a | b |
|---|---|---|
| 1 | **Twin mounts**: four turrets, two a flank; −45% turret damage, the broadside's shells too. | **Heavy bore**: +40% turret damage a slug; −25% turret fire rate. |
| 2 | **Wide arcs**: turrets, and the broadside's trigger, reach round to 5° off the nose and the tail; −15% turret damage. | **Fast traverse**: turrets track twice as fast; −15% turret damage. |
| 3 | **Heavy volley**: five shells a turret in a broadside; a flank loads in 24 s. | **Quick reload**: a flank loads in 9 s; two shells a turret. |

Record edits on a `turrets` record (`count`, `damage`, `rate`, `arc`, `traverse`, `volley.shells`, `volley.reload`).

### Not Call Talons, Siege lock or Ram prow *(Approved)*

- **Call Talons**: two fighters warp in for a while and chase your target anywhere. The turrets are bolted on, always
  there, cannot chase, and fire only across your flanks at what you are not aiming at.
- **Siege lock**: you stop dead and your primary hits harder. The turrets and the broadside work while you fly (the
  broadside wants you moving past), and Siege lock does not raise them.
- **Ram prow**: a boosted blow with your nose. The turrets never fire ahead; the broadside wants you alongside.

## 4. The look *(Ruling)*

Each a parts design in `src/gen/shipplan.js`, worn and lopsided like the six, in its side's player livery.

- **Shepherd** (`ROLE_RADIUS` [3, 3.6]): a broad, flat ivory hull with azure stripes; a raised dorsal spine with two
  open bay mouths aft, one each side, where drones launch and land; docking cradles along the spine. **Drone**
  (`ROLE_RADIUS` [0.5, 0.6]): an ivory teardrop with an azure light and a thin engine glow, one shared geometry.
- **Ironclad** (`ROLE_RADIUS` [3.8, 4.4]): a long, slab-sided graphite hull with polished bronze trim; a sponson on
  each flank carrying a squat bronze dome turret with twin short barrels (two sponsons a flank with Twin mounts); the
  turret heads turn to the sim's aim each frame, and a loaded flank's barrels glow faintly.

## 5. Who else flies them *(Ruling: nobody, for now)*

No anonymous wingman, elite wingman, squadron mate, named pilot or ace flies a side ship. `wing.js` arrivals and
`squadron.js mateShip` draw from the six shared ships (a new `SHARED_SHIPS`), so seeded wing draws and every saved
mate's ship stay as they are. An enemy pack or turret ship would need its own AI and threat terms; a side's veterans
flying one is left for a later spec, if the owner wants it.

## 6. Dock, Encounters, HUD and controls *(Ruling)*

- **Controls**: unchanged. No new action, no new key; X stays the side ability.
- **Shop**: the side's ship card is in the Shop's "Your side" category beside its gear and abilities, and in Ships.
  Ships lists the six and the side ship of the side you fly for; a side ship you own from another side shows there
  locked ("Compact only: fly for the Compact to fly it"). A card before its rank shows its price and "Lieutenant with
  the Compact".
- **Ship sheet** (the Loadout tab's blueprint band): the trait and signature track as the six show them, and for the
  Shepherd the pack's behaviours its chosen perks give, one line each.
- **Encounters**: no entry; no enemy flies them.
- **HUD**: the Shepherd shows its drones as pips (alive, rebuilding) beside the ability slot; the Ironclad shows two
  pips, one a flank, filling as each broadside loads. Drones are not on the radar.

## 7. Save compatibility *(Ruling)*

- `SHIP_IDS` grows to eight (fleet, mastery, loadouts, landing, the dock); older saves lack the two and load as they
  are. `SHARED_SHIPS` keeps the wing's and mates' draws on the six (§5).
- A saved flown ship that is not flyable falls back to the Wayfarer (§1).
- An older build reading a newer save drops the two ships (`mergeFleet` keeps known ids only), as with any new ship.
- The dock's stat bars scale over every ship (`dockmodel.js`): no bar's maximum moves (no new stat tops the six), only
  the fleet's mean a little.
- No key binding is added, so saved bindings are untouched.

## 8. Per-quality budget *(Ruling)*

- **Sim**: at most 7 drones (the six and the module's) and 4 turrets. A drone
  steers to its point and checks only its own target; the perks' choices re-pick at most once a second through the
  broadphase; turrets and a loaded flank's trigger re-pick every 0.25 s from the broadphase. Enemy bolts test the pack
  only inside one sphere bounding it. Target: under 0.05 ms a frame for a full pack or four turrets on the bench,
  with no allocation in the frame loop.
- **Render**: the pack is one instanced mesh and one instanced glow (two draw calls, whatever the count); turret heads
  are children of the ship's group (at most 4 meshes). Low quality: no drone glow or trails, no turret muzzle flash.
  Medium: the glow. High: the glow and short pooled trails. The drone count never changes with quality (it is the
  sim's).
- The perf tests (`tests/*perf.test.js`) gain a full Shepherd pack and a four-turret Ironclad in their scene; no
  baseline is raised. PR 1 and PR 3 run `npm run bench` and put the numbers in the PR.

## 9. Unlocks and price

Both from **rank 3 with their side** (Lieutenant, 60 standing) *(Ruling)* at **3,000 credits** *(Owner)*: after the
rank-2 gear, before Call Needles and Call Talons (rank 4), and the dearest ships in the fleet (the Mattock is 2,600).
No boss milestone: the rank is the gate, as for side gear.

## 10. The harness

### The terms *(Approved; details are rulings)*

- `tests/curvekit.js pilot` gains a `ship` option (default the Wayfarer, its numbers unchanged to the last digit): the
  ship's record through `shipStats`, its signature track at the pilot's level. The six can then be measured too.
- **The pack**, damage per second of energy, your fire (your refit's lean on it, as armedCost takes a second weapon in
  its own kind): `count × rate × damage × Hangar × PACK_LANDS × PACK_UP`, with `PACK_LANDS` 0.3 (fighters on your
  target, as `TALON_LANDS` 0.35, less the time the simple pack sits home while you are not firing) and `PACK_UP` 0.85
  (the share of the pack alive).
- **The turrets**: `count × rate × damage × Mounts × TURRET_LANDS` kinetic, `TURRET_LANDS` 0.3; and the broadside,
  `count × shells × damage × Mounts × VOLLEY_CATCHES / (reload + VOLLEY_WAIT)` explosive, `VOLLEY_CATCHES` 0.5 (as
  `STRIKE_CATCHES`) and `VOLLEY_WAIT` 4 s (how long a loaded flank waits for an enemy to pass within 450).
- The pack and the turrets take the signature track only (not the gun tracks), so a stock ship's are under half a
  maxed one's (×2.2 over the track), as a primary's are (the pulse blasters' ×2.4 over their levels).
- **Perks** as the model takes them (a smarter pack lands more of its fire, or kills what is on you sooner):
  Finish the job `PACK_LANDS` ×1.08 and `PACK_UP` 0.83; Picket `PACK_LANDS` ×1.05, what lands on you ×0.99, damage
  ×0.97; Guard what lands on you ×0.985, damage ×0.97; Hunt `PACK_LANDS` ×1.08, damage ×0.95; Wingman's mind
  `PACK_LANDS` ×1.1, what lands on you ×0.99, damage ×0.93; Pack tactics `PACK_LANDS` ×1.06, `PACK_UP` ×1.04, damage
  ×0.95. Twin mounts count 4 and damage ×0.55; Heavy bore damage ×1.4 and rate ×0.75; Wide arcs `TURRET_LANDS` ×1.2,
  `VOLLEY_WAIT` ×0.75, damage ×0.85; Fast traverse `TURRET_LANDS` ×1.2, damage ×0.85; Heavy volley 5 shells over 24 s;
  Quick reload 2 over 9 s.
- **Measured in the sim** (PR 1 for the pack, PR 2 for each perk's lift, PR 3 for the turrets and the broadside), as
  `WING_FIRE` was: a Shepherd and an Ironclad flying for their side, sectors 4, 8 and 12, five seeds, the wave phase.
  If a measured figure differs, the builder sets the drone's or turret's damage (or the perk's cost) so the landed
  figure stays the model's, and records it.

### The bands *(Approved: held where each is first flown, never loosened)*

Every band of `curve.test.js` (and the squadron's in `squadbands.js`) holds for each ship flying for its side, in
every territory and squadron sector that side meets, at rank 3's lift, with no perks and with every one of the 8 perk
choices (each tier only adds, so a ship part-way up its ladder lies between). Measured (the share of the band used
for the upper bands; the floors as multiples of the reference):

| At rank 3, maxed | attrition | kill time | step (≤1.08) | upgrades (≥3) | gunned (≥0.9) |
|---|---|---|---|---|---|
| Shepherd, no perks | 0.901 | 0.954 | 1.074 | 3.45 | 0.990 |
| Shepherd, every perk choice (8) | 0.868 to 0.872 | 0.922 to 0.952 | 1.074 | 3.33 to 3.34 | 0.954 to 0.962 |
| Ironclad, no perks | 0.907 | 0.957 | 1.071 | 3.61 | 0.992 |
| Ironclad, every perk choice (8) | 0.875 to 0.899 | 0.919 to 0.947 | 1.071 | 3.49 to 3.58 | 0.960 to 0.984 |
| Wayfarer, Compact, rank 0 (for scale) | 0.897 | 0.993 | 1.074 | 3.53 | 0.916 |
| Wayfarer, Hegemony, rank 0 | 0.933 | 0.944 | 1.072 | 3.81 | 0.976 |

The tightest: the Shepherd's gunned floor with Picket, Guard and Wingman's mind (0.954 against 0.9), and its kill
time with Picket and Guard (0.952 of the band). At a Colonel's rank (your capital launching regulars) both still hold
with no perks, the Ironclad's upgrades floor closest (3.03 against 3); that is above its first rank, so it is
recorded, not held.

### Parity *(Owner: accepted 2026-12-07)*

Sector 12 maxed attrition, as a gain over a Wayfarer for the same side (`abilityGain`'s measure):

| | Wayfarer | Interceptor | Gunship | Tender | Nightjar | Mattock | Side ship |
|---|---|---|---|---|---|---|---|
| Compact | ×1.000 | ×0.924 | ×1.807 | ×0.990 | ×1.035 | ×1.131 | Shepherd ×0.995 (perks ×1.030 to ×1.035) |
| Hegemony | ×1.000 | ×0.911 | ×1.807 | ×0.990 | ×1.035 | ×1.156 | Ironclad ×1.029 (perks ×1.039 to ×1.071) |

The model prices a ship on hull, shield and gun only, never speed, turn, range or its trait, so it rates the Gunship
nearly twice the Wayfarer, and by it four of the six break a band (the Gunship's gunned floor 0.51 for the Compact and
0.54 for the Hegemony; the Mattock's 0.82 and 0.80; the Tender's kill time 1.10 for the Compact; the Nightjar's gunned
0.885 for the Compact; the Interceptor's attrition 1.06 for the Hegemony). A side ship at the Gunship's figure would
break the bands, and bands never loosen. **The rule, accepted by the owner**: parity is held against the side's best
ship **that holds every band**: the Compact's Wayfarer (×1.000; the Shepherd −0.5%, every perk choice within +3.5%)
and the Hegemony's Nightjar (×1.035; the Ironclad −0.6%, every perk choice within +3.5%). The test names those two as
constants, which `tests/tools/sideships.mjs ships` re-finds. Whether to measure the six themselves against the bands,
or teach the model speed and turn, is left open with the owner.

### The tool

The numbers above come from a prototype (kept outside the repository). **PR 1 commits it as
`tests/tools/sideships.mjs`** (listed in `CLAUDE.md`'s Commands): `node tests/tools/sideships.mjs ['<overrides>']
[parity|bands|perks|ships|rank6]` prints each ship's gain and parity, its bands at its rank in every territory with
the worst sector of each, every perk choice, and the six ships' bands; `tests/curve.test.js` stays the authority.

## 11. PR plan *(Ruling)*

1. **PR 1, full**: the side-only rule (§1), `SHARED_SHIPS` (§5), the dock and HUD (§6), saves (§7); the Shepherd with
   its trait, Hangar track, the simple pack (follow your fire, come home, losses, rebuild), the module's drone folded
   in, its look and perf budget; curvekit's `ship` option and the pack term, `PACK_LANDS` and `PACK_UP` measured, its
   band and parity tests; `tests/tools/sideships.mjs`.
2. **PR 2, full**: the Shepherd's perks, the pack's ladder to a wingman's mind (Finish the job or Picket; Guard or
   Hunt; Wingman's mind or Pack tactics), each in the model with its lift measured, every choice held to the bands.
3. **PR 3, full**: the Ironclad: trait, Mounts track, turrets, the automatic broadside, perks, look, perf; the turret
   and broadside terms, `TURRET_LANDS`, `VOLLEY_CATCHES` and `VOLLEY_WAIT` measured; its band and parity tests.

## For the owner

- **Measuring the six existing ships** (§10, Parity): the model rates the Gunship and the Mattock far stronger than the
  bands allow because it cannot see their slowness. Whether to measure them, or teach the model speed and turn, is
  still open.
- **Nobody else flies them for now** (§5), and **no Bloom ship** until it is specced.

## Built

### PR 1: the side-only rule and the Shepherd (2026-12-23)

Built as §11 lists for PR 1: the rule (§1) and saves (§7); `SHARED_SHIPS` (§5); the dock, sheet and HUD (§6); the
Shepherd with its trait, Hangar track, simple pack (`src/sim/pack.js`, drawn by `src/render/pack.js`), the module's
drone folded in, and its look (§4); the harness's `ship` option, pack term, band and parity tests, and
`tests/tools/sideships.mjs` (§10). No perks (PR 2), no Ironclad (PR 3). No key; prices as written.

**What had moved since 7 December, and how it was read**

- **Quality** (§8 names Low, Medium and High): the game has Low and High. Low draws the drones' bodies; High their
  glows and short trails. At most three draw calls; the number of drones never changes.
- **The dock** (§6) is now a Shop, a Loadout page with the ship in its bay, Encounters and War. The Shepherd's card is
  in the Shop under your side and under Ships; the Loadout page shows its sheet. The six ships' stat bars and fleet
  averages are unchanged.
- **Wingmen, calls for help, trust, calling home, squadron duels**: the drones are not in the wing, so none of these
  counts them, and they have no voices. Their hits are your hits: one on a mate's attacker answers the call for help,
  and the trust it earns, as your own shot would.
- **A rival who calls you out one on one, or asks for quarter** (rival flights): the pack attacks nothing while you
  are one on one, nor a ship that is yours to answer, and a drone bolt already flying does not hurt it. It comes home
  to circle. Your own guns settle it either way, by your choice.
- **Fleet battles**: a drone's bolt is your shot, so it does half to a capital's parts as yours does.
- **Cloak**: firing ends your cloak, so "hold fire cloaked" seldom arises.
- **Flames, speed, colours**: the engines take flames by their size; the drones fly at 1.4 times your top speed, or
  your own speed when you go faster; the hull is ivory with azure stripes, the Compact's medium colours.

**Where the build departs from the design**

- **A drone's damage is 1.1, not 5.5** (times the Hangar track). A drone leads its target with no hand's error and
  fires whichever way it faces, so in the sim at 5.5 the pack did 57 to 82 per cent of the damage that landed: a second
  squadron. At 1.1 it does about a quarter of it at good hands, the model's share (below). The model keeps 5.5, the
  share that lands (0.3) and the share of a sector the pack is out (0.85), because its gun lands every shot and the
  pack's term is its worth beside that gun (a drone bolt worth five of the game's, `PACK.worth`, so a change to
  the game's figure moves the bands). Sim figures for the pack: out 0.81 to 1.00 of the time in the waves; lands
  0.06 to 0.19 of its full fire in waves and squadron sectors, up to 0.31 in a duel.
- The drone's radius (0.55) is a constant of its own, not a role's entry in `ROLE_RADIUS`: it is not a ship.

**Measured** (`node tests/tools/sideships.mjs sim`, five seeds, scripted hands, both ships maxed, the Compact's
Wayfarer beside the Shepherd; seconds to clear, good hands; "pack" is its share of the bolt damage landed)

| Fight | Wayfarer | Shepherd | Pack | Taken a minute (W / S) |
|---|---|---|---|---|
| Waves, sector 4 / 8 / 12 | 324 / 377 / 448 | 301 / 311 / 340 | 28 / 29 / 26% | 164, 179, 141 / 217, 186, 163 |
| Squadron, three wingmen, 4 / 8 / 12 | 169 / 206 / 249 | 119 / 178 / 188 | 27 / 27 / 25% | 109, 101, 147 / 133, 84, 126 |
| Squadron, no wingmen, 4 / 8 / 12 | 204 / 493 / 403 | 242 / 336 / 287 | 30 / 26 / 26% | 96, 122, 161 / 120, 138, 182 |
| Boss, carrier / Dreadnought, 8 | 282 / 107 | 305 / 125 | 15 / 22% | 347, 312 / 449, 345 |
| Squadron duel, 8 | 92 | 62 | 41% | 268 / 199 |

At average hands the pack's share is 33 to 38% in waves and squadron sectors, 23 to 28% against a boss and 58% in a
duel. The unfinished runs (of five) count at the 600 s cap or, for a boss, at the time fought.

**Open with the owner**: in a squadron duel the pack lands 41% of the damage at good hands and 58% at average, more
than your own gun; and in the sim the Shepherd clears most waves and squadron sectors and duels sooner than the
Wayfarer (slower at bosses), though the model rates them even.

**Bands**: every band of `tests/curve.test.js` and `tests/squadbands.js` holds for the Shepherd at rank 3's lift with
no perks, unchanged. Parity: ×0.995 of the Compact's Wayfarer, as the design's table.

### PR 2: the Shepherd's perks (2026-12-23)

Built as §11 lists for PR 2: the six perks on the ship's `pack` record, chosen, saved and shown as every ship's are; the
pack's rules in `src/sim/pack.js` (`choose`), on the wing's own functions (`hunt`, `guardOf`, `shooterOf`); each perk in
the model, every choice held to the bands and to parity; `sideships.mjs sim --perks`. A Shepherd without perks flies as
before to the last bit (`simtrace`, below).

**The costs are far larger than §2's: the owner's to approve.** §2 cuts the drones' damage by 3 to 7% a perk. In the sim
a pack that keeps fighting while you do not fire lands 1.6 to 3.8 times as much beside your gun for the same
damage, so with §2's cuts a taught pack did 1.3 to 2.1 times what the plain one does. By §10's rule (the builder sets the
damage or the perk's cost so the landed figure stays the model's, and records it), and since the drones' damage without
perks is not to change, the costs were raised until a perk with its cost comes to about what §2 gave it. A taught pack is
out far more and hits far softer: at three perks a drone does 26 to 41% of its damage.

| Perk | §2 | Built | What it lands in the model, before the cost |
|---|---|---|---|
| Finish the job | rebuild 6 s | **−38%**, rebuild 6 s | ×1.74 |
| Picket | −3% | **−52%** | ×2.12 |
| Guard | −3% | **−28%** | ×1.35 |
| Hunt | −5% | **−26%** | ×1.39 |
| Wingman's mind | −7% | **−25%** | ×1.36 |
| Pack tactics | −5% | **−10%** | ×1.12 |

**Rulings**

- **Picket** fires for any drone with nothing of its own in reach: circling, on its way out or home, or broken off.
  Circling only would do nothing under Hunt or Wingman's mind. The enemy must be within 300 of you, as written.
- **The order without Wingman's mind**: your fire, then who shot you (Guard), then the last ship you fired at (Finish the
  job), then the nearest (Hunt). The pack picks as one, from its middle, each second, and at once when you open fire or
  let go. All go for the same ship.
- **Finish the job** ends when the ship dies or passes the leash, or when you cloak, land aboard or are one on one: the
  pack does not go back to it later.
- **Under Wingman's mind** the second tier still matters: Guard makes it a guardian's mind (who shot you first, or an
  enemy closing on you), Hunt a hunter's (your target nearer still), as those habits do for a mate. With Finish the job
  the last ship you fired at stays the hint. With nothing else about, your fire is an order again, as it always is on a
  ground target, which no wingman takes.
- **Pack tactics**: each drone picks round the ship the pack would go for, and every drone on an enemy counts it farther
  (`CROWD`, once a drone; the wing counts it once), or the six never part. Roam 500 to 1,000, though the leash still
  holds them to 700, and re-pick 0.4 to 1 s, as a wing's. A drone hit once (of the two it takes) breaks off for 4 s.
- **What it takes with no word from you** is what your own fire could hurt: not a shut, sealed, jammed or domed thing,
  nothing hidden in a storm, no ship that is yours to answer. An ace or a courier is left to you unless it shot you, or
  it comes within Picket's 300. A ship latched on your hull is shot at, as the wing does.
- **Raids**: a drone's hit is yours, so Picket can wake a capital's section, as the Ironclad's batteries can.
- `rate` and `hull` are not on the record: no perk changes them.

**Bands**: every band holds for all eight choices, none changed. The nearest: attrition 0.868 to 0.872 of its ceiling,
kill time 0.916 to 0.946, the step between sectors 0.997 (as with no perks). Parity with the Wayfarer (±3.5%): ×0.995 with
no perks, ×1.030 to ×1.034 with them. **There is almost no room above that.**

**Measured** (`node tests/tools/sideships.mjs sim --perks`, eight seeds, scripted hands, the ship maxed, beside the same
ship without perks; waves and squadron sectors 4, 8 and 12 together). "Lands" is the pack's damage beside your gun's
against the plain pack's; "model" what §2 comes to; "share" the pack's part of the damage (29% and 38% without perks);
"time" the fights' length together; good / average hands.

| Perks | Model | Lands | Share | Time |
|---|---|---|---|---|
| Finish | 1.06 | 0.89 / 1.08 | 27 / 40% | ×0.77 / 0.71 |
| Picket | 1.02 | 1.18 / 1.22 | 33 / 43% | ×0.49 / 0.52 |
| Finish, Guard, Mind | 1.05 | 1.02 / 1.05 | 30 / 39% | ×0.57 / 0.72 |
| Finish, Guard, Tactics | 1.07 | 0.95 / 1.03 | 28 / 39% | ×0.59 / 0.63 |
| Finish, Hunt, Mind | 1.11 | 1.16 / 1.15 | 32 / 41% | ×0.56 / 0.67 |
| Finish, Hunt, Tactics | 1.13 | 1.22 / 1.25 | 34 / 43% | ×0.49 / 0.55 |
| Picket, Guard, Mind | 1.01 | 0.94 / 0.95 | 28 / 37% | ×0.62 / 0.78 |
| Picket, Guard, Tactics | 1.04 | 0.95 / 1.00 | 28 / 38% | ×0.54 / 0.65 |
| Picket, Hunt, Mind | 1.07 | 0.97 / 1.05 | 29 / 39% | ×0.60 / 0.77 |
| Picket, Hunt, Tactics | 1.09 | 1.01 / 1.07 | 30 / 40% | ×0.50 / 0.58 |

- **Picket on its own is the one that stays over** (a fifth, until rank 2), with Finish, Hunt and Tactics (a tenth).
- **Fights end sooner than the model says**, in half to four fifths of the time: the pack kills the stragglers the scripted
  pilot chases. How much of that a real pilot sees is to be judged by playing.
- **Bosses** (carrier and Dreadnought, 8): a taught pack lands 1.2 to 1.8 times as much, its share 21 to 32% (18 and 21%
  without), in half to four fifths of the time. **Squadron duel**: 0.6 to 1.8 times, one fight, too few to say more.
- About as many drones are out with the perks as without, Pack tactics too: its breaking off shows, but saves few.

**Unchanged without perks**: `simtrace` against main, every scenario the same to the last bit, four of them a Shepherd's.

**Cost**: the pack's step 0.003 ms, taught 0.005 (limit 0.05).

**Seen** (`npm run shot -- shepherd-perks --gpu`): the mastery panel's toggles, the sheet's list, and each perk firing and
let go. The drones are small in stills; how they read in motion is for the owner's flight.

### PR 3: the Ironclad (2026-12-23)

Built as §11 lists for PR 3: the ship, its Mounts track and its price; the flank batteries in a module of their own
(`src/sim/batteries.js`, the world's only hook), their mounts the ship's own pivots; the six perks; the look (§4); the
two flank pips (§6); the turret and broadside terms, a band test for each perk choice and the parity test (§10). No new
key. Arcs, reach, traverse, reloads, ranges and price as written; what changed is below, the first of it the owner's to
approve.

**What had moved since 7 December, and how it was read**

- **Quality** (§8): Low and High. Low draws no turret muzzle flash.
- **The dock** (§6): the card is in the Shop under your side and under Ships; the Loadout page shows its sheet.
- **Honest targeting**: a turret or broadside takes only what can be hurt now and from where the ship is: not a shut,
  shielded, jammed or domed part, not a sealed boss hull, not a part facing away, nothing hidden in a storm or behind a
  body, a hull or solid ground, nothing latched on your own hull. A broadside cut short by a hold is over.
- **A rival who asks for quarter or calls you out one on one**: the batteries attack nothing while you are one on one,
  nor a ship that is yours to answer, and a slug or shell already flying does not hurt it.
- **Squadron duels**: a slug or shell is your hit.
- **Fleet battles**: your fire does half to a capital's parts, the batteries' with it.
- **Capital raids**: their hits are yours, so they can wake a section on their own.
- **Cloak and hangar**: nothing fires while you are cloaked, landing or arriving (the flanks still load), and a change of
  ship in a hangar starts the batteries afresh.
- **The Shift brake** and a siege lock change nothing for the turrets.

**Where the build departs from the design**

- **The batteries fire energy, not kinetic slugs and explosive shells** (§3 approved those: **this is the owner's to
  approve**). Kinetic is worth 0.64 of energy against a raid's fighters and 0.84 in the space before it, explosive 0.63
  and 0.77, so the step into the harder sector was taller than the bands allow, and no number of the ship's mended it
  (within the raid's 8% only with the batteries at a tenth of their damage or less). Both had to change: turrets alone
  left the raid step at 8.6%, shells alone at 11.0%. In the Hegemony's amber, one fat charge at a time with a low thud.
- **The ship**: turn **1**, not 0.8 (fights did not finish: below); hull **1.07**, not 1.1, and primary damage **0.76**,
  not 0.75 (the two figures left over once the kind changed: a kill time of 2.01 against 2 and one perk choice 3.7%
  from the side's best ship against 3.5%). Speed and boost stay 0.85.
- **A turret fires one charge a second of 15, not 1.5 of 16, at 600, and a shell does 28, not 45** (times Mounts and
  perks), in a cone of 7° and 12°. The design gave turrets no aim error; a turret leads its target with no hand's error,
  and at the design's figures the batteries did more than your gun in places. The model keeps the same damage a second
  and, within a point, the same shell (`BATTERIES.worth` 1.6 on the game's) as the pack's term does.
- **The hull is lit**: its graphite gives off its paint up to a floor and is painted, not metal, as a ground target's is
  (`lifted`), so it reads in shade.
- **A charge's life comes from the turrets' reach** (1.3 s), not the gun's bolt life, and a charge a mirror plate turns
  back is drawn in the enemy's colour.
- **The model's three terms were left as designed**: the build holds the batteries' *share* of the damage near the
  model's quarter instead, since the hands land little of their own gun. In the sim's waves slugs land 1 to 4 per cent
  of their full fire (`lands` 0.3) and a shell 7 to 17 per cent of its damage (`catches` 0.5).
- **A shell is a flak shell** (it bursts beside the first enemy it passes): a plain lobbed shell flies over ships.
- The model's armed cost no longer takes your gun's losses off the pack's figure (what fires by itself lands whatever
  your hand does); no parity figure of the Shepherd's moved by it, and one band figure by 0.001 (`back`, 0.945 to 0.944,
  away from its limit).

**Bands**: every band holds, none changed. The five that failed with kinetic fire, and what they are now (no perks,
rank 3, maxed):

| Figure (limit) | Was | Now | Hegemony's Wayfarer |
|---|---|---|---|
| Step from the Compact's space into its capital raid, sector 8 (8%) | 12.6% | 7.3% | 7.4% |
| Step from a border into an intercept, worst (23%) | 25.5% | 21.6% | 21.9% |
| Intercept in open space, kill time, sector 15 (2.2; 2 to sector 12) | 2.30 | 2.17 (1.99 at 12) | 2.18 (2.00 at 12) |
| Step from your space into a defence, sector 7 (8%) | just over 8.0% | just under 8.0% | just under 8.0% |
| Step over a fleet battle into a defence, 3 wingmen (23%) | 24.7% | 21.9% | 22.0% |

Parity with the Nightjar (±3.5%): ×1.005 with no perks, ×1.002 to ×1.032 with them.

**Measured** (`node tests/tools/sideships.mjs sim --ship ironclad` and `--ship shepherd`, scripted hands, both ships of
each pair geared to the hands; 8 seeds at good hands, 5 at average and weak; before the Arc caster's merge)

Share of the damage that fires by itself (of the bolts and broadside shells that land; your missiles are not counted),
per cent, good / average / weak hands:

| Fight | Ironclad | Shepherd |
|---|---|---|
| Waves, sector 4 | 18 / 23 / 29 | 31 / 37 / 58 |
| Waves, sector 8 | 22 / 24 / 43 | 30 / 34 / 53 |
| Waves, sector 12 | 29 / 24 / 46 | 28 / 37 / 60 |
| Squadron, three wingmen, 4 | 13 / 15 / 35 | 31 / 33 / 49 |
| Squadron, three wingmen, 8 | 20 / 26 / 35 | 29 / 36 / 47 |
| Squadron, three wingmen, 12 | 18 / 22 / 34 | 28 / 36 / 47 |
| Squadron, no wingmen, 4 | 19 / 22 / 32 | 33 / 38 / 54 |
| Squadron, no wingmen, 8 | 26 / 34 / 40 | 28 / 38 / 67 |
| Squadron, no wingmen, 12 | 29 / 24 / 48 | 30 / 36 / 56 |
| Boss, carrier, 8 | 25 / 25 / 43 | 14 / 17 / 31 |
| Boss, Dreadnought, 8 | 37 / 35 / 43 | 22 / 27 / 35 |
| Squadron duel, 8 | 23 / 28 / 41 | 55 / 59 / 75 |

Median seconds to clear (a boss: from its arrival) and, in brackets, the seeds of 8 that cleared in 25 minutes, good
hands:

| Fight | Hegemony Wayfarer | Ironclad | Compact Wayfarer | Shepherd |
|---|---|---|---|---|
| Waves, 4 | 383 (8) | 142 (8) | 321 (7) | 152 (8) |
| Waves, 8 | 495 (7) | 195 (7) | 429 (8) | 202 (8) |
| Waves, 12 | 705 (7) | 272 (7) | 993 (6) | 369 (8) |
| Squadron, three wingmen, 4 | 136 (8) | 138 (8) | 167 (8) | 112 (8) |
| Squadron, three wingmen, 8 | 231 (7) | 177 (7) | 220 (8) | 176 (8) |
| Squadron, three wingmen, 12 | 234 (8) | 193 (8) | 236 (8) | 180 (8) |
| Squadron, no wingmen, 4 | 224 (8) | 234 (7) | 196 (8) | 187 (8) |
| Squadron, no wingmen, 8 | 710 (5) | 252 (8) | 579 (7) | 294 (7) |
| Squadron, no wingmen, 12 | 593 (6) | 298 (6) | 458 (7) | 260 (8) |
| Boss, carrier | 350 (7) | 140 (7) | 473 (8) | 508 (7) |
| Boss, Dreadnought | 130 (7) | 89 (7) | 123 (8) | 129 (8) |
| Squadron duel | 104 (8) | 98 (7) | 270 (8) | 152 (8) |

**Turn**: at 0.8 the scripted pilot circled a minelayer or barbshell it could not bring its nose onto. Waves, sectors 4,
8 and 12, seeds of 8 cleared: at 0.9, 7, 6 and 4; at 1.0, 8, 7 and 7 (the Wayfarer 8, 7 and 7); at 1.1, 8, 8 and 8.

**The Ironclad clears faster than the Wayfarer in several fights**, in the waves about two and a half times: its own gun
lands less, but the batteries finish the stragglers the scripted pilot cannot line up (the Shepherd does the same).

**Cost**: the batteries' step, four turrets, about 0.003 ms (limit 0.05); `npm run gpuframe`, the `turrets` scene (four
turrets and both broadsides): 5.3 ms a frame on High (budget 12), 0.9 on Low, against 5.2 and 1.0 for `space` in the
same run; `npm run bench` flies the Wayfarer, and no figure of it is the batteries'.

**Seen** (`npm run shot -- ironclad --gpu`): the muzzles are dark until their flank is loaded. The hull reads from the
side and front, pale grey in full warm light; from the chase view the engines' flames (sized by the ship's radius, the largest of your ships) wash its
stern warm and pale.
