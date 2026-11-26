# Fleet battles PR 2: capital hull, broadsides between two capitals, the exposed core and the break-up — Implementation Plan

**Goal:** Two capitals can share a sector, each with a side. A capital can carry a hull bar (off by default). Two
hostile armed capitals in range turn slowly to bring their flanks to bear and trade broadsides at one base rate,
hurting only each other's bar. At zero the core is exposed: the player's fire on it finishes it, or the other's guns
do once a short window runs out; who finished it is exposed. It then breaks up, on the wreck system, into solid
sections that drift apart and go. A debug key stages it in a battle-size sector. The step budget holds.

**Spec:** `docs/superpowers/specs/2026-11-26-fleet-battles-design.md` (PR 2 only), on
`docs/superpowers/specs/2026-11-26-capital-ships-design.md` (its PR 1, built).

**Architecture:** The fight's rules live in a new pure module, `src/sim/capitalfight.js`: the hull bar, hostility,
the heading a capital turns toward, whether its guns bear, a volley's shells, the core, the break-up's blasts and its
cut into sections, and a section's drift. `world.js` keeps only glue: `warpCapital` takes `{ side, hull }` and allows
two; `stepCapitals` runs the fight (one call) and steps the sections; the hull hit code (`capitalEntry`) also reports
which capital it struck, so a player's bolt, beam or missile that stops on an exposed core strikes it; the sections join
the capitals wherever ships are pushed out of a hull, shots stop on one, and NPCs steer round one. The view gets a new
`src/render/capitalfight.js` (shells, impacts, the core's glow, the blasts, the sections), the capital's mesh is
painted for its side and removed once it breaks, and the HUD a one-line readout of the bars.

## Rulings (to state in the spec's Built section)

- `warpCapital(position, quaternion, design, { side, hull })`: `side` defaults to the plan's (the Meridian's is the
  Compact); `hull` (a share, 0–1, of the full bar) arms its hull bar; without it there is none and nothing hurts it.
  At most two capitals (`MAX_CAPITALS`).
- One design: the second capital is another Meridian carrier painted for its side (Hegemony: graphite and bronze).
- Hostile: armed, both, and of different sides.
- Base numbers: full bar 7,000; a broadside every 6 s of 4 shells, 100 damage a broadside → seven minutes unaided.
  Range 1,500; they turn to hold about 900 broadside to broadside; guns bear within 50° of the beam.
- Seam: `cap.guns.scale` (1; the battle will drive it), floored at `GUN_FLOOR` (0.5).
- Shells are not projectiles: nothing intercepts them; each lands after its flight (600 u/s) and only on the bar.
- Core: the middle ring's hub, exposed at zero for 20 s (`CORE_WINDOW`); the player's bolts, beams and missiles that
  stop on the hull within 45 of it deal their raw damage to its 400; finished by the player, or at the window's end by
  the capital whose shells exposed it. `cap.finishedBy` and the `capitalDown` event say who.
- Break-up: 5 s of blasts from the core outward (a forked stream), then it splits into the wreck system's capital cut
  (`WRECK_CHUNKS.capital`, 6) along its length, by its solids; each section keeps its solids (solid, as it is drawn),
  drifts apart and tumbles slowly, lives `HULK_LIFE.capital` and is gone after a last `HULK_FADE` in which it is no
  longer solid and shrinks.
- Debug key Shift+X: rebuild at the battle arena if not already, then a Compact and a Hegemony carrier ahead, flanks
  facing 1,300 apart, bars at 15% (about a minute's exchange). Marks the run assisted.

## Tasks (each test seen failing before its code)

1. **Two capitals, a side, a bar off by default** — `tests/capitalfight.test.js`; `capitalfight.js` (`armHull`,
   `MAX_CAPITALS`), `capital.js` (`createCapital` side), `world.js` (`warpCapital`), `capitalplan.js` (side paints);
   update `tests/capital.test.js`'s "one at a time".
2. **Broadsides** — hostile armed pair in range fire at the same rate, only the bars fall, no projectiles; same side or
   unarmed or out of range: never; the seam and its floor.
3. **Turning to bear** — nose-on foe: no fire until turned; turn rate within `CAPITAL_TURN`; they hold the range.
4. **The core** — exposed at zero; player bolt on it finishes (`finishedBy: 'player'`), elsewhere or an enemy's does
   not, before exposure nothing; window runs out → `'capital'` with the finisher's id; missiles and beams too.
5. **The break-up** — blasts, then sections in `sim.capitalWrecks`, the capital gone from `sim.capitals`; sections
   solid (push out, bolts stop), drifting, gone after their life; deterministic by seed.
6. **The view and the readout** — mesh painted by side; section mesh from its solids; readout text.
7. **Debug key** — `main.js`.
8. **Performance** — `tests/fleetperf.test.js` on `tests/benchkit.js`: a battle-size sector with two capitals
   trading broadsides and one breaking up, held within the budget; `bench/step.mjs` prints it.
9. **Docs** — spec "Built: PR 2", backlog (frame rate check on Shift+X, deferred minors).
