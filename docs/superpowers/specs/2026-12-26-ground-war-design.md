# The ground war

2026-12-26, joined into one on the 27th. Design only: nothing in the game changes with this document, and nothing is built before the owner says yes. The pictures are the
game's own renderer, models and ground, with models of what is new, all in `docs/mockups/ground-war/`, by `draw.mjs`: `front.jpg` (the front line from the seat), `vehicles.jpg` (the weapons, the shield, both crawlers), `crawler-2.jpg` (the Compact's crawler), `units-2.jpg` (the Compact's vehicles, the Garage, a wave), `siege.jpg` (section 5), `yard.jpg` (section 8) and `walker-drop.jpg` (section 13c).
Each choice is marked *(Owner)* (said by the owner), *(Ruling)*
(follows from their earlier words or from the code) or *(Proposal)* (mine, open until the owner has seen it).

*(Owner)* "Another thing we wanna spec up is why we have walkers on these planets. They seem rather out of place now that I'm thinking about it. Can
we have some kind of ground war? And that's where we can place in all the new ground units maybe new ones as well and have the walkers there?" Then:
"Yeah we can have both siege + frontline right? ... Technically a siege is just frontline with buildings that needs to be destroyed right? We can have
defensive role and offensive role. And also a walker yard too with some ground defenses that is anti air."

**The second round, the same day** *(Owner, all of it)*. "Start speccing out the ground war/siege, as well as new ground vehicles: rocket vehicles, shield vehicle (not a dome), yes to
command crawler. Have some other tanks that carry variety of weapons (or should we design a central platform that can carry a variety of different weapons?) these ground forces can also
apply to defending Cairn. We can technically reuse the cairn fight too right?" On a lost defence: "Yeah cost more pay." On the first pictures: "the direction is correct, but it feels less
war like? Doesn't feel busy or chaotic. The siege: defenses and town looks very simplistic in a bad way. Walker yard is good from what I can see rn." And: "Ground war also have stuff going on in
the air, just FYI." And: "we need to ensure the command ship is properly guarded - it should have a few defenses such as flares."

**The third round, the same day** *(Owner, all of it)*. "I like the weapons and shared base design. For the compact I don't like the needle like look not gonna lie, revise that. I like shield vehicle A. Yes crawler on the ground. Yes agreed for the losing a defense. If we have ground vehicles at cairn, we can have a new
building called Garage that holds the vehicles with its own upgradable capacity. Garage can fix the vehicles too (another upgrade). For the defending as well as ground war, can enemies come in waves? So waves of enemies come, with drop ships behind the intense frontline so ground units can safely drop." On attacks of different sizes: "Yeah that would work.
With siege, we can even have an enemy walker carried dropped in?" On what is bought: "if all is bought, then we need to make it win 18-20 fights without me. There is a reason for the upgrades we are spending so much on, right?" The words on repairs stand in section 13e.

**The fourth round, 27 December** *(Owner, all of it)*. On the Compact's three hulls: "Let's do A. But for the command crawler it looks a bit derpy. Price is fair - what's the price for the ground defenses? More often for attacks please, or make it sector based? The higher in sector we go (as well as the further we push the line, the more attacks/higher levelled attacks come?
Also I'm just realizing, we will have an inventory right? As in when we are putting up defenses in certain location, we can buy as many as we want of each type, and put it on any slot right? Same goes for the ships, we can have say abc equipped to fly when attacked right?" On the siege's new pictures: "It looks much better. When we were attacking, the building should weaken that size, but not significantly.
Also we need to somehow prevent the user from just gunning the objective and win it right?" On the crawler drawn anew in three shapes, and on the walker's drop: "Do C. Yes drop looks good".

**The fifth round, 28 December** *(Owner)*. On the film of PRs 2 and 3: "Issues I feel: they are all lined up. Also, why does it feel like there's only 1-2 types of attack/shots happening? Is it a problem with tank variety or the kind of shots/weapon they have? Does it have all the types of ground units in the war? Everything looks kind of similar."
And: "Also the shots are all over the place and super frequent when I saw it in the video. Maybe tone down the size of it? Or reduce the frequency of the shots?" Asked which: "Yeah do both." What was ruled on it (the coordinating session), built as PR 3b:

1. Groups, not rows: a squad moves as a loose knot with a shape of its own; some go by a flank, some hold behind cover while others drive, the hurt back off, a push comes in a rush and stops.
2. Each weapon its own shot, told apart from 150 up with the sound off, with a plain place to add the next ones.
3. Fewer and smaller: a third of the rounds in the air or less, half the size or less, none without someone who fires it, in exchanges with lulls, at two or three places at a time.
4. What keeps it a war is movement, dust, smoke, earth, wrecks and the moments, not dashes.
5. The glow goes low, so that the turret's outline is dark against it.
6. Nothing gets easier or harder for the pilot by the look; what can hit you stays the brightest thing.
7. The frame no dearer than before.
8. **The new units come before the battle itself**: in section 14, rows 7, 8, 9, 10 and 6 are built before row 5 *(Owner, approved the same day)*.

| Decided | By whom |
|---|---|
| The weapons and the shared platform; the shield is A, a wall of light; the crawler stays on the ground (section 7); a lost defence costs pay and nothing else (section 9) | Owner; the sum was put to them and agreed |
| The Compact's hull is A, on lift fans (section 7a); its command crawler is C, the Citadel (section 7c) | Owner |
| The heavy lifter that lets a walker down, as drawn (section 13c) | Owner |
| Waves, in the ground war and at Cairn, dropships behind the line (sections 3d, 13a) | Owner; the figures are mine |
| Attacks on Cairn in three sizes, raid, assault and siege (section 13b) | Owner; the figures are mine until measured |
| A walker let down in Cairn's siege (section 13c) | Owner; the how is mine |
| Attacks on Cairn come more often, and bigger, by the sector and by how far the war's line is pushed (section 13b) | Owner; the figures are mine, simulated |
| Flying straight at the objective does not win: the siege (section 5c) and the yard (section 8) | asked by the owner; the how is mine, open until they have seen it |
| The Garage, its places apart from the guns' (section 13d); its two kinds of repair (section 13e) | Owner, the prices too; the seconds are mine |
| What you own has no limit; the places limit what stands ready (section 13d; the store itself is a design of its own) | Owner |
| Attack battles on two of three rival sectors that can hold one; no boss and one space wave at most there; a wrecked yard takes the walker out of that navy's next battle | mine, told to the owner, not objected to |
| Cairn's fight is reused, one system for both (section 12); your own ground forces at Cairn (section 13) | Owner; the how is mine |
| The town and its defences drawn anew | Owner; done, section 5 |

## 1. The whole of it

- **Two armies fight over a strip of ground, and you tip it.** Five places stand along the strip, 300 apart. Each is held by a side. The line runs
  between the last place that is yours and the first that is theirs, and it moves when a place changes hands.
- **Front line:** the five places are posts (a gun, a bunker, a mast). **Siege:** the same strip, but the two places at one end are a wall and a town.
- **Your role** follows from whose space it is: you attack in theirs, defend in yours, and in open space both sides push. *(Owner: both roles.)*
- **Left alone, your army loses.** Any ship and any gun can turn it, in any order, by bombing or by helping the army. *(Ruling: never force one way.)*
  The air is a full part of it: whoever fights only there can win too (section 3b).
- **A walker leads an army, or sleeps in a walker yard, and stands nowhere else.** *(Owner: walkers in the ground war and in a yard; nowhere else is a Ruling.)*
- **The walker yard** is a place of its own: no armies, a factory ringed with anti-air guns.

| | Planets from sector | Built as |
|---|---|---|
| Front line | 3 | the battle |
| A walker in it | 5 | today's walker fight, in the army |
| Siege, attack and defence | 4 | the battle, with a wall and a town at one end |
| Walker yard | 6 | a target place, like today's sites |

## 2. The ground

**Natural ground will not take a battle, so it must be made.** I tried 60 strips of 1,400 by 360 on each of 24 planets a kind, and took the best.
Even that one was too steep for a tank (over 20 degrees) on this share of its ground: rocky 49%, lava 22%, desert 18%, ice 14%.

- **The strip** is 1,500 long and 520 wide, and on one side 160 wider, for the walkers. Inside it the ground keeps 15% of its rise and fall, round a smooth line from end to end, and its cracks are
  filled; over the next 260 it blends into the land as it is. So hills stand on both sides of the battle, and it lies in a broad valley. *(Proposal)*
- **Measured, as above but eased so:** too steep on 0% of lava, 2% of desert, 8% of ice (its cracks, not yet filled there), 15% of rocky (its ridges).
  The climb between two ends is 10 on desert in the middle case, 42 on rocky. So **desert comes first**, then lava and ice, and rocky last, where the
  builder keeps less of the ridges. A test holds every lane of every planet under 18 degrees, and the walkers' way under each one's own (`walkerplan.js` `slope`: gantry 15, keep 18, siege gun 20).
- **Where it lies:** place 1, your end, stands 350 ahead of where you arrive; the strip runs away from you, up to 35 degrees to one side. Place 5 is then
  1,550 off, at the end of the haze: you see your own army first and the enemy's end as smoke and flashes.
- **Nobody keeps to a lane** *(Owner, 28 December: "they are all lined up"; this was five lanes, 80 apart)*. Each vehicle finds a way of its own over the torn ground, near where its squad goes, round pits, wire, wrecks and posts, over a trench only where that is broken, and never where it is steeper than 18 degrees.
  So none can meet a cliff, water or a hole. *(Ruling: "nothing walking through holes, cliffs, walls or lava".)* What a wall closes is to be shut to these ways until it is broken.
- **Walkers have a way of their own**, 300 off the middle on the wide side: their feet are 92 to each side, which no lane has room for. It runs 300 on past place 5, into the haze, and past a town, not through it.
- **What the planet does without there:** a river or crater field (they reshape the ground), sites, convoy, landmark within 200, herds, and all large
  props on a lane.
- **Where there can be none:** the ocean and a gas giant (no ground), an alien world and any planet the Bloom holds or fights for (section 11). A city's
  ground is flat enough everywhere, but its streets are another fight: later.

## 3. The battle, for front line and siege alike

**The five places** are numbered from your end. A post has a flak gun, a bunker and a mast; the last post of each side has a missile battery too.
The mast stands 15 to 60 off the middle, the bunker and the gun 95 to 175 to either side of it, no two posts alike.

| Role | Whose space | Yours at the start | Theirs | Squads: theirs, yours (sector 3, 5, 8, 12) |
|---|---|---|---|---|
| Attack | the rival's | 1 | 2, 3, 4, 5 | 12 and 10 at every sector *(as measured; it was 6, 7, 8, 9 and 8, 8, 9, 10)* |
| Both push | open | 1, 2 | 4, 5 (3 is nobody's) | 12 and 10 at every sector *(as measured; it was 7, 8, 9, 10 and 7, 7, 8, 9)* |
| Defend | yours | 1, 2, 3, 4 | 5 | 8, 9, 10, 11 and 6, 6, 7, 8 |

- **A place falls** when its gun and bunker are broken and a vehicle of the other side, anywhere across the strip, has been level with its mast (within 60 along the strip) for 4 seconds, with none of its own there.
  The mast's lamp goes dark, then lights in the new colour. A place taken gets no new guns: whoever's vehicles stand there hold it, so it can be taken back.
- **The enemy is always the rival navy**, in open space too, where the code would send rogues (`raiderSide`): a battle sets whose raiders, guns and dropships the sector has.
- **A squad is three vehicles**, two of them tanks. Each side's squads come **in waves**, some of them by dropship: section 3d has the rule. **At most 12 vehicles a side drive at once**, a heavy one counted as two.
  *(Built, bigger-war: a squad drives as six, the three above twice over, a heavy one once; each three fifths as large (`WAR_SIZE`), an ordinary one with half the strength and counted half toward the 12 that may drive. What is said below of a squad's or a dropship's "three vehicles" is six. Smaller marks are missed more, so each army's shots at the ground are 1.15 as hard (`MISSED`, smallforce.js). A flak tank's burst is half as long (`BURSTS`), so twice as many put no more shells up. One of two has `landedShare` a half, so it counts for half in the combo, the chance of a pickup and its parts' pay; its points are paid by its army's share as before. Measured: of 192 battles 182 won before the last changes to how squads find ground, 175 after; over 160 further battles 150 won, against 152 on main, and they run a little longer. Strength is taken as unchanged.)*
- **They come** up, each squad its own way, at twice their speed (18) up to their own line, then at 9 as today: 33 seconds from one place to the next.
- **Whom they shoot:** a tank the nearest vehicle or stand ahead of it; a siege gun stands, bunkers and walls; an enemy flak tank you, one time in four a squadmate (`markFor`); your own flak tanks the fliers. One hit by you turns its
  light gun on you. Only you and your wing can hurt their walker.
- **Your army fires at what you hit.** Cairn's rule, as built (`spotted`), and a few numbers to start the measuring from. A broken ring in your colour stands round what you have hit.

| The share of its damage a gun does | |
|---|---|
| Yours, at what you have hit in the last 8 seconds | 1.9 *(built: 2, and 4.5 at anyone while the way to the next place stands open by your hand; 1.9 at whoever flies)* |
| Yours, at anything else (Cairn: 0.05; an army must look like one) | 0.45 *(built: 1.5, and 0.45 at whoever flies)* |
| Theirs, at your vehicles and stands | 0.52 *(built: 1.6; hulls are 1.2 to 3 times as thick, see "Built")* |
| Either's, with nobody to come on either side | three times as much *(built)*: the last few of both are soon done with one another |
| Either, at a wall or gate | 0.5 |
| Anyone's at you or your wing | whole *(built: whole at sectors 3 and 4, then 0.6 from 5, 0.5 from 8, 0.45 from 12)* |
| Their great rockets, arc gun and walker; a bombing run | their figures are what arrives: no share is taken *(built: at you and your wing the share above, the walker's too)* |
| Your side's great rockets, arc gun and walker | the same at what you have hit; 0.15 at anything else |

- **Won** when their last place falls, or when their army is spent (no squad to come, no vehicle left) and no gun or bunker of theirs stands; so a pilot who bombs everything alone wins too.
- **No winning by flying to the end.** Bombing the last place does not take it: a vehicle of yours must stand there. But the last place alone must not end it either, so **a place can fall only once the one before it has**; its gun and bunker may be broken before, and stay broken. *(Proposal; what a siege adds is in 5c, and the yard's own way in 8.)*
- **Lost** when your place 1 falls. When your last squad is spent, theirs come on with what they have.
- **Both armies spent** and posts still standing: you can go on and break theirs. If nothing of theirs has been broken for 60 seconds it is over. You have won if you hold more places than they do **and you and your wing have broken a fifth of their force** (by its share of the pay; what a bombing run you earned breaks counts as yours); else it is lost. *(Built: the same where neither has a squad to come and for two minutes nothing on the ground was broken and no place fell: the last few cannot get at one another over the wrecks.)* Without the second half a pilot who sits out would win a defence, which starts at four places to one.
- **There is no clock.** Armies run out of squads instead, and that ends it: 4 to 6 minutes. *(Ruling: "no countdown objectives yet".)*
- **After it** the gate opens over your end: lost, at once; won, once nobody of theirs flies any more. The losers drive back to their end and stand there, guns down, no longer targets. *(Built: the ground won, no new ships come and nothing on it can be hurt; those of theirs left in the air fight on, and after 45 s turn away. The win, its pay and the gate wait for them, and if they shoot you down first the battle is not won.)*

**What tips it**, none of them needed:

| You do | It gives |
|---|---|
| Break a post's gun and bunker | the next squad drives in and takes it *(built: two squads more of yours come for it, theirs gives ground, yours pushes on without a halt and fires harder: "Built", row 5)* |
| Hit their tanks | your army finishes them, and yours live to take the post |
| Shoot down a dropship before it lands | its three vehicles with it |
| Take their walker's knees and core (section 6) | their army falls back one place |
| Break the command crawler (section 7c) | two of their squads never set out |
| Win the air, a lot of theirs at a time (section 3b) | your own vehicles are not bombed, and your side's bombers come for their foremost post |

**Your wing** *(Ruling: "your squad matters", and sitting out must not pay)*. Today wingmen leave everything on the ground alone, in two places: `wing.js` `fair` does not pick it, and `world.js` `enemyFoe` lets their shots through it. Both must ask one mark on the ship (it is of a ground battle, and you have hit it). In a
battle they fight fliers first, and with none near they go for a vehicle or stand you have hit in the last 8 seconds. Their hits do not mark it for the
army. They are shot at by all that shoots at you. A pilot who sits out loses with a full wing (section 10).

## 3b. The air over it

*(Owner: "Ground war also have stuff going on in the air".)* It replaces the first round's six fliers and "no fliers of yours but your wing". Three layers, so that a pilot can choose:

| Layer | Who is there | What they do |
|---|---|---|
| **Low**, 20 to 80 up | strafers and rammers of both sides, dropships as they land | bomb and strafe the other side's vehicles and stands |
| **The fight for it**, 80 to 200 | darts, strafers, minelayers, drones, both sides; the flak's bursts | dogfights; theirs come for you and your wing, yours for whoever bombs your armour |
| **High**, 200 to 400 | gunboats, missile frigates, snipers; from 8 the Aegis or the Tether | slow, few, heavy: they shell the line and must be climbed for |

- **Theirs: 8 at once that truly fight**, a lot every 20 to 30 seconds (`FLIERS_EVERY`), as at Cairn, drawn from the same roster (`roleMix` with their side: every raider the navy has at that sector, no creatures;
  `WAVE_CAP` holds the big ones to one or two). One lot in two makes for your vehicles and posts with Cairn's `RAIDS`, and turns on you when you hit it. The rest come for you, one in four for a squadmate (`markFor`).
- **Yours: 4 of your navy's own, besides your wing**, that truly fight: two darts, a strafer and, from sector 5, a gunboat. One shot down is replaced after 25 seconds, six in all. They have the mind of Cairn's
  ships (`baseThink`: the nearest that flies, never two on one while others are free) and fire at 0.5 of a wingman's.
- **They never win it for you.** What they do to a flier or vehicle you have not hit is 0.15 of a full hit, as the army's (section 3), so left alone they hold the sky for a minute and a half and then lose it. A test holds it (section 10).
- **Winning the air wins ground.** Every lot of theirs *(it was every second one; measured, those brought too little to win by the air alone)* that is gone with you or your wing having shot down half of it brings **a bombing run of yours**: two strafers come in low from behind you and
  lay a stick of shells on the foremost stand that is theirs, enough for a gun or a bunker and a half (400 in all). In a siege: the posts, then the gate, then the dome's generator, then the nearest of the four buildings. They can be shot down on the way. So a pilot who never touches the ground still moves the line. *(Proposal)*
- **Dropships** come with two darts each from sector 5. **Whoever is shot down falls**: burning, on a long curve, and hits the ground with a spout of earth (`fallen.js` has the rest). It hurts nobody.
- **Flak and missiles go up from both sides**, but only the enemy's can hurt you: yours is blue and passes you by. Their flak bursts are black with an orange heart, yours grey with a blue one.
- **Only drawn:** fights far off, past the edge of the ground that can be flown over (`farwar.js` stands there now): eight pairs of specks that turn about each other in one draw. None is drawn anywhere you could fly to.

## 3c. What makes it a war

*(Owner: "less war like? Doesn't feel busy or chaotic".)* The first picture had fifteen vehicles far apart on clean sand, all driving one way, five bursts and nothing in the air. What was missing, and what each costs:

| | How much of it | True or drawn | Drawn as |
|---|---|---|---|
| **Vehicles in knots**, not rows: each squad has a shape and a way of its own and stands askew, turrets their own way; one in two backs off when hurt under half, guns still on them | 24 at once | true | as at Cairn |
| **Torn ground**: some seventy craters, two trench lines a side, ruts, black earth where the line has been | the whole strip | true: it is the land itself, dug as it is made (`battlefield.js`) | nothing more: one more colour in the ground's own mesh |
| **Tank traps, wire, stakes, burnt posts** | about 300 pieces | only drawn, and driven round | one draw |
| **Wrecks of days before**, black, on their sides, half in craters | 22 | only drawn, and driven round | one draw a kind (three) |
| **Wrecks of this hour**, burning a minute | 12 at once | what was shot | as built (`fallen.js`) |
| **Shells going in all along the line**: earth thrown up 30 to 60 high, some as black fire | 12 at once, one every 0.3 seconds, never within 60 of you | only drawn; the armies' own hits are true and look the same | one draw, moved by its shader |
| **Smoke**: 6 columns at the strip, 6 beyond it, 4 low banks that drift | 16 | only drawn | one draw each kind |
| **Fire across the line**: in bursts of three, from a muzzle to a hit, both ways, at the heights of whoever shoots | what the 24 and the stands fire | true | as built |
| **More of it beside and beyond**: bursts of tracer that cross out over the hills at either side | 6 streams | only drawn, never nearer than 250 to the strip | in the draw of the far war |
| **Lights on smoke trails** that hang and sink | 3 | only drawn | in the draw of the shells |
| **Great guns in the haze**, a flash, then the rumble by its distance | 5 places | only drawn | in the far war's |

- **Things happen without you**, on the battle's own draw, one in 15 to 30 seconds: a push that breaks (a squad of either side turns back), a post hit by the great guns (a quarter of its hull), a column caught on the road (one of three gone), a flier
  brought down by flak. Both sides alike, so they tip nothing; the harness holds that (section 10).
- **It still reads.** What is only drawn is brown, black and grey, or far off; **nothing that is only drawn is orange or blue within the strip.** What can hit you is the brightest thing there is. Each vehicle's lit
  panel (section 10) stays free of smoke: columns stand off the lanes. The middle of the screen has no words. Fire comes in bursts with gaps: a fresh pair of eyes on the first try of the new picture called even lines of dashes "strings of fairy lights".
- **Nothing is arranged** *(Owner, on another film: "organized rings of vehicles flying around? It looks very weird")*. Traps, craters, wrecks and columns are strewn with a chance, no two gaps alike; no two spouts side by side are the same drawing.
- **Sounds:** a rolling floor of guns, near and far apart; shells coming over, louder the nearer; the crack of tank guns; engines in the dust; now and then a second of nothing.

**What it costs.** The picture's scene, whole, drawn on this Mac at 1,728 by 1,000, ratio 2, High: **8.9 ms from 150 up and 9.9 from 60**, with 24 vehicles, 26 ships, the crawler, all the smoke and earth. Without the smoke, fire, torn ground and shots it
is 6.7 to 6.9. (30 frames each, the machine busy with other work, each puff a draw of its own; no HUD and no walker, which adds up to 0.6.) So **expect 9.5 to 10.5 of the 12**, not the 8 to 9 of the first round, and aim for 10: the owner's Mac runs hot.
The first PR with two armies measures it before anything is built on it. **If it is more, this goes, in this order:** the smoke banks; the lights on trails; half the shells going in; the six columns beyond; then 12 vehicles a side to 10. Never the
torn ground, the wrecks or the fliers: they cost little and carry it.

## 3d. Waves

*(Owner: "can enemies come in waves? So waves of enemies come, with drop ships behind the intense frontline so ground units can safely drop.")* One rule for the ground war and for Cairn (section 13a), in a file of its own, `src/sim/waves.js`: it is given a list of waves and says when the next sets out. It knows nothing of ground or models, so it is tested by itself. This section has the rule and a battle's numbers; Cairn's are in 13a and 13b, handed to the same file.

- **A wave ends** when fewer than a third of its vehicles are left, or 60 seconds after it came, whichever is first *(it was 75)*. **Then a breath of 12 to 20 seconds** *(it was 15 to 25)*, by the battle's own draw: no new vehicles and no new lot of fliers. What is left of theirs fights on, so it is never silent. In it you mend, turn, take the post that stands open, or strike deeper.
- **Each wave is heavier than the last, or of another make.** First tanks and flak tanks; then siege guns and rocket racks with them; from the third the heavy ones, behind the wall of light. A new kind is met alone before it is met among others.
- **The squads of section 3's table, in waves:** 6 are 2, 2, 2 (the first wave stands on the ground at the start); 7 are 2, 2, 3; 8 are 2, 2, 2, 2; 9 are 3, 3, 3; 10 are 3, 3, 4; 11 are 3, 4, 4; 12 are 3, 3, 3, 3 *(as measured: from 9 on three squads stand on the ground as it begins, nine of the twelve vehicles there may be)*. A wave past what the 12 have room for goes on arriving as room is made. On paper, every wave running its whole minute, three are 3:32 and four 4:48; most end sooner, as they are shot down to a third. **The length aimed at stays 4 to 6 minutes** in the middle fight, 8 at the most (section 10).
- **Their dropships.** From the second wave one squad, two from sector 8, comes by dropship; the others drive in from the haze. It is let down **150 to 250 behind their foremost place, off the lanes**, where your army cannot shoot: the first ones in the breath's last 10 seconds, all of them within the wave's first 20. At most two at once. Unloaded, a dropship lifts off and leaves (at Cairn it stays and presses the tower).
- **Hunt them, or hold the line.** One shot down loaded takes its three vehicles with it. The price: past the line you are in their flak and out of your own, and your guns stand idle, for they fire at what you hit. Staying is as good: a test holds that a pilot who never goes past the line wins as often, within 5 in 100.
- **Your own side's reinforcements come the same way**: in waves, by the same rule on their own count, one squad of each by a dropship of yours behind your foremost place. One lot of their fliers in two goes for it while it is down, or for one of your wing beside it; cover it, or lose three tanks.
- **You see and hear it coming**: a line of dust along the haze, engines that rise under the guns, then the dropships' lights in it. One line in the comms, by whoever speaks for your army: "Second wave. Dropships behind it." Nothing in the middle of the screen, no counter, no clock.
- **What it costs:** no more vehicles or ships than section 3 has, so the frame and step stay as planned there; the dust line is the dust that is there already, drawn far off.

## 4. The front line, by the minute

A Compact pilot, sector 5, the desert, in Hegemony space: attack, with a walker.

| | You see and hear | The comms | You do |
|---|---|---|---|
| 0:00 | Out of the haze at 250 up. Below, six pale vehicles, four of them tanks, spread over the sand, dust behind them. Ahead, orange tracer crossing blue, two columns of black smoke. Low guns like doors slamming | "That's our armour below you. Their first post is just past it. Open it up for us." | |
| 0:20 | The first post: a squat bunker, a flak gun already turning, a mast with a red lamp | | Dive on the flak gun, then the bunker. Or hit the tanks before it: your side's shells follow yours |
| 1:00 | Your tanks roll up. The lamp goes dark, then blue | "Post's ours. On to the next." | |
| 1:30 | Two darts go past you for your tanks, bombs falling among them | "Fliers on the armour." | Turn after them, or stay on the post |
| 1:50 | For a moment nobody new comes. Then dust along the whole haze, and engines | "Second wave. Dropships behind it." | Turn and mend, or go on for the next post while it stands open |
| 2:10 | A dropship comes down behind their third place, open mouth first; siege guns drive in under it | | Get it in the air, three vehicles fewer. Or stay: your tanks need you |
| 2:40 | Your second post. Far off a shape too tall for this land stands up out of the haze and walks | "Walker. They've sent it for the armour. Stop it if you can, or go round." | |
| 3:10 | Its long gun lifts. A shell howls over and one of your tanks is gone | | Hit a knee and it turns on you: that fight, as it is today. Or leave it, and break posts faster than it breaks tanks |
| 4:30 | It goes down on its knees, then falls. Their tanks turn round | "It's down! They're falling back!" | |
| 5:00 | The last mast goes blue. Their guns are quiet, smoke stands along the whole valley | "That's the line. It's ours." | The gate is open |

## 5. The siege

*(Owner, of the first round's town: "defenses and town looks very simplistic in a bad way"; and "technically a siege is just frontline with buildings that needs to be destroyed right?")* Drawn anew, a town for each navy: `docs/mockups/ground-war/siege.jpg`; the
models are `town.js` beside it. It is the battle of section 3 with a town at one end, so all of sections 2 to 4 holds, their waves and dropships too; here stands only what a town adds.

### 5a. The town

**It fills the strip's end and sits in its land.** The Hegemony's stands in a bay under cliffs, iron and rust, in three steps of armour with works and chimneys; the Compact's on a rise of four steps, pale, tall and heavy: hulls stood on end, no thin points. *(Owner, of its vehicles: "I don't like the needle like look".)*
The land there is made with the strip (`battlefield.js`): level to the wall, terraces behind, a ring of cliffs that the wall runs into at both ends.

| From outside in | What stands there | Counted, or only drawn |
|---|---|---|
| **The belt**, 180 deep | two trench lines, tank traps, wire, 3 bunkers, a flak gun and 2 field guns in pits; no post here | 5 of the 6 with guns are stands; the rest is drawn. Lanes stay open |
| **The wall**, place 4 | 600 from cliff to cliff and out of line, 27 to 30 high, 17 thick at the head and 26 at the foot, a walk behind a broken parapet; four bastions, three of them great | six stretches and the gate are stands; a flak gun on each great bastion, a field gun on the small one |
| **The gate** | two towers 60 high, a bridge with guns between, doors 21 high, two low arms before it | one stand; the guns at its arms' ends are drawn |
| **Gun towers**, 30 to 52 high | five, standing over the roofs | two flak guns and the missile battery are stands; two towers are drawn |
| **The town**, place 5 | about 100 houses of six kinds in a side's own stone, on terraces with streets that climb between them; a square, a depot, a mast, a landing place | **only drawn**, but the four that count |
| **The keep** | an inner wall and its towers round the hall | only drawn |
| **Behind** | the dome's generator on a tower of rock beside the cliff, 75 up, a line of light from it to the dome | one stand |

Guns that are truly there: 5 in the belt (its flak gun is drawn), 4 on the bastions, 3 on the towers: the 12 of section 10. The two posts of theirs before the belt bring 4 more, which
the builder pays for by standing the belt's up only when the second post has fallen. *(Proposal)*

**Four buildings count, and you know them at sight.** Over each stands a mast with a lamp, as over a post, and from the lamp a shaft of the holder's light 130 high, seen past roofs and smoke from anywhere on the strip. Their roofs alone are in the navy's full colour, edged with light. No house, wall or
gate has either. A building that is lost goes dark at once: no shaft, no edge.

| | Its shape | Hull, attack; defence | Lost, it does this |
|---|---|---|---|
| **Hall**, in the keep | the landmark: about 120 high and on the highest step, seen over the wall from the start; an iron tower between two horns, or two pale hulls with light between them | 500; 700 | nothing in an attack, it is the last to matter; everything in a defence |
| **Works** | a long hall with a saw of roofs and three chimneys, or three halls of glass and two cooling towers | 260; 700 | its side's hurt vehicles and broken guns are mended more slowly: a gun of the wall every second breath, not every one |
| **Barracks** | a low fort with five doors, or a crescent of arches, a yard before it | 260; 700 | each of its side's next waves comes one light vehicle short |
| **Fuel store** | five round tanks in a bund | 260; 700 | its side's siege guns and flak fire a tenth slower; and it blows up: 200 to all within 60, whoever they are |

*(Owner, on the new pictures: "It looks much better. When we were attacking, the building should weaken that [side], but not significantly.")* **So each of the three takes about a tenth off its side, all of them about a quarter**, in an attack from theirs, in a defence from yours. The tenth, and which
gets what, are *(Proposal)*. You see it (the wave comes with a gap in it; the wall's gun stays a wreck) and hear it once: "Barracks are gone. They'll come thinner." "Works are out. They won't mend so fast." "There goes their fuel. The big guns are slowing." The harness holds that whichever falls first, wins stay within 5 in 100.

### 5b. What stops shots and ships

- **The dome** is a city's (`sim/domes.js`), 190 in reach about the hall. **It covers the hall and the works. The barracks, the fuel store, the wall and every gun stand outside it**, so there is always something to hit from the first second. Both stand at least 10 clear of its edge in both
  towns' plans (`town.js`; the Compact's were moved for it), and a test holds it. *(Proposal: in the first round it covered all four.)*
  Your shots and your ship stop at it. Three ways past, any will do: enough fire at once bursts it for 10 seconds, and it stays down while you are under it; break the generator and it is gone for good; or let your army in, for what drives goes through its foot. The army's shells strain it too.
- **You may fly over the wall**, round the town and to the generator from the start. *(Ruling)*
- **Solid to you and to shots:** the wall's stretches, bastions, gate, gun towers, the keep's wall and the four buildings, each one or two boxes or rounds. **The houses are solid as whole blocks**, some twenty boxes, lower than their chimneys, so a street wide enough to fly (15) can be flown and nothing thin ever stops you. Shots at a house burst on it and do nothing.
- **Vehicles** keep to their five lanes to the wall. Behind it the two lanes at the gate and the two at each breach run on by the streets, laid down with the town, to the square and the keep's gate, and they never leave them.

### 5c. Attack: their town

**The town falls when your army is in it: won when the four buildings are broken and your vehicles hold the square before the hall.** Place 5's mast stands in that square, so it is section 3's own rule with the four in the place of a gun and a bunker, and 12 seconds in the place of 4: a vehicle of yours within 60 of
the mast, none of theirs. Either half may come first. Any order, any gun, any ship: bombs from above, the generator first, the wall first, or the town left to the army while you hold the air (section 3b's bombing runs go for the posts, then the gate, the generator, the nearest of the four).

*(Owner: "Also we need to somehow prevent the user from just gunning the objective and win it right?")* Three things see to it, all *(Proposal)*, and none of them shuts a way:

- **What is broken early stays broken and weakens them, but it is not a win.** Break all four over their heads and the shafts go dark, the lamp in the square lights, and the comms say "All four down. Now get our armour in there." You turn round and open the way for it.
- **The four are shut while the town is held.** Steel shutters and plates lie over them, and shots strike sparks, not fire. Your fire, your wing's and a bombing run's do **40%** while the wall stands, **70%** once it is open, **all** once a vehicle of yours has been in the streets; the shutters are blown off
  one after another as it goes. It never goes back. The same holds for theirs at your town. The wall, the gate, the guns and the generator take it whole from the start.
- **Who comes alone is everybody's target.** With no vehicle of yours within 300 of the wall, every gun of the town that reaches you may fire at you: three flak guns on the great bastions, two on the towers, the missile battery. Once your army is there, two of the six at a time; the rest have your side's fliers and
  vehicles to see to. In a defence your own six do it to theirs.

**How long, worked out, not flown** (the four, the generator and the way between them by the drawn plan; hull as in 5a, grown by the sector; a gun at level 3 or 4 and seekers, on the target 6 seconds in 10; nobody shooting back):

| The four broken by a pilot who flies straight there | Without this | With it, the wall whole | Then the way is opened for the army |
|---|---|---|---|
| Interceptor, sector 5; 8 | 42 s; 39 s: **that was a siege won** | 66 s; 61 s | about 3:20 more, as by the minute: **won at about 4:20 at the soonest** |
| Mattock, sector 5; 8 | 44 s; 44 s | 66 s; 60 s | the same |
| Any ship, with its army from the start | | | the wall 2:50, the square 3:20, the four by then at full damage: 4:00, with a walker 5:20 |

So the 40% is worth 20 seconds and is there to be seen; **what stops the rush is the army**, which cannot be in the square before 2:10 even if nobody stands in its way (990 to go at 9 a second, two posts, the wall, the 12 seconds). A siege stays at 4 to 6 minutes, and a rush gains nothing and loses little.

**The slow ship is not worse off.** It has the longer way to the town and the shorter one at the line: with its load of missiles (1,200 against a post's 770 at sector 5) the Mattock breaks a post or a stretch of wall in one pass, 16 seconds after it arrives, and the fast ship, there in 12, comes round again.

**If the pilot does nothing for the army** it does not get there. At 0.15 of its damage it stalls before the first post, its squads run out in 4 to 6 minutes, theirs come on, and the siege is lost, four buildings broken or not. **One pilot in any ship can bring it in:** what stands in its way are guns, a wall, dropships and a
walker, and all of them are the pilot's to break, one after another. Two ends are left open for who is short of an army:

- The four are broken and your last squad is gone: **one more squad comes, once, by dropship**, to your foremost place. "Relief's down. Last of them. Get them in."
- Section 3's other way to win stands: their squads spent and no gun of theirs left. Who breaks every gun, every vehicle and the four alone has won; that is no rush.

**The builder's limits**, beside section 10's: a good pilot who rushes the four first wins no sooner than 4 minutes and within 5 in 100 as often as one who goes with the army, no more; an average one loses at least 10 in 100 by it; the army let be loses 9 in 10; the Mattock wins within 5 in 100 of the Interceptor.
Which vehicle is in the streets and who holds the square is worked out where a post's 4 seconds are, so nothing new is asked of the step.

All else that ends a battle is section 3's.

**The wall falls** as place 4 when any stretch or the gate is broken and a vehicle of yours is through. A stretch has 400 hull, the gate 250 (all grow with the sector). Until then the army stands before it and shells it; you open it in a pass or two, or leave it to the siege guns, which at half
their damage need about a minute with two tanks beside them. An army comes in by every hole there is.

| | You see and hear (a Hegemony pilot at sector 8) | The comms | You do |
|---|---|---|---|
| 0:00 | Your iron tanks on a road. At the valley's end a pale town in steps behind its wall, four blue shafts of light over it, a dome over the upper half | "There's the town. Break the four with the lights, and get us into that square." | |
| 0:30 | The first post, a rocket rack beside it. Behind their wall a dropship comes down with their next wave | "Rockets by the post." | The post; or the dropship, past their line; or over it all to the fuel store, shut under plates, with six guns for you alone |
| 2:00 | Your army stands before the belt. Guns flash all along the wall. Shells burst on the dome and its cells light up | "We can't get through that. Wall or dome, your pick." | Break a stretch, or take the generator on its rock |
| 2:50 | A stretch and its bastion slide down into the ditch in a cloud of dust. Tanks climb the heap one behind another, and up in the town the shutters fly off | "Wall's open! Go, go!" | Clear the streets before them; the four burn as they should now |
| 3:40 | A tower on legs walks out of the haze beside the town | "Walker, by the town." | Fight it, or keep it busy while the tanks go by |
| 4:20 | The fuel store goes up; the houses round it burn; its shaft of light is gone | "There goes their fuel. The big guns are slowing." | |
| 5:20 | The hall leans, breaks at the waist and falls in on itself. Every window goes out. In the square before it your tanks stand still, and the lamp turns orange | "Town's ours. Good flying." | |

### 5d. Defence: your town

The strip turned round: place 1 is your town, place 2 its wall, 3 and 4 posts, and they start from 5. The same town, in your own navy's stone, whole when you come: lit windows, only the scars of other days on the wall.

- **They come in waves** (section 3d). A breath is when your own wave sets out and the works, if they stand, mend one broken gun of the wall.
- **Lost when the hall falls.** Each other building lost weakens your side a little, as 5a says, and costs a share of the pay (section 9).
- **Won when their waves are spent**, if you and your wing broke a fifth of their force, as in section 3; else it is lost. Your guns are weak alone and strong where you shoot.
- **What passes a whole wall:** siege guns, whose shells can be shot down; the walker's great shell, which you hear coming; great rockets, seen as they rise; and stalkers, which leap it. **Your dome** keeps the shells and rockets off the hall and the works until it bursts; it is back after 10 seconds if your generator stands.
- **Stalkers** *(Proposal)*, in the defence alone, from sector 6: one wave in three brings three of them, by the lanes only (a dropship has room for one). They leap the wall where it still stands (`stalkerleap.js`) and go for the barracks and the fuel store, so the wall is worth holding and not enough by
  itself. Nothing in the game drives one yet, and `VEHICLES` has no row for it: hull, speed and gun are for its PR.

| | You see and hear (a Compact pilot at sector 5, two wingmen with you) | The comms | You do |
|---|---|---|---|
| 0:00 | A lit town behind its wall, under you. Far down the valley a row of dust, red lamps in it | "They're coming up the valley. Don't let them reach the hall." | |
| 0:30 | Their first wave on your foremost post, your wall still quiet | | The tanks. Your guns fire where you do |
| 1:20 | The last of it burns. Quiet; engines far off; two dropships low over the sand behind the smoke | "More coming down behind them." | Go out for the dropships, or wait at the wall and mend your place |
| 2:00 | The second wave, a siege gun with it. A slow arc of light rises from behind their line | "Shells on the wall!" | Shoot the shells down, or find the gun that throws them |
| 3:00 | A shape as wide as a street comes in low over the smoke, something with legs under it. It sets it down at the strip's edge; the ground shakes as it stands up | "That's a heavy lifter. Walker with them. It'll break the wall in three shots." | Its core, while it stands up; then its knees; or its tanks, then the wall does not matter |
| 4:20 | A stretch of the wall goes. They are in the lower streets, your gun towers firing straight down | "They're in the town!" (once) | |
| 5:10 | The last tank burns in the breach. The walker, alone, turns and walks away | "They're done. It held." | |

### 5e. What falls, and how it looks after

| | It falls | After, for the rest of the battle |
|---|---|---|
| **A stretch of wall** | its middle drops first, then the ends lean in; dust out both ways, slabs down the ditch | a gap six tanks wide, torn stumps at its ends, a ramp of rubble that vehicles climb, two fires, one black column of smoke. The small bastion at its end goes with it, if it has one |
| **The gate** | the doors blow in, then the bridge drops between the towers | two burnt towers, the doors lying in the way behind |
| **A bastion's or tower's gun** | as every stand | the gun a wreck, the bastion black, whole |
| **The hall, the works, the barracks** | it breaks at a third of its height, the head slides off; 3 seconds | stumps and heaps under soot, a column of smoke, no light |
| **The fuel store** | tank after tank within a second | a black bowl; the houses within 60 are ruins |
| **The houses** | not by your shots. As the fight goes on: every quarter of the town's force lost puts one block of six or so down, the ones nearest the breach first | a side gone, floors showing, rubble in the street; some on fire |
| **The dome** | bursts, as built | its cells light where a shell strikes |

It is Cairn's way of breaking (`soup.js` `wreck`, `skin.js` `burn`): a piece is drawn once whole and once broken, both made while the planet loads, and changed for the other behind the dust.

### 5f. What it costs

| Measured on the pictures' own scenes, High, 1,728 by 1,000 at ratio 2, on the GPU's clock | ms |
|---|---|
| The front line, 60 up; 150 up | 9.2; 8.8 |
| The siege, 60 up; 150 up | 8.2 to 8.7; 7.8 |
| The Compact's town, 150 up; your own town held, with a walker | 7.6; 8.2 |
| Of that, the town, the wall and the cliffs | 0.3 to 0.7 |
| The smoke and fire (each puff a draw of its own here, as it will not be) | 0.8 to 1.7 |

The least of 36 frames of each, on a Mac busy with other work, with no HUD. So **the siege costs no more than the front line**: expect 9 to 10 of the 12, and aim for 10. The town is **one material (Cairn's), 5 draws and 100,000 triangles for the Hegemony's, 116,000 for the Compact's**, its guns and shafts apart; a wall that can break in
six places and four buildings that can fall make it some 14 draws. It takes 1 to 2 seconds to make, twice for what can break, so it is made in steps while the planet loads, as Cairn is, and its size held by a test.

**If it is more, this goes, in this order:** section 3c's list first; then the houses' roof clutter and the street's litter; then the houses behind the keep. Never the wall's depth, the terraces or the shafts of light.

**The step** is not measured: 12 guns and a dozen stands without one, and some fifty boxes to hit. PR 12 measures it before the attack is built on it.

## 6. The walkers

**Today** a walker stands on one planet in seven from sector 5 (the design said one in three; measured over 9,000 runs, about 0.1 a run), and shells something nobody can see.
From PR 6 of section 14 it stands on the desert only in a battle or a yard, and from PR 11 everywhere. That makes them about **two and a half times as common as now** (0.28 a run to 0.11, section 9), and every one has a reason.

- **When it comes:** you attack, and it walks out of the haze beside place 5 as you take their second place; you defend, or both push, and it comes with their third wave. It walks its own way at the edge of the strip and
  stops 150 behind the first of their tanks. It is one of three as now: the siege gun mostly the Hegemony's, the gantry mostly the Compact's, the keep the rest.
- **Its work**, in place of the shot over the horizon: every 17 to 24 seconds one shot at a stand, building, wall or knot of vehicles of yours, its
  line drawn for 3 seconds first: the siege gun's great shell (built, but for its aim), the keep's missiles all at one spot (built, but for their aim), the gantry's beam drawn along the ground (to make). It does 200 there and 60 to all within 30. So it is worth about one tank in 20 seconds.
- **It fights you as built**: the same attacks, knees, core and pay *(built: its hits on you by section 3's share)*. While it does, it does not shell your army, no new fliers come (as built), and flak tanks within
  400 of it fire at others *(Proposal: that fight was measured alone, and an average pilot loses one in four of them)*.
- **One rule must change: it no longer wakes because you are near.** Today it does within 250 of its middle; the strip is 520 wide, so every pilot who flies the battle would
  wake it. In a battle it wakes when you have done it 40 of damage within 5 seconds, so a stray burst does not. *(Proposal; the coordinating session asked for the fights unchanged.)*
- **Killed**, their army is shaken: it does not fire for 10 seconds and gives up its foremost place. **Left alone** when their army is spent, it turns and walks off, and the battle is won
  without it. It is never needed.
- **Yours** *(Owner: "have the walkers there"; a step of its own, late)*: from sector 7, when you attack or both push, one battle in three. It walks up the walkers' way and breaks a stand every 20 seconds or
  so. Their siege guns, fliers and walker shoot at its knees; three gone, it kneels and fires on; its core gone, it falls and your army gives up a place. It fires at nobody in
  the air. Guard it, or do not: the battle can be won without it.
- **In the defence of a siege it does not walk in, it is let down**: a heavy lifter brings it with that third wave, 150 behind their foremost place on the walkers' own way, by the ship and the rules of section 13c. *(Owner, for Cairn; here a Proposal.)* Until PR 17 has made the lifter it walks in. Where you attack it lives by the town and walks out as above.
- **What is built today:** the siege gun and the keep fight in the game (`walkerpath.js` `DRAWN`); the gantry does not yet. Battles use what there is.

## 7. The units

### 7a. One platform a navy, and a ring on it

*(Owner: "should we design a central platform that can carry a variety of different weapons?")* **Yes, and half of it is there:** each navy's tank, siege gun and flak tank already share one hull (`body` in
`breakers.js` and `lances.js`). What is new is to say so in the code, a ring on it that takes any mount, and a second, heavy hull.

| | Hegemony | Compact | Carries |
|---|---|---|---|
| **Light** (as chosen: D and E) | four track pods, a ram; 17 long, 11 wide | *(new)* a broad shield of a hull, low and folded, on four lift fans sunk in square shoulders; 17 long, 13 wide | cannon, quick guns, siege gun, rocket rack |
| **Heavy**, new | six pods, a plough, an engine house with four stacks, a light gun; 28 long, 13 wide; 330 hull, speed 6 | *(new)* the same shape, longer; 27 long, 18 wide; the same numbers | great rockets, arc gun, the shield |

- **The Compact's, drawn anew.** *(Owner: "I don't like the needle like look", then, of three: "Let's do A".)* A broad folded hull on four lift fans, light and heavy, with every weapon (`compact.js`), no point on it longer than it is wide. From the air the four blue-lit fans say "hovers, theirs" at once, whatever stands on the ring.
  The fans are sunk in armour, not hung on arms, or it would be a toy drone. The weapons are as chosen; only the ends of the Compact's cannon and quick guns are square now and their fins gone. **Fresh eyes** call the shield's folded posts "two chimneys": they should lie flat when folded, which is for its PR.
- **What it gives:** a new weapon is one part and one row of numbers, for the battle, for Cairn's attackers and for what you buy. Each navy's vehicles look like a family. Wrecks, dust, damage, driving and hitting are done once a hull.
- **What it costs:** sameness, and it is not free: a mount is still drawn twice, once a navy. So **a mount must change the outline, not only the gun**: from 150 up one is a slab stood on edge, one two rockets as long as the hull, one a fork, one two arms with a wall of
  light between them. It must also move in a way of its own, and flash in one. If two cannot be told apart at 150 up in the film, one goes.
- **In a dropship** a heavy one takes two of the three places. The Hegemony's hold is 17 by 13 by 54 and the Compact's deck 38 by 25, so a heavy and a light one fit the first; on the Compact's the heavy stands across, and there it is too broad: 27 and 13 are 40 on a deck of 38, and three light ones side by side touch (13.1 on places 13.2 apart). **So a Compact hull's shoulders slide in for the flight**, to 10 wide, and out as it leaves the deck, which is one moving part more. That needs a `heavy` place in `DROPSHIPS.hold.places` of both, a turn on the deck before it drives out, and a squad's true count wherever `SQUAD` (3) is reckoned with (`worth`, `spill`, the room left). A squad with a heavy one is one heavy and one light.

### 7b. What stands on the ring

| Mount, hull, from | On the ground | To a pilot | You see it coming | What beats it |
|---|---|---|---|---|
| **Cannon**, light, 3 | takes places; as built | its light gun, within 250 | in twos, dust | anything |
| **Quick guns** (the flak tank), light, 3 | nothing | six bursts within 450, then a rest | its guns turn to you; black bursts walk up to you | the rest between; low and close, it turns slowly |
| **Siege gun**, light, 3 | breaks bunkers, walls, buildings, from 420 off | nothing | stands still on its legs; coils light one by one; a slow glowing arc | it cannot run: 2 seconds to pack up; its shells can be shot down |
| **Rocket rack**, light, 6 | twelve rockets in a ripple over 2.4 seconds on 60 of ground, every 14 seconds | the same, at you, if you are within 350 and have hit it: three lanes, as the rocket carrier's | the slab stands up over the stern, a second; smoke | cross the lanes; hit it as it stands up, or empty: 8 seconds with nothing |
| **Great rockets**, heavy, 7 | two; each 160 to all within 35: a post's gun and bunker, most of a wall section, a knot of tanks. Then 40 seconds to load | none, unless you have done it 60 of damage: then the second is for you, and does 60. It turns slowly (0.6 a second) and flies 130 | the rails rise for 4 seconds, lamps running up them, steam; then a column of smoke | **shoot the rockets on their rails** (60 hull): they blow and take all within 45 with them. In the air: 30 hull, or turn inside it, or your flares |
| **Arc gun**, heavy, 8 | 45 to one, and it jumps to two more within 60 of it *(45 as designed: see Built)*, at half: it breaks up a knot | the same within 160: at you, and from you to a squadmate near you | the horns fill with light for 1.5 seconds, a rising whine | stay over 160; keep your wing apart; its coils stand open on its back, hit twice as hard |
| **The shield**, heavy, 5 | see below | nothing | a wall of light | |

- **Quick guns against you are the flak tank's own**: the Hegemony's has two seven-barrelled ones, the Compact's two hands of five. A second such mount would not be noticed from the seat.
- **What today's become:** the tank, siege gun and flak tank are the light hull's first three mounts, not a line of their looks changed *(since then the Compact's were drawn anew, and the Hegemony's siege gun changed as it lies flat: see Built)*. **The rocket carrier stays at its sites**, its truck and its driving with it; the rack fires by the same rule, taken out of `groundcrew.js` once and used by both.
  **The stalker stays as it is**: it walks and leaps, that is its point; a ring on it would make it a tank with legs.
- **Left out**, and why: a **mortar** (the siege gun's arc is one), a **mine thrower** (minelayers do it in the air, and mines on the ground nobody in the air would see), a **heavy cannon** (a larger tank, not a different one), a **beam** (the gantry walker's), and as in the first round soldiers, scout cars, a bridge layer, a tunnel machine.

**The shield vehicle: a wall of light** *(Owner: "not a dome"; then, of three ways, "I like shield vehicle A")*. Two arms swing out ahead of the heavy hull and hold up an upright sheet, 60 wide and 30 high, 16 before it; tanks shelter behind. It is seen at once from any height, and says by itself what to do: come from the side, from behind or from above.
From high up it hardly hinders you, and it moves the battle: your army cannot shoot through it, you can go round.

- **Its numbers:** the sheet stops shots, missiles and shells that come at its front, below its top; ships and whatever comes from behind go through. It bursts at 140 of damage in all, from you or your army, for 10 seconds, then stands again; nothing leaks back between hits. So any gun opens it, and none has to.
  A tank 30 behind its truck: from 60 up and 150 off your shots meet the wall; from 100 up at the same distance they go over it. That is the whole of the lesson. At most one in the line; the crawler's guard has its own.
- **What it is in the code:** `fireStop` in `world.js` asks `domes.js` alone today. A flat, moving stop is a second kind of the same thing (a place, a facing, a width, a height), which bursts by the same rule: not a dome with exceptions. And **who is stopped must go by side**: today all fire of computer-flown ships, your side's too, is `owner: 'enemy'`, and `fireStop` lets it through every dome that is not yours. So your army's shells would pass this wall and the town's dome.

**The bunker** stays as in the first round: a low dome of concrete with a lit gun slit, 260 hull, two light guns within 300 to one side only.

**A squad's third**, in turn: siege gun, flak tank, then from their sectors rocket rack, shield, great rockets, arc gun; the last three come with one tank instead of two.

### 7c. The command crawler

*(Owner: "yes to command crawler"; "we need to ensure the command ship is properly guarded - it should have a few defenses such as flares"; asked whether that is this one: "Yes crawler on the ground"; of the Compact's first one: "it looks a bit derpy"; of three new ones: "Do C".)* One a side, from sector 8.

- **The Hegemony's**: 63 long, on six track pods behind a plough, a bridge with its sensors laid back against it as four dark slabs, one twin flak turret.
- **The Compact's, the Citadel** (`crawlers.js`, `crawler-2.jpg`): 84 long, near five of its tanks. The navy's own hull, low and folded on four lift fans, and on its middle a keep in three steps, sloped, with dark panels of sensors let into its faces. A flak turret before the keep and one behind it, a quick gun on either shoulder, a flare rack on either flank.
  Neither has a mast. What can be shot off are parts of their own in the model already. *(For its PR: the hull is a shade too dark under a night sky.)*

It drives in with the first squads and stands **behind its side's last place, off the lanes**: theirs 150 behind place 5, yours 150 behind place 1 (in a siege, beside the town). It is **a fight of its own, a choice, never needed**: it and its guard count for no place, not for "army spent", and not among the vehicles that hold back the next squad.

| Its part | What it does | Shot off, |
|---|---|---|
| **Two flare racks**, one a flank, 120 | **six flares** as soon as **two** missiles are on their way to it and one is within 220, from the side they come from. Each burns 2.5 seconds and sets off a missile that passes within 16. Then **12 seconds** before the next | that flank throws none |
| **Two quick guns**, one a flank, 90 | at missiles within 120, one each 0.6 seconds; with none, at ships within 200 | missiles and close passes come in on that side |
| **The flak gun** on its deck, 200 (the Compact's is two of 100, before and behind) | flak within 450 | nothing over the deck |
| **Smoke**, once, at half its hull | a cloud of 40 for 8 seconds: whoever is outside loses its lock on it, and it on them (`smoke.js`) | |
| **The crawler**, 1,200 | calls the squads | **two of its side's squads never set out**, and its flak tanks and racks fire a third slower: nobody spots for them |

- **Its guard:** a shield vehicle that turns its wall to whoever hits it (it takes 3 seconds to come round), a flak tank, and two tanks that stay within 90 of it. They are four more than the twelve, so the front never goes short for them; the PR that brings them measures the step and frame again. The first time it loses a quarter of its hull, and each 40 seconds after, one lot of the fliers that is due comes to it instead of the line.
- **Every weapon has an answer to give**, and none must be bought:

| | What stands in its way | How it gets there |
|---|---|---|
| Guns | the wall, from one side | round it or over it; take the quick guns first, or stay 200 off |
| Missiles | flares, quick guns | a second salvo within 12 seconds; more than six at once; a rack shot off; or fire within 100, too near for the flares |
| Bombs and mines | the flak, as you come over | the wall has no roof; along its length, from the stern |
| Beams | the wall | nothing stops them but that, and it bursts |

- **The flares are the game's own**: `capitalflares.js` throws a capital's when three missiles come, four times a battle, 25 seconds apart. It counts only `owner: 'enemy'` missiles aimed at a part on a capital, so what throws, whose missiles count, what counts as aimed at it, from which racks and by what numbers are handed in; the rest is the same code, picture and sound. The crawler's have no last throw, as a battle is longer.
- **It pays** as eight tanks do in the shared half, a part shot off as half a tank.
- **Yours** *(Ruling: "the same holds for your own side's crawler")*: the same parts and guard. From sector 8 one lot of theirs in three, and their great rockets, go for it. Alone it holds for **at least 90 seconds** and then falls; the comms say so twice, at half and at a quarter
  ("The crawler's taking hits. We could use you back there."). Lost, two of your squads never set out. In a siege's defence it stands beside the town.

### 7d. Sizes by kind (B, built)

*(Owner, of the vehicles from above: "I'm thinking changing up the sizes so it's more clear? Right now they all seem the same size.")* They are: tank, siege gun, flak tank and rack stand on one hull. Two choices (their pages are deleted; `models.js` and `scenes.mjs` in
`docs/mockups/ground-war/sizes/` show what was built). So many times a tank's size, today's heavy hull being 1.58 (Hegemony) and 1.52 (Compact) already:

| | Flak tank | Tank | Rack | Siege gun | The three heavy ones |
|---|---|---|---|---|---|
| **A**, today's drawings, sizes only | 0.8 | 1 | 1.2 | 1.4 | 1.8 |
| **B**, the hull's shape too | 0.72, a hull a fifth shorter besides, its guns as large as today | 1 | 1.12, a quarter wider and a little shorter, a wider slab | 1.18, a third longer, three pairs of tracks or fans, a long barrel | today's scale, a quarter longer, four pairs |

- **Read blind**, one picture of a battle each, a fresh reader each time: all seven kinds are told apart in all three, by their weapons. Today: "1, 2, 4 and 5 look about the same size", the flak tank "a guess". A: two sizes, small and large; the flak tank still "a guess", and at 0.7 its guns could not be made out at all.
  B: the flak tank "fairly", named anti-air and "smallest"; the siege gun "medium-large, one long thick barrel". So a small vehicle needs guns that do not shrink with it. Nobody saw all five steps: they saw two or three.
- **The light under a vehicle** is one size today and hidden beneath a heavy hull; both choices have it as large as the vehicle, so part of what they show is the light.

**What it changes in play** (read in the code; A's sizes also flown in `warform`, sector 8, seeds 1 to 8, only what a shot meets made as large as drawn):

- **A shot meets a ball** of 0.9 of the hull's `reach`, 1.25 times that on the strip. At 1.4 the siege gun is twice the target it is now, at 0.8 the flak tank two thirds. In the siege gun's case that is right, its hull points left alone: it stands 105 behind its squad, cannot run, and is meant to be found and hit.
  The flak tank gets harder to hit just as it fires at you: give it a ball of 0.9 or fewer hull points if the bands move. In `warform` nothing moves beyond the noise of 8 seeds: 9.4 and 4.0 vehicles lost (9.4 and 4.5 today), with you marking two of theirs 7.4 and 12.8 (8.4 and 14.3). What a player's own guns do to each was not measured.
  For B's long hulls a ball is mostly empty: the siege gun and the heavy ones want hit boxes, as the crawler has.
- **At Cairn, not now.** The Hegemony's hold is full: 17 wide and 54 long, with two tanks (17 each) and a siege gun (20 long, 12.6 wide). At 1.4 the siege gun is 17.6 wide and 28 long. The Compact's deck takes two tanks and a siege gun at 1.4 with 0.3 to spare of 38.2, which is none. So the sizes go on the strip only, by one number a kind beside `LARGER` (`groundwar.js`):
  Cairn's drop ships, its `basebands*` and `dropshipmodel` are then not touched. B's hulls would need a second drawing kept for Cairn, or smaller squads there.
- **Driving.** Beside each other it is close (`BESIDE` leaves 25 on the strip, 28 with a heavy one): in A a Compact siege gun and a heavy one need 24.5, two heavy ones 26.6; in B 23 at the most. Behind each other there is not: one stops 25 behind the middle of the next (34 for a heavy one), and a tank behind a siege gun needs 24.5 today, 29 in A, 31 in B, behind a heavy one 31 in A and 33 in B. `AHEAD` has to go by the length of both. `ROOM` (36, setting down) for a heavy one too.
  The command crawler stands 300 and more off the lanes, its guard 66 and more from it: nothing changes. Nothing of this kind walks or rides with the great walkers.
- **The wall of light** is sized by the battle, not by its vehicle. In A the arms grow, so the wall must: 87 wide and 43 high instead of 75 and 37, which hides a tank 40 behind it from higher up and stops more. In B the arms are today's, and so is the wall. Still one tank behind it.
- **Great rockets**: what is hit on the rails (`pairAt`, `meetsPair`) goes by the battle's size as well, and would go by the vehicle's; in B `RAILS` itself is longer.
- **Wrecks** are no cover: a vehicle leaves nothing solid. The burnt hulks on the ground are drawn from the same models, so they follow by themselves.
- **Tests**: `groundwar`, `walloflight`, `greatrockets`, `rocketrack`, `warcrawler`, `lightvehicles`, `wararound`, `wreckage`; `HULL` in `groundwarkit.js` (one size for all) by kind; for B `groundkit` and `modelcheck` too, and the 29 moving parts a model may have.

**B, on the strip only.** *(Owner, 28 December: "Let's do B for the ground units.")* Built: see "Sizes by kind" under Built.

### 7e. Colours (3 of three choices, built)

*(Owner, 28 December: "Let's do B for the ground units. Maybe it's the fact that there's so much of blue or orange that make it seem so blended?")* Yes, and most of it is not paint: it is the pool of light each vehicle stands in.
The two choices not taken are deleted, their drawings with them; `scenes.mjs` in `docs/mockups/ground-war/sizes/` still takes the same pictures of the game (`battle`, `far`, `mixed-rocky`, `mixedfar-ice` and the like).

**What the blue and orange are made of**: B in the battle's moment, one thing left out at a time, the share of the picture that is clearly blue or clearly orange (6.57% and 0.70% as it is):

| Left out | Blue | Orange | |
|---|---|---|---|
| The pools under the vehicles | 4.34 | 0.21 | a third of the blue, 70% of the orange |
| The lamps on the masts | 4.70 | - | two lamps, off by themselves: they join nothing |
| The shield's wall and the shots | 5.22 | 0.70 | all of it the wall |
| The paint on tips, fans and stripes | 5.72 | 0.48 | an eighth and a third |
| Lamps, coils and engines | 6.29 | 0.69 | next to nothing |

So the pools matter most, and they are the only one of these that covers a hull's outline and runs into the next one's.

- **1, no pools.** A dark shadow the shape of the hull, a thin line of its side's light round it. The outlines are back; every hull of a navy is still the same white or grey with the same tips, and the line looks a little like a chosen piece in a board game.
- **2, a tone for each kind.** 1 without the line; hulls in tones of their own (tank as today, flak tank dark, rack green-grey, siege gun sand, great rockets lilac-grey or green-grey, arc gun slate), the side's colour in one broad band over the stern's roof, no coloured tips. Calm, but dull:
  the weapons are what tells a kind, and they are now the darkest thing on it, and in smoke the Hegemony's sink into the ground.
- **3, a colour for each weapon. The pick.** Hulls stay near today's tone (the Hegemony's a step darker, so that pale is a friend's or a foe's too), and what stands on them has paint of its own, the same in both navies: flak guns pale yellow on a mount in the side's colour (the one with hardly any hull to show it), rack dark with white rockets, siege gun black with a white muzzle, great rockets white with red heads, arc gun black with violet coils, the shield's arms dark; the tank, the plain one, is all its navy's.
  The side's colour is a broad band over the stern and a stripe over the bow (you mostly meet the enemy head on, and there the weapon hides the stern), lit a little, and its engine's light on the ground behind it. None of the weapon colours is near blue or orange. Far off, where outlines are lost, a weaker light all round comes in again (the Hegemony's from 320 to 640 off, since orange sinks into dust, the Compact's from 380 to 900).

The posts' guns and bunkers have the thin line of 1 in all three. Masts, walls and shots stay as they are.

In that same moment the clearly blue and orange shares are 5.09% and 0.34% in 1, 4.69% and 0.16% in 2, 5.15% and 0.42% in 3 (6.57% and 0.70% today): 3 has about as much colour as 1, but it lies on the hulls and not between them.

**Read blind**, one picture at a time, by two fresh readers (the first saw 3 as it was first drawn). Both counted all 17 vehicles of the battle and all 14 of a mixed crowd right in every choice, but for one stray, and told right whose nearly every one was; close by, "side is instant" in today's, "sides clear" in 3.
Which kind, close by: 16 of 17 named right in 3, 14 in today's and 14 in 2. By their own ranking 3 first ("purple arc, red rockets, black barrel ... name the kind at once", "crisp; least dull"), then 2 ("kinds differ ... muted and somewhat dull"), then today's ("samey ... like pieces on a board"), and 1 last ("nearly all alike white lumps ... dull and toylike").
Whose it is: today's pools first, 1 next, 3 after it, 2 last. From far (190 up, 460 off) kinds are mostly guesses in all of them, a little better in 3, and in 3 "blue told at once, orange slower and lost in dust". So the Hegemony has a wider and brighter band in 3 than the Compact, a brighter light behind, and gets its light all round sooner; that last came after the readings and only I have looked at it.
The flak tank first "belonged to neither side at a glance"; hence its mount in the side's colour. The small ones still "look toylike" to a reader, in every choice.
3 mixed close together was looked at on sand, on green rock, in the forest's mist and on ice, with smoke over part of it: whose is whose holds on all four.

*(Owner, 28 December: "colors pick 3.")* **Built**: see "Colours, choice 3" under Built.

## 8. The walker yard

*(Owner: "a walker yard too with some ground defenses that is anti air".)* Always in the rival's space, on any ground but the ocean and the Bloom's; a level place 560 across, made as a site's pad is.

| In it | |
|---|---|
| **The cradle**, 800 hull: break it and the yard is done | a frame between the two cranes with a half-built walker hanging in it |
| **What holds it shut: two halls, two cranes** | halls 700 hull, 90 long; cranes 350, 110 high |
| Fuel, in two rows | not needed; each blast does 200 within 60, and one stands by each hall |
| Anti-air, in a ring 230 to 300 out | three flak guns and two missile batteries (four and two from 10), about 310 from one to the next, as built (110 and 130 hull) |
| Two flak tanks, from 6 a rocket rack | on patrol round the ring, on lanes |
| A radar | see below |
| One finished walker, asleep | kneeling between the halls, its lamps out |

- **Low flying pays.** While the radar stands, whoever is over 60 above the ground within 900 is seen: every gun is laid on them, and the flak tanks come to that side. Under 60 only guns within 200 see you.
  Break the radar and the ring fires on its own sight, as far as 350, at whoever is over 60; under it, still 200. *(Proposal: a new rule for this place alone. A radar elsewhere only steadies guns and calls fliers sooner.)*
- **The walker sleeps until the yard has had enough.** Each building broken is one step, your first hit on the walker one (the rest none), each full minute since the first shot one. At one its lamps come on; at two a horn
  sounds and steam stands about its legs; **at three it gets up**, which takes 8 seconds.
- **Asleep, its core is open** and its knees are not needed: they are servicing it. So a pilot who goes for it at once can do much of the fight before it stands, with the whole ring firing. Up, it is
  the walker as built. It pays the same either way.
- **Cleared** when the cradle falls; the sleeping walker is not needed. Then the gate opens. Two to three minutes.

*(Owner: "we need to somehow prevent the user from just gunning the objective and win it right?")* First drawn, the yard was won when four buildings fell, and a pilot who flew straight at them had it in 26 to 30 seconds. There is no army here to wait for, so the yard has a cure of its own *(Proposal)*. Nothing is ever shut; each thing broken makes the next one easier:

| What you hit | How much of your fire it takes |
|---|---|
| A gun of the ring, the radar, a fuel tank, the walker | all of it, always |
| A hall, a crane, the cradle: under steel shutters while the ring holds, as a siege's four are (section 5c) | 40% until two guns of the ring are gone, 70% until four are, then all of it. From sector 10 the ring has six, and the same counts hold |
| The cradle, beside that: its four arms are held by the halls and the cranes | 10% with all four standing, 20% with one gone, 35% with two, 60% with three, all with four |

- **What you hit gives you away**, at any height, for 8 seconds after your last hit on it, to every gun within 350 that it wakes: **a hall, a crane, the cradle or the sleeping walker wakes the whole ring**; a gun wakes itself and its two neighbours, the far side of the ring stays asleep. So low flying pays on the way in and while you thin the ring from any point of it, and does not hide who is at work in the middle.
  You see and hear it: the yard's lamps go red and a siren climbs while the ring is awake, and they go back to white as it loses you. Once in the comms: "They've lit us up! Every gun in the ring has us." The radar and the fuel wake nobody.
- **You see it.** Each gun that goes puts out a line of lamps from it to the halls; at the second and the fourth a row of shutters drops off. An arm of the cradle swings away as its hall or crane falls, and the walker in it sags. The comms, once each: "Those shutters are holding. Thin the guns out." "Two arms off that cradle. It's open enough to hurt."

**Worked out, not flown** (`node tests/tools/yardpaper.mjs`; as in 5c: hull grown by the sector, a gun at level 3 at sector 6 and level 4 at 8 with seekers, on the target 6 seconds in 10, nobody dodging). *Gun-seconds* are the seconds each living gun of the ring sees you by the rules above, added up, from where you are at each moment. Low is under 60, high over it.

| Seconds; gun-seconds low, high | Interceptor, sector 6 | Interceptor, 8 | Mattock, 6 | Mattock, 8 |
|---|---|---|---|---|
| Straight at the four, then the cradle | 112; 385, 561 | 95; 325, 477 | 99; 342, 496 | 84; 281, 422 |
| Two cranes, then the cradle | 110; 404, 550 | 92; 333, 460 | 96; 331, 480 | 81; 278, 403 |
| Only the cradle, nothing else | 280; 1,057, 1,399 | 235; 886, 1,176 | 244; 908, 1,221 | 203; 748, 1,014 |
| Two guns, the four, the cradle | 77; 152, 245 | 65; 127, 207 | 69; 129, 226 | 59; 104, 195 |
| **Four guns, the four, the cradle** | **73; 51, 124** | **65; 47, 116** | **70; 55, 140** | **63; 49, 132** |
| The radar, four guns, the four, the cradle | 77; 56, 81 | 67; 52, 76 | 71; 58, 93 | 63; 51, 87 |

- **A rush takes a third to a half longer than thinning the ring first, and meets six to seven times the fire low, three to four and a half times high**: three to five guns on you all the way, against one or two at the most. Low does not save it: a low rush still meets twice to three times what a pilot does who thins the ring high. Slower and riskier, and still a way.
  Without the rule that a hit gives you away, a low rush came out at a fifth of a high one (`--off`: 122 against 561), which is why the rule is there.
- **Height is a choice with a price.** Who thins the ring low meets less than half the fire of who does it high. Who flies high should break the radar first: a third less. Who flies low can leave it alone.
- **The two ships** come out within 15 seconds of each other in every way but the cradle alone; the Mattock breaks a gun in one pass and is slow between them.
- **The sleeping walker** is up before the cradle falls, whichever way you go: four buildings, or two and a minute, or three minutes.
- Paper leaves out dodging, turning back in, the flak tanks and the walker. I reckon 65 to 80 seconds here are about two minutes flown; only flying it will tell.

**Its builder holds:** an average pilot who wins takes 2 to 3 minutes in the middle flight (if less, the hulls grow; no share goes under those above); a good one who goes straight for the four with the ring whole is lost, or out with under a quarter of the hull, in half the tries, low or high *(a limit to build to, not a result: paper has no hits in it)*; who breaks two guns first wins at least 20 in 100 more often; the Mattock within 5 in 100 of the Interceptor.

- **By the minute:** *0:00* "Walker yard. Stay under their radar." You come in along a dry valley at 40 up, cranes over the ridge with sparks falling from them. *0:20* the radar turns on its mast, two seconds of guns.
  *0:40* the first flak gun on the rim, its neighbours swinging round. *1:00* the second; shutters drop off the halls. The first hall, its doors open, a leg lying in it; a siren, every lamp in the yard red; the fuel by it goes up. A horn. *1:30* a crane folds, an arm of the cradle swings off. "Sleeper's waking." *1:50* steam, a groan, it stands.
  *2:30* the cradle gives and the half-built walker comes down through it. You leave with a walker shelling your tail, or you do not leave yet.
- **What a wrecked yard means later** *(Proposal)*: **the next ground battle against that navy has no walker of theirs**, in this run or a later one, and its card says so: `No walker: you broke their yard`.
  It must outlive the run: one run in two meets a battle, and few meet two, so "later in this run" would seldom come true. One mark for each navy on the save, spent by the next battle that would have had one.

## 9. How often, and pay

**How often.** From sector 3, on desert, rocky, ice and lava that the Bloom has no part in: 57% of the planets a navy's pilot flies to. Drawn on a stream of its own, after everything else.

| | Its share | Battles a run of 4 to 10 sectors | A run of 8 to 14 |
|---|---|---|---|
| Your space (defend) | **every one** | 0.12 | 0.21 |
| The rival's (attack) | **two in three** *(told to the owner)* | 0.30 | 0.50 |
| Open (both push) | one in three | 0.05 | 0.08 |
| **All** | **one planet in three** | **0.47** | **0.79** |
| Of them with a walker (from sector 5, all but a wrecked yard's), reckoned by the same share | | 0.25 (a walker today: 0.11) | 0.58 (0.25) |
| A walker yard (from 6, one in three of the rival's planets with no battle), reckoned | one planet in 40 | 0.03 | 0.08 |

Measured over 1,500 runs of each navy and length, a card drawn at random at every warp, no battle where the run is owed a boss. Cards with a twist are counted in; without them it would be less.

- **Your own space always**, or a defence would come once in 20 runs: only one planet in seven a navy's pilot flies to is their own, and one in eleven has the ground. *(Proposal)*
- **The map says it** before you choose, by one new mark under the planet and a line: `Front line: attack`, `Siege: defend the town`, `Walker yard`. Warps offer two or three choices, so a pilot who wants a battle finds
  about twice as many as the table has.
- **Front line or siege:** from sector 4 half each in the rival's and your space; open space always a front line.
- **Every other planet** is as today, but for walkers.
- One run in two sees a battle. The first round had one rival planet in three, which made it two runs in three without one.

**A real fight in space first, always.** *(Owner: "as a sector (where we fight above in the galaxy, then fly down onto the planet for the ground war)".)* A front line or a siege met as a sector always has a fight above its planet before the way down
opens: never none, and never one thin wave. This takes the place of the first round's "one space wave at most". *(Proposal, for the step that deals the sectors:)* two waves of the sector's own size, or its one where that is a fleet battle, and no boss in orbit, or a sector would take
12 minutes; the battle below is the big fight there and pays like it. It leaves the row of boss-less sectors as it was, as an objective does (`bosslessAfter`), is never dealt where the run is owed a boss, and counts 2 for mastery as a boss sector does. A card's twist is met in the
space fight. That step counts bosses and money a run (`tests/tools/clears.mjs`, the boss odds tests, `economykit`): if a band moves, the boss stays and the fight above it with it.

**Pay**, in credits, beside the sector's own clear, 50 times the sector and 100 (`CLEAR_BONUS`, `SECTOR_CREDITS`; 350 at 5):

| Sector | A planet today, its boss counted 55 times in 100 | A ground battle at the most: 1.5 of a middle boss | What a pilot who wins usually gets | Its walker, as now: half a boss | An attack on Cairn |
|---|---|---|---|---|---|
| 3 | about 410 | 488 | **390** | | |
| 5 | about 590 | 675 | **540** | 225 | 750 |
| 8 | about 930 | 1,200 | **960** | 400 | 1,350 |
| 12 | about 1,350 | 1,900 | **1,520** | 634 | 2,150 |

- Half is for winning (in a siege's defence an eighth of that half less for each building of the three that is lost); half is shared over their vehicles, stands and dropships, for each that you or your wing destroy (`payForce`, as at Cairn). What your army destroys pays nothing but counts: about two fifths of it, hence "usually". The combo does not multiply it.
- **The yard** pays as today's targets do, and its walker as a walker.
- **Losing an attack, or a push in open space,** is treated as a fleet battle lost is today: the gate opens and the run goes on, and you keep what you were paid for each thing you broke; but there is no half for winning, no clear pay, no supply drop, no mastery or standing. *(Ruling: the owner is told losing never ends
  the run, and sitting out must not pay.)*
- **The war's line:** a battle won counts as a rival's sector cleared (5 of the line's 100; 2.5 in open space). An attack lost moves nothing. Each has an outcome of its own in the run's books, or a lost attack would count as a sector cleared.
- **Losing a defence costs more pay** *(Owner: "Yeah cost more pay")*: all of that, **and half of what you were paid for in that battle**. Nothing else: the war's line does not move for it, the next sector is no harder, the run goes on.
  It is taken from the shares this battle has paid, kept as a sum of their own as they are paid. Not from `sim.score` since it began: that has the walker's pay and every flier's in it, and those stay yours. So you never leave with less than you came with.

| Sector | Won, usually, with the clear pay | An attack lost | **A defence lost** | What losing the defence cost you |
|---|---|---|---|---|
| 3 | 390 + 250 = 640 | 100 | **50** | 590 |
| 5 | 540 + 350 = 890 | 135 | **70** | 820 |
| 8 | 960 + 500 = 1,460 | 240 | **120** | 1,340 |
| 12 | 1,520 + 700 = 2,220 | 380 | **190** | 2,030 |

  (A pilot who loses is reckoned to have broken two thirds of what one who wins does.) The comms say it once, in words: "The town's gone. They'll pay you half for that." The run's books show the line `Lost the town: half pay`.

## 10. Reading it, sounds, numbers

**Whose is whose**, from 60 to 400 up, with no marks over units:

| | |
|---|---|
| Colour | the navies' own: pale stone and blue, or iron and red. Each vehicle has its side's colour in two bands across a calm hull, and a weapon in its kind's own paint, whoever's it is (section 7e) |
| Fire | the Compact's blue, the Hegemony's orange, and each weapon its own shot ("Built", PR 3b). It comes in exchanges at two or three places, with lulls, and crosses the line, never along it |
| Direction | armies face each other, dust behind them |
| Masts | 25 high, a lamp in the holder's colour, and a thin smoke of that colour from a post that is being fought over |
| Ground | black where the line has been: burnt patches and wrecks stay for a minute (12 at once), so what lies behind the line is darker |
| Radar | ground marks as now, each side's own; the line as one broken line across it |
| Bar | one: five small marks at the top, in their holders' colours, the line as a gap between them, where a planet's targets are counted today. In a defence the hall's hull under it |
| Bracket | as today, on what you aim at. No arrows for vehicles; one for a dropship coming down |

**A wave** is told once in the comms as its breath begins, and seen as dust along the haze (section 3d). The bar does not count waves.

In the middle of the screen only what is about to hit you: missiles, the walker's great shell at you. All else in the comms, each line once, at most one in 8 seconds.

**Told in how to play:** one page in the field guide's planets part (`encounterpages.js`): "Two armies fight for five places. Break what holds a place and your side takes it. Your guns fire at what you hit. Left alone, you lose." and a page each for the bunker,
the shield, the rockets, the arc gun and the crawler. The first battle of a save says the second and third sentences in the comms.

**Sounds:** most are there (tank shell, mortar, flak, dropship, walker, dome). New: a low rumble of guns under the whole battle, louder near the line (one loop, two layers); engines that rise from the haze before a wave; a horn when a place falls, high for yours, low for theirs; the yard's horn, siren
and hammering. No voices of soldiers.

**What truly fights and what is only drawn.** Every vehicle, ship, stand and shot on the strip and over it is truly there. Scenery (section 3c) is drawn. No fight is worked out by sums, so nothing can differ from what you saw.

| | At most | |
|---|---|---|
| Vehicles | 12 a side, a heavy one two; from sector 8 a crawler a side and its guard of 4 beside them | Cairn: 12 in all |
| Their fliers; yours; dropships; your wing | 8; 4; 2 of theirs and 1 of yours, never within a breath's fliers; 4 | Cairn: 8; the Beacon's 3 (8 more when the Hangar comes); 3; 3 |
| Stands with a gun | 12 | Cairn: 26 |
| Walkers | 1 of theirs, later 1 of yours | |
| Only drawn | section 3c's table: all that has no gun that can hurt you | |
| Beyond the strip | only drawn: the war's smoke, flashes and tracer (`farwar.js`) stand where the line would go on, both ways, so it does not end at the hills | |

- **Step:** a vehicle takes 0.02 to 0.06 ms a step, the whole of Cairn's fight about 1 ms (measured on a busy Mac). That was without Cairn's own ships, whose Hangar is not on sale yet, so only the Beacon's three flew. Twelve more vehicles are 0.3 to 0.7, the crawlers' guards up to 0.5, four friends about what the 14 guns fewer give back: 1.3 to 1.7 ms, more from sector 8. **The limit is Cairn's: twice the busiest boss's.** The test is `baseperf` for a battle. Over it, 12 a side
  becomes 10, and vehicles more than 900 from you look for a foe half as often.
- **Frame:** 9.5 to 10.5 of the 12 allowed on High, section 3c has the measure and what goes first.
- The lit panel is part of the model; masts, bunkers and wall sections are one draw a kind. No new light casts a shadow.

**How hard.** No band covers an ordinary planet, so nothing would notice a battle that is too hard. It gets limits of its own, held by scripted pilots in a tool like `tests/tools/basefight.mjs`. Cairn's pilots (`tests/basepilots.js`) are written round its tower and wall, so the battle needs hands of its own; the flying they share. No band that is there may move.

| At sectors 3, 5, 8, 12, each role, front line and siege | Limit |
|---|---|
| Never fires, circling, alone or with a full wing | loses 9 in 10, in 3 to 7 minutes |
| Weak, average, good: wins | 60, 80, 93 in 100 at least; the average at most 95 |
| An average pilot's length, when it wins | 4 to 6 minutes in the middle fight, 8 at the most |
| An average pilot's lowest shield and hull, walker let be | 35 to 65% in the middle fight |
| The army's own share of what falls in that fight | 25 to 50% |
| Only bombs stands; only hits vehicles; never under 300 up | wins 65 in 100 at least, average |
| Only fights fliers, average | wins 60 in 100 at least, by the bombing runs |
| The scenery's chances (section 3c) on and off | the same wins, within 3 in 100 |
| The crawler left alone; broken first | wins within 8 in 100 of each other |
| Its flares: a pilot with missiles alone, good | breaks it in 90 seconds at most, every first missile |
| Every stock ship with each first gun, good | 80 in 100 together, none under 50 |
| Walker fought, average | wins it as often as `walkerbalance` asks, 5 in 100 fewer at the most |

The yard has the siege rows' ships and guns, two orders (walker first, walker never), and high against low: a pilot who thins the ring under 60 loses at least a third less than one who does it above.

## 11. Pilots of other colours

| Pilot | First | Later |
|---|---|---|
| Compact, Hegemony | all of it | |
| No side | planets as today, without a walker | **hired**: in a navy's space the other navy attacks and you fly for it; on their border you are with whoever pays, drawn. The same battle, so a small step |
| Bloom | as today, without a walker; their own ground keeps the landing force and its bands | the brood as an army: a project of its own |
| Rogues | their space is open space: a front line between the navies there. They have no army | |
| Planets the Bloom holds | as today | a navy's line against the Bloom's creatures: the most tempting of all, and a second set of units |

## 12. What is shared with Cairn, and must be pulled apart first

**One system in the end, not two alike.** The attack on Cairn runs on the same code, and fights to the last bit as it does today (`tests/tools/simtrace.mjs` against main, once it flies one, and `basebands*`), until a later step gives it new vehicles on purpose.

**Shared as they are:** `dropships.js` and `lander.js`, `bossquarry.js` (`markFor`), `stalkerleap.js`, `smoke.js`, `fallen.js`, the vehicles' models and dials, `extraGroup` and `roleMix`. (`farwar.js`, `fallen.js` and `raidersahead.js` are in `src/render`, `walkerpath.js` and `walkergait.js` in `src/gen`, `stalkerleap.js` in `src/gen/shipkit`.)

**To be freed from the base first:**

| | What ties it to the base | To do | PR |
|---|---|---|---|
| `vehicles.js`, `baseplan.js` | `openAt`, `middleOf`, `laneOf`, `stopShort`, `laneFor` read `WAYS`, `SPOTS`, `LOTS`, `FILL`, `TOWN_FOOT`, `brink`, `offWall`; `section`, `wayFrom`, `reroute`, `through` know its wall; `pick` and `JOBS` its tower, guns and buildings | driving, aiming, firing, queueing and boarding stay. The lanes and what there is to shoot at are handed in. Cairn's own part goes to `basevehicles.js`. A vehicle has a side from PR 2 on, and may be yours | 1 |
| `vehicles.js` `VEHICLES`, `shipkit/vehicles.js` | one row and one model a vehicle | a hull and a mount (section 7a): the three of today give the same rows and the same triangles | 1 |
| `world.js` `vehicleArms` | its shots already carry their side (`firesFor`). `owner: 'enemy'` is right for your army too: it is how your base's guns fire, and `'player'` would credit you and mark what they hit | only the events: `friendly` and what the sounds and colours read, by the vehicle's side | 2 |
| Your own vehicles, posts and bunkers | nothing: your base's guns are the pattern, `friendly` ships in `sim.enemies`, which hostile fire already hits (`enemyFoe`) | the same. **Not `sim.standing`**, which holds hulls that never move | 2 |
| `baseguns.js` `foeOf` | takes `sim.standing[0]` for the tower | the tower handed in | 1 |
| **Every place that asks `sim.baseFight`** | `world.js`: `ofBase` (your shots pass your own), `_hostile` (else you shoot down your own army's shells), `blast`, `solidHulls`, `tearLander`, `payForce`, `hurt`; outside it `hud.js` (the list, the ring on what you have hit), `sidemarks.js` (no marks on the ground without it), `smoke.js` (how many clouds), `raidersahead.js` (`brings`: what to build in the jump), `messages.js`, `view.js`, `main.js`, and `run.js` where a run ends or warps | each asks **whoever runs the ground fight**, one thing on `sim` that both the base's fight and the battle fill; `grep baseFight` finds them | 1 |
| `baseguns.js` `spotted`, `baseFire`, `BASE_FIRE`, `SPOTTED_FIRE`; `world.js` `hurt`, where it asks `sim.baseFight` | the base's guns | a file of its own, `spotted.js`, the two numbers handed in; `hurt` asks whoever runs the fight | 1 |
| `basefight.js` `sendFliers`, `aimRaid` and the raids' step, `RAIDS` | its tower and buildings as marks | `groundfliers.js`: the lots, the raids and their shells, with what they go for handed in | 4 |
| `baseships.js` `baseThink`, `far`, `KEEPS` | the way round the tower | the mind stays; where they gather is handed in | 4 |
| `basestands.js` | wall sections and gate on Cairn's ring | the wall in a straight line, from a plan handed in; and a side: `world.js` `standThing` makes only your own hulls, and a siege's are the enemy's | 12, 13 |
| `world.js` `fireStop`, `stopAtDome`; `domes.js` | a dome only; whose fire it stops goes by `owner` and `yours` | a stop asks its own side and the shot's side, `blast` too; then a flat, moving stop beside the dome (section 7b). Cairn's domes stop the same shots as before | 8 |
| `capitalflares.js` `createFlares`, `FLARE_RACKS` | a capital's racks and numbers, `cap.design`, `cap.crew`, only the enemy's missiles, only at parts on it | all handed in (section 7c) | 10 |
| `groundcrew.js` `rocketcarrier` | its salvo and its driving in one | the salvo apart, for the rack | 7 |
| `world.js` `payForce`, `payShare`; `bosspay.js` `battlePay`, `ATTACK_WIN` | an attack's pay | the sum and the shares handed in | 5 |
| `run.js`, `campaign.js` | what a card may be, and what a sector's outcome does | a battle's card, its boss, waves, pay and outcome | 5 |
| `farwar.js` | its front lies any way | the way handed in, with the pairs of ships | 3 |
| `walkerpath.js`, `walkerfight.js`, `walkergait.js` | a beat 450 from every target; at work on the horizon; sinks only by broken knees | a march along a lane; what it works at and what wakes it; for the yard, asleep on its knees with its core open; its side only with your own walker's step | 6; asleep 20; your side 21 |

**PR 1 is the five rows marked 1**, and nothing in it knows of a side. What runs a ground fight is one thing on `sim`, `sim.groundFight`; at first only the base's fight fills it. Everybody may ask it `over`, `by`, `brings`, `worth`, `spill`, `settle`, `dropsLeft()` and `vehicles` (the HUD's goal line counts both), whether a ship is of it, what of it is solid, and what a hit of yours marks; `down`, `towerShare`, `stands.tower` and `ships` stay the base's own, and who needs those asks `sim.baseFight` still.
`createVehicles` is handed its ground as one plan: the lanes (points, with where each may stop and what may close it), and a list of what there is to shoot at, each with its place, its kind and whether it still stands; Cairn's comes from `basevehicles.js`. A vehicle's `side` goes in with PR 2, the first to need it.
**The proof has to be made first:** `tests/tools/simtrace.mjs` flies no attack on Cairn today. PR 1 begins by adding six, both navies at sectors 5, 8 and 12, traced on main; then the code moves. They need **a length of their own, 200 seconds**, for the tool flies 40 and no vehicle drives before about 47; and **a pilot who hits things** (`tests/basepilots.js`, its average hands), on a base with guns and walls, or `spotted`, breaches and squads are never compared.
A test counts that each of the six has had a squad ashore, a hit of yours that guns followed, and a wall down.

The strip's own drawn front, `basestands.js`'s `BODIES` and `standsOf` (they throw on a building without a row) and `raidersahead.js` are touched by whoever adds a building or a vehicle.

**New, for both:** `src/sim/waves.js` (section 3d), which takes the place of `FIRST`, `WAVE_GAP` and `REST` in `basefight.js` and of its call of `landingWaves` (that one stays in `dropships.js`, the Bloom's landing force uses it); and the heavy lifter (section 13c).

**New:** the line and its five places, armies of your own side, the strip. `src/gen/battlefield.js` (strip, places, lanes, ground eased and torn), `src/render/battlescene.js` (section 3c's drawn things), `src/sim/groundwar.js` (places, squads, winning, pay), `src/render/groundwar.js`, `src/gen/yardplan.js`. `world.js` only makes, steps and pays it, as with `basefight.js`.

## 13. These forces at Cairn

*(Owner: "these ground forces can also apply to defending Cairn".)*

### 13a. Those who come, in waves

*(Owner: waves "for the defending as well".)* Today's attack is 4, 6 or 8 dropships at sectors 5, 8 and 12, one and then two at a time, each lot 48 seconds after the last is gone or 100 after it came, on three landing grounds 260 to 304 off the wall. What changes:

| | Today | With waves |
|---|---|---|
| How many | 1, then two at a time: 3 to 5 lots | **three**: 4 dropships are 1, 1, 2; 5 are 1, 2, 2; 6 are 1, 2, 3; 7 are 2, 2, 3; 8 are 2, 3, 3 |
| Between them | 48 seconds after the last is gone, or 100 | the same: **that is the breath**, now said, and no fliers come in it either |
| Where | any ground, two together on different ones | **the first of a wave on one of the three near grounds**: its squad makes the hot line. **The others about 25 seconds later on the quietest ground**, the one with fewest of your standing guns in reach, never the first's |
| Grounds | east, north, west | **two more, far out**: north-east (336, -497) and north-west (-225, -556), 345 off the wall. The land there is level within 4 and bare *(measured)*. In reach of 380 there stand 4 and 2 places for guns, against 5, 6 and 5 at the near ones |
| How long | 145, 213, 282 seconds (a middle won fight) | 130 to 170, 180 to 230, 220 to 290 expected; to be measured |

- **The first comes at 20 seconds, as now.** At most three dropships at once and 12 vehicles, as planned, so frame and step stay. The raids of their fliers go with the waves, as many in all as today (`RAIDS`: 8 at sector 8, 10 at 12): where a wave has fewer lots than there were, it takes two.
- **Told as the breath begins:** "Second wave." Which grounds is the Radar station's to say, as today (`knownOf`): with level II the line goes on "North and north-east." Level I still tells how many dropships, level III that an attack is coming a sector sooner (section 13b says how); the size on the card tells everyone the kind of fight, not the count. The line is 48 seconds' warning, which is also what lets your own vehicles be there in time (section 13d).
- **Fly out and hunt them, or not.** Most now come down in a shield that fails for good as they open, so out there you do most by meeting the vehicles as they leave the ramp. Behind you the first squad is at the wall meanwhile. Staying must win as often, within 5 in 100.
- **They take the new mounts** by the sector, a little later than on the front: rocket rack from 7, the shield from 8, great rockets and arc gun from 9; no crawler, for it would stand in reach of your guns. Three vehicles a dropship as now, a heavy one with one light one. The light ones come first, the heavy ones with the last wave.
- The two new grounds need a row each in `LANDINGS` and a way each in `WAYS`, which join the ones that are there. All limits of `basebands*` hold as they are; if one does not, fewer come.

### 13b. Three sizes of attack

*(Owner: "can we have varied level of attack? ... So it's not the same length or difficulty"; on this table: "Yeah that would work". The figures are first guesses. How often each comes is below.)*


| | **Raid** | **Assault** | **Siege**, from sector 8 |
|---|---|---|---|
| What it is | fast light things: tanks and flak tanks, no guns that outreach your wall | today's attack (13a) | heavy vehicles, the shield, great rockets, dropships in numbers, a walker (13c) |
| Waves | 1 or 2, a breath of 25 seconds | 3, a breath of 48 | 4 or 5, a breath of 60 |
| Dropships at 5, 8, 12 | 2, 3, 4 | 4, 6, 8 | -, 9, 12, and never more than three at once |
| Its rhythm | all on two grounds, 10 seconds apart; most of its strength is fliers, a lot every 15 to 20 seconds, through the breath too (this size alone) | the hot line, then the quiet grounds | each wave from another side than the last |
| Length | about 2 minutes | 4 to 5 | 7 to 8 |
| Everything bought, nobody firing | 23 or 24 of 24 held | **18 to 20 of 24** *(Owner)* | 10 to 14 of 24: the one to come home for |
| The usual base: weak, average, good pilot, at least | 80, 90, 95 in 100 | 50, 80, 95, as today's limits | 35, 60, 85 |
| Pay, of today's | 0.6 | 1 | 1.8 |
- **The card says which**, a word before all else: `Raid on Cairn`, `Assault on Cairn`, `Siege of Cairn`, with its pay and "about 2 minutes" *(the length because eight minutes is a promise you should know you make)*. The first attack of a save is a raid.
- **Drawn** by the attack's own fork, by the table below; the last size is one word on the save (`base.last`), so that no siege follows a siege (its share goes to the assault then). Within a size, what comes, in which order and from where goes by the attack's seed, as today.
- **The strength goes by the sector and the size alone, never by what you have built** *(Ruling, as before)*.
- **Skipped attacks** (`settleAlone`, force F is twice the dropships, the walker not counted):

| Skipped, broken on average | Raid | Assault | Siege |
|---|---|---|---|
| The usual base, sector 8 | 1.0 | 3.4 | 6.7 |
| The usual base, sector 12 | 1.7 | 5.5 | 10.6 |
| Everything, sector 8 | 0.3 | 1.1 | 2.3 |
| Everything, sector 12 | 0.5 | 1.9 | 4.0 |

  (By the code, on `basepacekit.js`'s two bases.) A skipped siege at sector 12 costs a usual base about 3,400 to mend and a full one 4,200, where an assault pays 2,150 and the siege itself 3,870. That is meant; the tower still never falls so.
- **The limit of 7 minutes** on a fight's length becomes 3, 7 and 10 for the three.

**How often they come, and how big.** *(Owner: "More often for attacks please, or make it sector based? The higher in sector we go (as well as the further we push the line, the more attacks/higher levelled attacks come?" The figures are mine, simulated.)*

*Today* (`baseattack.js`): from sector 3 a navy whose warships you hurt badly comes for Cairn two sectors on, not before sector 5, and then not again for `QUIET`, 6 sectors. So sectors 5 to 7 have one in 4, **8 to 10 only one in 14 to 19**, and 11 on one in 6: the further you fly, the less there is. *New*, two steps by what the owner named:

| | Sectors 5 to 7 | 8 to 10 | From 11 | The line well into their space |
|---|---|---|---|---|
| **An attack, one sector in** | 4 | 3½ | 3 | 3 everywhere, and never more often than that |
| Its sizes, raid, assault, siege, in 100 | 40, 60, 0 | 35, 40, 25 | 20, 40, 40 | those of the next column to the right; before sector 8 the siege's share goes to the assault |

- **The rule.** You anger a navy as today, **or by clearing a sector it holds**, for a pilot who never meets a warship would never see one otherwise. "Holds" is what the map shows as theirs (`territory.kind` is `rival`), not a border. From two sectors later, and with at least two sectors since the last attack, each sector offers one with a chance of 45, 65 and 90 in 100 (65, 90 and 90 with the line pushed), drawn by the run's own fork, until it comes.
  **What you do in the quiet counts**, which turns today's rule round (`comesAt`: "what you do in the quiet brings nothing"): with it kept, sectors 8 to 10 would have one in 5. The run holds one anger, `{ by, at }` as now, but `at` is the first sector it may come at, not the one it does: it waits from there until it is spent or the run ends; a second navy angered meanwhile waits for nothing: the first stands.
- **Each sector's draw is made one sector ahead**, at the warp into the one before, and kept on the run: Radar III tells of an attack a sector sooner (`seenSooner`), and today it reads that off a fixed `wrath.at`. So `atWarp` offers the attack if the kept draw says so, not if `wrath.at` is this sector, and makes the next draw; `advanceRun` carries an anger on that has not been spent, where today it is gone after its one sector.
- **`QUIET` stays 6 for what it also means**, the peace after your tower has fallen: the scaffolding, `fell` and the summary's "They will not be back for 6 sectors" hang on it. The 2 between attacks is a number of its own beside it, and takes `QUIET`'s place in two spots of `run.js`: after an attack skipped (`skipped`) and after one flown (`advanceRun`). Only the tower's fall (`base.js`) keeps the 6.
  So never two running, and never more than one in three.
- **The line** is one number on the save, `war.campaign.line`, from -100 to 100, 0 where the war begins (`campaign.js`); it moves once a run, as the run is banked. (`war.campaign.front` beside it is only the front's name and its places.) "Well into their space" is **25 or more towards the navy you fight**, a quarter of the way to its home. For the second side of `SIDE_IDS` the sign turns. A pilot of no side, or of the Bloom, has no line: the first three columns are theirs.
- **It is never a surprise**: a card on the route beside the others, as today, and an attack not taken is settled alone.

| 1,200 runs each, by `basepacekit.js`'s cards | Runs that end at sector 4 to 10 | At 8 to 14 |
|---|---|---|
| Attacks a run: today; new; the line pushed | 0.6; 0.8; 1.0 | 1.1; 2.0; 2.2 |
| Runs that see one | 58; 64; 72 in 100 | 94; 98; 99 |
| Runs that see a siege: new; the line pushed | 7; 11 in 100 | 31; 43 |
| **Skip every one, the usual base:** its mending, of all a run earns: today's rule; new; pushed | 3.9%; 5.6%; 7.8% | 5.3%; 9.7%; 11.8% |
| Fly and win every one: beside what the run earns | 9% more | 15% more |

  (Today's rule is counted there with the new sizes, so that only the rate differs. The new rate was run twice, by two scripts: 0.8 and 2.0 attacks a run both times; the mending is the second one's, the pushed line's the first one's, which came out a little higher.) A run is not only defending: at the most one sector in three is an attack, two of eleven in a long run, and each is a choice. **Skipping stays in the black** by far; `basepace.mjs` must hold it under 15% for the usual base, and if it goes over, a siege breaks no more than a quarter of what stands.
- **Looked at and left:** one in 6, 4 and 3. At sectors 5 to 7 that is rarer than today (one in 4), and a run that ends at sector 10 would see no more attacks than now.

### 13c. The walker let down in a siege

*(Owner: "With siege, we can even have an enemy walker carried dropped in?")* Once in every siege, with its last wave or the last but one, by the seed.

- **The heavy lifter** is a ship of its own, one a navy, about 280 long, with two light guns (`lifter.js`, `walker-drop.jpg`; *(Owner)* "Yes drop looks good"). The Hegemony's is one armoured back over four engine pods, and holds the walker in four toothed claws; the Compact's is two hulls side by side on six ringed fans, and holds it by a yoke on cables of light. The walker hangs close under it, legs tucked up. It comes in low and slow over the far edge of the plateau, **18 seconds in sight**, 60 a second, under a sound of its own that shakes the ground; one line in the comms: "That's a heavy lifter. There's a walker under it."
- **It is let down behind their line** on the landing ground farthest from where most of your guns stand, 260 to 345 off the wall. Its feet touch, the legs unfold, it stands up (6 seconds), claws or cables let go with a crack, the lifter climbs away.
- **What you can do, all by choice:**

| | What it gives | What it costs you |
|---|---|---|
| Shoot at the lifter as it comes | a third of its hull gone, and it **lets go early**: the walker falls the last 40, lies 12 seconds, and stands up with one knee broken and a quarter of its hull less, on the nearest ground to where it was | you are out over the edge, in the lifter's guns and their fliers, with the wave behind you. Shot down whole it changes nothing more: **no walker is lost with its lifter** |
| Meet it as it stands up | its core lies open for those 6 seconds | the squads beside it have flak |
| Let it come and defend | nothing to do but its knees, at the wall, under your own guns | it has its first shots |

- **Which:** their navy's own of those built: siege gun, Keep, and the Gantry when it lands.
- **Its strength:** half the hull it has on the planets (knees 80, core 360, before the sector's share), its attacks on you as they are but half as often, for the fight is already full: no new lot of fliers while it fights you, as built. Aim: an average pilot brings it down in 60 to 90 seconds of trying.
- **What it goes for:** every 20 seconds one great shot, its line drawn for 3 seconds first: the outer guns and wall sections before it, then the domes, then the tower. At the tower a shot does so little that the walker alone would need more than four minutes; it is the open wall that hurts. Hit it (40 of damage in 5 seconds) and it turns on you, one shot in four on a squadmate.
- **Your base helps a little**: its guns and vehicles do to it what they do to all (0.65 at what you hit), at its body alone. Its knees and its core are yours and your wing's.
- **Does Cairn's ground let it walk? Yes** *(measured: `placeGait` on `topAt`, every 30 along ways round the wall, for all three)*: **1,800 long at least, from the west ground round by the north to the east one**, with its middle 125 off the wall and off everything that stands outside it, exactly as on the planets, and every foot 12 or more inside the brink. No place was ever too steep.
  It can stand on all three near grounds whichever way it faces. The south it cannot pass, where the runway takes the land. So it walks that arc, at 9 a second: from the north ground to either side takes 80 to 100 seconds. It never steps over the wall. **Trees were not counted**: on its way they must fall, or be left out as they are by the landing grounds.
- **What must be made:** `walkerpath.js` draws a beat on natural ground from where you arrive; here the arc is laid once, by hand, in `baseplan.js`, and a test stands all three kinds along it. Folded legs and standing up: `walkergait.js` has kneeling (`sunk`, `low`); hanging with its legs tucked up, and the way back up, are new.
- **Never a must.** The tower held and every squad spent wins, and the walker turns and walks off over the edge, to be picked up. Killed, it pays half of what one on a planet does.
- **Cost:** the walker 0.6 ms of a frame on a full Cairn's 7 to 8.7, the lifter less and only while the walker is folded: **7.6 to 9.3 of 12**, to be measured. The step was not measured: it must stay under twice the busiest boss fight's, as Cairn's does. If it does not, the wave it comes with is one dropship smaller.
- **The siege's figure holds with it in**: everything bought, nobody firing, about half.

### 13d. The Garage, and the vehicles you own

*(Owner: "a new building called Garage that holds the vehicles with its own upgradable capacity. Garage can fix the vehicles too (another upgrade)".)* A tenth building inside the wall, by the west gate. **Its vehicles have places of their own: they take none of the defences the Homes allow.**

| | I | II | III | Beside it |
|---|---|---|---|---|
| **Garage**: places | 2 | 4 | 6 | a heavy vehicle takes two |
| Its price | 2,000 | 7,000 | 18,000 | the Power station: 1,500, 5,000, 13,000 |
| **Repair bay**, bought apart | with the Garage | 3,000 | 8,000 | section 13e |

You buy a vehicle by its mount, in your side's make (the Bloom's and no side's pilots choose either navy's, as with ships). Level II and III as every defence: 1.5 and 3 times the price, a quarter and a half more hull, 15 and 30% more fire. Six places at III, both upgrades whole: about 65,000, an eighth on top of all the rest.

| Vehicle | Price | **Shoots** | What it does for you |
|---|---|---|---|
| Tank | 500 | **ground**, and a little at what flies low | stands in their way; the field gun that moves |
| Flak tank | 600 | **air** | goes with the others and keeps fliers off them |
| Siege gun | 700 | **ground** | shells what gathers at a landing ground, from the wall |
| Rocket rack | 900 | **ground** | twelve rockets on a squad as it drives off its ramp |
| Shield, heavy | 1,500 | **neither** | its wall of light before the others, on the side the squads come from |
| Arc gun, heavy | 1,600 | **both**, near | breaks up a knot; strikes a dropship that has landed by it |
| Great rockets, heavy | 1,800 | **ground** | two a fight for each landing: a squad gone, if you have hit it |

- **Own as many as you like, of any make** *(Owner, of all defences: "we can buy as many as we want of each type, and put it on any slot"; "Agreed on the inventory")*. The places limit only how many stand ready: whole vehicles wait in the store, cost nothing there, and change places with those in the bays between attacks. The store itself, for guns, vehicles and ships alike, is a design of its own that comes later; until it is there the Garage sells no more than it has places.
- **When buying, the first word on the card says what it shoots**: `Ground`, `Air`, `Air and ground`, `Nothing: shields`, in the same place and words as on today's defences *(Owner asked for that)*.
- **The building** (`garage.js`, drawn at I and III): a hall of white stone with two bays, four, then six on two floors, its doors open and lit so that you see what stands in it; a ramp to the upper floor on the gate's side, a round lift under a gantry on the other, a watch room on the roof. It stands at (-254, -58), its doors to the town.
  Hall, lift, ramp and the lane before it clear everything by 4.5 *(measured)*. It needs a row in `LOTS`, `TAKEN` and `SHUT`, and one in `basestands.js` `BODIES`. In peace half of the vehicles stand in the bays and half before it, crews at work, never in one row.
- **How they get out.** No street through the town is wide enough: the widest way for 7 either side of the middle does not exist *(measured)*. So they leave by the west gate, 76 away, and go round outside the wall, by the north; to the east ways that is 52 to 62 seconds at 18, their speed when nobody is near. The breath of 48 and the dropship's 30 seconds of coming down are enough. A gate is one solid today: it must open for them and shut behind the last; an open gate stops shots no less.
- **Where they fight:** 60 to 120 before the wall in the lanes beside the enemy's, never on them, before the side the first squad comes from; the flak tank behind them, the siege gun by the wall. Between waves they go to the next. They never drive past a landing ground, and none past the brink. What cannot be there in time fires from where it is.
- **They are fought for too:** attackers' tanks shoot whichever stands nearest, and one lot of fliers in three goes for them.
- **Garage broken:** none can be bought and nothing is repaired, in the fight or after it, until it stands again; those outside fight on, and the one on the lift drives out as it is. The Builders' yard mends the building as it does every other.
- **On the save and in the rules** (`base.js`): `vehicles: [{ id, level, hull, broken }]`, keys `veh0` on, as the ships have; the bay's level on the building. To touch: `placeOf`, `thingAt`, `keysOf`, `put`, `record`, `marked`; `pricesOf` and `ON_SALE`; `LIMITS` and `countOf`, by places, counting those that stand ready and not those owned; `mergeBase` with what it pays back, `sceneOf`; `drawBroken`'s `inside()`, which goes by a key's first letter; `guardOf` (a heavy one is `BIG`); `takes` and `movesFor`, or the Garage could be moved to any lot and Homes to its place; `fixOrder`, `fixAll` and `yardWork`, which walk `keysOf` and must pass the vehicles by (section 13e).
- **In the space part of an attack** they have no part. **Skipped attacks** count each as the defence it is. **Outposts need none** *(Owner)*.
- **Later, not now:** taking your own vehicles along to a battle on the front.

**The figures it must meet.** *(Owner: "if all is bought, then we need to make it win 18-20 fights without me. There is a reason for the upgrades we are spending so much on, right?")* That replaces the old limit, 55% of the force by the base alone.

- **The Garage and six vehicles are part of "everything bought".** The whole together, nobody firing, wins **18 to 20 of 24 assaults at sectors 8 and 12**, with them in; without them the same base wins fewer. Smaller bases still lose without the pilot.
- **They fire by the base's rule**: 0.05 of their damage alone and 0.65 at what you hit (`baseFire`), or whatever the first becomes when the base is brought to 18 of 24. If the whole goes over 20, that share comes down for guns and vehicles alike; the attack does not grow because you bought something.
- **On paper** a tank at III brings down about a third of a vehicle in five minutes alone, so six places are two vehicles of an assault's 18 at sector 8, and its repairs about half of one more: about 10% of the whole force, fliers and dropships counted. That is felt. It rests on today's 0.05 and is no measurement.
- **Buying them must be felt with a pilot too.** `basefight.mjs --base` gets three rows, the same 96 fights each, average pilot, sectors 8 and 12: the usual base; the same with Garage I and two tanks; the same with Garage II, bay II and four places. **Each must win at least 4 in 100 more than the one before, or break half a thing less** (chance is about 5 in 100 and 0.4 of a thing at that many, so a smaller gain could not be told). And a fourth, everything with and without them, nobody firing.
- **The pilot still matters:** with the usual base nobody firing still loses 9 in 10, vehicles or not.

### 13e. Repairs

*(Owner)* "Yeah repairs are free but take time, higher level = faster repair. After a battle they can more slowly do a full repair. In the battle, we have a few "instant repairs", that is limited per battle. Higher upgrade = more uses of it. We need to prevent a ground type that gets damaged most frequently visiting and using up all the instant repairs.
Once instant repairs are out, the ground vehicles then use the timed repairs." Earlier: "If it's fully broken then no repairs during a fight."

| Repair bay | I | II | III |
|---|---|---|---|
| Instant repairs a battle: the whole hull, in 3 seconds | 2 | 3 | 4 |
| After those, timed: to 70% of its hull, in | 30 s | 20 s | 12 s |
| At once in the bay | 1 | 2 | 2 |
| After the battle, all hurt ones whole after | 2 sectors cleared | 1 | 1 |
| Then the wrecks, whole again | one each 2 sectors | one a sector | two a sector |

- **A vehicle turns home at a third of its hull**, by itself, at 18, by the way it came. **Never more than half of them (rounded up) are away at once**; the others fight on till there is room. Repairs never cost credits.
- **Nobody uses up the instant ones.** Each vehicle has one kept for it. With `U` left and `N` other living vehicles that have had none: one that has had none gets one if `U` is 1 or more; one that has had one gets another only if `U` is more than `N`; else it takes the timed one. A wreck frees the one kept for it.
  So with fewer than there are vehicles the first comers get one each, never two. *Example, bay III, six tanks, one of them always in the thick of it:* it is mended at once the first time (3 left, 5 others without), and on the lift for 12 seconds every time after; the three left go to the next three that come.
- **What a trip costs** *(reckoned from the ways' lengths)*: from the north ways about 25 seconds each way, from the east 55. So a vehicle repaired at bay I is gone for one and a half to two and a half minutes of an assault's four to five, and comes back once. That is why the level of the bay is worth its price, and why it cannot make vehicles that never die.
- **Wrecked, it is out for that fight.** Afterwards it is mended free too, after the hurt ones, at the pace above. Or a quarter of its price makes it whole at once, or you salvage it for a quarter.
- **The Garage owns the vehicles; the Builders' yard never mends one.** The yard mends the Garage itself. With an attack one sector in 3 to 4 (section 13b), at bay I two wrecks take 6 sectors with the hurt ones before them and miss the next attack; at bay II they take 3 and are mostly back; at III 2. So a lost vehicle is a loss you feel, and the bay is worth buying. If an attack comes sooner, they fight as they are.
- **You see it:** the shop's card says "3 instant repairs a battle, then 20 seconds each". At the lift a quick white flash of work is an instant one, sparks and turning arms a timed one. After the battle the hurt ones stand by the lift, burnt and dented, a crew on them. One small line in the comms as the last instant one goes ("Garage: no quick repairs left"), nothing in the middle of the screen.
- **If the limits of 13d do not hold**, the instant repair goes to 70% as the timed one before anything is taken from the guns.

## 14. The PRs, in order

**The order since 28 December** *(Owner)*: 1, 2, 3, 3b, 4, then **7, 8, 9, 10 and 6, and only then 5**: every kind of unit is in the armies, behind the debug key, before a player meets the battle. So those five stand on 2 and 3b, not on 5. The rest as numbered.

Those marked **W** edit `world.js`: one at a time. Each is for one builder, and leaves the game whole. *Stands on* names what must be merged first.

| # | | Stands on | Seen by a player | Size |
|---|---|---|---|---|
| 1 | **W. Vehicles for any ground.** The five rows of section 12 marked 1, hull and mount apart, after six attacks on Cairn are added to `simtrace`. Cairn fights to the bit as before | | nothing | middle |
| 2 | **W. The strip and two armies**, behind a debug key: the ground eased and torn, lanes, posts, bunker, 12 a side driving and fighting. **Step and frame measured here, before anything else** *(its film for the owner is made after 3)* | 1 | nothing | large |
| 3 | **The war around it**: section 3c's drawn things and sounds, within the frame of 2; behind the same key, **with the film for the owner** *(moved here from 2)* | 2 | nothing | middle |
| 3b | **W. Knots and shots**: squads in groups of their own shape, each weapon its own shot, fire in exchanges, the glow under the hull | 3 | nothing | middle |
| 4 | **W. The air over it**: their lots, your four, the layers, bombing runs, what falls; behind the same key, with a film | 2 | nothing | middle |
| 5 | **W. The front line on the desert**: places, waves (`waves.js`, unless 16 has brought it), winning, attack and both push, pay, comms, the five marks, radar, the map's mark, the guide's page, the pilots that measure it. No boss after it | 3b, 4, 6 to 10 | **a battle, from sector 3** | large |
| 6 | **W. Walkers lead armies** on the desert, and stand there nowhere else | 3b | the owner's question answered | middle |
| 7 | **The rocket rack**, both navies, in the armies and in Cairn's attack | 3b | a new vehicle | small |
| 8 | **W. The heavy hull and its shield**, both navies: the flat stop, the dropships' heavy place | 3b | a new vehicle, in the armies and at Cairn | middle |
| 9 | **W. Great rockets and arc gun** | 8 | two more | middle |
| 10 | **W. The command crawler**, its parts, flares and guard; yours and theirs | 9 | a fight in the battle | middle |
| 11 | **W. Defence on the front line**, and what losing costs; lava, ice, rocky | 5 | the third role, four kinds of planet | middle |
| 12 | **The town**: its land, both navies' shapes from `town.js`, whole and broken, built in steps while the planet loads; behind the same key, with its step and frame measured | 2 | nothing | large |
| 13 | **W. The siege, attack**: the wall as place 4, what is solid, lanes through gate and breaches, the dome and its generator, the four buildings, their shutters and what each does when lost, the square and the relief, whom the town's guns go for, comms, the map's mark, its pilots (a rush among them) | 8 (whose dome and wall ask a shot's side), 12 | **their town, from sector 4** | large |
| 14 | **W. The siege, defence**: your town, losing by the hall, guns mended between waves, the houses that fall as it goes on, its pilots; its walker let down once 17 is there, walking in until then | 11, 13 | **your own town** | middle |
| 15 | **W. Stalkers** in the defence: their row, their leap over the wall | 14 | a new enemy on the ground | small |
| 16 | **W. Attacks on Cairn, in waves (13a), three sizes and a new rate (13b)**: `waves.js`, two more landing grounds, the card, pay, skipping, the line, the limits for each size. Raid and assault with today's vehicles; the siege at first with more of them and no walker | outside this list: the dropships' shields, and a full base that wins 18 of 24 | **more attacks, that differ, with breaths and dropships behind the line** | large |
| 17 | **W. The walker let down in Cairn's siege** (13c): the heavy lifter, the arc, standing up | 6 (its great shot, what wakes it, its march), 16 | the siege's great moment | middle |
| 18 | **The Garage at Cairn**: the building, its places, what is bought, how it stands there; repairs after a battle | 1 | your own vehicles in sight | middle |
| 19 | **W. They fight**: out by the gate, their places, the repair bay in a battle, measured by 13d's rows | 16, 18, and that full base | your own vehicles in the fight | large |
| 20 | **W. The walker yard**, and what a wrecked one means | 6 | a new kind of target | large |
| 21 | **W. Your own walker** | 6 | your side's great moment | middle |
| 22 | **W. Hired pilots** of no side *(built: hired-fronts)* | 5 | the battle, for every pilot but the Bloom's | small |

- **1 to 10 are a whole thing**: a war on the desert that explains the walkers.
- **16 stands on nothing in this list and may come first of all.** If it grows too large, sizes and rate are split off as a PR right behind it. Cairn's siege stands without 17, which waits for 6.
- **18 and 19 may come before the battles** if the owner wants Cairn's first: they then sell the tank, the flak tank and the siege gun, and 7, 8 and 9 each add their own to the shop. 19 wants 16's breath, which gives the vehicles the time to drive round.
- **From 6 to 11 walkers stay as today on rocky ground and ice**, where there are no battles yet, or they would all but vanish. (On lava none stands today.)
- Each step a player sees is a minor version.

## 15. What could go wrong

- **It plays itself, or it cannot be saved.** An army that is strong enough to look good can win alone. The rule of 0.15 and 0.65 is what holds it at Cairn; here both sides move, so the numbers will take longer to find than the code to write. If the limits of section 10 cannot all be met,
  the army's share gives way first, then the length, never the wins.
- **Nobody can read it.** Twenty-four vehicles, a dozen ships, flak, tracer, smoke. PR 2 shows the owner a film before anything more is built. A fresh pair of eyes on the pictures found the enemy's vehicles from 60 up, but called them small from 150: if the film says so too, a battle's vehicles are drawn a quarter larger, hit and driven so, on the strip alone.
- **Toys on a table.** Vehicles are 15 to 20 long, the walker 130 high, and the strip 1,500. From 300 up they are small. The dust, tracer and smoke carry it, and those cost frame time.
- **It is seldom seen** (section 9), and each step makes one kind rarer still: a siege defence comes once in 17 runs. The debug key and the owner's shares decide.
- **Too much at once with a walker.** Flak tanks, fliers and a walker on one pilot. The rests in section 6 are the answer; the harness must fly that fight too.
- **Eased ground looks ironed.** 15% of the relief may be too little on rocky. Look at it from 150 up before anything stands on it.
- **Tanks in a heap** where one lane is blocked. Cairn took three builds to stop two tanks touching. Here five lanes run straight and none crosses, and a squad keeps its lanes.
- **The wing.** Letting wingmen hit the ground could leak into ordinary planets. Only a battle's vehicles and stands carry the mark that lets them.
- **It costs too much.** Section 3c says what goes first. The Mac runs hot already: the aim is 10, not 12.
- **Heavy vehicles crowd a lane.** One is 28 long and 13 to 18 wide on lanes 80 apart, so two pass; a dug trench or crater must never close a lane: the test that holds every lane under 18 degrees reads the ground as dug.
- **The wall of light seems to cheat.** If players shoot at it and curse, its top comes down before its strength does.
- **The Garage makes the nine buildings ten**, and the build map's ring was laid out for nine.
- **Waves make a fight a stair.** If every breath is the same, a player feels the machine. That is why a battle draws its length, and what is left of the last wave fights through it (section 3d).
- **The yard's and the siege's shutters seem a trick.** Sparks where there should be fire must be read in a second, by eye alone: the lamps, the plates, one line in the comms. If a fresh player shoots on at 40% for a minute, the picture is wrong, not the player.
- **More attacks tire.** One sector in three from 11 is the most the rule gives. If the owner skips more than flies, the chance comes down before the pay goes up.
- **A siege is long.** Seven to eight minutes lost near the end is a bitter loss: it is said on the card, and what a lost one costs is what a lost assault costs.

## 16. Questions for the owner

Hull, crawler, Garage prices, the shield, the drop, what a lost defence costs and the three sizes are settled (the words are at the head). Open:

1. **The yard, so that nobody just guns the objective** (section 8): shutters that take 60% of your fire until its ring of guns is thinned, a hit in the middle that wakes the whole ring however low you fly, and a cradle whose four arms go as the halls and cranes do. Good?
2. **The siege, for the same** (section 5c): the four buildings under shutters until the wall is open, and your army must stand in the square. Good?
3. **How often attacks come** (section 13b): one sector in 4 at 5 to 7, in 3½ at 8 to 10, in 3 from 11, and one in 3 everywhere once the line is a quarter of the way to their home; sieges a quarter to two fifths of them. More than that, or less?
4. **"Win 18-20 fights without me"** (section 13b) is held for assaults, everything bought. A siege would hold only 10 to 14 of 24 by itself, and from sector 11 up to two attacks in five are sieges. Is that right, or should a full base hold those too?
5. **What is built first** (section 14): the attacks on Cairn (PR 16), the Garage (18, 19), or the battles on the planets (1 to 6)? (My pick: 16.)

## Built

### PR 1, vehicles for any ground

The five rows of section 12 marked 1. Nothing seen or felt is changed: every scenario of `simtrace.mjs`, the six new attacks on Cairn among them, is the same to the last bit, and so is every row of numbers, plan and triangle of the vehicles.

- **The six attacks** (`tests/baseattackkit.js` `TRACED`): both navies at sectors 5, 8 and 12, 200 seconds, average hands. Those hands shoot every dropship down before it lands, and a usual base holds its walls. So the pilot flies but fires only from 100 seconds on, the base is the one usual four sectors before, with two ships at least, and its walls begin at a quarter of their hull. `tests/simtrace.test.js` counts a squad ashore, a gun on what you hit, a wall down and a ship of the base's up, in each. The tool now compares what stands (`sim.standing`) as well.
- **`vehicles.js`** drives, aims, fires, queues, lets out and turns to an open way; it is handed `ground`: `ways`, `lane(w, kind, i)` (its points, `breach`: where something may close it, `hold`: where one that stays outside stops), `closes(way)`, `route` (open ground's way from one lane to another), `tall` (what a stalker that gets out of its ship cannot fall past: `stalkers.js` had the tower's spire in it), `marks` (`[{ e, kind }]`; the thing itself says where it is and whether it stands), `jobOf`, `atGoal` and `reached`. Cairn's is `basevehicles.js` `baseGround`, with the measuring of its lanes. `marks` is read afresh at each look, so a battle may add to its list.
- **Hull and mount:** `BREAKERS` and `LANCES` are `{ hulls, mounts }`, joined in `shipkit/vehicles.js`; a mount may ask for a longer hull (`back`: the Compact's siege gun). In `VEHICLES` the light hull's numbers are one row, which a mount's own go over. The stalker stands on neither.
- **`spotted.js`** has how long a hit of yours marks, `spotted`, and `gunFire`, the two numbers handed in; they stay in `baseguns.js`, where `BASE_FIRE` is set. `foeOf` is handed the guns and the tower. The tower is what is first in `sim.standing`, as before: none once the attack is beaten.
- **`sim.groundFight`** beside `sim.baseFight`, for now the same thing. Besides the list in section 12 it answers `fell(ship)` and `step(dt)`, `holds(ship)` (is it of what is fought over), `solid`, `mark(ship)` (a hit of yours) and `takes(ship, source)` (what a hit of your side's guns is worth: since `base-ships` one of the base's own ships does another share than a gun, so the world asks for the share and not for a file).
- **Who still asks `sim.baseFight`:** the tower's bar and the ships beside it, `leavingLoses`, the siege mortar's way over the tower, the taxiing ships and whose kill it was, "nothing hurts you once the tower is down", `clearBase`; and, against the table, `messages.js` (it says CAIRN), `view.js` (Cairn's own scene) and `main.js` (the debug key that attacks it).
- **For the battle's PRs:** `hud.js` `attackLeft` says DEFEND CAIRN, `run.js` puts what `settle` gives under `base`, and a dropship or vehicle is known by `ofLanding`.

### PR 2, the strip and two armies (ground-strip)

Behind a debug key alone (Tab+PgUp: each press the next of attack, push and defend; `starwake.groundWar(role, sector)`). Cairn fights to the bit as before.

- **The ground** is `src/gen/battlefield.js`: `planBattlefield(seed, heightAt)` lays the strip where the land is easiest and gives one height function, which the armies drive on and the picture is drawn from (`surface.js` draws it in 5-unit cells near the strip, and sews them to the coarser ones beyond).
  Lowering the relief alone left mesas' edges up to 52 degrees steep across a lane, so the strip's own land is a soft surface through points of the real one, with 15% of its relief and at most 16 units of it. No lane is meant to be over 18 degrees; desert, lava and ice hold it but for one seed in 100 or 200 (of 200 each: two deserts, 18.1 and 19.7, a lava and an ice world, 18.2). **Rocky does not yet: 15 of 40 seeds had a lane over 18.** The debug key uses desert; the step that opens rocky lowers what it keeps.
- **Five lanes** 80 apart, five places 300 apart, each with a gun, a bunker and a mast. The mast's lamp is its holder's colour, dark when nobody's, and blinks while it is being taken.
- **The battle** is `src/sim/groundwar.js`. One `createVehicles` an army, so Cairn's and these drive by the same code; `ground` has five hooks for a battle (`prey`, `pace`, `aimUp`, `leans`, `size`). `sim.groundFight` answers it, `sim.baseFight` stays null. A place falls with its gun and bunker gone, a vehicle of theirs at it and none of its own, for 4 seconds, and only in order.
- **What a hit is worth** (`FIRE`): 0.65 on what you marked, 0.15 of your army's and 0.2 of theirs otherwise, 0.6 of that on whoever is dug in. On you and your wing the whole.
- **A quarter larger** (`LARGER`), on the strip alone: drawn, hit and driven. From 150 up they were small.
- **Read from the ground:** tracer in each navy's colour, larger than a fighter's; wrecks that burn and smoke where they died, so the smoke stands where the line has been. A siege gun's ring is not drawn here: they fall by the dozen, and on nobody who flies.
- **Not yet:** squads come without end, every 7 to 12 seconds while an army is under 12 (waves: PR 5); nobody wins it; your wing leaves the ground alone; your flak tanks have nothing to fire at until there are fliers (PR 4). The Compact's vehicles stand on today's hull, not on the approved one (`docs/mockups/ground-war/compact.js`).

**Measured, before anything else is built on it.** With both armies whole and firing, alone in their sector (no wing, no fliers, no drawn war yet), 1,200 steps timed in turn with the others, two rounds:

| | |
|---|---|
| A step, two armies (four seeds) | 0.07 to 0.09 ms; a full fleet battle 0.33 to 0.37, the busiest boss's fight 0.21 to 0.22 |
| Allocated a step | about 64 KB, sampled, the world's own step; a fleet battle 162. What the armies had of their own (a closure for each vehicle, in `vehicles.js` `held`) is gone, `simtrace` the same in all 122 scenarios |
| A frame on High (`gpuframe`, ratio 2) | 7.3 ms from 150 up, 7.1 from 60, 6.8 at ground's height (limit 12); 2.0 to 2.2 on Low; 166 to 178 draws |
| Making the ground | the plan 11 to 15 ms, the torn ground drawn 175 where it took 235 and plain ground 52; the whole landing, key to first frame on the GPU, 569 ms (the middle of 8), as long as a plain desert's 573 and an alien world's 569 (rocky, lava, ice 488 to 504) |

**The film comes after PR 3, not here** *(the coordinating session, 27 Dec: the still from 150 is the right ground but a quiet desert, and the owner has already said "less war like")*: section 14's row 2 asks one of this step; what is filmed is this with the war around it.

**The review found, and this put right** (each with a test but the last two): a siege gun that backed off drove along its turned hull into the next lane; in attack and defend the armies began 40 apart (now over 140, the side with more room standing back); who was past its last scrape stayed dug in for good; a place half taken stayed so when out of reach again; a squad was set down on one that still stood at the strip's end; a siege gun stood flat for a moment as it turned on a slope; your own tanks' guns sounded as a wingman's. The second look: a siege gun that kept back held up its own tanks for good, and no squad could set out behind them.

**The bunker** was drawn twice over (`mounted` drew it as hull and as mount), and its guns cut into its roof when laid up. It is drawn once, and its two guns stand on a turret on the roof, clear of it however they are laid. `modelcheck` finds nothing.

Nothing has to give way for now. `tests/groundwarperf.test.js` holds the step within the fleet battle's own margin; `gpuframe` has the scenes `groundwar`, `groundwarlow` and `groundwarin`, `stepcost` the fight `ground`.

### PR 3, the war around it (ground-war-around)

Behind the same key. **All of it only drawn**: nothing in `src/sim` or `src/gen` is changed.

- **Where** (`src/render/warline.js`): the front is half way between the two armies' foremost tanks and follows them within some 5 seconds, so it moves when a post falls. On it lie three heavy places at a time, each for 18 to 34 seconds or till the front leaves it, with quieter ground between.
- **Fire between the lines** (`src/render/warfire.js`): some 15 bursts a second of 3 to 6 long rounds, blue one way and orange the other, low over the ground with a slight arc. Under half are a tank's that has just fired, from its own muzzle at what it aims at, missing by 7 to 22; the rest come from guns dug in off the lanes.
  *(Ruling, on the coordinating session's word: section 3c said nothing only drawn is blue or orange within the strip. The approved picture is made of such fire. What keeps it from being taken for what can hit you: no round is begun that would pass within 48 of you if you fly straight on, none is laid within 11 degrees of the way to you, and each fades out before it is 26 from your eyes.)*
- **Shells**: earth thrown up in dark fans of 130 clods, 50 to 70 high, a flash at the foot, dust that hangs, a black place left on the land (the last 40), and the blast heard. Salvos of 4 to 8 at the heavy places, a second between. None within 60 of you or 20 of a vehicle. A real siege gun's shell throws the same fan.
- **No rings where they burst by the dozen**: a siege gun's shell and a flak tank's leave a small burst here, and no ring. *(Ruling: with 60 flak bursts a minute round you the ring and the full blast whited out the battle. At Cairn, with a few, they stay.)*
- **Without you**: every 28 to 46 seconds a barrage walks along the front, 11 to 16 shells one after another; every 24 to 40 a store goes up behind it, over three shells large. *(Ruling: both are drawn, not the true events of section 3c, a push that breaks or a post hit: those are of the fight and belong with the waves, PR 5.)*
- **The ground**: within the strip no sand lies, no ripples and no ridges cut by the wind, and little sand blows over it; clods and damp earth instead. Bright sand is at its edges. (`surface.js` `tear` says how whole the ground is, in the fourth number of its colour; `relief.js`, `grounddetail.js` and `groundlife.js` read it. No other ground has that number.)
- **Smoke:** five columns on the front, off the lanes, four where it goes on over the hills at either side, one at each post whose gun or bunker is broken, and four low banks of dust. A great column begins at a heavy place and burns on after the guns have gone elsewhere. **Dust** behind every vehicle that drives.
- **Strewn:** 300 traps, stakes, wires and burnt posts in clumps; some 20 hulks of days before. **Hulks of this hour** lie where a vehicle fell, each of its own kind, the last 12 of each, and the last ten burn on for 75 seconds.
- **The two sides:** each vehicle, gun and bunker glows in its navy's colour, at its hull and through it, never less than a few pixels: from 150 up it says at a glance whose is whose. (It hung 10 over them at first, and looked like strings of lamps.)
- **A post taken** is heard: the chime of an objective done when it is yours, ground lost when it is theirs. Both borrowed.
- **Not yet:** the rolling floor of guns and shells heard coming over; lights on smoke trails; flames on the hulks of days before.
- **Less than the approved picture still:** its ships, their fire going up and coming down, flak in the sky and the shield (PR 4 and later); its deep craters near the eye; its haze lit by the fire.

**Measured** (`gpuframe`, ratio 2, 1728 by 1000, best of five and the median, the start of this last step and its end in turn; its scenes now draw six seconds before they measure, or half the war would not be there yet):

| | High before | High now | Low before | Low now |
|---|---|---|---|---|
| From 150 up | 8.6 (8.7) | 8.8 (9.0) | 2.6 (2.6) | 3.3 (3.4) |
| From 60 up | 7.9 (8.0) | 8.6 (8.7) | 2.3 (2.3) | 3.1 (3.1) |
| Among them, 22 up | 7.9 (8.0) | 8.8 (8.9) | 2.3 (2.4) | 3.1 (3.1) |

The aim is 10 on High from 150 and 60 with 1.5 left for the air (PR 4): 0.1 to 0.3 over that share. If the air needs more, smoke gives first (`PUFFS` and `STANDS`).

**The film:** `npm run film -- ground-war <out>`, 51 s.

### PR 3b, knots and shots (ground-war-formations)

Behind the same key. Cairn fights to the bit as before (`simtrace`, its six attacks).

- **No lanes** (`src/gen/battleways.js`). The strip has a map of what each place costs to drive over: steep ground, and a vehicle's width round every pit, trench, clump of wire, old hulk and post. Whoever sets out gets the cheapest way over it that stays near where its squad wishes to go; a way that would lead through something is none, and another is tried. The worst slope on some 6,000 ways over 200 deserts is 17.9 degrees (it was 19.7 in five lanes), lava 14.8 and ice 14.9 (100 each); one way in twenty is none and is drawn again; rocky was not looked at. Trenches are broken in chance places, scrapes lie strewn and askew, posts stand each its own way, and the ruts are seven that wind. Clumps of traps and the hulks of days before are the ground's own now, and driven round.
- **Squads** (`src/sim/warsquads.js`). Four shapes: a wedge, a pair with the third well back, a line, steps; each drawn wider or closer, turned either way, everyone up to 6 off its place, flak tanks 35 and siege guns 105 further back. Three in ten go round by a flank. Three in four are sent to face a squad of theirs, so the fight is in knots with empty ground between.
  A squad drives up; once in the fight it holds for 5 to 13 seconds, each going on to a scrape if one is near; then it rushes at twice its speed for 3 to 6 seconds and stops, one push an army at a time (one in three takes the squad beside it along), or, with theirs within 105, gives ground instead, guns on them. One hurt under half backs off, one in two. *(Ruling: it was one in five; the owner's film showed none.)* They stop with the hull askew and idle turrets look about.
- **Hardly anybody sticks**: one that has waited 2.5 seconds for another backs off 22 the way it came, then further, finding a way round it each time; after three it waits a while where it is, in reserve. Whoever stands nearer to a standing one than the room it should leave may always go where that brings them no nearer (`parts`, in `vehicles.js`, between two armies alone), and a flak tank goes back when a tank of its squad backs onto it, as a siege gun does that is not set down to fire. Of 807 vehicles in 18 battles of 300 seconds 6 stood still for 40 seconds with no fight near; in 7 of 200 battles one made five new ways or more from about one spot, 9 at the most. No two armies' vehicles come nearer than some 75.
- **Exchanges** (`src/sim/warexchange.js`). A squad and whoever it shoots at fire for 6 to 10 seconds, then both are quiet for 3 to 7. One to three at once, 95 or more apart across; a squad that aims at what you have hit goes first; else chance, but one with someone to shoot at for over 15 s and no turn goes first, the longest waiting before the others, and from 9 s no squad that has waited less opens near it (or those on both sides would keep it out by turns: on the longer line one waited 35 s). Nobody shoots at what lies more than 59 degrees off straight across the line. A bunker fires at whoever before it is in one; at you it fires as before, and so do light guns and flak tanks: no exchange holds what goes at whoever flies. Siege guns stand outside the exchanges: they fire when they can, but each army has one great shell on its way at most, so two at once in all.
- **The numbers under it**: a tank's gun fires every 3 seconds for 15 (2.5 and 12 at Cairn), and the shares of section 3 are 1.9, 0.45 and 0.52 here (0.65, 0.15 and 0.2 before), because they fire less than half the time: nearly as many fall as did (the table below). With one of theirs marked by your hits all the time 13.6 of theirs fall in 200 seconds (12.0 before), with three 16.1 (20.3 before), and 7.3 and 6.4 of yours (11.2 and 10.0 before; seeds 1 to 12): your army lives somewhat longer behind a pilot who hits. PR 5 tunes it. What hits you is unchanged, but that a tank's stray shell does 15; there are half as many.
- **The shots** (`src/render/warshots.js`, a row each; a weapon that fires bolts needs a row there and its name in its numbers):

| | In flight | As it fires | As it lands |
|---|---|---|---|
| Tank's gun | one shell, 1.6 by 7.5 (3.2 by 17 before) | a hard white flash of 0.08 s, dust blown up before it, a little smoke | earth thrown some 20 up, on a hull too |
| Light gun, on the ground | four thin short rounds | a spark | nothing |
| Bunker, on the ground | stubby rounds, six in a rattle | a small flash | nothing |
| Siege gun | one slow light on a high arc, embers all along it | its coils, as before | the great moment: the largest fan of earth, the blast, a ring |
| Flak tank | as before, at whoever flies | as before | small dark puffs |
| Anything at whoever flies | tracer, as it was: the largest and brightest | | |

A vehicle that goes up has a third of the fireball it had, and the earth goes up with it: the old one hid the fight behind a white disc four or five times a minute.

- **All drawn fire is gone** (`warfire.js`): every round comes from a vehicle or a bunker, at what it aims at. Drawn still: shells that throw up earth, the barrage and the store, their flash smaller and duller; fire far beyond the hills (`farwar.js`).
- **The light** a vehicle, gun or bunker stands in lies on the ground under it, tilted as it is, brightest at the hull's edge and fainter the nearer you are. *(Since: a shadow and an engine's light, "Colours, choice 3".)*
- **Smoke** stands in pits, where nobody drives.

**Measured** by `tests/tools/warform.mjs`, 200 seconds a seed:

| | Before | Now |
|---|---|---|
| How lined up: pairs of one army within 180 that lie straight along or across (0.16 is chance) | 0.38 | 0.17 |
| Rounds in the air, the mean | 56.5, 16.4 of them fired by someone | 6.2, all of them |
| One moment in twenty has more than | 76 | 15 |
| Shots a minute | 2,380 | 520 |
| Moments with nothing in the air | none | 7% |
| Great shells at once, at the most | 5 | 2 |
| Lost in 200 seconds, yours and theirs | 10 and 5.8 | 9.1 and 5.5 |
| Dug in | | 12% |
| Steepest ground anyone stood on, the mean of the seeds | 12.0 | 12.9 |

Before is seeds 1 to 6, now 1 to 200. In 3 of the 200 someone stood for a moment on more than 18 degrees, at the rim of a pit (24.2 at the worst). In 3 of the 200 two hulls of one army cut into each other for a moment by more than 2, 5.5 at the most, on boxes drawn wide.

**The frame** (`gpuframe`, ratio 2, 1728 by 1000, best of five and the median, the build before and this one in turn on one machine):

| | High before | High now | Low before | Low now |
|---|---|---|---|---|
| From 150 | 8.4 (8.7) | 8.3 (8.4) | 3.1 (3.2) | 3.1 (3.1) |
| From 60 | 8.5 (8.7) | 8.2 (8.2) | 3.1 (3.3) | 2.9 (2.9) |
| At 22 | 8.9 (8.9) | 8.3 (8.4) | 3.2 (3.2) | 2.8 (2.9) |

### PR 4, the air over it (ground-war-air)

Behind the same key, on the ground war of PR 3b. In a file of its own (`src/sim/warair.js`) with small hooks in `groundwar.js`; how a lot comes and how a raid drops its shells is shared with Cairn (`src/sim/groundfliers.js`, taken out of `basefight.js`), and the six attacks on Cairn step as before to the last bit, with a trade port and without (`simtrace` flies both); a lot sent at the port is asked for there, by the attack on Cairn alone.

- **Theirs**: a lot every 20 to 30 s from behind their front, begun no nearer you than 380, at most 8 up. The first is for you, then every other one goes for your foremost vehicles (every third raid: a gun or bunker of your foremost post), 8 bombs each, as strong as those that fall on Cairn. A frigate, gunboat, sniper or Aegis stays 210 to 340 up, the rest under 230.
- **Yours**: two darts and a strafer, from sector 5 a gunboat. One shot down is replaced after 25 s, six in all, and one more for each lot you break. *(Ruling: with no end to them the sky never went over to them.)* They have 0.28 of the hull of theirs of the same kind, and do half a wingman's damage.
- **Sitting out does not pay**: left alone, yours are down to one, with nobody more to come, within three minutes in 13 of 16 battles (57 s at the soonest, some 100 as a rule), and in the other three not in four. With nobody hit by you for 20 s, half of those that came for you go for your navy's ships and your armour. A lot counts as broken only if half of it was shot down by you or your wing, or by anyone within some seconds of your hitting it, and you had a hand in it: nobody wins a bombing run by waiting.
- **Who goes for whom**: you, one in four a wingmate; for 6 s one of your navy's that hit it; for 4 s you, if you hit it, a raider too.
- **Your bombing run**: every second lot broken sends two strafers low from behind you onto a gun or bunker of their foremost post, 5 bombs of 40 each, one run at a time, and one line in the comms. A raid of theirs has one too.
- **Few shots, each its own** *(the owner: "the shots are all over the place and super frequent")*. The approved picture's density of dashes is not the aim here. A dart snaps off three and rests a second, a strafer rakes six and rests, a gunboat's guns speak three times and rest nearly three; each shot does more, a little less in all. One that has missed is gone after 1.3 s, a gunboat's after 1.7 (2 elsewhere).
- **Thinned again over the new ground war.** Merged as they were, the two had some 15 rounds in the air. What your side fires *up* now does about the same in fewer shots (`YOUR_ARMS`, `POST_GUN`): a flak tank three shells for six and a longer rest, a post's gun three and a rest, and none at whoever is past 420, a tank's light gun one for two, no slower along the ground. Of theirs on the ground only flak tanks fire at your navy's ships, with you and your wing out of reach *(Ruling: light guns and bunkers did too)*; what they fire at you is unchanged, but that a flak tank may be resting from such a burst as you come. No exchange holds what goes at whoever flies.
- **Measured** (`warform`, seeds 1 to 40, 200 s each; `--calm` has nobody in the air, `--marks 1` one of theirs hit by you all the time, `--over` you going round over the front, doing nothing; mines are not rounds, about one lies about):

| | Rounds in the air, the mean | 1 moment in 20 has more than | Lost, yours and theirs |
|---|---|---|---|
| You stay back | 11.3 (4.7 fired at whoever flies, 2.3 by the ships) | 22 | 12.7 and 4.6 |
| …nobody in the air | 6.1 | 15 | 8.9 and 5.5 |
| You keep one of theirs hit | 10.0 | 21 | 9.6 and 12.3 |
| …nobody in the air | 5.4 | 14 | 7.2 and 13.6 |
| You are over the front, all theirs firing at you | 15.3 (9.0 at whoever flies, 2.4 by the ships) | 26 | 13.0 and 4.7 |
| …nobody in the air | 9.7 | 21 | 8.7 and 5.2 |

  So the air costs your army some two to four vehicles more in 200 s while nobody clears it, and a pilot who hits still turns the fight; one who clears the sky as well was not measured. The balance is PR 5's.
- **What tells them**: they are 1.6 times the largest of their kind elsewhere, as the vehicles are drawn larger, and each draws a line of its navy's light and pale vapour behind it (`src/render/warflights.js`, two draws). Flak is black with an orange heart for theirs, grey with a blue one for yours, three puffs a shell. Bombs are dark lumps with no tracer and no flash, and burst as a small blast with earth thrown up: the one ring is a siege gun's.
- **Whoever is shot down falls**: a burst whose light is some 20 wide, and no ring, then nose down along its way, rolling, alight, a long trail of smoke; earth thrown up where it strikes, and it lies burning some 40 s.
- **Far off** four pairs of specks more turn about each other over the far war (`farwar.js`, in its one draw).
- **Left for PR 5**: your wing still leaves the ground alone; dropships with their two darts come with the waves; and all that needs a run.
- **Frame** (`gpuframe`, 1728 by 1000 at 2x, best of five, a busy machine): High 8.6 ms from 150 up and 9.0 from 60, with the air full and five going down burning (scenes `groundair`, `groundairlow`); Low 3.2 and 3.2. The step at its fullest is held to twice the busiest boss fight's.

### Ground vehicles, step 1 (ground-vehicles)

- **The Compact's light hull** (`shipkit/lances.js`): 17.4 long and 12.8 wide, four lift fans that turn and tilt as it drives. The old hull is gone.
  It is hit within 9.2 of its middle (8.6 before), so that its sphere is as full of hull as the Hegemony's. Hull points, speed and guns are as they were.
- **Its shoulders slide in** for the ride in a dropship, and also where its lane goes through a gap in a wall. Drawn in it is some 11.5 wide, not the
  10 of 7a: the heavy hull's place on a deck has to allow for that.
- **The rocket rack** (`VEHICLES.rack`), both navies, by one rule with the rocket carrier (`src/sim/rocketsalvo.js`): a second to stand up, twelve rockets
  0.2 s apart over 60 of ground, then nothing for 10.6 s. At a ship only if it has hit the rack and is within 350: three lanes. From sector 6 it is a squad's
  third in turn (`thirdsAt`), in the two armies.
- **In the quiet of 3b**: it stands some 65 behind its tanks, fires at the ground only while its squad is in an exchange, and one rack an army at a time (`begins`, in `warexchange.js`,
  the rule the great shells have). By `warform --sector 8`, eight seeds of 200 seconds: 3.3 salvos a minute an army,
  never two racks of one at once, 7.8 rounds in the air in the mean (6.1 without racks), as many moments with nothing in the air as before (6%), 10.4 and 6.6 vehicles lost (8.6 and 6.0).
- **Its look** is a row of `warshots.js` (`RIPPLE`): small rockets with a thin trail, each a short flash, no ring, and a little earth by one in three (there is room for only so many at once, and a great shell's is not to be cut short). Those that come at you are as large and trail as much as any missile.
- **A gun of yours was not known to what it hit** (`ai.hitBy` was -1 for the player's own shots), so no rack would ever have answered you: put right in `world.js`. It changes nothing at Cairn, where the vehicles turn on guns alone.
- **Wrecks**: the new hull and both racks burn out as their own hulks, and lie so.
- **Told apart from above, by shape and paint** (the first reader took both racks for a slab with no gun, the Compact's quick guns for a launcher and the Hegemony's siege gun lying flat for a rack of rockets). Heights, places and hulls are as they were.
  Both racks are open above: the upper four rockets lie side by side in the slab, the front half of each in the navy's colour, and go one by one as they fire; behind, nozzles in rows (twelve on the Hegemony's, eight on the Compact's). The Compact's quick guns are two arms well apart, on each five long barrels set as on a die (they were side by side in a shroud: a comb).
  The Hegemony's siege gun lies flat with its tube 2.2 further out and its coils closer together, no rails over them, a muzzle broader than the tube; set to fire, its muzzle is where it was.
- **From 150 up, without names** (`npm run film -- vehicle-kinds <out>`, a rack with its rockets in it), read by somebody who had not seen them: whose, 8 of 8, sure. What, 8 of 8 by the first thing they said, but the certainty differs: both racks sure, both tanks and the Hegemony's siege gun fairly, the Compact's siege gun "a big single cannon, could be long-range artillery";
  both quick guns a guess at anti-aircraft, where the second guess was a box of missiles. An empty rack is a case with dark tubes, and was not asked about.
- **At Cairn** a weak pilot with the usual base, 48 fights at sector 8 and 48 at 12: with the new hull he loses 4.6 things a fight won (4.4 with the old hull), where 4.8 is allowed (one more than skipping it), so the hull is hit within 9.2.
  With the rack in the landings from sector 6 he loses 5.0. So it stays on the strip: row 7's other half waits for something that makes room for it there.
- **With the air over it (PR 4).** A rack of theirs answers you and your wing, never your navy's ships, and one of yours answers nobody that flies *(Ruling: it did, with twelve rockets for each raider that grazed it, outside its squad's exchange)*.
  By `warform --sector 8`, seeds 1 to 12, 200 s each, you standing back: 13.1 rounds in the air in the mean (4.6 at whoever flies, 2.5 of the ships; 11.3 without racks, over 40 seeds), 1 moment in 20 has more than 25; 6.3 salvos a minute, never two of an army at once; 14.5 and 6.1 vehicles lost.
- **What a rack does about you.** It remembers a hit of yours till it has loaded and 8 seconds more, and answers it with one salvo. Its slab lies at 46 degrees at the most, or it would cut into its own ring: from steeper above it cannot come round to you, and it fires at the ground as if you were not there. *(Ruling: that is one of the ways to beat it.)*
- **It fills up in sight** (the owner, 28 December: "just let them reappear so it seems refilled"): once its slab is down the rockets are back one at a time over the rest, the last half a second before it may fire; a salvo broken off keeps what it has not fired and fills from there; a rest stretched by a lost crawler fills as slowly. Seen only (`racked`, `src/sim/vehicles.js`): times and harm are as they were.
- **The frame** (`gpuframe`, High and Low, main and this one in turn on one machine): from 150 up 8.1 and 2.9 ms (8.1 and 2.9 before), from 60 7.9 and 2.7 (7.9 and 2.8), at 22 7.9 and 2.6 (8.1 and 2.7).

### Row 8, the heavy hull and the wall of light (ground-heavy)

- **One rule for what stops fire** (`src/sim/stops.js`): a dome and a wall are each a stop: whose it is, how a shot meets it, what bursts it, how it comes back. `fireStop` in `world.js` asks both and goes by the shot's side. Your side's
  shots stop at theirs, whoever flies or drives what fired: you, your wing, your army. All else stops at yours. *(Ruling: this holds at a city's domes too, where a computer ship of your side used to shoot through an enemy dome.)*
- **The wall** (`src/sim/walls.js`): 60 wide, 30 high, 16.6 ahead, and all of it 1.25 times that on the strip, where every vehicle is. It is met from its front alone. The sheet remembers where it stood a step ago, so nothing slips through one that drives or turns, stunned or not.
  It bursts at 140 (times the sector's hull), does not mend in between, and is up again 10 s later. Beams, blasts, rockets and the stolen lance follow the same rule.
- **A fuse is not set off through it**, nor through a dome: a flak shell used to go off before the wall for the vehicle behind it, and did nothing to either. It now flies on and strains the wall. A pod's spores still drift over and round it.
- **The vehicle** (`VEHICLES.shield`, on `HEAVY`): hull 330, speed 6, half a turn in 3 s. It turns its wall to the nearest foe it has before it; hit it and it stops and turns to you for 8 s. With nobody near for 4 s it folds its arms. Its one light gun fires at whoever flies, never along the ground.
- **In the armies**: from sector 5 a squad's third in turn, as two: the shield ahead, one tank close behind it, who fires through it. It counts as two of the twelve places, and an army has one at a time. On the strip alone in this PR; at Cairn since: see the next part.
- **Nobody is stuck for want of a way.** One whose way was barred and who found no other backed off again and again on one spot, for up to 200 s; tanks had it before, a shield vehicle most of all. It now goes on along its old way, and after three tries waits there.
- **Measured** by `warform`, 200 s a seed, you standing back (before: the build without it):

  | Sector 5, 24 seeds (you marking targets before: 14) | in the air | vehicles lost, yours and theirs | posts that change hands | how far the front goes |
  |---|---|---|---|---|
  | before | 11.4 | 13.3 and 4.8 | 1.2 | 166 |
  | now | 10.8 | 10.4 and 3.2 | 1.5 | 116 |
  | before, you marking targets | 10.3 | 9.7 and 11.9 | 1.7 | 150 |
  | now, the same | 10.1 | 8.0 and 8.7 | 1.8 | 114 |

  The front goes less far and changes hands a little oftener; one moment in 50 has nothing in the air, as before. A wall stands two thirds of the time, bursts 2.5 to 3 times in 200 s, and stops some 120 shots in that time. Sitting out still costs: the armies lose 10 to 3 without you, 8 to 9 with you marking.
  At sector 8 (for the Hegemony) 12.0 in the air, 8.1 and 6.0 lost; with you over it all the time 15.7.
- **The look**: two models (`hulls.heavy` and `mounts.shield` in `breakers.js` and `lances.js`, the arms once in `wallarms.js`), `modelcheck` clean. From 150 up a reader who was told nothing named both as shield carriers, of the right side, and the largest there.
  The sheet (`src/render/walls.js`) is one draw: faint cells in a bright edge, a ring where a shot stops, a flicker as it nears bursting, and cells that go from the middle out. Its first draft was half as bright again and hid what stood behind it.
- **The frame** (`gpuframe`, High): `groundwar` 8.1 ms, 8.1 without it; right before a wall (`groundwall`, new) 6.3.
- **For row 9**: the light gun stands on the hull itself (`fast`), so the ring is free for another mount.
- **Not seen**: the wall by night. The strip has only day so far.

### Row 8's other half, the shield vehicle at Cairn (base-heavy)

- **When** (`shieldsAmong`, `baseattack.js`): two of a siege's dropships, one in either half of it; a raid and an assault none. Never in the first wave, never where a stalker comes. Drawn on a stream of its own: raids, assaults, fleet battles and the strip are the same to the last bit.
  *(The ruling was one in an assault too, from sector 6, if a full base alone then won no more than 40 of 48. It won more: see the balance.)*
- **What it displaces:** it comes with its squad's siege gun or flak tank, in the room of that squad's two tanks (it counts as two, `PLACES_OF`). *(The coordinating session's ruling: first it came with one tank, and that made an attack easier, for the gun is what hurts a base; and a wall before a gun that outreaches yours is worth breaking.)*
- **Its place in a dropship** (`hold.places.heavy`, `placesIn`): ahead of what it covers in the Hegemony's hold, beside it on the Compact's raft, clear of the sides and of each other. It is first out; its arms swing out as soon as it is off the ramp, and its wall is up within 2 s, where it was 8 s under fire without.
- **Its way:** 33 aside the way's middle, on whichever side has more room. It stops where every tank gets by it whichever way it turns, and where none of the spots for your defences within 110 lies round its wall (`shut`): 124 to 195 along its way from the wall, out before the guns that stand outside it. Between them, where it stopped at first, they shot what it covers from the side.
  Behind others of theirs that wait for a place it stops as near as it comes, and goes on when that is free. It leans with the ground, as on the strip. The bare ground beside each way is 42 wide (`baseplan.js` `LANE`, 32 before), so a few trees have moved.
- **What it covers** drives its lane, 30 behind it, and fires from there. A siege gun digs in only close behind it and straight in its lee, and the shield vehicle waits while it does (`guards`), and for it to come up behind at the start; not for one that others hold up. Neither goes in once the wall is down. Once it stands to fire it stays so till its shell is away, whichever way the wall before it turns. With its shield vehicle lost, the gun drives on to where the lane ends for it.
  *(Ruling: they never go in: a sheet 60 wide would stand through the houses.)*
- **Its wall** never folds its arms at Cairn, for your guns reach out to where it lands. Where it stands, it turns to where most of your guns are (`mostGuns`). Hit it, you or your wing, and it turns the wall to you for 8 s: that bares its gun to your base.
- **Your base's guns** (`foeOf`): to one that shoots straight, whoever is behind a wall that is up counts as three times as far off. With nobody else near they shoot, and that opens it. Siege mortars drop their shells over it.
  *(Ruling: a hit on the wall is worth to it what one on its vehicle is, for every gun and ship of the base (`strains`): else one field gun shell, 448 before what a base's gun is worth, burst any wall. Your own hit is worth all of itself, and marks the vehicle for your guns, on the sheet as on the hull.)*
- **Field guide:** the Dropship's page says of it; neither the guide nor the build map lists a vehicle by itself.
- **The balance**, nobody flying, a full base with four outposts at IV: with two in a siege it wins 23 and 24 of 48 at sectors 8 and 12, where it won 20 and 23 without (the limit: 20 to 28), and as much of it is broken (5.0 and 4.6 things; 4.9 and 4.8). The siege gun behind the wall lives 65 to 98 s there, and gets 8 to 14 shells away.
  With one in an assault at sector 8 it won 84 of 96, and 77 of 96 without; the limit is 80. Three things were found and mended first: its wall came up late, it stopped between your outer guns, and its gun was seldom right behind it. It still gave less than the two tanks it takes the room of (likely because in an assault it has nearly the whole base's guns to itself; not tested). *(So it comes in sieges only, as the coordinating session's brief had it for that case. Every other figure of an assault or a raid is what it was.)*
- **Tried and left out:** one tank behind it, not a gun (45 of 48 won by the full base alone at sector 8); a wall that holds 1.25 to 2.5 times as much (at 2.5 six field guns no longer open it in two minutes); a siege gun that holds its fire till both are at their place (it was lost after 26 s, its first shell not yet sent).
- **Left in the backlog:** a siege gun or flak tank that waits on a bend may hold up a tank for good, with the pair or without. The mend would change raids and sectors before 6 too, which this change leaves as they were.

### Row 9, the great rockets and the arc gun (ground-rockets)

- **The great rockets** (`VEHICLES.greatrockets`, `src/sim/greatrockets.js`): the hull turns to where the most stand within 35 of each other, from 130 to 420 off, the rails rise for 4 s, both go up and over 1.6 s apart, and it lies bare for 40 s. The second goes to another crowd than the first.
- **They come back in sight** (the owner, 28 December: "does it ever shoot more than 2 rockets in total? If so, how does it show visually replenishing?"): yes, two every time it has loaded, for as long as it lives. The first stands on its rail again 20 s into the 40, the second 2.4 s before it may fire. Seen only: on the rails they blow, as before, only from when the rails rise. *(Ruling: no crane and no new part. The rocket carrier at its sites keeps its rockets drawn in their mouths, only their noses dimming, so it never looked spent and is as it was.)*
  They come down steeply, so a wall of light before a crowd does not save it; one that meets a wall on its way stops there and strains it.
- **The second is for you** once you or your wing have done its carrier 60 (times the sector's hull) since it last answered, and are within 600; with you out of that, for the nearest of your wing within it. *(Ruling: only for you and yours, never your army's ships.)* A carrier whose tank is lost calls for an exchange itself. It flies 130, turns 0.6 a second, takes 30 to bring down, and one turned inside flies on and is done.
  *(Ruling: **60 to whoever flies, not 160**, which is a whole ship in one hit; 160 on the ground.)*
- **On their rails** the pair is hit apart from the hull, 60 to blow, taking all of either side within 45. *(Ruling: only from the moment the rails begin to rise till the last has left; lying loaded they are only a hull. Losing the hull in that time sets off as many as are left.)* What falls of yours to it is nobody's kill.
- **The arc gun** (`VEHICLES.arcgun`, `src/sim/arcgun.js`): its horns fill for 1.5 s, then it strikes one within 160 for 45, and two more near that one for half. Whoever flies goes before who drives. A wall or a dome between stops the stroke and takes the strain, and none leaps through one.
  *(Rulings: both leaps go from the first one struck, not on from the second; it waits for no exchange, having a rest of 6 s of its own; it goes on alone till one of theirs is within 125, as it reaches no further than 160.)* What comes at the mount's back, within 60 degrees, does twice as much, wherever the ring is turned.
- **It leaps 60, not the 45 of the table** *(ruling)*. Groups stand looser since PR 3b: at 45 there were 0.33 leaps to a stroke, and it was seldom seen to do what makes it itself. At 60 it leaps on nearly half its strokes, and by that change alone losses stayed the same within the noise (9.8 and 3.6 lost at 45, 9.7 and 4.0 at 60; you marking 8.1 and 12.3, then 8.5 and 12.4).
- **Hulls grow with the sector**, as every vehicle's: the pair's 60, a rocket's 30 in the air and the 60 that provokes it, too.
- **In the armies**: from sectors 7 and 8. Of each heavy kind an army has one at a time, whoever is next in turn coming instead, and one pair of great rockets under way. *(Ruling: which squad an army begins with is by the seed; it was always the same.)* On the strip only, as the shield vehicle.
- **Measured** by `warform`, 24 seeds, 200 s:

  | | in the air | vehicles lost, yours and theirs | posts that change hands | how far the front goes |
  |---|---|---|---|---|
  | sector 5, before and now | 10.8, 11.0 | 10.4 and 3.2, 10.7 and 3.0 | 1.54, 1.54 | 116, 130 |
  | sector 8, before and now | 12.4, 11.4 | 10.4 and 5.4, 10.3 and 4.5 | 1.54, 1.67 | 116, 135 |
  | sector 8, you marking two, before and now | 11.5, 10.2 | 8.3 and 14.7, 8.5 and 13.1 | 1.79, 1.54 | 160, 148 |

  In that time the two armies send 6 pairs between them and strike 13 times. **Sitting out does not pay**: with you standing back your side ends no further on (0.04 posts more than it began with) and loses 10.3 to 4.5; with two of theirs marked by you all the time it holds 0.83 more and loses 8.5 to 13.1.
- **The look** (`src/render/heavyfire.js`): steam under the rails as they rise, a cloud over the ground, a pale rocket on a thick column of smoke that stands 6 s after it (its first draft read as beads on a string from above). The arc is no jagged spark: two strands wound round each other with rungs between, from the horns to whoever is struck, gone in half a second; between the horns a light grows, white in its middle.
  One draw for the rockets, one for the arcs. From the seat, one that strikes you winds round your ship.
- **Read blind** from 150 up, still, by somebody told nothing: the great rockets of both navies named at once as heavy missiles of the right side; the two arc guns told as one kind of its own on both sides, but taken for a heavy gun or a rocket turret. What it is shows only as its horns fill. Those two kinds were called the easiest to mix up.
- **The smoke** of both weapons comes out of the one pool: in 150 s of battle 350 of its 1,500 puffs on average; it passed the 1,050 at which damaged ships hold theirs back for 0.4% of the time.
- **The frame** (`gpuframe`, High): `groundwar` 8.8 ms, 8.9 without it in the same run; a launch near by with a stroke behind it (`groundheavy`, new) 8.2.
- **Not seen**: either by night, and how the sounds are to the ear (they are checked by their levels).

### Row 10, the command crawlers (ground-crawler)

- **One a side from sector 8** (`src/sim/warcrawler.js`; models `src/gen/shipkit/crawlers.js`), behind its last place with a guard of four round it: a shield vehicle, a flak tank and two tanks. Its guns, racks and flares are parts, each shot off by itself. On the strip only (debug key); none at Cairn.
- **So that nobody just guns it** *(Owner: "it should have a few defenses such as flares"; "somehow prevent the user from just gunning the objective and win it")*: the guard's wall of light is up toward whoever flies nearest within 700 before any hit, and holds 2.5 times a usual one; white flares when two missiles come, then none for 12 s; quick guns shoot missiles down, or six shots at a ship and 5 s of rest; at half its hull, once, 7 s of smoke. None of it is more hull, and none of it shuts a way.
- *(Rulings.)* The quick guns fire at ships as well, 6 shots of 4. Your army's fire on yours does its whole damage. The crawler and its guard are in no army's list of marks. Its parts pay nothing until row 5. Its smoke is two clouds, one before and one behind its middle, for it is longer than one.
- **Lost**, two of its army's squads never set out, and its flak and racks fire a third slower, its own guard's too.
- **Yours**: one lot of theirs in three goes for it, and their great rockets from up to 1,500 off *(ruling: past their usual reach of 420, as none ever stood nearer than 481)*. Your side's control says so at half and at a quarter of its hull, never a wingman or your own ship, who are with you.
- **Its end**: seven small blasts from end to end, one at a time, then a burnt wreck that stays till the battle is over.
- **Measured** by `crawlerhands`, sector 8, 24 seeds, 180 s. Times are from the battle's start, of which 12 to 17 s is the way there:

  | | theirs down | after | for hulls |
  |---|---|---|---|
  | straight in, good hand, average hand | 24 and 24 of 24 | 51 s, 76 s | 0.9, 3.7 |
  | the guard first | 24 and 11 of 24 | 93 s, 159 s | 0.2, 1.5 |
  | late, after other work | 17 and 0 of 24 | 154 s | 0.9 |
  | missiles alone (seeker, swarm, penetrator), good hand | 24 of 24 | 89 s | 2.1 |
  | never | 0 and 0 of 24 | | 0.5 and 1.4 in the whole flight |

  **Yours, with you standing back** (420 s): it falls in 21 of 24, some 225 s after its first hit; the shortest mean of eight flights was 174 s. While you go straight for theirs it still stands after 180 s in all 24.

- **Before and after**, straight in: the good hand took 37 s for 0.4 of a hull before the guard's wall and the quick guns' rest, on 12 seeds.
- **The battle** by `warform`, 24 seeds, 200 s:

  | | in the air | vehicles lost, yours and theirs | won | how far the front goes |
  |---|---|---|---|---|
  | sector 5 | 11.0 | 10.7 and 3.0 | 0.13 | 130 |
  | sector 8 | 12.1 | 10.0 and 4.3 | 0.04 | 136 |
  | sector 8, you marking two | 11.6 | 8.2 and 13.8 | 0.96 | 160 |

  Sector 5 is as before to the last figure. **Sitting out does not pay**: 0.04 against 0.96.

- **Read blind** from 150 up among all the other kinds, by somebody told nothing: both named at once as their army's flagship, sure, the Citadel first of all, "a shield vehicle screens it".
- **The frame** (`gpuframe`, High): beside it 6.8 ms. **In its smoke 9.5**, over the 9 asked and under the 12 every scene is held to; it was 15.3 before its clouds were looked along seven times a ray and only where they are. One usual smoke cloud that fills the view is 10.7. `groundwar` is as it was.
- **Cairn** is as it was (`simtrace`, its 12 attacks, one seed).
- **Every ground vehicle's left wheels turn about their own hubs** since this (`drawGround`): they were drawn as one with the right ones.

### Row 6, the great walkers lead an army (ground-walkers)

Theirs, behind the ground war's debug key (Tab+PgUp, from sector 5). `src/sim/warwalker.js` is its duty with an army; the body, its knees, core, attacks and pay are the walker as built (`walkerfight.js`). Any of the three shapes, by the seed.

- **The way.** It stands in the haze from the start and sets out at 100 s, or when two of their places are lost. Row 5's waves should send it in place of that clock. It walks a road of its own, 400 to the wide side, 150 behind their first tanks, round their crawler. The ground is eased along that road, in a battle with a walker only; natural ground gave no way on 35 to 80 of 100 seeds. Tanks keep off the road.
- **Its strike.** The thickest knot of your vehicles, guns and bunkers within 1000, every 17 to 24 s: a mark on the ground turns onto it, then lies still before the shot. One great shell, five missiles from the crown, or the gantry's beam along a strip. Damage 155 over a blast of 22, not the 200 over 60 of section 6: that took more than a tank a strike.
- **Waking.** 40 of your damage within 5 s, times what the sector does to hulls. Nearness never does it, and your wing's fire does not. Awake it leaves your army alone and no new fliers of theirs come.
- **Down.** Their army holds its fire and gives ground for 10 s, and their next place falls to you.
- **With all five places yours** it walks home, and comes back if they retake one.
- **The keep's strike.** Its five missiles climb at least 100 over its crown, take 2.2 s or more, and all come down together; one of them draws the whole salvo's blow (a great burst, earth, smoke). Damage as before.
- **Near it, nothing of theirs on the ground goes for you** while it is at you: flak tanks, their other vehicles' guns, post guns, bunkers, and the crawler with its guard (within 400 of the walker). They fire at your fliers and army.
- **A flier takes one dose a strike,** by the sector's damage: the keep's five share it, as they share the rest.
- **Shaken,** all of theirs on the ground hold their fire, the crawler, its guard and the post guns too. A rocket rack you have hit does not answer you while the walker is at you.
- **Breaking off.** 900 from it for 10 s and it goes back to its work.
- **A shaken army takes no place,** so the one that falls to you stays yours for those 10 s. Before, their vehicles standing by the mast took it back in 4.
- **Not built:** your own walker (from sector 7, below), the lifter that lets one down, and its coming with a wave.

**What it is worth** (`warform`, sector as said, 24 seeds, 300 s; vehicles lost, then battles that end with more places yours, then with fewer). The walker's settings were picked on these same seeds, so read it as a check of the build and not as an independent measure. Taken before the last changes here (a shaken army takes no place, its guns near the walker hold).

| | no walker | left alone | down at 170 s |
|---|---|---|---|
| sector 5, you do nothing | 16.6 / 0 / 0 | 23.1 / 0 / 3 | 17.6 / 0 / 1 |
| sector 8, you do nothing | 15.2 / 1 / 0 | 20.5 / 0 / 2 | 16.5 / 1 / 0 |
| sector 5, two marked targets | 12.5 / 22 / 0 | 17.8 / 16 / 0 | 13.3 / 19 / 0 |
| sector 8, two marked targets | 12.3 / 22 / 0 | 17.5 / 14 / 0 | 13.3 / 19 / 0 |

Kept busy at sector 5, 12.5 vehicles are lost, as no new fliers of theirs come.

**The hands** (`warwalkerhands`, seeds 1-24, wins of 24: weak / average / good; "battle": with the armies fighting round them; "alone": the walker on its own ground).

| | siege gun | keep | gantry |
|---|---|---|---|
| sector 5, battle | 9 / 22 / 23 | 8 / 23 / 22 | 13 / 21 / 24 |
| sector 5, alone | 13 / 19 / 17 | 12 / 20 / 24 | 11 / 21 / 24 |
| sector 8, battle | 10 / 20 / 21 | 6 / 22 / 21 | 15 / 21 / 23 |
| sector 8, alone | 10 / 17 / 17 | 5 / 20 / 22 | 12 / 19 / 22 |

Before the ground near it left you be, a weak hand at sector 8 won far less often in the battle than alone: 0 / 2 / 7 against 10 / 5 / 12, a quarter of the harm from the ground. Nobody has to fight it.

**What your own walker needs** (a later step):
- `warwalker.js` made for either army: it takes `armies[1]`, picks its marks from yours, and its strikes (`world.js` `walkerStrikes`) are fired as the enemy's. Each needs the side as given.
- A way for it on your side: the road `battlefield.js` eases is theirs alone, from their end, and `walkerpath.js` must make one going up as well.
- Their siege guns, fliers and walker shooting at its knees; with three gone it kneels and fires on; with its core gone your army gives up a place (`breaks`, the other way about).
- It fires at nobody in the air, comes from sector 7 when you attack or both push, one battle in three, and breaks a stand every 20 seconds or so (section 6).

### PR 16, attacks on Cairn in waves and in three sizes (ground-waves)

- **`src/sim/waves.js`** is section 3d's rule alone: a list of waves, each of lots, handed `first`, `lasts`, `breath` and `share`, and who calls it says how much of theirs still stands and whether there is room.
  A wave never ends while a lot of it is still to come, and one that is due but has no room is no breath. Cairn's hands it `share` 0: a wave ends with nothing of it left, or `lasts` after its first dropship. So the
  48 seconds after the last is gone or some 100 after it came are one rule: an assault's `lasts` 45, `breath` 48. The front line hands it a third, 75 and 15 to 25.
- **The first dropship of a wave** comes down on the three near grounds in turn; the other 19 seconds after it (15 in a siege; `next` in `PACE`), on the ground with the fewest standing guns within 380 of those left, chosen as the breath begins, so
  that the comms tell the truth. A near ground may be the quietest one; never the one the next wave begins on, so that each wave comes from another side than the last. A raid takes the first two of its order in turn, 10 seconds apart.
- **Radar II** tells, before the fight, where the first of each wave lands, and in the breath every ground of the next wave. More it cannot know: the quietest is chosen by what stands then.
- **The far grounds stand further in than planned**: north-east (324, -463) and north-west (-212, -524), 310 off the wall, not 345: at the planned places the bare ground hung over the brink. Their ways do not join the
  near ones': where two joined, squads of both at a whole wall drove into each other. Each has a breach of its own, 258, -115 in section 4 and -274, -99 in section 7. `vehicles.test.js` drives them as it does the others.
- **A tank turns to a nearer open way in only with nobody where it would start** (`TURNS`), else it swung into the one beside it, **and never to one another squad's tanks go in by**, where it would wait behind them.
- **No fliers in the breath**, but in a raid. Two raids of theirs on the base go with each wave from sector 7, one before it: as many in an assault as before, but three at sector 5, where it was two.
- **At most five dropships stand or fly at once** (`DROPS_MOST`), not three: that is how it was before, for those that have landed stay and press the tower. No more than three are ever on their way down. A wave waits for room for them
  as for its vehicles. The step is measured at a siege's fullest (`baseperf.test.js`), within its limit as it was.
- **How many come.** Section 13a's table (4, 6 and 8 at sectors 5, 8 and 12) is from before the dropships' shields, when their number was cut. An assault keeps what came since, but for a sixth from sector 8 on: 3, 6 and 6, in three waves of two there. A raid has half, rounded up: 2,
  3 and 3. A siege has 9 from sector 8 on, in five waves (1, 2, 2, 2, 2). The force a skipped attack is reckoned by is the table's still (8, 12 and 16; a raid half, a siege half as much again): what skipping breaks is 13b's table.
- **The card** says `Raid on Cairn`, `Assault on Cairn` or `Siege of Cairn` under your base on the map, and then who, about how many minutes and what it pays (0.6, 1 and 1.8 of what a fleet battle does).
- **Anger waits.** `run.wrath` is `{ by, at }`, `at` the first sector it may come at; `run.due` the sector it does come at, drawn at the warp into the one before; `base.quiet` is `QUIET` (6) after the tower's fall alone and `BETWEEN` (2)
  after any other attack, `base.last` the last size. With nothing you own standing it is not offered, and waits. A save from before has no `last`, so its next attack is a raid.
- **How often** (`basepace.mjs`, 800 runs a row): 0.8 attacks a run for those that end at sector 4 to 10 and 2.0 at 8 to 14; with the line pushed 1.0 and 2.2. Every one skipped and mended by the usual base: 5.6% and 10.0% of what
  the runs earn, pushed 7.7% and 11.9%; with everything built, at 8 to 14 and pushed, 14.8%, just under the 15 it is held to (`baseattack.test.js`).
- **`simtrace`** (one seed, 20 s): against the branch it was made from only the attacks on Cairn and "your base" differ, as meant; the rest is the same to the last bit. It keeps no baseline: it compares two checkouts, so what is on main
  is the next one's.
- **Balance** (`basefight`; the last code on seeds none of the tuning saw, 7001 to 7096, the assault alone 8001 to 8096 too). Everything built and nobody firing holds **an assault 20.3 of 24 at sector 8 and
  18.8 at 12** (the owner's 18 to 20; 192 fights each, chance alone some 0.7) and **a siege 10.8 and 12.0** (10 to 14; 96 each). An average pilot over it wins 191 of 192 assaults and does 51 and 44% of the force himself (40 at least).
  With five dropships it held 21 to 23 of 24 however close the waves came, so that pace alone did not do it: hence the sixth, and an assault's waves some 7 seconds closer; the breath is as it was. A siege is
  settled by its pace alone. No defence and no upgrade is changed.
- **Two of the old limits did not hold, and the owner moved them** (27 December 2026, asked whether a base with only flak guns may win up to 40% of fights on its own, and a weak pilot who defends lose up to one more thing than one
  who skips the fight: "Yes to both of cairns limits"; earlier: "Leave the upgrades as strong as they are"). No defence, upgrade or pace was changed for either.
  *A flak gun on every spot, nobody firing* (it was 25% at most, now 40): it holds 45% of assaults at sector 8 and 22% at 12, **34% over both** (seeds 1 to 340 less 97 to 100, 336 fights a sector, chance some 4 either way; 41, 21 and
  31% over the 384 of them no test had flown before); before the waves 27 and 14, 20 over both. Every dropship gets down; its guns are what breaks, 6 to 7 of them a fight. Its test (`basebandsships.test.js`, whose fights are shared
  out over the machines) asks it of 384 fights, not 96: seeds 101 to 148 alone gave 47%.
  *A weak pilot with the usual base, a fight won* (it was no more things broken than skipping breaks, now one more, so 4.8): 4.2 against 3.8 (`basebandsweak.test.js`; seeds 1 to 96: 4.3); before the waves 3.7 and 3.2.
  They pull apart, so that no pace and no number of dropships meets both old limits: with fewer fliers (every 24 to 34 s, or 34 to 46) the weak pilot is at 4.3 and 4.1 and flak wins 48 and 60% over both; with five dropships at the old
  pace, 3.9 and 44%, and the full base holds too often.
- **How long:** an average pilot with the usual base wins an assault in 171, 279 and 274 seconds at 5, 8 and 12 and a siege in 492 and 481; the card says about 3 minutes before sector 8 and 5 from it, 2 for a raid and 8 for a siege, by the place on the curve, as the dropships are.
- **A siege mortar's shell** goes so high that it clears the tower where that stands on its way, not at the middle of it: from i2 and i3 to the far grounds every one had hit the tower's head. A beam tower by the strip takes who stands at the
  north-western way's breach and cannot hit him over the rise, as it could not at the western ground (`MISSES`, `tests/baseguns.test.js`): left as it is.

### Sizes by kind, B (vehicle-sizes)

- **A battle's own forms.** `field-<kind>` in `BREAKERS` and `LANCES` (`fields`), of every kind but the tank, drawn from the same parts on hulls of their own; `onField(side, kind)` gives the name. Cairn's drawings, numbers and fights are the same to the last bit (`simtrace`, every scenario).
- **Hits.** A siege gun and the three heavy ones are met by boxes (`boxes`, `hullboxes.js`), the last of them lifting or turning with the gun; the flak tank, the tank and the rack by a ball as before. No hull points are changed.
- **Driving.** Each keeps clear by its own half length and a little (`roomOf`), and a long one with no room to swing round, on its way or where it stands, does not: it is barred as by who stands in its way, and backs off. A squad is set down with as much more room.
  Two hulls of one army a unit or more into each other: in none of 20 battles of 200 s at sector 8 (before: 3 of 14, up to 4.2 deep).
- **The wall of light** is as large as it was and stands further on, clear of the longer hull. The Hegemony's first stood 0.4 from its plough: a tank's shell, 1.2 thick, met the hull before the wall, so half of those meant for it went past a wall that was up (12 of 24 a battle, 1 of 23 before),
  and the walls burst a third to a half as often. The turret now stands 2.8 further forward and the wall 3.2 clear, as the Compact's does, and all shells stop at it again.
- **What is left of that** (`warform`, against the build before). With nobody marking them their walls burst as often as before: 3.29 a battle at sector 5 (3.33), 2.25 at sector 8 (2.17). With two of theirs marked all the time, 2.13 for 2.58 over 96 battles at sector 5, 1.25 for 1.67 over 24 at sector 8:
  a fifth less, about twice what chance alone gives. Likely reasons, not proven: a long hull keeps some three units more from who drives before it, and the wall stands further forward, so that a siege gun's shell from near by comes down behind it. The front goes 145 for 140 at sector 5. Left so.
- **Wrecks** break by the hull's own length and width (`fitted`, `shipplan.js`), and the hulks are the battle's forms. **A great rocket** is as long in flight as on its rails. What lies under each is as large as its kind.
- **Paint by kind** came after: "Colours, choice 3".
- **Two tests asked of single battles what is only true of several.** *Nobody is left standing for want of a way:* one battle in some fifty has a tank wait its turn past 100 s, before this and after (mean of the longest wait 49 s in both, 48 battles). It now asks the thing itself: barred, no one backs off more than three times on one spot
  (12 to 35 times with the old fault put back), and of five battles one at the most past 100 s, none past 126. *Their great rockets land on your crawler:* 88 hits in 24 battles, 87 before, but none at all in a quarter of the battles, before as after. It now asks for a landing in three battles of eight, and that at most two of those flown send none.
- **How light they read** (`modelcheck`): as the ones before, a little under what is asked under the dark sky, as they were; the shield vehicle least of all. The colours of 7e are the place for it.

### Colours, choice 3 (vehicle-colours)

- **Where the paints are**: `vehiclePaint(side, kind)` in `palettes.js` (`HULLS`, `WEAPONS`, `BANDS`), the values as drawn for the choice. What stands on a hull is drawn in slots of its own (`MOUNT`, `vehicles.js`; `repainted`, `kit.js`), so a hull and its weapon are still one draw. `groundlook.js` puts them on, whoever built the vehicle: nothing in `src/sim/` is changed.
- **The bands** are each hull's own (`bands`, beside its drawing in `breakers.js` and `lances.js`) and go over its fans and tracks too (`uWhole`, `kitship.js`).
- **On the ground** (`wararound.js`): the shadow of the hull's size (`FEET`), the engine's light behind, from far off a light all round. One quad a vehicle, as the pool was.
- **Cairn wears the same**, by day and night, by its own forms' bands (the heavy hull is shorter there). No shadow or light on the ground was added there: there was no pool.
- **The Garage is not in the game yet** (section 13d is a design): there are no vehicles of the player's own and no page of it to paint. As the paint goes by the vehicle's design and not by who made it, they will wear it by themselves.
- **The bands on the small hulls are narrow** (tank, flak tank, rack, and at Cairn the siege gun on the tank's hull), after the first build had the Hegemony's look solid orange, above all from behind at Cairn: in bands they are a quarter of what
  is seen of a hull at the most from any way (from above, the Hegemony's rack 0.19 and tank 0.12, the Compact's 0.11 and 0.09), so the grey or white hull is plainly the larger part. With a flak tank's mount, which keeps its side's colour as drawn, it is under 0.35 from the front, a side and above. The large hulls'
  bands are as before. Less colour stands out less at night, so its vehicles with narrow bands give off 0.74 of their paint (those with broad ones, the battle's siege gun among them, 0.46; its navy 0.42), their bands lit 1.6 times over for 2.5, which leaves a band's own light as it was.
- **One thing stronger than drawn:** the Compact's light all round comes in from 340 to 760 off, not 380 to 900, for the ice, which is as blue as it is.
- **How far they stand out at Cairn** (`nightfoes`, 0 to 255, 60, 150, 300 and 500 off, before and after): the Hegemony's at midnight 97, 94, 88, 82 and now 97, 95, 91, 87; the Compact's 129, 127, 119, 113 and now 125, 125, 118, 111. At noon both are up, by 3 to 15%.
- **Rulings.** The command crawler and the walkers keep their navy's paint: there is one of each a side, no other has its shape, and neither was in the choice; the crawler has the shadow and the light. A great rocket in flight is a shot and stays as it was, its head in its side's colour, though on its rails it is now white and red: whose it is matters most as it comes at you. Posts' guns and bunkers are as they were, but the pool under them is the thin ring of light the choice was drawn with. Burnt hulks are the same browns to the last bit.
- **How light they read alone** (`modelcheck`, which now paints a vehicle as the game does; half of each over L*, blue sky, before and after): the weapons painted dark bring theirs down, as the choice is: the Compact's siege gun 34 to 20, arc gun 41 to 20, rack 45 to 26, shield vehicle 25 to 13, the Hegemony's siege gun 40 to 28, arc gun 42 to 25, shield vehicle 35 to 25; its flak tank, tank and rack are up. The tool asks 32 of a warship against the sky; these are seen from above on lit ground, with a light band at either end. The Compact's shield vehicle is the one to look at if any is found too dark.
- **The frame** (`gpuframe`, High, before and after): `groundwar` 8.4 and 8.4 ms, `groundcrawler` 6.8 and 6.8, `groundheavy` 8.8 and 8.9, `basefight` 7.0 and 7.0; no draw more in any.
- `sw.groundWar(role, sector, walker, biome)` (the console and films) puts the battle on another ground, to look at paint on it.

### Row 5, first half: the front line is won and lost (ground-front)

Behind the same key (Tab+PgUp). Runs reaching a battle, its pay, its mark on the map and its page in the guide are the second half; a defence is not tuned (it is far too easy) and waits for a design of its own.

- **Waves** (`src/sim/warforces.js`, over `waves.js`): section 3's squads by role and sector in 3d's waves. The first wave, three squads a side (two in a defence at sector 3, and of yours in any), stands on the ground. A wave is told by an event as its breath begins, and in that breath no new fliers of theirs come.
  Kinds: tanks and flak tanks first, siege guns and racks from the second wave, the heavy ones from the third; whoever has come least is next. The squads without end are gone from the game; tests that ask something of a battle under way hand it an army that never runs out (`ENDLESS`, `tests/groundwarkit.js`).
- **The end** (`src/sim/warend.js`): won, lost and both spent as section 3 has it. *(Rulings: a crawler and its guard do not keep an army from being spent, as the walker does not. Their force is counted a light vehicle 1, a heavy one 2, a gun 1, a bunker 2, a crawler 4; what your bombing run breaks counts with your wing.)*
  Over, nobody on the ground fires or can be hurt, the losers back off to their end, and the gate opens over your end. *(Won, only once the sky is clear: `src/sim/lastfliers.js`, the rule of an attack on your base. `ended` is the ground's end, `over` the battle's; the limits of section 10 on its length are of the ground.)* Nothing is paid; `warOver` carries the sums.
- **Dropships** (`src/sim/wardrops.js`): from the second wave, one of theirs a wave (two from sector 8) and one of yours, 150 to 250 behind the foremost place and off the lanes. *(Rulings: the load is two tanks and a flak tank, since nothing longer fits beside two tanks; siege guns drive in. It sets out 20 s before its wave. With no level ground for it, the squad drives in. It keeps Cairn's hull and shield. From sector 5 two darts come with each of theirs, and win no bombing run; one more raid comes for yours.)* The hull is 1.25 of Cairn's by one size, `lander.size`, 1 at Cairn.
- **A battle does not wait for good.** A squad only ever drove forward, so one that had gone by a gun on the strip's other side, by a place that fell behind it, or by the last of the other army, stood there for good. Five causes, each mended where it lay:
  a vehicle stops only for one of theirs it can hit from where it stops (within its reach, and before it by more than 0.6 of how far aside), where it had stopped for any up to 260 aside; the gun or bunker that keeps the place it is to take, and with nobody to come on either side any of theirs, it fires at wherever they stand, not only across the line *(ruling: "never along it" is for a line, and there is none by then)*;
  one that keeps behind its tanks drives on for a tank that waits for it, whichever side of it that stands; one that backs off never backs up the ramp of its dropship, where it counted as aboard again and let nobody by; and the last of a battle drive at twice their speed with nobody before them. What was there before stays: a squad gives ground and crosses to what it has gone by (`turns`), a siege gun or rack with no tank left goes on alone, flak tanks, shield vehicles, arc guns and great rockets alone are an army spent.
- **Won by breaking their army**, the places nobody holds turn yours one a second, and the last line is said after the last; so with a battle lost. Both armies spent, there is nobody to go there and they stay as they are.
- **What you see and hear** (`src/sim/warwords.js`): every line in the comms, once, 8 s apart, the walker's two before the rest. Five squares under the goal, in their holders' colours, hollow for nobody's, a gap where the line runs; the line across the whole radar; the ground targets' own bracket on a loaded dropship; a horn as a place falls, high for yours, low for theirs.
- **A post fought over** has a thin smoke at its mast, 95 to 125 high, in its holder's colour: with a vehicle of the other side within 150 of it along the strip, or while it is being taken, and 6 s after. *(Rulings: nobody's place has pale smoke, with both sides by it, and the taker's colour while it is taken. The colours are dull, so that what can hit you stays the brightest thing there.)*
- **Dust before a wave** of theirs: seven banks, 30 to 62 high, rise one after another across their end of the strip through the breath and thin out as the wave drives in (`warline.js`). It is drawn with the smoke that was there, in the same draw. Every bank of dust and smoke now thins toward the ground it stands on, which cut them off flat, and is the colour of that ground's own dust (in a forest it was a desert's).
- **A save's first battle** has two lines more after its first, in the speaker's words: "Break what holds a post and we take it." and "Our guns fire at whatever you hit." (`progress.fronts`, kept when you start over with a new ship; the debug key's battle counts.)
- **On Low** a mast's lamp showed the Hegemony's orange as yellow and the Compact's blue as cyan, since nothing there takes light over white down again; each is its own colour now.
- **You take less of a hit the further you go**: the whole of it at sectors 3 and 4, 0.6 from 5, 0.5 from 8, 0.45 from 12 (`HITS_YOU`), whoever of theirs it is from, the walker too, and your wing the same. Section 3 had the whole of it everywhere. With twelve vehicles, stands and fliers firing by the sector's own damage, the average pilot could not win the later ones as often as section 10 asks.
- **Hulls are thicker**: a vehicle's 3 times Cairn's at sectors 3 and 4, 2.2 from 5, 1.4 from 8 and 1.2 from 12 (`TOUGH`), a post's gun and bunker 2.5, 1.9, 1.4 and 1.2 (`POSTS`); a post's gun does not mend its shield.
- **The battle over, their walker is out of it too**: it lets you go, walks home, fires no more and nothing hurts it.
- **The walker** sets out with their third wave, or as two of their places are lost, in place of its 100 s; with its army spent it walks home.
- **The wing** goes for what you have hit on the ground in the last 8 seconds, whoever flies first (counted 400 nearer), by one mark on the ship (`forWing`), which only a battle sets.
- **A siege gun between two marks as far off as each other** turned from one to the other and never fired: in 54 of 160 set-ups. In a battle it now lays on one till that shell is away. At Cairn it is as it was (backlog).
- **What the pilot does turns it; the army by itself loses the ground slowly.** Four things follow the pilot, and none of them is harm of theirs to anyone:
  a post of theirs broken by you, your wing or a bombing run you earned (one of its two at least) is **open**: theirs on the ground gives ground for `OPENED` seconds as it is the next before your army, yours goes on without a halt till it has the place and fires harder while it does (`FIRE.opened`), and two squads more than your waves have come for it (`MORE`), wherever the post is.
  Before a place that has no guns of theirs (the middle one of a push, nobody's as it begins; one of yours they took) it is the first post behind that opens the way: by the place's own guns alone, who broke both posts first and then saw the middle place lost had done nothing for his army, and that was every battle lost of a pilot who only bombs stands.
  Broken before its turn, it counts as the one before it falls; behind their last place there is nowhere to fall back to. What you hit is fired at harder than the rest, as before (`FIRE.spotted`). Each lot of theirs in the air that you break brings a bombing run, where it was every second one.
  With only their last place left they do not wait to send their next wave (`waves.js` `hurry`), so a push is not over in its first two minutes.
- **Two more causes of a battle without an end, both mended.** *Wrecks shut the strip:* the last 24 to fall are driven round, and a way that found every gap taken went through a trench instead, which counts as no way at all, so nobody more of either army found a way in and "both spent" could never be so (squads still to come). What nobody can cross now always costs more than a wreck, which can be driven over.
  *The last ones never came round to a gun they had passed:* one that was barred as its squad turned back threw its way back away for a new one, stood at the head of that and shut the rest in; and a squad wide apart went back by how far its middle was aside, not whoever of it was furthest, so it never came near enough to cross. It goes back by its furthest now, and further each time in a row.
- **Hands** (`tests/warpilots.js`): the one who stays over 300 could not hit at all. It flew at 310 and pulled up as soon as its nose was down, and a bolt reaches some 460. It now flies over at 500, dives steeply from 300 off and pulls out by 300, and counts what is on the ground by how far along it lies, or it would leave it for whoever flies near. That is what a pilot who stays high does; under 285 for 1 to 2 in 100 of the time.
- **Measured** (`warfight`, 40 battles a row; the whole table is in the plan, `docs/superpowers/plans/2026-12-28-starwake-ground-front.md`): every least share of wins in section 10 holds. *Short of section 10:* the average pilot wins 97.5 in 100 in four rows of eight, where 95 is the most (93 over all); a push is won in under four minutes at sectors 3 and 12 (3:27 and 3:49); the army breaks more than half in six rows of eight (51 to 65%). *What holds it from now on* (`tests/frontbands*.test.js`) is a small sample, which catches a battle gone wrong, not one that has drifted by a few in a hundred: for that, `warfight` again. A pilot who circles and never fires won none of 128 (64 alone, 64 with a full wing) and lost in 2:59 to 8:05. Not held by a test nor measured: the scenery on and off, the crawler left or broken first, each stock ship and gun.

### Row 5, second half: a battle met in a run (ground-runs)

- **Which are dealt** (`src/sim/fronts.js`, `offerFronts` in `run.js`). From sector 3, on a desert or a forest the Bloom has no part in, two in three of the rival's planets and one in three in open space, drawn last on a stream of their own. No other card changes by it (`tests/fronts.test.js`).
  Sieges, walker yards, and lava, ice and rock come later. *(Ruling of the coordinating session: a defence is not tuned, so your own space deals none; `FRONT_ODDS.defend` is 0 and is what switches it on.)*
- **The fight above is always two waves**, and no boss. Section 9's fleet battle in their place never comes up, as none is dealt over a planet. A planet where your wing attacks can be a front too. None where the run is owed a boss; the row of boss-less sectors stays as it was.
- **Pay** as section 9's table: half for winning, with the sector's clear; half by the share of their force that you, your wing, or a bombing run you earned broke (`earned` in `groundwar.js`). That share is all their vehicles, stands and dropships pay: no points of their own, and no combo. Their fliers pay as ever.
  An attack that fails moves nothing and pays no clear; the gate opens and the run goes on. A battle won counts 2 for mastery, and 5 on the war's line (2.5 in open space).
- **Read** on the map by five squares under the planet, in their holders' colours, and `FRONT LINE: ATTACK` (or `BOTH ATTACK`) with the most it pays; in the comms on arrival, on the way down, won and lost; in the run's details by `Ground battles`, and by the war's movers.
- **The guide** has a section Ground war: the front line, the bunker, the shield vehicle, the great rockets, the arc gun and the command crawler. The front line opens once you have flown over one, the others once one was destroyed. They stand there and do not fire, as they have no army to fire for.
- **Down, nothing is decided.** Once you are shot down the battle goes on and neither side can win it: it counts as none. *(Ruling.)*
- **The command crawler and its guard** (from sector 8) are paid by their share like all else of theirs.
- **Walkers on their own have left the deserts** (`GROUNDS` in `walkerpath.js`): there one comes with an army, from sector 5. Forests keep theirs, where no battle is dealt.

### Row 11, its ground: lava, ice and rocky worlds (ground-lands)

A battle is now dealt on every ground section 9 counts on (`FRONT_GROUNDS`). Defence, and what losing one costs, are the rest of row 11.

- **The strip on each** (`src/gen/battlefield.js` `LANDS`). *Ice* needed nothing: its cracks are smoothed over with the rest. *Lava*: the strip and the walker's road stand at least 9 over the lava, eased up to it, so no pit or trench is dug down to it, and lakes lie at its sides; before, 105 of 200 worlds had lava on the strip, up to a quarter of it. *Rocky* keeps 9% of its rise and fall, not 15, and goes back to its ridges over 600, not 260.
  On 200 seeds each no way of a vehicle is 18 degrees or more (at worst lava 14.4, ice 15.1, rocky 17.0), and each of the three walkers walks its whole road, a crawler on its way or none. Tests hold 100 seeds of each.
- **A slope told wrong.** The siege gun's feet are not even round its body, so the higher the land lay the steeper it seemed, and on 2 of 200 rocky worlds it stopped half way. Put right for a march (`walkerpath.js` `planMarch`). *(Ruling: not for walkers on their own, whose beats on forests it would move; in the backlog.)*
- **What each looks like** (`src/render/warland.js`). *Lava*: the crust is shelled to pale ash, and its glowing cracks are gone but at the bottom of the greatest pits, which went through it; black plates round them, and one clod in five of a shell's earth is molten. *Ice*: trodden snow with dark blue ruts and pits, slabs of blue ice thrown out of them, white dust.
  *Rocky*: pale broken stone, blocks round the pits, and neither grass nor moss where the ground is torn. The plates are in the draw of the traps. The planets' skies are as they were. The desert and the forest look as before.
  *(Ruling: section 3c wants nothing that is only drawn blue or orange within the strip. The pits are a dull, dark red and never move, the molten clods darken as they fall, the slabs are paler than the Compact's blue and give no light. What can hit you is still the brightest thing there.)*
- **As hard as on the desert.** `warfight`, average hands, 20 battles a row (40 for the desert and rock):

| | Won | Your army's share of their force, mean of the eight rows |
|---|---|---|
| Desert | 299 of 320 | 53% |
| Lava | 155 of 160 | 55% |
| Ice | 153 of 160 | 55% |
| Rocky | 293 of 320 | 50% |

  The army's share is over section 10's half on the new grounds as on the desert (the miss recorded above): it is no worse there, and the new test does not ask for it. Weak hands won 68 of 80 on lava and 70 of 80 on ice; weak hands on rock, and strong ones, were not measured.
  A rocky world was harder at first, 133 wins of 160 where the desert has 152 on the same seeds (144 since): ridges close to the strip shut a pilot in. So the ridges were moved off (the 600 above), not the band. `tests/frontbandsgrounds.test.js` holds a small sample of each.
- **Walkers on their own have left rocky ground and ice too** (`GROUNDS` in `walkerpath.js`); forests keep theirs. An airfield and a lone walker no longer meet, so the test of that pair is gone.
- **How often** (`groundruns`, 1,500 runs, both navies alike), by the odds of section 9:

| | A run of 10 sectors, before | now | A run of 14, before | now |
|---|---|---|---|---|
| Planets with a battle | 8.1% | 21.2% | 7.5% | 19.9% |
| Battles a run | 0.18 | 0.47 | 0.25 | 0.66 |
| Runs with one | 1 in 5.9 | 1 in 2.5 | 1 in 4.4 | 1 in 1.9 |
| Bosses a run | 3.89 | 3.72 | 5.31 | 5.07 |
| Walkers on their own, and with an army | 0.18, 0.12 | 0.03, 0.30 | 0.30, 0.19 | 0.06, 0.49 |
| Credits a run | 6,825 | 6,840 | 12,504 | 12,525 |

- **One planet in three** *(Owner; the odds are the coordinating session's ruling)*. The table is by the odds of section 9, which fell short of it with your own space at none. `FRONT_ODDS` is now 0.85 in the rival's space and 0.95 in open space, so that some planets of the rival's keep their sites and airfields. Measured as above, for runs of 10 and of 14 sectors:
  32.4% and 30.6% of planets, 0.72 and 1.02 battles a run, one run in 1.8 and in 1.5 with one; 3.59 and 4.89 bosses a run (3.98 and 5.45 before there were battles), 6,868 and 12,591 credits. Once your own space deals defences these come down again: by reckoning, all three at 0.75.
- **A frame** (`gpuframe`, full air, ratio 2): on High 7.8 ms on lava, 8.5 on ice, 7.9 on rock from 150 up, beside the desert's 8.5, and no more from 60 up; on Low 3.1 to 3.4 (limit 12).
- **The film:** `npm run film -- ground-lands <out>`, 48 s.

### Row 18, the Garage at Cairn: its building, its vehicles and its repairs between battles

- **On sale** since row 19's second half: a tenth place on the base's screen. A save from before has no field of it and loads as it was.
- **The building** (`src/gen/garageplan.js`, `src/render/base/garage.js`): two bays, four, six on two floors at (-254, -58); the lit bays with the vehicles in them, a ramp, a watch tower, vaults of lit glass, a round lift under a curved gantry and a pad for the next. Its lot is `l10`, apart from the nine of `LOTS`, takes nothing else and cannot be moved from. Solids in `basestands.js` for each level, held to what is drawn.
- **A change from 13d: one way in went through it.** `WAYS[9]`, from the north-west, was laid after the ground was measured. With a Garage (and only then) that way breaks the same section of wall 60 further north and goes round it, and the repair rigs' lanes are laid round it too (`WAYS_BY_GARAGE`, `createBaseTerrain(true)`: 0.34 s, once).
- **Rules and save** as 13d: `vehicles: [{ id, make, level, hull, broken }]` in the order of a line; each that the places left have room for stands ready, a heavy one taking two, and the rest wait in store. **Any number may be bought**, since the store holds what has no place. The bay's level is on the building (`bay`).
- **After a battle** (13e): the hurt are whole after 2, 1, 1 sectors cleared and wrecks after them, 1, 1, 2 at a time, for nothing; a wreck can be paid for (a quarter) or salvaged. The Builders' yard mends the building and never the vehicles; Fix all leaves them out.
- **What each shoots at** stands on its row in the words of the guns: `HITS GROUND`, `HITS AIR`, `HITS GROUND AND AIR`, and for the shield carrier `HITS NOTHING, SHIELDS OTHERS`.
- **A frame** (`gpuframe`, ratio 2, six vehicles in): before its doors 6.4 ms on High and 1.9 on Low, beside 5.8 and 1.5 on a base without it; over the whole city 7.8 and 3.1.
- **Left to row 19:** driving out by the gate and fighting, the instant repairs in a battle and their words on the screen, what they count for in a skipped attack, attackers that go for them, `hurtAt` called by a fight, and the balance of "everything bought".
- **The film:** `npm run film -- garage <out>`, 58 s.

### Row 19, its first half: the Garage's vehicles drive out and home

*(Owner, 29 December: "ensure the ground vehicles can actually move from parked straight onto the battle field.")*

- **From where they are parked** (`src/sim/garageways.js`, `src/render/base/driving.js`): the parked vehicles themselves leave one after another, out of the bays, off the lift, down the ramp from the upper floor, out by the west gate and round outside the wall by the north to posts before the side attacked; and home by the same way, each to where it stands in peace: of the hurt and the wrecks the first has the lift, the next the pad by it. Pure functions lay the whole of it as they are asked; a frame only looks it up. No mover and no triangle more than the parked base has.
- **The building was changed to let them:** taller lower doors, a side door upstairs to a round landing and a wider ramp, the lift and the gate's leaves pieces that move. Each vehicle of both navies' makes is driven over its whole way against all that is drawn, trees and boulders too (`tests/garagedesigns.test.js`).
- **The clock** (the table is in the plan, `2026-12-29-garage-ways.md`): from the alarm two stand at their posts within 57 s on every side, before the enemy's first vehicle comes within 140 of the wall (60 to 70 s). The last one still comes up to 20 s after it to the north-east, and up to 13 s to the east and north. *Ruling:* the open road is driven at 28, and no earlier alarm: the player should see them leave.
- **Posts:** the first out takes the one nearest the enemy's lanes; they stand unevenly deep, off those lanes and clear of the guns, a flak tank behind the rest and a siege gun by the wall.
- **The low wall:** with a Garage the bridge over that gate is raised 3 at wall level I and 1 at II, so that they pass under it, and is as solid as it is drawn: a shot that crossed less than 3 (or 1) over it there now stops. Nothing else of an attack changes, and at level III or without a Garage nothing at all.
- **A frame** (`gpuframe --passes`, ratio 2): all six driving out, 8.0 ms on High and 3.6 on Low over the whole city, 8.3 and 3.1 from over the gate; the same city with them parked 7.8 and 3.2.
- **In a fight** what breaks takes nobody off the road; if the Garage itself breaks, those who are out of it stay out (13d), where they are, and have no way home till it stands. Called home early they go on to their posts first. A wreck stays where it fell. *Where they stand in peace* changed for this in one thing: with a heavy one on the lift the bay beside it is taken last, and none that is ready stands on the pad by a heavy wreck, since neither could pass the other; so whoever lives comes home and goes out again, whatever was hurt. When the attack is over or left, those still out are parked again at once: the second half sends them home before that.
- **Left to the second half:** who sends them in an attack, their fighting, repairs in a battle, balance, the sale. A base without a Garage is drawn and fought as before, to the last bit.
- **The film:** `npm run film -- garage-out <out> --sound --mb 12`, 58 s.

### Row 19, its second half: they fight, and are on sale (garage-fights)

- **At the alarm** (`src/sim/garagefight.js`) all that stand ready leave by the ways of the first half, laid a piece a step (1.2 ms at most), and fight as ships of yours with their own kind's weapon, at 60 to 120 before the wall. They never chase: hit or crowded, one backs off or shifts a little at its post, never into the way of one that goes by; one that is in the way of another folds up and goes to its post first. Between waves, with nobody near, they go round the wall to the next side.
- **They are fought:** none of the attackers' vehicles, walkers or Bloom soldiers goes for one of these while a gun of the base is in its reach (`JOBS`, `basevehicles.js`; those sent for buildings take the town and the Garage before either); but a tank or a walker that one of them has hit turns on it before all else, and so does most of a pack of soldiers. Siege guns shell the town, then the guns, then these, and the Garage only with none of those in reach. A quarter of the raids that would go for a building go for them, each raider for another one, while any is outside the wall (`RAIDS.cars`; a small raid ends before one is sent at a building), and a raid at the guns takes the nearest of the guns and of these at their posts. A dropship with no squad left goes for the tower, but where one of them broke the last of that squad it hangs over them first, for `HARRIES` (45) s: they neither hasten the tower's fall nor hold it off.
- **Repairs** as 13e has them: at a third of its hull one asks to go in, never more than half of them away; a quick repair is kept for each that has had none; then 30, 20 or 12 s for seven tenths. A Garage that breaks shuts in who is still parked, and sends out again, as it is, whoever was driving in.
- **A wreck lies where it fell and is pushed aside** *(ruling: the cheap true way of the two)*: whoever comes shoves it off its road at a crawl, and never drives through it.
- **The gate** opens for them and shuts with an enemy near unless one of yours is in it. Open, shots and fliers go through it, and an enemy vehicle that has reached it may drive in; shut it is as solid as before.
- **After it** they drive home, a hurt one onto the lift, and the save has each hull as the fight left it. With the Garage broken they stay at their posts.
- **Above and below:** `both.garage` holds quick repairs, hulls and wrecks. While you are above they count as guards for a squad that is met there, and are worn by it; back below they stand before the side of the wave that is on.
- **The Bloom's packs left alone meet them by the same rule** (`baseboth.js` `getsIn`, joined with `bloom-both`): once, as the pack gets in, the vehicles count in the guard in its way and two of them are worn; while it goes on at the tower after that they are not met again. All pods of an attack together wear them as a navy's dropships would (`squadsIn`); so too an attack on the ground alone that you leave, where each pod had counted as a whole squad (4.6 vehicles' worth of hull in a siege, 2.8 as skipped). Back below they stand before the side the wave's first pod comes down on. Won of 24 (`basefight --by bloom --kind both`, seeds 1 to 24):

  | without, with six light ones | assault at 8 | at 12 | siege at 8 | at 12 |
  |---|---|---|---|---|
  | nobody, full base, one crossing (as `bloom-both` measured it) | 20, 20 | 16, 17 | 14, 16 | 13, 14 |
  | nobody, full base, from the ground | 23, 24 | 22, 23 | 10, 13 | 11, 16 |
  | weak, usual base, one crossing | 18, 20 | | 19, 22 | |
  | average, usual base, one crossing | 24, 24 | | 24, 22 | |
  | weak, above all through | 19, 19 | | 22, 23 | |
  | average, above all through | 21, 21 | | 24, 24 | |

  Outside the 18 to 20 assaults and 10 to 14 sieges asked for: assaults at 12 with a crossing (17; 16 without vehicles), assaults from the ground (24 and 23; 23 and 22 without), sieges with them at 8 with a crossing and at 12 from the ground (16 each). Not tuned here. With nobody at the stick and above all through, the full base falls in every assault with them or without. A pack's share of the tower hardly minds the guard in its way (`PODS_ALONE.past`), so left alone they save things rather than the tower.
- **Told:** `CAIRN TOWER · 5 VEHICLES` on the tower's row, and four lines in the comms: going out, one hurt and going in, one lost, no quick repairs left. On the radar they are your side's.
- **A base without a Garage** is attacked as before to the last bit (18 traces of Cairn, 161 in all).
- **The film:** `npm run film -- garage-fights <out> --sound --mb 12`, 56 s: one battle played, the flak tank's hull and a tank's lowered at set seconds so that one goes in and one is lost.
- **A frame** at ratio 2 with them out in an attack (`gpuframe --scenes garagefight,garagepost`, the best of 5): over all of it 7.4 ms on High and 3.4 on Low; close behind one at its post 11.7 and 2.8, under the 12 allowed on High.
- **What was wrong before the balancing.** The enemy left them alone (its raiders took "the nearest gun", hardly ever one of them; dropships and siege guns passed them by), and a usual base fell sooner with them: they killed squads sooner, and a dropship with no squad goes for the tower. Both are mended above.
- **Whose doing it was** that a dropship has no squad left goes with every way to lose one: a vehicle shot, a load shot off with its deck, a stalker that burns out (whoever shot its last leg off, kept in the record as "one of the Garage's", since ids do not outlast a crossing).
- **The weight** (`FIRE`, `AIR`, `STOUT` in `garagefight.js`: half the fire they first had here, hull 0.95 of a light one's own and 0.72 of a heavy one's). Nobody flying, everything bought, wins as of 24 at sectors 8 and 12 (48 fights a figure; without any and with the empty Garage as measured before the attackers' choice was mended, 96 and 48, and 48 for assaults), and what a fight costs of them:

  | | none | empty Garage | six light | one heavy and four | three heavy |
  |---|---|---|---|---|---|
  | Siege | 11, 11.5 | 13, 13.5 | 11, 13 | 12, 13.5 | 11.5, 15 |
  | lost, quick and timed repairs | | | 1.4, 2.0, 0.1 | 0.9, 1.3, 0.1 | 0.3, 0.7, 0 |
  | Assault | 21, 18.5 | | 20, 18.5 | 21, 16 | 22.5, 19.5 |
  | lost, quick and timed repairs | | | 0.8, 1.5, 0.1 | 0.6, 1.0, 0 | 0.1, 0.4, 0 |

  So everything bought, six light ones with it, holds 20 and 18.5 assaults, inside the 18 to 20 the owner asked, and 11 and 13 sieges, inside his 10 to 14. Three heavy ones hold more: 22.5 assaults at sector 8 and 15 sieges at 12 (his figures are for `EVERYTHING`, the six light ones). *What moved it before that:* fire hardly at all, hull above 1.1 a lot (at 1.25 and 1.4 six light ones won 16 to 17 sieges), below it not, but more were lost; how long a dropship hangs over them, nothing. *Ruling:* half the fire, and a hull with which one or two of six light ones are lost in a siege.
- **With a satellite at IV as well it was too much on the ground**, sieges held 20 and 16.5 times of 24 at sectors 8 and 12 where 16 pass, and neither fire nor hull moved it. *The cause, by tracing the same fights with and without them:* not what they shot, but what they were shot at instead of. Three things, each a fault in whom the attackers chose:
  - **The Garage drew their siege guns.** It is the building nearest the north-west ground, where two in five of all vehicles land, and lies under your domes: all of those guns' shells went at it and next to none came through (159 shells in 8 fights did it 106 harm, of 1,224 a hull), and the guns, the wall and the town before them stood. With the satellite the base with an empty Garage held 50 of 72 sieges at sector 8 where the base without it held 42 (at sector 12 43 and 44).
  - **The vehicles were weighed as guns of the base**, and they stand before the wall, so whoever came shot at them first: seven minutes into a siege at sector 8 the attackers' vehicles had done the guns 357 of harm in place of 681 and the wall 217 in place of 646 (16 fights). Over the whole siege the repair rigs, with less else to mend, gave the tower 1,445 of its hull back in place of 877, and it is the tower a siege is lost by.
  - **Every raid sent for a building went for them instead**, so that the town, and the guns and wall by it, were spared all of those.
  - *Ruling:* whom they choose was mended, as above, with nothing said of a satellite. As fewer shoot at them they have less hull (`STOUT`), or hardly one was lost; 0.95 of their own, which costs a full base no wins. At 0.8 a weak pilot over the usual base at sector 8 gained nothing by them in a siege (21 of 48, 20 without any); at 0.95 he wins 31, as at 1.1. A base without a Garage is attacked as before to the last bit (18 traces of Cairn).
  - *With the satellite now* (36 fights a cell, `tests/basebandssatboth.test.js`): sieges on the ground 23 and 23 where 24 pass, one cell over its limit: assaults above and below, from the ground, at sector 8, 36 of 36 where 35 pass (67 of 72, 22.3 of 24, over the owner's 20 to 22). *What decided those* (72 fights a figure): not the satellite's alert (68 with 2 ships up as you arrive in place of 8), nor the Medical bay's shorter wait (68), nor its great gun (69 without), but the shots it takes in Cairn's place. Of the cruiser's eight, four go at IV itself and the cruiser made up for three, so that one never came down.
  - *Ruling:* in an assault the cruiser makes up for all four (`ABOVE.again`, `cruiserabove.js`), as it did for the two or three that a lower level stands: Cairn has its eight, only later and closer together. That cell is then held 65 times of 72 (21.7 of 24), at sector 12 63 (21). With you above it costs one of 24 as well: 61 and 58 of 72 at sectors 8 and 12 (20.3 and 19.3 of 24) where it was 64 and 61, inside the limit (18), the last a little under the owner's 20. Sieges stay as they were, IV sparing Cairn one shot of five. In space alone nothing is made up for, before as now. What a player reads of the satellite stays true: it is fired on first, stands four shots at IV, and once it breaks they fire faster on Cairn.
- **Known and left:** one that drives along the wall to another side can graze a siege gun at its post by a corner, for a thirtieth of a second (full base, mixed vehicles, sieges at sector 12, seeds 101 and 102 of 101 to 104; with six light ones none). Whoever sends it off asks whether it meets the others as they stand facing out, and the gun has turned a tenth of a radian to its mark. To mend it, one at its post would have to keep to its facing while another goes by.
- **The Bloom's attack** meets them as a navy's does, its soldiers and they fighting each other: on the full base with nobody flying 22 and 17 assaults of 24 at sectors 8 and 12 (19.5 and 16 without), 10 and 10.5 sieges (7 and 10.5). Over the usual base at sector 8 a weak pilot wins 23 assaults and 19 sieges with six light ones, 16.5 and 16.5 without; an average one 23.5 of each with them or without. A raid on that base with nobody flying is held 4 times in 48 (once without them), an assault never. (48 fights a figure, at the hull and the attackers' choice as they are now.)
- **Where you fly they are felt:** a weak pilot over the usual base at sector 8 (48 fights each) wins 19.5 assaults and 10 sieges of 24 without them, 21 and 15.5 with six light ones, of which 2.1 and 3 are lost.
- **With nobody flying the usual base is lost** with them as without, and no sooner: at sectors 5, 8 and 12 its tower falls after 209, 212 and 194 s without any, 226, 217 and 203 with six light ones, 227, 215 and 204 with a heavy one and four, 226, 214 and 203 with three heavy (assaults, 48 fights a figure, as it is now).
- **The tower's fall** wrecks those that stood ready as the attack began, never one that waited in the store.
- **Skipped or left** (`src/sim/garagealone.js`) they count as guards by their levels, a heavy one double, and two of them are worn by each squad, a heavy one twice as likely as a light one. As many are lost so as in the flown fights, within a quarter (`tests/garagealone.test.js` holds it): what the tower's fall breaks is left out on both sides, as no skipped attack fells it. The message names wrecks apart from what the yard mends (`3 BROKEN · 1 VEHICLE LOST`).
- **"Everything bought"** in the base's limits is `EVERYTHING` (`tests/basefightkit.js`): with six light vehicles; the numbers are as they were.

### Row 22: a pilot of no side is hired (hired-fronts)

- **Who pays** (`src/sim/fronts.js`, `frontOn`): in a navy's space the other navy, to attack it; on the two navies' border and in open space either, drawn on the card's own battle stream, both pushing. Open space is not in §11's row: it is read from "open space always a front line" and the rogues' row (a front line between the navies there).
- **The same battle:** `FRONT_FROM`, the grounds, the two waves above, no boss, the walker, the pay. The card's `front` has `hired` besides `theirs` and `role`.
- **One planet in three, as the owner set** *(the odds are the coordinating session's ruling)*. A navy's pilot has none in their own space; a pilot of no side has no such space, so at a navy's odds half their planets had a battle. `FRONT_ODDS.hired` is 0.6 in every space. Over 400 runs of 10 and of 14 sectors, a card drawn at random at every warp:
  31.9% and 31.6% of their planets, 0.82 and 1.16 battles a run (a navy's pilot, measured the same way: 34.7% and 32.9%, 0.90 and 1.21).
- **Your side there** (`world.js`, `flies`): on the ground, over it, you and your wing are on the hirer's side, so its army is friendly and its control speaks. The ship is as it is: untyped shield, no side's perks, your own paint. Above the planet you are still of no side.
- **As other hired work** (an objective flown for no side): no standing, no line of the war, no squadron. The navies do not react to whom you flew for.
- **The card** says `THE HEGEMONY PAYS UP TO …`; the posts under the map's picture are the hirer's.
- A pilot of a navy or the Bloom is offered the same cards as before, to the bit (1500 seeds of 14 sectors each).

