# Ships: six hulls with roles, and progression that belongs to each

Drafted 2026-11-23, after the routes and planets designs. Three PRs, in order. Not yet brainstormed with the owner:
every design choice below is the designer's, marked *(My call)*, and gathered in the last section for the owner.

## Intent

The owner's words: "We need more per ship progression. And more selectable ships for user to pick from."

The why: today a ship is a set of multipliers on one shared career (`src/sim/progress.js`). `SHIPS` holds the
Wayfarer, Interceptor and Gunship as speed, turn, boost, hull and shield factors; the three upgrade `TRACKS`, the
secondary and module slots and the single saved `loadout` are shared, so buying a ship hands it every upgrade you
already own. Switching ships changes the numbers, not the game. A ship should be a way to play, and flying one
should grow that ship.

## Goals

1. **Six ships, each with a role.** The three you know plus three new ones. Every ship has one trait (a passive rule,
   not a bigger number), its own slot layout and its own look.
2. **Progression per ship.** Each ship has its own Hull, Engines and Boost levels, one signature track only it has,
   its own slots and its own loadout.
3. **Mastery, earned by flying.** Sectors cleared and bosses downed in a ship raise its mastery. Each of its three
   ranks offers a choice of two perks, swappable in the hangar. Mastery is never sold.
4. **New ships pace the game.** The new three cost credits and need a milestone: a boss downed.
5. **No save loses anything.** Every credit a player spent is still on their ships after the update.

## Non-goals

- **No new weapons, items or item prices.** Item levels stay shared across ships: an item is yours, not a hull's.
- **No ship choice mid-run.** The ship is fixed at launch, as today (the Shop is greyed out from the pause screen).
- **No cosmetic shop or liveries.** Every ship keeps the player's one `shipSeed` and `pickPalette(rng, 'player')`.
- **No downgrade path.** An older build reading the new save would see level-1 tracks; nothing supports that.

## Anti-goals: failures even if everything works

- **A ship strictly better than another.** If one ship is the answer, the other five are clutter.
- **A trap ship.** A ship that costs a milestone and credits, then plays worse at everything.
- **A must-take perk.** If one perk of a pair is always right, the choice is noise. Every perk has a cost.
- **A Wayfarer you have to leave.** The starting ship must clear as deep as any other in good hands.
- **A lost purchase.** Any old save whose spent credits no longer show up as levels, slots or ships.
- **Mastery as a grind.** The first rank should come within two ordinary runs.

## Constraints

- The sim, gen and progress logic stay node-testable with no DOM or WebGL; the dock stays UI over pure models
  (`hangar.js`, `dockmodel.js`).
- Three.js 0.170, plain ES modules, the esbuild single-file build, `node --test`, no new dependencies, and no import
  cycles (`tests/imports.test.js`).
- **The three existing hulls stay identical for the same seed:** the same rng draws in the same order in
  `wayfarerDesign`, `interceptorDesign` and `gunshipDesign`, and the same `ROLE_RADIUS`. New designs are new
  functions. `SHIP_IDS` only grows, at the end.
- **Saved progress is repaired field by field** by `mergeProgress`, as now, and running it twice changes nothing.
- Each PR has a CHANGELOG `[Unreleased]` entry and README updates. **Semver:** a **minor** bump (new, compatible
  behaviour; old saves migrate forward).

## Approaches

- **A. Per-ship everything, picked.** Each ship owns its tracks, slots, loadout and mastery; items stay shared.
  It is what "per ship progression" asks, and it makes a new ship a fresh build. It costs a save migration and
  a Shop that shows one ship's upgrades at a time. *(My call.)*
- B. Shared tracks, mastery per ship only. No migration and cheap, but a new ship still arrives fully upgraded, so
  ships stay reskins with a perk list.
- C. Ship levels from flying, each level a flat stat gain. All earned, nothing bought, but a ship you fly more is
  then strictly better than one you fly less, which breaks the sidegrade rule; tracks would also have to go.

## The design

### The six ships

Multipliers keep today's meaning (`shipStats` scales flight, hull and shield). The three existing ships keep their
numbers, slot caps (3 secondary, 2 module) and hulls; each gains a trait and a signature track. All numbers are
intent; the builder tunes them.

| Ship | Role | Speed/turn/boost/hull/shield | Slots (open at purchase → most) | Trait |
|---|---|---|---|---|
| **Wayfarer** | All-rounder | 1 / 1 / 1 / 1 / 1 | 1+1 → 3+2 | **Patchwork:** a warp repairs 30% of the hull, not 20% |
| **Interceptor** | Long-range striker | 1.15 / 1.15 / 1.2 / 0.75 / 1 | 1+1 → 3+2 | **Long reach:** its rail driver and Lance reach a third further |
| **Gunship** | Brawler | 0.88 / 0.85 / 1 / 1.5 / 1.2 | 1+1 → 3+2 | **Bulkheads:** no single hit takes more than 20% of its maximum hull |
| **Tender** | Support | 0.95 / 0.95 / 1 / 1.1 / 1.1 | 1+2 → 2+3 | **Relay:** when one module's run ends, the others' cooldowns drop by 3 s |
| **Nightjar** | Stealth | 1.1 / 1.05 / 1.1 / 0.9 / 0.8 | 1+1 → 2+2 | **Shade:** its cloak cools down in half the time |
| **Mattock** | Heavy missile carrier | 0.82 / 0.78 / 0.7 / 1.6 / 1 | 2+1 → 4+1 | **Deep racks:** every secondary holds one more charge |

- Slots read secondary+module. The Tender's third module slot is on key R (Q is the allies spec's beacon key) and the Mattock's fourth secondary on 4
  *(My call: both keys are free today; Shift+4 stays a debug key)*. `MAX_SECONDARY_SLOTS` becomes 4 and
  `MAX_MODULE_SLOTS` 3, with each ship's own cap in `SHIPS`.
- **Grounded in the code:** Patchwork is `WARP_REPAIR` in `run.js`, so the run records the ship it was launched in.
  Long reach scales the rail's `range` 1400 and the Lance's 1200. Shade scales the cloak's `cooldown`, which today
  makes enemies fly to `sim.lastSeen` and hold fire. Relay hooks the module stop that `modules.js` already reports.
- **The designer's examples, moved where the code fits better** *(My call)*: the rail/lance ship is the Interceptor,
  whose needle hull already carries the long rail barrel; the heavy with an extra secondary and slow boost is a new
  ship, the Mattock, rather than the Gunship, so no owned ship gets slower.
- Traits live as data on `SHIPS` (an id and its numbers); each rule is applied where its system already lives
  (`run.js`, `damage.js`, `modules.js`, `weapons.js`), read from the ship record `shipStats` returns. The new names
  are plain words chosen not to echo other games *(My call)*.

**Signature tracks**, one per ship, five levels on the same price ladder as Hull, Engines and Boost:

| Ship | Track | Per level |
|---|---|---|
| Wayfarer | **Tractor** | Drops pull in from 20% further (today `MAGNET` = 50) |
| Interceptor | **Afterburner** | +4% boost top speed |
| Gunship | **Plating** | +6% shield capacity |
| Tender | **Workshop** | −5% module cooldowns |
| Nightjar | **Baffles** | +0.5 s cloak duration |
| Mattock | **Loaders** | −5% secondary recharge time |

### Looks

Three new designs in `src/gen/shipplan.js`, each worn and lopsided like the others (`lopsided`, patches,
greebles), each returning `hardpoints` for its own slot count so `hardwareParts` fits them unchanged:
- **Tender:** a tall, blunt work hull with a dorsal crane boom, two side tanks and three module housings round
  the engines. Radius 2.8–3.4.
- **Nightjar:** a flat flying wing with a serrated trailing edge, engines buried in the wing and a slit canopy. The
  smallest, radius 2.2–2.6: its hit area is part of its trade.
- **Mattock:** a long blunt-nosed hull with box missile racks down both flanks and two heavy engines. The largest,
  radius 3.6–4.2.

Each reads apart from the other five from the chase camera; `tests/hardware.test.js`'s sweep covers all six.

### Progression per ship

- **Tracks:** Hull, Engines, Boost and the ship's signature track, each 1–5, per ship. Prices as `PRICES.track`.
- **Slots:** per ship, up to its cap. Prices as today, plus 2200 for a fourth secondary and 1800 for a third module.
- **Loadouts:** each ship keeps its own fit, saved as `loadouts: { [shipId]: loadout }` *(My call: a shared
  loadout across different slot layouts would hide picks in slots a ship lacks)*.
- **A new ship** arrives with every track at 1 and its slots at the "open at purchase" count *(My call)*.
- **Purchases name the ship:** `{ kind: 'track', ship, id }` and `{ kind: 'slot', ship, group }`, so a track can be
  bought for a ship you are only looking at.

### Unlocking ships

| Ship | Price | Milestone |
|---|---|---|
| Interceptor, Gunship | 1200, as today | None |
| Tender | 1800 | Down the carrier |
| Nightjar | 2200 | Down the dreadnought |
| Mattock | 2600 | Down the leviathan |

- **Milestones read `progress.defeated`** *(My call, a better fit than "reach sector N")*: the save already counts
  bosses killed, so a veteran's past bosses count at once. The save records no deepest sector (`best` is a score),
  so a sector milestone would make veterans redo what they did. The carrier and dreadnought open sectors 1–2; the
  leviathan joins from sector 3 (`ALL_BOSSES_FROM`).
- A locked ship's card shows its milestone and price, with the button disabled; `buy` refuses with `'milestone'`.

### Mastery and perks

- **Earning** *(My call)*: when a run is banked (`endRun`), the ship it was launched in gains 1 mastery per sector
  cleared and 1 per boss downed (the run's `defeated` of carrier, dreadnought and leviathan). A cleared sector has
  always downed its boss, so it is worth 2; a boss you die after is worth 1. **Assisted runs earn none**, so the debug
  keys cannot farm it. The run summary shows the mastery gained and any rank reached.
- **Ranks** at 10, 30 and 60 mastery *(My call: a run clearing 3–5 sectors earns 6–10)*. The hangar's bar fills
  toward the next rank.
- **Perks:** each rank offers two. A newly reached rank fits its first perk until you choose *(My call)*. Swapping is
  free, between runs, in the hangar. Every perk carries a cost, and a test checks each has one.

| Ship | Rank 1 | Rank 2 | Rank 3 |
|---|---|---|---|
| Wayfarer | **Ballast** +10% hull, −5% speed / **Trim** +5% speed and turn, −10% hull | **Scrapper** hull patches mend 25%, chips pay 15 / **Prospector** chips pay 40, patches mend 10% | **Second wind** once a sector at 20% hull the shield refills; −10% shield / **Field kit** warp repair 45%; −10% boost refill |
| Interceptor | **Needle** rail pierces +1; −10% rail rate / **Hair trigger** Lance charges 20% faster; −15% Lance damage | **Slipstream** a kill while boosting refunds 20% boost; −5% hull / **Dogfighter** +8% turn; −5% speed | **Marksman** +20% damage beyond 600, −20% inside 200 / **Knife fighter** the reverse |
| Gunship | **Ablative** +15% shield; regen waits 1 s longer / **Quick seals** regen 1 s sooner; −10% shield | **Broadside** +10% primary rate; −15% boost / **Ram plate** collisions hurt you half as much and enemies more; −5% turn | **Fortress** −10% damage taken while not boosting, +10% while boosting / **Momentum** the reverse |
| Tender | **Long shift** modules run 25% longer; cooldowns +10% / **Turnaround** cooldowns −15%; runs 20% shorter | **Deep weld** repair heals 40% more; drone −20% damage / **Twin wing** drone fires 30% faster; repair −20% | **Spare parts** once a sector a module skips its cooldown; −1 secondary charge / **Steady supply** +20% shield regen while a module runs; −10% hull |
| Nightjar | **Deep shade** cloak +1 s; cooldown +20% / **Flicker** cooldown −25%; cloak −1 s | **Ambusher** first shot out of a cloak +50%; −5% primary damage / **Vanish** cloaking drops every missile's lock on you; cloak −0.5 s | **Low signature** enemy locks on you take 25% longer; −10% hull / **Night run** +20% boost while cloaked; −10% shield |
| Mattock | **Heavy loads** +10% secondary damage; +10% recharge / **Fast loaders** −15% recharge; −10% damage | **Thick skin** +15% hull; −10% boost / **Sprint motors** +20% boost; −10% hull | **Barrage** blasts 20% wider; −10% damage / **Hard lock** lock-ons 25% faster; blasts 10% smaller |

### Balance guardrails

- **No dominance, tested:** for every pair of ships, each beats the other on at least one of speed, turn, boost,
  hull, shield, smaller radius, secondary cap or module cap. The test runs over `SHIPS`, so a seventh ship joins it.
- **Perks are sidegrades:** every perk's data has an upside and a downside; the test refuses a perk without one.
- **The Wayfarer stays viable:** it keeps the cheapest path (no unlock) and the most flexible layout; the builder
  playtests that it clears as deep as the others and records it in the PR.
- **Prices stay per ship,** so a second ship is a second investment, not a discount on the first.

### The hangar

The Shop's **Ships** section becomes a strip of six ship cards at the top *(My call: no fourth tab and no new
accent token)*. Selecting a card views that ship; **Fly this** still chooses it.
- **The viewed ship's panel:** its role and trait, its mastery bar with rank and points, and its three ranks, each
  with its two perks as a toggle (unreached ranks greyed, showing their mastery). Below, the Upgrades and Slots
  sections show **that ship's** tracks, signature track included, and slots.
- **The preview pane** shows the viewed ship with its own loadout, through `playerLook` as today.
- **Locked ships** show their silhouette, milestone and price.
- **The Loadout tab** edits the flown ship's loadout, with its own slot count; mid-run it works as today.
- **Reset progress** clears ships, tracks, slots and loadouts but keeps encounters **and mastery and perk choices**
  *(My call: both are earned, not bought)*; the prompt says "Encounters and mastery are kept."

### Migration: how `mergeProgress` handles old saves

The new progress shape: `fleet: { [shipId]: { tracks, secondarySlots, moduleSlots } }` for owned ships (ownership is
its keys), `mastery: { [shipId]: { points, perks } }`, and as today `credits`, `best`, `shipSeed`, `ship`, `items`
and `defeated`. `mergeProgress(saved, shipSeed)`:
1. **A new-shape save** (`fleet` is a record): each known ship id with a record is kept. Its tracks are that ship's
   four, each cleaned to 1–5 (missing: 1); its slots are whole numbers within its cap (else its purchase count).
   The Wayfarer is always present.
2. **An old save** (no `fleet` record): the owned ships are the Wayfarer plus `interceptor` and `gunship` where the
   old `ships` array lists them. **Each owned ship gets the old top-level `tracks`** (hull, engines, boost, cleaned
   as today) and a signature track at 1, and **the old `secondarySlots` and `moduleSlots`**, cleaned as today. The
   three old ships keep caps 3 and 2, so no bought slot is clamped. A save owning all three gains, never loses.
3. `ship` is the saved one if owned, else the Wayfarer. `credits`, `best`, `shipSeed`, `items` and `defeated` are
   repaired as today.
4. **Mastery:** known ids only, `points` as `cleanAmount`, `perks` one entry per rank reached ('a' or 'b', else
   'a'). An old save starts with none: it never recorded which ship flew which run, and nothing was paid for it.
5. The old top-level `tracks`, `ships`, `secondarySlots` and `moduleSlots` are not carried into the new record.

**Loadouts:** `mergeLoadouts(savedLoadouts, legacyLoadout, progress)` gives each owned ship its saved entry, else the
old single `loadout` (an old save), else `DEFAULT_LOADOUT`; each through `mergeLoadout`. `main.js` then writes only
`loadouts`. **Tests:** an old-save fixture per case (one ship, all three, maxed, garbage) keeps every level, slot and
ship it paid for; the flown ship's `shipStats` multipliers and `armedLoadout` match the old build's; merging twice
changes nothing.

## Delivery

Each PR is playable on its own, merged when done, and gets its own plan when its turn comes:

1. **Per-ship data and migration.** `fleet`, `mastery` (recorded from `endRun` from this PR, unshown, so runs flown
   before PR 3 count *(My call)*), `loadouts`, ship-named purchases, `shipStats` from the flown ship's record, and
   the Shop's Upgrades and Slots following the viewed ship. Still three ships, no traits.
2. **The new ships and traits.** The Tender, Nightjar and Mattock with their designs, hardpoints, slot caps, the R
   and 4 keys, milestones and locked Shop cards; traits and signature tracks for all six; the dominance
   test.
3. **Mastery and perks.** Ranks, the perk data and rules, the ship panel with its bar and perk toggles, the run
   summary's mastery line, and Reset keeping mastery.

## Left to the builder

- Every number above: multipliers, trait and perk values, prices, rank thresholds.
- The three new designs' proportions, parts and hardpoint positions, within the descriptions.
- Where each trait's and perk's rule sits in the sim, as long as it reads them from the ship record.
- The ship strip's layout on a phone width, and how the perk toggle looks.
- Anything marked *(My call)*, changed with a ledgered reason.

## Calls for the owner to check

None of these has been put to the owner yet.

1. Per-ship everything (approach A): tracks, slots and loadouts per ship; item levels stay shared.
2. The three new ships, their roles and names: **Tender** (support), **Nightjar** (stealth), **Mattock** (heavy).
3. The traits, including moving the rail/lance idea onto the Interceptor and the heavy idea onto a new ship, not the
   Gunship.
4. The slot layouts, and the keys for the new slots (R for a third module, 4 for a fourth secondary).
5. The signature track per ship.
6. A new ship starts at track level 1 with only its base slots open.
7. Each ship keeps its own loadout.
8. Unlock prices (1800 / 2200 / 2600) and boss milestones in place of "reach sector N".
9. Mastery earning (1 per sector cleared, 1 per boss), none on assisted runs, and ranks at 10 / 30 / 60.
10. The perk table, and a new rank fitting its first perk until you choose.
11. Mastery starts at zero for existing saves.
12. Reset progress keeps mastery and perk choices.
13. Ships live in a strip on the Shop tab rather than a fourth tab.
14. Mastery is recorded from PR 1, before it is shown.
