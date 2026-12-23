# The brood shop: what the Hive-ark's maw sells

Designed 2026-12-23, **awaiting the owner**. The follow-up named in `2026-12-07-hive-ark-design.md` ("Built: PR 2"):
`2026-12-21-hangar-command-design.md` §3 (sending ships) for a Bloom pilot in the maw of their own Hive-ark. Marks:
*(Proposal)* awaits the owner; *(Ruling)* a detail settled here. Prices are base prices, on the bay's curve (×1.24 at
sector 4, 1.56 at 8, 1.88 at 12).

## Intent

A navy pilot in a bay can buy fighters, an elite and, in a battle, bombers. A Bloom pilot in the maw sees no `Send out`
at all (`world.js` refuses it for a capital with a maw). They should have three buys on the same three keys, made of
creatures the game has, and no more power than a full brood of four has today.

## What it is today

Read on main at `40484fc`.

- **The ark is only ever at home.** It stands in `HOME DEFENCE` sectors, from sector 3. A Bloom pilot gets no fleet
  battle (`sectormix.js` `drawMix`, for the two navies alone), so nothing here is for one. Over 300 seeds, 6.5% of a
  Bloom pilot's cards for sectors 3 to 11 had it.
- **You fly with up to four creatures** (two slots, three from rank 3, four from rank 9), and lose 0.1 to 0.7 of one a
  sector. A lost one is gone for the sector and three more (fewer with regrowth bought).
- **The waves are sized by the brood that arrives** (`broodWave`: its number and stages), once, as the sector opens.

## 1. The three orders *(Proposal)*

| Key | In a bay | In the maw | Base | Sector 4 / 8 / 12 | From rank | What comes |
|---|---|---|---|---|---|---|
| `4` | Fighters | **Skimmers** | 250 | 310 / 390 / 470 | any | two wild skimmers, hatchlings in strength |
| `5` | Elite | **Elder** | 250 | 310 / 390 / 470 | Corporal | one wild veilwing, an elder in strength |
| `7` | Bombers (battles only) | **Regrow** | 300 | 370 / 470 / 560 | any | the first of your own brood to fall in this sector |

- **The bombers have no counterpart.** They exist to break an enemy capital, and no home sector has one. The key sells
  the Bloom's own trick instead: regrowing.
- **Regrow** brings your creature back now, the same name, kind and temperament, hide and regrowth kept. It comes back a
  hatchling with its food gone, so an elder lost still costs you, but it **sits out no sectors**. If it falls again it
  regrows as always. One that fell in an earlier sector cannot be bought back: this sector was not sized for it.
- **Wild ones are not yours.** No name, no food, no regrowing; they fly this sector only.
- **Limits**: each order once a sector, over all your landings; each further order half its price more (×1, ×1.5, ×2);
  your rank's discount applies. All as in a bay. Everything at sector 8 is 1,920 at most, against about 2,950 for clearing it.
- **Never more than four creatures beside you**, brood and bought together, those mending in the maw included. A brood
  of four, all alive, buys nothing; one that has lost two can refill both. With one place left, `4` sells one skimmer
  at half price. A spore call keeps its own places, as it does beside a brood today.

## 2. How they come and go

- **A fallen one's place is filled at once**: out of the maw 2 s after the press, then one each 5 s, past you and out
  between the teeth. So is a fourth beside a brood that arrived as three, which the enemy does not answer (§3).
- **Any other new place is filled as the next wave begins** *(Ruling, §3)*: the creature waits in the maw, launched or
  not, and holds up nobody bought after it. Of two skimmers, one may go now and one wait.
- **A new place is sold only while a wave is still to come**; a fallen one's to the end.
- **Places are counted, not owned** *(Ruling)*: fallen ones' are filled first, by whatever is bought first. Regrow after a
  wild one took the place is a new place like any other, and `Brood full` if there is none.
- **They fly as the brood does**: the same turns, hunting when you do, breaking off for the maw at 40% hull, callable
  home, hurried with the rest. They take the boss as the brood does.
- **No `With me` or `Attack`** *(Ruling)*: creatures take no orders (the owner's, for the brood), so key `9` and its
  switch are not shown in the maw. Nor are the named pilot (`6`) and the shuttle of hangar command PR 3.
- **At the sector's end** the wild ones stay with the ark. Still inside when the fight ends: refunded. The ark's own
  skimmers take no place.

## 3. Inside the limits

**There is room up to four creatures, if the enemy answers; past four nothing is measured.** Margins at home today
(`node tests/tools/broodmargins.mjs --held home-compact,home-hegemony --each`, with an 8 GB heap):

| | Limit | Compact attacking | Hegemony attacking |
|---|---|---|---|
| Attrition, share of its ceiling | 100% | 87.9% | **99.9%** without the ark (1.499 of 1.5); 98.4% with it |
| Kill time, share of its ceiling | 100% | 69.6% | 84.7% |
| Upgrades matter (stock, sector 8) | at least 3 | 3.11 | 3.63 |
| Gun tracks (all maxed, sector 12) | at least 0.9 | **0.9026** without the ark; 0.913 with it | 1.047 |

The two tightest figures are sectors without the ark, where nothing is sold. With it, buying was tried in a throwaway
copy of the harness's model: every fit the tool flies, every brood of none to three, bought at the start or during each
wave but the last, sectors 7 to 15.

| With the ark, the worst of all | Compact: gun tracks | Compact: upgrades | Hegemony: attrition |
|---|---|---|---|
| Nothing bought | 0.913 | 3.11 | 98.4% |
| Bought, no answer (the Hegemony's floors break too) | **0.72, breaks** | **2.43, breaks** | 97.1% |
| Answered from the next wave, but the creatures come at once | **0.85, breaks** | **2.96, breaks** | 98.3% |
| **Answered, and they come with that wave** (this design) | **0.9006** | 3.11 | 98.3% |
| The same, the two skimmers grown | **0.899, breaks** | 3.11 | 98.3% |
| An elder in a fallen hatchling's place, no answer | 0.910 | 3.11 | 97.7% |

So, all *(Ruling)*:

- **The enemy answers a new place**: the waves to come are planned again for the brood that arrived, as it arrived, with
  each new place's creature added (`broodWave`), and gain the ships that plan has over the last one answered
  (`extraShips`). It is then a brood the suite already holds. The field does not grow: a brood adds none.
- **A fourth beside three is not answered**: `broodWave` is all but the same for both, and four share their fire out
  thinner. Bought at once and unanswered it holds (0.912 and 3.11; 97.0%).
- **An answered creature comes with the wave that answers it**, not into one that was not sized for it.
- **The skimmers are hatchlings in strength.** Two grown ones fall under the floor for a pilot with none flying.
- **A refill is not answered**, as in a bay. Regrow puts back what the sector was sized for.
- **The whole brood spits and draws fire by its new number** (`BROOD_VOLLEY`, `broodShy`), which today are fixed as the
  sector opens; else four spit as hard as two.
- **What gives if the full check finds a breach** (0.0006 to spare, with no creature of your own flying): the elder
  becomes a grown one, then a pilot with none flying may buy one place only. Never a limit.
- A sector you buy in is at worst 9.4% harder than the home sector before it without: over the 8% held between sectors
  alike, but that rule compares like with like, as the navies' bought sectors are held; between kinds it is 23%.

**What the money buys, plainly.** A new place makes a sector no easier: 4% less damage taken to 4% more in the model,
and up to 18% longer (with none of your own flying, where sectors are shortest; the worst kill time stays at 69.7% and
83.4% of its ceiling). It is company. A refill does help: back to two from one, 8% less damage taken; to three from two,
3%; to four from three, nothing, though the creature itself is back. That is why Regrow is here.

Not modelled: refills keep creatures in the fight for longer than the harness's measured fire counts. With the brood's
fire 10% higher and nothing bought, the floor is 0.911 and upgrades 3.08. The build measures the two together.

## 4. With the brood you fly, calling home and feeding

- **Rows**: a bought creature has a row in `Call home` like the rest (`Skimmer`, `Elder`).
- **Feeding**: only your own eat. A wreck within a creature's reach feeds it whoever made it, as now. A regrown one eats
  nothing for the sector it fell in, and starts from none in the next.
- **Settling** (`brood.js` `settleBrood`): a regrown one's food goes and its fall is counted, but it is not set to
  regrow. Dying or leaving after buying it keeps that.

## 5. Words on screen

| Where | Words |
|---|---|
| The block and its buttons | `Send out`; `Skimmers` (`Skimmer` for one), `Elder`, `Regrow Thresh` (the creature's name) |
| Under the price, when it will wait | `Next wave` |
| Refused, in the price's place | `390, short` · `Brood full` · `At Corporal` · `Already sent` · `Too late` · `None fallen` |
| News | `SKIMMERS AWAY` · `ELDER AWAY` · `THRESH REGROWN` · `THE ENEMY ANSWERS` · `NOT SENT · 390 CREDITS BACK` |

Nothing else is explained on the panel. No new sounds.

## 6. Tests

- **Bands**: a file for each navy attacking: every brood of none to three, every buy that fits, bought before each wave,
  every fit, the full checks (`holdsShapes`); and a refill with the brood's fire at the presence measured in flight. The
  harness must first take waves sized for one brood and flown by another. `broodmargins.mjs` gains the same as an option.
- **Orders**: each price, refusal and refund; never past four, mending and waiting ones counted; once a sector; the
  waves gain ships for an answered place, once, and none for a refill; who waits and who does not; no brood flying.
- **Regrow**: same creature, a hatchling, flies the next sector; falls again and sits out three; two fallen, the first
  comes; kept through a run's end and a save.
- **Unchanged**: a home sector with nothing pressed plays seed for seed; the navies' bays too. The most ships out is
  today's most (four creatures, a spore call's two, the ark's three), so no new performance test.

## 7. The plan: one PR

Full tier, Opus, after hangar command PR 3 (`hangar-pilots`), which edits the same files; alone in `world.js`. One order
table a side in `bayorders.js` (what it sells, needs and sends), not a second shop; the queue, prices and refunds are
shared. The lift-off uses the maw (`docksOf`), as today's code finds a bay among the plan's sacs. Wild creatures reuse
`broodwing.js`'s ship under a mark of their own: as the brood to docking, the maw, the boss, the turns (two hunt, even
with none of yours flying), kill pay and a spore call's room; never in the brood's log. Then the panel, the words, the
bands. Minor version bump.

**Found on the way, for the navies**: their orders also lift off at once while the answer starts with the next wave, and
`boughtBands` holds only the sector answered from its start. Not measured here; worth a look in PR 3 or its own fix.

## For the owner

1. **May 300 credits undo a fall?** Regrow gets round your "a few sectors", for one creature a sector, only beside the
   ark, and its stage is still lost. *Recommended: yes.* It is the one buy that clearly helps.
2. **Sell new creatures at all, when the enemy answers them?** They are company, not ease. *Recommended: yes*, as you
   chose for the navies. Else sell only replacements for the fallen: simpler, and nothing to balance.
3. **Four beside you at the most, bought ones counted?** A brood of four then buys only when one falls; a new pilot, with
   two of their own, can reach four here. *Recommended: yes*: you have said squadrons can feel overpowered.
4. **Answered ones wait for the next wave?** *Recommended: yes*; coming at once breaks a limit.
5. **The prices**: 250, 250 and 300. *Recommended: yes*, the first two as in a bay.
