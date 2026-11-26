# Small machines: the pulse drone, the scavenger and the buzzsaw

Designed 2026-11-26 from the owner's brief in the parent session. **Approved by the owner:** three new small (not
boss) enemies built from the parts the bosses introduced, the first reuse of the owner's standing rule that boss
design parts are reusable. Each choice is marked *(Owner)* when the owner made it and *(My call)* when the designer
did. Three PRs, one machine each.

## Intent

The owner's words and choices:

- **Pulse drone:** an escort that pulses EMP-like shockwaves. A wave pre-discharges (pops) the player's missiles
  early and shoves the player's ship. Kill it first, or your missiles are wasted. Its part: the Ironmaw's shockwave
  emitter. *(Owner)*
- **Scavenger:** sucks up drops and wrecks before you reach them, and spits them back as shrapnel. Kill it to get the
  drops back. Its parts: the Ironmaw's intake (built on the Maelstrom's gravity well) and its shrapnel spit. *(Owner)*
- **Buzzsaw:** a rammer with a spinning saw that circles in and grinds on contact. Its part: the Ironmaw's saw ring.
  *(Owner)*
- **Reuse, never a fork.** Each machine uses its parts through their documented interfaces only (the Ironmaw spec's
  "Reusable parts", `2026-11-27-ironmaw-boss-design.md`, PRs #121 and #132; the Maelstrom spec's well,
  `2026-11-27-maelstrom-boss-design.md`, PRs #124 and #126). Where an interface can't serve a small host as
  documented, the part is fixed at its root, generalised with a test of its own. *(Owner)*
- **Ordinary enemies:** they score like any other role, combo and all (boss pay, #127 and #130, is for bosses).
  The scavenger's spat-back drops never duplicate credits or drops: killing it returns what it took, once. *(Owner)*

## Faction-neutral *(My call, by the owner's brief)*

A later "sides" project will sort enemies into factions. Nothing here picks one: no machine's text names raiders,
creatures or crystals, and none gets a faction of its own in `palettes.js` (`FACTIONS`). They wear the default
palette a role without a faction wears today (`factionOf`: a raider's, as every non-creature does), which the sides
project may change by data. Their Encounters section is **Machines**, a kind (what they are), not a side.

## The shared rules every machine follows *(My call)*

- **A role's checklist:** `ROLE_STATS`, `POINTS`, two designs in `shipplan.js` and `ROLE_RADIUS`, its behaviour and
  `roleState` in `ai.js`, a type colour (`TYPE_GROUP`), an entry in `encounterfacts.js` in the **Machines** section of
  `ENCOUNTER_SECTIONS` (after Ships, which stays first: its ids are the kit roles, the elites' record), a live show,
  the curve harness's `THREAT` row, a debug key, its look in `render/actors.js`.
- **The waves:** each joins the raiders' mix from its sector by a new `MIXES` row, capped (`WAVE_CAP`), weight 1.
  Its share comes from the heavier raiders, never the darts and strafers: theirs is the room the creatures grow into
  past sector 6 (`mixShift`), and a nebula's creatures need all of it to reach their 1.5×. Over a surface they
  fly as every flier does (`surfaceMix`), with the pull-up.
- **No kitted elites in these PRs.** Kitted elites are the kit roles (`KITS`, the Ships section); a machine has no kit
  row, so it never comes kitted, never jumps in from hyperspace (#109: bosses, elites and allies only) and has no
  elite line in its entry. In an elite-twist wave every group is toughened (`makeElite`), a machine with them, as a
  creature is today. A later design may give one a kit.
- **Damage states, wrecks and thrusters** come from the plan, as for every small ship (#117, #119, #118): each design
  has an engine, so it gets jets; each is small, so its wreck is a small one.
- **Radar and HUD:** a machine is a dot on the radar in its type colour and has an edge arrow like any flier; its
  arrow turns to danger while its tell runs.

## The pulse drone *(PR 1)*

### Role and size

- **Role `pulsedrone`**, "Pulse drone". Class `light`, hull **35**, shield **15** (energy strips it, guns kill it
  fast), radius **2.4–3.0** (smaller than a strafer, bigger than a shield drone). *(My call)*
- **Points 180,** between a strafer (150) and a shield drone (200): a kill-first target pays a little more. Drops
  as any kill does. *(My call)*
- **Type colour pink** ("pulses and spores"): the colour already means a shockwave, the jelly's. *(My call)*

### The part it carries: the shockwave (`wave`, `pulse`)

Used as documented, nothing forked:

- `ROLE_STATS.pulsedrone.wave = PULSE_DRONE_WAVE`: **max 130, speed 180, damage 6, shove 40, band 3, discharge true.**
  Smaller and softer than the Ironmaw's machine (140 at 200, 9, 45): an escort's screen, not a boss's weapon.
  `pulse = { every: 3.5, tell: 0.8 }`. *(My call)*
- It fires by `act: 'pulse'` (`ACTS.pulse` emits its role's wave), on `pulseClock(ai, pulse, may, dt)`, its glow
  `pulseGlow`. `stepRings` does the rest: the shove and hurt once a wave, and every missile its shell sweeps goes off
  harmlessly, either side's (an EMP doesn't take sides: a frigate's missiles pop in it too).
- **When it may pulse** (`may`): the player is in sight (`visible`) within its wave's `max`, or a missile not its own
  side's (`owner !== 'enemy'`: the player's or a wingman's) is within **`PULSE_SENSE` 300** of it. Held, the clock
  waits a tell off (the part's rule), so a missile coming into its sense is met `tell` later: one closing at 150 from
  300 is met by the shell about 98 out. After a pulse its clock runs `every` again, so a missile fired just after a
  pulse gets through: the counter-play. *(My call)*

### Behaviour *(My call)*

- **It escorts.** It keeps a **ward**: the ship it screens, held until that ship dies, hides or strays past
  `ESCORT_RANGE` (600); a new ward is the nearest other free flier of its side (not hidden, not a boss part, not
  grounded or moored, not another pulse drone, and no faster than it flies: never a dart, strafer or shield drone,
  which would leave it behind). It flies to a station **30 past its ward's hull toward the player and 40 aside** of its
  ward (on whichever side it is), so its wave covers its ward and the way in to it, but it is not on the line the
  player aims down at its ward.
- **Alone,** it goes for the player and stands **90** off them, pulsing at them (the Ironmaw's free machine's
  stand), so the last of a wave is still a threat.
- **Flight:** top speed **90**, accel 55, quick turns (a cruising Wayfarer can't shake it; a boosting one can).
- **Stunned** (an EMP), it drifts and its clock stops: an EMP buys a window for missiles.
- **Never first in a wave:** the planner moves a pulse drone drawn as a wave's first group behind the next, so it
  spawns with someone to screen. *(My call)*

### Counters (its tip) *(My call)*

Shoot it first with guns (light, shielded: energy strips it), then fire missiles at what it guarded. Fire missiles
just after a pulse. An EMP stuns it and stops its clock. Boost away through the glow to outrun its wave.

### Sectors and waves *(My call)*

- **From sector 5** (shield drones and gunboats come in 4): a new `MIXES` row for sectors 5 and on, the pulse drone
  at **0.04**, taken from the rammers (0.10 → 0.08) and snipers (0.10 → 0.08). Sectors 1–4 don't change, so every
  run's early waves are as they were.
- **At most one a wave** (`WAVE_CAP`), weight 1. A relay's call may bring one (`extraGroup`), capped the same.

### Look *(My call)*

A small hovering machine wearing the Ironmaw's shock-machine emitter on its nose: the same dish or horn and glowing
core and ring (one helper, `shockEmitter`, now builds both the shock machine's and the drone's), on a rounded body
with four short vanes and an engine astern. Two designs: **dish** and **horn**. Its emitter gathers and flickers
over the tell (one look, `emitterGlow`, now draws both from their role's `pulse`).

### Encounters entry

- **Name:** Pulse drone. **Section:** Machines.
- **Description:** "A small machine that escorts the ships around it, keeping between them and you. Its emitter
  glows before each pulse: a shockwave that hurts and shoves you, and sets off every missile it passes, yours and
  theirs. It pulses when you come close, or when a missile does."
- **Tip:** "Kill it first, with guns: while it flies, missiles at the ships it guards are wasted. It needs a few
  seconds after each pulse, so fire just after one. An EMP stuns it, and boosting away through the glow outruns the
  wave."
- **Show:** a pulse drone screening a gunboat, the stand-in lent a seeker (as point defense's show lends one), so
  the show has missiles for it to pop.

### Debug key

**Shift+,** spawns one ahead (Shift+. and Shift+/ are left for the scavenger and the buzzsaw).

### Its harness *(My call)*

`tests/pulsedronefight.test.js`, at sector 5's damage scale, a pulse drone escorting a gunboat, 60 s over six seeds,
against scripted pilots with a stock seeker, the player's hull deep so every point lost counts:

- **missiler:** holds 250 off the gunboat and fires seekers at it as fast as they come, never at the drone;
- **kill-first:** shoots the drone down with its guns first, then fires seekers at the gunboat;
- **close:** sits 80 off the gunboat, inside the drone's wave, shooting the gunboat with its guns.

Bands: the missiler sees at least **half** its seekers popped; the kill-first pilot's seekers land at least **80%**
once the drone is down; the close pilot takes waves (at least one hit every **two pulses**) and is shoved by them.

## The scavenger *(PR 2)*

### Role and size *(My call)*

- **Role `scavenger`**, "Scavenger". Class `armoured`, hull **90**, shield **0**, radius **3.6–4.4**; points **220**.
  Type colour **red** ("shoots bolts at you"): its spit is bolts.
- **From sector 6,** in a `MIXES` row for 6 and on (about 0.04, from the heavier raiders), one a wave.

### Its parts

- **The intake** (`well` with `cone`, `drift` and `bite`, on the Maelstrom's well): a small well at its maw
  (`at: 'maw'`): strength **6** (a nudge on the player, far under a stock ship's 40), core 20, reach **220**, cone
  **60°**, no swirl or bend, steady, `drift` **60**, `bite` **8**. The well is per ship already (`addEnemy` gives any
  role with a `well` one; `sim.wells` gathers them), so a small host carries it as documented.
- **The spit** (`spew`): reach 260, cone 45°, count **4**, chew **2**, most **8**, fan 6°, speed 300, damage **6**,
  life 1.2; its clock its own (`ai.spew`, every **4 s** while it sees the player in its reach and cone: a small
  host has no phases, so the clock lives in its behaviour, as the part leaves it to the host).

### What its root fix is

- **The intake drags rocks and hulks only** (`stepIntakes`); the scavenger must drag **drops** too. The fix
  generalises the intake: a well with a `drift` also drags live pickups toward its centre at `wellDrag`, and one
  within its `bite` is **taken**: it leaves the field (no fade, no credit) into its carrier's **hoard**
  (`ai.hoard`, the pickup's kind, item and salvage flag) and adds one to `ai.chewed`, emitting `chew`. A test on a
  stand-in carrier (not the scavenger), and the Ironmaw's intake then takes drops too (a drop by its maw is lost
  until it dies, which pays nothing but its hoard: a rule the Ironmaw spec gains).
- **Rocks:** a scavenger's well drags only what is no bigger than its `bite` allows (a `most` radius on the well,
  default Infinity, so the Ironmaw is unchanged); the scavenger's `most` is **6**: small rocks and small hulks, not
  a 40-radius boulder.

### Behaviour

- **It hunts drops.** It flies to the nearest live drop or small hulk within **600**, nose first, and hangs over
  it until it is taken; with none, it keeps **250** off the player, nose on them, spitting.
- **The spit** spends `ai.chewed` (more bolts for what it took), but never the hoard.
- **Its death returns its hoard, once:** every taken drop comes back where it dies, spread a little, each with a
  fresh `DROP_LIFE`, salvage flags as they were; then the hoard is empty. A despawn (a wave skipped, a sector left)
  returns nothing. It never duplicates: a drop is in the field or in one hoard, never both, and a hoard is emptied
  as it drops. Its own kill drop (`dropFrom`) rolls as any kill's.

### Counters

Get to the drops first, or kill it near them: it gives back all it took. Keep out of its nose's cone: its pull is
weak, its spit short.

### Look

A squat armoured hauler with a wide intake mouth (a grille or a scoop, two designs) and a glowing maw; it fattens a
little with its hoard. Entry: "A small machine that sucks up drops and wreckage before you reach them, and spits
what it has chewed back at you as shrapnel. Destroy it and everything it took spills out again."

## The buzzsaw *(PR 3)*

### Role and size *(My call)*

- **Role `buzzsaw`**, "Buzzsaw". Class `armoured`, hull **60**, shield **0**, radius **2.8–3.4**; points **160**.
  Type colour **amber** ("hurts on contact"), as the rammer's and the veilwing's.
- **From sector 6,** in the same row, about 0.04, at most **two** a wave.

### Its part: the saw ring, and what its root fix is

- The saw as documented is a **part on a mount**: `ROLE_STATS.saw` (`spin`, `contact`, `relay`, `untargeted`) turned
  by the world's `turnParts(boss)` and pinned to its host. Parts today belong only to `sim.boss` (`spawnBoss` adds
  them; `turnParts` and the pinning run on the boss alone), so a small host can't carry one.
- **The fix:** part hosting generalises from the boss to any ship whose plan has `mounts`: `addPart`, the pinning and
  `turnParts` run for every host with `parts`, the boss included. A test on a stand-in small host shows its saw turns,
  hurts by `contact`, relays hits and stops when stunned. Nothing else of the boss's (pay, phases, sockets) moves.
- **The buzzsaw** is a small hull with one saw part on a mount across its nose (`sawDesign`, ripper or grinder),
  its saw's `contact` with a short rest (**0.3 s**: it grinds), damage **6**, shove **20**, so touching it grinds
  about 20 a second until you break away.

### Behaviour

It circles in: it orbits the player at 140, closing 20 a second as it turns, then dashes through at full boost
when its nose is within 15° of them, then swings out again. Stunned, its saw stops (the part's rule).

### Counters

Kill it as it circles (kinetic tears armour); boost straight away when it dashes; an EMP stops its saw.

### Look

A wedge of dark plate behind a whirling saw, its hub glowing. Entry: "A small machine with a spinning saw on its
nose. It circles in on you, then dashes: touch the saw and it grinds you for as long as you stay on it."

## Plan

1. **PR 1, the pulse drone:** this spec; the role, its AI and spawn rule, its look (the shared emitter build and
   glow), the waves, the Encounters entry and show, the radar and HUD, the harness and tests; a "Built: PR 1" section
   here.
2. **PR 2, the scavenger:** the intake taking drops and its `most`, the hoard and its return, the role, look, waves,
   entry, harness.
3. **PR 3, the buzzsaw:** part hosting generalised to small hosts, the role, look, waves, entry, harness.

Each PR: CHANGELOG `[Unreleased]` entries; semver **minor** (new enemies, no save or API change).

## Left to the builder

- Every number, tuned to the harness bands, recorded in the Built sections.
- The exact shapes.
- Anything marked *(My call)*, changed with a reason in the PR.

## Built: PR 1, the pulse drone

Built as designed above, with these changes and facts:

- **Its wave share is 0.04, taken from rammers and snipers** (first drafted at 0.05 from darts and strafers). At 0.05
  from the light raiders, sector 7 rose 8.5% over sector 6 (the curve's "no wall" band holds each step past 6 to 8%),
  and a nebula's creatures could no longer grow into the room the darts and strafers give them (`mixShift`,
  `GIVES_ROOM`). Taken from the heavier raiders, the 6 to 7 step is about 7.2%, and creatures grow as before.
  **The scavenger and the buzzsaw take their shares from the heavier raiders too, never darts or strafers.**
- **The harness** (`tests/pulsedronefight.test.js`, sector 5, 60 s a fight, six seeds, per fight):

  | Pilot | Seekers | Landed | Popped | Pulses | Wave hits | Taken | Drone down |
  |---|---|---|---|---|---|---|---|
  | missiler | 13.0 | 2.0 | 11.0 | 11.0 | 0.0 | 0.0 | never |
  | kill-first | 13.0 | 12.0 | 0.0 | 0.0 | 0.0 | 0.0 | 2.2 s |
  | close | 0.0 | 0.0 | 0.0 | 17.0 | 16.0 | 119.0 | never |

  A missiler loses 85% of its seekers; kill the drone first (2.2 s of guns) and 92% land. Close in, nearly every
  pulse lands (6 at sector 5's ×1.24, about 2 hull a second) and shoves you about 40.
- **Shared, not forked:** `shockEmitter(horn)` in `shipplan.js` builds the emitter for the Ironmaw's shock machine
  (its plans unchanged, part for part) and the drone; `emitterGlow(ship, t)` in `actors.js` draws both from their
  role's `pulse`. The HUD's off-screen arrow now warns (`dangerous`) for any role with a `pulse` while it glows, so a
  free shock machine's arrow warns in its tell too.
- **The Machines section** of Encounters comes after Ships (Ships stays first: its ids are the elites' roles). A
  machine is found in every environment (`foundOf`).
- **Never first:** `planWave` swaps an escort (`ESCORTS`, the pulse drone) drawn first behind the next group. Every
  wave from sector 5 holds at least two picks and a drone counts for one, so another group always follows it (a mix
  of only drones gives a drone, then a dart pack, its cap reached).
- **Pinned tests re-pinned:** the curve's sector 5 and 6 digests and two distress seeds in sector 5, each because
  sector 5's mix changed; the comments say so.
- **From the review:** a drone first warded the nearest flier, most often a dart, which outflies it (105 to its 90):
  in real sector-6 waves its ward was inside its wave only 72% of the time. It now wards only ships no faster than it
  (never a dart, strafer or shield drone; alone, it comes for the player), and its ward is inside its wave over 80%
  of the time (a test flies twelve seeds of real waves). Its station is now 30 past its ward's hull, not its centre,
  so it never sits inside a big ward. A stunned emitter (drone or shock machine) is dim and its arrow does not warn
  (`emitterTell`), as it cannot pulse. Its show stages it behind a gunboat, since it no longer screens darts.

## Built: PR 2, the scavenger

Built as designed above, with these changes and facts:

- **The intake's root fix** (`stepIntakes`, world.js): a well with a `drift` drags rocks and hulks no bigger than its
  `most`, then live pickups, and takes one within its `bite` into `ai.hoard` while the hoard is under its **`hold`**
  (a capacity the design didn't name: the scavenger's is **6**; full, it drags and takes no more drops). Both default
  to no limit, so the Ironmaw is unchanged but for taking drops (its spec gains the rule). Any ship whose well has a
  `drift` gets a hoard (`createAiState`).
- **The return** (`spillHoard`): in `destroy`, whoever destroyed it, the hoard goes back out through `addPickup` on a
  fixed golden-angle spiral at the ship's radius (no RNG, so nothing else's draws move), kicked out at 6 plus a share
  of its velocity, each with a fresh `DROP_LIFE`; then the hoard is emptied. A despawn (`raze`, a skipped boss) empties
  the hoard first and returns nothing. *(My call)* What a hoard holds keeps its slot in the pickup pool (12): a new drop
  needs a slot that is free and not kept for a hoard, so the field's drops and the hoards' never outnumber the pool,
  every spill has room, and a hoard with no `hold` (the Ironmaw's) takes no more than the pool can give back.
  *(Backlog cleanup: first built under any drop's room rule, which lost a spill into a full pool.)*
- **Hunting:** it flies to the nearest live drop (while its hoard has room) or hulk no bigger than its `most`, within
  600; with none, it holds 250 off the player. It spits only when it sees the player in its spit's reach and cone, its
  clock (`ai.spew`, 4 s) running only then.
- **Its wave share is 0.04 from minelayers and frigates** (sector 6's row). The curve's 6 to 7 step is now **7.94%**
  (from about 7.2%), inside the 8% band but close: PR 3's share must come from a row where it costs less.
- **Look:** a grille or a scoop on a squat hull, the maw a heated disc; it swells up to 15% with its hoard and its maw
  glows hotter for what it has chewed (`hoardSwell`, `mawHeat`). *(Backlog cleanup: first built with no wind-up, so
  its edge arrow never warned.)* Its spit has a tell: `spew.tell` (0.8 s), the last of its spit clock, in which its maw
  flares (`mawHeat`) and its edge arrow warns (`spitTell`). Out of the player's sight or its cone, its clock holds no
  lower than the tell (the pulse clock's rule), so a tell always leads to a spit and a spit always comes a whole tell
  after its tell starts: a player coming back into its cone waits at least 0.8 s for the spit, where they once might
  wait none.
- **Encounters:** in Machines after the pulse drone; its show stages chips past it to hunt. Debug key `Shift+.`.
- **The harness** (`tests/scavengerfight.test.js`, sector 6, 60 s a fight, six seeds, a chip falling every 5 s between
  the pilot and it, per fight):

  | Pilot | Chips | Taken | Gathered | Spilled | Held | Spits | Hits | Hull lost | Down |
  |---|---|---|---|---|---|---|---|---|---|
  | idle | 12.0 | 6.0 | 0.0 | 0.0 | 6.0 | 11.5 | 4.7 | 36.4 | never |
  | racer | 12.0 | 1.0 | 11.0 | 0.0 | 1.0 | 12.2 | 33.0 | 257.4 | never |
  | hunter | 12.0 | 1.0 | 12.0 | 1.0 | 0.0 | 0.0 | 0.0 | 0.0 | 5.1 s |
  | close | 12.0 | 5.8 | 4.3 | 0.0 | 5.8 | 14.0 | 9.5 | 74.1 | never |

  Left alone it fills its hoard (6) and the pilot gathers nothing; the rest fade. A racer beats it to most chips but
  flies into its nose and loses the most hull (each bolt 6 at sector 6's ×1.3). Guns bring it down in about 5 s, and
  then every chip that fell is gathered, never one more (a double spill fails that band: 78 of 72).
- **From the review:** `sim.wells` is gathered as the step starts, so a carrier killed before the intakes step (by a
  flare, a nova) dragged its own spill back into a dead hoard and lost it. An intake whose carrier is dead now drags
  and takes nothing (a flare-kill test).

## Built: PR 3, the buzzsaw

Built as designed above, with these changes and facts:

- **Part hosting, at its root:** `addEnemy` mounts a ship's parts as it spawns (`mountParts`) for any plan with
  `mounts` (or a body), the boss's included; `spawnBoss` no longer mounts them, it only prices them. `turnParts` runs
  for every ship with `parts`, a host's parts go down with it unscored (`destroy`, for any host), and `phaseOf` is
  total: a host with no phases reads `{ fire: 1 }`, a boss role spawned plain its first phase. A test hosts a saw on
  a gunboat (turning, `contact` once a rest, relaying, stopping when stunned, going down with it); another pins the
  Ironmaw's two saws' spins and poses after 6 s, unchanged. *(Side effect)* A boss now draws its parts' AI before its
  fighters' look, so a given seed's boss fight draws differently; the distress traces were re-pinned for it.
- **Its own part role, `buzzblade`,** on the saw ring's shared base (`SAW_RING`: armoured, unbreakable, relay half,
  untargeted) and the saw's look (`sawDesign`, ripper or grinder), because `contact` is per role and the Ironmaw's saw
  keeps its 25 a second. The buzzblade spins **12** a second and grinds 6 a touch every 0.3 s, shoving 20.
- **Its behaviour, as built** (each change found by flying it):
  - Its circle closes from the moment it first comes onto it (or inside it), whether it keeps up or not. Closing
    only while on it, a buzzsaw chasing a player flying a wide circle settled 181 off a 109 circle and never came in.
  - It turns in on its **course**, not its nose (`onCourse`: the nose aimed as far past them as its velocity is short
    of them). Nose-first, its momentum carried it past even a still player, 12 off, every time.
  - Its tell: as its course comes within 15° it **revs for 0.5 s** (a `sawRev` event and the lock tone, its saw and
    eye blazing, its edge arrow warning: `sawRevs`), easing off, then dashes at full boost. Its saw meeting the player
    from its rev on is a **bite**: it takes their velocity (the world's `bite` act) and **grinds** up to 1.5 s, its
    nose on them, while they stay within 12. A missed dash ends 40 past them or after 2.5 s; then it swings out.
    The bite is the spec's "touch the saw and it grinds you for as long as you stay on it": dashing through, its
    saw met a player for one touch a pass, and its contact's short rest never came into play. Its shoves can still
    throw a cruising player off early (some grinds the review flew ended in under half a second).
  - Stunned, it breaks off and swings out, and its saw stops (the part's rule).
- **It differs from the rammer:** a rammer is light (25 hull), runs straight at its quarry and dies in its blast; a
  buzzsaw is armoured (60), hunts only the player, circles, comes again and again, and hurts by touch.
- **Its wave share is 0.04 from rammers and minelayers** (sector 6's row, after the scavenger's), at most two a
  wave. Every row tried left the curve's 6 to 7 step between 7.87% and 8.5% (the step comes from the hull growth past
  sector 6, and the sampled waves move it by tenths of a percent either way); this one gives **7.87%**, under the
  scavenger's 7.94%, but by less than that noise: the band's margin is in the backlog. The threat model counts a whole grind (5 touches) each circling in, tell and dash
  (`THREAT.buzzsaw`, about 2.1 a second before the damage scale); the harness's cruising pilot takes about 1.4.
- **Encounters:** last in Machines, its saw listed as its part; its variants are each hull with each saw
  (`hostCombos`, generalised from the bosses' to any host); its show's act is its rev or its touch. `Shift+/` spawns
  one; the pause screen's debug list now names all three machines' keys.
- **The harness** (`tests/buzzsawfight.test.js`, sector 6, 60 s a fight, six seeds, per fight):

  | Pilot | Revs | Dashes | Bites | Touches | Taken | Down |
  |---|---|---|---|---|---|---|
  | still | 8.0 | 2.7 | 8.0 | 26.2 | 204.1 | never |
  | cruise | 4.7 | 4.7 | 4.5 | 13.8 | 107.9 | never |
  | boost | 4.5 | 4.3 | 0.0 | 0.0 | 0.0 | never |
  | gunner | 1.2 | 0.7 | 1.0 | 3.3 | 26.0 | 10.5 s |

  It comes about every 12 s. A pilot that never reacts is bitten on nearly every pass, about three touches a bite
  (each 7.8 at sector 6's ×1.3); a still one is bitten as it revs. Boost on its tell and it never touches you. Guns
  bring it down in about 10 s, after one bite.
