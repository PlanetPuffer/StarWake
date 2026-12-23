# The Brood: the Bloom's own squadron, and the spore call

Designed 2026-12-07 with the owner. Builds on `2026-11-26-creature-expansion-design.md` (§5 the Bloom playable, and
its "Built: PR 4a/4b/4c" sections), `2026-11-26-war-campaign-design.md` (§3 your squadron, "PR 3: your squadron"),
`2026-12-07-squad-voices-design.md` (the comms feed) and `2026-12-07-squadron-upgrades-design.md` (the War tab's
Squadron page). **Approved by the owner on 2026-12-07** ("I like all of them, spec it out"), with the calls below.

Each choice is marked *(Owner)* when the owner made it and *(My call)* when the designer did and the owner approved
it in outline. Numbers are the builder's unless given.

## Intent

The owner's words, on what the Bloom lacks: a Bloom pilot "has no squadron at all", so they miss the named pilots
growing and dying. The Bloom should not copy the navies' version. *(Owner)* A **Brood**: a few named creatures that
fly with you, grow by feeding, and when they fall **"come back in a few sectors. Runs is too long."** *(Owner)* Tune
it with the Bloom's six abilities, since Rider, Wake and Shoal already bring allies. *(Owner)* And a Bloom pilot's
wing beacon (a navy's tech, today worn as overgrown navy ships) becomes a **spore call** that brings creatures.

The navies grieve their dead; the Bloom regrows. That is the theme.

## The design

### 1. Who is in it

- **Members are creatures, each named** *(My call)*: a name from a small Bloom-flavoured pool (one or two syllables,
  wet and sharp: Thresh, Sisk, Vael, Mott, Quill...), drawn from the member's seed, and a **temperament** that stands
  for a navy pilot's habit (§4 below).
- **Kinds** *(My call)*, from the existing creatures, each flown friendly on its own AI as 4b's called ships are
  (`makeShip friendly`, the hostile nearest as quarry, never a boss's fenced ship):
  - **skimmer** (the Bloom's fighter: fast, acid darts) — the first you get;
  - **veilwing** (veiled, rakes a target's hull and shoves it);
  - **needlefin** (a nipping run through its prey);
  - later kinds, gated by rank: **mimic** (lies in ambush as a boulder on a surface, a rock in space) and **jelly**
    (slow; its sting eats shields). The builder may hold either back if its AI cannot fly well on your side.
- **How many** *(My call, owner-approved "up to 3 at first")*: the brood holds **3** at first, a 4th from rank 3, a
  5th from rank 9. **How many fly with you** follows the navies' squadron slots exactly (ranks.js `squadSlots`: 2,
  3 from rank 3, 4 from rank 9), so the squadron's sizing machinery carries over. You pick who flies, as the
  squadron is picked; the rest wait in the brood.

### 2. Getting them

- **Your first** *(My call)*: a skimmer hatchling joins the first time you fly for the Bloom, free.
- **Seeds in the Shop** *(My call)*: the Bloom's side category (the Shop's "Your side") sells a seed per kind,
  rank-gated like the gear (skimmer rank 1, veilwing rank 2, needlefin rank 3, mimic rank 5, jelly rank 7: the
  builder's). A seed hatches between runs into a named hatchling of that kind. Refused when the brood is full.
- **Seed drops** *(My call)*: rarely, a wreck you kill leaves a seed pod among its drops (the drops system's own
  odds, small: about one a run at most). Picked up, it hatches at the run's end; if the brood is full it pays its
  credit value instead.

### 3. Growing: feeding

- **Stages** stand for the navies' tiers *(My call)*: **hatchling** (rookie), **grown** (regular), **elder**
  (veteran). Each is tougher and hits harder; the look grows with it (bigger, brighter veins, an elder's crest).
- **Food is experience** *(My call)*: a kill by the creature feeds it; a wreck that dies within its reach while it
  hunts feeds it a little (it eats); a sector flown alive feeds it a little. Thresholds as the pilots' `TIER_XP`
  (4 to grow, 12 to an elder), so the harness's tier fire model applies first and is re-measured for creatures.
- Its record is kept as a pilot's is (kills, sectors flown, times fallen), for its dossier.

### 4. On your wing

- They fly as squadron mates do, on the wing system (`wing.js`), with no orders. *(Owner: no wingman orders.)*
- **Temperaments** *(My call)*, each the creature's take on a navy habit, so the existing wing code carries them:
  **ravenous** (hunter: your target first), **territorial** (guardian: whatever is shooting at you), **skittish**
  (jinker), **relentless** (stubborn: never breaks off), **clinging** (wingmate: stays close), **spiteful** (grudge).
- **Where they fly** *(My call)*: in **every sector a Bloom pilot flies**, down to a planet's surface and back (as a
  mate does through `foldLeg`), because a Bloom pilot flies solo raids only. The waves are sized up to answer them as
  the navies' squadron sectors are (sectormix.js `MATE_ROOM`, `VETERAN_WAVE` and their kin, re-measured for creatures):
  the brood helps, never carries.
- **Fused?** Never: they are the Bloom's own. A rider never takes one.
- **Radio** *(My call)*: they do not speak, but the comms feed shows what they do, in their manner: "Thresh shrieks:
  hurt", "Sisk feeds", "Vael is down. It will regrow." Same rate limits and stream as the squad's voices.

### 5. Falling, and regrowing

- **A member shot down leaves a seed** *(Owner: they come back in a few sectors)*. It sits out the rest of that run's
  sectors until **3 sectors have passed** *(My call)*, counted across runs (a run ending carries the count), then
  regrows.
- **It regrows a hatchling** *(My call)*: same name, kind and temperament, its stage and food reset. So losing an elder
  still costs you, and a hatchling lost costs only time. It is never gone for good.
- The dock shows a regrowing member with its sectors left ("REGROWING · 2 SECTORS").

### 6. The Brood page

- **Where** *(My call)*: the War tab's Squadron page (squadron upgrades PR) shows the Brood for a Bloom pilot, in the
  same layout: a row a member (name, kind, stage, temperament, "Fly with you" toggle, regrowing state), a dossier with
  its record and what feeds it, and the slots line. The War tab's Front page keeps saying the Bloom is not at war.
- **Upgrades** *(My call)*: the Squadron page's upgrade tracks apply to brood members as they fit (armour as "hide",
  training as "feeding", engines, and the rest the squadron upgrades build settles), at the same prices. **A regrown
  member keeps what you bought;** its loss is its stage. Built after the squadron upgrades merge (PR 3 below).

### 7. Tuned with the abilities

- *(Owner)* Rider, Wake and Shoal bring allies for seconds; the brood is your steady company. The parity rule stands
  (each Bloom rung within 5% of the Compact's or the Hegemony's same rung) **measured with a full brood flying**. If
  the bands or parity cannot hold with both, **the abilities' numbers come down** (duration, count, cooldown), not
  the brood's, and the builder records each change.
- What the abilities bring and the brood share the field's free room the same way (neither holds a wave open).

### 8. The spore call

- *(Owner)* For a Bloom pilot the Shop's consumables sell a **spore call** in place of the **wing beacon**
  (`arsenal.js beacon`): thrown, it bursts and calls **two wild creatures** (skimmers, veilwings or needlefins, drawn
  on their own stream) that fight beside you for **40 s** *(My call: the beacon's numbers)* or until killed, then
  scatter. They are not brood members: unnamed, they never feed, and they leave nothing behind.
- Same price, slot and refusals as the beacon; the harness counts it as it counts the beacon. A navy pilot's Shop is
  unchanged. A wing beacon already held by a pilot who switches to the Bloom becomes a spore call.

## Left to the builder

Every number not given; names pool; each kind's toughness and fire by stage; seed prices and drop odds; feeding
amounts; the regrow look; the brood's look by stage (on each creature's existing model); how the brood fills a
surface's fliers' places; save migration.

## The harness

- The brood is modelled as the squadron is (`MATE_FIRE`, `MATE_PRESENCE` per stage), measured in the sim per kind,
  since a veilwing's rake and a skimmer's acid land differently from a navy mate's guns.
- Every band holds for a Bloom pilot with a brood of each size and every mix of stages and kinds the slots allow, in
  every kind of sector a Bloom pilot meets, with each of the six abilities fitted. Use an exhaustive check over the
  mixes, as the squadron upgrades build learned to (its breaches hid in mixed squads the band tests did not list), and
  add the worst mixes as permanent band tests. Never loosen a band; if one cannot hold, stop and report.

## PR order

1. **The Brood**: members, kinds (skimmer, veilwing, needlefin), stages, feeding, flying in every sector, falling and
   regrowing, the Brood page (picker and dossier, no upgrades), the radio lines, the harness, the abilities re-tuned
   if they must be. Needs: the squadron upgrades PR (the Squadron page) merged first.
2. **The spore call** (small; could ride with PR 1 if the builder prefers).
3. **Seeds and drops, mimic and jelly, brood upgrades** (after PR 1, reusing the squadron upgrades' tracks).

Semver: minor each.

## Calls for the owner to check

- The regrow time: 3 sectors.
- A regrown member restarts as a hatchling but keeps bought upgrades.
- The brood flies in every Bloom sector (the waves grow to answer it).
- The abilities, not the brood, come down if the two together break a band.

## Built: PR 1, the Brood

### What had gone stale, and what was built instead

- **Who flies them (§1 against §4).** §1 flew each on its own AI "as 4b's called ships are"; §4 as squadron mates.
  Built as §4: wing ships (`src/sim/broodwing.js`), so they have `wing.js`'s habits, the squadron's wait for your
  first shot and hunting by turns (`pairs.js`, added since this spec), and its downing.
- **Their attacks.** A veilwing does not rake and a needlefin does not nip: all three spit acid with the wing's
  flying, each in its own rhythm (needlefin quick, veilwing slow and heavy) and the same damage a second.
- **How you get three (§2).** Only the first skimmer was free and the rest came with seeds, which are PR 3. Until
  then a brood starts with one of each kind, two picked. The 4th and 5th members wait for seeds.
- **Food (§3).** `TIER_XP`'s thresholds (4, 12), fed once a sector flown alive and twice if it ate there (a kill of
  its own, or an enemy's wreck within 300 while it has prey). Food per kill would have made an elder in one
  sector. In scripted flights every creature ate every sector, so it is in effect 2 a sector: grown after 2, elder
  after 6.
- **Capital raids.** The brood stays out, as a squadron does: a raid's gun-track floor has 0.006 to spare, and
  any brood broke it.
- **The third creature.** Three hunt one at a time (`pairs.js`, the navies' rule too) against larger waves than two
  meet, so the third slot makes a sector a little slower, not faster (scripted: good hands, sectors 8 and 12, about
  137 to 160 s). Left for the owner.
- **Relentless** is the one temperament that never breaks off hurt; the others do, as pilots do.
- **Falling (§5).** Three sectors, as decided (pilots shot down now sit out runs; creatures do not). The sector it
  falls in is not one of the three. Sectors you do not clear do not count.
- **Between legs.** A creature is not carried: it comes to each sector and planet leg whole.
- **Calling home, grudges, trust, memory (radio PRs, hangar command PR 1).** None apply: creatures do not speak, and
  a Bloom pilot has no capital to call them to (the Hive-ark, built since, is only ever raided). Their lines
  are comms news.
- **The war tab.** The Squadron page built since (and its upgrades) is the Brood page for a Bloom pilot, with no
  upgrades yet.
- **Beacon.** A brood takes none of the wing's four places, so the beacon works as before.

### Balance

- A creature's gun does about 36 damage a second at grown (0.75 of it hatchling, 1.25 elder).
- Waves are larger with a brood: 1 creature 9.6%, 2 20%, 3 27.5% (`BROOD_WAVE`).
- Enemies weigh their distance to a creature six times over (`BROOD_SHY`), so one is their quarry only at a tenth of
  your distance: with the wing's usual
  draw, the Bloom's gun tracks fell under their floor. The result: in scripted flights creatures almost never fall.
- A brood's kills pay in full, as a squadron's.
- **Regrow came down** (the owner's ruling: the abilities, not the brood): 17% to 20% of the hull, from 20% to 25%.
  It broke the gun tracks' floor in a border with a brood. It applies with or without one flying.
- The model: `BROOD_FIRE` in `tests/curvekit.js`; every size and mix of stages against every band, plain, with
  each ability, each gear fit and the Arc caster (not gear and an ability together), in `tests/broodbands.test.js` (kinds are alike to the model).

### The look pass

- The three kinds are drawn by `src/render/creature.js` in place of their plan's parts (the plan still sets size, guns
  and hit shape): one mesh and draw call each, within the plan's radius, moved on the GPU. The flesh's noise, cells and
  skin grain are the Hive-ark's (`src/render/flesh.js`).
- Wild ones wear the same bodies in their own dark palettes, lit a little more than before. Wild needlefin shoals are
  still the instanced fins: unchanged.
- Stages (your own only; wild ones are drawn grown): hatchling swollen, short-winged, big-eyed and plain; grown striped,
  tipped and lit; elder horned or spined, scarred, its wing notched, trailing tendrils.
- A creature swallows on its own kill, or on an enemy's wreck within 300 while it has prey (read from the sim, which is
  untouched).


## Built: PR 2 and 3, the spore call, seeds, the mimic and the jelly, upgrades

One PR. Where this differs from PR 1's section above, this is what the game does.

### Rulings

- **A save from PR 1** keeps its three creatures and their records, whatever your rank. A brood holds 3, a 4th from
  rank 3, a 5th from rank 9, so such a pilot buys a seed only once there is room, of any kind, a second of one included.
- **A new Bloom pilot** starts with one skimmer. Seeds need rank with the Bloom, the skimmer's rank 1.
- **Seeds** cost 500, 700, 900, 1300 and 1700 (skimmer to jelly), at ranks 1, 2, 3, 5 and 7.
- **Seed pods.** 1 in 400 of the kills that can drop something, one a sector at most, none more while the run holds
  one, of a kind open at your rank. They hatch as the run banks, a death included; with the brood full one is sold for
  its seed's price.
- **The mimic** flies at your side as the others do, shut: nothing hunts it until an enemy is within 250, when it
  opens and fires. It does not wait on a planet's ground as a boulder.
- **The jelly** flies at three quarters of your pace, its sting energy.
- **Only your own mimic and jelly are drawn as animals.** Wild ones are unchanged.
- **Upgrades**, at the squadron's prices: feeding (training: 1250 to grown, 4650 to elder), hide (armour: 15% hull a
  level, to 5) and regrowth (field medic: a sector less a level, to 3). A wing kit and an ejection seat have nothing to
  act on in a creature.
- **Spore call:** two creatures on their own draw, each as tough as a beacon's wingman. Across a planet's legs, two
  fresh ones come for the time left, unless all were shot down.
- **Reset progress** keeps your creatures and their food; bought hide and regrowth go.

### The two faults of PR 1

- **Falls.** Enemies weigh their distance to a creature 5 times over (was 6), and more than two creatures draw less
  than one each (`BROOD_HEED`); their hull is about halved. Scripted average hands: 0.35, 0.50, 0.46 and 0.44 falls a
  sector with 1 to 4 flying (PR 1: 0.07 or less). Skimmers fall most.
- **The third creature.** Three now hunt two at a time (`pairs.js`, the brood only). Mean sector for average hands with
  0 to 4 flying: 357, 247, 197, 189, 183 s. Good hands: 225, 159, 139, 143, 141 s: the third is still 4 s slower than
  two for them.

### What it cost

- Waves with a brood: 12%, 23%, 27%, 27% larger (`BROOD_WAVE`).
- A creature's gun by stage is now 0.86, 0.9, 0.94 (was 0.75, 1, 1.25): the bands left no room for an elder that hits
  much harder. An elder's edge is mostly its hull. Three spit at 0.94 and four at 0.85 (`BROOD_VOLLEY`).
- Share of the kills, 1 to 4 flying: average 22, 36, 38, 38%; good 13, 27, 26, 27%. The most is no higher than PR 1's
  (38.5% and 28.8%); three flying take more than PR 1's three did (33% and 22%), as the third now hunts.
- With one creature a sector is slower than in PR 1 (247 s against 214), as it now falls.


## Built: the stages count

The fault in the build above: the waves were sized by the number flying alone, so one size had to suit hatchlings and
elders, and the stages' fire was flattened to 0.86 / 0.9 / 0.94 to fit inside the bands.

### Rulings

- **Waves go by what the brood is worth** (`broodWave`): the number's size (`BROOD_WAVE`, unchanged) plus
  `ELDER_WAVE` of that number times the brood's mean share (hatchling 0, grown a half, elder 1).
- **Fire by stage is 0.86 / 1 / 1.22**: an elder deals 1.42 times a hatchling's damage a second. Hatchlings are
  unchanged, to the last bit of a flight.
- **The waves grow little**, as much as the bands leave room for. Over hatchlings: none with one creature; grown about
  1% and elders 2 to 2.6% with two to four. In whole ships that is a ship more in some waves. One creature has no
  room: any more ships and its sector 12 attrition passes the ceiling.
- **The share of kills went up with elders** (below). The old peak and an elder that clearly outfights a hatchling
  cannot both hold; the spread was kept. The owner's to overrule.
- **The model's creature fire follows the stage's** (`BROOD_FIRE`, 1.05 times it, as before).
- **The brood's band tests are a file a kind of sector** (`tests/broodbands-*.test.js`): a brood's waves now differ by
  mix, and one process keeping them all ran out of memory. Every check is the same.
- **At home too.** The Hive-ark's home sectors (merged while this was built) are held the same way, a file for each
  navy attacking (`broodbands-home-*.test.js`), with the ark and without.

### Measured

`tests/tools/broodfeed.mjs`, sectors 5, 8 and 12, seeds 1 to 96 (288 flights a cell), against the same tool on main.
The flights are solo sectors, flown before main's Hive-ark at home and orders from the bay were merged in; home
sectors were not flown.
Clear is the mean in seconds (a sector not cleared counted as 300). Falls are a sector's. Share is of the kills.

| Hands, brood | Clear before → after | Falls after | Share before → after |
|---|---|---|---|
| average, 1 h / g / e | 223 / 216 / 217 → 223 / 211 / 200 | 0.32 / 0.24 / 0.26 | 20 / 21 / 22 → 20 / 23 / 27% |
| average, 2 | 196 / 191 / 183 → 196 / 186 / 167 | 0.49 / 0.47 / 0.34 | 34 / 34 / 36 → 34 / 36 / 41% |
| average, 3 | 194 / 185 / 183 → 194 / 181 / 170 | 0.69 / 0.48 / 0.37 | 35 / 35 / 36 → 35 / 38 / 42% |
| average, 4 | 182 / 180 / 175 → 182 / 176 / 164 | 0.72 / 0.56 / 0.52 | 36 / 37 / 37 → 36 / 39 / 42% |
| good, 1 | 156 / 154 / 151 → 156 / 149 / 143 | 0.16 / 0.16 / 0.12 | 14 / 14 / 15 → 14 / 16 / 18% |
| good, 2 | 143 / 140 / 138 → 143 / 136 / 129 | 0.32 / 0.23 / 0.20 | 23 / 26 / 27 → 23 / 28 / 30% |
| good, 3 | 146 / 142 / 139 → 146 / 139 / 136 | 0.42 / 0.29 / 0.25 | 25 / 26 / 26 → 25 / 27 / 31% |
| good, 4 | 142 / 141 / 139 → 142 / 139 / 131 | 0.34 / 0.33 / 0.23 | 25 / 26 / 27 → 25 / 28 / 31% |

- **Feeding never makes a sector worse.** Against the same number of hatchlings, paired by sector and seed (two
  standard errors): a grown brood clears 3 to 13 s sooner (±3 to 6) and an elder one 9 to 30 s sooner (±3 to 7), and
  you lose no more hull and shield in either.
- **A third and fourth creature** are nowhere slower by more than the spread but for elders flown by good hands: three
  clear 7 ±3 s slower than two.

