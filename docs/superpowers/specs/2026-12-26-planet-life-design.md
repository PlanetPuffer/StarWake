# Life on the planets

The owner, 26 December 2026, on the touched-up ground: "Make it feel somewhat livelier? Right now they all feel like dead rocks."

On the trial's film and picture: "Yes build all as recommended."

Then, of the herds and flocks: "Make sure the number of creatures are reduced. Also how does it consider the holes in the ground,
mountains, walls, lava and what not interaction? If it's too expensive to build, remove it. They are also a bit big."

The trial, its pictures and prices were drawn on the branch `planets-life` (`docs/mockups/planets-life/` there). This is what is built of it.

## What holds for all of it

- **Drawing only.** The sim knows nothing of it. Nothing is solid, on the radar, a target, or in a foe's red or amber.
- **Far from the fight:** a herd's home is at least 200 from the edge of every target's ground, a flock's 160; and half of that from a lone target's
  spot, a vent or a great walker's beat.
- **Nothing on Low,** neither drawn nor worked out; none of it is made until High is asked for.
- **Lit by the scene's own lights as they stand,** so it follows the hour once a planet has one.
- **An animal goes only where it could.** Where that cannot be had cheaply on a planet, that planet has no herd (the owner's word).

## The builds

| # | Build | State |
|---|---|---|
| 1 | The ground moves; herds and flocks on every planet, the alien giants and bells among them; the high trails | **Built** (below) |
| 2 | The ocean: surf, whales, villages, boats, palms, your wake | **Built** (below) |
| 3a | Rocky, ice and desert: waterfalls, snow off the peaks, villages; geysers, the aurora; dust devils, the beast in the sand | **Built** (below) |
| 3b | Alien, lava and city: the lit cups, the lava's fountains and lake beasts, the city's liners, airships and banners | **Built** (below) |

With 3b the whole of it is built. What the trial had and this has not is under "Left out" at the end.

A new part is a function on the list `PARTS` in `src/render/planetlife/index.js` (or on that planet's own list, `OWN`) that gives `{ object, update(dt, ship, budget), dispose() }`; it touches no other.
What is at home on land asks `createHomes` and `surveyLand` (`land.js`) for a place, and keeps to it.

## Built: the ground moves, herds and flocks (build 1)

**How the land is considered** (`land.js`, `roam.js`). For each home the land 240 each way is read once, at the drawn ground's own corners, 65 heights a frame
at most for the herds and as many for the flocks. On it is marked where nothing may stand: slopes over about 27 degrees (cliffs, walls, the sides of a hole),
water, lava and, on that planet, all the ground low enough to glow with cracks (38 over the lava), everything solid in the sim, a convoy's road, the targets' ground
and whatever else is kept clear. What is left counts only if it is joined to the roomiest place there; a home without enough of it is no home. **Every beast is then
walked by the processor,** three dozen at most: a step is taken only onto open ground, so none can stand anywhere else, and near an edge it turns along it. Stones and spikes over 1.2 in size are gone round, those
of the props and the loose ones alike; what grows is walked through.

**This differs from what was asked for,** which was to turn the beasts back in the shader. With so few of them the processor does it for less than the shader's four
texture reads a corner, the rule cannot be broken instead of being leant on, and the tests walk the very herds the game shows.

**None is seen to come or go.** The land has at most one herd's home a square of 620 to 1,000 (the giants 1,400), and of the homes in reach the nearest are shown. A herd has no size
where it comes into reach, 800 off (giants 1,300), and grows to its own over the next 140 as you near it.

**Flocks** keep above the highest thing under their ring. One sits only where there is open ground, and nothing in its way up.

| | Trial, near you at once | Built | Trial's size | Built |
|---|---|---|---|---|
| Rocky | 6 herds of 38 | up to 3 of 12 | 17 to 25 nose to tail | 7 to 9.5 |
| Ice | 5 lines of 44 | 2 of 13 | 18 to 25 | 7.5 to 9.8 |
| Desert | 3 of 24 | 2 of 8 | 23 to 36 | 8.5 to 10 |
| Lava | 5 of 26 | 2 of 11 | 20 to 30 | 6.5 to 9 |
| Alien giants | 4 of 2 | 3 lone ones | 85 to 109 high | 42 to 50 high |
| Birds | 7 or 8 flocks of 18 to 60 | 3 of 7 to 18 | 7 to 20 across | 3 to 5 |
| Bells | 7 of 14 | 3 of 5 | 16 to 46 across | 9 to 24 |

**Rulings.** The giants and bells are in this build though the trial's plan named them in its last: they are that world's herd and flock, and it has no others. The ocean has no
herd: its islands are too small, and its birds do not sit, for the same reason. A caravan is a line that follows its first beast's own path, so that it needs no ring of open ground.
The high trails are a third fainter than the trial's and their heads do not shine: in a fight a bright line in the sky is somebody's shot. Where a foe flies within 220 of a flock it is gone until 5 seconds after.

**What it costs** (GPU milliseconds a frame on High, the ground's branch, then this one; best of 5 at a load of 9 to 12; the budget is 12): rocky 6.1, 6.4; ice 6.3, 6.6; desert 6.7, 7.0;
lava 6.0, 6.1; ocean 7.3, 7.6; city 7.5, 7.8; alien 6.3, 6.7. One to five draws more. Low is level, with the same draws. The processor walks it all in about 0.1 ms a frame.

**How many are met.** Of the homes in reach, 1.1 to 1.4 herds are shown on the average (0.6 on the lava, 2.4 giants) and 1.6 flocks: long stretches are empty, as asked.

## Built: the ocean (build 2)

Surf round every island, clear shallows and white horses (`water.js`, `shore.js`); whales (`whales.js`); villages on stilts and their boats (`seafolk.js`); palms (`palms.js`); your wake
(`shore.js`). All of it on the ocean alone: a river on another planet is water too, and has none.

**Where things may be.** `afloat` (`land.js`) is the rule of the sea: so much water under a thing and all round it, and nothing solid, no target's ground and nothing kept clear within its reach.

- **A whale's whole way is looked along before it comes,** every 8 of it and 15 to either side, 23 for a group: 32 of water for a leap, 17 for a group that lies there. Its way keeps 160 from
  a target's ground, out of the villages and the boats' rounds, and 160 from a waterspout. Where no such way is found in three tries none comes, and it tries again 0.4 s later. None comes within 220 of a flying foe.
- **A village** has water 1.6 to 13 deep under every house, the bed under one falling 6.5 at most, and every length of walk over water. It is 170 from a target's ground. Where four houses cannot be had so, there is none.
- **A boat** sails one round for good, all of it 5 deep and 9 clear either side. A wreck that comes down in it later is looked for every two seconds, and the boat is gone while it lies there.
- **A palm** stands 2.5 to 26 over the sea, on ground gentler than about 33 degrees, clear of all that is solid.

The tests walk the whales, the boats, the houses and the palms that are shown, on the game's own planets and on seas strewn with rocks.

| | Trial | Built |
|---|---|---|
| Whales | one, or three together, every 4 s or so; up to 12 at once | one, or two or three together, every 8 to 12 s; up to 6 at once |
| A whale | 62 long, leaping 36 high | 22 to 27 long, leaping 8 to 11 high |
| Villages | up to 5, of up to 14 houses, a hall 30 by 14 | 2 or 3 an ocean on the average (some have none), 2 shown at once, of 4 to 7 houses, a hall 11 by 8 |
| Boats | up to 7 a village, 14 to 21 long | 2 a village at most, 8 to 9.5 long |
| Palms | 15 to 27 high, 9 tries a square of 72 to 720 off | 8 to 13 high, 4 tries a square of 60 to 520 off: some dozens near you |
| Your wake | 78 wide at its end | 60 wide, fainter |

**Rulings.** Whales are not kept off by what grows in shallow water, for they are never in it. Houses are not re-looked at once laid, and a waterspout may wander through a village: the sim does not
know of it, and to keep spouts away would change the fight. Lamps are a pale white and shine nearly three times as much with no sun as at noon. The trial's rows of lit places close to a rock were what the owner
asked about: a village now keeps clear of every rock. White horses are drawn only from some way off; close by they looked like scraps of paper.

**What it costs** (GPU milliseconds a frame on High, main, then this; best of 7 at a load of 8, the budget 12): the ocean 7.6, 7.7; low by a village with everything in sight (`gpuframe`'s new `shallows`) 7.5, 7.7.
5 to 7 draws more. Low: 1.6, 1.6 and 1.7, 1.6, with the same draws. The processor: 0.02 ms a frame on the average. The sea's depth (300 by 300 points) is read three rows a frame, 0.4 ms, for the first hundred frames, and then
the surf comes up over 1.5 s. A planet took 6 to 16 ms longer to load, of some 330, on a busy machine.

## Built: rocky, ice and desert (build 3a)

Falls (`runs.js`, `falls.js`), snow off the peaks (`spindrift.js`), villages (`landfolk.js`, `landbodies.js`), geysers (`geysers.js`), an aurora (`sky.js`), dust devils
(`devils.js`) and the beast in the sand (`sandbeast.js`); dust devils and geysers are both a see-through turning column (`plume.js`), which the lava's fountains can be too.

**Who keeps off whom.** What takes up ground (falls, villages, geysers) says so, and keeps inside its own square of the land. Whatever is placed after it asks for all such places near
(`around` in `land.js`, which finds those not yet known), so herds, birds that sit, villages and dust devils keep off them, and all of it is the same for a seed whichever way you fly.

- **Water** is routed over the drawn ground's own corners, always on to the lowest it has reached, filling a small hollow until it spills. So it never runs uphill, and it ends in a river or
  in a pool that holds it. A spring has land at least 14 higher within 45 behind it: none comes off a peak. A stream needs one drop of 38 to 105 within 45 of its way; it runs through no rock or
  stone, over no road, 70 from a target's ground and its foot 120. Where no such run is found there is none.
- **A village** stands on ground surveyed as a herd's is, no steeper than about 19 degrees, 4 over any river, and under each house the ground differs by less than 2.6, which its footing hides. No stone, bush,
  rock, stream, geyser, road or other house in it; 170 from a target's ground. Where four houses cannot be had there is none.
- **A geyser** stands on ground that differs by less than 1.8 under it, clear of the same, 150 from a target's ground.
- **A dust devil** wanders inside the largest circle of open ground at its home.
- **The beast's whole way** is looked along first, 86 and half its length each way: sand no steeper than about 23 degrees along it, no rock within 18 or stone within 11, no road, no village or herd's land, 170 from a target's
  ground, 260 from a tornado, 220 from a flying foe. It comes from 28 under the sand and goes back there.

The tests walk the very streams, houses, geysers, dust devils and beasts that are shown, with the game's own stones and rocks.

| | Trial | Built |
|---|---|---|
| Falls | 20 on a planet, 64 and more high, 15 to 24 wide | 3 to 7, two shown at once, 38 to 105 high, 5 to 8.5 wide |
| Snow off the peaks | up to 420 ribbons, 90 to 160 long | 5 to 9 near you, 40 to 66 long |
| Villages | 4 a planet, all shown, of up to 14 houses, a hall 30 by 14 | 2 or 3 a planet, two shown at once at most and 0.8 on the average, of 4 to 7 houses, a hall about 11 by 7, and a mill |
| Geysers | 3 near you, 100 high, every 9 s | 2, 30 to 42 high, every 15 to 23 s |
| Dust devils | 4 near you, well over 100 high | 2, 15 to 22 high, for 34 s of every 48 |
| The beast | every 9 s, 190 long, up to 4 at once, 480 to 900 off | one at a time, 64 to 74 long, 230 to 480 off, some 45 s apart where the sand allows it and seldom elsewhere |
| Aurora | two curtains, 0.55 solid by day | one, 0.16 solid at noon and 0.75 with no sun |

**Rulings.** The desert has two real tornadoes, 470 high, which throw you: a dust devil is small beside them, so that it is not feared for nothing. Snow streams off the rocky peaks alone, where there is snow; the
trial's sand off the mesas is left out. The beast's sail is held up by spines, for in its first shape (a smooth fin on a flat back) it looked like a ship. There are no paths between the houses: a strip on
uneven ground costs more than it shows. A tornado, a boulder or a wreck may come through a village or a stream, as on the ocean. Birds and herds have the first use of the heights read in a frame, so that they are there within a second or so of when they were before.

**What it costs** (GPU milliseconds a frame on High, main, then this; best of 7 at a load of 20 to 30, the budget 12): rocky 6.2, 6.3; ice 6.5, 6.5; desert 6.9, 7.0; low by a village
of each (`gpuframe`'s new `rockyfolk`, `icefolk`, `desertfolk`) 6.3, 6.3; 6.4, 6.3; 6.9, 6.8. 2 to 7 draws more. Low is level, with the same draws. The four other planets are level. The heights are read 130 a frame for all of it, as before.

## Built: alien, lava and city (build 3b)

The cups (`cups.js`), the fountains and the plated beast of the lava lakes (`lavalake.js`), and over the city freight liners, airships and banners on the roofs (`overcity.js`); their bodies are in
`worldbodies.js`. What stands in squares round you, palms and cups and banners, is one piece now (`strewn.js`).

- **The cups** stand in clumps on the gentler swells, open and softly lit from within. As you come low they shut and go dark some 26 to 76 before you, one after another, along the whole way you flew in the last two
  seconds or so, and open again behind you. They stand on ground gentler than about 31 degrees, clear of all that is solid, 40 from a target's ground, on the ground as it is drawn (the palms of the ocean too, now: a few hung over it).
- **A fountain** is a heap of the lake that boils up for 8 seconds and throws clots: brightest where you look into them, dull at the rim, with a crust that breaks up as they cool. All of it falls back into the lake: 30 all round
  its foot is lava, and nothing solid stands within 10 of what it throws. **The planet's real geysers burn you, on dry land, 180 high, in a column a good 14 wide; a fountain is 18 to 26 high, wider than it is high, in the
  lakes alone, and never glows past the bloom's threshold.**
- **The plated beast** has shields along its back, a horned head and a heavy tail. Its whole way is looked along first, as the whales' is: lava 1.5 deep under it, 13 to either side, all along, no rock, no fountain, 150 from a target's
  ground, 220 from a flying foe. The lake hides all that is under its face, so it comes from there and goes back there.
- *(Since 27 December 2026 the sim's traffic, to be shot down and on Low too: "Built: traffic you can shoot down" in `2026-12-07-city-look-design.md`.)* **Liners and airships** go round for good, each on its own closed round over the avenues, so that none is ever seen to come or go. A round is looked along whole first: 5 clear all round the ship of every building and dome,
  and 60 from a target's ground. They are white, blunt and slow, with their cargo on deck, and nothing on them is red.
- **Banners** fly on the roofs of buildings 38 to 100 high (higher ones carry masts of their own), on a round one off its middle, where its lit board stands.

The tests walk the very cups, fountains, beasts and rounds that are shown.

| | Trial | Built |
|---|---|---|
| Cups | 7 tries a square of 72 to 620 off, 9 to 24 high | 6 tries a square of 60 to 500 off, 5.5 to 10 high: some 160 near you, in clumps |
| Fountains | 3 near you, some 80 high, every 8 s, soft balls of light | 2, 18 to 26 high, 8 s of every 15 to 24, of solid clots; 8 to 15 a planet |
| Lava beasts | up to 4 at once, every 4.5 s, 84 long, leaping 17 high | one at a time, 23 to 29 long, lying low, some 45 s apart |
| Liners | 12, 90 to 170 long, 250 and more over the ground, 30 a second | up to 5, 62 long, 95 to 210 over it, 11 a second |
| Airships | none | up to 3, 34 long, 70 to 150 over the ground |
| Banners | none | some 15 near you, 2 to 41 |

**Rulings.** The cups' light is a pale lilac: the Bloom's own is green, the veins' a mint, a shot's red or amber. A herd is not told of the fountains: it keeps 38 over the lava, and they are in it. A giant walks through the cups, as it does through all that grows.
The airships and the banners are more than the trial had: the city was its weakest planet, and what flies slowly in plain colours is taken for nobody's warship.

**What it costs** (GPU milliseconds a frame on High, main, then this; best of 7, three runs at a load of 14 to 45, the last of the last head, the budget 12): alien 5.8, 5.8, then 6.1, 6.4, then 6.5, 6.5; lava 5.8, 5.9, then 6.1, 6.0, then 6.1, 6.1; city 7.7, 7.8, then 7.8, 7.8, then 7.9, 7.9; and with
it all in sight (`gpuframe`'s new `cups`, `lavalake`, `liners`) level within 0.1 in all three (cups 6.0 to 6.4, the lakes 5.2 to 6.2, liners 6.3 to 7.0). 1 to 3 draws more. Low is level, with the same draws.
Loading, each planet landed on four times in each build in turn: alien 6 ms more on average (8 planets, 12 the most), lava 7 (8, 13), city 4 (8, 20, where one planet's landings differ by up to 150 by themselves). **Build 3a's last head** was measured with it (two runs; a first one, under a load of 34 with some frames at twice the time, had this 0.4 dearer on ice and by the village on rocky, and is left out): rocky 6.1, 6.1; ice 6.3 to 6.5, 6.2 to 6.6; desert 6.9 to 7.0, 6.7 to 6.9; by the villages 6.0 to 6.3, 6.0 to 6.3; 6.5, 6.4; 6.8 to
6.9, 6.8 to 6.9. Its loads the same way: rocky 5 ms more (8 planets, 10 the most; the two with the dish 4 and 7). The desert was the dearest: 12 on average over 14 planets, and three of them over the 15 it was to keep to (19, 23 and 29). One obelisk planet showed 57 to 90 more in single landings: main itself lands there in 530 or in 600.

**The desert's loads, mended.** Timed in parts, some 7 ms of the first frame was the life: about 3 to make it, and the rest compiling its programs again, which three drops with the last material that uses them, as each planet is left. `letGo` (living.js) now keeps the first material of each of life's programs and frees the rest, as `groundshade.js` and `cubebake.js` keep theirs. Against main before the first of the planets' last life (`9fe12f31`), `planetload --each`, 14 desert planets, best of 4 in each build: from 20 less to 10 more, none over the 15, 4 less on average (on a machine at a load of 16 to 24). Nothing drawn was taken away. A planet whose lights differ from the first one's still compiles afresh, as the rest of the view does.

**Left out.** Smoke over a fountain (it muddied it, and was one more draw). The trial's sand off the mesas, and its plants on other planets. Nothing was tried of what its paper called too dear: shoals, valley mist, falls of lava, ash lightning.
The lakes themselves are still one flat colour, which is now the plainest thing on the lava planet: a crust drifting on them would be the ground's work, not this one's.
