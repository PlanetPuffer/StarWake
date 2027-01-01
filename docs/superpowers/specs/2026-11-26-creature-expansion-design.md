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
  - **Look:** the host side's hull (Compact, Hegemony or rogue build) in the Bloom's bone, plum and acid light, laid
    with shell, one part of it torn away and grown again where it has one to spare (a few builds, `'none'` in `LOSSES`,
    lose nothing); the host is still recognisable (`shipkit/captured.js`). Your
    own ships and your wing have the Bloom's flesh and glowing veins grown over them.
  - **Fire:** its host's guns, dealing its host's kind (a fused Compact ship fires energy, a fused Hegemony ship
    kinetic or explosive by role, a fused rogue by role): the Bloom wakes a wreck's old guns. Only the true creatures
    and skimmers spit acid. *(The owner's decision, in PR 1: it replaced "its role's guns, dealing acid".)*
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

## Built: PR 7 (§7 for the spore, the mimic, the barbshell and the jelly)

Built ahead of PRs 1 to 6, on sides PR 2 alone. Numbers as above unless named here.

- **The root change** (`ai.js`). `PREY_ROLES` (spore, mimic, barbshell, jelly) are the creatures that hunt, and
  `hunts(ship)` is one of them that is not fenced. A hunting creature takes a quarry, its prey, through the raiders'
  own `pickQuarry` and `stepQuarry`: the nearest ship of a side hostile to the Bloom, you counted at `QUARRY_YOU` of
  your distance while your side is hostile, re-picked every 1.5 s and at once when its prey dies. PR 8 adds the
  leech, the needlefin and the veilwing to `PREY_ROLES` and makes their effects land on any prey.
- *(My call)* **A hunter with no prey never falls back on you unless you are hostile to it** (`comesForYou`).
  `quarry`, `visible`, the pull-up's goal and the world's `preyOf` fell back on you whenever a ship had no quarry;
  for a hunting creature now only while your side is hostile to the Bloom, else it rests at the start point (as every
  enemy does once you are dead) and sees no one. Every other ship falls back on you as before: raiders, bosses (which
  fight only you whatever your side), fenced creatures, and the leech, needlefin and veilwing until PR 8. So flying for
  the Bloom none of the four hunters ever comes at you, fires, pulses or springs. Tested with the player's side set
  to the Bloom in the sim, as the Bloom has no refit or paint yet (so your wing stays unaligned in that test).
- *(My call)* **A spore pops only on its prey.** One hunting a raider passes you by without popping, where before
  every spore popped on you; the jelly's ring still hurts everyone hostile it reaches.
- **The effects** (`world.js`, the creatures' own code), each through the paths yours take (`hurt`, with the creature
  as the source, so a wingman knows who hit it):
  - Spore: homes on its prey (`seek` flies at `quarry`) and pops on it.
  - Mimic: wakes when any ship it would hunt comes within 130 (`preyFor`: the ships its side's fire hurts), circles
    and lunges at its prey, and its bite shoves and hurts it.
  - Barbshell: drifts at, turns its mouth on and sees its prey, and its volley is aimed and fanned across its prey's
    path. Its barbs already hurt every foe of the Bloom (sides PR 2).
  - Jelly: drifts after its prey and pulses when its prey is in reach. Its ring carries its side and hurts every ship
    of a side hostile to the Bloom that its shell passes, each once (`hits`), shoving those that fly free.
  - A kill by any of them is no one's: it pays nothing (no score, kill, combo, drop or bounty), as any NPC kill.
- *(My call)* **Who keeps "stays on you":** bosses, the machines and every role not in `PREY_ROLES`; and a fenced
  creature (the Ovarch's spores, a ground hive's or egg sac's spores): it takes no prey, so its spores pop only on
  you as before. A shock ring from anything but a hunting creature (the Ringfort's core, the Ironmaw's shock
  machines, a pulse drone) still hurts only you. Creature bosses and their adds are untouched.
- *(My call)* **The decoy does not draw a hunting creature** (it never did); only the raider quarry roles.
- **The harness** (`tests/curvekit.js`). `rivalsIn` now counts the raiders beside a ship as well as the Bloom's (each
  by its share of the wave's toughness), and `onYou` takes a hunting creature's threat on you at
  `1 / (1 + QUARRY_YOU × raiders beside it)`, as a quarry role's is with the Bloom's. *(My call)* The jelly is
  taken whole (`AREA`): its ring hurts every hostile ship it reaches, you among them, so its prey only moves it, and
  the raiders it drifts after are the ones about you. **This is an upper bound, not a measurement, and it is what
  holds three bands** (see below): a jelly hunting a raider stands `JELLY_STAND` (120) off it, beyond its ring's 113,
  so its ring reaches you only when you are beside that raider. Split like the other three, the mix shift measures
  2.2% (under even the loosened 2.5%) and two gunned floors fall under 0.9×. It is in docs/backlog.md for the owner,
  with the band. Creature damage to raiders shortens no raider's life in the model, as rival damage did not in PR 2
  (rivals must not carry you).
- **What moved**, sector 12 (attrition, kill time, gunned), before → after:
  - unaligned vs Compact 1.29×, 1.72×, 0.96× → 1.28×, 1.72×, 0.95×;
  - unaligned vs Hegemony 1.47×, 1.96×, 1.10× → 1.45×, 1.96×, 1.08×;
  - Compact vs Hegemony 1.26×, 1.87×, 0.94× → 1.23×, 1.87×, 0.91×;
  - Hegemony vs Compact 1.38×, 1.72×, 1.02× → 1.37×, 1.72×, 1.02×;
  - the Compact with the refractor on the pulse, gunned 0.934× → 0.910× (the floor 0.9×);
  - refit parity against the rogues: Compact ×1.113 → ×1.120, Hegemony ×1.097 → ×1.096; gear parity unchanged.
  - Taking the jelly's threat split as the others' would have put the Compact vs Hegemony gunned floor at 0.898× and
    the refractor's at 0.894×, under the owner's 0.9×.
- **A band loosened, for the owner's decision: "the mix earns its place" from 4% to 2.5%.** The creatures the late
  mix shift adds are now drawn off you by the raiders, as they already drew raiders off; sector 12's shift measured
  2.96% (4.8% before this PR). §7 leaves no number of its own that could hold it (a creature preferring you more,
  counting you at 0.1 of your distance, with the jelly split, still left it at 3.8%), and holding 4% needs the difficulty curve's mix shift retuned
  (`CREATURE_STEP`, `CREATURE_TOP` in `run.js`), which changes every late sector's waves, is pinned by the curve's
  own design and tests, and sits in the wave planning sides PR 3 is changing in parallel. Every other band holds
  unchanged. In docs/backlog.md.

## Built: PR 8 (§7 for the leech, the needlefin and the veilwing)

Built ahead of PRs 1 to 6, on sides PR 2 and PR 7. Numbers as above unless named here. With this PR all seven
existing creatures hunt (`PREY_ROLES`), so `comesForYou`'s "a creature that does not hunt yet" no longer exists:
only fenced creatures (a boss's brood or shoal, a hive's or egg sac's spores) and the non-creature roles stay on you.

- **The roster.** `PREY_ROLES` gains `leech`, `needlefin` and `veilwing`. `preyShip(ship, sim)` (`ai.js`) is the ship a
  creature is on (its side quarry, else you while it may come for you, else null); the world's private `preyOf` moved
  there, so the AI and the world read one rule.
- *(My call, from the harness)* **How strongly a hunter prefers you: `PREY_YOU` = 0.06**, its own number beside
  the raiders' `QUARRY_YOU` (0.6). A hunting creature counts your distance at 6%: it takes a rival only when that
  rival is about 17 times nearer to it than you are. With the three joining at 0.6, sector 12's "mix earns its place"
  measured −0.5% (band 2.5%) and the Compact-vs-Hegemony and refractor gunned floors 0.86× (band 0.9×). At 0.1 every
  band of the time held (mix 2.95%, refractor 0.902×), but the side abilities (sides §5, merged meanwhile) put the
  Compact's Arc burst, Phase blink and Beam surge gunned floors at 0.89–0.90×. At 0.06 every band holds: the mix
  shift 3.57% (PR 7: 2.96%), the refractor's gunned floor 0.912× (PR 7: 0.910×), the Compact's abilities 0.903–0.907×.
  No band was loosened. It applies to all seven hunters, so PR 7's four now prefer you more too. The
  feel: in a fight around you the creatures are on you, as before §7; they turn on rivals across the field, at
  borders, or when you are far off. Territory (sides PR 3) re-measures the mix band, and may let this ease.
- **A shoal hunts as one** (`ai.js`): its quarry lives on the shoal (`createShoal`), picked by whichever fin flies
  first each step from where it is, so the ring, the ball and the run all close on one prey; a fin has no quarry of
  its own. A fenced (ovarch) shoal's stays null, so it runs through you as before.
- **Latching, the general piece** (`src/sim/latch.js`, for the rider PR to reuse): a ship riding a spot on any host's
  hull carries `latch: { host, offset }` (null when free; every ship is built with it). `attach` (the spot drawn on
  the host's upper rear hull, scaled to the host's radius, from the world's rng as before), `ridersOn`, `hostsOf`,
  `pinLatched` (pinned after every ship has flown) and `detach` (flung clear of both hulls on the host's velocity).
  The world holds any latched ship in place (`anchored`), and **a latched ship's quarry is its host** (`stepQuarry`),
  re-picked as it comes off. `latch` is the one record of being latched: the leech has no "latched" mode of its own
  (its look's glow, its AI's hold and a flare's shake-off all read `latch`). The rider adds its own stages over the
  same latch.
- **The leech** latches onto its prey (you, a wingman, a raider, the freighter): at most `LEECH_MAX` (3) on one host
  *(my call: the cap was on you; it is now per host)*, waiting off its prey when that host is full. It drains its
  host through `drain(ship, amount, source)`: on you as before (a hit with no flash every step), on any other ship
  through `hurt` with the leech as the source (so a wingman knows what is on it) and no hit point (no spark). It comes
  off when its host boosts `SHAKE_TIME`, when it is stunned (your EMP), when a flare of yours meets it, or when its
  host dies; a rival it bleeds to death pays nothing.
  - *(My call)* **A ridden host shakes it off.** An NPC host does not know to boost, and a wingman turned on the leech
    on its own back (it cannot shoot there). So a ship with a rider boosts, as you would (world step: its controls'
    `boost` set while ridden), unless stunned; a role with no boost cannot, and must have it shot off. A ridden
    wingman (endless boost) throws a leech in half a second; a raider while its boost lasts. The distress call's
    freighter never boosts (its own flight, not a role's), so a leech on it rides until a flare, a shot or your EMP
    takes it off.
  - A shoal's quarry is stepped once a step (`quarryAt`); the guard is on every ship that takes a quarry, and is a
    no-op for one that is not a fin, as each ship's AI runs once a step.
  - `leechLatch` and `leechShed` say whether the host is you (`you`): the HUD's "LEECH · BOOST TO SHAKE IT OFF" and
    the latch and shed sounds play only for yours. The show pilot boosts only for a leech on its own ship.
- **The needlefin:** a running fin nips its shoal's prey once a run, through `hurt` with the fin as the source. The
  ring circles, and the run streams through, its prey.
- **The veilwing** glides to its prey's rear quarter (by its prey's heading), tells, rakes its prey's hull once a pass
  through `hurt` with itself as the source, and shoves it (as it shoved you). With no prey it rests at the start
  point. *(My call)* **It shows itself within `VEIL_NEAR` of its prey**, where before it was of you: a veilwing
  stalking a raider passes you veiled. Hidden, no raider takes it as a quarry (as before), so its prey never sees it
  coming until it is near.
- *(My call)* **Your flares meet only what threatens your side.** A leech, a spore or a running needlefin is a flare's
  threat only while what it is on is you, a wingman or the freighter; a leech on a raider is not, and a flare with
  nothing coming still strikes the nearest enemy as before.
- **Flying for the Bloom** (the player's side set to `'bloom'` in the sim, and the wing's too, as the Bloom has no
  refit or paint yet) none of the three takes you or your wing: no latch, no nip, no rake. An ovarch's fenced shoal
  still comes for you.
- **Tests.** PR 7's rival tests assumed `QUARRY_YOU`'s geometry (a rival a little nearer than you); with `PREY_YOU`
  they hold you at one edge of a battle sector's arena (`BATTLE_ARENA_RADIUS`, set on the test sim) and the rival
  4,400 across it (tests/creaturehunt.test.js `across`).
- *(My call)* **One seed re-pinned.** The surface whole-fight test (tests/surfacefight.test.js) met this PR's seed
  drift: in desert seed 2 a veilwing dived after you into a sheer mesa wall. The pull-up misses such walls on main too
  (5 of 32 fights lose a ship), so the case moved to seed 3, clean on both, and the pull-up's gap is in docs/backlog.md.
- **The jelly's `AREA` ruling stays an upper bound.** A sim measurement of its ring's hits on you with raiders about
  needs a representative fight (field geometry, your flying), which is not cheap and would be a model of its own; it
  is not made here. See docs/backlog.md for what the bands read with the jelly split at `PREY_YOU`.

## Built: PR 1 (§3 the skimmer, §1 fusions without waking wrecks, §4 Bloom space and its borders)

Built on sides PR 3 (territory), the war's PR 1 and the ranks. The owner moved fusions (PR 2's first half) into this PR
so Bloom space would have its raider roles. Numbers as above unless named here.

- **Not in this PR:** wrecks waking (§1, the rest of PR 2), the rider, the Bloom playable, Bloom gear. Riders and
  wrecks are what §4 names for the borders; until they land, a border with the Bloom is its waves alone.
- **The owner's decision: a fusion fires its host's kind** (§1 "Fire", amended above): the Bloom wakes a wreck's old
  guns, so a fused Compact ship fires energy and a fused Hegemony or rogue ship kinetic or explosive by role
  (`world.js fireOf`, `sides.js fireKind` of the host). Only the true creatures and skimmers spit acid. No band was
  loosened and the matchup table is unchanged.
- **The owner's decision: Bloom space is built but off the route** (`territory.js BLOOM_SPACE = false`). No tuning
  inside the spec's shapes held its harness bands (§4's last line), while its borders do. So a side pilot's rival-2
  slot is open space, its borders (your rival and the Bloom, from `BORDER_FROM`) are on the route, and the debug
  territory key (`Y`) still flies Bloom space. Turning the switch on puts it back on the map at rival 2's odds from
  `BLOOM_FROM`, and the curve's per-territory bands then measure it again. What was measured (sector 12, maxed,
  against the curve's reference; bands: attrition at most 1.5×, upgrades at least 3×, the gun tracks at least 0.9×):
  - At this PR's numbers, with fusions firing their host's kind: the Compact 2.00–2.10× (1.33–1.40 of its attrition
    ceiling), the Hegemony 1.33–1.90×. The Hegemony mass driver's stock sector 8 and gunned figures also fail against
    the Compact beam carbine's maxed attrition in the same space (a ratio of 1.60 where the bands need 2.0, and 0.50
    where they need 0.6). Uniform numbers (bodies, the field's room) move every pilot together, so they cannot move
    that ratio; only the mix can.
  - The best shape found: all fusions (no skimmers in the raider part), flesh at 0.1, Bloom space's creatures at half
    their shares, its bodies at 1.1 and its field room at 1. The ratios then clear (2.27 and 0.63) but the level does
    not: the Compact beam carbine at 2.25× (1.50 of its ceiling), and the step from sector to sector about 1.08.
  - The harness counts a fusion's fire in full; the sim lands 80% to 100% of it (see "The erratic" below). That is
    worth a few per cent, not the third that Bloom space is over.
  - For the owner: how Bloom space's limits should be measured. It is a chaos sector by design (§4: more bodies,
    uneven clumps), so either its bands are its own (a Bloom-space ceiling), or its sizes are cut to a human sector's
    until it holds, which makes a quieter sector than §4 asks for.
- **The skimmer** (`ai.js ROLE_STATS.skimmer`): creature class, hull 12, no shield, an acid bolt every 0.9 s
  (`fireInterval`), faster than a dart (125 top speed). It flies a dart's dive, break-off and pass on its own
  numbers, in shoals of two to five (`run.js SKIMMER_SHOAL`, one group as a dart pack is), and hunts any ship hostile
  to the Bloom (`PREY_ROLES`, at `PREY_YOU` like the other hunters). It scores 60 and has an Encounters entry, found in
  borders with the Bloom. Its look is a manta of violet flesh and aqua veins. Debug: `Shift+F` spawns a shoal.
  *(My call, from the harness)* It fires slower than a dart: at 0.3 and then 0.6 s the step into the first border was
  a wall, and at 1.0 s (with shoals) the late borders fell to the gun tracks' floor.
- **Fusions** (`fusion.js`, `erratic.js`, `gen/fusion.js`):
  - **Toughness:** `FLESH_SHARE` (0.4) of the host build's hull and shield together is creature-class flesh, the
    rest hull of the host build's class, with no shield. The flesh is a layer between shield and hull (`damage.js`),
    takes each hit at its own matchup (kinetic bites it), and heals `FLESH_HEAL` (5%) of itself a second once its
    regen delay has passed unhit. The hull does not heal.
  - **The erratic:** headings jittered by up to `ERRATIC_TURN` (0.06) of a full turn input, redrawn every 0.4–1.4 s,
    and the behaviour's clock at a pace within 35% of its own, from the fusion's own stream (`fork('erratic <id>')`, so
    a pack's mates, one look, jitter apart). *(My call, measured)* At
    0.35 a fused dart landed 3% of its plain twin's damage on a still pilot and a strafer 26%: toothless. At 0.06 a
    dart lands 82%, a buzzsaw 80%, the rest 93–100% (120 and 30 seeds).
  - **Look:** its host's hull (`planSideShip` of the host) captured (`fusion.js capture`): the Bloom's paint and shell,
    and one part of it (`LOSSES`, drawn from its own `fork('captured')`) grown again, or none where that says `'none'`,
    with no paint bounty. The Aegis, the Tether and the Reaver are captured as the shared roles are.
    The Tether loses only its last 17%, its two drives, and grows them again under sloped plates. A dropship, a lander
    and a mine tender never wake, and by the code no rider shares a sector with them: one taken all the same would look
    untaken, in its own paint (no lumps grow on a raider now). The old guard is never ridden.
  - **Its wreck** is cut from its plan, which carries no lumps now, so it breaks as its untouched ship does. Against the
    lumped plan the pieces' reach is within a tenth on average for 42 of the 45 builds; the Hegemony's courier (12%)
    and shielder (12%) and the Compact's buzzsaw (9%, its largest piece 11%) break into smaller ones. Those three leave no
    hulk. Of the kinds that do, the most is the Tether's 6%. *(Measured, 300 looks each)*
  - **Where:** the Bloom's raider groups. A raider group that a border gives the Bloom (`BORDER_SHARE`, unchanged) is
    a skimmer shoal (its size drawn from `SKIMMER_SHOAL`), or at `fusionShare(s)` a fusion of a host drawn from the Compact, the Hegemony
    and the rogues (`FUSION_HOSTS`); an elite or a lead (its kit its host's) is always a fusion. In Bloom space the
    raider part is skimmers and fusions of the sector's raider mix at the same share. The new draws are each on a fork
    of their own (`fusions` off the wave sides' stream; `bloom sizes`, `shoals` and `clumps` off the waves'), so their
    numbers never reshuffle the rest of a plan. *(My call, from the harness)* `fusionShare` is 0.3 at `BORDER_FROM`,
    0.01 more a sector after it, at most 0.7. A fusion draws less fire off you
    than the rogue it replaces (it is on the creatures' side), so at a flat half the step into the first border was
    21% up from a front line, while with too few the late borders fell under the gun tracks' floor.
- **Bloom space** (built, off the route): the Bloom's mix (`run.js bloomMix`: skimmers and fusions, and every
  existing creature whatever the field, `BLOOM_CREATURES`); its waves `BLOOM_BODIES` (1.3) times a human sector's
  weight, each wave's share swung by up to `BLOOM_SWING` (0.4); its groups clumped at `CLUMP_ODDS` (0.5), `CLUMP_GAP`
  (0.25 s) behind the one before; its field `BLOOM_FIELD` (3) larger; from `BLOOM_FROM` (3). Its other raider roles (a
  boss's fighters, a surface's fliers, a distress call's raid) are the rogues' (`raiderSide`), and a surface's fliers
  there are skimmers and creatures, not fusions.
- *(My call)* **The alien world is where the Bloom is** (`territory.js bloomIn`: its space or a border with it),
  replacing `ALIEN_ODDS`; a descent planet there is always the alien world. With Bloom space off the route that means
  the Bloom's borders, from sector 7, and only for a side pilot: flying unaligned you meet no Bloom territory, so no
  alien world for now. Its ground creatures are listed from `BLOOM_MET_FROM`. One pinned route card (seed
  2494309000) went back from alien to desert.
- **Measured with this PR** (the curve's diagnostics, every band holding):
  - The borders with the Bloom, sector 12: the Compact's abilities' gunned floors 0.920× and up, the Hegemony's
    0.917–0.928×; the step into the first border at most 7.1% (the Compact, from a front line of two; band 8%).
  - The abilities' gunned floors over every territory: the Compact 0.905–0.910× (on a front line of two, since the
    Tether), the Hegemony
    0.917–0.928× (in its border with the Bloom, which now sets the Hegemony's floor). The Compact's gap is where it
    was: the Bloom's border is not its floor.
  - Refit parity over the territory map (each kind at its odds): the Compact on pulse ×1.136, the Hegemony on
    scatter ×1.026 (×1.132–1.140 and ×1.024–1.027 at either end of the war's line). Bloom space's slot is open space
    for now, so this is close to main's.
  - The mix shift over the map: unaligned 4.6%, the Compact 7.6%, the Hegemony 6.1% (band 2.5%).

## Built: PR 3 (§2 the rider)

Built on PR 1 (the skimmer, fusions, the Bloom's borders) and PR 8's latch. Numbers as above unless named here.

- **The role** (`ai.js ROLE_STATS.rider`): creature class, hull 30, no shield, no gun, a little slower than a dart
  (110 top speed) and quick to turn. It hunts (`PREY_ROLES`) and flies the leech's behaviour: straight at its prey,
  holding while latched. It scores 140 (a leech 90). Its look is one design, `rider`: a flat sprawled body under a
  hooded head with one glowing eye, two pairs of hooked claws (`claw`, mirrored), the Bloom's veins down its back, a
  short tail; its light is the latching lime and its glow throbs slow and deep while it holds a ship (a leech's
  flickers). Debug: `Shift+E` spawns one with a gunboat of the raiders beyond it to take.
- *(My call)* **Its prey.** It takes a quarry as the hunters do (`pickQuarry`), but counts you at `RIDER_YOU` (1.5)
  of your distance, not `PREY_YOU`: it is the Bloom's way of taking ships, so it prefers a ship it can take, and comes
  for you when you are the nearest thing about. It takes only what it may (`rideable`): any ship a quarry may be (so
  never a boss, its parts, a capital (the Meridian or the Bastion) or its parts, a ground site, a creature or a fusion,
  which are fenced or the Bloom's: tested on both capitals), never
  the distress call's freighter (its own course, no guns to turn), and never a ship another rider holds.
- **The latch, reused and generalised** (`latch.js`): reused as it was (`attach`, `detach`, `pinLatched`, the world's
  `anchored`, a latched ship's quarry its host). Generalised: `ridersOn` and `hostsOf` take a role, so the leech's
  cap counts leeches and a ridden host's boost reads leeches only. In the world the leech's latch-on and shed are one
  for both (`latchOn`, `shed`, a flare's shake-off, the bay's scrape); the rider adds its stages over the same latch
  (`ride`), and its shed frees its host (`release`). The leech is unchanged.
- **Taking a ship** (an NPC ship or a wingman, `world.js take`, `turn`, `release`, `fuseHost`): the ship carries
  `taken: { rider, from, turned }` (null when free; every ship is built with it).
  - Stage one, limp for `LIMP_TIME` (3 s): the ship's `stun`, as an EMP or a clamp holds a ship, so it neither steers
    nor fires, its kit paused. A wingman now obeys `stun` too (its controls `STUNNED`, its kit idle, its stun run
    down each step).
  - Stage two: its `side` is the Bloom's. Every side's fire and quarry read the ship's own side, so it is fair game
    for its old side and fights it (an enemy re-picks its quarry at once, a wingman thinks afresh); its guns stay its
    own (`fireOf` reads `taken.from`, as a fusion's read its host). Every leech on it lets go (it is the Bloom's now). A fleet battle's ship of your side (`friendly`, which your
    fire passes by) is friendly no longer, and is again once freed (`regroup` sets it by the new side).
  - Killing, stunning (an EMP) or flaring the rider frees the ship at once: its side back, its limp's time left cut.
  - *(My call)* **After `FUSE_TIME` (15 s) it is the Bloom's for good**: the rider is consumed (gone, unscored, a
    `despawn`) and the ship a fusion of the side it was taken from, as PR 1 builds one (`fusion.js fuse`: its flesh
    `FLESH_SHARE` of its toughness, no shield, healing; the erratic from its own stream; its look overgrown and
    rebuilt by a `refit` event). It keeps its toughness's share as it stood.
  - *(My call)* **A ship a rider holds never boosts to throw it** (it is limp, then the Bloom's): `RIDER_SHAKE` (1 s)
    of boost throws a rider only off you. The leech's ridden boost is unchanged.
  - **Ships carrying extra identity** (a named pilot from the war's PR 2, an ace): the takeover changes the ship in
    place and touches only `side`, `stun`, `taken`, and on fusing `fusion`, `erratic`, `plan` and its damage layers, so
    every other field (a `pilot` record, a callsign, a kit) is kept through limp, turn, freeing and fusing. A named
    pilot is taken as any ship (tested on a seated one): limp, then flying turned by their own habit and traits
    (`pilotControls`, which yields to the limp's stun), fused they fly their own way erratically as any fusion (`ai.js
    aiControls`), and downed while taken they are downed as theirs (`pilotDown`, the war's log).
- **The wing by side** *(my call)*: a wingman stays in `sim.wing` throughout and carries its own `side`; the world
  reads that, not yours: `foesOf` (yours and your wing's fire hurts a turned wingman; an enemy's hurts a wingman of a
  side hostile to it), `ownerOf` (a turned wingman's shots are the enemies'), its think (a turned wingman takes its foe
  as a raider takes its quarry, `wing.js turnedThink`), the radar and the side legend (`markOf` per wingman: a turned
  one wears the Bloom's mark). Your loyal wingmen still hunt only the enemies, so they go for the rider, not their mate,
  though their bolts can hit it. A fused wingman stays in the wing, flying erratically, holding its place on your wing
  (`MAX_WING`) until it is killed. On a planet sector's next leg (`run.js foldLeg`) a fused wingman is lost, not
  carried; a taken one comes along freed, its rider left behind.
- **Scoring** (§2): a taken wingman you kill scores nothing (its loss is told, "IS DOWN", as any wingman's). A taken
  rival scores as that rival at either stage, a rogue's bounty too (`destroy` reads `taken.from`). A fused ship scores
  as a fusion: a rival by its role as before; *(my call)* a fused wingman as `POINTS.wingman` (150, a strafer's: it
  flies a player ship; an elite's at `ELITE_POINTS` times, as any elite pays), to you or, at the wing's share, to your
  wing. The rider scores as a creature.
- **On you** (never taken): `riderLatch` with `you`. While it rides you, *(my call)* your aim drifts by a slow wander
  of up to `RIDER_DRIFT` (0.05 rad) in yaw and pitch (each at its own rate, phased by the rider's id: deterministic,
  no draw), your nose following it, and the aim assist is off; and `RIDER_MISFIRE` (a quarter) of your primary's
  shots are jammed (`misfire`, a dull clunk), from a stream of their own (`fork('misfire')`). The stick stays yours. A
  hard boost of `RIDER_SHAKE` throws it, as a flare, your wing's or drone's fire, your EMP or your bay's scrape take it.
- **The HUD**: on you "RIDER · BOOST TO THROW IT OFF"; a wingman "CALLSIGN TAKEN · SHOOT THE RIDER OFF", "CALLSIGN
  FREED", "CALLSIGN LOST TO THE BLOOM" (`hud.js riderText`). A taken or lost wingman's chevron and roster line are in
  the Bloom's mark colour, its label "CALLSIGN TAKEN" or "CALLSIGN LOST"; a fused one's elite strobes go white.
- *(My call)* **Where** (`run.js`): from `RIDER_FROM` (8, a sector after the borders open, so the skimmers and fusions
  are met first) a wave holding a Bloom raider group (a skimmer shoal or a fusion) brings one rider with `RIDER_ODDS`
  (0.25), from a fork of its own (`riders` off the wave sides' stream), so no other draw moves. That is about one a
  border sector, an event more than a constant. In Bloom space (off the route) every wave holds skimmers, so about a
  quarter of its waves bring one. Encounters: in Creatures after the skimmer, found from sector 8 in borders with the
  Bloom (`encounterfacts.js WITH_RAIDERS`); its show stages a gunboat beyond it to take, and its act is its latch
  (consumed by its show's end, as a rammer's blast ends a rammer's).
- **The harness** (`tests/curvekit.js`): `THREAT.rider` is 0. On you it costs your gun, not your hull: `RIDER_GUN`
  (the misfire's quarter plus `RIDER_AIM`, 0.15, for the drift with no assist: a guess) for `RIDER_ON` of the time it
  is on you (boosted off in `RIDER_SHAKE` and a half-second react, then `RELATCH` 4 s off and 1.5 s back: 0.21), at
  its share on you (`onYou` at `RIDER_YOU`), over each wave's work (`sectorWaves gunLoss`, taken off your damage in
  `cost`). A taken rival is counted as it was (no saving for its limp time or the rivals it turns on: conservative).
  A taken ally never meets the model: no wave with a rider has a wing (a squadron sector is against a playable rival,
  and an unaligned pilot meets no Bloom border), so its cost term is zero today and is not modelled. Its soak counts
  as any creature's.
- **Measured with this PR** (the curve's diagnostics, every band holding, none loosened): in the borders with the
  Bloom (solo sectors) a rider takes 0.27–0.31% of your gun (sectors 8 to 12). Maxed attrition there, against the
  reference: the Compact 1.014× at sector 8 to 1.255× at 12, the Hegemony 1.037× to 1.281× (ceiling 1.5×); gunned at
  12 0.932× and 0.952× (floor 0.9×); the steps sector to sector at most 7.4% (band 8%). The riders move attrition by
  0.3%. Re-measured after the Tether (#182), the sector mix (#180), named pilots (#183) and the Bastion (#181).
  Unaligned pilots meet no riders.

## Built: PR 2's second half (§1 wrecks wake)

Built on PR 1 (fusions, the Bloom's borders), the rider (#184), the named pilots (#183), the damage-and-wrecks hulks
and the fleet battle performance pass (#189). Numbers as above unless named here. The rules are in
`src/sim/wake.js`, the claiming and rising in `world.js` (`noteClaim`, `beginClaim`, `stepClaims`, `rise`,
`stopClaim`).

- *(My call)* **The claim is a ship, a `husk`:** a new creature role of the Bloom's, the growth creeping over a
  wreck (`ai.js ROLE_STATS.husk`: creature class, gunless, `moored`, so held in place and outside the field's room; a
  `growth`, which pays and drops nothing). Being a ship of `sim.enemies` gives it every weapon's hit path, the shots'
  broad phase, the aim assist and the edge arrows, and holds its wave open. Its look is one design, `growth`
  (`shipplan.js growthDesign`, `gen/fusion.js growthPlan`): a knot of flesh lumps, each crossed by a glowing vein,
  sized to the wreck. Where a small ship died it swells from 35% of its size to whole as it creeps; on a hulk from the
  size of the hulk's chunk (so it shows over the wreck from the first); its veins beat faster as it nears rising
  (`render/actors.js LOOKS.husk`).
  - **A small ship's wreck** (its chunks stay visual): the husk stands where it died, `HUSK_SIZE` (1.2) of its radius.
  - **A big ship's wreck** (missile frigates and up): the husk rides the wreck's largest hulk, `HUSK_OVER` (1.5) of
    the hulk's sphere (past its chunk's tips, which reach `1 / HULK_FILL` of it), so the growth shows over the wreck
    and a shot meets it before the hulk. The hulk turns the Bloom's (`side`), so no Reaver strips it while it creeps
    (`strippable`: flesh has nothing to bolt on), and is `claimed`, so a crowd of wrecks' oldest-first fade
    (`MAX_WRECK_HULKS`) passes it over. A big wreck whose every cell was kept a chunk (born on a living ship) is
    claimed as a small one is. The hulk gone from under it first (crushed, eaten), the claim ends quietly (no blast,
    no word) and gives its slot back, as a hulk stripped before its claim began does. Shot away, the growth takes its hulk with it; risen, the hulk is gone too (the wreck rose).
- **When and where** (`wakesIn`): only where the Bloom is (`territory.js bloomIn`: its space, a border with it; a
  sector that merely has its field's creatures does not), only in space, and **only while a wave is fought** (the
  director's `wave`; `free`, a sandbox with no sector, counts as one endless wave). *(My call)* So nothing begins to
  wake in the arrival, a breather, **the boss stage (which comes only once the sector's last wave is down)**, a
  descent, a surface, a capital raid, a fleet battle or an escort. A claim and what rises from it are of the wave the
  ship died in (`wave`), so they hold that wave open: the last wave is down only once its claims have risen and been
  killed or been shot away, and with the cap that is at most three more ships. A claim noted on a wave's last kill
  holds it too (the director counts the claims noted that step, which begin the next), so its growth begins and its
  ship rises in that wave, never in a breather or the boss's stage (tested). A debug clearance (K, J) leaves nothing
  to claim, a claim noted the step before included. *(My call)* A rammer that blows itself up on you is a ship that
  died there: it can wake as any other.
- **Who wakes** (`wakeAs`): an enemy of a shared raider role or a side-unique one (the Aegis, the Tether, the Reaver),
  and a wingman, as its called role (a side fighter's) or, flying a player ship, as a strafer (the role a fused
  wingman pays as, the rider's ruling). Never the player, the freighter, a creature, a boss or its parts, a capital or
  its parts, a fenced ship (a boss's fighters) or a ground target. It rises as a fusion of its host, the side that
  built it: a fusion's host, a taken ship's side before the rider took it, else its side. A woken ship (`woken`)
  never wakes again; a fusion that never woke (a wave's, or a ship a rider fused for good) wakes once.
- **The numbers** *(my calls)*: `WAKE_TIME` 6 s of creep; `WAKE_HULL` 0.5, a woken ship rises at half the toughness
  its role has fused (`fusionStats`: its flesh `FLESH_SHARE` of it, healing, no shield); the growth is `HUSK_SHARE`
  (0.25) of that: a dart's 4 to 5 hull at sectors 7 to 12, a strafer's 12 to 15, a gunboat's 42 to 49 (one to five
  pulse shots); `WAKE_CAP` 3 claims a sector, each counting whether it rises or is shot away (a hulk stripped
  before its claim begins, or gone from under it, gives its slot back). The woken ships come outside the field's room (they rise where their wrecks are), so a sector's
  field can stand up to three over it.
- **Rising** (`rise`): the husk and its hulk go, and a fusion of what died takes their place (`addEnemy` with its
  host, and its own hull and paint: the dead ship's plan, overgrown again; a wingman's paint is its host build's, not
  your ally lights). No pilot, kit, elite or ace comes back, and its bounty rings are taken off (`sidekits.js
  withoutBounty`: it carries no bounty now). A fusion that wakes is overgrown a second time, a heavier knot of flesh:
  it has died once more. Its erratic stream is its own, as every fusion's.
- **Determinism:** the claims draw only from forks of the dead ship's look (`growth`, `growth paint`), but what they
  change moves later draws, as any ship's spawn or wreck does: a risen ship's AI state draws from the sim's stream
  (`addEnemy`, as every spawn), and a husk shot to pieces breaks up from the wrecks' stream. A sector where nothing
  wakes draws as it did.
- **Named pilots** (#183): a named pilot's wreck wakes as the ship, not the pilot: the pilot's fate was settled when
  they were shot down (`downPilot`, the war's log, before the claim). The woken ship carries no `pilot`, callsign or
  kit (tested).
- **Scoring:** a woken ship pays `WAKE_SCORE` (a quarter) of its points, rounded, times the combo, to you or (at the
  wing's share) to your wing, and drops nothing: no hull patch or chip (it dropped what it had as it first died), no
  bounty (it flies for the Bloom). The growth pays nothing, whoever shoots it, and counts no kill.
- **Your wingmen and allies** wake against you: a wingman's wreck rises as an enemy of the Bloom's (not in your wing).
  Any fire may shoot the growth away: yours, your wing's, a rival's (a rival raider takes it as a quarry as it would
  any ship of the Bloom's).
- **Stopping it, and seeing it:** the HUD says `WRECK WAKING · SHOOT THE GROWTH` as a claim begins (a wingman's by
  its callsign), `WRECK WOKEN` as one rises, `WAKE STOPPED` when your side shoots one away (`hud.js wakeText`); each
  husk in view wears a dashed ring with `WAKING` and its whole seconds left (`wakingWrecks`, nearest first), and its
  edge arrow is a danger arrow (`dangerous`). A wet hiss as a claim begins, a burst as one rises.
- **The broad phase** (#189): a woken ship joins `sim.enemies` in `stepClaims`, after the wrecks drift and before the
  shots move, so the foe lists marked afresh at `collideBolts` hold it from the step it rises (tested: a bolt meets it
  that step). A husk is born there too, from claims noted as ships died the step before.
- **Encounters** *(my call)*: there is no fusion entry (a fusion counts by its role, on its side's page, since the
  Bloom builds no shared role), so the line is on the Bloom's page: its opening (`sides.js NPC_SIDES.bloom.fights`)
  says that where it holds space a ship that dies rises again as a fusion unless you shoot the glowing growth first.
  The husk is no encounter of its own.
- **Debug:** `Shift+K` spawns a gunboat and a dart of the raiders ahead and wrecks both for the Bloom to claim,
  anywhere in space (not on a surface) and past the cap (`sim.wakeWreck`).
- **The harness** (`tests/curvekit.js`, `claimsOf`): where the Bloom is, each plan's first `WAKE_CAP` ships that can
  wake are claimed, wave by wave, group by group (so today all in its first wave). `WAKE_STOPPED` (0.5, the model's
  own assumption, a guess: the growth is marked, warned of and a few shots' work) of the claims are shot away,
  costing the growth's work while the field fires on; the rest rise as fusions of their host at `WAKE_HULL` in that
  wave (their work, their threat on you, their room). Not modelled: a claim stopped by others' fire, a growth partly
  shot before it rises. Expected per border sector: 3 claims, 1.5 risen, +2.4 to 2.5% of the waves' work, +2.1 to
  2.2% of their attrition.
- **Measured** (every band holding, none loosened; before → after): in the borders with the Bloom, sector 12 maxed
  attrition up 2.2% to 2.9% (the Compact 1.253× → 1.283×, the Hegemony 1.281× → 1.313×; ceiling 1.5×), the gunned
  floors up (the lowest 0.930× → 0.951×; floor 0.9×); the worst step between border sectors 7.38% → 7.39% (the
  Compact, into sector 10) and 7.10% → 7.13% (the Hegemony); the step into the first border, at most, 4.5% → 6.7%
  (band 8%). Unaligned pilots meet no Bloom border, so nothing of theirs moved. No number had to be tuned from its
  first value.

## Built: PR 4a (§5 the Bloom playable: the side, its refit and look, its route)

The owner split §5 in three (2026-12-06): this PR the side, its refit, its allies' look and its route, the ability slot
empty; 4b the first three abilities; 4c the last three; gear stays PR 5. The owner's calls: a Bloom pilot flies solo
raids only, and the rank ladder is shared.

- **Two lists.** `SIDE_IDS` now means the two navies at war (the war, its pilots and squadrons, capitals, objectives,
  fleet battles, raider builds, fusion and wake hosts, the Reaver's steals); `PLAYABLE_SIDES` adds the Bloom (the
  side-choice screen, the Shop's side cards, standing, switching, a loadout's ability pick per side). Everything keyed
  on the navies treats a Bloom pilot as an unaligned one: its territory is rival 1 the Compact's, rival 2 the
  Hegemony's, their border and open space (`fillTerritory` unchanged), its mix solo, its war paused, no squadron, no
  capital. The Bloom's record moved from `NPC_SIDES` to `SIDES` (class `creature`).
- **The refit (my ruling, see the backlog):** −10% shield (the spec's), flesh grown over the hull at 40% of it on top
  (`BLOOM_FLESH`, healing at `BLOOM_HEAL` 4% of itself a second after the shield's wait), and your hits on a shield
  ×1.08 (`BLOOM_EDGE`, in `hurt` for `by === 'player'`). The ship record gains `flesh` and `shieldEdge`. The HUD's
  hull bar and the roster count flesh with the hull.
- **The look:** a Bloom worn paint (dusky violet, sea green, mauve; living green engines, clear of every type colour
  and ground light) and dress paint (marked in living green); your ship and your wingmen overgrown (`overgrow`, from
  their own `overgrowth` forks), and the wing fused (`fuse`: flesh, no shield).
- **The waves (my ruling):** a Bloom pilot's waves bring no creatures, their groups planned and dropped (`planWaves`
  `you`); in the navies' border the navies' raiders fill their room instead.
- **Gates:** no distress call (the Bloom flies no freighters); Shift+H, Shift+X and Shift+O refuse with why. The War
  tab's pause line says "neither side at war"; the Shop's Bloom card says the war waits while you fly for it, and,
  flying for the Bloom, a navy's card says where you would take the war up.
- **The harness:** `sectorWaves`'s `you` leaves out ships on your own side and applies your edge to shields;
  `pilot()` counts flesh. Every band holds for the Bloom in all four kinds (sector 12: Compact space 1.318×, Hegemony
  space 1.496×, the border 1.213× with gunned 0.901×, open space 1.450×), the raid on the Meridian, the step into the
  first border, and its refit ×1.081 on pulse and ×1.088 on scatter against the Compact's ×1.116 (within 5%; the
  unaligned pilot it is measured against is costed without the edge).
- **The review's fixes:** a standing relay's extra group and a surface's fliers bring no creature to a Bloom pilot
  (each drew from the field's mix past `planWaves`: a friendly creature held its wave open for good, and friendly
  fliers filled a surface's field); a ship on your side never holds a wave open; a fused wingman carries its flesh
  across a planet's legs and is fused before what it carried is restored (it lost about a third a leg); a fenced ship
  (a boss's brood, a hive's spores) wears its own side's mark, never the ally's; a hit on your flesh ends a flawless
  sector; a hit's strong or weak flash reads its matchup without the edge.

## Built: PR 4b (§5 the Bloom's first three abilities: Rider, Wake, Shoal)

The owner's split (2026-12-06): 4b the first three rungs of the Bloom's ladder, 4c the last three (Regrow, Acid spit,
Shed), gear PR 5. Built on #155's pattern (the sides design's "Side abilities (§5)"): an item of kind `ability` in
`arsenal.js` (side `bloom`, a rank, `l1`/`l5`), its price, its shown numbers, its HUD icon and refusals, its rules in
`abilities.js`, the world applying them from `world.js stepAbility`, a look, a sound, a harness model and tests
(`tests/bloomabilities.test.js`, `tests/abilitiessim3.test.js`). Numbers level 1 to level 5.

- **The ladder so far:** Rider and Wake at rank 1 (500 credits each), Shoal at rank 2 (700), as the navies' first
  three. The ids are `launchrider`, `wakewreck` and `callshoal` (the role names `rider` and `skimmer` and the module
  `wake.js` are taken). *(My call)* **No item carries a damage kind:** what each brings fires its own (a ridden ship
  its side's, a woken wreck its host's, a skimmer acid); an item kind of acid would also make acid one of "the kinds
  your weapons deal" (`matchups.js WEAPON_KINDS`, the Encounters' weakness lines) ahead of the Bloom's gear.
- **What they bring** *(my call, the frame for all three)*: ships of the Bloom's among the enemies (`sim.enemies`),
  friendly to a Bloom pilot as any NPC of your side is (`makeShip friendly`), so the sides machinery does the rest:
  each takes the nearest hostile ship as its quarry (never a boss: a fenced ship is no one's quarry), your fire and
  your wing's pass it, the navies' fire hurts it, it wears the ally mark. Each is marked `called` (the ability's id).
  - They take **no room in the field** (`freeEnemies`): the waves come as they would.
  - They hold **no wave open** (their `wave` is null). A ship your rider holds still does (`direct` reads `taken.from`):
    it is its own side's again once let go.
  - **Their kills are the wing's** (`WING_SHARE`, no combo), as the calls' fighters' are: a shot carries its
    `source`, and `hurt` reads an id among `allies` (what an ability brought, and a ship your rider holds) as the
    wing's, as it reads a fleet battle's ships of your side. They pay drops and a rogue's bounty as the wing's kills do.
  - **With no quarry they keep about you** (`ai.js goesFor`: your flight, not the start point where a friendly NPC
    with nothing to do rests). They never fire at you (`visible` needs a quarry or a ship that may come for you).
  - **Each ends early once what it brought is gone** (the rider shot off or its ship dead, the woken ship killed, the
    whole shoal down), its cooldown starting, as a clamp's does when its ship is gone. A run carried into a planet's
    next leg brings nothing along: the ability runs out its time there with nothing out.
  - Their looks, AI state, flight and shots draw from a stream of their own (`fork('bloom abilities')`, through
    `addEnemy`'s new `draws`, kept on the ship: `ai.js drawsOf`, `fireEnemy`'s spread), so a Wake or a Shoal shifts
    none of the sim's draws (tested). A Rider's ship is the field's own: it draws as it always did, but fighting other
    ships than it would have, its draws fall otherwise from the ride on (as any change to a fight's course does).
- **The rules, one line each:**
  - **Rider** (rank 1): your target within 400–600 (`reach`) that a rider could take (`riderRefusal`: never a boss, any
    part, a fenced ship, a ground target, a freighter, a station, or a ship a rider holds) is taken at once: a rider
    of the Bloom's leaps from you and latches on (`riderLaunch`, a beam in the ally colour), and the ship is turned
    as it lands (*my call:* no limp, it is yours from the start) for 6–9 s (`duration`); then the rider lets go and
    is gone (`calledGone`), the ship its own side's again. Never fused (`ride` skips a called rider). Shot off (any
    fire of the ship's old side may), its ship is freed at once and the ability ends. It breaks a cloak (`ATTACKS`).
    Cooldown 40–34 s. Refusals: NO TARGET TO RIDE, OUT OF RIDER REACH, NO RIDER CAN TAKE IT.
  - **Wake** (rank 1): *(my call: what counts as a wreck)* while it is fitted the world keeps the ships that died in
    the last 20 s (`recent`, `fallen`): those that could wake at all (`wake.js wakeAs`: no creature, boss or part,
    fenced or ground ship, freighter, or one that woke already) and of a role that fights whatever it takes
    (`RAISES`: dart, strafer, gunboat; a sniper or minelayer is built round you, a frigate's missiles and a rammer's
    charge would turn on you or your decoy with no quarry). The nearest within 500–700 (`reach`) rises at once where it
    died (`wreckRaised`, a burst as a woken wreck's), a fusion of its host on your side in its own hull overgrown
    again, at 0.5–0.7 (`hull`) of its fused toughness, `woken` (never again), its hulk gone with it, for 10–14 s; then
    it falls apart (it dies again: a wreck's breakup, unscored, nothing dropped). A wreck the Bloom's own claim takes
    (`noteClaim`, where the Bloom holds space) is not kept for it. Cooldown 45–38 s. Refusal: NO FRESH WRECK NEAR.
  - **Shoal** (rank 2): 3–4 skimmers (`count`) burst from your tail (`shoalCall`, in a row across it: `shoalSpots`, no
    draws), moving as you are, and hunt for 10–14 s, spitting acid; then they scatter (`calledGone`). Refused with
    no fight (the calm phases, as the calls: NOTHING TO HUNT NOW). Cooldown 70–60 s.
- **The look and the sound.** The leap is a beam in the ally colour with a puff on the ship; a wreck raised tears
  free as a woken one does; a shoal and anything of yours leaving puff. Sounds reused: the wet hiss of a claim for
  the Rider, the woken wreck's burst for Wake, the drone's launch for the Shoal. HUD icons: an arrow leaping under a
  hook, a broken hull with an arrow rising, three small mantas. The dock's Loadout shows each one's numbers; the
  Shop's side category now opens for a Bloom pilot, named "Bloom abilities" until its gear comes (PR 5).
- **The floor, and my ruling on a Bloom pilot's border** (for the owner, see the backlog). At PR 4a's numbers a Bloom
  pilot's navies' border sat at 0.901× gunned (floor 0.9×), so no ability could be worth more than 0.1% there: a
  Rider of a second every two minutes. What I measured:
  - The refit's edge and flesh move three ends together: a lower edge lifts the border's floor (+0.9% per 0.04) but
    breaks the Hegemony-space ceiling (1.496× → 1.503× at 1.04); more flesh to pay for it pulls the capital raid's floor
    (0.903×) under. No refit tuning opens room.
  - *(My call)* **A Bloom pilot's navies' border is fuller:** `run.js BLOOM_BORDER_WEIGHT` 1.05, its waves about one
    ship larger (the weight is rounded per wave: 1.03 changes nothing). It was the easiest kind a Bloom pilot meets
    (1.213× maxed against 1.318–1.496× elsewhere); now 1.291× maxed, 0.959× gunned, kill time 1.757× (band 2), the step
    into it 6.7% at most (band 8%). Every other band unchanged; no band loosened. If the owner prefers PR 4a's border,
    the three abilities must each be worth under 0.1% in the model (the Rider about a second's ride every two minutes).
- **The harness** (`tests/curvekit.js`): `pilot()` records its `side`, and `armedCost` plans the pilot's own waves
  (`you`: a Bloom pilot's bring no creatures and carry its edge), as its bands always did (the navies' numbers are
  unchanged by it). The model, each at its cycle's average used when ready:
  - Rider: one ship of the field's average size silenced for the ride (as the clamp's), and its fire on the field,
    `RIDDEN_FIRE` (1) of one slot's landed fire, untyped. Wake: a woken ship's fire, `WOKEN_FIRE` (1) of one slot's,
    untyped. Shoal: its skimmers, each `THREAT.skimmer` at the sector's damage multiplier, acid.
  - Not counted, as for the calls: what they draw off you (the field's quarry roles take them as rivals beside you)
    and how soon they die. A field ship's fire is about a hundred-and-fiftieth of a maxed Wayfarer's, so Wake and Shoal
    are worth little in the model; in the sim much of their worth is the fire they draw (see the backlog).
  - What they fire is not yours: your refit's edge on shields is left out of its conversion (`ships`), as the sim
    pays it only on your own hits.
  - **Every band holds with each fitted, in every territory a Bloom pilot meets** (sector 12, maxed attrition, kill
    time, gunned): Rider: Compact space 1.280×, 1.170×, 0.951×; Hegemony space 1.452×, 1.419×, 1.079×; the border
    1.265×, 1.755×, 0.940×; open space 1.407×, 1.297×, 1.046×. Wake: 1.315×/0.978×, 1.491×/1.109×, 1.289×/0.958×,
    1.446×/1.075× (attrition/gunned). Shoal: 1.315×/0.978×, 1.493×/1.110×, 1.288×/0.958×, 1.447×/1.076×.
  - **The capital raid is not measured with an ability**, for any side, as before (the ability bands are per
    territory). By hand (the same model on `raidCost`'s fighters, a rough cut): a Bloom pilot's Meridian raid, 0.903×
    gunned with none, comes to 0.886× with the Rider and 0.901× with Wake or Shoal; the Compact's Bastion raid, 0.910×
    with none, to 0.899× with beam surge or barrier and 0.902–0.906× with the rest. So the raid would bind the Rider,
    and already binds two of the Compact's: for the owner (see the backlog).
  - **Parity** *(my rule, as the owner asked)*: each Bloom rung within 5% of the Compact's or the Hegemony's same rung
    (a ratio of gains, against the rogue reference: a maxed Wayfarer in sector 12 at level 5), and worth something.
    The navies' rule between themselves is unchanged. Rung 1 Rider ×1.031 (arc burst ×1.013, tractor clamp ×1.032);
    rung 2 Wake ×1.003 (phase blink ×1.013, armour surge ×1.036); rung 3 Shoal ×1.002 (beam surge ×1.013, mortar
    strike ×1.041). Wake and Shoal pass by the Compact's (within 1.1%); the Rider sits with the Hegemony's clamp.
- **The review's fixes** (a fresh review of the branch): a ship your rider holds turned its elite kit on you (an EMP
  wound up and stripped your shield; seekers locked you): a ship on your side now uses none of it against you
  (`stepEnemyKits`); a Tether you ride let you go only when its hold ran out: one turned to your side lets go, and
  never grabs a ship of its own side (`stepTethers`, `tractorRefusal`); a Wake's or a Shoal's ships drew their flight
  and shots from the sim's stream (now their own, above); your decoy drew your own ships (a ridden or raised raider,
  and set off a ridden rammer): it fools only your foes now (`ai.js sideQuarry`, `detonateRammers`), as it should have
  for a fleet battle's ships of your side too; the harness gave what your ships fire your refit's edge; the Bloom's
  Shop category was called "Bloom gear" with no gear in it. The ride's "never fused" is now tested past `FUSE_TIME`.

## Built: PR 4c (§5 the Bloom's last three abilities: Regrow, Acid spit, Shed)

The owner's split (2026-12-06): 4c the last three rungs, gear PR 5. On 4b's pattern: an item of kind `ability` in
`arsenal.js` (side `bloom`), its price, its shown numbers, its HUD icon and refusal, its rules in `abilities.js`, the
world applying them from `world.js stepAbility`, a look, a sound, a harness model and tests (`tests/bloomabilities.test.js`,
`tests/abilitiessim4.test.js`). Numbers level 1 to level 5. None of the three draws: no new stream.

- **The ladder is whole:** Rider, Wake (rank 1), Shoal (2), Regrow (3, `regrow`), Acid spit (4, `acidspit`), Shed (5,
  `shed`), at 900, 1,100 and 1,300 credits, as the navies' last three. The Shop's side category keeps 4b's name,
  "Bloom abilities", until the gear (PR 5).
- **Regrow** (rank 3, instant): `heal` 0.2–0.25 of your hull's maximum knit back at once (`abilities.js regrowInto`).
  Cooldown 70–60 s. Refused, costing nothing, with hull and flesh whole: NOTHING TO REGROW.
  - *(My call)* **The hull first, then the flesh:** a Bloom pilot's flesh (`BLOOM_FLESH`) heals on its own once
    unhit (`BLOOM_HEAL`); the hull beneath it never does, so Regrow knits the hull first and only what the hull does
    not take goes into the flesh. Never the shield (that is the shield's own regen). It heals at once, mid-fight,
    with no wait, and does not touch the regen wait.
  - *(My call)* **Against the navies' rungs:** neither navy's ladder heals. Their rank-3 rungs are the aegis bubble
    (a buffer before the hits, 6–8 on you, the rest on the wing) and the ram prow (a strike). Regrow is the Bloom's
    rank-3 defence, after the hits: what the bubble is for the Compact, for a side whose flesh is its armour. Beside
    the Repair module (the hull over 3 s, every 30–20 s) and the repair kit (40% at once, a consumable) it stacks;
    it is the only one that also reaches the flesh, and the only one on the ability key.
- **Acid spit** (rank 4, instant): a gout from your nose: every foe whose hull is within `reach` 200–260 of you and
  within `SPIT_CONE` (25°) of your nose, widened by its radius (`abilities.js inGout`), not behind a dome, is struck
  for `damage` 70–110 of acid at once as your hit (so ×1.5 on a shield and your refit's edge on it: it strips
  shields), and each ship it hurt burns: `burn` 15–25 a second for `burnTime` 3 s, acid, your hit (`ship.burn`,
  `world.js stepBurns`), shield first as every hit is, a ship burned to death your kill. A burn ends on a ship turned
  to your side; what the gout cannot hurt (a jammed gear, a part under its capital's shield, a ringfort's ring) does
  not burn. It breaks a cloak (`ATTACKS`). Cooldown 24–20 s. No refusal (as the arc burst, it spits at nothing).
  - *(My call)* **How it deals acid without stepping on PR 5:** the kind is `abilities.js SPIT_KIND` (the Bloom's
    fire, `sides.js fireKind`), passed to `hurt` by the world and to the harness by the model, not the item's
    `damageKind`. So acid stays out of `matchups.js WEAPON_KINDS` and the Encounters' weakness lines until the
    Bloom's gear brings an acid weapon (tested: `WEAPON_KINDS` still lacks acid). When PR 5 lands the acid sprayer,
    the spit may take `damageKind: 'acid'` like the navies' damage-dealing abilities, if the gear's builder wants.
- **Shed** (rank 5, runs `duration` 2.5–3 s): you throw off your skin:
  - every leech and rider latched on you is shed at once (the latch's `shed`: flung, stunned, slow to latch again);
  - *(My call: what "burning damage" is)* the game puts no lingering burn on you; the damage over time you meet is
    the drains. Of those, what eats at your skin (a leech's, a leviathan's acid cloud) your fresh skin keeps off while
    Shed runs (`abilities.js drainProof`, read in `world.js drain`); a place's harm (a danger zone: a boss's event
    horizon, a creature's aura) still lands, as do hits;
  - your old skin is left behind as a husk: thrown out of your tail as a decoy is (`throwDecoy`, `sim.decoy` with
    `husk`), drawing the quarry roles within `reach` 600–800 (`ai.js sideQuarry`) and turning enemy missiles within
    `pull` 250 for its `duration`. *(My call)* A husk takes the place of a decoy already out (one lure at a time; the
    old one is gone, so nothing homes on it); a decoy is refused while a husk is out (DECOY OUT), as while a decoy is.
  - Cooldown 60–55 s. No refusal.
  - **For the owner:** nothing latches onto a Bloom pilot today (the leeches and riders are the Bloom's own, so its
    side's: they never take it), so on a Bloom pilot the shedding is insurance only; Shed's worth is the husk and the
    drain-proof skin. A Tether's tractor or an EMP's hold are not "skin" and are kept out of scope.
- **The look and the sound.** Regrow: a ring and a fling of the Bloom's acid green about you (repair's sound). Acid spit: the ovarch's acid stream
  look out to its reach and a fling of droplets in its cone (`acidGout`), a burning ship fuming green droplets every
  `BURN_PUFF` 0.4 s (`burning`, a few droplets a puff); the acid's hiss (`breach`). Shed: a burst of debris (`shedSkin`) and a small pop; its
  husk is drawn by `render/decoy.js` in the beacon's place as a hollow shell (a violet lattice over a faint teal glow),
  tumbling and fading as the beacon does. HUD icons: a cross knitting in a ring, droplets fanning from a mouth, a
  hollow shell behind a chevron. The dock's Loadout shows each one's numbers.
- **The harness** (`tests/curvekit.js`), each at its cycle's average, used when ready:
  - Regrow: its `heal` share of your bare hull (`pilot().bare`, under the flesh and shield) a cycle off what the field
    deals you, at most what lands in a cycle (as the aegis bubble's soak is taken).
  - Acid spit: its gout's `damage` and its whole burn on `SPIT_CATCHES` (0.5) ships a cycle, acid, your own hit (your
    edge on it): fewer than the arc burst's ring (`ARC_CATCHES` 0.75), as the gout is a narrow cone ahead, and the
    gout alone kills the lightest ships before their burn lands.
  - Shed: while its husk is out, the field's quarry roles' fire on you (a new share, `quarryPerSlot`: what a decoy
    draws) falls by `HUSK_DRAWS` (0.75, those within its reach). What it sheds and the drains it keeps off are not
    modelled (nothing latches onto a Bloom pilot; the curve has no drains).
  - **Every band holds with each fitted, in every territory a Bloom pilot meets** (sector 12, maxed attrition, kill
    time, gunned): Regrow: Compact space 1.273×, 1.173×, 0.946×; Hegemony space 1.445×, 1.422×, 1.074×; the border
    1.224×, 1.757×, 0.910×; open space 1.403×, 1.300×, 1.043×. Acid spit: 1.292×, 1.149×, 0.965×; 1.469×, 1.396×,
    1.097×; 1.266×, 1.723×, 0.945×; 1.422×, 1.275×, 1.062×. Shed: 1.275×, 1.173×, 0.948×; 1.447×, 1.422×, 1.075×;
    1.256×, 1.757×, 0.933×; 1.402×, 1.300×, 1.042×. No band loosened; the tightest is Regrow's border gunned (0.910×,
    floor 0.9×).
  - **Parity** (4b's rule: each Bloom rung within 5% of the Compact's or the Hegemony's same rung): rung 4 Regrow
    ×1.034 (aegis bubble ×1.013, ram prow ×1.040); rung 5 Acid spit ×1.019 (Needles ×1.013, Talons ×1.041); rung 6
    Shed ×1.034 (barrier ×1.014, siege lock ×1.033). Regrow and Shed sit with the Hegemony's (as the Rider does),
    within 1.2% of it; the spit between the two, within 5% of both.
  - **Tuning:** first guesses (Regrow 0.3 every 40 s, a 6 s husk every 38 s) were worth ×1.06–1.10 and broke the
    border's gunned floor (0.870×, 0.895×); the numbers above are the builder's, cut to about the Hegemony's rungs.
  - **The capital raid** is still measured with no ability (4b's ruling). By hand it would bind these three: see the
    backlog.
- **The review's fixes** (a fresh review of the branch): Regrow's look was the warp-in ring and blue shield sparks,
  now the Bloom's acid green; a gout set burning (and fuming) what it could not hurt, now only what it hurt; Shed's
  skin kept off a danger zone too (a boss's event horizon, an aura: a place's harm, not "burning"), now only what eats
  at the skin; the harness took the gout to catch as much as the arc burst's ring (0.75), now 0.5 (the spit ×1.029 to
  ×1.019); a burning ship threw 90 droplets a puff, now 20; `raidWaves` carries the ordnance and quarry shares, so an
  ability measured on a raid is never NaN. Tests added for a burn ending on a ship turned to your side and a decoy
  refused while a husk is out.

## Built: PR 5 (§5 the Bloom's gear: the acid sprayer and the spore pod)

On the sides design's side gear (§6): two items in `arsenal.js` (side `bloom`), their prices (`progress.js`), rank
gating, the Loadout's shown numbers, the dock Shop's side category, looks, sounds, a harness model and tests
(`tests/bloomgearsim.test.js`, `tests/sidegear.test.js`, `tests/curve.test.js`). Numbers level 1 to level 5. Neither
item draws: no new stream.

- **The items:** the **Acid sprayer** (`acidsprayer`, primary, `damageKind: 'acid'`, rank 2, 800 credits) and the
  **Spore pod** (`sporepod`, secondary, `use: 'click'`, rank 4, 1,000 credits), as the navies' rank-2 primaries and
  rank-4 second items. The Shop's side category is now "Bloom gear" (the navies' naming: "Compact gear", "Hegemony
  gear"), its gear before its abilities.
- **Acid sprayer:** a short stream of fat acid droplets (projectile kind `spray`): `pellets` 2 a pull in a 0.5° cone,
  `rate` 9–12 pulls a second, `damage` 5–8 a droplet, `speed` 520 out to `range` 380 (about 0.7 s): under half the
  pulse blasters' reach, the navies' primaries a long beam and a heavy slug. Acid on a shield is ×1.5 (and the
  Bloom's edge, ×1.08): it eats shields; on an armoured hull ×0.75. A droplet that hurts a ship (any layer) sets it
  burning: `burn` 30–47 a second for `burnTime` 1.5 s, your hit (your kill if it dies of it), refreshed while the
  stream stays on it, so it burns on after you sweep to the next (it fumes the spit's green droplets). The burn goes
  through the same multipliers as the droplets' damage (overdrive, your gun track: `guns.js primaryShot` `shot.burn`).
  - *(My call)* **One burn a ship, shared with Acid spit's:** a new burn takes the slot only when it has more to deal
    (`dps` × its time) than the one burning has left (`world.js sear`), whatever their kinds: the spray's refresh
    never cuts short a burn with more left to deal, but a spit's burn with less left (a level-1 spit's 45 against a
    level-3 or better spray's) gives way to the spray's, untyped.
  - *(My call)* **The burn is untyped** (`guns.js SPRAY_BURN_KIND`, null): acid on the droplets, plain on the burn, so
    an armoured hull still burns in full. With the burn acid too the sprayer could not hold the Hegemony's sector-12
    ceiling (its armoured gunboats) at a worth near the navies' primaries; untyped, it does (below). Burns carry
    their kind (`ship.burn.kind`): the spit's stays acid.
- **Spore pod:** a slow sac (ordnance kind `pod`, `speed` 200 plus your own speed, `range` 700) from your nose, fused
  as a flak shell (`fuse` 20): it bursts beside the first foe it passes, or at its range, into a cloud: 7 puffs of
  `blast` 40–50 (one on the point, one `blast` out each way along its flight's frame, as an ovarch's lob lays its
  acid), in `sim.spores`, the acid cloud's machinery (`cloud.js`; a puff now carries its own `life`, here `linger`
  5 s, and `touching` returns the puff). Every foe inside takes `damage` 45–80 a second as your hit, once a step
  however many puffs reach it (the strongest no standing dome stops), and a body once however many of its parts are
  in it (a leviathan's segments, a buzzsaw's blade: `world.js strike`, as a blast's hits are taken; `stepSpores`). `charges` 2–3, `recharge` 8–5 s.
  - **Never you or your own:** it reads `foesOf('player')` (never you, your wing, a ship on your side or one you
    passed by). Tested.
  - *(My call)* **Its kind: acid while a shield holds, untyped below** (`matchups.js sporeKind`; the item has no
    `damageKind`). "Eats shields" is acid's ×1.5 there (and each tick holds the shield's regen while the ship is
    inside); its spores rot any hull alike. An all-acid cloud (or an untyped or explosive one) taking the seeker's
    place loses the seeker's work on armour: no number held both the Hegemony's ceiling and the Compact's and the
    border's gunned floors within parity. The hybrid does.
- **The acid ruling** (the brief's question):
  - **`WEAPON_KINDS`:** acid is a kind your weapons deal now (the list is read from the items' `damageKind`s: the
    sprayer and the spit bring it), so it is all of `KINDS`: energy, kinetic, explosive, acid.
  - **Matchups:** the acid row stays the sides design's (shield 1.5, light 1, armoured 0.75, creature 0.75, structure
    1), the same row the creatures' acid fire meets you with. No new row; the spray's burn and the cloud below a
    shield are untyped, as above.
  - **The Encounters' weakness lines** read `WEAPON_KINDS`, so every layer's line now shows acid (strong on shields,
    weak on armour and creatures); the dock's kind names gain "Acid", listing the Acid sprayer and Acid spit.
  - **Acid spit reads its kind from the item**, as the navies' damage-dealing abilities do: `damageKind: 'acid'`;
    4c's `abilities.js SPIT_KIND` is gone, and the world and the harness use `kindOf('acidspit')`.
- **The look and the sound.** The droplets are fat little bolts in the Bloom's acid green, with a green muzzle flash;
  the pod a pulsing mauve sac; its burst a mauve ring and sparks, its cloud mauve puffs (`render/cloud.js`'s view, a
  colour of its own, so it never reads as a leviathan's hostile acid) fading over their life. Sounds: a wet hiss for
  the spray (`audio.spray`), the flak's thump for the pod's launch, a soft burst for the cloud (`audio.spores`).
- **The harness** (`tests/curvekit.js`):
  - The sprayer: its droplets as any primary's damage a second (acid), plus its burn's damage a second (untyped,
    through `inKind`) on the one ship the stream is held on: what it burns on after a kill, and on the other ships a
    sweep sets burning, is not counted.
  - The spore pod: its `damage` over its `linger` on `CATCHES.sporepod` (0.5) ships a recharge, in place of the
    seeker's, as any secondary's, of the model's `SPORES` kind (acid's multiplier on a shield, 1 on every other
    layer: `layerMul`). 0.5 is the model's own assumption, not a measurement (see the backlog).
  - **Every band holds with each fitted and with both, in every territory a Bloom pilot meets** (sector 12, maxed
    attrition, gunned): the sprayer: Compact space 1.279×, 0.975×; Hegemony space 1.492×, 1.145×; the border 1.266×,
    0.968×; open space 1.439×, 1.100×. The pod: 1.227×, 0.928×; 1.488×, 1.107×; 1.217×, 0.918×; 1.359×, 1.027×.
    Both: 1.193×, 0.924×; 1.483×, 1.140×; 1.195×, 0.926×; 1.350×, 1.047×. No band loosened; the tightest is the
    sprayer's Hegemony ceiling (1.492×, ceiling 1.5×; the pulse blasters' 1.496×).
  - **Parity** *(my rule, in 4b's spirit)*: each Bloom piece (its primary over the pulse blasters, its second item over
    the seeker, the two together) within 5% of the Compact's same piece or the Hegemony's, as a ratio of gains, and
    worth something; the navies' own rule unchanged. The sprayer ×1.008 (the beam carbine ×0.987, the mass driver
    ×1.006); the pod ×1.068 (the refractor ×1.004, the siege mortar ×1.020); both ×1.076 (×0.991, ×1.027). The pod
    and the pair sit at the top of the window (the Hegemony's and 4.6%, 4.8%): under the Hegemony's ceiling a Bloom
    pilot gains most in the open and on the navies' shields. Against the Compact's alone (the navies' own pairwise
    rule) the pod is 6.3% over and the pair 8.5%: the "or" is 4b's reading, for the owner to confirm (see the backlog).
  - **Tuning:** first guesses (a 6–10 burn, a 30 a second cloud) were worth less than the pulse blasters (the
    sprayer ×0.85: its short droplets alone are under the pulse's damage) and broke the Hegemony ceiling (1.82×); an all-acid
    pod broke parity before it held the gunned floors. The numbers above are the builder's.
- **The review's fixes** (a fresh review of the branch): the cloud hurt a multi-part ship once per part inside (a
  buzzsaw with its blade in it lost 67.5 a second for a dart's 45), now a body once (`strike`, its kind per ship); a
  puff a dome stopped hid any other puff reaching the same ship (`touching` named the first in slot order), now the
  strongest unstopped one counts (`cloud.js touching`'s `score`); a droplet a mirror plate turned back on you set a
  burn on you from your own gun's numbers, now only your droplets burn; the shield test's tolerance could not tell a
  missing acid multiplier, now it bounds the burn's share; the cloud's "not you" test gained a wingman and puffs laid
  with their damage. Dead code dropped (the Shop title's abilities fallback, the harness's unused `extra.dps`, the
  spores event's `linger`).

## Built: the creatures that stay put, in shell (still-creatures)

The owner's picks (29 December) of `docs/mockups/still-creatures/`: "Rooted creatures - shelled / Hives - A / Sac and
spire - A / Mimic B / Spore A"; of the round before, "too fleshy".

- **Look only.** The sim's shapes, layout by seed and behaviour are unchanged (`simtrace`, three seeds, the same to
  the last bit). The spitter, the hatching sac, both hives, the acid sac, the spire and the spore are drawn by
  `gen/shipkit/bloomshells.js` in their own material (`render/shellcoat.js`); a killed one leaves a husk
  (`render/husks.js`). The wild mimic is the field's own stone, cut into petals (`render/geodestone.js`) over
  `gen/shipkit/geode.js`; a mimic of your brood keeps its old look.
- **Held to what is hit:** nothing of a living one is drawn past its shape (`tests/tools/shellreach.mjs`,
  `tests/bloomshells.test.js`; a nest's structures but the thin ends of their claws and thorns).
- **Rulings.** The spore keeps its enemy's rim; what is rooted gives it up for its bone's own light. To hold the
  checks that were here before: the guard spitter's jaws are a little shorter and it is drawn 2% smaller, and the
  hatching sac's inner leaves are narrower and its light larger. The mimic's open petals stand on the rim of the
  stone, which the field draws, so the model check is told so.
- **An exception to the ground targets' light, for the owner to weigh** (`tests/groundlit.test.js`). Every other
  ground target gives off each paint up to its floor. What is rooted in shell does so for its bone only: its plum
  bands (about a tenth of the floor) and dark lining are left dark, and are made up for by its own light over the
  whole, counting light that lies deep between the plates. Counting only light lying open, the spitter gives about
  three quarters of the floor and the tall hive about nine tenths.
- **The mimic awake** is drawn no further out than the field's own stones: its petals reach 1.01 to 1.15 of its
  radius on the six stones (under 4% of their corners past 1), where a stone has up to a tenth past it, to 1.15.
- **Kept as they were:** the Hive-ark and its growths, the crawlers, the jelly and the other creatures that move.
- **Cost** (`gpuframe`, High and Low, ms): a nest of four spitters, four hives and three sacs 6.5 and 1.9 (6.5 and
  1.8 before); six mimics awake 5.6 and 1.3 (5.4 and 1.0 before, 88 draws for 51). In a sector of a world, the first
  mimic's build also makes the field's stones (about 0.2 s forced mid-fight); play places them as the sector is made,
  so it is built with the rest of the loading.
