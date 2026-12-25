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

**Buildings** (the second PR). The fuel drums, silo, signal mast, blast wall and bunker.

| Building | Triangles (old shapes about 100) | Fitted to its hit spheres (x, y, z) |
|---|---|---|
| Fuel drums | 548 | 1.10, 1.005, 1.10 |
| Silo | 784 | 1, 1.002, 1 |
| Signal mast | 354 | 0.93, 1, 0.93 |
| Blast wall | 426 | 1.012, 1.08, 0.96 |
| Bunker | 284 | 1.028, 1.003, 1.149 |

- Hit spheres are unchanged; the drawings were fitted to them (the existing test holds both ways, at its old limits).
- Changed from the drawings for that fit: the silo's body is broader and its head house a little taller, the wall's
  slabs thicker at the top and its foot a little narrower, the bunker's vent shorter.
- The mast's legs are heavier and its top lamp bigger than drawn, so it can still be made out far off.
- Painted by the kit's ship material in the holder's colours; fuel is rust red and cream whoever holds it. A site's
  buildings are still one draw. Nests keep their shapes (the Bloom's are redrawn separately).
- Frame cost on a full site (High / Low): 6.2 / 1.7 ms before and after; draw calls 152 / 140 both.

**Convoys, their road and rail** (the third PR; the owner: "Yes build the convoy with the changes").

- Four vehicles in the kit (`shipkit/convoy.js`), stood, painted and lit as the defences are: a truck with crates or two
  round tanks, a wagon with crates or three. Their size, hit area, deck, speed and pay are what they were, pinned by a
  test, and each is drawn inside what a shot meets.
- They wear `DEFENCE_PAINTS`, by who holds the ground; the convoys' own paints are gone. Accents are thin marks (a bar on
  a lid, a belt on a tank, the latches), never lit, so the Hegemony's orange is not a warning's.
- Their loads give off more light than a defence's plates, so they stay pale from the shaded side; in a city, whose
  streets are as grey as their steel, more still, and their hulls too (`palettes.js` CONVOY_LIGHT).
- The road is pale steel plates between dark kerbs; the rail is one thick rail in clamps, as big as the wagons' shoes
  that clasp it (a city's stand bigger, and so does its rail).
- **The break by a bridge was in the game:** each edge of the road took the ground's own height under it, so an edge fell
  into the gap, or up a cliff, beside a middle that stood on the bridge (up to 94 units on one desert road). The road is
  now one cross-section run along the line its vehicles drive, leaning at most as they do, and a bridge is one beam from
  bank to bank. The ground is drawn a little lower round a road (at most 4 units), as its coarse mesh came up through
  the plates; what a ship crashes on is unchanged.
- The flak gun rides where it did, on the middle of the last vehicle's load: moving it would move its aim and its hit
  area.

**The Bloom's creatures** (the fourth PR).

- Ported to the kit: `shipkit/bloomground.js` over `shipkit/growparts.js`, stood, painted and lit as the defences are, in
  the Bloom's own paint whoever holds the ground. The spore pod and bone spire are drawn with them, so a nest matches.
  The kit's moving parts can now swell (`motion.js`, a pose's `size`).
- The owner's three fixes. The egg sac's light burns over three times a hive's and its leaves stand further open. The
  claws that lay on the ground as thin pale lines now arch up in knuckled, sinewed limbs that drive their tips in. Hit
  shapes: a pod is two spheres and a spire a set fitted to its spine, spurs, claws and ribs (the old test holds both
  ways, at its old limits); a spitter's middle is at its neck, so the sphere you hit covers its raised head. The other
  creatures already stood inside the sphere they are hit by (a test now says so).
- Changed from the drawings besides: the spire's claw tips rest on the ground instead of dipping under it, and a few
  joints were closed where the drawing check (`tests/tools/modelcheck.mjs`) found pieces standing free.
- Measured: `tests/tools/siteclear.mjs` (alien, rocky, ice, desert) gives the same figures as main, target for target.
  `tests/tools/groundlanded.mjs`: the spitters and nests of your own ground take 10.1 a second off a Compact attacker and
  9.4 off a Hegemony one (10.8 and 9.6 before), and draw 0.84 ships' worth off you (0.89); the model's constants (10, 8.9,
  0.9) stand. A nest is 7 to 9 draw calls (one for each creature and structure), and the whole frame looking at one 83
  to 90 (112 to 118 before). `npm run gpuframe` alien and convoy scenes: High 6.3 and 5.9 ms before and after, Low 1.5.
- So that a swelling creature stays where a shot can meet it (97% of it, tested), a hive and a sac swell less than
  drawn: a broad hive mostly in its light. A spitter's foot stands higher than before, and a laden crawler's rider roots
  in its first egg.
- A brood's violet, green and wine are gone: its crawlers wear the Bloom's flesh, as drawn. What their paint still says
  is that they are flesh (ichor, flesh wreckage) and their radar mark's colour, the one the other ground creatures show.
