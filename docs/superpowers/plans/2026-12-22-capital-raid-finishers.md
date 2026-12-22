# Capital raid PR 3: the two finishers

Spec: `../specs/2026-12-21-capital-raid-design.md` §4, §5, §7, §8.

1. Rules in `src/sim/finisher.js`: the lane, the couplings and the forge, their clocks and the jump. `world.js` keeps
   thin calls (the gate waits for `step` to return false); the break-up is `capitalbreak.js`'s, from one end.
2. Parts: two new roles, `coupling` and `forge`, through the part pipeline, so marks, aim assist and locks follow.
3. Told: the goal line, `IT JUMPS IN`, the two cards, news for the rest.
4. Drawn: `src/render/finisher.js`; the torn ring stripped from the capital's meshes; the jump out.
5. Checked: `tests/capitalfinisher.test.js`, `tests/tools/finisher.mjs`, shots `raid-finisher` and `raid-jump`.
