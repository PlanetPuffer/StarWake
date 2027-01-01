# Boss odds: a boss in half the sectors, a bigger final wave otherwise, and varied planet sectors

Builds on `src/sim/run.js` (routeCards, extraCard, planWaves, waveCount, masteryGained), `src/sim/world.js` (clearWave,
the `boss` phase, a planet sector's legs), `src/sim/bosspay.js`, `tests/curvekit.js` (cost, bossSoak, sectorWaves,
sectorCredits) and the route card (`src/ui/routemodel.js`, `src/ui/route.js`, `src/ui/frontmapmodel.js`).

## Intent (the owner's, 2026-12-07)

- Today every ordinary sector ends in a boss. From now on about **half** of ordinary sectors have one (the owner's
  number "for now": one named constant). A sector with no boss ends on a **bigger final wave led by an elite**, sized
  so the difficulty bands hold; no band is loosened.
- **Route cards say which sectors have a boss**, so the player chooses. A boss sector keeps paying more.
- Planet sectors stop always going one space wave, descent, surface, orbit boss. **They vary:** sometimes 2–3 space
  waves before the descent; sometimes the sector opens in orbit and you go straight down; often it ends on the surface
  with no climb back. The orbit boss leg only when that sector has a boss.
- Objective sectors, capital raids and fleet battles are unchanged (they have no boss already).
- Not in this spec (in flight separately): bosses arriving in view but off the cursor; quieter side jets.

"Ordinary sector" below: a solo or squadron sector (attack or defence, with your capital or without), not an objective,
a capital raid or a fleet battle.

## 1. The draw

- `BOSS_ODDS = 0.5` in `run.js`, the owner's number, the only place it lives.
- **Per card, on the card's own stream:** each card (the route's own and a rank's extra) draws whether it has a boss
  from `createRng(hashSeed(run.seed, 'boss odds', k, route, index))`, one `chance(BOSS_ODDS)` as its first draw (PR 2
  draws the planet flow from the same stream after it, §4). The boss's role is still drawn as today (`rng.pick(bosses)`
  on the route stream, `rng` on a rank card's), so no other draw on any card shifts; a card without a boss carries
  `boss: null` and keeps nothing of the role it drew.
- Every card draws, whatever its mix; only an ordinary card's result means anything (a raid's, a battle's or an
  objective's boss never comes, as now). A card turned to solo by `keepObjectives`, or to a battle by `offerBattle`,
  keeps its draw.
- **Never three boss-less sectors in a row** (the coordinating session's proposal): the run keeps `bossless`, the
  ordinary sectors flown in a row with no boss. A boss sector, a capital raid or a fleet battle resets it to 0 (each
  ends on a capital or a boss); an objective sector leaves it as it is. When `bossless` is `BOSSLESS_MAX = 2`, every
  ordinary card of the next draw has its boss (the odds draw still made, then overruled, after `offerBattle`).
- **Sector 1 keeps its boss** (createRun unchanged): it has no card to choose from, and it is where a run first meets
  one.
- The "none repeats the boss just flown" rule stands; after a boss-less sector it filters nothing.

## 2. The final wave (a boss-less ordinary sector)

- `planWaves` gains `finale` (default false). With it, the **last wave's size is `FINALE_SCALE` times** what it would
  be (`Math.round`, after the squadron and escort weights), and the wave is **led by an elite**: if no lone elite came
  to it by the odds (`eliteRng`), one is added with `withLoneElite` on a fork of its own (`eliteRng.fork('finale')`, or
  `createRng` of the waves' seed forked `finale` where there is no `eliteRng`), before kits are drawn so it carries
  one. From sector 1, not only from ELITE_FROM: it is the sector's climax.
- Without `finale` every plan is byte for byte today's: the sectors 1–6 plan digests stay pinned, and a boss sector
  measures exactly as now.
- With the **elite twist**, the finale is the elite wave: ELITE_SHARE of the finale's size, every group elite, no
  extra lead. A bounty's ace and a rogue raid still join the middle wave.
- In **Bloom-held** waves (bloomSizes) the last size is scaled the same; where the last wave holds no kit role there is
  no lead (withLoneElite already leaves such a wave alone).
- The world: `createSim` accepts `sector.boss === null`. `clearWave` on the last wave of a boss-less ordinary sector
  clears the sector at once: `payClear(0, null)` (clear and flawless bonus as any clear), the **supply drop kept**
  (`deliver(supplyKind(), 'boss')`: every kind of sector's climax delivers one; the drop is the sector's, not the
  boss's), `openGate()`. No `bossWarning`, no BOSS_DELAY.
- `waveStart` carries `finale: true` on that wave.

### Sizing it in the harness (`tests/curvekit.js`)

Today the bands measure a sector's **waves**: attrition and kill time come from `sectorWaves`; the boss enters only the
diagnostic column (`bossWork`) and a raid's cost. So a bigger final wave raises every measure of a boss-less sector,
while the boss it replaces counted for nothing. The reference curve leaves little room: a maxed Wayfarer's kill time is
1.78× at sector 12 (ceiling 2) and 1.97× at sector 15 (ceiling 2.2); attrition 1.31× and 1.44× (ceilings 1.5 and 2).

- `sectorWaves`, `wavesOf` (its memo key) and `sectorCredits` take `finale`; a boss-less sector is costed as
  `cost(s, player, { waves: <finale waves>, boss: 0 })` (no boss work or time). `bossSoak` is unchanged: it is a boss
  sector's boss.
- **Both shapes are measured, each a sector a pilot can meet:** every ceiling (clear and deep attrition, both kill
  times), the gunned floor, the upgrades floor, "sector 12 harder than 6", the mix shift (≥ 2.5% on the reference, the
  per-side 2.5% over the sector mix), and every parity check (refits, gear, abilities, the Bloom's against the navies',
  each within 5%) run on the boss shape (today's numbers, unchanged) and on the finale shape, in `curve.test.js` and
  `tests/squadbands.js` (squadron sectors, every reachable mix). The curve table gains finale columns (maxed kill time
  and attrition).
- **The step band:** within a shape (boss into boss, finale into finale) `BANDS.step` (1.08), as today. **A boss sector
  into a boss-less one is held to `BANDS.kinds` (1.23)**, the owner's figure for a change of kind (solo into an
  escort): the card names it and the player chooses it, and on the waves-only measure it reads as a step up when in
  play it is a step down (the boss it drops is more work than all the waves: 5.8× the reference against 4.27× at
  sector 12). Held to 1.08 the finale could add about 1% (sector 6 into 7 already steps 6.9%). A boss-less sector into
  a boss sector measures lower; it is held to `BANDS.step`. **The owner should confirm this** (see the end).
- **`FINALE_SCALE`**: the builder starts at **1.3** (about five more ships on sector 12's last wave of 15: roughly +9%
  of the sector's work, so about 1.94× and 2.15× kill time on the reference, under 2 and 2.2) and lowers it in steps of
  0.05 until every band above holds for every pilot and mix. **Floor 1.15:** if 1.15 with its lead cannot hold, stop
  and report; never loosen a band and never drop the lead to make room.
- Pay in the model: `sectorCredits(s, player, held, { finale: true })` counts the finale's ships and no boss pay. The
  squadron-pays-about-what-solo-does test (within a fifth) runs on both shapes.

## 3. Pay and standing

- A boss sector pays as now: `bossPay` (its kill, parts and clear share) on top of everything else.
- A boss-less sector pays its waves (the finale's extra ships and its elite at their points), the clear and flawless
  bonuses and SECTOR_CREDITS; **no boss pay and no stand-in for it**. That gap (150 to 900 credits by sector) is "a
  boss sector keeps paying more". `bosspay.js` is unchanged.
- **Mastery and standing:** `masteryGained` already counts a boss by `defeated`, so a boss sector cleared is worth 2
  and a boss-less one 1, with no code change; its comment ("a cleared sector has downed its boss") is reworded.
  `SECTOR_STANDING` (2, what a battle won is weighed against) stays a cleared boss sector's.
- A run that always takes the boss card keeps today's pace: with 2 cards at 0.5 each, 3 draws in 4 offer one (7 in 8
  with 3 cards), and the streak rule forces them after two without. Only a run that avoids bosses earns less. Ship
  milestones (a boss downed) are reached by choosing the card that names it.

## 4. Planet sectors (PR 2)

Each planet card draws its **flow** from its own `boss odds` stream, after the boss draw:

- **Opening:** `PLANET_STRAIGHT_DOWN = 0.25`: the sector opens in orbit (the player placed as `enterOrbit` places it,
  outside the atmosphere) with no space waves; the descent is open at once (`phase: 'descend'` from the start, no
  `arrive`). Otherwise **N space waves**, `PLANET_WAVES = { 1: 0.5, 2: 0.3, 3: 0.2 }`, capped at `waveCount(s) - 1`
  (sector 3: at most 2; a draw over the cap is the cap), so a planet sector's space never outweighs an ordinary
  sector's. The waves are the first N of the sector's own plan (`waveSize(s, 0..N-1)`), no finale.
- **Ending:** by the card's boss draw. **With a boss:** as today, the surface, the climb past the ceiling, the orbit leg
  and its boss, the gate. **Without (half of them):** the sector ends on the surface. Its last ground target down
  clears it (`payClear(0, null)` after the SURFACE_BONUS, the supply drop, a **gate on the surface**: in the air ahead
  of you, clear of the ground by the gate's margin and under the ceiling, inside the square arena). Until then the
  ceiling turns you back as the arena's edge does (there is no orbit to climb to). A surface planned with no targets
  clears as you arrive.
- The card carries `spaceWaves` (0 for straight down); the run and `sectorOptions` carry it to the sim, and
  `waveCount(s, { planet })` becomes `waveCount(s, { spaceWaves })`. PLANET_ODDS, PLANET_DUE and "never two planet
  sectors in a row" are unchanged.
- In PR 1 a planet card **always keeps its boss** (the odds draw made, then overruled), so PR 1 needs no surface
  ending; PR 2 lifts that.
- Planet sectors are not in the bands today (their one wave and the surface are unmeasured); the cap keeps their space
  work under an ordinary sector's of the same number, and the surface is ground sites' to tune.

## 5. What the player reads

- **Route card** (`cardLines`): a boss card's line names the boss and its pay: `BOSS · LEVIATHAN · 450 CREDITS`
  (`bossPay(role, sector)`). A boss-less ordinary card: `{ kind: 'finale', text: 'NO BOSS · ELITE-LED FINAL WAVE' }`,
  a boss-less planet card: `NO BOSS · ENDS ON THE SURFACE` (PR 2), each with its own icon. The planet line says the
  opening (PR 2): `PLANET · JUNGLE · STRAIGHT DOWN` or `· 2 WAVES, THEN DOWN`.
- **The marker on the map:** a boss card's destination button gets a boss mark (the boss icon beside its tag, and
  ` · BOSS` in its tag and aria label), so the choice reads without opening the card. A boss-less card has none.
- **HUD:** the finale wave says `FINAL WAVE · ELITE-LED` as it starts (`waveText`), and `FINAL WAVE n/n` in the phase
  line (`ELITE FINAL WAVE` with the elite twist). The arrival note of a boss-less ordinary sector adds `NO BOSS`. PR 2:
  the space leg's arrival says `CLEAR n WAVES, THEN DESCEND` or `PLANET SECTOR · DESCEND`; `DESCENT_SHUT` says `OPENS
  AFTER THE WAVES` when n > 1; on a boss-less surface the phase line drops `CLIMB TO ORBIT` (the ceiling warning says
  the ceiling turns you back) and shows `GATE OPEN` once cleared.
- **Encounters:** a boss's "places" line becomes `The boss of about half the sectors from N; the route card says which`
  (`encounterfacts.js`, the Bosses section). Nothing else there changes.

## 6. Saves and old runs

- A run is never saved mid-run (only `progress`, `loadouts` and the `lastRun` summary are stored), so nothing needs
  migrating. `progress` and the summary keep their shape.
- Seeds replay differently from PR 1 on (boss-less sectors, the finale); the build rules accept that.
- Code reading a run or a card treats `boss: null` as no boss; `run.bossless` defaults to 0 where it is missing.

## 7. PR plan

1. **PR 1, boss odds, the final wave and the card's marker** (full tier: it moves the harness): §1, §2 (with the
   harness), §3, and §5's card, marker, HUD finale text and Encounters line; planet cards keep their boss. Tests first:
   the draw (per-card stream, no other card's draw shifts, the streak, sector 1), the finale plan (size, lead, elite
   twist, digests unchanged without it), the world's boss-less clear (pay, drop, gate, no warning), both shapes in
   the bands, the card lines.
2. **PR 2, planet flow variants** (full tier: a spec's PR): §4 and §5's planet texts; the surface gate and the ceiling
   as a boundary; tests for the flow odds and cap, the straight-down opening, both endings.

Each PR adds its lines to `docs/verify-checklist.md` (the card's marker and lines, the finale's feel, a straight-down
opening, the surface gate) and a Built section here.

## For the owner

- **The step into a boss-less sector held to the kinds band (1.23), not 1.08** (§2): without it the final wave can be
  only about 1% bigger. Confirm, or say the final wave should stay that small.
- **FINALE_SCALE's floor of 1.15** (§2): if the bands cannot hold a final wave that much bigger with its elite, the
  build stops and reports rather than shrink it further.
- Rulings made here that the owner may reverse: sector 1 always has a boss; never three boss-less sectors in a row; a
  boss-less sector keeps its supply drop; no pay stands in for the boss.

## Amendment: a boss-less sector measured against its boss sector (the owner's rulings, 2026-12-07)

PR 1's build found §2's sizing could not hold: in some squadron kinds a boss sector's waves already sit at 99.8% of
the kill-time ceiling at sector 12, so any final wave bigger than today's (even the elite lead alone) broke it, and
no FINALE_SCALE down to the 1.15 floor held. The owner ruled, in two steps:

1. **A boss-less sector is measured against the boss sector it replaces, boss included,** not against the wave-only
   attrition and kill-time ceilings. The owner's words: "Yeah measure it. Worst case scenario, it's ok if the final
   wave bossless is harder. Ultimately difficulty differs between what the player's loadout is. Some might be good
   for group damage, some might be good for single boss damage." Its band: its time to clear (its waves with the
   finale, no boss) at most `BOSSLESS_OVER = 1.1` times its boss version's (its waves and its boss), from sector 2
   (sector 1 always has its boss). A boss sector keeps every band unchanged; a boss-less one keeps every other band
   (the step within its shape, back into a boss sector, from a boss sector into it, the gunned and upgrades floors,
   sector 12 above 6, the mix shift, pay, parity).
2. **Over a fleet battle, a change of kind into a boss-less sector is measured into that sector's boss version** (the
   owner's option (b)), the boss-less sector held to it by the measure above: on the waves alone the change of kind
   and the boss's absence stack (24.9% at 1.25 against the kinds band's 23%). Every other step check stands as §2
   has it. **FINALE_SCALE 1.25** (the owner's pick with (b)).

The model has no boss fire on you, so a boss version's attrition is its waves' alone: the band is the time to clear,
and a boss-less sector's attrition over its boss sector's waves is reported, not held (see Built).

## Built

PR 1 (`boss-odds`). Rulings are the builder's unless marked as the owner's.

### The draw (`src/sim/run.js`)

- `BOSS_ODDS = 0.5`, `BOSSLESS_MAX = 2`. Each card draws on its own stream (`hashSeed(run.seed, 'boss odds', k,
  route, index)`, one `chance`), after `keepObjectives` and `offerBattle` (`withBossOdds`), so no other draw on any
  card shifts (pinned: every card's role, twist, mix, territory and capital match the cards drawn with the streak
  rule forcing every boss). Every card draws; a raid's, a battle's or an objective's `boss: null` means nothing, as
  their boss never came. An ordinary card keeps its boss when it is a planet's (PR 1) or the run's `bossless` is at
  BOSSLESS_MAX.
- `isOrdinary(x)` (not a capital raid, a battle or an objective) and `bossSector(x)` (ordinary, with a boss), for a
  card or a run, shared by the route card, the map marker and the run.
- `run.bossless`: 0 at createRun; advanceRun resets it on a boss sector, a raid or a battle, adds one on a boss-less
  ordinary sector, leaves it on an objective. Sector 1 keeps its boss (createRun unchanged).

### The final wave (`planWaves` `finale`)

- The last wave `FINALE_SCALE` (1.25) times its size, after the squadron and escort weights (Bloom sizes too, at
  least 1), and led by a lone elite (`withLoneElite` on `eliteRng.fork('finale')`, or the waves' rng's) when none
  came, before kits, so it carries one, from sector 1. With the elite twist the finale is the elite wave. Without
  `finale` every plan is as before (the sectors 1–6 digests pinned).
- The world plans it for an ordinary boss-less sector that is not a planet's (`sim.finale`). `waveStart` carries
  `finale: true` on the last wave. Its clear: `payClear(0, null)`, the supply drop (`deliver(supplyKind(), 'boss')`),
  `openGate()`, no warning, no BOSS_DELAY. As a boss's arrival does, the clear waits while you are aboard your
  capital (the director's `held`), so the sector never clears and opens its gate with you still in its bay.

### The harness (`tests/curvekit.js`, `curve.test.js`, `squadbands.js`, `tools/squadmix.mjs`)

- `finaleOf(held)` marks a boss-less sector; `sectorWaves`, `wavesOf`, `armedCost` and `sectorCredits` take it (no
  boss work, no boss pay). `holdsShapes` holds a boss sector to every band and a boss-less one to `overBoss` (its
  clear over its boss version's, at most `BOSSLESS_OVER`, the owner's) and every other band; `shapesNote` reports
  both. The squadron files and the curve's own, territory, named-pilot, refit, gear and ability checks run on both.
- The plans memo is keyed by whether the pilot is a Bloom one, not by pilot (planWaves reads `you` only for that):
  the doubled memo ran a heap out at 4 GB.
- A boss-less sector's waves are never less work than its boss sector's, so a step from an ordinary sector into an
  objective or a raid is bound by the boss shape's, which those checks measure.

### Measured at FINALE_SCALE 1.25

- **Against its boss version** (time to clear, boss included): the most is ×0.456 on the reference curve and ×0.578
  over every squadron mix; a boss-less sector is about half the work of the boss sector it replaces.
- **Attrition over the boss version's waves** (reported, not held: no boss fire in the model): up to ×1.18 on the
  reference (sectors 2–3, where the lead elite joins a small final wave), ×1.08 from sector 7.
- Over a fleet battle, a change of kind into a boss-less sector on its waves alone: up to 27.2% (Hegemony, a border
  into Compact space at 8), measured into its boss version (22.3% at most) per the owner's (b).
- Every other band holds on both shapes: the squadron files' 740 checks, the curve's own. At 1.3 the mix shift did
  not (2.4% in a boss-less sector against 2.5%).
- **Pay (the owner's choice of 2026-12-07, "Pay less for extra ships"; the boss pay bands untouched).** At first a
  boss-less sector in sectors 2–5 could pay up to ×1.109 its boss sector (the boss's pay there, about 150–300 credits,
  under what the final wave's extra ships and lead paid). Now each kill in a boss-less sector's final wave pays
  `FINALE_PAY` (`1 / FINALE_SCALE`, 0.8) of its points, so the wave pays a normal wave's worth, and the lead the final
  wave was given pays as a plain ship (`finale: true` on its group, `ship.finaleLead`; world.js `pointsOf`). The ships
  it adds earn nothing more: paid a share of their own (the rest at full), a quarter left sector 2's closest within 6
  credits and a half put it 31 over. A lead the odds brought pays its elite points at FINALE_PAY. Its
  difficulty and size are unchanged. A boss sector now pays more than its boss-less one in every kind of ordinary
  sector, for every pilot, from sector 2; the closest by sector (a level 5 pilot's squadron, credits less):

  | Sector | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 10 | 12 | 15 |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Boss-less over boss | ×0.973 (43) | ×0.913 (187) | ×0.920 (316) | ×0.921 (360) | ×0.916 (455) | ×0.898 (579) | ×0.879 (715) | ×0.850 (950) | ×0.822 (1190) | ×0.786 (1542) |

  The squadron-pays-about-what-solo-does check holds on both shapes, and the boss pay bands, the bosses' share of a
  run and the economy's checks are unchanged (they price boss sectors). A boss-less sector's waves can now pay a
  little under a boss sector's waves alone (its final wave at 0.8 combos about as a normal one).

### What the player reads

- Route card: `BOSS · LEVIATHAN · 450 CREDITS` (`bossPay`), or `NO BOSS · ELITE-LED FINAL WAVE` with its own icon (a
  star over two chevrons). Map: a boss card's destination carries the boss mark and ` · BOSS` in its tag and label.
- HUD: the arrival adds `NO BOSS`; the finale starts with `FINAL WAVE · ELITE-LED` (`ELITE FINAL WAVE` with the
  twist) and reads `FINAL WAVE n/n` (`ELITE FINAL WAVE n/n`); its clear reads `FINAL WAVE DOWN`.
- Encounters: a boss's places line reads "The boss of about half the sectors from N; the route card says which".

### Debug

- L (drop to the planet surface) gives a boss-less sector a boss from its pool, as a planet sector keeps its boss in
  PR 1 (its orbit leg would otherwise have none to bring in). Shift+Z and Shift+O's "again for a plain sector" can
  now land on a boss-less one, a plain sector as any other.

## Built: PR 2 (planet flow variants)

PR 2 (`planet-flow`). Rulings are the builder's.

### The draw (`src/sim/run.js`)

- `PLANET_STRAIGHT_DOWN = 0.25`, `PLANET_WAVES = { 1: 0.5, 2: 0.3, 3: 0.2 }`. `withBossOdds` now draws each planet
  card's flow on the card's own `boss odds` stream after its boss draw (`planetFlow`): straight down, then a count of
  waves, both always drawn so the stream never shifts; the count is capped at `waveCount(level) - 1`, `level` the
  card's curve place (`curveAfter`, what its waves are planned by). Every card carries `spaceWaves` (null off a
  planet). PR 1's overrule is lifted: a planet card keeps its boss only as any ordinary card does (the streak rule).
- **Ruling:** a planet card whose twist needs a space wave (`WAVE_TWISTS`: the elite wave, a bounty's ace, an ambush's
  first wave, a salvage field, which drifts in only in waves and breathers), or an ion storm on a card with no boss (the
  storm is a space leg's: with a boss it storms the orbit leg), never opens straight down; it flies its drawn count, so
  the card's twist is met and its reward earned (from the review: an ion card straight down and boss-less paid its 40%
  for a storm never flown).
- `run.spaceWaves` (null at createRun, from the card at advanceRun); `sectorOptions` carries it to the sim, `?? 1` for a
  planet run made without it (as before). `waveCount(s, { spaceWaves })` and `planWaves({ spaceWaves })` replace the
  `planet` flag; with none planned (straight down) a bounty's ace and a rogue raid have no wave to join and are
  left out (neither is drawn on a stream another draw reads).
- A boss-less planet sector counts toward the streak as any boss-less ordinary sector does (BOSSLESS_MAX).

### The sim (`src/sim/world.js`)

- Straight down (`spaceWaves` 0 on the space leg): `phase: 'descend'` from the start, no `arrive`, no waves
  (`waveTotal` 0). The player is placed at the orbit leg's spot (`orbitSpot`, shared with `enterOrbit`), but
  **ruling:** facing along the planet's limb (level, toward the arena's middle), so the planet fills one side and a
  turn takes you down. Facing it outright dives in before the arrival is read; facing away, as the orbit leg does,
  puts it behind you. No `descent` event (the arrival says it).
- `sim.endsOnSurface`: a boss-less planet sector, on every leg. On its surface the ceiling is a boundary for the player
  as the square's edge is (`holdAtEdge`: the `boundary` event, the outward speed taken), never a way out. Its last ground
  target down (after the SURFACE_BONUS), or a surface planned with none, clears it (`clearSurface`): `payClear(0,
  null)`, the supply drop (`deliver(supplyKind(), 'boss')`), `openGate()`. Its `sectorClear` carries `surface`, the
  surface bonus paid (0 with no targets), as its line replaces the targets' on the HUD: `GROUND TARGETS DOWN · SECTOR
  CLEAR · +n` (the bonus in the sum), or `SURFACE CLEAR · …` with none (from the review: it read `FINAL WAVE DOWN`). A
  boss planet sector is as before.
- The gate on a surface: `gateRoom` holds it inside the square by GATE_EDGE, its ring clear of the ground and under the
  ceiling by GATE_RADIUS + GATE_CLEAR (and clear of what the obstacle grid holds); `findGateSpot`'s last resort
  samples the square from the ground to the ceiling. Ahead of you first, as in space.

### What the player reads

- Route card: the planet line ends `· STRAIGHT DOWN` or `· n WAVE(S), THEN DOWN` (nothing for a card without a flow);
  a boss-less planet card's last line `NO BOSS · ENDS ON THE SURFACE` (kind `surface`, its icon a ring over a ridge).
  The map marker is unchanged (a boss planet card is a boss sector).
- HUD: the space leg's arrival `PLANET SECTOR · CLEAR THE WAVE, THEN DESCEND` (one), `· CLEAR n WAVES, THEN DESCEND`,
  or `· DESCEND` (straight down), with ` · NO BOSS` for a boss-less one; a boss-less surface's arrival adds
  ` · NO BOSS · THE SECTOR ENDS HERE`. The descent marker's shut label is `descentShut(n)`: `OPENS AFTER THE WAVES`
  when n > 1. On a boss-less surface the phase line never says `CLIMB TO ORBIT`; near the ceiling it reads
  `CEILING · IT TURNS YOU BACK`; cleared, `GATE OPEN`.
- Encounters: unchanged (§5 changes nothing there in PR 2).

### Debug

- L keeps the sector's boss or its lack of one (PR 1 gave a boss-less sector one): with a boss the ceiling takes you to
  the orbit boss; without, the surface ends the sector, its gate over the ground. Its help line says so.

### The harness (`tests/curvekit.js`, `tests/curve.test.js`)

- `sectorWaves` reads `held.spaceWaves` (a planet's space leg, no finale). Planet sectors stay out of the bands; a new
  check holds a planet sector's space work under the same sector's ordinary waves (the boss sector's waves alone, boss
  left out: the lighter of the two shapes), kill time and attrition, stock and maxed, every count to the cap, every
  sector from 3 to 15, for every pilot (unaligned, each side, the Bloom) in every kind of sector a planet card can be
  (none with your capital). **Measured** at the cap: at most ×0.733 the ordinary sector's kill time (a Bloom pilot in
  open space, sector 5, 3 waves) and ×0.743 its attrition (a Compact pilot in open space, sector 5, 3 waves). No band
  touched.
