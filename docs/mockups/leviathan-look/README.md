# A new Leviathan: three to pick from

The owner, 26 December 2026: "let's do the update the leviathan. Honestly it looks very wormy and the attacks are so simple".
Drawings and fights on paper; nothing in the game is changed. State: sent to the owner to pick.

| File | What |
|---|---|
| `ray.js`, `kraken.js`, `breacher.js` | the three hulls, drawn into the ship kit in jointed pieces, posed by `pose` |
| `shapes.js`, `fx.js`, `shots.js` | what they share: laid armour, what flies and burns, the pictures' places |
| `a-ray.mjs`, `b-kraken.mjs`, `c-breacher.mjs`, `line-up.mjs` | the sheets: `npm run round -- <file> <out>` |
| `*.jpg` | the sheets as sent |
| `leviathan-film.mjs` | the film, 51 s: the same with `--film`, or `--stills` first |

The pictures use a lamp by the camera for the sides the star leaves dark (`fill` in `scripts/studio/yard.js`); the game has
none, so an underside will read darker there.

**What holds for all three.** Stages at 100%, 60% and 30% of the hull, as every boss. Figures are first guesses, at sector 8 before
its damage scale, set beside today's: a Prism's crystal 4 and boosted lance 75, an Ironmaw's blade 12, a Maelstrom's beam 40, an
Ovarch's burst 77, today's lunge 95. Aim: 60 to 110 s for a full kit at sector 8, as the Dreadnought; a pilot who dodges loses 40, 50 and 60 of
shield a minute by stage, and next to no hull. Hull about 3,000 (today 1,480), and parts of 150 to 300. **Any part in any order, or none:** a
part lost takes its attack away and passes half its strength to the hull, and the hull can be hurt from the first second to the
last by any gun. Small guns go for whoever is near or hurting it; a big attack goes for you two times in three, else for a squadmate, by the
shared rule (`bossquarry.js`), and its warning points at the one it means. Every warning is seen on the ship and said in the comms, never in the
middle of the screen. No attack needs cover. It never stands still, and never turns on the spot.

## A. The Ray

A winged war beast, 420 across and 460 long with its tail. Its wings beat in a wave from root to tip; its wells are under them, its ports along
their edge, and a jointed tail carries a spear. **About 18,200 triangles.**

**How it moves.** In passes, as a bomber: 135 over you, a wide banked turn 500 out (it takes 6 s, and shows you its whole back or its whole belly), and
in again. It always has way on. It slows to 60 only as it opens its wings.

| Attack | Stage | Goes for | You see, for how long | What it does | How you beat it |
|---|---|---|---|---|---|
| **The carpet** (crosses space) | 1 on, every 14 s | you, or a mate | it lines up 600 off; its wells open and glow: 1.5 s | passes 80 over you and lays 12 rows of charges either side of its keel, 45 apart. They sink to your height, blink 1 s, and go off from the far end to the near: 14 each, blast 24, the last 3.6 s after it is laid | run down the lane under its keel (80 wide); or get out past a wing tip; or climb over it. Charges can be shot: one sets off those beside it |
| **The downbeat** (crosses space) | 1 on, every 8 s | whoever is ahead | wings held high, its ports lit: 1.1 s | the wings come down and 14 ports fire through the beat: a sheet of 28 slugs, 5 each, 260 fast, reach 600, flat and as wide as it is. Its bank is the sheet's | the sheet is thin: go up or down out of it |
| **The spear** (from behind it) | 1 on, when someone sits within 260 of its tail for 2 s, at most every 6 s | that one | its tail lifts and bends to them: 0.9 s | the spear runs out 190 and back along a straight line: 45. Then it lies out for 2 s | break to one side as it lifts. While it lies out, its sheath takes double |
| **The wake** (shapes where you fly) | 2 on, every 16 s | the ground between you and it | its trailing edge runs wet and gold: 1 s | as it banks round you, two curtains of acid hang off its wing tips, 120 high, 9 s long. Through one: 10, and **the acid clings (3 s, no shield back): the one thing kept of the old fight** | over, under, or round the end; a blast or a charge tears a hole in one |
| **The roll** (close) | 2 on, when someone is within 90 of its back or belly, every 7 s | who is there | the far wing dips: 0.8 s | it rolls once: a wing hits for 30 and throws you 60 clear | go with the roll, or off its nose. Its belly turns up: its open wells take double |
| **The stoop** (its own) | 3, and once at 60%; every 20 s | you | it climbs to 700 over you, turns over, folds its wings to a spear: 2.4 s, a thin shadow of it over your ship | falls at 300, and 90 over you throws both wings open: a push of 50 outward, and 30 charges round where you were, going off 1 to 2 s later, 14 each | keep moving across its fall: it steers no more for the last 200. Boost out through the ring before it lights. With its wings wide and slow for 2 s it is the easiest to hit it ever is |

**Stages.** 1: the carpet, the downbeat, the spear. 2: the wake and the roll join; the plates come off its back. 3: a wing tip tears away; it flies
lopsided, its wings no longer beat together, and it stoops; the carpet has gaps where wells have burnt out.
**What breaks:** each outer wing (250: half that side's wells and ports go, and it turns wider to that side), the tail at its second joint (200: no spear, and its back is
open), each pair of engines (150: it passes 20% slower). By hull alone: from its back on any pass; nothing on it covers the hull.
**How it dies.** A wing folds back at the shoulder. It rolls slowly over on to its back, still gliding, and the charges left in it go off one well at a time
from the tip inward, till the last lights the body.
**Hardest to build:** the wing. Hits, the roll and the wells must follow three moving panels; the drawing already poses them, the sim needs boxes that do.

## B. The Kraken

An armoured spear of a hull, 270 long, that swims point first with six jointed arms folded behind it like a shut umbrella: 550 long shut, 520 across with its arms
wide. Two arms carry long guns, two carry great claws, two throw a claw on a line. **About 25,500 triangles**, the most of the three.

**How it moves.** It leaves fast and shut (140, in a straight dart of 400 to 600), brakes by opening, and drifts round you stern first at 40, its arms to you. It comes about in an
arc as it brakes, never on the spot. Every dart is a chance: shut, it cannot attack, and its sides are bare.

| Attack | Stage | Goes for | You see, for how long | What it does | How you beat it |
|---|---|---|---|---|---|
| **The pincer** (crosses space) | 1 on, every 6 s; both gun arms | whoever hurts it most | the two arms reach out level, 500 apart, muzzles lit: 1 s | six slugs in turn, left and right, 330 fast, 11 each, that cross where you will be | they come from two sides in one plane: go up or down. One gun lost: half of it, from one side |
| **The throw** (crosses space, heavy) | 1 on, every 9 s; the claw arms | you, or a mate | an arm takes hold of a rock or a wreck within 250 (else a lump of its own ballast), draws back: 1.5 s | throws it at 180: 45, and 15 from a piece | dodge the one throw; or shoot the rock (80) to pieces in its hand, where it hurts the arm, or on its way |
| **The long line** (from behind) | 1 on, every 11 s; the line arms | you | the claw at an arm's end opens and spins up: 1 s; then the line, plain to see | the claw flies past you, 260 fast, reach 500, stops, opens, and is hauled back along the line at 200: it comes from behind. It takes hold: 20, and drags you 2 s | step off the line; shoot the line (40) and the claw is gone for 15 s. Held: boost straight away and it lets go |
| **The jet** (shapes where you fly) | 2 on, as it darts, every 14 s | what is astern | the arms snap shut in a line, the small bells light one after the other: 1.2 s | the great bell fires as it leaves: a lane 450 long and 40 wide, 30. Slag hangs in it 7 s, 6 a touch | get off its line. The slag lies in a lane, not a wall: over or under it |
| **The swat** (close) | 2 on, when someone is within 120 of an arm, every 4 s | who is there | that arm draws back: 0.7 s | one sweep: 25, thrown 50 | go in under the elbow, toward the hull, or out past the reach |
| **The closing** (its own) | once at 60%, then stage 3, every 22 s | you | it comes stern first, all arms wide, the beak open: 2.2 s | the arms close round you over 2.6 s, then shut and the throat fires down the middle: 80, reach 520. **It is the old coil, kept, and made worth fearing** | out between any two arms until they cross (gaps of 90 falling to 25); or hurt any one arm (100) and it flinches open; or put 200 into the open beak, which takes double: it lets go of everything. Boost is quick, never needed |

**Stages.** 1: the pincer, the throw, the line. 2: the jet and the swat; it darts more, and throws two at once. 3: what arms it has left do two things at a time, and it closes.
**What breaks:** its six arms (220 each) in any order: **each lost one takes its attack with it and leaves a burning stump**, and the closing has a gap there for good. With no arms at all it has its jet, its
beak (a short burst of flame astern, reach 180) and its speed; still a fight, a short one. By hull alone: the sides, whenever it darts, and the beak; no arm covers the hull while they are open.
**How it dies.** The arms open one last time, all at once, as wide as they go, and stop. The fire goes down each from the shoulder, the elbows give way and they drift off; the spear flies on alone, out of true, and breaks at the collar.
**Hardest to build** of the three: six arms that must reach for a rock and close round a moving ship without passing through each other or their own hull, and be hit where they are drawn. The drawing's
poses are few and fixed (shut, half, wide, reach, back, thrown, holding); the game would blend those, not solve each arm.

## C. The Breacher

An armoured whale of a warship, 490 long and 90 deep, flukes 220 across. Its blunt ribbed bow splits, brow from jaw; five gill lids a side; a battery in each cheek; its hunters' harpoons still in its back. **About 13,600
triangles**, the least.

**How it moves.** Heavy: 45 at rest, 4 s to get up to 200, and then it hardly turns. It swings round in a long curve with its flukes beating, dives out of sight, and comes back from where it was not.

| Attack | Stage | Goes for | You see, for how long | What it does | How you beat it |
|---|---|---|---|---|---|
| **The ram** (crosses space) | 1 on, every 15 s | you, or a mate | it turns to you 700 off, its bow glows, its flukes beat faster and faster: 3 s | comes straight at up to 230, through every rock and wreck in its way: the bow 70, and each rock broken goes on ahead as 12 to 18 pieces, 8 each. **The old lunge, kept, grown** | its line is fixed for the last 350: get off it. Rocks between you make it worse, not better; bait it through empty space |
| **The pile** (crosses space) | 1 on, every 9 s | whoever hurts it most | the bow splits, and the pile runs back: 1.1 s | a steel pile 60 long, 420 fast, 40, straight; what it hits breaks | move across. While the bow is split its throat takes double |
| **The gills** (close) | 1 on, when someone is along its flank within 130 for 2 s | that side | the lids lift one after another from the front: 1 s | five gouts of burning steam down the side, 12 each, reach 140, one lid at a time from front to back | drop astern or go over the top; an open gill takes double, and is torn off by 150 |
| **The spout** (from above) | 2 on, every 12 s | where you are heading | three mortars on its back rise: 0.8 s | nine shells that go up, turn over, and come down in a loose ring, 10 each, blast 20, 2.5 s after | keep turning, or close with it: they fall round you, not on it |
| **The river** (shapes where you fly) | 2 on, behind every ram | what follows it | what it broke swings in behind it | the rubble streams after it for 8 s, 300 long, a moving bank of stones, 6 a knock. In an empty sector it sheds its own barnacled plates | fly beside it, or shoot a way through; the slap of its flukes (30, within 110 astern, 1 s of warning) throws the stones on |
| **The breach** (its own) | once at 60%, then stage 3, every 22 s | you | it dives and is gone; the rubble under you shakes, a light comes up through it, the comms say where: 2.6 s | it comes straight up past your nose, 490 of it, 60 if it touches you, stands there on its engines, and falls over sideways through whatever is there, 45, stones flying | go off to one side as the light comes; then get out from under the side it leans to. As it stands it is slow for 2.5 s with its whole belly to you |

**Stages.** 1: the ram, the pile, the gills. 2: the spout, the river, faster rams. 3: the jaw is torn away, the throat stays open and burning, and it breaches.
**What breaks:** the jaw (300: no pile, the throat open for good), each side's gills (200), each flipper (150: it turns wider that way), the flukes (250: it needs 6 s to get up to speed, and cannot slap). By hull alone: the back and
belly take full damage all the time; only the ram itself takes half, from ahead.
**How it dies.** It starts one last ram at nobody, the bow comes apart round its own furnace, and it goes on, slower and slower, rolling belly up with its flukes still beating twice, once, and not again; then the gills light from the front to the back.
**Hardest to build:** the pieces. A ram that breaks four rocks makes 60 stones that move and hurt at once; they must be pooled and capped (64), and squadmates must keep out of them. And its fight needs rocks to be at its best: in an empty
sector it must bring its own.

## The pick, and the doubts

**The Kraken**, if the arms can be afforded: the most varied fight, a boss you take apart in your own order, and a great move nothing else in the game has. **The Ray** is the safest: the best outline at 800, the
least new code, and a fight in clean passes. In the game's list a Ray is nearest to creatures there are already (the skimmer and the veilwing are small rays); the Kraken's opening is a cousin of the Maelstrom's
three arms, though those only bare a ball; the Breacher's split bow is a cousin of the Ironmaw's jaws, and its shape the plainest far off.
