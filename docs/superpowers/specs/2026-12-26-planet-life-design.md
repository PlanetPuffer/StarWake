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

## The three builds

| # | Build | State |
|---|---|---|
| 1 | The ground moves; herds and flocks on every planet, the alien giants and bells among them; the high trails | **Built** (below) |
| 2 | The ocean: surf, whales, villages, boats, palms, your wake | **Built** (below) |
| 3 | The rest: waterfalls, snow off the peaks and villages (rocky, desert, ice); the beast in the sand, dust devils, geysers, the aurora; the alien cups, the lava's fountains and lake beasts, the city's liners | to build |

A new part is a function on the list `PARTS` in `src/render/planetlife/index.js` that gives `{ object, update(dt, ship, steps), dispose() }`; it touches no other.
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
