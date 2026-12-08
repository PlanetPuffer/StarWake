# Ground sites PR 4: moving targets (plan)

Spec: `docs/superpowers/specs/2026-12-07-ground-sites-design.md` §3. Branch `ground-sites-4`. Tier: full.

1. **Plan** (`src/gen/convoys.js`, pure): the odds (from sector 5, one surface in three, its own stream `convoy`), the
   kind by biome (trucks; a desert's train half the time; the alien world's brood; a city's train), and the route: on
   open ground an A* over a 40 grid of dry, gentle ground between two sites, out of every site's clearing and dome,
   ending at a shelter (a hangar, or a burrow on living ground) near the second site; in a city along the avenues,
   out of every district's clearing. `planConvoySites` / `planConvoyDistricts` give the sites or districts with the
   convoy's vehicles in place of as many fixed required targets (three; a city's train two cars for one district), and
   fall back to no convoy where no route fits. Tests first: odds, routes in bounds, dry, clear of domes and sites.
2. **Drive** (`src/sim/convoys.js`, pure): speed limits along the road from its slope and bends (braking ahead),
   vehicles keeping their gaps, never stopping; arrival at the shelter is an escape. Tests: never stall, every
   vehicle reaches the shelter in bounded time, gaps hold, over every planned route of many seeds.
3. **The sim** (`src/sim/world.js`): the vehicles as required ground targets posed on the road each step (before the
   shots), a flak gun (a spitter on living ground) riding the last; an escape counts the target off the objective,
   pays nothing, "CONVOY ESCAPED" once (`vehicleEscaped`). Roles `truck`, `railcar`, `crawler` (stats, designs,
   points, Encounters pages). Tests: a bolt from over each moving vehicle kills it on every biome's convoy; escapes
   finish the objective with the rest; the gun rides and falls with its vehicle.
4. **The view** (`src/render/convoy.js`): the road (a track, a rail, a root-vein, a city rail) as one merged ribbon,
   the shelter as one mesh; built once. HUD text. A shot scenario `convoy`.
5. **Measure**: `tests/tools/siteclear.mjs` flies between targets at cruise speed, so it reports the convoy's escape
   share; perf tests; the full suite; docs (spec Built, roadmap, verify checklist, changes fragment).
