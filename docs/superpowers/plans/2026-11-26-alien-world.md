# The alien world Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A seventh planet biome, `alien`, on the existing surface system: living violet and deep-green ground with glowing
aqua veins, spore weather, towering growths in place of rock spires, a half-swallowed wreck as its landmark and overgrown
ruins, and two ground creatures (the rooted spitter and the hatching sac) standing where flak guns and hives stand.

**Architecture:** The biome follows the city's precedent: it is in `BIOMES` but not in `WILDS`, so no existing draw
(scenic planets, descent planets) shifts; a planet sector's descent planet becomes an alien world from a fork of its own
(`'alien'`), after the city's draw, which keeps its own odds pinned. Everything else is per-biome table entries in the
existing modules (terrain, overlays, formations, props, landmarks, weather, ground detail, bodies). The two creatures are
new roles with the flak gun's and the hive's numbers and AI, `class: 'creature'`, swapped in by `planSites` on an alien
world.

**Tech Stack:** Three.js 0.170, ES modules, esbuild, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §6 (only §6; the Bloom pilot's descent is out).

## Global Constraints

- Deterministic: every new draw on its own forked stream (`createRng(seed).fork(label)`).
- Every existing biome's draws unchanged: `WILDS` keeps its five, the city's odds stay 1/6.
- Same mechanics and numbers for the spitter as the flak gun, for the sac as the hive; both `class: 'creature'`.
- No import cycles (`tests/imports.test.js`); sim and gen stay node-testable.
- Keep `world.js`/`ai.js` edits small and local (other sessions are in them).
- Original look, nothing recreating an existing franchise's alien worlds.
- Hold the surface frame rate at default quality (measure with the perf overlay before and after).

## Review Focus

- The debug biome cycle (`L`, `nextBiome`) reaching the alien world before and after `CITY_FROM`: it must be in the cycle at any sector.
- An alien world whose site has a hive role from a creature-less mix: the sac must still stand (the alien world always counts creatures).
- The Encounters "where found" lines for the spitter and sac must name the alien world, not "every planet".
- A descent planet drawn as a city must stay a city (the alien draw never overrides it).
- The ground detail's crust generalised for veins must leave lava's look bit-for-bit (same colour, same fade height).

---

### Task 1: The biome and where it appears

**Files:** Modify `src/gen/terrain.js`, `src/gen/scene.js`, `src/render/surface.js` (BANDS), `src/render/bodies.js`
(PLANET_TYPES, ATMOSPHERE, type 7 shader branch), `src/sim/hazards.js` (none for alien); Test `tests/alien.test.js`.

- [ ] Tests: `BIOMES` includes `'alien'`, `WILDS` does not; `planSurface(s, 'alien')` has no liquid; heights finite over
  the arena; `planSector` with `descent` gives `type: 'alien'` for some seeds at about `ALIEN_ODDS` (1/10, ±0.03 over 2000
  seeds) from `ALIEN_FROM` (= PLANET_FROM, 3); a seed whose descent planet is not alien is deep-equal to the plan before
  (compare against a city/wilds-only reference: every non-alien planet's fields unchanged); a city draw is never
  replaced; `nextBiome` includes alien at sector 1 and 9.
- [ ] Implement: `BIOME.alien` (mean 40, ground palettes violet/deep green, skies of dusky teal and violet), `SHAPES.alien`
  (rolling lobed mounds: two fbm layers plus a ridged swell); `CITY_ODDS = 1/6` replaces `1 / BIOMES.length`;
  `ALIEN_ODDS`, `ALIEN_FROM` exported from scene.js; bodies type 7: violet/green land with glowing aqua veins.
- [ ] Commit.

### Task 2: Ground look: veins, palettes, overlays

**Files:** `src/render/grounddetail.js` (crust gains `color`, `reach`, `pulse`), `src/gen/overlays.js` (alien bands:
ruins 2/3, craters 1); Test `tests/grounddetail.test.js`, `tests/overlays.test.js` additions.

- [ ] Tests: `GROUND_DETAIL.alien.crust` exists with aqua colour; lava's `uCrust`/`uCrustColor` values are as before;
  alien overlay is ruins or craters only.
- [ ] Implement; commit.

### Task 3: Growths, small props and the landmark

**Files:** `src/gen/formations.js` (`FORMATIONS.alien: ['stalk grove', 'polyp bed']`), `src/gen/props.js`
(`PROP_KINDS.alien`), `src/render/props.js` (tones), `src/gen/landmarks.js` (`alien: 'swallowed'`: the wreck sunk
deeper, flesh tendrils arched over it), `src/render/landmarks.js` (a wreck with bars draws both); Tests
`tests/formations.test.js`/`tests/landmarks.test.js` loop over the biomes already; add alien assertions to `alien.test.js`.

- [ ] Tests: an alien map's formations' anchors are `stalk` (height ≥ 110) or `polyp`; the landmark is `swallowed`, has a
  wreck and bars, every tendril's foot under the ground.
- [ ] Implement; commit.

### Task 4: Spore weather

**Files:** `src/render/weather.js` (`WEATHER.alien`: mote 'spores', additive, rising slowly, swaying wide); test in
`tests/weather.test.js` if it lists the biomes (the table must cover every biome).

- [ ] Implement; commit.

### Task 5: The ground creatures

**Files:** `src/sim/ai.js` (ROLE_STATS `spitter` = flak's numbers, class creature, creature: true; `sac` = hive's;
dispatch and initial ai state), `src/sim/world.js` (POINTS; `groundRoles` counts creatures on an alien world),
`src/gen/sites.js` (`GROUND_CREATURES = { flak: 'spitter', hive: 'sac' }` swapped for targets and guards on an alien
world; every alien site a nest), `src/gen/shipplan.js` (spitterDesign with a FLAK_MOUNT pivot, sacDesign, radii),
`src/render/actors.js` (sac breathes as the hive), `src/sim/encounters.js` + `encounterfacts.js` (entries, found on alien
worlds); Test `tests/alien.test.js`.

- [ ] Tests: on an alien surface in a run, no `flak` or `hive` ground targets stand, and `spitter`/`sac` do (sector 9);
  spitter stats equal flak's but class; sac stats equal hive's; a spitter fires at a player above it as a flak gun does
  (same shot count over 5 s as a flak gun in the same spot); a sac sends spores; Encounters entries exist and the
  found line names alien worlds.
- [ ] Implement; commit.

### Task 6: Verify, measure, document

- [ ] Full suite; browser check on port 5194 (debug keys to an alien surface); perf overlay numbers on a rocky surface
  and an alien surface at default quality, before (main) and after.
- [ ] Spec "Built: the alien world" section, CHANGELOG, README planet list; review; PR; merge.
