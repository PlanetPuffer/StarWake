# The last boss: the great wreck, then the Starwake

*(Owner, 27 December 2026, on the story's last chapter)* "Can we make it some mega boss fight? Hardest one we can find? Like bad
or even normal players will lose to it?"

This replaces "there is no boss" in `2026-12-23-starwake-story-design.md`, Part 3, "The last sector". Only the sentence above is the
owner's. **Everything else here is a proposal, not yet approved**, the two halves of the fight included. Every number is a starting value for a
build to measure; where a figure was measured it says so. Pictures: `docs/mockups/starwake-boss/` (`design.jpg`, the models, the film's scenes;
the film is drawn by `npm run round -- docs/mockups/starwake-boss/design.js <out> --film`).

## The fight in short

1. **The great wreck** (6 to 7 minutes). Warships of both navies grown together round one small ship, still mending and still taking ships in.
   It is a war machine made of warships, lit from inside. Three stages, three wrecks to choose from: A, B or C.
2. **The Starwake** (2 to 3 minutes). Broken open, the small ship at its heart tears free and fights you: the ship you are about to win.
3. **It is not killed.** Beaten, it hears the last watch say "You can come in now", and stops. You fly it out.

## What holds for all three wrecks

Its trick is the hull's three rules, and no other boss has it: **it mends, and it takes in what is outside.**

| The rule | What it does | What you can do |
|---|---|---|
| **Close the wound** | A ship or gun shot off leaves a gap lit from inside, soft: half as much harm again. Its lips close from both ends to the middle in 40 s, and the part is back at half strength, once and no more | Shoot the gap; any hit holds the lips still for 3 s. Or leave it and shoot elsewhere |
| **Keep them warm** | Kindness that harms: lamps, lifeboats, a warm hold. Each attack made of it slows or holds more than it burns | Shake it off, or shoot it |
| **Leave nobody outside** | What was shot off drifts for 6 s, lights its engines and flies home along a line drawn for all to see. It also goes to a wreck and closes round it | Keep off the line, or shoot the piece: what dies on its way never comes back |

**Mending never shuts a ship out.** Its hull comes back only after 8 s in which nobody has hit it (the Starwake's own rule), 0.3% a second, and
never past the last stage's mark. So one hit in every 8 s, from any gun, holds all of it. No gun has to be fast enough to beat the mending.

**Fair to every way of flying.** No part must go first, and the hull always takes harm. A gap, an open door or a bare heart is quicker, never required.
Nothing asks you to hide. Reach: every wreck comes to you, so a short gun and a long one both get their turn.

**Who it goes for.** `bossquarry.js`, as every boss: small guns at whoever is near or hurting it, favouring you; one aimed attack in four at a
squadmate, whose warning is on them. Lifeboats and the attacks marked "all" go for everyone. A pilot who hangs far off still draws three aimed attacks in four.

**Not used, because another boss has it:** thrown rocks, going dark, jumps and mines (Ghost), sweeping beams, a rolling broadside
(Dreadnought), a pull or jaws (Ironmaw), orbs and laid beams (Maelstrom), coming apart into three (Prism), sound (Organ), gas, lightning and
bubbles (Storm Fort), acid and eggs (Ovarch), drones (Swarm), missile doors (Arsenal), a deck of fighters (Carrier), winches and waking the dead
(Crescent), horns, wing guns fired from root to tip and a line of fire in the wake (Leviathan's new design).

**Warnings.** A light on the part itself, then the thing. Only what is about to hit you is said in the middle of the screen; the rest is in the comms.

## A. The Arrowhead

**Outline:** a broad blade. Six capital hulls side by side, every bow to the front, the Compact's three on one side and the Hegemony's on the
other, twelve engines along its back, two tails. 1,400 across, 910 long. The heart is the lit seam between the navies.

**It moves** as a heavy fighter does: always under way, long passes, wide banked turns, over you and round again. It never hovers.

| Stage | Attack | Kind, and who for | You see | The way out |
|---|---|---|---|---|
| 1 | **Left hand, right hand** | Guns; near or hurting it | It banks, and that half's guns light, 1 s | The Compact half's slugs are fast and flat: climb or dive. The Hegemony's shells are slow and burst at a set range: come nearer or go off |
| 1 | **Comes through** | Its whole hull; you | It lines up from 1,500 off, bow lights on, 3 s | Over or under: it is thin. Its belly is in your sights as it goes by |
| 1 | **Twelve engines** | Fire and a shove; whoever is within 500 behind | All twelve throats go white, 1.2 s | Leave the cone, or be on its flank |
| 2 | **A ship leaves** | A ram under its own engines; you or a squadmate | The gap round an outer hull glows, 0.8 s, then its engines light | Step aside late: it turns wide, once. Shoot its engines and it drifts, lost. The gap is soft while it is out |
| 2 | **Taken in** | A hold; mostly a squadmate | A lit seam runs round the ship it closes on, 1.5 s | Boost clear before it shuts. Held 10 s at most: 60 of harm to the seam by anyone frees them |
| 2 | **Home** | What you shot off flies back; all on its line | The line, 2 s | Off the line, or kill the piece |
| 3 | **The clap** | Crushing; whoever is between | The two halves swing apart about the nose in 1.1 s, the heart bare, and hold 3 s | Shoot the heart from outside, or dive in and be out before it claps |
| 3 | **Old reactor** | A burst 200 across; all | A sphere dropped astern swells and whitens for 4 s | Shoot it early for a small burst, or fly on |
| 3 | **All ships away** | Every hull still on it leaves in turn, 1.5 s apart, crosses the sky in line and comes home, 12 s | All the gaps glow at once, 2 s | Fly between two. The heart is alone meanwhile, its best window |

## B. The Citadel

**Outline:** a crown standing up. Six warships on their sterns round a seventh, bows to the sky, a ring of great guns at the waist and seven
engines beneath. 1,090 tall, 990 across. The heart is in the middle of the crown.

**It moves** end over end, in strides: it pushes off on its engines, turns right over, and its bows come down 600 further on. It leans before each
stride, so you can read where it goes. Between strides it drifts and turns; it does not stand.

| Stage | Attack | Kind, and who for | You see | The way out |
|---|---|---|---|---|
| 1 | **Four corners** | Shells on four sides of you, then one in the middle; you | Four marks, then the fifth 1 s later | Out between two of them before the fifth |
| 1 | **Bows down** | Its whole weight; where you are going | It leans, and a band of light lies along where the bows will fall, 2.5 s | Sideways out of the band |
| 1 | **Lift** | Fire beneath it; whoever is under it | Its seven throats whiten, 1.2 s | Not under it as it pushes off |
| 1 | **Lifeboats** | Eight small boats that cling, each slowing a ship by 8%, three at the most; all | Lamps drift out, one warm light each | One or two hits each, or a boost and a roll throws them off |
| 2 | **Six bows** | The crown opens and each bow fires down its own length at another ship; two for you | Each bow lights for 1.5 s, its line still for the last 0.8 | Off the line. The heart shows for 5 s |
| 2 | **Takes one in** | It goes to a wreck and closes on it; that ship's gun is then its own | It turns toward the wreck, the lips light, 6 s | Shoot the wreck or the lips, or let it: a new part is one more thing to shoot |
| 2 | **Scaffold** | Ribs of living hull grown across your way; you | Two ends light and grow to the middle, 3 s | Through the middle first, round it, or burn through (60) |
| 3 | **Come inside** | The crown shuts round whoever is in it: warm, 5 a second; all | The bows lean in, 2 s | Out between two bows. Shut in, 80 of harm to any wall opens it, and the heart is beside you |
| 3 | **A bow falls** | One ship lets go at the top of a stride and comes down like a spear; you or a squadmate | Its foot glows as the stride starts, 1.5 s | Aside. It stands on its nose 4 s, soft, before it goes home |
| 3 | **Three strides** | It crosses the whole sector without a rest; you | It crouches, all lights on, 2 s | Turn across it each time, not along it |

## C. The Gate (my pick)

**Outline:** a ring with teeth. Six warships, the navies by turns, each chasing the next one's stern round a living rim, and a hole you can fly
through. 1,380 across, 500 deep. It is the first gate, and the road still runs through it.

**It moves** as a wheel: the six ships' own engines burn along the rim, so it never stops rolling, and it flies on its rim's edge and face about,
over you and round. It is always coming to put you through the hole.

| Stage | Attack | Kind, and who for | You see | The way out |
|---|---|---|---|---|
| 1 | **Top gun** | The ship at the top of the ring fires, one every 2.2 s: Compact slugs, then Hegemony shells; near or hurting it | Its guns light as it comes up, 0.6 s | A beat you learn: climb for one, change range for the next. Shoot a ship's guns off and that beat is silent |
| 1 | **Over you** | The rim, 100 thick; you | It turns its face to you and comes, 3 s | Through the hole, or wide of it. Through is quicker, and you come out behind it |
| 1 | **Pinwheel** | A flat sheet of fire, 250 out from the rim; all | The six engines swing out and whiten, 1.4 s | Leave the ring's plane: before it, behind it, or in the hole |
| 1 | **Lifeboats** | As B's, out of the hole; all | Lamps in the hole | As B's |
| 2 | **The road** | Three to five small gates open round you, and its shells come out of them; you or a squadmate | Each gate a lit ring with a line to where its shells will go, 1.2 s | Off the lines, or shoot a gate shut (30). Where the big ring is does not matter |
| 2 | **The door** | Twelve plates grow in from the rim; whoever is in the hole | The rim lights from both sides, 1.4 s | Go on through. The heart sits in the shut door, bare |
| 2 | **Let go** | A ship flung off the rim by its turning, under its own engines; you or a squadmate | Its knot glows for one eighth of a turn | It goes off straight, then comes wide round and home. The ring has a gap till then |
| 2 | **Home, by the road** | What you shot off comes back out of a small gate near you | The gate, and the line | As in "What holds for all three" |
| 3 | **The lost fleet** | Eight old hulls come out of the hole in line and cross the sector; all in the lane | The lane is lit from end to end, 2 s | Weave between two or leave the lane. They aim at nobody |
| 3 | **Draws in** | The ring tightens round the shut door and rolls at twice the speed, all six firing outward in turn, 8 s | The rim shortens, 2 s | Stay far, where the shots spread apart, or sit before the bare heart |

Most of its ten come from what only a gate can do. The hole is always a choice: it is the short way round, never the only one.

## The Starwake, one on one

The built model (`src/gen/shipkit/starwake.js`), at its own size, 15.5 across, in no side's paint. The wreck falls dark round you and is the only cover.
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

- **8 to 10 minutes** for a win. Losing costs that run only, and the last sector is offered again in the next.
- **Lost to what can be learned.** Every attack has one warning and one way out that never change; order varies, shape does not. At most two aimed
  attacks at you at once, never both from behind. No single hit takes more than 40% of a stock ship from full.
- **What makes it hard:** its length without a rest, attacks that overlap from stage 2, mending that punishes a pause, and a duel after it all. Your
  hull is mended 30% as the wreck breaks, once.
- **Every stock ship can win it:** the strong pilot must win with each at least 3 times in 20.
- **To measure, in the build:** the three pilots over 20 seeds, each stock ship, with and without a wing, and a passive pilot far off (must win 0).
  If it is too hard, the first lever is how far attacks overlap, then how often; the warnings stay.

## Cost

Limit 12 ms a frame on High. **None of the three has been measured in the game.** The rough models have, in triangles, before any saving:
A 296,000, B 198,000, C 204,000. The Storm Fort and the Organ hold 90,000, so each must come down to about that near and a third of it far:

| | How it would be drawn | The risk |
|---|---|---|
| **All** | One geometry for each kind of hull, drawn plain, stood several times (instances); rim, webs and gun houses as one more; two paints. No capital ship of either navy is drawn beside it, only their fighters, eight at most | Gaps and lips are drawn in the hull's own shader, as wounds are today |
| **A** | Two kinds, three of each: about six draws | Its belly fills the screen as it passes; no see-through layer there |
| **B** | Five kinds for seven ships: about nine draws, the most | Many kinds, few repeats: the hardest to bring down |
| **C** | Two kinds, three of each, one plate twelve times, one small gate five times: about seven draws | The light in the hole is see-through and fills the screen as you go through: it must fade within 60 of your eye, as the wake does |

The duel costs one ship and its wake, both in the game. The wreck round it is dark and still. `npm run gpuframe` on the pick before any fight is built.

## My pick: C, the Gate

- **It is the most its own.** No other boss has a door you fly through, and shells from small gates are a new kind of attack, not a new pattern.
- **It is the story.** The gates are the trail this ship left. The last boss is the first gate, still trying to bring everybody home.
- **It cannot just stop.** A wheel rolls. And two kinds of hull make it the cheapest to draw well.

**Against it:** the small gates fire from all round, as the Swarm's rings do; the lines and the shootable gates must keep them apart. Seen edge on it
is thin and says less. The reader who saw only the pictures called it "a stargate".
**A is second**, and that reader's first after it was redrawn: the plainest war machine and the best seen from above. But it flies passes over you as the new
Leviathan does, so the two would feel nearer each other. **B is third**: the boldest move, the most to draw, and open it can look like a claw.

## Open with the owner

1. Which wreck: A, B or C? *Pick: C.* A part of another can be moved over: A's clap or B's lifeboats, for one.
2. Is the Starwake itself, as the second half, right? *Pick: yes.* It makes the ship yours by beating it and not by finding it.
3. Lost in the duel, does the next try start at the wreck again? *Pick: yes*, as the hardest fight in the game; the softer way keeps the duel for you.
4. Does your wing stay out of the duel? *Pick: yes*, and only there.
5. Are 0, 2 to 3 and 10 wins in 20 the hardness you mean?
