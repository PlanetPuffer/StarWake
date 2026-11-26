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
- **Flying in:** cross a bay's mouth flying inward, under a speed limit the HUD shows as you approach (too fast and you
  bounce off the deck as off any hull). From the mouth the game takes the stick: a short guided glide to the deck (about
  two seconds), and you are aboard.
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

- Nothing limits how long you stay, and nothing needs to: your allies are fighting without you, enemies are not being
  killed, and in a fleet battle your capital is taking damage you are not there to stop. The strip aboard shows it.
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
