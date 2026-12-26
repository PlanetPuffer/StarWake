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
| 2 | The ocean: surf, whales, villages, boats, palms, your wake | to build |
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
