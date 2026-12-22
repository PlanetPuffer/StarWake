# City look PR 1: structure

Spec: `../specs/2026-12-07-city-look-design.md` §1 to §5, §8, §10. Test-first where the sim moves.

1. `gen/city.js`: the city plan, neighbourhood uses, heights; `planRails`. Tests: `tests/city.test.js`.
2. `gen/formations.js`: spheres for spire, bridge, stepped, vault, hull. Tests: `tests/render-pure.test.js`.
3. `gen/convoys.js`: the city train rides a rail line to its station. Tests: `tests/convoys.test.js`.
4. `render/`: shapes, facades, small detail, palettes, Tab+L. Tests: `tests/citylook.test.js`.
5. Harness: surfacefight, planet sector, siteclear, domeclear; `tests/cityperf.test.js`, `bench/step.mjs`.
6. Pictures (`npm run shot -- citylook`), GPU times, Built section, review, PR.
