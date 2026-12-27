# A new Leviathan

The owner, 26 December 2026: "let's do the update the leviathan. Honestly it looks very wormy and the attacks are so simple".
Drawings and fights on paper; nothing in the game is changed.

**State:** the fourth round, **one design, the Ray**, is what follows. The third (D1, D2, E2), the second (D, E) and the first (A, B, C) are answered, and kept under it.

| File | What |
|---|---|
| `ray4.js` | the fourth round's Ray, in pieces |
| `ray4-scenes.js` | how it moves and its ten attacks, by the second: the film's scenes and the sheet's pictures |
| `fourth-film.mjs` | the film, 60 s: `npm run round -- <file> <out> --film`, or `--stills` first |
| `ray4-sheet.mjs`, `fourth-line-up.mjs`, and `ray4-sheet.jpg`, `fourth-line-up.jpg` | the sheet as sent; the first Ray, D1 and this one at one scale |
| `outlines4.mjs`, `outlines4.png` | it in black beside the first Ray, D1 and the insects: `node tests/tools/quicklook.mjs <file> <out.png>` |
| `check4.mjs` | it for `modelcheck`, through every move it makes |
| `fx.js` | what burns in the pictures: now with the game's own bolts and its beam (`bolt`, `lance`) |
| the rest | rounds one to three (their own tables are under rounds three and two) |

# The fourth round

The owner on round three: "I like the new Ray D1 with its attacks. Can we use more of the original Rays design? For its tail, we can make it so it's a ranged attack instead of a cut a tail attack? Same for its wings, no more detaching and reattaching."

## The look: the first Ray, carried further

| From the first Ray | How it stands now |
|---|---|
| long slim horns | **half as long again and still slim**, two lengths a side that lap, turning level from a root sunk in the hull. Open, they bend as a bow does; there is no elbow and no drum. The first's long gun is let into the inner side of each |
| wings with a row of guns along the front | the same wing in three, the same seven guns a side, each with a lit mouth: they light before they fire |
| lapped red feathers behind | 16 real feathers a wing, each lapping the next, and a swept red point at each tip |
| the long tail with its finned head | one length more, so that it can lift high over its stern and bow forward; its head is a **lit eye between three red fins that spread before it fires** |
| red keel, pale plates, vents | kept; the small hatches, the bomb wells and the pipes are gone, so it stays calm |

From D1: horns that open and shut, the wheel, large plates, two arms and no more. **Its size:** 445 across and 500 long with its tail (the first: 424 and 461; D1: 537 and 554). 18 pieces, 26,600 triangles (D1: 17,000; round two's D: 43,500). `modelcheck` is clean through its six moves, and it reads
light enough under the three skies (its paint is lighter than the first Ray's, which was too dark for the check).

**Is it an insect?** (`outlines4.png`.) No: from above, shut, half open and wide, it is a horned ray. A horn is a twentieth as thick as its wings are wide, the wings run into the hull with no waist, and there is nothing under it. After the review the horns were drawn a fifth shorter, straighter and level, since from the front they had hung and curled like jaws, and the lifted tail was given a higher, slower arc, since curled close over the back it was a scorpion's. D1's two fat jaws, the last thing left of the beetle, are gone.

**What comes off:** a wing tip, an outer wing, the outer length of a horn or the whole horn, the tail. Each leaves a red joint or a dark stump, and is gone for good.

**The other reading** (last picture of the line-up): horns as short as the first's, and its darker paint. Nearer the first still, but the horns then reach nobody and the red goes brown in the dark skies. The pick is the long horns.

## D1's ten, one by one

| D1's | Now |
|---|---|
| the drill | **kept**; it fires from the row of guns |
| the wing cut, an edge that flew off | **gone.** In its place **the ripple**: the guns fire from root to tip |
| the horns | **kept**, slimmer and wider: they shut from 240 across |
| the spear, a stab | **changed: the lance**, a beam from the tail's eye at whoever is behind, near or far |
| the dart, the tail's head that broke off, hunted and was fetched | **gone.** In its place **the whip**: the tail lifted over its stern, and a stream of fire that weaves |
| the drinking wing | **gone**: what it drank came back as wing cuts, and a wing that only soaks is no attack. In its place **the cross**, both wings at once |
| the breach | **kept** |
| the noose | **kept**: a line of fire in its wake; nothing leaves it and nothing is fetched |
| the spindle, a bar thrown from the horns | **changed: the shears**, a beam from each horn, closing |
| the wrap, its great move | **kept** |

## How it moves: the wheel

D1's, as it was: one long banked turn round you, 330 out and drawing in; up over your back, wings nearly brushing you, down in front and below, and away to turn again. 170 a second, 110 at the tightest; about 14 s a round. It goes by close twice a round, once over you and once under. Never still, and it beats its wings as it flies. To fire its guns it turns its nose to you in the turn and comes on, 90 a second at the slowest.

## Its ten attacks

What held for all three of the third round holds here ("What holds for all three", below): stages at 100, 60 and 30%, hull about 3,000, first guesses at sector 8, warnings on its body and in the comms, never a fixed round, one attack at a time in stage 1. A stock ship not boosting, starting level, does 20 units in 0.8 s, 30 in 1.0 s, 40 in 1.2 s; **no way out needs a boost.**

| Attack | From stage | Kind | You see, for how long | What it does | The way out | If a part is gone |
|---|---|---|---|---|---|---|
| **The ripple** (mid) | 1, every 7 s | a wall with a hole | a wing lifts and its guns light from root to tip, all but one: 0.9 s | they fire in that order, 0.5 s from root to tip, seven bolts each: a sheet of lanes 34 apart, 330 fast, reach 700, 4 each. From stage 2 the other wing answers 1.6 s later | the dark gun's lane: a hole 68 wide, at most 30 from where you are. Or over or under: the sheet is 8 thick | outer wing gone: three guns, and none dark: outside them is clear |
| **The drill** (far) | 1, every 12 s | fire that turns | it lines up 1,000 off and starts to roll, six guns lit: 1.2 s | comes at 170, rolling 80 degrees a second, both wings firing 2.4 s: two lanes that turn like a screw, 85 to 165 out from a middle laid 60 to one side of you, which drifts on that way, 40 a second. 380 fast, 4 each | go with the middle as it drifts; it stops firing about 360 off, 1.6 s away. Or outside its tips | outer wing gone: that lane is half as wide |
| **The horns** (close) | 1, at each close pass, about every 7 s | a strike, then a grab | the horns swing wide, their inner edges lit: 0.9 s | shut in 0.3 s: level, 240 across at the points, 30 thick, to 180 before it: 30, thrown 60. **From stage 2 it may hold on instead:** 12, then 6 a second, 3 s at most | under or over: 30. Held: boost, or 60 into that horn from anyone | one horn: half as wide, and no hold. None: neither |
| **The lance** (behind, 120 to 900 off) | 1, on who sits in the 40 degrees behind its tail for 0.7 s | a beam | the fins spread, light runs in to the eye, a thin line follows you: 1.5 s, still for the last 0.8 | one beam down that line, 0.6 s, 9 thick, reach 900: 40. **From stage 3 it sweeps** once, level, 15 degrees in 0.8 s | break aside once the line holds still: 20. When it sweeps, over or under: 20 | tail gone: its back is safe |
| **The whip** (mid to far, before it) | 1, every 14 s | fire that weaves | the tail lifts high and bows over, fins spread, its eye gathering: 1.2 s | lashes from side to side for 1.8 s, and its fire weaves as it comes: a flat ribbon 200 from bend to bend, 300 fast, reach 900, 4 each | over or under the ribbon: 20 | tail gone: none |
| **The cross** (mid) | 2, every 15 s | three walls | both wings come forward, all the guns lit: 0.9 s | each wing fires across to the other side of you, so the two walls go through each other; at you they are one, holes 48 wide. Three times, 1 s apart, the holes half a step on each time. 320 fast, 4 each | from hole to hole: 24 to the side in the second between. Or over it: 20 | outer wing gone: that side is open beyond 150 |
| **The breach** (from below) | 2, every 20 s | from under you | it dives away under you, lit all the way and marked at the edge of your view; an amber light grows on your belly, white as the place is fixed: 1.6 s, then 1.6 s more as it rises | straight up through that place, horns open: 40, thrown 80 | across the bar of light, 40. It goes by belly first: a good shot | no horns: 60 wide, 25 |
| **The noose** (its wake) | 2, every 22 s | shapes the space | one wing tip burns: 1 s | it goes once round where you will be, 180 out, at 230, drawing a line of fire 32 high; as it closes the ring it draws tight in 2.2 s: 24 | up or down over the line, at any time: 25; or out by the mouth before it shuts (5 s) | both tips gone: none |
| **The shears** (mid to far) | 3, every 18 s | two beams that close | the horns swing wide and a thin line runs from each: 1 s | a beam from each, 9 thick, reach 900, 35 degrees out to either side; they close in 1.8 s and meet where you are: 30 | their plane is fixed as they light: over or under, 20 | a horn gone: one beam, and the other side is open |
| **The wrap** (its great move, the only one said in the middle of the screen) | once at 60%, then stage 3, every 24 s | all of it | from 900 off it rolls on its side, horns and wings wide, every gun and edge lit: 2.4 s | comes at 280, steers no more for the last 500 (1.8 s), and as it goes by horns and wings shut on the place you were: 70. Then it flies straight for 3 s with its joints open: half as much again | out over its back, the red side: 40. Not under its belly: that is the way the wings shut | each horn or wing gone is a gap for good |

**What reaches where.** Behind it: the lance. Far: the drill, the whip, the lance. Between: the ripple, the cross, the shears. Close: the horns, the wrap. From under you: the breach. The fire that shuts one way out (flat: whip, shears, horns, a level ripple) never overlaps another of its kind in stage 3.
**Who it goes for:** the lance whoever is behind it, the horns whoever it passes; the ripple, the whip and the cross you, one in four a squadmate, by the shared rule (`bossquarry.js`); the wrap always you.
**What breaks:** each outer wing (260): it turns wide that way, so the wheel has a slow side. Each horn (240). The tail (200): no lance and no whip. **Both horns gone:** it no longer comes close, and wheels wider with more ripples. **Both outer wings gone:** no cross and no noose; it stops wheeling and comes straight, again and again, horns first.
**How it dies.** In the wheel: one wing stops beating, the turn tightens to a spin, and it winds in on itself down the line it drew.
**Cut first if it is too much:** the hold, the shears.

**Kept apart from the other bosses when built.** The Dreadnought's, the Prism's and the Maelstrom's long beams come from a gun ahead or turn round a ship; the lance fires only backwards and is a single stroke, and the shears are two that shut like scissors. The Ghost's wall with a gap is one wall that comes on; the ripple runs along a wing, and its hole is seen on the wing first.

**What the film shows otherwise than the table.** It is quicker, to fit: the Ray flies 200 to 400, your ship boosts in most of the ways out, the lance's line holds still 0.6 s and its sweep is 20 degrees in 1.2 s, the cross's walls are 0.85 s apart, the drill's middle does not drift, the noose is 250 out. Your ship's wake is drawn brighter than the game's so that it can be found. The pictures have a lamp by the camera, brighter than the game's sky. Nothing in it has been flown or measured.

**Doubts.** With its tail up and its horns forward it can still call a scorpion to mind, for the second or two of the whip. Three of its ten (whip, shears, horns) are left the same way, up or down; if that feels samey, bank the whip and the shears as the ripple is banked. The wheel keeps you turning, and some will tire of it. Its paint has to be lighter than the first Ray's to be seen under the dark skies: the red is nearer scarlet than wine. Its burns are the ship kit's own, and on so pale a hull they look something like camouflage.

# The third round

| File | What |
|---|---|
| `d1-ray.js`, `d2-ray.js`, `e2-kraken.js` | the third round's three, in pieces |
| `d1-scenes.js`, `d2-scenes.js`, `e2-scenes.js` | how each moves, and its attacks, by the second |
| `flying.js` | a body on a path, banked by its turn; the camera at your shoulder; lines, crescents, bolts |
| `third-film.mjs` | the film, 95 s |
| `d1-sheet.mjs`, `d2-sheet.mjs`, `e2-sheet.mjs` (with `look3.js`), and their `.jpg` | the sheets as sent |
| `outlines.mjs`, `insects.js`, `outlines.png` | the three in black beside a cockroach, a stag beetle and a scorpion |
| `check3.mjs` | the three for `modelcheck`, each through every move it makes |

## What changed, and why

The owner on round two: "Leviathan D is way too busy. Looks like a cockroach, can we revise the arms and make it look less like a cockroach? Is the motion of it stopping revisable to something else"; "I don't want it to throw
rocks, I feel like that's too flimsy. Can it do something instead?"; then: "We need more ways they attack would be great"; and of a pass with its lights out: "No going dark - that's the Ghost's ability."

| D read as a cockroach because | Now |
|---|---|
| it reared up and showed a belly of rows of vents and lapped plates | it never rears; its belly is four calm plates |
| four thin jointed limbs folded under it | **no limb under the hull.** D1's horns are its arms; D2's wings are its arms. Two arms, not four |
| two feelers and a small head | none; no head apart from the hull |
| small red and cream patches, pegs and spikes on every edge | large plates; red only on the keel, the wing tips and **where it cuts**, so red shows as it opens |
| 23 moving pieces | 12, 7 and 11 |

- **It never stops.** Each has a motion of its own, and its attacks come out of it (below). None ever hovers or waits: the slowest moment of any is E2's glide, 60 a second.
- **No rocks,** and no debris. What it throws is an edge of light, a wave, or a part of itself that it must fetch back.
- **Ten attacks each,** no two of a kind, new ones at each stage, and the next chosen by where you are and what it has lost.
- **E was plain shut, with arms alike and a busy middle.** E2 is one great arrowhead and a full hull, a lit eye under a brow, and four arms of two kinds. Its pincers were dropped on the way: two of them before a round hull is a lobster. Its hands
  are cupped shells, which shut into the round of its stern, and clap.

**Is any still an insect?** (`outlines.png`.) D2 and E2: no; a swallow or a manta, and a squid. D1: shut and half open, from straight above, its horns are still two curved jaws before a body, the one view with something of a stag beetle; there are
no legs, no waist and no feelers, and the wings are three times as wide as the horns. From the front, the side and three quarters it is a horned ray. It was drawn four times to get there: the first had round joints like a robot's arm, a thin neck and a scorpion's tail.

| | D1, horns for arms | D2, wings for arms | E2, the Kraken |
|---|---|---|---|
| Size | 540 across, 550 long with its tail | 610 across (a blade is 280), 330 long | 370 across its fins, 600 long shut, 640 across its arms wide |
| Triangles (round two's: 43,500 and 48,100) | 17,000 | 9,900 | 14,400 |
| Pieces that move | 12 | 7 | 11 |
| `modelcheck` (`check3.mjs`) | clean through its 4 moves | clean through its 3 | clean through its 4 |

How light each reads (`modelcheck`, against the 32, 32 and 25 it asks under the rose, blue and dark skies): all three pass, after their paints were lightened for it.

The pictures have a lamp by the camera, brighter than the game's sky, so that the drawing can be judged; in the game they are lit by the star alone and read darker.

## What holds for all three

As round two: stages at 100%, 60% and 30% of the hull; figures are first guesses at sector 8 before its damage scale, to be set by measuring; a stock ship flies 49 to 69, or 150 boosting. Hull about 3,000, aim 60 to 110 s for a full kit. A pilot who
dodges loses 40, 50 and 60 of shield a minute by stage. Any part in any order, or none: a part lost passes half its strength to the hull, and the hull can be hurt by any gun from first to last. Aimed attacks go for you, one in four for a squadmate, by the shared
rule (`bossquarry.js`); the great move is always for you, and hurts whoever is in its way. **Every flat attack is left by 20 to 40 units up or down. The slowest ship, starting level, does 20 in 0.8 s, 30 in 1.0 s and 40 in 1.2 s; no way out needs a boost.** Warnings are seen on its body and said in the comms; only the great move
is said in the middle of the screen. One attack at a time in stage 1; two may overlap in stage 3, never two that shut the same way out (a flat one with the closing fire, never with the wall it would climb into).

**Never a fixed round.** Each time it is free it scores the attacks it has: is its mark at the right distance and on the right side; is the part whole; how long since it was used (the last two are out); does it follow from how it is flying now (a cut needs a bank, a breach a dive). Sitting behind it
always brings what guards its back; sitting far off always brings the far ones, as hard as the near.

## D1. The Ray, its horns are its arms

**How it moves: the wheel.** One long banked turn round you, 330 out and drawing in, its back to you; then up over your back, wings nearly brushing you, down in front and below, and away to turn again. 170 a second, 110 at the tightest; about 14 s a round. It goes by close twice a round, once over you and once under, and is never still.

| Attack | From stage | Kind | You see, for how long | What it does | The way out | If a part is gone |
|---|---|---|---|---|---|---|
| **The drill** (far) | 1, every 12 s | guns | it lines up 1,150 off and starts to roll, both edges lit: 1.2 s | comes at you at 170, rolling, 80 degrees a second, and fires 2.4 s from both wings: two lanes, 90 to 230 out from its middle, turning like a screw. Its middle is laid 60 to one side of you and drifts on that way, 40 a second. 420 fast, reach 700, 4 each | go with the core as it drifts (sit still and the lane finds you), and leave it when the guns stop: it is then about 360 off, 1.6 s away. Or outside its tips | a wing tip gone: that lane is half as wide |
| **The wing cut** (mid) | 1, every 7 s | a thrown edge | the front of one wing lights from the root out: 1 s | that edge flies off as a crescent 240 wide, 12 thick, 260 fast, reach 650: 28. It lies as the wing lay: flat, slant or upright. From stage 2 both wings, 1 s apart | over or under a flat one, beside an upright one: 20 units, in the second it takes to come | a wing gone: only the other side cuts |
| **The horns** (close) | 1, at each close pass, about every 7 s | a strike, then a grab | the horns swing wide, their inner edges lit: 0.9 s | shut in 0.4 s: level, 200 across, 30 thick, to 190 before it: 30, thrown 60. **From stage 2 it may hold on instead:** 12, then 6 a second, 3 s at most, as it rolls away with you | over or under. Held: boost, or 60 into that horn from anyone | one horn: half as wide, and no hold. None: neither |
| **The spear** (behind) | 1, on who sits within 240 of its tail for 0.7 s | a stab | the tail lifts and bends to them: 1.1 s, its aim fixed for the last 0.7 | runs straight out, link after link, 240 past its end: 45. Then it lies out 2 s and takes double | break aside once it holds still: it is 20 thick | tail gone: its back is safe |
| **The dart** (any) | 1, every 14 s | homes | the tail draws right over, its head lit, and cracks: 1.1 s | the head breaks off and hunts: 130 fast, turns 50 degrees a second, 7 s: 32 | shoot it (30), or turn inside it. Till it is home the tail cannot stab | the same |
| **The drinking wing** (mid) | 2, every 16 s | your own fire | on the wheel, the seams of the near wing light one by one from the root | up to 4 s: that wing takes half of what hits it and the hull behind it a quarter; its next wing cut is three crescents, and hurts by what it drank: 12 to 40 | shoot anything else: horns, tail, hull and the far wing are bare. Or overfeed it: under 100 left, it bursts, 150 to the hull | wing gone: not on that side |
| **The breach** (from below) | 2, every 20 s | from under you | it dives away under you, lit all the way and marked at the edge of your view; an amber light grows on your belly; it turns white as the place is fixed: 1.6 s, then 1.6 s more as it rises | straight up through that place, horns open: 40, thrown 80 | the horns are 200 wide but 30 thick, and the light is a bar that lies as they do: across the bar, 40 units. It goes by belly first: a good shot | no horns: 60 wide, 25 |
| **The noose** (its wake) | 2, every 22 s | shapes the space | one wing tip burns: 1 s | it goes once round where you will be, 180 out, on its boost (230), drawing a line of fire 32 high; as it closes the ring it draws tight, to nothing, in 2.2 s: 24 | up or down over the line, at any time; or out by the mouth before it shuts (5 s) | both tips gone: none |
| **The spindle** (horns and wings) | 3, every 18 s | follows; two parts together | its horns draw a white bar between their tips, its wings go back: 1.4 s | the wings beat and throw it: a bar 150 long, turning end over end, that comes after you, 90 fast, 8 s: 30 | shoot its middle (50); or go by beside its hub. It turns slowly: 25 degrees a second | a horn gone: none |
| **The wrap** (its great move) | once at 60%, then stage 3, every 24 s | all of it | from 900 off it rolls on its side, horns and wings wide, every edge lit: 2.4 s | comes at 280, steers no more for the last 500 (1.8 s), and as it goes by horns and wings shut on the place you were: 70. It is gone behind you. Then it flies straight for 3 s with its joints open: half as much again | out over its back, the red side: 40 units (its edges show the plane the whole way). Not under its belly: that is the way the wings shut | each horn or wing gone is a gap for good |

**What breaks:** each outer wing (260): it turns wide that way, so the wheel has a slow side. Each horn (240). The tail (200). **Both horns gone:** no longer comes close; the wheel is wider, more cuts and the noose. **Both wings cut short:** no cuts, no noose; it stops wheeling and comes straight, again and again, horns first.
**How it dies.** In the wheel: one wing stops beating, the turn tightens to a spin, it winds in on itself down the line it drew, and its own noose shuts on it.
**Cut first if it is too much:** the spindle, the hold, the drinking wing.

## D2. The Ray, its wings are its arms

**How it moves: the swoop.** From high on one side across you to low on the other, a half roll at the top of each, one blade reaching out on the inside of the turn. 190 at the bottom, 120 at the top. It comes at you from above or below more than level.

| Attack | From stage | Kind | You see, for how long | What it does | The way out | If a part is gone |
|---|---|---|---|---|---|---|
| **The long cut** (far, mid) | 1, every 9 s | shapes the space | a blade swings out and burns at its tip: 0.8 s | as it crosses before you, at 180, it draws a thin line 500 long, 2.8 s; each stretch splits, 1.2 s after it was drawn, into a band of fire 68 high for 2 s: 30. In stage 3 two, crossing | through the line before it splits; or 40 over or under | a blade gone: one side only |
| **The closing fire** (far) | 1, every 8 s | guns | both blades straight out, lit along their edges: 1 s | guns down both edges fire as the blades swing in, over 2.8 s: 400 fast, reach 650, 4 each. They leave one lane, 60 wide, and it is laid 50 to one side of you | into the lane, on the side of the blade that swings first (sit still and you are hit); or out of its flat plane | one blade: one fan, which sweeps across |
| **The reap** (close) | 1, at the low of each swoop, about every 6 s | a strike | the near blade out and white: 0.9 s | swings through 130 degrees in 0.5 s, reach 280 from the shoulder, 25 thick: 35, thrown 80 | over or under; or in against the hull | as above |
| **The heel** (behind) | 1, on who sits behind it 2 s | its wake | both wing tips start to draw lines: 0.8 s | the two lines draw together from the front to the back over 1.4 s: 24 | up or down, 20; or drop back | a wing tip gone: none |
| **The thrown blade** (from behind you) | 2, every 18 s | hunts, and comes back | the blade goes white and its way out is drawn, faint: 0.8 s | leaves its joint and turns round behind you on the way that was drawn, a circle 290 across; then hunts you on its way home: 280 fast, turning 40 degrees a second by then, 4 s in all: 45 | it flies flat, and hunting it turns wide (its circle is 400 to the side, yours 33): 40 over or under, or turn hard across it. Its joint is bare till then, and takes double. Hurt enough on the way (120) it is lost | that blade gone: none |
| **The cross** (mid) | 2, every 16 s | your own fire | it comes on with its blades shut before it, brighter with every hit: 1.5 s | the blades take half of what hits them, the hull behind a quarter; then they fling it back, two crescents crossed: 12 to 40, 270 fast | in any of the four quarters; or do not feed it, and shoot over the blades at the hull | one blade: one crescent, no cross |
| **The pin** (close) | 2, every 14 s, in place of the reap | a grab | both blades out, their backs to you: 1 s | shut flat on both sides of you: 10, then 6 a second, 3 s at most | over or under as they come: 20 units. Held: boost straight on, or 60 into either blade | a blade gone: none |
| **The stoop** (from above) | 2, every 20 s | from over you | it climbs over you, lit and marked all the way; its own shape is laid round you in light, its nose the way you are flying, and stays there: 1.8 s, then 1.5 s as it falls | falls past you flat, blades and wings straight out, turning no more than 15 degrees a second: 40 | straight on, out past its nose: 130 units, which the slowest ship does in 2.6 s of the 3.3. Across its wings, or back past its tail, is too long without a boost | each blade or wing gone is a wider gap |
| **Two blades, two ways** (both blades) | 3, every 22 s | two parts together | both ways drawn, one slanted over the other: 1 s | one goes wide round you and shuts the way out to the sides, the other hunts | the first never leaves the way it was drawn: stay off that, and turn inside the second. Meanwhile it has no arms at all, and both joints are bare | one blade: the thrown blade |
| **The shears** (its great move) | once at 60%, then stage 3, every 24 s | both blades | from 900 off, blades wide, a line of light runs ahead of each tip: 2.2 s | comes at 280; its plane is fixed for the last 1.8 s; the blades shut on you as it goes by: 70. Then they stay shut 2.5 s, locked: joints take half as much again | over or under the plane the two lines show: 40 units | one blade: half the plane is open |

**What breaks:** each blade (280), each outer wing (200). **Both blades gone:** the bare wings still burn at the tips; it flies faster (220) and lives by the heel, the stoop and its weight. **A wing tip gone:** no heel, and it rolls that way at the top of each swoop.
**How it dies.** Both blades swing out as if to close, and go on, out of its joints, spinning away on either side; the hull flies on between them, thin and dark, and breaks along the keel.
**Cut first if it is too much:** the pin, the closing fire, the stoop.

## E2. The Kraken

**How it moves: the pulse.** Mantle first: a pulse (60 to 260 in a quarter of a second), a glide with its arms opening (down to 60), a pulse. To strike it turns over its own length, still gliding, its arms sweeping round, and they are to you; it glides on stern first at 60, fighting, 4 to 6 s, and is off again. A bright jet marks where each pulse left from.

| Attack | From stage | Kind | You see, for how long | What it does | The way out | If a part is gone |
|---|---|---|---|---|---|---|
| **The streams** (far) | 1, every 8 s | guns | the heads of the long arms swing out and glow: 1 s | two streams, 12 a second each, 430 fast, reach 700, 4 each, close on you from 150 to each side over 2.6 s | one flat plane: climb or dive out of it | one long arm: one stream, which sweeps across |
| **The clap** (mid) | 1, every 10 s | a wave, out and back | its hands go wide, a line of light runs between them, and rings show the plane: 1.5 s | they slam: a flat ring rolls out in that plane, 225 fast, to 270 off, stands there a moment, and as the hands open it rolls home to them: 30 each way, thrown 40, outward and then in | up or down out of the plane, 30 units, and stay out till it is home. Hit its hands while it is out: they take double | one hand: no ring |
| **The wheel** (mid, close) | 1, every 16 s | a strike | all four arms straight out, and it starts to spin: 1.2 s | comes through you at 200, turning 75 degrees a second, and **stops turning 1.8 s before it is on you**, so the gap you see is the gap you get. Arms 260 long, 35 thick, the hands 104: 35. Its hull and fins, which follow for a second, do no harm | through between two arms, more than 70 from its middle | each arm gone is a gap twice as wide |
| **The long reach** (from behind you) | 1, every 13 s, on who is within 300 of its middle | a grab | the two long arms go out to the sides, their heads lit, and by you, one on each side: 0.8 s | they bend at the middle and shut from behind you, 0.6 s: 20, and hold you 2 s, drawing you in to its hands | out of their one plane: 25 units; or away past their ends. Held: boost, or 60 into either arm from anyone | that arm gone: one side only |
| **The ram** (at its mantle's end) | 1, on who sits before its point 2 s | its weight | its arms snap shut: 1.1 s | one hard pulse, 300 long: 40 | over or under: its fins are wide, but with its hands shut it is only about 100 high, so 55 units | none: it always has this |
| **The wash** (mid) | 2, every 12 s, and always with something behind you | your own place | its bell glows and turns to you: 1.8 s | hot gas, a cone 30 degrees wide, 200 long: no hurt, but it shoves you at 90 a second for a second: into the ring, the ink or an opening hand | out of the cone, 55 units at its far end; or let it carry you clear of what comes next | none |
| **The ink** (its wake) | 2, every 15 s | shapes the space, and your own fire | its small vents light: 0.8 s, then it pulses | a lane of cloud 400 long, 60 wide, 8 s: 6 a touch. **A shot into it lights it:** the stretch it hit burns out in a second: 24 for anyone in it, and 60 for the Kraken | round it. Light it when the Kraken is by it and you are not. It never hides in it | none |
| **The thrown hand** (any) | 2, every 20 s | homes, and holds | a hand draws back, its hollow white: 0.9 s | leaves its wrist on its own jet: 110 fast, turns 60 degrees a second, 7 s; shuts on whoever it reaches: 40, held 1.5 s | shoot into its hollow (60): it goes home. Or turn inside it (its circle is 105 to the side, yours 33). The wrist is bare till then, and takes double | that hand gone: none |
| **Clap and scissors** (hands and long arms) | 3, every 20 s | two parts together | the hands go wide and the long arms rise, all lit: 1.6 s | the ring rolls out level, and home, while the two long arms beat across, over and under it | on the slant: over the ring on one side of the arms, under it on the other. The arms are 35 wide | a long arm gone: that side is open. A hand gone: only the scissors |
| **The closing** (its great move) | once at 60%, then stage 3, every 24 s | all four arms | it chases stern first, faster than you (120), every arm wide, the rings of its throat lit: 2.4 s | it steers no more, and the arms close over 2 s on where you were; then its throat fires down the middle, 1 s: 75; and it pulses away | out between any two arms: the gaps are 110 at first, 25 at the end; the slowest ship is out in 1.3 s, when they are 55. Or 100 into any one arm, or 200 into its throat, which takes double | an arm gone is a gap for good |

**What breaks:** each hand (240), each long arm (180). **Both hands gone:** it keeps its distance and lives by its streams, its reach and its ink. **Both long arms gone:** it comes close. **No arms:** a plain fast dart that rams and washes, soft from every side: a short end.
**How it dies.** Between two pulses: it opens for the next, every arm as wide as it goes, and the pulse does not come. It glides on, open, the fire going out from the hands in, and comes apart at the collar.
**Cut first if it is too much:** the wash, the streams, clap and scissors.

## Against the other bosses

Read against their fights in `src/sim/`. Not used, as another's own: a long beam that holds or sweeps (Dreadnought, Prism, Maelstrom), three launched blades and a pull (Ironmaw), missiles in waves (Arsenal), a sound that flies as a cap (Organ), a wall of wires, lightning balls (Storm Fort), globs (Ovarch), many small bodies (Swarm, Carrier),
going dark, torpedoes, a wall with a gap, a phase jump (Ghost). A cable that hooks you was drawn for E2 and taken out: the Storm Fort's spear does that.

**The nearest, to be kept apart when built:**

- **E2's clap and the Storm Fort's surge.** Both are a flat ring you climb out of. The surge goes out once, from its rim; the clap goes out **and comes home**, so coming back into the plane at once is the mistake, and it leaves both hands bare. Still the closest of all thirty.
- **E2's ink and the Storm Fort's bolt.** Both are gas that burns. The Fort lights its own; nobody lights the ink but whoever shoots into it, you as well.
- **The noose and the Swarm's cage:** a line in one plane, not a ball round you.
- **The cross and the drinking wing, and the Prism's Guard:** they soak a share and throw it later; they turn no shot back.

- **D2's thrown blade and the Ironmaw's:** theirs fly straight, three at a time; this is one, its own arm, which hunts and comes home.
- **E2's ram and the Prism Guard's:** a ram is a ram. It is there only for who sits before its point.

Dropped on paper: small rays let go from its wings (Swarm, Carrier, Ovarch), a ball of light between the horns (Storm Fort), limpets, a pulse that puts out your lock (too near the Ghost's veil), the pass with its lights out.

## The pick, and the doubts

**D1.** It has the look the owner liked, the widest outline, a motion that is a fight by itself, and the plainest answer to "it stops". Doubts: the wheel keeps you turning, and some will find that tiring, so its passes must break it up; from straight above its horns are the one thing left that is near an insect. **D2** is the cleanest drawing of all and the cheapest, and the blade that comes out of the wing is the best single surprise;
but shut it is close to a plain aircraft, and its attacks are nearly all "leave the plane". **E2** is the strangest and has the best attack to look at, the clap, though that is also the nearest to another boss's; from behind, arms wide, it is more machine than beast. If one thing should be borrowed: D2's thrown blade, for D1's horn.

**What the film shows otherwise than the tables.** It is quicker, to fit: D1's wheel flies 240 to 380 (tables: 110 to 170), D2's swoop 225 to 380 (120 to 190), the noose is drawn at 560 and up and 250 out (230, 180 out), and **your own ship flies 95 to 180, so it is boosting in most of the ways out**; the sums in the tables are for a ship that is not.
The drill starts 1,010 off, at 215, its core on you and not drifting; the thrown blade goes round at up to 370 and home as drawn, not hunting; the long cut is drawn at up to 400 (180); E2's pulse reaches 550 (260), and its wheel stops turning only as it arrives, not 1.8 s before; the spear is drawn 110 past the tail, not 240. The closing chases from 640 off. The numbers of shots are for the eye. Nothing in it has been flown or measured.

# The second round

Answered: see the third round. Its files, and the first's:

| File | What |
|---|---|
| `d-ray.js`, `e-kraken.js` | the second round's two, in jointed pieces |
| `arms.js` | how an arm is drawn, and how it is stood: by where its wrist is to be (`solve`), not by angles; blending from stance to stance (`flow`) |
| `check.mjs` | both for `modelcheck`, each through every move it makes |
| `second-film.mjs` | the film, 68 s, four attacks each: `npm run round -- <file> <out> --film`, or `--stills` first |
| `d-sheet.mjs`, `e-sheet.mjs`, `second-line-up.mjs`, and their `.jpg` | the sheets as sent |
| `shapes.js`, `fx.js`, `shots.js` | what both rounds share: laid armour, what flies and burns, the pictures' places |
| `ray.js`, `kraken.js`, `breacher.js`, `a-`, `b-`, `c-`, `line-up`, `leviathan-film.mjs` | the first round |

The second round's pictures and film are lit by the star alone, as in the game. (The first round's had a lamp by the camera as well.)

| | D, the Ray with arms | E, the heavy Kraken |
|---|---|---|
| Size | 440 across, 480 long with its tail | 580 long shut, 600 across with its arms wide |
| Triangles (four or six stumps more, shown as arms are lost) | 43,500 (+2,200) | 48,100 (+3,300) |
| Pieces that move on their own | 23, and 4 stumps | 23, and 6 stumps |
| Small moving parts inside those (jaws, rams, well doors, beak) | 44 | 45 |
| How light it reads (L*, asked 32, 32 and 25 under the rose, blue and dark skies) | 34, 33, **24: one short under the dark sky** | 40, 39, 27 |
| `modelcheck` | clean through all 8 of its moves | clean through all 7; the thrown hooks are declared |

What "clean" leaves out: `modelcheck` lets a cut of up to 2% of the length pass (10 to 12 units), and knows only shut shapes as solid (the cores of hull, arms and wings), not laid plates, which have no underside: two plates may still brush. An arm folded tight
overlaps itself a little at the elbow, under the belly. It stops each move at 17 places, one move at a time, there and back; not two moves at once, nor an arm against a ship or a rock.

**What holds for both.** Stages at 100%, 60% and 30% of the hull, as every boss. Figures are first guesses at sector 8 before its damage scale, to be set by measuring; a stock ship flies 49 to 69, or 150 boosting. Aim: 60 to
110 s for a full kit at sector 8, as the Dreadnought; a pilot who dodges loses 40, 50 and 60 of shield a minute by stage, and next to no hull. Hull about 3,000 (today 1,480). **Any part in any order, or none:** a part lost takes
its attacks with it and passes half its strength to the hull; the hull can be hurt from the first second to the last by any gun. Small guns go for whoever is near or hurting it; an aimed attack goes for you, one in four for a
squadmate, by the shared rule (`src/sim/bossquarry.js`), and its warning points at the one it means. Only the two great moves are always for you, and hurt whoever is in the way. Every warning is seen on the ship and said in the comms; only the great moves are said in the middle of the
screen, as they are about to hit. No attack needs cover. It never stands still and never turns on the spot.

## D. The Ray with arms

The Ray's outline, thicker through the middle, and four arms folded flat along its belly: two crushing claws whose jaws lie under its horns, two gun arms that trail under its engines. To fight near you it **rears up**: its belly
turns to you, its wings stand behind it like a cloak, and its arms open in front of them. So the wings are always behind the arms, and the outline stays one shape.

**Was it too much?** Four arms and a tail are kept, because three things keep them apart: the claws are twice the size of the gun arms and always above them; the gun arms are plain and never cross the body; the tail hangs straight down behind
while the arms work, and strikes only what is at its back. Cut on the way: six arms to four, the rows of lit gun mouths along the wings, and the first round's curtains of acid.

**How it moves.** By distance, and by its own clock, so that sitting far off is no way out of the fight:
- **Far (over 450): the bomber.** Passes at 150, 85 over you, a banked turn of 6 s between them. After two passes it comes in whatever you do.
- **Mid (150 to 450): it stays.** It rears up to brake (1.5 s), and drifts round you at 40 for 14 to 20 s, 250 to 350 off.
- **Close (under 150):** the same stance, but its arms and tail do the work. If you run past 600 for 4 s it drops its nose and passes again.

| Attack | Stage | Goes for | You see, for how long | What it does | How you beat it |
|---|---|---|---|---|---|
| **The rake** (far) | 1 on, every pass | you, or a mate | it lines up 750 off, wings level, its ports lit: 1.3 s | 14 wing guns fire for 3.3 s as it comes: slugs 420 fast, 5 each, reach 700, in two lanes that walk over where you are | under its keel, where no port points (a lane 120 wide); or out past a wing tip |
| **The carpet** (far) | 1 on, every other pass, in place of the rake | you, or a mate | its wells open under its wings: 1.5 s | 12 rows of charges either side of its keel, 45 apart, that sink to your height, blink 1 s and go off from the far end to the near: 14 each, blast 24 | down the lane under its keel, or over it. Charges can be shot, and set off those beside them |
| **The throw** (mid) | 1 on, every 9 s | you, or a mate | a claw takes a rock or a wreck within 250 (else a slab of its own ballast) and draws back: 1.6 s | throws it at 230, reach 600: 45, and 15 from a piece | dodge the one throw; or shoot the rock (80) in its hand, where it hurts the arm, or on its way |
| **The crossfire** (mid) | 1 on, every 7 s | whoever hurts it most | both gun arms swing level: 0.8 s | 16 slugs in 2.7 s, left and right in turn, 360 fast, reach 500, 7 each, from two places 130 apart | they cross in one flat plane: climb or dive out of it. One arm lost: half as many, from one side |
| **The swat, and the grab** (close) | 1 on, when someone is within 150 of a claw, every 4 s | who is there | the claw draws back over its shoulder: 1 s | one sweep across its front in 0.7 s, reach 150 from the shoulder: 30, thrown 60 clear. From stage 2, whoever stays there 2 s is grabbed instead: 15, then 6 a second, 3 s at most | go under the elbow, toward its belly. Held: boost, or hurt that claw by 60 (a mate's fire counts) |
| **The spear** (behind it) | 1 on, when someone sits within 260 of its tail for 2 s, at most every 6 s | that one | the tail lifts and bends to them: 0.9 s | runs out 135 and back along a straight line: 45. Then it lies out for 2 s | break to one side as it lifts. While it lies out, its sheath takes double |
| **The wing shield** (mid and close) | 2 on, every 18 s | itself, then whoever fed it most | a wing folds across its belly: 0.9 s, then its seams light one by one from the shoulder out | up to 4 s: of what hits it the wing takes half and the hull behind it a quarter, so no shot is wasted. Full after 200 of fire, or at 4 s, it snaps open: a flat fan 75 degrees wide, 170 fast, reach 380, 12 if it was empty to 40 if it was full | **shoot round it:** its head, both claws, the other wing and the tail are bare, over half of it. Or stop feeding it. Or break the wing: a whole one (260) fills first, one already hurt to under 100 breaks first, and goes off in its own side for 150. Climb or dive out of the fan |
| **The fall** (its great move) | once at 60%, then stage 3, every 24 s | you | it climbs 300 over you, turns over and shuts both wings round itself: 2.4 s, its shadow over your ship | falls 300 in 1.9 s (160 on the way, over 200 at the end), steers no more for the last 150, throws its wings open over you (a push of 40 outward), and the arms close where you were over 2 s, reach 140 round it: 70 in the claws, for you or any mate caught there | out between any two arms: the gaps are 120 wide and shut last at the bottom, toward its tail. The slowest stock ship (49) needs about 1.6 s; boost is quick, never needed. Then it hangs there open for 3 s and takes half as much again: the best chance of the fight |

**Stages.** 1: the rake, the carpet, the throw, the crossfire, the swat, the spear. 2: the shield and the grab join; plates come off its back. 3: it falls; it does two things at once with what arms it has (throws while the guns fire).
**What breaks, and what that changes:**
- *each outer wing* (260): no shield on that side, half that side's guns and wells, and it flies badly: it turns wide to that side and rolls. **With one wing gone it passes once, not twice, and stays 25 s; with both gone it no longer passes at all, and fights with its arms.**
- *each claw* (240): no throw, swat or grab from that side; the fall has a gap there for good. *Each gun arm* (180): half the crossfire. **With all four arms gone it is the bomber again:** passes without end, faster (180), the rake and the carpet by turns.
- *the tail*, at its second joint (200): no spear, and its back is safe to sit at. With wings and arms all gone it has the spear, its two horn guns (a slow pair of slugs, 12 each) and its weight; a short end.

**How it dies.** It folds both wings round itself as if to fall once more, and does not open them. It goes down slowly, turning, lit from inside through its seams, and what is left in its wells goes off one by one from the tip in; then the wings are thrown open and there is nothing in them.
**Hardest to build:** (1) hits on three moving panels a side, and on arms: boxes that follow the pieces, which the drawing already stands; (2) turning from flight to its stance and back without a jerk: the hull pitches 65 degrees about its middle while it brakes; (3) the squad must keep out from under the fall. The arms are the cheap part: `solve` in `arms.js` puts a wrist where it is told, so a claw can follow a rock or a ship.

## E. The heavy Kraken

A broad armoured hull, twice the first one's width, that carries its bulk back to its shoulders under a flared hood, with no waist. Its arms are three pairs that are not alike, in unequal groups: **two great crushers** at its sides; **two batteries** of three barrels on short arms over its back; **two long lines** under it, each with a hook on a cable. Six small arms work round its beak. Old gouges, a torn plate, two harpoons still in it.

**How it moves.** It leaves fast and shut (180, a dart of 400 to 600 past you or across you), brakes by opening, comes about in an arc as it does, and drifts round you stern first at 40, its arms to you, for 12 to 18 s. Shut it cannot attack, and its sides are bare: each dart is a chance.

| Attack | Stage | Goes for | You see, for how long | What it does | How you beat it |
|---|---|---|---|---|---|
| **The shears** (mid and far) | 1 on, every 8 s; both batteries | whoever hurts it most | the batteries swing out to either side, barrels turning: 1 s | two streams of slugs, 12 a second each, 430 fast, reach 700, 4 each, that start 150 to each side of you and close on you over 2.6 s | they lie in one flat plane: over or under; or cross one early, while it is thin. One battery lost: one stream, which sweeps across you |
| **The crush** (mid; it stays) | 1 on, every 12 s; both crushers | you, or a mate | both claws take a rock or a wreck within 300 (else its own ballast) and squeeze: it cracks and glows, 1.8 s | bursts it at you: 24 pieces in a cone of 40 degrees, 250 fast, reach 450, 9 each. With one crusher it throws the rock whole instead: 230 fast, reach 600, 45 | out of the cone as it glows; or shoot the rock (120) before it bursts: it goes off in its claws and hurts both |
| **The long lines** (from behind) | 1 on, every 13 s; the line arms | you, or a mate | the hooks spin up: 0.7 s; then the two cables, plain to see | they fly past you, one each side, 280 fast, reach 450, stop, open, and come back from behind you, drawing together: 20, and it drags you 2 s toward the crushers | up or down out of their plane; or shoot a cable (40): that hook is gone for 15 s. Held: boost, and it lets go |
| **The ink** (shapes where you fly) | 2 on, as it darts, every 14 s | what is astern | its arms snap shut, its small bells light in turn: 1.2 s | the great bell fires as it leaves: a lane 450 long and 40 wide, 30. A cloud of burning slag hangs along it 7 s, 6 a touch; it darts once more from behind it | off its line. The cloud is a lane, not a wall: over it, under it, or through at a cost |
| **The swat** (close) | 1 on, when someone is within 150 of a crusher, every 4 s | who is there | that arm draws back: 0.9 s | one sweep in 0.7 s, reach 170 from the shoulder: 30, thrown 60. From stage 2 the line arm on that side follows with a second, low, 0.6 s later: 18 | under the elbow, toward the hull; then stay in, the second passes below |
| **The closing** (its great move) | once at 60%, then stage 3, every 24 s | you | it comes stern first, every arm wide, beak open: 2.4 s | the arms close round you over 2.6 s, then shut, and its throat fires down the middle for 1.2 s: 80, reach 560, for you or any mate in it | out between any two arms (gaps of 110 falling to 25); or hurt any one arm by 100 and it flinches open; or put 200 into the open beak, which takes double. Boost is quick, never needed. Its throat is bare for 2 s after |

**Stages.** 1: the shears, the crush, the lines, the swat. 2: the ink; the second swat; it darts more. 3: what arms it has left do two things at a time (the lines come back as the shears close), and it closes.
**What breaks:** each arm, in any order (crusher 280, battery 200, line 160), leaves a burning stump and takes its share of its attack; the closing has a gap there for good. **With both crushers gone** it keeps its distance and lives by its batteries and
lines; **with both batteries gone** it comes close; **with no arms** it has its jet, its beak (a burst of flame astern, reach 180) and its speed. The hood is one with the hull: plates come off it at each stage, and the bared shoulders take half as much again. By hull alone: its sides whenever it darts,
and the beak; no arm covers the hull while they are open.
**How it dies.** The arms open one last time, all at once, as wide as they go, and stop. The fire goes down each from the shoulder, the elbows give way and they drift off; the hull flies on alone, out of true, and breaks at the collar.
**Hardest to build:** (1) six arms, three kinds, hit where they are drawn: eighteen boxes that move; (2) the closing round a moving ship with squadmates near; (3) at 300 its arms reach past the edges of the screen: warnings must be seen on the hull as well as on the hands.

## The pick, and the doubts

**D.** It keeps the look the owner likes, answers "just dive bombing" with a fight that changes with distance, and changes again as it breaks; no other boss folds a wing across itself or falls on you. Doubts: from the front, claws folded, it is heavier under the chin than the first
Ray; and the shield needs care, or it reads as a time when you may not shoot. **E** is the stronger monster near to, and its arms the better to take apart; but far off and shut it is the plainer ship, it is the bigger build, and stern-on it is a cousin of the Maelstrom's arms.

# The first round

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

## The first round's pick, and its doubts

**The Kraken**, if the arms can be afforded: the most varied fight, a boss you take apart in your own order, and a great move nothing else in the game has. **The Ray** is the safest: the best outline at 800, the
least new code, and a fight in clean passes. In the game's list a Ray is nearest to creatures there are already (the skimmer and the veilwing are small rays); the Kraken's opening is a cousin of the Maelstrom's
three arms, though those only bare a ball; the Breacher's split bow is a cousin of the Ironmaw's jaws, and its shape the plainest far off.
