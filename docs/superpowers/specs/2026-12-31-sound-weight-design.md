# Heavier weapons, hits and blasts

**A design of 31 December 2026; builds 1 and 2 of section 8 are built** (see Built, at the end). The others are not.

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

The game had 427 sounds (`SOUNDS`) when this was written; five have come since with other work, three of them the Bloom's sky guard's, and are not counted here. **107 change, 320 stay** (146 of those are on the warnings' bus). The 107 are made from 30 recipes, 18 of them the samples'.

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
  From build 2, hits and the near miss (shield, light, heavy, you, passing) at least 6.5 dB apart from each other: the approved samples' nearest,
  heavy and you, are 7.6, both being your hull or a big one.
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
   The sector's 3s are asked for when the route is picked, so the jump covers them.
4. **Not ready yet: today's sound plays**, at once, at today's level. Never silence, and never a late sound. A run of rapid fire changes over only at a pause of 0.3 s, so a burst never changes voice midway.
   The same holds for good if a worker cannot start or a recipe throws: it is logged once and the game goes on.
   The price: today's makers of the changed sounds stay in the code as the stand-in.
5. **Lengths.** A charge as long as its warning (`seconds`) is baked at the lengths the game's numbers give, and the length is part of its name.
6. **Keeping and dropping.** Recipes of order 1 and 2 are kept for as long as the page is open. Those of order 3 go by sector: as the next one is made, what it cannot play is let go, and what both want stays
   (an attack on your base fought in two places keeps what either can play for as long as both stand). One played where it was not foreseen is made when first heard and goes with the next sector too.
   **The limit: 40 MB** of samples, the backstop behind that: over it, the one of order 3 longest unheard goes. By the samples' sizes all 30 recipes come to about 30 MB (an estimate: 12 of them are not made yet), so that should be rare; it is there so that later additions cannot grow without end.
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
3. Tails fall to half under any warning. (Built: what sounds now falls too, to 0.35 on hits and blasts; its tail alone was not enough.)

Not by making the warning louder. One rule for all of them: the missile warning, a boss's tell and a great gun's charge each stand at least 20 dB clear. Measured in the real mix in
build 1, over nine sets of takes: the missile warning 20.4 to 23.7 dB (middle 21.4; today's 20.4 to 24.2), a boss's tell 26 dB and up, a great gun's
charge 33 dB and up. The missile warning is a sweep through the dip's own range, so a figure from one set of takes is good to 2 or 3 dB only. The
needle stream, which has no gaps, leaves out all of the dip's range, not half. One pairing is under: an arc burst fired during a missile warning leaves it 12.7 dB clear (an arc gun 15.0; the EMP 24.0, and 23.8 under a tell). They stood higher over today's sounds (the charge by 61 dB), and that is
not the measure: heavier sounds fill more of the range.

Built, an enemy's lock on you (build 6): it lasts, so the fight is turned down 3 dB and gives up one narrow piece, 24 dB deep, where the lock is strong (1.56 to 2.4 kHz as
it rises). In the browser's own mix, a dogfight with the lock against the same one without: 2 to 4 dB less below 1 kHz and above 4 kHz, up to 4.9 dB just beside the piece (1 to
1.3 and 3 to 4 kHz), 7 dB from 1.3 to 3 kHz; all of it back within half a second. The lock stands 20 dB clear, and 14 dB where it begins in a fleet battle.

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

**What else scratched the same way, and what it is now** (build 3). Each cell: over 3 kHz once 30 ms have gone; how like noise; roughness; jumps, the mean of its takes.
The plain one is heard till the recipe is baked; a held one has no recipe, because it lasts as long as the game says.

| | before | baked | plain now |
|---|---|---|---|
| `chainRuns` | -14.1 dB, 0.44, 3.9, 8 | -37.6 dB, 0.00, 2.6, 2 | -42.8 dB, 0.00, 3.0, 0 |
| `boltStrikes`, small | -14.7 dB, 0.49, 4.3, 1 | -57.3 dB, 0.00, 2.6, 1 | -53.3 dB, 0.00, 2.6, 0 |
| `zapped` | -19.9 dB, 0.19, 2.8, 2 | -55.9 dB, 0.00, 2.5, 1 | -51.6 dB, 0.00, 2.5, 0 |
| `ballCrackle` | -15.6 dB, 0.36, 6.4, 7 | -55.7 dB, 0.00, 2.4, 1 | -49.4 dB, 0.00, 0.7, 0 |
| `rogueShock` | -9.0 dB, 0.37, 3.2, 9 | -35.1 dB, 0.00, 1.5, 0 | -43.8 dB, 0.00, 1.6, 0 |
| `boltStrikes`, great | -23.9 dB, 0.41, 3.4, 6 | -79.5 dB, 0.03, 1.7, 1 | -48.9 dB, 0.01, 1.7, 0 |
| `surgeGoes` | -11.1 dB, 0.42, 1.1, 2 | -81.9 dB, 0.01, 1.6, 1 | -47.3 dB, 0.01, 1.8, 3 |
| `thunderClaps` | -27.7 dB, 0.41, 3.7, 8 | -80.3 dB, 0.02, 1.8, 1 | -45.6 dB, 0.01, 1.9, 3 |
| `greatStrike` | -28.1 dB, 0.18, 1.9, 10 | -81.6 dB, 0.00, 1.5, 1 | -47.2 dB, 0.01, 1.9, 1 |
| `bubbleBursts` | -14.3 dB, 0.31, 1.2, 0 | -79.6 dB, 0.01, 1.7, 0 | -41.6 dB, 0.00, 0.7, 0 |
| `rogueBoltStrikes` | -28.5 dB, 0.38, 3.5, 5 | -77.1 dB, 0.03, 1.4, 3 | -54.5 dB, 0.01, 1.5, 0 |
| `arcStrikes` | -22.4 dB, 0.35, 1.8, 7 | -74.2 dB, 0.04, 1.6, 3 | -49.2 dB, 0.01, 1.7, 2 |
| `boltStrike` | -24.0 dB, 0.36, 1.5, 0 | -81.1 dB, 0.02, 1.7, 1 | -48.6 dB, 0.01, 2.0, 1 |
| `stormGathers` | -5.5 dB, 0.34, 1.2, 10 | - | -45.0 dB, 0.00, 0.7, 0 |
| `coilFalls` | -11.5 dB, 0.13, 4.2, 54 | - | -44.8 dB, 0.00, 1.7, 0 |
| `rogueBeamBurns` | -12.6 dB, 0.13, 0.7, 33 | - | -59.2 dB, 0.00, 0.1, 0 |
| `rogueBeamBurns`, great | -11.3 dB, 0.09, 0.9, 0 | - | -49.2 dB, 0.00, 0.1, 0 |
| `rogueLampsBurn` | -13.3 dB, 0.25, 1.0, 111 | - | -60.4 dB, 0.00, 2.7, 0 |
| `arcFills` | -15.0 dB, 0.00, 1.1, 0 | - | -36.7 dB, 0.00, 1.0, 0 |
| `arcDies` | -22.8 dB, 0.00, 0.3, 0 | - | -35.9 dB, 0.00, 0.2, 0 |
| `boltTell` | - | - | -51.3 dB, 0.00, 0.9, 2 |

- Two recipes make thirteen of them: `zap` the small ones, `lightning` the great ones. Each is as loud as before, within 0.1 LU of the plain one it took the place of.
- The held ones (`stormGathers`, `coilFalls`, `rogueBeamBurns`, `rogueLampsBurn`, `arcFills`, `boltTell`) are one clear note and low ones under 400 Hz. Two equal voices over that beat against each other, which counts as jumps.
- `crackle` (`src/audio/weapons.js`) stays for the plain scatter gun, the plain starfall and a wreck in your wake: none is electric. `gasFeels` in `storm.js` is gas, with ticks of noise in it: not electric, not changed.

**Jumps: the samples the owner approved set the limit, not the liked guns** (*Ruling*). A small electric sound has at most the arc burst's (2), a great one at most the EMP's
from its blow on (3), a run one more for each blow after the first. The other three keep the liked guns' worst. `tests/electric.test.js` holds all of it.

# Second half: menus, messages, abilities and the rest

The owner, told that these would stay as today: "Menus messages and abilities all need updating." So they change (*Ruling*). How, with what and in which order is a *Proposal*, all of it.
Samples: on branch `sound-rest`, in `docs/mockups/soundrest/`. They were made before build 1 moved the makers to `src/audio/baked/`, and come in, moved to them, with the first build of this half. The owner has not heard them yet.

## 11. The character

One family for the whole cockpit.

- **Menus:** heavy switches and good metal; no beeps, no chimes. The made sounds are 0.02 to 0.24 s long. Today's dock bus then adds its own room, which takes some past 0.3 s: menus get a bus without it.
- **Messages:** a relay closes, the channel's air opens, a tone of each side's own, the key let go. They keep today's two notes a side.
- **Warnings:** the same notes at the same moments, from a better horn. Never replaced by anything a player must learn again.
- **Abilities:** a breath in, the act, a tail. The act comes at most 0.07 s after the key, but where today's has a wait of its own (phase blink 0.17 s, uncloaking 0.34 s, Starfall as long as it is held).

**New to the game:** moving in a menu, choosing, going back, and a new objective have no sound today. Nor is there a hull-low warning; if one is wanted it is a design of its own, not a remake.

## 12. Every sound that was to stay

All 318 change; none needs nothing. 35 recipes: 16 of them sampled in whole or part (\*). *Today* after each name: t tone, n noise, b buzz, c clang, h a helper of its file. `!` turns others down.
*First* as in section 2. *MB* is worked out from takes and lengths, not measured.

| Build | Recipe | What it is | Takes | First | MB | Sounds, by file |
|---|---|---|---|---|---|---|
| 5 | seat\* | a small switch or catch (menuMove, menuChoose, menuBack) | 4 | 1 | 0.1 | sounds: `pickup` t, `lockTick` t; airfield: `airfieldScramble` tnc; swarm: `clampsBlink` t; weapons: `mineDrop` tnc, `wingsFold` nc, `wingsLock` tnc; dock: `fit` n; town: `garageGate` tn; organ: `shellDue` t |
| 5 | lock\* | a part drawn in and locked, its level's note in the steel (levelUp) | 3 | 1 | 0.2 | dock: `levelUp` t, `buy` h, `arm` tc; sounds: `armsGear` tn |
| 5 | stop\* | a bolt against its stop (refused) | 3 | 1 | 0.1 | dock: `refused` tn; sounds: `boostBroken` tn, `overcharged` t; crescent: `lineLost` tnb |
| 5 | engine\* | clamps, then an engine catching (engineStart) | 2 | 1 | 1.1 | takeoff: `engineStart` tn, `liftOff` tn; dock: `shipBought` tnbc; swarm: `launchShipOut` c; arrivals: `departure` h; weapons: `overdrive` tnb |
| 5 | rank | your side's tune, on the music's instruments over a drum | 1 | 2 | 0.6 | dock: `rankUp` t |
| 5 | servo | arms and doors on motors, a clank at the end | 3 | 2 | 0.4 | dock: `order` tnc; weapons: `wingsOpen` nb, `droneLaunch` tnc; swarm: `rackDrops` tnc, `rackEmpties` tn; town: `garageLift` tn; groundwar: `railsRise` tn; silent: `doorsOpen` tnb; satellitesounds: `satAlert` h; walker: `walkerGunOut` tnc, `walkerHatches` nc |
| 6 | missileWarn\* | the same fall, harder edge | 1 | 1 | 0.0 | sounds: `missileWarn`! t |
| 6 | lockWarn | the same two notes, a reed; baked at four heights | 4 | 1 | 0.1 | sounds: `lockWarn`! t, `paint` t, `lockTone` h, `lockingUp` t |
| 6 | horn\* | the same notes at the same moments, a horn (shieldDown) | 1 | 1 | 0.1 | sounds: `shieldDown`! t, `siren`! t; town: `townSiren` t; groundwar: `horn` nb, `waveEngines` nb; warden: `wardenLamps` tc |
| 6 | hail\* | radio key, air, a tone a side (hailCompact, hailHegemony) | 4 | 2 | 0.5 | mix: `hail`! h; sounds: `recording` t; communion: `communionHint` h |
| 6 | objective\* | your own channel | 2 | 2 | 0.2 | swarm: `swarmOrders` tn; walker: `walkerFinds`! t |
| 6 | tell | the boss's tell: its own rhythm and notes, a horn with iron in it | 2 | 1 | 0.5 | fight: `tell`! h, `inbound`! h, `stand`! h, `snared`! h; sounds: `boostTell`! t, `sacTell`! tn; rogueguns: `rogueLamps`! h |
| 6 | whistle | a shell or a great body falling, the air torn | 2 | 2 | 0.5 | sounds: `shellWarn` tn, `dropship` t; swarm: `streamDives`! tnb, `burstDives` tnc; devilfish: `rayDives`! tnb; bloomarmy: `podFalls` tn; takeoff: `intoCloud` tn |
| 6 | chime | struck glass, the gate's four notes | 2 | 3 | 0.6 | sounds: `gateChime` t, `glassNote`! t, `crystals` tn, `facets` t; gate: `gateBreaks`! tnb; communion: `communionLight`! tn |
| 7 | nova\* | the field lets go as one wall | 2 | 2 | 1.2 | weapons: `nova` tnc, `aegisbubble` tn, `armoursurge` tc; sounds: `shieldTears` nb; gate: `gateTears` tnb |
| 7 | flares\* | six tubes, burning stars | 3 | 2 | 0.9 | weapons: `flares` tn; bulwark: `bulwarkFlares` tnb |
| 7 | cloak\* | sinks, shuts, gone | 2 | 3 | 0.5 | weapons: `cloak` tn, `regrow` t; ghost: `ghostFades` nbc, `ghostPasses` nbc |
| 7 | uncloak\* | drawn open, a snap | 2 | 3 | 0.4 | weapons: `uncloak` tn; arrivals: `dropOut` tn; ghost: `ghostBehind` tn; crescent: `raiderOut` tnb |
| 7 | blink\* | sucked out, nothing, dropped in | 3 | 3 | 0.6 | weapons: `phaseblink` tn; arrivals: `jumpIn` tn, `jumpOut`! tn, `arrival`! h; swarm: `launchShipIn`! nc |
| 7 | starfall\* | air drawn in, blows further apart | 1 | 3 | 0.5 | weapons: `starfall` tn; sounds: `furnaceRoar`! tn; crescent: `crescentWinds`! tnb |
| 7 | starfallGo\* | all of it let go | 1 | 3 | 0.8 | weapons: `starfallGo` tn, `wakewreck` tnb |
| 7 | repair\* | arms, three welds, a plate home | 2 | 2 | 1.2 | weapons: `repair` tnc, `siegelock` tc; dock: `mend` n |
| 7 | glance | a bolt turned by a field | 3 | 2 | 0.2 | weapons: `refract` t, `barrier` tn; bulwark: `bulwarkHit` tn; storm: `wallBuzz` t; fight: `violetNears` tn |
| 7 | drive | a kick of engine from behind | 2 | 2 | 0.4 | sounds: `boost` n, `jetLeap` tn; organ: `jetsCatch` n; rogueguns: `rogueRocketBurns` nb, `rogueEngines` nb; weapons: `launchrider` tn, `ramprow` tbc |
| 7 | snare | cable paid out, caught, torn | 3 | 3 | 0.4 | weapons: `tractorclamp` nbc, `twinBlast` tn, `mineArm` t, `talons` nb; sounds: `snareTear` tn; crescent: `lineThrown` tn, `lineHeld` nbc; storm: `wireSnaps` nb |
| 7 | growth | living gristle stretched and split | 3 | 3 | 0.5 | weapons: `callshoal` tn, `tendrilCreak` b, `gunGrown` tnc, `gunEaten` t, `shed` tn |
| 8 | rising | coils filling, each boss at its own pitch and pace | 3 | 3 | 1.1 | rogueguns: `rogueBolt`! h, `rogueCharge`! t, `rogueVolley`! tnc, `rogueRockets`! tn; swarm: `spearDraws`! t, `cannonDraws`! tnbc; groundwar: `arcFills` tn; devilfish: `rayWhets`! tn, `rayTightens`! tn, `rayLights`! t; diver: `diverSwells`! nb; walker: `walkerCharges`! tb, `walkerSwells`! tn, `walkerWinds`! nbc; organ: `satelliteAims`! t; storm: `furnaceSwells` tn, `stormGathers`! tnb, `ballsOut` tn, `ringSpins`! tnb; sounds: `bowDraw` tn, `orbsDrawn` tn; bloomflyers: `shutterFills` t; gate: `gateSignFuses`! tn, `gateSignFilled`! nb; crescent: `crescentFires`! tnb; silent: `groundTell` tn, `boltTell` nb |
| 8 | gears | great teeth turning, a stop | 3 | 3 | 0.7 | walker: `walkerLays`! t, `walkerRacks`! tc, `walkerRails`! tnbc, `walkerShutters`! nc; swarm: `drillTurns`! n, `drillWinds`! tnb, `wallLights`! tn, `burstLights` nb; digger: `diggerRolls` tnb, `diggerGrinds` tnb, `diggerDrills` tnb, `diggerThrown` tn; bulwark: `wallTreads` tn; town: `motorRolls` nb, `motorWakes` nb; organ: `railsRun` tn; gate: `gateSignWheel`! nb, `gateSignLid`! tc, `gateSignStones`! tn; storm: `fortWakes` tnb, `rodsOut` tnc, `gunGlints` tn; sounds: `beamLines` tn; bloomflyers: `gunnerLamps` t, `strikeLine` tn |
| 8 | hinge | a great door or petal on dry hinges | 3 | 3 | 0.7 | devilfish: `rayOpens`! tnc, `rayShuts`! tnc, `rayWings`! tc, `rayRolls`! nb, `rayShears`! nb; diver: `diverOpens`! tnc, `diverDoors`! tnc, `diverShuts`! tnb, `diverTurns` tn; walker: `walkerOpens`! tnc, `walkerBelly`! nc, `walkerCrown`! tc, `walkerLifts`! nb, `walkerStops` t; organ: `keelOpens` tnb; bloomarmy: `podOpens` tn; bloomflyers: `shutterOpens` tn, `shutterRuns` t; gate: `gateOpenSide` t, `gateShuts` tn, `gateSignDoor`! t, `gateSignPetals`! t, `gateSignBlade`! tn, `gateSignWall`! nb, `gateUnfolds`! tn, `gateBares`! b; crescent: `crescentTurns` nb, `cradleShut` tnb; silent: `doorsJam` tbc; swarm: `cageCloses`! t |
| 8 | voice | the living ones' calls: throat, chest and water, a pitch a boss | 4 | 3 | 1.5 | sounds: `groan`! t; devilfish: `rayCalls`! tnb, `rayEye`! t, `rayHolds`! nb, `rayCoils`! tn; crescent: `crescentCalls`! tnb, `broodStirs` tnb, `broodOut` tnb; communion: `communionOpens`! tn, `communionBreath` tn, `communionName` h; ghost: `ghostRises`! tb, `ghostGathers`! tn, `ghostForced` nc, `ghostCough` tn; diver: `diverPings` t, `diverWakes`! tnb; swarm: `swarmRallies`! tn; warden: `wardenRises` tnb; gate: `gateWakes`! n, `gateStands` t, `gateIsWhole`! tnb, `gateWreckAnswers` h, `gateSignWhole`! h, `gateSignWar`! t; walker: `walkerWakes`! nb; organ: `soundNears` t, `satelliteSeeks` b; bloomarmy: `packHum` tn, `podLetsGo` tn |
| 8 | toll | one great struck thing, far down | 3 | 3 | 1.1 | walker: `walkerTolls`! tn; gate: `gateSignKnocks`! tn, `gateSignStar`! t, `gateSignHollow`! t, `gateSignRope`! tn, `gateSignThreads`! tnb, `gateSignLeap`! h, `gateStrayTurns`! nb, `gateLast`! t; organ: `guardRings` t, `hullRings`! t, `hornsSwell`! tnb; sounds: `bossSeal` tn |
| 8 | hullGroan | metal under too much load | 2 | 3 | 0.7 | silent: `hullGroan` h, `tooDeep` tb, `lost` t; walker: `walkerVents` tn; gate: `gateWrings` tnb, `gateHusk` nb; storm: `coilFalls` b, `fortSpent` tbc, `rodBreaks` nbc; crescent: `crescentSpent` tnb; rogueguns: `rogueThrown` h; swarm: `clampsOff` nc, `swarmStops` t; groundwar: `arcDies` t; fight: `killed` h |
| 8 | steam | pressure let out: gas, steam, spores | 3 | 3 | 0.7 | storm: `gasVents`! tnb, `gasLaid` tn, `gasFeels` tn; diver: `diverSteams` tnc, `diverBoils`! tn, `diverSpouts` tn, `diverLays`! tnb; gate: `gateSpouts` tn; walker: `walkerPours` tn; sounds: `spores` tn, `jetsTell` tn, `acidJets` tn, `acidGulp` h, `sacBurst` tn, `heatRoar` n; rogueguns: `rogueSpit`! h, `rogueSpits` h, `rogueThorns`! h, `rogueBurn` tn, `rogueLampsBurn` tnb; crescent: `thornsLit` tnb, `thornsThrown` tn; bloomarmy: `podOut` tn; ghost: `ghostWarms` t; devilfish: `rayBurns`! tn |
| 8 | slash | a blade or lash through air and plate | 3 | 3 | 0.5 | gate: `gateSlash` tn, `gateBattery` tn; devilfish: `rayLash` tn; sounds: `bladeShriek` tn; swarm: `spearRoars`! tn, `droneRip` n, `droneTap` tn; walker: `walkerSweeps` tnb; digger: `diggerTears` tnb, `diggerBreaks` tn; storm: `ballCrackle` b, `dartIn` nbc; silent: `gustTell` n, `torpedoRun` tn; diver: `diverDives` tn, `diverRises` tn; airfield: `airfieldRun` tnb; crescent: `raiderClear` nb; rogueguns: `rogueBeamBurns` tnb; ghost: `ghostTears` tn |
| 8 | bed | a hum that holds: a seamless 3 s loop, no longer a bare oscillator | 1 | 3 | 0.6 | devilfish: `rayWalls` tn; diver: `diverHouse` tnc; gate: `gateBed` tn; ghost: `ghostHum`! t, `ghostWall` tn; sounds: `beamsHum` tn; storm: `wallLive` tnb; swarm: `swarmHum` h |

- **Shared is a start, not a promise.** `rising`, `gears`, `hinge`, `voice`, `toll`, `steam` and `slash` serve many names: each boss plays them at its own pitch, speed and level, and its own layers on top are chosen in its build.
  A warning that `soundcheck --apart` finds nearer its neighbour than today's pair gets a recipe of its own. This is the weakest part of the plan, and the likeliest to grow.
- **As long as the warning:** sounds that take `seconds` are baked at the lengths the game's numbers give (section 3, point 5). Lock warning and lock tick rise with progress: baked at four heights, the nearest played.
- **The held sounds in `audio.js`** (engine, beam, charge) follow the ship's speed and power moment by moment, which a baked take cannot. They keep their live pitch and get a baked loop under them, in build 7.

## 13. What it adds

| | first half | second half | together |
|---|---|---|---|
| Sounds | 109 | 318 | 427 |
| Recipes | 30 | 35 | 65 |
| Samples if all were held, MB | about 30 | about 20 to 24 | 50 to 54 |
| Always held (first 1 and 2), MB | about 14 | about 9 to 11 | 23 to 25 |
| Baking, one worker | about 6 s | about 4 s | about 10 s |
| Code, gzipped | 12 to 15 KB | 8 to 10 KB | 20 to 25 KB |

Measured for the 19 sampled: 1.75 s in one worker's time, 10.2 MB. The rest is estimated from them.

**All of it does not fit in 40 MB, so not all of it is held.** What gives, in order: recipes of first 3 are baked for the sector ahead and dropped after it (section 3, point 6), which leaves about 15 MB for a sector and its boss;
then tails over 1.5 s go to a quarter rate; then the third take of any ability. Nothing of first 1 or 2 is dropped. The download limit of 25 KB is nearly used up: build 8 reports it before it starts.

**Ready at once.** Sound may only start with the first key or click, and that first click is itself a menu sound. So the menu's four recipes (`seat`, `lock`, `stop`, and the warnings `missileWarn`, `lockWarn`, `horn` right behind) are baked first,
ahead of the guns. They are short: the three menu recipes are a few hundredths of a second of work. Until they are there, today's sound plays, and where there is none today, nothing does. `engineStart` comes next, as launch is the first long one.

## 14. In the mix

In the 15 s stretch of play (all heavy guns, flares and nova in it) the missile warning stands 20.1 dB clear in its clearest third octave, its urgent form 24.2 and shield down 38.4; today 24.5, 22.4 and 56.9.
Before the three mends of section 4 it was 14.2 dB: **they are needed**, and the samples' player has them, with a dip of 9 dB at 1.8 kHz. 20.1 is hardly over the limit.

- Menus and messages never duck the game; a hail keeps its duck. No message starts while a missile warning sounds: it waits for a pause of 0.3 s, at most 1.5 s. New behaviour: today it does not wait.
- Abilities are yours, so they give way to warnings as your guns do.

## 15. Builds 5 on

Each its own PR, after builds 1 and 2 (the engine and the blasts); 3 and 4 may come before or after. The gates of section 8 hold for all.

5. **Menus and launch.** The bus without a room; move, choose and back wired to every screen, the keyboard too. Extra gate: forty moves in ten seconds never tire or pile up (at most one each 0.05 s); the first click is never late.
6. **Messages and warnings.** Extra gate: each warning told from the others and from its old self's neighbours by `soundcheck --apart`; every one 20 dB clear, or as clear as today where that is less.
7. **Abilities, modules, engine.** Extra gate: each told from the others with the eyes shut, in the film; the act no later after the key than today.
8. **The bosses' voices, a boss or two a PR** (8a, 8b and on): the devilfish and walker; gate and organ; diver, digger and ghost; storm, rogues and swarm; the Bloom's and the town's. Extra gate: each boss's warnings apart; 40 MB held through a run.

## 16. For the owner

1. **Do menus need a sound for just moving over things?** Proposed: yes, very quiet, and a switch in Settings.
2. **The bosses' voices as well (build 8)?** You named menus, messages and abilities. Proposed: yes, but last, and only if they sound thin beside the new ones.

## Built

Build 1, the engine and your guns, with the three electric sounds of section 10.

- `src/audio/baked/` makes the samples in a worker after the first key or click; till a recipe is ready the plain sound plays. Nothing is baked with effects off or for a sound out of hearing.
- A gun changes from plain to baked only after a pause in your own shots; others' do not count.
- A sound holds its place on its bus for its body, as long as the plain one; what rings on is not cut and takes no place. Over `RINGING` (6) of those on a bus, the quietest is let go over 60 ms. Others' never let go of yours.
- Room tails are capped apart (`TAILS`, mix.js), hushed under a warning, and brought back if it is cut.
- The `warn` duck takes your guns to 0.55 (and since build 2 hits and blasts to 0.35).
- Loudness is as before. The three electric sounds are pinned by `tests/baked.test.js`.
- Open: the arc gun and arc burst leave a missile warning under the 20 dB rule (figures in the PR); the owner's ear on them in play (`docs/verify/sound-weight.md`).

Build 2, hits and blasts: the nine recipes of order 2, and everything of its rows in the table.

- `users.js` has an entry for each kind of a sound (`hit.shield`, `hitYou.hull`, `explosion.large`); `userOf` picks it from what the game says. An explosion's place says `what` it was where
  that is not a ship: a missile, or a great gun's shell (`boom`: the walker's, and a siege gun's in a ground battle). A rocket of a rack that bursts is a missile too. Great guns' own shots and strikes are build 4's `greatShot`.
- Still plain, as the table asks nothing new for them: hits on living flesh, weak hits, hits on a sealed hull, a breach's arcs, an empty frame blowing. They are short and light on purpose.
- Differs from the table: a drop on your shield plays `shield`, on your hull `hullHeavy`; a broadside's hit is a run of three heavy takes; a strong hit on a shield is the shield, 1.38 as loud.
  A bigger ship's blast is louder by as much as before (`blastLoud`), not lower: its recipe changes at `BIG`.
- The approved takes are pinned by `tests/baked.test.js`. No old maker went: each is the stand-in until its recipe is baked, and all there is where no worker starts.
- **Warnings.** The `warn` duck takes hits and blasts to 0.35 (they were 0.7 and 0.75); your shield going down has its own, `bared` (0.15); a boss's great blow, itself a hit or a blast, keeps the old
  one (`blow`), so as not to turn itself down. Over hits and blasts as thick as the game's own dogfight and fleet battle throw them, in the plain maths of `tests/bakedmix.test.js`, dB:

  | Warning | Dogfight | as it was | Fleet battle | as it was |
  |---|---|---|---|---|
  | missile | 23.5 | 35.8 | 20.8 | 20.6 |
  | missile, urgent | 22.8 | 27.4 | 20.2 | 21.9 |
  | your shield down | 23.3 | 42.9 | 18.0 | 24.7 |
  | a lock begun | 16.5 | 47.8 | 7.3 | 13.5 |
  | a lock all but on | 11.1 | 13.8 | 9.2 | 14.2 |

  Under the 20 dB of section 5, and further under or newly so: your shield going down in a battle, and both notes of a lock. Build 6 gives the warnings their own sounds and has to mend it. The game has no sound for a low hull, only the radio.
- **The fleet battle's own 20 seconds through the real mix, old sounds and new:** at most 61 and 74 sources at once, rings and tails among them; the loudest second -17.8 and -17.4 dB; the peak 0.53 of 1 in
  both; the limiter takes off 3.8 and 3.6 dB in the middle of that second. Audio thread 20.7 and 22.2 ms a second (21.3 with build 1 alone), main thread 1.1 and 0.9. So the audio thread does 1.5 ms a second more than the old sounds, over the "no more than today" of section 5.
- Samples of every recipe together 18.9 MB of the 40, 14.2 of them kept for everyone. The download grew by about 2 KB gzipped.
- Recordings (`soundrecord.mjs`, films with `--sound`) wait for the baked sounds (`audio.baking`).

Build 3, everyone else's guns, the electric sounds, the jaws, the lance and the quake:

- Six recipes in `src/audio/baked/recipes.js`: `foeBolt`, `foeSlug`, `foeCannon` (a ship's or a walker's gun), `launch` slowed down (rockets), `zap` and `lightning` (section 10). The same recipe at another pitch for each who fires it.
- **Never taken for yours** (*Ruling*, `tests/foeguns.test.js`; `PRINT=1` prints the table). The middle of a shot's power, theirs against the nearest of yours of that kind:
  - `foeBolt` stays as the owner approved it. It is not lower than yours but higher, by an octave or more: 431 Hz (366 and 345 from a ray and a gate) against 162. Held against your bolts (blaster, twin shot, turret); your rail, one great
    shot and not a run of bolts, lies at 307, so only half an octave off.
  - `foeSlug` is lower, duller and shorter. Its approved take has 2.3 dB more on top than the sample the owner heard, for a laptop: accepted.
  - `foeCannon` and their `launch` are lower and duller. Longer than yours, which is free: a ship's gun is longer than a fighter's.
- **Loading by sector.** `foeBolt`, `foeSlug` and `launch` are made for everyone. `foeCannon`, `zap` and `lightning` are made as a sector with a great gunner or lightning in it is made (`sectorSounds`), so the jump covers it; elsewhere
  (a wing that strays in, a debug key) when first heard. As the next sector is made, the last one's own are let go: kept, waiting or still being made. What both want stays.
  Memory, with every gun of yours at once beside them: an attack on your base 27.6 MB (5.9 its own), the worst; a ground battle with a Keep 27.2, a gas giant's fortress 24.2, a Storm Fort 23.3, a fleet battle 22.6, a sector with none
  of it 21.7. The limit is 40. `PRINT=1 node --test tests/baked.test.js` prints them.
- **Measured through the real mix** (Chrome, off line, main's sounds and these in turns). The fight is the thick one of `tests/warnfight.js` with everyone else's guns added at a density chosen by hand (the clearances below also at the counted one),
  the middle of three takes.
  - Cost of 24 s of the fleet battle on the audio thread: 24.4 ms a second, main's 31.5 (the best of six, in turns, on a busy computer).
  - `walkerShot` by itself, close by: peak 0.53 before the limiter (main's 0.44), 0.50 after it (0.48); the limiter takes at most 4.2 dB (3.8).
  - **Weapons on `ships` moved** to the buses that give way to a warning, each as loud as before within 0.4 dB (`bulwarkMissile`, the faintest, 1.0):
    to `guns` `rogueRocketsAway`, `rogueRocketBurns`, `rogueThrown`, `thornsThrown`, `bulwarkMissile`, `bulwarkFlares`, `railsRun`, `greatGun`, `bladeClack`; to `hits` `bulwarkHit`. `tests/foeguns.test.js` holds it for
    every weapon. What only moves (a walker's foot, a digger landing, a cable thrown to a wreck) stays.
  - Warnings (main first): dogfight 18.6 dB or more, each clearer than on main. Fleet battle at the density chosen by hand: a missile 16.6, 19.4; urgent 18.1, 21.0; your shield down 19.1, 19.1; your hull low 22.3, 21.5;
    a lock begun 9.4, 12.4; half on 14.2, 19.0.
  - The same at the density **counted in the game** (fleet battle, sector 8, each side, two seeds, the busiest 6 s: others' energy bolts 5 to 7 a second, autocannon 3 to 4, launches 3 or fewer, allies' shots 8 to 15;
    no rogue rockets): against the Hegemony a lock begun 10.9, 11.1, all else 15.4 or more; against the Compact a lock begun 10.8, 10.5, all else 15.9 or more. The lowest is 10.5. Measured before the three recipes below.
  - **Again with the three recipes below**, over hits and blasts as thick as the loudest three seconds the game gave (`THICK`: in the battle 8.7 hits a second with your own, before 6; `fight` there now keeps to the mix's cap).
    Through the real mix, the middle of three takes: dogfight, a lock begun 18.2, all else 21.4 or more; fleet battle 11.3, 15.8 or more; against the Hegemony 10.6, 15.7 or more; against the Compact 10.3 (main's sounds in the
    same fight 10.8), 14.9 or more. The lowest is 10.3.
  - In plain maths the thicker dogfight left a lock begun at 19.8 dB, under its floor of 20. What covers it is the rush of something passing close, on `yours`, which gave way to a lock by 2 dB where all else gives 3. It gives 3 now
    (`DUCKS.lock`): 20.4. So your own guns too are 1.2 dB lower while a lock is on you. That was one draw of which take of a sound plays.
  - **No floor rests on one lucky draw** (`overDraws`, `tests/warnfight.js`). Every warning is now measured over the same eight draws: their mean is held to the floor, the worst to 1.5 dB under it. No floor moved, and no sound
    or cut had to. Mean, and worst, in the dogfight | in the battle: a lock begun 20.4, 19.4 | 15.7, 14.4 (floors 20 and 14); a third on 25.4, 25.1 | 21.8, 20.9; half on 26.5, 25.8 | 22.5, 21.3; all but on 22.8, 21.6 | 20.4, 19.4;
    a missile 25.7, 24.5 | 22.2, 21.2. Over forty draws a lock begun has the mean 20.3 | 15.6, and each eight of them in turn 20.1 to 20.5 | 15.0 to 16.2; the worst of the forty are 18.7 | 13.3. All but on in the battle: 20.6.
    With the lock's cut at 2 dB for all instead of 3, a lock begun has 19.3 in the dogfight, and the test fails.
    The destroyers' five warnings, which came with main, are held to 20 the same way. In the battle the worst draw of the hatches' knocks was 1.7 dB under it, so they are 0.4 dB louder (`destroyerKnocks`, 0.447 to 0.47): 20.5, 18.7.
    The next nearest there: its charge 20.8, 19.7, and its dish 20.6, 18.5.
  - **The Bloom's sky guard** keeps the sounds it came with, as all the Bloom's acid guns do. Its two shots moved from `ships` to `guns`, so that they give way to a warning, each as loud as before within 0.1 dB.
- **`jaws`, `foeLance`, `quake`**, three takes each. `jaws` is two struck plates, the second a moment on the first: `raySnaps`, `cageShuts`, `clampTakes`, `wallCracks`, `bladeClack`, `droneSnap`. `foeLance` is your
  lance torn slower with its top taken off: `rayLance`, `rayTight`, `glassShot` (an entry for each size), `cannonThrows`; 92 to 120 Hz at its middle beside 123 and 145 of yours, 3 to 7 % over 1 kHz beside 12 and 15.
  `quake` is one blow and the ground rolling: `walkerStamps`, `walkerStep`, `walkerKnee`, `podLands`, `diggerLands`. Nothing in them is small or bright.
  - As loud as the plain ones within 0.1 dB near by (`bakedlevels.mjs`, several takes averaged); one take of each from further off (0.6) came out 0 to 2 dB under, `walkerStamps` the most.
  - `jawsShut` has a recipe of its own, `berth`: main's half second of motor, as loud beside the jaws as there (8.1 dB under them through the mix), heavier, and two pairs of `jaws` at main's instants, 0.48 and 0.56 s.
  - Made only for the sectors that need them (`sectorSounds`): at most 27.6 MB in all, an attack on your base. What a sector can play is read off the fight, and
    `tests/baked.test.js` goes through every line of the game that plays one of them: a fight that plays what its sector does not load fails.

Build 6, messages and warnings:

- Twenty recipes in `src/audio/baked/messages.js`: the missile, a lock at four heights (`LOCKS`), your shield down, your hull low, your own lock, the paint, the two hails, orders (the squadron's too), the recording, the
  jump trap's siren, the town siren, the two horns, the Warden's lamps and the ticks of the Keep's and the Storm Fort's flak rings. The siren, the horns and the lamps ring outdoors, the rest in the cabin.
- **Left plain on purpose:** Communion's hint (a voice already) and `lockingUp`, a five-second hum as a boss's parts join: an engine, not a message.
- **Your hull low is new** (`src/audio/lowhull.js`): three even calls at 311 Hz as hull and flesh together fall under a quarter in flight, once, and again only after you are mended over a third. It waits 0.12 s, so the blow
  that kills you warns of nothing; a run that starts so does not warn.
- **A lock's cut.** It lasts, so it may not hold the fight down as a missile does. Each height is two notes whose strong parts lie together, and the fight gives up one narrow piece there (24 dB, Q 3, at 1.56 to 2.4 kHz) with 3 dB
  over all (`DUCKS.lock`). The other warnings take a wider, shallower piece of their own range. No filter stands in a bus but while a warning sounds.
- **Messages wait** (`src/audio/waiting.js`): a hail, orders, a recording or Communion's hint asked for while a missile's warning sounds is said once the last chirp is 0.3 s past, or after 1.5 s; the newest of two of a kind; none outlives its sector.
- **A place in the mix takes its input as one ear.** Before, a stereo tail ringing in a place made every plain sound there 3 dB louder in the middle and 5.9 at the side; now nothing changes at any side. What it costs: the tail
  itself, its two unlike ears folded into one, is mostly 2 to 3.5 dB (0.2 to 5.8) under the same tail unplaced. A sound takes its place once, so there is no step within one.
- **Baked from the first time.** What every sector needs is made as sound comes on (`ORDER`, now with the jump trap's siren). A sector's own (`sectorSounds`: the recording of a voyage, the town siren of an attack on your base,
  the horns of a ground battle, the Keep's and the Storm Fort's ticks, the Warden's lamps) is asked for as the sector is made, before the rest, so the jump covers it. All of it is made in the workers; the game's own thread only copies
  the samples in, and the largest copy is still the big blast's 2.5 MB. Memory: 0.4 MB more for everyone (16.3 MB kept), 0.2 to 0.4 MB in a voyage, the Keep's, the Fort's or a Warden's sector, **1.6 MB in a ground battle and
  1.5 MB in an attack on your base**. Those two were held before too, from the first call on. All recipes together 25.4 MB of the 40.
- **How clear each warning stands, dB,** over hits and blasts as thick as the game's own fights throw them. *Chrome*: one recording of the built game's mix, limiter and all. *Maths*: `node tests/tools/warnclear.mjs`, without the limiter.

  | Warning | Dogfight, Chrome | Maths | Fleet battle, Chrome | Maths |
  |---|---|---|---|---|
  | missile | 25.6 | 26.4 | 19.4 | 22.2 |
  | missile, urgent | 27.3 | 26.1 | 25.3 | 23.4 |
  | your shield down | 29.2 | 31.8 | 17.7 | 22.5 |
  | your hull low | 33.7 | 31.6 | 23.0 | 21.9 |
  | a lock begun | 20.4 | 20.2 | 15.1 | 14.8 |
  | a lock half on | 24.9 | 25.5 | 21.0 | 22.2 |
  | a lock all but on | 20.9 | 22.7 | 19.9 | 20.3 |
  Under the 20 dB of section 5 in Chrome, all in a fleet battle: a lock begun, your shield going down, and by a hair the missile and a lock all but on. In the maths every warning is clearer than build 2 left it. The gate of section 15 is so met but for your shield going down in a fleet battle, 2.3 dB short, and the missile and a lock all but on, 0.6 and 0.1.
  Chrome is within 2.8 dB of the maths but for your shield going down in a fleet battle (-4.8): the limiter is still held down by the hits that broke it, and the maths has no limiter.
- **Loudness** in Chrome: the fleet battle -22.4 to -22.5 LUFS, the dogfight -26.9 to -27.1. **Cost** in the sample battle: audio thread 42.4 ms a second, main's 43.2, the best of five in turns; game thread 2.5 and 2.4.
- **Apart** (0 is the same; the Devilfish's two nearest signs are 0.54): the hegemony's hail and the growl of a short tell 0.43, their horn and the hegemony's arrival 0.45, the two hails 0.49, your own lock and a far missile 0.50, all others 0.59 and over.
- **Not built:** section 12 gives build 6 three more recipes, `tell`, `whistle` and `chime` (the bosses' tells and alarms, falling shells, the gate's notes). They play as before; no build has them yet.

The great guns and the great ships' deaths (`great-sounds`).

- The great guns have recipes of their own (`greatCharge`, `greatShot`, `satGun`, `gateBlow`, `wave`), a navy's broadside and a Bloom's differ; `users.js` says which plays which.
- A great ship's death is one sound (`shipDies`, recipes `wreckSteel`, `wreckLiving`, `wreckScrap`), begun as she is lost and lined up on the moment she splits (2.5 s, a capital 5 s). The blasts she splits in (`splits` on the sim's `explode`) are silent, the small ones before are not. Leaving the sector, the run or the game fades it over 0.5 s (`deathLeft`, main.js).
- Played, the loudest half second: great gun -15.4 LUFS, deaths -14.5 to -14.7, with everything else -13.9 to -14.0. They carry their weight under 150 Hz, with no drive, so warnings keep their place (`OVER_DEATH`, tests/bakedmix.test.js). A destroyer's charge is 14.5 dB clear at the split, accepted.
- What dies so is said in one place (`deathIn`, src/audio/deaths.js): every boss but the Gate, which breaks open, and the Starwake, which is not killed; capital ships, cruisers, destroyers. Ironmaw and the drone swarm have no falling wreck: theirs begins at the blast (`ends` on the sim's `explode`).
- A cruiser's and a destroyer's are the same recipes, higher, shorter and quieter (`.lesser`): in Chrome alone -15.3 to -16.1 LUFS, 0.1 over the loudest great gun at most, and -14.4 with everything else. The test holds them to 2 dB over it (tests/bakedmix.test.js).
- A sector bakes the deaths it can have (`lossesDue`, world.js); a great ship, a cruiser or a destroyer it was not known to bring has hers made ready as she comes (`bringsLoss`).
- The blasts she splits in play as plain ones when no death is sounding.
- While the game stands still (a pause, the settings page, a hidden tab) a death and a great gun's charge (`IN_STEP`, src/audio/audio.js) are cut, and go on from there with it, in step with what is seen; a plain one does not, and the plain blasts are heard. Every other sound is played out or lost as before.
- `bakedlevels.mjs` has no row for the deaths: their levels are set by hand in `BAKED_SHEET`.
