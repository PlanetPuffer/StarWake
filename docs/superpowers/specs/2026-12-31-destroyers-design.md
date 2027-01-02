# The two navies' destroyers

**Status:** builds 1 to 6 of section 10 are built (see the "Built" sections). They come in ordinary sectors, in fleet battles and with attacks on the base. Their guide pages, own sounds and comms came in build 6. The look is approved (31 December 2026): "Yes destroyers look good now", round three, `docs/mockups/destroyers/round3.js` (`HD`, `CD`), sheets by `destroyers3.js`.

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
- *(Owner)* The Compact's drones: "they just attack right? Nothing fancy like the swarm. And they pretty much hover around shooting, instead of flying and strafing." And: "Make the drone last a bit longer too. Otherwise they are kind of useless? Or let the ship drop more drones?" *(Ruling)* Both.
- *(Owner, agreed)* How often you meet one (section 3). A wave at most 10% harder. The railgun and the ring hurt its own friends in full. Your own navy's flies with you in fleet battles only. Jamming takes the whole radar near it until the dish breaks. The Bloom cannot capture one.

## 2. The figures

Today's, from `ROLE_STATS` (`src/sim/ai.js`), `POINTS` (`world.js`), `WAVE_WEIGHT` (`run.js`), `HULL`, `CHASE` (`cruiserwave.js`). The two right columns are *(Proposed)*.

| | Gunboat | Dropship | Cruiser leading a wave | **Hegemony's destroyer** | **Compact's destroyer** |
|---|---|---|---|---|---|
| Length *(Ruling: about 100)* | under 20 | 44 | 320 to 360 | 100 | 100 |
| Hull, before the sector's scale | 140 | 240 | 1,250 Vigil, 1,050 Bombard | 860 | 920 |
| Shield | 60 | 100 | none | 60 | 160 |
| Top speed | 50 | 42 | 28 | 36 | 40 |
| Turn (yaw, rad a second) | 0.8 | 0.9 | 0.2 | 0.32 | 0.4 |
| Pays, in all | 300 | 450 | 600 | 500 | 500 |
| Wave weight | 2 | not listed (1) | leads: the wave is 0.9 (Bombard) or 0.8 (Vigil) of its size | 7 | 7 |

- **Hull by sector:** the usual scale (`difficulty(s).hull`): 1.48 at sector 5, 1.60 at 6, then 0.06 a sector to 2.5. The plates' 40, the parts' shares and the drones' hull grow with it. The shield is scaled and comes back as every role's does (`ROLE_STATS`, `createDamageable`).
- **Weight 7** was work in proportion to a gunboat's (540 to 580 against 200) and one more for plates and parts. With the hulls since raised the work is 920 and 1,080, so by that reckoning it would be higher. Bounds 6 to 9, set by the bands. As with the flyers, it is the first gun's work that counts.
- **Pay:** 380 for the ship, 120 for its parts (20 a plate; or 60 the dish, 30 a rack), each once. The ships it replaces pay about as much together: a sector's credits may not fall or rise by more than 5% (bounds 450 to 590, always between the dropship and the cruiser).
- **How long it lasts**, aimed at and to be measured: average hand 20 to 40 s, weak 45 to 75 s, good 12 to 25 s, once they shoot at it and not at its drones. If it is too easy or too hard, change its hull or how often it attacks, never the harm of one blow.
- **Its shape for hits** is boxes along the hull (`src/sim/hullboxes.js`), never one sphere: at 100 long a sphere would take shots 40 wide of it.
- **It flies** nose on its mark, slowly: the Hegemony's holds 350 to 600 off, the Compact's 450 to 750. Farther off than that it comes in at full speed. It keeps clear of bodies and of its friends' hulls by the shared rule (`bodyclear.js`). It never rams and never flees.

## 3. When you meet it

All *(Proposed)* but the counts, which are the owner's.

| Where | From | How many | In place of |
|---|---|---|---|
| Ordinary sectors in a navy's space, with a wave in space; never in a ground fight, so never in a planet's sky (see build 5) | sector 5 | one in 40 of 100 sectors; from sector 8 in 60 of 100, and in a quarter of those two, in two different waves | 8 of its wave's weight, gunboats and frigates first |
| Border sectors | the same | the same odds once; the navy by the wave's own sides | the same |
| Fleet battle, the rival's side | whenever there is one | 2; 3 from sector 9. One comes with the capital, the others with later waves | the first: the gunboat and the frigate of `BATTLE_ESCORT` (`battle.js`). The others: 14 of weight each (`DESTROYER_WEIGHT.theirs`) |
| Fleet battle, your own side (you fly for that navy) | the same | 1; 2 from sector 9 | none: your capital's `BATTLE_ESCORT` pair comes too. The second: 1 of weight (`DESTROYER_WEIGHT.ours`) |
| An attack on your base, the ships over the planet | sector 7 | 1 | the heavies: none comes while it is up, and it fills 3 places of those its attack may have up at once (`baseraiders.js`, `BIG`) |

- **Never:** in the final wave (a cruiser or an elite leads it), in the wave with a bounty's ace, a boss's sector, a rogue sector or raid, a duel, the home landing strip. A Bloom pilot meets both navies' at the same odds.
- **Cap:** `WAVE_CAP` 1. The first of two may still be alive when the second comes. In a fleet battle three a side, five in all at the most.
- **How the draw gets to 40 and 60.** They are the result, not a first throw that is then refused. One throw a sector at 0.40 (0.60 from 8). It then takes a wave that weighs at least 10, so that 2 are left beside it: by `waveSize` the four waves weigh 9, 10, 12, 13 at sector 5 and 10, 12, 13, 15 from 6, so there is always one before the last. A wave without a lone elite is taken first. Where every one has an elite, it takes that elite's place: the elite flies as a plain ship. A second throw, at 0.25 from sector 8, gives the second one another wave by the same rule.
- **What leaves the wave:** whole groups until 8 are free, gunboats and frigates first, then the heaviest; what is freed over 8 comes back as darts.
- **Counted** with `planWaves`, 2,000 seeds a line, boss-less sectors of a navy's space, before groups are taken out:

| Sector | Has one | Has two | Took an elite's place (of all sectors; with a bounty) |
|---|---|---|---|
| 5 | 40.9% | 0 | 6.0% (12.4%) |
| 6 | 40.0% | 0 | 3.9% (8.0%) |
| 8 | 61.1% | 14.7% | 20.2% (29.8%) |
| 9 | 60.5% | 14.8% | 18.6% (27.9%) |

- **No wave is harder by more than 10%** in the average hand's harm taken or time, over 100 seeds with and without; the bands are never loosened. If it is, raise the weight, then lower the odds, then report.
- The draw has its own stream, `rng.fork('destroyers')`, last, so no other draw shifts.
- It jumps in as any big ship does, or is loaded with the sector; it is drawn whole from the first frame.
- **Captured by the Bloom: no** *(Proposed)*. Its fight is its fan and its gun; grown over, both would go.

## 4. What breaks

Dish, racks, gun and engines are pieces as a gunboat's are (`src/sim/pieces.js`): a hit takes the hull as always, and the piece its line meets is hurt as much out of its own `share` of the hull; that spent, it comes off. So a shot at one of these parts is never wasted. The plates are not pieces: they keep harm off the hull. *(Proposed)*, but for the plates.

| Part | Share | Its loss |
|---|---|---|
| Hegemony: the gun's sliding muzzle | 0.25 | no more railgun; the charge, the missile and the small guns are left |
| Hegemony: each of its 2 engines | 0.2 | one: half its turn. Both: 0.35 of its speed, no turn; the gun still fires down its nose |
| Hegemony: 3 plates a side | own hull 40 each | see below |
| Compact: the fan dish | 0.22 | no jamming, nothing of yours turned back, and its missiles follow 1 s instead of 4 |
| Compact: each rack of 3 drones | 0.12 | those still in it are gone, and it lets out no more |
| Compact: its engines, two sides | 0.2 | as above |

- **The plates** *(Owner; ruling)*. Three a side, over the waist; none at bow or stern. The shield takes a hit first; what gets past it meets the plate. If that is 12 or more at once (missile, rail, lance, cannon, mine; 12 at every sector), the hull takes 30% of it and the plate blows off, whatever was left of it: the other 70% is lost, and buys the bare place. Less than 12 wears the plate alone, till its 40 (times the sector's scale) is gone; what is over goes to the hull. The bare place takes 1.25 times. With two or three gone on a side, that side is its weak spot.
- **Dish off early:** the Compact's destroyer is a missile boat with a blind salvo and the penetrating missile; it comes nearer (300 to 500) and lets a rack out at someone within 500 after 0.5 s. **Late or never:** it is beaten all the same; your missiles still count, since one in 20 s is turned.
- **It always has something to fire:** the big missile, the salvo, the penetrating missile and the small guns cannot be shot off.

## 5. Its attacks

**Shared rules** *(Ruling where marked)*.
- One attack at a time a ship. *(Ruling)* In a group they take turns: one token a side for all destroyers alive; the next may start its warning 2.5 s after the last one's harm is over.
- Rest from the end of one attack to the next warning *(Proposed)*: 7 s in sectors 5 and 6, 6 s in 7 to 9, 5 s after. Bounds 4 to 8: this is the first number to tune.
- **When two fit.** The Hegemony's: the charge, then the railgun, then the big missile; never the same twice in a row while another fits. The Compact's: a full rack when someone is close, else C1 and C2 by turns; beyond 900, C2 alone.
- **No safe place** *(Ruling)*. Within 1,600 of it at least one attack reaches you, whatever is broken and on whatever side you are: the Hegemony's big missile from 300 to 1,600 and its small guns inside 500; the Compact's penetrating missile from 0 to 1,600. Farther off it comes in; with its engines gone it cannot, and whoever stays beyond 1,600 cannot hurt it from there without coming back. *(As built for the Hegemony's, ruled 1 January 2027)* The missile goes only at a mark it can reach: one that sits still, up to about 1,500 off ahead of it, 1,300 beside it and 1,000 behind it. One who sits still at 1,600, on whatever side, is under fire within 15 s, for the ship comes in or turns to him. One who flies straight off is let go, the ship after him, and shot at as soon as he slows. One who circles it is shot at within 6 s. With its engines gone it can neither come in nor turn, so a mark that sits still farther behind it than the missile reaches is safe: that is what breaking the engines earns.
- **Small guns, both ships** *(Ruling: that there are some)*. Four: one on each flank, one above, one below, so that one or two bear on any place. The drawing (`round3.js`) names no turrets: they fire out of small ports flush in the hull, a flash and a bolt, nothing added to the look. Each fires at the nearest it can see within 500: a bolt of 2 before scale, 240 a second, 1.5 degrees of spread, one each 1.5 s, also between and during the attacks. They wear on you: to be measured, 0.5 to 1.5 hull a second for one who sits still at 300. They cannot be shot off and are not in the cap below.
- Whom: `markFor`, `restAfter`, `spend` of `src/sim/bossquarry.js`: mostly you, a quarter of them a squadmate, sooner whoever hurts it. Whoever has not been shot at for longest counts as nearer, so one who sits far off is chosen too.
- **The cap** *(Ruling)*. The thinnest ship is the Interceptor (`src/sim/progress.js`): hull 75, 71 with its Slipstream perk, and the Rapid shield's 35: 106 to 110. Enemy damage grows to 1.30 times by sector 6 and stays (`difficulty`). So no attack, all its parts together (slug and burning line, all six, all eight; all of a ship's drones over any 6 s), does more than **27** before scale to one ship: 35 after it, a third. One that passes the shield is held to a third of the hull alone: **18**, 23 after it. A test works both out from every ship frame, shield and perk in the game; a thinner ship lowers the harm, not the test.

| Attack | When | Warning | What comes | Harm before scale | Sector 5 / 6 and on |
|---|---|---|---|---|---|
| **H1 Railgun** | its mark within 700 and within 20 degrees of its nose | the muzzle slides apart, the rail lights from the breech forward, 2.6 s; a thin orange lane from the muzzle follows its nose, then lies still for the last 0.9 s | the slug, at once, half width 2.5, 1,500 long; from 0.5 s after it its line burns for 3 s | 21, and the burning 1 each half second you are in it, 6 at most a ship: 27 | 26 + 7 / 27 + 8 |
| **H2 Seismic charge** | someone has been 80 to 400 behind it, within 50 degrees of its stern, for 1 s | the charge drops off the chute, two orange lamps on it, fuse 1.5 s; then 0.35 s of silence | one ring, flat in the ship's own plane as it was rolled; out at 140 a second to 420; it cuts whatever part of a ship is within 5 of its plane, above or below: every ship but a capital (§6), a freighter and a cruiser too | 27, once | 33 / 35 |
| **H3 Big missile** | its mark 300 to 1,600 off, on any side, and not out of its reach as he flies now | the cradle lights 1.2 s; the missile warning | speed 90, turning 1.0, 55 hull, life 10 s; halfway to its mark, or at 250 from it if that comes first, or 7 s old if neither has come, it opens into six, evenly round a cone of 12 degrees; each flies 110, chases 1.2 s at 0.6 rad a second, then flies straight, life 8 s | 4.5 each, 27 in all | 33 / 35 |
| **C1 Eight missiles** | its mark within 900 | hatches lift in pairs, 1.2 s; the missile warning | eight, speed 95, turning 1.2 as `ENEMY_MISSILE`, but life 10 s (950); steered 4 s; at 60% of the way each jumps once, 45 along its line, in 0.2 s, never to nearer than 120 | 9 each at one, two or three on one mark; more than three share 27 | 33 / 35 at most |
| **C2 Penetrating missile** | its mark within 1,600, on any side; after each C1 | the great hatch opens and its rim lights blue, 1.6 s; the missile warning, with its own word | one, speed 85, turning 1.0, 18 hull, life 19 s (1,615) | 18, past the shield to the hull | 22 / 23 |
| **C3 Yours turned back** | 20 s since the last, dish standing, a missile of yours within 500 | the dish lights 1.2 s before | the nearest one turns round on whoever sent it and flies on as an enemy's | its own, at most 27 | 33 / 35 at most |
| **C4 Jamming** | while its dish stands and you are within 900 | a line in the comms as it starts; the dish's face glows low | your radar shows snow: no dots but the destroyer's own | none | |
| **C5 Drones** | a rack is full and someone is within 350 for 1.5 s; the second rack 10 s after the first | the cells' lamps light 0.8 s | three a rack, six in the air at most; they spread out and hover round their ship, turn to face you and fire small aimed bolts | 2 a bolt, one each 3.2 s a drone: six do 24 at most in any 6 s | 30 / 31 at most in any 6 s |

- Letting a rack out is a turn; the drones then fire by themselves beside the other attacks. C3 and C4 run beside them on clocks of their own, because neither hurts by itself. C3 never begins within 1.5 s of a missile's warning at you.
- **H1's slug goes through everything** *(Owner)*: rocks, wrecks, ships of either side, its own friends for full harm. It stops only on a planet or moon and in a capital's or station's hull. Its friends do not move out of the lane and it does not wait for them: leading it on to them is meant to work.
- **H1 is not the Ironmaw's** *(Owner)*. Shared: only the look of a bolt out of an open rail. The world's `fireRail` hits you and your wing alone, so the hit is new. Different: the Ironmaw charges by banks, 6 s, 100 harm. Here two halves of the tip slide apart, the light runs forward along one rail, and after the shot a thin line of burning metal breaks up from the muzzle on into small embers that drift and die along the line, thinner than the muzzle. No solid beam stays.
- **H2 is not a mine** *(Owner)*: nothing sets it off but its fuse, it cannot be shot, it does not hunt, it leaves nothing. A step up or down clears the ring: with your whole ship more than 5 from its plane you are safe. It cuts its own friends for the same harm and breaks small rocks. It is not the pulse drone's shell (`emitWave`, `sim.rings`), which is a ball; the pool can be shared, the test for a hit is new: distance to the plane, and to the edge.
- **H3** shot before it opens takes all six with it.
- **C1 with the dish broken:** missiles in the air stop turning 1 s later, and new ones follow 1 s (C2 as well; it then flies straight). They still jump.
- **C5, how they fly** *(Owner)*. They attack, no more: no passes, no ramming, no latching, no formation. Each has a place of its own 40 to 150 from the ship's hull, flies there at 45, drifts gently in it and turns at 1.5 rad a second. First bolt 2 s after it is there, then at whoever is nearest within 350 of it, 220 a second, 2 degrees of spread. They never leave their ship: fly off and you are rid of them. They stay until they are shot; when the ship dies they go dead at once and drift.
- **C5, how much they take** *(Ruling)*. Hull 62 before the sector's scale, class `armoured`, no shield. The stock pulse gun does 8 bolts of 10 a second (`arsenal.js`, `pulse.l1`), and energy counts once on armour: 92 hull at sector 5, 99 at 6, 107 at 8, so 1.2 to 1.4 s held on one; the best pulse gun (192 a second) 0.5 to 0.8 s. **Any one explosive hit takes a drone whole**, a direct one or a blast's (`damageKind`): a rocket (45), a flak burst (48) or a mine (50) would not at every sector by harm alone. A blast takes every drone in it.
- **C5, more of them** *(Ruling)*. 20 s after the last drone of a rack is gone the rack is full again, and lets out three more when someone is close. For the last 3 s of the 20 the new ones are seen to come up out of the hull into their cells, lamps dark until they sit. **Shoot the racks off and no more come:** that is the way to stop them; the comms and the guide say so.
- **C2** is drawn to flares as any missile is, and one shot from a rack of yours kills it. It carries no breach (`breach.js` is yours alone).
- **C4** never hides a missile warning, a lane, the objective's arrow or the arrow to the destroyer. Your squad is not hindered. Only one jams at a time; the nearest standing dish does.

**What you can do, by weapon.** None is needed; none is shut out.

| You bring | Against the Hegemony's | Against the Compact's |
|---|---|---|
| Pulse, carbine, needles | wear a plate, or its bow and stern; shoot H3 before it opens | the dish from ahead and above; C2; the drones, which hang still |
| Cannon, rail, lance | one plate a hit, then the bare side | dish in two or three hits |
| Beam | the bare side while it turns after you | the drones one by one; the dish |
| Missiles, torpedoes | a plate each; two at the same side | send two: it turns one. Or fire from within 170: a missile of 140 to 150 is there before the 1.2 s of its dish are over |
| Flak, bursts | the six after they open; the engines | the eight as they bunch; the drones |
| Mines | in its way: it turns slowly | the same; its drones set them off |
| Flares, decoys | H3 | C1 and C2 |
| A slow ship | lie off its beam: it turns 0.32 a second | shoot the salvo down: at most three at you with a squad |

## 6. Who fights whom

- **Each other's navy:** in a fleet battle they use the same attacks on ships of the other side, at `FLEET_FIRE` (3 times) as all fleet ships do; one in three of H1, H3, C1 and C2 goes for a capital's part; the ring, the drones and the small guns never do. The Compact's drones go for small ships only.
- **What the dish turns:** the enemy's turns missiles of yours, your squad's and, in a fleet battle, your side's small ships'. Your own navy's turns those of the other side's small ships and destroyers on whoever fired them. None turns a capital's or a cruiser's, or anything of the Bloom's. Your own navy's jams nobody.
- **The Bloom:** both navies' fight it where the game already has them meet; H1 cuts a whole pack.
- **Rogues:** a raid's ships shoot at it and it at them, by the same rule. The rogues' cruiser counts it as a big ship.
- **Your own side's** does all this for you, and answers no order. Its slug and its ring hurt you too, at half, and it does not fire while you are in its lane. Its great missile and the six pass you by, as every missile of your side's does.

## 7. What is seen and heard

- **Far form:** at most 6,000 triangles, drawn with the same moving parts. As built: Hegemony 5,907, Compact 5,446.
- **Triangles.** At most 14,000 near (the hull; engine flames, 904 a ship, are on top). As built: Hegemony 12,803 near with its flames (hull 11,899), Compact 13,564 (hull 12,660). A racked drone is drawn without what its cell hides (390; at most 400). As it leaves, the Swarm's whole drone takes its place in the same step and pose, so that only what was hidden is new. Two draws a ship, and one instanced draw for shots and embers.
- **Wreck:** it breaks across the waist in two pieces and burns out as a cruiser's do (`breakUp`, `comeApart` in `cruiser.js`), at a third of the size; its blast 25 within 40. The pieces fade out of your sight only.
- **Sounds**, from the library, each its own: the rail's rising whine and one flat crack; the charge's drop, true silence for 0.35 s (only the world's sounds, never voices or warnings), then a low thump; six small pops; eight soft hatch knocks and a tick at each jump; one long low note for the penetrating missile; the dish's rising hum; static while jammed.
- **Comms,** few words, each at most once a fight. Nothing of it in the middle of the screen but the missile warning the game already has, for H3, C1 and C2.
  - "Destroyer on the field.": an enemy's has arrived.
  - "Its sides are bare.": the second plate of one side is gone.
  - "Our radar is jammed. Break that dish.": the snow begins.
  - "It turned our missile.": the first of yours or your squad's to be turned.
  - "More drones. Shoot the racks off.": a rack lets out its second three.
- **Radar and names:** its own mark, between a gunboat's and a cruiser's in size. It reads DESTROYER.
- **Guide:** one page each in Ships (`src/sim/encounterfacts.js`, the list in `encounters.js`), open once met. The Compact's says: no racks, no more drones.
- **Medals and counts:** whatever a gunboat's kill counts for, the same; no new medal. Places: `sim.defeated` and `sideDefeats` (`world.js`), the rows of `encounters.js`, `encounterfacts.js`, `POINTS`. Drones pay and count nothing: they come back.

## 8. What it may cost

- The frame on High in a fleet battle with five of them (three and two), all drones out and their attacks: at most 1 ms more than the same scene without, and under the 12 of the budget (`npm run gpuframe`). Build 4 measures it; if High does not hold it says so, and the number of them is then the owner's to decide. The drones in the air are one instanced draw.
- In the sim: nothing allocated a step; all five together, 30 drones and their bolts with them, at most 0.25 ms a step; `perf`, `fleetperf` and `squadronperf` hold with their limits as they are.
- *(Proposed, not measured)* All of this section. Pools fixed, for five ships: 5 lanes with one burning line each, 5 rings, 40 missiles, 30 drones (six a ship), 60 small bolts (some 28 of the guns and 15 of the drones fly at once).

## 9. What is shared, what is new

| Attack | Shared | New |
|---|---|---|
| H1 | a lane as `lineshot.js` lays it | the hit through everything on every side (`fireRail` meets only you and your wing), the burning line |
| H2 | the pool `sim.rings` | flat ring, chute, silence |
| H3 | enemy missiles of `ordnance.js` | opens into six |
| C1 | the same; the hatches' rhythm as `launchdoors.js` | the jump, the steering that ends with the dish |
| C2 | the same; the `pastShield` parameter of `applyDamage` (`damage.js`); `flares.js` | none |
| C3 | the same pool: the missile changes `owner` and target | the turn itself |
| C4 | nothing | all of it, in the radar's drawing. Call it `snow`: `jam` is already a gear jamming (`world.js`) |
| C5 | the drone's drawing (`droneswarmview.js`) | hovering in a place by the ship, turning to face, firing, the rack filling: the Swarm's flock (`droneswarm.js`) is a formation and is not reused |
| Small guns | enemy bolts | four ports, each with its own mark |

Turns and marks: `bossquarry.js`. Plates: a rule of its own in the new file.

## 10. The builds, in order

Each is one PR, off in play until build 5: until then only a debug key brings one (`src/input/debugkeys.js`). *Full* tier unless said.

1. **The two models.** Opus. `src/gen/shipkit/destroyers.js`, `src/render/destroyerview.js`, a shot scenario; round three redrawn in the game's kit, moving parts (muzzle, plates, hatches, fan, racks), far form, racked drones cut. Run `modelcheck` on both at rest and through every travel, `gpuframe`. Tests: `destroyermodel.test.js` (limits of section 7, muzzle and hatches clear of the hull). Film: each opening and shutting, all round, from the side too.
2. **The Hegemony's in flight and fight.** Opus. `src/sim/destroyer.js` (stats, flight, parts, plates, turns), `src/sim/destroyerhegemony.js`, small lines in `ai.js`, `world.js`. Tests: each attack's warning, cap and way out; a friend is cut; above and below the ring is safe; shot early, no six; plates; with gun and engines gone, one who sits still at any place within 1,600 is hurt. Film: all three attacks, a plate blown off, a kill from the bare side.
3. **The Compact's.** Opus. `src/sim/destroyercompact.js`, the radar's snow in `src/ui/radar.js` and `radarmodel.js`. Tests: shares of eight; dish off at once and in mid flight; one turned each 20 s, never under 1.2 s of warning; one jams of two; six drones at most, hovering by their ship, 24 at most in any 6 s, dead with it; a rack full again after 20 s, never once it is shot off; one explosive hit a drone; dish and engines gone, nobody within 1,600 is safe. Film: the same, with the dish broken half way, and a rack seen to fill.
4. **In fleets and at your base.** Opus. `battle.js`, `baseraiders.js`, your own side's rules, what the dish turns. Run `battlesim`, `fleetperf`, `baseperf`. Film: a fleet battle with two of theirs and one of yours. Measure the frame and the step with three and two (section 8).
5. **In ordinary sectors, on for all.** Opus. The hulls are done (Built, below). `run.js` (weight, cap, stream, the wave it takes), `tests/curvekit.js` (its work and harm). Run `npm run bands`, `squadmix` for each side, `perf`; the count of section 3 as a test (40 and 60 within 3); the 100 seeds with and without of section 3; each weapon kind by itself: none under two thirds of the best one's time to break it; a player who sits off loses more often than one who fights. Film: one ordinary wave with one, from its coming to its end.
6. **Pages, sounds, comms, changelog.** Sonnet, *small*. `encounterfacts.js`, `encounters.js`, `messages.js`, `src/audio/sounds.js`. Run `encounterpages`, `soundevents`, `mix`. Film: none; the two pages as pictures.

Builds 2 and 3 use sounds the game has; 6 gives them their own.

## Built: build 1

The two models, drawn only: no run brings one yet.

- **Where:** `src/gen/shipkit/destroyers.js` (shapes, fittings, `MUZZLES`), `src/render/destroyerview.js` (near and far form, parts shot off and thrown off), `npm run shot -- destroyers --side compact|hegemony`, `docs/mockups/destroyers/built.js` (beside the approved round three), `tests/destroyermodel.test.js`.
- **Checked:** `modelcheck` clean on both at rest and through every travel; every muzzle and hatch has a clear way out.
- **Frame** (`gpuframe`, best of 5, High / Low): two destroyers 5.2 / 1.5 ms against 4.7 / 1.0 without; from afar 4.7 / 1.0. Where the far form takes over, 0.082% of the picture changes.
- **Making a shape** (best of 3 fresh processes, on a busy machine): all slices under 8 ms but one of each near form (Hegemony 10, Compact 9.4), both in the kit's shared finishing, not in these drawings; under 6 ms once warm.

## Built: build 2

The Hegemony's destroyer flies and fights. **How it is met today:** by the debug key Tab+F2 alone, in space: it jumps in 800 ahead of you with its nose your way; again brings another. No sector, fleet battle or base attack brings one (builds 4 and 5).

- **Where:** `src/sim/destroyer.js` (what both navies' share: hull boxes, plates, parts, ports, turns), `destroyerhegemony.js` (its flight), `hegemonyattacks.js` (the choice of attack, the railgun), `seismic.js` (the charge), `bigmissile.js` (the great missile), `smallguns.js`. Drawn by `src/render/destroyerview.js`, `slugline.js`, `seismicring.js`, `greatmissile.js`; its missiles' trails by `ribbons.js`, which every missile's trail now uses.
- **To see it:** `npm run shot -- destroyer-flies`, `destroyer-rail`, `destroyer-charge`, `destroyer-missile`, `destroyer-guide`.

**Rulings as it was built**
- Its great missile opens at 7 s old if nothing else has opened it, so it never flies past its mark whole.
- It takes 55 to bring down: an average hand with a stock gun does it about six times in ten.
- It is let go only at a mark it can reach as he flies now. What counts is how fast he draws away along the line, half as much again for one who crosses, never more than his speed. So one who circles is shot at within 6 s, and one who flies straight off is let go (section 5).
- Your own navy's great missile and its six pass you by, as every missile of your side's does. Its slug and its ring do you half.
- The charge's ring and the slug meet every ship but a capital: freighters and the wave's cruiser too.
- One of your own side begins no slug or ring that would catch you as you fly now (a quarter of the way you go is allowed for turning), and makes another attack meanwhile. Once begun, it goes on. Its side's ships no destroyer waits for (section 5).
- Its small guns go for the nearest of whoever fights its side (rogues too), never for its own side's, one unseen or a capital's part.
- The Bloom neither takes one nor wakes its wreck (`untaken`, in its role's figures).
- One that jumps away ends its attack and its side's turn as one that dies does.
- Of the great missiles, only one that opens comes round again at a mark that dodged it; a great rocket dodged flies on, as it did before.
- The plates lie lapped and lean ahead, so the plate that a shot meets is told by the lean: before, a fifth of what is seen of one counted for its neighbour.
- A small missile's trail is drawn in 32 steps, a great one's in 64: all 48 trails at once then take 0.10 ms on the CPU, where 64 for each took 0.14.

**How often it hits** (`destroyershots.mjs`, `railshots.mjs`: 100 of each, harm before the sector's scale; the cap is 27)

| Attack | Pilot | Hurt | Harm each | At most |
|---|---|---|---|---|
| Railgun, from 300 / 600 | flies straight on | 84 / 100 | 17.6 / 21.0 | 21 |
| | weaves | 7 / 12 | 1.5 / 2.5 | 21 |
| | leaves the lane as it lies still | 0 / 0 | 0 | 0 |
| Charge | sits on its tail | 98 | 26.5 | 27 |
| | weaves | 79 | 21.3 | 27 |
| | climbs or dives | 0 | 0 | 0 |
| Great missile | flies straight on | 98 | 26.5 | 27 |
| | turns hard as it opens | 2 | 0.2 | 9 |
| | shoots it, average hand, stock gun | 40 (60 shot down whole) | 10.3 | 27 |

**No safe place.** A pilot who keeps still at 26 places round it (eight round about, eight above, eight below, overhead and underneath), its engines whole:

| Off | Longest till it shoots at him | Longest till he is hit |
|---|---|---|
| 300 | at once (small guns) | 5.9 s |
| 700 | 2.6 s | 13.4 s |
| 1,100 | 5.2 s (behind it) | 19.1 s |

**Frame** (`gpuframe`, High): the six just opened 5.6 ms, with main's trails 5.5; the Arsenal's volley of 24 missiles 5.6 against 5.7; a barge's rockets 7.3 against 7.2. The first great missile of a run adds at most 1.4 ms to its frame, so it is not warmed up beforehand.

**Left for later builds:** its own sounds and the rest of its comms (6), the guide page's words on its three attacks (6), its weight, cap and sectors (5), fleets and bases (4).
- **Two looks made again** (1 January 2027). *The slug's line* (`src/render/burningline.js`, one draw of 1,201 strips a line): a thin thread of white-hot metal that cools through orange to a dull red and breaks up from the muzzle on into small soft embers, never further off the lane than the 2.5 it harms, gone as the harm ends. *The missile's opening*: a hard flash 54 across for 0.15 s, 40 bolts flung out in a ring, the shell thrown after them, and the six flying out as six lights to a flower 32 out in 0.4 s and back over 0.6 s (`PETAL.flower` in `bigmissile.js`). *(Ruling)* The flower is flown, not only drawn: what is seen, shot at, marked and hit is one place. It lies on top of the way each steers, so they arrive when and where they would have. A pilot who flies on or turns is hit as before (98, 2 of 100), and one who shoots as often (40, with 60 brought down whole), but for 10.3 a missile over all instead of 7.6, since the six are no longer bunched in front of the shots that opened them; accepted. On a pilot who flies in it may open far nearer than 250: of 52 opened within 180 of him 28 hurt him, for 9.2 each, against 26 and 13.0 had it stayed whole, so the flower is as wide there. `npm run shot -- destroyer-looks --gpu`: both from 200, 400 and 600 off.

## Built: build 3

The Compact's destroyer flies and fights with all five: its eight missiles (C1), its penetrating one after each salvo and alone beyond 900 (C2), its drones (C5), and beside them, while its dish stands, yours turned back (C3) and jamming (C4). **How it is met today:** by the debug key Tab+F4 alone, in space. No sector sends it yet. Only a Hegemony pilot is its foe there: a Compact pilot is fired on by nothing and turns nothing back.

**C3, yours turned back**, and **C4, jamming**, stand beside its attacks while its dish does. C3 measured (`tests/tools/salvoshots.mjs --attack turnback`, 100 tries each, sent at 145 from 180 to 500 off): one alone is turned in 91 or 92; of two, one is turned in 93 and the other strikes; one from within 170 is never turned. Of the turned ones 35 in a hundred strike a pilot who flies straight on, 47 one who turns hard from 2 s off, none one who lets his flares go, for its cap of 27. C4: your radar is snow within 900, but for that ship's mark and the missiles on you.

- **Where:** `src/sim/destroyercompact.js` (its flight, the choice of attack, the salvo), `destroyerflight.js` (the flight both navies share), `destroyer.js` (boxes, parts, ports, turns, `inOrder`, `stepTurn`), `ordnance.js` (the jump, the steering that ends), `deckdrones.js` (its drones), `src/render/destroyerview.js` (its hatches), `deckdroneview.js` (the drones).
- **To see it:** `npm run shot -- destroyer-salvo --sheet`, `destroyer-turnback`, `destroyer-jam`, `destroyer-drones`.

**Rulings as it was built**
- The jump comes when 40% of the way left at the launch is still to go. It moves the missile 45 in the 0.2 s, straight on, and is cut short at 120 off its mark, or not made.
- A missile counts its own jump in when it leads its mark. Without that it passed ahead of everyone who flew straight on.
- It steers for 4 s from the end of its climb. So one who still turns after that is missed.
- The shares: the one it is after gets three, you never more than three while another is in reach, the rest go by turns to the others. What nobody else can take goes back to the one it is after. A lone mark gets all eight, which share 27.
- With the dish gone, a missile still climbing turns for 1 s after its climb. The ship's death or its jump away counts as the dish gone.
- With no room for eight in the pool of missiles it does not launch.
- It never backs off, as the other navy's (build 2): who comes nearer than 450 is not kept away.
- The Bloom neither takes one nor wakes its wreck.
- A drone's 45 is its way beside the ship, which carries them along. Their places are fixed in the world's axes, 102 to 150 from its middle (they do not turn with it). They slide straight out to 66 first.
- "Within 350" (500 with the dish gone, after 0.5 s and not 1.5) for a rack is from the ship's middle to open it, and from the drone to fire. They fire on small ships only.
- A drone takes no side's lean (a quarter of the hull as shield, where the spec says none). It is nobody's kill, whoever shot it: no score, count, drop, squadmate's log or wreck for a brood (`uncounted`, asked once, in `hurt`; no other role has it). No Rider and no waker of wrecks takes one (`untaken`).
- Opening a rack takes its turn among the attacks, so the second may come later than 10 s.
- A drone is drawn cheaply from 470 off, where the change does not show.

**How often C1 hits** (`salvoshots.mjs`, 100 salvos each, from 450 to 850 off on any course, harm before the sector's scale; the cap is 27)

| Pilot | Salvos that went | Hurt | Struck, of eight | Harm a salvo | At most |
|---|---|---|---|---|---|
| flies straight on | 97 | 46 | 3.7 | 12.6 | 27 |
| turns hard, the nearest 2 s off | 95 | 5 | 0.4 | 1.2 | 27 |
| shoots them, average hand, stock gun | 96 | 17 | 0.3 | 1.1 (7.0 shot down) | 13.5 |
| lets go his flares | 96 | 26 | 0.5 | 1.8 | 6.8 |

**C2, the penetrating missile** (`BREACH` in `src/sim/destroyercompact.js`; `salvoshots.mjs --attack breach`, 100 each, from 450 to 1,550 off on any course, harm before scale; the cap past the shield is 18): flies straight on, 50 hit, 9.0 a missile; turns hard, 46, 8.3; shoots at it, none, every one brought down; lets his flares go, none. *(Ruling)* "One shot from a rack" is a missile of yours that meets it on its way, or any one shot of 18; lighter shots add up (three of the stock gun).

Those it misses on a straight course fly away from it: 950 is as far as a missile goes. **With the dish gone**: one who flies straight on is hurt by 13 of 99, one who turns by none, one who shoots by 4 of 100, one who uses flares by 9 of 97.

**A whole fight, with its drones** (sector 8's harm, a level 3 Wayfarer in open space, 12 seeds, no missiles of yours; straight and weaving fly past it for 60 s and do not shoot; weak, average and good shoot until it dies or 180 s pass)

| Pilot | Harm a minute (without drones) | Harm in all | Drones | Small guns | Eight | Penetrating | Rams | Destroyed, from the first hit (without drones) |
|---|---|---|---|---|---|---|---|---|
| straight | 96 (116) | 96 | 12% | 17% | 46% | 24% | 1% | not shot at |
| weaving | 44 (73) | 44 | 5% | 2% | 40% | 53% | 0 | not shot at |
| weak | 179 (88) | 305 | 31% | 42% | 12% | 8% | 7% | 101 s (40 s); 10 of 12 |
| average | 76 (59) | 18 | 24% | 76% | 0 | 0 | 0 | 13.1 s (11.9 s); 12 of 12 |
| good | 26 (26) | 2 | 0 | 100% | 0 | 0 | 0 | 2.7 s (2.7 s); 12 of 12 |

A rack fills again 20 s after the last of its three is dead. In 40 s against one who does not shoot, none does; the weak hand sees 0.6 a fight.

**One who shoots the dish first** (`compactfight.mjs --aim dish`, the same 12 seeds; the tool gives the table above with `--aim middle`): weak 151 a minute, 125 s, 8 of 12 destroyed; average 90, 16.3 s; good 23, 2.7 s. The sooner and farther rack of a ship with no dish changes none of these, nor 48 seeds: once its dish was gone no weak pilot was ever more than 327 off, and it counts only for one who stays 350 to 500 off.

**An average and a good hand broke both far sooner than section 2 aims at:** mended since, see "Built: the hulls and the pay" below.

**Why a turned missile strikes one who turns hard more often than one who flies straight:** it is an ordinary missile, which lives 6 s. Every one that missed ran out of that life (60 of 60 straight, ending 122 off; 48 of 48 turning, ending 54 off). One who flies on draws it out; one who circles stays within its reach. Left as it is.

**Time of a step** (ms, mean, before the drones): empty space 0.012, one Compact's 0.017, one of each 0.018.


## Built: build 4, step 1 (fleet battles)

Each navy's destroyers fight in a fleet battle, on both sides: the rival's 2, your own side's 1, one more each from sector 9. **In play since build 5:** every battle brings them; only the tests and tools that compare say `destroyers: false`. Without them a battle is the same to the last bit as before they were built (`simtrace.mjs`, two battles, three seeds each). Attacks on your base: step 2, below.

- **Where:** `src/sim/battle.js` (how many, when), `fleetjobs.js` (`makeRoom`: what gives way), `world.js` (`bringDestroyer`, `bringLater`, who is hurt), `destroyer.js` (`AT_CAPITAL`, the turn at a capital's part).
- **To see it:** the debug key Tab+X, in flight.
- **To measure it:** `tests/tools/destroyerwar.mjs`, the same seeds with them and without.

**Rulings as it was built**
- "Later ships" are a side's reserve, which its bays send out all battle long. It has no waves with times of their own. So each later destroyer takes some of the reserve's weight and jumps in at its station, the second at 45 s, the third at 120 s. Battles last some 6 to 8 minutes, so nearly all see all of them.
- **What leaves the reserve** (70 to 74 of weight, 60 ships): for the rival's second, 14 of weight: 4 frigates, 4 gunboats, 2 darts; for its third 14 more: a gunboat and 12 darts, for no more heavy ones may go. For your second, 1: two frigates, and a dart comes in. A frigate weighs 1, like a dart. In waves the weight stays 7 (section 2).
- **Where they fight** (`STATION` in `battle.js`): a destroyer leads out ahead of its fleet. Its station is 850 off its capital's middle, a third of the way to the other capital and the rest over that way (the first, and the third 300 beside it) or under it (the second). A capital's turrets reach 500 from where each stands, so whoever fights one there is out of both capitals' turrets. It jumps in there, or at the nearest clear spot: no rock, hull or body, and no ship within 180. It follows its mark up to 100 off its station; 200 off, as the station moves with the capitals, it goes back to within 50; with nobody to fight its nose is on the enemy's capital. Before, each jumped in 400 off its capital and stayed 400 to 630 off it, under its turrets.
- The third attack of every three that can harm a part is the one for the capital. With no part in its sight, that turn waits for one.
- A great missile's way is judged from the point where it turns in, not from the ship's middle. This holds for a lone one too.
- No Bloom fleet battle exists to bring one to. Its count is 0.

**Measured:** see "Why they made battles harder" under the next heading.

- **They hardly touch the capitals:** under 1% of the harm to parts is theirs. The great missile seldom arrives: the cruisers burn most of them down.
- **The rival's die fast when you go for them;** a Compact one of yours outlives most battles.

## Built: the hulls and the pay

- **Hulls 860 and 920** (were 480 and 420), shields as they were. `tests/destroyerlasts.test.js` holds section 2's times; `tests/tools/destroyerduel.mjs` measures them.
- **Why a good hand needed 2.7 s:** nothing was counted twice. Every bolt of a level 5 pulse gun hits a ship that size, some 300 a second off 930 to 1,000 of hull and shield: dead before its first pass. So the hull was raised, and no cap put on a volley.
- **Parts** keep their shares of the hull.
- **Pay:** a dish 60, a rack 30, a plate 20, once each, into the score; the wing's share is a quarter, as of a kill. No combo, and none raised, or the ship's own 380 would be multiplied. Nothing for one lost with the ship, nor for one of your own side.

**One pilot against one, sector 8, the stock gun, 24 seeds, from the first hit, shooting at it alone** (before: 12 to 24 seeds)

| Pilot | Hegemony, before | now | a part off first | Compact, before | now | a part off first |
|---|---|---|---|---|---|---|
| weak | 46 s | 96 s | 10 of 24 | 40 s | 95 s | 24 of 24 |
| average | 13.7 | 31.8 | 22 | 12.1 | 33.0 | 23 |
| good | 2.9 | 14.0 | 24 | 2.7 | 14.5 | 24 |

- **The weak hand misses its aim** of 45 to 75 s: 96 and 95, and only 10 of 24 finish the Hegemony's. With one hull the three hands stand some 1 : 2.3 : 7 apart, so a hull that gives the weak 75 s gives the good some 11 and the average some 25.
- **With the Compact's drones shot at too** (each hand goes for the nearest) an average hand needs some 48 s, and a weak one often does not finish in four minutes. No hull meets the aims both ways; section 2 asks for the first.
- **Gun by gun** (average hand, 16 seeds, seconds, Hegemony / Compact): pulse 32 / 30, beam carbine 31 / 28, arc caster 70 / 63, scatter gun 15 / 21, needlegun 26 / 33, rail 34 / 39, ricochet 40 / 48, mass driver 39 / 49, acid sprayer 23 / 21. The arc caster alone is far slower.
- **Explosives alone**, no gun: there is no explosive gun, and a second weapon waits for its charges. A good hand needs 52 s (mines) to 148 s (flak) against the Hegemony's, 94 to 170 against the Compact's, and never does it with the swarm; an average one does it with mines only.

**Why they made battles harder, and what was done** (the same 96 seeds in every cell, the average hand; `destroyerwar.mjs`; battles won, their minutes, harm to you a minute)

| Sector, you fly for | Without: won, min, harm | Before: won, min, harm | Stations, weight 7 for all | Stations, 4 of yours, 11 of theirs | Stations, 1 of yours, 14 of theirs | **As it is:** the same, and your gunboat and frigate come too | Chance of so big a gap by luck |
|---|---|---|---|---|---|---|---|
| 8, Compact | 45, 6.7, 89 | 32, 7.1, 83 | 37, 7.0, 85 | 31, 7.1, 86 | 31, 6.9, 83 | **56, 6.7, 80** | 0.12 |
| 8, Hegemony | 59, 7.2, 131 | 42, 7.1, 178 | 62, 7.2, 133 | 60, 7.5, 126 | 60, 7.5, 126 | **65, 7.3, 127** | 0.39 |
| 10, Compact | 36, 6.7, 105 | 29, 6.6, 99 | 26, 6.7, 103 | 29, 7.0, 97 | 35, 6.7, 99 | **43, 6.7, 82** | 0.23 |
| 10, Hegemony | 46, 7.3, 164 | 14, 6.7, 265 | 30, 7.1, 159 | 39, 7.6, 152 | 42, 7.5, 145 | **50, 7.5, 128** | 0.64 |

- **The aim** (harm and length at most 10% above, no fewer wins than chance gives) is met in all four rows. Harm to you is 3 to 22% lower.
- **Before, in sector 8 the Compact's wins missed it** (31 against 45, chance 0.02): your own destroyer stood in for your gunboat and frigate. With yours alone 32 won of 96, with the rival's alone 47. So your pair now comes beside it, and the rival's destroyer still takes its pair's place.
- **They may make battles a little easier:** every row is above, none by more than chance. The four together are 214 won of 384 against 186, and that gap is chance only 1 time in 40. The rival's first lives some 22 s in sector 8 when you fly for the Compact; yours outlives the battle.

- **Before, they kept you under their capital's guns.** Flying for the Hegemony in sector 10 those turrets did 97 a minute to you with them and 56 without. With one of the rival's alive they did 118 to 135, with none 46 to 51.
- **An earlier reading here was wrong:** what was counted as the rival capital's own harm was its named pilots'. Theirs went up too (79 against 38). The destroyers' own fire was 27, and their drones' 3.
- **Out at their stations** (section 3) that is gone: 60 from the turrets against 56, 35 from the named pilots against 38.
- **The field's limit was a fault, but not the cause:** the Compact's drones raised it though they take no room. Mended. The field at its fullest was 95% of its most, once 100%.
- **How the measured pilot picks:** the average hand turns every 20 s from the nearest open part of a capital or cruiser to the nearest ship, whatever its kind, and back. It does not look for a destroyer or avoid one, but a tough one near stays the nearest for long. A person would be drawn the same way, but can also lead it off or leave it.

## Built: build 4, step 2 (attacks on your base)

A navy's attack on your base brings one destroyer from sector 7, over the planet. The Bloom's and the rogues' bring none. **In play since build 5:** only the tests and tools that compare say `destroyers: false`.

- **Where:** `src/sim/baseraiders.js` (`BIG`: when, its room, its place), `basespace.js` (it comes; it is kept), `baseboth.js` (the record of a fight on the ground and over it), `pieces.js` (what had come off it).
- **To see it:** Tab+A twice from sector 7 (the second time the fight is over the planet too), and climb: a raid's is the first to come, an assault's or a siege's comes once the attack is 45 s old and there is room for it.
- **To measure it:** `basefight.mjs --kind space`, and the same seeds with `--without-destroyers` beside it.

**Rulings as it was built**
- **Its weight.** An attack over the planet has no sum of weight: it has places, 4 to 6 raiders up at once in an assault, and sends the next as one falls. So its weight is places: it fills 3, and no heavy raider comes while it is up. In an assault or a siege the next 3 places are held for it from 45 s on; in a raid, which has 4 in all, it is the first to come. A heavy one already there fights on.
- **As their other raiders it comes at half:** half the hull and plates, half the harm (its drones too), and 15% of the pay, its parts' too. Its drones pay nothing, as anywhere.
- **It stays over the planet,** never in the air or on the ground. It comes in 900 to 1,150 out their way and 300 to 480 over the base. Its flight turns it out of the planet's air whoever it is after.
- **Go down and come up again,** and it is where you left it, with what you had shot off it; its drones are in their racks again. Killed once, it does not come again.
- **What it does to your base's pieces:** the walls, turrets and houses are never in its reach. It is never sent at the satellite, but a slug of its railgun that meets the satellite harms it by the graze of any such slug. Its ring and its missiles do nothing to it. The Compact's dish jams your radar only near it, as anywhere.

**Measured** (`basefight.mjs`, the usual base, 48 seeds a cell, without / with; the aim is an attack at most 10% harder)

| Attack, hand | Sector | Won of 48 | Seconds to win | Harm to you a minute | The same, for the whole fight |
|---|---|---|---|---|---|
| raid, weak | 8 | 48 / 48 | 116 / 108 | 73 / 79 | +1% |
| raid, weak | 12 | 48 / 48 | 106 / 99 | 67 / 75 | +5% |
| raid, average | 8 | 48 / 48 | 99 / 94 | 72 / 78 | +3% |
| raid, average | 12 | 48 / 48 | 94 / 90 | 71 / 79 | +7% |
| assault, weak | 8 | 45 / 47 | 224 / 219 | 115 / 102 | -13% |
| assault, weak | 12 | 46 / 45 | 212 / 206 | 97 / 96 | -4% |
| assault, average | 8 | 48 / 47 | 196 / 197 | 99 / 88 | -11% |
| assault, average | 12 | 48 / 48 | 193 / 194 | 90 / 84 | -6% |
| assault on the ground and above, average, always up | 8 | 48 / 48 | 239 / 243 | 67 / 52 | -21% |
| the same | 12 | 48 / 47 | 243 / 241 | 65 / 59 | -10% |

- **A raid is a little harder a minute** (8 to 12%) and sooner over, so a whole one does you 1 to 7% more harm. In sector 12 it is just past the aim by the minute, not by the fight.
- **An assault is a little easier.** The 3 places it fills hold the heavies and light ships that would else be there: some 3.7 raiders up, not 4.2.
- **Sieges,** the usual base, 48 fights a row, won with it and (without it); things broken of yours the same way. They too are a little easier with it, never harder by more than one fight in 48:

  | Hands | sector 8 | sector 12 |
  |---|---|---|
  | weak, in space | 90% (77%); 6.8 (7.9) | 92% (92%); 6.3 (8.0) |
  | average, in space | 98% (94%); 3.9 (5.4) | 100% (94%); 4.2 (4.5) |
  | average, above while the ground fights too | 98% (94%); 1.4 (2.5) | 96% (98%); 2.0 (1.9) |

**The base bands with it on:** under build 5.

## Built: build 5 (a navy's ordinary sectors)

`src/sim/destroyerwaves.js` (`withDestroyers`), the last step of `planWaves` on a random stream of its own; `sectorOptions` in `run.js` switches it (`destroyers: true`; a sector made by hand in a test has none unless it says so). Fleet battles and attacks on a base bring theirs unasked.

**Rulings as it was built**

- **The sector:** space sectors that end on a last wave. None in a sector with a boss, on a planet's way down or in its sky, in an escort, a defence, an intercept or a raid. Planets' skies are left out (below).
- **How often:** of 100 sectors that can have one, 40 from sector 5 and 60 from sector 8, a quarter of those with two, never both in one wave.
- **The wave:** one before the last, of weight 10 or more, with that navy's ships in it; never one with a bounty's ace, an elite wave's ships or the rogues, nor the first of a jump trap, which is flown there.
- **Weight 8** (7 as first built). Whole groups leave till 8 are free, gunboats and frigates first, then the heaviest; what is freed past 8 comes back as darts. A wave with a lone elite is taken only where no other will do, and then it stands in the elite's place.
- **A sector without one is the same to the last bit** (`simtrace.mjs` against the base: with the switch off, 32 of 32 fights the same; with it on, every one that differs has a destroyer in its first line that does).

**Measured: the whole sector flown, the pulse gun, 100 sectors each that have one** (`destroyersectors.mjs`, at weight 7), with / without. The last column but one is its wave's harm with one over without, and the range it lies in.

| Navy, sector | Hand | Won | Harm a minute | Its wave, seconds | Its wave's harm | It stood |
|---|---|---|---|---|---|---|
| Hegemony, 5 | weak | 0% / 2% | 309 / 301 | 127 / 266 | 0.34 (0.25 to 0.46) | 101 s |
| | average | 65% / 56% | 212 / 211 | 57 / 84 | 0.64 (0.48 to 0.83) | 34 s |
| | good | 91% / 97% | 272 / 180 | 33 / 45 | 1.10 (0.60 to 1.67) | 11 s |
| Hegemony, 8 | weak | 0% / 0% | 286 / 302 | 175 / 331 | 0.32 (0.24 to 0.39) | 134 s |
| | average | 47% / 43% | 248 / 215 | 101 / 136 | 0.88 (0.45 to 1.52) | 47 s |
| | good | 90% / 88% | 248 / 202 | 47 / 66 | 0.83 (0.55 to 1.34) | 13 s |
| Hegemony, 12 | weak | 0% / 0% | 298 / 312 | 193 / 351 | 0.30 (0.22 to 0.38) | 159 s |
| | average | 33% / 29% | 241 / 247 | 120 / 214 | 0.57 (0.34 to 0.91) | 59 s |
| | good | 92% / 82% | 200 / 220 | 59 / 82 | 0.59 (0.49 to 0.73) | 17 s |
| Compact, 5 | weak | 1% / 0% | 355 / 357 | 182 / 290 | 0.51 (0.40 to 0.64) | 188 s |
| | average | 19% / 29% | 304 / 286 | 77 / 110 | 0.83 (0.50 to 1.38) | 45 s |
| | good | 88% / 87% | 292 / 243 | 38 / 49 | 0.77 (0.57 to 1.03) | 13 s |
| Compact, 8 | weak | 0% / 0% | 336 / 361 | 258 / 401 | 0.42 (0.32 to 0.53) | 204 s |
| | average | 10% / 5% | 297 / 301 | 145 / 172 | 0.77 (0.62 to 0.94) | 63 s |
| | good | 76% / 74% | 305 / 269 | 62 / 67 | 1.50 (0.98 to 2.02) | 22 s |

- **Its wave is shorter for every hand, and mostly does less harm.** Only a good hand may find it over the 10%: 1.10 against the Hegemony's at 5 and 1.50 against the Compact's at 8, both with a range too wide to say.
- **These pilots are weaker than people:** the weak one wins next to none of these sectors, with or without.
- **Flown again at weight 7:** the good hand over 400 sectors each, and the Compact's at 12 over 100. Against the Compact's at 8 its wave really is more harmful, by more than 10%:

| Navy, sector | Hand | Won | Harm a minute | Its wave, seconds | Its wave's harm | It stood |
|---|---|---|---|---|---|---|
| Hegemony, 5 | good | 96% / 98% | 190 / 181 | 32 / 45 | 0.82 (0.62 to 1.13) | 11 s |
| Compact, 8 | good | 72% / 74% | 310 / 263 | 61 / 71 | 1.36 (1.08 to 1.58) | 22 s |
| Compact, 12 | weak | 0% / 0% | 384 / 361 | 236 / 388 | 0.68 (0.43 to 1.08) | 241 s |
| | average | 5% / 4% | 289 / 287 | 165 / 235 | 0.72 (0.50 to 1.00) | 87 s |
| | good | 62% / 65% | 282 / 281 | 76 / 88 | 1.01 (0.71 to 1.53) | 29 s |

- **Flown at weight 8, the one built:** 200 sectors each, with / without, and the wave's time and harm with one over without and the range each lies in. No wave costs more with one, as far as its middle figure says: 1.00 at the most, for the good hand against the Compact's at 8. (The flights at weight 7 above, and their wide ranges, hold a fault of the tool since mended: its pilot flew with a hull of 100,000, of which a star's flare burns a share, so that one flare could outweigh a hundred fights.)

| Navy, sector | Hand | Won | Harm a minute | Its wave, seconds | Its time | Its harm | It stood |
|---|---|---|---|---|---|---|---|
| Hegemony, 5 | average | 68% / 58% | 212 / 217 | 60 / 83 | 0.73 (0.63 to 0.83) | 0.61 (0.49 to 0.75) | 28 s |
| | good | 98% / 98% | 163 / 174 | 26 / 44 | 0.59 (0.55 to 0.64) | 0.45 (0.37 to 0.53) | 8 s |
| Hegemony, 8 | average | 45% / 38% | 236 / 233 | 89 / 136 | 0.66 (0.56 to 0.76) | 0.48 (0.36 to 0.58) | 48 s |
| | good | 94% / 91% | 194 / 205 | 45 / 67 | 0.68 (0.61 to 0.75) | 0.53 (0.42 to 0.62) | 15 s |
| Hegemony, 12 | average | 30% / 33% | 236 / 241 | 105 / 198 | 0.53 (0.46 to 0.61) | 0.41 (0.34 to 0.47) | 50 s |
| | good | 90% / 83% | 210 / 213 | 52 / 79 | 0.66 (0.60 to 0.73) | 0.52 (0.45 to 0.61) | 19 s |
| Compact, 5 | average | 26% / 25% | 290 / 295 | 67 / 114 | 0.59 (0.48 to 0.72) | 0.51 (0.41 to 0.65) | 38 s |
| | good | 92% / 88% | 215 / 224 | 31 / 46 | 0.66 (0.59 to 0.75) | 0.58 (0.48 to 0.68) | 10 s |
| Compact, 8 | average | 9% / 6% | 288 / 286 | 123 / 176 | 0.70 (0.61 to 0.82) | 0.70 (0.61 to 0.83) | 54 s |
| | good | 74% / 75% | 256 / 247 | 56 / 70 | 0.81 (0.73 to 0.90) | 1.00 (0.87 to 1.10) | 19 s |
| Compact, 12 | average | 4% / 5% | 296 / 280 | 135 / 225 | 0.60 (0.51 to 0.71) | 0.62 (0.50 to 0.78) | 65 s |
| | good | 65% / 66% | 259 / 251 | 61 / 93 | 0.66 (0.59 to 0.73) | 0.74 (0.65 to 0.86) | 27 s |

**The curve's model does not know of destroyers** *(Ruling)*. `tests/curvekit.js` prices a wave as it was planned before one took its places; only what the sector pays is counted with them, as it is really earned. So the curve bands hold as they did without destroyers, and **they say nothing of them**. What guards a sector with one is flying it: the tables here, and `tests/destroyerborders.test.js`, which holds its wave's harm and time to at most 1.10 of the same wave without one.

- **Why not a figure for it in the model.** By its hull the model had a wave with one at 2.4 to 3.4 times the work; flown it is 0.56 to 0.84 times the time. A figure a navy, fitted to the flights, was tried and is gone: set in the navy's own space it made a border with the Bloom 15% dearer, where the ships it replaces are lighter, and squadron sectors cheaper, and 115 of the 1,688 checks failed on that alone.
- **So the weight is 8.** At 9 and 10 the odds above do not hold: 28 of 100 sectors at 5 and not 40, 19 with a second and not 25, as many waves do not weigh that much.

**Flown where the curve's figures had it wrong:** at a border, and in squadron sectors, at weight 8, 200 sectors each. The middle figure of the harm is 0.99 at the most, so the weight is 8 there too.

| Where, sector | Hand | Won | Harm a minute | Its wave, seconds | Its time | Its harm | It stood |
|---|---|---|---|---|---|---|---|
| Compact's border with the Bloom, 8 | average | 29% / 31% | 264 / 255 | 128 / 160 | 0.80 (0.72 to 0.92) | 0.84 (0.73 to 1.02) | 59 s |
| | good | 88% / 85% | 215 / 214 | 66 / 85 | 0.78 (0.68 to 0.89) | 0.99 (0.87 to 1.12) | 24 s |
| Compact's border with the Bloom, 12 | average | 16% / 17% | 274 / 275 | 169 / 221 | 0.76 (0.65 to 0.87) | 0.73 (0.62 to 0.91) | 86 s |
| | good | 77% / 80% | 218 / 233 | 93 / 98 | 0.96 (0.76 to 1.25) | 0.87 (0.66 to 1.12) | 34 s |
| Hegemony's border with the Bloom, 8 | average | 51% / 51% | 213 / 221 | 111 / 136 | 0.82 (0.71 to 0.92) | 0.65 (0.55 to 0.76) | 51 s |
| | good | 93% / 90% | 199 / 211 | 59 / 71 | 0.83 (0.72 to 0.95) | 0.79 (0.65 to 0.95) | 15 s |
| Border between the navies, 8 | average | 38% / 39% | 218 / 219 | 109 / 154 | 0.71 (0.60 to 0.82) | 0.73 (0.60 to 0.86) | 61 s |
| | good | 92% / 92% | 199 / 192 | 48 / 66 | 0.73 (0.67 to 0.80) | 0.85 (0.75 to 0.98) | 19 s |
| Hegemony, squadron of 3, 10 | average | 84% / 83% | 181 / 189 | 58 / 69 | 0.84 (0.78 to 0.90) | 0.68 (0.61 to 0.78) | 24 s |
| | good | 100% / 99% | 144 / 157 | 40 / 53 | 0.74 (0.71 to 0.78) | 0.63 (0.53 to 0.75) | 11 s |
| Compact, squadron of 3, 10 | average | 55% / 60% | 243 / 235 | 67 / 83 | 0.81 (0.72 to 0.90) | 0.85 (0.73 to 1.01) | 30 s |
| | good | 93% / 95% | 194 / 188 | 48 / 60 | 0.79 (0.64 to 0.99) | 0.76 (0.62 to 0.92) | 18 s |

- **Its worst waves are gentler, its usual ones not always.** The harm above is the sum over all waves, which the long ones lead. With each wave counted for a hull and shield's worth (300) at the most, the Compact's at 8 is at 0.99 to 1.17 of the wave without, and beside the Bloom at 1.11 to 1.44 (four sets of 80 pairs); the Hegemony's stays under 0.81. As many sectors are won with one as without.
- **The standing test** (`destroyerborders.test.js`) flies 80 pairs in each of three spaces for each of four sets of seeds (320 pairs a space, some 6 minutes, shared out on GitHub) and asks its limit of the ratio of all four together. A set alone is 0.55 to 0.67 for the Hegemony's, 0.72 to 1.06 for the Compact's and 0.78 to 1.08 beside the Bloom (measured before destroyers' hulls hardened). A destroyer of double harm fails beside the Bloom. The Hegemony's of double harm passes, but `destroyersectorfights.test.js` holds what it lands a second within 15%.

**The base bands with it on.** An assault in space on a full base, average hand, 64 fights at each of sectors 8 and 12: won 97% and 98%, and 100% without a destroyer.

- **A destroyer counts as a heavy raider up:** it comes in place of the heavies, so "a heavy one up 7 tenths of the time" asks for either. A heavy of the old kind is up 64% and 65% of the time, and 95% and 96% without a destroyer.
- **The test of the average pilot over a full base flies 64 fights and not 24.** Its limit is 90 in 100 as before: of 24 fights at a true 97% one run in thirty fell under it.
- **Four places and not three was tried:** 4.0 raiders up, the band's least (4.7 without a destroyer). It stays at three.
- **A raid's comes first.** It came at 45 s like an assault's, when a raid, 4 raiders at most, had no room for it or was over (41 to 66 s at sector 7): in 64 raids at 7 the good hand met none, the average one 4, and 54 to 64 at 8 and 12. Now it is the first of a raid to come: 64 of 64 at 7, 8 and 12 for the weak, the average and the good hand, and each of them still wins every one. While it is up it fills nearly all of a raid's places, so nobody goes for your satellite; it never does itself.
- **Someone who never fires** loses none of those raids, but does not end them either: the base's guns do not reach the Compact's so high up. Half of 32 raids at sector 7 still ran after 12 minutes, and 4 of 32 at 12.

**Planets' skies are left out.** A planet's sky has room (900 high; flown there 90 s from 12 seeds, one kept 87 or more over the ground with a hull that reaches 58, and 410 under the ceiling). But every such sky is a ground fight, its enemies come one at a time and not in waves, so there is no weight for one to take, and the Hegemony's never rolled its charge there.

**The load of a step** (`tests/capitalperf.test.js`, this Mac): the busiest boss's fight 0.187 ms; a belt sector without one 0.039; with two of the Compact's, their drones and a salvo up, 0.079; with two of the Hegemony's 0.062. The limits are 15% over the boss's fight, and half of it for what they add.

**What is made each step:** the same sector makes 200 to 650 objects a step with or without one, by who is in it. Of a destroyer's own code, two parts' look-ups made one or two a step and no longer do; its small guns and its drones made 1 to 6, the list of whom they may fire at, emptied and filled anew each step, and now make none but their bolts (`tests/destroyerguns.test.js`).

**The kinds of gun** (one against one, the average hand, 24 fights each, seconds, Hegemony's / Compact's): pulse 31.8 / 33.0, beam carbine 31.1 / 33.3, scatter 14.9 / 26.3, needlegun 25.5 / 39.3, acid sprayer 22.4 / 21.6. **Accepted** (the coordinator's ruling): the best kind's time over the slowest's is 0.48 and 0.65, under the two thirds aimed at. The scatter gun lands every pellet in a hull that size, and must come close to do it. The test holds these figures. Explosives have no gun and were not measured.

**Who sits off** never clears such a sector, and is shot down more often than a good hand who fights in the same ship (12 sectors each, a test).

**What remains**

- Build 6: their guide pages, own sounds and comms.
- The load of a frame with one in a sector; the film.

## Built: build 6 (pages, sounds, comms)

`encounterfacts.js` (a page each), `src/audio/destroyer.js` (ten sounds, their levels in `sheet.js`), `messages.js` (the lines), and the events they need in `world.js` and `ordnance.js`. How they fight, look and how often they come are unchanged.

**Rulings as it was built**

- **Pages:** one each in Ships, open once met: every attack, its answer and what can be shot off, its figures read from the sim's. Where they are found is said apart, as they are in no wave's mix. Neither is longer than the longest page there was (the rogues' cruiser's).
- **Sounds:** all tones and soft noise. Each of the five warnings stands 20 to 34 dB over the heaviest fight (`tests/destroyercomms.test.js`); the whine, drop, knocks and hum are turned down to hold that. The static is silent in a pause. A rack filling keeps the sound the game has.
- **Comms,** for an enemy's only: on the field and sides bare, once a sector; its gun or dish off and down, once for each ship (added to section 7's lines). Section 7's jammed, turned and drones lines were there from build 3. The jammed, turned and drones lines are now once a sector too: build 3 said them again once no Compact destroyer was left. A dish shot off while it jams is told by the radar's own line, and once that has been said, by its own. Nothing new stands in the middle of the screen.

## 11. Doubts about the drawing

- **The folded fan stands like a glasshouse from the side.** Build 1 lowers it: the drum under it 25% flatter, no lit panes on it when shut. If its approved outline from above changes at all, it goes back to the owner.
- **The open poses never went through `modelcheck`.** `round3.js` hands them out as `OPEN`, and the check reads `MODELS` only. Build 1 checks them, and every pose between, before anything else.
- The Hegemony's plate that blows off is drawn on the right only; all six must be able to.

**H3 and the ring, measured** (`node tests/tools/destroyershots.mjs --misses`, 100 tries a row, harm before the sector's scale):

| The pilot | Let go | Hurt | Harm each |
|---|---|---|---|
| ring: sits behind | 100 | 98 | 26.5 |
| ring: weaves | 100 | 79 | 21.3 |
| ring: climbs or dives 0.3 s after the lamps | 100 | 0 | 0.0 |
| missile: flies straight on | 100 | 98 | 26.5 |
| missile: turns hard as it opens | 100 | 2 | 0.2 |
| missile: shoots it, an average hand, a stock gun | 100 | 40 | 10.3; 60 brought down whole |

- *(Ruling)* H3 takes 55 to bring down, not 30, so that an average hand with a stock gun does it in about half his tries: 103 of 200 from 54 to 60, 83 of 200 at 62, 72 of 100 at 50.
- *(Ruling)* It does not let go at a mark it cannot catch: `cradleFits` asks whether the great one and then its six have the way in them to come to him, by how fast he draws away along the line between them. So 31 of 131 who flew straight on were not shot at, and 98 of the 100 it was let go at were hit. One who circles draws away not at all, and has his first shot within 6 s anywhere from 700 to 1,200 off.
