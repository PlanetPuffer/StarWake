# The raider roster

The next step on the roadmap is "more enemy types, motherships and bosses". The approved game design
(`docs/2026-11-17-space-game-design.md`, Enemy roster) lists five more raider types, three creatures and three
bosses. That is several steps of work. This step builds the **five raiders**. The carrier mothership (the first
boss) is the step after, then the other bosses and the creatures.

Written overnight under the standing instruction to keep building. Every call below is mine, marked where it
goes beyond the game design, for the user to check.

## Why

Sector 1 to sector 10 fight the same three ships today: darts, strafers and rammers. The game design
introduces a type or two per sector until everything is in play, so later sectors ask for new answers rather
than only more of the same. Each raider here asks for one:

| Raider | What it asks of you |
|---|---|
| Sniper | Watch for the red aim line and get out of it before it fires; use rocks as cover. |
| Minelayer | Watch your path: it sows mines across where you are going. Shoot them, or fly round. |
| Missile frigate | Shoot its missiles down, turn hard, or boost away from them. |
| Shield drone | Kill it first: ships near it take a quarter of the damage. |
| Gunboat | A slow, tough ship whose turrets fire at you wherever it points. |

## Goals, non-goals, anti-goals

- **Goals:** the five raiders, each readable at a glance (its silhouette, and a cue before it hurts you);
  introduced over sectors 2–4; ordnance that can hurt the player; debug spawn keys for each.
- **Non-goals (later steps):** bosses and the boss health bar, the creatures, an environment bias to the mix.
- **Anti-goals:** a raider that kills you with no warning you could have read; a wave that cannot be
  cleared; anything that changes sector 1 (its fights stay exactly as they are).

## The raiders

Internal role keys differ from the names where a name is taken. **My call:** the game design's enemy
"Gunship" is called the **Gunboat** (`gunboat`), because your own ship is already called the Gunship. The shield
drone's key is `shielder`, because `drone` is already the wingman module.

All numbers are starting values, scaled like today's enemies by sector difficulty (hull and damage).

1. **Sniper** (`sniper`): hull 25, shield 10; flight like a slower strafer (top speed 70).
   - It holds a station 350–450 units from you, ahead and off to one side, and repositions for 3–5 s.
   - Then it **aims** for 1.6 s: a thin red line runs from its barrel along its aim, brightening as it charges.
     For the first 1.25 s the aim follows you with a lag; for the last 0.35 s it **locks** (stops tracking and
     blinks), so moving off the line in time saves you.
   - Then it fires an instant beam along the locked line: range 700, 30 damage, beam radius 1.5. Rocks,
     hulks, planets and the star stop it (so rocks are cover; unlike your lance it does not cut rocks).
   - Cloaking or an EMP stun cancels a charge. A charge starting plays a warning tone, and while it aims
     from off screen its HUD arrow turns red.
2. **Minelayer** (`minelayer`): hull 45, shield 15, top speed 90, no guns.
   - It flies to a point across your path about 2.5 s ahead of you, then **lays** mines behind it every 0.9 s
     for 4 s, and repositions again.
   - Its mines: 22 damage, blast 18, fuse 12, arm in 1 s, last 25 s. At most 6 enemy mines live at once (the
     oldest goes).
3. **Missile frigate** (`frigate`): hull 60, shield 30, top speed 75.
   - It keeps 300–450 units off, circling like a strafer on a wider ring.
   - Every 5–7 s, when it can see you within 600, it launches a pair of homing missiles: speed 95 (faster
     than you cruise at 60, slower than your boost at 150), turn rate 1.2 rad/s, life 6 s, 18 damage each.
   - A launch shows `INCOMING MISSILE` on the HUD.
4. **Shield drone** (`shielder`): hull 30, no shield, top speed 100, no guns.
   - It shelters the ally with the most others near it (the nearest, among equals), sitting just beyond it
     on the far side from you; with no allies left it keeps 300 units away from you. (Changed after review:
     flying to the middle of all its allies left it sheltering no one when they were spread out.)
   - Every other enemy within 70 units of a live drone that is not stunned is **warded**: it takes a quarter
     of the damage. A ward does not stack. A thin blue tether runs from the drone to each ship it wards, and a hit
     on a warded ship shows a shield flash.
5. **Gunboat** (`gunboat`): hull 140, shield 60, top speed 50, slow to turn.
   - It closes to about 220 units and then holds there, keeping pace with you.
   - Its two turrets fire at your lead point wherever the hull points, within 450 units, taking turns every
     0.35 s.
   - **My call:** the turrets are domes with a glowing slit, not aimed barrels. Barrels that turn need
     per-part animation the ship renderer does not have, and a fixed barrel firing sideways would look wrong.

Points: sniper 175, minelayer 150, frigate 200, shield drone 200, gunboat 300.

## Ordnance that hurts the player

Today missiles, flak and mines only ever look for enemies. The root change is that **ordnance hits the other
side from its owner**: an enemy missile homes on and hits the player, an enemy mine fuses for and blasts the
player, and a player blast still hurts only enemies. The player's mine limit counts only the player's mines.

- **Shooting it down:** a player bolt that passes within 1.5 of an enemy missile destroys it, and one that
  passes within 2 of an enemy mine sets it off (the blast hurts you if you are close).
- **EMP:** your EMP already clears enemy bolts inside its radius. **My call:** it clears enemy missiles and
  mines too.
- **Mine colours:** today your armed mines pulse red. **My call:** enemy mines take the red, which reads as
  danger, and yours turn teal, so you can tell at a glance which mines will hurt you.

## Turrets: aiming away from the nose

**My call:** the AI's controls may carry an `aim` direction. When they do, the ship's bolts fly along it
instead of along its nose. That is the gunboat's turrets. The other roles leave it out and fire as they do
today.

## Introduction by sector

| Sector | Mix (odds per group) |
|---|---|
| 1 | dart 0.6, strafer 0.4 (unchanged) |
| 2 | dart 0.45, strafer 0.3, rammer 0.15, minelayer 0.1 |
| 3 | dart 0.35, strafer 0.25, rammer 0.12, minelayer 0.1, sniper 0.1, frigate 0.08 |
| 4+ | dart 0.3, strafer 0.2, rammer 0.1, minelayer 0.08, sniper 0.1, frigate 0.08, shield drone 0.07, gunboat 0.07 |

- **Caps per wave:** at most 1 gunboat, 1 shield drone, 2 snipers and 2 frigates. A capped pick becomes a
  dart pack.
- **Wave size:** a gunboat counts as 2 toward the wave's size.
- **Sector 1** draws from the same random stream exactly as before, so its waves are unchanged.

## Looks

Each raider gets one design function from the existing kit (clean, dark, mirrored, with sensor eyes), with two
variants, sized so its silhouette reads apart from the others:

| Raider | Design | Radius |
|---|---|---|
| Sniper | Long and thin: one long barrel on the centreline, a narrow hull, a single eye | 2.5–3.2 |
| Minelayer | Wide and flat, with a rear dispenser bay and a ring of mine racks | 3–3.8 |
| Missile frigate | A long hull with missile pods on its flanks | 4–5 |
| Shield drone | A small core inside a ring, with a glowing emitter | 1.8–2.4 |
| Gunboat | A heavy armoured slab, two turret domes, twin engines | 5–6 |

**My call:** one design function per raider with two variants (a sniper with swept wings or a ring
stabiliser; a minelayer with mine pods or outrigger booms; a frigate with flank pods or pods on stub wings;
a shield drone with its ring standing or lying flat; a gunboat with turrets fore and aft or side by side).
The kit's tests require at least two designs per enemy role. The older types have two or three separate
designs; more can come later without touching the sim.

New render pieces:

- **Lines:** a small instanced pool of additive lines, used for the sniper's aim lines and the shield drone's
  tethers. It is drawn from sim state each frame, and its instance colour buffer exists from the start, so it
  compiles with the warm-up.
- **Enemy beams:** a sniper's beam is red where your lance is blue. The `beam` event carries its owner.

## Constraints

- **Build size.** **My call:** the build's size guideline goes from 200 KB to 250 KB. It stood at 192.7 KB
  before this step. The page limit for an artifact is 16 MB, and the guideline exists to keep the build lean,
  not because of a hard cap. This step and the bosses need room.
- **Determinism.** Sector 1's waves are unchanged. The new AIs draw only from the sim's stream, as the
  others do.
- **Performance.** Enemy ordnance is checked against player bolts only when some is live, from a list built
  once per step.

## Tests

- The mix per sector, the per-wave caps, the gunboat's weight, and sector 1's waves being unchanged.
- Every new role spawns with a plan inside its radius range, and its design passes the kit's checks (connected
  parts, inside its spheres).
- **Sniper:**
  - it fires after the aim time;
  - a player who stays on the line is hurt, and one who moves off it during the lock is not;
  - a rock between you blocks the beam;
  - cloak and stun cancel a charge.
- **Minelayer:**
  - it lays enemy mines;
  - an enemy mine blows for the player and not for enemies;
  - a player bolt sets one off;
  - the player's mine limit ignores enemy mines.
- **Frigate:**
  - it launches two homing missiles at a player in range;
  - a missile hits the player;
  - a player bolt shoots one down;
  - its missile speed sits between the player's cruise and boost speeds.
- **Shield drone:**
  - a warded ally takes a quarter of the damage, and one out of range takes all of it;
  - a stunned or dead drone wards nothing.
- **Gunboat:** with the player off its nose, it fires bolts toward the player.
- **EMP** clears enemy missiles and mines in its radius.
- **Points** cover every role.
- **Lines pool:** it caps at its size, and its colour buffer exists from the start.
