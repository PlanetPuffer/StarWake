# Objective sectors PR 3: intercept

Spec: `docs/superpowers/specs/2026-11-26-objective-sectors-design.md` ("Intercept", on PR 1's frame). Branch
`objectives-3-intercept`.

## The frame's entry (`objectives.js`, `sectormix.js`)

- `OBJECTIVES.intercept`: share 0.06, a wing at a plain sector's odds (0.3 / 0.7) of two, as escort's; sizing for
  `rival`, `border` and `open`; found in a playable rival's space, a border it holds, or open space; won
  `rivalCleared`, lost `null`. One line in `SPECIAL_KINDS`, after defend, so no escort or defend draw moves.

## Intercept (`src/sim/intercept.js` pure; `world.js` flies it)

- Plan from the sector seed's `courier` fork: the route's heading, the courier's look, the attacks (`planWaves` with no
  environment, twist or raid, sized by the space): the first is the courier's escort (with it as it warps in, its darts
  guarding it as a Reaver's do), the rest its rearguard, by the clock, on its line behind it.
- The courier: a new shared raider role (`courier`), every raider side's look (`gen/sidekits.js`), an original
  frame: a long sealed hull, cargo canisters, a cluster of engines, a jump ring astern; no guns, mines dropped
  astern at a chaser. Fenced (only your side hurts it; never another side's quarry). It flies its route at its
  speed to the warp point, holds there charging, and jumps when the clock runs out.
- Director phase `intercept`: clock (`INTERCEPT_TIME`), won on the courier's kill, lost on its jump; no more attacks
  once decided; cleared when the attackers are down (the frame's settle, all-or-nothing: `saved` of 1).
- The wing flies with you; the courier is fair game to it only as your target (as a bounty's ace).
- HUD: the courier's bar (the boss bar), an edge arrow at any range, a pinned radar diamond; phase line, arrival
  note, messages, clear line; route card `… · INTERCEPT`, the stake. Debug Shift+O adds intercept to the cycle.
- Encounters: the courier's entry under Ships (a shared raider role is on every raider side's page).

## Harness

- `interceptWaves(s, { held, lift })`: the attacks as waves, the courier in the first (fenced: unleaned, untyped, no
  rival's quarry, never woken). Bands for both sides in rival space, a border and open space, alone and with a wing;
  steps in from a solo sector of the same space as steps between kinds.

## Tests first

objectives.test.js (entry, cards, share, war), intercept.test.js (plan, courier, route, clock, won, lost, fair start,
reach for all six ships, idle loses, pilot wins, the wing never chases it, replay, HUD), sectormix, routemodel,
frontmap (INTERCEPT, ESCORT, DEFEND tags), curve bands, encounters.
