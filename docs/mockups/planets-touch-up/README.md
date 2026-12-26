# The planets touched up, once you are down on one

Asked for by the owner, 26 December 2026: "Can we make it more detailed in anyway? I'm talking about once we go into a planet."
**Nothing here is approved to build.** This branch holds a working trial in the real game, not finished code.

- `1-planets-today.jpg`: every planet as it is, and Cairn to hold them against.
- `2-before-and-after.jpg`: the same places before and after, six planets.
- `film.mjs`: rocky and desert flown out of the clouds, low, and up to a target (`npm run film -- docs/mockups/planets-touch-up/film.mjs <out> --html <build> --words "Today"`).
- `npm run shot -- grounds --gpu` takes every planet from the same five places (`GROUNDS=rocky,ice`, `VIEWS=low,fight` for some).

## What is weak today

Cost: milliseconds a frame on High, one run with other builds at work (the limit is 12).

| Planet | Good | Weak | Now |
|---|---|---|---|
| Rocky | The peaks' outline | Black wherever the sun does not reach; smooth and blurred close by; striped cliffs | 6.1 |
| Ice | Blue crevasses, new sky | Flat white with nothing on it; the same small spikes everywhere | 6.0 |
| Desert | Mesas, ripples, dust | Cliffs in even stripes that shimmer far off; bare sand; nothing throws a shadow | 6.9 |
| Lava | The glow, the smoke | Fat smeared lines over plain black | 6.4 |
| Ocean | Sea and clouds, the best sky | Islands are smooth green lumps with no shore, no plants | 7.7 |
| Alien | Veins, colours | Dark and smooth; hard to see the ground's shape at all | 6.8 |
| City | The most detailed | Wide plain grey streets and lots; not touched here | 7.2 |

Shared by all but the city: no shadows; one blurred texture at every height; few loose things, thinly spread; and a plain dark disc
under every target. Cairn has shadows, light thrown back into the shade, several grounds in patches with clear edges, and plants in
clumps. Those four are what the trial brings over (the ways, not Cairn's code: its ground is one painted picture of one place).

## The steps, in order of what shows for what it costs

Each its own PR. The first four are in the trial. The figures are the trial's, four or five rounds beside other work, good to a few tenths.

| # | Step | What you see | Files | More a frame, High |
|---|---|---|---|---|
| 1 | **Rough ground.** Broken rock on the steep, earth or sand or snow on the level, a second ground in patches, clear edges between, light in the shade; ice and wet ground shine | The biggest change, at every height, on six planets | `relief.js` (new), `grounddetail.js` | 0.5 to 1.0 |
| 2 | **Shadows** of hills, rocks, sites; your own ship's shadow on the ground | Mesas and peaks stand on the ground; you can judge your height | `surface.js`, `view.js`, `grounddetail.js`, `sites.js` | 0.5 to 1.0, and 0.4 to 0.6 in a frame that draws them anew (about twice a second at full speed) |
| 3 | **Loose things in clumps:** rock, ice, grass, bushes, by planet, close round you | Speed and size low down | `litter.js` (new), `surface.js`; the old thin scatter goes from `gen/props.js` | 0.3 to 0.4 |
| 4 | **The ground under a target:** plates, a painted ring, sand or snow blown in over the edge | Every target, every time | `sites.js` | within the noise |
| 5 | **Each planet's own**, two or three each, one PR for two planets: see below | | | aim: under 0.5 each |

All four together, before and after: rocky 6.1 to 7.8, ice 6.0 to 7.6, desert 6.9 to 8.3, lava 6.4 to 7.7, ocean 7.7 to 9.2, alien 6.8
to 8.0, a full rocky site 7.1 to 9.6. On Low the trial costs 0.5 to 1.3 more; built, Low should have neither shadows nor loose things.

Each planet's own (step 5; those marked * are partly in the trial):

- **Rocky:** moss on the level*; streams in the canyons; scree under the cliffs.
- **Ice:** wind-cut ridges and bare blue ice*; snow blowing low over the ground. Still the plainest after the trial.
- **Desert:** a few bones, old tracks between sites; sand blown up the foot of the mesas.
- **Lava:** a crust breaking up on the glowing cracks*; steam at the vents.
- **Ocean:** a wet shore with surf, reefs seen through the shallows, palms.
- **Alien:** a wet hide*; clumps that glow and sway.
- **City:** wet streets that throw back the lights at night, markings and parked vehicles on the empty lots.

**Tried and dropped:** dust thrown up behind your ship. The camera sits fifteen units behind you, so it is gone before you see it.
It could still show under other ships flying low. **Not worth it:** small animals on the ground; nobody sees them at 150 units a second.

## Day and night

The owner wants the hour to pass; another branch tries it on Cairn. Nothing here fixes the sun in a texture or a mesh: slopes are
stored, not light. The trial was looked at with the sun at 9 degrees on rocky, desert and ice and holds.

- **Shadows (2) are the one a moving sun makes dearer.** Drawn as you fly on, they would also be drawn as the sun moves: in small steps,
  not every frame (every frame would add 0.4 to 0.6). Long shadows at a low sun may also need a wider picture than the trial's 1,500 units.
- **The light in the shade and the shine (1)** take the sky's and the sun's colour when the planet loads: they must follow the hour. Cheap.
- **Your ship's shadow (2)** follows the sun already, and must fade out at dusk.
- At night the light in the shade has to fall, or the ground glows.

## What it may clash with

- **The forest:** built on rocky, so step 1 is its floor. Do step 1 first; its trees keep their own draw, and bushes (3) must thin out under them.
- **The gas giant:** has no ground. Only step 4, on the works' decks, touches it.
- **The walkers and other mini-bosses:** they should throw a shadow, and they move: a soft one drawn in the ground, as your ship's is, not
  the shared picture. Loose rocks are only looked at, and must stay lower than their feet (under 8 units, as now).
- **Cairn:** shares `surface.js` and `grounddetail.js`; it is left out by name and keeps its own ground and shadows. If the day and night
  branch changes the sun or the shadows there, build step 2 after it.
- **How easily targets are seen:** brighter ground changes the contrast. Run `tests/tools/groundlit.mjs` with step 1.

## Before it is built

The two pictures of slopes are worked out by the processor when a planet first loads, and the
shadows and loose things are set up then: 20 to 60 ms more to load (of 300 to 600; four planets of three kinds). Built, they should be drawn on the GPU
as the clouds are. The trial has no tests of its own; of the 191 that load
these files 5 fail on it: one holds lava's cracks as they were, four use a stand-in renderer with no shadows. And `surface.js`'s shadow set-up needs a clean seam with Cairn's.
