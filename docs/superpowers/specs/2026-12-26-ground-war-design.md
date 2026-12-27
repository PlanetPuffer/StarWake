# The ground war

2026-12-26. Design only: nothing in the game changes with this document, and nothing is built before the owner says yes. The pictures are the
game's own renderer, models and ground (as it is, not yet eased), with rough models of what is new: `docs/mockups/ground-war/ground-war.jpg`, drawn by `draw.mjs` beside it. Each choice is marked *(Owner)* (said by the owner), *(Ruling)*
(follows from their earlier words or from the code) or *(Proposal)* (mine, open until the owner has seen it).

*(Owner)* "Another thing we wanna spec up is why we have walkers on these planets. They seem rather out of place now that I'm thinking about it. Can
we have some kind of ground war? And that's where we can place in all the new ground units maybe new ones as well and have the walkers there?" Then:
"Yeah we can have both siege + frontline right? ... Technically a siege is just frontline with buildings that needs to be destroyed right? We can have
defensive role and offensive role. And also a walker yard too with some ground defenses that is anti air."

## 1. The whole of it

- **Two armies fight over a strip of ground, and you tip it.** Five places stand along the strip, 300 apart. Each is held by a side. The line runs
  between the last place that is yours and the first that is theirs, and it moves when a place changes hands.
- **Front line:** the five places are posts (a gun, a bunker, a mast). **Siege:** the same strip, but the two places at one end are a wall and a town.
- **Your role** follows from whose space it is: you attack in theirs, defend in yours, and in open space both sides push. *(Owner: both roles.)*
- **Left alone, your army loses.** Any ship and any gun can turn it, in any order, by bombing or by helping the army. *(Ruling: never force one way.)*
  Fighting only the fliers helps, and wins about half the time.
- **A walker leads an army, or sleeps in a walker yard, and stands nowhere else.** *(Owner)*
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
  builder keeps less of the ridges. A test holds every lane of every planet under 18 degrees, and the walkers' way under each one's own (gantry 15, siege gun 20, keep 25).
- **Where it lies:** place 1, your end, stands 350 ahead of where you arrive; the strip runs away from you, up to 35 degrees to one side. Place 5 is then
  1,550 off, at the end of the haze: you see your own army first and the enemy's end as smoke and flashes.
- **Armies keep to five lanes** along the strip, 80 apart (0, 80 and 160 either side of the middle), the middle one a worn road. A squad gets three that lie side by side, the threes in turn. None ever leaves
  its lane, so none can meet a cliff, water or a hole. *(Ruling: "nothing walking through holes, cliffs, walls or lava".)* A lane that a wall closes ends there until the wall is broken.
- **Walkers have a way of their own**, 300 off the middle on the wide side: their feet are 92 to each side, which no lane has room for. It runs 300 on past place 5, into the haze, and past a town, not through it.
- **What the planet does without there:** a river or crater field (they reshape the ground), sites, convoy, landmark within 200, herds, and all large
  props on a lane.
- **Where there can be none:** the ocean and a gas giant (no ground), an alien world and any planet the Bloom holds or fights for (section 11). A city's
  ground is flat enough everywhere, but its streets are another fight: later.

## 3. The battle, for front line and siege alike

**The five places** are numbered from your end. A post has a flak gun, a bunker and a mast; the last post of each side has a missile battery too.
The mast stands 40 beside the middle lane, the bunker and the gun between the outer ones, so no lane is blocked.

| Role | Whose space | Yours at the start | Theirs | Squads: theirs, yours (sector 3, 5, 8, 12) |
|---|---|---|---|---|
| Attack | the rival's | 1 | 2, 3, 4, 5 | 6, 7, 8, 9 and 8, 8, 9, 10 |
| Both push | open | 1, 2 | 4, 5 (3 is nobody's) | 7, 8, 9, 10 and 7, 7, 8, 9 |
| Defend | yours | 1, 2, 3, 4 | 5 | 8, 9, 10, 11 and 6, 6, 7, 8 |

- **A place falls** when its gun and bunker are broken and a vehicle of the other side, in any lane, has been level with its mast (within 60 along the strip) for 4 seconds, with none of its own there.
  The mast's lamp goes dark, then lights in the new colour. A place taken gets no new guns: whoever's vehicles stand there hold it, so it can be taken back.
- **The enemy is always the rival navy**, in open space too, where the code would send rogues (`raiderSide`): a battle sets whose raiders, guns and dropships the sector has.
- **A squad is three vehicles**, two of them tanks. Each side starts with two squads on the ground. A new one sets out when fewer than six of its
  vehicles are left, at least 30 seconds after the last. **At most 8 vehicles a side drive at once.**
- **They come** up their own lanes at twice their speed (18) up to their own line, then at 9 as today: 33 seconds from one place to the next. From sector 5 every third squad
  of the enemy's comes by dropship to their place behind the line: a target worth leaving the line for.
- **Whom they shoot:** a tank the nearest vehicle or stand ahead of it; a siege gun stands, bunkers and walls; an enemy flak tank you, one time in four a squadmate (`markFor`); your own flak tanks the fliers. One hit by you turns its
  light gun on you. Only you and your wing can hurt their walker.
- **Your army fires at what you hit.** Cairn's rule, as built (`spotted`), and a few numbers to start the measuring from. A broken ring in your colour stands round what you have hit.

| The share of its damage a gun does | |
|---|---|
| Yours, at what you have hit in the last 8 seconds | 0.65 |
| Yours, at anything else (Cairn: 0.05; an army must look like one) | 0.15 |
| Theirs, at your vehicles and stands | 0.2 |
| Either, at a wall or gate | 0.5 |
| Anyone's at you or your wing | whole |

- **Won** when their last place falls, or when their army is spent (no squad to come, no vehicle left) and no gun or bunker of theirs stands; so a pilot who bombs everything alone wins too.
- **Lost** when your place 1 falls. When your last squad is spent, theirs come on with what they have.
- **Both armies spent** and posts still standing: you can go on and break theirs. If nothing of theirs has been broken for 60 seconds it is over, and whoever holds more places has won; as many each is lost.
- **There is no clock.** Armies run out of squads instead, and that ends it: 4 to 6 minutes. *(Ruling: "no countdown objectives yet".)*
- **After it** the gate opens over your end, won or lost. The losers drive back to their end and stand there, guns down, no longer targets.

**What tips it**, none of them needed:

| You do | It gives |
|---|---|
| Break a post's gun and bunker | the next squad drives in and takes it |
| Hit their tanks | your army finishes them, and yours live to take the post |
| Shoot down a dropship before it lands | its three vehicles with it |
| Take their walker's knees and core (section 6) | their army falls back one place |
| Break the command crawler (section 7) | two of their squads never set out |
| Fight off the fliers | your own vehicles are not bombed |

**The fliers** are the enemy's as on any planet of theirs (`roleMix` with their side: no creatures), a group every 20 to 30 seconds, 6 at once at the
most. Every other group makes for your vehicles and posts first and drops shells on them (Cairn's `RAIDS`), and turns on you when you hit it; the rest come
for you and your wing. No fliers of yours but your wing: a sky full of friends would win it for you.

**Your wing** *(Ruling: "your squad matters", and sitting out must not pay)*. Today wingmen leave everything on the ground alone (`wing.js` `fair`). In a
battle they fight fliers first, and with none near they go for a vehicle or stand you have hit in the last 8 seconds. Their hits do not mark it for the
army. They are shot at by all that shoots at you. A pilot who sits out loses with a full wing (section 10).

## 4. The front line, by the minute

A Compact pilot, sector 5, the desert, in Hegemony space: attack, with a walker.

| | You see and hear | The comms | You do |
|---|---|---|---|
| 0:00 | Out of the haze at 250 up. Below, six pale vehicles, four of them tanks, spread over the sand, dust behind them. Ahead, orange tracer crossing blue, two columns of black smoke. Low guns like doors slamming | "That's our armour below you. Their first post is just past it. Open it up for us." | |
| 0:20 | The first post: a squat bunker, a flak gun already turning, a mast with a red lamp | | Dive on the flak gun, then the bunker. Or hit the tanks before it: your side's shells follow yours |
| 1:00 | Your tanks roll up. The lamp goes dark, then blue | "Post's ours. On to the next." | |
| 1:30 | Two darts go past you for your tanks, bombs falling among them | "Fliers on the armour." | Turn after them, or stay on the post |
| 2:10 | A dropship comes down behind their third place, open mouth first | "Dropship behind their line." | Get it in the air: three tanks fewer |
| 2:40 | Your second post. Far off a shape too tall for this land stands up out of the haze and walks | "Walker. They've sent it for the armour. Stop it if you can, or go round." | |
| 3:10 | Its long gun lifts. A shell howls over and one of your tanks is gone | | Hit a knee and it turns on you: that fight, as it is today. Or leave it, and break posts faster than it breaks tanks |
| 4:30 | It goes down on its knees, then falls. Their tanks turn round | "It's down! They're falling back!" | |
| 5:00 | The last mast goes blue. Their guns are quiet, smoke stands along the whole valley | "That's the line. It's ours." | The gate is open |

## 5. The siege

**The enemy's town** *(attack)*. Places 1 to 3 are posts. Place 4 is **the wall**: five sections across the strip, 96 long and 18 high, the gate in the middle one, and two more back along each side; two flak guns and a field gun
stand on it. Place 5 is **the town**: a hall, a barracks, a depot and a fuel store, a missile battery, and a dome (reach 150) over them all. Its shield generator stands behind the town, outside the dome, as a city's does.

- **Won when all four buildings are broken**, by you or by the army. In any order, from the first minute if you like: you can fly over the wall and round to the generator. *(Ruling)*
- **The dome** is a city's, as built: your shots and your ship stop at it. Enough fire at once bursts it for 10 seconds, and it stays down while you are under it; with its generator broken it is gone for good. Either will do. The army's shells strain it too.
- **The wall falls** as place 4 when any section or the gate is broken and a vehicle of yours is through. A section has 400 hull, the gate 250. Until then
  the army stands before it and shells it; you can open it in a pass or two, or leave it to the siege guns, which at half their damage need about a minute with two tanks beside them.
- The hall has 500 hull, the others 260 (all grow with the sector). The fuel store blows up and does 200 to all within 60, theirs or yours.

**Your town** *(defend)*. The same strip turned round: place 1 is your town, place 2 its wall, 3 and 4 posts, and they start from 5. Your four buildings stand for the
people in it: each has 700 hull.

- **Lost when the hall falls.** Each other building lost takes an eighth off the pay for winning.
- **Won when their squads are spent**: theirs is the finite army, so holding is enough. Your guns are weak alone and strong where you shoot.
- Only two things can break a town past a whole wall: siege guns, whose shells can be shot down, and the walker's great shell, which you hear coming.

**The attack, by the minute** (a Hegemony pilot at sector 8)

| | You see and hear | The comms | You do |
|---|---|---|---|
| 0:00 | Your iron tanks on a road. At the valley's end a pale wall and a blue dome over roofs, a siege gun's flash far behind you | "There's the town. Two posts, a wall, then the hall." | |
| 0:30 | The first post, a rocket carrier fanning its pods beside it | "Rockets by the post." | Cross its lanes, hit it as it packs up |
| 2:00 | Your army stands before the wall. Shells burst on the dome in blue rings | "We can't get through that. Wall or dome, your pick." | Break the gate; or go over the town and take the generator behind it |
| 2:50 | The gate falls in. Tanks go through it one behind another | "Gate's open! Go, go!" | |
| 3:10 | Beside the town a tower on five legs walks out of the haze | "Walker, by the town." | Fight it, or race it: only the roofs count |
| 4:40 | The fuel store goes up and takes the barracks with it | "Two left." | |
| 5:20 | The hall breaks. The dome is gone, the town is dark | "Town's ours. Good flying." | |

**The defence, by the minute** (a Compact pilot at sector 5, two wingmen with you)

| | You see and hear | The comms | You do |
|---|---|---|---|
| 0:00 | A lit town behind its wall, under you. Far down the valley a row of dust, red lamps in it | "They're coming up the valley. Don't let them reach the hall." | |
| 0:30 | Their first two squads on your foremost post, and a dropship behind them | | The dropship, or the tanks. Your guns fire where you do |
| 1:40 | That post's lamp goes red. A slow arc of light rises from behind their line | "Shells on the next post!" | Shoot the shells down, or find the siege gun that throws them |
| 2:40 | Ground shakes. The walker comes up the middle, tanks round its feet | "Walker with them. It'll break the wall in three shots." | Its knees; or its tanks, then the wall does not matter |
| 4:00 | They are at the wall, the town in reach of their siege guns. Your wing and their fliers in the smoke over it | "They're at the gate!" (once) | |
| 5:10 | The last tank burns before the gate. The walker, alone, turns and walks away | "They're done. It held." | |

## 6. The walkers

**Today** a walker stands on one planet in seven from sector 5 (the design said one in three; measured over 9,000 runs, about 0.1 a run), and shells something nobody can see.
From the battle's third step it stands only in a battle or a yard. That makes them about **half as common again as now**, and every one has a reason.

- **When it comes:** you attack, and it walks out of the haze beside place 5 as you take their second place; you defend, and it sets out with their third squad; both push, with their fourth. It walks its own way at the edge of the strip and
  stops 150 behind the first of their tanks. It is one of three as now: the siege gun mostly the Hegemony's, the gantry mostly the Compact's, the keep the rest.
- **Its work**, in place of the shot over the horizon: every 17 to 24 seconds one shot at a stand, building, wall or knot of vehicles of yours, its
  line drawn for 3 seconds first: the siege gun's great shell (built, but for its aim), the keep's missiles all at one spot, the gantry's beam drawn along the ground (both to make). It does 200 there and 60 to all within 30. So it is worth about one tank in 20 seconds.
- **It fights you as built**: the same attacks, knees, core and pay. While it does, it does not shell your army, no new fliers come (as built), and flak tanks within
  400 of it fire at others *(Proposal: that fight was measured alone, and an average pilot loses one in four of them)*.
- **One rule must change: it no longer wakes because you are near.** Today it does within 250 of its middle; the strip is 520 wide, so every pilot who flies the battle would
  wake it. In a battle it wakes when you have done it 40 of damage within 5 seconds, so a stray burst does not. *(Proposal; the coordinating session asked for the fights unchanged.)*
- **Killed**, their army is shaken: it does not fire for 10 seconds and gives up its foremost place. **Left alone** when their army is spent, it turns and walks off, and the battle is won
  without it. It is never needed.
- **Yours** *(Owner: "have the walkers there"; a step of its own, late)*: from sector 7, when you attack or both push, one battle in three. It walks up the walkers' way and breaks a stand every 20 seconds or
  so. Their siege guns, fliers and walker shoot at its knees; three gone, it kneels and fires on; its core gone, it falls and your army gives up a place. It fires at nobody in
  the air. Guard it, or do not: the battle can be won without it.
- **What is built today:** only the siege gun fights in the game; the keep and the gantry are on branches of their own. Battles use what there is.

## 7. The units

**There already**, all in both navies' models: tank, siege gun, flak tank, stalker, dropship, flak gun, field gun, missile battery, shield generator, smoke gun, repair rig, rocket
carrier. Most come as they are. Two need work: **the stalker is a model that nothing drives yet**, and the rocket carrier drives about its own site, so an army's keeps its pods and its fire and drives as the other vehicles do.

| | What it is for | What it does to a pilot | How you know it from the air | From |
|---|---|---|---|---|
| **Tank** | takes places | light gun within 250 | in pairs, dust | 3 |
| **Siege gun** | breaks bunkers, walls, buildings | nothing | stands still behind the line; a slow glowing arc | 3 |
| **Flak tank** | keeps you off | flak within 450 | its bursts | 3 |
| **Stalker**, alone in a dropship, in place of a squad's | leaps a wall, goes for the hall | light gun | walks; jets | siege, 6 |
| **Rocket carrier** (in the game since 26 December's defences) | the same truck, driving with a squad in the siege gun's place | twelve rockets in three lanes | three smoke trails | 6 |
| **Bunker**, new | holds a post: a low dome with a gun slit, 260 hull | two light guns within 300, one side only: its slit | sits by the mast, its slit lit | 3 |
| **Shield truck**, new | a dome of 45 over the vehicles near it | nothing of its own | a pale bubble that moves | 7 |
| **Command crawler**, new | one a side, by its last place but one. With it broken two of their squads never set out | flak, and two light guns | three times a tank's size, tall aerials, a ring of light that beats | 8 |

- **I would keep these three new ones**, and put the rocket carrier in the armies. A rocket truck of its own would be the second truck in the game that does that.
- **A squad's third vehicle**, in turn: siege gun, flak tank, then from their sectors rocket carrier and shield truck. Never two domes at once.
- **The shield truck's dome never blocks for long:** it bursts at 100 of damage (a city's at 300) and nothing leaks away between hits, so any gun bursts it, for 10 seconds. It stops shots only: ships pass through it, or it would push you about as it drives. Its truck has a tank's hull and no gun.
- **The crawler** drives in with the first squads as far as the last place but one, and stays there.
- **Left out:** soldiers (from 60 up a man is a pixel), scout cars and mine layers (too small to matter to a pilot), a bridge layer (there is nothing to bridge), an anti-air missile truck (the flak tank has
  the job, and the battery the missiles), a tunnel machine (nothing to see until it is too late). The repair rig stays a post's, not an army's: it undoes what you do.

## 8. The walker yard

*(Owner: "a walker yard too with some ground defenses that is anti air".)* Always in the rival's space, on any ground but the ocean and the Bloom's; a level place 560 across, made as a site's pad is.

| In it | |
|---|---|
| **To break: two halls, two cranes** | halls 500 hull, 90 long; cranes 220, 110 high, a half-built walker hanging between them (it falls when a crane does) |
| Fuel, in two rows | not needed; each blast does 200 within 60, and one stands by each hall |
| Anti-air, in a ring 230 to 300 out | three flak guns and two missile batteries (four and two from 10) |
| Two flak tanks | on patrol round the ring, on lanes |
| A radar | see below |
| One finished walker, asleep | kneeling between the halls, its lamps out |

- **Low flying pays.** While the radar stands, whoever is over 60 above the ground within 900 is seen: every gun is laid on them, and the flak tanks come to that side. Under 60 only guns within 200 see you.
  Break the radar and the ring fires on its own sight, as far as 350. *(Proposal: a new rule for this place alone. A radar elsewhere only steadies guns and calls fliers sooner.)*
- **The walker sleeps until the yard has had enough.** Each building broken is one step, your first hit on the walker one (the rest none), each full minute since the first shot one. At one its lamps come on; at two a horn
  sounds and steam stands about its legs; **at three it gets up**, which takes 8 seconds.
- **Asleep, its core is open** and its knees are not needed: they are servicing it. So a pilot who goes for it at once can do much of the fight before it stands, with the whole ring firing. Up, it is
  the walker as built. It pays the same either way.
- **Cleared** when both halls and both cranes are broken; the walker is not needed. Then the gate opens. Two to three minutes.
- **By the minute:** *0:00* "Walker yard. Stay under their radar." You come in along a dry valley at 40 up, cranes over the ridge with sparks falling from them. *0:20* the radar turns on its mast, two seconds of guns.
  *0:50* the first hall, its doors open, a leg lying in it; the fuel by it goes up. A horn. *1:20* the crane folds, the half-built walker comes down with it. "Sleeper's waking." *1:40* steam, a groan, it stands.
  *2:30* the last hall is open to the sky, and you leave with a walker shelling your tail, or you do not leave yet.
- **What a wrecked yard means later** *(Proposal)*: **the next ground battle against that navy has no walker of theirs**, in this run or a later one, and its card says so: `No walker: you broke their yard`.
  It must outlive the run: a run meets one battle in three, so "later in this run" would nearly never come true. One mark for each navy on the save, spent by the next battle that would have had one.

## 9. How often, and pay

**How often.** From sector 3, on desert, rocky, ice and lava that the Bloom has no part in: 57% of the planets a navy's pilot flies to. Drawn on a stream of its own, after everything else.

| | Its share | Battles a run of 4 to 10 sectors | A run of 8 to 14 |
|---|---|---|---|
| Your space (defend) | **every one** | 0.12 | 0.21 |
| The rival's (attack) | one in three | 0.15 | 0.25 |
| Open (both push) | one in three | 0.05 | 0.08 |
| **All** | **nearly one planet in four** | **0.32** | **0.54** |
| Of them with a walker (from sector 5, all but a wrecked yard's) | | 0.17 (a walker today: 0.11) | 0.39 (0.25) |
| A walker yard (from 6, one in three of the rival's planets with no battle) | one planet in 25 | 0.05 | 0.12 |

Measured over 1,500 runs of each navy and length, a card drawn at random at every warp, no battle where the run is owed a boss. Cards with a twist are counted in; without them it would be less.

- **Your own space always**, or a defence would come once in 20 runs: only one planet in seven a navy's pilot flies to is their own, and one in eleven has the ground. *(Proposal)*
- **The map says it** before you choose, by one new mark under the planet and a line: `Front line: attack`, `Siege: defend the town`, `Walker yard`. Warps offer two or three choices, so a pilot who wants a battle finds
  about twice as many as the table has.
- **Front line or siege:** from sector 4 half each in the rival's and your space; open space always a front line.
- **Every other planet** is as today, but for walkers.
- **This is little for so much work.** Two runs in three see no battle. If the owner likes them, the attack's share can go to two in three: about 0.47 a run, one planet in three. *(A question for the owner.)*

**No boss in orbit, and one space wave at most, in a sector with a ground battle.** *(Proposal.)* Today a planet has up to three waves before it and, 55 times in 100, a boss after. With 5 minutes of battle that is a sector of
12 minutes. The battle is the big fight there and pays like it. It leaves the row of boss-less sectors as it was, as an objective does (`bosslessAfter`), is never dealt where the run is owed a boss, counts 2 for mastery as a boss sector does, and
keeps its one wave where the card has a twist, which is met there. The step that does this counts bosses and money a run (`tests/tools/clears.mjs`, the boss odds tests, `economykit`): if a band moves, the boss stays and only the waves go.

**Pay**, in credits, beside the sector's own clear (250 at 5):

| Sector | A planet today, its boss counted 55 times in 100 | A ground battle at the most: 1.5 of a middle boss | What a pilot who wins usually gets | Its walker, as now: half a boss | An attack on Cairn |
|---|---|---|---|---|---|
| 3 | about 410 | 488 | **390** | | |
| 5 | about 590 | 675 | **540** | 225 | 750 |
| 8 | about 930 | 1,200 | **960** | 400 | 1,350 |
| 12 | about 1,350 | 1,900 | **1,520** | 634 | 2,150 |

- Half is for winning; half is shared over their vehicles, stands and dropships, for each that you or your wing destroy (`payForce`, as at Cairn). What your army destroys pays nothing but counts: about two fifths of it, hence "usually". The combo does not multiply it.
- **The yard** pays as today's targets do, and its walker as a walker.
- **Losing** is treated as a fleet battle lost is today: the gate opens and the run goes on, and you keep what you were paid for each thing you broke; but there is no half for winning, no clear pay, no supply drop, no mastery or standing. *(Ruling: the owner is told losing never ends
  the run, and sitting out must not pay.)*
- **The war's line:** a battle won counts as a rival's sector cleared (5 of the line's 100; 2.5 in open space). An attack lost moves nothing. Each has an outcome of its own in the run's books, or a lost attack would count as a sector cleared.
- **What else a lost defence should cost is the owner's question.** My proposal: the war's line moves back 6 of its 100. A front-line sector lost costs 9 today and a fleet battle lost 12. It is told on the map you come back to, and it hurts the war, not the ship. No more than that.

## 10. Reading it, sounds, numbers

**Whose is whose**, from 60 to 400 up, with no marks over units:

| | |
|---|---|
| Colour | the navies' own: pale stone and blue, or iron and red. Each vehicle has a lit panel on its back in its side's light, 3 by 5, that only the air sees |
| Fire | the Compact's blue and straight, the Hegemony's orange and heavier. Tracer runs from side to side over the line, never along it |
| Direction | armies face each other, dust behind them |
| Masts | 25 high, a lamp in the holder's colour, and a thin smoke of that colour from a post that is being fought over |
| Ground | black where the line has been: burnt patches and wrecks stay for a minute (12 at once), so what lies behind the line is darker |
| Radar | ground marks as now, each side's own; the line as one broken line across it |
| Bar | one: five small marks at the top, in their holders' colours, the line as a gap between them, where a planet's targets are counted today. In a defence the hall's hull under it |
| Bracket | as today, on what you aim at. No arrows for vehicles; one for a dropship coming down |

In the middle of the screen only what is about to hit you: missiles, the walker's great shell at you. All else in the comms, each line once, at most one in 8 seconds.

**Told in how to play:** one page in the field guide's planets part (`encounterpages.js`): "Two armies fight for five places. Break what holds a place and your side takes it. Your guns fire at what you hit. Left alone, you lose." and a page each for the bunker,
the shield truck and the crawler. The first battle of a save says the second and third sentences in the comms.

**Sounds:** most are there (tank shell, mortar, flak, dropship, walker, dome). New: a low rumble of guns under the whole battle, louder near the line (one loop, two layers); a horn when a place falls, high for yours, low for theirs; the yard's horn
and hammering. No voices of soldiers.

**What truly fights and what is only drawn.** All of a battle is truly there: it is small enough. Nothing is worked out by sums, so nothing can differ from what you saw.

| | At most | |
|---|---|---|
| Vehicles | 8 a side, the crawler and shield truck among them | Cairn: 12 |
| Fliers; dropships; your wing | 6; 1; 4 | Cairn: 8; 3; 3 |
| Stands with a gun | 12 | Cairn: 26 |
| Walkers | 1 of theirs, later 1 of yours | |
| Beyond the strip | only drawn: the war's smoke, flashes and tracer (`farwar.js`) stand where the line would go on, both ways, so it does not end at the hills | |

- **Step:** a vehicle takes 0.02 to 0.06 ms a step, the whole of Cairn's fight about 1 ms (measured on a busy Mac). By that a battle is about Cairn's fight at its fullest, 1.3 times the busiest boss's. **The limit is Cairn's: twice.** The test is `baseperf` for a battle.
- **Frame:** Cairn's fight at its fullest is 7.3 to 8.5 ms on High and a fighting walker adds up to 0.6, so I expect 8 to 9 of the 12 allowed. Not measured. Wrecks, dust and smoke are the dear part: smoke stands at 6 places at once at the most.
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
| Only fights fliers | wins 40 to 65 in 100 |
| Every stock ship with each first gun, good | 80 in 100 together, none under 50 |
| Walker fought, average | wins it as often as `walkerbalance` asks, 5 in 100 fewer at the most |

The yard has the siege rows' ships and guns, two orders (walker first, walker never), and high against low: a pilot who comes in under 60 loses at least a third less.

## 11. Pilots of other colours

| Pilot | First | Later |
|---|---|---|
| Compact, Hegemony | all of it | |
| No side | planets as today, without a walker | **hired**: in a navy's space the other navy attacks and you fly for it; on their border you are with whoever pays, drawn. The same battle, so a small step |
| Bloom | as today, without a walker; their own ground keeps the landing force and its bands | the brood as an army: a project of its own |
| Rogues | their space is open space: a front line between the navies there. They have no army | |
| Planets the Bloom holds | as today | a navy's line against the Bloom's creatures: the most tempting of all, and a second set of units |

## 12. What is shared with Cairn, and must be pulled apart first

| | Today | To do |
|---|---|---|
| `vehicles.js` | knows Cairn's ways, wall, lots, tower and brink, and one side's vehicles | what drives, aims and fires stays; the lanes, and what there is to shoot at, are handed in. Cairn's own part goes to `basevehicles.js`. A vehicle has a side, and may be yours |
| `world.js` `vehicleArms` | every shell is the enemy's | by the vehicle's side, as `baseguns.js` does for yours |
| `sim.standing` | your base's things that do not move, hit by enemy fire | your vehicles and stands too: they move, and hold their own place in the grid shots are tested on |
| `baseguns.js` `spotted`, `baseFire` | the base's guns | a file of its own, `spotted.js`, the two numbers handed in |
| `basestands.js` | wall sections and gate on Cairn's ring | the wall in a straight line, from a plan handed in |
| `domes.js` and its checks in `world.js` | a dome stands still and pushes ships out | the shield truck's moves, stops shots only, and has no leak |
| `groundcrew.js` | the rocket carrier drives about its site | its pods and fire apart from its driving |
| `run.js`, `campaign.js` | what a card may be, and what a sector's outcome does | a battle's card, its boss, waves, pay and outcome |
| `dropships.js`, `lander.js`, `bossquarry.js`, `farwar.js` | serve as they are | `farwar.js`: the way its front lies is handed in |
| `walkerpath.js` | finds a beat 450 from every target | a march along a lane handed in; the search for a lone beat goes with the lone walkers |
| `walkerfight.js`, `walkergait.js` | an enemy's, at work on the horizon; it sinks only by broken knees | what it works at and what wakes it are handed in; for the yard, kneeling asleep, getting up, and a core open with its knees whole; its side only with your own walker's step |

New: `src/gen/battlefield.js` (strip, places, lanes, eased ground), `src/sim/groundwar.js` (places, squads, winning, pay), `src/render/groundwar.js`, `src/gen/yardplan.js`. `world.js` only makes, steps and pays it, as with `basefight.js`.

## 13. The PRs, in order

Those marked **W** edit `world.js`: one at a time.

| # | | Seen by a player | Size |
|---|---|---|---|
| 1 | **W. Vehicles for any ground.** Section 12's first four rows. Cairn fights to the bit as before (`simtrace`, `basebands*`) | nothing | small |
| 2 | **W. The front line on the desert.** Strip, posts, bunker, today's three vehicles, attack and both push, fliers, comms, the five marks, the radar's line, the map's mark and line, the guide's page, the sounds, a debug key, pay, the harness with its own pilots. No boss after it | a battle, from sector 3 | large |
| 3 | **W. Walkers lead armies**, and stand nowhere else | the owner's question answered | middle |
| 4 | **Lava, ice, rocky**; defence on the front line | battles on four kinds of planet, three roles | middle |
| 5 | **W. The siege, attack**: wall, gate, town, dome, what drives a stalker | | large |
| 6 | **The siege, defence**: your town, and what losing costs | | middle |
| 7 | **W. The new units**: rocket carrier in the armies, shield truck, command crawler | | middle |
| 8 | **W. The walker yard**, and what a wrecked one means | | large |
| 9 | **W. Your own walker** | | middle |
| 10 | **W. Hired pilots** of no side | | small |

If the owner wants to see it sooner, 1 to 3 are a whole thing: a war on the desert that explains the walkers. Until 3 walkers stay as they are. Each step has its own version bump: minor.

## 14. What could go wrong

- **It plays itself, or it cannot be saved.** An army that is strong enough to look good can win alone. The rule of 0.15 and 0.65 is what holds it at Cairn; here both sides move, so the numbers will take longer to find than the code to write. If the limits of section 10 cannot all be met,
  the army's share gives way first, then the length, never the wins.
- **Nobody can read it.** Sixteen vehicles, flak, tracer, smoke. Step 2 shows the owner a film before anything more is built.
- **Toys on a table.** Vehicles are 15 to 20 long, the walker 130 high, and the strip 1,500. From 300 up they are small. The dust, tracer and smoke carry it, and those cost frame time.
- **It is seldom seen** (section 9), and each step makes one kind rarer still: a siege defence comes once in 17 runs. The debug key and the owner's shares decide.
- **Too much at once with a walker.** Flak tanks, fliers and a walker on one pilot. The rests in section 6 are the answer; the harness must fly that fight too.
- **Eased ground looks ironed.** 15% of the relief may be too little on rocky. Look at it from 150 up before anything stands on it.
- **Tanks in a heap** where one lane is blocked. Cairn took three builds to stop two tanks touching. Here five lanes run straight and none crosses, and a squad keeps its lanes.
- **The wing.** Letting wingmen hit the ground could leak into ordinary planets. Only a battle's vehicles and stands carry the mark that lets them.

## 15. Questions for the owner

1. **What should a lost defence cost**, beyond the pay? (Proposal: the war's line steps back 6 of 100; a lost fleet battle costs 12.)
2. **How often?** Nearly one planet in four is one battle in three runs. More?
3. **No boss after a battle**: right, or do you want both?
4. **A wrecked yard** takes the walker out of their next battle, even in a later run: enough?
