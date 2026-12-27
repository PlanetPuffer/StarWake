# The gantry, the third great walker: plan

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 1, build step 3. Branch `walker-gantry`. It stands on the siege gun's and the
Keep's rules and code.

1. **Its fight, tests first** (`src/sim/walkergantry.js`, `tests/walkergantry.test.js`). Every weapon can be shot out or stood clear of:
   - `sweep`, its beam gun: a line stands to one side of you, at your height, stops 1.9 s before the beam, and the beam crosses your path. Climb or
     dive. It comes back once more for each knee gone, two at the most. Shot out, it sweeps no more.
   - `curtain`, its belly: whoever is under it, or about to be.
   - `rockets`, its brow: only before it.
   - `guns`, its two end turrets: each can be shot out.
   - `missiles`, the hatches: whoever its beam does not get to; with that gone, whoever is far off or over it.
2. **The plan that pays:** the beam gun slides to the end a sweep begins from. Shot out there it breaks half of both knees of that end; the turret over
   them does the rest.
3. **Which one comes:** each side's own in half its meetings, else a quarter; never on ice. Its ground is tried every way round it may turn.
4. **Balance** by `tests/tools/walkerfight.mjs --walker gantry`: the siege gun's limits; every ship, every gun, with a wing.
5. **Its look, sounds, words:** `walkerview.js`, `lines.js`, `walkerear.js`, `messages.js`, the guide's page; costs; film and sheet.
