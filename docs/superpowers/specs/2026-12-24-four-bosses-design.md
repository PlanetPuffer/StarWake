# The Ironmaw, Maelstrom, Prism and Ovarch: four new fights

**Approved by the owner on 24 December 2026, with the changes recorded here; the go to build was given on 25 December** (checked
against main at fe0f291; the order is §12). This document changes nothing in the game. Replaces the fights of
`2026-11-27-ironmaw-boss-design.md`, `-maelstrom-`, `-prism-` and the Ovarch's acid from `2026-12-08-boss-offence-design.md`. The
new hulls are drawn elsewhere (`ironmaw-look`: Ironmaw, then Prism; `boss-looks-three`: Maelstrom, Ovarch); this says what each must
carry (§7).

Marks: *(Owner)* said by the owner; *(Ruling)* a detail settled here. "Measured" means a throwaway copy of the sim, not kept; §11
says what it left out. Damage and hull are at sector 1 and grow with the sector, as every boss's do. "Half-width" is how far from a
shot's line its edge is; your ship's own radius (about 3) comes on top.

# Decided (2026-12-24)

- **Never force one way** *(Owner: "make sure that in the design, the guard is killable first... we don't want to force the user
  into a specific way or path of doing things")*. All four fights: any order, any weapon, any stock ship can win. Armour, cover and
  mirrors slow a player, never stop them; a clever way is faster, never needed. The "answer" beside an attack is one answer, not the
  only one.
- **Bosses shoot at your squadron too** *(Owner: "some shots should still be targeted towards them... otherwise wouldn't the game
  get easier where we can sit it out and let the squads who never get targeted hurt the boss?")*. All four fights, and any work on
  enemies. The shared rule is built (`src/sim/bossquarry.js`, `2026-12-24-boss-quarry-design.md`); how these fights use it is §9.
- **Calm middle of the screen** *(Owner: only what is super deadly goes there; every other message in the comms)*, §8.
- **Approved with the fights:** the Guard's rule (§5) and the Ovarch's arrangements (§6); the Prism comes apart at 60%; the
  Maelstrom's two pull-only tests ("a drifter is dragged in", "at most 2 s a minute inside") are retired with the pull, and its
  beams are held to the numbers its flung rocks are held to today. Every other limit stays.
- **Shapes**: Ironmaw version 2 (bow opens left and right), Maelstrom 2 (three arms), Prism A (three ships round one lance), Ovarch
  1 (ribs and bays).
- *(Owner)* **"No sweeping beams, we've seen too many of that"**, **"Keep them deadly"**, no having to hide, no new buttons, few
  words, calm lights, "it cant be too colorful".
- *(Owner)* Maelstrom: "a black energy ball... multiple beams (not sweeping, just straight)" and "I like the black orbs idea on the
  maelstrom. Use that and the six turrets. The orbs should circle the area of the prongs."
- *(Owner)* The beams' count: "it's a chance table. When healthy, it shoots higher chance of 3 beams and nonzero chance of other
  amount of beams, and when health goes down, the number of beams increase, to base 6, with chance of more, then when it's really
  bad, base 12, with chance of up to 15."
- *(Owner)* The launcher: "Make the launcher and blade slightly bigger... But yes the method is correct."
- *(Owner)* Ironmaw: "I like the set of weapons it has." / "Shoot something that comes out the surface of the sun?" Then, later:
  "the blade does look too big, comical... doesn't follow physics very well. Should we make it so it doesn't return? So it's like a
  supply of smaller blades." Blades do not come back; the saws go.
- *(Owner)* Maelstrom's turrets: "make sure it can actually look up and not just rotate. So it can cover the side of the ships."
- *(Owner)* Prism: "make it so it fires more frequently whether together or single, and when together, it's a much thicker lance...
  When separated, and you are a bit further, the guard can act as a charge, where the lancer will shoot at the guard, and the guard
  will make it a much much stronger, faster shot and direct it towards the enemy (us). Also how will the guard protect the other
  two? ... When separated the splinter should be the one that fires more frequently. It should almost feel like the scattergun, tho
  with more range."
- *(Owner)* Ovarch: "send more acid, with more shot arrangement varieties."
- *(Owner)* The Prism's shape is the first drawing (`ironmaw-look`, cf2e1a1f, `docs/mockups/prism-look/`), not the side-by-side
  one: "I like your initial design that you passed better, where it's more integrated as pieces instead of a left and right piece."
  "Yes this is the one."
- *(Owner)* The Lancer apart: "make it look a bit more better than a needle when it comes apart."
- *(Owner)* The Splinter: "to confirm with you, the splinter does shoot when the ship is in one piece correct?" It does.

# 1. Shared pieces, built once

| Piece | What it is | Who uses it |
|---|---|---|
| **Line shot** (`src/sim/lineshot.js`, new) | A thin violet line from a muzzle that **follows** you (`follow` s), **holds** still (`hold` s), then a straight shot down it: half-width `w`, instant or burning `burn` s, at most one hit. Rocks, hulks, props, bodies and ground stop it; orbs, parts and the Guard do not. Frozen in the world from the hold on; no shove. Reach 1,200 (Maelstrom 1,500, jets 450). The hit is `fireRail`'s; the aim is where you will be at the shot, along your turn (`curveAhead`) | Maelstrom beams (`follow` 0), Prism lances and boosted shot, Ovarch jets |
| **Arrangements** (`src/sim/volleys.js`, new) | Data: a list of shots `[across, up, delay]` in units of a `gap`, round an aim point; `across` is along your path. Optionally turned a random way, never the last way. Pure | Ovarch globs, the Maelstrom's aimed beams (its wild ones are drawn at random); the Ghost's twelve shells with one gap |
| **Held things** (`debris.js`, kept) | Held round a host, shootable, flung after a tell, refilled | Maelstrom orbs |
| **Ships that split** (`shatter.js`, kept) | Break apart, pooled hull on one bar, fly back together | Prism |

Violet aims a line, orange is a missile or a mine, as everywhere. The Ironmaw's rail keeps its own charge and shot.

# 2. How long and how deadly (no band moves)

| | Time, ten fully upgraded, sector 8 and 12 (band 30 to 60, spread at least 1.2) | Stock at 8 (limit 150) | Fight bands (`tests/<boss>fight.test.js`), all kept |
|---|---|---|---|
| Ironmaw | 31 to 41 today; hull and armour unchanged (not re-flown) | 123 | heedless ≥40 hull a minute; ≥50% of rails hit it, ≤15% a good pilot; close ≥2× far; good ≤10; banks matter |
| Maelstrom | **35 to 46 measured** (36 to 47 at 12) | 104 | heedless ≥40; good ≤10 and breaks ≥2 parts a minute; phase 3 ≥ 2 ≥ 1; beams hit heedless ≥50%, good ≤15% (today's flung rocks'; orbs only reported) |
| Prism | **30 to 60, in every kill order** (sectors 8 and 12) | 104 to 145 | heedless ≥40; ≥35% of lances hit it (today "passes"); good ≤10; phase 3 ≥ 2 ≥ 1 |
| Ovarch | 35 to 54 today; unchanged by design | 112 | heedless ≥150 (≥60 each phase); far ≥25; good ≤10; each jet hits heedless ≥50%, good ≤15% (today the stream's); burst ring ≥80% and 0; harder past sector 6 |

The owner's rule of 30 to 60 s is `tests/bosstime.test.js`, which none of the four is excused from.

## How dangerous

Today's fights, main at fe0f291, sector 8, a stock ship with a hull that never runs out, **hull lost a minute by phase** and, in
brackets, **all damage taken** (shield and hull). `node tests/tools/fightsectors.mjs <boss> --sectors 8 --pilots strafer,ace`; the
pilots are the fight tests' (`tests/fightkit.js`): the strafer circles and never dodges, the ace reads every tell.

| Today | Never dodges: 1 | 2 | 3 | Dodges: 1 | 2 | 3 |
|---|---|---|---|---|---|---|
| Ironmaw | 175 (475) | 248 (386) | 259 (625) | 6 (51) | 0 (32) | 0 (37) |
| Maelstrom | 0 (313) | 11 (408) | 201 (478) | 0 (62) | 0 (21) | 0 (44) |
| Prism | 31 (431) | 283 (646) | 360 (763) | 0 (0) | 0 (0) | 0 (132) |
| Ovarch | 818 (918) | 1,063 (1,163) | 1,241 (1,341) | 0 (31) | 0 (18) | 0 (0) |

(The Ovarch's far strafer, at 500: 359, 161, 358 hull.) A good pilot loses shield, not hull, to all four today, so **the pressure on
a dodging pilot is the damage in brackets**: Prism 44 a minute over the three phases, Maelstrom 42, Ovarch 16 and **falling to
nothing in its last phase**. That is the weakness the owner feels.

**Targets for the new fights**, the same measure, each a test in that boss's fight file:

| New | Never dodges, at least, by phase | Dodges |
|---|---|---|
| Ovarch | hull 800, 1,000, 1,200 (today's, without the stream) | takes at least **30, 45, 60** by phase (45 over the three, as the other two), hull at most 10 |
| Maelstrom | today's: hull 0, 11, 201; taken 313, 408, 478 | takes at least 40 over the three (today 42), hull at most 10 |
| Prism | today's: hull 31, 283, 360; taken 431, 646, 763 | takes at least 44 over the three (today 44), hull at most 10 |

Each phase takes at least as much off both pilots as the one before (the Maelstrom's and Prism's dodging pilot: phase 3 at least
phase 1). The aces are taught the new answers first (§10): a figure from a pilot who cannot read an attack says nothing. If a target
and a band cannot both hold, the build stops and reports the numbers.

**Ignoring every part still wins** (no plate, vent, clamp or launcher need be broken: the hull takes 40% behind them). Measured on
today's fights, a stock ship aiming only at the hull: Ovarch 112 s and Prism 87 (no different), Ironmaw 171 and Maelstrom 170
(against 123 and 118 breaking parts). Slower, past the 150 s the usual way is held to, never stuck. That is the rule working.

# 3. The Ironmaw

**Stays:** the railgun and its banks, belly vents, shock machines, the gears, the intake that chews rocks and drops, the jaws in its
last phase, the haul, its hull, phases and seals. **Goes:** the two saws, their arms and the returning blade; the intake pulling all
the time. **Changes:** a blade launcher each side; the bow opens for each pull; the shrapnel is molten.

| Hull left | Rail rest | Each launcher reloads | Molten spit | Jaws |
|---|---|---|---|---|
| 100 to 60% | 8 s (today) | 5 s | every 7 s | shut |
| 60 to 30% | 6 s | 4.5 s | every 6 s | shut |
| 30% to the end | 4.5 s | 4 s | every 5 s | every 6 s |

**The bow** *(Owner: opens left and right; the timing is a Ruling)* has one state at a time: shut, open (pulling), wide (jaws),
slammed. When you are within 350 and 60° of its nose (one test for the spit and the bow), it opens 4 s before each spit and pulls
for those 4 s (today's strength and cone); in the last second the furnace brightens; it erupts and shuts. A pull once begun finishes
even if you leave; otherwise out of front it stays shut and the spit's clock holds. It chews rocks and drops only while open. A slam
that comes due waits for a pull and its spit; the spit's clock holds while the jaws act.

**The blade launchers.** *(Owner: a supply of smaller blades that do not return.)* An armoured box on each side of the prow where a
saw was, with a rack of small blades that can be seen (**nine**, fed up again between bursts; it never runs dry), and a mouth that
swivels up to 100° off its side, forward and out. **With the bow open or wide it must be turned at least 13° out from dead ahead**
before it fires, or the blade would clip the bow half; the burst waits until it is. **A blade is gone once thrown**: it never comes
back, and the rack shows nine, three fewer after each burst until it is fed.

| Step | What you see | Numbers |
|---|---|---|
| Spin-up, 0.8 s | One blade drops into the mouth and screams up to speed, rim glowing, sparks. This is the warning | starts with you within 350 of that launcher, in its swivel and with a line clear of the hull; then it fires |
| Burst | Three blades, 0.25 s apart, each led afresh to where you will be; the rack empties by three | speed 220, straight from the mouth: no curve, no homing |
| Reload | The mouth is dark, the rack feeds up. **The pause to use** | 5, 4.5, 4 s by phase, from the last blade; the two launchers start half a cycle apart, the first at 4 s |

- **A blade** is **7 wide** as drawn (your ship is 4.6), and hits what it is seen to hit: a radius of 3.5 on top of your ship's. It
  hurts once, 12, and shatters. **Answer:** turn or boost across the burst after the first leaves.
- **What it meets.** A rock, hulk or prop: it buries in it, doing its damage to it, and is gone. A ship of your side: hurts it, as
  you. The Ironmaw: it leaves outward and never meets it. Nothing: it flies dead straight to 420, then tumbles and fades, harmless.
  Shots do not stop one, as today's blade.
- **Standing against a launcher** does not grind: it is armoured hull that you bump. The burst at point blank is what hurts.
- **Its gear jams it** for 5 s: no spin-up, a burst under way stops.
- **A launcher can be broken off** (220 hull; a hit on it also passes half to the hull, as a saw's does today, so shooting it is
  never wasted): its rack cooks off and that side throws no more. It takes part in the boss's pay as a part, the total unchanged.
  Never needed.
- **Measured** (straight blades of radius 3.5 thrown in the sim, without the spin-up, the swivel or the 13°): a pilot who never
  dodges at 450 loses 219, 262, 327 hull a minute by phase, at 250 it loses 878, 1,327, 913, a good one 6, 2, 0. All the fight's
  limits pass, and still do at 13 damage. At a radius of 6, 15 damage or a speed of 280 took the good pilot over 10, and a range of
  400 broke "close is twice as deadly": do not raise the damage, speed or range.
- **Deleted:** `throwBlade`'s curve and return and `flyBlade`'s catch (`world.js`), `steerBlade` and the ordnance's `out`, `curve`
  and `axis` (`ordnance.js`), the `bladeCaught` event, the `saw` role, its plan, drawing, mounts, guide entry and Ironmaw tests.
  **Kept:** a plain straight `blade` shot; the buzzsaw's `buzzblade` and the shared saw ring it is made of.

**The molten spit** *(Owner: from the surface of the sun)*. What it swallowed is thrown back as a solar flare: the furnace in the
open bow whitens for 1 s, then a burst of molten gouts leaves in a tight fan, each dragging a glowing thread that loops like a
prominence and cools to nothing. **The sim is today's spit** (12 gouts, up to 20 with what it chewed, 4° fan, speed 320, 4.5 each,
reaching about 300): only the look and sound change. Answer: get out from before the bow, or boost square to it as the furnace
whitens.

**Jaws** are the two bow halves: they swing wider than for a pull, glowing, for 1.2 s, and slam (reach 200, 40° cone, 40 damage, as
today). Their gear still jams them.

**Every other attack is as today**: rail (6 s charge, 0.8 s lock, 100), machines' waves. **Its end:** the rail fires wild into
space, both halves of the bow fall open, the furnace bursts out of it, the hull breaks. **Targeting:** as today; a launcher is a
part, named `LAUNCHER`.

# 4. The Maelstrom

An armoured warship: three great hinged arms round a black energy ball at its bow. **Stays:** its hull, six turrets, three clamps,
hull, phases, holding station. **Goes, removed from the code:** the pull, shots bending, the burning horizon, the collapse, the
flung rocks. **New:** beams from the ball, black orbs, arms that open and close.

| Hull left | Orbs flung at once, twice | Closed time | Turret fire |
|---|---|---|---|
| 100 to 60% | 2 | 5 s | 1× |
| 60 to 30% | 3 | 5 s | 0.7× |
| 30% to the end | 4 | 4 s | 0.5× |

**How many beams** *(Owner: a chance table)*. Drawn afresh for every volley; the bar sets the stage, the draw sets the count:

| Hull left | Base | Others | Aimed / wild |
|---|---|---|---|
| 100 to 60% | **3: 70%** | 4: 15%, 5: 10%, 6: 5% | 3 aimed; 0 to 3 wild |
| 60 to 30% | **6: 60%** | 7: 15%, 8: 12%, 9: 13% | 6 aimed; 0 to 3 wild |
| 30% to the end | **12: 60%** | 13: 20%, 14: 12%, 15: 8% | 6 aimed; 6 to 9 wild |

*(Ruling)* Breaking clamps tears hull, so it brings the next stage on (they are what hold the ball steady). A phase change does not
restart the breath; the stage is read as each set of lines is laid.

**One breath**, about 12 s, **two volleys an opening with a clear second between** *(Owner, 25 December: "after first beam fires,
wait a sec, then show the new beam warning purple lines, then fire, then close")*. Without that second the new lines come up as the
old beams die and read as left over.

| Time | What happens | What you do |
|---|---|---|
| Closed, 5 s | Arms shut over their clamps (**a clamp takes half**, *(Ruling)*). Turrets fire. Orbs circle the arms; at 1 s and 3 s some come at you | Shoot orbs, turrets; keep moving |
| Last 1.5 s closed | **Every orb is drawn back into the ball.** The one sign a volley is coming | Get moving, save boost |
| Arms swing open, 1 s | Turrets fall silent. The clamps are bare | Hit the clamps |
| Lines, 1.4 s | The beams' violet lines appear, still | Find the gap, boost into it |
| Beams, 0.8 s | Every line goes as its beam comes. Straight dark energy; it fades at near full width, never thinning to a line | Stay off the lines |
| Clear, 1 s | Nothing violet in the sky, counted from when the last beam is wholly gone. Arms still open | Hit the clamps, turn for the next |
| Lines 1.4 s, beams 0.8 s | A second volley, laid afresh | Again |
| Arms close, 1 s | **All nine orbs come back out** of the ball to their round of the arms, shot and flung ones too | |

**The beams** *(Owner: straight, never turning)*. **Half-width 3.5** ("The beams are too thick now": drawn and hitting alike), reach
1,500, 40 damage, **at most one hit a volley**. *(Owner asked: random, or towards you?)* Both. The draws are **pseudo-random**, from
the fight's seeded stream (the same seed gives the same fight), and some beams are aimed at you while the rest are not. All are laid
at the ball, in the plane square to the line from the ball, round where you will be 1.6 s on (your lead along your turn). Angles are
round that plane, 0° opposite the door.

**Aimed** (the ball still under control):
- beam 1 on your lead point;
- the others on a ring 45 round it, spread evenly over the 250° outside a **door** 110° wide: two at ±62° (3 aimed), five at 0,
  ±62, ±125 (6 aimed);
- **the door's side is random, at least 90° from the last volley's**, so it is never the same way out twice.

**Wild** (losing control: every beam above the stage's aimed count):
- each leaves at random, within the ball's 60° cone, crossing the plane **70 to 220** from your lead point: wide of you;
- never within 75° either side of the door's middle, and never within 25 of the straight path from where you are to the door. A
  draw that breaks either is drawn again.

So the pattern round you stays readable, the door is always open, and the sky round it fills as the ball comes apart. It reads
because the lines are still for 1.4 s.

**Measured** (a stock ship circling, the sim's flight, the lead along its turn, 300 volleys each), at every count of every stage:

| Distance | Good: boosts for the door | Never reacts | Only cuts throttle | Boosts straight on |
|---|---|---|---|---|
| 150 | 1 to 5% | 100% | 11 to 36% | 9 to 35% |
| 450 | 1 to 5% | 100% | 6 to 25% | 0 to 17% |
| 900 | 1 to 6% | **84 to 90%** | 4 to 18% | 1 to 18% |

The limits (never reacts at least 50%, good at most 15%) hold everywhere. Fifteen are no harder for the good pilot than twelve (3
to 5%). With 1 s of warning the good pilot was hit 10 to 20% of the time (measured on the earlier layout), so keep 1.4.

**What it draws.** 15 lines and beams cost nothing measurable (5.3 ms a frame with them and without, High, 1728 by 1000, ratio 2,
with today's rail-beam effect as a stand-in). But today's pool holds **4** beams that last 0.35 s, so the line shot needs its own
pool of at least 16; and today's heavy glow **whites out the screen** at fifteen. These are dark energy *(Owner's pick)*: a round,
near-black violet core, a soft bright rim, sparks running along it, and no wide glow.

**The ball keeps its bow on you** *(Ruling)*: today's slow spin goes, it steers bow on at 0.25 rad/s (yaw and pitch, from 0.15), and
beams leave within 60° of its bow. If you are more than 60° off as the breath would open, the arms stay shut until it has come
round; turrets and orbs go on. So behind it is not a safe place.
It turns as the great ships do (the Arsenal's upright turn, `uprightHelm` on `arsenal-course`: about the upright, no roll), but
**its climb limit is 45°, not the Arsenal's 18°**: at 18° a player straight above or below would stay more than 60° off its bow, and
the arms would never open. The limit becomes part of the ship's numbers.

**No beam ever meets an arm** *(Owner: "we need to ensure it doesn't do this thing where the beams are shot into the arms")*:
- The arms swing out **46°** (the drawing's 36° is clear only to 60° off the bow; 46° is clear to 70°, a broken arm's hang to 85°:
  measured on the drawn shape with beams 7 in half-width; at 3.5 there is more room).
- Lines are laid only once every arm is fully open, and no arm moves until the last beam is out.
- **The ship holds its heading from the first line to the last beam.** At 0.25 rad/s it would turn 31° under one volley and bring an
  arm across a beam that is already laid. It comes round again while the arms are shut.
- The first film drew its beams nearly square to the bow, past the arms. That was the drawing, not the rule.

**The orbs** *(Owner)*. Nine, radius 4 to 6, black with a thin pale rim, circling the ship's long axis (the held pieces need an axis
to circle: today they circle its up) 45 to 70 out, among the prongs. 40 hull each. Flung and shot ones come back as the arms close.
While held they stop missiles and shots, as rocks do. A flung one glows at the rim 0.8 s, then flies straight at 140 to where you
will be, 22 damage; several leave 0.25 s apart, each led afresh, so they come as a string. Answer: shoot it, or keep changing
course.

**Clamps** (150 hull), one at the root of each arm. While any stands the hull takes 40%; none need be broken. A shut arm's solid
over a clamp passes hits to it, at half. Loose arms change nothing else in the breath. Broken, its arm **hangs loose** for the rest
of the fight, sagging wide: it never closes again. **The ball cannot be hurt**: a shot at it lands on the hull.

**The six turrets turn and raise** *(Owner)*. Each sits on a ring that turns all the way round, with barrels that lift from 5°
below its deck to 88°, nearly straight up. 70 hull, today's gun. Placed as the drawing has them, with the four off the flanks canted
so no way out is left to one mount:

| Pair | Its deck faces (right one; the left mirrors it) | Covers |
|---|---|---|
| Shoulders | up, leaned 15° out | all above, ahead, astern, down to 10° past level |
| Flanks | out to the side, leaned 14° up | the flank from nearly below to overhead, ahead, astern |
| Belly | down, leaned 15° out | all below, ahead, astern, up to 10° past level |

Every direction is within at least two turrets' reach, and straight out to a side within three (worked out over 200,000 directions;
the hull and arms in the way were not). In the sim the mount's cone is -0.09, and a gun fires only with its line clear.

**Its end:** the arms splay, the ball tears loose, swells, flickers and falls in on itself. To be seen only. **Targeting:** turrets
and clamps as parts; orbs are rocks, not bracketed.

**What else used what is removed**: `zones.js`, `collapse.js` and their views and tests go (only the Maelstrom). From `wells.js` go
swirl, bend, pulse, `bentLead` and shot bending (only the Maelstrom); **the Ironmaw's and the scavenger's intakes keep** its pull,
cone, drag and bite. Also: the aim lead goes back to the plain one, the `wellSurge` event and sound, the show pilot's zone dodge,
the harness's horizon tallies and its Maelstrom pilot, and the guide's words.

**The turrets' size** *(Owner: "please reduce the size of the turrets")*, in world units: the hinge 6 over the ring, barrels ending
22 ahead of it and 2.8 either side, a swept radius of 14, 11 high, a hit sphere of 9 centred 6 up. Mounts as
`docs/mockups/maelstrom-look/` has them (branch `boss-looks-three`, which the build brings in).

**Measured** (no pull, no horizon, clamps at half for 6.5 of every 11 s): 35 to 46 s, stock 104. The closed arms barely change it.

**To measure again in the build.** Everything above about hits, lengths and cover was worked out with no clear second, half-width 7
and the larger turrets. The new Maelstrom is held to §2's targets. If thinner beams fall short, make it up with the turrets, the
orbs or the closed time, never by cutting the clear second. Keep the door as wide as it is.

# 5. The Prism

Three ships round one lance. **Stays:** its hull bar, mirrors, the glide after a lance, coming apart and back. **Goes:** every
sweep, three identical shards, fusing that heals. **New:** three different ships, the Guard's cover, the boosted shot.

*(Ruling)* **The three ships apart harden under heavy fire** as the whole does (knee 0.0425 of their own hull; today shards never
harden). Without it, coming apart at 60% drops the fight to 19 to 25 s. **Its hull and its mirrors are tuned again in PR 9**, to the
time band in all six kill orders, with every stock ship able to win: the 2,000 and the cheeks' 75 below were measured with a
stand-in, and the hulls' PR flies today's fight on 2,700 and 675.

**Rulings on the built hulls (2026-12-25)**, where the ships' real sizes (the Lancer reaches 170 ahead of its middle, the Splinter
80, the Guard about 70 each way) no longer fit what was written. They are worked into the text below:
- **Every distance is from a ship's muzzle**, and the Splinter and the Lancer stand further out, so a covering Guard is always
  between you and the ship it covers, never past you.
- **The Guard leaves its cover to boost, on a clock,** when you are more than about 350 from the Lancer. While it is out, the ship
  it covered is open: that is the player's window.
- **The slower swing** (0.45 to 0.5 rad/s). Flanking may be easier; what it costs you is the Splinter's fire.
- **Locking together takes about 6 s**, all of it an open window.
- **Its cover is partial:** the Guard is 138 across and the Splinter 182, so its wing tips show past it. Cover slows, never stops.
- **The mirrors stay on the Guard** as the three part, and mend there. They no longer fly off.

| Hull left | Together: thick lance every | Apart: Splinter / Lancer / boosted shot every |
|---|---|---|
| 100 to 60% | **4.5 s** (today a sweep about every 12) | not apart |
| 60 to 30% | 4 s | 1.0 / 3 / 7 s |
| 30% to the end | 3.5 s | 0.85 / 2.5 / 6 s |

**When.** At 60% it breaks apart. While all three live, after **20 s** apart they fly together (about 6 s, open to fire, a rising
tone), stay as one for **8 s**, and part again. **Once any one dies, the others never lock again** *(Ruling)*: the thick lance needs
all three, so a kill is permanent. No healing on joining.

- Each takes a third of the hull at the first parting and keeps its pool. Damage to the joined body is shared in proportion to the
  pools, so none dies while joined unless all do.
- The hull stops at 60% and no phase mark seals there or at 30% (as today's shattering mark): the lance in progress is cancelled and
  it parts at once. At 30% only the clocks change.
- They meet at their mean, attacking nothing, then 8 s as one and a fresh 20 s apart. A ship dying on the way ends rejoining.

**One ship.** The Lancer runs through its middle; the Guard sits round it, two mirrored cheeks in a V facing **forward**, joined
by a bridge under the Lancer, bare at the **back**; the Splinter lies over the stern and covers the Guard's back. It keeps its bow
on you, so head-on fire meets a cheek or, between the two, the Lancer's bow, which takes it in full. Past the cheeks, from astern
(the Splinter), above and below there is no mirror.

**Together: the thick lance.** *(Owner: much thicker.)* The line follows 1.0 s, holds 0.8 s, burns 0.5 s; **half-width 12** (today
three beams of width 8, fanned and swept), 55 damage. The clock runs shot to shot; it fires while gliding, holding still while it
aims. Answer: **boost as it stops following**: cruising or braking will not clear it. Its mirrors are the Guard's cheeks.

**Together: the Splinter fires too** *(Owner)*: the same spread as apart, **two volleys in each gap** between lances, 0.6 s after a
lance is loosed and again at 1.4, 1.3 or 1.2 s by phase (apart: every 0.8 or 0.7 s). They leave from just ahead of the Guard's
yoke, over its own barrel's line, as its muzzle lies inside the yoke while locked. A volley that would reach you after the next
line has stopped following is not fired, so a spread and a lance are never dodged at once. With the Splinter dead there is no
joining, so this ends with it.

**Apart:**

They fly as today's shards do.

| Ship | Keeps | Its attack | Warning | Answer |
|---|---|---|---|---|
| **Splinter** | its muzzle about 320 off you, strafing | 16 crystals: one dead on where you will be, 15 round it in a 5° cone (your scatter gun's), 4 each, speed 300, reach **600** (your scatter gun: 300) *(Owner: almost like the scatter gun, with more range, and more often; the numbers are ours)* | its facets flash 0.35 s | get across it; distance thins it |
| **Lancer** | its muzzle about 480 off | thin line shot: follows 0.8 s, holds 0.6 s, half-width 3, 28 damage | the violet line | change course once it holds |
| **Guard** | by whoever it covers | none of its own | | |

**The Guard** is the two cheeks and their bridge. Its mirrors are the cheeks' faces, left and right, looking forward and out; its
back is bare (tanks, pipes and core to be seen), as are its deck and belly. It covers by **pointing its V at you**. *(It answers
"how will the guard protect the other two?")* It is the pack's one shield and can only be in one place:
- It covers **the ship your bracket is on**: it flies to 45 (hull to hull) off that ship, on the line to you, bow to you. With the
  bracket on nothing or on the Guard, it goes to the ship your squadmates are hurting most, and with none it stays with the ship it
  last covered. Your bracket always comes first. (Which ship the squadron is
  hurting is a record of its own: `bossquarry.js` keeps who hurt the boss, `harmShare`, not which of its ships was hurt.)
- Moving takes time (at most 160 a second, which its swing round the long Lancer needs; two or three seconds between ships) and it covers
  nobody on the way.
- **Getting round it.** A level shot meets a cheek's face from dead ahead to about 140° off its bow: only its last 40° astern, and
  steeply above or below, is bare. It swings round the ship it covers at most 0.45 to 0.5 rad/s: close in
  and boost past, or come over the top, or wait for the vent or the boost. Past it, you are in the Splinter's fire.
- **Cover is partial by design:** the Guard is a hull with gaps round it and time on the way. Some of your shots go by it, and
  a covered ship is hurt more slowly, never not at all.
- **It must vent:** after 6 s covering, it swings out of the line and turns its back to you for 3 s, covering nobody. A player who
  never switches and never flanks still hurts the covered ship a third of the time, and sees the Guard's bare back.
- **The mirrors wear.** Bolts bounce off a cheek (it takes 25%, 60% of the shot's damage goes back, as today's), and every one takes
  it nearer breaking: 48 hull each (75 before the build measured it). Missiles and your lance break them faster. A broken cheek bounces nothing. With both gone it
  cannot boost, and its body still blocks: what it blocks, it takes, so no shot is wasted.
- **Both cheeks are mended when the three first part** *(Ruling)*: facing forward, they take the joined fight's head-on fire, and
  without this the Guard would often come out bare. After that, broken stays broken.
- **It can be killed first**, by a stock ship's gun, from any side.

**The boosted shot** *(Owner)*. On its clock (7 or 6 s, the table above), when you are **more than about 350 from the Lancer** and
the Lancer lives, the Guard leaves whoever it covers:

| Time | What happens |
|---|---|
| 0.8 s | The Guard turns one cheek to catch the Lancer (below). It covers nobody |
| 0.6 s | A violet line from Lancer to Guard, then the shot into it (it harms nobody) |
| 1.5 s | The Guard glows white; its line to you follows 0.75 s, holds 0.75 s |
| shot | **75 damage** (2.7 times a thin lance), half-width 7, instant |

Answer: boost as the line holds; or **hit the Guard with 120 damage while it glows and the shot is lost** (counted as fired, before
a mirror's share, mirrors or hull); or stay within 350 of the Lancer, where it guards instead. This is also the best time to hit any of the three.

**How it catches and sends it.** It turns so that the face of the cheek on the Lancer's side halves the angle between the Lancer and
you, as a mirror must: the shot comes in off the Lancer, leaves off the same face toward you. Of the two ways to do that it takes
the one that turns its bow away from you, so its side and back open as it glows. If the angle at it between the Lancer and you is
over 125°, it first steps aside (taking up to 2.2 s, not 0.8). With that cheek broken it uses the other.

The range is tested only as it starts. The Lancer lays no thin lance meanwhile (its clock runs on, so one may follow at once); a rejoin waits for it; the Lancer or Guard dying or
being stunned cancels it.

**As each dies.**

| Dead | Lost | Left |
|---|---|---|
| Guard | all cover, the mirrors, the boosted shot | two bare guns |
| Lancer | the thin lance, the boosted shot | the Splinter, still covered |
| Splinter | the fast fire | the lance and boost, covered |
| Lancer and Splinter | | **the Guard alone rams**: it drives at you bow first, V forward, every 4 s (0.8 s glint, then 150 a second along the line to your lead point without turning, one 40 hit); as it goes by, its back is to you *(Ruling: otherwise the last third is a target that does nothing)* |

**Every weapon against the mirrors** (locked or apart):

| Weapon | On a cheek's face | Anywhere else (back, deck, belly, the other ships) |
|---|---|---|
| Bolts, pellets, darts, acid, arc, beam carbine, rail and mass driver slugs, ricochet (all projectiles) | bounce back; the cheek takes a quarter; no pierce, leap or second bounce | full |
| Your lance | passes through, full damage, to the cheek and the ship behind | full |
| Missiles | full damage to what they strike: the Guard in the way takes it, **that is its cover** | full |
| Flak, mines, pods | full; a blast reaches round the Guard | full |
| EMP and stuns | stun whichever ship they catch, as today's shards: a stunned Guard cannot move or boost | |

Your wingmen may shoot any of them; the mirrors turn their bolts too.

**Targeting** *(Ruling)*: three marks, named `SPLINTER`, `LANCER`, `GUARD`, on screen and radar. **A covering Guard does not steal
the bracket** from the ship behind it: the bracket moves to the Guard only when you aim nearer the Guard than that ship by the usual
rule, or cycle to it. A missile lock on a covered ship holds. One boss bar; while apart, the thin strip under it shows the time
until they join. **Its end:** the last ship shatters in place.

**Measured in the build:** its times and what it does are in Built, PR 9. **Measured before it**, every order of killing the three (2,000 hull, the hardening above; two cheeks of 75, mended at the parting; the Guard
as a stand-in: the pilot never flanks, a cheek takes a quarter of each hit, the covered ship is safe 6 s in 9, after that its hits
go to the Guard): **31 to 49 s** with the upgraded loadouts, stock 84 to 95; Guard first 37 to 49, stock 94 and 95. A line shot of
each kind, 0.3 s to react, 100 tries: one who never reacts is hit by every one, one who boosts across by 0 to 3.

**Measured, together** (a minute in each phase, the thick lance and the Splinter's two volleys as written): a pilot who never
dodges, stock, is hit by every lance and loses 671, 889, 1,183 hull (413, 612, 960 without the Splinter); upgraded 429, 620, 960
(the Splinter hardly touches it). A good pilot, who boosts across a held line and does nothing about the crystals, loses no hull,
stock or upgraded (at most 16 a minute off the shield), and is hit by no lance. The fight's limits pass, so the Splinter is not
slowed.

# 6. The Ovarch

**Stays:** plates and glands, shoals, eggs, the burst ring from its sac, the shed, its hull and phases. No plate or gland need be
broken to win (the hull takes 40% behind them). **Goes:** the sweeping stream and the lone lob on its clock. **New:** acid in
arrangements, about twice as often.

Each glob flies at 180 to its own marked point (at most 650) and bursts there: today's lob's damage 10, blast 18 and 6 s fuse.
Shapes lie in the plane square to the line from the maw to your lead point. From the moment one leaves, **a thin dim green ring
marks where it will burst** (as the Carrier's flak rings), so each shape can be read before it lands. *(Ruling)*

| Arrangement | Shape (gap) | From | Read | Answer |
|---|---|---|---|---|
| **Single** | one, led; today's seven-puff cloud | 100% | one ring ahead | turn off your path |
| **Fan** | five across your path (30) | 100% | a row of rings | turn square to the row, up or down |
| **String** | six, 0.22 s apart, each led afresh | 100% | rings stepping after you | keep turning one way; do not double back |
| **Ring** | eight round your lead point (45 out), **middle safe** | 60% | a circle of rings round your course | hold your course through it |
| **Curtain** | a 4 by 3 grid less a 2 by 2 gap (30) | 30% | a wall of rings with a dark gap: left, middle or right, top or bottom, never the same column twice | fly for the gap, boost |
| **Jets** | three straight jets 0.4 s apart, line shots: follow 0.5, hold 0.5, burn 0.5, half-width 5, 25 each | 60% | the maw lights, a line | change course as each line stops |

- **One every 2.2 s, then 1.9, then 1.7** (today a lob every 4, 3.5, 3.5), drawn from those open, **never the same twice running**.
- The burst ring stays (every 14, 11, 9 s): nothing is started that would not finish before its sac swells (2.5 s before), nor until
  its wall has gone. The arrangement clock holds meanwhile; births and eggs are unchanged.
- **At most 24 of its globs fly at once** (today 16, shared with the Leviathan): an arrangement that would pass it waits.
- Arrangement globs each leave **one** puff (radius 18, the Leviathan's glob's), only the single leaves seven, so the cloud's pool
  of 64 is not raised. Cling and drain as today.
- **Frame cost, measured** on the real GPU (High, 1728 by 1000, ratio 2, the Ovarch at 290): 5.2 ms as it is; with 24 globs and 24
  puffs 5.3; with 24 globs and the full 64 puffs 5.4. Budget 12.
- **Glands** still feed the burst ring's quarters only. With fewer plates nothing about the acid changes.
- **Its end, targeting:** as today.

The numbers above for spacing, damage and cadence are **guesses**: the build flies them against the Ovarch's bands.

# 7. What each hull must carry

| Boss | Where | Needs drawing |
|---|---|---|
| Ironmaw | bow split left and right, hinged, with a furnace and crushing edges inside; a blade launcher on each side of the prow (no saws or arms: the drawing's cutters come off); six banks down the spine, railgun on its back; three machine sockets; a gear each for the two launchers and the jaws; belly vents | bow shut, open, wide and slammed; launcher idle with its rack full, spinning up, firing, reloading, jammed, broken off; a small blade in flight and buried in a rock; molten gouts and threads |
| Maelstrom | black ball forward of the hull; three arms hinged at their roots (one up, two low), a clamp on the inner face of each root, covered when shut; six turrets on turning rings with barrels that raise (5° below the deck to 88°, at §4's smaller size), decks facing: shoulders up 15° out, flanks out 14° up, belly down 15° out. No casemate, hood or arm may stand in a turret's near line | arms shut, open, loose; orbs (circling, drawn in, lit rim); beam and its line; ball tearing free. Arm solids must move with the arms |
| Prism | as `prism-look` draws it at cf2e1a1f (being refined there): the Lancer through the middle; the Guard round it, two mirrored cheeks in a V facing forward, a bridge between, bare back; the Splinter over the stern, its wings shutting the Guard's back, its drum of short barrels on its face | apart: the three told apart at 450, and **the Lancer a warship of its own, not a needle** (fins, radiators or side engines unfolding as it leaves; no number changes unless its hit shape grows); parting and joining; each cheek broken; the Guard venting (back to you), banking and glowing; the Splinter's volley while joined |
| Ovarch | four plates with a gland under each; the sac (bays); maw gun forward | maw lit, a glob's ring mark, jets, the curtain's gap |

Drawn by `docs/drawing.md`: into the ship kit, shelf parts before new ones (`foldingArm` or `ram` for the Maelstrom's arms and the
bow's hinges, `capacitorBank` for the Ironmaw's banks; a boss's own weapons are its own), shown with `scripts/studio`, and clean by
`modelcheck` (nothing shoots into its own parts). The approved drawings are in `docs/mockups/` on branches `ironmaw-look` and
`boss-looks-three`; the hull PRs bring them in.

# 8. Sounds, in words, and the few words on screen

| Boss | Sounds |
|---|---|
| Ironmaw | bow: hydraulics and a deep draw of air; furnace: a rising roar, then a wet crack; launcher: a short rising shriek, three flat clacks, the rack's ratchet |
| Maelstrom | arms: heavy gears; orbs drawn in: a reversed rush ending in silence; lines: one low tone, with a ragged crackle for each wild one; beams: a flat heavy hum, no rise and fall |
| Prism | facets ticking before a spread; thin lance: a glass note; thick: the same, an octave down; boost: two notes climbing, and a sour crack when broken |
| Ovarch | each arrangement its own gulp (one; a quick five; a long rolling six; a swallow for the curtain); jets: a hiss |

One comms line a fight each: "Blade launchers on both sides. They have to reload." / "It's drawing the orbs in. Beams next." / "The
mirror ship only covers one at a time." / "Read the rings before they burst." The bar's phase notes: none new but `SPLIT`.

**The middle of the screen** (`src/ui/messages.js`): the warning is the thing itself (line, ring, glow). Centre cards only for the
Ironmaw's `RAIL CHARGING` (as today) and the Prism's boosted shot *(Ruling: 75 damage)*. **The thick lance loses today's `LANCE
CHARGING` card** *(Ruling: it comes every 3.5 to 4.5 s)*; beams, jets, arrangements, blades and jaws have none. A wingman's warnings
are comms lines (`RAIL SHOT ON TALLOW`, as built).

# 9. Who each attack goes for, targeting, saves and pay

**The rule is the one built**, `src/sim/bossquarry.js`. A small gun picks for itself (`pickGunMark`, every 1.5 s: whoever weighs
nearest, you favoured, and whoever is hurting the boss). An aimed attack takes a mark as its warning may start (`markFor`), holds it
to its end (`held`, `holdMark`), tells it on its event (`forMate`), then `restAfter` and `spend`: **you three times in four, a
wingman one in four, and a wingman whenever you are out of reach**, on top of yours. With no wing nothing is chosen or drawn, so the
solo numbers above stand.

| Boss | Attack | How | Who, with a wing |
|---|---|---|---|
| Ironmaw | rail | `markFor` `rail` (as today) | you, sometimes a squadmate |
| | pull and spit | `markFor` `spew` (the spit's, as today): the bow's "within 350 and 60°" is asked of the mark | the bow opens at its mark; the pull drags whoever is in the cone |
| | jaws | `markFor` `jaws`, `may` = before the bow, held through the 1.2 s tell | **whoever is nearest the bow, favouring you** *(Ruling)*; the slam hurts everyone in the cone |
| | blades | `markFor` `blade`, each launcher for itself, **one mark a burst**, held from spin-up | **one aimed big attack** *(Ruling)*: all three at one ship, warned |
| | machines' waves | not marked | all round: everyone |
| Maelstrom | turrets | `pickGunMark` | near or hurting it, you favoured |
| | orbs | `markFor` `fling`, one a string (today's flung debris) | you, sometimes a squadmate |
| | aimed beams | not asked | **always yours** |
| | wild beams | `markFor` `wild`, once a volley that has any; no `restAfter`, the breath keeps its clock | a squadmate's: up to three wild ones are laid on them, still clear of your door and your way to it |
| Prism | Splinter, apart or joined | `pickGunMark` | near or hurting it, you favoured |
| | thin and thick lance | `markFor` `lance`; a squadmate only within 70° of dead ahead (as today) | you, sometimes a squadmate |
| | the lone Guard's ram | `markFor` `ram` | you, sometimes a squadmate |
| | boosted shot | not asked | yours: your distance starts it |
| Ovarch | arrangements | `markFor` `lob`, one mark an arrangement, held from the first ring | you, sometimes a squadmate |
| | jets | `markFor` `jets`, one for the three, within 70° of dead ahead | you, sometimes a squadmate |
| | burst ring | not marked | all round: everyone |

**Anything drawn in space hurts whoever is in it** *(Ruling)*, player or squadmate: beams and jets, blades, orbs, every glob's burst
and puff, the burst ring, the machines' waves, the slam. Today the burst ring (`stepSac`), the Ironmaw's machines' waves
(`emitWave` with no side) and the jaws (`slam`) hurt only you; their builds change that for these bosses alone (the Prism has no
ring). Each at most once a ship where it hurts you once. **The burst ring's swell also counts as a warning for a squadmate in its
reach** (`warned`), or the wing, which jinks only at what is lit for it, would stand in every ring.

Honest targeting as is, with the additions in §3 and §5. No boss is added or removed: weights, first sectors, pay and the Tab keys
are as they are. The Prism's `shard` role becomes `splinter`, `lancer`, `guard`, listed in its `shatter`; their `POINTS` split what the shards' did. The
guide's entries for the four and their parts are rewritten. The release that carries them is a **minor** version.

# 10. Tests

- Each boss's fight and time tests as §2. The harness's good pilots learn: get across a blade burst and out of the bow's front; fly
  for the beams' door; boost as a line stops; fly round, switch, or wait out the Guard's vent; read the rings. A heedless pilot
  changes nothing.
- `tests/curvekit.js` `bossSoak` takes the Prism's apart share (now 60%) as hardening, not plain hull. No limit moves; if one fails,
  the boss's numbers change.
- Line shot: follows, holds, never turns, hits once, a rock stops it. Arrangements: data only, never the same draw twice.
- Launchers: three blades straight, none after a jam or a break; a blade hurts once within 3.5 and your ship's radius, stops in a
  rock, fades at 420; none leaves within 13° of dead ahead while the bow is open; no `saw` role, catch or curve left.
- Never force one way: **each of the six orders of the Prism's three** finishes within its time band, upgraded and stock (stock
  under 150 s); **each playable ship, stock**, beats each of the four within 150 s; and a pilot who ignores every part still wins.
- Maelstrom turrets: from 200,000 directions none is out of all their reach while they stand; in the built fight, from a shell of
  points at 300, at least one has a clear line.
- Maelstrom: over many volleys, every count, every arm whole or broken, no beam passes within its half-width of an arm's solid from
  the first line to the last beam; its heading does not change in that time; nine orbs circle again once the arms are shut.
- Maelstrom: over many draws each stage's odds come out as the table, and no count outside its stage's row is ever drawn; at every
  count the door is open and no line crosses it or the way to it; wild beams stay 70 to 220 out and inside the cone; the same seed
  draws the same volleys; no well, zone or collapse left.
- Each boss with a squadron: a player parked 900 off who never fires does not win through it (the boss still stands after 150 s);
  squadmates are sometimes meant by a big attack, the player mostly; with no squadron nothing changes.
- Prism: covers only the bracketed ship, bow to you; uncovered while moving and venting; each cheek breaks under any gun and is
  mended at the first parting; its back never bounces; the boosted shot leaves the cheek toward you from any bearing; joined, the
  Splinter's two volleys a gap, none arriving in a lance's hold or burn; 120 damage cancels the glow; lock again only with three
  alive; each weapon of the table; a covering Guard does not take the bracket.
- Ovarch: never more than 24 globs or 64 puffs, over six seeds. `gpuframe` with a full arrangement, under 12 ms; step tests
  unchanged.
- §2's targets, in each fight file.
- No violet line is left in the air from the step its beam comes; no attack sweeps (no `sweep` in the four's fights).
- A blade thrown never comes back; a rack shows nine and three fewer after a burst.
- `tests/bossquarry.test.js` follows §9: a warning for a squadmate names one and puts no card up; the ring, the waves and the slam
  hurt a squadmate in them; with no wing the fight draws nothing.
- New sounds go in `tests/tools/soundcatalogue.js`.

# 11. What was not flown

No person has played any of it. Flown: the beam counts and line shots against the sim's own flight; straight blade bursts through
the Ironmaw's fight test; the Maelstrom and Prism times (the Prism's six orders with a stand-in for the Guard); the Prism's joined
phases with a rough thick lance and the Splinter's volleys; the acid's GPU cost. **Not flown:** the launchers' spin-up, swivel and
breaking; the Maelstrom's and Prism's damage bands; its turrets' new mounts; the arms' moving solids; who the attacks go for; the
13°; the orbs, the Splinter apart, the boosted shot, the cheeks' real arc, the Guard's flight, the lock-together, the arrangements,
the bow cycle; any stock ship but the Wayfarer. §2's targets for the new fights are aims: only today's fights have been measured.

# 12. Build, in small PRs

Still nine. Each boss's new fight goes in its own file, `src/sim/<boss>fight.js` (as `arsenalfight.js` and `stormfortfight.js`), and
its hull in `src/gen/warships/`, which keeps the shared files' edits to a few lines.

| PR | What | Needs first | Shared files |
|---|---|---|---|
| 1 | Line shot, arrangements, their beam pool and lines | nothing | `world.js`, a few lines; `render/ordnance.js` |
| 2 | Ovarch's hull | worn metal | drawing and plan only |
| 3 | Ironmaw's hull, bow shut (the saws drawn until PR 7) | worn metal | drawing and plan only |
| 4 | Maelstrom's hull, arms that can be posed but stay still | worn metal | drawing and plan only |
| 5 | Prism's four hulls | worn metal | drawing and plan only |
| 6 | **Ovarch fight**: arrangements, rings, jets; sweep removed | 1, 2 | fight files below |
| 7 | **Ironmaw fight**: launchers and blades, bow, molten look; saws and the return removed | 3, the Arsenal's course | fight files below |
| 8 | **Maelstrom fight**: beams, orbs, breath, arms' moving solids; pull, horizon, collapse removed | 1, 4, the Arsenal's course | fight files below |
| 9 | **Prism fight**: three ships, the Guard, the boosted shot (`src/sim/prismfight.js`, over `shatter.js`) | 1, 5 | fight files below |

**Side by side:** PR 1 and the four hulls, five at once (the hulls share only a line each in the plan and view lists). The fights
all touch `ai.js`, `world.js`, `boss.js`, `ui/messages.js`, `tests/fightkit.js` and `tests/bossquarry.test.js`, in different places:
**two at a time at most**, the second to merge taking main in. PR 6 first: it answers the owner's "weak", and needs no other build.

**From the other builds.** The Arsenal's (`arsenal-course`): the upright turn, and it edits `ai.js`, `world.js` and `course.js`, so
PRs 7 and 8 wait for it. Worn metal (`worn-metal`): the wear the hull PRs draw with; if it slips, a hull PR ships clean and takes
the wear later. The Carrier's (`carrier-boss`): **no code**; it edits the same shared files, so take main in after it lands.

Each PR carries its boss's words, sounds, guide entry and tests, and a `changes/<branch>.md` fragment. A hull PR may ship before its
fight; the old fight must work on it.

# Built

## PR 1: line shots and arrangements (`ovarch-lines`)

- `src/sim/lineshot.js` (`sim.lines`, at most 32 at once) and `src/sim/volleys.js`. Nothing fires either yet.
- *(Ruling)* Drawn by `render/lines.js`, which already draws the other aim lines and held beams, not by `render/ordnance.js`.
- *(Ruling)* A shot that does not burn hurts as it fires and is drawn 0.2 s more. A shot goes with the ship that fires it.
- *(Ruling)* `volleys.js` holds the five glob shapes; the jets are line shots and come with the fight, as do the sounds.

## PR 2: the Ovarch's hull (`ovarch-hull`)

- `src/gen/warships/ovarch.js`, `src/render/ovarchview.js`. One size, 73 from its middle to its prongs' tips (the
  approved drawing's; the creature was 59 to 67), one paint, no worn metal.
- The sac point is under it now, so its burst goes out from its belly and its brood leaves downward and aft.
- Its belly doors part before a birth; its sacs stand out green before a burst; the studs along its prongs are the maw
  lit. It breaks into three.
- *(Ruling)* Its hull is 1,420 (was 1,500). The bigger ship lasted about 5 s longer under the same guns, past the 60 s band
  for one loadout; with this a stock ship takes as long as before and every loadout is back in its band.
- `ringwork.js` `panel` wound its two end faces inside out; fixed, which also shows them on the Storm Fort.

## PR 3: the Ironmaw's hull (`ironmaw-hull`)

- The hull is drawn as version 2 of the mockups (`src/gen/warships/ironmaw.js`) and planned from there: hit boxes, mounts,
  the rail's trunnion. It stays a kit ship, so its parts, breaking off and wreck work as before; its drawing is built a
  slice at a time (no slice longer than the Dreadnought's longest).
- A drawing slip in `gen/warships/ringwork.js` (a panel's ends wound inside out) is put right; the Storm Fort's panels
  use it too.
- **Worn metal** (`render/worn.js`) is now open to a boss of the kit's (`BOSS_WEAR`). Its paint is its own cool gunmetal and
  dark rust, matched to the approved drawing (it gives off 0.4 of it, its edge a cool one, its lamps and its parts' no
  brighter far off). *(Ruling)* It reads L* 26, 25 and 21 by `modelcheck`, between the drawing (20, 21, 12) and the
  warships' 32, 32 and 25.
- **Until PR 7:** the old fight is unchanged. The bow is shut and only parts a little as the jaws tell their slam. The two
  saws are drawn on arms at its bow, the launchers stand loaded and do not fire.
- **What moved:** the parts sit on the new hull's mounts; the gun on its back turns where the rail did, and now looks
  down 8 degrees (was 20), so its barrels clear its own deck ahead. Depressed and aimed aft they can still pass through
  the banks' tops, and its armoured belts aft stand a little outside what is hit.
- **Danger** (sector 8, a minute, pilots circling at 36 distances from 205 to 555 off, three phases): damage taken 560
  against 578 before, hull lost 282 against 307, rail shots landed 3.10 of 4.33 against 3.26. Single distances swing
  far either way (a tiny change to the hull sends a fight another way). The bands in `tests/ironmawfight.test.js` hold.
- **Cost:** 28,322 triangles near and 19,188 far (were about 14,500 and 10,200). On the GPU at 1728 by 1000, ratio 2: High
  5.7 ms a frame before and after, Low 1.2, also with the ship filling the view. The owner's budget is 12 ms.

## PR 6: the Ovarch's fight (`ovarch-fight`)

- `src/sim/ovarchfight.js`: its brood, its clutch, its burst ring and its acid. The sweeping stream and the lone lob are gone.
- *(Ruling)* The numbers flown against its bands: a glob's hit 6 (spec §6 guessed 10), one arrangement every 5, 1.8 and
  1.4 s by phase (guessed 2.2, 1.9, 1.7). The jets are as guessed.
- At sector 8 a pilot who never dodges loses about 920, 1,450 and 1,620 hull a minute by phase; one who reads it takes
  about 40, 59 and 85 damage and loses no hull. §2 asks for at least 30, 45 and 60.
- Its puffs lie on your wing as on you (§9); a squadmate's glob shapes and jets are told in the comms.
- *(Ruling)* The test pilot who reads it now reckons on every ring, stopped jet and cloud at once, and turns only as far as
  it must to stay out of them.

## PR 4: the Maelstrom's hull (`maelstrom-hull`)

- `src/gen/warships/maelstrom.js` and `maelstromgun.js` port the approved drawing (`docs/mockups/maelstrom-look/`, branch
  `boss-looks-three`) as a warship; `src/render/maelstromview.js` draws the ball, its crackle and its end. 100 across its
  radius as the sim flies it (the debris and the horizon are where they were); about 236 from arm tip to engines.
- The fight is today's, unchanged: the pull, the horizon, the flung rocks and the turrets' gun. The black orbs, the beams
  and the arms' opening are PR 8. The arms can be posed; they stay shut until then, and a broken clamp's arm does not hang
  yet.
- *(Ruling)* The clamps are saddles through their arms, as the drawing has them, seen and hit from outside; §7's "covered
  when shut" (and its taking half) is PR 8's.
- *(Ruling)* The flank turrets' rings stand 0.3 hull units further out and the shoulders' 0.25 higher than drawn, and the
  belts' tail is shorter, so no barrel passes through the hull at any turn or raise (checked on the drawn shape).
- With the arms swung out 46° nothing of them comes within a beam's half-width of the ball's way out to 70° off the bow,
  nor hanging at 66° (checked on the drawn shape).
- Removed: the old arcs' drawing (`maelstromDesign`, `clampDesign`, its disc in `actors.js`). One test went with it: a
  bolt straight at the old core curved off it; the new hull is too broad for that to mean anything, and the clamp's test
  still holds the pull.
- *(Ruling)* The clamps are hit a little proud of their saddles (19 half across and out, 16 along, was a ball of 6.5) and
  the arms' solids are trimmed round them, so that they can still be hit past the arms: the fight harness's ace breaks
  3.5, 5.5 and 2.8 parts a minute by phase (today's 4.5, 5.5, 3.3; the band is 2). What it loses to the fight is as
  before. Scripted kill times at sectors 8 and 12 are within a few seconds of before.
- Its turrets now bear on a ship level with it, which the old arcs' top and belly guns could not.
- Measured: half its hull over L* 43 (rose), 42 (blue), 37 (dark); 6.8 ms a frame on High and 55 draws, against 6.5 ms
  and 91 before.

## PR 7: the Ironmaw's fight (`ironmaw-fight`)

- The fight is `src/sim/ironmawfight.js`. The saws, the returning blade, `blade.test.js` and the intake that always pulled
  are gone. Each launcher is a part with its own drawing, rail, rack of nine and jam.
- **The bow** pulls and is wide as §3 has it, and its hit boxes swing with it. *(The coordinating session's ruling)* Its pull
  starts within **300** of the maw, not 350: at 350 the close band fails in phases 1 and 2.
- **The launchers.** *(Ruling)* A mouth swivels from 15° inward of dead ahead to 195° round its side, and 80° up and
  down; aimed astern or steeply it runs out on its arm, so nothing leaves through the hull. With the bow parted, a blade
  spins up behind it and leaves as the halves shut; a blade spun up waits, screaming, for a clear line and a laid rail.
- **The rail** tips down to 30° (the hull's PR had 8). Nothing through its own hull: a full charge whose shot would cross
  it waits, unlit, till it would not. So dead ahead and astern it fires no steeper than about 10°; abeam it reaches the
  whole 30. Low ahead is the spit's, and it turns its front onto you.
- A launcher breaks off a blade it has spun up when its mark has been out of reach or swivel for 2 s, or a stun lands.
- A blade is straight, led along the turn you are flying. It hurts the first ship it meets and shatters. The first burst of
  a fight is told of in the comms, and a squadmate is named when a burst is meant for them.
- **"Close is deadly" in phase 2 is 1.7 times**, the owner's figure of 25 December ("Yes with 1.7x for the middle part");
  phases 1 and 3 keep twice. Phase 2 is measured over seeds 1 to 30 (`tests/ironmawclose.test.js`): the strafer at 250
  loses 617 hull a minute against 356 at 450, 1.73 times. It is not 2 because close in usually only one launcher bears;
  §3's figures were flown with no swivel limit, hull block or bow clearance.
- **Danger** (the measure of PR 3): damage taken 672 a minute against 578 before the new fight, hull lost 417 against 307.
  A good pilot loses at most 10 hull a minute in every phase.
- **Stock ships** at sector 8 win in 78 to 145 s by their quickest way (`tests/ironmawends.test.js`). The scripted pilot
  cannot fly the side ships that fire by themselves (Mattock, Shepherd, Ironclad), here or before this change.
- **Cost:** with its launchers 28,250 triangles near and 18,976 far. The frame was not measured again.

## PR 5: the Prism's hulls (`prism-hulls`)

- `src/gen/warships/prism.js`, `src/render/prismview.js`: four hulls. The locked ship, 201 from its middle to its lance's
  tip, and its three: the Lancer (171), the Guard (98) and the Splinter (101). One paint, worn metal. Each of the three is
  the very part that is in the locked ship, and parts from where it lay in it. The crystal prism, its shards and its plates
  are gone, as is the crystal paint.
- The mirrors are polished, bolted steel: a new face of the warship shader (`warship.js` `STEEL_HEAD`), which shows a
  band of the sky and the lance's light. One on each side of the bow; the lance's tip, the back, the keel, the flanks behind
  the bow and the stern are bare.
- The lamps brighten with the lance. As the three part, the Guard's yoke swings open off the Lancer, and the Lancer unfolds
  its radiators, then its engine pods and its bridge; to lock, it folds first. Each of the four breaks into three.
- **How three hulls fit a fight of three like shards.** The rules stay: the `shard` role, its health, its lance, the fuse.
  Only each one's form, size and lance's place are its own. The three plans, the berths (`plan.apart`) and `berthOf`
  stay for PR 9; the Guard's and the Splinter's thin lances are the part it throws away.
- The Lancer's lance leaves its own muzzle, the Guard's the lamp under its chin, the Splinter's its long middle barrel.
- *(Ruling)* Two mirrors of 675 hull, not three plates of 450: the bow has two sides. The total is as it was.
- *(Ruling)* The mirrors break off as it comes apart, as the plates did, so the Guard flies with a bare bow until PR 9
  gives it its cover.
- *(Ruling)* Once one of the three is down the others never lock again (§5 as approved; before, they fused without it).
- They come together at rest, each turned just as it lies in the whole, so they lock in about 6 s wherever you are.
- *(Ruling)* It stands off by its lance's mouth, not its middle, so the lance starts as far from you as it did. The lance's
  arc now rides with its mouth, for the Dreadnought too: the long hull's mouth moves as it turns.
- *(Ruling)* Its hull is 2,700 (was 1,700), its lance turns 58° a second (was 55) and a ship's 46° (was 60). It is far
  bigger and no longer hides behind its plates, so it lost its health sooner; with these it lasts as long as it did.
- Scripted pilots' seconds to kill it, sector 8, before and now (band 30 to 60, stock under 150, spread at least 1.2):
  Pulse 38, 38; Rail 36, 39; Needle 40, 42; Arc 39, 39; Ricochet 36, 39; Scatter 37, 37; Beam 35, 39; Acid 36, 35; rail and lance
  32, 33; driver and lance 32, 32; half bought 46, 48; stock 88, 82; spread 1.25, 1.32.
- The harness's average pilot loses 418, 627 and 777 health over three seeds (before: 418, 627, 741); the ace 0, 0, 86 (0, 0, 129).
- Those kill-time pilots, who fly at its face, lose less than before (stock 784, was 1,656): much of the old figure was their own shots
  coming back off plates that covered the whole face. That is what "never a mirror over every way in" costs; PR 9's boosted
  shot is what makes the mirrors bite.
- In the built game at 1728x1000 and ratio 2, High and Low: locked 6.3 and 1.5 ms a frame (before 6.2 and 1.1), close by 6.3 and
  1.5 (6.1 and 1.1), apart 6.2 and 1.4. The budget is 12 ms. Draw calls, High: 49 (56).
- Found on the way: since the odd enemies' new looks (#422) drawing a shard threw an error, so the old Prism's three never
  appeared. They are drawn as warships now, which cures it, and a test draws them.
- Pictures: `docs/mockups/prism-look/built.jpg`, `docs/mockups/prism-look/beside-today.jpg`.

## PR 8: the Maelstrom's fight (`maelstrom-fight`)

- `src/sim/maelstromfight.js`: its breath, its helm, the volleys (`layVolley`, pure and seeded), the arms' solids and clamps
  moving with them, and a clamp's half. `debris.js` holds the orbs (drawn in, refilled as the arms shut),
  `render/darkbeams.js` the beams, `render/debris.js` the orbs.
- Removed with the pull: `zones.js`, `collapse.js`, their view and tests; the swirl, pulse, shot bending and `bentLead` of
  `wells.js`; the `wellSurge` sound; the show pilot's zone dodge.
- Who each attack goes for is as §9 has it.
- *(Ruling)* The arms swing out as the breath opens and take 1 s, the clamps' share growing with them from half to whole.
- *(Ruling)* A volley is laid at your lead as it stands; a lead too far off the bow is drawn in toward it, its distance
  kept, so that no beam leaves more than 70° off the bow (where the arms stand).
- *(Ruling)* A volley is never laid nearer the ball than 100 (`LEAST`): nearer, its ring would stand out past where
  its arms are.
- *(Ruling)* While you keep behind it, it flings every 5 s (`BREATH.again`) and its orbs are made up again each time, so they never run out. Flung
  faster, the pilot flying for the door lost 12 to 28 hull in the last phase, past the 10 allowed.
- *(Ruling)* The knee is 0.022 (from 0.028): with its bow on you and no pull, a fully upgraded Ricochet beat it in 27.7 s,
  under the band's 30. No band moved. The hull is unchanged.
- Measured at sector 8, a minute a phase, by phase 1, 2, 3. Never dodging: hull lost 635, 902, 1,071 (was 0, 8, 233),
  taken 992, 1,239, 1,458 (was 330, 404, 490). Flying for the door: hull 0 each, taken 114, 130, 180 (was 0 hull, 18, 13,
  39 taken). That is about three times today's on a pilot who never dodges, most of it the orbs: the spec sets floors
  only. `tests/maelstromfight.test.js` holds the floors.
- Times: the ten full loadouts 30 to 60 s at sectors 8 and 12, a stock ship under 150.
- GPU: 6.2 ms a frame on High with a last-stage volley burning (`gpuframe` scene `maelstrombeams`).

## PR 9: the Prism's fight (`prism-fight`)

What was built is §5 as it now reads. The fight is a file of its own, `src/sim/prismfight.js`; the swept lance, the `shard` role
and its lance, and the mirrors flying off are gone.

- *(Ruling)* **Hull 1,620** (2,700 on the built hulls), hardening knee 0.0425, no free share, **mirrors 48** each. Settled by the
  kill-order table below: with 1,700 and 0.044 the Scatter took 60.7 s in one order, and the lowest was 30.3.
- *(Ruling)* The Guard steps aside to boost when the angle at it is over **125°**, not 120, and takes up to 2.2 s to be in place.
  The bracket hands over to a covering Guard only after 0.6 s of being nearer your aim, so its cover does not steal your target.
- *(Ruling)* A joined volley must be clear of the next line's hold by 0.15 s. The second one comes sooner when it must (never
  under 0.55 s after the first) or not at all.
- *(Ruling)* The vent is 3 s from when it starts to swing out. A boost that falls due in a vent keeps its beat and goes after it.
- *(Ruling)* A mirror broken as the Guard boosts breaks off the shot, as 120 damage does.
- *(Ruling)* The Lancer lays no lance of its own while the boosted shot is under way. Its clock runs on, so its next may follow at once:
  held as well, phase 2 took less off a pilot who never dodges than phase 1.
- *(Ruling)* A ram is one hit: whoever the charging Guard pushes along takes no crash from its hull besides.
- *(Ruling)* The Lancer's thin lance goes for a squadmate only within 70° of dead ahead. The first thick lance is 0.8 s after
  they lock.
- *(Ruling)* The last Guard's ram ends by the distance it went, so a rock or a planet that holds it ends it too.
- **How cover comes out:** of the time apart, the Guard covers 15 to 37%, boosts 17 to 42%, vents up to 12% and is on its way for
  the rest, by the pilot.

**Seconds to destroy it**, by the order its ships go down (S Splinter, L Lancer, G Guard; the median of three seeds;
`npm run remote -- bossfights --branch <b> -- prism --orders --taken --sector 8`). Band 30 to 60, stock at most 150:

| Sector 8 | pulse | rail | needle | arc | ricochet | scatter | beam | acid | rail, lance | driver, lance | half | stock |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L G S | 43 | 38 | 48 | 45 | 39 | 50 | 46 | 50 | 37 | 42 | 52 | 118 |
| L S G | 39 | 34 | 44 | 45 | 39 | 48 | 44 | 46 | 34 | 36 | 49 | 116 |
| G L S | 49 | 38 | 48 | 57 | 42 | 48 | 53 | 53 | 41 | 42 | 57 | 104 |
| G S L | 45 | 37 | 49 | 55 | 42 | 45 | 48 | 48 | 41 | 38 | 54 | 117 |
| S L G | 43 | 35 | 45 | 53 | 38 | 51 | 42 | 45 | 33 | 38 | 45 | 110 |
| S G L | 44 | 35 | 45 | 53 | 38 | 51 | 42 | 45 | 33 | 37 | 46 | 110 |
| *Before* (three alike) | 38 | 39 | 42 | 39 | 39 | 37 | 39 | 35 | 33 | 32 | 48 | 82 |

| Sector 12 | pulse | rail | needle | arc | ricochet | scatter | beam | acid | rail, lance | driver, lance | half | stock |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L G S | 44 | 40 | 52 | 52 | 38 | 53 | 48 | 49 | 38 | 42 | 51 | 139 |
| L S G | 42 | 38 | 45 | 52 | 37 | 50 | 48 | 46 | 36 | 43 | 50 | 134 |
| G L S | 50 | 43 | 51 | 59 | 39 | 59 | 54 | 55 | 46 | 45 | 63 | 119 |
| G S L | 48 | 44 | 52 | 58 | 39 | 55 | 54 | 53 | 45 | 46 | 60 | 122 |
| S L G | 42 | 39 | 51 | 54 | 40 | 50 | 45 | 50 | 34 | 38 | 51 | 145 |
| S G L | 42 | 39 | 48 | 54 | 40 | 48 | 45 | 50 | 34 | 38 | 54 | 133 |

Spread 1.35 to 1.61 (1.32 before). The half-bought ship has no band. The lowest is 33 s (rail and lance, the Splinter first), the highest 59 (Arc and Scatter, the
Guard first, at sector 12).

**Damage a minute** by phase, a stock ship at sector 7 (`tests/prismfight.test.js` holds the "before" as floors):

| | Never dodges: hull | taken | Dodges: hull | taken |
|---|---|---|---|---|
| Before | 31 / 283 / 360 | 431 / 646 / 763 | 0 / 0 / 0 | 0 / 0 / 132 |
| Now | 977 / 1,051 / 1,152 | 1,081 / 1,251 / 1,352 | 0 / 0 / 0 | 5 / 70 / 82 |

A pilot who never dodges is hit by nearly every lance; who dodges, by none. For its neighbours at sector 8, the same: Ovarch 910 / 1,451 / 1,615
taken, Ironmaw 222 / 357 / 373.

**With three squadmates**, four seeds each at sectors 8 and 12, at most 240 s (`tests/tools/bossquarry.mjs`), before and now:

| You | It falls | Hull left on it | Mates lost a fight | Damage on them | Damage on you a minute |
|---|---|---|---|---|---|
| sit far off | 0 of 8, 0 | 96%, 94% | 0, 0.9 | 449, 960 | 367, 843 |
| hang behind them | 0, 0 | 85%, 77% | 0, 1.5 | 546, 1,196 | 259, 756 |
| sit still | 0, 0 | 99%, 93% | 0, 1.0 | 487, 620 | 390, 891 |
| fight, average | 8, 7 | 0%, 4% | 0, 0 | 161, 175 | 1,592, 2,023 |
| fight well | 8 in 112 s, 8 in 78 s | | 0, 0.1 | 152, 218 | 2,010, 2,290 |

- *(Ruling)* **Crystals are 4 each, not 5.** At 5, a whole volley from within about 110 was 123 at sector 12: more than a level 3
  Wayfarer's whole hull (117) at once, and all four of the average pilot's fights there were lost to it. At 4 it is 86 at sector 7,
  99 at 12 and 115 from 20 on. That pilot now wins three of the four; the one lost was a whole volley and another hit in the same
  instant, with no shield. No volley takes a ship with its shield up. With the shield down it still takes the lightest hulls
  whole: a stock Interceptor's 75 from the first meeting, one of 90 to 100 from sector 12 to 16 on.
- *(Ruling)* Apart, a volley comes every 0.8 or 0.7 s (1.0 and 0.85 at 5 each): the same crystal damage a second, in smaller
  bites. At the old pace the pilot who dodges took 42 a minute, under the 44 the old Prism took off them.
- **A beam that hits you no longer whites out the screen.** Its core ran past your eye at full strength, and the bloom did the rest. Every wide
  beam `lines.js` draws (line shots, the Dreadnought's sweep, a beam tower's) now thins away within six of its half-widths of
  your eye. It stays bright where it leaves its muzzle, and lights the view
  violet round you.
- **Any stock ship:** seven of the ten beat it in 105 to 132 s with a scripted hand. That hand cannot bring the Mattock, the
  Shepherd or the Ironclad to bear on this or most bosses, before this PR too, so those three want a real one.
- **The step budgets** were set against the old Prism's fight, whose lance cost over half of its step. The new one steps in 0.08 ms
  (0.20), so `tests/benchkit.js` `yardstick` adds back a little less than that lance's work: every budget is the time it was, or tighter.
- GPU, 1728x1000 at ratio 2: High 6.2 ms a frame locked, 6.3 close by and 6.3 apart; Low 1.5, 1.5, 1.6. The budget is 12.
- Pictures: `docs/mockups/prism-look/fight.jpg`.
