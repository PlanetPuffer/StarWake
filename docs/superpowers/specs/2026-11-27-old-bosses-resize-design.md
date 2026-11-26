# The three oldest bosses, resized and re-detailed — design

Owner request: the carrier, the dreadnought and the leviathan "feel really small" and still look like the early,
simpler design era. The owner approved a size-up and a detail pass: the carrier and the dreadnought about 1.6× their
radius, the leviathan about 1.5× (head and body). *(Owner)*

The sizes are the owner's. The part layouts, the retuned distances and the build order are the builder's calls,
recorded here so the owner can check them on the bench.

## Where they stand (main at 0abf48d, `planShip`, seed 7)

| Boss | Radius | Parts in its plan | Its mounted parts |
|---|---|---|---|
| Carrier | 38–44 (41.7) | 31: boxes, chamfers, cylinders | 4 turrets (2.4–2.8), 2 hangar bays (5–6) |
| Dreadnought | 44–50 (46.6) | 33 | 4 turrets, 2 vents (4–4.6), 4 broadside batteries (3.2–3.6) |
| Leviathan | 9–10 (10.0) | 8: spheres and cones | 12 body segments (0.6 to 0.3 of the head's radius), 4 nodes (1.8–2.2) |
| Ringfort (for scale) | 55–65 | 19, plus its rings | |
| Ovarch (for scale) | 28–32 | 11 | |

The new bosses being built beside this work are larger still: the Maelstrom 90–110, the Prism 70–85, the Ironmaw
110–130. None of the three has had a detail pass since the Nov 19–20 look refresh.

## What scales on its own, and what doesn't

`planShip` draws a design in its own units and scales every part, hit box, mount, emitter and gun mount by
`radius / natural reach`. So a new `ROLE_RADIUS` range moves the hull, its hit boxes, its mounts, the turrets' seats
(`SEAT` is a share of the part's radius), the push-out (from the hull's boxes and the parts' radii), the leviathan's
body (its segments are shares of the head's radius, spaced `SPACING` of their radii apart) and the hyperspace
arrival (its slide and ripple are shares of the ship's radius). The encounters show frames each boss by its radius.

What does **not** follow the radius:

1. **The mounted parts' own ranges.** Turrets, bays, vents, batteries and nodes are planned from their own
   `ROLE_RADIUS`. The turret's range is shared with the ringfort's ring turrets, which this work leaves alone.
2. **Distances measured from the boss's centre**, which are really a standoff from its hull: each phase's `range`,
   the dreadnought's `SALVO_REACH`.
3. **The dreadnought's beam width**, in the sim (`BEAM_WIDTH`) and as drawn (`lines.js`), shared there with the beam
   tower's drawn widths.
4. **The leviathan's fixed distances:** its coil's radius (phase 3's `range`), its bite's reach past both radii
   (`JAWS_GAP`), its weave's swing (`WEAVE_WIDTH`), and its acid wake's puff size and spacing (`PUFF_RADIUS`,
   `CLOUD_STEP`), which an ovarch's lob also lays.

## The sizes *(Owner: about 1.6× and 1.5×; My call: the ranges)*

| Role | Was | Now |
|---|---|---|
| Carrier | 38–44 | **61–70** |
| Dreadnought | 44–50 | **70–80** |
| Hangar bay | 5–6 | **8–9.6** |
| Vent | 4–4.6 | **6.4–7.4** |
| Broadside battery | 3.2–3.6 | **5.1–5.8** |
| A carrier's or dreadnought's turret | 2.4–2.8 | **a share of its host's radius, 0.0625** (3.8–4.4 on a carrier, 4.4–5 on a dreadnought) |
| Leviathan head | 9–10 | **13.5–15** |
| Body segment | 2.7–6 | **4–9** (still 0.6 to 0.3 of the head) |
| Node | 1.8–2.2 | **2.7–3.3** |

The turret stays one role: it is planned at its mount's `size`, a share of its host's radius, the mechanism a
ringfort's rings already use. A ringfort's turrets, which ride its rings and have no `size`, keep 2.4–2.8.

## The fight distances *(My call)*

The rule: a distance **from the boss's centre** that stands for a gap to its hull grows by the hull's growth, so the
gap stays what the fight was tuned at. A distance **from a gun** (a turret's, a battery's, the beam's from its emitter)
stays: the gun is already on the hull. A **size** that is drawn (a beam's width, a puff) grows with the boss.

**Carrier and dreadnought:**

- Phase ranges: the carrier 420/420/300 → **445/445/325**; the dreadnought 480/480/360 → **510/510/390** (its radius
  grows about 28).
- `SALVO_REACH` 650 → **680**.
- `BEAM_WIDTH` 4 → **6.4**, and the drawn beam's glow and core 3 and 0.8 → **4.8 and 1.3**; the beam tower keeps its
  own drawn widths (1.8 and 0.48), which were 0.6 of the dreadnought's.
- Unchanged: `BEAM_RANGE` (from the emitter), `TURRET_RANGE`, `BROADSIDE_RANGE`, `BEAM_TRACK` (the owner's rule that a
  player cruising square across the line gets clear), the boss arena (`BOSS_AHEAD` 600, `BOSS_EDGE` 300: an 80 hull
  fits), and the chase camera (the player's, not the boss's).

**Leviathan:**

- The coil's radius (phase 3's `range`) 70 → **105** (built at 75: see "Built: PR 2"); the weave's ranges 220 and 200 keep their gap (the head grows
  about 5, inside the weave's swing). `WEAVE_WIDTH` 60 → **90**, so the longer body still snakes.
- `JAWS_GAP` 3 → **4.5**.
- The leviathan's wake: puff 9 → **13.5** across its radius, one every 20 → **30** of its travel. The ovarch's lob
  keeps its own seven puffs of 9: the puff's size becomes the laid puff's own (each puff carries its radius), so the
  ovarch's bands don't move.
- The coil's turn, its pull and close speed, the charge's reach and time, and the spit's reach are the harness's to
  settle: they are retuned only if a band breaks.

**The harness bands from PR #93 must still pass.** If scaling breaks one, the distance or rate is retuned, never the
band. Pilot distances in the harness (the ring the pilots fly, the follower's trail, the ace's margins) are the
pilots', and they grow with the boss where they stand for a gap to it.

## The detail pass *(My call)*

Guide: the later bosses' and the Nov 26 ships' level of detail, from the existing kit (`part`, `sidePanel`,
`topPanel`, `strip`, `fin`, `plate`, `nacelle`, `greebles`, `cannon`, `eye`, `spot`). New parts sit inside the hull's
present reach, so they add detail without shrinking the hull. Each boss keeps its two designs, and each design gets a
distinct silhouette:

- **Carrier.** A flight deck with landing stripes and edge lights; plated hull (armour panels along the flanks and
  deck, dark panel lines between); a prow armour cap; a stepped command island (bridge, lit window bands, a visor) with
  an antenna mast, crossbars, a dish and beacon lights; hangar sponsons (bulwark) or ribbed outrigger booms (spindle);
  heat sinks and engine housings at the stern; greebles. The bays get a ribbed frame and landing lights.
- **Dreadnought.** A battleship: an armoured prow (the monitor's spinal gun banded with accelerator rings; the
  trident's prongs plated and ribbed), stepped superstructure with a bridge, lit window rows, radiator fins, armour
  belts along the flanks, antenna masts, hatch rows on the spine, and greebles. The vents get heat fins; the
  batteries keep their aimed-gun parts (PR #110) and gain a plated base.
- **Leviathan.** Real anatomy: a ridged skull with brow plates, jaw plates and teeth framing the glowing maw, fins and
  frills at the neck, a dorsal ridge; each body segment gets overlapping armour plates (scutes) on its back and
  flanks, side fins, and lights along its belly, still leaving its back clear for a node.

Tests: the new radii; parts counts up for every design; the hit boxes still hold every structural part as drawn
(the existing test); the scaled ranges; the harness bands.

## Keeping what landed

- **Aimed guns (PR #110):** the turret's and battery's pivots, guns and kick scale with the part (`planShip` scales
  `pivots`). The batteries stay last among the dreadnought's mounts, and new hull parts come after the existing ones
  in each design, so nothing shifts in the parts the batteries' look depends on.
- **Hyperspace arrival (PR #109):** radius-relative; tests wrap `spawnBoss` in `landed()`.
- **Determinism:** a model's look stays off the sim's random stream: new draws come from the design's own `r`.

## Build order

1. **PR 1: the carrier and the dreadnought** (they share the turret, the kit additions and the beam's drawing), with
   this doc.
2. **PR 2: the leviathan**, its head, body and nodes, the cloud's per-puff size, its distances and its harness.

Each is reviewed by a fresh reviewer and merged on its own; each adds a "Built" section below.

## Built: PR 1 (the carrier and the dreadnought)

**Sizes, measured over 30 looks each:**

| | Radius | Parts in its plan | Hull length |
|---|---|---|---|
| Carrier, bulwark | 38–44 → **61–70** | 31 → **99** | 61–65 → **96–107** |
| Carrier, spindle | | 31 → **91** | 66–67 → **98–110** |
| Dreadnought, monitor | 44–50 → **70–80** | 33 → **95** | 60–63 → **94–105** |
| Dreadnought, trident | | 33 → **93** | 56 → **86–95** |

The bays, vents and batteries grew with them (8–9.6, 6.4–7.4, 5.1–5.8), and a ringfort's turrets keep 2.4–2.8. A
carrier's or dreadnought's turret is planned at `TURRET_SHARE` of its host's radius: the share it stood at before, 0.0625
on a carrier (3.8–4.4) and 0.055 on a dreadnought (3.85–4.4), not the one share designed above. One share for both made
the dreadnought's turrets 1.8 times their size, not 1.6, and a monitor's top turrets swung their barrels into its spine
on every look. The detail is drawn from
`r.fork('detail')`, so every look keeps its designs and the draw that places its radius in the range: the pinned
dreadnought and battery radii map onto the new ranges exactly.

**Distances:** as designed (the carrier 445/445/325, the dreadnought 510/510/390, `SALVO_REACH` 680, `BEAM_WIDTH` 6.4,
the drawn beam 4.8 round 1.3, the tower's own 1.8 and 0.48), with one retune:

- **`BEAM_TRACK` 55 → 52.** At the wider beam the owner's rule (a ship cruising square across the line, without
  boost, gets clear) held only up to 54. 52 leaves a margin, as 55 did at the old width (which broke from 56).

**Fixes the resize turned up:**

- **The bulwark's deck floated over its hull's nose.** The hull's top slopes down toward the nose, and the flat deck
  over it left a slot narrower than a ship: a ship pushed up out of the hull went into the deck, and the deck pushed it
  back down. The deck now sits on the hull at its front and sinks into it toward its back, and the dreadnought's towers
  stand on the hull's top where they are.
- **A bay's new rib set its size.** A rib over the back of its frame reached past its top lip, the part that had
  sized it, so the whole bay was drawn 5–6% smaller in its radius. The ribs now sit inside the lip's reach, and a test
  pins the frame's width for its radius.
- Two tests asked more than they measure: the carrier's fire-rate test counted its turrets' first swing round (it now
  counts once they are on the player), and a turret test compared directions with `angleTo` to 1e-9, under what its
  `acos` resolves (it now uses the cross product).

**Harness (sector 1, a minute a phase, six seeds), before → after:**

| Pilot, phase | Hull lost | Beam hits / passes | Bolts | Missiles |
|---|---|---|---|---|
| Strafer 1 | 56 → 47 | 2.8 → 3.2 / 5 | 16.8 → 17.7 | 0 |
| Strafer 2 | 223 → 183 | 3.5 → 3.5 / 6 | 22.0 → 21.0 | 12.0 → 11.5 |
| Strafer 3 | 425 → 432 | 5.0 → 5.0 / 10 | 34.3 → 35.7 | 15.0 → 14.0 |
| Ace 1–3 | 0 / 0 / 0 → 0 / 0 / 0 | 0 of 21 → 0 of 21 | | 1.0 → 0.2 (phase 2) |

Every band holds: the beam lands on 50–64% of the strafer's passes (at least 40%), the strafer loses 221 hull a minute
(at least 40), the ace 0 (at most 10), the batteries destroyed leave 2.0 bolts of 17.7 (at most 60%), and the ace takes
0.2 of the strafer's 25.5 missiles (at most a third).

The distress test's pinned sector traces (a carrier fight) were re-pinned: the bigger carrier changes the fight's shots
and positions.

## Built: PR 2 (the leviathan)

**Sizes and parts:**

| | Radius | Parts in its plan |
|---|---|---|
| Head, serpent | 9–10 → **13.5–15** | 8 → **33** |
| Head, eel | | 8 → **36** |
| Body segment, ridged | 2.7–6 → **4–9** (0.6 to 0.3 of the head) | 4 → **12** |
| Body segment, banded | | 4 → **11** |
| Node, bulb | 1.8–2.2 → **2.7–3.3** | 2 → **15** |
| Node, cluster | | 4 → **10** |

The head's detail sits inside its jaws' reach, so its skull grows exactly with its radius (pinned). The detail takes no
draws, so every look keeps its design and the draw after it (pinned). A creature is drawn round (the creatures' shape
rule), so the new parts are spheres, cones and cylinders: the serpent's brows, scutes, ridge, swept fins and glowing gills;
the eel's fan of frill spines, barbels and lit flank line; both jaws toothed and scaled, with the maw's glow running
deeper; the teeth stand clear of the skull (pinned). A ridged segment's scutes run in three rows down each flank and a
banded one's ring is studded and lit down its sides; neither has detail on its back (a node rides there; pinned at 55°
from the top). Each segment's detail sits inside its skin's old reach, so it fills its radius as before (pinned): scutes
on a banded segment would have set its reach and drawn it at 0.87 of its radius, from 0.96, so it has none.

**Distances:** `WEAVE_WIDTH` 90, `JAWS_GAP` 4.5, `CLOUD_STEP` 30 and the wake's puff 13.5 as designed. The cloud's puffs
each carry their own radius: the wake lays `WAKE_PUFF` (13.5), an ovarch's lob `LOB_PUFF` (9, as before). One change from
the design:

- **The coil's radius 70 → 75, not 105.** The design's own rule is that a distance from the boss's centre standing for a
  gap to its hull grows by the hull's growth: the head grows about 4.75, so the coil keeps its gap at 75. At 105 a ring
  takes longer than the coil's cooldown to go round at the leviathan's boost (120), so it charged before it had coiled
  round the player once. At 75 it holds about 90 out round a still player (from 85), and a puff laid on that ring
  reaches to about 76 from them (76 before). The harness agrees: at 105 the follower's band fails (26.8 hull a minute to
  the cloud, against at least 30) and the coil's body and cloud fall back to 0.3 hull a minute.

**Harness (sector 3, a minute a phase, six seeds), before → after:**

| Pilot | Before | After | Band |
|---|---|---|---|
| Strafer, hull a minute | 54.6 | 69.3 | at least 40 |
| Follower, hull a minute to the cloud | 48.1 | 35.0 | at least 30 |
| Ace, hull a minute (phases 1, 2, 3) | 0.0, 0.0, 1.1 | 0.0, 0.0, 1.1 | at most 10 |
| Body and cloud, phase 2 → phase 3 | 0.1 → 0.3 | 0.1 → 5.5 | phase 3 at least phase 2 |

The follower takes less from the cloud (fewer puffs along its path, each bigger), inside its band. In phase 3 the
strafer circles at the coil's range, where the coil's bigger puffs now reach its ring: the coil bites, as its band
asks. The ovarch's harness
is unchanged: its puffs are what they were.
