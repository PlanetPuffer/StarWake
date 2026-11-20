# The dreadnought, and bosses by sector

Status: built overnight under the standing instruction to build out the roadmap without waiting for review. Every
call below that the game design doc did not make is marked as mine, for the user to check when they play it.

## Intent

The game design doc (`docs/2026-11-17-space-game-design.md`, Bosses) has one boss per sector, rotating:

- the carrier from sector 1;
- the **dreadnought** from sector 3: it "sweeps a huge beam across the sector; take cover behind asteroids or
  wrecks";
- the leviathan from sector 5, and rarer (a creature; it comes with the space creatures, not here).

The carrier is built and ends every sector. This step adds the dreadnought and makes the boss depend on the
sector.

## Goals

- A second boss that plays differently from the carrier. The carrier is a fight against its parts and fighters.
  The dreadnought is a fight against one big, readable threat: a sweeping beam that rocks and wrecks block.
- The beam is fair: it is shown before it fires, and it can always be dodged by leaving its path or hiding.
- The shared boss pieces (parts, armour, breach, phases, the boss bar, the director's clear) serve both bosses
  without carrier-only special cases.

## Non-goals

- The leviathan.
- Boss music.
- A boss choice that remembers earlier sectors. The boss is a function of the sector number.

## Anti-goals

- A beam that kills from nowhere. Its line shows for the whole charge, and the warning says what it is.
- A beam that tracks you. It sweeps a fixed arc; it does not follow you once it fires.
- A damage sponge. The numbers sit near the carrier's.

## Approaches

1. **The dreadnought as a second boss on the carrier's frame (my pick).** It is a hull with mounted parts like the
   carrier. Its own work is the beam: an AI state machine (idle, charge, sweep) and a world act that traces the
   beam each step.
   - Most of the code is shared: hit boxes, mounts, pinning, the boss bar, the director's clear.
   - The carrier-only pieces become per-boss data:
     - which parts armour the hull;
     - each boss's phase table;
     - the boss's name in messages.
2. **A beam as a new weapon any enemy can carry**, given to a dreadnought with no parts.
   - It is simpler for this step.
   - But a boss with no parts loses the "weak spots first" rhythm the carrier set up, and nothing else needs a
     sweeping beam yet.
3. **The beam as an ordnance object** (like mines or missiles) that the world moves.
   - Ordnance has a position and a life, but a beam is a line from a moving ship.
   - It would need its own kind of ordnance for one user.

## The boss by sector

- `bossOf(sector)` in `src/sim/run.js`: `'carrier'` in sectors 1 and 2, then the dreadnought in odd sectors and
  the carrier in even ones (3 dreadnought, 4 carrier, 5 dreadnought, …). That is "rotating" with two bosses.
  The leviathan will change this.
- The director brings in `bossOf(sim.sector)`. The warning, arrival, phase and clear messages name that boss.

## The dreadnought

### Plan

- **Role** `dreadnought`, radius 44–50, two designs:
  - **monitor:** a long slab hull with a raised spine, a long emitter barrel down the prow, and radiator fins;
  - **trident:** a hull with three prongs at the bow (the emitter in the middle one) and a tower aft.
- **Its hit shape** is boxes fitted to its structural parts (`hitBoxes`, as on the carrier).
- **Mounts:**
  - 4 turrets: 2 on top, 2 on the belly (the carrier's turret role and designs);
  - 2 **vents** on the flanks, aft, facing out (a new part role).
- **Emitter:** `plan.emitter`, a point at the tip of the prow where the beam starts.

### Stats

- **Hull** 1400, **shield** 150 (the carrier's is 1200 and 150; it has no fighters to chase, so the fight is
  mostly the hull).
- **Armour:** while a vent stands, the hull takes 40% of the damage. A vent destroyed breaches 12% of the
  maximum hull, past the shield (`CARRIER_ARMOR` and `BREACH`, the carrier's rule).
  - A **guard** is a part that armours its host and breaches it when destroyed. Hangar bays and vents are
    guards (a stat on the role).
- **Vent:** hull 140, shield 40, no guns.
- **Points:** dreadnought 2500, vent 250. The boss bonus is the same, 1000 × the sector.
- **Movement:** the carrier's: it keeps its phase's range from the player while circling them.
  - Ranges: 480, 480, 360. It stands further off than the carrier, so the beam has room to sweep.
  - Its turrets are the carrier's turrets.

### The sweep

The beam is a state machine in the dreadnought's AI (`ai.mode`).

- **Idle.** It waits `cooldown` seconds, then starts a charge if the player is visible and within 1100.
- **Charge**, 2 s.
  - The arc is set when the charge starts and fixed from then on:
    - an axis at right angles to the line to the player, picked at random;
    - a swing of 80° around that axis, centred on where the player was.
  - A thin red line shows where the beam will start, brightening as the charge fills.
  - The cue (`act: 'charge'`) shows `DREADNOUGHT · BEAM CHARGING` and plays a warning tone.
- **Sweep**, 3 s.
  - The beam swings across the arc at a steady rate, from the emitter, up to 1100 long.
  - It stops at the first rock, hulk or body on it, which it does not cut (the sniper's trace).
  - It hurts the player once per pass if it touches them: 45 × the sector's damage scale, inside 4 of the
    beam's line.
  - It does not hurt other enemies.
- **Phase 3** makes the sweep go back across the same arc after the first pass (two passes, each able to hurt
  once).
- **Interrupts.** A stun (the EMP cannot stun a boss, so only the debug stun) does nothing special. Leaving
  visibility does not cancel a sweep in progress.
- **The world's act.** Each step while charging or sweeping, the world traces the beam's reach (`ai.reach`) for
  the renderer and, while sweeping, tests the player.

### Phases

The thresholds are the carrier's: 60% and 30%.

| Phase | Hull | Cooldown | Passes | Range | Message |
|---|---|---|---|---|---|
| 1 | above 60% | 6 s | 1 | 480 | — |
| 2 | 60% or less | 4.5 s | 1 | 480 | `DREADNOUGHT · BEAM OVERCHARGED` |
| 3 | 30% or less | 4 s | 2 | 360 | `DREADNOUGHT · ALL GUNS` |

Turrets fire faster with the phase: × 1, × 0.7, × 0.5, as on the carrier.

## Shared boss pieces

- **Phases per boss.** Each boss has its own phase table:
  - the carrier's: launch gap, fire scale and range;
  - the dreadnought's: cooldown, passes, fire scale and range.
- **Phase thresholds.** `bossPhase(role, fraction)` reads them from the boss's own table.
- **Names.** `BOSS_NAMES` names both bosses. Messages use the boss's role:
  - `WARNING · DREADNOUGHT INBOUND`;
  - `DREADNOUGHT DOWN · SECTOR CLEAR`.
  `bossWarning` already carries the role.
- **The boss bar** reads its name, its marks and its `ARMORED` tag (any guard standing) from the boss.

## HUD, render, sound

- **The beam.** Two lines from the emitter to the beam's reach: a wide red-orange glow (width 3) and a hot core
  (width 0.8). They are drawn by the raider lines.
- **The charge line.** The sniper's aim colour, 0.25 wide, brightening with the charge.
- **The edge arrow** for the dreadnought is the boss arrow. It also gets the danger colour while it charges or
  sweeps.
- **Sound.**
  - The charge cue plays `lockTone` (the sniper's warning).
  - While the beam sweeps, a low hum is not added (my call: no new sound for this step).
- **Debug:** `Shift+0` brings in a dreadnought ahead.

## Tests

- The plan:
  - two designs;
  - four turrets and two vents;
  - an emitter at the prow;
  - the boxes holding the structure.
- `bossOf`: carrier in sectors 1–2, then alternating, dreadnought in 3.
- **The sweep:**
  - it charges, then sweeps across an 80° arc in 3 s;
  - it hurts a player in its path once, and not a player off the arc's plane;
  - a rock between them shields the player;
  - phase 3 sweeps twice, each pass able to hurt.
- **Guards:**
  - vents armour and breach like bays;
  - the boss bar's `ARMORED` follows the vents.
- **The stage:**
  - sector 3 brings a dreadnought and its death clears the sector;
  - sector 2 still brings a carrier.
- **Liveness:** a crude invincible pilot that shoots the vents, then the hull, brings a sector-3 dreadnought
  down.

## Left to the builder

- The designs' exact shapes and greebles.
- How the arc's axis is picked (any random axis at right angles to the line to the player).
- Numbers can move in a playtest; record any change here.

## Built

- Numbers as above; none moved in the build.
- `src/sim/carrier.js` became `src/sim/boss.js`: the hull boxes, guards and phases are shared by both bosses.
- Found while building: a beam (the sniper's too) stopped at the first rock the obstacle grid listed, not the
  nearest one on its line, so the drawn line could pass through a nearer rock. `hitsTerrain` now returns the
  nearest contact; a test pins it.
- No beam hum: the charge reuses the lock tone (my call; a sound of its own can come later).
