# Bosses 1: the dreadnought reworked — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** The dreadnought lands hits on a player who drifts and still lets one who dodges come through. Its beam
tracks the player at a capped speed across its line, from the charge through the last pass. Four broadside batteries
on its flanks fire bolt volleys at a player on their flank. From phase 2 it launches salvos of three homing missiles,
and in phase 3 its arc widens. Its health is unchanged.

**Architecture:**
- **The beam:** `dreadnought` in `ai.js` turns `ai.center` toward the player by at most `BEAM_TRACK / d · dt` each
  step while it charges and sweeps, then makes `ai.arcAxis` square to it again. The arc's width comes from the phase
  (`arc` in `BOSS_PHASES.dreadnought`) in place of the fixed `BEAM_ARC`.
- **The batteries:** a new boss-part role, `broadside`: `ROLE_STATS`, `POINTS`, `ROLE_RADIUS`, a design with two
  looks in `shipplan.js`, and four `broadside` mounts in `dreadnoughtDesign`, after the vents so the other parts'
  looks are unchanged.
  - `boss.js`: the mount kind is upright and seated like a turret, and `pin` turns it along its aim.
  - `ai.js`: a `broadside` behaviour is `gun` within `BROADSIDE_RANGE` and its mount's cone (0.5), gated by a volley
    clock that holds `fire` for a volley's worth of shots, then rests, both scaled by the host's phase `fire`.
- **The salvos:** the dreadnought plan gains `guns`, three tubes along its spine, so the world's existing
  `launchEnemyMissiles` fires one from each. The AI's `salvo` clock (`salvo` in the phase table, Infinity in phase 1)
  returns `act: 'launch'`. A salvo due on a step the charge starts goes the step after.

**Spec:** `docs/superpowers/specs/2026-11-24-bosses-rework-design.md`: "The dreadnought (PR 1)", "The harness", the
dreadnought's bands, Constraints, Delivery item 1, and calls 1–5, 8 and 9.

## Global Constraints

- Health unchanged: the dreadnought's hull 1400, shield 150; the vents' 140/40; the guards' armour and tear.
- The beam: `BEAM_CHARGE` 2, `BEAM_SWEEP` 3, `BEAM_DAMAGE` 45 × the damage scale, one hurt a pass; rocks still stop it.
- The batteries: four, two a flank, armoured, about 120 hull, no shield, not guards. They fire within 60° of their
  flank, in volleys of standard enemy bolts.
- The salvos: phases 2 and 3 only, the standard enemy missile; the missile warning and flares work unchanged.
- Draw cost: 11 ships (hull, 4 turrets, 2 vents, 4 batteries), under the leviathan's 17.
- Seeds: the dreadnought's hull, turret and vent designs are unchanged for every look, since the battery look is drawn
  after them and the tubes and mounts draw nothing new.
- The Encounters tab: the variants double (two battery designs), and the show stages every one in every phase.
- Don't touch `src/ui/hud.js` (another session's). CHANGELOG `[Unreleased]`; the spec's "Built: PR 1"; deferred minors
  in `docs/backlog.md` under "Bosses rework, part 1". Semver: minor, said in the PR, not edited.

## Review Focus

1. The tracking: capped by `BEAM_TRACK / d`, through the charge and the sweep. The axis stays square to the centre
   (no NaN when the player is straight along it). The tell, the charge line, still shows where the sweep starts.
2. The batteries: the cone and range gate, the volley clock (a full volley, a rest, faster by phase, the rest held
   while it can't fire), aimed along its barrels, and never a guard.
3. The salvos: the phase gating, one act a step with the charge, and missiles that the warning and flares treat as
   any other enemy missile's.
4. The harness models what the design says: the pilots, a bare field, the tallies (beam passes and hits, bolts,
   missiles), and the bands as written.
5. Nothing else changes: the other bosses' plans and looks, the dreadnought's other designs, and the show's staging.

### Task 1: The harness, watched failing
- `tests/fightkit.js`: `fight`, `averaged`, `PILOTS` (the strafer and the ace), `FIGHT_SECTORS`.
  `tests/dreadnoughtfight.test.js`: the table and the six bands.
- Run it on today's dreadnought: the strafer bands fail. Record the table for the PR.

### Task 2: The tracking beam
- `boss.js`: `BEAM_TRACK`; `arc` in the dreadnought's phases (80°, 80°, about 120°); `BEAM_ARC` goes.
  `ai.js` `dreadnought`: tracking in the charge and the sweep; `aimAcross` reads the phase's arc.
- Tests (`dreadnought.test.js`): the old "aim holds through the charge" and "off the arc is missed" tests become the
  tracking rules (a player off the plane within the cap is followed; one moving faster than the cap across it gets
  away; the centre turns no more than the cap allows a step); the arc is the phase's.

### Task 3: The broadside batteries
- `shipplan.js`: `broadsideDesign` (two casemate looks, barrels as `guns`), its `ROLE_RADIUS`, and four mounts in
  `dreadnoughtDesign`. `boss.js`: SEAT, UPRIGHT and the aim in `pin`. `ai.js`: `ROLE_STATS.broadside`, its state, its
  behaviour. `world.js`: `POINTS`.
- Tests: the plan (four batteries, two a flank, facing out, clear of the hull's boxes, two designs); bossParts keeps
  the other parts' looks; a battery fires a volley at a player on its flank and none off it; the rest, faster by
  phase; destroying one doesn't tear the hull or lift the armour.

### Task 4: The salvos
- `shipplan.js`: the dreadnought's `guns` (three tubes on its spine). `boss.js`: `salvo` in the phases. `ai.js`: the
  salvo clock and the act.
- Tests: no salvo in phase 1; a salvo of three homing missiles in phase 2 and 3 on the clock; the warning lists them;
  flares lure them; a salvo due as the charge starts goes the step after.

### Task 5: Tune to the bands
- Adjust `BEAM_TRACK`, the volley and the salvo numbers within the design's "about"s until every band holds. Record
  each change and why.

### Task 6: Its look, its entry, the docs
- `actors.js` LOOKS: a battery's glow flares while it fires (a part wears its host's palette already).
- `encounterfacts.js`: the dreadnought's description and tip, and the `broadside` part's line. `encountervariants.js`:
  the part's noun. Variant counts in `encountervariants.test.js`; the show tests cover the doubled variants.
- `main.js` phase notes, if they no longer match. CHANGELOG, the spec's "Built: PR 1", the backlog.
