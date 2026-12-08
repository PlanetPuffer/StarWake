# Ships: six hulls with roles, and progression that belongs to each

Drafted 2026-11-23, after the routes and planets designs. Revised 2026-11-24 with the owner's review: fire rate, range
and damage on every ship, each with its own upgrade track; stronger Nightjar and Tender; a ship sheet in the hangar;
and the keys of the consumables design (`2026-11-24-consumables-design.md`). Three PRs, in order. **Approved by
the owner on 2026-11-24**, with the designer's calls.

Each choice is marked *(Owner)* when the owner made it and *(My call)* when the designer did. The designer's calls the
owner has not yet seen are gathered in the last section.

## Intent

The owner's words: "We need more per ship progression. And more selectable ships for user to pick from."

On review, the owner found the Nightjar underpowered, and the support ship, the Tender, too. On the gun numbers:
"Make it 3 separate tracks, so user can spend money on new areas." On the hangar: "Can you ensure that the stats and
specialty of the ships are highlighted when we are in the shop/loadout somewhere?"

The why: today a ship is a set of multipliers on one shared career (`src/sim/progress.js`). `SHIPS` holds the
Wayfarer, Interceptor and Gunship as speed, turn, boost, hull and shield factors; the three upgrade `TRACKS`, the
secondary and module slots and the single saved `loadout` are shared, so buying a ship hands it every upgrade you
already own. Switching ships changes the numbers, not the game, and never the guns. A ship should be a way to play,
and flying one should grow that ship.

## Goals

1. **Six ships, each with a role.** The three you know plus three new ones. Every ship has a trait (a passive rule,
   not a bigger number; the Tender has two), its own slot layout and its own look.
2. **Each ship's guns feel its own.** Fire rate, range and damage join the ship's numbers, scaling its primary.
   *(Owner)*
3. **Progression per ship.** Each ship has its own Hull, Engines and Boost levels, its own **Fire rate, Range and
   Damage** levels *(Owner)*, one signature track only it has, its own slots and its own loadout.
4. **You can read a ship at a glance.** The hangar shows each ship's eight numbers against the fleet, its traits, and
   what its upgrades add, both when you choose a ship and when you buy its upgrades. *(Owner)*
5. **Mastery, earned by flying.** Sectors cleared and bosses downed in a ship raise its mastery. Each of its three
   ranks offers a choice of two perks, swappable in the hangar. Mastery is never sold.
6. **New ships pace the game.** The new three cost credits and need a milestone: a boss downed.
7. **No save loses anything.** Every credit a player spent is still on their ships after the update.

## Non-goals

- **No new weapons, items or item prices.** Item levels stay shared across ships: an item is yours, not a hull's.
- **No ship stats on secondaries.** Fire rate, range and damage scale the primary only; secondaries keep their own
  levels. *(My call, stated to the owner)*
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
  functions. `SHIP_IDS` only grows, at the end. (The allies design draws wingmen evenly from `SHIP_IDS`, so the new
  ships join the wing with no change there.)
- **Saved progress is repaired field by field** by `mergeProgress`, as now, and running it twice changes nothing.
- Each PR has a CHANGELOG `[Unreleased]` entry and README updates. **Semver:** a **minor** bump (new, compatible
  behaviour; old saves migrate forward).

## Approaches

- A. **Per-ship everything, picked.** Each ship owns its tracks, slots, loadout and mastery; items stay shared.
  It is what "per ship progression" asks, and it makes a new ship a fresh build. It costs a save migration and
  a Shop that shows one ship's upgrades at a time. *(My call.)*
- B. Shared tracks, mastery per ship only. No migration and cheap, but a new ship still arrives fully upgraded, so
  ships stay reskins with a perk list.
- C. Ship levels from flying, each level a flat stat gain. All earned, nothing bought, but a ship you fly more is
  then strictly better than one you fly less, which breaks the sidegrade rule; tracks would also have to go.

## The design

### The six ships

Multipliers keep today's meaning (`shipStats` scales flight, hull and shield). The three existing ships keep their
flight, hull and shield numbers, slot caps (3 secondary, 2 module) and hulls; each gains a trait, a signature track and
the three gun numbers. All numbers are intent; the builder tunes them.

| Ship | Role | Speed / turn / boost / hull / shield | Fire rate / range / damage *(Owner)* | Slots (open at purchase → most) | Trait |
|---|---|---|---|---|---|
| **Wayfarer** | All-rounder | 1 / 1 / 1 / 1 / 1 | 1 / 1 / 1 | 1+1 → 3+2 | **Patchwork:** a warp repairs 30% of the hull, not 20% |
| **Interceptor** | Long-range striker | 1.15 / 1.15 / 1.2 / 0.75 / 1 | 0.9 / 1.15 / 1.15 | 1+1 → 3+2 | **Long reach:** its rail driver and Lance reach a third further |
| **Gunship** | Brawler | 0.88 / 0.85 / 1 / 1.5 / 1.2 | 1.1 / 0.9 / 1.1 | 1+1 → 3+2 | **Bulkheads:** no single hit takes more than 20% of its maximum hull |
| **Tender** | Support | 0.95 / 0.95 / 1 / 1.1 / 1.1 | 1 / 1 / 0.9 | 1+2 → 2+3 | **Relay:** when one module's run ends, the others' cooldowns drop by 3 s, and its modules run 25% longer *(Owner)*. **Quartermaster:** it carries a fourth consumable kind and one more of each *(Owner)* |
| **Nightjar** | Stealth | 1.1 / 1.05 / 1.1 / 0.9 / **0.9** *(Owner, was 0.8)* | 1.15 / 1 / 1 | 1+1 → 2+2 | **Shade:** its cloak recharges in half the time, and its shots do +50% damage for 2 s after it uncloaks *(Owner)* |
| **Mattock** | Heavy missile carrier | 0.82 / 0.78 / 0.7 / 1.6 / 1 | 0.9 / 1 / 1 | 2+1 → 4+1 | **Deep racks:** every secondary holds one more charge |

- **Slots** read secondary+module. The Tender's third module slot is on **C** and the Mattock's fourth secondary on
  **4**. *(My call: both keys are free today; Shift+C and Shift+4 stay debug keys.)* The consumables design moves the
  modules to Q and E and puts F and R on the consumables, which is why the third module, on R in the first draft of
  this design, moves to C. `MAX_SECONDARY_SLOTS` becomes 4 and `MAX_MODULE_SLOTS` 3, with each ship's own cap in
  `SHIPS`.
- **Ids:** the new ships' ids are `tendership`, `nightjar` and `mattock`, added to `SHIP_IDS` in that order. The
  Tender cannot use `tender`: the space-content design's mine tender satellite already holds it in `ROLE_RADIUS`,
  `DESIGNS`, `ROLE_STATS`, the palettes and the view, and `planShip(rng, 'tender')` draws that satellite. Its name on
  screen stays "Tender". *(My call)*
- **Grounded in the code:** Patchwork is `WARP_REPAIR` in `run.js`, so the run records the ship it was launched in.
  Long reach scales the rail's `range` 1400 and the Lance's 1200. Shade scales the cloak's `cooldown`, which today
  makes enemies fly to `sim.lastSeen` and hold fire. Relay hooks the module stop that `modules.js` already reports,
  and its longer run scales each module's `duration`. Quartermaster sets the carry caps the consumables design reads
  from the ship record.
- **The designer's examples, moved where the code fits better** *(My call)*: the rail/lance ship is the Interceptor,
  whose needle hull already carries the long rail barrel; the heavy with an extra secondary and slow boost is a new
  ship, the Mattock, rather than the Gunship, so no owned ship gets slower.
- Traits live as data on `SHIPS` (an id and its numbers); each rule is applied where its system already lives
  (`run.js`, `damage.js`, `modules.js`, `weapons.js`), read from the ship record `shipStats` returns. The new names
  are plain words chosen not to echo other games *(My call)*.

### The gun numbers *(Owner)*

- **What they scale:** the **primary only**, whichever primary is fitted; secondaries keep their own levels. *(My call,
  stated to the owner)* `shipStats` returns `fireRate`, `range` and `damage`, and the world passes them to
  `primaryShot` (`src/sim/guns.js`):
  - **fire rate** multiplies the shots per second (the shot's `period` divides by it);
  - **damage** multiplies each projectile's damage, beside overdrive's and the overcharge cell's `damageMul`;
  - **range** multiplies how far a shot flies by stretching its life, not its speed, so aiming and lead are unchanged:
    the pulse blasters' `boltLife` (today 1.1 s at 420, about 460), and the scatter gun's 300 and rail's 1400 through
    their `range`.
- **The Interceptor's Long reach still applies on top**, to the rail and the Lance *(Owner)*: its rail flies
  1400 × 1.15 × 4/3, about 2150; its Lance, a secondary, gets the third alone.
- **What they come to:** a primary's damage per second is fire rate × damage. The Gunship's is 1.21× the Wayfarer's
  at 0.9× the reach; the Nightjar's and the Interceptor's are about 1.15× and 1.04× (the Interceptor at 1.15× the
  reach); the Tender's and the Mattock's are 0.9×, the Tender's through lighter hits, the Mattock's through a slower
  rate. *(This design's arithmetic.)*
- **Only your ship.** Wingmen fly a ship's flight numbers but their own bolts (allies design), and enemies have no
  ship record.

### The Nightjar and the Tender, strengthened *(Owner)*

- **Nightjar:** shield 0.8 → 0.9; fire rate 1.15. **Shade** keeps the cloak's half cooldown and adds: for 2 s after
  the cloak ends, its shots do +50% damage. *(Owner)* *(My call:)* the window opens however the cloak ends (its time
  out, or the shot that breaks it, which itself counts), and "its shots" are every weapon it fires in that window,
  primary and secondaries, since an ambush opens with your heaviest hit. Slots stay 2 secondary + 2 module.
- **Tender:** **Relay** as before, and its modules also run 25% longer *(Owner)*. **Quartermaster** (new): it carries
  a fourth consumable kind and +1 of each, so 4 kinds of 4 against everyone else's 3 of 3 *(Owner)*. It needs the
  consumables design's PR 1.
- **Perks that met the new traits** *(My call)*:
  - The Nightjar's rank-2 **Ambusher** ("first shot out of a cloak +50%") would now stack on Shade's window. It
    becomes "**Shade's window lasts 4 s, not 2**; −5% primary damage".
  - The Tender's rank-1 **Long shift** ("modules run 25% longer; cooldowns +10%") stays and stacks with Relay's by
    multiplying, so a Tender with it runs modules about 56% longer. Its cost stays the same.

**Signature tracks**, one per ship, five levels on the same price ladder as Hull, Engines and Boost:

| Ship | Track | Per level |
|---|---|---|
| Wayfarer | **Tractor** | Drops pull in from 20% further (today `MAGNET` = 50) |
| Interceptor | **Afterburner** | +4% boost top speed |
| Gunship | **Plating** | +6% shield capacity |
| Tender | **Workshop** | −5% module cooldowns |
| Nightjar | **Baffles** | +0.5 s cloak duration |
| Mattock | **Loaders** | −5% secondary recharge time |

### The gun tracks *(Owner: three separate tracks)*

The owner's words: "Make it 3 separate tracks, so user can spend money on new areas." Each ship gets **Fire rate,
Range and Damage** tracks of its own, beside Hull, Engines and Boost. They raise the ship's gun numbers above, so they
scale the primary only, like the numbers they raise. *(Owner)*

| Track | Per level | At level 5 | Prices, level 2 → 5 | To max |
|---|---|---|---|---|
| **Fire rate** | +4% shots per second | +16% | 200, 400, 700, 1100 | 2,400 |
| **Range** | +5% reach | +20% | 200, 400, 700, 1100 | 2,400 |
| **Damage** | +4% damage per shot | +16% | 200, 400, 700, 1100 | 2,400 |

*(My call: the gains and the ladder.)*
- **Levels 1–5,** as every track in the game is: level 1 is the stock level, with nothing bought. (The brief's "level
  0 on old saves" is this level 1: an old save starts with no gun levels bought.)
- **Their own ladder,** `PRICES.gunTrack`, a third above the Hull, Engines and Boost ladder (150, 300, 550, 900).
  Damage per second is the strongest thing a credit buys, so it costs more than a step of hull.
- **What they come to:** maxed Fire rate and Damage give about **1.35×** the primary's damage per second
  (1.16 × 1.16), and Range +20% reach. Each ship keeps its shape, since every ship grows by the same share: a maxed
  Gunship still hits harder and reaches shorter than a maxed Interceptor.
- **No must-take track:** which one pays first depends on the primary. The scatter gun's 300 reach wants Range; the
  rail's 1.4 shots a second want Fire rate; the pulse blasters want Damage or Fire rate about equally. *(My call)*
- **Against the difficulty curve:** the difficulty-curve design's bands are measured without these tracks and stay
  as they are. PR 2 runs that design's harness with a third player, a **maxed Wayfarer** with its gun tracks at 5
  too, and its test holds that player's sector-12 attrition at no less than the harness's reference (a stock Wayfarer
  in sector 3), against the curve as it shipped. The rough model puts it at about 1.05–1.15×, so the late sectors get
  easier with the tracks but stay a fight. *(My call)*
  - **The Wayfarer only,** as the harness's reference ship. The other ships trade hull for guns or the reverse (a
    maxed Gunship sits well under the Wayfarer's attrition with or without gun tracks), and the balance guardrails
    and playtests weigh them against the Wayfarer, not this floor.
  - **If the test fails,** the gun tracks' gains come down (in `progress.js`), never the curve: PR 2 does not touch
    `run.js`'s constants or the curve's bands.

**What a ship costs to max** (every track, every slot, the unlock; items are shared and not counted):

| Ship | Hull, Engines, Boost, signature | Gun tracks | Slots | Unlock | Total |
|---|---|---|---|---|---|
| Wayfarer | 7,600 | 7,200 | 3,000 | — | **17,800** |
| Interceptor, Gunship | 7,600 | 7,200 | 3,000 | 1,200 | **19,000** |
| Tender | 7,600 | 7,200 | 2,400 | 1,800 | **19,000** |
| Nightjar | 7,600 | 7,200 | 1,600 | 2,200 | **18,600** |
| Mattock | 7,600 | 7,200 | 3,600 | 2,600 | **21,000** |

> Since the boss-pay change runs bank less (a 5-sector clear about 5,100 at ×1): see `2026-11-25-boss-pay-design.md`,
> "The pacing test", which checks the line below.

Against what a run banks (consumables design, "The economy, checked": a cleared sector pays about 700–1,000 in sector
1 and 2,400–3,500 by sector 6, so a run clearing 3–5 sectors banks about 4,000–9,000):
- **A first gun level** (200) is about a quarter of a sector-1 clear: something a new player can buy early.
- **A ship's three gun tracks** (7,200) are one to two good runs.
- **A whole ship** is two to four good runs, and all six about 114,400 credits, against about 37,400 for every shared
  item's unlocks and levels. The gun tracks add 43,200 of that across the fleet: the new place to spend the owner
  asked for.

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

- **Tracks:** Hull, Engines, Boost, Fire rate, Range, Damage and the ship's signature track, each 1–5, per ship.
  Prices as `PRICES.track`, and `PRICES.gunTrack` for the three gun tracks.
- **Slots:** per ship, up to its cap. Prices as today, plus 2200 for a fourth secondary and 1800 for a third module.
- **Loadouts:** each ship keeps its own fit, saved as `loadouts: { [shipId]: loadout }`, including the consumables it
  carries (consumables design) *(My call: a shared loadout across different slot layouts would hide picks in slots a
  ship lacks)*.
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
  leviathan joins from sector 3 (`BOSS_FROM` in `run.js`).
- A locked ship's card shows its milestone and price, with the button disabled; `buy` refuses with `'milestone'`.

### Mastery and perks

- **Earning** *(My call)*: when a run is banked (`endRun`), the ship it was launched in gains 1 mastery per sector
  cleared and 1 per boss downed (the run's `defeated` of the bosses). A cleared sector has always downed its boss, so
  it is worth 2; a boss you die after is worth 1. *(Amended, owner, 2026-12-08: there is no assisted run; a run that pressed debug keys earns mastery as any other,
  so ranks and perks can be tested.)* The
  run summary shows the mastery gained and any rank reached.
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
| Nightjar | **Deep shade** cloak +1 s; cooldown +20% / **Flicker** cooldown −25%; cloak −1 s | **Ambusher** Shade's window lasts 4 s, not 2; −5% primary damage / **Vanish** cloaking drops every missile's lock on you; cloak −0.5 s | **Low signature** enemy locks on you take 25% longer; −10% hull / **Night run** +20% boost while cloaked; −10% shield |
| Mattock | **Heavy loads** +10% secondary damage; +10% recharge / **Fast loaders** −15% recharge; −10% damage | **Thick skin** +15% hull; −10% boost / **Sprint motors** +20% boost; −10% hull | **Barrage** blasts 20% wider; −10% damage / **Hard lock** lock-ons 25% faster; blasts 10% smaller |

### Balance guardrails

- **No dominance, tested:** for every pair of ships, each beats the other on at least one of speed, turn, boost,
  hull, shield, fire rate, range, damage, smaller radius, secondary cap or module cap. The test runs over `SHIPS`, so a
  seventh ship joins it.
- **Perks are sidegrades:** every perk's data has an upside and a downside; the test refuses a perk without one.
- **The Wayfarer stays viable:** it keeps the cheapest path (no unlock) and the most flexible layout; the builder
  playtests that it clears as deep as the others and records it in the PR.
- **The Nightjar and the Tender earn their place:** the builder playtests that each clears as deep as the Wayfarer in
  its own way (the Nightjar from the cloak, the Tender from its modules and consumables) and records it in the PR.
- **Prices stay per ship,** so a second ship is a second investment, not a discount on the first.

### The hangar

The Shop's **Ships** section becomes a strip of six ship cards at the top *(My call: no fourth tab and no new
accent token)*. Selecting a card views that ship; **Fly this** still chooses it.
- **The viewed ship's panel** (PR 3): its mastery bar with rank and points, and its three ranks, each with its two
  perks as a toggle (unreached ranks greyed, showing their mastery). Below, the Upgrades and Slots sections show
  **that ship's** tracks, signature track included, and slots.
- **The preview pane** shows the viewed ship with its own loadout, through `playerLook` as today, with its ship sheet
  under it (below).
- **Locked ships** show their silhouette, milestone and price, and their ship sheet, so you can compare before you
  buy.
- **The Loadout tab** edits the flown ship's loadout, with its own slot count and consumable kinds; mid-run it works
  as today.
- **Reset progress** clears ships, tracks, slots, loadouts and the consumables stock but keeps encounters **and
  mastery and perk choices** *(My call: both are earned, not bought)*; the prompt says "Encounters and mastery are
  kept."

### The ship sheet *(Owner: the stats and specialty highlighted; My call: where and how)*

Today the dock says almost nothing about a ship: a ship card in `hangarSections` (`src/ui/hangar.js`) carries its
name, a one-line blurb and its button; a track card its name, level and blurb ("+15% maximum hull per level."); the
preview pane (`src/ui/dock.js`) only the caption "Wayfarer · as it launches". Nothing shows a ship's numbers, how they
compare with the rest of the fleet, or what its upgrades have added.

**The model.** A pure `shipSheet(progress, shipId)` in `src/ui/dockmodel.js`, beside `loadoutRows`, node-tested, and
drawn by the dock. It reads everything from `SHIPS` and `shipStats`, so the sheet and the flight can never disagree.
It returns:
- **The header:** the ship's name and role, its slot layout ("2 secondaries · 3 modules", with the most it can open),
  and for the Tender "carries 4 kinds of 4".
- **Its traits,** each a name and a one-line rule, the rule written as data on `SHIPS` beside the trait's numbers
  ("SHADE · The cloak recharges in half the time; +50% damage for 2 s after it ends"). The Tender has two, Relay and
  Quartermaster. Then its signature track, named with what it does ("Signature track: Workshop, −5% module cooldowns").
- **Eight stat rows,** in this order: Hull, Shield, Speed, Turn, Boost, Fire rate, Range, Damage. Each row has:
  - **base:** the ship's own multiplier;
  - **now:** with the levels you have bought (and, from PR 3, the perks you have chosen);
  - **most:** with every track that raises it at level 5;
  - **fleet:** the fleet's lowest base, average base and highest "most", for the bar's scale and its tick;
  - **which tracks raise it:** Hull from Hull; Speed and Turn from Engines; Boost from Boost (the Interceptor's Afterburner
    raises boost top speed, which is not one of the eight, so it shows as its signature track); Shield from the Gunship's Plating only; the gun rows from their own tracks.

**How it reads** *(My call)*:
- **Each stat is a bar** scaled from 0 to the fleet's highest "most" for that stat, so the bars compare across ships.
  - A solid part shows the base.
  - A brighter part shows what your levels add now.
  - An outline runs on to what level 5 would give.
  - A small tick marks the fleet's average base, so "above the fleet" reads at a glance.
- **Its value,** as a percentage of the stock Wayfarer ("Speed 115%"), sits at the end. It is drawn in the tab's
  accent where the ship's base is above the fleet's average, and dimmed where it is below. A ship's specialty stands
  out without a word: the Nightjar's Fire rate, the Gunship's Hull, the Interceptor's Range.
- **The traits are the sheet's callouts,** set above the bars with an accent rule down their left edge, since a trait
  is what a ship is for.

**Where it shows:**
- **The Shop tab:** in the side pane, under the turning ship, for the ship you are viewing. The pane stays beside the
  body while the body scrolls, so the sheet is in view both while you pick a ship in the strip at the top and while
  you buy its upgrades below.
  - **Each track card** also says what its next level does to its stats: "Engines 3 → 4 · Speed 110% → 115% · Turn
    110% → 115%".
  - While a track card is hovered or focused, the sheet's rows it raises light the part of the bar the next level
    would add.
  - A locked ship's sheet shows its base and its "most", with no "now" beyond the base.
- **The Loadout tab** has no side pane, so a compact band sits above the blueprint: the name and role, the traits as
  chips (the rule on hover and focus, and as the chip's accessible name), and the eight bars in two rows of four,
  without the outlines. It shows the flown ship, mid-run too.
- **The ship cards in the strip** keep their names and blurbs; the sheet carries the numbers, so the strip stays
  small.

**Which PR:** the sheet comes with **PR 2**, when the eight numbers and the traits exist. PR 3 folds the chosen perks
into "now" and adds the mastery panel beside it. PR 1, with three ships and no traits, shows none.

**Tests:**
- `shipSheet` gives eight rows for every ship in `SHIPS`, each bar within its scale.
- "Now" equals `shipStats` for the flown ship.
- A locked ship's "now" is its base.
- Every ship has at least one trait with a rule.
- A track card's effect line matches the next level's `shipStats`.

### Migration: how `mergeProgress` handles old saves

The new progress shape: `fleet: { [shipId]: { tracks, secondarySlots, moduleSlots } }` for owned ships (ownership is
its keys), `mastery: { [shipId]: { points, perks } }`, and as today `credits`, `best`, `shipSeed`, `ship`, `items`,
`defeated` and `elites`, plus the consumables design's stock. `mergeProgress(saved, shipSeed)`:
1. **A new-shape save** (`fleet` is a record): each known ship id with a record is kept. Its tracks are that ship's
   own seven (Hull, Engines, Boost, Fire rate, Range, Damage and its signature track), each cleaned to 1–5
   (missing: 1, so a save from PR 1 gains the gun tracks at level 1 when PR 2 lands); its slots are whole numbers within its
   cap (else its purchase count). The Wayfarer is always present.
2. **An old save** (no `fleet` record): the owned ships are the Wayfarer plus `interceptor` and `gunship` where the
   old `ships` array lists them. **Each owned ship gets the old top-level `tracks`** (hull, engines, boost, cleaned
   as today), its gun tracks and signature track at 1, and **the old `secondarySlots` and `moduleSlots`**, cleaned as today. The
   three old ships keep caps 3 and 2, so no bought slot is clamped. A save owning all three gains, never loses.
3. `ship` is the saved one if owned, else the Wayfarer. `credits`, `best`, `shipSeed`, `items`, `defeated` and
   `elites` are repaired as today.
4. **Mastery:** known ids only, `points` as `cleanAmount`, `perks` one entry per rank reached ('a' or 'b', else
   'a'). An old save starts with none: it never recorded which ship flew which run, and nothing was paid for it.
5. The old top-level `tracks`, `ships`, `secondarySlots` and `moduleSlots` are not carried into the new record.

**Loadouts:** `mergeLoadouts(savedLoadouts, legacyLoadout, progress)` gives each owned ship its saved entry, else the
old single `loadout` (an old save), else `DEFAULT_LOADOUT`; each through `mergeLoadout`. `main.js` then writes only
`loadouts`. **Tests:** an old-save fixture per case (one ship, all three, maxed, garbage) keeps every level, slot and
ship it paid for; the flown ship's `shipStats` multipliers and `armedLoadout` match the old build's; merging twice
changes nothing.

## Delivery

Each PR is playable on its own, merged when done, and gets its own plan when its turn comes. Ships come after the
allies design (and so after consumables, which Quartermaster needs):

1. **Per-ship data and migration.** `fleet`, `mastery` (recorded from `endRun` from this PR, unshown, so runs flown
   before PR 3 count *(My call)*), `loadouts`, ship-named purchases, `shipStats` from the flown ship's record, and
   the Shop's Upgrades and Slots following the viewed ship. Still three ships, no traits.
   **Built 2026-11-25** (plan `docs/superpowers/plans/2026-11-25-ships-1-data.md`). The builder's calls: mastery
   is recorded as `{ points }` only (PR 3 adds `perks` and its repair in `mergeProgress`); Reset progress already
   keeps mastery, so points recorded before PR 3 survive (the prompt's copy changes in PR 3); slot caps are still the
   global `MAX_SECONDARY_SLOTS`/`MAX_MODULE_SLOTS` (per-ship caps in `SHIPS` come with PR 2); a ship not owned has no
   record and `shipRecord` gives the one it would arrive with; a ship's name in the Shop views it, and the preview
   and caption follow the viewed ship; the run records `ship`, the id it was launched in.
2. **The new ships, traits and gun numbers.** The Tender, Nightjar and Mattock with their designs, hardpoints, slot
   caps, the C and 4 keys, milestones and locked Shop cards; traits and signature tracks for all six, with the new
   Shade, Relay and Quartermaster; the gun numbers through `primaryShot`; the Fire rate, Range and Damage tracks and
   `PRICES.gunTrack`; the ship sheet in the Shop's pane and the Loadout's band, and the track cards' effect lines;
   the dominance test over all eleven numbers; the gun-track check against the
   difficulty-curve harness.
   **Built 2026-11-25** (plan `docs/superpowers/plans/2026-11-26-ships-2-ships.md`). The builder's calls: the track
   steps are Fire rate +4%, Range +5%, Damage +4%, Tractor +20%, Afterburner +4%, Plating +6%, Workshop −5%, Baffles
   +0.5 s and Loaders −5% a level, and `PRICES.gunTrack` is 200 / 400 / 700 / 1100 (a Wayfarer maxed with its guns
   maxed still pays 1.07× the reference's attrition in sector 12, so the steps stand); slot prices are indexed by the
   slots a ship has open, so a ship that opens with two pays the second step for its third; Shade's window opens
   whenever the cloak ends but by death, the shot that breaks it counts, and it scales the primary's damage and each
   secondary's at fire time; Relay fires on a module's run ending, by time or by the shot that breaks a cloak, never on
   death; Bulkheads caps each hit's hull loss, but an infinite hit (a crash) still destroys; the Tender's longer run
   lengthens repair's hull mended with it; the Loadout tab's secondary and module numbers are the ship's too; the
   sheet's values are percentages of the stock Wayfarer; on a narrow window the Shop's sheet is the compact band at
   the top of the cards; a locked ship's card shows its price, disabled, with "Down the <boss> first."; the pane's
   caption moved into `dockmodel.js` as `paneCaption`.
3. **Mastery and perks.** Ranks, the perk data and rules (the revised Ambusher included), the ship panel with its bar
   and perk toggles, the run summary's mastery line, and Reset keeping mastery.
   **Built 2026-11-25** (plan `docs/superpowers/plans/2026-11-27-ships-3-mastery.md`); the ships design is complete.
   The builder's calls:
   - **How perks apply.** Perks are data on `SHIPS[id].perks`, each a list of edits to the ship record
     (multiply, add or set a field). `shipStats` applies the chosen perks of an owned ship. The record carries
     every field a perk touches, each neutral by default.
   - **The warp repair** moved into the record as `warpRepair` (0.2, Patchwork 0.3, Field kit 0.45), and the
     run reads it from `sim.ship`. A PR 1 save's `{ points }` gains the first perk of each rank it has reached.
   - **Once-a-sector perks.** Second wind and Spare parts reset each sector. A planet sector's legs carry them
     across. Spare parts skips the cooldown of the first module to start one; the flares' cooldown starts when
     they are thrown.
   - **Ram plate.** Its collisions are:
     - crashes into rock and a boss's hull;
     - touching a planet or moon;
     - the ground's knock;
     - a rammer's blast.

     Scraping, lava and heat are not collisions. A crash into a boss's hull hurts the boss as much as the crash
     would hurt you.
   - **Marksman and Knife fighter** scale every hit you deal to a ship, but not to rocks or structures. "Beyond 600"
     and "inside 200" are measured from you to the target.
   - **Fortress and Momentum** also scale a leech's drain.
   - **Barrage and Hard lock** touch the blasts of flak and mines, not the EMP's pulse.
   - **Low signature** slows a kitted enemy's lock-on and its paint.
   - **Vanish** drops the lock of every enemy missile homing on you when the cloak starts.
   - **Quick seals** has no floor on the shield's wait: every shield waits at least 1.2 s, so it never reaches 0.
   - **Perks can be swapped on any rank reached, between runs only:** the Shop is closed mid-run.
   - **The sheet.** Its bars are scaled to the fleet's best over every choice of perks. A ship you do not own
     shows the perks its kept mastery would bring. The run summary's mastery line appears only when the run
     earned some.

## Left to the builder

- Every number above: multipliers, trait and perk values, prices, rank thresholds.
- The three new designs' proportions, parts and hardpoint positions, within the descriptions.
- Where each trait's and perk's rule sits in the sim, as long as it reads them from the ship record.
- The ship strip's layout on a phone width, and how the perk toggle looks.
- The ship sheet's sizes and how it shares the pane with the preview, within the description; its layout on a phone
  width.
- Anything marked *(My call)*, changed with a ledgered reason.

## Calls for the owner to check

Decided by the owner on 2026-11-24 and not repeated here: fire rate, range and damage on every ship with the table's
numbers, each with its own upgrade track; the ship's stats and specialty shown in the hangar; Long reach on top of them; the Nightjar's shield 0.9 and Shade's damage window; the Tender's longer modules and
Quartermaster; the keys of the consumables design.

Still the designer's calls:

1. Per-ship everything (approach A): tracks, slots and loadouts per ship; item levels stay shared.
2. The three new ships, their roles and names: **Tender** (support), **Nightjar** (stealth), **Mattock** (heavy); the
   Tender's id is `tendership`, since `tender` is the mine tender satellite's.
3. The traits, including moving the rail/lance idea onto the Interceptor and the heavy idea onto a new ship, not the
   Gunship.
4. The gun numbers scale the primary only; range stretches a shot's life, not its speed.
5. Shade's window opens however the cloak ends, and covers every weapon the Nightjar fires, secondaries included.
6. Ambusher becomes "Shade's window lasts 4 s"; Long shift stacks with Relay.
7. The slot layouts, and the keys for the new slots (C for a third module, 4 for a fourth secondary).
8. The signature track per ship.
9. A new ship starts at track level 1 with only its base slots open.
10. Each ship keeps its own loadout, consumables included.
11. Unlock prices (1800 / 2200 / 2600) and boss milestones in place of "reach sector N".
12. Mastery earning (1 per sector cleared, 1 per boss), and ranks at 10 / 30 / 60.
13. The perk table, and a new rank fitting its first perk until you choose.
14. Mastery starts at zero for existing saves.
15. Reset progress keeps mastery and perk choices, and clears the consumables stock.
16. Ships live in a strip on the Shop tab rather than a fourth tab.
17. Mastery is recorded from PR 1, before it is shown.
18. **The gun tracks' numbers:** +4% fire rate, +5% range and +4% damage a level, on their own ladder (200, 400,
    700, 1100), so about 1.35× a primary's damage per second at level 5 and 7,200 a ship to max.
19. **The ship sheet:** in the Shop's side pane under the preview, and as a compact band above the Loadout blueprint;
    eight bars against the fleet with base, now and level 5; values as a percentage of the stock Wayfarer; traits as
    callouts; track cards that say what their next level does. It lands in PR 2.
