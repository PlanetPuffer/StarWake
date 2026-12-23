# Hangar command PR 2: sending ships

Spec: `specs/2026-12-21-hangar-command-design.md` §3, §4, §9 item 2. Named pilots and the shuttle are PR 3.

1. `src/sim/bayorders.js`: the three orders, their refusals and counts, the lift-off queue, refunds, bought bombers'
   stay aboard, the extra ships a sector's answer adds. The world hands it hooks, as it does `aid.js`.
2. `world.js`: the hooks; the answer (field room, waves not yet begun); bought ships out of
   the fleet's cap; your commander counts them.
3. `wing.js`: `Cover the capital` (the station guard's rule, your capital its charge); bought ships leave capital parts;
   in a squadron sector they take the wing's pair turns, an Attack ship never waiting for your shot.
4. `landing.js` prices, `ui/bay.js` the Send out block, `main.js`, `messages.js`.
5. Tests first (`tests/bayorders.test.js`, the battle band in `tests/battleorders.test.js`), then the bands with bought
   places (`squadbands.js`), measurements (`tests/tools/fleetwar.mjs --buy`), shots, docs.
