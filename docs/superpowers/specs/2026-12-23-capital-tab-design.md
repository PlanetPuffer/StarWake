# The capital ship tab

Designed 2026-12-23, **approved the same day** (the answers are at the end). Builds on `2026-11-26-fleet-battles-design.md`, `2026-12-21-fleet-war-design.md` (§9, repairs inside
a battle) and `2026-12-21-hangar-command-design.md`. Mockup: `docs/mockups/capital-tab/capital-tab.html`, layouts A and B.
Marks: *(Owner)* said by the owner; *(Proposal)* awaits approval; *(Ruling)* a detail settled here; "measured" means
fleet battles flown for this spec, 48 a figure unless said (24 a side, sector 8, `tests/tools/fleetwar.mjs`).

*(Owner)* "At the end of each run, we have a tab for the capital ship, to fix it, improve it, etc? It will be an
expensive bit." Your capital is your side's: the Meridian (Compact), the Bastion (Hegemony), the Hive-ark (Bloom).

# Added by the owner (2026-12-24)

- A third step for each part, 10,000 each; a fully improved ship may win at most 5 battles in 100 more than the same ship
  as built. Two paid orders in a fleet battle, not three (being built). (owner, 2026-12-24) The 5 no longer holds. The owner, 2026-12-25: "Leave the upgrades as strong as they are."
- Approved and being built: repair drones, launch rails, flares against missiles and a small salvage tug. Not picked:
  stores, long-range radar, own colours. (owner, 2026-12-24)
- Each side gets upgrades of its own. Compact: **Shelter** (your shield recharges faster near the ship) and **Pull-back**
  (once a battle, about to be shot down, you are pulled into its bay). (owner, 2026-12-24)
- Hegemony: **Bolt-on armour** (visible plates on your ship as you leave the bay, which take the first hits) and
  **Foundry** (one free item each landing). Bloom: **Veil** (near it enemy missiles cannot lock on you), and
  **Old codes** (once a battle the dead ships' radios give a false order, and the enemy's next group comes late). Passed on:
  a grapple, feelers, feeding, old guns. (owner, 2026-12-24)

# The owner's three questions

## Between battles: does damage stay?
**Yes** *(Proposal)*. What the enemy broke is still broken in your next battle, in this run or a later one. Each run you fly
gives your crews time to mend one part of the ship for free. If you will not wait, you pay in the tab and it is whole at once. The ship
is never lost for good, and you never lose what you improved.

Battles are rare: about one sector in ten, from sector 7. A run to sector 10 meets 0.44 of them, so most damage is carried
from run to run, not from battle to battle.

## How is it balanced?
1. **A floor.** However badly it was hurt, your capital enters a battle with every part at **three quarters** of its hull and
   a full bar. That is as bad as it gets, so losing never leads to losing more. At half, an average pilot fell from 52% of
   battles won to 35%, under the 42% you set; at three quarters, 50%.
2. **The rival's capital comes back at full strength, with its scars.** It shows the burns of what you broke in this war, but
   its crews have made it fight again. Keeping its damage as you keep yours sounded fair and was not: an average pilot then
   won 83% of battles, against 52% today, far over your 62% (§6). Hurt, your ship costs you little; hurt, theirs hands you the fight.
3. **Improvements change what you can do**: quicker crews, cheaper work, things the ship puts out to defend itself. Those touch a
   battle's strength, and are held to your limit ("Decided", 7).
4. **Your limits do not move** (§6 has every figure).

## What if you switch sides?
- **Each side's capital is its own**, with its own damage and improvements. The one you leave waits exactly as you left it.
  Its crews mend nothing while you fly for someone else.
- **You will meet your old ship.** In the other navy, the capital you fight is the one you improved: it shows what you
  bought, and its crew know you. One plain line on the radio as it arrives, such as "That pilot flew from our deck."
- **Everything you bought for it is used against you** (the owner, 28 December 2026: "I want to have it so everything we paid IS used against
  us."). This replaces "It fights at ordinary strength". It is whole, whatever was broken as you left it, so nobody can leave it broken and
  then attack it; and nothing you do to it comes back to yours. What each upgrade does against you: "PR 9" below.
- **The Bloom** is not in the war. The Hive-ark heals on its own; the navies' two ships wait, unchanged.
- **The side screen says so before you switch**: "Your Meridian waits as you left it, two parts broken. You will meet it in
  battle, with everything you bought."

# The design

## 1. Today
- Your capital is new in every sector, and nothing of its damage is kept (`world.js` `openBattle`, `standYourCapital`).
- **In a fleet battle** its parts can be broken and its bar falls. If it is lost you may fly on through a warp hole.
- **In a squadron sector** (`yourcapital.js`: 85% of defences, 60% of attacks) you can land and send ships; its guns cover
  you. It has no parts there and cannot be hurt.
- **A Bloom pilot** has the Hive-ark in 85% of home defences and never fights a fleet battle.

## 2. Approaches

| | What | Why, or why not |
|---|---|---|
| **1. Damage that stays, and improvements** *(Proposal)* | This spec | Both halves of what the owner asked: to fix and to improve |
| 2. Improvements only | No damage | Simpler, but the tab is dead once all is bought, and nothing at a run's end sends you to it |
| 3. A ship you must keep alive all war | Lost, it is gone until the next front | The most tension, but a pilot who loses is punished twice: the war's line falls and the next battle is harder |

## 3. Four parts, whole or broken *(Proposal)*
One list serves both fixing and improving, so there is one thing to learn. Each part is a place on the ship you can click.

| Part | On the Meridian and the Bastion | A battle breaks it when | Broken, until fixed |
|---|---|---|---|
| **Bays** | Its hangar bays | half or more are down at the end | One order fewer a sector: one in a battle (two until 2026-12-24), one elsewhere |
| **Defences** | Shields, guns, coolant, fire control | the same | In battles only: they start at three quarters |
| **Engines** | Its engines | the same | It joins you less: 60% of defences, 30% of attacks |
| **Decks** | The bridge and the workshops | the hull bar ends under a quarter | Repair and rearm aboard cost half as much again |

- **In your next battle** a broken part's own guns, bays or engines start at three quarters of their hull. The bar always
  starts full. Decks have nothing of their own to shoot at.
- **An improvement sleeps** while its part is broken. It is never lost.
- **What a battle leaves**, measured with the average pilot: a battle won breaks 2.5 of the four (defences nearly always,
  bays in 7 of 10, engines in 3); a battle lost breaks all four.
- **Outside battles** *(Proposal)*: if your run ends in an uncleared sector where your capital stands, one part of it
  breaks (drawn from the run's seed). Without this a pilot who stops at sector 6 would never see damage; so would every
  Bloom pilot. It happens in about one run in seven.
- **Crews mend one part a run**, free, in the order Bays, Defences, Engines, Decks *(Ruling)*: one that was already broken as
  the run began, and was not hit again in it. So new damage is always seen, and waits for your next run. The run must have
  cleared two sectors, so that quick starts fix nothing. The tab names the next one.
- **A broken part is fixed before it is improved.**

## 4. Improvements: two for each part, for good *(Proposal)*

| Part | First, 5,000 | Second, 10,000 | Seen on the ship |
|---|---|---|---|
| **Bays** | Ships taken aboard are ready in 4 seconds, not 9 | A further order costs no more than the first, and a battle takes a third (a fourth until 2026-12-24) | Lit landing decks under each bay; a crane wall at each |
| **Defences** | **Shield plates**: two armoured plates stand out toward the enemy's capital and stop its fire until they break | **Gun platforms**: two small platforms stand by it and fire on enemies that come near | What it puts out, round it |
| **Engines** | Its guns, shields, bays and engines have a twentieth more hit points | **Decoys**: thrown as bombers close in, they draw them off, twice a battle | Armour over its bays and engines; four launchers on its back |
| **Decks** | Pilots shot down where it flies always live, and miss one run at most | Repair and rearm aboard cost half | A lit ward along the hull; two gantries on its back |

- **Changed by the owner, 2026-12-24**: "For the capital ship upgrades, can we not have it so it comes more frequently as an
  upgrade? But rather other things such as its defenses(more hit points etc)." The defences and the engines above are the changed
  ones. Before, the first of the defences was a free repair a battle, and the engines had it join 80% of attacks and then every
  squadron sector.
- **They help a little**: at most 5 points more battles won ("Decided", 7; "Built", PR 3). **Changed by the owner on 2026-12-25**: "Leave the upgrades as strong as they are." ("Built", PR 5).
- **Quick crews** are what `Hurry` sells today for 100 a landing. **The ward** does what the rescue shuttle does for 300: the
  pilot always lives and misses one run, not up to three.
- **How often it is there**, in a run to sector 10: 0.70 squadron sectors with broken engines, 1.13 today. No improvement
  changes it.
- **The second of each opens once you have won a war for that side** *(Proposal)*. A war takes about nine runs. Each side
  counts its own.
- Dropped: **guns that shoot down missiles after you** (less damage taken, where a fully gunned Compact pilot already
  stands at 0.912 of a 0.9 floor); and, measured, **calling the capital into any sector** (0.876 of the same 0.9 for the Compact), and a **ward that halves every
  pilot's recovery** (a weak pilot then loses 7 of 30 wars, not 17; the test asks for more than half).

## 5. Prices

| | Credits | In runs |
|---|---|---|
| Fix one part | 800 | a tenth of an ordinary run |
| Fix all four | 3,200 | 0.4 |
| One part improved twice | 15,000 | 1.8 ordinary, 0.7 long |
| **All eight improvements** | **60,000** | **7.4 ordinary, 2.8 long** |
| Both navies' ships | 120,000 | 15 ordinary, 5.6 long |

- An ordinary run (six sectors, combo 1.5) banks 8,139; a long one (ten sectors, combo 2) 21,514 (`tests/economykit.js`).
  A pilot who has bought everything else flies long ones. The dearest single buys today are ships, 2,200 to 3,000.
- **Always fixing everything costs about 1,200 a run** for a pilot who reaches sector 10 and wins half their battles: 6% of
  what it banks. One who stops at sector 6 pays about 100.
- **Never paying** leaves 2.6 parts broken at launch, on average, for the pilot who reaches sector 10, and 3.4 for one who
  reaches sector 12 and loses every battle. It never gets worse than the floor (50% of battles won, not 52%), so nobody is
  stuck. (A sum over 100,000 runs, from the battles met and what they break.)

## 6. Beside repairs inside a battle (fleet war §9)

| | In the battle | In the tab |
|---|---|---|
| Price at sector 8 | 780 to 1,090, then ×1.5 and ×2 | 800 a part, always |
| What you get | One set of guns, a bay or an engine, at half its hull, in this fight | The whole part of the ship, whole, from the next run |
| Why pay | To win now | To start the next one well |

- **The battle costs about the same or more, for less**: one thing, at half its hull. It buys the fight. The tab buys the
  whole part, and has to wait for the run's end.
- **A repair in a battle can save the tab's price**: if what you repaired still stands at the end, it counts as standing.
- **What that build changes** *(Proposal; the defences no longer use it, see "Decided", 7)*: nothing it sells. (1) The hull a repaired part comes back with, and the price of
  the first repair, are read from the battle's options instead of being written in, so this tab can set them. (2) It aims to
  keep its "everything bought, nobody flying" result at **0.20**, not 0.25, and reports the figure: what is left is all that
  Defences' second improvement may use. Your limit stays 0.25.

### The limits, measured

| What | Limit | Today | Floor (all broken) | At best |
|---|---|---|---|---|
| Nobody flying, Compact and Hegemony, mean margin | 0.1 | +0.033, −0.013 | +0.015, −0.048 | the same as today |
| Nobody flying, longest and shortest | 6 to 9 min | 6.4 to 7.3 | 6.45 to 7.16 | |
| **Everything bought, nobody flying** | 0.25, 5.5 min | +0.122, +0.085 | | four orders: +0.127, +0.085; 6.4 min |
| Average pilot wins | 42 to 62% | 52% | 50% | |
| Weak pilot wins | 20 to 40% | 35% | 23% | |
| Strong pilot wins | 60 to 80% | 100% | 100% | |

- The strong pilot is over the limit today, before any of this. It is not this spec's to fix, and nothing here adds to it.
- **Room left** under 0.25 (for the improvements first planned; what is built is measured in "Built, PR 3"): 0.12. A pair of emitters and a patch were worth 0.08 in the fleet war's own measure, which would
  make 0.20 to 0.21. That leaves 0.04 for a part that comes back whole: tight, and **not measured**, as repairs are not
  built. If it does not fit, it comes back at three quarters.
- **The fourth order adds almost nothing** (+0.005): the wing is full at four. It fills the places of ships you lose.
- **A squadron sector** holds its limits with your capital and without it, and for every order it sells
  (`tests/squadbands.js`), so being there more or less often, or selling one order fewer, moves none of them.
- **Its cover guns never go dark.** With half of them out, a Hegemony pilot takes 1.51 times the damage at sector 12, over
  the 1.5 allowed.

**Could the rival keep its damage?** Average pilot, 72 battles a figure (48 for the first), the rival's parts hurt:

| All, at three quarters | All, at nine tenths | Its defences | Its bays | Its engines | None (today) |
|---|---|---|---|---|---|
| 83% | 69% | 81% | 63% | 61% | 56% (52% in the first 48) |

- Your fire goes where it opens the ship, so weak defences fall early. Its bays or its engines alone sit on
  the 62% line itself. So *(Proposal)* none does: the scars are a look alone, kept for the war and gone with the next front.

## 7. Every other case *(Ruling)*
- **You leave a battle you are losing** (your capital's hull bar further down than the rival's, each as a share of its
  own) before it is decided: it is a battle lost, for the ship, the war and the record *(Owner, 2026-12-24)*.
- **You leave one that is even or going your way, or die in any**: the ship fights on without you. Defences and Decks are
  broken, which is what a battle with nobody flying leaves, and whatever else is down.
- **Your capital is lost**: all four are broken. For the rest of that run it is towed home: no card brings it, and no
  second battle is offered.
- **You win**: read as the rival falls. What crews were still working on counts as broken.
- **No side chosen**: the tab says "Choose a side to have a capital ship", with the way to do it.
- **An old save**: no record means whole, with nothing improved. It plays exactly as today.
- **Reset progress** makes every ship whole and takes its improvements, as it does everything bought. Wars won stay.
- **During a run**: the tab is closed, like the Shop. In the bay, an order that is refused says `Bays broken`.
- **The Hive-ark** has three parts and **five improvements, 35,000**. It is broken only by a run that ends beside it.
  Its buttons are `Heal 800` and `Grow 5,000` (Regrow is already an order in its maw). Each shows on it too: more sacs, more
  bladders, lights along its back, feelers round its mouth.

| Part | Broken | First, 5,000 | Second, 10,000 (a Captain of the Bloom) |
|---|---|---|---|
| **Sacs** | No Regrow in the maw | Creatures taken in are ready in 4 seconds, not 9 | Regrow is free |
| **Bladders** | 60% of home defences, not 85% | It joins every home defence in space | |
| **Gut** | Repair and rearm cost half as much again | A fallen creature is back a sector sooner | Repair and rearm cost half |

- The story being written on `starwake-story` does not depend on this tab; its crews may use the same radio lines.

## 8. The page
- **A new tab, Capital**, after Loadout. The ship fills it, turned as in the mockup, drawn by the game's own model.
- **A (picked)**: the four parts are named round the ship, each with a line to its place. One line below says what the
  chosen part does, with one button and its price. On a phone the names go under the ship, which stays large.
- **B**: the ship on the left, the parts in a list on the right. A larger ship on a desktop, a small one on a phone.
- A broken part is dark and burning where it is, with a red mark. Two short bars show how far a part is improved.
- **Buttons**: one for the chosen part, `Fix 800` or `Improve 5,000`; and `Fix all 1,600` only when two or more are broken.
- **The run's end**: one line under the numbers, "Meridian: bays and defences broken", which opens the tab. Nothing when it
  is whole. Continue still opens the Shop.

## 9. Under the hood
- `src/sim/capitalstate.js` (new, pure): the parts, `brokenBy(cap)`, `mend`, `fix`, `improve`, prices, and
  `capitalPerks(state)`, the one place that turns a state into numbers: orders, odds, prices, repair time, part hulls.
- `progress.capitals = { [side]: { broken: [ids], levels: { [id]: 0..3 } } }`, merged field by field (`progress.js`
  `mergeProgress`, `platform/savemerge.js`). `warsWon` by side is counted when a campaign ends (`run.js` `endRun`); an old save starts it
  from the wars its history still holds (the last five).
- The rival's scars are `campaign.scars = { side, broken }`, for the look alone; they are dropped if you switch sides.
- **During a run** the run holds the ship's state. `advanceRun` and `endRun` read what a sector broke, so the next sector
  already feels it. Improvements are fixed at launch, as a rank's perks are. The sim gets numbers, never the save.
- What the ship shows (levels) is drawn in `src/render/` from extra pieces merged into the hull's mesh, with no solids and no
  draw calls added; what its defences and engines put out is drawn apart (`render/capitalguards.js`), solid, two or three draws each. The rival's ship takes the same list when it is one you improved.

## 10. Build plan

| PR | What the player gets | Tier | Files | Tests | Rough size |
|---|---|---|---|---|---|
| **1. Damage and the tab** | Damage stays; fix it in the tab; the run's end says so | full | new `capitalstate.js` and `ui/capital.js`; `progress.js`, `savemerge.js`, `run.js`, `yourcapital.js`, `bayorders.js`, `landing.js`, **`world.js`** (part hulls, orders, the state at the end), `dock.js`, `dockmodel.js`, `summarymodel.js` | the state; a save from before; `battlemodel` at the floor; the dock's layout tests | 1,300 lines |
| **2. Improvements** | Bays, Engines, Decks, both levels, and their looks | full | new `render/capitallook.js`; `capitalstate.js`, `yourcapital.js`, `bayorders.js`, `landing.js`, `rescue.js`, `run.js` and `progress.js` (wars won), `ui/capital.js`, **`world.js`** (little) | each effect; `warpace`; `battlemodel` with four orders; draw calls | 900 |
| **3. Defences and engines** | Both improvements of each, as changed in §4, and their looks | full | new `capitalguard.js`, `gen/shipkit/guards.js`, `render/capitalguards.js`; `capitalstate.js`, `broadside.js`, `render/capitallook.js`, **`world.js`** (little) | each effect; the battle's limits; the sector bands | 900 |
| **4. The other side and the Bloom** | Your old ship met in battle, its crew's lines; the rival's scars; the Hive-ark | full | `hangar.js` (the side screen), `voices/lines.js`, `campaign.js` (scars), `yourcapital.js`, `brood.js`, `bayorders.js`, `landing.js`, `render/capitallook.js` | a switch there and back; no exploit; the Bloom's bands | 600 |
| **5. A third improvement each** | Launch rails, flares, repair drones, the salvage tug | full | new `gen/shipkit/crew.js` and the rules' own files; `capitalstate.js`, `capitalguard.js`, `landing.js`, `render/capitallook.js`, `render/capitalguards.js`, **`world.js`** (little) | each effect; the battle's limits; the sector bands; pay | 900 |

- PR 3 needs the battle repairs (fleet war build 5) merged.
- `src/sim/world.js` is edited by one build at a time: 1 and 2 wait for `ark-regrow` and for fleet war builds 5 and 6.

## 11. Not checked
- Anything in play: there is no game code. The mockup's ships are drawn from the plan's numbers by its own small renderer.
- A repaired part that comes back whole, and the ward's effect on a war where you fly a full squadron.
- Whether 800 feels fair. It is set from what runs bank, not from play.

# Decided by the owner (2026-12-23)
1. **Layout A.**
2. **60,000 for all eight improvements.**
3. **The second improvements open after a war won** for that side (a Captain, for the Bloom).
4. **A run that ends beside your ship breaks a part of it.**
5. ~~Your old ship fights at ordinary strength, showing what you bought.~~ Since 28 December 2026: with everything you bought.

**2026-12-24, on what the defences and engines do:**
6. **No improvement makes the ship come more often**: "For the capital ship upgrades, can we not have it so it comes more
   frequently as an upgrade? But rather other things such as its defenses(more hit points etc)."
7. **Things it puts out, and only a little easier**: "It shouldn't be thaaat much more easier to clear. Just helps with the game a
   bit more is the goal. Can we have more like defense items that it can prop up when we buy/upgrade it?" So, for the same prices:

| Part | First | Second |
|---|---|---|
| Defences | **Shield plates**: two armoured plates float out on the side that faces the enemy's capital and take its shells and torpedoes until they break | **Gun platforms**: two small armed platforms float out beside it and fire on enemy fighters and bombers that come close |
| Engines | The whole ship has a tenth more hit points | **Decoys**: as bombers or torpedoes come at it, it throws out decoys that draw them off, a few times a battle |

   Built, it is a twentieth, on its guns, shields, bays and engines and not on its hull bar: on the bar it broke the rule below (see Built, PR 3).
   They work by themselves, can be shot, and are whole again at the next battle. A fully improved ship may raise an average or a
   weak pilot's share of battles won by at most 5 points over the same ship as built, in either navy.
   **Changed by the owner on 2026-12-25**, told what all twelve are worth: "Help more than first agreed.", then "Leave the upgrades as strong as they are." The limit is 12 for the Compact and 16 for the Hegemony (Built, PR 5).

The owner was told that the rival's capital comes back at full strength, showing only its scars, and raised nothing against it.

**2026-12-24, on four more things for the ship:**
8. "I like repair drones. Launch rails sure. Salvage tug sure, but it has to be small - ensure there are actually wrecks for it to
   collect. Can also upgrade so it sends out flares to preemptively detonate missiles." The design is the next section.

# A third improvement for each part (designed 2026-12-24; built, see PR 5)

*(Proposal)* **Each part gets a third improvement, 10,000**, open after a war won as the second is. The whole ship then costs
**100,000**, not 60,000. New parts would each need a way to be broken, a price to fix and a place in what a battle breaks; a third
step needs none of it. The tab is as it was, with three bars to a part. The Hive-ark keeps its own list.

| Part | Third | What the tab says |
|---|---|---|
| Bays | **Launch rails**: two lit rails run out of each mouth | You launch at full speed with a full boost gauge. |
| Defences | **Flares**: thrown ahead of missiles and torpedoes coming at the ship, and set them off early | It throws flares that blow up missiles on their way in, four times a battle. |
| Engines | **Repair drones**: three crawl over the hull to a broken small gun or bay, one a battle, a welding light where they work | Small drones mend one small gun or bay in each battle. |
| Decks | **Salvage tug**: about twice your ship's length, it takes hold of a wreck and brings it to a bay | A small tug brings wrecks home for credits. |

- **Decoys are for bombers, flares for missiles.** Built, decoys draw missiles too; with flares beside them few would land. So decoys
  stop drawing missiles, for everyone, and their line says "bombers" alone. Decoys burn in the navy's colour and fly on; flares are
  small, white and gone at once.
- **Drones** can be shot, and one lost is lost for the battle. What they mend comes back at half its hull, as a paid repair does.
- **Balance**: the limit of 7, above, are for all twelve improvements together, shared with PR 3's. What each gives alone is
  measured in the build.

**Are there wrecks for the tug?** Counted before it was built, its trips worked out (`tests/tools/wreckcount.mjs` now flies the tug itself: PR 5): squadron sectors 4, 8 and 12, both navies, 24 flights a sky, an
average scripted pilot, five minutes at most. "Near" is within 900 of the ship. A trip is one the tug would have had time for.

| Sky | Ships killed | Big ones | Flights with a big wreck near | Trips, big wrecks only | Trips, with fighters' wrecks (fewest) |
|---|---|---|---|---|---|
| Belt | 51 | 8.1 | 100% | 1.9 | 5.3 (3) |
| Corona | 63 | 3.0 | 83% | 1.3 | 6.1 (3) |
| Nebula | 70 | 2.1 | 58% | 0.7 | 7.0 (5) |
| Ringed planet | 62 | 2.7 | 54% | 0.6 | 5.4 (2) |
| Wreck field | 48 | 6.2 | 75% | 1.5 | 5.7 (2) |
| *Fleet battle, belt, 12 flights* | 52 | 16.6 | 100% | 7.8 | 10.8 (7) |

- **Too few as it stands**: only a big ship leaves a wreck, for 20 seconds, and in one flight of four none was near. Keeping them longer
  hardly helps (0.0 to 0.3 trips more): there are too few big ships.
- So, once the tug is bought, **up to three fighters' wrecks near the ship wait for it**, 60 seconds each. Every flight measured then had at
  least two trips. They are drawn, not solid, and nothing else in the game knows of them: three draws at most.
- **It takes nothing from anyone.** No ship a player flies uses wrecks: the Grafter tears guns off hurt enemies, and the Mattock carries
  missiles. The enemy's Reaver and Scavenger and the Bloom's waking do, and the tug leaves any wreck one of them is at. It leaves the
  drifting satellites too, which are yours to shoot.
- **Pay** is set in the build, small beside what the sector pays: about a tenth of it, never over a fifth.

# Upgrades of its own: Shelter and Pull-back (the Compact's; designed and built 2026-12-27)

Only the Meridian can have these ("Added by the owner", above). 10,000 credits each, bought once, for good, in the tab, either first.
They belong to no part of the ship: a broken part puts neither to sleep. The other sides' are entries in the same list
(`src/sim/capitalstate.js` `OWN_UPGRADES`, and their words in `src/ui/capitalmodel.js`): the next section.

**Shelter** *(Ruling)*
- **Near** is within **500** of your capital's hull, anywhere round it. A battle's two capitals start 1,800 apart, so it reaches a
  little over a quarter of the way: the space where you guard your ship, not the space where you attack the other.
- There your shield comes back **twice as fast**: the wait after a hit runs twice as fast, and so does the recharge.
- **It does not add to Steady supply** (a fifth more while a module runs): the better of the two counts. What sets a shield's own
  numbers (its make, Ablative, Quick seals, an ion storm's half) counts as ever, and Shelter doubles that, so twice is the most there is.
- **The shield only.** A ship with none gets nothing. A hull that mends by itself, or a Bloom pilot's flesh, goes on as it did.
- **It needs the ship, not its bays**: it goes with the ship as it falls, is lost or jumps out, and is not there while it is still
  jumping in. Aboard counts as near.
- The first time in a sector it has work to do the comms say so, with the sound of a repair done. Your wing gets none of it.

**Pull-back** *(Ruling)*
- **Once a sector**, which in a fleet battle is once a battle. A hit that would destroy you does not: you are in the bay's mouth a
  moment later, gliding in, with **15%** of your hull and whatever shield the hit left (none, nearly always).
- **Any hit, however big, and whatever dealt it**: a shot, a ram, a crash, a star's heat, a capital's shell.
- **From anywhere in the sector**, to the nearest bay that works. With every bay broken, or the ship fallen, lost, gone, closed to you or
  still jumping in, it does not work and is not spent: you are shot down as without it.
- **It is a landing**: it counts as one for prices, you repair, rearm and launch as after any, and the bay clears you out after a
  minute. What had hold of you lets go, as at any landing.
- **Never two for one hit.** Second wind (the shield refills at a fifth of the hull) answers a hit you live through, Pull-back one you do
  not. The hit that pulls you back sets off no Second wind and calls no squadron mate to your side; both are still there: Second wind for the next hit, a mate once you have repaired, as they come when
  your hull falls under a third.
- The drones that mend your ship from a wreck, and the capital's own, save nobody from a hit. They are as they were.
- **You alone**: a squadron mate is shot down as before (the ward is theirs).
- **No death is counted**, in the run, the war's record or a rival pilot's deeds. The hull damage is real, so a flawless sector is over.
- It shows as your ship's jump flash where you were and at the bay, with the jump's sound, then the landing as always, and one line in the comms.

**In the tab** *(Ruling)*: under the chosen part's line, one row, **Only this ship has these**: each one's name, what it does and when,
and its price, or `Yours`.

# Upgrades of its own: Foundry, Veil and Old codes (the Hegemony's and the Bloom's; designed and built 2026-12-27)

As the Compact's: 10,000 credits each, once, for good, whatever is broken, in the same row of the tab. The Hegemony's Bolt-on armour came after them (PR 8, below): with it the Bastion's row has two.

**Foundry, the Bastion** *(Ruling)*
- **When you are on the deck** the ship hands you **one item**, free. Being flung out before that (the ship falling) gives none; the opening
  of a fleet battle, where you start aboard, is no landing and gives none.
- **Which**: of the kinds you carry that have room, the one with the fewest left (the first in your order of two as short). With all of those
  full and a kind slot free, any other kind, drawn as the game draws every supply drop, on a stream of its own.
- **Full up, nothing**, and the comms say so. It is not put in your stock, as a drop you have no room for is: that would pay for landing.
  What it did not give is there at the next landing.
- **The next takes 90 seconds, and there are three a sector.** Land sooner, or after the third, and the comms say so. Repair and rearm hold
  off landing over and over by costing half as much again each time; a free thing needs a clock, and an end: a free refit can empty what you
  carry into your stock, so without one, waiting by the ship would pay for ever.
- It comes before Rearm, which then takes one fewer from your stock. A change of ship aboard sends it to the stock with the rest you carried.
- In squadron sectors and fleet battles alike. Ship lost, gone or its bays all broken: there is no landing, so no item.

**Veil, the Hive-ark** *(Ruling)*
- **Near** is within **500** of the ark's hull, as Shelter's. The ark lies 450 ahead as a home sector opens, so you start inside it.
- An enemy missile after you there **loses you for good** and flies on straight: one already in the air as you come near, and one just fired,
  before it has turned at all. They still fire, and at where you are: one can hit you if you sit still.
- An elite that carries lock-on missiles **does not begin to lock** on you there, so it warns of none and fires none; a lock under way is lost.
  (An elite missile frigate fires without a lock: its missile loses you as any.)
- **Your brood too**, each creature by where it is itself.
- **Missiles only**, whatever fires them, a boss included. Mines that hunt, shells and beams are as ever. Your own missiles, your
  brood's and the ark's are untouched.
- It needs the ark standing there: none as it falls or jumps out, or while still jumping in. Its maw shut changes nothing.
- The first that loses **you** in a sector is said in the comms, with the sound of a cloak; each one, a creature's too, shows as sparks where the missile was.

**Old codes, the Hive-ark** *(Ruling)*
- **Once a sector, by itself.** A group is a wave's: some ships of one kind that come together. As one is due, a false order goes out and
  it comes **20 seconds** later; all the groups of the wave after it wait behind it. Two groups come 1 to 2 seconds apart without.
- **When**: as a group is due with your hull **under half**, in any wave. If you are never that low, halfway through the **last wave**: half
  of its groups come, and you have 20 seconds with that half. (A last wave of one or two groups has no halves to speak of: then the last one of three or more.)
- **Never on a wave's first group**: nobody is out yet, so you would wait at an empty sky, and an ambush would be none. **Never on the
  sector's last.** Only a wave's groups count, a standing relay's extra one with them, and a rival's flight
  comes late with the group it flies beside; not the boss, nor what comes while the boss is there.
- **Nothing else moves**: a wave with a group still to come is not cleared, so the waves, their count, the pay and the end are as without, and
  nothing is drawn differently.
- **The one kind of battle the ark flies in** is a home sector a navy attacks (squadron, defence), in 85% of them. It is in no fleet battle.
- It needs the ark standing, as Veil does. It is said in the comms, with the ticks of a radio order.

**In the tab** *(Ruling)*: the Hive-ark's row stands under its own three parts (§7; built in PR 9).

# Built

## PR 1, damage and the tab (2026-12-24)
Row 1 of §10, layout A. `src/sim/capitalstate.js` holds the state and its numbers, `src/ui/capitalmodel.js` the tab's words,
`src/render/capitalview.js` its ship (the game's own model, fires and crews); `dock.js` draws it as it does its other tabs.

**Rulings while building**
- **When a battle is read**: as the first hull bar empties, before the finisher. What the finisher blows up is not counted,
  nor what a battle's repairs would have mended after it was decided. Lost, all four break.
- **A gun gone dark still stands.** §3's 2.5 parts a win counted the guns a dead fire control silences as down; here only
  what is destroyed, or still being repaired, is down.
- **A run that ends beside the ship** breaks one of the parts still whole; with none whole nothing happens. A battle has its own
  rule (§7).
- **Lost in a battle**, it comes to no other sector of that run, and no other battle is offered in it.
- **Broken decks** make repair and rearm dearer, and with them the repair in the price of changing ships. A battle's own
  repairs, `Hurry` and the orders cost what they did.
- **The Hive-ark** is shown whole, with one line, "It heals itself: nothing to fix.", until PR 4.
- **A whole part says "Nothing to fix."** No word of improvements anywhere.
- **What crews mend next** reads "Clear two sectors and crews mend the bays.": "after your next run" was untrue of a short one.
- **On the ship**: at most five fires burn at once (as in flight), one to each broken part first. The decks and engines have
  nothing breakable on the side seen, so they burn at a place on the hull. A fix shows its crew at work for 2.5 seconds.
- **The dock's tabs** are five now: narrower under 960 pixels, and in one row clear of the sound button on a phone.

**Measured** (`fleetwar.mjs --hurt`, sector 8, both navies)

| | Whole | All four broken | Limit |
|---|---|---|---|
| Average pilot wins | 61 of 96 (64%) | 47 of 96 (49%) | 42 to 62% |
| Weak pilot wins | 53 of 128 (41%) | 38 of 144 (26%) | 20 to 40% |
| Nobody flying, mean margin (Compact, Hegemony) | not measured again | +0.015, −0.058 | 0.1 |
| Nobody flying, length | not measured again | 6.5 to 7.3 min | 6 to 9 min |

- A whole ship's 64% and 41% are the main branch's own figures, 2 points and 1 over the limits, the first known since the hunting mines and
  the broadside lanes (`2026-12-21-fleet-war-design.md`): route draws, a fleet battle and a squadron sector with a whole ship
  come out the same here as there.
- `tests/battlemodel.test.js` holds a whole ship's battles, eight a pilot, unchanged. No test holds the other column.
- **A battle won breaks 2.3 of the four** (defences 95 in 100, bays 61, decks 49, engines 25); one lost breaks all four.
- **How often** (1,500 runs a figure, cards picked at random, just over half the battles won): a run ends beside the ship in
  one of 7 to 10. A run to sector 6 brings new damage in 1 of 8, to sector 10 in about half. Always fixing everything costs
  about 100 credits a run at sector 6, 1,100 at sector 10 and 1,400 at sector 12. Never paying leaves 2.3 parts broken at
  launch at sector 10, 2.7 at 12.

**Not checked**: whether 800 feels fair, and the fires and the crew's work in motion, by a person; what the tab costs the graphics
card (it is drawn as the Encounters tab's ships are); a real screen reader.

## PR 2, improvements (2026-12-24)
Row 2 of §10: the bays, engines and decks, both levels of each. 45,000 credits' worth; the defences' 15,000 are PR 3.
`src/sim/capitalstate.js` holds the levels, their prices and what they do (`capitalPerks`), `progress.js` the wars won for each
side, `src/render/capitallook.js` what shows.

**Rulings while building**
- **The defences** offer nothing yet: whole, they say "Nothing to fix." and carry no bars.
- **Bought between runs only**, and a run keeps the ship it launched with, so an improvement is bought in the tab and flown next run.
- **Quick crews** are `Hurry`, always on: ready in 4 seconds in a battle too, your wing's ships and your fleet's, and `Hurry` is
  not sold (the bay panel says "Fast crews: repairs take 4 s, not 9").
- **The extra order** (a third; a fourth until 2026-12-24, see the cruisers design) is a battle's. A squadron sector sells two at most, as today (an elite or a named pilot, and the
  fighters), now at the same price as one.
- **The flat price goes under another design's check.** The bombers and two orders more are to cost at least half of what the battle
  pays (hangar command design, §4.3). With the bays improved twice, and only at the highest rank's 20% off, they are 0.53 of it at sector 10, just
  under half at 11 and 0.41 at 16. All four stay above half. Built as §4 has it; the check still holds a ship as built.
  *(Since 2026-12-24 a battle takes two orders, three with the bays improved twice, so these sums are of orders no battle takes: see the
  cruisers design, "Two orders a battle".)*
- **"Every squadron sector"** (gone since PR 3) is every one it can come to: a duel and a planet's have no capital, as before, and after it is lost
  in a battle it comes to none of that run's.
- **The ward** has a squadron mate however their ship went (burned, broken up, or aboard a bay that was destroyed) as long as
  the capital still takes ships in. `GOT OUT` in the comms, no pod, no shuttle to pay for, one run missed. One the Bloom takes for good
  is not shot down, and is lost as before; in a battle your ship is losing, the ward goes with its hull bar. A mate it has home costs no trust, though they had called and you did not come.
- **Repair and rearm at half** is before your rank's share off them, and the repair in the price of changing ships is halved with it.
- **Wars won** are counted from now on. An older save starts from the wars in its history, which holds the last five of either side.
  A reset takes the improvements and leaves the wars won, as §9 has it.
- **On the ship**, nothing added is solid, as §9 has it, so none of it is in the way: the decks lie under the mouths, and the crane's
  wall stands at the after end of each, with its arm over it, not across the mouth as the mockup drew it. The ward runs along the
  edges of the Meridian's back, and along the Bastion's upper terraces.
- **Broken**, what was built stays on the ship with its lights out and its engines cold, and is lit again as the part is fixed.
- **The rival's capital** never shows any of it, but for one you left (PR 4, below).

**Measured** (`fleetwar.mjs --levels`, sector 8, both navies, the same battles for each column; bays, engines and decks at two)

| | As built | Fully improved | Limit |
|---|---|---|---|
| Average pilot wins, no orders | 61 of 96 (64%) | 61 of 96 (64%) | 42 to 62% |
| Weak pilot wins, no orders | 42 of 96 (44%) | 41 of 96 (43%) | 20 to 40% |
| Strong pilot wins, no orders | 48 of 48 | 48 of 48 | 60 to 80% |
| Nobody flying, mean margin (Compact, Hegemony) | +0.046, −0.024 | +0.046, −0.021 | 0.1 |
| Nobody flying, length | 6.3 to 7.4 min | 6.3 to 7.4 min | 6 to 9 min |
| Nobody flying, every order | | four: +0.126, +0.114 | 0.25 |
| …and three repairs of the hull | | +0.185, +0.172; 6.3 min at least | 0.25 (aim 0.20), 5.5 min |
| Average pilot wins, the best orders | three: 85 of 96 (89%) | four: 86 of 96 (90%) | none set |
| Weak pilot wins, the best orders | three: 59 of 96 (61%) | four: 60 of 96 (63%) | none set |

- **The improvements make no battle easier**, as §4 has it; the average and weak pilots were over their limits before them.
- **Orders do, on any ship.** The limits are held without orders. With three bought, an average pilot wins 81 to 85 of 96 as built, a weak
  one 50 to 59, the veteran pilot being the best of them. That is older than this build, and was not measured before.
- One of the strong pilot's 48 battles, improved, was still being fought, and won, at the tool's 12 minutes; as built they run to 11.5.
- **The war's pace** (`tests/warpace.test.js`): with a full squadron 8.55 runs as built, 8.43 improved, never under 4. Battles won
  90% of the time in place of 65%: 8.4 in place of 8.6. **Weak play** with a full squadron loses 8 wars of 30 as built, 6 improved,
  and wins none; alone it loses 17 either way. How often mates are shot down is assumed there, not measured.
- No draw call is added. The ship has 15 to 16% more triangles at high quality, 19 to 20% more at low.

**Not checked**: the improved ship in motion, and its lights beside the bay you fly into, by a person; whether 5,000 and 10,000
feel fair; what it costs a real graphics card; a real screen reader.

## Leaving a losing battle counts as losing it (2026-12-24)
The owner agreed that leaving a battle you are losing should count as a loss. §7 has the rule. It is decided in one place
(`capitalstate.js` `battleEnd`), which settles both the ship and the war, so no way out has a check of its own.

**Every way out of an undecided battle**

| Way out | Before | Now, losing | Now, even or ahead |
|---|---|---|---|
| End run, on the pause screen | Defences, decks and what is down broken; nothing for the war | A battle lost: all four broken, the war's line pushed back | As before |
| Closing or reloading the page (the run is banked, and its end shown on coming back) | The same as End run | A battle lost | As before |
| Dying | Defences, decks and what is down broken; nothing for the war's battles | As before: dying is not leaving | As before |
| Jumping | No way to: the gate opens only on a win, the warp hole only once lost | | |
| The browser killed with no word to the page | Nothing is banked: the run is gone and the save is as it was before it | As before | As before |

**Rulings while building**
- **Losing** is the two hull bars and nothing else, with no margin: they are what decides a battle, and both are on screen (as whole
  percentages, so two that read the same can differ by under one; the pause screen's line settles it).
  Parts down do not count, nor does a battle whose capitals are not yet standing (the first moment of the sector).
- **The pause screen** asks nothing before End run, so its one line of small print says "Ending the run now loses this
  battle" in place of the note on loadouts, only while that is so. The run's end already names the battle lost and the
  parts broken.
- **The rest of a lost battle** is as ever: no clear credits, mastery or standing, and what your kills earned is kept.

**Open**: a pilot who is losing and lets themselves be shot down is still settled more lightly than one who stays to lose
(two parts may be spared, and the war's line is not pushed back for the battle), at the price of ending the run.

**Not checked**: the line on the pause screen in a browser.

## PR 3, defences and engines (2026-12-24)
Row 3 of §10, as "Decided", 6 and 7 have it. `src/sim/capitalguard.js` holds what the ship puts out, `src/gen/shipkit/guards.js`
its shapes, `src/render/capitalguards.js` draws them. The engines' two old improvements are gone, with the odds only they used: how
often the ship comes is as built for everyone. **A save that bought engine levels keeps them**, and they do the new thing.

**Rulings while building**
- **Shield plates** stand 285 out from the keel toward the enemy's capital, one over the other, just ahead of the bays' ways: it always
  lies ahead, so that is where its shells cross. They turn about the ship and slide on ahead as it moves. While they last they
  stop half its shells or more. Each takes 50 before it breaks: a broadside is 100, over all its shells. The enemy cruiser's great shot goes
  by over them.
- **They stood at the bow and the stern at first**, and stopped 3% of its shells there: the review found it by counting.
- **Its own guns shoot by them.** Where the enemy's shells cross, its own do too, so about one in three of its own shells is seen to pass
  through a plate while it stands.
- **Gun platforms** stand off each flank, over the bays' ways. Each has two guns, the ship's own cover guns' code, reaching 350. The
  enemy does not hunt them: they are hurt by what meets them on its way to something else, and most last as long as the ship does.
- **Solid, as the ship's own hull is.** Your shots stop on them too and do them no harm; ships steer round them and are pushed out.
- **Decoys**: three at a time, twice a battle, at least 45 s apart, as a bomber comes within 450 of the part it is after. Each
  burns 9 s. Bombers within 700 go for it, and shoot at it. Ships after its cruiser get none and are not drawn: at first the
  Compact's were spent on those, long before a bomber came near the ship. A missile is not drawn off its mark, but goes off on a decoy in its way:
  decoys are for bombers, and the flares designed next are for missiles. This changes 7's "or torpedoes".
- **A twentieth more hit points** is on every working part, shields' emitters included, and **not on the hull bar**. A battle is a race
  between two hull bars: the tenth asked for, on one alone, won the average pilot 23 to 25 more battles in a hundred, and a weak one 11 to 15,
  against the 5 allowed. The words say its guns, shields, bays and engines.
- **The platforms' bolts** do 1, one every 3.6 s from each gun; the ship's own cover guns' do 6, four times as often. The platforms were what
  won the most battles, and not by their damage: bolts that did none won as many. A ship that is hit goes on mending no shield, so what
  counts is how often they hit, and that was cut to a quarter.
- **All of it is gone for the battle once broken**, back whole at the next, and falls with the ship. The comms say the first plate lost, the
  first platform lost and the first decoys, once each.
- **In a squadron sector** with your capital the plates and platforms are out as well, a plate off each flank by the bow and the stern, as there is no enemy
  capital to face, where they leave its cover guns their view. No bomber comes for it there, so no decoys. The
  platforms land a sixth more bolts than its turrets alone beside the Compact's ship and an eighth more beside the Hegemony's, 3% and 2% more
  damage, and `tests/squadbands.js` holds with them, unchanged.
- **In the tab** the ship is shown with what it puts out, on the side seen. A part broken puts out nothing.

**Measured** (sector 8, the same battles as built and with all eight improvements, no orders; 576 battles a figure for the average
pilot, 288 for the weak one. Chance alone moves a figure by about 3 points, and 4 for the weak pilot)

| Battles won | Compact, as built | Improved | | Hegemony, as built | Improved | |
|---|---|---|---|---|---|---|
| Average pilot | 68.2% | 72.4% | +4.2 | 44.4% | 49.5% | +5.0 |
| Weak pilot | 42.7% | 45.8% | +3.1 | 18.8% | 13.5% | −5.2, chance: its margin grew |
| **With two orders** (elite, veteran; 192 battles, the defences and engines only): average | 79.2% | 87.5% | +8.3 | 72.4% | 76.0% | +3.6 |
| …weak | 55.2% | 61.5% | +6.3 | 29.2% | 29.7% | +0.5 |

- **About 2 points more on average without orders, 5 with two.** The margin, the steadier measure, grows by 0.03 of a hull bar
  on average either way: with orders more battles are close ones. Two of the cells with orders are over 5, by no more than chance.
- **There is no room for more** (until the owner moved the limit, see PR 5). The Hegemony's average pilot is at the 5 points allowed. What is added next has to be paid for by
  cutting something here; the platforms' fire first.
- **Each alone**, without orders, measured before the last cuts (288 battles a cell; Compact and Hegemony, average, then weak):

| | Average | Weak | Margin |
|---|---|---|---|
| Plates | −3.1, +2.8 | 0, 0 | +0.007 |
| Plates and platforms, these firing four times as often as built | +6.2, +3.8 | +5.2, +1.7 | +0.032 |
| Engines, both (decoys three times, some spent on ships after the cruiser) | −1.0, 0 | −1.4, +0.7 | +0.012 |
| Bays and decks, both | −1.0, −3.5 | −0.3, −1.0 | 0 |

- **What was cut to get there**: the plates from 75 to 50, the platforms' bolts from 2 to 1 and to a quarter as many, the tenth to a
  twentieth, the decoys from three throws to two. With the first numbers the four together were worth about 11 points.
- **Decoys** are worth too little to measure for either navy. The Compact's cruiser already burns the missiles, and breakers and
  raiders go for the cruiser first.
- **Nobody flying, everything bought** (three orders and three repairs as well): mean margin +0.056 and +0.127, limit 0.25; no battle under
  6.7 minutes.

**Not checked**: any of it in motion, by a person; what it costs a real graphics card; whether 5,000 and 10,000 feel fair; a real
screen reader.

## PR 5, a third improvement for each part (2026-12-24)
Row 5 of §10. The rules are in files of their own, `src/sim/capitalflares.js`, `menddrones.js` and `salvagetug.js`, run by
`capitalcrew.js`; `src/gen/shipkit/crew.js` has the shapes, `src/render/capitalguards.js` draws them and `src/render/capitalcrew.js`
adds their light. The third price is a number of its own, `IMPROVE_PRICES[2]` in `capitalstate.js`.

**Rulings while building**
- **Launch rails**: your ship's boost speed, straight off the deck, where a launch without them is 110. Not when the bay throws you out.
- **Few lights** (the owner). The rails are dark metal with seven small lamps each, which shine only as you launch, running out ahead of you.
  The lamps along the landing decks and their walls, from PR 2, burned a whole bay mouth yellow on the Hegemony: they are thinner and dimmer, on both ships.
- **Flares** go out when three or more missiles are on their way to the ship and one is within 220 of its mark: six, four times a battle, at least 25 s
  apart. Each burns 2.5 s and sets off one missile that passes within 16. Missiles alone: there is no torpedo in the game.
- **Drones mend one part a battle.** Without a limit they won a weak pilot up to 25 more battles in 100.
- They set out 8 s after a small gun or a bay breaks, from the nearest bay. All three mend a part in 45 s, two in 68, one in 135; they go to the nearest
  broken part, but never a small gun whose fire control is down, which would stand there dark, and leave one that goes dark as they weld. A bay of a
  fallen section they mend: that brings it back. **Not the Hegemony's big batteries**: one is a twentieth of all its defences, and the enemy's
  broadside grows with those down. In battles won it measured the same either way. Then they go home, to the nearest bay standing; with none, they start at the broken part, and wait on the hull. From a ring of the Compact's ship to its spine they hop. A shell that lands within 45 of one ends it, a cruiser's too. A part
  a paid crew is on is theirs.
- **The tug** takes only the pieces that wait for it. This is less than the design, which had it take big wrecks first: those are what the Reaver,
  the Scavenger and the Bloom live on, and with the pieces it is seldom idle. A big ship leaves it a piece too, but not in a fleet battle, where its wreck stays whole. Nothing hurts it, and it falls with the ship.
- **It slides round a rock** that comes in its way, comes round the ship when the ship is between it and every bay, gives up a wreck it cannot
  reach in 40 s, never sets out from the bay you are in, and leaves you the one it is coming in at. If you come in just as it leaves, it passes you; now and then it brushes a ring of
  the Compact's ship (4 sectors in 80, a second at most). Nothing touches it, so neither does harm. It keeps pace with a bay as the ship turns. A piece the ship's own hull comes upon fades. It takes nothing larger than itself.
- **A small fighter's piece is drawn larger than it is**, or it could not be seen in the claws.
- **On the capital tab** the tug and the three drones are out beside the ship once bought, drawn larger there: at their own size they are a speck. In a
  sector they are seen only while they work.
- **Pay**: 30 credits a wreck, and never more in a sector than a fifth of what the sector has paid by itself so far, the 100 for clearing it counted from the start.
- **The comms** say the first flares, the first part mended, the last drone lost and the first wreck home. Later wrecks show as a chip does.

**They stay as strong as they are.** The owner, 2026-12-25, told of about 9 more wins in 100 for the Compact and 14 for the Hegemony: "Leave the upgrades as strong as they are."
`tests/tools/improvedwins.mjs` lets these figures pass and fails a drift past 12 for the Compact or 16 for the Hegemony. It takes thousands of
battles, so it is flown on GitHub and not in the suite. At 38b635c2, average pilot, no orders, 1,152 battles a figure:

| Battles won | As built | Improved | More in 100 | |
|---|---|---|---|---|
| Compact | 65.4% | 74.6% | **+9.2**, give or take 1.9 | limit 12 |
| Hegemony | 41.6% | 55.5% | **+13.9**, give or take 2.1 | limit 16 |

The first half of the Hegemony's battles gave +10.8 and the second +17.0: one figure alone may be a few points out.

**Measured before that**, against the first limit of 5 (sector 8, no orders, all twelve improvements against as built; 576 battles a figure, chance moves one by about 3 points)

| Battles won | Compact, as built | Improved | | Hegemony, as built | Improved | |
|---|---|---|---|---|---|---|
| Average pilot | 68.2% | 75.3% | **+7.1** | 44.4% | 55.0% | **+10.6** |
| Weak pilot | 41.0% | 45.0% | +4.0 | 17.0% | 18.9% | +1.9 |
| **With two orders** (elite, veteran; 192 battles): average | 79.2% | 88.0% | +8.8 | 72.4% | 84.9% | +12.5 |
| …weak | 55.2% | 60.9% | +5.7 | 29.2% | 29.2% | 0 |

The rows without orders were measured before the drones left the batteries alone, those with orders after.

- **Over the first limit.** The average pilot won more than the 5 battles in 100 then allowed, for both navies.
- **Weaker numbers did not bring it down** (average pilot, points over as built, Compact then Hegemony):

| What was cut | Compact | Hegemony |
|---|---|---|
| Platforms fire half as often | +6.6 | +10.3 |
| …and drones mend to a quarter, in 60 s | +8.2 | +7.7 |
| …and plates take 35, flares three times | +5.6 | +8.9 |
| …the same on 576 new battles (as built 62.5%, 38.7%) | +9.2 | +12.7 |
| Platforms a quarter as often, one throw of decoys, two of flares, plates and drones as above | +6.5 | +9.6 |
| …and a fiftieth more hit points for a twentieth | +5.1 | +8.6 |
| Platforms half as often, plates 35, flares three times, drones at full strength on small guns alone | +6.1 (new battles) | +9.2 |

- **No one thing does it.** For the Hegemony the defences alone gave +3.7, the engines +5.9, the bays −0.3. All but the drones gave +5.1, all but
  the flares +9.1 (both with the third row's cuts). For the Compact, on the new battles and with the last row's numbers, all but the engines gave +2.3 and
  all but the defences +5.9. Each adds a point or few, and they add up.
- **What can be counted**: the two plates stop one broadside, 100 of a hull bar of 7,000, and are gone a minute in. The platforms stop no shells.
- **Nobody flying, everything bought**: mean margin +0.025 and +0.027, limit 0.25 (60 battles each).
- **The tug** brings home 2 to 5 wrecks a sector, for a tenth of the sector's own pay on average and a fifth at most.

**Not checked**: any of it in motion, by a person; what it costs a real graphics card; whether 10,000 more a part feels fair.

## PR 6, the Compact's Shelter and Pull-back (2026-12-27)
As "Upgrades of its own" has it. What each side is sold and its price are in `src/sim/capitalstate.js` (`OWN_UPGRADES`, `buyOwn`), what the
two do in a sector in `src/sim/capitalown.js`, their words in `src/ui/capitalmodel.js`. In the save they are `capitals[side].own`, a list of
ids; an older save has none and flies as before.

**Rulings while building**
- **You come in at the bay's mouth**, not along the whole way there: your ship's jump flash where you were and where you are, then the
  two-second glide of any landing.
- **It is said as you come in**, not at the hit. A hit in the very step you fly through the warp gate leaves you alive in the warp, with nothing said.
- **Past the arena's edge** the order to turn back ends with it.
- **Sounds**: the phase jump's for Pull-back, the repair's for Shelter. Nothing new is drawn on the ship.
- **For whoever builds the Hegemony's**: a Siege lock holds you to its place while it runs, and a landing does not end it. No matter
  here, as only the Hegemony has that ability.
- **The tools** `fleetwar.mjs` and `tests/battlepilots.js` fly a pilot on their own hull with `--mortal <share of each hit>` and buy these with
  `--own`. Until now a pilot there could not be shot down.

**Measured** (`fleetwar.mjs --mortal 1 --own ...`, sector 8, no orders, no other improvement; the same 96 battles for each figure, chance moves one by
about 5 battles. A battle you are shot down in is not won. The scripted pilots never come home to mend, and buy nothing aboard)

| Of 96 battles | Neither | Shelter | Pull-back | Both |
|---|---|---|---|---|
| Average pilot wins | 48 | 48 | 49 | 49 |
| …is shot down / pulled back | 6 / 0 | 6 / 0 | 5 / 1 | 5 / 1 |
| Weak pilot wins | 27 | 27 | 30 | 30 |
| …is shot down / pulled back | 22 / 0 | 22 / 0 | 8 / 15 | 8 / 15 |

- **Pull-back is worth 1 battle in 100 to an average pilot and 3 to a weak one**, who is lost in 8 battles in place of 22.
- **It is seldom there at the end of a losing battle.** In the first 56 of the average pilot's battles, all four times they were lost every bay of the ship was
  already broken, 4 to 6 minutes in with its hull bar at 11 to 36%. A bay repaired or mended brings it back.
- **Shelter wins these pilots nothing**: they fight at the other ship, and are near their own with a shield to bring back 1 to 2% of the time. It
  is for a pilot who falls back to it, and for a squadron sector, where the ship lies 450 ahead as you arrive; neither was measured.
- **Nobody flying, everything bought** (all twelve improvements, three orders, three repairs; 6 battles): the same battles to the last figure with
  these two and without, mean margin +0.030 (limit 0.25), 7.0 minutes at least (limit 5.5). Both act on you alone. No band was changed.

**Not checked**: either of them by a person at the keyboard; whether 10,000 feels fair; the sounds, heard one after the other.

## PR 7, Foundry, Veil and Old codes (2026-12-27)
As "Upgrades of its own: Foundry, Veil and Old codes" has it: `src/sim/capitalown.js` for what they do, `OWN_UPGRADES` for whose they are.

**Rulings while building**
- **A Bloom pilot's run holds its ark's record** as a navy's run does (`run.home`), and the save keeps what it was sold (`capitals.bloom.own`).
  Nothing of it is ever broken, whatever is in a save or however a run ends.
- **Sounds**: the supply's own for Foundry, a cloak for Veil's first missile, a command drone's three radio ticks for Old codes. Nothing
  new is drawn: a missile that loses you gives the sparks one gives in the Starwake's wake.
- **`tests/tools/homeown.mjs`** flies the ark's home sectors with and without its two; `fleetwar.mjs --own foundry` the Bastion's battles.

**Measured** on GitHub, 96 flights a figure, the same seeds with and without; chance moves one by about 5. You fly on your own hull.

*Foundry*, whole fleet battles for the Hegemony (`fleetwar.mjs --mortal 1 --own foundry`, sector 8):

| Of 96 battles | Average: won / shot down | Weak: won / shot down |
|---|---|---|
| Without | 54 / 10 | 23 / 49 |
| Foundry | 54 / 10 | 23 / 49 |

*Veil and Old codes*, home sectors with the ark (`homeown.mjs`, sectors 5, 8 and 12, either navy, one creature), as the ark is in no fleet battle.
"Stays near" is a pilot who turns back once 600 off the ark. What is not cleared or shot down was still flying after 7 minutes.

| Of 96: cleared / shot down (hull and shield lost a minute) | Average | Average, stays near | Weak | Weak, stays near |
|---|---|---|---|---|
| Neither | 51 / 28 (244) | 50 / 36 (271) | 23 / 58 (293) | 15 / 58 (288) |
| Veil | 52 / 26 (229) | 58 / 24 (233) | 24 / 57 (282) | 18 / 50 (259) |
| Old codes | 52 / 29 (237) | 47 / 40 (264) | 23 / 55 (290) | 18 / 57 (283) |
| Both | 52 / 27 (223) | 55 / 28 (228) | 22 / 55 (278) | 21 / 50 (257) |

- **Foundry is worth nothing to these pilots**: the same battles to the last figure. They never land and use no items.
- **Veil pays for staying near**: 16 to 18 missiles lose you a flight and a tenth to a seventh less damage; roaming, 5 to 7 and a twentieth less.
- **Old codes win these pilots nothing** beyond chance, and 1 to 3 in 100 less damage. The order goes out in half to three quarters of the
  flights, 2 to 3 minutes in; they only fly on through the 20 seconds, where a person can land, mend or finish the half that came.
- No band or limit was changed. Without them bought, 115 of 115 scenarios of `simtrace` are the same to the last bit.

**Not checked**: any of the three by a person at the keyboard; whether 10,000 feels fair for each; the sounds, heard in a fight.

## PR 8, Bolt-on armour (2026-12-27)
The owner picked way A of `docs/mockups/bolt-on-armour/`: the axe plates, clamped on. 10,000 credits, the Hegemony only.
`src/sim/boltarmour.js` holds what they do and where they are, `src/gen/shipkit/boltplates.js` and `axeplates.js` how they are drawn.

**The rules** *(Ruling)*
- **A whole set each time you leave the Bastion's bay**, the launch into a sector or battle that starts aboard it too, for nothing. None in
  flight. Six plates; four on the Switchblade and the Shepherd.
- **Your shield first, then the plates, then the hull.** What gets past the shield goes to the plate nearest to where it lands; if that one
  has gone, to the nearest of the rest. What burns, presses or drains (a star's heat, lava, a gas
  giant's depths, a leech) lands nowhere and goes to the hull. An enemy's weapon is a blow, however steady its fire (the Forge's column).
- **A plate takes blows worth 8% of your hull** (12% where there are four), a whole set 48%; then it is shot off. What is over goes through, so
  a great blow (a boss's, the Devilfish's) is made less and not undone. A plate is never worth less than 10 on a light hull, a little over
  an ordinary bolt, so a stray one takes none and a hail of them does not strip you at a blink; there is no pause or timer.
- **What is left goes with you** to the next sector; the Bastion lost or not yours, you get no new ones and keep those until they are shot off.
- **No weight, no words on the screen**: you see a plate tumble away, its clamps stay with a torn corner in them, and you hear the clang.

**Rulings while building**
- **Each plate is hidden as a rack hides a spent round** (`kit.js` `BOLTED`), so it takes none of a ship's 28 moving parts: the Starwake has
  all of them in use. One that comes off is cut out of the ship's mesh and flies off (`wreckage.js` `shed`).
- **A ship drawn again takes its plates with it**: they lie on what its own drawing has under them. `tests/boltplates.test.js` holds each to
  its place, near the ship and out of its guns' lines.
- The plates are tipped a little more toward the tail than what they lie on, so that you see their faces from where you fly.

**Measured** on GitHub (`fleetwar.mjs --mortal 1 --own armour`, sector 8, for the Hegemony, the same 96 battles for each figure; chance moves one
by about 5). You fly on your own hull.

| Of 96 battles | Average: won / shot down | Weak: won / shot down |
|---|---|---|
| Without | 54 / 10 | 23 / 49 |
| Bolt-on armour | 54 / 10 | 29 / 38 |

- **It helps the weak pilot most**: 6 battles more in 96, and 11 fewer shot down; an average one wins as many as before. These pilots never land, so
  they have only the set they launch in: one who comes back for more has more of it.
- `gpuframe` on High: 5.4 ms with plates, 5.6 without (chance), 40 draws either way. Without the upgrade 115 of 115 scenarios of `simtrace`
  are the same to the last bit. No band or limit was changed.

**Not checked**: by a person at the keyboard; whether 10,000 feels fair; the clang, heard in a fight. The ship shown in the hangar has no plates.

## PR 4, your old ship and the rival's scars (2026-12-28)
`src/sim/capitalstate.js` has all of it that is known (`foesOf`), shown (`meetShip`) and left (`scarsAfter`); `src/render/capitallook.js` and
`capitalscars.js` how it looks. The Hive-ark's page is a PR of its own.

**Rulings**
- **What works round the ship is laid up on it.** *(Superseded by PR 10: it is all out, and works.)* Shield plates and platforms stop shots and fire, drones mend and the tug pays, so an old ship
  with them out would not be of ordinary strength, and drawn without that they would be a lie: your shots would pass through a plate. So they
  are folded on its hull: plates against its flanks, platforms on its bow, drones and tug on its back. You see all you bought, and that it is
  not at work. Its own upgrades show nothing on the ship while it is yours; on the old one what they work with stands by
  (Shelter's projectors and Pull-back's winches; the Foundry's shop and racks of axe plates). All are pieces of the hull's mesh: no draw more.
- **Whose ship it is**: any navy's you have standing with, or a ship of yours on record. Its crew know you with nothing bought too.
- **The line** comes a second after it is in, or as you leave your bay in a battle, from the ship by its name: one of four, "That pilot flew from
  our deck." the first. Text in the comms, as every line in the game is: none is a recording.
- **The side screen** says "whole" or how many parts are broken. On the Bloom's card it leaves out that you will meet it: a Bloom
  pilot meets no navy's capital. A Bloom pilot leaving is told nothing: the ark is not in the war.
- **Scars** are kept by the campaign, added to by each battle or raid the ship comes home from, and carried from sector to sector in a run. Gone: as
  it is destroyed, as its bar falls, with the campaign, and as you change sides. One crippled in a raid and never finished jumps away and is burnt
  all over. Three burns to a part on each flank, its lights out there, in the shaders its fires are drawn by.
- An old ship of yours can carry scars too: they are of the war you now fight, not the damage you left it with.

- **Mended on the way**: what a ship of yours puts out (PR 3 and 5) stopped the picture, since the kit had been given paints its look did not name.
  A paint a look has no colour for is black now (`kitship.js`).

**Measured**
- `simtrace` against the PR's base: every fight the same to the last bit. A battle and a raid against an old ship, scarred or not, are the
  same to the last bit as against one nobody improved (`tests/oldcapital.test.js`).
- `gpuframe`, High, a raided Bastion filling the view: plain 5.1 ms, your old ship 5.2, one burnt in all four parts 6.3; 95 draws each. The burns
  are paid for only by a ship that has them.

**Not checked**: by a person at the keyboard; how soon in play a rival's ship is met twice in one war.

## PR 9, the Hive-ark's parts (2026-12-28)

Built as §7 has it: the sacs, the bladders and the gut, broken only by a run that ends beside it, `Heal 800`, five things to grow for
35,000. Every figure of §7 was read against the code as it is now, and none had to change. A save from before is whole and has grown nothing.

- **Mending for free:** as the navies' ships, one part for each run of two sectors or more, the first broken first.
- **The second growths** of the sacs and the gut open at Captain of the Bloom, where the navies' open with a war won.
- **Gut, grown once:** a sector sooner counts on top of a creature's own Regrowth, so one with all of it flies again in the next sector.
- **Bladders:** "every home defence" is every one in space. No capital ship comes to a planet's, whoever's it is (yourcapital.js); the page says so.
- **The side screen** says how the ark waits when you leave the Bloom. It is never met in battle, so it says no more.
- **On the ship** (`src/render/hivegrowth.js`): sacs between the bays of its two lower hulls, then larger ones on its waist's shoulders; gas bags
  on its three sterns; two rows of lights along its back; twelve feelers round its mouth. They lie in the draws it had, go dark with their
  part, are made a piece at a time, and are not solid. A sac with no room beside a working part is left out (two of 18).
- **Healing** shows no welders at it, as a living ship has no crew.

Measured: unhurt and with nothing grown, 140 of 140 `simtrace` scenarios are the same to the last bit (flown before the review's fixes). `gpuframe` on High, the ark 420 off:
5.0 ms as it is, 5.1 ms with all grown, 43 draws both. `homeown.mjs`, 288 home flights a pilot, as it is and with all grown: `average` cleared 149 and 152, shot down 84 and 84; `weak` cleared 53 and 49, shot
down 185 and 176. No difference that chance does not explain. The Regrow and home bands of the Bloom (`broodregrow-*`, `broodbands-home-*`) hold unmoved.

Not checked: how it feels to earn the 35,000 over a career; the look on another screen than the one the pictures were made on.

## PR 10, your old ship armed (2026-12-28)
The owner: "I want to have it so everything we paid IS used against us." `src/sim/oldship.js` has what is the old ship's alone; its plates, platforms,
decoys, flares, drones and tug are the same code as your own ship's (`capitalguard.js`, `capitalcrew.js`), which work for either navy now.

| Bought | What it did for you | What it does against you |
|---|---|---|
| Bays 1, quick crews | aboard 4 s to be mended, not 9 | its fighters 4 s, not 9; its named pilots back in 9 s, not 20 |
| Bays 2, a third order | one order more; further ones at the first's price | one group more: two bombers in a battle, two fighters in a raid's last alarm |
| Bays 3, launch rails | you leave the bay at full boost speed | its ships do |
| Defences 1, shield plates | two solid plates toward the enemy's capital | the same; in a raid they turn to you |
| Defences 2, gun platforms | two, firing on the enemy near the ship | the same, on you, your wing and your fleet |
| Defences 3, flares | meet the enemy's missiles | meet yours |
| Engines 1, tougher | parts take 5% more | the same |
| Engines 2, decoys | draw the enemy's bombers off | draw yours off; a raid has none, so nothing there |
| Engines 3, repair drones | mend one broken gun or bay a sector | the same |
| Decks 1, ward | a mate shot down lives | its first two named pilots shot down are out again, once each, in another ship; a raid has none, so nothing there |
| Decks 2, half-price repair and rearm | cheaper | its fighters go home to be mended at 55% of their hull, not 40% |
| Decks 3, salvage tug | brings wrecks home for credits | each wreck home mends a quarter of its worst hurt gun or bay |
| Shelter (Meridian) | your shield back twice as fast near it | its ships' shields are |
| Pull-back (Meridian) | takes you aboard as you would die, once | takes in the first leader, elite or named pilot you would shoot down, once |
| Foundry (Bastion) | an item as you land, three a sector | a fighter that lands comes out with a shield cell, three a sector, 90 s apart |
| Bolt-on armour (Bastion) | four plates on your ship | four on each leader, elite and named pilot of its that leaves a bay |

**With no counterpart.** The lower price of a further order, and the tug's credits: it buys nothing. **Not covered**: the Hive-ark's Veil and Old
codes. The ark is no navy's ship, and a navy pilot who raids it meets it as any ark.

**Rulings**
- **All of it can be shot off**, by bolt, missile or lance, and the tug and drones too. Your fire on its plates and platforms counts at 0.4, since they were made to stand
  a capital's guns. Nothing has to be shot off: its parts can be broken in any order past them.
- **Nothing pays or costs you.** What it has out pays nothing. A pilot the ward sends out again stays your victory over them, and the second ship counts for no
  elite more in your record.
- **A raid's ship loses it all as it is crippled**, so no drone brings back what you broke.
- **The comms** name each thing the first time it is used, 5 s apart at least, never in the middle of the screen: "ITS SHIELD PLATES ARE OUT - YOUR OLD ONES".

**Measured, a raid** (`raid.mjs --foe`, sector 8, nine seeds; seconds to cripple it, with nothing / half / everything bought): the Meridian by a first ship
98 / 101 / 101, a middling one 68 / 69 / 70, the best 61 / 64 / 63; the Bastion 152 / 152 / 153, 104 / 105 / 105, 98 / 98 / 98. So a raid is hardly
harder: that pilot flies round the plates, and most of what was bought is for fighters and pilots a raid has few of. The pilot is given a hull
that cannot run out, so this says how long, not how often it is won.

**Measured, a fleet battle** (`fleetwar.mjs --foe --mortal 1`, sector 8, 48 seeds a cell, nothing bought for the ship you fly from, no orders given): battles won, with
the mean length and in how many you were shot down (such a battle is not won).

| Hands, flying for | nothing bought | half | everything |
|---|---|---|---|
| weak, Compact | 13 of 48 (5.8 min, shot down in 14) | 6 (5.6, 13) | 11 (5.7, 10) |
| weak, Hegemony | 13 (5.1, 25) | 3 (3.8, 34) | 1 (4.1, 30) |
| average, Compact | 27 (6.6, 0) | 24 (6.6, 3) | **14** (6.5, 5) |
| average, Hegemony | 25 (6.9, 7) | 22 (6.5, 8) | **14** (6.3, 18) |
| strong, Compact | 35 (6.6, 0) | 37 (6.6, 1) | 33 (7.4, 1) |
| strong, Hegemony | 39 (5.3, 0) | 28 (5.1, 2) | 30 (4.9, 4) |

With orders given (its elite pilot and fighters sent out with you, `--buy elite+fighters`), average hands, sector 8, 48 seeds a cell:

| Flying for | against an ordinary rival | old ship with everything, yours with nothing | yours half improved | yours fully improved |
|---|---|---|---|---|
| Compact | 32 of 48 | 19 | 19 | 20 |
| Hegemony | 37 | 18 | 27 | 23 |
| both | 72% | 39% | 48% | 45% |

**Decided** (the owner, 29 December, with these figures before them): "keep it this hard". It is the one drawback of switching sides, so it is not to be softened.

**Not checked**: by a person at the keyboard.
