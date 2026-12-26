# New shapes for the Meridian and the Bastion

Designed 2026-12-24. Design only: nothing in the game changes in this PR. Builds on `2026-11-26-capital-ships-design.md`,
`2026-12-21-living-capitals-design.md` and `2026-12-23-capital-tab-design.md`. Pictures and film: `docs/mockups/capital-look/`.
Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here.

*(Owner)* "For the details on the capital ships of hegemony and compact, it doesn't look as good as the bloom one (since it's
designed later). Can we improve on it?" And then: **"The shapes are very... basic? Like it's a cylinder with rings, and blocks
on blocks if you know what I mean."**

So the outline is the fault, and better plating on today's outline was dropped. Every shape was first judged as a plain black
outline (`outlines.jpg`); one that could be called "a cylinder with something" or "blocks" was thrown away.

# Decided *(Owner, 2026-12-24)*

**The Meridian becomes the Talon and the Bastion the Axe**, the Axe with slimmer, sharper blades (no longer: see the next section): from the
side its prow as drawn reads a little like a fish's tail. "Ensure that with the new design the previous functionalities aren't lost." That is a rule of this
build, and what it covers is listed under **What must not be lost**. The Lyre and the Anvil are not built.

Three times a reviewer was shown unnamed pictures and told nothing (they were AI agents, not players). The last,
before the final touches, put the Talon first of five, the Axe second, the Lyre third, the Anvil fourth and the Hive-ark last,
and chose the Talon and the Axe of each pair.

# The Hegemony ship's new front *(Owner, 2026-12-25)*

*(Owner)* "For the bastion, while I like the Axe, can we tweak it so it's not two gigantic axes on the front? Very weird to have
in space." So the twin blades go, and with them the slimmer blades asked for before. The rest of the ship stays: the sloped
armour rising to a castle, the furnace cleft under its claws, the deep keel. Nothing on the bow may read as a hand weapon.

Three fronts are drawn on the same hull, for the owner to choose one (`docs/mockups/capital-look/final/`,
`fronts-side-by-side.jpg` first). *(Proposal)* **A.**

| | What it is | For | Against |
|---|---|---|---|
| **A. Stepped** (`axe-glacis`) | The castle's slopes brought down to the bow in three broad steps, a battery on each, over a deep chin that runs back into the keel | The heaviest, and most plainly one ship with the castle behind it. Its guns stand in the open | Blunt: from far off it says fortress sooner than speed |
| **B. Ram** (`axe-ram`) | Shells of plate, each lapping the next, closed by one bolted forging from the deck to the foot of the keel | The hardest edge seen from the side | Nearest to a weapon, and to the front the owner has just turned down |
| **C. Split** (`axe-gate`) | Two short thick forks close together, a launch channel with rails between them | Keeps a gap forward for an upgrade | From the front a little like two hulls side by side; nearest to what was passed over |

What the ship gained with them, whichever is chosen:

- **It is drawn by the game's own warship renderer** (`src/render/warship.js`), so its worn metal is the bosses'. Orange is one
  band forward, one aft, the stacks' rims, the engines and the guns' roofs.
- **Size, at the same 900 long.** *(Owner)* "Should we also scale the capital ships bigger, now that we've increased a lot of the sizes
  of the boss warships?" *(Ruling)* The length stays: battles hold the two capitals about 900 apart in an arena of 1,600. In place of
  length it has bulk: 389 across (the sketch was 330) and 510 high to the masthead (426). Armoured shelves over the bays and quarters round the engines
  make the beam. Handrails, tubs of tiny guns, ports and fine plating, one size all over, say how big it is.
- **All nine main batteries lift to 75 degrees** (`axe-guns-raised.jpg`), each on a deep mount with slots in its roof for the barrels. The
  drawing check swings each about 90 degrees either way and from 11 below level to 75 up: none touches the hull or another. A full turn is not checked.
- **The furnace's five columns have the room they need:** 12.3 at the least, for 12 (`final/clear.mjs`; the sketch had 7).

What moves: the two batteries that stood on the blades stand on the new front; the forward fire control is on its deck (on C at the back
of the channel); the forward upper pair of small guns moves 19 to 36 world units,
and the other batteries and small guns by 20 or so at most. Bays, engines, coolant, forge and keel stay.
With A or B the gap between the blades is gone, which **What must be built and measured again** had set aside for one more upgrade: the
broad lower step of A, or the forward deck of B, takes its place.

Cost, as in **Cost** below, five rounds (`final/cost.mjs`): 6.5 to 6.6 ms at best against 6.6 for the sketch, 6.5 for the Dreadnought
and 5.9 for today's Bastion, at 88k triangles of its own, where the sketch had 43k and the Dreadnought has 71k.

## More orange on it

*(Owner, of Hegemony ships)* "more orange than brown". The first drawings of the new front had gone nearly all grey. `axe-warm` is front A with two
more places painted: a band round the castle's second deck, and the frames of its eight bays (`axe-more-orange.jpg`, before and after).
*(Proposal)* Keep it; the frames also show a pilot from far off where to land. Every picture of both ships and the film use it.

# The Talon's final drawing *(Owner, 2026-12-25)*

**A nose of its own.** *(Owner)* Yes to one change: its bow was almost the Vigil's, a sharp point with a blue tip, so from far off it passed
for a larger Vigil. Two are drawn on the same ship, for the owner to choose one (`talon-two-noses.jpg`, side by side). Neither has a needle
point or a blue tip; each has one raked band of blue. The Vigil keeps both. *(Proposal)* **The claw.**

| | What it is | For | Against |
|---|---|---|---|
| **Claw** (`talon-claw`) | A long wedge whose back curves over and down to the tip and whose underside hollows up behind it. Four courses of plate lap toward a bare metal edge, with a steel spine over and under | Carries the line of the scythes to the front, so the ship is one shape. Far from the Axe's bow | It tapers, as the Vigil's does: what tells them apart is the hook, the grey edge, the band and the scythes |
| **Blunt** (`talon-prow`) | Three courses of flat plate on an upright stem whose foot is ahead of its head | The heaviest; nothing like the Vigil (`talon-nose.jpg`) | It stops the ship short, against the sweep of the scythes, and is near the Axe's own bow |

With either the ship is 900 long, every part stands in the same place, and the finisher's room and the cost are the same. The figures and
pictures below were taken with the blunt one, and so was the film.

The three scythes, the sails, the hangar gallery, the tower and the three engines stay as chosen (`talon.jpg`). What it gained:

- **The bosses' finish:** their renderer, worn metal, plate of one size all over. Ivory with blue only on the scythes' bevels, the nose's band, the
  engines' rings and small marks. The scythes end in long bare grey points, and their edges are steel.
- **Size, at the same 900 long:** 430 across (the sketch was 408) and 443 high to the masthead (379); the blunt bow at its blue band is more than twice as deep as the
  sketch's. Two decks under its forward guns, a tower of four decks, handrails, tiny guns and ports say how big it is.
- **All six main batteries lift to 75 degrees** (`talon-guns-raised.jpg`), checked as the Axe's are: two forward, one aft, one under the keel,
  one on each upper scythe. The two forward ones stand 31 and 39 world units higher than in the sketch, to fire over the prow.
- **Room for its finisher:** a run round the hull at 120 from the axis keeps 21 units clear (the sketch had 16).

What moves: the forward fire control 48 world units, up and aft onto the nose's deck; everything else by 14 or less. The parts are the same in
number and kind as in the sketch: 18 small guns, 8 bays, 6 emitters, 3 fire controls, 3 engines.

Cost, five rounds as before: 6.4 ms at best (median 6.5) with 74k triangles of its own, where the sketch had 50k; the Axe with the added orange 6.7 (6.9).

**All at one scale:** `line-up.jpg` has both, the Hive-ark, the Storm Fort, the Dreadnought, the Carrier, the Maelstrom and a fighter side-on. The capitals are
about twice the length of the longest boss, so they stay 900. The film (`final/film.mjs`, 57 s) flies past both and raises their batteries.

# The main batteries aim up *(Owner, 2026-12-25)*

*(Owner)* "They need to be able to aim up in the design. But since we are redesigning the capital ship later, it doesn't
matter rn right?" Today's lift 14 degrees at most (`2026-12-23-main-batteries-design.md`), and stay so until these ships
are built. On the Talon and the Axe it is a requirement:

- their main batteries lift high, to about 75 degrees;
- each mount has room behind its breech for that;
- the mounts are placed so that above, below and both sides are covered;
- the lit lanes that warn of a broadside follow the raised barrels.

The guns themselves are the turret family's heavy one (`src/gen/shipkit/guns.js`), which knows no hull.

# The shapes *(Proposal)*

| | What it is | For | Against |
|---|---|---|---|
| **Talon** | A long blade of a hull with a sharp bow. Three great scythes grow out of its stern and sweep forward to free points, two over its shoulders and one under its keel | Kin to the Vigil, whose fins sweep the same way. Its bays stay where they are. It keeps a run round the hull for its finisher | Its emitters and many of its small guns move far |
| **Lyre** | A hull that parts into two long horns sweeping up like a galley's prow, a tower between them, a crescent keel | Like nothing else in the game | Reads more as a galley than a warship. The ring run has no place on it, so it needs a new finisher |
| **Axe** | Two axe blades for a split prow, sloped armour rising to a castle, a deep keel, and a cleft across its back with the furnace burning under claws | One heavy mass. Its parts move least. The forge finisher is as it is | The great blades are its plainest part |
| **Anvil** | A broad battle deck drawn into a horn, its bays cut in the flank, on a waist cut through so the furnace shows, on a spreading foot | A dreadnought at sight | Two hulls joined by struts. Three of the forge's five columns of flame would touch it |

All four are as long as today's (900) and are drawn with the ship kit the raiders, cruisers and bosses use. Few windows, no red
but fire and wounds. In the pictures a hurt ship shows its frames through burnt holes, with fire and smoke.

# What moves

`node docs/mockups/capital-look/moves.mjs` prints this from the drawings: how far each kind of part goes from today's place, in
world units. **Every part keeps its number, kind, hull points and section.**

| | Talon | Lyre | Axe | Anvil |
|---|---|---|---|---|
| Point defence | 39 to 297 | 17 to 221 | 9 to 72 | 54 to 117 |
| Bays | 1 to 5 | 27 to 74 | 47 to 48 | 73 to 74 |
| Engines | 0 to 2 | 0 to 2 | 0 | 0 |
| Shield emitters | 138 to 190 | 36 to 92 | none | none |
| Fire nodes | 24 to 48 | 40 to 108 | 24 to 90 | 31 to 111 |
| Terrace batteries | none | none | 56 to 57 | 111 to 112 |
| Coolant | none | none | 10 | 5 |
| Most a small gun turns | 180° | 135° | 35° | 17° |

The Hive-ark's parts moved by 34 to 122 and its raid times held. The Talon's guns and emitters go further than that, some of its
guns face the other way and its emitters tilt by 48°, so its cover and raid times are **not** to be taken as safe until they are measured.

# What must not be lost *(Owner)*

All that today's two ships do, the new ones do. The build ends with this table filled in, each row with its test passing on **both** new
ships and one picture or film of it. A test may be changed where it names a place that has moved, never so that it asks for less.
A row that cannot be kept goes to the owner before anything merges.

| What the ship does today | Guarded by (`tests/`) |
|---|---|
| Every part, its number, kind, hull points and section; the three sections and what breaks with each | `capitalparts`, `capitalsections`, `capitalplan` |
| Crippling it, part by part; the raid, its times and its marks | `capitalcripple`, `capitalraidhud`, `curve` |
| Both finishers: a run past three couplings (Compact) and the forge (Hegemony), in raids and in fleet battles | `capitalfinisher`, `battlefinisher` |
| Its fighters coming out to defend it, bay by bay | `capitalscramble`, `capitalfighters` |
| Two working bays you can land in, the glide in, the launch out, the minute aboard | `landing`, `landingtimer` |
| Repair, refit and changing ship aboard | `landingrefit`, `landingswap` |
| Paid orders: fighters, the elite and the bombers lifting off its deck | `bayorders`, `baylayout` |
| The rescue shuttle and the pod it brings home | `rescue` |
| Bay doors: the Bastion's armoured ones, shut and broken open | `capitaldoors` |
| Its main guns, small guns and broadside, with the lit lanes that warn of it | `capitalfight`, `broadside`, `broadsidelanes` |
| Its shield and the emitters that hold it up | `capital`, `capitalparts` |
| Repairs you buy in a battle, and the crews at work on them | `battlemends`, `battlerepairs` |
| Damage that stays from one battle to the next | `capitalrun`, `capitalstate` |
| Every upgrade, those in the game and those of `capital-defences` and `capital-crew`: what each does and how it shows | `capitalimproved`, `capitallook`, and those branches' own tests |
| Its life: traffic, lamps, crews, steam, the parked craft | `capitallife`, `capitaltraffic` |
| How it is hurt, burns, breaks in three and falls | `capitaldamage`, `battlefall` |
| Its place in every sector that has one: squadron sectors, raids, fleet battles, clear of rocks and planets | `yourcapitalsim`, `capitalbodies` |
| Its picture in the dock, with its parts to pick | `capitalpicture`, `capitalmodel` |
| The cruisers that keep station beside it | `cruiserfight` |

Two things do change, and are named here so that neither is a surprise: the Compact finisher is a run past three scythes in place of
three rings, and its small guns stand elsewhere. Each keeps its difficulty bands.

# What must be built and measured again

- **Solids.** Both plans' solids are redrawn from the new shapes (`src/gen/capitalplan.js`): what you see is what you hit, and
  every gap can be flown. Curved scythes want a chain of short turned boxes; the Hive-ark's plan is the pattern.
- **Raid times, damage taken, small guns' cover:** `raid.mjs`, `raidband.mjs` and `tests/curve.test.js`. No band is loosened: a
  gun's place gives way first.
- **The Talon's finisher.** Today's way through three rings runs into the new hull. *(Proposal)* A coupling stands on the inner
  face of each scythe, and the run is three quarters of a turn round the forward hull inside all three. The clearest way tried (120 from the
  axis, 300 to 180 ahead of the middle) keeps 16 units from every plate; today's ship and lane are to be compared with
  `finisher.mjs`. Everything that reads `plan.rings` changes with it: `src/sim/finisher.js` and, under `src/render/`,
  `finisher.js`, `capital.js`, `capitallife.js` and `capitaltraffic.js`. A scythe tears loose as a ring does now. Rings go from the plan:
  nothing is kept that only pretends to be one. What the player is told of rings changes too (`src/ui/messages.js`, `src/sim/encounterfacts.js`).
- **The Axe's finisher.** The forge stays. Its five columns of flame reach 12 round their middles, and four of them have less than
  that: 7 at x 71 and -71, 10 at two more, at the foot. The cleft is widened by about 5 there.
- **The shield.** Today's sleeve is measured on the rings and written in `src/render/shield.js`; the only other kind, a plan's `veil`, is
  drawn as the Hive-ark's green membrane. So a plan is to name its field's size and spans, and its tint apart from them.
- **Bays:** landing, launching, doors, the scramble and the traffic lanes, from the plan's new mouths. A straight way in down
  the middle of a drawn bay keeps 7 to 9 units clear as far as 16 inside, where a parked craft stands: it moves aside in a bay you use.
- **Capital upgrades.** Those already in the game (landing decks, crane walls, extra engines, galleries, gantries: `LOOKS` in
  `src/render/capitallook.js`) stand at places written for today's hulls, and all of them are placed and drawn again. So are those on
  `capital-defences` and `capital-crew`: the decoy launchers and flare racks have places written by design; the drones and the tug use the bays, but their ways round the hull must be checked; plates and gun
  platforms are to be stood clear of the new hulls. **Room for one more upgrade of each side's own:** the inner faces of the Talon's
  scythes, and the gap between the Axe's blades. Neither is spent here.
- **The dock's picture of your capital,** its pods and its clickable parts.

# Cost

`node docs/mockups/capital-look/cost.mjs 7`, on an M2 Pro, High, 1728x1000 at ratio 2, the capital alone filling the view, the machine
shared with other work. Best frame of seven rounds, with each one's median:

| | Best | Median | Triangles in the frame |
|---|---|---|---|
| Empty sector | 5.9 ms | 6.8 ms | 61k |
| Meridian today | 5.8 ms | 6.4 ms | 92k |
| Bastion today | 5.9 ms | 6.3 ms | 93k |
| Hive-ark | 5.8 ms | 6.5 ms | 181k |
| Talon | 6.5 ms | 6.8 ms | 112k |
| Lyre | 6.6 ms | 6.7 ms | 119k |
| Axe | 6.4 ms | 6.6 ms | 105k |
| Anvil | 6.4 ms | 6.8 ms | 107k |

So a new ship filling the view costs under 1 ms more than today's. **The limit (12 ms with a battle in view) is not measured**, and the
mockup leaves out the life, doors and shield, so its true cost is higher. The build measures it with `gpuframe.mjs`. Before the paint's
torn edge (a broken section's, not shown in these pictures) was taken out, the same ships measured about 1 ms more, on a busy machine:
the build puts it only on the pieces of a ship that has broken.
One ship takes 0.2 to 0.25 s to draw and light in one go: the build makes it in slices behind the jump, as the Hive-ark is.

# The build, in PRs *(Proposal)*

1. **The Axe, plan and look together:** solids, parts' places, the drawing in slices, wounds, sections dying, doors, life, upgrades' places.
   Gate: raid times and the forge's figures inside their bands, the frame limit, loading no longer than now. It goes first
   because its parts move least and its finisher stays.
2. **The Talon's plan and finisher:** solids, parts, the run round the scythes, the veil, today's look standing in only on the branch.
3. **The Talon's look,** on the same branch, so that no version has a ship you can see and not hit. 2 and 3 merge together.
4. **Leftovers:** the dock's picture, the messages' words, the old ships' code deleted.

Build after `capital-defences` and `capital-crew` have merged: they change the same files. For whoever cuts the release: a **minor**
version, since both ships and one finisher change and no save does.

# Not verified

- Whether the finishers are fair to fly, and whether raid times hold: nothing here was flown in the sim.
- A battle's frame time, and any machine but one M2 Pro.
- The Axe's front: three are drawn and the owner has not chosen yet. Nor has the owner chosen the Talon's nose or seen the added orange.
- A main battery turned right round, on either ship: the drawing check swings it about 90 degrees each way.
