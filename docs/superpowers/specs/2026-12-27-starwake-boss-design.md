# The last boss: the Gate, then the Starwake

*(Owner, 27 December 2026, on the story's last chapter)* "Can we make it some mega boss fight? Hardest one we can find? Like bad
or even normal players will lose to it?"

*(Owner, 27 December 2026, on the first round's three wrecks)* "For C, can we make it so it's more combined together, the ships? Also, can
we have different stages of it, 5 stages, with 16 different ways it attacks (could be varying weapons?) It also need to look more Bloom like
right?" They are still deciding on the boss.

This replaces "there is no boss" in `2026-12-23-starwake-story-design.md`, Part 3, "The last sector". Only the sentences above are the
owner's. **Everything else is a proposal, not yet approved.** Every number is a starting value for a build to measure; where a figure was
measured it says so. Pictures: `docs/mockups/starwake-boss/` (`design.jpg`; the models are in `gate.js` and `swallowed.js`; the film is drawn by
`npm run round -- docs/mockups/starwake-boss/design.js <out> --film`).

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

| # | From stage | Attack | Weapon, and who for | You see | The way out |
|---|---|---|---|---|---|
| 1 | 1, 2 | **The closing ring** | Six grown guns; you, one in four at a squadmate | Six mouths push out and go green, 0.9 s | The bolts start as wide as the ring and close on where you were: move, or slip out between two |
| 2 | 1, 2 | **Over you** | Its own body; you | It turns its face to you and comes, 3 s | Wide of it, over it or under it. From stage 2, through the hole as well |
| 3 | 1 | **Pinwheel** | Its engines: a flat sheet of green fire, 270 out from the rim; all | The engines swing out and whiten, 1.3 s | Leave the ring's plane, before it or behind it |
| 4 | 2 | **Both navies** | The great guns of the two Compact ships and of the Hegemony's, by turns; whoever is near or hurting it | The one that is about to fire lights up, 0.6 s | The Compact's slugs are fast and flat: climb or dive. The Hegemony's shells are slow and burst at a set range: come nearer or go off |
| 5 | 2, 4 | **Lifeboats** | Eight small boats it swallowed; each clings and slows a ship by 8%, three at the most; all | Warm lamps in the hole, or in a broken end | One or two hits each, or a boost and a roll throws them off |
| 6 | 2, 3 | **The door** | Six petals that shut; whoever is in the hole | Green light round the rim, 1.4 s | Go on through. Caught, you are thrown out behind, hurt and spinning, never held |
| 7 | 2 to 5 | **The road** | Its shells, out of three to five small gates grown round you; you or a squadmate | Each gate opens and draws a thin line where it will fire, 1.3 s | Off the lines, or shoot a gate shut (30) |
| 8 | 3 | **Horns and bows** | Each horn and bow fires down its own length, three green, two of the Compact's and one of the Hegemony's, in a star; all | It lays its plane across you, and six still lines stand for 1.1 s | Between two lines, or out of its plane |
| 9 | 3 | **Cartwheel** | The horns and bows themselves, as spokes: it rolls across the sector on its edge; you | It turns on its edge and rolls on the spot, 1.5 s | Aside: it is 750 deep and cannot turn. Or between two spokes |
| 10 | 3 | **A wall with a door in it** | The Hegemony's time fuses: a wall of bursts before you with one round gap; you or a squadmate | The gap is drawn first, a green ring, 1.4 s | Through the gap, round the wall, or wait 3 s |
| 11 | 4 | **Two wheels** | The arcs' ends, passing like shears; whoever is between the wheels | The gap about to close goes red, 1 s | In or out of the wheels, or along with them |
| 12 | 4 | **Let go** | One whole arc with its warship, on its own engines, guns firing; you or a squadmate | Its threads part and its engines light, 1.2 s | It comes once, turns wide and goes home. Shot down on its way, it never does |
| 13 | 4 | **The lost fleet** | Eight old hulls out of the door in line; all in the lane | The door opens and the lane is lit from end to end, 2 s | Out of the lane, or weave between two. They aim at nobody |
| 14 | 5 | **The lunge** | The heart itself, three times running; you, the third at whoever last hit it | Its petals fold back and its engines go white, 0.8 s | Aside late; it cannot turn once it has started |
| 15 | 5 | **Petals** | Its six petals fly off in a flat star and come home by the same way; all | They stand out from the ring and spin up, 1 s | Between two, both times. While they are out it is soft all round |
| 16 | 5 | **Thorns** | Six slow grown darts that follow; you and two others, two each | Six ivory points rise out of its collar, 1.2 s | Shoot them, flares, or lead them past the heart: they burst on it as well |

Live at once: three attacks in stage 1, six in 2, five in 3, five in 4, four in 5, never more than two of them in the air together. **New ones each stage:** 3, 4, 3, 3, 3.
Seven of the sixteen are from the first round's list, some changed (2, 3, 5, 6, 7, 12, 13).

**The small gates are not the Swarm's rings.** They are three to five solid grown things, each turned to its target with one line, each one shootable; never a closed
ring round you: at least a third of the sky is left open.
**The threads between the arcs in stage 4 are light only:** they show which arcs make a wheel, and harm nobody.

## Its trick: it mends, and it takes in what is outside

The hull's three rules, and no other boss has them.

| The rule | What it does | What you can do |
|---|---|---|
| **Close the wound** | A great gun, horn, bow or hood shot off leaves a gap lit red, soft: half as much harm again. Plates close over it from both ends in 40 s, and the part is back at half strength, once and no more | Shoot the gap; any hit holds the plates still for 3 s. Or leave it and shoot elsewhere |
| **Keep them warm** | Kindness that harms: the lifeboats, the door | Shake it off, or go on through |
| **Leave nobody outside** | A horn or bow shot off drifts for 6 s, lights its engines and flies home along a line drawn for all to see | Keep off the line, or shoot it: what dies on its way never comes back |

**Mending never shuts a ship out.** Its hull comes back only after 8 s in which nobody has hit it (the Starwake's own rule), 0.3% a second, and
never past the last stage's mark. So one hit in every 8 s, from any gun, holds all of it.

**Fair to every way of flying.** No part must go first, and the hull always takes harm, shut or open. A gap, an open sheath or the bare heart is quicker, never required.
Nothing asks you to hide. It comes to you, so a short gun and a long one both get their turn.

**Who it goes for.** `bossquarry.js`, as every boss: small guns at whoever is near or hurting it, favouring you; one aimed attack in four at a
squadmate, whose warning is on them. The attacks marked "all" go for everyone. A pilot who hangs far off still draws three aimed attacks in four.

**Not used, because another boss has it:** thrown rocks, going dark, jumps and mines (Ghost), sweeping beams, a rolling broadside
(Dreadnought), a pull or jaws (Ironmaw), orbs and laid beams (Maelstrom), coming apart into three (Prism), sound (Organ), gas, lightning and
bubbles (Storm Fort), acid and eggs (Ovarch), drones (Swarm), missile doors (Arsenal), a deck of fighters (Carrier), winches and waking the dead
(Crescent), horns, wing guns fired from root to tip and a line of fire in the wake (Leviathan's new design).

**Warnings.** A light on the part itself, then the thing. Only what is about to hit you is said in the middle of the screen; the rest is in the comms.

## The Starwake, one on one

The built model (`src/gen/shipkit/starwake.js`), at its own size, 15.5 across, in no side's paint. The Gate falls dark round you and is the only cover.
Your wing keeps both navies off. *(Proposal: they neither hurt it nor are hurt, so nobody can win it for you by your sitting out.)*

It flies by the game's own flight, with the handling in the story design: turning 1.62 and top speed 1.38, against your ship's own. All of it is what
you will have, turned on you:

| From | Attack | You see | The way out |
|---|---|---|---|
| Its wake | **Across your way.** It cuts before you and leaves two bands for six seconds. They burn 12 a second, and your missiles lose it in them | Its wingtips flare, 0.6 s | Over, under, or between the two |
| Its handling and wake | **The knot.** One tight turn round you that ends in a cage of its own light | It rolls on its side as it starts | Out where it began: the oldest light fades first. *(The new Leviathan lays a line of fire in its wake too; one of the two may have to give)* |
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

**What fresh eyes said.** Readers saw only pictures, mixed with the Crescent, the Hive-ark, the Bastion and the Talon. After the second round: a wheel with "turrets and scraps" in it, a doughnut
behind, stages 1 and 2 told apart by light alone. For the third, the ships were drawn whole and large, and two more fresh readers looked. The first knew the fleets (the ships 80 to 95% sure) but
called the sheaths "armadillo shells" and "prawn tails", the lid flat and the back a jumble; the sheaths got a few broad plates in place of many alike, and the back was cleared. The second:
"the same species, grown huge", the ships "infected and taken over, not docked" (Compact 95%, Hegemony 75 to 85%), the green core the first thing to shoot at, finish 6 to 8 beside the Bastion's 9 and the
Crescent's 8. Mended after it and **not read again**: green film over the petals, hoods poking through each other, the plain door, the heart's light vying with the eye, three sheaths all alike.
**What may still fail:** asleep, nobody guesses the ships; from the side it is a crowd of great lumps; its horns look a little like claws.

## The wrecks not chosen

**A, the Arrowhead:** six hulls side by side as one broad blade that flies passes over you. **B, the Citadel:** six ships on their sterns round a seventh, coming on end over
end. Both are drawn and written up in full in this file's first version (commit `c2978dc4`).

## Open with the owner

1. Is this the Gate? *C1 is dropped: see its line above.*
2. Do the five stages and the sixteen attacks read as you meant? Any attack can go, or be put in another stage.
3. Is the Starwake itself, after the five stages, right? *Pick: yes.* It makes the ship yours by beating it and not by finding it.
4. Lost in the duel, does the next try start at the Gate again? *Pick: yes*, as the hardest fight in the game; the softer way keeps the duel for you.
5. Does your wing stay out of the duel? *Pick: yes*, and only there.
6. Are 0, 2 to 3 and 10 wins in 20 the hardness you mean?
