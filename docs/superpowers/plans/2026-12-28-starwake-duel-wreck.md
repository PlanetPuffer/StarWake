# The Starwake duel: the breaking wreck

Spec: `docs/superpowers/specs/2026-12-27-starwake-boss-design.md`, "The duel, step 3, the breaking wreck". Test first at each step.

1. The sim (`src/sim/starwakewreck.js`): the arcs come apart, six in corners; needle and thread, gap by gap; the wound; the way out.
2. The fight (`starwakefight.js`): its flight among the pieces, the needle's turn with the dash, the start from a dead Gate.
3. The look and sound (`src/render/starwakethread.js`, `main.js`): thread, knots, the torn jump, the mending bar.
4. Checks: `tests/starwakewreck.test.js`, balance (`starwakefight` on GitHub), a hitch check, `gpuframe`, the film (`scripts/film/scenes/starwake-wreck.mjs`).
