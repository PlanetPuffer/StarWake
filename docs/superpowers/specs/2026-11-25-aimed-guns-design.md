# Aimed guns: mounts that turn, shots from the drawn muzzle, a kick on every shot

**Date:** 2026-11-25. **Status:** approved by the owner's standing instruction (the owner asked for the rework).

## The ask

The owner, watching the encounters tab: turrets on the ground and on ships and bosses sit still while shots come
out of them; the missile battery too. Every thing with a gun should turn and aim where its shots really leave, and
show a small animation as it fires. Find everything else with the same fault.

## Audit

How to read it. **Turns:** whether the drawn gun turns toward what it fires at. **Muzzle:** whether the sim's shot
leaves the drawn barrel, along it. **Fire anim:** what the view shows as it fires. The encounters show (`sim/show.js`,
`sim/showpilot.js`, `render/show.js`) runs the game's own sim and `render/actors.js`, so every row holds in play and
in the show alike.

| Thing | Sim: where the shot leaves, which way | Drawn | Turns | Muzzle | Fire anim |
| --- | --- | --- | --- | --- | --- |
| **Flak gun** (ground) | Fixed barrel tips (`plan.guns`, turret front at −Z), along the lead to the player (up to 70° from straight up) | Barrels level, facing −Z, never move | **No** | **No**: bolts climb steeply out of level barrels | Flash at the tip |
| **Missile battery** (ground) | Fixed rail mouths, straight at the player (homing) | Launcher tipped up, facing −Z, never moves | **No** | **No**: missiles leave sideways or backwards from the rails | Rails glow before a salvo; sparks at the battery's centre |
| **Beam tower** (ground) | Lens point (plan gun, −Z of the head), along `ai.aim` (lagging the player) | Lens on the head's −Z, never moves | **No** | **No**: the beam leaves a fixed lens in any direction | Lens glows while it aims; the beam line |
| **Point defense** (ground) | Fixed barrel tip at rest, a line to the shot it kills | The whole mesh yaws to `ai.track` in the view; no pitch | View only | **No**: the line starts at the unturned muzzle | Eye flares; a beam line |
| **Mine mortar** (ground) | Mouth of an upright tube, a lob to a point near it | Upright tube | n/a (it lobs up) | Yes | Mouth glows; nothing moves |
| **Carrier turret** (boss part) | Barrel tips after the part is turned, along its aim | The whole part (base ring and all) snapped onto the aim each step (`pin`, `AIMS`) | Snaps, no rate | Yes | Flash at the tip |
| **Ringfort turret** (on its rings) | As the carrier's | As the carrier's: the whole part, base ring off its band | Snaps, no rate | Yes | Flash at the tip |
| **Dreadnought battery** (`broadside`) | Barrel tips after the part is turned, along its aim | The whole casemate snapped onto the aim, mounting plate off the hull | Snaps, no rate | Yes | Eye flares before and through a volley; flash |
| **Dreadnought salvo tubes** (on its spine) | Hatch points, straight at the player (homing) | Hatches on the spine, nothing moves | n/a (fixed) | **Direction no**: missiles leave the deck sideways | Sparks at the hull's centre |
| **Dreadnought beam** | Prow emitter, along the sweep | Emitter lens; the beam line | n/a (the line shows it) | Yes | Charge line, then the beam |
| **Ringfort flak cannons** (core caps) | `cannonMuzzle` along `cannonAim` | Each cannon group turned to `ai.aims[k]` | Snaps, no rate | Yes | Muzzle glows before a shell; no kick |
| **Gunboat** (raider) | Points just above its domes, along the lead to the player, any way | Domes with a slit facing −Z, no barrels, never move | **No** | **No**: bolts leave the air over a dome | Flash over the dome |
| **Frigate** (raider) | Pod mouths, straight at the quarry (homing) | Pods facing forward | n/a (fixed) | **Direction no**: it circles side-on, so missiles leave its pods sideways | Sparks at its centre |
| **Dart, strafer** (raiders), **wingmen** | Nose guns, along the nose (darts, strafers) or within 6° of it (wingmen) | Nose guns | The ship turns | Yes | Flash at the tip |
| **Sniper** | Nose tip, along `ai.aim` while it steers its nose there | Nose gun | The ship turns | Yes (its nose is on the aim) | Aim line, then the beam |
| **Elites' kits** | Primaries through the role's guns (as above); secondaries just ahead of the nose | As the role | As the role | As the role | As the role |
| **The player** | Nose guns, converging | Nose guns | The ship turns | Yes | Flash |
| **Wingman drone** | Its centre, at the lead, any way | The view turns the craft onto its target | View only | Near: from its centre, about a radius behind its nose | Flash at its centre |
| **Leviathan, ovarch, barbshell** | Jaws or maw | Creatures: a mouth, not a gun | n/a | n/a | The fling of acid; the barbshell's lid |
| **Hostile satellites** (relay, tender), **hive, radar, generator, minelayer, rammer, shield drone** | No guns | | | | |

**Ten things have the fault:** the flak gun, the battery, the beam tower and point defense on the ground; the
carrier's and the ringfort's turrets, the dreadnought's batteries and the ringfort's cannons on the bosses (they turn,
but snap in one step, the turrets and batteries by tilting their whole body off their mount); the gunboat; and the
launchers whose missiles leave sideways (the frigate's pods and the dreadnought's tubes). The drone is near enough
and gets its shot moved to its nose. The mortar needs only a kick.

## Approaches

1. **A turning mount in the sim, drawn from it (chosen).** Each gun mount has a yaw and a pitch in its ship's own
   frame, turned at a limited rate toward what it wants; a shot leaves the mount's muzzle along its barrel; the view
   draws the mount from that same state. Shots and barrels can never disagree, and point defense's view-only turn
   goes away.
2. **Turn the barrels in the view only**, toward the player or the last shot. Cheap, but the sim keeps firing from
   fixed points along any direction, so the barrels and the shots disagree whenever the aim moves faster than the
   drawing. It doesn't meet "aim where the shots actually come out".
3. **Turn the whole part, as the boss parts do now.** A base can't stay on the hull or the ground, there's no split
   between a yaw ring and elevating barrels, and a ground target would lift off the ground. Rejected; the bosses'
   whole-part turn is replaced too.

## The design

### A pivot: one gun mount

A plan may carry `pivots`, one per gun mount (the name `mounts` is taken by a boss's part mounts):

```
{ at: [x, y, z],          // the mount's centre, in the ship's frame
  up: [0, 1, 0],          // the axis it yaws about (a lower cap's cannon: [0, -1, 0])
  face: [0, 0, -1],       // the way its barrels point at rest (a vertical tube: [0, 1, 0])
  guns: [k, …],           // which of plan.guns it carries (their points planned at rest)
  yaw: [min, max] | null, // limits (radians) about `up`; null turns all the way round
  pitch: [min, max],      // limits above (+) and below (−) its rest plane
  rate: [yaw, pitch],     // radians a second
  kick: d,                // its fire animation: the barrels slide back d along their axis (a hatch: out, d < 0)
  lit: bool }             // its glow parts glow on their own (a ringfort cannon's muzzle)
```

Parts carry `pivot: k` to turn with mount `k`'s yaw, and `elevates: true` as well to pitch with it (the barrels,
which also take the kick). `gen/parts.js`'s `cannon()` takes the flags. A plan's other guns are as before.

A ship with pivots carries `ship.pivots`, one `{ yaw, pitch, fired }` each (`fired`: the sim time of its last shot,
−∞ before one). `src/sim/pivots.js` is pure (Three's vectors, no world):

- `createPivots(plan)`;
- `pivotOf(plan, g)`: the pivot carrying gun `g`, or −1;
- `gunPoint(ship, g, out)`: gun `g`'s muzzle in the world, through its pivot's yaw and pitch when it has one;
- `barrel(ship, k, out)`: pivot `k`'s barrel direction in the world;
- `turnPivot(ship, k, want, dt)`: turns pivot `k` toward world direction `want` by its rates, inside its limits
  (the short way round when its yaw is unlimited), and returns the angle left between its barrel and `want`;
- `aimPivot(ship, k, want)`: the same, at once (for a tower whose aim already lags by its own rule).

The world's `muzzle()` and the AI's `gunAt()` both become `gunPoint`. `fireEnemy` fires a pivoted gun along its
pivot's barrel (spread applied) and sets its `fired`; an unpivoted gun fires as now. A turret's AI turns its pivot
toward the lead and asks to fire only when the barrel is within **`ON_AIM` (3°)** of it, so it never fires off its
target while it slews.

### The view

`buildShipMesh` builds, per pivot, a yaw group at `at` turned to its rest frame, a pitch group inside it, and a slide
inside that; the parts are placed back where they were planned at rest. `userData.setPivot(k, yaw, pitch, kick,
glow)` poses them. `actors.js` poses every ship's pivots each frame from the sim's state (unblended: they turn slowly,
so a step's change is too small to see) and its kick from `time − fired`: back over `RECOIL_IN` (0.04 s), home over
`RECOIL_OUT` (0.25 s). The muzzle flash stays the `shot` event's, now at the turned muzzle. A launch flashes at each
tube's mouth (the `missile` event carries them) instead of sparking at the ship's centre.

This replaces the ringfort's `cannons` / `cannon: k` / `setCannon` / `ai.aims`, the point-defense yaw in
`actors.js`'s LOOKS, and `boss.js`'s `AIMS` whole-part turn (a part now always sits at its mount's rest).

### Each thing (looks and rates are my calls)

| Thing | Yaw (rate, limits) | Pitch (rate, limits) | Kick | Shot |
| --- | --- | --- | --- | --- |
| Carrier and ringfort turret | 1.5 rad/s, all round | 1.0 rad/s, −5° to 85° | 0.25 back | Fires within ON_AIM |
| Dreadnought battery | 1.0 rad/s, ±60° | 1.0 rad/s, ±60° (its cone) | 0.3 back | Volleys as now, each bolt along the barrel |
| Ringfort cannon | 1.2 rad/s, all round | 0.8 rad/s, −droop to 85° | 0.15 back (its scale) | Fires on its clock once within ON_AIM; else it holds, lit |
| Flak gun | 1.6 rad/s, all round | 1.2 rad/s, 15° to 85° | 0.3 back | Fires within ON_AIM |
| Battery launcher | 0.9 rad/s, all round | 0.6 rad/s, 20° to 60° | 0.35 back | A due salvo waits, lit, until within 6°; missiles leave along the rails |
| Beam tower head | Slaved to `ai.aim` (its own lag) | Slaved, −30° to 85° | none | The beam leaves the turned lens |
| Point defense | 5 rad/s, all round | 4 rad/s, −10° to 85° | 0.2 back | Its PD_TURN dwell starts once within ON_AIM |
| Mortar tube | fixed | fixed | 0.4 back | As now |
| Gunboat domes | 1.4 rad/s, all round | 1.0 rad/s, −20° to 80° | 0.2 back | Fires within ON_AIM; domes gain twin barrels |
| Frigate pods, dreadnought tubes | fixed | fixed | pods 0.15 back; hatches pop out 0.3 | Missiles leave along the pod or tube, then home |
| Drone | n/a | n/a | n/a | Its shot leaves its nose (a radius ahead, along the shot) |

### Difficulty

A limited turn rate makes the guns easier in two ways. A gun's first shot waits until its barrel comes round, up to
about 2 s for a battery turned the wrong way. A player crossing a gun close and fast can outrun its traverse, and it
holds fire while they do: a 1.5 rad/s turret loses a 60 u/s player crossing square inside 40. Far off, nothing
changes, since the barrel keeps up. Missiles leaving along their tubes take an arc into the player rather than a
straight line, so they arrive a little later.

The boss harness bands (`tests/fightkit.js`, #93's) must keep passing. If one fails, the turn rate is tuned, not the
band. The difficulty-curve tests (`tests/curvekit.js`) must keep passing the same way.

### Determinism

Turning draws no random numbers. The spread still draws from the world's rng as now, one draw per shot, so a seed's
stream changes only where shots are gated by the aim.

## The PRs

1. **The pivots and the bosses:** `pivots.js`, the view, the carrier's and the ringfort's turrets, the dreadnought's
   batteries, the ringfort's cannons.
2. **The ground:** the flak gun, the battery, the beam tower, point defense, the mortar's kick.
3. **Everything else:** the gunboat, the frigate's pods, the dreadnought's tubes, the drone.

Each is reviewed and merged on its own.

## Tests

Each PR covers its own things with these checks:

- the muzzle and the shot's origin agree;
- the mount turns toward its target at its rate, and stays inside its limits;
- shots follow the barrel;
- the kick's `fired` is set on each shot;
- the view's barrel lies along the sim's;
- determinism: two runs of a seed agree.

The browser check runs on port 5194: a turret mid-turn and a battery firing, in play and in the encounters tab.

## Left to the builder

- Each design's pivot placement and part flags.
- The kick's curve within RECOIL_IN and RECOIL_OUT.
- How `turnPivot` handles a target outside the limits: it turns to the nearest limit and returns the angle left.

## Built: PR 1

The pivots module (`src/sim/pivots.js`), the view's mounts and kick, the carrier's and the ringfort's turrets, the
dreadnought's batteries and the ringfort's cannons. The rates stand as designed, with no tuning:

| Mount | Yaw | Pitch | Rate (yaw, pitch rad/s) | Kick |
|---|---|---|---|---|
| Turret | free | -5° to 90° | 1.5, 1 | 0.25 |
| Battery | ±60° | ±60° | 1, 1 | 0.3 |
| Ringfort cannon | free | -droop to 90° | 1.2, 0.8 | 0.3 of its drum, lit |

The harness, before (origin/main 232bf38) and after. Every band passes in both.

| Fight | Pilot, phase | Hull lost, before → after | Bolt hits, before → after |
|---|---|---|---|
| Dreadnought, sector 1 | strafer 1 / 2 / 3 | 55 / 260 / 462 → 56 / 223 / 425 | 15.7 / 25.0 / 36.2 → 16.8 / 22.0 / 34.3 |
| | ace 1 / 2 / 3 | 0 / 0 / 0 → 0 / 0 / 0 | 2.5 / 2.3 / 4.2 → 2.0 / 1.8 / 3.5 |
| | strafer 1, batteries destroyed | | 2.7 → 1.5 |
| Ringfort, sector 4 | strafer 1 / 2 / 3 | 17 / 80 / 140 → 0 / 34 / 116 | 1.3 / 3.2 / 3.5 → 1.3 / 1.5 / 3.5 |
| | ace 1 / 2 / 3 | 0 / 0 / 0 → 0 / 0 / 0 | 1.3 / 1.0 / 0.3 → 1.5 / 0.0 / 0.5 |

The fights are a little easier, as the difficulty note expected: the batteries and turrets wait to come onto the
pilot, and the ringfort's cannons fire a shell or two fewer a minute while they turn.

Rulings:

- `turnPivot` returns the angle left to the target, as designed, so a gun at its limit holds fire at what lies past
  it (a battery's lead running past its 60°). The ringfort cannon alone fires by what it can reach (`reachLeft`):
  a player below its droop is shot at its lowest, as before.
- A turret and a ringfort cannon elevate to 90°, not the designed 85°: straight up stays in reach, as it was before
  the guns turned, so neither has a blind spot overhead.
- A mount aims from its centre, not its next gun's muzzle: a player straight over a turret holds its yaw (from the
  muzzle, off the axis, it spun at full rate), and its guns side by side share one aim.
- The distress test's pinned carrier runs were re-pinned: the turrets' shots now wait on their turn.

## Built: PR 2

The flak gun, the missile battery, the beam tower, point defense and the mortar, each on a gun mount:

| Mount | Yaw | Pitch | Rate (yaw, pitch rad/s) | Kick |
|---|---|---|---|---|
| Flak gun | free | 15° to 90° | 1.6, 1.2 | 0.3 |
| Battery launcher | free | 20° to 60°, stowed at its rails' planned tilt | 0.9, 0.6 | 0.35 |
| Beam tower head | free | -30° to 90° | 3, 2.5, turning after its lagging aim | none |
| Point defense | free | -10° to 90° | 5, 4 | 0.2 |
| Mortar tube | fixed | fixed | none | 0.4, down its axis |

There is no surface fight harness in the tests, so these numbers come from a scripted run: a player circling each gun
for 40 s over six seeds (on `origin/main` 5cd0197, then on this branch). The beam tower circled at radius 300, height
150, 40 u/s, and the mortar at radius 250, height 150, 60 u/s.

| Gun, circle | Fired, before → after | Damage to the player, before → after |
|---|---|---|
| Flak, radius 220, height 260, 60 u/s | 72.3 → 70.3 bolts | 2.0 → 1.0 |
| Flak, radius 60, height 120, 60 u/s (close, fast) | 70.8 → 66.0 bolts | 6.0 → 4.4 |
| Battery, radius 300, height 200 | 7.0 → 7.0 salvos | 26.3 → 25.3 |
| Battery, radius 380, height 40 (about 6° up) | 4.8 → 4.8 salvos | (the circle meets the ground) |
| Beam tower | 6.0 → 6.0 beams | 0 → 0 |
| Mortar | 11.0 → 11.0 lobs | 0 → 0 |
| Point defense, a player missile a second from 200 out | 200 → 200 of 240 downed | |

The flak gun fires a few bolts fewer while it turns, and loses a close, fast circle a little. The rest fire as often as
before: a battery's salvo waits a moment for its launcher, and point defense turns fast enough to keep its rhythm. The
difficulty-curve tests (`tests/curve.test.js`) are built from the threat tables, not the sim, and pass unchanged.

Rulings:

- The flak gun, point defense and the tower head elevate to 90°, not the designed 85°. This is PR 1's rule: nothing
  has a blind spot straight overhead (the flak gun fires within 70° of straight up).
- A battery fires a due salvo once it is within 6° of as near the player as its rails can turn (`reachLeft`), not
  within 6° of the player. Its missiles home, and with its 20° floor a player low on the horizon would otherwise never
  be fired on.
- A missile off a launcher's rail leaves within 4° of the rail (`RAIL_SPREAD`) instead of the 20° fan toward its prey,
  so it leaves along the rail. Each missile still takes its two spread draws.
- A mount may carry `stow`, the pitch it starts at: a battery's rails are planned level and start at their drawn tilt.
  Every mount starts inside its limits (a flak gun on its 15° floor).
- The tower's head is not set at once on its aim, as designed. Its aim jumps onto the player at each cue, so a head
  set on it snapped round in one step. Instead the head turns at 3 / 2.5 rad/s toward the lagging aim (`ai.want`), round
  in about a second, well inside its 1.2 s before it locks. Its `ai.aim` is its lens's barrel, so its beam (in the sim)
  and its line (in the view) go only where the lens points. There is no `aimPivot`. `gunLocal` is the muzzle in the
  ship's frame, and the view's line places it by the drawn pose.
- Point defense turns in the world's `intercept`, where it picks its target; the acts are now given the step's `dt`. Its
  tell restarts if its barrel drifts off its target or it picks a new one.
- Every enemy `missile` event carries `mouths`, and the view flashes at each. That includes the frigate's pods and
  the dreadnought's tubes, ahead of PR 3, which turns their missiles along their tubes.
- Tests changed for the turn: the flak gun's dead-on test lets it come round first and asks that every shot pass
  within the player's radius (guns side by side share one aim from the mount's centre). The battery's flares test and
  point defense's two tests allow for the turn. The surface fliers' pinned trace (`tests/wing.test.js`) is re-pinned:
  the ground guns' spread draws now fall elsewhere.

## Built: PR 3

The gunboat's domes, the frigate's pods, the dreadnought's tubes and the drone:

| Mount | Yaw | Pitch | Rate (yaw, pitch rad/s) | Kick |
|---|---|---|---|---|
| Gunboat dome (two a ship, twin barrels each) | free | -20° to 90° | 1.4, 1 | 0.2 |
| Frigate pods (one fixed mount for both) | fixed | fixed | none | 0.15 |
| Dreadnought hatches (one fixed mount, facing up) | fixed | fixed | none | -0.3: they pop out |

The drone's bolt leaves DRONE_RADIUS ahead of it along the shot; it faces its target, so that is its nose.

Numbers, before (`origin/main` 0abf48d) and after. The raiders have no fight harness in the tests, so these come from
scripted runs: each raider flies its own AI at a player circling for 40 s, the player's shield off so that every hit
counts. For the gunboat, two set-ups over 24 seeds: "belt" (a sector, the boat starting 320 ahead, both designs) and
"arena" (a quiet arena, the boat starting behind the circle).

| Gunboat, the player's circle | Shots, before → after | Hits, before → after |
|---|---|---|
| Belt, radius 600, 50 u/s | 85.7 → 71.3 | 2.9 → 2.5 |
| Belt, radius 150, 70 u/s | 109.3 → 94.5 | 7.5 → 5.3 |
| Arena, radius 600, 50 u/s | 85.5 → 75.7 | 1.5 → 1.8 |
| Arena, radius 150, 70 u/s | 99.1 → 86.0 | 7.5 → 4.6 |

| Frigate (six seeds), the player's circle | Missiles, before → after | Damage, before → after |
|---|---|---|
| Radius 600, 50 u/s | 12.0 → 12.0 | 72 → 72 |
| Radius 150, 70 u/s | 12.3 → 12.3 | 150 → 126 |

The dreadnought's harness (`tests/dreadnoughtfight.test.js`), whose bands all pass in both:

| Pilot, phase | Damage taken, before → after | Missile hits, before → after |
|---|---|---|
| Strafer 1 / 2 / 3 | 229 / 506 / 701 → 229 / 497 / 692 | 0 / 12.0 / 15.0 → 0 / 11.5 / 14.5 |
| Ace 1 / 2 / 3 | 12 / 29 / 21 → 12 / 16 / 24 | 0 / 1.0 / 0 → 0 / 0.3 / 0 |

Far off, the gunboat lands about as many hits as before. Close in, it lands 30 to 40% fewer. I tried each cause on the
close circles:

- Turning: with near-instant domes (20 rad/s) it lands 5.9 and 5.4, so the turn rate costs it about 0.6 to 0.8 hits.
- The floor: with instant domes and no floor it lands 7.5 and 7.1, as before. The rest of the loss is the -20° floor.
  A gunboat banking round a close player often has them under its deck, and the old guns fired through the hull at
  them. A gun whose shots leave its barrel cannot.

Whether to win that threat back is the owner's call, through the gunboat's fire interval or its bolt damage, not its
turn rate. It is in `docs/backlog.md`. The frigate's and the dreadnought's missiles take an arc out of their tubes and
land a little less often.

Rulings:

- The gunboat's domes elevate to 90°, not the designed 80°: PR 1's rule, no blind spot overhead.
- The domes' barrels sit high on the dome (0.35 over the deck) and reach 0.65 from its centre. A monitor's domes are
  0.27 of its length apart. So at every turn in their limits the barrels clear the deck, the other dome and the bridge,
  with the designed -20° floor kept.
- `track` turns every mount a ship has, each from its own centre, and returns the next gun's angle left; it takes
  what to aim at (the gunboat's quarry, a wingman or the freighter when it has one). The domes turn whenever the
  gunboat sees its quarry, so they come into range already turned, and fire only inside GUNBOAT_RANGE.
- The gunboat's domes turn and decide to fire in a pass of their own (`aiGuns`), after every ship has flown its step
  and just before they fire. Turned in the AI's pass, before its flight, a hull turning hard under them carried their
  barrels about 1° off their aim by the time the shot left. The bosses' turrets and the ground guns still turn in the
  AI's pass. A ground gun never moves, and a boss turns slowly enough that the error is well under a player's width.
  This is in `docs/backlog.md`.
- With the gunboat's domes on mounts, no controls carry `aim`, so `fireEnemy` no longer takes one: a gun on a mount
  fires along its barrel, and any other along the nose.
- Every enemy missile launcher now sits on a mount, so the launch path's fan toward the prey (and `ENEMY_MISSILE`'s
  `spread`) is gone.
- A bastion's one mirrored dome became two explicit domes, one each side, so each turns on its own.
- The no-wing quarry trace (`tests/wing.test.js`) is re-pinned. The gunboat fires fewer shots, so the rolls drawn after
  its spread draws (the strafer's orbit timers) fall elsewhere. The gunboat's own flight is unchanged.

## Built: gunboat cover

PR 3 cost the gunboat 30 to 40% of its hits on a player circling close, because its deck domes cannot reach below
its hull. This puts a gun there:

| Mount | Yaw | Pitch | Rate (yaw, pitch rad/s) | Kick |
|---|---|---|---|---|
| Gunboat deck dome (two a ship) | free | -20° to 90° | 3, 2.5 (was 1.4, 1) | 0.2 |
| Gunboat belly dome (one a ship, yawing about -Y) | free | 0° (level with the belly) to 90° (straight down) | 3, 2.5 | 0.2 |

Numbers come from PR 3's harness, unchanged: the gunboat flies its own AI at a player circling for 40 s, the player's
shield off. "Old" is `origin/main` 0abf48d, before the domes turned. "Main" is fe2900b, after them.

Over 24 seeds, as in PR 3's table:

| Gunboat, the player's circle | Old | Main | Belly dome alone | Belly dome, rates 3 / 2.5 (built) |
|---|---|---|---|---|
| Belt, radius 600, 50 u/s | 2.92 | 2.54 | 2.96 | 3.75 ± 0.47 |
| Belt, radius 150, 70 u/s | 7.46 | 5.29 | 6.04 | 7.75 ± 0.57 |
| Arena, radius 600, 50 u/s | 1.54 | 1.75 | 1.83 | 2.04 ± 0.35 |
| Arena, radius 150, 70 u/s | 7.46 | 4.58 | 5.79 | 6.17 ± 0.34 |

The same over 48 seeds, which halves the noise:

| Gunboat, the player's circle | Old | Main | Built |
|---|---|---|---|
| Belt, radius 600, 50 u/s | 3.25 | 2.54 | 3.69 ± 0.35 |
| Belt, radius 150, 70 u/s | 7.54 | 5.15 | 7.02 ± 0.39 |
| Arena, radius 600, 50 u/s | 1.69 | 1.71 | 2.13 ± 0.26 |
| Arena, radius 150, 70 u/s | 7.42 | 4.67 | 6.31 ± 0.26 |

Hits in 40 s, with each figure's standard error over its seeds. Shots per run: 107 and 95 close in (old 109 and 99).

- **Close in:** the belt is back to the old rate. The arena wins back about 60% of what PR 3 lost (4.6 to 6.2 of 7.5).
- **Far off, the brief's "unchanged" is not met.** Every run lands above the old game, by 15 to 30% (0.4 to 0.8 hits,
  about one combined standard error), and above main by 15 to 50% (0.3 to 1.2 hits; the belt's 2.54 to 3.69 over 48
  seeds is about 2.7 combined standard errors). The 48-seed runs share seeds 1 to 24 with the 24-seed ones, so they are
  not a separate check. The belly dome alone already adds some (3.02 and 1.96 over 48 seeds), and the quicker domes the
  rest: on the wide circle the gunboat still keeps station 220 off the player's side, so the same close turns count.
  With the arena's shortfall, it was the owner's call. Settled (Owner, 2026-11-26): keep as built.

The rate sweep with the belly dome, over 48 seeds (belt close / arena close, then belt far / arena far):

| Rates | Close | Far |
|---|---|---|
| 1.4, 1 | 5.79 / 5.83 | 3.02 / 1.96 |
| 2, 1.5 | 6.40 / 6.08 | 3.42 / 2.10 |
| 2.5, 2 | 6.85 / 6.21 | 3.73 / 2.02 |
| 3, 2.5 | 7.02 / 6.31 | 3.69 / 2.13 |
| 4, 3 | 7.02 / 6.29 | 3.85 / 2.21 |
| 6, 5 | 7.10 / 6.98 | 3.81 / 2.40 |
| 50, 50 (24 seeds) | 7.58 / 7.13 | 3.92 / 2.38 |

Past 3 / 2.5 the gain stops until about 6 / 5. The arena's last hit needs near-instant domes, not a moderate raise.
97% of the shots at 3 / 2.5 leave within 0.5° of the lead. The lost hits are the close-range shots, where the needed
turn (the player's crossing, the hull's own turning, and the yaw near straight up or down) outruns the dome. Domes at
6 / 5 would turn faster than point defense and push far-off hits clearly up, so they are not built. Settled (Owner,
2026-11-26): keep as built.

Rulings:

- **One belly dome on every gunboat, amidships on the centre line,** on both designs. Under the hull a player is
  inboard of a bastion's sponsons, so one dome there sees the whole underside. A mirrored pair would add guns, not
  cover: the gunboat has one fire interval, whichever gun fires. The dome sits at the hull's middle, clear of the
  thrusters' fore and aft stations (0.22 of the length in from each end), so no jet lands on it.
- **The belly dome's floor is level with the belly, not a mirrored -20°.** It is a deck dome turned over, but at a
  mirrored floor its shots would go up into the belly below about 3° (measured on 40 plans). From level down, the deck
  domes and the belly dome together cover every direction. A test turns the belly dome through its whole range on 40
  seeds. It checks that the barrels clear the belly and that no shot's line crosses any part of the ship.
- **A gun that cannot bear gives its turn up.** The guns still take turns, but `track` now passes the turn on to the
  next gun in order whose mount is on aim. Without this, a deck dome's gun, first in turn at a player under the hull,
  held fire forever and the belly dome never fired. Every other ship that `track` turns has one mount, so nothing else
  changes.
- **The deck domes turn at the belly dome's rates, 3 / 2.5:** the beam tower's, round in about a second. That is 2.1
  times the old yaw rate and 2.5 times its pitch rate, and the sweep's knee: 2.5 / 2 does as well close in, and nothing
  short of 6 / 5 does better.
- **Re-pinned trace:** the no-wing quarry trace in `tests/wing.test.js`, 8 hits to 11. The gunboat fires 33 shots,
  not 29, so the rolls after its spread draws (the strafer's orbit timers) fall elsewhere. The gunboat's, the frigate's
  and the dart's flights are unchanged. By the direction of fire, the gunboat's own hits go from 4 to 7.
- **Found, not fixed:** the deck domes' lines of fire already cross the deck below about -3° (they elevate to
  -20°), and the bridge up to 24° up, on both designs. Bolts do not hit their own ship, so this only shows. It is in
  `docs/backlog.md`.
