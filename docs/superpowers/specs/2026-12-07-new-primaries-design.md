# New primaries: the Arc caster, the Needle gun, the Ricochet gun; the Flak cannon retuned; the Beam carbine redesigned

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
- **The owner's changes on approving this spec** (2026-12-07): "For the new weapons, make it also rank based (more
  sparsely). Wingmen or enemies that can carry such primaries should also be able to carry it." So each gun unlocks
  at its own rank, spread out (§0), and the ships whose kits draw a primary may draw the new ones where the gun suits
  them (§6).
- **The Beam carbine redesigned** (the owner's, 2026-12-07): its old hold-to-focus felt like the Lance. It becomes a
  "steady hold beam, with initial startup taking some time, then damage increase, then stabilize, upgrading reduces
  time": one continuous beam while the trigger is held, opening at part damage and warming to full in a moment, the
  warm-up kept from target to target until you let go, shorter at each level (§5). A shield-on-hit gain was measured
  and rejected (§5).
- Not in this spec: the drone ship and any side ships.

## 0. What every new primary shares (rulings)

- **Who can buy them: any side's pilot, each from its own rank.** No `side` (every side's pilot may buy them), but a
  `rank` each, spread so a pilot earns one at a time, alternating with the side gear:

  | Rank | Title (standing) | Unlocks |
  |---|---|---|
  | 1 | Corporal (10) | **Needle gun** (500) |
  | 2 | Sergeant (30) | the side's primary (Beam carbine, Mass driver, Acid sprayer; 800), as now |
  | 3 | Lieutenant (60) | **Arc caster** (800) |
  | 4 | Captain (100) | the side's second item (Refractor, Siege mortar, Spore pod; 1,000), as now |
  | 5 | Major (150) | **Ricochet gun** (1,000) |

  The side primaries stay at rank 2: a new weapon every rank from 1 to 5, the common guns on the odd ranks and the
  side gear on the even ones, so no rank brings two weapons. The side abilities keep their rungs.
- **The rank counted is your rank with the side you fly for** (`standingRank(standingOf(progress, progress.side))`, as
  the side gear's). An unaligned pilot has no rank, so cannot buy them (every real player picks a side at the start).
  `progress.js` `gearRefusal` becomes `rankRefusal`: an item with a `rank` and no `side` is refused `'side'` while
  unaligned and `'rank'` below its rank; side gear is refused as now. **Once bought, a gun is yours to fly and level
  whatever side you fly for and whatever your rank** (unlike side gear, which is armed only while you fly for its
  side): its levels are sold to anyone who owns it.
- **Prices** (`PRICES.unlock`) by rank, as the side gear's are: **Needle gun 500** (the scatter gun's, at rank 1),
  **Arc caster 800** (the side primaries', at rank 3), **Ricochet gun 1,000** (the rank-4 items', at rank 5). Their
  levels cost what every item's do (`PRICES.level`).
- **The Shop shows each locked until its rank**, as the side gear is (`hangar.js` `gearCard`'s way): it stays in the
  "Primaries" section, its line "Primary · from rank 1 with any side", and its button "Rank 1 first · 500" below its
  rank or "Fly for a side first · 500" unaligned, the price shown. Each side's ladder (the Ranks page and the "Your
  side" track, `ladderOf`'s `unlocks`) lists the common gun of each rank beside the side's own items: Corporal "Needle
  gun", Lieutenant "Arc caster", Major "Ricochet gun".
- **Catalogue order:** after the rail driver and before the side primaries, in rank order, so `PRIMARY_IDS` is
  `pulse, scatter, rail, needlegun, arccaster, ricochet, beamcarbine, massdriver, acidsprayer`. The Shop and the Loadout
  show them in that order. Ids: `needlegun`, `arccaster`, `ricochet` (`needles` is the Compact's Call Needles).
- **Wingmen and enemies carry them too**, where the gun suits the ship, each gated as the player's is (§6).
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

## 5. The Beam carbine redesigned (`beamcarbine`, the Compact's, rank 2)

The owner's words (2026-12-07): "steady hold beam, with initial startup taking some time, then damage increase, then
stabilize, upgrading reduces time."

### What changes

- **The focus ramp goes.** `focus` and `focusTime` leave the item, and `guns.js` loses `focused` and the carbine's
  focus branch of `stepPrimary`, with `rampTarget` (nothing else reads it). The old ramp reset on every new target and
  on every moment off target; the new warm-up does neither.
- **One continuous beam while the trigger is held.** It hits the instant it fires, needs no lead and is energy, with a
  range of 450, as now. It fires from the ship's centre line (one muzzle, not the wings in turn) and is drawn as one
  unbroken beam, not rapid beamlets (look below).
- **How the hits stay on the shared path.** The damage still lands as ticks at the gun's `rate`. Each tick is a pool
  `beamlet` at speed 4000, which reaches 450 in about a tenth of a second (it reads as instant, as today), hit-tested
  by `collideBolts` and the broad phase like every bolt. So domes, rocks, the ground, a mirror plate (which turns a
  tick back as an enemy beamlet, drawn as today), Beam surge's pierce, Overdrive, the Overcharge cell, Siege lock and
  the gun tracks all work unchanged. The ticks are not drawn: the beam is.
- **The warm-up belongs to the trigger, not the target.** `stepPrimary` works on the same `ramp` (0–1) as the mass
  driver's spin:
  - While the trigger is held, the ramp rises by `dt / warmUp`, whether or not the beam is on anything.
  - A tick's damage is `damage × (warmFloor + (1 − warmFloor) × ramp)` (`guns.js` `warmed`, in place of `focused`).
  - **Sweeping to a new target never resets it.** Only letting go does.
- **Letting go drains it over a short time, not at once:** the ramp falls by `dt / warmDown`, with `warmDown` 0.3 s at
  every level.
  - A twitch of the trigger to re-aim (a tenth of a second) costs a third of the warmth, not all of it.
  - Draining at once would punish the small releases players make without meaning to.
  - Held again before it is cold, it climbs from where it is.
- **No shield gain.** The shield-on-hit idea was measured and rejected: 15% broke the Compact's gunned floor (0.50
  against 0.9) and the upgrades band (2.70 against 3), and the 0.5% that held could not be felt.
- **Not like the mass driver, and not like the Lance:**

  | | Starts at | To full | Lets go over | What ramps |
  |---|---|---|---|---|
  | Beam carbine | 50% damage | 0.6 s (L1) to 0.25 s (L5) | 0.3 s | damage |
  | Mass driver | 30% rate | 1.5 s at every level | 0.8 s | fire rate |

  The carbine fires the whole time and warms up only briefly. The Lance charges and releases one shot.
- **Carriers:** none. The carbine is side gear, and no kit carries side gear (§6's carriers are the common guns).
- **Determinism:** the ramp depends only on the trigger and `dt`. Nothing is drawn from the rng.

### The numbers (measured)

| Stat | Level 1 | Level 5 | Notes |
|---|---|---|---|
| `rate` | 10 | 12 | hits a second |
| `damage` (full) | 8.2 | 16.3 | 82 and 196 a second warm |
| `warmUp` | 0.6 s | 0.25 s | levels 2–4: 0.51, 0.43, 0.34 |
| `warmFloor` | 0.5 | 0.5 | start damage 4.1 and 8.15 |
| `warmDown` | 0.3 s | 0.3 s | |
| `speed` | 4000 | 4000 | |
| `range` | 450 | 450 | |

Today's numbers are `damage` 7 → 13.5 with focus ×1.8 over 0.8 s.

- **How the model takes it** (`curvekit.js` `pilot`):
  - The warm-up is a ramp `held` over a wave, as the mass driver's spin is, because it is kept from ship to ship.
  - `fill` is `warmUp ?? spinUp`, and `open` is the damage a second at `warmFloor`.
  - The `'ship'` hold (the old focus) goes, with its comment.
  - The drain is not modelled (the mass driver's is not either): the model takes each wave from cold.
- **Why 16.3 and not the pulse blasters' 16:**
  - At a steady 16 (no warm-up) the carbine is exactly the pulse blasters, and the Compact's squadron kill time sits
    at 0.998 of its band.
  - The warm-up costs about 1.4% of the level-5 damage over a wave, so at 16 the kill time breaks: 1.001 (solo
    defence) and 1.009 (squadrons with mates).
  - 16.3 restores it.
  - More damage would press the gunned floor; less breaks the kill time.
- **The bands at rank 2** (the Compact pilot in every territory and squadron kind, then the squadron flights with
  every mate mix, as `squadbands` has them). **Every band holds and none is loosened.** The closest margins:

  | Band (limit) | Standard shield | Refractor (rank 4) | Where |
  |---|---|---|---|
  | Kill time (1) | 0.992 | 0.989 | squadron w2 (veteran, rookie), s12 |
  | Kill time, solo flights (1) | 0.983 | 0.981 | defence w2 in your own space, s12 |
  | Gunned floor (0.9) | 0.910 | 0.908 | squadron w3 (regular+, veteran) |
  | Attrition (1) | 0.903 | 0.900 | squadron with a capital, w3 veterans, s12 |
  | Step (1.08) | 1.074 | 1.074 | |
  | Upgrades (3) | 3.45 | 3.44 | |

  The tightest margins are the kill time (0.8% under) and the gunned floor (1% over).
- **Parity:**
  - The carbine is ×1.0046 over the pulse blasters against the mass driver's ×1.0063.
  - With the refractor it is ×1.0085 against the Hegemony's pair at ×1.0265.
  - Both are within 5%, and the Bloom's parity rule is unchanged in effect.

### Loadout, Shop, look, sound, saves

- **Loadout rows** (`SHOWN.beamcarbine`):
  - Fire rate (/s), Damage, Start damage, Warm-up (s) and Range.
  - **Start damage** (`damage × warmFloor`) and **Warm-up** (`warmUp`) replace Focused and Focus time.
  - `numbersOf`'s `fullDamage` goes, and `startDamage` comes in.
- **Blurb:** "A steady beam that strikes the instant it fires, with no lead to give. It opens at half strength,
  warms to full in a moment, and stays hot from target to target until you let go."
- **Look:**
  - One beam mesh for the player's carbine, pooled: made once and shown or hidden, never allocated in the frame
    loop.
  - It runs from the nose along your aim, to where the last tick stopped (a hit on a ship, a rock, the ground or a
    dome), or to its full 450.
  - The end is a length along the current aim, set by each tick's hit, so the beam follows the aim between ticks with
    no new ray cast a frame.
  - It opens thin and pale azure (0xc0ecff, the carbine's colour today) and widens to a white-hot core over the
    warm-up, then holds steady.
  - On release it thins and fades over the drain.
  - Hits flash a small spark at the end, the beamlet hit look today.
  - The HUD's weapon chip shows a thin warmth bar under `BEAM`.
- **Sound:**
  - A looped hum from the first tick of a hold to the release, in place of the per-tick zap (`main.js`'s
    `audio.blaster(0.5)` for the carbine).
  - It rises in pitch and loudness over the warm-up, holds, and falls away over the drain.
  - It uses the audio module's looping nodes, as the engine hum does.
- **Saves:**
  - Levels are saved as numbers only (`progress.js cleanLevel`) and loadouts as an id and a level, so nothing saved
    holds the focus or the warmth.
  - An old save loads unchanged, the carbine at the level it had, and the tuning panel never held the focus.
  - Nothing to migrate; a test loads a save from before.
- **Tests:** these replace the focus tests (`tests/guns.test.js`, `tests/sidegear*.test.js`):
  - The ramp climbs over `warmUp` while held, on a target or not.
  - Sweeping to a new target never resets it.
  - Letting go drains it over `warmDown`, and holding again climbs from where it was.
  - A cold tick deals `warmFloor` of the damage.
  - Level 5 warms faster than level 1.
  - Two runs of one seed give the same events.
  - The model takes it as a wave-held ramp (`curve.test.js`'s side-gear tests, with the numbers above).
  - The Loadout's rows.
  - An old save loads.

## 6. Wingmen and enemies (rulings)

### Who draws them

Every kit that draws a primary may now draw a new gun that suits its ship, once the gun is open to it. Kits with no
primary (sniper, frigate, minelayer, rammer, shielder) are unchanged.

| Kit | Draws a primary from (today) | May also draw (once open) | Why |
|---|---|---|---|
| Dart (elite, ace, named pilot) | pulse | Needle gun | a light, quick fighter: light darts that find a weaving target |
| Strafer (elite, ace, named pilot) | pulse, scatter | Needle gun, Arc caster | it closes on its prey, where the arc's short reach and its leaps work |
| Gunboat (elite, ace, named pilot) | rail, pulse | Ricochet gun | a heavy gun platform: heavy slugs at range |
| Elite wingman, squadron mate (`wingman`) | pulse, scatter, rail | all three | they fly your ships and your gear |

### The gates

- **Allies at your rank:** an elite wingman's or a squadron mate's kit may draw a gun whose rank you hold with the
  side you fly for (rank 1 the Needle gun, 3 the Arc caster, 5 the Ricochet gun): the side issues its pilots what it
  has issued you. Unaligned (no rank), none.
- **Enemies at a sector matching the gun's rank:** sector `6 + rank`. **Needle gun from sector 7, Arc caster from 9,
  Ricochet gun from 11** (`kits.js` `KIT_GUN_FROM`), for elites, aces and leads (`run.js planWaves`, which knows the
  sector). From sector 7 so sectors 1–6 plan exactly as now (their plan digests stay pinned, `tests/curve.test.js`),
  then a gun every two sectors as the ladder gives one every two ranks.
- **Named pilots by tier** (their kit is drawn once per tier and flown in every sector they meet you, `pilots.js
  kitFor`, so it has no sector): a rookie none, a regular the Needle gun and the Arc caster, a veteran all three. The
  one place the gate is not a sector; a rookie stays as now.
- The Encounters' elite entry (`encounterfacts.js`, `carries`) names the new guns with their sectors ("from sector 7,
  a dart or strafer may carry a Needle gun…"), and the roster cards' kit chips gain `NDL`, `ARC` and `RICO`
  (`hud.js KIT_ABBR`).

### The draw (determinism)

- `planKit(rng, role, ace, open)` takes `open`, the new guns open to this kit (the caller's: `run.js` by sector,
  `pilots.js` by tier, `wing.js` and `squadron.js` by your rank), filtered to the kit's row above.
- **The first draw is today's:** the primary is picked from the roster row exactly as now. Then, only when `open`
  holds `k > 0` guns for this row (`n` the row's roster guns), two more draws on the same stream, after every draw
  the kit makes today: `rng.chance(k / (n + k))` swaps the roster gun for `rng.pick(open)`. Over many kits every gun of
  the row and its open new guns is about equally likely, as a single pick would make them.
- **What changes in seeded draws:**
  - Below every gate (sectors 1–6, a rookie pilot, a rank-0 or unaligned pilot's allies) nothing is drawn and nothing
    changes: kits and plans byte for byte as now.
  - Enemy kits in sectors 7 and on, and named regulars' and veterans' kits: their roster pick is the same; some now
    swap to a new gun. Each such kit has its own fork (`kitRng.fork(w i)`, a pilot's `kit <tier>`), so no
    other draw shifts.
  - Squadron mates (`mateKit`, their own fork per tier): the same, by your rank. The swap is monotone in your rank (the
    same `chance` draw against a rising threshold), so a mate who took a new gun at rank 1 keeps one when you reach 3
    and 5, though which one may change as more open.
  - Elite wingmen draw from the wing's shared kit stream (`wing.js planWing`'s `kitRng`): at rank 1 and up, a wingman's
    two extra draws shift the kits of the wingmen after it in that run. Accepted (deterministic; seeds replay
    differently).
  - Tests re-pinned on purpose (each PR lists the ones it moves): `tests/kits.test.js` (the rows, a kit's draw order,
    the swap); `tests/allyelites.test.js` (ALLY_KIT stays the three roster guns; the swap by rank); any pinned elite
    or pilot kit past the gates in `tests/elitewaves.test.js`, `tests/pilotbudget.test.js`, `tests/pilots*.test.js`,
    `tests/squadron*.test.js`, `tests/wing.test.js` and `tests/hudnames.test.js`. The sectors 1–6 plan digests do not
    move; if one does, the gate is wrong.

### How they aim and fire

They fire through the kit's existing path (`kitGun`, `fireEnemy`/`fireWing`, `fireKit`, `spawnKitBolt`): aimed at
the lead for the gun's speed along the ship's barrel with its spread, as every kit gun is today, and hit-tested by
`collideBolts` for any owner. So the leaps and the bounces work for any shooter with no new code path and no new
per-frame work beyond each shot's own:

- **Needle gun:** `spawnKitBolt` stores the shooter's current target ship on the dart (an enemy's quarry ship, as
  `ai.js` picks it; a wingman's `mind.foe`), and the pool steers it as it steers yours. To keep live darts few, a kit
  fires it at half the gun's rate (`KIT_RATE.needlegun` 0.5; damage is shared out by `kitShot` anyway, so this changes
  nothing else): at most about 7 darts in flight per carrier.
- **Arc caster:** the leaps go to the nearest foes of the shooter (`foesFor(owner, side)`): an enemy's from you to your
  wingmen, the freighter or a rival side's ships; a wingman's among its enemies. Never to its own side.
- **Ricochet gun:** bounces off ships, rocks and the ground to the shooter's foes in the cone, as yours do. No rail
  glint (the rail driver's tell is for one slow shot; this fires 2–3 a second).
- **Damage held to the kit budget.** `kitShot` gives every kit gun `KIT_DPS` times its role's damage a second, shared
  over its rate and pellets. It now also divides by the gun's follow-on factor (the model's leaps or bounces, §7), so a
  kit arc or ricochet deals its budget across all it reaches, not more; and for the Needle gun by `KIT_HOMING`, the
  darts' landed share over a pulse bolt's against a weaving ship (measured in PR 1's sim test, then fixed), so its
  homing lands no more than the budget.
- **Looks:** each new projectile has its enemy look (the enemy colour, as every enemy bolt) and its wing look (the ally
  colour), so you can tell whose it is. The shot and bounce sounds play for enemy and wing shots as the other kit
  guns' do.

## 7. The harness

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
- `pilot` multiplies its `dps` by the primary's follow-on factor (1 for every other gun): `guns.js followOn(id, stats)`
  with `CHAIN_FINDS` and `BOUNCE_FINDS` beside it, in the sim's code because `kitShot` divides a kit gun's damage by
  the same factor (§6). They are the model's assumptions, as `CATCHES.sporepod` is, not measurements: each PR's sim test checks
  that a chain and a bounce land in a seeded pack and never on a lone ship, records the measured share of leaps and
  bounces landing as a diagnostic, and adds a backlog line.

### The bands (rulings)

Each gun is measured **at the rank that sells it**, as side gear is (`curvekit.js rankFor` reads its `rank`): the
Needle gun at rank 1, the Arc caster at 3, the Ricochet gun at 5, with those ranks' perks (the lift to your wingmen's
elite odds from rank 1; a Colonel's regulars only from rank 6, so none of the three meets them). Only the three
playable sides' pilots are measured: an unaligned pilot cannot buy them. Measured with the numbers above (the model at
sector 12 and to 15, against the reference, in every territory and squadron kind curve.test.js holds for each pilot;
band figures as shares of their band, 1 the band; the gunned floor as a multiple of the reference, 0.9 the floor):

| Pilot | Needle gun (rank 1) | Arc caster (rank 3) | Ricochet gun (rank 5) |
|---|---|---|---|
| Compact | gunned 0.807 (outside the floor) | holds: kill time 0.987, gunned 0.912 | gunned 0.805 (outside the floor) |
| Hegemony | holds: attrition 0.996, gunned 0.920 | holds: kill time 0.940, gunned 0.972 | holds: attrition 0.994, gunned 0.919 |
| Bloom | attrition 1.173 in Compact space (outside) | holds: attrition 0.994, gunned 0.956 | attrition 1.171 in Compact space (outside) |

With squadron mates flying (`squadbands.js`'s mates, every count of places, with and without your capital), the
Hegemony on a kinetic gun of these numbers is at worst attrition 0.996 (three rookies), kill time 0.990, gunned 1.029;
the Compact's squadron flights on the pulse blasters, which the Arc caster matches, at worst kill time 0.998 and
gunned 0.913. **No band moved or failed for any pilot the ruling holds;** the rank perks move the figures by under
0.3% (the Needle gun's Hegemony ceiling 0.999 at rank 0, 0.996 at rank 1).

- **The Arc caster holds every band for every pilot in every territory.** It is energy, the pulse blasters' kind, and
  costs the model what they do (a gain of ×1.004). It must: the pulse blasters sit near two bands at once (the Bloom's
  ceiling in Hegemony space at 0.998, the Compact's squadron kill time at 0.998 and gunned floor at 0.913), so an
  energy primary that holds them all is within about a percent of their damage a second as the model counts it.
- **No kinetic primary holds every band for every pilot, with any numbers.** Measured: one kinetic gun cannot hold both
  the Bloom's ceiling in Compact space (kinetic into shields, ×0.75, and a Bloom pilot's waves bring no creatures to
  be strong on) and the Compact's gunned floor against the Hegemony and the Bloom (kinetic on armour ×1.25 and
  creatures ×1.5). Raising the damage to hold the Bloom's ceiling flattens the Compact's floor further, and the other
  way round. The scatter gun and the rail driver are outside the same bands today (the Compact's gunned floor 0.741 on
  the scatter; the Bloom's Compact-space ceiling 1.078 and 1.293 on the two).
- **So the ruling for the kinetic two:**
  - **Every band, in every territory and squadron sector, for the Hegemony** (the side whose refit leans kinetic), as
    side gear is held for its side. Both hold, the Hegemony's squadron defence against the Compact the tightest
    ceiling.
  - **For the Compact and the Bloom, never further outside a band than the common kinetic guns already sold:** in
    every territory, each band figure between the scatter gun's and the rail driver's for that pilot at the same rank
    (no ceiling above the worse of the two, no floor below the lower). The new guns' damage a second sits between those
    two guns' (216 and 180 at level 5), so this holds by construction; the test keeps it so. This is not a band
    loosened: these pilots on these kinds were never held to the bands. It is flagged for the owner below.
  - If the owner wants every band held for them instead, no number of the gun's can do it; the smallest change is a
    gate, not a number: sell the kinetic two to the Hegemony only (side gear). That is not what the owner asked for, so
    it is not the ruling.
- **Expect it tight.** For the kinetic two, level 5's damage a second as the model counts it between about 197 and
  203 (level 1 about 0.42 of it): below, the Hegemony's ceiling breaks (1.012 at 195.8); above, its gunned floor goes
  under 0.9 near 203. The Arc caster's is about −0.2% to +1.3% around the pulse blasters'. The builder tunes within
  these windows (rate and damage; the leaps, bounces and shares are the design's) with the tool below.

### The carriers in the models (rulings)

- **Elites, aces and named pilots** are costed by budget, not by gun: `ELITE_THREAT` (1.75) and `PILOT_THREAT`, held by
  `tests/elitewaves.test.js` and `tests/pilotbudget.test.js` in the sim. `kitShot` already gives every kit gun the same
  damage a second; with the follow-on factor and `KIT_HOMING` (§6) a new gun deals the same budget. Those two tests
  now draw new guns where their kits pass the gates (sector 12's elites; regular and veteran pilots) and must hold. A
  new test fires each new gun from an elite at a weaving player beside two wingmen and checks the damage landed on
  you and your wing together is within 10% of the same elite on the pulse blasters: it sets `KIT_HOMING` and checks the
  follow-on normalisation. The curve's threat model is unchanged (the kinds are the ones kits deal today: energy and
  kinetic).
- **Elite wingmen and squadron mates** are costed by their measured landed fire (`curvekit.js ELITE_WING_FIRE`,
  `MATE_FIRE`) and presence (`WING_PRESENCE`, `MATE_PRESENCE`). PR 1 re-measures them with every new gun open (your rank
  5, the measurement's squadron attack of three, sectors 4, 8 and 12), as they were measured. If a figure moves past
  its measuring test's tolerance, the fix is in the kit (the follow-on normalisation, `KIT_HOMING`), so allies land what
  they did; the bands and the wave sizes are not touched. Then `node tests/tools/squadmix.mjs <side> [0|1]` for each
  playable side, with and without a capital, before the full suite (`docs/build-rules.md`'s rule for mates' numbers).
- **Your squadron's band flights** (`squadbands.js flightsOf`): each side's `PRIMARY_FITS` at its gun's rank, beside
  its gear, so every count of places and mix of mates is measured with the gun (the mates' own kits stay modelled as
  `MATE_FIRE`).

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

- `tests/curvekit.js`: `PRIMARY_FITS`, the new primaries held to every band, by side (`compact` and `bloom`: the Arc
  caster; `hegemony`: all three), and `PRIMARY_ENVELOPE`, those held between the scatter gun and the rail driver
  (`compact` and `bloom`: the Needle gun and the Ricochet gun). `CHAIN_FINDS`, `BOUNCE_FINDS` and the follow-on factor
  in `pilot` (exported, as `kits.js kitShot` divides by the same factor: one number, in `guns.js`, read by both).
- `tests/curve.test.js`: a band test per side and primary in `PRIMARY_FITS` in every territory at the gun's rank (as the
  `GEAR_FITS` loop: `liftFor` and `regularsAt` of `rankFor`), the envelope test at the same rank, the parity tests
  above, and a model test (the factors; a needle gun costed as its raw damage a second).
- `tests/squadbands.js` `flightsOf`: each side's `PRIMARY_FITS` at its rank beside its gear. About three more flights
  in the Hegemony's squadron tests and one in the others'; say the suite's time in the PR.
- `tests/tools/primaries.mjs` (PR 1 commits it, modelled on `bloomgear.mjs`, and lists it in CLAUDE.md's Commands):
  each new primary for each playable side at its rank, its worst figure on each band over every territory and where,
  its gain over the pulse blasters, and the envelope check, with item numbers overridable in memory. A prototype was
  used to write this spec.
- Escorts, intercepts, defends, capital raids and fleet battles stay measured on the pulse blasters only, as side gear
  is.

## 8. Tests each PR adds (beyond the harness)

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
- `tests/kits.test.js`: the rows (§6's table); `planKit`'s first draw unchanged and the swap drawn last, only with a
  gun open (a kit with nothing open is byte for byte today's); over many seeds each gun of a row and its open guns
  about equally likely; `KIT_GUN_FROM` (7, 9, 11); a named pilot's open guns by tier; `kitShot` dividing by the
  follow-on factor and `KIT_HOMING`, and `KIT_RATE.needlegun`.
- `tests/allyelites.test.js`: `ALLY_KIT.primary` stays the three roster guns; an elite wingman's and a mate's kit
  draws a new gun only at or above its rank with your side (none unaligned or at rank 0); a mate's swap is kept as your
  rank rises; an elite wingman's Needle darts steer to its foe, its arc leaps and its slug bounces among its enemies,
  never onto you or your wing.
- `tests/elitewaves.test.js`, `tests/pilotbudget.test.js`: the budgets hold with the new guns drawn; the new
  weaving-player test (§7) for each gun.
- The sectors 1–6 plan digests (`tests/curve.test.js`) unmoved; the tests re-pinned on purpose listed in each PR (§6).
- The Encounters' elite entry names the guns and their sectors; the roster chips' `NDL`, `ARC`, `RICO`.
- `tests/progress*.test.js` / the dock tests: each gun refused `'side'` unaligned and `'rank'` below its rank, sold at
  it, kept and levellable after a side switch; the Shop card's line and button; the ladder's `unlocks` naming it; its
  Loadout rows.
- `tests/weapons.test.js`, `tests/arsenal.test.js`: the flak's new numbers (PR 1).
- The perf tests (`tests/*perf.test.js`) green in each PR; each PR states its per-frame cost (above) in its body.

## 9. PR plan

One build at a time, in this order: they all touch `arsenal.js`, `guns.js`, `kits.js`, `world.js` (`collideBolts`,
`fireKit`), `projectiles.js`, `run.js`, `tests/curvekit.js`, `tests/curve.test.js`, `tests/squadbands.js`,
`ui/loadout.js`, `render/effects.js`, `audio/audio.js`, `main.js` and `progress.js`. Each is **full tier** (new content
that moves the harness), each with a changelog fragment, verify-checklist lines and a "Built" section here.

1. **PR 1: the Flak cannon retuned, the Needle gun, the rank gate and the carriers' frame.** The flak's numbers (§4)
   and the kit budgets; the rank gate for common items (`rankRefusal`, the Shop card, the ladder's `unlocks`); the
   Needle gun (§2: the pool's `target`, `targetId` and `turn`, the shared turn helper) for you and for its carriers
   (§6: the rows, `planKit`'s `open` and swap, `KIT_GUN_FROM`, the tier gate, `KIT_RATE`, `KIT_HOMING`, the enemy and
   wing looks, the Encounters line and chips); the re-measured `ELITE_WING_FIRE` and `MATE_FIRE` and squadmix;
   `PRIMARY_FITS`, `PRIMARY_ENVELOPE`, the parity lists, `flightsOf`, the model test and `tests/tools/primaries.mjs`.
   First because its mechanic is the smallest and it sets up everything the next two reuse.
2. **PR 2: the Arc caster** (§1), rank 3: `nearestFoe` in `broadphase.js`, the leaps in `collideBolts` for any owner,
   the `arc` event and its pooled line, `followOn` and `CHAIN_FINDS`; added to the strafer's and the wingman's rows
   from sector 9 and rank 3.
3. **PR 3: the Ricochet gun** (§3), rank 5: the bounce off ships, rocks and the ground (the stop path of
   `collideBolts`), the cone search on `nearestFoe`, the `ricochet` event, `BOUNCE_FINDS`; added to the gunboat's and
   the wingman's rows from sector 11 and rank 5. Last because it changes where a bolt stops, the most shared path.

4. **PR 4: the Beam carbine redesigned** (§5), its own PR. It touches the carbine's own paths: `guns.js`'s focus
   becomes the warm-up, `stepPrimary`, the tick's muzzle, `ui/loadout.js`, the beam mesh and hum, and `curvekit.js`
   `pilot`'s ramp. It shares those files with PRs 1–3 but not their paths, so it may build before, between or after
   them, one at a time like them. Full tier (it moves the harness), a minor bump.

Each PR adds its gun to the rows only when the gun exists, so a kit never draws a gun not yet built.

Semver: each a minor bump (new gear).

## For the owner

- **The Beam carbine** (§5), built as you ruled:
  - One held beam, opening at 50% of its damage and warm in 0.6 s at level 1 down to 0.25 s at level 5.
  - Sweeping to a new target keeps it warm. Letting go drains it over 0.3 s, so a twitch of the trigger costs little.
  - Its full damage is 16.3 at level 5 (just over the pulse blasters' 16), to pay for the warm-up.
  - Every band holds. The closest are the Compact squadrons' kill time (0.992 of its band) and its gunned floor
    (0.910 against 0.9).
  - The shield gain is gone (measured and rejected: 15% broke two bands, and 0.5% could not be felt).
- **Unaligned pilots:** no change is needed. The game makes every player choose a side before the dock opens, so
  "unaligned can't buy" never affects a player.
- **The bands and the kinetic guns** (§7): no kinetic primary, with any numbers, holds every band for every pilot.
  The ruling holds the Needle and Ricochet guns to every band for a Hegemony pilot (at their ranks, in every
  territory and squadron sector), and for a Compact or a Bloom pilot to "no further outside a band than the scatter
  gun and the rail driver already are". It is the same open question as the backlog's "Sides, PR 1" note (should the
  bands hold on every primary?). If the answer is yes, the only change that holds them is selling the kinetic two to
  the Hegemony alone, or retuning the curve itself in its own spec.
- **Ranks** (§0): Needle gun at Corporal (1), Arc caster at Lieutenant (3), Ricochet gun at Major (5), the side's
  primary (2) and second item (4) between them, so each rank from 1 to 5 brings one weapon. Priced by rank: 500, 800,
  1,000. Counted with the side you fly for, so an unaligned pilot cannot buy them; once bought they stay yours on any
  side.
- **Carriers** (§6): darts the Needle gun; strafers the Needle gun and the Arc caster; gunboats the Ricochet gun; elite
  wingmen and squadron mates all three. Enemies from sector 7, 9 and 11; allies from your rank 1, 3 and 5; named
  pilots by tier (regulars the first two, veterans all three), since their kit has no sector. An enemy Arc caster's
  leaps reach your wingmen; an enemy Ricochet gun's bounce can come off a rock at you.
- **What it costs in replays:** sectors 1–6 plan exactly as now. Past sector 7, a regular or veteran named pilot, and
  your allies from rank 1, some kits now fly a new gun; an elite wingman's swap shifts the wingmen kits after it in
  that run. Deterministic, but old seeds replay differently there. The tests pinned on those draws are re-pinned on
  purpose, each PR listing them.
- **A mate may change gun as you rank up:** a mate who took a new gun keeps one, but which one may change when the
  next opens (the side reissues). If the owner would rather a mate's gun never change, the gate can be read from the
  rank when the mate joined; that costs a saved field on the mate.
- **"Lower damage" on the Needle gun is per dart, not per second.** The model counts every gun's shots as landing,
  so it cannot see the needle's forgiving aim; with less damage a second than about 1.03 times the pulse blasters',
  the Hegemony's ceiling against the Compact breaks. Each dart hits for about three-quarters of a pulse bolt; it fires
  faster. In play it will land more of its damage than the pulse blasters do, so it may feel the strongest of the
  three: a feel check is in the verify checklist.
- **The leaps and bounces are counted by assumption** (`CHAIN_FINDS` 0.6, `BOUNCE_FINDS` 0.5), as the spore pod's
  catches are, and the same numbers hold enemy and ally arcs and ricochets to their damage budget. If play shows the
  Arc caster or the Ricochet gun much stronger or weaker than the pulse blasters, those two numbers (and the guns'
  damage with them) are where to look.
- **The flak's "same total damage"** is read as the same on each ship caught; the wider blast catches more of a pack
  by design. Enemy elites and your elite wingmen fire it too, so they also fire fewer, bigger shells.
- **Names:** "Needle" is now a ship perk (rail pierce), the Compact's Call Needles, the needlefin and the Needle gun.
  Kept as you named it; the id is `needlegun`.

## Built: PR 1 (`primaries-1`; the Flak cannon retuned, the Needle gun, the rank gate, the carriers' frame, the harness)

Rulings are the builder's unless marked as the owner's. Plan: `docs/superpowers/plans/2026-12-07-primaries-1.md`.

### The catalogue and the rank gate (`arsenal.js`, `progress.js`, `hangar.js`, `loadout.js`)

- `needlegun` at the spec's numbers (§2), after the rail driver; `rank: 1` and no `side`. The flak's numbers as §4,
  its blurb as written. The flak's damage a second is within 6.2% of before at level 3 (levels 2–4 interpolate damage
  and recharge apart; §4 said "within 6%"): `tests/arsenal.test.js` holds levels 2–4 to 6.5%, 1 and 5 exact.
- `rankRefusal(progress, id, owned)` replaces `gearRefusal`: an item with a `rank` and no `side` is refused `'side'`
  unaligned and `'rank'` below its rank with the side flown, on unlock; once owned (a level) nothing is refused. Side
  gear as before.
- The Shop: a ranked common item uses the side gear's card (`gearCard`) in Primaries: "Primary · from rank 1 with any
  side", "Rank 1 first · 500", or "Fly for a side first · 500" unaligned. `ladderOf`'s `unlocks` lists every item of
  the rank that is the side's or has no side, in catalogue order (so the common gun first: Corporal reads "Needle gun,
  Tractor clamp, Armour surge").
- Loadout rows: Fire rate, Damage per dart, Homing (°/s from `turn`), Range.

### The dart (`steer.js`, `projectiles.js`, `world.js`, `reflect.js`, the look and sound)

- `steer.js`: `turnToward(vel, from, at, maxTurn, speed)` and `offHeading(vel, from, at)` with module scratch vectors;
  `ordnance.js turnFor` now uses `turnToward` (its own rotation removed; its tests unchanged).
- A pool slot gains `target`, `targetId`, `turn`, `seek` (`seekCone` in radians). `spawn` keeps a target only with
  `turn > 0`. Each step a dart with a target steers toward its position by at most `turn × dt` at its own speed while
  the same ship (`id` checked) is `targetable`, seen, and within `seek` of its heading; otherwise the target is dropped
  for good. A kill or `reflectBolt` clears it. No allocation.
- Targets: yours `player.target` (the aim's); an enemy's `preyShip`; a wingman's `foeOf` (only for a gun with `turn`).
- Look: `LOOKS.needle` (0.5 × 0.5 × 8; yours silver with a faint mint, the enemy's and the wing's in their bolt
  colours), `MUZZLE.needlegun` white. Sound: `audio.needle`, a high triangle tick and a short high-passed burst.

### The carriers' frame (`kits.js`, `run.js`, `pilots.js`, `wing.js`, `squadron.js`, `ranks.js`)

- `KIT_NEW_GUNS` (dart, strafer: the Needle gun; gunboat: none yet; wingman: the Needle gun), filtered to guns in the
  catalogue, so later PRs add rows and not code. `KIT_GUN_FROM` (sector `6 + rank`), `gunsAtSector`, `gunsAtRank`,
  `gunsAtTier` (rookie none; regular to rank 3; veteran all). `planKit(rng, role, ace, open)` draws the swap last
  (`chance(k/(n+k))` then `pick`, both drawn whenever `k > 0`).
- Your rank reaches the wing as `perks.rank` (`ranks.js NO_PERKS.rank` 0, `rankPerks` sets it): `wingArrival` passes
  `gunsAtRank(perks.rank)` to `planWing`; `squadronFor` and the Squadron page pass it to `mateKit`.
- `ALLY_KIT.primary` stays the three roster guns (the ranked ones are drawn only through `open`).
- **`KIT_RATE.needlegun` 0.5** as ruled. **`KIT_HOMING.needlegun` 4.2:** measured by the new
  `tests/elitewaves.test.js` test (an elite dart and strafer, guns only, at a player weaving ±0.3 rad at half throttle
  beside two plain wingmen, 60 s, 60 seeds, less the same seed with its guns doing nothing): ×4.0 (dart) and ×4.4
  (strafer) the pulse blasters' landed share, so 4.2 lands ×0.97–1.03 of the pulse blasters (the test: within 10%).
- **Allies are cut by their aim, not by KIT_HOMING (builder's ruling).** The homing's gain is what it wins back from a
  shooter's aim spread, and an elite wingman has none (×1.00 uncut), so one enemy figure would have cut allies' darts
  to a quarter. `kitShot(primary, tuning, roleDps, rateMul, stray)`: `stray` null (an enemy) divides by `KIT_HOMING`;
  a number (an ally: 0 an elite wingman, `pilot.fly.spread − 1` a mate) by `1 + KIT_HOMING_ALLY × stray²`,
  `KIT_HOMING_ALLY.needlegun` 6.8, fitted on an elite wingman flown at accuracies 0.15–1 against a pack of raiders
  (120 seeds of 60 s; the raw gain ×1.17 to ×3.98). With it an ally lands ×0.96–1.12 of the pulse blasters at every
  accuracy (`tests/allyelites.test.js`: each within 20%, over the accuracies within 10%: ×1.005, ×1.055, ×1.004,
  ×0.987). A named rival pilot is an enemy and takes `KIT_HOMING` (its wider spread gains a little more; the pilot
  budgets hold).
- **`KIT_SCALE.flak` 0.5 → 0.3.** A kit fires flak when its enemy is dead ahead, not on its recharge, so the retune's
  bigger, wider shells landed 1.65 times as much on a still player at 0.5 and broke `tests/pilotbudget.test.js` (a
  veteran dart at 3.07 against 3). At 0.3 an elite's flak lands as on main (0.20 a second).
- `ELITE_WING_FIRE` and `MATE_FIRE` re-measured as §7 says: a squadron attack of three forced elite, both navies,
  sectors 4, 8 and 12, 90 s of the wave phase, the pilot invincible and still. With the guns closed the wing lands
  ×1.765 a plain wingman's (30 seeds; the figure is 1.75). Paired by gun (each seed flown once with every wingman on
  each roster gun and once on the Needle gun, 12 seeds a side and sector), the Needle gun lands ×1.03 the roster
  three's average for an elite wingman and ×1.03, ×1.05 and ×1.00 for pilots of accuracy 0.7, 0.4 and 0.15 (the
  roster guns themselves span ×0.58 to ×1.47). Drawn a quarter of the time, it moves the wing's and the mates' fire by
  at most about 1%: both figures stand, and nothing in the kit needed changing. (An unpaired run, the guns as drawn,
  read 0.91×; by gun it was the seeds' draws, more rail drivers with the guns closed: per wingman over 60 fresh seeds
  the Needle gun landed 7.14 a second against the pulse blasters' 7.42 and the roster average's 7.42.)
- squadmix (`tests/tools/squadmix.mjs`, which now flies each side's `PRIMARY_FITS` too): the Compact and the Hegemony,
  with and without a capital, no failing case (the Hegemony's 2,640 without its capital); the closest are on main's
  own fits (the Hegemony's attrition 1.497 of 1.5 on the mass driver with three rookies).
- Encounters: a dart's and a strafer's elite line ends "; from sector 7 a needle gun in place of its guns". Roster
  chip `NDL`.

### The harness (`tests/curvekit.js`, `tests/curve.test.js`, `tests/squadbands.js`, `tests/tools/primaries.mjs`)

- `PRIMARY_FITS` (`hegemony: ['needlegun']`; the Compact's and the Bloom's empty until the Arc caster) and
  `PRIMARY_ENVELOPE` (`compact`, `bloom`: the Needle gun). curve.test.js: a band test per fit at its rank (rank 1's
  lift) in every territory, both shapes; an envelope test per territory comparing every band figure (attrition and
  kill time against their bands, the steps within and between shapes, the boss-less clear, the gunned and upgrades
  floors on both shapes) with the worse of the scatter gun's and the rail driver's at the same rank; the refit
  parity lists from the catalogue (every common energy primary for the Compact, every common kinetic one for the
  Hegemony, every common one for the Bloom); "worth something" for each fit (×0.95–1.05); a model test (the Needle gun
  at its raw damage a second). `flightsOf` adds each side's `PRIMARY_FITS` at its rank (one more flight in the
  Hegemony's squadron tests).
- The sides' gear parity on the new primaries (the Compact on the Arc caster against the Hegemony on the Needle gun)
  needs the Arc caster: PR 2 adds it.
- **Band margins, the Needle gun at the spec's numbers (no tuning needed):** Hegemony, held: attrition 0.996 of its
  band (a squadron's defence of two against the Compact with your Bastion), kill time 0.983, gunned floor 0.920×
  (a border), step 1.071 (against 1.08), boss-less clear ×0.58 at most; gain ×1.028 (×1.022 boss-less). With
  squadron mates: attrition 0.996, kill time 0.990, gunned 1.029. Compact (envelope): attrition 0.897, kill time
  0.959, gunned 0.807× (outside the 0.9 floor, as the scatter gun's 0.741×), inside the envelope in every territory.
  Bloom (envelope): attrition 1.173 in Compact space and kill time 1.046 in the Compact–Hegemony border (outside,
  as the rail driver's 1.293 and 1.153), inside the envelope in every territory. Refit parity: Hegemony ×1.097 on
  the Needle gun against the Compact's ×1.116; the Bloom ×1.088.
- `tests/tools/primaries.mjs` (from the spec's prototypes): each ranked common primary for each playable side at its
  rank, the worst of each figure and where, both shapes, its gain, the envelope, `--squad` for the mates.

### Tests re-pinned on purpose

No seeded kit or plan moved: no pinned elite, pilot, mate or wing kit in the suite lies past a gate, and the sectors
1–6 plan digests (`tests/curve.test.js`) are unchanged. Re-pinned for the new numbers and the new item:

- `tests/arsenal.test.js`: the flak's numbers and `PRIMARY_IDS` (the Needle gun after the rail driver).
- `tests/weapons.test.js` (the recharge test, now on the flak at level 5: 3 charges, 3 s) and
  `tests/secondaries.test.js` (a level-5 flak arms 3 charges, not 6).
- `tests/elites.test.js`: `KIT_SCALE.flak` 0.3.
- `tests/allyelites.test.js`: `ALLY_KIT.primary` is the three roster guns (not every common primary).
- `tests/elitewaves.test.js`: the kit budget test draws sector 12's kits (the new guns open).
- `tests/matchups.test.js`, `tests/dock.test.js`, `tests/hangar.test.js`: the Needle gun is kinetic, in the dock's
  kinetic list and with its matchup line.
- `tests/rankui.test.js`: a rank's unlocks include the common gun of that rank.
- `tests/audio.test.js`: the `needle` sound.

### Notes

- The enemy gate's "sector 7" is `planWaves`' sector, which is the curve's place (`sector.curve`, behind the sector
  number after a fleet battle), as every other gate there; it never opens a gun early. The Encounters line and the
  changelog say "sector 7" as the other gates' lines do.

## Built: PR 2 (`arc-caster`; the Arc caster)

§1 as written, for the player, the wing and the enemies §6 names (strafers from sector 9, allies from your rank 3,
named regulars and veterans). No number of the gun was tuned: every band held for all three sides at the specced
figures, with and without squadron mates.

### Where it lives

- `src/sim/arc.js` (the leaps), `broadphase.js nearestFoe`, `guns.js CHAIN_FINDS` and `followOn`; `world.js` only
  passes `leaps`, `leap` and `falloff` to the bolt and calls `leap` when the struck ship's layers go down.
- `src/render/jagarcs.js`: a pool of jagged lines, one draw. It is written so the penetration missile's chain
  (`chainarc.js`, PR #329) can be drawn by it: whichever merges second should make that file a call to it.
- `tests/arcsim.test.js` (the leaps; `tests/primariessim.test.js` stays the darts').

### What the game had changed since 7 December, and how it was read

- **A leap takes only what your gun could hurt:** it passes over closed and shielded parts, a jammed gear, a ring, a
  sealed boss hull and ships still jumping in (bigger parts and honest targeting, capital sections in turn).
- **Rivals asking for quarter or a one on one:** your leaps pass over a rival who is yours to answer (asking, calling
  you out or holding fire), and in a one on one over everyone but that rival, since downing anyone else ends it (as the
  drone pack holds its fire). Your wing's pass over a rival you have terms with (as their own guns do) and a bounty's
  ace.
- **Fleet battles:** your leaps reach capital parts at your halved fire; your wing's do not (only you and the bombers
  break them).
- **"The first ship it hurts"** is read as the hit taking something off the ship struck: a hit an aegis bubble soaks
  whole leaps nowhere.
- `KIT_HOMING` is now `KIT_LANDS` (what a kit gun lands over its budget), as the arc's is not homing: **0.67** for an
  enemy (at a weaving player beside two wingmen it lands x0.67 the pulse blasters' uncut; x1.006 with it).
- **Allies take a cut of their own, `KIT_ALLY_LANDS.arccaster` 1.5.** The arena test (`tests/allyelites.test.js`)
  reads the arc x0.89 to x1.08 the pulse blasters, but in a real squadron sector
  (`tests/tools/wingfire.mjs`, paired fight by fight) an uncut wing shot down x1.28 (elite) and x1.24 (regular mates)
  what it does on the roster three. With the cut: x1.03 (elite), x1.06 (rookie and regular mates), x1.08 (veteran).
  The roster guns span x0.62 (scatter) to x1.25 (rail). `ELITE_WING_FIRE` and `MATE_FIRE` stand.
- The look: each leap holds 0.08 s and fades. The specced spark alone is hardly seen end on, so the first strike is
  drawn as lightning too: from the muzzle that fired to where the bolt ended, thinner and dimmer than a leap, held 0.14 s
  (past the next shot, so a held trigger does not strobe); a bolt that hits nothing runs out dimmer to the end of its
  reach. The pool keeps where each arc bolt went for this (`projectiles.js` `strikes`, read by the view only). Every
  arc has a rim in its side's colour laid over the picture, so the three still tell apart over ice.
- Boss fights have the arc among their loadouts (`tests/bosstimekit.js`); every boss stays in its band.
- The Beam carbine redesign (PR 4) is not built, so nothing here assumes it.

## Built: PR 3 (`ricochet`; the Ricochet gun)

§3 and the ricochet parts of §0, §6 and §7, for the player, the wing and the enemies §6 names (gunboats from sector
11, allies from your rank 5, named veterans). Rank 5, 1,000 credits.

### Numbers ruled after measuring (`tests/tools/ricochet.mjs`)

| | §3 | Built | Why |
|---|---|---|---|
| `bounceCone` | 60 | **120** | A dead-on hit mirrors straight back, so at 60 a slug almost never found a second ship: still packs of 2, 4 and 6 gave 0.00, 0.04 and 0.15. At 120: 0.49, 0.85, 0.96. A dead-on hit's glance now turns at least 60 degrees. |
| `range` | 800 | **820** | A still ship at exactly 800 was missed every time (a pool bolt does not fly its last part step). At 820 a dead-on aim hits at 100, 200, 400 and 800, 20 of 20 each. |
| `BOUNCE_FINDS` | 0.5 | **0.25** | Scripted hands in squadron attacks (sectors 4, 8, 12): a slug that hit a ship hit a second 0.26 (average, level 3) and 0.18 (good, level 5), a third 0.12 and 0.09. A lone ship: never. |
| `damage` | 25.5 / 45 | **29.5 / 55** | Holds the modelled damage a second with the lower find rate. On one ship: 165 a second at level 5 (the pulse blasters 192). |

`bounceReach` stays 260. A longer reach finds more (450: 0.28 to 0.35 second ships): the owner's call.

### Rulings

- **A structure stops the slug,** as it stops any bolt. §3 lists what it bounces off (ships, rocks, hulks, props, flung
  debris, the ground); a slug bouncing off a structure it had just damaged would strike it twice.
- **Off a rock or the ground, only foes on the near side of the surface** are taken.
- **A bounce takes only what your gun could hurt,** and keeps the arc's rules about rivals and capital parts
  (`sim/passes.js`, now shared by both).
- **Kit budgets.** Enemy: `KIT_LANDS.ricochet` 1.25 (uncut a gunboat lands x1.252 the pulse blasters on a weaving you;
  x1.001 with it). Allies: `KIT_ALLY_PACK.ricochet` 1.75, what bounces find in a held pack over what `followOn` counts
  (uncut x1.50 to x1.97 by accuracy; with it x0.85 to x1.12), and `KIT_ALLY_LANDS.ricochet` 1.37 for real sectors.
  `wingfire.mjs`, shot down against the roster three: elite wingman x1.09, mates rookie x0.96, regular x0.98, veteran
  x1.03 (roster guns span x0.62 to x1.25); taken off x1.07 to x1.18. `ELITE_WING_FIRE` and `MATE_FIRE` stand.
- **The look.** The chunky slug and a spark alone did not read, least over ice. `render/slugtrails.js` draws each live
  slug's tail, the leg a slug leaves where it met something or after a bounce (0.24 s), and a star of spikes at the
  turn, all solid with a hot core: copper yours, red an enemy's, the ally colour your wing's. The first leg of a shot
  into empty space leaves nothing.

### Where it lives

`src/sim/ricochet.js` (the bounce), `src/sim/passes.js`, `guns.js BOUNCE_FINDS` and `followOn`, `world.js
collideBolts` (ship, rock and ground), `tests/ricochetsim.test.js`.

## Built: PR 4 (`beam-carbine`; the Beam carbine redesigned)

§5 for the player (side gear has no carrier). Every Compact band holds, none loosened, and §5's damage, rate, warm-up and
range stand. **One number is tuned: `speed` 4000 to 3850** (see Rulings).

### The bands, re-measured (`tests/tools/primaries.mjs beamcarbine --squad`, the worst of each as a share of its limit)

A ceiling breaks above 1, a floor below 1. "main" is the focusing carbine before this change (`edcc2b0`).

| Band (limit) | main | built | built with the refractor |
|---|---|---|---|
| Attrition (ceiling), solo and mates | 0.894 | 0.887 | 0.885 |
| Kill time (ceiling), solo | 0.984 | 0.977 | 0.974 |
| Kill time (ceiling), with mates | 0.997 | 0.989 | 0.987 |
| Step (ceiling 1.08), solo | 0.991 | 0.996 | 0.996 |
| Step (ceiling 1.08), with mates | 0.993 | **0.999** (1.079 of 1.08) | 0.999 |
| Gunned (floor 0.9), solo | 1.054 | 1.014 | 1.012 |
| Gunned (floor 0.9), with mates | 1.052 | 1.013 (0.912 of 0.9) | 1.011 |
| Upgrades (floor 3), solo | 1.077 | 1.225 | 1.220 |
| Upgrades (floor 3), with mates | 1.054 | 1.200 | 1.195 |
| Gain over the pulse blasters | x0.987 | x1.005 | x1.0085 |

- The closest is the step with mates: a tenth of a percent left.
- This replaces "For the owner"'s closest margins (kill time 0.992, gunned 0.910): the game has moved since 7 December.

### What it lands (scripted hands, beside the pulse blasters)

`tests/tools/killtime.mjs --hits`, a still dart, nose wandering 3 degrees; the hit rate at 100 / 200 / 400:

| Gun | Level 3 | Level 5 |
|---|---|---|
| Pulse blasters | 63 / 61 / 56% | 64 / 61 / 55% |
| Beam carbine | 65 / 65 / 64% | 65 / 65 / 65% |

Seconds to kill at sector 8's toughness, 3 degrees (`killtime.mjs dart,gunboat,reaver`):

| Raider | Pulse L3 / L5 | Beam L3 / L5 | Focusing carbine L3 / L5 |
|---|---|---|---|
| dart | 0.8 / 0.7 | 0.5 / 0.4 | 0.4 / 0.3 |
| gunboat | 3.9 / 2.9 | 3.7 / 2.6 | 3.2 / 2.4 |
| reaver | 3.2 / 2.4 | 3.1 / 2.2 | 2.6 / 1.8 |

The new carbine kills a lone raider a little slower than the focusing one did (no x1.8), and still faster than the pulse
blasters. In the model it gains on the old one over a wave, as the warmth is kept from ship to ship.

### Rulings

- **`speed` 3850, so that the beam hurts as far as it is drawn.** A pool shot's last part step is not hit-tested
  (`projectiles.js step`), so at 4000 the carbine hurt nothing past 400 of its 450; at 3850 its seventh step ends at 449.
  The fault is in the pool, for every gun, and is left (see the backlog).
- **One muzzle, the middle of the guns** (`sim/pivots.js gunCentre`); the view draws the beam from your nose.
- **The beam lies along the aim of the last tick fired; the sim's strikes give only its length.** The ticks are not drawn; a tick a mirror plate or a
  refractor turns back is drawn as before.
- **The HUD had no weapon chip,** so the warmth bar is its own `BEAM` row above the secondaries.
- **Only the warm core is bright enough to bloom.** A brighter beam washed to white over ice and glared over space.
- **No muzzle flash or per-shot zap:** the beam and its hum say it.

### Where it lives

`src/sim/guns.js` (`warmed`, `stepPrimary`), `src/render/carbinebeam.js`, `src/render/actors.js`, `src/audio/audio.js`
(`setCarbine`), `src/ui/hud.js` (`warmthOf`), `tests/carbinebeam.test.js`, the `beam` shot and the `carbine` gpuframe
scene. GPU: 5.2 ms on High in that scene (5.3 before), 2 more draws.
