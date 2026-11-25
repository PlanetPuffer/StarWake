# Flares that seek: interceptors first, small missiles last

Designed 2026-11-24, from the owner's play between build PRs. **Approved by the owner on 2026-11-24.** Each choice is
marked *(Owner)* when the owner made it and *(My call)* when the designer did; the designer's calls, gathered at the
end, were approved with the document. One PR. It replaces how flares work in the flares design
(`2026-11-20-flares-and-penetration-design.md`) and in the readable-enemies design's "Flares against creatures"
(`2026-11-23-readable-enemies-design.md`).

## Intent

The owner's words:

- "Can we update it so the flares come out sequentially, and then seeks the nearest targets (leeches, missile) to
  attempt to meet them? Instead of staying there as a lure."
- "If no targets near by, make it target other things, like ships, and what not. Basically acting as a mini missile
  that attack enemies as a last resort."

They also approved the proposal that an elite's flares follow the same rules against the player's missiles. *(Owner)*

**What the code does today** (read in `src/sim/flares.js`, `src/sim/world.js`, `src/sim/ai.js`,
`src/sim/ordnance.js`, `src/sim/arsenal.js` and `src/sim/showpilot.js`):

- **The pool:** `createFlares(max)` holds `MAX_FLARES` (32) flares, the player's and the elites' by `owner`. A flare
  only drifts: it keeps `FLARE_DRAG` (0.35) of its speed each second until its `life` burns out. It looks like a ship
  to the ordnance pool's homing (`alive`, `id`, `flight`), and each flare gets a new `id`.
- **The throw:** `throwFlares(shooter, st, count)` throws the whole press at once: `count` flares from the tail at
  `FLARE_THROW` (40 u/s), fanned evenly over `FLARE_ARC` (140°) centred on straight back and tilted `FLARE_TILT`
  (10°) up. The player's press throws what the pool has room for and sheds every latched leech, unstunned (`shed(e,
  0)`). An elite's press throws all or none, and only while `FLARE_RESERVE` slots (the level-5 count, 12) stay free.
  The throw is not weapon fire, so a running cloak holds.
- **Luring missiles:** each step `lureMissiles` turns every homing missile not yet `lured` that is inside a flare of
  the other side's lure radius (the item's `lure`, 250 at level 1 to 350 at level 5) to the nearest such flare. It
  sets `o.lured`, and from then on the missile homes on the flare. `collideOrdnance` gives a lured missile no foes
  (`o.lured ? NONE`), and `flareOut` pops every missile a flare had lured when it goes.
- **Luring creatures:** `lureCreatures` sets `ai.lure` on spores, needlefins and leeches that aren't latched, inside a
  player's flare's lure radius. Their behaviours fly to it (`toLure` in `ai.js`, and `goalOf`'s pull-up), and a lured
  leech can't latch and a lured fin can't nip. `burnOnLure` destroys a creature that reaches its flare, as the
  player's kill, and the flare goes with it.
- **Touching:** an enemy missile or mine that touches a player's flare (`FLARE_TOUCH`, 4) goes off on it
  (`soakOrdnance`), and so does an enemy bolt or barb (`soakBolts`). The player's own shots pass flares, enemy shots
  pass an elite's flares, and the player's EMP douses an elite's flares.
- **Elites:** a kitted elite with the flares module throws `FLARE_COUNT` (3) once one of the player's homing missiles
  has been within `FLARE_WARN` (1.2 s) of it for `FLARE_REACT` (0.3 s). It throws at most `ELITE_THROWS` (2) times,
  or `ACE_THROWS` (3) for an ace, at least `FLARE_GAP` (8 s) apart, and never while stunned.
- **The item:** `ITEMS.flares` has `base: { duration: 0, touch: 4 }`, `l1: { count: 6, cooldown: 18, burn: 4, lure:
  250 }` and `l5: { count: 12, cooldown: 10, burn: 6, lure: 350 }`. Its blurb says enemy missiles, leeches and spores
  chase the flares. The loadout shows its rows Flares, Cooldown, Burn time and Lure radius.
- **The show:** the encounters show's stand-in (`showControls`) presses flares when an enemy missile is closing
  within `MISSILE_NEAR` (200) or a leech is latched.
- **The HUD:** the radar (`radarmodel.js`) shows ships, drops and missiles, and no flares. The missile warning
  (`incomingMissiles`) counts the missiles homing on the player, so a lured one drops out of it.

## Goals

1. **A press releases its flares one after another,** a short gap apart, not as one fan. *(Owner)*
2. **Each flare flies to meet a threat:** the nearest one that no other flare has taken yet. Flares spread over the
   threats and double up only when there are more flares than threats. *(Owner: seek the nearest; My call: the
   spread)*
3. **Meeting a threat ends it:** a missile is destroyed harmlessly, and a creature is burnt (damaged). A leech is also
   shaken off. *(Owner: meet them; My call: what meeting does)*
4. **The last resort:** a flare with no threat in its seek range flies at the nearest hostile it can reach, as a
   small missile doing modest damage. *(Owner)*
5. **An elite's flares follow the same rules** against the player's missiles homing on it. *(Owner)*
6. **No lure is left:** nothing chases a flare any more, so all the lure code goes. *(Owner)*

## Non-goals

- **New flare counts, cooldowns or burn times.** The per-level `count`, `cooldown` and `burn` stay as they are.
  *(Owner)*
- **Flares against beams, blasts, pulses or bites.** As today, a flare stops none of them.
- **New elite triggers.** When an elite throws (`FLARE_WARN`, `FLARE_REACT`, `FLARE_GAP`, its throws) stays as it is,
  unless the build shows its flares can't meet a missile in time (see "Left to the builder").
- **A new look.** The flare view (`render/flares.js`) keeps its core, halo and smoke.

## Anti-goals: failures even if everything works

- **Flares that all chase one thing** while a second threat gets through. Spreading comes before doubling up.
- **A last resort that outdoes the seeker.** One flare's hit stays well below a seeker missile's (45 at level 1).
- **A flare that hunts what you can't see.** Hidden or untargetable things (`targetable`) are never sought. Nor,
  for the last resort, are a target in a sandstorm or a cloaked or stormed player (a missile homing on you in a storm
  is still met).
- **Elite flares that read as a missile barrage.** Three flares at modest damage, and only after the elite's flares
  have nothing of yours to meet.
- **Lure code left behind** for paths nothing uses.

## Constraints

- **Deterministic:** flares draw no random numbers. A target is chosen by distance and by the pool's and the enemy
  list's order, so the same seed and inputs give the same flight.
- **The sim stays node-testable** (`node --test`), with no DOM or WebGL.
- **The pool stays preallocated:** no allocation per flare or per step.
- **Other sessions are reworking bosses, allies and the ringfort in `world.js`:** the change keeps to the flares'
  own functions and the lure paths it deletes.
- **A CHANGELOG `[Unreleased]` entry** under Changed, and the README where it says flares lure. **Semver: minor**:
  the module behaves in a new way. No save or config data changes: saves store an item's level, not its stats.

## Approaches

- **A. Flares become small homing craft, picked.** A flare gets a target, a top speed, an acceleration and a turn
  rate, and the pool homes it as the ordnance pool homes a missile. The world picks each flare's target each step
  and tests the meeting. Luring is deleted. It is what the owner asked for, and it reuses the missile's lead and
  turn.
- B. Keep the lure and add a dash: a flare drifts as today, then dashes at whatever its lure catches. It keeps the
  lure, which the owner asked to drop, and still waits for things to come to it.
- C. Spawn the flares as ordnance missiles. One pool for both, but a flare's rules (meeting a threat, spreading,
  the last resort, being doused by an EMP) differ from a missile's at every step. The two would tangle, and the
  missile pool's homing on ships wouldn't fit homing on a missile.

## The design

### The release *(Owner: one after another; My call: the numbers)*

- A press queues its flares as a **stream**, and the stream releases one flare every `FLARE_STAGGER` (0.12 s), the
  first at once. A level-5 press of 12 takes 1.32 s.
- Each flare leaves the tail at `FLARE_THROW` (40 u/s, unchanged), straight back and tilted `FLARE_TILT` (10°) up,
  turned `FLARE_SPLAY` (20°) to the left and right in turn. `FLARE_ARC` goes.
- **Room in the pool:** a press counts the flares still queued in streams as taken. The player's press queues what
  fits. An elite's queues all or none, keeping `FLARE_RESERVE` free, as today.
- A stream stops when its thrower is gone or stunned (so the player's EMP ends an elite's throw still coming out). The
  flares it hasn't released yet are not thrown.
- The `flares` event (the throw's sound) goes out once, at the press, with the count queued.
- **Leeches:** the press no longer sheds them. A flare that meets a leech does (see "Meeting"). *(My call)*

### Seeking *(Owner: the nearest; My call: the spread and the rules)*

Each flare carries its thrower (`from`). Each step, before the flares move, the world picks targets for them.

- **A threat to the player** (for the player's flares): an enemy missile homing on the player; a leech, latched or
  coming; a spore; a needlefin whose shoal is running and that hasn't flown past.
- **A threat to an elite** (for its flares): one of the player's missiles homing on that elite.
- A threat counts only while it is `targetable` (a missile while it's live and still homing on the thrower) and
  within the flare's **seek range**. The item's `lure` becomes `seek`, with the same numbers (250 at level 1 to 350
  at level 5).
- **The pick:** among the threats in range, the one the fewest live flares have taken, and of those the nearest. So
  flares spread first and double up only when every threat has been taken. A flare keeps its threat until the threat
  is gone, is met, or stops being a threat, except that a flare sharing its threat moves to one fewer other flares
  hold once such a threat comes in range, so a threat arriving a step late still gets its own flare. *(Build: found by
  the battery test)*
- **The last resort:** a flare with no threat in range strikes. It takes the nearest **hostile** within its seek
  range:
  - **The player's flares:** an enemy that's `targetable`, not a ground target, and not in a sandstorm. That covers
    ships, creatures, boss parts and hostile satellites. *(Owner: ships and what not; My call: not ground targets,
    which keeps flares off things under a city's domes)*
  - **An elite's flares:** the player, while seen (not cloaked or in a storm), or a wingman. *(My call; the owner can
    dial this back to threats only)*
- A striking flare turns to a threat as soon as one comes into range.
- A flare with nothing in range at all slows with `FLARE_DRAG`, as today, and keeps looking.

### Flight *(My call: the numbers)*

- A seeking or striking flare homes on its target's lead point (`leadTarget`, as a missile does). It turns at most
  `FLARE_TURN` (6 rad/s) and gains speed at `FLARE_ACCEL` (240 u/s²) up to `FLARE_SPEED` (160 u/s). That's above a
  leech (115), an enemy missile (95) and a seeker (140), so a flare catches what it chases.
- Over a surface a flare is held `FLARE_LIFT` above the ground, as today. Flares pass through rocks, as they always
  have.

### Meeting *(Owner: meet them; My call: the effects)*

- **A missile:** any missile of the other side that touches a flare (within `FLARE_TOUCH`) is destroyed harmlessly
  where it is, and the flare goes. The player's flares meet enemy missiles, and an elite's flares meet the player's.
  The touch is tested on both paths over the step, so a head-on meeting can't pass through.
- **A creature:** a flare that comes within the creature's radius plus `FLARE_TOUCH` burns it. That's
  `ITEMS.flares.base.damage` (12), untyped and credited to the player, so a kill scores. A latched leech is shed first
  (flung off and stunned, as a boost's shake does). A creature the burn leaves alive stays a threat for the next
  flare.
- **A strike:** a flare that reaches its target the same way hits it for the same 12. An elite's hit is scaled by the
  sector's damage, as enemy damage is. It's credited to the thrower's side.
- Each meeting puts the flare out (`flareOut`, soaked), with its small burst and sound as today.
- **Other enemy shots** *(ruling, My call)*: an enemy mine, bolt or barb that touches a player's flare still goes off
  on it. A flare in the line of fire still covers you, and the barbshell's tip relies on it. Enemy shots still pass an
  elite's flares, the player's bolts and mines still pass every flare, and the player's EMP still douses an elite's
  flares.
- **The cloak** *(ruling, My call)*: the press and a flare's hit are not weapon fire, so a running cloak holds.

### What goes

- `ordnance.js` `lured`, and `collideOrdnance`'s `o.lured ? NONE`. `missileOn` no longer needs `!o.lured`.
- `world.js` `nearestLure`, `lureMissiles`, `lurable`, `lureOf`, `lureCreatures` and `burnOnLure`, plus the lure
  checks in latching and in a fin's nip. `flareOut` no longer pops lured missiles.
- `ai.js` `toLure`, the `lure`/`lureId` fields of the leech, spore and needlefin states, the lure lines in `leech`,
  `needlefin` and `spore`, and `goalOf`'s flare branch.
- The item's `lure` stat, and its "Lure radius" loadout row (now "Seek range").

### The item, the copy and the HUD *(My call)*

- **The item:** `base: { duration: 0, touch: 4, damage: 12 }`, `l1: { count: 6, cooldown: 18, burn: 4, seek: 250 }`
  and `l5: { count: 12, cooldown: 10, burn: 6, seek: 350 }`. The loadout rows are Flares, Cooldown, Burn time, Seek
  range and Damage.
- **The blurb:** "Release a stream of flares that fly out to meet what is coming at you: each takes its own enemy
  missile, leech, spore or running needlefin, destroying a missile and burning a creature (a latched leech is shaken
  off). With nothing coming, a flare flies at the nearest enemy as a small missile. Enemy shots that touch a flare go
  off on it. Elites throw flares too, to meet your missiles: your EMP douses theirs."
- **The encounter tips** (`encounterfacts.js`) for the leech, the spore, the needlefin and the elite say the flares
  meet them, not lure them. The README says the same.
- **The radar:** flares stay off it. *(My call)* They're bright in the world, they last 4–6 s, and a dozen of them
  would crowd out the missiles the radar is there to show. A striking elite flare hits for little. Whether to show it
  as a threat is left for the backlog.
- **The missile warning:** unchanged. A missile a flare meets is gone, so the warning ends with it.
- **The show:** unchanged. The stand-in still presses on a closing missile or a latched leech, and now its flares fly
  out to meet them.

### Built after the elite wingmen *(Build)*

The elite allies (Allies 2) merged while this was built, with wingmen that carry flares (`owner: 'wing'`). A wingman's
flares are your side's: they meet the enemy missiles homing on it and the creatures that threaten you, strike enemies
off the ground as the last resort, and are thrown all or none with the reserve, as an enemy elite's are. An enemy
elite's flares meet your missiles and the wing's. Sides are told apart by `rivals`, so a wingman's flare never stops
your missile. A wingman's or an elite's hit is scaled by its kit (`kitDamage`).

## Delivery

One PR, test-first:

1. The pool flies (`flares.js`): `from`, a target, top speed, acceleration, turn rate and `prev`; homing as the
   ordnance pool's, drag when there's no target.
2. The release stream and the room count (`world.js` `throwFlares`).
3. Seeking: threats, the spread, the last resort, and targets that can't be sought.
4. Meeting: missiles on both sides, creatures burnt and leeches shed, strikes.
5. The lure deleted (`world.js`, `ai.js`, `ordnance.js`), and the tests that proved the lure rewritten or removed.
6. The item, the loadout rows, the blurb, the tips, the README and the CHANGELOG.

The tests: flares leave one by one; each picks the nearest untaken threat; a met missile is destroyed and a met leech
is shaken off and burnt; with no threat a flare seeks the nearest enemy and damages it; an elite's flares meet the
player's missiles; hidden ships are never sought; the sim is deterministic.

## Left to the builder

- **The numbers**, within these bounds: `FLARE_STAGGER` 0.08–0.2 s, `FLARE_SPEED` 140–200, `FLARE_TURN` 3–6 rad/s, the
  damage 6–15. Tune them to the tests and the browser check, and record what changed in the PR.
- **`FLARE_WARN`:** if an elite's flares can't meet a seeker thrown at it from the warning's distance, raise it as far
  as 1.6 s.
- **The smoke:** if a flying flare's smoke, laid by time, reads as a dotted line, lay it more often. Change nothing
  else in the view.

## Calls the owner approved

- **The spread:** the fewest-taken threat first, then the nearest.
- **What meeting does:** a missile destroyed harmlessly; a creature burnt for 12, with a latched leech shed first.
- **The press no longer sheds leeches;** the flare that meets one does.
- **One range for both:** the old lure radius becomes the seek range, for threats and the last resort alike.
- **The player's last resort** goes for any targetable enemy off the ground and out of a storm.
- **An elite's last resort** goes for the player (while seen) or a wingman. The owner can dial this back.
- **Enemy shots touching a player's flare** still go off on it (missiles, mines, bolts, barbs), and the player's
  missiles touching an elite's flare now do too.
- **The cloak holds** through a press and a flare's hit.
- **Flares stay off the radar.**
- **The numbers:** `FLARE_STAGGER` 0.12 s, `FLARE_SPLAY` 20°, `FLARE_SPEED` 160, `FLARE_ACCEL` 240, `FLARE_TURN` 6
  (designed at 4; raised in the build so a flare out of the tail turns back in time for a missile from dead ahead),
  `FLARE_WARN` 1.6 s (raised from 1.2 under "Left to the builder", for a missile at an elite's nose),
  damage 12 (designed at 10; raised in the build, within its bounds, so one flare burns out a needlefin through
  sector 5 and a spore through sector 12).
