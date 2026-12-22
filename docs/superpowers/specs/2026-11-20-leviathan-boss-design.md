# The leviathan

Status: built overnight under the standing instruction to build out the roadmap without waiting for review. Every
call below that the game design doc did not make is marked as mine, for the user to check when they play it.

## Intent

The game design doc (`docs/2026-11-17-space-game-design.md`, Bosses) lists the third boss:

> **Leviathan:** a giant serpent creature made of segments that weaves through asteroid fields, with glowing weak
> spots along its body. From sector 5, and rarer.

The carrier and the dreadnought are built and take turns. This step adds the leviathan and fits it into the
rotation.

## Goals

- A boss that moves: its body snakes after its head, so the fight is about position, not standing off.
- Weak spots you have to chase along a moving body.
- It feels like the creatures: organic and glowing, not built.

## Non-goals

- Planet descent (stage 2).
- New sounds of its own (it reuses the existing ones; my call).

## Anti-goals

- A body you can get stuck inside, or that traps you against a rock.
- A fight that cannot end (every weak spot must stay reachable).

## Approaches

1. **The head is the boss; the body is a chain of anchored parts** (chosen). The head flies like a boss. Each body
   segment is a part that the world places along the head's recent path, so the body follows the head's line.
   The weak spots are guards on segments, so the existing guard rules (armour while one stands, a breach when
   one dies), the boss bar, the phase marks and the stage clear all work unchanged.
2. One boss with a bendable hit shape: closer to a single creature, but the hull boxes are rigid; bending them
   would rework every hit test.
3. Independent segment enemies that steer to follow: simpler placement, but the body would bunch and stretch.

## The boss by sector

- `bossOf(sector)`: the carrier in sectors 1 and 2; from sector 3 a cycle of three, dreadnought, carrier,
  leviathan, so the leviathan first comes in sector 5 and every third sector after (5, 8, 11, …). It is
  "rarer": a third of the bosses after sector 2, against the others' share (my call). The sequence for sectors
  1–8 is carrier, carrier, dreadnought, carrier, leviathan, dreadnought, carrier, leviathan.
- This moves the dreadnought from sectors 5 and 7 to 6 and 9, and the carrier from 6 to 4 and 7. The old test
  that pinned the two-boss sequence goes.

## The leviathan

- **Head (`leviathan`):** hull 1600 (1,480 since `leviathan-offence`), shield 0 (my call: a creature has no shield), radius 9–10, hit as a sphere.
  Top speed 55, agile for its size. Points 3000; a node 250.
- **Body:** 12 segments (`coil`) behind the head, each laid on the head's path (its trail), tapering from 0.6 to
  0.3 of the head's radius toward the tail (built: the head's jaws and horns make its radius larger than the
  skull you see, so thicker segments looked wider than the head). Each sits 1.5 of its own radius behind the one
  before. Segments cannot be destroyed; a hit on one passes 50% of its damage to the head (armour still applies;
  my call). A blast, beam or rail slug that crosses several segments (they overlap) hurts the body once, by the
  hit that lands hardest (built, from the review: otherwise a lance down the body did seven times its damage). The head and the segments break the rocks they pass through; they nudge a ship aside but do not
  crash it (and rocks and hulks push it out after, so the body never presses it into one) (built: the body follows the head's line, so after a bite it would run over the player; the bite is
  the attack, my call).
- **Weak spots (`node`):** 4 glowing nodes on segments 2, 5, 8 and 11, on the segment's back. Each has hull 120,
  is a guard (while any stands the head takes 40%; each destroyed breaches 12% of the head's hull), and rides
  with its segment.
- **Movement:** it weaves round the player at a range that depends on the phase (220, 200, 160), swinging 60
  to either side of its circle every 6 s so the body snakes. (Built: no pull toward rocks; it smashes through
  them, which reads as weaving through the field.)
- **Bite:** every 7 s (phase 2: 5.5 s, phase 3: 4.5 s), with a visible player within 400, it charges: it turns on
  them and boosts (to 120) while its nose is within 30° of them, for up to 4 s (built: 2.5 s fell short of a
  player 300 away). A head that reaches the player (both radii plus 3) bites for 30 (times the damage scale),
  shoves them 45 u/s away and the charge ends. The charge start emits `leviathanCharge` (the message
  `LEVIATHAN · CHARGING`, the lock tone); the bite `leviathanBite`.
- **Phase 3:** as it charges it also sheds 3 spores from its tail (the creatures' spores; my call).

## HUD, render, sound

- The boss bar reads `LEVIATHAN`; `ARMORED` while a node stands; the phase marks at 60% and 30%.
- Phase messages: `LEVIATHAN · ENRAGED` (2) and `LEVIATHAN · FRENZY` (3) (my calls).
- One edge arrow for the head (red while it charges), none for its segments or nodes.
- Look: a creature palette; a head with jaws and glowing eyes (a serpent with horns and a crest, or an eel with a
  frill), round segments either ridged (fins out to the sides) or banded, their backs clear for the glowing nodes.
- Debug: `Shift+Minus` brings in a leviathan (my call: the number row is full).

## Tests

- `bossOf` for sectors 1–11.
- The plan: a head with eyes; segments taper; nodes on four segments.
- The body follows the head's path at the spacing; it has no gaps when the head turns.
- A hit on a segment passes half to the head; segments cannot die; nodes armour and breach.
- The charge: announced, boosted, bites once for 30 and ends; the cooldown per phase.
- Phase 3 sheds spores.
- The stage: sector 5 brings a leviathan and its death clears the sector.
- Liveness: a crude pilot that shoots the nodes, then the head, brings a sector-5 leviathan down.

## Left to the builder

- Exact shapes; the sine's period and width.
- Numbers can move in a playtest; record any change here.
