# The difficulty curve: later sectors that a full upgrade can clear

Designed 2026-11-24, from the owner's review. **Approved by the owner as written on 2026-11-24.** Each choice is
marked *(Owner)* when the owner made it and *(My call)* when the designer did; the designer's calls, gathered at the
end, were approved with the document. One small PR.

## Intent

The owner's words: "on harder levels, its super hard to clear sectors even with maxed out everything."

The owner asked whether to add more upgrade levels. The recommendation was to fix the enemy curve from the root
instead, and the owner asked for this design. *(Owner)*

**Assumption:** "harder levels" means the later sectors of a run. There is no difficulty setting in the game; a run
gets harder only as its sector number rises. *(My call)*

**What the code does today** (`src/sim/run.js`, `src/sim/world.js`, checked with a node script over `planWaves`, 300
seeds and the five environments):
- **Enemy toughness:** `difficulty(s)` multiplies enemy hull and shield by `1 + 0.12 (s − 1)` (`HULL_STEP`, capped at
  2.5× by `HULL_CAP`) and enemy damage by `1 + 0.06 (s − 1)` (`DAMAGE_STEP`, capped at 2× by `DAMAGE_CAP`). The caps
  are reached only at sector 14 and sector 18, so in any real run both keep climbing. Bosses and their parts take the
  same hull multiplier.
- **Enemy numbers:** `waveSize(s, w) = min(18, round(4 + 1.2 (s − 1) + 1.5 w))`, with `waveCount` 2 waves in sector
  1, 3 in sectors 2–3 and 4 from sector 4. A sector's waves add up to 10 in sector 1, 50 in sector 6 and 58 in sector
  8 (wave units: a gunboat counts 2 and a needlefin shoal 3, so 47 and 55 ships), and keep rising.
- **Enemy total hull:** by count and multiplier alone, sector 8 holds about 11× sector 1's (58 × 1.84 against 10). The
  mix gets tougher too (gunboats, frigates and shield drones from sector 4, elites from sector 4 at up to 60% a wave by
  sector 7), so the waves' real total is about 16× sector 1's by sector 8 and 23× by sector 12. On top come the elites'
  kits, the creatures, the hostile satellites and the boss.
- **The field is capped:** at most `MAX_ENEMIES` (8) fly at once. So a bigger wave doesn't hit harder at any moment;
  it keeps a full field firing at you for longer, while each shot hits harder. Later sectors are hard by **attrition**.
- **The player maxes out:** the pulse blasters at level 5 deal about 2.4× level 1's damage per second (rate 8 → 12,
  damage 10 → 16). Hull level 5 gives +60% (`TRACKS.hull`, +15% a level), and the standard shield at level 5 holds 80
  against 50. So a fully upgraded Wayfarer has about 2.4× the guns and 1.6× the hull and shield of a new one, and then
  stops, while the enemy keeps growing every sector.

## Goals

1. **A fully upgraded player clears every sector in a few minutes.** *(Owner)* The bands hold this through sector
   12 and, more loosely, through sector 15. Past that the curve keeps rising slowly to its caps, so a run still ends
   somewhere. *(Owner: how deep)*
2. **Wave sizes stop growing past about sector 6.** *(Owner)*
3. **Hull growth halves after sector 6.** *(Owner)*
4. **Later sectors still get harder, through their mix:** more elites and more creatures, not more of everything.
   *(Owner)*
5. **Measured, not guessed:** a node test harness tallies each sector against a maxed player and holds it inside
   bands this design defines. *(Owner: the harness; My call: the bands.)*

## Non-goals

- **More upgrade levels.** The owner's question, answered no: see Approaches. *(Owner)*
- **Changing sectors 1–6.** Every number up to sector 6 stays as it is today. *(My call)*
- **A difficulty setting.** One curve for everyone. *(My call)*
- **Retuning roles, bosses or items.** Only the sector curve changes.

## Anti-goals: failures even if everything works

- **Later sectors that feel the same.** A flat curve takes away the reason to go deeper. The curve still rises past
  sector 6, more slowly and by its mix.
- **A curve that upgrades no longer matter against.** A ship with no upgrades should still struggle in sector 8.
- **A wall at one sector.** No sector should be a sudden step up from the one before.
- **Tuning by feel alone.** If the harness and play disagree, the harness's model is fixed, not ignored.

## Constraints

- **The sim stays node-testable;** the harness is a node test under `tests/`, reading the real `planWaves`,
  `difficulty`, `ROLE_STATS`, `bossParts` and `ITEMS`, with no DOM or WebGL.
- **One curve function:** everything that scales with the sector keeps reading `difficulty(s)` and `waveSize`. The
  allies design's wingmen and freighter grow at half `difficulty`'s rate, and bosses take its hull multiplier, so they
  follow the new curve with no change of their own.
- **Seeds:** the waves of sectors after 6 change for every seed. Runs are not saved mid-route, so nothing stored
  breaks, but a known seed's later sectors change once this ships.
- **A CHANGELOG `[Unreleased]` entry** under Changed, and the README if it describes the curve. **Semver:** a
  **patch** bump by the rules (a balance fix, no new feature, no save change), though its effect on play past sector 6
  is large enough to mention in the release notes.

## Approaches

- **A. Fix the enemy curve from the root, picked.** *(Owner)* The cause is an enemy curve with no ceiling against a
  player curve with one. Bound how the enemy grows, and move later difficulty into the mix, which also makes later
  sectors more varied rather than just longer.
- B. More upgrade levels (6–10 on every track and item). It treats the symptom: the enemy keeps growing by about 15% a
  sector past sector 6, so any new player ceiling is overtaken a few sectors later, and it lengthens the grind for
  everyone.
- C. Stop all growth at sector 6. Simple and clearable, but sector 12 then plays like sector 6, which is the first
  anti-goal.

## The design

### The curve *(Owner, the shape; My call, the constants)*

- **Wave sizes stop at sector 6:** `waveSize(s, w)` reads `min(s, CURVE_TOP)` with `CURVE_TOP = 6`, so from sector 6
  every sector's four waves are 10, 12, 13 and 15. The elite twist's wave (`ELITE_SHARE` of its wave's size) stops
  with them.
- **`MAX_WAVE` (18) is deleted:** with sizes stopping at 15 it can never bind, so it would be dead code.
- **Hull growth halves after sector 6:** `difficulty(s).hull` is `1 + 0.12 (min(s, 6) − 1) + 0.06 max(0, s − 6)`,
  1.6× at sector 6, 1.72× at sector 8, 1.96× at sector 12. `HULL_CAP` stays as a bound for very long runs; it is now
  reached at sector 21.
- **Damage growth stays as it is,** unless the harness shows the late sectors over their band; then the builder halves
  `DAMAGE_STEP` after sector 6 too, the same way, and records it in the PR. *(My call: the third lever, see "What the
  model says".)*
- **The mix carries the rise** *(Owner: more elites and creatures; My call: how)*:
  - **More elites:** from sector 7, a wave may hold a second lone elite, with odds `min(0.6, 0.15 (s − 6))`, rolled on
    the same `elites` fork just after the first, so it marks a second group's `lead` as `withLoneElite` does.
  - **More creatures:** past sector 6, each environment's creature shares in `roleMix` grow by a tenth of themselves a
    sector, up to 1.5×. The room comes from the **darts and strafers only**, not from every raider, so the heavies
    (gunboats, frigates, shield drones) stay. From sector 9, each creature's `WAVE_CAP` rises by one, so the growth
    becomes creatures and not darts (today a pick past a creature's cap turns into a dart pack). Without both, the
    builder check found the shift does nothing: it changes a sector's wave hull by −7% to +7% depending on the
    environment, and likely lowers the threat, since it would push out bolt-firing heavies for creatures that mostly
    don't fire. *(My call)*
  - Both are sized to the bands below: the harness says how far they can go. The mix shift is meant to add **threat
    more than hull**, so it makes a sector harder without making it longer.

### The harness *(Owner: the harness; My call: the model and the bands)*

A node test, `tests/curve.test.js`, with its model in a test helper beside it. For each sector from 1 to 15 it
averages over many seeds and every environment, with no twist, and works out:

- **The sector's work:** the total effective hull of its waves (hull plus shield of every group, elites at
  `ELITE_HULL`, aces at `ACE_HULL`, times `difficulty(s).hull`), and apart from it the boss's (host and parts from
  `bossParts`, averaged over the sector's `bossPool`). Brood a creature bursts into counts with its parent.
- **The field's threat:** the damage per second a full field of the sector's average mix would deal, times
  `difficulty(s).damage`. Each role's damage per second is a small table in the helper, worked out from that role's
  own numbers (a bolt role's `enemyBoltDamage` over its `fireInterval`, an act's damage over its cycle), with a share
  that hits a moving player, and elites at their kit's budget (the elites design's 1.75× at most).
- **The player:** a stock Wayfarer (every level 1) and a maxed one (Hull, Engines and Boost at 5, the pulse blasters
  at 5, the standard shield at 5). Its primary's damage per second, and its effective hull (hull plus shield).
- **Kill time:** the waves' work over the player's damage per second, and the boss's apart.
- **Attrition:** kill time × the field's threat (for the time the field is full, the waves' sizes against
  `MAX_ENEMIES`) ÷ the player's effective hull. It says how much of your hull a sector's waves cost you if you fly
  as well as the model assumes; it is an index to compare sectors, not a prediction of deaths.

**The reference** is a stock Wayfarer in sector 3: the third sector of a new player's run, which this design assumes
plays fairly today. *(My call)* Every band is a multiple of the reference's number, so the model's assumptions (the hit
share, the threat table) mostly cancel out.

**The bands** the test holds *(My call)*:

| Band | Holds |
|---|---|
| Sectors 1–6 unchanged | `waveSize` and `difficulty` are exactly today's for every sector up to 6 |
| A maxed player can clear | A maxed Wayfarer's attrition stays at most **1.5×** the reference in every sector to 12 |
| Its kill time is a few minutes' fight | A maxed Wayfarer's wave kill time stays at most **1.8×** the reference's in every sector to 12 |
| Deeper, looser | Through sector 15, maxed attrition at most **2×** and kill time at most **2.1×** the reference |
| No wall | From sector 6, each sector's maxed attrition is at most **8%** above the sector before |
| Still harder | Sector 12's maxed attrition is above sector 6's |
| The mix earns its place | With the mix shift, sector 12's maxed attrition is at least **5%** above the same sector without it |
| Upgrades matter | A stock Wayfarer's attrition in sector 8 is at least **3×** the reference |

The kill-time band is 1.8×, not tighter, because the owner's hull curve alone puts sector 12 at about 1.6× (the
builder check counted it at 1.62× with broods and lone elites), and the hull still grows 6% a sector after 6. A
tighter band would mean overruling the owner's hull rule; the in-play clock below is the real check on "a few
minutes". *(Owner)*

The test prints its table (sector, work, threat, kill time and attrition for both players), so the PR can show it.

**Wall-clock check in play:** the harness has no clock. The builder plays sectors 6, 9 and 12 in a maxed Wayfarer
(credits from Shift+C, sectors from N; the run is marked assisted, which is fine for a test) and records each clear's
time in the PR. The target is **2–4 minutes** a sector, boss included. *(Owner: "a few minutes"; My call: 2–4.)*

### What the model says

The designer's own rough model (the harness's shape, with every enemy's threat taken as equal and bosses left out of
attrition, since a boss is one target, not a full field), against a stock Wayfarer in sector 3:

| Sector | 4 | 6 | 8 | 10 | 12 |
|---|---|---|---|---|---|
| Maxed attrition today | 0.64× | 1.05× | 1.51× | 2.06× | 2.61× |
| Maxed, with the owner's two levers | 0.64× | 1.05× | 1.22× | 1.36× | 1.56× |
| Stock attrition today | 2.46× | 4.03× | 5.80× | 7.91× | 10.0× |
| Stock, with the owner's two levers | 2.46× | 4.03× | 4.68× | 5.22× | 5.97× |

- **Today** a maxed ship passes the reference by sector 6 and is at 2.6× it by sector 12, still climbing about 15% a
  sector: the owner's "super hard even maxed".
- **Wave sizes and hull alone** bring sector 12 down to about 1.6×, rising about 5–7% a sector. That is just over the
  1.5× band at sectors 11–12, because damage still grows 6% a sector, which is why halving the damage step is the
  builder's third lever (it brings sector 12 to about 1.4×).
- **The mix shift** has to fit in what is left under the band, about 8% at sector 12. The harness, with its real threat table,
  decides how far it goes.
- **Upgrades still matter:** a stock ship in sector 8 sits at about 4.7× the reference, well past the 3× band.
- **The jump at sector 4** (a fourth wave, and gunboats and shield drones in the mix) is steep for a stock ship, at
  about 2.5× the reference. It is outside this design (sectors 1–6 stay as they are), and noted for the owner.

### More headroom, later

The bands are measured without what other designs add, so each is headroom on top:
- **The ships design's gun numbers and its three gun tracks** (Fire rate, Range, Damage): maxed, about 1.35× a
  primary's damage per second. In the rough model that takes sector 12's maxed attrition from about 1.4–1.6× the
  reference to about 1.05–1.15×.
- **Consumables** (repair kits, shield cells, overcharge cells).
- **Allies** (the beacon, the patrol).

None of them is needed to clear a late sector once this lands. *(My call)*

The bands here stay as they are when the gun tracks land. The ships design's PR 2 runs this harness with a third
player (maxed, gun tracks included) to check, on its own terms, that a ship with everything bought still has a fight
in the late sectors.

## Delivery

One small PR, built before the allies design *(Owner)*, and so before the consumables design, which comes just ahead
of allies *(My call)*.

1. **The curve:** `CURVE_TOP`, `waveSize` and `difficulty` changed, `MAX_WAVE` deleted, the second elite and the
   creature shares; the harness and its bands; the played times in the PR; the CHANGELOG entry. Tests: the bands; the
   existing run, wave and elite tests updated where they pinned a sector past 6.

## Left to the builder

- The exact constants: the second elite's odds, the creature growth, and whether the damage step halves, tuned to the
  bands.
- The harness's threat table and hit share, written from each role's own numbers.
- How many seeds the harness averages over, kept fast enough for the test suite.
- Anything marked *(My call)*, changed with a ledgered reason.

## Calls the owner approved

Decided by the owner and not repeated here: fix the curve, not add levels; wave sizes stop around sector 6; hull growth
halves after sector 6; later sectors harder through more elites and creatures; a node harness against a maxed player;
one small PR before allies.

The designer's calls, approved with the document on 2026-11-24:

1. **"Harder levels" means the later sectors of a run.**
2. **Sectors 1–6 don't change at all,** including the steep step at sector 4 for an unupgraded ship.
3. **The reference** is a stock Wayfarer in sector 3, assumed fair today.
4. **The bands:** attrition at most 1.5× the reference and kill time at most 1.8× *(Owner)* through sector 12; 2× and 2.1×
   through sector 15; at most 8% a sector from 6; sector 12 harder than 6; the mix shift adding at least 5%; a stock
   ship in sector 8 at least 3×.
   - **How deep a maxed run should go** *(Owner)*: clearable through about sector 15, then the curve keeps rising to
   its caps (hull at sector 21, damage at 18), so a run still ends.
5. **2–4 minutes a sector** for a maxed ship, checked in play at sectors 6, 9 and 12.
6. **The damage step halving after sector 6** as the third lever, if the harness needs it.
7. **The mix shift's form:** a second lone elite from sector 7; creature shares growing a tenth a sector to 1.5×,
   taken from the darts and strafers only, with creature wave caps one higher from sector 9.
8. **The headroom from other designs** is not counted in the bands.
9. **Semver:** a patch, flagged in the release notes.

## Built

Built 2026-11-24 in one PR, as Delivery says. The harness is `tests/curve.test.js`, its model `tests/curvekit.js`.
Every ruling below is *(My call, while building)*, settled by the harness.

**What changed from the design's numbers:**

- **Damage holds at sector 6's 1.3×, rather than its step halving.** With the owner's two levers and the damage step
  halved, and no mix shift at all, sector 12's maxed attrition is already 1.55× the reference and the step from
  sector 6 to 7 is 8.9% (the first lone elite's odds still rise from 45% to 60% there): over two bands before the mix
  adds anything. With damage held, sector 12 is 1.36× without the mix, which leaves it its room. `DAMAGE_CAP` (2×)
  is deleted: damage now peaks at 1.3×, so it could never bind.
  - **For the owner:** this changes one clause of an *(Owner)* line. "How deep a maxed run should go" says the curve
    keeps rising to its caps, "hull at sector 21, damage at 18". The hull still rises to its cap at sector 21, so a
    run still ends, but damage no longer rises past sector 6 at all. Keeping a damage rise past 6 and the bands
    together would mean dropping the second elite, which the owner chose.
- **Creatures grow a twentieth of their share a sector, not a tenth,** still up to 1.5× (reached at sector 16, not
  11). At a tenth, with the second elite, sector 12's maxed kill time is 1.82×, over its 1.8× band.
- **The creature wave caps do not rise at sector 9.** Measured while building, the rise did what the design feared
  the growth would not: at sector 9 it added about 5% work at once and took about 1% off the threat, a step of about
  10% (a wall, over the 8% band), and with it sector 12's kill time was about 1.9×. The growth works without it.
  `WAVE_CAP` is unchanged.
- **The mix shift lengthens a sector more than it sharpens it, the reverse of the design's aim** ("threat more than
  hull"). At sector 12 it adds 7.9% to the waves' work and 1.0% to a full field's threat, 9.1% to attrition in all:
  the creatures that take the darts' and strafers' room are tougher to the pulse blasters (more hull, no light-ship
  weakness) but deal about the same damage a slot. Past sector 6 the field's threat is nearly flat (1.24× to 1.26×
  the reference); the later rise is the fights growing longer, and the kill-time band (1.78× at sector 12) is what
  bounds it. The second elite is the part that adds threat.
- **The second lone elite's odds are the design's,** `min(0.6, 0.15 (s − 6))`, rolled on the `elites` fork just
  after a wave's first roll lands, and only then: a wave holds a second only when it holds a first, never on the
  elite twist's wave, never the same group and never the ace. No draw is added to sectors 1–6.
- **Surfaces take no mix shift** (`surfaceMix` in run.js). A planet surface drops the creatures that cannot come
  there (all of them in a city; the mimics and barbshells from the fliers) and spreads their share over the rest, so
  a shift that grows creatures out of the darts' and strafers' room would have grown the heavies there instead (in a
  nebula city, all darts and strafers gone by sector 16). A surface keeps its field's mix as it is at sector 6.
- **"No wall" is read from sector 7:** each step out of sector 6, against the sector before. The step into sector 6
  (29.1% for a maxed ship: a bigger fourth wave, the first lone elite at 45%) is in the sectors the design leaves as
  they are, so it is noted for the owner beside the step at sector 4, not changed.

**The harness's model** (Left to the builder):

- **Work** is each ship's hull and shield against the pulse blasters' own matchups (`multiplier`: energy 1.5× on
  shields, 1.25× on light ships), so trading darts and strafers for creatures counts what it really costs the gun.
  A jelly's brood (`BROOD` spores, now exported from the world) counts in its wave, as its own ships.
- **Threat** is a table of each role's damage per second on the field, one cycle of its attack over the cycle's
  length, times the share that lands on a moving player (bolts 25%, a sniper's beam 50%, missiles 40%, mines 15%, a
  rammer's blast 30%, a latched leech 30%, contact and bites 50%, a jelly's ring 60%, barbs 20%), counted once a
  ship (a needlefin by its own nip). A lone elite deals 1.75× its role's. The table reads each role's numbers from the
  sim's own exports (world.js and ai.js), so a retune reaches it.
- **Attrition** sums, for each wave, its kill time times the threat of the field it keeps (its ships against
  `MAX_ENEMIES`, a shoal by its fins), over the player's hull and shield.
- **Seeds:** 120 per sector in each of the five environments, through the world's own `waves` and `elites` forks;
  the whole file runs in about half a second. Bosses are averaged over their pool and six looks each, and printed,
  not banded.
- `planWaves` takes the sector's mix shift as an option (`shift`, by default `mixShift(s)`), so the harness can
  plan a sector without it for the "mix earns its place" band.

**The numbers,** as multiples of a stock Wayfarer in sector 3 (before → after), as this build left them; the
toughness cut has since moved them a little (the note after the table):

| Sector | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|
| Maxed attrition | 1.08 | 1.33 → 1.16 | 1.57 → 1.23 | 1.90 → 1.29 | 2.17 → 1.36 | 2.47 → 1.42 | 2.74 → 1.48 | 3.02 → 1.53 | 3.21 → 1.59 | 3.31 → 1.65 |
| Maxed kill time | 1.32 | 1.54 → 1.41 | 1.74 → 1.48 | 2.02 → 1.55 | 2.23 → 1.63 | 2.44 → 1.70 | 2.60 → 1.78 | 2.77 → 1.84 | 2.84 → 1.91 | 2.84 → 1.98 |
| Stock attrition | 4.15 | 5.10 → 4.45 | 6.03 → 4.71 | 7.28 → 4.96 | 8.34 → 5.23 | 9.50 → 5.44 | 10.53 → 5.68 | 11.61 → 5.89 | 12.31 → 6.10 | 12.73 → 6.32 |

Sectors 1–6 are unchanged: checked against the old `run.js` over 43,200 plans (every environment, twist and planet
sector, with the elite and kit streams), and pinned in the harness by digests of their plans taken from the old
build. The largest step past sector 6 is 7.4% (6 to 7); the mix shift adds 9.1% to sector 12's attrition; a stock
ship in sector 8 is at 4.71×.

**Moved by the toughness cut** (the space content spec's "Owner change: toughness": the mimic, barbshell and veilwing
hulls cut, the relay and tender outside the waves): every band still holds. The reference's work falls from 919 to
855; maxed attrition at sectors 6 / 9 / 12 / 15 is now 1.07 / 1.27 / 1.44 / 1.59, maxed kill time 1.31 / 1.53 /
1.73 / 1.92, and stock attrition 4.10 / 4.87 / 5.53 / 6.11. The largest step past sector 6 is 7.1% (6 to 7); the mix
shift adds 7.3% to sector 12's attrition (over its 5% band, from 9.1%, since the creatures it grows are softer now); a
stock ship in sector 8 is at 4.63×.

**Not done in this build:** the wall-clock check in play (sectors 6, 9 and 12 in a maxed Wayfarer, 2–4 minutes
each) was not run; it is the owner's to make.
