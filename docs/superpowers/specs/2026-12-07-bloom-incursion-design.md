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
