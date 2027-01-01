# Heavier weapons, hits and blasts

**A design of 31 December 2026; build 1 of section 8 is built** (see Built, at the end). Builds 2 to 4 are not.

The owner: "Right now all the feels too toy like. Especially the shooting sounds, impact sound. Etc." On hearing twelve of the
game's sounds beside new ones, and one 20 s fight in both: "Yes they sound a lot better." So the way those were made is approved (*Ruling*).
Everything else here is a *Proposal*.

The samples are in `docs/mockups/soundweight/`. Each sound is worked out ahead as plain samples, in layers: a crack, a body of noise and
struck metal pushed into saturation, a low blow with overtones a small speaker can play, and a wide tail from a made room. Today's
sounds are a few oscillators and filtered noise made at the moment of the shot. Music is a separate piece of work; section 6 says where the two meet.

## 1. What was tried

Headless Chrome 159 on a busy Mac (load 12 to 20), the samples' own code, unchanged, in module workers. One run.

| | |
|---|---|
| `OfflineAudioContext`, `AudioContext`, `AudioBuffer` in a worker | none of them exists |
| The 18 sounds (62 takes and 18 tails), one worker | 3.5 s, and 3.5 s again |
| Two workers, three workers | 1.85 s, 1.34 s |
| Longest single sound | 0.71 s (large ship explodes) |
| Memory of the samples | 16.7 MB |
| Main thread: a finished sound copied into its audio buffers | 2 ms for all 18, 0.3 ms the worst one |
| Main thread: longest gap between two turns while baking | 6 to 13 ms |
| Main thread, one shot, today's and new (middle of 400) | pulse 40 and 40 µs, scatter 180 and 40, light hull hit 40 and 40, missile hit 160 and 40 |
| Saved as 16-bit in the browser's store: write, read, turn back | 63 ms, 10 ms, 163 ms |
| Code of the 18 sounds and their tools, minified; gzipped | 16.4 KB; 7.2 KB |

The timer is good to about 20 µs a shot. A shot that ducks the mix (large blast, 1.6 and 1.3 ms) was asked for hundreds of times ahead of the clock,
which piles up ducks as play does not: read nothing into that figure. Not tried: Firefox, Safari, Windows, a slow computer, the game running at the same time.

**So:** a worker cannot use the browser's own audio, and does not need to. The samples' maths (`dsp.js`, `sounds.js`, `rooms.js`, `bake.js`) is already plain
code with no browser in it, and a worker runs it as it stands.

## 2. What changes, and what stays

The game has 427 sounds (`SOUNDS`). **107 change, 320 stay** (146 of those are on the warnings' bus). The 107 are made from 30 recipes, 18 of them the samples'.

The samples alone would come to some 140 MB if each changed sound had its own. Instead a **recipe** is shared: the same baked takes serve
several sounds of one kind, played higher or lower (0.7 to 1.3 times) and at their own level. A sound that turns out too like its neighbour gets its own recipe in its build.

*Today* is what the code makes it of now: tone, noise, buzz (a bent tone), clang (struck metal). *Takes* are how many versions of it there are; two in a row are never the same.
*First* is the order of baking: 1 before all else, 2 in every sector, 3 only where the sector, its boss or your ship can play it. A recipe marked * is one of the approved samples.

| Build | Recipe | What it is | Takes | First | Sounds, and the file each is in | Today |
|---|---|---|---|---|---|---|
| 1 | pulse\* | wire bolt | 5 | 1 | weapons: `blaster`, `turretShot`, `twinShot` | tone, noise, buzz |
| 1 | scatter\* | shock, barrel, breech | 4 | 2 | weapons: `scatter` | tone, noise, clang |
| 1 | rail\* | snap, rails, wake | 5 | 2 | weapons: `rail` | tone, noise, clang |
| 1 | needle\* | dry clack | 8 | 2 | weapons: `needle`, `spray` | tone, noise |
| 1 | launch\* | clamp and motor | 3 | 2 | weapons: `seeker`, `penetrator`, `swarm`, `pod` | tone, noise, clang |
| 1 | cannon | hard crack, breech slammed | 4 | 3 | weapons: `massdriver`, `ricochetFire`, `flak`, `stolenShot` | tone, noise, buzz, clang |
| 1 | mortar | lobbed thump, long hollow tail | 3 | 3 | weapons: `mortar`, `mortarstrike` | tone, noise |
| 1 | lance | torn air, held hull | 3 | 3 | devilfishear: `beam`; weapons: `beamsurge` | tone, noise, buzz |
| 1 | arc | hard sparks | 4 | 3 | weapons: `arc`, `arcburst`, `emp` | tone, buzz, noise |
| 1 | wet | thick, wet slap | 4 | 3 | weapons: `acidspit`, `tendril` | tone, noise |
| 2 | shield\* | drum skin and sparks | 4 | 1 | fight: `hit` (shield), `hitYou` (shield) | a helper of its file |
| 2 | hullLight\* | struck plate | 5 | 1 | fight: `hit` (light), `plateHit`, `dropOnPlate`; sounds: `ricochet` | tone, noise, clang |
| 2 | hullHeavy\* | hull and groan | 4 | 1 | fight: `hit` (strong), `dropOnYou`, `plateOff`; sounds: `breach`; silent: `broadsideHit` | tone, noise, clang |
| 2 | youHull\* | from inside your hull | 4 | 1 | fight: `hitYou` (hull) | a helper of its file |
| 2 | passing\* | motor going by | 3 | 2 | sounds: `closeCall`; rogueguns: `rogueSlugPasses` | noise, tone |
| 2 | missileHit\* | fire on struck hull | 4 | 2 | fight: `explosion` (missile); town: `rocket` | tone, noise |
| 2 | smallBlast\* | fire and scraps | 4 | 1 | fight: `explosion` (small) | tone, noise |
| 2 | bigBlast\* | four blows, hull groan | 3 | 2 | fight: `explosion` (large); silent: `section`, `frameBlows` | tone, noise |
| 2 | boom\* | far low roll | 2 | 2 | fight: `explosion` (great gun lands) | tone, noise |
| 3 | foeBolt\* | low rough bolt | 6 | 1 | fight: `foe` (energy); devilfish: `rayGun`; gate: `gateGun` | tone, noise |
| 3 | foeSlug\* | dull autocannon | 6 | 1 | fight: `foe` (kinetic); swarm: `droneShot`; diver: `diverGuns`; walker: `walkerGuns`, `walkerWheel`; storm: `dartFlies` | buzz, tone, noise |
| 3 | foeCannon | ship's gun | 4 | 3 | walker: `walkerShot`, `walkerCone`, `walkerFlak`; diver: `diverShot`; silent: `broadside`; rogueguns: `rogueShellFires`; bloomflyers: `strikeShot`, `shutterThrows` | tone, noise, clang |
| 3 | launch\* | as yours, lower | shared | 2 | rogueguns: `rogueRocketsAway`; walker: `walkerRocket`, `walkerSends`; bulwark: `bulwarkMissile`; groundwar: `greatRocket`; diver: `diverSends` | tone, noise |
| 3 | jaws | two great blades meeting | 3 | 3 | devilfish: `raySnaps`; swarm: `cageShuts`, `clampTakes`, `droneSnap`, `wallCracks`; satellitesounds: `jawsShut`; sounds: `bladeClack` | tone, noise, clang |
| 3 | lightning | split air, then a roll | 3 | 3 | groundwar: `arcStrikes`; storm: `boltStrikes`, `chainRuns`, `zapped`, `thunderClaps`; rogueguns: `rogueBoltStrikes`; silent: `boltStrike` | tone, noise, buzz |
| 3 | foeLance | long tearing shot | 3 | 3 | devilfish: `rayLance`, `rayTight`; sounds: `glassShot`; swarm: `cannonThrows` | tone, noise, buzz, clang |
| 3 | quake | weight on the ground | 3 | 3 | walker: `walkerStamps`, `walkerStep`, `walkerKnee`; bloomarmy: `podLands`; digger: `diggerLands` | tone, noise, clang |
| 4 | greatCharge\* | coils rising, then held breath | 3 | 3 | rogueguns: `rogueGreat` | a helper of its file |
| 4 | greatShot\* | great gun | 3 | 3 | rogueguns: `rogueGreatFires`; satellitesounds: `greatGun`; storm: `greatStrike`; organ: `soundLeaves`; gate: `gateFire`, `gateClaps` | tone, noise, clang |
| 4 | wave | wall of air through you | 2 | 3 | swarm: `shockBursts`; storm: `surgeGoes`, `pulseGoes`, `bubbleBursts`; gate: `gateRush`; rogueguns: `rogueShock` | tone, noise, buzz |
| 4 | wreck | a great hull coming apart | 2 | 3 | silent: `capitalBreaks`, `arsenalEnds`; walker: `walkerFalls`; gate: `gateShipDies`, `gateDies`; diver: `diverSinks`; ghost: `ghostEnds`; digger: `diggerDies`; satellitesounds: `satFalls`; communion: `communionTears` | tone, noise, buzz, clang |

`needles` is a soft chime, not a shot: it stays as it is. `arcLeap`, a tick and not a shot, is not baked; it lost its splinters with the electric sounds. What is many shots or one long burst today is a **run** of takes, no two in a row the same:
`swarm` 6 to 12, each let go after 0.2 s. It lasts as long as today's. `arcburst` and `emp` are not runs: each plays one take of a recipe of its own.

One name, several sounds: `hit` goes by shield, light or strong; `hitYou` by shield or hull; `foe` by energy or kinetic; `explosion` by size.
`explosion` knows only a size (the samples' missile hit is today's at size 7), so a missile's hit cannot be told from a small ship's end: it gets an argument for what blew up.

**To mend in the samples before they are used**

- Rail gun and missile hit are too alike. The rail loses its fire layer and some low (30% to 20%) and keeps the long falling wire; the missile hit keeps the
  fire and gains struck hull (build 2). Gates, in the distance of `measure.js` between dry first takes: your guns at least 10 dB apart from each other; rail and missile hit, until build 2,
  no nearer than the nearest pair of guns less 1 dB.
- More takes: needle 5 to 8, rail 3 to 5, foe bolt and slug 4 to 6, the great gun's charge 1 to 3, its shot 2 to 3.
- "You are hit" and the light hull hit have little above 200 Hz: more weight at 200 to 1000 Hz. Gate: with everything under 200 Hz cut,
  as on a laptop, each loses at most 6 dB of loudness.

**What stays**, by file (`!` turns others down). Warnings, music, comms and menus stay as they are, but for one: the great gun's charge (`rogueGreat`), which is a warning and one of the approved samples. It keeps its place on the warnings' bus. So do abilities and modules, the bosses' long voices
(hums, hinges, breath, water), arrivals and the town: they are not shots, hits or blasts. A few blows that only one boss has (`sacBurst`, `crystals`, `gateBattery`, `gateSlash`, `walkerPours` and their like)
also stay at first, as each is that boss's own voice; build 4 listens to each beside the new ones and moves those that sound thin.

| File | Sounds that stay |
|---|---|
| airfield | airfieldScramble, airfieldRun |
| arrivals | arrival!, departure, jumpIn, jumpOut!, dropOut |
| bloomarmy | podFalls, podOpens, podOut, packHum, podLetsGo |
| bloomflyers | strikeLine, gunnerLamps, shutterFills, shutterRuns, shutterOpens |
| bulwark | wallTreads, bulwarkHit, bulwarkFlares |
| communion | communionOpens!, communionBreath, communionName, communionLight!, communionHint |
| crescent | crescentCalls!, crescentTurns, crescentWinds!, crescentFires!, crescentSpent, broodStirs, broodOut, thornsLit, thornsThrown, lineThrown, lineHeld, lineLost, cradleShut, raiderOut, raiderClear |
| devilfish | rayLights!, rayRolls!, rayOpens!, rayHolds!, rayEye!, rayCoils!, rayLash, rayWings!, rayWalls, rayDives!, rayBurns!, rayTightens!, rayWhets!, rayShears!, rayCalls!, rayShuts! |
| digger | diggerRolls, diggerTears, diggerGrinds, diggerBreaks, diggerDrills, diggerThrown |
| diver | diverPings, diverWakes!, diverDives, diverBoils!, diverRises, diverOpens!, diverDoors!, diverSwells!, diverSpouts, diverLays!, diverTurns, diverShuts!, diverSteams, diverHouse |
| dock | refused, buy, fit, levelUp, shipBought, rankUp, order, mend, arm |
| fight | killed, tell!, inbound!, stand!, snared!, violetNears |
| gate | gateSignWall!, gateOpenSide, gateSignWheel!, gateSignLid!, gateSignHollow!, gateSignFilled!, gateSignDoor!, gateSignWar!, gateSignFuses!, gateSignStar!, gateSignRope!, gateSignBlade!, gateSignThreads!, gateSignStones!, gateSignKnocks!, gateSignLeap!, gateWreckAnswers, gateSignPetals!, gateSignWhole!, gateStrayTurns!, gateShuts, gateBattery, gateWrings, gateSlash, gateSpouts, gateIsWhole!, gateWakes!, gateUnfolds!, gateBreaks!, gateBares!, gateTears, gateHusk, gateLast!, gateStands, gateBed |
| ghost | ghostFades, ghostHum!, ghostCough, ghostRises!, ghostGathers!, ghostWall, ghostTears, ghostBehind, ghostWarms, ghostPasses, ghostForced |
| groundwar | railsRise, arcFills, horn, waveEngines, arcDies |
| mix | hail! |
| organ | hornsSwell!, satelliteSeeks, satelliteAims!, jetsCatch, soundNears, hullRings!, keelOpens, railsRun, guardRings, shellDue |
| rogueguns | rogueLamps!, rogueBolt!, rogueThorns!, rogueSpit!, rogueVolley!, rogueRockets!, rogueCharge!, rogueRocketBurns, rogueEngines, rogueBeamBurns, rogueThrown, rogueLampsBurn, rogueSpits, rogueBurn |
| satellitesounds | satAlert |
| silent | lost, gustTell, boltTell, tooDeep, groundTell, doorsOpen, torpedoRun, doorsJam, hullGroan |
| sounds | arcLeap, overcharged, boost, sacBurst, acidGulp, acidJets, armsGear, orbsDrawn, beamLines, beamsHum, spores, bossSeal, lockTick, lockTone, lockWarn!, missileWarn!, paint, shieldDown!, shellWarn, sacTell!, groan!, siren!, recording, gateChime, dropship, shieldTears, jetsTell, jetLeap, snareTear, heatRoar, bladeShriek, bowDraw, furnaceRoar!, facets, crystals, glassNote!, boostTell!, boostBroken, lockingUp, pickup |
| storm | gasLaid, gasFeels, gunGlints, dartIn, wireSnaps, ballsOut, ballCrackle, rodsOut, wallLive, wallBuzz, rodBreaks, ringSpins!, furnaceSwells, gasVents!, stormGathers!, fortSpent, fortWakes, coilFalls |
| swarm | swarmHum, swarmOrders, wallLights!, droneTap, streamDives!, rackDrops, spearDraws!, spearRoars!, cageCloses!, drillWinds!, cannonDraws!, drillTurns!, clampsBlink, clampsOff, swarmRallies!, droneRip, burstLights, burstDives, swarmStops, launchShipIn!, rackEmpties, launchShipOut |
| takeoff | engineStart, liftOff, intoCloud |
| town | townSiren, motorWakes, motorRolls, garageLift, garageGate |
| walker | walkerWakes!, walkerLays!, walkerStops, walkerShutters!, walkerTolls!, walkerFinds!, walkerCrown!, walkerWinds!, walkerRails!, walkerCharges!, walkerSweeps, walkerBelly!, walkerPours, walkerRacks!, walkerGunOut, walkerLifts!, walkerHatches, walkerSwells!, walkerVents, walkerOpens! |
| warden | wardenRises, wardenLamps |
| weapons | needles, cloak, uncloak, wingsFold, wingsOpen, wingsLock, repair, overdrive, droneLaunch, flares, nova, refract, starfall, starfallGo, phaseblink, aegisbubble, barrier, tractorclamp, armoursurge, ramprow, talons, siegelock, launchrider, wakewreck, callshoal, regrow, tendrilCreak, gunGrown, gunEaten, shed, mineDrop, mineArm, twinBlast |

The held sounds in `audio.js` (engine, beam, charge) stay too, the beam's start and end taking the `lance` recipe.

## 3. How they are made in play

1. **The maths** moves from the mockup to `src/audio/baked/`: no audio API, no `three`, seeded. The mockup then imports it from there.
2. **The worker.** The game is one HTML file, so `build.mjs` bundles the baker by itself and puts it in as text; the page starts it from a Blob. Two workers (one where
   the computer has four cores or fewer), started with the first key or click, which is when sound may start at all. Each sends its samples over without a copy and is ended when the list is empty.
3. **The order.** Pulse, hull and shield hits, you are hit, small blast, foe bolt and slug, then the rest of 1 and 2 in the table. Your own ship's guns jump the queue when it is chosen.
   The sector's 3s are asked for when the route is picked, so the jump covers them; a boss's before its sector's others.
4. **Not ready yet: today's sound plays**, at once, at today's level. Never silence, and never a late sound. A run of rapid fire changes over only at a pause of 0.3 s, so a burst never changes voice midway.
   The same holds for good if a worker cannot start or a recipe throws: it is logged once and the game goes on.
   The price: today's makers of the changed sounds stay in the code as the stand-in.
5. **Lengths.** A charge as long as its warning (`seconds`) is baked at the lengths the game's numbers give, and the length is part of its name.
6. **Keeping and dropping.** Recipes of order 1 and 2 are kept for as long as the page is open. Those of order 3 are kept until the limit is reached, then the one longest unheard goes, never one this sector can play.
   **The limit: 40 MB** of samples. By the samples' sizes all 30 recipes come to about 30 MB (an estimate: 12 of them are not made yet), so dropping should be rare; it is there so that later additions cannot grow without end.
   Tails are already at half the rate. If room is needed, takes with nothing over 10 kHz can go to half rate too.
7. **Not saved in the browser's store.** Reading back is quick, but the whole set is about 6 s of one worker's time and 3.5 s of two (worked out from section 1, not measured), in the background, while the menu is up.
   Saving would add versions, a full or forbidden store, and a file opened from disk, to win a few seconds nobody waits for. Looked at again if a slow computer needs over 10 s for orders 1 and 2.

## 4. In the mix

- **Same door.** A baked sound goes through `mix.open` with its name, bus, gap and `sure` as today, so the buses, the cap on sounds at once, left and right, and the ducks hold without a second set of rules.
- **Near and far.** The dry take gets today's volume and dullness by distance. The tail falls off slower (distance to the power 0.6), so far fights are more room than blow, as in the samples. The bus's own room stays on top: that is what the owner heard.
- **Tails.** A tail takes no place on its bus. A rapid gun has one tail for the burst, drawn back at each new shot. New: at most 8 tails at once, the oldest drawn back over 50 ms, so a fleet battle cannot pile them up.
- **Levels.** Every take is baked to the same loudness (-16 LUFS over 0.1 s) and `sheet.js` alone says how loud it is. Levels are matched to today's, sound by sound; weight must come from the sound, not from volume.
- **Dense sound uses up the limiter.** Gate: in the 20 s fight the limiter takes off at most 2 dB more than today, on the middle of the loudest second.

**The warnings are always heard.** In the sample fight the missile warning stood 22.8 dB over the rest in today's sound and 15.9 dB in the new. It must stand at least **20 dB** clear. In this order, until it does:

1. Every heavy sound gives way in the warnings' own range: a dip at 1.3 to 2.4 kHz, baked in.
2. The `warn` duck also turns `yours` down, to 0.55. Today it does not touch your own guns, and they are now the densest thing there.
3. Tails fall to half under any warning; the blow itself keeps its level.

Not by making the warning louder. One rule for all of them: the missile warning, a boss's tell and a great gun's charge each stand at least 20 dB clear. Measured in the real mix in
build 1, over nine sets of takes: the missile warning 20.4 to 23.7 dB (middle 21.4; today's 20.4 to 24.2), a boss's tell 26 dB and up, a great gun's
charge 33 dB and up. The missile warning is a sweep through the dip's own range, so a figure from one set of takes is good to 2 or 3 dB only. The
needle stream, which has no gaps, leaves out all of the dip's range, not half. One pairing is under: an arc burst fired during a missile warning leaves it 12.7 dB clear (an arc gun 15.0; the EMP 24.0, and 23.8 under a tell). They stood higher over today's sounds (the charge by 61 dB), and that is
not the measure: heavier sounds fill more of the range.

## 5. What it costs

| | limit | expected |
|---|---|---|
| Added download, gzipped | 25 KB | 12 to 15 KB (7.2 KB now for 18) |
| Samples held | 40 MB | 30 MB |
| Main thread, a shot | no more than today's for the same sound | the same or less |
| Main thread, a sound arriving | 1 ms, one sound a frame | 0.3 ms |
| From first click to orders 1 and 2 ready, this Mac | 4 s | under 3 s |
| Frames while baking in a fight | `npm run gpuframe` no worse by more than 0.5 ms at the 95th | not measured |
| Audio thread, fleet battle (`soundcheck --budget`) | no more than today | not measured; fewer nodes a shot, so likely less |

The heat of the computer matters to the owner: the workers run once for a few seconds and then are gone.

**Build 1, measured** against main on this Mac (headless Chrome, no audio device; 2026-12-31):

| | main | build 1 | how |
|---|---|---|---|
| Download, gzipped | 2,360,256 bytes | 2,370,399 (+10.1 KB) | the built file, `gzip -9`; with the three electric sounds |
| Samples held | none baked | 3.9 MB for the five made for everyone, 8.6 MB with all twelve | buffer sizes |
| Main thread, a shot, your eleven guns | 0.08 to 0.28 ms | 0.05 to 0.07 ms; 2 sources a shot for 3 to 13 | the game's `createAudio` off line, 150 shots a gun, twice |
| A sound arriving | | 0.4 ms at the longest | the built game, three loads |
| First worker to the five ready | | 0.53 to 0.55 s (the first ten: 0.8 s, off line) | the built game, three loads |
| Audio thread, 24 s of fleet battle | 822 ms to render | 805 ms | off line, the middle of 7 |
| The same with your mass driver and flak firing | 957 ms | 915 ms | the same |

Not measured: frames while baking in a fight.

## 6. Where it meets the music

The music work owns the music bus's level, its share in every duck, and `BAND`. This work owns all other buses and shares. Three things are shared:

- **The limiter.** Both are measured together, in one fight and one boss fight, before whichever lands second does.
- **The bottom.** Under 60 Hz the blasts have it. Music that wants deep drums gives way through the `big` duck that is there already.
- **The great moments.** A boss's great gun holds its breath for 0.1 s before it fires; the music should leave that gap too. This needs one new signal from the sound to the music, built with PR 4.

## 7. Tests

**In Node, no browser** (`npm run t`), since the maths is plain:

- Every recipe, every take: no bad numbers, starts and ends at nothing, peak at most 0.98, loudness within 0.5 dB of -16, its shares of low and air within reach of what it asks, and the same seed gives the same samples.
- Takes of one recipe differ; rail and missile hit differ by the gate in section 2; the laptop test for the thin ones.
- Every name in the table has a recipe, every recipe a user, and every sound that stays has none.
- The bookkeeping with a pretend worker: order, a sound not ready gives today's, no change of voice inside a burst, a worker that fails, the limit, and never dropping what the sector can play.
- **The warnings:** the 20 s fight added up in plain maths: takes at their sheet levels, distances and duck shares, and the warning's own sweep, its room measured in its own band. Fails under 20 dB.
  It leaves out the limiter and the bus room, so `soundcheck` measures the real mix in Chrome before each PR and the two were compared once: the plain maths came 0.8 to 1.8 dB higher on the two nearest, so the test asks for 22.

**By ear.** Each build makes a film like the samples': old, then new, equally loud, each sound alone and then a fight, under 60 s. The owner hears it before it lands; nothing lands on figures alone.

## 8. Builds

Each its own PR; the game is whole after each. All have these gates: the tests above, the cost table, the warnings at 20 dB, and the owner's ear on the film.

1. **The engine and your guns.** `src/audio/baked/`, the worker in the build, the stand-in, the tail limit, the mended ducks; the recipes of build 1. Extra gate: first shot after the first click is never silent; play with the worker refused. The largest build; if it must be split, pulse alone is the first half.
2. **Hits and blasts.** What blew up becomes an argument; "you are hit" and light hull hits mended. Extra gate: shield, light, heavy and you told apart with the eyes shut, in the film.
3. **Everyone else's guns.** Loading by sector begins here. Extra gate: a foe's gun is never taken for yours; a fleet battle's audio cost.
4. **The great ones.** Great guns, deaths of bosses and capitals, shock waves, the breath before the shot. Extra gate: each boss's warnings by `soundcheck --apart`, and the joint measure with the music.

## 9. For the owner

1. **How loud beside the music and today?** Proposed: as loud as now, only heavier. The film of build 1 has the same fight 2 dB louder at its end to choose from.
2. **Your guns a little quieter while a missile is coming?** Built: yes, to 0.55, only while the warning sounds (0.7 was proposed; the missile warning needed more).
3. **Abilities and modules (nova, flares, cloak and so on): heavier too?** Proposed: not in these four; ask again once the guns are in and they can be heard side by side.

## 10. Electric sounds: never scratchy

The owner, 31 December 2026: "The arc guns, arc burst, emp all sound too scratchy and bad to hear. / As loud as today." Of three ways heard, they picked **CLEAN ZAP** for
the arc gun and the arc burst and **THUNDER** for the EMP.

**The ruling for later builds: small electric sounds go the way of CLEAN ZAP (notes alone: a fast glide down into a coil's hum, edges rounded, no noise), great ones the way
of THUNDER (a round crack with its top taken off, softer ones behind it, a deep roll and a low chord). Never splinters of noise, and no hiss that stays.**

Why the old ones scratched (dry takes, equally loud; the liked guns are pulse, cannon and rail):

| | liked guns, the worst of them | arc, arc burst, EMP then |
|---|---|---|
| over 3 kHz once 30 ms have gone | -16.9 dB | -9.7, -8.8, -8.5 |
| like noise (1 is hiss) | 0.37 | 0.46, 0.43, 0.45 |
| roughness, 30 to 150 a second | 4.9 | 11.1, 9.7, 8.8 |
| sudden jumps a sound | 0 | 4.7, 10.7, 15.3 |

Splinters of noise at 2.6 to 7 kHz thrown at random (the jumps and the roughness), a hiss that never fell, and one recipe played 3 and 5 to 7 times in a row for the burst
and the EMP. Clipping was not it.

**What else scratches the same way**, through `crackle` (`src/audio/weapons.js`, the same splinters), found by reading, not measured or changed:
- `src/audio/storm.js`: ten sounds, among them `zapped`; the 26 splinters in 0.9 s are the worst.
- `src/audio/rogueguns.js`: the Storm Fort's lightning in a hull, and four others.
- `src/audio/groundwar.js`, an arc gun's horns filling: no splinters, but a sawtooth up to 1.5 kHz and hiss up to 5.2 kHz.

## Built

Build 1, the engine and your guns, with the three electric sounds of section 10.

- `src/audio/baked/` makes the samples in a worker after the first key or click; till a recipe is ready the plain sound plays. Nothing is baked with effects off or for a sound out of hearing.
- A gun changes from plain to baked only after a pause in your own shots; others' do not count.
- A sound holds its place on its bus for its body, as long as the plain one; what rings on is not cut and takes no place. Over `RINGING` (6) of those on a bus, the quietest is let go over 60 ms. Others' never let go of yours.
- Room tails are capped apart (`TAILS`, mix.js), hushed under a warning, and brought back if it is cut.
- The `warn` duck takes your guns to 0.55.
- Loudness is as before. The three electric sounds are pinned by `tests/baked.test.js`.
- Open: the arc gun and arc burst leave a missile warning under the 20 dB rule (figures in the PR); the owner's ear on them in play (`docs/verify/sound-weight.md`).
