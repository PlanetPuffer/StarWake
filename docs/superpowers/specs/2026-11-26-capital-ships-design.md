# Capital ships

A new top class of ship, far above today's bosses: about 900 long and bulky (rings about 400 across), slow, solid, with its own turrets, launching
fighters and taking damaged ones back in. One per side. You cripple an enemy's in a rare solo sector; your own side's
stands with you in front-line sectors. Destroying one, landing on yours, and fleet battles are the next projects and
build on this one.

Builds on `2026-11-26-sides-design.md` and `2026-11-26-creature-expansion-design.md`. Concept sheet:
https://claude.ai/artifact/9WuJUZVoxKV8zPxY8KQo4h

## Why

The owner finds today's carrier and dreadnought too small to be real carriers (the biggest boss is about 120 across).
With sides in the game, each side needs a ship that reads as its fleet's heart: something you fly along and under, that
launches the fighters you are fighting, and that later you can land on and fight a fleet battle around.

## Decisions (the owner's)

- **A new highest class:** big, slow, its own defence system; it rolls ships out and takes ships in for repair and
  resupply. Today's carrier and dreadnought stay as bosses below it.
- **Crippled in normal sectors, destroyed only in fleet battles (approach C).**
- **An enemy capital is its sector's boss (approach A),** in rare solo sectors.
- **Keep those sectors, rare.**
- **It must not strain the computer.**

Added 2026-12-24: both navies' capitals are to be redrawn, as the Talon and the Axe (`2026-12-24-capital-look-design.md`).
(owner, 2026-12-24)

## Approaches considered

- **What you do to an enemy capital.** (A) Cripple it by breaking its parts; (B) destroy it every time; (C) cripple in
  normal sectors, destroy in fleet battles. **Picked C:** capitals stay enormous day to day, and the kill is saved for
  the battle built around it.
- **How it fits a sector.** (A) It replaces the sector's boss; (B) it sits alongside the waves and the usual boss;
  (C) uncrippleable scenery outside fleet battles. **Picked A,** rare: the cripple fight gets a home, and the sector
  stays a normal length.
- **The solid hull (my call, the owner handed over the how).** (1) One big sphere: you could not fly along or under it. (2) Collision against the real 3D model: more precise than
  anyone would notice, and slow. (3) A compound of simple solids laid out by the ship's plan, extending the compound
  box hulls bosses already have (`hullOf`, `shipHit`, `boxContact`, `awayFrom` in `src/sim/boss.js`) with a
  bounding-box check first and the new solid types. **Picked 3.** NPC avoidance treats obstacles as spheres today, so
  steering round a capital is new work.

## What gets built

### 1. The class

- Three capital ships, each about 900 long and bulky, about 400 across at its widest (the owner's, after flying the
  first one at 550: see "Built", the rework), from the concept sheet's feel (not exact geometry):
  - **Meridian carrier** (Compact): a long spine through three rings, hangar slots along the spine.
  - **Bastion** (Hegemony): a terraced fortress, armoured hangar bays on both flanks, a forge core.
  - **Hive-ark** (Bloom): a derelict capital swallowed in flesh, spawning sacs along its sides. It lands with the
    creature expansion's Bloom space; the first two do not wait for it.
- **Solid hull.** Each ship's plan lays out simple solids (boxes, cylinders, ring segments) along its length; ships,
  shots and missiles collide with those. You can fly along it, under it, and through the gaps between rings or
  terraces. Crashing into it hurts as crashing into a rock does. NPC ships steer round it (the existing avoidance,
  given the solids).
- **Movement.** It crawls at about a tenth of the player's cruise speed along a slow line through the sector and turns
  very slowly. It arrives by warp like everything else, with an arrival to match its size.
- **Parts,** on the system bosses already use for theirs (`hostsParts`): each breaks on its own.
  - **Turrets:** aimed guns covering the hull (the aimed-guns system), dealing the side's damage kind.
  - **Hangar bays:** real openings in the hull. Fighters launch from them in groups through the fight; a damaged
    fighter of that side may fly back in and come out repaired a little later. A destroyed bay does neither.
  - **Engines:** destroy them and it stops moving and turning.
  - **One thing only that side has:**
    - Meridian carrier: **ring shield emitters.** While a ring's emitters stand, that section of the ship is shielded;
      knock them out and the section opens.
    - Bastion: **armoured bay doors.** Each hangar is shut behind armour until the battery on the terrace above it is
      destroyed.
    - Hive-ark: **spawning sacs that grow back** unless the root beneath each is burned out.
- **Crippled.** Once most of its turrets and all of its bays are down (builder's exact rule), it is crippled: guns
  silent, launching nothing, drifting. It is never destroyed in this project; its hull has no health of its own here.
- Riders never take a capital ship, and nothing counts it as a quarry.
- **Every appearance is a fresh ship (my call).** Nothing about a capital carries between sectors or runs: a side's
  capital crippled in one sector says nothing about the next raid or a later fleet battle.
- **The carrier's ring shield (my call)** works as shields on parts already do (a jelly's `shieldFrom`, the Ovarch's
  glands under its plates): the turrets and bays of a section take no damage while that ring's emitters stand. There
  is no bubble that stops shots or ships.
- **The Bastion's bay doors (my call).** A shut bay launches nothing and takes no damage. A door opens to launch a
  group and stays open a few seconds: the bay can be hurt then. Destroying the battery on the terrace above jams the
  door open for good. The batteries are turrets and count in the crippled rule.

### 2. An enemy capital: the raid sector

- A rare solo sector in rival territory, marked on its route card as holding a capital ship: from about sector 6, at
  most one or two a run (builder's odds).
- **The capital warps in as the sector opens (the owner's).** You see its arrival, at its size, and then you watch
  it work: its waves are the groups its bays launch, in plain view, rather than ships warping in around you. It has a
  limited number of ships aboard (builder's count), shown so you can see it running down.
- **Repair and refill is its biggest point (the owner's).** A damaged fighter breaks off, flies back into a bay, and
  comes out a little later repaired and rearmed. So a ship you only wound comes back: finish your kills, or cut the
  bays. A fighter that is destroyed is gone from the count for good. This is what makes a capital different from a
  boss that spawns adds.
- There is no other boss and no waves from elsewhere; a thin escort arrives with it. Crippling it clears the sector.
- Pay (my call): a raid-sector rule of its own, the top of that sector's boss-pay band (what a weight of 1 pays), so
  the existing bosses' places on the ladder and their pay do not move. It counts as a boss downed for mastery and
  standing, and has an entry in the Encounters tab.
- The harness gets a model for it, and its sector sits in the bands like a boss sector.

### 3. Your side's capital: the front line

- In a share of front-line sectors (builder's share; not every one), your side's capital is there. Your allies launch
  from its bays instead of warping in, damaged allies fly back in to be repaired, and its turrets cover the space
  around it, so fighting near it is safer.
- Its turrets and the allies it launches never hurt the attacking side's boss or its adds, and its turrets' kills pay
  you nothing (my call): the capital covers you, it does not win the sector. Its turrets reach only the space near its
  hull. The allies it launches are your wing (the front-line rule: their kills pay you full points), within the wing's
  usual count.
- It cannot be damaged in a normal sector. Enemy fire and rams do nothing to it; only fleet battles put it at risk.
- You cannot land on it yet. Its bays are real openings, sized and placed so the landing project can use them: you can
  fly into one, and nothing happens.

### 4. Performance

- A capital sector must run as smoothly as today's busiest boss sector. No budget exists in code yet, so PR 1 sets
  one (my call): a headless benchmark of the sim's step time in today's busiest boss sector becomes the baseline, and a
  test holds a capital sector within a stated margin of it. Frame rate is measured by the builder as before and after
  on the same machine and build settings (the perf overlay, `src/ui/perf.js`), stated in the PR, and the owner checks
  it on the bench build before the next PR starts.
- Means, not rules: one shared geometry and instanced parts per ship; a broad check against the ship's bounding box
  before any solid is tested, so nothing far from it pays for it; a cap on fighters out at once from a capital;
  detail on the hull scaled by the quality setting.
- If a budget cannot be held, the builder cuts detail or fighter counts, never the solid hull or the parts, and says
  what was cut.

## Goals

- It reads as a huge working ship, not a boss with a bigger health bar.
- Each side's capital asks for a different attack.
- Your own side's capital makes a front line feel like your side's ground.
- It runs smoothly.

## Non-goals (this project)

- Destroying a capital ship, landing on one, fleet battles and the bigger arena: the next two projects.
- Rogue capital ships (the sides design: rogues have none).
- Changing today's carrier and dreadnought bosses.

## Anti-goals

- A capital that fills the sector or blocks every route through it.
- A fight that is only a long health bar.
- Frame drops or a slow sim.
- An allied capital that can be lost in a normal sector, or that wins the sector for you.

## Constraints

- After sides PR 3 (territory, front-line sectors). The Hive-ark after the creature expansion's Bloom space.
- Deterministic; every new draw on its own forked stream. House rules as the sides design.
- Original designs: no wedge-shaped capital ships, nothing recreating an existing franchise's ships.

## Suggested PR order

1. The class: the solid hull, movement, arrival and the look, on the Meridian carrier, viewable by a debug key; the
   performance baseline and budget.
2. Parts and crippling: turrets, bays launching and recovering fighters, engines, the ring emitters; the raid sector
   with the Meridian carrier as its boss; pay, Encounters, harness.
3. The Bastion, with its armoured bay doors.
4. Your side's capital in front-line sectors.
5. The Hive-ark (after Bloom space).

Semver: minor each.

## Recorded for the next projects (the owner's, not built here)

- **Fleet battles: the goal** is to bring down the enemy capital before yours falls. Both capitals have health; the
  fleets wear each other down about evenly, and you tip it by attacking the enemy capital's parts or defending yours.
  It ends with the kill and a break-up. It pays more than a boss sector and gives the most standing.
- **If your capital falls,** the battle is lost but the sector goes on: a warp hole opens. You may leave for the next
  sector with no clear bonus and no standing, or stay and fight; kills still pay, and crippling the enemy capital alone
  earns a reduced clear bonus and no standing.
- **A fleet battle starts with you inside your capital's bay,** launching into the fight: you join your fleet before
  the jump and arrive aboard.
- **Landing:** on your side's capital, to repair, resupply, change loadout or swap ships, then take off.

## Left to the builder

- Every number: sizes about 900 long, speeds, part counts and health, launch group sizes and timing, repair time,
  the crippled rule, raid-sector odds, the share of front-line sectors with a capital, the fighter cap.
- The solids' layout per ship and how fine it needs to be to fly through the gaps fairly.
- The arrival effect and the crippled look.

## Built

### PR 1: the class (the Meridian carrier, the solid hull, movement, arrival, the look, the budget)

Numbers as above unless named here.

- *(My call)* **A capital ship is not an enemy.** It lives in `sim.capitals` (`src/sim/capital.js`), so no targeting,
  quarry, foe list, scoring or hurt code sees it. It has no `dmg`: nothing can hurt it, and the player's Ram plate
  does nothing to it. One at a time (`sim.warpCapital(position, quaternion)` returns null while one flies, and on a
  surface).
- **The solid hull is the bosses' hull, generalised.** `src/sim/solids.js` has three solids, each in its host's frame
  and perhaps turned: a box, a cylinder round its z, and a ring (an annulus round its z, its hole a face of its own):
  a distance, a way out and a segment's first entry, exact (a ring's entry solves the quadratic against its outer and
  inner faces). `hullOf` builds `{ solids, min, max, reach }` from a plan's `boxes` (the bosses', as before) and its
  `solids`; `shipHit` checks the reach sphere, then the hull's own bounding box, before any solid; `nearHull` is that
  box check for a point. The bosses' boxes are box solids now (`hull.boxes` → `hull.solids`, `boxContact` →
  `solidContact`); they hit, measure and push out exactly as before. A turned solid grown by a pad reaches past its
  unpadded bounds by up to √3 of the pad along a host axis (`solidSpread`), so the hull's box is grown by that much
  before any solid is tested, and no hit a turned box would take is lost (a regression the review caught).
- **The Meridian carrier** (`src/gen/capitalplan.js`, `MERIDIAN`) is 550 long and 216 across its rings: a box spine
  (80 wide, 50 tall) from a round prow (a cylinder, 30 round) to an engine block with three nozzles, three rings
  (inner 90, outer 108, 18 thick) at −150, 0 and +150 on four diagonal spokes each, a bridge on its back, and eight
  hangar slots, four a flank, cut into the spine between the rings (40 long, 36 tall, 32 deep, open to the side;
  floor and ceiling plates, bulkheads between them and the core at their back). 37 solids. It is drawn from the same
  solids, so every gap you see is one you can fly through: a ring leaves about 40 to 65 clear round the spine above,
  below and on both sides. Ivory hull, darker trim on the spokes, engine block and bridge, azure stripes down its back
  and flanks, round each ring and the prow, pale blue engine mouths, an azure lamp over each slot.
- **Movement.** 6 a second (a tenth of cruise, `CAPITAL_SPEED`), straight on; past 1100 from the centre (the arena's
  edge less 500) and heading out, it turns for the centre at 1.5° a second (`CAPITAL_TURN`), its top kept up.
- *(My call)* **The arrival** takes 2.5 s (`CAPITAL_ARRIVAL`, against a boss's 0.8): it is drawn sliding in from three
  lengths (1650) behind its spot with the boss arrival's (1 − p)⁴ easing (shared through `slideShare` in
  render/arrival.js), with streaks laid along the way its stern and its middle ring's two tips came, and three flashes
  (nose, middle, stern) as it arrives. Its jump sounds at full volume, stretched to its 2.5 s and pitched down. Until
  it has arrived nothing collides with it and it breaks no rocks (the hyperspace rule).
- **What collides with it.** The player, enemies, the wing and a distress call's freighter are pushed out of its
  solids, a crash by their closing speed as into rock. Bolts stop on it with a puff (the ground's hit), the lance
  stops at it, and missiles, beams, a sniper's or a beam tower's trace and a rail slug stop on it
  (it is in `hitsTerrain`). The hull is in `ai.js` `avoidance`, which the enemies and the wing both steer by: a ship
  whose path ahead comes within its radius and the avoidance margin of a solid is pushed across its path, away from
  the solid; a path through a ring's gap or far from it feels nothing.
- *(My call, for the budget)* **It breaks the rocks it meets every 0.25 s** (`CAPITAL_GRIND`), not every step as a
  boss does: it crawls 0.1 a step, and a sweep of its bulk every step cost the busiest fight a third of its step time.
  The sweep checks each rock against the hull's box before any solid.
- **The debug key, Shift+H,** warps a Meridian carrier in 650 ahead of the player, broadside (its nose along their
  right), its whole length in view.
- **Draw cost.** Two meshes a ship (its hull, painted by vertex colour, and its lights), built once as it first
  appears; at low quality its round parts have 24 sides instead of 64 and it has no windows.
- **The performance baseline and budget.** `npm run bench` (`bench/step.mjs`, on `tests/benchkit.js`) times every
  boss's sector-12 fight headless. As built, in ms a step (they move with the machine's load): carrier 0.07,
  dreadnought 0.08 to 0.09, leviathan 0.06, ringfort 0.04, ovarch 0.06, Ironmaw 0.11 to 0.15, maelstrom 0.10 to 0.12,
  prism 0.15 to 0.20. The prism's is the baseline (`BUSIEST_BOSS`). `tests/capitalperf.test.js` holds three things,
  timed in turn: a sector with the carrier in it (its waves coming, the player fighting along its hull, about 0.04)
  within 15% of the baseline; what the carrier adds to that sector (the same sector timed without it) under half the
  baseline (it adds 0.003 to 0.05, 2 to 30% of it, by how near its hull the fight runs); and the carrier stacked on the prism's own fight (which no sector does)
  within 40% (it adds 0.007 to 0.02, 5 to 12%). Nothing was cut from the hull.
- *(My call)* **The hull avoidance feels the hull at points along a ship's path ahead no more than its reach apart**
  (at most 12), so a fast ship cannot step over a 10-thick spoke between them. Before the review it took five fixed
  points; ships then ground along the hull, and the carrier cost its sector about 0.05 ms a step more on the same fight.
- **Frame rate was not measured.** The builder's browser pane was hidden through the session, and a hidden page is
  throttled: the game's own counter read 52 FPS in that pane before the carrier appeared, but the game clock barely
  moved between frames, so neither that nor any after-figure is a measurement. The carrier was seen to warp in and
  draw correctly there (and its hangar glow was dimmed after it bloomed into white blobs); flying along it, under it,
  through a ring and into a slot is covered by the sim tests, not a browser flight. Per §4 the owner checks frame rate
  on the bench build before PR 2 starts (in the backlog).

### The rework: bigger, bulkier, detailed and armed (the owner's feedback on PR 1)

The owner flew round the PR 1 carrier (Shift+H): it ran "pretty smooth", but it "doesn't feel big enough", "looks a
bit bland", and a capital needs "bigger weapons" scaled to it. It read small because it was long but thin (a girder,
not a warship), it arrived far enough away to be seen whole, and nothing on its surface gave the eye a scale. §1's
sizes are amended to about 900 long for all three capitals. What changed (numbers as PR 1 unless named here):

- **The Meridian carrier is 900 long** (from 550): a spine 160 wide and 100 tall (from 80 by 50), from a round prow
  (a cylinder, 50 round) to an engine block (220 wide, 140 tall) with three nozzles 26 round, three rings 400 across
  (inner 170, outer 200, 30 thick, from 216 across) at −270, 0 and +270 on four diagonal spokes each, and a bridge on
  its back (48 wide, 60 tall, 70 long). A ring leaves 60 clear above and below the spine and 45 to each side of the
  middle of its gap. 47 solids (from 37): the main batteries' 12 are new, and the outer rings' hubs merged into the
  blocks they sit on.
- **The hangar slots are unchanged** (eight, four a flank, 40 long, 36 tall, 32 deep, open to the side, the same
  `bays` shape): they now look small against the hull, which is the point. The decks above and below them are 32
  thick.
- **Its guns, modelled, not firing yet,** in a new `mounts` list on the plan (each `{ name, kind, pos, up, aim,
  size }`). Six **main batteries** (`main-fore-dorsal`, `main-fore-ventral`, `main-aft-ventral`, `main-ring1-dorsal`,
  `main-ring2-ventral`, `main-ring3-dorsal`), each a turret 36 across and three barrels 70 long, aimed along the nose;
  each is two solids (its housing and its barrels, naming it as their `mount`), so a ship flying into them is pushed
  out. 36 **point-defence mounts** (`pd-1` to `pd-36`, 6 across), along the blocks' back and belly edges, round the
  rings' outer faces and on the bay sections' flanks, drawn only: they stand no more than 4.5 proud. Capital ships
  PR 2 gives the small ones their function as breakable turrets, fleet battles PR 2 the main ones their broadsides;
  both only attach behaviour to these mounts.
- **Detail, all baked into shared geometry** (three draw calls a ship: its hull, its lights and its marker lamps, the
  third its own so its lamps blink, a flash every 1.6 s): tone-varied hull plates over every outward face of the
  spine, blocks, engine block and bridge, with a dark panel line at every fourth seam; rows of lit windows along the
  flanks, the bridge and round each ring's outer face (2,219, about 72% lit); ribs inside each ring and bands round its
  spokes, strip lights inside the rings and along the spokes; fins and bands on the engine block and nozzles, a glow
  ring round each engine mouth; antenna masts and sensor dishes on the bridge, the prow and the engine block; running
  lights (port red, starboard green) on each ring's tips and amber marker lamps at the nose, the engine block's
  corners, the masts and the rings; azure at its scale: broad stripes down its back and belly, a lintel over the bays,
  a band down the aft block, bands round each ring and the prow, and a hull code (three bars and four blocks) on the
  fore block's flanks. Nothing drawn stands more than 6 off a solid (a test checks every vertex), so every gap drawn
  is one to fly through. About 26,000 triangles at high quality, 11,000 at low, which drops the windows, plating,
  panel lines and ribs and draws round parts with 24 sides; built once in about 55 ms as it first appears.
- **Movement:** still 6 a second (a tenth of cruise) and 1.5° a second (a turn about 229 round); it now turns for the
  centre past 700 inside the arena's edge (from 500), so every part of its hull keeps a 1,600 arena whichever way it
  heads out (a test). Two keep a 2,600 battle arena, starting 1,200 apart on opposite headings, never within 600 hull
  to hull over five minutes (a test).
- **The arrival** slides in from three lengths (2,700) behind; its streaks are laid as a ship 50 round lays one and
  its flashes are 80 across. **The debug key** warps it in 300 ahead (from 650): too near for its 900 to fit the
  view, so you look along it; its near ring face is 100 off.
- **The step-time budget held, after work on the hull checks.** At the new size the carrier first added 0.060 ms a
  step to its sector (39% of the baseline, against PR 1's 0.004 on the same machine): more of the fight ran inside its
  far bigger bounding box, where every solid was measured. Four exact rejections fixed it at the root: each solid
  carries its `extent`, and the avoidance, `hullGap`, the push-out and `shipHit` skip a solid whose extent puts it out
  of reach before measuring it; and a long hull grinds rocks from the grid cells its box (as it lies) overlaps, a new
  `queryBox`, instead of a cube its reach across. As built (the bench fixture's carrier now 250 ahead, 50 clear of its
  rings): the carrier adds 0.036 to 0.056 ms a step to its sector (23 to 33% of the prism's baseline, 0.142 to 0.167,
  over six runs either side of the last rebase; the budget is under 50%), its sector steps at about half the baseline
  (the budget: within 15% over), and stacked on the prism's fight it adds 6 to 18% (the budget: 40%; PR 1 measured 12
  to 19% here). Nothing was cut.
- **Fleet battles PR 2 merged first, and moved with the hull:** its broadside spots (the plan's `guns`) sit on the new
  blocks' flanks (81 out, at −330, −295, +300 and +345, each still inside the hull 30 along it either way), its core
  stays at the middle hub, whose flanks are now 80 out, so fire within 90 of the core strikes it (`CORE_REACH`, from
  45) and an exposed core glows 100 round (`CORE_GLOW`, from 52); the Hegemony's paint gained the new colours (guns,
  panel lines, windows, lamps). Its bench fixture's carrier is 250 ahead too. The broadsides still leave from those
  flank spots, not from the main batteries drawn on the back and belly: firing them from the batteries' muzzles is in
  the backlog.
- **Frame rate was not measured** (the builder's browser pane was hidden and throttled; the owner was away). The
  carrier was seen to warp in and draw in a build on its own port, and stills of it from several distances were
  rendered from the same mesh. The owner re-checks frame rate with Shift+H (in the backlog).

### PR 2: parts and crippling, and the capital raid

Built working alone: every *(my call)* below is a ruling made without the owner. Names: the rogue raid already owns
"raid" in the code, so the raid sector is the **capital raid** (`src/sim/capitalraid.js`, a card's `capital`, the
run's `capitalRaids`).

- **Its parts are bosses' parts** (`hostsParts`/`bossParts`), pinned on only for a raid (`warpCapital(..., { parts:
  true })`): the Meridian's 36 point-defence mounts carry `pdturret`s, its 8 hangar slots `bay`s, its 3 nozzles
  `engine`s, and each ring two shield `emitter`s on its outer face abeam (6), sections fore, mid and aft by z. 53
  parts. They are enemies of the capital's side, fenced (no quarry draws them, and they draw none), so riders never
  take one and nothing hunts it; the capital itself stays out of `sim.enemies` and has no health (PR 1's rule).
  *(My call)* Every part pays as a boss's part does: their share of the pay (below) less the clear's, by their POINTS.
- **Turrets** fire their side's damage kind (the Compact's energy), turning on their mounts and firing within 500 in
  their mount's cone, a bolt every 4.7 s each (the bands put it there, below). About a fifth of the 36 bear on a
  player near the hull (measured from the mounts, the reason the harness takes a quarter).
- **Ring emitters** shield their section's turrets and bays: a hit on one says so (a `shield` hit, the weak spark) and
  does nothing while either of its ring's emitters stands. No bubble is drawn.
- **Engines** drive it: its speed and turn are the share of its engines standing; with all three down it neither
  moves nor turns.
- **Crippled** with 24 of its 36 turrets down and every bay (`CRIPPLE_TURRETS`): its guns go silent, it launches
  nothing, it drifts (its way falls by a tenth a second) and rolls over at 0.6° a second about its length, its lamps
  go dark and its lights burn at a fifth. It is never destroyed. *(My call)* It counts as defeated (a boss downed,
  for mastery and so standing) only when the player breaks the part that cripples it; fighters already out fight on.
- **Bays launch and recover fighters, in plain view.** Its complement is 0.47 of what its sector's waves would weigh
  (`COMPLEMENT_SHARE`, planned on the `capital complement` fork: about 23 ships from sector 8, the waves' size being
  capped by then), held behind all its bays. The first groups, up to 3 ships, warp in beside it as its escort; each
  bay then launches its next group every 5 s, a ship every 0.45 s out of its mouth, while the field (the sector's
  `fieldMax`, 8 in a rival's space; parts not counted) has room. A fighter hurt to 0.4 of its hull breaks off (its
  guns held, marked DOCKING on the HUD), flies to a point 70 out in front of its nearest standing bay, then in; once
  inside it is stowed, repaired and rearmed over 9 s, and comes out first, from that bay, whole. A destroyed bay
  launches nothing more and takes no one in; the fighters stowed or launching in it are lost with it, and those
  making for it turn for another.
- *(My call)* **A bay is one slot, shared:** its fighters and the player use the same mouth and deck. The player
  cannot land in a destroyed bay (`landing.js` `bayOpen`); your own capital carries no parts in this PR, so the rule
  waits for PR 4 to matter there.
- **The capital raid sector.** A route card in a rival's space from sector 8 (`CAPITAL_RAID_FROM`), never a planet's,
  holds one with odds 0.3, drawn on its own stream; at most one card of a draw and two a run. *(My call)* **From 8,
  not about 6:** the bands put it there (below). The card names it in the boss's place (CAPITAL SHIP · MERIDIAN
  CARRIER) and has no twist. The capital warps in 750 ahead, broadside, as the sector opens; there are no waves, no
  boss and no distress call; crippling it clears the sector. It pays the top of the sector's boss-pay band (what a
  boss of weight 1 pays, `bosspay.js` `capitalPay`), half as the clear and half over its parts, so the bosses'
  ladder does not move: 9,000 in sector 8, 14,330 in 12.
- **Who meets one.** Only the Compact has a capital (`CAPITALS`), so only a pilot whose rival's space is the
  Compact's meets a raid: a Hegemony pilot, or an unaligned one. A Compact pilot meets none until the Hegemony's
  Bastion (PR 3) fills its slot in `CAPITALS`. The raid's capital and its fighters fly for whoever holds the space.
- **The words.** The phase line reads CAPITAL RAID · CRIPPLE IT; the readout, MERIDIAN CARRIER · FIGHTERS n ABOARD ·
  n OUT · [n IN REPAIR ·] BAYS n/8 · GUNS n/36, then MERIDIAN CARRIER CRIPPLED. Messages on its arrival, the first
  fighter to dock (repaired, it comes back), a bay lost with the fighters aboard it, and the clear. An Encounters
  section, Capital ships, holds the Meridian: its parts, their weaknesses, its hull as their sum, its pay from sector
  8 and where it is met.
- **The debug key, Shift+Z,** rebuilds the sector as a capital raid in the run's first rival's space, or back to a
  plain sector. *(My call)* A side with no capital of its own (the Hegemony, for a Compact
  pilot) sends the Meridian in its paint, standing in for the Bastion. J in a raid cripples it, unscored.
- **The harness** (`tests/curvekit.js` `raidCost`, `tests/curve.test.js`): the raid's fighters as one wave that
  keeps the field full while it lasts, all of the holder's side (no infighting, no wing), their soak 1.1 times
  (`RETURN_WORK`: the hull above 0.4 of those who get home is worked twice, about one in six); its parts (24 turrets,
  every bay and every emitter) as the boss's work; and to its attrition the turrets' fire while you break them, a
  quarter of those standing (`TURRETS_ON_YOU`). Both factors are the model's assumptions. For a Hegemony and an
  unaligned pilot every band holds: attrition and kill time to 12 and to 15, the step into a raid from the Compact's
  space the sector before and from the raid before (8%), upgrades (stock sector 8 at 4.1× and 4.6×) and the gun
  tracks (gunned sector 12 at 0.905× and 1.02×). No band was loosened. To get there *(my call)* the numbers this PR
  left were tuned: the complement from 0.8 to 0.47, the turret's fire interval from 1.2 to 4.7 s, a bay's hull and
  shield from 220/60 to 140/30 and an emitter's from 160/60 to 100/30, and the raid from sector 6 to 8: from 7 a
  Hegemony pilot's step into a raid from the Compact's space is at least 10% while an unaligned pilot's gunned floor
  holds, whatever the mix (their ratio is fixed by the pilots, not the raid), so no tuning fits sector 7. The window
  at 8 is narrow: the Hegemony's step is 7.0% (the band 8%) and the unaligned gunned floor 0.905 (the band 0.9), so a
  change to either side's fire or the pilots moves it.
- **Draw cost.** The turrets are instanced (`src/render/turrets.js`): every live turret of one design and paint shares
  one InstancedMesh per material and mount group (its base, its yawing body, its pitching barrels), at most 8 for all
  36, posed from the sim's aim each frame, a dead one dropped; up to 72 (two capitals). The capital's own mesh leaves
  its point-defence mounts bare when it carries parts. The bays, engines and emitters are 17 ordinary part meshes.
  Parts arrive with the capital, sliding in with it.
- **The budget held.** `tests/capitalperf.test.js` adds a raid (sector 12, the Meridian with every part, its turrets
  firing and its bays launching, 25 s in): 0.135 to 0.138 ms a step against the prism's 0.17 to 0.19, 22 to 29% under
  the baseline (the budget: within 15% over). The fighters are capped by the field; `tests/fleetperf.test.js` holds.
- *(My call)* **A rank's extra route card** (a Brigadier's, from the ranks PR that merged alongside) never holds a
  capital raid (`capital: null`): it is drawn from its own stream, which draws no raid, so no other card shifts.
- **The review** (a fresh reviewer on the whole diff) found the music staying calm through a raid (its phase was not a
  fight; fixed, tested) and a launch the field refused losing that fighter from the count (it now stays aboard and goes
  the next step; tested), and three tidies (a guard that could never fire, a count passed twice, two comments), all
  made. Nothing was deferred.
- **Frame rate and the look were not checked in a browser**, nor was the Encounters show's framing of a 900-long ship:
  all three are in the backlog for the owner on the bench build.

### PR 3: the Bastion, with its armoured bay doors

Built working alone: every *(my call)* below is a ruling made without the owner. **One band does not hold** (below):
the brief's rule is to stop and report, so the PR is opened as a draft and not merged.

- **The plan** (`gen/capitalplan.js` `BASTION`): a terraced fortress 900 long, 388 across its sponsons and 268 from its
  keel to the citadel's roof. A base keep (260 wide) runs most of its length, a keel steps down under it and two
  terraces step up over it (200 and 120 wide), the upper one carrying a citadel aft; a canyon cut across both terraces
  amidships holds the **forge core**, an upright cylinder glowing in its floor; two **prongs** reach forward from the
  keep with an open slot between them; an engine block of four nozzles closes the stern. On each flank two armoured
  **sponsons** each hold two hangar bays (the Meridian's size) behind doors. 57 solids, the same it is drawn from and
  collides as, plus its 8 doors (below). Its main batteries (9, `main`) stand on the terraces, the shoulders, the
  prongs and the keel; 24 point-defence mounts (`pd`) line the lower terrace's shoulders, the keep's back edge and its
  belly; 8 **terrace batteries** (`terrace`, a third kind of mount) stand on the sponson roofs, one over each bay,
  naming the bay's `door`. Graphite hull, bronze trim and markings, amber engines and lamps, an orange forge.
- **The plan's fields are the Meridian's** (`design`, `solids`, `bays`, `rings`, `engines`, `mounts`, `partMounts`,
  `guns`, `core`, `colors`), with three added to both: `doors` (the Meridian's empty), `cripple` (below) and, on the
  Bastion, `terraces` (for the look). Its parts have the Meridian's shape (`kind`, `mount`, `pos`, `normal`, and
  `section`, `shields`, `bay`), with a terrace battery's `door`; a part's mount (`boss.js` `createMount`) carries its
  `door` (null but on a battery). `CAPITAL_PLANS` holds both.
- **The stand-in is gone.** `CAPITAL_PAINTS` and `capitalPaint` are deleted: each capital is drawn in its own plan's
  colours (`buildCapitalMesh(plan, quality, pd)` takes no colours), and `CAPITALS` (`capitalraid.js`) is `{ compact:
  'meridian', hegemony: 'bastion' }`.
- **The doors** (`sim/capitaldoors.js`). A door is a solid of the hull while shut: a slab flush with its bay's mouth,
  as tall and long as the opening, so a shut bay is hull to fly or shoot into. *(My call)* **A shut bay takes no
  damage**: a hit on it says so (the weak spark, as on a shielded part). **A door opens** to launch a group: it swings
  open over `DOOR_OPENING` (0.6 s), the first fighter going once it is open all the way, and it stays open while the
  group goes and `DOOR_HOLD` (4 s) after the last, then swings shut; the bay can be hurt only while it is open all the
  way. *(My call)* It also opens for a fighter of its own making for it to dock, from the moment it breaks off, so a
  hurt fighter is never shut out. **Destroying the battery above a bay jams its door open for good.** *(My call)*
  **What you see shut is what you hit:** the sim owns each door's swing (0 shut to 1 open), its hold and whether it is
  jammed; the door's solid leaves the hull only once it is open all the way and is back as it starts to shut, and the
  drawing poses the halves from that same swing, so a door drawn anything but open is a solid (the review's finding:
  the first build cleared the solid at once and drew the swing on a clock of its own).
- **The terrace batteries** (`terracegun`): armoured, big, 120 hull and no shield, 150 points, firing the Hegemony's
  explosive shells every 1 s at you on their side of the hull, silent once their capital is crippled; they are turrets
  and count in the crippled rule (`capitalraid.js` `TURRETS`).
- **Crippled** with `cripple` turrets down and every bay: the Meridian's 24 of its 36 (as PR 2; `CRIPPLE_TURRETS` is
  now the plan's field), the Bastion's 21 of its 32 turrets and batteries (two thirds of them, as the Meridian's).
- **Its parts:** a point-defence turret on each pd mount (24), a battery on each terrace mount (8), a bay at the back
  of each hangar (8) and an engine in each nozzle (4): 44. *(My call)* **No ring emitters and no sections**: its
  defence is its doors. Its point-defence turrets are the Meridian's `pdturret`, firing the Hegemony's kinetic fire
  (its batteries fire explosive shells, `sides.js` `BLASTERS`).
- **Landing stays as forgiving.** *(My call)* Your own side's Bastion opens the door of the bay the HUD's cue names as
  you come within its 250 (`landing.js` `approachOf`, which now names its capital too), holds it open while you land
  and are aboard, and lets it shut `DOOR_HOLD` after you leave; so you land at full throttle as on the Meridian. A
  rival's Bastion opens nothing for you: its shut doors are hull.
- **Wired where the stand-in was.** A Compact pilot's raid card in Hegemony space holds the Bastion (a Hegemony pilot
  meets the Meridian; an unaligned pilot only the Meridian, by the ruling below). **Shift+H** warps in your side's capital (an unaligned pilot's, a
  Meridian); **Shift+X** stages the Compact's Meridian against the Hegemony's Bastion; **Shift+Z** builds the raid
  with the capital of the side holding the space. The Encounters "Capital ships" section holds the Meridian and the
  Bastion (its entry: its doors, its batteries, its crippled rule; a part entry for the battery). The HUD names it
  BASTION (`CAPITAL_NAMES`).
- **In a fleet fight** its broadsides leave from four spots on the keep's flank between and beside the sponsons
  (`guns`), and when its bar is down its **forge core** lies exposed in the canyon (`core`): *(my call)* it is struck
  from above, down the canyon; fire on its flank lands past `CORE_REACH`. It breaks up into sections of its own
  solids (its doors go with its hull, in no section).
- **The look** (`render/capital.js`): the shared builders (solids, guns, mounts, plating, panel lines, windows, engine
  bands and lights, bays' lamps) serve both designs; what each has of its own is a `DETAIL` entry. The Bastion has
  bronze bands along its terraces' and keep's flanks, two down the upper terrace, a lintel over each bay, bands across
  the prongs' noses and the citadel's face, a hull code on each prong; buttresses down the terraces, ribs down the
  keel, its forge's rim and ribs, masts and dishes; the forge's glowing crown and the canyon's glow round it, running
  lights on the sponsons; marker lamps at the prongs, engine, masts and sponson corners. At high quality 2,294 lit
  windows and 2,368 plates, 27,598 triangles (the Meridian: 2,219, 1,226 and 26,030); at low, 10,774 (10,856). Its
  **doors are a fourth draw** (an InstancedMesh, two halves a door) whose halves slide apart into the decks over and
  under the bay as the sim swings it. A battery is drawn at its mount when the capital carries no
  parts, no taller than 1.6 point-defence mounts (`MOUNT_RISE`), so nothing stands more than 6 off the hull; with
  parts, the live battery is an ordinary part mesh.
- *(My call)* **The Encounters show's test** counted a fighter gone aboard its bay as dead (the Bastion's show docks a
  floored escort): a docked fighter launches again, so `tests/show.test.js` no longer counts one as dead.

**The harness.** `tests/curvekit.js` `capitalParts` takes the work as every battery, the cheapest of the other
turrets up to `cripple`, every bay and every emitter; standing while you work, half the batteries and the turrets
less half the rest; `raidCost` takes each turret role's fire at its own interval, typed by its side. Both
assumptions of PR 2 (`RETURN_WORK`, `TURRETS_ON_YOU`) are unchanged. No band was loosened. With the battery's fire at
1 s:

| Raid in | Pilot | Gunned, 12 (≥0.9) | Stock, 8 (≥3) | Step from the sector before (≤8%) |
|---|---|---|---|---|
| Compact space (Meridian) | Hegemony | 1.022 | 4.63 | 7.0% |
| Compact space (Meridian) | unaligned | 0.905 | 4.10 | 2.3% |
| Hegemony space (Bastion) | Compact | 0.910 | 4.13 | 6.8% |
| Hegemony space (Bastion) | unaligned | 1.150 | 5.22 | 13.4%: cannot occur (below) |

**The band that could not hold:** in Hegemony space the Compact pilot's gunned floor and the unaligned pilot's step into
the raid pull opposite ways, and no number of the Bastion's moves one without the other. A Compact pilot carries
shields, so the Hegemony's fire (kinetic or explosive) hurts them less than it does an unaligned pilot's untyped hull;
every time-based lever (the battery's fire, its hull, the doors' timing) adds about 0.6 to 0.7 as much to the Compact
gunned pilot at sector 12 as to the unaligned maxed pilot at sector 8, where both bands would need about 0.95. The
battery's fire interval against the two: 3.5 s gives 0.776 and −2.9%, 1.6 s 0.840 and 4.8%, 1.3 s 0.867 and 8.1%,
1.0 s 0.910 and 13.4%. Its hull, a shield, its class and kinetic fire were tried; none parts them. A later raid does
not help: the unaligned step is at least 9.6% at every sector from 8 to 15. The ways out were (a) a lower gunned
floor for a Compact pilot's raid, (b) a looser step band for an unaligned pilot's Bastion raid, (c) an unaligned pilot
meets only the Meridian, or (d) a change to the model (the turrets on you, or typing the raid's fire by the pilot's
defences).

**The ruling: (c), the coordinating session's call, not a loosened band.** Every real player picks a side on first
launch, so an unaligned pilot flies only in tests, the harness and the title's backdrop; no band the owner set moves.
The battery stays at 1 s (the Compact pilot's floor holding at 0.910). The rule sits where the raid is drawn:
`capitalraid.js` `UNALIGNED_MEETS` (only the Meridian) and `raidCapital(side, holder)`, which `raidCard` uses with the
run's side, so an unaligned run's card in Hegemony space never holds a raid (`tests/capitalraidcards.test.js`), and
the harness (`tests/curve.test.js` `raidersOf`) meets the same capitals, so the unaligned Bastion case is gone from the
bands. A Compact pilot meets the Bastion and a Hegemony pilot the Meridian, as designed. Option (d) stays in the
backlog for the owner to revisit the model; if it changes, `UNALIGNED_MEETS` can go.

**The budget held** (`tests/capitalperf.test.js` and `tests/fleetperf.test.js` now time the Bastion beside the
Meridian in every case, the stacked one too; `npm run bench`, one run on the build machine, its baseline the prism's
fight at 0.166 to 0.183 ms a step): a sector with the Meridian 0.044, with the Bastion 0.036 (0.043 without either);
a raid, the Meridian's 0.105 (−37%), the Bastion's 0.128 (−23%); on top of the prism's fight the Meridian +12.6%, the
Bastion +11.2% (budget 40%); a Meridian and a Bastion trading broadsides, the Meridian breaking up and the Bastion
breaking up all well under the baseline, the two capitals adding 12%, 5% and 0% of it (the budget: within 15% over,
under 50% added). *(My call)* A raid is timed with `raidPilot` (`tests/benchkit.js`), which turns back for the hull
past 100 beyond the capital's reach: the boss pilot chased the Bastion's fighters 800 off it, flattering its time.

**The review** (a fresh reviewer on the whole diff) found the doors' drawing and their solid out of step for 0.6 s
each way (fixed from the root as above, tested: a bay is unhurt mid-swing, and each frame a door's solid is in the
hull exactly when it is drawn anything but open); the raid bench drifting off the Bastion (fixed, `raidPilot`, and
the test checks the player ended near the hull); the stacked bench timing only the Meridian (both now); a latent
splice of the wrong solid and the doors' solids found by their order in the hull (both gone with the rewrite: each
door knows whether it is in the hull, and its solid is built apart); two weak test assertions (rewritten); the spec
calling the point-defence fire explosive; the CHANGELOG not saying unaligned pilots met the Bastion too (since ruled out, above); and tidies
(an import order, `hurt`'s doc comment, a duplicated `PD_SIZE`, the bays' role set, the doors' instance buffer not
disposed), all made. *(My call)* Kept: the Reaver's roadmap row set to merged #170, as the brief asked.

**Not checked:** frame rate, the look in a browser (the doors sliding, the forge's glow, the battery heights) and the
Encounters show's framing of the Bastion. The mesh was checked headless (every vertex within 6 of the hull, doors
shut and open; the triangle counts above). In `docs/verify-checklist.md` for the owner (Shift+H, Shift+Z, Shift+X).

### PR 4: your side's capital in squadron sectors

Built working alone: every *(my call)* below is a ruling made without the owner. "Front line" is read as a squadron
sector on the route (the sector mix), defence or attack.

- **Where it appears** (`sim/yourcapital.js` `yourCapital`, drawn in `run.js` `routeCards` and `extraCard`). *(My
  call)* **A squadron card holds your side's capital at odds of 0.6 in a defence and 0.3 in an attack** (about 45% of
  squadron sectors with the line in the middle): the Meridian for a Compact pilot, the Bastion for a Hegemony pilot,
  none for an unaligned pilot (who flies no squadron) and never on a planet card. It is drawn on a stream of its own
  (`'your capital'`), one draw a card whatever the card, so no other card and no other draw on a card moves; the mix
  carries the design as `capital`. The card says YOUR CAPITAL · MERIDIAN CARRIER (or BASTION), and the arrival line
  "… · 3 WINGMEN LAUNCH FROM THE MERIDIAN CARRIER".
- **It is there as the sector opens** (`world.js` `standYourCapital`): broadside 450 ahead of you, already arrived (no
  jump: `warpCapital`'s new `arrived`), flown for your side, with no parts and no hull bar, so nothing hurts it and
  nothing on it breaks. Not on a planet's legs or a surface. `sim.home` holds it, its turrets, its allies aboard and a
  General's reserve.
- **The wing launches from its bays.** The squadron's own wing (not a beacon's or a call's, which still warp in) comes
  out of the bays nearest you, a bay each, flung out at the raid fighters' launch speed on the capital's way, a
  Bastion's door opening for it (`launchAlly`). Each ally knows its `carrier` and its `spec`.
- **A hurt ally goes home** (`dockAlly`, `stowAlly`, `wing.js` `dockControls`): at the raid fighters' 40% of its hull
  it drops its fight, holds its fire and flies for the bay nearest it, out in front of the mouth and then in, the door
  held open; aboard it is off the field, repaired and rearmed over the raid's 9 s, and comes out again whole from that
  bay, the same pilot. *(My call)* **An ally aboard keeps its place in the wing**: the wing's room counts it
  (`wingHeld`), so a beacon called meanwhile never takes the wing past its count, and its callsign stays taken.
  Events `allyRetreat`, `allyDocked`, `allyLaunched`. *(My call)* An ally a rider has turned to the Bloom (the
  creature expansion's rider, merged alongside) drops its way home while it is turned (it keeps its place in the wing,
  so a General's reserve does not replace it); freed, it flies as an ally again.
- **The cover** (`stepCover`, `fireCover`). Each point-defence mount, each Bastion terrace mount and *(my call)* a gun
  in each bay's mouth fires a bolt of your side's kind (owner `cover`, drawn and heard as the wing's) every 1.5 s at
  the nearest enemy within 250 of it, inside 80° of the way it faces, with no hull in the way (a line test against
  the capital's solids), led. 6 damage, grown as the wing's guns are. *(My call)* **The bay guns**: a Bastion's mounts
  all face up or down and its terraces shade its bays, so without them nothing it has could see a ship waiting off a
  bay; they are not drawn (see the backlog). *(My call)* **Reach 250** (from 400 first built): the cover reaches the
  space near its hull, not the fight 450 off where you start.
- **The rules** (the spec's): its turrets never fire at a fenced ship (the boss, its parts, its adds), and their bolts
  pass through one (`foesOf('cover')`); the allies it launches never take one as a foe (`wing.js` `spares`, through
  every targeting helper), and `hurt` drops any damage of theirs that reaches one (a splash, or a shot still flying
  after its ally has docked or gone down: `sim.home.allies` holds every ally it has launched). *(My call)* Its turrets
  leave a bounty's ace to you, as the wing does (its bounty is yours to take), and a turret's hit is no grudge a named
  pilot can hold. Its turrets' kills pay
  nothing (`credit('cover')` is null: no score, no combo, no drops' credit). Its allies are your wing: their kills
  pay in full, as a squadron's. It never wins the sector: it cannot hurt the boss.
- **Landing.** You land on it as on any capital of yours (a Bastion opens the bay you line up on: PR 3's
  `openForYou`). Enemies no longer camp the bay's mouth while you are aboard: the bay guns and the turrets drive them
  off (a test holds three darts off the mouth gone within 25 s, both designs). The landing PR 1 backlog line about it
  is removed.
- **Rank perks** (`ranks.js`; fleet battles PR 3 switched `SYSTEMS.fighters` on for its battles first). In a squadron
  sector with your capital: **a Colonel's** (`squadTier: 'regular'`) wing launches as regulars, every ally an elite,
  the wing's count kept (`planWing`'s `regulars`); **a General's** (`extraSquads`) capital holds an extra squad of two
  aboard (`SQUAD`), each launched in place of an ally lost while the wing has room. *(My call)* **Marshal's bombers and
  Grand Marshal's squad leaders do nothing here**: a squadron sector has no bombers, and a Colonel's wing is already
  all elites, so an elite leader adds nothing; both are fleet battles' (as PR 3 of that project built them).
- **Debug:** Y now cycles a squadron defence and attack *with your capital* first, then without, then the solo kinds.

**The harness** (`tests/curvekit.js`, `tests/curve.test.js`). A squadron sector with your capital is a kind of its own,
defence and attack with two and four wingmen, for both playable sides, at every rank step the model can tell apart
(rank 0, a Corporal's elites, and a Colonel's regulars). Measured in the sim (a wing of three, both sides, sectors 4, 8
and 12, defence and attack, five seeds, 90 s of the waves, the pilot holding still): the cover lands 1.26 of its bolts
a second for the Meridian and 0.78 for the Bastion (`COVER_LANDED`), and the wing it launches lands 0.76 (the
Meridian's) and 0.98 (the Bastion's) of what the same wing warped in does (`HOME_WING`: its repairs and its flight
out). Turret kills pay nothing in `sectorCredits`.
A General's reserve is not modelled (it replaces allies lost; the model already keeps the wing at `WING_PRESENCE`).
Landing is an option the model's pilot does not use.

**Sized by what it adds** (`sectormix.js` `CAPITAL_FIELD`). *(My call)* Its field holds more enemies at once, not its
waves: larger waves lengthen the fight into the kill-time ceiling, while the capital lowers attrition (the gunned
floor). The Meridian's sectors hold 2 more, the Bastion's 1 (its cover lands about 60% of the Meridian's, its wing
loses less flying from it). One fewer for the Meridian and a Compact Colonel's gunned floor falls under (0.89); one
more for the Bastion and a Hegemony pilot's attrition sits within 2% of its ceiling before any gear or roster. No band
was loosened. The tightest, over the kinds with your capital (both sides, two to four wingmen, rank 0, a Corporal and
a Colonel): attrition 0.93 of its ceiling, kill time 0.96, the step 1.075 against 1.08, upgrades 3.17 against 3, and
the gunned floor 0.928 against 0.9 (a Compact Colonel with four wingmen).
In the model the wing it launches and its turrets add to your damage on the waves, not on the boss (`sparesBoss`).

**The budget held** (`tests/capitalperf.test.js`, `benchkit.js` `yourSquadron`: sector 12, a defence with three
wingmen, both sides). Through the waves the sim's step is 0.36 to 0.55 of the prism's fight, held to `CAPITAL_MARGIN`
(1.15). Through the boss (the prism, with your capital, its wing and its cover all there) it is 1.09 to 1.34, held to
`STACKED_MARGIN` (1.40), the margin for the busiest fights with a capital in them. Measured alone on this machine, the
prism at 0.17 to 0.23 ms a step.

**The raid step-time test's failure under load, found and fixed at its root** (`tests/benchkit.js` `timeSteps`). The
baseline, the prism's fight, is not steady: its lance is up 6 s (charging and sweeping, each beam's line traced) and
down 6 s, at about a tenth of the cost. The bench's ten seconds held 6.5 s of lance and 3.5 s of cooldown, so 7 of its
20 chunks were the lull and its median was the 3rd and 4th fastest of the lance's 13: the low tail of a noisy
distribution, compared against each raid's median, the middle of a steady one. Load from a full parallel run slows a
sim's middle chunks more than its fastest, so it pushed every ratio against the prism toward the budget; once it
crossed. Counting work cannot replace this test as it replaced the terrain cost tests: there one operation (a height
sample) was the whole cost and had a measured unit price; a sim step's cost is spread over hundreds of paths with no
common unit, and the budget is that whole step's time. *(My call)* **The fix: a beam boss's fight is timed only while
its beam is up** (`bossFight` marks it `benchBusy`; `timeSteps` steps it untimed out of its lull before each chunk),
so the baseline's median is its lance's middle, like the other side of each ratio. **This moves the baseline up**,
measured from about 0.17 to about 0.19 ms a step on this machine: every budget measured against it is that much
looser in absolute terms (no margin was changed). The margins could be tightened by as much to keep the old absolute
budgets; that is the owner's call (in the backlog). What would make the timing immune to load outright is running
the perf files alone (`node --test --test-concurrency=1` on them, or `npm run bench`), not in the parallel suite.

### The flicker fix (the owner's report: sections of a capital's hull flicker as you fly close past it)

**The cause: z-fighting.** Surfaces facing the same way overlapped in the same plane, or nearer than a 24-bit depth
buffer resolves at the distances a 900-long ship is seen at (the view's near plane is 0.5, so it tells apart
`distance² / (0.5 · 2²⁴)`: 0.12 at 1000, 0.39 at 1800). The worst, and the one in the owner's screenshot: the
Meridian's core (the bays' near-black) had its top and belly in the very planes of its decks' and hub's (the hull's
ivory), so the whole plated back between its rings shimmered dark under its plates and its blue dorsal stripe. Also
in the same plane: the main batteries' barrels' ends and their muzzles' faces, the Bastion's bay glow and the plates on
its bays' back walls, its forge floor's glow strips and the floor's plates; and 0.1 to 0.37 apart: windows over panel
lines, markings over windows and panel lines, engine mouths and rims over the nozzles, the spokes' strip lights under
their bands, the forge's ring and crown, mast lamps round their masts' tips, ring ribs' ends against the rings' faces.

**Built** (`src/render/capital.js`), with these rulings *(my calls)*:
- **One layer step, `LAYER` = 0.5,** for all that is laid on a face: the depth resolution at twice a capital's length
  (0.39) with some margin, as the helipad's ring (#58) was lifted past the resolution where the fog closes. Plates and
  panel lines (which lie in the seams between plates, never over one) one layer up, windows two, markings three (1.5,
  from 1); lights laid on a face a layer over whatever is under them (the bay glow, running lights and forge floor
  over the plates). A fore face carries no plates or windows, so the bands across the Bastion's prongs and citadel are
  one layer over it (keeping it drawn within its 900 length's tolerance).
- **Solids keep their shapes** (they are what it collides as); only the drawing changes: the Meridian's core is drawn
  a layer short of its top, belly and ends (they lie in its decks', hub's and bulkheads' planes; a broken-up section
  without them shows it 0.5 short, unnoticeable), and its spokes a layer short at their ends (in the spine blocks'
  planes, seen on a section); barrels end inside their muzzles; ring ribs stop a layer short of the rings' faces; masts
  are 4.2 tall (from 4.5) with their lamps sitting on the tips, inside the 6-unit reach of the hull.
- **The Bastion's bay doors** (found by the review): sliding open, a door's face stayed in its decks' flank plane, and
  fully open its ends met the sponson's roof and belly. Each half is now drawn a layer back from its mouth's plane and
  slides two layers short of its height (`DOOR_LIP`): its outer end clear of the decks' faces, its inner end a layer
  over the plates of the bay's ceiling or floor, a 1-unit lip left at the mouth's edges. The door's solid, what you
  hit, is unchanged. The bay's lamp sits a layer further in and lower, inside a shut door and under an open one's lip.
- **Not changed:** the near plane (global: it would move what every scene clips) and no logarithmic depth buffer (a
  frame cost on every material); no `polygonOffset`, which works per draw call and the hull is one merged draw. Past
  about 2000 the 24-bit buffer can no longer separate a plate from its face, where a plate is a few pixels; recorded
  on the verify checklist with the rest of the look.
- **The renderer's near plane is a named export, `VIEW_NEAR`,** which the test reads.

**Test:** `tests/capitaldepth.test.js` scans each capital's drawn triangles (both designs, both qualities, the lights'
double-sided ones facing both ways, the doors shut, opening and open) for pairs that face the same way, overlap, differ
in colour or mesh and lie out in the open (outside the hull's solids, and not the inner face of a closed part flush on
another surface, hidden by that part's own outer face), and requires each pair to stand more than the depth resolution
at twice the ship's length apart. A second test does the same for a broken capital's sections: every two touching
solids drawn alone as a section. On `main` it failed on every
design and quality (1604, 436, 1717 and 660 pairs).

### Clear of the bodies (the owner's report, 2026-12-07: a capital clipping partly inside a planet)

**The causes.** Nothing about a capital ever looked at the sector's bodies. Every placement was a fixed broadside off
your ship (a raid's `RAID_AHEAD`, your side's `YOURS_AHEAD`, a fleet battle's pair at `BATTLE_BESIDE` and
`BATTLE_APART`, Shift+H's 300), and planets sit just outside the field (their surfaces 100 to 500 past it, inside the
1,600 arena), so a 900-long hull 750 ahead, or its 900-long crawl, could reach into one; `stepCapital` steered only
for the arena's edge and its fight; a crippled one's drift and roll and a broken one's sections drifted blind.
Measured on `main` (400 sims: a Meridian raid, a Bastion raid, a fleet battle and your capital, 5 environments by 20
seeds, placed by the real sim and flown on 300 s by `stepCapital` with the fight's heading and pace, every fourth
crippled part way): 2 placed a capital's solids inside a planet, 12 inside a star's heat, 68 with a body's harm within
150 along their line; flown on, 20 put solids inside a body and 52 came within 60 of a body's harm. After: none of
any.

**Built**, with these rulings *(my calls)*:
- **A body's harm** (world.js, each body's `harm`): how far from its centre it hurts a ship, a planet's surface, a
  star's heat (`STAR_HEAT_RANGE` radii). A capital keeps its hull clear of that, the heat included, though nothing in
  the heat hurts a capital (the owner asked for it: a capital in the corona looks as wrong as one in a planet). The
  same number is what the pilots steer off (see the sector variety design's Built section).
- **Measured from its solids** (`src/sim/bodyclear.js`): a body is a sphere, so a hull's clearance is `hullGap` from
  the body's centre less its harm, its nearest solid's, not a sphere round the ship (a sphere of 535 would keep a
  capital twice as far off as its flank needs).
- **Placed clear, as near as it can to where it was meant** (`capital.js clearBroadside`): the broadside as before,
  then its nose flipped (the same spot, crawling the other way), then the frame turned 20, 40, 60, 90, 120, 150 and
  180 degrees either way about your top, then all of those pitched 30 up and down; the first whose hull keeps
  `CAPITAL_CLEAR` (150) of every body's harm all along `CAPITAL_LINE` (900, about a sector's crawl), measured every
  100, else the clearest. A raid, your side's capital, Shift+H (the sim's new `capitalSpot`) and a fleet battle's pair
  (one frame turned for both, so the two keep their shape and range) all go through it. In all 400 sims and 200
  Shift+H spots tested the first clear frame is found; none falls back to the clearest.
- **Steering off a body ahead** (`stepCapital`, which now takes the bodies): it looks `CAPITAL_LOOK` (300, 50 s of
  crawl, about what it needs to turn 40 degrees at its 1.5 degrees a second) ahead of its hull; with a body's harm
  there nearer than `CAPITAL_CLEAR`, and nearer than it is now, it turns off it, over its fight's heading and the
  edge's turn for the centre: its heading less its part toward the body, and out from it the more the nearer. It slows
  as it closes, to `CAPITAL_SLOWEST` (a quarter) at `CAPITAL_KEEP`. Head on at a planet 400 off its nose it turns about
  40 degrees, slowing to between a third and a half of its speed as it turns, and slides past at about 150.
- **A floor it never passes** (`bodyclear.js holdClear`): a step (a crawl, a turn, a crippled drift or roll) that would
  leave its hull nearer a body's harm than `CAPITAL_KEEP` (60), and nearer than it was, is not taken whole. Under way
  it tries instead its crawl on along its old heading without the turn, then that crawl with a turn as far as it may
  turn this step either way about its top or its side, then the same turns without the crawl; the first that keeps it
  no nearer is taken, else it stays where it was with its way stopped. The review found the first version (the whole
  step, else the turn alone, else nothing) froze a capital for good: the edge's turn for the centre swung a 900-long
  hull's stern toward a planet beside it, and its crawl, along the turned nose, crept nearer too, so every step was
  refused (27 capitals of the 400 sims within 900 s). Trying the old heading, and a turn either way, keeps a long hull
  alongside a body moving: it swings whichever end clear. So a crippled capital's drift
  stops short of a planet (it never drifts more than about 60 anyway), and a capital already placed nearer (by hand)
  may only go farther. A broken capital's sections (`capitalbreak.js stepSections`, the fight now hands them the
  bodies) obey the same floor: a section's drift stops short of a body.
- **`warpCapital` itself is unchanged**: it places a capital exactly where it is told (tests and the debug key's
  caller choose), so a hand-placed capital may lie anywhere; the steering and the floor still apply to it.
- **Cost:** a capital pays nothing for a body farther than its reach, its look ahead and `CAPITAL_CLEAR` past the
  body's harm (one distance a body a step); near one, four hull gaps a body a step (more on a refused step, at most
  fourteen) (its 47 to 65 solids, those whose
  extent cannot beat the gap so far skipped). The capital perf tests hold.

**Tests:** `tests/capitalbodies.test.js`: the 400 sims and Shift+H's spot placed clear along their line; flown on
300 s never within `CAPITAL_KEEP` (the floor guarantees it, so a second test flies them 900 s and requires that no
capital under way is ever held still 10 s by a body: it failed on the first floor); head on at a planet it turns off and crawls past; a crippled one's drift and a
broken one's sections stop short; in the sim a capital warped in heading at a planet turns off it (by more than 20 degrees) and is still under way; `clearBroadside`
keeps the plain broadside where it is clear and flips the nose before turning the frame.

**Tests moved to open space** *(my call)*: the capital, crippling, fight and landing kits place a capital by hand at
AT (0, 0, -700) or at ±550 by -900 in arena seed 5: AT lies 230 to 300 from a planet's surface, heading at it, and the
pair's left capital at -550 by -900 had its solids 167 (a Meridian) or 185 (a Bastion) inside that planet on `main`; the new steering turned it, so a straight crawl curved, the approach
to a bay slid off its mark and the sections' drift stopped. Those kits (`capitalkit.js withParts`, `landingkit.js
withCarrier`, `capital.test.js withCapital`, `capitalfight.test.js pair`) now clear the sim's bodies first (simkit's
new `openSpace`, as `arena` already moves its rocks away): what they test is the capital in open space, and nothing
they pin moved otherwise.

**The review** (a fresh reviewer on the whole diff): (1) the floor froze a capital beside a planet (above): fixed,
with the 900 s test seen failing first; (2) the motion tests passed by the floor's construction: the 900 s test and
the in-sim test's turn and motion now pin the steering's effect *(the steering's own share is still pinned only by
the head-on test)*; (3) the NPC turn-for-home test passed without `homeward` (a ship's avoidance alone saved it): the
ship is now limp, so only the edge's turn flies it, and it fails without `homeward`; (4) doc claims (the head-on
slowing, the cost, the open-space spots, simkit's comment): corrected. Not taken: making `offBody` foresee a turn's
swing (the floor's search now keeps the capital moving, and the turn's loss is a few units).

### Parts you can see and hit (the owner, 2026-12-08 and 2026-12-21: parts lost against the hull, small; a Bastion too dark to see)

**The parts' look.** Each plan has `partColors`, the paint its parts wear: azure and ice lit cyan on the Meridian's
ivory, polished bronze and oxblood lit amber on the Bastion's graphite. `armParts` gives every part one palette of it, with
its `rim`, so the bosses' rim light (`ships.js`, `turrets.js`) picks them up with no new code or per-frame work; a
capital's turrets and terrace batteries also have a glowing crown and muzzles (`shipplan.js capitalGunDesign`). A capital
drawn without parts paints its fixed mounts the same. The Bastion's amber is close to the type colour of a ship that hurts
on contact *(a ruling for the owner to check: the warm colours are all taken, by types, windows and the beacons, and these
are guns bolted to a hull)*.

**The Bastion's hull.** Two causes. Its paint gave back about 8% of the light (the Meridian's about 78%), with its trim
and doors darker still, so its star hardly showed it and its seams were lost; and space lights a shaded flank with next
to nothing, so there it was black. The paint is a lighter graphite (about 18%, less than a quarter of the Meridian's), with
bronze guns and doors and brighter bands; and its hull and doors have a **fill** (`BASTION.fill`, `capital.js filled`): a
share of their own paint given off as light, most from what faces the view. The Meridian has a
small one (0.06) only so that the Bastion stays the darker of the two on their shaded sides *(my call)*. It is one line in the
materials it already had, so no new draw calls; a hidden swatch has both compiled with the view, so a capital
arriving compiles nothing for its hull and doors (its turrets' instanced shader never had a swatch: backlog). Rulings *(mine)*: the scene's lights are left alone (they light every ship); in a nebula
the gas takes 91 to 98% of any light by 600 and all of it by 900, whatever the paint: that is what a nebula is for
(it hides ships), so it is left, and is on the checklist for the owner. Low quality draws no windows, seams or
buttresses, as before; its terraces, bands and doors are told apart by the paint and fill.

**The parts' size.** One size, a part's plan radius (`ROLE_RADIUS`, `MAEL_TURRET`), gives its model, hit sphere, muzzles,
seat, wreck and preview; a capital's mounts now take theirs from it too (`PD_SIZE`, `B_BATTERY`). `tests/partsfit.test.js`
holds, over 40 looks of each host, that no two parts' hit spheres overlap, a ringfort's pylons clear its rings all the way
round their turn (they stand 0.68 of its radius out, from 0.71, to make room; a
dreadnought's batteries moved a little along and up its flanks for the same reason), every turret stands on its hull or ring with its
muzzles clear of it wherever it fires, and bays, engines and emitters fit their slot, nozzle and ring.

Seconds to break one (`tests/tools/partkill.mjs`: a stock Wayfarer 350 off, an aim wandering 1.2 degrees; the median of 24, of 72 for the broadside battery),
before and after, with aim assist (the default) and without:

| Part | Radius (px at 1080) | Hull | With assist | Without |
|---|---|---|---|---|
| Point-defence turret (either capital) | 2.7 to 4.3 (12 to 19) | 50 | 1.3, 1.3 | 5.3, 2.8 |
| Terrace battery | 9.7 to 12.2 (43 to 54) | 120 | 2.6, 2.6 | 2.7, 2.5 |
| Broadside battery (dreadnought) | 5.6 to 6.7 (25 to 30) | 120 to 170 | 3.4, 3.3 | 5.5, 5.9 |
| Ringfort's pylon | 4.9 to 6.1 (22 to 27) | 150+50 | 4.1, 4.1 | 14.2, 10.4 |
| Ringfort's turret | 2.7 to 3.8 (12 to 17) | 70 | 1.6, 1.6 | 8.6, 4.6 |
| Leviathan's node | 2.9 to 3.6 (13 to 16) | 120 | 3.4, 3.4 | 11.8, 7.6 |
| Maelstrom's turret | 3.8 to 5.3 (17 to 23) | 70 | 1.9, 1.9 | 35.6, 19.3 |

Rulings *(mine)*: kill time is judged with aim assist, as the game is played by default; without it the small ones fall
faster, which is what "easier to hit" asks. **Left at their size:** a shield emitter (bigger, it falls faster, and the hull
to make up for it takes the Hegemony's step into the Meridian raid at sector 8 from 7.0% to past its 8% band), a bay (big
enough already, and its hull is held by the same band), a carrier's and a dreadnought's turrets (bigger, they overlap and
dip their muzzles in the deck), engines, hangars, vents, plates, capacitors and clamps (26 pixels across or more) and an ovarch's
glands (its own kind of target).

**The review** (a fresh reviewer on the whole diff) found the ringfort's bigger pylon reaching its crossed outer ring (fixed,
its test seen failing first), the amber above, and the swatch claim too wide (corrected). Left: a leviathan's node now just
touches its neighbour segment's hit sphere (by 0.2), and a maelstrom's turret base overhangs its section by 0.5 at worst.
