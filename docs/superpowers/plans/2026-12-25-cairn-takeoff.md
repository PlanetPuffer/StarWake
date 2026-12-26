# Cairn, PR 2: the take-off

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md` (§7). Full tier; no sector changes.

1. `sim/base.js`: the base in the save, as far as it goes yet (`starts`). `tests/base.test.js` first.
2. `sim/basesolids.js`: what the ship keeps clear of, out of the drawn triangles, in steps; `sim/takeoff.js`: the flight and its
   parts. `tests/takeoff.test.js` first: hands off, steered, the edge, the way round things, random flights, the same run after.
3. `render/base.js` and the page's start in steps: the title answers first, the base fades in; shaders compile without waiting.
4. `main.js`: the mode `takeoff`, in functions of its own: launch, space made after the lift, the sector in space, back to the hangar.
5. The jump's tunnel runs on until the sector is ready; the old launch beats go. Three sounds, in the catalogue.
6. Comms, the pause screen over the base, the HUD's figures hidden until there is a run.
7. `jumpframes --launch`, `jumpbreaks`, `gpuframe` (`basestreet`, `basedrop`), `pageready.mjs`, a `takeoff` scenario.
8. A fresh review, its confirmed findings fixed, the pull request.
