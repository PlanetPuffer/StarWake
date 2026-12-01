# Fleet battle performance pass

Spec: `docs/superpowers/specs/2026-11-26-fleet-battles-design.md` §7 and "Built: PR 3" (the battle steps at about 1.75
times the prism's fight; `BATTLE_MARGIN` was loosened to 1). Goal: restore the 15% margin if it can be reached honestly,
and make the performance tests hold under a loaded full suite.

1. Profile a battle step (`node --cpu-prof` over `fleetBattle()`), and count the work per step (shipHit calls, AI
   picks, grid cells gathered). Record the breakdown.
2. A golden trace (state hashes through a battle, a raid, an exchange and the prism's fight, scratch only) taken
   before any change: each cut that should change nothing must leave it identical.
3. Cut, cheapest first, each exact (same decisions, same order):
   - bolts and ordnance against their foes: a capital's riding parts tested as one sphere round its host first
     (broad phase), the foe lists built once a step for both;
   - a bay's door/part state read before the per-part scan, the geometric tests first (landing's approach and
     boarding);
   - other per-step allocation and repeated scans the profile shows.
   Only if the exact cuts fall short: lower-rate steps where a decision cannot differ, then (last) the spec's means.
4. Tests: a counted work test for the battle (shipHit and solid tests a step, bounded by measured per-operation
   costs, as `tests/workkit.js` does for terrain), first seen failing against the unoptimised code; the wall-clock
   test kept as a coarse guard measured so load cannot skew it (or removed if the counted test covers it); the same
   for the capital raid test unless capital ships PR 4 has done it.
5. Docs: the spec's "Built: the performance pass", backlog lines removed, verify checklist line, numbers from
   `npm run bench` before and after.
