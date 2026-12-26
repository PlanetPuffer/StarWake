# The ships you meet, redrawn, and pieces shot off them

2026-12-23. Design only: nothing in the game changes with this document. The models, pictures and film are real 3D, drawn by the game's own renderer: `docs/mockups/enemy-looks/`. It follows [the ships you fly](2026-12-23-ship-looks-design.md) and uses its kit.

## What was asked, and what is settled

> Next is which of the ships we encounter need updating. They are all mostly blocks and circles...

The owner agreed the order (common fighters, the odd ones, then the big ones and the animals) and, offered "shoot pieces off ordinary enemies: hit an engine and it limps, hit a gun and it stops firing", said "I like point 1".

- **Group 1 is approved** (2026-12-23): "I like the common enemy fighters."
- **Groups 2 and 3 are approved** (2026-12-24): "The other enemies bosses and creatures - approved".
- **Weapons are seated, not glued on.** Said of the Switchblade; it holds here too. Every gun, rack and turret sits in a well, a fairing or a wing root.
- **A dark hull must show its details.** Said twice of dark ships. The Ringfort and Ironmaw were lightened for it (see "Dark hulls").
- Left alone: skimmer, veilwing, needlefin, ovarch, mimic, capital ships, carrier, dreadnought, Maelstrom, Prism.

## The ships

Each is told by its outline, since what it is decides what you do. Most have a part that moves with the tell the sim already has; no tell changes its time or its sound.

**Group 1, the common fighters**, each in three builders' versions.

| Role | Its outline | What moves |
|---|---|---|
| Dart | A small arrowhead | Wings swing back as it fires |
| Strafer | A wide wing with a gun at each end | Guns run out, then spin or kick |
| Rammer | All prow, a small engine behind | The prow runs forward and locks before the rush |
| Sniper | All barrel | The barrel runs out as it charges |
| Minelayer | A hull strung with mines | The mines move up toward the drop |
| Missile frigate | A long hull between two tall racks | Lids open, missiles run out |
| Gunboat | A slab with turrets, an engine each side | Turrets track and kick, engines lean with a turn |
| Dropship | A hold slung between four lift engines | Engines stand on end to land, ramp and legs drop |

**Group 2, the odd ones.**

| Role | Its outline | What moves | Built by |
|---|---|---|---|
| Shield drone | A ring with a small body in it | The ring turns, its lamps rising as it shelters; the Hegemony's square frame runs forward | all three |
| Pulse drone | A horn: a trumpet, a square siren, a dish of odd plates | It runs out off a lit coil before each pulse | all three |
| Scavenger | A mouth with a belly behind it | The jaws gape | all three |
| Buzzsaw | A saw with a motor behind it | The saw spins, its guard draws back | all three |
| Courier | Tanks, containers and a crate on a needle | The Compact's and the rogue's load turns to drop a mine; fins close with speed | all three |
| Mine tender | A carousel of mines | It turns to the next mine | rogue |
| Reaver | A stolen frigate patched with what it took | Its claw swings down | rogue |
| Tether | A pair of pincers | The arms open, then close | Hegemony |
| Aegis | A lance through a ring | The ring turns, the lance runs out | Compact |

**Group 3, the big ones and the animals.** No side builds these.

| Role | Its outline | What moves |
|---|---|---|
| Ringfort | A round keep in two rings. A ring's open quarter is bare rails, so you see where to fly | Shutters part over its furnace before a pulse |
| Ironmaw | A mining beast: jaws, a toothed roller in the mouth, hooked saws, lapped armour, a trench of capacitors down its back | The jaws open, the saws turn, lamps light with each tell |
| Leviathan | A toothed skull, a plated body with fins | The jaws open before a lunge |
| Leech | A sucker mouth full of hooks, a tapering body | Its body ripples; its lights rise as it latches on |
| Spore jelly | A veined bell with tendrils (the brood's own) | It swells and lights before it bursts |
| Barbshell | A spined clam | It opens on a lit rim to fire |
| Rider | A plated louse with legs and claws | It crawls in place; its lights rise as it holds on |

The five animals are drawn as the good ones are, with `creature.js`'s hide, and not with the ship kit.

**The three builders** differ by build, not only by paint. The Compact's are round, smooth and ivory. The Hegemony's are square blocks and boxes with bronze bands. A rogue's are open frames of parts that do not match, black with hazard yellow and a red bounty ring.

**Friend and foe.** No raider is ever built by your own side (`src/sim/territory.js`), so a Compact pilot never meets a Compact dart. Beyond that, your wing's lamps, edge light and engines are azure; an enemy's lamps and edge light are its type's colour, and its engines its builder's. The HUD marks your wing with azure chevrons, as today. `friend-and-foe.jpg` shows one hull both ways, near and 150 off.

**Were they told apart?** Fresh readers saw only black cut-outs 40 pixels wide. Group 1, after two rounds of redrawing: 8 of 8. Group 2: one reader named all nine; another, after the pulse drone became a horn, named six and mixed up the scavenger, buzzsaw and courier. Group 3: 7 of 7, the Ironmaw a guess, but it is never that small in play.

## Easy to find, far off

Close up a ship is a hull with small engine fires, not a white disc. Far off, the glow is what you see first, so it grows with distance (none within 90, all of it from 280) and stands behind the hull, so the outline shows against it. Edge light and lamps rise the same way.

Measured in the game's own pixels at 300 and 600, on a dark sky, a nebula and in front of a rock: the light a ship adds to the picture and how many pixels it changes.

| | Against today |
|---|---|
| Group 1, but the dropship | Easier: 1.1 to 16 times the light |
| Dropship | 0.3 to 0.6 of the light, still over 4,000 lit pixels. Today's glow fills the screen; matching it is not the aim |
| Group 2, but the tender | About as easy or easier: 0.9 to 2.9 times the light |
| Mine tender | 1.3 to 1.4 times on a dark sky, 0.6 to 0.75 on a nebula or a rock, over 1,100 lit pixels at 600 |
| Leech, jelly, barbshell, rider | Easier: 1.4 to 7 times the light |
| Ironmaw | Easier: 1.1 to 1.4 times |
| Ringfort | 0.85 to 1, over 55,000 lit pixels |
| Leviathan | 0.5 to 1, over 13,000 lit pixels |

## Dark hulls

The Bastion was once too dark to see, and was fixed with lighter graphite and a share of its paint given off as light (`BASTION.fill`). It is the measure here. CIE L* of a hull's pixels against black space, over four facings; "black" is the share under L* 10.

| | Half its pixels are under | A quarter are under | Black |
|---|---|---|---|
| Bastion, as fixed | 46 | 23 | 10% |
| Ringfort today, at 300 | 29 | 12 | 23% |
| Ringfort new, at 300 and at 900 | 46 and 46 | 36 and 37 | 0% |
| Ironmaw today, at 300 | 32 | 22 | 4% |
| Ironmaw new, at 300 and at 900 | 44 and 44 | 31 and 31 | 2% and 1% |

Both keep grey plates in even steps, with only the Ironmaw's rust and their lamps as colour (`bosses-300-and-900-off.jpg`). In the game this is a paint for each role, as the ovarch has (`palettes.js ROLE_PAINTS`), and the kit's fill at 0.2. The Ringfort then stops taking its paint from the raiders' five, and wears silver bands (`0x9aa3ad`, as pictured).

**The same for the Hegemony's and the rogues' ships**, whose first pictures had 35 to 50% of their pixels black up close. Their darks are lifted a little and the fill is 0.3 in place of 0.12: now 3 to 21%, half their pixels over 20 up close and over 29 at 300. The colours are the same, so the approved look holds. The mine tender has the bosses' lift: 79% black today, 10% now.

## Pieces that come off

Tried in the sim on the branch `pieces-try` (not for merging).

**Which.** Only ships big enough to aim at, and that live long enough to lose one:

- **Gunboat**: two engines, three turrets.
- **Missile frigate**: its two racks.

Three more were tried and left out. A **dropship** with a turret gone costs you 12 to 20% less hull, so it is too easy with only two guns. A **strafer** or a **minelayer** is dead before it loses anything, nine times in ten. They and all the small ones lose a wing in their wreck, as today. The Tether's arms, the Aegis's ring, the buzzsaw's saw and the Reaver's plates already break, and stay as they are.

**How a piece takes damage.** Hits already land on one sphere and carry the point where they met it.

1. The hull takes every hit in full, as today. So **shooting a piece is never a waste**.
2. The shot's line is followed on from where it met the sphere. If it passes near a standing piece, with no hull before it, that piece takes the same damage out of its own share of the hull (an engine 0.25 of it, a turret 0.2, a rack 0.28).
3. With none left, the piece comes off.

So where you come from decides what you take: from a gunboat's rear quarter the near engine, from above a turret, from a frigate's side the near rack. You need not aim off its middle, and it pays not to: hands told to aim at an engine took three to four times as long over a gunboat. Aim-assist is untouched. A lean of the assist toward the piece under your nose was tried and dropped: in 80 sectors it made nothing easier or harder that held, and cost good hands up to 22% more hull in some.

A blast counts as a shot from whoever set it off. Beams' steady heat and burns carry no point, so they take no piece.

**What losing it does.** You see it: the piece tumbles off, and the ship smokes where it was. No words on screen.

- **An engine**: it turns at half its rate. Its speed stays. Slower was tried, and made gunboats 6 to 11% easier.
- **Both engines**: it drifts at a third of its speed and still fires. It is not dead.
- **A gun or a rack**: that gun's turn to fire passes in silence. The others do not speed up.
- **All its guns**: it flies on, still counts for the wave and pays in full.

A cripple still calls, flees and rams as its role does. An ace and the rival pilots lose nothing: their duels are measured whole.

**With what is there already.**

- **The Grafter** takes a ship's gun whole: once torn, every gun of it is silent, as its spec says. So a ship with any gun standing can be torn and gives one; one with all of them shot off has none to give. A torn ship's engines can still be shot off.
- **Wreckage** is cut from what is drawn, so a lost piece is simply not in it. A piece shot off is one more piece of wreckage and counts toward the same limit.
- **A fusion** (a creature on its hull) loses nothing.
- **Smoke, fire and the critical step** stay at a half, a quarter and a tenth.

**What it does to a fight.** Scripted hands, the same fights with and without the rule, the same seeds.

| Fight | Hands | Time | Hull you lose | Pieces off, a ship |
|---|---|---|---|---|
| A gunboat alone, 160 fights | average | 0% ±1 | -3% ±1 | 0.34 |
| A gunboat alone, 160 fights | good | 0% ±0 | 0% ±0 | 0.86 |
| A missile frigate alone, 160 fights | average | 0% ±0 | 0% ±0 | 0.48 |
| A missile frigate alone, 160 fights | good | 0% ±0 | 0% ±0 | 0.23 |
| Sector 4, whole, 60 sectors | average | 1% ±1 | 6% ±7 | 0.33 |
| Sector 4, whole, 60 sectors | good | 1% ±1 | 1% ±2 | 0.45 |
| Sector 8, whole, 60 sectors | average | 0% ±0 | 0% ±2 | 0.34 |
| Sector 8, whole, 60 sectors | good | 0% ±1 | 0% ±3 | 0.62 |
| Sector 12, whole, 60 sectors | average | 0% ±0 | -1% ±1 | 0.26 |
| Sector 12, whole, 60 sectors | good | -1% ±0 | -2% ±2 | 0.52 |

So on average it makes a fight neither easier nor harder, and a gunboat or a frigate loses a third to nine tenths of a piece before it dies: about one in three at average hands, most gunboats at good ones. The hands have only the starting gun, so half to nearly all of these sectors ran to the seven-minute cap: like with like, but not a player.

The player's curve model cannot see pieces, so when it is built these are measured again on the real build: `killtime`, damage taken per sector, the solo and squadron bands, and a fleet battle's length. No band is loosened. If one does not hold, the first dial is a piece's share of the hull: at 0.7 of the shares here a gunboat costs you 12% less hull.

**What it needs in `world.js`**: a call where a ship is made, one in `hurt`, a check in the two places an enemy fires, and the flight figures of a ship with an engine gone. About ten lines; the rest is `src/sim/pieces.js`, about 80. One new event, `pieceOff`, for the view and the sound. A joined game's guest must be told of it.

The film `gunboat-loses-pieces.mp4` (made by `pictures.mjs`, not kept here) shows an engine, then a turret.

## Sizes that stay

Every hit size, muzzle, mount and turret pivot stays. The plans that give them, and the wreck's cells, stay in `shipplan.js` and `sidekits.js` for the sim and stop being drawn, as with the ships you fly.

- Most new bodies stay within 3% of their hit sphere. These reach further, in thin parts only: the Hegemony's shield drone (2.18 for 2.1), the buzzsaw's saw (3.98 for 3.1, as today's does), the pulse drone's horn (2.9 for 2.7), the barbshell's spines (4.13 for 3.6), the Ringfort's outer turrets (66.6 for 60; the ring's turrets are ships of their own there). None needs another hit size.
- **Turrets are drawn at the plan's own pivots.** A gunboat's plan sets its deck turrets in line or side by side, by its look and for any builder, so each builder's gunboat is built in two shapes; the mockup draws one of the two for each. The other was tried and sits well too, but side by side the Compact's seats stand out past its deck, which needs a little more width there. The dropship's belly turret is 0.7 off the sim's here, and a rogue strafer's guns, which its plan sets a little forward or back, are drawn one way.
- A boss's parts stay ships of their own on their mounts. The Ringfort's rings and pylons and the Ironmaw's saws, vents and capacitors are drawn at the size and place the sim has them, so `partsfit.test.js` keeps holding.

## Cost

Triangles include the flames. The worst builder of each; "far" is the simpler version, from about 120 off.

| Role | Today | New | Far |
|---|---|---|---|
| Dart | 2,396 in 12 draws | 2,944 in 2 | 1,052 |
| Strafer | 4,148 in 12 | 3,532 in 2 | 1,580 |
| Rammer | 2,084 in 12 | 2,284 in 2 | 964 |
| Sniper | 3,034 in 10 | 1,734 in 2 | 930 |
| Minelayer | 3,904 in 12 | 3,956 in 2 | 2,012 |
| Missile frigate | 2,736 in 14 | 4,852 in 2 | 2,852 |
| Gunboat | 6,460 in 21 | 5,132 in 2 | 2,476 |
| Dropship | 8,424 in 19 | 7,962 in 2 | 3,540 |
| Group 2, each | 1,522 to 4,192 in 4 to 16 | 2,246 to 4,544 in 1 or 2 | 1,238 to 2,094 |
| Leech, jelly, barbshell, rider | 1,376 to 4,604 in 3 to 5 | 3,036 to 5,204 in 1 | the same |
| Leviathan, all of it | 127,520 in 48 | 28,594 in 17 | the same |
| Ringfort, all of it | 28,972 in 64 | 15,192 in 1 (one a part in the game, 8) | 8,972 |
| Ironmaw, all of it (redrawn 25 December, four bosses design) | 32,218 in 85 | 28,322 in 2 (one a part, about 20) | 19,188 |

By count, not by a timing. Every ship of a wave out at once is more than the field holds (8 in an ordinary sector):

| | Today | New, all near | New, all far |
|---|---|---|---|
| Heaviest of 1,200 waves today (18 ships) | 64,262 in 197 draws | 58,684 in 33 | 32,270 in 33 |
| Heaviest wave of the new ships (18) | 57,818 in 216 | 66,554 in 36 | 34,774 in 36 |
| A fleet battle, both sides' heaviest 18 out | 177,072 in 540 | 146,352 in 72 | 67,632 in 72 |

So a sixth to an eighth of the draws, and fewer triangles everywhere but one wave with all its ships within 120 of you.

**Building is the real cost**: 6 to 28 ms a ship on this busy Mac, 60 to 82 for a boss. A builder's role in one paint is one shape, so each is built once during the jump and shared by all of its kind. One that arrives unplanned starts as its far version.

**Budgets, held by a test**: the table's draws, and near and far no more than its triangles plus 5%.

## What is deleted

- The drawing of the old raider frames, the sprite glow, the nozzle discs and `hardware.js`'s barrels, once groups 1 and 2 are in. Their plans stay for the sim.
- The old drawings of the leech, jelly, barbshell, rider, coil, node and leviathan.
- The Ringfort's `glow` strips and the Ironmaw's own drawing, once their parts are redrawn.
- The mockup page's own copy of the glow rule, once the kit has the dial (step 1).

## Tests

- Each role, builder and version: within its budget and its reach; every gun named in the plan is drawn within 0.3 of its muzzle; every piece the sim names is a part the drawing has.
- The old plans' fingerprints stay as they are: radius, muzzles, pivots and wreck cells did not move.
- Motion follows `act`, `spin` and `kick` only, and rests at rest. With reduced motion, tells still show.
- Paint: the mockup measures L* (`pictures.mjs tones`): half of each ship's pixels are over 28 at 300, and half of the two bosses' over 43. In the game the test holds each paint's lightness and its fill to the values here.
- Pieces: a hit takes the hull the same with and without them; a shot from the rear quarter finds the near engine, one from ahead the hull; an engine gone halves the turn; a gun gone is silent; a fusion, an ace and a rival have none; the same seed gives the same fight; a guest sees the same piece go.

## Build plan

Small PRs, in order. The first waits for the kit's own first PR.

1. **The kit's glow**: a dial for how far the glow stands behind the hull and how big it is far off, in place of the mockup's patch of its shader.
2. **Group 1's looks**, drawn, shared and built in the jump. Nothing in the sim.
3. **Pieces** on the gunboat and the frigate, with their measurements.
4. **Group 2's looks.**
5. **The animals**, in `creature.js`, on its own `sheet`, `cord`, `bead` and `flesh`; the mockup's copies of those are not carried over.
6. **The leviathan**, head, coil and node, each still its own ship.
7. **The Ringfort and the Ironmaw**, a part at a time on their mounts, with their paints.

New looks and a new rule of the fight, nothing broken: a minor version, step 3 the one that a player notices in play.

## Settled with the owner (2026-12-24)

Approved with the design; each pick below stands.

1. **A gunboat with an engine gone turns at half its rate but is as fast as before.** You asked for a limp; slower made it easier. My pick: as here. It leans and trails smoke, so it reads as hurt.
2. **Pieces only come off the gunboat and the missile frigate.** My pick: yes. Smaller ones die before it shows, and the dropship got too easy.
3. **The Ringfort in one grey paint**, in place of the raiders' five. My pick: yes; the five all came out dark.
4. **The mine tender is a little harder to find against a nebula than today.** My pick: leave it, it stands still and its mines light up; the other choice is brighter lamps.

## Built

### Steps 1 and 2: the glow's dial and the common fighters

| Module | What it holds |
|---|---|
| `src/render/kitflames.js` | `flameMesh(...).userData.glow(wide, back)`: how wide the glow is, and how far it stands behind the ship (0 at its nozzles, 1 a radius behind); `flameReach` takes both into its sphere |
| `src/gen/shipkit/raiderparts.js`, `raiders.js` | the mockup's drawings, moved: `drawRaider(kit, { role, side, alt })`, `RAIDER_ROLES` |
| `src/render/kitbuild.js` | `raiderOf(plan, builder)`, `raiderSpec(role, side, { alt, growth })`, `wantRaiders(groups, holder)`: a shape is built once, near and far, and shared |
| `src/render/raiderlook.js` | paint, fill, rings, and how the edge, lamps and glow rise with distance |
| `src/render/raidersahead.js` | `raidersAhead(sim, opened)`: every raider a sector is known to bring |
| `src/render/raidertells.js` | what each role's moving parts show, read off its `ai` |

`playership.js` draws them beside your ships, with the same handle. `actors.js` asks for every raider known to come as the sector is made (its waves, an escort's attackers, a landing's dropships, a battle's fleets, a raided capital's scramble, a boss's or a relay's darts), so they are built in the jump; whatever else comes starts as its far version.

What differs from the design:

- **The Hegemony's bands are orange**, not bronze: the owner's word on the ships you fly, for its raiders too. `sidepaints.js` takes two of the three paints your own Hegemony ships wear (`palettes.js` `wornPaints`). It is clear of the hostile red and the amber type colour; the orange of the lamps on what fires missiles and mines is nearer.
- **A frigate's missiles leave the sim's racks**, up to about a unit from the drawn ones: every other gun is drawn where it fires.
- **A rogue wears one to three rings**, by its bounty, as its plan has them; the drawings had one. Far off they are one, to stay in the budget.
- **A gunboat with its deck turrets abreast** has a wider Compact deck; a belly turret turns the way the sim turns it, which the mockup had mirrored.
- **The far version comes in by size on screen** (80 pixels across, as your ships'), not at 120 off: on a screen 1,440 pixels high a dart's from about 50 off, a gunboat's from about 140.
- **A fusion has four lumps**, not your ships' seven, and none on a moving part.

What it costs (16-inch MacBook Pro, 1728 by 1000 at ratio 2, before → after):

| | High | Low | Draws, High |
|---|---|---|---|
| Eight raiders 45 to 75 off (`gpuframe` `raiders`) | 5.6 → 5.6 ms | 1.2 → 1.0 ms | 135 → 64 |
| The same four times as far (`raidersfar`) | 5.6 → 5.4 ms | 1.2 → 1.0 ms | 135 → 64 |
| A fleet battle (`battle`) | 5.9 → 5.6 ms | 1.8 → 1.4 ms | 252 → 160 |

Drawing the battle takes the page 8.1 million instructions a frame, from 12.8 (`drawcost`). The jump loses no more frames than before (`jumpframes`); the jump into a run's first battle has one frame of about 85 ms under the flash, with these looks or without.

### Step 4: the odd ones

| Module | What it holds |
|---|---|
| `src/gen/shipkit/oddraiders.js` | the mockup's drawings, moved: the nine, and the four parts they carry as drawings of their own (`buzzblade`, `aegisring`, `tetherarm`, `scrap`) |
| `src/gen/shipkit/kit.js` | `turned(map, draw)`: a part drawn in one frame put down in another |
| `src/gen/shipkit/raiders.js` | `CARRIED`, `buildersFor(role)`, `layoutsOf(role)`: which parts, builders and layouts a role has, so all of them are built in the jump |
| `src/render/raiderlook.js` | the mine tender's own lift and edge (`moored`) |
| `src/render/raidertells.js` | what each one's moving parts show, read off its `ai` |
| `tests/tools/raiderlooks.mjs` | the odd ones too, and `--seen`: how far each stands out, and how light its hull is, against another checkout |

What differs from the design:

- **What the sim breaks off a ship is a ship of its own**, as it was: the saw, the ring, the arms and the plates are drawn on the
  mounts the sim has them on, one draw each. The Aegis's ring turns as the sim turns it.
- **A buzzsaw comes with its saw flat or on edge**, for every builder, as the sim picks it; the design gave each builder
  one of the two. Its saw's hub is lit, so its wind-up still shows from ahead.
- **A Tether's arms reach further ahead** than drawn in the design: they are where they are hit.
- **A Reaver's claw folds back along its keel** at rest; as drawn in the design it stood through its nose.
- **A Compact's or a rogue courier's load and a tender's wheel come round one place for each mine**, in the second before it drops.
- **A scavenger's mouth glows with what it has chewed**, as it did, not with its engines.
- **The Aegis's, the Tether's and the courier's glow far off is a little stronger** than in the design, which had measured today's
  Aegis and Tether without the parts they carry.
- **Your capital's rescue shuttle** is a Compact or Hegemony courier in your own paint, as it was, so it has the new look too.
- The saw, ring, arms and plates are not grown over by the Bloom.

The old raider frames' drawing is gone: their nozzle, plate and ring paints, their engine colour and their elite tells in
`ships.js`. Their plans stay for the sim, and so do the glow sprite, the nozzle discs and `hardware.js`'s barrels, which the freighters,
the bosses and your ships' plans still use.

How easily each is found, against main (`raiderlooks --seen`: the light it adds, at 300 and at 600 off, on black space, a nebula and a rock):

| | Times today's light | Half its hull over L*, at 300 | Near black, at 300 |
|---|---|---|---|
| Shield drone | 1.1 to 2.3 | 58 → 63 | 4% → 1% |
| Pulse drone | 1.0 to 2.5 | 44 → 42 | 17% → 6% |
| Scavenger | 1.2 to 2.1 | 30 → 47 | 27% → 4% |
| Buzzsaw | 1.2 to 2.6 | 34 → 67 | 19% → 1% |
| Courier | 1.0 to 1.4 | 70 → 64 | 11% → 1% |
| Aegis | 1.0 to 1.6 | 79 → 78 | 0% → 0% |
| Tether | 1.0 to 1.5 | 36 → 64 | 16% → 0% |
| Reaver | 1.1 to 2.3 | 13 → 37 | 45% → 4% |
| Mine tender | 2.2 to 3.2 on black, 0.66 to 0.81 on a nebula or a rock, over 1,000 lit pixels at 600 | 4 → 42 | 69% → 4% |

What it costs (16-inch MacBook Pro, 1728 by 1000 at ratio 2, before → after):

| | High | Low | Draws, High |
|---|---|---|---|
| A full field of them 45 to 75 off (`gpuframe` `odd`) | 5.8 → 5.7 ms | 1.3 → 1.1 ms | 143 → 69 |
| The same four times as far (`oddfar`) | 5.9 → 5.8 ms | 1.3 → 1.2 ms | 142 → 68 |
| The common fighters (`raiders`) | 6.0 → 6.0 ms | 1.2 → 1.2 ms | 64 → 64 |
| A fleet battle (`battle`) | 6.0 → 5.9 ms | 1.5 → 1.5 ms | 160 → 160 |

Drawing the field takes the page 5.4 million instructions a frame, from 6.5 (`drawcost`). Over ten jumps the
longest seen frame was 83 ms and 29 frames were lost, against 250 ms and 69 on main (`jumpframes`): no worse. Main's went first on a
busy machine, so the difference is not all these looks'.

### Steps 5 and 6: the animals and the leviathan

`src/render/creature.js` draws the leech, the jelly, the barbshell, the rider and the leviathan's head, coil and node with the good creatures' own
`sheet`, `cord`, `bead` and `flesh`, one draw each; `flesh.js` is left with what the Bloom's ships still use. The coil and the node are the leviathan's own ships
and hold their pose with it. `warmCreatures()` builds every shape in the jump, a slice at a time.

What differs from the design:

- **The wild ones shine by themselves** as a side's ships do far off (`FAR_SHINE`), so that a leech is found at 600.
- **What each does before it strikes follows its `ai`**: the leech's and the rider's lights rise as they hold on, the jelly swells, the barbshell opens, the leviathan's jaws part.
- **The leviathan's hide blanches** as it hardens and seals, as its old one did.

### Step 7: the Ringfort and the Ironmaw

`src/gen/shipkit/bosses.js` draws them a part at a time, each in the frame of its own mount: the fort, its ring, a ring's turret, a pylon; the maw, its
saw, capacitor, pulser, gear and vent. `playership.js` draws them as it does the raiders, and the parts come and go with the sim's.

What differs from the design:

- **A turret or a vent shared with other ships** is drawn as the boss's by the ship it is mounted on (`HOSTED`).
- **Hard fire shows in the joints of the plates** (`kitship.js` `uBrace`): they glow as the hull hardens and go white as it is sealed. The old drawing had its own heated material; that is gone.
- **Its left guns are not mirrored**: they are drawn where the sim turns them.
- **The shapes are built when the boss is announced**, four seconds before it comes, not in the jump: the drawing is not told of a sector's boss sooner. The longest frame of
  its coming is 14 to 19 ms of the page's own work, from 45 to 61.
- **A siege gun about to fire runs a lit collar up its barrel**, seen from any side; the drawing had a light inside its mouth.
- **The jaws, engine bells, grapples and railgun stand out of the Ironmaw's hit boxes**, by up to 21 of its 120, and shots pass through them there, as in the approved drawing and as through today's bells and barrel.
- **The plans keep their parts**, not drawn any more: they size and shape what is hit.
- **The Ironmaw's furnace burns hotter as it is hurt**, by `heat`.
- **They tear as the other kit ships do** when hurt (the ship looks design, "Step 6"), each part in three places; a part with no paint, such as a gear, on its bare metal (`spots.js`).

Group 3 is gone from the mockup page (`beasts.js`, `hulks.js`): `raiderlooks` draws it from the game. The approved pictures stay.

| All parts, triangles | Near | Far | Draws |
|---|---|---|---|
| Ringfort | 28,972 → 15,920 | 9,364 | 64 → 14 |
| Ironmaw | 32,218 → 15,130 | 10,554 | 85 → 21 |

How light they are, by the design's own measure (CIE L* on black space): the Ringfort half under 45 and a quarter under 35 with none black, at 300 and at 900; the
Ironmaw half under 43 and 44, a quarter under 29 and 31, 2% and 1% black. The approved drawings read 46 and 36, and 44 and 31.

How easily each animal is found, against main (`raiderlooks --seen`: the light it adds, at 300 and at 600 off, on black space, a nebula and a rock):

| | Times today's light | Half its hull over L*, at 300 | Near black, at 300 |
|---|---|---|---|
| Leech | 4.3 to 21 | 20 → 50 | 14% → 4% |
| Jelly | 1.3 to 1.9 | 14 → 30 | 36% → 2% |
| Barbshell | 4.3 to 6.1 | 16 → 34 | 28% → 2% |
| Rider | 4.8 to 14 | 33 → 56 | 8% → 0% |
| Leviathan | 0.95 to 1.03 | 73 → 68 | 0% → 0% |

What it costs (16-inch MacBook Pro, 1728 by 1000 at ratio 2, before → after; new `gpuframe` scenes):

| | High | Low | Draws, High |
|---|---|---|---|
| `ringfort`, 200 off | 5.5 → 6.6 ms | 1.1 → 1.0 ms | 110 → 56 |
| `ironmaw`, 260 off | 5.4 → 5.5 ms | 1.2 → 1.0 ms | 133 → 65 |
| `leviathan`, 130 off | 6.7 → 6.4 ms | 2.2 → 2.0 ms | 104 → 57 |
| `beasts`, a full field of the four | 5.5 → 5.3 ms | 1.0 → 1.0 ms | 80 → 55 |

Drawing them takes the page 4.9, 5.3, 4.1 and 3.7 million instructions a frame, from 6.6, 6.9, 5.7 and 4.5 (`drawcost`).

The jump is no worse (`jumpframes`, each build's in turn on a busy machine): the longest seen frame of ten jumps 33 ms, from 50; of eighteen launches 100 ms, from 133, and 8 frames lost, from 15.
The animals’ shapes are built in 72 steps, the longest 16 ms; main built its 36 in a single step of 230.

**Turrets** (branch `ship-guns`): the gunboats', the dropship's and the Reaver's turrets are now the turret family's
light gun; see "Built" in `2026-12-23-main-batteries-design.md`.

### Step 3: the pieces

| Module | What it holds |
|---|---|
| `src/sim/pieces.js` | `PIECES`, what comes off each of the two; `createPieces`, `pieceHit`, `hurtPiece`, and what a lost one does: `gunGone`, `gunStands`, `launchPasses` |
| `src/sim/world.js` | a call where a ship is made and one in `hurt` (`losePiece`), a check in the two places an enemy fires; the event `pieceOff` (`id`, `piece`, `does`, `pos`, `by`) |
| `src/sim/ai.js` | `flightOf`: the flight figures of a ship with an engine gone |
| `src/render/` | `playership.js` `lose` takes the part off both versions, `wreckage.js` `shed` cuts it from what was drawn, `damagelook.js` smokes at its stump, `actors.js` leans the ship |
| `tests/tools/pieces.mjs` | the fights below, with pieces and without; `modelcheck` checks both ships with every piece gone (`stripped ...`) |

What differs from the design, and the rulings:

- **The hull covers a piece by the whole line of the shot**, not by five points along it as in the trial: those let a shot from above
  take the belly turret through the hull (94 of them in 160 fights, now 17). The engines come off as often as in the trial (81, from 83).
  So fewer pieces come off than the table above says: a gunboat loses 0.16 at average hands and 0.54 at good ones, from 0.34 and 0.86.
- **A bolt's, a missile's, an arc's or a flare's line is the way it flew**, whoever fired it and wherever they are by then; a blast's or a beam's
  is from whoever set it off. The trial took every one from where its shooter is, so a missile that came round to the engine did nothing to it.
- **A ship the Bloom fuses in the fight** keeps what it lost, is drawn grown over without it, and loses no more.
- **A piece's share is of the hull the ship has now**, so an elite's pieces are tougher by as much as it is.
- **A boss's own gunboats lose pieces too**; the trial left them out.
- **A frigate with a kit** launches one kind of missile from the whole ship, not one from each rack: with a rack gone every other
  launch passes in silence, with both gone all of them. A kitted gunboat's missiles are not on a turret and stay.
- **A rail gun's glint does not show for a turret that is gone.**
- **The lean is drawn only** (0.2 radians to the lost engine's side): the sim's own heading does not change. With both engines gone it leans neither way.
- **Nothing is said in the comms**: the design has no words for it. The field guide's tips for the two say it.
- **There is no joined game yet**, so no guest to tell; the event carries what one would need.

What it does to a fight, on the real build (`tests/tools/pieces.mjs`, the same seeds with and without):

| Fight | Hands | Time | Hull you lose | Pieces off, a ship |
|---|---|---|---|---|
| A gunboat alone, 160 fights | average | 0% ±1 | -1% ±1 | 0.16 |
| A gunboat alone, 160 fights | good | 0% ±0 | 0% ±0 | 0.54 |
| A missile frigate alone, 160 fights | average | 0% ±0 | 0% ±0 | 0.46 |
| A missile frigate alone, 160 fights | good | 0% ±0 | 0% ±0 | 0.23 |
| Sector 4, whole, 60 sectors | average | 0% ±0 | -1% ±2 | 0.34 |
| Sector 4, whole, 60 sectors | good | 2% ±1 | 3% ±3 | 0.41 |
| Sector 8, whole, 60 sectors | average | 0% ±0 | 2% ±2 | 0.29 |
| Sector 8, whole, 60 sectors | good | 0% ±1 | 0% ±2 | 0.52 |
| Sector 12, whole, 60 sectors | average | 0% ±0 | 0% ±0 | 0.18 |
| Sector 12, whole, 60 sectors | good | 0% ±1 | -1% ±2 | 0.49 |

As before, half to nearly all of the sectors ran to the seven-minute cap. Of hands that go for an engine, average ones take over
three times as long as at its middle, with the rule or without; good ones take 3.0 s in place of 4.0, still three times their second at its middle.
`killtime` is the same to 0.2 s, for every gun. The solo and squadron bands, `battlemodel` and `bosstime` pass, none changed.
Fleet battles, 96 each way, before → after: average hands win 46 → 48, in 5.7 to 9.8 → 5.7 to 9.4 minutes; unaided 43 → 49, in
6.6 to 7.4 → 6.5 to 7.4. A carrier with its gunboats takes as long, to the second.
