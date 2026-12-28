# The Starwake duel: the constellation's window

Spec: `docs/superpowers/specs/2026-12-27-starwake-boss-design.md`, "The duel, step 2, the window". Test first at each step.

1. The sim (`src/sim/starwakewindow.js`, the wheel in `starwakestars.js`): two of the three bosses a duel, in round 5; each boss's shot and the way out of it, flown by the scripted hands.
2. The look (`src/render/starwakewindow.js`): the other sky cut off at the rim, both bosses built in slices and drawn once unseen.
3. Sound: each boss's own warning and shot; the violet chaser's beat, under every warning (`src/audio/roadear.js`, `sheet.js`).
4. Checks: the frame's cost (`gpuframe`), balance (`starwakefight` on GitHub), loudness (`soundcheck`), the film (`scripts/film/scenes/starwake-window.mjs`).
