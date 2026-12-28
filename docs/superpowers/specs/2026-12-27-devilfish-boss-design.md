# The Devilfish: a great horned ray that never stops

It takes the Leviathan's place: the same sectors, the same place in the pay, the same key (`Tab+-`).

The owner, 26 December: on the Leviathan, "Honestly it looks very wormy and the attacks are so simple"; "I don't want it to throw
rocks, I feel like that's too flimsy"; "We need more ways they attack would be great"; "No going dark - that's the Ghost's ability";
"I like the new Ray D1 with its attacks. Can we use more of the original Rays design? For its tail, we can make it so it's a ranged
attack ... Same for its wings, no more detaching and reattaching"; and on the fourth round, with its film: "Yeah let's build this
leviathan into the ray - rename it something else."

The drawing is round four of `docs/mockups/leviathan-look` on the branch `leviathan-look`. This file turns it into rules. **The name is a
proposal**: "Devilfish" is the old word for a manta. Shown to the player it stands in one place a kind: `BOSS_NAMES` (`src/ui/messages.js`)
for the bar and the comms, `encounterfacts.js` for the guide. Everything else calls it by its role, `devilfish`.

# 1. The look

445 across, 500 long with its tail, one warship of the ship kit (`src/gen/warships/devilfish.js`, drawn by `warship.js` as the other
warship bosses are): one mesh, 17 moving parts, about 26,000 triangles.

- Two long slim horns, two lengths each, turning level from the hull; seven guns along the front of each wing, each with a mouth that
  lights; sixteen feathers lapped behind each wing; a tail of three lengths with a lit eye between three fins; a keel.
- **Its colours are the Bloom's** (the owner's pick, 27 December, version A of `docs/mockups/devilfish-paint`): plates of pale bone; feathers, fins, keel and
  the armour behind its wings' plates in plum and dark violet; every light of it green, and all it fires the same green. Its warnings that are not lamps of its own
  (the line before a beam, the light under you, the bar) are a plum-pink nothing it fires has. **Eight lamps down the inside of each horn**, five small dashes before: more than the
  picture shows, for the web they join into (§3).
- **The two marks against the drawing, mended.** Its burns read as camouflage: they were the ship kit's scattered scorch marks, and it
  has none now. It is hurt only where a part tore off or its hull opens, at few places, each a dark hole with embers. Tail up and horns
  forward it called a scorpion to mind: its horns now shut into one prow before its tail rises, and the tail rises in one long shallow
  arc with its wings held high, never curled over its back.

# 2. How it moves: the wheel

It is always flying, and always round whoever it goes for (you, but for an attack that is a squadmate's). A round, about 14 s:

1. **The turn:** banked, its back to you, from 420 out drawing in to 320, a good half circle.
2. **Over:** across you, 62 over your back.
3. **Down:** on past, below your level, and about.
4. **Under:** back beneath you, 62 under, and up and out into the next turn, the other way round.

170 a second over what you fly, 110 at its tightest, never under 90. Its wings beat, faster the harder it works. For an attack that is a
shape (ripple, whip, cross, noose, shears) it swings out to 430 or so (470 for the ripple and the shears), comes round ahead of you, turns its face to you and slips on across you as it does it, so
that you see the whole of it; then it sweeps back in. It is never still and never turns on the spot. It flies by a rule of its own (`devilfishflight.js`): a heading that
turns so fast and no faster, and a roll that follows the turn. It keeps clear of rocks and bodies as any ship does.

| What it lost | How it flies |
|---|---|
| an outer wing | turns a third wider to that side: the wheel has a slow side |
| both horns | it no longer comes close: over and under at 150, the turn at 470, more ripples |
| both outer wings | no more wheel: straight at you, on past, about, and again |

# 3. The attacks

Stages at 100, 60 and 30% of its hull. Harm is before the sector's scale (1.46 at sector 10); the figures are `RAY`'s, in `devilfishattacks.js`. A stock ship that does not boost does 20 units from level in
0.8 s, 30 in 1.0 s, 40 in 1.2 s; **no way out needs a boost.**

| Attack | Stage | You see | It does | You do | With the part gone |
|---|---|---|---|---|---|
| **Ripple** | 1 | a wing lifts, its guns light from the root out, one stays dark: 0.9 s | seven guns in that order over 0.5 s, 7 bolts each: a sheet of lanes 34 apart, 480 fast, reach 900, 7 each; it is aimed as it goes, and goes after you at 60 a second. Stage 2: the other wing 1.6 s later, aimed afresh | the dark gun's lane, at most 30 from you; or over or under, and the other way of the second | outer wing: three guns, none dark, clear beyond them |
| **Drill** | 1 | some 620 off or more (from 500 straight after the noose) it lines up and starts to roll, six guns lit: 1.3 s | at you, never backing off, rolling 130° a second, both wings firing 2.4 s or until it is 280 off, where it is over: two lanes that turn round a middle laid 60 to one side of you and drifting on that way at 60; 460 fast, 15 each | go with the middle, or outside its tips | outer wing: that lane is half as wide |
| **Horns** | 1 | 460 to 560 off (from 330 straight after the cross), coming at you, they swing wide, and the lamps down their inner sides light pair by pair from the root: 1.3 s | shut in 0.3 s, and as they do each pair of lamps joins across, root to tip, into **a web of light** that burns till 0.7 s: whoever is between them in that time, level, 240 across closing with the horns, 40 thick, to 180 ahead: 62, once, thrown 60. **If they shut on nobody they open again and come on**, two or three times in all, each with its whole 1.3 s of sign (out of your view, its arrow at the edge of the screen blinks): it slips round you some 170 to 190 off, its horns to you, its aim taken afresh and going after you at 50 a second. Stage 2: it may hold instead: 12, then 12 a second, 3 s at most, the web dim round you | over or under; and each time they open again, turn back the other way. Held: boost, or 60 of damage into that horn, from anyone | one: half as wide, no web, no hold. Both: none |
| **Lance** | 1 | whoever sits in the 40° behind its tail, 120 to 900 off, for 0.7 s: the fins spread, light runs to the eye, a thin line follows them 1.5 s, still for the last 0.7 | one beam down that line, 0.6 s, 10 thick, reach 900: 60. Stage 3: it sweeps once, level, 15° in 0.8 s | aside once the line is still; of a sweep, over or under | tail: none |
| **Whip** | 1 | horns shut, its eye gathers, the tail rises over its back: 1.2 s | lashes for 1.8 s: a flat ribbon that weaves 140 from bend to bend, 440 fast, 15 a bolt, going after you at 60 a second | over or under | tail: none |
| **Cross** | 2 | both wings forward, all guns lit: 0.9 s | each wing fires across to your other side; the two walls meet at you as one with holes 48 wide; three times, 1 s apart: one that lies, one that stands, one that lies, each aimed at you afresh and going after you at 68 a second, its guns dying down between and up again. 500 fast, 15 each | over the first, aside of the second, under the third; or from hole to hole | outer wing: that side is open past 150 |
| **Breach** | 2 | it dives under you, a pink light on your belly: 1.6 s; then the place is fixed and a bar of light lies across it, 1.6 s to rise | straight up through that place: 80, thrown 80 | across the bar of light | both horns: 140 across for 240, 60 |
| **Noose** | 2 | a wing tip burns: 1 s | once round where you will be, 300 out, at 620 over what you fly: a line of fire at 230, 44 high, that comes up or down after you at 55 a second; shut in some 3 s, before one who does nothing is out; then it draws tight in 1.05 s: 50. **Once you are out of it, or gone, it breaks off that moment:** its fire is dead in 0.35 s, and it begins its next, the drill, with no rest | over or under, boosting as it is drawn, or as it draws tight | both outer wings: none |
| **Shears** | 2 | horns wide, a thin line from each: 1 s | a beam from each, 9 thick, reach 900, 35° out either side; they shut in 1.4 s where you were, going after you at 40 a second: 70 | over or under | a horn: one beam. Both: none |
| **Wrap** | once at 60%, then stage 3 | from 600 (460 at the least) to 1,200 off it rolls on its side, everything lit: 2.6 s, **the one attack said in the middle of the screen** | at 280, steering no more for the last 1.8 s; horns and wings shut on the place you were: 100. Then 3 s straight with its joints open: half as much again to its hull | out over its back, 40 | each horn or wing gone is a gap |

**Its glow clings.** Whoever any of these burns, you or a squadmate, glows green, and their shield does not begin to come back until it fades: 6 s up to sector 8, rising to 8 s at 12 (`CLINGS`), afresh with each burn, never
added up. Its missiles leave none. The shield's bar is edged in green and reads GLOW meanwhile. It is off everyone as the Devilfish falls, and its shots still in the air leave none. A refractor shield is burned like any other, and what it turns back clings to nobody.

**Its missiles.** Now and then, whatever else it is at (but not as its body comes at you, while it holds one, or with both outer wings gone), it lets go two, three or four of them by its stage, from its wings by turns: every 18 to 23, 17 to 22 and 12 to 16 s, the
first after 8, at whoever it goes for, 220 to 1,000 off; never more than four about. They are the Bloom's grown missile in its green (`SEEKERS`): 150 fast, 8 each, told by the usual warning, lost to flares, a decoy and a shot.

**Never a fixed round.** Free to attack, it scores those it has: how soon it can begin each from where it flies now, the part whole, how
long since each was used, and one it has not shown you yet comes first of all but these; its last two are out, so it never does the same twice running. But its noose brings its drill straight after, and its cross its horns (`THEN`). The next one's sign may begin as the last shots
of a volley go (0.6 s before they are out, 0.85 from its second stage), so no two do their harm at once.

**Who they are for** (`bossquarry.js`): the lance whoever is behind it; the horns whoever it passes; the ripple, whip, cross, drill, breach
and noose you, one in four a squadmate; the shears and the wrap you. Anyone in the way of any is hurt. Sitting far off brings the drill,
the whip, the shears and the wrap, as hard as near; sitting behind brings the lance.

# 4. Parts

| Part | Role | Strength, of a hull of 1,780 | Lost |
|---|---|---|---|
| each horn | `rayhorn` | 240 | see the tables; a dark stump |
| each outer wing, four guns | `raywing` | 130 | see the tables; a red joint, and it turns wide that way |
| the tail | `raytail` | 100 | no lance, no whip |

Any order, or none: they guard nothing, and its hull can be hurt by any gun from first to last. A part lost tears a share off the hull.
Its hull is 1,780 and its knee 0.0142 (the Leviathan's 1,480 and 0.0232), a part tears off 4%: the Leviathan's bands hold for it, and none is loosened.

**A horn was 120, the hull 1,650 and the shears the last stage's** (changed 27 December). Standing off with its face to you, it holds its horns out to every
shot: both were gone by 72% of its hull, and the shears never came in 192 fights. From its second stage, and with horns of 240, they come in one fight in three that reaches it, or better.
The hull is 1,780 because, on its new way of flying, a rail brought it down in 26.3 s at sector 4 (at least 28).

**How it dies.** Its body folds in on itself, its horns apart, and it comes to pieces at its joints.

# 5. What goes, what stays

Goes: the Leviathan's head, segments and nodes, its trail, its wake, charge, lunge, bite and spit, their sounds, words, tools and tests.
Stays: the acid cloud and the globs, which are the Ovarch's and your spore pods'. A save that names the Leviathan (kills, the guide, records) names
the Devilfish from the next time it is read.

# 6. Steps, one PR

1. This, the hull and how it moves, the old boss gone, saves. 2. The attacks. 3. Balance, squadmates, parts. 4. Sounds, words, film, review.

# Built

**The attacks** (`devilfishmind.js` thinks and flies, `devilfishattacks.js` holds every figure in `RAY` and what each does in the world,
`raylight.js` draws the fire that is no bolt). What the build settled:

- One attack at a time: it sets itself up, warns, does it. The noose alone burns on while the next begins. None twice running, nor either of
  the last two; the great move opens stage 2 (owed till it is done, whatever came between), and is one among the rest in stage 3. The lance comes at whoever has been behind it for 0.7 s, whatever it was setting up,
  and it goes on with that after.
- Any of them may be a squadmate's but the shears and the great move, which are yours.
- The drill: six guns at your distance from the middle, so inside the turn is clear; the turn drifts across you at 60, and its middle is the way out.
- The horns hold: 3 s at most (a squadmate 1.5), let go by 0.3 s of boost or 60 done to a horn.
- The noose is flown at 300 and burns at 230, a round in about 7 s (3 s now, last below). The great move takes who is within 24 over its back or 32 under it.
- What its body does is its attack's harm alone: the bump of its hull is left out while its horns, its breach or its great move are at you.
- Its harness is `tests/devilfishfight.test.js`, to the Leviathan's bands.

**Its balance** (step 3). The table above and `RAY` agree.

- It began an attack every 10 to 13 s, two thirds of its time spent getting into place. It now takes what it stands right for, does a short
  one (whip, ripple, cross, shears) on its way to a great one, gives up after 8 s, and flies on for the next as a volley's last shots go:
  one every 6 to 7 s.
- The ripple, the whip and the cross are laid on where you are headed late in their sign (0.6 to 0.8 s in; the whip and the cross as if you fly straight on), not early:
  they missed a pilot who had done nothing about them. The way out of each is the same and is tested from every side.
- The great move shuts at its mouth and not at its middle, and its body still comes with both horns off.
- The lance took 90 where it had taken 105, and the rest more, so no one attack is the fight (80 now, below).
- Whoever lies against its hull for half a second is thrown clear, over or under it: it used to push them on before it for good.
- Each outer wing lost, it rests 1.2 s longer after each attack; its tail gone, it attacks a third less and does two thirds of the harm.
- The breach's light is on your belly however you lie, and the words speak of the bar of light, which is where it comes through.

**Its last step** (sounds, words, its light, its film).

- **The lance stayed at 90 then; it is 80 since it stands off** (131 at sector 10, where an average ship has 117 of hull). The greatest single warned hit of each other boss there,
  by the same scale: the Ironmaw's rail 146; the Ovarch 120 (measured, `playerHit`); the Prism's boosted shot 109; the Swarm's spear 70; the
  Dreadnought's beam 66; the Maelstrom's beam 58; the Arsenal's torpedo 44; the Storm Fort's surge 38. The Leviathan's lunge was 138. So it is under the
  hardest of them, and above most. Its breach was 160 and is brought down to 100 (146 there), level with the
  hardest. **Its great move (204) was above all of them**, with 2.6 s of warning said mid-screen, and its horns (138) level with the lunge. Since it stands off they are 190 and 128, the lance 117.
- **The drill and the shears bit nobody who keeps at its tail**, as both begin far off and ahead of it. The lance is what one behind it meets. It now flies
  clear of a pilot who follows it (below): the drill comes in some six fights in seven.
- **Twenty sounds of its own** (`src/audio/devilfish.js`): a sign for each attack, as long as its warning, no two alike in shape, and what each then
  does; the ripple's six notes leave out the dark gun's, whichever it is, the lance's climb stops when its line does, the breach's call sinks and comes up. A sign for a
  wingman is only as loud as it is near. Its death ends any still sounding.
- The breach's bar of light was all you saw from the seat; its glow is gone and it is drawn at half the strength, a plain bar with the ray behind it.
- `npm run shot -- devilfishattacks` finds each attack again (the balance had made it take others first); `npm run film -- devilfish`.
- **A part shot off in the middle of what needs it ends that at once**, its warning or its fire: a tail gone stops the lance or the whip, both horns
  the horns and the shears, both outer wings the noose while it is drawn (closed, its fire is laid, and burns on). It used to go on from where the part had been.
- It comes in on the way it jumped, as the others do, and its edge arrow warns from an attack's sign till it is done.
- After those fixes, 12 fights a row (`devilfishfight`, no wing): an average pilot brings it down in 81, 93, 89 and 86 s at sectors 5, 8, 10 and 12,
  47 of 48 times, and would have died in 2, 6, 6 and 8 of 12; a good one in 69 and 72 s at 5 and 10, and would have died in 0 and 1. Before them: 88,
  91, 91 and 94 s, 2, 5, 9 and 9; 64 and 69 s, 0 and 1.
- Main's Crescent came while this was built, and two of its things are near two of this one's: its peaks fire two beams that meet ahead of it (here the
  shears, from the horns, which sweep shut), and it lies open to more harm after its charge (here its joints, after the great move).

**Its attacks seen from the seat** (the owner, 27 December: "The devil fish doesn't seem to show the attacks it did in the previous film you
showed me that I approved?"; "update the mechanic so it flies further out and does some of those attacks").

- **The cause.** They were all there, but it began them at 190 to 270, came straight at you, and was overhead or upon you by the time it fired. In the
  approved film it stood 450 to 600 off with its face to you and slid across. Now it does: `slipBy` in `devilfishflight.js` lets its nose stand up to 1.25 rad
  off the way it goes, so it can face you, wings level, and still never stop. `holds` in `RAY` marks the attacks it does this for.
- **It comes round ahead of you** for these and the drill, and waits for you to look, a second at the most, slipping across you all the while (the drill holds its way): one who will not look is not let off.
- In a nebula's gas, where a ship 480 off is hardly seen, it stands off at 0.66 of that, and begins none of them from farther than 380.
- The whip is always over its back now, and its last shots leave it with its tail still up and its face to you, unless the next one's sign has begun (the tail used to drop a second early).
- Its lit guns have a glow at their mouths (`raylight.js`), read from far off. Its look is not changed.
- The noose is flown at 300 and burns at 230, and goes along level with you: it used to climb with one who was already climbing out of it. It stands off as the others do, so that the burning wing tip is on the screen.
- **Its harm is held by its rhythm, not by heavier bolts.** At its new distances an average pilot brought it down less often and one who did not dodge was hurt too little, at once.
  Traced, it was three things: it took 2 to 3 s to get out and about (now at 285 and about faster), nooses, which hurt nobody who does nothing, took up half of its later stages (now fewer),
  and its great move hardly came again in its last stage (now it does, about twice a minute). And of the average pilot's losses nearly all were one great blow with the shield down:
  so the great blows are lighter (horns 95 to 88, lance 90 to 80, great move 140 to 130). Bolts do what they did; ripple, whip and cross are faster (430, 400, 440).
- The ripple is laid along the level turn you fly, but never your turn upward or down: to pull up or push over is still the way out.
- **The drill never turns its tail to you.** Before a pilot who flew at it, it backed off, its guns pointing away. It now always comes on, stops firing 280 off, and passes over them.
- **The great move is fixed 1.8 s before it shuts** (1.5 before): from farther out, one flying fast toward its back had no way out without boost.
- No lance straight off its breach (whoever it came through is under its tail, not after it), and no breach or great move straight after its noose.
- The horns warn 1.3 s, not 0.9, as they come from farther. One it holds is carried at its own pace (it used to run away with them at 300).
- Its harness is as it was, pilots and limits both. (Half way through, its ace had been taught to boost later and to leave a breach by the nearer side, as it lost up to 57 a minute; with the great move, the drill and the pace mended it needs neither.)
- **All ten in a fight.** One it has not shown you yet (given up on, or shown a wingman, does not count) is worth three times as much to it as one it has (`UNSEEN`). Of the fights of an average pilot that reach its stage (48 at each
  of sectors 5, 8, 10 and 12), the ripple, whip, horns, lance, cross and great move come in 95% or more, the breach in 93%, the drill in 91%, the noose in 82%, the shears in 39%,
  as they need a horn and half of the fights have lost both by 60% of its hull. (With horns of 300: 60%. Not done: a change to the approved strength is the owner's.)
- **Its horns point at where you will be.** They were carried along the way it flew, your own pace in it, and passed over or under one who only circled it: a third of them met one who
  did nothing about it, and its first stage took 58 a minute on fresh seeds. Now its face is on that place as they come, and they meet it; over or under is the way out still. They begin 430 to 600 off (370 to 540 before),
  so that their sign is seen for longer. It waits for you to have it within 26 degrees of your nose, not 34.
- **Going for the horns first pays.** Average hands on 48 seeds at sectors 8 and 12: 43 and 36 falls aiming at the horns while it has one, 36 and 26 aiming at its hull alone (`devilfishfight --aims`). What a part tears off stays 4%.
- Figures, main's and now: average pilot's falls of 48 at sectors 5, 8, 10 and 12: 48, 48, 46, 41 and 48, 47, 46, 41; with a scatter gun 48, 48, 46, 41 and 48, 45, 45, 39; hull lost a minute by one who does
  not dodge, on 80 fresh seeds: 124, 185 and 179 by stage (at least 60 each, 150 their mean); the ace, on the harness's seeds: 0, 4 and 4 (at most 10).
- `node tests/tools/devilfishseen.mjs` measures what is seen, and `tests/devilfishseen.test.js` holds it: 85% or more of the signs of the ripple, drill, whip, cross, breach, noose, shears and great move read from the seat.
- Still by nature: the horns, the breach and the great move fill the view as they land, and the noose is a ring round you. Over 20 seeds a stage and pilot, the signs of
  the shears read 76% of the time and their fire 47%, less than on the test's own seeds (at least 85 and 55): who flies at it is soon too near to see both beams, and with one horn gone its one light is at the edge of the screen. (Mended, below.)

**Its colours, its web, its missiles and its aim** (the owner, 27 December: "I like option A for the devil fish. For the move that it does when it clamps the pinchers, make the lights in the
inside connect each other as the pincher snap, meaning anything inside it gets damaged. Add a few missiles that it launches some to time. Right now I feel like everything is easily dodge able. Also, the
circle is draws on us is too easy? Maybe make it fly faster to achieve it, and when user already escape it, cancel the move?").

- **Colours.** Paint alone, no shader of its own. Its fire is green and its warnings plum-pink, so what warns is never taken for what hurts, nor either for an acid cloud's yellow.
- **The web** (`webOf`, `STUDS`): the figures above. It stands 170 off as it snaps (125 at first: see below) and flies on once it has burned out. While it holds you the web is dim, as you look along it from inside.
- **The noose** was drawn in 7 s, which any straight flight was out of. It shuts in some 3 s now, and `outOf` ends it. Without boost you leave it as it draws tight; with boost, while it is drawn.
  Broken off, it takes no rest, turns and slows at once, picks what it stands nearest right for (no drill, the slowest to line up) and begins the sign of that within 2 s, half the time, whether the ring burned you or not; after any other attack it is 4 s on average. A drill it had already picked as the ring drew tight it drops.
  (It carried the noose's 600 a second far out past you first, and rested for each wing it had lost: 5 s on average.)
- **Why the rest was easy.** An aim fixed early and never touched again: whoever turned at the sign was out of it. Now the ripple's second sheet and each wall of the cross are aimed afresh, the drill turns faster, the ripple, whip, cross
  and shears go after you as they fire (slower than you can leave them the right way), and bolts are 10 to 14% faster. **No warning is shorter** and each has its way out by flying, no boost, from every side (`devilfishattacks.test.js`,
  `devilfishways`; the ways out of the ripple's second sheet and the cross's second and third wall are new). In exchange the ripple, whip, horns, lance, breach, noose and shears take less a blow: more of them land. The drill, the cross and the great move take what they did.
- **Its signs from the seat**, over 40 fresh seeds and stage: the shears 89 to 96% (76 to 86 before), the horns 66 to 72% (55 to 62; now 68 to 79, below), drill 83 to 88 (a drill lined up behind who will not look begins all the same; under its 85 on one of the two samples), noose 86 to 91. It turns the way round that keeps the noose's burning tip before you, holds its horns
  nearer in for the shears, and opens them less wide for the snap. The drill is over once it is 280 off, where it used to roll on with its guns dark. `devilfishseen.test.js` flies twice the fights, limits as they were.
- **How often each lands**, before and now, on 48 fights at each of sectors 5, 8, 10 and 12, against hands that take the way out of what they see coming (`devilfishfight --dodge`):

| | Ripple | Drill | Horns | Lance | Whip | Cross | Breach | Noose | Shears | Wrap | Missiles |
|---|---|---|---|---|---|---|---|---|---|---|---|
| average, before | 13 | 17 | 18 | 58 | 18 | 12 | 87 | 9 | 12 | 58 | |
| average, now | 28 | 29 | 17 | 56 | 22 | 20 | 85 | 34 | 16 | 53 | 81 |
| good, before | 9 | 15 | 4 | 28 | 12 | 11 | 83 | 7 | 0 | 46 | |
| good, now | 21 | 16 | 5 | 32 | 15 | 16 | 77 | 18 | 0 | 48 | 79 |

- **Of 48 fights at sectors 5, 8, 10 and 12**, an average pilot who dodges brings it down before the hull they set out with is gone in 43, 41, 29 and 19 (44, 42, 35, 27 before), a good one in 48, 48, 48 and 47 (48 each); one who never dodges in 39, 17, 14 and 5 (38, 34, 24, 15). (Its shears came at these hands 19 times in all: their figure says little.) The older
  figure, falls with the hull made good all the while, hardly moves with harm: bare average hands 48, 48, 44, 38 (48, 47, 46, 41 before). A full fight with an arc still ends within its 62 s (56): it stands off no farther than that allows.

**Its horns come again, its shears, its signs** (27 December).

- **Why the horns missed.** Of hands that saw the sign, 1 or 2 in 100 were caught: they boost up or down, and are some 100 off its aim as it shuts (half that without boost). It flew at where they had been headed 0.35 s into its sign.
  A chase cannot mend that: a pilot who leaves at once without boost is clear by a few units, so any chase in the first sign catches him first, and one who boosts last.
- **So they come again**, once or twice while they shut on nobody (`snaps`, `chases`), each time with the whole sign, and **every sign is seen**: it is on the screen, or its red arrow at the edge blinks for as long as the sign lasts, on its side, however far off
  (`windingUp` in `hud.js`: the Ghost's blink on a boss's arrow, for any attack it winds up at you; with motion reduced, a thicker edge). Whoever dodges has it on the screen as it begins again 4 to 9 times in 100: the arrow is what tells them. `devilfishseen.test.js` holds that on the HUD as it is drawn.
- **They stand off 170 as they shut** (125, then 145): any nearer, whoever left the first snap flew into the open horns and was stopped there for the second; hands that make no mistake were caught by one repeat in seven or eight, now by one in 50. They begin 460 to 560 off (430 to 600): from farther they fell short.
- **What the first sign reads** had not fallen: all the signs of an attack were counted as one, the later ones with the first. The first alone reads 79, 70, 69 and 68% on four lots of 48 fresh fights (at least 60, as before); the later ones are held to be told, as above.
- **They take 62**, not 76: with 76, average hands that dodge won 17.4 of 48 at sector 12, under the 19 asked for.
- **How often each lands** on hands that dodge, 96 fresh fights at each of sectors 5, 8, 10 and 12, a hold counted, in 100 (the shears by themselves, below):

| | Ripple | Drill | Horns | (begun with both) | Lance | Whip | Cross | Breach | Noose | Wrap | Missiles |
|---|---|---|---|---|---|---|---|---|---|---|---|
| average | 30 | 24 | 26, 28, 26, 29 | 32, 35, 33, 36 | 54 | 27 | 21 | 87 | 38 | 57 | 77 |
| good | 21 | 15 | 11, 8, 10, 10 | 13, 12, 14, 15 | 33 | 20 | 17 | 81 | 17 | 46 | 74 |

- **The shears** came 0.1 or 0.2 times a fight, as they need a horn. Over 350 of them: average 34 in 100, good 14 (`devilfishmiss`; they go after you at 40 a second, 35 before).
- **Wins** of 96: average 90, 74, 62 and at sector 12 157 of 384 (of 48: 45, 37, 31, 19.6), good 96, 96, 96, 91 (48, 48, 48, 45.5).
- **The drill** slips round to where you look before its sign, 2 s at most: it reads 94% (85 before, on the same seeds), the light a torn wing has left counted as its sign. **The shears** wait till they are nearer the middle of your view.
- **The web from inside** was a white wall as it snapped: for whoever is in it, it burns at 0.3 (`inWeb`). Held, it was right.

**Harder: its glow, its pairs, its pace** (the owner, 27 December: "Can we tone the Devilfish to be even harder? The numbers seem that it's too easy.").

- **Why it was easy.** What it took off a pilot who dodges was nearly all shield, and it came back between its attacks: in a trial at sector 12 without the glow, average hands lost some 360 of shield a minute, had 345 of it back, and lost 39 of hull
  (with it: 266, 224 and 116). Heavier blows would only have punished the one mistake. So its fire holds the shield instead (`clung` in `damage.js`): one hit makes the next one count, and who dodges it all never meets the rule.
- **The rule** is in section 3. A shield bought back or stolen still comes; only its own coming back waits, and a Bloom pilot's flesh with it. Told once, in the comms: "ITS GLOW IS ON YOU · YOUR SHIELD WAITS TILL IT FADES". On your ship it is the edge light every ship has, in green: no layer, shader or draw of its own.
- **Two pairs**: the noose then the drill, the cross then the horns, for the same one of you, the second begun as the first ends (the horns from 330 off, the drill from 560). The way out of the first is toward the way out of the second. The cross stands alone once both horns are gone, which is most of the time against hands that shoot at the nearest part: of 53 crosses in 40 fights, 2 brought the horns. With hands that shoot only at the hull, 6 of 18 did: its great move or its lance often comes in between.
- **Its pace**: some 10.8 attacks a minute at hands that dodge. It gets into place at 1.25 times its turn and thrust (`PACES`), gives up after 5 s and not 8, rests 0.6 s longer for a lost wing and not 1.2, and its next sign laps the last shots by more.
- **Its aim is later, its blows lighter**: the ripple, drill, lance and cross take their aim later in their signs, and the ripple and cross go after you faster; the ripple does 7 (11), the lance 60 (70), the breach 80 (85), the great move 100 (130), its missiles 8 (6). No sign is shorter, and each attack still has its way out from every side.
- **Tried and dropped: small guns**, bursts of three as it got into place, at whoever was near or hurting it. The glow took their place.
- **Wins** of 48 (96 fights flown a cell, hands that dodge, before the hull they set out with is gone):

| | Sector 5 | 8 | 10 | 12 |
|---|---|---|---|---|
| good, before | 48 | 48 | 48 | 45.5 |
| good, now | 47 | 46 | 41 | 38.5 |
| average, before | 45 | 37 | 31 | 19.6 |
| average, now | 29 | 20.5 | 8.5 | 7 |

- **In a nebula's gas** it stood off nearer but could still begin a shape from as far as anywhere: once it slipped in from farther out, the ripple, noose, cross and whip began at 405 to 416, where their sign is hardly seen. It now slips on in, and begins none until it is within 380. In clear space nothing changed by it.
- **Its knee is 0.0142** (0.015): at its quicker pace it holds more of itself out to a rail, which brought it down in 26.8 s at sector 4 (at least 28). Over nine fights each, a rail and lance there now take 31.4 s in the mean (29.1), a rail 29.4 (27.9); a pulse gun at sector 12 59.6 (58.6).
- **Sitting it out does not pay.** With two squadmates, 24 fights each at sectors 5 and 10: who sits far off, or keeps far behind, never sees it fall in 300 s, and would have died in all 24 (far off) and in 19 and 20 of 24 (behind). Average hands that fight, and never dodge, bring it down in 24 and 21, in some 80 s.
