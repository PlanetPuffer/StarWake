// A city's life (docs/superpowers/specs/2026-12-07-city-look-design.md §6 to §9): its lanes clear of what is solid, the
// domes and the targets; its counts and draws per quality; nothing made per frame; nothing the sim can tell; and no
// light red or bright enough to bloom. Node has no WebGL, so the scene and the layout are checked, not a picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createSim } = await import('../src/sim/world.js');
const { planLife, COUNTS, KINDS } = await import('../src/render/citylayout.js');
const { CRAFT, VARIANT, keepsOf, shuttleAt, solidsOf } = await import('../src/gen/citytraffic.js');
const { createCityLife, craftGeometry, COLOURS } = await import('../src/render/citylife.js');
const { createSurfaceWorld } = await import('../src/render/surface.js');
const noBake = () => () => {}; // nothing is drawn here (see gfx.bake)
const { buildingsGeometry, setLook, withWindows } = await import('../src/render/buildings.js');
const { LOOKS, cityLook } = await import('../src/render/palettes.js');
const { SURFACE, createTerrain, planSurface } = await import('../src/gen/terrain.js');
const { controls, run } = await import('./simkit.js');
const { detailOf } = await import('../src/render/citydetail.js');
const { createCity } = await import('../src/gen/city.js');
const { fieldChunks } = await import('../src/gen/props.js');
const buildingsMaterial = () => withWindows(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));

const citySim = (seed) => createSim({ seed, surface: { biome: 'city' }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 } });
/** Seeds with and without a convoy: the first few, then the first with one. */
const SEEDS = [1, 2, 8];
let convoySeed = 3;
while (!citySim(convoySeed).convoy) convoySeed++;
const cities = [...SEEDS, convoySeed].map((seed) => { const sim = citySim(seed); return { seed, sim, life: planLife(sim), flown: sim.traffic.plan }; });
const flat = (x, z, p) => Math.hypot(x - p.x, z - p.z);

test('no two street lamps stand together: one at each corner, not two', () => {
  for (const { seed, life } of cities) {
    const cells = new Map();
    for (const { kind, pos: [x, , z] } of life.lights.list) {
      if (kind !== KINDS.lamp) continue;
      const i = Math.floor(x / 10), j = Math.floor(z / 10);
      for (let a = i - 1; a <= i + 1; a++) {
        for (let b = j - 1; b <= j + 1; b++) for (const [ox, oz] of cells.get(`${a},${b}`) ?? []) assert.ok(Math.hypot(x - ox, z - oz) >= 8, `seed ${seed}: two lamps at ${Math.round(x)}, ${Math.round(z)}`);
      }
      if (!cells.has(`${i},${j}`)) cells.set(`${i},${j}`, []);
      cells.get(`${i},${j}`).push([x, z]);
    }
  }
});

/** The nearest any of `solids` comes to (x, y, z), from its surface. */
const gap = (solids, x, y, z) => solids.reduce((least, [sx, sy, sz, r]) => (Math.abs(sx - x) - r > least || Math.abs(sz - z) - r > least ? least : Math.min(least, Math.hypot(sx - x, sy - y, sz - z) - r)), Infinity);

test('every lane keeps 15 off what is solid, 20 off the domes and 80 off the targets and generators, and is 120 long', () => {
  for (const { seed, sim, flown: life } of cities) {
    const all = solidsOf(sim), keeps = keepsOf(sim);
    assert.ok(sim.domes.length && keeps.length > sim.domes.length, `seed ${seed} has no domes or targets to keep off`);
    assert.ok(life.lanes.length > 100, `seed ${seed}: ${life.lanes.length} lanes`);
    for (const [n, { a, b }] of life.lanes.entries()) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      assert.ok(long >= 119.9, `a lane ${long.toFixed(0)} long`);
      if (n % 5) continue; // a fifth of them, finely
      const beside = (i, v, r) => v + r + 20 >= Math.min(a[i], b[i]) && v - r - 20 <= Math.max(a[i], b[i]);
      const solids = all.filter(([x, , z, r]) => beside(0, x, r) && beside(2, z, r));
      for (let d = 0; d <= long; d += 3) {
        const [x, y, z] = [0, 1, 2].map((i) => a[i] + ((b[i] - a[i]) * d) / long);
        assert.ok(gap(solids, x, y, z) >= 15, `seed ${seed}: a lane ${gap(solids, x, y, z).toFixed(1)} off a solid at ${[x, y, z].map(Math.round)}`);
        for (const dome of sim.domes) assert.ok(dome.center.distanceTo(new THREE.Vector3(x, y, z)) >= dome.radius + 20, `seed ${seed}: a lane in a dome`);
        for (const [kx, ky, kz] of keeps) assert.ok(Math.hypot(x - kx, y - ky, z - kz) >= 80, `seed ${seed}: a lane by a target`);
      }
    }
  }
});

test('no lane runs inside the bowl, though it is open over a crossing', () => {
  let bowls = 0;
  for (let seed = 1; bowls < 3; seed++) {
    const sim = citySim(seed), l = sim.landmark;
    if (l.kind !== 'bowl') continue;
    bowls++;
    const top = sim.terrain.surfaceAt(l.x, l.z) + l.height;
    for (const { a, b } of sim.traffic.plan.lanes) for (let t = 0; t <= 1; t += 0.02) {
      const [x, y, z] = a.map((v, i) => v + (b[i] - v) * t);
      assert.ok(y >= top || flat(x, z, l) >= l.reach - 1e-6, `seed ${seed}: a lane in the bowl at ${[x, y, z].map(Math.round)}`);
    }
  }
});

test('traffic runs both ways along the avenues, in the sky, and across downtown; over a rail it rides above the deck', () => {
  for (const { seed, sim, flown: life } of cities) {
    for (const kind of ['avenue', 'sky', 'diagonal']) assert.ok(life.lanes.some((l) => l.kind === kind), `seed ${seed}: no ${kind} lane`);
    for (const axis of [0, 2]) {
      const ways = new Set(life.lanes.filter((l) => l.kind === 'avenue' && Math.abs(l.b[axis] - l.a[axis]) > 100).map((l) => Math.sign(l.b[axis] - l.a[axis])));
      assert.equal(ways.size, 2, `seed ${seed}: one way only`);
    }
    for (const line of sim.rails?.lines ?? []) {
      for (const n of line.deck) {
        for (const { a, b, kind } of life.lanes) {
          if (kind !== 'avenue') continue;
          const dx = b[0] - a[0], dz = b[2] - a[2], t = ((n.x - a[0]) * dx + (n.z - a[2]) * dz) / (dx * dx + dz * dz);
          if (t < 0 || t > 1 || Math.hypot(a[0] + dx * t - n.x, a[2] + dz * t - n.z) > 4) continue;
          const y = a[1] + (b[1] - a[1]) * t;
          assert.ok(y > n.y + 15, `seed ${seed}: a lane ${(y - n.y).toFixed(0)} over the deck`);
        }
      }
    }
  }
});

test('a shuttle or two leave the spaceport, up and out clear of everything solid', () => {
  for (const { seed, sim, flown: life } of cities) {
    assert.ok(life.shuttles.length >= 1 && life.shuttles.length <= 2, `seed ${seed}: ${life.shuttles.length} shuttles`);
    const solids = solidsOf(sim);
    for (const { a, b } of life.shuttles) {
      assert.ok(sim.props.some((p) => p.kind === 'landing pad' && flat(a[0], a[2], p) <= p.size), 'not off a pad');
      assert.ok(b[1] >= sim.terrain.mean + 299);
      for (let u = 0; u <= 1; u += 0.004) assert.ok(gap(solids, ...shuttleAt(a, b, u)) >= 15, `seed ${seed}: a shuttle by a solid`);
    }
  }
});

test('the same city has the same life', () => {
  assert.deepEqual(planLife(cities[0].sim), cities[0].life);
  const bare = ({ lanes, shuttles, rounds }) => ({ lanes, shuttles, rounds });
  assert.deepEqual(bare(citySim(cities[0].seed).traffic.plan), bare(cities[0].flown));
});

test('480 craft, the 160 Low draws far off spread over the city as all are; lights within 6,000 and 3,000', () => {
  for (const { seed, life, flown: { small, shuttles } } of cities) {
    assert.equal(small.length, CRAFT);
    const near = (list) => list.filter((c) => Math.hypot(c.a[0], c.a[2]) < 900).length / list.length;
    assert.ok(Math.abs(near(small.slice(0, COUNTS.low.craft)) - near(small)) < 0.12, `seed ${seed}: low's traffic is not spread as high's`);
    assert.equal(small.filter((c) => c.shuttle).length, shuttles.length);
    assert.ok(small.slice(0, shuttles.length).every((c) => c.shuttle), 'low loses its shuttles');
    assert.ok(life.lights.list.length <= COUNTS.high.lights && life.lights.list.length > 2000);
    assert.ok(life.lights.low <= COUNTS.low.lights);
    for (const [i, l] of life.lights.list.entries()) {
      if (l.kind !== KINDS.lamp) assert.ok(i < life.lights.low, `seed ${seed}: low quality drops a light that is no lamp`);
    }
  }
});

test('every tall top blinks, every spire and stack flashes and every pad is ringed', () => {
  for (const { seed, sim, life } of cities) {
    const lit = (p, kind) => life.lights.list.some((l) => l.kind === KINDS[kind] && flat(l.pos[0], l.pos[2], p) < 1 && Math.abs(l.pos[1] - (p.y + p.height)) < 3);
    for (const p of sim.props) {
      if (p.kind === 'smokestack' || p.shape === 'spire') assert.ok(lit(p, 'strobe'), `seed ${seed}: a ${p.kind} without a strobe`);
      else if (p.height > 100 && (p.shape === 'tower' || p.shape === 'stepped') && p.kind !== 'pier') assert.ok(lit(p, 'air'), `seed ${seed}: a ${p.kind} ${p.height.toFixed(0)} high without a light`);
      if (p.kind === 'landing pad') assert.equal(life.lights.list.filter((l) => l.kind === KINDS.pad && flat(l.pos[0], l.pos[2], p) < p.size).length, 12);
    }
  }
});

test('plumes keep 100 from the domes and generators; 4 to 6 searchlights stand 200 from any dome', () => {
  for (const { seed, sim, life } of cities) {
    assert.ok(life.stacks.length <= COUNTS.high.stacks);
    for (const [x, , z] of life.stacks) {
      for (const d of sim.domes) assert.ok(flat(x, z, d.center) >= d.radius + 100, `seed ${seed}: a plume by a dome`);
      for (const [kx, , kz] of keepsOf(sim)) assert.ok(Math.hypot(x - kx, z - kz) >= 100, `seed ${seed}: a plume by a target`);
    }
    assert.ok(life.beams.length >= 4 && life.beams.length <= 6, `seed ${seed}: ${life.beams.length} searchlights`);
    for (const { pos } of life.beams) for (const d of sim.domes) assert.ok(flat(pos[0], pos[2], d.center) >= d.radius + 200, `seed ${seed}: a searchlight by a dome`);
  }
  assert.ok(cities.some((c) => c.life.stacks.length > 0), 'no steam anywhere');
});

const drawn = (life) => life.object.children.filter((o) => o.visible);

test('at most five draws on high and three on low, in every palette, each within its quality', () => {
  const { sim, life: layout } = cities[0];
  for (const look of LOOKS) {
    const life = createCityLife(sim, look, layout);
    life.update(1, 1, 'high');
    assert.ok(drawn(life).length <= 5, `${look.name}: ${drawn(life).length} draws on high`);
    const names = new Set(drawn(life).map((o) => o.name));
    assert.equal(names.has('city searchlights'), look.dusk >= 0.5, `${look.name}: searchlights`);
    assert.equal(names.has('city glows'), look.dusk > 0, `${look.name}: traffic glows`);
    const get = (name) => life.object.getObjectByName(name);
    assert.equal(get('city traffic').count, 480);
    assert.equal(get('city steam').geometry.drawRange.count, layout.stacks.length * 16);
    life.update(2, 2, 'low');
    assert.ok(drawn(life).length <= 3, `${look.name}: ${drawn(life).length} draws on low`);
    assert.equal(get('city traffic').count, 480); // (all that is near you is drawn: the shader leaves out the far ones)
    assert.equal(get('city lights').geometry.drawRange.count, layout.lights.low);
    assert.equal(get('city steam').geometry.drawRange.count, layout.stacks.length * 6);
    life.dispose();
  }
});

test('a frame in which nothing is shot only sets uniforms: no object, geometry, material or buffer is made or written', () => {
  const { sim, life: layout } = cities[0];
  const life = createCityLife(sim, LOOKS[1], layout);
  const state = () => life.object.children.map((o) => [o, o.geometry, o.material, ...Object.values(o.geometry.attributes).map((a) => a.version), o.instanceMatrix?.version, o.instanceColor?.version]);
  life.update(0, 0, 'high');
  const before = state();
  for (let i = 0; i < 100; i++) life.update(i / 60, i / 60, i % 30 < 15 ? 'high' : 'low');
  const now = state();
  assert.equal(now.length, before.length);
  now.forEach((row, i) => row.forEach((v, k) => assert.equal(v, before[i][k])));
  life.dispose();
});

test('what is shot is told to the drawing once: its wreck and three pieces fall, nothing unfilled is drawn, and another palette draws it as it stands', () => {
  const sim = citySim(5), { traffic } = sim, life = createCityLife(sim, LOOKS[1]), mesh = life.object.getObjectByName('city traffic'), glows = life.object.getObjectByName('city glows');
  const at = (m, name, i) => { const a = m.geometry.attributes[name]; return [...a.array.slice(i * a.itemSize, (i + 1) * a.itemSize)]; };
  life.update(0, 0, 'high');
  const lost = traffic.craft.filter((c) => c.kind === 'car' && traffic.whereIs(c, 0, {}).size > 0.99).slice(0, 2);
  for (const c of lost) traffic.blast(traffic.whereIs(c, 0, {}), 0.5, 50);
  life.update(0, 0, 'high');
  const gone = traffic.craft.filter((c) => c.gone < Infinity && !c.round);
  assert.equal(mesh.count, traffic.plan.small.length + 3 * gone.length);
  for (let i = traffic.plan.small.length; i < mesh.count; i++) assert.ok(at(mesh, 'aMove', i)[1] > 0 && at(mesh, 'aMove', i)[2] > 9.5 && Math.hypot(...at(mesh, 'aSlip', i).slice(0, 3)) > 0.99, 'a slot with nothing in it is drawn');
  const again = createCityLife(sim, LOOKS[2]), other = again.object.getObjectByName('city traffic');
  for (const c of traffic.plan.small) for (const name of ['aFrom', 'aTo', 'aMove', 'aShy', 'aSlip']) {
    assert.deepEqual(at(mesh, name, c.index), at(other, name, c.index), `${name} of ${c.index}`);
    for (const k of glows ? [0, 1] : []) assert.deepEqual(at(glows, name, c.index * 2 + k), at(mesh, name, c.index), `its lights' ${name}`);
  }
  const { version } = mesh.geometry.attributes.aFrom;
  life.update(1, 1, 'high');
  assert.equal(mesh.geometry.attributes.aFrom.version, version);
  life.dispose();
  again.dispose();
});

test('the sim cannot tell: a city flown with its life built runs as one without', () => {
  const state = (sim) => JSON.stringify([sim.player.flight.position, sim.enemies.map((e) => [e.id, e.alive, e.flight.position]), sim.props.length, sim.clearings, sim.domes.map((d) => [d.strain, d.up])]);
  const a = citySim(2), b = citySim(2);
  const world = createSurfaceWorld(b, new THREE.Group(), new THREE.Scene(), noBake), camera = new THREE.PerspectiveCamera();
  assert.equal(state(a), state(b), 'building the view changed the sim');
  const make = (sim) => () => controls(sim, { throttle: 1, fire: true });
  for (let k = 0; k < 6; k++) {
    run(a, 0.5, make(a));
    run(b, 0.5, make(b));
    world.update(k / 2, camera, 'high');
  }
  assert.equal(state(a), state(b));
  world.dispose();
});

test('a surface city draws its life, redraws it in the next palette and frees it', () => {
  const sim = cities[0].sim, root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), noBake);
  const lives = () => root.children.filter((o) => o.name === 'city life');
  assert.equal(lives().length, 1);
  const first = lives()[0];
  world.nextLook();
  assert.equal(lives().length, 1);
  assert.notEqual(lives()[0], first);
  let freed = 0;
  for (const o of lives()[0].children) o.geometry.addEventListener('dispose', () => freed++);
  const want = lives()[0].children.length;
  world.dispose();
  assert.equal(freed, want);
});

test('no city light is red, and none is bright enough to bloom', () => {
  const beacon = new THREE.Color(0xff5547).getHSL({});
  const colours = [...Object.entries(COLOURS), ...LOOKS.flatMap((l) => l.accents.map((hex) => [`${l.name} accent`, new THREE.Color(hex).toArray()]))];
  for (const [name, [r, g, b]] of colours) {
    const { h, s } = new THREE.Color(r, g, b).getHSL({});
    const apart = Math.min(Math.abs(h - beacon.h), 1 - Math.abs(h - beacon.h)) * 360;
    assert.ok(apart > 25 || s <= 0.5, `${name} is ${apart.toFixed(0)}° from the beacon's red at saturation ${s.toFixed(2)}`);
    assert.ok(0.2126 * r + 0.7152 * g + 0.0722 * b <= 0.68, `${name} would bloom`);
  }
});

test("the craft are small: 4 to 6 long, a shuttle two and a half times that, and each variant has a head and a tail", () => {
  const geo = craftGeometry(), pos = geo.attributes.position, part = geo.attributes.part, lamp = geo.attributes.lamp, color = geo.attributes.color;
  for (const [name, variant] of Object.entries(VARIANT)) {
    let lo = Infinity, hi = -Infinity, head = false, tail = false;
    for (let i = 0; i < pos.count; i++) {
      if (part.getX(i) !== variant) continue;
      lo = Math.min(lo, pos.getX(i));
      hi = Math.max(hi, pos.getX(i));
      if (lamp.getX(i) > 0) {
        if (pos.getX(i) > 0) head = true; else tail = true;
        // A lamp's face takes no light and no tint, so all it gives off is its colour, under the bloom's threshold.
        assert.equal(color.getX(i) + color.getY(i) + color.getZ(i), 0, `a ${name}'s lamp is lit by the scene too`);
      }
    }
    assert.ok(hi - lo >= 4 && hi - lo <= 6.2, `a ${name} ${(hi - lo).toFixed(1)} long`);
    assert.ok(head && tail, `a ${name} without its lamps`);
  }
  const corners = Object.values(VARIANT).map((v) => geo.index.array.filter((i) => part.getX(i) === v).length / 3);
  assert.ok(corners.every((n) => n > 0 && n <= 128), `craft of ${corners} triangles`);
  assert.ok(pos.count <= 450, `${pos.count} corners run for every craft`);
});

test("the craft's, lights', beams' and steam's shaders patch three's own", () => {
  const { sim, life: layout } = cities[0];
  const life = createCityLife(sim, LOOKS[cityLook(2)], layout);
  const LIB = { MeshLambertMaterial: 'lambert', PointsMaterial: 'points', MeshBasicMaterial: 'basic' };
  for (const o of createCityLife(sim, LOOKS[1], layout).object.children.concat(life.object.children)) {
    const lib = THREE.ShaderLib[LIB[o.material.type]];
    const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    o.material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.uTime, `${o.name} is not told the time`);
    assert.ok(shader.vertexShader.includes('vFogPosition = mvPosition.xyz'), `${o.name} is not in the radial fog`);
  }
  life.dispose();
});

test('about a third of the signs come alive', () => {
  let signs = 0, alive = 0;
  for (const { sim } of cities) {
    const geo = buildingsGeometry(sim.props, { look: LOOKS[1] });
    const facade = geo.attributes.facade, glow = geo.attributes.glow;
    for (let i = 0; i < facade.count; i += 36) { // a box's corners
      if (facade.getX(i) !== 0 || glow.getX(i) + glow.getY(i) + glow.getZ(i) === 0) continue;
      signs++;
      if (facade.getW(i) > 0) alive++;
    }
    geo.dispose();
  }
  assert.ok(signs > 50 && alive > signs * 0.1 && alive < signs * 0.45, `${alive} of ${signs}`);
});

test('a cycling sign always has another colour to turn to', () => {
  const material = buildingsMaterial();
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  material.onBeforeCompile(shader);
  for (const look of LOOKS) {
    setLook(material.userData.windows, look);
    const { uSignNext, uSignElse } = shader.uniforms;
    assert.ok(!uSignNext.value.equals(uSignElse.value), `${look.name}: a sign of the second accent stays put`);
  }
  assert.ok(shader.fragmentShader.includes('uSignElse'));
});

test("on low quality the road's pools are only where its lamps are, every 80", () => {
  const sim = cities[0].sim, root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), noBake), camera = new THREE.PerspectiveCamera();
  const ground = root.children.find((m) => m.isMesh && m.geometry.index && m.geometry.attributes.position.count === 33 * 33).material;
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  ground.onBeforeCompile(shader);
  world.update(1, camera, 'high');
  assert.equal(shader.uniforms.uLampEvery.value, 40);
  world.update(2, camera, 'low');
  assert.equal(shader.uniforms.uLampEvery.value, 80);
  const life = cities[0].life, low = life.lights.list.slice(0, life.lights.low).filter((l) => l.kind === KINDS.lamp);
  for (const { pos: [x, , z] } of low) {
    const along = Math.abs(Math.abs(x % 160) - 18) < 1 || Math.abs(Math.abs(x % 160) - 142) < 1 ? z : x;
    assert.ok(Math.abs((((along - 20) % 80) + 80) % 80) < 1, `a low lamp off its pool at ${x}, ${z}`);
  }
  world.dispose();
});

test('steam is drawn before the glows, so a plume never washes over a beacon', () => {
  const life = createCityLife(cities[0].sim, LOOKS[1], cities[0].life);
  assert.equal(life.object.getObjectByName('city steam').renderOrder, -1);
  life.dispose();
});

test("no roof plant covers a tower's light", () => {
  const terrain = createTerrain(planSurface(1, 'city'));
  const city = createCity(terrain, 1, []);
  let towers = 0;
  for (const p of fieldChunks(SURFACE.half).flatMap(([i, j]) => city.chunk(i, j))) {
    if (p.shape !== 'tower' && p.shape !== 'spire') continue;
    towers++;
    const light = p.y + p.height + 1.6;
    for (const d of detailOf(p, LOOKS[0]).filter((q) => q.kind === 'vent')) {
      const inside = Math.hypot(d.at[0] - p.x, d.at[2] - p.z) < Math.min(d.size[0], d.size[2]) / 2 && Math.abs(d.at[1] - light) < d.size[1] / 2;
      assert.ok(!inside, `plant over the light of a ${p.kind}`);
    }
  }
  assert.ok(towers > 100);
});
