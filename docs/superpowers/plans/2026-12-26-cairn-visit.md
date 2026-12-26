# Cairn, PR 4: the visit

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md` (§3, §6). Full tier; no sector changes.

1. `sim/visit.js`, `sim/run.js`, `ui/summarymodel.js`: the run's own base, what it pays there, its end and its line.
   `tests/visit.test.js` first.
2. `sim/landing.js`: the crossing, the glide and the hull's price taken out of `world.js` and the bay's own code, one copy for a
   capital's bay and the strip's end. `simtrace` with landings, clean against main.
3. `sim/takeoff.js`: the way in (`coming`, `rush`, `glide`, `down`). `tests/takeoff.test.js`.
4. The base on the warp map (`ui/routemodel.js`, `mapsymbols.js`, `warmap.js`, `route.js`), the build map with no dock round it
   (`ui/basemap.js`, `basevisit.js`).
5. `main.js`: `visit`, `behind`, the mode `docked`; the jump's part `visit`; the base made ready in steps in the tunnel.
6. `jumpframes --visit`, `jumpbreaks` (`PHASES=visit`), `gpuframe`, the `cairn-visit` scenario, the layout in wide letters.
7. A fresh review, its confirmed findings fixed, the pull request.
