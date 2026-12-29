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
2. **The Starwake** (some 5 minutes). Broken open, the small ship at its heart tears free and fights you: the ship you are about to win.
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

**Between stages, a breath** while it changes: ten seconds the first two times, some four the last two. It fires nothing, and the change is a thing to watch. Its hull still takes harm. Each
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

**Mending never shuts a ship out.** Its hull comes back only after 8 s in which nobody has hit it (the Starwake's own rule), 0.3% a second, never while an attack has its
body (who is in its fire is fighting it), and never past the last stage's mark. So one hit in every 8 s, from any gun, holds all of it.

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

*(Owner, 27 December 2026)* "Yeah let's make it harder! Allow it to rotate through any of the players weapons. Any other ideas to spice it up? I don't want it to be similar to fighting Amos."

*(Owner)* "Is there anything we can do to further differentiate it with a normal duel against other named pilots? I feel like just weapon rotation isn't enough."

*(Owner, of three places offered)* "I like the breaking wreck and inside the jump where we can have an epic battle and end of the road. Can we add any more ways it can attack us? Be creative"

*(Owner, of the ghost)* "Yeah the ghost feels cool! Can you show a video of what that looks like? Same for the breaking wreck and inside the jump."

*(Owner, on the two rough films, of the end of the road)* "is it too short of a battle sequence? What's the battle sequence like? Is not time based but rather health based right? I am okay with the warp part being a once thing, after that I want it to do many rounds of the last breath mixed in with other attacks."

*(Owner)* "I want the starwake to do many variants of the constellation. Where upon it linking - it can A: blow up each point. B: each point charges at you blowing up. C: opens up a warp where a random boss fires an ultimate charge at us (could just be a rotation of 3 bosses if it's too hard. Like the organ blowing or anything else that fits this theme)"

*(Owner)* "For the you again part, make the purple us do three rounds of trail chasing of us, then eventually become a realized reality of us."

*(Owner)* "No to the own trail burns too". Of its riding its own constellation: "How do we show dashing from star to star? I feel no to this". "Do one or two more attack drawn from the story." "In the video I also didn't see it using any of the players pool of ability or weapons".

*(Owner, of its abilities)* "Leave cloak in. Make sure the starwake does the proper attack whenever an ability is used. I.e cloak whenever it takes a large amt of damage or phase blink whenever it see us trying to hurt it. Flares whenever we use missile. Obviously with countdowns on each of the ability so it can't spam any of them or spam abilities as a whole."

*(Owner, of something beyond an attack)* "For the starwake fight, maybe add something that is considered 精神污染 level. Tie in with bloom. What do you think? Something otherworldly." Of the idea, as told to them: "Show me a video of communion." Of its film: "Yes looks good. Maybe when the vision is torn away, every eye shines a bright light beam through the user ship, then fade into the real sky."

**The owner's:** harder; all your weapons by turns; not like Hale; the three places; the ghost; more ways to attack. **Settled with them:** a place for each of its three rules; both its weapons swap about every 15 s;
by its hull, never by the clock; the jump once, then many rounds at the end of the road; the constellation's three new ends; you, again, in three chases and then made real; your abilities, each an answer to something you do; attacks from its own story; Communion, and the light it ends in; your wing sits it out; lost, you start the boss again from its beginning; it thinks it is saving you, so no taunts and few words; the ending as written.
**Everything else here is a proposal**, and every number a first value to measure. Films: `npm run round -- docs/mockups/starwake-duel/duel.js <out> --film` (the ghost, the wreck, the jump), `end.js` for the end of the road and the dash (42 s), `rounds.js` for its rounds, `story.js` for the attack from its story, `communion.js` for Communion (54 s); and `npm run film -- docs/mockups/starwake-duel/guns.mjs <out>` for its guns and abilities, in the real game.
*Where this section and "The fight in short", "Its five stages" or "How hard" give different figures for the duel, this one holds.*

**What makes it no pilot's duel.** A named pilot has one gun, one trick and open space. This has your whole armoury, three places, and a wake that is its needle, its stair and its pen: what it does is written in the sky and stays.
Hale keeps a post: seldom shots, mines, a shield, one place held. It keeps nothing, has no shield, stands still but once, to take you in, and takes you with it.

It flies by the game's own flight and the story design's handling: turning 1.62, top speed 1.38 (83 a second, 207 at boost; a stock ship 60 and 150). No side's paint. Its hit size is 4.5. Your lead mark and homing work on it as on any fighter.
**Its wake burns, 12% a second,** and lasts six seconds, as yours will. Homing missiles, yours and its, lose their mark in it.

### Its three places

| | Its rule | The place | How it gives way |
|---|---|---|---|
| **1. The breaking wreck** (hull to 75%, some 0:50) | **Close the wound.** Unhurt for 8 s, a plate shuts, and 4% of its hull is back, never past 100%. Any hit, from any gun, holds it | The dead Gate's great pieces, adrift round you, 100 to 300 between them | At 75% it fires nothing for 3 s. The pieces fly apart, it tears the jump open and you are both pulled in |
| **2. Inside the jump** (to 50%, some 0:50; once) | **Leave nobody outside.** The road carries both of you: it flies ahead, then behind, then beside, some 17 s each. It mends nothing here | The game's own tunnel, 300 across | At 50% the wall's streaks go out, lane by lane, and it throws you both out where the road ends |
| **3. The end of the road** (the whole last half, some 2:45, in five rounds) | **Keep them warm.** Its trail no longer fades while a round lasts, so the room there is grows less; each breath blows the old of it out. It is quicker, and mends no more. Its plates open for good only at the last pass | Past the last beacon: nearly black, a few far stars | It stops. "The ending", below |

**By its hull, never by the clock** *(the owner's)*. Every time here is what a good pilot should need, never a limit. A place, and a round, ends when its slice of hull is gone: what is already in the air is flown to its end, and the next begins at once.
If a round's attacks are done and its slice is not, two others follow and it breathes again: a weak gun has a longer fight, never a stuck one, and a strong one skips what is left of the round.

**The tunnel punishes no slow ship.** The road moves, not you: 450 to 620 a second for every ship. Your throttle only shifts you within a stretch 600 long; half throttle holds your place, and nothing asks for boost. Behind that stretch is the dark.
It never comes nearer, and only a pilot who stops or brakes for some 5 s drifts back into it: 5% a second at its edge. Steering sideways and up works as in open space; the wall turns you along it and costs 5%.
**A short gun gets its turn everywhere:** in each place it spends at least a third of its time within 150 of you.

### Its attacks

The whole list, and where each stands. One plain picture, one sign, one way out that a stock Wayfarer has. *Harm is of a stock ship's full hull.* **(great):** what its place is remembered by.

| Where | Attack | What it does | The sign | The way out | First numbers |
|---|---|---|---|---|---|
| All through, from the second change of guns | **The ghost** | As it changes guns, a ship of light slides off it, runs back down the wake, and flies its last pass again: the same line, the same shots at the same moments, with the guns it has just put away. Meanwhile it comes at you with the new ones | The light that runs back along the wake to its old end, 1.1 s. Its road is already drawn: the wake | Off that line, and out from before its nose | One pass, 3 to 6 s; its shots do half harm; at every second change of guns |
| All through | **The dash** | Straight at you at full boost. Its two bands are left standing either side of where you were | It turns to you and its plates lift, lit, from the spine out to both wingtips, 0.95 s: the whole warning is on its back | Aside as the last plate lifts, then up or down out of the bands | 207 a second from 250 off; 35% from the ship; no nearer than 12 s apart |
| 1 | **Needle and thread** (great) | It flies in and out through two great pieces, you between them, its wake the thread; then it pulls the thread tight and the pieces come together | The stitches themselves, 3 s; then the thread goes straight and white | Up or down out of the slit, between two stitches. Or shoot one through: two cut at an end, and that end stays open | Pieces 300 apart, shut 3 s after the thread whitens; 40% between them, 12% from a stitch. It sews at 400 a second, faster than it ever flies else |
| 2 | **The long way round** | What it fires away from you down the tunnel comes back out of the other end, behind you | Each shot leaves a thread of light the length of the tunnel, past you on both sides. It turns red half a second before | Be in none of the lanes | Six lanes, 30 and more apart; back after 2.7 s; 20% a lane |
| 2 | **The road remembers** (great) | The wall tears. Outside, in light, is a boss you have beaten, and it fires its one great shot across the road | The rent opens far ahead, 1.3 s; a thin line crosses the tunnel, 0.75 s | The shaft stands across the road and you come to it: over it or under it | Two in a row, from two sides; 28 thick in a tunnel of 300; 38% |
| 2 | **The winding stair** | It winds round the wall ahead with its guns turned in, and its fire stands where it was fired: a winding stair of light, coming at you | You see the stair before it reaches you, 0.5 s or more | Turn round the middle as it turned, on the side away from the light | One turn in 5 s, a turn and a half; from the wall to the middle, so near the middle 25 a second is enough; 33% |
| 3 | **Held breath** (great) | Its shots, red darts, stop in the air about you and hang there in a shell. Then it breathes out, and all of them fly at where you are. It opens every round, and grows | They turn their points to you, and its plates lift, 1.1 s | Go, and turn: they meet where you were. There is always a way out ahead, never closed | 30 to a near shell, 60 to a far one; none within 25 of the line of your nose; 320 a second; 4% each, 36% at most a shell |
| 3 | **The constellation**, four ends | It leaves bright stars as it flies, and lines join them. Then the figure does one of four things: below | The stars themselves say which, 1.7 s; the lines white and broken, 0.65 s | One for each end: below | Eight or ten stars, gaps of 110 and more |
| 3 | **You, again** | A ship of violet light slides off *you* and hunts you down your own trail, three times. After the third it is a real ship: below | It is seen to leave you and run back, 0.8 s; behind you your trail turns violet as far as it has come | Break hard as it closes: it is too quick to follow, and flies wide. Later, shoot the ship | In round 3; and again later, but never while a violet ship flies |
| 3 | **Stay warm** (great) | The cold closes in from everywhere, a glittering white frost. Only about the ship itself is it warm, a great pool of gold that moves with it; and there its guns are. It is the one attack you must fly *to* | The frost gathers far off, all round, and closes over 4 s | Into the gold, and fight it there, close | 7 s of cold; the pool 120 each way at first, 150 if that is too hard; it flies at 45 a second meanwhile; outside, 4% of your hull a second, and frost on the glass; it fires at half its pace |
| 3 | **Communion** (great) | The black sky was never sky: you have been inside the Bloom all along, and its stars are eyes. It takes you in, gently: below | The stars go out of step; then a few of them blink | Hit the real ship three times; it is the one that leaves a wake | Once in the fight, some 15 s and until the third hit. No harm but its rare shots |
| 3, last | **The last pass** (great) | The dash, learnt all fight, three times running, each faster, its plates open for good. First alone; then a ghost of the pass before flies beside it; then two, one on each side. *"Are you warm?"* | The light at its engines, and it stands head on, 0.9, 0.7, 0.5 s; the ghosts are white, and there before it moves | Either side; then the side with no ghost; then up or down | 207, 260 and 320 a second; 35% each, a ghost 18%. Once, at 4% of its hull, which holds there until the third has gone by. Then its engines go out |

**At once:** never more than two of these in the air, never two that come from behind, and nothing new within a second of a great one. The violet ship counts as one. Nothing hostile is blue, but for the fire of guns that are blue in your own hands; its trail is seen to burn whoever crosses it, you or the violet ship. It aims its guns between them. Two in a place alternate, never the same twice running.

**At first, little.** In the first minute there are three new things and no more: its guns that change, the dash, and needle and thread. The ghost comes at the second change of guns, and of its answers only the blink and the flares before the jump.

### The end of the road, round by round

*(The owner asked for many rounds of the breath with other attacks between. The order and the figures are proposals.)* Each round is a slice of its hull, some 30 s for a good pilot, and opens with a breath.

| Round | What it does | What you do |
|---|---|---|
| **1** (50 to 41%) | **Breath: one shell** hangs about you, and flies in | Go, straight out |
| | **Constellation, plain:** fire runs along the lines | Out between the lines |
| | **The dash** | Aside, then up out of its bands |
| **2** (41 to 32%) | **Breath: two shells.** The near one flies in; then the far one | Go, and turn again |
| | **Constellation A: it bursts,** star after star | Out by those that have burst |
| | **Stay warm:** the cold closes in | To it, into the gold |
| **3** (32 to 23%) | **Breath: a shell that breathes,** in, out, in, and then goes | Wait for the third. Then go |
| | **You, again:** the violet you hunts you down your trail, three times. Then it is real | Break hard as it closes. Then shoot it down, in this round or a later one: the Starwake falters, 3 s |
| | **Communion:** the sky opens its eyes, and you are taken in | Find the one with a wake. Hit it three times |
| **4** (23 to 14%) | **Breath: two shells that breathe,** one in as the other goes out | The near one first. Then turn again |
| | **Constellation B: it charges,** the stars tear loose and come | Turn across each, or shoot it |
| | **The dash,** its trail of four rounds all about you | Aside, and not into the trail |
| **5** (14 to 4%) | **The last breath, inside a constellation:** two shells, the plain figure burning round them | Out by a gap in the lines, before the breath |
| | **Constellation C: it opens.** A window, and a boss you have beaten fires its greatest shot through it; then a second window, a second boss | Each boss's own way: below |
| **Last pass** (4%) | Alone; with one ghost; with two | Aside; the empty side; up |

**What changes from fight to fight:** which bosses come, and A and B may change places. All else stands, so the fight can be learnt.

**The constellation's four ends.** You can tell which it is before the lines join, by the shape and the movement of the stars; all are the same pale white.

| End | Its stars | What it does | The way out | First numbers |
|---|---|---|---|---|
| **Plain** | Crosses, quite still | Fire runs along the lines in the order they were laid, and they burn on | Between the lines | 0.26 s a line; burns 2.4 s; 20% as it runs, 10% a second after |
| **A. It bursts** | Round, swelling and sinking, each with a thin ring as wide as its burst will be | Each swells, 0.6 s, and bursts, one after another | Out by those that have burst: nothing is left there | Bursts 46 each way, 0.34 s apart; 26% |
| **B. It charges** | Three-pointed, spinning ever faster and straining at the lines | The lines snap one by one, and the star flies at where you are, bursting there | Turn across each as it comes; or shoot it, one good hit | 0.36 s apart, 1.1 s on the way; 14% each |
| **C. It opens** | Laid as an even wheel that turns, each star with an arc of light behind it | The wheel closes and is a window: another sky, and a beaten boss in it. It fires through, and the window shuts | The boss's own | 190 across; open 0.5 s, then the boss's own warning |

**Three bosses for the window,** two in each fight, in turn. "The road remembers" is one plain shaft; here each fires what it is known for, and no two are escaped alike:

| Boss | What it fires | The way out | What it costs |
|---|---|---|---|
| **The Organ** | All its horns at once: one great front of sound, as wide as the window and wider as it comes | **Get out from before it,** to any side, as the horns light (1.1 s) | 70,000 triangles, 2 draws; 1.1 s to build |
| **The Maelstrom** | Its arms open; its lines are laid, then burn; then a second lot, in the gaps of the first | **In between the lines, and stay there.** One small step for the second lot | 54,000, 2 draws and the ball; 0.7 s |
| **The Dreadnought** | Its broadside, side on in the window: gun after gun, bow to stern *(not filmed)* | **Toward the bow,** where the guns have already fired | 73,000, 2 draws; 0.8 s, but the jump has it loaded already |

*Measured:* the triangles, and the time to build each, once, on a Mac with other work on it. *Not measured:* a frame. Only one is ever there, for some 5 s, when the Gate (89,400) is long gone, so it should fit; they must be built in the breath before the duel, never in the middle of it.
Their fire has its rules in the game (`organfront.js`, `maelstromfight.js`, `dreadnought.js`), but tied to a boss that stands in the sector: the shot must be cut free of the ship. The Organ's front is blue in its own fight and gold here.

**You, again, and then you.** *(The owner's three chases, and "a realized reality of us".)*

*(Owner, 28 December 2026, on the film)* "Part 4 - the purple me should last a lot longer - same amt of shield but half the hull. This can happen again if the starwake does the 3 times of the it's you again part."

- **Three chases,** some 5 s each: it starts 300, then 240, then 180 behind you on your trail, and flies it at 1.15, 1.3 and 1.5 times your own speed. Touched, 20%. A hard turn as it closes throws it wide; no ship needs boost for it.
- **Then it is real,** whether it touched you or not: the light gathers and sets, and there is your ship, with your two guns, violet from nose to tail. It has your ship's full shield, which comes back as yours does, and half your full hull; its shots do half your harm. It flies beside the Starwake.
- **You know it from yourself** by all of it at once: violet paint, violet flame, violet shots, its nose toward you, violet on the radar. Nothing else here is violet but the Maelstrom's lines, two rounds later.
- **Shot down, it is the reward:** the Starwake falters, 3 s, its engines guttering, all its plates open, every hit counting double.
- **It lasts until it is shot down,** through as many rounds as that takes. The fight never waits for it: the Starwake can be hit all the while.
- **It can come again:** each time the Starwake has done its three chases again, in round 4 or 5. Only one flies at a time, so no new chases begin while it does *(that limit is the coordinating session's)*.

**From its own story.** *(Owner: "one or two more attack drawn from the story".)* One:

- **Stay warm,** from "Keep them warm". *Strong:* all else here says "get out"; this says "come". It gives a pilot who hangs far off a reason to close, and a short gun its best moment. *Its danger:* a circle that closes is known from other games, so it must look like frost and warmth, with no line drawn round it. It is bright all through, nothing goes dark. A stock ship 350 off is in the warmth before the cold has shut.
- *Left out for these:* a lamp it leaves on for you, which mended while you stayed. It was "Stay warm", smaller.

### Communion

*(The idea was offered and the owner said yes to it, with the light at its end. All the rest is a proposal.)* 精神污染 is contamination of the mind: dread that comes of being wanted, not hunted. It is no attack to the ship, it is a welcome: slow, vast, tender and wrong. It comes once, in round 3, and does not wait for the violet you to be shot down: that ship goes dark as the sky opens, and is back, as hurt as it was, 2 s after the real sky is *(the coordinating session's)*. Nothing else is in the air, and the rounds wait for it.

| When | What happens |
|---|---|
| Rounds 1 and 2 | **Two hints.** One star shuts slowly and opens again. A wingman says "Right beside you." in the comms, and the radar shows nobody |
| 0 to 3 s | The Starwake stops firing, its engines go out and it drifts back. The stars go out of step, each by itself; a third of them blink |
| 3 to 9 s | The dark behind them comes up as folds, in great arches that go up and over you. Each star is the wet line of a closed lid. They open in a wave, look elsewhere first, and then, a little late, at you |
| 9 to 13 s | The one great place with no star in it opens too, as wide as a moon close by. Its heart is a dark well of small lights, thousands: everybody it took in. The same lights stand in rows in the walls, like a ship's windows. All of it breathes, once in 6 s |
| 11 to 15 s | **Your display takes up its words.** HULL 71 becomes WARM 71, SHIELD becomes HELD, BOOST becomes KEPT, its name becomes your own ship's. Friendly dots fill the radar, with names. Your engine's light takes up the breath. The Bloom's plates come in over your wings from the tips, to the glass, a few small lights among them |
| 13 s on | Dozens of the Starwake stand round you, all drifting one slow way, to the great eye. **One leaves a wake** |
| The first two hits | Each tears a strip away, its last strands stretching and snapping; behind it the true dark and true stars. The copies in it are gone too, and some of the words and names go back |
| **The third hit** | **The light** *(the owner's)*. The tearing stops for a breath. Every eye still there turns to you at once, wide open, the greatest last. Then from each a clean beam goes straight through your ship and out on the other side: a star, with you at its heart. It holds 1.5 s, grows until it has eaten the wall, and thins into the real sky, a star where each eye was. The plates burn off in it, and the ship is yours again |

**The way out.** The wake alone tells the real one: no mark, colour or name does. Any gun's hit counts, and a missile's, which must be flown without a lock. Shots go through the others, and a wrong guess costs nothing. After each hit it moves off behind the others, but its wake never fades here: follow it to its bright end. It fires one slow pass every 6 s, by the real one alone, so its shots tell too.
Nobody can be shut in: left alone, it ends by itself after 40 s, in the same light. But the Starwake mends 1% a second while it holds you, to 32% and no further, so sitting it out never pays.

**The light harms nobody,** neither you nor it *(the coordinating session's ruling, a proposal)*. Pale gold to white, the Bloom's green only at each eye: nothing like the Maelstrom's violet lines. It rises once and falls once, each over more than a second; the screen is never wholly white, and your ship stays a dark shape in it. The real Starwake fires nothing until 2 s after the sky is back.

**Its words** *(proposals)*. The last pass and the ending keep theirs, so it says others from the same story: **"It is like being held."** ("He says it was like being held"); **"Everybody is here."** (it answers the ship's own "Where is everybody?"); **"I kept your place."** ("I have kept a place for everybody"). The first and last are spoken by names on the radar, the second by the display itself.

**Its sounds: it does not work without them.** The films have none. The voices of the last watch, of the wingman who is not there and of many more, low, from all sides, saying names; one held breath under it all, 6 s, which your engine takes up; your guns dull until the first strip tears; at the third hit silence, then one chord as the beams come, gone with the light. The voices are the game's own way of speaking, slowed and laid over each other.

**Never:** controls turned round, a false figure, fast flashing, a turning view, going dark (the Ghost's), a face, a wound, a jump. *(Your own guns still fire at their pace: no flash at the muzzle here, or it lights the whole picture seven times a second, as the first film did.)*

**Toned down:** one switch, "Strange sights: full, less". With **less** the folds and the small lights come, but the stars stay stars; no plates, the display keeps its own words, and at the end the light comes from the walls, half as bright, with no beams. The many, the wake and the three hits stay: the fight is the same and as hard. The first time, a line in the comms says where the switch is.

**What may fail:** the great eye is the likeliest to be cheesy; slowness, no whites, no lashes and few words keep it from that. Changed labels may be read as false: colours, places and figures stay. Somebody who loses the duel sees it again: from the second time the turn takes 6 s. If the first hit takes a good pilot over 8 s, the wake must be broader.

### Its weapons

All eighteen: your nine main guns and nine secondaries. **Both swap every 15 s,** seen to: the old ones are gone from their mounts, the new ones snap on with a white flash at each, and a full second passes before they fire. That is some eighteen changes in the fight, so you meet all eighteen guns by 2:15. *(The owner did not see this in the first films.)* So each change is a moment: it comes about in front of you, within 120 and with its back to you, the mounts stand empty for half a second, and the comms name the new pair.
**None comes twice until all have.** The next pair is picked by how you flew the last ten seconds, from those still left; if none fits, any left, by the run's seed:

| You | Guns it reaches for | Seconds |
|---|---|---|
| Stay far off (over 350) | Rail driver, beam carbine, mass driver | Lance, siege mortar, seeker |
| Stay close (under 120) | Scatter gun, arc caster, acid sprayer | EMP burst, spore pod, flak |
| Sit on its tail | Ricochet gun, scatter gun | Mines, spore pod |
| Fly straight | Pulse blasters, mass driver | Lance, siege mortar |
| Turn hard and long | Needle gun, ricochet gun | Swarm pod, seeker, penetrator |

*As built, in open dark; `MAIN` and `SECOND` in `src/sim/starwakeguns.js` hold every figure. Harm is of a stock hull of 100, before your shield has its part; a light hull takes a quarter more of light and a quarter less of a blast. No one hit takes over two fifths of your hull, whatever adds to it (`MOST`).*

| Gun | In its hands |
|---|---|
| Pulse blasters | Pairs of bolts with the right lead, 1.2 s on, 0.4 s off. Keep turning. 13% a bolt |
| Scatter gun | It comes within 85 first. Eight pellets. Stay out of reach. 40% if all of them land |
| Rail driver | The rails brighten and draw a line, 0.6 s. One step aside. 40% |
| Needle gun | A stream that bends after you, 1.6 s. Turn across it, not away. 4.7% a dart |
| Arc caster | Crackles 0.5 s, then strikes within 110, no lead. Be further off. 33% |
| Ricochet gun | Glances off whatever stands about. Watch that as well. 25% |
| Beam carbine | Half strength at first, full after 0.8 s. Break its line before it warms. 42% a second |
| Mass driver | Slow, then a hammer. You hear and see it wind up, 1.5 s. Be gone by then. 17.5% a slug |
| Acid sprayer | A short stream, 120 long, 12% a second, that goes on burning you 8.3% a second for 2 s. Stay out of reach |

| Second | In its hands |
|---|---|
| Seeker missile | Two, after 1.5 s of lock. Shoot them, throw flares, or lead them through its own wake. They leave it to either side, out of the way of your fire. 21% each |
| Penetration missile | One, 13%; it strips your shield, and all else hurts a quarter more for 6 s. As the seeker |
| Swarm pod | Eight small ones, in an arc. Turn inside them. 6.5% each |
| Lance | 1.2 s of light at its nose, then a line. Off it. 36% |
| Flak cannon | A shell that bursts beside you. Change your height. 20% |
| Mine dropper | Three behind it, that wake after half a second. Do not sit on its tail. 20% each |
| EMP burst | A ring 80 wide that closes in 1.6 s, while it draws back. Turn and boost, and the slowest ship is out; or lose your shield, and your guns (never your controls) for 2 s |
| Siege mortar | Lobbed at where you are headed, with a ring drawn there, 50 wide, 2.1 s. Turn, or brake hard. 30% |
| Spore pod | A cloud that hangs for 6 s. Go round. 8% a second |

### Its answers: your abilities, in its hands

*(The owner's: cloak when badly hurt, blink when you try to hurt it, flares for missiles, and countdowns on each and on all. The rest are proposals.)* It has them all through the fight, whatever guns are on. Each answers something you do, as a good pilot's would, and is followed at once by the attack that fits.

| You | It uses | And then | Again after | Your way to use that |
|---|---|---|---|---|
| Hurt it badly: 2.6% of its hull within 3 s, once it is under three quarters | **Cloak**, 3.5 s | It comes back from another side | 25 s | Its wake cannot be hidden: the gold goes on being drawn. Follow it, and hit it |
| Have a volley about to land, or keep any gun on it for 0.7 s without a break | **Phase blink**, 85 aside, across your nose | Its main guns, at once | 16 s | Draw it with a short burst, then fire in earnest |
| Launch homing missiles | **Flares**, at the missiles alone: they never fly at you | Its second gun | 14 s | Two launches, one after the other |
| Run, or stay over 350 off | **Tractor clamp**: 0.6 s to reach you, 1.5 s of pull | Its heavy gun | 20 s | Boost across it as its light reaches you, or for 0.4 s in it; or be nearer |
| Come within 40 | **Arc burst**: a ring 65 wide closes in 1.4 s, while it draws back. 22% at its heart | It turns away at boost | 18 s | Turn and boost as the ring appears: the slowest ship is out |
| Fly straight, or hang still, for 3 s | **Mortar strike**, four shells round where you are headed, 1.6 s | It stands off | 20 s | Turn. Fly straight on purpose, and it stands off to watch it fall |
| Sit on its tail for 4 s | **Overdrive**, 5 s | Its guns half as fast again | 25 s | Let it go by: it flies wide |
| Hang before its nose for 2 s | **Beam surge**, 2 s | Its shots go through whatever is between you | 25 s | Off its nose; nothing in between will help |

- **All together:** 6 s at the least between any two, none during a great attack or within a second of one, none in the last pass. Each has the look and the sound it has on your ship, and the comms name it the first time.
- **It sees only what a pilot could:** your shots in the air, never your key. A blink comes when the volley is 0.3 s from it, or once a gun has not let it go for 0.7 s: an arc or a beam is there as it is fired.
- **Not in its hands:** repair and armour surge (it closes its wounds already, and is no sponge), the drone (the violet you is enough). It has no shield.
- **To measure:** cloak, blink and flares together save it at most a fifth of what a good pilot would do to it; every one can be baited by the good pilot of the harness; no more than some eight answers a minute, all told.
- **The cloak is the Ghost's trick too.** Told apart: the Ghost goes dark and leaves nothing, this one leaves a gold line to its tail. The sky does not go dark.

### Its boost

*(Owner, 28 December 2026)* "Another thing I want for starwake to have: a boost ability. So it can boost when required (intelligently)."

The same drive as yours, 207 a second, with a store of its own that empties in some 4 s. It fills at a sixth of the pace yours would, some 30 s from empty. **It never boosts merely because the store is full:** only for one of these, the first that holds:

| Reason | What it does | What you can do with that |
|---|---|---|
| A mortar's ring round it, a mine near, your lance's light on it | Straight out of it | Make it spend: a shell it must leave costs it, whether it hits or not |
| You sit on its tail and hit | Breaks hard to one side, away | Do not follow the turn: wait for its end, it flies wide |
| You run, or hang past 350 off | Comes after you, to 200 | It comes straight: turn, and it is before your guns |
| It has gone past you | Out and round, behind you | Turn as it passes; brake, and it comes out in front |
| It must be before you: to change its guns, and in time for the dash | To its place | You know where it is going |

- **It keeps a third back** for the first two, the ways out; the other three stop there. Five seconds at the least between two that are not a way out.
- **Spent, it flies without until half is back,** some 15 s, whatever comes. Its engines go dim, a sound says it, and the status line says so. That is your chance.

### Its words

It believes it is bringing you in. No taunt, no name, five lines in all, in the comms (but for Communion's three, which many voices say): as it comes out of the Gate, **"Hold still."**; at the first needle and thread, **"It is only a wound."**; as the jump opens, **"Nobody stays outside."**; where the road ends, **"It is dark here. Stay close."**;
at the last pass, **"Are you warm?"** The ending then says that last one again, and there it means it. *(Proposal; the chapter's own words do not change.)*

### How long, how hard

**The duel is some 5 minutes for a good pilot now,** not three: 0:50, 0:50, about 2:45 at the end of the road, and the ways between. Communion adds some 40 s to that, the light with it. With the Gate the boss is **13 to 15 minutes in all**, and losing the duel sends you back to its start. That is long; it is what many rounds cost. The first lever, if it is too long, is one round fewer. A place ends by its hull alone, so a weak gun is slower, never stopped.

| Pilot | Wins of 20, the whole boss *(target, nothing measured)* |
|---|---|
| Weak | 0 |
| Average | 1 |
| Good | 6 to 7 |

- **All of it can be learnt:** order varies, shape does not. No single blow over 40%. Every stock ship must win it in good hands, at least twice in 20.
- **To measure:** the three pilots over 20 seeds, each stock ship, the shortest gun and the slowest ship alone; a pilot who hangs far off (0 wins); one who never boosts in the tunnel (at most a fifth worse).
- **If it is too hard,** first fewer things at once, then the ghost's harm; the signs stay as long as they are. **If too easy,** less time between attacks. Losing sends you back up to fifteen minutes: if good pilots mostly lose it in the duel, the breath before it mends more.

### What was judged, and changed

From the list the coordinating session offered:

- **It became longer, not harder at once:** five rounds that each add one thing, in place of one minute with everything in it.
- **The violet you** led you back through your own old fire in the second film, and nobody read it. The owner's three chases are plainer, and then it has a body.
- **Its ghosts in the last pass:** the second film's three passes read as "the dash over again"; now each asks for another way.
- *Turned down by the owner (27 December):* your own trail burning too; the Starwake riding its own constellation; and, after the third and fourth films, **the doors** of the breaking wreck and **Somebody is outside**, where it opened and took you in: "Not sure what the redrawn door is meant to do lol. Same goes for somebody is outside. I feel like we can cut those out". *(The Gate's own attack "The door", in stage 2, is another thing and stays.)*
- **You, ten seconds ago** became **the ghost's second form**, not a third ship of light. It is the owner's own liking (the barrel's two forms), and the first teaches the second. Alone it was weak: your old shots fly at where it was. So now it leads you back there. *(The Ghost is a boss too; the comms and the log should say "its light", not "the ghost".)*
- **Round the wall** had a safe place that turned: the Gate's pinwheel again. As **the winding stair** its fire stands and the road carries you through it, so you read it ahead of you.
- **The long way round** came from behind, where nobody looks. The lanes are its sign, in front of you.
- **The last pass** is the dash, on purpose: the end asks for what the fight has taught.
- *Gone:* the knot (the Devilfish has a noose); "both housings" and "all racks", which are now whatever guns it has on; "across your way", which is now simply its wake.
- *Near to another, and why it stays:* needle and thread shuts like the Gate's millstones, but by a thread you can cut, and you leave upward, not sideways. The constellation has lines, as the Maelstrom has beams, but these run between places it has been, in turn, and never at you. Held breath hangs shots round you; the Maelstrom holds orbs round itself.
- *Tried on paper and left out:* its wake waking the Gate's dead guns (the Crescent wakes the dead); a ball of its light wound round you (a noose); lighting the dead beacons as a weapon (it would spend the ending's one great picture).

**What fresh eyes said.** One reader saw frames of the first film with the captions covered. Read right: the winding stair (90% sure, "the clearest one"), the long way round (80%), needle and thread (75%), the road remembers (65%, and asked who the shooter was).
Read wrong: the ghost (45% and 35%: "the lines look like decoration", "a flat gold model"). Mended after it: the ghost is near white, not the wake's gold, and is seen leaving the ship; the tunnel's streaks are darker. Read again: the ghost 60%, "reads much better". *For the build:* the ghost must never be the wake's colour.

*The second film,* the same way, one reader, before mending. Read right: held breath (85%, "the clearest"), the dash (70%, though the ship was never seen to pass), the star map's warning (90%, but its way out 30%). The held shots and the star map were not taken for each other.
Read wrong: "You, again" (35%: blue, the colour of your own engine, "reads friendly"), the last pass (50%: the dash over again), and the thin trails all round ("decoration"). Mended after it, **not read again**: the ship of light is violet and is seen to slide off you; the ship is seen to go through, from aside; you are seen to come out by the middle of the star map; each pass is told apart; one broad trail, not many thin.
*For the build:* nothing hostile here may be blue; the fire and the trail are both gold, so a trail must be seen to burn whoever crosses it. **Neither film shows that yet.**

*The third and fourth films,* the same way, one reader, before mending. The strongest: the stars that burst (85%, and told by their shape alone), the Maelstrom in the window (80%, "sit in a gap"), the stars that charge (75%). All four kinds of star were told apart from the first picture.
Of the guns: the lance 95%, the arc caster 80%, the rail driver, the scatter gun and the swarm pod 65%; the beam carbine wrong, since it had not got it on (mended). The weakest: the cold from aside (25%), the clamp (30%), the cloak (40%).
Mended after it, **not read again:** those three, the old trails out of the pictures, where they looked "like stray cables".
*For the build:* a broad gold trail that is not near must be thin, or it vies with every line that matters; the violet chase and the violet ship need a sound of their own.

*Communion,* one reader, stills of its first film with the captions covered, before mending. Understood that the stars were eyes at the seventh frame of eighteen, with "real unease" and "a little dread"; the strongest was the changed display, "tender and wrong". Found the one with a wake after a scan in the first picture of the many, and at once in the next.
Called silly: the plates ("wet leaves"), the eyes ("one identical sticker"), the great eye ("a cat-eye graphic"), the many ("a screensaver"), the tears ("burnt paper"). All five are drawn anew; that, and the light at the end, were **not read again**.

### Cost, risk and the order to build

| Place | Frame | What is hard |
|---|---|---|
| The breaking wreck | The dearest: up to six great pieces, but they are the Gate's own arcs, already drawn, with the ring itself gone. | Great pieces that move and are solid; its way through them must be laid out by hand, gap by gap, or it will fly into them |
| Inside the jump | Likely the cheapest: the tunnel shuts out sky, wreck and planet. Its shader fills the screen, so measure it first (`npm run gpuframe`) | **The most to build.** Today the tunnel hangs on the camera and the sim is frozen in it. The duel needs it as a place in the world: a wall that turns ships, a road that carries them, the camera, radar and aim inside it. Two bosses' shapes to load, as light without their fittings |
| The end of the road | Nothing there but the two of you, the trail, and at most two more: the violet you, which may still fly in the rounds after its own, and a boss in the window. Measure those two together. The frost is points of light alone, no sheets | The trail of a round is some 600 points a side: one draw, but hits must look near you only (a grid). **The window is the dearest thing in the duel:** a hole with another place in it, three bosses built beforehand, their fires cut free of them. The violet you is a hostile wing ship with your loadout: cheap. |
| Communion | **Its sky, many and light are built and measured (see "The duel, step 2, Communion's first part").** The film's way was far too dear: its folds are worked out three times a pixel from live noise. In the game: the folds baked once into a cube map in the breath before the duel, and one sky shader that lights them, breathes, tears and holds the small lights, drawn *instead of* the stars. The eyes one draw (3,600 in the film, 1,500 would do), at the stars' own places from the start of the last place, so nothing is swapped in sight. The beams one draw, some 1,000 ribbons, the brighter of two shown and never their sum. The plates one draw | The baked sky must be sharp enough up close. The many are some 30 Starwakes: its far model, instanced, or it will not hold. The beams cover the screen for 4 s: measure them first on High. Each ship you can fly needs its own places for the plates, found by casting down on it |
| Its guns and its answers | As your own | All are in the game, but fired by *you*: eighteen guns and eight abilities must be made to work for an enemy, and the bots must learn to bait them. **The most work after the tunnel** |

The riskiest attack is **the road remembers**: the owner wants each boss to keep its own trick. It borrows no trick, only their shapes; all fire the one same shaft. If it is too much, the same rent shows only the Gate.

1. **The duel in open dark:** its flight, its weapons by turns and their choice, the wake that burns, the ghost, the dash, the last pass, the ending; the blink, the flares and the cloak. A whole fight, to be measured, in the cheapest place.
2. **The end of the road:** the rounds, the trail that stays, held breath, the constellation's first three ends, stay warm, you, again and the violet ship, the other answers.
   *Then* the window, with the Organ alone at first. Without the window, round 5 takes A and B again.
   *Then* **Communion**, a piece of work of its own: first the baked sky and the eyes, measured; then the many, the hits and the light; then the display, the plates and the switch; and its voices with it, never after. Round 3 stands without it until then.
3. **The breaking wreck:** the pieces, its ways through them, the needle, the way into the jump.
4. **Inside the jump:** the tunnel as a place, then its three attacks. If it cannot be made to feel right, the other two stand without it.
5. The bands over 20 seeds with the Gate before it, the words and sounds, the last film.

## The ending

Its hull never reaches nothing. At the last mark its engines go out and it coasts. The recording you carry since chapter 4 plays, in the last watch's
voice: **"You can come in now."** No shot leaves your ship or its. Its plates shut one by one. It lies before you, and as they shut it speaks the three lines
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

**Rulings.** Its role is `greatgate`, as `gate` is the way out of a sector. It has no seal at its marks (step 3 has them as they are now): it changes for ten seconds into stages 2 and 3, some four into 4 and 5, and is hurt all the while. A hit on a part passes half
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

**Its sounds:** "The Gate's sounds", below. **Not in it:** its attacks in stages 4 and 5 (stage 3's: step 2b).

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

- *The next attack begins sooner:* no rest between two (0.4 s before; step 3 gave stage 3 one again), quicker into place (2.9 s in stage 2 and 1.6 in stage 3, before 3.9 and 2.5), and while what it let go still burns it takes sooner what it can begin from where it is. Never more than two at once, never a second from behind.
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

### Step 3: stages 4 and 5, both changes and its end

**Files.** `src/sim/`: `gatebroken.js` (let go, the millstones, the geysers; its two wheels; the warships it has thrown) and `gateheart.js` (wreck to wreck, the flower, whole again; its last stand). Its dead ring, a thrown warship and its wreck are bodies of
their own (`gatebody.js` `husk`, `throwArc`, `breakOpen`). Tests `gatebroken`, with `gatewaysout` and `gateseen` for all sixteen; film `gate-heart`.

**Changed from the design, by measure or by look.**

- *The changes into stages 4 and 5* are 3.6 and 4 s, not ten: moments, with nothing fired in them. An attack cut short by one eases out: its wheels, its door and its horns go on from where they are.
- *Let go:* 1.6 s of sign, down two lines of blue lights. It throws the warship most before your eyes, so that you see her go. From 1,000 to 1,700 off, 35 s apart at the least.
- *The millstones:* sign 2.4 s; the way out is the hole, or far out sideways. One who only flies on is 310 from their middle, 20 outside the hole.
- *The geysers:* a plate glows 2.3 s before it goes, not half a second. Twelve pillars, five a second: on you, beside you, and farther along the way you go, before your eyes. One in them is hurt every 1.2 s at the most.
- *Wreck to wreck:* sign 2.6 s for each leap. If nobody is to be had before a wreck within 4 s, it leaps from where it is. The second leap's sign is on whom that one is for, a squadmate too.
- *The flower:* three gold petals and three crimson. It opens tilted to you, as it must to come down on you, so from the seat you see the near petals and not all six round it as the film drew them.
- *Whole again:* sign 4.8 s, shut at 6.1, bursts at 7.4. It goes along with whoever flies on, in its plane too: before, the quickest ships outran the burst, a way out nobody was shown. Each ship it threw leaves a gap in the circle, the ring and the burst.
  At its last quarter its hull stays shut till this is over, once.
- *Its end:* small blasts round its rim, and no fireball of a boss's over it, which hid it as it opened. It stands (`sim.gateWreck`), and `{ type: 'greatgate', what: 'open' }` says when: the duel will begin from it.

**Its numbers, by measure.** Hull 10,100 (was 3,300). Its stages begin at 100, 90, 61, 46 and 13 in 100 of it (were 100, 86, 62, 38 and 16). Between attacks it rests 1.6 s in stage 3, 0.3 s in stage 4 and 0.4 s in stage 5. The flower does 14 every half second in it, not 15 a second.

**Why the slow and the short of reach could not finish it, and what was mended.** Traced shot by shot (`tests/tools/gateshots.mjs`), in stages 3 and 4, for three ships beside each other. Not the ships: faults of the Gate, and one of the hands that measured it.

- *Its turning parts said they stood still.* Each told the world it goes as the Gate's middle goes, though its ring turns by up to 500 a second at a horn. The lead mark, the aim assist and the hands all led wrong: a third of all shots passed behind what they were for. Now each says how it goes.
- *It stood off.* From stage 3 its attacks begin at 1,000 and more from its middle, most guns reach 420 to 460, and it began the next at once: 45 to 75% of the time nothing of it was in reach. Too far off for its next attack it flew round by its usual way; now it comes straight in. In stage 3 it comes by you between its attacks, for 1.6 s.
- *It mended all that while.* Half of what the slow ships did came back. Now it mends nothing while an attack has its body: who is in its fire is fighting it. It still mends, after 8 s unhurt, as it gets into place and rests.
- *A petal shot off its shut door left a hole that nothing could be hit through.* Now its eye is there, lit.
- *Its hull shoved a ship along before it,* for seconds, out of the sector too, as it rolled over them in the cartwheel or drew off by them. Whoever it is at goes through it then, as whoever its fires hit did already.
- *The hands* aimed at its middle once little else was left on it: a hole, 660 off, with its rim at 250. They aim at the ring now, as anyone would, and go for nothing else in the sector. Every ship was measured again.

With its hull reached, it was three times as quick to kill, so it has more.

**How hard it is now** (the scripted good hand alone, one ship at a time, all five stages; flown on GitHub at `ec4a7c1b5`, before main was merged in; 48 fights for the Wayfarer, 24 for each other ship; seconds are each stage's average among those who got through it, and minutes add 27.6 s for the changes):

| Ship | Died | Stage 1 | 2 | 3 | 4 | 5 | Minutes |
|---|---|---|---|---|---|---|---|
| Wayfarer | 29% | 68 | 114 | 105 | 98 | 65 | 8.0 |
| Interceptor | 33% | 50 | 100 | 56 | 96 | 45 | 6.3 |
| Gunship | 33% | 66 | 96 | 106 | 84 | 68 | 7.5 |
| Tendership | 42% | 69 | 112 | 142 | 92 | 64 | 8.4 |
| Nightjar | 12% | 43 | 90 | 72 | 90 | 54 | 6.3 |
| Mattock | 58% | 66 | 116 | 174 | 94 | 98 | 9.6 |
| Switchblade | 62% | 76 | 130 | 114 | 129 | 52 | 8.8 |
| Shepherd | 46% | 71 | 114 | 148 | 110 | 66 | 8.9 |
| Ironclad | 21% | 50 | 62 | 50 | 72 | 44 | 5.1 |
| Grafter | 50% | 73 | 130 | 120 | 108 | 58 | 8.6 |

- Every ship got through stage 4 in all its fights, and every ship wins more than a third of them in a good hand.
- The average hand died in 48 of 48, all in stages 2 to 4. A good hand with three wingmen died in 4 of 24.
- A pilot far off, or one who does nothing, with three wingmen died in every fight (24 of 24 each).

- In the first three stages the good hand alone died in 30 of 264 (11 in 100), inside the 5 to 15 asked ("How hard").

*Ruled by the coordinating session:* this is where it stays. The older rule of thumb, no ship over 1.6 times the Wayfarer, gives way to "every ship wins over a third in a good hand": the Mattock and the Switchblade die about twice as often as the Wayfarer.

### The Gate's sounds

**Where things are.** `src/audio/gate.js` the sounds, 41 of them; `gateear.js` when each is heard, by its events and, for what goes on between them, by how it stands. Tests `gatesound`. Names for the
owner `tests/tools/gatecatalogue.js`. Film `npm run film -- gate-sounds <out> --sound effects`. *Nobody has heard any of it: it is judged by its levels, its pictures and the measures below.*

**One voice in three:** old iron under strain, breath through a throat, and its heart's one clear note (587 Hz), which is under everything from stage 1, 21 dB lower than in stage 5 where it is alone.

**A sign for each attack,** as long as its tell and fullest as it ends:

| Attack | Its sign | Nearest other sign | Nearest other warning |
|---|---|---|---|
| The wall | three swells of one low voice, each higher and wider | 0.56 | 0.44 |
| The pinwheel | five even strokes, each falling | 0.58 | 0.52 |
| The lid | everything falls, link by link, on a chain | 0.69 | 0.68 |
| The barrel, hollow | six bare strokes round a pipe that begins to hum | 0.74 | 0.64 |
| The barrel, filled | rolls of low fire, quicker and quicker, 4.2 s | 0.61 | 0.66 |
| The door | a train's horn: one short, one long, never changing | 0.64 | 0.50 |
| The old war | three ships' horns: low, high, between | 0.64 | 0.57 |
| The slot | two ticks, high and low, drawing together | 0.73 | 0.65 |
| The cartwheel | iron spokes going over, quicker and quicker | 0.70 | 0.67 |
| The rope | six strands plucked and strained, creaking | 0.84 | 0.71 |
| The cuts | a blade drawn, with nothing under it | 0.73 | 0.64 |
| Let go | four threads snap, and a drive lights | 0.64 | 0.53 |
| The millstones | stone on stone, slow, one wheel to each side | 0.61 | 0.62 |
| The geysers | knocks from under a plate, two and two, higher each time | 0.56 | 0.56 |
| Wreck to wreck | its heart's note alone, then the octave; the wreck answers, struck three times | 0.85 | 0.79 |
| The flower | six notes out from the middle, all of them staying | 0.69 | 0.58 |
| Whole again | six blows, nearer together, over one long breath | 0.61 | 0.79 |

*The measure* (`tests/soundshape.js`, `soundcheck.mjs --apart`): each sound's picture by tenths of a second and thirds of an octave, as the ear weighs them, 30 dB deep; how much of either is not in the other,
0 the same and 1 nothing alike, wherever within 0.2 s they are most alike. The yardstick is the Devilfish's signs, which are on the game now: the two nearest have 0.54, and one of them is 0.25 from another boss's warning.

**Which way.** *The wall* calls from its open side, a soft double note every half second till it has gone by, higher the higher the slice is over you, and from the middle once you are in it. *The pinwheel* is heard from the side its
arms come from. *The lane* sounds at both its ends. *The millstones* sound from where each wheel will stand. The rest come from the Gate itself. Left and right only: the game's sound has no up and down, so the wall says it by pitch.

**Two at once.** Most of its attacks are over before the next sign, and a sheet of fire is heard no longer than it burns. The wall, the lid, the slot, a cut, the clap and a thrown ship outlast their turn: over each of them, at least half of what
every other sign of its stage is known by stands out, at the worst moment for it to begin (by the recipes, in the test). Its bed is some 15 dB under every sign, and nine tenths of each stands over it.

**Levels and cost.** The signs are -17 to -21 dB, as the Devilfish's; the greatest blows (the clap, the burst, its end) -13 to -14; nothing over -5.8 dBFS; its fight at its busiest costs the audio thread 2.0 yardsticks, the Swarm's 2.9, 3.5 allowed.

**Rulings.** A change of stage cuts whatever it was at, but not what it had let go: a wall or a ship on its way to you is heard till it is by. Its killing blow is its own sound and not a ship's blast; that is heard out (6.3 s; it
stands open at 2.6), then one far blow on iron, and nothing. *Still the game's own, as every boss's:* the alarm as it
comes, the alarm of its last stage, the tone as its hull is sealed, and the blast of a part as it goes, under the tearing that is the Gate's.

### The duel, step 1, first half: in open dark

Reached only by Tab+PgDn, the film and the measuring tool (since step 3, also by Tab+Right, after the Gate); nothing of it is in any run. `src/sim/starwakefight.js` its mind, `starwakeguns.js` its guns, `starwakeboost.js` its boost, `starwakeanswers.js` its answers.
**In:** its flight, wake, eighteen guns by turns, boost, and the cloak, blink and flares. The ghost, the dash, the last pass, the ending and the other answers are the second half, below.

**Rulings.**
- *Your own weapon code.* Its guns are `createPrimary` and `createSecondary` at level 3, fired by the world's `fireKit` and `fireSecondary`; only harm, pace and warning are its own. Harm is of 100, a stock hull, whatever the sector. Four things those functions could not do for an enemy were added there: two seekers at once, a mortar that is there in 1.6 s with its ring, a lance along the line it has shown, spores that eat at you.
- *Its hull* is 5,600, a first value, and it hardens under heavy fire as a boss does. It has no shield.
- *The blink* goes 85 aside from where it is, not to your flank: out there it cost a pilot 6 s to find it again, and the blink alone saved it a third.
- *Countdowns,* to keep the three under a fifth together: cloak 40 s (not 25), blink 24 (not 16), flares 20 (not 14). The cloak lasts 3.5 s and comes at 4% of its hull in 3 s: at 6% it hardly ever came. Not before its hull is at 75%, as "At first, little" has it.
- *Its wake* is drawn at about half the light of yours, since you fly through it.
- *A change of guns* waits for it to be before you, 3 s at the most, then happens where it is.
- *Its EMP* silences both your guns for 2 s, and the status line says so. *Unseen* (cloaked, in smoke, in a storm), you are looked for where it last saw you. *Won,* its wake burns no more and its shots are gone.

**Measured, before the second half, and no longer so** (30 fights a hand, a Wayfarer with pulse and seeker, level 3 of 5; `tests/tools/starwakefight.mjs`), for the owner to judge, with no target set: a weak hand wins 1, an average one 9, a good one 16. A win takes some 3 minutes, a loss comes after some 80 to 90 s. Flying straight or hanging far off wins none.
It boosts some 6 times a minute: off your tail 2.5, to be before you 1.5, after you 1.4, round behind you 0.5; its store is spent 9% of the time. Its answers save it 15%.
With a good hand every ship wins 4 to 8 of 10. By main gun it is 6 to 8 of 10 for pulse, needles and acid, 3 for the scatter gun, 1 or 2 for the rail, arc, beam and mass driver, and none for the ricochet: ten fights each, so rough, and taken before the last fixes. Open, for when the ending is in.

### The duel, step 1, second half: its great attacks, its other answers, the ending

Still only Tab+PgDn, the film and the measuring tool. `src/sim/starwakegreat.js` the dash, its light and the last pass; `starwakeending.js` the ending; `src/render/starwakearms.js` and `starwakelights.js` how they look. This part stands over the first half's where they differ.
**Not in:** the wreck, the jump, the rounds at the end of the road, Communion, the violet ship.

**Rulings.**
- *Its size* is 1.5 times its model, so that it reads as a ship at the distance it fights at; its hull has a light of its own (`starwakeFoePalette`) and a warm rim, and its wake is thinner near it and near you.
- *The dash* starts from 1.05 s of its own going away (some 217, and further in the faster last passes), only from before you; stunned in it, it breaks it off. Its sign is 0.95 s, light running out along its wings. It takes aim as its last plate lifts, so whoever turns aside then is out of it, in any ship and without boost (a test holds it). From 135 off, as it was, a Mattock was struck by every one, whatever it did: that was why it won 2 of 60.
- *Its rings can be left.* Its pulse closes in 1.6 s on 80 (not 0.8 s on 140), its arcs in 1.4 s on 65 (not 0.6 s on 75), and it draws back meanwhile: the slowest ship that turns and boosts at once is out. Before, nobody could be, and the pulse alone, which takes the whole shield, was a quarter of all it did.
- *Its flares* are for missiles alone. Yours fly at a ship when no missile comes, and so did its, each for some 16, unannounced: a third of all it did to you, and the more the more you fired missiles.
- *With those three gone its guns had to be the danger,* and are: each hits about 2.3 times as hard as "Its weapons" says and rests half as long (`MAIN`, `SECOND` in `starwakeguns.js` hold the figures), it faces you for 3.5 s at a time, and it strays less.
- *Its blink* answers fire that has not let it go for 0.7 s as well as a volley about to land: an arc or a beam is there as it is fired, so those guns never drew a blink and met more of its other answers instead. Its boost puts out what burns on it.
- *Whoever keeps their back to it* for 6 s is hunted: it no longer flies out before them, but stays behind and fires until they turn.
- *Its wake settles:* the corners it leaves as it turns on itself are drawn in over a second and a half, what burns and what is drawn alike (`SETTLES` in `src/sim/trail.js`). The wake of the Starwake you will fly is as it was.
- *Its light* flies the pass as you saw it, about you as you fly now, and turns after you; a pass flown mostly behind you is flown before you. On the very line it first flew, that line lay far behind you: it was on your screen 4% of its time.
- *It fires from behind* only at a pilot who flies on and leaves it no way to get before him.
- *The last pass* comes from before you; whoever keeps it from there for 9 s has it from wherever it is, with its whole sign. Its lights keep the sides they stood on as the sign began, however you roll. Your death ends it, unwon.
- *Its answers:* all but the cloak come from the start, though "At first, little" has only two before the jump: this duel has no jump. To be looked at again when the jump is built. Countdowns are the table's again (cloak 25 s, blink 16, flares 14); the cloak comes at 2.6% of its hull in 3 s, some 0.6 times a minute with a good hand: at 3.5% of the larger hull it never came.
- *Its hull* is 9,500. *What its hardening is for:* one thing, that no burst of any gun, at any level, ends the fight in under a minute and a half. It is not there to make the fight long: a hull does that, and is felt as a ship that lasts, where a refused hit is felt as a gun that does nothing.
  At 6,600 a good pilot was refused 48% of all they landed, and 61% of a hit by the end of a burst. The larger hull with the slighter hardening (`HARDENS`) refuses some two fifths of all, and a test holds both ends.
- *Its wake has a way out,* for the slowest ship as well: turned aside from a band it flies along, every stock ship is out in two thirds of a second (a test holds it). What had made the wake a fifth of the Mattock's harm was that the pilots of the measuring did not know it burnt: they flew on along it, a second behind the ship. They turn out of it now, as late and as often as they break from its other signs; the wake itself is as it was.
- *Its hull holds at its last 4%* the moment it comes to it, whatever it is about: in a dash, with you unseen, stunned. Before, hard fire then could take the last pass away.
- *What burns on it draws no blink:* only fire that goes on does.
- *A missile that hits you goes off small,* in every fight: the camera is a ship's length behind you, and the whole picture was white for half a second.
- *Its clamp's light* thins away near your eye: as you run it reaches you from behind, past the camera, where it filled the screen with white.
- *The ending:* it stops, shuts its plates and opens its canopy; in a moment's dark you are aboard, and fly out along nine beacons, all on one side. Then dark, and the plain sector again. No gate opens. From the moment it stops nothing leaves either ship: your modules, ability and consumables are off too.

**Measured, the second half** (28 December; 60 fights a cell, level 3 of 5, a Wayfarer with pulse and seeker unless the row says else; `tests/tools/starwakefight.mjs`, on GitHub). Wins of 60; chance alone moves a cell by some four.

| Good hand, by main gun | Wins | | Good hand, by ship | Wins | | By hand | Wins |
|---|---|---|---|---|---|---|---|
| Acid sprayer | 45 | | Nightjar | 49 | | Good | 32 |
| Scatter gun | 44 | | Interceptor | 47 | | Average | 10 |
| Needle gun | 38 | | Gunship | 42 | | Weak | 0 |
| Beam carbine | 38 | | Wayfarer | 32 | | Flying straight on | 0 |
| Pulse blasters | 32 | | Tendership | 25 | | Hanging far off | 0 |
| Mass driver | 29 | | Mattock | 17 | | | |
| Arc caster | 21 | | | | | | |
| Ricochet gun | 20 | | | | | | |
| Rail driver | 18 | | | | | | |

A win takes a good hand 3:15 to 4:30, the shortest of all these 2:57; a loss comes after some two minutes, with about half its hull left. Its hull refuses 39% of what the pulse lands (27% of the arcs, 46% at most, a Nightjar's). Its answers save it 8% (at a hull of 8,500), the cloak the most of that.
**Asked and held:** the Wayfarer at 27 to 36; every gun between half and 1.6 times the middle one, 32; every ship at least half the Wayfarer. **Nearest the edge:** the rail and the Mattock, by a fight or two. Over 120 fights with the same hull the Wayfarer won 64 and the Mattock 37.

### The duel, step 2, first part: the end of the road

The last half of its hull, still only by Tab+PgDn. The first half is as it was. `src/sim/starwakerounds.js` the five rounds, `starwakebreath.js` Starfall, `starwakestars.js` the constellation, `starwakewarm.js`, `starwakeagain.js` the chases (the ship is `standTwin` in `world.js`), `trail.js` the wake that stays; `src/render/starwakeroad.js` and `starwakefrost.js` how they look.
**Not in:** Communion (its first part is below), the constellation's window (below), the wreck, the jump, the Gate.

**Rulings.**
- *A slice that lasts* gets two others after its own list, then its breath again, never the same twice running. From round 3 the first of the two is the chases, if no violet ship flies.
- *Its breath goes where you go* until its sign begins; from then the shell drifts on as you flew then. So whoever turns or changes speed is out, in every ship. A shell takes 36% at most.
- *The constellation is cast,* star by star, from the ship to where you will be when its work comes, and is not flown out line by line. The fire along a line runs through you once.
- *It answers nothing, changes no gun and fires nothing* while a breath hangs or a constellation gives its sign. In the cold it has its main gun alone, at half its pace; and so as the light hunts you.
- *Stay warm:* the cold closes in 4 s to 120 round it, stands 7 s, and takes 4% of your hull a second. The Starwake holds still for it, nearly, and faces you.
- *The chases* keep the table's distances and gains, but are on you in 4.2, 3.4 and 2.7 s at the most, or a slow ship would wait. It takes aim 1.2 s before you, once.
- *Your violet self* is a veteran's hand. It pays nothing and is no kill, since it can come again. The Starwake's wake burns it as it burns you, and shakes the missiles you send at it.
- *How your violet self looks* (`src/render/starwakeviolet.js`): the hull of the ship you fly, in its violet paint and lit of itself, a halo no wider than it, and your way violet behind it: two draws. It gathers patch by patch as streaks of light run in. Real, it keeps the halo and a short violet trail, so that it reads as a ship 150 off. It breaks up in its own light, no wider than three ships, with no white flash and no smoke.
- *From your seat* it is a violet arrow at the screen's edge, which blinks once it has taken aim, a violet mark on the radar however far off, and its light on your own ship's edges as it closes. You hear it leave you, and again as it takes aim.
- *The constellation's stars* are the brightest things in the sky as they are laid, and thin as they pass your eye.
- *At the last 4% of its hull* what is in the air is flown to its end before the last pass, which is up to 12 s (the cold); a chase under way is the last, and no violet ship comes of it. Its hull holds meanwhile.
- *Its own smoke* is two fifths of a ship's: below half its hull it hid the ship.

**Measured** (28 December; 60 fights a cell, as above). Wins of 60, the duel whole; chance alone moves a cell by some four.

| Good hand, by main gun | Wins | | Good hand, by ship | Wins | | By hand | Wins |
|---|---|---|---|---|---|---|---|
| Acid sprayer | 44 | | Nightjar | 50 | | Good | 27 |
| Scatter gun | 37 | | Interceptor | 40 | | Average | 5 |
| Beam carbine | 34 | | Gunship | 34 | | Weak | 0 |
| Needle gun | 30 | | Tendership | 30 | | Flying straight on | 0 |
| Pulse blasters | 27 | | Wayfarer | 27 | | Hanging far off | 0 |
| Arc caster | 20 | | Mattock | 11 | | | |
| Mass driver | 19 | | | | | | |
| Ricochet gun | 16 | | | | | | |
| **Rail driver** | **11** | | | | | | |

A win takes a good hand some 4:23 with the pulse (3:36 to 5:07 by gun), 2:31 of it on the road. The lost: 12 before the road, then 5, 2, 7, 4 and 3 in its five rounds. The violet ship flies in some six fights of ten and lasts 8 s.

**Held:** the Wayfarer at 24 to 32, the average hand at 3 to 10, every ship at 6 or more. **Not held: no gun under 12.** The rail won 11 here, and over 240 fights 32, which is 8 of 60 (the pulse 27.5, the average hand 6). A hull of 9,000 gave it 9 and the pulse 32; 1.5 s between attacks 9.5, and 5 s 8. None of these mends it, so hull (9,500) and rest (3 s) stay as they were. It loses 42% of its fights before the road begins, the pulse 25%: its trouble lies in the first half.

### The duel, step 2, Communion's first part: the sky, the many, the light

Round 3 of the end of the road, after its chases. `src/sim/starwakecommunion.js` its course, flown by `starwakefight.js` and called by `starwakerounds.js`; `src/render/starwakesky.js` the folds and the eyes, `starwakemany.js` the many and the beams.
The rest came in its second part, below.

**Rulings.**
- *Once a duel,* and round 3 does not end before it has been, however fast its hull goes: at its last 4% Communion comes at once, and the last pass after it.
- *The 40 s and the mending* (1% a second, to 32% at most) count from when the many are there, not from the first star.
- *Nothing else is in the air.* Its shots and missiles go as the sky begins to open, and again at the light, its wake with them; rocks, the sun and planets as it has shut: they would show, and burn, through the tears. The rocks do not come back; the sun and planets do (below). There is no edge to the arena meanwhile.
- *The violet ship* is taken out and stands again 2 s after the light, with the hull and kit it had.
- *The many* are 130 copies all round you, of which only those before you are drawn, some 25 to 40 wherever you look; they are only drawn, and shots pass through them. A tear takes those before it along.
- *The real one* has no mark, no name and no lit engines, and its wake burns three times brighter than in the duel. The wake harms nobody here. A lock cannot find it; a shot can. Every 6 s it makes one slow pass with five red darts of 4% each.
- *A tear* opens where you struck it, but clear of the great eye. Hits count 1.5 s apart.
- *The light* rises once and falls once, each over about a second or more, and is a warm gold, never white.
- *The scripted hands* must have had the wake in view for 1.2 s (good), 2 s (average) or 4 s (weak) before they shoot.

**Measured** (28 December, one busy computer, load 10 to 22, so the figures are only good beside each other).
- *A frame,* High, 2560x1440 at ratio 2, best of 6: the duel by itself 19.0 ms, the open sky 18.6, from aside 19.1, the light 18.0. On Low 4.8, 4.0, 3.5 and 4.1. **The 9 ms asked for is not shown:** the duel without any of it was over that here. By layers, drawn turn about in one page: 1.2 ms more for the open sky, 2.0 with it torn, 4.1 in the light.
- *The bake:* 50 steps, one a frame, as the sector is built: 7 ms the middle one, 21 the longest (the map's memory). It adds about a second to that wait.
- *Fights,* too few to judge by (16 a hand, before the last changes): a good hand won 9 and an average one 2; the good hand's three hits came at 4.7, 6.5 and 8.1 s, the average one's at 11.6, 19.4 and 23.9.

### The duel, step 2, Communion's second part: your display, your ship, its voices

`src/ui/taken.js` what it takes of the display; `src/render/starwakeplates.js` the plates; the rows of lights and the hint's star in `starwakesky.js`; `src/audio/communion.js` its sounds and `communionear.js` when they are heard.

**Rulings.**
- *The real sky comes back whole* but for its rocks. At the light's height, 6.7 s in, when it hides everything, all that flies is set back by as far as you have flown since the sky shut: the sun, the planets and the sector's edge are where they were then, and nobody sees it happen. Cut short, by your loss or its end, they are back at once.
- *The Starwake has a bar* at the top of the screen in the whole duel, as the film has; it had none. In Communion your own ship's name stands on it, in your colour, and the place at the top left is HOME.
- *The words* come at 11, 12, 13 and 14 s: WARM, HELD, KEPT, the name. HELD goes back with the first hit, KEPT and the name with the second, WARM in the light. 26 friends stand on the radar and eight are named beside it; 60% are left after one hit, a quarter after two.
- *The three lines* are friends' in the comms: WREN, your own ship, HOME. Struck soon, they come sooner, and none is left out.
- *The hints:* 11 s after the breath of round 1 a star near the middle of your view swells, shuts and opens again (none, if round 1 is over sooner); 11 s after that of round 2 WREN says "Right beside you."
- *The plates* are laid on whatever hull you fly, 760 leaves in one draw, a few with a light; they go from the tips to the glass and burn off the same way.
- *"Strange sights: full, less"* is a button on the pause screen, kept in the save. Less is by the list above; the sounds and the comms stay. The first time the sky opens the news line says where it is, once a save.
- *The second time* counts from when you have once stood among the many, also kept in the save; the turn then runs at 13/6 of its pace, all its steps alike.
- *The voices* are made as all sounds here are: a throat through three moving bands. One at first, three to a name at the thickest, fewer with each tear. Your guns and engines come from behind a wall (520 Hz) till the first tear. A warning is never turned down.

**Measured** *(`soundcheck.mjs`; nobody has listened)*: every sound is 10 dB or more under full; a name and the breath are each some 25 dB under it in loudness, the chord 18, a missile's warning 34 but at 2,200 Hz, where nothing of Communion is but the tear's crack.

**Balance** (60 fights a cell, `starwakefight.mjs` on GitHub; before in brackets). Wins of 60 for a good hand: Wayfarer 30 (27), Nightjar 47 (50), needle 30 (30), rail 13 (11), Mattock 19 (11); average 5 (5), weak 0 (0). The Mattock's eight more are chance: over 240 fights 59 with Communion and 58 without, some 15 of 60. A good hand strikes 4.8, 6.4 and 8.5 s after the many stand; an average one 8, 11 and 17. *Sitting it out* (a good hand that strikes nothing, `--hands sits`) wins 28 of 60 against 30 and takes 47 s longer: no profit in it.

**Frame** (`gpuframe`, High, 2560x1440 at ratio 2, best of 5): the duel 12.4 ms, Communion's sky 11.8, with the plates 13.6, turned aside 13.8, the light 16.3. So it adds at most 1.4 ms, and 3.9 in the light's 3 s; on Low 1.4 and 2.0.

### The duel, step 2, the window

The constellation's third ending. `src/sim/starwakewindow.js` the window and what each boss fires, `starwakestars.js` the wheel; `src/render/starwakewindow.js` how it looks; `src/audio/roadear.js` when it and the violet chaser are heard. `tests/starwakekit.js` (`WINDOW_WAYS`) has the way the scripted hands fly out of each; their Maelstrom one is poor at a late start, so `tests/starwakewindow.test.js` has its own swerve for that.

**Rulings.**
- *Two of the three* come in each duel, by its seed, in turn, and both in round 5, which no longer repeats the bursts and the charge.
- *The window goes with you,* 300 ahead, and eases round to your nose, until the boss gives its warning; from then it stands still, so whoever moves aside is out.
- *The Organ's front* leaves at 200 a second, is 88 round as it starts and grows on the way; 28% of a stock hull. Its horns light over the 1.1 s before.
- *The Maelstrom's lines* are two lots of 25, spread flat and running side by side, not out of one point: on lines that met, whoever flew in was struck by all of them. Thin for 1.05 s, burning for 0.7 s; 17% as one strikes, 12% a second on it.
- *The Dreadnought's guns* are eight, 0.22 s apart, bow to stern, each lit before it fires. A shell goes where you will be, but its aim is fixed 0.35 s before. It bursts 17 wide for 7%, the whole broadside 30% at most.
- *It hides what is behind it.* The other sky, the boss, its light and the rim are drawn before all that is see-through, and the boss is cut off at the rim, so nothing of it stands out of the hole.
- *Both bosses are built as the duel is,* a slice at a time, and drawn once unseen, so nothing is made or sent to the graphics chip when a window opens.
- *The comms* (WREN) say each boss's name and its way out the first time in a duel that it comes.
- *The violet chaser's sound* is its engine's beat, two low thuds, from where it is: 0.62 s apart far off, 0.17 on you, higher and harder by eight steps. It stops as it flies by.

**Measured** (28 December, load about 10). *Frame* (`gpuframe`, 1728x1000 at ratio 2, best of 7, High and Low): the duel in its first half 5.4 and 1.2 ms; the same moment of round 5 without a window 4.7 and 1.0, with the Organ 5.3 and 1.4, the Maelstrom 5.2 and 1.3, the Dreadnought 5.2 and 1.4. So it adds at most 0.6 ms. *Build:* 0.8 to 1.4 s for a pair, in slices of 4 ms. One step of the Organ was 35 ms and is 26 now (ruled fine: it falls in the wait before the duel), the rest under 20 (its drawing is in smaller parts, the same to the last bit).
*As it opens:* the longest frame, the graphics chip waited for, 8 to 20 ms by run, beside a middle one of 6.5 to 8; no shader is made then.
*Ways out,* answered 0.2 s after the warning: no harm from any of the three, with one exception. The Organ's front catches the two slowest, the Mattock and the Ironclad, unless they boost: with boost every ship is out even 0.5 s after the warning. The Maelstrom's first lot misses whoever flies on as they were; after its second warning a braking swerve clears it. Flying straight on costs 25 to 27%. A blow (the front, a line as it strikes, a shell) is seen and heard as a ram is; what goes on burning is not.
*Balance* (60 fights a cell, `starwakefight.mjs` on GitHub; before in brackets), wins of 60 for a good hand: Wayfarer 30 (30), Mattock 20 (19), rail 13 (13), Nightjar 49 (47); average 5 (5). Of the Wayfarer's lost fights round 5 had none. Run at cb9ef5f; `src/sim` has since changed only in what is told of a blow, not in the fight.
*Sound* (`soundcheck.mjs`; nobody has listened): a warning stays the loudest, so the chaser's beat at its nearest is 6 dB under a missile's warning (-40 against -34 dB, weighted) and 12 dB under it far off (-46). It is low (its middle at 215 to 425 Hz), and every warning turns it down by half, as it does guns. It may be faint in a fight: one number in `sheet.js`, `violetNears`.

### The duel, step 3: the breaking wreck

The duel's first place, from all its hull to 75%. `src/sim/starwakewreck.js` the pieces, needle and thread, the wound and the way out; `starwakefight.js` its mind among them; `gatebody.js` the arcs come
apart (`scatter`); `src/render/starwakethread.js` the thread, the knots and the torn jump. Reached by Tab+PgDn (in a dead Gate), by Tab+Right (the Gate fought first), the film and the measuring tools.

**Built.** Six of the dead Gate's arcs stand about you, 100 and more apart, and drift after you. The Starwake comes out of the broken heart. Its needle sews two pieces together with you between them
and draws them shut. Unhurt for 8 s its wound closes (seen from 2.5 s, 4% of its hull back); any hit holds it. At 75% it holds its fire, the pieces fly apart, it tears the jump open and you are both
through, into the jump (below).

**Rulings.**
- *It begins from the Gate fought.* The Gate's death leaves it standing; the arcs that are left become the pieces. Tab+Right brings the Gate in the last boss's sector and the duel waits till it dies,
  beginning at `open`. Tab+PgDn begins at once. The Gate's marks do not stay on its hull bar.
- *Needle and thread:* first at 9 s, then every 6 s, taking turns with the dash (first at 6 s, then every 6). It turns on you as the thread tightens, and changes no gun then.
- *Two ways out:* out of the gap, or shoot the two knots at one end. Caught between, your shield is crushed for 12 s (said once in the comms) and you take 40%. The crushed shield stands beside the 40%:
  it takes no more hull. The thread itself sears 12%.
- *It does not sew through a planet,* and a gap with no free way to it is left alone.
- *Its main gun does 0.85 of its later harm* (1.1 until the balance step, when its guns did less everywhere): there is less room here.
- *It answers less:* the wreck's cover and its own thread stand in for what comes later.
- *The dash does 40% here,* not the table's 35%: it comes sooner and does more.
- *The jump is torn open clear of planets and the star,* the way you face if it can be, else the nearest way that is; and as you are drawn in nothing of the sector can hurt you.

**Measured** (28 December). *Frame* (`gpuframe starwakewreck`, High, 1728x1000 at ratio 2, the Mac busy, load about 25): 6.6 and 6.7 ms, within 10.
*As it begins* (from the Gate's death to 5 s into the duel, graphics chip waited for, warmed up): the longest frame 22 and 20 ms; the same span with the Gate dying and no duel, 24 ms. Nothing is built in the middle of the fight.
*Balance* (60 fights a cell, `starwakefight.mjs` on GitHub), wins of 60, before (the duel begun in open dark, 98660caec) and after:

| Hands | weak | average | good | straight | far |
|---|---|---|---|---|---|
| Before | 0 | 15 | 36 | 0 | 0 |
| After | 0 | 5 | 31 | 0 | 0 |

| Good hand, ship | Nightjar | gunship | interceptor | tendership | Wayfarer | Mattock |
|---|---|---|---|---|---|---|
| Before | 49 | 41 | 44 | 36 | 36 | 19 |
| After | 52 | 48 | 35 | 34 | 31 | 20 |

| Good hand, gun | acid sprayer | needlegun | beam carbine | scatter | pulse | mass driver | ricochet | rail | arc caster |
|---|---|---|---|---|---|---|---|---|---|
| Before | 46 | 33 | 34 | 34 | 36 | 28 | 27 | 22 | 20 |
| After | 50 | 44 | 38 | 35 | 31 | 31 | 27 | 23 | 23 |

An average hand wins much less often than before (5 of 60, from 15); it is left so, not tuned: the duel is the story's last and meant to be hard.

### The duel, step 4: inside the jump

The duel's second place, from 75% to 50% of its hull, and its three attacks. `src/sim/starwakejump.js` the road, the wall, the dark, where it keeps to and the way out; `starwakejumpgreat.js` its attacks;
`src/render/starwaketunnel.js` the tunnel, `starwakeroadlights.js` the attacks. Reached from the wreck (Tab+PgDn), or begun in by `mix.jump: true`, as `mix.dark: true` begins in open dark.

**Built.** You are both pulled out of the wreck into the tunnel, 300 across, and fly and fight in it. Half throttle holds your place, whatever the ship and whichever way it faces; the throttle shifts you in a stretch
600 long; who stops is in the dark behind after some 5 s. It flies ahead, then behind, then beside, 17 s each. Its attacks come by turns, never the same twice running, with the dash between them. At half its hull it holds its fire,
the wall goes dark lane by lane, and you are both out in the open dark, where the duel goes on as before.

**Rulings.**
- *The road runs, you do not:* the sim's place is the stretch of road you are on, at rest. The road carries you by up to 85 a second either way of 535. So shots, leads, locks, missiles, the camera and the radar work as anywhere.
- *The throttle works along the road wherever your nose points,* so that turning round to face it costs no place. Sideways and up you fly as in open space.
- *The wall* turns your nose along the road as you near it, and costs 5% when touched, at most once in 1.2 s. The Starwake is kept off it for nothing. Shots end at it.
- *Its wake runs back with the road,* two burning lines behind it, not a path that stays.
- *The way it bends is only drawn,* from 650 ahead on. What is nearer lies as it is seen.
- *The long way round:* two volleys of six, 1.9 s apart, the first lane of each where you are bound. 20% a lane whatever gun it has on, not "the harm of the gun": its guns differ too much for one sign to mean one thing.
- *The winding stair:* its guns are the stair, so it fires nothing else, and it can be shot as it winds. Stunned, it breaks off.
- *The road remembers* shows the same two bosses as the fight's window, already built. Their light is orange, violet or red, never blue.
- *One thing at a time:* while it uses the road, its second gun and its answers rest. Its main gun goes on, but for the stair.
- *No mortar strike of its in here:* there is no sky for it to fall from, and its rings hid the road. Its spores are blown back along the road, 150 a second: a cloud that hung there was all you saw.
- *The road is laid in the sector's middle,* everybody moved there as you are pulled in, so that its end is never past the sector's edge.
- *New words:* one, on the status line, in the dark behind: "THE DARK BURNS · FASTER". Its attacks have no names on the screen.

**Measured** (28 December). *Frame* (`gpuframe`, High, 1728x1000 at ratio 2, the Mac busy, so two runs): the tunnel 4.9 and 6.8 ms, its dearest attack (the road remembers) 5.1 and 7.1, open dark in the same runs 5.5 and 7.8. Within 10.
*Longest frame* (the chip waited for; the same frames flown five times beside other work, the quickest of each kept): into the jump 10 ms, its attacks 8 to 18, out of it 14. No hitch of its own.
*The place alone* (`starwakejump.mjs` on GitHub, 120 flights a row, you whole as it begins):

| Hand, ship, gun | Leave it alive | Hull left, the lost at 0 | Seconds | Its time within 150 |
|---|---|---|---|---|
| weak | 95 | 0.61 | 76 | 61% |
| average | 105 | 0.73 | 64 | 60% |
| good | 109 | 0.79 | 65 | 60% |
| good, never boosts | 110 | 0.77 | 63 | 62% |
| good, Mattock | 112 | 0.74 | 69 | 60% |
| good, rail | 114 | 0.82 | 67 | 60% |
| good, arc caster | 112 | 0.78 | 72 | 60% |
| good, scatter | 112 | 0.80 | 69 | 61% |

No ship or gun is shut out, and who never boosts does as well. It is milder than it was before its strike and its hanging spores were taken out (weak 68, average 95), and longer than the 50 s it was drawn for.

*The whole duel*, wins of 60, before this place and with it (a difference under about 10 is chance):

| | weak | average | good | Mattock | rail | arc caster |
|---|---|---|---|---|---|---|
| before | 0 | 5 | 31 | 20 | 23 | 23 |
| with the jump | 0 | 12 | 29 | 18 | 18 | 15 |

**These two tables were spoiled by a fault,** found and mended in the balance step: whoever was past the sector's edge as they were pulled in lost their ship's place for good, some one fight in four, and died of it. The true figures of this place are the "before" below.

### The duel, step 5: its balance

**Measured** (28 December; good hands unless said; wins of 60). *Before* is the duel with that fault mended, one set of 60 seeds; the Mattock's was flown with one rack, as below. *After* is two sets, the one it was tuned on and another.

| Hands | weak | average | good | straight, circling, far, hiding |
|---|---|---|---|---|
| Aim | 0 to 1 | 3 to 7 | 26 to 34 | 0 |
| Before | 0 | 14 | 39 | 0 |
| After | 1, 0 | 11, 6 | 29, 37 | 0 |

| Ship | Nightjar | gunship | tendership | Wayfarer | interceptor | Mattock |
|---|---|---|---|---|---|---|
| Before | 46 | 46 | 37 | 39 | 34 | 19 |
| After | 40, 36 | 42, 43 | 32, 37 | 29, 37 | 35, 24 | 27, 31 |

| Gun | acid sprayer | needlegun | beam carbine | mass driver | pulse | scatter | rail | ricochet | arc caster |
|---|---|---|---|---|---|---|---|---|---|
| Before | 47 | 44 | 42 | 42 | 39 | 38 | 26 | 26 | 24 |
| After | 42, 37 | 31, 41 | 35, 40 | 28, 23 | 29, 37 | 25, 27 | 26, 27 | 19, 24 | **19, 23** |

*Not fighting it* (120 fights each): straight on, circling one way, far off and hiding behind the wreck's pieces win none, and hardly scratch it. *The jump alone* (60 flights, you whole as it begins): 52 good pilots leave it, 49 average, 29 weak, in 63 s (65 before; 75 the weak); in the whole duel it takes 46 to 51 s, the lost counted.
*Never boosting*, in good hands: 12 and 18 of 60 (29 and 37 with it); over 200 more seeds, 56 against 109. So about half as often, no more than that; before the last part of this step it was 3 against 19 of 40, and all of that at the end of the road. What is left of the gap is mostly the jump (44% of those who come to it are lost there, 28% with the boost), and there mostly the needle gun, whose darts bend after you: 105 points a minute against 62. It is the next to look at, if they should win more.

**Why the far ones were far, and what was done.**
- *Its missiles were shot down by chance.* They flew down the line between you, into whatever you fired: a stream (acid, needles) brought down 43 to 50% of them, a slow gun 17 to 27%. So a slow gun was hit by twice as many. Now they leave it to either side and come round, and 26 to 37% fall whatever you fire.
- *Its hull favoured a gun that never lets go.* It takes a small part of what lands in full each second, and kept only one second of that unused, so whoever fired seldom or had to turn away lost it. It keeps four now (`HARDENS.keeps`).
- *The Mattock flew with one of its two racks* in the bench: two of the same missile are not allowed, and the second was dropped. It has a penetration missile in the other now, and uses it.
- *The Nightjar goes dark by itself* for a seventh of the fight, and the Starwake held its fire each time. Now it goes on firing for 2.5 s where you were bound (`RECKONS`): turn as you vanish and it misses. Any cloak meets the same. The rest of the Nightjar's lead is its small hull and quick turn.
- *The gunship* has the largest hull and shield together, and nothing was done to it alone.
- *The arc caster stays near the foot of the aim (21 of 60).* The cause is the gun: it lands two thirds of what the pulse does on one ship, as its own words say ("Little against one ship; made for swarms"). It was left alone.

**Why never boosting cost so much, and what was done.** All of it was at the end of the road, and none of it was the boost's to answer: each of these came sooner than a ship can turn away. Harm to who turns 0.2 s after the sign, without boost, of what one who flies on takes, before and after:
- *The breath:* a fifth to two fifths, now a tenth or less. Its points turn in for 1.1 s (0.8 before).
- *The stars that tear loose:* a third to seven tenths, now about a tenth. Each is 1.1 s on its way (0.8). These did most of what had been laid to the stars that burst: those could always be left, if their rings are looked at as they appear.
- *The siege mortar:* its ring could not be left at all, a half to nearly all of it; now nothing, for who brakes hard. It is 50 wide (60) and 2.1 s in coming (1.6).
- *While your violet self hunts you* its second gun rests and its main gun has half its pace, as in the cold: one hard turn cannot answer the light, the flak and the guns at once. This part took more than all others, 110 to 140 points a go of some 200, and who has no boost cannot get away from close guns.
- *What is left* is spread over all three places: who cannot boost is longer before its guns.

**The jump lasts 62 s, not 50, and that is what it honestly gives.** A shorter station behind you (9 s, or 6, for 17) changed it by a second or two. It is the winding stair: 17 s of the 60, with it 330 off and you turning round the middle, so that a pilot does 8 a second to it then and 55 between its attacks. Nearer or shorter by a third, the stair saved 2 s. So nothing was changed. All who leave the place have seen each of its three attacks.

**Harder for all:** the main guns do four fifths more to twice what they did before this step, the rail and the scatter gun, already at 40% a blow, some 45% more, half of it by their pace (`MAIN`; in the wreck 0.85 of that), its missiles and flak a fifth more, its great attacks a sixth to a third more, with 2 s between two at the end of the road (3 before) and 3 in the jump (4 before). More great attacks alone changed nothing, nor did a larger hull, nor more harm in what a sign announces: what kills is its guns.

**Rulings.**
- *No single blow over 40% still holds:* the rail does 40, the scatter gun 40 if every pellet lands.
- *Nothing here goes by the clock,* and no figure is for one ship or one gun of yours.
- *Two new hands in the bench:* one who circles one way, one who hides behind the wreck's pieces.
- *Its band* is `tests/starwakebalance.test.js`, on seeds nothing was tuned on. The wide limits are for its few fights.

### In a run: the last sector (branch `story-gate`)

The Gate and the duel are the story's fifth chapter's sector. `src/sim/voyageend.js` joins them; the card, the saves and the pages are in the story's spec, "PR 8, step 1".

- **The Gate stands there** as you arrive, 1,500 ahead, and does not jump in. Up to three of your squadron fly with you *(Ruling: the wing sits out the duel and only that, so it is at the Gate)*, and a Bloom pilot's brood.
- **As it breaks open your wing leaves,** one of them saying so. In the duel no beacon, call or old guard brings anybody *(Ruling)*.
- **The ship has no name till it stops:** its bar, its tag and who speaks read ???, as in the hangar. The ending's words name it: it is won by then.
- **As it stops** *(Rulings)*: its fires die in under a second, its smoke is gone within some two, and no plate breaks off it any more; its nose lamp stays on, dimmer. It comes to where you look, in some two seconds, round your ship if it was behind you, and lies there before you and a little to the side it came from: whole in the picture, about a third of its width, its back and its hatch to you. Turn your eyes a little toward it and it stays; turn them further, or away, or roll, and it comes along. In a window as narrow as 4:3 it is whole too, once your eyes rest. Your ship slows by itself: throttle, boost and brake are not yours for these 16 seconds, your eyes are.
- **Its plates shut with its words:** those that stand open (eleven, at the last of its hull) one by one, a third with each of its three lines, its wounds closing with them; then the hatch opens, in 1.4 s, a light in it. The last watch and the ship speak as friends in the comms, not as foes. You fly it from where it lay, the way you were looking, at 0.6 throttle.
- **You go aboard** with the guns, shield and modules of the ship you came in, at your levels, and its own ability; what you carried goes back to your stock and is taken again, as in a bay, for nothing. The hull is whole.
- **What your abilities brought leaves with your wing** as it opens, and in the duel a call, a rider, a shoal and a raised wreck are refused: nothing is brought to it, and the Starwake cannot be ridden. The sector plans no waves, distress call or space event.
- **The road's gate** stands dead by the last beacon from the moment you are aboard, and opens as that one burns. A beacon burns in its time, or as you come within 400 of it: whoever boosts never outflies the light.
- **A debug key's duel** ends in the dark as before and gives nothing.

