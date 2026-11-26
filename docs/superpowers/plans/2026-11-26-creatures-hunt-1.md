# Creature expansion PR 7: spore, mimic, barbshell and jelly hunt every hostile ship

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §7 (and the sides design, "Built: PR 2").

## The root change (ai.js)

- `PREY_ROLES` (spore, mimic, barbshell, jelly; PR 8 adds leech, needlefin, veilwing): the creatures that hunt.
  `hunts(ship)`: one of them, not fenced (a boss's add or a ground hive's spore stays on you, untouched).
- A hunting creature takes a quarry exactly as the raiders' quarry roles do (`takesQuarry`): the same `pickQuarry`
  and `stepQuarry`, so its prey is the nearest ship of a side hostile to the Bloom, you at `QUARRY_YOU` of your
  distance. No decoy override (creatures were never drawn by the decoy).
- With no prey the fallback to "you" (`quarry`, `visible`, `goalOf`) holds only while your side is hostile to the
  ship's; otherwise it rests at the start point and sees no one. For raiders nothing changes (you are always
  hostile to them); for a Bloom pilot no creature ever goes for you.
- Spore (`seek`), jelly, mimic (circle, lunge) and barbshell (drift, `sees`) fly at and look for `quarry(ship, sim)`
  in place of `target(sim)`.

## The effects (world.js, the creatures' own code)

- `preyOf(e)`: the ship a creature is on (its side quarry, else you while hostile and alive), the world's mirror.
- Spore pops on its prey: `hurt(prey, ...)` with its id as the source.
- Mimic wakes when any ship it would hunt comes within `MIMIC_WAKE`; its lunge bites its prey (shove and hurt).
- Barbshell's volley aims at its prey (`volley` uses `quarry`); its barbs already hurt every foe of its side.
- Jelly's ring carries the side whose foes it hurts (a hunter's own side; null for any other emitter: a boss's,
  a pulse drone's, which keep hitting only you), and hits each of them once (`hits` set) with its shove.
- A creature's kill is `destroy(ship, null)`: pays nothing (test).

## Tests first (tests/creaturehunt.test.js)

1. Prey pick: a jelly takes the nearest rival over you (QUARRY_YOU), never a Bloom ship, never a fenced one.
2. Bloom pilot: none of the four takes you, none hurts you, a mimic stays asleep beside you.
3. Spore homes on and pops on a raider; the raider dies paying nothing.
4. Mimic wakes for a raider and bites it.
5. Barbshell shoots its prey (a raider takes barbs).
6. Jelly ring hurts every hostile ship in range (you, a wingman, a raider), never Bloom ones; a pulse drone's ring
   still only you.
7. Fenced spores (a hive's) still stay on you.

## Harness (tests/curvekit.js)

- `onYou` for a hunting creature: its share on you with the raiders beside it (by toughness, as the Bloom's are
  counted for the raiders). Run every band, record what moved.
