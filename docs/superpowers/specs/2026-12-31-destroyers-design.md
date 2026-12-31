# The two navies' destroyers

**Status:** a design, not built. The look is approved (31 December 2026): "Yes destroyers look good now", round three, `docs/mockups/destroyers/round3.js` (`HD`, `CD`), sheets by `destroyers3.js`.

**In short.** A ship between a gunboat and a cruiser, one design a navy. The Hegemony's is a railgun with a hull round it, plated on its sides. The Compact's is a radar dish with missiles under it. Break the plates or the dish, or neither: any way wins.

Each line is marked: *(Owner)* their words or choice; *(Ruling)* the coordinating session's; *(Proposed)* this document's, a builder may tune it inside the bounds given.

## 1. What was asked

- *(Owner)* "a destroyer is something that we see less of than an ordinary ship, but we still have 2-3 in say a fleet battle, or 1 or 2 in regular fights."
- *(Owner)* Look: "I like H1 with how H2 opens its tip"; orange clear (`0xf07818`), not brownish. Compact: C1's body, C2's fan dish, arms short and blunt: "Reduce the horned effect on the body".
- *(Owner)* Railgun: "Sure burning line works. Make sure the railgun whilst shape looks similar to Ironmaw, the design should vary too to indicate difference."
- *(Owner)* Seismic charge: "ensure it differs enough from mines". Plates: "Add the plates".
- *(Owner)* Penetrating missile: "No one penetration as in it does it in rotation with the other attacks". Turning your missile: "make it so it's every 20s".
- *(Ruling)* One for each navy; none for the Bloom or the rogues. The attack is picked by where you are. In a group they take turns. Only one jams at a time.
- *(Owner)* Out: a hanging ring of missiles; friends all firing together.
- *(Owner, standing)* Any order, any weapon, any ship can win. They also go for squadmates and whatever hurts them. Sitting out must not pay. No single attack takes over a third of a weak pilot's healthy ship. A shot, its flame and its smoke are never wider than what it comes out of. Only super deadly warnings stand in the middle of the screen. Nothing is seen to appear or change as you fly near. Computer only. High plays smoothly.

## 2. The figures

Today's, from `ROLE_STATS` (`src/sim/ai.js`), `POINTS` (`world.js`), `WAVE_WEIGHT` (`run.js`), `HULL`, `CHASE` (`cruiserwave.js`). The two right columns are *(Proposed)*.

| | Gunboat | Dropship | Cruiser leading a wave | **Hegemony's destroyer** | **Compact's destroyer** |
|---|---|---|---|---|---|
| Length *(Ruling: about 100)* | under 20 | 44 | 320 to 360 | 100 | 100 |
| Hull, before the sector's scale | 140 | 240 | 1,250 Vigil, 1,050 Bombard | 480 | 420 |
| Shield | 60 | 100 | not looked up | 60 | 160 |
| Top speed | 50 | 42 | 28 | 36 | 40 |
| Turn (yaw, rad a second) | 0.8 | 0.9 | 0.2 | 0.32 | 0.4 |
| Pays, in all | 300 | 450 | 600 | 500 | 500 |
| Wave weight | 2 | not listed (1) | leads: the wave is 0.9 (Bombard) or 0.8 (Vigil) of its size | 7 | 7 |

- **Hull by sector:** the usual scale (`difficulty(s).hull`): 1.48 at sector 5, 1.60 at 6, then 0.06 a sector to 2.5. The shield follows whatever rule the other roles' shields do.
- **Weight 7** is work in proportion to a gunboat's (540 to 580 against 200) and one more for plates and parts. Bounds 6 to 9, set by the bands. As with the flyers, it is the first gun's work that counts.
- **Pay:** 380 for the ship, 120 for its parts (20 a plate; or 60 the dish, 30 a rack), each once. The ships it replaces pay about as much together: a sector's credits may not fall or rise by more than 5% (bounds 450 to 590, always between the dropship and the cruiser).
- **How long it lasts**, aimed at and to be measured: average hand 20 to 40 s, weak 45 to 75 s, good 12 to 25 s, once they shoot at it.
- **Its shape for hits** is boxes along the hull (`src/sim/hullboxes.js`), never one sphere: at 100 long a sphere would take shots 40 wide of it.
- **It flies** nose on its mark, slowly: the Hegemony's holds 350 to 600 off, the Compact's 450 to 750. Farther off than that it comes in at full speed. It keeps clear of bodies and of its friends' hulls by the shared rule (`bodyclear.js`). It never rams and never flees.

## 3. When you meet it

All *(Proposed)* but the counts, which are the owner's.

| Where | From | How many | In place of |
|---|---|---|---|
| Ordinary sectors in a navy's space, space and planet skies high enough for it, never on foot of a ground fight | sector 5 (gunboats come at 4, cruisers at 4) | in 40 of 100 sectors one; from sector 8 in 60 of 100, and in a quarter of those two, in one wave from 9 | ships of the same weight, 7 each, gunboats and frigates first |
| Border sectors | the same | the same odds once; the navy by the wave's own sides | the same |
| Fleet battle, the rival's side | whenever there is one | 2; 3 from sector 9. One comes with the capital, the others with later waves | the first: the gunboat and the frigate of `BATTLE_ESCORT` (`battle.js`). The others: 7 of weight |
| Fleet battle, your own side (you fly for that navy) | the same | 1; 2 from sector 9 | your capital's `BATTLE_ESCORT` pair |
| An attack on your base, the ships above | sector 7 | 1 | the heavies of one group (`baseraiders.js`, `HEAVIES`) |

- **Never:** in the wave a cruiser or an elite leads, a boss's sector, a rogue sector or raid, a duel, the home landing strip. A Bloom pilot meets both navies' at the same odds.
- **Cap:** `WAVE_CAP` 2. At most three alive at once in any scene, both sides counted.
- **A wave has room for it** only if at least 4 of weight is left for others. If not, the sector has none. Check first what a wave weighs at sector 5: this was not looked up.
- **No wave is harder by more than 10%** in the average hand's harm taken or time, over 100 seeds with and without; the bands are never loosened. If it is, raise the weight, then lower the odds, then report.
- The draw has its own stream, `rng.fork('destroyers')`, last, so no other draw shifts.
- It jumps in as any big ship does, or is loaded with the sector; it is drawn whole from the first frame.
- **Captured by the Bloom: no** *(Proposed)*. Its fight is its fan and its gun; grown over, both would go.
