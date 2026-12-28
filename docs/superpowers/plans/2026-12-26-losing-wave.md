# Plan: a capital far behind calls an extra wave

Spec: `docs/superpowers/specs/2026-12-21-fleet-war-design.md` ("Built: the extra wave"). Tier: full.

1. **Measure the lead** through a battle for each pilot (`fleetwar --leads`, `--raw`), and take the mark at which strong pilots' rivals call and
   average and weak battles seldom do.
2. **The smallest wave** that can win one back, flown for the three pilots on both sides, before anything is shown. Parts alone cannot: at best the two
   broadsides are level again, and the lead stays. So its hits also go through to the hull bar.
3. **The dials** (`src/sim/extrawave.js`): the mark, how tough its ships are, how much goes through. Strong about 70%, the others where they were.
4. Tests: when it calls, once a side, both sides, room in the field, the bar's last point, whom its fighters go for, what the radio says.
5. The fleet bands, `improvedwins`, `capitalperf`, `fleetperf`, `shipshape`, `simtrace` outside battles; the pay a minute; the film; the docs.
