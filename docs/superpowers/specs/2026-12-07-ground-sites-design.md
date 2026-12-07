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
2. **Shields you can trace** (§4): power lines, matching colours, hit feedback, HUD and radar. Small to medium; can go
   in parallel with 3.
3. **Layouts** (§2): the six layouts and the alien nests, by biome.
4. **Moving targets** (§3): convoys, trains and the migrating brood.

Semver: minor each.

## Calls for the owner to check

- Targets 1.5–2× bigger with a hit area 1.15× their look.
- Which biomes get which layouts.
- Convoys from sector 5, about one surface in three; escaped vehicles pay nothing.
- The "SHIELDED · DESTROY ITS GENERATOR" hint, once a run.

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
