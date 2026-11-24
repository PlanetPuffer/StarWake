# Space 3a: the needlefin shoal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The first of the three Space creatures. A shoal of six small fins circles the player, bunches and streams through them, and flares lure and burn the fins.

**Architecture:** `needlefin` is a creature role. A shoal is one wave group that spawns whole (SHOAL_SIZE fins) and shares one shoal state: its mode, timer and anchor, held on every fin's `ai.shoal`. Each fin counts FIN_SHARE (1/3) toward MAX_ENEMIES, so a shoal takes the room of two ships. Fins draw as one InstancedMesh, not a ship each.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, the "Three creatures (PR 3)" needlefin rows. *Ruling: PR 3 is split into 3a (needlefin), 3b (veilwing) and 3c (barbshell), each its own PR, so each gets its own review.*

## Global Constraints

- needlefin: class creature, hull 8, 30 points each, ×6 a shoal. Environments: ringed 0.12, corona 0.08. From sector 2. Wave cap 1 shoal; counts 3 toward a wave's size (WAVE_WEIGHT). Colour amber.
- Behaviour: circles about 150 out; every ~5 s it bunches into a ball (tell: ball tightens, fins glint together, ~0.8 s) then streams through the player in a line. Each fin that touches nips for 4 × the damage scale, once a run, and flies on.
- Flares lure and burn fins, one flare per fin, as with leeches and spores.
- At most 2 shoals alive anywhere.

## Review Focus

1. A shoal spawns whole or not at all, and never crowds a wave out (FIN_SHARE under MAX_ENEMIES).
2. The shoal state survives fins dying: the run still happens with one fin left, and a lone fin never stalls a wave.
3. A lured fin leaves the shoal's formation and burns on the flare; the rest carry on.
4. The per-creature `from`: CREATURES entries gain a sector floor without shifting the existing creatures' shares before it.
5. The kill feed and encounters count each fin; the shoal's points are 30 a fin.

### Task 1: The role, the mix and the wave
- `ai.js` ROLE_STATS.needlefin; `run.js` CREATURES entries with `from`, WAVE_CAP needlefin 1 (a shoal group), WAVE_WEIGHT needlefin 3; `world.js` POINTS 30, spawnGroup spawning SHOAL_SIZE for a needlefin, FIN_SHARE in freeEnemies, MAX_SHOALS 2.
- Tests: roleMix shares (ringed 0.12, corona 0.08 from sector 2; none in sector 1); a planned wave holds at most one shoal, weighing 3; the director spawns a shoal whole and only with room for it; a third shoal waits while two live.

### Task 2: How a shoal fights
- `ai.js` needlefin behaviour on a shared `ai.shoal` {mode: 'circle'|'bunch'|'run', timer, center}: circling SHOAL_RANGE 150 round the player, SHOAL_EVERY 5 s, SHOAL_TELL 0.8 s bunching, then the run; `world.js` the nip (FIN_NIP 4 × damage scale, once a fin a run) in stepCreatures.
- Tests: circling fins stay 100–200 out; the run follows the tell; a fin touching the player nips once a run; a shoal of one still runs.

### Task 3: Flares
- `world.js` lurable() and burnOnLure() include needlefins.
- Tests: a flare lures one fin out of the shoal and burns it; the rest keep circling.

### Task 4: Drawing, colour, encounters, docs
- `render/` fins as one InstancedMesh (skipped by the ship meshes); palettes amber; encounters Creatures + needlefin, entry and model; CHANGELOG, README, spec Built notes.
