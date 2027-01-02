# The new music in the game

**A design of 1 January 2027. Built so far: the music of ordinary fights (branch `music-fight`), on branch `music-calm` the music of calm flight, all four pieces** (the pack maker, the packs and their player, the bag, the swell near great things; joins 3 to 6 only as fades
between a calm piece and the band), **and on branch `music-frame` the places round the fights: title, hangar, launch, star map, hyperspace, run over and run won.** Everything else is still to build, and the band plays it. Where a part says **(Built)**, it says what the game does. The samples are on branches `space-music`, `theme-styles`, `music-run` and
`communion-music`, under `docs/mockups/`. Each other line or table row is marked: **(Owner)** their words, **(Plan told)** told to the owner,
**(Proposed)** new here and free to change. A mark on a heading holds for all under it.

## 1. What the owner asked (Owner)

- "I want it to be Hans zimmer level and Star Wars level of music."
- "We want some kind of adaptive music to the battle and intensity. Somehow tie in a bit with how much we are shooting and our health?"
- "All 4 styles of music are awesome can we include them all somehow?"
- "if there's a way of rotating songs so we aren't getting the same kind of music all the time would be great"
- "can we alternates of all four pieces in the game?" Yes: all four calm pieces go in.
- "all tracks needs to smoothly transition"; of a dramatic drop: "I think the drop off was a bit too sudden? Almost cutoff."
- "The bosses all need some variance with the sound track."
- Music for the hangar, hyperspace and when the run is over; a unique one for the Bloom when you fly for it.
- The last fight inside the Bloom: "mind blowing (like mind breaking)".

## 2. How it gets into the game

**Recommended (Proposed): finished recordings of every layer, cut into pieces of four bars, in files beside the page.** The page fetches
a place's files shortly before it needs them and unpacks only the four bars now playing and the next four. Nothing is played note by note.

### What was measured

On a MacBook that was busy with other work (load 14 to 20), Node 22 and headless Chrome, one run each; times would be lower on a quiet one.

| What | Figure |
|---|---|
| Making calm piece 2 (80 s, 14 players) with the samples' code | 177 s of processor time, 109 s with two workers; the organ part alone 63 s |
| Recorded notes one calm piece and the battle draw on | 37 recordings, 214 s: 2.2 MB in Opus at 64 kbit/s in two ears, 1.3 MB at 40 in one |
| All 94 recorded notes, 7 s at most of each | 4.7 MB in Opus at 64 kbit/s |
| Four bars (9.4 s with spare at the ends), 48 kbit/s two ears; 32 one ear | 62 kB; 42 kB |
| Chrome unpacking four bars at 24 kHz, off the main thread | 18 ms two ears, 10 ms one |
| Four bars in memory at 24 kHz | 1.8 MB two ears, 0.9 MB one (double at 48 kHz) |
| Audio work for each second of sound: 6 layers; 12 layers | 6 ms; 12 ms (under 1.3% of one core) |
| The same with one live hall (4 s convolver) | 58 ms (6%) |
| 60 notes at once through that hall; 120 notes | 138 ms (14%); 202 ms (20%) |

### What calm space costs in the game

The game's sound module alone in headless Chrome, the calm pack played for 40 to 60 s with the swell, on a busy computer (load 10), three runs:

| What | Figure | Limit |
|---|---|---|
| Longest task as the pack comes in | 7.6 ms, in two of three runs; 7.4 ms was also seen once without the pack, so it may be the building of the sound | 8 ms |
| Every later task of the music | 3 ms at most | 8 ms |
| Main thread | 6.6 ms a second, about 1.2 of it the measurement's own collecting of memory and 0.5 the building of the sound; 7.1 to 7.3 with the band's calm music | 0.1 ms a frame, 6 a second |
| Unpacked music in memory, at most | 18.7 MB, 14 to 17 pieces | 48 MB |
| The same in the built game, a count in each of five sectors with four jumps between | 7.7 to 15.9 MB, 5 to 9 pieces; packed 4.3 MB at most, three packs | 48 MB; 8 MB |
| Audio thread | 22.7 to 23.8 ms a second; 26.6 to 28.9 with the band's calm music | 1.5% of a core over a scene without music: not measured against silence |

How calm space plays, as built:

- Recorded music comes in after 6 s without a fight; a shorter breather between two waves stays the band's.
- The sector's pack is fetched, and once it is here the next sector's, while this one is flown: at a jump nothing has to be waited for. Kept are the packs of the last sector, this one and the next.
  With music at 0, or the sound off, nothing is fetched, but for what was being fetched when it was turned off and the one pack after it.
- A pack still on its way is waited for 4 s in silence, or under what plays already. After that this stretch of calm flight is the band's. So is every stretch with a pack missing or broken.
- **Without the folder `music/` the band plays calm space,** as it plays everything else. If the first answers of all are "not there" (404), nothing more is asked for; one pack alone that is not there is not
  asked for again. The browser writes a line in its console for each such answer. A page opened from a file asks for nothing.
- A pause takes the music 9 dB down and under a 900 Hz lowpass within 0.4 s, and it goes on; with music at 0 the sound sleeps. The settings page, a hidden tab and the sound
  turned off fade in 0.3 s, then the sound sleeps.
- Near is under 700 units from the skin of a planet, the dead ship or a giant ship, and ends past 900; only in calm flight or at the open gate, never on a planet's ground.
- The settings page's example of music is the band's.

### What a fight costs in the game

The built game served as it is played, in headless Chrome, a real run from its launch and then sector 9, on a busy computer (load 5 to 8), a count every 3 s:

| What | Figure | Limit |
|---|---|---|
| The fight's pack is here | as the game opens, before the first run | before the first fight |
| Unpacked music in memory, counted through a run of three sectors (`soundlive.mjs memory`) | 27 MB at level 1, 29 at 2, 34 at 3, 36 hurt; **37.6 MB at most** (46.2 before pieces were let go sooner; 48.1 was seen once); 7.7 in calm flight, as on a build without the fight's music. With the three styles, one a sector: the orchestra 37.6, the chase 37.2, the synths **38.6**, the chase's and the synths' most as the fight comes in over two calm pieces still held. Every other sound of the game holds 17.3 to 19.2 beside it, on both builds | 40 MB |
| Audio thread, seven ships of a wave about you, music at its top level (`soundlive.mjs thread`) | 44.8 and 41.4 ms a second, one after the other with a build without this music: 43.5 and 42.0. A busier half hour gave 49.3 and 43.6 against 33.3 and 47.4. The three styles one after another on a slower hour: 105.7, 101.9 and 101.7, and the orchestra alone before them (#768) 105.5 against 100.5 | no more than 15% over that build |
| Errors in the console | none of the game's (the browser asks for a page icon there is none of) | none |

### The ways weighed

| Way | To fetch | In memory | Heat | To the ear |
|---|---|---|---|---|
| (a) Whole loops as files, unpacked whole | about 21 MB in all, 1 to 5 for a place | 23 MB for one calm piece in one ear, 46 in two; twice that in a join | almost none | as the samples |
| (b1) Notes in the page, played live | 4.7 MB, 6.3 as text in the page | 41 MB for 37 notes at 24 kHz, 92 for all 94 | 14 to 20% of a core for as long as music plays | see below |
| (b2) Notes in the page, loops made in a worker | the same | as (a), and the notes | about two cores for as long as the piece lasts, for each new piece | as the samples |
| **(c) Layers as files, in pieces of four bars** | about 21 MB in all, 1 to 5 for a place | 11 MB in calm, 33 in a fight, 48 at most | 1% of a core | as the samples |

**Why not the notes.** They would save some 16 MB of fetching and cost the thing that matters most here, a cool computer: (b1) works all
the time and (b2) needs minutes of full work for each minute of music. They would also lose sound. Live, every player would stand in one
shared hall instead of each in its own seat with its own echoes; a section would be one or two copies of a recording instead of several
players, each a little out of step and tune; and the bent tone that matches one recording to the next would have to go. The organ, voices, solo
cello, piano and synths are not recorded notes at all but dear code, so they would have to be recordings anyway.

**What (c) costs to the ear.** At 48 kbit/s quiet wide chords may lose a little air. Dark layers (bed, organ, low strings, choir) are kept at 24 kHz:
in the calm pieces what lies over 4 kHz was measured at least 26 dB down. Drums, brass and the running strings are kept at 48 kHz. A listening test of the
first two packs at 48, 64 and 96 kbit/s settles the rate before the rest are made.

**(Made, not yet heard) The orchestra's ordinary fight.** Ten layers that go round and five pieces played once, 1.2 MB. To fit, each layer has its own rate, 16 to 56 kbit/s, and only the
drums and the fills are at 48 kHz: what the brass and strings have over 8 kHz lies more than 40 dB under their whole. Its levels are not pressed by the glue the sample had, which would pump, so each level's numbers even them out instead.
What is played once starts `spare` (0.1 s) before its beat, at the very start of its first piece: the players' bows and breath are in there.

### One file or not

**(Built)** The game is one page of 6.3 MB, and it already fetches Three.js from the internet. In the page the music would be 28 MB more, read at every start.
So the page stays one file and has a folder `music/` beside it, 9.4 MB with the four calm pieces and three fights'. `npm run build` copies it to `dist/music/`, and `npm run serve` and any static server give it.
Without the folder, or opened straight from disk, the game plays on and the band plays all its music (see "How calm space plays").

### The files

- One **pack** for each piece: `music/<name>.<hash>.pack`, a short list (layers, bars, where each four bars begin) and the Opus pieces one after
  the other. The hash makes a changed pack a new file, so an old one in the browser's cache is never mixed with new code.
- Each piece of four bars has 100 ms spare at each end. Neighbours overlap there and cross over in 20 ms; the sound is the same in both, so nothing is heard.
  The last piece of a round is two bars (10 and 26 bar rounds).
- Packs are made by `npm run music <name>` on a computer from the scores, which move from `docs/mockups/` to `scripts/music/`. The whole set is
  about 40 minutes of processor time (worked out). The finished packs are committed in `music/`; only ones the owner has approved, so the history does not fill with tries.
- The recorded notes (CC0) are 266 MB raw and stay out of the repository; `scripts/music/` names where they come from and their checksums.

| Packs, reckoned from length at 48 kbit/s two ears and 32 one ear | MB |
|---|---|
| Calm, four pieces of bed, tick, tune, swell | 4.9 |
| Fights, three styles of six layers, 16 bars | 3.6 |
| Big fights: four sides' music, four layers each, 16 bars | 3.8 |
| The 14 bosses' own sounds, 8 bars each | 1.7 |
| Fleet, siege and base layers | 0.7 |
| The Bloom's own space; Communion; the last fight | 0.6; 0.8; 2.3 |
| Title, hangar, launch, run over | 1.6 |
| Star map and hyperspace, one place (made: 0.39) | 0.6 |
| Lead-ins, endings, held notes (about 30, 3 s each) | 0.6 |
| **All** | **21.2** |

## 3. One clock (Plan told)

- **One bar is 30/13 s (2.31 s) everywhere** from the hangar on. It is counted in four at 104, in three at 78, or as two bars of seven quick beats.
- **All is in D minor and F major.** Today's key for each kind of sector goes.
- Title and run over keep those bars too: the title in three at 78; run over two beats to the bar, so it is the slowest of all, and its tune is a round of 32 bars.
- The clock is the audio clock. It starts with the first layer heard and runs on through every join; a place is a set of layers moved in loudness on it. It never restarts but at the title, run over and Communion's theme.

## 4. Every place and its music

| Place | Music | Mark |
|---|---|---|
| Title | the orchestra, starting small: harp, far violins, then the horn | (Plan told) |
| Hangar, and its pages | piano and cellos, warm, over a slow pulse | (Plan told) |
| Launch | the chase, its riff running up out of the hangar's pulse | (Plan told) |
| Flying, no enemy near | the four calm pieces, another after every fight and after about two minutes of one calm (section 5) | (Owner) |
| Near something great: planet, wreck, giant ship | the calm piece's swell opens with nearness | (Plan told) |
| On a planet's ground or in the air | the same calm piece, swell shut; fights as in space | (Proposed) |
| The gate open, sector done | the calm piece, its tune let in at once, swell half open | (Proposed) |
| An ordinary fight | orchestra, chase or synths, in turns | (Plan told) |
| Objectives (escort, defend, intercept, stand-off) | an ordinary fight, calm while nothing attacks | (Proposed) |
| A duel between squads | an ordinary fight; the last pair lets its tune in | (Proposed) |
| Star map and hyperspace, one place | the synths: drops gather into the tune, which takes turns with its bed for as long as you read the map | (Built) |
| A boss | the full orchestra on its side's tune, and the boss's own sound (section 8) | (Plan told) |
| Fleet battle, capital raid | the full orchestra (section 9) | (Plan told) |
| Your base attacked | the base's defence (section 9) | (Plan told) |
| Flying in the Bloom's own space | the Bloom's "against you" music: low voices, organ, bowed metal, slow heart | (Proposed) |
| You fly for the Bloom | its own piece, the Bloom's tune in full, at flight and in its fights | (Owner) |
| Communion | a whole piece of its own (section 10) | (Plan told) |
| The last fight inside the Bloom | a whole piece of its own, follows Communion | (Owner) |
| The run is over | one note stays, then a piano alone; the hangar warms it up again | (Plan told) |
| The run is won | the theme whole, once, then the title's small start | (Proposed) |

**The places round the fights, as made** (`tests/framemusic.test.js` holds the packs, `tests/places.test.js` how the game plays them, by `src/audio/places.js`). A number is bars; "before" is how many a lead takes before the beat it leads to.

| Pack | Goes round | Played once | Mark |
|---|---|---|---|
| `title` | `loop` 16: harp nearly alone, then far violins and cellos, then the horn | `intro` before 4; `out` before 2, into the hangar | played |
| `hangar` | `music` 40: piano, cellos, rest, piano, rest; `machine` 8, the slow pulse | `lead` before 2, into the launch; `out` before 2, into the title | played; its `out` is not: see below |
| `launch` | `go` 8, the chase with its tune, as long as the flying off lasts, or not at all | `start` before 4, out of the pulse; `out` before 4, into calm flight | played |
| `jump` | `run` 8, the tune, and `map` 8, its bed of D and A alone, by turns | `gather` before 2, from the next beat; `go` before 2, into calm flight, from the next beat after you arrive; `up` before 1, for a fight or a boss, from the next bar | played: the star map and the jump are one place |
| `over` | `note` 1, the high D, at most 0.4 MB unpacked; `alone` 32, the piano | `out` before 2, into the hangar | played |
| `won` | | `whole` before 12: the theme played through once, the horns first and everyone's answer, its last A is the title's first | played |

**The title, the hangar and the launch (Built).** Where the built thing differs from the above:

- The launch plays at 0.82, which is 4.4 to 4.9 dB over calm flight.
- Boost held on the strip: the flying off is over before the chase, so its lead goes straight to `out`.
- Turned back from a launch, the hangar's music returns.
- The title's piece plays once a page, and in the hangar too till it is over.
- Row 25 is not built: the game never goes from the hangar back to the title, so the hangar's `out` is packed and not played.
- A launch pack that is lost leaves the hangar's music going till you arrive. With no packs at all the band plays.
- A pack that never answers is waited for 4 s, counted once from your arrival.
- Landing at your base on a visit is joined by row 27.
- The three packs are 7.78 MB. Unpacked they come to 37.8 MB in the usual course, 46.5 at the hottest.

**The star map and the jump (Built).** You read the map inside the tunnel, so they are one place. `gather` begins on the next beat after the map opens and leads into the tune, 8 bars; its bed has the next 8, then the tune again, by turns.
As you arrive, what played holds till its lead is there: `go` from the next beat into calm flight, or `up` from the next bar into a fight or a boss that waits. A fight that comes just after an arrival does not wait for `go` to end: it comes in at once.

**Tunes.** Compact: D G F Bb | G A G D **(Plan told)**. Hegemony: its tune in `src/audio/tunes.js` today, moved to D minor **(Proposed)**. Rogues: to be replaced **(Plan told)**;
the Hegemony's players without its tune until then **(Proposed)**. Bloom: G F | A D | C D | D C F **(Plan told)**.

## 5. Taking turns

**Calm (Built; Owner: all four, alternating).** The bag is the page's, shuffled from a seed of its own, another each visit, and goes on over runs and the hangar.

1. The game keeps a **bag** of four cards: the Bloom's tune, the synth theme's, the title's and the piano's, once each.
2. The next card's turn comes when a calm is over (a fight, a jump, the hangar) and after about two minutes (46 bars) of one calm. A planet or a pause does not turn it. While the next piece is not loaded, the last one comes back.
3. An empty bag is filled and shuffled. A shuffle is done again until no two neighbours are the same and its first is not the last one played.
4. So: never one piece in two calms running, and every piece within seven calms.

**Inside a calm piece (Built, in place of rounds of ten bars).** The owner loved one flight of 102 s, so the piece is that flight itself, cut where it breathes. Every part is played from its start to
its own end and may ring over the next; a part that comes again starts beside its own last bars. What differs from the flight, so that it can go on for any length:

(Bars are the Bloom's piece's; the others have their own, in their packs.)

| Part | In the flight | In the game |
|---|---|---|
| Ship's air, tick | run on; the tick sinks in the swell and comes back after it | four bars that run on; the player sinks the tick as the flight did |
| Bed: low F, then Bb, a cello, a viola | once, and its F again 13 bars after the first | the same, again every 10 bars while no swell sounds, its low F under the last Bb as that fades |
| The tune's two quiet phrases | bars 2 and 6 | the same bars of a bed; which of them, or neither, changes from bed to bed, never the same twice running |
| Swell: strings that creep in 4 bars ahead, church, the whole tune, its dying away | once | once when something great comes near, whole, growing as far; again only after at least one bed |
| Far horn | as the swell sinks, 16 bars after it began | the same, or on the next bar when you leave early |

**How it was compared:** the parts laid out as the flight was, beside the sample, at the sample's loudness: each of 14 stretches from beat 0 to 122 lies within 1.6 dB of it. Of
their bands most lie within 2 dB, the farthest 5 dB off from 60 Hz up and 8 dB under that (one stretch). The tick lies within 2 dB at every pitch over 1 kHz in the quiet it is heard in. After beat 122 the flight goes into its fight, which is not in this piece.

**The rate (Built): 64 kbit/s, two ears, at 24 kHz; the tick at 48 kHz.** Against the unpacked sound, band by band and moment by moment, 48 kbit/s strays by 0.2 to 0.6 dB, 64 by 0.1 to 0.4, 96 by 0.1 to 0.2; width and mean loudness stay at
all three. 48 would do; 64 costs 0.4 MB a piece more (1.3 MB, against a limit of 5 MB fetched before a sector). Measured, not heard.

**Fights (Built: `createFightTurns` in `src/audio/turns.js`).** A second bag: orchestra, chase, synths, one each, filled and shuffled so that its first is not the last one played. A card is drawn when a fight starts, and the
one for the fight after it at once. All three packs are fetched, one after another from the first calm flight on, the first fight's first, and stay as packed bytes (3.6 MB together); only what is unpacked is kept small. Enemies back within eight bars of the last are the same fight: same style. So they are after a breather, a pause and a hurt hull. In another
sector they are another fight. Bosses, fleets, sieges and the base do not draw. A pack that is late, broken or missing gives this fight to the third style and keeps its turn for the next; the last
one's style plays again only if nothing else is there. With no style there the band plays, and the next wave has a style as soon as one is there and the band has rested, six seconds after the last enemies. The bag lasts as long as the page is open, from run to run, and is not kept over a reload, like the calm one's.

**What is remembered (Proposed).** In the browser's store, one record: both bags, the last card of each, and a count of draws. It lasts over runs and reloads; if it cannot be read, new bags are filled.
Shuffles, turns and rests come from `createRng(run seed).fork('music:' + count)`, **never from any generator of the sim**. So music can change nothing in a fight, and a replayed seed may have other music. As built, the phrases inside a piece come in one fixed order of turns, begun again whenever the sound is built anew (a new page, or the sound off and on).

## 6. The joins

**The rules for all (Owner: smooth; the numbers Proposed).**

- **No sound is ever stopped.** A layer that leaves plays on while its loudness falls, darker as it falls, for at least 0.8 s (high ones) to 1.5 s (low ones), organ, synth and choir 2 to 4 s. Players leave one by one, top first, never all on one beat.
- **Something always carries over**: a held note, a pulse or the bed. Total loudness falls by no more than 6 dB in any half second, unless the tables below say so.
- **Changes land on a bar.** With less warning than the lead-in needs, it is cut to what is left, never under one bar. Loudness of a leaving layer may begin at once.
- **A change asked for during a join** waits for the join's bar, and then starts from what is sounding. Only the last one asked for is kept. Run over, quitting and the last stand do not wait.
- **The pack not there yet**: the old place plays on, without its tune, until the new one's first four bars are unpacked. Never silence.

### From place to place

"Ahead" is what the game must know beforehand. Rows 1 to 4, 7, 9, 12, 18 and 19 are in the sample **(Plan told)**; the others **(Proposed)**.

| # | From, to | Carried over | Lands on | Length | Ahead |
|---|---|---|---|---|---|
| 1 | Title, hangar **(Built)** | the horn's held C; the harp's eighths become the piano's | next bar | 6 beats, 4.5 s | nothing |
| 2 | Hangar, launch **(Built)** | the pulse runs up, one beat, half, quarter, into the riff | next bar | 6 beats, 4.6 s | the button; the picture does not wait for the music |
| 3 | Launch, calm **(Built)** | the horn's F; the riff's first beat of seven becomes the tick | next bar | 8 beats, 4.6 s | nobody near |
| 4 | Calm, fight | the tick comes nearer and is the fight's pulse; the riff creeps in shut | the bar; drums and brass 8 beats later | 4 beats, 2.3 s | enemies 2 to 5 s before they fire |
| 5 | Calm, fight, no warning | the tick; bed falls under the first hit | next beat with a drum, layers on the next bar | up to one bar | nothing |
| 6 | Fight, calm | the pulse thins to the tick, a cello holds D or F; drums go first, then brass, then run | next bar | 4 bars, 9.2 s | last enemy gone |
| 7 | Fight, hurt and back | everything: the same riff, shut down; heart and low choir over it | next beat | one bar; back over two | nothing |
| 8 | Fight, next wave | everything; the number in section 7 falls and rises | no join | | |
| 9 | Calm flight, hyperspace with its star map **(Built)** | the last chord drawn out, its drops gather into the tune | next beat | 2 bars at most, 4.6 s | nothing |
| 10 | The tune and its bed, while you read the map **(Built)** | one rises in the last bar of its loop, then the other falls, and is let go of | every 8th bar | 1 bar each | nothing |
| 11 | Hyperspace, calm **(Built)** | the tune or its bed holds till `go` is there; the synth's pad becomes the new bed | next beat after arrival | 2 bars at most | nothing |
| 12 | Hyperspace, boss or fleet **(Built)** | the tune or its bed holds till `up` is there, a run up to E | F, all at once, a bar after the next | 1 bar, from the next | nothing |
| 13 | Hyperspace, fight **(Built)** | where enemies wait, as 12; where they come just after you arrive, `go` gives way to the fight | as 12; else as 5, at once | as 12; else up to one bar | nothing |
| 14 | Calm, boss | tick, then the boss's tune alone in low brass | bar it arrives | 2 bars | its call (`inbound`) |
| 15 | Fight, boss: it comes in mid-fight | the fight's drums and low strings play on; its tune leaves, the boss's call goes over them | second bar after the call | 2 bars | nothing |
| 16 | Boss, its next phase or last stand | everything; one layer more, its own sound closer | next bar; last stand next beat | a fill of a bar, or none | nothing |
| 17 | Boss, fleet or siege won, calm | the last chord, its top note held; cellos under it become the bed | the chord on the next beat, calm after 2 bars | 4 bars | nothing |
| 18 | Any fight, run over (you die) | **a high D kept over the blow is the piano's first note**; the last chord sinks under it in 0.8 to 1.5 s | the blow itself, no bar | 4 slow beats, 3.6 s | nothing: a violin D lies unpacked at all times |
| 19 | Run over, hangar **(Built)** | the piano's tune goes on, 66 to 78; pulse and cellos come back | next bar of the tune | 6 beats, 4.9 s | nothing |
| 20 | Calm or hyperspace, Communion | the Bloom's tune, already in the calm piece's organ, or low D | next bar | 2 bars | the scene's start |
| 21 | Fleet battle, Communion | the battle comes apart a player at a time; held notes bend | next bar | 3.5 s | the scene's start |
| 22 | Communion, last fight | the theme's last D | the theme's last bar | 2 bars | nothing |
| 23 | Last fight, run won | its last chord is the theme's first | next bar | 1 bar | nothing |
| 24 | Run won or run over, title | the last held note becomes the far violins' | end of phrase, or the click's next bar | 6 beats | nothing |
| 25 | Hangar, title | the piano's held note; cellos sink | next bar | 2 bars | nothing |
| 26 | Hangar, base attacked; base held, hangar | the hangar's pulse is the defence's; on the way back it slows again | next bar | 1 bar; 4 bars back | the alarm |
| 27 | Landing, hangar **(Built)** | the calm piece's bed under the piano's first notes | touching down | 2 bars | touch-down |

**Into a fight, while its music is still the band's (Built).** The band's drums come in at once, its notes as the calm piece goes. A swell and its horn end their phrase: 3 dB down after one bar of the fight's, out after two; the beat and the bed are gone within one of the piece's own bars. A piece in its bed is gone in one bar. Under a recorded fight, what is called away is 12 dB down after half a bar (after 0.4 of one the title's own fall and the cut came together: 8.0 dB in half a second). The band plays 5 dB louder than before (its calm stages and your heart as they were), the recorded pieces 3 dB quieter, so that a fight does not fall away from a swell.

**Under a warning (Built; `MUSIC_DIP`, `mix.js`).** A tune plays right where the warnings do, so turning it down alone left them lost in it. Every warning that cuts a piece out of the fight also takes one out of the music, both kinds: 24 dB deep and narrow (q 3.6), three times in a row, at 0.9, 1 and 1.11 times the warning's own pitch. The rest of the music stays as full as it was. The band's share is what it was (0.7 under a lock, 0.6 under the others); the recorded music keeps 0.95, as a hot fight is hardly ever without a warning. Down in a tenth of a second, back over three quarters of one or so; a lock said again and again holds it. With no warning the music passes untouched.

### What nobody planned (Proposed)

| What | What happens |
|---|---|
| You quit from a fight to title or hangar | **(Built: the music sinks in 1.5 s)** as row 18, without the blow: a D stays, the rest sinks in 1.5 s, and the title or hangar starts under it on its own bar |
| You die in a boss fight, or in a join | row 18 from whatever sounds; the D goes over it. The boss's own sound is the last to sink |
| You leave a fight by jumping | row 9 |
| Pause | nothing stops: in 0.4 s it goes 9 dB down and dark, drums and tune out, bed and pulse on. Back over one bar. After 60 s of pause only the bed is left |
| Tab hidden | 0.3 s down, then the audio clock sleeps with today's `suspend`. On return it wakes where it was and rises over a bar; if the game's place changed, the join starts then |
| Sound or music turned on in mid-battle | the bed and pulse first, on a fresh bar 1, the rest one layer a bar up to where the fight stands. The tune waits for its next start |
| Music turned to nothing | 0.4 s down, all packs let go, nothing unpacked any more |
| A frame or two lost, or a slow unpack | pieces are set one bar ahead at least; a layer whose next piece is late falls over 0.3 s and comes back on the next bar |
| Computer asleep, audio clock jumped | more than one bar late: the place starts again as if sound were just turned on |
| A page over the game (hangar's pages, settings) | the music of the place it opened from. The star map is no such page: it is hyperspace |

## 7. Following the fight

**The number (Built, `src/audio/heat.js`; Plan told: hits, enemies near and firing, missiles on you most).** Each frame, from what the sim already shows, never written back:

| Part | Full at | Weight |
|---|---|---|
| Missiles locked on or flying at you | 1 | 0.45 |
| Enemies near (within 900) and firing in the last 2 s; friends are none | 3 | 0.35 |
| Hull and shield lost in the last 4 s | a quarter of both | 0.35 |
| You shooting: share of the last 4 s (your turrets too, not your drones) | 0.8 of it | 0.20 |
| Your shots that hit, last 4 s | 9 | 0.15 |

Each part counts from 0 to 1, and together they can pass 1, which is the most there is: no fight need have all of them at once. The sum is what the music aims for. It **rises** towards it two thirds of the way in 1.5 s and **falls** in 12 s. The last wave never goes under 0.35; a boss (still to build) never under 0.5. "Locked on" is an enemy's lock on you, and one in the air counts too. Over once no fight is on for 6 s, longer than the breather between two waves.

**Measured** (`node tests/tools/fightheat.mjs`; the average hand, seeds 1 to 4, every other one with three squadmates; breathers in it; share of the fight each level plays, mean of the four, and in brackets the least and most of level 4). Before, the parts were full at 2 missiles, 6 enemies, a quarter, all of the time and 12 hits, and weighed 0.30, 0.25, 0.20, 0.15 and 0.10.

| Sector | Before: 1, 2, 3, 4 (%) | After: 1, 2, 3, 4 (%) | How full each part is now on average (%): missiles, firing, lost, shooting, hits |
|---|---|---|---|
| 1 | 42, 51, 0, 0 (0 to 0) | 16, 60, 16, 0 (0 to 0) | 1, 19, 7, 64, 24 |
| 3 | 24, 67, 7, 0 (0 to 0) | 7, 33, 44, 14 (0 to 20) | 18, 13, 16, 58, 28 |
| 6 | 29, 62, 8, 0 (0 to 0) | 8, 40, 38, 12 (5 to 19) | 10, 16, 16, 54, 37 |
| 9 | 32, 54, 13, 0 (0 to 0) | 10, 41, 29, 18 (4 to 29) | 18, 14, 19, 45, 33 |
| 12 | 32, 57, 10, 0 (0 to 0) | 8, 42, 36, 13 (4 to 27) | 16, 15, 16, 50, 33 |

With six more flights by the good hand in sectors 3 to 12, all 24 reach level 3 and 22 reach level 4: all 18 from sector 6 on, where it is never over 29 % of a fight, and 4 of 6 in sector 3. Sector 1 never does; its hottest wave reaches 3. In 29 of 33 breathers (4 s each) the number falls by a tenth or more.

**What it lets in (Built)**, looked at on each bar; a level is left only 0.1 under where it was entered, and after two bars at least, level 4 after four: a whole phrase of the tune. Level 1 is any fight that has begun and is not left till it is over:

| Level | From | Layers of an ordinary fight |
|---|---|---|
| 0 | a fight is coming | bed, pulse |
| 1 | 0 | and the run |
| 2 | 0.25 | and low strings, soft drums |
| 3 | 0.5 | and full drums, brass |
| 4 | 0.75 | and the tune, on the phrase's next start |

One level up a bar, and a drum fill under a step to 3 or 4; down one level every two bars. The order of layers is the same in all three styles, so a style never changes how a fight is read.

| Style | Score and pack | Bar, key | What the layers are |
|---|---|---|---|
| Orchestra | `orchestra-fight`, 1.2 MB | four beats, 104 a minute; D minor | the strings' run, low strings, brass, the horns' tune |
| The chase | `chase-fight`, 0.9 MB | two bars of seven eighths to the clock's bar (182 a minute for a quarter note, 2.5 % quicker than the sample); D minor, a tone under the sample | the plucked riff with its hook, the growl and cellos, tubas and trombones, the sample's own tune on horns, trombones and violins, once every four bars of the clock; no second tune |
| The synths | `synth-fight`, 1.5 MB | four beats, 104 where the sample had 106; D minor, four half steps down | the sample's arpeggio, its eighth-note bass for low strings, its pad wide open for brass, its own tune; made from its material, for it had none: the pulse, the fills, the heartbeat and the low choir |

**Hurt (Built; Plan told).** Hull at a quarter or less, in a fight: all layers go dark (low pass to 900 Hz over a bar), run and brass 6 dB down, the soft drums out at levels 3 and 4 (the full ones and the heart cover them, so eight layers play at most), a slow heartbeat and a low choir come in. It ends at 0.35 of the hull, or with the fight, and rests in the breather between two waves. It does not lower the level, and warnings and the lock tone stay as clear as ever.

**In the mix (Built).** The ducks stay (`mix.js`): the music gives way to speech and big blasts, and to warnings by their own range (section 6, "Under a warning"). Blasts have what lies under 60 Hz.

**A hot fight is louder than calm flight (Built; `LOUD`, `turns.js`).** It was not: a missile warning is said again every quarter second, so it held the music at its share of 0.6 for 79 to 90 % of levels 2 to 4, 3 to 4 dB on average. Speech, blasts and locks held it hardly at all. So the cut does the work now and the
share stays nearly whole; the calm pieces play 2 dB quieter than they were and the fight 2 dB louder, its layers among themselves as the owner approved them. `tests/fightloud.test.js` holds it. From the real game (`soundrecord.mjs --balance`), LUFS, all sound and in brackets the music in it:

| Stage of one flight | Before | After |
|---|---|---|
| Calm, the piano, 50 s (its first 9 s, before the fight) | -24.4 (-25.1); -21.9 (-22.0) | -25.9 (-27.1); -23.8 (-24.1) |
| Calm, the Bloom's, 50 s | -29.3 (-31.9) | -30.1 (-33.8) |
| Calm, the synths, 50 s | -24.9 (-25.8) | -26.4 (-27.7) |
| Calm, the title's, 50 s | -23.8 (-23.9) | -25.4 (-25.8) |
| Level 1 | -25.2 (-28.1) | -24.6 (-26.4) |
| Level 2 | -27.3 (-32.3) | -24.8 (-26.2) |
| Level 3 | -24.8 (-27.3) | -21.9 (-22.7) |
| Level 4 | -24.8 (-27.1) | -20.7 (-21.3) |
| Level 4, badly hurt | -25.4 (-28.7) | -22.2 (-22.7) |
| Level 4, mended | -24.8 (-27.1) | -21.5 (-22.2) |

The three styles in one flight (sector seed 10), LUFS, all sound and in brackets the music alone, and how clear the warnings stand of all else over the whole range of hearing:

| Style | Level 3 | Level 4 | Level 4, mended | Warnings at 3, 4 and 4 mended |
|---|---|---|---|---|
| Orchestra | -21.9 (-21.2) | -20.7 (-18.9) | -21.5 (-20.1) | 5.0, 4.0, 6.4 dB |
| Chase | -22.0 (-21.2) | -21.2 (-18.8) | -21.8 (-20.1) | 3.1, 2.8, 3.0 dB |
| Synths | -20.8 (-21.4) | -20.3 (-18.7) | -20.9 (-19.5) | 7.7, 6.4, 4.6 dB |

So no style has a gain of its own. The warnings' cut takes 2.4 dB of the orchestra, 2.6 of the chase and 1.7 of the synths. In its own range every warning stands over 20 dB clear of each style in a dogfight but one, the lock's first notch: 16.7, 16.1 and 16.7 dB, and 20.2 with no music at all.

A warning in its own range stands 0.4 to 2.5 dB clearer of a fleet battle than it did, and 1.8 to 9.4 dB clearer of the music alone at its place nearest to it (`warnclear.mjs --music`). Over the whole range of hearing it stands less far above all the rest, as the music round it is fuller: 4.6 dB at level 3, where it was 6.3, and 4.5 at level 4, where it was 5.9.

**(Owner approved the recording, 1 January 2027; its pack is in `music/`.)** **(Built) The player of a fight's layers,** `src/audio/fightmusic.js`, with what it shares with the calm pieces' in `src/audio/recorded.js`: one clock of bars, the gains, and the pieces unpacked two bars ahead.
It is told the pack, the level, hurt, paused and over, and lays rows 4 to 6 of the joins, the five levels, hurt and "what nobody planned" from that. Where the tables left room:

- The steps are 1, 2 and 3 on a bar each; 3 and 4 have a fill under them. Level 4 waits as a whole, its loudnesses too, for a phrase of the tune (it starts one every 4 bars from the fight's first), so with the fill before it it comes within 9 bars.
- With a fight's music off or asleep, "one layer a bar" is one level a bar, from the bed and the pulse.
- After a fight's last chord the calm piece comes one bar later, at whatever bar that is: the clock is one, its phrases start anew.
- A change is settled a quarter second before its bar, from what is asked then; a fight's first bar and the step a fill runs to a second before, so that no long frame leaves a hole there. Over, or another fight's music asked for, still turns such a bar into the last chord till 0.13 s before it. The clock has jumped when it is two bars late, not one: pieces are laid two bars ahead, so less is not heard. A fight called off without an end is out in 1.5 s, or falls over two bars when calm flight follows (you jumped out), a new one under an old one's end pushes it out in a bar.
- A leaving layer goes down in loudness only, not darker as it goes: neither the approved recording nor the calm pieces do it. It stays so.

**In the game (Built): ordinary fights,** a sector's waves, their raids and its missions. `conductor.js` works out the number, `audio.js` says who plays:

- The fight's pack is fetched right after the sector's own calm piece and before the next one, and kept as long as the page is open. A fight that starts without it, or whose sounds cannot be unpacked, is the band's to its end.
- Unpacked are the pieces the next two bars can ask for, no more: the tune and the great run only as their bar nears, and nothing of the calm piece once it is out under a fight. A sound still heard is not unpacked a second time, and a piece that would begin after its layer is out is let go at once. The most is 39.4 MB in any usual course of a fight; two fights that overlap in a made-up course of wild orders held 44 for under a second (30 such courses, off line). Asked for again it starts on the next bar.
- The breathers between waves are the fight's, at the level it falls to. It ends on its chord when it is won, at the open gate, or 6 s after its last enemy.
- A boss, a fleet battle or any other scene of the band's: its drums come in at once, the recorded fight is out under them in 1.5 s. A fight that goes on afterwards comes in once the band's ending has 1.3 s left.
- You fall: the recorded fight is out in 1.5 s, under the high D and the piano (row 18).
- A run left from its pause: the fight's music sinks in 1.5 s, and the hangar's comes in under it.

## 8. Bosses

Base: four layers of full orchestra on the boss's `side` as the sim has it. Phase 1 has two layers, phase 2 three, phase 3 all, the last stand the tune and the heart **(Proposed)**. Each of the 14 has its own sound, one layer of eight bars over that **(Plan told; the sounds Proposed)**:

| Boss | Its own sound |
|---|---|
| Carrier | rows of low horns calling to each other across the hall, and snare drums like a deck at work |
| Dreadnought | one vast slow step: great drum and tubas together, every second bar |
| Arsenal | a loading machine: struck iron in threes that fills up, and a gap before each volley |
| Devilfish | two low cellos that slide against each other and dive an octave |
| Gate | bowed metal and a choir on one open fifth that never moves |
| Storm Fort | rolling drums far off and high violins trembling, cracks of brass |
| Organ | a real church organ, full, its pedals alone in the gaps |
| Prison Barge | chains on the slow beats, and men's low voices |
| Swarm | a cloud of plucked strings, each on its own, that closes into one rhythm |
| Ghost | a glass-like single tone and its late echo; the beat is missing where it is hidden |
| Maelstrom | a figure of strings turning in threes against the four, a little nearer each round |
| Ovarch | wet low voices breathing in, and a heart with one beat too many |
| Ironmaw | trombones that fall like a jaw, then iron shut on the beat |
| Prism | bells and harp in a broken chord; once split, two of them, one a beat behind |

None is tied to the moment of an attack: warnings stay with the effects.

## 9. Fleets, raids, sieges, your base (Proposed, on the plan's full orchestra)

- **Fleet battle:** your side's tune and theirs answer each other. Today's rules for its acts stay (lines met, a flagship low, the kill), and who is winning is heard: brass leads when you win; low strings and a darker chord when you lose.
- **Raid on a capital:** one layer more for each section fallen; the finisher brings the tune.
- **Siege:** one slow great drum every two bars from the start; low strings climb one step for each wall or gun that falls.
- **Your base:** the hangar's own tune, its piano gone, in horns and drums over the hangar's pulse; it is home that is fought for. Bloom attackers put their low voices under it. In space and on the ground it is the same piece, so flying down is no join.
- A fleet battle and a boss at once: the boss's own sound goes over the fleet's music, and its side's tune waits.

## 10. Communion and the last fight

Communion is a piece of its own, as in the sample **(Plan told)**. Its rule for a hit **at any moment (Proposed)**:

- While it waits for hits, tune, bed, climb and hearts loop as separate layers, a step stronger after each hit.
- **On a hit every Bloom layer is torn, never stopped:** down 2 to 7 dB in 40 ms, then 36 dB more over 0.5 to 1.5 s, each its own way; pitch sinks 1 to 5 half steps; a low pass shuts to 130 to 900 Hz; all send into one far room. All of it is set once, at the hit. It waits for no beat.
- Hits one and two: 5 dB less and 0.65 as long. The horn 0.45 s after the hit, three notes, then four. The Bloom closes again on fresh layers 2.0 to 2.3 s after the hit.
- A hit sooner than that tears whatever sounds, the horn with it, and its own horn follows. A third hit counts as third, however soon.
- Third hit, or 40 s without: torn at full length; one last heartbeat 0.8 s after; the room shut by 1.5 s; the D major chord 2 s after the hit; the theme 8.7 s after it, on a clock of its own.
- If you leave or the page hides in the quiet after the third hit, the chord still comes first on return.
- This is the one place where almost nothing is heard for a moment. The fall into it is the torn one, made after the owner said the first was too sudden; whether it is right now is for their ear.

**The last fight (Owner: "mind blowing (like mind breaking)"; the shape Proposed).** One piece of about 90 s in four layers that loops from its second part. The main theme and the Bloom's tune are played at once and fight for the same notes; each part of the fight hands the theme to more players; the Bloom's layers bend
pitch and lose their beat while the drums never do. At the end the two tunes fit, for the first time, on one chord. It gets a sample of its own for the owner before it is built.

## 11. Limits (Proposed; calm space measured)

| What | Limit |
|---|---|
| In the page (code, gzipped) | 15 kB more; no sound |
| `music/`, all packs | 24 MB |
| First fetched, title and hangar | 2 MB; nothing at all while the sound is off |
| Fetched before a sector | 5 MB, during the jump; one pack at a time |
| Unpacked music in memory | 40 MB in a fight's usual courses (`tests/fightplayer.test.js` names them), 48 MB in any; packed bytes kept 8 MB: the three fights', the places round them, and the calm pieces of this sector and the next. Measured with all of them: 7.78 MB packed; 37.8 MB unpacked in the usual courses, 43.3 MB at worst (`tests/musicsizes.test.js`) |
| Layers sounding at once | 8 in a place, 14 in a join |
| Main thread | 0.1 ms a frame on average, 1 ms at most; no work for layers that do not change |
| Audio thread | 1.5% of a core over the same scene without music; a live room only in Communion, 6 s at a time |
| Unpacking | 1% of a core |

A layer at no loudness for over two bars is not unpacked and has no source: it joins at the right bar when let in. So calm space costs about half of the figure in section 2. `tests/*perf.test.js` and one heat run by the coordinator judge the whole.

## 12. What goes (Proposed)

The build that replaces a place deletes its old music in the same change; a place never has both. While the builds run, places not yet reached keep today's band, joined by a fade through the old one's own ending.

- Gone with the last build: `band.js`; the notes, moods and scenes of `score.js`; the keys and patterns of `music.js`; the music makers of `kit.js` that nothing else uses; their tests and catalogue pages.
- `conductor.js` stays as the one that reads the sim, and is rewritten by steps: it gives place, level, hurt and what is ahead, and no notes.
- `tunes.js` stays for the short calls (a boss inbound, a last stand, a new rank), its tunes changed to the new ones and its root to D.
- `docs/mockups/` of the four branches is not merged: the scores that are used go to `scripts/music/`, the rest stays in those branches.

## 13. Tests that would show a join wrong (Proposed)

Off line, by the player itself against real packs, each join started at 16 moments of a bar and in the middle of a tune:

1. **Nothing cut:** no half second falls over 6 dB (but where section 6 or 10 says so: the blow, a pause, a hidden tab, a torn Bloom), and no source is stopped while louder than -50 dB.
2. **No hole and no heap:** loudness in a join stays between the quieter place less 3 dB and the louder one plus 1.5 dB.
3. **On the beat:** the first loud stroke after a join lies within 10 ms of the bar; between places the bar stays 30/13 s to the sample.
4. **No click:** no sharp corner at a seam of two pieces or a change of loudness.
5. **Every pair:** each pair of places the game can go between has a row in the joins' table; a pair that has none fails.
6. **The worst moments:** dying, quitting, a hidden tab and a second change, each inside every other join: it ends in the right place with the right layers, and nothing left over.
7. **Turns:** 10,000 draws: never twice running, Bloom's two in five, all within nine; the sim's own results the same with the music on and off.
8. **The number:** a made-up fight gives the levels written for it; no more than one level a bar; none flutters.
9. **Packs:** each list fits its sound; a missing, half or broken pack leaves the game playing and silent.
10. **Limits:** memory, sources and layers counted through a whole made-up run.

A machine cannot hear whether a join is beautiful: each build also gives the owner a film of its joins.

## 14. The builds (Proposed)

Each is one helper's work. Each ends with something to hear in the real game.

1. **Calm and one fight.** The pack maker, the player with its clock, the Bloom's calm piece, the orchestra's fight, joins 3 to 6 and 8, levels by today's stages. Behind a debug key at first, so that it can be heard beside today's. *If it is too large: 1a is the maker and the calm piece, 1b the fight and its joins.*
2. **Following the fight:** the number, its levels, hurt, pause, hidden tab, sound turned on in mid-battle. The debug key goes, the old sector music goes.
3. **All four calm pieces,** the bag, turns and rests, the swell near great things, planets, the open gate.
4. **Three styles of fight:** chase and synths as layers of the same order, their bag.
5. **The run's frame:** title, hangar, launch, star map, hyperspace, run over, run won, and their joins; title and hangar last, as they are the first thing fetched.
6. **The big fight:** the player's boss rules, the Compact's and Hegemony's music, four bosses' own sounds.
7. **The other ten bosses,** the rogues' new tune (heard by the owner first), the Bloom's side.
8. **Fleets, raids, sieges, your base.**
9. **Flying for the Bloom** and in its space.
10. **Communion,** with a hit at any moment.
11. **The last fight:** its sample first, then the build.
12. **The clean-out:** `band.js` and all in section 12, the whole-run test, a heat run, README.

Semver: minor. Builds 3, 4 and 5 can run side by side after 2; 6 before 7 and 8.

## 15. Doubts

- The sizes of packs are reckoned from length; only the two pieces of 9.4 s were made and weighed. The memory of a fight (33 MB) is reckoned with half its layers at 48 kHz.
- Only Chrome was tried. Safari and Firefox must be tried with these Opus files in build 1; if one cannot unpack them the packs change form, not the design.
- The live room's cost (6% of a core) was measured with one plain 4 s room on a busy computer.

## 16. For the owner

1. May the music sit in a folder beside the game's page, so that the game is no longer one single file? **Settled (Owner, 1 January): yes.** "Sure it's good to leave next to game."

Settled by the coordinator, free to change: in a pause the music goes on, quiet and dark; flying for the Bloom has its own music in
place of the four calm pieces, as the owner asked for a unique one.
