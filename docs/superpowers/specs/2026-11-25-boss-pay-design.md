# Boss pay, sized by the hangar — design

Owner request: boss fights pay far too many credits for how hard they are. The owner approved option 1 of 3:
**a boss pays about one hangar upgrade at that point in a run.** Ordinary pay stays as it is, so runs bank less, and
best scores drop a little from now on, which the owner accepts. *(Owner)*

The targets, the no-combo rule, keeping one credit rule and the generic opt-in are the owner's. The curve between the
bands, the weights, the split between the kill, the parts and the clear, and the combo ruling are the builder's
calls, recorded here.

## Where it stood (main at b32579c, rebased onto 67f485b)

Credits are `floor(score ÷ 10)`, plus 100 a cleared sector (`SECTOR_CREDITS`), chips, bounties, rescues and twist
shares, banked even on death (`run.js` `endRun`). A boss paid three ways, all in score:

- its own kill: `POINTS` 2,000 (carrier) to 4,500 (Ironmaw), times the combo of up to ×8;
- its parts, all killed: 600–2,000 points, also times the combo;
- `BOSS_BONUS` 1,000 × the sector, on the clear.

At ×1 a boss was about half of a 5-sector run's credits; inside a ×8 combo a sector-1 carrier paid about 2,400
credits against about 290 from the rest of the sector. The hangar's prices (`PRICES`, `progress.js`):

| Buys | Level 2 | Level 3 | Level 4 | Level 5 |
|---|---|---|---|---|
| An item level | 120 | 250 | 450 | 750 |
| A track | 150 | 300 | 550 | 900 |
| A gun track | 200 | 400 | 700 | 1,100 |

## The targets *(Owner)*

- **A boss's whole take** (its kill, all its parts and its bonus), in credits at ×1:
  - sectors 1–2: 150–250;
  - sectors 4–5: 400–500;
  - by sector 8: 700–900;
  - interpolated between and extrapolated beyond, with the same growth. Runs have no last sector (they go on until
    you die), so the curve must go on too.
- **Tougher bosses sit at the top of each band**, by a weight per boss in one table.
- **No combo on the boss:** neither its kill nor its parts take the combo, and no elite or ace rank applies.
- **Ordinary pay unchanged:** ordinary kills, the clear and flawless bonuses, `SECTOR_CREDITS`, chips, bounties,
  rescues and the surface bonus. Twist shares shrink on their own, since they come off the sector's score.
- **One credit rule:** credits stay `floor(score ÷ 10)`; bosses score differently, with no separate credit path.
- **Generic:** every boss role must have a weight, and a test fails if one does not.
- `BOSS_BONUS` replaced or retuned, with no dead constants left.

## Approaches considered *(Owner chose 1)*

1. **Size boss pay by what the hangar sells (chosen).** A band per sector, matched to an upgrade level, and the boss
   scores within it. Bosses stay a highlight (a level a fight) without dwarfing the sector.
2. **Scale the old numbers down by a flat factor.** Simple, but the bonus's 1,000 × the sector still outgrows the
   prices, and the combo still multiplies the kill, so the late game and the combo keep the problem.
3. **Pay boss credits apart from score.** Precise, but it breaks the one rule (credits are the score ÷ 10) that the
   run summary, the warp shop and the best score all lean on. Rejected.

## The design

### The bands *(builder's call: the curve)*

`src/sim/bosspay.js` holds the bands as anchors, `[sector, bottom, top]` in credits:
`[1, 150, 250], [2, 150, 250], [4, 400, 500], [5, 400, 500], [8, 700, 900]`.

- **The owner's bands hold at both their sectors.** A smooth curve through the middles can't: the bands are only 100
  wide, while a smooth curve rises about 85 a sector, so sector 1's bottom and sector 2's top would squeeze every
  boss into the same few credits. The hangar is tiered too (a level is a level whatever the sector), so a band per
  tier fits it.
- **Between bands it rises evenly:** sector 3 is 275–375, sectors 6 and 7 are 500–633 and 600–767.
- **Past sector 8 it keeps the growth from 5 to 8:** the bottom 100 and the top about 133 a sector (sector 10:
  900–1,167).
- **Each band is about one upgrade level:** sectors 1–2's 150–250 sits between a level 2's cheapest (120) and a level
  3's dearest (400), sectors 4–5's between a level 3 and a level 4 (250–700), sector 8's between a level 4 and a
  level 5 (450–1,100). The test reads these from `PRICES`.

`bossPay(role, sector)` is a boss's whole take there, rounded to a credit: the band's bottom plus its weight times
the band's width.

### The weights *(builder's ruling)*

*(As first built. The ladder is in eighths since the Swarm joined it: `BOSS_WEIGHT` in `src/sim/bosspay.js` has today's.)*

`BOSS_WEIGHT` places each boss in its band, 0 at the bottom and 1 at the top:

| Boss | Joins at | Hull + shield | Parts' hull + shield | Weight |
|---|---|---|---|---|
| Carrier | 1 | 1,350 | 680 | 0 |
| Dreadnought | 1 | 1,550 | 1,120 | 1/7 |
| Leviathan | 3 | 1,600 | 480 | 2/7 |
| Ringfort | 4 | 1,700 | 1,160 | 3/7 |
| Maelstrom | 5 | 1,700 | 870 | 4/7 |
| Ovarch | 6 | 1,500 | 1,040 | 5/7 |
| Prism | 7 | 1,700 | 540 | 6/7 |
| Ironmaw | 8 | 2,200 | 1,200 | 1 |

- **The order is the sector each boss joins the pool from** (`BOSS_FROM`): the game's own ladder of harder fights,
  which matches the owner's starting order. The carrier and the dreadnought both join at sector 1; the dreadnought
  ranks above by its hull and parts (2,670 to 2,030).
- **Hull alone would mis-rank them.** It puts the leviathan (2,080) and the Prism (2,240) next to the carrier. It
  misses what makes them hard: the leviathan's speed and the body segments that pass on only half a hit, and the
  Prism's mirrors, which send unguided shots back.
- **One even step apart, across all eight.** So in play the early bands are only partly used: the carrier and the
  dreadnought, all sectors 1–2 can draw, pay 150 and 164 of the 150–250, and sectors 4–5's bosses 400–457 of 400–500.
  Only from sector 8, where all eight can come, is the whole band used. Weights by each sector's own pool would use
  the band but put bosses at about 31% of a run, over the 30% ceiling (see "The pacing test"); at these weights they
  are 28.6%. *(For the owner to confirm.)*
- **A new boss opts in** by taking the place its toughness earns in this table. `spawnBoss` refuses a boss with no
  weight (`bossPay` throws), and a test lists every boss role (every boss a sector draws, every boss the Encounters
  tab lists, and `spawnBoss`'s default) and fails on one without.

### How a boss scores it *(builder's call: the split)*

**Each place pays once.** Each part is paid once, in its place, so a long fight can't be farmed (built in the
follow-up, below). A place is a socket, or one of a shattering's shard slots:
- **The Ironmaw's pulsers rebuild every 15 s** for as long as its hull stands. A rebuilt one takes its socket's place:
  once that place is paid, it pays nothing and drops nothing. Before, each paid 100 × the combo and dropped a chip as often.
- **A Prism whose shards fuse back** shatters again, into the same three places. A shard pays only if its place has
  not been paid: one killed before the fuse is not paid again, and one that fused back unkilled still pays when it
  dies in a later shattering. So the whole take is the same however many times the Prism shatters.

A kill in a paid place leaves the combo as it was, neither raising it nor restarting its window, so a rebuilt part
can't keep a chain alive either.

The pay is still all score, so credits stay `floor(score ÷ 10)`:

- **Half the pay is the clear's** (`BOSS_CLEAR_SHARE` 0.5): `sectorClear`'s `boss`, paid in full whoever finished the
  boss. This keeps the allies design's ruling that a boss the wing finishes still clears the sector in full, and a
  boss skipped by the debug key still pays the clear.
- **The other half is its kills.** The boss and its parts split it by their `POINTS`, which now only set the split:
  `spawnBoss` gives the boss a pay scale, half the pay over its own and its planned parts' `POINTS`, and each of their
  kills pays its `POINTS` times that, rounded. A boss that shatters (the Prism, since main's 67f485b) counts one
  shattering's shards too, since a fight goes through them: its last shard takes it down. A part left standing goes down unscored with its boss, as before, so
  killing the parts still pays.
- **No combo and no rank** on the boss or its parts. A wing kill of one pays a quarter of those points, as any wing
  kill does.
- **`BOSS_BONUS` is gone**: the clear share replaces it.

### The combo *(builder's ruling)*

A kill of a boss or of a part **raises the combo and restarts its window, as any kill does**, but its own points take
no multiplier. So taking the parts down keeps the chain going for the fighters, shoals and escorts that follow, and
the combo stays one rule (every kill raises it), while the boss's own pay stays at ×1.

### What a player sees

- **The sector-clear banner** ("CARRIER DOWN · SECTOR CLEAR · +…") shows the clear and flawless bonuses plus the boss's
  clear share, as it showed the old bonus.
- **The Encounters tab** shows a boss's points as its whole pay where it is first found, in points (the carrier
  1,500, the Ironmaw 9,000), not its old kill points.
- **A chip's note shows what it paid** (see below).

### The chip message

The pickup note always said "+25 CREDITS", but the Scrapper and Prospector perks make a chip pay 15 or 40. A credit
chip's `pickup` event now carries the `credits` it paid, and the note (`pickupText` in `hud.js`) shows them.

## Before and after

**A boss's whole take, in credits at ×1** (before: its kill, all its parts, the Prism's three shards and the bonus;
after: `bossPay`). Before,
the kill and the parts also took the combo, so a boss inside a combo paid far more than the "before" here.

| Boss | S1 | S2 | S3 | S4 | S5 | S6 | S7 | S8 | S10 |
|---|---|---|---|---|---|---|---|---|---|
| Carrier | 390 → 150 | 490 → 150 | 590 → 275 | 690 → 400 | 790 → 400 | 890 → 500 | 990 → 600 | 1,090 → 700 | 1,290 → 900 |
| Dreadnought | 500 → 164 | 600 → 164 | 700 → 289 | 800 → 414 | 900 → 414 | 1,000 → 519 | 1,100 → 624 | 1,200 → 729 | 1,400 → 938 |
| Leviathan | — | — | 700 → 304 | 800 → 429 | 900 → 429 | 1,000 → 538 | 1,100 → 648 | 1,200 → 757 | 1,400 → 976 |
| Ringfort | — | — | — | 855 → 443 | 955 → 443 | 1,055 → 557 | 1,155 → 671 | 1,255 → 786 | 1,455 → 1,014 |
| Maelstrom | — | — | — | — | 955 → 457 | 1,055 → 576 | 1,155 → 695 | 1,255 → 814 | 1,455 → 1,052 |
| Ovarch | — | — | — | — | — | 1,110 → 595 | 1,210 → 719 | 1,310 → 843 | 1,510 → 1,090 |
| Prism | — | — | — | — | — | — | 1,250 → 743 | 1,350 → 871 | 1,550 → 1,129 |
| Ironmaw | — | — | — | — | — | — | — | 1,450 → 900 | 1,650 → 1,167 |

**A run that clears 5 sectors** (the pacing model below; bosses at ×1 in both columns):

| Ordinary kills at | Before | Bosses' share | After | Bosses' share |
|---|---|---|---|---|
| ×1 | 6,965 | 48% | 5,079 | 28.6% |
| ×1.5 | 7,837 | 43% | 5,951 | 24.4% |
| ×2.5 | 9,580 | 35% | 7,694 | 18.9% |

After the change it banks 474, 686, 932, 1,422 and 1,564 a sector at ×1.

## The pacing test

`tests/economykit.js` models what a cleared space sector banks, and `tests/bosspay.test.js` checks it against
`PRICES` as `progress.js` has them.

- **The model:** sector `s`'s waves from `planWaves` (the world's own `waves`, `elites` and `kits` forks), averaged
  over 120 seeds in each environment it can be (sector 1: the opening three). It counts ordinary kills at a given
  combo (a lone elite at `ELITE_POINTS`, a jelly's brood, a whole needlefin shoal), the clear bonus (not flawless),
  `SECTOR_CREDITS`, the expected chips (12% of kills, the boss's and its parts' included, and every elite), and the
  boss's pay averaged over the sector's pool. It leaves out twists, bounties, rescues, derelicts, a boss's fighters
  and broods, and the flawless bonus, so it is a floor.
- **Each boss's pay** lies in its band at both of the band's sectors, rises with its weight, and each band lies
  within one upgrade level of the hangar (see "The bands").
- **Bosses are at most 30%** of a 5-sector run at ×1, where their share is greatest: 28.6%.
- **A first purchase after one or two runs** (`sector-run-design.md`, "Anti-goals"): a run that clears sector 1 banks
  about 474, and one that dies before sector 1's boss about 140, against a cheapest first buy of 120.
- **"A whole ship is two to four good runs"** (`2026-11-23-ships-design.md`, "What a ship costs to max"):
  - **It means maxing the ship**, not buying it. The line sits under the table "What a ship costs to max" (every
    track, every slot, the unlock: 17,800–21,000), and it adds up to "all six about 114,400". That is more than
    the 14,800 of a ship's tracks alone.
  - **A good run** is one that clears five sectors, the top of that spec's mid-game "3–5". It is the reading that
    fits "two to four": a run that clears three banks about 2,400 at ×1.5, so a whole ship would be seven to nine of
    them.
  - **The combo it assumed:** the spec's run figures come from the consumables design's economy, which assumed an
    average combo of 1.5–2.5 on kills. The test checks every ship at both ends of that: 2.31–3.53 runs at ×1.5–×2.5.
  - **At ×1, with no combo at all,** the dearest ship (the Mattock, 21,000) takes 4.13 runs. That is just past four.
    The other ships take 3.50–3.74. It can't be brought under four at ×1 within the owner's targets: with ordinary
    pay fixed, it would take bosses at more than 30% of the run. So the test checks the claim at the combo the claim
    assumed, and the ×1 figure is recorded here. Before this change the same model at ×2.5 put five of the
    six ships under two runs (1.86–1.98; the Mattock 2.19), so the change also brings the high end back inside the
    spec.

## Built

- `src/sim/bosspay.js` (new): `BOSS_WEIGHT`, the bands, `BOSS_CLEAR_SHARE` and `bossPay`.
- `src/sim/world.js`:
  - `spawnBoss` gives the boss its pay scale (one shattering's shards counted), and refuses a boss with no weight.
  - `scoreKill` and `scoreWingKill` score through `pointsOf`: a boss's or its part's points at its pay scale, with no
    combo or rank.
  - The director pays the clear share as `sectorClear`'s `boss`.
  - `BOSS_BONUS` is removed.
  - A credit chip's `pickup` event carries `credits`.
- `src/sim/encounterfacts.js`: a boss's points are its whole pay where it is first found.
- `src/sim/run.js`: `SECTOR_CREDITS` is exported for the model.
- `src/ui/hud.js` `pickupText` and `src/main.js`: the pickup note.
- Tests:
  - `tests/bosspay.test.js` (new): the opt-in, the ladder, the bands, the curve, the hangar levels, the 30%
    ceiling, the ship pacing and the first purchase, plus a sim test. That test takes every boss, at the sector it
    joins and at sector 8, and kills its parts and then itself (the Prism through its shards) inside a combo. Its take comes to its pay, and the
    combo keeps running for the next ordinary kill.
  - The tests that pinned the old numbers now pin the new ones: `score`, `wing`, `carrier`, `ovarch`, `prismshatter`,
    `perks`, `consumablehud` and `encounters`.

## Built: the follow-up (each place pays once)

- `src/sim/world.js`:
  - Every part has a `place` (`{ paid }`): its own, or the socket's when a socket rebuilds it. A boss that shatters
    keeps one per shard slot (`host.shardPlaces`), and each shattering's shard `k` takes slot `k`.
  - `pointsOf` pays a part in a paid place nothing, and `scoreKill` leaves the combo as it was for one. A paying kill,
    the player's or the wing's, marks its place paid.
  - A kill in a paid place drops nothing: its chip came with its first kill.
- Tests:
  - `ironmaw`: a rebuilt machine pays nothing, leaves the combo, and drops nothing however often it dies. The wing's
    kill pays a place too, so the machine rebuilt after it pays nothing.
  - `prismshatter`: shattering again, a shard pays only if its place is unpaid. A paid one pays nothing and leaves
    the combo, and the whole fight pays each place once.
