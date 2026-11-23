# Planets PR 1: Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the ocean look like water, swap the sea platform's flare boom for a helipad, and quiet the steering
marker when the mouse cannot lock.

**Architecture:**
- **The helipad** is new planned data on the landmark (`pads`): drawn, but not solid.
- **The steering marker** gets two pure HUD helpers: one picks which marks show, and one times the lock notice.
  `hud.update` draws from them.
- **The water** gets its own shader material in a new `src/render/water.js`.
- **The shallows and the foam** are a new part of the ground's detail shader, driven by the liquid level and a time
  uniform.

**Tech Stack:** Three.js 0.170, plain ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-planets-design.md` (PR 1: Fixes).

## Global Constraints

- The sim and gen stay node-testable: no DOM or WebGL in `src/sim` or `src/gen`.
- No new dependencies, and no import cycles (`tests/imports.test.js`).
- Lava and lava planets keep their look.
- The landmark's random draws are unchanged: removing the boom draws nothing new, so every other landmark is
  identical.
- With the mouse locked, nothing about the steering marks changes: no ring, no dot.
- A CHANGELOG `[Unreleased]` entry, and the README's mouse row updated.

## Review Focus

1. **Low quality** (`setQuality('low')`): the water and the shore still draw with no shader error, and the fine
   ripples drop out by uniform, as the ground's fine detail does. Task 3 tests that the water has a `uFine` uniform
   and that `setQuality` sets it.
2. **Biomes without water:** lava keeps its glowing cracks, and desert, rocky and ice gain no shallows or foam.
   Task 3 tests that `uSea` has no strength for every non-ocean biome, and for an ocean whose liquid is null.
3. **A sea level other than 0:** the shallows and foam follow `plan.liquid.level`. Task 3 tests it with the sea
   raised to 7, as the existing shore test does.
4. **The lock state flipping** (refused, click, locked, Esc, refused again): the notice shows again on each change,
   and every mark vanishes while locked. Task 2 tests the notice clock across a changed text and the marks when
   locked.
5. **The platform on every seed:** the pad lies inside the deck, clear of the tower, and the landmark still fits.
   Task 1 tests every seed in the landmark tests' SEEDS.

---

### Task 1: The sea platform's helipad

**Files:**
- Modify: `src/gen/landmarks.js` (`assemble`'s return, and `BUILD.platform`)
- Modify: `src/render/landmarks.js` (`landmarkGeometry`)
- Test: `tests/landmarks.test.js`, `tests/render-pure.test.js` (or wherever `landmarkGeometry` is tested)

**Interfaces:**
- Produces: a landmark gains `pads: [{ c: [x, y, z], r, trim }]`. It is `[]` for every kind but the platform. A
  pad is drawn, but it is in no `spheres`.

- [ ] **Step 1: Write the failing tests** in `tests/landmarks.test.js`:

```js
test('a platform stands within its stilts: no flare boom reaching out over the sea', () => {
  for (const seed of SEEDS) {
    const { terrain, sites } = surface('ocean', seed);
    const l = planLandmark(terrain, seed, { start: START, sites });
    const stilts = Math.max(...l.legs.map((g) => Math.hypot(g.x - l.x, g.z - l.z)));
    for (const s of l.spheres) assert.ok(flat(s.pos, l.x, l.z) <= stilts + 8 + 1e-9, `seed ${seed}: a piece reaches past the stilts`);
    assert.equal(l.orbs.length, 1, `seed ${seed}: an orb besides the dome`);
  }
});

test("a platform has one helipad on its deck, clear of the tower, and it is not solid", () => {
  for (const seed of SEEDS) {
    const { terrain, sites } = surface('ocean', seed);
    const l = planLandmark(terrain, seed, { start: START, sites });
    assert.equal(l.pads.length, 1, `seed ${seed}`);
    const [pad] = l.pads, dome = l.orbs[0];
    assert.ok(pad.r >= 18 && pad.r <= 22, `seed ${seed}: pad radius ${pad.r}`);
    const stilts = Math.max(...l.legs.map((g) => Math.hypot(g.x - l.x, g.z - l.z)));
    assert.ok(flat(pad.c, l.x, l.z) + pad.r <= stilts, `seed ${seed}: the pad hangs off the deck`);
    assert.ok(flat(pad.c, dome.c[0], dome.c[2]) >= pad.r + 13, `seed ${seed}: the pad runs into the tower`);
    assert.ok(!l.spheres.some((s) => Math.hypot(s.pos[0] - pad.c[0], s.pos[1] - pad.c[1], s.pos[2] - pad.c[2]) < 1e-6), `seed ${seed}: the pad is solid`);
  }
  for (const biome of BIOMES.filter((b) => b !== 'ocean')) {
    const { terrain, sites } = surface(biome, 1);
    assert.deepEqual(planLandmark(terrain, 1, { start: START, sites }).pads, [], biome);
  }
});
```

Also, in the render tests, check that the platform's `landmarkGeometry` grows by the pad: build the geometry for
the platform with its pad and with `pads: []`, and assert the first has more vertices.

- [ ] **Step 2: Run them to see them fail.**
Run: `node --test tests/landmarks.test.js`
Expected: FAIL. Both new tests fail: the boom's spheres reach past the stilts, and `pads` is undefined.

- [ ] **Step 3: Implement the helipad.**
  - **In `BUILD.platform`:** delete the flare boom bar and the flare orb, and the `out` and `flare` values with them.
  - **The pad:** return `pads: [{ c, r: 20, trim: 1 }]`. Its centre is at 0.45 of the deck corner on the other
    diagonal from the sunk and far corners (`edge[[2, 0, 5, 3][sunk]]`, a fixed choice with no new draw). The spec says "the side away from the tower", but that is the sunk corner's side, where the deck drops into the sea, so the pad takes the level diagonal (ledger this as a ruling), at
    `deck + 1`.
  - **In `assemble`:** pass `pads` through, defaulting to `[]`. It stays out of `spheres`, `top` and `reach`.
  - **In `landmarkGeometry`:** draw each pad as a disc `CylinderGeometry(r, r, 1.2, 24)` in the body colour. On top
    of it, draw a ring `RingGeometry(r * 0.62, r * 0.78, 24)`, laid flat 0.05 over the disc, in the trim colour.
  - **Fix the doc comment** of `platform` and `planLandmark` (no "flare boom"; mention `pads`).

- [ ] **Step 4: Run the tests.**
Run: `node --test tests/landmarks.test.js tests/render-pure.test.js`
Expected: PASS, including every existing landmark test.

- [ ] **Step 5: Commit.** `git commit -m "Sea platform: a helipad where the flare boom stood"`

### Task 2: A quiet steering marker

**Files:**
- Modify: `src/ui/hud.js` (lines 45–64 for the notice; lines 240–250 and 469–494 in `update`)
- Modify: `src/index.template.html` (the `.steer-line` rule, `.lock-notice`)
- Test: `tests/hud.test.js`

**Interfaces:**
- Produces:
  - `steerMarks({ locked, lockPending, steerArmed }) → { ring: boolean, dot: boolean }`. While unlocked with no
    request pending, the ring shows only before you are steering, and the dot always shows. Otherwise neither shows.
  - `lockNotice(input) → string`: a single line, with no `\n`.
  - `steerHint(input) → string`: `CENTRE_HINT` while unlocked, with no request pending and not yet steering;
    otherwise `''`.
  - `noticeClock(seconds) → { step(text, dt) → boolean }`. It returns whether the text is showing: a new non-empty
    text shows for `seconds`, then hides, and it shows again only when the text changes.

- [ ] **Step 1: Write the failing tests.** Replace the three lock-notice tests in `tests/hud.test.js` with:

```js
test('the lock notice is one short line: the page cannot lock, or a click will', () => {
  assert.equal(LOCK_NOTICE, 'NO MOUSE LOCK HERE · STEER WITH THE CURSOR OFF-CENTRE');
  assert.equal(RELOCK_NOTICE, 'CLICK TO LOCK THE MOUSE');
  assert.equal(lockNotice(state()), LOCK_NOTICE);
  assert.equal(lockNotice(state({ lockWorked: true })), RELOCK_NOTICE);
  assert.equal(lockNotice(state({ steerArmed: false })), LOCK_NOTICE);
  for (const s of [{ locked: true }, { lockPending: true }, { lockFailed: false }]) assert.equal(lockNotice(state(s)), '');
});

test('the centre hint shows only until the cursor has been to the centre', () => {
  assert.equal(CENTRE_HINT, 'BRING THE CURSOR INTO THE RING TO STEER');
  assert.equal(steerHint(state({ steerArmed: false })), CENTRE_HINT);
  assert.equal(steerHint(state()), '');
  assert.equal(steerHint(state({ steerArmed: false, locked: true })), '');
});

test('steering marks: the ring only before steering, then only the dot; nothing while locked or locking', () => {
  assert.deepEqual(steerMarks(state({ steerArmed: false })), { ring: true, dot: true });
  assert.deepEqual(steerMarks(state()), { ring: false, dot: true });
  assert.deepEqual(steerMarks(state({ locked: true })), { ring: false, dot: false });
  assert.deepEqual(steerMarks(state({ lockPending: true, steerArmed: false })), { ring: false, dot: false });
});

test('the notice shows for 4 s, hides, and shows again only when it changes', () => {
  const clock = noticeClock(4);
  assert.equal(clock.step(LOCK_NOTICE, 0), true);
  assert.equal(clock.step(LOCK_NOTICE, 3.9), true);
  assert.equal(clock.step(LOCK_NOTICE, 0.2), false);
  assert.equal(clock.step(LOCK_NOTICE, 10), false);
  assert.equal(clock.step('', 0), false);        // locked: nothing
  assert.equal(clock.step(RELOCK_NOTICE, 0), true); // refused again after Esc: a new line
  assert.equal(clock.step(LOCK_NOTICE, 5), true);   // a change shows again, whatever time passed
});
```

Add `steerMarks`, `steerHint` and `noticeClock` to the import.

- [ ] **Step 2: Run them to see them fail.**
Run: `node --test tests/hud.test.js`
Expected: FAIL with the missing exports (`steerMarks` is not exported).

- [ ] **Step 3: Implement the helpers and wire `update`.**
  - **The copy:** `LOCK_NOTICE`, `RELOCK_NOTICE` and `CENTRE_HINT` as the tests pin them. `lockNotice` drops its
    hint line, and the `.lock-notice` CSS drops `white-space: pre-line`.
  - **In `update`:** take the ring's and the dot's visibility from `steerMarks`.
  - **Delete the steer line:** the `steerLine` element, its updates and its `.steer-line` CSS rule. (Delete
    dead code.)
  - **The notice:** the notice element shows `lockNotice` while a module-level `noticeClock(NOTICE_SECONDS = 4)`
    says so.
  - **The hint:** a second element (`.steer-hint`, styled like the notice, just under it) shows `steerHint`, unfaded.

- [ ] **Step 4: Run the tests.**
Run: `node --test tests/hud.test.js`
Expected: PASS.

- [ ] **Step 5: Commit.** `git commit -m "Steering without mouse lock: a dot once steering, a short notice that fades"`

### Task 3: The ocean

**Files:**
- Create: `src/render/water.js`
- Modify: `src/render/surface.js` (the liquid block, lines 190–198 and 236–240; `update`)
- Modify: `src/render/grounddetail.js` (`GROUND_DETAIL.ocean`, `detailUniforms`, the fragment, `groundDetail`'s
  returned object)
- Test: create `tests/water.test.js`; modify `tests/grounddetail.test.js`

**Interfaces:**
- Produces:
  - `createWater({ level, horizon: Color, sunDir: Vector3, sunColor: Color }) → { material: ShaderMaterial,
    setTime(seconds), setQuality(quality) }` in `src/render/water.js`.
  - `GROUND_DETAIL.<biome>.sea`: `{ shallow: [r, g, b], deep: [r, g, b], depth, foam }` for the ocean, `null`
    elsewhere.
  - `detailUniforms(terrain).uSea`: a Vector4 of (level, depth, foam strength, 0). It has no strength without
    water.
  - `detailUniforms(terrain).uSeaShallow` and `uSeaDeep`: Colors.
  - `detailUniforms(terrain).uTime`: `{ value: 0 }`.
  - `groundDetail(...)` returns `setTime(seconds)` beside `setQuality`.

- [ ] **Step 1: Find what makes the sea milky.** Do this before any code, and ledger the finding.
  - Open an ocean surface on the bench: `L` from a run, twice from desert, or `debugSurface`.
  - Compare four views: fog off (`scene.fog = null`), the Phong specular at zero, opacity 1, and the seabed hidden.
  - Ledger which of these makes the difference, with the screenshots' description. Step 3's water must answer that
    cause, for example by fogging the sea less near the camera, or by not letting the pale sand through.

- [ ] **Step 2: Write the failing tests.**

In `tests/water.test.js`:

```js
test('the water is its own shader: fogged, transparent, with time, sun, sky and quality uniforms', () => {
  const w = createWater({ level: 0, horizon: new THREE.Color(0x8899aa), sunDir: new THREE.Vector3(0, 1, 0), sunColor: new THREE.Color(1, 1, 1) });
  assert.ok(w.material.isShaderMaterial && w.material.fog && w.material.transparent);
  for (const u of ['uTime', 'uSunDir', 'uSunColor', 'uHorizon', 'uDeep', 'uFine', 'fogColor', 'fogNear', 'fogFar']) assert.ok(w.material.uniforms[u], `no ${u}`);
  assert.match(w.material.fragmentShader, /#include <fog_fragment>/);
  assert.match(w.material.vertexShader, /vFogDepth = length\( mvPosition\.xyz \)/); // radial, as every surface material
  w.setTime(12.5);
  assert.equal(w.material.uniforms.uTime.value, 12.5);
  w.setQuality('low');
  assert.equal(w.material.uniforms.uFine.value, 0);
  w.setQuality('high');
  assert.equal(w.material.uniforms.uFine.value, 1);
});
```

In `tests/grounddetail.test.js`:
- **Detail entries:** the "every biome has a detail entry" test gains `has('ocean', 'sea') && !has('lava', 'sea')`.
- **A new test** "the shallows and foam follow the sea's level, and no other ground has them":
  - `detailUniforms(raised).uSea.value.x === 7`, with `y` set to the table's depth and `z` to its foam;
  - every non-ocean biome's `uSea.value.z === 0`;
  - the ocean with `liquid: null` has `uSea.value.z === 0`.
- **The patch test:** its uniform list gains `uSea`, `uSeaShallow`, `uSeaDeep` and `uTime`, and it asserts the
  fragment reads `uSea` and `uTime`.
- **A new test** that `groundDetail(...).setTime(3)` sets `uTime` to 3.

- [ ] **Step 3: Run them to see them fail.**
Run: `node --test tests/water.test.js tests/grounddetail.test.js`
Expected: FAIL. `water.js` does not exist, and `sea`/`uSea` are missing.

- [ ] **Step 4: Implement the water.**
  - **`createWater`** is a `ShaderMaterial` with `fog: true` and `transparent: true`. Its uniforms merge
    `THREE.UniformsLib.fog` and the radial fog's `vFogDepth` in the vertex shader.
  - **Ripples:** two or more scrolling layers of value noise give a normal per pixel. The finer layers drop out when
    `uFine` is 0.
  - **Colour by angle:** `mix(uDeep, uHorizon, fresnel)`, where `fresnel` is Schlick's approximation on the
    ripple's normal and the view.
  - **The glint:** a sun glint of `pow(max(dot(reflect(-viewDir, n), uSunDir), 0.0), high exponent) * uSunColor`.
  - **The deep colour:** about `0x0e3a63`. The opacity follows Step 1's finding: lower near the camera where the
    shallows should show, about 0.75.
  - **In `surface.js`:** the water branch uses `createWater`, and lava keeps its `MeshBasicMaterial` untouched.
    `update` calls `water.setTime(time)` and `water.setQuality(quality)`, and `detail.setTime(time)`.

- [ ] **Step 5: Implement the shallows and the foam.**
  - **The ocean's table entry:**
    `GROUND_DETAIL.ocean.sea = { shallow: [0.25, 0.75, 0.72], deep: [0.05, 0.22, 0.38], depth: 18, foam: 0.8 }`.
    Every other biome gets `sea: null`.
  - **The fragment**, when `uSea.z > 0`:
    - **Below the level,** the ground mixes toward `uSeaShallow` just under the water, then toward `uSeaDeep` by
      `uSea.y` under it.
    - **The foam:** a band within about 0.8 of the level adds white, breathing with `sin(uTime * 1.3 + noise)`. It
      fades by footprint like the other fine features.
  - **The wet sand** above the waterline is today's `uShore` darkening, kept as it is.

- [ ] **Step 6: Run the tests.**
Run: `node --test tests/water.test.js tests/grounddetail.test.js tests/surface.test.js`
Expected: PASS.

- [ ] **Step 7: Check it in the browser.** On the bench, look at an ocean surface on High and on Low, close to the
  shore and out at sea. Look at a lava surface too, which must be unchanged. Check for console errors. Ledger what
  you saw.

- [ ] **Step 8: Commit.** `git commit -m "The ocean: water with ripples, glints and sky, shallows and foam at the shore"`

### Task 4: Docs

**Files:** `CHANGELOG.md`, `README.md` (the mouse row at line 35)

- [ ] **Step 1: Update the docs.**
  - **The CHANGELOG** gets one entry under `[Unreleased]` for the three fixes.
  - **The README's mouse row:** where the browser can't lock, "bring the cursor to the centre ring, then hold it
    off-centre to turn". This still holds, so add only that once you're steering, a dot marks the cursor.

- [ ] **Step 2: Run the full suite.**
Run: `npm test`
Expected: every test passes.

- [ ] **Step 3: Commit.** `git commit -m "Docs: the ocean, the helipad and the steering marker"`
