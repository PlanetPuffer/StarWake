# Capital ships

A new top class of ship, far above today's bosses: about 500 to 600 long, slow, solid, with its own turrets, launching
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

- Three capital ships, each about 500 to 600 long, from the concept sheet's feel (not exact geometry):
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

- Every number: sizes within 500 to 600, speeds, part counts and health, launch group sizes and timing, repair time,
  the crippled rule, raid-sector odds, the share of front-line sectors with a capital, the fighter cap.
- The solids' layout per ship and how fine it needs to be to fly through the gaps fairly.
- The arrival effect and the crippled look.
