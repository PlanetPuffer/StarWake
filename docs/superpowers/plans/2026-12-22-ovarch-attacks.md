# The ovarch's attacks (boss offence PR 4)

Spec: `specs/2026-12-08-boss-offence-design.md` §3, §5, §6.

- `src/sim/ovarch.js` (new): the burst's numbers, its arcs, its wall a step on, and the stream's damage across its sweep.
  State lives on the ovarch's `ai`, so a second ovarch has its own and a dead one's wall goes with it.
- `ai.js`: the burst's clock (phase `burst`: 14, 11, 9 s); one tell at a time; it holds still through the burst's tell.
  Phase 2 streams.
- `world.js`: the `burst` act, one line a step, the stream's damage.
- `render/burstwall.js` (new): the tell's shell (with its gaps) and the wall. `render/actors.js`: the swell, the veins,
  the jaw and sac easing shut.
- `ui/ovarchmarks.js` (new): the dim mark on a covered gland, "under its plate". Audio: the rising tone.
- Tests first: `tests/ovarchburst.test.js`; `tests/ovarchfight.test.js` gains §6's floors; the ace dodges the burst.
- Measure before and after: `tests/tools/fightsectors.mjs` (6, 10, 14), `tests/tools/bossfights.mjs ovarch --taken/--mortal` (8, 12).
