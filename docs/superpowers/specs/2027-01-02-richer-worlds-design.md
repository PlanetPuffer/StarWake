# Richer worlds: how a rough picture becomes a place in the game

**2 January 2027.** Twenty places are drawn in `src/render/drafts/`, off in play (`starwake.draft(name)`, `PLACE=<name> npm run shot -- richer --gpu --sheet`). Each is one fixed place, with nothing solid and nobody to fight. This says how one goes in.
*(Owner)* marks the owner's word, *(Proposal)* what they have not spoken to, *(Not measured)* a guess.

## 1. What holds for every place

- *(Owner)* **Another part of the planet at each landing.** The land is laid out by seed, from 3 or 4 kinds of region. The great place stands in about one landing of three and is itself varied. The others hint at it: its smoke or its light on the horizon.
- *(Owner)* Sectors likewise: the colours, the tilt, where the great thing stands.
- *(Owner)* **One sheet of six landings goes to the owner before a place goes in.**
- What is seen is what is solid: the sim's ground and solids come from the same numbers as the picture, and the sim loads no three.js.
- Nothing is seen to appear or change as one flies near. No hitch on arrival. All memory is given back on leaving.
- High stays under 12 ms a frame (`gpuframe`); Low stays the cool one; a sim step costs what it does today.
- There is room to fight in, and today's objectives, guns, city and base fights work as before.

## 2. What is there already

The Breaking Shore (`src/gen/shore.js`, `src/render/shore/`) is a place of this kind, in play. It is the pattern to follow.

| Need | How the game does it today |
|---|---|
| A ground of its own | `planSurface` (`src/gen/terrain.js`) may give a plan its own `land(x, z)`; `createTerrain` then uses it in place of the biome's noise, with pads and a battlefield laid over it. |
| Solid things | Balls in the obstacle grid (`obstacleGrid.fix`, `src/sim/world.js`), laid once. The shore reads its hulls' balls off the shapes it draws. I found no boxes there, only balls. |
| Layout by seed | `planShore(seed)` lays out, `shoreFaults` finds what is wrong, a faulty layout is thrown away and drawn again (2.2 draws on average, 20 ms, 58 at most). |
| Objectives and guns | `planSites`, `planFieldSites` and `planConvoySites` ask the terrain for dry, level enough ground and lay a pad under each. The shore switches them off and has yards of its own. |
| Loading | `makeSector` (`src/main.js`) runs in steps behind the jump; `buildView` (`src/render/view.js`) is a generator and `buildShoreWorld` yields between its parts. **But the sim itself (`sectorSim`) is made in one step.** |
| Painted once | `createCubeBake` (`src/render/cubebake.js`), used by the spaces and by the drafts' `paintedSky`. |
| A space of its own | `ROGUE_SPACE` (`src/gen/scene.js`, `src/gen/roguespace.js`, `src/render/rogueview.js`, `roguesky.js`). Branch `rogue-world` (#775, not merged) makes the painted world under it grow as you come down. |
| Low | `uFine` at 0 in the shore's and the rogues' shaders. |

Limits of the arena: a planet's is 2000 to each side with its ceiling 900 up and haze from 450 to 1600; a space's is 1600.

Two things the shore does **not** solve, because it has neither: today's objectives on a land of its own, and today's ground guns lit and shaded on a ground with its own shader.

## 3. Parts to build first

Each is used by every place after it. They go in with the first place that needs them, never alone and unused.

1. **The regions**, `src/gen/places/regions.js`. From a planet's seed: which kind of region, whether the great place is here (one in three), and if not, which way it lies and what shows of it. Its draws come from a stream of their own, so the sky, sun and wind of a seed stay as they are. The same file serves spaces (colours, tilt, where the great thing stands).
2. **The ground as one sheet of heights**, `src/gen/places/heights.js`. The drafts' grounds are costly functions, and a game's ground is asked some 100,000 times as it loads and hundreds of times a step. So the land is worked out once on a grid, in squares filled as they are first asked for, and **both the sim and the picture read the grid**, across the same triangles. Then they cannot differ. The grid's fineness is the first thing to measure: 8 apart over the arena is 251,000 heights. It uses the game's own noise (`src/core/noise.js`), not the drafts' `hash`, which rests on `Math.sin` and need not give the same on every machine.
3. **Built things as a plain list**, `src/gen/places/parts.js`: boxes, tubes and balls, with place, turn and paint. The draft's `builder()` (`src/render/places/kit.js`) is changed to draw such a list, and the sim reads its balls off the same list. Cloth, cables and thin masts are marked as not solid, as on the shore.
4. **The picture's kit**, moved from `drafts/` to `src/render/places/`: `kit.js`, `shapes.js`, `stage.js`. Changed on the way: every bake and sun picture is a step that yields; everything has a `dispose`; `uFine` for Low.
5. **The light on what the game puts there**, in `src/render/places/light.js`: ships, guns, tanks and walkers take the place's sun and sky colours, and throw a shadow on its ground. `world.shade` (`src/render/groundshade.js`) is where today's ground does this; how well it goes on a draft's shader is not known.
6. **One way to draw gas.** `gasWalk` (`kit.js`) walks a picture made beforehand; `cloudpass.js` walks the cloud itself and draws all solids a second time. Both lay a half-size picture over the frame. Keep `gasWalk`, and move the cloud sea to it when that place is built.
7. **The checks**, `tests/places.test.js`: over 200 seeds, the start is clear; no layout blocks a fight; every kind of mission finds its sites; no ball stands out past what is drawn by more than the shore's test allows; the great place comes in 28 to 38 of a hundred landings.

When a place goes in, its draft file and its row in the `richer` shot go out.

## 4. The first planet: the lava country *(Proposal)*

Chosen because it is among the best liked, its heights are already one function, and its light comes mostly from the ground, which hides small faults. Three builders' steps, then the owner, then one more.

**Regions:** the caldera with the foundry hung over its lake (the great place); rivers of lava between plains of crust; cliffs and stairs of basalt columns; a field of small cones and vents. Elsewhere the volcano's smoke and glow stand on the horizon, on the side where the caldera lies.
**What varies in the great place:** the lake's outline and size, the foundry's size, number of chains and furnaces, the side you come in from, where the lava falls.

| Step | What | Measured after it |
|---|---|---|
| L1, the land in the sim | `regions.js`, `heights.js`, `src/gen/places/lava.js`: four regions as heights, behind a debug key, drawn by today's ground. Missions laid on it. | `tests/places.test.js`; the sim's loading and a step (`stepcost`, `groundwarperf`); mission sites over 200 seeds, each kind |
| L2, its picture | The kit moved; sky, ground, columns and lake by seed from L1's grid, in steps; the horizon's smoke; Low; `dispose`. | `gpuframe` High and Low with a full wave; `jumpframes --descent lava`; memory after ten landings against one |
| L3, the foundry, and what stands on the land | `parts.js`; the foundry's solids; `light.js`; guns, convoys, the walker and a battle on the new land. **Then the sheet of six landings goes to the owner.** | `modelcheck`; `groundlit`; flights through and round the foundry; `surfacefight --biomes lava,desert`, new beside old |
| L4, into play | After the owner's yes: every lava landing uses it. Today's lava shape, and what only it used, is deleted, and the draft with it. | The whole suite; `tests/curve.test.js`; `planetload` old against new; a `heat` run |

If L1 shows that a mission does not fit a region, the region is made flatter there. The mission is not changed.

On a battlefield the strip (1500 long, 260 to each side) is laid over the land. The great place then stands beside it or past its end, never under it.

## 5. The first space: the nebula

Chosen because it is among the best liked, measured (2.2 to 2.8 ms for the whole picture), and has no world in its picture that must also be one you can land on.

**What varies:** two or three pairs of colours, the number of pillars and where they stand, the lane between them, the lighthouse's place and height, where the lightning is. In two sectors of three there is no lighthouse, but its beam crosses the sky from afar.

| Step | What | Measured after it |
|---|---|---|
| N1, the layout | `src/gen/places/nebula.js`: pillars, lane, lighthouse, by seed; its solids. *(Proposal)* Gas is not solid, and does not hide you: see question 3. | Layouts over 200 seeds: a clear lane, room for capital ships and bosses, a planet to land on still in reach |
| N2, its picture | Sky, gas and lighthouse drawn from N1; the gas's picture made in steps; Low without the walk (the gas painted into the sky). **Then the sheet of six sectors goes to the owner.** | `gpuframe` High and Low, a full wave, inside the gas and out; `jumpframes`; how well foes are seen against the gas; memory |
| N3, into play | After the yes. Today's nebula backdrop goes, if nothing else uses it. | The whole suite; `tests/curve.test.js`; `spacewhose`; a `heat` run |

The risk here is being seen: foes in front of bright, busy gas. N2 measures it with pictures at fighting distance, and the gas is made calmer behind the lane if they are lost.

**Built (nebula-look), N1 and N2.** `src/gen/places/nebula.js` lays a nebula out by its seed: a lane from where you come in to the edge, and the gas in one of six stands, each with one great thing to name it by (a canyon 30, a giant 60, an arch 0, a lake in a ring 300, a stair 450, a fallen one 150; the numbers are seeds for `starwake.nebula(seed)`). Three pairs of colours: violet, rose, orange. The lighthouse stands in about one sector of three, and elsewhere its beam is seen from afar. Solid are the lighthouse and the buoys; the gas is not, and hides nobody.

- **The gas** (`src/render/places/nebulagas.js`) is shaped and lit once into two volumes, in steps of the jump, then walked 960 wide each frame (fewer steps and narrower on Low) and laid over the frame. So Low walks it too, and nothing is painted into the sky instead. The volumes take about 63 MB (by reckoning, not measured).
- **Foes** (`CLOSE=seen` of the `nebula-place` shots, read by `tests/tools/seenfoes.py`; against today's nebula, two measures at each place): behind a fight, 700 to 3800 away, the gas keeps its hue and is held under a ship's brightness, its crowns and edges left alone; the orange more than the others. Before rose and orange a navy raider also takes a cool light along its edge from 200 on, in full at 330 (`edge`, `src/render/raiderlook.js`), inside its own shape. At 300 and 500 the Hegemony's amber then reads 41 and 40 before rose (today 43 and 36), and 39 and 31 before orange (today 45 and 39), which is the weakest pair of the three. The Bloom's read as well as today or better.
- **Frames** on High at 1728x1000 and ratio 2, with `--passes`: canyon 7.6 ms, arch 8.0, a fight of seventeen in the canyon 7.7; today's nebula 7.8 in the same run.
- **A lost context:** the two volumes, their noise and the sky come back by themselves; the same picture before and after in the canyon and under the arch.
- **The jump's steps:** none of the gas's own passes 10 ms. The one long step on a first visit (28 to 52 ms, and 159 in one run) is the rocks' stones and their shader (`asteroids.js`); today's nebula has it too, and a second visit has none.

Not yet: N3. A nebula sector is still today's until it is switched on.

## 6. The twenty, one line each

"ms" is the whole draft picture at its best, as noted when it was drawn; none was taken again for this plan. It has no wave of ships, shots or display in it, and may move with what else the machine was doing. For scale, the shore in a full fight is 5.5 to 6.3 ms, and the rogues' space 5.5 to 6.1. Work: *small* about 2 builders' steps, *middle* 3 or 4, *large* 5 or more, once the shared parts stand.

| Place | Cost | Main risk | Work |
|---|---|---|---|
| 1 Asteroid belt | not measured; 3.36 M triangles | Too many triangles; the halves' tunnels need true solids | middle |
| 2 Ringed planet | not measured; 1.81 M triangles | The ring as a floor: solid or not; the painted planet is also the one you land on | middle |
| 3 By the star | 1.3 to 1.4 ms | The mirrors' solids; today's heat near the star must still read | small |
| 4 Nebula | 2.2 to 2.8 ms | Foes lost against the gas | middle |
| 5 Wrecks | 3.2 to 3.7 ms | One great wreck to fly through: its solids (the rogues' hulls show how) | middle |
| 6 Desert | not measured; 1.19 M triangles | Arches and cliffs: heights cannot hang over, so these are balls | middle |
| 7 Ice | not measured | The crevasse is narrow and steep; missions beside it | middle |
| 8 Ocean | 2.1 to 2.3 ms | Moving waves are not the sim's flat water; little dry ground for missions | middle |
| 9 Lava | not measured; 1.3 M triangles | The foundry hangs over the lake: many solids in the middle of the fight | middle |
| 10 Forest | 2.6 to 2.8 ms | Trees everywhere: solid, and they hide foes | large |
| 11 Rocky | 4.45 ms | Dear: trim it first | middle |
| 12 City | not measured | Today's city plan, districts, rails and traffic must all stay | large |
| 13 Bloom world | not measured | Living ground's own guns and growth; spires close together | middle |
| 14 Moon, new | not measured | A new kind of planet: route cards, missions, no air or weather | large |
| 15 Black hole, new | 1.45 ms | A new kind of space; does it pull? The torn station is weak close up | middle |
| 16 Comet, new | 4.0 ms | Dear; shells of ice as solids | middle |
| 17 Twin worlds, new | 7 ms | Too dear: cut by half before anything else; two worlds to land on | large |
| 18 Twilight, new | not measured | Three kinds of ground in one; the storm and trees need redrawing | large |
| 19 Sea of cloud, new | not measured; about 2.9 M triangles | Draws its solids twice; what happens under the cloud | large |
| 20 Mirror flats, new | not measured | The mirror picture must show ships too, which draws them twice | middle |

Any place not measured gets a `gpuframe` scene before its first step begins.

## 7. Order of work

1. The lava country, L1 to L3, with the shared parts; the sheet to the owner; L4.
2. The nebula, N1 and N2; the sheet; N3. It may run beside L3, for it shares only the kit that L2 has moved.
3. Then by the owner's order. Places that replace one in the game come before new kinds, which also need route cards, missions, words and a place in the run.

## 8. Questions for the owner

1. Which two go in first? Proposed: lava and the nebula.
2. On a landing without the great place, is seeing its smoke or light far off enough, or should you be able to fly there?
3. Should a cloud of gas hide you from foes, and them from you, or is it only to look at? Proposed: only to look at, at first.
4. Do the special defences (the moon's launch rail, the foundry's slag, the desert's burning jets) come with each place, or after it? Proposed: after.
5. Should the old look of a planet go once its new one is in? Proposed: yes.

## 9. Not found out

- How long the height grid takes to fill. If one step of the sim's making grows past what a jump hides, `sectorSim` must be made in steps too, which is a change of its own.
- The cost of the eleven places marked not measured, and of any place on Low.
- How long any draft takes to build, and how much memory it holds.
- Whether today's guns look right on these grounds (part 5 of section 3).
- How today's landmarks, props, overlays, animals and weather sit on a new land. Each place says which it keeps; until then only the missions and guns are promised.
- How attacks on your base and the two-place fights would be touched. They have a land of their own, so no change is expected; not checked.
- Whether the built game has a limit on its size that twenty places would meet. None was found in a short search.
