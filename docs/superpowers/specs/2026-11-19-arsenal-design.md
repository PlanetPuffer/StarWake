# Arsenal and loadout — design

Status: my calls, written under the user's standing instruction to build the
rest of the game without waiting for approval. Each call is marked so the user
can check it when they playtest.

## Why

After the first playtest the user asked for:

- lock-on missiles as a way to attack, on a recharge, upgradable and equippable;
- several kinds of weapon, all upgradable: a scatter gun, a single lock-on
  missile, a large beam on a long recharge, a scatter of small lock-on missiles
  that hit several targets, "and think of more";
- upgrades that unlock more weapon slots, different shields, and a cloak.

The aim is variety and choice in a fight: different tools for packs, for tough
single targets and for getting out of trouble, so two loadouts play differently.
Credits, buying and unlocking come in the next major step (sector run and
hangar). This step builds the items, the slots, the upgrade levels and the
screen to equip them.

## Goals

- Every item works in the sandbox, at all five upgrade levels.
- A loadout screen to equip items, set levels and set slot counts. Until the
  hangar exists, everything is unlocked (sandbox rules).
- Lock-on feels readable: you can see and hear a lock building and landing.
- Every new effect has a visible, audible cue.

## Non-goals (this step)

- Credits, prices, unlock progression. The next step adds them.
- Enemy missiles and decoy flares. They come with the missile frigate in the
  enemy-roster step.
- Rebalancing the enemies. Only what the new weapons need (stun, shield strip,
  losing track of a cloaked player) is added to the AI.

## Anti-goals

- A secondary that makes the guns pointless. Secondaries run on charges that
  recharge; the guns stay the everyday weapon.
- Lock-on that fires itself. The player always chooses when to release.
- Hidden numbers. The loadout screen shows each item's stats at the chosen
  level.

## Slots

| Slot | Count | Key |
|---|---|---|
| Primary | 1 | Left mouse |
| Secondary | 1, upgradable to 2 and 3 | Right mouse fires the selected one; 1 / 2 / 3 or the mouse wheel select |
| Shield | 1 | passive |
| Module | 1, upgradable to 2 | E (first), F (second) |

Calls: debug spawns move from 1 / 2 / 3 to Shift+1 / 2 / 3, so the number keys
select secondaries. Modules sit on E and F because the left hand already rests
on WASD.

## Upgrade levels

Every item has levels 1–5. A level raises the item's key numbers along a table
in the catalogue. Level 1 is a usable item, and level 5 is about twice as
effective.

## Primary weapons

| Weapon | Level 1 → level 5 | Role |
|---|---|---|
| Pulse blasters (the existing guns) | 8 → 12 shots/s, 10 → 16 damage | all-round |
| Scatter gun | 8 pellets in a 5° cone, 2.2 → 3 shots/s, 6 → 9 per pellet, ~300 range | close packs |
| Rail driver | 1.4 → 2 shots/s, 55 → 90 damage, very fast slug, pierces 2 → 4 ships | long range, tough targets |

All three use the existing aim help (target, convergence, assist cone). The
scatter gun centres its cone on the assisted direction.

Call: the pulse blasters' level-1 numbers stay the tuning panel's `fireRate`
and `boltDamage`, and levels scale from them, so the existing sliders keep
working. The scatter gun and rail driver run on their own numbers.

Calls made while building:

- The scatter gun's 5° is the cone's half-angle. Its pellets sit in a
  sunflower pattern that turns a little each shot, so the spread is even with
  no randomness.
- The rail driver's "pierces N ships" means one slug damages up to N ships.
  Rocks stop it.

## Secondary weapons

Every secondary has charges that recharge one at a time.

| Weapon | Use | Level 1 → level 5 |
|---|---|---|
| **Seeker missile** | Hold right mouse on a target: a lock builds, then lands. Release fires one homing missile. Released before the lock lands, the missile flies straight. | lock 0.8 → 0.4 s, 45 → 90 damage, 2 → 4 charges, 5 → 3 s recharge |
| **Swarm pod** | Hold: paints enemies inside a 30° cone, one every 0.25 s. Release fires two micro-missiles per painted target. | 3 → 6 targets, 12 → 20 damage each, 1 → 2 charges, 9 → 6 s |
| **Lance** | Hold to charge; release at full charge fires an instant beam that pierces every ship along it and breaks asteroids. Released early, nothing fires and nothing is spent. | charge 1.2 → 0.7 s, 120 → 220 damage, 1 charge, 10 → 6 s |
| **Flak cannon** | Click: a shell that bursts beside the first enemy it passes, or at 400 units. The burst hurts everything inside it. | 30 → 55 damage in a 30-unit burst, 4 → 6 charges, 2.5 → 1.5 s |
| **Mine dropper** | Click: drops a mine behind you. It arms after 0.5 s and blows when an enemy comes within 18. Mines last 30 s, at most 6 at once. | 60 → 110 damage in 25 units, 3 → 5 charges, 4 → 2.5 s |
| **EMP burst** | Click: a pulse around you strips enemy shields, stuns enemies (no steering or firing, they drift) and wipes out enemy bolts. | 150 → 250 radius, stun 2 → 4 s, 1 charge, 18 → 11 s |

Missiles turn at about 2.5–3.5 rad/s, fly at 140, and burn out after 6 s.
They can be dodged by a sharp turn at close range, so they are strong but not
certain.

Call: the "think of more" answer is the flak cannon, the mine dropper and the
EMP burst (secondaries), the rail driver (primary), and the overdrive, repair
and wingman drone (modules).

## Shields

| Shield | Level 1 → level 5 |
|---|---|
| Standard (current) | 50 → 80 capacity, recharge after 3 s at 15 → 22/s |
| Rapid | 35 → 55 capacity, recharge after 1.2 s at 25 → 35/s |
| Bulwark | 90 → 140 capacity, recharge after 5 s at 10 → 15/s |
| Nova | 45 → 70 capacity; when it breaks it lets out a 40-unit shockwave (40 → 80 damage) |

Call: the standard shield's level-1 numbers stay the tuning panel's
`playerShield` and its regen values. While building, this became: the
tuning panel's `playerShield` (100) and a new `shieldRegen` slider (25) are
the standard shield's level-1 capacity and regen rate, and every shield
scales from them by the same factors (×2 capacity and ×5/3 regen at the
defaults), so the table's proportions hold and the ship's original shield
is unchanged. The nova recharges like the standard shield (after 3 s, 15 →
22/s), and its shockwave is ready again only once the shield is full, so a
shield that regrows a sliver and breaks again doesn't fire it twice.

## Modules

| Module | Effect, level 1 → level 5 | Cooldown |
|---|---|---|
| **Cloak** | Invisible for 4 → 7 s. Enemies lose you: they stop firing and fly to where they last saw you. Firing any weapon breaks the cloak. You show as a faint shimmer. | 20 → 12 s |
| **Repair** | Restores 25 → 50 hull over 3 s | 30 → 20 s |
| **Overdrive** | Primary fire rate ×1.6 and damage ×1.25 for 5 → 8 s | 25 → 15 s |
| **Wingman drone** | A drone flies with you for 15 → 25 s and shoots your target | 30 → 20 s |

Calls made while building:

- A module's cooldown starts when its effect ends.
- The ship starts with one module slot open and the cloak in it.
- Cloaked, every enemy heads for one shared last-seen point.
- The wingman drone can't be hit. It fires 3 bolts a second at 8 damage
  each, out to 450 units, and holds fire while you are cloaked.

## HUD

- Secondary panel, bottom right: one row per slot showing the name, charge
  pips and a recharge bar. The selected slot is lit.
- Seeker lock: a diamond closes onto the target while the lock builds, then
  goes solid with a tone. Swarm paints show a small diamond on each painted
  enemy. The lance draws a charge ring around the aim circle.
- Module row: key letter, icon, cooldown sweep, and time left while active.
- Cloak: the screen edge gets a cool tint while you are cloaked.

## Loadout screen

- Opened from the title and pause screens ("Loadout").
- Sections: Primary, Secondary ×N, Shield, Module ×M. Each slot is a row of
  item cards with a level selector (1–5) and the item's stats at that level.
- Slot counts are set here under sandbox rules.
- The choice is saved in the browser with the other settings and applied at
  the next launch or respawn. Call: no mid-flight swaps, which keeps the sim
  simple and fits the later hangar.
- Call: the stats shown are the ship's, at the current tuning, so a moved
  slider shows up here too.

## Sound

Lock building (rising ticks), lock landed (a high tone), missile launch, beam
charge and fire, flak burst, mine arm and blast, EMP thump, cloak on and off,
and a repair hum, all synthesized like the rest.

## Architecture (builder's latitude inside this)

- `src/sim/arsenal.js`: the catalogue, pure data. Item ids, names, kinds and
  per-level stats, plus `statsFor(id, level)`.
- `src/sim/loadout.js`: the default loadout, merging and validating a saved one
  (unknown ids and levels outside 1–5 fall back), and the slot rules.
- `src/sim/ordnance.js`: a preallocated pool for missiles, flak shells and
  mines, with homing, proximity fuses and arming. Same pattern as
  `projectiles.js`.
- `src/sim/weapons.js`: the secondary runtime. It holds charges and recharge,
  the lock and paint state machine and lance charging, and fires through a
  small world API.
- `src/sim/modules.js`: the module runtime and the shield variants.
- `world.js` gains the integration: `createSim({ seed, tuning, loadout })`,
  area damage, enemy stun and shield strip, cloak awareness in `target()`, and
  new events (`missile`, `lock`, `beam`, `burst`, `mine`, `emp`,
  `cloak`, `module`).
- The view gains meshes and effects for ordnance, beams, bursts, mines, the
  EMP ring and the cloak shimmer. The HUD gains the panels above. `main.js`
  routes the new keys.

## Delivery

Two pull requests, each merged when done:

1. **Arsenal I:** the catalogue, the loadout model and screen, slots, the new
   controls, all six secondaries, the secondary HUD and sounds.
2. **Arsenal II:** the scatter gun and rail driver, the four shields, the four
   modules (cloak included), and the module HUD and sounds.

## Success measures (tested)

- Every item's stats at levels 1 and 5 match the tables above.
- A saved loadout with an unknown item or a level of 9 loads as a valid
  loadout, falling back per slot.
- A seeker released after a full lock hits a crossing dart at 300 units. A
  released-early seeker flies straight.
- A swarm with 3 painted targets fires 6 missiles, two at each.
- A lance released early spends nothing. Released charged, it damages every
  ship on the line.
- A flak shell bursts beside a dart it passes within 12 units. A mine
  ignores the player and blows for an enemy.
- EMP: inside the radius, enemy shields are zero, enemies don't fire for the
  stun time, and enemy bolts are gone.
- Cloak: enemies fire no shots at a cloaked player. Firing breaks the cloak.
- Charges never go above the maximum or below zero, and recharge at the
  listed rate.
