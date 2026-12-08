# The war: campaigns, named pilots and your squadron

The sides are at war, and the war remembers. A campaign is fought on one front over several runs: a front line moves
with what you do, named pilots on both sides fight, fall, recover and return, a few of your side's pilots are your
squadron, and the warp screen becomes a map of the front. When a campaign resolves, a new one opens on a different
front.

Builds on `2026-11-26-sides-design.md` (sides, standing, territory, front-line sectors), `2026-11-23-elites-design.md`
and `2026-11-23-allies-design.md` (elites, kits, wingmen), and `2026-11-23-routes-design.md` (the route cards).

## Why

The owner's strongest pick from the feature discussion (`docs/feature-ideas.md`): "A war that moves: highly
favourable. Can we make it somewhat longer lasting than per run?" and "named ships on both sides, that slowly increase
or get better geared over the game." Territory is drawn fresh each run today, so nothing a run does outlasts it, and
every enemy is anonymous. A war that carries across runs gives a run consequences, and named pilots give it faces.

## Decisions (the owner's)

- **A campaign lasts several runs and then slowly resolves, becoming a new war campaign on a different front.**
- **Named pilots on both sides, each unique:** name, abilities, "even down to accuracy".
- **The pilot is the character; the ship is replaceable.** A ship can be destroyed and its pilot may or may not
  survive. A survivor recovers over a while and returns.
- **Your side's named pilots are your squadron** (approach A). No wingman orders.
- **Enough names in reserve** that a downed pilot is replaced in place.
- **The warp screen becomes a front map with your choices on it** (approach A), and the campaign is shown there and in
  the hangar. The shop, repair and rest stay beside it.

## Approaches considered

- **What persists: the pilot or the ship.** A named hull that is gone when destroyed, or a pilot who outlives ships.
  **Picked the pilot:** "may or may not survive, then recovers" needs someone to survive, and a pilot who returns
  tougher is a rivalry.
- **Your side's pilots and your squadron.** (A) The same people; (B) a separate personal squadron; (C) no squadron yet.
  **Picked A:** fewer names to hold, and your squadron's fate matters to the war.
- **The warp screen.** (A) A front map with the two or three choices placed on it; (B) a full branching route map
  planned several sectors ahead; (C) the cards as they are with a war bar above. **Picked A:** the war becomes a
  place, the quick pick-one rhythm stays, and how a run is generated does not change. B rewrites route generation and
  is a bigger project than the war.
- **How long recovery takes (my call).** Real time or runs. **Runs:** real time punishes not playing and lets a
  dangerous rival be waited out with the game closed.
- **Switching sides mid-campaign (my call; the owner was asked and has not answered).** (1) The war goes on and you
  now fly for the other side of the same front, your old squadron now enemy aces; (2) each side has its own separate
  war. **Picked 1:** one war is simpler to hold in the save and far more dramatic. If the owner prefers 2, it changes
  only what a switch does to the save.

## What gets built

### 1. The campaign

- One campaign is active at a time, saved with progress. It is fought between two sides on one **front**: a named
  stretch of space with its own mix of environments, drawn from the campaign's seed.
- The sides at war are the playable human sides to begin with (Compact against Hegemony). When the Bloom holds
  territory and is playable, a front can be a human side against the Bloom.
- **The front line** is one number between the two sides' home ground. It starts in the middle.
- **It moves once, when a run is banked (my call).** A run reads the line as it stood at launch (fixed into the run
  like its side), so its route and territory never depend on its own earlier sectors and a run still replays from its
  seed. During the run the map shows the shift the run has earned so far as pending; it becomes real at the bank.
- **What moves it, at the end of each run flown for a side at war:**
  - forward for each rival-held sector cleared, more for a raid on a capital and most for a fleet battle won;
  - back for each front-line sector entered and not cleared (you died there or left through a warp hole), and for a
    fleet battle lost;
  - capital raids, fleet battles and warp holes are not on the route yet (the capital ships and fleet battles
    projects). The war is built now on what exists (sector clears, front-line sectors, pilots), with those movers in
    the table at zero until their sectors land; the campaign's length is tuned now and re-tuned then (my call);
  - each side's active named pilots push for their side: a small amount per pilot not recovering or dead, more for
    veterans;
  - a short run moves it less than a long one. A run for a side not at war (or unaligned) moves nothing.
- **Length:** tuned so a campaign takes about six to ten runs to resolve: early pushes are easy, and the last stretch
  to either end resists (the defender's pilots count for more near home), so it resolves slowly rather than flipping.
- **Resolution.** At either end the campaign is won or lost for the side you fly for at that moment. A win pays a large
  credit and standing bonus; a loss a small one. A summary shows the war's story: runs flown, the line's path, pilots
  lost and made. Then a new campaign opens on a different front (a different name and environment mix, and a
  different rival when more than one is available), with a fresh cast on both sides and two or three veterans carried
  over on each.
- **The line shapes the route.** Territory on the route cards (sides §3) is drawn from the line's position instead of
  fresh each run: pushed forward, more rival territory and raids; pushed back, more front-line defence; open space
  and borders at the flanks as now. The draw stays seeded.
- **A front's environments are flavour (my call):** they name the front and dress its map. Route generation is
  unchanged, so a new front differs in its rival, its cast and its map, not in which fields a run may draw.
- **What the save keeps (my call).** The active campaign, both rosters with their records, and a short history: the
  last five campaigns as one summary each (the front, won or lost, runs, the notable dead by name). Everything else of
  a finished campaign is dropped but for the veterans carried over. A name is not reused while it is in a roster or in
  that history.
- Saves from before this project start their first campaign on first launch.

### 2. Named pilots

- Each side at war has a **roster of eight** named pilots. A pilot is:
  - a name and a callsign, from that side's own pools (below);
  - a ship: one of the shared roles for a rival, one of the six player ships for your side, in the side's kit and paint,
    with a personal marking;
  - a kit (the elite kits);
  - **traits**, each a number that changes how they fly and fight: accuracy (aim error), aggression (how close and how
    long they press), nerve (when they break off hurt), reflexes (how fast they answer a threat), and one signature
    habit drawn from a list (for example: always opens with missiles, hunts whoever hurt them last, sticks to a
    wingmate). No two pilots on a roster share all of these.
  - a **record:** runs flown, kills, times downed, and their history with you (kills of you, times you downed them).
- **They improve.** Surviving a run and scoring kills raises skill a little; as the campaign goes on, a pilot's ship and
  kit tier rise. A pilot who downed you, or whom you downed, is marked as a rival: a rival ace seeks you out in a
  sector, and their dossier says why.
- **Shot down.** The ship is lost. The pilot survives or not on a roll weighted by their nerve and how they died
  (a ship that breaks up at once is deadlier than one that burns). A survivor recovers for one to three runs, then
  returns in a new ship. A dead pilot is gone, and a **rookie** is promoted into the slot at once, with a fresh name,
  low skill and a base kit: the roster is always eight.
- **Names.** Each side has pools of given names, family names and callsigns in its own flavour, large enough for
  thousands of combinations; a name is never reused within a save while its pilot is remembered. Original names only:
  nothing taken from an existing franchise or from real people.
- **Where you meet them.** A rival's active pilots appear in that side's waves, front-line attacks and fleet battles,
  at most one or two in a sector, announced as they arrive. A named pilot replaces an elite of that wave, so the wave's
  threat is budgeted as today.
- **How one gets into a wave (my call).** Each pilot flies their own role (one of the roles that can carry a kit).
  From the sector elites start (4), when a wave of their side rolls an elite of that role, an active pilot of that
  role takes the slot, at odds set so a run meets one or two names. A pilot marked as your rival is also given one
  appearance a run in their side's sectors when no roll brought them, taking the place of a group of equal weight.
  The picks draw from their own forked stream, so the elites' and kits' draws are untouched.
- **Tiers, so growth stays inside the budget (my call).** A pilot is a rookie (below an elite), a regular (an elite) or
  a veteran (the bounty ace's level, the most a kit goes). Skill and gear rise through those tiers and no further; a
  wave counts a pilot at their tier, as it counts elites and aces today, so the bands hold and the harness needs only
  the tiers it already knows plus the rookie. Beyond the tier, growth shows in traits and behaviour.
- **Seeing them.** A nameplate and callsign as one warps in; a marker that follows them; their line in the sector's
  kill feed; a dossier in the Encounters tab (traits in words, record, history with you).
- Rogues and creatures have no named pilots in this project.

### 3. Your squadron

- Your side's roster of eight is your side's cast. Between runs you choose **up to three** to fly with you: your
  squadron. The rest fight elsewhere on the front (they count for the line and can be downed in the campaign's own
  reckoning at the end of a run, at low odds).
- Your squadron launches with you in front-line sectors and fleet battles, in place of the anonymous wingmen those
  sectors bring (the count those sectors give is unchanged: squadron first, anonymous wingmen for the rest). A squadron
  mate fills one place, whatever their tier (my call), and their fire is counted at their tier: the front line's
  sizing is re-measured with a squadron of veterans so they help and never carry. They fly
  themselves, on the wing system as it stands, with their traits. There are no orders.
- A squadron mate shot down is out while recovering, or replaced by a rookie if killed. You can fly short or pick
  another from the roster.
- The hangar's War tab is where you pick them and read their dossiers.

### 4. The front map

- **The warp screen** shows a map of the front where the route cards are today: your side's ground on one edge, the
  rival's on the other, the front line between, open space (and Bloom space when it exists) at the flanks.
- The two or three destinations a warp offers are points on the map, each showing what its card shows today
  (environment, planet, boss, twist, who holds it) when focused, and chosen as cards are chosen now. Where a point
  sits says what it is: behind your line, a front-line defence; across it, rival space; at the flank, open space.
- The line is drawn where it stands, and moves visibly when you return from a sector that moved it.
- Named pilots show on it: a rival ace's last known place, your recovering squadron mates.
- The warp shop, repair and rest stay as they are, beside the map.
- **The hangar gets a War tab:** the same map at full size, the campaign's progress, both rosters, your squadron picks.
- When a campaign resolves, the map is where its ending and the new front are shown.
- Keyboard and screen-reader use: the destinations are real buttons in a fixed order, as the cards are.

### 5. Switching sides in a campaign (my call, see Approaches)

- Switching sides between runs keeps the campaign. You now fly for the other side of the same front: the line counts
  from the other end, your new side's roster is your cast, and the pilots you flew with are rival aces whose dossiers
  remember you.
- Switching to a side not at war leaves the campaign paused where it stands until you fly for one of its sides again.

## Goals

- A run changes something that is still changed next run.
- You know some enemies and some allies by name, and what each is like to fight or fly with.
- Losing a squadron mate costs something; so does leaving a rival ace alive.
- A campaign has a beginning, a hard middle and an end, and then there is another.

## Non-goals

- A full branching route map. Wingman orders. Named rogues or creatures. Persistent capital ships (each appearance is
  still a fresh ship). Story text or dialogue beyond names, callsigns and dossiers. Multiplayer.

## Anti-goals

- A war that resolves in a run or two, or that never does.
- A front that only your runs can move forward and that never pushes back, or one lost while you were not playing
  (nothing moves between runs).
- Named pilots that are only tougher elites with a label: each must fly differently enough to notice.
- A roster so large no name sticks.
- A lost campaign that takes away anything you own.

## Constraints

- Deterministic from the campaign's seed and what the runs did: every new draw on its own forked stream.
- The save grows (campaign, rosters, records): `mergeProgress` repairs it field by field, as the rest.
- House rules as the sides design. The harness: a named pilot is budgeted as the elite it replaces, and the bands hold.

## Suggested PR order

1. The campaign and the front line: the save, what moves it, resolution and the next front, territory drawn from the
   line; a plain readout of the line on the warp screen and summary for now.
2. Named pilots: rosters, names, traits that change flying, records, shot down and recovery, rookies; meeting rival
   pilots in sectors; nameplates and dossiers.
3. Your squadron: picking it, flying with it in front-line sectors and fleet battles.
4. The front map on the warp screen and the hangar's War tab.
5. Switching sides in a campaign.

Semver: minor each.

## Left to the builder

- Every number: how far each event moves the line, the resistance near each end, pilots' push, recovery lengths,
  survival odds, skill growth, bonuses.
- The trait ranges and how each maps onto the AI's existing parameters (aim error, lead, engagement range, break-off
  thresholds), and the list of signature habits.
- The name pools' contents and each side's flavour.
- The map's and the War tab's layout, within the house look.

## Built

### PR 1: the campaign and the front line (§1)

Numbers as above unless named here. My rulings, as the builder, are marked as such; nobody was there to ask.

- **The war in the save** (`src/sim/campaign.js`, `progress.war`). `{ campaign, history }`. A campaign is its `seed`,
  its `number` (1, 2, …), its two `sides` (the playable human sides, `SIDE_IDS`), its `front` (`{ name, environments }`),
  its `line`, its `runs` and its `path` (the line after each run, the last `PATH_MAX` = 40). The history is the last
  `HISTORY_MAX` = 5 campaigns, newest first, each `{ name, side, won, runs }`; the notable dead join it in PR 2.
  - `mergeWar` repairs it field by field. A campaign without a valid seed starts over: a save from before the war
    starts its first campaign from `hashSeed(shipSeed, 'war')`. A broken front is drawn again from the seed. The line
    is clamped to ±99, since a campaign at an end has resolved. A history entry with no name or no playable side is
    dropped.
  - *(Ruling)* A reset keeps the war, as it keeps the side and standing: none of it was bought.
- **The line** is a whole number from −100 to 100 (`LINE_END`), from the first side's view (the Compact's).
  `lineFor(campaign, side)` reads it from a side's view: the second side's is mirrored, and a side not at war has
  none (null).
- **Fixed at launch.** `createRun(…, side, loadouts, line)` keeps `run.war = { line, …tally }`. `line` is the line from the
  run's side, or null when that side is not at war (unaligned). Sector 1's territory and every card's are drawn
  from it (0, the middle, when null). The tally changes no card, so a run still replays from its seed and its picks.
- **What moves it** (`MOVES`, tallied sector by sector by `tallySector` in `advanceRun` and, for the last sector,
  in `endRun`):
  - **+7** for each sector of rival space cleared.
  - *(Ruling)* **+3.5** for each border cleared. A border is the rival's space shared with the rogues, so it counts half.
  - **−9** for each front line (your space) entered and not cleared.
  - `capitalRaid`, `fleetWon`, `fleetLost` and `warpHole` are in the table at 0, with a comment: their sectors are
    not on the route yet. When they land, the campaign's length is tuned again.
  - Open space moves nothing, and nor does a front line cleared: a defence held is the line held.
  - **A short run** counts `sectors entered / FULL_RUN` of its push (`FULL_RUN` = 4), so a run dying in sector 1
    moves it a quarter as far.
  - **An unaligned run and a run launched with no line** move nothing and are not counted in the
    campaign's runs.
  - **The pilots' push (PR 2's seam).** `shiftOf(from, tally, sectors)` returns `{ reasons, weight, push, to }`. The
    pilots' push should join `reasons` there as a reason of its own: the summary lists reasons generically, and
    `bankWar` and `warReport` need no change. The spec's "the defender's pilots count for more near home" is PR 2's
    to add on top of the resistance below.
- **Resistance.** Past `RESIST_FROM` = 40 toward an end, each step of push moves the line less, falling evenly to
  `RESIST_MIN` = 0.3 of a step at the end. The push is walked in steps of 0.25, each at the resistance where the line
  then stands. Coming away from an end is never resisted. The line is rounded to a whole number once a run, a half
  away from the middle, so neither side gains by rounding (−4.5 rounds to −5, as +4.5 does to +5).
- **The model** (`tests/warpace.test.js`). A Compact pilot launches each run with the line as it stands, picks cards
  at random over the real `routeCards`, clears every sector up to the last it reaches and dies there; it is banked by
  the real `endRun`. 100 campaigns of ordinary play (reaching sector 4 to 10, evenly) give:
  - runs to resolve: mean 8.8, median 9, 10th percentile 7, 90th 11, quickest 6, longest 14;
  - a forward run moves the line 16.8 on average from the middle, and 7.5 from 70 on;
  - none goes from the middle third to an end in one run.
  - The test holds the mean and the median within 6–10, the quickest at 4 or more, the last stretch's pace under
    three quarters of the middle's, and no flip.
  - *(For PR 2)* At ordinary play every modelled campaign is won, and a pilot reaching sector 1 to 4 wins 8 of 20 in
    40 runs and loses none: the only push back today is a front line lost. The rival's pilots' push is what should
    make a war winnable and losable.
- **Resolution** (`bankWar`). At ±100 the campaign is won or lost for the run's side (the side flown at that
  moment). The summary gets its runs, the line's path from that side's view and the next front's name. The campaign
  joins the history, and the next opens (`nextCampaign`): its seed `hashSeed(seed, 'next front')`, the same two
  sides, the line at 0. Its name is never the finished campaign's or one in the history, and its environment mix is
  never the finished campaign's.
- *(Ruling)* **The pay, sized against the economy kit** as boss pay was (`tests/economykit.js`: a run clearing six
  sectors at a ×1.5 combo banks about 8,100):
  - **A win pays 4,000 credits and 25 standing** (`WIN_PAY`): about half an ordinary run's credits, and two ordinary
    runs' standing (six clears and six bosses make 12).
  - **A loss pays 800 and 5** (`LOSS_PAY`): a fifth of a win. A lost war takes nothing away.
  - The credits show as "From the war" in the summary (`fromWar`). The standing joins the run's standing line.
- **The front** (*ruling*). A name is a place and a kind of stretch: one of 16 places (Ostrel, Halvard, Myrrin, …)
  with one of 10 stretches (Narrows, Marches, Verge, …), 160 in all, all made up. Its flavour is two different
  environments (`FRONT_ENVIRONMENTS`), drawn on the seed's `'front'` fork, which name it ("Nebula and wreck field") and
  will dress PR 4's map. Route generation is unchanged.
- **Territory from the line** (`territory.js`). `territoryMap(line)` moves `LINE_SWING` = 0.15 of the odds evenly
  between your space and rival 1's along the line:
  - pushed forward to 100: yours 0.15, rival 1 0.40;
  - in the middle: today's `TERRITORY_MAP` (yours 0.30, rival 1 0.25);
  - pushed back to −100: yours 0.45, rival 1 0.10.
  - Rival 2, the border and open space (the flanks) are unchanged at every line. `drawTerritory(rng, side, sector,
    line = 0)` takes the line as one more parameter, with the same three draws.
  - "Pushed forward, more raids" waits for the capital raid card.
  - *Since replaced:* the sector mix folded this swing into its squadron's attack-or-defence odds, and `MOVES`'
    `rivalCleared` and `borderCleared` became 5 and 2.5 (see the objective sectors design, "Built: the sector mix").
- **The harness.** Every band is measured per kind of sector, so each holds wherever the line stands: no band was
  touched. The figures weighted by the map, re-measured at both ends (sector 12, maxed; a new diagnostic test, which
  also holds the mix shift's 2.5% over the map at each end):

  | Line | Pilot | Mix shift adds | Refit gain |
  |---|---|---|---|
  | −100 | Compact | 8.1% | ×1.137 on the pulse |
  | −100 | Hegemony | 6.6% | ×1.027 on the scatter |
  | 0 | Compact | 7.4% | ×1.141 on the pulse |
  | 0 | Hegemony | 5.8% | ×1.025 on the scatter |
  | 100 | Compact | 6.6% | ×1.146 on the pulse |
  | 100 | Hegemony | 5.0% | ×1.023 on the scatter |

  The middle matches PR 3's figures exactly.
- **Switching sides** (PR 5 builds on this). The campaign counts only runs flown for its two sides. Switching sides
  changes nothing in the war: the line stays where it is, and it is read from whichever side you fly for. A run is
  banked from its own side's view (`run.side`, fixed at launch), so a Compact run pushes the stored line up and a
  Hegemony run pushes it down. The rosters, the squadron and pausing for a side not at war are PR 5's.
- **The readouts** (`src/ui/warmodel.js`):
  - **Warp screen:** a line under the title: `WAR · OSTREL NARROWS · LINE +20 OF 100 · RUN 4 · +14 PENDING`. The line
    is as the run launched with it. `RUN 4` counts the run being flown. The pending shift is `warReport`, what
    banking now would move it, which `endRun` counts through too. An unaligned run shows no line.
  - **Summary:** "Front line · <front>" (the shift, where the line stands now, the run number), "Why" (each mover with
    its count and push, and a short run's weight) and, for a campaign that ended, "War won" or "War lost" (its runs
    and the line's path, which starts with "…" once it has kept only its last 40 runs) and "Next front".
    `mergeSummary` repairs the line (`mergeWarLine`).
  - **Hangar:** a War section after Side in the Shop tab, with one card: the front, its flavour and who is at war;
    "Campaign 1 · 3 runs · line +20 of 100" from your side; and the last campaigns. The War tab and the map are PR 4's.

### PR 2: named pilots (§2)

My rulings, as the builder, are marked as such.

- **The rosters** (`src/sim/pilots.js`, `campaign.rosters`). There are eight a side (`ROSTER_SIZE`), drawn when a
  campaign starts. A pilot is `{ id, seed, side, given, family, callsign, role, habit, traits, xp, out, record }`.
  - *(Ruling)* A fresh cast is one veteran, five regulars and two rookies (`CAST`, xp drawn in each band).
  - Roles are weighted as the waves hold them: dart and strafer 3; gunboat, sniper and frigate 1.5; minelayer and
    rammer 1; shielder 0.5.
  - No two pilots on a roster share a role and a habit, so no two are identical. Names and callsigns are unique too.
  - Every draw is on a seed hashed from the campaign's seed, the side and the count of pilots the campaign has made
    (`made`), so a roster is the same wherever it is drawn.
  - `mergeRoster` repairs a saved roster field by field. A pilot with no id, name, callsign or kit role is dropped.
    A trait that is not a number reads 0.4. A habit the role can't fly becomes the role's first. `out` is clamped
    to 0–3. Duplicates are dropped, as is an id the other side holds. Empty places are filled with rookies drawn as
    the campaign's next pilots (`made`), so a roster repaired again never repeats one. A save from before the pilots
    draws the cast its seed would have drawn.
- **Names** (*ruling* on the pools). Each side has 48 given names, 48 family names and 48 callsigns, all made up:
  - the Compact's are light and courtly, with sky and instrument callsigns (LARK, SEXTANT);
  - the Hegemony's are hard and old-world, with forge and dockyard callsigns (ANVIL, KILN).
  - That makes 2,304 names a side. A name in a roster, in the campaign's dead (the last 60) or in the history's
    notable dead is never drawn again.
- **Traits and what they do** (`pilotFlying`). There are four traits, each 0 to 1. Each maps to a multiplier on an
  elite's own number, and every multiplier is 1 at a trait of 1. A pilot therefore flies at most as an elite of
  their tier does today, so the harness's elite figures bound them.
  - **Accuracy:** shot spread ×(1 + 0.8(1 − a)), and lead ×(0.6 + 0.4a) in the dart's, the strafer's and the
    tracking aim.
  - **Aggression:** `press` ×(1 + 0.6(1 − g)) on how far off they hold and how long between passes:
    - the dart's break distance and rearm time;
    - the strafer's run break and orbit;
    - the rammer's boost distance, which is divided by press;
    - the lancer's rest;
    - the sniper's and minelayer's lead-ahead distances;
    - the frigate's near and far ranges and its reload;
    - the gunboat's side distance.
  - **Nerve:** below `0.5(1 − n)` of hull, they break off for `PILOT_BREAK` = 4 s, once a sector. While breaking off
    they fly away and fire nothing.
  - **Reflexes:** flare reaction ×(1 + 2(1 − r)), quarry re-pick ×(1 + (1 − r)), and seeker lock and paint time
    ×(1 + 0.4(1 − r)).
  - Traits are drawn in 0.15–0.7 and grow 0.025 per point of xp, up to 1.
- **Habits** (one each, from the role's list):
  - **opener:** their first secondary skips the shared elite gap;
  - **grudge:** their quarry is whoever hurt them last;
  - **hunter:** they always take you as quarry when they see you;
  - **jinker:** they weave (yaw ±0.6 at 3 rad/s) while you sit within 350 and 40° of their tail;
  - **stubborn:** they never break off;
  - **wingmate:** they pull (weight 0.6) toward the nearest ship of their side beyond 60.
- **Tiers** (`TIER_XP`: regular at 4, veteran at 12).
  - Toughness is `PILOT_HULL`: a rookie 1.5, a regular 2 (an elite), a veteran 4 (an ace).
  - Kit: a rookie carries an elite's kit without its module, a regular an elite's, and a veteran an ace's (with an
    ace's flare throws). Each tier's kit is drawn from the pilot's own seed, so it rises with the tier.
  - The harness gains rookie rows. No band was loosened.
- **Meeting rivals** (*replaced by the rival flights, 2026-12-08: see `2026-12-08-rival-flights-design.md`*;
  `src/sim/seating.js`, the `'pilots'` fork). From sector 4 (`ELITE_FROM`), in their side's
  sectors and not on a surface:
  - a lone elite of a pilot's role may become that pilot, at `PILOT_ODDS` = 0.45;
  - a pilot with a history with you, and not met yet this run, takes the place of plain ships of their side as tough
    as they are (one of their own role first), in the first of their side's sectors that holds room;
  - at most two pilots a sector (`MAX_NAMED`), and each pilot once.
  - *(Ruling)* **A seat pays for its toughness.** Toughness is a role's hull and shield (`ROLE_STATS`) times the
    tier's `PILOT_HULL`. A pilot tougher than what they replace (a veteran over an elite, any rival over the plain
    ships they displace) pays the difference in plain ships of their side: their own role first, then darts (the last
    may pay over by one), then other roles. A wave is never tougher than it was. Paying by `WAVE_WEIGHT` instead let
    the harness's front-line (now squadron defence) kill time reach 2.04 against its 2.0 band.
- **In the sim.** A seated lead spawns as their tier with their kit, emits `pilotArrive` (no `eliteArrive`) and is
  logged in `sim.pilotLog[id]` = `{ downed: null | { how, by }, killedYou, kills }`.
  - `kills` counts your wing only.
  - *(Ruling)* **How they died:** a killing blow of 35% or more of their full hull is `brokeUp` (`BREAKUP_SHARE`),
    and a lesser one is `burned`. `by` is you or other.
  - Every death logs the downing, a rammer going off on you included (`destroy`, a whole hull's blow when there is
    none). `pilotDown` names them. `playerDestroyed` carries the callsign of a pilot who killed you.
  - The run gathers the logs into `run.war.met` (`foldMet`) across sectors and legs.
- **Settling** (`settlePilots`, in `bankWar`), for both sides:
  - recovery counts down;
  - each rival met adds their kills;
  - a downed pilot rolls to live at `SURVIVE` (burned 0.6, broke up 0.25) + 0.35 × nerve. A survivor is out 1–3
    runs, and the dead are replaced at once by a fresh rookie. (*Since the rival flights, PR 1:* recovery is unchanged;
    the owner asked for a rival you shoot down to count for more in the war, built as a push on the line, `MOVES.rivalDowned`
    = 11, not as a longer recovery, which moved the war too little: see the rival flights design, §5 and its Built section.)
  - Your side's pilots fight elsewhere on the front: each one flying is downed at `RECKONING` = 0.1 a run, by
    burning or breaking up evenly. A pilot recovering through the run is spared. (*0.14 since the rival flights, PR 1.*)
  - The rival's pilots are downed only by you.
  - XP: 1 a run flown, 1 for meeting you and living, 1 a kill, 2 for a kill of you.
  - The news (`killed`, `downed`, `promoted`, `joined`) goes to the summary's Pilots row.
  - A new front carries up to three veterans a side (`CARRY_VETERANS`), and a finished campaign's notable dead (a
    veteran, or one with a history with you; at most 6) join its history.
- **The ranks' seam.** `SYSTEMS.pilots` is built. Rank 4's perk (the Captain's) is live: your side's downed pilots are out one run less (never under one), and its
  rookies arrive as regulars. The squadron perks wait for PR 3 (*since built*).
- **The pilots push the line** (`pilotReasons`, two reasons in `shiftOf`: `ourPilots` and `theirPilots`). Each
  side's active pilots push for it at `TIER_PUSH` (rookie 0.5, regular 1, veteran 1.5) × `PILOT_PUSH` = 3 a banked
  run, whatever the run's length. (*2.5 since the rival flights, PR 1, with `MOVES.rivalDowned`.*)
  - *(Ruling)* **The spec's "the defender's pilots count for more near home" is dropped.** It held weak play near
    the middle forever, and the line's own resistance near either end already slows a push.
- **The pace model, re-run** (`tests/warpace.test.js`). It now seats the real cast through `planWaves` and
  `seatPilots`. Ordinary play reaches sectors 4–10 evenly, downs a met pilot at 0.6 and is killed by one at 0.3.
  Weak play reaches sectors 1–4, downs at 0.25 and is killed at 0.5. Over 100 ordinary campaigns:
  - runs to resolve: mean 9.38, median 9, 10th percentile 6, 90th 13, quickest 4, longest 16;
  - won 100 of 100;
  - names met a run: mean 1.26, none in 296 of 938 runs, at most 6.
  - Weak play loses 28 of 30, wins none and leaves 2 undecided after 40 runs, with a mean of 26.4 runs to resolve.
- **The harness** (`tests/curvekit.js`, `tests/curve.test.js`). The model seats every rival due, at each tier, for
  each side wherever the side at war against it fights (its space, the border it shares, the squadron sectors against
  it), with a fresh roster and with one 10 xp older. Every band holds; the closest is a kill time of 1.974 against 2.0.
  - The threat counts a rookie and a regular as an elite. A veteran counts as an ace by role, the veteran strafer
    the most (5.69× measured, 6 modelled).
- **On the page:**
  - the nameplate on warp-in (`RIVAL · ANVIL · ALDREK ASHGRAVE · VETERAN STRAFER`);
  - a dashed red diamond with the callsign that follows each pilot flying, with an edge arrow out of view at any
    range, a rival starred;
  - the target's kit line led by their tier and callsign;
  - `ANVIL DOWN · ALDREK ASHGRAVE · BROKE UP`, and `SHIP DESTROYED · BY ANVIL`;
  - the summary's Why row (pilots of yours, rival pilots) and its Pilots row;
  - the Encounters tab's Pilots page, a tile per rival pilot (★ for a rival of yours), whose dossier (what they fly,
    kit, traits in words, habit, record, history with you) takes the card's place. Choosing a pilot also shows
    their role's ship once you have destroyed one;
  - the Shop's War card, which lists your own side's roster (*since replaced* by PR 4's War tab).
  - Your side's pilots do not fly with you yet (*since built*: PR 3).

### PR 3: your squadron (§3)

Built after PR 4 (the War tab). My rulings, as the builder, are marked as such.

- **Slots** (`SYSTEMS.squadron`, ranks.js `squadSlots`): two, a third at rank 3 (Lieutenant) and a fourth at rank 9
  (Marshal). The spec's "up to three" is the ranks' four (`SQUAD_MAX`).
- **The pick** (`campaign.squadron`, per side, saved with the campaign):
  - *(Ruling)* A new campaign, and each next front, opens with the side's two most experienced pilots not recovering
    picked (`defaultPick`).
  - `toggleMate` picks or unpicks one; a recovering pilot can't be picked, nor one past the rank's slots.
  - *(Ruling)* `mergeWar` repairs a saved pick: ids still on the roster, each once, at most four, in the order picked.
    A recovering pilot stays picked and flies again once recovered. The dead leave the pick (they leave the roster).
    An empty pick is kept: flying with no one is a pick too. A save from before PR 3 gets the default.
- **Who launches** (`squadronFor`, src/sim/squadron.js). *(Ruling)* It is fixed when the run launches: the picked
  pilots not recovering, in the order picked, up to the slots. Each is a mate: their traits now, the tier they fly at,
  and from their own seed their ship, look, kit and temperament on the wing.
  - *(Ruling)* **Ship and kit.** The ship is one of the six player ships, drawn from the pilot's seed. The kit is a
    wingman's (`planKit(..., 'wingman')`, drawn afresh at each tier as a rival's is) at `MATE_LEVEL` (rookie 1,
    regular 3, veteran 5), a rookie's with no module. A veteran's secondaries fly as an ace's.
  - *(Ruling)* **Toughness.** `MATE_HULL` = `ELITE_WING_HULL` × the tier's `PILOT_HULL` ÷ a regular's: a rookie 1.125,
    a regular 1.5 (an elite wingman), a veteran 3.
  - **Rank 10** ("mates arrive as veterans", `perks.mates`): `flownTier` flies each at the higher of their own tier and
    a veteran's. Their record and xp are untouched.
- **In the sim** (world.js `squadronArrival`).
  - A squadron sector launches the mates first, then anonymous wingmen for the rest of its places (`wingArrival`, its
    elite odds as before); the count is unchanged.
  - **Your capital** (capital ships PR 4, #188): with it there, the mates launch from its bays first, then its other
    allies. A mate hurt breaks off for a bay, is repaired aboard and comes out again as themselves; docking is not
    being downed. *(Ruling)* A mate aboard when your capital falls is not downed: they sit out the rest of the sector.
  - **An escort** (objective sectors PR 1, #187) that brings a wing flies the first two of the squadron in it (the
    coordinator's ruling), through the same `squadronArrival` (`flyingMates` reads `wingOf(mix)`). On a convoy they
    hold stations and guard it as any escort wingman does (wing.js `convoyThink`), so their habits and nerve show only
    where they hunt.
  - **A defend** (objective sectors PR 2, #192) always brings a wing of two, so the first two of the squadron fly it
    the same way, guarding the station as its wingmen do.
  - A mate flies in your side's paint with a marking: a band round the hull (`markHull`) in the side's mark colour
    (`markPaint`: gold for the Compact, crimson for the Hegemony).
  - `squadronArrival(count, anonymous, marks)` is the one function that launches them, inside the world: a winged
    sector's first leg calls it, and so does a fleet battle. Outside it, `sim.launchSquadron(count, { anonymous })`
    reaches the same function. It skips a mate already flying, aboard your capital or downed this sector.
    **Fleet battles:** `openBattle` calls `squadronArrival(MAX_WING, false)` as the battle opens, so your mates jump
    in with you and no anonymous wingmen (your fleet is the rest of your side). It was simple, so it is called.
  - A mate is a wingman with a `pilot` (`seatMate`): logged in `sim.pilotLog` as a rival is (`downed`, `kills`).
    *(Ruling)* A mate's downing is always `by: 'other'`: one you shot down had been turned by a rider, and your own
    pilot is never your rival (their record of you stays clean).
    `wingDown` carries their name and how they died. An enemy a mate kills counts to them.
  - A mate shot down is gone for the rest of the run. The run's squadron drops anyone downed, across sectors and legs
    (`foldLeg` carries a mate down to a planet and back as themselves).
  - *(Ruling)* **The rider** (#184). A mate freed by killing the rider is untouched. A mate taken for good
    (`FUSE_TIME`) is logged downed, `burned` by other, and goes through the survival roll; `riderFuse` carries their
    name.
- **On the wing** (wing.js). No orders: they fly the wing system as it stands, with their traits (pilots.js
  `pilotFlying`) and habit.
  - **Accuracy:** shot spread over a perfect shot's (`enemySpread` × (spread − 1), on its own `squadron aim` fork),
    and lead.
  - **Aggression:** `press` on the pass distance and the time between passes.
  - **Nerve:** below `breakAt` of hull they break off for `PILOT_BREAK`, once a sector: back to your wing, holding
    fire. A stubborn mate never does. A mate relaunched from your capital's bay keeps their state (the same sector);
    a planet's leg is a new sim, so it starts afresh there.
  - **Reflexes:** how often they re-pick a quarry (temper × `repick`), flare reaction and lock time.
  - *(Ruling)* **Habits on the wing:**
    - **grudge:** whoever hurt them stays their attacker for good (not `ATTACKER_TIME`);
    - **hunter:** your target weighs `NUDGE²` (other wingmen `NUDGE`);
    - **jinker:** weaves as a rival's jinker does while an enemy sits on their tail;
    - **stubborn:** never breaks off;
    - **wingmate:** hunts within `MATE_ROAM` = 0.5 of their roam, keeping close;
    - **opener:** changes nothing on the wing. A wingman's kit never waits on the elites' shared gap, so every mate
      already opens with their secondary, and the dossier says just that.
- **Settling** (`settlePilots`). A mate downed rolls to live as a rival does (PR 2's `SURVIVE` + nerve). Kills, the run
  flown and surviving raise their record and xp. The front's end-of-run reckoning (`RECKONING`) applies only to your
  side's pilots not flying with you.
- **The sizing** (`tests/curvekit.js`, `tests/squadbands.js`, and `tests/curvesquad-*.test.js`: each playable side,
  with your capital and without).
  - **Measured in the sim** (a squadron attack of three, both playable sides, sectors 4, 8 and 12, five seeds, the
    damage a wingman lands a second over a plain wingman's): an elite 1.80 (the model's `ELITE_WING_FIRE` 1.75 holds),
    a rookie mate 0.92, a regular 1.05, a veteran 1.36. The traits cost a mate much of an elite's fire (accuracy alone
    takes a regular from about 2.1 to 1.05). These are `MATE_FIRE`; a mate counts as a whole wingman beside you
    (`MATE_PRESENCE` = 1), where an anonymous elite arrival is half its count.
  - Without a change, mates' full presence let the Compact's gunned floor fall to 0.86 (band 0.9).
  - *(Ruling)* **Re-balanced by what the squadron brings** (sectormix.js):
    - `MATE_ROOM` = 2: one more enemy on the field for every two mates flying, rounded up;
    - `VETERAN_WAVE` = 0.005: each veteran flying makes the waves half a percent (of a solo sector's) larger again
      (`waveScale`, passed to `planWaves`, `planEscort` and `planDefend` as `veterans`). At 0.01 a Hegemony squadron of three
      places, one each of veteran, rookie and regular, put sector 12 attrition at 1.51.
    - One more enemy a mate broke the Hegemony's attrition ceiling at four mates (1.56 against 1.5); one for every two
      alone left a Compact squadron of three veterans and an anonymous elite too easy for a stock ship (sector 8 at
      2.995 against the floor of 3). Both together hold.
    - With your capital, `MATE_CAPITAL_ROOM`: the Meridian's mates bring their room as without it (none, and three
      veterans leave a Compact pilot's stock sector 8 at 2.97); the Bastion's none (their room puts a Hegemony pilot's
      sector 12 attrition at 1.51 with two places).
    - An escort's mates bring the same room over its own field, and its attacks the same veteran step (`planEscort`
      takes `veterans`). Without them, one rookie mate in an escort let the Compact's gunned floor fall to 0.89.
    - A defend's attacks take the same veteran step. Its mates' room is `MATE_OBJECTIVE_ROOM`'s by the side attacking
      it, so by yours, as your capital's is: against the Hegemony (you fly for the Compact) as anywhere (without it a
      gunned Compact pilot's sector 12 falls to 0.87 to 0.89 whoever flies); against the Compact none (with it, in the
      defend's small field, a Hegemony pilot's step in from a squadron's defence of four places reaches 1.248 against
      the band of 1.23, and two veterans put sector 12 attrition at 1.54). The Hegemony's defend sat close to both
      before PR 3 (a step of 1.223, attrition 1.464).
  - **Every band holds** for each side, with your capital and without, in a squadron sector of two, three and four
    places, one mate to as many as the places of each tier, and a full squadron of mixed tiers, on every flight
    curve.test.js holds the bands for (the pulse blasters at each rank it tells apart, a Colonel's capital launching the anonymous rest as
    regulars; each gear fit and side ability at the rank that sells it); and in an escort and a defend, each with its
    wing of two, with the step into a defend from a squadron's defence of two places and of four, the same mates
    flying. No band was loosened. The closest, over all of them (none of them an escort's or a defend's):
    - the Compact: kill time 1.999 (band 2.0), attrition 1.365 (1.5), gunned 0.904 (0.9);
    - the Hegemony: kill time 1.985, attrition 1.497, gunned 0.928.
    - Those are close: the kill time and the Hegemony's attrition sit within a fraction of a percent of their
      ceilings in the worst squadron (a mixed or veteran one at the wing's edge), so a change to mates' fire, their
      room or the squadron sizing should rerun tests/curvesquad-*.test.js first.
  - **A gap that was there before** (reported, not this PR's to close): curve.test.js holds a gear fit only at the rank
    that sells it, so a Colonel flying the beam carbine with your Meridian (the rest launched as regulars) is never
    measured. With no mates at all its stock sector 8 sits at 2.83 against the floor of 3; mates bring it to 2.92 to 2.99. The
    same holds for a Hegemony Colonel's mass driver and siege mortar (2.96 with mates). See docs/backlog.md.
  - *(Ruling)* **"Help and never carry."** Against the anonymous wing they replace, a veteran squadron takes about the
    same attrition and a rookie one about 2% more, while clearing faster and fighting more enemies for more points.
    The stock sector 8 floor is the "never carry" check, and it holds.
- **On the page:**
  - the War tab's Squadron section (`src/ui/squadmodel.js`): `Squadron · N slots`, a tile per pilot of your side,
    pressed when picked, marked `FLIES`, `OUT n` or `NO SLOT`, a click picking or unpicking at once. Flying for no side
    at war it says to fly for one;
  - your pilots' dossiers add "With your wing" (tier and ship), "Wing kit" and "On your wing" (the habit in words);
  - the HUD: the roster line `KITE · ANWEN SOLL` (their kit line leads with their tier alone), a mate's marker naming
    them over the kit line in kit range, the
    arrival note naming them (`KITE, ORCA AND A WINGMAN FLY WITH YOU`), `KITE DOWN · ANWEN SOLL · BURNING`, and the
    rider's fuse naming them;
  - the summary's Squadron row (`KITE (Anwen Soll) 3 kills · came home`, `shot down, out 2 runs`, `killed`); the Pilots row
    leaves out the news the Squadron row already gives.

### PR 4: the front map and the War tab (§4)

Built before PR 3 (the squadron), which had not merged. UI only: the sim, the route's draw and the campaign's rules are
unchanged. My rulings, as the builder, are marked as such.

- **The map** (`src/ui/frontmapmodel.js`, drawn by `src/ui/frontmap.js`) is 100 × 60 map units, always drawn 5:3.
  - Your side's ground is the left edge, the rival's the right, each with a home band (`HOME` = 8) the line never
    reaches. The line is drawn at `lineX(line)`: from 8 at −100 to 92 at +100.
  - *(Ruling)* The flanks: open space (the rogues') along the top, the Bloom's along the foot (`FLANK` = 12).
  - Each ground is tinted in its side's mark (`sidemarks.js`: yours the ally blue, the rival's its own), the flanks in
    the rogues' and the Bloom's, with a faint grid as the radar's rings. Labels name each ground and flank.
  - The SVG is `aria-hidden`; a sentence (`mapSummary`, visually hidden) says the front, campaign and run, whose ground
    is where, where the line stands from your side, the pending shift, and the pilots on the map.
  - Flying for neither side, the campaign's first side is on the left and the line is the campaign's own, said so.
- **Where a destination sits** (`zoneOf`, `placeCards`), from its card's data and the line alone:
  - your space (a squadron's defence): behind the line, about halfway back to your home;
  - a squadron's attack: just across the line (7 units);
  - rival space: deeper across it (at least 16 units, about halfway to their home);
  - a capital raid: on its holder's home ground (the rival's; an unaligned pilot's raid in the near side's space on
    the near edge);
  - a border with the Bloom and Bloom space: the Bloom's flank, across the line;
  - open space, and any territory the map does not know: the top flank;
  - *(Ruling)* an unaligned pilot's border of the two sides at war: on the line itself, in the middle band.
  - A mix the map does not know (an objective sector's, such as ESCORT) is placed by who holds it, as a solo sector
    is, and its tag names it (`HEGEMONY · ESCORT`).
  - Several destinations are kept `GAP` = 8 apart: each takes the first free step of its zone's (up and down, then
    away from the line, in the middle band; along the flank on a flank), always on its own side of the line in the
    middle band. Card order decides, so the same cards and line always give the same map.
- **The warp screen** (`route.js`). The map replaces the card row, with the front's caption under the title (PR 1's
  `WAR · <FRONT> · LINE … · RUN n · +k PENDING`; unaligned `FRONT · <FRONT> · NOT AT WAR`).
  - Each destination is a real button laid over its point, in card order, showing its key and a tag (DEFENCE, ATTACK,
    the holder's name, RAID, BORDER, BLOOM, OPEN). Its accessible name is its key and tag, then every line its card
    showed, then where it sits ("behind your line").
  - The card of the destination hovered or focused is drawn under the map, as the cards drew it (`aria-hidden`: the
    button already says it).
  - A click or keys 1 to 4 choose, in one input as before. *(Fix)* Key 4 was never bound: a Brigadier's fourth card
    could not be chosen by key. `routeKey` takes 1 to 4 on the digit row and the numpad.
  - *(Ruling)* A touch has no hover, so on touch the first tap shows a destination's card and a second chooses it.
  - The warp shop's strip stays beside the map (under it below 1,100 px wide).
  - A narrow window (≤ 600 px): the map takes the width and its points show their keys alone. A short window: the
    map's width follows the height (46% of it), so the hint stays on screen.
- **The line** is drawn where the run launched with it. The shift earned so far (`warReadout`'s pending) is a dashed
  line where banking now would put it, labelled `+k PENDING`.
- **The line moving.** *(Ruling)* The map shown after a run is banked is the run summary's: a map of the front with
  the line sliding from where it stood to where the run left it (CSS, in map units; none with reduced motion), and
  where it stood marked. A campaign that resolved shows its map with WAR WON or WAR LOST, and the next front's map
  beside it, its line at the middle. The War tab slides the line from where it stood before the last run, once an
  opening of the dock.
- **Named pilots on the map.**
  - A rival met this run is marked (the HUD's dashed red diamond, the callsign, ★ for a rival of yours, DOWN once
    downed) where you last met them: the place on the map of the sector you met them in (`sightingsAfter`, kept by
    main.js for the run).
  - *(Ruling)* The sim keeps no sector per meeting, so the warp screen records it: each warp places the pilots logged
    in the sector just flown, and any met since the last warp (in a leg), at that sector's spot (`sectorSpot`).
  - Your side's recovering pilots are marked on your home edge in the ally blue (`LARK · OUT 2`).
  - Marks stay on the map: near the rival's edge a label turns left, and several met in one place stack.
- **The War tab** (the dock's fourth tab, the ally blue, open mid-run too). Top to bottom:
  - the map at full size (up to 960 px);
  - the campaign: its number, runs and line from your side, the front's flavour and who is at war, the last campaigns;
  - **Squadron:** a note where war PR 3's picker goes (it had not merged);
  - both rosters, yours first, a tile per pilot (OUT n for one recovering, ★ for a rival of yours), each opening the
    pilot's dossier under them.
  - The Shop's War card, `warCard`, `rosterList` and their CSS are deleted: the War tab is the war's one home. The
    Encounters tab keeps its Pilots page (§2).
- **Tests:** `tests/frontmap.test.js` (where each kind of card sits at lines from −99 to 99, four of a kind kept
  apart, unknown kinds, the pending line, the summary sentence, names and tags, keys, sightings, marks on the map, the
  three views); `route.test.js` (buttons in card order, their names, one input to choose, touch); `dockdom.test.js`
  (the War tab, its slide once); `screensdom.test.js` (the summary's maps).
- **Looked at in a browser:** only the War tab, at 800 × 450. The rest is in `docs/verify-checklist.md`.
- **The review** (a fresh reviewer on the whole diff). Fixed, each with a test where it was logic:
  - the warp screen's map sized itself to the text under it, since its grid track took its width from its content;
  - the War tab got a 200 px strip on a narrow window;
  - the summary's map could push Continue off a short window;
  - the War tab replayed the line's slide on every redraw;
  - a rival's mark could sit off the map;
  - touch could not read a destination before choosing it;
  - the summary sentence said "at at the middle";
  - the side labels' colours lost to the label class;
  - the pending label ran off the map near an end;
  - an unaligned pilot's border sat on the Bloom's flank;
  - the met record was merged by hand instead of with `foldMet`;
  - main.js repeated the map's line rule;
  - leftover classes and stale comments;
  - the RAID tag was not in its button's name.
  - Dismissed: the War tab's `subject` is read by the no-WebGL note, so it stays.
  - Deferred to the backlog: the "a rival of yours" rule shared with the sim.

### PR 5: switching sides in a campaign (§5)

Most of §5 was already true when this PR began: PR 1 keeps the line and reads it from whichever side you fly for, a
run banks from its own side's view, and a run for a side not at war moves nothing; PR 3 saves a squadron pick per side.
This PR adds what was missing: the pilots remembering you across a switch, the switch said before you make it, and
the pause said in words. My rulings, as the builder, are marked as such.

- **Your new side is your cast.** Switching (the Shop's side card, between runs only) changes nothing in the save's
  war. Your new side's roster flies with you with its own saved pick (the default two picked when the campaign opened,
  or what you picked when you last flew for it), as your rank with that side's standing allows. Your old side's pick
  is kept for your return; its dead leave it as any pick's do.
- **Flying with you is a history** (`pilots.js`). A pilot's record gains `you.wing`, the runs they launched with you
  as a squadron mate. *(Ruling)* It counts a run launched, a squadron sector flown or not, as PR 3's ruling counts it
  "flown with you" (one recovering does not launch). `hasHistory(p)` is the one rule now: they downed you, you downed
  them, or they flew on your wing. It is used by:
  - `castFor`'s `rival`: so after a switch, every pilot who flew on your wing is a rival of yours. They are seated once
    a run in their side's sectors as any rival with a history is (`seating.js`, the seat paying for its toughness), and
    starred on the nameplate, the HUD's marker, the map and the War tab. This settles the backlog's "a rival of yours
    is decided in two places" (`castFor` and pilotsmodel.js).
  - *(Ruling)* **Not the notable dead.** A pilot lost is notable as before: a veteran, or one who fought you (downed
    you or was downed by you). Flying on your wing alone does not make one notable, or the front's end-of-run losses
    among the two pilots on your wing every run would push veterans and real rivals out of the history's six names.
  - *(Ruling)* **"Rival aces"** in §5 reads as rivals at their own tier: a former mate is not raised to an ace.
  - A pilot of your own side with a history (one you shot down while flying for the other side) is never treated as a
    rival: your own side is never your rival, and they may fly in your squadron again. Their dossier still remembers.
- **The dossier remembers:** "With you" reads `Flew 3 runs with you · you shot them down 1 time` (not "on your wing",
  which PR 3's "With your wing" and "On your wing" lines already use for what a mate flies).
- **The switch, said before you make it** *(ruling)*. The Shop's card of the other side at war adds a line:
  `Switching keeps the war: you fight it from the Hegemony's end, where the line stands at −20 of 100. KITE and ORCA
  know you: they will come for you.` The pilots named are those of your side now with a history with you
  (`hasHistory`, the same rule that makes them rivals after the switch). No confirmation step: switching stays free and
  immediate, as the sides design has it. `warmodel.js standsText` is the one "stands at …" wording, used here and in
  the map's sentence.
- **The pause.** Already true since PR 1 (`bankWar` returns early when `lineFor` is null); this PR pins it with a test
  and says it on the page. A run for a side not at war, or for none, leaves the whole campaign as it stands: the line, its runs,
  both rosters (recovery included: nothing moves between runs) and the picks. The next run for one of its sides takes
  it up there. Today every pilot who has chosen flies for one of the two sides at war, so only an unaligned run (the
  title's backdrop, the tests) is ever paused; the rule is written for when the Bloom is playable. The War tab's line
  says `… for the Compact · paused`, the warp screen's caption `FRONT · <FRONT> · NOT AT WAR · PAUSED`, and the map's
  sentence `You fly for neither side, so the campaign is paused.`
- **The save** *(migration)*. `mergePilot` repairs `you.wing` as a whole number; a save from before this PR reads 0
  for every pilot. *(Ruling)* An old save's runs with its squadron (PR 3 merged the day before) are not guessed from
  the current pick: a pick is not proof a pilot flew. So a switch made before your mates fly another run with you
  names none of them, and none come for you.
- **The harness.** No band moved and none was re-measured: curve.test.js already seats every rival pilot as due
  (`rival: true` for the whole cast), so any number of rivals with a history is inside what it holds. The pace model
  flies one side and never switches, so `you.wing` never makes a rival there.
- **Tests:** `tests/warswitch.test.js` (the wing count, the one rule, the old save, a switch end to end with the
  former mates due in the next run, the notable dead, the pause and resuming, the side card, the War tab and dossier,
  the pause's words), `dockdom.test.js` (the side card's line drawn).
- **The review** (a fresh reviewer on the whole diff). Fixed:
  - the side card named only pilots who flew on your wing, where the rivalry it warns of counts any history (now
    `hasHistory`, with a test);
  - the notable dead had widened to any pilot who ever flew on your wing (reverted, ruling above);
  - the "stands at" wording was repeated (now `standsText`);
  - the dossier's "on your wing" clashed with PR 3's lines;
  - the changelog presented the pause as something a player sees;
  - the checklist block split PR 3's list; three tests were weaker than their names (a skipped check, a loop that
    passed on an empty pick, an expectation copied from the code under test); a doc comment's line break.
  - Noted, not changed: the pause's behaviour predates this PR (said above).
