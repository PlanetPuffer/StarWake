# The planets touched up, once you are down on one

Asked for by the owner, 26 December 2026: "Can we make it more detailed in anyway? I'm talking about once we go into a planet."
Shown the trial, the owner said the same day: "Agreed on the planets. Make it feel somewhat livelier? Right now they all feel like
dead rocks." **Steps 1 to 4 and the city's streets are built** (branches `planets-ground` and `planets-shadows`; see Built, at the end).
The life is branch `planets-life`, and each planet's own (5) is not started. What follows down to Built is
the plan as it was agreed, with the trial's figures; the trial itself is `origin/planets-look`.

- `1-planets-today.jpg`: every planet as it is, and Cairn to hold them against.
- `2-before-and-after.jpg`: the same places before and after, six planets.
- `3-built.jpg`: all seven grounds before and after, as built.
- `4-shadows.jpg`: the shadows, before and after, from the pilot's seat.
- `shadows.mjs`: the shadows, a planet at a time, and a great walker (`npm run film -- docs/mockups/planets-touch-up/shadows.mjs <out>`; the same options).
- `film.mjs`: every ground flown low and up to a target (`npm run film -- docs/mockups/planets-touch-up/film.mjs <out>`; `--html <build> --words Today` for another build).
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

## Built

Steps 1, 3 and 4, and the city's streets (PR `planets-ground`). Files: `src/render/relief.js` (rough ground), `streetwear.js` (a
city's), `litter.js` (loose things), `paving.js` (under the targets); small calls in `grounddetail.js`, `surface.js` and `sites.js`.
What was ruled:

- **The two pictures of slopes are drawn on the GPU**, once a planet, and read in place of the noise the ground worked out for every
  pixel: that is why it costs about what it did, where the trial cost 0.5 to 1.0 ms more.
- **No light is kept.** The light in the shade is the scene's sky light, the shine its sun and its fog's colour, as they stand each
  frame: whatever moves the hour moves them. There are no shadows, nor your ship's.
- **Low** has the ground's new colours, patches and beds from two looks at a picture, no roughness, no shine, no loose things.
- **The old thin scatter stays** (`gen/props.js`; the plan said it goes): it is all Low has to read speed by, tests and an
  overgrown region stand on it, and it goes well among the drifts.
- **Loose things** keep off pads, roads, vents and buried creatures, stand under 8 units high, and only what lies there is sent to
  the GPU (the trial drew thousands of nothing). None is drawn from higher than it could be seen.
- **Moss is not green everywhere.** On a red rocky planet the trial's was bright green on red; it now takes some of the rock's colour.
- **Alien:** the shine is a sixth of the trial's, the violet deeper. **Ice:** more bare blue ice, white cracks through it, deeper
  wind-cut ridges. **Desert:** cracked dry pans. **Lava:** its rock browner, so that grey targets stand out.
- **The paving** of a nest is a stain, not plates; a site with both has each. Ice has darker plates and less snow on them, or a
  pale gun is lost on its pad.
- **The city:** patches, cracks, wheel tracks, kerbs, stained lots, standing rain that shines a little. Markings and parked vehicles
  on the empty lots are left to step 5.
- **Tests changed because the look did:** the wild grounds no longer have the old even stripes on their cliffs, and lava's cracks are
  0.042 wide, not 0.06.

Milliseconds a frame on High, before and after, other builds at work: rocky 6.4 and 6.4, ice 6.0 and 6.4, desert 7.1 and 7.2, lava 6.1
and 6.2, ocean 7.5 and 7.7, alien 6.5 and 6.6, city 7.4 and 7.9, a full site 7.0 and 7.3. Low is within 0.2. A planet takes 2 to 21 ms
more to load.

### The shadows (step 2, PR `planets-shadows`)

`src/render/groundshade.js` (the shadows and what wears them), `shadowcasters.js` (what throws one besides the land); small calls in
`surface.js`, `view.js`, `sites.js`, `convoy.js`, `water.js`; the light in the shade in `relief.js` and `grounddetail.js`.

- **No shadow map.** The trial's was drawn again whole every 90 units flown, and each pixel looked at it many times over. Here a
  picture from straight above holds how high the land and all on it stands, and a second holds how high the shadow reaches over each
  place, walked out toward the sun once. A pixel looks once: it is in the shade if it lies lower than that.
- **The pictures lie still in the world**, in tiles as big as the ground's chunks, 1.25 units a pixel, out past the haze's end. A tile
  is drawn when its chunk is made or when something on it falls, two of each picture a frame at most, the nearest first (20 in the first
  frame, before the planet is seen, or as High is turned on in flight). So nothing
  crawls as you fly, no frame draws them all, and hovering or flying over ground already drawn costs nothing but the look.
- **Edges soften with distance** from what throws them: the sun is taken as a little wide.
- **What it cannot do:** a gun's or a ship's moving parts are taken as they rest (a pop-up gun has a shadow only while it is up); an arch or an overhang shades all the ground under it, as if it were solid to the foot. A shadow is 640 units
  long at the most (none here is longer but the highest peaks' under the lowest sun).
- **Your ship's** is its own outline laid down along the sun, true in place, but it grows with height (to 2.2 times at 100 up) and fades out by 420:
  true in size it would be a speck. With the sun high or before you it falls under or behind you, out of sight, as it would.
- **Walkers and vehicles on the move** are thick lines in a small picture of their own, drawn each frame; a vehicle that has stood a second and a half is
  part of the land again, and one more than 220 from the walker, or from the vehicle nearest you, has none, or the picture would go coarse. Read by every pixel in turn they cost
  1.1 ms beside a walker, this way 0.4. Ground targets and buildings stand in the land's picture until they fall.
- **On the sea too** (island, stack and ship), which the plan did not ask: it is most of what you see on an ocean.
- **Not shaded:** ships, ground targets, buildings and landmarks themselves, so a foe is as bright in a mesa's shade as out of it; the
  loose life's own shadows (`planetlife/herds.js`) stay as they are.
- **The light in the shade** was the sky's alone, the same on every face: one flat colour. It now comes from the sky, most on what looks
  up, and from the sunlit land round about, on what looks away from the sun, each stone and bed taking its own share; and the sky's
  is less where something stands over the ground.
- **A moving sun, later:** only the second picture knows the sun. Its tiles would be drawn again in turn, nearest first, as the sun
  moves; the heights stay. `sunDir` is read as the shade is made, so it would need a way to say it has moved, and your ship's shadow a dusk to fade by.
- **On Low** nothing is drawn, measured or kept: turned off in flight, High's pictures go.

Milliseconds of GPU a frame on High, before and after (`framesplit`, least of 10, on a busy machine): rocky 5.9 and 6.3, ice 6.0 and 6.4, desert
6.5 and 7.0, lava 5.5 and 5.9, ocean 6.9 and 7.6, alien 5.9 and 6.3, a full site 6.5 and 7.2, beside a walker 6.1 and 6.5, city 7.2 and 7.2.
Drawing tiles anew in flight takes 0.1 in the middle and mostly 1 at most; the first fill 3.5 on a free GPU, 5 to 90 on one shared with other builds.
Loading (`planetload`, medians a landmark, three runs on a very busy machine): lava about 20 ms more (-2 to 35), the others -18 to 54, where main against
itself gave -37 to 37. The 30 ms allowed is likely met, not proven: to be timed again on a quiet machine.

**One check it misses:** `groundlit` asks that a convoy stand 15 (ΔE) off the ground behind it. On ice that was 16 to 17 and is 5 to 6. The tool
takes the convoy away and leaves its shadow, so it now measures the convoy against its own shadow; against the snow around it (within 12 pixels) it
was 16 to 18 and is 14 to 16. Every other ground passes. No shadow of a convoy on snow that can be seen would pass it as it is written: the tool's
question, or convoys without a shadow on ice, is for the owner's side to choose.
