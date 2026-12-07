# Allies: wingmen you call, a patrol you meet, a freighter you save

Designed 2026-11-23, after the routes and planets designs. Revised 2026-11-24 with the owner's review: allies on
planet surfaces, wingmen that fight on their own, elite allies, wingmen in every player ship, a redrawn Wingman
drone, and the beacon as a consumable (see `2026-11-24-consumables-design.md`). **Approved by the owner on
2026-11-24**, with the designer's calls.

Each choice is marked *(Owner)* when the owner made it and *(My call)* when the designer did. The designer's calls
the owner has not yet seen are gathered at the end, under "Calls for the owner to check".

## Intent

The owner's words:
- "we need some kind of game design for friendly ships (when they appear, whether its by chance, or we can call them
  (as a single use?)"
- On how wingmen behave: "We don't want it to act as another drone."

The why: today every ship in a sector except yours is hostile. The nearest thing to an ally is the Wingman drone
module (`ITEMS.drone`, `stepDrone` in `src/sim/world.js`, `src/render/drone.js`): a glowing octahedron eased onto a
fixed station beside you that fires at `player.target`. Nothing can hit it and nothing fights it. Allies should be
ships: they fly, they draw fire and they can be lost. They should also fight like pilots with minds of their own, not
like a second drone on your wing. They come both ways the owner named, called and by chance. *(My call: both ways.)*

## Goals

1. **Called:** the **wing beacon**, a consumable (consumables design). Select it with R and press F, and two wingmen
   warp in for about 40 s, or until they are shot down. It works in space and on a planet's surface. *(Owner)*
2. **By chance, on the route:** an **Allied patrol** twist. Two wingmen fly with you for the whole sector, down to the
   surface too, and the twist's reward is a cut, not a bonus.
3. **By chance, mid-sector:** a **Distress call**. An allied freighter drops out of warp under attack. Keep it alive
   until it jumps, and it pays a bonus.
4. **They fight on their own.** A wingman turns on whoever shot it, roams the fight hunting enemies, and only flies
   with you when nothing is left to fight. Your target is a nudge, not an order: a hunting wingman favours the enemy
   the HUD brackets over others nearby. Each wingman has its own temperament, so no two act alike. *(Owner)*
5. **Sometimes an elite.** An arrival is sometimes one elite wingman in place of two, carrying a kit from your own
   roster. *(Owner)*
6. **Readable at a glance.** Allies have their own colour, their own HUD markers and a small roster of their hull.
7. **Help, never carry.** Allies make a fight easier, and your own guns still win it.

## Non-goals

- **Orders, formations to pick, or ally upgrades.** There is no orders menu; your target only nudges a hunting
  wingman. *(My call)*
- **Allies that last between runs:** no crew, no levels, no names kept from run to run. *(My call)*
- **Changing what the Wingman drone does.** Its behaviour stays exactly as it is; only its look is redrawn (see
  "The Wingman drone, redrawn"). *(Owner)*
- **Allies picking up drops.** Hull patches, chips and consumables are yours alone.
- **Wingmen attacking ground targets.** On a surface they fight the flyers; the ground targets stay yours, so the
  surface objective stays your job. *(My call)*

## Anti-goals: failures even if everything works

- **A wing that wins the fight for you.** If a sector can be cleared by circling while the wing works, they are too
  strong.
- **A wing that acts as one more drone:** glued to a station beside you, firing at whatever you target. *(Owner)*
- **Mistaking an ally for an enemy,** or the other way round, in a furball or at the edge of the screen.
- **Friendly fire.** Your shots never hurt an ally, and theirs never hurt you.
- **A wing that hides the enemy.** Allies never crowd your view or the HUD.
- **Babysitting you didn't choose.** A wingman needs no protecting. Only the freighter asks for that, and losing it
  costs nothing but its bonus.

## Constraints

- **Everything comes from the seed:** the wingmen's ships, liveries, callsigns and temperaments, the elite rolls, the
  patrol and the distress call, each from its own `createRng(seed).fork(...)` stream, so the existing streams
  (`waves`, `drops`, `ace`…) are not shifted. Elite allies' kits come from a fork of their own, `wing kits`, so a kit
  never shifts a plain wingman's draws. *(My call)* A beacon press is player input like any other.
- **The sim stays node-testable.** The wing's behaviour is pure, in a new `src/sim/wing.js` beside `ai.js`, with no
  DOM or WebGL. No import cycles (`tests/imports.test.js`): `wing.js` may import from `ai.js` (the pull-up, below),
  and `ai.js` reads the wing as data and never imports `wing.js`.
- **Saved progress** gains nothing of its own: the beacon is a consumable, so its count lives in the consumables
  stock (consumables design), which `mergeProgress` repairs.
- **Each PR has a CHANGELOG `[Unreleased]` entry,** and the README describes allies. This is new, backward-compatible
  behaviour: the next release is a **minor** bump.
- **The naming clash:** `ai.js` already says "ally" for an enemy's fellow enemies (`ALLY_RANGE`, the shield drone's
  "allies"). In code the player's side is the **wing** (`sim.wing`, `wing.js`, owner `'wing'`); on screen, "wingmen"
  and "allies". *(My call)*

## Approaches

- **Where allies live in the sim:**
  - A. In `sim.enemies` with a side flag. Every one of the ~30 loops over `sim.enemies` in `world.js` (targeting,
    waves, the HUD arrows, wards, the objective, `raze`) would need a side check, and each one missed is a bug.
  - **B. Their own list, `sim.wing`, with their behaviour in `wing.js`, picked.** The enemies' loops stay as they are,
    so allies get no enemy arrows and can't be targeted or warded without anyone writing a guard. Only "what does an
    enemy attack" and "what can an enemy shot hit" change. *(My call)*
  - C. Drone-style escorts, eased onto stations and never hit. Cheapest, but they can't draw fire or be shot down,
    which is half of what makes them allies.
- **How you call them:**
  - **A. A consumable, used with the consumables key, picked.** *(Owner, in the consumables design)* It costs no
    module slot and shares one key, F, with every other consumable.
  - B. A module with a cooldown. That is the Wingman drone again, and it takes a slot.
  - C. Route cards only. Calling them was half the owner's ask.
- **How a wingman picks what to do:**
  - **A. Its own fight first, then hunting with your target as a nudge, then your wing, each with a temperament,
    picked.** *(Owner)* They read as pilots, and no two act alike.
  - B. An engage order led by you: clear your tail, then your target, then its own attacker, then formation. It works,
    but it is a drone with more hull: it acts only as your extension.
  - C. A fixed formation that fires at what crosses its nose. Cheapest, and the least alive.

## The design

### Wingmen

- **Their ships** *(Owner)*: drawn **evenly at random from every player ship type** in `SHIP_IDS` / `SHIPS`
  (`src/sim/progress.js`), from the wing's stream, with no weighting toward the newest. Today that is the Wayfarer,
  Interceptor and Gunship; the ships design's Tender, Nightjar and Mattock join on their own once they are in
  `SHIP_IDS`. A plain wingman flies its ship's stock guns: `planShip(rng, shipId)` with no loadout, which gives a
  player design the pulse blasters' muzzles. An elite carries its kit (below).
- **Their livery:** a new `ally` faction in `src/gen/palettes.js`, painted worn like yours, its glow and hull rim the
  **ally colour**, a deep azure (about `0x3d8bff`). *(My call)* The code already makes blue your side's colour: your
  glow is a pale cyan (`0x8fe8ff`–`0x9fd8ff`), so is the drone's (`0x8ff0ff`), and the readable-enemies design keeps
  every enemy type clear of it. Allies take a deeper, more saturated blue of that family, distinct from all eight
  `TYPE_COLORS`. They wear the rim (`RIM_STRENGTH`) as enemies do, so they read against black; your ship stays
  unrimmed. Violet (`0xb070ff`) and the shield drone's `TETHER` sit near that blue, which is why the HUD marker
  carries a shape as well as the colour.
- **Callsigns:** short, original call signs drawn from the wing's stream (for example WREN, DUSK, HALYARD, TEAL).
  *(My call)*
- **Toughness:** a hull of about 80 and a shield of about 40 with a standard shield's regen. Their hull and damage
  rise with the sector at half the rate of the enemies' `difficulty`, so they fade from strong to supporting as a run
  goes on. *(My call)* The ship's own multipliers do not change a wingman's hull: a Gunship wingman is as tough as a
  Nightjar one, so the draw changes the look and the flight, not the strength. *(My call)*
- **Their flight:** a real flight state (`createFlightState`) with the tuning's stock flight numbers times their ship's
  `SHIPS` speed, turn and boost multipliers. Your Engines and Boost upgrades don't carry over, so the wing grows only
  with the sector, at the half rate below. *(My call)* Their boost never runs out, so they can always catch up, and they avoid
  rocks and bodies with the enemies' `avoidance`. They never bump you or each other: within about 15 they push apart,
  as `separation` does for enemies. *(My call)*
- **Their guns:** bolts with the drone's firing logic (`trigger`, `leadTarget`): about 4 a second, 6 damage, a reach
  of 450 and a 6° fire cone, with `damageKind` energy so matchups apply. Their bolts are owner `'wing'`. *(My call)*

### How a wingman fights *(Owner)*

A wingman re-picks what it is doing every so often (its temperament's re-pick time) and takes the first of these
that applies. It keeps its current choice unless a better one clearly beats it, so it never flickers.

1. **Its own attacker.** The enemy that last hurt this wingman, within the last ~3 s, while it is alive, targetable
   and within ~600: the wingman turns to fight it. For this, enemy shots carry their shooter's id (`source`), as a
   mortar's mines already do (`ordnance.js`); bolts, missiles and blasts gain it. *(My call: the 3 s and 600.)*
2. **Hunting.** It roams the fight looking for enemies. It picks the targetable enemy nearest to it within its
   temperament's roam distance of you. **Your target is a nudge:** the enemy the HUD brackets (`player.target`)
   counts as if it were about 0.6× as far away, so a hunting wingman favours it over others nearby, but a wingman far
   from it fights what is near. *(Owner: the nudge; My call: the 0.6.)* Two more weights, so a wing spreads out *(My
   call)*: an enemy another wingman is already on counts as 1.25× as far, and a bounty's ace is skipped unless it is
   your target or it shot this wingman (an ace's bounty is the player's prize; see Scoring).
3. **Flying with you.** Only with nothing to fight, it flies to a loose spot about 40–90 from you: ahead, left,
   right, behind or above, led a little so it banks and lags like a ship. It holds the spot for its linger time,
   then re-picks one. While it flies with you it fires only at an enemy that crosses its narrow nose cone. The owner
   knows a wingman behind you is hard to see; its edge arrow and the roster still show it. *(Owner)*

There is no "break to clear your tail" rule and no "your target first" rule. *(Owner)*

**Temperament** *(Owner)*: each wingman gets one, drawn once from the wing's stream when it arrives. Ranges are
intent; the builder tunes them. *(My call: the ranges.)*

| Trait | Range | What it changes |
|---|---|---|
| Roam | 500–1000 | How far from you it will hunt; past roam + 300 it drops its fight and comes back |
| Re-pick | 0.4–1.0 s | How soon it reconsiders its target or its spot |
| Linger | 3–8 s | How long it holds a spot on your wing before picking another |
| Spot | ahead, left, right, behind or above | The spot it picks half the time when it flies with you |

Within one wing the spots are drawn without repeats, so two wingmen never share a favourite. *(My call)*

**Limits** that hold whatever the temperament:
- **It never attacks a hidden enemy:** a dormant mimic, a veiled veilwing, or anything else `targetable` (`ai.js`)
  refuses. A scanner pulse (consumables design) marks hidden enemies for you; it does not make them fair game for
  the wing. *(My call)*
- **When you cloak,** they fight on. The enemies lose you and turn on them (below), so the cloak and the wing work
  together. *(My call)*

### On planet surfaces *(Owner)*

- **Allies fly on surfaces too.** A beacon works on a surface, and an Allied patrol comes down with you.
- **Their flight there:** `stepAtmosphere` in place of `stepFlight`, with the same pull-up enemies use (`pullUp` in
  `src/sim/ai.js`), so a wingman climbs before terrain and never slows below its stall margin. Today `pullUp(ship,
  sim, c)` reads an enemy's flight numbers from `ROLE_STATS[ship.role]` and its goal from `goalOf` (the player or a
  lured creature's flare). It is generalised to take the ship's flight numbers and its goal from the caller, and
  exported, so `wing.js` calls it with a wingman's own numbers and its goal: the enemy it fights, or its spot on your
  wing. The enemies' calls keep today's results; the existing low-flight and pull-up tests prove it. *(My call: the
  shape of the change.)*
- **What they fight there:** the flyers only (see Non-goals). Enemy ground defences still hurt them with their shots,
  but never pick them as a quarry: ground targets stay on you, as the quarry rules below say.
- **Across a descent and a climb-out:** the wing out at the time goes with you. `foldLeg`'s `carry` holds each
  wingman (its ship, callsign, temperament, hull, shield, kit, and for a beacon wing its seconds left), and they
  arrive beside you on the next leg. A beacon wing's timer runs on across legs. *(My call)*
- **The Distress call's freighter stays a space event.** It already comes only in sectors that are not planet
  sectors. *(My call)*

### Elite allies *(Owner)*

- **Odds:** each time allies arrive (a beacon wing, or a patrol on arrival), the arrival is elite with odds of 1 in 4
  in sector 1, rising to about 1 in 2 by sector 6: `min(0.5, 0.25 + 0.05 × (sector − 1))`, rolled from the wing's
  stream. *(Owner: the odds; My call: the formula.)*
- **Count:** one elite replaces two plain wingmen. An elite arrival brings half the wingmen, rounded up, never fewer
  than one: a beacon's two become one elite, and so does a patrol's. Each arrival rolls on its own, so a beacon fired
  on a patrol leg, when both arrivals are elite, gives 2 elites instead of 4 wingmen. *(Owner: the rule; My call:
  reading "a beacon on a patrol leg gives 2 elites instead of 4" as both arrivals rolling elite.)*
- **Kit:** a random **primary, secondary, module and shield** from the player's own `ITEMS`, at a random level,
  drawn with the enemy elites' kit picker (`planKit` in `src/sim/kits.js`). *(Owner)* The picker gains an ally pool
  in place of the role rows *(My call)*:
  - primary: any of `PRIMARY_IDS`; secondary: any of `SECONDARY_IDS`; shield: any of `SHIELD_IDS`;
  - module: any of `MODULE_IDS` except the cloak and the Wingman drone, as `KIT_MODULES` leaves them out for enemies
    (a cloaked ally just leaves the fight, and a drone of a drone is clutter);
  - one level for the whole kit, 1 to 5 evenly, as a kit carries one `level` today.
- **How it fights its kit:** through the shooter-agnostic firing code the elites design delivered, with owner
  `'wing'`. Each secondary fires by the mirror of the enemy rules in the elites design (its table under "Enemy
  secondaries"), with the wingman's current enemy in your place: a seeker locks while that enemy sits in its nose
  cone within ~600, flak fires when it is ahead within ~400, and so on. Flares go when an enemy missile closes on it,
  repair at half hull, overdrive while it has an enemy in reach, and an EMP when its enemy sits inside the pulse.
  *(My call)*
- **Its numbers:** its primary through `kitShot`, at `KIT_DPS` times a plain wingman's bolt damage per second; its
  secondaries at their level, scaled as `kitSecondaryStats` scales an enemy's, with the wing's damage growth in
  place of the enemies' difficulty, and one charge. Its shield is the item's capacity, regen and delay at its level,
  times 0.8 (a plain wingman's 40 against a standard shield's 50). *(My call; the builder tunes them.)*
- **Toughness:** hull 1.5× a plain wingman's, about 120 against 80. *(Owner)*
- **Look:** its own elite tell, in the ally colour: azure wingtip strobes and an azure rim that slowly pulses
  brighter, the mirror of the enemy elites' white strobes and pulsing type-colour rim. *(Owner: an elite tell in
  the ally colour; My call: its shape.)* Its ship carries its kit's hardware, built by `hardwareParts` from the kit as
  a loadout, as yours shows what you fit. *(My call)*
- **On the HUD:** its kit is named as an enemy elite's is: "ELITE · RAIL · SWARM · REPAIR · BULWARK" on its roster
  line, and under its chevron marker while it is within about 400. *(Owner: named as for enemy elites; My call:
  where.)*
- **Scoring:** as any ally's (below).

### Friend and foe in the sim

- **Shots:** `foesOf('player')` and `foesOf('wing')` are the enemies only, so your bolts, beams, blasts, nova and EMP
  pass through allies, and theirs through you. `foesOf('enemy')` becomes you, the wing and the freighter: enemy bolts,
  missiles, mines and blasts hurt allies.
- **What an enemy attacks:** today every behaviour flies at `target(sim)`, which is you. That becomes a **quarry** per
  enemy, re-picked about every 1.5 s: the nearest of you and the live allies, with your distance counted at about
  0.6×, so enemies prefer you but the ones near a wingman turn on it. While you are cloaked, you are not a candidate.
  The consumables design's **decoy** is one more candidate in the same quarry, built on it rather than beside it.
- **Which roles take a quarry:** darts, strafers, rammers, gunboats and frigates (whose missiles home on the quarry).
  The rest stay on you, because their mechanics are built around your ship: snipers (the beam's line test),
  minelayers (they cross your path), leeches (the latch drains your shield), jellies, spores, mimics, the newer
  creatures, the bosses and their parts, hostile satellites and ground targets. *(My call: adjusted from "enemies
  target allies too"; the builder may widen it once it works.)*

### Scoring and balance

- **An ally's kill** scores a quarter of the role's `POINTS`, with no combo: it neither raises nor resets it. It does
  not count toward your kills or the Encounters defeats. Drops fall as for your kills, from the `drops` stream.
  *(My call)*
- **A boss an ally finishes** still clears the sector: the gate opens and the clear bonus pays in full; only the
  boss's kill points are reduced. *(My call)*
- **A bounty's ace an ally finishes** pays half the bounty. *(My call)*
- **Not assisted:** `run.assisted` stays a debug-key flag (`src/main.js`), so a run with allies sets a best score like
  any other. *(My call)*

### The wing beacon (called)

- **A consumable** *(Owner)*: the beacon is one of the consumables in the consumables design, at 250 credits in the
  hangar's Consumables section and 1.25× that (315) in the warp shop. It follows that design's rules: carried within its limits
  (three kinds, at most 3 of each), its count kept in the consumables stock between runs, unused ones going back to
  the stock when the run banks. The old beacon rules (its own Q key, at most 2 held, a saved beacon count of its own,
  bought only between runs) are gone.
- **Using it:** select it with R and press F *(Owner)*. It works in a space leg or on a surface, in the arrive, wave,
  breather and boss phases. While a beacon wing is out, a press only says "WING ALREADY OUT" and spends nothing, as
  every consumable that would do nothing is refused (consumables design). *(My call)*
- **The wing:** two wingmen warp in with a flash about 60 behind you (on a surface, they drop in from above and
  behind you): "WING ON STATION · 40 S". With 5 s left, "WING BREAKING OFF"; at 0 the survivors warp out. A descent or
  a climb-out takes them with you (above); a warp at the gate ends the wing, and the beacon stays spent. *(My call)*
- **Sometimes one elite** in place of the two (Elite allies).

### The Allied patrol twist (by chance, on the route)

- **The twist:** a sixth `TWIST_IDS` entry, `patrol`, "ALLIED PATROL", drawn from sector 2 as the others are.
- **Its reward is −30%:** the patrol takes a cut of the sector's credits, so the route stays a choice (a twist with
  pure help and no cost would win every time; routes design, Anti-goals). *(My call: negative, not zero, at 30%.)* As
  with every twist reward, it applies only if the sector is cleared. `twistReward` rounds it toward zero, and the
  card's reward line reads "−30%".
- **In play:** two wingmen (or one elite) are with you from arrival ("ALLIED PATROL · TWO WINGMEN FLY WITH YOU", and a
  HUD tag) and fly the whole sector; one shot down is gone for the sector. A beacon fired in a patrol sector adds its
  own arrival, up to four wingmen.
- **In a planet sector** the patrol comes down with you and climbs out with you, with the hull it had, carried in
  `foldLeg`'s `carry` *(Owner)*. Twists otherwise play out in space legs only (routes design); the patrol is the one
  twist that follows you down, because it is a wing, not a condition of the sector.
- **The seed:** adding an id to `TWIST_IDS` changes which twist a seed draws. Runs are not saved mid-route, so nothing
  stored breaks, but a known seed's route changes once this ships.

### The Distress call (by chance, mid-sector)

- **When:** in sectors that are not planet sectors, from sector 2, with odds of 1 in 4, decided from the sector seed
  (`fork('distress')`). It comes at the start of a wave drawn from the same stream, never the first. *(My call)*
- **What happens:** "DISTRESS CALL · PROTECT THE FREIGHTER". An allied freighter drops out of warp about 350 from you,
  off to one side. A raid group of two to four arrives with it, drawn from the sector's mix **among the roles that take
  a quarry** (below), with the mix's odds renormalised over them, and darts when the mix has none, so every raider
  can actually go for the freighter. *(My call)* The group belongs to the wave, and its quarry is held on the
  freighter until the freighter jumps or dies. The wave's other enemies may choose it as they would a wingman.
- **With a twist:** a distress call may come in a sector with any twist. An ion storm slows every shield on your side,
  the freighter's and the wingmen's too; with an Allied patrol, the freighter's bonus is paid in full and the patrol's
  cut applies only to the sector's own credits, as twist rewards do today. *(My call)*
- **The freighter:** a new `freighter` design in `src/gen/shipplan.js`'s `DESIGNS`, in the ally livery: a long cargo
  spine, clamped pods and heavy engines, about radius 10. It is slow (top speed about 25), has no guns, and flies a
  straight line away from the fight. Its hull is 220 and its shield 60 (first planned as about 500 and 100: see the
  Built notes' toughness call), its hull scaled as the wingmen's is. *(My call)*
- **It jumps after about 40 s** ("FREIGHTER SAFE"), with a countdown on the roster. It pays **about 50 + 50 × the
  sector in credits**, half a bounty (`bountyFor`), kept like chips (banked even if you die later). It drops a hull
  patch as it goes, and its consumable goes straight into your carry with no pickup, as a boss's does (consumables
  design, Drops), so a warp-out before the jump still pays it. It never touches score, as twist rewards don't. If
  you warp out first, it counts as safe. *(My call; the consumable is the owner's, in the consumables design.)*
- **If it dies:** "FREIGHTER LOST". Nothing is lost but the bonus.
- **Wingmen and the freighter:** a wingman's own attacker comes first as always; while the freighter is under
  attack, an enemy shooting it counts as if it were about 0.8× as far away for a hunting wingman. *(My call)*

### Readability

- **Markers in view:** each wingman has a small open chevron above it in the ally colour, with its callsign; an
  elite's chevron is doubled. The freighter has a bracket box with its hull. These shapes are unlike the enemy target
  bracket, the ace marker and the ground-target markers. *(My call)*
- **Off screen:** an ally edge arrow in the ally colour within about 1500, and the freighter's at any range. The enemy
  edge arrows in `src/ui/hud.js` don't change, and never show allies, since allies are not in `sim.enemies`.
- **The roster:** a small panel at the left edge with a line per ally: its callsign, a hull-and-shield bar, an
  elite's kit line, and the beacon wing's seconds left or the freighter's seconds to its jump. It is hidden with no
  allies. Their bolts are tinted in the ally colour. The beacon's count shows in the consumables panel (consumables
  design), not beside the modules. *(My call)*

### The Wingman drone, redrawn *(Owner)*

- **Today:** `src/render/drone.js` draws a spinning octahedron of radius 0.9 with a pulsing halo, in `DRONE_COLOR`
  (`0x8ff0ff`).
- **Redrawn as a small craft** *(My call: the shape)*: a compact dart about 2.4 long, radius about 1.2, so it stays
  smaller than any ship (the smallest player ship, the Nightjar, is 2.2–2.6): a short fuselage with a lit sensor eye
  at the nose, two stub wings, one engine with a small flame. A dark hull with `DRONE_COLOR` glow lines and engine,
  unrimmed like your own ship, so it reads as yours and not as an ally (azure, rimmed) or an enemy. It is built from
  the ship kit's parts and shapes (`part` and the shapes in `src/gen/shipplan.js`) as one fixed design that draws no
  rng, and its halo stays, smaller.
- **Its heading** is the view's job: it faces along its motion and turns toward the target as it fires, worked out
  from `drone.prev`, `drone.pos` and `player.target`. The sim's drone has no heading today, and gains none.
- **The hangar's cradle** (the hangar-dock design's hardware table: "the drone docked in a cradle") docks the same
  craft, so the dock and the flight agree.
- **Its behaviour stays** *(Owner)*: `stepDrone`, its fixed station, its bolts at your target, owner `'player'`, its
  kills scoring in full. Nothing in `src/sim/` changes.

## Delivery

Each PR is playable on its own and merged when done. Each gets its own plan when its turn comes. *(My call: the
order.)* Allies come after the difficulty curve (`2026-11-24-difficulty-curve-design.md`) and after consumables PR 1,
which the beacon needs.

1. **Wingmen and the beacon:** `wing.js`, `sim.wing`, owner `'wing'`, `foesOf`, the enemies' quarry and shots'
   `source`, the fighting rules and temperaments, ally scoring; flight on surfaces through the generalised pull-up,
   and the wing carried across legs; the `ally` livery, rendering through the ships view's spawn events, markers and
   the roster; the beacon as a consumable. Tests: no friendly fire; a wingman turns on its attacker; the nudge
   (a hunting wingman picks your target over an equal one, and the nearer one over a far target); flying with you
   only with no enemy in roam; two wingmen's temperaments differ; quarry odds; a wingman over terrain clears it; the
   enemies' pull-up unchanged; scoring.
2. **Elite allies:** the odds and the count, the ally kit pool in the picker, the fire rules, the tell, the kit's
   hardware and the HUD kit line. Tests: the odds per sector, the halving, a kit always has all four pieces and never
   the cloak or the drone.
3. **The Allied patrol twist:** the twist and its negative reward line, arrival, the HUD tag, the hull across legs,
   and coming down with you.
4. **The Distress call:** the freighter design, the event planned from the seed, the raid group, the jump, and its
   reward banked in `run.js` as a bounty is.
5. **The Wingman drone, redrawn:** render-only, so it can go in any time.

The consumables design's decoy (its PR 4) builds on PR 1's quarry.

## Left to the builder

- Every number above (hull, damage, ranges, the temperament ranges, the 0.6× weights, odds, timers), tuned in play
  against "help, never carry".
- How a wingman leads its spot, and the hysteresis that keeps it from flickering between choices.
- How the wing crosses legs in the carry, and how the beacon reaches the sim through the consumables.
- The roster's placement and look, matching the HUD.
- The freighter's construction and its line out of the fight; the drone craft's exact parts.
- A debug key to spawn a wing, an elite wing or a freighter (marking the run assisted, as the spawn keys do).
- Anything marked *(My call)*, changed with a ledgered reason.

## Calls for the owner to check

Decided by the owner on 2026-11-24 and not repeated here: allies on surfaces; the fighting order (its attacker,
hunting with your target as a nudge, flying with you) with a temperament each; elite allies' odds, count, kit,
toughness and tell; their ships from every player ship, evenly; the drone redrawn with its behaviour kept; the beacon
as a consumable on F.

Still the designer's calls:

1. **Both ways:** allies are called (the beacon) and come by chance (the patrol and the distress call).
2. **The beacon wing:** about 40 s; one beacon wing at a time; it follows you down to a surface and back with its
   timer running; a warp ends it.
3. **The patrol twist:** a reward of **−30%** (not zero); the wing lasts the sector; up to 4 wingmen with a beacon;
   the new id changes known seeds' routes.
4. **The distress call:** non-planet sectors from sector 2 at 1 in 4; a 40 s window; 50 + 50 × the sector in
   credits, kept like chips, plus a hull patch and a consumable straight to the carry; safe if you warp first;
   nothing lost if it dies; its raid group only from the roles that take a quarry; it may come with any twist.
5. **The fighting rules' numbers:** 3 s and 600 for its attacker; the 0.6× nudge; enemies another wingman is on count
   1.25× as far; the ace skipped unless it is your target; the temperament ranges; spots never repeated within a
   wing; they fight on while you cloak; they never attack a hidden enemy, even one your scanner marks.
6. **On surfaces:** wingmen fight flyers only and leave ground targets to you.
7. **Which enemies attack allies:** darts, strafers, rammers, gunboats and frigates only, preferring you at a 0.6×
   distance weight; everything else stays on you.
8. **Scoring:** an ally's kill pays a quarter of its points, with no combo and no kill or Encounters credit; drops
   still fall; a boss's clear bonus pays in full; an ace an ally kills pays half its bounty; a run with allies still
   sets a best score.
9. **The look:** player ship designs in a worn **deep azure (~`0x3d8bff`)** livery with a rim; callsigns; the
   freighter as a new ship design; a wingman's hull does not follow its ship's multipliers, and it flies the stock
   flight numbers, not your upgraded ones.
10. **Toughness:** a hull of about 80 and a shield of about 40, rising with the sector at half the enemies' rate.
11. **Elite allies, the details:** the odds formula; "2 instead of 4" read as both arrivals rolling elite; the ally
    kit pool without the cloak and the drone; one level per kit, 1–5 evenly; the fire rules mirrored from the enemy
    elites'; its numbers; its kit shown as hardware; its kit line on the roster and under its chevron.
12. **The HUD:** chevron markers with callsigns, ally edge arrows, the roster panel, bolts tinted in the ally colour.
13. **The drone's new shape:** a small dark dart with cyan glow lines, unrimmed, about radius 1.2. Two flags on it
    stand: its bolts are owner `'player'`, so its kills score in full, which is inconsistent with the quarter for
    allies; and its name, "Wingman drone", sits beside "wingmen". Renaming it or reducing its score would be its own
    change.
14. **Code naming:** the player's side is `wing` in code, because `ai.js` already uses "ally" for enemies.
15. **Delivery order:** wingmen and the beacon, elite allies, the patrol, the distress call, and the drone redraw at
    any time.
16. **The drone's station** (found building PR 5): at rest it sits just outside the chase camera's view, so the
    redrawn craft shows mostly in turns. Pulling its station in (say 5 right, 2 up, 2 back) would keep it on screen.
    That is a sim change, so it was left as it is.

## Built

### PR 1: wingmen and the beacon

Numbers as above unless named here.

- *(My call, while building)* **Streams.** The wing draws only from its own `fork('wing')` stream and the quarry
  draws nothing, so calling a wing adds no draw to any other stream. Once it is out the fight goes differently, so
  the enemies' own draws come at other times; with none out every enemy's controls are as before (the pinned paths
  prove it).
- *(My call, while building)* **The beacon is refused once the gate is open, on the way down and while leaving a
  leg** (`gate`, `descend`, `leaving`: diving into the atmosphere or climbing out of it): "NO WING NOW", spending
  nothing. "With nothing to fight" was dropped as a refusal:
  the arrive, wave, breather and boss phases all take it.
- *(My call, while building)* A beacon wing all shot down frees the beacon at once: the next press calls a new wing.
- *(My call, while building)* **Toughness.** A wingman's shield recharges at 12/s after 3 s unhurt (an ion storm
  slows it as it does yours). Only the hull grows with the sector, at half the enemies' rate; its gun's damage grows
  at half their rate too. Its gun: 4 shots a second, 6 damage, a 450 reach, a 6° cone. Its flight numbers are fixed
  when it arrives (the stock numbers times its ship's multipliers).
- *(My call, while building)* At most 4 wingmen at once (`MAX_WING`), with the patrol's in mind.
- *(My call, while building)* **Scoring.** An ally's kill pays a quarter of its points times its rank (an elite's or
  ace's multiplier), rounded. `kill` events carry `by` (`'player'` or `'wing'`). The boss bonus is paid in full by
  the sector clear, whoever killed it.
- *(My call, while building)* **Wing fire against the scenery:** its bolts stop at domes and hurt rocks (raw,
  with no matchup), but pass through structures and ground targets, which stay yours (the wing's foes are the
  enemies off the ground); a derelict the wing breaks drops nothing. A fuel tank you set off never hurts the wing.
- *(My call, while building)* **A boss is fair game, its bulk an obstacle:** a wingman fights a boss and its parts,
  and flies round the boss's hull (out to its reach) and its solid parts as it does a rock, so it never rams it.
- *(My call, while building)* Dropped mines keep `source` -1 (`roomForMine` counts a tender's mines by it).
- *(My call, while building)* An enemy's EMP and contact attacks stay on the player only; a frigate's kit swarm
  still seeks the player, while its roster seekers and plain missiles go to its quarry.
- *(My call, while building)* While flying with you, a wingman still fires at a fair enemy crossing its nose.
- *(My call, while building)* The beacon sits before the scanner in `ITEMS`, so the consumables list reads repair,
  shield, overcharge, beacon, scanner.
- *(My call, while building)* `ENEMY_FINISHES` became `RIMMED_FINISHES`, since the `ally` finish is rimmed too.
- *(My call, while building)* The debug key is `Shift+B`: a beacon wing without spending one, marking the run
  assisted.
- *(My call, while building)* **The roster** sits at the left edge, centred, in the ally colour: a callsign, a hull
  bar under a thin shield line, and a beacon wingman's seconds left. *(Moved by the radar, 2026-11-24: it now tops
  the left column, above the radar and the gauges, so they never overlap; see the radar design's Built notes.)*

### PR 3: the Allied patrol

- *(My call, while building)* **The draw keeps today's twists.** A card draws its twist as before, from the first
  five; then a roll from a stream of its own (`hashSeed(seed, 'patrol', sector, route)`) makes one twisted card in six
  a patrol. The six twists share the twisted cards evenly (1 card in 12 each, where the five had 1 in 10), a card is
  still twisted one time in two (routes design), and a seed's cards keep the twists they had, except those a patrol
  takes. The design accepted that the new id would change known seeds' routes; this keeps the change to the patrol's
  own cards.
- *(My call, while building)* **One arrival path.** The beacon's arrival became `wingArrival(count, marks)` in
  `world.js`, and the patrol arrives through it too, so the elite roll (PR 2) goes in one place and applies to both.
  A patrol wingman is a wingman with `beacon: false`: the beacon's timer, its refusal and its warp-out never touch it,
  and the roster shows it with no seconds left.
- *(My call, while building)* **When it arrives:** as the sector's first leg is built (the space leg, or a sector
  with no planet), beside you as a beacon wing warps in, with the arrival's second line "ALLIED PATROL · TWO WINGMEN
  FLY WITH YOU". A later leg never brings a new one: the surface and the orbit get the wingmen the carry holds, so one
  shot down stays down. The debug `T` key rebuilds the sector from its space leg, so it brings a fresh patrol.
- *(My call, while building)* **The twist stays a space-leg twist.** As every twist's, its tag ("ALLIED PATROL ·
  −30%") shows in the space legs and not on the surface (`sim.twist` is null there); its wingmen come down through the
  carry (PR 1's), with their hull and shield, and the roster shows them. The cut is paid on the whole sector, surface
  included, as every twist's reward is.
- *(My call, while building)* **The cut:** `twistReward` rounds toward zero (`Math.trunc`), so −30% of 205 is −61;
  every gain rounds as before. The card's reward line reads "REWARD · −30% CREDITS", and the run summary's "From
  twists" row shows whenever it is not zero, so a cut shows as a minus. The warp shop's wallet counts it as the bank
  does, once the sector is cleared.
- *(For PR 2)* The arrival line says "TWO WINGMEN"; an elite patrol will need its own line.

### PR 4: the distress call

Numbers as above unless named here. The rulings in the design stand: it stays a space event; its raid comes only from
the roles that take a quarry; it may come with any twist, and an ion storm slows the freighter's shield (at the same
`ION_REGEN` as yours and the wing's).

- *(My call, while building)* **Streams.** The whole call is planned as the sim is built, from
  `createRng(seed).fork('distress')` (`planDistress` in the new `src/sim/distress.js`): whether, which wave, which side,
  the freighter's look, the raid's groups and each group's look, and the consumable it gives. No other stream draws
  for it. Spawning the raid still draws each raider's AI state from the sim's stream, as every spawn does (and a dart
  pack's mates' placing), so in a sector with a call the sim's later draws move, as a wing's fight moves them. A
  sector with none plans nothing and is exactly as before: seeds traced on main before the change are pinned.
- *(My call, while building)* **The raid's size** is counted as a wave's (a gunboat for two) and built by the waves'
  own planner (`planWave`, its caps and its dart fallback), so it is two to four "wave places", not ships. Its groups
  are plain: no elites, kits or aces. They arrive 150 behind the freighter on its course, 30 apart across its wake,
  facing it, and belong to the wave, which does not clear while they fly. Their quarry is held on the freighter until
  it jumps or dies (`quarryT` Infinity), then they re-pick as any enemy does.
- *(My call, while building)* **Where it comes out:** 350 off the side the plan names, turned 0°, 25° and 50° toward
  your nose and tail in turn (then the other side) until the spot is clear and the line it flies for 40 s ends inside
  the arena and out of the bodies' heat. Its course is straight out from you, round rocks and bodies (the enemies'
  `avoidance`). It is slow to turn and to speed up, never boosts, and has no guns.
- *(My call, while building)* **Toughness: a hull of 220 and a shield of 60, not 500 and 100.** With you invincible
  and ignoring it, at 500 and 100 no raid sank it in 24 tries across sectors 2, 4 and 7; at 220 and 60 about 4 in 10
  do, the bigger raids (a gunboat or a frigate with company) inside 20–30 s, while two darts leave it nearly whole.
  So it asks for protecting, and saving it is your work. Its hull grows with the sector at the wing's half rate; its
  shield does not, as a wingman's does not. The shield recharges at 10/s after 4 s unhurt.
- *(My call, while building)* **On your side, not in the wing.** The freighter is `sim.freighter`, a ship flagged
  `wing: true` (your side) and `freighter: true`, never in `sim.wing`: so the enemies' shots, missiles, mines, blasts
  and rammers hurt it and their quarry may pick it, while the beacon, `MAX_WING`, the wingmen's roster lines and the
  leg carry never count it. It never crosses a leg (no planet sector has one), but `foldLeg` banks its pay as it does
  a bounty.
- *(My call, while building)* **The wingmen's nudge** counts an enemy whose quarry is the freighter at 0.8× its
  distance: that is how "an enemy shooting it" is read.
- *(My call, while building)* **The pay** is `rescueFor(n)`, half of `bountyFor(n)`. The run keeps it in its own
  `rescueCredits` (a warp, a leg, the end, dying included), not in `twistCredits`, and the summary shows it as "From
  rescues". So when the Allied patrol lands, its cut applies to the sector's own credits only, as the design says.
- *(My call, while building)* **The jump:** "FREIGHTER SAFE · +N CREDITS" with a warp flash, a hull patch where it
  was, then its consumable's line ("+1 SCANNER", or "· TO STOCK" with no room) 2.2 s later. The `supply` event now
  names its source (`from: 'boss'` or `'freighter'`), so `main.js` times each. A warp before its jump pays the same,
  just before the warp. Lost, it explodes ("FREIGHTER LOST") and pays nothing. Its clock stops once you are
  destroyed: it never jumps, or pays, for a dead pilot. One freighter at a time: a call while one is out is lost.
- *(My call, while building)* **On the HUD:** an open azure box of four corners with its hull bar under it, an azure
  edge arrow at any range, a roster line after the wingmen (FREIGHTER, its hull and shield, its seconds to the jump),
  and on the radar a square in the ally colour, kept at any range (held in at the rim, faded) as the boss is.
- *(My call, while building)* The freighter is not added to the encounters: they list what you destroy, and the
  design names no entry for it. The encounters show builds bare sims with no sector, so it plans no call.
- *(My call, while building)* The debug key is `Shift+G`: a call now (its own `distress debug` stream, the raid
  belonging to the wave in flight, or to none between waves), marking the run assisted. Like a planned call it comes
  only to a sector's space, never to a planet's legs. G is the free letter; F is the consumables key.

### PR 2: elite allies

Numbers as above unless named here.

- *(My call, while building)* **One arrival path.** `planWing(rng, kitRng, count, sector, taken, elite)` in `wing.js`
  is what every arrival goes through (PR 3's `wingArrival` in `world.js`: the beacon's and the Allied patrol's). It
  rolls `eliteOdds(sector)` from the `wing` stream, halves the count for an elite (`eliteCount`; none for no room),
  then draws the pilots as PR 1 did, and each elite's kit from the `wing kits` stream. The roll is always drawn, even
  when a caller forces it (the debug key), so forcing it never shifts the pilots' draws. A given seed's beacon wings
  and patrols differ from before, since the roll comes first.
- *(My call, while building)* **The ally pool** is `ALLY_KIT` in `kits.js`; `planKit(rng, 'wingman')` draws the
  primary, the secondary, the module, the shield and then the level, in that order. `kitLoadout(kit)` makes a kit a
  player loadout, so `planShip` builds its hardware through `hardwareParts` as it does yours.
- *(My call, while building)* `ENEMY_SCALE` became `KIT_SCALE`, and gained the penetrator at 0.8 (the one
  secondary no enemy role carried).
- *(My call, while building)* **Its shield** is its kit shield's capacity and recharge rate at its level, times 0.8,
  with the item's own delay; an ion storm slows the recharge as it does a plain wingman's.
- *(My call, while building)* **Its gun** fires its kit primary at that gun's own rate, at `KIT_DPS` (1.25) times a
  plain wingman's damage a second, grown at the wing's rate. Its reach is the
  lesser of a plain wingman's 450 and the kit gun's own range (speed × life), and it leads with its kit shot's
  speed.
- *(My call, while building)* **The fire rules** mirror the enemy elites' with the wingman's current enemy (the one
  it is fighting, if still fair) in your place. Seekers and penetrators lock, and the swarm paints, within the enemy
  elites' 600 inside their 30° cone (`SEEK_RANGE`, `SEEK_CONE`); the lance charges at a foe ahead and releases once
  charged with it inside your aim assist's cone; flak fires at it dead ahead; a mine drops for one behind it. The
  swarm paints only what the wingman may hunt (`huntable`): never a ground target, and a bounty's ace only when it
  is your target or shot this wingman, as PR 1's hunt and gun leave the bounty to you. A wing swarm's spread draws
  from the sim's main stream, as yours and the enemy elites' do (PR 1: once a wing is out, the fight goes
  differently).
- *(My call, while building)* **Its EMP** has no wind-up (an enemy's telegraphs, so you can get clear; the wing
  needs no warning). It fires once its enemy has sat inside the pulse for an enemy EMP's dwell, or at once when an
  enemy missile is on it inside the pulse, even with no enemy to fight (the enemy elites' answer to a missile asks
  no prey either). It strips and stuns the enemies off the ground, wipes their shots and flares, and wakes a dormant
  mimic as its shots do (a veilwing stays yours to unveil). It never touches you, the wing or the ground targets,
  which stay yours.
- *(My call, while building)* **Turn-taking.** Enemy elites still take turns with their secondaries (`KIT_GAP`); an
  elite wingman, like an ace, waits only on its own (`kit.shared`).
- *(My call, while building)* **Sides, settled in one place** (PR 1's backlog asked for this). `ownerOf` names a
  shooter's side (player, wing or enemy) and `rivals(a, b)` says whether two sides fight. Flares are by side: a
  wingman's lure enemy missiles and creatures and soak enemy shots as yours do, and an enemy elite's lure your side's
  missiles. An enemy EMP now wipes the wing's shots in it as it wipes yours. Your side's missiles, flak and mines
  stop at a standing dome, as their bolts do; only yours break structures and derelicts. A wingman's mines are
  limited by the item's `maxLive`, not the enemies' cap. Its nova hurts only enemies, at its kit's damage.
- *(My call, while building)* **A spot over a surface** is lifted clear of the ground (its radius plus
  `LOW_CLEARANCE`). PR 1 could put a wingman's place beside you inside a slope, so it flew into the hillside; the
  elite roll moved one seed's draws onto that case.
- *(My call, while building)* **The tell.** Its wingtip strobes are azure (`strobeColor`), and its rim pulses as an
  enemy elite's does; an overdrive heats its fins as it does an enemy's. Its mines and lance beam are azure.
- *(My call, while building)* **On the HUD** its chevron is doubled (a second chevron under the first) with the
  callsign raised to make room, and its kit line ("ELITE · RAIL DRIVER · …", the enemy elites' `kitLine`) sits
  under the chevron within 400 and under its roster line always.
- *(My call, while building)* **Across legs** the carry keeps an elite's kit (`kit.plan`) with its hull, so it lands
  with the same kit and hardware, and what it had spent (`kitState`: each secondary's charges and recharge, its
  module's run, cooldown and flare throws, the nova's arming), as yours carries; a leg change never refits it.
- *(My call, while building)* **An elite patrol** (PR 3 landed first) is one elite in place of the patrol's two,
  and says so as the sector opens: "ALLIED PATROL · AN ELITE WINGMAN FLIES WITH YOU" in place of "TWO WINGMEN".
- *(My call, while building)* The debug key is `Shift+V`: an elite beacon wing without spending a beacon, marking the
  run assisted. `Shift+B` now rolls at the sector's odds. The sim's hook is `callWing({ elite, kit })`.

### PR 5: the Wingman drone, redrawn

- The craft is plain data in `src/gen/droneplan.js`: `planDrone()`, one fixed design from the ship kit's `part`
  that draws no rng, drawn by `buildShipMesh` like any ship. It has a tapered hull with the sensor eye at its nose, a
  dark spine, two swept stub wings, two small tail fins leaning out, one engine can with a lit nozzle, and glow lines
  along the spine and both wings' leading edges.
- *(My call, while building)* **Radius 1.2, but 2.29 long, not 2.4.** The craft is sized as `planShip` sizes a ship: by
  how far each part reaches, counting its largest half-size from its centre. That measure would put a 2.4-long dart
  at about 1.25. I kept the radius, which is what keeps it under every ship, and let the length give. Span 1.9.
- *(My call, while building)* **Its livery** (`DRONE_PALETTE`): a worn dark gunmetal hull (`0x48505a`), darker trim, and
  its lights in `DRONE_GLOW` (`0x8ff0ff`, the old `DRONE_COLOR`). It is unrimmed, and its engine glare is 0.45. It
  uses three of the kit's materials (body, dark, glow) and no accent, so it draws in **6 calls**: the hull, the trim
  and the glow lines (one merged mesh each), the engine sprite, the flame, and the halo. The octahedron took 2.
- *(My call, while building)* **The halo** is 2 × the radius across (2.4) and dimmer (0.5 of the glow, not 0.7). At the
  octahedron's 6.3 across it fogged the dark hull in cyan up close.
- *(My call, while building)* **Its heading.** It faces along its motion. It turns onto your target while it may fire
  on it, under `stepDrone`'s own conditions: a live target within its module's range, and you uncloaked. With no
  motion and nothing to aim at, it holds its heading. It launches facing yours and turns at a rate of 6/s, the shortest
  way onto its heading. It then rolls toward your up, in proportion to how far your up stands across that heading, so
  it banks with you but never flips as its heading passes over your up (a `lookAt` with your up did, found in review). `droneHeading` in `src/render/drone.js` restates the fire conditions, because the sim keeps no heading and
  must not change.
- *(My call, while building)* **Its thrust** is read from its own speed against the stock flight numbers
  (`FLIGHT_DEFAULTS`: full throttle at 60, full boost at 150), not your upgraded ones.
- **The cradle** docks the same craft, scaled to 0.46 long (its plate is 0.5), on two arms (`dockArms`): each is a post
  from the plate up to a docked wing's underside, under the middle of that wing.
  Because a cradle sits off the ship's centre line, each mirrored part is spelled out on both sides of the craft
  (`dockedDrone()`). Its parts are on two materials, `droneHull` and `droneGlow`, which replace the ship's `drone`
  material, and `setDocked` hides or shows both. A ship carrying the drone draws one more call than before. The
  hardware placer now scales a plate's outline with the item unit, as it already scaled sizes.
- `DRONE_COLOR` moved out of `render/drone.js` into `gen/droneplan.js` as `DRONE_GLOW`. `render/drone.js` now builds
  through `render/ships.js`, which read the colour from it, and that would have been an import cycle.
- Nothing in `src/sim/` changed. A pinned trace of the sim's drone (its flight and fire over a turning chase, taken
  on main before the change) still matches.
- Found in the browser: the drone's station (7 right, 3 up, 6 back) sits outside the chase camera's view at rest,
  at about 1.4 of the depth across against a half-width of 0.93 at 4:3 and 1.25 at 16:9. You see it as it lags in a
  turn, or in a window wider than about 2:1. That is its behaviour, which this PR keeps. Moving the station in would
  be a sim change of its own (see "Calls for the owner to check", 16).

### The wing fixes (2026-12-07): the ground, your side's refit, your perks

The owner's brief: close the wingman items in `docs/backlog.md` (Allies part 2, Ships parts 2 and 3, Sides PR 3).

- **The ground, measured first.** A Node probe of the clearance test's setup (you hugging a rocky surface 25 over it,
  a beacon wing flying your wing for 25 s), seeds 1 to 20, each of the six ships forced and the drawn wing: on main 65
  of the 140 runs came within `LOW_CLEARANCE` × 0.9 of the ground and about 25 went into it (of the forced ships'
  120 alone, 23 into it and 22 hurt); over desert 7 within the bar, over the alien world 21. The cause was the pull-up (`ai.js pullUp`), shared by every flier on a surface: it looked along a straight
  line on the velocity, cut short where the path meets the ship's goal (`timeToMeet`), and acted only once that line
  came under the clearance. A dive at a spot near the ground, or a path the escort's steering was bending down onto a
  spire, was caught when it could no longer climb out.
- **The fix: a way out, kept** (`mustEscape`, `escapeLow`). Each step a flier on a surface within reach of the ground
  (its straight path, cut or not, lower than it could fall in `ESCAPE_TIME`) flies its way out ahead in its own flight
  model (`stepAtmosphere`, or `stepFlight` for a creature that floats): `ESCAPE_REACT` (0.3 s) more of the controls its
  steering gives now (the path the steering will fly), then the pull-up's own climb (along its heading at
  `ESCAPE_CLIMB`, 50°, wings levelled; the heading its nose sweeps as it pitches up, so a ship diving straight down
  climbs out toward its back) for `ESCAPE_TIME` (2.5 s), in steps of `ESCAPE_STEP` (0.1 s). If that path comes within
  `ESCAPE_MARGIN` (6) of `LOW_CLEARANCE` over the surface, and lower than the ship flies now less `ESCAPE_SINK` (so a
  ship already low on its goal's level, an enemy on a player hugging the ground, flies on there), it climbs out now,
  its boost let go, by the best of three climbs flown out the same way: that one, a steeper one (`ESCAPE_STEEP`, 80°,
  for a wall) and one turned out from the slope where it would have come too low; it holds that climb (its
  `climbOut`) for `ESCAPE_HOLD`, one step of the forecast, before it looks again, so it never flickers between its
  course and its climb step to step. The forecast's first 0.3 s fly the pull-up's throttle and the steering's boost,
  as the ship will. The straight-line clearance (the
  goal's look-ahead, `CLEARANCE`) keeps the ordinary height as before. *(My call)* The numbers are the builder's: the
  reaction time and the margin were swept against the probe (a margin of 6 with a 0.3 s reaction left none under the
  bar; a 0.05 s step was no steadier than 0.1 s; a hold of 0, 0.1, 0.2 and 0.3 s left a least rocky gap of 6.3, 11.4,
  4.1 and 0.6: held longer, the climb's fixed direction goes stale). The gate on the straight path (not the height under the ship alone)
  matters: a ship 136 over a valley floor flew into a canyon wall the height under it never saw.
- **After the fix:** 0 of the 140 rocky runs under the bar (the least gap 11.4); desert, lava and ice none (least
  12.4); the alien world one (2.2, a Gunship knocked from 53 to 13 by a contact 46 over the ground, falling with its
  grip gone: no pull-up saves that; on main 21 there); the city one, as on main (−0.6, a Wayfarer knocked from 60 to
  16 by a contact 28 over the street). `tests/wingground.test.js` flies all six ships
  on seeds 1 to 20 (it replaces `wing.test.js`'s four-seed test, which named the seeds it cleared).
- **The dive that "never pitches out"** (Allies part 2) *(ruling)*: not reproduced. Traced on the seeds the note names,
  a wingman's long steep dives were its spot's direction (nose −0.96 for a wanted −0.90 on seed 13), not a steering
  fault: you dive too in that setup (the test's ground-hugging autopilot starts you 250 up). `steerToward` is
  unchanged. What made them end in the ground was the late pull-up, now the way out above. Over a surface a wingman
  holding a lag of 0.6 rad or more off its wanted heading for up to 2.5 s is the atmosphere's halved yaw (a turn there
  needs a bank); left as it is (space shows none of it), noted in the backlog.
- **Shared, so enemies too** *(ruling)*: the fault is the same for every flier (the creature expansion's PR 8 note:
  5 of 32 whole surface fights lost a ship to the ground on main). With the fix none of the 32 does
  (`tests/surfacefight.test.js` now flies the three that did: rocky nebula 4 and 8, rocky wrecks 5). Space flight is
  untouched (the pull-up runs only on a surface).
- **Re-pinned:** `wing.test.js` "with no wing, a surface's fliers pull up exactly as before": one frigate, diving at
  you near the run's end, starts climbing out at 19.4 s, so it is a little higher at the pin's 20 s (run on, it
  bottoms out 31.7 over the ground at 23.8 s, where on main it came to 28 at 20.7 s); every other pinned path holds.
- **Its cost:** in the 32 whole surface fights the sim's step went from 0.21 to 0.35 ms (about 0.13 ms a step more:
  the way out is flown about 28 steps ahead for each flier near the ground, 103 when it climbs out, a terrain sample
  each). Within a frame's
  budget; a cheaper check (staggered across steps) is in the backlog if a surface fight's frame shows it.
- **Your side's refit on your wing** (`sides.js wingRefit`, `world.js addWingman`): a wingman of your side carries
  your side's refit hull and shield edits on the wing system's stats, a plain wingman, an elite, a squadron mate, your
  capital's allies and a called side fighter alike (all are built in `addWingman`): the Compact's ×0.9 hull and ×1.15
  shield, the Hegemony's ×1.1 hull. *(Ruling)* Only those two: a wingman flies its ship's stock flight numbers and the
  wing's guns, so the speed and the damage kinds stay your ship's. Its shield's regen is unchanged, as your refit
  scales your shield's capacity, not its regen. *(Ruling)* **The Bloom's wing takes none:** it is fused (PR 4a,
  `fusion.js fuse`: its toughness kept, 40% of it flesh, no shield), which stands for the Bloom's refit on a wingman;
  its −10% shield would cut a shield the fusion has not got, and its flesh would lie on the fusion's. Unaligned, none.
  The sides design's ruling for a front line ("not your refit's hull and shield edits") is superseded.
- **The harness:** it takes a wing's toughness nowhere (`WING_PRESENCE` 0.97 is measured: a wingman's share of the
  waves alive). Re-measured with a probe (a squadron attack of three, both sides, sectors 4 and 12, five seeds each,
  the wave phase): no wingman was shot down in any of the 20 on main or on this branch, so the presence stands. The
  space flight is untouched, so `WING_FIRE` stands too. Every band in `tests/curve*.test.js` and the squadron bands
  hold unchanged (none of their inputs moved); nothing was tuned.
- **Your perks never reach a wingman** (`tests/wingperks.test.js`, built but untested before: Ships part 3): flown
  once in a stock ship and once in one carrying every ship's every perk, exaggerated (Fortress and Momentum's brace,
  Ram plate, a hull cap, Second wind, Marksman and Knife fighter, the side's lean and the Bloom's edge, the hull,
  shield, flight and gun stats), the wing is built alike (hull, shield, regen, flight numbers, look, an elite's kit),
  takes an enemy's bolts alike cruising or boosting, takes a ground crash alike, and its guns hit a shielded target
  alike inside 200 of you, between 200 and 600, and past 600 (your falloff reads the target's distance from you, so
  the wingman flies beside it). A Grand Marshal's plain wingman is a Recruit's (no
  dress paint, no marking, the same toughness and flight). Each was seen failing against a planted leak (your brace,
  your Ram plate, your falloff near and far and your lean on the wing's fire, your edge on its shield hits, your
  hull on its own). No leak was found. The rank perks
  made for your squadron reach it as meant (`allyElites`, `squadTier`, `mates`, `squadSlots`, `extraSquads`: their
  own tests).
- **For the owner's bench:** press `L` in a sector to drop to its planet (again for the next biome; rocky is the
  test's), `Shift+B` for a beacon wing, then fly low and dive at the ground or along a canyon: the wing should follow
  and climb out of the ground's way, never scrape it. Flying for the Compact or the Hegemony, the roster's hull and
  shield bars are your refit's.
- `callWing` takes `ship` (tests): every wingman of the arrival in that ship, the draws unchanged.
