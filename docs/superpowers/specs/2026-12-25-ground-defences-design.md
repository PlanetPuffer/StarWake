# Ground defences redrawn

The owner, of the drawings (`docs/mockups/ground-look`, branch `ground-look`): "I love these." Looks only: health,
damage, ranges, rates, warnings' timing and what each does stay as they were.

## What each is

Each is one kit model (`src/gen/shipkit/ground.js`), one draw. Sizes and hit spheres are unchanged; triangles are of
the whole model.

| Defence | Drawn as | Moves and warns | Triangles |
|---|---|---|---|
| Flak, twin | two long barrels in an armoured house behind a blast wall | turns and lifts after you, kicks | 1186 |
| Flak, quad | four barrels on an open field carriage with legs | as the twin | 1128 |
| Missile battery | three tubes on two arms over a turntable | lids open one after another and glow before a salvo; a small steady light at rest | 1260 |
| Beam tower | a latticed mast and a lens held in three claws on a squared breech | five plates light up the mast as it charges, then the lens burns | 1150 |
| Mine mortar | a fat ringed tube in a walled pit | lays itself after you, kicks, its mouth flashes as a mine leaves | 1142 |
| Point defence | a five-barrelled gun on three legs, a search panel behind it | turns and lifts; its eye brightens | 589 |
| Radar | a dish on a mast over a cabin | the dish turns | 676 |
| Shield generator, pylons | coils and a lit core between armoured claws | the core goes round; dark once destroyed | 1122 |
| Shield generator, bowl | the same, low in a bowl | as above | 1044 |

## Changed from the drawings for the game

- **Colours** are by who holds the planet (`DEFENCE_PAINTS`: the Hegemony, the Compact, or no one). A gun riding a
  convoy wears its vehicle's paint, with no poured concrete.
- **Light:** every painted part gives off the same floor of light as before (`GROUND_FLOOR`), so it reads from its
  shaded side on dark ground.
- **Missile battery** shows a modest steady light at rest.
- **Beam tower's head** is a squared breech with side vanes, a ringed stem and an open three-clawed lens, so it no
  longer looks like a helmet from the front.
- **Mortar** tube stands at a fixed angle: the game aims it by turning only.
- **Battery** tubes follow the game's aim, which stops at 60 degrees.
- **Hit shapes:** spheres of the same size; every body lies inside, thin barrel tips may stand outside. Each model
  stands on its own footing, so a centre sits up to half a unit higher or lower than it did (the pylon generator;
  about 0.1 for the rest), where the old designs varied with their random mast heights.

## Built

**Guns and generators** (the first PR).

- Ported to the kit: `shipkit/ground.js`, `shipkit/groundparts.js`, painted and lit by `render/groundlook.js`.
- The mortar has a real mount: its tube lays itself round after you while you are in reach, and the mine leaves its
  mouth. When it lobs and where the mine comes to rest are unchanged. Its tests no longer say it never turns.
- Frame cost on a full site (High / Low): 6.3 / 1.7 ms before, 6.3 / 1.6 ms after; draw calls 190 / 178 before,
  152 / 140 after.
- Readability (`tests/tools/groundlit.mjs`): every paint meets the targets on every ground.
- The `radar` shot scenario fails on main as well (it finds no radar to stand beside), so the radar was looked at
  with the new `defences` scenario.

**Convoys, their road and rail** (the owner: "Yes build the convoy with the changes").

- Four vehicles in the kit (`shipkit/convoy.js`), stood, painted and lit as the defences are: a truck with crates or two
  round tanks, a wagon with crates or three. Their size, hit area, deck, speed and pay are what they were, pinned by a
  test, and each is drawn inside what a shot meets.
- They wear `DEFENCE_PAINTS`, by who holds the ground; the convoys' own paints are gone. Accents are thin marks (a bar on
  a lid, a belt on a tank, the latches), never lit, so the Hegemony's orange is not a warning's.
- Their loads give off more light than a defence's plates, so they stay pale from the shaded side; in a city, whose
  streets are as grey as their steel, more still, and their hulls too (`palettes.js` CONVOY_LIGHT).
- The road is pale steel plates between dark kerbs; the rail is one thick rail in clamps, which the wagons' shoes clasp.
- **The break by a bridge was in the game:** each edge of the road took the ground's own height under it, so an edge fell
  into the gap, or up a cliff, beside a middle that stood on the bridge (up to 94 units on one desert road). The road is
  now one cross-section run along the line its vehicles drive, leaning at most as they do, and a bridge is one beam from
  bank to bank. The ground is drawn a little lower round a road (at most 4 units), as its coarse mesh came up through
  the plates; what a ship crashes on is unchanged.
- The flak gun rides where it did, on the middle of the last vehicle's load: moving it would move its aim and its hit
  area.
