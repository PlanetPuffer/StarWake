# Squadron upgrades: invest in your mates

The owner's words (2026-12-07): "maybe a squadron tab in war? To allow us to upgrade? We need a place to better
enhance them, but obviously make it a bit more expensive than our own ship upgrades since we need to balance the
game."

Background: the war design (`2026-11-26-war-campaign-design.md` §3 and its "PR 3: your squadron" Built section). A
mate flies a ship drawn from their seed, a wingman's kit at `MATE_LEVEL` by tier (rookie 1, regular 3, veteran 5), and
`MATE_HULL` by tier. This adds a place to put credits into them.

## The design

### Where: the War tab's Squadron page

The War tab gets a rail, as the Shop and Encounters have (the dock redesign): **Front** (the map, the campaign, both
rosters and a pilot's dossier, as the tab was) and **Squadron**. The Squadron page lists your side's roster as rows (a
row a pilot: callsign, name, tier, their state, and the toggle that picks them to fly), and beside them the chosen
pilot's detail: their dossier, what they fly with you (ship, kit and its level, toughness), the two upgrades with their
levels, prices and Buy buttons, and what happens to the investment. Flying for no side at war (the Bloom, or none) the
page says so, as the picker did.

### What you buy

The first build had two tracks (Wing kit, Armour) and stopped: a check of every reachable squadron found 37 band
breaches (see Built). The owner then decided (2026-12-07): "Can we add more options to upgrades? Add training, keep
wing kit (just retweak the numbers?)". So five tracks, rows with pips:

- **Training** (the owner's): experience to their next tier, rookie to regular to veteran, never past. A trained mate
  is a plain tier, which the bands already hold.
- **Wing kit** (kept, retuned, my ruling): their kit's shield a level stronger, to 5, and a rookie's kit gains its
  module from kit level 3 (the module flying at the rookie's level, 1). Its arms (primary and secondary), its module's level and its nova shield's blast stay
  at their tier's level: the bands leave no room for a regular to land more fire (see Built).
- **Armour**: +15% hull and shield a level, to level 5 (+60%), over their tier's toughness.
- **Ejection seat** (my pick): +8% a level to their odds of living through being downed, to +32%.
- **Field medic** (my pick): a run off their recovery a level, to level 3 (two runs), never under one; at its most
  once a level can take nothing more off (your rank's recovery perk counted), and the page says so.
- **Not built (my ruling):** Engines and Nerve change how a mate flies, so their fire, and each would need its own
  measure; a mate's ship likewise (it is drawn from their seed, with their look and marking: who they are). The seat
  and the medic add no fire at all: they act only when the campaign settles a run. Left for later (docs/backlog.md).

### What it costs (my ruling: half again your own, or more)

The kit, armour, seat and medic cost `MATE_PRICE` = 1.5 times a step on your own ship: a wing kit level what an item's
level costs you (`PRICES.level`: 180, 375, 675, 1,125 for levels 2 to 5), the others what your Hull track's level costs
(`PRICES.track`: 225, 450, 825, 1,350; the medic's two levels 225 and 450). The rookie's kit level that brings their
module costs that module's unlock too (1.5 × 250 + its 400 to 500). Training costs the promotion: 1.5 times what it
would cost on your own ship (two kit levels and the hull the tier brings: 820 and 3,100), rounded up to 50, so 1,250 to
a regular and 4,650 to a veteran, whatever experience they have toward it (my ruling, from the review: priced by the
point, a pilot near promotion paid less than your own ship would). No cap a run (my ruling): the price is the limit,
and a trained veteran is a plain veteran. All of it is bought between runs only.

### Stakes (my ruling)

- **Recovering:** kept. They fly with it again once back.
- **Killed:** lost with them. The rookie who takes their place starts with nothing.
- **A new front:** the war's end keeps each side's three most experienced veterans (campaign.js `CARRY_VETERANS`);
  they keep what you put into them, and the rest of the roster stays behind with theirs.
- **Switching sides:** a pilot of the side you left keeps it, unused: it is what they fly with you, never against you
  (their seat and medic do nothing for them either).
- **Resetting your progress:** the upgrades go with your credits and ships; experience trained stays, as experience.

The page says the first three plainly beside the Buy buttons.

### Tiers and the Grand Marshal

The kit bought is a floor, not steps: a mate's shield flies at the higher of it and their tier's level, never past 5.
A Grand Marshal's mates arrive as veterans (level 5), so their kit has nothing to buy and the page says so; their
record still trains (it is what a new front carries, and their nerve). Armour stacks on every tier's toughness (a
veteran's 3 times a plain wingman's hull, so 4.8 at armour 5).

### Balance

An upgraded squadron must help and never carry. The harness models a mate's fire by their upgrades, measured in the
sim as `MATE_FIRE` was, and every squadron band and curve band must hold with every reachable squadron (every mix of
tiers and upgrades, up to the places), both sides, with and without your capital, and in the escorts, intercepts and
defends a squadron flies. No band is loosened.

## Built

One PR (branch `squad-upgrades`), in two rounds. My rulings, as the builder, are marked as such.

- **Round 1, stopped.** Two tracks: a Wing kit raising the whole kit (secondary, shield, module) and Armour, and a kit
  raised past a regular's level weighing on the waves as a veteran (`waveWorth`). The bands held for the squads the
  band files listed, one kind at a time. The review checked mixes: an exhaustive check (every multiset of rookie,
  rookie at kit 2, 3 and 4, rookie fully kitted, regular, regular at kit 4, regular fully kitted and veteran, up to the
  places, both sides, with and without your capital, the objectives too: 46,698 cases) failed 37, all without your
  capital: a Compact pilot's sector 12 kill time to 2.005 (a rookie beside a regular at kit 4 in two places), a
  Hegemony pilot's attrition to 1.507 (a rookie and two mates at kit 4 in three), and a rookie at kit 3 beside a
  veteran took a gunned Compact pilot to 0.8993. Why no sizing can fix it, measured with a probe that sets the wave
  weight directly:
  - the waves are planned in whole ships, so the weight is a step: in two places nothing changes below one veteran's
    worth, in three nothing below two;
  - a mate that weighs nothing must land at most 1.055 (a regular beside a veteran: gunned 0.9000 at 1.055, 0.8999 at
    1.06; a plain regular lands 1.05), and one that weighs a veteran at least 1.33 (a rookie beside it in two places:
    kill time 2.0003 at 1.32, 1.9999 at 1.33);
  - a raised kit landed between (a rookie's ×1.11 to ×1.44, a regular's ×1.15 to ×1.25), so it broke one band or the
    other however weighed, fractions included (they fall between the steps).
- **The Wing kit, retuned (round 2).** A mate's kit carries `arms`, their tier's `MATE_LEVEL` (`squadron.js mateKit`):
  world.js `armKit` builds its primary, its secondary, its module and its nova shield's blast at `arms`, and its shield
  at `level`, the higher of the level bought and the tier's. A rookie's kit gains its module from level 3
  (`ROOKIE_MODULE_AT`). Measured as before (scratch: a copy of `src` with the wing's landed damage summed in `hurt`; a
  squadron attack of three, both playable sides, sectors 4, 8 and 12, 20 seeds, 90 s of the wave phase, paired):
  - a regular's kit at 5 ×1.001 (±0.1%), with armour 5 too ×1.001;
  - a rookie's kit at 3 ×1.024, at 5 ×1.025, with armour 5 ×1.030 (±1.8%): the module they gain;
  - the first retune, the module also at the level bought, left a regular's at ×1.007 (±1.7%: their overdrive and
    nova), past the 1.055 a regular has room for; so the module and the nova's blast stay at the tier's.
- **The sizing: by tier again** (`squadron.js waveWorth`: the veterans flying; sectormix.js untouched from main).
- **The harness** (`tests/curvekit.js`): `MATE_FIRE` gains `'rookie+'` 0.92 × 1.03, `'regular+'` 1.05 × 1.001 and
  `'veteran+'` 1.36, a mate with everything bought. A mate with less lands between their tier's and their `'+'`'s at the
  same weight, so the two bracket them on every band. `tests/squadbands.js` runs each tier plain and `'+'`, a mixed
  squadron of each, and `EDGES`, the mixes the check found closest: a rookie beside a `'+'` in two places, a `'+'`
  beside a veteran in three, a rookie with two `'+'` in three.
- **The check, round 2** (scratch `check.mjs`: every multiset of rookie, rookie+, regular, regular+ and veteran up to
  the places, every flight the band files fly, every band, the objectives' steps from solo and from a squadron's
  defence): **0 failures in 9,680 cases**. The closest, against plain:
  - a regular+ beside a veteran in three places, gunned Compact sector 12: 0.90004 (plain 0.90005; floor 0.9);
  - a rookie beside a rookie+ in two, Compact kill time: 1.988 (a rookie beside a veteran 1.999; band 2.0);
  - a rookie with two rookie+ in three, Hegemony attrition: 1.495 (three rookies 1.497; band 1.5).
  The band files: 293 tests a side without your capital, 77 with, all passing.
- **Training** (`squadron.js TRAIN_PRICE`, `mateQuote`, `buyMate`): sets the pilot's experience to their next tier's
  (`TIER_XP`), at the promotion's price. Its level on the page is their tier (1 to 3). A Grand Marshal's mates can be
  trained (their record), and the page says what it is for then.
- **The war's pace.** Your side's active pilots push the line by tier (campaign.js `pilotReasons`), so training, the
  seat and the medic speed the war. tests/warpace.test.js now flies a roster with everything bought from the first run
  (every pilot of your side a veteran, the most seat and medic): a mean of 6.09 runs, the quickest 4 (fresh rosters:
  9.72 and 6), so it holds the war's floors (a mean of 6, the quickest 4) even past what credits can buy.
- **Pricing fixes from the review.** The rookie's kit step that brings their module adds its unlock
  (`moduleUnlock`); the field medic is at its most once it can shorten nothing (`medicShortens`). Training is priced
  as the promotion (above).
- **The ejection seat and the field medic** (`pilots.js SEAT_STEP` 0.08, `MEDIC_STEP` 1, `UPGRADE_MAX.medic` 3):
  `settlePilots` adds the seat to a downed pilot's odds of living and takes the medic off their recovery (with your
  rank's, never under a run), for the flown side's pilots only. No new draw: `lives` draws once whatever its odds.
- **The record** (`pilots.js`): `upgrades` `{ kit, armour, seat, medic }`, absent until one is bought; `mergeUpgrades`
  clamps each to its most and fills a track a save from round 1 lacks; `upgradesOf` reads a missing track as 1;
  `unbought` strips them for `resetProgress`. A save from round 1 (never released) keeps its kit levels, which now lift
  the shield alone.
- **The page** (`squadmodel.js`, `dock.js`): the War tab's rail (Front, Squadron with its flying count); the Squadron
  page's rows and the chosen pilot's detail, now five upgrade rows (Training's button `Train 1250`, the rest
  `Upgrade 180`); the detail is no longer sticky (five rows can be taller than the window); the dossier's Wing kit line
  says the shield's level and the guns' and module's where they differ, and gains
  Ejection seat and Field medic lines once bought; the row's line `kit 2 · armour 2 · seat 2 · medic 2`. Fixed from the
  review: a buy button that cannot be pressed is `aria-disabled` (its click ignored), so the focus stays on it after
  the last level or the last credits; a chooser's spoken label says the callsign and tier once (`spoken; bought`); the
  reset confirm says the squadron's upgrades go and experience stays.
- *(Ruling)* **The toggle's name stays "Fly with you"** (its `aria-label` "KITE flies with you"), its state in
  `aria-pressed` and the row's FLIES, so a screen reader hears a toggle, not a label that flips.
- **Looked at in a browser** (round 1, my own build on port 5197, 800×600 and 375×812): the rail, the rows, a
  veteran's detail, a rookie's purchases, the narrow stack; fixed from it the callsigns dimmed as if locked and a row
  line cut off on a phone. Round 2 (the same, 1000×700 and 375×812, after the second review's fixes): a round-1 save's
  rookie (kit 2, armour 2) told as `kit 2 · armour 2`, its Wing kit line `shield level 2, guns and module level 1`; the
  five rows with their pips; the rookie's module step priced 1125 (an overdrive's); a Field medic bought to Max and an
  Ejection seat level by keyboard, the focus kept on each button, Max included; the detail scrolling with the page, its
  last row and the stakes reachable; the narrow stack. Not looked at: training in the browser, a squadron sector.
- **The second review** (a fresh one, of the whole branch): the Wing kit's blurb and dossier line said the module rose
  with the kit (fixed: it says the shield, and a sim test pins a kitted mate's module, secondary and nova blast to the
  tier's); training by the point and the rookie's module step priced under your own ship's (fixed, above); training,
  the seat and the medic speed the war, unmeasured (measured, above, and kept as a test); the medic's last level
  useless with the recovery perk (fixed); "kit 5" shown for a veteran whose tier gives it, the Training blurb under a
  Grand Marshal, wording on the rookie's module (fixed); round-1 saves' kit levels (noted above); the sticky detail
  hiding its last rows (fixed); the picker's note naming fleet battles (not this PR's: docs/backlog.md).
