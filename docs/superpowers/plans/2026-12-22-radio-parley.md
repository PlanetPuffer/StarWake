# Radio PR 6: one on one, and quarter (branch `radio-duel`)

Spec: `../specs/2026-12-21-radio-voices-design.md` §4.3 and row 6 of §8.

Called **one on one** on screen and `parley` in the code, so nothing is confused with the squadron duel (`duel.js`).

- `src/sim/story.js`: the numbers and pure rules (who may ask, who may call).
- `src/sim/parley.js` (new): the call, the one on one, the ask, the let-go and the held fire; keeps `sim.parley`.
- A ship your side leaves alone carries `terms` (`'quarter'` or `'single'`): read by wing.js, ai.js, your capital's
  turrets, flares, your drone, aid.js and the flight's mind.
- Bank: `record.you.let`, `debt`, the `let` deed, `MOVES.rivalLet`, three runs out, the *Unfinished* title.
- Radio: rival calls and lines, two squad calls, the hail of one who owes you. Messages, nameplate, scenario, docs.

Tests first: `tests/parley.test.js`.
