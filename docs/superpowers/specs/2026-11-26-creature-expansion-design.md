# The creature expansion: the Bloom as a side

The creatures become a full side, the Bloom: an infestation, not a navy. Bloom space is chaotic, filled with creatures
and with fusions (ships the Bloom has taken and grown over). A new creature, the rider, takes ships over mid-fight. The
Bloom becomes playable, with its own abilities and gear, and gets a planet of its own.

Builds on `2026-11-26-sides-design.md` (the sides, the counter loop, standing, refits, territory, acid). Concept sheet:
https://claude.ai/artifact/9WuJUZVoxKV8zPxY8KQo4h

## Why

The owner finds the creatures under-developed. Today they are wildlife: seven types (leech, jelly, spore, mimic,
needlefin, veilwing, barbshell) and two bosses (Leviathan, Ovarch), each a single trick, each tied to a field, none
working with the others, with no side behind them. The sides design makes the Bloom a side and leaves its roster,
territory and playability to this project.

The owner's picture: **chaotic. An area filled with creatures and fusioned ships. Ships already controlled by the
Bloom; friendly ships can be temporarily controlled by a new creature, to stop fighting or to fight us.**

## Decisions (the owner's)

- **Character: chaos.** Bloom space is dense and disorderly, creatures and fusions together.
- **Fusions are an overgrowth on any ship (approach A).** Hand-made fusion types can come later (approach B, its own
  work).
- **A takeover creature** that takes friendly ships: first they stop fighting, then they fight you.
- **The seven existing creatures hunt any hostile ship, not only you** (§7), and are fully on a Bloom pilot's side.
- **A rider on your own ship fights you for the controls** (aim drifts, guns misfire) until you boost it off. It never
  takes your ship.
- **Playing the Bloom is a mix** of taking things and your own body: six abilities, three of each.
- **The alien world** as sketched below.

## Approaches considered

- **How fusions are built.** (A) A Bloom layer applied to any shared ship type; (B) a handful of hand-made fusion
  roles; (C) both. **Picked A now, B later:** every type of every side can be fused from day one, and a ship taken
  mid-fight or a wreck that wakes simply gains the layer. B is about one PR per type and could not cover takeovers.
- **A rider on the player.** (A) It can't latch onto you; (B) it fights you for the controls; (C) full loss of control.
  **Picked B:** a threat that never takes the stick away.
- **The Bloom pilot.** Swarm lord (abilities that take and summon), apex predator (abilities about your own body), or a
  mix. **Picked the mix.**

## What gets built

### 1. Fusions

- A **fusion** is a ship of a shared role with the Bloom layer:
  - **Side:** the Bloom.
  - **Look:** the host side's hull (Compact, Hegemony or rogue build) with flesh grown over part of it and glowing
    veins; the host is still recognisable. The Graft on the concept sheet is what a fused frigate looks like.
  - **Fire:** its role's guns, dealing acid.
  - **Toughness:** part of its hull becomes creature-class flesh (builder's share, total toughness unchanged), and it
    heals slowly while not being hit. It has no shield.
  - **Flight:** its role's behaviour, made erratic: jittered headings and timings from its own rng stream.
- Fusions are how the Bloom fields the raider roles. In Bloom territory, the raider part of a wave is fusions, of hosts
  drawn from the other sides.
- **Wrecks wake (my call).** In Bloom-held and border-with-Bloom sectors, a ship that dies there (not a creature, not a
  boss or its parts) leaves a wreck the Bloom can claim: growth creeps over it for a few seconds and it rises as a
  fusion at part of its hull, unless the wreck is destroyed first. Capped per sector so a fight always ends (builder's
  cap). A woken wreck scores when killed, at a reduced share, so it can't be farmed.
  - Every non-creature ship can wake, small ones too: the sim keeps a light claimable marker where a small ship died
    (its visual chunks stay visual); big ships use the wreck they already leave.
  - A fusion that dies can wake once; a woken ship never wakes again.
  - Your wingmen's and allies' wrecks wake against you. A wreck a Reaver strips is used up and cannot wake.
  - Only Bloom territory and its borders count: a sector that merely has creature intruders from its field does not.

### 2. The rider

- A new creature role. It flies at a ship of a side hostile to the Bloom and latches on.
- **On an NPC ship or a wingman:** stage one, the ship goes limp (stops steering at targets and firing) for a few
  seconds; stage two, it fights for the Bloom (its side changes). Killing the rider at either stage frees the ship at
  once. After a longer hold the takeover is permanent: the rider is consumed and the ship becomes a fusion.
- **On you:** it never takes your ship. While latched, your aim drifts and your guns misfire now and then, until a hard
  boost throws it off (as the leech) or it is shot off (your wing, your drone, a flare burns it as flares burn leeches).
- Riders take your wingmen, front-line allies, and rival NPC ships alike. They never target bosses, boss parts,
  structures, creatures or fusions.
- Scoring (my call): a taken wingman or ally you kill scores nothing. A taken rival scores as that rival would, at
  either stage. After a permanent takeover it is a fusion and scores as one. A rider scores as a creature.
- Its light colour is lime, the latching colour (`TYPE_COLORS`), and the HUD warns as it does for a leech.

### 3. The skimmer

- The Bloom's own fighter: a manta-shaped creature that arrives in shoals, fast and soft, spitting acid. It takes a
  quarry as darts do.

### 4. Chaos: Bloom space

- The Bloom holds territory on the route (the sides design's §3), from the sector the builder picks. A Bloom-held
  sector is a solo sector for a human pilot: more bodies than a human side's sector at the same threat (smaller, softer
  things in larger numbers), arriving in uneven clumps rather than the even waves a human side sends. Skimmers, the
  existing creatures, riders and fusions together.
- The existing creatures keep their field ties elsewhere, as today; in Bloom territory every creature type may appear
  whatever the field.
- Borders with the Bloom are where riders take rival ships and wrecks wake on both sides of the fight.
- The harness bands hold for Bloom sectors as for the others.

### 5. The Bloom, playable

- `'bloom'` joins the playable sides: the side-choice screen, standing and ranks, switching, as the other two.
- **Refit (from the sides design):** your six ships as fusions: the hull regenerates slowly, −10% shield, your weapons
  gain an acid edge on shields. Your ship wears the fusion look over its own hull.
- **Your class is creature** under your shield, so Hegemony kinetic fire hurts and Compact energy has no edge.
- **Allies:** your wingmen and front-line allies are fusions (your six ships, fused), and skimmers and NPC fusions are
  on your side. Enemy riders cannot take them.
- **The seven existing creatures** are on your side once §7 lands: they never attack a Bloom pilot. Until then (PRs
  4 to 6) they stay wild and attack you as they do today; §7 removes that.
- **Enemies:** the Compact, the Hegemony and rogues. Bosses fight only you whatever your side (the sides design's rule).
- **Abilities** (one equipped, a rank each, two at rank 1, as the other sides):
  1. **Rider:** launch one at an enemy ship; it fights for you for a while, then is released (never permanent, never
     on bosses).
  2. **Wake:** a nearby wreck rises as a fusion on your side for a while.
  3. **Shoal:** call a pack of skimmers for a while.
  4. **Regrow:** a burst of hull healing.
  5. **Acid spit:** a short-range gout that strips shields and burns hull.
  6. **Shed:** throw off your skin: clears riders, leeches and burning damage, and leaves a husk that draws fire as a
     decoy does.
- **Gear** (two items, as the other sides): an acid sprayer (acid primary) and a spore pod (secondary: a cloud that
  hangs and eats shields).

### 6. The alien world

- A new planet biome on the existing surface system (terrain, weather, overlays), found in Bloom territory:
  - living terrain in violet and deep green, glowing veins running through the ground;
  - spore weather drifting in the air;
  - towering growths where other biomes have rock spires;
  - half-swallowed wrecks and ruins as landmarks;
  - ground defences that are creatures: rooted spitters where flak guns would stand, hatching sacs where hives would.
- For a Bloom pilot the alien world is home ground; its defences are friendly, and the descent there is against a human
  side's landing force (builder shapes this against the existing descent, or leaves the alien world out of a Bloom
  pilot's routes if that cannot be made to work within one PR, and says so).

### 7. The existing creatures hunt every hostile ship

The owner's pick: built in this project, as its last two PRs.

- **One root change:** a creature's prey is the nearest ship of a side hostile to the Bloom (preferring you, as
  `QUARRY_YOU` does for raiders, when you are hostile), not always the player. This replaces the sides design's "every
  other role stays on you" for the seven creatures; bosses and the machines keep it.
- Each creature's effect then works on a ship that is not yours:
  - **Spore:** homes on its prey. **Mimic:** springs on any hostile ship that comes close. **Barbshell:** shoots its
    prey. **Jelly:** its pulse hurts every hostile ship in range.
  - **Leech:** latches onto a rival ship and drains its shield, reusing the rider's latch on NPC ships. **Needlefin:**
    the shoal rams its prey. **Veilwing:** stalks and rakes its prey's hull.
- So for a human pilot, creatures attack rival NPC ships as well as you (borders with the Bloom, creature fields in a
  rival's territory); for a Bloom pilot they are allies and never attack you or your wing.
- A rival killed by a creature pays you nothing, as any kill by another side.
- The harness bands hold for all three playable sides.

## Goals

- Bloom space feels like nowhere else: crowded, disorderly, and it steals ships.
- The rider creates moments: save your wingman, watch a rival's gunboat turn on its own side.
- Playing the Bloom is unlike playing a human side.

## Non-goals

- Hand-made fusion types (approach B, later). The Hive-ark capital ship (the capital-ships project). New creature
  bosses. Changing what the seven existing creatures do beyond whom they do it to (§7).

## Anti-goals

- Losing control of your own ship.
- Sectors that never end because wrecks keep waking.
- Takeovers or woken wrecks as a score or credit farm.
- A Bloom pilot's run with nothing alive to fight beside or against.

## Constraints

- Lands after sides PR 3 (territory): Bloom space comes first, so fusions and riders have somewhere to appear. Deterministic; every new draw on its own forked stream. House rules as the sides design.

## Suggested PR order

1. The skimmer and Bloom space (territory, the chaotic mix of skimmers and the existing creatures).
2. Fusions (the layer, the look, wrecks waking), filling the raider roles in Bloom space.
3. The rider (NPC ships, wingmen, you).
4. The Bloom playable: refit, allies, abilities.
5. Bloom gear.
6. The alien world.
7. Creatures hunt every hostile ship: spore, mimic, barbshell, jelly.
8. The same for leech, needlefin, veilwing.

Semver: minor each.

## Left to the builder

- Every number: fusion flesh share and regen, takeover timings, wake delay, hull share and cap, clump sizes, ability and
  gear stats, the drift and misfire strengths on you (felt, never unfair: the harness's player model must still hold).
- From which sector the Bloom holds territory, and its odds.
- The rider's and skimmer's flight details and looks, within the concept sheet's feel.

## Built: the alien world

§6 was built ahead of the PR order, before Bloom space exists. Numbers as above unless named here.

- *(My call, while building)* **Where it appears, for now.** Bloom territory does not exist yet, so the alien world
  draws at its own odds: from sector 3 (`ALIEN_FROM`, the first planet sector), a descent planet that is not a city
  turns alien one time in ten (`ALIEN_ODDS = 0.1`) from its own `fork('alien')` stream. **The Bloom space PR ties it to
  Bloom territory** and replaces these odds. The scenic planets and `WILDS` (the wild descent draw) never include it.
- *(My call, while building)* **Seeds.** The city odds were pinned at 1/6 (`CITY_ODDS`; it had been `1/BIOMES.length`,
  which a seventh biome would have changed). The only seeds that change are those whose descent planet now turns
  alien; that planet keeps its place and size, and the rest of the sector is unchanged. One pinned route card
  (seed 2494309000) went from desert to alien.
- *(My call, while building)* **The ground.** Rolling swells with folded ridges (no liquid, its mean ground at 64), in
  violet and deep green; the ground detail's crust generalised so the alien world's veins glow aqua everywhere,
  breathing slowly (`pulse 0.35`), where lava's glow only low and does not breathe (lava's look is unchanged).
- *(My call, while building)* **Weather:** spores, slow aqua motes that rise and sway. Weather here is only a look:
  the alien world has no hazard.
- *(My call, while building)* **Growths.** Formations are stalk groves (stalks 120–180 tall leaning out from a big
  one) and polyp beds; small props are blisters, fronds and tendrils.
- *(My call, while building)* **Landmark: the swallowed wreck.** The existing hulk wreck, with a mound over its bow
  and 4–6 tendrils arched over its hull and rooted in the ground. Its overlays are ruins (in half of them) or craters,
  the existing ones. Its ruins are overgrown: over about half their stone, in patches, the ground's green creeps
  over them (`OVERGROWN` in render/props.js).
- *(My call, while building)* **Ground creatures.** A rooted spitter (`spitter`) stands wherever a flak gun would and
  a hatching sac (`eggsac`; `sac` already names the ovarch's) wherever a hive would, with the flak gun's and the
  hive's numbers and points, class creature. Every alien site is a nest, and the alien world counts as having
  creatures, so sacs always stand. The other machine defences (batteries, radar, mortars, beam towers, point
  defence) and shield generators still stand as they would: only the two §6 names are replaced.
- *(Left out)* **The Bloom pilot's descent** (home ground, friendly defences, a human landing force) is not built:
  it waits for the playable Bloom.
- *(Not done)* **The browser check and the frame rate.** Neither the look in a browser nor the before/after frame
  rate on a surface at default quality could be measured: the Browser pane was hidden, so the page was throttled and
  drew no frames. The owner checks both on the bench build (see docs/backlog.md).
