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
