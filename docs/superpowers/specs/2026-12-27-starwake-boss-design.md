# The last boss: the Gate, then the Starwake

*(Owner, 27 December 2026, on the story's last chapter)* "Can we make it some mega boss fight? Hardest one we can find? Like bad
or even normal players will lose to it?"

*(Owner, 27 December 2026, on the first round's three wrecks)* "For C, can we make it so it's more combined together, the ships? Also, can
we have different stages of it, 5 stages, with 16 different ways it attacks (could be varying weapons?) It also need to look more Bloom like
right?" They are still deciding on the boss.

*(Owner, 27 December 2026, on the film of the third round)* "Okay I like diff stages. But it doesn't feel there's any good attack? At least from the film. The
design is pretty cool." So its look and its five stages stay, and **its sixteen attacks are new in the fourth round** (below).

*(Owner, 27 December 2026, on the film of the sixteen)* "For the final boss fight, can you make it so that the scythes aren't something that we throw? It's very cheesy and weird
to throw that around". Offered two with the horns rooted in the ring, A (the cuts) and B (a hand that closes on you), and the throw in Let go without the flight home: "Let's do A. And yeah drop
the flying back." So **attack 10 is now the cuts, chosen; in attack 11 the thrown ship never comes back; the other fourteen are kept.**

*(Owner, 27 December 2026, on that film)* "Yeah shoot it off - drift, then flies back for a bit. This boss should be very difficult. Add another alternative to the barrel where instead of the outside barrel, it can
alternate and shoot the filled barrel, is that making sense?" So **the barrel has a second form, a horn you shot off does fly home, and the boss is to be very difficult.**

This replaces "there is no boss" in `2026-12-23-starwake-story-design.md`, Part 3, "The last sector". Only the sentences above, and what they choose, are the
owner's. **Everything else is a proposal, not yet approved.** Every number is a starting value for a build to measure; where a figure was
measured it says so. Pictures: `docs/mockups/starwake-boss/` (`design.jpg` its look, `attacks.jpg` its attacks; the models are in `gate.js` and `swallowed.js`, the
attacks in `attackscenes.js`). The films: `npm run round -- docs/mockups/starwake-boss/attacks.js <out> --film`, `barrel.js` for the barrel alone, and `design.js` for how it changes from stage to stage.

## The fight in short

1. **The Gate** (about 8 1/2 minutes). One great ring that has swallowed the warships of both navies. Five stages, each a new shape; sixteen attacks.
2. **The Starwake** (about 2 minutes). Broken open, the small ship at its heart tears free and fights you: the ship you are about to win.
   *(My reading of the owner's five stages: they are the Gate's, and the duel stays after them.)*
3. **It is not killed.** Beaten, it hears the last watch say "You can come in now", and stops. You fly it out.

## The Gate

**One thing, not six ships.** One closed ring of plum flesh under lapped plates of bone, with a round door in the middle. On every other of its six arcs a whole warship lies
sunk to its back half in a sheath of plates; between them three horns lie folded along the rim. The ships are the game's own, in their own shapes, guns and paint: a **Hegemony Bastion**
(bow, gun deck, castle), a **Compact Talon** (bow, guns, bridge), and a second Talon further gone, only its bow still a ship. The Bloom's plates climb their flanks from behind, and
its flesh and red light run forward in their seams. Asleep, four hoods slide out over each ship and hide it: three long swellings under the plates.
About 1,600 across shut, 1,800 awake, 2,450 with everything out, 2,700 broken; 750 deep, its drives included; and a hole 280 wide between the open petals.

**It is the game's own Bloom.** The Crescent's bone plates with their thick lips, dark plum ones between them, plum beneath, red light in the seams that beats slowly round the ring, green in its
engines and grown guns; the horns are the Crescent's curve. Its growths stand in clusters where the arcs meet. Only the heart is gold: the Starwake's light, seen nowhere else on it.

**Its face** has one bright thing on it, the green eye. Its six guns stand in three pairs and stay dim until they fire. **Its back** has three great drives in sheaths, ribs of bone over
flesh and light, and between the drives the horns' roots, each a shoulder of plates with a blade raked astern.

**Not chosen: C1**, half metal and half Bloom, each warship's whole deck side bare; at a distance its colours cut the ring into six again.

**It moves** as a wheel: its engines burn along the rim, so it never stops rolling, and it flies face about, on its edge, over you and round. It never
stands off and floats.

## Its five stages

Each is a new outline, so a pilot far off knows the stage without a word. Its hull says when (the marks are starting values).

| Stage | Hull | What it looks like | How it moves | Time |
|---|---|---|---|---|
| **1. Asleep** | to 86% | A shut disc, no hole in it, its horns folded along the rim, three long swellings under its plates, its guns drawn in, hardly lit | Rolls slowly, comes straight on | 1:15 |
| **2. Awake** | to 62% | The door folds back on a green light, so there is a hole through it; the hoods slide back off the warships, whose bows lift clear of the rim; the horns lift; six grown guns push out | Rolls quicker, passes over you and turns | 2:00 |
| **3. Unfolded** | to 38% | Three horns and three warships swing right out: a great throwing star, over half as wide again as it was asleep | On its edge as often as on its face | 2:00 |
| **4. Broken** | to 16% | The ring breaks into six arcs: two wheels of three, the horns' close round the shut door, the warships' outside it, turning against each other | The wheels lean over; the whole drifts and lunges | 1:45 |
| **5. The heart** | to nothing | The arcs drift dead. The throat grows a coat of plates, throws its six petals wide for a star of blades, and its gold heart hangs bare on three arms | Small and quick, a fighter's turns; it lunges | 0:50 |

**Between stages, a breath of ten seconds** while it changes: it fires nothing, and the change is a thing to watch. Its hull still takes harm. Each
change shakes one old lifeboat loose with its lamp lit; fly by it and it mends 10% of your hull. It waits 30 seconds, and nothing asks you to take it.

**The whole:** 7:50 of stages, 40 seconds of breaths, 2:00 of duel and a few seconds to break open: **about 10 1/2 minutes, 12 at the most**. If it runs longer in
the build, stages 2 and 3 give first.

## Its sixteen attacks

Fire in sheets as wide as the ring, not volleys: each is one plain shape with one plain way out, and most are the ring's own body. **(great):** the great one of its stage, the picture you
remember it by. *Numbers are first values: how fast it comes, what it takes of a stock ship's full hull.*

| # | Stage | Attack | Weapon, and who for | You see | The way out | First numbers |
|---|---|---|---|---|---|---|
| 1 | 1 | **The wall** (great) | Fire out of every seam of its face; all before it | The seams light from the middle out, but on one arc, which stays asleep: 1.7 s | One wall of fire as wide as the ring, open in a slice before the sleeping arc. The slice turns as the ring rolls: be in it | 430 a second; the slice 31 degrees wide, turning 17 a second; 35% |
| 2 | 1 | **The pinwheel** | Its rim engines; all | They swing out and whiten, 1.1 s | Six long arms of fire, a wheel twice its size. Turn with it, between two, or leave its plane | Out to 1,700; one turn in 7 s; 12 a second in an arm |
| 3 | 1 | **The lid** | Fire off its whole rim; you, or a squadmate | It comes flat over you, its rim lights, 1.2 s | Fire falls from the rim all round, a bell as wide as it is. Dive out under the hem | Shut in 3.3 s, 1,300 deep; 30% through it |
| 4 | 2 | **The barrel**, hollow or filled | Fire out of the rim of its hole, or out of the whole hole; whoever is before it | *Hollow:* its six guns light green, and rings of thin light draw where the wall will be, 1.2 s. *Filled:* no rings; its green eye turns to white and orange light that fills the hole, 2 s | *Hollow:* a barrel of green fire, and none inside. Fly up it at the bare eye, or be right outside. *Filled:* the middle burns, in great rolls of orange fire. Be outside it | *Hollow:* 600 across, 2,350 long, for up to 5 s; it sways; 15 a second in its wall. *Filled:* 380 across, as long, for 1.8 s, a third as thick for its first moment; 30 a second in it |
| 5 | 2 | **The door** (great) | Itself, its face ablaze, and its six petals; you | The face takes fire, the rim goes green, 1.6 s | It comes over you and the door shuts: through it, or wide of it. Caught, you are thrown out behind, never held | 560 a second; the door shut 0.6 s after it passes; 40% from the face, 20% from the petals |
| 6 | 2 | **The old war** | The great guns of the swallowed ships, each at the other two; all | A thin line from each to each, 1.2 s | They still fight each other, across you: three rivers of fire make a triangle that turns. Stay between them, or outside | Four seconds; 8% a shell |
| 7 | 2 | **The slot** | The Hegemony ship's time fuses; you, or a squadmate | Two flat grids of lines, 1.1 s | A floor of flak and a ceiling of it, and a slot between that narrows and tilts. Fly it wing to wing, or out by its end | 2,300 wide; 460 high to 124 in 2.2 s; 10% a burst |
| 8 | 3 | **The cartwheel** (great) | The whole star, a fan of fire behind each spoke; you | It rolls faster on the spot, 0.9 s | It rolls over you, as wide as your sky: through, between two spokes, or wide of it | 640 a second; a turn in 3.3 s; the way through is a quarter of the ring; 40% |
| 9 | 3 | **The rope** | A great beam from the point of each horn and bow, three green, two blue, one orange; all | Six thin lines, 1.2 s | Six beams stand round you, and the ring wrings them like a rope. Out between two before the waist is tight, or stay in the waist | 2,500 long; from 1,200 off to 400 in 2.4 s; 18 a second |
| 10 | 3 | **The cuts** (chosen) | Its three horns, rooted in the ring; two slashes at you, one at a squadmate beside you | It turns its edge to you; a horn winds back and lights from root to point, and a thin line shows where it will pass, 0.95 s | It slashes with one horn after another, its whole weight behind each. Where an edge has passed the dark stays cut: a great curved sheet of fire that does not move. Each crosses the last. Weave between them, or go wide | A horn reaches 800; 0.55 s through 210 degrees; one every 0.95 s, three in all; a cut is some 400 wide and burns 2.4 s, gold and then red; 30% from a horn, 15% from a cut |
| 11 | 4 | **Let go** (great) | One whole arc, with its warship and all her guns; you or a squadmate | Its threads part and its drive lights, 1.1 s | A capital ship is thrown at you, firing. Climb over her deck, or go wide. Once past you her drive dies, and she burns and breaks up behind you. She never comes back | 760 a second; 40% from the hull, 6% a bolt; once for each warship it has left: three at most, 35 s apart |
| 12 | 4 | **The millstones** | Its two wheels; whoever is between | They part, one before you and one behind, faces alight, 0.9 s | They clap together. Out sideways, or through the hole of either | Shut in 2.2 s; 40% between them, 15% from the ring of fire that goes out |
| 13 | 4 | **The geysers** | Its broken plates; whoever is close to its face | A plate glows half a second before it goes | Fire stands up out of the ring's own ground in pillars, left and right. Weave, or pull up and away | 700 high, 1.2 s each, five a second along your way; 20% |
| 14 | 5 | **Wreck to wreck** | The heart itself, twice; you, then whoever last hit it | The wreck it goes for lights, and a lane as wide as itself, 1 s | It leaps from one of its dead arcs to the next. Out of the lane, whichever side | 2,700 long in 0.95 s; 40% |
| 15 | 5 | **The flower** | Six petals of fire out of its own six; all | The petals light at the root, 0.9 s | They rise, curl over and come down all round it. Go in close, not away; or out by a dark gap | 2,600 wide in 2.1 s; 15 a second |
| 16 | 5 | **Whole again** (great) | Its dead ring: every arc it has left, from all over the sky, once, at its last quarter; all | A circle is drawn where the ring will shut, 2.7 s | For a breath it is the ring again; then it bursts. Get out by the front or the back, and keep going; or by the gap of a ship it threw | Shut at 3.6 s, bursts at 4.9; 40% from an arc, 30% from the burst, which dies 1,700 out |

**The barrel's two forms** are one attack, and it alternates: hollow, filled, hollow. One may follow the other at once, so you go in and then out. The hollow wall always goes out first, from its root, before the filled one comes, so the way out is never shut:
the eye takes light as the wall dies, 2 s before the fire. From the very middle that is a turn and some 200 to go, which 130 a second does (boosting; without it, start from nearer the wall). *To measure: the slowest stock ship, and whether hugging the wall, between
the two, is too safe a place; the sway is meant to spoil it.* Shape and colour both tell them apart: rings and green, or a full bright hole and orange. It is no beam of the Dreadnought's or the Maelstrom's: it never sweeps, and it is
fire that rolls out in lumps and bends as it stands.

**What Let go costs it.** Every throw spends one of its own three warships for good: her great guns, her arc of the ring and her share of its fire. It has three, so it can do it three times and no more, and
stage 4 (1:45) has room for them 35 s apart. The gap she leaves never closes. After it the millstones have a hole a third of a wheel wide, one more way out, and after the third throw there is no outer wheel and no
millstones: only the geysers are left, and it is nearly spent. In stage 5 it leaps between the arcs it still has, never fewer than the horns' three. **Whole again** shuts with a gap of a sixth of the ring for each ship thrown, and
its burst takes 5% less for each: 30, 25, 20 or 15%. So a pilot who draws the throws and lives has an easier end; it never throws because its hull is low, only as its turn comes. *(In the film none has been thrown before it.)*

**Five to remember it by:** the wall, the door, the cartwheel, let go, whole again. Live at once: three in stage 1; five in 2 (the wall as well); four in 3 (the slot as well); three in 4; three in 5, the last
only once. Never more than two in the air together. **New ones each stage:** 3, 4, 3, 3, 3.

**What went, and why.** *Kept, and made great:* over you and the door (now one), both navies (they fire at each other), horns and bows (they wring), the cartwheel, let go, the
lunge (from wreck to wreck), the pinwheel (arms, not a flat sheet). *Gone:* the closing ring, the road of small gates and the wall with a gap were bolts out of small things;
the Devilfish has a noose, and walls with holes. The lifeboats and the thorns were small things to shake off or shoot. The shears of the two wheels said little, and the lost fleet was the
Crescent's trick. The petals became the flower. *In their place, all from its own body:* the wall, the lid, the barrel, the slot, the cuts, the millstones, the geysers, whole again.
Two were tried and thrown out when fresh eyes ranked them: a coin that tumbled at you (too like the cartwheel) and a beam that leapt between small gates (too like the old war).

**The scythes went too** (its three horns whirled off, went by you and came home): thrown horns were "very cheesy and weird" to the owner. In the cuts nothing leaves its body and nothing flies at you: what is left behind stands still.
It is not the cartwheel, which rolls over you with a fire behind every spoke, nor the slot, whose floor and ceiling close: the cuts stand where they were made, and only the next one moves.

**Against the Devilfish as built** (ripple, drill, horns, lance, whip, cross, breach, noose, shears, its great move) none repeats. Two stand near: its ripple leaves one gun dark, as the wall leaves
one slice, but the wall is one sheet and its slice turns; its shears are two beams, the rope six that twist. The Ovarch's burst has gaps before its dead glands too: a sphere, not a wall.

**The threads between the arcs in stage 4 are light only:** they show which arcs make a wheel, and harm nobody.

## Its trick: it mends, and it takes in what is outside

The hull's three rules, and no other boss has them.

| The rule | What it does | What you can do |
|---|---|---|
| **Close the wound** | A great gun, horn, bow or hood shot off leaves a gap lit red, soft: half as much harm again. Plates close over it from both ends in 40 s, and the part is back at half strength, once and no more | Shoot the gap; any hit holds the plates still for 3 s. Or leave it and shoot elsewhere |
| **Keep them warm** | Kindness that harms: the lid, the barrel and the door close round you | Out under, or go on through |
| **Leave nobody outside** | A horn or bow you shot off drifts for 6 s, lights its engines and flies home along a line drawn for all to see. Its dead ring comes home too, once, for Whole again. The horns that slash never leave it, and a ship it throws never comes back | Keep off the line, or shoot it: what dies on its way never comes back |

**Mending never shuts a ship out.** Its hull comes back only after 8 s in which nobody has hit it (the Starwake's own rule), 0.3% a second, and
never past the last stage's mark. So one hit in every 8 s, from any gun, holds all of it.

**Fair to every way of flying.** No part must go first, and the hull always takes harm, shut or open. A gap, an open sheath or the bare heart is quicker, never required.
Nothing asks you to hide. It comes to you, so a short gun and a long one both get their turn.

**Who it goes for.** `bossquarry.js`, as every boss: small guns at whoever is near or hurting it, favouring you; one aimed attack in four at a
squadmate, whose warning is on them. The attacks marked "all" go for everyone. A pilot who hangs far off still draws three aimed attacks in four.

**Not used, because another boss has it:** thrown rocks, going dark, jumps and mines (Ghost), sweeping beams, a rolling broadside
(Dreadnought), a pull or jaws (Ironmaw), orbs and laid beams (Maelstrom), coming apart into three (Prism), sound (Organ), gas, lightning and
bubbles (Storm Fort), acid and eggs (Ovarch), drones (Swarm), missile doors (Arsenal), a deck of fighters (Carrier), winches and waking the dead
(Crescent), and the Devilfish's ten (above).

**Warnings.** A light on the part itself, then the thing. Only what is about to hit you is said in the middle of the screen; the rest is in the comms.

## The Starwake, one on one

The built model (`src/gen/shipkit/starwake.js`), at its own size, 15.5 across, in no side's paint. The Gate falls dark round you and is the only cover.
Your wing keeps both navies off. *(Proposal: they neither hurt it nor are hurt, so nobody can win it for you by your sitting out.)*

It flies by the game's own flight, with the handling in the story design: turning 1.62 and top speed 1.38, against your ship's own. All of it is what
you will have, turned on you:

| From | Attack | You see | The way out |
|---|---|---|---|
| Its wake | **Across your way.** It cuts before you and leaves two bands for six seconds. They burn 12 a second, and your missiles lose it in them | Its wingtips flare, 0.6 s | Over, under, or between the two |
| Its handling and wake | **The knot.** One tight turn round you that ends in a cage of its own light | It rolls on its side as it starts | Out where it began: the oldest light fades first. *(The Devilfish lays a line of fire in its wake too; one of the two may have to give)* |
| Its breath | **The dash.** Straight at you at full boost | Its plates lift from the spine outward, 0.8 s: the whole warning is on its back | Aside when the last plate is up |
| Its guns | **Both housings.** Two aimed shots every 1.2 s, three pairs | The vents behind them snap open, 0.5 s | Keep turning; one straight second costs you |
| Its four racks | **All racks.** Eight seekers, two from each | The racks fill, one after another, 1.5 s | Shoot them, flares, or lead them through its own wake: they lose you there as yours lose it |
| Its healing hull | **Closes its wounds.** After 8 s without a hit a plate shuts, and with it one twelfth of its hull | The plates stand open on the side last hit | Any hit, from any gun, holds them. The open side is soft |

**The last quarter:** all its plates stand open and stay open. It is quicker, mends no more, and is soft all over.
**Close to:** it is a small quick ship, so the lead mark and homing work on it as on any fighter, and its hit size is the 4.5 the story design gives yours.

## The ending

Its hull never reaches nothing. At the last mark its engines go out and it coasts. The recording you carry since chapter 4 plays, in the last watch's
voice: **"You can come in now."** No shot leaves your ship or its. Its plates shut one by one. You hold beside it, and it speaks the three lines
already written: "Somebody is outside." "Are you warm?" "There you are." Its hatch opens, and you have it. Ahead, the beacons light one after another
down the road, and you fly out along them with the wake behind you for the first time. Then the ending's page, as written, for your side. The chapter's words do not change.

## How hard

| Pilot | Wins, of 20 *(targets, nothing measured)* |
|---|---|
| Weak | about 0 |
| Average | 2 to 3 |
| Strong | about 10 |

*(Owner, 27 December 2026)* "This boss should be very difficult"; of the story's missions, "it shouldn't be a simple match". The three targets above stand as what that means, until a build is flown.

*(Owner, the same evening, on the average pilot dying in 40 of 48 before stage 4)* "It's okay if it dies. It's fine. The mission is supposed to be hard". So how often the average hand dies is written down and is no target.
What is asked of the build: the good hand is made to work, dying in 5 to 15 of 100 in the first three stages; no single blow over 40% of a stock hull; no sign made shorter; a way out of every attack; and in good hands every stock ship can get through.

- **10 to 12 minutes** for a win. Losing costs that run only, and the last sector is offered again in the next.
- **Lost to what can be learned.** Every attack has one warning and one way out that never change; order varies, shape does not. At most two aimed
  attacks at you at once, never both from behind. No single hit takes more than 40% of a stock ship from full.
- **What makes it hard:** its length, attacks that overlap from stage 2, mending that punishes a pause, and a duel after it all. The four lifeboats mend
  10% each and the Gate's end 20%: with the breaths they are the levers that can make it softer.
- **Every stock ship can win it:** the strong pilot must win with each at least 3 times in 20.
- **To measure, in the build:** the three pilots over 20 seeds, each stock ship, with and without a wing, each part shot first, and a passive pilot far off (must win 0).
  If it is too hard, the first lever is how far attacks overlap, then how often; the warnings stay.

## Cost

Limit 12 ms a frame on High. **Not measured in the game.** The model has **89,400 triangles**, against a limit of about 90,000: almost all of the finish is in it, so the build has none to
spare. Nearly half are the three warships, already drawn without what lies in the Bloom and without small fittings.

| Part | Triangles, each | Times |
|---|---|---|
| Arc of the ring: with a warship and its drive, or with a horn's root | 4,700, or 4,240 | 3 and 3 |
| The Bastion; the Talon; the Talon further gone | 21,200; 14,200; 7,200 | 1 |
| Sheath, its four hoods, and what has grown over the ship | 3,200 to 3,800 | 3 |
| Horn; grown gun | 1,380; 300 | 3; 6 |
| Petal; throat; heart | 290; 960; 980 | 6; 1; 1 |
| Stage 5's coat and arms | about 4,000 | 1, never together with the arcs |

About ten draws in instances, in the Bloom's paint and the two navies'. **Far off, a third of it, 20,000 to 30,000:** the warships as plain blocks, the ring without its raised plates, and no grown
guns. No capital ship of either navy is drawn beside it, only their fighters, eight at most. Two dangers: the green light in the hole is see-through and fills the screen as you go through, so it
must fade within 60 of your eye, as the wake does; and three capital ships' worth of small parts are drawn at once. Nothing cuts into anything else as it opens, unfolds or breaks (`modelcheck`: clean). `npm run gpuframe` before any fight is built.

**Its fire is not measured either.** In the film a sheet of fire is drawn with a costly noise and several lie one behind another over the whole screen (the wall two, the slot six, the hollow barrel two from
within, the filled one three). The game needs a cheap one, a scrolled picture in place of the noise, two sheets deep at most, and `npm run gpuframe` on the wall, the slot and the barrel before any other.

**What fresh eyes said.** Readers saw only pictures, mixed with the Crescent, the Hive-ark, the Bastion and the Talon. After the second round: a wheel with "turrets and scraps" in it, a doughnut
behind, stages 1 and 2 told apart by light alone. For the third, the ships were drawn whole and large, and two more fresh readers looked. The first knew the fleets (the ships 80 to 95% sure) but
called the sheaths "armadillo shells" and "prawn tails", the lid flat and the back a jumble; the sheaths got a few broad plates in place of many alike, and the back was cleared. The second:
"the same species, grown huge", the ships "infected and taken over, not docked" (Compact 95%, Hegemony 75 to 85%), the green core the first thing to shoot at, finish 6 to 8 beside the Bastion's 9 and the
Crescent's 8. Mended after it and **not read again**: green film over the petals, hoods poking through each other, the plain door, the heart's light vying with the eye, three sheaths all alike.
**What fresh eyes said of the attacks.** Two readers, each new, saw stills with the attacks' working names. The first ranked the door, let go and the wall highest, and the cartwheel, the rope, wreck to wreck and a fire
that ran round the rim lowest; its hardest word: "with no player in view, many of these are things happening far away, not attacks on you". So all but a few moments are now seen from behind your ship, three attacks
were replaced (the lid, the slot, the geysers) and the rest of the lowest drawn again. The second: let go, the rope, the old war, the door, the millstones, the geysers, the wall, the barrel, the pinwheel, the lid, whole
again, the scythes (since replaced), the flower, the cartwheel, wreck to wreck, the slot. The last four were mended after it (solid floors of fire for the slot, a lane kept in view for the leap, a fan of fire behind
each spoke, dark gaps between the petals), and a circle drawn for whole again: **not read again**. Nobody fresh has read the cuts, the filled barrel, or the ship that breaks up after Let go.
**What may still fail:** asleep, nobody guesses the ships; from the side it is a crowd of great lumps; its horns look a little like claws.

## The wrecks not chosen

**A, the Arrowhead:** six hulls side by side as one broad blade that flies passes over you. **B, the Citadel:** six ships on their sterns round a seventh, coming on end over
end. Both are drawn and written up in full in this file's first version (commit `c2978dc4`).

## Settled with the owner

- The Gate as it is drawn, its five stages and its sixteen attacks, "very difficult": 0, 2 to 3 and 10 wins in 20 stand as the target for now.
- The duel with the Starwake comes after the five stages, as the very last part. Lost in it, you start again from the beginning. Your wing sits it out, and only that.
- A horn **you** shot off drifts, then flies home, and can be shot on the way *(my reading of "for a bit": it drifts for 6 s)*. A warship it throws never comes back.
- The barrel is hollow first (green: be inside), then filled (orange: be out), by turns.

## Built

### Step 1: its body and its fires

Reached only by Tab+Right (again: its next stage) and by the shot, film and measuring tools; nothing of it is in any run. It does not attack.

**Where things are.** `src/gen/warships/gate/`: `rig.js` where every piece stands in any state (`standGate`) and where each muzzle, horn, petal and warship is (`POINTS`), `gate.js` and
`ships.js` the shapes, near and far, `body.js` its hull and its 20 parts. `src/sim/`: `gatebody.js` stages, changes, gaps, mending and the dead ring; `gateflight.js` how it flies; `gatefight.js` its mind,
empty but for its fires; `gateshapes.js` the fires' shapes, which the hits must read too. `src/render/`: `gateview.js`, `gatefire.js`.

**Rulings.** Its role is `greatgate`, as `gate` is the way out of a sector. It has no seal at its marks (100, 86, 62, 38 and 16 in 100): it changes for ten seconds, and is hurt all the while. A hit on a part passes half
(a hood's three quarters) to the hull; the eye and the heart never break; the eye passes 1.2 and the heart one and a half. A bow shot off takes its great guns with it, and they come back no sooner than it does. The dead ring takes none of the hull with it, and lies there as cover till the fight ends.

**Its look** was held beside `design.jpg` and `attacks.jpg` from the same places (`npm run shot -- last-boss --gpu --sheet`; in motion `npm run film -- last-boss`). It is drawn in full to 3,500 off, so all across its sector
(the far version was plain enough to see at 1,800, and drawing all of it costs 0.1 ms more). A gap burns red until its plates are over it. Unlike the pictures: its fires are one sheet
where those had two to six, so a little less deep, and the guns of its warships are drawn without what is under them. Each of its parts pays once: grown back, or dying with its ring after it was lost, it pays nothing.

**Measured** (High and Low, 1728x1000 at ratio 2, ms a frame, best of 4): its five stages filling the screen 6.2 to 6.4 and 1.5; across its sector 6.7 and 1.6; close by its rim 6.2 and 1.4; the wall, the slot and both barrels 6.4 to 6.6 and
1.5 to 1.6. Its body is four draws, its lights, flames and the green road through it one each, and its fires' sparks one. 89,588 triangles near, 20,001 far.

**Two risks for step 2, ruled on** (the first measured in the shapes, the second in flight).

- *Hugging the hollow barrel's wall.* The hollow fire's inner edge is never nearer its middle than 291, and the filled one's edge is 268 out at the most while it stands, but its head is as wide as 353 as it comes. **The head burns
  there**, as wide as it is drawn, so the wall is no place to sit.
- *Out of the middle in time.* From full throttle, the slowest ship (the Mattock) is 66 aside after 2 s, or 159 on boost; the Wayfarer 85 and 205. **The light in the eye is as long as the slowest stock ship, on boost, needs to clear the filled
  fire from the very middle, by measure, and 0.3 s more**; without boost one must start nearer the wall. The fire is not narrowed. `FIRE.filled.warns` is still 2 s: step 2 measures it.

**What step 2 needs** (stages 1 to 3's attacks): choose them in `gatefight.js` `gate`, never while `changing`; light a great fire by `lightFire`, and read its shape for what it burns; take its flight by `ai.fly.hold`; muzzles by
`rig.js` `POINTS`, each on a piece of `ai.stand`, in its own frame (or, for what rode its ring, the dead ring's). The horns' bend for the cuts, and a lost horn's drift and flight home, are not there. A sector of 2,600 at least. **Step 3** (stages 4 and 5, balance): its hull of 9,000 and its parts' are first
guesses; the ring that lies dead is `ai.husk`. **Step 4** (the duel, the ending, chapter 5's sector): it dies with a plain blast, and its dead ring goes with it at once; both must stay for the duel.

### Step 2a: its first seven attacks, stages 1 and 2

**Files.** `src/sim/`: `gateattacks.js` (which comes when and for whom, the attacks themselves as rows, what burns), `gateguns.js` (its small guns); the fires' shapes and their hits are in `gateshapes.js` (`BURNS`). `src/audio/gateear.js`.
Tests `tests/gateattacks.test.js` (when, for whom, what a blow does), `gatewaysout.test.js` (each hits who flies on and has its way out, every ship and side) and `gateseen.test.js` (its signs are seen); tools `tests/tools/gatefight.mjs` (the fight, by stage and attack) and `gateways.mjs` (one attack, every ship and side). Stages 3 to 5 add a row each, with its `likes` by stage.

**Changed from the design, by measure.** Stock ships do 49 to 71, not the hundreds some ways out asked for.

- *Every attack* is laid where whoever it is for will be if they fly on, so doing nothing is hit and there is a way out near. A blow is a share of a stock hull (100, or the ship's own where that is less), times the sector's scale of a boss's damage (1.5 at sector 12, 1.8 at the most).
- *Its hull* is 3,300, not the first guess of 9,000, and a hit on one of its hoods passes three quarters of it.
- *The pinwheel* cannot be turned with: its way out is out of its plane. Its sign is 1.5 s, its arms thinner, and it burns 30 a second. It leaves only once its arms are out: going sooner, it carried them over whoever had just got out.
- *The lid's* sign is 1.45 s; it comes over ahead of you, shuts like an iris, and goes on past whoever is under it by its reach and 105.
- *The hollow barrel's* sign is 2.3 s, its wall laid on you, and it burns 26 a second; it comes on at only 20 a second meanwhile: at 45 it burnt who had got out of it. *The filled one's* is 4.15 s: the Mattock on boost, from the very middle, with the Gate flying fast as it begins, was still caught in 1 of 96 at 4 s and in none of 240 at 4.15.
- *The door* comes at 480 a second, from 1,200 off or more, its hole passing behind you. Its petals shut behind whoever it is for, too late to burn them: only somebody farther along its way can be caught by them.
- *The old war's* rivers are brought over you with its roll held; *the slot* is laid 110 above or below you, and does not come once the Hegemony ship's great guns are shot off.
- *Two in the air:* a lid whoever it was for has got out of still burns down where it is, beside its next attack.

**Past your shield.** A fifth of each blow of its great fires burns the hull, shield up or not (`THROUGH`), by the same way past a shield as the Organ's sound. Only the last boss has it.
The comms say so the first time it burns you so. Its page of the field guide is written (`encounterfacts.js` `greatgate`) and says it too, but is not in the catalogue until its fight is in a run (step 4): a page
nobody can earn would never let the catalogue be full.

**How hard, so far.** 48 fights a hand, sector 12, a wayfarer alone, hands that take the way out of what they see:

| Hands | Would have died | Hull lost by the end of stage 2 | Stage 1 | Stage 2 |
|---|---|---|---|---|
| Average | 16 of 48 | 81% | 88 s | 136 s |
| Good | 0 of 48 | 19% | 69 s | 115 s |

Of each attack, how many land on the average and the good hand: wall in stage 1 48 and 20 in 100 (over the four samples of 48 fights flown with this sign, 42 and 24), lid 45 and 7, pinwheel 30 and 12, hollow barrel 36 and 26, filled 25 and 13, door 40 and 7, old war 30 and 13, slot 37 and 24, wall in stage 2 22 and 7.
With nothing past the shield (`THROUGH` 0, 48 good-hand fights) the good hand loses no hull at all: that fifth is all that wears them down.

No stock ship that takes a way out at once is caught, from any side (`gateways.mjs`; the filled barrel's asks for boost).

**Its film** (`npm run film -- gate-attacks`): each attack from aside, with what is safe marked by the film, then from the seat. A fresh reader of its stills could tell every attack and its way out from aside, but from the seat alone only
the door: there the hull about you fills the view and a fire is a sheet across it. What tells a pilot is the sign, the line in the comms and the arrow at the edge.

**Its sounds** are all borrowed from the Devilfish and others: none is its own yet. **Not in it:** its attacks in stages 4 and 5 (stage 3's: step 2b).

### Step 2b: stage 3's attacks, and the horn that flies home

**Files.** `src/sim/`: `gateunfolded.js` (the three attacks' rows, how its horns slash, how it folds), `gatestray.js` (a horn or bow on its way home), `gatehelm.js` (how any attack has its body); the shapes and what they burn are in
`gateshapes.js` as the others'. A horn at its slash is `lash` in `rig.js`. Tests `gateunfolded`, `gatestray`, with `gatewaysout` and `gateseen` for all ten; tools `gatefights.mjs` (many fights put together) and `gatesigns.mjs` (how much of a sign is on the screen).

**Changed from the design, by measure.**

- *The cuts* come one every 1.8 s, not 0.95: a stock ship at 50 to 70 needs that to be out of the line. Each is laid along the way whoever it is for flies, so that quicker or slower is no way out, and at least some 50 degrees across the last.
  One for each horn it still has. The second is a squadmate's if one is within 700 of you. It draws its horns and ships in while it slashes, or its bows would sweep through you as it rolls the next horn up.
  A horn is straightened and hooked along its chord as it swings (its place in the rig, no new drawing cost): it does not bend like a whip.
- *The cartwheel's* sign is 1.7 s, and it turns once in 5.7 s, not 3.3. It times its roll on whoever it is for, so that they are in the back of a fan. Its spokes stand in pairs, so the ways through are three.
- *The rope* waits 1.4 s, wrings for 2.2 and then turns, its waist 390 from the middle; 14 at each touch in place of 18 a second. From well outside, away; from anywhere near, into the waist.
- *A horn or bow shot off* is hung on it anew at half its strength as it drifts, so it is a thing to shoot at; it passes the hull nothing, and does 22 to whoever is ahead of it on its line. It drifts for 6 s and lights its engines for 1.1, then flies at 300, and within 2.5 s
  goes round with the ring, or in stage 4 its broken wheel, as its place does: its place comes round at up to 2,000 a second, faster than anything could fly after it, and before this one bow took over 90 s. It is home 8 to 17 s after it was shot off (32 of them, stages 2 and 3, mean 13). It does so
  once, in place of the 40 s its gap took to close; the other parts' gaps close as before.
- *An attack is given up* if what it is made with is shot off as it gets into place.
- *A horn shot off in the middle of the cuts* cuts no more, waiting, winding back or swinging, and the next takes over; a spoke shot off as it rolls has no fan, and one home again meanwhile lights none before the next.
- *The cartwheel goes over you wherever you are*, as the door does, out of the sector too: held back at its edge it never reached who was there, and stood at it for up to 40 s.
- *With almost every horn and ship shot off* it still attacks: its wall, which its ring needs nothing for, comes by turns with what it has left, or alone.
- *It changes to stage 4 in the middle of the cuts* from where its horns and ships are, not in a leap.
- *Two in the air*: its three cuts are one attack, and stand together.

**From step 2a.** Each attack but the pinwheel and the barrel stands and holds its sign back till the Gate is on the screen of whoever it is for, 0.6 s at the most; then the arrow at the edge marks it. The door's petals now shut as it goes by: who takes the way out in time is 150 from the
middle of its hole and is not touched, who is 0.9 s late is often caught by them. The wall and the slot begin from as far off as in step 2a.

**What overlaps, from stage 2.** What makes good hands work is more at once, not harder blows: no blow was raised.

- *The next attack begins sooner:* no rest between two (0.4 s before), quicker into place (2.9 s in stage 2 and 1.6 in stage 3, before 3.9 and 2.5), and while what it let go still burns it takes sooner what it can begin from where it is. Never more than two at once, never a second from behind.
  Most of its attacks go with its own body, so only the wall, the slot and the cuts can burn on beside the next: a sixth of its signs in stage 2 and a fifth in stage 3 light as another still burns.
- *The door begins from as far off as whoever flies at it needs.* It used to wait for them at one distance, and one who flew straight at it kept it from ever coming.
- *Its small guns fire on through its attacks* from stage 2, and stray 0.4 as far then. They hardly reach the hull, but they keep a shield from coming back.

**With a wing.** The second cut's sign is on the squadmate it is for, who gets out of its way. A slot at a squadmate is one attack fewer at you, which no longer rest can make up for: about one attack in twenty-five.

**How hard.** Stages 1 to 3 in one go, sector 12, 48 fights a hand, a wayfarer alone, 450 s at the most (the good hand on the code as it is; the average one just before the last small mends). Asked: the good hand dies in 5 to 15 of 100. The average hand's figure is no target (see "How hard").

| Hands | Would have died | Hull lost | Stage 1 | Stage 2 | Stage 3 |
|---|---|---|---|---|---|
| Average | 38 of 48 | 198% | 88 s | 100 s | 170 s |
| Good | 5 of 48 | 55% | 75 s | 56 s | 113 s |

*(Before the overlaps: 28 and 4 of 48.)* How many land, average and good hand: wall 43 and 20 in 100, lid 27 and 8, pinwheel 29 and 14; door 40 and 21, hollow 47 and 30, filled 17 and 8, old war 24 and 13, slot 39 and 24; in stage 3 the cuts 33 and 15, slot 57 and 43, cartwheel 29 and 29, rope 30 and 34.

**Stage 2 is shorter than the design asks** (1:00 to 1:40, not 2:00), the Gate being nearer to its pilot; its hull's marks are what would lengthen it, once all five stages are flown together.

**Four stock ships in good hands**, 900 s at the most:

| Ship | Would have died | Through stage 3 in time | Stage 3 |
|---|---|---|---|
| Mattock, the slowest | 4 of 24 | 17 | 309 s |
| Gunship, the shortest gun | 6 of 24 | 19 | 275 s |
| Interceptor, the lightest | 3 of 12 | 12 | 76 s |
| Ironclad, slow and weak of gun | 0 of 12 | 12 | 48 s |

So at least 13 of 24 reach stage 4 even in the two that find it hardest. Those two take over four minutes for stage 3, where the design has two: they are often out of their guns' reach and it mends meanwhile. (The last two ships were flown before the reviewer's mends; the other stock ships were not flown.)

**Measured** (High and Low, as above): the cartwheel 9.4 and 3.6, the rope 6.3 and 1.4, the three cuts 6.3 and 1.5, stage 3 with no fire 6.3 and 1.4. The attacks' step makes nothing.

**How much of a sign is on the screen as it lights** (`gatesigns.mjs`, good hands, few of each, so rough): of the wall two thirds (66 to 70%) and of the door about half (48 to 64%); pinwheel 70, lid 34, hollow 58, filled 36, slot 35, old war 18, cartwheel, cuts and rope 34 to 37. **This is settled as it is.**
A pilot is turned away from the Gate more than half the time, so no distance shows them the whole of it: begun 100 to 200 farther off and held back up to 1.2 s, the wall came to 79% and the door to 60, but stage 1 took 142 s in place of 88 and the attacks grew soft. What is off the screen is
told by the arrow at its edge and the line in the comms, as for every other attack in the game.
