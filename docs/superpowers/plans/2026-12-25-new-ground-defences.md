# New ground defences: plan

The spec is `docs/superpowers/specs/2026-12-25-new-ground-defences-design.md`; the drawings are `docs/mockups/ground-more`
(branch `ground-look`). Three PRs, one after another.

1. **Pop-up gun and flak battery.** The drawings into the ship kit (`shipkit/groundguns.js`), planned with their muzzles
   and hinge (`shipplan.js`); what they do in `sim/groundguns.js`, whom they go for by `bossquarry.js`; the swap at sites
   and in districts (`gen/sites.js` `standIn`) off a stream of its own; lights, rings, sounds, pages. The tools
   `sitefight.mjs` (before and after) and `groundfilm.mjs` (the film). Tests: `tests/newguns.test.js`, the swap in
   `tests/sites.test.js`.
2. **Rocket carrier and repair rig**, the same way (`shipkit/groundcrew.js`, `sim/groundcrew.js`): driving between stands,
   unguided rockets, mending; a rig's patients in its encounter show. Tests: `tests/groundcrew.test.js`.
3. **Smoke gun and its cloud**, the same way (`shipkit/smokegun.js`, `sim/groundguns.js`): the clouds in the sim, where a
   bomb may open one, the wind and whom they hide (`sim/smoke.js`), and the spark, the bomb and the cloud on screen
   (`render/smoke.js`). Tests: `tests/smokegun.test.js`, `tests/smokeview.test.js`.
