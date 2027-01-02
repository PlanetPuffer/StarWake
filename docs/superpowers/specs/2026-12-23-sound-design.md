# Sound and music worth a war

Designed 2026-12-23. *(Owner)*: "Let's design better sounds and music, for boss battles, fleet battles. Upgrades. sounds for
when ships phase in, etc. Better sounds for diff weapons?" *(Proposal)*: approved with this spec
on 2026-12-23 (see the end); *(Ruling)*: a detail settled here.

**Listen first**: open `docs/mockups/sound/sound.html` in a browser. Every sound has **Now** (today's game code) beside
**Proposed**, with takes A, B, C where there is a real choice. It starts quiet; Esc stops it.
**It has been heard only as recordings on a phone.** It was made and checked by measuring and by looking at spectrograms, which find a
click, a clipped peak or a sound drowned by its neighbour, but not an ugly one. Your ears decide.

Read as *(correct these if wrong)*: **"upgrades"** is the sound of buying, fitting and levelling in the dock and the bay, and
a weapon sounding heavier as it is levelled. **"Phase in"** is ships jumping in from hyperspace: enemies, elites, bosses, allies,
capitals.

## 1. What it is today
- **One piece of music** for everything: a boss, a raid and a fleet battle all play the wave's band.
- **The dock is silent.** Buying, fitting, levelling, a new ship and a new rank make no sound: the game puts its audio to sleep
  in the hangar and on the run summary. The bay and the warp shop borrow the pickup chime and the repair hum.
- **Good news and danger are one sound.** `lockTone` is your own lock landing, and also a sniper's aim, a boss charging its beam,
  and three abilities. `bossAlarm` is a boss inbound, its last stand, a finisher opening and lost ground.
- **Weapons share voices**: the Mass driver is the Scatter gun; the Siege mortar and Spore pod are flak; the three missiles are
  one hiss. Every enemy gun has the same blip, energy, slug or acid. The Needle gun, Arc caster and Acid sprayer are 8 to 15 dB
  under the Pulse blasters, close to unheard.
- **Everything is mono**, nothing gives way to anything, and missiles, beams, flak, mortars, pods and EMP play at full loudness
  however far off they are.
- **Two faults** *(Ruling: fixed by PR 1)*: an explosion of anything over radius 6 outlasts its 2 s of noise and stops
  dead, a boss's the worst (hear "A boss breaks up", Now); and sound carries on when the tab is hidden on the route screen
  (`backlog.md`).
- 125 of the sim's 241 events have no sound written, and six more are listed and play nothing (§7).

## 2. Approaches
| | For | Against |
|---|---|---|
| **A. Grow the generator** *(pick)* | follows the fight bar by bar; every sector its own key; adds about 45 KB of code | the tunes are simple; no real strings or voices |
| B. Fixed pieces, as note data | a composed theme is stronger | needs a composer; a six-minute fight loops |
| C. Recorded files | the best sound | the game is one HTML file: 10 to 30 MB more, licences, and it cannot follow the fight |

A takes the best of B: **a short written tune for each side**. Everything stays synthesized with plain Web Audio nodes, which
Chrome, Edge, Safari and Firefox all have. No worklets: nothing here needs one.

## 3. Music that knows the fight *(Proposal)*
The place still picks the key and the seed the patterns, and a wave keeps today's band and chords (its first waves without the
hats). The big fights are all in the minor, on the place's own root, with chords of their own.

| Fight | Beats a minute | What makes it itself | Follows |
|---|---|---|---|
| Wave | 96 | today's band; low drums join in the last wave | first, middle, last wave |
| **Boss** | 84, 90, 98, 104 | its side's tune over great drums (A), voices (B) or running strings (C) | its phases (100, 60, 30% hull), then its last stand: a heartbeat, everything on the beat |
| **Capital raid** | 100 to 108 | one held note under all of it; running strings | a section falls, a player joins; the **finisher** drops to pulse and strings and the band climbs a semitone every four bars, up to a fifth |
| **Fleet battle** | A: 80 to 104, B: 72 to 88 | a march (A) or a slow tide (B); both sides' tunes trade | the four acts of the fleet war spec §3 |
| Squadron duel | 108 | nearly empty: wood, bass; your tune asks, theirs answers | the last pair |
| Bloom incursion | 66, 76 | no beat to march to: a slow heart, clicks, sliding voices | roused, drums in threes that never quite land |

- **A tune for each side**, two bars, grown from the hails they have: the Compact's horn rises a fourth, the Hegemony's brass falls
  one, the Bloom's voice slides, the rogues' is plucked and off the beat. Its bosses and capitals carry it, and so does a new rank.
- **Winning and losing** *(battle)*: the tune stays and its scale changes, one note brighter or one darker. It turns when the
  capitals' bars are 20 points apart and back at 10, so it does not flicker.
- **How it ends**: won, three chords home to a major one; lost, the winner's first notes over one held low note.
- **Hull at a quarter or less**: the band goes under water and you hear your heart, so hits and warnings stand clear.
- **Not tiring over six minutes** *(Ruling)*: the tune sounds in 4 bars of every 8; in a big fight the drums rest 2 bars in 16, but
  for one beat a bar; a step changes tempo and players; no drop, no siren, nothing bright held.
- Changes land on the next bar, 3.6 s at most (the slowest is the incursion); a last stand and a finisher on the next beat.
- When two apply: finisher, boss, raid, battle, duel, incursion, wave. Between fights, today's calm.

## 4. Weapons, hits and warnings *(Proposal)*
A shot is a **snap** (which gun), a **body** (its kind of damage) and a **tail**. Energy is a clean falling note, kinetic a crack
and a knock, explosive a push of air, acid wet. No two shots are quite the same. **Level 5 is about 3 dB louder than 1, lower and
longer, never brighter.** Numbers: loudness of the loudest 100 ms at level 1, then the middle of the spectrum, measured.

| Weapon | Now | Proposed | dB | Hz |
|---|---|---|---|---|
| Pulse blasters | a falling blip | A a round bolt, B a dry crack, C a low thrum | −29 | 1690, 1310, 830 |
| Scatter gun | a thump | a slam, the pellets fanning, the breech closing | −22 | 500 |
| Rail driver | a crack | a crack, the rails ringing, air closing behind | −21.5 | 1670 |
| Needle gun | almost unheard | a stitch, tiny and dry | −32 | 2020 |
| Arc caster | almost unheard | a spark tearing over a mains buzz | −29.5 | 2350 |
| Ricochet gun | a ping | a hammer on an anvil | −23.5 | 370 |
| Beam carbine | a hum | two notes beating, opening as it warms | −27.5 | 260 |
| Mass driver | the Scatter gun | a press at work, always the same beat | −26.5 | 340 |
| Acid sprayer | almost unheard | spat from a throat | −30.5 | 820 |
| Seeker missile | a hiss | unlatched, lit, gone | −25 | 690 |
| Penetration missile | the same hiss | a blade drawn, rising | −26 | 2710 |
| Swarm pod | the same hiss | the pod emptying, tube after tube | −26 | 410 |
| Lance | a whine and a boom | gathers, a breath of nothing, then the whole ship | −18.5 | 500 |
| Flak cannon | a pop | a heavy door, the shell on its way | −21 | 260 |
| Mine dropper | a tick | a clunk; half a second on, it wakes | −25 | 300 |
| EMP burst | a zap | the lights going, everything winding down | −18.5 | 660 |
| Siege mortar | the flak's pop | down a long pipe | −19.5 | 200 |
| Spore pod | the flak's pop | a cough | −24.5 | 2400 |
| Ironclad turrets | a thud | the same, under your own guns | −28 | 230 |

**Modules and side abilities** (all 26 on the page): all 18 abilities borrow another's sound today. Each gets its own, with a
family likeness: the Compact's clean, with a fifth in it; the Hegemony's iron and weight; the Bloom's a body.

**Theirs**: enemy fire by its kind, four voices, quieter than yours and from its side. An enemy missile is heard by distance.

| Hit on | Proposed | | Hit on | Proposed |
|---|---|---|---|---|
| a shield | glass | | armour that shrugs it off | a dull tick, 7 dB under a hull |
| a hull | a knock in iron | | a sealed boss | a closed bell |
| flesh | wet, a bubble after | | **you**, on the shield | close, low, in the middle |
| anything, strong against it | the same, with a crack | | **you**, on the hull | the loudest hit there is |

**A kill** of yours: its blast by size, and two low knocks under it; the last of a wave adds a third, higher. A
capital goes twice: the blast, then the rest of her, groaning.
**Warnings** each get one meaning: your lock is two high notes; a missile keeps today's beeps; **a boss's tell** is a low rising
growl as long as the tell; a boss inbound is its side's tune, low, over a great drum, and a last stand the
same in a hurry, over three hammers. The hail, your shield going down and an enemy's lock on you stay as they are.

## 5. Arriving and leaving *(Proposal)*
All one shape, longer and lower with size: **space draws in, a tenth of a second of nothing, and it is there.** The
landing says whose: glass, iron or flesh.

| Who | Lasts | Loudness | Different by |
|---|---|---|---|
| Small ships, a group | 0.5 s and a tail | −27 | one sound for the group, in place of the wave's horn |
| An ally | 0.8 s | −25 | two rising notes: a friend |
| An elite or ace | 0.8 s | −22.5 | heavier; heard however far, as now |
| A boss | 0.8 s | −16.5 | everything else gives way |
| A capital | 2.5 s | −14 | the same, and a hull groaning after |
| Leaving (ship, capital) | 1.3, 2 s | −25, −14 | drawn out of the world, a snap; a ship's leaving is silent today |

- Take A **drops** in with weight; B **cracks**: a hiss, then a whip.
- **Near and far**: further is quieter and duller. **Left and right**: heard from its side.
- **Your own jump** takes its beats from the smoother jump being built (its `JUMP` timings, not copied): 0.5 s drawn in as the
  stars stretch, and the tunnel closes; its hum, on the D and A of the music there, sinks over 2 s to lie under that music while you read the map; on the card it is back, with 0.3 s quickening, then the light takes every
  sound away; you drop out with a push of air and your engines come down over 0.8 s. From the
  dock it is the second half alone. *The page's Now is today's game; the smoother jump also brings today's arrival sound.*

## 6. The dock and the bay *(Proposal)*
Quiet and short: you hear them hundreds of times. Take A is **tools** (a ratchet, a bolt home, iron); B is **notes**.

| Moment | A, tools | B, notes | Lasts |
|---|---|---|---|
| Buy | two clicks and a bolt home | a fifth, up | 0.3 s |
| Cannot afford | two dull knocks; no buzzer | two low notes, down | 0.3 s |
| Fit | slides in, seats | a soft chord | 0.3 s |
| Level up | a bolt and a bell, higher each level; 5 rings on | a run, one note longer each level | 0.8 s |
| Ship bought | clamps let go, the engine wakes | a wide chord | 2 s |
| Rank gained | your side's tune over a drum | the same, plucked | 2.5 s |
| The bay: an order, a repair, rearming | a door and a launch; a ratchet; three rounds home | two notes; three up; three the same | 0.5 s |

The audio must be awake in the hangar, bay and run summary; it sleeps 2 s after the last sound, so a menu left open costs
nothing. **With sound off there is still no AudioContext**, there or anywhere.

## 7. The mix *(Ruling, but for the sliders)*
- **What gives way.** A missile or a boss's tell turns the music to 60% and others' guns to 50%; an alarm, both to 35%; a hail,
  50 and 40%; a capital arriving or dying, 50 and 30%. Your own guns drop only for an alarm (80%) and a capital (70%).
- **How many at once.** Your fire 10, others' 9, hits 8, blasts 6, ships 4, warnings 5, dock 5; a near one may take 2 more. A
  36-ship battle asks for about 35 shots a second and had 14 sounds playing at its most.
- **What it costs** (the mixed battle rendered off line, best of several; the machine was busy, so read the ratio): the audio
  thread **2.4 to 3 times today's**, about 65 ms for each second of battle against 25; the main thread 3 ms against 2. Before
  the sounds of a bus came to share 20 fixed places (5 sides, 4 depths), not a filter and a panner each, and the echo was
  cut from 1.7 s to 1.1, it was near 5. **Limit: 3.5 times today's**, which `--budget` fails over. The echo goes first (about 15 ms).
- **Loudness**: a wave's music about −33 dB, a boss's and a battle's up to −27.5; every effect's level is one number in one sheet
  (`sheet.js`). A limiter, then a ceiling nothing passes: −1 dBFS.
- **Laptop speakers** play little under 200 Hz, so low knocks carry overtones that let the ear fill in the note.
- **Two sliders**, music and effects *(Proposal)*, beside today's on and off (M) on the pause screen. Kept between runs.
- **The silent events.** These get a sound; the rest stay silent **with a written reason** (bookkeeping, or something else sounds
  then), in one table that a test reads.

| Event | Sound | PR |
|---|---|---|
| `broadside`; `broadsideHit` | gun after gun down its side; iron taking it (both on the page) | 2 |
| `sectionGone`, `coreExposed`, `capitalBlast`, `capitalDown` | a section breaks, the hull groaning; the last, a capital breaking up | 2 |
| `wingDown`, `freighterLost`, `convoyLost`, `shuttleLost` | one of yours is lost: a friend's notes, falling | 2 |
| `targetDown`, `nestLost`; `strikeMark` | your kill's knocks; a boss's tell, quieter | 2 |
| `consumableRefused`, `abilityRefused`; `bayRefused` | cannot afford | 2; 3 |
| `allyLaunched`, `allyDocked` | an order from the bay, by distance | 3 |
| `fleetOut`, `courierJump`, `shoalRun` | a ship jumps away | 4 |
| `bossPhase`, `battleOpen`, `battleOver`, `duelOver`, `sectorClear`, `waveClear`, `reservesOut` | the music's step or ending; the last a drum fill | 5 |
| `gustTell`; `geyserTell`, `rockTell` | air climbing; the ground about to open (on the page) | 6 |

## 8. Build plan
Each is worth having if it is the last. The page's modules move into `src/audio/` nearly as they are: `tone` and `burst` take what
`audio.js`'s own take.

| PR | What you get | Files (all with `main.js`) | Tier, size |
|---|---|---|---|
| 1. The mix | left and right, near and far, giving way, limits, two sliders, both faults | `kit`, `mix`, `sheet`; `audio.js`; the pause screen in `index.template.html` | full, ~700 lines |
| 2. Weapons and hits | your guns, abilities, hits, kills, enemy fire by kind, warnings | `tunes`, `weapons`, `fight`, `silent`; `audio.js`; in `world.js` a `kind` on `shot`, the target's class on `hit` | full, ~900 |
| 3. The dock | upgrades, ranks, the bay; audio awake in menus | `dock`; `audio.js` | small, ~250 |
| 4. Arrivals and your jump | after the smoother jump is merged | `arrivals`; `audio.js` | small, ~300 |
| 5. Boss and battle music | tunes, phases, acts, winning and losing, endings, low hull | `score`, `band`, in place of `audio.js`'s band; `music.js` | full, ~800 |
| 6. Raid, duel, incursion | the other three, the finisher, the storm's tells | `score`, the table of reasons | small, ~350 |

3 to 5 may go in any order after 2, which brings the tunes. 2 touches `world.js`, so not beside another build that does.

**Tests**: the score as data (every stage has its players, every note in its scene's scale but the Bloom's, the tune in 4 bars of 8,
drums rest, a last stand on the next beat); no bus over its limit in a recorded 36-ship battle; what each duck turns down and
that it comes back; near, far, left and right; every event type the sim emits has a sound or a reason (`EVENT_TYPES` lacks
`duelOver`, `wakeClaim` and `wakeRise`); the sliders kept; the audio asleep 2 s after a menu's last sound and on a hidden tab; a long explosion
heard out; no `AudioContext` with sound off. `tests/tools/soundcheck.mjs` renders every sound in headless Chrome and fails on
silence, a peak over −0.5 dBFS, a dead stop, DC, a console error or the limit above. **Each PR ends with you listening**, before it merges.

## 9. Measured, and not
Measured on the page, in Chrome: every sound, take and side, 24 s of every stage. None is silent, clips, clicks, stops dead or
carries DC; all 271 buttons were pressed live and heard by the tool, and Stop stops. **Not**: heard by anyone; Safari, Firefox or
Edge; a real six-minute battle; heat on your Mac (PR 1 measures it with `tests/tools/heat.mjs`).

## Decided (2026-12-23)
*(Owner, after five recordings from the page)*: "yes I like the music". They named no takes, so it is built with the picks
below, and **the owner listens to each sound PR before it merges**; a take is changed then if they say so.

1. **Boss music**: one for each side: iron for the Hegemony's and rogues', voices for the Bloom's, machine for the Compact's.
2. **Fleet battle**: A, the march.
3. **Pulse blasters**: A, bolt.
4. **Ships arriving**: A, drop.
5. **The dock**: A, tools.
6. **Two sliders**, music and effects.

## Built: PR 1, the mix
*(Owner, having listened to the recordings, 2026-12-23)*: "New sound good to go in".

`src/audio/`: `kit.js` (makers), `mix.js` (buses, places, ducks, limits), `sounds.js` (the 49 sounds as recipes: bus, length, duck,
gap), `sheet.js` (one number each), `hearing.js` (where a sound is from the camera), `volume.js` (the sliders' setting). `audio.js`
keeps when any of it exists and runs, the band and the held sounds. The page plays the game's `kit` and `mix`; its own copies are gone.

**Rulings**
- **As loud as before** at a full slider: every number on the sheet was set by measuring each sound beside the build before
  (`soundcheck --against`), to within 2 dB. A slider's gain is its square.
- **A saved "on" is both sliders full; "off", or nothing saved, stays off** and comes back full. The game still starts silent.
- **`M` and the corner button of the menus stay** as the quick off and on, and leave the sliders where they were. Only the pause
  screen's button gave way. A slider moved while the sound is off brings that one on alone.
- **A slider is heard as it moves**: 2 s of the sector's music, or the pickup's two notes, then asleep again.
- **In a menu only the dock's bus wakes the sound**, with no music; the fight's sounds are dropped there.
- **A boss's explosion lasts 4 s**, not the 17 its size asked for and not the 2 it got: past radius 6 its length grows with the
  size's logarithm. Any noise longer than its buffer now loops.
- **Your own sounds sit in the middle.** Everyone else's have a side and a distance, missiles, beams, flak, mortars, pods, mines and
  pulses too. Boss and beam tells come from their side but at full loudness, and duck.
- **Within 40 of you a sound slides to the middle**, so it does not leap across as it passes.
- **A placed sound is raised 3 dB**, what a panner's middle takes off, so nothing jumps as it leaves the middle.
- **On a full bus, a sound that others give way to still plays**: it takes the place of the quietest that does not, so no alarm or
  boss's end is lost and the limit holds. Of two such moments at once the deeper turns the rest down, each for its own time.
- **Enemy shots are held to their bus's limit**, not to one each 45 ms as before, and each differs a little in pitch (4%).
- **A capital breaking up turns nothing down yet**: its events are silent until PR 2, which gives them their sound and their duck.
- **What has come in since**: a shell of a broadside passing you is on you, in the middle; a mine waking to hunt is heard from its
  side, and one after you warns, and turns the rest down, as a missile does. `broadside` and `broadsideHit` stay silent until PR 2
  (§7).
- **What is not heard costs nothing**: a sound that is over is unplugged from its bus (left in, the audio thread asked every dead one
  for its silence, 14 ms of each second of battle), and a held sound (wind, burner, charge, carbine) runs only while heard.
- **The room is four short delays in a ring**, not the convolver the page had: the same size, width and loudness by measure (99% of it
  gone in 0.50 s against 0.51) for 3 ms a second, not 12.
- **A third fault, fixed**: turning the sound on in a menu left the audio running there until the next pause.

**Measured**
- The audio thread, the same battle rendered off line: 28 ms for each second, against 24 before the mix. `--budget` holds it to 3.5
  times a fixed load that costs what the old battle did, so later PRs have the room §7 gave them.
- `npm run heat -- --sound`, a fleet battle, 21 pairs of readings: the page's process 357 ms a second against 345, each reading
  50 either way, all at 60 frames. In two earlier runs of 6 rounds one of the new build's drew fewer frames; none of these 42 did.
  The dock (the least of 6): 22 against 24.
- The same dogfight and fleet battle flown in both builds (`soundrecord.mjs`): loudness within 0.2 dB, peaks −8.9 and −8 dBFS.
- `soundcheck --live`: no context made while the sound is off; asleep paused, on a hidden tab, and 2 s after a slider's sound.

**Not**: heard by anyone in flight, only the recordings by the owner; Safari, Firefox or Edge; headphones or speakers.

## Built: PR 2, weapons and hits

`src/audio/`: `weapons.js` (your weapons and powers, and which an arsenal id is heard as), `fight.js` (others' fire, hits,
blasts, kills, warnings), `silent.js` (broadsides, a capital breaking, one of yours lost, and `QUIET`), `dock.js` (`refused`;
the rest is PR 3), `tunes.js`, `tells.js`. The page imports them. In `world.js` only what events say changed: `shot.kind`,
`hit.cls`, `missile.weapon`, `bossWarning.side`, `lastStand.side`, `friendly` on a ship's `shot`, `missile` and `snipe`, the
owner of your own nova's `burst`, and 11 types the list had missed.

**Rulings**
- **A weapon's level** is heard from the arsenal's own: more below and longer, the sheet holding level 1 and level 5.
- **A capital breaking up** is `capitalBreak` (not in §7's table): the blast and then the rest of her, turning the rest down.
  `coreExposed`, `capitalDown` and `capitalFinished` are a section breaking; `capitalBlast` is its own blast by size.
- **`sectionGone` is silent**: it is a wreck's last fade, long after the break.
- **A nest lost is one of yours lost**, not your kill's knocks: the nests are what you guard.
- **A capital's core laid open** (`finisherOpen`) is the last stand's tune, in its side's; **ground lost** is `lost`.
- **A blast smaller than a dart's** (a rock, a small burst) is the quieter for it. A boss's blast is now 3 s, in place of
  PR 1's 4 s.
- **Allies' guns stay the pulse bolt**, quieter and placed; only the enemy's are by kind. Your fleet's ships in a fleet
  battle are allies: their missiles are the seeker's voice, and their Aegis taking aim is no warning.
- **A capital's ten blasts turn nothing down**, each at most a boss-sized 20; `capitalBreak` does the turning down.
- **A hit on you and your kill are always heard**, in place of the quietest hit when the bus is full.
- **A blade's hit is the hurt it does** (`hit` on you, shield or hull); a rider on a wingman is a lower shield hit.
- **A leviathan's charge** has no tell of its own, so its growl is 1.2 s.
- **A boss's tune holds its notes a little longer** than the page first had them: the Hegemony's left a hole the meter
  took for a cut.
- **Silent on purpose**: each event without a sound is in `QUIET` with why, and `tests/soundevents.test.js` holds every
  event to one or the other.

**Measured**
- `simtrace.mjs` against the base, the new fields left out: 95 of 95 scenarios the same.
- The battle rendered off line (`--budget`): 1.3 yardsticks against 1.1 before, of 3.5.
- Level 1 to 5: each weapon 2 to 3.5 dB louder, its spectrum's middle lower.
- No bus over its limit in a fleet battle flown in the sim (`tests/mix.test.js`).

**Not**: heard by anyone in flight; Safari, Firefox or Edge; headphones or speakers; the laptop's heat in a fight
(`heat.mjs --sound`).

## Built: PR 3, the dock and the bay

`src/audio/dock.js`: take A, the nine sounds of §6 (`refused` was PR 2's) and which one a purchase or a run's gain asks for;
`fight.js`: `snared`. The page plays the game's.

**Rulings**
- **A level is heard by the level reached**, 2 to 5, and a wingman's or a brood ship's as yours. An unlock, a slot, a consumable
  or a seed is Buy.
- **Fit** is a loadout, a ship chosen, a perk, or who flies with you; picking what is fitted already does nothing.
- **A ship changed to in the bay** is a ship bought: the clamps let go and its engine wakes.
- **A ship's mastery rank** has no row in §6. It sounds as a level on the run's summary, its third ringing on; a rank with
  your side is heard in its place when both come. The summary shown again on opening the page is silent.
- **What you cannot afford is refused aloud**, in the Shop, the Squadron page, the warp shop and the bay, by click or by key. A
  disabled button hears no press, so those buttons are now marked `aria-disabled`: they look as they did and keep the focus.
  In the bay and the warp shop, that holds for anything not to be had now, a full hull or a full kind too. In the Shop
  and on the Squadron page, what is at its most or locked stays silent.
- **One of your wing leaving or entering your capital's bay** is the order's sound, from where it is; several together are
  one. Ships you order sound as you order them, not again as they lift off, and the fleet's own fighters docking stay
  silent: they do it all battle.
- **Your capital's repair done** is the bay's repair, as is its order.
- **Silent**: calling a wingman home or telling them to stay out (the radio answers), landing and launching (§6 gives them none).
- **The Snare has its own alarm.** Built after this design, it borrowed the boss inbound; §4 gives a warning one meaning, and
  a trap is not a boss. Its three lines bite and pull taut to the notes they then hold on you, and its builder's
  klaxon calls twice, pitched by side. It turns the rest down as that alarm does.

**Measured**
- Loudness (loudest 100 ms): refused, buy, fit, mend, arm and an order −29 to −25; levels 2 to 5, −27.5 to −25; a ship −22.6, a
  rank −21.7; the Snare −18.9, under a boss inbound's −16 to −17.
- `soundcheck --live`: a level bought with the sound off makes no context; with it on, the audio runs with no music, and
  is asleep again within 3 s.
- `--budget`: 1.3 yardsticks, as before. Nothing in `src/sim/` changed.

**Not**: heard by anyone; Safari, Firefox or Edge; whether the bay's sounds carry over a fight.

*(Owner, having listened to PRs 3 to 5, 2026-12-24)*: "Yes sounds are good for the rest". The three went into `main` as one.
With them the Capital tab, built meanwhile, took its sounds from here: a fix is `mend`, an improvement a level's bell (the
first as level 4, the second as 5, ringing on), and a price you are short of the two knocks.

## Built: PR 4, arrivals and your jump

`src/audio/arrivals.js`: take A of §5, your jump in its parts, which of a frame's ships are heard (`comingIn`) and when each part
of the jump is (`createJumpEar`). `src/render/jumpbeats.js`: the jump's timings, for the picture and the sound both. The page
plays the game's.

**Rulings**
- **All that comes in at once is one sound** for theirs and one for yours, the biggest ship's, from where it is. A boss or a
  capital is heard alone, and small ships within a second of other small ones share their sound. The wave's horn is gone; only a dropship coming down keeps its falling notes.
- **Heard from afar at 65%, not 30%.** A wave comes in some 500 off, where 30% was lost; a boss and a capital stay at full.
- **What did not jump in is not announced**: a ship hatched, woken from a wreck, or lying hidden or disguised.
- **A ship leaving is turned round from the page's**: the snap, then the air drawn after it. The sim says it has gone as it
  goes, so the page's half second of gathering would come after the ship. Your wing's, a freighter you brought through, a rescued pilot,
  a courier and a beaten fleet's ships are heard; those that go within 0.4 s of each other are one.
- **What only flies off stays silent**: ships called by an ability letting go, a wing turning for home, a dart pack's
  end, and a fleet's fighters docking. `shoalRun` (§7) is a shoal turning in to attack, not leaving: silent, with its reason.
- **Your jump is sounded part by part as it is drawn**, so a sector slow to make keeps the two together. The tunnel's hum is
  whole as it closes, 16 dB lower under the map, music or none, and whole again on the card until the light takes it; your engine is shut out with the sector, its idling too. Less motion is no less sound. A fleet battle opens on your own
  capital's arrival in place of your drop out; a jump trap's tear is as it was, bending down a hum of its own.
- **A breach's chain is heard now.** No gap dropped it: all its pings played, 13 dB under the hit they start from. They are
  9.5 dB louder, and when there are too many hits at once the faintest give way to them.
- **A capital's groan** (§5) is its landing ringing on: 2 s of iron, glass or flesh, as on the page.

**Measured**
- Loudness (loudest 100 ms), from where they come in: small −26.5, an ally −24.6, an elite −21.7, a boss −16.5, a capital −13.7 (right
  beside you, the first three 3.7 dB more); leaving, beside you, −25 and −14.6. Your
  jump: in −17.4, the tunnel −26 as it closes and −42 under the map, quickening −20, out −16.8.
- `--budget`: 1.3 yardsticks, as before; no more than 6 ships' sounds at once however many come. Nothing in `src/sim/` changed.

**Not**: heard by anyone; Safari, Firefox or Edge. On a machine under 30 frames a second the picture of the jump slows and its
sound does not, so the silence comes a moment before the white.

## Built: PR 5, boss and battle music

`src/audio/score.js`: the music as data, every scene a few rows (`SCENES`: the sector's own band, `iron`, `voices` and
`machine` for bosses, `march` for a battle), what is played on each step (`scoreAt`) and the endings. `band.js`: the players, at
two desks so that one scene rings out while the next begins. `conductor.js`: from the sim to the scene, once a frame. The old
band is gone from `audio.js`; `music.js` keeps the keys and the seed's plan. The page plays the game's band, and of its own keeps only
what PR 6 builds and the tide.

**What plays when**
- **A wave**: no hats in the first third of the waves; low drums in the last (a sector of one wave: the last). Cleared, the
  drums fill to the bar line and the calm follows.
- **A boss**: its side picks the scene (`BOSS_SCENES`) and sings its tune; its phase picks the stage. **A new boss needs nothing
  here**: a side and phases are all that is read.
- **A battle**: approach; clash from 60 s; turning point when a capital's bar is at half (`TURNING_POINT` of the sim's commanders);
  the kill when one is at nothing. An act never goes back, though a bar may be mended.
- **Endings** come on the next beat and are played whole before anything follows. Won: a boss, a battle, the last wave, a
  mission. Lost: you fall, a battle or a mission is lost; the tune is the boss's, the rival fleet's, or else of whoever hurt you
  last, and there is none when nobody did.
- **On a planet's ground** the music stays calm as it was, but it is a fight: its endings and your heart are heard there.
- **Hull at a quarter or less**, in a fight only (a Bloom pilot's flesh counts as hull).

**Rulings**
- **Only the Carrier makes a last stand in the sim**, so the fourth stage is its alone; the others hold their third to the end.
- **A new scene, a last stand or an ending crosses over at a second desk**, 0.8 to 1.6 s, where the page faded one set of
  layers: old and new chords did not share a voice, and nothing is cut.
- **An ending outlasts the 2.5 s to the summary**, so it is heard out there, under a new rank's sound, and then all sleeps. Paused or
  left from the pause screen, it stops at once.
- **The calm and the open gate are as quiet as they were**: the page never had them, and with its players they came out 3 to 4 dB louder.
- **A battle lost fights on** at the kill's stage, in the losing scale, after its ending.
- **The leading tune is the winning side's**; even, it is the enemy's.
- **Raids, missions, duels and the rest** keep a wave's band, as they did, until PR 6 (now built, below). A raid's and a duel's end gets no ending yet.
- **The rogues' pluck keeps to its tune's layer**; on the page half of it went through the strings', silent where none played.

**Measured**
- Loudness (loudest 3 s), each stage within 1 dB of its approved sample: a wave −33.3 to −31.6, a Hegemony boss −31.5 to −27.1, a
  Compact one −31.1 to −27.5, a Bloom one −32.2 to −30.1, a battle −33 to −27.1. A rogue's first phase is the quietest, −34.4.
- Every hand-over (stage, scene, last stand, each ending) rendered and read: no silence, and nothing sharper at the change than
  the drums and strings round it.
- **Every note is unplugged once it is over.** Left to be collected, they cost the audio thread twice as much after four minutes;
  now a minute of the march costs the same whenever it comes, 27 ms a second.
- `--budget`: 1.8 yardsticks for the turning point of a battle with every sound in it (the most allowed is 3.5; it was 1.3), 3 ms
  a second of the main thread. `--live`: asleep everywhere it was, and once a lost run's ending is out. Nothing in `src/sim/` changed.

**Not**: heard by anyone; Safari, Firefox or Edge; heat on a Mac; a real six-minute battle. `soundrecord.mjs --film` shows a boss's
and a battle's stages in 72 s each, their hulls set by the tool.

## Built: PR 6, raids, duels, incursions and the weather's tells

`score.js`: three more scenes, `raid`, `duel` and `incursion`, as rows of data, note for note the page's approved samples (a script
compared 1.7 million steps of every scene, side, mood, place and four seeds). `band.js`: a duel's wood block and the Bloom's clicks.
`conductor.js`: when each plays and how it ends. `silent.js`: `gustTell` and `groundTell`, off the page. `ambient.js`, new: the wind
of a planet and of a comet's trail, and a dead ship's groans. The page plays the game's, and of its own keeps only the tide.

**What plays when**
- **A raid**, from the moment she is there: her side's tune; a section fallen, the drums; two, the brass and voices; crippled, the
  finisher on the next beat, climbing from its own first bar. It holds until she has broken up, blasts and all, and then it is won.
- **A duel**, from the seconds to form up: your tune asks and theirs answers. *The last pair* is a side, either one, that has lost
  someone and has two or fewer left. It ends as it is decided, not when its pay comes.
- **An incursion**: every wave in the Bloom's own space (a border with it is not), roused from the second half of them; its boss
  has the Bloom's own scene. Between waves, the calm. A navy's pilot hears it up to sector 7 or so: from there every such sector
  holds the Hive-ark (2026-12-24), whose music is the raid's, with the Bloom's tune. An unaligned pilot hears it all the way.
- **An objective's attacks are its waves**: first, middle and last play as a wave's do, and it is calm while no
  attacker is there and no courier is left to catch.
- **The weather**: a gust's tell is all round you; a fire vent's and a rockfall's come from where they will open, by distance, so of
  the 40 or so vents a lava field opens in a minute and a half, two or three are heard. Each is as long as the sim's own warning.

**Rulings**
- **A capital that jumps away gives no chords**, only the open gate's calm: the raid is won and paid, but she got away.
- **A duel drawn, or left by the way out, has no ending**: nobody's tune.
- **A stage that does not wait for the bar always starts at its own first bar.** One that came in on a bar line used to go on from the
  old count, and the finisher would have begun up to a fifth high.
- **`spout`** (a waterspout throwing you) stays silent: the hurt it does is heard as a hit.

**New since the design**
- **A comet's trail** *(for the owner to hear)*: a low cold rush, louder as you near it, quiet even inside (5 dB under your engine).
  It is the planet's wind, turned low: nothing new runs. The tunnel shuts it out, as it does your engines. Nothing else of the comet sounds.
- **A dead ship** groans as you come within 120 of its hull, a section's groan slowed and with no blast, and once more if you are by it
  40 s later; never a third time.
- **The story's recordings** keep their one soft tone.

**Measured**
- Loudness (loudest 3 s): a raid −33.9 to −27.5, its finisher −33.5; a duel −31.7 and −30.4; an incursion −33.2 and −31.9; as on the
  page. The finisher is 6 dB under the stage before it, as designed: it clears the air for the climb.
- `--budget`: 1.8 yardsticks for the battle, 1.9 with a raid's fullest stage under the same guns (at most 3.5). `--live`: asleep
  everywhere it was. Every hand-over and ending rendered: no silence, no click. Nothing in `src/sim/` changed.

**Not**: heard by anyone; Safari, Firefox or Edge; a raid or a duel flown by a person. `soundrecord.mjs --film` shows each in under a
minute, its parts broken and its pilots downed by the tool.
