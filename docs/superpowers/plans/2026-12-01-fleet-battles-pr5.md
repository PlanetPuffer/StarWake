# Fleet battles PR 5: your capital falling

The spec: `docs/superpowers/specs/2026-11-26-fleet-battles-design.md` §6 ("Your capital falls"). PR 4 already says
BATTLE LOST, moves the line by `fleetLost` and leaves the sector uncleared; today it opens the ordinary gate at once,
which calms the fight (`phase` `gate`).

## Steps (each test seen failing first)

1. **The warp hole.** A lost battle opens a warp hole (`sim.gate` with `hole: true`, a `gateOpen` event saying so)
   and the phase stays `battle`: the fight goes on. Crossing the hole warps you as the gate does (the crossing reads
   `sim.gate`, not the phase). Tests: `tests/battlefall.test.js` (hole open, phase `battle`, fly through it: `warp`,
   not cleared, no clear bonus).
2. **No landing.** Your capital holds no one once its bar is down (`landing.js holdsAboard`: no core exposed): aboard,
   you are launched; flying, you cannot land. A capital whose bar is down takes in no fighters either: its fleet's
   ships fight on. Tests: thrown out at the fall; `takesIn` false; your fleet's ships never stowed after it.
3. **Stay and cripple.** The rival capital crippled after your fall (by you or your fleet's bombers) clears the fight:
   half a capital raid's clear (its clear bonus and its capital's clear share), no flawless, no supply drop, and
   the phase `gate` with the hole kept. `sim.cleared` stays false, so the books give no sector credits, mastery or
   standing (the owner: "no extra rewards of clearing the sector and no standing earning"); the war tallies
   `fleetLost`. Tests: the pay, the books.
4. **The rival cannot be destroyed** once yours has fallen: its bar never moves after the fall (test only; holds by
   construction, nothing but your capital's broadsides hurts it).
5. **HUD and view.** Phase line after the fall, `WARP HOLE` marker label and the gate phase's line, the crippled
   clear's message, the warp hole's message, the hole drawn in its own colour. Debug: J after the fall cripples the
   rival; Shift+J drops your capital's bar to its last broadside.
6. Docs: spec "Built: PR 5", CHANGELOG, roadmap row, backlog (the mate-aboard note answered), verify checklist.
