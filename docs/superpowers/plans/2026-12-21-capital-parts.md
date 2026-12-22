# Capital ships' parts visible, then parts scaled up (plan)

Spec: the roadmap's "Capital ships' parts visible" bullet; sizes and mounts in
`docs/superpowers/specs/2026-11-26-capital-ships-design.md`. Tier full. Two commits, the first able to ship alone.

1. **The look.** A `partColors` palette on each capital's plan (`gen/capitalplan.js`): body, accent, dark, glow, rim in
   its side's colours. `armParts` (world.js) gives it to the parts (their host's palette), so the existing rim code
   (`render/ships.js` materialsFor, `render/turrets.js`) lights them. The two gun roles get glowing muzzles and a crown
   light in their design (`gen/shipplan.js`), inside their reach so nothing is resized. The mounts drawn on a capital
   without parts wear the same paint. Scenarios `meridian` and `bastion` for `npm run shot`.
2. **The size.** Measure first: `tests/tools/partkill.mjs` (seconds to break each part from attack range with a steady
   but imperfect aim, by size and hull), `tests/curve*.test.js`, the battle tests. Then scale `ROLE_RADIUS` (and the
   shares) role by role; the mount sizes follow from the same numbers. Hull makes up a kill time that falls. A part
   whose hull breaks a band keeps its old size.
3. Tests: palette contrast, rim, tips; parts clear of each other, of the hull and of their own fire at every look.
4. Bench and perf before and after, docs, review (opus), full suite once, PR.
