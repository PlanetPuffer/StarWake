# Carrier mothership: the first boss

The game design's boss list starts with the carrier mothership. It launches fighters from hangar bays, its
turrets and weak spots can be destroyed separately, and it has a health bar and phases. It is available from
sector 1. This step builds it, plus the boss stage of a sector, so every sector now ends with a boss.
The dreadnought and the leviathan come later and will rotate in.

This was built overnight under the user's standing instruction to keep building the rest of the system.
Every call below is mine, made for the user to check.

## Goals

- A boss that **dwarfs the player**: a command ship about 80 units long, against a player ship about 6 long.
- **Parts you can kill separately**, each with a reason to:
  - **turrets** shoot at you;
  - **hangar bays** launch fighters and keep the hull armoured.
- **Readable phases.** The fight changes at set points of the carrier's hull, and the HUD says so.
- **A boss health bar**, with the phase marks on it and a tag while the hull is armoured.

## Non-goals

- The dreadnought, the leviathan and the boss rotation.
- Boss music. The warning does get its own short klaxon (`bossAlarm`), because no existing tone read as a warning.
- Boarding, docking, or the carrier's own guns beyond its turrets.

## Anti-goals

- **A damage sponge.** The fight must not be "shoot the big thing for two minutes". Parts change the fight
  when they die.
- **Hits that miss the hull.** Bolts must not vanish in empty space beside a long hull, which a single
  bounding sphere would do.

## Approaches

1. **One ship with internal parts.** The carrier holds a turret and bay list and does its own hit tests.
   - Every weapon path (bolts, missiles, flak, mines, the lance, the EMP, blasts) would need a special case for
     the parts.
2. **Parts as mounted enemy ships (my pick).** Each turret and bay is an ordinary enemy in `sim.enemies`,
   pinned each step to a mount on the carrier.
   - Targeting, locks, every weapon, hit flashes, kills, points and the renderer all work unchanged.
   - What is new:
     - a ship can be **mounted**: it skips flight, and its pose is set from its host;
     - a ship's **hit shape** can be several boxes, so a long hull is hit where it is (first drafted as a row of spheres, which could not fit a broad, flat hull: tight ones left gaps a third of its top-down outline wide, loose ones invisible walls).
3. **Hull sections as mounted invisible ships** that forward damage to the carrier.
   - It needs no new hit shapes.
   - But one blast hitting three sections would deal triple damage, and the sections would be lockable
     targets. Rejected.

## Design

### The boss stage

- **After the last wave** clears, the sector enters a `boss` phase:
  - `WARNING · CARRIER INBOUND` shows for `BOSS_DELAY` (4 s);
  - then the carrier arrives about 600 units ahead of the player, inside the arena and clear of the big
    bodies.
- **When the carrier dies**, by any cause:
  - it pays a **boss bonus** of 1000 × the sector number;
  - the sector-clear and flawless bonuses follow as before;
  - the gate opens.
- **Its fighters stay** and keep fighting. They do not hold the gate shut.
- The HUD's sector line reads `BOSS` during the stage.
- **Debug:**
  - Shift+9 spawns a carrier anywhere. A carrier spawned this way opens no gate when it dies.
  - Skip-wave (the existing key) destroys the carrier during the boss stage.

### The carrier

- **Size.** Bounding radius 38–44.
- **Designs.** Two:
  - **bulwark:** a broad deck with a central command tower;
  - **spindle:** a slimmer hull with outrigger hulls on booms.
- **Mounts.** Each design gives:
  - 4 turret mounts: 2 on top, fore and aft, and 2 on the belly;
  - 2 hangar mounts, one on each flank, facing out;
  - its hit boxes, holding the hulls and what stands out of them as drawn (a tapered part cut in 6 along its length).
- **Hull.** 1200 hull, 150 shield (first drafted at 1400 and 200; cut after a bot playtest showed fights running long), scaled by the sector's difficulty like every enemy.
- **Armour.** While any hangar bay stands, the hull takes **40%** of the damage it is dealt (`CARRIER_ARMOR`).
- **Movement.** It cruises slowly, keeping broadside to the player at a range (420, then 300 in phase 3) and
  circling. It grinds through any asteroid it touches, breaking it (no score). It is not stunned by the EMP.
- **Collisions.** The player and the fighters are pushed out of each hull box they touch and take crash damage like
  hitting a rock.

### Parts

- **Turret.**
  - Hull 70, no shield.
  - Fires bolts at the player's lead point inside 500 units, every 0.9 s (first drafted at 0.5 s; a bot that never dodged died within about 20 s).
  - A turret fires only at a player on its own side of the hull, ahead of its mount's surface: top turrets
    cover above the deck, belly turrets below it. Flying level with the hull's edge is the gap.
  - It turns to face its aim.
- **Hangar bay.**
  - Hull 160, shield 40.
  - Launches a pair of darts every 9 s while the carrier has fewer than 6 fighters out (`CARRIER_FIGHTERS`).
    The darts fly out of its mouth.
  - **Breach.** A bay destroyed deals 12% of the carrier's maximum hull to it (`BREACH`).
  - With both bays down, the armour is gone.
- **Mounted parts:**
  - share the carrier's livery;
  - do not count toward the 8-ship cap on free enemies;
  - show no edge arrows (the carrier shows one, in the boss colour);
  - die with the carrier, unscored.
- **Points.** Turret 100, hangar bay 250, carrier 2000 (times the combo, like any kill).

### Phases

The phase is set by the carrier's hull fraction, and each change is announced.

| Phase | Hull | Launch gap | Turret fire interval | Range | Message |
|---|---|---|---|---|---|
| 1 | above 60% | 9 s | × 1 | 420 | — |
| 2 | 60% or less | 6 s | × 0.7 | 420 | `CARRIER · LAUNCH BAYS SURGING` |
| 3 | 30% or less | 4 s | × 0.5 | 300 | `CARRIER · ALL GUNS` |

### The boss health bar

- **Placement.** Top centre, under the sector line, shown while a boss lives.
- **Contents:**
  - the name `CARRIER`;
  - the hull as a filled bar, with the shield as a thin line above it;
  - marks at 60% and 30%;
  - an `ARMORED` tag while a bay stands.

### Shapes

- A ship may carry hit boxes (`plan.boxes`, `[x, y, z, hx, hy, hz]` in its own frame). Most ships keep their single sphere.
- Every weapon test against a foe goes through two helpers:
  - `shipHit` for a segment against the ship;
  - `shipGap` for a point's distance to its surface.
- Aim assist keeps the bounding radius.

## Left to the builder

- Exact proportions, greebles and colours of the designs.
- The bar's styling, within the HUD's look.
- Tuning numbers beyond those above.
