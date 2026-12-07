# Ground sites, PR 1: readable targets

Spec: `docs/superpowers/specs/2026-12-07-ground-sites-design.md`, §1 only. Branch `ground-targets`.

## What changes

1. **Bigger required targets.** A surface's required ground targets (a site's targets, a district's target and its
   generator) are planned `TARGET_GROW` times their role's size: 1.6 on open ground, 2 in a city. Optional guards,
   pieces and cover stay as they are. Hull, shield and fire are untouched (ROLE_STATS).
   - `gen/shipplan.js` planShip/finishPlan take a `grow` share on the drawn radius (the same draw, so a grown plan's
     look matches its ungrown one's in all but size).
   - `sim/world.js` spawnGround takes `{ required, floor }`; addEnemy passes `grow` through.
2. **A fair hit area.** A required target's sim radius is `TARGET_HIT / HIT_SCALE` of its drawn one, so bolts land
   out to `TARGET_HIT` (1.15) of what is drawn. Every hit test, the broad phase and aim assist read `radius`, so they
   follow with no new plumbing.
3. **Site spacing.** `gen/sites.js` TARGET_GAP 40 → 52, so two grown hives still stand clear side by side.
4. **City targets up where you fly.** `gen/districts.js` plans each district a `stand` under its target, drawn from its
   own stream (`district stands`) so the districts themselves stand where they did: a roof (a slab block 40–60 high),
   a raised plaza (a wide low block 28–38 high) or a tower top (two tiers, 70–95 high), all inside the dome. The guards
   stand round it, clear of it. The generator's guard steps out to clear the grown generator. The sim stands it
   (`sim.stands`, its spheres solid as a building's, see gen/formations.js spheresOf) and the target on its top; the
   view draws it with the city's buildings (render/buildings.js).
5. **Beacons.** Each required ground target wears a soft glow on its top in the HUD's enemy colour (`--danger`,
   #ff5547), pulsing slowly (render/ships.js `beacon`, `beaconPulse`). Optional guards, pieces and cover do not.

## Tests first

- districts: every district has a stand of one of three kinds, under its dome, within its pad, its top 25–100 over the
  ground; guards clear of it; the districts stand where they did without stands (positions pinned for one seed).
- domes/objective: in a city run each district's target stands on its stand's top; the stand's spheres are solid.
- ground: a required target is planned TARGET_GROW its role's size (city 2, else 1.6) and hit out to TARGET_HIT of its
  drawn radius; an optional guard is not.
- sites: two of the biggest grown hives at TARGET_GAP stand clear.
- ships (render): a beacon sprite on a required target's top, none on an optional; beaconPulse slow and bounded.

## Harness

`tests/curvekit.js` has no surface model (no ground target is in it); the curve bands read ROLE_STATS, which do not
change. Re-run every curve file and the planet/surface tests; measure, with a scratch script, how the grown targets
change a scripted pilot's hit share at attack height, main against the branch, and record it in the Built section.
