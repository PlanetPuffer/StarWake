# Boss offence PR 5: the ringfort's last phase, and boss damage past sector 6

Spec: `../specs/2026-12-08-boss-offence-design.md`, §4, §5 (boss damage), §6, §7 row 5.

1. `run.js`: `bossGrowth(s)`, a factor over `difficulty(s).damage` (0.04 a sector past 6 on the 1.3, to 1.8). One
   `damageScale(ship)` in `world.js`, read wherever a boss's hull or part takes the damage scale (rings carry it from
   their sender, zones from their carrier). `difficulty()` itself does not change. Test: `tests/bossdamage.test.js`.
2. The mines: `FORT_SOW` 9, `FORT_MINES` 18, `FORT_MINE` (size, trigger, blast, drag, creep) on the ordnance slot;
   the creep beside the fuse; they die with the fort. Tests: `tests/ringfort.test.js`.
3. §6's bands in the four fight harnesses (floors for the ringfort, the rise by sector and the ace's 15 for all four).
   Measure every boss at sectors 8 to 20, before and after.
4. Pictures (`npm run shot -- minefield --sheet`), records, fresh review, PR.
