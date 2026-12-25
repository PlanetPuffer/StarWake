# The Ghost: a dogfight with a ship that goes dark

Designed 2026-12-24 as a stealth warship, and made a dogfighter on 2026-12-25: this page is the whole of the design as it now stands.
Design only: nothing in the game changes in this PR. Its twin is `2026-12-24-arsenal-boss-design.md`, which also settles how often every
boss comes up (its §10). Builds on `2026-12-21-boss-presence-design.md`, `2026-12-08-boss-offence-design.md`,
`2026-12-22-honest-targeting-design.md`, `2026-12-23-enemy-looks-design.md` (the ship kit), the bosses' rule for whom they attack
(`src/sim/bossquarry.js`, on its own branch as this is written) and the way named pilots dodge (`src/sim/wing.js`).
Pictures and film: `docs/mockups/ghost-dogfight/`; the first shapes: `docs/mockups/arsenal-ghost/`.

Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway build of the whole fight in the real sim, not kept; what it left out is in §10. Damage and hull are at sector 1 and grow with
the sector, as every boss's do.

# Decided

**2026-12-24, the ship**

- *(Owner)* Offered "a stealth warship. It fades out, moves and strikes from a new angle. You follow its engine trail and hit it hard when
  it appears": **"I like the Arsenal and the Ghost."** Then **shape B**, three slim hulls joined by swept decks, and six seconds of dark at
  the longest: **"I've agreed with all the rest of your designs"**.
- *(Owner)* **"Make the trail dimmer for the ghost."** The three lines are half as bright and fade in 4 s, not 7. Only the bright ends at
  the engines keep enough light to be followed under the dimmest star.
- *(Owner)* "The attacks it has seems rather weak, anything we can do to cover for it?", and of four additions: **"Ghost: 4 torpedoes. 12
  shells good. No sweeping beams we've seen too many of that. And deck turrets yes."** Nothing fires from the dark, and every attack has its warning.

**2026-12-24, the fight becomes a dogfight**

- *(Owner)* Offered the Gunship, "a fighter the size of a boss that flies like you do. It boosts, rolls, dodges, gets on your tail and drops
  flares", he asked: **"Can we respec the Ghost to be like that the gunship in terms of the kind of fight? This would be a better idea right?
  A ship that we can have dogfight and goes invisible. Is the size okay for this?"** So one boss has the Gunship's fight and its own veil.
  **There is no separate Gunship.** The size was not right: 225 long is something to circle. It is now **90** (§1).
- *(Owner)* "We probably need to update the design too now." The look is drawn again, twice, for him to choose (§2).
- *(Owner)* "we don't need to abuse and have every new enemy have the turret lol. I do like the design." **The two deck turrets he agreed to
  are gone. A small gun let into its tail, and mines in its wake, take their place** (§5): what makes it unwise to sit behind it.
- *(Owner)* **"Let's make the being chased part like 10-15%. We don't really have a way to get rid of being chased in the game mechanics."**
  So a chase ends by itself, and three things every ship can already do end it sooner (§4).
- *(Owner)* **"can we ensure that we aren't throwing texts in the middle of the screen that often? It should fall in the comms if it's not super
  deadly I.e the missiles coming warning"**. In the fight the Ghost puts nothing in the middle of the screen but the missile warning (§7).

**What the change replaced**

| Before | Now |
|---|---|
| 225 long, 60 a second, passes you side-on | 90 long, flies as a pilot does |
| Twelve shells from its whole flank | The same twelve, with the same one gap, in a burst from its nose as it drops out of the dark |
| Two ports of three guns in the flanks | Nose guns, where it points |
| A spine gun with a violet aiming line | Gone. Nothing of its needs you to stand off a line |
| Two deck turrets | A tail gun and wake mines |
| Hull armoured until the masts are broken | No armour: shots at the hull always count in full |
| Phase 3 comes straight at you, all guns | Phase 3 has no rest: it hunts, strikes and hunts again |

**For the owner**

1. **Which of the two new looks, A or B?** `two-looks.jpg` (not the A and B of the first round; both of these come from the shape you chose then). *My pick: B.* Its side hulls reach ahead of the decks like claws and the wings droop: from the
   front, which is how you meet it, nothing else in the game looks like it. A keeps more of the shape you chose and is the calmer ship.
2. **Is it fun to be chased by?** The numbers say how often and how it ends. `ghost-dogfight.mp4` shows it, 16 s of one flight. Only flying it says whether it is a good time: that is PR 2.

# 1. What it is

| | |
|---|---|
| Size | **90 long, 58 wide, 19 tall** (B; A is 49 by 13). About sixteen of your ship. The Dreadnought is nearly five times as long |
| Shape | Three slim hulls on swept decks, one gap each side of the nose you can see sky through. Low canopy, no bridge, no turrets, nothing standing up |
| Who flies it | Rogues, in one paint everywhere: slate, in plates of slightly different greys. No flag, no name |
| Lights | Engines, gun mouths as they warm, two small lamps. Nothing else |
| First sector | 5, at the usual odds of a boss |

**Why 90.** Four sizes were flown in the same fight by the same scripted hands:

| Long | Angle it fills at 400 off | Short gun lands, average and good hands | It is |
|---|---|---|---|
| 60 | 9° | 40%, 36% | a big raider, not a boss; hard for a short gun |
| 75 | 11° | 49%, 52% | hittable, still small for a boss |
| **90** | **13°** | **51%, 54%** | big enough for every gun, small enough to turn with you |
| 110 | 16° | 65%, 57% | easier still, and too much ship to turn with you |

**Dark, but never lost** *(Ruling)*: the light rule stays, half of its pixels over lightness 35 (of 100) under two of the game's skies and over
27 under the dimmest star. The first shape met it; the new one has the same paint and is measured in PR 1.

# 2. The look

`two-looks.jpg` has both, from the front quarter, behind and in a hard turn, beside your ship; `size.jpg` has B over the Dreadnought, beside
a gunboat and your ship, and on your tail.

Drawn as a fighter: a low canopy where the bridge was, the three guns in the nose, the decks as its wings. **It moves as it flies**, and
that is how you read it:

| Part | Moves when |
|---|---|
| Side hulls | they swing out and tilt into a turn, and draw in for a boost |
| Flaps along the decks, fins, and B's small foreplanes | it pitches and rolls |
| Three engine nozzles | they turn the way it is going round, and open for a boost |
| Brake plates on its back | it cuts its speed, just before it lets you go past |
| Panels level with the hull | veil masts, torpedoes and flares come from behind them; the tail gun's slides back |

About 4,170 triangles (A 4,000), where the old shape had 5,500; still one draw, its pieces turned in the shader as the Arsenal's fittings are.

# 3. The fight

You chase it, it chases you, and every quarter of a minute or so it goes dark. **Whose turn it is, is always plain**: it is ahead of you with
its engines showing, or behind you with a mark at the edge of the screen. **Soft**, below, means heavy fire wears it down nearly twice as fast.

| Moment | How long | What it does | What you do |
|---|---|---|---|
| **Hunt** | up to 9 s | Turns in on you, nose guns, boosts to close, passes close by | Meet it, jink off the lit guns, shoot as it passes |
| **On your tail** | 4 s at most | §4 | Turn hard, slow down, or boost and turn |
| **Overshoot** | about 1 s | Slides past you in plain sight, engines to you | It is **soft** for 2.5 s: this is your shot |
| **Run** | about 4 s | Weaves away ahead at 50; you cruise at 60 | Close and shoot, but not from dead behind: the tail gun |
| **Fade** | 1 s | Masts up, veil runs down it, four torpedoes | Break a mast; deal with the torpedoes |
| **Dark** | 6 s at most (5, then 3) | Curves round behind or beside you | Follow the three lines, and hit it |
| **Strike** | 1.2 s of warning | Nose glows, veil draws off, twelve shells | Get into the gap or off its nose; it is soft for 3.2 s |

It is soft after every overshoot, strike and close pass, and when you force it out of the dark (§6). **It flies on the rules you do**: one tank of
boost pays for its bursts of speed, its hard turns on turned nozzles and its sideslips, so a pilot who makes it spend has a slower Ghost.
It slips aside when it sees your shots coming, but not in a burst, not for 3 s after a heavy hit, and never twice in a hurry: slow guns land (§9).

**Three phases, each flown differently:**

| Hull left | It flies | New |
|---|---|---|
| **1. Hunting**, 100 to 60% | the whole round above, unhurried | |
| **2. Mined wake**, 60 to 30% | it brakes in front of you to make **you** go past | mines behind it as it runs, and in the dark |
| **3. No rest**, under 30% | it never runs: from a strike or an overshoot it comes straight back in, and turns harder | dark for 3 s at most, two bursts of twelve a strike, 0.9 s apart |

It fades as each phase ends while a mast stands, so the few seconds in which any boss's hull is sealed there are a chase. The bar says `MINED WAKE` and `VEIL FAILING`.

# 4. On your tail

*(Owner)* "We don't really have a way to get rid of being chased in the game mechanics." So the chase itself is built to be got rid of. It needs no new button and nothing to hide behind.

**What it does.** It slides in about 85 behind and a little above, holds there on its boost, warms its nose guns for 0.8 s and fires 12 to 14 shots.
Its guns follow you at a limited rate, so they mostly miss a ship that is turning hard.

**How it ends.** After 4 s, or sooner: its boost runs out faster the harder you turn and when you boost, and while it chases it cannot fly slower than 64, so fly under 46 for 0.7 s and it runs on past. Whatever ends it, it goes
**past you, close by, in plain sight, and soft for 2.5 s**. Being chased is the way to a good shot. In phases 1 and 2 it then runs ahead of you. It does not sit on your tail again
for 6 s, or a little less if the phase ended in the middle of a chase (measured: 4.7 s at the least, usually 12).

**Each answer, measured**: 16 chases each at sector 8, starting 110 behind you, with you doing only this:

| You | The chase lasts | You lose | Then it is in your sights, soft, for |
|---|---|---|---|
| **Do nothing** | 4.0 s | 132 | 2.5 s |
| Weave gently | 2.1 s | 47 | 2.2 s |
| **Turn hard, to face it** | 1.2 s | 0 | 1.4 s |
| Turn hard, round and round | 2.1 s | 35 | 2.2 s |
| **Cut the throttle** | 1.1 s | 0 | 2.4 s |
| Brake | 0.9 s | 0 | 2.4 s |
| **Boost, straight** | 1.9 s | 30 | 1.4 s |
| Boost and turn | 1.6 s | 0 | 1.4 s |
| Cut the throttle and turn | 1.0 s | 0 | 1.0 s |

All three answers work, none is the only one, and even doing nothing is survived and pays with a shot. Slowing is the quickest and opens the
best shot, but leaves you slow for whatever comes next; boosting keeps you moving and gives a shorter one.

**How much of the fight it is.** Chased means it is behind you, within 450, with its nose on you.

| | Before the owner's answer | Now |
|---|---|---|
| Average hands, over five weapons | 1 to 7% | **14%** (10 to 19% by weapon) |
| Good hands, over five weapons | 1 to 7% | **14%** (10 to 22%) |
| A pilot who never turns to fight | 23% | 32% |
| Chases a minute | not kept | 2 to 5 |

A pilot with nothing but missiles is chased most (19 and 22%), having no reason to point at it; with a gun it is 10 to 19%.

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
| **Mines in its wake**, from phase 2 | one every 0.9 s of a run or the dark, 7 at once | 18 a blast | red lamps in a row | fly beside its trail; shoot them |
| **Flares** | four, at most every 9 s | none | | save the second missile, or fire when they are spent |

- **How fast**: nose shots 330, shells 230, torpedoes 88, tail shots 300. A mine lasts 14 s, a torpedo 9.
- **Nothing fires from the dark.** Only what it dropped before can hurt you there.
- **It drops out behind or beside you**, 11 to 40° off dead astern, on the other side each time. It aims to be 270 off; if you followed its trail in, it
  comes out nearer. Measured: 78 to 290, about 100 in the middle, and its shells left from 80 or more.
- **It never rams.** On a way that would bring it within 80 of you it slides aside. Measured: no touch in 24 flights of 90 s; past you
  it left 18 or more between the hulls, usually about 35.
- **No spot is safe and none is needed.** Far away, it comes to you or goes for a squadmate (§8).

# 6. The dark, and its parts

The rule *(Ruling)*: **there is always something to shoot and somewhere to be; the dark is never longer than 6 s at a stretch nor two-fifths of the fight.**
Measured: 6.0, 5.0 and 2.0 s at the longest by phase, 20 to 26% of a fight on average, 32% in the darkest one.

- **The trail is the promise.** Three thin ember lines from its three engines, bright at the engines, gone in 4 s. It never stops and never lies.
- **Shots work in the dark**, at six-tenths of their damage, and spark where they land. **Hit it for 8% of its hull in one dark and you force it out**:
  it appears stunned for 2 s, guns shut, soft for 4. What your shots would do to a bare hull is counted, so this works at a phase mark too.
- **An EMP** breaks the veil at once. **Within 90** its outline brightens, so nobody flies into it blind.
- Not shooting in the dark is slower, not hopeless: 32 to 54 s with the upgraded loadouts, 119 s with a stock ship.

**Its parts.** Shoot any, in any order, or none:

| Part | How many | Hull each | What changes when it goes |
|---|---|---|---|
| Engine | 3 | 60 | It loses 13% of its speed, boost and turn, and one line of its trail. With none left it has no hard turns |
| Nose guns | 1 | 130 | Every other shot, and every other place in its wall of shells, is missing: wide gaps |
| Tail gun | 1 | 80 | Nothing fires behind it |
| Veil mast | 4 | 110, only while up: from the fade until 3 s after a strike | One second less of every dark, down to 1.6 s |

Each also tears 2.5% off the hull. Broken parts stay broken and burning.

**All four masts gone, it can never go dark again.** Each time it would have faded it turns in on you in plain sight instead, with the same 1.2 s of warning and the same shells.
That also ends its torpedoes, and in phase 3 its mines. It is your reward for the masts.

**Every order wins.** Sector 8, going for one kind first: upgraded 31 to 55 s; a stock ship 148 s engines first, 108 masts, 138 nose, 132 tail gun
(one try each).

**Its end**: the veil stutters on and off twice; one side hull tears loose; the engines burn out one line at a time; it breaks across the canopy and goes
dark, this time with no trail. About 4 s, to be seen only: the sector clears at once, as today.

# 7. Being told, targeting, sound

**Nothing in the middle of the screen during the fight**, but the game's own `MISSILE` while a torpedo is coming at you. Every boss's name card as it arrives stays.

| | Told by |
|---|---|
| It fades | its latches, the veil, and the first time the comms: "It's gone dark. Follow the trail." |
| It is about to strike | the hum, the glow, the edge arrow, and the comms: "High left!" |
| It is on your tail | §4 |
| Its tail gun | the panel; the first time, the comms: "Tail gun. Get off its six." |
| It goes for a squadmate | the comms, with their callsign: "It's on Tallow." |

| | Seen | Fading, 1 s | Dark | Striking |
|---|---|---|---|---|
| Bracket | as any boss | masts too | **none on it**, or on anything it dropped | back at once, on what you point at |
| Missiles you have in the air | home | home | lose it and fly straight on | a new lock may start |
| Shots by eye | hit | hit | hit | hit |
| Turrets, drones and wingmen | fire on it | fire on it | hold their fire | fire on it |
| Radar | its mark | its mark | the trail, three fading lines | its mark |
| Its bar | whole | whole | stays, name dimmed | whole |

| Moment | Sound |
|---|---|
| It fades | Four latches, a rising electric breath, its engines drop to a hush |
| Dark | The hush, placed where it is: a low double thrum you can follow by ear. The music thins |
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
- That rule's own page lists the Ghost with deck turrets and a spine gun, and has the side it strikes from always chosen by you. **This page replaces that row.**

Measured with three wingmen at sector 8, four tries each, up to 240 s: a pilot who stays far off left it 83% of its hull; one who hangs back, 85%; one who
flies with the squadron but never shoots it, 74%, losing 515 a minute. None of them won here; in other builds of the same fight
the last kind won about one time in four, after nearly four minutes. Average hands won every time, in 70 s, and good hands in 59.

# 9. Pay, length, difficulty, cost

**Pay**: weight **9/14** on the ladder, between the Maelstrom and the Ovarch. Sector 8: 829 credits.

**Length** in seconds, the ten fully upgraded loadouts three tries each, the band being 30 to 60, by the game's own timing pilot, who aims in the
dark 12 wide and a quarter second late. For the build: hull 1,420, shield 220, `knee` 0.0109, `free` 0.01, both 1.8 times while soft.

| Sector | Ten upgraded loadouts | A stock ship (limit 150) |
|---|---|---|
| 5, where it is first met | 32 to 46 | 95 |
| 8 | 31 to 45 | 97 |
| 12 | 33 to 48 | 114 |

31 is near the floor (the Ricochet gun). The game's own test would look at sectors 8 and 12, so the Ghost's own test adds sector 5. **Fights with it vary**: small changes to how it
flies moved single loadouts by 5 to 10 s either way, so the build measures again after every change to its flying, and not only its hull.

**How hard**, a minute at sector 8, hull and shield together, by phase:

| Pilot | Ghost | Others |
|---|---|---|
| Circles, never dodges | 694, 860, 1,075 | today's Carrier 304 to 603, Prism 431 to 763, Maelstrom 313 to 478 |
| The timing pilot, never dodges | 531 | Prism 1,120, Maelstrom 2,830, others 330 to 1,125 |
| A good pilot who dodges | 28, 93, 86 (mean 69, no hull lost) | Prism 44, Maelstrom 42, today's Carrier 97, the rest 6 and up |

At sectors 5 and 12 the circling pilot loses 624 to 966 and 775 to 1,200, the good one 25 to 83 and 31 to 103. **It punishes flying straight and lets a good pilot
off**, which is what a dogfight should do. The good pilot's figures move a lot with small changes (other builds of the same fight gave averages from 22 to 119). The build holds the average under the Carrier's 97.

**Every kind of gun gets its chance**, sector 8, shots that land:

| Hands | Fast (Pulse) | Slow (Mass driver) | Short (Scatter) | Steady beam | Seeker |
|---|---|---|---|---|---|
| Average | 48% | 74% | 51% | 70% | 62% |
| Good | 59% | 82% | 55% | 78% | 65% |

It is in your sights 15 to 27% of the time and within 150 of you 63 to 82%.

**The difficulty model** (for the build): `bossSoak` counts hull, shield and parts already. New terms: the share of the fight it is dark (damage at six-tenths), and `knee` and `free` 1.8 times
while soft.

**Frame cost**: the old shape took 7.9 ms at 1728 by 1000 and ratio 2 on High (budget 12), the same as the Dreadnought of that day. The new one has fewer triangles and the same draws: one for the hull, one more
for depth while veiled, one for the three lines. Not measured again; PR 1 does. **No screen effect** *(Ruling)*: the veil is plates thinning out.

# 10. Measured, and guessed

**Measured**: everything given above as a number in seconds, hull or per cent, in a build that flew the whole fight: the chase and its answers, passes, slips, fades, the dark and forcing it out of it, masts, nose guns, shells,
torpedoes, tail gun, mines, flares, parts, phases and the squadron's rule.

**Guessed**: that a person reads the trail a quarter of a second late and 12 wide (30 wide, at sector 8, made no real difference: 33 to 50 s, and 93 s stock); that average hands take half a second to answer
something behind them; that being chased for 14% of it is fun; that the gap among the shells can be read from 80 to 150 off.

**Not flown**: sounds, comms and marks, an EMP, the outline within 90, the radar's trail, what the bodies of a crowded sector do to its turns, its end. **No person has played it.**

# 11. Tests

- `bosstime`: in its table at 8 and 12; its own test adds sector 5, and each kind of part first with a stock ship, which must win.
- **The chase**: never over 4 s; never two within 4.5 s; every one ends with it in front of you and soft; each row of §4's table within a quarter of its figure; a hard turn, a cut throttle and a boost each end it sooner than doing nothing.
- **The share**: chased 10 to 15% of the fight, as the mean of five weapons and six seeds, for average hands and for good.
- **It never rams**: over six seeds its hull never touches a ship that flies straight, or one that fights.
- **The dark**: over six seeds, never over 6, 5 and 3 s by phase, never over 40% of a fight; every second of it a shot at the head of the trail lands; the trail's bright ends stay within 10 of the engines.
- No gun of its fires while it is dark, fading, or in the first 1.2 s of a strike. Every burst follows its glow.
- Twelve shells and one gap: a ship in the gap is not touched.
- Masts: each takes a second off, four end it. 8% in one dark forces it out, sealed or not.
- Chased, struck at or faded from, `messages.js` puts nothing in the centre; the edge arrow blinks while it is on **your** tail, and not while it is on a squadmate's.
- `ghostfight`: every phase in the fight bands: the circling pilot loses 60 or more hull in each, the good one 15 at most (hull alone, as every boss's test counts it; measured, 351 to 639 and none). With a squadron, a pilot who stays far off never wins.
- With no wing the squadron's rule draws nothing.
- The look: `npm run gpuframe` with it seen, veiled and turning, under 12 ms; its lightness against §1.

# 12. Build, in small PRs

The ship kit for bosses and the boss weights are on main already. The squadron's rule must be before PR 2. Until PR 5 its weight is 0: never drawn, met from the debug keys.

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | The hull the owner picks, its moving pieces, the veil and the trail, with its name and pay | no |
| 2 | **The dogfight**: hunt, pass, chase, overshoot, run, slips; nose guns; engines and nose as parts; how you are told | **yes**, a few lines; the rules in `src/sim/ghost.js` |
| 3 | The veil: fade, dark, strike, twelve shells, torpedoes, masts, forcing it out, targeting, radar | **yes** |
| 4 | Tail gun, mines, flares, the three phases, its end | **yes** |
| 5 | Its weight to 3: facts, sounds, comms, fight tests, the difficulty model | no |

**The owner should fly PR 2 before the rest is built**: if being chased and turning the tables is not fun in plain sight, no veil will save it. Then PR 3, for the trail.
For the release that carries it: a **minor** version. Its `world.js` PRs and the other bosses' go one at a time.
