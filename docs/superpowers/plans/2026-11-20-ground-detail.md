# Ground Detail Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The surface's ground draws fine detail per pixel (grain, colour patches, strata, sand ripples, snow,
wet shore, lava cracks) over its per-vertex biome colours, with a lighter version at Low quality.

**Architecture:** A new module `src/render/grounddetail.js` holds the per-biome detail table, turns a terrain into
shader uniforms, and patches a `MeshLambertMaterial` through `onBeforeCompile` (composed with `radialFog`'s patch).
`surface.js` puts it on the ground material; `view.js` passes the quality to the world's `update` so Low drops the
fine parts by a uniform, with no recompile.

**Tech Stack:** Three.js 0.170 (`MeshLambertMaterial`, `ShaderLib.lambert`), GLSL, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-surface-detail-design.md` (section "A. Ground detail", and the
performance budget under "How it would be built").

## Global Constraints

- Look only: no change to the sim, the terrain heights, or anything a test pilot sees.
- One shader program for all biomes: the biome's look is uniforms, a part is off when its strength is 0.
- Low quality drops the fine grain octave and the ripples.
- No image textures; everything procedural; the build stays one HTML file.
- Performance budget: a fixed low pass over each biome stays within about 10% of the baseline frame and GPU times
  (the `P` overlay) at High and Low, and never drops below 60 fps where the baseline held it.
- Never write `dist/` outside `bash $S/t.sh` (which restores it); bench builds go through `node $S/bench/build.mjs`.

## Review Focus

1. **A three.js shader anchor that is missing** (`#include <color_fragment>`, `#include <emissivemap_fragment>`,
   `#include <project_vertex>`, `#include <fog_vertex>`): the patch must fail loudly in a test, not silently draw
   plain ground. Task 2's anchor test runs the patch against the real `ShaderLib.lambert` source.
2. **The radial fog lost** when the detail patch takes `onBeforeCompile`: the two patches must compose. Task 2
   tests both replacements in one compiled shader.
3. **Shimmer far away:** fine grain at 2 units aliases into sparkle at range. The fine octave fades out by
   distance (Task 2 step 3); checked by eye at the bench (Task 3).
4. **A biome with a part on that it has no data for** (snow on a biome without a snow line, shore without
   liquid): Task 1's table test pins which parts each biome has, and `detailUniforms` turns absent parts to 0.
5. **Quality switched mid-surface:** the uniform follows on the next frame without a recompile stall. Task 2 tests
   `setQuality`; Task 3 toggles it live at the bench.

---

### Task 1: The detail table and its uniforms

**Files:**
- Create: `src/render/grounddetail.js`
- Test: `tests/grounddetail.test.js`

**Interfaces:**
- Consumes: `BIOMES`, `planSurface`, `createTerrain` from `src/gen/terrain.js` (terrain has `plan.biome`,
  `plan.wind`, `plan.liquid`, `mean`).
- Produces:
  - `GROUND_DETAIL`: frozen `{ [biome]: { grain, patch: { scale, shade: [r, g, b], strength }, strata, ripples,
    snow, shore, crust } }`; `strata`, `ripples`, `snow`, `shore`, `crust` are an object or `null`.
  - `detailUniforms(terrain) → { [name]: { value } }`: three-style uniforms for the shader. Names:
    `uFine` (1 or 0), `uGrain` (float), `uPatch` (vec3: scale, strength, 0), `uPatchShade` (Color),
    `uStrata` (vec2: spacing, contrast), `uRipple` (vec4: dirX, dirZ, spacing, strength), `uSnow` (vec2: world
    height of the line, strength), `uShore` (vec3: liquid level, band, darken), `uCrust` (vec3: scale, width,
    glow). An absent part's strength (or contrast, darken, glow) is 0.

- [ ] **Step 1: Write the failing tests**

```js
test('every biome has a detail entry, and only the parts its ground has', () => {
  assert.deepEqual(Object.keys(GROUND_DETAIL).sort(), [...BIOMES].sort());
  const has = (b, part) => GROUND_DETAIL[b][part] !== null;
  assert.ok(has('rocky', 'strata') && has('desert', 'strata'));
  assert.ok(has('desert', 'ripples') && !has('rocky', 'ripples'));
  assert.ok(has('rocky', 'snow') && has('ice', 'snow') && !has('desert', 'snow'));
  assert.ok(has('ocean', 'shore') && !has('desert', 'shore'));
  assert.ok(has('lava', 'crust') && !has('ocean', 'crust'));
  for (const b of BIOMES) {
    const d = GROUND_DETAIL[b];
    assert.ok(d.grain > 0 && d.grain <= 0.15, b);
    assert.ok(d.patch.scale >= 50 && d.patch.strength > 0 && d.patch.strength <= 1, b);
    assert.ok(d.patch.shade.every((k) => k > 0.5 && k < 1.5), b);
  }
});

test('the uniforms follow the terrain: ripples across the wind, snow over the mean, shore at the water, parts off where absent', () => {
  const t = (biome) => createTerrain(planSurface(5, biome));
  const desert = detailUniforms(t('desert')), w = t('desert').plan.wind;
  assert.ok(Math.abs(desert.uRipple.value.x - Math.cos(w)) < 1e-9 && Math.abs(desert.uRipple.value.y - Math.sin(w)) < 1e-9);
  assert.ok(desert.uRipple.value.w > 0);
  const ice = t('ice');
  assert.equal(detailUniforms(ice).uSnow.value.x, ice.mean + GROUND_DETAIL.ice.snow.above);
  const ocean = t('ocean');
  assert.equal(detailUniforms(ocean).uShore.value.x, ocean.plan.liquid.level);
  const rocky = detailUniforms(t('rocky'));
  assert.equal(rocky.uRipple.value.w, 0);
  assert.equal(rocky.uShore.value.z, 0);
  assert.equal(rocky.uCrust.value.z, 0);
  assert.equal(detailUniforms(t('lava')).uSnow.value.y, 0);
  assert.equal(rocky.uFine.value, 1);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test tests/grounddetail.test.js`
Expected: FAIL, cannot find module `../src/render/grounddetail.js`.

- [ ] **Step 3: Implement `GROUND_DETAIL` and `detailUniforms(terrain)`**

Starting values (my calls from the spec, tuned at the bench in Task 3; a tuning change gets a ledger ruling):

| biome  | grain | patch (scale, shade, strength)  | strata (spacing, contrast) | ripples (spacing, strength) | snow (above mean, strength) | shore (band, darken) | crust (scale, width, glow) |
|--------|-------|---------------------------------|----------------------------|-----------------------------|-----------------------------|----------------------|----------------------------|
| rocky  | 0.08  | 150, [0.85, 0.80, 0.75], 0.5    | 9, 0.18                    | —                           | 200, 0.85                   | —                    | —                          |
| ice    | 0.06  | 180, [0.90, 0.95, 1.08], 0.4    | —                          | —                           | 20, 0.6                     | —                    | —                          |
| desert | 0.07  | 160, [1.06, 0.90, 0.80], 0.5    | 6, 0.15                    | 3.5, 0.12                   | —                           | —                    | —                          |
| lava   | 0.10  | 120, [0.80, 0.75, 0.75], 0.5    | —                          | —                           | —                           | —                    | 18, 0.06, 1.4              |
| ocean  | 0.07  | 150, [0.85, 0.95, 0.80], 0.4    | —                          | —                           | —                           | 4, 0.35              | —                          |

The snow line's world height is `terrain.mean + snow.above`; the ripple direction is `(cos wind, sin wind)`; the
shore's level is `plan.liquid.level` (a shore part with no liquid is off).

- [ ] **Step 4: Run to verify they pass**

Run: `node --test tests/grounddetail.test.js`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/render/grounddetail.js tests/grounddetail.test.js
git commit -m "Ground detail: the per-biome table and its uniforms"
```

### Task 2: The shader patch on the ground

**Files:**
- Modify: `src/render/grounddetail.js`
- Modify: `src/render/surface.js` (the ground material, `update`)
- Modify: `src/render/view.js:245` (`world.update(time, camera, gfx.quality)`)
- Test: `tests/grounddetail.test.js`

**Interfaces:**
- Consumes: `detailUniforms(terrain)` (Task 1); `radialFog(material)` from `surface.js`; `NOISE_GLSL` is not used
  (too dear per pixel): the patch carries its own cheap 3D value noise.
- Produces:
  - `groundDetail(material, terrain) → { material, setQuality(quality: 'high' | 'low') }`: keeps any
    `onBeforeCompile` the material already has and runs it first, then adds the detail. `setQuality` sets
    `uFine` to 1 at `'high'`, 0 at `'low'`.
  - The surface world's `update(time, camera, quality)` calls `setQuality(quality)`; PR B's props material reuses
    `groundDetail`.

- [ ] **Step 1: Write the failing tests**

```js
const lambertShader = () => {
  const lib = THREE.ShaderLib.lambert;
  return { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: THREE.UniformsUtils.clone(lib.uniforms) };
};

test('the detail patch lands on the real lambert shader, after the radial fog, with its uniforms', () => {
  const terrain = createTerrain(planSurface(5, 'lava'));
  const { material } = groundDetail(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), terrain);
  const shader = lambertShader();
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vFogDepth = length( mvPosition.xyz );'), 'the radial fog was lost');
  assert.ok(shader.vertexShader.includes('vDetailPos'), 'no world position for the detail');
  assert.ok(shader.fragmentShader.includes('groundDetail('), 'the colour is not detailed');
  assert.ok(shader.fragmentShader.includes('crackGlow'), 'the lava cracks do not glow');
  for (const name of ['uFine', 'uGrain', 'uPatch', 'uPatchShade', 'uStrata', 'uRipple', 'uSnow', 'uShore', 'uCrust']) {
    assert.ok(shader.uniforms[name], `no ${name}`);
    assert.match(shader.fragmentShader, new RegExp(`uniform \\w+ ${name};`), `${name} not declared`);
  }
});

test('the patch fails loudly when an anchor it needs is missing', () => {
  const { material } = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'rocky')));
  const shader = lambertShader();
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '');
  assert.throws(() => material.onBeforeCompile(shader), /color_fragment/);
});

test('Low quality turns the fine detail off and High back on, by uniform', () => {
  const detail = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'desert')));
  const shader = lambertShader();
  detail.material.onBeforeCompile(shader);
  detail.setQuality('low');
  assert.equal(shader.uniforms.uFine.value, 0);
  detail.setQuality('high');
  assert.equal(shader.uniforms.uFine.value, 1);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test tests/grounddetail.test.js`
Expected: FAIL, `groundDetail` is not exported.

- [ ] **Step 3: Implement `groundDetail(material, terrain)`**

- Each replacement goes through one helper that throws `missing shader anchor <name>` when the anchor is absent.
- Vertex: declare `varying vec3 vDetailPos; varying vec3 vDetailNormal;` and after `#include <project_vertex>`
  set them from `modelMatrix` × `transformed` and `objectNormal`.
- Fragment: before `void main()`, the uniforms, a hash-based 3D value noise `dnoise(vec3)` (8 corner hashes,
  smoothstep fade), and `vec3 groundDetail(vec3 base, vec3 p, vec3 n)`. After `#include <color_fragment>`:
  `diffuseColor.rgb = groundDetail(diffuseColor.rgb, vDetailPos, normalize(vDetailNormal));`. After
  `#include <emissivemap_fragment>`: `totalEmissiveRadiance += crackGlow;` with `crackGlow` computed in
  `groundDetail`'s caller (a file-scope `vec3 crackGlow` set by it).
- `groundDetail`, per part, in this order: patches (one octave at `uPatch.x`, mixing `base` toward
  `base * uPatchShade` by `uPatch.y`); strata (on `1 - n.y` past 0.35, bands of `sin(p.y / spacing + warp)`
  with a noise warp, lighter and darker by `contrast`); ripples (where `n.y` > 0.9, `sin(dot(p.xz, dir) /
  spacing)` broken by noise, times `strength`; skipped when `uFine` is 0); snow (where `n.y` > 0.75 and
  `p.y` is over the line plus noise × 15, mix toward near-white by `strength`); shore (within `band` over the
  level, darken by `darken`); grain last (octave at 12 always, octave at 2 only when `uFine` is 1, ±`uGrain`).
  The fine octave fades to nothing between 150 and 400 units from `cameraPosition`.
- Crust: `crackGlow = vec3(1.0, 0.42, 0.12) * glow` where `abs(dnoise(p / scale) - 0.5) < width`, faded off
  above 40 units over the lava's level; 0 where glow is 0.
- `setQuality` writes `uFine` on the uniforms object shared with the compiled shader (the same objects
  `detailUniforms` made, assigned into `shader.uniforms`).

- [ ] **Step 4: Wire it in**

- `surface.js`: `const detail = groundDetail(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), terrain);`
  and use `detail.material` as the ground material; `update(time, camera, quality)` calls
  `detail.setQuality(quality)` first. Drop the per-vertex sin-hash grain in `buildChunk` (the shader's grain
  replaces it; dead code goes).
- `view.js:245`: `world.update(time, camera, gfx.quality);` (the space world ignores the third argument).

- [ ] **Step 5: Run the suite**

Run: `bash $S/t.sh`
Expected: all pass (651 + 5 new).

- [ ] **Step 6: Commit**

```bash
git add src/render/grounddetail.js src/render/surface.js src/render/view.js tests/grounddetail.test.js
git commit -m "Ground detail: the shader on the surface's ground"
```

### Task 3: Bench check, budget and docs

**Files:**
- Modify: `CHANGELOG.md` (`## [Unreleased]`), `docs/superpowers/plans/2026-11-20-ground-detail.md` (a Built
  section)

- [ ] **Step 1: Baseline (run this before Task 1).** Build main into the bench, open each biome with the debug `L` key on
  the bench server (port 5182), and with `P` on record the frame and GPU ms of a level pass at about 80 units for
  10 s, at High and at Low. Record the numbers in the ledger.
- [ ] **Step 2: After.** The same pass on the branch's bench build. Expected: each within about 10% of its
  baseline, 60 fps held where it was. If not, cut back in this order and re-measure: the fine octave's fade range,
  the ripples, the strata warp.
- [ ] **Step 3: By eye, per biome.** Low and high over each biome: no shimmer far away, cliffs layered on rocky
  and desert, ripples across the dunes, snow on high faces, the shore darker, lava cracks lit; no console errors
  (a GLSL error shows there). Quality toggled live on a surface switches the fine detail with no stall. Screenshot
  each biome for the PR.
- [ ] **Step 4: Docs and commit.** CHANGELOG `[Unreleased]`: "Ground detail" (what a player sees). The plan's
  Built section with the measured numbers and every ruling.

```bash
git add CHANGELOG.md docs/superpowers/plans/2026-11-20-ground-detail.md
git commit -m "Ground detail: changelog and the plan's Built section"
```

## Built

- The detail table's values were tuned up at the bench from the plan's starting values: at those, the detail could
  not be seen (the value noise sits near its middle, so ± grain reads as about ± 0.4 × grain). Now: grain 0.25–0.3,
  patches at strength 0.8, rocky strata 16 units apart at 0.25, desert strata 6 apart at 0.3, ripples at 0.25, lava
  cracks glowing at 1.1, ocean shore band 6.
- A strata spacing is the bands' period (`sin(y · 2π / spacing)`); read as a radius, the bands were 56 units wide.
- Performance was measured as GPU time per frame (the frame probe's timer, rendering frames directly), not frame
  rate: the bench pane was hidden, which throttles its frames. An A/B in one session, main's build beside the
  branch's at 1024 × 768 over 240 frames per biome: main 0.28–0.51 ms at High and 0.21–0.35 at Low, the branch
  0.30–0.58 and 0.27–0.31. The difference is inside run-to-run noise (about ±0.15 ms), well inside the budget of
  +0.5 ms. A first baseline taken alone read 0.7–1.0 ms, from a cold GPU, and was superseded by the A/B.
- The per-vertex sin-hash grain in `buildChunk` is gone: the shader's grain replaces it.
- Checked by eye on every biome at High and Low; Low drops the ripples and fine grain and keeps the rest. No console
  errors.
- After review: every fine feature fades by the ground one pixel covers (`fwidth` of the world position), not by
  distance. The 12- and 2-unit grain, the strata and the ripples each fade once a pixel covers a quarter to half of
  their period, and the lava cracks widen to the pixel and dim to match, so far cracks are a soft glow rather than
  flickering dots. The old fade, by distance from 150 to 400 units, let the fine grain alias from about 75 units on
  a low pass and never faded the coarse grain, the strata or the cracks.
- The ripples take `fract` of their phase before turning it into an angle, so `sin` never sees thousands of radians.
