# Close calls (space events design §3, PR 1)

- `src/sim/closecall.js`: tracks what is near you, one record a thing (a derelict's spheres, a capital's parts, a
  boss's parts count as one). It passes when it drew away from its closest approach, and pays 0.35 s later if you
  never touched it. `world.js` makes it, steps it, and marks which hulk or prop a sphere belongs to.
- Event `closeCall { kind, side }`. `main.js`: whoosh on that side, the boost gauge's tick, the view's roll.
- `src/render/closeroll.js`: the roll, about the ray to the crosshair; none while firing or under reduced motion.
- Tests first: `tests/closecall.test.js`, `tests/closeroll.test.js`.
- `tests/tools/closecalls.mjs`: how often in ordinary sectors, and the boost share with and without.
