# Objective sectors PR 2: defend

Spec: `docs/superpowers/specs/2026-11-26-objective-sectors-design.md` ("Defend", on PR 1's frame). Branch
`objectives-2-defend`.

## The frame's entry (`objectives.js`, `sectormix.js`, `territory.js`)

- `OBJECTIVES.defend`: share 0.06 (PR 1's expectation), a wing always (`wingOdds` 1) of a capped count, sizing for
  `yours` only, found in your space, won `null` (a front line held moves nothing, as a squadron's defence held),
  lost `frontLost`. One line in `SPECIAL_KINDS`.
- A kind may name its own slot on the map (`slot: 'yours'`): `drawTerritory` reads it, so a defend card is your space
  against one rival, as a squadron's defence is.

## Defend (`src/sim/defend.js` pure; `world.js` flies it; `gen/shipplan.js planStation` its look)

- Plan from the sector seed's `station` fork: the station's look, its spot tries, the attacks (`planWaves` with no
  environment, twist or raid, the holder's raiders by the space's sizing, a wing's squadron scale), each attack's time
  and bearing round the station. The first at the fair start, from ahead of you.
- The station: a ship-like structure of your side (`sim.station`), its plan a station's (hub, ring, spokes, docking
  arms, panels: Compact or Hegemony kit, your side's paint), hit by its boxes, never moving, never landed on, pushed
  out of like a hull. Light turrets on its mounts (the cover's rule generalised: `stepCover(host, guns, numbers)`).
- Director phase `defend`: a timer (`DEFEND_TIME`); attacks by time; won when it runs out with the station standing
  (no more come; clear the rest), lost when the station dies (PR 1's lost rule). Partial: the station's remaining
  health in thirds, rounded up, through `settleObjective` as an escort's freighters.
- The wing guards the station (PR 1's guard, generalised from the convoy to the sector's charge).
- Readers: quarry, turret quarry, grudge, foes, wing bulk, collisions, radar, side marks, HUD marks.
- HUD: phase line `DEFEND · m:ss · STATION n%`, arrival note, messages, clear line; route card `YOUR SPACE · DEFEND`,
  the wing, and the stake. Debug Shift+O cycles escort, escort with a wing, defend, plain.

## Harness

- `defendWaves(s, { kind, held, lift })`: the attacks as waves, the station beside you (`STATION_PRESENCE`), its turrets'
  landed fire (`STATION_LANDED`, measured in the sim), the wing on guard. Bands for both sides, every rank step, the step
  from a squadron's defence of the same space a step between kinds.

## Tests first

objectives.test.js (entry, cards, war), defend.test.js (plan, station, timer, won, lost, partial, fair start, idle
loses, defender wins, replay, HUD), the station's radius in shipplan's test, routemodel, curve bands.
