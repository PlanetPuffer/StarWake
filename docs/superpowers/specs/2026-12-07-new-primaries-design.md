# New primaries: the Arc caster, the Needle gun, the Ricochet gun, and the Flak cannon retuned

Builds on `src/sim/arsenal.js` (ITEMS, statsFor, COUNTS), `src/sim/guns.js` (createPrimary, primaryShot, KIND),
`src/sim/projectiles.js` (the bolt pool), `src/sim/world.js` (firePrimary, aimAtTarget, collideBolts, foesFor,
domeStop, hitObstacle, groundHit), `src/sim/broadphase.js` (shotChunks, eachMet), `src/sim/reflect.js` (the pattern a
bounce reuses), `src/sim/kits.js` (ALLY_KIT), `src/sim/progress.js` (PRICES), `src/ui/loadout.js` (SHOWN),
`src/render/effects.js` (LOOKS, MUZZLE), `src/audio/audio.js`, `src/main.js`, and the harness (`tests/curvekit.js`
pilot and armedCost, `tests/curve.test.js`, `tests/squadbands.js`). The acid sprayer's build is the worked example
(`2026-11-26-creature-expansion-design.md`, "Built: PR 5").

## Intent (the owner's, 2026-12-07)

- Every pilot today has three primaries in common (Pulse blasters, Scatter gun, Rail driver) and one more per side at
  rank 2 (Beam carbine, Mass driver, Acid sprayer). Add three more for everyone, bought in the Shop with five levels
  like the others:
  1. **Arc caster** (energy): a short bolt that leaps to 2–4 nearby enemies. No lead needed, weak per hit, made for
     swarms.
  2. **Needle gun** (kinetic): darts that curve a little toward whatever is under the cursor. Forgiving aim, lower
     damage.
  3. **Ricochet gun** (kinetic): slugs that bounce off what they hit (a ship, an asteroid, the ground) into a second
     target nearby. The owner asked whether the physics is hard or costs frame rate: it is cheap (§3, "Cost").
- **The Flak cannon retuned** (approved): fewer, bigger bursts so it stops feeling like a third gun. About 2–3 shells,
  a wider, harder blast, 3–4 s to get each one back, and about the same total damage over a fight.
- Rejected by the owner, not proposed here: a rocket repeater, an ion repeater, a burst or flak-like explosive primary.

## 0. What every new primary shares (rulings)

- **Who can buy them: anyone, with no rank.** They are common items like the scatter gun and the rail driver: no
  `side`, no `rank`. Sold from the start to every pilot, unaligned or flying for any side, under the dock Shop's
  "Primaries" (`hangar.js` lists `commonIds(PRIMARY_IDS)`, so they appear there with no UI change). Their levels cost
  what every item's do (`PRICES.level`).
- **Prices** (`PRICES.unlock`), between the scatter gun (500) and the rail driver (700), below the side primaries
  (800): **Needle gun 500, Arc caster 600, Ricochet gun 650.**
- **Catalogue order:** after the rail driver and before the side primaries, so `PRIMARY_IDS` is `pulse, scatter, rail,
  arccaster, needlegun, ricochet, beamcarbine, massdriver, acidsprayer`. The Shop and the Loadout show them in that
  order. Ids: `arccaster`, `needlegun`, `ricochet` (`needles` is the Compact's Call Needles).
- **Nothing else carries them (the default, kept).** No enemy, elite, ace, named pilot, wingman, squadron mate or
  boss ever flies one. `kits.js` `ALLY_KIT.primary` becomes an explicit list, `['pulse', 'scatter', 'rail']` (the roster
  primaries a wingman may fly), instead of `commonIds(PRIMARY_IDS)`, so an elite wingman's and a mate's `rng.pick`
  still chooses from the same three: every seeded kit draw stays as it is. The kit rows (`KITS`) are unchanged.
  `tests/allyelites.test.js`'s "ALLY_KIT is every common primary" becomes "ALLY_KIT is the three roster primaries, and
  none of the new ones".
- **They go through the player's own gun path.** Each is a primary in `guns.js` (`KIND` names its projectile look),
  fires from `firePrimary` into the bolt pool (`projectiles.js`) and is hit-tested by `collideBolts` and the shot broad
  phase (`eachMet`) exactly as every bolt is. Overdrive, the Overcharge cell, Siege lock and the gun tracks apply
  through `primaryShot` as for any gun (the range track lengthens the shot's life; it does not lengthen a leap's or a
  bounce's reach). Beam surge adds pierce to the Arc caster's bolt (an energy shot); it does nothing to the kinetic two.
- **A mirror plate turns them back** as it turns any of your unguided shots (`reflect.js`: bolts, pellets, slugs; these
  are pool bolts too). A turned shot does nothing of its own after: no leaps, no homing, no bounce (`reflectBolt`
  clears a dart's target and a slug's bounces).
- **Counts:** `leaps` and `bounces` join `arsenal.js` COUNTS, so they round to whole numbers between levels.
- **Matchups** (`matchups.js`, no table change): the Arc caster is energy (strong vs shields ×1.5 and light ships
  ×1.25); the Needle gun and the Ricochet gun are kinetic (strong vs armour ×1.25 and creatures ×1.5, weak vs shields
  ×0.75). `WEAPON_KINDS` is unchanged (both kinds are already dealt); the dock's kind lists and the Encounters'
  weakness lines name them where they list weapons by kind.

## 1. Arc caster (`arccaster`, energy)

### The numbers

| | Level 1 | Level 5 |
|---|---|---|
| `rate` (bolts a second) | 6 | 8 |
| `damage` (the first strike) | 8 | 13.5 |
| `leaps` (more ships after the first) | 2 | 4 |
| `leap` (reach from the ship struck to the next) | 120 | 160 |
| Base: `speed` 4000, `range` 350, `falloff` 0.75 (each leap deals this share of the one before) | | |

Damage a second on one ship: 48 at level 1, 108 at level 5 (the pulse blasters' 80 and 192). With every leap landing,
a bolt deals 1 + 0.75 + 0.56 = 2.3 times its strike at level 1 and 3.05 times at level 5.

### How it works

- One bolt a pull from the wings in turn (`nextMuzzle`, as the pulse blasters), projectile kind `arc`, at 4000 out to
  350: it reaches its target in under a tenth of a second, so it needs no lead (the beam carbine's way). Short reach:
  under the pulse blasters' 462.
- **On the first ship it hurts** (in `collideBolts`, after `hurt`), the bolt leaps: to the nearest live, targetable
  foe of yours (`foesFor('player')`, ships only: no structure, rock, missile or mine) within `leap` of the ship just
  struck that this bolt has not struck (`b.hits`), then from that ship to the next, up to `leaps` times. Leap `k`
  deals `damage × falloff^k`, energy, as your hit (`hurt`, credit yours). A leap never crosses a standing dome
  (`domeStop` on the leap's segment); it ignores rocks. The leaps resolve at once, in the step of the hit. The bolt is
  then spent (its pierce 1), unless Beam surge pierced it on: it flies on, but only its first ship's chain leaps.
- **The nearest-foe search** is a new pure helper in `broadphase.js`, `nearestFoe(foes, at, reach, skip)`, over
  `foesFor`'s `{ before, ships, chunks, takes, after }` with the chunk spheres skipping whole chunks out of reach. The
  nearest by distance; a tie goes to the earlier in foesOf's order. `eachMet` is untouched.

### Determinism

No draw: the bolt's path is the aim's, and every leap is the nearest by an exact rule with ties broken by list order.
The look's jitter (below) is the view's own, from a hash of the bolt's slot serial and the leap's index; the sim never
sees it.

### Look and sound

- The bolt: a short, very bright electric-violet spark (`LOOKS.arc`, a beamlet-like streak in 0xc8a0ff), with a
  violet muzzle flash (`MUZZLE.arccaster`).
- Each leap: a new event `arc` `{ from, to }`, drawn as a jagged three-kink line between the two ships for 0.08 s from
  a small pool of line segments in the ordnance view (reused, never built per leap), and a spark at the far end.
- Sound: a dry crackling zap per bolt (`audio.arc`, a short noise burst through a band-pass with a fast flutter); the
  leaps add one quieter crackle a step at most, however many there were.

### Matchup

Energy: strong against shields and light ships, plain on armour, creatures and structures. Its targets are swarms:
darts, skimmers, needlefin shoals, a shield drone's flock. Weak against a lone heavy: a gunboat alone takes only the
strike, about half the pulse blasters' damage a second.

### Loadout and Shop

- Loadout rows (`SHOWN.arccaster`): Fire rate (/s), Damage, Leaps, Leap reach, Each leap (percent, 75%), Range.
- Shop blurb: "A short arc of lightning that strikes the instant it fires, then leaps on to the enemies nearest the one
  it hit, weaker with each leap. Little against one ship; made for swarms."

### Cost

The bolt is one pool projectile (at 8 a second and under 0.1 s of flight, about one alive at a time). A hit adds at
most four nearest-foe searches: 32 a second at the top rate, each a pass over the enemies with the chunk spheres
skipping most (a fleet battle's hundred ships are about thirteen chunks). No allocation in the sim: the leaps' points
are module-level vectors, and the `arc` events clone two points as every event does.

## 2. Needle gun (`needlegun`, kinetic)

### The numbers

| | Level 1 | Level 5 |
|---|---|---|
| `rate` (darts a second) | 12 | 16 |
| `damage` (a dart) | 6.9 | 12.4 |
| `turn` (how fast a dart curves, radians a second) | 0.6 | 0.9 |
| Base: `speed` 480, `range` 420, `seekCone` 25 (degrees: it curves only toward a target this near its heading) | | |

Damage a second: 82.8 at level 1, 198.4 at level 5 (the pulse blasters' 80 and 192). A dart hits for about
three-quarters of a pulse bolt.

### How it works

- Darts from the wings in turn, projectile kind `needle`, aimed as every bolt is (`aimPlayerBolt`, the lead and the aim
  assist). Each dart **remembers the target the aim had when it fired** (`player.target`, the ship nearest the cursor
  inside the targeting cone, as `aimAtTarget` picks it): the pool slot gains `target`, `targetId` and `turn`.
- In the pool's step, a dart with a target that is the same live, targetable ship (`targetable`, the id checked as the
  ordnance pool's missiles check it) and lies within `seekCone` of its heading turns its velocity toward the target's
  position by at most `turn × dt`, at its own speed (`ordnance.js turnFor`'s rotation, moved to a shared pure helper).
  Lost (dead, hidden, recycled) or outside the cone, it flies on straight and never turns again. With no target when
  fired, it flies straight. "Slightly": over its 0.875 s of flight a dart can bend at most 30° at level 1 and 45° at
  level 5, and only toward a ship already near its line.
- Everything else is a bolt's: one ship a dart, hit-tested by the existing broad phase.

### Determinism

No draw. The target is the aim's (itself deterministic), and the turn is exact arithmetic on positions each step.

### Look and sound

- Thin bright silver darts (`LOOKS.needle`, a short needle shape about 0.5 × 0.5 × 8, in 0xf0f0f8 with a faint
  mint tint), a small white muzzle flash (`MUZZLE.needlegun`).
- Sound: a fast, light, high tick per dart (`audio.needle`), softer than the pulse blasters.

### Matchup

Kinetic: strong against armour and creatures, weak against shields. Good for a pilot who wants hits to land on fast,
weaving things (a needlefin, a dart, a strafer's run); poor into Compact shields.

### Loadout and Shop

- Loadout rows (`SHOWN.needlegun`): Fire rate, Damage per dart, Homing (degrees a second, from `turn`), Range.
- Shop blurb: "A fast stream of light darts that curve a little toward the enemy under your sights, so a near miss
  still lands. Each dart hits lightly."

### Cost

Sixteen darts a second for 0.875 s: about fourteen alive at once (the pool holds 400). A dart's steering is a few
multiplies and one angle a step; nothing is allocated.

## 3. Ricochet gun (`ricochet`, kinetic)

### The numbers

| | Level 1 | Level 5 |
|---|---|---|
| `rate` (slugs a second) | 2.4 | 3 |
| `damage` (the first hit) | 25.5 | 45 |
| `bounces` | 1 | 2 |
| Base: `speed` 900, `range` 800, `bounceReach` 260, `bounceCone` 60 (degrees), `bounceShare` 0.7, `bounceLife` 0.4 (s) | | |

Damage a second on one ship: 61 at level 1, 135 at level 5. With every bounce landing a slug deals 1.7 times its hit at
level 1 and 2.19 times at level 5.

### How it works

- One heavy slug a pull, projectile kind `ricochet`, at 900 out to 800.
- **On a ship** (in `collideBolts`, after `hurt`), with a bounce left, the slug glances off: the reflection of its
  velocity about the surface normal at the hit point (the normal from the ship's middle to the point,
  `r = v − 2(v·n)n`). From the hit point it re-aims at the **nearest foe of yours within `bounceReach` whose direction
  lies within `bounceCone` of the reflection** and that this slug has not hit (`b.hits`), at that foe's lead point at
  the slug's speed (`leadTarget`, else its position). With none, it flies on along the reflection. Either way:
  its damage times `bounceShare`, one ship left to hit (pierce 1), `bounceLife` seconds to fly, one bounce fewer. It
  is the same pool slot re-aimed, as a mirror plate's `reflectBolt` re-aims one: no new projectile.
- **Off a rock or the ground:** where today a bolt is spent on an asteroid, hulk, prop, flung debris or the terrain,
  a ricochet slug with a bounce left bounces instead: the rock takes its hit as today (`hitObstacle`), and the slug
  re-aims as above, the normal being the rock's (from its middle) or the ground's (`terrain.normalAt`). A bounce off
  a rock or the ground spends a bounce and takes the share too.
- **Where it stops, as any bolt:** a body (a planet or a star), a standing dome, a capital's hull (its exposed core
  struck as today), an enemy missile or mine it shoots down, a ringfort's ring, or its last bounce spent.
- **The owner's question, answered:** the physics is not hard. There is no physics engine and no new collision shape:
  a bounce is one mirror formula and one choice of target, then the slug is an ordinary bolt again, met by the hit
  tests that already run for every bolt.

### Cost (per frame)

- **In flight: nothing new.** A slug is one pool bolt, tested by the obstacle grid and the shot broad phase like every
  bolt.
- **A bounce:** one reflection (a handful of multiplies) and one nearest-foe search inside a cone (§1's helper, with a
  cone test): at most 3 slugs × 2 bounces = 6 searches a second, each a pass over the enemies with the chunk spheres
  skipping most; in a fleet battle about 600 distance checks a second, against the thousands of segment tests the
  broad phase already makes every step. No allocation (the slot is reused; module-level vectors).

### Determinism

No draw. Unlike a mirror plate's return (which strays by `reflectRng`), a bounce is exact geometry and an exact
choice (the nearest in the cone, a tie to the earlier in foesOf's order). It resolves in the step of the hit and the
slug flies on from the next step, so nothing recurses within a step.

### Look and sound

- A chunky copper slug (`LOOKS.ricochet`, the slug shape shorter and rounder, 0xff9a60), a copper muzzle flash
  (`MUZZLE.ricochet`).
- A bounce: a new event `ricochet` `{ pos }`, a burst of sparks there (`effects.sparks`) and the classic falling
  whine (`audio.ricochet`, a pitch-swept tone, one a step at most).
- Firing: a heavy, short crack (`audio.ricochetFire`), lighter than the rail driver's.

### Matchup

Kinetic: strong against armour and creatures, weak against shields. Best in a scattered fight of armoured ships, in an
asteroid field or low over the ground (it can be banked off rock into a target behind it).

### Loadout and Shop

- Loadout rows (`SHOWN.ricochet`): Fire rate, Damage, Bounces, Bounce damage (percent, 70%), Bounce reach, Range.
- Shop blurb: "Heavy slugs that glance off what they hit (a ship, a rock or the ground) and fly on into another
  enemy nearby, at less of their weight."

## 4. The Flak cannon retuned (`flak`, a secondary)

### The numbers

| | Level 1 now | Level 1 | Level 5 now | Level 5 |
|---|---|---|---|---|
| `damage` (a shell) | 30 | 48 | 55 | 110 |
| `charges` (shells) | 4 | 2 | 6 | 3 |
| `recharge` (s each) | 2.5 | 4 | 1.5 | 3 |
| `blast` (base) | 30 | 42 | | |
| `fuse` (base) | 12 | 15 | | |
| `speed` 260, `range` 400 (base) | | unchanged | | |

- **The same damage over a fight on each ship caught:** a shell a recharge is 12 a second at level 1 and 36.7 at
  level 5, as now (within 6% at levels 2–4, where damage and recharge interpolate apart). A full volley is 96 at
  level 1 (now 120) and 330 at level 5 (as now).
- **Wider and harder:** each shell 1.6–2 times as heavy, a blast 1.4 times as wide (about twice the area), and a
  slightly longer proximity fuse so a wide shell bursts a little sooner beside what it passes. The ruling on "total
  damage the same": the same on each ship caught; the wider blast catching more of a pack is the gain the change is
  for (flak is the pack weapon).
- The burst's flash, ring and sound already scale with `blast` (the `burst` event's radius), so the look follows.
- Blurb: "A heavy shell that bursts beside the first enemy it passes, in a wide blast that hurts all inside. Few
  shells, slow to come back: save them for a pack." Its Loadout rows are unchanged (Damage, Burst radius, Charges,
  Recharge).

### Who else fires it

Elites (a dart's, a strafer's, a gunboat's, a minelayer's kit), aces, named pilots and elite wingmen and mates carry the
flak cannon through the item's numbers (`kitSecondaryStats`, `KIT_SCALE.flak` 0.5). They get the retune too: the same
damage a second on you, in fewer, bigger shells. `tests/elitewaves.test.js`'s and `tests/pilotbudget.test.js`'s
budgets must hold; if the wider blast pushes either over, lower `KIT_SCALE.flak` until it holds (the builder's number,
recorded). A ship's extra secondary charge (a perk or trait) is now worth more on the flak (one more of two or three
instead of four or six): accepted. The ground flak guns and a ringfort's core cannon (`CORE_FLAK`) have their own
numbers and do not change. Seeds whose fights have an elite firing flak replay differently; that is accepted (no plan
changes: kits are drawn as before).

## 5. The harness

### How a primary is costed today

`tests/curvekit.js` `pilot` takes a primary at its damage a second (`primaryShot`: damage × pellets ÷ period, through
the ship's gun and its side's lean), every shot taken as landing. The bands are held for the curve's own pilot (the
pulse blasters) for every pilot in every kind of sector it meets, and for each side's gear (`GEAR_FITS`) flying for that
side. **The scatter gun and the rail driver are held to no band**: only to the refit parity (each side's refit gain on
its own weapons within 5%). That was a ruling of the sides' PR 1, still open with the owner (`docs/backlog.md`, "Sides,
PR 1": "hold it on every primary or state it for the pulse only").

### What the new ones add to the model (rulings)

- **The Arc caster's leaps:** each leap finds a ship `CHAIN_FINDS` = 0.6 of the time, a leap needing the one before
  it. Its damage a second is the strike's times `Σ (CHAIN_FINDS × falloff)^k` for k = 0 to `leaps`: 1.652 at level 1,
  1.785 at level 5.
- **The Ricochet gun's bounces:** each bounce finds a ship `BOUNCE_FINDS` = 0.5 of the time (a cone, so less than a
  leap's sphere), at `bounceShare` per bounce: 1.35 at level 1, 1.473 at level 5. Bounces off rock and ground are not
  counted (the model has no rocks).
- **The Needle gun's homing:** not modelled. The model takes every gun's shots as landing, so the darts' forgiveness
  earns nothing there; its damage a second is its whole worth.
- `pilot` multiplies its `dps` by the primary's follow-on factor (1 for every other gun). `CHAIN_FINDS` and
  `BOUNCE_FINDS` are the model's assumptions, as `CATCHES.sporepod` is, not measurements: each PR's sim test checks
  that a chain and a bounce land in a seeded pack and never on a lone ship, records the measured share of leaps and
  bounces landing as a diagnostic, and adds a backlog line.

### The bands (rulings)

Measured with the numbers above (the model at sector 12 and to 15, against the reference, at rank 0, in every
territory and squadron kind curve.test.js holds for each pilot; band figures as shares of their band, 1 the band):

| Pilot | Arc caster | Needle gun | Ricochet gun |
|---|---|---|---|
| Unaligned | holds: worst kill time 0.991, gunned 0.947 | holds: kill time 0.990, gunned 0.908 | holds: kill time 0.989, gunned 0.906 |
| Compact | holds: kill time 0.990, gunned 0.912 | gunned 0.807 (floor 0.9) | gunned 0.805 |
| Hegemony | holds: kill time 0.940, gunned 0.972 | holds: attrition 0.999, gunned 0.920 | holds: attrition 0.997, gunned 0.919 |
| Bloom | holds: attrition 0.994, gunned 0.956 | attrition 1.173 in Compact space | attrition 1.171 in Compact space |

- **The Arc caster holds every band for every pilot in every territory.** It is energy, the pulse blasters' kind, and
  costs the model what they do (a gain of ×1.004 for every pilot). It must: the pulse blasters sit near two bands at
  once (the Bloom's ceiling in Hegemony space at 0.998, the Compact's gunned floor at 0.916), so an energy primary that
  holds both is within about a percent of their damage a second as the model counts it.
- **No kinetic primary holds every band for every pilot, with any numbers.** Measured: one kinetic gun cannot hold both
  the Bloom's ceiling in Compact space (kinetic into shields, ×0.75, and a Bloom pilot's waves bring no creatures to
  be strong on) and the Compact's gunned floor against the Hegemony and the Bloom (kinetic on armour ×1.25 and
  creatures ×1.5). Raising the damage to hold the Bloom's ceiling flattens the Compact's floor further, and the other
  way round. The scatter gun and the rail driver are outside the same bands today (the Compact's gunned floor 0.741 on
  the scatter; the Bloom's Compact-space ceiling 1.078 and 1.293 on the two).
- **So the ruling for the kinetic two:**
  - **Every band, in every territory, for the unaligned pilot and the Hegemony** (the side whose refit leans kinetic),
    as side gear is held for its side. Measured above: both hold, with the Hegemony's squadron defence against the
    Compact the tightest ceiling (0.996–0.999 with rookie mates) and the unaligned gunned floor the tightest floor
    (0.906–0.908).
  - **For the Compact and the Bloom, never further outside a band than the common kinetic guns already sold:** in
    every territory, each band figure between the scatter gun's and the rail driver's for that pilot (no ceiling above
    the worse of the two, no floor below the lower). The new guns' damage a second sits between those two guns' (216
    and 180 at level 5), so this holds by construction; the test keeps it so. This is not a band loosened: these
    pilots on these kinds were never held to the bands. It is flagged for the owner below.
- **Expect it tight.** The kinetic window is narrow: level 5's damage a second as the model counts it between about
  197.5 and 200 (with level 1 about 0.42 of it). At 195.8 the Hegemony's ceiling breaks (1.012); at 201.6 the
  unaligned floor does (0.893). The arc's is about −0.2% to +1.3% around the pulse blasters'. The builder tunes within
  these windows (rate and damage; the leaps, bounces and shares are the design's) with the tool below.

### Parity (rulings)

- **The refits' parity** (curve.test.js, "neither side's refit is worth more…"): the lists grow. The Compact on its
  energy primaries (pulse, arc caster), the Hegemony on its kinetic ones (scatter, rail, needle gun, ricochet gun),
  each within 5% of the Compact's on the pulse; the Bloom's on all six common primaries, each within 5% of it. A
  refit's gain depends only on the gun's kind, so these hold by construction (measured: Compact ×1.116 on energy,
  Hegemony ×1.097 and Bloom ×1.088 on kinetic, Bloom ×1.081 on energy).
- **The sides' gear parity, as for common gear:** each side on the new primary its refit leans to, as a gain over the
  pulse blasters in sector 12, within 5% of the other side's: the Compact on the arc caster (×1.004) against the
  Hegemony on the needle gun (×1.028) and on the ricochet gun (×1.030). The Bloom has no kind it leans to: its gain on
  the arc caster within 5% of the Compact's (×1.004 each).
- **Worth something, never a must-buy:** each new primary's gain over the pulse blasters, for each pilot held to every
  band, between ×0.95 and ×1.05 (the side primaries sit at ×0.99–1.01).

### Where it lives

- `tests/curvekit.js`: `PRIMARY_FITS`, the new primaries held to every band, by pilot (`unaligned`: all three;
  `compact` and `bloom`: the arc caster; `hegemony`: all three), and `PRIMARY_ENVELOPE`, those held between the
  scatter gun and the rail driver (`compact` and `bloom`: the needle gun and the ricochet gun). `CHAIN_FINDS`,
  `BOUNCE_FINDS` and the follow-on factor in `pilot`.
- `tests/curve.test.js`: a band test per pilot and primary in `PRIMARY_FITS` in every territory (as the `GEAR_FITS`
  loop, at rank 0, the rank that sells them), the envelope test, the parity tests above, and a model test (the
  factors, a needle gun costed as its raw damage a second).
- `tests/squadbands.js` `flightsOf`: each side's `PRIMARY_FITS` at rank 0 beside its gear, so the squadron sectors with
  mates flying hold them too (the Hegemony's tightest ceiling is here). About three more flights a side's squadron
  test; say the suite's time in the PR.
- `tests/tools/primaries.mjs` (PR 1 commits it, modelled on `bloomgear.mjs`, and lists it in CLAUDE.md's Commands):
  each new primary for each pilot, its worst figure on each band over every territory and where, its gain over the
  pulse blasters, and the envelope check, with item numbers overridable in memory. A prototype was used to write this
  spec.
- Escorts, intercepts, defends, capital raids and fleet battles stay measured on the pulse blasters only, as side gear
  is.

## 6. Tests each PR adds (beyond the harness)

- `tests/arsenal.test.js`: the item's numbers at levels 1 and 5 pinned, `PRIMARY_IDS`' order, the new COUNTS.
- `tests/primariessim.test.js` (new, shared by the three PRs), in the sim with seeded arenas:
  - Needle gun: a dart fired off a target's line curves onto it and hits; one fired with no target, or at a target
    outside `seekCone`, flies straight; a dart whose target dies flies on straight; its turn never exceeds `turn × dt`.
  - Arc caster: in a pack, a bolt strikes one ship and leaps to the nearest within reach, up to `leaps`, each at
    `falloff` of the one before; never the same ship twice; never through a dome; a lone ship takes the strike only.
  - Ricochet gun: a slug hitting a ship bounces into a second within the cone at `bounceShare`; with none in the cone
    it flies along the reflection; it bounces off a rock and off the ground; it stops at a dome and on its last
    bounce; it never hits a ship twice.
  - Each: two runs of one seed give the same events; nothing on your side is hurt; a mirror plate turns it back
    with no leaps, homing or bounce.
- `tests/allyelites.test.js` and `tests/kits.test.js`: no kit, ally or enemy, ever carries a new primary.
- `tests/loadout.test.js` / the dock tests: its Loadout rows; the Shop card and price; an unaligned pilot can buy it.
- `tests/weapons.test.js`, `tests/arsenal.test.js`: the flak's new numbers (PR 1).
- The perf tests (`tests/*perf.test.js`) green in each PR; each PR states its per-frame cost (above) in its body.

## 7. PR plan

One build at a time, in this order: they all touch `arsenal.js`, `guns.js`, `world.js` (`collideBolts`),
`projectiles.js`, `tests/curvekit.js`, `tests/curve.test.js`, `tests/squadbands.js`, `ui/loadout.js`,
`render/effects.js`, `audio/audio.js`, `main.js` and `progress.js`. Each is **full tier** (new content that moves the
harness), each with a changelog fragment, verify-checklist lines and a "Built" section here.

1. **PR 1: the Flak cannon retuned, the Needle gun, and the harness frame.** The flak's numbers (§4) and the kit
   budgets; `ALLY_KIT.primary` made explicit; the Needle gun (§2: the pool's `target`, `targetId` and `turn`, the
   shared turn helper); `PRIMARY_FITS`, `PRIMARY_ENVELOPE`, the parity lists, `flightsOf`, the model test and
   `tests/tools/primaries.mjs`. First because its mechanic is the smallest and it sets up everything the next two
   reuse.
2. **PR 2: the Arc caster** (§1): `nearestFoe` in `broadphase.js`, the leaps in `collideBolts`, the `arc` event and its
   pooled line, `CHAIN_FINDS`.
3. **PR 3: the Ricochet gun** (§3): the bounce off ships, rocks and the ground (the stop path of `collideBolts`), the
   cone search on `nearestFoe`, the `ricochet` event, `BOUNCE_FINDS`. Last because it changes where a bolt stops, the
   most shared path.

Semver: each a minor bump (new gear).

## For the owner

- **The bands and the kinetic guns** (§5): no kinetic primary, with any numbers, holds every band for every pilot.
  The ruling holds the Needle and Ricochet guns to every band for an unaligned and a Hegemony pilot, and for a Compact
  or a Bloom pilot to "no further outside a band than the scatter gun and the rail driver already are". It is the
  same open question as the backlog's "Sides, PR 1" note (should the bands hold on every primary?). If the answer is
  yes, the curve itself needs retuning first; that would be its own spec.
- **"Lower damage" on the Needle gun is per dart, not per second.** The model counts every gun's shots as landing,
  so it cannot see the needle's forgiving aim; with any less damage a second than about 1.03 times the pulse
  blasters', the Hegemony's ceiling against the Compact breaks. Each dart hits for about three-quarters of a pulse
  bolt; it fires faster. In play it will land more of its damage than the pulse blasters do, so it may feel the
  strongest of the three: a feel check is in the verify checklist.
- **The leaps and bounces are counted by assumption** (`CHAIN_FINDS` 0.6, `BOUNCE_FINDS` 0.5), as the spore pod's
  catches are. If play shows the Arc caster or the Ricochet gun much stronger or weaker than the pulse blasters, those
  two numbers (and the guns' damage with them) are where to look.
- **The flak's "same total damage"** is read as the same on each ship caught; the wider blast catches more of a pack
  by design. Enemy elites and your elite wingmen fire it too, so they also fire fewer, bigger shells.
- **Names:** "Needle" is now a ship perk (rail pierce), the Compact's Call Needles, the needlefin and the Needle gun.
  Kept as you named it; the id is `needlegun`.
- Nobody else carries the new guns (no wingman, mate, elite or enemy), as you asked by default.
