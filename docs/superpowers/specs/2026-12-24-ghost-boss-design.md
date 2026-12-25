# The Ghost: a dogfight with a ship that goes dark

Designed 2026-12-24 as a stealth warship, made a dogfighter on 2026-12-25 and, later that day, slimmer and far harder to follow in the dark.
This page is the whole of the design as it now stands.
Design only: nothing in the game changes in this PR. Its twin is `2026-12-24-arsenal-boss-design.md`, which also settles how often every
boss comes up (its §10). Builds on `2026-12-21-boss-presence-design.md`, `2026-12-08-boss-offence-design.md`,
`2026-12-22-honest-targeting-design.md`, `2026-12-23-enemy-looks-design.md` (the ship kit), the bosses' rule for whom they attack
(`src/sim/bossquarry.js`) and the way named pilots dodge (`src/sim/wing.js`).
Pictures and film: `docs/mockups/ghost-dogfight/`; the first shapes: `docs/mockups/arsenal-ghost/`.

Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway build of the whole fight in the real sim, not kept; what it left out is in §10. Damage and hull are at sector 1 and grow with
the sector, as every boss's do.

# Decided

**2026-12-24, the ship**

- *(Owner)* Offered "a stealth warship. It fades out, moves and strikes from a new angle. You follow its engine trail and hit it hard when
  it appears": **"I like the Arsenal and the Ghost."** Then **shape B**, three slim hulls joined by swept decks, and six seconds of dark at
  the longest: **"I've agreed with all the rest of your designs"**.
- *(Owner)* **"Make the trail dimmer for the ghost."** Its three lines are dim and short, and since the day after they go out altogether in the dark (below).
- *(Owner)* "The attacks it has seems rather weak, anything we can do to cover for it?", and of four additions: **"Ghost: 4 torpedoes. 12
  shells good. No sweeping beams we've seen too many of that. And deck turrets yes."** Nothing fires from the dark, and every attack has its warning.

**2026-12-24, the fight becomes a dogfight**

- *(Owner)* Offered the Gunship, "a fighter the size of a boss that flies like you do. It boosts, rolls, dodges, gets on your tail and drops
  flares", he asked: **"Can we respec the Ghost to be like that the gunship in terms of the kind of fight? This would be a better idea right?
  A ship that we can have dogfight and goes invisible. Is the size okay for this?"** So one boss has the Gunship's fight and its own veil.
  **There is no separate Gunship.** The size was not right: 225 long is something to circle. It became 90, then **62** (below, and §1).
- *(Owner)* "We probably need to update the design too now." The look was drawn again, twice, for him to choose.
- *(Owner)* "we don't need to abuse and have every new enemy have the turret lol. I do like the design." **The two deck turrets he agreed to
  are gone. A small gun let into its tail, and mines in its wake, take their place** (§5): what makes it unwise to sit behind it.
- *(Owner)* **"Let's make the being chased part like 10-15%. We don't really have a way to get rid of being chased in the game mechanics."**
  So a chase ends by itself, and three things every ship can already do end it sooner (§4).
- *(Owner)* **"can we ensure that we aren't throwing texts in the middle of the screen that often? It should fall in the comms if it's not super
  deadly I.e the missiles coming warning"**. In the fight the Ghost puts nothing in the middle of the screen but the missile warning (§7).

**2026-12-25, slimmer, and lost in the dark**

- *(Owner)* **"I agree with you on the Ghosts second design B. It is still too big and bulky. And even tho it's invisible it's still super easy to track."**
  So B it is, and the other look is dropped. It is **62 long, not 90**, and thinner all through (§2). In the dark its engines run cold and
  **leave no line at all**: a faint short wisp when it kicks itself round is all there is to see (§6).
- *(Owner)* **"Make sure that nightjar (the one that automatically goes invisible) is unlocked after beating shadow (once that's in the game)"**,
  the shadow being the Ghost. The Nightjar waits for this boss, not the Dreadnought (§9).

**What the changes replaced**

| Before | Now |
|---|---|
| 225 long, 60 a second, passes you side-on | 62 long, flies as a pilot does |
| Three glowing lines to follow in the dark | None: its engines run cold. Wisps, bending stars, your own sparks, a low sound |
| An outline within 90, a trail on the radar | A faint edge within 70. Nothing on the radar |
| Shots in the dark count six-tenths | They count in full |
| Twelve shells from its whole flank | The same twelve, with the same one gap, in a burst from its nose as it drops out of the dark |
| Two ports of three guns in the flanks | Nose guns, where it points |
| A spine gun with a violet aiming line | Gone. Nothing of its needs you to stand off a line |
| Two deck turrets | A tail gun and wake mines |
| Hull armoured until the masts are broken | No armour: shots at the hull always count in full |
| Phase 3 comes straight at you, all guns | Phase 3 has no rest: it hunts, strikes and hunts again |

**For the owner**

**Is it fun to be chased by, and to hunt in the dark?** `ghost-dogfight.mp4` shows both, 56 s of one flight. Only flying it says whether it is a good time: that is PR 2, and PR 3 for the dark.

# 1. What it is

| | |
|---|---|
| Size | **62 long, 31 wide, 10 tall** (it was 90, 58, 19). Eleven of your ship. The Dreadnought is nearly seven times as long |
| Shape | Three needle hulls on thin drooping wings, the side hulls reaching far forward, sky between them. From dead ahead, a knife edge. Low canopy, no bridge, no turrets |
| Who flies it | Rogues, in one paint everywhere: slate, in plates of slightly different greys. No flag, no name |
| Lights | Engines, gun mouths as they warm, two small lamps. Nothing else |
| First sector | 5, at the usual odds of a boss |

**What the smaller size costs.** The short gun (Scatter) is the one to watch: flown the first way, only 40% of its shots landed on a ship 60 long.
That is won back in how it flies, not in size: it weaves less and runs slower ahead of you (40, not 50), aims to pass 60 off you and not 80, takes your tail as soon as it
finds itself behind you, and its hit boxes stand half a unit outside its hull.

| Shots that land while you can see it, average and good hands | 90 long, before | 62 long, now |
|---|---|---|
| Fast (Pulse) | 70%, 63% | 71%, 76% |
| Slow (Mass driver) | 60%, 76% | 86%, 91% |
| **Short (Scatter)** | **53%, 46%** | **57%, 57%** |
| Steady beam | 69%, 81% | 79%, 80% |

So nothing is lost while it can be seen. **The cost is in the dark**, which is what the owner asked for: over the whole fight an average pilot's short gun lands 41% where it landed 51% (§9).

**Its paint is dark, but you can always see it when it is not veiled** *(Ruling)*: the light rule stays, half of its pixels over lightness 35 (of 100) under two of the game's skies and over
27 under the dimmest star. The first shape met it; the new one has the same paint and is measured in PR 1.

# 2. The look

`old-and-new.jpg` has the first B beside this one at the same scale, with your ship between them: from the front, behind and in a hard turn. `size.jpg` has it over the
Dreadnought, beside a gunboat and your ship, and on your tail.

What made B stays: side hulls that reach ahead like claws, wings that droop, three engines. What made it heavy is gone: the hulls are needles, the wing roots thin, the engine blocks about a third of
their old size.

Drawn as a fighter: a low canopy where the bridge was, the three guns in the nose, its wings thin plates. **It moves as it flies**, and
that is how you read it:

| Part | Moves when |
|---|---|
| Side hulls | they swing out and tilt into a turn, and draw in for a boost |
| Flaps along the wings, fins and the small foreplanes | it pitches and rolls |
| Three engine nozzles | they turn the way it is going round, and open for a boost |
| Brake plates on its back | it cuts its speed, just before it lets you go past |
| Panels level with the hull | veil masts, torpedoes and flares come from behind them; the tail gun's slides back |

About 4,170 triangles; still one draw, its pieces turned in the shader as the Arsenal's fittings are.

# 3. The fight

You chase it, it chases you, and every quarter of a minute or so it goes dark. **Whose turn it is, is always plain**: it is ahead of you with
its engines showing, or behind you with a mark at the edge of the screen. **Soft**, below, means heavy fire wears it down nearly twice as fast.

| Moment | How long | What it does | What you do |
|---|---|---|---|
| **Hunt** | up to 8 s | Turns in on you, nose guns, boosts to close, passes close by | Meet it, jink off the lit guns, shoot as it passes |
| **On your tail** | 4 s at most | §4 | Turn hard, slow down, or boost and turn |
| **Overshoot** | about 1 s | Slides past you in plain sight, engines to you | It is **soft** for 2.5 s: this is your shot |
| **Run** | about 4 s | Slips away ahead at 40; you cruise at 60 | Close and shoot, but not from dead behind: the tail gun |
| **Fade** | 1 s | Masts up, veil runs down it, four torpedoes | Break a mast; deal with the torpedoes |
| **Dark** | 6 s at most (5, then 3) | Coasts cold, kicking itself round behind or beside you | Search, shoot where you think it is, deal with what it left |
| **Strike** | 1.2 s of warning | Nose glows, veil draws off, twelve shells | Get into the gap or off its nose; it is soft for 3.2 s |

It is soft after every overshoot, strike and close pass, and when you force it out of the dark (§6). **It flies on the rules you do**: one tank of
boost pays for its bursts of speed, its hard turns on turned nozzles and its sideslips, so a pilot who makes it spend has a slower Ghost.
It slips aside when it sees your shots coming, but not in a burst, not for 3 s after a heavy hit, and never twice in a hurry: slow guns land (§9).

**Three phases, each flown differently:**

| Hull left | It flies | New |
|---|---|---|
| **1. Hunting**, 100 to 60% | the whole round above, unhurried | |
| **2. Mined wake**, 60 to 30% | it brakes in front of you to make **you** go past | mines behind it as it runs, and in the dark |
| **3. No rest**, under 30% | it runs only just after it has gone past you, and from a strike comes straight back in, turning harder | dark for 3 s at most, two bursts of twelve a strike, 0.9 s apart |

It fades as each phase ends while a mast stands, so the few seconds in which any boss's hull is sealed there are a chase. The bar says `MINED WAKE` and `VEIL FAILING`.

# 4. On your tail

*(Owner)* "We don't really have a way to get rid of being chased in the game mechanics." So the chase itself is built to be got rid of. It needs no new button and nothing to hide behind.

**What it does.** It slides in about 85 behind and a little above, holds there on its boost, warms its nose guns for 0.8 s and fires 12 to 14 shots.
Its guns follow you at a limited rate, so they mostly miss a ship that is turning hard.

**How it ends.** After 4 s, or sooner: its boost runs out faster the harder you turn and when you boost, and while it chases it cannot fly slower than 64, so fly under 46 for 0.7 s and it runs on past. Whatever ends it, it goes
**past you, close by, in plain sight, and soft for 2.5 s**. Being chased is the way to a good shot. It then runs ahead of you for about 4 s. It does not sit on your tail again
for about 6 s, or a little less if the phase ended in the middle of a chase (measured: 4.2 s at the least, usually 10).

**Each answer, measured**: 16 chases each at sector 8, starting 110 behind you, with you doing only this:

| You | The chase lasts | You lose | Then it is in your sights, soft, for |
|---|---|---|---|
| **Do nothing** | 4.0 s | 132 | 2.7 s |
| Weave gently | 2.1 s | 46 | 2.1 s |
| **Turn hard, to face it** | 1.2 s | 0 | 1.3 s |
| Turn hard, round and round | 2.1 s | 62 | 1.8 s |
| **Cut the throttle** | 1.1 s | 0 | 2.6 s |
| Brake | 0.9 s | 0 | 2.6 s |
| **Boost, straight** | 1.9 s | 29 | 1.3 s |
| Boost and turn | 1.6 s | 0 | 1.1 s |
| Cut the throttle and turn | 1.0 s | 0 | 1.4 s |

All three answers work, none is the only one, and even doing nothing is survived and pays with a shot. Slowing is the quickest and opens the
best shot, but leaves you slow for whatever comes next; boosting keeps you moving and gives a shorter one.

**How much of the fight it is.** Chased means it is behind you, within 450, with its nose on you.

| | Before the owner's answer | Now |
|---|---|---|
| Average hands, over five weapons | 1 to 7% | **12%** (9 to 15% by weapon) |
| Good hands, over five weapons | 1 to 7% | **12%** (7 to 25%) |
| A pilot who never turns to fight | 23% | 30% |
| Chases a minute | not kept | 3 to 5 |

A pilot with nothing but missiles is chased most (15 and 25%), having no reason to point at it; with a gun it is 7 to 12%.

**How you know**, without a word in the middle of the screen: the arrow at the screen's edge that every enemy has, which for the Ghost **blinks** while it is on your tail, as
a missile's does (new: today a boss's arrow is red and still); its engine note behind you, and a rising tone as the guns warm; the light of its nose guns on your own hull; and the comms, "On your six!",
the first time and then no oftener than every 20 s.

# 5. Every attack

| Attack | How often | Damage | You see it coming by | The answer, with any ship |
|---|---|---|---|---|
| **Nose guns**, 12 shots (14 from phase 2) in 1.1 s | every 3 s (then 2) when it points at you within 420 | 8 a shot | the three mouths glow for 0.8 s | change direction: they swing after you slowly |
| **Twelve shells** at a strike, a round wall 52 across with thirteen places and one empty | each time it comes out of the dark; twice in phase 3 | 15 a shell | 1.2 s of glow and hum, the comms call the side | the gap, or off its nose. A different place is empty each time |
| **Four torpedoes** | at every fade | 24 | they drop from its belly; the game's own `MISSILE` warning | shoot them, a flare, or turn across them |
| **Tail gun**, 5 small shots | every 2.6 s (2.2, 1.8) | 5 a shot | a panel slides back and glows for 0.7 s | sit off to a side: it covers 35° round dead astern, to 330 |
| **Mines in its wake**, from phase 2 | one every 0.9 s of a run, and of phase 2's dark; 7 at once, none in phase 3's dark | 18 a blast | small red lamps. A fresh one says it was just here | fly beside them; shoot them |
| **Flares** | four, at most every 9 s | none | | save the second missile, or fire when they are spent |

- **How fast**: nose shots 330, shells 230, torpedoes 88, tail shots 300. A mine lasts 14 s, a torpedo 9.
- **Nothing fires from the dark.** Only what it dropped before can hurt you there.
- **It works round behind or beside you**, to the other side each time, and shows itself wherever it has got to: 84 to 406 off, usually 105 to 120. After the 1.2 s of warning it is 91 or more off as it fires its shells.
- **It does not mean to ram.** On a way that would bring it within 60 of you it slides aside, 100 in the dark. Measured: three light touches in 24 flights of 90 s
  against pilots who fight it, none in the dark; 60 is what it aims for; you turn too, and it usually ends up passing 30 to 40 off, centre to centre. A light touch costs what brushing any ship does.
- **No spot is safe and none is needed.** Far away, it comes to you or goes for a squadmate (§8).

# 6. The dark, and its parts

The rule *(Ruling)*: **there is always something to shoot and somewhere to be; the dark is never longer than 6 s at a stretch nor two-fifths of the fight.**
Measured: 6.0, 5.0 and 3.0 s at the longest by phase, 19 to 26% of a fight on average by weapon, 28% in the darkest one.

- **No line, no arrow, no mark.** Its engines run cold and it coasts. Its lines while it can be seen are dim, last 1.3 s, and stop being laid half a second into the fade: what is left of them is gone 0.8 s into the dark and points the way it *was* flying, which its first kick has already changed.
- **Five small signs, and you must look for them:**

| Sign | What it is |
|---|---|
| **A wisp** | about every 1.7 s it kicks itself round for half a second, and one faint grey streak shows and fades in under a second. The first kick, as it goes dark, throws it aside |
| **Stars that bend** | in a small round patch where it passes in front of them, plain within 120 or so |
| **Your sparks** | every shot that lands sparks, and its edge glimmers there for a third of a second |
| **A low sound** | placed where it is, so it pans |
| **What it leaves** | in phase 2 its mines, one after another |

  Between kicks it drifts on a slow curve, a different one each time, so a wisp says where it *was* and roughly which way it went.
- **It is worth shooting at.** Shots in the dark count in full. **Hit it for 8% of its hull in one dark and, from 2.5 s in, you force it out**:
  it appears stunned for 2 s, guns shut, soft for 4. What your shots would do to a bare hull is counted, so this works at a phase mark too.
- **Never only waiting**: four torpedoes come at you at every fade, and in phase 2 the mines; in phase 3 it is over in 3 s.
- **An EMP** breaks the veil at once. **Within 70** a faint edge of it shows, so nobody flies into it blind.
- Not shooting in the dark is slower, not hopeless: 33 to 51 s with the upgraded loadouts.

**How lost is lost.** Scripted pilots who know only those signs, 6 to 8 flights with each of four guns, against the same pilots before the change. "Lost" is more than 15° wrong about where it is.

| | Before, good hands | **Now, good** | Before, average | **Now, average** |
|---|---|---|---|---|
| Loses it in the dark | 19% of the time | **68%** | 20% | **96%** |
| … after | 4.0 s | **1.5 s** | 4.4 s | **0.9 s** |
| Then has a first idea again after | 1.0 s | 0.8 s | 0.9 s | 0.4 s |
| Knows about where it is, share of the dark | 94% | **77%** | 94% | **55%** |
| Shots in the dark that land | 51% | **25%** | 48% | **12%** |
| … from 1.5 s in | 26% | **15%** | 34% | **6%** |
| Forces it out | 63% of darks | **31%** | 57% | **1%** |

So a good pilot finds it again and again, and forces it out one time in three; an average one loses it nearly every time and still lands a shot or two after losing it. One fresh pair of eyes, shown eight stills of the dark from
the film, was sure of none and 50 to 290 pixels off on a picture 1,280 wide; both stills in which it could be seen it found at once.

**Nothing of the game's own may give it away** *(Ruling)*. Whatever knows where it is goes out with the veil, at once, for as long as it is dark:

| Aid | In the dark |
|---|---|
| Target ring, lead marker, the word under them | gone, and it cannot be picked as a target. A ring on one of its parts goes too |
| The gun sight, warm when a shot would land | stays cold |
| The help that bends a shot onto its target | none: shots go where the nose points |
| Radar, and the arrow at the screen's edge | nothing |
| A missile's lock, and missiles already flying | no lock; those in the air fly straight on |
| Turrets, drones and squadmates | hold their fire. A squadmate does not turn toward it either |
| Its bar | stays, its name dimmed, its phase ticks as ever. It still falls when you hit it, which is yours to know |
| Comms | never say where it is until the strike's warning |
| A scanner pulse | one dashed ring where it was as the pulse passed, standing still for a second: a fair use of a module, not a leash |

Most of this comes with the `hidden` flag that veiled ships already carry (no target, no lock, no arrow, no radar mark, and missiles in the air let go). **New for the Ghost**: its parts hide with it, and a scan does not follow it,
where today a scan gives a hidden ship its hollow radar mark, its arrow and its dashed ring for as long as it runs. The small green dots by the sight in the film's dark are the pilot's own shots, seen end on.

**Its parts.** Shoot any, in any order, or none:

| Part | How many | Hull each | What changes when it goes |
|---|---|---|---|
| Engine | 3 | 40 | It loses 13% of its speed, boost and turn, and one of its lines. With none left it has no hard turns; its kicks in the dark come from its steering jets |
| Nose guns | 1 | 110 | Every other shot, and every other place in its wall of shells, is missing: wide gaps |
| Tail gun | 1 | 50 | Nothing fires behind it |
| Veil mast | 4 | 90, only while up: from the fade until 3 s after a strike | One second less of every dark, down to 1.6 s |

Engines and tail gun are hit in a circle wider than they look, or a stock ship would spend its fight missing them. Each part also tears 2.5% off the hull. Broken parts stay broken and burning.

**All four masts gone, it can never go dark again.** Each time it would have faded it turns in on you in plain sight instead, with the same 1.2 s of warning and the same shells.
That also ends its torpedoes, and the mines it drops in phase 2's dark. It is your reward for the masts.

**Every order wins.** Sector 8, going for one kind first, six tries each: upgraded 30 to 54 s. A stock ship, which may shoot at anything in 103 to 135 s, takes longer when it insists on a part:
twelve tries each, middle first:

| A stock ship goes first for | Middle | All twelve |
|---|---|---|
| Masts | 124 s | 95 to 161 |
| Engines | 140 s | 110 to 191 |
| Tail gun | 141 s | 100 to 193 |
| Nose guns | 146 s | 116 to 170 |

The limit of 150 s, which the game's test takes from the middle try, holds, **but only just for the nose, and single stubborn fights go past it**. Every one was won.

**Its end**: the veil stutters on and off twice; one side hull tears loose; the engines cough out; a flash, and the rest flies apart.
About 3 s, to be seen only: the sector clears at once, as today.

# 7. Being told, targeting, sound

**Nothing in the middle of the screen during the fight**, but the game's own `MISSILE` while a torpedo is coming at you. Every boss's name card as it arrives stays.

| | Told by |
|---|---|
| It fades | its latches, the veil, and the first time the comms: "It's gone dark. Watch for its wisps." |
| It is about to strike | the hum, the glow, the edge arrow, and the comms: "High left!" |
| It is on your tail | §4 |
| Its tail gun | the panel; the first time, the comms: "Tail gun. Get off its six." |
| It goes for a squadmate | the comms, with their callsign: "It's on Tallow." |

| | Seen | Fading, 1 s | Dark | Striking |
|---|---|---|---|---|
| Ring, lead, warm sight, aim help | as any boss | masts too | **none** (§6) | back at once, on what you point at |
| Missiles you have in the air | home | home | lose it and fly straight on | a new lock may start |
| Shots by eye | hit | hit | hit | hit |
| Turrets, drones and wingmen | fire on it | fire on it | hold their fire | fire on it |
| Radar and edge arrow | its mark | its mark | **nothing** | its mark |
| Its bar | whole | whole | stays, name dimmed | whole |

| Moment | Sound |
|---|---|
| It fades | Four latches, a rising electric breath, its engines cut out one after another |
| Dark | A low, slow hum, placed where it is and quiet: enough to turn toward, not enough to aim by. A soft cough at each kick. The music thins |
| About to strike | One hum rising over 1.2 s, from its side |
| Behind you | Its engines, close and hard, from behind; a thin tone as the guns warm |
| It overshoots | A roar going past from back to front, plates banging open |
| Forced out of the dark | Glass and static, the engines coughing back |
| Its end | The hum trying and failing twice, tearing metal, silence |

# 8. The squadron

*(Owner)* "Yeah I think some shots should still be targeted towards them like you said, otherwise wouldn't the game get easier where we can
sit it out and let the squads who never get targeted hurt the boss?" It uses the bosses' one rule, `src/sim/bossquarry.js`, for whom it goes for:

- **A chase and a strike** (its place, its shells and that fade's torpedoes) are aimed attacks: you three times in four, a squadmate one in four, the one who is near
  or hurting it. Chasing a squadmate, it shows you its engines: a free shot. A squadmate's chase does not use up yours.
- **It moves by whomever it is after** *(Ruling)*. That rule has every other boss move by where you are. A dogfighter cannot: it has to turn with the ship it
  chases. That is safe here because its turn at a squadmate is short and leaves its back to you. Past 900 from it, a squadmate nearer by is its mark; with none, it comes for you.
- **The tail gun** is a small gun: whoever is behind it, whoever does the hurting first. **Mines and flares** are for anyone.

Measured with three wingmen at sector 8, four tries each, up to 240 s: a pilot who stays far off left it 83% of its hull, and one who hangs back 72%; neither ever won. One who
flies with the squadron but never shoots won one try in four, after 229 s, and otherwise left it 62%, losing 426 a minute. Average hands won every time, in 74 s, and good hands in 59.

# 9. Pay, length, difficulty, cost

**Pay**: weight **9/14** on the ladder, between the Maelstrom and the Ovarch. Sector 8: 829 credits.

**It unlocks the Nightjar** *(Owner)*. `SHIPS.nightjar.milestone` (`src/sim/progress.js`) goes from `'dreadnought'` to `'ghost'`: until you have beaten it the Hangar says "Down the ghost first.", and after that the ship is on sale for 2,200, as today.

- **In PR 5, together with the Ghost being drawn in runs, and never before**: until then nobody can meet it, and the ship would be locked for good.
- Whoever owns a Nightjar keeps it. Whoever has downed the Dreadnought but not bought the ship has to beat the Ghost.
- **How the win says it**: no milestone boss announces its ship today. The Hangar's card simply turns from "Down the … first." into a price and a Buy button, and the Nightjar does the same. Telling you in the comms would be a small change of its own, for all of them at once.
- **To check in PR 5: how soon a player can get it.** The Dreadnought is met from sector 1 and is half of the bosses there, about one ordinary sector in four. The Ghost is met from sector 5, about one in nine there
  and one in twelve from sector 8. So the ship comes later, and to some players much later. If that is too rare, its first sector or its weight is what to change.

**Length** in seconds, the ten fully upgraded loadouts and a stock ship, six tries each, every one of them, the band being 30 to 60, by the game's own timing pilot, who knows in the
dark only what §6 lets a person know. For the build: hull 1,200, shield 220, `knee` 0.0097, `free` 0.01, both 1.8 times while soft.

| Sector | Ten upgraded loadouts | A stock ship (limit 150) |
|---|---|---|
| 5, where it is first met | 33 to 54 | 98 to 118 |
| 8 | 31 to 48 | 103 to 135 |
| 12 | 33 to 56 | 105 to 134 |

31 is near the floor (the Ricochet gun). The game's own test would look at sectors 8 and 12, so the Ghost's own test adds sector 5. **The build has it draw its own times** (when it fades, which side, how long it
coasts) from the sector's seed: without that every try of a loadout is the same fight, and one lucky length stands for all. Small changes to how it flies still move single loadouts by 5 to 10 s, so
measure again after each.

**How hard**, a minute at sector 8, hull and shield together, by phase:

| Pilot | Ghost | Others |
|---|---|---|
| Circles, never dodges | 578, 650, 1,047 | today's Carrier 304 to 603, Prism 431 to 763, Maelstrom 313 to 478 |
| The timing pilot, never dodges | 462 | Prism 1,120, Maelstrom 2,830, others 330 to 1,125 |
| A good pilot who dodges | 59, 9, 71 (mean 46, no hull lost) | Prism 44, Maelstrom 42, today's Carrier 97, the rest 6 and up |

At sectors 5 and 12 the circling pilot loses 520 to 941 and 646 to 1,169, the good one 5 to 63 and 12 to 84. **It punishes flying straight and lets a good pilot
off**, which is what a dogfight should do. The good pilot's figures move a lot with small changes, and phase 2 is the gentlest for them. The build holds the average under the Carrier's 97.

**Every kind of gun gets its chance**, sector 8, shots that land over the whole fight, the dark's among them:

| Hands | Fast (Pulse) | Slow (Mass driver) | Short (Scatter) | Steady beam | Seeker |
|---|---|---|---|---|---|
| Average | 49% | 61% | 41% | 53% | 60% |
| Good | 53% | 66% | 44% | 59% | 68% |
| *At 90 long: average* | *54%* | *60%* | *51%* | *57%* | *61%* |
| *At 90 long: good* | *54%* | *75%* | *50%* | *65%* | *61%* |

It is in your sights 19 to 30% of the time and within 150 of you 68 to 86%.

**The difficulty model** (for the build): `bossSoak` counts hull, shield and parts already. New terms: the share of the fight it is dark (few shots land), and `knee` and `free` 1.8 times
while soft.

**Frame cost**: the first shape took 7.9 ms at 1728 by 1000 and ratio 2 on High (budget 12), the same as the Dreadnought of that day. This one has fewer triangles and the same draws: one for the hull, one more
for depth while veiled, one for its lines. Not measured again; PR 1 does. **The bending stars are no pass over the screen** *(Ruling)*: the sky's own shader looks its stars up a little aside inside one small round patch, so
nothing solid bends and nothing is drawn twice.

**The numbers it was flown by**, for the build to start from (speeds a second, angles in radians, times in seconds, three figures by phase):

| | |
|---|---|
| Flight | speed 68, boost 135, acceleration 42, turn 0.85, roll 1.8, velocity follows the nose at 1.6. A tank of 100: 30 a second to boost, 16 back, after 0.7 |
| Hard turn | three times its turn for up to 1.4, costs 35, at most every 7, 6, 4.5; when you are over 1.0 off its nose and within 480 |
| Phase 3 | turns 1.12 times as hard |
| Hunt | flies at your speed, more when far, boosts when over 330 off; a pass starts 78 off. Behind you within 300 for 0.6, it takes your tail |
| On your tail | held by a push of 255 a second a second, braking 32, top speed 145, no slower than 64. Drains 10 a second, up to 34 more as you turn or boost hard |
| Nose guns | fire when you are within 0.3 of its nose; a shot each 0.09; they swing after you at 0.7 a second and 0.16 off the nose at most |
| Slip aside | a push of 78 and a roll, costs 40; 0.9 long, about 5 between them. None for 3 after a hit of 3.5% of its hull |
| Fades | first at about 9, then 13, 12, 8 after a strike |
| Dark | speed 100, 55 after the last kick. A kick: 0.45 long, turns its way at 3.6 a second, changes its speed by 160 a second. Every 1.7 (a fifth either way), the last 1.7 before the end. Between them its way bends at 0.6 a second. No shorter than 3.2, 2.8, 1.8 while its masts stand |
| Shells | a place each 13 apart, 2.6 round, laid at where you will be, no more than 0.5 off its nose |
| Torpedoes | turn 0.7 a second |
| Tail gun | a cone of 0.62; a shot each 0.12 |
| Mines | the game's enemy mine (blast 18, wakes at 100, arms in 1) with 18 damage, a life of 14 |
| Flares | when a missile of yours is within 190, and it has not just been hit hard |
| Hit circles, at 62 long | nose 2.8, outer engines 5.1, middle engine 4.5, masts 2.3, tail gun 4.0 |

# 10. Measured, and guessed

**Measured**: everything given above as a number in seconds, hull or per cent, in a build that flew the whole fight: the chase and its answers, passes, slips, fades, the dark and forcing it out of it, masts, nose guns, shells,
torpedoes, tail gun, mines, flares, parts, phases and the squadron's rule. The film's flight was recorded just before the engines and tail gun were made easier to hit; nothing else has changed since.

**Guessed**: what a person can make out in the dark, on which every number about the dark rests. The scripted good pilot sees a wisp up to 380 off a quarter of a second late and reads its way 12° wrong, sees bent stars within 120, and
turns toward the sound; the average one, 260, 0.4 s, 25°, 80, and does not hear it. Both take a wisp in only when it is in front of them. Also guessed: that average hands take half a second to answer
something behind them; that being chased for an eighth of it is fun; that the gap among the shells can be read from 90 to 150 off.

**Not flown**: sounds, comms and marks, an EMP, a scan, what the bodies of a crowded sector do to its turns, its end (in the film that is drawn by hand). **No person has played it.**

# 11. Tests

- `bosstime`: in its table at 8 and 12; its own test adds sector 5, and each kind of part first with a stock ship, whose middle try must be under 150 s and every try a win. All take the middle of several seeds.
- **The chase**: never over 4 s; never two within 4 s; every one ends with it in front of you and soft; each row of §4's table within a quarter of its figure; a hard turn, a cut throttle and a boost each end it sooner than doing nothing.
- **The share**: chased 10 to 15% of the fight, as the mean of five weapons and six seeds, for average hands and for good.
- **It does not ram**: over six seeds its hull never touches a ship that flies straight, and at most once in ten minutes one that fights it.
- **The dark**: over six seeds, never over 6, 5 and 3 s by phase, never over 40% of a fight; it can be hit in every second of it; no engine line is laid from half a second into the fade, no engine is lit but during a kick, each kick leaves one wisp, and no two are more than 2.5 s apart.
- **Nothing gives it away**: for every step of the dark, no target, lead, warm sight, bent shot, lock, homing missile, radar mark, edge arrow, part's mark, turret, drone or squadmate is on it (§6's table, a row each).
- No gun of its fires while it is dark, fading, or in the first 1.2 s of a strike. Every burst follows its glow.
- Twelve shells and one gap: a ship in the gap is not touched.
- Masts: each takes a second off, four end it. 8% in one dark forces it out from 2.5 s in, sealed or not.
- Chased, struck at or faded from, `messages.js` puts nothing in the centre; the edge arrow blinks while it is on **your** tail, and not while it is on a squadmate's.
- `ghostfight`: every phase in the fight bands: the circling pilot loses 60 or more hull in each, the good one 15 at most (hull alone, as every boss's test counts it; measured, 147 to 726 and none). With a squadron, a pilot who stays far off never wins.
- With no wing the squadron's rule draws nothing.
- The Nightjar: `tests/ships.test.js` (its row of the milestones, `dreadnought` to `ghost`), `tests/hangar.test.js` (add its card: "Down the ghost first.", then on sale), `tests/docksound.test.js` (reads the milestones, so it follows by itself), and a save that owns one, or has downed only the Dreadnought.
- The look: `npm run gpuframe` with it seen, veiled, bending stars and turning, under 12 ms; its lightness against §1.

# 12. Build, in small PRs

The ship kit for bosses, the boss weights and the squadron's rule are on main already. Until PR 5 its weight is 0: never drawn, met from the debug keys.

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | The hull of `docs/mockups/ghost-dogfight`, its moving pieces, the veil, its short lines, the wisps and the bending stars, with its name and pay | no |
| 2 | **The dogfight**: hunt, pass, chase, overshoot, run, slips; nose guns; engines and nose as parts; how you are told | **yes**, a few lines; the rules in `src/sim/ghost.js` |
| 3 | The veil: fade, dark, strike, twelve shells, torpedoes, masts, forcing it out, and everything that would give it away put out (§6) | **yes** |
| 4 | Tail gun, mines, flares, the three phases, its end | **yes** |
| 5 | Its weight to 3: facts, sounds, comms, fight tests, the difficulty model. **In the same PR, the Nightjar's milestone** (§9), with `docs/how-to-play.md` and a check of how soon a player can get it | no |

**The owner should fly PR 2 before the rest is built**: if being chased and turning the tables is not fun in plain sight, no veil will save it. Then PR 3, for the dark: too hard to find, or still too easy?
For the release that carries it: a **minor** version. Its `world.js` PRs and the other bosses' go one at a time.
