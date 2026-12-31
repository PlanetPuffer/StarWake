# The rogues' own cruiser: the sheath

The owner asked for "something like a pirate ship, but for space", never one that looks like a ship of the sea, and picked H, the sheath, on
30 December 2026. Design: `docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md`. The designs not chosen (A to G and K) are on the
branch `rogue-cruiser`.

- `seen.jpg`: H as it was picked, a rough model.
- `built.js`, `built.jpg`: the finished one, by the game's own renderer: `npm run round -- docs/mockups/rogue-cruiser/built.js <out>`
  (`ROWS=0,3`: those rows alone). Its plan is `src/gen/roguecruiserplan.js`, its drawing `src/gen/shipkit/roguecruiser.js`, its picture
  `src/render/roguecruiser.js`.
- how it flies is the game's own, `src/sim/roguecruiserflight.js`, plain maths, seeded; `npm run t -- tests/roguecruiserflight.test.js`.
- `flown.js`: the finished model stood by that flight, for its clip: `npm run film -- rogue-cruiser <out> --sound --mb 12`, its flying and every
  attack, 60 s (`scripts/film/scenes/rogue-cruiser.mjs`).

What changed between the rough model and the finished one, and why: spec, section 14.
