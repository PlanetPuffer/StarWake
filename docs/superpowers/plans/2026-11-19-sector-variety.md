# Sector Variety Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every sector is one of five environments (asteroid belt, ringed giant, star corona, nebula, wreck field), picked from its seed, each with its own field, bodies, look and gameplay effect.

**Architecture:** `planSector(seed, environment?)` in `src/gen/` builds the whole sector as plain data from a per-environment recipe. The sim turns that data into rocks, bodies and unbreakable hulk spheres that share the rocks' obstacle grid, so every existing collision path handles hulks. The renderer reads the same data: rock materials, planet axes and rings, hulk meshes, and nebula fog and clouds.

**Tech Stack:** plain ES modules, Three.js 0.170 (render only), `node --test`, esbuild single-file build.

**Spec:** `docs/superpowers/specs/2026-11-19-sector-variety-design.md`

## Global Constraints

- Build: `dist/starwake.html` stays under 200 KB (`npm run build`).
- Determinism: the same seed and environment give a deep-equal plan. `src/gen/` uses only the seeded rng and never imports `three`.
- Every placement loop is bounded. A recipe that can't place an item skips it; it never spins.
- No new per-step allocation in the sim's hot paths (`collideBolts`, `collideTerrain`, `fireLance`, `hitsTerrain`).
- Environment ids, names and `Shift+N` order: `belt` "Asteroid belt" → `ringed` "Ringed giant" → `corona` "Star corona" → `nebula` "Nebula" → `wrecks` "Wreck field".
- Pick weights: belt 30%, the other four 17.5% each.
- Status line: `SANDBOX · WRECK FIELD · SEED 12345` (environment name upper-cased).
- `STAR_HEAT_RANGE` stays 1.6 star radii, and `STAR_HEAT_DPS` stays 8.
- Fog covers rocks, ships, bolts and clouds. Explosions, glows and the HUD are not fogged, and the star glows through.
- Browser checks never write `localStorage` (`starwake:loadout` stays null) and never change saved tuning.
- Files are CRLF. Run tests with `npm test`.

## Review Focus

1. **A rock breaking must not drop the hulks.** `shatter` rebuilds the obstacle grid; if the rebuild forgets the hulk spheres, hulks become ghosts after the first broken rock. Test in Task 2.
2. **Generation must never hang or come up short.** Cluster crowding, moon and star clearance, and hulk placement are all retry loops. Over hundreds of seeds every plan must finish quickly and have at least 90% of its recipe's minimum rocks. Tests in Tasks 1 and 2.
3. **Spawns avoid the new hazards.** Enemies and respawns must never appear inside the corona's heat or inside a hulk. Test in Task 2.
4. **Weapons that skip rocks must not skip hulks.** The lance passes through rocks, and missiles use their own terrain check; both must stop at a hulk. Tests in Task 2.
5. **Fog must not leak between sectors.** Going from a nebula to any other sector with N or Shift+N must clear `scene.fog`, and the backdrop fog mix must not carry over. Browser check in Task 4.

---

### Task 1: The sector plan (environments, fields, bodies) and its consumers

**Files:**
- Create: `src/gen/geom.js`: `len`, `dot`, `unitVector(r)`, `gaussian(r)`, `toV(p)`, and `basis(n)` (two unit vectors perpendicular to `n` and to each other).
- Create: `src/gen/field.js`: rock placement. It owns `FIELD_RADIUS` (900), `CLEAR_RADIUS` (60), `ROCK_EXTENT` (1.15) and `MIN_R` (3).
- Modify: `src/gen/scene.js`: `planSandbox` becomes `planSector`; add the environments, recipes, bodies and palettes. Re-export the field constants.
- Modify: `src/sim/world.js`: `createSim({ ..., environment })`; bodies come from `plan.planets` plus the star; `STAR_HEAT_RANGE` is imported from `scene.js`.
- Modify: `src/render/view.js`: one `createPlanet` per entry of `plan.planets`.
- Test: `tests/scene.test.js` (rewritten), `tests/world.test.js` and `tests/simkit.js`, pinning environments where a test needs a known arena.

**Interfaces:**
- Produces, from `scene.js`:
  - `ENVIRONMENTS = ['belt','ringed','corona','nebula','wrecks']`
  - `ENVIRONMENT_NAMES = { belt:'Asteroid belt', ringed:'Ringed giant', corona:'Star corona', nebula:'Nebula', wrecks:'Wreck field' }`
  - `ROCK_MATERIALS = ['rock','ice','metal','carbon']`
  - `RECIPES` (below), `STAR_HEAT_RANGE = 1.6`, `RING_INNER = 1.35`, `RING_OUTER = 2.3`
  - `NEBULA_COLORS` (8 pairs), `STAR_COLORS` (unchanged)
  - `planSector(seed: number, environment?: string|null)` returns
    `{ seed, environment, shape, material, asteroids, planets, star, nebula }`, where:
    - `asteroids[i] = { pos:[x,y,z], radius, axis:[3], spin, variant }` (as today);
    - `planets[i] = { type, radius, pos, colors:[3 hex], rings: boolean, axis:[3] unit }`, with `axis` as the spin axis (rings lie in its equatorial plane);
    - `star = { radius, pos, color }` and `nebula = { colors:[2], density }`.
- Produces, from `field.js`: `planField(r, { count, maxRadius, shape, normal = null, hulks = [] })` returns the rock list. Shapes:
  - `'disc'`: today's thick belt.
  - `'clusters'`: 3–6 clumps.
  - `'slab'`: thin, around the plane with normal `normal`, |height| ≤ 45.
  - `'sparse'`: an even scatter through the field, flattened ×0.5.
  - `'debris'`: added in Task 2.
- `RECIPES` (mine, from the spec table). `materials` is a pick list, so repeats weight it.
  - `belt`: `{ count:[200,300], maxRadius:45, shapes:['disc','clusters'], materials:['rock','metal','ice'] }`
  - `ringed`: `{ count:[260,340], maxRadius:28, shapes:['slab'], materials:['ice','ice','ice','rock'] }`
  - `corona`: `{ count:[50,90], maxRadius:45, shapes:['sparse'], materials:['carbon','metal'] }`
  - `nebula`: `{ count:[120,180], maxRadius:45, shapes:['clusters'], materials:['rock','ice','carbon'] }`
  - `wrecks`: `{ count:[90,140], maxRadius:14, shapes:['sparse'], materials:['metal','carbon'] }`. Task 2 changes this to `'debris'`.
- Bodies, per environment. Calls not in the spec are marked "mine".
  - **Belt:** a planet of any type (rings chance gas 0.7, else 0.15, as today). 40% chance of a moon. A normal star.
  - **Ringed:**
    - Draw the ring-plane normal `n = normalize(Y + horizontal × range(0.15, 0.7))` from the bodies rng before the field.
    - The planet is a gas giant with rings, `axis = n`, at a direction inside that plane.
    - Its distance is `FIELD_RADIUS + radius × RING_OUTER + range(80, 300)`, so its rings never reach the field.
    - 40% chance of a moon. A normal star.
  - **Corona:**
    - A star of radius `range(500, 700)`. Its heat edge sits at `h` from the origin, with `h = range(max(550, FIELD_RADIUS + R + 20 − 1.6R), 750)`, and the star at distance `h + 1.6R`.
    - 50% chance of a planet ("sometimes" in the spec; the 50% is mine), placed away from the star's direction.
  - **Nebula:** no planet. A normal star. Sky density `range(0.75, 1)`; the other environments use `range(0.4, 0.9)`.
  - **Wrecks:** a planet and a normal star. No moon, as in the spec table.
  - **Normal star:** radius `260–420`, gap `400–900`, as today.
  - **Moon:**
    - Radius `range(70, 150)`, type rocky or ice, no rings.
    - Distance from its planet's centre: `planet.radius × (rings ? RING_OUTER + 0.3 : 1.5) + moon.radius + range(60, 260)`.
    - Kept only if `len(pos) > FIELD_RADIUS + radius + 40`. Up to 20 tries, then no moon.
  - **Every body pair** stays apart (`dist > r1 + r2`). A star that would overlap a planet or moon is placed again, up to 20 tries. After that, the bodies rng picks the farthest of its tries.
  - **Planet axis** outside the ringed giant: `normalize(Y + horizontal × range(0.2, 0.6))`.
- Palettes:
  - Add 3 sky pairs to reach 8 (mine): `[0x2b0f3a,0x46c3d6]`, `[0x3d2a10,0xe0b060]` and `[0x0b1f3d,0xd65a9c]`.
  - Add one more planet palette per type (mine): rocky `[0x5e6b4a,0x9aa57a,0x2f3524]`, ice `[0xd8e8ff,0x9fb0e0,0x5b6aa0]` and gas `[0xc97f6a,0x7a3b33,0xf0c2a8]`.
- Rng forks, in this order: `'environment'`, `'bodies'` (it draws the ring normal before the field needs it), `'field'`, `'nebula'`.

- [ ] **Step 1: Write the failing tests** in `tests/scene.test.js`. Replace the `planSandbox` tests; keep the field-constants test.

```js
test('planSector is deterministic', () => {
  for (const env of ENVIRONMENTS) assert.deepEqual(planSector(3, env), planSector(3, env));
  assert.notDeepEqual(planSector(3).asteroids.slice(0, 5), planSector(4).asteroids.slice(0, 5));
});
test('the seed picks every environment, belt the most', () => {
  const counts = Object.fromEntries(ENVIRONMENTS.map((e) => [e, 0]));
  for (let s = 1; s <= 1000; s++) counts[planSector(s).environment]++;
  for (const e of ENVIRONMENTS) assert.ok(counts[e] > 100, `${e} ${counts[e]}`);
  assert.ok(counts.belt > 240 && counts.belt < 360, `belt ${counts.belt}`);
});
test('an environment override wins', () => assert.equal(planSector(7, 'nebula').environment, 'nebula'));
test('the belt comes as a disc or in clusters', () => {
  const shapes = new Set(); for (let s = 1; s <= 40; s++) shapes.add(planSector(s, 'belt').shape);
  assert.deepEqual([...shapes].sort(), ['clusters', 'disc']);
});
test('the sky has eight palettes', () => assert.equal(NEBULA_COLORS.length, 8));
// for env of ENVIRONMENTS, seed of [1, 2, 3]:
test(`${env} field is well formed (seed ${seed})`, () => {
  // asteroids.length >= 0.9 * RECIPES[env].count[0]
  // every rock: len(pos) <= FIELD_RADIUS; len(pos) - radius >= CLEAR_RADIUS;
  //   MIN_R <= radius <= RECIPES[env].maxRadius; integer variant 0..5; unit axis
  // no pair closer than (ra + rb) * ROCK_EXTENT
  // RECIPES[env].materials.includes(plan.material) and RECIPES[env].shapes.includes(plan.shape)
});
test(`${env} bodies sit outside the field and apart (seed ${seed})`, () => {
  // every planet and the star: len(pos) > FIELD_RADIUS + radius
  // every pair of bodies: dist > r1 + r2
  // planets: type in rocky/ice/gas, 3 colours, boolean rings, unit axis
});
test('the ringed giant lines its rings up with a thin debris disc', () => {
  // seeds 1..5 at 'ringed': planets[0] is gas with rings; n = planets[0].axis
  // |dot(planets[0].pos, n)| < 1e-6 * len(pos)  (the giant sits in the ring plane)
  // len(planets[0].pos) - planets[0].radius * RING_OUTER > FIELD_RADIUS  (rings clear the field)
  // every rock: |dot(pos, n)| <= 50
});
test("the corona's heat reaches into the field but not the spawn", () => {
  // seeds 1..10 at 'corona': 500 <= star.radius <= 700
  // edge = len(star.pos) - star.radius * STAR_HEAT_RANGE; 500 <= edge < FIELD_RADIUS
});
test('a nebula has no planet', () => assert.equal(planSector(4, 'nebula').planets.length, 0));
test('generation over many seeds finishes quickly', () => {
  // t0 = Date.now(); for s 1..300 planSector(s); assert Date.now() - t0 < 6000
});
```

- [ ] **Step 2: Run it and watch it fail.** Run `npm test`. Expected: FAIL in `scene.test.js`, because `planSector` and `ENVIRONMENTS` are not exported.
- [ ] **Step 3: Implement `geom.js`, `field.js` and `planSector`** to the interfaces above.
  - Lift `planAsteroids` into `planField` as the `'disc'` shape.
  - Make `placeBody` bounded (20 tries; then take the last try, which honours the gap but may ignore `avoidDir`).
  - Delete `planSandbox`.
- [ ] **Step 4: Switch the consumers.**
  - `world.js`:
    - `createSim({ seed, tuning, loadout, environment = null })` calls `planSector(seed, environment)`.
    - `bodies = [...plan.planets.map(p => ({ kind:'planet', pos, radius })), { kind:'star', ... }]` and `star = bodies[bodies.length - 1]`.
    - Import `STAR_HEAT_RANGE` from `scene.js` and delete the local constant.
  - `view.js` loops over `sim.plan.planets`.
- [ ] **Step 5: Run `npm test`.** Expected: scene tests PASS. Sim tests that relied on seed 1's old layout may fail; for example, the planet test fails if seed 1 is now a nebula. For each one, pass `environment: 'belt'` where the test needs a planet or a cool field, and pin `simkit.arena` to `'belt'`. Ledger each one as a ruling. Then the whole suite is green.
- [ ] **Step 6: Commit**: `git commit -m "Sector variety: planSector with five environments"`.

### Task 2: Wreck hulks (plan and sim)

**Files:**
- Create: `src/gen/hulks.js`.
- Modify: `src/gen/field.js` (add the `'debris'` shape and avoid `hulks`), `src/gen/scene.js` (wrecks recipe and `wrecks` key), and `src/sim/world.js`.
- Modify: `src/sim/ai.js`, `tests/simkit.js`, `tests/guns.test.js` and `tests/secondaries.test.js` for the grid rename.
- Test: `tests/scene.test.js` and `tests/world.test.js`.

**Interfaces:**
- Produces, from `hulks.js`:
  - `planHulks(r, count: number)` returns `wrecks: [{ seed: int, pieces: [{ radius, axis:[3] unit, centers:[[x,y,z], ...] }] }]`.
  - `hulkSpheres(wrecks)` returns a flat `[{ pos:[3], radius }]`.
  - `HULK_SPACING = 0.8`: the gap between centres along a piece, as a fraction of its radius. The renderer relies on it.
- Hulk recipe (mine):
  - Sphere radius `range(35, 65)`, 5–10 spheres per piece, centres `HULK_SPACING × radius` apart along `axis`.
  - The axis is a unit vector with y scaled ×0.4.
  - The hulk's centre sits `range(200, 750)` from the origin.
  - 40% of hulks are broken: a second piece starts `range(2.6, 3.4) × radius` past the first piece's last centre, its axis turned up to 20°.
  - A hulk is kept only if every sphere is inside the field (`len(c) <= FIELD_RADIUS`), at least 150 from the origin (`len(c) - r >= 150`), and at least `(r1 + r2) × ROCK_EXTENT + 30` from every earlier hulk's spheres. Up to 30 tries per hulk.
- `planSector`:
  - Every plan carries `wrecks` (an empty list outside the wreck field).
  - The wreck field draws `planHulks(root.fork('wrecks'), r.int(3, 6))` before its field.
  - Its recipe shape becomes `['debris']`, and the field gets `hulks: hulkSpheres(wrecks)`.
- `'debris'` shape: 65% of rocks sit `sphere.radius + |gaussian| × 90 + 10` from a random hulk sphere; the rest are `'sparse'`. Every shape keeps clear of the hulk spheres by `(r + hr) × ROCK_EXTENT`. The placement grid query must reach the largest hulk sphere, not just `maxRadius`.
- Sim:
  - `sim.hulks` is a flat list of `{ pos: Vector3, radius, hp: Infinity, hpMax: Infinity, alive: true }`.
  - `asteroidGrid` is renamed to `obstacleGrid`, and `rebuildAsteroidGrid` to `rebuildObstacleGrid`. The rebuild inserts the live rocks and then every hulk sphere.
  - `fireLance` stops its reach at the first hulk sphere, as it does at a body. That is the one new check; everything else goes through the grid.

- [ ] **Step 1: Write the failing tests.**

```js
// scene.test.js
test('a wreck field holds 3–6 hulks clear of the spawn, the rocks and each other', () => {
  // seeds 1..5 at 'wrecks': 3 <= wrecks.length <= 6 (at least 3 placed)
  // each sphere: len(c) <= FIELD_RADIUS, len(c) - r >= CLEAR_RADIUS
  // spheres of different hulks: dist >= (r1 + r2) * ROCK_EXTENT
  // every rock vs every hulk sphere: dist >= (ra + hr) * ROCK_EXTENT
});
test('other environments have no hulks', () => { /* belt/ringed/corona/nebula seed 2: wrecks.length === 0 */ });
// world.test.js, with a helper hulkAhead(sim): the player faces the nearest hulk sphere from 120 away, at rest
test('a hulk stops bolts with sparks and never breaks', () => {
  // createSim({ seed: 2, environment: 'wrecks', tuning: quiet }); fire for 2 s at the hulk
  // a 'hit' event with targetId null; that sphere's alive is true and hp is Infinity; no 'asteroidBreak' at its position
});
test('a hulk pushes a ship out', () => {
  // the player 2 units inside a hulk sphere's surface, flying inward at 40 for 0.5 s
  // its distance to the centre ends >= radius + ship.radius - 0.5
});
test('the lance stops at a hulk', () => {
  // a dart parked behind the hulk sphere on the beam's line; fire the lance
  // the dart's hull is unchanged; beam.to lies within sphere.radius + 1 of the sphere's centre
});
test('missiles stop at a hulk', () => { /* missiles launched at a dart behind a hulk: dart unhurt, an ordnanceHit near the hulk */ });
test('hulks survive a rock breaking', () => {
  // shootUntilBroken(sim, a rock); then a bolt fired at a hulk still stops with a 'hit'
});
test('enemies never spawn inside the corona heat or a hulk', () => {
  // corona and wrecks, seeds 1..3, spawner on, invincible, 40 s
  // on each 'spawn' event: dist(ship, star) >= star.radius * 1.6, and outside every hulk sphere
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, because `wrecks` is undefined and there is no hulk to aim at.
- [ ] **Step 3: Implement `hulks.js`, `'debris'`, the `wrecks` key, `sim.hulks`, the grid rename and the lance check.** Rename every `asteroidGrid` use in `src` and `tests`, with no alias left behind.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit**: `git commit -m "Sector variety: wreck hulks as unbreakable obstacles"`.

### Task 3: Rendering rocks, planets and hulks

**Files:**
- Modify: `src/render/asteroids.js` (material looks), `src/render/bodies.js` (orientation from the axis; ring constants from `scene.js`), and `src/render/view.js` (wrecks).
- Create: `src/render/wrecks.js`.
- Test: `tests/asteroids.test.js`, `tests/bodies.test.js`, and a new `tests/wrecks.test.js`.

**Interfaces:**
- `asteroids.js` exports `ROCK_LOOKS = { rock, ice, metal, carbon }`, each `{ tints: [6 hex], roughness, metalness }`.
  - `rock` keeps today's tints and values.
  - The others are mine:
    - ice: pale blue-whites, roughness 0.4, metalness 0.05;
    - metal: steel greys, roughness 0.5, metalness 0.6;
    - carbon: near-blacks, roughness 0.9, metalness 0.1.
  - `createAsteroids(sim)` uses `ROCK_LOOKS[sim.plan.material]`.
- `createPlanet(planet, starPos)` turns the surface so its local +Y is `planet.axis`, and the ring so its local +Z (the `RingGeometry` normal) is `planet.axis`. Ring radii come from `RING_INNER` and `RING_OUTER`.
- `wrecks.js`:
  - `hulkGeometry(wreck)` returns a non-indexed `BufferGeometry` with `position`, `normal` and `color`, merged across the hulk's pieces:
    - **Hull:** per piece, an 8-sided prism of radius `0.9r` from the first centre to the last, plus `0.4r` past each end, with tapered caps.
    - **Ribs:** rings of radius `0.95r` and width `0.12r` at every other centre.
    - **Greebles:** small boxes on the hull whose tops stay under `0.97r`.
    - **Colour:** vertex shades vary by panel.
  - `createWrecks(wrecks)` returns `{ object, dispose() }`: one mesh per hulk with a shared `MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0.4 })`.
  - The same seeded rng (from `wreck.seed`) decides the greebles, so the look is deterministic.

- [ ] **Step 1: Write the failing tests.**

```js
// asteroids.test.js
test('every rock material has a look', () => {
  for (const m of ROCK_MATERIALS) { assert.equal(ROCK_LOOKS[m].tints.length, 6); assert.ok(ROCK_LOOKS[m].roughness > 0); }
});
// bodies.test.js
test("a planet's surface and rings turn to its axis", () => {
  // planet { type:'gas', radius:500, pos:[2000,0,0], colors:[...], rings:true, axis: normalize([0.3,1,0.2]) }
  // ring mesh (RingGeometry child): Z rotated by its quaternion ≈ axis (dot > 0.9999)
  // surface mesh: Y rotated by its quaternion ≈ axis
});
// wrecks.test.js
test('every part of a hulk is drawn inside its collision spheres', () => {
  // for 3 hulks from planSector(seed, 'wrecks'): for each triangle of hulkGeometry,
  // its 3 vertices, 3 edge midpoints and centroid each lie within radius + 1e-6 of some sphere centre of that hulk
});
test('the hull fills its spheres (no invisible walls)', () => {
  // per piece: the largest distance of any vertex from the piece's axis line is >= 0.85 * radius
});
test('hulk geometry is deterministic', () => { /* positions arrays equal for the same wreck */ });
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, because `ROCK_LOOKS` and `wrecks.js` don't exist yet and the ring keeps its fixed rotation.
- [ ] **Step 3: Implement** the looks, the axis orientation and `wrecks.js`. Then add `createWrecks(sim.plan.wrecks)` to `view.js`, disposing it with the rest.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit**: `git commit -m "Sector variety: rock materials, planet axes and hulk meshes"`.

### Task 4: Nebula fog and clouds

**Files:**
- Modify: `src/gen/scene.js` (the `fog` and `clouds` keys), `src/render/backdrop.js`, `src/render/view.js` and `src/render/textures.js` (`cloudTexture()`).
- Set `fog: false` on the additive materials in `src/render/bodies.js`, `ships.js`, `drone.js`, `ordnance.js` and `camera.js`. The ones listed by `grep AdditiveBlending` that aren't ShaderMaterials (a ShaderMaterial already has fog off).
- Create: `src/render/nebula.js`.
- Test: `tests/scene.test.js`, then a browser check.

**Interfaces:**
- Plan:
  - `fog` is `null` outside a nebula. In a nebula it is `{ color, density }`:
    - `color` mixes the sky colours, `mixHex(colors[0], colors[1], 0.35)` scaled by 0.45 (mine);
    - `density` is `range(0.0026, 0.0034)`.
  - `clouds` is an empty list outside a nebula. In a nebula it holds 24 of `{ pos:[3] (within FIELD_RADIUS × 1.1, y × 0.5), radius: range(140, 320), tint: range(0, 1), opacity: range(0.10, 0.22), spin: range(−0.02, 0.02) }`.
  - Both come from `root.fork('fog')`.
- `createBackdrop(nebula, seed, fog)` takes new uniforms `uFogColor` and `uFogMix` (0 without fog, 0.7 with it). The final colour is `mix(sky, fogColor, uFogMix)`, and the stars are dimmed by `1 − 0.75 × uFogMix`.
- `createClouds(clouds, colors)` returns `{ object, update(time), dispose() }`:
  - Each cloud is a sprite with `cloudTexture()`, coloured `mix(colors[0], colors[1], tint)`.
  - Material: normal blending, `transparent`, `depthWrite: false`, and fog left on.
  - Each sprite sways ±40 units on a slow sine and turns at `spin` rad/s.
- `view.js`:
  - With a fog plan, set `scene.fog = new THREE.FogExp2(fog.color, fog.density)` and add the clouds.
  - `dispose()` sets `scene.fog = null` and disposes the clouds.

- [ ] **Step 1: Write the failing tests** in `scene.test.js`.

```js
test('a nebula is foggy with drifting clouds; other sectors are clear', () => {
  // planSector(4, 'nebula'): fog.density in [0.0026, 0.0034]; Number.isInteger(fog.color); clouds.length === 24;
  //   every cloud radius in [140, 320], opacity in [0.10, 0.22]
  // every other environment (seed 4): fog === null, clouds.length === 0
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, because `fog` is undefined.
- [ ] **Step 3: Implement** the plan keys, the backdrop fog mix, `nebula.js`, `cloudTexture()` (a canvas of several soft offset radial blobs), the fog setup and reset in the view, and `fog: false` on the additive materials.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Browser check (Review Focus 5).**
  - Build, then open a fresh background tab at the preview, launch, and build a nebula with `starwake` debug (`build` via Shift+N until NEBULA).
  - Confirm `gfx.scene.fog` is a `FogExp2`.
  - Traverse the scene: no material has additive blending with `fog: true`.
  - Press N until a non-nebula sector comes up, and confirm `scene.fog === null`.
  - Take a screenshot.
- [ ] **Step 6: Commit**: `git commit -m "Sector variety: nebula fog and clouds"`.

### Task 5: HUD, Shift+N, docs and the browser pass

**Files:**
- Modify: `src/gen/scene.js` (`nextEnvironment`), `src/ui/hud.js` (`sectorLabel`), `src/main.js`, `README.md`, `CHANGELOG.md`, `docs/2026-11-17-space-game-design.md` and the spec.
- Test: `tests/scene.test.js` and `tests/hud.test.js`.

**Interfaces:**
- `nextEnvironment(env: string)` returns the environment after `env` in `ENVIRONMENTS`, wrapping from `wrecks` to `belt`.
- `sectorLabel(sim)` returns `` `SANDBOX · ${ENVIRONMENT_NAMES[sim.plan.environment].toUpperCase()} · SEED ${sim.seed}` ``. The HUD's status line uses it.
- `main.js`:
  - `build(seed, environment = null)`.
  - `KeyN` with Shift calls `build(randomSeed(), nextEnvironment(sim.plan.environment))`; plain N calls `build(randomSeed())`.
  - Both show the message `NEW SECTOR · <ENV NAME> · SEED n`.
  - `DEBUG_KEYS` gains `['Shift+N', 'New sector of the next environment type']`.

- [ ] **Step 1: Write the failing tests.**

```js
test('Shift+N steps through the environments in order', () => {
  assert.deepEqual(ENVIRONMENTS.map(nextEnvironment), ['ringed', 'corona', 'nebula', 'wrecks', 'belt']);
});
test('the status line names the environment', () => {
  assert.equal(sectorLabel({ seed: 12345, plan: { environment: 'wrecks' } }), 'SANDBOX · WRECK FIELD · SEED 12345');
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, because neither function is exported yet.
- [ ] **Step 3: Implement**, then update the docs:
  - README: the debug keys and a short paragraph on environments;
  - CHANGELOG: an `[Unreleased]` entry;
  - design doc: the environments now built, and their gameplay effects;
  - spec: the calls made while building.
- [ ] **Step 4: Run `npm test` and `npm run build`.** Expected: all PASS, and the build under 200 KB.
- [ ] **Step 5: Browser pass.**
  - Use a fresh background tab with an in-memory loadout.
  - Visit each of the five environments with Shift+N. For each one: screenshot it, read the status line, fly a few seconds, and read the console for errors.
  - Fire at a hulk and see sparks.
  - Check that FPS holds against the belt.
  - Close the tab, reset the viewport, and confirm `starwake:loadout` is null.
- [ ] **Step 6: Commit**: `git commit -m "Sector variety: HUD environment name, Shift+N and docs"`.
