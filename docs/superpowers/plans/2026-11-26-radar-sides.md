# Radar sides: implementation plan

Spec: `docs/superpowers/specs/2026-11-26-radar-sides-design.md`. One PR, test-first.

1. **The table.** `src/ui/sidemarks.js`: `SIDE_MARKS` (colour, CSS string, shape per mark), `MARK_ORDER`, `markKey(side,
   yours)`, `markOf(ship, sim)` (null for the boss, its parts and shards, and ground targets), `sidesPresent(sim)` (a
   bitmask over `MARK_ORDER`) and `legendRows(mask, yours)`. Tests in `tests/sidemarks.test.js`: each ship's mark for
   each player side (Compact, Hegemony, unaligned); the special cases; the legend as sides come and go (a raid, a
   death, a hidden ship and a scan, the wing, a dead player).
2. **The radar model.** `radarBlips` takes each ship's shape and colour from `markOf`; an elite's ring becomes a `ring`
   flag on its side's shape. Update `tests/radar.test.js` and the role tests that asserted "a dot in its glow".
3. **The radar drawing.** `radar.js`: the new shapes and the ring flag in its path table; a wrapper holding the disc and
   the legend; `update(blips, count, mask, yours)` redraws the legend only when the mask or your side changes. Tests in
   `tests/radardraw.test.js`.
4. **The HUD.** `hud.js`: the per-enemy edge arrows, scan rings and the target bracket take `markOf`'s colour (written
   only on change); CSS in `src/index.template.html` (`currentColor` for those, danger as an outline, the legend).
5. CHANGELOG (Changed), the spec's Built section, full suite, review, rebase, merge.
