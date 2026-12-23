# Bloom incursions PR 1: plan

Spec: `docs/superpowers/specs/2026-12-07-bloom-incursion-design.md`.

1. Route (`territory.js`, `run.js`): `BLOOM_SPACE` goes (always on); unaligned map with borders against the Bloom and
   incursions out of open space; a draw of incursions only has its last card redrawn on a stream of its own.
2. Sizing (`run.js INCURSION_WAVES`, `BLOOM_FIELD`): searched per pilot against every band (`tests/tools/incursion.mjs`).
3. Pay and standing x1.5 (`world.js` payClear and the capital's pay, `run.js` standingGained).
4. Card, map tag, Encounters line (`routemodel.js`, `route.js`, `frontmapmodel.js`, `encounterfacts.js`).
5. Harness: the incursion's bands for every pilot and flight in `tests/curve.test.js`; route-wide figures count none.
6. Shot scenario `incursion`, docs, changelog fragment, review.
