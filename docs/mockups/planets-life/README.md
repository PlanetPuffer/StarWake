# Life on the planets

Asked for by the owner, 26 December 2026, on seeing the touched-up ground: "Make it feel somewhat livelier? Right now they all feel like dead
rocks." **Nothing here is approved to build.** This branch holds a working trial in the real game, on the trial of the new ground.

- `film.mjs`: the seven planets flown low (`npm run film -- docs/mockups/planets-life/film.mjs <out>`).
- `1-planets-alive.jpg`: each planet once, taken from that film.
- The trial's code: `src/render/planetlife/`, one call in `surface.js`; the surf is in `water.js`.

## What was tried, and what shows

Flown at 45 to 150 over the ground, 93 to 140 a second, at the game's own size of picture. An animal has to be 11 units or more long (your
ship is about 10 wide) and in a crowd; what is white on dark or dark on pale shows from much farther off.

| Planet | Goes in | Answers to you |
|---|---|---|
| All | Cloud shadows sliding over the ground; white trails of ships very high up; flocks in the air | Flocks on the ground burst up; those in the air part round you |
| **Ocean** (taken far) | Surf round every island, white horses, clear shallows; whales leaping, and in threes at the surface; villages on stilts with lamps; sailing boats with wakes; palms | Your wake tears the water when you are under 46 up; palms bend |
| **Rocky** (taken far) | Herds of horned beasts, 38 each; waterfalls with streams and spray; gusts running through the green; snow blown off the peaks; villages | Herds run from you, raise dust, part before you |
| Desert | Caravans of tall sailed beasts with long shadows; dust devils; sand streaming low and off the mesas; a huge finned back that breaks the sand far off; villages | Caravans run; your wake in the sand |
| Ice | Lines of 44 shaggy beasts; geysers 100 high; snow streaming low; an aurora, faint by day; villages | The lines run; your wake in the snow |
| Lava | Fountains, plated beasts surfacing in the lakes, pale beasts and gliders, heat running along the cracks | Beasts run, gliders part |
| Alien | Drifting bells, giants 80 high grazing, lit cups on stalks, light running along the veins | Cups shut and go dark as you pass; bells drift aside |
| City | Twelve slow freight liners, white birds between the towers | Birds part |

**Best for what they cost:** the sea's surf and whales, herds that run, and the shadows and gusts over the ground, which are the only ones in
sight every second on every planet. **Weakest:** the lava's fountains (soft balls of light close by) and the city, which had traffic already.

**Changed or dropped on the way:** spray made of puffs behind your ship (a string of beads: now sheets of water off the wake); a village inside a
caravan's ring (they now keep apart); herds that climbed cliffs (they now slide off the steep). **Not tried:** shoals of fish, valley mist and
spores (see-through and wide, so dear), lava falls, ash lightning, ice breaking into the sea (that planet has no sea), and craft over the
villages on land (too easily taken for enemies).

## How it works

- **Drawing only.** No file of the sim is changed. Nothing is solid (you fly through a village or a beast), on the radar, or lit red.
- **Placed by the seed**, in squares of land, at least 130 to 260 from the edge of every target's ground, so it thins out where the fighting is.
- **Moved by the shaders** from the time. The processor walks one point a herd and one number a flock: 5 to 7 of each, those nearest you.
- **What it is not:** the same to the bit from the time and the seed alone. Herds, flocks and the leaping beasts depend on where you flew.

## Price

Milliseconds a frame, best of 5 rounds, 1728x1000 at double density, M2 Pro, with other builds at work (load 11 to 30), life off and on in turn:

| Planet | High, off / on | Low, off / on | Draws more | Loading, more |
|---|---|---|---|---|
| Ocean | 9.2 / 10.0 | 2.3 / 2.4 | 8 | 69 to 83 ms |
| Rocky | 8.2 / 8.5 | 2.2 / 2.4 | 10 | 79 to 132 |
| Desert | 8.3 / 9.0 | 2.1 / 2.3 | 9 | 39 to 71 |
| Ice | 8.2 / 8.9 | 2.8 / 2.9 | 9 | 36 to 81 |
| Lava | 7.6 / 8.1 | 1.9 / 2.0 | | 7 to 67 |
| Alien | 7.8 / 8.3 | 1.8 / 2.2 | | 18 to 25 |
| City | 7.4 / 7.8 | 2.1 / 2.2 | | none to tell |

**So 0.3 to 0.8 a frame on High for a whole planet's life**, on top of the new ground; the limit is 12. On Low nothing here is drawn but the ground's
shadows and gusts (0.1 to 0.4), which should go too when built. Loading was timed on three planets of each kind, on a busy machine.

**Each idea's own price** (left out one at a time, the ocean, rocky and alien): the ground's shadows and gusts 0.1 to 0.5, the dearest and the only
one that could be told from the noise. Herds, flocks, whales, surf, villages with boats, plants, falls, streaming snow and the sky's trails: each 0.2
or less, less than two runs of the same build differ by. The first surf cost 1.0; read from two small pictures instead of worked out, it is in the 0.2.

The picture of the sea's depth (300 by 300, worked out by the processor) and the search for falls are most of the loading. Built, they should be drawn
on the GPU as the clouds are, or worked out over the first seconds.

## The order to build it in, a PR each

| # | PR | Files | Waits for |
|---|---|---|---|
| 1 | **The ground moves:** cloud shadows, gusts, blowing sand and snow, heat and light along the cracks; the high trails | `planetlife/living.js`, `groundlife.js`, `sky.js`, `index.js`; `surface.js` | The ground's PR (its steps 1 and 3): this is laid over its shader |
| 2 | **Herds and flocks,** six planets and the city | `herds.js`, `flocks.js`, `puffs.js` | 1 |
| 3 | **The ocean:** surf, whales, villages, boats, palms, your wake | `water.js`, `breach.js`, `folk.js`, `still.js`, `sky.js` | 1; birds from 2 |
| 4 | **Rocky:** waterfalls, snow off the peaks, villages (also desert's and ice's) | `still.js`, `folk.js` | 2, 3 |
| 5 | **Desert and ice:** the beast in the sand, dust devils, geysers, aurora | `breach.js`, `index.js`, `sky.js` | 2, 3; the aurora is worth most with the night |
| 6 | **Alien, lava, city:** bells, cups, giants; better fountains, lava beasts; liners | the same | 2, 3 |

**The pick:** 1, 2 and 3, then look again. They reach every planet and finish the one that gains the most.

The trial's `globalThis.__lifeOff` (parts left out by name, for pricing) goes when it is built.

**Tests for each:** the same places from the same seed; nothing within its distance of a target's ground; no colour near the enemies' red or amber, none
over the bloom's threshold but the lava's; every body through `modelcheck`; `simtrace` unchanged against main; draws and shader programs counted;
nothing at all drawn or worked out on Low; everything freed on leaving; `gpuframe` on all seven planets, `heat` on two.

## What it leans on

- **The ground's PR.** `groundlife.js` adds its lines after the lights in whatever material it is given, and reads nothing of the ground's own. Herds
  stand on heights read at the drawn ground's own corners, so a change to the size of its cells must change `CELL` in `herds.js`.
- **Day and night.** Cloud shadows only dim the sun's own light, so they fade with it. To follow the hour: the light in the shade, the way the
  herds' shadows lie, the colour of foam, dust and trails (all set once now), the villages' lamps up at dusk and the aurora up at night (`dark`).
- **The gas giant** has no ground: flocks, trails and the leaping beasts could go there, out of the cloud tops, as they are.
- **The forest** has no level green for herds: flocks and falls fit; plants are its own.
- **The Bloom's own story:** the alien giant is a stand-in for the great beast of the planet fights' design, which can be hurt. If that is built, this one goes.

## For the owner to settle

- You fly **through** beasts, houses and boats. Making them solid would change the fight, and shooting them would need a rule of its own.
- How often a whale leaps: one or a group every 4 seconds or so in the trial. Every 8 to 12 would feel wilder.
