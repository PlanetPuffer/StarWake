# Sides

The galaxy gets sides. You fly for one of them as a long-term allegiance, can switch whenever you like, and each side
keeps its own standing. Sectors belong to sides: some are solo missions deep in rival space, some are front lines where
your side's ships fight beside you against a bigger enemy force, and some are borders where two rivals fight each other
as well as you. Rogues raid anywhere and shoot everyone.

Concept sheet (looks, names, the counter loop): https://claude.ai/artifact/9WuJUZVoxKV8zPxY8KQo4h

## Why

Starwake is an endless, procedurally generated shooter with no story mode. What it lacks is a reason for a run to feel
like it happens somewhere: today every enemy is "a raider" or "a creature", and every enemy fights only you. Sides give
the galaxy factions with their own looks, strengths and territory, give the route map a reason to choose a sector
beyond its twist, and give long-term play a second axis (standing per side) beside ship mastery. The owner wants
switching sides to be part of the game, so nothing you own is locked to a side.

## The sides

| Side | Who they are | Hulls | Weapons | Look |
|---|---|---|---|---|
| **Meridian Compact** | A federation of the core worlds, ruled by council. Disciplined, high-tech navy; fights in formation and at range. | light, heavy shields | energy | Ivory hulls, azure stripes, long symmetrical spines, swept blade wings, ring-shaped shield emitters |
| **Corvane Hegemony** | The old industrial empire of the shipyard worlds. Rich, proud, heavily armed; rules by firepower. A ruling power, not a militia. | armoured | kinetic, explosive | Graphite hulls, polished bronze trim, amber engines; angular layered armour, forward prongs, terraced decks |
| **The Bloom** | The creatures: living ships, and fusions grown around wrecks. | creature | acid (new kind) | Violet and deep-green flesh, glowing aqua veins; fusions show grey hull plates and engines inside the flesh |
| **Rogues** | Bounty crews who fly for themselves. | mixed | stolen | Black hulls patched with the other sides' parts, hazard yellow, red bounty rings |

Playable: the Compact and the Hegemony from the first PR. The Bloom becomes playable with the creature expansion
(its own spec, next in the queue), which gives it the roster a side needs; until then it is an NPC side. Rogues are
never playable.

**The counter loop:** Compact beats Hegemony (shields shrug off kinetic, 0.75×; the Compact outranges the heavy
guns). Hegemony beats Bloom (kinetic tears creature hulls, 1.5×). Bloom beats Compact (acid eats shields; energy has no
edge on flesh). Rogues are a wild card outside the loop.

## Decisions (the owner's)

- **Standing, not separate careers.** One shared wallet, item set, hangar and mastery. Each side has its own standing,
  which unlocks that side's abilities and gear. Switching is free, between runs, in the hangar; standing with the side
  you left stays where it was.
- **Shared enemy types, each side's own look.** The existing enemy roles are shared. Each side builds them in its own
  shape and paint. No fully separate rosters.
- **Refits, no side-only ships (for now).** Your six ships (Wayfarer, Interceptor, Gunship, Tendership, Nightjar,
  Mattock) fly for every side, each in that side's refit, keeping their traits, perks, tracks, slots and mastery.
  Side-only ships may come later if a side feels thin.
- **Territory and free-for-all (approach C).** The sim lets any side fight any other. Sectors belong to sides, so
  most waves are one side, and the sector mix controls how much infighting there is.
- **Two kinds of sector.** Solo sectors: your ship against everything there. Territory (front-line) sectors: your
  side's ships fight beside you against more enemies. The Allied patrol twist already does the second to a degree; it
  grows into the front-line sector.
- **The Hegemony is a ruling party,** equal in wealth and craft to the Compact.

## Approaches considered

Four choices were put to the owner; each record says what was picked and why.

1. **What a side keeps separately.** (A) Standing only, everything else shared; (B) separate careers per side, each
   with its own credits, items and fleet. **Picked A:** switching is meant to be part of the game, and B makes every
   switch a restart and triples the grind.
2. **How different each side's enemies are.** Shared types in each side's look plus a few of its own, or fully separate
   rosters of 20–30 types per side. **Picked shared types:** every side reads differently at a fraction of the work;
   separate rosters would be about three times the content and the balance.
3. **Your ships.** Six ships plus two or three side-only ships per side, or six ships only, each refitted per side.
   **Picked refits:** keeps the six ships just built at the centre of every side; side ships can follow.
4. **How sides fight in a sector.** (A) Always free-for-all: easiest sectors where rivals kill each other, hard to
   balance. (B) Clashes only in set pieces: smallest change, sides feel inert. (C) Free-for-all in the sim, territory on
   the route deciding who is there. **Picked C:** real fights between sides, with balance held by the sector mix.

## What gets built

### 1. Allegiance, standing and refits

- **Progress** gains `side` (the side you fly for: `'compact'` or `'hegemony'`; `'bloom'` once playable) and `standing`
  (`{ [side]: { points } }`). `mergeProgress` repairs both like the rest: an unknown or missing `side` is unset, so the
  game asks; standing points are whole and ≥ 0.
- **Choosing a side.** A save with no side (every existing save, and a fresh one) is asked to choose on first launch
  after this lands: a screen with the two playable sides, their look and a line on how they fight. The choice is free
  and changeable in the hangar at any time between runs.
- **Earning standing.** At the end of a run, the side flown gains standing the way the ship flown gains mastery
  (`masteryGained`: sectors cleared plus bosses downed), plus one point per front-line sector cleared. *(Amended, owner, 2026-12-08: there is no
  "assisted run". A run that pressed debug keys earns standing, mastery, a best score and its war shift as any other,
  because the debug keys exist to test the whole system, ranks and perks included; real players have no assist and no
  debug keys.)* Ranks at fixed point thresholds (builder sets them; mastery's are 10/30/60), five ranks per side.
- **Refits.** `shipStats` applies the flown side's refit on top of the ship record and its perks:
  - Compact: +15% shield, −5% hull; energy weapons +10%.
  - Hegemony: +15% hull, −5% speed; kinetic and explosive weapons +10%.
  - Bloom (when playable): hull regenerates slowly, −10% shield; weapons gain acid on shields.
  These numbers are a starting point for the builder to tune against the harness; the shape (a small defensive lean and
  a small damage-kind lean per side) is fixed.
- **Looks.** Your ship and your wingmen wear your side's paint (the worn `player` palettes become per-side worn
  palettes). The ally colour on wingmen's lights and rim stays as it is.
- **Hangar and dock** show the side, its standing and rank, and the switch.

### 2. Sides in the sim

- Every ship (you, wingmen, enemies, hostiles that shoot) carries a `side`. A fixed hostility table says who fights whom:
  every side is hostile to every other; rogues are hostile to all; a side is never hostile to itself.
- **Targeting.** The roles that already take a quarry (`QUARRY_ROLES` in `ai.js`: dart, strafer, rammer, gunboat,
  frigate) pick the nearest hostile ship of any side, still preferring you as `QUARRY_YOU` does. Every other role stays
  on you, as its mechanics are built around your ship. Bosses stay on you.
- **Shots hit rivals.** Enemy shots, missiles, beams and blasts hurt ships of sides hostile to the shooter, not only you
  and your wing. A ship never hurts its own side.
- **Kills by others.** A rival killed by another NPC side pays you nothing and counts for nothing; only your and your
  wing's kills score (the wing's at `WING_SHARE`, as now).
- **Typed enemy fire.** Enemy fire gets the damage kind of its side (Compact energy, Hegemony kinetic or explosive by
  role, Bloom acid, rogues by the parts they stole), and the matchup table applies to it against every target,
  including you. Your refit gives you a class (Compact light, Hegemony armoured, Bloom creature) under your shield.
  So the counter loop is felt from both ends: as a Compact pilot, Hegemony fire is weak on your shields and Bloom fire
  strong. The harness bands must hold for both playable sides against a mix of rivals.
- **Acid** joins `KINDS` in `matchups.js`. Starting row: shield 1.5, light 1, armoured 0.75, creature 0.75,
  structure 1. In this project only the Bloom's enemy fire deals it; acid gear for you comes with the creature expansion.
- **The current roster maps to sides:** today's creature roles are the Bloom; today's raider roles are built by the
  Compact, the Hegemony or the rogues, by who holds the sector (§3).
- **A side leans its roles' toughness (my call).** A role keeps its `ROLE_STATS` (class, hull, shield, behaviour), and
  each side applies one small, uniform transform that keeps its total toughness the same, so the harness's threat
  model moves little:
  - Compact: a share of each role's hull (builder's number, about a quarter) becomes shield, so energy weapons beat
    it and kinetic fire is weak until the shield is down.
  - Hegemony: light roles become armoured, so explosive and kinetic weapons beat them and energy has no edge.
  - Rogues: none. Bloom: its creature roles, unchanged.
  So your weapon choice does change by who holds a sector, without per-side stat tables for every role.
- **Bosses and objectives fight only you (my call).** Bosses (the Prism included), their parts and adds, ground sites,
  hostile satellites and their reinforcements belong to the sector's holder (rogues in open space). Quarry roles never
  pick them, and NPC fire never hurts them: only you and your wing can. So rivals can never carry you through a boss
  or an objective, and boss pay, clears, mastery and standing work exactly as now.
- **Side-unique roles (from the owner's pick: shared types plus a few of each side's own).** One per side in this
  project, from the concept sheet: the Compact's **Aegis** frigate (its ring shields the ships around it; a beam lance),
  the Hegemony's **Tether** frigate (clamp arms that reel you in; boost or cut an arm to break free), and the rogues'
  **Reaver** (strips wrecks; carries a large bounty). The Reaver defends itself three ways (the owner's pick):
  - **Scrap plating:** each wreck it strips bolts a breakable armour plate onto it, so it toughens the longer it is
    left alone.
  - **A stolen turret:** one aimed turret taken from a wreck, as the gunboat's turrets aim; its damage kind is the
    wreck's side's (energy from a Compact wreck, kinetic from a Hegemony one).
  - **Escorts:** two rogue fighters fly with it and break off after whoever hurts it.
  It never flees or warps out: it fights to the end. A second and third per side can follow as their own work. The
  concept sheet's other side mechanics (Compact shield pools, the Warden's shield link) are flavour for now.
- **Before the creature expansion the Bloom holds no territory (my call).** Creatures keep coming from each field's
  mix as today (`CREATURES`, `CREATURES_FROM`), on the Bloom side, hostile to every human side and to rogues. So any
  creature field has Bloom intruders, who fight the sector's holder as well as you. The holder's side replaces only who
  builds the raider roles. The creature expansion gives the Bloom a roster and territory of its own.

### 3. Territory on the route

- Each route card shows who holds the sector: **yours**, **a rival's**, **a border** (two rivals), or **open space**
  (no one's; rogues and creatures). The card keeps its environment, planet, boss and twist as now.
- **Your territory → front-line sector.** Your side's ships fight with you: two to four wingmen in your side's refit
  and paint (the wing system as it stands), against waves larger than a solo sector's (builder sizes them against the
  harness). The attacker is one rival, drawn per card and named on it (my call). It should earn about what a solo
  sector does (my call): wing kills in a front-line sector pay full points to you (no combo) rather than `WING_SHARE`,
  and the builder checks the sector's credits against a solo one's. The **Allied patrol twist goes away**: the
  front-line sector replaces it, and its code is removed, not kept alongside.
- **Rival territory → solo sector.** You alone against that side's waves.
- **Border → solo sector with a clash.** Waves from both rivals, who fight each other as well as you.
- **Open space → solo sector** of rogues and creatures.
- **Rogue raids.** In any sector, a share of sectors (builder's odds) has a rogue raid: a rogue group jumps in mid-sector
  and goes for everyone. The bounty twist's ace becomes a rogue, wearing its bounty rings.
- **Every rogue carries a bounty (my call, from the concept sheet).** A rogue you or your wing down pays a small bounty
  (builder sizes it against shop prices, as boss pay was), and its rings show how big: one for a plain rogue, more for
  an elite, most for the bounty ace, which still pays `bountyFor`. A rogue another side kills pays nothing.
- "Which side's waves" means who is in them, never where they come from: ships warp in anywhere, and the existing wave
  and arrival patterns stay as they are. Border and raid groups arrive the same way.
- Territory is drawn from the run seed and the route, like the cards, on its own forked stream, so a run replays from
  its seed and its choices. Which sides appear depends on your side: the territory map is drawn as "yours / rival 1 /
  rival 2 / open", then filled in from your side.
- Seeds from before this project replay differently: the route and waves change. That is accepted.

### 4. Each side's look

- Each side has a shape language and a paint set, applied by the ship generator to every shared role it builds:
  Compact long, symmetrical, blade wings, ring emitters; Hegemony angular, layered, pronged, terraced; rogue a sound,
  symmetrical airframe (both wings the same shape, its engines balanced) whose patching shows in panels and paint,
  not in mismatched halves: a replaced wing panel in Compact ivory, a bolted-on plate in Hegemony graphite or
  bronze, hazard-yellow markings, black, and red bounty rings. The concept sheet's ships are the reference
  for each side's feel, not exact geometry.
- Enemy lights and rims keep their role's type colour (`TYPE_COLORS`), so what a ship does still reads at a glance; the
  side shows in hull shape and paint.
- The Bloom keeps today's creature look in this project; the creature expansion deepens it (fusions).

### 5. Side abilities

- A new **side-ability slot** on every ship, one ability equipped, chosen in the loadout from the flown side's unlocked
  ones. Six abilities per side, one more opened at each rank (two at rank 1). Each is bought once with credits after its
  rank, like an item unlock, and levels like a module.
- Draft ladders (the builder designs the numbers and may swap one that overlaps an existing module too closely):
  - **Compact:** shield link (your wingmen share your shield regen), phase blink (a short jump forward), beam surge
    (your energy shots pierce for a few seconds), aegis bubble (a shield over you and nearby wingmen), call Needles (two
    Compact fighters for a while), barrier (a frontal shield wall).
  - **Hegemony:** tractor clamp (reel in and hold a target), armour surge (take less damage for a few seconds), mortar
    strike (shells a marked spot after a delay), ram prow (boost ramming hurts and holds), call Talons, siege lock (stop
    and fire faster).
  - **Bloom:** with the creature expansion.

### 6. Side gear

- Two items per playable side, sold only while you fly for it, from a rank: Compact beam carbine (energy primary) and
  a second the builder chooses; Hegemony mass driver (heavy kinetic primary) and siege mortar (explosive secondary).
  Once bought you keep them; you can fit them on any ship while you fly for that side. A loadout that names a side's
  gear while you fly for another arms its default in that slot (the way a stale loadout already can't arm what you
  don't own).

## Goals

- You pick a side and feel it: your paint, your refit, your wingmen, your territory, your enemies.
- Switching costs nothing you own.
- Sectors read differently by who holds them, and the route map gains a real choice.
- The counter loop is felt in play.

## Non-goals (this project)

- Capital ships, landing on them, fleet battles: their own specs, in that order, after this and the creature expansion.
- The Bloom as a playable side, fusions, the alien world: the creature expansion.
- Side-only ships.
- A story or campaign. Territory is per run, not a persistent galactic war map.

## Anti-goals

- A side that is strictly better. Each must be viable through the curve; the harness bands hold for both.
- Losing anything owned on switching.
- Infighting that makes sectors trivially easy: rivals killing each other must not carry you.
- Recreating any existing franchise's factions, names or ship designs. No wedge-shaped capital ships, no four-wing
  fighters, no ball-cockpit fighters.

## Constraints

- Deterministic: every new draw on its own `createRng(seed).fork(label)` stream.
- Saves from before this project merge cleanly (`mergeProgress`), keeping everything owned.
- House rules: TDD, harness bands per sector for both playable sides, CHANGELOG entry per PR, fresh opus review,
  deferred minors to the backlog.

## Suggested PR order

1. Allegiance, standing and refits (§1), with the side-choice screen and hangar.
2. Sides in the sim (§2): hostility, targeting, typed enemy fire, acid, the roster's mapping.
3. Territory on the route (§3), removing the patrol twist.
4. Looks (§4): Compact and Hegemony shape kits; rogues.
5. Side-unique roles (§2): Aegis, Tether, Reaver, one PR each.
6. Side abilities (§5).
7. Side gear (§6).

Semver: minor for each (new behaviour, saves migrate).

## Left to the builder

- Standing thresholds; refit numbers within the stated shape; front-line wave sizes and wingman count; rogue-raid odds;
  territory odds along the run; acid's row once the harness has run.
- Which raider roles each side builds most often, and which roles the rogues favour.
- Ability and gear numbers, and one swap per ladder if an ability duplicates a module.
- The side-choice screen's and route card's layout, within the house look.

## Built

### PR 1: allegiance, standing and refits (§1)

Numbers as above unless named here.

- **The sides** live in `src/sim/sides.js`: `SIDE_IDS` (`compact`, `hegemony`), each side's copy and its refit as
  edits to the ship record in the perks' `[path, op, value]` form. `shipStats` applies the flown side's refit after
  the perks; its new `side` and `kinds` fields carry the side and the lean (`kinds.energy` etc., 1 unless refitted).
- **Save.** `progress.side` (null until chosen: every older save and a fresh one) and `progress.standing`
  (`{ [side]: { points } }`, only sides with points). `mergeProgress` unsets any side that is not playable (`'bloom'`
  included) and keeps whole points above 0. `chooseSide` switches for free.
- *(My call)* **Standing ranks at 10, 30, 60, 100 and 150** (`STANDING_RANKS`): the first rank in a run or two, the
  fifth at two and a half times a ship's top mastery, as a side's standing gathers from every ship flown for it.
- **Earning.** `endRun` adds `masteryGained` to the run's side (`run.side`, fixed at launch like `run.ship`), and
  the summary gets a standing line. The front-line point waits for PR 3.
- *(My call, from the harness)* **The refits are smaller than the starting point: Compact +15% shield, −10% hull,
  energy +5%; Hegemony +10% hull, −5% speed, kinetic and explosive +5%.** As designed, the Compact on the pulse
  blasters, with every track and its guns maxed, made sector 12 cheaper than the curve's reference (0.94×; the band
  asks at least 1×, and the unaligned pilot sits at only 1.09×): halving its energy lean and doubling its hull cut
  puts it at 1.01×. Measured on its own kinetic guns (the scatter gun and the rail driver), the Hegemony's refit as
  designed was then worth ×1.18 over the same ship unaligned against the Compact's ×1.08 on its pulse, which is a
  side strictly better. Cutting its hull to +10% and its lean to +5% brings it to ×1.10. Two tests hold this:
  every curve band for both sides on the curve's own pilot (the pulse), and the two refits' gains within 5% of each
  other, each side on its own weapons. The −5% speed is the Hegemony's on top, which the harness does not model.
- *(My call, for the owner)* **The curve's bands are measured on its own pilot, the pulse blasters.** On the scatter
  gun the floor band (a gunned Wayfarer's sector 12 at least the reference) sits at 1.02× even unaligned, so no
  refit with any lean could hold it there. Whether that band should hold for every primary is the curve's question.
  It is in the backlog.
- *(My call)* **The lean rides with the matchup.** It multiplies the player's own typed damage (shots, missiles,
  blasts, beams, the Nova, the drone) on ships, structures and derelict satellites; rocks take raw damage as before,
  and the wing's fire is not the flown ship's, so it gets none. A hit still reads strong or weak by its matchup alone.
- *(My call)* **No side yet: no refit, and the independents' paint** (the three worn paints from before sides). Only
  the title's backdrop before the first choice, the tests and the harness fly unaligned.
- **Paint.** `wornPalette(rng, side, ally)` in `palettes.js` replaces the `player` and `ally` factions: three worn
  paints per side, a wingman's the same draw with the ally colour's lights and rim. *(My call)* The distress freighter
  wears your side's ally paint, as it wore the ally paint before. The Hegemony's amber engines are 0xffc860, between
  the amber and the pale gold type colours and at least 60 apart from both.
- *(My call)* **A reset keeps your side and standing**, as it keeps mastery: neither was bought.
- **Screens.** The title's click opens the dock, which asks first when no side is set (so a waiting run summary's
  Continue asks too): the `sides` face of the screen, a card per side with three swatches of its paint, who they are,
  how they fight, the refit and your standing. The Shop's first section, **Side**, has a card per side ("Flying
  for" / "Fly for") with its fight, refit and standing (`Rank 2 · 34 standing · rank 3 at 60`).

### Looks (§4), built ahead of PR 2

§4, built ahead of sides in the sim (§2), so nothing in play changes yet: a ship is generated exactly as before unless
the generator is given a side.

- **The kits** (`src/gen/sidekits.js`). `planSideShip(rng, role, side)` builds one of the shared raider roles
  (`SIDE_ROLES`: dart, strafer, rammer, sniper, minelayer, frigate, shielder, gunboat, pulse drone, scavenger,
  buzzsaw, the roles of the raider mixes) as `compact`, `hegemony` or `rogue` (`RAIDER_SIDES`: PR 1's `SIDE_IDS` and rogues), its design `<side>-<role>`.
  Each role has one frame that lays out what it works by as its own designs do (the same guns, gun mounts and
  pivots, the buzzsaw's saw mount, the scavenger's maw, the pulse drone's emitter, the rammer's spike and core) and
  dresses it in a kit:
  - Compact: a long hull narrowing to a needle nose with an azure stripe down its back, swept blade wings with azure
    leading edges, a sleek bridge, round nacelles, and ring emitters (a ring round its nose; ring-in-ring emitters on
    a strafer's wingtips, a sniper's muzzle and round a shield drone).
  - Hegemony: a blunt angular hull with layered armour down each flank under a bronze edge, two forward prongs tipped
    in bronze, terraced decks lipped in bronze, square engine housings with bronze collars, and square frame emitters.
  - Rogue: a whole airframe of one kit's (drawn per ship), every part of it that kit's and as symmetrical as the kit
    builds it, in black with hazard-yellow trim and bars across the nose. Its patching is panels and paint, each on
    one side only: a panel mid-span on one wing replaced in Compact ivory (on a wingless frame, an ivory plate on one
    side of its deck), a plate of Hegemony graphite bolted to the other flank, and red bounty rings round the hull:
    one now (`planSideShip`'s `bounty` option takes the count when bounties come). Amended on the owner's review:
    the first build mixed one kit's hull under the other's wings, prow and engines, which read as too patched to fly.
  - The shared sizing half of `planShip` is `finishPlan`, so a side's ship is sized into its role's radius like any
    other; its hit size is unchanged.
- **The paints** (`src/gen/sidepaints.js`, beside `palettes.js`, in its raider finish `RAIDER_FINISH`): Compact
  ivory `#dcd8cc`, azure `#2f6db5`, pale blue engines `#9fd8ff`; Hegemony graphite `#3a3f47` or `#565d68`, bronze
  `#c8964a`, amber engines `#ffc860`; rogue black `#1c1d21`, hazard yellow `#ffd23a`, red rings `#e0242c`, its replaced panels ivory
  `#dcd8cc` and its bolted-on plates graphite `#565d68`. The
  engine colours are PR 1's worn paints' glows, so your side's ships and its raiders burn alike. Lights and rim stay
  the role's type colour.
- **Rulings (mine):**
  - Engines are not lights: a palette may carry an `engine` colour, which its engine glow and nozzles burn
    (`render/ships.js`); without one they burn its glow, as before. A rogue has none, so its engines burn its type
    colour. Eyes, cores and the rim keep the type colour, as the spec says.
  - The Hegemony's amber engines are PR 1's `#ffc860`, between the amber and pale gold type colours and clear of
    both; they sit on the engine glow only, never on the eyes or rim, so the type still reads.
  - Bosses, their parts, ground targets, the relay, the tender and the freighter keep their own looks: "shared roles"
    is read as the wave roles. Creatures and the crystal faction are untouched.
  - The renderer gains a `mark` paint (a rogue's rings) and a `scrap` paint (its bolted-on plates) beside
    `patch`; `emitter` joins the thrusters' appendages, so
    no turning jet sits on one.
- **Seeing them now:** debug key **Y** cycles the side that builds this sector's newly spawned raiders (none,
  Compact, Hegemony, rogues), through `sim.raiderSide`. Sides in the sim (§2/§3) should
  set `sim.raiderSide` (or its per-wave successor) from who holds the sector, and keep the key as an override; it
  removes nothing. (PR 2 removed the key and `sim.raiderSide`: each raider wears its own side's look; see "Built: PR 2".)

### Side gear (§6), built ahead of PRs 2 to 6

Built before PRs 2 to 6, in parallel with them: it lives in the arsenal and the shop and needs nothing from the sim's
sides.

- **The items** are in `ITEMS` (`arsenal.js`), each with `side` and `rank`. `SIDE_GEAR` and `gearOf(side)` list them.
  `commonIds` is what the kits draw from, so no enemy or wingman ever carries side gear.
  - **Beam carbine** (Compact, energy primary, rank 2, 800 credits). The idea: a short beam that strikes at once, with
    no lead to give, and burns hotter the longer you hold it on one target. It fires 10–12 shots a second, each
    7–13.5 damage, and focuses up to ×1.8 over 0.8 s held on its target within its reach (`ramp` in `guns.js`
    `stepPrimary`). It starts over when you let go, go off target, lose it out of reach or change target. Its reach
    is 450. Each shot is a projectile at 4,000 a
    second (kind `beamlet`), so the swept collision makes it hitscan and it meets rocks, domes and structures as any
    bolt does.
  - **Refractor shield** (Compact, shield, rank 4, 1,000 credits). The idea: while it holds, an enemy bolt that
    strikes it is turned back at the ship that fired it, led onto where that ship is going, as your own energy shot. It turns back 50–80% of the bolt's
    damage, and the shield still takes the hit. Missiles, beams and blasts are not turned. It has the standard
    shield's capacity and regen and a longer wait (3.5 s). The return is in `world.js` `collideBolts`, through
    `reflect.js` `reflectBolt`, which now takes an owner and a kind.
  - **Mass driver** (Hegemony, kinetic primary, rank 2, 800 credits). The idea: heavy slugs from a spinning feed. It
    opens at 30% of its rate and spins up over 1.5 s of held fire, to 6–8 shots a second of 17.7–27.3 damage (17.5–27 here; PR 2 lifted it, see "Built: PR 2"). It winds
    down over 0.8 s once you let go. The slugs fly at 700 out to 900, do not pierce, and are drawn as kind `driver`.
  - **Siege mortar** (Hegemony, explosive secondary, `use: 'click'`, rank 4, 1,000 credits). The idea: it lobs a
    slow, heavy shell at the spot your target is headed for (`leadTarget`). The shell flies over every ship and bursts
    there in a 60 blast; with no target it bursts at its 900 range. Damage is 70–130, with 2–3 charges recharging
    every 9–6 s. It is ordnance of kind `shell`, which bursts like flak.
- **Sale.** `quote` refuses side gear with `'side'` (not flying for its side, or no side) or `'rank'` (below its rank
  with that side), for the unlock and, *(my call)*, for its levels too: "sold only while you fly for it".
  `refusalOf` exposes the reason to the Shop. *(My call)* **Prices:** the rank-2 primaries at 800, a little above the
  rail driver (the dearest primary, 700); the rank-4 items at 1,000, above the nova and the Lance, as a career at
  rank 4 earns more a run.
- **Arming.** `usable(progress, id)`: owned, and not another side's gear. `armedLoadout` arms the stock item in a
  slot it can't use. `ownedIds` (the loadout picker) lists only what is usable.
  - *(My call, a root fix)* The dock used to save the *armed* draft on every pick. That would have dropped another
    side's gear from every other slot the moment you changed anything while flying for the other side. A pick now
    edits the saved loadout (`ui/loadout.js` `pickLoadout`), so switching back finds the gear where you left it.
- **Shop.** After the Side section comes a section per side, "Meridian Compact gear" and "Corvane Hegemony gear".
  - Each card says what the item is and its rank (`Primary · from rank 2 with the Compact`).
  - Its button says "Fly for the Compact · 800" on another side, and "Rank 2 first · 800" below its rank: the price
    it will cost, as a ship waiting on its milestone shows its price. Owned, its levels wait without a price.
  - The item sections list none of the gear.
- **Harness** (`tests/curvekit.js` `pilot(..., primary, { shield, secondary })` and `armedCost`). Its model is the
  harness's own, stated there:
  - A ramped gun is taken at its average over the fire it is held for, from cold: the mass driver's spin over a
    wave's work (it keeps spinning from ship to ship), the carbine's focus over one ship's (a new target resets it),
    each over the gun's own damage per second, settled to a fixed point in each sector.
  - A secondary is worth its sustained damage over the stock seeker's: a shot each recharge, on 1 ship for a lock
    and 1.6 for the mortar's blast. The curve's pilots carry the seeker, and the curve never counted it.
  - A refractor's return is the field's projectiles (bolts, a scavenger's spew, barbs) that land while the shield
    holds, from the field as full as the curve's cost has it, turned back at its share and landing as bolts do. Its
    regen delay is not modelled.
  - Damage of a second kind counts at the work its kind has in that sector's waves.
- *(My call, from the harness)* **The gear is a sidegrade in the harness's numbers, not an upgrade.**
  - The floor band ("the gun tracks leave the curve standing") holds the Compact on the pulse blasters at only 1.014×.
    Any primary worth more than the pulse would break it, so each item is tuned to within 2% of the stock fit.
    What the gear buys is how it plays: the carbine never misses, the mass driver rewards held fire, the mortar
    breaks armour from range, and the refractor punishes bolt-heavy fields.
  - The bands hold for each side with each item fitted, and with both together.
  - Sector 12 maxed, against the stock fit:
    - primaries: carbine ×0.987, mass driver ×0.996;
    - second items: refractor ×1.007, mortar ×1.020;
    - both: Compact ×0.994, Hegemony ×1.017.
  - A ship takes the carbine about 0.3 s at sector 12 maxed, so its focus there adds little: it is a gun for the
    big, tough targets, and for the early sectors where a ship lasts longer.
  - The two sides are within 5% of each other on each line, and a test holds it.
- PR 2's typed enemy fire and side transforms move the threat model: rerun these tests then, as for the refits.

### PR 2: sides in the sim (§2, without the side-unique roles)

Numbers as above unless named here. The Aegis, the Tether and the Reaver are their own PR.

- **Sides on ships** (`src/sim/sides.js`). The sides in the sim are `compact`, `hegemony`, `bloom` and `rogue`, the
  playable `SIDE_IDS` among them; `hostile(a, b)` is `a !== b` (the unaligned pilot's side is null, so every NPC side is hostile to it).
  Every ship carries `side` and `class`: you, your wingmen and the freighter yours (your class under the shield:
  Compact light, Hegemony armoured, unaligned none, so untyped as before); a creature the Bloom's; every other role the
  sector's raiders' (`sim.raiders`).
- **The raider draw.** Until territory (PR 3), a sector's raiders fly for one rival human side of yours
  (`rivalSide`), drawn from `createRng(seed).fork('raider side')`, so every leg of a planet sector draws the same;
  `createSim({ raiders })` sets it. An unaligned pilot meets either. Rogues are a side but do not spawn yet.
- **The leans** (`leanRole`): the Compact moves `SHIELD_SHARE` = 0.25 of a role's hull into shield; the Hegemony makes
  its light roles armoured; the Bloom and rogues none.
- **Fire kinds** (`fireKind(side, role)`): Compact energy; Hegemony explosive for the frigate, minelayer and rammer,
  kinetic for the rest; Bloom acid; rogues energy for the sniper and pulse drone, explosive for the frigate, minelayer
  and rammer, kinetic for the rest ("by the parts they stole", read as each role's natural weapon).
- **Acid** joins `KINDS` with the spec's row. `shipStats().kinds` is now built from `KINDS` (acid 1).
  `WEAPON_KINDS` (the kinds some item deals) drives the layer hits the dock shows, so acid shows once gear deals it.
- **Fenced ships (my call, from "Bosses and objectives fight only you").** Bosses, their parts and adds (carrier
  darts, ovarch fins and spores, the Prism's shards), ground sites, hostile satellites and the packs they call are
  `fenced`: never a quarry, never hurt by NPC fire, unleaned and untyped (their fire is as before, the ringfort
  core's flak included), their fire hurts only your side, and a fenced quarry role takes only your side for its
  quarry. They take the sector's raiders' side ("the holder"). Every ship is built on a side, class and fence
  (`makeShip`), so no spawn path leaves one out.
  - A shield drone wards only its own side's ships.
- **Rulings (mine):**
  - Every enemy shot and ordnance carries the `side` it was fired for (null for a fenced shooter's), so a missile still
    homing after its frigate dies keeps it. `foesOf('enemy', side)` is your side when hostile, plus every live,
    non-fenced, arrived enemy of a hostile side.
  - Typed fire is bolts, barbs, spew, missiles, mines, flak, beams, blasts and rings. Contact (bites, nips, rakes,
    spore pops, grinds, a leech's drain, crashes) stays untyped. A kitted elite's kit weapons keep their items' kinds.
  - The sniper's beam now hurts every foe on its line (your wing included); a rammer's blast hurts every foe in reach,
    never its own side or fenced ships. Rings and an elite's kit secondaries are typed but still aimed only at you.
  - Kills by an NPC pay nothing: no score, combo, kill count, drops or bounty.
  - Quarry picks (`pickQuarry`) take you at `QUARRY_YOU` of your distance against the nearest hostile wingman,
    freighter or non-fenced enemy, skipping hidden ships and pinned parts; a quarry that dies is re-picked at once.
  - **Looks (wiring §4).** A raider wears its side's look (`planSideShip`, `pickSidePalette`); debug key Y and
    `sim.raiderSide` are gone. A bare sim (the Encounters catalogue's show) still builds the roles' own designs, since
    the catalogue lists them: see the backlog's debt.
- **The harness** (`tests/curvekit.js`) models the leans, typed fire on the pilot's layers (its shield, then its class)
  and infighting: a quarry role's threat on you is `1 / (1 + QUARRY_YOU × rivals)`, with the Bloom ships beside it
  weighted by their share of the wave's soak. The reference is a stock unaligned Wayfarer in sector 3 against rogue
  raiders (the roles' own numbers).
- **The owner's decisions on the bands** ("Do 1." and "Approve both"):
  - Every band holds for every pairing (unaligned against the Compact and the Hegemony, each playable side against its
    rival) with the kill-time ceiling at 2.0× through sector 12 (from 1.8×) and 2.2× deep (from 2.1×), and the
    gunned floor at 0.9× (from 1×). The design is unchanged: Hegemony armour takes the pulse's edge, and infighting and
    the Compact's shields against kinetic fire ease the late sectors. Measured before the change, at sector 12: the
    worst kill times 1.96× (unaligned vs Hegemony; 2.16× at sector 15) and 1.87× (Compact vs Hegemony), the worst
    floors 0.93× (Compact vs Hegemony), 0.96× (unaligned vs Compact) and 0.99× (the reference world). After it, at
    sector 12 (attrition, kill time, gunned): unaligned vs Compact 1.29×, 1.72×, 0.96×; unaligned vs Hegemony 1.47×,
    1.96×, 1.10×; Compact vs Hegemony 1.26×, 1.87×, 0.94×; Hegemony vs Compact 1.38×, 1.72×, 1.02× (with infighting
    weighted by toughness, see below).
  - "The mix earns its place" falls to 4% (from 5%): the creatures the mix shift adds also draw raiders off you; it
    measured 4.8%.
  - Refit parity is measured against the rogue reference, as in PR 1: Compact on the pulse ×1.113, Hegemony on the
    scatter and the rail ×1.097 (×1.109 and ×1.099 before infighting was weighted by toughness). Against each side's rival the Compact's refit gains about 18% more (×1.166 against
    ×0.984): an edge that stands until the Bloom holds territory (see the backlog).
- **The side gear under sides** (rebased onto §6's gear). The harness's infighting is weighted by each ship's
  untyped toughness, not its soak against the pilot's weapon (you are not all that kills it, so the share is not
  your gun's); with it the gear's parity reads as §6 built it. The gear bands are measured, as the pairings are,
  against each side's rival (rogues send no raids yet): against the rogue reference a Compact on plain pulse blasters
  already sits at 0.893× on the gunned floor. *(The parent session's call: the gear's numbers were left to the
  builder, no band loosened)* **The mass driver's damage goes from 17.5–27 to 17.7–27.3** (about 1%): against
  Compact raiders, whose shields take kinetic fire at 0.75×, it broke the attrition ceiling at sector 12 (1.507×
  against 1.5×); now 1.492×. Parity holds: the primaries Compact ×0.987, Hegemony ×1.006; both items ×0.991 and ×1.027.

### Side abilities (§5), the first three of each ladder

Built in parallel with PR 3 (territory), the creature work and the fleet-battle and landing PRs. The runtime is its
own module (`src/sim/abilities.js`); the world applies it in `world.js` `stepAbility`.

- **Scope (the brief's fallback).** Twelve abilities do not fit one PR at a finished standard, so this one builds
  the first three of each ladder (ranks 1 and 2), each with its runtime, its look, its sound, its harness model and its
  tests. The remaining three of each (ranks 3 to 5) are built in "the rest of each ladder" below.
- **The slot.** Every ship has one side-ability slot, on key **X** (`ABILITY_KEY`), shown in the HUD after the modules
  with its key and cooldown, in the module rows' pattern. An ability runs as a module does (`modules.js`): a press
  starts it, it runs its `duration` (0 for an instant one) and then cools down. `stepModule` takes a `canStart`; a
  start it refuses is told (`abilityRefused`, with why) and spends nothing.
- **The loadout (my ruling).** A loadout keeps one pick per playable side (`abilities: { compact, hegemony }`), so
  choosing one side's ability never overwrites the other's: switching sides and back restores it. `armedLoadout`
  arms only the flown side's pick, and only if it is owned; another side's, or an unaligned pilot, arms nothing. Old
  saves merge with no abilities; a stale or foreign pick is dropped by `mergeLoadout`.
- **The sale.** Each is an item of kind `ability` with a `side` and a `rank`, so it unlocks, levels (1 to 5) and is
  refused (`side`, `rank`) exactly as the side gear is. Rank 1 opens two (500 credits each), rank 2 one (700 credits).
  The Shop shows each side's abilities in a section after its gear; the dock's Loadout tab has a Side ability row
  (key X) for the flown side, with an Empty card.
- **Module perks (my ruling).** The ship's module perks (Relay, Workshop, Steady supply, Spare parts) are a module's,
  not an ability's: an ability's numbers are its item's at its level.
- **Leg carry.** An ability's run and cooldown carry from orbit to surface and back, as the modules' do.
- **The cloak (my ruling, from the cloak's "Firing breaks it").** The abilities that strike at a ship (arc burst,
  mortar strike, tractor clamp: `ATTACKS`) break a running cloak as they start; phase blink, beam surge (whose shots
  break it anyway) and armour surge do not.
- **The rules, one line each** (numbers level 1 to level 5):
  - **Arc burst** (Compact, rank 1; energy): an instant ring of 50–90 damage about the ship out to 180–240, falling
    off as a blast does (full at the middle, half at the edge), on every enemy in it not behind a dome, and on the
    structures, satellites and debris it reaches. Cooldown 32–28 s.
  - **Phase blink** (Compact, rank 1): an instant jump of 200–300 along the nose, keeping speed and heading, cut
    short in steps of 10 (`BLINK_STEP`) until it lands 1.5 radii (`BLINK_CLEAR`) clear of rock, hulk and prop, above the
    ground and inside the arena; then 0.2–0.25 s out of phase, when no hit, crash or drain lands. Cooldown 22–19 s.
  - **Beam surge** (Compact, rank 2): for 2–2.5 s each of your energy shots pierces one more ship. Kinetic shots are
    unchanged. Cooldown 60–55 s.
  - **Tractor clamp** (Hegemony, rank 1): takes your target within 450–650 and reels it in over about 0.6 s to hang
    14 (`CLAMP_GAP`) before your nose beyond both hulls, moving with you, stunned (it cannot fire or turn) for 3–5 s.
    It refuses, costing nothing, with no target, a target out of reach, anything big (a boss, its parts, an
    emplacement, any `big` role) or fenced (a boss's add, a site's pack), or a ship the world holds in place
    (`anchored`: a ground site, a latched leech, a dormant mimic, a perched barbshell). It lets go early if the ship dies. Cooldown 22–15 s.
  - **Armour surge** (Hegemony, rank 1): for 2–3 s every hit, crash and drain on you is cut by 35–45%, shield and
    hull alike (it multiplies the ship's brace). Cooldown 40–36 s.
  - **Mortar strike** (Hegemony, rank 2; explosive): marks where your target will be in 1.5 s if it is within 900,
    else the spot 500 ahead, and 4–6 shells of 40–50 damage (burst radius 45) fall on it from 240 up over 0.6 s, one
    every 0.12 s, in a golden-angle spiral over a disc of 70 (no draws: it falls the same way every time). Cooldown
    24–16 s.
- **Swap (the brief allows one a side): arc burst in for shield link.** Shield link (the shield skips its wait and
  refills fast, shared with the wingmen near you) is, for the pilot, a timed refill: the Repair module for the shield
  (and the shield cell on a key). In the harness any refill is worth far more than its seconds: the standard shield
  regens about 37 a second at level 5 against a field that deals about 14, so a link that holds the gunned floor would
  restore about ten points a use, too thin to feel. The Compact's rank 1 takes an energy ring instead; it is unlike
  any module (none deals damage about you) and unlike the Nova shield (which goes off on its own when the shield
  breaks). The Hegemony's ladder is unchanged.
- **The look and the sound.** The clamp draws an amber beam to the ship it holds (`render/lines.js` `abilityLines`);
  a blink flashes where it leaves and where it lands; an arc burst throws a shockwave and sparks; a strike's mark
  ripples where it will fall, and its shells are drawn and burst as the mortar's. Each start shows the ability's name;
  a refused clamp says why (NO TARGET TO CLAMP, OUT OF CLAMP REACH, TOO BIG TO CLAMP, HELD FAST · NO CLAMP).
- **The harness** (`tests/curvekit.js`, the abilities' model). Each ability is taken at its average over its cycle
  (duration plus cooldown), used as soon as it is ready: armour surge cuts what the field deals by its cut for its
  share of the cycle; phase blink stops everything for its window (the jump is not modelled); the clamp silences one
  ship of the field's average size for its hold; beam surge adds a pierced ship 30% of the time (`PIERCE_FINDS`); a
  strike's shells each catch half a ship (`STRIKE_CATCHES`); an arc burst catches 0.75 of one (`ARC_CATCHES`).
  - **Every band holds with each fitted**, each side against its rival (sector 12, maxed; attrition, kill time,
    gunned): arc burst 1.213×, 1.845×, 0.904×; phase blink 1.212×, 1.868×, 0.901×; beam surge 1.213×, 1.844×, 0.901×;
    tractor clamp 1.326×, 1.722×, 0.986×; armour surge 1.322×, 1.722×, 0.982×; mortar strike 1.316×, 1.656×, 0.988×.
  - **Rung against rung, within 5%**, measured against the rogue reference as the gear is (what a maxed Wayfarer
    gains in sector 12 at level 5): rung 1 arc burst ×1.013, tractor clamp ×1.032; rung 2 phase blink ×1.013, armour
    surge ×1.036; rung 3 beam surge ×1.013, mortar strike ×1.041. Each pair is within 5% of the other as a ratio
    of attrition (the gear's and the refits' measure), but the Hegemony's gains are about two and a half times the
    Compact's: see "What binds".
  - **What binds:** the gunned floor (0.9×, the owner's). A Compact flying against the Hegemony sat at 0.937× with
    no ability when this was built, and at 0.913× once rebased onto creature PR 7 (#153) and fleet battles PR 2 (#154),
    so nothing the Compact fits may be worth more than about 1.4% on the average. The Compact's three are tuned to it,
    no band loosened: short, sharp effects on long cooldowns (beam surge 2–2.5 s on 60–55 s), so they are felt when
    used but rarely. The Hegemony's, with room under the floor (1.017× with none), are tuned to about 3.5%, within
    the parity test's 5% but worth more than the Compact's: the owner's call (see the backlog). The curve has never modelled the modules (cloak, repair, overdrive, drone,
    flares), so the abilities are held to a standard the modules are not: see the backlog.

### PR 3: territory on the route (§3)

Numbers as above unless named here. My rulings, as the builder, are marked as such; nobody was there to ask.

- **The map** (`src/sim/territory.js`). `TERRITORY_MAP`: yours 0.30, rival 1 0.25, rival 2 0.15, border 0.15, open
  0.15, the same along the run. Filled in from your side: rival 1 is the first other playable side, rival 2 the
  second. *(Ruling)* Until the Bloom holds territory a side has one rival, so rival 2's place is the rogues': a rival 2
  slot is open space, and a border is the rival and the rogues (the brief's "today that is the rival plus rogues").
  Unaligned you hold no territory: your slot is open space, and the rivals are the two playable sides. A card's draw
  is always three numbers (slot, attacker, wing), so one card's never shifts another's. Each card's stream is
  `hashSeed(seed, 'territory', sector, route)`; sector 1's `hashSeed(seed, 'territory', 1)`.
- **Front line.** The wing is drawn per card, 2–4 (`FRONT_WING`), and named on it; it arrives as the patrol did, on
  the first leg, through `wingArrival`, so it rolls for elites as a beacon's does (half as many, armed). Its wingmen
  are your wing as it stands *(ruling)*: your side's worn paint with azure lights and rim, your class under the shield, but
  not your refit's hull and shield edits (the wing system's stats, unchanged; superseded by the wing fixes, 2026-12-07:
  a wingman of your side now carries them, see the allies design). The attacker is drawn from your playable rivals
  (one today) and is the holder: the sector's boss, objectives and fenced ships fly for it. *(Ruling)* Waves are
  `1 + FRONT_BASE + FRONT_STEP × wing` times a solo sector's (`FRONT_BASE` = 0.06, `FRONT_STEP` = 0.03), and the
  field holds `FRONT_FIELD_BASE` = 1 more enemy over `MAX_ENEMIES` (8) and `FRONT_FIELD` = 1 more per wingman, so a
  wing of four meets up to 13 at once (`MAX_FIELD`, which the HUD's edge arrows and the elites' wind-up rings are
  sized for). Tuned against the wing as measured in the sim (see the harness below): a wing of two sits between the
  kill-time ceiling and the gunned floor, so it needs the field more than the waves. Wing kills pay full points, no combo. +1 standing per front line cleared
  (`frontsCleared` on the run).
- **Front-line credits against a solo sector's** (the harness's credit model, sectors 3–12, both playable sides, the
  front line against the same pilot's rival space): with refits ×1.05–1.11, stock ×0.97–1.03. The wing takes some kills you would have
  chained into a combo, and the bigger waves make up for it. The test holds it within 0.8–1.2.
- **Border.** *(Ruling)* A border opens from `BORDER_FROM` = 7; before it a border slot is rival 1's space. Measured:
  a border's infighting draws darts and strafers off you, and the creatures the mix shift adds from sector 7 made the
  step into sector 7 a wall (the step band). A border group flies for its second side with `BORDER_SHARE` = 0.3, drawn
  group by group on its own fork (`'wave sides'`), and its field holds `BORDER_FIELD` = 3 more. Both were retuned as
  main's creatures came to hunt (#153, #159): 2 more left the Compact's gunned floor at 0.86×, and at a third the
  Compact's abilities sat at 0.898× there; 4 more, or a quarter, made the step from a front line of four into the
  first border a wall (8.5%).
- **Rogue raids.** *(Ruling)* From `RAID_FROM` = 2, with `RAID_ODDS` = 0.25 per sector and `OPEN_RAID_ODDS` = 0.6 in
  open space, the rogues' own haunt (at 0.25 the Compact's gunned floor in open space sat at 0.89× once the creatures
  came to hunt; a bigger raid everywhere broke the unaligned pilot's kill-time ceiling in Hegemony space), drawn on the fork
  `'rogue raid'`: `RAID_SIZE` = 4 of plain rogues (by wave weight, from the sector's raider mix, no creatures) join
  the end of the middle wave, warp in, and the HUD says "ROGUE RAID · A BOUNTY ON EVERY ROGUE" once. The ace of a
  bounty twist is a rogue in any territory, with three rings.
- **Rogue bounties.** *(Ruling)* `ROGUE_BOUNTY` plain 8, elite 24; `ROGUE_RINGS` plain 1, elite 2, ace 3, passed
  to `planSideShip`'s `bounty`. Sized against the shop: a sector of open space (about twenty rogues) pays about one
  warp-shop consumable, a plain rogue about a third of a credit chip. Paid in full whether you or your wing down it;
  the ace keeps its `bountyFor` (half when the wing kills it, `WING_BOUNTY`). A fenced rogue or a rogue another side
  kills pays nothing, and a fenced rogue (a boss's add, a caller's pack: it fights only you) wears no rings.
  Rogue bounties go into `sim.bounty` and bank with the twists; `sim.acePaid` is the ace's share,
  for the HUD's bounty tag. The summary row is "From twists and bounties".
- **Deleted:** the Allied patrol twist (its id, reward, draw stream, `PATROL_WING`, card cut line, HUD note,
  tests), `rivalSide` and the `'raider side'` fork. A sim with no territory is the rogues'. The debug Y key's side
  choice was already gone in PR 2; Y now cycles the sector's territory.
- **The harness** (`tests/curvekit.js`): `sectorWaves` takes a territory and gives each group its side; infighting
  counts every other side's toughness share and a front line's wing, each wingman beside you `WING_PRESENCE` = 0.97 of
  the time; the wing's guns land `WING_FIRE` = 0.16 of a wingman's full damage, grown by `wingGrowth`. Both are
  measured in the sim (a plain wing of three, both playable sides, sectors 4, 8 and 12, five seeds, the wave phase:
  landed 0.14–0.17, alive 0.95–1), not guessed; the first build's 0.5 was a guess three times too generous, found
  by the second review. The player's own damage is modelled as all landing, so the wing reads a little weaker beside
  you than it is; the field is `MAX_ENEMIES + fieldRoom`; raids are in. Bands are
  measured for the unaligned pilot, the Compact and the Hegemony in every territory each can draw (front lines with
  wings of 2 and 4, rival 1, rival 2, border, open), a border from `BORDER_FROM`; the side gear and the side
  abilities (rebased onto #155) are held in every territory too. No band was loosened.
- **Measured at sector 12** (× the reference, rebased onto #153 to #159): the worst kill time, unaligned in Hegemony
  space, 1.99 (attrition 1.45); the worst front lines, Compact against the Hegemony, kill time 1.99 with a wing of
  two or four (gunned 0.948 and 0.947). The lowest gunned floors: Compact in Hegemony space 0.914, in open space
  0.916, in a border 0.919; with its abilities fitted, in a border 0.907. PR 2's note (0.893 for a Compact on plain
  pulse blasters against rogues) holds the 0.9 floor now that rogues raid.
- **The mix earns its place** (the owner's 2.5%, #153): 3.57% as the band measures it (no territory). With
  territory's mix, each kind at its map odds (a front line's wing at three): unaligned 4.5%, Compact 7.4%, Hegemony
  5.8%; every kind alone holds 2.5% too, the least the Hegemony in Compact space (2.8%) and the unaligned pilot in
  Hegemony space (2.9%). The band was not loosened; the map figures are a diagnostic in the test.
- **Refit parity over the territory map**: Compact ×1.141, Hegemony ×1.025, about a 12% edge. Against the rogue
  reference parity holds (×1.116, ×1.097). It stands until the Bloom holds territory; see the backlog.

### Side abilities (§5), the rest of each ladder

The last three rungs of each side's ladder, on #155's pattern: an item of kind `ability` in `arsenal.js`, its rules in
`abilities.js`, the world applying them from `world.js` `stepAbility`, a look, a sound, a harness model and tests
(`tests/abilitiessim2.test.js`).

- **The ladders are whole.** Compact: arc burst, phase blink (rank 1), beam surge (2), aegis bubble (3), call
  Needles (4), barrier (5). Hegemony: tractor clamp, armour surge (1), mortar strike (2), ram prow (3), call Talons
  (4), siege lock (5). *(My call)* **Prices** go on 200 a rank from #155's: 900 at rank 3, 1,100 at rank 4, 1,300 at
  rank 5.
- **No swap.** Neither call duplicates the Wing beacon: the beacon's two wingmen fight on their own judgement (whatever
  shoots them, then whatever is near), while each call's fighters are their side's own, built in its kit
  (`planSideShip`, the `dart` frame) and paint (`wornPalette`, the ally lights), with one set job and no judgement:
  the Needles screen, the Talons strike. The Talons' job (your target) is the drone module's too; they differ as two
  fighters on the wing system that chase it anywhere, against one drone at your side. Siege lock's guns are
  overdrive's in kind; it is kept as the spec names it, its trade (stopped dead, ended by a thrust) its own.
- **The rules, one line each** (numbers level 1 to level 5):
  - **Aegis bubble** (Compact, rank 3): for 4–5 s a bubble of 30–50 over every wingman within 350 of you as it goes up,
    and of 6–8 over you, takes each hit (as a shield does, by the matchup's shield row) before the shield; what is left
    goes at its end. Cooldown 50–44 s.
  - **Call Needles** (Compact, rank 4; energy): two Compact interceptors (`NEEDLE 1`, `NEEDLE 2`) warp in for 10–14 s,
    hold spots 35 off your left and right wings (`FORMATION_RANGE`), never chase, each shoot down the nearest enemy
    missile or mine within 220 of you or of it every 0.5 s, and fire wingmen's bolts at what crosses their noses; they
    warp out when it ends. Cooldown 85–75 s.
  - **Barrier** (Compact, rank 5): for 2–2.5 s a wall of radius 34, 26 before your nose and moving with you, stops every
    enemy shot (bolts, barbs, spew, acid globs) and every missile, mine, flak shell and lobbed egg (unhatched) that
    passes it from ahead; beams, blasts, rings, contact and a buzzsaw's blade go through. Cooldown 55–50 s.
  - **Ram prow** (Hegemony, rank 3; kinetic): for 6–8 s, while you boost, each enemy you touch (as a contact does) is
    struck once for 80–140, and held, jammed, for 1.5–2.5 s if a clamp could take it (`holdRefusal`: nothing big,
    fenced or held in place). You take nothing from the strike (a contact part, a saw's or a coil's, still bites as it
    does); a strike breaks a cloak. Cooldown 24–18 s.
  - **Call Talons** (Hegemony, rank 4; kinetic): two Hegemony strike fighters (`TALON 1`, `TALON 2`) warp in for
    18–26 s and go for your target wherever it flies (no roam; as any wingman, nothing grounded), else the enemy
    nearest you, firing 3 kinetic shots a
    second of 8–10 (grown as the wing's are); they warp out when it ends. Cooldown 60–50 s.
  - **Siege lock** (Hegemony, rank 5): for 5–6 s you stop dead and are held where you stopped (no throttle, knock or
    pull moves you), your primary firing ×1.25–1.4 as fast and hitting ×1.2–1.3 as hard (on top of overdrive), until
    you thrust forward or boost afresh (a throttle or boost held through the press does not count, nor a brake; held,
    neither moves you nor burns the gauge) or its time is up. Cooldown 34–30 s.
- **Rulings (mine):**
  - **The calls refuse, costing nothing,** with the wing full (`MAX_WING`: "WING FULL · NO ROOM") or no fight left
    (the beacon's calm phases: "NO FIGHTERS NOW"). With room for one, one comes. They take their room under `MAX_WING`
    as any wingman does, and can be shot down. A Wing beacon now refuses the same way with no room ("WING FULL · NO
    ROOM", reason `'full'`): before the calls the wing could not be full when a beacon was used, and it would have been
    spent for no one.
  - **A called fighter is a wingman with a `job`** (`'screen'` or `'strike'`), the `called` ability, how it was
    `built` and its `gun`: `wing.js` `think` hands a jobbed one to its job's mind, and `world.js` builds and arms it
    from a stream of its own (`side fighters`), so a call shifts no wing draw. Its kills are the wing's, at
    `WING_SHARE`.
  - **The aegis's two sizes.** A bubble the size a wingman needs (its shield is 40) would be worth several times the
    floor's budget on you, so the bubble on you is small (6–8) and the one on each wingman (30–50) is the ability's
    weight. It covers the wingmen near as it goes up, not the freighter. A hit it soaks whole leaves the shield's wait
    as it was.
  - **The barrier's wall** is a disc whose own motion counts (each shot's path against the wall's middle at the
    step's start and end), so a wall flown into a resting mine pops it, harmlessly.
  - **A running ability carried into a planet sector's next leg** keeps its time: a siege lock locks down where the
    leg begins, a ram prow has struck nothing there yet, and a call's fighters come with you (`foldLeg` carries their
    job) and leave when it ends. An aegis bubble does not come along.
  - **The fighters are built on the dart frame** because a wingman aims from its middle (see the backlog): the
    wide-set guns of the strafer's frame missed a stunned dart outright.
- **The look and the sound.** The barrier is drawn as a ring before the nose and each bubble as a ring round its
  ship, flat in its wings (`render/lines.js` `abilityLines`; the line pool grows from 16 to 80); a stopped shot
  sparks; a Needle's kill is a beam in the ally colour; a ram sparks and throws debris; a siege lock throws a
  shockwave; an aegis ripples out to its reach. Sounds reuse the game's: repair's for the bubble and the wall, the
  lock tone for a call (its fighters' warp-in is heard as any ally's), the boost for the prow, the mine's arming for
  the lock, flak for a Needle's kill, a small blast for a ram.
- **The harness** (`tests/curvekit.js`, the abilities' model, extended), each still over its cycle, used when ready:
  - Aegis bubble: its bubble on you takes what lands in its time, at most its size; the wing's are not counted (the
    curve has no wing). Needles: the field's missiles and mines (the frigates' and minelayers', a new `ordnance`
    share) fall by `NEEDLE_STOPS` (0.8) while they are out, and their guns add two wingmen's bolts at `ESCORT_FINDS`
    (0.15), with no side's lean (it is not your ship's fire). Barrier: the field's bolts, missiles and mines fall by
    `FRONT_SHARE` (0.5, those from ahead) while it stands. Ram prow: `RAM_FINDS` (1) ship struck a run, for its damage
    and silenced for its hold. Talons: two fighters' guns landing `TALON_LANDS` (0.35) of the time. Siege lock: the
    gun times its rate and damage while it runs, and the field's damage on you times `SIEGE_EXPOSED` (1.6): a ship
    stopped dead is easier to hit than `LANDS` has it.
  - **Every band holds with each fitted, in every territory** (PR 3's test), the tightest being each side in its
    rival's space (sector 12, maxed; attrition, kill time, gunned): aegis bubble 1.214×, 1.898×, 0.902×; Needles
    1.214×, 1.886×, 0.904×; barrier 1.213×, 1.898×, 0.902×; ram prow 1.310×, 1.711×, 0.980×; Talons 1.311×, 1.692×,
    0.983×; siege lock 1.316×, 1.544×, 0.978×.
  - **Rung against rung, within 5%** (a maxed Wayfarer's gain in sector 12 at level 5, against the rogue
    reference): rung 4 aegis bubble ×1.013, ram prow ×1.040; rung 5 Needles ×1.013, Talons ×1.041; rung 6 barrier
    ×1.014, siege lock ×1.033.
  - **The gap, for the owner (not decided here).** A Compact flying against the Hegemony sat at 0.913× (before PR 3's territory) on the
    gunned floor with no ability (floor 0.9×, the owner's), so a Compact ability may be worth about 1.4% at most; each
    of the three is tuned to about 1.3%, no band loosened. In the harness's terms that is about a third of a point of
    damage a second at sector 12, where the field deals you about 21: a bubble of 8 on you every 49 s, two Needles
    out for 14 s in 89, a wall for 2.5 s in 52. The Hegemony's three are tuned to 3.3–4.1%, as its first three, so
    its gains are about three times the Compact's while the rungs pass the parity test as ratios. The Compact's three
    carry their weight where the harness does not look: the bubbles on the wing, the Needles' screen over the wing,
    a wall raised as a volley comes. The owner's options are as #155's backlog lists them.
### PR 5a: the Aegis (§2, side-unique roles)

The Compact's own frigate, the first of the side-unique roles. Plan: `docs/superpowers/plans/2026-11-28-sides-aegis.md`.

- **Who flies it.** `sides.js` `OWN_SIDE` names each side-unique role's one side (`ownSide(role)`); the Aegis is the
  Compact's. An Aegis is always the Compact's ship, in the Compact's kit, paint and lean, whoever the sector's raiders
  are (a debug spawn, a show), and `planSideShip` refuses to build it for any other side.
- **The spawn rule, written against the groups' sides (rebased onto territory, PR 3).** `run.js` `OWN_ROLES` gives
  each its share and first sector. `waveSides(territory)` says which sides fly a sector's raider groups and in what
  share (a holder alone, or on a border 1 − `BORDER_SHARE` and `BORDER_SHARE`); `roleMix(s, env, growth, sides)` adds
  each side-unique role at its share times its side's share, taken from the heavier raiders' (never the darts' or
  strafers', so the creatures' room is untouched); and `planWaves` gives such a group its own side, not one drawn from
  `sideRng` (the draw is skipped for it). So a Compact-held sector, a Compact attack on your front line and a border
  with the Compact bring it; a Hegemony or rogue sector, a rogue raid, a relay's extra group and a sim with no territory
  never do. Where the Compact flies none, the plans are exactly as before.
- **The odds (my ruling, tuned to the bands).** From **sector 8**, a share of **0.015** of a Compact space wave's mix,
  `WAVE_CAP` 1 (one a wave at most) and `WAVE_WEIGHT` 2. About one Compact wave in twelve holds one (on a border, three
  tenths as many). It was to come from sector 7 at 0.025; before the territory rebase sector 7's step from 6 left no
  room (the "no wall" band, 8%), and the Hegemony's mass driver against Compact raiders sat 1.485× in sector 12
  against the 1.5× band without it, so the share and the Aegis's numbers came down until both held. No band was
  loosened.
- **Space waves only (my ruling).** `surfaceMix` passes no side, so a planet's surface never brings one (backlog).
- **Its numbers.** A light frigate of hull 75 and shield 25 (100 together, a little over the missile frigate's 90),
  points 350; its flight a slow frigate's (max speed 70). Its ring (`aegisring`) is a breakable part of hull 50, no
  shield, 100 points; it is not a guard, so losing it tears nothing off the hull. Type colour green, as the shield
  drone's: a ship to kill first.
- **The ward, the shield drone's own (built on, not copied).** A role's `ward` (`{ radius, takes, from }`) is now
  data: the shield drone's is `{ radius: WARD_RADIUS 70, takes: WARD_FACTOR 0.25 }`, the Aegis's `{ radius 150, takes
  0.1, from: 'aegisring' }`. The world's one `ward()` serves both: each step a live, unstunned warder wards every
  other ship of its own side in its radius that no warder has taken yet, and one with a `from` wards only while a part
  of that role stands (as `shieldFrom`'s pylons refill a core). A warded ship takes its warder's `takes` of every hit
  (`wardTakes`). `WARD_RADIUS` and `WARD_FACTOR` moved to `ai.js` with the data.
- **No warder is warded, nor a warder's own parts (my ruling, from the review).** So an Aegis's ring takes every shot
  in full, and an Aegis and a shield drone side by side each stand bare: there is always a target to kill first. Two
  shield drones once warded each other; they no longer do.
- **Its station (my ruling).** The shield drone's pick generalised (`shelter`): it sits `AEGIS_GAP` 60 beyond the ally
  with most others about it, its ward over them, and with no ally it keeps `AEGIS_ALONE` 450 from you, inside its
  lance's reach. A shelterer never counts another warder as a ship to shelter, and shelters only its own side (the
  shield drone, too, now picks only its own side's ships to sit by: before, it could sit by a creature group it could
  never ward).
- **The lance, the sniper's own.** A role's `lance` (`{ aim, lock, range, reach, damage, rest }`) is data; the
  sniper's is its old numbers (`SNIPER_LANCE`), and one `lancer` aims, charges, locks and fires for both, with the
  world's `traceAim` and `fireSnipe` reading the role's lance. The Aegis's: aims 2.2 s (the last 0.5 locked), reach
  650, range 800, damage 30, then 6–8 s before the next. Its muzzle is at its nose, so the beam runs along its spine.
  It cues (`snipe`) as a sniper does; a stun loses the charge. It aims at you only (it is not a quarry role), and
  never while you fly for its own side, but its beam hurts every foe on its line, as the sniper's does. Its draws (its
  first wait, each rest) are on the sim's own stream as the sniper's are: they happen only once an Aegis is on the
  field, which already changes that stream.
- **Its look.** `sidekits.js` `aegisFrame`: a long Compact spine (7.2–8 long, under 0.9 wide) with a prow, the lance
  barrel under the keel to an emitter at the nose, blade wings aft with twin engines and a tower, and four struts
  holding the ring round its middle, facing along the spine. The ring's design (`halo`, `shipplan.js`) is an accent
  hoop with glowing nodes, turning about the spine. The Aegis is hit by boxes (its spine and wings), so a shot at its
  ring meets the ring.
- **`planRole` (sidekits).** Plans any role: a side-unique one as its side builds it, any other as `planShip` does.
  The catalogue (encounter facts, variants) and the tests use it.
- **Encounters.** An entry in Ships after the gunboat (44 encounters), its ring a part ("Shield ring"), found "Only in
  Compact raids, rarely" from sector 8 in every environment. It carries no kit, so it never flies as a kitted elite
  and has no elite variants; in an elite twist's wave it is made elite (twice the hull) as every ship there is, a
  creature included. Its show stages it behind a dart pack to shelter, the darts flying for the Compact; a stand-in that
  flies for the Compact flies unaligned there, so the two still fight.
- **The HUD and the lines.** Its charge is a danger arrow and its aim line draws as a sniper's (both now read any
  role with a `lance`); its tether to each ship it wards is the shield drone's. A warded target's bracket line reads
  `WARDED · AEGIS` (or `WARDED · SHIELD DRONE`), after its kit line if it has one.
- **Debug key Shift+Y** spawns an Aegis ahead: the Compact's whoever the raiders are, so an ally while you fly for
  the Compact (it shelters nothing of yours, as wingmen are not in its ward, and never aims at you).
- **The harness.** `THREAT.aegis` is its lance as a beam (damage over aim plus mean rest, half landing); `sideOf`
  gives a side-unique role its own side; `sectorWaves` plans with the territory, as the world does. The ward is
  modelled as the player killing the Aegis (or its ring) first, adding no work. Every band holds for both playable
  sides over the territory map, unchanged; at sector 12, maxed, the thinnest gunned floor is 0.914× (the band 0.9×)
  and the highest kill time 1.993× (the band 2×).
### The Reaver (§2, the rogues' side-unique role)

Numbers as above unless named here. My rulings, as the builder, are marked as such; nobody was there to ask.

- **The role** (`ROLE_STATS.reaver`, `src/sim/ai.js`): an armoured frigate, 110 hull and 20 shield, its turret every
  0.4 s, 400 points, radius 5–5.8 (now 130 hull and 7.5–8.7: "The Reaver, bigger" below). *(Ruling)* It was planned at 160 hull with plates of 12% cover: main already sits
  at 2.197× of the deep band's 2.2× kill-time ceiling (the unaligned pilot in Hegemony space, sector 15), and the
  planned Reaver took it to 2.202× (2.201× at 150 hull, 2.199× at 100). So its hull was cut to 110 and its plates' cover
  to 10% (2.199×), rather than the band touched. It toughens the longer it is left: at four plates every hit lands
  40% lighter. It flies
  as a slow frigate (65 top speed) that can hang still (`minSpeed` 0) over a wreck it strips. It takes a quarry
  (`QUARRY_ROLES`): the nearest hostile ship of any side, you preferred.
- **Only the rogues build it** (`OWN_SIDE` in `sides.js`, PR 5a's: rebased onto the Aegis, the Reaver joins it rather
  than a table of its own). A side-unique role is always its side's, whatever a wave or a debug key asks, in its
  side's look and its own rings (`ROGUE_RINGS.reaver`), in a bare sim (the catalogue's show) too (`planRole` plans it
  where no side is asked). It is not in `OWN_ROLES`: it comes as a raid's event, not in the waves' mix.
- **The look** (`reaverFrame`): the Compact frigate's airframe whole and symmetrical (needle nose, stripe, bridge,
  blade wings, round nacelles), its shield ring broken off (a mirrored pair of stubs where it stood), two Hegemony
  armour collars of graphite (`scrap` paint) bolted round the hull, one turret dome on its back with twin barrels (a
  gunboat's mount), the rogue finish (black, hazard yellow, patches) and three red rings. It is hit as its airframe
  (`boxes`, from `hitBoxes`), not one sphere, so a plate on its flank takes what comes at it from that side.
  *(Ruling)* Hit boxes do not make it a boss: only the boss and a big hull (`grinds` in world.js) plough through the
  field breaking rocks; the Reaver meets rocks, hulks, capitals and domes as any ship, pushed out by its sphere. Before,
  any ship with hit boxes ground through rocks; the Aegis (PR 5a, hit by boxes too) did, and now meets the field as
  any frigate as well.
- **Stripping** (`wreckOf` in ai.js, `stepStrips` in world.js). *(Ruling)* A wreck is a big ship's wreck hulk
  (`wreckHulks`, 20 s each) or, since the Reaver's follow-up below, a field's derelict hulk, never the Bloom's (flesh): each
  hulk now carries the dead ship's `side`, `stripped` and `left`. With room for a plate the Reaver goes for the nearest whole
  one within 900, hangs off it half its 10 reach past both hulls, and takes it apart over 3 s while within reach, its
  sphere shrinking with what is `left`, to half. Then it is `stripped` (used up: the hook the creature expansion's
  waking reads), its husk drifting to its end, and the event `stripped` fires (debris and sparks; a crunch).
- **Scrap plating** (`plating`). *(Ruling)* Each wreck bolts one `scrap` plate (a part: 50 hull, armoured, 50 points)
  into the first of four plan slots clear (mirrored pairs high on its flanks, fore and aft), so four at most; every
  standing plate takes 10% off each hit on the Reaver (`cover`; 40% at four). A plate shot away scores but pays no
  bounty (no part does), and the Reaver bolts another on only from a fresh wreck.
- **The stolen turret.** Its kind starts on energy or kinetic, drawn from its look (`'stolen'` fork); a Compact wreck
  turns it to energy, a Hegemony one to kinetic, a rogue's leaves it (`ship.stolen`, read by `fireOf`). It turns and
  fires at its quarry within 450 wherever it flies (`reaverGuns`, as a gunboat's domes).
- **Escorts.** `REAVER_ESCORTS` = 2 plain rogue darts of one look drawn from its own spawn with it (`spawnGroup`; the
  field's room counts all three). They fly 30 off its flanks and 12 behind until a hostile ship comes within reach
  (the Reaver's follow-up below); the first hit on the Reaver
  by a hostile ship (you, a wingman, the freighter, another side's) breaks them off after it, held on it as their
  quarry while it lives. A hit on one of its plates counts as a hit on it. With the Reaver down they fly as darts.
  The harness counts them as darts firing throughout.
- **It never flees** or warps out: no state of its own turns it away, however hurt.
- **Bounty.** *(Ruling)* `ROGUE_BOUNTY.reaver` = 160 credits (about a warp-shop consumable, a sector of open space's
  plain bounties in one: more than an elite's 24, under sector 1's ace's 200) and `ROGUE_RINGS.reaver` = 3, the ace's
  rings, more than an elite's two.
- **When it comes** (`run.js`). *(Ruling)* From `REAVER_FROM` = 8 a sector's rogue raid is a Reaver's with
  `REAVER_ODDS` = 0.25 (`REAVER_OPEN_ODDS` = 0.5 in open space), drawn on its own fork `'reaver'`: the Reaver and
  its escorts in place of the raid's plain rogues. Added on top of the raid it made sector 8 a wall (the step band)
  in open space for every pilot, and broke the unaligned pilot's kill-time ceiling in Hegemony space. The HUD says
  "REAVER · STRIPPING WRECKS · BOUNTY 160" as it jumps in.
- **Catalogue and debug.** *(Ruling)* Its Encounters entry stands under Ships beside the Aegis (built as a section of its
  own, Side ships, then moved on rebasing onto PR 5a, which put the Aegis in Ships); its plate is its part; the show stages a
  Compact and a Hegemony wreck past it to strip. It has no elite variant: a role with no elite kit (`kits.js` `KITS`)
  never flies kitted, so its catalogue entry holds only its plain looks, met or not. Debug Shift+' spawns one ahead
  with its escorts and both wrecks.
- **The harness** (`tests/curvekit.js`): its threat a gunboat's (its turret, held on you, bolts), split evenly
  between energy and kinetic (its starting draw; in the sim each wreck turns it to the wreck's side, see the backlog); its soak with `REAVER_PLATES` = 2 standing (a guess: wrecks are few and short-lived;
  three in a wreck field since the Reaver's follow-up below);
  its escorts as darts; three field slots; the `'reaver'` fork passed. Every band holds for both playable sides and
  unaligned in every territory; none was loosened.

### The Reaver, bigger

The owner (2026-12-10): "Make the reaver bigger." It was a gunboat's size (radius 5–5.8, and slimmer).

- **Its size** (`ROLE_RADIUS.reaver`): 7.5–8.7, 1.5 times what it was. Beside a gunboat, a frigate and your ship at one
  distance (`npm run shot -- reaver`) its hull is about 1.6 times the gunboat's length; before, about as long.
- **What follows it.** Its boxes, slots, muzzles, engines, wreck, avoidance and stripping distance already came from its
  plan or radius. Its scrap plates did not (a range of their own, 1.4–1.7): a slot now carries `size`, `SCRAP_PLATE`
  (0.288 of its radius, what they were), as an Aegis's ring's mount does. *(Ruling)* The distances between ships stand:
  its escorts' 30 off its flank, its arrival's 40 off a wreck, its turret's reach and its station off you.
- **Its hull** 110 to 130. *(Ruling)* The harness takes no account of a ship's size, so its kill time was measured in the
  sim (`tests/tools/killtime.mjs`: sector 8's toughness; pulse blasters at levels 3 and 5; none, two and three plates;
  four pilots). Bigger, it fell to 0.92 of what it was on average; at 125 it is 0.97, at 130 1.00. A rail
  driver's never moved. A scatter gun's, up close, is about half what it was (12.8 s to 7.7 bare, 24.9 to 14.5 with two
  plates): its whole spread now lands, and hull enough to undo that would make every other gun's fight half as long
  again. No band was touched; the tightest it flies in (an unaligned pilot in Hegemony space) stays at 99.5% of
  its kill-time ceiling.

### PR 5b: the Tether (§2, side-unique roles)

The Hegemony's own frigate, the second side-unique role. Plan: `docs/superpowers/plans/2026-11-29-sides-tether.md`.

- **Who flies it, and where.** `OWN_SIDE.tether` is the Hegemony; it rides the Aegis's spawn rule unchanged
  (`OWN_ROLES`, `waveSides`, `roleMix`, `planWaves`): from **sector 8**, a share of **0.015** of a Hegemony wave's mix,
  `WAVE_CAP` 1, `WAVE_WEIGHT` 2 (my ruling, as the Aegis's, so the two sides' own roles come alike). A Hegemony-held
  sector, a Hegemony attack on your front line and a border with the Hegemony bring it; nothing else does.
- **One hold, shared with your tractor clamp.** `abilities.js` `reelIn(held, holder, fwd, dt, reel)` reels a ship
  toward its hold point before a holder's nose (`CLAMP_GAP` beyond both hulls), about all the way in over `reel`.
  `holdClamped` now calls it, then carries the clamped ship at your velocity as before; a Tether calls it for what it
  holds, which keeps its own flight and fights the pull (my ruling: a held ship is not stunned, and flies on). The
  world's `stepTethers` runs right after `holdClamped`.
- **Its numbers (my ruling, tuned to the bands).** An armoured frigate of hull **70** and shield **20**, its two guns
  at its nose firing a bolt every 0.5 s (kinetic: the Hegemony's), max speed 65; 375 points. It was to be 110 and 30;
  unaligned in Hegemony space that took sector 12's kill time to 2.01× against the 2× band (1.993× without it), so it
  came down until it held (75 hull), and came down again to 70 once the Reaver's raids (#170) landed beside it and
  took that kill time to 2.0004×. Its arms (`tetherarm`) are armoured breakable parts of hull 40, no shield, 75 points each.
  Type colour amber, as the buzzsaw's: a ship that grabs you.
- **The tractor** (`tractor: { aim 1.2, reach 350, hold 5, reel 1.5, strain 1, rest 8, from 'tetherarm' }`). It is a
  quarry role: it closes on its quarry with its nose on their lead, slowing inside 120, firing within 400 once on aim.
  With both arms standing and a ship to take (`tractorMark`: its side quarry, else you; only a ship hostile to its side,
  and only you, a wingman or another enemy, never a decoy or the freighter) inside its reach, it cues (`tractorCue`)
  and aims for 1.2 s; it loses the aim if that ship leaves its reach or its sight, its quarry changes or it loses an
  arm. Then the world takes the hold (`tractor`) or the tractor misses (`tractorMiss`, with why). It rests 8 s after
  each hold or miss, and waits 2 s before its first.
- **Breaking free.** A held ship strains while it boosts: **1 s** of boost breaks it free (`'strain'`), as a leech's
  shake. A held wingman or rival boosts against it, as a ridden ship does. The hold also ends when the Tether is
  stunned, an arm falls (it then never aims again: it needs both), the held ship dies or is beyond its reach, the held
  ship can no longer be held (`'lost'`: you cloaked, out of phase, siege-locked or landing; an enemy hidden or one a
  clamp could not take; one rule, `holdBar`, for both the grab and the hold), or after 5 s (`tractorBreak`, with why).
  A Tether destroyed lets go as it dies (`'down'`, in `destroy`), so the event names it before it leaves the field. A
  stun while it aims loses the aim.
- **One ship, one hold (my ruling).** A Tether misses a ship your clamp holds or another Tether holds (`'held'`), and
  your clamp can't take a ship a Tether holds (`'fast'`, as a ship the world holds in place). It takes no enemy a clamp
  could not (`holdRefusal`: big, fenced, a part, anchored) nor a hidden one, and not you while cloaked or while a siege
  lock, a phase blink or a landing holds you.
- **No draws (my ruling).** Its first wait and its rest are fixed, so it draws nothing of its own; its guns' spread
  draws from the sim's stream as every enemy's does.
- **Its look.** `sidekits.js` `tetherFrame`: a broad armoured Hegemony spine (5.6–6.2 long, 1.5 wide) with its flank
  armour, twin cannons under a squared nose, a bronze shoulder at each front corner with a clamp arm mount reaching
  forward, stub wings, a terraced tower and twin engines. The arm's design (`claw`, `shipplan.js`): a boom from a
  bronze collar, a knuckle, and two jaws round a glowing tractor pad.
- **Encounters.** An entry in Ships after the Reaver (47 encounters), its arms a part ("Clamp arm"), found "Only in
  Hegemony raids, rarely" from sector 8 in every environment; no kit, so no elite variants. Its show stages it against
  the stand-in, which flies unaligned there if it flies for the Hegemony; it aims and holds in the show.
- **The HUD, the lines, the sound.** While it aims or holds it is a danger arrow. While it holds you, `TRACTOR LOCK ·
  BOOST TO BREAK FREE` shows under the reticle. Its aim draws a faint amber line to what it aims at, brightening as it
  charges; its hold, a beam (your clamp's amber) from each standing arm to what it holds. Its cue at you sounds the
  lock tone; its hold on you a hit, its letting go a lighter one.
- **Debug key Shift+U** spawns a Tether ahead: the Hegemony's whoever the raiders are, so an ally while you fly for
  the Hegemony (it never aims at you then, but reels in your foes).
- **The harness.** `THREAT.tether`: its guns as a gunboat's turret (a bolt a `fireInterval`), landing as bolts, but
  for the share of its tractor's cycle it holds you (the model's pilot boosts free in its 1 s strain: 1 of 10.2 s)
  landing as on a ship held still (`LANDS.contact`). Its bolts count among the bolts a refractor turns back and a
  barrier stops. Every band holds for both playable sides over the territory map, unchanged; at sector 12, maxed,
  the highest kill time is 1.999× (unaligned in Hegemony space; the band 2×) and the thinnest plain gunned floor
  0.909× (a Compact front line against the Hegemony; the band 0.9×).
- **Superseded:** its numbers, weight and share since "The Tether, tougher" below (110 hull, 30 shield, arms 50,
  `WAVE_WEIGHT` 4, share 0.018).

### The Tether, tougher (not rarer)

The owner, on the Tether's light build: "Make it tougher, not rarer." Plan:
`docs/superpowers/plans/2026-11-27-tether-tougher.md`. My rulings, as the builder:

- **Its numbers.** Hull **110**, shield **30** (was 70 and 20): the numbers its build first meant, 140 in all, past the
  Aegis's 100 (75 and 25) and the Hegemony's armoured frigate's 90 (60 and 30), short of the gunboat's 200 (140 and
  60). Its clamp arms **50** hull (was 40), as the Aegis's ring: cutting one stays the quick way out, but not a
  trivial one beside the tougher body. Its guns (a bolt every 0.5 s), its tractor and its 375 points are unchanged.
- **Its weight in a wave: 4** (was 2, as the Aegis's). Kill time is the waves' work alone, so only the weight could pay
  for the hull: the wave that brings a Tether brings two ships' worth fewer others, and its toughness takes their place.
  At 110 and 30 a weight of 3 still took unaligned Hegemony space's sector 12 to 2.003× of the 2× band; 4 holds it.
  None of its own other numbers (guns, hold, rest) moves kill time, so none was touched.
- **Its share: 0.018** (was 0.015), so it is no rarer. Measured: a Tether drawn when its wave has less room left than
  its weight becomes a dart pack (`planWave`), so weight 4 at the old share brought about 15% fewer a sector (0.260
  against 0.305 in Hegemony space over sectors 8 to 15, every environment, 400 seeds). At 0.018 it is 0.311, as often
  as the Compact's Aegis in its space (0.305, the old share and weight; the test samples 100 seeds, where it is 0.323
  against 0.313). "At most one a wave" stands. On a border with the Compact it is 0.221 a sector against 0.220 before
  (300 seeds), and the Aegis there 0.095 against 0.094; the review measured front lines and an elite twist's sectors
  alike, none rarer. The share's rise comes out of the heavier raiders' (`ownRoles`), so Hegemony waves hold a little
  under 1% fewer gunboats, frigates and the like: part of why kill time fell. *(Ruling: the owner's "not rarer" is how often it
  comes; the share is the means to that, so it rose rather than the Tether coming less.)* The Aegis test that counts
  Aegises on that border over 40 seeds now counts 120: at about one a ten sectors, the shifted draws left the first
  40 with none.
- **The bands, none touched.** At sector 12, maxed: unaligned in Hegemony space the kill time 1.990× (was 1.999×; the
  band 2×) and attrition 1.448× (1.453×; the band 1.5×); to sector 15 the deep kill time 2.187× (2.195×; the band 2.2×).
  The cost is the gunned floor where the Hegemony's waves are, since they bring fewer ships and so less fire: built
  on main before the sector mix (#180), a Compact front line (2 wingmen) went from 0.909× to 0.905× (the band 0.9×);
  rebased on it, the thinnest is the Compact with an ability in Hegemony space, 0.903× (was 0.907×; main's thinnest
  0.905×), and the kill time above is unchanged by the rebase. Every band holds for every pilot in every territory,
  with every fit and ability.
- **The hold, measured in the sim.** A pilot fighting a Tether in its reach (closing to 200 or standing at 300, firing,
  five seeds, three minutes each) who boosts as the hold lands is held its 1 s strain, and it takes a hold every cycle
  (about every 10 s): the harness's `THREAT.tether` (a hold a cycle, boosted free at once) is the sim's own, so it is
  unchanged. A pilot who reacts in 0.3 s is held 1.3 s (about 12% of the time against the model's 9.8%), in 0.5 s 1.5 s
  (about 14%); a human's reaction is not the sim's to measure, so the model keeps the instant boost (the lock tone sounds
  1.2 s before the hold, as the aim starts).

### The Reaver's follow-up: its escorts fight on their own, and it strips derelicts

The owner answered two of the Reaver's open questions: "Yes to fight on their own. So it comes in next to the freight
and when we come it turns for us or our allied ships", and of derelicts, "Yes it should strip." My rulings, as the
builder, are marked as such.

- **Escorts fight on their own** (`escort`, `onWatch`, `pickQuarry` in ai.js). An escort is a rogue dart with a job:
  it picks its quarry as any dart does (the nearest hostile ship of any side, you preferred at 0.6 of your distance,
  re-picked every 1.5 s), but only among the ships within `ESCORT_REACH` of the Reaver, and goes for it, firing,
  while it has one there; otherwise it flies its station on the Reaver's flank. So a far-off you never keeps it off
  a rival inside the reach. *(Ruling)* `ESCORT_REACH` = 450, measured from the Reaver: the stolen turret's reach
  (`REAVER_RANGE`), so the group turns on a ship as one. The turret already fired on its quarry within 450 wherever
  it flew, unprovoked, and still does. When the quarry leaves the reach (or you go unseen) they go back to station.
  A hit on the Reaver or a plate still breaks them off for good after whoever made it (`breakOff`, as before). The
  old rule that they held fire until hurt is gone, with nothing else needing it. An escort that engages flies the
  dart's own attack, whose break-off draws its side from the sim's stream as any dart's does: no new stream, but a
  run where escorts engage replays differently from before.
- **It arrives beside what it has come to strip** (`arriveBeside` in world.js). *(Ruling)* A Reaver spawned with no
  position (a raid's) moves, after spawning where any raider would, to 40 (`ARRIVE_GAP`) off the surface of the
  nearest strippable wreck, or sphere of a derelict, whose arrival point is 500 (`ARRIVE_NEAR`, its reach and 50) to
  900 (its strip range) from you: on your side of it, facing it, if that point is clear. It sets to work on it out
  of your reach, its escorts on its flanks, and turns on you when you come. With none, it stays where it spawned.
  It draws nothing, so no stream shifts.
- **Derelicts** (`derelictHulks` in world.js, `stripSpot` and `strippable` in ai.js). *(Ruling)* The sim keeps one
  record per field derelict (a wreck field holds 3–6), its plan's `seed`, its `spheres` (the very spheres in `hulks`,
  the scenery it collides with), `stripped`, `left` and a `side`. A Reaver goes for the nearest of wreck hulks and
  derelicts within 900, a derelict by its sphere nearest it, and strips it from that sphere as a wreck: 3 s within
  reach, `left` falling to half, then `stripped` (used up: no Reaver takes it again, nor can the creature expansion's
  waking), one plate, within the same cap of four. *(Ruling)* A derelict stays whole scenery: its spheres keep their
  size and stay in the obstacle grid, stripped or not; it shows it in the view instead (`render/wrecks.js`): once
  stripped it is redrawn bare, its greebles torn off and its panels at 0.55 of their shade.
- **The stolen turret after a derelict.** *(Ruling)* A derelict was a Compact or a Hegemony capital, drawn evenly from
  its own seed (`createRng(seed).fork('side').chance(0.5)`: Compact, else Hegemony); stripping it turns the turret
  to that side's kind, as a wreck of that side's would (energy for the Compact, kinetic for the Hegemony).
- **The harness, no retune.** *(Ruling)* The harness now gives a Reaver three plates in a wreck field (`platesIn`:
  it arrives beside a derelict there, out of your reach, with 3–6 to strip at 3 s each and 65 top speed between
  them: a guess under the cap of four) and two elsewhere. That took the deep band's tightest kill time (the
  unaligned pilot in Hegemony space, sector 15) from 2.1944× to 2.1946× of its 2.2× ceiling (on main with the Tether and capital raids; the clear band's tightest, 1.9990× to 1.9991× of 2×), so the Reaver's own
  numbers stand (110 hull, 10% plates); no band was touched. The escorts' modelling (darts firing throughout) was an
  overstatement while they held fire; now they fight whatever comes near, it is about right, and it is unchanged.
