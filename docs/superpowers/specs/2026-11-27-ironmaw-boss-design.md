# The Ironmaw: a mining engine with a railgun on its back

Designed 2026-11-25 from the owner's brief in the parent session. **Approved by the owner** ("just build"), in the
concept below: a dark, industrial mining engine (the Thresher) merged with an iron railgun platform (the Siege
Engine), with mini machines that send out shockwaves. Each choice is marked *(Owner)* when the owner made it and *(My
call)* when the designer did. Two PRs: the body, the railgun and the machines, then the Thresher's front. "Ironmaw"
was a working name; nothing in the game or the docs uses it, so it stays. *(My call)*

## Intent

The owner's words and choices:

- A new boss that merges two concepts the owner picked: the **Thresher**, a dark mining engine with saw rings, a
  suction intake and crusher jaws, and the **Siege Engine**, an iron railgun platform. *(Owner)*
- **Mini machines** that send out EMP-like shockwaves. A wave hurts the player's ship and shoves it on contact, and
  any missile caught in a wave goes off early and harmlessly. The waves expand from each machine with a clear tell
  before each pulse. *(Owner)*
- **A proper, large size:** the biggest boss in the game. *(Owner)*
- "Ensure all their design parts are reusable for the future." Every mechanic is a general piece a future boss,
  elite, creature or ground target uses by data, and the Ironmaw is data that combines them. *(Owner)*
- The intake's pull is the Maelstrom's gravity well, not a second pull. *(Owner, via the parent session)*

**What the code has today** (read at 0abf48d):

- **Five bosses** (`BOSS_FROM` in `run.js`: the carrier and dreadnought from 1, the leviathan 3, the ringfort 4, the
  ovarch 6), each a hull with parts (`bossParts`), its phases in `BOSS_PHASES`, its acts dispatched by the world's
  `ACTS`. The ringfort is the largest at 55–65 (`ROLE_RADIUS`).
- **A shock ring** already exists, but only as one fixed weapon: a jelly's pulse and the ringfort core's pulse push
  `{ center, r, hit }` onto `sim.rings`, and `stepRings` grows every ring at `RING_SPEED` (70) to `RING_MAX` (110),
  hitting the player once for `RING_DAMAGE` (12) and shoving them `RING_SHOVE` (35). Its numbers are constants, not
  the emitter's.
- **Hitscan lines:** the sniper's beam (`fireSnipe`), the dreadnought's beam (`traceBeam`) and the beam tower's lance
  each trace a line, stopped by `hitsTerrain`, and hurt the player within their width.
- **Gun mounts that turn** (`pivots.js`, PR #110): `turnPivot` turns a plan's mount at its rates inside its limits.
- **The hyperspace arrival** (PR #109): a boss and its parts jump in over `HYPERSPACE_TIME` (0.8 s), on a timer on
  each ship, with nothing tied to its size. *(Checked: the arrival's ripples are drawn at `RIPPLE_RADII` shares of the
  ship's own radius, so a radius-120 boss is drawn as a ringfort is, larger.)*
- **The boss harness** (`tests/fightkit.js`, PR #93): scripted pilots fight a boss held in each phase at the damage
  scale of its first sector, and bands hold what gets through.

## Goals

1. **The biggest boss,** radius about 110–130, dark gunmetal and rust, a furnace glowing orange in its belly,
   pistons and exposed gears. *(Owner)*
2. **The Siege Engine half:** a railgun on its back with capacitor banks along both sides that light one by one as
   its tell; when the last lights it fires one huge, nearly lethal rail shot across the arena. Destroying banks
   slows the charge; with every bank gone it can't fire. *(Owner)*
3. **The Thresher half:** twin counter-spinning saw rings at its front, a suction intake dragging rocks, wrecks and
   the player toward them, shrapnel spat from what it chews, saw blades thrown out that come back, jaws that slam shut
   in its last phase, and exposed gears that jam the weapon they drive when shot. *(Owner)*
4. **Mini machines** that ride on it, detach, and pulse shockwaves that hurt, shove and discharge missiles. *(Owner:
   the machines; My call: they ride on it and detach)*
5. **Every mechanic is a reusable part** with its own tests apart from the boss (see Reusable parts). *(Owner)*
6. **Beatable but not passive,** held by the harness's bands. *(Owner: the aim; My call: the bands)*

## Non-goals

- **The other bosses' fights.** Their numbers and bands don't move. The jelly's and the ringfort's pulses move onto
  the general shockwave with their numbers unchanged, so their fights are the same. *(My call)*
- **New player counters.** Flares, the missile warning and the guns are as they are.
- **New sounds** unless one is plainly missing: the rail reuses the beam's cue, the waves the shock ring's.

## Anti-goals: failures even if everything works

- **A rail shot that can't be dodged.** Its banks light one by one for seconds, its line shows once it locks, and
  it is aimed where the player was going as it locks: a player who changes course after the lock is clear.
- **An unkillable railgun.** Each bank destroyed slows the charge; with all gone it never fires.
- **A wave that can't be escaped.** A machine glows for a second before each pulse, the wave grows slower than a
  boosting ship, and machines can be shot down.
- **A fight won by hiding in one spot.** The rail covers the sky above and round it, the waves follow the player,
  and the Thresher's front (PR 2) makes its nose the worst place to sit.
- **A pull that traps.** The intake is weaker than a ship's thrust at cruise; it bends a course toward the saws, and
  a ship that flies away gets away.

## Constraints

- **Deterministic and node-testable.** New draws come from the sim's own forks; tests use `createRng(seed).fork(label)`.
- **Damage scales with `sim.difficulty.damage`,** as every other boss damage does.
- **Draw cost:** no boss over 17 ships. The Ironmaw is 17 at most: the hull, 6 capacitor banks, 2 belly vents, 3
  machines (PR 1), 2 saws and 3 gears (PR 2). A jaw too would make 18, so the jaw is the hull's own geometry, not a
  ship. *(My call)*
- **A new role's checklist:** `ROLE_STATS`, `POINTS`, a design in `shipplan.js`, `ROLE_RADIUS`, an entry in
  `encounterfacts.js` (a part's entry is listed in its boss's), the HUD's `BOSS_NAMES`, the phase notes in `main.js`,
  a debug key, `typeColor`'s group.
- **Other bosses merging at the same time** (the Maelstrom, the Prism) add to the same lists; each keeps the others'
  entries.
- **CHANGELOG `[Unreleased]` entries** in each PR. **Semver: minor** (a new boss and new mechanics, no save or API
  change).

## Reusable parts

Each is a piece of data on whoever carries it plus one general rule in the sim, tested on its own with a host that
isn't the Ironmaw.

### The shockwave (`wave`) *(PR 1)*

- **Data:** a role's `ROLE_STATS[role].wave = { max, speed, damage, shove, band, discharge }`: how far the shell
  grows and how fast (units, units a second), the hurt (times the damage scale), the shove (added to the player's
  velocity, outward), how thick its shell is past the player's radius, and whether it discharges missiles. An
  emitter that pulses on a clock also carries `pulse = { every, tell }`: seconds between pulses and the glow before
  each.
- **The rule (the world's `emitWave(ship, wave)`, also `sim.emitWave`):** it pushes `{ ...wave, center, r: 0, hit:
  false }` onto `sim.rings` (`center` a copy of the ship's position) and emits `shockRing { pos, max, speed }`.
  `stepRings` grows each shell at its own `speed` to its own `max`; the first step its shell (`r` ± `band` past the
  player's radius) reaches the player it shoves them `shove` outward and hurts them `damage` × the damage scale,
  once. With `discharge`, every live `missile` ordnance (any owner) whose distance from the centre the shell swept
  this step (± `band`) is killed where it is, harmlessly: an `ordnanceHit` with `targetId: null`. Other ordnance
  (mines, flak, globs, eggs) passes. The player's hit is swept the same way, so no shell is too fast to land.
- **An act:** a role with a `wave` fires it with `act: 'pulse'` (`ACTS.pulse` emits its role's wave).
- **Its clock (`ai.js`):** `pulseClock(ai, pulse, may, dt)` runs `ai.pulse` down while the emitter `may` pulse and
  returns true as it fires (resetting to `every`); while it may not, it holds at no less than `tell`, so the glow
  comes only before a pulse that will come. Start `ai.pulse` at `every`. `pulseGlow(ai, pulse)` is 0 to 1 over the
  tell.
- **Its users:** the jelly and the ringfort's core carry `JELLY_WAVE` (110 at 70, 12, 35, band 3, no discharge),
  their old numbers, so their fights don't move; the Ironmaw's machines carry `PULSER_WAVE` (140 at 200, 9, 45,
  band 3, discharge) and `pulse { every: 4.5, tell: 1 }`.

### The detaching part (`detach`) *(PR 1)*

- **Data:** a boss mount `{ kind, pos, normal, detach: true }` in the host plan's `mounts`; the part's role gives
  `rebuild` (seconds after it dies until its socket has a new one).
- **The rule (the world's `launchPart(host)`, also `sim.launchPart`):** it frees the first part in `host.parts` that
  is alive and riding a detaching mount: `mount.free` becomes true, so it is no longer pinned or anchored and flies
  by its own AI, with its host's velocity plus `LAUNCH_SPEED` (40) along its mount's normal; it emits `scramble`
  and returns the part (null with none riding). Each detaching mount is a socket (`host.sockets`, `{ part, ship,
  down }`): it stays its part's while that part lives, riding or free; `rebuild` seconds after the part dies a new
  part of the same plan rides the same mount (added to `host.parts`), while the host stands; a role without a
  `rebuild` never rebuilds. Free parts are still the host's: they die with it, and they don't count toward
  `MAX_ENEMIES` (they have a mount), but they are marked as ships of their own (radar, edge arrows, scans):
  `riding(e)` in `boss.js` is whether a ship rides its host (pinned, held, marked by its host's mark). A boss flies at
  most `MOST_FREE_PARTS` (3) free at once.
- **Its AI hook:** a part's behaviour reads `ship.mount.free` to ride (`HOLD`) or fly; the host's behaviour decides
  when to launch (`act: 'detach'`, which calls `launchPart`). The Ironmaw launches by its phase's `launch` and
  `machines`.

### The capacitor-charged weapon (`charge.js`) *(PR 1)*

- **Data:** a spec `{ first, time, lock }` (the Ironmaw's `RAIL`): seconds before the first charge, the charge's
  length with every bank standing, and the lock before the shot; a cooldown between shots (the Ironmaw's phase's
  `rail`). Banks are parts (the Ironmaw's role `capacitor`) on mounts with `order`, their place in the lighting.
- **The rule:** `createCharge(first)` → `{ mode: 'idle', timer: first, charge: 0, lock: 0 }`.
  `stepCharge(state, standing, total, spec, cooldown, dt)` returns `'charge'` as a charge starts, `'lock'` as it
  locks, `'fire'` as it fires, else null. Idle, `timer` runs down, held while `standing` is 0 (a host passes 0 to
  hold it, as the Ironmaw does while it can't see the player in reach); then it charges, `charge` filling at
  `standing / total / spec.time` a second, so all standing take `time`, half twice that, none never (it holds where
  it is); full, it locks for `spec.lock`, then fires, back to idle with `timer = cooldown` (a lock left with no
  bank standing falls back to its full charge, held unlit, so it never fires). `litCount(state,
  standing)` is how many of the standing banks are lit: all while locking, none idle, else `floor(charge ×
  standing)`. A bank lost mid-charge drops out of the lighting; the charge already filled stays.
- **Its view:** `bankLit(bank)` in `render/ships.js` lights the standing banks first in their `order`, up to
  `litCount`.
- **Reusable:** any host with a `charge` state and banks gets a weapon whose tell is its banks; the act it fires on
  `'fire'` is the host's own.

### The rail shot (`fireRail`) *(PR 1)*

- **Data:** `{ reach, width, damage }`.
- **The rule (the world's `fireRail(ship, from, dir, spec)`, also `sim.fireRail`):** a hitscan line from `from`
  along `dir` (a unit vector) out to `reach`, or to the first rock, hulk, prop or body on it (`hitsTerrain`); it
  hits the player within `width` past their hit radius (`radius × HIT_SCALE`), once: shoved `RAIL_SHOVE` (40) along
  `dir`, then hurt `damage` × the damage scale (its source the ship). It emits `beam { from, to, owner: 'enemy',
  heavy: true }`, drawn three times as wide as a sniper's.
- **Its aim (`ai.js`):** `curveAhead(pos, vel, accel, t, out)` is where a target at `pos` flying `vel` and turning
  with `accel` (the turn `readTurn` reads into `ai.turn`) will be `t` seconds on, along its circle (straight on
  with no turn). The Ironmaw sets its aim there as the charge locks, so a player who holds their turn is hit and one
  who changes it after the lock is clear; its mount (a pivot) turns to that aim and holds it.

### The saw ring (`saw`) *(PR 2)*

- **Data:** a part of role `saw` on a mount with `turn` (1 or −1, so two counter-spin) and a `size` (its share of its
  host's radius, as a ringfort's rings are planned; see `bossParts`). `ROLE_STATS.saw` gives `spin` (2.5 rad/s),
  `relay` (0.5), `untargeted`, `contact` (25, 60, 1: see below) and `blade` (see the returning blade). Its plan
  (`sawDesign`: a ripper or a grinder) is a toothed disc round its axis (+Y, out along its mount's normal), its hit
  shape two thin squares.
- **The rule:** the world's `turnParts(boss, dt)` turns each part on its mount the way of its `mount.turn`: a part
  whose role has a `spin` of its own (a saw) at that, but not while it is stunned; the rest (a ringfort's rings) at
  their host's phase's `spin`. A part whose mount has no `turn` holds still. A saw never breaks: a hit on it passes
  `relay` of it to its host. Touching it hurts by contact hurt (below). Stunned (its gear jammed), it stops turning,
  hurts nothing and throws nothing.
- **Its blade clock (ai.js `saw`):** in a phase of its host's with a finite `blade`, it throws (`act: 'throw'`, see the
  returning blade) every that many seconds of seeing the player within its blade's `range`, the first `BLADE_FIRST`
  (4 s) in. A host whose phases have no `blade` (a dreadnought given saws) never has them throw.

### Contact hurt (`contact`) *(PR 2)*

- **Data:** `ROLE_STATS[role].contact = { damage, shove, rest }`.
- **The rule (the world's `stepContact`, each step after the player is pushed out of what they flew into):** a player
  whose gap to a ship (`shipGap`: past its boxes, or its radius without them) is within their own bumping radius
  (`radius × COLLIDE_SCALE`) plus `CONTACT_GAP` (1) is shoved `shove` along `awayFrom(ship, pos)` (boss.js: the
  normal of the nearest face of its nearest box, or straight out from its middle) and then hurt `damage` times the
  damage scale, at most once every `rest` per ship (`ship.touched`). A stunned ship, or one still jumping in, hurts
  nothing. It emits `contact { id, role, pos }` (the old `leviathanBody` event is gone). The leviathan's body
  (`coil`) uses it with its old numbers (12, 30, 1), so its fight doesn't move (its harness passes unchanged).

### The intake (`intake`) *(PR 2, on the Maelstrom's gravity well)*

- **Data:** a gravity well (wells.js) in the Maelstrom's shape (`strength`, `core`, `reach`, `swirl`, `bend`, `at`,
  `pulse`) with three more fields: a `cone` (radians off its carrier's nose, −Z, it pulls within; left out, it pulls
  all round), a `drift` (u/s it drags rocks and wreck hulks in at, at its full strength, falling off as its pull
  toward its centre does, its swirl dragging nothing: `wellDrag(well, pos)`; left out, none) and a `bite` (how near its centre what it drags is chewed up). Its
  `at` may name a point of its carrier's plan by name (`'maw'`): `createWell(spec, plan)` resolves it, and
  `placeWell` sets the well's `front` (its carrier's nose) beside its centre and axis. The Ironmaw's
  (`ROLE_STATS.ironmaw.well`): strength **16** (40% of a stock ship's thrust of 40), core 60, reach **350**, no swirl
  or bend, at `'maw'`, steady (no pulse), cone **50°**, drift 25, bite 40.
- **The rule:** one well, the Maelstrom's: `stepWells` places it and pulls the player by it (`wellPull` is 0 outside
  its cone, the only change to the pull). The world's `stepIntakes(dt)`, after the collapses, drags every live rock
  and wreck hulk in a well with a `drift` toward its centre at `wellDrag`, and chews up one within its `bite`: a rock
  shatters (unscored), a hulk is crushed. Each adds one to its carrier's `ai.chewed` and emits
  `chew { id, pos, radius }`.
- **Drops too** *(since small machines PR 2, the scavenger)*: the intake drags live pickups the same way, and one
  within its `bite` is taken into its carrier's hoard (`ai.hoard`: kind, item, salvage flag), adds one to `chewed`
  and emits `chew { id, pos, radius: 0, drop }`. A drop by the Ironmaw's maw is lost until it dies: its death spills
  its hoard back out once, each drop with a fresh life, whoever killed it; a despawn returns nothing. A well's `most`
  (largest rock or hulk radius it drags) and `hold` (hoard capacity) both default to no limit, so the Ironmaw's rocks
  and hulks are dragged as before.

### Shrapnel spit (`spew`) *(PR 2)*

- **Data:** `ROLE_STATS[role].spew = { reach, cone, count, chew, most, fan, speed, damage, life }`: the reach and cone
  off its front it spits at a player within, the bolts a spit fires and how many each thing chewed adds (up to `most`
  more), the fan they spread over, and the bolts' speed, hurt and life. The clock is its host's: the Ironmaw's phases'
  `spew`.
- **The rule:** the world's `spew(ship, from, dir, spec, count)` (`sim.spew`) fires `count` enemy bolts in a fan
  (`scatterPattern`) within `fan / 2` of `dir`, at `speed` on top of the ship's velocity, each `damage` times the damage
  scale, living `life`, their source the ship, and emits `spew { id, pos, dir, count }`. The act `spew` spits from the
  ship's maw (boss.js `mawOf`: its plan's `maw`, or its middle without one) at the player's lead, along the turn it
  reads them flying (`ai.turn`, `leadCurve`; straight on with none), `spewCount(spec, ai.chewed)` =
  `count + min(most, chew × chewed)` bolts, and spends `ai.chewed`. `sim.act(ship, act)` runs any act, for tests.

### The returning blade (`blade` ordnance) *(PR 2)*

- **Data:** `{ speed, reach, bend, turn, damage, radius }` (a saw's also carries the `range` its clock throws within).
- **The rule:** the world's `throwBlade(ship, spec)` (`sim.throwBlade`) throws an ordnance of a new kind, `blade`. It
  leaves its thrower turned `bend` off the line to where the player will be as it gets there (`BLADE_LEADS` passes of
  a lead along its arc, along the turn its thrower, or its thrower's host, reads them flying: `curveAhead`), on the
  side away from its host's middle (its own right with none). It flies out along an arc to that point, at most
  `reach` of arc, its path turning back across the line by twice its bend (its slots `out`, `curve` and `axis`;
  ordnance.js `steerBlade`), so it meets the line again as its flight out ends. Then it turns for its thrower at
  `turn` rad/s and is caught as it passes within its thrower's own radius (`bladeCaught`). It hurts the player once a
  throw, as it passes within its `radius` of them (`bladeHit`, `damage` times the damage scale). Only the player's EMP
  stops it, as it does every enemy ordnance in its blast: the player's shots never take it as a target, flares don't
  soak it and domes don't stop it. With its thrower gone it flies on straight until its life (`BLADE_LIVES` × reach /
  speed) runs out; with its host down it goes with it, as an ovarch's eggs do. Events: `bladeThrow { id, pos, dir }`, `bladeHit { id, pos }`,
  `bladeCaught { id, pos }`.

### The jammable gear (`gear`) *(PR 2)*

- **Data:** a part of role `gear` on a mount with `drives`: the index of the part it drives (resolved as `on` is, by
  `mountOn`), or the name of one of its host's acts. `ROLE_STATS.gear`: hull **80**, no shield, armoured, `big`,
  `jam` **5** s, and no `POINTS`.
- **The rule:** a gear never breaks. A hit that would destroy it calls the world's `jamGear(gear)` instead: its hull
  and shield refill, `gear.jam` is set to `jam` (counted down each step), a part it drives is stunned at least that
  long (it holds as any stunned ship does: a saw stops, a battery holds its fire), and it emits
  `gearJam { id, pos }`. While its jam runs it takes no damage. boss.js `jammed(host, act)` is true while a live gear
  of the host's that drives `act` is jammed; the host's AI holds that act. It never goes down, so it pays nothing and
  can't be farmed.

### The crusher jaws (`jaws`) *(PR 2)*

- **Data:** `ROLE_STATS[role].jaws = { reach, cone, tell, damage, shove }` and the host plan's `maw` (the point between
  its jaws). The clock is its host's: the Ironmaw's phases' `slam` (Infinity: shut).
- **The rule:** ai.js `jawsClock(ai, spec, every, able, near, dt)` counts `ai.slam` down; due, `able` (its gear not
  jammed) and with a player `near` (within `reach` of its maw and `cone` of its nose), it returns `'jaws'` and its
  tell starts (`ai.jaws` = `tell`); as the tell ends it returns `'slam'`, wherever the player went, and rests `every`.
  A tell its host stops being able to finish is broken off harmlessly, and it rests. `jawsOpen(ai, spec)` (0 shut to
  1 wide) is for the view: the Ironmaw's hinged upper jaw swings open and its maw blazes. The act `jaws` emits
  `jawsOpen { id, pos }`; the act `slam` runs the world's `slam(ship, from, dir, spec)` (`sim.slam`) from its maw along
  its nose: the rocks within its reach and cone are crushed (unscored, a derelict satellite too, as the intake and a collapse take them), and a player within its reach (past their
  radius) and cone is shoved `shove` out of the cone, square to its axis, then hurt `damage` times the damage scale.
  It emits `jawsSlam { id, pos, hit }` (`hit`: whether it caught the player).

## The Ironmaw

### Its body *(Owner: the size and look; My call: the rest)*

- **Role `ironmaw`**, `ROLE_RADIUS` **[115, 125]**, about twice the ringfort's. Class `armoured`, `big`, hull
  **2000**, shield **200** refilling at the standard rate. *(My call: more than any other boss for the largest)*
- **Its shape (`ironmawDesign`, two designs, alike but for the head: the thresher's and the crusher's):** a long, heavy chassis, wider at the front, its prow the Thresher's
  mouth (the saws and jaws come in PR 2, its intake's maw between them), a raised spine down its back carrying the
  railgun's mount, a row of capacitor banks down each side of the spine, piston rams and exposed gear wheels along
  its flanks, a belly with a furnace whose grates glow orange, and a bank of engines at its stern.
- **Its paint:** gunmetal and rust (a fixed paint for its role, as a raider's is drawn). Its lights are a boss's pale
  gold, as every boss's are; the furnace glows orange in a material of its own, brightening as it is hurt.
- **Its flight:** it lumbers: top speed **10**, turning **0.13** rad/s. It closes to its phase's range of the player
  and turns its front onto them, so its front follows a player who circles it slowly and one who circles fast gets
  round its side.
- **Its guards:** two **vents** (the dreadnought's role) set into its belly as the furnace's grates. Each armours the
  hull while it stands and tears into it when destroyed, as on the dreadnought. Their entry's line names no boss.
  *(My call: the furnace's grates are vents in look and rule; no new guard role)*
- **Points:** **4500** (the ovarch is 3500). Banks 200, machines 100.

### The railgun *(Owner: the weapon and its tell; My call: the numbers)*

- **Six capacitor banks**, three down each side of the spine, lighting from the stern forward, alternating sides.
  Each is armoured, about **110** hull, no shield, not a guard.
- **The charge** (`RAIL`): first **4 s** after it arrives, then its phase's cooldown (**8, 6, 4.5 s**), then a
  charge of **6 s** with every bank standing (a bank a second), then a **0.8 s** lock, then the shot.
- **The shot:** from the rail's muzzle along its locked aim, reach **1500**, width **5**, damage about **110** times
  the damage scale (at sector 8's 1.3×, 143: a full stock shield and over 40 of the hull). It stops at rocks and
  hulks (cover is a dodge).
- **Its mount** is a pivot on the spine that turns all the way round and elevates to straight up, down to about 20°
  under the spine's plane; it turns at about 0.8 rad/s, after the player's predicted point through the charge and
  onto the locked aim. A player below its reach under the belly is shot at its lowest aim.
- **Its tell:** the banks light one by one, the rail's line shows from the lock, and the muzzle flares. Then the
  shot is a heavy beam.

### The mini machines *(Owner: the machines and their waves; My call: they ride and detach, and the numbers)*

- **Role `pulser`** ("Shock machine"), radius about **4**: a small squat machine with an emitter dish, riding in
  **three sockets** on the Ironmaw's back and flanks. Class `light`, hull **45**, shield **15**.
- **Riding,** it pulses a wave whenever the player is within its wave's reach, so the hull guards itself.
- **Launched:** every its host's phase's `launch` seconds (**12, 9, 7**) while fewer than its `machines` (**1, 2,
  2**) fly, the oldest riding one detaches and flies off. It stands about **90** from the player on its own side of
  them and pulses whenever they are within reach. A socket whose machine died gets a new one **15 s** later.
- **Its wave:** every **4.5 s**, after a **1 s** tell (its dish glows and flickers), a shell growing at **200** to
  **140**, hurting about **9** times the damage scale and shoving **45**, its shell 3 thick. One cruising (60) away
  from it from 90 is caught at about 128; one that boosts away (150) through the tell is out of its reach. A free
  machine flies at up to **90**, so it keeps up with a cruising ship and not a boosting one.
- **Missiles:** a wave discharges **every** missile its shell passes, the player's and the enemies' alike. *(My call:
  it is an EMP, and an EMP doesn't take sides; one rule, no owner test)* Mines, flak shells, globs and eggs are not
  missiles and pass.

### Its phases *(My call)*

| Phase | At | Rail cooldown | Launch every | Machines flying | Spit every | Blades every | Jaws every | Range kept | Fire |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 100% | 8 s | 12 s | 1 | 5 s | 7 s | shut | 380 | 1 |
| 2 | 60% | 6 s | 9 s | 2 | 4 s | 6 s | shut | 380 | 0.7 |
| 3 | 30% | 4.5 s | 7 s | 2 | 3.5 s | 5 s | 6 s | 300 | 0.5 |

PR 2 added the Thresher's columns (`spew`, `blade` and `slam` in `BOSS_PHASES.ironmaw`; `slam` is Infinity while
its jaws are shut).

- **HUD:** the boss bar reads **IRONMAW**; the phase notes are **RAIL OVERCHARGED** (2) and **JAWS UNLOCKED** (3; PR 1's
  **FURNACE CRITICAL**).
- **The pool:** from **sector 8** (`BOSS_FROM`), so a run meets it after the ovarch's sector 6. *(Owner's suggestion)*
- **Debug key:** Shift+] brings one in.
- **Its entry** describes both halves as each lands, and its tip says to break its banks to slow the rail, change
  course once the rail locks, boost away from a glowing machine or shoot it, and (PR 2) keep off its front.

### The Thresher's front *(PR 2; Owner: the mechanics; My call: the numbers)*

- **Two saw rings** across its prow, counter-spinning at about **2.5** rad/s, each about **0.28** of its radius;
  touching one hurts about **25** and shoves **60**, at most once a second each.
- **The intake** between them pulls toward its maw within about **50°** of its front, reaching about **350**, at about
  **40%** of a stock ship's thrust, so cruising away gets away and drifting doesn't. It pulls rocks and hulks too, and
  the saws grind what reaches them.
- **Shrapnel:** every **5, 4, 3.5 s** by phase, at a player within **450** and within **60°** of its front, it spits
  a fan of **8** bolts (plus **2** for each rock or hulk it has ground since, up to **8** more) **10°** wide at **320**,
  each **6** times the damage scale.
- **Blades:** every **7, 6, 5 s** by phase each saw throws a blade (so two, curving out to either side) at a player
  within **500**: speed **150**, reach **450**, bending **35°**, **18** times the damage scale, radius **3**.
- **The jaws** (phase 3): every **6 s**, at a player within **200** of its maw in its **40°** cone, a **1.2 s** tell
  then the slam: **60** times the damage scale, shoved **80**.
- **Three gears** on its flanks: two drive the saws (and their blades), one the jaws. Each about **80** hull, jamming
  its part for **5 s**.

## The harness *(My call)*

`tests/ironmawfight.test.js`, on `fightkit.js`, at sector 8's damage scale (1.3×), 60 s a phase over six seeds, with
the pilots circling at **450** (the Ironmaw is twice the ringfort's size, so the kit's 400 would fly into its front).
The kit's ace gets an Ironmaw branch: as the rail locks, it turns square to the rail's line and its own motion (PR 2:
against the turn the rail's lead reads) and boosts for 1.5 s; (PR 2) within the spit's reach and cone it flies square out of the cone, boosting through the
jaws' tell; as a machine near it starts its tell, it boosts straight away from it; otherwise it shoots the nearest
flying machine within 350, then the nearest bank. PR 2 adds a close strafer that circles round the Ironmaw's nose,
250 from it and 20° off it (`roundTheFront`), and counts the front's spits, blades, saw touches and slams apart from
the bolts.

**The bands** (PR 1; PR 2 adds the front's):

| Band | Holds (sector 8, stock Wayfarer) |
|---|---|
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the phases |
| The rail lands on a drifter | At least **50%** of the rail shots fired at the strafer hurt it, in every phase |
| A dodge works | At most **15%** of the rail shots fired at the ace hurt it |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| The banks matter | With half the banks destroyed the strafer sees at most **70%** of the shots; with all, none |
| Getting close is deadly *(PR 2)* | The close strafer (circling at 250 in front) loses at least **twice** the hull of the strafer at 450, in every phase |

With the front on, every PR 1 band still holds, the ace's included.

## Built: PR 1

What changed from the design above as it was built, and why:

- **The wave's speed is 200, not 80.** At 80 a ship cruising away from 90 off is never caught: it closes at 20 a
  second and the shell dies at 140 first. The harness showed the machines hurting no one. At 200 the claim holds,
  and the tell is the dodge (boost away through it).
- **A free machine flies at 90, not 60.** At 60 it could never keep up with a cruising Wayfarer.
- **Phase 3 flies two machines, not three.** With three and the 4.5 s rail rest, the ace lost 16–29 hull a minute,
  spending its boost on waves and having none for the rail's jink. Two keep it within its band. All three sockets
  still pulse from the hull.
- **Two designs each** for the Ironmaw (thresher, crusher), its banks (can, cell) and its machines (dish, horn), as
  every enemy role has (the ship-plan tests' rule). Their mounts are the same on both.
- **The ace's dodge** boosts away from every machine in its tell at once, the nearer weighing more.
- **The first machine launches 6 s after it arrives** (`LAUNCH_FIRST`), then every phase's `launch`, so a fight shows
  its machines early.
- **The sockets rebuild forever while the hull stands,** each machine paying its points and its drop roll, as a
  carrier's bays launch fighters forever while they stand. A player who farms them does it under the rail. *(My
  call, after review)*

The table (sector 8, stock Wayfarer, a minute a phase, averaged over six seeds; "other" is everything but the rail,
which is the machines' waves):

| Pilot | Phase | Taken | Hull | Rails landed/fired | Other |
|---|---|---|---|---|---|
| strafer | 1 | 701 | 299 | 4.0/4.0 | 129 |
| strafer | 2 | 779 | 574 | 4.0/4.0 | 207 |
| strafer | 3 | 949 | 636 | 5.0/5.0 | 234 |
| ace | 1 | 2 | 0 | 0.0/4.0 | 2 |
| ace | 2 | 25 | 0 | 0.0/4.0 | 25 |
| ace | 3 | 55 | 9 | 0.2/5.0 | 31 |

With half the banks down the strafer sees 3 shots a phase, not 4–5 (9 of 13 over the three phases, 69%). With all
of them down it sees none.

## Built: PR 2

What changed from the design above as it was built, and why:

- **The shrapnel is a close-range blast: 12 bolts in a 4° fan at 10 each, reaching 300 (the bolts living 1.2 s), not
  8 in 10° at 6 reaching 450.** Spread 10° across about 170 from its maw, a fan is 30 wide against a ship of radius
  2.8, and the harness showed 4% of the bolts landing: the close strafer lost barely more than the far one. Tightened,
  about a third land on a ship close before it. Its reach of 300 from the maw keeps a ship circling at 450 out of it,
  so its fan is what makes getting close deadly, as the band asks.
- **Blades and spits lead along the turn the Ironmaw reads,** as its rail locks on (`curveAhead`, `leadCurve`). A
  blade thrown at the player's place flew out to where they had been, and landed 0 of 16 a minute on every pilot.
  A blade now flies out to where they will be as it gets there (no further than its reach of arc), so one who holds
  their turn meets it and one who changes it doesn't.
- **"Ground in its saws" is chewed at its bite.** The saws stand either side of the maw, so what the intake drags in
  reaches the maw between them; the well's `bite` (40) is where it is chewed up and counted.
- **The intake's numbers:** core 60, `drift` 25 (rocks and hulks), `bite` 40. Its strength of 16 is 40% of a stock
  ship's thrust: a pull across a ship's flight is mostly soaked by its grip, and one cruising away gets away.
- **Where the parts sit:** the saws stand either side of the prow, their axes out across it, at 0.28 of its radius;
  the saws' gears on the chassis's flanks where its cog wheels were, the jaws' gear aft on its right flank. The upper
  jaw (the top lip and its fangs) is hinged behind the lip (the plan's `hinge`), opening 0.5 rad through the tell. The
  maw is just before the mouth.
- **The jaws' clock waits a step the rail acts,** so a slam is never lost to a rail shot that comes due with it.
- **The close strafer circles in front.** "A strafer circling at 250 in front" is built as one circling round the
  Ironmaw's nose, 250 from it and 20° off it, so it stays before its front. One circling the hull at 250 spends most of
  its time on its flanks, where the front can't reach (the tip says to keep off its front).
- **The ace keeps off its front:** within the spit's reach and cone it flies square out of the cone, boosting through
  the jaws' tell. Without it the ace lost 16–23 hull a minute to the jaws and the spit.
- **The ace jinks against its turn.** The rail leads along the turn it reads a pilot flying (`curveAhead`), so a jink
  to the side the ace was already turning carried it into the lead. With the machines flying free of the intake (a
  part is never pulled by its host's well) they drove the ace through more of its boost, and a slower jink that way
  took 14 hull a minute in phase 3. Jinking against its turn, it takes no rail shot in any phase.
- **Its variants are 64,** not 16: the saws and gears each come in two designs, as every role does.
- **No pilot touches a saw** (none flies into its prow), so the saws' contact is shown by its tests, not the harness.

The table (sector 8, stock Wayfarer, a minute a phase, averaged over six seeds; "other" is everything but the rail;
"bolts" are the shrapnel and the waves' hits; blades and slams are landed of thrown or made):

| Pilot | Phase | Taken | Hull | Rails | Other | Bolts | Spits | Blades | Slams |
|---|---|---|---|---|---|---|---|---|---|
| strafer | 1 | 701 | 299 | 4.0/4.0 | 129 | 0.0 | 0.0 | 0.0/16.0 | 0/0 |
| strafer | 2 | 787 | 574 | 4.0/4.0 | 215 | 0.0 | 0.0 | 0.3/20.0 | 0/0 |
| strafer | 3 | 949 | 636 | 5.0/5.0 | 234 | 0.0 | 0.0 | 0.0/24.0 | 0/0 |
| close | 1 | 1232 | 1061 | 3.0/4.0 | 803 | 39.0 | 11.0 | 7.2/16.0 | 0/0 |
| close | 2 | 1378 | 1223 | 3.2/4.0 | 925 | 36.8 | 14.0 | 10.7/20.0 | 0/0 |
| close | 3 | 2020 | 1909 | 4.0/5.0 | 1448 | 41.2 | 16.0 | 4.2/24.0 | 8.0/8.0 |
| ace | 1 | 54 | 0 | 0.0/4.0 | 54 | 1.3 | 2.0 | 0.0/13.2 | 0/0 |
| ace | 2 | 78 | 0 | 0.0/4.0 | 78 | 1.2 | 1.8 | 0.7/12.0 | 0/0 |
| ace | 3 | 84 | 0 | 0.0/5.0 | 84 | 0.0 | 0.8 | 2.0/14.2 | 0/0 |

The close strafer loses 3.5, 2.1 and 3.0 times the strafer's hull by phase. With half the banks down the strafer
still sees 9 of 13 shots (69%, against at most 70%), and with all of them down none.

## Delivery

1. **Ironmaw 1: the body, the railgun and the machines.** The shockwave generalised (the jelly's and ringfort's
   moved onto it), the detaching part, the capacitor charge, the rail shot; the `ironmaw`, `capacitor` and `pulser`
   roles, designs, AI and entries; the pool, HUD and keys; the harness and bands; a "Built: PR 1" section here.
2. **Ironmaw 2: the Thresher's front.** Contact hurt (the leviathan's body moved onto it), the saw ring, the intake on
   the Maelstrom's well, shrapnel, the returning blade, the gear and the jaws; their numbers on the Ironmaw; the
   harness's front bands; a "Built: PR 2" section here.

## Left to the builder

- Every number marked "about", tuned to the bands, recorded in the Built sections.
- The exact shapes of the hull, banks, machine, saws and gears.
- The intake's data shape, which follows the Maelstrom's well.
- Anything marked *(My call)*, changed with a reason in the PR.
