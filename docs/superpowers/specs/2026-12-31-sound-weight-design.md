# Heavier sounds: weapons, hits and blasts, then all the rest

**A design, not built.** Nothing in `src/` has changed. 31 December 2026.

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

The game has 427 sounds (`SOUNDS`). **All change: 109 in this first half, 318 in the second** (sections 10 to 15; 146 of those are on the warnings' bus). The 109 are made from 30 recipes, 18 of them the samples'.

The samples alone would come to some 140 MB if each changed sound had its own. Instead a **recipe** is shared: the same baked takes serve
several sounds of one kind, played higher or lower (0.7 to 1.3 times) and at their own level. A sound that turns out too like its neighbour gets its own recipe in its build.

*Today* is what the code makes it of now: tone, noise, buzz (a bent tone), clang (struck metal). *Takes* are how many versions of it there are; two in a row are never the same.
*First* is the order of baking: 1 before all else, 2 in every sector, 3 only where the sector, its boss or your ship can play it. A recipe marked * is one of the approved samples.

| Build | Recipe | What it is | Takes | First | Sounds, and the file each is in | Today |
|---|---|---|---|---|---|---|
| 1 | pulse\* | wire bolt | 5 | 1 | weapons: `blaster`, `turretShot`, `twinShot` | tone, noise, buzz |
| 1 | scatter\* | shock, barrel, breech | 4 | 2 | weapons: `scatter` | tone, noise, clang |
| 1 | rail\* | snap, rails, wake | 5 | 2 | weapons: `rail` | tone, noise, clang |
| 1 | needle\* | dry clack | 8 | 2 | weapons: `needle`, `needles`, `spray` | tone, noise |
| 1 | launch\* | clamp and motor | 3 | 2 | weapons: `seeker`, `penetrator`, `swarm`, `pod` | tone, noise, clang |
| 1 | cannon | short heavy gun | 4 | 3 | weapons: `massdriver`, `ricochetFire`, `flak`, `stolenShot` | tone, noise, buzz, clang |
| 1 | mortar | tube cough, low blow | 3 | 3 | weapons: `mortar`, `mortarstrike` | tone, noise |
| 1 | lance | torn air, held hull | 3 | 3 | devilfishear: `beam`; weapons: `beamsurge` | tone, noise, buzz |
| 1 | arc | hard sparks | 4 | 3 | weapons: `arc`, `arcburst`, `emp`; sounds: `arcLeap` | tone, buzz, noise |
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

One name, several sounds: `hit` goes by shield, light or strong; `hitYou` by shield or hull; `foe` by energy or kinetic; `explosion` by size.
`explosion` knows only a size (the samples' missile hit is today's at size 7), so a missile's hit cannot be told from a small ship's end: it gets an argument for what blew up.

**To mend in the samples before they are used**

- Rail gun and missile hit are too alike. The rail loses its fire layer and some low (30% to 20%) and keeps the long falling wire; the missile hit keeps the
  fire and gains struck hull. Gate: `soundcheck --apart` finds them no more alike than the pulse and the scatter.
- More takes: needle 5 to 8, rail 3 to 5, foe bolt and slug 4 to 6, the great gun's charge 1 to 3, its shot 2 to 3.
- "You are hit" and the light hull hit have little above 200 Hz: more weight at 200 to 1000 Hz. Gate: with everything under 200 Hz cut,
  as on a laptop, each loses at most 6 dB of loudness.

**Left to the second half:** the other 318, each in the table of section 11. The great gun's charge (`rogueGreat`) is a warning made in this half; it keeps its place on the warnings' bus.
`audio.js`'s held beam takes the `lance` recipe for its start and end.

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
2. The `warn` duck also turns `yours` down, to 0.7. Today it does not touch your own guns, and they are now the densest thing there.
3. Tails fall to half under any warning; the blow itself keeps its level.

Not by making the warning louder. The boss's tell, the lock warning and shield down are measured the same way, each against its figure today: none may lose more than 3 dB, and none may fall under 15 dB or today's figure, whichever is lower.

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

## 6. Where it meets the music

The music work owns the music bus's level, its share in every duck, and `BAND`. This work owns all other buses and shares. Three things are shared:

- **The limiter.** Both are measured together, in one fight and one boss fight, before whichever lands second does.
- **The bottom.** Under 60 Hz the blasts have it. Music that wants deep drums gives way through the `big` duck that is there already.
- **The great moments.** A boss's great gun holds its breath for 0.1 s before it fires; the music should leave that gap too. This needs one new signal from the sound to the music, built with PR 4.

## 7. Tests

**In Node, no browser** (`npm run t`), since the maths is plain:

- Every recipe, every take: no bad numbers, starts and ends at nothing, peak at most 0.98, loudness within 0.5 dB of -16, its shares of low and air within reach of what it asks, and the same seed gives the same samples.
- Takes of one recipe differ; rail and missile hit differ by the gate in section 2; the laptop test for the thin ones.
- Every name in a built table has a recipe and every recipe a user; a name whose build has not come has none.
- The bookkeeping with a pretend worker: order, a sound not ready gives today's, no change of voice inside a burst, a worker that fails, the limit, and never dropping what the sector can play.
- **The warnings:** the 20 s fight added up in plain maths: takes at their sheet levels, distances and duck shares, and the warning's own sweep, its room measured in its own band. Fails under 20 dB.
  It leaves out the limiter and the bus room, so `soundcheck` measures the real mix in Chrome before each PR and the two are compared once.

**By ear.** Each build makes a film like the samples': old, then new, equally loud, each sound alone and then a fight, under 60 s. The owner hears it before it lands; nothing lands on figures alone.

## 8. Builds of the first half

Each its own PR; the game is whole after each. All have these gates: the tests above, the cost table, the warnings at 20 dB, and the owner's ear on the film.

1. **The engine and your guns.** `src/audio/baked/`, the worker in the build, the stand-in, the tail limit, the mended ducks; the recipes of build 1. Extra gate: first shot after the first click is never silent; play with the worker refused. The largest build; if it must be split, pulse alone is the first half.
2. **Hits and blasts.** What blew up becomes an argument; "you are hit" and light hull hits mended. Extra gate: shield, light, heavy and you told apart with the eyes shut, in the film.
3. **Everyone else's guns.** Loading by sector begins here. Extra gate: a foe's gun is never taken for yours; a fleet battle's audio cost.
4. **The great ones.** Great guns, deaths of bosses and capitals, shock waves, the breath before the shot. Extra gate: each boss's warnings by `soundcheck --apart`, and the joint measure with the music.

## 9. For the owner

1. **How loud beside the music and today?** Proposed: as loud as now, only heavier. The film of build 1 has the same fight 2 dB louder at its end to choose from.
2. **Your guns a little quieter while a missile is coming?** Proposed: yes, to 0.7, only while the warning sounds.
3. Abilities and modules: answered. They change, in the second half.

# Second half: menus, messages, abilities and the rest

The owner, told that these would stay as today: "Menus messages and abilities all need updating." So they change (*Ruling*). How, with what and in which order is a *Proposal*, all of it.
Samples: `docs/mockups/soundrest/`, by `node docs/mockups/soundweight/render.mjs <out dir> measure fight film --set soundrest`. The owner has not heard them yet.

## 10. The character

One family for the whole cockpit.

- **Menus:** heavy switches and good metal; no beeps, no chimes. The made sounds are 0.02 to 0.24 s long. Today's dock bus then adds its own room, which takes some past 0.3 s: menus get a bus without it.
- **Messages:** a relay closes, the channel's air opens, a tone of each side's own, the key let go. They keep today's two notes a side.
- **Warnings:** the same notes at the same moments, from a better horn. Never replaced by anything a player must learn again.
- **Abilities:** a breath in, the act, a tail. The act comes at most 0.07 s after the key, but where today's has a wait of its own (phase blink 0.17 s, uncloaking 0.34 s, Starfall as long as it is held).

**New to the game:** moving in a menu, choosing, going back, and a new objective have no sound today. Nor is there a hull-low warning; if one is wanted it is a design of its own, not a remake.

## 11. Every sound that was to stay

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

## 12. What it adds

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

## 13. In the mix

In the 15 s stretch of play (all heavy guns, flares and nova in it) the missile warning stands 20.1 dB clear in its clearest third octave, its urgent form 24.2 and shield down 38.4; today 24.5, 22.4 and 56.9.
Before the three mends of section 4 it was 14.2 dB: **they are needed**, and the samples' player has them, with a dip of 9 dB at 1.8 kHz. 20.1 is hardly over the limit.

- Menus and messages never duck the game; a hail keeps its duck. No message starts while a missile warning sounds: it waits for a pause of 0.3 s, at most 1.5 s. New behaviour: today it does not wait.
- Abilities are yours, so they give way to warnings as your guns do.

## 14. Builds 5 on

Each its own PR, after builds 1 and 2 (the engine and the blasts); 3 and 4 may come before or after. The gates of section 8 hold for all.

5. **Menus and launch.** The bus without a room; move, choose and back wired to every screen, the keyboard too. Extra gate: forty moves in ten seconds never tire or pile up (at most one each 0.05 s); the first click is never late.
6. **Messages and warnings.** Extra gate: each warning told from the others and from its old self's neighbours by `soundcheck --apart`; every one 20 dB clear, or as clear as today where that is less.
7. **Abilities, modules, engine.** Extra gate: each told from the others with the eyes shut, in the film; the act no later after the key than today.
8. **The bosses' voices, a boss or two a PR** (8a, 8b and on): the devilfish and walker; gate and organ; diver, digger and ghost; storm, rogues and swarm; the Bloom's and the town's. Extra gate: each boss's warnings apart; 40 MB held through a run.

## 15. For the owner

1. **Do menus need a sound for just moving over things?** Proposed: yes, very quiet, and a switch in Settings.
2. **The bosses' voices as well (build 8)?** You named menus, messages and abilities. Proposed: yes, but last, and only if they sound thin beside the new ones.
