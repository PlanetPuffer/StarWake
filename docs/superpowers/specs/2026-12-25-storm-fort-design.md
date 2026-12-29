# The Storm Fort: it lays the way, then lightning runs down it

Designed 2026-12-25. It takes the Ringfort's place. Builds on `2026-12-24-boss-quarry-design.md` (who a boss goes for),
`2026-12-21-boss-presence-design.md` (how long a boss lasts), `2026-12-08-boss-offence-design.md` and
`2026-12-24-warship-bosses-design.md` (how a hull is drawn). Pictures: `docs/mockups/storm-fort/`; the films they come from are
on the branch `ringfort-look`.

*(Owner)* said by the owner; *(Ruling)* settled here. Damage and hull are at sector 1 and grow with the sector, as every boss's do.
Numbers marked ≈ are where the build starts; what simulated pilots settled is under "Built".

*(Owner)* "I do like the current design of the ring fort. Make it so the walls show up in a logical way. Make it so the spear guns fire
more frequently or the gas lightning more often." Then: "Properly built the ring fort as specced too, not just a rough one."

# 1. What it is

A station that is a machine: a ring 450 across that is a dynamo, its copper windings bare between three pointed bastions, joined by
three bridges to a keep 235 tall in its middle. It holds its ground and turns once in two minutes. The lane between ring and keep
is about 85 wide, open above and below; three gates 58 by 33 lead into it. Weathered grey steel, dull copper, ice-white lightning: nobody's colours.

- **Six great coils**, over and under each bastion's point. They guard its hull and feed its bubble. A lost one topples off.
- **Six spear guns**, two to a bastion. **Twelve cradles**, four to a bastion, each with a folded rod for the walls.
- **The bubble**, 524 across, in the shields' own blue. You fly through it; it only weakens what is fired from outside.

Lightning in space needs something to run along, so the fort **always lays that first**: a wire, or charged gas. See the way laid
and you know where it will strike.

# 2. What it does

| Attack | At | What you see, then what lands | How to beat it |
|---|---|---|---|
| **Spear** | whoever is near or hurting it | A gun swings onto you and glints ≈0.7 s, then a dart on a wire: a jolt of ≈8, then ≈3 s of shocks (≈12 in all). It reaches ≈370, and flies faster each phase (300, 370, 420 u/s). You keep full control | Sidestep, pull until the wire snaps, or shoot the gun |
| **Bolt** | the same, mostly you | A coil lights and lays a jet of gas that follows you ≈0.9 s, holds still (0.85 s, 0.7 and 0.6 by phase), then lightning runs down it: ≈17. It reaches ≈1,100 | Move off it once it holds still |
| **Ball lightning** | anyone | Two slow balls (≈78 u/s) drift after a ship and burst in short arcs: ≈12 | Any weapon breaks one; or outrun it |
| **Wall** | ahead of whoever it is for | Four rods leave their cradles one after another, strung on one cable, fly out ahead of you, brake, open, and spread their wires. About 4.5 s after the first left, current runs out along it, and it stands live ≈8 s: ≈22 to cross | Round, over, under, or shoot: break a rod and all beyond it is dead |
| **Surge ring** | everyone | The ring spins up ≈3 s, then flings glowing gas off its rim, lightning in its front, level with the ring and spreading up and down as it goes: ≈26 and a shove | Go over or under it; behind the front it is harmless |
| **Arcs** (inside) | whoever is in the lane | A coil on the keep lays gas across the lane to the ring's wall, which follows you ≈0.5 s and holds still ≈0.5 s; then an arc runs along it: ≈11. One every 2.4 s, 2.1 and 1.8 by phase | Climb, dive or fly on once it holds still |
| **Pulse** (inside) | everyone in the bubble | With someone inside for 9 s the keep's coils light up ≈1.6 s, then a wave throws everyone out, up or down out of the lane: ≈12 | Be out of the bubble by then, or let it throw you and come back in. In a gate the ring holds you: it hurts, and throws you nowhere |

**A squadmate** is hit by all of it as you are: the same dart, shocks, bolt, balls, wall and surge, at the damage a boss does a
squadmate anywhere. One in four of its spears, bolts, pairs of balls and walls is meant for one, picked by `src/sim/bossquarry.js` (near it, or
hurting it), and the glint and the gas point at whoever is meant.

## The rounds

Seconds into a round, which then starts again. Each is for you, or one in four for a squadmate; theirs is over and above yours, which
comes a second after (`bossquarry.js`).

| Hull left | Round | Spears | Bolts | Chain | Balls | Wall starts | Surge |
|---|---|---|---|---|---|---|---|
| All to 0.7 | 19.2 s | 0, 6.8 | 8.8, 14.2, 16.6 | none | two at 12.6 | 10.8 | 2.4 |
| 0.7 to 0.4 | 19.4 s | 7.4, 14.8 | 9.4, 16.6 | 0, 12.6 | two at 11.2 | 5.6 | 2.6 |
| Under 0.4 | 10.9 s once, then 15.1 and 15.9 by turns | all of it under its Thunderhead, on one clock with its strikes: §8 | | | | | |

*(Ruling)* A dart runs its course in about four and a half seconds, more if its gun has to come round, and a ship has one in it at a time, so
spears are over five apart. Where no wire can reach you, or with one still in you, a spear's turn is a bolt: staying far off is no rest.

- One dart in a ship at a time, but for the last phase's pairs. No wall for a ship with a dart in it. Nothing else is thrown while
  the ring spins up, and its walls let go. *(Ruling)* A wall that has no ship to stop (one with a dart in it, out of reach, or going nowhere) is a bolt. Broken guns and coils drop out, and the rest keep the beat.
- *(Ruling)* Shooting pays at once. With the spear gun nearest you gone, its darts drop out of the round. A coil shot away before its bolt strikes
  takes the bolt with it. With one coil left there are no second bolts; with none, bolts come from the spire on the keep.
- *(Ruling)* A wall leaves a way to see it and turn: its current waits, 2.5 s at most, while a ship is within 1.4 s of crossing it at the speed it flies. Every rod stands clear of the fort's hull. Four rods of 45 hull; a
  bastion's cradles take 20 s to fill, and with all three empty there is no wall.
- *(Ruling)* In the lane its attacks are the arcs and the pulse, in place of the bolts, walls and balls. Under the bubble but over or under the ring, it is the round and the pulse.
- *(Ruling)* Past 480 from its middle, where it starts to drift after you, bolts come three in a row, 0.9 s apart, in every phase, for a dart's turn and for a surge's that would not reach you (587) too, a chain comes with two bolts after it, and the bubble turns more aside: its share falls from 75% there to a quarter of that at 580. Far off is no place to rest.
- *(Ruling)* Its ring spinning up stops what is thrown outside; the arcs and the pulse go on, since the surge does not reach the lane.
- *(Ruling)* The furnace swells for whoever it can see in the bubble: a cloak keeps it quiet. Out of the bubble it runs down as it ran up.

# 3. Every way to win

No order, no weapon and no place is needed; each only makes it quicker.

- **Outside, coils never**: shots through the bubble do 75% to its hull (it was 45%, then 72%; see Built, 5 and §8), evenly more with each coil lost, and always hurt. Where the ship that fired is decides it, wingmen too.
- **Outside, coils first**: each coil lost weakens the bubble and quiets the bolts from its bastion; the last bursts it.
- **Inside**: shots do full from the start (0.65 under its cloud, still the most there is till it goes cold, §8), and the arcs are at you.
- **Staying far off must not pay**: the bolts outreach every gun and come in threes there, and it drifts after you. *(Ruling)* Shooting from there still hurts it, as any way must, but it is the slowest of all for a stock ship, and slower than from closer outside for a fully upgraded one (with §8 built, only just: see its Built).
- **Hanging back while the squad fights** must not win either: one in four is all they draw.

# 4. What is said and heard

*(Owner)* The middle of the screen is for what is about to kill you. *(Ruling)* The Storm Fort puts **nothing** there. The bar names its
phases (`CHAIN LIGHTNING`, `THUNDERHEAD`; §8); the comms say each thing once a fight, as it first happens to you, the first coil lost too:

- Bolt: `LAYING GAS · LIGHTNING FOLLOWS IT`
- Dart in you: `WIRED TO IT · PULL TILL IT SNAPS, OR SHOOT THE GUN`
- Wall: `RODS OUT AHEAD OF YOU · THAT'LL BE A WALL`
- Surge: `ITS RING'S SPINNING UP · GO OVER IT OR UNDER IT`
- Coil lost: `COIL DOWN · ITS BUBBLE'S WEAKER`
- First time inside: `UNDER ITS BUBBLE · YOU HIT HARDEST FROM IN HERE`

What is meant for a wingman is said as theirs, as for any boss.

Sounds: a hiss as gas is laid and a crack as it strikes; the gun's glint, the dart and a wire's hum; a crackle that nears with a ball; a
rod's kick, its motor and the wall's steady buzz; the ring's rising whine; a coil's fall; the bubble's burst.

**Flicker**: walls, bubble and wires glow steadily. Only a bolt, an arc and a surge's front flash, each once, small on the screen, and
with Reduce flashing on they fade in and out instead.

# 5. Limits it is held to

- Fight length inside the game's own bounds (`tests/bosstime.test.js`), none loosened.
- What it takes off a pilot who keeps dodging, and off one who does not, about as much a minute as the Maelstrom and the Prism take, and more in
  each phase than the one before, at sectors 5, 8 and 12.
- All of §3 wins with the stock ship. With three wingmen and you hanging back, it does not fall.
- A frame on High no dearer than the Dreadnought's, attacks and all.

# 6. The end

It holds together two and a half seconds, blasts walking round the ring, then the bubble's last light goes and it parts at its three gates: each
third with its bridge one way, the keep another.

# 7. In what order it is built

Each is green alone, and **no run meets it until the last**; the Ringfort stays till then.

1. The hull, its moving pieces, its parts and its fall, on a debug key. This spec.
2. Spears, bolts and balls.
3. Walls and the surge.
4. The bubble and its coils, the inside, the end.
5. The switch: how often it comes and what it pays, the guide, comms and sounds, the difficulty model; the Ringfort's plan, fight, sounds and
   words deleted.

# 8. More ways it attacks (29 December 2026)

*(Owner)* "Storm fort: yes to chain lightning. Bring the wall and surge ring earlier. No to closing triangle. Add another ultimate move that
it has, be creative whilst being realistic."

| Attack | At | What you see, then what lands | How to beat it |
|---|---|---|---|
| **Chain lightning** | the same as a bolt, from its second stage | Gas follows you ≈1.2 s and holds still ≈1.35 s (every ship gets off its end taking off 0.3 s after), and from its end glowing threads feel their way on, up to six times: to whoever is within 42 of its end, then to the nearest ship or rock within 135 of that one, and so on. Then lightning runs all of it: ≈14, and 4 more to each ship after | Off its end as it holds still; spread out; a rock in its way, or one 13 or more across its half nearer than the next ship, takes it into the ground |
| **Thunderhead** (its ultimate, and all of its last stage) | everyone | Its ring stops and it lets go all its gas: in 3 s a cloud is out to 840 all round, and there it hangs till the fort falls. Strikes run through the cloud between its other attacks, each laid 1.35 to 1 s before in glowing gas, coming at you from the fort's side so that you see it ahead, with forks and a second beside it: 15. Round and round it comes to the great one, out of the fort in every direction, a sheaf of its ways round you: follows you 1.1 s, holds still 1.6 s: 32 | Fly between the paths; the calm eye, within 285 of its middle, under its spear guns and its pulse; out past the edge, where its bolts still reach; or break coils: each one gone takes its turns with it, and with none the great one does 0.4 of its harm |

- *(Ruling)* The wall, the surge and all it had come from its first stage; the second adds the chain, the third the Thunderhead and darts in pairs.
- *(Owner, 29 December, on the first film)* The Thunderhead "lasts the entire last stage", the fort "still does the other attacks", the great strike "happens a few times too", and it "goes cold not for too long before it's up again".
- **One clock.** From 0.4 of its hull its rounds are these, seconds in, the first once and the other two by turns:

| Round | Strikes | Its other attacks | Great strike laid, lands | Up again |
|---|---|---|---|---|
| First, 3 s after it vents | 0, 1.6, 3.2, 4.1 | balls 0.8, dart 2.2 | 5.4, 8.1 (11.1 s into the stage) | 10.9 |
| Second | 1.3, 4.2, 5.2, 7.8, 9 | wall 0, dart 0.4, chain 2.2, two bolts 5.9, two darts 8.2 | 9.6, 12.3 | 15.1 |
| Third | 1, 5.3, 8.1, 9.4 | surge 0, balls 3.4, two bolts 6.2, two darts 8.6 | 10.4, 13.1 | 15.9 |

- *(Ruling)* What lands (strikes, bolts, the chain, the great one) lands half a second apart or more (but past 480 from its middle, where its bolts come in threes), nothing out of the cloud or a coil lands while the surge goes by, and its walls let go as the great one is laid: there is always a way out. For you in the eye, under a loaded spear gun, a strike's turn is a dart.
- **Spent**: as each great strike lands its bubble tears open, its coils go cold, the cloud thins by nearly half, and it throws nothing for 2.8 s: fire lands whole from within 480 of its middle, and less from farther, down to a quarter at 580. For the last 1.2 s its coils light again one by one, each with a note, and the bubble closes.
- While the cloud hangs, fire from outside the bubble does 0.17 of what it would, and from the eye, under the bubble, 0.65. It is never shut to you, and each time it goes cold is worth a rush in.
- With all six coils broken there is no bubble, so the cloud shades nothing. Spent, a hit never lands less than it did with the bubble up.
- One in four of its strikes is meant for a wingman; any of them hits whoever is in its way.
- *(Ruling)* The cloud hides the stars, and never a ship, a path or the fort: going dark is the Ghost's.
- *(Ruling)* Its strikes flash the cloud less than twice a second, and with Reduce flashing on they come up softly at less than half the light.
- A frame inside it on High: 7.8 ms with its wall, bolts and darts on, 7.7 as the great one comes, 9.8 as its surge goes out under it, 6.2 the fight without it (Low 2.3, 2.3, 2.5, 1.7).

# Pictures

- `docs/mockups/storm-fort/walls-and-how-often.jpg`: where a wall comes from, and a round's beat.
- `docs/mockups/storm-fort/whole-fight.jpg`: every attack, the inside, the end.
- `docs/mockups/storm-fort/hull.jpg`: the hull in the game (PR 1).

# Built

**1. The hull** (`storm-fort`). `src/gen/warships/stormfort.js` draws it and says where the sim's parts, solids and pieces are;
`ringwork.js` has the bent plates and frames it is made of. The sim's side: role `stormfort`, parts `stormcoil` and `speargun`,
`src/sim/stormfortfight.js` (it only holds its ground and turns); a warship may now break along any lines (`breaks[].out`, `falls`), not only across its length.
Weight 0 in `BOSS_DRAW`: Tab+T brings it in. 87,000 triangles in the two draws a warship takes; a frame of it costs less than the
Dreadnought's on High (6.3 ms against 6.6, whole; 6.5 against 6.9, every wound burning).
*(Ruling)* 450 across rather than the pictures' 420, counting the bastions' points.

**2. Spears, bolts and balls** (`storm-fort-attacks`). `src/sim/stormfortfight.js` keeps the round and moves what is in the air, `world.js` lends it the
world (`stormIo`), `src/render/stormlight.js` draws it: one draw, whose buffers are made once. A rock in the way stops a dart and a bolt.
The balls are missiles, so flares, decoys and any gun work on them; they are marked at the screen's edge, but the MISSILE words and tone
leave them out. There is no Reduce flashing setting in the game yet: the browser's "reduce motion" stands for it.
A frame with two bolts striking, two on their way, two darts in you and four balls: 6.3 ms on High, the Dreadnought's 6.4.

**3. Walls and the surge** (`storm-fort-walls`). `src/sim/stormwall.js` has a wall's rules: where it is laid, the way each rod flies, its current,
what crosses it. A rod is a ship (`stormrod`) any weapon breaks; it pays nothing. `src/render/stormwalls.js` draws both: their light is in the one draw, and
a rod is three more, only while it is out of its cradle.
The last phase's bolts were too much for one who never dodges and nothing to one who does. *(Ruling)* So it grows in what a dodger feels: darts fly
faster, gas holds still for less, and the last phase sends its darts in pairs, in place of most of its second bolts.
Hull and shield together lost a minute, phase by phase (`tests/tools/stormfight.mjs`, from 12 starts for the ace, 6 for the strafer):

| | Sector 5 | Sector 8 | Sector 12 |
|---|---|---|---|
| One who always dodges (ace) | 89, 144, 168 | 71, 125, 164 | 80, 131, 204 |
| One who never does (strafer) | 468, 658, 748 | 521, 732, 833 | 581, 817, 929 |
| The Prism's last phase, never dodging | 685 | 763 | 851 |

The ace's hull hardly falls (0 to 27 a minute): its shield mends between hits, as against the Maelstrom's and the Prism's first two phases.
A frame of it on High: 6.7 ms with a wall live across the view, 7.6 with the surge's front at the camera, 5.9 of the empty stage.

**4. The bubble, its coils, the inside and the end** (`storm-fort-inside`). `stormfortfight.js` has the bubble's share (`bubbleTakes`), the arcs and the
pulse; `world.js` asks it what part of a hit lands. The bar says ARMORED only while your own fire is weakened. `src/render/stormbubble.js` draws the
bubble: it ripples where your fire comes through, thins and gutters with each coil lost, and tears with the last, or as the fort falls. A great coil's hit box now
goes down into the deck: a ship flown into the corner under one was held there and crashed again every step.
*(Ruling)* Hull 2,000 and `knee` 0.035 (it was 1,700 and 0.04): fully upgraded ships take 34 to 55 s at sectors 4 and 12, inside the game's 30 to 60; the stock
ship 97 s at sector 4, of 150.

Each way flown to its end by a pilot who sees two of every three attacks in time (`tests/tools/stormfight.mjs --ways`, six fights each; seconds, or hull left after 400):

| | Stock, sector 4 | Half upgraded, sector 8 | Fully upgraded, sector 12 |
|---|---|---|---|
| Coils first | 177 to 222 | 109 to 131 | 81 to 112 |
| Outside, never a coil | 368 to over 400 | 192 to 234 | 143 to 190 |
| Under the bubble, over the ring | 179 to 249 | 108 to 175 | 94 to 130 |
| In the lane | 159 to 325 | 126 to 239 | 98 to 195 |
| Shooting from far off | 12 to 24% left | 211 to 281 | 147 to 210 |

Inside is quicker and costs more. In the lane the stock ship would have fallen in two fights of six, and in no other way in any. With three wingmen and you hanging back or far off (`tests/tools/bossquarry.mjs`),
it never fell in four minutes at sectors 5, 8 and 12, with 94 to 96% of its hull left.
What it takes off a pilot outside, a minute by phase, at sector 8: 67, 148, 192 dodging, 511, 732, 851 never dodging.
A frame on High: 6.8 ms from the lane with an arc and the pulse, 6.6 in the fight, the Dreadnought's 6.7, the empty stage's 6.0.

**5. The switch** (`storm-fort-switch`). A run meets it from sector 4 at the Ringfort's weight, 2, and it pays the Ringfort's pay; the Ringfort's plan, fight,
drawing, sounds and words are gone. `src/audio/storm.js` has its sounds, `stormear.js` what is heard when: a hiss while gas is laid and a crack as lightning runs down
it; a gun's rising ticks, then the dart's thump and the wire paying out, its thud into you, a zap at each shock, a twang as the wire snaps; the balls' pop, and a
crackle that comes faster as one nears; the rods' four kicks and their brakes, the current running out along the wall, its hum when you are near; the ring's rising
whine and the surge's boom; the furnace's swell and the pulse; a coil's groan as it falls and the bubble tearing. The guide has a page for it.
*(Ruling)* Outside with a stock ship took too long, and far off it did not fall at all. So the bubble lets 72% through (it was 45%), falling to 65% of that by 640 out, and the hull is
1,800 with `knee` 0.043 and `free` 0.004, a great coil 160. A fully upgraded ship takes 30 to 42 s at sectors 4 and 12; the stock ship 76 s of 150. The game also
asks that the slowest of ten full loadouts takes at least 1.2 times the quickest: 1.30, 1.33 and 1.21 at sectors 4, 8 and 12, and the same on three seeds.
The last blasts are smaller (`falls.large` 10): at worst 13% of the screen is white for one flash from 300 off, 10% over the ring, 13% in the lane.

Mean seconds by the pilot of 4's table, over 16, 6 and 6 fights:

| | Stock, sector 4 | Half upgraded, sector 8 | Fully upgraded, sector 12 |
|---|---|---|---|
| Coils first | 213 (173 to 243) | 119 | 94 |
| Outside, never a coil | 278 (222 to 357) | 168 | 113 |
| Under the bubble, over the ring | 193 (145 to 234) | 130 | 102 |
| In the lane | 242 (160 to 363) | 168 | 130 |
| Shooting from far off | 318 (239 to 361) | 182 | 119 |

The hull was refilled so that each fight had an end; the stock ship would have fallen in 1, 7, 2, 12 and none of the 16. With three wingmen and you hanging back or
far off, over three seeds at each of sectors 5, 8 and 12 it never fell in four minutes, with 72% (back) and 78% (far) of its hull left on average, and you would
have died in 7 and 9 of 9. What it takes off a pilot outside, a minute by phase: always dodging 73, 131, 178 at sector 5, 71, 149, 201 at 8, 112, 152, 215 at 12; never dodging
459, 657, 765, then 511, 732, 851, then 571, 816, 950.
A frame on High: 6.1 ms from the lane with an arc and the pulse, 6.2 in the fight, 6.3 with a wall across the view, the Dreadnought's 6.0, the empty stage's 5.7.

## Built (§8, `storm-more`)

The table above, built: `src/sim/stormchain.js`, `src/sim/stormcloud.js`, the rounds in `stormfortfight.js`, their look in `render/stormlight.js` and
`render/stormcloud.js`, the bar's phases (`CHAIN LIGHTNING`, `THUNDERHEAD`), the comms, the guide's page and sounds. The film: `npm run film -- storm-fort-more <out> --sound`.

- *(Ruling)* The hull, the bubble's share far off and its hardening were tuned so that the fight keeps inside the bands of §5 with these attacks in it, and whoever keeps past its range gets three bolts in a row.
- *(Ruling)* The test pilots answer the attacks (`tests/stormhands.js`): between the cloud's ways, off a chain's end, over or under the surge, shooting on until its front is 1.5 s off; the one outside fires while the fort is spent.
- *(Ruling)* Its last stage on the owner's word of 29 December: one round after another under the cloud, all in `ROUNDS`, the strikes, the great one, `spent` and `wakes` turns of it like any other. A wingman's turn and yours come at the same moment there, so that the clock never slips.
- *(Ruling)* A strike's ways lean in at the fort (`STRIKE.leans`): square to the way out they lay beside and behind whoever faced it, and were not seen.
- *(Ruling)* Its hull was 1450 (1800 before), its knee 0.037: the last stage takes the time its first two gave up. Those it reached for so were moved a little: the second stage's surge comes early, and the first's last bolts later. (Since changed: the next part.)
- Sector 12, the survey's pilot with its own hull over 3 seeds. Never dodging, 60% of hits landing: fully upgraded 41 to 51 s, half 61, stock 89. Getting out of three attacks in four: fully upgraded 52 to 76 s, most in the sixties, half 115, stock 197, all won 3 of 3. Its last stage lasts some 20 to 35 s of that fully upgraded (one or two great strikes, now and then three), 45 half upgraded (three), 90 stock (five or six).
- Three wingmen, sectors 5, 8 and 12, four minutes: with you hanging back or far off it never fell (73% to 84% of its hull left).
- Far off against closer outside, fully upgraded, rail, sector 12, nine seeds: 146 s against 144. §3's wish that far off be the slower is still only just true. A stock ship at sector 4: 328 s far off, 240 closer outside.

## Built (longer, `boss-touch`)

The owner, 29 December 2026: "Storm fort yes to 80s." Its own band in `tests/bosstime.test.js` is 30 to 80 s; no other limit moved.

- *(Ruling)* Its hull is 1400 and its knee 0.018 (1450 and 0.037): heavy fire is held back longer, and a stock ship's hardly at all, which leaves it inside its five minutes. A larger hull would not.
- *(Ruling)* Its second stage begins at 0.7 of its hull and its last at 0.4 (two thirds and a third), so that most of the added time is under its cloud.
- *(Ruling)* The first round under the cloud lays its great strike at 5.4 s (5.9) and the second at 9.6 (10.9), every other attack kept: so every fully upgraded ship meets it twice at least, at sectors 4, 8 and 12
  (`tests/stormways.test.js`); before, most met it once. The quickest, the ricochet at sector 4, falls a quarter of a second after its second.
- *(Ruling)* From the eye of the cloud fire does 0.65 of what it would (0.55): the lane, the slowest way, would otherwise have been slower still.

| The survey's pilot, never dodging, sector 12 | Before | Now |
|---|---|---|
| Ten full loadouts | 34 to 57 s | 57 to 68 s (51 to 64 at sector 4, 52 to 66 at 8) |
| Its first stage, its second, its last (rail) | 7, 13, 23 s | 11, 20, 27 s |
| Great strikes in it | one, two for one loadout | two |
| Poorest over best at sectors 4, 8, 12 | 1.27, 1.19, 1.67 | 1.24, 1.27, 1.21 |
| Stock ship at sector 4, of 150 | 76 s | 98 s |

- 80 is not reached by a pilot who never dodges: the stock ship's five minutes from outside is what stops it. One who gets out of three attacks in four takes 59 to 111 s fully upgraded at sector 12 (52 to 76 before), half upgraded 128 to 150,
  and wins every one; a ship with no upgrade at all there needs 200 s to over 240.
- The stock ship at sector 4 by the ways of §3, nine fights each: coils first 205 s, outside 277 (of 300), over the ring 171, far off some 370 (of 400; one of the nine a little over), in the lane 273 to over 400 (226 to over 400 before).
- What it takes off a pilot a minute is as it was in its first two stages, and 4 to 5% more in its last for one who never dodges (833, 927 and 1035 at sectors 5, 8 and 12; 797, 887 and 990 before): the great strike comes oftener.
- Of that the hull, as `tests/organfight.test.js` flies it at sector 8: 701 a minute in its last stage (636 before), more than the Organ's last takes (689). *(Owner, 29 December)* "Storm fort can hit too hard.": it may, so
  it stays, and that test holds the Organ over the Fort in the first two stages only.
- Three wingmen, sectors 5, 8 and 12, four minutes: with you hanging back or far off it never fell (78% to 83% of its hull left).
