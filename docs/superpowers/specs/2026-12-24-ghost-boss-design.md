# The Ghost: a dogfight with a ship that goes dark

Designed 2026-12-24 as a stealth warship, made a dogfighter on 2026-12-25 and, later that day, slimmer and far harder to follow in the dark; then a little smaller and thicker, its size now.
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
  **There is no separate Gunship.** The size was not right: 225 long is something to circle. It became 90, then 62, then **54** (below, and §1).
- *(Owner)* "We probably need to update the design too now." The look was drawn again, twice, for him to choose.
- *(Owner)* "we don't need to abuse and have every new enemy have the turret lol. I do like the design." **The two deck turrets he agreed to
  are gone. A small gun let into its tail, and mines in its wake, take their place** (§5): what makes it unwise to sit behind it.
- *(Owner)* **"Let's make the being chased part like 10-15%. We don't really have a way to get rid of being chased in the game mechanics."**
  So a chase ends by itself, and three things every ship can already do end it sooner (§4).
- *(Owner)* **"can we ensure that we aren't throwing texts in the middle of the screen that often? It should fall in the comms if it's not super
  deadly I.e the missiles coming warning"**. In the fight the Ghost puts nothing in the middle of the screen but the missile warning (§7).

**2026-12-25, slimmer, and lost in the dark**

- *(Owner)* **"I agree with you on the Ghosts second design B. It is still too big and bulky. And even tho it's invisible it's still super easy to track."**
  So B it is, and the other look is dropped. It became 62 long, not 90, and thinner all through (54 since: the next round). In the dark its engines run cold and
  **leave no line at all**: a faint short wisp when it kicks itself round is all there is to see (§6).
- *(Owner)* **"Make sure that nightjar (the one that automatically goes invisible) is unlocked after beating shadow (once that's in the game)"**,
  the shadow being the Ghost. The Nightjar waits for this boss, not the Dreadnought (§9).

**2026-12-25, the size settled**

- *(Owner)* **"For the Ghost, make it slightly smaller once more, but slightly thicker than before. Everything else is good."** It is **54 long, not 62**, and about
  half as deep again in its hulls (§1). The look, the fight, the veil and the Nightjar stand as they were.

**What the changes replaced**

| Before | Now |
|---|---|
| 225 long, 60 a second, passes you side-on | 54 long, flies as a pilot does |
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

**Is it fun to be chased by, and to hunt in the dark?** `ghost-dogfight.mp4` shows both, 56 s of one flight with the ship 62 long; `ghost-54.mp4` is 18 s of a new flight, as it is now. Only flying it says whether it is a good time: that is PR 2, and PR 3 for the dark.

# 1. What it is

| | |
|---|---|
| Size | **54 long, 27 wide, 11 tall** (it was 62, 31, 9). Nine or ten of your ship. The Dreadnought is nearly eight times as long |
| Thickness | Middle hull 5.5 deep (it was 3.6), side hulls 4.0 (2.6), engine mouths 2.6 (1.6 and 1.8), wing roots 2.4 (1.0) |
| Shape | Three slim, solid hulls on drooping wings, the side hulls reaching far forward, sky between them. From dead ahead, narrow, with some body to it. Low canopy, no bridge, no turrets |
| Who flies it | Rogues, in one paint everywhere: slate, in plates of slightly different greys. No flag, no name |
| Lights | Engines and gun mouths as they warm. Nothing else: the hull the owner chose has no lamps |
| First sector | 5, at the usual odds of a boss |

**What the smaller size costs.** The short gun (Scatter) is the one to watch: flown the first way, only 40% of its shots landed on a ship 60 long.
That was won back in how it flies, not in size: it weaves less and runs slower ahead of you (40, not 50), aims to pass 60 off you and not 80, takes your tail as soon as it
finds itself behind you, and its hit boxes stand half a unit outside its hull. **Going from 62 to 54 needed no change to how it flies**, only its parts kept as easy to hit as they were (§6): the thicker hulls give back what the length takes.

| Shots that land while you can see it, average and good hands | 90 long | 62 long | **54 long and thicker, now** |
|---|---|---|---|
| Fast (Pulse) | 70%, 63% | 71%, 76% | **77%, 78%** |
| Slow (Mass driver) | 60%, 76% | 86%, 91% | **91%, 89%** |
| **Short (Scatter)** | 53%, 46% | 57%, 57% | **60%, 63%** |
| Steady beam | 69%, 81% | 79%, 80% | **82%, 87%** |

A few points either way are chance: what to read is that nothing was lost. **The cost is in the dark**, which is what the owner asked for: over the whole fight an average pilot's short gun lands 42% where it landed 51% at 90 long (§9).

**Its paint is dark, but you can always see it when it is not veiled** *(Ruling)*: the light rule stays, half of its pixels over lightness 35 (of 100) under two of the game's skies and over
27 under the dimmest star. Measured at this size, with the 0.6 of its own light the design gives its paint: 37, 37 and 29. Built with a common ship's lesser glow it reads 24, 25 and 12, too dark: PR 1 keeps the 0.6.

# 2. The look

`before-and-now.jpg` has the ship 62 long beside this one at the same scale, with your ship between them: from the side, the front, behind and in a hard turn, in its slate and in the Hegemony's
paint, which only shows that the shape carries a navy's colours: it flies in slate. `size.jpg` has it over the Dreadnought, beside a gunboat and your ship, and on your tail.

What made B stays: side hulls that reach ahead like claws, wings that droop, three engines. The hulls taper to points as before, but have a body behind them: solid from the side, quick from everywhere.
Its model passes the game's drawing check (`node tests/tools/modelcheck.mjs --from docs/mockups/ghost-dogfight/design.js`): nothing loose, nothing cut through, over its whole travel.

Drawn as a fighter: a low canopy where the bridge was, the three guns in the nose, its wings slim but solid. **It moves as it flies**, and
that is how you read it:

| Part | Moves when |
|---|---|
| Side hulls | they swing out and tilt into a turn, and draw in for a boost |
| Flaps along the wings, fins and the small foreplanes | it pitches and rolls |
| Three engine nozzles | they turn the way it is going round, and open for a boost |
| Brake plates on its back | it cuts its speed, just before it lets you go past |
| Panels level with the hull | veil masts, torpedoes and flares come from behind them; the tail gun's slides back |

About 4,330 triangles; still one draw, its pieces turned in the shader as the Arsenal's fittings are.

# 3. The fight

You chase it, it chases you, and every quarter of a minute or so it goes dark. **Whose turn it is, is always plain**: it is ahead of you with
its engines showing, or behind you with a mark at the edge of the screen. **Soft**, below, means heavy fire wears it down half as fast again.

| Moment | How long | What it does | What you do |
|---|---|---|---|
| **Hunt** | up to 8 s | Turns in on you, nose guns, boosts to close, passes close by | Meet it, jink off the lit guns, shoot as it passes |
| **On your tail** | 4 s at most | §4 | Turn hard, slow down, or boost and turn |
| **Overshoot** | about 1 s | Slides past you in plain sight, engines to you | It is **soft** for 2.5 s: this is your shot |
| **Run** | about 4 s | Slips away ahead at 40; you cruise at 60 | Close and shoot, but not from dead behind: the tail gun |
| **Fade** | 1 s | Masts up, veil runs down it, four torpedoes | Break a mast; deal with the torpedoes |
| **Dark** | 6 s at most (5, then 3) | Coasts cold, kicking itself round behind or beside you | Search, shoot where you think it is, deal with what it left |
| **Strike** | 1.8 s of warning (1.2 s when it comes alone) | It comes as three (§13): noses glow, veils draw off, twelve shells each, two rounds of which are nothing | Tap each; get into the gap or off its nose; it is soft for 3.2 s |
| **Three jumps**, from phase 2 | about 7 s | §13 | Turn to each light; the last is your shot |

It is soft after every overshoot, strike and close pass, and when you force it out of the dark (§6). **It flies on the rules you do**: one tank of
boost pays for its bursts of speed, its hard turns on turned nozzles and its sideslips, so a pilot who makes it spend has a slower Ghost.
It slips aside when it sees your shots coming, but not in a burst, not for 3 s after a heavy hit, and never twice in a hurry: slow guns land (§9).

**Three phases, each flown differently:**

| Hull left | It flies | New |
|---|---|---|
| **1. Hunting**, 100 to 60% | the whole round above, unhurried | |
| **2. Mined wake**, 60 to 30% | it brakes in front of you to make **you** go past | begins with three jumps running (§13), and more every 12 s or less; mines behind it as it runs, and in the dark |
| **3. No rest**, under 30% | it runs only just after it has gone past you, and from a strike comes straight back in, turning harder | dark for 3 s at most, two bursts of twelve a strike, 0.9 s apart |

As its first phase ends it jumps three times, then fades; as its second ends it fades at once, while a mast stands: so the few seconds in which any boss's hull is sealed there are a chase. The bar says `MINED WAKE` and `VEIL FAILING`.

# 4. On your tail

*(Owner)* "We don't really have a way to get rid of being chased in the game mechanics." So the chase itself is built to be got rid of. It needs no new button and nothing to hide behind.

**What it does.** It slides in about 85 behind and a little above, holds there on its boost, warms its nose guns for 0.8 s and fires 12 to 14 shots.
Its guns follow you at a limited rate, so they mostly miss a ship that is turning hard.

**How it ends.** After 4 s, or sooner: its boost runs out faster the harder you turn and when you boost, and while it chases it cannot fly slower than 64, so fly under 46 for 0.7 s and it runs on past. Whatever ends it, it goes
**past you, close by, in plain sight, and soft for 2.5 s**. Being chased is the way to a good shot. It then runs ahead of you for about 4 s. It does not sit on your tail again
for about 6 s, or a little less if the phase ended in the middle of a chase (measured: 5 s at the least, usually 10).

**Each answer, measured**: 16 chases each at sector 8, starting 110 behind you, with you doing only this:

| You | The chase lasts | You lose | Then it is in your sights, soft, for |
|---|---|---|---|
| **Do nothing** | 4.0 s | 99 | 2.7 s |
| Weave gently | 2.6 s | 17 | 1.6 s |
| **Turn hard, to face it** | 1.2 s | 0 | 1.3 s |
| Turn hard, round and round | 2.6 s | 57 | 1.5 s |
| **Cut the throttle** | 1.1 s | 0 | 2.6 s |
| Brake | 0.9 s | 0 | 2.6 s |
| **Boost, straight** | 2.2 s | 53 | 1.3 s |
| Boost and turn | 1.9 s | 0 | 1.7 s |
| Cut the throttle and turn | 1.0 s | 0 | 1.3 s |

All three answers work, none is the only one, and even doing nothing is survived and pays with a shot. Slowing is the quickest and opens the
best shot, but leaves you slow for whatever comes next; boosting keeps you moving and gives a shorter one.

**How much of the fight it is.** Chased means it is behind you, within 450, with its nose on you.

| | Before the owner's answer | Now |
|---|---|---|
| Average hands, over five weapons | 1 to 7% | **12%** (10 to 17% by weapon) |
| Good hands, over five weapons | 1 to 7% | **11%** (8 to 18%) |
| A pilot who never turns to fight | 23% | 30% |
| Chases a minute | not kept | 3 to 5 |

(As built in PR 3, with the dark in it, sixteen flights of 90 s a weapon. The high one is the seeker's, in both hands. In the prototype average hands sat at the low edge, 10%: it now turns faster while it chases, so its nose stays on you.)

**How you know**, without a word in the middle of the screen: the arrow at the screen's edge that every enemy has, which for the Ghost **blinks** while it is on your tail, as
a missile's does (new: today a boss's arrow is red and still); its engine note behind you, and a rising tone as the guns warm; the light of its nose guns on your own hull; and the comms, "On your six!",
the first time and then no oftener than every 20 s.

# 5. Every attack

| Attack | How often | Damage | You see it coming by | The answer, with any ship |
|---|---|---|---|---|
| **Nose guns**, 12 shots (14 from phase 2) in 1.1 s | every 3 s (then 2) when it points at you within 420; and after each jump (§13) | 6 a shot; **11** out of a jump, and larger | the three mouths glow for 0.8 s | change direction: they swing after you slowly |
| **Twelve shells** at a strike, a round wall 52 across with thirteen places and one empty | each time it comes out of the dark; twice in phase 3 | 15 a shell; the false ghosts' (§13) none | 1.8 s of glow and hum, 1.2 s when it is alone; the comms call the side | the gap, or off its nose. A different place is empty each time |
| **Four torpedoes** | at every fade | 24 | they drop from its belly; the game's own `MISSILE` warning | shoot them, a flare, or turn across them |
| **Tail gun**, 5 small shots | every 2.6 s (2.2, 1.8) | 5 a shot | a panel slides back and glows for 0.7 s | sit off to a side: it covers 35° round dead astern, to 330 |
| **Mines in its wake**, from phase 2 | one every 0.9 s of a run, and of phase 2's dark; 7 at once, none in phase 3's dark | 18 a blast | small red lamps. A fresh one says it was just here | fly beside them; shoot them |
| **Flares** | four, at most every 9 s | none | | save the second missile, or fire when they are spent |

- **How fast**: nose shots 330, shells 230, torpedoes 88, tail shots 300. A mine lasts 14 s, a torpedo 9.
- **Nothing fires from the dark.** Only what it dropped before can hurt you there.
- **It works round behind or beside you**, to the other side each time, and shows itself wherever it has got to: 88 to 361 off, half of them within 115. After 1.2 s of warning it is 92 or more off as it fires its shells.
- **It does not mean to ram.** On a way that would bring it within 60 of you it slides aside, 100 in the dark. Measured: four light touches in 24 flights of 90 s
  against pilots who fight it, none in the dark; 60 is what it aims for; you turn too, and it ends up passing 33 off at the nearest, half the time within about 50, centre to centre. A light touch costs what brushing any ship does.
- **No spot is safe and none is needed.** Far away, it comes to you or goes for a squadmate (§8).

# 6. The dark, and its parts

The rule *(Ruling)*: **there is always something to shoot and somewhere to be; the dark is never longer than 6 s at a stretch nor two-fifths of the fight.**
Measured: 6.0, 5.0 and 3.0 s at the longest by the phase it began in, 21 to 23% of a fight.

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
- Not shooting in the dark is slower, not hopeless: 33 to 47 s with the upgraded loadouts, 99 to 130 with a stock ship.

**How lost is lost.** Scripted pilots who know only those signs, 6 to 8 flights with each of four guns, against the same pilots when it was 90 long and left three lines. "Lost" is more than 15° wrong about where it is.

| | Before, good hands | **Now, good** | Before, average | **Now, average** |
|---|---|---|---|---|
| Loses it in the dark | 19% of the time | **69%** | 20% | **94%** |
| … after | 4.0 s | **1.7 s** | 4.4 s | **0.6 s** |
| Then has a first idea again after | 1.0 s | 0.8 s | 0.9 s | 0.4 s |
| Knows about where it is, share of the dark | 94% | **79%** | 94% | **51%** |
| Shots in the dark that land | 51% | **26%** | 48% | **12%** |
| … from 1.5 s in | 26% | **16%** | 34% | **6%** |
| Forces it out | 63% of darks | **38%** | 57% | **5%** |

So a good pilot finds it again and again, and forces it out one time in three; an average one loses it nearly every time and still lands a shot or two after losing it. One fresh pair of eyes, shown eight stills of the dark from
the longer film (62 long), was sure of none and 50 to 290 pixels off on a picture 1,280 wide; both stills in which it could be seen it found at once.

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

Its parts are hit in circles wider than they look, about as wide in the world as when it was 62 long: let to shrink with the ship, the nose and the tail gun took a stock ship 156 s. Each part also tears 2.5% off the hull. Broken parts stay broken and burning.

**All four masts gone, it can never go dark again.** Each time it would have faded it turns in on you in plain sight instead, with the same 1.2 s of warning and the same shells.
That also ends its torpedoes, and the mines it drops in phase 2's dark. It is your reward for the masts.

**Every order wins.** Sector 8, going for one kind first, six tries each: upgraded 30 to 54 s. A stock ship, which may shoot at anything in 96 to 123 s, takes longer when it insists on a part:
twelve tries each, middle first:

| A stock ship goes first for | Middle | All twelve |
|---|---|---|
| Masts | 127 s | 102 to 151 |
| Engines | 135 s | 109 to 203 |
| Tail gun | 140 s | 113 to 186 |
| Nose guns | 138 s | 94 to 187 |

The limit of 150 s, which the game's test takes from the middle try, holds, **but single stubborn fights go past it**. Every one was won.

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
| About to strike | One hum rising over 1.2 s, from its side; over 1.8 s from the middle of the three (§13) |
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

Measured with three wingmen at sector 8, four tries each, up to 240 s: a pilot who stays far off left it 82% of its hull, one who hangs back 73%, and one who flies with the squadron but never shoots
58%, losing 437 a minute. **None of them ever won** (at 62 long the last did once in four). Average hands won every time, in 72 s, and good hands in 59; alone, in 113 and 72.

# 9. Pay, length, difficulty, cost

**Pay**: weight **9/14** on the ladder, between the Maelstrom and the Ovarch. Sector 8: 829 credits.

**It unlocks the Nightjar** *(Owner)*. `SHIPS.nightjar.milestone` (`src/sim/progress.js`) goes from `'dreadnought'` to `'ghost'`: until you have beaten it the Hangar says "Down the ghost first.", and after that the ship is on sale for 2,200, as today.

- **In PR 5, together with the Ghost being drawn in runs, and never before**: until then nobody can meet it, and the ship would be locked for good.
- Whoever owns a Nightjar keeps it. Whoever has downed the Dreadnought but not bought the ship has to beat the Ghost.
- **How the win says it**: no milestone boss announces its ship today. The Hangar's card simply turns from "Down the … first." into a price and a Buy button, and the Nightjar does the same. Telling you in the comms would be a small change of its own, for all of them at once.
- **To check in PR 5: how soon a player can get it.** The Dreadnought is met from sector 1 and is half of the bosses there, about one ordinary sector in four. The Ghost is met from sector 5, about one in nine there
  and one in twelve from sector 8. So the ship comes later, and to some players much later. If that is too rare, its first sector or its weight is what to change.

**Length** in seconds, the ten fully upgraded loadouts and a stock ship, six tries each, every one of them, the band being 30 to 60 for the middle of a loadout's tries, by the game's own timing pilot, who knows in the
dark only what §6 lets a person know, cannot tell a false ghost from the real one, and never dodges. Hull 950, shield 200, `knee` 0.0068, `free` 0.0125, both 1.5 times while soft (§13; before it 1,200, 220, 0.0097, 0.01 and 1.8 times).

| Sector | Ten upgraded loadouts | The middle of them all (before §13) | A stock ship (limit 150) |
|---|---|---|---|
| 5, where it is first met | 34 to 66 | 46 (37) | 88 to 103 |
| 8 | 34 to 66 | 48 (39) | 89 to 104 |
| 12 | 37 to 67 | 49 (41) | 97 to 107 |

*(The aim for fully upgraded ships was 60 to 75 s at sector 12. The band's 60 s ceiling, `tests/bosstime.test.js`, stands in its way: the Pulse is at 58 and 59 of it, so the rest cannot be made longer by its hull alone.)*

The shortest are the Ricochet gun's and the rail's. The game's own test would look at sectors 8 and 12, so the Ghost's own test adds sector 5. **The build has it draw its own times** (when it fades, which side, how long it
coasts) from the sector's seed: without that every try of a loadout is the same fight, and one lucky length stands for all. Small changes to how it flies still move single loadouts by 5 to 10 s, so
measure again after each.

**How hard**, a minute at sector 8, hull and shield together, by phase:

| Pilot | Ghost | Others |
|---|---|---|
| Circles, never dodges | 678, 769, 1,173 before §13; 693, 1,131, 1,300 with it (`tests/ghosttime.test.js`) | today's Carrier 304 to 603, Prism 431 to 763, Maelstrom 313 to 478 |
| The timing pilot, never dodges | 472 | Prism 1,120, Maelstrom 2,830, others 330 to 1,125 |
| A good pilot who dodges | 93, 28, 47 (mean 56, no hull lost) | Prism 44, Maelstrom 42, today's Carrier 97, the rest 6 and up |

At sectors 5 and 12 the circling pilot loses 609 to 1,054 and 756 to 1,309, the good one 28 to 73 and 33 to 92. The circling pilot loses 12 to 18% more than at 62 long, though nothing in its guns changed: probably because they now sit nearer its middle, so more of a burst lands. If PR 2 finds it too harsh, take it off the damage, not the size. **It punishes flying straight and lets a good pilot
off**, which is what a dogfight should do. The good pilot's figures move a lot with small changes, and phase 2 is the gentlest for them. The build holds the average under the Carrier's 97.

**Every kind of gun gets its chance**, sector 8, shots that land over the whole fight, the dark's among them:

| Hands | Fast (Pulse) | Slow (Mass driver) | Short (Scatter) | Steady beam | Seeker |
|---|---|---|---|---|---|
| Average | 54% | 65% | 42% | 58% | 59% |
| Good | 53% | 65% | 45% | 64% | 74% |
| *At 90 long: average* | *54%* | *60%* | *51%* | *57%* | *61%* |
| *At 90 long: good* | *54%* | *75%* | *50%* | *65%* | *61%* |

It is in your sights 18 to 29% of the time and within 150 of you 69 to 86%.

**The difficulty model** (for the build): `bossSoak` counts hull, shield and parts already. New terms: the share of the fight it is dark (few shots land), and `knee` and `free` 1.5 times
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
| Hunt | flies at your speed, more when far, boosts when over 330 off; a pass starts 76 off. Behind you within 300 for 0.6, it takes your tail |
| On your tail | held by a push of 255 a second a second, braking 32, top speed 145, no slower than 64. Turns two and a half times as fast as it cruises. It starts on 80 of boost at least; nothing comes back into the tank, and it drains up to 48 a second as you turn or boost hard |
| Nose guns | fire when you are within 0.3 of its nose; a shot each 0.09; they swing after you at 0.7 a second and 0.16 off the nose at most |
| Slip aside | a push of 78 as it breaks hard that way on its boost, costs 40 and what it burns; 0.9 long, about 5 between them. None for 3 after a hit of 3.5% of its hull |
| Fades | first at about 9, then 13, 12, 8 after a strike |
| Dark | speed 100, 55 after the last kick. A kick: 0.45 long, turns its way at 3.6 a second, changes its speed by 160 a second. Every 1.7 (a fifth either way), the last 1.7 before the end. Between them its way bends at 0.6 a second. After the last it strikes as soon as it has you ahead |
| Shells | a place each 13 apart, 2.6 round, laid at where you will be, no more than 0.5 off its nose |
| Torpedoes | turn 0.7 a second |
| Tail gun | a cone of 0.62; a shot each 0.12 |
| Mines | the game's enemy mine (blast 18, wakes at 100, arms in 1) with 18 damage, a life of 14 |
| Flares | when a missile of yours is within 190, and it has not just been hit hard |
| Hit circles | nose 2.9, outer engines 5.0, middle engine 4.5, masts 2.3, tail gun 4.1 |

# 10. Measured, and guessed

**Measured**: everything given above as a number in seconds, hull or per cent, in a build that flew the whole fight: the chase and its answers, passes, slips, fades, the dark and forcing it out of it, masts, nose guns, shells,
torpedoes, tail gun, mines, flares, parts, phases and the squadron's rule. The short film's flight is this fight, at this size; the longer one's was flown at 62 long.

**Guessed**: what a person can make out in the dark, on which every number about the dark rests. The scripted good pilot sees a wisp up to 380 off a quarter of a second late and reads its way 12° wrong, sees bent stars within 120, and
turns toward the sound; the average one, 260, 0.4 s, 25°, 80, and does not hear it. Both take a wisp in only when it is in front of them. Also guessed: that average hands take half a second to answer
something behind them; that being chased for an eighth of it is fun; that the gap among the shells can be read from 90 to 150 off.

**Not flown**: sounds, comms and marks, an EMP, a scan, what the bodies of a crowded sector do to its turns, its end (in the longer film that is drawn by hand). **No person has played it.**

# 11. Tests

- `bosstime`: in its table at 8 and 12; its own test adds sector 5, and each kind of part first with a stock ship, whose middle try must be under 150 s and every try a win. All take the middle of several seeds.
- **The chase**: never over 4 s; never two within 4 s; every one ends with it in front of you and soft; each row of §4's table within a quarter of its figure; a hard turn, a cut throttle and a boost each end it sooner than doing nothing.
- **The share**: chased 10 to 15% of the fight, as the mean of five weapons and six seeds, for average hands and for good.
- **It does not ram**: over six seeds its hull never touches a ship that flies straight, and at most once in ten minutes one that fights it.
- **The dark**: over six seeds, never over 6, 5 and 3 s by the phase it began in, never over 40% of a fight; it can be hit in every second of it; no engine line is laid from half a second into the fade, no engine is lit but during a kick, each kick leaves one wisp, and no two are more than 2.5 s apart.
- **Nothing gives it away**: for every step of the dark, no target, lead, warm sight, bent shot, lock, homing missile, radar mark, edge arrow, part's mark, turret, drone or squadmate is on it (§6's table, a row each).
- No gun of its fires while it is dark, fading, or in a strike's warning (1.2 s, 1.8 as three). Every burst follows its glow.
- Twelve shells and one gap: a ship in the gap is not touched.
- Masts: each takes a second off, four end it. 8% in one dark forces it out from 2.5 s in, sealed or not.
- Chased, struck at or faded from, `messages.js` puts nothing in the centre; the edge arrow blinks while it is on **your** tail, and not while it is on a squadmate's.
- `ghostfight`: every phase in the fight bands: the circling pilot loses 60 or more hull in each, the good one 15 at most (hull alone, as every boss's test counts it; measured, 193 to 809 and none). With a squadron, a pilot who stays far off never wins.
- With no wing the squadron's rule draws nothing.
- The Nightjar: `tests/ships.test.js` (its row of the milestones, `dreadnought` to `ghost`), `tests/hangar.test.js` (add its card: "Down the ghost first.", then on sale), `tests/docksound.test.js` (reads the milestones, so it follows by itself), and a save that owns one, or has downed only the Dreadnought.
- The look: `npm run gpuframe` with it seen, veiled, bending stars and turning, under 12 ms; its lightness against §1.

# 12. Build, in small PRs

The ship kit for bosses, the boss weights and the squadron's rule are on main already. Until PR 5 its weight is 0: never drawn, met from the debug keys.

What main has gained since this was first written, and each PR should use:

- **PR 1**: `render/warship.js` stands a warship's turrets but never hands it how it is flying (`pitch`, `yaw`, `roll`, `boost`, `brake` stay at rest), so flaps, side hulls and nozzles need that passed in. It has no veil either: that is new,
  its depth pass too. Masts, doors, brake plates and the tail gun's panel are its fittings; the hulls, flaps, fins and nozzles the kit's moving parts (11 of the 28 allowed). Take shared pieces from the parts shelf (`docs/drawing.md`), and add the ship to `scripts/studio/kitmodels.js` with
  `tone: { bright: 35, dim: 27 }`: `node tests/tools/modelcheck.mjs ghost` then checks its shape and how light it reads.
- **PRs 2 and 3**: a warning at a squadmate is told with `pointsAt` (`src/sim/bossquarry.js`), as the Storm Fort's are, so yours does not end theirs.
- **PRs 2 to 5**: the first-time words go to the comms the way `STORM_FIRST` does (`src/ui/messages.js`).
- **PR 4**: a design may now say which piece each plate goes to (`pieceOf`, as the Storm Fort does), so it can part side from side as well as across. Only breaks across (`cuts`) are cut clean; put side breaks where its hulls already join.
- **PR 5**: the Storm Fort has the Ringfort's place and weight in the draw, so the odds in §9 stand. They count the Arsenal at a weight of 1; since that is 3, the Ghost is one in eleven at sector 5 and one in thirteen from sector 8.

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | The hull of `docs/mockups/ghost-dogfight`, its moving pieces, the veil, its short lines, the wisps and the bending stars, with its name and pay | no |
| 2 | **The dogfight**: hunt, pass, chase, overshoot, run, slips; nose guns; engines and nose as parts; how you are told | **yes**, a few lines; the rules in `src/sim/ghostfight.js` |
| 3 | The veil: fade, dark, strike, twelve shells, torpedoes, masts, forcing it out, and everything that would give it away put out (§6) | **yes** |
| 4 | Tail gun, mines, flares, the three phases, its end | **yes** |
| 5 | Its weight to 3: facts, sounds, comms, fight tests, the difficulty model. **In the same PR, the Nightjar's milestone** (§9), with `docs/how-to-play.md` and a check of how soon a player can get it | no |

**The owner should fly PR 2 before the rest is built**: if being chased and turning the tables is not fun in plain sight, no veil will save it. Then PR 3, for the dark: too hard to find, or still too easy?
For the release that carries it: a **minor** version. Its `world.js` PRs and the other bosses' go one at a time.

# 13. Three of it, and three jumps

*(Owner, 29 December)* "Why is storm fort, ghost, and swarm so easy? [...] Add more ways they attack." Then, of what was offered: "Yes to point 3 and 4. Triple jump happens
after stage two, more frequently when health lowers. And shoots more after the jump too." And of the false ghosts: "False ghosts shoot too - but it doesn't hurt so it confuses the player with who's the real one."
*(Not picked: a wake that cuts.)*

**False ghosts** (`src/sim/ghostfalse.js`). Out of every dark it was not forced from, it comes as **three**, in every phase. With its masts gone it strikes in plain sight, alone.

| | |
|---|---|
| How they stand | As far from its mark as the real one, 24° apart about it (all three in your view at once) on a line leaning up to 26° from level; the real one is the first, the middle or the last by its own draw. A place that is not clear (rock, a hull) is left empty |
| The sign | Three hulls draw out of their veils together, all noses alight, one rising hum from the middle of them, for **1.8 s** (1.2 s alone). The comms, never the centre: "THREE GHOSTS · TWO ARE FALSE · A HIT TEARS THEM", later "THREE GHOSTS · BEHIND LEFT" |
| What they do | All that it does, at the same moment and with the same glow, sound and shots: its wall of shells (two in phase 3), its bursts, its tail gun |
| What theirs do | **Nothing.** They fly in a pool of their own (`sim.falseShots`), which nothing in the sim meets: no hurt to you, your squadron or anyone, no hit taken, no red edge, no shield held back, no spark |
| How long | 5 s at most; sooner once it overshoots, runs, jumps, fades, is stunned or goes for another |

**Told apart by three small signs** *(Ruling)*; no aid and no mark says it:
1. **A hit.** The first shot of anything tears a false one, and an EMP both: it is pulled out thin and gone in half a second, with a sound of cloth. The real one sparks, or flares its shield, and its bar falls. One quick shot at each is the sure way, and any weapon has it.
2. **A light over the hull.** Half a second after they show, and every 1.3 s from then, a pale blue light runs over a false one from its middle to its ends. The real one stays grey, its guns and fires orange. *(First it was the stars, bent round the real one alone: in no picture could that be seen.)*
3. **The shots.** Only the real one's strike a spark off rock or ship, and only its hurt.

**Answers**: tap each with a shot in the 1.8 s and turn on the one that sparks; or look which hull stays dark as the light runs; or get off the line of all three (a wall is 52 across); or force it out of the dark, and it comes alone. The real one is soft for 3.2 s from when it shows, as ever, and **its shield is spent on them**: it has none as it shows, and none comes back while they fly nor for 5 s after. That is what finding it pays.

Beside them it does not take your tail straight out of the strike, as it does alone: they stay before you, and fire on.

**What the aids make of them** *(Ruling)*: a false one is a ship like any other to all that aims, and wears the Ghost's marks. No aid gives the answer away, and none is useless, for whatever it goes for is torn by its first hit.

| | |
|---|---|
| Target ring, lead, warm sight, bent shots | on whichever you point at. The real one's parts are not marked meanwhile, for the false ones have none; they can still be hit |
| Radar and edge arrow | three of the boss's marks, alike; the arrows of all three blink if it is on your tail |
| Missiles | lock on whichever you point at. One is spent on a false one, and tears it |
| Turrets, drones, wingmen, a swarm's paint | go for them as for any ship: they are fooled too, and clear the false ones as they are |
| Your score, kills, contracts, pay | nothing: a false one is no kill |

**Not the last boss's many**: the Starwake's 130 copies are only drawn, shots pass through them, they fire nothing, and finding the one is a chapter of its own that waits for you. These are two, are hit, fire as it fires, and are over in 5 s.

**Three jumps running** (`TRIPLE`), from its second phase to its end, by a clock of its own: it needs no steady fire on it and no boost. The first comes as that phase begins, before its dark (it waits up to 6 s for them; the hull is sealed meanwhile), and then every 12 s with 60% of its hull left down to 6 s with none, counted only while it is in plain sight. Not while its guns are at work, while it brakes, or while it is soft for more than 1.5 s yet.

| | Its sign | Where | Then |
|---|---|---|---|
| First | a light, 0.7 s | beside you, 160 to 180 off | its guns glow 0.6 s and fire 14 |
| Second | a light, 0.7 s | on your other side, 55 to 75° off your nose | the same |
| Third | a light, 0.7 s | **where you look**, whether you flew on or are turning to it: on the way from it to your nose, 45° round you from it at least, 240 to 270 off | two bursts of 14, each after 0.8 s of glow; it is **soft for 3 s**, stands where it is, with no boost, no hard turn and no slip |

**Where a pilot gets their shots in**: as it gathers, for 0.7 s each time it hangs straight and silent (hit it for 15% of its hull in one and it is stunned for 1.2 s, and the rest of the three are off; an EMP does it too); as it stands and fires for 1.5 s, slow; and above all after the third, which always comes out ahead of you, and far enough off that you have three seconds of it before you are past. **Its shield does not come back** from its first light until 5 s after it is done. **Answers**: turn to the light, not to where it was; or fly on, for its guns swing slowly; or break one.

**Every shot out of a jump is hot** (`HOT`): half as large again, 11 where the nose guns otherwise do 6. **More of them after the single jump too**: two bursts running, from 0.8 s after it lands, where it had one at 1.2 s at the soonest.

**Finding its light**: a streak lies across the light from the first, it never looks smaller than 8.5% of how far off it is, and while it gathers the Ghost's own arrow at the edge of the screen points to where it will come out, blinking, and not to where it is.

**Its hull**: 950 (was 1,200), shield 200 (220), `knee` 0.0068 (0.0097), `free` 0.0125 (0.01), 1.5 times while soft (1.8): a strong ship is worn down by it a little slower, a stock ship no slower than §9 allows.

**What changed under it as it was built** *(Rulings)*. The first build of this made average hands' fights longer and less dangerous at once: 0 to 3 wins of 6 at sector 12 in two and a half minutes, where they had 2 to 6, and half the hull lost.
Three causes, each mended where it was: its shield came back faster than they shot the hull (so it is spent on its images and its jumps); its last jump came out 90° off the nose of whoever had turned to the second (so it goes where they look);
and its false ghosts sat out of sight behind them, on their tail (so three of it stay in front).

Sector 12, 18 fights a row, two and a half minutes at most (`tests/tools/ghostjumps.mjs --hands`):

| | won, before and now | seconds, the middle | hull lost a minute |
|---|---|---|---|
| Average: Pulse, beam carbine, Mass driver, Scatter | 8, 14, 11, 18; **13, 15, 15, 18** | 150, 137, 134, 120; **137, 134, 118, 97** | 101, 76, 94, 104; **125, 118, 110, 102** |
| Good: the same | 16, 18, 16, 18; **18, 18, 18, 18** | 112, 97, 106, 91; **96, 90, 90, 69** | 48, 37, 21, 29; **30, 25, 46, 15** |

So it hurts an average pilot a fifth more, and whoever answers it is through sooner: they meet it soft, without its shield, and where they look. A fully upgraded ship met the three jumps in 40 fights of 40 and the three ghosts in 39.
**Seekers alone** win none in that time, as before: eight to twelve are fired a minute, two of them are spent on false ghosts, its flares throw off two more, and half land. No ship carries seekers alone: with the
gun every ship has fired as well, average hands win 3 of 6 and good ones 6 of 6.

# Built

**PR 1, the hull** (25 December). Tab+S brings it in; no run draws it.

- The ship is `src/gen/warships/ghost.js`: a warship design whose hull also moves by how it is flown (`flies`), with a `veil`. 4,800 triangles with its wrecks, one draw; 2 under the veil. Its drawing check is clean
  over every pose, and it reads 38, 38 and 30 against the 35 and 27 asked.
- How it flies reaches it through the same reading of a flight the player's ship uses (`flightWant`, `src/render/playership.js`).
- Its veil, short lines, wisps and bent stars are `src/render/ghostview.js` and `src/render/exhaust.js`; the stars are bent in the sky's own shader (`src/render/backdrop.js`), which costs nothing measurable. A frame with it filling
  the view is 5.2 ms on High, seen, fading or dark, against 5.5 for the empty sky.
- What burns on it is already put out in the dark, which §6 asks of PR 3.
- Its masts are the role `veilmast`: `mast` is a ground target's.
- `src/sim/ghostfight.js` only shows it for now: it wheels round you, fades, goes dark and comes back, and fires nothing. PR 2 replaces that. The view already reads its nose guns, its tail gun and the last shot that landed on it; nothing sets those before PRs 2 to 4.

**PR 2, the dogfight** (25 December). On Tab+S; no run draws it. The Encounters page has it from now on, unmet and without its name, as any you have not beaten.

- `src/sim/ghostfight.js` is the fight: hunt, pass, chase, overshoot, run, hard turns, slips, and its nose guns from the three mouths that are drawn. Its engines and its nose count as parts. Going dark still only shows the veil.
- Being chased is 12% of a fight, in average hands and in good, and every answer in §4's table works as it says.
- **Why it cost a circling pilot more at 54 long: its guns' place, and nothing else.** With the muzzles put where the 62 long ship had them, it costs exactly what that one did. Its nose shots do 6 instead of 8 for that, so the bursts
  of a circling pilot's fight cost what they cost at 62 long. The whole fight is measured again once all its weapons are in (PR 4).
- A chase takes its boost to 80 when it is lower, and turning back in at once after a pass to 35: so a pilot who makes it spend has fewer slips and hard turns of it, but never no chase. Cloaked or dead, you are let be: a cloak shakes it.
- You are told by the edge arrow, which blinks while it is behind you on your tail, and by the comms as it gets there: "ON YOUR SIX", with what to do the first time, and no oftener than every 20 s. On a wingman's tail the comms name them, your arrow is still, and your own next chase comes no later for it. That wingman shot down, it breaks off.
  The sounds come with PR 5. Its nose guns lighting your own hull is left out: their shots light the view already.

**PR 3, the dark** (25 December). On Tab+S; no run draws it.

- Fade, dark, strike, shells, torpedoes, masts and forcing it out are in `src/sim/ghostfight.js`, flown by §9's numbers. Each fade works round to the other side from the last. The dark ends as soon as, after its last kick, it has you ahead,
  so it is often under its 6, 5 and 3 s; the prototype's least of 3.2, 2.8 and 1.8 s is gone, as that rule never let it be shorter anyway. While it chases it turns two and a half times as fast as it cruises, not three: with the dark in the fight, three had it behind you 16% of the time.
- **What else gave it away, and is put out with it**: the call for a close pass, a breach's mark, the flash of its shield, the sparks of a stun, the flash as its hull seals and where that is heard from, the panels shed at a phase, the fumes of a burn, a solar flare's flames, a wingman steering round it, and a part's ring. An EMP
  that hits it in the dark breaks the veil instead of only stunning it. A pulse's dashed ring stands for a second where it was.
- **What the game's own scripted pilots know of it in the dark** is only §6's signs: `tests/eyekit.js`, which the timing, dodging and dogfighting pilots all fly by.
- Before a strike the comms say which way to look ("GHOST HIGH LEFT"), and whom it is for when that is a wingman ("GHOST ON TALLOW"). The first fade says "GONE DARK · WATCH FOR ITS WISPS", in the comms as well.
- Upgraded ships take 29 to 54 s at sectors 5, 8 and 12, a stock ship 90 to 125. A pilot who circles loses about 660, 650 and 990 a minute by phase at sector 8, one who dodges 8, 17 and 107. Tail gun, mines and flares are still to come, so all of it is measured again in PR 4.
- A strike in plain sight, with its masts gone, sends no torpedoes and shows no veil. Its last mast lost while it fades, the veil draws straight off again and it strikes.
- A blast that meets its hull and its parts at once counts once toward forcing it out. A folded mast cannot be pointed at.
- **Left as it is**: a rock it flies into in the dark still bursts, as round any boss (seen 4 times in 135 s of dark).

**PR 4, the rest of its fight and its end** (25 December). On Tab+S; no run draws it.

- Tail gun, mines, flares and the brake are in `src/sim/ghostfight.js`, by §5's and §9's numbers. **Nothing of its damage was changed**: a circling pilot loses 681, 648 and 1,014 a minute by phase at sector 8 (30 fights each), against 678, 769 and 1,173
  before the nose guns were set in PR 2, and 612 to 911 and 724 to 1,132 at sectors 5 and 12.
- The pilot who dodges loses 37, 72 and 150 a minute there (mean 86, under the Carrier's 97), 3, 6 and 16 of it hull (24 fights each); the limit of 15 is taken at the sector a boss is first met in, as for the others, where it loses 12 at most. Phase 3 is the hard one now, not the easiest. The harness's pilot moves off its six as the tail panel lights, as §5 says to.
- A pilot who chases it and never dodges loses about 450 a minute, at the easy end of the bosses: the Dreadnought takes about 350, the Ovarch 500 to 600, the Carrier 1,000. Most of it is the tail gun, for sitting right behind it.
- It brakes only from 1.2 s into a run, once it is no longer soft, with you within 45° of dead behind it and 230 off: in about three flights out of four through phase 2. Gone by, or out of its sight, it turns in at once.
- **Rulings**: a run's mines are laid only with you behind it within 380, so none are left where nobody goes. Cloaked, you get no mines and no brake. Flares are only for a missile that homes on it or a part of it, none while it fades or just after a heavy hit. An EMP silences the tail gun.
- **Length**: upgraded 30 to 53 s at sectors 5, 8 and 12, a stock ship 93 to 133; it is in `bosstime`'s table at 8 and 12, and its own test has sector 5 and each part first. Chased 12.2% of a fight in average hands and 11.7% in good (24 seeds, four guns and the seeker).
- **Every order wins**, sector 8, a stock ship, twelve tries each, by the game's own timing pilot (`first` in `tests/bosstimekit.js`): masts 133 s in the middle (95 to 166), engines 121 (95 to 138), tail gun 130 (99 to 149), nose guns 140 (108 to 172). Every one was won.
- In a squadron sector its wing alone does not beat it: left to them for four minutes it keeps 85% of its hull, and 74% with you just behind them.
- **Its end** runs 2.5 s: the veil tries twice to run down it, the engines cough three times, one side hull tears loose at 1.5 s, then a flash and the rest comes apart. A piece of a warship may go before the others now (`from`, in its `breaks`).
  Its blasts are a third to a half of the first draft's, which hid all of that behind a white screen.

**PR 5, the switch** (25 December). Runs draw it from sector 5, at a weight of 3.

- **Sounds**: ten, in `src/audio/ghost.js`; when each is heard is `src/audio/ghostear.js`'s. In the dark there are three and no more: its fade, a low hum from where it is, and a soft cough at each kick. Hum and cough are as loud wherever it is, so they
  say which way to turn and not how far it is. The music drops to under half while it hums. On your tail you hear its engines from the moment it is there, and a thin tone each time its nose guns warm.
- **The difficulty model** has its new terms: dark for 22% of its fight, when next to nothing lands (0 to 4% of its timing pilots' damage is done there), and soft for 64% of the rest. `tests/ghosttime.test.js` holds both to what those pilots, stock to full, really meet.
  By that model it lasts 83 to 92 s against a stock ship and 67 to 70 against a full one, in the middle of the bosses. No band moved.
- **The Nightjar** waits for it. Whoever has one keeps it.
- **How soon a player can get the Nightjar**: played out from the game's own draw, cards picked at random, 400 players of 20 runs each, counting a Ghost as beaten when the run got past its sector (with the Arsenal at its weight of 3; at 1 it was run 15, 4, 2 and 1).

| A player whose runs end in sector | Has met and beaten a Ghost: half of them by | Three in four by | Within five runs |
|---|---|---|---|
| 4 to 6 | run 17 | not in 20 | 17% |
| 5 to 8 | run 5 | run 8 | 59% |
| 6 to 10 | run 3 | run 5 | 80% |
| 8 to 14 | run 1 | run 2 | 98% |

  The Dreadnought was beaten by run 2 at the latest by nine in ten of all of them. The Mattock's Leviathan, met from sector 3, takes 6, 4, 4 and 2 runs for the first half. So for whoever often ends about sector 5 the Nightjar is now a long wait. *(Owner)* The Ghost stays at sector 5 all the same.

**The phase jump** (26 December). *(Owner)* "Can we also add the ghost's ability to also have the phased jump? ... Make it so that phased jump is tied into some condition or something."

- **When**: from its second phase on (60% hull), pinned: hit for 5% of its hull within 3 s, in at least three of those six half seconds, so one great blow does not do it. As for being forced out of the dark, what counts is what it is hit for, by you or a
  squadmate, a blast once. It must be hunting or running ahead of you, not soft, and have half a tank of boost. No sooner than 19 s after the last, and once at most between two darks.
- **Warning**: for 0.7 s it flies straight on, silent, two bands of its veil's light running in from nose and tail to its middle, with a rising note from where a light has opened: the place it will come out. Hit for 8% of its hull in that time (the
  dark's own share), or by an EMP, the jump is broken: 1.2 s stunned, then 1.2 s soft, and its boost is spent all the same.
- **The jump** is the player's: one rule for where a ship lands clear and one move (`landsClear` and `leap` in `src/sim/world.js`), the same flash, the same sound (and a ship that has jumped, yours too, is drawn where it lands at once, not on its way there for a frame). 200 to 300 far, at one of six places on either side of its mark's tail, 135 to 200 from where
  they will be, off your squadron if one is; whoever has come within 90 of the light pushes it out from them; nowhere clear, it does not jump. It lands facing its mark at 50 a second. For 0.25 s nothing hits it, and what homed on it has lost it.
- **After**: soft for 1.5 s, all but no boost, none coming back for 2 s, no hard turn, slip, boost, chase or fade for 5, a phase's end or not; its guns fire no sooner than 1.2 s after it lands, their usual glow first.
- **Told**: its edge arrow blinks for 2 s, and the comms say "IT JUMPED · BEHIND LEFT", no oftener than every 45 s; "JUMP BROKEN · IT IS STUNNED".
- **Kept from it**: turn hard while it chases you, and its tank is too low as it runs. Pinned with a jump to make, it slips aside no more, or it would spend the boost on that every time.
- **Rulings**: an engine gone leaves its tank smaller by the 13% it already costs, so it takes longer to have enough. The design had it lose the jump with its engines: but its pilots shoot all three off before or soon after the second
  phase begins, and then it never jumped at all. So with none left it may still jump, off a tank nearly full. A jump while it brakes is allowed.
- **Measured** (`tests/tools/ghostjumps.mjs`, with the jump and without): a stock ship meets 1.4 to 1.5 jumps a fight and keeps it from as many (too little boost); average and good hands about 1.2 and 1.2; an upgraded ship, whose fight is over some 25 s after
  the second phase begins, 0.4 to 1.2 gatherings, half of them broken by its fire. The design aimed at two to four. What holds it down is that it never jumps while it is soft, which it is for two thirds of the time it can be seen, and that in its last
  phase the next dark mostly comes first. Letting that dark wait 2 s gave a tenth more jumps, but took the pilot who dodges past the limit of 15 hull a minute, so it does not. Fights are as long as before: a stock ship 95, 104 s at sectors 5, 8 (96, 109 without).

**PR 687, three of it and three jumps** (29 December): §13, which holds its numbers and rulings. `src/sim/ghostfalse.js` is the false ghosts, `TRIPLE` and `HOT` in `src/sim/ghostfight.js` the jumps and what is fired out of them. A frame with
all three close by is 6.2 ms on High (`gpuframe`'s scene `ghosts`).
