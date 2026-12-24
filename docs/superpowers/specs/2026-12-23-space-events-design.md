# Space events and close calls

Designed 2026-12-23, awaiting the owner. Pictures: `docs/mockups/space-events/` (three stills and `flare.mp4`), made in the
game with a prototype. Marks: *(Owner)* said by the owner; *(Proposal)* awaits approval; *(Ruling)* a detail settled here;
"measured" means scripted pilots flown in the sim, the same sectors with and without the event (§5).

*(Owner, 2026-12-23)* "I also like your point 1, 2, 4, 5": 4 is **space that does things** (a solar flare you hide from
behind rocks, a comet whose tail is cover, an ice storm that hides everyone), 5 is **close calls you can feel**. Not
approved, so not here: slow motion at a kill.

# The owner's questions

1. **How hard should the flare hit?** *Pick:* caught in the open, it takes your whole shield and a third of your hull. From
   full you always live; under a third of your hull you die. Behind a rock it takes nothing.
2. **A surprise, or shown on the route card?** *Pick:* a surprise, with 6 to 10 seconds of warning. The card already says
   "Star corona" or "Ringed giant", and a pilot learns what those can do. The other twists pay you; an event does not.
3. **How often?** *Pick:* rare, in two of every three sectors that can have one. In a run to sector 9 that is
   0.7 events on average for a side's pilot, and one for a pilot with no side (route cards picked at random, 1,500 runs).
4. **Keep the ice storm?** *Pick:* yes, built last, and dropped if you find it dull. It is the weakest of the three: it is fair,
   but going dark in it did not pay for our scripted pilots (§5).

# The design

## 1. Rules for all three *(Proposal)*

| | Solar flare | Comet | Ice storm |
|---|---|---|---|
| **Where** | Star corona | Asteroid belt, wreck field | Ringed giant |
| **Warning** | 10 s | 8 s | 6 s |
| **Lasts** | about 8 s, 2.5 of them on you | about 45 s | 30 s |
| **Does** | Burns whatever is not in a shade | Hides whatever is in its tail; its head kills | Nobody sees past 200 units |
| **You do** | Get behind a rock | Duck into the tail | Fight close, watch for engine flames |

- **The same for everyone**: you, wingmen, raiders, creatures and capital ships.
- **A nebula has none**: its clouds are cover already.
- **When**: from sector 3, one a sector at most, 6 s into a middle wave, never the first or the last. Drawn on its own
  stream from the sector's seed, so no other draw moves *(Ruling)*.
- **What it never meets, and why**:
  - a boss, a duel or a rival flight: those are tests of you against them, and luck should not decide them;
  - a fleet battle, a capital raid or a Bloom incursion: already the fullest scenes, for the eye and for the GPU;
  - a sector with something to protect (station, freighter): it cannot hide, so you would lose it to the weather;
  - a sector with a twist, or with a planet below: one surprise at a time.
- **Words**, at most two lines: a centre card as it begins ("SOLAR FLARE / Get behind a rock"), a status line while it lasts, and one
  word by the crosshair. No new button. Always "solar flare" in full: "flares" are your decoys, and an ion storm is a twist.

## 2. The three events

### Solar flare (`solar-flare.jpg`, `flare.mp4`)
- **Warning.** The star brightens, gold wind streams from it, and behind every big rock lies a **dark, calm shaft**: no
  streaks, no glow. That is the rule, seen. By the crosshair: "HIDE · 7", counting down.
- **It comes** out from the star at 420 units a second, and burns for 2.5 s as it passes. In a shade: "IN SHADE · 2", counting to when it
  is safe to leave. In the open: "BURNING". Out in it for half the time, half the harm.
- **The shade** is behind any rock of radius 12 or more, 7 of its radii long; also behind hulks, moons and capital ships.
- **There is always time.** Measured over 60 coronas: the nearest shade is 212 units off as a rule, 498 at worst. Ten seconds
  at cruising speed is 600.
- **Pilots** (raiders, wingmen) fly to the nearest shade and hold their fire. You may share a rock: a short truce.
  Some do not make it: 14% to 43% of raiders were caught. **Creatures** do not know, and nearly all burn.
- **Your capital ship** casts the biggest shade. The flare drops its screens and quiets its guns for 5 s, and never
  touches its hull bar *(Ruling)*.
- **The clever pilot** comes out first: everyone who was caught has no shield left.

### Comet (`comet.jpg`)
- A lump of dirty ice, 45 units in radius, crosses the sector 200 units to one side of you at 80 units a second, its tail 1,000
  long. It breaks the rocks in its way, and kills what it touches.
- **The tail is a sandstorm in space**, by the planet's own rule: nothing sees in or out, locks drop, missiles lose you. By
  the crosshair: "HIDDEN". Firing does not give you away while you are in it *(Ruling, as in a sandstorm)*.
- **Raiders** do not seek it; one that strays in is as hidden as you are. Everyone steers round the head.
- **The clever pilot** rides it at cruising speed to let the shield come back, and leaves it behind someone.

### Ice storm (`ice-storm.jpg`)
- Blowing ice closes in. You see ships to 200 units and so do they. Radar, locks and aim end there too, both ways.
- **A boosting ship's flame shows to 400**, yours as well. That is the whole game of it: boost and be seen, or go dark.
- It harms nothing. The rocks do: a ringed giant has the most.
- **The clever pilot** hunts the flames. Wingmen keep to 200 units of you.

### Dropped
None. An ice storm that also slowed ships was thought of and left out: being slow is not fun, and it would need more words.

## 3. Close calls *(Proposal)*
- **What counts**: passing within **8 units** of a hull and not touching it for 0.35 s after.

  | You pass | Only if |
  |---|---|
  | A rock (radius 6 or more), a hulk, a capital ship | You fly at 1.3 times your cruising speed or more: boosting |
  | A ship | You close at 100 units a second or more |
  | A missile | It was after you, and missed |

- **What you feel**: a whoosh on the side it passed, a small roll of the view, and the boost gauge ticks up by **15**. No words, no score,
  no credits.
- **It cannot be farmed.** The same thing pays once in 20 s, and nothing pays within 0.8 s of the last. At the very best
  that is 19 a second, and boosting burns 40.
- **It never interrupts aim.** The view only rolls about the crosshair, so what you aim at stays under it, and it does not
  roll at all while you fire. The ship itself is never moved.
- **Reduced motion**: no roll. The whoosh and the gauge stay.
- **Yours only**: enemies and wingmen get nothing *(Ruling)*.

## 4. What it costs to draw
Measured on an M2 Pro with `npm run gpuframe`, 1728x1000 at ratio 2, the view at its dearest, with the event and without.
Other work ran on the machine, so read these as close, not exact.

| ms a frame | High: without → with | Budget, High | Low: without → with | Budget, Low |
|---|---|---|---|---|
| Solar flare | 5.8 → 6.7 | +1.0 | 1.2 → 1.7 | +0.5 |
| Comet, inside its tail | 5.3 → 6.4 | +1.5 | 1.0 → 1.5 | +0.5 |
| Ice storm | 5.4 → 7.4 | +2.0 | 1.1 → 1.9 | +0.8 |

All stay well under the 12 ms limit. Nothing is drawn or worked out when there is no event. A close call costs nothing to draw.

**The flare has no shadow map.** The eight nearest rocks count as balls. The glow in the sky, the wind's streaks and the light on
ships all ask the same short sum whether a rock stands between them and the star. The comet's tail is ten steps through the sandstorm's
own noise; the ice is the fog every sector already has, one veil and blowing streaks.
The first try cost 5 ms on High for the flare and 4.5 for the comet; noise from a texture and fewer steps brought both down.

## 5. Is it fair?
Measured on GitHub: sectors 4, 5, 8 and 12, an average and a good scripted pilot, alone and with three wingmen, 30 or 40 sectors a figure,
426 to 438 events met for each line. "Knows" hides, uses the tail, or goes dark; "does not" just fights on.

| | Damage taken in the sector, against no event | Its range | Time to clear |
|---|---|---|---|
| **Flare**, knows | ×1.06 | 0.77 to 1.38 | ×0.97 |
| **Flare**, does not | ×1.27 | 0.93 to 1.71 | ×0.96 |
| **Comet**, knows | ×0.98 | 0.82 to 1.09 | ×0.99 |
| **Comet**, does not | ×0.99 | 0.88 to 1.11 | ×0.99 |
| **Ice**, knows (never boosts) | ×1.02 | 0.77 to 1.28 | ×1.01 |
| **Ice**, does not | ×0.93 | 0.72 to 1.09 | ×1.02 |

- **The flare itself** took 0.55 to 0.63 of hull and shield together in the open, and 0 to 0.06 from a pilot who hides.
- **Lives**: of 160 pilots who could die, 147 lived with no flare, 145 when they hid and 144 when they did not. Comet: 148,
  144 and 143. Ice: 140, 134 (knows) and 142.
- **The ice storm's trick does not pay yet.** The pilot who never boosted was hit more in sector 8 (×1.15 to ×1.28 for the good one), because
  slow ships are easier to hit. Seeing 300 units and not 200 changed nothing. So the storm does not tell you to go dark; it is a fair change of
  scene, no more, until someone flies it.
- **Close calls**: 0.3 to 3.5 a minute. A pilot who boosts all he can spends at most one point more of his time boosting (38% to 39%),
  even when weaving between rocks for it. The one who circles a rock gets 0.3 to 2.1 a minute.
- **The bands do not move.** The difficulty curve's tests passed on the prototype, but they fly sectors with no event in them,
  so PR 2 adds its own (§6).

**Not measured**: the tail as a refuge (our pilots were in it a second or two at a time, so its gain is unproved); a sector with your capital ship
in it; events on a slower Mac; and whether any of it is fun.

**One cold reader** (a fresh Sonnet, shown the pictures twice) knew what to do in each, more from the words than from the scene, and found the film the
clearest by far. After the first look the flare's rock was made black, the counts were added and the comet's head was redrawn. After the second, "FLARE · 3" became "HIDE · 3", and
the lights in the ice became flames with ships in front of them; nobody has read those last two cold.

## 6. Building it
Four small PRs, each with its changelog entry. The prototype is branch `space-events-try`: never to be merged, but its sim rules (`src/sim/spaceevents.js`),
look (`src/render/spaceevents.js`), measuring (`tests/tools/spaceevents.mjs`) and picture tools are there to take from. Delete it after PR 4.

1. **Close calls**, on their own. Tests: each kind counts at 8 units and not at 9; a touch pays nothing; the same rock pays once in 20 s; circling
   one rock for two minutes never adds up to endless boost; no roll while firing or under reduced motion.
2. **The solar flare**, with the frame all events share: the draw, the warning, the words. Tests: the same seed gives the same event; none in any sector of
   §1's list; a ship in a shade takes nothing and one in the open lives from full; a shade can be reached in time in 200 seeded coronas;
   over 30 seeds a pilot who hides takes at most a tenth more damage than with no flare.
3. **The comet.** Tests: nothing sees in or out of the tail, both ways; locks drop; the head's path passes 200 units to one side of you, and everyone steers round it.
4. **The ice storm.** Tests: sight, locks and aim end at 200 both ways, and at 400 for a boosting ship; radar the same. The prototype's radar does
   not do this yet, as its picture shows.

Each of 2 to 4 adds its scene to `npm run gpuframe` and keeps to §4's budget. The whoosh, the flare's roar and the storm's hiss are made with the sound
builds' own tools.
