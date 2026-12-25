# The hangar bay as a command post: call ships in, send ships out

Designed 2026-12-21 from the owner's request of that day. Builds on `2026-11-26-landing-design.md` (the bay),
`2026-11-26-capital-ships-design.md` (your capital in the field), `2026-11-26-fleet-battles-design.md` (the bands of a
battle) and `2026-11-26-war-campaign-design.md` (the roster). **Approved by the owner on 2026-12-21** with the
recommended answers and two prices changed (bombers down, named pilots up; see the end). Marks: *(Owner)* decided
by the owner; *(Proposal)* awaits the owner's approval with this spec; *(Ruling)* a detail this spec settles. Prices are
base prices: multiply by 1.24 at sector 4, 1.56 at 8, 1.88 at 12. Mockup:
`docs/mockups/hangar-command/hangar-command.html` (open it in a browser; its buttons and number keys work).

## Intent

*(Owner, 2026-12-21)* "the hangar bay seems to have very little use. Just refitting and changing loadout and repairs.
Can we also call other ships in for repair? Also send out ships in some way (a way for us to spend credits and even turn
the tide). I.e., the smaller basic ships, or elites, or pilots with their ships you know?"

Two verbs, then: **call home** and **send out**. Kept: no difficulty band is loosened, and nobody sits a sector out (the
bay's clock, a minute since 2026-12-21).

## 1. What it is today

Read from the code on main at `f0b2abe`; the numbers measured with throwaway scripts on the real sim and models.

- **The bay** (`sim/landing.js`, `ui/bay.js`) sells a repair, a rearm, a ship change and a free refit, out of your bank
  and what the run has earned, as the warp shop does. It launches you at 30 s (a minute since).
- **Some ships already come home by themselves.** In a squadron sector a wingman your capital launched, at 40% hull,
  flies to its nearest bay, is off the field 9 s and comes back whole (`world.js` `dockAlly`, `stowAlly`, `stepHome`).
  That capital cannot be hurt. In a battle both fleets do the same and bays can be destroyed (`stepLaunches`, `bayLost`), but
  your own mates never dock there. You are told nothing of it.
- **The capital really holds ships.** In a battle each side had 30 and flew 6 when this was written (60 and
  14, then 18, since the fleet war's build 2). In three battles with
  nobody helping, **23 of your 30 never left the bay**: the limit is the field, not the hangar.
- **How often you see a bay.** Your capital is in 8 to 12% of sectors from sector 3, a battle in about 6%. A pilot who
  picks routes at random has seen one bay or more in 42% of runs by sector 7 and 69% by 10.
- **What you earn.** At a middling combo, a run to sector 10 banks about 21,500; clearing sector 8 earns about 2,950,
  winning a battle there 1,350 more.

## 2. Call home *(Owner; the shape a Proposal)*
- **A row for each of your wing**: callsign, tier, hull bar and one state (`fighting`, `coming home`, `aboard 6 s`, `pod
  adrift`, `down`). A battle's fleet is one line (`6 out, 1 in repair, 23 aboard`): it sees to itself.
- **One press calls one ship; one key calls every one under 70% hull.** The same press takes it back (`Stay out`) until
  it is on its last approach.
- **Free.** The price is its absence: the flight home, then the 9 s. The automatic retreat is free today; charging for
  it done sooner would teach you not to press it.
- **It sits on the automatic retreat, not beside it** *(Ruling)*: a call enters the state the 40% rule enters
  (`w.dock`), earlier. `Stay out` is a mark on the ship that holds the rule off until its next hit.
- **Ships on a timer do not board** *(Ruling)*: a beacon's wing and an ability's fighters show no `Call`. Stowed, they
  would lose the timer and come back for good.
- **Hurry the crews, 100** *(Proposal)*: repairs aboard take 4 s in place of 9 for the rest of this landing, the fleet's
  too.
- **In a battle too** *(Ruling)*: your wing docks there as the fleet does, by call and by itself at 40%. New work:
  `sim.home` belongs to squadron sectors, so a battle's capital gets its own stowage for the wing, on bays that can
  break, keeping their places (`wingHeld`) and adding no cover guns.
- **If it cannot make it** *(Ruling; battles only)*: shot down on the way, it is lost as any wingman is. Its bay
  destroyed, it turns to the nearest that stands, or with none back to the fight, and the row says so. Aboard as the bay
  goes, it is lost with it as fighters are; a named mate counts as burned, and rolls.
- **Fetch a pod, the rescue shuttle, 300** *(Proposal)*. Today a roll at the bank decides whether a mate whose ship
  burned lived (60% or better). Now they leave a pod where they fell (a mark; nothing shoots it), and a shuttle flies
  out to it and back. Home safe, **that pilot lives, for certain, and is out one run.** Shot down, the money is gone and
  the roll stands. The shuttle is a plain wingman's hull and speed with no guns, takes no place in the wing, and is
  hunted as a wingman is. No pod from a ship that broke up, or one the Bloom fused.

## 3. Send out *(Owner; the menu and prices a Proposal)*

| Order | Base | Sector 4 | Sector 8 | Sector 12 | From rank | What goes |
|---|---|---|---|---|---|---|
| Fighters | 250 | 310 | 390 | 470 | any | two plain wingmen |
| Elite | 350 | 430 | 550 | 660 | Corporal | one elite wingman, full kit |
| A named pilot | 350 / 500 / 800 | 430 / 620 / 990 | 550 / 780 / 1,250 | 660 / 940 / 1,500 | Sergeant | a rookie / regular / veteran, own ship |
| Bomber flight | 450 | none: from sector 7 | 700 | 850 | Lieutenant | a gunboat and a frigate; battles only |
| *Rescue shuttle (§2)* | 300 | 370 | 470 | 560 | any | one pod fetched |
| *Hurry the crews (§2)* | 100 | 120 | 160 | 190 | any | 4 s repairs, this landing |

- **Prices that climb** *(Proposal)*: each further order in a sector costs half the base more (×1, ×1.5, ×2). The bay's
  sector factor and your rank's discount apply; its extra for a second visit does not.
- **What a bay costs you**: in a battle at sector 8, the bombers and any two more come to **2,300 to 4,100**, against
  about 4,300 for winning it. In a squadron sector the wing's places allow 400 to 1,200.
- **Priced by what they land, and by who they are**, by the harness's measures: an elite fires 1.75 times a plain wingman from one place, a
  pair 2 from two; a named rookie, regular and veteran 0.92, 1.05 and 1.36. A pilot costs more than that alone would make them
  *(Owner, 2026-12-21)*: they fly a player's ship with a mind of their own, and may be asked for by name again.
  They cost the tier they **fly** at (a high rank lifts it), not the one they hold.
- **Limits, not price, hold a rich pilot** *(Ruling)*: each order once a sector, three a sector over all your landings
  (two in a battle since 2026-12-24: the cruisers design, "Two orders a battle"),
  never past the wing's four places (`MAX_WING`), and in a squadron sector an elite **or** a named pilot, not both
  (§4.2). With one place left, `Fighters` sells one at half price. The shuttle and the crews do not count.
- **How they fly, chosen once** *(Proposal)*: `With me`, `Attack`, or, in a battle, `Cover the capital`. One switch
  above the menu sets it for whatever you send next; the bombers always go for the enemy capital. No order in flight,
  **no new flight key**. The first two are minds the game has (`wing.js`): the escort, and the Talons' `strike`, which
  goes for your target or the nearest. The third is the station guard's rule, with a charge per ship in place of the
  whole wing's.
- **Lift-off** *(Ruling)*: from the bay you stand in, past you and out of the mouth, 2 s after the press, then one each
  5 s. Still inside as the bay is destroyed: refunded. The bombers come out of the hangar's 30.
- **The named pilot** *(Owner: "pilots with their ships")*: the card shows one, an arrow the next. Anyone on your side's
  roster not recovering, not in your squadron, and not shot down or hired already this run, in the ship, look, kit and
  temper they have as a squadmate (`squadron.js`). **The risk is a mate's own**: shot down, they roll to live (or you
  send the shuttle) and are out one to three runs, and the card says so.
- **They remember it**: they fly this sector only, and it counts in their record as a run on your wing. *(Ruling)* The
  run keeps a `hired` list beside its squadron, and `settlePilots` reads both: in the squadron they would fly on for
  good, in neither their fate here would be rolled again.

**Left out**: steering fleet ships; orders in flight; hiring for the whole run (that is the squadron); buying the
capital hull; a menu per side.

## 4. Turning the tide, honestly

### 4.1 A fleet battle, measured
Three battles, Compact, a pilot who does nothing. The margin is your capital's bar less theirs; -0.15 to 0.15 is even.

| | Margin (three seeds) | Mean | Length |
|---|---|---|---|
| Nothing bought | -0.02, 0.07, -0.03 | 0.01 | 6.7 min |
| The bomber flight at 90 s | 0.14, 0.14, 0.07 | **0.12** | 6.2 min |
| The same, at 240 s | 0.00, 0.10, 0.00 | 0.04 | 6.6 min |
| The same at 90 s, but inside the fleet's six | 0.07, 0.07, 0.03 | 0.06 | 6.5 min |
| Two bomber flights and two darts, more than is sold | 0.15, 0.17, 0.07 | 0.13 | 6.2 min |
| *You, playing it well, with nothing bought* | | *0.97* | *5.5 min* |

- **It turns an even fight into a narrow win and pulls back one slightly lost.** It is an eighth of what you do
  yourself, so it never wins for an idle pilot; bought early it is worth about three times what it is late.
- **The bombers fly over the fleet's cap of six**, or the order is worth half its price: they do not count in the
  fleet's `out`, and the field (`fieldMax`, exactly twelve today) grows by their two while they live.
- **New band** *(Proposal)*: with everything bought and nobody flying, the mean margin stays at or under 0.25 and the
  battle at or over 5.5 min. The unaided band (under 0.15 each) is untouched.

### 4.2 A squadron sector, in the bands' own model
The band that binds is the geared pilot at sector 12, never under 0.9 times the stock fight at 8.

| Your capital there | Nothing bought | Two places bought, no answer | Two places bought, answered |
|---|---|---|---|
| Ordinary wing of 2, Compact / Hegemony | 1.02 / 1.06 | 0.98 / 1.00 | 1.00 / 1.02 |
| A Colonel's wing of 2 (all elites) | holds | **0.79 / 0.78, breaks** | 0.93 / 0.94 |

- **So the sector must answer** *(Ruling)*. For each place filled past the wing the card gave you, the enemy gets what a
  card with that many places gets (`sectormix.js`): its room in the field, and its larger waves. Both, for the field
  alone does not hold it (0.88); then it is a sector the suite already measures. Waves are planned as the sector opens,
  so `planWaves` runs again at the larger size and each wave not yet begun gains the ships it has over the first plan.
- **A new place is sold only while a wave is still to come**; then `Too late`. Refilling a place someone died in is sold
  to the end, unanswered: the sector was sized for that ship.
- **One elite or pilot a sector is a band's rule too**: a wing of three or four all elites takes a few low-rank fits
  under the "upgrades matter" floor (2.84 against 3); with one elite every fit holds (interpolated, not flown). A
  Colonel's wing is elites already, and with the answer it holds. Bought ships leave the boss alone, as your capital's
  ships do.

### 4.3 The others
- **War pace** holds: with battles won 80% of the time in place of 65%, a campaign takes 9.45 runs in place of 9.55, and
  weak play loses as many.
- **Economy**: buying freely at 1.5 bays a run (§5) costs about 2,300 of the 21,500 a run to sector 10 banks. A new
  check in `economykit.js`: the bombers and any two more cost at least half of what winning that battle's sector earns.
  *(Retired by the owner, 2026-12-24: a battle takes two orders now, and that is the brake. The prices stand.)*
- **The rival** *(Proposal)*: in a battle its capital already calls its ships home at 40% and refills its field. It buys
  nothing. A rival bomber flight would only cancel the one you paid for. In a squadron sector, which has no rival
  capital, §4.2 is the reply, and the news says `THE ENEMY ANSWERS`.

## 5. How often you see it *(Proposal)*
- **The bay is the one place for orders.** Between sectors there is nobody to send to, and the warp shop already sells
  there. A carrier you call, or a tender, would be a second bay to balance.
- **But bring your capital more often**: in a squadron defence 0.85 of the time (0.6 today), in an attack 0.6 (0.3).
  Each kind of sector holds its bands by itself, so the odds move none.

| Runs with a bay seen by sector | 4 | 7 | 10 | Bays a run, to 10 |
|---|---|---|---|---|
| Today, routes picked at random | 15% | 42% | 69% | 1.0 |
| Raised, at random | 28% | 60% | 82% | 1.5 |
| Today, always picking the bay | 32% | 76% | 96% | 2.3 |
| Raised, always picking the bay | 48% | 86% | 98% | 2.8 |

- **The route card says it**: a card with your capital names `Hangar bay`, so you can choose it.

## 6. The panel: a minute aboard *(Owner, 2026-12-21; 30 s when this was written)*, and the common visit is three keys and Launch
- **Order, top to bottom**: the clock and the fight (in a battle, the two capitals' bars, since your money moves them);
  **your ship** (repair, rearm; loadout and ship change as two small buttons, each opening what it opens today); **call
  home**; **send out**; credits and Launch.
- **Keys** *(Ruling)*: `1` repair, `2` rearm, `3` all hurt home, `4` fighters, `5` elite, `6` the pilot shown, `7`
  bombers. They are read only while the panel is up, when the flight's number keys are asleep. Launch keeps the focus,
  so Enter or Space goes at any moment; Esc still pauses. The mouse does everything.
- **A refusal is one or two words in the price's place**: `620, short`, `Wing full`, `At Corporal`, `Already sent`, `Too
  late`.
- **Small windows**: the panel keeps to the right and the bay's mouth, with the ships lifting off, fills the left. At
  680 px high or less the descriptions go; it fits 1024 × 600. Smaller, the middle scrolls.

## 7. With tonight's other designs
- **Capital ships that feel alive** (being drafted in parallel) owns everything you see and cannot command: traffic,
  crews, parked ships, lit doors. This owns the orders and the ships that fight. They meet in the bay: the ship called
  home is the one its crews work on, and the one sent is the one that leaves the deck.
- **Voices on the radio** (`2026-12-21-radio-voices-design.md`, approved) owns every word and the pilots' memory. The
  world emits what happened (called, home, back out, sent, fetched, lost) and only a named pilot answers: a voice means
  a name. A hired pilot counts there as a squadmate: they may call for help, warn you, swear an oath and carry trust.
  *(Proposal)* Two more ways to earn its trust (§4.4): bringing a mate home whose cry for help is open, and fetching
  their pod; still one a sector at most. Whichever is built second joins the two.
- **Quieter messages** (`2026-12-21-run-over-and-messages-design.md`, approved) owns where words show. Everything here
  without a voice is **news**, joined as it joins (`FIGHTERS AWAY`, `2 SHIPS HOME`, `POD FETCHED · LARK LIVES`), and it
  already shows aboard, bottom left, clear of this panel. Built first, this uses `hud.message`.
- **The Shepherd** (side ships): its six drones are nameless, free, rebuilt in 5 s and follow your fire. These are
  crewed, paid for, and do what they were told. Drones take no place in the wing.

## 8. Tests and performance
- **Existing bands, unchanged and re-run with ships bought**: the squadron bands (`tests/curvesquad-*`) with bought
  places as a card of that many, every fit, at a rookie's rank and a Colonel's; and with a fixed habit of calling (every
  ship under 70%, once a wave, crews hurried), which must keep wingmen present the 97% of the time the harness assumes.
- **New**: the battle band of §4.1; the answer (field and coming waves, never a refill, never too late); a call from
  every state, each bay destroyed under it; every refusal; a refund; a hired pilot settled once and never hired twice;
  the shuttle home, shot down, and no pod. A squadron sector where you press nothing plays out as before, seed for seed.
  A battle does not, since mates now dock there: its bands are run again.
- **Ships on the field**: a battle may hold two bombers over its twelve, and four in the wing as now.
  `fleetperf.test.js` is run with them out against its same limit (twice the prism fight). Not timed here; if it fails,
  the bombers wait for two places in the fleet and the price falls to 250.

## 9. PR plan *(Ruling)*: one at a time, none beside another build in `world.js`

1. **The panel and calling home** (full, Opus): the new layout and keys, rows, call and take back, docking in battles,
   hurried crews, the messages; the capital's odds and the route card's words.
2. **Sending ships** (full, Opus): fighters, the elite and the bombers, the three ways to fly, lift-off, limits and
   prices, the sector's answer, the battle band. It holds the balance risk.
3. **Named pilots and the shuttle** (full, Opus): hiring from the roster, settling them at the bank, pods and the fetch.

A minor version bump each (new behaviour, old saves read). A changelog fragment with each.

## Decided by the owner (2026-12-21)

The recommendation in each question below, with two prices changed: "lower the cost of the bombers and increase cost for a
named pilot, aren't those pilots more overpowered?" *(Ruling, the coordinating session's numbers)*: the bomber flight's
base falls from 700 to 450, a named pilot's rises from 200 / 300 / 500 to 350 / 500 / 800, so a rookie costs what an elite
does and a veteran is the dearest thing on the menu. PR 2 and PR 3 measure what each brings in a battle, dodging and
survival included, not only what it fires, and set the prices by that. The fleet war spec, being drafted, may change
what bombers are worth and whether the rival buys too; where it does, it amends this one.

## The questions, as asked

1. **Free to call home, paid to hurry?** *Recommended: yes*; ships already retreat for free.
2. **The prices and limits of §3**: fighters 250, elite 350, a pilot 200 to 500, bombers 700; each once and three a
   sector. *Recommended: yes.*
3. **In a squadron sector the enemy answers what you send**, so it buys company more than ease. *Recommended: yes.*
   Without it a Colonel breaks the difficulty floor. Else sell ships in battles only.
4. **May a pilot you hire die for good?** *Recommended: yes*, as your squadmates do, with the shuttle as the way out.
5. **Your capital in more squadron sectors** (85% of defences, 60% of attacks, from 60 and 30). *Recommended: yes*;
   today three runs in ten to sector 10 never see a bay.
6. **Should the rival's capital buy too?** *Recommended: no*; it would only cancel what you paid for.

## Built

### PR 1: the panel and calling home (`hangar-home`)

Built as §9 item 1. What differs, and what the later code asked for:

- **Calling home and the radio.** A mate coming to help you: your call wins and the rescue ends. A mate who has called
  for help: calling it home closes the call with no penalty, and earns its trust once it is aboard (once a sector, as
  before); `Stay out` takes that back. A rival offering a one on one: your wing already leaves it alone, so calling a
  ship home leaves the offer standing.
- **The fleet commander.** The fleet war design's "your commander plans round your bay orders" has nothing to do here:
  the commander's view never counted your wing, so calling it home changes nothing it reads. That sentence is PR 2's,
  with the ships you send.
- **Your capital's bar at nothing** (a battle): whoever is aboard is thrown out with the hull they went in with, as you
  are, and ships on their way turn back.
- **The bay's clock** (one minute, added after this design) sits in the panel's head; calls made stand after launch.
- **Presence (§8).** With the fixed habit of calling, the wing is out 99.9% of the waves or better
  (`tests/tools/callhome.mjs`; the harness takes 97%), because wingmen are seldom hurt past 70% in a squadron sector.
  Were every wingman hurt at every wave's start and called, it would be 91.5%. A squadron sector with nothing pressed
  plays as before, seed for seed (`tests/tools/simtrace.mjs`).
- **The odds.** Over 4,000 runs of random routes, a bay is seen by sector 4, 7 and 10 in 26%, 58% and 83% (before: 16,
  44, 71), 1.50 bays a run (before: 1.08).
- **Battles with mates docking (§8).** The battle bands pass but fly no squadron mates. Six battles a side with four
  mates and nobody at the controls, this PR against main: won the same (6 and 5), margins within 0.004, lengths within
  3 s, three dockings in the twelve.
- **From the review.** A ship that misses a bay's mouth lines up again (before, it could push at the hull for good);
  only a hit, not a star's heat or a scrape, ends `Stay out`; a mate thrown out of a falling capital does not say it was
  repaired; Enter and Space launch after a click on nothing; a turned wingman's row says `turned`.
- **Not built here:** sending ships, hiring pilots and the shuttle (PRs 2 and 3); no radio lines for calls (a named
  mate's line on coming back out is the one it already had).

### PR 2: sending ships (`hangar-send`)

Built as §9 item 2 (`src/sim/bayorders.js`). The game had moved since this design (fleets of sixty, a commander, longer
duels, a wing that waits for your first shot). Rulings, and what differs:

- **Prices** (base): fighters 250, elite 250 (was 350), bomber flight 400 (was 450). Measured, the elite brings no more
  than the pair and the bombers are the only order a battle feels; the owner asked for cheaper bombers.
- **Bought ships take the wing's turns** in a squadron sector (`pairs.js`). Kept out of the turns, a Colonel with them
  broke "upgrades matter" (2.91 to 2.97 times against 3). `Attack` never waits for your first shot, and with you aboard it
  never stands on cover; while you fire and another has the turn, it covers you.
- **In battles** `Attack` goes for your target or the nearest, so sent from a `NEXT` marker it goes and fights. Bought
  ships leave capital parts alone (their guns do not break them).
- **`9` chooses the way**, and it stays chosen until changed. `6` is kept for the named pilot.
- **Lift-off times chain across orders**: the first 2 s after its press, each later ship 5 s after the one before it.
- **The answer** counts from the card's wing as written (an elite arriving for two plain ships is not a smaller card);
  refilling a lost place is not answered.
- **A General's reserve** replaces the card's wing only, never a bought ship.
- **The bombers are two extra ships**, not taken from the fleet's reserve, which is sixty now and rarely runs out. They
  fly over the fleet's cap, go home hurt, are repaired and relaunched, and are lost with their bay. Your commander counts
  them as its bombing run, and ships sent to cover as its guards.
- **One fighter** (one place left) sells at half price.
- **Refunds**: a ship still inside as its bay is destroyed, your capital falls or the fight ends. Leaving the game with
  ships still inside keeps their price.

**A fleet battle, measured** (sector 8, 12 seeds a side, everything bought at 90 s flying `With me`;
`tests/tools/fleetwar.mjs --rank 3 --buy ...`). Won, and mean margin, Compact / Hegemony:

| Hands | Nothing | Fighters | Elite | Bombers | All three |
|---|---|---|---|---|---|
| Nobody flying | 8, 5 of 12; 0.03, 0.00 | 8, 7; 0.02, 0.00 | 9, 4; 0.03, -0.01 | 12, 9; 0.11, 0.03 | 12, 9; 0.10, 0.06 |
| Weak | 12, 12; 0.24, 0.20 | 12, 12; 0.29, 0.22 | 12, 11; 0.29, 0.19 | 12, 12; 0.31, 0.25 | 12, 12; 0.33, 0.29 |
| Average | 12, 12; 0.35, 0.45 | 12, 12; 0.38, 0.44 | 12, 12; 0.37, 0.45 | 12, 12; 0.42, 0.46 | 12, 12; 0.43, 0.48 |
| Strong | 12, 12; 0.89, 0.98 | the same | the same | the same | the same |

All three sent to `Attack` or `Cover the capital`, nobody flying: 0.13 / 0.08 and 0.15 / 0.11. The band (mean at most
0.25, no battle under 5.5 min, `tests/battleorders.test.js`, `battlepairs`, `battlethree`) holds every way.

### PR 3: named pilots and the shuttle (`hangar-pilots`)

Built as §9 item 3 (`squadron.js` `hiresFor`, `bayorders.js`, `src/sim/rescue.js`). Rulings, and what differs:

- **Prices** (base): a rookie 350, a regular 500, a veteran 800, as "Decided by the owner" has them; the shuttle 300, flat.
  At sector 8 a Sergeant pays 490, 700 and 1,120. They climb with each further order as the others do; the shuttle's never
  does. The bombers have been 400 since PR 2, so a rookie costs less than they do. One pilot is not felt in a battle's
  margin (below), so the measurement gives no reason to ask more.
- **Who may be asked is fixed as the run launches**: your side's roster, fit to fly, not flying with you. One picked who
  is recovering is not offered; one picked past your slots is.
- **Hired is written as they lift off**, not as you pay: a pilot refunded inside the bay flew nothing and may be asked again.
- **The most orders** (three a sector; two in a battle since 2026-12-24) counts pilots; the shuttle and the crews are outside it. The elite or a pilot in a squadron sector, both
  in a battle, within the wing's four.
- **The answer** takes a hired pilot as a mate in the card's next place, a veteran's larger waves among it.
- **The field's room, for every ship you buy** (`bayorders.js` `answeredRoom`): each place bought brings one more to the field, and
  the last place of the wing whatever a full card has more. This changes PR 2's answer; measured below.
- **The shuttle** is one of your side's freighters to the sim: in no wing count, hunted as one ship, never ridden.
  One flies at a time; shot down before it has the pod, another may be bought; after, the pod is lost with it. Warping
  out with the pod aboard, or from a cleared sector with it on its way, counts as home. No bay left: it flies by you.
- **No pod** from a ship that broke up, was fused, or went with its bay; or where your capital is not, has fallen, or is
  the Hive-ark. Its fall loses the pods adrift. One from past the arena's edge drifts inside it.
- **Fetched**: they live, miss one run, and trust you more (once a sector, with §4.4's others).
- **Keys**: `6` the pilot shown, `8` the next. The ships to change to stand four across under 860 px.

**Measured: ships bought once the waves have begun.** PR 2 held its bands as if the sector had opened with the ships you
buy. They lift off at once and the answer's ships come with the next wave, so that is not what is flown. Modelled now as it is
(`curvekit.js` `boughtCost`), one buy for a Hegemony pilot broke a ceiling: a ship alone, elite or pilot, on a card of two
with no squadron flying. A card's third place brings two of room to the field and its fourth none (3, 5, 5 for the
Hegemony; 4, 6, 7 for the Compact), so more fired at you at once in waves sized for two.

| Hegemony, a ship alone on a card of two (limits 1.5 and 0.9) | Attrition | Gun tracks |
|---|---|---|
| All its room at once (PR 2) | **1.520**, a pilot **1.524** | 0.946 |
| Its room with the next wave | **1.520, 1.524**, bought as a wave ends | 0.938 |
| It leaves with the next wave | **1.520, 1.524** | 0.927 or more |
| None of its room | 1.439 | **0.853** |
| One of its room, the rest with the fourth place *(Ruling)* | 1.481 | 0.927 |

One rule for every ship you buy, with no timing in it. The worst of each, every fit, before the first wave, and as each
that sells has its last ship out, or is beaten; for two orders, every pair of those times, in either order. With
no mate in the card, the tightest:

| | Hegemony: attrition | gun tracks | upgrades | Compact: attrition | gun tracks | upgrades |
|---|---|---|---|---|---|---|
| An elite | 1.479 | 0.912 | 3.08 | 1.349 | 0.921 | 3.38 |
| One fighter, or two | 1.483 | 0.915 | 3.13 | 1.381 | 0.925 | 3.43 |
| A pilot | 1.481 | 0.916 | 3.12 | 1.354 | 0.923 | 3.42 |
| An elite and a fighter | 1.493 | 0.920 | 3.16 | 1.394 | 0.934 | 3.44 |
| A pilot and a fighter | **1.498** | **0.912** | 3.15 | 1.399 | 0.922 | 3.41 |

An elite and a pilot are never both sold in a squadron sector. `tests/curvebought-*.test.js` hold every band bought into
before the first wave, `tests/curvemidway-*.test.js` at the times nearest a limit (`EVERY_MIDWAY=1`: with mates and as a Recruit too, and an order alone at every time).

**A fleet battle, measured** (as PR 2's table; the war has gained the enemy squadron since, so nothing bought reads
lower). Won of 12, and mean margin, Compact / Hegemony:

| Hands | Nothing | A veteran | Elite, fighters, bombers | Elite, veteran, bombers |
|---|---|---|---|---|
| Nobody flying | 10, 5; 0.03, -0.01 | 11, 4; 0.04, -0.02 | 12, 8; 0.10, 0.06 | 12, 8; 0.09, 0.04 |
| Weak | 2, 3; -0.20, -0.12 | 3, 4; -0.11, -0.10 | 5, 5; -0.08, 0.01 | 7, 5; 0.06, 0.01 |
| Average | 3, 7; -0.06, 0.09 | 6, 8; 0.01, 0.15 | 8, 12; 0.17, 0.32 | 7, 12; 0.13, 0.30 |
| Strong | 12, 12; 0.46, 0.81 | 12, 12; 0.55, 0.81 | 12, 12; 0.58, 0.80 | 12, 12; 0.54, 0.80 |

A rookie, a regular and a veteran are within noise of each other and of an elite with nobody flying. The most any three
orders win by so is 0.13 (elite, veteran and bombers on `Cover the capital`), and the shortest battle 6.25 min: the band holds.

**The shuttle, probed**: 89 flights in squadron sectors and battles, pods 250 to 1,100 off the hull: all home, in 11 to
46 s; hunted for up to 15 s of it, never under 0.78 of its hull and shield.
