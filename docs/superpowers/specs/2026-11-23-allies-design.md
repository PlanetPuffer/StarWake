# Allies: wingmen you call, a patrol you meet, a freighter you save

Designed 2026-11-23, after the routes and planets designs. Nothing here has been put to the owner yet: every choice
is the designer's and is marked *(My call)*. They are gathered at the end, under "Calls for the owner to check".

## Intent

The owner's words:
- "we need some kind of game design for friendly ships (when they appear, whether its by chance, or we can call them
  (as a single use?)"

The why: today every ship in a sector except yours is hostile. The nearest thing to an ally is the Wingman drone
module (`ITEMS.drone`, `stepDrone` in `src/sim/world.js`, `src/render/drone.js`): a glowing octahedron eased onto a
fixed station beside you that fires at `player.target`. Nothing can hit it and nothing fights it. Allies should be
ships: they fly, they draw fire and they can be lost. They come both ways the owner named, called and by chance.
*(My call: both ways.)*

## Goals

1. **Called:** a single-use **wing beacon**, bought in the hangar. In a run, press Q and two wingmen warp in for about
   40 s, or until they are shot down.
2. **By chance, on the route:** an **Allied patrol** twist. Two wingmen fly with you for the whole sector, and the
   twist's reward is a cut, not a bonus.
3. **By chance, mid-sector:** a **Distress call**. An allied freighter drops out of warp under attack. Keep it alive
   until it jumps, and it pays a bonus.
4. **You direct them by targeting.** Wingmen attack what you target and break off to clear your tail. No orders menu.
5. **Readable at a glance.** Allies have their own colour, their own HUD markers and a small roster of their hull.
6. **Help, never carry.** Allies make a fight easier, and your own guns still win it.

## Non-goals

- **Orders, formations to pick, or ally upgrades.** Targeting is the only control. *(My call)*
- **Allies that last between runs:** no crew, no levels, no names kept from run to run. *(My call)*
- **Allies on a planet's surface.** They fly the space legs only (see Constraints). *(My call)*
- **Changing the Wingman drone module.** It stays as it is (see the calls at the end). *(My call)*
- **Allies picking up drops.** Hull patches and chips are yours alone.

## Anti-goals: failures even if everything works

- **A wing that wins the fight for you.** If a sector can be cleared by circling while the wing works, they are too
  strong.
- **Mistaking an ally for an enemy,** or the other way round, in a furball or at the edge of the screen.
- **Friendly fire.** Your shots never hurt an ally, and theirs never hurt you.
- **A wing that hides the enemy.** Allies never crowd your view or the HUD.
- **Babysitting you didn't choose.** A wingman needs no protecting. Only the freighter asks for that, and losing it
  costs nothing but its bonus.

## Constraints

- **Everything comes from the seed:** the wingmen's ships, liveries and callsigns, the patrol and the distress call,
  each from its own `createRng(seed).fork(...)` stream, so the existing streams (`waves`, `drops`, `ace`…) are not
  shifted. A beacon press is player input like any other.
- **The sim stays node-testable.** The wing's behaviour is pure, in a new `src/sim/wing.js` beside `ai.js`, with no
  DOM or WebGL. No import cycles (`tests/imports.test.js`): `ai.js` reads the wing as data and never imports `wing.js`.
- **The surface:** twists already apply to space legs only (routes design). Allies follow the same rule, so no
  ground-target or pull-up work is needed. *(My call)*
- **Saved progress** gains a beacon count. `mergeProgress` repairs it like every other field; an old save holds 0.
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
  - **A. A consumable beacon on its own key, picked.** It costs no module slot, so it never competes with E and F.
    *(My call)*
  - B. A module with a cooldown. That is the Wingman drone again, and it takes a slot.
  - C. Route cards only. Calling them was half the owner's ask.

## The design

### Wingmen

- **Their ships:** drawn by `planShip` from one of the three player designs (wayfarer, interceptor, gunship) with the
  stock guns (`loadout` null), picked from the wing's stream, so allies read as your kind of ship, never a raider.
  *(My call)*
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
  goes on. *(My call)*
- **Their flight:** a real flight state (`createFlightState`) with your tuning's flight numbers times their ship's
  `SHIPS` multipliers. Their boost never runs out, so they can always catch up, and they avoid rocks and bodies with
  the enemies' `avoidance`. *(My call)*
- **Formation:** loose, not the drone's rigid station. There are two stations, about 30 left and right of you, 6 up
  and 25 back; a third and fourth wingman (a beacon in a patrol sector) fly further out at about 55. Each flies to a
  point led ahead of its station, so it banks and lags like a ship rather than snapping. Allies never bump you or each
  other; within about 15 they push apart, as `separation` does for enemies. *(My call)*
- **Engaging:** each wingman re-picks about every 0.5 s, keeping its choice unless a higher one appears:
  1. **Break:** the nearest enemy that is attacking you from within about 250, in your rear 120° ("on your tail");
  2. **Your target:** `player.target`, the enemy the HUD brackets, which is how you direct them;
  3. **Its own attacker:** an enemy attacking this wingman, within about 300;
  4. **Formation:** hold station, firing only at an enemy that crosses a narrow cone ahead.

  *(My call: the order, and defending you before your target.)*
- **Leash and guns:** a wingman more than about 900 from you breaks off and rejoins; it never attacks a dormant mimic.
  It fires bolts with the drone's firing logic (`trigger`, `leadTarget`): about 4 a second, 6 damage, a reach of 450
  and a 6° fire cone, with `damageKind` energy so matchups apply. Their bolts are owner `'wing'`. *(My call)*
- **When you cloak,** they fight on. The enemies lose you and turn on them (below), so the cloak and the wing work
  together. *(My call)*

### Friend and foe in the sim

- **Shots:** `foesOf('player')` and `foesOf('wing')` are the enemies only, so your bolts, beams, blasts, nova and EMP
  pass through allies, and theirs through you. `foesOf('enemy')` becomes you, the wing and the freighter: enemy bolts,
  missiles, mines and blasts hurt allies.
- **What an enemy attacks:** today every behaviour flies at `target(sim)`, which is you. That becomes a **quarry** per
  enemy, re-picked about every 1.5 s: the nearest of you and the live allies, with your distance counted at about
  0.6×, so enemies prefer you but the ones near a wingman turn on it. While you are cloaked, you are not a candidate.
- **Which roles take a quarry:** darts, strafers, rammers, gunboats and frigates (whose missiles home on the quarry).
  The rest stay on you, because their mechanics are built around your ship: snipers (the beam's line test),
  minelayers (they cross your path), leeches (the latch drains your shield), jellies, spores, mimics, the bosses and
  their parts, and ground targets. *(My call: adjusted from "enemies target allies too"; the builder may widen it once
  it works.)*

### Scoring and balance

- **An ally's kill** scores a quarter of the role's `POINTS`, with no combo: it neither raises nor resets it. It does
  not count toward your kills or the Encounters defeats. Drops fall as for your kills, from the `drops` stream.
  *(My call)*
- **A boss an ally finishes** still clears the sector: the gate opens and the clear bonus pays in full; only the
  boss's kill points are reduced. *(My call)*
- **A bounty's ace an ally finishes** pays half the bounty, and wingmen never pick the ace unless you target it.
  *(My call)*
- **Not assisted:** `run.assisted` stays a debug-key flag (`src/main.js`), so a run with allies sets a best score like
  any other. *(My call)*

### The wing beacon (called)

- **Buying:** a new Supplies section in the shop (`hangarSections` in `src/ui/hangar.js`) sells the Wing beacon at
  about 250 credits. You hold **at most 2**, and the shop stays closed mid-run. *(My call)*
- **Into a run:** a run takes every beacon you hold, and the run record carries the count across warps and legs.
  Firing one spends it; when the run ends (or banks on closing the page), unused beacons go back to your stock, so
  you never lose one you didn't fire. *(My call)*
- **Firing:** press **Q**, which is free today (`MODULE_KEYS` are E and F; digits pick secondaries). It works in a
  space leg, in the arrive, wave, breather and boss phases. With no beacon, a beacon wing still out, or on a surface,
  a press only gives a short message ("NO BEACON", "WING ALREADY OUT", "NO SIGNAL IN ATMOSPHERE"). *(My call)*
- **The wing:** two wingmen warp in with a flash about 60 behind you: "WING ON STATION · 40 S". With 5 s left,
  "WING BREAKING OFF"; at 0 the survivors warp out. A descent ends the wing (they can't follow you down), and so does
  a warp at the gate; the beacon stays spent. *(My call)*

### The Allied patrol twist (by chance, on the route)

- **The twist:** a sixth `TWIST_IDS` entry, `patrol`, "ALLIED PATROL", drawn from sector 2 as the others are.
- **Its reward is −30%:** the patrol takes a cut of the sector's credits, so the route stays a choice (a twist with
  pure help and no cost would win every time; routes design, Anti-goals). *(My call: negative, not zero, at 30%.)* As
  with every twist reward, it applies only if the sector is cleared. `twistReward` rounds it toward zero, and the
  card's reward line reads "−30%".
- **In play:** two wingmen are on station from arrival ("ALLIED PATROL · TWO WINGMEN FLY WITH YOU", and a HUD tag)
  and fly the whole sector; one shot down is gone for the sector. In a planet sector they hold orbit through the
  surface leg ("THE PATROL HOLDS ORBIT") and rejoin for the orbit leg with the hull they had, carried in `foldLeg`'s
  `carry`. A beacon fired in a patrol sector adds its two, up to four wingmen.
- **The seed:** adding an id to `TWIST_IDS` changes which twist a seed draws. Runs are not saved mid-route, so nothing
  stored breaks, but a known seed's route changes once this ships.

### The Distress call (by chance, mid-sector)

- **When:** in sectors that are not planet sectors, from sector 2, with odds of 1 in 4, decided from the sector seed
  (`fork('distress')`). It comes at the start of a wave drawn from the same stream, never the first. *(My call)*
- **What happens:** "DISTRESS CALL · PROTECT THE FREIGHTER". An allied freighter drops out of warp about 350 from you,
  off to one side. A raid group of two to four from the sector's mix arrives with it. The group belongs to the wave,
  and its quarry is held on the freighter until the freighter jumps or dies. The wave's other enemies may choose it
  as they would a wingman.
- **The freighter:** a new `freighter` design in `src/gen/shipplan.js`'s `DESIGNS`, in the ally livery: a long cargo
  spine, clamped pods and heavy engines, about radius 10. It is slow (top speed about 25), has no guns, and flies a
  straight line away from the fight. Its hull is about 500 and its shield about 100, scaled as the wingmen's are.
  *(My call)*
- **It jumps after about 40 s** ("FREIGHTER SAFE"), with a countdown on the roster. It pays **about 50 + 50 × the
  sector in credits**, half a bounty (`bountyFor`), kept like chips (banked even if you die later), and drops a hull
  patch as it goes. It never touches score, as twist rewards don't. If you warp out first, it counts as safe.
  *(My call)*
- **If it dies:** "FREIGHTER LOST". Nothing is lost but the bonus.

### Readability

- **Markers in view:** each wingman has a small open chevron above it in the ally colour, with its callsign; the
  freighter has a bracket box with its hull. These shapes are unlike the enemy target bracket, the ace marker and the
  ground-target markers. *(My call)*
- **Off screen:** an ally edge arrow in the ally colour within about 1500, and the freighter's at any range. The enemy
  edge arrows in `src/ui/hud.js` don't change, and never show allies, since allies are not in `sim.enemies`.
- **The roster:** a small panel at the left edge with a line per ally: its callsign, a hull-and-shield bar, and the
  beacon wing's seconds left or the freighter's seconds to its jump. It is hidden with no allies. Beside the module
  row sits a beacon icon with the count, keyed Q. Their bolts are tinted in the ally colour. *(My call)*

## Delivery

Each PR is playable on its own and merged when done. *(My call: the order.)*

1. **Wingmen and the beacon:** `wing.js`, `sim.wing`, owner `'wing'`, `foesOf` and the enemies' quarry, ally
   scoring; the `ally` livery, rendering through the ships view's spawn events, markers and the roster; the beacon in
   progress, the shop and the Q key. Tests: formation, the engage order, no friendly fire, quarry odds, scoring and
   progress repair.
2. **The Allied patrol twist:** the twist and its negative reward line, arrival, the HUD tag, the hull across legs.
3. **The Distress call:** the freighter design, the event planned from the seed, the raid group, the jump, and its
   reward banked in `run.js` as a bounty is. Each PR gets its own plan when its turn comes.

## Left to the builder

- Every number above (hull, damage, ranges, the 0.6× quarry weight, prices, odds, timers), tuned in play against
  "help, never carry".
- How the wingmen's flight leads their stations, and the hysteresis that keeps them from flickering between choices.
- How beacons cross the run record and the sim's sector options.
- The roster's placement and look, matching the HUD.
- The freighter's construction and its line out of the fight.
- A debug key to spawn a wing or a freighter (marking the run assisted, as the spawn keys do).
- Anything marked *(My call)*, changed with a ledgered reason.

## Calls for the owner to check

None of these has been put to you; each is the designer's call.

1. **Both ways:** allies are called (the beacon) and come by chance (the patrol and the distress call).
2. **The beacon:** a consumable at about 250 credits, at most 2 held, bought only between runs; unused ones return to
   your stock; the **Q** key, no module slot; two wingmen for about 40 s; space legs only, one beacon wing at a time;
   the wing ends at a descent or a warp.
3. **The patrol twist:** a reward of **−30%** (not zero); the wing lasts the sector and holds orbit through a surface
   leg; up to 4 wingmen with a beacon; the new id changes known seeds' routes.
4. **The distress call:** non-planet sectors from sector 2 at 1 in 4; a 40 s window; 50 + 50 × the sector in
   credits, kept like chips, plus a hull patch; safe if you warp first; nothing lost if it dies.
5. **Wingman behaviour:** the engage order (your tail, your target, their attacker, formation); a loose formation;
   they fight on while you cloak; they never bump you; endless boost.
6. **Which enemies attack allies:** darts, strafers, rammers, gunboats and frigates only, preferring you at a 0.6×
   distance weight; everything else stays on you.
7. **Scoring:** an ally's kill pays a quarter of its points, with no combo and no kill or Encounters credit; drops
   still fall; a boss's clear bonus pays in full; an ace an ally kills pays half its bounty; a run with allies still
   sets a best score.
8. **The look:** player ship designs with stock guns in a worn **deep azure (~`0x3d8bff`)** livery with a rim;
   callsigns; the freighter as a new ship design.
9. **Toughness:** a hull of about 80 and a shield of about 40, rising with the sector at half the enemies' rate.
10. **The HUD:** chevron markers with callsigns, ally edge arrows, the roster panel, a beacon count by the modules, and
    bolts tinted in the ally colour.
11. **Scope:** no allies on planet surfaces, no orders, no ally upgrades, nothing kept between runs.
12. **The Wingman drone stays as it is.** Two flags on it: its bolts are owner `'player'`, so its kills score in full,
    which is inconsistent with the quarter for allies; and its name, "Wingman drone", now sits beside "wingmen".
    Renaming it or reducing its score would be its own change.
13. **Code naming:** the player's side is `wing` in code, because `ai.js` already uses "ally" for enemies.
14. **Delivery order:** wingmen and the beacon, then the patrol, then the distress call.
