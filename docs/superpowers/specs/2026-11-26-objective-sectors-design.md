# Objective sectors: escort, defend, intercept

Three kinds of sector whose goal is not "kill the waves, then the boss": get a convoy across (escort), hold a station
(defend), catch a courier before it warps out (intercept). Each replaces the normal sector.

Builds on `2026-11-26-sides-design.md` (territory, front-line sectors), `2026-11-26-war-campaign-design.md` (the front
line) and `2026-11-23-allies-design.md` (the distress call's freighter, which is an escort in miniature).

## Why

Every sector plays the same way today. Sides, allies, capitals and the war are being built, and without other goals all
of it still plays as "kill the waves". The owner picked escort and defend ("Escort I like", "Defense could work too")
and said yes to intercept. With the war, they have a reason: you defend when your side loses ground and escort when it
pushes.

## Decisions (the owner's)

- **Escort, defend and intercept sectors.** Sabotage was passed on ("feels very easy").
- **They replace the normal sector:** no waves-then-boss alongside.
- **If the objective is lost, the sector goes on: destroy the remaining enemies.** The sector's final credit earning is
  deducted, and never goes negative.

## Approaches considered

- **Replace the sector or sit beside it.** An objective as the whole sector, or an optional side goal in a normal one
  (as the distress call is). **The owner picked replace:** the goal is the sector, so it changes how the sector plays.
- **What losing costs.** End the sector at once, end the run, or fight on for less. **The owner picked fight on with a
  deduction:** a lost objective never ends a run and never leaves a sector unfinished.
- **How they are chosen (my call).** Drawn onto route cards and marked, as twists and planets are, so you can take one
  or avoid it; or forced by the war. **Picked cards, weighted by the front line:** more defends when the line is pushed
  back, more escorts when it is pushed forward, intercepts anywhere in rival or open space.

## What gets built

### Common rules

- An objective sector is a route card, marked with its kind and what is at stake. From sector 3 (my call), at odds
  that put one or two in a run; never two running; never on a planet sector, a raid, a fleet battle or a sector with a
  twist.
- It has no boss and no ordinary waves: its enemies arrive as the objective's own attackers, sized to the sector's
  threat as waves are, and it is in the harness like any other sector.
- **Won:** the sector clears as usual and pays an objective bonus in place of the boss's pay (sized like a boss of the
  middle of that sector's band; builder's number), plus one extra standing. For the war it counts as a front-line
  sector held (defend) or a rival sector cleared (escort, intercept).
- **Lost (the owner's rule):** the HUD says so, the objective's remaining enemies stay, and the sector clears when they
  are destroyed. Then the deduction: no objective bonus, and the sector's kill earnings are cut by half (my call for
  the size), never below zero. No extra standing. For the war it counts as a front-line sector lost (defend) or
  nothing (escort, intercept).
- Partial results: an escort that saves some of its convoy pays that share of the bonus and takes that share of the
  deduction.
- You dying ends the run, as anywhere.

### Escort

- Your side's convoy (three freighters, in your side's paint, on the distress freighter's hull and health rules)
  crosses the sector along a line from one edge toward a warp point at the far side, slowly.
- Attackers of the rival that holds the space arrive in groups along the route, from ahead and from the flanks, going
  for the freighters (the quarry rules: a freighter is a ship of your side).
- Your wingmen, if the sector brings any, fly with the convoy.
- Won when at least one freighter warps out; each one lost reduces the bonus by a third.
- Found in rival territory and open space.

### Defend

- A station of your side's stands in the sector (a structure with health, in your side's look; it cannot be landed on).
  Attackers come in waves for a set time (builder's length, about that of a normal sector's waves), going for the
  station and for you.
- The station has light turrets of its own that cover the space near it.
- Won when the timer runs out with the station standing; the sector then clears once the attackers still present are
  destroyed. Lost if the station is destroyed.
- Found in your territory (it is a front-line sector, with its wingmen).

### Intercept

- A rival courier (fast, lightly armed, with an escort) warps in, crosses the sector toward a warp point and charges
  its jump there. You have until it jumps (a timer on the HUD) to destroy it.
- Its escort breaks off to stop you; mines or a rearguard cover its line.
- Won when the courier is destroyed. Lost when it jumps: its escort stays to be destroyed.
- Found in rival territory, borders and open space.

## The sector mix (the owner's, 2026-11-26)

The owner set how a run's sectors split, with the war deciding around it:

| Kind | Share | What it is |
|---|---|---|
| **Solo** | about 40% | Your ship against whoever holds the space. |
| **Squadron** | about 30% | You with a few wingmen (your squadron, when the war's lands), attacking into rival space or defending your own. |
| **The rest** | about 30% | Objective sectors (escort, defend, intercept), capital raids and fleet battles. |

- *Since changed (the owner, 2026-12-08):* squadron sectors come down to 30% of the sectors from sector 3, averaged over
  the line, which is 19% of a run; solo takes the difference, 51%. See "Built: squadron sectors down to 30%".
- These are the shares over a run with the front line in the middle. **The war ultimately decides the split** (the
  owner's): the line's position shifts it within bounds (my call for the bounds: no kind below half or above one and a
  half times its share), and decides whether a squadron sector is an attack (line pushed forward) or a defence (pushed
  back).
- This replaces sides PR 3's rule that wingmen come only in your own territory: a squadron sector can be in rival
  space. Front-line sizing (more enemies when wingmen fly with you) applies to every squadron sector.
- The objective odds above ("one or two in a run") give way to this table: the rest's 30% is shared among objectives,
  raids and fleet battles, with fleet battles and raids keeping the rarity their own designs set and objectives
  filling the remainder.
- Sectors 1 and 2 stay solo, so a run opens simply.
- It is a change to the route's draw (`src/sim/territory.js`, `routeCards`), built as its own small PR after the war's
  first PR and Bloom space have merged, since both edit that draw. The harness is re-measured over the new mix.

## Goals

- Three sectors that play differently from a wave sector and from each other: protect something moving, protect
  something still, catch something fleeing.
- Losing one stings and never ends or stalls a run.

## Non-goals

- Sabotage sectors. Objectives on planet surfaces. Objectives inside fleet battles. Named convoys or stations.

## Anti-goals

- An objective that is lost in the first seconds through no fault of the player.
- A deduction that leaves a sector paying less than nothing.
- Allies that win the objective for you.

## Constraints

- Deterministic; every new draw on its own forked stream. The harness bands hold for both playable sides. House rules
  as the sides design.

## Suggested PR order

1. The objective sector's frame (the card, no boss or waves, won and lost, the deduction, the war's count) with escort.
2. Defend.
3. Intercept.

Semver: minor each.

## Left to the builder

- Every number: odds, convoy and station health, attacker sizing, timers, the bonus.
- The station's and the courier's looks, within each side's kit.
- How the weighting by the front line is read before the war's first PR has merged (use the middle of the line).

## Built: the sector mix

Only "The sector mix" above; the objective sectors themselves are their own PRs. My rulings, as the builder, are
marked as such; nobody was there to ask.

- **Solo or squadron is the sector's own** (`src/sim/sectormix.js`). Each card carries a `mix`: `{ kind: 'solo' }`,
  `{ kind: 'squadron', role: 'attack' | 'defence', wing }`, or a special kind's `{ kind: id }` once one lands. It is
  drawn on its own stream, `hashSeed(seed, 'sector mix', sector, route)`, always three draws (the kind, the role, the
  wing of two to four); the run carries it as `run.mix` and the sim as `sim.mix`. A Brigadier's extra card draws its
  mix on its own `'rank card'` stream, after its boss.
- **Who holds the space follows from it** (`territory.js`). A defence is fought in your space against your rival; an
  attack in rival 1's space (the side at war). A solo sector's holder is drawn from the map, which has lost its
  `yours` slot: rival 1 5/14, rival 2 3/14 (open space while a side has one rival), border 3/14, open 3/14, the old
  odds without your space. *(Ruling)* A solo sector is never in your own space: your space is where your side's ships
  are, so a sector there is a squadron's defence. A territory is now `{ kind, sides }` and two draws (slot, attacker).
- **Replaced at the root (sides PR 3's rule that wingmen come only in your own territory).** Everything that read
  "your territory" as "wingmen" reads the mix: the wing's arrival, wing kills paying in full, the waves' size
  (`waveScale`), the field's room (`fieldRoom(territory, mix)`), the extra standing point (`run.squadronsCleared`,
  which replaces `frontsCleared`), the HUD's arrival line and the route card. The squadron's sizing constants moved to
  `sectormix.js` as `SQUADRON_WING`, `SQUADRON_BASE`, `SQUADRON_STEP`, `SQUADRON_FIELD`; the
  old `FRONT_*` names are gone. A Brigadier's extra card still comes when the sector you are in is your own space,
  which is now a squadron's defence.
- **The card** reads `HEGEMONY SPACE · SOLO`, `BORDER · HEGEMONY AND ROGUES · SOLO`, `OPEN SPACE · ROGUES · SOLO`,
  or for a squadron `YOUR SPACE · SQUADRON · DEFENCE` with `HEGEMONY ATTACKS · 3 WINGMEN` under it, and
  `HEGEMONY SPACE · SQUADRON · ATTACK` with `3 WINGMEN FLY WITH YOU`. The arrival line is
  `SQUADRON · DEFENCE · THE HEGEMONY ATTACKS · …` or `SQUADRON · ATTACK · INTO HEGEMONY SPACE · …`. The debug Y key
  cycles defence, attack, rival space, border and open space (the solo ones only, unaligned).
- **The shares.** `SECTOR_MIX` is the owner's 40 / 30 / 30 (51 / 19 / 30 since: see "Built: squadron
  sectors down to 30%"). *(Ruling)* "A run of ordinary length" is the war's pace
  model's: reaching sector 4 to 10, evenly (`ORDINARY_REACH`). Since sectors 1 and 2 are solo (`MIX_FROM` = 3), a
  share of a run is lifted into odds from sector 3 by the sectors flown over those drawn (49 / 35 = 1.4): a squadron
  0.42 a sector, the special share 0.42 held, solo the rest. Measured over the real route cards
  (`tests/sectormix.test.js`, 800 runs a line, either side the same):

  | Line | Solo | Squadron | Attack | Defence |
  |---|---|---|---|---|
  | −99 | 62.9% | 37.1% | 3.7% | 33.4% |
  | 0 | 69.6% | 30.4% | 15.2% | 15.2% |
  | +99 | 61.1% | 38.9% | 34.8% | 4.1% |

  Today solo takes the special share, so the middle measures about 70 / 30; once every special kind has claimed its
  part it is 40 / 30 / 30. Unaligned, every sector is solo.
- **How a special kind claims its part, with no change to the draw's shape.** `SPECIAL_KINDS` is a list of
  `[id, share]`, each share a run share out of `SECTOR_MIX.special` (together no more than 0.3). The draw's one number
  falls in the squadron's slice first, then each listed kind's in order (its share lifted as the squadron's is), then
  solo, which keeps whatever of the held share no kind has claimed. So the PR that lands capital raids adds, say,
  `['raid', 0.05]`: those sectors come out of solo's odds, no squadron's draw moves, and its cards carry
  `mix: { kind: 'raid' }`, for that PR to build in the sim and to word on the card (routemodel's `holderLines` reads
  any mix that is not a squadron's as SOLO until then). Fleet battles and raids take the rarity their own designs set
  as their share; objectives take what is left. Their own rules (no raid on a planet card and the like) are theirs to
  apply to the card. *(Ruling)* An unaligned pilot gets solo only, the special kinds included; a special kind that
  should come to one changes `drawMix`'s guard.
- **Capital raids, which landed beside this (capital ships PR 2), are not yet a special kind.** They keep their own
  draw (`capitalraid.js raidCard`, its own stream, its own odds and caps), now only on a **solo** card in a rival's
  space: a squadron's attack into the Compact's space never holds one (the capital design's "a rare solo sector").
  So today they come out of solo's share, which is where the held special share sits until claimed, and the measured
  shares above count them as solo. *(Ruling)* Moving them into `SPECIAL_KINDS` would change their odds and the
  bands PR 2 tuned around them, so it is left to the next capital PR or the objective sectors' first PR (backlog). The
  debug keys agree: Shift+Z's raid is solo, and Y onto a squadron clears a raid. Their draw is unchanged, but the
  cards it can land on did change: measured on sector 9's cards (4,000 runs, the caps applied), a Hegemony pilot meets
  one on 3.2% of cards with the line in the middle and 2.5% at either end (fewer forward, since an attack into the
  Compact's space is a squadron's and never a raid: war PR 1's "pushed forward, more raids" now runs the other way),
  an unaligned pilot on 5.4%. The capital design's "one or two a run" still holds (`CAPITAL_RAIDS_MOST`).
- **What else moved with "a solo sector is never in your own space"** *(for the owner)*:
  - **The Brigadier's extra route choice** (the rank perks' "whenever you are in your own territory", kept as
    worded: `run.territory.kind === 'yours'`) now comes only after a squadron's defence, so never from sectors 1 and
    2, and from sector 3 on a card is your space 20.7% of the time with the line in the middle, 5.6% pushed forward
    and 46.2% pushed back (it was about 30% at every sector, ±15% with the line). The owner may prefer it keyed on
    any squadron sector, which would give back its old rate; it is left as the rank design words it (backlog).
  - **An unaligned pilot's map** lost the open space that stood in for "your space": rival 1 5/14, rival 2 3/14,
    border 3/14, open 3/14 (open space was 45%), so a little less open space and its bounties, more rival space.
- **The war decides around it** (`mixOdds(line)`; *rulings, the numbers mine*):
  - the line's distance from the middle raises the squadron's share, out of solo's, evenly to ×1.25 at either end
    (`SQUADRON_SWING`): the war at an end is all-in. Its run share runs 0.30 to 0.375, inside the owner's half to one
    and a half; solo's, once the special kinds are all claimed, 0.40 to 0.325, inside its bounds too, and its odds
    from sector 3 are still 0.055 at the ends. A bigger swing would leave almost no late solo sectors once the
    specials land, because sectors 1 and 2 are already 29% of an ordinary run;
  - a squadron attacks with odds 0.5 + 0.4 × line / 100 (`ATTACK_SWING`), 10% to 90%, so both still come at the ends.
  - **Folded (the double count):** war PR 1's `LINE_SWING` moved the map's odds between your space and rival 1's
    with the line, the same axis as attack against defence. It is deleted, with `territoryMap`: the line moves who
    holds the space only through the squadron's role, and the solo map is the same at every line.
- **The war's tally** *(ruling)*: the war counts ground, not company. An attack is rival space: cleared it moves the
  line forward as any rival sector does, lost it moves nothing. A defence is your space: lost it is a front line lost,
  held it moves nothing. **`MOVES` re-tuned** to keep PR 1's campaign length: the attacks, and a solo map with none of
  your space, bring more rival space to a run, and at the old +7 a campaign took 6.7 runs on average.
  **`rivalCleared` 7 → 5, `borderCleared` 3.5 → 2.5**, `frontLost` −9 as it was. The pace model: mean 9.1 runs,
  median 9, 10th percentile 7, 90th 11, quickest 6, longest 15; a forward run moves the line 15.5 from the middle and
  7.2 from 70 on (PR 1: 8.8, 9, 16.8, 7.5). A pilot reaching sectors 1 to 4 wins 5 of 20 in 40 runs and loses none:
  a war is still lost only by front lines, which PR 2's pilots' push is to change.
- **The harness** (`tests/curvekit.js`, `tests/curve.test.js`): a sector is modelled as `held`, `{ territory, mix }`.
  Every band is measured for each kind a run can send each pilot: a squadron's defence and attack, each with a wing
  of two and of four and at every rank the harness can tell apart, and solo in rival space, a border and open space;
  for the unaligned pilot solo only. An attack measures exactly as a defence against the same rival (its waves fly
  for the same holder; who holds the space is read by no wave), so the new attack sectors hold where the defences do.
  The mix-weighted diagnostics are now weighted by the sector mix in sector 12: the mix shift adds 7.5% (Compact) and
  6.0% (Hegemony) at the middle, 7.7% and 6.3% at either end (2.5% held); refit ×1.143 and ×1.019 at the middle. A
  squadron sector pays ×0.97 to ×1.06 a solo sector's credits in sector 12 (0.8–1.2 held).
- **The squadron's sizing, re-balanced for Corporal (the owner's addition) and for what landed beside it.** An elite
  that arrives because of the rank's lift keeps the wing's count (`wing.js planWing`; see the rank perks design). The
  stronger wing first broke the gunned floor (the Compact's abilities at Corporal: 0.88× to 0.89×), which putting the
  field's base room back mended (one more enemy, the waves 1.03 + 0.03 a wingman). Then the Reaver and capital ships
  PR 2 landed on main and that sizing broke the attrition ceiling (the Hegemony on the mass driver, a wing of two:
  1.501× against 1.5×), with no wave size able to mend it (a wing of two's waves round alike from 1.06 to 1.09). The
  three bands pull three ways: the field's room is attrition's lever, a wing of two's waves the gunned floor's, a
  wing of four's waves the kill time's. *(Ruling)* **No base room on the field (`SQUADRON_FIELD` 1 a wingman, so a
  wing of four meets up to 12 at once, `MAX_FIELD`), and the waves' size mostly in the base: `SQUADRON_BASE` 0.08,
  `SQUADRON_STEP` 0.02** (a wing of two 1.12×, of four 1.16×). No band was loosened. Probed: 0.06 + 0.03 holds with
  kill time 1.997×; 0.07 + 0.02 with gunned 0.902×; 0.04 + 0.025 fails the gunned floor; 0.08 + 0.03 the kill time.
  **The squadron sectors' floors** (measured again once the Tether, #176, and the Reaver's follow-up, #178, landed),
  across every squadron sector (both sides, every gear and ability fit, every rank the harness tells apart, wings of
  two and four, attack and defence), sector 12: worst attrition 1.435× (the
  Hegemony on the mass driver, a wing of two, against the Compact) against 1.5×; worst kill time 1.996× (the Compact,
  a wing of two, against the Hegemony, a Recruit) against 2.0×; lowest gunned 0.913× (the Compact with Aegis bubble,
  a wing of two) against 0.9×. In the bands' own tests the lowest gunned in a squadron sector is 0.926×, in any sector
  0.919× (solo, the Compact in Hegemony space). The room is thin on kill time and the gunned floor at once, so the
  next change to squadron sectors (named pilots, the squadron's veterans, the waiting rank perks) must re-measure.
- **Bloom space** (the creature expansion's PR 1, merged just before this) is rival 2's slot on the solo map for a
  side pilot, and its borders the border slot: the merge keeps its rules (`bloom`, `bloomSpace`, `BLOOM_FROM`) in
  `fillTerritory` and its field room in `sectormix.js fieldRoom`. While `BLOOM_SPACE` is off that slot is open space,
  so a side pilot's solo map is rival 1 5/14, open space 6/14, a border with the Bloom 3/14. A squadron never flies
  into Bloom space: its attack is into rival 1's, a playable side's.
- **Seeds replay differently** (a new stream, new draw counts), as the house rules accept.

## Built: PR 1, the frame and escort

The frame and its first kind. Rulings marked *(ruling)* are mine as the builder; those marked *(coordinator)* came
from the build's coordinator, the owner's words quoted where given.

- **The frame** (`src/sim/objectives.js`, pure). `OBJECTIVES` holds each kind's numbers: its run share, its wing odds
  and count, its sizing by kind of space, where it is found and what it counts for in the war, won and lost.
  `objectiveCard` is the card rule; `objectiveBonus(s)` the stake; `settleObjective` the clear's pay and deduction;
  `objectiveMove` the war's mover. Defend and intercept add an entry and their own module, as escort does
  (`escort.js`), and nothing in the frame changes.
- **The card.** A kind claims its part of the special share through the sector mix's seam: one entry in
  `SPECIAL_KINDS`, `[id, share, wingOdds, wing]`. Escort's share is 0.06 of a run *(ruling: with defend and intercept
  at the same, the three take 0.18, leaving 0.12 for capital raids and fleet battles)*. Its mix is `{ kind: 'escort',
  wing }`, from the same three draws. `routeCards` keeps an objective only where `objectiveCard` allows it: from
  sector 3, never a planet card, never right after an objective sector, only in a territory the kind is found in, at
  most one a draw; it then has no twist. Any other falls back to solo. Measured over ordinary runs picking cards at
  random: 4.0% of a Compact pilot's sectors are escorts, 3.9% of a Hegemony pilot's (drawn at 6%).
- **A raid is a solo sector, at the root.** `capitalraid.js raidCard` now holds a raid only on a card drawn solo, so
  a card drawn as an escort never holds one (it was only "not a squadron's"). Before this, a raid replaced an escort's
  mix, which the raid's own test (the raid changes nothing else on the cards) caught. No fleet battle is drawn on a
  card yet; the debug keys clear each other.
- **No boss, no waves.** An escort's attacks are its waves: `planWaves` with no environment (so none of the field's
  creatures), no twist and no rogue raid, one attack a wave, sized by its space (below). The first comes at the fair
  start; the rest as the convoy passes 25% to 72% of its route, evenly. The director (`world.js directEscort`) spawns
  them as the field allows, each at a clear spot ahead of the convoy or off a flank, facing it, jumping in.
- **Won, lost, partial.** Won with any freighter through. The clear pays `round(10 × bonus × saved / 3)` in score in
  place of a boss's pay, where the bonus is a boss of the middle of the sector's band (`bosspay.js objectivePay`). The
  deduction is `floor(0.5 × (1 − saved / 3) × kills)`, where `kills` is the score this sector's kills earned, yours
  and the wing's (`sim.killScore`), so it never takes more than they did. Lost: the HUD says so, no more attacks come,
  those still out stay, and the sector clears once they are down. A won escort drops a supply as a boss does
  *(ruling)*. +1 standing for a won escort (`run.objectivesWon`, beside `squadronsCleared`). For the war a won escort
  counts as `rivalCleared` wherever it was, open space included; lost, nothing.
- **The convoy** (`escort.js`, `world.js`). Three freighters in your side's paint, each on the distress freighter's
  hull, shield and speed rules (`FREIGHTER_SPEED` 25). They fly in a vee along a route 2,800 long through the arena's
  middle, turned until it keeps clear of every body's heat. A crossing takes 90 to 140 s. Each goes through its warp
  point with a flash. **The freighter is generalised at the root:** `sim.freighter` is gone. `sim.freighters` holds a
  distress call's and a convoy's alike, built by one builder and flown by one step. Every reader reads the list: the
  quarry rules, the wing, landing, the HUD, the radar, the legend, the grudge and battle turrets, and the rider.
- **The attackers' quarry.** A freighter is a ship of your side, so the quarry rules find it as they find a wingman.
- **The wing on guard** *(coordinator)*. In an escort the wingmen hold close stations on the convoy (30 off a
  freighter's hull) and engage only what comes at it near them: an enemy within 300 of the wingman and 220 of a
  convoy freighter. No orders and no new controls: it is the sector kind's property, not the wingmen's. While a
  convoy is out an attacker weighs a wingman at `QUARRY_GUARD` 2 times its distance, so the guard does not draw the
  whole attack off the convoy.
- **A wing of at most two** *(coordinator: "an escort card is solo or a squadron of two")*. An escort's card brings a
  wing at the odds a plain sector does (0.3 / 0.7, so how often a wing flies does not change), always of two. One
  elite may come in place of two as anywhere (`planWing`). When the owner's squadron of named pilots lands, the first
  two of the squadron fly an escort.
- **The fair start** *(coordinator)*. The first attack comes only once the convoy has been under way 15 s
  (`FAIR_START`), from ahead of its lead, 650 out (`FAIR_AHEAD`), where you can meet it. Later attacks come 480 ahead
  or 450 off a flank and 150 ahead. Tested at sectors 4, 8 and 12, both spaces, wings of 0 and 2, seeds 1 to 4: with
  you idle, no freighter is lost in the first 30 s.
- **The sizing, by kind of space** *(coordinator: "one weight and field room for rival space, one for open space,
  the same for both playable sides")*. Rival space: weight 0.96 of a solo sector's waves, 4 more on the field. Open
  space: weight 1, 5 more. A wing of two adds one place on the field whatever the space (`wingField` 1), and enlarges
  the waves as a squadron of two's (1.12×). *(Ruling, after rebasing onto the Tether's new wave weight, #182)* At the
  earlier 0.95 / 5 the Compact's gunned floor in Hegemony space fell to 0.891×. No single rival sizing held both the
  Compact's gunned floor and the Hegemony's attrition ceiling in Compact space with or without a wing, because the
  waves round in whole ships:
  - 0.96 / 5 broke the Hegemony's attrition at 1.502×;
  - 0.96 / 4 broke the Compact's wing-of-two gunned floor at 0.886×.

  Giving the wing one place, the half of a squadron's room it takes guarding rather than roaming, closes the gap. The
  measured bands at sector 12 (every band holds over every sector):

  | Pilot, space | Wing | Attrition (≤ 1.5) | Kill time (≤ 2) | Gunned (≥ 0.9) |
  |---|---|---|---|---|
  | Compact, Hegemony space | 0 | 1.219 | 1.692 | 0.906 |
  | Compact, Hegemony space | 2, Recruit | 1.243 | 1.792 | 0.934 |
  | Compact, open space | 0 | 1.296 | 1.538 | 0.964 |
  | Compact, open space | 2, Recruit | 1.327 | 1.624 | 0.996 |
  | Hegemony, Compact space | 0 | 1.466 | 1.486 | 1.090 |
  | Hegemony, Compact space | 2, Recruit | 1.488 | 1.568 | 1.117 |
  | Hegemony, open space | 0 | 1.441 | 1.615 | 1.071 |
  | Hegemony, open space | 2, Recruit | 1.461 | 1.702 | 1.098 |

  The margins are what the whole-ship steps allow: gunned 0.006 (the Compact alone in Hegemony space) and attrition
  0.012 (the Hegemony with a wing in Compact space). The next change to Hegemony or Compact waves must re-measure.
  A Corporal's wing measures just under a Recruit's.
- **The step between kinds** *(coordinator; the owner's words: "And sure the difficulty jump is fine.")*. The 8% band
  is for consecutive sectors of the same kind. A step from one kind into another (solo into escort, later into defend
  or intercept) is bound by the accepted figure, at most 1.23×. `tests/curve.test.js stepBand(sameKind)` defines it in
  one place. The worst step from a solo sector of the same space into an escort the sector after is 1.178× (the
  Hegemony with a wing in open space). The capital raid's and the first border's steps in are still held to 8%,
  which they meet (backlog).
- **The harness** (`tests/curvekit.js`). `escortWaves` measures the attacks as `sectorWaves` measures waves (one
  shared `measureWaves`). The convoy's freighters beside you draw the quarry roles off you, at `CONVOY_PRESENCE` 0.7
  of the three alive through the attacks, and the guarding wing at 1 / `QUARRY_GUARD` of a ship. `CONVOY_PRESENCE` is
  the model's own assumption (backlog).
- **The anti-goals in the sim** (`tests/escort.test.js`; also measured over 8 seeds × sectors 4, 8 and 12 × both
  sides in both spaces, 96 runs a wing):
  - An idle player (parked out of the fight) loses in almost every run alone: 2 of 96 won (2%), 2 of 24 in the
    test's sample.
  - With a wing of two, an idle player loses in most runs: 16 of 96 won (17%), 8 of 24 in the sample.
  - Nobody loses a freighter in the opening: none in the first 30 s, in any of them.
  - A defending pilot wins: 24 of 24 at either wing. The pilot is a stand-in: every 0.25 s the attacker nearest the
    convoy takes half the model pilot's damage a second (level 3 at sector 4, 5 after), in its kind. It is a
    stand-in, not a flying pilot (backlog).
- **The rider never takes a freighter** *(coordinator)*: `ai.js rideable` refuses any freighter, a distress call's
  or a convoy's.
- **The HUD and the route card.**
  - The arrival line: `ESCORT · GET THE CONVOY THROUGH`, and `· 2 WINGMEN GUARD IT` with a wing.
  - The phase line: `ESCORT · n/3 THROUGH · p%`, then `CONVOY THROUGH n/3 · CLEAR THE ATTACKERS` or `CONVOY LOST ·
    CLEAR THE ATTACKERS`.
  - Messages: `ATTACK n/N · FROM AHEAD | THE LEFT | THE RIGHT`, `FREIGHTER THROUGH · n/3`, `FREIGHTER LOST · n
    LEFT`, `CONVOY THROUGH · n/3 SAVED`, `CONVOY LOST · NO BONUS · KILL PAY HALVED`.
  - The clear: `ESCORT WON · n/3 THROUGH · SECTOR CLEAR · +X` or `ESCORT LOST · SECTOR CLEAR · +X · −D`.
  - A box, a hull bar and an edge arrow for each freighter; a radar square in your side's colour; the roster's
    `FREIGHTER 1` to `3`, each with its share of the route flown (the roster's last column now carries its own
    words: `13 S` or `45%`).
  - The card: `HEGEMONY SPACE · ESCORT` (an `objective` line), `2 WINGMEN GUARD THE CONVOY`, and `3 FREIGHTERS · N
    CREDITS AT STAKE` (a `stake` line) in place of the boss.
  - Debug Shift+O rebuilds the sector as an escort in your rival's space, then with its wing, then plain. You must
    fly for a side.
- **Determinism.** The escort is planned from the sector seed's `convoy` fork: its attacks, elites, kits and sides
  each on their own sub-fork. No other draw moves, and an escort replays from its seed.

## Built: PR 2, defend

On PR 1's frame (#187), adding only what a defend needs. The rulings are the builder's unless marked.

- **The frame entry** (`objectives.js OBJECTIVES.defend`). Share 0.06 of a run, drawn out of the special share by
  PR 1's seam (`sectormix.js SPECIAL_KINDS`, defend after escort so no escort draw moves). Measured over ordinary
  runs: 3.9% of a Compact pilot's sectors and 3.8% of a Hegemony pilot's (the card rules drop the rest to solo, as
  an escort's do); at the middle of the war 3.7%. Never two objectives running; PR 1's exclusions apply (from
  sector 3, no planet, no twist, no capital raid, one a draw, never for an unaligned pilot).
- **Where it is found: your own space.** A defend's card is placed in your space whatever the map draws, as a
  squadron's defence is: a new frame field, `slot` (`objectiveSlot`, read by `territory.js drawTerritory`), so the
  attacker drawn for your space is the rival named on the card.
- **A demoted card keeps the map's slot** *(ruling, a fix to PR 1's seam)*. The card rules drop an objective to solo
  (two running, a planet, a raid's draw). A dropped defend kept the slot it forced, which would be a solo sector in
  your space, which the map never draws. The slot is now drawn once (`territory.js drawSlot`) and the territory placed
  from it (`territoryFor`): a card keeps the map's own territory beside it (`run.js SOLO_AT`), and a demoted card takes
  that. An escort, placed where the map draws, is unchanged.
- **The campaign's pace** (`tests/warpace.test.js`). Defend's share comes out of solo's, as escort's did: the mean
  campaign now runs 9.93 runs (the band is 6 to 10), so the next special kind must re-measure it.
- **Won, lost, partial** *(ruling: steps by remaining health)*. Won when the timer runs out with the station
  standing; the sector clears once the attackers still out are down. The station's health (hull and shield over
  their maximums) settles in thirds, rounded up (`defend.js stationSaved`): standing at all is a third, so a won
  defend always pays something. The frame's `settleObjective` takes it as `saved` of 3, as an escort's freighters:
  that share of the bonus, and the lost share of the deduction. Once held it stays held: the attackers still out may sink the station after
  the timer, which changes nothing of the result (*ruling, from the review*). Lost when the station is destroyed
  before then: PR 1's rule (the
  attackers stay, no bonus, kill pay halved, never below zero, no extra standing). A won defend drops a supply as a
  boss does, and +1 standing, as an escort.
- **The war** *(coordinator)*. A won defend counts as a front-line sector held, which moves nothing, as a squadron's
  defence held (`won: null`); a lost one as a front-line sector lost (`frontLost`).
- **The timer** *(ruling)*. `DEFEND_TIME` 150 s, from the sector's first step: about a normal sector's waves. One
  attack a wave of the sector (`planWaves` with no environment, no twist and no rogue raid, as an escort's). The
  first comes at `FAIR_START` 12 s, from ahead of you (you start `BESIDE` 130 from the station's middle, facing
  out), `FIRST_RANGE` 800 out from the station; the rest evenly to 60% of the time, each from a bearing of its own
  650 out, so the last leaves time to fight it. Planned from the sector seed's `station` fork, each draw on its own
  sub-fork; a defend replays from its seed.
- **The station** (`gen/shipplan.js planStation`, `world.js standStation`). An original design per side, in your
  side's kit and worn paint: the Compact's a hub with a habitat ring on spokes, docking spines and solar wings, six
  turrets over and under the ring; the Hegemony's a terraced keep with a tower, cross arms and four blockhouses,
  eight turrets. No engines; it never moves (`STATION_FLIGHT`). Not an enemy, not a capital: it cannot be landed
  on, is never in `enemies`, `wing` or `capitals`, and ships are pushed out of its hull boxes. Hull 1500 and shield
  400, grown with the sector as a wingman's (`wingGrowth`), the shield recharging 8 a second 6 s after a hit. Your
  fire passes through it, as through any ship of your side; the rival's fire, and a fenced shooter's, hurts it. A
  rider never takes it.
- **Where it stands** *(ruling, from the review)*. Always at the arena's middle, where you would start, in a clearing
  of `STATION_ROOM` 160: the field's rocks and derelicts whose surface is nearer are left out of the sector (`world.js
  kept`; they are dropped, not moved, so no other draw shifts). The middle is clear of every body's heat as the start
  is. A first build searched rings out from the middle for a spot clear of rocks; the field is dense to 900 out, so
  87% of stations stood off the middle and 28% 1000 to 1200 out, where an attack's bearing toward the near edge
  found no spot inside the arena and held back every attack after it (one defend in five lost most of its fight).
  From the middle every attack's spot (at most 800 out, stepped out to 360 more) is inside the arena.
- **Its turrets** (`world.js stepCover`, now shared with your capital's cover). One on each turret mount: a bolt of
  your side's kind every 1.4 s at the nearest enemy within 260 inside the cover's cone, 6 damage grown as the wing's
  guns are. Their kills pay nothing. *(Tuned from 5 once the station stood at the middle: see the sizing below.)*
- **The attackers' quarry** *(ruling)*. With you beside the station, the attackers first went for you nearly every
  time (97%): the quarry rules weigh you at `QUARRY_YOU` and the station at its middle. A defend's station now
  counts as you do (`ai.js QUARRY_STATION`), its distance to its hull's reach, so the attack is shared: measured, a
  quarter to two fifths of the quarry-taking attackers go for the station while you hold beside it, all of them
  while you are away.
- **The wing on guard, capped at two** *(ruling, measured)*. A defend always brings a wing (`wingOdds` 1) of two, or
  one elite in its place as anywhere. It guards the station as an escort's guards the convoy (`wing.js homeOf`,
  `guardThink`): posts `STATION_POST` 60 off its hull, engaging only what comes within `STATION_GUARD` 320 of its
  middle and 300 of the wingman. With you idle (parked out of the fight), 8 seeds × sectors 4, 8 and 12 × both sides,
  48 runs a wing, the station's turrets included: alone 3 won (6%), a wing of two 11 (23%), of three 19 (40%).
  The cap is two: from three an idle player wins far more. (Before the station stood at the middle: alone 7, two 11,
  three 22, four 22.) In the test's sample (seeds 1 to 4, 24 runs): 2 won alone, 7 with a wing of two.
- **Fair start and fair end** (`tests/defend.test.js`). Nobody loses the station in the first 40 s with you idle, in
  any of sectors 4, 8 and 12 × seeds 1 to 4 × both sides × no wing and a wing of two. A defending pilot wins 24 of 24
  at either wing size (the escort's stand-in: every 0.25 s the attacker nearest the station takes half the model
  pilot's damage a second, in its kind).
- **The sizing, by kind of space** *(ruling, tuned on the harness)*. Your space: weight 0.93 of a solo sector's
  waves, 1 more on the field, and the wing's place (`wingField` 1); the wing enlarges the attacks as a squadron of
  two's. Both playable sides alike. The harness (`curvekit.js defendWaves`) models the station beside you as
  `STATION_BESIDE` 0.75 of a ship for the quarry share (measured: 0.51 to 1.28 by sector and side) and its turrets as
  cover (`STATION_LANDED`, measured: the Compact's 1.03 bolts a second, the Hegemony's 1.6, by design: six turrets
  against eight). Only the wing of two is measured: a defend never flies without its wing. The measured bands at
  sector 12 (every band holds over every sector):

  | Pilot | Rank | Attrition (≤ 1.5) | Kill time (≤ 2) | Gunned (≥ 0.9) |
  |---|---|---|---|---|
  | Compact, against the Hegemony | Recruit | 1.238 | 1.687 | 0.937 |
  | Compact, against the Hegemony | Corporal or above | 1.235 | 1.682 | 0.935 |
  | Hegemony, against the Compact | Recruit | 1.464 | 1.467 | 1.110 |
  | Hegemony, against the Compact | Corporal or above | 1.459 | 1.463 | 1.107 |

  *The re-tune (from the review).* With the station at the middle its turrets land less (the Compact's 0.78 to 1.17
  bolts a second by sector, was 0.98 to 1.45) and it draws fewer attackers off you, and no weight at a room of 1 held
  every band: below 0.928 the same-kind step from 6 into 7 (1.081), from 0.928 to 0.935 the Hegemony's step in from
  a squadron's defence of four (1.231 to 1.251), from 0.94 the Hegemony's attrition (1.52 to 1.54); a room of 2 broke
  the attrition and of 0 the Compact's gunned floor. The station's own guns are the lever: `TURRET_DAMAGE` 6 (was 5)
  at 0.93 holds every band (7 at 0.95 and 0.97 broke the attrition). The margins are thin: the same-kind step from
  sector 6 into 7 at 1.079 and 1.080 (the band is 1.08), and the Hegemony's step in from a squadron's defence of four
  at 1.227 (the band is 1.23). Before the re-tune: The waves round in whole ships, so the step moves by rounding, not smoothly: with the
  wing of two, 0.93 and 0.95 with a room of 1 hold it, while 0.9 (room 1 or 2), 0.85 and 0.8 left it at 1.081 to
  1.084, and 0.95 broke the step in from a squadron's defence of four (1.233). Without the wing (which a defend
  never lacks) no weight from 0.8 to 1 at any room from 0 to 6 held the 6-to-7 step (1.081 to 1.087), so that case
  is not measured.
- **The step between kinds.** Your space has no solo sector, so a defend's step in is from a squadron's defence of
  your space the sector before, of two wingmen and of four: at most 1.127× for the Compact and 1.227× for the
  Hegemony (the band is 1.23).
- **The HUD and the route card.**
  - The arrival line: `DEFEND · HOLD THE STATION 2:30 · 2 WINGMEN GUARD IT` (or `AN ELITE WINGMAN GUARDS IT`).
  - The phase line: `DEFEND · m:ss · STATION n%`, then `STATION HELD · CLEAR THE ATTACKERS` or `STATION LOST · CLEAR
    THE ATTACKERS`.
  - Messages: `ATTACK n/N · ON THE STATION`, `STATION AT 50%` and `25%` (once each), `STATION HELD · CLEAR THE
    ATTACKERS`, `STATION LOST · NO BONUS · KILL PAY HALVED`.
  - The clear: `STATION HELD · SECTOR CLEAR · +X`, with `· n/3 STANDING` when not all of it stands, or `STATION LOST
    · SECTOR CLEAR · +X · −D`.
  - The station's box, hull bar and edge arrow (the freighters' marks), a radar square in its glow kept at the rim,
    the legend's mark for your side, the roster's `STATION` with its seconds left. A defend's music is a fight's.
  - The card: `YOUR SPACE · DEFEND`, `2 WINGMEN GUARD THE STATION`, `THE STATION · N CREDITS AT STAKE`.
- **The Encounters tab** *(coordinator's guidance)*: the station is a structure of your side's, not an enemy, so it
  has no entry.
- **Debug.** Shift+O now cycles escort, escort with its wing, a defend in your space against your rival with its
  wing, then plain (solo, in the rival's space). You must fly for a side.
- **Not built: picking weighted by the front line.** The design's choice above ("more defends when the line is pushed
  back, more escorts when it is pushed forward") is not built for either kind: each has a flat share of the run
  (`sectormix.js mixOdds`), as PR 1 built escort's. Weighting them moves the campaign's pace, which is near its band's
  top (`tests/warpace.test.js`), and the war's tally; it belongs with the war's tuning. See docs/backlog.md.

## Built: PR 3, intercept

On the frame of PR 1 (#187) and PR 2 (#192), adding only what an intercept needs. The rulings are the builder's unless
marked.

- **The frame entry** (`objectives.js OBJECTIVES.intercept`). Share 0.06 of a run, drawn out of the special share by
  PR 1's seam (`sectormix.js SPECIAL_KINDS`, intercept after defend so no earlier draw moves). Measured over ordinary
  runs at the middle of the war: intercept 3.6% of a pilot's sectors, defend 3.3%, escort 2.6% (never two objectives
  running, so each kind added trims the others' measured shares; see docs/backlog.md). A capital raid is a solo
  card, so the objectives' share comes out of its odds too: at sectors 8 and 12 a side pilot now meets one on about
  1.2% to 1.4% of cards, and `tests/capitalraidcards.test.js`'s floor is 0.5% (was 1%). PR 1's exclusions apply: from sector 3, no planet, no twist, no capital raid, never two objectives running,
  never for an unaligned pilot. The campaign's pace (`tests/warpace.test.js`): a mean of 9.86 runs (was 9.93).
- **Where it is found.** A playable rival's space, a border it holds (the border's first side a playable one; the
  Bloom runs no couriers) and open space, placed where the map draws, as an escort is (no `slot`). The courier is the
  holder's, in its kit and paint; in open space *(ruling)* the rogues'.
- **The war** *(coordinator)*. A won intercept counts as a rival sector cleared (`rivalCleared`) wherever it was; a
  lost one counts for nothing.
- **The courier** (`ai.js ROLE_STATS.courier`, `sidekits.js courierFrame`). An original design, a shared raider role
  in every kit: a long sealed hull with an eye forward, three dark cargo canisters racked down each flank, a tower
  aft, two mirrored pairs of engines and a jump ring astern; no guns. Light class, hull 150 and shield 90, top speed
  55, turning as a light ship. *(Ruling: "fast" is read as the clock, not its speed. It is slower than any fighter of
  yours, so a pilot who goes after it always catches it, and the 75 s decide; tougher than a frigate, so catching it
  is not the end of the fight. Its mines are its only arms.)* It flies for its warp point and holds there (within
  `WARP_HOLD` 30) charging. While you are
  within 350 it drops a mine astern every 2.5 s (the minelayer's mine). It is fenced *(ruling)*: no other side takes
  it as a quarry or hurts it, so no rival catches it for you, and it never wakes in a border. Its kill pays as a
  ship's (400). The Encounters tab has its page (51 encounters).
- **The route and the start** *(ruling)*. `intercept.js ROUTE_LENGTH` 2400 through the arena's middle, turned until
  clear of every body's heat as an escort's is (`world.js clearRoute`, now taking a length). You start `START_OFF` 450
  off the route's middle on its left, facing where it warps in: it comes toward you.
- **The clock** *(ruling)*. `INTERCEPT_TIME` 75 s from the sector's first step; at 0 it jumps wherever it is. It
  reaches its warp point well before and charges there, so the clock decides, not its flight.
- **The attacks.** One a wave of the sector (`planWaves` with no environment, no twist and no rogue raid, from the
  sector seed's `courier` fork). The first is its escort, out with it as it warps in, `ESCORT_SPAWN` × 2 behind it;
  its darts fly guard on it (as a Reaver's escorts do) until you come near it, then break off at you; a hit on the
  courier breaks them off after whoever made it, for good, as a hit on a Reaver does (`world.js breakOff`). The rest are its
  rearguard, evenly from `REAR_FIRST` 15 s to `REAR_LAST` 60% of the clock, `REAR_BEHIND` 300 behind it on its line,
  each try stepped toward the courier until clear. They wait for room on the field as a wave's groups do; once the
  courier is down or gone no more come.
- **Won, lost** *(owner: all or nothing)*. Won when the courier is destroyed; the sector clears once the attackers out
  are down, the whole bonus in place of a boss's, and a supply drops as a boss's does. Lost when it jumps: the frame's
  rule (the escort stays, no bonus, kill pay halved). The first result stands: a jump after a kill, or a kill after a
  jump, never happens. The debug skip destroys it unscored and razes the attackers.
- **The wing** *(ruling)*. At a plain sector's odds (`wingOdds` 0.3/0.7), at most two. It flies with you, not on
  guard: the courier is yours to take as a bounty's ace is (`wing.js yoursToTake`): a wingman hunts it only as your
  target or when it is shot at, and a called strike's fighters and a formation wingman's snap shots pass it by, so
  allies never catch it for you (*from the review*: the strike and the snap shots had passed by only an ace).
- **The sizing, by kind of space** *(ruling, tuned on the harness)*. Rival space: weight 1.04 of a solo sector's
  waves, field room −3; a border: 1, room 4; open space: 1.16, room −3. With a wing, `wingField` 4 more room and a
  new per-space `wingWeight` (rival and open space 0.88; a border none, so 1) on the weight, on top of a squadron of
  two's enlargement. Both playable sides alike. Why:
  - No charge draws fire and no creatures fight in rival or open space, so the field is smaller than a solo sector's
    (room below zero) for the attacks to cost what a sector does; a border's Bloom groups come in its attacks, so its
    room is positive.
  - A wing that flies with you shares your fight rather than holding part of it off, so the frame's sizing gains
    `wingWeight` (absent: 1, as an escort's and a defend's are). One weight for every space did not hold: the
    Hegemony's attrition in rival space with a wing needed 0.915 or less, the Compact's gunned floor in a border with
    a wing 0.945 or more (and with your squadron's mates flying it, 1: 0.95 left it at 0.87). In a border the Bloom's
    groups take the wing's fire as much as yours. The waves round in whole ships, so the weight moves in steps of
    about 0.05; the room is the finer lever.
  - Your squadron (the war's PR 3, #193, landed while this was built). Its mates fly an intercept's wing as an
    escort's, the attacks take the same veteran step (`planIntercept` takes `veterans`), and its mates bring room
    (`sectormix.js MATE_OBJECTIVE_ROOM.intercept` true, both sides: one more for one or two mates). Without that room
    the Compact's gunned floor fell to 0.82 to 0.88 with mates flying, in every space. `tests/squadbands.js` holds
    every band over an intercept of each space, each rank told apart and each squad of two (84 cases): at sector 12
    the worst attrition 1.468×, kill time 1.979×, gunned 0.906×.
  - The harness (`curvekit.js interceptWaves`) puts the courier in the first attack as a fenced group, its mine a
    threat every gap as if you were always within its reach.

  The measured bands, the worst over every sector, each over its band (sectors 13 to 15 held their own):

  | Pilot | Space | Wing | Attrition | Kill time | Step (≤ 1.08) | Kinds (≤ 1.23) | Gunned (≥ 0.9) | Stock at 8 (≥ 3) |
  |---|---|---|---|---|---|---|---|---|
  | Compact | Hegemony's | none | 0.816 | 0.985 | 1.069 | 1.059 | 0.910 | 4.03 |
  | Compact | Hegemony's | two | 0.826 | 0.918 | 1.071 | 1.080 | 0.930 | 3.86 |
  | Compact | border | none | 0.847 | 0.939 | 1.054 | 1.110 | 0.944 | 4.14 |
  | Compact | border | two | 0.837 | 0.984 | 1.051 | 1.099 | 0.942 | 3.89 |
  | Compact | open | none | 0.817 | 0.952 | 1.070 | 1.070 | 0.910 | 4.03 |
  | Compact | open | two | 0.871 | 0.902 | 1.072 | 1.140 | 0.981 | 4.07 |
  | Hegemony | Compact's | none | 0.978 | 0.879 | 1.069 | 1.129 | 1.090 | 4.83 |
  | Hegemony | Compact's | two | 0.992 | 0.819 | 1.071 | 1.144 | 1.117 | 4.62 |
  | Hegemony | border | none | 0.954 | 0.880 | 1.066 | 1.219 | 1.064 | 4.64 |
  | Hegemony | border | two | 0.922 | 0.917 | 1.058 | 1.183 | 1.039 | 4.26 |
  | Hegemony | open | none | 0.933 | 0.999 | 1.070 | 1.124 | 1.040 | 4.60 |
  | Hegemony | open | two | 0.973 | 0.946 | 1.072 | 1.172 | 1.096 | 4.53 |

  The step between kinds is from a solo sector of the same space the sector before; the same-kind step from sector 7
  on. The thin margins: the Hegemony's open-space kill time (0.999), its rival-space attrition with a wing (0.992),
  the Compact's gunned floor alone in rival and open space (0.910) and with mates flying (0.906), and the
  Hegemony's step in from a solo border sector (1.219).
- **Anti-goals** (`tests/intercept.test.js`).
  - An idle player loses at every wing size: won 0 of 18 alone and 0 of 18 with a wing of two (sectors 4, 8 and 12 ×
    both sides × rival, border and open space, seed 1).
  - It is never lost in the opening: in the same runs every loss comes at the clock.
  - A pursuing pilot wins: 72 of 72 alone and 72 of 72 with a wing (seeds 1 to 4 over the same), the stand-in flying
    at the courier and landing half the model pilot's damage a second.
  - Never unwinnable: each of the six ships, stock, reaches the courier with 65.7 s (the mattock) to 68.8 s (the
    interceptor) of 75 left at worst.
- **The HUD and the route card.**
  - The arrival line: `INTERCEPT · DESTROY THE COURIER BEFORE IT JUMPS · 1:15`, with its wing when it brings one.
  - The phase line: `INTERCEPT · m:ss · COURIER n%`, with `· CHARGING ITS JUMP` at its warp point, then `COURIER DOWN ·
    CLEAR THE ESCORT` or `COURIER ESCAPED · CLEAR THE ESCORT`.
  - Messages: `ATTACK n/N · ITS ESCORT` and `· ITS REARGUARD`, `COURIER CHARGING ITS JUMP`, `COURIER DOWN · CLEAR THE
    ESCORT`, `COURIER ESCAPED · NO BONUS · KILL PAY HALVED`.
  - The clear: `COURIER DOWN · SECTOR CLEAR · +X`, or `COURIER ESCAPED · SECTOR CLEAR · +X · −D`.
  - Its bar in the boss bar's place (`COURIER`), its box, its edge arrow at any range, a radar diamond in its glow held
    at the rim. A warp flash as it jumps. An intercept's music is a fight's.
  - The card: `HEGEMONY SPACE · INTERCEPT` (or a border's, or open space's), `2 WINGMEN FLY WITH YOU`, `THE COURIER ·
    N CREDITS AT STAKE`. The front map's tags are now tested for escort, defend and intercept.
- **Debug.** Shift+O now cycles escort, escort with its wing, a defend with its wing, an intercept in your rival's
  space (solo), then plain.
- **Not built: picking weighted by the front line**, as for PR 1 and 2 (see docs/backlog.md).

## Built: objective markers (PR objective-markers)

The owner could not find the courier, or the convoy, in a nebula. One labelled mark (`hud.js objectiveMark`, fed by
`objectiveShips`) now serves the courier, a convoy's freighters, a defend's station and a distress call's freighter,
replacing the courier's `arrow-boss` restyle and the unlabelled freighter marks: in view a mark on the ship with its name
and distance (`objectiveLabel`), out of view an edge arrow of its own class with the same label beside it.
- The courier's mark is a red ring with four ticks (distinct from a bracket, a boss's or ace's diamond and an ally's
  box) and its arrow is half as big again as an enemy's; the enemy arrow loop no longer draws the courier, and
  `arrowRange` no longer lists it.
- Names are the roster's own (`objectiveName`): COURIER, FREIGHTER, FREIGHTER 1 to 3, STATION. In-view labels never overlap:
  a later one (lane order) steps down 18 px past any it would cover (`stackedY`), so none hides.
- Not changed, by scope: how visible ships are in a nebula in the scene itself, and the radar's diamond.
- A running scan no longer rings the courier as it does other enemies: its own mark is always on it.

## Built: squadron sectors down to 30% (PR #247)

The owner: "We need to tune it down a bit. Like 30%."

- **What 30% means** *(ruling)*: of the sectors from sector 3 (`MIX_FROM`), averaged evenly over the line's positions.
  The old 0.3 was a share of a whole run, sectors 1 and 2 included, with the line in the middle, so it played as 42%
  from sector 3 there and 52% at either end.
- **`SECTOR_MIX` 0.4 / 0.3 / 0.3 → 0.51 / 0.19 / 0.3.** 0.19 × the 1.4 lift × 1.125 (the mean of the swing) is 29.9%.
  `SQUADRON_SWING` is still 0.25 and the special share is unchanged, so every point given up is solo's.
- **Measured** from sector 3, over the real route cards (4,000 runs a line position, about 20,000 sectors, a card picked
  at random; either side the same; the mean over nine positions from -99 to 99):

  | Line | Squadron before | after | Solo before | after |
  |---|---|---|---|---|
  | -99 | 52.5% | 33.1% | 30.5% | 50.0% |
  | 0 | 41.5% | 26.0% | 41.4% | 57.1% |
  | +99 | 52.3% | 33.1% | 30.9% | 49.8% |
  | Mean | 47.2% | 29.8% | 35.9% | 53.1% |

  The special kinds are the same before and after: escort 4.5%, defend 4.7%, intercept 4.7%, a battle 3%.
- **Escorts' and intercepts' wing odds follow** *(ruling)*: 0.3 / 0.7 → 0.19 / 0.7, 43% to 27%. Their rule is a wing as
  often as a plain sector brings one (`objectives.js`, held by `tests/objectives.test.js`). Their shares do not move.
- **The bands** are measured per kind of sector, so the mix moves none of them, and none was changed. The one floor
  weighted by the mix (sector 12's mix shift adds at least 2.5%, `tests/curve.test.js`) holds with room: with the line
  in the middle 7.2% for the Compact and 5.9% for the Hegemony, 6.0% and 4.8% boss-less.
- **The war's pace** (`tests/warpace.test.js`) holds with `MOVES` untouched. Ordinary play: a mean of 9.77 runs → 9.55,
  median 9, all won. With everything bought: 6.43 → 6.44. **Weak play loses fewer wars: 19 of 30 → 17 of 30**, against a
  floor of over 15; over 300 campaigns, 65% → 54%. A lost defence is what moves the line back, and there are fewer.
- **Standing:** squadron sectors cleared in an ordinary run, each a point more, go from about 1.7 to 1.1 with the line
  in the middle and from about 2.1 to 1.3 at an end (the sector you die in is not cleared).
- **Capital raids come more often**, since they are drawn from solo cards in a rival's space (`capitalraid.js raidCard`)
  and are not a special kind with a share of their own: 0.87% → 1.68% of cards from sector 8 to 15 with the line in the
  middle, 0.29% → 1.33% at either end (2,000 seeds a sector). Still rare, their cap a run unchanged, and left as it is
  *(ruling)*: they were 1.71% before fleet battles took their ground.
- **What comes less often with it:** your squadron's mates and your side's capital, which fly in squadron sectors, and a
  Brigadier's extra route card, which follows a sector in your own space (cards from sector 3 there: 25% → 17% with the
  line in the middle, 51% → 34% pushed back, 10% → 7% pushed forward).

## The freighters redrawn (space-small, December 2026)

The owner took A and C of `docs/mockups/freighter/freighters.jpg`, "both as variants": the tanker and the tug with its train
(`src/gen/shipkit/freighters.js`), drawn with the ships' kit as the raiders are. Rulings:

- Only the look is dealt. The sim's freighter (`src/gen/shipplan.js` `freighterDesign`) keeps its parts as they were: they are what it breaks up into
  (`src/sim/wreck.js`, whose hulks are solid), and its draws come before its radius and its paint, so every seed's freighter is as big as it was.
- Every convoy has both: one of its three is unlike the rest, which one and which kind by the sector's seed (`planEscort` `kinds`, a stream of its own). A
  distress call's is dealt by its own seed.
- As its hull goes a train loses three holds, at 60, 40 and 20% of it, and a tanker its middle globe's shell at 40% (`src/render/freighterlook.js`). That is only
  seen: they are no pieces of the sim's (`pieces.js`), and nothing is harder or easier to hit for it. What has gone stays gone if the hull is mended.
- They wear your side's worn paint with the ally's lamps and rim, as before; a navy's dark body is lifted a little off the black, as a raider's is.
- The war map's symbol for an escort is three tankers.
