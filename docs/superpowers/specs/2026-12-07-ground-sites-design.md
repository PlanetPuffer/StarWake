# Ground sites: readable targets, varied layouts, moving targets, and shields you can trace

Designed 2026-12-07 with the owner. Reworks the surface's sites (`src/gen/sites.js`, from
`2026-11-20-surface-detail-design.md` §C) and a city's districts (`src/gen/districts.js`, from the planets design), on
the descent of `2026-11-20-planet-descent-design.md`. **Approved by the owner on 2026-12-07** ("I like your ideas";
"Can we spec out moving targets? Nothing on countdown objectives yet"; and the shield linkage below).

Choices are marked *(Owner)* when the owner made them and *(My call)* when the designer did and the owner approved
them in outline. Numbers are the builder's unless given.

## Intent

The owner's words: "the ground defenses on planets feel very.. lacking? It is always a patch of flat ground, with some
things defending it, there is nothing spicing things up. Always a few destroyables inside one circle." And: "They also
feel very small, in a city, I have to stick very close to the ground to aim and shoot it." And: "a shield generator
isn't explicit enough to be linked to the shield, a new player wouldn't know to destroy that structure. Maybe have
some kind of linkage to show connection?"

What the code does today, which the owner is feeling: every site is a levelled circle (`PAD_RADIUS` 100, rim 45) with
at most three targets side by side across an open approach (`PER_SITE`, `TARGET_GAP` 40), a ring of pieces and walls
(`RING_IN`–`RING_OUT`, `WALL_RING` 95), and up to three guards (`MAX_GUARDS`). Three layouts (`LAYOUTS`: outpost, camp,
nest) differ only in their dressing. A city's districts are domes (`DOME_RADIUS` 150–250) each over one target, their
generator on a plaza 50–90 outside, with nothing that shows the two are joined but the Encounters tip.

## 1. Readable targets *(first; small)*

- **Bigger** *(Owner)*: required targets drawn and hit about **1.5–2×** their size today, most in cities, where they
  stand among buildings. The hit area a little larger than the look *(My call: about 1.15× the drawn size)*, so a shot
  that looks on target lands. Their numbers (hull, shield, fire) are unchanged.
- **In cities, up where you fly** *(Owner)*: a district's target stands on a **rooftop, a plaza or a tower top**,
  not at street level, so you can attack it from a normal height. The dome still covers it.
- **Marked** *(Owner)*: each required target wears a soft glow or a beacon light (a slow pulse in the HUD's enemy
  colour, on its top), so it stands out from scenery and props at a distance. Optional pieces and cover do not.
- The surface's harness model (the ground targets' share of a surface's fight) is re-measured; bands hold.

## 2. Different kinds of site *(the main change)*

Each surface draws its sites from **layouts** by biome *(Owner: picked the six)*, replacing "one circle". Each is
built on the terrain as it is where it can be (not one levelled pad), with the pads it needs:

| Layout | What it is | Where *(My call)* |
|---|---|---|
| **Fortified base** | Walls with a gate and bunkers, targets in a lopsided courtyard (today's outpost, not a ring) | Every biome but ocean and alien |
| **Ridge battery** | Guns strung along a ridgeline or cliff edge on small ledges, no single pad | Rocky, ice, desert |
| **Canyon run** | Targets along a canyon floor or a dry river bed; you fly down it to hit them | Rocky, desert, lava |
| **Spread outpost** | 4–6 small emplacements scattered across a wide area (300–600), linked by trenches, roads or pipes; you hunt them down | Every biome |
| **Shield network** | A dome over the main target, powered by 2–3 relays elsewhere; destroy the relays to drop it (see §4) | Rocky, ice, desert, city |
| **Island or shelf outposts** | Targets split across small islands, or rock shelves over lava | Ocean, lava |

- **Alien world**: its sites are **nests** in the same shapes (a nest along a ridge, nests strung through a gully,
  scattered nests linked by root-veins), with spitters and sacs as now (`GROUND_CREATURES`).
- **Cities** keep districts and domes, now with rooftop targets (§1) and linked generators (§4); a city may also hold a
  shield network of relays across rooftops.
- The required targets per surface (`roles`) are unchanged in count; a layout spreads them differently. Guards
  (`GUARD_FROM`, `MAX_GUARDS`) stand where each layout puts them (on the ridge, at the canyon mouth, beside an
  emplacement).
- The surface's objective, its skip rule and its bonus are unchanged.
- *(My call)* A surface never repeats a layout while another fits, so two sites on one planet differ.

## 3. Moving targets *(Owner: spec them; no countdown objectives yet)*

- **Convoys on the ground** *(My call)*: on some surfaces, a short column of **armoured trucks** (or a **train** on a
  rail in a city or a desert) drives along a road between two sites, toward **shelter** (a hangar, a tunnel mouth, a
  bunker door). It is one of the surface's required targets in place of a fixed one.
  - Each vehicle is a ground target with its own hull; one may carry a flak gun on its back, firing as a flak gun does.
  - They keep to their road or rail, slowing on slopes and bends; they never leave it.
  - A vehicle that reaches shelter is safe: it counts as **escaped**, and the surface's objective is then finished only
    by the targets left. Escaped vehicles pay nothing; the HUD says "CONVOY ESCAPED" once.
  - Its road is drawn on the ground (the city's streets, a dirt track, a rail), so you can see where it is going and
    cut it off.
- **Alien world**: a **migrating brood** (a slow line of crawling sacs) crossing to a new nest, in the same way.
- **Odds** *(My call)*: from sector 5, about one surface in three has a convoy, never two at once.
- The harness counts a convoy as the targets it replaces, with an escape share measured in the sim.
- *(Owner)* **Not in this spec:** countdown objectives (a rocket that launches if not stopped).

## 4. Shields you can trace *(Owner)*

A new player cannot tell which structure powers a shield. Make the link visible:

- **A power line** from each generator (and each relay, §2) to the dome it powers: a conduit along the ground (a cable
  trench, a pipe, a pylon line; a glowing root-vein on the alien world) with **energy pulses flowing toward the dome**,
  in the dome's colour. On a rooftop, it runs over the roofs and down.
- **The dome and its generator match**: the generator wears the dome's colour and pulses in time with the line; the
  dome shows a bright **socket** where the line meets it.
- **Hit feedback**: a shot on the generator makes its line flicker and the dome shimmer; a shot on the dome itself
  ripples it and sends a brief pulse **back along the line to its generator**, pointing the way.
- **When the generator dies**, its line goes dark from the generator outward to the dome, then the dome falls (or, with
  relays, dims a step per relay and falls with the last).
- **HUD** *(My call)*: the first time you hit a dome on a run, the message slot says "SHIELDED · DESTROY ITS
  GENERATOR", and the generator's marker blinks for a few seconds. The radar draws a faint line from each live
  generator to its dome.
- The same linkage applies wherever a shield is powered by something else: a city's districts, the shield network
  layout, and any shield generator guarding a site.
- **A shield can be knocked down for a while by heavy fire** *(Owner, 2026-12-07)*: enough damage dealt to the dome
  fast (a burst over a short window, not total damage over time) breaks it; it stays down a short time, then comes
  back online as long as its generator is still up, with a visible flicker as it charges so the player sees it
  returning. Destroying the generator still drops it for good. It applies to the same domes as the linkage above, and
  the first-hit HUD message teaches it too. The builder rules on the threshold and window (scaled by sector so it
  stays a real effort: a few seconds of a maxed primary's focused fire), how long it stays down, how it comes back,
  whether partial damage decays, and what the line and generator show while it is down (see Built: PR 2).

## Left to the builder

Every number not given; each layout's generation within its biome's terrain; how many sites of each layout; the
conduit's look per biome; the vehicles' models (from existing hulls and props where possible); the road and rail
generation; save and seed stability rulings (sites may move on every seed: say so, and re-pin the pinned route cards
and surface tests with reasons).

## The harness

Ground fights are measured (`tests/curvekit.js`'s surface model, `tests/surfacefight.test.js` and the planet
sector bands). Each PR re-measures; every band holds; never loosen one; stop and report if one cannot hold.

## PR order

1. **Readable targets** (§1): bigger targets with a fair hit area, rooftop targets in cities, beacons. Small.
2. **Shields you can trace** (§4): power lines, matching colours, hit feedback, HUD and radar, and breakable shields.
   Medium; can go in parallel with 3.
3. **Layouts** (§2): the six layouts and the alien nests, by biome.
4. **Moving targets** (§3): convoys, trains and the migrating brood.

Semver: minor each.

## Calls for the owner to check

- Targets 1.5–2× bigger with a hit area 1.15× their look.
- Which biomes get which layouts.
- Convoys from sector 5, about one surface in three; escaped vehicles pay nothing.
- Convoys as built (see Built: PR 4): a rocky world finds a road for only about a third of its rolls (one surface in
  nine), an ocean none *(Owner, 2026-12-08: accepted as it is)*; no perfect pilot lets one escape (it pressures a
  held-up pilot); bridge decks are not solid.
- **What an escape costs** *(Owner, 2026-12-08: "Escape cost more"; the amount is a ruling)*: each escaped vehicle
  takes `1 ÷ the surface's required targets at the start` of its bonus (SURFACE_BONUS × the sector), rounded, so a
  whole three-truck convoy on a six-target surface halves it; and a surface with any escape is not flawless.
- The "SHIELDED · DESTROY ITS GENERATOR / OR BREAK IT WITH HEAVY FIRE" hint, once a run.
- Breakable shields: a burst of 300 × the hull scaling, leaking 85 a second, down 10 s (see Built: PR 2).

## Built: PR 1, readable targets (§1)

Branch `ground-targets`. What was built, and every ruling:

- **Bigger.** A surface's required targets (a site's targets; a district's target and its generator) are planned
  `TARGET_GROW` times their role's size (`gen/sites.js`): **1.6 on open ground, 2 in a city**. Mean drawn radius over
  sector-9 sites (six biomes, seeds 1–3) 10.7 → 17.1; over sector-8 cities 10.0 → 19.9. Their hull, shield, fire and
  points are unchanged (ROLE_STATS, POINTS). *Ruling:* optional guards, pieces and cover keep their size, so a big
  target with a beacon reads as the one to hit. `planShip` takes a `grow` share on the drawn radius from the same
  draw, so a grown plan is its ungrown one scaled.
- **Hit area.** A required target's sim radius (what every hit test, the shot broad phase and aim assist read) is
  `TARGET_HIT / HIT_SCALE` of its drawn radius, so bolts land out to **1.15×** what is drawn (`sim/world.js`
  `TARGET_HIT`; every other ship is hit inside 0.9× as before). *Ruling:* "drawn size" is the plan's bounding radius.
- **Spacing.** `TARGET_GAP` 40 → 52, so two of the biggest grown hives stand clear side by side. *Ruling:* a site's
  centre keeps its 540 from the start (`SITE_START_CLEAR` now counts the centre, not the outermost target), so every
  site stands where it did on main; its outermost target may stand 12 nearer the start (488, from 500). A site's
  pieces and guards may land differently, its targets being wider apart.
- **Up where you fly** (`gen/districts.js`). Each district plans a **stand** under its target, from its own stream
  (`district stands`): a **roof** (a slab block 40–60 high, odds 0.4), a **raised plaza** (a wide low block 28–38
  high, 0.25) or a **tower top** (two tiers, 70–95 high, its top tier 22–26 round, 0.35). The sim stands it on the
  levelled ground (`sim.stands`, its spheres solid in the obstacle grid as a building's) and the target upright on its
  top (on a tower 2.5 down into its domed roof, so the target's base meets it); the view draws it with the city's
  buildings. The dome still covers it (its top stays well under the dome).
  The district's guards stand 15–55 past the stand's reach; the generator's guard steps out 35 → 42 to clear the
  grown generator. *Ruling:* the generator stays on its plaza at street level (§4 links it to its dome).
- **Marked.** Each required ground target wears a **beacon**: a soft additive glow over its drawn top, in the HUD's
  enemy colour (`--danger`, #ff5547, lifted 1.3 so its core stays red), pulsing from 0.35 to full every 1.8 s, 2.2× the target's radius across, drawn
  without fog so it shows through the haze (`render/ships.js`). *Ruling:* the HUD's own ground-target marker is amber
  (`--hull`); the spec's "enemy colour" was read as the enemy bracket's red, which is what sets a target apart from
  the amber HUD and the scenery. Optional guards, pieces and cover have none, nor does a ground target spawned
  outside a surface's plan (a debug or test spawn): the beacon, the growth and the hit area all go with `required`.
- **The harness.** `tests/curvekit.js` has no surface model (no ground target is in it, and the curve bands read
  ROLE_STATS, unchanged), so no band moved; every `tests/curve*.js` file passes. Measured instead with a scratch
  script: a pilot's bolts aimed with an 8-unit Gaussian error at each required target from 300–400 out and 60–200 up,
  domes down. Hit share on open ground 0.33–0.44 → 0.57–0.75, in cities 0.35–0.46 → 0.82–0.91: a surface's targets fall
  about 1.7× (open ground) to 2.3× (city) as fast for a pilot who misses some, and no faster for one who never misses.
- **Re-pinned.** `tests/wing.test.js` "with no wing, a surface's fliers pull up exactly as before" (rocky seed 3,
  sector 4): the sites stand where they did, but the grown targets fire from elsewhere and a site fits one more piece,
  so the groups drawn after differ (a gunboat, a sniper and a minelayer for the two frigates; the mimics unchanged).
  No other pin moved. Sites and districts stand where they did (pinned in `tests/sites.test.js` on six seeds whose
  sites stand near the start, and in `tests/districts.test.js`); a district's guards stand round its stand, so they
  move.
- Screenshots, main against the branch, from attack height: `docs/mockups/ground-targets/` (`before-open-ground`,
  `after-open-ground`, `after-open-ground-outpost`, `before-city`, `after-city`, `after-city-dome`).
- **Review** (a fresh opus reviewer on the whole diff). Fixed: sites moved on 25 of 540 plans (the start clearance
  grew with TARGET_REACH; now held, pinned); the stand test's title claimed a shot from above it did not take (now
  taken); a target on a tower sat on its domed roof's peak, its base's rim up to 2.9 over the roof (now seated 2.5 in);
  the beacon keyed on `objective`, so a bare `spawnGround` wore one without growing (now `required`, tested through
  `wearsBeacon`); a site test whose loop could not fail (dropped); the district pin the plan promised (added).
  Deferred to the backlog: effects sized by a required target's radius (its death blast, shield flash, burning puffs,
  breach ring, a hive's spore vent) sit about 28% out past its drawn hull; a target's wreck chunks fall through its
  stand to the street; a generator's guard, stepped out to 42, can stand within about 6 of a neighbouring dome's edge.

## Built: PR 2, shields you can trace, and breakable shields (§4)

Branch `ground-shields`. What was built, and every ruling:

- **Which domes.** The only shields powered by something else today are a city's districts' domes: a site's generator
  on open ground has its own shield and powers no dome. So the linkage and the breaking apply to the districts' domes;
  PR 3's relays and shield network add more sources to the same lines (see "For PR 3" below).
- **The dome's state** moved to `src/sim/domes.js` (pure; the world drives it): `createDome`, `strainDome`, `stepDome`,
  `powerLost`, `chargeOf`. A dome is `{ center, radius, generator, from, up, strain, breakAt, leak, down, lost, fall }`.
- **The power line** (`render/domes.js`). A conduit along the ground from the generator (`dome.from`) to a **socket**
  on the dome's edge, toward the generator: a dark casing 5.6 wide with a glowing core, cyan pulses (FLOW_SPACING 24
  apart at FLOW_SPEED 60) running toward the dome. *Ruling:* the generator stays at street level (PR 1's ruling), so
  the line runs on the street; the generator's plaza and the dome's own clearings already keep every building off it
  (checked over 320 lines, seeds 1–40, sectors 5 and 11, and pinned in `tests/domes.test.js`), so no new clearing was
  needed. Every line is **one merged ribbon** (one draw call, built once), its pulses, flicker, back pulse and dark
  front drawn in its shader from per-line uniforms written in place; the frame allocates nothing. It wears the
  surface's radial fog as the ground does.
- **Matching.** The dome, its line and its generator's core are one colour (`DOME_COLOR`, #5fd0ff); the generator's
  coils a deeper shade (#2f86ad). The generator's core beats as each pulse leaves it (the shader's pulse, mirrored in
  `flowPulse`), and the dome's socket brightens as each arrives.
- **Hit feedback.** A hit on the generator flickers its line (fading over a third of a second) and shimmers its dome. A
  hit of your side's on the dome (yours, a wingman's) ripples it (as before) and sends a bright pulse back along the
  line at 170 a second; the generator flashes as it arrives. Enemy fire, a kitted enemy's lance included, passes a dome
  both ways and never strains it (the lance used to stop at one: fixed). *Ruling:* one pulse home at a time, so steady fire sends a train of them, each
  reaching the generator, rather than restarting one that never arrives.
- **The generator dies.** *Ruling:* the sim, not only the view, waits: the dome stands **LINE_DRAIN, 0.6 s** while the
  line goes dark from the generator out to the dome, then falls (`domeDown`) and shrinks away as before. The HUD's
  "SHIELD DOME DOWN · ITS TARGET IS OPEN" follows its generator's target-down message as it did, but only while its
  target stands (`guarding` on the event): on the breaking route the target may already be down.
- **HUD.** The first time *your* fire (not a wingman's) meets a dome in a run, the message slot says
  "SHIELDED · DESTROY ITS GENERATOR / OR BREAK IT WITH HEAVY FIRE" on two lines for 4 s, and that dome's generator's
  marker (or its edge arrow off screen) blinks for 4 s (GENERATOR_BLINK; a new sector clears it). Breaking says
  "SHIELD DOME BROKEN · STRIKE BEFORE IT RETURNS", the return "SHIELD DOME BACK UP" (only while its target stands).
  "Once a run" is from launch: a page reloaded mid-run may say it once more.
- **Radar.** A faint line in the dome's colour from each live generator to the centre of its dome, under the blips and
  clipped at the rim; the generator's square is in the dome's colour.

**Breakable shields** *(the owner's decision of 2026-12-07)*. The rulings:

- **The threshold and window.** What of your side's fire stops at a standing dome (your bolts, ordnance and lance, the
  wing's and your capital's turrets'; whatever calls `stopAtDome`) adds its **raw damage** to the dome's strain; the
  strain **leaks away at DOME_LEAK, 85 a second**, and the dome breaks when it reaches **DOME_BREAK × the sector's hull
  scaling** (300 × 1.48 = 444 at sector 5, 534 at sector 9, 642 at sector 15). So it takes a burst: fire well over 85
  a second for a few seconds, a lance, or a missile volley. Fire under the leak never breaks it, however long it lasts.
  *Rulings:* the threshold scales with the enemies' hull, as a generator's toughness does, but the leak does not, so a
  maxed primary's time to break grows only as the hull does (a leak scaled with it too made sector 15 take 10 s);
  raw damage, not the weapon matchups (a dome is an emitter's field, not a ship's shield layer), so every maxed primary
  breaks it in about the same time (the matchups would leave kinetic guns at half rate, unable to beat the leak).
- **Whether partial damage decays:** yes, at the leak, from the moment it lands (no delay before it starts).
- **How long it stays down:** **DOME_DOWN, 10 s**; it comes back unstrained.
- **How it comes back:** over its last **DOME_CHARGE, 2.5 s** it flickers on, more and more of the time as it fills
  (`chargeShows`), at half to full brightness, then stands with a flash. *Ruling:* it never comes back onto the player
  or a wingman under it (your fire from inside a dome stops at once, so it would shut you in, harmless and useless):
  it waits, charged and flickering, until you are clear, then stands. An enemy flier under it then is pushed out, as
  any flier meeting a dome is. Your side's bolts and ordnance still under it as it stands go out with a puff (a mine
  left by the target would otherwise be lifted onto its skin).
- **The line and generator while it is down:** the line runs 2.2 times as fast and a little brighter, its energy
  gathering at the socket as the charge fills (the socket brightening with it); the generator's core beats brighter
  and faster with it. A dome broken when its generator dies drains its line and falls for good the same way.
- **What the dome shows as it strains:** it brightens by up to 1.2 times its glow and its climbing bands quicken
  toward the break; breaking, it flares and fades out in 0.5 s (`shatter`).
- **Measured** with `tests/tools/domeclear.mjs` (a pilot with perfect aim, held still 140 outside the dome, the fliers
  cleared away; medians over every district of seeds 1–3; seconds on the trigger, no flying between). `break` is
  hammering the target through the dome until it breaks, `through` that and the target (closing in under the open
  dome), `gen` the generator alone; `clear(gen)` the district by its generator (it, its line draining, the target),
  `clear(break)` by breaking (break, the target, then the generator, still required):

  | sector | loadout | break | through | gen | clear(gen) | clear(break) |
  |---|---|---|---|---|---|---|
  | 5 | pulse L1 | never | never | 7.7 | 11.1 | never |
  | 5 | pulse L3 | 10.0 | 11.2 | 4.8 | 7.2 | 17.1 |
  | 5 | pulse L5 | 4.5 | 5.3 | 3.3 | 5.3 | 8.7 |
  | 5 | scatter L5 | 3.4 | 4.6 | 3.3 | 5.0 | 8.0 |
  | 5 | rail L5 | 4.1 | 5.1 | 3.6 | 5.4 | 9.6 |
  | 9 | pulse L1 | never | never | 9.2 | 13.0 | never |
  | 9 | pulse L3 | 12.0 | 13.5 | 5.8 | 8.4 | 19.8 |
  | 9 | pulse L5 | 5.3 | 6.3 | 4.0 | 6.2 | 10.5 |
  | 9 | scatter L5 | 4.0 | 5.3 | 4.0 | 6.0 | 9.6 |
  | 9 | rail L5 | 5.1 | 6.6 | 4.6 | 6.4 | 11.6 |
  | 15 | pulse L1 | never | never | 11.0 | 15.9 | never |
  | 15 | pulse L3 | 14.4 | 16.2 | 6.9 | 10.2 | 23.6 |
  | 15 | pulse L5 | 6.3 | 7.4 | 4.8 | 7.3 | 12.6 |
  | 15 | scatter L5 | 5.0 | 6.6 | 5.0 | 7.3 | 12.0 |
  | 15 | rail L5 | 6.1 | 7.6 | 5.6 | 7.9 | 14.1 |

  A maxed primary breaks a dome in 3.4–6.3 s, about 1.0–1.3 times what its generator takes; a level-3 one in 10–14 s;
  a level-1 one never. Breaking never clears a district faster: its generator is still a required target, so the
  generator stays the quick way through and breaking is the way in for a pilot who has not found it (or wants the
  target first). The ship's own gun upgrades (up to +16% damage) shorten every column.
- **The harness.** `tests/curvekit.js` has no surface model and the domes are not in it, so no band moved; every
  `tests/curve*.js` file passes.
- **Determinism.** The strain, the break and the return are stepped in the sim (`stepDomes`, after the shots), with
  no randomness; the view's flicker is its own clock's.

**For PR 3** (relays, the shield network): a dome has one source today (`generator`, standing at `from`). The lines
and radar links are drawn per dome from its source; a dome with relays should carry a list of sources, each with its
line, socket and radar link (the view's and radar's pools hold 16), dimming a step per lost source (`look.x` per line,
the dome's `uGlow`) and falling with the last.

Screenshots from the browser at sector 9 (city, four domes): `docs/mockups/ground-shields/` (`line`, the line and its
pulses; `first-hit-strain`, the first-hit message over a dome near breaking and a pulse going home; `charging-back`, a
broken dome flickering back, its charge at the socket; `line-dark`, a dead generator's dark line, the dome gone;
`generator`, a generator in the dome's colour, its line leaving it).

## Built: PR 3, the six layouts (§2)

PR #230, branch `site-layouts`. What was built, and every ruling:

- **Layouts by biome** (`gen/sites.js` `LAYOUTS`, `layoutsOf`). Fortified base: rocky, ice, desert, lava. Ridge
  battery: rocky, ice, desert, alien. Canyon run: rocky, desert, lava, alien. Spread outpost: rocky, ice, desert, lava,
  ocean, alien. Shield network: rocky, ice, desert (and a city's districts, below). Island or shelf outposts: ocean,
  lava. *Rulings:* the alien world draws the ridge, canyon and spread shapes as nests (no walls, no domes: a nest has
  no masonry and no generators); lava is listed for canyon runs but never gets one, since its lava fills every low
  (checked over 20 seeds), so a lava surface draws a base, a spread outpost and shelves. Each surface shuffles its
  layouts from its own stream (`sites`) and takes them in turn, a used one only when no unused one fits, and an
  **old open circle** (`camp`, a courtyard with no walls: today's camp, a nest round a hive) only when none fits at
  all. Each layout searches the whole field (every courtyard spot a base or a network could take, every ridge or canyon
  cell) before the surface repeats one or stands a camp. Over seeds 1–20 at sector 9, layouts by biome: rocky base 13,
  network 17, spread 11, ridge 10, canyon 9; ice base 17, network 17, ridge 13, spread 13; desert base 13, network 17,
  spread 14, ridge 12, canyon 4; lava base, islands, spread 20 each; ocean spread 32, islands 22, camp 6 (an ocean has
  two layouts, so its third site repeats one, or where neither has room stands a camp on a shore); alien canyon,
  ridge, spread 20 each. No surface off the ocean repeated a layout. Planning takes about 26 ms a surface.
  Where a first plan finds room for too
  few sites, the next turns the layouts' order on (`sites 1`, `sites 2`…), so no surface lost a target to the new
  layouts (checked against main's planner over the same seeds).
- **Built on the ground as it is.** A site is `{ kind, nest, x, z, approach, pads, clear, targets, pieces, guards,
  links, dome }`. Only a base, a network and a camp level a courtyard (PAD_RADIUS 100, rim 45); every other layout
  levels a small pad under each thing that stands (a target's 28, a guard's 18, a piece group's 22, a relay's 24,
  rims 12–14), the targets' pads last so they are flat over any rim near them. `site.clear` (the pads with their rims,
  the dome, the links' and relay lines' chains) is what the landmarks, ruins, props and mimics keep out of, in place of
  the old one circle (landmarks and ruins keep SITE_GAP 55 past it).
  - *Fortified base:* a courtyard whose approach is the way the ground falls; walls round an irregular outline
    (corners 94–112 out), a gate where the approach crosses it, two bunkers flanking the gate inside, the targets off
    centre (6–14 toward one side), the pieces round them in a ring clear of the gate. Its guards stand outside, by the
    gate and round its sides.
  - *Ridge battery:* a ridge (15 over both sides 60 out) or a cliff's edge (40 over one, the other within 10), walked
    in 56 steps along it; targets on every second ledge, guards and pieces on the rest and just behind. Ledges may be
    cut in up to 70 of relief.
  - *Canyon run:* a floor 15 under both sides, walked in 35 steps along it; targets three steps apart, guards at its
    mouths, pieces on the rims.
  - *Spread outpost:* 4–6 emplacements 100 apart spanning 300–600 on gentle ground, the targets on some, pieces on the
    rest (an emplacement a site was dealt no target for keeps pieces), joined by a spanning tree of **links**: cable trenches
    (rocky, ice), a track (desert), pipes (lava, ocean), glowing **root-veins** on the alien world (`render/sites.js`,
    one merged mesh a surface).
  - *Shield network:* a courtyard under a dome (NETWORK_DOME 135) powered by 2–3 **relays** 120–230 past its edge on
    pads of their own. Relays are shield generators, **optional** (not in the objective, no target count changes) but
    **marked on the HUD** (`e.relay`, after the required targets' markers) while their dome stands over a target still
    standing. Guards stand beside the relays first, then round the dome 30 past its edge, never under it (where your
    fire could not reach them while they fire out); a network with no room for a guard goes without it.
  - *Island or shelf outposts:* targets on small islands or lava shelves (dry ground with liquid at two of eight points
    80 out), within 380 of each other; guards may stand out on a pad over the shallows.
  - *Nests* (alien world, or round a hive anywhere): the same shapes dressed by `NEST`: tanks become spore pods,
    masts, bunkers and silos bone spires, walls none.
- **Targets open.** *Ruling:* a lane, not a wedge: nothing of a target's site stands within APPROACH_LANE 24 of its
  `approach` out to APPROACH_REACH 130, and a shot along it from 25 over the ground reaches it (tested on the levelled
  terrain); a courtyard's ring keeps clear of its gate (APPROACH_HALF 35°) as before. Every target can be shot from
  above (nothing stands over it).
- **Counts unchanged.** Roles dealt as before (2 sites for up to 4, else 3, at most 3 a site); guards by sector (flak
  from 4, two from 9; the extras from their own stream, `guards i`, so they never displace the rest). Past a layout's
  own guard spots, guards stand GUARD_NEAR 64 behind a target.
- **A city's shield network** (`gen/districts.js`). From sector 7 (NETWORK_FROM), half the cities (NETWORK_ODDS) make
  one district a network: its generator joined by 1–2 relays on rooftops 60–140 out from the dome, from the district's
  own stream (`district relays`), so the districts themselves stand where they did (pinned). The relays stand on a
  rooftop stand; their line runs over the roof to its edge, down its side and along the street to the dome. The
  generator stays required; the relays are optional.
- **Domes carry a list of sources** (`sim/domes.js`): `sources: [{ id, from, roof, lost, fall }]` and `targets` (the
  ids of what they cover). `powerLost(dome, id)` drains that source's own line; the dome falls (after LINE_DRAIN) only
  with the last, and comes back from a break while any source stands. Events carry `sources` (the live ids; `domeDown`
  all of them). The view (`render/domes.js`) draws a line and a socket per source (MAX_SOCKETS 3 a dome, the ribbon
  still one draw call, its pool 16 lines), dimming the dome a step per lost source, to 0.45 of its glow with one left (LOST_DIM); the
  radar draws a link per live source. A hit on the dome sends a pulse home along every live line. The first-hit hint
  names the relays when there are several: "SHIELDED · DESTROY ITS 3 RELAYS / OR BREAK IT WITH HEAVY FIRE", and blinks
  every source's marker.
- **Fixed on the way:** `main.js`'s `domeDown` case fell through into `objectiveDone` (a missing `break`), so a falling
  dome flashed the objective-complete message and chimed.
- **Determinism.** Every draw is seeded: the layouts' order and the candidate spots from the surface's `sites` stream
  (`sites n` for a turned order), each spot a layout tries from its own fork of it keyed by the spot (`spotRng`), so
  what a layout makes at a spot hangs on the ground there alone (an overlay far off leaves the sites exactly as they
  were: `tests/overlays.test.js`), the pieces from `site i`, the extra guards from `guards i`, a city's relays from
  `district relays`.
- **Measured** with `tests/tools/siteclear.mjs` (new): seeds 1–6 a biome, sectors 5 and 9; `tour` the flat distance from
  the start through every required target nearest first, `guards` the optional ground defences within 300 of a target,
  `trigger` the seconds on the trigger a pilot with perfect aim (pulse L3, invincible, the fliers cleared, held 60 out
  and 90 over each target in turn) takes, a target under a standing dome first by its dome's standing sources. Medians,
  main → this branch:

  | biome | sector | tour | guards | trigger |
  |---|---|---|---|---|
  | rocky | 5 / 9 | 4854 → 3723 / 4899 → 3729 | 6 → 6 / 9 → 9 | 15.3 → 25.1 / 20.5 → 32.0 |
  | ice | 5 / 9 | 3797 → 3749 / 3821 → 4386 | 6 → 6 / 9 → 9 | 15.4 → 29.6 / 20.5 → 37.5 |
  | desert | 5 / 9 | 3365 → 3236 / 3403 → 3322 | 6 → 6 / 9 → 10 | 15.4 → 29.7 / 20.6 → 37.5 |
  | lava | 5 / 9 | 4107 → 4525 / 4152 → 4536 | 6 → 6 / 9 → 9 | 15.4 → 15.4 / 20.6 → 20.5 |
  | ocean | 5 / 9 | 3173 → 3579 / 3199 → 3925 | 6 → 6 / 9 → 9 | 15.4 → 15.3 / 20.5 → 20.6 |
  | alien | 5 / 9 | 4323 → 3875 / 4373 → 3965 | 6 → 6 / 9 → 9 | 15.4 → 15.4 / 20.5 → 20.7 |
  | city | 5 / 9 | 4392 → 4392 / 5568 → 5568 | 6 → 6 / 7 → 7 | 18.9 → 18.9 / 30.4 → 41.4 |

  No target was blocked from over it on either. The flying a surface asks moves within about ±20% either way (the
  sites spread wider, a spread outpost over 300–600, but stand wherever their ground is; rocky's shorter, ocean's and
  ice's at sector 9 longer); the guards round the
  targets are as before. **What is clearly harder:** a shield network, by its relays: on rocky, ice and desert (where
  most surfaces have one) the relay hunt adds about 10–17 s of firing at a level-3 primary (two or three generators'
  hulls), and a city from sector 7 with a network about 11 s; breaking the dome instead costs what PR 2 measured
  (10–14 s at level 3, 3–6 s maxed). Nothing else is clearly harder or easier. The planet bands are not in the
  harness (`tests/curvekit.js` has no surface model), so no band moved.
- **Every required target killable** (the boss odds design's planet flow: a boss-less surface has no way out but its
  targets). Every target stands open to the sky and along its approach (planned so; `tests/sites.test.js` checks both
  on the levelled ground), a network's relays stand on open ground on pads of their own, a city's rooftop relays on
  their roofs, and every dome falls with the last of its sources. Pinned in the sim: on every biome, sectors 5 and 10,
  seeds 1–3, a bolt dropped from over each required target in turn kills it, any dome over it first dropped by a bolt
  on each of its sources; the objective then stands at none left. `siteclear.mjs` found none blocked either.
- **From the review** (fixed): each layout gave up after its first 120 places (a base or a network after its first
  courtyard), so a few surfaces repeated a layout or stood a camp where an unused one had room; a network's guards
  meant for outside its dome all fell back under it; the HUD's target markers (9) were too few for a city's 10
  required targets with relays, and relays took slots ahead of required targets (now 13, required ones first, a relay
  only while its dome stands over a target still standing); a scan marked relays twice; the first-hit hint called a
  city network's generator a relay ("DESTROY ITS GENERATOR AND 2 RELAYS" now); the Encounters' generator text said
  only cities have domes; `domeclear.mjs` measured a city network's district by its generator alone (now left out);
  the ruins tests measured SITE_GAP from a site's centre. And found by the suite: the city streets shader's plots
  (`PLOTS`) had no room for rooftop relays' pads, so a city with two relays and five districts would have thrown when
  its ground was drawn (now 2 × districts + 2 relays + the landmark).
- **Screenshots** (`npm run shot -- sites`, `-- network`, `-- citynetwork`, new scenarios; `--gpu` for these: software
  WebGL timed out on a surface): `docs/mockups/site-layouts/` (`base`, `canyon`, `spread`, `network`, `ridge-nest` (a
  desert ridge round a hive), `islands`, `alien-spread-nest`, `city-rooftop-relays`). The page's console was clean but
  for the tool's own blocked web fonts.

## Built: PR 4, moving targets (§3)

PR #237, branch `ground-sites-4`. What was built, and every ruling (no countdown objectives, as the owner said):

- **Odds** (`gen/convoys.js` `convoyKind`). From sector 5 (the sector's place on the curve, as every surface number),
  CONVOY_ODDS 1/3 of surfaces roll a convoy, from their own stream (`ground convoy`: the escort mission's is
  `convoy`), never two. *Rulings:* an **ocean** has none (its sites stand on islands; no road joins them). Where the
  roll comes up but **no road fits**, the surface keeps its fixed targets and has no convoy (the roll is not drawn
  again). Measured at sector 9, seeds 1–60, the share of rolls that found a road: ice, desert, lava and city about
  85–95%, the alien world about 70%, **rocky about one in three** (its mountains: the shelter's ground and road length
  reject most tries; turning the shelter and longer roads did not help). So a rocky world has a convoy about one surface
  in nine, the rest about one in four. The owner may want rocky's raised (see Calls for the owner).
- **Kinds.** Trucks (rocky, ice, lava, and a desert half the time), a **train** (a desert half the time, every city's),
  the alien world's **migrating brood** of crawling sacs. *Ruling:* the desert's rail lies on the same ground a track
  does (grade 0.3): its dunes leave no gentler line (a 0.2 grade found none over 20 seeds).
- **In place of fixed targets.** *Ruling:* the vehicles stand in for fixed required targets one for one, so the
  objective's count is unchanged: on open ground a column of **3** (CONVOY_VEHICLES) in place of the last three roles
  (the sites are planned with the rest, so on a convoy surface they stand differently: sites may move on any seed); in a
  city a train of **2 cars** (CITY_CARS) in place of one district (its target and its generator), the districts planned
  one fewer (`planDistricts`' new `count`, the first ones standing where they did).
- **Paint** *(Owner, 2026-12-08: "They are dark, maybe add some other dark colors to it that isnt black or grey")*:
  a column and its gun wear one paint (`palettes.js` `convoyPaint`, its own stream `convoy paint`), deep and dark but
  clearly a colour (saturation at least 0.5, lightness 0.2–0.3), with a light trim and warm-white lamps: the holder
  side's where it has one (the Compact's navy `#1d3a6e` with ivory, the Hegemony's oxblood `#5c1a20` with bronze),
  else rust `#7a3417`, bottle green `#184e2a`, deep teal `#125560` or plum `#54184e`. A brood keeps its flesh (its
  creature palettes, none near black). Materials are built once a vehicle as it spawns, as every ship's are (render/
  ships.js `materialsFor`); nothing a frame.
- **The vehicles** (roles `truck`, `railcar`, `crawler`; `sim/ai.js`, `gen/shipplan.js`): hull 180, no shield,
  armoured (the crawler a creature), 300 points each, sized 7–8.5 (rail car 8–9) and grown as every required target
  (1.6, 2 in a city), hit 1.15 times their look, a beacon on each. A truck is a hauler or a tanker; a rail car a box or
  a tank car; a crawler long or humped. The world drives them (their AI holds). **The flak gun** (a spitter on the alien
  world) rides the column's last vehicle on its `deck`: optional (not in the objective), paying as a flak gun when shot;
  it falls with its vehicle unscored, and goes into the shelter with it.
- **The road** (`openRoad`): an A* over a 40 grid inside 1800 each way, its nodes dry and 20 out of every site's
  clearing, every point 40 out of every dome; a step climbing no more than the kind's grade (trucks 0.4, train 0.3,
  brood 0.45) to its half step and on, costing more the steeper. It may start from any open node near the first site
  (the nearer the cheaper) and runs straight 40 into its shelter's door by the second; 600–2000 long, smoothed
  (Chaikin), points 5 apart. **Bridges** *(ruling)*: the grid crosses a canyon or crevasse on a straight bridge of 1–3
  steps (level within the grade, the surface 15 or more under it, costing 8 times its length so the road keeps to the
  ground where it can), and a narrower gap the grid missed (20 deep, up to 120 across) is bridged after; a road runs on
  bridges for at most 40% of it, never doubles back within 40 of itself, and climbs no more than twice its grade over
  any 20. Bridges may cross liquid (a lava channel). Ice roads cross many crevasses: about a third of an ice road is
  bridges. *Ruling:* a deck is drawn but not solid (a ship flies through it; the piers too).
- **A city's train** (`cityRail`): along the avenues' middles, 30 out of every district's clearing (40 from every
  dome), turning corners on curves 16 back, a turn costing 200 of avenue, to a terminal 20 past its last crossing.
  At street level: the city look's PR 1 lifts it onto its viaduct (`2026-12-07-city-look-design.md` §5).
- **The shelter** *(ruling)*: a **hangar** (32 wide, 52 long, 20 high; a dark door in a yellow frame) on a pad levelled
  under it, or on living ground a **burrow** (a mound with a dark mouth); solid (spheres in the obstacle grid). A
  vehicle is in it, **escaped**, 14 past the door.
- **The drive** (`sim/convoys.js`, pure): trucks 14 on the flat, the train 18, the brood 9; slower on a slope (top /
  (1 + 2.5 × grade)) and a bend (no more than 3 sideways), braking at 4 ahead of either, picking up at 3, **never under
  4**, so the lead always moves. Each keeps its gap behind the one ahead (trucks 12, crawlers 10); a train's cars are
  coupled 3 apart, and a car whose car ahead is down drives on free. The road's heights and the ground's normals along
  it are taken once, so a vehicle's pose looks at no ground in the frame. The column sets off as the surface starts.
- **Escape** (`world.js` `escape`): the vehicle is gone (`despawn`), pays nothing, and the objective is one fewer.
  *(Owner, 2026-12-08: "Escape cost more"; the amount is a ruling.)* Each escape also takes its share of the surface
  bonus, `escaped ÷ the surface's required targets at the start` (the objective's `total`), deducted at the one place
  the bonus is paid (`objectiveDone`: `deduction = round(SURFACE_BONUS × sector × escaped ÷ total)`, `bonus` the
  rest, both kept on `sim.objective` and sent with `objectiveDone`); and the sector is no longer flawless (the flag
  carries to the orbit leg). Sector 9, six targets: the bonus is 3,600, each escape costs 600, a whole three-truck
  convoy 1,800 (half). Each escape's cost as said is the step in that rounded share, so the costs said add up to what
  is taken (sector 7, six targets: 467, 466, 467 of 2,800). Said in the objective sectors' style: each escape "CONVOY ESCAPED · −600 BONUS" (the first;
  "BROOD ESCAPED" on the alien world; "ANOTHER ESCAPED" after), unless it was the last target, whose cost the
  objective's line says ("GROUND TARGETS DESTROYED · +1,800 · −1,800 ESCAPED"); a boss-less surface's clear line adds
  it as the escort's lost freighters do ("GROUND TARGETS DOWN · SECTOR CLEAR · +3,000 · −600"). An escape as the last
  target finishes the objective with its cost taken.
- **Every required target killable.** A road never leaves the arena, runs only on dry ground or a bridge, keeps out of
  every site and every dome, and a vehicle on it is under the open sky; it never stalls (MIN_SPEED), and one that is not
  shot reaches its shelter and leaves the objective, so a boss-less surface always ends. Pinned: `tests/convoys.test.js`
  plans every rolled surface of seeds 1–60 a biome (but the ocean) at sector 9 and checks every road (in the arena, dry
  or bridged, out of every site clearing and dome, from by one site to by another, never meeting itself, at most 40%
  bridges, a city's on its avenues) and that every layout that stood on those surfaces has a road by it; then drives
  each road's convoy (every limit at least MIN_SPEED, the lead never stops, the gaps hold, no vehicle jumps, every one
  in its shelter in time, the rest going on when one is down). `tests/convoysim.test.js` drops a bolt from over each
  vehicle as it drives, five seconds apart, on three convoys a biome, and every one dies; and an escape pays nothing,
  is said once, and the targets left finish the objective. `tests/sites.test.js`' killable pin covers convoy surfaces
  among its seeds too.
- **Placed with the rest.** The shelter's pad is levelled with the sites'; the landmark, ruins (`planRuins`' new
  `clear`), props, hazards and mimics keep off the road and the shelter (`convoy.clear`); `districtClear` moved to
  `gen/districts.js` to be shared.
- **On screen** (`render/convoy.js`): two meshes built once: the road (a track and its ruts in a colour standing out
  from each biome's ground; a rail's two rails; a glowing root-vein trail, unlit) and what stands (a rail's sleepers,
  each bridge's deck and piers, the shelter).
- **Determinism.** Streams `ground convoy`, `convoy road <kind>`, `convoy rail`, `convoy looks`; nothing else draws
  differently for a convoy. A same-seed replay test pins it. Re-pinned: none (the pinned seeds have no convoy; checked).
- **The harness.** `tests/curvekit.js` has no surface model, and a convoy counts as the targets it replaces, so no
  band moved. `tests/tools/siteclear.mjs` now flies between targets at 80 (time passing, so a convoy drives on) and
  measures convoys: on the first six convoy surfaces a biome (sectors 5 and 9), a pilot with perfect aim (pulse L3, the
  fliers cleared) taking the nearest target each time lets **none** escape, nor one taking the convoy first; the
  surface clears in a median 44–57 s (sector 5) and 51–101 s (sector 9, the city's the longest), and a convoy drives 600–2000 at 9–18. So the
  convoy escapes only from a pilot held up for a minute or more (by fliers, the relay hunt, a dome): it is a pressure,
  not a race a good pilot loses.
- **Per-frame cost.** A step with a convoy driving against the same surface with it held still: within the noise
  (0.22 against 0.20 ms on rocky, 0.13/0.11 desert, 0.12/0.13 city, 0.11/0.11 alien); nothing allocated in the step
  (its poses on module scratch). The view adds two static meshes.
- **Review** (a fresh Opus reviewer): fixed a train's rear car jumping forward 29 in a step when a middle car fell (now
  uncoupled, a test that no vehicle jumps); the roll's stream sharing the escort's `convoy` label; a test claiming no
  road point on liquid where bridges may cross it; a dead import; a crow-flies check before a road's search. Recorded
  here: rocky's low road rate, the bonus on an escape. Deferred to the backlog: the planner's cost on a surface with no
  road (up to about 0.4 s as the surface is made), and bridge decks planned on the ground before the pads level it.
- Screenshots (`npm run shot -- convoy --gpu --seed 7`, the new scenario): `docs/mockups/ground-sites-4/` (`ground-*` a desert's trucks, `city-*` a city's train, `alien-*` a brood: each `column` from behind, `road` from over it, `shelter` its hangar or burrow). The seed's surfaces had no bridge in view; bridges are unseen in a shot.

## Built: the ground radar readable, and the guards scaled with it

Branch `ground-guards-scale` (the roadmap's "The ground radar readable", from the owner's play on 2026-12-08; #221's
treatment, §1, given to the radar). What was built, and every ruling:

- **Guards grown.** A surface's guards as its plan stands them (a site's, a district's and a district generator's
  guard: flak guns or an alien world's spitters, batteries, radars, mine mortars, beam towers, point defence) stand
  `GUARD_GROW` times their role's size (`gen/sites.js`): **1.15 on open ground, 1.45 in a city**, from the same draws
  (`spawnGround`'s new `guard` flag). Hull, shield, fire and points unchanged. *Ruling:* "a little under the required
  targets so those stay the largest" read strictly: every guard stands under every required target. The biggest guard
  (a radar or a beam tower, 9.5) grown stays under the smallest target (a flak gun, battery, spitter, truck or
  crawler, 7, grown 1.6 or 2): 10.9 under 11.2 on open ground, 13.8 under 14 in a city. These are the largest factors
  that hold it. A first cut at 1.3 and 1.6 (a guard under the targets of its own role only) let a radar or a beam
  tower guard outgrow a required flak gun or battery on about one surface in eight (the review). The radar grows as
  the guards do: at the targets' factor it would outgrow those targets. Grown, it is about half a grown generator
  across (0.44 before) on open ground and in a city (0.35 before); what makes it readable is its beacon, its marker
  and its hit area.
- **Not grown.** A network's relays (generators, marked already), a convoy's flak gun (*ruling:* it rides its
  vehicle's roof, sized to it), and a ground ship spawned outside a surface's plan (a debug or test spawn, the
  Encounters tab's show) stand as before.
- **Placement unchanged.** Guards stand where they did (`GUARD_RADIUS`, a district's spacing and `GENERATOR_GUARD`
  untouched). Measured over seven biomes, sectors 6, 9 and 14, seeds 1–8 (about 1,475 guards): no grown guard's
  bounding circle overlaps another guard, a target or a site's piece; the nearest guard to guard went 26 → 23 on open
  ground and 59 → 52 in a city, guard to target 24 → 23 open and 5.8 → 1.6 in a city (a generator's guard by its
  grown generator), guard to piece 12.5 → 11.4.
- **The radar: hit area and the caller.** A grown guard whose role `calls` (the radar) is the surface's `caller`
  (`e.caller`), hit out to `TARGET_HIT` (1.15×) of its look as a required target is; the other guards keep the 0.9×
  every other ship has. It stays optional: not in the objective, its numbers unchanged.
- **Its beacon.** The radar wears the targets' beacon (same pulse, size and lift) in the HUD's ground-marker amber
  (`--hull`, #ffb24a; `CALLER_BEACON` in `render/ships.js`). *Ruling:* not the targets' red, which says "required";
  amber matches the HUD marker it shares with the targets and says "worth taking". `wearsBeacon` became
  `beaconColor(ship)` (the red, the amber or null), and `buildShipMesh`'s `beacon` takes the colour.
- **Its HUD mark.** The ground markers take the pool in `MARK_ORDER`: the targets, then the relays guarding one, then
  the radars (`groundMark(sim, e, kind)` in `ui/hud.js`), each an amber diamond with its distance and an edge arrow out
  of view; a radar's label reads `RADAR <distance>` (`radarText`). The pool holds `RADAR_MARKS` (6) more markers: the
  most radars any surface stood over sectors 4–30, every biome, seeds 1–12 (a city at sector 12). A radar takes any
  slot free, so more are marked as the targets fall; past the pool, the rest wait for one. A running scan leaves a
  radar to its marker (`scanMark`).
- **Kill times.** The pilot model of #221 (bolts aimed with an 8-unit Gaussian error; here analytic,
  1 − exp(−R²/2σ²) over each guard's hit radius, seven biomes, sectors 6, 9, 14, seeds 1–6). Hit share before → after,
  open ground: flak 0.32 → 0.40, battery 0.31 → 0.39, mortar 0.27 → 0.34, beam tower 0.38 → 0.47, point defence
  0.20 → 0.26, spitter 0.32 → 0.40, radar 0.39 → 0.65; city: flak 0.31 → 0.54, battery 0.33 → 0.56, mortar
  0.27 → 0.49, beam tower 0.39 → 0.64, point defence 0.20 → 0.38, radar 0.38 → 0.80. A guard falls about 1.25×
  (open ground) to 1.75× (city) as fast for a pilot who misses some, the radar about 1.7× to 2.1×; no faster for one
  who never misses.
- **The bands.** `tests/curvekit.js` has no surface model and ROLE_STATS is unchanged, so no curve band can move:
  every `tests/curve*.js` file (the squad bands in `tests/squadbands.js` with them) passes before and after, 919
  tests, their printed figures the same. `node tests/tools/siteclear.mjs`, main against the branch: every biome's
  targets, tour, guards and blocked the same (none blocked), the trigger seconds the same but lava 5 15.2 → 15.3 and
  city 5 18.7 → 18.8 (its clear 67 → 68 s); the convoys the same.
- **Shots.** `npm run shot -- radar` (new scenario; `--sector 12 --seed 1` finds a radar on both): the first standing
  radar on an open surface and in a city, close from 130 out and 80 up (HUD hidden), then from about 260 behind it at
  flying height with the HUD.
- **Review** (a fresh sonnet reviewer on the whole diff). Fixed: the guards' growth let a radar or beam tower guard
  outgrow the smallest required targets (now 1.15 and 1.45, tested on the role table and on 60 surfaces); the
  six-radar limit the docs described did not exist (the wording now says what the pool does); the HUD tests checked
  only constants and helpers (now a test draws the HUD: the order, the RADAR label, the slot a radar leaves, the edge
  arrow; each seen failing on a mutation); `relayGuarding` asked three times a relay a frame (now only on the relay
  pass); `caller` had no default on a ship (now declared beside `required`). The roadmap line waits for the PR number.
