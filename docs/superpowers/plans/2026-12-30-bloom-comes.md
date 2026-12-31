# Plan: the Bloom comes for Cairn (`bloom-comes`, PR 6 of `2026-12-29-bloom-attack-design.md`)

Everything of the attack stands behind debug keys. This brings it into runs, tells it, and holds it to section 7.

1. **What brings it** (`src/sim/baseattack.js`): `angered` lets the Bloom be angry for a sector it holds, cleared, by whatever was in it; never a border,
   never a Bloom pilot. The front's push counts as none for it, in how often and in how large.
2. **Its card**: pods in place of dropships (6, 12, 18), the sides of the base the first wave falls on, as the fight itself will draw them.
3. **Told** (`routemodel.js`, `basemodel.js`, `messages.js`, `summarymodel.js`, the map's base mark): pods, sides, the outpost, the satellite; `MORE PODS`
   for its next wave; `overran` as the tower falls.
4. **Outposts**: half of its attacks with the ground in them send a raid at one, as a navy's; no pod.
5. **Codex and how to play**: the Crescent's page says what it does over Cairn (the pod and the soldier have none of their own: a page needs a show, and nothing stages them away from your base's ground); `docs/how-to-play.md`.
6. **Pace**: `tests/tools/basepace.mjs` before and after; skipping all under 15% of a run's earnings, or its anger counts one time in two.
7. **Bands**: `tests/bloomband*.test.js`, `by: 'bloom'` through a navy's tests, by `tests/sample.js`; measured first on GitHub.
8. Last: `simtrace` of the navies' attacks, `test:quick`, `show.test.js`, the spec's Built part, `changes/`, `docs/verify/`.

The last tuning waits for `garage-fights` and `bloom-bulwark` to be on main.
