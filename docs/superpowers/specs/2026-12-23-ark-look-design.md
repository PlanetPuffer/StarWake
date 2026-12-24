# A new look for the Hive-ark: the three prows

Designed 2026-12-23. **The owner chose C of three shapes the same day.** Design only: nothing in the game changes in this PR.
Builds on `2026-12-07-hive-ark-design.md` (the ship, its raid, its maw) and `2026-12-23-capital-tab-design.md` (what its
improvements show). Picture: `docs/mockups/ark-look/c.jpg`; how it was made is in §9.
Marks: *(Owner)* said by the owner; *(Ruling)* a detail settled here. "Measured" means the ship's hull and part places put into
the real sim, and its look into the real game, by the mock build beside the picture.

*(Owner)* "can we update the design on the bloom capital? It looks like a blob not gonna lie". Of the three: **"I like C"**.
Not chosen, kept as one small picture each: A, the split warship (`not-chosen-a.jpg`); B, the spearhead (`not-chosen-b.jpg`).

# 1. The ship

Three wrecks of three wars, bound into one by the hull that would not stop mending itself.

- **Three long warship hulls**, one above and two below, their prows splayed like a claw. Each is its own ship: the upper keeps
  its bridge, dead guns and stripe; the starboard one is darker with a broad stripe; the port one has lost its prow, and its
  frames stand out of the break. Flat grey-green plates, a few missing.
- **The growth**: one great waist of overlapping violet-grey plates between them, narrow behind the mouth and widest amidships.
  It laps over the hulls it holds and clamps each one three times round. Built like hull plate, not meat: straight edges, rows, no
  pores, no tendrils, nothing that breathes.
- **The maw**, deep between the prows, 100 units further aft than today: an old hangar's ring with grown plates round it and a
  three-bladed iris before the light. Bone struts tie it to the prows, with sky between them.
- **Colour**: old hull grey, violet-grey, two dull red stripes, a few warm windows. Aqua light marks only what works: sacs,
  glands, knots, engines, maw, and short seams along the waist.

It is 880 long (today 900) and reaches 209 from its axis, so the veil, the map and the other capitals' scale stay as they are. Its
prow tips and nozzles stand about 35 out of the veil's ends, as today's lips do by 30.

# 2. What each part looks like, and where it is

The parts keep their number, kind, size, hull, section and job. Told apart by shape first, light second:

| Part | Look | Where |
|---|---|---|
| Sac (8) | A caged pod in a dark square bay, lapped by grown plates | Four down the outer flank of each lower hull |
| Spitter (12) | A gun on a dark drum between two armour cheeks, no light | Six high on the upper hull, six low on the lower two |
| Veil gland (6) | A bright bead held up by tall bone claws | Two fore and two aft on the upper hull, two on the waist |
| Nerve knot (3) | A lit six-sided pit, cables running out all round | The upper hull's back fore and aft; the waist's belly |
| Bladder (3) | An engine: a grate over the fire, in a heavy nozzle | One at each hull's stern |

**How far they move** from today's places (each part against its own old place):

| Part | Moves | Faces |
|---|---|---|
| Sacs | 34 to 38 | the same way |
| Nerve knots | 59 to 72 | within 7° |
| Spitters | 77 to 105 | within 12° |
| Glands | 35 to 101 | within 38° |
| Bladders | 108 to 122 | the same way |
| Maw and heart | 100 aft | the same way |

# 3. What binds, and what was found

No band moves. Every figure below is today's ship against the new one.

| | Today | New |
|---|---|---|
| Seconds to cripple, sector 8: stock / half / maxed (middle of 9) | 107 / 58 / 49 | 110 / 59 / 51 |
| Damage its spitters land on you in that time | 250 / 211 / 203 | 242 / 234 / 187 |
| Difficulty model: attrition, Compact / Hegemony (at least 0.9) | 0.910 / 0.918 | the same (it counts parts, not places) |
| Finisher, eight ships, stock and maxed: out ahead of the blasts | 80 of 80 | 80 of 80 |
| Finisher, seconds: Wayfarer / Ironclad, stock | 19 / 32 | 21 / 37 |
| Spitters' shots its own hull blocks | 10% | 0% |
| Places near it no spitter can hit | 14% | 25% |

- **The spitters had to move once.** Set on the hulls' backs they landed twice the damage on a stock ship (507 against 250).
  High on one flank and low on the other, turn about, as today, they do not (a half-upgraded ship takes a tenth more, a maxed one a tenth less). The build keeps these places (`gen/hiveplan.js`).
- **The finisher's breath moves with the maw** (`BREATH.lips` from -435 to -335), so it starts at the mouth, not in empty space
  between the prows. The way in is as wide as today's (34 clear), with nothing in it: the prows stand 90 or more off the
  line. Ships line up from further out, so runs take a second or two longer. The heavy ones may need a second pass, as the Ironclad does today;
  stock, the Shepherd now does too.
- **It has more blind places**: a quarter of the space near it against a seventh, four fifths of it past its ends, the rest right under it. The raid's times and damage hold all the
  same; the build may lean the end spitters fore and aft if a player can sit there unhurt.
- **Landing**: a Bloom pilot flies in, is taken in, repaired and thrown out as today (`hivehome` passes unchanged).
- **Friends and enemies between the hulls**: flown round it and in and out between the prows (14 raids and 14 home defences of
  two minutes each), no raider and no wingman was held at one spot for 4 seconds. One scavenger was, for 5.2 (today's longest is 3.3).
  Ships touch the hull a little more: 0.16% of the time at worst, against 0.03%.
- **The iris opens** *(Ruling)*: its three blades fold back into the ring when the heart is laid bare, and for a friend of
  the ship that comes within the landing range. Closed, they would hide the heart you must shoot. They hold nothing and
  collide with nothing, so the sim does not know them.

# 4. What it collides as

52 simple solids in place of 9: each hull is boxes, two crossed ones a length because its corners are cut; the waist is
drums; the lips are the same ring, 2 wider, with a second ring behind it as the throat's wall (without it ships slipped in
behind the lips and stuck there). Every solid names the hull it belongs to (§6).

Shots that hit the ship stop within 8 units of what is drawn 60% of the time, today 85%; the usual gap is
5.6 units, today 2.1. A blob fits its drums better than three cut hulls fit boxes. **The build aims for 75% within 8**
*(Ruling)*: more boxes on the prows and round the claws, up to 80 solids. Not tried yet: if 75% cannot be had, the build says what it reached.

# 5. Hurt, and improved

- **A dead section** goes dark across all three hulls, as today, its broken parts burning where they stood. The seams and the
  sacs' light go out with it, so a dead middle shows as a black band between two lit ends.
- **The Capital tab's improvements** (its own spec has what they do) each add plain pieces, merged into the hull, with no
  solids and no draws:
  - **Sacs**: a second row of smaller bays on the upper hull.
  - **Bladders**: a fourth engine at the waist's tail.
  - **Gut**: more seams of light along the waist, and longer claws round the mouth (that spec says "lights along its back, feelers round its mouth"; *(Ruling)*: this is how
    they look on this ship).

# 6. How it dies

Today the wreck is cut into six slices along its length. **The three prows come apart as the three ships they were**, and the growth
that held them drifts between, its mouth dark. After the same five seconds of blasts:

- Each hull goes off its own way (up, out to starboard, out to port), turning slowly, at the speeds and for the time wrecks have now.
- The pieces are the ship's four hulls: solids are grouped by the hull they name, not by the nearest cut. Four pieces, not six, so it
  costs less than today.
- The clamps go with the hull they hold, the struts with the maw.
- The other two capitals still break as they do.

# 7. Cost

| | Today | New |
|---|---|---|
| Milliseconds a frame, High / Low: beside it | 7.3 / 2.7 | 6.4 / 2.1 |
| … the whole ship in view | 6.3 / 1.8 | 6.0 / 1.6 |
| … at its maw | 5.9 / 1.7 | 5.6 / 1.5 |
| … a Bloom pilot's own | 5.8 / 1.7 | 5.5 / 1.4 |
| Draws, High, the same four scenes | 132, 174, 125, 74 | 105, 152, 130, 72 |
| Triangles in the hull (High) | 76,590 | 56,284 |

The times are the best of three runs on a machine that was busy with other builds, so read them as "no dearer", not as a gain. At
the maw it draws five more things than today. The sim's time tests for capitals pass with 52 solids. Limit for the build: no more
milliseconds than today in any scene, measured on a quiet machine.

# 8. The build: one PR

Full tier (it moves what a raid was tuned on). The improvements' looks (§5) are built by the Capital tab's own PR 4
(`render/capitallook.js`), whose spec says to show them; the pieces are listed under Built. The files named below from the mock (`plan.js`, `parts.js`, `kit.js`, `fittings.js`, `ark.js`, `look.js`) went with the build.

- `src/gen/hiveplan.js`: the solids, part places, maw, heart, bays, nozzles and colours (`plan.js` in the mockup has every field that
  changes). `src/sim/finisher.js`: the breath's place, read from the plan.
- `src/gen/hiveparts.js`: the five parts' new shapes, from `parts.js`.
- `src/render/hiveark.js`: the hull, from `kit.js`, `fittings.js` and `ark.js`; the grown plates' grain, from `look.js`; the iris, which
  the mockup only draws shut. **Kept**: `grown()` (the parts a Bloom pilot's own ark wears), `createBreath` and the exports
  `capital.js` and `capitallife.js` call.
- **Deleted**: the flesh, lips, teeth, cords, sockets, creepers, thorns, veins, tendrils and breathing in `hiveark.js`, with the wet
  mouth its material paints at the old maw's place; all of `hivewreck.js` but `hash` and `painted`; the branches for them in
  `capital.js`; the plan's flesh colours. The old hull's window rows go too: the new ship's few windows are drawn in its hull, so its
  entry in `capitallife.js` is emptied. `flesh.js` stays: the Bloom's creatures use it.
- The break-up into hulls (§6): `src/sim/capitalbreak.js`, and `buildSectionMesh` in `capital.js`.

**Tests.** Twenty test files (the capitals, the raid, the finisher, the home ark, the scavengers) were run on the new places and pass, once one shot is moved with the maw (below). `tests/hivelook.test.js` is rewritten for the new hull: drawn against solids (the share within 8 the build reaches, 60% at least), parts within their size, spitters'
muzzles and mounts kept, 34 clear down the maw, nothing past 210 of its axis. New: every solid names a hull and the wreck is exactly those
four; its own hull blocks no more of its spitters' shots than today's; no ship held against the hull for 6 seconds in ten flights through the
gaps. One test in `tests/hiveark.test.js` fires from a fixed place in front of the old maw; it takes the place from the plan.
All bands stay as they are. Run before the PR: `raid`, `finisher`, `picks`, `gpuframe`, `npm run shot -- hive-ark ark-home raid-finisher`.

**Version**: minor (a new look and wreck; saves are untouched).

# Built

One PR (`ark-look-build`). The ship is `gen/hivehull.js` (the four hulls, shared by what is solid and what is drawn),
`gen/hiveplan.js`, `render/hivekit.js`, `hivefittings.js`, `hiveship.js` and `hiveark.js`; its parts are in `gen/hiveparts.js`.

**Against the targets.**
- **Fit (§4):** 71 solids, about 65% of shots within 8 units at High and about 60% at Low. The 75% aimed for was not reached.
- **Raid**, seconds to cripple at sector 8, middle of 3, today to built: stock 107 to 114, half 59 to 62, maxed 49 to 53,
  missiles 48 to 45, scatter gun 65 to 74. `tests/curve.test.js` holds the bands.
- **Finisher:** every ship and loadout out ahead (8 of 8 each). It takes longer (Wayfarer stock 19 to 21 s, Ironclad stock
  32 to 37 s) and the breath lands more on the scripted pilot, who never dodges (Wayfarer stock 64 to 82, at sector 15
  114 to 190, maxed 18 to 38).
- **Frames**, best of 3, High / Low ms, today to built: beside it 9.2 / 2.1 to 8.6 / 1.5, the whole ship 9.9 / 2.3 to
  9.5 / 1.8, at its maw 9.5 / 2.0 to 7.0 / 1.6, a Bloom pilot's own 7.3 / 1.5 to 7.1 / 1.2. Draws at High 132 to 105,
  174 to 155, 125 to 119, 74 to 72. The machine was shared with other builds.

**What the build added to the design** (rulings):
- While you are in its maw (or gliding in), your wing keeps its places round a point 220 out of it (`sim/wing.js`): between
  the prows there is no room, and a Bloom pilot's creatures flew into them.
- A bladder's outer hoop is painted the parts' accent, as every breakable part wears the parts' paint.
- When it breaks up, the middle goes dark with the rest.

**For the Capital tab's improvements (§5)**, the pieces the design pictures used, from `render/hivefittings.js`:
sacs, `sacBay(k, [±52, 104, ±90], ±1, { size: 15, deep: 7 })` with a lit ball of radius 7 at x ±58; bladders,
`nozzle(k, [0, 0, 360], 22, 44)` with a lit disc of radius 20 at z 354; gut, `maw`'s claw length 1.5 in place of 1.25
and more seams along the waist (`hiveship.js`'s `dash`, share 0.6, at u 0.13, 0.87, 0.38 and 0.62).

**Not checked:** the motion and feel (the iris, landing, flying between the prows, the break-up in play); blind places
round the hull were not counted again.

# 9. How the pictures were made

The design pictures (`docs/mockups/ark-look/*.jpg`) were made with a mock of the game's modules, deleted once the build
carried it into them. The raid, finisher and frame figures here are the mock's; the build's own are under Built.

A fresh reader, shown the final pictures without words, read "two old warships clamped round a giant armoured shellfish", the front
with about 90% certainty, "stately and grim, not funny", and could tell old from grown. It found the side view crowded, the port
prow's torn frames "stuck on", and glands and knots a little alike: the build should part those two further (the gland's claws taller,
the knot flatter).

# 10. Settled with the owner

1. **The three hulls have no names, only hints**: each its own tone and stripe, so the story can still say whose they were.
2. **No flicker when it breaks up**: the middle goes dark with the rest.
