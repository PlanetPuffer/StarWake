# Sides: the Tether (the Hegemony's own frigate)

**Goal:** the second side-unique enemy role of the sides design (§2, "Side-unique roles"; PR order item 5): the
Corvane Hegemony's Tether frigate. Two clamp arms, each a breakable part; a tractor beam that reels its quarry (you,
or a wingman or rival it takes as quarry) toward its guns; boost hard or break an arm to get free.

**Spec:** `docs/superpowers/specs/2026-11-26-sides-design.md`

## Shape

- `sides.js`: `OWN_SIDE.tether = 'hegemony'`.
- `abilities.js`: the hold is shared. `reelIn(held, holder, fwd, dt, reel)` reels a ship toward its hold point
  before a holder's nose (CLAMP_GAP beyond both hulls), about all the way in over `reel`; the world's tractor clamp
  (`holdClamped`) and the Tether both call it. The clamp still carries its stunned ship at your velocity; a ship the
  Tether holds keeps flying, fighting the pull.
- `ai.js` ROLE_STATS:
  - `tether`: an armoured frigate, kinetic guns at its nose, a `tractor` (`{ aim, reach, hold, reel, strain, rest,
    from }`), a quarry role (QUARRY_ROLES).
  - `tetherarm`: a clamp arm, a breakable part (two).
  - Behaviour: it closes to a stand-off from its quarry with its nose on it, firing its guns when on aim; with both
    arms standing and its quarry a ship (you, a wingman, a rival) within the tractor's reach, it aims the tractor
    (`aim` mode, a cue and a dim amber line), then `act: 'tractor'`; the world takes the hold (`hold` mode) or it
    misses, and it rests before the next. While holding it keeps its nose on the held ship and fires.
- World:
  - `ACTS.tractorCue`, `ACTS.tractor` (grab: within reach, both arms standing, a ship a clamp could hold, not held
    already, else a miss).
  - `stepTethers(dt)`: each hold ends when the Tether dies or is stunned, an arm falls, the held ship dies, is out of
    reach, cloaks (you) or lands, the hold's time runs out, or its strain fills (`strain` seconds of boost while held,
    as a leech's shake). Else it reels the held ship (reelIn).
  - A held wingman or rival boosts to break free, as a ridden ship does.
  - A clamp can't take a ship a Tether holds (`'fast'`), and a Tether takes no ship your clamp holds.
- Spawn: `OWN_ROLES.tether` (from a stated sector, a share that keeps it an event); `WAVE_CAP` 1, `WAVE_WEIGHT` 2.
- Look: `sidekits.js` `tetherFrame` in the Hegemony kit (an armoured spine, two arm mounts forward of its nose on
  each flank, guns between them); `tetherArmDesign` in `shipplan.js` (a long arm with a claw); type colour amber.
- POINTS, an Encounters entry (Ships), debug key Shift+U, the HUD (`TRACTOR LOCK · BOOST TO BREAK FREE` while held; a
  danger arrow while it aims), the render lines (the tractor beam from each standing arm to the held ship, amber).
- Harness: `THREAT.tether` (its guns as a gunboat's; while it holds you they land as on a held target), every band
  for both sides, none loosened.

## Steps (test first, each seen failing)

1. `reelIn` shared; the clamp's hold unchanged.
2. `ownSide`, OWN_ROLES, the mix and the waves.
3. ROLE_STATS, the frame and the arm design; the sidekits and ship-plan tests.
4. The AI and the world's hold: grab, reel, strain, an arm, the other break rules; wingmen and rivals.
5. Encounters, POINTS, debug key, HUD, render lines.
6. Harness and bands; CHANGELOG, spec Built section, backlog; review.
