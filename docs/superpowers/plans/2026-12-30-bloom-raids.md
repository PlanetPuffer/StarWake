# Bloom raids, PR 3: its own flyers, the raid in space, both tuned

Spec: `../specs/2026-12-29-bloom-attack-design.md`, row 3 of section 12. Behind debug keys: no player meets it.

1. **What the base does to it, by weight.** A soldier's armour and a pod's are numbers of their own today (`BELL_ARMOUR.gun` 0.002,
   a tenth of a navy's; `POD_ARMOUR.gun` 0.16, eight times it), so the whole raid is decided in the four seconds a pod drills.
   A soldier's comes from a navy's instead (`BASE_FIRE`, `SPOTTED_FIRE`, `SHIP_ON_FORCE`) by its weight: a dozen are all that one dropship lands, its squad and the ship. Test: each
   defence alone against twelve soldiers and against what they stand for.
2. **A dome's strain** is the hull a pod of its kind has left, without what its sector makes it stouter by. Test: a whole pod breaks no
   whole dome of the full base, at any sector.
3. **Held by tests**: the stouter hulls (or none), a pack's uneven room, no group sent at an outpost.
4. **Flyers over the ground** (`baseroster.js`, `groundfliers.js`): skimmers by the shoal, leech, needlefin, barbshell, veilwing,
   striker, gunner, shutter from their sectors; one striker or gunner a wave at the base's guns and buildings; no escorts.
   A lot that cannot come is a shoal, never a navy's darts.
5. **The raid in space** (`basespace.js`, `spacepods.js`): the same six pods on lanes of 26 s; every second one through breaks one
   thing, none of the tower. Raiders: its list, with its fused navy ships. Drawn by `render/bloomarmy.js`. Tab+Insert.
6. **Tuned** beside a navy's raid (`basefight.mjs`), space beside space, after the review. Levers: when flyers come, `BELL_FIRE`, hulls.
7. Proof for the rest: `simtrace.mjs` against main; `baseperf`; a frame with 25 soldiers and eight flyers under 12 ms.
