# Guards by stage (warship bosses design §4 and §12, PR 1)

- `src/sim/boss.js`: `BOSS_FORMS`, a boss's forms by sector (`from`, `hull`, `knee`, `free`, `parts`: each role's `stage`), for the
  Carrier and the Dreadnought alone; `bossForm`; the stage a host is in (its phase); `isShut`, a part whose stage has not come.
- `src/sim/stages.js`: `bossStats` (a role's numbers with its form's), `guarding` and `guardsNow(boss)`, the one answer to who guards.
  A boss without forms keeps its roles' `guard`.
- `damage.js`: a hull's armour, counted after the hardening. `world.js` gives it there for a boss with forms, before the shield for the rest.
- `world.js`: a shot on a shut part lands on the hull; a stage's guards share the 12%; what is left of a stage goes at its mark, tears
  nothing and pays.
- `ai.js`: a shut part does nothing and is no target. `targeting.js`, `hud.js`: `SHUT`.
- `tests/curvekit.js`: `bossSoak` reads the form at its sector.
- Tests first: `tests/bossstages.test.js`, `tests/damage.test.js`; then the Carrier's and the Dreadnought's own. `simtrace.mjs` for every other boss.
