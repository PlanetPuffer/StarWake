# Ranks: titles and perks

A side's standing climbs through ten titled ranks, and each rank adds a benefit while you fly for that side.

Builds on `2026-11-26-sides-design.md` (standing, `STANDING_RANKS`), `2026-11-26-landing-design.md` (costs aboard) and
`2026-11-26-war-campaign-design.md` (the squadron, rookies, recovery).

## Why

The owner picked rank perks ("Rank perk I like"), asked for more in the progression, and for titled ranks: "like
corporal, general, you know?" Standing today has five unnamed ranks that only gate what the Shop sells; a rank should
have a name you earn and change how flying for that side feels.

## Standing and rank

One progression, two words. **Standing** is the points you earn with a side (a point per sector cleared, more for
bosses, objectives and battles). **Rank** is the titled step those points have reached. Everything a side unlocks
(abilities, gear, perks) unlocks by rank. The UI says both: "Captain · 104 standing · Major at 150".

## Decisions

- *(the owner's)* Titled ranks in the familiar military style. Higher rank brings better allies and cheaper services,
  not only unlocks. More ranks than five.
- *(mine)* Ten ranks, the same titles and the same ladder for every side (familiar titles read at a glance; a side's
  flavour is in its name beside the title, as "Captain of the Compact"). Before rank 1 you are a **Recruit**.
- *(mine)* Ranks 1 to 5 keep today's thresholds (10, 30, 60, 100, 150) and everything they unlock today, so nothing
  already earned moves. Ranks 6 to 10 continue the climb to about 400 standing (builder's thresholds).
- A perk applies only while you fly for that side, and is kept with your standing when you switch away and back.

| Rank | Title | Perk |
|---|---|---|
| 1 | Corporal | Your wingmen are more often elites (the elite odds for your allies rise a step); an elite arrival that comes of the rank keeps the wing's count (the owner's, 2026-11-27). |
| 2 | Sergeant | Repair and rearm aboard your capital cost 10% less. |
| 3 | Lieutenant | A third squadron slot (two before). |
| 4 | Captain | Your side's downed pilots recover one run sooner (never less than one), and rookies arrive as regulars. |
| 5 | Major | Aboard costs 20% less in all (replacing Sergeant's 10%), and a ship change aboard has no flat fee. |
| 6 | Colonel | **Your side's other squads fly a tier better** (see Your fleet below): the fighters your capital launches in squadron sectors and fleet battles are regulars, not rookies. Also your side's dress paint and a personal marking on your ships. |
| 7 | Brigadier | An extra route choice whenever you are in your own territory. |
| 8 | General | Your capital launches an extra squad in squadron sectors and fleet battles. |
| 9 | Marshal | A fourth squadron slot, and your side's bombers in a fleet battle are tougher (they survive longer on a bombing run). |
| 10 | Grand Marshal | Your squadron mates arrive as veterans, each of your side's other squads is led by an elite, and rivals speak of your rank when they meet you (reworded by the story design, 2026-12-23). |

### Your fleet (the owner's: "there's other squads. Can we integrate upgrading those in the rank perks as well?")

In a fleet battle, and in a squadron sector with your capital present, you fly with two groups of your side's ships:
your own **squadron** (the named pilots you picked, up to three or four) and your side's **other squads** (the
fighters your capital launches in groups, and its bombers in a battle). Rank upgrades the other squads as well as your
own squadron: Colonel raises their tier, General adds a squad, Marshal toughens the bombers, Grand Marshal gives each
squad an elite leader.

These are the only perks that tilt a fight, and they tilt it through your side's ships, never your own. They are
bounded (my call): at Grand Marshal the whole ladder moves a fleet battle's even odds by no more than about a sixth in
your side's favour, so a battle is still decided by what you do in it, and the harness budgets the better squads in a
squadron sector's sizing.

- Your title shows in the hangar, on the side-choice and Shop's Side section, and on the run summary; reaching a rank
  is announced on the summary of the run that reached it.
- Perks that lean on a system not yet built (the squadron and pilots, the capital in squadron sectors) switch on when
  that system lands; until then the rank lists the perk as coming.
- The Shop's Side section lists every rank's title and perk beside what it unlocks, earned ones marked.

## Non-goals

- Perks that raise your ship's own damage or toughness (the refits and abilities do that; rank strengthens the ships
  around you, within the bound above). Perks for sides you are not flying for. Different titles per side (may come later as
  flavour).

## Constraints

- The harness: the better allies, the extra fighter group and the fourth slot are budgeted in the squadron sectors'
  sizing; the bands hold at every rank. Saves merge: standing is unchanged, ranks are read from it.

## Left to the builder

- The thresholds for ranks 6 to 10 and the exact numbers, within the shapes above. One PR. Semver: minor.

## Built

One PR (`ranks-titles-perks`). The rulings are the builder's, made alone; each is marked *(ruling)*.

- **The ladder** (`src/sim/sides.js`). `STANDING_RANKS` is ten thresholds: 10, 30, 60, 100, 150 as before, then
  *(ruling)* 200, 250, 300, 350, 400, a rank every fifty (ranks 1 to 5 climbed ten, twenty, thirty, forty and fifty
  apart, so fifty a rank carries the climb on). `RANK_TITLES` (Recruit at rank 0, then Corporal to Grand Marshal) and
  `titleOf`. `standingText` reads "Captain · 104 standing · Major at 150", the top rank with no next. Standing is
  unchanged in the save, so an older save reads its rank from it with nothing to migrate (tested, the new ranks above
  150 included). What ranks 1 to 5 unlock is unchanged: every item keeps its `rank`.
- **The one table** (`src/sim/ranks.js` `RANKS`). Each rank's perk is one or more parts, each `{ text, effect, needs }`.
  `effect` is the values the part sets in your perks; `needs` names the system it waits on (`SYSTEMS`: the squadron,
  capital fighters, fleet battle bombers, rival pilots), each `built: false` today.
  `rankPerks(rank)` folds every live part up to the rank, a later rank's value replacing an earlier one's (Major's 20%
  replaces Sergeant's 10%); a waiting part brings nothing. `shipStats` carries `perks` for the side flown
  (none unaligned), so a perk applies only flying for its side and is kept with its standing when you switch away and
  back. No part has an effect on your own ship's hull, shield, damage or speed (tested).
- **The seam for waiting perks.** A PR that builds a system sets its `SYSTEMS` entry `built: true` and reads the
  part's effect key where it applies (`sim.ship.perks.<key>`); the Shop then shows it as in, with nothing else to
  change. The keys and starting values (the builder of each system tunes them; the fleet perks within the "Your
  fleet" bound, a sixth on a battle's even odds over the whole ladder):
  - Lieutenant `squadSlots: 3`, Marshal `squadSlots: 4` (the squadron);
  - Captain `recovery: 1` (runs sooner, never below one) and `rookies: 'regular'` (the squadron);
  - Colonel `squadTier: 'regular'`, General `extraSquads: 1`, Grand Marshal `squadLeader: 'elite'` (capital fighters);
  - Marshal `bomberHull: 1.25` (fleet battle bombers);
  - Grand Marshal `mates: 'veteran'` (the squadron) and `known: true` (rival pilots).
- **Corporal: your wingmen are more often elites.** *(ruling)* "A step" is `ALLY_ELITE_LIFT` = 0.1 on the wing's elite
  odds (`wing.js eliteOdds(sector, lift)`), its cap lifted alike (0.35 in sector 1, 0.6 from sector 6). It lifts every
  arrival of your allies, a front line's wing and the beacon's alike, through `planWing`'s `lift`, which draws nothing
  more from the wing's stream.
- **Sergeant and Major: costs aboard.** Repair's and rearm's factor (`landing.js serviceFactor`) is the landing
  factor times `1 − perks.aboard`, so repair's price per hull point and rearm's price are 10% less from Sergeant and
  20% from Major, and the bay panel shows the cut prices. *(Ruling)* Sergeant's cut is repair and rearm only, as its
  line says; a ship change's flat fee keeps the plain landing factor (its repair of the ship you leave is cut, being a
  repair). From Major the fee is gone (`perks.changeFee` false: landing PR 2's fee merged before this did, so the part
  is built, not waiting), and a change costs the leaving ship's repair alone.
- **Colonel: dress paint and a personal marking** (a look only). `wornPalette(rng, side, ally, dress)` gives the
  side's dress paint over the same draw (*ruling*: the Compact bright ivory `#eeeae0` and deep azure `#1f5fb0`, marked
  in gold `#d8b450`; the Hegemony black graphite `#2c2f34` and polished bronze `#d9a85a`, marked in crimson
  `#a8282e`; both in the clean finish, the engines the side's glow). `playerLook` adds the marking: one or two bands
  round the hull near its middle in the marking paint, their place, spacing and width drawn from the ship seed's own
  `'marking'` fork, so the plan's and paint's draws are unchanged and every pilot's reads as theirs. Wingmen keep the
  worn ally paint. The dock's preview rebuilds when the dress comes or goes. *Unseen in a browser by the builder:*
  see the backlog.
- **Colonel: the other squads a tier better** waits on capital fighters, as the table says.
- **Brigadier: an extra route choice in your own territory.** `routeCards(run, perks)` (main.js passes the flown
  ship's perks) adds `routeExtra` cards when the sector you are in is your own territory (`run.territory.kind ===
  'yours'`, a front line; since the sector mix, a squadron's defence, which comes less often: see that design's
  "Built: the sector mix"). *(Ruling)* The extra card takes the next of the route's already shuffled environments
  (none repeats) and draws its planet, twist, boss and territory from its own stream (`'rank card'`), after the
  others: every other card's draw is unchanged, and with no perks the route is exactly as before (tested).
- **Screens.** The dock's foot shows your title ("Captain of the Compact") beside your credits; the side-choice cards
  and the Shop's side cards show the standing line; each Shop side card lists the whole ladder (title, threshold,
  perk, what the rank unlocks; earned ranks lit, a waiting part "Coming with the squadron" and so on); the run
  summary's standing row reads "+3 · Captain · 104 standing · Major at 150", or "+5 · Promoted to Major · 152
  standing" on the run that reached it.
- **The harness** (`tests/curvekit.js`). A front line's wing was modelled as plain wingmen, though it rolls elite as
  any arrival does. It now arrives elite at the wing's odds (lifted by your rank): `frontWing` takes the average over
  the arrival, `eliteCount` wingmen each landing `ELITE_WING_FIRE` = 1.75 times a plain wingman's share. That figure
  is measured in the sim as `WING_FIRE` was (a wing of three forced plain or elite, both playable sides, sectors 4 and
  12, five seeds, the wave phase: 1.64 to 1.87; every wingman alive throughout). `sectorWaves`, `wavesOf` and
  `armedCost` take the rank's `lift`. The front-line bands are measured at every rank the harness can tell apart
  (Recruit, and Corporal and above), both sides, wings of two and four; the side gear and side abilities, which need
  rank 1 or more, are measured at the lift of the rank that sells them.
- **For the owner: by the harness, Corporal's perk makes a front line a little harder, not easier.** An elite arrival
  is half as many ships, each landing 1.75 times a plain one: with a wing of two or four that is less fire and fewer
  ships drawing raiders off you (a wing of three lands a little more). The elites' extra hull, which keeps them alive
  longer under fire, is not in the model; in the measured waves every wingman lived anyway. So "more often elites"
  reads as better allies on screen (kitted, tougher, strobing) but costs a little in the curve. The perk is built as
  the spec words it; whether elites should come without halving the arrival for a rank's lift is the owner's call
  (see the backlog).
- *(Ruling, from the harness: the front line resized, no band loosened)* Counting the elites, and Corporal's lift on
  the gear-fitted pilots, broke two bands the owner set: the Compact with the beam carbine at sector 12's kill-time
  ceiling (2.00×) and the Hegemony with the mass driver at sector 12's attrition ceiling (1.53×, against 1.5×). The
  front line is resized, both numbers PR 3's builder's: **`FRONT_BASE` 0.06 → 0.03** (a front line's waves 1.09× to
  1.15× a solo sector's, from 1.12× to 1.18×) and **the field's base room 1 → 0** (`FRONT_FIELD_BASE` removed: the
  field holds `FRONT_FIELD` = 1 more a wingman, so a wing of four meets up to 12 at once, `MAX_FIELD`). Halving the
  waves' base alone moved sector 12 little (its waves are rounded and near the curve's top); the field's base did the
  rest. After it, every band in tests/curve.test.js holds. Across the front lines measured (every pilot, gear and
  ability fit, rank and wing), sector 12's worst attrition is 1.45×, worst kill time 1.97× and lowest gunned 0.903× (rebased onto the war's PR 1, #172);
  a front line still pays 0.96× to 1.11× a solo sector's credits; the step into the first border holds.

### The sector mix's change to Corporal (2026-11-27)

Built with the objective sectors design's "The sector mix" (see its "Built: the sector mix").

- **The owner's rule, answering the "For the owner" note above:** elites that arrive because of the rank's lift do not
  halve the arrival. `planWing` draws one number, as before: under the plain odds (`eliteOdds(sector)`) an elite
  arrival is `eliteCount` wingmen, as today; between the plain odds and the lifted ones it is the whole wing, every
  wingman an elite; above, the plain wing. The stream draws nothing more, and a forced elite arrival (a caller's
  `elite: true`) halves as before. A beacon's wing follows the same rule (it arrives through the same call).
- **The harness** (`squadronWing`, which replaced `frontWing`): the halved share at the plain odds, the kept share at
  the lift, each elite at `ELITE_WING_FIRE`. Corporal's wing is now stronger than a Recruit's, so the gunned floor,
  not the ceilings, was what broke: the Compact's abilities at their rank sat at 0.88× to 0.89× in squadron sectors.
  *(Ruling)* Re-sized: the field keeps no base room (1 a wingman) and the waves' size moved into the base,
  `SQUADRON_BASE` 0.03 → 0.08 and `SQUADRON_STEP` 0.03 → 0.02 (a wing of two's waves 1.12×, a wing of four's 1.16×),
  so a wing of two fights a big enough battle for the gunned floor and a wing of four stays inside the kill time
  (the objective sectors design's "Built: the sector mix" has the probes). Across the squadron sectors (every pilot,
  fit, rank and wing), sector 12: lowest gunned 0.913× (from 0.903×), worst kill time 1.996×, worst attrition 1.435×.
