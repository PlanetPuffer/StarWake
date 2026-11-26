# Consumables: single-use kit, a shop in the warp, and one wallet

Designed 2026-11-24, from the owner's review of the allies design. The owner made the main decisions in that
conversation; each is marked *(Owner)*. The designer's calls are marked *(My call)* and gathered at the end, under
"Calls for the owner to check". **Approved by the owner on 2026-11-24**, with those calls.

## Intent

The owner's words:
- On the economy: "Ensure a proper economy for this too."
- On drops: "make it so certain things drop these".

The why: the allies design needed a single-use wing beacon, and once there is one single-use item there is room for
a small set of them: a repair in a pinch, a shield refill, a burst of damage, a way to shake pursuit, a way to find
what hides. They give a run choices between the guns: when to spend, and what to carry. A shop in the warp, between
sectors, lets a run restock on the way, and drops make the fight itself a source of them.

**What exists today (checked in the code):**
- **No consumables.** `ITEMS` (`src/sim/arsenal.js`) has four kinds: primary, secondary, shield and module. Each item
  is owned at a level 1–5 in `progress.items`; nothing is used up.
- **Keys** (`src/input/input.js`, `src/main.js`): W/S throttle, A/D roll, Space boost, the mouse to fly and fire,
  1/2/3 and the wheel pick a secondary, `MODULE_KEYS` are E and F. Q, R, C (without Shift), G, X, Z, V, B and H are
  free. M is sound, the backquote the tuning panel, Escape pause, and I, K, J, L, T, N, P and Shift with digits, C
  and N are debug keys.
- **Earnings** (`endRun` in `src/sim/run.js`): score ÷ 10 (rounded down) + 100 per sector cleared + 25 per credit
  chip + what twists paid. The score includes each cleared sector's clear bonus (500 × the sector) and boss bonus
  (1000 × the sector, `BOSS_BONUS`) as well as kill points times the combo.
- **Prices** (`PRICES` in `src/sim/progress.js`): an item unlock 400–700, an item level 120–750, a track level
  150–900, a slot 600–1400, a ship 1200.
- **The route screen** (`src/ui/route.js`) shows 2 or 3 cards over the warp tunnel, picked by click or 1–3. The run is
  not yet advanced while it shows: `advanceRun` runs when a card is chosen (`takeRoute` in `src/main.js`).

## Goals

1. **Consumables:** single-use items, carried into a run, used with **F** and switched with **R**. Modules move to
   **Q and E**. *(Owner)*
2. **Six to start:** the wing beacon, repair kit, shield cell, overcharge cell, decoy and scanner pulse. *(Owner)*
3. **Two shops:** the hangar sells the full list at base price; a **warp shop** on the route screen offers 3–4 of them
   at each warp, at 1.25× the price. *(Owner)*
4. **One wallet:** in the warp shop you spend your banked credits plus what this run has earned so far. *(Owner)*
5. **Drops:** elites, aces, derelict satellites, bosses and a saved freighter drop them. *(Owner)*
6. **A proper economy:** prices that make each purchase a choice, for a new player and a veteran alike. *(Owner)*

## Non-goals

- **Levels or upgrades for consumables.** A repair kit is a repair kit. *(My call)*
- **Selling back.** Credits go one way. *(My call)*
- **Consumables for enemies or allies.** Elites keep their kits; wingmen use none. *(My call)*
- **Changing a module, a secondary or any item's numbers.** Overcharge and the repair kit sit beside overdrive and
  repair; they don't replace them.
- **Consumables in the score.** Using one never scores, and buying one never lowers the best score.

## Anti-goals: failures even if everything works

- **Consumables as the way to win.** A stack of repair kits must not replace upgrades or skill. The carry limits
  exist for this.
- **A shop that starves a new player.** The first runs' credits should still go to unlocks and levels first.
- **Too precious to use.** A player hoarding and never pressing F. Drops and the carry cap keep them flowing.
- **A use by accident, or a use that does nothing.** One press is one use, and a use that would change nothing is
  refused, not spent.
- **A warp shop that is always the same,** or one you must check every warp to stay alive.

## Constraints

- **The sim stays node-testable** and the run reproducible from its seed and its choices: the warp shop's offers come
  from their own fork of the run seed, and consumable drops from their own streams, so no existing draw (route cards,
  waves, `drops`, `derelict drops`, `salvage`) shifts. Using a consumable is player input, like a key press.
- **Saved progress** gains a stock of consumables, repaired by `mergeProgress` like every other field; an old save
  holds none. Merging twice changes nothing.
- **`ITEMS` stays the one catalogue,** so adding a kind must not leak into code that assumes every item has levels:
  `mergeProgress`'s `items` loop, `quote`'s `level` and `unlock` purchases, `ownedIds`, `armedLoadout` and the
  hangar's item cards. Each skips the `consumable` kind or refuses it.
- **No import cycles** (`tests/imports.test.js`), no new dependencies, `node --test`.
- **Each PR has a CHANGELOG `[Unreleased]` entry** and README updates (the controls and the hangar). The module keys
  move, which players will notice: the CHANGELOG says so under Changed. **Semver:** a **minor** bump (new behaviour;
  old saves load with an empty stock).

## Approaches (picked by the owner)

- **Where consumables live:**
  - **A. A new `consumable` kind in `ITEMS`, with carried counts saved in progress, picked.** *(Owner)* One catalogue,
    one shop, one HUD style, and `PRICES` keeps every price.
  - B. A separate system beside `ITEMS`. Cleaner to keep apart from levels, but a second catalogue, a second shop
    path and a second save shape.
- **Where the warp shop goes:**
  - **A. On the route screen, as a strip beside the route cards, picked.** *(Owner)* You see the next sectors and
    the shop together, so you buy for the route you take, and the warp stays one stop.
  - B. Its own screen in the warp, before or after the cards. One more screen between every sector.

## The design

### The keys *(Owner)*

| Key | Does | Was |
|---|---|---|
| **Q** | Module slot 1 | free (the allies design had put the beacon here) |
| **E** | Module slot 2 | module slot 1 |
| **F** | Use the selected consumable | module slot 2 |
| **R** | Select the next consumable you carry | free *(My call, accepted by the owner)* |
| **C** | Module slot 3, on a ship that has one (the ships design's Tender) | free; Shift+C stays a debug key *(My call)* |

- `MODULE_KEYS` becomes `['KeyQ', 'KeyE', 'KeyC']`; a ship with two module slots never reads C. The ships design had
  put the Tender's third module on R, which is now the consumables' switch, so it moves to C: the free key nearest
  the others for the left hand, under D. *(My call)*
- **F and R are presses, not holds:** each press is handed over once per step, as `selectSlot` is today, so holding F
  uses one consumable, not one a step. *(My call)*
- Everything that names the module keys follows `MODULE_KEYS`: the HUD's module row, the Loadout tab's slot labels, the
  pause screen's controls, the README and the tips. The hangar-dock design's hardpoint notes ("slot 1 (key E)", "slot
  2 (key F)") now read Q and E.

### The starter set *(Owner)*

| Consumable | Price | Effect |
|---|---|---|
| **Wing beacon** | 250 | Two wingmen for about 40 s, or one elite (allies design) |
| **Repair kit** | 150 | Restores 40% of the maximum hull at once |
| **Shield cell** | 100 | Refills the shield at once |
| **Overcharge cell** | 150 | The primary does double damage for 8 s |
| **Decoy** | 120 | Draws enemy fire away from you for 6 s |
| **Scanner pulse** | 120 | Shows every enemy for 10 s, hidden ones included |

**How each one works** *(My call, except where marked)*:
- **Repair kit:** +40% of the maximum hull, capped at the maximum. Refused at full hull ("HULL FULL").
- **Shield cell:** the shield to full, and its regen delay cleared. It works in an ion storm (a cell, not regen).
  Refused at a full shield ("SHIELD FULL").
- **Overcharge cell:** the primary's damage ×2 for 8 s, through the same damage multiplier overdrive feeds
  (`primaryShot`'s `damageMul`), so the two stack by multiplying. Matchups apply after it as always. The guns glow
  while it runs. Refused while one runs ("OVERCHARGE RUNNING").
- **Decoy:** a small beacon thrown out behind you, which drifts on with your speed and slows. For 6 s, every enemy
  within about 800 of it that takes a quarry (the allies design's darts, strafers, rammers, gunboats and frigates)
  takes the decoy as its quarry and fires at it, and enemy homing missiles inside about 250 of it turn for it, as for
  a flare. Snipers, creatures, bosses and the rest stay on you. Shots pass through it; it cannot be shot down. One at
  a time ("DECOY OUT"). It is built on the allies design's per-enemy quarry: in that pick the decoy **outranks every
  other candidate** (you and the wingmen alike) for an enemy within 800 of it, whatever the distances, and it stays
  their quarry while you are cloaked. It is an override inside its radius, not a weighted rival. *(My call)*
- **Scanner pulse:** a ring sweeps out from your ship. For 10 s every enemy in the sector is marked on the HUD, in
  view and with an edge arrow at any range, **hidden ones included** *(Owner)*: dormant mimics and veiled veilwings get
  a dashed marker of their own. They stay `hidden` in the sim, so they still can't be targeted or locked: the scan
  tells you where to look, and you wake a mimic or unveil a veilwing by shooting it, as today. Parts hidden inside a
  boss (the ovarch's glands under their plates) stay hidden: they belong to a boss you can already see. On a surface
  it marks ground targets too. Refused while a scan runs ("SCAN RUNNING").
- **Wing beacon:** as the allies design says. Refused while a beacon wing is out.

**When you can use one:** in flight, alive, in a space leg or on a surface, in any phase. Not in the warp tunnel, the
pause, or the dock. A refused use spends nothing and says why in a short message. *(My call)*

### Carrying them *(Owner, except where marked)*

- **Three kinds** carried at once, **at most 3 of each**. The Tender carries **4 kinds and 4 of each** (its
  Quartermaster trait, ships design). The caps come from the ship record `shipStats` returns, so before the ships
  design lands every ship carries 3 kinds of 3.
- **What you carry is chosen in the Loadout tab:** a Consumables row with one kind slot per kind you may carry, each
  showing how many you hold. Each ship's loadout keeps its own kinds (the ships design gives every ship its own
  loadout). A kind chosen with none held is carried at 0, so the HUD shows it out. *(My call, after PR 4, so the bar
  shows from launch as the owner asked; it was "not carried")*
- **A kind used up keeps its place at 0.** The run's carry is a count per kind, at most the kind cap of kinds; the HUD
  greys a kind at 0, and R and the selection after a use skip it (with every kind out the selection stays put, and F
  says the kind has none left). A pickup or a purchase of it brings it back. *(Owner, after PR 4: the bar must show all
  the time, and switching skips the kinds that are out; it was "a kind slot is taken only while its kind has at least
  one left")* A kind not carried joins at the end while a kind slot is free, else takes the place of the first kind
  that is out, so a run launched with three kinds can still try a fourth. *(My call)*
- **At launch** the run takes up to the cap of each chosen kind from your stock. **Unused ones stay yours:** when the
  run banks, whatever is left goes back to the stock, dying included. *(Owner)*
- **Nothing is saved until the run banks,** as with credits today: closing the page banks the run (`pagehide` →
  `endRun`), and a crash leaves the stock as it was at launch. *(My call)*
- **The run record** carries the carried counts and the selected kind across warps and legs (`advanceRun`,
  `foldLeg`'s `carry`), and what is running (an overcharge's seconds, a scan's) runs on across a descent. A warp ends
  whatever runs. *(My call)*
- **The stock** has no cap. What limits use is the carry. *(My call)*
- **Mid-run** the Loadout tab shows the Consumables row but you can't change it; the warp shop is the only way to add
  a kind during a run. *(My call)*

### The HUD

- **A consumables panel** beside the module row: one icon per kind carried, with its count, the selected one outlined
  and keyed **F**, and a small **R** to switch. *(Owner: show the selected one and the counts; My call: the look.)*
- **R** steps through the kinds you carry with one left. A kind stays on the panel at 0, greyed, when its last one is
  used, and the selection moves to the next kind with one left; with every kind out it stays put. *(Owner, after PR 4;
  it was "a kind leaves the panel when its last one is used")*
- **A use** flashes the panel and shows a short message: "REPAIR KIT · +40 HULL", "SCANNER PULSE · 10 S".

### The hangar

- A **Consumables** section in the Shop tab (`hangarSections` in `src/ui/hangar.js`), after Modules, sells the full
  list at base price: a card each, with the price on its button, the blurb and "Held: N". A click buys one. *(Owner:
  the full list at base price; My call: the look.)*
- **Reset progress** clears the stock, as it clears what you bought; the encounters and, with the ships design,
  mastery stay. *(My call)*

### The warp shop *(Owner, except where marked)*

- **Where:** on the route screen at each warp, as a strip beside the route cards (below them on a phone width). It
  fades in with the cards.
- **What it offers:** 3 or 4 consumables, drawn at random each warp from their own fork,
  `createRng(hashSeed(run.seed, 'warp shop', k, route))` where `k` is the next sector and `route` the route so far, so
  the cards' draws never shift. Four with odds of 1 in 2, no kind twice. *(My call: the odds.)* While the list has
  fewer than six kinds (the beacon comes with the allies design's PR 1 and the decoy with this design's PR 4), it
  offers 3, so a warp never shows the whole list. *(My call)*
- **The price:** 1.25× the base price, rounded up to a multiple of 5: the beacon 315, the repair kit and the overcharge
  cell 190, the shield cell 125, the decoy and the scanner 150. *(Owner: 1.25×; My call: the rounding.)*
- **Buying:** a click buys one. An offer can be bought again while you can carry it: under its kind's cap, and, for a
  kind you don't carry, while you have a free kind slot or a kind that is out (it then joins your carried kinds, in
  the out kind's place when no slot is free). What you buy goes into the
  run's carry at once. *(My call)*
- **The keys:** the route cards keep 1–3. The shop is clicked, or reached with Tab and Enter; it has no number keys,
  so picking a card never buys by accident. *(My call)*
- **The strip shows the wallet:** "CREDITS 3,240 · BANK 2,100 + THIS RUN 1,140".

### One wallet: the accounting *(Owner: one wallet; My call: how it is kept)*

- **What the run has earned so far** is what `endRun` would pay if the run ended now. That sum moves out of `endRun`
  into one pure function, `runCredits(run, sim)`: score ÷ 10, the sectors cleared, the chips, what twists paid, minus
  what the run has spent in the warp shop. `endRun` and the warp shop both call it, so they can never disagree. At the
  route screen the run is not yet advanced, so the sector just flown is counted through its `sim`, as `endRun` counts
  it.
- **The wallet** in the warp shop is the bank (`progress.credits`) plus `runCredits(run, sim)`.
- **A purchase** adds its price to `run.spent`. Saved progress is not touched mid-run: the bank changes only when the
  run banks.
- **When the run banks,** the bank becomes `progress.credits + runCredits(run, sim)`. The run's own total may be
  negative (it spent more than it earned, using banked credits), and that is how the bank pays for what you bought.
- **The bank can't go negative:** the shop refuses a price above the wallet, and neither side of the wallet falls
  during a run (the score never drops, nothing earned is taken back, and the hangar is closed mid-run), so the bank
  after banking is always at least 0. A test drives random runs with purchases and checks it. *(The brief's "a run's
  banked total can't go negative" is read as the bank after the run, not the run's own total: flooring the run's own
  total at 0 would make spending banked credits mid-run free.)*
- **The run summary** gains a "Warp shop −1,140" line beside score, sectors, chips and twists, and `mergeSummary`
  repairs the new field.

### Drops *(Owner, except where marked)*

- **From their own streams,** so existing drops don't shift: a new `supply drops` fork of the sector seed decides
  whether something drops a consumable and which. The existing rolls (`drops`, `derelict drops`, `salvage`) are made
  exactly as now.
- **Elites and aces** drop one 1 time in 3, as well as the credit chip they always drop.
- **Derelict satellites** drop one 1 time in 4, replacing some chips: the derelict's own roll still decides a hull
  patch 1 time in 3 (`DERELICT_HULL`); when it would be a chip, the `supply drops` stream turns it into a consumable 3
  times in 8, so a quarter of all derelicts drop one.
- **Bosses always drop one, and so does a saved freighter** (allies design). These go straight into your carry with a
  message ("+1 REPAIR KIT"), with no pickup to chase, since a guaranteed drop should never fade in a hard fight.
  *(My call: straight to the carry.)*
- **Salvage-field sectors drop more often:** the elites', aces' and derelicts' odds double (2 in 3 and 1 in 2), as
  `SALVAGE_DROPS` doubles the kills' drops, and one drifting piece of salvage in six is a consumable, rolled on the
  `supply drops` stream. *(Owner: more often; My call: double, and the drift.)*
- **Which one:** evenly from the whole list, so a drop can bring a kind you have never tried. *(My call)*
- **Where it goes:** a pickup (a new `kind` in the pickup pool, with the consumable's id), pulled in by the magnet and
  fading after `DROP_LIFE` like other drops. Picked up, it joins your carry if the kind is under its cap, or takes a
  free kind slot, or the place of a kind that is out. If none, it goes to your stock, banked with the run like a chip, dying included. A drop is never
  wasted. *(My call)*

### The economy, checked

> Superseded for bosses: they now pay about one hangar upgrade each, with no combo, so these figures are high. See
> `2026-11-25-boss-pay-design.md`, "Before and after".

The figures below are this design's own estimate from the code: `planWaves` averaged over 300 seeds and the five
environments, the score's bonuses, and an average combo of 1.5–2.5 on kills (an assumption).

**What a cleared sector pays** (score ÷ 10, plus 100, plus chips):

| Sector | 1 | 2 | 3 | 4 | 6 | 8 |
|---|---|---|---|---|---|---|
| Credits | ~670–1,040 | ~1,010–1,520 | ~1,280–1,900 | ~1,840–2,730 | ~2,370–3,450 | ~2,850–4,100 |

So the owner's "about 400–700 a sector" holds only for a sector you die in before its boss. A cleared sector pays more,
and more each sector, because the clear bonus (500 × the sector) and the boss bonus (1000 × the sector) count in the
score. A run that clears 2 sectors and dies in the third banks about 2,500–3,500; one that clears 5 banks about
8,000–9,000.

**The checks:**
- **A new player** banks about 1,000–2,500 from a first run. A first item level costs 120–250 and an unlock 400–700, so
  a repair kit at 150 is "this, or a level": a real choice, and upgrades stay the better long-term buy.
- **A mid-game run** (clearing 3–5 sectors) banks about 4,000–9,000. Carrying a full set of 9 costs about 1,300 at
  base price, so about 15–30% of such a run.
- **A veteran** who owns everything has nothing else to buy: today, maxing every track, item and slot and buying both
  ships costs about 48,500 credits. The ships design makes the tracks per ship and adds three gun tracks, so maxing
  all six ships comes to about 114,400 on top of the shared items. Consumables become the sink that
  keeps credits meaning something.
- **Drops** bring roughly 1–3 a cleared sector: the boss's 1, about one in four of the 2–9 derelicts if you shoot them
  all, and a third of the 1–2 elites a wave may hold from sector 4. That roughly covers what a run uses once it is
  going, so the shops matter most at launch and for the kinds you want.
- **Prices against each other:** the shield cell is cheapest because a shield refills itself anyway; the beacon is
  dearest because it is two ships for 40 s. A repair kit's 40% (40 hull on a stock Wayfarer, 64 at Hull level 5)
  beats a hull patch (15%) and a repair module's 25–50 over 3 s, for the price of an item level.
- **Derelicts stay a side errand** (space-content design, Anti-goals): a derelict now yields about 45 credits' worth
  on average (a quarter of a ~150 consumable, plus the chips that remain), against about 17 today. Each sector has a
  fixed 2–9 that never respawn, so they can't be farmed, and they stay well under what the sector's kills pay.

The owner's prices stand. If play shows drops make the shops pointless, the first lever is the derelicts' 1 in 4.

## Delivery

Each PR is playable on its own, merged when done, and gets its own plan when its turn comes. *(My call: the split and
the order.)* Consumables come after the difficulty curve and before the allies design's PR 1, which adds the beacon.

1. **Consumables and the keys:** the `consumable` kind, its prices in `PRICES`, the saved stock and its repair; each
   loadout's kinds; the carry through the run record and the legs; the keys (modules to Q and E, F and R); the HUD
   panel; the hangar's Consumables section; the repair kit, shield cell, overcharge cell and scanner pulse. Tests:
   `mergeProgress` repairs the stock; `level` and `unlock` refuse a consumable; one press is one use; refused uses
   spend nothing; the carry caps; unused ones return on banking, dying included; the module keys.
2. **The warp shop and one wallet:** `runCredits` out of `endRun`, `run.spent`, the strip on the route screen, the
   offers from their fork, the summary line. Tests: offers are reproducible and never shift the cards; the wallet
   test above; a purchase never lets the bank fall below 0.
3. **Drops:** the `supply drops` stream, the pickup kind, the elite, ace, derelict and salvage rules, the boss's
   delivery (and the freighter's, once the allies design's distress call lands). Tests: today's drops are unchanged
   for a seed; the odds over many seeds; a full carry sends drops to the stock.
4. **The decoy,** after the allies design's PR 1 builds the per-enemy quarry.

The **wing beacon** joins the list in the allies design's PR 1.

## Left to the builder

- The look of the consumables panel, the pickups, the scanner's ring and markers, and the decoy.
- How a consumable's numbers sit in `ITEMS` (a `base` with no levels fits `statsFor`).
- The messages' exact words.
- Every number marked *(My call)*: the decoy's 800 and 250, the warp shop's odds of a fourth offer, the drift's 1 in 6.
- A debug key to fill the carry (marking the run assisted).

## Calls for the owner to check

Decided by the owner and not repeated here: the keys (modules on Q and E, F to use, R to switch); a `consumable` kind
in `ITEMS`; the warp shop on the route screen; the six consumables and their prices; three kinds of three, the
Tender four of four; unused ones kept; the hangar at base price; the warp shop's 3–4 random offers at 1.25×; one
wallet; the drop sources and their odds.

Still the designer's calls:

1. **The Tender's third module on C** (it was on R in the ships design). Shift+C stays the debug credits key.
2. **How each consumable works:** overcharge stacks with overdrive; the shield cell works in an ion storm; the decoy
   fools only the roles that take a quarry and can't be shot down; the scanner marks hidden enemies but doesn't make
   them targetable, and leaves boss parts hidden.
3. **A use that would do nothing is refused and not spent.**
4. **What you carry is chosen per ship in the Loadout tab,** fixed for the run except through the warp shop and
   pickups; a kind whose last one is used stays on the bar at 0, and a new kind takes its place only when no kind slot
   is free.
   - **The decoy overrides** every other quarry within 800, while you cloak too.
   - **Three offers** in the warp shop while the list has fewer than six kinds.
5. **Nothing is saved until the run banks,** so a crash leaves the stock as it was at launch.
6. **The stock has no cap;** Reset progress clears it.
7. **The warp shop:** 4 offers with odds of 1 in 2; prices rounded up to 5; buy repeatedly up to the carry; no number
   keys.
8. **The wallet's accounting,** and the reading that the bank, not the run's own total, can't go negative.
9. **Drops:** bosses' and freighters' straight into the carry; the derelict's chips turned into consumables 3 times in
   8; salvage doubling and one drifting piece in six; the kind evenly from the whole list; a full carry sends drops to
   the stock.
10. **The economy's correction:** a cleared sector pays about 700–4,000 depending on the sector, not 400–700; the
    prices still hold, and the derelicts' odds are the first lever if drops make the shops pointless.
11. **Delivery:** four PRs, before the allies design's PR 1 (the decoy after it).


## Built

### PR 1: consumables and the keys

- Numbers as above; none moved in the build. The four are `repairkit`, `shieldcell`, `overcharge` and `scanner` in
  `ITEMS` (the modules hold `repair` and `overdrive`), each with only a `base`: `statsFor` reads it at any level, and
  `LEVELLED_IDS` (every item but the consumables) is what `mergeProgress`'s items, `level` and `unlock` read.
- *(My call, while building)* **The stock is never touched mid-run, in memory either.** The run records what it took
  at launch (`run.took`), and banking sets the stock to what it was, minus what was taken, plus what is left. Saved
  progress can be written mid-run (the debug `Shift+C`), so taking them out of the stock at launch would have saved a
  stock without them; this way a crash leaves the stock as it was at launch, as the design asks.
- *(My call, while building)* A use applies on the step it is pressed, before the guns fire, so an overcharge drives
  that step's shot, and a scan or overcharge runs its full 10 s or 8 s from there.
- *(My call, while building)* **Mid-run the Loadout's Consumables row shows the run's carry** (each kind and how
  many are left), not the loadout's kinds, since the carry can differ from them once a kind is used up.
- *(My call, while building)* F and R count only without Shift: `Shift+R` is the debug fill (the first kinds the
  ship carries, the most of each; what is left banks with the run, as `Shift+C`'s credits do). C is in `MODULE_KEYS`
  but no ship has a third module slot yet, so nothing reads it; **when the ships design's Tender lands, C must not
  count while Shift is down**, or `Shift+C` would start its third module.
- *(My call, while building)* The look: the panel sits left of the module row, a square dial per kind with its
  count, the selected one lit and keyed F, a small R when there is a choice; it flashes on a use. The scanner's ring
  sweeps out from the screen centre (the ship sits there in the chase view). A scan puts a ring on every enemy it
  marks in view and an arrow on every one out of it at any range, both dashed on a hidden one; ground guns are marked,
  a surface's objectives and a boss's parts keep their own markers. An overcharge makes the ship's lights glow and
  pulse, as an overdriving elite's do. The sounds are the repair hum, the overdrive's and the pickup blip.
- *(My call, while building)* The refusals read "HULL FULL", "SHIELD FULL", "OVERCHARGE RUNNING", "SCAN RUNNING" and,
  with nothing carried, "NO CONSUMABLES CARRIED". The pause screen's controls gain the module and consumable keys,
  written from `MODULE_KEYS`.

### PR 2: the warp shop and one wallet

- Numbers as above; none moved in the build. The shop lives in `src/sim/warpshop.js` (pure): `warpPrice`,
  `warpOffers`, `walletOf`, `offerRefusal`, `warpShop` and `buyOffer`. `runCredits(run, sim)` in `run.js` is the one
  sum; `endRun` banks `progress.credits + runCredits(run, sim)`.
- *(My call, while building)* **The offers are shown in catalogue order,** not the order drawn, so the same kinds
  always sit in the same places. With fewer than six kinds the fourth offer's 1-in-2 roll is not drawn at all.
- *(My call, while building)* **A purchase goes onto the frozen sim's carry** (`sim.player.consumables`), as the
  debug fill does: the run is not yet advanced on the route screen, and `advanceRun` and `endRun` both read the carry
  there, so a page closed on the route screen still banks what was bought (unused ones go to the stock, as a kind
  picked up mid-run does through `bankStock`). A new kind joins at the end of the carry; the selection is unchanged.
- *(My call, while building)* The carry caps are `shipStats(progress).carry`, as `launchCarry` and the debug fill
  read them.
- *(My call, while building)* **The summary's `credits` is the net** (what the run earned less `spent`), so it may be
  below 0: `mergeSummary` keeps it a whole number of any sign, and `spent` a whole number of at least 0 (0 for a
  summary saved before this PR). The summary shows "Credits earned −346" for such a run and "Warp shop −470" after
  the earnings when anything was spent.
- *(My call, while building)* The wallet line shows a run in the red as "+ THIS RUN −300". An offer that can't be
  bought is disabled and says why: "NOT ENOUGH CREDITS", "CARRY FULL" (its kind at the cap) or "NO FREE SLOT". One you
  carry says "CARRYING 2". Nothing can be bought until the cards have faded in, nor once a card is chosen (the route
  state's `open`). A purchase plays the pickup blip.
- *(My call, while building)* The strip sits right of the cards, 250 px wide, and drops below them under 1100 px (three cards and the strip need 1072). An offer the carry has no room for says so ahead of the credits, since no credits would get past it; a held Enter buys one, not one a repeat.

### PR 3: drops

- Numbers as above; none moved in the build. The odds are `ELITE_SUPPLY` (1/3), `DERELICT_SUPPLY` (3/8) and
  `SALVAGE_SUPPLY` (1/6) in `world.js`, the first two times `SALVAGE_DROPS` in a salvage field. Every roll and every
  kind comes from `createRng(seed).fork('supply drops')`, drawn only after the roll it joins (the derelict's hull
  patch, the salvage piece's hull-or-chip), so `drops`, `derelict drops` and `salvage` draw exactly as before. A test
  pins a seed's drops from before this PR.
- *(My call, while building)* **The pickup** is `kind: 'consumable'` with the consumable's id in `item`, a violet gem
  beside the green hull patch and the gold chip. An elite's or an ace's sits a ship's radius above its chip, so the two
  don't overlap. The pickup pool's cap (`MAX_PICKUPS`) holds for it as for any drop: with the pool full a drop is
  lost, but its roll is still made, so the stream never shifts.
- *(My call, while building)* **No room in the carry** (its kind at the cap of each, or not carried with every kind
  slot taken, the check the warp shop makes, now `carryRefusal` in `consumables.js`) **stows it:** `sim.stowed`, then
  `run.stowed` across warps and legs, as the chips are kept, and the stock gains it when the run banks, dying included.
  A kind with room joins the carry at the end (or in the place of a kind that is out), the selection unchanged unless
  the selected kind is out, when it moves onto one with one left (after PR 4).
- *(My call, while building)* **The boss's delivery** comes when the sector's own boss falls and clears the sector, in
  space or on a planet's orbit leg, right after the clear is paid; a debug boss clears nothing and delivers nothing.
  It is one `supply` event, its message shown between the clear's line and the gate's: "+1 REPAIR KIT", or
  "+1 REPAIR KIT · TO STOCK" with no room. A pickup with no room says the same.
- **The freighter's seam:** the world's `deliver(id)` is how a consumable reaches you with no pickup. The allies
  design's saved freighter calls it when it lands; nothing is written for it now. The `supply` event carries no
  source, and `main.js` times its message for the boss (between the clear's line and the gate's), so the freighter's
  PR gives its delivery its own timing.
- *(My call, while building)* A salvage piece's roll is made only when the piece is sent (a clear spot found), as its
  hull-or-chip roll is.

### PR 4: the decoy

- Numbers as above; none moved in the build: 6 s, a reach of 800, a pull of 250, 120 in the hangar and 150 in the
  warp shop. They are the item's `base` (`{ duration: 6, reach: 800, pull: 250 }`), copied onto the decoy when it is
  thrown. The decoy sits before the scanner in `ITEMS`, as in the starter set's table, so the list reads repair,
  shield, overcharge, beacon, decoy, scanner. With six kinds the warp shop's fourth offer (PR 2's 1 in 2) is drawn,
  and drops and the distress call's gift draw their kind over six, so a given seed's consumable drops change kind.
- *(My call, while building)* **The decoy in the sim** is `sim.decoy`, null or a ship-shaped record (`id`, `alive`,
  `left`, `reach`, `pull`, `radius`, `flight`) that the missiles' homing can follow, but never in `foesOf`: no bolt,
  missile, mine, blast, beam or flare touches it. Its id comes from the world's ship counter, so a missile's
  `targetId` can never mistake it for a ship. It leaves your tail (1.2 ship radii back) at your velocity plus 15 back,
  keeps 0.6 of its speed each second (about 2 s of your speed in all) and, over a surface, is held 3 above the
  ground. It draws no random numbers.
- *(My call, while building)* **The quarry is an override, not a pick.** `wingQuarry(ship)` became
  `sideQuarry(ship, sim)`: a live decoy within its reach of a role that takes a quarry, else the wingman or freighter
  its pick holds. Everything that read the quarry reads it: what the enemy flies at, whether it may fire (`visible`,
  which asks nothing of you, so a cloak doesn't hide the decoy), its pull-up goal, the frigate's missiles and roster
  seeker, and the wingmen's nudge toward an enemy on the freighter (an enemy the decoy has is not on the freighter).
  The pick (`ai.quarry`, re-picked every 1.5 s) and a distress raid's hold on its freighter run on beneath it,
  untouched, so the decoy takes hold the step it is out, lets go the step an enemy leaves its reach or it ends, and
  what was there comes back exactly. Within its reach it wins whatever the distances, as the design asks.
- *(My call, while building)* **The missile pull fits the seeking flares.** That redesign deleted the lure (`lured`
  and every lure path), and none is revived: each step, before the ordnance pool homes, every live enemy missile with
  a target within the pull has its `target` and `targetId` set to the decoy, and the pool homes it there as on any
  ship. It turns whatever it was homing on (you, a wingman, the freighter), a boss's homing missiles too (the
  dreadnought's salvo); flak, mines and a leviathan's globs are not missiles and are not pulled. Your side's missiles
  are never pulled. A missile homing on the decoy that reaches it (within its radius, 1, plus `MISSILE_FUSE`) goes off
  on it harmlessly; one still on its way when the decoy ends has lost its target (`targetable`) and flies on
  unguided, as one whose target dies does. A missile on the decoy no longer homes on you, so the missile warning and
  your flares let it go.
- *(Found in review)* **Fire at an unseen player stays off.** A decoy makes `visible` true while you cloak, which
  exposed two gaps that already stood for a wingman quarry: a frigate's swarm (which only ever seeks you) now holds
  fire while you are unseen, and a rail elite's glint is called off when it can no longer see what it flies at
  (`visible`, now exported from `ai.js`), not whenever you are unseen, so a decoyed rail elite fires at the decoy
  while you cloak.
- *(Ruling)* **An elite's kit secondaries stay on you,** as they did for an elite on a wingman: its seekers, flak,
  mines and EMP lock and fire at you while you are seen, and only its gun goes for the decoy. A seeker launched
  within the pull is turned. Sending kits at the side quarry is in the backlog.
- *(My call, while building)* **A rammer that reaches the decoy goes off on it,** as on you: its blast hurts every
  ship near it, either side's, and leaves the decoy whole. Otherwise a rammer would circle it for 6 s.
- *(Ruling)* **The bosses don't take it.** Their behaviours are built round your ship and none takes a quarry; the
  dreadnought, leviathan and ringfort reworks (#93, #95, #96) kept it so. Only their homing missiles inside the pull
  are turned *(Owner, 2026-11-25: keep it)*. The encounters show builds sims that carry no consumables, so it is unaffected.
- *(Ruling)* **It shows on the radar,** as a ring in the ally colour (a wingman is an ally dot, an enemy elite a ring
  in its own glow), after the freighter and before the drops, and it drops off past the rim, since past 800 of you
  it fools nothing near you.
- *(My call, while building)* **It stays in its leg.** A descent or a climb-out builds a new sim with none, and a warp
  ends it, as a warp ends whatever runs. Your death doesn't end it.
- *(My call, while building)* The use reads "DECOY · 6 S" and plays the pickup blip; the refusal, while one is out,
  is "DECOY OUT". Its icon is a diamond round a spark. The beacon is a small spinning octahedron in the ally colour,
  its core flashing twice a second in a soft halo, a thin ring turning round it, fading out over its last 0.5 s.
