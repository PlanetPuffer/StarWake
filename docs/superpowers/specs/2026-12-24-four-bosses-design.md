# The Ironmaw, Maelstrom, Prism and Ovarch: four new fights

Designed 2026-12-24. Design only: nothing in the game changes. Replaces the fights of `2026-11-27-ironmaw-boss-design.md`,
`-maelstrom-`, `-prism-` and the Ovarch's acid from `2026-12-08-boss-offence-design.md`. The new hulls are drawn elsewhere
(`ironmaw-look`: Ironmaw, then Prism; `boss-looks-three`: Maelstrom, Ovarch); this says what each must carry (§7). Built after the
Arsenal and the new Carrier.

Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway copy of the sim, not kept; §11 says what it left out. Damage and hull are at sector 1 and grow with the sector, as every
boss's do. "Half-width" is how far from a shot's line its edge is; your ship's own radius (about 3) comes on top.

# Decided (2026-12-24)

- **Shapes**: Ironmaw version 2 (bow opens left and right), Maelstrom 2 (three arms), Prism A (three ships round one lance), Ovarch
  1 (ribs and bays).
- *(Owner)* **"No sweeping beams, we've seen too many of that"**, **"Keep them deadly"**, no having to hide, no new buttons, few
  words, calm lights, "it cant be too colorful".
- *(Owner)* Maelstrom: "a black energy ball... multiple beams (not sweeping, just straight)... 3 beams to start, then 6, then 9."
  and "I like the black orbs idea on the maelstrom. Use that and the six turrets. The orbs should circle the area of the prongs."
- *(Owner)* Ironmaw: "I like the set of weapons it has." / "Shoot something that comes out the surface of the sun?" / "make sure the
  blade it throws is properly animated and make sense. Ie throws out, then it actually leaves the ship, and comes back."
- *(Owner)* Prism: "make it so it fires more frequently whether together or single, and when together, it's a much thicker lance...
  When separated, and you are a bit further, the guard can act as a charge, where the lancer will shoot at the guard, and the guard
  will make it a much much stronger, faster shot and direct it towards the enemy (us). Also how will the guard protect the other
  two? ... When separated the splinter should be the one that fires more frequently. It should almost feel like the scattergun, tho
  with more range."
- *(Owner)* Ovarch: "send more acid, with more shot arrangement varieties."

# For the owner

1. **The Maelstrom's pull goes, and two of its tests measured only the pull** ("a drifter is dragged in", "a good pilot spends at
   most 2 s a minute inside"). *My pick: retire those two, and hold the beams to the numbers its flung rocks are held to today: they
   hit a pilot who never dodges at least half the time, a good one at most 15%.* Every other limit stays.
2. **The Guard's rule (§5) and the Ovarch's arrangements (§6): a yes?** *My pick: yes.*
3. **When should the Prism come apart?** Today at 30% hull, a last few seconds. *My pick: at 60%, so the Guard and its boosted shot
   are most of the fight.*

# 1. Shared pieces, built once

| Piece | What it is | Who uses it |
|---|---|---|
| **Line shot** (`src/sim/lineshot.js`, new) | A thin violet line from a muzzle that **follows** you (`follow` s), **holds** still (`hold` s), then a straight shot down it: half-width `w`, instant or burning `burn` s, at most one hit. Rocks, hulks, props, bodies and ground stop it; orbs, parts and the Guard do not. Frozen in the world from the hold on; no shove. Reach 1,200 (Maelstrom 1,500, jets 450). The hit is `fireRail`'s; the aim is where you will be at the shot, along your turn (`curveAhead`) | Maelstrom beams (`follow` 0), Prism lances and boosted shot, Ovarch jets; the Ghost's spine gun fits it, whichever is built first |
| **Arrangements** (`src/sim/volleys.js`, new) | Data: a list of shots `[across, up, delay]` in units of a `gap`, round an aim point; `across` is along your path. Optionally turned a random way, never the last way. Pure | Ovarch globs, Maelstrom beam layouts; the Ghost's shell wall with one gap |
| **Held things** (`debris.js`, kept) | Held round a host, shootable, flung after a tell, refilled | Maelstrom orbs |
| **Ships that split** (`shatter.js`, kept) | Break apart, pooled hull on one bar, fly back together | Prism |

Violet aims a line, orange is a missile or a mine, as everywhere. The Ironmaw's rail keeps its own charge and shot.

# 2. How long and how deadly (no band moves)

| | Time, ten fully upgraded, sector 8 and 12 (band 30 to 60, spread at least 1.2) | Stock at 8 (limit 150) | Fight bands (`tests/<boss>fight.test.js`), all kept |
|---|---|---|---|
| Ironmaw | 31 to 41 today; unchanged by design (not re-flown) | 123 | heedless ≥40 hull a minute; ≥50% of rails hit it, ≤15% a good pilot; close ≥2× far; good ≤10; banks matter |
| Maelstrom | **35 to 46 measured** (36 to 47 at 12) | 104 | heedless ≥40; good ≤10 and breaks ≥2 parts a minute; phase 3 ≥ 2 ≥ 1; beams hit heedless ≥50%, good ≤15% (today's flung rocks'; orbs only reported) |
| Prism | **39 to 47 measured** (41 to 52 at 12) | 114 (135 at 12) | heedless ≥40; ≥35% of lances hit it (today "passes"); good ≤10; phase 3 ≥ 2 ≥ 1 |
| Ovarch | 35 to 54 today; unchanged by design | 112 | heedless ≥150 (≥60 each phase); far ≥25; good ≤10; each jet hits heedless ≥50%, good ≤15% (today the stream's); burst ring ≥80% and 0; harder past sector 6 |

The owner's rule of 30 to 60 s is `tests/bosstime.test.js`, which none of the four is excused from.

# 3. The Ironmaw

**Stays:** the railgun and its banks, belly vents, shock machines, the gears, the intake that chews rocks and drops, the jaws in its
last phase, the haul, its hull, phases and seals. **Goes:** the small blade that left a saw that stayed; the intake pulling all the
time. **Changes:** the saw is the blade; the bow opens for each pull; the shrapnel is molten.

| Hull left | Rail rest | Saw thrown, each | Molten spit | Jaws |
|---|---|---|---|---|
| 100 to 60% | 8 s (today) | every 9 s | every 7 s | shut |
| 60 to 30% | 6 s | every 8 s | every 6 s | shut |
| 30% to the end | 4.5 s | every 7 s | every 5 s | every 6 s |

**The bow** *(Owner: opens left and right; the timing is a Ruling)* has one state at a time: shut, open (pulling), wide (jaws),
slammed. When you are within 350 and 60° of its nose (one test for the spit and the bow), it opens 4 s before each spit and pulls
for those 4 s (today's strength and cone); in the last second the furnace brightens; it erupts and shuts. A pull once begun finishes
even if you leave; otherwise out of front it stays shut and the spit's clock holds. It chews rocks and drops only while open. A slam
that comes due waits for a pull and its spit; the spit's clock holds while the jaws act.

**The thrown saw.** *(Owner: it leaves the ship and comes back.)*

| Step | What you see | Numbers |
|---|---|---|
| Spin-up, 1 s | The saw screams up to speed, rim glowing, sparks; its arm swings out. This is the warning | starts only with you within 380 of that arm, and then throws |
| Release | The clamps open, **the arm ends empty** | speed 170, reach 380 |
| Flight | The whole saw flies a curve out to where you will be, spinning, trailing sparks, and curves back | bend 35°, turn 2.5 rad/s, as today's blade |
| Lock on | It slows over the last 40, turns to the arm's line, clamps snap shut with a clank, it spins down to idle | it follows the hull as the hull moves |

- **It hurts once a throw**, 30 (today 9), within 24 of its middle (the disc drawn is 30 to 36; a graze of the rim is forgiven).
  *(Ruling)* Answer: it is slow and wide: turn across its curve when you see the arm swing, or boost.
- Each saw throws every so often from release to release; the two are half a period apart, the first at 4 s. A saw on its arm keeps
  today's grinding contact (25); in flight the 24 is added to your ship's radius.

**Empty arm:** no grinding, no throw from that side; the arm itself only bumps like any hull. The saw's contact goes with it:
touching a flying saw is that one hit.
- **Gear jammed, saw home:** stopped, harmless, cannot throw, as today (a spin-up under way is cancelled). **Gear jammed, saw out:**
  it loses drive, coasts straight, spinning down, harmless, for the 5 s; then spins up and comes home. *(Ruling)*
- **Saw broken while out** *(Ruling)*: in the air it can be targeted and shot down (220 hull; on the arm it cannot break, and passes
  half to the hull, as today). Shot down it tumbles away: that arm stays empty for the rest of the fight. No tear and no pay: the
  reward is half its saws. A dead Ironmaw's saw flies on, harmless, and is gone after 3 s.
- **Measured** (this radius, damage, reach and cadence, saws thrown as today's blades): a pilot who never dodges at 450 loses 266,
  373, 438 hull a minute by phase, at 250 it loses 856, 966, 1,177, a good one 6, 0, 0. All fight bands pass. A wider reach (500) or
  faster throws broke "close is twice as deadly": do not raise them.

**The molten spit** *(Owner: from the surface of the sun)*. What it swallowed is thrown back as a solar flare: the furnace in the
open bow whitens for 1 s, then a burst of molten gouts leaves in a tight fan, each dragging a glowing thread that loops like a
prominence and cools to nothing. **The sim is today's spit** (12 gouts, up to 20 with what it chewed, 4° fan, speed 320, 4.5 each,
reaching about 300): only the look and sound change. Answer: get out from before the bow, or boost square to it as the furnace
whitens.

**Jaws** are the two bow halves: they swing wider than for a pull, glowing, for 1.2 s, and slam (reach 200, 40° cone, 40 damage, as
today). Their gear still jams them.

**Every other attack is as today**: rail (6 s charge, 0.8 s lock, 100), machines' waves. **Its end:** the rail fires wild into
space, both halves of the bow fall open, the furnace bursts out of it, the hull breaks. **Targeting:** as today; a saw is targetable
only while out, and its name is `SAW`.

# 4. The Maelstrom

An armoured warship: three great hinged arms round a black energy ball at its bow. **Stays:** its hull, six turrets, three clamps,
hull, phases, holding station. **Goes, removed from the code:** the pull, shots bending, the burning horizon, the collapse, the
flung rocks. **New:** beams from the ball, black orbs, arms that open and close.

| Hull left | Beams a volley | Orbs flung at once, twice | Closed time | Turret fire |
|---|---|---|---|---|
| 100 to 60% | **3** | 2 | 6 s | 1× |
| 60 to 30% | **6** | 3 | 6 s | 0.7× |
| 30% to the end | **9** | 4 | 5 s | 0.5× |

*(Ruling)* The bar alone sets the count: breaking clamps tears hull, so it brings more beams on (they are what hold the ball
steady).

**One breath**, about 12 s:

| Time | What happens | What you do |
|---|---|---|
| Closed, 6 s | Arms shut over their clamps (**a clamp takes half**, *(Ruling)*). Turrets fire. Orbs circle the arms; at 1 s and 3 s some come at you | Shoot orbs, turrets; keep moving |
| Last 1.5 s closed | **Every orb is drawn back into the ball.** The one sign a volley is coming | Get moving, save boost |
| Arms swing open, 1 s | Turrets fall silent. The clamps are bare | Hit the clamps |
| Lines, 1.4 s | The beams' violet lines appear, still | Find the gap, boost into it |
| Beams, 0.8 s | Straight, thick, black with a pale edge | Stay off the lines |
| Lines 1.4 s, beams 0.8 s | A second volley, laid afresh | Again |
| Arms close, 1 s | Orbs come back out | |

**The beams** *(Owner: straight, never turning)*. Half-width 7, reach 1,500, 40 damage, **at most one hit a volley**. Laid at the
ball by an arrangement (§1), in the plane square to the line from the ball, at where you will be 1.6 s on (today's lead along your
turn). Angles are round that plane, 0° opposite the door:
- beam 1 on that point;
- up to five more on a ring 45 out, spread evenly over the 250° outside a **door** 110° wide (two at ±62°; five at 0, ±62, ±125);
- the last three (at 9) on a ring 90 out, at 0° and ±80°;
- **the door's side is random, at least 90° from the last volley's**, so it is never the same way out twice.

The count is read as each set of lines is laid; a phase change does not restart the breath.

The way out is through the door, or simply far enough off the pattern. It reads because the lines are still for 1.4 s. **Measured**
(a stock ship circling at 450, the sim's flight, 100 volleys each): one who never reacts is hit by all; one who only cuts throttle
by none of 100 to 13 (3, 6, 9 beams); one who boosts for the door by 1, 2, 5. With 1 s of warning the good pilot was hit 10 to 20%,
so keep 1.4.

**The ball keeps its bow on you** *(Ruling)*: today's slow spin goes, it steers bow on at 0.25 rad/s (yaw and pitch, from 0.15), and
beams leave within 60° of its bow. If you are more than 60° off as the breath would open, the arms stay shut until it has come
round; turrets and orbs go on. So behind it is not a safe place.

**The orbs** *(Owner)*. Nine, radius 4 to 6, black with a thin pale rim, circling the ship's long axis (the held pieces need an axis
to circle: today they circle its up) 45 to 70 out, among the prongs. 40 hull each. Flung and shot ones come back as the arms close.
While held they stop missiles and shots, as rocks do. A flung one glows at the rim 0.8 s, then flies straight at 140 to where you
will be, 22 damage; several leave 0.25 s apart, each led afresh, so they come as a string. Answer: shoot it, or keep changing
course.

**Clamps** (150 hull), one at the root of each arm. While any stands the hull takes 40%. A shut arm's solid over a clamp passes hits
to it, at half. Loose arms change nothing else in the breath. Broken, its arm **hangs loose** for the rest of the fight, sagging
wide: it never closes again. **Turrets** (6, 70 hull) as today. **The ball cannot be hurt**: a shot at it lands on the hull.

**Its end:** the arms splay, the ball tears loose, swells, flickers and falls in on itself. To be seen only. **Targeting:** turrets
and clamps as parts; orbs are rocks, not bracketed.

**What else used what is removed**: `zones.js`, `collapse.js` and their views and tests go (only the Maelstrom). From `wells.js` go
swirl, bend, pulse, `bentLead` and shot bending (only the Maelstrom); **the Ironmaw's and the scavenger's intakes keep** its pull,
cone, drag and bite. Also: the aim lead goes back to the plain one, the `wellSurge` event and sound, the show pilot's zone dodge,
the harness's horizon tallies and its Maelstrom pilot, and the guide's words.

**Measured** (no pull, no horizon, clamps at half for 6.5 of every 11 s): 35 to 46 s, stock 104. The closed arms barely change it.

# 5. The Prism

Three ships round one lance. **Stays:** its hull bar, mirrors, the glide after a lance, coming apart and back. **Goes:** every
sweep, three identical shards, fusing that heals. **New:** three different ships, the Guard's cover, the boosted shot.

*(Ruling)* **Hull 1,700 becomes 2,000, and the three ships apart harden under heavy fire** as the whole does (knee 0.044 of their
own hull; today shards never harden). Without it, coming apart at 60% drops the fight to 19 to 25 s.

| Hull left | Together: thick lance every | Apart: Splinter / Lancer / boosted shot every |
|---|---|---|
| 100 to 60% | **4.5 s** (today a sweep about every 12) | not apart |
| 60 to 30% | 4 s | 1.0 / 3 / 7 s |
| 30% to the end | 3.5 s | 0.85 / 2.5 / 6 s |

**When.** At 60% it breaks apart. While all three live, after **20 s** apart they fly together (about 3 s, open to fire, a rising
tone), stay as one for **8 s**, and part again. **Once any one dies, the others never lock again** *(Ruling)*: the thick lance needs
all three, so a kill is permanent. No healing on joining.

- Each takes a third of the hull at the first parting and keeps its pool. Damage to the joined body is shared in proportion to the
  pools, so none dies while joined unless all do.
- The hull stops at 60% and no phase mark seals there or at 30% (as today's shattering mark): the lance in progress is cancelled and
  it parts at once. At 30% only the clocks change.
- They meet at their mean, attacking nothing, then 8 s as one and a fresh 20 s apart. A ship dying on the way ends rejoining.

**Together: the thick lance.** *(Owner: much thicker.)* The line follows 1.0 s, holds 0.8 s, burns 0.5 s; **half-width 12** (today
three beams of width 8, fanned and swept), 55 damage. The clock runs shot to shot; it fires while gliding, holding still while it
aims. Answer: **boost as it stops following**: cruising or braking will not clear it. Its mirrors are the Guard's.

**Apart:**

They fly as today's shards do.

| Ship | Keeps | Its attack | Warning | Answer |
|---|---|---|---|---|
| **Splinter** | 250 off you, strafing | 10 crystals in an 8° cone, 5 each, speed 300, reach **600** (your scatter gun: 300) *(Owner)* | its facets flash 0.35 s | get across it; distance thins it |
| **Lancer** | 450 off | thin line shot: follows 0.8 s, holds 0.6 s, half-width 3, 28 damage | the violet line | change course once it holds |
| **Guard** | by whoever it covers | none of its own | | |

**The Guard's rule** *(Proposal; it answers "how will the guard protect the other two?")*. It is the pack's one shield and can only
be in one place:
- It covers **the ship your bracket is on**: it flies to 45 (hull to hull) off that ship, on the line to you, mirrors to you. With
  the bracket on nothing or on the Guard, it stays with the ship it last covered.
- Moving takes time (at most 120 a second; about 1.5 s between ships) and it covers nobody on the way: **switch targets fast**.
- It swings round the ship it covers at most 0.7 rad/s, and **its back is bare**: fly round, close in.
- Your bolts bounce off its two mirrors (150 hull each, today's plate has 450; the mirroring rule is today's: the plate takes 25%,
  60% of the shot's damage goes back). **Missiles break them.** With both broken it bounces nothing and cannot boost, but its body
  still blocks.

**The boosted shot** *(Owner)*. When you are **more than 350 from the Guard** and the Lancer lives:

| Time | What happens |
|---|---|
| 0.8 s | The Guard turns its mirrors to the Lancer. It covers nobody |
| 0.6 s | A violet line from Lancer to Guard, then the shot into it (it harms nobody) |
| 1.5 s | The Guard glows white; its line to you follows 0.75 s, holds 0.75 s |
| shot | **75 damage** (2.7 times a thin lance), half-width 7, instant |

Answer: boost as the line holds; or **hit the Guard with 120 damage while it glows and the shot is lost** (counted as fired, before
a mirror's share, mirrors or hull); or stay inside 350, where it guards instead. This is also the best time to hit any of the three.

Range is tested only as it starts. The Lancer's thin clock holds meanwhile; a rejoin waits for it; the Lancer or Guard dying or
being stunned cancels it.

**As each dies.**

| Dead | Lost | Left |
|---|---|---|
| Guard | all cover, all mirrors, the boosted shot | two bare guns |
| Lancer | the thin lance, the boosted shot | the Splinter, still covered |
| Splinter | the fast fire | the lance and boost, covered |
| Lancer and Splinter | | **the Guard alone rams**: it turns mirrors first and dives at you every 4 s (0.8 s glint, then 150 a second along the line to your lead point without turning, one 40 hit) *(Ruling: otherwise the last third is a target that does nothing)* |

**Every weapon against the mirrors** (the locked ship's too):

| Weapon | On a mirror's face | From behind or the side |
|---|---|---|
| Bolts, pellets, darts, acid, arc, beam carbine, rail and mass driver slugs, ricochet (all projectiles) | bounce back; the mirror takes a quarter; no pierce, leap or second bounce | full |
| Your lance | passes through, full damage, to the ship behind too | full |
| Missiles | full damage to what they strike: the Guard in the way takes it, **that is its cover** | full |
| Flak, mines, pods | full; a blast reaches round the Guard | full |
| EMP and stuns | stun whichever ship they catch, as today's shards: a stunned Guard cannot move or boost | |

Your wingmen may shoot any of them; its mirrors turn their bolts too.

**Targeting** *(Ruling)*: three marks, named `SPLINTER`, `LANCER`, `GUARD`, on screen and radar. **A covering Guard does not steal
the bracket** from the ship behind it: the bracket moves to the Guard only when you aim nearer the Guard than that ship by the usual
rule, or cycle to it. A missile lock on a covered ship holds. One boss bar; while apart, the thin strip under it shows the time
until they join. **Its end:** the last ship shatters in place. **Measured** (2,000 hull, the hardening above, the Guard taken as 70%
off the bracketed ship's damage most of the time): 39 to 47 s, stock 114; without the Guard 36 to 47. A line shot of each kind, 0.3
s to react, 100 tries: one who never reacts is hit by every one, one who boosts across by 0 to 3.

# 6. The Ovarch

**Stays:** plates and glands, shoals, eggs, the burst ring from its sac, the shed, its hull and phases. **Goes:** the sweeping
stream and the lone lob on its clock. **New:** acid in arrangements, about twice as often.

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
| Ironmaw | bow split left and right, hinged, with a furnace and crushing edges inside; a saw on an arm each side of it, the arm's end with clamps; six banks down the spine, railgun on its back; three machine sockets; a gear each for the two saws and the jaws; belly vents | bow shut, open, wide and slammed; arm full and empty; saw spinning up, in flight, jammed, tumbling; molten gouts and threads |
| Maelstrom | black ball forward of the hull; three arms hinged at their roots (one up, two low), a clamp on the inner face of each root, covered when shut; six turrets | arms shut, open, loose; orbs (circling, drawn in, lit rim); beam and its line; ball tearing free. Arm solids must move with the arms |
| Prism | locked: one hull of the three ships round the lance, the Guard's two mirrors on its face. Apart: a Splinter (many facets), a Lancer (one long emitter), a Guard (two broad mirrors, a plain dark back) | the three told apart by outline at 450; parting and joining; mirrors broken; the Guard glowing |
| Ovarch | four plates with a gland under each; the sac (bays); maw gun forward | maw lit, a glob's ring mark, jets, the curtain's gap |

# 8. Sounds, in words, and the few words on screen

| Boss | Sounds |
|---|---|
| Ironmaw | bow: hydraulics and a deep draw of air; furnace: a rising roar, then a wet crack; saw: a climbing shriek, a clang as it leaves, a whine that swells as it nears, a clank home |
| Maelstrom | arms: heavy gears; orbs drawn in: a reversed rush ending in silence; lines: one low tone; beams: a flat heavy hum, no rise and fall |
| Prism | facets ticking before a spread; thin lance: a glass note; thick: the same, an octave down; boost: two notes climbing, and a sour crack when broken |
| Ovarch | each arrangement its own gulp (one; a quick five; a long rolling six; a swallow for the curtain); jets: a hiss |

One comms line a fight each: "Its saws leave the arms. Watch for them coming back." / "It's drawing the orbs in. Beams next." / "The
mirror ship only covers one at a time." / "Read the rings before they burst." The bar's phase notes: none new but `SPLIT`.

# 9. Targeting, saves and pay

Honest targeting as is, with the additions in §3 and §5. No boss is added or removed: weights, first sectors, pay and the Tab keys
are as they are. The Prism's `shard` role becomes `splinter`, `lancer`, `guard`; their `POINTS` split what the shards' did. The
guide's entries for the four and their parts are rewritten. The release that carries them is a **minor** version.

# 10. Tests

- Each boss's fight and time tests as §2. The harness's good pilots learn: get out of the saw's curve and the bow's front; fly for
  the beams' door; boost as a line stops; fly round or switch on the Guard; read the rings. A heedless pilot changes nothing.
- `tests/curvekit.js` `bossSoak` takes the Prism's apart share (now 60%) as hardening, not plain hull. No limit moves; if one fails,
  the boss's numbers change.
- Line shot: follows, holds, never turns, hits once, a rock stops it. Arrangements: data only, never the same draw twice.
- Saw: the arm empty while out; one hit a throw; home and locked; jammed out it coasts and returns; shot down the arm stays empty.
- Maelstrom: 3, 6, 9 beams; every volley has a door and a ship on the door's way at boost is never hit; no well, zone or collapse
  left.
- Prism: covers only the bracketed ship; uncovered while moving; 120 damage cancels the glow; lock again only with three alive; each
  weapon of the table; a covering Guard does not take the bracket.
- Ovarch: never more than 24 globs or 64 puffs, over six seeds. `gpuframe` with a full arrangement, under 12 ms; step tests
  unchanged.
- New sounds go in `tests/tools/soundcatalogue.js`.

# 11. What was not flown

No person has played any of it. Flown: beam layouts and line shots against the sim's own flight; the thrown saw's size, damage,
reach and cadence through the Ironmaw's fight test (as a thrown blade: not the empty arm, the shoot-down or the one-at-a-time wait);
the Maelstrom and Prism times as above (their arms' moving solids, the Guard's flight and the lock-together were not); the acid's
GPU cost. **Not flown:** the Maelstrom's and Prism's damage bands, the orbs, the Splinter, the boosted shot, the arrangements, the
bow cycle.

# 12. Build, in small PRs

After the Arsenal and the Carrier. Keep `world.js` edits small; rules live in their own files.

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | Line shot and arrangements (skip what the Ghost built) | **yes**, a few lines |
| 2 | Ovarch arrangements, rings, jets; sweep removed | **yes** |
| 3 | Ovarch's new hull | no |
| 4 | Ironmaw's new hull, bow and arms still | no |
| 5 | Ironmaw: thrown saw (`src/sim/thrownsaw.js`), bow cycle, molten look | **yes** |
| 6 | Maelstrom's new hull, arms that open (solids that move, as the capital doors do) | **yes**, a few lines |
| 7 | Maelstrom: beams, orbs, the breath; pull, horizon, collapse removed | **yes**, mostly deletion |
| 8 | The Prism's four hulls | no |
| 9 | Prism: three ships, the Guard, the boosted shot (`src/sim/trio.js`, over `shatter.js`) | **yes** |

Each PR carries its boss's words, sounds, guide entry and tests. A hull PR may ship before its fight; the old fight must work on it.
