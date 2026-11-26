# Creature expansion PR 8: leech, needlefin and veilwing hunt every hostile ship

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §7 and its "Built: PR 7" (and the sides design,
"Built: PR 2"). PR 7 built the root change (`PREY_ROLES`, `hunts`, `comesForYou`, the raiders' `pickQuarry` and
`stepQuarry`); this PR adds the last three creatures to it and makes their effects land on any prey.

## ai.js

- `PREY_ROLES` gains `leech`, `needlefin`, `veilwing`.
- `preyShip(ship, sim)`: the ship a creature is on (its side quarry, else you while it may come for you, else null).
  The world's private `preyOf` moves here (one definition; the scavenger's own `preyOf` is a different thing).
- `PREY_YOU`: how strongly a hunter prefers you, its own number (see the harness below), used by `pickQuarry` for a
  hunting creature in place of the raiders' `QUARRY_YOU`.
- A shoal hunts as one: its quarry lives on the shoal (`createShoal`), stepped once a step by whichever fin flies
  first, so the ring, the ball and the run all close on the one prey. `ringPlace` and `runAt` use `quarry`.
- A latched ship's quarry is its host (`stepQuarry`), so it never re-picks off its host's back; it re-picks as it
  comes off.
- Leech: counts the riders on its own prey, and waits off its prey, not you. Veilwing: glides to its prey's rear
  quarter (the prey's heading), rakes its prey.

## latch.js (new, general: the rider PR reuses it)

- `attach(ship, host, rng)`, `ridersOn(ships, host)`, `pinLatched(ship)`, `detach(ship, gap, speed)`: a ship riding
  a spot on any host's hull (you, a wingman, a raider), pinned each step, flung off on release.

## world.js (the creatures' own code)

- Leech: latches on its prey (any host, at most `LEECH_MAX` per host), drains it through `drain(host, amount,
  source)`: you as before (no flash), any other ship through `hurt` with the leech as the source. Shaken off when
  its host boosts `SHAKE_TIME`, stunned, or its host dies; flares still burn it off.
- Needlefin: a running fin nips its prey (`hurt`, source the fin). Veilwing: rakes its prey and shoves it; shows
  itself within `VEIL_NEAR` of its prey.
- `anchored` takes any latched ship. Flares of your side meet a creature only while what it is on is of your side.
- `leechLatch`/`leechShed` say whether the host is you (`you`); the HUD warning and sounds play only then. The show
  pilot boosts only for a leech on its own ship.

## Harness (tests/curvekit.js)

- The three join the split (`onYou`), as PR 7's four. Measured with `QUARRY_YOU` for hunters: the mix shift −0.5%,
  two gunned floors 0.86×. `PREY_YOU = 0.06` holds every band, the side abilities' included (mix 3.57%, thinnest
  gunned floor 0.903×; 0.1 held until the abilities merged).

## Tests (tests/creaturehunt.test.js, test-first)

- The roster is seven; the leech latches on a rival dart / a wingman and drains its shield, sheds when the host
  boosts or dies, at most LEECH_MAX on one host; a rival killed by a leech pays nothing.
- A shoal takes one prey and nips it; a veilwing rakes a rival; neither touches you meanwhile.
- Bloom pilot: none of the three preys on you or your wing; a fenced (ovarch) shoal still comes for you.
- The HUD event carries `you`.

## Docs

- Spec "Built: PR 8", CHANGELOG, backlog section.
