# Rival flights PR 2: flights of 2 to 5, as a squad

Specs: rival flights §2, §3, §6, §8; squadron duel §3, §7 (build 2).

1. `src/sim/squad.js` (pure): leader, formation, focus on a mate, two on you, cover, pulling out, nerve. `tests/squad.test.js`.
2. `src/sim/seating.js`: the size table, the leader first, the forced flight taking the others with a score. `tests/flights.test.js`.
3. `src/sim/rivalsquad.js` (the glue: a view of the sim in, orders onto the ships); small edits in `world.js`, `wing.js`, `ai.js`: squad arrival, orders, jumping out, `RIVAL_ON_MATE`.
4. `sectormix.js` `MAX_FIELD_ROOM` + 5; HUD marks and `ON KITE`; the arrival callout; one hail from the leader.
5. Harness: the flight's ceiling in `tests/curvekit.js`, the war's pace with nerve, the perf case.
6. `tests/tools/flightfight.mjs` (fights, transcripts, meetings), shot scenario, docs.
