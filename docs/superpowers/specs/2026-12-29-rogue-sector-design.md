# The rogues' sector: their littered space, and the Breaking Shore under it

**29 December 2026; the owner answered its three questions that evening.** *(Owner)* marks the owner's word, *(Proposal)* what they have not spoken to, *(Open)* a question for them. Every figure is a first one, to be measured in its PR.
Pictures and their models: `docs/mockups/rogue-space/` (`rogue-space.jpg`, `breaking-shore.jpg`; `run.mjs` draws, films and times them).

The owner's words, in order: "The space should just be littered space. I don't want you to construct a town out of it?" "I like the planet. I don't like how it's all so gloomy. / Same for the sector, too yellowy gloomy. I like thin and your idea of rogues working on things as well as a couple thick pieces." "Breaking shore - option C. / Rogue space B - fill it up more without being messy." Of space in general: "Can we reduce the rock pebble effect a bit? It now looks too messy in space."

**In short.** A sector the rogues hold: big ships come apart, adrift over a blue world, with the gangs at work on them; below, a shore where ships are run aground and cut up, at sunrise. You may take it or pass it on the route. The prison barge is its boss.

## 1. How it comes into a run

- **A route card, "Rogue space", from sector 5** *(Owner: "Yes to sector 5 onward")*. You may take it or pass it *(Owner)*: another way on is always dealt beside it. At most once a run; first odds one route in four.
- Of its three layers one is the space, one the shore, one the boss; space only when the run has had its planet.
- Every rogue carries a bounty (`ROGUE_BOUNTY`), the gangs' ships too, and what they were hauling. *(Ruling, PR 4)* Its waves' ships pay 0.45 of theirs, so that a minute here pays a little over a minute elsewhere.
- **The prison barge is its boss.** It gets a spec of its own; here it is only named.
- Built as an environment of its own beside `ENVIRONMENTS` (`src/gen/scene.js`) with a territory kind `rogue` (`src/sim/territory.js`), its card drawn from a stream of its own, so no run dealt today changes. `raiderSide` already gives the rogues.

## 2. The space

- *(Owner)* Littered space, no town. Sky B, over the shore's own world. Fuller, not messy. Thin, with a couple of thick places. Not gloomy, not yellow.
- **How it stays tidy** *(Owner: "Yes for fully space", to "2, clearly fuller" on the sheet)*: no piece lies alone. Every great piece is part of one ship come apart: its bow, rings, frames and engines in line, a little out of true, in that ship's one paint. Five such ships (four in the mockup), one great wreck half stripped, six whole hulks far off and pale. Small scrap only at a fresh cut, at most five pieces to one. No pebbles, no even sprinkle.
- **Lanes:** at least 250 open between one ship's line and the next, and one lane right through from where you come in. *(Ruling)* The generator lays the lanes first, then the ships beside them, and throws away a layout whose lanes are not clear.
- **Two thick places,** each a ship whose rings stand close enough to fly through (54 clear either side of the middle).
- Each sector draws its own: which ships, where, their paints, where the gangs are.

## 3. What is solid, and what can be shot

- **What you see is what you hit.** A ring is a hoop of spheres with its middle open, a bow and a hull a chain of them, as the wreck field's hulks are (`src/gen/hulks.js`); a loose plate one flat box of three.
- Great pieces stop shots and ships, and never break. **Loose things break** *(Proposal)*: plates, tanks and girders as asteroids do; a tank goes up and hurts what is near, yours and theirs alike. A plate on a crane's hook or under a carrier drops if its line or its carrier is shot.
- Cover slows a fight and never blocks it: no place in the sector is out of reach from more than two sides, and no fight needs you to hide.
- Far hulks are sky: never reached.

## 4. Who fights there

- The rogues' own: darts, strafers, gunboats, and from sector 8 Reavers, by the waves' usual weights. No creatures of the field *(Proposal)*.
- They come **out of the wrecks**: a wave starts behind the great pieces and through the rings, not from empty space.
- They fight the whole squadron: small guns at whoever is near or hurting them, the player first; what is big says whom it is meant for.
- **Any order, any weapon, any ship can win.** Going round the thick places is always open.

## 5. The gangs, and what they do when shot at

*(Owner: "Sure work crew leave alone.")* Left in peace they leave you in peace. What each does once stirred is a proposal.

| Who | At work | When you shoot at one, or come within 120 |
|---|---|---|
| Cutters, two or three to a cut | a beam from the nose, sparks, a lamp | they drop the work: the cutter is a short, strong beam now, and they fly at you as plain raiders |
| Tugs, two on lines | haul a ring of hull across the lanes | they let go: the ring drifts on along its way, solid, slowly; the tugs run, then join the next wave |
| Carriers | a plate from a wreck to the hauler, and back | they let the plate fall and run for the hauler |
| The hauler, under the crane | takes plates on | it casts off and leaves. Stopped before it is gone, it pays as a freighter does |

- Left alone they go on working and count for nothing: the sector is cleared without them. Those you stir are not taken off the waves: one gang at a time, at most three ships.
- Every one of them is going somewhere: no rings, rows or strings of lights.

## 6. The Breaking Shore

- *(Owner)* Light C, just after sunrise. Finished as: the sun low over the sea, gold on the hulls, long shadows inland, rose round it and lilac to clear blue behind, the wet sand a mirror, the moon still up. The night is drawn too and is used only if a run comes there at night *(Open)*.
- Ships aground in a row along a bay, their engines to the sea; one open from end to end, to fly through; behind them the huts, winches and cranes of those who cut them up.
- **The fights** *(Proposal)*: rogues come along the row from both ends and out of the open hulls; two or three yards with guns on the hulls' backs are the ground targets, each where you can come at it from the sea or from inland; the last wave goes for whoever is over the sea.
- **Who lives there is left alone:** huts and boats are scenery that cannot be hurt and pay nothing.
- Solid: ground, hulls, cranes' masts, chimneys. Not solid: cloth, flags, chains, smoke.
- A biome of its own, `shore`, met only in this sector.

## 7. What it may cost

- Limit: 12 ms a frame on High in every scene, `npm run gpuframe`.
- **Measured, the mockup** (1728x1000 at 2x, frames back to back as `gpuframe` does, the machine busy, load 8 to 12, old and new taken in turns; best, median): the space from your seat 5.2, 5.4 (the round before 5.7, 5.9); in a thick place 5.2, 5.4; the shore from above 6.7, 6.8 (before 9.2, 9.4); inside the hull 6.2, 6.3. The dearest moment of the film 6.8, 7.0. The game's own scenes in the same minutes: space 6.2, a city 8.3. The 13 to 21 ms told of the round before came, as far as can be told, from a timer that waited between frames, so the GPU slowed down: the same scenes read 5.9 and 9.4 this way.
- Not in those figures: the HUD, a full wave, shots and blasts, the squadron. Room is left for them; PR 1 and PR 3 measure with them.
- **How:** every kind of piece one instanced draw, near and far; far ones with far fewer triangles (a great hull 1,900 for 22,000); stars as points and the sky painted once; every lamp worked out once into one small volume of light, so any number costs one read; shadows drawn once.
- Low: the volume of light and the shadows off, scrap halved. *(Not measured.)*
- Loading: the shapes are cut once and kept. The mockup's building is not timed; the limit is 300 ms on top of a sector's own.

## 8. The PRs, in order

1. **The space:** the pieces, the lanes, spheres and drawing, as an environment met by a debug key only. `shot`, `gpuframe`, `modelcheck`.
2. **The gangs:** at work and stirred, their ships on the raiders' own AI. The bands held.
3. **The shore:** its ground, hulls, light, yards; the way down.
4. **The card:** the territory, its odds, waves out of the wrecks, bounties, words for the squad. The curve and economy measured over many runs.
5. **The prison barge:** by its own spec. Until it is in, the sector draws its boss from the usual ones.

## 9. Open with the owner

1. Does the shore have a night as well? *(My pick: sunrise always, at first.)*

## Built

### PR 1, the space (branch `rogue-sector`)

- **Tab+Home** makes this sector the rogues' space, laid out anew each time. No seed deals it: `ROGUE_SPACE` is none of `ENVIRONMENTS`.
- `src/gen/roguespace.js` lays it out: the lane first, then the ships beside it, a layout with a fault thrown away (about one in six; 5 ms a layout). `src/gen/roguehull.js` says where each hull has plating, frames and decks; `src/gen/roguesolids.js` reads the solids off it, and the drawing is to read the same.
- **250 open** is measured from plate to plate, not from line to line, and the same across the lane.
- **Fuller than first laid out:** five ships come apart, not four (the fifth on the side you came from), 27 or 28 great pieces to the picture's 21, a line's rings and frames 30 to 42 apart. Of the view from your seat the pieces cover some 22 in the hundred, as the approved picture's do from the same place (23).
- **Hidden from two sides at most:** a ring's back and keel have had their plates taken, only the frames left, so inside one you can be shot from above and below and from both ends. What is shut (a bow, an engine block) stands 120 to 150 off a plated ring, for the same reason and for room to turn out; beside bare frames, which hide nobody, 44 to 56, so most ships have frames there.
- **The mockup's three lone wrecks are left out:** section 2 says no great piece lies alone. More frames, plates and a fifth ship fill their places.
- **Within the arena:** the mockup's two far ships lay past its edge (1600), so both lie nearer in. The thick one ahead lies over or under your lane, not across it.
- A loose thing is a box (`box` on its rock), as tough as a rock half as big; shot apart it leaves nothing. A tank's blast (75 across, 70 at its middle) hurts everyone near, your wing too, and sets off the next. A missile of either side breaks one.
- The great pieces' spheres, some 2,500, are laid in the obstacle grid once for good (`fix`), not with every rock that breaks.
- `litter.work` holds the places for the gangs (PR 2): a cut on each ship and a berth beside the great wreck.
- **Great hulls keep clear:** a capital, a cruiser and a boss are placed clear of every great piece (the ball round each counts as a planet does), and a capital and a cruiser stay clear. A boss flies as among a wreck field's hulks and may graze one, 12 deep at most in the runs watched. A boss's drones, a capital's tug and a comet meet them as they do hulks (`sim.greatPieces`).
- **The drawing** is `src/gen/shipkit/litter.js`, off the same hulls as the solids; `src/render/rogueview.js` draws it, `src/render/roguesky.js` the sky. One paint for all of it, lit by the sun and the world below and by no light of the scene's; the sun's shadows a depth picture drawn once (2048 square), the great pieces' only: a loose thing may be gone the next moment.
- **One world under every rogue space**, the approved picture's: it is the shore's own.
- **What is bright is held under what glows:** a wall in the sun and a cloud reach 0.7, the bloom begins at 0.72, so only shots and engines glow.
- **No volume of light yet:** it held the gangs' lamps, which are PR 2's, and how open a place is to the sky. *(Ruling)* **Low does not halve the scrap:** every piece of it is solid here, so one left undrawn would be hit unseen. On Low the shadows and the fine rust are off.
- **Measured** (M2 Pro, `gpuframe`, a full wave, your squadron and their shots; best of two, load 4 to 5): from your seat 4.9 ms, in a thick place 4.9, from afar 5.0; Low 1.3. A wreck field in the same minutes 4.6 and 1.0.
- **Loading:** the shapes and the litter 180 ms the first time in a page and 1 after, in steps, the longest 26 ms; the layout 6 ms (30 at most over 150 seeds). Five jumps, four of them into it: no frame late on arrival, one lost of all of them, as its card is picked.

### PR 2, the gangs and who fights there (branch `rogue-gangs`)

- **Where they work** is laid out with the space (`src/gen/roguework.js`): four gangs of cutters (three, two, two and two), each on a cut of a ship of its own, going from place to place along it; two or three carriers, each on a way of its own between a cut and the hauler; the hauler under the crane on the great wreck's back; two tugs with a ring of hull on a clear way of 700 or more. None works or passes within 220 of where you come in.
- **The hauler is the freighters' tanker**, as the approved picture had it: radius 170 (some 320 long), 205 under the crane's tip, the plate coming down to just over its globes. It is hit as it is drawn (`tankerSolids`), ships are pushed out of it, and stirred it flies the laid way without shying. *(Ruling)* The crane's jib is 190 long (it was 128): under the shorter one the tanker fouled the great wreck in every layout from radius 135 up. The crane is the rogues' hazard yellow, its winch house and weight dark. Layouts over 200 seeds are found as before (1.06 tries, at most 2, 187 at the first).
- **At peace a gang is on no list of ships** (`src/sim/roguegangs.js`), so nothing aims at one, locks it, marks it or counts it. Your wingmen's shots, guns that aim by themselves, and a missile sent after somebody else pass them by; a mine lies still under one. A tank set off beside one by any shot of yours counts as your fire, a drone's stray one too.
- *(Ruling)* **What stirs one:** you within 120 of one of its ships for 1.2 s, or nearer than 25 at once; or your own fire having done 35 in the hundred of one ship's shield and hull within 3 s. Less than that is shrugged off and does no harm, so a shot gone wide past a raider starts nothing. Once it is an attack, all of it counts. The comms say so once, the first time you come within reach of a gang.
- **What each does then** is section 5's table. One gang fights at a time; another you stir runs behind the great wreck and holds its fire till the first is done, and then comes. Tugs come back with the next wave, or a minute later where none comes, and wait their turn too. Carriers get aboard the hauler and are gone; if it has left before them, they take their plates back to the cut and wait there. The hauler leaves by a clear way out; stopped, it pays what a freighter saved does. Those stirred pay a rogue's bounty as any does, and hold up no wave.
- A stirred cutter's beam reaches 85, burns 0.8 s and rests 2.6; it goes for whoever of the squadron is before its nose.
- The ring is solid under tow and as it drifts, 45 s till it has lost its way. The tugs wait for a great hull across it. A plate let fall is a loose thing like any other.
- **Who fights** (section 4): darts, strafers and gunboats, each from the sector that first has it, and a raid or a Reaver of theirs as in open space. They come from behind one of the great pieces nearest to you, or from the far side of a ring and through it; none jumps in. No other sky's waves move (`simtrace` against the base, no scenario different).
- **How hard:** *(Owner: "It's okay if it's harder.")* Waves are a quarter larger than elsewhere, with up to two gunboats each (since PR 4 one, or now and then a watch of seven). Darts and strafers alone were too easy, however many came: they hit little among the wrecks. Measured with `clears.mjs` in sectors 6 and 10 over 72 seeds each, as wins of 48: a good pilot 36, an average one 12 (with a navy's mix, 32 and 9 over 24 seeds). Over 24 seeds alone the average pilot's figure swings between 7 and 18.
- **The light of their lamps** is one small volume (`src/render/roguelamps.js`), each cell holding how much there is and which way it comes from: one read whatever their number; off on Low.
- **Nothing comes in as you near it:** *(Owner: "Why do I see things being rendered in as I get close?")* PR 1 drew a far piece plainer and swapped it in a frame at some 600. Every piece is now drawn whole at any distance and the plain drawing is gone. `gpuframe --nearing N` looks for any such change in any scene.
- **Measured** (M2 Pro, `gpuframe`, High, a full wave, your squadron, their shots and the gangs; best): from your seat 5.8 ms (4.9 before), in a thick place 5.5 (4.9), from afar 6.1 (5.0); Low 1.7 to 2.0 (1.3 to 1.4). Of that the pieces drawn whole at any distance take 0.1 to 0.4.

### PR 3, the Breaking Shore, first half: the place (branch `rogue-shore`)

Its fights (guns on the hulls, waves along the row) are the second half, below.

- **A ground of its own**, `shore` (`src/gen/shore.js`), on none of the lists a planet is dealt from: it is met only under the rogues' space, by a run whose field `rogue` is set (debug Tab+Home; the route card is PR 4). The game's own descent goes down to it, and its climb back up.
- **The world below is a body** at last, since a descent needs one: as wide as the painted sky shows it (0.925), its ground 2400 under the space's edge and its air 1350 within it. It is not drawn a second time: its sky works out from where the eye is how wide it stands and which of its painted ground lies where, so it grows as you come down to it (67.7° to each side in the middle, 75° at its air), with finer ground drawn in as you near it. The littered space is laid out the same with it as without.
- **Laid out by seed:** the water's edge winds about x = -330, so that you come in over the sea with the row to your left. The open hull lies along the beach. To both sides of it go eight others, 4 kinds by turns, sterns to the sea, on past where anyone can fly. Three old wrecks lie inland. A layout with a fault is thrown away and drawn again (2.2 draws a shore on average, 20 ms, 58 at most over 200 seeds).
- **What you see is what you hit:** the hulls' solids come from the shapes they are drawn from; what stands about them has balls in `STANDING`, held to the drawing by a test; a load on a crane's hook is solid. *(Ruling)* Cloth, cord, chains, lamp posts, awnings and masts are not: nothing meets them.
- **The hulls new as solids** (`whole`, `ribs`, `nave`) have a ball only where a frame is drawn. The space's own pieces still have a few balls where none is, and the `half` ship's engine bells have none. Both are better put right, but that moves the space's fights: in one test run a dart then starts in the open, as `findBehind` finds no wreck between 300 and 900 off. Left for a change of its own.
- **The light** is always the one: the sun's way, the sky's and the air's colours are the approved picture's. *(Ruling)* The shade is a third brighter than there, for "I don't like how it's all so gloomy". Its hulls and huts, sand and sea are lit by their own shaders; the scene's sun is for the ships alone and casts nothing.
- **Drawn whole:** the ground is one mesh, every kind of thing one instanced draw, from the first frame and the same at any distance. The paint is the space's (`src/render/roguepaint.js`, shared).
- **Measured** (M2 Pro, `gpuframe`, High, a full wave, your squadron and their shots; best): coming in over the row 6.3 ms, low along it 5.5, inside the open hull 5.7; Low 3.2, 1.8 and 1.9. The budget is 12.

### PR 3, second half: its fights (branch `shore-fights`)

- **The yards are the surface's targets** (`src/sim/yards.js`), two or three by the layout, in place of the ordinary sites, props, convoys and airfields: none of those stands there. A yard is a whole hull, up to four guns along her back on mounts welded to it, and the ship's **own reactor** on the sand before her bow, which feeds them by a cable you can follow up her side.
- **The reactor is what to break.** *(Ruling)* It is one plain thing with a light in it, it says why the guns die with it, and where it lies it can be shot from inland, from along the sand to both sides, and over her back from the sea. The test holds each of those ways open for forty layouts. Its hull is big, and no shield covers it, so any first gun does.
- **Guns** (5 and two more each five sectors, four to a yard at most): flak amidships on each yard, a battery over its reactor, then those, popups and flak batteries as they fall, from the sectors they first stand anywhere. *(Ruling)* The yard farthest out has its battery in sectors 7 to 9 only: before them another gun stands there, from 10 a flak battery, as a desert's batteries grow fewer too while other guns come in. They wear one navy's paint, and with two yards or more both navies' are there. Flak and batteries look four times a second for whom they can see, you or a wingman, whoever hurt their yard counting as nearer; pop-ups and flak batteries pick a mark for each attack, as they do anywhere. What a hull hides, none of them fires at. The beam tower is left out: its beam ends only at the ground, and would go through hulls.
- **Broken, it stays so:** its guns go dead one after another, half a second apart, and pay nothing; the drum lies in two with fire in it, smoke stands over it and over her back, and the guns hang down her side by their chains.
- **Waves** (`src/sim/shorewaves.js`): darts, strafers and gunboats, by six ways the layout keeps clear: over the backs and over the water from either end of the row, and out of either mouth of the open hull. A group sets out over 1100 from you or out of your sight, flies in along its way, and fights once it is within 480 of one of you, is hurt, or is at the way's end. No more than two gunboats are up at once, as in a wave of theirs in space, and darts come in place of a third: they gathered, up to seven of them, over whoever felled none. With one yard left, whoever of theirs is up turns on whoever is over the sea, and a last wave of a group of each kind sets out, each as soon as the sky has room for it and nothing else before it; those go for whoever is over the sea too, for 14 s. The comms say so.
- **Ships find their way round** (`src/sim/greatguide.js`), here and in the space above, where the cause was the same: a ship made straight for its mark and was pushed off only as it was about to hit, so with a plate square between, the two undid each other and it hung there shooting. Now while something that never breaks hides its mark it is led the clear way that turns least, holding its fire. It keeps to a way it is on rather than turn about, and slows for a wall it has yet to turn from. In the space (`amongwrecks`, sector 9, 10 seeds, 60 s) a gunboat stood 37.6 s against a plate before; after, none did, with fewer crashes, 0.14 a minute for 0.26. On the shore nothing stood still. What a ship touches shuts only the ways into it, and from a dead end it is led back out.
- **Nobody hangs on a hull.** *(Mended at the cause)* Over a planet a ship come to rest in a dip between plates could never leave it, yours too: with no speed there is no lift, the fall it no longer made held its nose down, and its engine gave nothing against the last of that. Now what never breaks bears a ship lying on it as its wings would, and the engine starts it along its nose (`stepAtmosphere`, `held`). Only a face that looks up bears one: against a wall it sinks as in the open. It holds on every planet, for what never breaks among the obstacles (not a sky fortress, an airfield or a base, which are solid another way); a slow ship that keeps its nose down into such a face now rests there till steered off. None of `simtrace`'s 161 fights changes by it.
- **Difficulty**, scripted hands, 48 flights each (seeds 1 to 48) beside a desert's of the same sector: seconds to the end (mean), then shield and hull lost (median).

  | Hands, sector | Shore | Desert | Lost, of the desert's |
  |---|---|---|---|
  | weak 5 / 8 / 12 | 140, 329 / 157, 618 / 180, 587 | 118, 335 / 176, 723 / 227, 625 | 0.98 / 0.86 / 0.94 |
  | average 5 / 8 / 12 | 106, 192 / 123, 471 / 146, 461 | 90, 209 / 125, 410 / 144, 401 | 0.91 / 1.15 / 1.15 |
  | good 5 / 8 / 12 | 58, 73 / 73, 214 / 90, 188 | 57, 88 / 83, 297 / 93, 194 | 0.82 / 0.72 / 0.97 |

  All 432 end. It was the easy surface before, a good pilot losing 0.3 to 0.5 of a desert's: each yard's battery, which does most of the harm there as in a desert, stood by the stern, 870 from the reactor, and fires 600 far, so it never reached who came for that. Medians of 48 swing by a tenth and more with any change: the good pilot's at sector 8 read 0.67 to 0.72 over the last few, and 0.75 over 144 flights just before the last. At sector 8 every first gun tried wins all of 24 flights (pulse, scatter, rail, needle), and so does the Mattock, the slowest ship. The reactors have 3000 hull between them before the sector's growth, where an ordinary surface's targets have some 1300, because they stand in the open and no dome covers them.

### PR 4, the card (branch `rogue-card`)

- **The deal** (`src/sim/run.js offerRogues`, its numbers in `src/sim/roguecard.js`): last of all on a stream of its own, it takes the place of one of the route's ordinary solo cards; nothing else on any route moves (`tests/tools/rogueruns.mjs --base`: 66,000 routes of 6,000 runs beside the base's, none different but in the card itself).
- *(Ruling)* **Only beside an ordinary way on:** a sector flown alone or with a squadron that is no raid, incursion, fleet battle, duel, battle on the ground or objective. A route without one holds no rogue space, and a story's sector is never taken for it. So one route in four that *can* hold it does, some 17 in the hundred of all from sector 5.
- *(Ruling)* **Once a run is once offered:** passed by, or redrawn with the gate key, it does not come again. Offered by sector 5, 8 and 12 to 20, 55 and 75 runs in the hundred (a navy's pilot 17, 45, 64; the Bloom's 24, 66, 87; no side's 23, 62, 84).
- *(Ruling)* **Two waves in space,** the shore, the boss, always one, from the usual ones till PR 5. Just after a planet it is the space alone with an ordinary sector's waves. A run that begins at sector 4 or later is dealt none among the sectors it skips.
- **Its territory** is of a kind of its own, `rogue` (`ROGUE_HELD`), and says by itself what the sector is. No twist, jump trap, dead ship, distress call or space event comes there.
- **The world below pulls nobody and shuts no wave out.** *(Mended at the cause)* Since PR 3 made it a body, over the shore every ship was dragged into it at some 590 a second squared and no wave ever came: both went by a share of its width, which is 29,600. Now a body says how near anything may be put (`clear`: for this one its air) and whether it draws (`draws`: this one does not). For every other body both are what they were.
- **On the map** a world with its boss and the rogues' yellow cross, on no one's side. Its card's lines fit the narrowest page in one line each.
- **Words:** a line as you come in, one as you come over the shore on what feeds the guns; the crews' two are PR 2's. The run's summary names no sector's kind, so it has none of this one; the reactor's page in the encyclopaedia says from which sector.
- **Bosses among the wrecks:** each of the usual ones flown at for 100 s twice, there and in open space: none hangs or stops there that does not elsewhere.
- **What killed whom before** *(measured by leg and by who shot, `roguepay.mjs --each`)*. In its space, the average pilot: gunboats did 58 to 75 in the hundred of the harm, two to a wave, holding 220 off to a side while he took three to four times as long over each as a good one, who had each down before the next bore. The Reaver did most of the rest. The shore cost both about what another ground does. A good pilot lost next to nothing in the space whatever number of darts and strafers came. In ordinary sectors, what kills good hands is seldom the usual wave (9 in the hundred without it): it is the bounty twist's ace, a gunboat, who downs them in 44 of 47.
- *(Ruling)* **A wave has one gunboat, but in some sectors one wave opens on a watch of seven** (`run.js ROGUE_WATCH`), plain ones, one and then two by two, each from behind a wreck with none of them at it still, all out within some six seconds: three sectors in ten at sector 5, a fortieth more each sector, nine in twenty from 11. It is never the wave a raid comes in. The comms say so in one line, before whose ground it is. Fewer do nothing to a good pilot (three down him 3 to 8 times in the hundred, five 12 to 27, seven 22 to 55), and the average one falls to three in 63 to 88 of a hundred, to seven always, so many seldom is what both can meet alike. **It is beaten in the slowest ship and with any first gun by drawing off while the shield fills:** good hands who do won 63 of 64, with the Mattock, scatter and needle too (`tests/roguewatch.test.js` holds three); those who only fly at it and shoot win half with the pulse and next to none with the needle or in the Mattock.
- *(Ruling)* **Pay.** The money was in the kills and the bounties of its waves: they come straight at you and fall within one another's combo, where other sectors' have to be hunted down. Each ship of its waves now pays 0.45 of its points and of its bounty (`ROGUE_PAY`; a plain rogue 4, a Reaver 72). The crews' ships and the hauler pay in full. The shore paid a little under 0.6 of what another ground does, its guns dying unpaid with their reactor, so a reactor pays 1800 for them too (it was 600).
- **The shore is flown as it was:** its fliers keep the mix and the two gunboats at most of PR 3 (`SHORE_CAP`).
- **Flights that never ended** were the test pilot's, in rogue space and more often in ordinary sectors: he trailed a ship that turned with him and never hit it, never braked for one that all but stands, and held the boost empty with leeches on his hull. `roguepay`'s hands now come round again, brake and let it fill (`handskit.js`, `tires`; no other tool's or band's hands changed). No flight on the card is endless since; what is left in ordinary sectors is an average pilot after an ace or a minelayer that outflies him.
- **No band flies this card:** the curve's sectors are a navy's or the Bloom's, never rogue ground. `tests/roguecard.test.js` holds the above loosely by a cheap measure from the plans alone (how long each wave's ships take to shoot down, by the threat of those up meanwhile, beside an ordinary sector's), and what its kills pay.
- **Loading:** `jumpframes.mjs --rogue`, three runs: the way in from the route page loses at worst one frame of 67 ms, and its late frames come to 0 to 66 ms a jump more than another sector's (limit 300).
- **Pay and difficulty, measured.** `roguepay.mjs`, Compact, 120 flights a figure, over the shore only beside ordinary planet cards; no boss flown. *Would have died* is the share of flights in which the hull ran out at least once; credits a minute are of the flights that ended within 900 s a leg. Each as rogue / ordinary, then the one over the other. A share of 20 in 120 flights is good to some 4 either way.

  | Sector | Good hands would have died | Average hands | Good hands' credits a minute | Average hands' | Flights never over, of 240 |
  |---|---|---|---|---|---|
  | 5 | 8% / 9%, 0.91 | 44% / 32%, 1.39 | 791 / 699, 1.13 | 480 / 379, 1.27 | 0 / 2 |
  | 8 | 20% / 18%, 1.14 | 56% / 51%, 1.10 | 842 / 721, 1.17 | 445 / 382, 1.17 | 0 / 21 |
  | 12 | 33% / 26%, 1.29 | 64% / 48%, 1.35 | 903 / 839, 1.08 | 468 / 403, 1.16 | 0 / 19 |
  | 6, space alone | 20% / 15%, 1.33 | 50% / 44%, 1.13 | 794 / 627, 1.27 | 445 / 254, 1.75 | 0 / 5 |
  | 10, space alone | 31% / 21%, 1.48 | 60% / 54%, 1.11 | 842 / 694, 1.21 | 413 / 287, 1.44 | 0 / 28 |

  Aimed at: with its shore, average hands dying 1.0 to 1.35 times as often as on an ordinary planet card and good ones 1.0 to 1.4; the space alone, both 0.9 to 1.4; pay 1.1 to 1.35 times. Outside it: at sector 5 average hands a little over and good ones a little under, at 10 good ones a little over, each within what 120 flights can tell; good hands' pay at 12 a little under; and **the space alone pays average hands well over a third more a minute**, since they take twice as long over an ordinary sector's runners, which the scripted ones are poor at catching: a share that brought theirs down would pay good hands less than elsewhere. Flown before the last mend, which only keeps two from coming out at one spot. The ordinary planets were flown by hands that came round again but did not yet brake or shake off leeches (hence most of the 42 never over at 5, 8 and 12).

- *(Ruling, the coordinating session's)* **The card's line "A bounty on every rogue" stays:** every rogue does carry one, though its waves' rogues pay less each than elsewhere.
- *(Ruling, the coordinating session's)* **Average hands earning 1.75 and 1.44 times an ordinary sector's a minute in the space alone is accepted:** they die more there.
- *(Ruling, the coordinating session's)* **Once offered, it does not come back in that run,** taken or passed.

### PR 5, its boss (branch `barge-boss`)

- The prison barge ends it, always; what she does among the wrecks, what it costs and how hard she is: `2026-12-29-prison-barge-design.md`, Built, PR 5. The crews at work leave you alone beside her as before, and no more ships fight at once than ever.
