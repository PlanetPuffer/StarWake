# The rogues' cruiser: the sheath

**Status:** a design, built in part. Its look was picked by the owner on 30 December 2026 (H, `docs/mockups/rogue-cruiser/seen.jpg`): "Yes exactly as pictured". Its model is built (section 14), its flying is in the game (`src/sim/roguecruiserflight.js`; the clip is `npm run film -- rogue-cruiser <out> --sound --mb 12`), and so are all its weapons (sections 16 and 17); all of it behind a debug key. Not built: how it comes, its strength, and leaving and coming back by section 8 (section 12). *(Owner)* marks the owner's words; *(Proposal)* is ours and open. Numbers of harm and hull are first guesses, to be measured.

**In short.** The rogues have one big ship. Open, it glides round you like a satellite, prow on you, pushed by jets from its three fins, and fires what it stole from three navies. Shut, it is a red blade as fast as you. It joins fights that are not its own, runs when it is hurt, and comes back later with the scars you gave it.

## 1. What was asked

- "something like a pirate ship, but for space". Never a ship of the sea.
- "I just don't want another warship that we've seen a million times."
- "Can we try combining the blade with the chase?" It runs you down, as fast as you.
- "Once it deploys its fins, it can glide around facing us? Like a satellite? And when it wants to move fast it closes the fins and launches forward? When it moves side to side facing us, the fins have fire coming out as an adjustment (like the jet streams we have coming out of our ship as a balance)."
- "Make the fins on the outside do something?" They are how it moves.
- "For the video, include how it attacks. We want it to include all the different kinds of attacks we can see from all the navies."
- "Arrive with the rest of the rogues. Or stay on the edges."
- "Just make sure it's more refined when you implement it I.e aligning the jet or ensuring the shots don't cross its own nose."
- "On the nose, adapt it a bit so it can shoot out the lightning (like from the storm fort) where when it connects it shocks the user (i think it was damage on connect, and bleed damage for a bit?)"
- "As later stages come, make it use the attacks more frequently and even together. On last stage it only does combod attacks."
- It gets away hurt and comes back later with scars. No ram, no stealing, nothing cheesy.

## 2. The ship

- 360 long, 114 by 106 shut; 264 by 205 with its fins out. The Vigil and the Bombard are its size. You are about 12.
- **The skin:** a hollow red sheath over the front half. It slides back 108 along the hull and slams against the engines.
- **The neck:** what the skin leaves bare. Six stolen guns stand round it, two of each navy. No armour.
- **The fins:** three, in a Y, one arm down. They are the skin's rear edge, folded out. The Y stays upright. It never spins: it leans about 11 degrees into a slide, and never past 35 while it is whole.
- **The engines:** three, each off another ship. Bare behind, always.
- **The point:** steel, at the end of the neck. It parts into four short prongs for the lightning (section 4, 10).
- **The jets are true.** *(Owner: "aligning the jet")* Each fin has a real mouth in its end. Its jet leaves the middle of the mouth, straight along the fin, no wider than the mouth, at every angle the fin folds or leans. Seen end on it is no white blot: it is no brighter than your own ship's jets.
- **No shot crosses its own nose.** *(Owner)* Open, the point draws in and the guns run out past its thick part, so from each muzzle the straight line to a target clears every part of its own hull by more than half the shot's width. That holds for a target anywhere within 8 degrees of its nose, from 60 to 900 off: as it glides its nose is held nearer than that 95 times in the hundred. Past that a gun says it is not clear (`clear` in `src/gen/roguecruiserplan.js`) and waits. **No gun ever fires without asking.**

## 3. How it flies

Two states. You can tell them apart from far off.

| | Open, it glides | Shut, it runs |
|---|---|---|
| Speed | slides at 38 to 66 | 150, your boost; 122 once under 40% of its hull; as it leaves, 150 down to 90 |
| Where | about 430 from you; when it shuts is below | straight ahead, going by you: laid to pass with its middle 200 wide of yours, 400 with a fin gone (it is 57 to its side) |
| Turning | nose 0.45 a second (rad), on you | 0.2 a second: hardly; up to 0.62 to give way, 0.95 in a charge |
| Pushed by | one fin's jet 32 a second squared; engines at most 12, 45 with a fin gone | engines 95 a second squared |
| For how long | at least 6 s; 11 to 18 s of its own accord while whole | at most 5.5 s, a charge 8 |
| Guns | all | none but the charge |
| Soft | the neck | the engines, from behind |

- **A slide.** A fin glows for 0.55 s, then its jet fires along the fin and pushes the ship the other way. Two fins together push any way between them, so three can push any way across. It fires to start a slide, coasts, and fires to stop it. A watchful pilot reads the lit fin: it will go the other way.
- **Never a ring.** It takes a new way every 3 to 6 s, up and down as well as across, and turns back before it is over or under you.
- **What holds it round you** is its main engines, low: they point at you, as weight does for a satellite.
- **It shuts** in 1.1 s, comes round to where it will go, waits a beat of 0.35 to 0.85 s till its nose is there, and launches. It opens in 2.2 s, never taking more than 4.6: the fins lean ahead and burn hard to brake, its prow swings on to you, and it glides again.
- **When it shuts.** Not before it has glided 6 s. It owes a glide as long as it was about its run (1.1 s for each second it was not gliding). From 6 s, farther off than 900 it goes; once the time owed is glided, so it does past 720, or if you are within 235 (now, or in 2.3 s as you close), or if you are more than 70 degrees off its nose. Else after its own 11 to 18 s: less with fins gone, never under 6 or what it owes. Two things cut a glide short of 6 s: leaving, and a charge asked for while you are within 720, which launches at once (its attacks ask only once a glide has lasted 6 s and what it owes). In the last stage, with nothing it can begin once it has glided 6 s, it owes no more: it charges, or else its glide is over.
- **With fins gone** it has fewer ways to push. It lays its runs 400 wide, its engines stop it as it opens, its nose comes to you by 3.6 s, and it rolls the fins it has to where it needs them. With none left it turns aside from one it would soon meet and lets its engines push it by. Known and accepted: then one who flies straight at it is touched.
- **The slugs are gone.** *(Ruling)* The fins threw glowing slugs in sheet 4. A fin that both pushes and shoots says two things with one light. The jets hurt nobody.
- **The charge's line is fixed as it launches**, to where you will be, going as you are, when what its beams meet at gets there. Its beams run along that line and it is never moved. The ship bears off it to give way: to you as it reaches you, or to a great body.
- **How near a charge passes,** its hull from you, at the least, over 100 seeds: 87 if you stay still, 88 if you fly straight, 91 if you weave, 16 if you come at it, 67 if you circle. Its tests hold 60 still or straight and 35 weaving or coming at it, on 22 seeds: one who comes at it falls under that on a few of the 100. Its beams hit one who flies straight on 9 times in 10, and one who breaks aside as their line is seen once in 52. On the boost you can still fly into it: an ordinary knock, as with any great ship.
- **It leaves** below 15% of the hull it has at that meeting (section 8): it shuts, flies off, and is gone once it is 2,600 from you and yours and has been out of your sight for 2 s. With two of its engines off it cannot leave; if they go on its way out it stays, and owes no glide for the time it spent going.
- **How well it leaves is how fresh it is.** Fresh, it goes at 150 and its plates let its hull take 0.4 of each hit. Worn, it goes at 90 and they take nothing off. It wears from 75 s of being under fire to 130 s, and only then: for 8 s after each hit by you or your side. The times go by the hull it came with (0.7, 1 or 1.5 of them, section 8), so a longer fight against a bigger one wears it no more. For as long as the last hit was of the kind its plates are against, time counts at the 0.75 they let through: it wears by the fire it has truly taken. Keep away from it and it stays as it was. You see it: its engines smoke one by one, and one flame stutters.
- **The great gun's kick** throws it back at 34. The fins lean aft and catch it: for a second and a half no fin is free, and it cannot slide.

## 4. What it fires

Each keeps its old owner's colour and shape. Each has its own warning and its own way out. No shot is wider than its muzzle. Lines and lanes are laid before anything comes down them: from then on a line stays on the one point it was laid on, wherever you go, and turns about that point as the ship slides. That is what "laid" means of a line below.

| | From | Warning | What comes | The way out | Harm before the sector's scale |
|---|---|---|---|---|---|
| 1 | Compact: the burning light, two lamps | a thin blue line from each side of the neck follows you 1.2 s, then stays laid 1.05 s | both burn for 0.55 s; the lines cross where you will be if you fly on as you do | change your way once they are laid | 6 a lamp |
| 2 | Compact: a lamp on your missiles | a thin line to the missile, 0.4 s | burns that one | send two: it burns one every 3 s, both lamps together, and a lamp on a missile is not on you | none |
| 3 | Hegemony: the great shot | an amber lane from the muzzle follows 1.9 s, stays laid 0.9 s | one shell the length of the lane | leave the lane | 45 |
| 4 | Hegemony: the volley | four lanes laid at once, still from the first, 1.5 s | a shell down each, 0.17 s apart | change your way once they are laid | 22 a shell |
| 5 | Hegemony: two great rockets | both muzzles glow 0.7 s | slow, turning after you, 92 | shoot them: 20 hull each; or outrun them | 24 each; 22 with another attack |
| 6 | Bloom: the thorns | a green row fills from the gun out, 1.25 s: it shows the plane | nine in one flat row that closes on you, 1.75 s in flight | out of the row's plane once it shows | 8 a thorn; 5 with another attack, 3 in H |
| 7 | Bloom: acid spit | none of its own | a stream of small blobs at whoever is near | break across it once it lights: it leads whoever was crossing it already | 1 a blob, 20 a second; 0.35 a blob with another attack |
| 8 | Bloom: the charge | two peaks light as the skin shuts, 2.35 s | two beams meet 360 ahead of it; it comes behind them | break aside once; it hardly turns | 12 each 0.7 s in the beams |
| 9 | All three navies at once | the warnings of 1, 4 and 6, begun within half a second | the lines hold the middle, the lanes shut one side, the thorns come flat | up or down, or the side with no lanes | as above |
| 10 | Its own: the nose's lightning | the point parts into its prongs and sparks run between them, 0.6 s; a thin crackling thread feels its way to you, 1.4 s, then stays laid 1.1 s, always | the lightning runs down the thread | off the thread once it is laid | 14 as it connects, 4 with another attack; then a shock of 2 every half second for 3 s |

- **It means to hit.** *(Owner)* Every one of them is led to where you will be if you fly on as you do, along the turn you are in (`src/sim/foretell.js`): to hold one steady turn is no way out, no more than to fly straight on. What a warning shows is fixed from then on, and nothing already fired bends after you but a rocket.
- **To change what you do once the warning shows is the way out, and there are always two.** For a stock ship whose pilot begins 0.45 s after the first warning that lies still, at least nine times in twelve: **break aside on the boost** (away from it, or the other way than you turned) and **break up on the boost** each clear any one of its attacks and all of those together but D, which is cleared by breaking aside or by turning back on round on the boost. The lines, the volley and the thorns are mostly cleared by a climb without the boost too. `tests/roguecruiseranswers.test.js` flies each attack alone and `tests/roguecruisertogether.test.js` those together, 48 battles a way of flying for each answer. For breaking aside from the lightning and the spit the two ways of flying are counted apart as well *(Ruling)*: at least 85 in 100 clear from flying straight and 60 from a held turn, the pooled nine in twelve as for the others. Over 288 seeds it is 94 and 72: the spit aims along your turn, and both stand, for the fight is meant to be hard.
- **The charge is no ram.** It comes straight at you till 360 off (sooner if you come at it), then bears off. Its beams burn from 0.9 s after it launches, and are over once its peaks cannot swing to their meeting point: more than 23 degrees off its nose. What its beams meet at reaches you if you stay. Its hull must go by at least 60 wide of you, and does no more harm than any hull you fly into.
- **The volley's four lanes come from two guns,** two lanes each, their shells by turns. A gun looks down one lane at a time: it swings from its first to its second between its own two shots, 0.34 s, and each lane is laid from where the muzzle will stand as it fires down it. Each lane is asked for by itself (`clear`), and one that is not clear is not laid. The barrels swing so in the game.
- **2 never makes missiles useless.** One missile every 3 s, whichever lamp takes it, and only one fired at it. Shoot both lamps off and it is over.
- **The lightning** is the Storm Fort's: its colours (pale blue, white at the heart), its sound. The shock is plainly seen on your ship, small sparks over its hull, and heard, for as long as it bites. A second hit starts the three seconds again; two never add up. It is no wider than the gap between the prongs. The point is a part of its own: shot to pieces, the lightning is over.
- **Three stages, by the hull it has left or by how long it has fought,** whichever is further on. *(Owner, by hull; by time too since he played it: "I didn't feel pressured whatsoever")* Each goes over to the next at the end of the attack it is in. It has fought since it first opened, all the while that whom it flies round is within 900: its run in counts for nothing, nor does time it is farther away.

| Hull left | Or fought | What it does | From the end of one to the next warning |
|---|---|---|---|
| All to 70% | till 15 s | one attack at a time (only a fresh one: section 8) | 3.5 s |
| 70 to 40% | 15 to 40 s | oftener, and every second time two together, from the list below | about 3 s |
| Under 40% | from 40 s | **only combined attacks**, never one alone | 2.5 to 3 s |

By its hull alone: when it leaves (15%), how fast it runs, and how it looks. What it opens in when it comes back is section 8's.

- **It presses whoever it does not hurt.** If its last two attacks at you did you no harm, the next comes 2.5 s after the second, and it is neither of those two while it has another to begin.
- **A part shot off takes half its share of the hull with it** (its plan's share; it took all of it), so that to disarm it is not to kill it.

Measured in real fights when its stages went by hull alone and the first rested 5 s, from an attack's end to the next warning: about 7 s in the first stage, then about 6, as some of the time it has nothing it may begin. It begins 5 to 6 attacks a minute in the first stage and 6 to 7 after, so start to start is about 10 s, then about 9, an attack itself taking some 3 to 4 s of it.

- The spit (7) is one of its attacks in turn, like the others. Nothing runs under its rests.
- **The last stage with nothing left to combine** uses whatever it has left, one at a time, every 2.5 s.
- **The combined attacks.** The two or three of each have ways out that go together: one move answers them all, and there are two such moves at least.

| | Together | How they lie | Ways out |
|---|---|---|---|
| A | the lightning and the volley (10, 4) | the four lanes in one flat fan, two on each side of the thread, which lies on you | up or down |
| B | the lamps and the thorns (1, 6) | both lines on you, the row flat across them | up or aside, on the boost |
| C | the charge and the lightning (8, 10) | the thread is laid before it launches, across one side of you, the side you are drifting to | up, or aside, on the boost |
| D | the rockets and the spit (5, 7) | the rockets come from either side, the spit down the middle | break aside on the boost, or turn back on round; and shoot them as you go |
| E | the volley and the thorns (4, 6) | the row in the same plane as the lanes' fan | up or down |
| F | the lightning and the spit (10, 7) | the thread on you, the spit starts as the lightning runs | break aside or up on the boost |
| G | the great shot and the lamps (3, 1) | lane and lines lie the one along the other, all on you | leave the lane, any way |
| H | all three navies (1, 4, 6): number 9 | the lines hold the middle, the lanes shut one side, the row lies flat | up or down, or the side with no lanes |

- **None twice running,** and the next one by seed from those it still can. What a sector has not brought yet, or a lost gun took away, leaves those that remain. With fewer than two left it pairs any two attacks it still has whose ways out do not shut each other, under the same rules; with no such pair it uses what it has one at a time, every 2.5 s; with none it only flies, and its hull is all it has.
- **The warnings of a combined one end together** or up to 0.4 s apart, never sooner than they would alone. In C the thread has been laid before it launches; the point shuts at once and leaves the thread lying where it was, from where the point stood, and the lightning runs down that as the beams light. Parted, the prongs would stand in the beams' way (`peakClear`).
- **What it begins it ends.** A gun whose mark goes where it cannot fire, past its swing or behind another part of the ship, stays as it last lay on the ship, and follows again when it can. Only the gun shot off, its mark dead or the fins shutting ends an attack as it follows; the lightning is broken off by distance too. A line that is laid ends if the ship turns so far that its own hull is in the way. Either half of two that is over leaves the other to go on. The thorns are thrown with a shorter lead where the full one is not clear.
- **It stays open till an attack is fired out.** Only a charge shuts it in the middle of one, or its hull: at 15 % it drops what it has not fired (section 8). Its time up, it fires out what it has begun: some 6 s at most, 8 with its rockets to come; rockets already out do not hold it.
- **How much lands.** *(Owner: accepted.)* Sector 9 at its own harm, 24 battles of 100 s in each stage, you whole at every attack and it held in that stage:

| You | % that land, stage 1 / 2 / 3 | Harm a minute |
|---|---|---|
| fly straight | 75 / 88 / 89 | 129 / 204 / 186 |
| circle steadily | 79 / 85 / 91 | 122 / 195 / 186 |
| weave | 40 / 53 / 67 | 59 / 97 / 93 |
| dodge, an average hand | 26 / 28 / 40 | 45 / 46 / 55 |
| dodge, a good hand | 18 / 21 / 28 | 41 / 24 / 22 |

  The most one attack takes of a whole ship, alone or with others, is a third *(Ruling)*, at the harm of the sectors it comes to (1.3 from sector 6 on), off whoever does nothing about it, in the ship a weak hand has by then: 31 % at the most in 800 battles with nothing of it lost, 32 in 1,600 with guns of it off (then it pairs attacks it was not given, the lightning with the rockets or the great shot). So the rockets, the thorns, the spit and the lightning do less when begun with another attack (the table above), and stay so if that other never fires. What set them: a thorn of 6 gave 33.6 % with the volley, a rocket of 24 gave 33.8 with the spit, and lightning of 7 gave 33.5 with the great shot. `tests/roguecruisertogether.test.js` holds it.
- **It begins nothing it cannot end:** none with less left of the glide than it takes. With two due and no two that can be begun it does one alone, but never in the last stage. A squadmate it has drawn and has nothing to begin at is let go for whoever it can reach.
- **By sector.** Its first comes at sector 7 with 1, 2, 4, 6, 7, 8 and 10, so with A, B, C, E and F. The great shot and the rockets join from sector 9 (D and G), the three at once (H) from 11.
- **Never more than two at once** but in H, and never two whose ways out shut each other. A run is a rest too: it fires nothing shut but the charge, and it charges one run in three. In the last stage a charge comes with the lightning (C) while its point is on, the one time anything else comes as it runs: a thread it laid while still open.
- **A gun off takes its attacks with it.** One lamp off: one line. Both Hegemony guns off: no 3, 4 or 5. Both Bloom guns off: no 6 or 7. The peaks are parts of their own: one off, one beam and no meeting point. H needs one gun of each navy; A, C and F need the point.
- **What fits less well** *(Proposal)*. The great rockets come out of a stolen gun's two barrels here: nothing on the ship is a rocket rail, and one would be a seventh thing on the neck. They are no wider than the barrel, so they are smaller than the Hegemony's own. The thorns leave one gun and spread before they close, where the Crescent throws them from a whole horn: the row reads, though later than hers.

## 5. How you beat it

- **Shoot the neck** while it is open: hits there count one and a half times. Its prow is on you, so from ahead the steel point hides most of it. It is open to you side on as it swings round after each run, some 2 to 3 s; whenever it is on somebody else; and if you go round it on the boost inside 300, where it cannot turn as fast as you go by.
- **Shoot a fin off** and that push is gone. It cannot start one way, or cannot stop. It leans over, up to 52 degrees, to bring another fin round. It glides two thirds as long. Two gone, a third as long: it must run oftener.
- **Shoot a gun off:** section 4.
- **Shut,** its skin takes 0.6 of each hit. Its engines are bare behind, one and a half times. As it leaves it must go by you: its nose is on you and it hardly turns.
- **Get close.** It cannot back away. Under 235 it must shut and go.
- **Any order.** Fins, guns, neck or engines first, or nothing but the hull: each wins, none is needed.

| You bring | What it is good for here |
|---|---|
| Pulse, carbine, cannon | the neck as it slides; a fin at rest |
| Beam, lance, rail | the engines as it runs away in a straight line |
| Missiles | two at a time; or while its lamps are on you |
| Flak and bursts | both rockets; three guns at once when you are close |
| Mines | dropped as it shuts: it runs in a straight line |
| A slow ship | stay in the middle and let it circle; its shots are aimed at where you will be if you fly straight on, and are laid before they burn |
| A weak hand | it rests between attacks, 5 s at first and never under 2.5 s from the end of one at you to the next at you, whatever it did to a squadmate between; every line is laid before it burns; one move answers every combined one |

## 6. Who it fights

- **Everyone.** It is the third side. It shoots at both navies and at the Bloom, and they shoot at it.
- **One target at a time**, by the bosses' shared rule (`src/sim/bossquarry.js`): whoever hurts it, or whoever is near, you a little oftener. A quarter of its great attacks go for a squadmate. The line, the lane or the row shows who is meant.
- **The spit** goes for whoever is nearest.
- **Sitting out does not pay.** Far off and doing nothing, you are the one it runs to: it closes on whoever has not been shot at for longest.
- **Its own rogues** never stand in its lanes: they leave them as they light.

## 7. How it comes

Only when rogues join a fight as the third side: the **rogue raid** (`src/sim/run.js`, `RAID_FROM`), which jumps in at the end of a sector's middle wave. Never in a fleet battle, an attack on a planet or on Cairn, and not in rogue space, whose boss is the prison barge.

- **From sector 7** *(Proposal)*. A raid there is led by it three times in five, and one in two in open space, where the other half are a Reaver's. It takes the place of most of the raid's ships, as a Reaver does. A sector has a Reaver or it, never both.
- **Half and half by seed** *(Owner: "Arrive with the rest of the rogues. Or stay on the edges")*:
  - **With the raid.** It comes in shut, at a run, from where they jump in, and opens near the fight.
  - **On the edge.** It is there from the start of the sector: shut, dark, engines cold, far out, behind what there is to be behind. It wakes when both sides are worn, then goes for the weakest big ship of either side. You can find it early. Within 500 of it, or with a hit on it, it wakes, and its first run is slower by a third.
- It is loaded with the sector, so nothing is seen to appear. A dark one is drawn whole at any distance.
- **How often:** 33 of 100 runs that get to sector 12 (`tests/tools/cruiserruns.mjs`, 1,200 runs for each of the four: 27 for a Compact or Hegemony pilot, 46 for a Bloom one, 32 for one of no side). With one raid in four, and one in three in open space, it was 12.8. At most once a run, but for its coming back after it has got away (section 8).
- Its coming is a line in the comms. Nothing of it is in the middle of the screen.

## 8. Running away, and coming back

*(Owner, 31 December 2026)* "Let's do: bolt on, cage, skips opening stage, and still runs when below 15%. And yes I like the part on how I'd know."

- **It runs below 15% of its hull, every time,** at 150% too: it drops what it has not fired yet, whatever it is *(Ruling)*, shuts, and leaves; what its lamps burn or is in the air goes on. Caught on a run, its charge is over as it turns away, and its beams with it. It goes 150 fast if it is fresh and 90 if it is worn (section 3). It is gone when it is 2,600 from you and yours and has been out of your sight for 2 s, by a warp out you can see if you followed. It has got away as soon as it is 2,600 from you as it leaves, watched or not: from then on it no longer holds its wave, and the sector cleared counts an escape.
- **To stop it:** finish what is left. Its engines are bare and it flies straight. Two of three engines off, it cannot leave: it opens and fights to the end.
- **If it leaves,** its parts that you broke are paid, its hull is not.
- **It is kept between runs.** Only escapes count, not fights you lost. A kill clears it all, and the next one starts new.
- **Its hull at its meetings:**

| Escapes so far | None | One | Two | Three or more |
|---|---|---|---|---|
| Hull | 100% | 70% | 100% | 150% |
| Destroyed by an average hand, its weapon unchanged (section 18) | 46% | 60% | 23% | 5% |

- **It comes back whole.** *(Ruling)* What you shot off has been bolted on again, rough and unlike the rest, because its last stage needs all its guns. Its scars stay.
- **When:** *(Ruling)* with a raid that would have one anyway, in the same run or a later one, never sooner than two sectors on.
- **It holds no grudge.** *(Ruling)* It does not go for you first.
- **The 15% it runs below** is of the hull it has at that meeting. *(Ruling)*
- **When it comes back:**
  - plates are bolted on against the weapon that hurt it most: a quarter less from that one;
  - cages stand round its engines: they stand 1.4 times as much *(Ruling)*;
  - it skips the opening stage, every time: it begins in its second;
  - at 150% it makes combined attacks only, from the start: it is in its last stage all through, rests and all *(Ruling)*.
- **The plates are against a kind of weapon** (energy, kinetic, explosive, acid), on its hull and its parts alike. *(Ruling)* The kind that did it the most harm at its last meeting: yours, or your squadmates' if you did it none. If none of you did, the old plates stay.
- **A caged engine still takes less fire to shoot off than its share of the hull** (1.4 against the one and a half an engine takes of a hit). *(Ruling)* It takes half that share of the hull with it, as every part does (section 4): it is worth it for what it slows, not for the hull.
- **When an escape counts:** *(Ruling)* once the sector it got away in is cleared with you alive. Lost, left or died in, all is as it was. Destroyed, it is forgotten at once, however the sector ends, and does not come again in that run.
- **It is kept** in the save as `sheath` (`escapes`, 0 to 3, and `plated`). A save from before it, or a spoiled one, reads as never met. Starting over keeps it: it was not bought.
- **Back, it never lies asleep on the edge:** it comes with the raid. *(Ruling)*
- **How you know:** a stripe on its fin for each escape, its scars, a line in the comms, a bounty that grows.
- **Not:** it does not learn which way you dodge.

## 9. Pay and sounds

- **Pay** *(Proposal)*: 600 in all, a navy's cruiser's, all of it in its parts (section 18): the ship itself has no points. The rogues' bounty on top for the ship itself, once: 240 for a fresh one, and half as much again for each escape, so 360, 480 and 600. Its parts pay the same at every meeting.
- **Sounds:** all from the library. A fin's jet: a short hard puff. The skin home: a clang (`cageShuts`). The launch: `jetLeap`. Each attack: its old owner's own sound, so you know it with your eyes elsewhere.

## 10. What holds it fair

Measured with `tests/tools/roguecruiserfight.mjs`, a navy's cruiser in the same fights with `--rival hegemony`.

| | Weak | Average | Good |
|---|---|---|---|
| Sectors won with it in them | about what a navy's cruiser costs | | |
| It is broken before it leaves | 15 to 30 | 40 to 60 | 70 to 85 |
| Seconds from its coming to its end | | 50 to 90 | |

- No loadout under two thirds of the best one's rate at breaking it. Missiles alone within that.
- Sitting far off with a squadron: won less often than fighting.
- No fin needs to go for a win; with one off it lands fewer hits.
- **Cost of the band tests:** 3 hands, 3 sectors, 24 seeds, then 8 loadouts for the average hand: some 400 fights at 6 to 8 s each, about 50 minutes of GitHub's machines. Not more than an hour.
- Its flying has its own tests: `tests/roguecruiserflight.test.js`, a second.

## 11. What it may cost

- 15,000 to 18,000 triangles near, 4,000 far off, two draws, and one instanced draw for its jets and shots. Built: 17,114 near as you first meet it, 17,954 at the most when it comes back; 3,982 far off. The change between them can be seen at any distance the ship is met at, so it is drawn whole out to 5,500, past the width of a sector: that costs nothing that can be measured.
- The frame with a raid, your squadron and all its attacks: under 7 ms on High (M2 Pro). The budget is 12.
- In the sim its flying allocates nothing a step. (The mockup's `share` does: PR 2 rewrites it.)

## 12. The PRs, small, in order

1. **The model.** Built: section 14.
2. **Its flying in the sim,** behind a debug key. Built: section 15.
3. **Its first weapons:** 1, 2, 6, 7 and 10, the three stages and the combined attacks B and F. Built: section 16.
4. **The Hegemony's stolen guns** (3, 4, 5), **the charge** (8) **and the combined attacks of the last stage.** Built: section 17.
5. **How it comes, and its strength:** the raid and the edge, who it goes for, the comms, pay, the bands. It is to be made ready as its sector loads (section 17). How it comes and its strength are built (section 18); the band tests of section 10 are not. Turning hard all the time no longer pays: it leads along a turn (section 4).
6. **Leaving and coming back,** by the rules of section 8. Built: what it remembers, its hull, plates, cages, stages and bounty, the comms line (section 8), its stripes, scars, plates and cages ("Built: how it looks when it comes back").
7. **Its page, its last sounds, its film.** The page is built: in the guide's Cruisers, unlocked by destroying it yourself, as a navy cruiser's is. The film is made (`npm run film -- rogue-cruiser`). The sounds are to come.

## 13. Open with the owner

1. **The great rockets out of a stolen gun?** Our pick: yes, small. The other way is to leave them out; they fit it least.
2. **From sector 7?** Our pick: yes. Reavers begin at 8, the navies' cruisers at 4.

Settled by "Yes exactly as pictured", 30 December 2026: all its attacks, and the jets' colour (hot orange, a blue-white heart). Settled on 31 December: it is kept between runs, and how it comes back (section 8).

## 14. Built: PR 1, the model

`src/gen/roguecruiserplan.js` is its plan: every part's place, size and share of the hull, how each stands as it opens (`standing`), where a muzzle is as its gun is aimed (`aimOf`, `muzzleAt`), a fin's mouth and the way it blows (`finFrame`), and whether a shot is clear (`clear`, `peakClear`). `src/gen/shipkit/roguecruiser.js` draws it; `src/render/roguecruiser.js` shows it (`act` opens it, `parted` parts the point, `lose`, `scar`). Its pictures: `docs/mockups/rogue-cruiser/built.jpg`.

What differs from the picture the owner picked, and why:

- **The guns stand further out and forward,** each on an arm that runs out as the skin slides back, and **the point draws in by 30** as it opens. In the rough model every gun fired through its own nose.
- **The guns turn on pins** in their mounts, not at the arm's foot: turned at the foot, a muzzle swung across the point.
- **The jets leave a mouth** in each fin's end. In the rough model they stood beside it.
- **New:** the two Bloom peaks on the skin, the four prongs in the point, and stumps.
- **The peaks lie flat** (the owner, 30 Dec 2026, of the horns they were: "Flatter"): each a low, broad fairing in three lapping plates along a shoulder of the skin, its light at the skin's lip. Their beams clear the point by 1.2 beyond a beam's own half width with a target 60 off its nose and as far aside as it looks, by more at every range it fights at (`peakClear`, which now thins a prong toward its tip as it is drawn).

## 15. Built: PR 2, its flying

`src/sim/roguecruiserflight.js` flies it (section 3; the mockup's `flight.js`, taken over) and `src/sim/roguecruiser.js` is the ship: a host of parts, its hull stood anew as it opens, that takes your shots, loses fins and engines, keeps clear of great hulls and bodies, leaves when hurt and breaks up. It is drawn by `src/render/roguecruiser.js` and heard; Tab+Space brings it in. It came with no guns (section 16 gives it its first), and has no pay or arrival of its own.

Rulings, beyond section 3:

- **It goes by where you are going,** and all its pushes together make it no faster than a run does.
- **No run is longer than 5.5 s, whoever is on its tail.** Sitting close, it opens all the same and turns to face you.
- **A glide is 6 s and more, and as long as it was about its run,** so it does not flicker open and shut.
- **The nearest it comes is not a promise against you.** A calm pilot is all but never touched (2 of 800 flights). One who comes after it, sits on its stern or rams it can be, and flies into it.

Its limits are held by `tests/roguecruiserflight.test.js`; `node tests/tools/roguecruiserflown.mjs` prints them over more seeds. A step costs about 7% more than before these rules.

## 16. Built: PR 3, its first weapons

`src/sim/roguecruiserguns.js` is what it fights with: the lamps' light and their lamp on a missile (1, 2), the thorns and the spit (6, 7), the lightning and its shock (10), the three stages, and the combined attacks B and F. Still behind the debug key (Tab+Space).

Rulings, beyond section 4:

- **Its lines lead you** as the Vigil's do.
- **A gun keeps its last clear lay** when its mark goes where it cannot fire.
- **One missile every 3 s** for both lamps together.
- **At least 2.5 s** from the end of one attack at you to the warning of the next.
- **A single attack rather than idling** in the first two stages, never in the last.
- **If one of a pair breaks off,** the other goes on.
- **No shock if the bolt did nothing.**
- **Acid at a squadmate during a pair** is no attack at you.
- **The acid is 20 drops a second of 1 harm.** A drop loses its glow from 120 units off your eye, and from 60 the whole drop shrinks and dims.
- **The spit ran under its rests** in the first two stages. Since section 18 it is an attack in turn.
- **A bolt that hits you is drawn ending at you,** though its line goes on and can harm a ship behind.

## 17. Built: the Hegemony's guns, the charge and the last stage

The great shot, the volley and the great rockets (3, 4, 5), the charge (8) and the combined attacks A, C, D, E, G and H, drawn and heard. Still only by the test key (Tab+Space).

What differs from the plan, and the rulings:

- **The charge warns for 2.35 s,** not 1.45: the skin home, a beat, then its line seen before the beams burn.
- **Its beams end** once it has borne off so far that its peaks cannot swing to their meeting point (23 degrees).
- **The charge with the lightning brings both about 8 times in 10** (82 of 104). The lightning is left out where its thread cannot be laid beside you (15 of 104).
- **The lightning's thread lies still 1.1 s, always,** not 0.7; with a charge it lies until the beams burn.
- **With nothing left to combine,** the last stage uses what it has one at a time, every 2.5 s. With nothing it can begin after 6 s of a glide, it charges or ends the glide.
- **Against a fully upgraded ship its last stage hurts least** (33 to 56 a minute, 71 to 101 in the second), since most of its guns are off by then: with three or more left it does 69 to 105. With half the gear it keeps them, and the last stage is the worst. Figures: `docs/verify/cruiser-presses.md`.
- **"No shot crosses its own nose" is judged by what is drawn,** not by the sim's box for its hull. A line stops at the first ship on it and is not stopped by its own hull.
- **In play it is to be made ready only while a sector loads** (section 7). Ordinary play does not bring it yet; the test key makes it ready a little each frame, then brings it.

## 18. Built: how it comes

It comes into a run as section 7 says, with the raid or asleep on the edge, and is made ready as its sector loads. Its strength is measured below.

- **Asleep** it lies on the far edge behind the biggest cover there is, at least 900 from where you start. It is solid and takes hits, but has no parts, and the HUD, radar, your side and its sound know nothing of it. It is drawn at about a third of its brightness, its colours kept, with a faint cold rim, its windows, lamps and engines out; the same at every distance.
- **It wakes** when you come within 500 or anything strikes it, by itself once half the planned ships are down and your side is worn (your hull under 70%, or a mate lost), and at the latest with half the last wave down. Its light comes up over 1.5 s, then its engines light. Woken early by your side it flies at two thirds of its pace.
- **With no clear place on the edge** it comes with the raid instead.
- **A run has met it** only once it is there.
- **The sector is not clear** while it is alive and has not got away.
- **Pay:** 600 in its parts (50 a fin, 40 a gun or an engine, 30 a peak or a point of its prow). Its hull gone, the parts still on it pay as if shot off; gone away, only what was shot off pays. Bounty 240, once. A part may drop a pickup as a navy cruiser's does, and has no bounty.
- **Not built:** its last sounds, its film.

**Its strength, measured** (`tests/tools/roguecruiserfight.mjs`, 48 seeds a row, the hand dodging; "met" of the 48; destroyed is of those met; won is the sector, with a cruiser and with none). The last nine rows are a navy's cruiser in the same tool.

| Sector | Way | Hand | Met | Destroyed | Won with | Won without |
|---|---|---|---|---|---|---|
| 7 | raid | weak | 44 | 30% | 0% | 6% |
| 7 | raid | average | 48 | 54% | 56% | 52% |
| 7 | raid | strong | 48 | 69% | 88% | 94% |
| 7 | edge | weak | 40 | 25% | 6% | 8% |
| 7 | edge | average | 43 | 44% | 42% | 58% |
| 7 | edge | strong | 48 | 83% | 83% | 92% |
| 9 | raid | weak | 47 | 19% | 2% | 0% |
| 9 | raid | average | 48 | 42% | 48% | 46% |
| 9 | raid | strong | 48 | 73% | 73% | 92% |
| 9 | edge | weak | 35 | 20% | 4% | 4% |
| 9 | edge | average | 46 | 39% | 48% | 33% |
| 9 | edge | strong | 46 | 83% | 75% | 94% |
| 12 | raid | weak | 43 | 7% | 0% | 0% |
| 12 | raid | average | 48 | 44% | 31% | 33% |
| 12 | raid | strong | 48 | 77% | 63% | 81% |
| 12 | edge | weak | 34 | 15% | 2% | 0% |
| 12 | edge | average | 41 | 44% | 35% | 31% |
| 12 | edge | strong | 48 | 67% | 79% | 92% |
| 7 | a navy's, raid | weak | 16 | 0% | 0% | 6% |
| 7 | a navy's, raid | average | 35 | 37% | 25% | 60% |
| 7 | a navy's, raid | strong | 45 | 82% | 75% | 90% |
| 9 | a navy's, raid | weak | 13 | 0% | 0% | 4% |
| 9 | a navy's, raid | average | 32 | 25% | 13% | 46% |
| 9 | a navy's, raid | strong | 45 | 84% | 77% | 94% |
| 12 | a navy's, raid | weak | 16 | 0% | 0% | 4% |
| 12 | a navy's, raid | average | 26 | 15% | 8% | 46% |
| 12 | a navy's, raid | strong | 46 | 83% | 79% | 96% |

- **Strong hands** win 6 to 19 points fewer sectors with it (with a navy's: 15 to 17).
- **Weak and average hands** die less often with it than without, as part of the enemy turns to it (average at 7 by the edge is the exception: 25% against 21%). It is far milder on them than a navy's.
- **A weak hand at 12, by the raid,** destroys it 7% of the time. 15 was wanted; 7 is accepted.
- **Fights that end neither way at 600 s** happen without it too (weak hands: 19 to 31%) and are more with it (29 to 48%).
- **Its harm a minute** is higher in its second stage than its first for every hand. Its third, some 10 s a fight, does not always add to that: a strong hand takes less there than in the second in four of the six kinds of fight.

**Its strength when it comes back, measured** (31 December 2026; the same tool with `--back`, by the raid, sectors 9 and 12, 96 seeds each, the hand dodging; shares are of the 181 to 192 fights it was met in; the rest ended neither way at 600 s). The hand's pulse and seeker do nearly all their harm as energy, and its plates are against that. Seconds: from its coming to its end, where it was destroyed. Largest: the most one attack took of a healthy ship.

| Hand | It comes | Destroyed | Got away | You lost | Seconds | Largest |
|---|---|---|---|---|---|---|
| weak | fresh | 14% | 25% | 40% | 351 | 33% |
| weak | at 70% | 25% | 15% | 41% | 289 | 35% |
| weak | at 100% | 13% | 26% | 40% | 381 | 35% |
| weak | at 150% | 2% | 36% | 41% | 453 | 46% |
| weak | at 150%, engines first | 14% | 0% | 41% | 499 | 35% |
| weak | at 150%, a needlegun instead | 18% | 48% | 22% | 382 | 42% |
| average | fresh | 46% | 45% | 8% | 198 | 23% |
| average | at 70% | 60% | 33% | 7% | 199 | 23% |
| average | at 100% | 23% | 69% | 7% | 230 | 25% |
| average | at 150% | 5% | 86% | 8% | 318 | 29% |
| average | at 150%, engines first | 90% | 0% | 8% | 281 | 26% |
| average | at 150%, a needlegun instead | 29% | 70% | 1% | 192 | 30% |
| strong | fresh | 76% | 24% | 0% | 103 | 18% |
| strong | at 70% | 74% | 24% | 1% | 95 | 18% |
| strong | at 100% | 60% | 39% | 2% | 116 | 18% |
| strong | at 150% | 21% | 79% | 1% | 131 | 18% |
| strong | at 150%, engines first | 98% | 0% | 2% | 160 | 20% |
| strong | at 150%, a needlegun instead | 64% | 35% | 1% | 105 | 17% |

- **Its engines first** is the surest way at 150% for an average or strong hand; a weapon it is not plated against is the next, for every hand.
- **At 150%, its weapon unchanged,** an average hand seldom stops it: it is fresh as it leaves, because its wear goes by its hull and its plates (section 3).
- **Over a third in one attack** was a weak hand's 46% at the worst, at 150%. No more: the most any one takes is a third (section 4), measured after this table.

## Built: how it looks when it comes back

`src/gen/shipkit/roguecruiserback.js` draws it from what it remembers of you (`sim/roguecruiserback.js`): `escapes`, 1 to 3, and `plated`, the kind of weapon that hurt it most. `rogueCruiserSteps(back)` keeps one shape, for the memory the run has (`buildView` is handed it), so nothing is drawn anew in a fight. Far off it has its stripes, plates and cages too.

- **Stripes:** an ivory one right across each fin for each escape, on both broad faces, five units wide.
- **Scars:** two burnt places in its skin at the first escape, two more at each after it, always the same ones, each with a crooked plate nailed over a part of it.
- **Bolted on again:** bronze boards over a burnt band at the root of a fin, one more fin each time. Its first engine is of other metal from the second escape, its third from the third.
- **Plates,** seven of them, each standing off the skin, told apart by shape and by light:
  - against energy, bright mirrors in a thin dark frame;
  - against solid shot, thick dark slabs, one on another, with bronze bolts;
  - against rockets, pale grids of bars held well off the hull;
  - against acid, pale tiles lapping aft like a roof's.
- **Cages:** bars round each engine, open where another engine stands. One goes with its engine.
- **What it costs:** nothing that can be measured on High (5.4 ms a frame in its fight, as before). The ship is now drawn a part at a time: no step over 4.2 ms once warm, where the whole drawing was one of 14.
- **To see it:** `npm run shot -- rogue-cruiser-back` (all kinds in a row), `rogue-cruiser-returned` and `rogue-cruiser-returned-seat` (in the fight).

## Built: its parts and its hull harden

A full ship broke it some 15 seconds after its first hit. Now its parts and its own hull harden under the player's fire as a boss's hull does (`src/sim/staying.js`): the more goes into one at once, the less each shot takes, and it softens again when you let up.

- **How hard, by size** (`src/sim/parthold.js`): guns and peaks are small, fins, points and engines big; a great walker's and the prison barge's parts go by the same table.
- **By sector:** none of it up to sector 3, in full from sector 6, and between them the shots it takes rise by even steps.
- **Its hull** lets little through at once but keeps three seconds of what it does let through. So a weaker gun that hits now and then loses next to nothing, and a strong one's blows are held.
- **A lost part** still takes its whole share of the hull with it.
- **Seen:** a hit on a hardened part glows orange, more the harder it is.
- **First hit to its end,** the mean of an average and a good hand in sectors 7, 8 and 10, 32 seeds each (`node tests/tools/roguecruiserfight.mjs --gear full|half --aim engines`), with the share of sectors won. "Alone" is a fight with it met alone at the edge (`--ways edge`):

| Ship | Before | Now |
|---|---|---|
| Full, in raids | 12 to 16 s | 40 s, won 95% |
| Full, alone | not measured | 42 s, won 93% |
| Half upgraded, in raids | 113 s, won 43% | 140 s, won 41% |
| Half upgraded, alone | 132 s, won 44% | 167 s, won 42% |

## Built: the parts of the other big ships harden (`tougher-ships`)

The same hardening, on cruisers, capital ships, diving warships, sky fortresses and destroyers (a destroyer's whole hull too): four sizes of their own in `src/sim/parthold.js` (`light`, `fitting`, `section`, `heart`) and `ship`.

- **Only the player's fire is held,** on every part that hardens, the walkers', the barge's and the rogues' cruiser's too: his guns, missiles, blasts, drones and rams, each blow once. Wingmen, fleets and the base hit as they did and harden nothing; what burns by itself (a star) is nobody's fire, and an electric pulse takes no hull. `world.js` `hurt` has the rule, in one place; no role is an exception.
- **An enemy satellite and a jump trap do not harden,** though the one's small guns are a cruiser's and the other's joints a capital's: what it takes to break them was settled by itself (a host says so, `hardens: false`).
- **Sizes are settled at sector 8.** A destroyer's hull has a free share of .12.
- **A destroyer's wave against the wave without it** (`tests/destroyerborders.test.js`) keeps its limit of 1.1, now asked of the ratio of four blocks of seeds, not of one. Beside the Bloom the one block flown read 1.20, over the four 0.98 (0.92 with nothing held), and 1.15 for a destroyer of double harm.

A fully upgraded ship's rail gun, in shots to break a part (from the parts' own tables, every shot landing):

| Part | Sector 3 | 4 | 5 | 6 | 8 | 10 | Seconds at 8, full / half / new ship |
|---|---|---|---|---|---|---|---|
| Point defence, a gun | 1 | 2 | 3 | 5 | 5 | 5 | 1.6 / 1.8 / 1.9 |
| Keel lens | 4 | 5 | 5 | 6 | 6 | 6 | 2.0 / 3.8 / 7.1 |
| Breech | 4 | 9 | 15 | 21 | 21 | 21 | 7.8 / 7.9 / 8.1 |
| Engine | 3 | 4 | 5 | 7 | 7 | 7 | 2.4 / 3.4 / 5.5 |
| Bay | 2 | 3 | 5 | 7 | 7 | 7 | 2.4 / 3.4 / 3.9 |
| Line winch | 2 | 3 | 5 | 7 | 7 | 7 | 2.4 / 3.3 / 4.0 |
| Diver's gun | 2 | 3 | 4 | 5 | 5 | 5 | 1.6 / 1.8 / 3.4 |
| Diver's core | 8 | 13 | 17 | 21 | 22 | 22 | 8.2 / 8.3 / 15.4 |
| Fortress's gun | 1 | 3 | 4 | 5 | 5 | 5 | 1.6 / 1.7 / 1.9 |
| Fortress's core | 8 | 13 | 17 | 21 | 22 | 22 | 8.2 / 8.3 / 15.4 |

Whole fights before and now, the same seeds, an average hand (24 fights each; fleet battles 16, 48 or 96; before is the same code with `--unheld`).
**A half-upgraded ship in the Hegemony's fleet battles wins less often: 11 in 100 fewer** (95% range 1 to 22; 40 to 33 of the first 48, 36 to 32 of the next 48). Not retuned. The sky fortress's rows were flown while a wingman's hits on it were still held:

| Fight | Sector | Ship | Won, before | Won, now | Length, before | Length, now |
|---|---|---|---|---|---|---|
| Capital raid, Meridian | 8 | half | 24 of 24 | 24 of 24 | 73 s | 80 s |
| Capital raid, Meridian | 8 | full | 24 of 24 | 24 of 24 | 61 s | 71 s |
| Capital raid, Bastion | 8 | half | 24 of 24 | 24 of 24 | 112 s | 118 s |
| Capital raid, Bastion | 8 | full | 24 of 24 | 24 of 24 | 101 s | 115 s |
| Capital raid, Hive-ark | 8 | half | 24 of 24 | 24 of 24 | 83 s | 99 s |
| Capital raid, Hive-ark | 8 | full | 24 of 24 | 24 of 24 | 53 s | 81 s |
| Fleet battle, for the Compact | 8 | half | 9 of 16 | 9 of 16 | 423 s | 419 s |
| Fleet battle, for the Compact | 8 | full | 36 of 48 | 37 of 48 | 427 s | 401 s |
| Fleet battle, for the Hegemony | 8 | half | 76 of 96 | 65 of 96 | 433 s | 441 s |
| Fleet battle, for the Hegemony | 8 | full | 16 of 16 | 16 of 16 | 383 s | 422 s |
| Compact's cruiser | 6 | half | 75% | 75% | 146 s | 105 s |
| Compact's cruiser | 6 | full | 100% | 96% | 38 s | 39 s |
| Compact's cruiser | 10 | half | 46% | 50% | 112 s | 112 s |
| Compact's cruiser | 10 | full | 100% | 96% | 45 s | 51 s |
| Sky fortress | 6 | half | 92% | 88% | 100 s | 120 s |
| Sky fortress | 6 | full | 100% | 100% | 51 s | 67 s |
| Sky fortress | 10 | half | 100% | 100% | 149 s | 145 s |
| Sky fortress | 10 | full | 100% | 100% | 55 s | 72 s |

A half-upgraded ship wins these as often, within chance (the fleet battles are below), and no whole fight of its grows by more than a quarter. A full ship's fights are longer, up to half as long again.
