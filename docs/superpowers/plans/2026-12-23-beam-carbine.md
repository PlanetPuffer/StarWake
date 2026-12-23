# Beam carbine redesign: plan

Spec: `docs/superpowers/specs/2026-12-07-new-primaries-design.md` §5. Full tier, test-first.

1. Sim: `arsenal.js` numbers; `guns.js` `warmed` and a trigger-only `stepPrimary` (focus, `rampTarget` and
   `onTarget`/`target` deleted); the tick fires from the middle of the guns (`pivots.js` `gunCentre`);
   `projectiles.js` records where each tick stopped (`strikes`), for the view.
2. Harness: `curvekit.js` takes the warm-up as a wave-held ramp (the ship-held one deleted); measure the spec's
   numbers against every Compact band (`tests/tools/primaries.mjs beamcarbine --squad`), tune the gun where one fails.
3. View: `render/carbinebeam.js` (one ribbon and its two glows), the HUD warmth bar, the hum, Loadout rows, blurb.
4. Measure what it lands with scripted hands beside the pulse blasters; shot scenario `beam`; GPU scene; docs; review.
