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
