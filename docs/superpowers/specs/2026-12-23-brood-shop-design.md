# The brood shop: what the Hive-ark's maw sells

Designed 2026-12-23; **decided by the owner the same day, and built** (below). The follow-up named in
`2026-12-07-hive-ark-design.md` ("Built: PR 2"): `2026-12-21-hangar-command-design.md` §3 (sending ships) for a Bloom pilot
in the maw of their own Hive-ark. *(Ruling)* marks a detail settled here. Prices are base prices, on the bay's curve (×1.24
at sector 4, 1.56 at 8, 1.88 at 12).

## Decided by the owner (2026-12-23)

**"Sure sell only regrow."** The maw sells one order, **Regrow**. Dropped, and not to be built later without asking again:

- **Skimmers** (two wild ones, key `4`) **and the Elder** (a wild veilwing, key `5`): new creatures the enemy would answer.
  In the model an answered one eases nothing (4% less damage taken to 4% more, the sector up to 18% longer): company, not help.
- **What served only them**: wild creatures under a mark of their own, a new place waiting for the next wave, the enemy's
  answer in the maw, `Brood full`, `Next wave`, `SKIMMERS AWAY`, `ELDER AWAY`, a price that rises with each further order.
- For whoever asks again: unanswered, one new creature broke the gun tracks' floor (0.72 of 0.9) and the upgrades' (2.43 of
  3); answered from the next wave but flying at once, 0.85; two grown skimmers, 0.899.

## Intent

A navy pilot in a bay can buy fighters, an elite and, in a battle, bombers. A Bloom pilot in the maw saw no `Send out` at
all. They get the Bloom's own trick: a creature that fell, brought back.

## What it was before (main at `40484fc`)

- **The ark is only ever at home.** It stands in `HOME DEFENCE` sectors, from sector 3. A Bloom pilot gets no fleet
  battle (`sectormix.js` `drawMix`, for the two navies alone), so nothing here is for one. Over 300 seeds, 6.5% of a
  Bloom pilot's cards for sectors 3 to 11 had it.
- **You fly with up to four creatures** (two slots, three from rank 3, four from rank 9), and lose 0.1 to 0.7 of one a
  sector. A lost one is gone for the sector and three more (fewer with regrowth bought).
- **The waves are sized by the brood that arrives** (`broodWave`: its number and stages), once, as the sector opens.

## 1. The order

| Key | In a bay | In the maw | Base | Sector 4 / 8 / 12 | From rank | What comes |
|---|---|---|---|---|---|---|
| `7` | Bombers (battles only) | **Regrow** | 300 | 370 / 470 / 560 | any | the first of your own brood to fall in this sector |

- **Regrow** brings your creature back now, the same name, kind and temperament, hide and regrowth kept. It comes back a
  hatchling with its food gone, so an elder lost still costs you, but it **sits out no sectors**. If it falls again it
  regrows as always. One that fell in an earlier sector cannot be bought back: this sector was not sized for it.
- **Once a sector**, over all your landings; your rank's discount applies.
- **Never more than four creatures beside you**: it only fills the place of one that fell.

## 2. How it comes

- **Out of the maw 2 s after the press**, past you and out between the teeth. Sold until the fight ends; still inside
  then: refunded.
- **It flies as the brood does**: the same turns, hunting when you do, breaking off for the maw at 40% hull, callable
  home, hurried with the rest. It takes the boss as the brood does.
- **No `With me` or `Attack`** *(Ruling)*: creatures take no orders (the owner's, for the brood), so key `9` and its
  switch are not shown in the maw. Nor are the named pilot (`6`) and the shuttle of hangar command PR 3.

## 3. Inside the limits

**A refill is not answered**, as in a bay: the sector was sized for it. Its margins are in "Built". A refill does help, in
the design's model: back to two from one, 8% less damage taken; to three from two, 3%; to four from three, nothing, though
the creature itself is back.

## 4. With the brood you fly, calling home and feeding

- **Call home** lists it like the rest. It eats nothing for the sector it fell in.
- **Settling** (`brood.js` `settleBrood`): a regrown one's food goes and its fall is counted, but it is not set to
  regrow. Dying or leaving after buying it keeps that.

## 5. Words on screen

| Where | Words |
|---|---|
| The block and its button | `Send out`; `Regrow Thresh` (the creature's name) |
| Refused, in the price's place | `470, short` · `Already sent` · `Too late` · `None fallen` |
| News | `THRESH REGROWN` · `NOT SENT · 470 CREDITS BACK` |

## Built (2026-12-23, branch `ark-regrow`)

**One table of orders a side**, `SOLD.bay` and `SOLD.maw` in `bayorders.js`: an entry says what an order costs, what it
needs, what it sends and which of the world's lift-offs takes it out. The next thing a bay sells is an entry there, its words in
`landing.js` and its key in `ui/bay.js`. The queue, the once a sector, the price and the refund are shared.

Rulings:

- **A pilot with no brood flying sees no `Send out`.** With one flying and none fallen, `Regrow` and `None fallen`.
- **The first to fall is the one sold**, and the button keeps its name once sold. A second fall of it is counted too, and
  it regrows as always from that one.
- **The lone button takes the whole row**, its name and price on one line, as the panel's `Loadout` does.
- **The brood's volley and how it draws fire stay by the number that arrived.** The design had them follow the number
  flying, for the creatures that are dropped. A refill never makes it more than arrived, so the fixed values are the refilled
  brood's own; the bands hold with them.

### The bands

`tests/broodregrow-compact.test.js` and `-hegemony.test.js`: every fit, every brood of one to four, each stage in it lost, a
fall as each of the four waves starts, back at once or as that wave ends, the ark there, with the brood's fire as measured and 10%
higher. Back at once, every band holds. Back later, one does not, the attrition ceiling with the Hegemony attacking, and the
fall breaks it, not the refill. The bands' numbers are as they were, and the creature needed no weakening.

| With the ark, the worst of all | Limit | Compact attacking | Hegemony attacking |
|---|---|---|---|
| Attrition, nothing bought | 100% | 87.9% | 98.4% |
| Attrition, back at once | 100% | 87.9% | 98.9% |
| Attrition, **a fall and no refill** (the game before this) | 100% | 98.2% | **110.0%** |
| Attrition, back as the wave ends | 100% | 90.9% | 101.9%, the fall's |
| Kill time | 100% | 70.0% | 83.8% |
| Upgrades matter (stock, sector 8) | at least 3 | 3.09 | 3.60 |
| Gun tracks (all maxed, sector 12) | at least 0.9 | 0.910 | 1.043 |

**A fall alone takes a Hegemony attack past the attrition ceiling**, today and without this order: the lone creature lost at
the start and never back is the worst of it. The waves are sized for a brood that lives, and its measured fire already counts
an ordinary sector's falls, so a certain fall on top counts them twice. So for a creature back only as the wave ends, the
tests hold every other band, and ask of each ceiling that it holds or that the refill leaves the sector no harder than the
fall did. It always does: a refill only takes attrition down. **For the owner to know**: "at once" is sooner than any pilot can
land, so a real refill is always part way to the later case. Making the creature weaker or later would only raise the figure.

**What a refill does in flight** (`tests/tools/regrowth.mjs`: 288 home sectors a brood, average and good scripted hands,
sectors 5, 8 and 12, both navies, with nothing bought and with Regrow the moment one falls, sooner than any pilot could land). One
in six lone creatures falls, 0.2 to 0.4 of a creature a sector with more. In the sectors where one fell:

| Brood | Creatures out, of the time | Their share of the kills | The sector takes |
|---|---|---|---|
| One | 44 to 50% → 88 to 96% | 9 to 13% → 16 to 19% | 239 to 249 s → 214 to 220 s |
| Two | 67 to 70% → 93% | 23 to 29% → 28 to 34% | 218 to 223 s → 200 to 202 s |
| Three | 80 to 83% → 96 to 97% | 29 to 38% → 31 to 37% | 189 to 204 s → 190 to 199 s |
| Four | 84 to 86% → 96 to 97% | 31 to 36% → 32 to 37% | 186 to 196 s → 177 to 189 s |

The damage you take a second is within 8% either way. Against the average sector with nothing bought, a sector with a refill keeps the brood
out 1.01 to 1.09 times as long: the 10% more fire the bands are held with covers it.

**The navies' bays play as before**: `simtrace` against main `24576a7`, 94 of 94 fights the same to the last bit, six of them new, where
ships are sent out from the bay (both navies, squadron defences and fleet battles, every order).

**Fixed on the way, for both sides**: a run ended with an order still inside (End run, or the page closed, within seconds of the
press) kept the price. `endRun` now pays back what never left.
