# Bosses 2: the leviathan reworked Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The leviathan lands real hits on a player who doesn't dodge, and still lets one who dodges come through. Its
charge leads the player and lasts longer; its head spits slow acid globs that can be shot down or outrun; it leaves an
acid cloud behind it that eats a player who follows it; its body hurts to fly into; and in its last phase it coils
round the player in a tight boosted circle. Its health is unchanged. A node harness flies three scripted pilots past it and
holds them inside the spec's bands.

**Architecture:** The AI (`leviathan` in `ai.js`) gains the lead on its charge, a spit timer (`act: 'spit'`) and, in
the phase with a `coil`, a tight boosted circle round the player at its phase's range, flown by a faster-turning flight
(`flightOf`). The world fires the spit as globs, a new kind of enemy
ordnance (`glob`) that flies straight and hits as a flak shell's fuse does, brought down by the player's bolts and
blasts, never by flares; it hurts the player when a body segment touches them; and it lays the cloud. The cloud is its
own small pool (`src/sim/cloud.js`, as `ordnance.js` is): puffs laid along the head's path every `CLOUD_STEP`, each
shrinking over `CLOUD_LIFE`, the oldest going first when full; the world drains the player while inside one. The view
draws the globs in `render/ordnance.js` and the puffs in a new `render/cloud.js`, one InstancedMesh each, both from
`actors.js`, so the game and the encounters show draw them alike.

**Spec:** `docs/superpowers/specs/2026-11-24-bosses-rework-design.md`: "What the code does today" (the leviathan),
Goals 1, 2, 4, 5, the anti-goals, Constraints, "The leviathan (PR 2)", "The harness", "The bands, leviathan",
Delivery 2, "Left to the builder", and calls 6–9.

## Global Constraints

- Health and phase thresholds unchanged: hull 1600, no shield, nodes 120, 60% and 30%.
- Every new damage multiplies by `sim.difficulty.damage`.
- The sim stays deterministic: no new random draws (the spit's timer starts at a set value, the fan is fixed).
- Draw cost: the leviathan stays 17 ships; globs (at most `MAX_GLOBS` alive) and puffs (`MAX_PUFFS`) are one
  InstancedMesh each.
- Starting numbers (tuned to the bands, settled values recorded in the spec's Built section): `STRIKE_TIME` 6;
  spit every 6, 5, 4 s within 500, 5 globs at 80, life 6, 10 each, `MAX_GLOBS` 16; a puff every 20 of travel, 18
  across, 4 s, 12 a second, `MAX_PUFFS` 48; a body hit 12, shove 30, once a second a segment; the coil about 70 out,
  turning at about 1.6 rad/s, for about 6 s.
- No new sounds: the spit reuses the acid spray's cue, a body hit the hit sound.
- CHANGELOG `[Unreleased]`; semver minor, recommended in the PR body only.

## Rulings (the builder's, inside the spec's latitude)

- **The follower** sits about 20 behind the leviathan's last segment, on the path its head flew (as the spec has it).
  The boss's trail only reaches its tail, so the pilot keeps the path it watched the head fly.
- **The coil's time is its cooldown:** phase 3's cooldown becomes 6 s (from 4.5), and its `range` is the coil's ring
  (70; it no longer weaves there, so the weave's range is unused). The whole phase flies by the coil's flight
  (`COIL_FLIGHT`: turning at `COIL_TURN`, its path following its nose faster, its boost never running out), its charges
  from the coil included: at its usual 0.85 rad/s a charge from 80 out swings wide and misses.
- **Both leads track the player's turn** (`leadCurve`, with the turn read from their ship's rotation, so a shove reads
  as none): the spec has
  `leadTarget`. Against a player circling at the coil's range a straight lead misses by its circle's bend.
- **Its flight is steered onto its aim, not its nose** (`onto`): its velocity trails its nose as it turns, so a charge
  that only pointed its nose at the lead passed 25 to 60 off.
- **The coil band as written is met with nothing:** a drifter loses no hull to the body or cloud in phase 2 (it fights
  from the side), so "at least as much in phase 3" holds near zero. Kept as the spec wrote it, and reported.
- **Globs are the player's only:** the cloud drains the player (as acid, no shove). Globs, being enemy ordnance, hit
  the wing as any enemy ordnance does.
- **The boss's globs and cloud go with it** when it dies, as an ovarch's eggs do.

## Review Focus

1. Determinism and isolation: no new draws on the sim's streams; the cloud and globs are bounded and cleared when the
   boss goes; nothing of another boss changes.
2. The globs: hit the player (and wing) once, fly straight, are shot down by the player's bolts and blasts, never
   taken by flares, never more than `MAX_GLOBS` alive.
3. The cloud: laid only along the head's path, every `CLOUD_STEP` of travel at any frame rate, oldest first when
   full, its reach shrinking as it fades, draining the player once a step however many puffs overlap.
4. The body: hurts once a second a segment, the head's touch outside a charge only nudges, the hulk still has the
   last word over the shove.
5. The charge leads at the intercept and lasts up to `STRIKE_TIME`; the coil circles the player at its phase's range
   and ends in a charge; the phase-3 spores still shed.
6. The harness measures what it claims (damage before the shield and hull lost, by source), its pilots fly as the
   spec says, and its bands are the spec's.
7. The encounters show stages the leviathan at every variant and shows its acid.

### Task 1: The harness, watched failing

- `tests/fightkit.js`: the fight (an empty arena at `difficulty(3)`, a stock Wayfarer with its hull deepened, the
  boss's hull held in each phase), the tally (a proxy on the player's damage counts every loss, put to the step's
  source by its events: bite, glob, body, cloud, other) and the table printer.
- `tests/leviathanfight.test.js`: the strafer, the ace and the follower; 60 s a phase over six seeds; the four bands.
- Run against today's leviathan and record the numbers (the strafer, follower and coil bands fail).

### Task 2: The leading, longer charge

- `ai.js` `leviathan`: in a charge it steers at `leadTarget` at its boost speed (its position if none), boosting
  within `STRIKE_CONE` of that; `STRIKE_TIME` 6.
- Tests: a charge at a crossing player turns toward their intercept, not their position; it lasts up to 6 s.

### Task 3: The spit and the globs

- `boss.js` the phases' `spit` (6, 5, 4); `ai.js` the spit timer (`act: 'spit'`, within `SPIT_REACH`, not in a step
  a charge starts); `world.js` `spit` (a fan of `GLOB_FAN` globs across the lead point, under `MAX_GLOBS`), the
  `glob` ordnance kind (straight, fused at `GLOB_RADIUS`, shot by bolts and blasts, not soaked by flares, gone with
  the boss); `ordnance.js` docs.
- Tests: the timer by phase and reach; the fan leads a moving player; a glob hits once for 10 × the scale; shot down
  by a bolt and a blast; flares leave it be; the cap; gone with the boss.

### Task 4: The cloud

- `src/sim/cloud.js` (`createCloud`): `trace(pos)`, `step(dt)`, `touches(pos, radius)`, `forEachActive`, `clear()`.
  `world.js`: `sim.cloud`, traced by the leviathan's head each step, cleared when it spawns and dies; the player
  drained `CLOUD_DPS` × the scale × dt while touching any puff.
- Tests: puffs every `CLOUD_STEP` regardless of step size; they shrink and fade by `CLOUD_LIFE`; the oldest goes when
  full; the drain once a step, no shove; nothing laid without a leviathan.

### Task 5: The body hurts

- `world.js` `collideTerrain`: a segment the player touches hurts `BODY_DAMAGE` × the scale and shoves them out at
  `BODY_SHOVE`, once each `BODY_REST` a segment; the head's touch stays a nudge.
- Tests: replace "the body nudges the player aside without hurting them"; once a second a segment; the head nudges.

### Task 6: The coil

- `boss.js` phase 3 `cooldown` 6, `range` 70, `coil: true`; `ai.js`: while coiling (`mode: 'coil'`) it boosts round
  the player at the phase's range (the player's velocity plus a closing speed and the speed round them its boost
  leaves), the phase flown by `COIL_FLIGHT` (`flightOf`, which the world's enemy flight step uses); at its end the
  charge.
- Tests: it boosts round a still player at its range and charges at the cooldown; the coil's flight through the phase,
  its charges included; the phase cooldowns test updated; spores still shed.

### Task 7: Tune to the bands

- Run the harness, tune the "about" numbers until every band holds, record before and after.

### Task 8: Drawing, the show, words and docs

- `render/ordnance.js` globs; `render/cloud.js` puffs; `actors.js` both, the `spit` event's droplets; `main.js` the
  `spit` and body-hit cues and phase 3's note; `encounterfacts.js` the leviathan's description and tip; the show test
  (every variant spits and lays a cloud; `spit` is an act); CHANGELOG; the spec's "Built: PR 2"; backlog.
