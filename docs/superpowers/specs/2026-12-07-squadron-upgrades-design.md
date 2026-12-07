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

### What you buy (my ruling: two tracks)

- **Wing kit**: their kit a level up, to 5 at most. Their kit's secondary, shield and module (a regular's and up) grow
  with it; its primary does not (a kit primary deals a set share of the wing's guns at every level: kits.js `kitShot`).
  The level bought is the level they fly at least: a mate flies the higher of it and their tier's `MATE_LEVEL`, so a
  pilot promoted past what you bought has outgrown it, and a veteran's kit (level 5) has nothing to buy.
- **Armour**: +15% hull and shield a level, to level 5 (+60%), over their tier's toughness.
- **Not their ship (my ruling).** A mate's ship is drawn from their seed, with their look and marking: it is who they
  are, as their habit is. It changes only their flight (a wingman's hull and guns are the same in any ship: wing.js
  `wingShip`), so it is no upgrade, and as a choice it would need its own measure on the curve per ship. Left for later
  (docs/backlog.md).

### What it costs (my ruling: half again your own)

Every mate upgrade costs `MATE_PRICE` = 1.5 times the same step on your own ship: a wing kit level what an item's level
costs you (`PRICES.level`), armour what your Hull track's level costs (`PRICES.track`). So a wing kit level is 180, 375,
675 and 1,125 (levels 2 to 5) and armour 225, 450, 825 and 1,350. They are bought between runs only.

### Stakes (my ruling)

- **Recovering:** kept. They fly with it again once back.
- **Killed:** lost with them. The rookie who takes their place starts with nothing.
- **A new front:** the war's end keeps each side's three most experienced veterans (campaign.js `CARRY_VETERANS`);
  they keep what you put into them, and the rest of the roster stays behind with theirs.
- **Switching sides:** a pilot of the side you left keeps it, unused: it is what they fly with you, never against you.

The page says the first three plainly beside the Buy buttons.

### Tiers and the Grand Marshal

The kit bought is a floor, not steps: a mate flies the higher of it and their tier's level, never past 5. A Grand
Marshal's mates arrive as veterans (level 5), so their kit has nothing to buy and the page says so. Armour stacks on
every tier's toughness (a veteran's 3 times a plain wingman's hull, so 4.8 at armour 5).

### Balance

An upgraded squadron must help and never carry. The harness models a mate's fire by their upgrades, measured in the
sim as `MATE_FIRE` was, and every squadron band and curve band must hold with a fully upgraded squadron at every count
of places, both sides, with and without your capital, and in the escorts, intercepts and defends a squadron flies.
What gives way is the sizing (sectormix.js), never a band.

## Built

One PR (branch `squad-upgrades`). My rulings, as the builder, are marked as such.

- **The record** (`pilots.js`). A pilot's `upgrades` (`{ kit, armour }`, each a level 1 to 5) sit on the pilot record,
  absent until one is bought (`upgradesOf` gives `NO_UPGRADES`), so the fresh rosters and every seed draw as before.
  `mergePilot` repairs them (whole levels, clamped; none bought is none; a save from before has none). Because they
  are the pilot's, the stakes follow with no rule of their own: `settlePilots` keeps a recovering pilot's, a pilot
  killed leaves the roster with theirs and their replacement rookie has none, and `nextCampaign` carries a veteran's.
- **The rules** (`squadron.js`). `MATE_TRACKS` (kit, armour), `MATE_PRICE` = 1.5, `ARMOUR_STEP` = 0.15
  (`mateArmour`), `mateLevel` (the level a track flies at: a kit's is the higher of the level bought and the flown
  tier's `MATE_LEVEL`, so a Grand Marshal's mates are all at 5), `mateQuote` and `buyMate` (refusals: `side` flying for
  no side at war, `unknown`, `max`, `credits`; a recovering pilot can be upgraded). `mateKit(seed, tier, bought)` and
  `squadronFor` fly them so (`kit.level`, and `armour` on the mate).
  - *(Ruling)* **The kit bought is a floor, not steps.** Buying raises the level they fly at by one, priced by the level
    it buys; a pilot promoted past it has outgrown it. A rookie's kit has no module, and raising it adds none.
  - *(Ruling)* **Pricing as levels.** A kit level costs 1.5 × what an item's level costs you (`PRICES.level`: 180, 375,
    675, 1,125 for levels 2 to 5) and armour 1.5 × your Hull track's (`PRICES.track`: 225, 450, 825, 1,350). The kit
    lifts several items at once, but its primary is the same at every level (kits.js `kitShot`), and a death takes it
    all: half again, the owner's "a bit more expensive", not double.
- **In the sim** (`world.js addWingman`): a mate's hull and shield times `mateArmour(mate.armour)` over their tier's
  `MATE_HULL` and kit shield (and your side's refit). Their kit arms at its level.
- **Measured in the sim** (scratch only: a copy of `src` with the wing's landed damage summed in `hurt`; a squadron
  attack of three, both playable sides, sectors 4, 8 and 12, 20 seeds, the wave phase of 90 s, the pilot invincible
  and still, every mate of the tier, paired seed by seed; the ratio of the damage landed):
  - the kit at 5: a rookie ×1.44 (2: ×1.11, 3: ×1.20, 4: ×1.33), a regular ×1.25 (4: ×1.15); a veteran's is at 5;
  - armour at 5: ×1.00 at every tier (a veteran's runs were identical: their nerve never broke them off in the fight;
    a rookie's and a regular's ×1.003 and ×1.001). Armour buys their survival, which the campaign rolls, not fire.
- **The harness** (`tests/curvekit.js`, `tests/squadbands.js`). `MATE_FIRE` gains the fully upgraded mates
  (`'rookie+'` 1.32, `'regular+'` 1.31, `'veteran+'` 1.36) and the kit levels between that land more than a plain
  tier of the same weight on the waves (`'rookie@3'` 1.10, `'rookie@4'` 1.22, `'regular@4'` 1.21). The squadron bands
  run every squadron sector (two to four places), escort, intercept and defend with each tier fully upgraded at one
  mate up to the places, a mixed fully upgraded squadron, and the part-kitted levels, both sides, with and without
  your capital.
- *(Ruling)* **The sizing: a raised kit weighs as a veteran** (`squadron.js waveWorth`, the `veterans` the plans
  already take). A mate whose kit flies above a regular's level (3) makes the waves `VETERAN_WAVE` larger, as a
  veteran does; armour weighs nothing. How it was reached:
  - with no sizing for upgrades, two fully upgraded regulars in a Compact squadron of three places left a stock
    Compact pilot's sector 8 at 2.99 (floor 3: the "never carry" check);
  - weighing a mate by halves (level 4 half a veteran, 5 one), two mates kitted to 4 in the same squadron left a gunned
    Compact pilot's sector 12 at 0.8999 (floor 0.9); three quarters a level, the same. A level 4 kit lands most of a
    veteran's fire (1.21 to 1.22 against 1.36) with none of a veteran's weight, and the waves are planned in whole
    ships, so a part of a veteran moved nothing;
  - a whole veteran's weight from level 4 holds every band. No room (`MATE_ROOM`) was changed and no band loosened.
- **Stopped: the bands do not hold for every squad you can field (the review's finding, confirmed).** The bands
  below hold for the squads `tests/squadbands.js` lists (one kind at a time, and one mixed order). An exhaustive check
  (scratch: every multiset of rookie, rookie at kit 2, 3 and 4, rookie fully kitted, regular, regular at kit 4,
  regular fully kitted and veteran, up to the places, both sides, with and without your capital, the objectives too:
  46,698 cases) fails 37, all without your capital: a Compact pilot's sector 12 kill time over 2.0 (2.005 at worst,
  a rookie beside a regular at kit 4 in two places) and a Hegemony pilot's sector 12 attrition over 1.5 (1.507, a
  rookie and two mates at kit 4 in three places); and a rookie at kit 3 beside a veteran takes a gunned Compact pilot
  to 0.8993. The cause: a raised kit lands fire between the plain tiers' (a regular 1.05, a veteran 1.36), and the
  waves are sized in whole veterans, so a raised kit weighed as a veteran is short of its fire, and one weighed as
  nothing has too much. Weighing fully kitted mates only (kit 5) still fails two Compact cases (kill time 2.0006,
  a rookie beside a fully kitted mate); a fractional weight runs the planner's caches out of memory. What holds every
  band: armour (no fire), and a rookie's kit at 2 (1.02, under a regular's). Not merged; the owner's call.
- **The bands for the listed squads** (squadron sectors; the escorts, intercepts and defends hold too). The closest, plain squads
  against upgraded and part-kitted ones:
  - the Compact: kill time 1.999 plain, 1.984 upgraded, 1.993 part-kitted (two mates at kit 4, two places, the beam
    carbine as a Sergeant; band 2.0); gunned 0.904 plain, 0.916 upgraded, 0.903 part-kitted (two rookies at kit 3,
    three places, the aegis bubble; floor 0.9); stock sector 8 3.034 plain and upgraded, 3.039 part-kitted (floor 3);
    attrition 1.296 plain, 1.302 part-kitted (band 1.5);
  - the Hegemony: attrition 1.497 plain, 1.487 upgraded, 1.497 part-kitted (three mates at kit 4; band 1.5); kill time
    1.985, 1.969, 1.979; gunned 0.952, 0.962, 0.950;
  - with your capital: the Compact's attrition 1.365 plain, 1.374 part-kitted; the Hegemony's gunned 0.928 either way.
  - An upgraded or part-kitted squadron is never the closest to a ceiling or a floor by more than 0.009 (the Compact
    with its capital's attrition, 1.374 against 1.365), and the "never carry" floor never moves under its plain value.
- **The page** (`squadmodel.js`, `dock.js`). The War tab has a rail (`warPages`: Front; Squadron with its flying count,
  `2/2`), as the Shop's. The Front is the tab as it was, less the picker. The Squadron page: the picker's note, a row a
  pilot of your side (the chooser: callsign, name, tier and what they fly upgraded, `kit 4 · armour 2`; FLIES, OUT n or
  NO SLOT; the toggle "Fly with you", pressed for the picked), and beside the rows the chosen pilot's detail
  (`#squad-detail`, the choosers' `aria-controls`): their dossier (the "Wing kit" line at the level flown, an "Armour"
  line once bought), Upgrades (a row a track: its level as pips, `aria-label` "Level n of 5", what it does or why there
  is nothing to buy, its button `Upgrade 375`, `Max` or mid-run `Between runs`, its `aria-label` the whole of it), and
  the stakes in a line. The first of your pick is chosen first. A purchase goes to main.js (`onBuyMate`, between runs
  only), which saves and refreshes; the focus stays on the button pressed. A narrow window (820 and under): the rail a
  strip, the detail under the rows. Flying for the Bloom (or no side) the page says to fly for a side at war, as the
  picker did.
- *(Ruling)* **The toggle's name stays "Fly with you"** (its `aria-label` "KITE flies with you"), its state in
  `aria-pressed` and the row's FLIES, so a screen reader hears a toggle, not a label that flips.
- **Looked at in a browser** (my own build on port 5197, 800×600 and 375×812): the rail, the rows, a veteran's detail
  (Max, "A veteran flies a level 5 kit."), a rookie's two purchases (credits, pips, the row's line, the dossier's
  Armour line), the narrow stack. Fixed from it: the callsigns were dimmed as if locked, and a long row line was cut
  off on a phone (it wraps now). Not looked at: a squadron sector with an upgraded mate, the Bloom's page.
