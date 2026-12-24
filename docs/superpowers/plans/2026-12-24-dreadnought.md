# The Dreadnought: its hull and its fight

PRs 1, 4 and 5 of `docs/superpowers/specs/2026-12-24-warship-bosses-design.md`, in one PR, with the breaking of PR 6 as far as this ship needs it.
PR 1 (#408) is merged in as it stands.

1. **The design**, `src/gen/warships/dreadnought.js`: the mockup's drawing as a warship of the Arsenal's kind, one frozen design a form. It says where every
   part stands, and both the sim and the picture read it there. Its guns, slabs, racks, turrets and core are fittings in the order of the sim's mounts.
   `parts.js` beside it plans the parts the sim fires with and hits. Tests: `warships`, `dreadnoughthull`.
2. **The renderer**: a shape is made in slices; a fitting that comes off can be thrown as a piece; a hull is cut where it will break. No new program.
   Tests: `warships`.
3. **The sim's hull**: `planShip` plans the design for the form; `BOSS_FORMS` gets three forms; roles `slab`, `rack`, `core`; the prow's boxes go at 30%;
   the course; side-on; the place it arrives. Tests: `dreadnought`, `partsfit`, `bossparts`, `bossstages`, `bosscourse`, `bossspot`.
4. **The view**: `src/render/warshipview.js` stands the warship in for the boss's mesh, reads its parts, throws its slabs and prow, breaks it in three.
5. **The fight**, `src/sim/dreadnought.js`: the rolling broadside, the racks' missiles, the beam last, the weak point. Tests: `broadside`, `dreadnought`,
   `dreadnoughtfight`, `bosstime`, `curve`.
6. **Words**: the bar's stage words, `BROADSIDE`, the Encounters entry, sounds.
7. **Away with the old**: today's Dreadnought designs, its battery, the mockup's Dreadnought.
8. Measure, take pictures, review, PR.
