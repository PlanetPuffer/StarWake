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

## 4. What breaks

Dish, racks, gun and engines are pieces as a gunboat's are (`src/sim/pieces.js`): a hit takes the hull as always, and the piece its line meets is hurt as much out of its own `share` of the hull; that spent, it comes off. So no shot is wasted on a part. *(Proposed)*, but for the plates.

| Part | Share | Its loss |
|---|---|---|
| Hegemony: the gun's sliding muzzle | 0.25 | no more railgun; it uses the charge and the missile only |
| Hegemony: each of its 2 engines | 0.2 | one: half its turn. Both: 0.35 of its speed, no turn; the gun still fires down its nose |
| Hegemony: 3 plates a side | own hull 40 each | see below |
| Compact: the fan dish | 0.22 | no jamming, nothing of yours turned back, and its missiles follow 1 s instead of 4 |
| Compact: each rack of 3 drones | 0.12 | those still in it are gone |
| Compact: its engines, two sides | 0.2 | as above |

- **The plates** *(Owner; ruling)*. Three a side, over the waist; none at bow or stern. A heavy hit (12 or more at once: missile, rail, lance, cannon, mine) on a standing plate: the plate takes 70% of it, the hull 30%, and the plate blows off, whatever is left of it. Guns wear it as usual: a small hit is the plate's until its 40 is gone. The bare place takes 1.25 times. With two or three gone on a side, that side is its weak spot.
- **Dish off early:** the Compact's destroyer is a missile boat with a blind salvo and the penetrating missile; it comes nearer (300 to 500) and lets its drones out sooner. **Late or never:** it is beaten all the same; your missiles still count, since one in 20 s is turned.
- **Nothing left to fire** (gun off, and it has no chaser) cannot happen: the missile and the salvo cannot be shot off.

## 5. Its attacks

**Shared rules** *(Ruling where marked)*.
- One attack at a time a ship. *(Ruling)* In a group they take turns: one token a side for all destroyers alive; the next may start its warning 2.5 s after the last one's harm is over.
- Rest from the end of one attack to the next warning *(Proposed)*: 7 s in sectors 5 and 6, 6 s in 7 to 9, 5 s after. Never under 5.
- Whom: `markFor`, `restAfter`, `spend` of `src/sim/bossquarry.js`: mostly you, a quarter of them a squadmate, sooner whoever hurts it. Whoever has not been shot at for longest counts as nearer, so one who sits far off is chosen too.
- **The cap.** A weak pilot's ship is 100 hull and 100 shield (`src/sim/tuning.js`); with the thinnest shield listed (35, `arsenal.js`) 135 in all. A third is 45. Enemy damage grows to 1.30 times by sector 6 and stays (`difficulty`), so no attack may add up to more than 34 before scale on one ship. One that passes the shield is held to a third of the hull alone: 25. A test holds both, over every ship frame in the game; a frame with less hull lowers the figure, not the test.

| Attack | When | Warning | What comes | Harm before scale | Sector 5 / 6 and on |
|---|---|---|---|---|---|
| **H1 Railgun** | its mark within 700 and before its beam | the muzzle slides apart, the rail lights from the breech forward, 2.6 s; a thin orange lane from the muzzle follows its nose, then lies still for the last 0.9 s | the slug, at once, half width 2.5, 1,500 long; then its line burns 3 s | 28, and the burning 1.5 each half second you are in it, 6 at most a ship | 35 + 7 / 36 + 8 |
| **H2 Seismic charge** | someone has been 80 to 400 behind it, within 50 degrees of its stern, for 1 s | the charge drops off the chute, two orange lamps on it, fuse 1.5 s; then 0.35 s of silence | one ring, 5 thick, flat in the ship's own plane as it was rolled; out at 140 a second to 420 | 30, once | 37 / 39 |
| **H3 Big missile** | its mark 700 to 1,600 off | the cradle lights 1.2 s; the missile warning | speed 70, 30 hull; halfway to its mark (never nearer than 250) it opens into six; each chases 1.2 s at 0.6 rad a second, then flies straight, life 5 s | 5.5 each, 33 in all | 41 / 43 |
| **C1 Eight missiles** | in rotation | hatches lift in pairs, 1.2 s; the missile warning | eight, speed 95, turning 1.2 as any enemy missile (`ENEMY_MISSILE`), steered 4 s; at 60% of the way each jumps once, 45 along its line, in 0.2 s, never to nearer than 120 | 11 each, at most three at one mark; if there are fewer than three marks, all eight still come and those at one mark share 33 | 41 / 43 at most |
| **C2 Penetrating missile** | in rotation, after each C1 | the great hatch opens and its rim lights blue, 1.6 s; the missile warning, with its own word | one, speed 75, turning 1.0, 18 hull, 9 s | 25, past the shield to the hull | 31 / 33 |
| **C3 Yours turned back** | 20 s since the last, dish standing, a missile of yours within 500 | the dish lights 1.2 s before | the nearest one turns round on whoever sent it and flies on as an enemy's | its own, at most 25 | 31 / 33 at most |
| **C4 Jamming** | while its dish stands and you are within 900 | a line in the comms as it starts; the dish's face glows low | your radar shows snow: no dots but the destroyer's own | none | |
| **C5 Drones** | someone within 350 for 1.5 s; once a rack | the cells' lamps light 0.8 s | three a rack, one rack after the other, the Swarm's drone, 4 hull | 2 a pass, each drone at most 2 passes, then it flies off and burns out | 15 / 16 a rack at most, over 6 s or more |

- C1 to C5: C1 and C2 take turns; C5 takes a turn when it is due; C3 and C4 run beside them on clocks of their own, because neither hurts by itself. C3 never begins within 1.5 s of a missile's warning at you.
- **H1's slug goes through everything** *(Owner)*: rocks, wrecks, ships of either side, its own friends for full harm. It stops only on a planet or moon and in a capital's or station's hull. Its friends do not move out of the lane and it does not wait for them: leading it on to them is meant to work.
- **H1 is not the Ironmaw's** *(Owner)*. Shared: a bolt out of an open rail, `RAIL` and the world's `fireRail`. Different: the Ironmaw charges by banks, 6 s, 100 harm. Here two halves of the tip slide apart, the light runs forward along one rail, and after the shot separate embers drift and die along the line, thinner than the muzzle. No solid beam stays.
- **H2 is not a mine** *(Owner)*: nothing sets it off but its fuse, it cannot be shot, it does not hunt, it leaves nothing. The ring is harmless 5 above and below its plane: a step up or down clears it. It cuts its own friends for the same harm and breaks small rocks. It is not the pulse drone's shell (`emitWave`, `sim.rings`), which is a ball; the pool can be shared, the test for a hit is new: distance to the plane, and to the edge.
- **H3** shot before it opens takes all six with it.
- **C1 with the dish broken:** missiles in the air stop turning 1 s later, and new ones follow 1 s. They still jump.
- **C2** is drawn to flares as any missile is, and one shot from a rack of yours kills it. It carries no breach (`breach.js` is yours alone).
- **C4** never hides a missile warning, a lane, the objective's arrow or the arrow to the destroyer. Your squad is not hindered. Only one jams at a time; the nearest standing dish does.

**What you can do, by weapon.** None is needed; none is shut out.

| You bring | Against the Hegemony's | Against the Compact's |
|---|---|---|
| Pulse, carbine, needles | wear a plate, or its bow and stern; shoot H3 before it opens | the dish from ahead and above; C2 and the drones |
| Cannon, rail, lance | one plate a hit, then the bare side | dish in two or three hits |
| Beam | the bare side while it turns after you | a drone a second; the dish |
| Missiles, torpedoes | a plate each; two at the same side | send two: it turns one. Or fire from under 250: it has no time |
| Flak, bursts | the six after they open; the engines | the eight as they bunch; the drones |
| Mines | in its way: it turns slowly | the same; its drones set them off |
| Flares, decoys | H3 | C1 and C2 |
| A slow ship | lie off its beam: it turns 0.32 a second | shoot the salvo down: at most three at you with a squad |

## 6. Who fights whom

- **Each other's navy:** in a fleet battle they use the same attacks on ships of the other side, at `FLEET_FIRE` (3 times) as all fleet ships do; one in three attacks goes for a capital's part. The Compact's drones go for small ships only.
- **The Bloom:** both navies' fight it where the game already has them meet. C4 does nothing to it; C3 turns nobody's missiles but yours and your squad's. H1 cuts a whole pack.
- **Rogues:** a raid's ships shoot at it and it at them, by the same rule. The rogues' cruiser counts it as a big ship.
- **Your own side's** does all this for you, and answers no order. Its slug and its ring hurt you too, at half, and it does not fire while you are in its lane.

## 7. What is seen and heard

- **Far form:** under 3,000 triangles, no change that can be seen; until proven, drawn whole to 5,500 as the rogues' cruiser is.
- **Triangles.** The Compact's is 16,752 today, some 7,000 of them six racked drones. *(Proposed)* A racked drone is drawn without what its cell hides (its after half and underside), at most 400 each: 2,400. As it leaves, the Swarm's whole drone takes its place in the same step and pose, so that only what was hidden is new. Limit for each ship whole: 12,500 near, two draws, and one instanced draw for shots and embers. The Hegemony's has not been counted here.
- **Wreck:** it breaks across the waist in two pieces and burns out as a cruiser's do (`breakUp`, `comeApart` in `cruiser.js`), at a third of the size; its blast 25 within 40. The pieces fade out of your sight only.
- **Sounds**, from the library, each its own: the rail's rising whine and one flat crack; the charge's drop, true silence for 0.35 s (only the world's sounds, never voices or warnings), then a low thump; six small pops; eight soft hatch knocks and a tick at each jump; one long low note for the penetrating missile; the dish's rising hum; static while jammed.
- **Comms,** few words, each at most once a fight: "Destroyer on the field." "Its sides are bare." "Our radar is jammed. Break that dish." "It turned our missile." Nothing of it in the middle of the screen but the missile warning the game already has, for H3, C1 and C2.
- **Radar and names:** its own mark, between a gunboat's and a cruiser's in size. It reads DESTROYER.
- **Guide:** one page each in Ships (`src/sim/encounterfacts.js`, the list in `encounters.js`), open once met.
- **Medals and counts:** whatever a gunboat's kill counts for, the same; no new medal. Which counts there are was not looked up.

## 8. What it may cost

- The frame on High with three of them, a wave and all their attacks: at most 1 ms more than the same scene without, and under the 12 of the budget (`npm run gpuframe`).
- In the sim: nothing allocated a step; all three together at most 0.15 ms a step; `perf`, `fleetperf` and `squadronperf` hold with their limits as they are.
- *(Proposed, not measured)* All of this section. Pools fixed: 3 lanes with 24 embers each, 3 rings, 24 missiles, 18 drones.

## 9. What is shared, what is new

| Attack | Shared | New |
|---|---|---|
| H1 | `RAIL` / `fireRail`, a lane as `lineshot.js` lays it | through everything, the burning line |
| H2 | the pool `sim.rings` | flat ring, chute, silence |
| H3 | enemy missiles of `ordnance.js` | opens into six |
| C1 | the same; the hatches' rhythm as `launchdoors.js` | the jump, the steering that ends with the dish |
| C2 | the same; `pastShield` of `damage.js`; `flares.js` | none |
| C3 | the same pool: the missile changes `owner` and target | the turn itself |
| C4 | none was found in the game (searched `src/sim`, `src/ui` for radar and jam) | all of it, in the radar's drawing |
| C5 | the drone's drawing (`droneswarmview.js`) | a few that fly alone: the Swarm's own flock (`droneswarm.js`) is a formation of a whole boss and is not reused |

Turns and marks: `bossquarry.js`. Plates: a rule of its own in the new file.

## 10. The builds, in order

Each is one PR, off in play until build 5: until then only a debug key brings one (`src/input/debugkeys.js`). *Full* tier unless said.

1. **The two models.** Opus. `src/gen/shipkit/destroyers.js`, `src/render/destroyerview.js`, a shot scenario; round three redrawn in the game's kit, moving parts (muzzle, plates, hatches, fan, racks), far form, racked drones cut. Run `modelcheck` on both at rest and through every travel, `gpuframe`. Tests: `destroyermodel.test.js` (limits of section 7, muzzle and hatches clear of the hull). Film: each opening and shutting, all round, from the side too.
2. **The Hegemony's in flight and fight.** Opus. `src/sim/destroyer.js` (stats, flight, parts, plates, turns), `src/sim/destroyerhegemony.js`, small lines in `ai.js`, `world.js`. Tests: each attack's warning, cap and way out; a friend is cut; above and below the ring is safe; shot early, no six; plates. Film: all three attacks, a plate blown off, a kill from the bare side.
3. **The Compact's.** Opus. `src/sim/destroyercompact.js`, the radar's snow in `src/ui/radar.js` and `radarmodel.js`. Tests: shares of eight; dish off at once and in mid flight; one turned each 20 s, never under 1.2 s of warning; one jams of two; drones out once. Film: the same, with the dish broken half way.
4. **In fleets and at your base.** Opus. `battle.js`, `baseraiders.js`, your own side's rules. Run `battlesim`, `fleetperf`, `baseperf`. Film: a fleet battle with two of theirs and one of yours.
5. **In ordinary sectors, on for all.** Opus. `run.js` (weight, cap, stream), `tests/curvekit.js` (its work and harm). Run `npm run bands`, `squadmix` for each side, `perf`; the 100 seeds with and without of section 3; each weapon kind by itself: none under two thirds of the best one's time to break it; a player who sits off loses more often than one who fights. Film: one ordinary wave with one, from its coming to its end.
6. **Pages, sounds, comms, changelog.** Sonnet, *small*. `encounterfacts.js`, `encounters.js`, `messages.js`, `src/audio/sounds.js`. Run `encounterpages`, `soundevents`, `mix`. Film: none; the two pages as pictures.

Builds 2 and 3 use sounds the game has; 6 gives them their own.

## 11. Doubts about the drawing

- **The folded fan stands like a glasshouse from the side.** Build 1 lowers it: the drum under it 25% flatter, no lit panes on it when shut. If its approved outline from above changes at all, it goes back to the owner.
- **The open poses never went through `modelcheck`.** `round3.js` hands them out as `OPEN`, and the check reads `MODELS` only. Build 1 checks them, and every pose between, before anything else.
- The Hegemony's plate that blows off is drawn on the right only; all six must be able to.

## 12. Open with the owner

1. **May an enemy's railgun and ring hurt its own friends in full?** Our pick: yes; you can use it. (Your own navy's hurt you at half: section 6.)
2. **Your own navy's destroyer beside you in fleet battles, not in ordinary sectors?** Our pick: yes.
3. **Does the jamming take the whole radar, or only half its reach?** Our pick: the whole, within 900 of it, till the dish breaks.
4. **A pair in one wave from sector 9?** Our pick: yes, one sector in seven or so.
5. **Should the Bloom be able to capture one?** Our pick: no.
