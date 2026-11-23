# Readable enemies Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every enemy type wears one light colour (engines, flames, glow parts) and a rim of it round its hull, so
enemies show against space and say what they are.

**Architecture:** The colour is data in `src/gen/palettes.js`, chosen by role when the sim picks a palette
(`addEnemy`) and when the Encounters tab builds its model, so the two always agree. The rim is a patch on the hull
materials in `src/render/ships.js`, on for any palette that carries a `rim` colour.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-readable-enemies-design.md` (part "Readable enemies").

## Global Constraints

- The groups, verbatim from the spec: red dart, strafer, gunboat; amber rammer, mimic; violet sniper; orange frigate,
  minelayer; green shielder; pale gold carrier, dreadnought and their parts, the leviathan and its parts; lime leech;
  pink jelly, spore. Ground targets (flak, generator, hive) unchanged.
- The colours stay clear of the player's light blue glows (`0x9fd8ff`, `0x8fe8ff`, `0x9ffff0`).
- The hull's body and accent paint stay picked per ship from the same rng draws as today, so every look seed keeps its
  body colours.
- Enemy bolts stay red; HUD markers unchanged.
- CRLF files: edit with the line-ending-preserving helper.

## Review Focus

1. **Determinism:** a look seed gives the same body, accent and dark colours as before; only the glow changes. Task 1
   tests the body is the same with and without a role.
2. **Boss parts:** turrets, hangar bays, vents, coils and nodes share their boss's palette (`carrier.test.js`), so they
   wear pale gold. Task 1 tests a carrier's palette is pale gold.
3. **Ground targets and the player:** no role colour, no rim. Task 1 and Task 2 test it.
4. **A cloaked or see-through hull:** the rim must not show through `setOpacity` below 1 brighter than the hull.
   Task 2 keeps the rim on the painted materials only, which `setOpacity` already fades.
5. **The Encounters preview** builds its model through the same palette call, so it shows the same colour. Task 1
   tests `encounterModel`'s palette glow.

---

### Task 1: A colour per type

**Files:**
- Modify: `src/gen/palettes.js`, `src/sim/world.js` (`addEnemy`), `src/render/encountermodel.js` (`shipModel`)
- Test: `tests/shipplan.test.js` (palettes live there), `tests/world.test.js`

**Interfaces:**
- Produces: `TYPE_COLORS` (group id → `{ hex, name, meaning }`), `typeColor(role) → { hex, name, meaning } | null`,
  `pickPalette(rng, faction, role?)` — with a role that has a type colour, `glow` and `rim` are that colour's hex.

- [ ] **Step 1: Write the failing tests** in `tests/shipplan.test.js`:
  - every role in the spec's groups maps to its group's colour; `flak`, `generator`, `hive`, `turret` (a part:
    its boss's palette), the player's ships map to `null`;
  - the eight colours are distinct, and each is at least 60 (RGB distance, 0–255 channels) from every player glow;
  - `pickPalette(createRng(s), 'raider', 'dart')` has `glow === rim === red`, and the same `body`, `accent`, `dark`
    as `pickPalette(createRng(s), 'raider')`, for seeds 0–19;
  - without a role, or with an uncoloured one, there is no `rim`.
  In `tests/world.test.js`: a spawned dart's `palette.glow` is red, a carrier's is pale gold.
- [ ] **Step 2: Run** `node --test tests/shipplan.test.js tests/world.test.js` — Expected: FAIL (`typeColor` missing).
- [ ] **Step 3: Implement** in `palettes.js`; pass the role in `addEnemy` and `shipModel`.
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** "Enemies: a light colour per type".

### Task 2: The rim

**Files:**
- Modify: `src/render/ships.js` (`materialsFor`)
- Test: `tests/render-pure.test.js` or a new `tests/rim.test.js`

**Interfaces:**
- Consumes: `palette.rim` (a hex) from Task 1.
- Produces: painted materials (`body`, `accent`, `patch`) with a fresnel rim added to the emitted light when the
  palette has `rim`; `RIM_STRENGTH` constant.

- [ ] **Step 1: Write the failing test:** for a palette with `rim`, `materialsFor`'s painted materials'
  `onBeforeCompile` on the real `THREE.ShaderLib.standard` shader adds a `uRim` uniform holding the colour times
  `RIM_STRENGTH`, declares it, and adds it to `totalEmissiveRadiance` after `#include <emissivemap_fragment>`,
  scaled by `1 - dot(normal, view)`; without `rim`, no patch. Export what the test needs (`materialsFor` or a
  `rimPatch(material, color)`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** One module-level patch function (one program for every rim material); the colour per
  material as its own uniform.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Browser:** tune `RIM_STRENGTH` and the colours against black space, a nebula and a planet's fog in
  tab-3; check darts, a frigate, a shielder, a carrier, leeches. Ledger what was seen.
- [ ] **Step 6: Commit** "Enemies: a rim of their colour".

### Task 3: The Encounters tab and the docs

**Files:**
- Modify: `src/ui/dock.js` (`drawEntry`), `src/index.template.html` (a swatch style), `CHANGELOG.md`, `README.md` if
  it describes enemy looks
- Test: `tests/dock.test.js` if the entry is built through the dock model; otherwise the browser check

- [ ] **Step 1:** An entry with a type colour shows a chip after its traits: a swatch of the colour, its name and
  meaning ("Red · shoots bolts at you"). Ground targets show none.
- [ ] **Step 2:** CHANGELOG `[Unreleased]`: edit the enemy-look lines in place.
- [ ] **Step 3: Run** `npm test` — Expected: all pass.
- [ ] **Step 4: Commit** "Encounters: each enemy's colour; docs".
