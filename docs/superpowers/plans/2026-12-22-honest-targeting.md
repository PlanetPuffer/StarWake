# Honest targeting: plan

Spec: `docs/superpowers/specs/2026-12-22-honest-targeting-design.md`.

1. `tests/targeting.test.js`, seen failing.
2. `src/sim/targeting.js`: `closedBy`, `hurtable`, `facing`, `createTargeting` (sight, pick).
3. Hooks: `ai.js` (`markable`), `world.js` (create it, the pick, the swarm's filter), `wing.js` (`huntable`, facing
   weight), `battle.js` (bombers prefer a facing part), `work.js` (count the looks).
4. HUD: the closed bracket and its word (`ui/hud.js`, the template's style).
5. `tests/tools/picks.mjs` again, the looks per step, a shot scenario, the full suite, review.
