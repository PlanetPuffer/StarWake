# Space 3c: the barbshell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The third Space creature. A sessile shell clamped to a hulk in a wreck field or to one of a belt's larger rocks. Closed, its shell takes a quarter of every hit; with the player within 500 on its open side it opens, glowing within, for 1 s, looses a fan of five slow barbs (enemy shots: flares set them off), and stays open 2 s. A penetration missile's breach lets damage through the closed shell. If its rock breaks it drifts loose, still fighting.

**Architecture:** `barbshell` is a creature role. When a group spawns it, the world finds it a perch: a hulk sphere or a rock of radius PERCH_ROCK or more, PERCH_RANGE from the player, its mouth (the ship's nose) facing out from the perch toward the player, the spot clear of every other obstacle. It is held there (`clamped`: `anchored` in the world) while its perch stands; with no perch found, or once its perch breaks, it flies, slowly, turning its mouth onto the player. Its AI cycles shut → tell → open → shut on `ai.mode` and `ai.timer`; the volley is an `act` the world carries out, five `barb` projectiles from the existing pool. `hurt` takes SHELL_TAKES of any damage while it is shut and not breached.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, the "Three creatures (PR 3)" barbshell rows and the Draw cost row.

## Global Constraints

- barbshell: class creature, hull 120, 220 points. Environments: wreck field 0.12, belt 0.08. From sector 3. Wave cap 2. Colour red.
- Closed, its shell takes 25% of the damage it is dealt. Every ~5 s, with the player within 500 on its open side, it opens and looses a fan of 5 slow barbs, then stays open ~2 s. Barbs are enemy shots, so flares set them off.
- Tell: it opens, glowing within, for ~1 s before the volley.
- Answer: hit it while it is open, kinetic best. A penetration missile's breach lets damage through the closed shell while it holds.
- If its rock breaks it drifts loose, still fighting. Its edge arrow means it can always be found.
- One ship; barbs use the existing bolt instancing, within MAX_PROJECTILES.

## Review Focus

1. A clamped barbshell never moves while its perch stands, and is never inside a hulk's other spheres or a rock.
2. The shell's 25% applies only while shut and unbreached, to every source of damage; open (tell and after the volley) takes full damage.
3. The cycle never stalls a wave: no perch means it spawns loose; a loose one drifts to the player; its arrow shows at any range.
4. A stun in the tell spoils the volley and leaves it open; the next volley still comes.
5. Barbs are ordinary enemy projectiles: flares soak them, they hurt by the damage scale, they draw in the bolt instancing.

### Task 1: The role, the mix and the wave
- `ai.js` ROLE_STATS.barbshell; `run.js` CREATURES wrecks and belt entries from 3, WAVE_CAP barbshell 2; `world.js` POINTS 220.
- Tests: roleMix shares (wrecks 0.12, belt 0.08 from sector 3; none in sector 2), other creatures keep theirs; a planned wave holds at most two.

### Task 2: The perch
- `world.js` findPerch (hulk spheres and rocks ≥ PERCH_ROCK, PERCH_RANGE from the player, the mouth toward them, clear of other obstacles and other barbshells); spawnGroup clamps one there, else spawns it loose; `anchored` holds a clamped one; the surface's fliers leave it out (no perches on a surface).
- Tests: clamps to a big rock and to a hulk sphere, facing out, clear of the rest, held still; a small rock is no perch and it spawns loose; a surface never sends one.

### Task 3: How it fights
- `ai.js` the barbshell behaviour (shut SHELL_EVERY, tell SHELL_TELL, `act: 'volley'`, open SHELL_OPEN; opens only with the player visible within SHELL_RANGE on its open side; loose, it turns and drifts at them); INTERRUPTS (a stun in the tell spoils the volley, open).
- `world.js` the volley (BARB_COUNT barbs fanned across the player's path at their lead point, BARB_SPEED, BARB_DAMAGE × the damage scale); `hurt` applies SHELL_TAKES while shut and unbreached, its hit reading weak.
- Tests: 25% shut, full open, full breached, kinetic ×1.5 open; the cycle and its timings; never opens behind or beyond 500; barbs hurt by the scale; flares soak barbs; a broken rock sets it loose and it still fights; a stun in the tell.

### Task 4: Drawing, colour, encounters, docs
- `shipplan.js` barbshellDesign (two valves, the upper `hinged`, glowing flesh within, a gun point at the mouth), radius; `parts.js` / `ships.js` hinged parts on a lid group, `setLid`; `view.js` LOOKS.barbshell; `effects.js` the barb look; palettes red; `hud.js` its arrow at any range, danger in the tell; encounters Creatures + barbshell and its entry; CHANGELOG, README, spec Built notes.
