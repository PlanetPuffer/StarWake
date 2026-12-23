# A smoother jump between sectors

The owner (2026-12-23): "when we are in hyperspace going into a new sector, the transition doesn't feel very smooth."
Tier: full. The brief is the design; the rulings are under Built.

What is wrong, measured with `tests/tools/jumpframes.mjs` (High, 1728x1000 at ratio 2): the tunnel comes in one frame,
and choosing a card stops the picture for 67 to 150 ms (3 to 13 frames at 60 a second) and cuts. Most of it is shaders:
the old sector is thrown away before the new one is made, so every program is compiled again at every jump (about 25 ms
of the page and 40 of the GPU), then the first draw uploads the sector (12 and 12).

1. `src/render/view.js`: a view has a scene of its own and is made in steps (`buildView`, a generator), so the next
   sector is built while the last still draws the tunnel, and shares its programs. `createView` stays, in one go.
2. `src/render/warmup.js`: compile it part by part, wait for the GPU without blocking, then draw it part by part into a
   corner of the frame, so nothing is left for the first frame.
3. `src/render/jump.js`: the transition: its timings (`JUMP`), its phases, the work done a few milliseconds a frame, and
   how it looks as pure numbers (`jumpLook`). `warptunnel.js` gains a mouth of light and a cover; `starstreaks.js` is new.
4. `src/main.js`: a mode of its own (`jump`) while no sector can be flown; the run and the sim change together as the
   new sector takes the screen, so a run banked on leaving the page is never half one and half the other.
5. The launch from the dock uses the same way out; reduced motion gets a plain fade.
6. Measures: `jumpframes.mjs`, `npm run shot -- jump`, `gpuframe` on the tunnel, `simtrace` against main.

Tests first: `tests/jump.test.js`, `tests/warmup.test.js`, `tests/warptunnel.test.js`.
