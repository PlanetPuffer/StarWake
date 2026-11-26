# The Prism: a crystal boss with mirror plates, a split lance and a shatter

Designed 2026-11-25 from the brief the owner approved in the parent session ("just build"). Each choice is marked
*(Owner)* when the owner made it and *(My call)* when the designer did. Two PRs: the reflector plates, the split
beam and the body first, then the shatter and the fuse.

## Intent

The owner approved a new boss, built alongside two others (the Maelstrom and the Ironmaw):

- A faceted crystal giant, purple and blue facets with pale edges, about 70–85 in radius, one of the biggest things
  in the game. The ringfort, today's largest, is 55–65. *(Owner: "a proper, large size")*
- **Mirror plates** on its body bounce the player's bolts back toward the player. Spraying fire works against you; you
  hit the gaps between plates, or hit it from behind. The plates can be broken, opening it up. *(Owner; how they break
  is my call)*
- **The light lance:** it splits a beam through its facets into a fan of beams that sweeps round it, built on the
  dreadnought's beam: the charge tell, the sweep, and rocks and hulks stopping it. *(Owner)*
- **The shatter:** badly hurt, it shatters into three smaller prisms (radius about 30–40) that fight on and later try
  to fuse back together. If they aren't destroyed in time they fuse, regaining some hull. *(Owner)*
- "Ensure all their design parts are reusable for the future." *(Owner)* Every mechanic is a general piece that a
  future boss, elite or creature takes by data, and the Prism is data that combines them.

**What the code does today** (read at 0abf48d):

- **One boss at a time.** `sim.boss` is one ship: its `dmg` is the boss bar (`bossBar` in `hud.js`), its hull
  fraction picks its phase (`bossPhase`, `updatePhase` in `world.js`), and the director clears the sector when it is
  destroyed (`bossDown`). Its parts are ships pinned to mounts (`createMount`, `pin` in `boss.js`; `bossParts` in
  `bossparts.js`); none flies free.
- **The dreadnought's beam** is code in `ai.js` (`sweepBeam`, `aimAcross`, `squareAxis`, `trackBeam`) and
  `world.js` (`traceBeam`), reading the `BEAM_*` constants in `boss.js` and keeping its state flat on the
  dreadnought's `ai` (`mode`, `timer`, `charge`, `sweep`, `pass`, `arc`, `burned`, `reach`, `center`, `arcAxis`,
  `aim`). It is one beam, tied to the role by name in four places: the world's step, `lines.js`, the HUD's
  `dangerous` and the harness.
- **A bolt that meets an enemy** (`collideBolts`) hurts it and stops, or pierces on. Nothing turns a bolt.
- **Size.** The largest radius is the ringfort's 55–65. The hyperspace arrival (`slideOffset` in `arrival.js`) scales
  its streak by radius, so it already serves any size.

## Goals

1. **Three reusable parts, each with its own tests apart from the boss** *(Owner)*:
   - a **reflector** part role that turns the player's unguided shots back, and can be broken;
   - a **split beam**: the existing swept beam with an option to fan into N beams, not a copy of it;
   - **shatter and fuse**: a boss that splits into N smaller bodies under its one boss record and fuses again on a
     timer.
2. **The Prism**, a big crystal boss made of those parts by data, from sector 7. *(Owner: the concept and size; My
   call: the sector)*
3. **One boss, one bar, one set of phases throughout,** the shatter included, handled from the root. *(Owner)*
4. **Measured, not guessed:** the boss harness holds it beatable but not passive. *(Owner)*

## Non-goals

- **The other bosses' numbers.** The dreadnought's beam moves into the shared part unchanged: same charge, sweep,
  tracking, damage and dodge.
- **New player counters.** Flares, the missile warning and the guns are as they are.
- **Reflecting guided weapons.** Missiles, mines, flak, blasts and the lance are not unguided shots: they hurt a
  plate as any part. *(Owner: "the player's unguided shots")*
- **New sounds.** The lance reuses the beam's charge cue; the shatter and the fuse reuse the explosion and arrival
  cues. *(My call)*

## Anti-goals

- **A boss you can't hurt with guns.** The gaps (its crystal's tips and the edges between its front facets) and its
  whole back are bare, and its turn is slower than a boosting player circling close.
- **A mirror that punishes by surprise.** A reflected bolt comes straight back along its own path: a player who keeps
  their line eats it, one moving across it is clear. The plates are pale mirrors on a dark crystal, and the
  encounter's tip says so.
- **A fan that can't be dodged.** All of a fan's beams lie in one plane, so the dreadnought's dodge (turn square to the
  plane and hold, or boost) clears all of them, and the charge line shows each beam.
- **A shatter that breaks the one-boss rule in a dozen places.** The shards are the boss's bodies while it is split;
  the boss record stays one record (see The shatter, from the root).
- **A fight that never ends.** Fusing costs the shards time; each fuse regains only a little, and a split boss that
  loses its last shard is dead.

## Constraints

- **Deterministic.** New draws come from the sim's own streams, forked by label: the reflect spread from
  `fork('reflect')`, the shards' looks from the boss's look (`fork('shards')`). Placement takes no draws.
- **Damage** scales with `sim.difficulty.damage` (sector 7: 1.3×), as every boss damage does; a reflected bolt is
  the player's own, so it carries a share of its own damage, not the sector's.
- **Draw cost** (space content design): nothing over the leviathan's 17 ships. The Prism is 4 ships (the body and 3
  plates); split, it is 3 shards.
- **A new role's checklist:** `ROLE_STATS`, `POINTS`, a ship design in `shipplan.js` (`ROLE_RADIUS`, `DESIGNS`), an
  entry in `encounterfacts.js`, the Bosses section in `encounters.js`, `BOSS_FROM`, `BOSS_NAMES`, the phase notes,
  the debug key, the harness's `FIGHT_SECTORS`. Its parts are listed in its entry, as the vents are.
- **Shared lists.** The Maelstrom and the Ironmaw add to the same lists in parallel. Entries are appended, one line
  each where the list allows it, so a rebase keeps everyone's.
- **CHANGELOG `[Unreleased]`** in each PR. **Semver: minor** (new behaviour; no save or API change).

## Approaches

**The shatter** (the risky part, designed first):

- **A. One record, many bodies, picked.** *(My call)* The boss stays `sim.boss`, one record with one `dmg`, one phase
  and one AI state. While it is split its own ship leaves the fight (out of `sim.enemies`, no mesh), and its shards
  are its bodies: free-flying parts in its `parts`, each with its own hull. The record's hull is the shards' summed
  hull, pooled after every hit on a shard, so the bar, the phases and the clear all read the record as they do
  today. The few places that treat `sim.boss` as a body to bump into ask one question, `bodily(boss)`.
- B. The boss turns into its first shard, and two more spawn. `sim.boss` would then be one shard of three, so the
  bar shows a third of the boss, and the clear, the score and the phases need the other two special-cased.
- C. A boss record split from its ship (`sim.boss = { role, dmg, bodies }`) for every boss. Clean, but it rewrites how
  every boss is read (its position, parts and AI everywhere) for one boss's sake.

**The fan:** an option on the beam, `split` beams `fan` apart in the sweep's plane, picked. *(Owner: the fan; My
call: the plane)* Beams fanned across the plane would make leaving the plane no dodge; in it, the tell and the dodge
are the dreadnought's, and a fan that lands lands each beam once, in a burst a shield can't soak.

**The mirror:** a bolt reflects straight back along its own path (a prism is a retro-reflector), picked. *(My call)*
The alternatives were a true mirror about the plate's normal (most bounces go off into space, and the face it turns
to you sends them back anyway), or aimed at the shooter (a homing return that can't be read).

## Reusable parts

Each is data on whoever carries it; the Prism is the first to carry all three.

### The reflector *(PR 1)*

- **Data:** a role whose `ROLE_STATS` has `reflect: { takes, damage, spread, life }`. The part role `reflector` has it;
  any role may.
- **The rule** (`reflectBolt(bolt, at, dir, rule, source)` in `src/sim/reflect.js`, pure; as built, the world picks
  the spread direction `dir` from its own `reflect` stream and passes the reflecting ship as `source`): a projectile of
  the player's side (owner `player` or `wing`) that meets the face (+Y) of a ship whose role reflects is turned at the point it meets it: its velocity
  reversed and spread by `spread` degrees, its owner now `enemy`, its damage `damage` of what it was, its kind of
  damage gone (untyped, as every hit on you is), its pierce 1, its hits cleared, its source the reflecting ship, and
  `life` seconds to fly. The ship it met takes `takes` of the bolt's damage, as a hit. A reflected bolt is an enemy
  bolt from then on: it hurts the player, the wing and a freighter, and nothing of theirs. A shot that meets it from
  behind (having pierced the body) hits it as any ship, and pierces on.
- **What reflects:** the projectile pool's shots (bolts, pellets, rail slugs, the drone's and the wing's bolts).
  Missiles, mines, flak, blasts and the lance hurt it as any part.
- **World:** `collideBolts` asks `ROLE_STATS[ship.role].reflect` at a hit; that is the one hook.
- **The part:** `reflector`, a mirror slab mounted face out (an UPRIGHT mount: its top along the mount's normal), its
  hit shape a flat box. Two designs: a bevelled pane, or a pane in a frame. Planned at a share of its host's radius
  (`size`), as a ring is.

### The split beam *(PR 1)*

- **Data:** `BEAMS[role]` in `boss.js`: `{ charge, sweep, track, range, damage, width, fan }`. The dreadnought's is
  today's numbers with `fan` 0. Whoever carries a beam passes its "pattern" each charge: `{ cooldown, passes, arc,
  split }` (a boss from its phase; a shard from its own constant).
- **The part** (`src/sim/beam.js`, pure, no sim): `createBeam(timer)` makes the state, kept as `ai.beam`; `chargeBeam`
  starts a charge at a direction; `stepBeam` runs it on (it tracks, charges, sweeps, passes, rests); `cancelBeam`
  ends it. A beam is `split` beams: beam `i` of `n` aims `(i − (n − 1)/2) × fan` along the sweep from where the single
  beam would, all in the arc's plane, so `split` 1 is the dreadnought's beam exactly. `beam.aims`, `beam.reach` and
  `beam.burned` hold one entry each: each beam is stopped by rocks on its own line and hurts once a pass.
- **AI:** one `lance(ship, sim, dt, pattern)` in `ai.js` for every carrier: it charges at a visible player inside
  `range` once rested, and returns true as a charge starts (`act: 'charge'`, the cue the beam has today).
- **World:** `traceBeam(ship)` traces every beam of any ship with `ai.beam` not idle; the view's `raiderLines` draws
  every beam; the HUD's `dangerous` reads `ai.beam`.

### Shatter and fuse *(PR 2)*

- **Data:** `ROLE_STATS[role].shatter = { into, count, fuse, whole, regain, meet, spread, kick }` on the boss, and a
  phase that `shatters` (`BOSS_PHASES[role][k].shatters: true`).
- **The pure part** (`src/sim/shatter.js`): `shardSpots(count, spread)` (where the shards break off, in the boss's
  frame: round its upright axis, evenly), `pooledHull(shards)` (their summed hull), `fusedHull(pooled, rule, max, top)`
  (the hull it fuses to), `fuseReady(split, shards, meet)`.
- **The state:** `boss.split`, null while whole; split, `{ timer, fusing }` (as built, `{ timer, fusing, shards }`:
  the shards it shattered into, so a part of its own that is not one of them is never pooled, averaged or fused). `boss.whole`, seconds until it may split
  again while whole.
- **The world** (`stepSplit` each step, `shatterBoss(boss, rule)`, `fuseBoss(boss, rule, shards)`, `shardDown`; as
  built, `stepSplit` runs after the step's enemy loops, beside `rebuildSockets`, since its shards join `sim.enemies`
  and its ship leaves and rejoins it):
  - Whole in a phase that `shatters`, its `whole` timer runs down; at 0 it **shatters**: its standing parts break off
    (unscored, as an ovarch sheds its plates), its beam is cancelled, `count` shards of role `into` break away from
    its `shardSpots`, kicked out at `kick`, each with an equal share of its hull (and its hull floor, so a staged
    show's shards are floored as it is). The shards are its `parts`, flying free, each `of` it (as built, a launched
    part's shape: `mount: { host, free: true }`), built from its look (`fork('shards')`, the same shards each time).
    Its own ship leaves `sim.enemies` (a `despawn`) and `split` is set, its timer `fuse`.
  - **Split:** its position and velocity are its live shards' mean (the camera, the radar and the HUD read them), and
    its hull is `pooledHull` after every hit on a shard. Its `split.timer` runs down; at 0 the shards are `fusing`:
    they break off what they do and fly to their mean. Once `fuseReady` (every live shard within `meet` of their
    shard radii of it), it **fuses**: back at their mean, its hull `fusedHull` (their pooled hull plus `regain` of its
    maximum, never past the top of its phase), its shards gone (unscored, no explosion), its ship back in the fight
    (a `spawn`), `whole` again with its `whole` timer full.
  - **Its last shard destroyed** destroys it, by whoever destroyed the shard: the boss's kill, score and clear as
    any boss's.
- **One record:** the boss bar (`bossBar`) and the phases read the record's pooled hull. The places that bump into or
  fly round the boss's ship (the world's collisions, a wingman's `bulk`, the radar's boss mark, the show's pilot)
  ask `bodily(boss)` (`!boss.split`), and the shards, being its parts with hulls, are bumped into and flown round as
  parts already are. A shard is never pushed out of its own boss's bodies (they fuse into one).
  - As built, `targetable` asks it too, so a split boss is never locked, painted or chased: a missile locked on it as
    it shatters loses its target. A split boss's death breaks up no wreck (it has no body); it goes down where its
    last shard fell.
- **Limits, as built.** The Prism is the one carrier, and it shatters in its last phase with nothing standing but its
  plates. A boss unlike it would meet these first (in `docs/backlog.md`):
  - its phase does not move on while it is split (a shard's hit pools its hull but asks no `updatePhase`), so it
    should shatter in its last phase;
  - its sockets still rebuild while it is split (`rebuildSockets`), onto a ship with no body;
  - its guard parts, broken off at the shatter, tear its hull as they go (`tearHull`);
  - its wells and zones are off while it is split (`stepWells` reads `sim.enemies`), and a breach or stun on its ship
    waits for the fuse;
  - a `count` past `MOST_FREE_PARTS` (3) outruns the HUD's arrows for free parts.

## The Prism

### Its body *(PR 1)*

- **Look:** a tall hexagonal crystal standing upright (`hull` a six-sided column with six-sided points above and below,
  drawn faceted: a cylinder or cone part may carry `sides`, drawn flat-shaded), a glowing core band round its middle
  behind its facets, a belt of smaller crystal spurs. Its palette is the new `crystal` faction's: purple body facets,
  blue accent facets, dark glow-lines, and the boss rim in pale gold for the pale edges. *(Owner: the colours; My
  call: the shape)*
- **Size:** `ROLE_RADIUS.prism` [74, 82]. *(Owner: "a proper, large size"; My call: the numbers)*
- **Hull:** 1700, no shield, class `structure` (explosives 1.5×, energy and kinetic 1×). Points 4000. *(My call)*
- **Hit shape:** its column as three boxes turned 0°, 60° and 120° about its upright axis (their union is the
  hexagon), and its points as stacked boxes.
- **Mirror plates:** three reflectors, one on each of its three front facets (facing −Z and 60° to either side),
  covering the middle 70% of the facet's height and 85% of its width. Its three back facets, its points and the
  edges between facets are bare. Each plate: hull 180, no shield, class `armoured`, `reflect: { takes: 0.25,
  damage: 0.75, spread: 0.5, life: 1.6 }`, points 200. *(My call)*
  - So spraying at its face sends a quarter of the damage into the mirrors and three quarters of it back along the
    line it came. Missiles and blasts break the plates; so does the lance; so, slowly, do bolts.
  - None is a guard: breaking one opens that facet, it doesn't tear into the body. *(My call)*
- **Movement:** it hangs off the player at its phase's range, turning its face to them at its flight's rates
  (`yawRate` and `pitchRate` 0.28 rad/s). A player circling at 400 at cruise (0.15 rad/s round it) stays in front of
  it; one boosting close (at 200, 0.75 rad/s) gets round behind it. *(My call)*
- **Arrival:** by hyperspace, as every boss. *(Owner: confirm it at this size)*

### The light lance *(PR 1)*

`BEAMS.prism = { charge: 2, sweep: 4, track: 55, range: 1200, damage: 26, width: 8, fan: 4° }` (as built: see Built, PR 1). The emitter is the
core's front, on its upright axis. *(My call: all numbers; the harness settles them)*

| Phase | From | Fan (`split`) | Arc | Passes | Rest | Range kept |
|---|---|---|---|---|---|---|
| 1 | 100% | 3 | 200° | 1 | 6 s | 420 |
| 2 | 60% | 3 | 240° | 2 | 5 s | 400 |
| 3 | 30% | 5 | 300° | 2 | 5 s | 380 |

- A landing pass lands each beam it carries, a burst a stock shield (100) can't soak: three beams of 26 × 1.3.
- Its arc is far wider than the dreadnought's (80–120°): the fan sweeps round it, not just across you.
- Rocks and hulks stop each beam on its own line.

### The shatter *(PR 2)*

`ROLE_STATS.prism.shatter = { into: 'shard', count: 3, fuse: 24, whole: 12, regain: 0.05, meet: 1.4, spread: 0.45,
kick: 30 }`; phase 3 `shatters`. *(My call)*

- Entering phase 3 (30%), it shatters at once; split, its shards fight for 24 s, then fuse; whole again, it fires its
  phase-3 lance for 12 s, then shatters again.
- **A shard** (`shard`): a smaller hexagonal crystal, `ROLE_RADIUS.shard` [32, 38], class `structure`, points 300,
  no plates. It circles the player at 300, each round its own axis, and fires a lance of its own,
  `BEAMS.shard = { charge: 1.6, sweep: 2.5, track: 60, range: 900, damage: 32, width: 3, fan: 4° }` with
  `SHARD_LANCE = { cooldown: 6, passes: 1, arc: 110°, split: 2 }`, the three staggered 2 s apart from the break (as
  built, `LANCE_STAGGER`: the first charges 2 s after it, then 4 and 6). Two designs: a spur jutting from its top, or a
  twin crystal grown from its foot.
  Fusing, it boosts to the shards' mean (`maxSpeed` 45, `boostSpeed` 110) and fires nothing.
- **Fused:** the pooled hull plus 5% of its maximum, never past 30%.

### Phases, messages and the bar *(PR 1, the shatter's in PR 2)*

- `BOSS_NAMES.prism` 'PRISM'. Phase notes: 2 'LANCE DOUBLING', 3 'SHATTERING'. *(My call)*
- Shattering: 'PRISM SHATTERED · DESTROY THE SHARDS'; fusing: 'SHARDS FUSING'; fused: 'PRISM FUSED'. *(My call)* As
  built, a shard's charge reads 'SHARD · LANCE CHARGING', and the shatter's message replaces the phase note, which comes
  the same step.
- The bar shows the pooled hull throughout, and while split a thin strip under it that empties as its fuse timer runs
  down (`bossBar(...).fuse`, 0–1, null while whole). *(My call)*

### Where it comes in *(My call)*

- `BOSS_FROM.prism` 7, banded at sector 7's damage (1.3×) and hull (1.66×).
- Debug key Shift+; (`Semicolon`; Shift+] went to the Ironmaw and Shift+\ to the Maelstrom, both built alongside).
- Encounters: in the Bosses section, after the ovarch. Entry:
  - *Prism*: "A towering crystal that hangs off you, turning its face to you. Mirror plates on its front facets send
    your bolts straight back along their line. It charges a lance and splits it through its facets into a fan of
    beams that sweeps round it. Hurt, it sweeps twice; nearly broken, it shatters into three shards that fight on,
    each with a lance of its own, and fuse back together if you leave them long enough."
  - Tip: "Don't spray its face: hit its points, the edges between its facets, or get round behind it. Missiles and
    explosives crack the mirrors. When the lance charges, turn square to its line and hold, or boost. When it
    shatters, kill the shards before they fuse: each fuse heals it."
  - *Mirror plate* and *Prism shard* entries as its parts.

## The harness

The boss harness (`tests/fightkit.js`) fights it at sector 7 over seeds 1–6, a minute a phase, as the others.

- The **strafer** (circles at 400 at cruise, never shoots) and the **ace** (as the lance charges, turns square to the
  charging beam's plane and boosts until its sweep ends; otherwise circles), generalised from the dreadnought's
  branch to any boss body with a beam, the shards included.
- The beam tally counts passes and landed passes on any of the boss's bodies.
- **Bands** *(My call)*:
  - the strafer loses at least 40 hull a minute over the three phases;
  - at least 35% of the passes swept at the strafer land, in every phase;
  - the ace loses at most 10 hull a minute in every phase;
  - hurt, it gets harder: the strafer loses at least as much in phase 2 as in 1, and in 3 as in 2.
- Phase 3's minute is fought split: it shatters on the first step.

### Built, PR 1 *(the harness settled it)*

Designed at `track` 45, `damage` 30, `width` 4, only a fifth of the passes swept at the strafer landed. At each crossing it sat
1–2° off the arc's plane, past a 4-wide beam's reach at 370, because the strafer's motion along the arc uses up the
tracking budget, and a second pass lands even less. Built: `track` 55 (the dreadnought's, still under a stock
ship's cruise of 60, so holding square still gets clear), `width` 8 (a broad lance), `damage` 26 (three beams of it still
beat a stock shield at 1.3×). Sector 7, a minute a phase, seeds 1–6, before the shatter (PR 2):

| Pilot | Phase | Taken | Hull lost | Passes landed / swept | Beams landed |
|---|---|---|---|---|---|
| strafer | 1 | 507 | 7 | 5.0 / 5.0 | 15.0 |
| strafer | 2 | 563 | 131 | 5.7 / 8.0 | 16.7 |
| strafer | 3 | 845 | 430 | 5.0 / 8.0 | 25.0 |
| ace | 1–3 | 0 | 0 | 0 / 5–8 | 0 |

The strafer's phase 3 sits with the dreadnought's (425) and the ovarch's (391).

### Built, PR 2 *(the shatter)*

Phase 3 fought split: it shatters on the first step, its shards fuse after 24 s and their flight, and it shatters again
12 s later. Sector 7, a minute a phase, seeds 1–6:

| Pilot | Phase | Taken | Hull lost | Passes landed / swept | Beams landed |
|---|---|---|---|---|---|
| strafer | 3 | 592 | 238 | 6.3 / 14.0 | 15.0 |
| ace | 3 | 125 | 0 | 1.5 / 14.3 | 3.0 |

Phases 1 and 2 are unchanged. Split, the strafer loses less than to the whole prism's five-beam fan (430), still
more than in phase 2 (131): three narrow two-beam lances sweep more often (14 passes) and land less of them (45%).

- As built, the shard's `track` is 60, not 50: at 50 its lances landed 30% of their passes over seeds 1–18, under the
  35% band (the 40% first measured on seeds 1–6 was their luck). Width barely moved it (5 or 6: 34%); 60 lands 40%
  over seeds 1–18, 45% over the harness's six.

## Tests

- **Reflector, apart from the boss:** `reflectBolt` reverses, spreads within `spread`, turns the owner, damage and
  kind; in a sim, a reflector's bolt comes back along its line and hurts a player who holds still on it, and misses
  one crossing it; its plate takes `takes`; a missile hurts it fully; an enemy's bolt passes as through any part.
- **The Prism's plates:** a bolt at a plate comes back; one at a point, at the edge between facets, or at its back
  lands on the body.
- **Split beam, apart from the boss:** `split` 1 is the dreadnought's single beam; a split beam's aims lie in one
  plane, `fan` apart; the charge holds them at the arc's start for `charge`, the sweep crosses the arc in `sweep`,
  each beam hurts once a pass, and a rock stops one beam and not its neighbours. The dreadnought's existing beam
  tests pass unchanged in meaning.
- **Shatter, apart from the boss:** `shardSpots`, `pooledHull`, `fusedHull` and `fuseReady`.
- **The Prism's shatter:** entering phase 3 it splits into three shards whose hulls sum to its own; its ship leaves
  `sim.enemies`; a hit on a shard lowers the bar by as much; the bar's `fuse` empties; the shards fuse after `fuse`
  seconds plus their flight, back to the pooled hull plus `regain`; it shatters again `whole` seconds later; its last
  shard destroyed clears the sector and scores it; one boss bar throughout; a split boss is never bumped into.
- **Harness bands**, above.
- **Browser:** my own build on port 5197, screenshots in play (whole, the fan, split) and in the Encounters tab.

## Designer's calls

Every *(My call)* above; in short: the one-record shatter; the in-plane fan; the retro-reflector; plates broken by
guided weapons, blasts, the lance and a quarter of each reflected bolt; three plates on the front facets; every
number in the tables; sector 7; the messages and the fuse strip; the harness bands.
