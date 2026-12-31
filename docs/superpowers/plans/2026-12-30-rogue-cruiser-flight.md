# Plan: the rogues' cruiser, PR 2, its flying in the sim

Spec: `docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md`, sections 2, 3, 5, 6, 12, 14 and 15. No guns. Debug key only.

1. `src/sim/roguecruiserflight.js`: the mockup's `flight.js` taken over whole, nothing made anew a step, and the mockup's copy gone (the
   clip flies this one). New in it: a run laid by the side of where its target will be, great hulls and bodies it goes round, a
   new mark, engines gone. `tests/roguecruiserflight.test.js`, with pilots that stay, fly on, weave, circle, come at it and boost.
2. `src/sim/roguecruiser.js`: the ship. A host of parts as the navies' cruisers are, its boxes stood anew as it opens
   (`standing`, the plan's), whom it goes for (`bossquarry.js`), what its parts take with them, how it breaks up.
   `tests/roguecruisersim.test.js`.
3. Wired into the world beside the other cruisers (`sim.cruisers`, `sim.waveCruiser`), with roles of its own for its parts.
4. Drawn: `src/render/cruiserfight.js` stands it; `src/render/roguecruiser.js` gets what comes off (a piece of its own mesh, from
   where it stood) and the break-up in three, by the same means.
5. The debug key, its sounds from what there is, the shot scenario, the spec's Built part.

**For PR 3** (its guns): ask `clear(gun, target, { act, parted, gone })` before any shot; `c.fly.state === 'glide'` is when they may
fire; `c.gone` holds the names of the parts that are off; an attack takes its mark from `markFor` itself, not from `c.mark`.

**Left** (1 to 3 are built and tested; `src/render/cruiser.js` stands the ship): step 4's pieces coming off and break-up, to be checked
on screen; step 5 (debug key, sounds, shot scenario, verify file, the spec's Built part for this PR); the change note, the review, the PR.
Open: a run's turning, giving way, reaches 0.63 a second against a wanted ceiling of 0.6 (`bears` is 0.62).
