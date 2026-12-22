# The hangar bay as a command post: call ships in, send ships out

Designed 2026-12-21 from the owner's request of that day. Builds on `2026-11-26-landing-design.md` (the bay),
`2026-11-26-capital-ships-design.md` (your capital in the field), `2026-11-26-fleet-battles-design.md` (the bands of a
battle) and `2026-11-26-war-campaign-design.md` (the roster). **Drafted, awaiting the owner.** Marks: *(Owner)* decided
by the owner; *(Proposal)* awaits the owner's approval with this spec; *(Ruling)* a detail this spec settles. Prices
are base prices: multiply by 1.24 at sector 4, 1.56 at 8, 1.88 at 12. Mockup:
`docs/mockups/hangar-command/hangar-command.html` (open it in a browser; its buttons and number keys work).

## Intent

*(Owner, 2026-12-21)* "the hangar bay seems to have very little use. Just refitting and changing loadout and repairs.
Can we also call other ships in for repair? Also send out ships in some way (a way for us to spend credits and even turn
the tide). I.e., the smaller basic ships, or elites, or pilots with their ships you know?"

Two verbs, then: **call home** and **send out**. Standing rules kept: no difficulty band is loosened, and nobody sits a
sector out (the 30 s clock).

## 1. What it is today

Read from the code on main at `f0b2abe`; the numbers measured with throwaway scripts on the real sim and models.

- **The bay** (`sim/landing.js`, `ui/bay.js`) sells a repair, a rearm for 60, a ship change for 150, and a free refit.
  It pays from your bank and what the run has earned, as the warp shop does. It launches you at 30 s.
- **Ships already come home by themselves.** In a squadron sector a wingman or mate at 40% hull flies to the nearest
  standing bay, is off the field 9 s and comes back whole (`dockAlly`, `stowAlly`, `stepHome` in `sim/world.js`). In a
  fleet battle both fleets do the same (`stepBay`), but your own mates never do. You are told none of it.
- **The capital really holds ships.** In a battle each side has 30 and flies 6 (`SIDE_CAP`). In three battles with nobody
  helping, **23 of your 30 never left the bay**: the limit is the field, not the hangar. There is something to sell.
- **How often you see a bay.** Your capital is in 8 to 12% of sectors from sector 3, a battle in about 6%. A pilot who
  picks routes at random has seen one bay or more in 42% of runs by sector 7 and 69% by 10; one who always picks the bay,
  in 76% and 96%.
- **What you earn.** At a middling combo, a run to sector 7 banks about 12,100 and to 10 about 21,500; clearing sector 8
  alone earns about 2,950, a battle there 1,350 more.

## 2. Call home *(Owner; the shape a Proposal)*

- **A row for each of your wing**: callsign, tier, hull bar and one state (`fighting`, `coming home`, `aboard 6 s`,
  `pod adrift`, `down`). A battle's fleet is one line (`6 out, 1 in repair, 23 aboard`): it sees to itself.
- **One press calls one ship; one key calls every one under 70% hull.** The same press takes it back (`Stay out`) until
  it is on its last approach.
- **Free.** The price is its absence: the flight home, then the 9 s. The automatic retreat is free today, and charging
  for the same thing done sooner would teach you not to press it.
- **It sits on the automatic retreat, not beside it** *(Ruling)*: a call enters the very state the 40% rule enters
  (`w.dock`), earlier. A ship already on its way shows as `coming home`. `Stay out` holds the rule off that ship until
  its next hit, so the two never argue over it.
- **Hurry the crews, 100** *(Proposal)*: for the rest of this landing, repairs aboard take 4 s in place of 9, your wing's
  and, in a battle, your fleet's.
- **If it cannot make it** *(Ruling)*: shot down on the way, it is lost as any wingman is. Its bay destroyed, it turns to
  the nearest that stands; none standing, it goes back to the fight and the row says so. Inside a bay as it is destroyed,
  or as the capital falls, it follows today's rule for ships aboard.
- **In a battle too** *(Ruling)*: your mates get the same docking there, by call and by themselves at 40%. Today's rule
  that they never board (fleet battles PR 5) goes, so `sim.home`'s docking must serve a battle's capital as well.
- **Fetch a pod, the rescue shuttle, 300** *(Proposal)*. A named mate whose ship burned leaves a pod, and today a roll at
  the bank decides whether they lived (at least 60%). A shuttle flies out to it and back. Home safe, **that pilot lives,
  for certain, and is out one run.** The shuttle can be shot down: the money is gone and the roll stands. A ship that
  broke up leaves no pod. It cannot save a ship still flying: calling it home does that.

## 3. Send out *(Owner; the menu and prices a Proposal)*

| Order | Base | Sector 4 | Sector 8 | Sector 12 | From rank | What goes |
|---|---|---|---|---|---|---|
| Fighters | 250 | 310 | 390 | 470 | any | two plain wingmen, a rookie's ship |
| Elite | 350 | 430 | 550 | 660 | Corporal | one elite wingman, full kit |
| A named pilot | 200 / 300 / 500 | 250 / 370 / 620 | 310 / 470 / 780 | 380 / 560 / 940 | Sergeant | a rookie / regular / veteran in their own ship |
| Bomber flight | 700 | (battles start at 7) | 1,090 | 1,320 | Lieutenant | a gunboat and a frigate at the enemy capital; battles only |
| *Rescue shuttle (§2)* | 300 | 370 | 470 | 560 | any | an unarmed shuttle to one pod and back |
| *Hurry the crews (§2)* | 100 | 120 | 160 | 190 | any | repairs in 4 s for this landing |

- **Prices that hurt, and climb** *(Proposal)*: each further order in a sector costs half the base more (×1, ×1.5, ×2).
  At sector 8 three orders come to **2,700 to 3,400: what clearing the sector earns** (2,950).
- **Priced by what they land**, in the harness's own measures: an elite fires 1.75 times a plain wingman from one place, a
  pair 2 from two; a named rookie, regular and veteran 0.92, 1.05 and 1.36, a veteran on three times the hull. A pilot is
  cheaper than an elite because you risk a person, not a ship.
- **Limits, not price, hold a rich pilot** *(Ruling)*: each order once a sector, three orders a sector over all your
  landings, and never past the wing's four places (`MAX_WING`). With one place left, `Fighters` sells one at half price.
  The shuttle and the crews are not orders and do not count.
- **The wallet is the bay's own** *(Ruling)*: bank and run earnings together, whole price or refused.
- **How they fly, chosen once** *(Proposal)*: `With me`, `Attack`, or, in a battle, `Cover the capital`. One switch above
  the menu sets it for whatever you send next. There is no order in flight and **no new flight key**. All three are minds
  the game has (`wing.js`): the escort; the Talons' `strike`, which goes for your target or the nearest; and the guard,
  given the capital as its charge. Fighters called by an ability leave after a time; these stay to the sector's end.
- **Lift-off** *(Ruling)*: from the bay you stand in, past you and out of the mouth, the first 2 s after the press and
  the next as the bay cycles (`LAUNCH_EVERY`, 5 s). You see what you paid for. Paid for but still inside as the bay is
  destroyed: refunded. A destroyed bay launches nothing, as today.
- **They come out of the hangar** *(Ruling)*: in a battle, two darts, or the gunboat and the frigate, come off the 30. An
  empty hangar has nothing to send and says so. In a squadron sector the three-order limit is the reserve.
- **The named pilot** *(Owner: "pilots with their ships")*. The card shows one pilot; a small arrow brings the next.
  - *Who*: your side's roster, not recovering and not with you already, in the ship, look, kit and temper they have as a
    squadmate (`squadron.js` `squadronFor`).
  - *The risk*: a mate's own. Shot down, they roll to live (or you send the shuttle) and are out one to three runs.
    The card says `Can be shot down and lost`.
  - *After*: if they live they stay your wing for that sector only, and it counts as a run flown with you in their
    record, with the experience of one. The run must log them as met, so the bank settles what happened to them here and
    does not roll for them again.

**Left out**: steering fleet ships; orders in flight; hiring a pilot for the whole run (that is the squadron); buying the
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
| Two bomber flights and two darts (more than the menu sells) | 0.15, 0.17, 0.07 | 0.13 | 6.2 min |
| *You, playing it well, with nothing bought* | | *0.97* | *5.5 min* |

- **It turns an even fight into a narrow win and pulls back one slightly lost.** It is an eighth of what you do yourself,
  so it never wins for an idle pilot; bought early it is worth three times what it is late. The panel says so.
- **The bombers fly over the fleet's cap of six**, not in it, or the order is worth half its price.
- **New band** *(Proposal)*: with everything bought and nobody flying, the mean margin stays at or under 0.25 and the
  battle at or over 5.5 min. The unaided band (under 0.15 each) is untouched: it is measured with nothing bought.

### 4.2 A squadron sector, in the bands' own model
The band that binds is the geared pilot at sector 12, never under 0.9 times the stock fight at 8.

| Your capital there | Nothing bought | Two places bought, no answer | Two places bought, answered |
|---|---|---|---|
| Ordinary wing of 2, Compact / Hegemony | 1.02 / 1.06 | 0.98 / 1.00 | 1.00 / 1.02 |
| A Colonel's wing of 2 (all elites) | holds | **0.79 / 0.78, breaks** | 0.93 / 0.94 |

- **So the sector must answer** *(Ruling)*. For each place filled past the wing the card gave you, the enemy gets what a
  card with that many places gets (`sectormix.js`): one more ship in the field, and every wave still to come larger by
  the wing's share. Both, for the field alone does not hold it (0.88). It becomes a sector the suite already measures.
- **Refilling a place someone died in is not answered**: the sector was sized for that ship.
- **What that means for you**: sending ships here buys safety, company and a faster boss approach rather than an easier
  sector: about 2% off its cost at the middle, 5% before the answer. A battle is where money turns the tide.
- **One elite a sector is a band's rule too**: a wing of three or four made all of elites takes a few low-rank fits
  under the "upgrades matter" floor (2.84 against 3); with one elite every fit holds (interpolated, not flown).
- **The boss is not touched**: your capital's ships never hurt it or its adds, and bought ships follow that rule.

### 4.3 The others
- **War pace**: ordinary play resolves a campaign in 9.55 runs. With battles won 80% of the time in place of 65% (and
  weak play 50% for 35%) it is 9.45, and weak play loses as many. It holds.
- **Economy**: at 1.5 bays a run, everything every time costs about 4,000 of the 21,500 a run to sector 10 banks. The
  builder adds that check to `economykit.js`: a full spend at or over 80% of what its sector earns.
- **The rival** *(Proposal)*: its capital already calls its own ships home at 40% and refills its field. It buys nothing.
  Rival darts sent ship for ship against yours changed nothing (0.14 with them, 0.13 without), and a rival bomber flight
  would only cancel the one you paid for. In a squadron sector the answer in §4.2 is its reply, and you are told:
  `THEIR CAPITAL ANSWERS`.

## 5. How often you see it *(Proposal)*

- **The bay is the one place for orders.** Between sectors there is nobody to send to, and the warp shop already sells
  there. A carrier you call would be a second bay to balance, and a tender a third.
- **But bring your capital more often**: in a squadron defence 0.85 of the time (0.6 today), in an attack 0.6 (0.3).
  Each kind of sector holds its bands by itself, so the odds move none.

| Runs with a bay seen by sector | 4 | 7 | 10 | Bays a run, to 10 |
|---|---|---|---|---|
| Today, routes picked at random | 15% | 42% | 69% | 1.0 |
| Raised, at random | 28% | 60% | 82% | 1.5 |
| Raised, always picking the bay | 48% | 86% | 98% | 2.8 |

- **The route card says it**: a card with your capital names `Hangar bay`, so you can choose it.

## 6. The panel

- **30 s stays** *(Owner)*. The panel must be quicker, not the clock longer. The common visit is three keys and Launch.
- **Order, top to bottom**: the clock and the fight; **your ship** (repair, rearm; loadout and ship change as two small
  buttons, each opening what it opens today); **call home**; **send out**; credits and Launch.
- **Keys** *(Ruling)*: `1` repair, `2` rearm, `3` all hurt home, `4` fighters, `5` elite, `6` the pilot shown, `7`
  bombers. Bay keys only, read while the panel is up: they shadow the flight's own number keys there and nothing is
  bound. Launch keeps the focus, so Enter or Space goes at any moment; Esc still pauses. The mouse does everything.
- **A refusal is one or two words in the price's place**: `620, short`, `Wing full`, `At Corporal`, `Already sent`.
- **The strip** *(Ruling)*: in a battle the two capitals' bars, since your money moves them; elsewhere as today.
- **Small windows**: at 680 px high or less the one-line descriptions go; it fits 1024 × 600. Smaller, the middle scrolls
  and the clock and Launch never leave.
- **The view**: the panel keeps to the right; the bay's mouth, the fight in it and the ships lifting off fill the left.

## 7. With tonight's other designs

- **Capital ships that feel alive** (being drafted in parallel) owns everything you see and cannot command: traffic,
  crews, parked ships, lit doors. This owns the orders and the ships that fight. The two meet in the bay: a ship called
  home should be the one its crews work on, and one sent the one that leaves the deck. This works without it.
- **Voices on the radio** (`2026-12-21-radio-voices-design.md`) owns every word. This emits what happened (called, home,
  back out, sent, fetched, lost), and only a named pilot answers: a voice means a name. The rest are short lines in the
  message log. *(Proposal)* A call home answered while a mate's cry for help is open (its §4.4) counts as help given, and
  so does fetching their pod: the trust and memory are that spec's. Whichever is built second joins them.
- **The Shepherd** (side ships): its six drones are nameless, free, rebuilt in 5 s and follow your fire. These ships are
  crewed, paid for and do what they were told. A Shepherd's pilot may buy both; drones take no place in the wing.

## 8. Tests and performance

- **Existing bands, unchanged and re-run with ships bought**: the squadron bands (`tests/curvesquad-*`) with the two
  bought places as a card of that many, every fit, at a rookie's rank and a Colonel's; and with calls home and hurried
  crews, which must stay inside the harness's assumption that wingmen are present 97% of the time.
- **New**: the battle band of §4.1; the answer (field and coming waves, never a refill); a call home from every state,
  each bay destroyed under it, the capital falling; every refusal; a refund; a hired pilot settled once, not twice; the
  shuttle home, shot down and with no pod; a sector where you buy nothing plays out exactly as before, seed for seed.
- **Ships on the field**: a battle may hold two bombers over its twelve, and four in the wing as now. `fleetperf.test.js`
  is run with them out against its same limit (twice the prism fight). Not timed here; if it fails, the bombers
  wait for two places in the fleet and the price falls to 350.

## 9. PR plan *(Ruling)*

One at a time; each touches `world.js`, so none beside another build there.

1. **The panel and calling home** (full, Opus): the new layout and keys, rows, call and take back, docking in battles,
   hurried crews, the messages; the capital's odds and the route card's words.
2. **Sending ships** (full, Opus): fighters, the elite and the bombers, the three ways to fly, lift-off, limits and
   prices, the sector's answer, the battle band. It holds the balance risk.
3. **Named pilots and the shuttle** (full, Opus): hiring from the roster, settling them at the bank, pods and the fetch.

A minor version bump each (new behaviour, old saves read). A changelog fragment with each.

## For the owner

1. **Free to call home, paid to hurry?** *Recommended: yes*, since ships already retreat by themselves for free.
2. **The prices and limits of §3**: fighters 250, elite 350, a pilot 200 to 500, bombers 700; each once and three a
   sector. *Recommended: yes*; three cost about what a sector earns.
3. **In a squadron sector the enemy answers what you send**, so it buys company more than ease. *Recommended: yes.*
   Without it a Colonel breaks the difficulty floor. The other way is to sell ships in battles only.
4. **May a pilot you hire die for good?** *Recommended: yes*, as your squadmates do, with the shuttle as the way out.
5. **Your capital in more squadron sectors** (85% of defences, 60% of attacks, from 60 and 30). *Recommended: yes*;
   today three runs in ten to sector 10 never see a bay.
6. **Should the rival's capital buy too?** *Recommended: no*; it would only cancel what you paid for.
