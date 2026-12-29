# Space content: satellites, three creatures and two bosses

Designed 2026-11-23, after the routes work. Five PRs, in order. Not yet reviewed by the owner: every choice below is
the designer's and is marked *(My call)*; they are gathered at the end for the owner to check.

## Intent

The owner's words:
- "can we add more things in the space? Satellites? More space monsters? Add more bosses?"

The why *(My call: my reading, the owner gave none)*: space sectors are the part of a run you fly most, and today
they have five environments, eight raiders, four creatures and three bosses. Routes now let you pick a sector by
its environment and boss, so each environment needs its own residents, and the boss line on a card needs more than
three names. Space should have things in it worth flying to, things that make you change what you do, and
fights you have not had yet.

## Goals

1. **Derelict satellites** drift in every environment as scenery. You can shoot one open for a hull patch or a
   credit chip.
2. **Hostile satellites:** a **relay** that calls in reinforcements while it stands (find it, kill it first, a HUD
   line while one stands), and a **mine tender** that keeps a ring of mines round itself.
3. **Three creatures**, each at home in its own environments, each with a tell and an answer you already carry:
   the **needlefin shoal**, the **veilwing** and the **barbshell**.
4. **Two bosses**, each joining the pool from a sector: the **ringfort**, a built station with counter-turning gun
   rings and shield pylons round a core; and the **ovarch**, a creature whose carapace plates break to bare its
   glands while it births its brood.
5. **Each new thing has an Encounters entry**, a type colour, and (for bosses) a health bar with phase marks.

## Non-goals

- **No new player weapons, items or ships, and no new environment.** Every answer below is in `src/sim/arsenal.js`.
- **No new sounds** *(My call, as for the creatures and the leviathan)*: the new things reuse the cues.
- **No change to the route cards:** a card does not show a relay or a tender *(My call: a find-and-kill surprise)*.
- **Nothing on planet surfaces.** All of this is space only.

## Anti-goals: failures even if everything works

- **Salvage that pays better than fighting.** Shooting satellites must stay a side errand, never the way to farm a
  run.
- **An invisible enemy that hurts you from nowhere.** The veilwing always shows itself before it strikes.
- **A creature or satellite that stalls a wave.** Nothing new holds a wave open by hiding or by being out of reach.
- **A boss you can stall at.** Every guard and weak point stays reachable and marked; no stage hard-locks the core.
- **A swarm that tanks the frame rate.** Each new thing has a stated draw cost and a cap (see Draw cost).
- **Anything that reads as borrowed.** Names, shapes and fights are the game's own.

## Constraints

- Satellites are planned from the sector seed as plain data in `planSector`'s result, as rocks and hulks are, under
  a **new rng fork** (`satellites`) so today's fields and hulks keep their layouts for a given seed.
- New enemies are roles in `ROLE_STATS` (`src/sim/ai.js`) with a class for the matchup table, `POINTS`, a type
  colour in `TYPE_GROUP` (`src/gen/palettes.js`) and an entry in `ENCOUNTER_SECTIONS` / `encounterfacts.js`; the tab's
  count follows `ENCOUNTER_IDS`. Saved `defeated` records take new ids with no migration (`mergeDefeats` keeps known
  ids).
- Adding creatures to `roleMix` and bosses to `bossPool` changes what a given run seed draws. That is fine: a run in
  progress is never saved (closing banks it), and a run record carries its sector's boss.
- Bosses use the shared boss frame (`src/sim/boss.js`, `bossparts.js`): a host with mounted parts, guards
  (`BOSS_ARMOR`, `GUARD_TEAR`), a `BOSS_PHASES` table with marks at 60% and 30%, `BOSS_NAMES` (`src/ui/hud.js`),
  the boss bar.
- Sim and gen stay node-testable; no import cycles (`tests/imports.test.js`); Three.js 0.170, no new dependencies.
- Each PR has a CHANGELOG `[Unreleased]` entry and README updates where it lists enemies or bosses. Each PR adds
  backward-compatible content: a **minor** bump for whoever cuts the release.

## Approaches

- **Derelict satellites:**
  - **A. Ride the rock list, picked** *(My call)*. A derelict is a rock with a `satellite` design: it already gets
    hits, breaking, the obstacle grid, AI avoidance, crash damage and an instanced draw. On breaking it leaves a
    drop instead of child rocks.
  - B. Their own breakable list. Cleaner data, but it copies every rock path for one prop.
  - C. Satellites as pure backdrop beyond the field. Cheap, but you could never touch them.
- **Hostile satellites and creatures: as enemy roles, picked** *(My call)*, as the space-creatures design chose, so
  targeting, locks, matchups, drops and the HUD work unchanged. Satellites are anchored, as ground targets are. A
  shoal as its own flocking system was set aside: its members are ordinary enemies that share a leader.
- **Bosses:**
  - **A. On the shared boss frame, picked** *(My call)*. Hosts, mounts, guards and phase tables already serve three
    bosses; each new boss adds one or two part roles and one new rule.
  - B. Staged bosses with hard gates (the core untouchable until the pylons fall). Clearer, but a missed pylon
    behind a ring stalls the fight.
  - C. Variants of the existing three. Cheap, but it is not "more bosses".

## The design

### Derelict satellites (PR 1)

- **What:** dead satellites of 3 designs *(My call)*: a box bus with folded panel wings, a dish on a truss, a long
  boom with a cracked sphere. Radius 8–20 (4–10 as first built; see the owner change under Built). Dim hulls, one slow-blinking white light, no type colour: scenery.
- **Placement**, per environment from the `satellites` fork, clear of rocks, hulks and the spawn *(My call)*:

  | Environment | Count | Where |
  |---|---|---|
  | Wreck field | 6–9 | near hulks, as the debris shape places chunks |
  | Ringed giant | 4–6 | in the ring plane (`normal`), tumbling slowly |
  | Asteroid belt | 3–5 | through the field |
  | Nebula | 2–4 | inside cloud banks, so you find them in the fog |
  | Star corona | 2–3 | scorched black, outside the heat edge |

  A salvage-field twist doubles the count *(My call)*.
- **Shooting one open:** its hit points follow `rockHp` at its radius (a second or so of pulse fire). It breaks with
  sparks and no child rocks, and leaves one drop through the existing pickup pool: a hull patch one time in three,
  else a credit chip *(My call)*. Drops still fade after `DROP_LIFE`. No score, no combo, and only the player's
  fire pays (a boss grinding through one leaves nothing).
- **Encounters:** a new section, **Satellites**, after Creatures *(My call)*: `derelict` here, `relay` and `tender`
  in PR 2. The derelict's entry says what it drops and where it drifts.

### Hostile satellites (PR 2)

Both are roles of class `structure` (explosives ×1.5, energy strips their shields), anchored where they stand, with
an edge arrow. Neither belongs to a wave, so neither holds one open; each stands until killed. At most one hostile
satellite per sector *(My call)*.

- **Relay** (`relay`): hull 75, shield 15 (200 and 60 as first built; see the owner change under Built), points 300
  *(My call)*. A dish on a mast with a ring of lit emitters.
  - **While it stands:** the breather between waves drops from `BREATHER` (4 s) to 1.5 s, groups within a wave come
    0.6–1 s apart instead of 1–2 s, and each wave gains one extra group from the sector's mix. In the boss stage it
    calls a dart pack every 20 s while there is room under `MAX_ENEMIES` *(My call: all numbers)*.
  - **Tell:** the dish turns and its emitters flash each time it calls; the HUD shows `RELAY ACTIVE ·
    REINFORCEMENTS` while one stands, and a message when it falls.
  - **Answer:** find it and kill it first: a seeker or rail from range, flak up close.
  - **One rule with the radar dish:** the planets design's radar dish (planets PR 3) speeds surface waves the same
    way. Both read one `calls` flag on the role, and the directors share it; whichever PR lands first builds the
    rule. Several never stack.
  - **Where:** from sector 3, in a third of space sectors, any environment, placed 500–900 from the spawn
    *(My call)*.
- **Mine tender** (`tender`): hull 60, shield 10 (160 and 30 as first built; see the owner change under Built), points
  250 *(My call)*. A squat drum with mine racks.
  - **What it does:** keeps a loose shell of the minelayer's mines 90–150 round itself, at most 8 alive, one new mine
    every 6 s. It never fires at you. **Tell:** its rack lights before each mine leaves, and the shell itself shows.
  - **Answer:** flak through the shell, a Lance or rail from outside it, or a seeker lock.
  - **Where:** from sector 5, in a quarter of belt and wreck-field sectors, placed across the field where a fight
    tends to pass *(My call)*.
- **Colours:** relay green (the "kill it first" group); tender orange (mines).

### Three creatures (PR 3)

Each joins `CREATURES` in `src/sim/run.js` from its own sector *(My call: a per-creature `from`)*.

| Creature | Class / hull | Points | Environments (share) | From | Wave cap | Colour |
|---|---|---|---|---|---|---|
| Needlefin shoal | creature, 8 each, ×6 | 30 each | Ringed 0.12, corona 0.08 | 2 | 1 shoal | amber |
| Veilwing | creature, 80 (140 as first built) | 260 | Nebula 0.10, corona 0.06 | 4 | 1 | amber |
| Barbshell | creature, 75 (120 as first built) | 220 | Wreck field 0.12, belt 0.08 | 3 | 2 | red |

All numbers are *(My call)*; the builder tunes them as earlier creatures were tuned. The hulls were cut by the owner
change under Built (toughness).

- **Needlefin shoal** (`needlefin`): six small, quick, silver-finned creatures that move as one body.
  - **How it fights:** the shoal circles you about 150 out. Every ~5 s it bunches into a tight ball, then streams
    through you in a line; each fin that touches you nips for 4 (times the damage scale) and flies on.
  - **Tell:** the ball tightens and its fins glint together for ~0.8 s before the run.
  - **Answer:** the scatter gun into the ball (kinetic ×1.5 on creatures), a flak burst, the swarm pod's paint,
    the nova. **Flares lure and burn fins**, one flare per fin, as with leeches and spores, from the owner's earlier
    words: "Make it so the flares can target leeches and small creatures too."
  - **Waves:** a shoal is one group that spawns whole and counts 3 toward a wave's size (`WAVE_WEIGHT`). How its
    six fins sit under `MAX_ENEMIES` is the builder's call, as long as it spawns whole and never crowds a wave out.
- **Veilwing** (`veilwing`): a broad glider, wings twice its body's length, with a skin that bends the light behind
  it.
  - **How it fights:** it starts `hidden`, as a dormant mimic does (never targeted, no edge arrow), but half visible:
    a shimmer and a faint rim. It glides to your rear quarter; every ~8 s it unveils and rakes across you for 22 and
    a shove (times the damage scale), then veils again 3 s later.
  - **Tell:** before each pass it shows fully, its markings flaring for ~0.7 s. It always strikes within 12 s of
    veiling, so it always shows itself and never stalls a wave.
  - **Answer:** the EMP unveils and stuns it, using the mimic's wake on a pulse; coming within 90 unveils it; any
    blast that catches it (flak, mines, the nova) unveils it. Once unveiled it stays targetable for 6 s.
- **Barbshell** (`barbshell`): a sessile shell creature clamped to a hulk in a wreck field or to one of the larger
  rocks in a belt.
  - **How it fights:** closed, its shell takes 25% of the damage it is dealt. Every ~5 s, with you within 500 on
    its open side, it opens and looses a fan of 5 slow barbs, then stays open ~2 s. Barbs are enemy shots, so
    flares set them off.
  - **Tell:** it opens, glowing within, for ~1 s before the volley.
  - **Answer:** hit it while it is open, with kinetic best. A penetration missile's breach lets damage through the
    closed shell while it holds.
  - **If its rock breaks** it drifts loose, still fighting. Its edge arrow means it can always be found.

### The ringfort (PR 4): a built boss

A ring-walled station that holds its ground. You fly round it.

- **Host** (`ringfort`): class `structure`, hull 1500, shield 200, radius 55–65, points 3000 *(My call)*. A core
  with two counter-turning rings round it; two designs, the rings flat or crossed. It holds station, turning slowly
  and drifting to keep you within 500, rather than circling you as the carrier does.
- **Rings** (`ring`): two parts that turn with the fight, each with its own hit boxes. They never break and pass
  nothing to the core, like the leviathan's body but with a relay of 0. They are the station's armour, in the way of
  your shots.
- **Turrets:** the carrier's `turret` role, 4 on each ring along three quarters of its round. The empty quarter is
  the ring's **gap**. A turret fires only at a player on its own side, as on every boss.
- **Shield pylons** (`pylon`): 3 on spokes between the rings. Class structure, hull 150, shield 50, points 250.
  Each is a **guard** (armour while one stands, a 12% tear when one dies). While any stands, the core's shield
  refills (10/s, 3 s after its last hit) *(My call)*. A beam joins each pylon to the core.
- **Phases:**

  | Phase | Hull | Rings | Turret fire | Also | Message |
  |---|---|---|---|---|---|
  | 1 | above 60% | 10°/s | × 1 | — | — |
  | 2 | 60% or less | 18°/s | × 0.7 | — | `RINGFORT · RINGS ACCELERATING` |
  | 3 | 30% or less | locked | × 0.5 | the core sows a shell of the tender's mines every 8 s | `RINGFORT · CORE BREACHED` |

- **Tells:** the rings' gaps are dark sections that swing past you; where both gaps line up, a blind lane opens for
  a moment. Pylon beams show which guards still stand.
- **Answers:** ride the gaps, and kill turrets to widen one; explosives on pylons and core; the EMP strips the
  core's shield (an EMP strips a boss's shield today); flak clears the phase-3 mines.
- **HUD:** the boss bar reads `RINGFORT`, `ARMORED` while a pylon stands, marks at 60% and 30%. One boss edge arrow.
- **Pool:** from sector 4 *(My call)*.

### The ovarch (PR 5): a creature boss

A swollen, plated creature with a glowing egg sac. It births its brood through the fight.

- **Host** (`ovarch`): class `creature`, hull 1500, no shield (as the leviathan), radius about 30, points 3500
  *(My call)*. It hangs about 260 from you, turning slowly to keep its maw to you; its plates sit on its back and
  flanks, so flanking it is the way in.
- **Carapace plates** (`plate`): 4 parts, class armoured, hull 140, points 150. A plate is not a guard. Breaking one
  bares the gland beneath it.
- **Glands** (`gland`): 4 parts, class creature, hull 120, points 250, each a **guard**. A gland is `hidden` (not
  targeted) under its plate until the plate breaks. The fight changes weapons: explosives crack plates (armoured
  ×1.5), kinetic tears glands (creature ×1.5).
- **The brood:** it births PR 3's needlefin shoals from its sac, at most one shoal of its own alive. Its brood
  stays after it dies and does not hold the gate, as the carrier's fighters do.
- **Phases:**

  | Phase | Hull | Brood | Also | Message |
  |---|---|---|---|---|
  | 1 | above 60% | a shoal every 12 s | — | — |
  | 2 | 60% or less | a shoal every 10 s | lobs 3 eggs every 8 s; an egg unshot after 3 s hatches into 2 spores | `OVARCH · CLUTCH SWELLING` |
  | 3 | 30% or less | a shoal every 8 s | sheds every plate left (all glands bare); every 6 s it sprays a short cone of acid from its maw (20, times the damage scale) | `OVARCH · CARAPACE SHED` |

- **Tells:** the sac swells and glows for 2 s before a shoal bursts out; eggs glow as they fly; the maw lights for
  1.2 s before a spray.
- **Answers:** flank it for the plates; scatter or flak the shoal as it bursts out bunched; shoot eggs before they
  hatch; get behind it when the maw lights.
- **HUD:** the boss bar reads `OVARCH`, `ARMORED` while a gland stands, marks at 60% and 30%.
- **Pool:** from sector 6 *(My call)*.

### Bosses by sector

`bossPool(s)`: the carrier and the dreadnought from sector 1, the leviathan from 3 (as now), the ringfort from 4,
the ovarch from 6 *(My call)*. The routes rules are kept: drawn per card, never the boss of the sector just flown.
The Encounters "Found" line already reads `bossPool`, so it follows. With five bosses drawn evenly, the leviathan's
share falls from a third to a fifth by sector 6. That keeps it "rarer", as the game design doc asked.

### Encounters

New ids: Creatures gain `needlefin`, `veilwing`, `barbshell`; the new Satellites section holds `derelict`, `relay`,
`tender`; Bosses gain `ringfort` (parts: turret, ring, pylon) and `ovarch` (parts: plate, gland). Each entry has
words, a tip naming its answer, weaknesses from the matchup table, a model in `encountermodel.js`, and "Found" read
from the tables (`roleMix`, the satellite plan, `bossPool`).

### Draw cost, and how it is bounded

The frame-rate target is the existing one: hold the frame rate on High as space sectors do now, and stay playable on
Low. The leviathan (1 head, 12 segments, 4 nodes: 17 ships) is the known heaviest fight; nothing new may exceed it.

| Thing | Adds | Bound |
|---|---|---|
| Derelicts | one InstancedMesh per design, as `asteroids.js` draws rocks, and one for their lights: 4 draw calls in all (see Built) | at most 9 per sector (18 in a salvage field) |
| Relay, tender | one ship each (one draw per material) and up to 8 existing mines | one hostile satellite per sector |
| Needlefin shoal | its fins drawn as one InstancedMesh, not a ship each | one shoal per wave; at most 2 shoals alive anywhere |
| Veilwing | one ship with a fresnel shimmer material: no extra render pass, no refraction target | wave cap 1 |
| Barbshell | one ship; barbs use the existing bolt instancing | wave cap 2; barbs within `MAX_PROJECTILES` |
| Ringfort | 1 host + 2 rings + 8 turrets + 3 pylons = 14 ships; parts of a kind share one design's geometry | under the leviathan's 17 |
| Ovarch | 1 host + 4 plates + 4 glands = 9 ships, plus its shoal and its eggs, drawn as one InstancedMesh | one shoal of its own; at most 6 eggs |

The builder checks each new fight against the leviathan's on the perf overlay (`src/ui/perf.js`) on High and Low.

## Delivery

Each PR is playable on its own and merged when done, smallest first:

1. **Derelict satellites:** the plan, rock-list breaking and drops, instanced drawing, the Satellites section.
2. **Hostile satellites:** the relay and its shared reinforcement rule with the radar dish, the mine tender, the HUD
   line.
3. **Creatures:** the needlefin shoal, the veilwing and the barbshell, and their `roleMix` entries.
4. **The ringfort.** It uses PR 2's tender mines.
5. **The ovarch.** It uses PR 3's shoal.

Order with the planets work *(My call)*: these may run alongside planets PRs 3 to 5. Planets PR 3's radar dish and
PR 2 here share one rule: whichever lands second reuses it. Each PR gets its own plan when its turn comes.

## Left to the builder

- The designs' exact shapes and greebles, and the veilwing's shimmer.
- How derelicts ride the rock list (a design field, a flag), or their own list if the rock code fights it, with a
  ledgered reason.
- How a shoal flocks and how it counts under `MAX_ENEMIES`.
- How the ringfort's rings turn their hit boxes and carry their turrets (a turret mounted `on` a ring, as a node
  rides a segment).
- How the ovarch's glands sit under their plates in the hit order.
- Debug keys for the new bosses and satellites (the number row is full).
- Every number marked *(My call)*, tuned in play with the change recorded here.

## Built

**Redrawn (space-wrecks, December 2026, the owner's picks):** six kinds of dead satellite in place of the three below (`SATELLITE_NAMES`), each
breaking into its own pieces, and the hulks drawn as either navy's warships, torn open. Counts, places, hit points and drops are as they were.

### PR 1: derelict satellites

- Numbers as above; none moved in the build.
- Derelicts ride the rock list: after the rocks, with `satellite` set to their design and no `variant`. They are
  planned in `gen/satellites.js` from the `satellites` fork, so a sector's rocks, hulks and the rest are unchanged.
- *(My call, while building)* A derelict meets the player's weapons as the matchup table's `structure` class
  (explosive ×1.5 and so on), and the player's missiles, flak and mines reach it as they reach a structure; a rock
  still takes raw damage, and still stops ordnance unhurt. Its entry quotes the hull at radius 14, the middle of
  8–20 (radius 7, the middle of 4–10, before the owner change below).
- *(My call, while building)* Its drop comes from a fork of its own, `derelict drops`, so breaking one shifts no
  kill's drop.
- *(My call, while building)* The blinking lights draw as a fourth InstancedMesh beside the three designs: four draw
  calls in all, not three.

### PR 2: hostile satellites

- Numbers as above, but for these, settled while building:
  - *(My call)* A tender's mines live 60 s, not an enemy mine's 25: at one every 6 s a 25 s life holds about four,
    and the shell of 8 could never fill. They stay laid when it dies.
  - *(My call)* A tender stands 250–450 from the start ("where a fight tends to pass"); a relay 500–750, not 500–900,
    so it starts inside the edge arrows' and the lock's reach (800).
  - A tender stands in a quarter of the belt and wreck-field sectors *without a relay* (a relay is drawn first), so
    about one in six of them from sector 5.
  - The relay's extra group is one group from the mix, a role at its wave cap becoming a dart pack; it is not held to
    the wave's weight. Its boss-stage dart packs spawn as any group does, their looks and places from the main stream
    (only in a relay sector).
- The calls rule: roles with `calls: true` (the radar dish, the relay) set `sim.calls`, the first such role standing,
  which replaces `sim.radar`. The surface director and ground guns read it as before; the space director reads it
  for the relay's timings. Several never stack.
- *(My call)* A relay hurries the breather's clock (4 s of it pass in 1.5 s) rather than setting it short, so one
  killed mid-breather leaves the rest at the plain pace.
- *(My call)* Both are `moored` (held where they stand, never counted toward MAX_ENEMIES) and `big` (a penetrator
  breaches them as installations).
- *(My call)* They stand only in sectors flown wholly in space: a planet sector's legs are separate sims, so one would
  vanish between legs.
- Placement, each relay's extra group and a tender's mines come from the `hostile satellites` fork, so a sector
  without one is unchanged.
- Found while building: the view drew every enemy present when the sim was built twice (once from the sim's list,
  again from its spawn event), the second copy frozen. Ground targets had it before this; the spawn events are now
  the one source. A tender's first lay timer draws from the main stream, so a tender sector's later draws shift.

### PR 3a: the needlefin shoal

- *(My call)* PR 3 ships as three PRs, one creature each (3a the needlefin shoal, 3b the veilwing, 3c the barbshell),
  so each is reviewed on its own.
- Numbers as above; none moved in the build.
- *(My call)* A shoal is one wave group (count 1, wave weight 3, wave cap 1) that the world spawns as SHOAL_SIZE fins
  sharing one `ai.shoal`. Fins take a ship's room toward MAX_ENEMIES for every three of them, rounded up (a shoal,
  two; a lone fin left, one), counted whole so the room checks stay exact. A shoal spawns whole or not at all, not
  while MAX_SHOALS (2) live, and the directors hold one until two ships' room is free. The HUD's edge-arrow pool
  grows to match (MAX_ENEMIES, the fins of two shoals beyond their room, and the hostile satellite: 17).
- *(My call)* The shoal's clock runs once a step, from whichever fin flying with it comes first. The cycle is 5 s
  circling, 0.8 s bunching and a 2.5 s run, about 8.3 s in all ("every ~5 s" read as the circling between runs). The
  ball is the shoal's own place on its ring, every fin on it, so it draws tight while it turns. On a run each fin
  leaves the ball 0.12 s after the one before and boosts at the player, steering its path (not its nose) onto them,
  then flies straight on once within 30 and past; a still player takes a nip from most fins. A shoal of one still
  bunches and runs.
- *(My call)* A fin nips at most once a run (within 1.5 of the hull), so a fin that stays on you cannot grind; a fin
  lured off by a flare never nips.
- *(My call)* An environment's creature entry may carry the sector it joins from (CREATURES_FROM, 2, when it has
  none), for 3b and 3c; no share moved.
- The fins draw as one InstancedMesh of MAX_SHOALS × SHOAL_SIZE, its geometry the needlefin's plan at radius 1 (the
  model the Encounters tab shows), so a fin fills its collision sphere as a ship does; a bunching fin is drawn
  brighter (the glint). A fin's view entry holds only its pose.
- A shoal's spawn offsets and turning axis draw from the main stream, so a sector's later draws shift once a shoal
  has spawned in it.

### PR 3b: the veilwing

- Numbers as above; none moved in the build.
- *(My call)* "Every ~8 s" is read as the glide from one rake's end to the next tell (VEIL_EVERY 8), as 3a read the
  shoal's "every ~5 s": a strike comes about every 11 s (8 s, the 0.7 s tell, a 2.5 s rake), and the veilwing is
  veiled about 5 s of each, its first strike 8.7 s after it arrives (veiled). It strikes at most 8.7 s after veiling,
  inside the 12 s the spec allows.
- *(My call)* Its rear quarter is a place 150 from the player, behind them and leaning to one side (as 60 is to 150:
  about 139 back and 56 aside; the side drawn once a veilwing). It glides round the player to it at that range, never through them, so it does not stray inside its 90 reveal range
  on the way. Its rake is the needlefin's run (one shared `runAt`), and lands once a pass within 2 of the hull, for
  22 and a shove of 35.
- *(My call)* A veilwing is `hidden` while it glides with nothing left of its `shown` time; the tell and the rake
  always show it, and the 3 s after a rake. Coming within 90 shows a veiled one; any hit of the player's (a bolt as
  well as a blast) or the EMP shows it whether veiled or not, for 6 s from then. The world's own damage (a star's
  heat, a crash) does not. A stun ends a tell or rake as if the rake were over,
  so the next strike is VEIL_EVERY off.
- "Held still while hidden" is now a dormant mimic's (`dormant`), not every hidden enemy's, so a veiled veilwing
  flies and pulls up over a surface (the surfaces take the sector's creatures). A hidden ship is not `targetable`: the
  target pick and lock, the swarm's paint and a homing missile all let it go as it veils, and the veil is set each
  step before the target is picked. Its tell is mostly behind the player, so its edge arrow shows danger through the
  tell and rake.
- Its shimmer is the player's cloak (the flickering opacity, with the hull's rim), not a new fresnel material: no
  new shader program. The markings are the hull's glow parts, flared through the tell.

### PR 3c: the barbshell

- Numbers as above; none moved in the build.
- *(My call)* "Every ~5 s" is read as 3a and 3b read theirs: it stays shut SHELL_EVERY (5 s) after it shuts, then opens
  once it sees you. With you in sight a volley comes about every 8 s (5 s shut, the 1 s tell, 2 s open), and it is
  open 3 s of each 8: the tell counts as open ("it opens ... before the volley"), so it takes full damage then too.
- *(My call)* Its open side is the half of space before its mouth (the ship's nose), which faces out from its perch. It
  opens only seeing you (as a beam tower: not while you are cloaked or in a sandstorm) within 500 there.
- *(My call)* Its perch is a hulk's sphere or a rock of radius 16 or more ("the larger rocks"; never a derelict),
  200–650 from you to its surface, so it starts inside 500 or near it and inside the edge arrows' reach. Its mouth
  faces out toward you, leant off at random (never more than about 53° off you), and it sits a quarter of its radius
  off the collision surface, clear of every other obstacle and barbshell. A hulk's collision spheres stand a tenth of
  their radius over its drawn hull, so a barbshell on a hulk sits a little off the plating, as everything that meets a
  hulk meets its spheres; tufts of byssus thread trail from its back toward it. With no perch in reach it spawns loose
  at a spawn point. The director never sends one from ahead or from a flank: it finds its own perch, and a sector's
  first contact (from ahead, crossing) passes to the group after it. The pick draws
  from the main stream, so a sector's later draws shift once one has spawned.
- *(My call)* Clamped, it is held where it sits (`anchored`); a rock's drawn spin does not carry it round. Loose (its
  rock broken, or spawned with none), it flies at up to 8 a second, turning its mouth onto you and drifting at you
  until 200 off, so a loose one always comes back into range.
- *(My call)* The shell takes 25% of any damage while it is shut and unbreached, the world's (a star's heat) as well
  as yours, and your hit reads weak. A barbshell is small, so a breach holds for good: one penetration hit opens its
  shell for the rest of its life.
- *(My call)* A volley is five barbs 6° apart, fanned across your path (your velocity off its aim, else its own side)
  about its aim at where you will be, at 120 a second for 5 s (600, past its 500), 8 each times the damage scale.
  Aimed behind its mouth, it looses them straight out. Barbs are a projectile kind of their own, `barb` (fat, short
  and pink-red), drawn in the bolt instancing; the EMP wipes them in its reach as it does every enemy bolt.
- *(My call)* A stun as it opens spoils the volley and leaves it open SHELL_OPEN once the stun ends: an EMP makes it
  gape. A stun while it is shut or open holds its timer, as a stun holds every role's: it stays as it is until the stun
  ends.
- *(My call)* "Its edge arrow means it can always be found" is read as an arrow at any range, not ARROW_RANGE's 800:
  it may sit where you have left it, holding its wave. The arrow turns to danger through its tell.
- *(My call)* A surface never sends one (the surface's fliers leave it out, as they leave the mimic): there is no hulk
  or rock to clamp to.
- Its upper valve is a new kind of part, `hinged`, drawn on a lid group that swings about the sideways axis through
  the plan's `hinge` (as a `turns` part rides the radar's head). It swings 0.7 rad open over the tell's first 0.3 s
  and stays open until it shuts; its flesh and the eyes along its lips glow up through the tell. The lid's material
  is one more draw for the ship.

### PR 4: the ringfort

- Numbers as above; none moved in the build. Points 3000 and 250, the pool from sector 4, the 10/s refill 3 s after
  the last hit: as the table says.
- *(My call)* A ring's turret fires only within 60° of its mount's normal, and the normals tip 45° toward one face of
  the ring or the other, by turns. The spec's "only at a player on its own side" (the half-space every other turret
  uses) would let a turret on the ring's outer face see past the gap, so no lane would ever be blind; the cone keeps
  the lane blind, and the tilt still covers the poles. The cone is a mount field (`cone`), 0 (the half-space) on every
  other boss.
- *(My call)* A ring's gap is its dark, turret-free quarter: the band itself stays whole all round (a gap in the wall
  would let shots through and make the ring's armour depend on where it stands). The lane is blind, not open.
- *(My call)* Rings are tall walls, 0.2–0.24 of their own radius from face to face, and thin (0.045). The inner ring's
  band runs at 0.57 of the fort's radius, the outer's at 0.86; the pylons stand at 0.71, between them, on spokes from
  the core: two above its plane (a mirrored pair) and one below.
- *(My call)* The rings start a quarter turn off their gaps, so the gaps line up 9 s into the fight, then every 18 s
  in phase 1 (10 s in phase 2). Phase 3 locks them where they are, lined up or not.
- *(My call)* Holding station, it turns 3°/s about its upright axis, so the line the lane opens along comes round;
  beyond 500 it drifts after the player at up to 12/s, its nose on them, and slows to a stop inside.
- *(My call)* Phase 3's shell: 6 of the tender's mines a sowing, the first 2 s into the phase, then every 8 s, while
  fewer than 12 of its own are live; each rests 100–170 out (outside its rings) and lives 60 s, and they stay laid when
  it dies. The core's belt flares for the last 1 s before each sowing. The draws take their own fork ('ringfort'). The
  tender's mine and the fort's go through one `sendMine`.
- *(My call)* A ring stops every shot and takes nothing: a hit on it emits a weak hit and goes no further (`relay: 0`).
  It ends a rail slug that would pierce on, and the lance stops at it as at a hulk. A blast's splash is not stopped
  (no ship or rock stops splash in this game), so flak or a mine on a band can still reach the core or a pylon near
  it. Rings are never targeted (`untargeted`), grind the rocks they meet as the leviathan's body does, and push ships
  out of their boxes. The Encounters tab lists a ring with no weaknesses. A blast's hit now lands where the blast met
  the ship (its gap from the blast, toward the ship's centre), not at the centre: a ring's is no longer at the fort's.
- How the rings turn: a ring is mounted on the core with a `spin` and a `turn` (±1); the world adds
  `turn × phase spin × dt` to the spin each step, before the parts are pinned, and `pin` turns the part about its
  mount's upright by its spin. A turret is mounted `on` its ring: `bossParts` now nests (a part's own plan mounts
  ride it), and a mount's `size` plans its part at that share of the host's radius.
- Box hulls gained an optional yaw (a seventh value), so a ring's straight sections lie along the band; `shipHit`,
  `hullGap` and the push-out work in each box's own frame.
- Its shield refills only while a pylon stands (`shieldFrom: 'pylon'`); `regenRate` is passed through to its
  damageable.
- Two pylon designs, a coil and a lantern; two ring designs, ribbed and plated.
- Debug key `Shift+=` brings in a ringfort (`Shift+9`, `0` and `−` bring the other three).
- *(My call)* The turrets' cones face out, so inside the fort (between the core and the inner ring, or over and under
  the core) no turret reaches, in any phase; the review found the whole fight could be flown from there. So the core
  guards its inside: while it sees the player within its radius it pulses every 3 s (`FORT_PULSE`) they stay, the
  first 3 s after they come in, its belt glowing for the last 1 s first. A pulse is the jelly's shock ring (12 times
  the damage scale, a shove outward, out to 110), which throws the player back out into the cones. Parked and held
  there, a player loses 12 every 3 s.
- *(My call)* At its cap of 12 mines, the core holds its next shell 1 s off, so its glow comes only before a shell it
  will sow; it sows that 1 s after one of its mines goes.

### Owner change: satellites doubled

- The owner played them, found every satellite too small, and chose "double them all": derelicts radius 4–10 →
  8–20, the relay 8–9.5 → 16–19 and the tender 7–8.5 → 14–17. A derelict's hull still follows `rockHp` at its
  radius, so a bigger one takes longer to open (the owner was told). Its Encounters entry quotes, and its model
  shows, radius 14 (`SATELLITE_MIDDLE`, the middle of `SATELLITE_RADIUS`).
- Derelict placement needed no new numbers: its clearances (the field's edge, the spawn's 60, the rocks, hulks and
  each other by `ROCK_EXTENT`, the star's heat) all count the derelict's own radius, and every environment still
  places its full count. The sampler's draws round a hulk or rock (15 and 20 out from its surface, plus the spread)
  are filtered by those clearances, so they stand.
- Found while building: a hostile satellite's placement left 20 round the point for every spawn, room for a flier,
  so at double size a relay could stand a few units inside a large rock's drawn shape (4 of 2,596 placements in a
  probe). Placement now asks for room for the role's largest radius as well (`isClearSpawn(p, size)`; fliers pass
  none and are unchanged). The stand-off ranges stand: a relay 500–750 (inside the lock's 800), a tender 250–450,
  and the tender's shell of 90–150 rests well outside a radius-17 hull.

### Owner change: toughness

- The owner played them and found the small lone targets far too tough against missiles: "whatever that sits on
  space structures, are very very hard to destroy, I send 3-4 missiles at it and it is still alive. Can we tone those
  health down? Mimics and what not?" Read as the hostile satellites moored to derelicts (the relay and the tender) and
  the mimic in the rock field, and, for "and what not", the other lone space targets of that kind: the barbshell
  (clamped to a hulk or a rock) and the veilwing (a lone glider, wave cap 1). *(My call: the reading)*
- **The bar** *(My call)*: with the player's seeker missile, each goes down to **2 hits at level 1 in sector 1, at
  most 3 by sector 6 and at most 4 by sector 10, and at most 2 at level 5 through sector 10**. The count is taken at
  the seeker's own pace (lock, release, lock again as soon as a charge is there), with the target's shield refilling
  between hits as it does in play, at the sector's hull scale (`difficulty(s).hull`, which scales shields too) and
  through the matchups (explosive ×1.5 on structures, ×1 on creatures and shields). Every other weapon kills them
  faster too: against the creatures (no shield) by the hulls' own share; against the satellites, whose shields fell
  further than their hulls, energy (×1.5 on shields) gains a little less than the rest. A barbshell is counted open; shut, its shell still takes 25%.
- **Why the shields fell furthest:** at the level-1 seeker's sustained pace (two charges, then one every 5 s), the
  relay's old shield of 60 refilled faster than the missiles wore it: a relay never died to level-1 seekers alone,
  and a tender never from sector 5, where it first appears. Hits to kill (level 1 in sectors 1 / 6 / 10, then level 5), before → after:

  | Target | Before | After |
  |---|---|---|
  | Relay | never / never / never; 3 / 4 / 4 | 2 / 3 / 4; 1 / 2 / 2 |
  | Tender | 6 / never / never; 2 / 3 / 3 | 2 / 2 / 3; 1 / 1 / 2 |
  | Mimic | 3 / 4 / 5; 2 / 2 / 3 | 2 / 3 / 3; 1 / 2 / 2 |
  | Barbshell | 3 / 5 / 5; 2 / 3 / 3 | 2 / 3 / 4; 1 / 2 / 2 |
  | Veilwing | 4 / 5 / 6; 2 / 3 / 3 | 2 / 3 / 4; 1 / 2 / 2 |

- **The numbers** *(My call)*: relay hull 200 → 75, shield 60 → 15; tender hull 160 → 60, shield 30 → 10; mimic
  110 → 70; barbshell 120 → 75; veilwing 140 → 80. Points are unchanged.
- **Roles kept readable:** the relay stays the tougher satellite and keeps its call, so it is still the one to kill
  first; both satellites keep a shield, so energy still strips them first; the tender keeps its mine shell and pace,
  so its mines are still out before you reach it. The creatures keep their order (mimic, barbshell, veilwing).
  An elite one still has `ELITE_HULL` times these, so it takes about twice the hits (4 level-1 seekers in sector 1), and a
  shut barbshell's shell still takes a quarter: the bar is for an ordinary one, and a barbshell hit open.
- The mimic's cut reaches the dormant mimics on planet surfaces too: one role, one hull.
- The enemy hull curve (`run.js`) is not touched. The difficulty curve's harness holds every band; its numbers move a
  little because mimics, barbshells and veilwings sit in the waves (see the curve spec's own note).
- Test: `tests/toughness.test.js` drives the real seeker runtime against the real damageable, and prints the table.
  The veilwing sits nearest its edge: at hull 85 it would take 4 level-1 seekers in sector 6.

### PR 5: the ovarch

- Numbers as above; none moved in the build. Hull 1500, points 3500, 150 and 250, radius 28–32, 260 off, shoals
  every 12, 10 and 8 s, 3 eggs every 8 s hatching after 3 s into 2 spores, at most 6 eggs, the shed at 30%, acid
  every 6 s for 20 (times the damage scale), the 2 s and 1.2 s tells, the pool from sector 6: as the table says.
- *(My call)* Its body is an ellipsoid, a little wider than tall and about half again as long, its sac slung under its
  rear or trailing behind (two designs). The plates sit where the line from its centre meets its body: on its back
  fore and aft and on each flank, facing out of it there. It is hit as 13 boxes filling its body (each shape's corner
  on its skin, in every ordering of its axes, grown 8%: under 10% of its skin stands more than 1 outside them, and
  their corners reach about 1 past it) and one inside its sac; its plates and glands stand out of them. A gland's
  sphere lies inside its plate's. The review found the first cut (four boxes inside the body) left 70% of its skin
  more than 1 outside, up to 4.4, so bolts passed through flesh they seemed to hit.
- *(My call)* A covered gland is `hidden` (never targeted, marked or locked), and whatever reaches it lands on its
  plate instead: in `hurt`, so no weapon can hurt it from any side. A gland and its plate are one body to a shot
  (`oneBody`, the dedupe for bolts and blasts), standing or not: a shot that meets both lands once, and a slug that
  breaks a plate does not go on into the gland it bares, even a step later. A rail slug that pierces on past a plate
  goes on into the body behind and hurts that (at its armoured share), as a slug through any ship does. The plates are spheres: from straight ahead the body shades them
  only in part, so a frontal fight cracks plates slowly rather than never.
- *(My call)* Phase 3's shed destroys every plate left, unscored (the player did not break them).
- *(My call)* The brood: the first shoal 5 s after it arrives (`BROOD_FIRST`). Its clock never runs below the 2 s tell
  while a shoal of its own flies, so its sac swells only before a shoal it will birth, 2 s after the last of the old
  one dies. A shoal bursts out 8 past its radius along the line from its centre through its sac, in its fighters' look,
  outside any wave. While there is no room for a shoal (MAX_ENEMIES, or two shoals alive: `roomForShoal`, the one
  rule `spawnShoal` keeps) its clock holds before the tell in the same way, so the sac never swells for a shoal it
  cannot birth and its clutches keep their time. Born behind it and flying past it, its own fins are pushed out
  of its body without crashing on it.
- *(My call)* Eggs come in phase 2 only: the table's "Also" is per phase. The first clutch comes 2 s into the phase.
  An egg leaves where its shoals burst and flies, slowed by the mines' drag, to hatch 100–170 toward the player within
  25° of the line to them, fusing on nothing. A player bolt within 2.5 bursts it and the EMP clears it, unhatched;
  flares and collisions pass it by. An egg hatches only the spores there is room for under MAX_ENEMIES (the ovarch
  takes one itself), its mother's by the egg's `source`, and its eggs die with it, unhatched (one hatching in the step
  she dies hatches nothing). Its eggs draw from their own fork ('ovarch').
- *(My call)* Acid: the first spray 3 s into phase 3. Through the 1.2 s tell it holds its aim (no turning, slowing to
  a stop) and its maw and eyes flare; then the spray goes along its nose, a 20° cone out to 300 from the maw (inside
  its 260 station: you get out of it by getting behind or beside it, not by backing off a little). It hurts a player in
  the cone once a spray, whether or not a rock lies between.
- *(My call)* It turns at 0.35 rad/s in yaw and in pitch (0.5 when both at once) and flies at up to 20; beyond 260 it
  flies for the point 260 short of the player, and inside it holds, turning its maw on them.
- *(My call)* The sac and its veins are a swelling group (`swells`, drawn under `@sac`), one more draw call; the sac
  glows on a material of its own, so its tell and the maw's never light each other. Eggs are one InstancedMesh with
  the ordnance; the acid is a spray of light particles.
- *(My call)* Two plate designs (ridged, studded), each showing the gland's glow round its rim; two gland designs (a
  bulb, a cluster). Sounds are existing ones: its birth a dull blast, a clutch the drone launch, the acid the breach.
- Debug key `Shift+[` brings in an ovarch.
- The test pilot (`tests/bosskit.js`) gains an opt-in `close`: the ovarch holds still, so the pilot rammed it and sat
  against its body. Only the ovarch's fight test passes it; the other bosses' fights are flown as before.
- Not checked in this PR: the perf overlay on High and Low (no browser check was run). By count it is 9 ships, under
  the leviathan's 17, plus its shoal (instanced) and at most 6 eggs (one InstancedMesh).

## Calls for the owner to check

None of these has been put to the owner.

1. The why given in Intent (more residents per environment, more boss answers for the route cards).
2. No new sounds; no change to the route cards (a relay or tender is not shown on a card).
3. Derelicts ride the rock list, in 3 designs, with the counts per environment above, doubled in a salvage field.
4. A derelict always drops one thing, a hull patch one time in three, else a chip; no score.
5. A new Encounters section, **Satellites**, holding the derelict, relay and tender.
6. Hostile satellites are anchored enemy roles outside the waves, at most one per sector.
7. The relay: its numbers, what it speeds (breather 1.5 s, groups 0.6–1 s apart, one extra group a wave, a dart
   pack every 20 s at the boss), from sector 3 in a third of sectors; one shared rule with the radar dish.
8. The mine tender as the optional third satellite (over a turret satellite): from sector 5, a quarter of belt and
   wreck sectors, 8 mines at most.
9. The three creatures' names, looks and numbers, their environments and shares, their starting sectors (2, 4, 3)
   and their wave caps.
10. Flares lure and burn needlefins, extending the owner's earlier flare rule to the shoal.
11. The veilwing's reveal rules: the EMP, coming within 90, and blasts; 6 s unveiled.
12. The barbshell's shell takes 25%, and a penetration breach lets damage through it.
13. Type colours: needlefin and veilwing amber, barbshell red, relay green, tender orange.
14. Both bosses use the shared guard rule (armour and tear), not a hard gate before the core.
15. The ringfort: its name, numbers, rings and gaps, the pylons refilling the core's shield, phase 3's mines, and
    joining the pool from sector 4.
16. The ovarch: its name, numbers, plates over guard glands, broods of needlefins, eggs in phase 2, the plate shed
    and acid in phase 3, and joining the pool from sector 6.
17. Five bosses drawn evenly, so the leviathan falls from a third to a fifth of draws by sector 6.
18. The delivery order, and that this work may run alongside planets PRs 3 to 5.
