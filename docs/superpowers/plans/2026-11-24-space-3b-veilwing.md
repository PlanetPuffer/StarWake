# Space 3b: the veilwing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The second Space creature. A broad glider that flies veiled (half visible, never targeted, no edge arrow) to the player's rear quarter, shows itself, rakes across them and veils again; the EMP, coming close and any hit unveil it.

**Architecture:** `veilwing` is a creature role whose ships start `hidden`, as a dormant mimic does, but it flies while hidden. Its AI cycles glide → tell → rake → glide on its own `ai.mode` and `ai.timer`; its `ai.shown` counts the seconds it must stay unveiled. The world sets `hidden` from those each step (veiled only while gliding with nothing left of `shown`), lands the rake, and reveals it on the EMP, on a hit and within VEIL_NEAR. "Held still while hidden" moves from `hidden` to a mimic's dormancy, so a veiled veilwing still flies and pulls up.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, the "Three creatures (PR 3)" veilwing rows.

## Global Constraints

- veilwing: class creature, hull 140, 260 points. Environments: nebula 0.10, corona 0.06. From sector 4. Wave cap 1. Colour amber.
- Veiled, it is never targeted and has no edge arrow, but is drawn half visible (a shimmer and a faint rim).
- It glides to the player's rear quarter; every ~8 s it shows fully, markings flaring ~0.7 s (the tell), rakes across them for 22 and a shove (times the damage scale), then veils again 3 s later. It always strikes within 12 s of veiling.
- The EMP unveils and stuns it; coming within 90 unveils it; any blast that catches it (flak, mines, the nova) unveils it. Unveiled so, it stays targetable for 6 s.
- One ship with a shimmer material: no extra render pass, no refraction target.

## Review Focus

1. A veilwing that veils while it is the player's target drops off the lock, and is never picked while veiled.
2. The rake hits once a pass, and a stun (the EMP) ends a tell or rake without stalling its clock: the next strike still comes.
3. A veiled veilwing is not "anchored": it flies, and on a surface it pulls up like any flier.
4. The mimic keeps every behaviour it had (dormant hold, wake on hit, EMP, proximity, 30 s).
5. The shimmer never leaves a veilwing see-through once it has shown itself.

### Task 1: The role, the mix and the wave
- `ai.js` ROLE_STATS.veilwing (`veiled: true`); `run.js` CREATURES nebula and corona entries from 4, WAVE_CAP veilwing 1; `world.js` POINTS 260, addEnemy starts a `veiled` role hidden.
- Tests: roleMix shares (nebula 0.10, corona 0.06 from sector 4; none in sector 3), other creatures keep theirs; a planned wave holds at most one.

### Task 2: How it fights
- `ai.js` the veilwing behaviour: glide (to the rear quarter, VEIL_EVERY 8 s from the end of its last rake), tell (VEIL_TELL 0.7 s), rake (RAKE_TIME, boosting at the player along its path, as a needlefin runs); a stun interrupts a tell or rake back to glide, keeping the clock. A shared `dormant(ship)` for the mimic's hold.
- `world.js` stepCreatures: `shown` runs down, VEIL_NEAR 90 reveals, the rake lands once (22 × damage scale, shoved), `hidden` set from mode and `shown`; REVEALS dispatch on hurt and EMP (a mimic wakes; a veilwing shows for VEIL_EXPOSE 6 s); a hidden target drops off the lock.
- Tests: veiled at spawn, never targeted, flies to the rear quarter; strikes within 12 s of veiling, shown through the tell, hits once for 22 and shoves; veils 3 s after; EMP, a flak burst, a bolt and proximity unveil it for 6 s; a lock drops when it veils; the mimic's tests unchanged.

### Task 3: Drawing, colour, encounters, docs
- `shipplan.js` veilwingDesign (wings twice the body's length), radius; `view.js` LOOKS.veilwing (the cloak shimmer while veiled, markings flaring in the tell); palettes amber; encounters Creatures + veilwing and its entry; CHANGELOG, README, spec Built notes.
