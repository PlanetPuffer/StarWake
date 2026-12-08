# Sector run and hangar — design

Status: my calls, written under the user's standing instruction to build the
rest of the game without waiting for approval. Each call is marked so the user
can check it when they play.

## Why

Today Starwake is a sandbox: one sector, endless enemies, endless respawns, and
a loadout screen where everything is free. The design doc's core loop is the
game itself:

Title → Hangar (spend credits, choose ship and weapons) → Launch → Sector 1 →
… → death → run summary → Hangar.

This step builds that loop. A run is a chain of sectors that get harder until
you die. Score turns into credits, and credits buy upgrades and unlocks that
let the next run go further. Without it, nothing you do carries over, and no
fight has stakes.

## Goals

- **Sector run.** Each sector warps in, sends waves, then opens a warp gate.
  Fly through the gate to jump to the next, harder sector. The run ends when
  the hull reaches zero.
- **Scoring.** Kills score by enemy type, chained kills raise a combo up to ×8,
  and clearing a sector pays a bonus (more if the hull took no damage).
- **Hangar.** Credits buy upgrade tracks, item unlocks and levels, extra slots
  and two more ships. Progress is saved, and a reset button starts over.
- **In-run drops.** Kills sometimes drop a hull patch or a credit chip, which
  pulls you into close fights.
- **Run summary** after death, and the best score on the title and hangar.

## Non-goals (this step)

- Bosses. The design's sector ends with a boss before the gate; bosses arrive
  with the enemy roster in the next step, which slots a boss phase in between
  the last wave and the gate. **Call:** until then the gate opens when the last
  wave is cleared.
- New enemy types, and environment-biased enemy mixes (creatures belong to the
  roster step). Sectors use darts, strafers and rammers.
- Planet descent (stage 2).
- Syncing progress between browsers.

## Anti-goals

- Grind. The first purchase must be affordable after one or two runs.
- A run that ends without the player knowing why: death, the score and what it
  earned are always spelled out.
- Losing progress to a bad save. Saved progress is repaired field by field, as
  the loadout and tuning already are.
- Debug conveniences that leak into normal play.

## Approaches

1. **A run on top of the sector (chosen).** A small, pure run record holds the
   run seed, sector number, score, hull and credits. Each sector is still its
   own simulation, built from a seed exactly as today, and jumping builds the
   next one the way the N key already does. It reuses the tested build path,
   and every sector stays reproducible from its seed.
2. **One simulation that swaps sectors in place.** The ship and its shots would
   carry across a jump seamlessly. But the rocks, hulks, bodies and their grid
   would all need replacing in place, a large rewrite of the core sim, and the
   view is rebuilt either way. Rejected.

Progression data:

1. **What you own is kept apart from what you equip (chosen).** Saved progress
   holds what you own. The loadout says what you equip. The sim is armed from
   the two combined, so a stale or sandbox loadout can never arm more than you
   own.
2. **One loadout record with prices on its controls.** Less code at first, but
   ownership and choice get tangled. Rejected.

## The run

- A run has a random **run seed**. Sector `k`'s seed is derived from the run
  seed and `k`, so a run is reproducible from its seed.
- **Call:** sector 1 is always an asteroid belt, the most readable environment.
  After that the seed picks, but never the same environment twice in a row: if
  the derived seed repeats the last environment, step to the next seed until it
  doesn't (deterministic).
- **Hull carries over** between sectors; shields, secondary charges and module
  cooldowns are full at each sector start. **Call:** warping repairs 20% of the
  maximum hull.
- **No respawn.** When the hull reaches zero the ship explodes; after a short
  beat the run summary appears. The sandbox respawn goes away.
- Difficulty rises with the sector number, never with upgrades.

## A sector

1. **Arrive** (about 3 s): the status line and a message name the sector and
   its environment. Nothing spawns yet.
2. **Waves.** **Call:** 2 waves in sector 1, 3 in sectors 2–3, 4 from sector 4.
   Each wave has a set number of enemies; at most 8 are on the field at once
   (today's cap), and the rest arrive as reinforcements as room frees. A wave
   is cleared when all of it has spawned and died. The first group of a sector
   comes from ahead, crossing your path, as today's first contact does. A short
   breather (about 4 s) and a "WAVE n" message come before each later wave.
3. **Gate.** When the last wave is cleared, the sector-clear bonus is paid and
   a warp gate opens ahead of the player, at a point clear of rocks, hulks and
   bodies. It is a glowing ring you fly through (it is not solid). Flying
   through it plays a short warp transition and builds the next sector.

Wave sizes and mix (all **calls**, to be tuned by playtest):

- Enemies in wave `w` (0-based) of sector `s`: `round(4 + 1.2·(s−1) + 1.5·w)`,
  at most 18. Sector 1 is 4 then 6 enemies.
- Sector 1: darts and strafers only (as the design doc says). From sector 2:
  darts, strafers and rammers. Darts still fly in packs of three.
- Enemy hull grows 12% per sector (up to ×2.5), and enemy bolt damage 6% per
  sector (up to ×2).

## Scoring

- Points per kill: dart 100, strafer 150, rammer 120 (**calls**), times the
  combo. Only the player's kills score.
- **Combo:** each kill within 3 s of the previous one raises the multiplier by
  one, from ×1 up to ×8. Three seconds without a kill resets it to ×1.
- **Sector clear:** 500 × sector number. **Flawless** (the hull took no damage
  in that sector): another 300 × sector number.
- Score shows top right with the combo and a bar draining over the 3 s window.
- The best score is saved and shown on the title, the hangar and the summary
  (marked when beaten).

## Drops

- **Calls:** a player kill drops a **hull patch** 10% of the time (restores
  15% of maximum hull) or a **credit chip** 12% of the time (+25 credits,
  banked into the run's earnings).
- **Call:** the design doc says "shield repairs"; shields already recharge on
  their own, so the repair drop patches the hull instead.
- A drop drifts where the kill happened, is pulled toward the ship within about
  50 units, is collected on touch, and fades after 20 s (blinking at the end).

## Credits and the run summary

- **Credits earned = score ÷ 10 (rounded down) + 100 per sector cleared +
  credit chips.**
- The summary shows the score (and whether it is a new best), sectors cleared,
  kills, and the credits earned with that breakdown, then goes to the hangar.
- The pause screen gets an **End run** button that goes to the summary; you
  still earn credits. **Call:** this lets the player bank a run on purpose
  without crashing into a rock.

## The hangar

One screen between runs: credits and best score at the top, then:

- **Ships:** the starter ship (**call:** named *Wayfarer*), the **Interceptor**
  (fast, fragile) and the **Gunship** (slow, tough). Owned ships can be
  chosen; others show their price. Upgrades and items apply to every ship.
  **Calls:** Interceptor: speed and turning ×1.15, boost capacity ×1.2, hull
  ×0.75. Gunship: speed ×0.88, turning ×0.85, hull ×1.5, shield capacity ×1.2.
  Each ship has its own silhouette, made by the existing parts generator with
  different proportions (the Interceptor long and narrow, the Gunship broad
  and bulky).
- **Upgrade tracks**, five levels each: **Hull** (+15% maximum hull per level),
  **Engines** (+5% top speed and turning per level) and **Boost** (+12% boost
  capacity and refill per level).
  **Call:** the design doc also lists Shields and Blasters tracks. The arsenal
  has since given every shield and primary its own five levels, so buying
  levels for your shield or primary *is* those tracks; a separate track would
  stack two upgrades on one thing.
- **Arsenal:** every primary, secondary, shield and module. A locked item shows
  its unlock price; an owned one shows its level and the price of the next.
- **Slots:** the second and third secondary slots and the second module slot.
- **Loadout** opens today's loadout screen, now limited to what you own: only
  owned items appear, levels and slot counts come from what you bought, and
  the level and slot-count controls go away.
- **Reset progress**, which asks you to confirm, and **Launch**.

What you start with is today's default loadout: the pulse blasters, the seeker
in one secondary slot, the standard shield, the cloak in one module slot, all
at level 1, and the Wayfarer.

Prices (**calls**, tuned so a first purchase lands after a run or two; a first
run that clears sector 1 earns about 300 credits):

> Since the boss-pay change, a run that clears sector 1 banks about 470: see
> `2026-11-25-boss-pay-design.md`, "The pacing test".

| Purchase | Price |
|---|---|
| Upgrade track level 2 / 3 / 4 / 5 | 150 / 300 / 550 / 900 |
| Item level 2 / 3 / 4 / 5 | 120 / 250 / 450 / 750 |
| Unlock a primary | scatter 500, rail 700 |
| Unlock a secondary | swarm 400, flak 400, mines 400, emp 500, lance 600 |
| Unlock a shield | rapid 400, bulwark 500, nova 700 |
| Unlock a module | repair 400, overdrive 500, drone 600 |
| Secondary slot 2 / 3 | 600 / 1400 |
| Module slot 2 | 1000 |
| Interceptor, Gunship | 1200 each |

The player's ship keeps its look between sectors and runs. **Call:** its design
and paint come from a ship seed saved with progress, rolled once.

## Screens and HUD

- **Title:** STARWAKE, the best score, "CLICK TO START" → hangar. The title's
  loadout button goes (the hangar has it).
- **Pause:** Resume, Loadout (changes apply at the next sector), Quality,
  Sound, End run.
- **HUD:** the status line reads `SECTOR 3 · NEBULA · SEED 12345` (the sector's
  own seed), with the wave (`WAVE 2/3`) or `GATE OPEN` beneath; score and combo
  top right; the gate gets an on-screen marker with its distance and an edge
  arrow when it is off screen; messages for each wave, the sector clear (with
  its bonus) and the gate.
- **Sound:** a wave horn, a gate chime, the warp, and a pickup blip, all
  synthesized like the rest.

## Saving

- New key `starwake:progress`: credits, best score, ship seed, owned ships and
  the chosen one, track levels, owned items with their levels, and open slot
  counts. Repaired field by field on load; anything unusable falls back to the
  starting progress.
- `starwake:loadout` keeps its shape and now records what you equip; arming
  re-applies your owned levels and slot counts and drops anything you don't
  own.
- Storage can be missing; the game still plays, it just forgets.

## Debug (tuning panel and keys)

- Keys in flight: `I` invincible, `Shift+1/2/3` spawn, `K` destroy all
  enemies, **`J` skip the wave**, **`N` warp to the next sector**,
  **`Shift+N` replace this sector with one of the next environment type**,
  **`Shift+C` +1000 credits** (saved, so the hangar can be tested), `M` mute.
- The seed field rebuilds the current sector from a seed, as now.
- The sandbox enemy-count slider goes: waves decide how many enemies fly.
- **Call:** the keys stay live in every flight, since this is a playtest build
  with one player. *(Superseded, owner, 2026-12-08: there is no
  "assisted run". Real players get no assist and no debug keys, and the debug keys exist to test the whole system,
  ranks and perks included, so a run that pressed any earns its best score, mastery, standing and war shift as any
  other. The keys themselves are unchanged.)* A sector skipped with `N`
  or `Shift+N` pays no clear bonus and doesn't count as cleared. Tuning-panel
  changes don't mark the run: the panel is for tuning the feel.

## Leaving mid-run

- **Call:** closing or reloading the page mid-run ends the run and banks it,
  credits and best score, exactly as End run does (on `pagehide`). Switching
  tabs only pauses, as now. A saved run that resumes on reload was considered
  and rejected: it would let a reload undo a death.

## Smaller calls

- Enemy hull and bolt damage scale linearly with the sector, as written above.
- Wave roles: sector 1 picks darts 60% and strafers 40% per group; from sector
  2, darts 50%, strafers 30%, rammers 20% (today's mix).
- The kill that raises the combo scores at the raised multiplier: the first
  kill is ×1, a second within 3 s is ×2, and so on to ×8.
- Track level 1 is the base (+0%); each bought level adds its step.
- Ship hit radii follow their size: the Interceptor a little smaller than the
  Wayfarer, the Gunship a little larger.
- Reset clears progress and the loadout; tuning, quality and sound stay.

## Architecture (builder's latitude inside this)

- Pure modules, tested in Node like the rest: the run (sector seeds, carried
  state, credits), the wave plan for a sector, progression (starting progress,
  repair on load, prices, buying, arming a loadout from progress) and the ship
  stats.
- `createSim` gains what a sector needs from the run (its number and wave plan,
  the carried hull and score, the ship and its upgrade multipliers); the wave
  director, gate, scoring and drops live in the sim and announce themselves as
  events, as everything else does.
- The ship and track multipliers apply to the player's flight and hull without
  touching the saved tuning, so the tuning panel still edits the base numbers.
- `main.js` holds the run, rebuilds each sector, and drives the title → hangar
  → run → summary flow. New render pieces: the gate, the drops and the warp
  transition.

## Calls made while building

- Arming keeps slot positions. An unowned item becomes what the starting
  loadout has in that place (the pulse blasters, the seeker in secondary slot
  1, the standard shield, the cloak in module slot 1) and is otherwise empty,
  even when an owned one sits in a later slot, so the number keys still match
  the loadout screen. A slot left empty stays empty.
- An item saved without a usable level counts as not owned; only the starting
  items always are.
- The player's look comes from the saved ship seed alone, not from the sector's
  random stream.
- The gate tries the ship's nose and turns of it at 400 units, then 250 and
  550, then seeded spots 200–600 units away, then the nearest of seeded spots
  anywhere it may stand (out past the edge against a star, nothing near is
  clear), and only if none fits the roomiest spot it tried. The start point
  is no fallback: rocks may sit closer to it than a gate allows.
- A sector stops stepping the moment its ship warps, and the wave director
  stops once the ship is destroyed (no wave or gate after death).
- A sector's waves come from its own seed, so they replay with it. A group
  with no clear spawn point waits for the next try, so every wave keeps its
  planned size.
- Scoring and drops run in every sim, not only in a run's sectors.
- Inside the magnet a drop closes on the ship at 120 units/s on top of the
  ship's own speed, so it can catch a moving ship; outside it, it slows down.
- The gate has six slowly turning struts around its ring, so it reads as
  turning from any angle. Drops are gems with a soft shell.
- The warp flash is part of the HUD.
- The summary is headed RUN OVER with the sector reached beneath it. The pause
  screen's sub line says loadout changes apply at the next sector. The lock
  notice moved down to clear the taller score readout.
- The Slots section shows a card per slot you can buy: owned, the next on
  sale, or a later one that waits for the slot before it.
- The title and hangar sit over a still sector with your own ship in it,
  rebuilt when you choose a ship or reset. The flight HUD is hidden on the
  title, hangar and summary.
- The gate's message follows the sector-clear message by 2.5 s, since both
  land at once and one would hide the other. The summary appears 2.5 s of game
  time after death, so pausing holds it.
- `Shift+C` works in the hangar as well as in flight.
- The run summary stays saved until Continue, so a run banked by leaving the
  page shows its summary on the next visit instead of the title.
- Once the ship is destroyed, `N`, `Shift+N` and the tuning panel's seed do
  nothing: a new sector would revive the ship and drop the summary.
- A number key for a secondary slot you have not bought, or left empty, says
  so: buy the slot in the hangar, or pick a weapon in Loadout.

## Success measures (tested)

- A run is reproducible from its seed; sector 1 is a belt; no environment
  repeats back to back.
- Wave plans follow the counts and roles above; a wave clears only when all of
  it has spawned and died; the gate opens after the last wave and flying
  through it emits a warp.
- Hull carries over with the 20% repair; death ends the run with no respawn.
- Combo rises and resets on time; points, bonuses and credits match the
  formulas.
- Buying deducts credits, refuses what you can't afford or already own, and
  caps at level 5; arming never gives more than you own; a garbage save
  repairs to something valid.
- Ship and track multipliers reach the player's speed, turning, boost and hull,
  and the saved tuning is unchanged.
- In the browser: a full run plays through sector 1 into sector 2 with no
  console errors, the summary and hangar work, and saved progress survives a
  reload.
