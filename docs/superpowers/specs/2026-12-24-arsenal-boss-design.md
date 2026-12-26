# The Arsenal: a missile ship you beat by blowing up its launch doors

Designed 2026-12-24. Design only: nothing in the game changes in this PR. Its twin is `2026-12-24-ghost-boss-design.md`; how often
every boss comes up is settled here (§10) for both. Builds on `2026-12-21-boss-presence-design.md` (how long a boss lasts, how it
flies), `2026-12-08-boss-offence-design.md`, `2026-11-25-boss-pay-design.md`, `2026-12-22-honest-targeting-design.md` and
`2026-12-23-enemy-looks-design.md` (the ship kit). Pictures and film: `docs/mockups/arsenal-ghost/`.

Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway build in the real sim or renderer, not kept; what it left out is listed in §11. Damage and hull are at sector 1 and grow with the sector,
as every boss's do.

*(Owner, 2026-12-24)* Offered "a missile ship covered in launch doors. It fires huge waves of missiles, and you shoot the doors while
they're open to blow up what's inside": **"I like the Arsenal and the Ghost."**

# Decided (2026-12-24)

- **Shape A**, 30 to 60 seconds, the odd bosses a third as likely as a warship: *(Owner)* "I've agreed with all the rest of your designs".
- *(Owner)* **"Make sure it does frequent launches, ensure the turrets cover in terms of attack when the missiles are/aren't shooting."**
  - **Launches**: a wave about every **5 s**, not 7.5: the next frame starts to open as the last one shuts (6 s with two together, in phase 2).
    The reload hatch fires four every 4 s. The cap of 24 homing missiles stays.
  - **Turrets**: all four fire through the whole fight. While a wave is out they fire singly, to keep you moving; from the last missile's launch
    to the next klaxon the ones that bear fire a **heavy burst**, 2 s long, with a glow at the muzzle half a second before. So there is never a quiet
    spell, and the two never peak together. A turret gone leaves its quarter quiet, as in §3.
  - **What the build must hold**: a boost's bar no longer refills between waves, so every other wave must be beatable without one, by shooting it or by
    blowing its frame. It is flown for a stock ship with no flares, in the bands of §9; if it cannot hold, a wave carries six missiles rather than eight,
    and they stay frequent.

- *(Owner, after the first film of the whole fight)* **"Let's retweak the arsenal fight. A warship that just rotates like that is very weird man. We
  need to consider that those are missiles not rockets, and they target us. So it takes time to get of them. It needs to move like a proper
  warship."** So: it never rolls, it comes about under way to show its other side, racks on either side fire, and its missiles hunt (§2, §4, §5).

# For the owner

1. **Which shape, A or B?** *My pick: A.* One armoured hull with its doors in its sides, so it reads as a warship. B carries its
   missiles in four long pods on a frame, and looks more like a freighter.
2. **How long should the fight be?** Your rule is 30 to 60 seconds for a fully upgraded ship, and both new bosses keep it. The new
   Carrier and Dreadnought are being drawn for about 90. *My pick: keep 30 to 60 for these two, and lengthen them only if you like the
   new Carrier's 90 once you have played it.* We tried three times the hull: 51 to 77 seconds for a strong ship, but over three
   minutes for a new one.
3. **How rare should the odd bosses be** (Leviathan, Ovarch, Prism, Maelstrom)? *My pick: a third as likely as a warship each.* From
   sector 8 that makes them one boss in five together, where they are half of them today.

# 1. What it is

| | |
|---|---|
| Size | 260 long, 60 wide, 93 tall with its mast: twice today's Dreadnought (125), a little under a cruiser (320) |
| Shape *(Proposal)* | A long armoured hull with sloping sides. Three big frames of launch doors down each side, eight doors a frame, 48 in all. A blunt armoured bow with a box of rocket tubes in each cheek, a leaning bridge aft with a tripod mast, three square engines |
| On deck | Two torpedo hatches and the crane that loads them |
| Guns | Four twin turrets sunk in wells: on the bow, under the bow, under each stern quarter |
| Who flies it *(Proposal)* | Rogues: a stolen navy missile ship. One paint in every sector, grey-green with dull ochre door edges, no side's colours |
| Lightness | Half its pixels are over 32 of 100 under two of the game's skies, 25 under the dimmest star (the Ghost's spec, §1, for the rule) |
| Lights | Few. The bridge's window, the engines, and the launch cells, which glow amber only while a door is open |
| First sector | 3, at the usual odds of a boss |

It is not the Dreadnought, whose fight is guns and a beam, nor the Carrier, whose fight is its fighters: **here you shoot what it is
about to shoot you with.** It flies for nobody *(Ruling)*, as every boss does. Your
capital's fighters leave it to you, as they do every boss; your wingmen fight it beside you.

Pictures: `arsenal-a-front.jpg`, `-side`, `-behind`, the same for `arsenal-b`, and `sizes.jpg`, beside today's Dreadnought and your ship.

# 2. The fight

| Hull left | What it does | What you do |
|---|---|---|
| **1. Broadside**, 100 to 60% | One frame of doors opens at a time, fires eight missiles in a ripple and shuts | Hit the open frame. Blow it up before it fires and all eight go off inside |
| **2. Torpedoes**, 60 to 30% | Two frames fire together, one on each side: one wave straight at you, one up over the hull. The deck hatches start loosing slow, heavy torpedoes | Fly through the gap between the two waves; shoot a torpedo while it is still by the ship |
| **3. Doors jammed**, 30% to the end | Every door left jams open and keeps firing, one missile about every half second. Fired through bent doors, they turn a third slower | Nothing can shut any more, and every frame counts as full: go in and take them apart |

The bar names the change, as today: `TORPEDOES LOADED`, `DOORS JAMMED OPEN`. The comms say what to do once a fight: "Doors opening. Hit them
while they're loaded."

**One frame's cycle** *(Ruling)*, 4.2 s, then about 7.5 s from one to the next (8.5 with two together):

| Time | What happens |
|---|---|
| 0 to 1.6 s | Lids swing up, amber light inside, missile noses showing. A klaxon and a heavy clank. **It can be hurt from the first instant** |
| 1.6 to 2.8 s | Eight missiles out, one after another |
| 2.8 to 4.2 s | Empty and still open, then the lids shut |

**Blowing a frame up is the point of the fight.**

- **Full** (at least four of its eight still inside): its missiles cook off one after another, a great flash, the frame's plating torn
  away, loose missiles corkscrewing off harmless, the whole ship shuddering. It tears **7.5% off the hull** (`arsenal-blow.jpg`).
- **Empty**: a smaller blast, and half that.
- The hole stays, burning, for the rest of the fight. That frame never fires again.
- **Either side fires**: the missiles home, so a rack need not face you. A far side's leave outward, climb over the hull (or under, if you
  are below it) and come round after you. In phase 1 the side toward you fires, and every third wave the far side. A side with no racks
  left leaves it to the other, and on its next turn the ship comes about to show you the side that has some; you can also fly round it.

All six full are 45% of its hull. Today every boss's guards tear 12% between them, so this needs its own number *(Ruling)*: a `tear` on
the part's role, that rule unchanged for the bosses that have it. A tear still stops at the next phase mark.

# 3. Its parts

| Part | How many | Hull each | What changes when it goes |
|---|---|---|---|
| Door frame | 6 | 220, only while open | Eight missiles fewer in every wave that side has; the hull's armour is off once all six are gone |
| Torpedo hatch | 2 | 90 | Half its torpedoes; none with both gone |
| Rocket box | 2 | 110 | That cheek's rockets stop: its bow is safer on that side |
| Twin turret | 4 | as a boss's turret today | Its short guns, on that quarter |
| Stern reload hatch | 1 | cannot be broken off; shots on it hit the hull | It opens only when all six frames are gone |

- **Shots on a shut frame hit the hull** *(Ruling)*, armoured as today (40% gets through while a frame stands). Never "no damage": you are
  always doing something.
- **It is never left unarmed.** With all six frames gone the reload hatch in its stern takes over, and its turrets fight on.

# 4. Every attack

| Attack | How often | Damage | You see it coming by | The answer, with any ship |
|---|---|---|---|---|
| Missile wave, 8 (16 in phase 2) | every 7.5 s (8.5) | 9 a missile | the frame opening for 1.6 s, the klaxon, then bright trails | Boost across it for 0.8 s or more. Or shoot them, or a flare. Or blow the frame first |
| Jammed doors, phase 3 | one every 0.55 s | 9 | the same trails; they turn at 1.12 | Short boosts across it, or shoot them |
| Reload hatch, once all frames are gone | four every 6 s | 9 a missile | the klaxon, a lid lifting at the stern for 1.6 s | as a wave of four |
| Torpedo, from phase 2 | one every 14 s | 30 | a hatch lifting, a fat orange-lit missile at 60 a second | Shoot it (one hit), a flare, or boost across. Near the ship, its blast tears 3% off the hull |
| Rocket lane | every 12 s, only if you sit off its bow | 8 a rocket, 12 in 1.5 s | a pale lane ahead of its bow for 1.2 s, in the warning colour of the Carrier's flak rings | Leave the lane: they fly straight, and flares do nothing to them |
| Twin turrets | as a boss's turrets today | as today | tracers | Keep moving |

Orange is what flares answer, as everywhere, so the rocket lane is not orange. No beam, so no violet.

**A wave must be beatable without flares.** Measured on the first design's missiles (turn 1.0; what they do now is under Built), missiles launched from 420 off, 12 tries each; the count is how many hit:

| Wave | Sitting still | One boost across | Only shooting them |
|---|---|---|---|
| 8 | 8 | 0 | 0 |
| 16 | 16 | 0 (1 if short) | 1 to 2 |
| 24, the cap | 24 | 0 to 1 | 6 to 8 |
| 8, from only 250 off | 8 | 0 to 1 | 1 |
| Jammed doors, 36 over 20 s | 13 to 17 | 1 to 3, a short boost every 2 s | 8 to 9 |

- **One boost of 1.5 s is enough**, a stock ship's too. That is about 60 of the 100 in a bar, and the bar is full again before the next wave.
  A second of boost lets one to three of 16 through; half a second is too short to help.
- **Flying across without boost does not dodge them.** With an empty bar the answers are shooting, flares, or blowing the frame.
- So the bar is what the fight spends: hold some for the wave.
A missile shot down also sets off any other within 9 units *(Ruling)*, so a well-placed shot
into a tight wave clears a gap.

- **At most 24 homing missiles fly at once** *(Ruling)*: at the cap a door holds its missile back.
- Each flies at 95, turns at 1.6 a second (1.12 fired through jammed doors; today's enemy missile: 95 and 1.2) and burns out after 8 s:
  one you slip past curves round and tries again. A boost across of 0.8 s or more shakes a wave; 0.4 s does not.
- **No spot is safe for long**: doors on both flanks, rockets off the bow, a turret under the belly, missiles that come round to
  wherever you are. None of it asks you to hide behind anything.

# 5. How it moves and how it dies

- **Stately** *(Owner)*. It passes you side-on, about 320 off, at 35 a second on long legs, slowing to 18 to turn: the same kind of course
  as the Carrier and Dreadnought. It goes where its nose points; it never spins in place or slides sideways.
- **It comes about**: at the end of a leg flown out it takes the other way, wide and slow (about 20 s), engines brighter, heeling a few
  degrees into the turn, and so shows you its other side. It stays upright. A rack blown shakes it where it is, without swinging it.
- Get in its way and it bends its course round you, as the other warships do.
- **It never rams** and holds off if you come close.
- **Its end** (`arsenal-dying.jpg`): magazines go up one after another from bow to stern, about 2 s; it breaks in two; the halves
  drift apart, burning. Any missile still flying loses you and flies on. The sector clears at once, as today: the rest is only to see.

# 6. Targeting

By the rules of honest targeting (the bracket is the marker on what you are aimed at), with one addition *(Ruling)*: **a shut frame
cannot be bracketed; an open one can**, like any part. It is the rule a capital's bay behind its door has today.

- The bracket takes what is nearest your nose, as today, so an open frame you point at is taken at once. When it shuts the bracket falls
  back to the hull, never to another frame across the ship.
- A homing missile already on its way to a frame that shuts flies on to it and strikes the shut lid, which is a hit on the hull. (So a shut frame is not a *hidden* one:
  a missile loses a hidden ship for good.)
- The HUD's missile arrows show the nearest three at most, or 24 would fill the screen. The radar shows them all.

# 7. Sounds, in words

| Moment | Sound |
|---|---|
| A frame opens | Two notes of a ship's klaxon, then heavy latches: eight clanks, quick |
| Launch | A hollow thump each, a rising tearing hiss |
| A full frame blows | Five or six deep bangs running together, a long metal groan after |
| An empty one | One flat bang |
| Torpedo | A slow, low screw-like throb, closer as it comes |
| Doors jam | Hydraulics whining, straining, stuck |
| Its end | Blasts walking down the ship, a crack, then only the hiss of air |

The klaxon and the clanks come from the ship, so your ears tell you which side opened.

# 8. Pay

By the ladder of `2026-11-25-boss-pay-design.md`, weight **5/14** *(5/16 since the Swarm joined the ladder: 431 credits)*: between the Leviathan and the Ringfort, by its toughness. Sector 4:
436 credits. Weights are redrawn if the new Carrier and Dreadnought move on that ladder *(Ruling)*.

# 9. How long it lasts, how hard it is, what it costs

**Length**, measured with the ten fully upgraded loadouts of the boss time test, three tries each. The band is 30 to 60. (The table is
of the first design; what the game does now is under Built.)

| Sector | Ten upgraded loadouts | A stock ship (limit 150) |
|---|---|---|
| 3, where it is first met | 32 to 44 s | 76 s |
| 4 | 30 to 45 s | 83 s |
| 8 | 35 to 47 s | 95 s |
| 12 | 36 to 52 s | 103 s |

A ship at half its upgrades is one of the ten: 39 to 50 s. Hull 1,600, shield 150, `knee` 0.014 (how fast heavy fire can wear it down, the
Carrier's number). 30 at sector 4 leaves no room, so the build aims for 33 or more there.

**If it should be longer** (question 2): with hull 4,800, frames of 600 and `knee` 0.0075, one try each at sector 4, the ten took 51 to 77 s and the stock
ship 191, past its limit of 150. Longer needs more than hull: a stock ship's limit would have to be yours to move too.

**How hard.** A pilot who never dodges loses 310 to 630 hull in a fight at sector 8, where today's Carrier takes about 450.
Of thirty such fights the ship was lost in 5; the Carrier's pilot lost 26. **So it is
not deadly enough yet**, though its rockets and roll were not flown. The build raises it to the bands the Carrier's fight test holds
(`tests/fightkit.js`): one who never dodges loses at least 150 hull a minute and does not live the fight out; one who dodges well loses at most 15 a minute.

**The difficulty model** (`tests/curvekit.js`): `bossSoak` counts the frames as parts and the hull's seals already. It needs one new term,
the tear. Without it the model reads long: 91 s for a stock ship at sector 4 where the fight took 83, and 64 s for an upgraded one where they took 30 to 45.

**Frame cost**, measured at 1728 by 1000 and ratio 2 on High. Budget 12 ms; the best of six rounds:

| Scene | Time | Draws |
|---|---|---|
| Empty sector | 7.4 ms | 22 |
| Today's Dreadnought | 7.9 ms | 77 |
| The Arsenal | 8.2 ms | 24 |
| With 24 missiles, today's puff trails | 8.3 ms | 25 |
| With 24 missiles, ribbon trails | 8.3 ms | 26 |
| With 36 missiles, ribbon trails | 8.5 ms | 26 |

A second run on a busy machine read 7.4 to 9.8 ms for the same scenes: the ship costs about a millisecond, and the missiles little more.

- The hull is about 33,000 triangles in **one draw, doors and all**: each door swings in the vertex shader.
- Trails are ribbons *(Ruling)*, one draw for them all. They draw no faster than puffs; the reason is that 24 missiles need about 1,000 puffs
  of smoke a second and all the game's smoke shares 1,500, so explosions would lose theirs.
- **The step**: 0.031 ms with 24 missiles flying, 0.032 at 31, against 0.034 for the Dreadnought and 0.035 for the Ironmaw in the same run.
  The cap is for the player's sake, not the machine's.

# 10. How often each boss comes up

*(Proposal)* A sector still has a boss half the time, and never the same one twice running. What changes is which: each has a weight.

| Boss | From sector | Weight |
|---|---|---|
| Carrier, Dreadnought | 1 | 3 each |
| **Arsenal** | 3 | 3 |
| **Ghost** | 5 | 3 |
| Ringfort | 4 | 2 |
| Ironmaw | 8 | 2 |
| Leviathan, Maelstrom, Ovarch, Prism | 3, 5, 6, 7 | 1 each |

| Of the bosses met | Warships | Ringfort and Ironmaw | The four odd ones |
|---|---|---|---|
| Sector 8 today | 25% | 25% | 50% |
| Sector 4 then | 75% | 17% | 8% |
| Sector 8 then | 60% | 20% | 20% |

- The Ghost is a big fighter since 2026-12-25 and is counted with the warships: same weight, same odds.
- Ringfort and Ironmaw sit between: machines, but not ships.
- The Swarm, when it comes, takes a warship's 3 *(Ruling)*. None is removed.
- **How it is drawn** *(Ruling)*: one weighted draw where there is one plain draw now, so nothing else a sector draws shifts. Which boss a
  given run seed meets does change, as with every boss added. `bossSoak` averages by the same weights, from the same table.
- The curve moves a little: the model's boss time at sector 8 goes from 84 to 87 s for a stock ship, from 53 to 57 for an upgraded one. The
  curve's own limits must hold; if one does not, the bosses' numbers change, never the limit.

# 11. What was not flown

The prototype flew the doors, waves, tears, torpedoes, the jammed doors, the turrets and the course. **Not flown**: the roll, the rocket
lane, torpedoes hurting their own ship, one missile setting off another, hatches and rocket boxes as parts. No person has played it.

# 12. Tests

- `bosstime`: both bosses in its table at their first survey sector and at 12, inside the band.
- `arsenalfight`, as the other bosses': each phase in the fight bands.
- A wave: a ship boosting across from 420 is hit by none of 24; one sitting still by all.
- Never more than 24 homing missiles, in any phase, over six seeds.
- Doors: a shut frame takes nothing and cannot be bracketed; a full one tears twice an empty one; a dead one never fires.
- Never unarmed: with every part gone something still fires within 8 s.
- The pool: 20,000 draws land on the weights; one draw used; no boss twice running.
- `npm run gpuframe` with a scene of it and 24 missiles, under 12 ms. The step tests' limits as they are.

# 13. Build, in small PRs

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | Bosses on the ship kit: hull, parts that move in the shader, wounds that stay. Shared with the Ghost, the Carrier and the Dreadnought | no |
| 2 | The boss weights (§10) with today's eight. A weight of 0 means known but never drawn | no |
| 3 | The Arsenal's hull in the game, at weight 0: met from the debug keys only, with its name and pay, which every boss must have | no |
| 4 | Doors, waves, the cap, tears, targeting; ribbon trails | **yes**, a few lines; the rules in a file of their own, `src/sim/launchdoors.js` |
| 5 | Phases 2 and 3, torpedoes, rocket lane, its end | **yes** |
| 6 | Its weight to 3: facts, sounds, comms, fight tests | no |

Players meet it only at PR 6. `tests/bosspay.test.js` names today's eight bosses in order, so PR 3 adds the new one to that ladder. For the release that carries it: a **minor** version.

# The blind reader

A reader told nothing of what the pictures show (a fresh reviewing session, not a player) described each one.

- **Shape A** was read as an armoured missile carrier, "the most solid-looking picture" of the set from the front; from the side, at rest, as a
  freighter until the doors, turrets and tubes are seen. **Shape B** was read as a freighter with container pods, which is why A is the pick.
- The doors opening, the wave ("probably the best action picture"), the breaking in two and the damage late on were each named rightly. The full
  frame blowing up was read as the ship being hit from outside or blowing up.
- **Changed after it**: the missiles looked like batteries, so they have long noses; the rocket box looked stuck on, so it sits in a sloping well.
- **Left**: the flames, the square plates and the lattice inside a hole were called flat. They are the game's own damage effects, used as they are.

# Built

## PR 1: the hull (§2, §9)

In no run, and not among the bosses yet.

- **`src/gen/warships/arsenal.js`**: shape A, as approved: its plan (every fitting's name, place, way and size, and where it
  burns) and its drawing. **`fittings.js`** beside it: what the other three warships can take up: a bank of doors, a hatch, a twin
  gun, a rocket box, torn plate, windows, armour.
- **`src/render/warship.js`**: `createWarship(design)`, two draws whatever the ship carries. Each fitting has one dial (open, hot,
  spent, gone) that its doors, slides, rounds, lamps and wreck follow; what is aimed is a moving part of the kit. `hurt(name)` takes a
  fitting off for good, or opens one of the hull's own six scars (bow, stern and belt, each side), for the phases to use.
- **Wounds cost only where they are**: each triangle carries the names of the few places near it that could burn, and a long one is cut up
  till every point of it shows the wound nearest it. Room for 32 fittings and 40 places to burn: the Dreadnought, the fullest of the
  four, has 28 with its core. Tried on the Carrier's and the Dreadnought's approved hulls with all their parts hurt: both fit.
- **For the other three**: a fitting's lamps light in turn as they are told (the core's rings, the Carrier's deck), and each form of a
  ship is a design of its own. The Dreadnought's guns use up the kit's 28 moving parts, so what falls off it (slabs, cheeks, prow) has
  to be a fitting's piece, cut out of the shape by it, which its own PR must add.
- **Drawn here for the first time**, since the approved pictures had none: the reload hatch in the stern (four doors in a box over the engines),
  and what is left of a rocket box and of a turret. A shut hatch now hides its torpedo, which is lifted out as the leaves open.
- **The glow in the bottom of a wound is half what it was** in the approved pictures, so a ship hurt all over is less orange.
- **Triangles**: 37,300 with its flames, against §9's 33,000: the wrecks, the hatch and the guns that turn.
- **Cost**, High, 1728 by 1000 at ratio 2, best of five, broadside from 280 off: an empty sector 5.7 ms, today's Dreadnought 5.7, the Arsenal 5.9,
  with everything on it blown out 6.6. From 100 off, filling the screen with six places burning, 8.4 against today's Dreadnought's 5.8 there
  (2.5 to 3.2 more over several runs: the warships' ruling allows 3, so the Dreadnought must measure its own). Budget 12.
- **Lightness**: half its pixels over 32 under two skies and over 25 under the dimmest star, the rule of §1.
- **Left for later PRs**: breaking in two (PR 5), the Ghost's veil (its PR 1), a simpler ship for far off (none is needed for the
  cost), leaving its flames undrawn out of sight (`flameReach`, with the other ships' new hulls). Making its shape takes about a third of a second on a quiet machine (twice that on a busy one), once, and it is kept: PR 3 must do it a slice at a time behind the jump, as `kitbuild.js` does.

## PR 2: the boss weights (§10)

`src/sim/run.js`: `BOSS_DRAW` (today's eight), `drawBoss` (one number of the stream the plain draw used) and `bossMean`.
The route's cards, a rank's extra card and a run's first sector draw through it; the difficulty model (`bossSoak`,
`cost`) and both credit models average by it. `bossPool` still lists every boss a sector knows, weight 0 included.

Measured: 30,000 runs flown to sector 8 by random card picks; the share of the bosses met.

| Boss | Sector 4 before | Sector 4 after | Sector 8 before | Sector 8 after |
|---|---|---|---|---|
| Carrier | 24% | 30% | 12% | 20% |
| Dreadnought | 25% | 32% | 12% | 21% |
| Leviathan | 23% | 12% | 13% | 7% |
| Ringfort | 29% | 26% | 13% | 15% |
| Maelstrom | | | 13% | 8% |
| Ovarch | | | 13% | 7% |
| Prism | | | 13% | 8% |
| Ironmaw | | | 12% | 14% |

The model's boss time, stock and fully upgraded: sector 4, 72 to 74 s and 55 to 57 s; sector 8, 84 to 85 s and 58 to
60 s.

Rulings:
- The table of weights is `BOSS_DRAW`, as `BOSS_WEIGHT` is already the pay's (`bosspay.js`).
- "Never the same one twice running" is the rule as it was: a sector with no boss between two lets one come again.
- With that rule the heavy bosses are met a little less than their bare weights say, more so where the pool is small.
  The model averages by the bare weights.
- The encounters guide's Found line is left as it was (`The boss of about half the sectors from N`): it was never a
  share of the bosses, and reads less true of a rare one. New words are the owner's.
- For PR 3: the guide would give a boss at weight 0 the same Found line, though it is never drawn.

## PR 3: the hull in the game, and PR 4's rules on their own

The Arsenal is a boss of the game at weight 0: `Tab` + `M`, `npm run shot -- arsenal` (`arsenalline`: beside a Carrier).
It has its name, pay (between the Leviathan's and the Ringfort's), first sector (3), hull, 14 parts, solids, course, turrets, its
hurt looks, and its end: it holds together for 2.5 s, then breaks in two before the last frames.

`src/sim/launchdoors.js` is §2 to §5's doors as rules alone, called by nothing in the fight yet: which frame opens and when, the
missiles as they leave, the cap of 24, the torn hull, the jam, the reload hatch, and which guns speak and when their lamps
fill. The game's drawing reads the same state, so the doors move by themselves once it is stepped.

**Not in the fight yet: the doors stay shut.** `world.js` was being changed on other branches, and the launches, tears and
prey need more than a few lines of it. So today a frame is hull: a hit on it lands on the hull, armoured, and the bracket
says SHUT, as on the Carrier's shut bays. The next PR steps the doors (`launchEnemyMissiles`, `tearHull`) and makes the
bracket fall back to the hull (§6). The torpedoes, the rocket lane, the roll and the words on the bar come after.

Rulings:
- Missiles held back by the cap stay in their cells; the window still closes on time.
- The frames of the facing side go bow to stern, then the other side's. Of two together, the first goes over the top.
- A frame blown while the doors are jammed counts as full. The guns' burst always ends by the next klaxon.
- Its guns bear 6° under their own decks, so one level with it is not out of all of them (but for a sliver close before its bow); each fires only
  from a barrel whose shot clears the ship's own hull. A cone of 0 or more, every other turret, is as it was.
- With the frames gone, the deck guns' burst is 1.5 s, not 2: the reload hatch's next klaxon ends it, every time.
- Astern and above was out of every gun's reach: the bridge stands before the one gun on its deck. PR 4 closed it.
- The Found line of a rare boss reads `The boss of a few of the sectors from N`; the usual ones, `some of the sectors`.
  The Arsenal has no page in the guide until it can be met.
- A ship breaking in two parts as fast as the ends of one that breaks in three.

## PR 4: its doors fight

Its doors open and fire (`src/sim/arsenalfight.js`, stepping the rules of `launchdoors.js`): the klaxon, the ripple out
of a frame, two frames under 60%, the jam under 30%, the reload hatch, the cap of 24, a frame blown with its tear, the
bracket falling back to the hull, ribbon trails, and three edge arrows for its missiles. Still at weight 0: `Tab` + `M`.
Waves come every 5.1 s; a ship sitting still 420 off is hit by all 24, one boosting across by none.

**A fifth twin turret**, on a barbette behind the bridge, facing astern (the owner: "ensure the turrets cover"). With the
others now dipping 14.5° below their decks, and these its own guns reaching 30° down (the Dreadnought's are as they were),
no direction from 200 to 450 off is out of every gun's reach, which a test holds. The bridge's solid was trimmed so the
new gun's muzzle stands clear of it. A missile's sides went from 12 to 11 to stay under 38,000 triangles.

Rulings:
- A missile shot down sets off the rest of its salvo within 9 (the spec's chain), by your bolts, a flare, a screen,
  point defence or a cruiser's lamp alike. The EMP and discharges take what their rings reach.
- Your own homing missile on a frame that shuts flies on and strikes the lid: a hit on the armoured hull.
- A frame shut under your bracket drops it to the hull, where it stays while you still point at that frame.
- The klaxon, the launches and the jam have no sounds or comms yet (PR 6).
- Its ribbons are their own draw, so its missiles take no smoke from the explosions' pool.
- High, 1728x1000 at 2x (`npm run gpuframe`, scenes `arsenal`, `arsenalquiet`): 5.1 ms with 24 missiles out, 5.3 without,
  against the budget of 12.

## PR 5: its later phases and its end

Still at weight 0: `Tab` + `M`. All in `src/sim/arsenalfight.js`.

- **Torpedoes**: from phase 2, one every 14 s, its hatches in turn (the lid lifts for 1.2 s first; a lost hatch's turn goes
  by). 60 u/s, 30 damage, counted in the cap of 24. One bolt downs it, or a flare; within 70 of the hull that tears 3% off.
- **The rocket lane**: for a player within 25° of dead ahead and 600, a red lane for 1.2 s, then 12 rockets down it in 1.5 s,
  8 each; 6 with one box gone, none with both. Flares do nothing to them. No sooner than every 12 s.
- **The bar**: `TORPEDOES LOADED`, `DOORS JAMMED OPEN`.
- **Its end**: seven magazine blasts bow to stern over 2 s, then it breaks in two; what it had in flight loses you and flies on.
- **Never unarmed**: with every part gone the reload hatch fires within 6 s.

Rulings:
- It does not swing further toward you as a frame opens (§5): on its legs its side is already to you, and its missiles
  come round.
- A torpedo the EMP, a discharge or your barrier takes tears nothing: those stop what reaches them, they do not shoot it.
- A missile of a salvo that lands throws sparks, not a blast: eight blasts on your hull washed the screen white.
- A frame's own part blast is small (its blow is `frameBlow`'s).
- Its rockets start at the lane's own start, ahead of its bow, and fly straight down it within half its width, so the
  lane shown is the lane they take even as the ship flies on. The boxes light; each standing one sends six.


## PR 6: a run meets it

- Weight **1** in `BOSS_DRAW`, a third of a warship's, as PR 6 was ordered (the §10 table says 3, a warship's).
- The guide's page and the Encounters list have it; the debug key still brings it in.
- **Sounds** (§7): the klaxon and latches from the side that opens, the frame blowing (full or empty), a torpedo's throb,
  the doors jamming, its end. A launch is heard as an enemy missile is, and the rocket lane's tell as a gun's.
- **Comms**, once a fight: `DOORS OPENING · HIT THEM WHILE THEY'RE LOADED`.
- **Numbers changed**: a frame's hull is **300**, up from 220: a ricochet gun took it at sector 4 in 27 s. The ten
  upgraded loadouts now take 36 to 47 s at sector 4 and 36 to 53 at 12; a stock ship 81 at 4 (median of three).
- **Fight bands** (`tests/arsenalfight.test.js`, sector 3, a minute a phase): one who never dodges loses 600 to 1280 hull;
  an ace with no flares, who boosts across each wave as it closes and shoots it with the bar empty, loses 3 to 9. The
  cap of eight a wave stands.
- The difficulty model (`tests/curvekit.js`) takes a tear off its hull.

## Movement and missiles (the owner's round after the film)

- **Gone**: the half roll, everywhere. **Course** (`course.js`, `about`): a leg flown out, it goes back the other way, unless the
  side that would show has no racks left. Turned about the world's up, so it never tilts past a small heel.
- **Missiles** (`launchdoors.js`): turn 1.6 (was 1.0), life 8 s (was 7). A far side's fly 75 over the hull first (`ordnance.js`, `via`).
- **Numbers changed**: hull **1,680** (was 1,600): with the new course the rail took it in 29 s at sector 4. Now the ten take 30 to
  44 s at sector 4 and 33 to 49 at 12; a stock ship 96 at 4. The rail and the driver are at the floor.
- **Fight bands**: one who never dodges loses 550 or more a minute; the ace loses at most 4. **The ace flies differently**: the old one
  lost 26 to 250 against missiles that hunt, so it now shoots whatever is closing on it and boosts late. The band is not moved, and the
  figure is sensitive to how that pilot flies: it shows the waves can be beaten, not how hard they are for a person.
- **A quiet warning** (`hud.js`, `alarming`): `MISSILE` under the sight and the warning tone are for its missiles and torpedoes only within
  1.2 s of hitting; the red marks, the klaxon and the comms tell of the rest. The ace saw the word 20%, 31% and 49% of a minute by phase
  (at 1.0 s: 15, 24, 35, but a pilot dodging on the tone alone then lost 144 hull a minute in phase 1, and next to none at 1.2). From a wave
  behind, the tone leaves about 0.85 s: a boost started 0.55 s after it shook all eight. Other fights are unchanged.
- **Ways out**, hull a minute by phase, a pilot who does nothing else: never dodging 600, 1,328, 991; with flares 372, 1,064, 845; with the
  cloak 389, 858, 774; boosting across 28, 225, 14; shooting them 0; behind a large rock 0.
- **A shallow climb**: its helm is never asked for more than 18 degrees (`flight.js`, `uprightTo`), whatever is above, below or in its way,
  and it arrives heading your way on no steeper a slope (`world.js`). Before, rocks' push and arriving nose-on to you took it past 20 degrees
  16% of the time in real sectors, to 58; now never.
- **Its course forecasts the helm it flies** (`course.js`, `flyAhead`): the same law and flight, so a leg's room is asked along the path it
  will take. In open space the largest miss over 48 legs went from 56 to 8. Among rocks it still misses by up to hundreds where the helm is
  pushed off its way (`avoidance`), which no forecast counts. With no way that has room at its reach, it looks 1.3 times as far out, and goes
  there only for one that has room. A pilot parked on the arena's edge, 64 fights: within 90 in one (80), where no way it has keeps 90.

## Its weight, 3

- `BOSS_DRAW` has it at 3, §10's figure and a warship's, since 25 December; PR 6 had it at 1. The guide says "some of the sectors" for it now, not "a few".
- It is now 30% of the bosses met at sector 3, 19% at 5 and 15% from 8 (it was 13, 7 and 6%), counted by the bare weights. The model's boss time at sector 8 goes from 102.6 to 104.1 s for a stock ship and from 73.8 to 74.3 for a full one.
- Every other boss is met a little less. The Ghost, which unlocks the Nightjar: half of the players whose runs end in sectors 6 to 10 have beaten one by run 3, where it was run 2; ending in 5 to 8, by run 5, where it was 4.
