# Landing on your capital ship

In any sector where your side's capital ship is present, you can fly into one of its bays, land, and repair, rearm,
change your loadout or change ship, then launch again. The fight carries on while you are aboard.

Builds on `2026-11-26-capital-ships-design.md` (the bays are real openings, built for this) and
`2026-11-26-sides-design.md`.

## Why

The owner wants capital ships to be working ships: they take ships in for fixes and resupply, and you are one of those
ships. Landing gives a long fight (above all a fleet battle) a decision that no other part of the game has: leave the
fight now to come back stronger, or stay.

## Decisions (the owner's)

- **You land by flying into a bay; the game takes over** from there.
- **The fight continues while you are aboard,** so you cannot take your time. Pausing the game pauses it as always.
- **The cost scales.**
- **You can change your loadout, and so your ship too.**

## Approaches considered

- **How you land.** Fly into the bay and the game takes over, or a dock button when close. **Picked flying in:** it
  uses the bay as a place, and it is the skill the fleet battle's opening teaches.
- **The world while aboard.** Paused, or running. **Picked running:** landing is a trade of time for strength.
- **Changing ship mid-run (my proposal, asked for by the owner).** (A) Loadout only; (B) loadout and ship, the new ship
  arriving at full hull for a fee; (C) ship swaps free. **Picked B:** a swap is the strongest thing landing offers (a
  full hull and a different role for the next phase of the fight), so it is allowed, once per landing, and priced as
  the full repair it amounts to plus a fee. This reverses the ships design, which left mid-run swaps out because there
  was nowhere for one to happen.

## What gets built

### 1. Landing and launching

- **Where:** any sector with your side's capital ship: the front-line sectors that have one, and fleet battles. Never
  on a rival's capital: its bays are just openings with guns covering them.
- **Flying in:** cross a bay's mouth flying roughly inward, anywhere in its opening, under a speed limit the HUD shows
  as you head for the bay. The limit is above any ship's full cruise, so only boosting is too fast; too fast is a soft
  refusal ("TOO FAST TO LAND"): the bay turns you away without crash damage from its deck. *(Amended after the owner
  tried PR 1: the limit first sat below cruise, and too fast meant bouncing off the deck as off any hull.)* From the
  mouth the game takes the stick: a short guided glide to the deck (about two seconds) that does the slowing and the
  lining up, and you are aboard.
- **Aboard:** you cannot be hit. The dock opens over a view out of the bay, with a strip showing the fight as it goes:
  enemies left, your allies, and in a fleet battle both capitals' health. The sim keeps running. The pause key pauses
  as always.
- **Launching:** the Launch button, or closing the dock. You are flung out of the bay at speed with a moment's
  protection (about two seconds), facing away from the hull.
- **Enemies and the bay:** enemies do not follow you in and do not camp the mouth: the capital's turrets cover it.
- Your wingmen keep fighting while you are aboard. A leech or a rider on your hull is scraped off as you land.

### 2. What you can do aboard

- **Repair:** restore hull, priced per point restored.
- **Rearm:** refill secondary charges, module cooldowns and boost at once, for a small flat price. Consumables are
  restocked from your own stock at no charge, up to what the ship carries.
- **Loadout:** refit anything you own, free, exactly as the between-runs loadout screen allows for the side you fly.
- **Ship:** change to another ship you own, once per landing. It launches at full hull and shield in its own saved
  loadout. Priced as the full repair of the ship you leave (what its missing hull would have cost) plus a flat fee.
  The ship you left stays aboard: its hull is as you left it if you swap back later in the same sector.
- **All of it lasts for the run only (my call).** The run carries its own ship and loadout from launch; what you refit
  or swap aboard changes the run, never your saved loadouts or the hangar's selected ship, exactly as saved progress is
  untouched until a run banks today (`warpshop.js`). Consumables restocked aboard are added to what the run took from
  your stock (`took`), so the stock is settled once, at the bank, as now.
- **Mastery:** each sector's mastery goes to the ship that was flying when the sector ended (my call). Standing is the
  side's, so it does not change.

### 3. Cost

- Paid from the run's earnings as the warp shop's purchases are (`src/sim/warpshop.js`), on the same terms: the same
  rule for what happens when you cannot afford something.
- **It scales three ways (the owner asked for scaling; the shape is my call):**
  - with how much you repair: the base price per hull point is what a repair kit costs in the warp shop per point of
    hull it restores (my call), so mending aboard and carrying kits cost about the same;
  - with the sector number, on a gentle curve of landing's own (builder's). The warp shop does not scale by sector
    today and this project does not change it;
  - with each landing in the same sector: the second landing costs half as much again, the third double, and so on,
    reset each sector.
- The free repair a warp gives between sectors is untouched, and keeps its worth.
- **One Repair button (my call):** it shows the price to full and mends to full, or as far as your credits go when
  they fall short. Nothing aboard is refused for want of credits except the ship change, which needs its whole price.

### 4. Time

- **A landing lasts a minute** (the owner's decision, 2026-12-21; 30 seconds from 2026-12-08 until then, which reversed
  this design's first "nothing limits how long you stay"). So that nobody can sit a sector out in the bay, and as a
  fail-safe: counted in sim time from the moment you are on the deck (it stops while the game is paused and runs while
  you refit in the Loadout), then the bay launches you as Launch does. Your allies are fighting without you, enemies are
  not being killed, and in a fleet battle your capital is taking damage you are not there to stop; the strip aboard
  shows it.
- **Enemies while you are aboard (my call).** You count as unseen, as when cloaked: the boss and the roles that only
  ever go for you hunt where they last saw you, the bay's mouth, and are driven off by the capital's turrets; the roles
  that take a quarry go on fighting your allies. Nothing new is taught to any role.
- A sector cannot be cleared while you are aboard: its last enemy waits on your kills as today, and the capital's
  turrets and launched allies never finish a boss (the capital ships design's rule). The one exception is a fleet
  battle, which can be won while you are aboard (the fleet battles design).

## Goals

- Landing is a real decision, most of all in a fleet battle.
- Getting in and out is quick and feels good: seconds, not a cutscene.
- Nothing aboard is a menu you have seen nowhere else: it is the dock and the loadout screens you know.

## Non-goals

- Landing on planets, stations or rival capitals. Buying or upgrading items aboard (the shop stays between runs).
  Landing for a Bloom pilot before the Hive-ark exists (it follows the Hive-ark, as its own small PR).

## Anti-goals

- A safe room that makes a fight trivial: free, unlimited full heals.
- A landing that takes the stick away for long, or that kills you on a clumsy approach without warning.
- Enemies camping the bay.

## Constraints

- After capital ships PR 4 (your side's capital in front-line sectors). Deterministic. House rules as the sides design.

## Suggested PR order

1. Landing and launching, with repair and rearm and the cost.
2. Loadout and ship changes aboard, and mastery by sector.

Semver: minor each.

## Left to the builder

- Prices and ratios, the approach speed limit, glide and launch timings, the protection window, the strip's layout.
- How the warp shop's payment rule is shared rather than copied.

## Built

### PR 1: landing and launching, with repair and rearm and the cost

Capital ships PR 4 (your side's capital in front-line sectors) is not built yet, so this PR lands on the debug key's
carrier. A capital carries a `side` (an id of `sides.js`), the one fleet battles PR 2 gave it, set by
`sim.warpCapital(position, quaternion, design, { side, hull })`'s caller (the plan's own when none is given); the debug
key, Shift+H, passes the flown ship's side, and Shift+X's fleet exchange flies a carrier of each side, so you can land
on yours. You land on any capital whose `side` is yours, so when front-line capitals arrive carrying a side, landing
works on them with no further change. A rival's bays are only openings in its hull. The bays' sizes and places are read
from the capital's plan, never fixed in the code or the tests, so a resized carrier lands as it is.

- **The module.** `src/sim/landing.js` holds the numbers, the bays' geometry (a mouth crossed inward through its
  opening, the capture cone, the deck pose, the approach the HUD cues) and the prices; `world.js` flies the glide, the
  stay and the launch (`player.landing`, `player.guard`, `sim.landings`, `sim.launch()`, `sim.rearm()`); `main.js` has
  an `aboard` mode with the bay panel (`src/ui/bay.js`).
- **Owner's feedback, built in before merging.** The owner flew into the carrier's bays on the first build and found it
  "super hard to land, my cruise speed is always higher than landing speed" (the limit was 35). So the approach is
  forgiving:
  - **The limit is 100** against the capital: above the fastest full cruise of any of the six ships with its tracks
    maxed (the Compact's Interceptor, 82.8) closing on a capital crawling at 6, and below the slowest boost (the
    Hegemony's Mattock, 140). Any ship at full throttle lands without touching it; only a boost is too fast. A test
    holds both bounds over every ship and side, and lands each at full throttle. *(Mastery perks that add speed are
    not counted; none reaches 100 today.)*
  - **Capture is generous:** a mouth crossed within 70° of straight in, anywhere in its opening, takes the stick (a skim
    across the mouth past that does not). It is taken as the ship's collision sphere reaches the mouth, and over the
    opening's rim by that sphere, so a ship that clips the rim on the way in lands rather than crashing; inside a bay
    of your side's, its edges within two collision radii turn you away unhurt.
  - **The glide does the slowing:** it leaves the mouth at about the speed you came in at and eases out onto the deck,
    `1 − (1 − s)^ease` of the way, the ease (2 to 12) set by your speed and the way to the deck, so it never overshoots
    and stays in the bay. The ship turns to face out on the way (smoothstep).
  - **Too fast is a soft refusal:** "TOO FAST TO LAND" on the HUD as you cross the mouth, no landing, and inside a bay
    of your side's capital its deck, bulkheads and core turn you away without crash damage. A crash anywhere else on the
    hull hurts as before.
  - **The approach cue** names the bay you are heading for (within 250 of its mouth: your velocity against the capital
    carries you into its opening, or, not yet aimed into it, is within 35° of the way to its middle) and whether your
    speed is fine: "BAY 3 · SPEED OK · 74 / 100" or "BAY 3 · TOO FAST TO LAND
    · 140 / 100" in the status column, and a dashed bracket on its mouth, red when too fast.
- **Aboard (and through the glide):** you cannot be hit (nor an enemy EMP strip your shield), you count as unseen (the
  enemies' `lastSeen` is the bay's mouth), the stick is the game's (nothing fires, a held lock or charge is let go
  unfired, the side ability's key does nothing), a latched leech is scraped off as the glide starts, and the sim runs on. You sit on the bay's deck facing
  out, carried with the capital; the camera looks out of the bay. The pause key pauses as always and Resume returns to
  the bay.
- *(My call)* **Protection starts at the mouth,** not on the deck: the glide is the game's flying, and the anti-goals
  rule out a landing that kills you on the way in.
- **Launching:** the Launch button or the panel's close (×). Flung out from the deck along the bay's opening at 110
  against the capital, full throttle, nose out, untouchable for 2 s (`LAUNCH_GUARD`).
- *(My call)* **A capital breaking up throws you out.** Once a fleet fight finishes its core (`finishedBy`), it takes no
  one in, and whoever is gliding in or aboard is flung out as by a launch (from where they are, mid-glide), protected
  the same, with "CAPITAL BREAKING UP · LAUNCHED". The spec is silent; staying aboard a ship that splits apart is no
  choice, and the anti-goals rule out a landing that kills you.
- **The bay panel** is the dock's look in a compact panel to one side, so the view out of the bay shows: the strip (the
  enemies left, a host's parts counted with it, and your allies out: the wing and a distress call's freighter), Repair,
  Rearm, the credits and Launch. *(My call)* It is not the full dock: PR 1 has only these jobs; PR 2 adds the loadout
  and ship change, and can open the dock's Loadout tab from it. The HUD's gauges, status lines and centre messages (a
  boss inbound, the gate open) stay visible behind it; the aim overlay does not. The strip is read out (`aria-live`) as
  it changes, and written only then. *(My call)* In a fleet exchange the capitals' hull bars are the HUD's (its status
  column, from fleet battles PR 2), visible behind the panel, rather than repeated in the strip.
- **Repair:** one button showing the price to full ("Repair · 143 cr to full"); pressed, it mends to full, or as far as
  the wallet goes in whole points ("· 40 cr mends 8"), refused only with nothing to mend or not one point affordable.
  A hull point costs the warp shop's repair kit price over the hull a kit restores on the flown ship (190 over 40% of
  its hull), times the landing factor.
- **Rearm:** every secondary full, every module's cooldown over (one still running ended, ready again), *(my call)*
  the side ability (sides PR #155) readied as a module is, the boost full, for 60 times the landing factor; each
  kind carried is restocked up to the ship's carry from the stock less what the run has taken, free, the restock added
  to `took`, so the stock settles once at the bank. *(My call)* Kinds not carried are not added (choosing kinds is the
  loadout's, PR 2). *(My call)* **A rearm the wallet cannot cover takes what the wallet holds**: the spec says nothing
  aboard but the ship change is refused for want of credits, and a flat price cannot be paid in part. Repair is never
  free this way. Rearm is refused, and its button reads "Rearm · fully armed", only with nothing to refill and nothing
  to restock. The run pays; `sim.rearm(consumables)` refills and carries the restock, keeping the selection on a kind
  with one left.
- **The cost scales:** `landingFactor(sector, n) = (1 + 0.08 × (sector − 1)) × (1 + 0.5 × (n − 1))` for the n-th landing
  of a sector (`sim.landings`, so it resets each sector): sector 12 costs 1.88× sector 1; the second landing 1.5×, the
  third 2×. Both repair and rearm scale; the warp shop does not.
- **Payment, shared:** `warpshop.js` exports its rule as `spendable(run, sim, progress)` (the wallet, never below
  nothing), `affords(run, sim, progress, price)` and `pay(run, price)`; the warp shop's refusals and purchases and
  landing's repair, its part-repair and rearm all go through them. Nothing aboard touches saved
  progress: it changes the run, banked at its end as today.
- **No clear while aboard:** if the boss falls while you are aboard (a wingman's kill), the clear and the gate wait for
  your launch, and pay then. You cannot warp while aboard.
- **What is not built yet, and why it matters here.** The capital's turrets (capital ships PR 2) are not built, so
  nothing drives enemies off the bay's mouth: the roles that hunt only you gather where they last saw you, at the
  mouth, and you launch into them under the launch's protection. A planet sector's legs are separate sims, so a landing
  count would reset between its space and orbit legs; no capital appears in a planet sector today.
- **Checked in a browser** (the bench build on a port of its own): Shift+H, a slow approach into a bay, the glide
  inside the bay with "LANDING", the bay panel over the view out of the bay with the strip and prices, and the HUD's bay
  line after launching. That check was of the first build (limit 35); the forgiving approach is covered by the sim
  tests only. Frame rate was not measured.

### PR 2: loadout and ship changes aboard, and mastery by sector

- **The run carries its own ship and loadouts (the root).** Until now the run's ship was the hangar's selected one
  (`progress.ship`) and its loadout the saved one, read afresh at every sector build; `run.ship` only named the launch
  ship for mastery. Now `createRun(seed, consumables, ship, side, loadouts)` takes its own copy of every owned ship's
  saved loadout (`run.loadouts`), `run.ship` is the ship flown now, and `main.js` builds each sector from
  `run.loadouts[run.ship]` and `shipStats(progress, run.ship)`. Nothing mid-run reads the saved loadouts or
  `progress.ship`; what read the flown ship's carry from the progress (the warp shop, debug fill) reads `sim.ship`.
  Saved loadouts and the hangar's selected ship change only between runs.
- *(My call)* **The pause screen's Loadout edits the run's loadout too**, never the saved one: one rule mid-run. Its
  changes still wait for the next sector, as before; its note now says they are for this run only. This changes what
  it did before (a pause-screen pick used to be saved for later runs as well). *(My call)* A pick made in flight is
  fitted on landing too (`landing.js pendingRefit`, a refit as any other), so aboard the dock always shows what is
  fitted; paused while landed, the pause screen's Loadout is the aboard one, each pick a refit at once.
- **The sim's ship can change in place.** `createSim`'s ship is reassigned aboard, so every rule of the flown ship
  reads the new one; `sim.refit(loadout, consumables)` and `sim.changeShip(ship, loadout, consumables)` (aboard only)
  re-arm the player in place, renew its flight numbers and look, and emit `refit` with the player's id: the view
  rebuilds the player's mesh in place, keeping its entry first among the ships so its jets still draw first (a
  despawn and spawn would have moved it last).
- **Loadout aboard:** the bay panel's "Loadout · refit for free" opens the dock's Loadout tab (the same model and UI,
  `aboard` mode) over the view, the fight running on; every pick is a refit at once, free, of anything you own as the
  between-runs screen allows for your side, the consumable kinds included. "Back to the bay" returns to the bay panel;
  Esc pauses, as it does everywhere aboard (§1). *(My calls)* An item left in its slot (the same item at the same
  level) is kept as it is, all its state with it (charges, a module's run and cooldown, the ability's clamp or strike
  in flight, a Shade window); one newly fitted arrives spent (a secondary empty, a module or the ability cooling down
  from the start), so a refit is never a free Rearm; a module or the ability taken out while running ends. The hull is
  untouched, the shield and the boost no fuller than they were; the secondary selected and the consumable kind picked
  stay selected while they are fitted. A consumable kind taken out goes
  back to the stock (off `took`), one put in comes aboard empty for Rearm to restock (Rearm's restock is free); a kind
  only picked up mid-run, not in the loadout, is returned the same way when the kinds are changed.
- **Ship aboard:** a card per other owned ship, "Change to the Gunship · 412 cr", once per landing
  (`player.landing.swapped`). *(My call)* **Price:** the full repair of the ship you leave at this landing's rates
  (`repairQuote().toFull`) plus `SWAP_FEE` = 150 times the landing factor, refused short of the whole price. The new
  ship launches fully armed (charges, modules, ability, boost) at full shield and full hull in the run's own loadout of
  it (its saved one unless refitted earlier in the run); its carry is rebuilt for its kinds as at launch (what the
  ship you leave carried goes back to the stock, each kind is taken from the stock less what the run took, up to its
  carry). The ship you leave stays aboard (`sim.leftAboard`, the sector's): change back to it later in the same sector
  and its hull is as you left it (the spec's words: its price paid its repair's worth, but it is not mended); in a
  later sector it comes at full hull. The run's `ship` changes, the hangar's selected ship does not.
- **Mastery by sector:** `run.mastery` holds what the sectors behind credited, per ship. At each sector's end
  (`advanceRun`) and at `endRun`, what the run has earned and not yet credited goes to `run.ship`, the ship flying as
  the sector ended. Standing is the run's total, as before. The summary's `mastery` is a
  list, a line per ship that gained, in the order they gained; a saved summary with the old single line reads back as
  a list of one.
- **Left alone:** a Rearm with an empty wallet is still free (the owner's open question from PR 1).
- **Checked in a browser** (the bench build on a port of its own): landed on Shift+H's carrier, refitted the module
  slot (out and back in: the cloak came back cooling down), changed to a bought Gunship (its mesh swapped, full hull,
  150 cr, the card then "changed on this landing"), launched, the pause screen's Loadout showing the Gunship, N to the
  next sector still in the Gunship, End run with the hangar's selected ship still the Wayfarer. The aboard kind change
  and the summary's per-ship lines are covered by the tests only. Frame rate was not measured.

### The bay clock (bay-timer)

The owner's decision of 2026-12-08: "make it so its timed when sitting in the bay (also acts as a fail safe), so the user
cant sit a sector out", "Timer, lets say 30s". This reverses §4's first "nothing limits how long you stay".

- **`BAY_TIME = 30`** in `landing.js`, beside GLIDE_TIME and LAUNCH_GUARD. A landing object carries `aboardT`, the sim
  seconds spent in phase `aboard`, advanced in the world's `stepLanding` (so it stops with the sim's step while paused and
  runs while the dock's aboard Loadout is open); the glide does not count, and each landing starts at 0. At a minute (30 s until 2026-12-21) the
  sim emits `bayClear` and calls `flingOut(false)`: **the same path as Launch** (the fling, LAUNCH_GUARD, the `launch`
  event with `forced: false`). Ruling: not the "capital fell" throw-out (`forced: true`), which is for a capital that
  can no longer hold you and says so in its message; this is an ordinary launch the bay does for you.
- **`bayModel` carries `timeLeft`** (seconds, from `bayLeft(sim)`), shown by the bay panel (`.bay-clock`) and by the
  dock aboard (`dock.setClock`, set by main.js each frame), both worded by `clockText` in `dockmodel.js`.
- **main.js** handles `bayClear` as it handles the capital's fall minus the message: the bay panel or the dock over it
  closes, flight resumes, `THE BAY CLEARED YOU OUT · LAUNCHED` shows. A refit made aboard is already fitted in the sim
  and stays.
- **The fleet battle's opening** (`OPENING_BAY`) is unchanged: the clock does not run while `sim.opening` is set, the
  opening's own launch at `OPENING_BAY` ends the landing, and no bay panel opens for it.
- **Re-landing is no way round it, with no new rule.** A landing is free, but the launch flings you out at FLING_SPEED
  (110), above LAND_SPEED (100), so you must turn and slow to land again, and every landing in a sector raises the
  repair, rearm and ship-change prices by VISIT_STEP (half the base price more per extra landing, `landingFactor`); a sector cannot
  clear while you are aboard. Each landing does get its own minute, so the clock bounds one stay, not the time spent
  hopping in and out.
- **Not built:** the clock is not shown on the pause screen's Loadout (it is frozen there); the pause screen's dock
  opened while landed shows no clock.
