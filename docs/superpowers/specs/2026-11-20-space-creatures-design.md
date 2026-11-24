# The space creatures

Status: built overnight under the standing instruction to build out the roadmap without waiting for review. Every
call below that the game design doc did not make is marked as mine, for the user to check when they play it.

## Intent

The game design doc (`docs/2026-11-17-space-game-design.md`, Enemies) lists three space creatures, "organic,
glowing, moving like living things":

- **Leech:** latches onto your hull and drains shields until you boost to shake it off.
- **Spore jelly:** drifts and pulses out shock rings. When killed it bursts into smaller spores.
- **Mimic rock:** looks like an asteroid until you get close, then cracks open and attacks.

It also says the environment biases the mix: creatures mostly in nebulas and wreck fields; the belt is home of
the mimic rocks; wreck fields have leeches and mimics. This step adds the three creatures and that bias. The
leviathan (a creature boss) is the next step.

## Goals

- Each creature asks for a different answer from the player: boost (leech), keep away from the pulse or kill it
  at range (jelly), suspect every rock (mimic).
- They look alive: soft, glowing, pulsing, not built from panels.
- The sector's environment changes who you meet.

## Non-goals

- The leviathan and the boss rotation it brings.
- New sounds of their own (they reuse the existing ones; my call).

## Anti-goals

- A mimic that can stall a wave by never waking.
- A leech you cannot get off.

## Approaches

1. **Creatures as enemy roles** (chosen): each is a role with stats, a ship plan of organic parts, a behaviour,
   and a few world rules (latching, rings, waking). Everything the raiders have (waves, score, drops, hits,
   arrows) works for them unchanged.
2. A separate creature system with its own bodies and render path: more freedom of shape, but it duplicates
   waves, hits, score and the HUD.
3. Creatures as hazards placed in the field, not in the waves: matches "looks like an asteroid", but a wave
   could not count them, and the leech and jelly are clearly fighters.

## The creatures

### Leech (`leech`)

- Hull 18, no shield; fast (top speed 115) and agile. Points 90.
- It flies straight at you. Within its radius plus yours plus 1 it **latches**: it sits on a spot on your upper
  rear hull and moves with you. Rocks and the hull of a boss do not knock it off (it is not stepped while
  latched).
- **Drain:** while latched it takes 10 shield per second (times the sector's damage scale). With the shield
  empty it takes 3 hull per second instead.
- **Shake it off:** 0.5 s of boost in total while it is latched throws it off, flung 50 u/s away and stunned
  1.5 s. It cannot latch again for 4 s. Any stun (the EMP) also throws it off.
- Your bolts leave from the nose and cannot reach it on your back; blasts, the EMP and the nova can.
- At most 3 latch at once; the others wait close by (my call).
- Events: `leechLatch` (the message `LEECH · BOOST TO SHAKE IT OFF`, the hit sound) and `leechShed`.

### Spore jelly (`jelly`)

- Hull 70, no shield; slow (top speed 22). Points 160.
- It drifts toward a point 120 from you.
- **Pulse:** every 4 s, within 220 of you, it sends out a **shock ring**: a shell growing from it at 70 u/s to
  110. The first time the shell's surface passes within your radius plus 3 of your centre it hits once for 12
  (times the damage scale) and shoves you 35 u/s outward. Rocks do not stop it (my call: it is a pressure wave).
- **Bursts:** when it dies it releases 3 spores, thrown outward at 25 u/s.
- Event `shockRing` (`pos`, `max`, `speed`), drawn as an expanding glowing shell.

### Spore (`spore`)

- Hull 6, tiny; homes on you slowly (top speed 45). Points 20.
- It pops on contact (your radius plus its own plus 2): 8 damage (times the damage scale). It withers after 12 s
  (no score, no drop).
- Spores belong to the jelly's wave, so the wave waits for them; they are not held back by `MAX_ENEMIES`, so a
  jelly that dies in a full field still bursts (my call). The HUD shows as many edge arrows as its pool holds.

### Mimic rock (`mimic`)

- Hull 70 (110 as first built; see the space content spec's "Owner change: toughness"), no shield; radius 6–8 (a middling rock). Points 200.
- **Dormant:** it sits still, drawn as a rock of the sector's rock kind (its glowing seams dark), and it is
  hidden: no edge arrow, never the player's target, never a missile's.
- It is placed **ahead of you**: 250–400 out, within 40° of your heading, clear of rocks (my call: so you tend
  to fly near it).
- **Wakes** when you come within 130, when it is hurt or caught in an EMP, or 30 s after it arrives (my call, so it
  never stalls a wave). Its seams and eye light up and it is an ordinary enemy from then on. Event `mimicWake`.
- **Awake:** it circles about 80 from you and every 3 s lunges for up to 2.5 s: it **coils** (slows below 12 u/s
  while turning to face you), then springs, boosting while its nose stays within 20° of you. A lunge that touches
  you (both radii plus 2) bites for 16 (times the damage scale), shoves you 30 u/s, and ends. (Built: a lunge
  that boosted at once kept the circling drift and flew past, so the coil was added.)

## Environment bias

`planWaves(rng, sector, environment)`. From sector 2, each environment adds creatures to the raider mix (the
raiders' odds shrink to make room):

| Environment | Creatures |
|---|---|
| Asteroid belt | mimic 0.10 |
| Nebula | jelly 0.25, leech 0.15 |
| Wreck field | leech 0.20, mimic 0.10 |
| Ringed planet | leech 0.08 |
| Star corona | jelly 0.08 |

Sector 1 stays darts and strafers. Wave caps: mimic 2, jelly 2, leech 3 (my calls).

## Look

- A `creature` palette set (deep violet, green or red flesh with cyan, green or amber glow) and a `flesh`
  finish: smooth, not panelled, no metal.
- Designs (two per role; mirrored or on the centre line, each with a glowing eye or core):
  - leech: a lamprey (tapering sphere segments, a glowing ring mouth) or a tick (round body, legs);
  - jelly: a bell (a domed bell, a glowing core, trailing tentacles) or a lantern (a taller bell ringed with glow
    nodes);
  - spore: a pod with spikes, or a burr (a banded seed with a lit tip);
  - mimic: a boulder (rock shards round a glowing core) or a split rock (two halves with a glowing seam). Its
    shards use a `rock` shape and a `rock` material drawn in the sector's rock kind.
- Motion: the jelly's bell pulses and its lights swell over the last second before a pulse (a tell); glows
  breathe; a dormant mimic's glow is black (seams read as cracks). Flesh is lit faintly from within so dark
  bodies still read against space (found on the bench).

## Shared changes

- A `hidden` enemy (a dormant mimic) is skipped by targeting, missile and swarm picks, and the HUD's arrows.
- `pulse` (the EMP) throws off latched leeches through the stun.
- Points: leech 90, jelly 160, spore 20, mimic 200.
- Debug keys: none new (my call; the number row is full). The creatures can be met in a nebula, wreck or belt
  from sector 2 (`N`, `Shift+N`).

## Tests

- Plans: two designs per role, clean and with an eye or core, shapes and materials known.
- Leech: latches on contact; drains shield then hull at the rates; boost 0.5 s throws it off and it cannot
  relatch for 4 s; an EMP throws it off; at most 3 latch.
- Jelly: pulses every 4 s within range; the ring hits once as it passes; rocks do not stop it; it bursts into 3
  spores that belong to its wave.
- Spore: pops on contact for 8; withers at 12 s with no score.
- Mimic: hidden while dormant (not targeted); wakes on approach, on a hit, and after 30 s; bites on a lunge.
- Mix: no creatures in sector 1; the nebula's share; the caps.

## Left to the builder

- Exact shapes.
- Numbers can move in a playtest; record any change here.
