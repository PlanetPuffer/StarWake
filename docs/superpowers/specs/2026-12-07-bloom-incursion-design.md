# Bloom incursions: the Bloom's own space on the route, by choice

Designed 2026-12-07 with the owner. Amends `2026-11-26-creature-expansion-design.md` §4 ("Chaos: Bloom space") and
its "Built: PR 1", which built Bloom space but left it off the route (`territory.js BLOOM_SPACE = false`). Uses the
route cards of `2026-11-23-routes-design.md` and the territory map of `2026-11-26-sides-design.md` §3. **Approved by
the owner on 2026-12-07** ("Yes, as proposed"; "I like all of them, spec it out").

Choices are marked *(Owner)* when the owner made them and *(My call)* when the designer did and the owner approved
them in outline.

## Intent

Bloom space is meant to be chaos: more, smaller ships in uneven clumps. Measured, it ran about 2× a normal sector for
a Compact pilot (the ceiling is 1.5×) and 1.3–1.9× for a Hegemony one: acid eats shields, and the Compact leans on
them. Cutting its sizes moves every pilot together and makes a quiet sector, which loses the point. The tension, from
the roadmap: the bands ask every territory to be fair to every pilot, and Bloom space is not meant to be fair.

The answer *(Owner)*: **make it a choice.** The route already offers 2–3 cards at each warp. A Bloom incursion is a
card you may take for more reward, never one you must take, so it may be harder than a forced sector, within a
ceiling of its own.

## The design

### 1. On the route

- `BLOOM_SPACE` is turned on, as an **incursion card** *(Owner)*: where the territory draw gives a card the Bloom's
  own space (rival 2's slot, from `BLOOM_FROM`), that card is an incursion.
- **Never the only way on** *(Owner)*: a warp's cards always include at least one that is not an incursion. If the
  draw would make every card an incursion, the last is redrawn from the rest of the map (on its own stream, so the
  other cards and every seed's other draws are untouched).
- **Warned on its card** *(Owner)*: "BLOOM INCURSION · DANGEROUS" in the Bloom's colour, with its reward. Its route
  card shows the alien world when it holds a planet.
- **Odds** *(My call)*: rival 2's slot keeps its map share (3/14), so an incursion card is common enough to be a real
  choice, about one warp in three offers one from sector 3.

### 2. Its own ceiling

- *(Owner: "say 1.8×")* An incursion's **attrition ceiling is 1.8× to sector 12** and **2.4× to sector 15**
  *(My call: the same 4:3 rise as the main bands' 1.5× and 2×)*. Measured per pilot side and flight, as every band is.
- Every other band holds as for any sector: the gunned floor (0.9×), the kill time, the mix shift, and **the step out
  of an incursion** into the next sector. **The step into an incursion is not a wall** *(My call)*: you chose it. The
  harness's route-wide figures (weighted by the map) count incursions at the share a player who never takes one would
  meet them: none.
- The new ceiling is the one band this design sets; it loosens none the owner set before.

### 3. The reward

- *(Owner: better pay and standing)* An incursion cleared pays its sector's clear bonus **×1.5** and its standing
  **×1.5** *(My call)*, shown on the card. Kills pay as anywhere. Mastery counts it as a sector of its kind.

### 4. Sized by who flies

- *(Owner)* An incursion's waves are planned for the pilot flying (`run.js planWaves` already takes `you`), so the
  Compact's can run smaller than the Hegemony's to close the gap acid opens. The builder finds the per-side scale
  that brings both under the 1.8× ceiling with the most chaos left (bodies, clumps, swing), and records it.
- The rest of §4 stands: skimmers, fusions (firing their host's kind, the owner's ruling), the existing creatures
  whatever the field, riders, wrecks waking, clumps (`CLUMP_ODDS`, `BLOOM_SWING`), a bigger field (`BLOOM_FIELD`).
- **If no per-side scale holds both pilots under 1.8×** with §4's shapes, the builder stops and reports with the
  numbers, as every build does. The owner then picks a ceiling or a quieter incursion.

### 5. Unaligned pilots

- *(Owner)* Flying unaligned, you meet the Bloom too: today an unaligned pilot holds no territory and meets no Bloom
  at all, so no alien world. *(My call)* The unaligned map gains the Bloom's borders (each navy against the Bloom)
  and incursion cards, taking their share from open space, from the same sectors a side pilot meets them. The
  unaligned bands hold as they do; the incursion's ceiling applies to an unaligned pilot's incursions too.

### 6. For a Bloom pilot

- Unchanged here *(My call)*: the Bloom's own space is a Bloom pilot's home, and a home fight is a different sector
  (the navies invading). That comes with `2026-12-07-bloom-descent-design.md` (the planet) and
  `2026-12-07-hive-ark-design.md` (your capital). A Bloom pilot is never offered an incursion card.

### 7. What it sets up

- The alien world (already tied to where the Bloom is, `territory.js bloomIn`) now comes up in incursions, so a navy
  pilot sees it far more often.
- The Hive-ark's raid (`2026-12-07-hive-ark-design.md`) lives in incursions.

## Left to the builder

The per-side scale, the clump and swing numbers within §4's shapes, the card's look and copy, the redraw rule's
detail, the unaligned map's shares, and the curve diagnostics for incursions.

## PR order

One PR: the incursion card, the never-only rule, the ceiling in `tests/curve.test.js` (with incursion-only band
tests), the reward, per-side sizing, unaligned Bloom territory. After the Brood (so the Bloom's balance has settled)
and before the Hive-ark.

Semver: minor.

## Calls for the owner to check

- The 2.4× ceiling to sector 15 (scaled from 1.8×).
- The step into an incursion is not counted as a wall.
- ×1.5 pay and standing.
- Unaligned pilots' Bloom territory taking its share from open space.

## Built: PR 1

Built 2026-12-23, after the Brood and the Hive-ark's PR 1. `BLOOM_SPACE` and `BLOOM_MET_FROM` are gone: the Bloom's own
space is on the route as the incursion.

### The route

- A navy pilot's incursion is rival 2's slot from sector 3 (3 in 14 of the map). A warp offers one about three times in
  ten; unaligned, about one in six. A Bloom pilot is never offered one.
- **Never the only way on** (`run.js keepAWayOn`): where every card is one, the last is placed again from the rest of the
  map on its own stream (`way on`). It keeps its seed, boss, twist and mix; a Hive-ark raid goes with the incursion.
- **Unaligned** (`territory.js UNALIGNED_MAP`): open space's 3/14 is now incursion 1.5/14, a navy's border with the Bloom
  0.75/14 (from sector 7) and open space 0.75/14. The borders are not opt-in: §5 gives them to everyone unaligned. A save
  with no side is made to choose one at the dock, so in play a pilot is unaligned only in the model and the tests.
- **The Hive-ark** now comes in an incursion (`raidCard`'s special slot is gone). Its raid keeps its own tighter bands,
  not the incursion's 1.8×. Unaligned pilots still do not meet it (see "Open").
- **Fewer objectives for navy pilots:** rival 2's slot was open space, where an escort or intercept may be, and is now
  the Bloom's, where none may. Over 12,000 Compact draws (sectors 6 to 15) the warps offering an objective go from 25.9%
  to 21.9%.
- The debug key N skips to a card that is no incursion.

### The card and the reward

- "BLOOM INCURSION · DANGEROUS", then "REWARD · +50% CLEAR BONUS" (", SHIP PAY" with a capital; " AND STANDING" for a
  pilot whose side is at war). Its pin reads INCURSION (RAID where the Hive-ark waits), edged in the Bloom's colour.
- Pay ×1.5 (`INCURSION_PAY`): the clear bonus (500 × sector), and a capital's parts, clear share and finisher. Not the
  flawless bonus, the sector's credits, kills or a boss's pay.
- Standing ×1.5: the extra half is summed over the run's incursions and rounded up once (`run.incursionStanding`), so one
  boss-less incursion alone gives 2 points for 1. Mastery and the war's tally are unchanged.

### Sizes by who flies (`INCURSION_WAVES`)

The bands moved since the spec was measured: at the built shapes every pilot's attrition was already under 1.8×. What
did not hold was the 8% step between sectors (9–12% at sectors 8 and 12), so two things no longer grow with the sector
in an incursion: the creatures' shares are the fields' sector-12 mix shift from the first (`INCURSION_CREATURES` 1.3),
and the fusions' share is flat. An incursion's own mix shift is therefore nil past the second lone elite; the mix-shift
band is the curve's and the route-wide figures', which leave incursions out.

| Pilot | Bodies (of an ordinary sector's) | Fusions' share of the raiders | Why |
|---|---|---|---|
| Compact | ×1.30 | 0.40 | holds |
| Unaligned | ×1.30 | 0.40 | holds |
| Hegemony | ×1.079 | 0.575 | kinetic guns cut Bloom flesh: at the built shape the needle gun read 0.745× of the gunned floor's 0.9× and 2.85× of the upgrades floor's 3× |

Every pilot has 2% more before sector 7 (`INCURSION_EARLY`), for the Hegemony's step from 6 to 7. An unaligned pilot's
border with the Bloom weighs 0.96 of another border's (`UNALIGNED_BLOOM_BORDER`): the Hegemony's read a kill time of
2.01× of 2× at sector 12. Field room (`BLOOM_FIELD` 3), clumps and swing are unchanged.

### Bands

`tests/curvekit.js INCURSION`: attrition 1.8× to sector 12 and 2.4× to 15; kill time as any sector. Every test that
holds a kind of sector (ships, gear, primaries, abilities, planet space, raids, over a battle) now takes the incursion in.
Route-wide figures leave it out.

Closest (each the worst across flights, primaries, gear and abilities):

| Pilot | Attrition, sector 12 | Kill time | Gunned (floor 0.9×) | Upgrades (floor 3×) |
|---|---|---|---|---|
| Unaligned | 1.669× of 1.8× | 1.965× of 2× | 1.240× | 5.55× |
| Compact | 1.694× of 1.8× (Shepherd) | 1.871× of 2× | 1.238× (Phase blink) | 5.50× |
| Hegemony | 1.788× of 1.8× | 1.921× of 2× | 0.904× (Ricochet gun) | 3.35× (mass driver + siege mortar) |

The step within incursions is at most 7.3% (of 8%). A boss-less incursion's waves reach 1.92× for the Hegemony; as for
every sector, a boss-less one is held by its clear time against its boss version (×0.29 of at most ×1.1), not by the
ceilings.

An unaligned pilot's borders with the Bloom are planned by their own weight (`UNALIGNED_BLOOM_BORDER`) only where
the world plans for that pilot: an objective's attacks, planned for no one, are as before. The harness plans a border
with the Bloom for the pilot it measures.

**The step out of an incursion.** Held: within incursions, into a run's first border, and over a fleet battle into any
kind (1.23×). Sector to sector into another territory's sector, the harness has never held a step for any sector, and
ordinary ones run to 1.57× (a boss-less border into a navy's space at sector 7, on the scatter gun). Out of an incursion
it is at most 1.01× unaligned, 1.25× Compact (1.17× boss sector to boss sector) and 1.46× Hegemony (1.36×), the worst
on the needle gun at sector 7, which finds an incursion light: below what ordinary sectors already do, above 1.23× for
the navies' kinetic guns.

### Scripted pilots

Boss-less solo sectors, no wing, pulse blasters, 10 seeds, a 20-minute cap. Against rival space and open space, the
good pilot's incursions were won 0 or 1 times of 10 (ordinary 5 to 9) and killed it 2 to 4 times (ordinary 0 to 3);
the rest ran out the 20 minutes. It is poor at running down far barb shells and jellies, which stall it in open space
too, and an incursion holds more of them. Clear time is for the owner to feel in play.

### Open

- **A war-pace limit does not hold** (`tests/warpace.test.js`, rival pilots fit after 30 runs at strong play, at least
  5.5): 5.47, where `main` reads 5.52. The war's model picks a card at random, incursions included, and an incursion
  moves nothing in the war, so a front lasts longer and its rivals are replaced later. Over 240 players instead of 60
  it reads 5.72 (`main` 5.85). A model that never takes an incursion fails two other limits of the same file instead
  (its margins are as thin), so the model is left as it was. Neither limit nor seeds were changed.
- The step out, above: accept it, or hold it (it would take heavier early incursions for the navies)?
- The Hive-ark's spec says unaligned pilots meet it. They now have incursions; `UNALIGNED_MEETS` still leaves it out, as
  its raid has not been measured for them.
- A relay in an incursion still calls a rogue group (`docs/backlog.md`).
