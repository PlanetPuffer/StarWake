# The siege gun, walking and fighting: plan

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 1, build steps 1 and 2.

1. **Done: it walks.** Which planets, its beat, its gait in the sim, its solids and parts, its look, Tab+`, `npm run shot -- walker`.
2. **Left alone until you choose:** modes `work`, `fight`, `down`, `dead` in `walkerfight.js`; woken by a hit of yours or from 250 of its
   middle; back to work after 10 s with you 900 off and not hitting it, its damage kept. Its shot over the horizon every 20 s or so.
3. **Parts:** a knee down is `breakKnee` and pays; three open the core; until then `closedBy` in `targeting.js` answers `sealed` for the
   core, `hurt` in `world.js` takes nothing off it. Its fall. `destroy` hands a part of it to the walker before any wreck, score or drop.
4. **Attacks** that all three share (the stamp, the missiles over its back, the core's vents, turrets), then the siege gun's own two.
5. **No new groups** while it fights (`directSurface`), the pay by parts, one hull patch, the comms line, sounds, the field guide page.
6. **The look of the attacks** in `walkerview.js`: the red line, the lamps, the shutters, the hatches, the ring, the fire.
7. **Measured:** `tests/tools/walkerfight.mjs` and its test; the surfaces left alone against main, sector by sector; costs.
