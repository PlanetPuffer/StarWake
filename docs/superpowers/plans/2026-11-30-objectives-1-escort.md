# Objective sectors PR 1: the frame, with escort

Spec: `docs/superpowers/specs/2026-11-26-objective-sectors-design.md` (PR 1). Branch `objectives-1-escort`.

## The frame (`src/sim/objectives.js`, pure, no imports from sectormix or campaign)

- `OBJECTIVES`: each kind's rules the frame reads: where it is found (`found(territory)`), what its war tally is when
  won and lost, its card words. Escort: rival space (a playable side's) and open space; won counts `rivalCleared`,
  lost nothing.
- `OBJECTIVE_FROM` 3; `objectivePay(s)` (bosspay.js: the middle of the sector's band); `DEDUCTION` 0.5;
  `objectiveResult(saved, total)` → `{ won, share }`; `settle(...)` → the score the clear pays and the deduction.
- The card: `routeCards` keeps the mix's kind only where the frame allows it (not a planet, not after an objective
  sector, the kind's territory, at most one a draw, not where a capital raid lands); an objective card's twist is null.
- The seam: `SPECIAL_KINDS` gets `['escort', 0.06, wingOdds]`; a special kind's mix is `{ kind, wing }`, `wing` drawn
  from the existing three draws (the role draw decides whether a wing comes). `wingOf(mix)` replaces the squadron-only
  reads of the wing (wave scale, field room, the wing's arrival, wing kills paying in full).

## Escort (`src/sim/escort.js` pure; world.js flies it)

- Plan from its own fork (`convoy`): route heading clear of the bodies' heat, three freighter looks, the attacks
  (`planWaves` with no environment, no raid, no twist: the holder's raiders sized as waves are, by the space's sizing), each
  attack's progress and where it comes from (ahead, left, right).
- The freighter generalised: `sim.freighters`, a distress freighter and convoy freighters built by one builder, flown
  by one step; every reader of `sim.freighter` reads the list.
- Director phase `escort`: convoy warps in beside you, crosses at freighter speed; attacks spawn by progress, gated by
  the field. A freighter at its warp point warps out (saved). All gone: won (≥1 saved) or lost (HUD); no more attacks;
  the sector clears once the attackers on the field are down: pays the share of the bonus in score, takes the
  share of the deduction off the sector's kill score.
- Run: the outcome into the war tally and standing (`objectivesWon`); the run summary unchanged otherwise.
- HUD: phase line, convoy rows in the roster (health, how far along), a mark per freighter, radar squares, the lost
  message; route card ESCORT and the stake. Debug Shift+O.
- Wingmen guard the convoy: close stations on it, engaging only what comes at it near them (the coordinator's ruling).

## Harness

- `escortWaves(s, { kind, held, lift })` in curvekit: the attacks as waves, the convoy's freighters (CONVOY_PRESENCE)
  drawing the quarry roles off you as the wing does, the escort's field. Bands for every pilot, solo and with a wing
  of two, ranks as squadrons. Tune the sizing by kind of space only (see the spec's Built section).

## Tests first

objectives.test.js (cards, shares, pay, deduction never below zero, war, standing), escort.test.js (sim: convoy,
attacks, won, lost, partial, wing flies with the convoy, not lost in the first seconds, allies alone do not win it),
routemodel/hud/radar lines, curve bands.
