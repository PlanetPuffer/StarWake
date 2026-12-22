# The commander (fleet war build 3): plan

Spec: `docs/superpowers/specs/2026-12-21-fleet-war-design.md` §6, with §4's table, §8's unaided band, §10, §11. One PR.

1. **Measure first**: the step against the prism's, a profile of a full battle.
2. **`src/sim/commander.js`**, pure: a look a second (`viewOf`), kept until it is 10 s old (`watch`); §4's scores and the
   two tempers; the floor (bombers never to zero), the half, the room (`order`); when the last twelve go (`spends`); three
   parts of its capital broken by you in 30 s make the next interceptors a hunting group. Tests: a table of views.
3. **The reserve** in `fleetjobs.js`: groups without an order; repaired ships take an empty seat of their job (`rejoin`); a
   bay takes half its share of what is aboard (`loseShare`). `FLEET_ORDER` and `nextGroup` go.
4. **The world**: `stepLaunches` asks the commander twice a second while a group is due; `groupAway` says what left;
   `reservesOut` whose.
5. **News**: §6's four lines, one for a hunt; the one card says whose reserve, the other's is news.
6. **`fleetwar.mjs --launches`**: what each side sent and when; the bombers' time at zero.
7. **Balance**: 96 unaided battles; the three pilots reported, not tuned.
8. **The step**: savings that change nothing, proved by `simtrace.mjs`.
9. Docs, main merged, review, the full suite, the PR.
