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
