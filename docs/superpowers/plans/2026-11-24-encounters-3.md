# Encounters 3: the show on screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Encounters tab shows the chosen variant in action: PR 2's staged show, drawn live in the dock's preview by the game's own renderers, with a camera per section, a patch of real ground under a ground entry, a phase stepper for bosses, and a lifecycle that runs the show only while it is seen. The still model's code goes.

**Architecture:** `src/render/actors.js` is cut out of `view.js`: `createActors(sim, root)` owns everything that mirrors the sim's actors (the ships and their looks, effects, ordnance, drone, flares, breach marks, aim lines, sites, domes) and the events they draw. `createView` composes it with the world, landmark, hazards, gate, pickups, streaks, warp tunnel and chase camera, and the game draws as before. `src/render/show.js` composes the same actors on a scene of its own (plus the rocks of a bare field, and a ground patch from `surface.js`'s chunk builder), steps the show at a fixed 1/60 s through `advanceAccumulator` (at most 2 a frame), frames it, and restages it when it ends. The preview gains `play(make)`: it draws the scene the made show brings, in place of its pivot, with its own renderer, sizing, loop and context handling.

**Spec:** `docs/superpowers/specs/2026-11-24-encounters-show-design.md`: "The show" (Framing, Bosses: phases, Lifecycle, Isolation, Mid-run, Frame cost), "Render reuse: the seam", Delivery item 3; calls 8–10, 12–14.

## Global Constraints

- **The game draws exactly as before.** The split is a move of code: the same objects, built in the same order, posed and drawn in the same order within a frame. A characterization harness (outside the repo) hashes `createView`'s scene over scripted fights (nine shows and two real sectors, a surface with sites and domes among them, and the warp) before and after the split; the hashes must match.
- **The seam** (another session's allies draw through the ships' spawn events): ships come and go only through `spawn` and `despawn`, both in `actors.js`; nothing per role outside its `LOOKS`.
- **The show never touches the run:** its sim is PR 2's, its events are drained and drawn by its own actors and go nowhere else; it draws through the preview's renderer, scene and camera, never `gfx`.
- **Cameras** *(spec, call 8)*: fliers a smoothed pair camera turning slowly round (the preview's `TURN_SPEED`); bosses the game's chase camera behind the stand-in at the game's field of view; ground a fixed three-quarter view over a patch of real terrain whose edge fades out; every camera opens close on the encounter, orbiting, for `OPENING`, then eases out.
- **Lifecycle** *(call 10)*: restaged from the same seed when `ended` (`SHOW_LOOP`, or `SHOW_GAP` after a self-ending act) and on a change of entry, variant, phase, ship or loadout; running only while the dock is open on Encounters with an entry, and the preview has a size and a live context; disposed on leaving the tab or closing the dock; staged afresh on a restored context.
- **Frame cost** *(call 13)*: at most 2 steps a frame; shaders compiled when a show is staged (`renderer.compile`); no bloom. Step and render times and draw calls recorded in the PR for the three heaviest entries.
- **Deleted:** `encountermodel.js`, the preview's `showModel` and `userData.animate` hook, `partPoses` (only the still model called it) and their tests.
- **CHANGELOG** `[Unreleased]` under Added. Semver: minor, recommended in the PR, no version file edited.

## Review Focus

1. **The split is faithful:** nothing in `view.js`'s drawing reordered, dropped or doubled; `dispose` frees what it did; the warp still hides all but the player and the lights.
2. **The seam** is clean for a session adding ships: spawn and despawn in one place, the player looks applying to any player ship.
3. **The show's lifecycle:** no leak across restages, tab changes, dock closes and context loss; no show runs unseen; a restage is the same scene.
4. **The cameras** frame what the spec says for every section, including a group that empties (a rammer gone up) and a boss far bigger than the stand-in.
5. **Dead code:** nothing of the still model left, no unused import or export.

### Task 1: The actors seam
- [ ] Characterization hashes of `createView` taken on main (scratchpad harness).
- [ ] Tests first (`tests/actors.test.js`): the player is drawn at once; an enemy arrives by its `spawn` event and goes by its `despawn`; `sync` returns the events it drained; `poseOf` is the interpolated pose; `dispose` leaves the root empty.
- [ ] `src/render/actors.js`; `view.js` composes it; the hashes match.

### Task 2: The show on screen
- [ ] Tests first: `surface.js`'s `groundPatch` lies on the terrain and covers its disc (`tests/surface.test.js`); `tests/showview.test.js`: every encounter's show draws in node; the pair camera keeps the encounter in view and opens close on it; the boss camera rides behind the stand-in; the ground camera looks down on the target; a frame steps at most twice; an ended show restages to the same scene; `dispose` empties the scene; the no-WebGL preview's `play` makes nothing (`tests/preview.test.js`).
- [ ] `src/render/show.js`, `groundPatch` in `surface.js`, the preview's `play`.

### Task 3: The tab
- [ ] Tests first (`tests/dock.test.js`): the phase stepper's model (three phases for a boss, none for anything else).
- [ ] `dock.js`: the show in place of the still model, the phase stepper under the bar, disposed on leaving the tab or closing the dock. CSS for the stepper.
- [ ] Delete `encountermodel.js`, `showModel`, the `animate` hook, `partPoses` and their tests.

### Task 4: Check and hand-off
- [ ] Browser check on the built `dist/` (a dart, a flak tower, a carrier, the ovarch; a screenshot; the frame costs), and the game in play.
- [ ] The spec's "Built: PR 3": new rulings and the frame costs. CHANGELOG. Full suite twice (before the review and after its fixes); deferred minors in `docs/backlog.md` under "Encounters, part 3".
