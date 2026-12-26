# New shapes for the Meridian and the Bastion

Designed 2026-12-24, brought up to date 2026-12-25. Design only: nothing in the game changes in this PR. Builds on
`2026-11-26-capital-ships-design.md`, `2026-12-21-living-capitals-design.md`, `2026-12-23-capital-tab-design.md` and
`2026-12-23-main-batteries-design.md`. Pictures: `docs/mockups/capital-look/final/`
(drawn by the files beside them; `../talons/` records the choice of the Compact ship's shape).
Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here.

*(Owner)* "The shapes are very... basic? Like it's a cylinder with rings, and blocks on blocks if you know what I mean." So the
outline is the fault, and both navies' capitals get a new one. All stay 900 long.

| Ship | State |
|---|---|
| **Hegemony: the Axe**, in place of the Bastion | **Decided.** Front A, with the orange. Ready to build |
| **Compact: the Talon**, in place of the Meridian | **Decided.** Armour mantles, a solid stern, the raked prow. Ready to build |

*(Owner, 2026-12-25)* "And just to confirm, everything that we've done so far, the capital ship
upgrades, hanger, main battery, guided step by step attack, are going to be carried over into the new design?" and "As well as the finish
of the ship too, like when the enemy capital is dying". **Yes, all of it:** see **What must not be lost**, which holds for both ships.

Not built, for the record: the **Lyre** (a Compact hull parted into two horns) and the **Anvil** (a Hegemony battle deck on a cut-through waist),
passed over on 24 December; the Axe's twin **blades** ("Very weird to have in space"); its fronts **B**, a ram of lapped shells, and **C**, a split bow
(`fronts-side-by-side.jpg`); and for the Compact, wing decks, a high gun deck and outriggers (`../talons/four-side-by-side.jpg`).

# The Hegemony ship *(decided)*

`axe.jpg`, `axe-guns-raised.jpg`, `axe-breaking-up.jpg`; drawn by `final/axe.js` with its bow in `final/bow.js`.

- **The bow** is the castle's own slopes brought down in three broad steps, a battery on each of the upper two and a pair between, over a
  deep chin that runs back into the keel. Nothing on it reads as a hand weapon.
- **Behind it** the armour rises to a castle with two stacks. A cleft across its back holds the furnace, under claws. The keel is deep.
- **Orange**, "more orange than brown": a band on the bow, one round the castle, the frames of its eight bays, the stacks' rims, the engines
  and the guns' roofs. The bay frames also show a pilot from far off where to land.
- **Bulk in place of length:** 389 across, 510 high to the masthead, 896 long.
- **Drawn by the bosses' own renderer** (`src/render/warship.js`), so its worn metal is theirs.
- **Nine main batteries**, as today, each on a deep mount with slots in its roof so that the barrels lift to 75 degrees.

Where things stand (world units, forward is minus z), and how far that is from today's Bastion (`moves.mjs`). **Every part keeps its number, kind, hull points
and section.**

| | Places | From today's |
|---|---|---|
| Main batteries, 9 | fore 0, 100, -234 and 0, 113, -134; bow pair ±69, 67, -320; aft 0, 105, 372; shoulders ±97, 77, 326; keel ±86, -87, -82 | the same nine by name |
| Terrace batteries, 4 | ±126, 46, -158 and ±126, 50, 164 | 57 to 58 |
| Small guns, 12 | four a section | 17 to 72, turned 35° at most |
| Bays, 8 | x ±115 (mouth at 147), y -24, z -196, -124, 128, 200 | 47 to 48 |
| Fire control, 3 | 0, 31, -394; 0, -172, 20; -66, 96, 215 | 65 to 107, turned up to 63° |
| Coolant, 2 | ±62, 44, ∓46 | 10; they face up, where today's face across the cleft |
| Engines, 4; the forge at 0, 30, 0 | as today | 0 |

The forge's five columns of flame need 12 clear round their middles and have 12.3 to 14. The way out of each bay is clear for 80 units, as wide
as its opening; a parked craft has 9.4 round it.

# The Compact ship *(decided)*

`talon-final.jpg`, `talon-guns-raised.jpg`, `talon-breaking-up.jpg`; both ships together in `both-capitals.jpg` and `line-up.jpg`; drawn by `final/talon.js`.

*(Owner, 2026-12-25)* "Yeah let's do B" (armour mantles), "I don't like how hollow it looks from the back", and "I like B for the nose" (the raked prow).

- **A slim keeled hull** with a gallery of four bays down each flank and an open machinery deck between them.
- **Three shells of armour** lap down it, one to a section, each wider than the one ahead, each with a fellow under the hull, and light in the step
  under each lip. The bridge is a small shell of its own on the after one. A blue band runs down each.
- **In each shoulder a shutter** lifts on its rams off a shield emitter.
- **The nose is a raked prow:** the shells' faces carried forward, deck running down and keel running up to a short upright stem.
- **Solid from behind:** the hull fills the shells, and the stern is one armoured block from shell to shell with three engines sunk in it and a lit gallery.
- **902 long, 388 across,** 395 high.
- **Drawn by the bosses' own renderer**, as the Axe is.

Where things stand (world units, forward is minus z), and how far that is from today's Meridian (`moves.mjs`). Every part keeps its number, kind
and section.

| | Places | From today's |
|---|---|---|
| Main batteries, 6 | fore 0, 99, -155; waist 0, 122, 4; keel 0, -7, -84 and 0, -144, 216; aft pair ±40, 153, 292 | |
| Small guns, 18 | six a section, on the shells' lips and bellies and the prow | 57 to 227, some turned 90° |
| Bays, 8 | x ±49 (mouth at 81), y 0, z -184, -91, 91, 179 | 5 at most |
| Emitters, 6 | two a section, under the shutters | 124 to 184, turned up to 65° |
| Fire control, 3 | 0, 79, -273; 0, -121, 60; 0, 164, 252 | 29 to 115 |
| Engines, 3 | ±62 and 0, 0, 450 | 2 at most |

The finisher's run down a flank, between the shells' lips, has 22 clear (16 asked). The gun platforms have 91. The way straight out of each of the
8 bays is clear, with 21 at the least. The drawing has 74,533 triangles, 467 under the limit for a warship: anything added has to take something away.

# The main batteries aim up *(Owner, 2026-12-25)*

*(Owner)* "They need to be able to aim up in the design." The pictures show it, and **the fight must do it too**. Three things in today's code
keep the barrels down, and a drawing alone changes none of them:

- `src/sim/mainguns.js` lifts a battery 14 degrees at most (`MOST_UP`);
- each battery's clear arc is read off the hull at one lift only (`LOFT`, 9 degrees), so it has to be read at each of several;
- `src/render/batteries.js` lifts barrels at 5 degrees a second, so 75 degrees takes 15 seconds against a broadside every 6. Barrels are to follow
  their target up between shots, at a rate to be set from the fight.

The lit lanes follow the raised barrels. Number, damage and rate stay. The drawing check swings each battery about 90 degrees either way, from 11 below level to 75
up; none touches the hull or another. A full turn is not checked.

# What must not be lost *(Owner)*

*(Owner)* "Ensure that with the new design the previous functionalities aren't lost." The build ends with this table filled in: each row with its tests passing on the new ship, and one picture or film
of it. A test may be changed where it names a place that has moved, never so that it asks for less. A row that cannot be kept goes to the owner before
anything merges. **Gap** marks what no test guards today: the build writes one.

## The raid

| What the ship does today | Guarded by (`tests/`) |
|---|---|
| Every part, its number, kind, hull points and section | `capitalparts`, `capitalplan` |
| **The steps, in order, section by section:** shield, batteries, coolant, fire control, bay (`STEPS`, `src/sim/capitalraid.js`). The Compact ship has shield, fire control, bay; the Hegemony batteries, coolant, fire control, bay; a section has only the steps whose parts it holds | `capitalraidhud`, `capitalsections` |
| **The steps on the screen:** one mark for each section until you engage; then all of the step in hand in your section, the next lit as it is done; the goal line with its ticks. The marks fit on the ship and do not hide each other | `capitalraidmarks`, `capitalraidlayout`, `capitalraidcards` |
| Sections can fall in any order, and thirteen things break on either ship | `capitalsections` |
| A fallen section goes dark, slows the ship by a third and rolls it 90° to show a fresh side | `capitalsections` |
| Fighters come out bay by bay: 25 in all, 8 at most at a time; the patrol, the alarms, the launch flare. They do not wait at the bay you came from | `capitalscramble`, `capitalfighters` |
| A fighter badly hurt flies back into a bay, is repaired aboard and comes out whole | `capitalfighters` |
| Crippling it, part by part | `capitalcripple` |
| The shield and the emitters that hold it up (Compact) | `capital`, `capitalparts` |
| Armoured doors, shut, jammed and broken open (Hegemony) | `capitaldoors` |
| Raid times and damage taken, in their bands | `curve`, with `raid.mjs` and `raidband.mjs` |

## The fleet battle

| What the ship does today | Guarded by |
|---|---|
| **The `NEXT` mark:** the nearest section's step, or an engine if nearer; it stays until another is 600 nearer, and goes when the core is open or the ship crippled. The line under it says what breaking that part gives | `battlenext`, `battlehud`, `capitalraidmarks` |
| **Main batteries:** 6 Compact, 9 Hegemony; a broadside of 100 every 6 seconds within 1,500, holding at 900; lanes lit 2 seconds; four flank places that fire when no battery bears; each a solid turret | `batteries`, `broadside`, `broadsidelanes`, `capitalfight`, `capitalpartslook` |
| The same guns, damage and rate **with the lift to 75°** | **Gap:** no test asks for more than 14° |
| Batteries with nothing to fire at lie on the nearest enemy, never on you | `batteries` |
| Your squadron covered by its small guns, 250 out | `yourcapital`, `yourcapitalsim`, `curvesquad-compact-capital`, `curvesquad-hegemony-capital`; bolts landed only by the tool `coverlanded.mjs` (**gap**) |
| Repairs you buy in a battle, and the crews at work | `battlemends`, `battlerepairs` |
| The battle can open from your bay | `battle`, `landingtimer` |
| The jump in, long and drawn out, its batteries already swinging; the jump away | `capitalview`, `capitalfinisher`, `batteries` |
| It steers clear of planets and rocks | `capitalbodies` |
| Its hull is cover, and can be flown into | `capitalplan`, `capitaldamage` |
| A Grafter can tear guns off it | `graftergiants` |
| The cruisers that keep station by it | `cruiserfight` |

## Aboard

| What the ship does today | Guarded by |
|---|---|
| Two working bays: the glide in, a minute aboard, the launch out | `landing`, `landingtimer`, `baydom` |
| **Hurt wingmen called home** (under 70% hull), landing by themselves in its bays | `callhome` |
| **Prices of landing:** hurry, repair, rearm, ship swap, pilots, shuttle; each up 8% a sector and half again a visit | `landingprice` |
| Repair, refit, changing ship | `landingrefit`, `landingswap` |
| Orders paid for: fighters, the elite, bombers off its deck | `bayorders`, `baylayout` |
| The rescue shuttle and the pod it brings home | `rescue` |

## The capital tab

| What it does today | Guarded by |
|---|---|
| **Four kinds of upgrade** (bays, defences, engines, decks), **three levels each**, at 5,000, 10,000 and 10,000; the second and third after a war won for that side; a fix at 800 | `capitalstate`, `capitaltablayout` |
| **What a player has bought stays bought, with no save changed.** The save holds side and part, never the hull's name, so a new hull needs no migration: `capitals.hegemony` and `capitals.compact` keep their keys | `capitalstate`; **gap:** a save from before, opened with the new ship |
| Damage that stays from one battle to the next (a part breaks with half of it down, the decks under a quarter of the bar); parts that start broken; crews that mend one a run | `capitalrun`, `capitalhurt`, `capitalstate` |
| Its picture in the dock, with parts to pick, their labels, its wounds, the tug and the drones: places written by hand (`VIEWS`, `src/render/capitalview.js`) | `capitalpicture`, `capitalmodel`, `capitaltablayout` |

**Every upgrade, and where it stands.** Tests: `capitallook`, `capitalimproved`, `capitalguard`, `capitalcrew`, `capitalpicture`. Places on the Axe were tried against its drawn plates.

| Kind, level | What you buy | On the Axe | On the Compact ship |
|---|---|---|---|
| Bays 1 | Quick crews: ready in 4 seconds. Lit landing decks | Under the bays; seated up to 10 further out or lower, clear of the sill | Lower lip of the bays |
| Bays 2 | One order price and a third order. Crane walls | A shorter wall, its arm 4 to 8 below the bay's middle: today's arm runs into the armoured shelf | Beside the bays |
| Bays 3 | Launch at full speed. Two lit rails, 80 long | Off the sill, up to 10 further out | Off the bay you use |
| Defences 1 | Two shield plates | Where they are: 82 to 98 clear | Clear of the hull |
| Defences 2 | Two gun platforms | Where they are, ±245, 118, 0: 82 clear | Where they are: 91 clear |
| Defences 3 | Flares. Racks on the flanks | About ±125, 0, ±45 | On the flanks |
| Engines 1 | A twentieth more hull. Plate over bays and engines | On the edge of the shelf over the bays, which already stands there, and on the engine quarters at about ±190, -30 to 0, 300 to 390 | Over bays and engines |
| Engines 2 | Decoys. Four launchers on the back | ±22 to 30, on the roof at z -78 and at z 80 | On the back |
| Engines 3 | Three repair drones | Their ways over the hull traced again, round the raised guns | The same |
| Decks 1 | The ward: pilots always live. Lit galleries | Ledges at ±76, 83, z 120 to 320, and ±55, 80 to 90, z -260 to -80 | On the upper decks |
| Decks 2 | Repair and rearm at half. Two gantries | **To be settled:** today's places meet the second battery's swing and the castle. On the shoulders, clear of every gun raised to 75° | Clear of the guns |
| Decks 3 | The salvage tug, from a bay | Its bay and its way out | The same |

**Room for the four not built yet.** Compact: Shelter (your shield recharges faster near the ship) wants a place for a field's lamps; Pull-back (once a
battle, drawn into its bay) uses the bays. Hegemony: Bolt-on armour (plates put on your ship as you leave) wants racks by the bays; the Foundry (one free item each
landing) stands at the mouth of the furnace. Nothing else is put there.

## Its life

| What it does today | Guarded by |
|---|---|
| Trams, cranes, crews, steam, shuttle and barges, on ways clear of the hull (many written by hand in `capitaltraffic.js`) | `capitallife`, `capitaltraffic` |
| Lamps, bay light, engine glow, and each going out with its section | `capitallife`, `capital` |
| Wounds, frames showing, fire and smoke where it is hit | `capitaldamage` |
| Its page and its card in Encounters | `capitalraidcards`, `capitallife` |
| The music of its fight and its end | `conductor` |
| Its cost: the frame, its depth, no hitch as it loads or breaks | `capitalperf`, `capitaldepth`, `gpuframe.mjs` |

## Its death, moment by moment

**The proof of this part is a film of each ship's whole death,** raid and battle, from the third section's fall to the last piece gone, beside one of today's. A
picture is not enough. **Gap:** no test follows a death from end to end.

**In a raid:**

| When | What happens today, and stays | On the Axe | On the Talon |
|---|---|---|---|
| The third section falls | The win is paid at once. Guns go silent, engines cold, lamps out, doors hang open; power dies slice by slice over 6 seconds, with surges. Six escape pods leave its flanks, 1.3 seconds apart. It holds still | Hatches found again on its flanks | The same |
| The way in opens | Only the prize lights up: neither navy's hull swings open. A clock runs to its jump, 10 seconds longer for each broken engine. Leave it and it jumps away; nothing paid is lost | 60 seconds. The forge shows in its cleft, with fires round it, under the claws | 75 seconds. A coupling lights on each of the three upper shells, joined by a lane of light |
| The finisher | A quarter more pay for taking it | Fly in among the columns: each glows 1 second and burns 2, every 5. Only fire from within 180 harms the forge | Break three couplings in one run, within 30 seconds of the first. A flash crosses every 4 seconds after a second's glow; it hurts little and shoves. Miss one and all light again |
| Pieces torn loose | | None before the end | Each broken coupling tears its shell loose with the guns on it, sliding and turning |
| The way out | Ten blasts in 4.5 seconds, the first the greatest, start at the end of the ship farthest from you and run along the hull after you, stopping 40 short: there is always a way out ahead. Pods stream from both flanks. Lights die from the core outward within 3 seconds | The forge burns on through it. The way out is up between the stacks and the forward guns, or out along the cleft | Out along the way you were flying |
| It breaks, at 5 seconds | It splits into up to six pieces, at places drawn by lot. They drift off at 6 units a second, slowing, turn slowly, burn at their torn ends with smoke and small blasts, and are solid. After 40 seconds they shrink away | **Five pieces, at its joints** (`axe-breaking-up.jpg`), below | **Six pieces** (`talon-breaking-up.jpg`), below: a shell torn loose already is not made twice |

**Where the Axe is cut** *(Ruling)*, in world units:

1. **the stepped bow** with its chin, ahead of -220: the first battery, the bow pair, the forward fire control;
2. **the fore works,** -220 to -63: four bays, two terrace batteries, the second battery, the keel pair;
3. **the furnace,** -63 to 63: its floor, its claws, the keel under it. It burns brightest;
4. **the after works,** behind 63: the other four bays, two terrace batteries, the aft and shoulder batteries, the engines;
5. **the castle** with its stacks, above 116 or so from z 85 to 352. It lifts off the after works and rolls away on its own.

**Where the Talon is cut** *(Ruling)*: the hull into **bow, middle and stern** at z -135 and 135, and the **three upper shells**, each with what
stands on it. The bridge goes with the after shell; the under shells stay with the hull.

The sim already splits a ship by its solids' `piece` names (`splitCapital`, `src/sim/capitalbreak.js`), as the Hive-ark's are; the places by lot are not kept for the Axe. The drawing is to be cut along the same
lines, since today only the Hive-ark's pieces are drawn so, and made in slices before the break so that the frame does not catch.

**In a fleet battle:** at no hull left the core opens for 30 seconds, glowing, and both capitals' guns fall silent. Lights die from the core outward over 28 seconds and pods stream. The
finisher is there to take, for a bonus and with no clock but the core's. If you leave it, the other side's guns end it in the last 5 seconds: the couplings one a second from
bow to stern, or four shells into the forge; the blasts run bow to stern, or outward from the forge. Your own capital dies the same way, and whoever is aboard is thrown out.

Guarded by `capitalcripple`, `capitalfinisher`, `capitalfinisherview`, `battlefinisher`, `battlefall`, `capitaldamage`.

# What must be built and measured again

- **Solids** (`src/gen/capitalplan.js`): what you see is what you hit, and every gap can be flown. The Hive-ark's plan is the pattern.
- **The Compact finisher.** Today's reads `MERIDIAN.rings`: three rings, one in each section, crossed in order along the ship. The lane, the flashes, a missed coupling and the
  tearing loose all come from that, in `src/sim/finisher.js` and, under `src/render/`, `finisher.js`, `capital.js`, `capitallife.js` and `capitaltraffic.js` (the trams
  run on the rings). The Talon's three shells stand in order from bow to stern, so the run keeps its order. The plan names the shells, their couplings and the lane past them,
  and that code reads those names. Nothing is kept that only pretends to be a ring. Words change too: `src/ui/hud.js` ("THE RING RUN"), `src/ui/messages.js`,
  `src/sim/encounterfacts.js`.
- **The shield.** Its size and spans are written for the rings in `src/render/shield.js`. A plan names its own.
- **Raid times, damage taken, small guns' cover.** No band is loosened: a gun's place gives way first.
- **Upgrades, traffic, pods, the dock's picture:** every hand-written place in `capitallook.js`, `capitalguard.js`, `capitalflares.js`, `capitaltraffic.js` and `capitalview.js`.

# Cost

`final/cost.mjs`, five rounds, on an M2 Pro, High, 1728x1000 at ratio 2, the ship alone filling the view, the machine shared with other work:

| | Best | Median | Triangles in the frame |
|---|---|---|---|
| Empty sector | 5.9 ms | | |
| Bastion today | 5.9 ms | | |
| Meridian today | 5.5 ms | | |
| Hive-ark | 5.9 ms | | |
| Dreadnought | 6.5 ms | 6.8 ms | |
| **Axe** | 6.7 ms | 6.9 ms | 148k |

The Talon, measured in a later run: **7.6 ms median against 6.9 for today's Meridian.**

So the Axe filling the view costs about 0.8 ms more than today's Bastion, and has 90k triangles of its own. **The limit, 12 ms with a battle in view, is not measured,** and the mockup has no life, doors or shield: the build
measures it with `gpuframe.mjs`. It is made in slices behind the jump, as the Hive-ark is.

# The build, in PRs *(Proposal)*

The upgrades it must carry (plates, platforms, decoys, rails, flares, drones, tug) are all on main.

1. **The Axe: plan and look together.** Solids, parts, the drawing in slices, wounds, doors, life, all twelve upgrades, the forge. Gate: raid times and the forge's figures in their bands, the frame limit, loading no longer than now.
2. **The Axe's death and its guns.** The five pieces, the film of its whole death, and the lift to 75 degrees with its lanes; the lift is in the shared code, so the Meridian's batteries stay as they are until the Talon replaces it.
   1 and 2 merge together: no version has a ship that dies along lines it does not have.
3. **The Talon: plan and finisher:** the shells by name, the run past them, the shield.
4. **The Talon: look, death and guns.** Merges with 3.
5. **Leftovers:** the dock's picture, the words, the old ships' code deleted.

For whoever cuts the release: a **minor** version. Both ships and one finisher change; no save does.

# Not verified

- Nothing here was flown in the sim: whether the finishers are fair, and whether raid times and cover hold.
- A battle's frame time, and any machine but one M2 Pro.
- A main battery turned right round, and the rate its barrels should lift at.
- The Axe's gantries have no place yet; the other upgrades' places were tried with boxes, not drawn.
- `axe-breaking-up.jpg` and `talon-breaking-up.jpg` are posed: their pieces were set by hand, their blasts are not the sim's.
- The Talon: raid times and damage taken with its moved guns and emitters, which are further off than the Hive-ark's (34 to 122).
- The Talon's couplings have no places yet, and when its shutters open in a fight is not settled.
- The Talon's upgrades have not been tried against its plates, beyond the room round the gun platforms.

## Built: the Axe's hull (step 1)

The Bastion's plan, drawing and solids are one set of stations (`src/gen/capitals/bastionhull.js`): 173 solids (102 sloped blocks, 46 boxes, 25 cylinders), 119,000-odd triangles on High. All its places are in that file. What was decided on the way:

- **The middle claws are short.** The great claws over the furnace stand at both ends of the cleft; those between are cut down, so that a dive at the forge from over either flank clears them by more than a ship's own size.
- **The fore fire control hangs under the bow** (0, -70, -431), on the raked face of the chin, not on the bow's plate (0, 31, -394), where a raid reached it ten seconds too soon. **The after one stands on its stern** (0, 32, 422), between the louvres over its engines. **The coolant stacks stand low in the cleft** (∓39, 33, ∓53), each its back to an end wall and facing across, so they are hit from in it or over it: seen from about as many sides as the old ship's (0.18 of all the ways in are clear, 0.22 then), as a test now holds.
- **The cover did not change.** `coverlanded` read 1.57 a second landed where the old ship read 0.80, with the same guns seeing as much. Its pilot has no hand on the throttle and drifts into the ship: the old box threw it 900 clear, the new cleft holds it by the guns, and the fight with it. Braked (`--still`) the two land the same. The difficulty model's `COVER_LANDED` (0.78) was measured with the drifting pilot and is left as it was.
- **Lightness.** Middle L* of the half over the backdrop: 47 to 53 on its lit sides, 32 on its shaded side (it was 26; the Arsenal reads 32 and the Dreadnought 19). It gives off 0.49 of its own paint for that, so its shaded side is now the lighter of the two capitals': a test that held it darker than the Meridian went, as the approved picture is a light ship.
- **Barrels are 45 to 68 long** (they were 60 and up): longer ones would cross the claws.
- **The step.** Every push out of a hull, way round one and distance to one weighs only the solids by it, held in boxes in halves of halves. Over 24 battles with everything bought a step costs what it did (+0.2%, each within 1.5), 1.94 times the prism's with either ship; one battle's step differs by up to a tenth either way, as its fight goes elsewhere.
- **Its batteries come first.** A bombing run goes for the nearest gun that faces it. The middle small guns stood square to the side and were hit first, so in 58 of 120 battles with repairs to buy nothing but small guns broke, and no repair is sold for those (none of 120 with the old ship). The terrace batteries now lean out 7°, the middle small guns hang under the claws' roots, and in 119 of 120 a battery falls (nothing did in the last), first at about 53 s (the old ship's 57 s).
- **Its small guns lean less.** Leaning with their plates and facing abeam they landed twice what the old ship's did in a raid: half-upgraded ships took 125 from them where they took 62, over 60 raids. Now 78: nearer, not level (stock 117 against 109).
- **Why its pilots won less, and what mended it.** The fight went to the rival's named squadron, who do over four fifths of the harm to its parts. They go for what opens a section first, each run from in front of the part's face. The old coolant faced along the ship, down in its canyon: they spent 72 seconds of the first four minutes on it, three quarters of them with the hull in the way, far off or coming round for a run. The new stacks, nearer the edge and facing half up, took 28, and the after fire control on the castle deck lay beside the rest. So its defences were 55% down two minutes in where the old ship's were 43%, its guns' rival hit harder for it, and its engines came next. With the stacks beside the furnace and the after fire control on the stern, 43% are down at two minutes and 78% at three (the old ship's: 44% and 77%, over the same 480 battles), and what average hands win is level with it. Over 240 battles on other seeds the margin was -0.076 before, -0.062 with the stacks alone, -0.045 with the stern alone, -0.033 with both, and 0.000 with the old ship.
- **What is still open, for a ruling.** Old ship and new alike stand under what the fleet war design (§8) aims at, 50 to 55% for average hands and 30% for weak: over 480 battles the Hegemony wins 43 and 44%, and 16 and 12%. The gap to the old ship with weak hands is within chance once more seeds than the first 240 are flown (its 48 there was high: 23 and 31 of 240 on two other lots), if only just; the gap to the aim is not the hull's. With nobody flying the Bastion still does a little worse than it did (16 of 60 against 21, within chance; the margin -0.022 against -0.010, not): there it is bombers alone that hurt it, and its leaning guns face them from abeam.

| Gate | Old ship | Step 1 as first built | Now |
|---|---|---|---|
| Raid, stock / half / maxed / missiles / scatter, seconds | 140 / 92 / 93 / 87 / 114 | 131 / 97 / 92 / 91 / 116 | 149 / 104 / 97 / 96 / 129 |
| Taken from its small guns, the same five | 109 / 62 / 47 / 39 / 62 | 172 / 125 / 101 / 101 / 109 | 117 / 78 / 70 / 70 / 133 |
| Battles with orders and repairs bought where only small guns broke | 0 of 120 | 58 of 120 | 0 of 120 |
| Won by the Hegemony, average hands | 107 of 240, margin -0.021 | 145 of 360, margin -0.039 | 104 of 240, margin -0.020 |
| Won by the Hegemony, weak hands | 48 of 240, margin -0.176 | not counted by side | 22 of 240, margin -0.211 |
| The same two on seeds 3001 to 3240, which no trial used | 100 (-0.020), 31 (-0.195) | not flown | 105 (-0.030), 37 (-0.188) |
| Won by the Compact, average hands | 161 of 240, margin +0.068 | 41 of 60 | 157 of 240, margin +0.062 |
| Won by the Compact, weak hands | 99 of 240, margin -0.103 | not counted by side | 100 of 240, margin -0.069 |
| Nobody flying, the Hegemony | 21 of 60, margin -0.010 | 22 of 60, margin -0.011 | 16 of 60, margin -0.022 |
| Nobody flying, the Compact | 36 of 60, margin +0.008 | 42 of 60, margin +0.013 | 49 of 60, margin +0.034 |
| Cover landed a second, pilot braked (24 seeds) | 1.36 | 1.32 | 1.36 |
| A battle in which an Aegis comes out, nobody flying | 104 of 120 | 103 of 120 | 103 of 120 |

("Now" is with its guns rising to 75° and its parts where they last moved to. "Step 1 as first built": raids with the terraces leaning already. Nobody flying holds its bands: every margin asked under 0.15, their mean under 0.1.)

The four battle tests that were red: the weak hands' share is counted over forty battles (`battleweak`), as of eight they win none one time in seventeen; the turning point's test makes the room for a group instead of waiting on the fight for it, and holds every group of both sides' last twelve to the rule; the last bays' lets both sides fill the field to what they may; the marks' test sends the Aegis itself, as it comes out no less often than it did; the repairs' passes as it stood.

## Built: the Axe's guns and death (step 2)

- **The main batteries rise to 75°** after their rival (`lift: 75` in `src/gen/bastionplan.js`). Each battery's line of fire is read off the hull at every 6° of lift, and it fires only where that line is clear. The lit lanes leave the raised barrels. Their number, damage and rate did not change. A rival further than 30° under a battery's deck is left to the batteries on the other face, so a rival overhead is fired on by the deck guns and not the keel pair (`src/sim/mainguns.js`).
- **Barrels in the picture** come up at 12.5° a second, so all 75° fits between two broadsides (`src/render/batteries.js`). The Meridian's lift and its 5° a second are as they were; the fault that left both capitals' barrels level and without recoil in the picture is mended. `npm run shot -- bastion-guns` shows the guns level, half way up and overhead.
- **The death is five pieces at its joints**, as ruled above: stepped bow, fore works, furnace, after works, castle. The furnace is left where it was and burns on; the pieces burn where they tore. They are drawn a step a frame during the five seconds of blasts, so the break holds no frame up. `tests/bastiondeath.test.js` follows the death end to end, raid and battle; `npm run shot -- bastion-death` shows the raid's.
- **Fewer batteries bear at once.** In unaided battles 5.98 fire a volley, against 8 on the old ship. A volley's damage is shared among its shells, so the rival takes the same; a pilot has two lanes fewer to slip.
- **The keel pair is silent on a rival straight below.** Each battery's swing is read off the hull at 2° of lift only, and the keel stops the pair short inboard though the raised line is clear; the deck guns leave that rival to them, so no battery bears on a rival 90° under it. No volley of 377 in six battles met it. Open: reading the swing at each lift would change what bears in other places too, so it wants its own measurement.
- **The Bombard stands 40 higher**, 340 above its capital (it was 300). The new masthead came within 27 of its stern as a battle opened and 51 once on station, both times the mast and nothing else; it now keeps 67 and 97. Shortening the mast enough (to about half) would have left a stub, so the ship is as approved and the cruiser moved. Raised, the Hegemony wins 222 of 480 battles with average hands (206 just before, the same seeds: within chance), 60 of 480 with weak ones and 18 of 60 with nobody flying.
- **A full turn of a battery is still not checked**: the drawing check swings each about 90° either way.

### What must not be lost, row by row

"Holds" means the row's tests pass on the new ship (step 2's head, with the Bombard raised).

| The design's row | Now |
|---|---|
| Raid: parts, numbers, hull points, sections | Holds |
| Raid: the steps in order, and on the screen | Holds |
| Raid: sections in any order, thirteen things break; a fallen section goes dark, slows and rolls the ship | Holds |
| Raid: fighters bay by bay, the hurt repaired aboard; crippling | Holds |
| Raid: armoured doors | Holds |
| Raid: times and damage taken, in their bands | Bands: see the pull request. **Not level with the old ship:** the scatter gun takes 133 from small guns where it took 62 |
| Battle: the `NEXT` mark | Holds |
| Battle: main batteries, 9, damage and rate, lanes, flank places, turrets | Holds, **but about 6 bear a volley where 8 did, and none on a rival straight below** |
| Battle: the lift to 75° (was a gap) | Holds: `batteries` tests the rise and the clear lines of fire. No test asks for the damage and rate at full lift; neither number changed |
| Battle: batteries with nothing to fire at; repairs and crews; opening from your bay; the jump in and away; steering round bodies | Holds |
| Battle: your squadron covered by its small guns | Holds; bolts landed are still measured by `coverlanded` only (the gap stays) |
| Battle: the hull is cover and can be flown into | Flown into: holds. **Cover against its small guns close in is less than the old ship gave** (about 17 hits a raid against 8); a floor is now tested (`bastionplan`) |
| Battle: a Grafter tears guns off; cruisers keep station | Holds; the Bombard stands 40 higher |
| Aboard: bays, wingmen called home, prices, repair and swap, orders, the rescue shuttle | Holds |
| Capital tab: four kinds, three levels, damage that stays, the dock's picture | Holds |
| Capital tab: what is bought stays bought | Holds: the save names the side, not the hull. **No test opens an old save into a battle with the new ship** (the gap stays in part) |
| Capital tab: every upgrade and where it stands | Holds by its tests (shown, clear of bays and guns, dark when broken). The places in the design's column were not each checked again |
| Its life; its page and card; its music | Holds |
| Its cost: the frame, its depth, no hitch as it loads or breaks | Holds (`capitalperf`, `capitaldepth`, `bastiondeath`). `gpuframe` at step 2 on one M2 Pro: 5.6 to 7.4 ms a frame on High, the limit 12 |
| Death in a raid, moment by moment; five pieces at its joints | Holds (`bastiondeath`, `capitalfinisher`, `capitalfinisherview`, `capitaldamage`) |
| Death in a fleet battle: the core, the finisher, the last shells | Holds (`bastiondeath`, `battlefinisher`, `battlefall`, `capitalcripple`) |
| A test that follows a death from end to end (was a gap) | Holds (`bastiondeath`) |
| A film of the whole death, raid and battle, beside the old one | A film is with the pull request. **Not checked that it covers both deaths beside the old ship's** |
| One picture or film of each row | **Not done:** the pull request's sheet and film show the ship, not every row |

### Open

- **Small-gun cover, a tuning step of its own.** A scatter-gun raid takes about 17 small-gun hits against the old ship's 8 (133 damage against 62, 7.8 a hit either way). The old box hid most small guns from a pilot close in; these stand at its edges, most of all the pair by the middle fire control under the keel, and no lean of the guns mends it. Accepted for now. `tests/bastionplan.test.js` holds only a floor.
- **No big gun bears on a rival straight below** (above).
- **About 6 guns a volley against 8 before** (above).

## Built: the Talon's hull (step 3)

The Meridian's plan, solids and drawing are one set of stations (`src/gen/capitals/talonhull.js`): 198 solids (the Bastion has 180). What serves both navies' ships was lifted out of the Bastion's files: `fit.js`, `armour.js`, `loft.js` and `render/platedship.js`. The finisher runs past the three shells by name (`plan.shells`, `lane`, `slot`); each shell tears off as a piece of its own. The shield's radii are the plan's (`shield`).

**Where it left the table**

- The fore keel battery stands at 0, -105, -164: at the table's place no shell is, and it was sunk in the hull.
- The small guns on the lips hang low on them, lean down (one out to two down) and stand off the plate. Square abeam they did twice the old ship's damage to a raider (445 against 218), and leaning without standing off they were blind: a shot starts 4 off the mount, which was inside the plate.
- The fore upper pair stands at z -305, not -279: its barrels met the first shell. The after pair stands further out and aft (58 to a side, z 292), and the after keel battery lower on its foot, so that all six bear on a ship abeam.
- **The shutters are shut while it cruises and in the dock,** and draw back over 2.5 s once a fight is on: an enemy near it (your own ship in a squadron sector too), a raid on it, a fleet battle until it is at rest with no rival left. Each is three leaves that rise on their rams and run forward to lie stacked flat on the shell. What is solid is the open pose always. Raised lids over a well held ships; now nothing stands over one, a well's walls lean out, and `tests/capitalplan.test.js` looks over the whole hull for a place with too few ways straight out.
- Its plate is dressed by the plan's `plating`: broader panels, fainter lines and a third of the wear the Bastion's has, for the ivory and calm of the approved picture.
- Each triangle is marked with the shell it goes with as it is drawn (`k.tag`), so a torn shell leaves nothing and takes nothing of the rest.

**Mended in the code both ships share**

- `boardBay` (`world.js`): a capital turning as it crawls could step a bay's mouth past a ship coming in to land.
- `hullAvoidance` (`capital.js`): a fighter bound straight at the wall between two shelves was pushed up and down by equal shares and held on into it. What of the pushes is lost so turns it along the hull instead.

**Measured, old ship against new, same seeds** (raids: the middle of 12, sector 8; small guns' damage beside it)

| | Old | New |
|---|---|---|
| Raid, stock, seconds and damage | 111, 218 | 98, 195 |
| Raid, half | 74, 109 | 68, 101 |
| Raid, maxed | 52, 94 | 61, 86 |
| Raid, missiles | 49, 94 | 57, 86 |
| Raid, scatter gun | 128, 234 (hull 331) | 91, 94 (hull 420) |
| `raidband` | in its bands | in its bands (gunned 1.026, 0.906, 0.906) |
| Main batteries that bear abeam / ahead / astern / above / below, of 6 | 6 / 6 / 3 / 4 / 4 | 6 / 4 / 3 / 6 / 6 (4 astern since step 4) |
| Raid fighters lost to its hull, 10 raids (the Bastion: 21 of 106, now 0 of 84) | 4 of 94 | 4 of 88 |
| Fleet battles as the Compact, average / weak pilot, of 80 | 52 / 30 | 39 / 26 |
| Fleet battles as the Hegemony, average / weak pilot, of 80 | 35 / 14 | 42 / 16 |
| Fleet battles, nobody flying, Compact / Hegemony, of 60 | 49 / 18 | 45 / 10 |

`improvedwins`, average pilot, 384 battles a side: Compact 55.2% as built and 57.0% improved, Hegemony 54.4% and 65.1%, both within the limit (the Hegemony's by less than chance allows for). GPU time a frame on High, old and new: battle 5.3 and 5.3 ms, full battle 6.0 and 6.0, raid 5.5 and 5.5, a raid close up 5.7 and 6.1. `capitalperf` and `fleetperf` pass.

A maxed raid is slower at the bays: 27 to 29 s are spent on them against 16 to 19, for the shells' lips hide them from a ship above or below, while the emitters fall sooner (16 s against 22). Moving a fire-control node (seven places tried) did not mend it.

## Built: the Talon's guns and death (step 4)

- **The main batteries rise to 75°** after their rival, as the Bastion's do (`lift: 75` in `src/gen/talonplan.js`): the line of fire read at every 6° of lift, the barrels up at 12.5° a second, the lanes from the raised barrels. Number, damage and rate are as they were.
- **All six still bear on a rival abeam, overhead and under the keel,** and 4 ahead and astern. Two of the plan's own numbers do it. `lay: 13`: laid to fire, its barrels are never lower than that, which takes the after pair over each other's houses. And it has no `leaves`, which the Bastion does (30: a rival further under a battery's deck than that is left to the other face). So with a rival right overhead the two keel batteries fire too, and their lanes bend up round the hull.
- **No lane passes through its own hull,** at any angle to its rival. Before this step the after pair's did.
- **The death is six pieces:** each coupling tears its shell loose, with the guns and all that is fitted on it; then the hull breaks into bow, middle and stern, the middle left where it was. In a battle its foe's last shells tear the shells off one a second, bow to stern. `tests/talondeath.test.js` follows it end to end, raid and battle; `npm run shot -- talon-death` and `talon-guns` show both parts.
- **A torn shell tips up by its leading edge as it lifts and slides** (5 up, 6 along; it was 10 and 12, rolling). At the old speeds a shell drifted further than the room the warp gate is given, and could reach the way out.
- **Its shells are drawn as soon as the finisher opens,** a step a frame: where each burns and its hull at once, its guns once they lie still (6.5 s on). One torn loose before that takes its guns as they are then. Measured in the game on an M2 Pro (load 5 to 9 from another build), with a frame of 7 to 10 ms: the worst frame of a tear is 16 ms in a raid whether the shell is torn 1 s or 9 s after the finisher opens (torn at 1 s it was 35 before, the shell made on the spot), and in a battle 35 ms at 1 s and 24 ms at 9 s. Of the battle's, under 10 ms is our own work; the rest is one wait on the GPU as the torn shell's buffers go up (the hull's index upload was ruled out by trying without it).
- **What is solid over a shut shutter.** The hull is solid as it lies with the shutters drawn back, so at rest there is solid up to 12 along the face over each shut lid, and a lid can be flown through into its well. A fight opens them, so this is met only by you, flying round a ship at rest. Open (below).
- **The Bastion's guns, plan and death did not change.** Two small things of its drawing did: the hood over each bay stands 0.3 less far out, so that the strip on it no longer flickers, and the parts of a breaking ship find their fires a frame early.

**Mended**

- On your own ship outside a battle or raid the shutters never opened, so its open hull was solid with nothing drawn there.
- The Meridian's shots and pictures in `scripts/shot-scenarios.mjs` (its finisher, its traffic, its flares) looked at the old hull's places.
- `capitaldepth`: ports under the shells, the bow's number, the lines on the landing decks, the brow over the stern gallery and the engines' collars at Low lay too near what is behind them, or in its plane.
- The crane over each bay floated 3 off its wall. A lit pane of a gallery that straddles two shells stayed behind when its gallery was torn off.
- `capitalguard`: no fault of the ship's. The dart the test holds over a platform was shot dead by the rest of the fleet, by chance of the battle: it passed and failed by turns from commit to commit. `enemysquad` was a fault of the test's too: it could lay its rival low again in the step it came back whole. `gateclear` flew you out through the gate half way. `battlehud` asked for the words of the rings.

| Measure | Old ship | Now |
|---|---|---|
| Main batteries that bear abeam / ahead / astern / above / below, of 6 | 6 / 6 / 3 / 4 / 4 | 6 / 4 / 4 / 6 / 6 |
| `raidband`: a gunned Meridian against its band | within | within (1.026 / 0.906 / 0.906, as before this step) |
| A finisher flown with stock guns, ten ships, 2 seeds each | 5 of 10 finish both, 37 to 44 s; the rest 1 of 2 | 10 of 10 finish both, 15 to 22 s (the Tendership 56) |
| The finisher lane's least distance to a solid | 40.3 | 21.4 |
| Fleet battles won of 240, average hands: as the Compact / as the Hegemony (aim 50 to 55%) | 151 (63%) / 110 (46%) | 129 (54%) / 131 (55%) |
| The same, weak hands (aim about 30%) | 108 (45%) / 28 (12%) | 77 (32%) / 36 (15%) |
| The same, nobody flying | 184 (77%) / 68 (28%) | 176 (73%) / 65 (27%) |
| `improvedwins`, 384 battles, as built then fully improved: Compact / Hegemony | not flown here | 55.5 then 56.8% / 55.2 then 65.1%, both within their limits |
| Raid, stock / half / maxed / missiles / scatter, seconds (12 seeds) | 111 / 74 / 52 / 49 / 128 | 98 / 68 / 61 / 57 / 91 |
| Taken from its small guns, the same five | 218 / 109 / 94 / 94 / 234 | 195 / 101 / 86 / 86 / 94 |
| The Bastion's raids, the same five, seconds | 151 / 104 / 98 / 96 / 130 | 152 / 104 / 98 / 96 / 130 |
| Small-gun cover close in, landed a second (`coverlanded`, 8 seeds): braked / drifting | 1.65 / 1.55 | 1.53 / 1.23 |
| GPU, High, ms a frame (limit 12): battle / full battle / raid / raided close by | 6.4 / 7.2 / 6.1 / 6.3 | 6.3 / 6.7 / 6.1 / 6.6 |
| GPU, High: broken up (`wrecked`) / both ships burning (`falling`) | 5.3 / 5.8 | 5.5 / 5.7 |
| Its mesh built, ms (in Node, a second time) | 35 | 91 (the Bastion 73) |
| Its lines of fire read as the game loads, ms | 11 | 31 to 35 |

Average hands are in the aim for either navy, and weak hands for the Compact. **Weak hands for the Hegemony are not** (15%), nor were they with the old ship.

### What must not be lost, row by row (the Talon)

"Holds" means the row's tests pass on this ship.

| The design's row | Now |
|---|---|
| Raid: parts, numbers, hull points, sections | Holds |
| Raid: the steps in order, and on the screen | Holds |
| Raid: sections in any order, thirteen things break; a fallen section goes dark, slows and rolls the ship | Holds |
| Raid: fighters bay by bay, the hurt repaired aboard; crippling | Holds |
| Raid: the shield and its emitters | Holds: the emitters are in wells now, under shutters that draw back for a fight |
| Raid: times and damage taken, in their bands | Bands hold (`raidband`, `curve`). **Not level with the old ship** for a maxed pilot and with missiles (above) |
| Battle: the `NEXT` mark | Holds |
| Battle: main batteries, 6, damage and rate, lanes, flank places, turrets | Holds |
| Battle: the lift to 75° (was a gap) | Holds: `batteries` asks the rise, the clear lines, and the same damage and time between broadsides with the barrels raised, of both ships |
| Battle: batteries with nothing to fire at; repairs and crews; opening from your bay; the jump in and away | Holds |
| Battle: it steers clear of planets and rocks | Holds, but it takes 420 s to pass a planet dead ahead where the old ship took under 400: its stern is wider than its bow. The test allows 450 s and asks besides that it never slows under 5 once under way |
| Battle: your squadron covered by its small guns | Holds; bolts landed are measured by `coverlanded` only (the gap stays) |
| Battle: the hull is cover and can be flown into | Holds |
| Battle: a Grafter tears guns off; cruisers keep station | Holds |
| Aboard: bays, wingmen called home, prices, repair and swap, orders, the rescue shuttle | Holds |
| Capital tab: four kinds, three levels, damage that stays, the dock's picture | Holds |
| Capital tab: what is bought stays bought | Holds: the save names the side, not the hull. **No test opens an old save into a battle with the new ship** (the gap stays in part) |
| Capital tab: every upgrade and where it stands | Holds: shown, clear of bays and guns, dark when broken, and gone with the shell it stands on (`capitallook`) |
| Its life; its page and card; its music | Holds |
| Its cost: the frame, its depth, no hitch as it loads or breaks | Holds (`capitalperf`, `fleetperf`, `capitaldepth`, `talondeath`) |
| Death in a raid, moment by moment; six pieces | Holds (`talondeath`, `capitalfinisher`, `capitalfinisherview`, `capitaldamage`) |
| Death in a fleet battle: the core, the finisher, the last shells | Holds (`talondeath`, `battlefinisher`, `battlefall`, `capitalcripple`) |
| A film of the whole death, raid and battle, beside the old one | A film of the ship (60 s) with its raid death; **no battle death in it, and not beside the old one** |
| One picture or film of each row | **Not done** |

### Open (step 4)

- The shut shutters and the solids differ at rest (above): mended below, "Built: both ships balanced".

## Built: both ships balanced

The two ships were tuned one at a time; this is the one balance of both. Plan: `docs/superpowers/plans/2026-12-26-navy-balance.md`.

### Why a weak pilot did worse than nobody

**They were two different battles.** `fleetwar`'s `unaided` has no named pilots on either side; every pilot's battle has two mates and
the rival's squadron, whose strikers do seven times their guns' damage to parts and land about 4,400 to 5,400 on your capital's a battle. The
tool now has an `idle` pilot, who does nothing in the battle the others fly. Over the same 120 battles (seeds 1001 to 1120), before any change:

| At the stick | Compact | Hegemony |
|---|---|---|
| `unaided`, no squadrons (60 battles) | 75% | 20% |
| `idle`: the pilot's battle, nobody flying | 2%, margin -0.284 | 0%, margin -0.271 |
| weak | 30%, -0.151 | 12%, -0.178 |
| average | 51%, +0.003 | 54%, +0.019 |
| strong | 92%, +0.407 | 100%, +0.611 |
| weak, the rival squadron left out (60) | 100%, +0.236 | 93%, +0.111 |

So any pilot is worth a great deal beside nobody, for either navy, and `unaided` is never to be put beside a pilot. (The harness never lets a
pilot die, so no death decides anything.)

### Why weak hands did half as well for the Hegemony

**The Talon swallowed their fire.** The weak pilot shoots at the nearest thing, shut or not. Over 20 battles a side (damage after the two
fifths a battle takes of yours):

| A weak pilot's fire a battle | For the Compact, at the Bastion | For the Hegemony, at the Talon |
|---|---|---|
| Did a part harm | 2,691 | 667 |
| Lost in a ring's shield | 0 | 2,014 |

The average pilot, who picks what is open, lost 3. The Bastion's guns stand open (only its bays shut); the Talon's guns, fire control and
bays lie under its rings.

### The rule

**A hit on a battle capital's closed part lands on what keeps it closed** (`capitalraid.js` `keeperOf`, the world's `hurt`): the nearest
standing emitter of the ring over it, or the battery over its shut door. It holds for you, your mates, both fleets' heavy ships and the
rival's strikers, on either ship. The owner's rule is that cover slows and never stops. The hit that breaks the last emitter goes no
further; one blast, or one slug that pierces, hurts a keeper once, whatever it keeps closed; a breach goes on the keeper too, an acid's
burn does not. The shot now sparks as one that did harm, where it was the grey puff of one that did none. Half of the hit was tried first
(120 battles, weak hands for the Hegemony 21%), then all of it (30%, the same battles); both before those mends.

| Won of 240, and the mean margin, fresh seeds 3001 to 3240 | Compact | Hegemony | Asked |
|---|---|---|---|
| weak | 63 (26%), -0.171 | 71 (30%), -0.093 | about 30% |
| average | 114 (48%), -0.031 | 136 (57%), +0.044 | 50 to 55% |
| strong | 227 (95%), +0.412 | 240 (100%), +0.611 | about 70% |
| nobody at the stick (`idle`) | 4 (2%), -0.310 | 0, -0.287 | less than any pilot |

Weak and average hands are in the aim for either navy. (Flown before the last mend of the review, that a piercing shot meets a closed part
once; no scripted pilot flies such a gun, though a mate or a rival may.)

`improvedwins`, 384 battles, as built then fully improved: Compact 53.1 then 56.8%, Hegemony 55.2 then 65.9%, both within their limits (12 and 16 more in 100).

**The strong pilot still wins nearly every battle**, as before this and with the old ships. With the least a hurt capital's guns fall to
raised from 0.5 to 0.75 and 0.9 (`GUN_FLOOR`), 16 battles a side, it won 15 and 16 in both, by less (+0.31 / +0.52, then +0.25 / +0.45). The
fleet war's build tried thirty mixes with the same end. It does parts about twice the harm a weak one does, and a number that brings it to 70%
takes the average one's battles too. It wants something new that answers a lead, such as the rival's crews mending what you break as yours can:
the owner's to decide.

### The raids: hard in their own ways

Twelve seeds at sector 8, seconds to cripple, then what the pilot took from all of it (small guns alone):

| Ship | Talon | Bastion |
|---|---|---|
| stock | 98 s, 356 (195) | 152 s, 359 (125) |
| half | 68 s, 195 (101) | 104 s, 203 (78) |
| maxed | 61 s, 164 (86) | 98 s, 218 (70) |
| missiles | 57 s, 141 (86) | 96 s, 199 (62) |
| scatter | 91 s, 577 (94) | 130 s, 631 (148) |

The Talon is 30 to 41% shorter and a stock pilot takes half as much again a second there; the Bastion is a longer grind, more of it from its
fighters. A stock pilot pays the same for either; a maxed one pays a quarter less at the Talon. `raidband` is inside every band for both, and no
fleet battle's share asks for more, so **no small gun changed**.

### The shutters

At rest the Talon's shutters also draw back whenever you are within 900 of its hull (`WATCH_RANGE`, the range at which a foe opens them;
`capitallife.js` `drawnBack`), which the fastest boost takes four seconds to cover and they take 2.5. As the ship is first drawn they lie
where they should already. Shut beyond that, and always in the dock's picture. The sim knows nothing of it.

### Open

- **The strong pilot's share** (above).
- **The late frame as a shell tears early in a fleet battle** (24 to 35 ms): read, not measured again (the machine was busy with other
  work) and not mended. The torn shell is made ahead a step a frame, but nothing sends its buffers to the GPU before the frame it tears in.
  The next thing to try is to draw it once, unseen, as it is made.
- **A raid keeps its old rule**: a hit on a closed part there does nothing. The same rule in both would be easier to learn, but would move the raids' bands.
