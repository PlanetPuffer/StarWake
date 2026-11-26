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
- **Draw cost:** no boss over 17 ships. The Ironmaw is 15 at most: the hull, 6 capacitor banks, 2 belly vents, 3
  machines (PR 1), and in PR 2 2 saws, a jaw and 3 gears would make 18, so the jaw is the hull's own geometry, not a
  ship: 17. *(My call)*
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

- **Data:** a part of role `saw`, planned as a ring at a share of its host's radius; `ROLE_STATS.saw` gives `spin`
  (radians a second) and `contact`; its mount gives `turn` (1 or −1, so two can counter-spin).
- **The rule:** it turns at its own `spin` (the ringfort's rings turn at their phase's; a saw carries its own), it
  never breaks, and a hit on it passes `relay` to its host. Touching it hurts by the general contact rule below.
  A stunned (jammed) saw stops turning and hurts nothing.

### Contact hurt (`contact`) *(PR 2)*

- **Data:** `ROLE_STATS[role].contact = { damage, shove, rest }`.
- **The rule:** a player within a ship's hull (its boxes, or its radius) plus `CONTACT_GAP` is hurt `damage` times
  the damage scale and shoved `shove` out of it, at most once every `rest` per ship; a stunned ship hurts nothing. The
  leviathan's body uses it with its numbers (12, 30, 1), so its fight doesn't move.

### The intake (`intake`) *(PR 2, on the Maelstrom's gravity well)*

- **Data:** the host plan's `intake` (the point it pulls toward, in its frame) and `ROLE_STATS[role].intake`, the
  well's numbers in the Maelstrom's shape (its strength and reach), plus a `cone` it pulls within (its front).
- **The rule:** the Maelstrom's well pulls the player, rocks and hulks toward the point, in the cone only. What it
  pulls into its saws is ground (`grind`), and each rock or hulk ground counts toward its next shrapnel spit (`ai.chewed`).
  Built on the Maelstrom's well, not a second pull: PR 2 waits for that PR and reads its interface.

### Shrapnel spit (`spew`) *(PR 2)*

- **Data:** `{ every, reach, cone, count, chew, most, fan, speed, damage, life }`: its clock, the player's reach and
  cone off its front, the bolts a spit fires and how many each thing chewed adds (up to `most`), the fan they spread
  over, and the bolts' speed, hurt and life.
- **The rule (the world's `spew(ship, from, dir, spec, count)`):** a shotgun fan of enemy bolts with the role's own
  speed and spread, aimed at the player's lead; `ai.chewed` is spent by the spit.

### The returning blade (`blade` ordnance) *(PR 2)*

- **Data:** `{ speed, reach, bend, damage, radius }`.
- **The rule:** a new ordnance kind, `blade`. It leaves its thrower turned `bend` off the line to the player, flies
  out for `reach / speed`, its path bending back, then homes on its thrower's point (where it was thrown from, as the
  thrower carries it) and is caught when it reaches it. It hurts the player once a throw, as it passes within its
  `radius` of them. Shots don't stop it (it is steel); flares don't lure it (it isn't guided at the player).

### The jammable gear (`gear`) *(PR 2)*

- **Data:** a part of role `gear` on a mount with `drives`: the index of the part it drives (resolved as `on` is),
  or the name of one of its host's acts; `ROLE_STATS.gear.jam` (seconds).
- **The rule:** a gear never breaks. A hit that would destroy it jams what it drives instead: a part is stunned for
  `jam` (it holds as any stunned ship does: a saw stops, a battery holds its fire); a host's act is held for `jam`
  (`jammed(host, act)`). The gear's hull refills, and it takes no damage until the jam ends.

### The crusher jaws (`jaws`) *(PR 2)*

- **Data:** `{ reach, cone, tell, damage, shove }` and the host plan's `maw` (the point between its jaws).
- **The rule:** an act `slam`: after its tell (the jaws open, glowing), a player within `reach` of the maw and within
  `cone` of its front is hurt `damage` times the damage scale and shoved out of the cone; rocks there are crushed.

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

| Phase | At | Rail cooldown | Launch every | Machines flying | Range kept | Fire |
|---|---|---|---|---|---|---|
| 1 | 100% | 8 s | 12 s | 1 | 380 | 1 |
| 2 | 60% | 6 s | 9 s | 2 | 380 | 0.7 |
| 3 | 30% | 4.5 s | 7 s | 2 | 300 | 0.5 |

PR 2 adds its Thresher numbers to each phase (blade throws, spits, and the jaws in phase 3).

- **HUD:** the boss bar reads **IRONMAW**; the phase notes are **RAIL OVERCHARGED** (2) and **FURNACE CRITICAL** (3),
  which PR 2 makes **JAWS UNLOCKED**.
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
The kit's ace gets an Ironmaw branch: as the rail locks, it turns square to the rail's line and its own motion and
boosts for 1.5 s; as a machine near it starts its tell, it boosts straight away from it; otherwise it shoots the
nearest flying machine within 350, then the nearest bank.

**The bands** (PR 1; PR 2 adds the front's):

| Band | Holds (sector 8, stock Wayfarer) |
|---|---|
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the phases |
| The rail lands on a drifter | At least **50%** of the rail shots fired at the strafer hurt it, in every phase |
| A dodge works | At most **15%** of the rail shots fired at the ace hurt it |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| The banks matter | With half the banks destroyed the strafer sees at most **70%** of the shots; with all, none |

PR 2's bands: **getting close is deadly** (a strafer circling at 250 in front loses at least twice the hull of the
strafer at 450), and the ace still loses at most 10 a minute.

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
