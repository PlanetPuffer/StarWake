// The life on the planets (src/render/planetlife): that herds and flocks keep to the ground they can stand on and clear of all that is solid, whatever
// you do over them; that they are few and small, far from the targets and in nobody's warning colours; and that Low has none of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES } from '../src/gen/terrain.js';
import { createRng } from '../src/core/rng.js';
import { createSim } from '../src/sim/world.js';
import { checkModel } from '../scripts/studio/check.js';
import { CONVOYS, convoyKind } from '../src/gen/convoys.js';
import { createProps } from '../src/gen/props.js';
import { roadCutting } from '../src/render/convoy.js';
import { radialFog } from '../src/render/fog.js';
import { FLIERS, GRAZERS } from '../src/render/planetlife/beasts.js';
import { FLOCKS, flockReach } from '../src/render/planetlife/flocks.js';
import { GROUND_LIFE, groundLife } from '../src/render/planetlife/groundlife.js';
import { HERDS } from '../src/render/planetlife/herds.js';
import { createPlanetLife } from '../src/render/planetlife/index.js';
import { REST, surveyLand } from '../src/render/planetlife/land.js';
import { createHerd } from '../src/render/planetlife/roam.js';
import { createWater } from '../src/render/water.js';
import { inRun } from './simkit.js';
import { kept } from './lifekit.js';

const SEEDS = [1, 2, 3, 4, 5].map((n) => n * 7919), GRAZED = Object.keys(HERDS);
const landed = (biome, seed) => createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });

/** The life over `sim`, flown round by `fly(x, y, z, vx, vz, seconds)`. */
function alive(sim, { cut = null, stones = null, props = null, ground = [], quality = 'high', at = [0, 0], strength = 1.7 } = {}) {
  const root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, strength), white = new THREE.Color(1, 1, 1), water = sim.terrain.plan.biome === 'ocean' ? createWater({ horizon: white, sunDir: sun.position, sunColor: white }) : null;
  sun.position.set(600, 600, 200);
  const life = createPlanetLife(sim, root, { ground, sun, clouds: { lit: new THREE.Color(1, 1, 1), shade: new THREE.Color(0.5, 0.5, 0.5) }, stones, props, cut, water });
  const ship = { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
  let time = 0;
  const fly = (x, y, z, vx = 0, vz = 0, seconds = 1 / 60, dt = 1 / 60) => { ship.velocity.set(vx, 0, vz); for (let t = 0; t < seconds; t += dt) { ship.position.set(x + vx * t, y, z + vz * t); time += dt; life.update(time, ship, quality); } };
  fly(at[0], 5000, at[1], 0, 0, 15);
  return { life, root, sun, fly, herds: () => life.parts.find((p) => p.herds)?.herds.filter(Boolean) ?? [], flocks: () => life.parts.find((p) => p.flocks).flocks.filter(Boolean) };
}
/** The ground at (x, z) as surface.js draws it: flat between its own corners. */
function drawnAt(terrain, x, z) {
  const a = Math.floor(x / 10) * 10, b = Math.floor(z / 10) * 10, u = (x - a) / 10, v = (z - b) / 10, h = (i, j) => terrain.heightAt(a + i * 10, b + j * 10);
  return u + v < 1 ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(0, 1) - h(0, 0)) : h(1, 1) + (1 - u) * (h(0, 1) - h(1, 1)) + (1 - v) * (h(1, 0) - h(1, 1));
}
/** What stands within `far` of (x, z) in the sim. */
const solids = (sim, x, z, far) => sim.obstacleGrid.query(new THREE.Vector3(x, sim.terrain.heightAt(x, z), z), far, []);

for (const biome of GRAZED) {
  test(`${biome}: a herd run at from every side never leaves ground it can stand on, nor goes through anything`, () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const sim = landed(biome, seed), { terrain } = sim, { herds, fly } = alive(sim), level = terrain.plan.liquid?.level ?? -Infinity;
      for (const herd of herds()) {
        const { mid } = herd.land, near = solids(sim, mid.x, mid.z, 400);
        const check = (doing) => { for (const b of herd.beasts) for (const along of [-0.5, 0, 0.5]) { // tail, middle, nose
          const x = b.x + Math.cos(b.dir) * b.long * along, z = b.z + Math.sin(b.dir) * b.long * along, y = herd.land.heightAt(x, z), say = `${seed} ${doing}`;
          assert.ok(y > level, `${say}: in the ${terrain.plan.liquid?.kind}`);
          assert.ok(Math.abs(y - herd.land.heightAt(b.x, b.z)) <= Math.abs(along) * b.long * HERDS[biome].steep * 1.5 + 0.01, `${say}: up a wall or in a hole`);
          for (const { pos, radius } of near) assert.ok(Math.hypot(pos.x - x, pos.z - z) > radius || pos.y - radius > y + b.long, `${say}: through what is solid`);
          for (const p of terrain.pads) assert.ok(Math.hypot(p.x - x, p.z - z) > p.radius, `${say}: on a target's ground`);
          seen++;
        } };
        for (let k = 0; k < 30; k++) { fly(mid.x, mid.y + 900, mid.z, 0, 0, 1); check('grazing'); }
        for (let side = 0; side < 8; side++) {
          const a = (side / 8) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
          for (let d = -260; d < 260; d += 9) { fly(mid.x + c * d, mid.y + 35, mid.z + s * d, c * 90, s * 90, 0.1); check(`run at from side ${side}`); }
        }
        const { beasts } = herd; // and none through another for long
        let on = 0;
        for (const p of beasts) for (const q of beasts) if (p !== q && Math.hypot(p.x - q.x, p.z - q.z) < 0.25 * p.long) on++;
        assert.ok(on <= 2, `${seed}: ${on} in one another`);
      }
    }
    assert.ok(seen > 5000, `${biome}: herds were met (${seen})`);
  });
}

/** Pairs of `beasts` with less than `share` of a body between their middles. */
const inside = (beasts, share) => beasts.flatMap((p, i) => beasts.slice(0, i).filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < share * Math.min(p.long, q.long))).length;

test('a herd whose middle lies at the tip of its ground is made with every beast on a place of its own', () => {
  for (const biome of GRAZED.filter((b) => !HERDS[b].gap)) for (let seed = 1; seed <= 24; seed++) {
    const roomAt = (x, z) => Math.max(0, Math.min(z + 2, (z < 14 ? 9 : 44) - Math.abs(x), 60 - z)), openAt = (x, z) => roomAt(x, z) > 0; // a neck, open ground beyond it, nothing behind
    const { beasts } = createHerd({ mid: { x: 0, y: 0, z: 0 }, openAt, roomAt }, HERDS[biome], createRng(seed));
    assert.ok(beasts.every((b) => openAt(b.x, b.z)), `${biome} ${seed}: on open ground`);
    assert.equal(inside(beasts, 0.6), 0, `${biome} ${seed}: in one another with ground to spare`);
  }
});

test('a herd is drawn standing on the ground as it is drawn, and runs from you', () => {
  const sim = landed('rocky', 7919), { herds, fly, root } = alive(sim), herd = herds()[0], { mid } = herd.land, before = herd.beasts.map((b) => ({ x: b.x, z: b.z }));
  fly(mid.x - 150, mid.y + 40, mid.z, 90, 0, 3);
  const ran = herd.beasts.map((b, i) => Math.hypot(b.x - before[i].x, b.z - before[i].z));
  assert.ok(ran.reduce((s, v) => s + v, 0) / ran.length > 25, `they ran ${ran.map(Math.round)}`);
  assert.ok(new Set(herd.beasts.map((b) => Math.sign(b.z - mid.z))).size === 2, 'to either side');
  const at = root.getObjectByName('herds').children[0].geometry.attributes.aAt.array;
  for (let i = 0; i < 12; i++) assert.ok(Math.abs(at[i * 4 + 1] - drawnAt(sim.terrain, at[i * 4], at[i * 4 + 2])) < 1, 'on the ground');
});

test('a beast goes round a loose stone', () => {
  const sim = landed('rocky', 7919), stones = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.Material(), 1), m = new THREE.Matrix4(), { herds, fly } = alive(sim, { stones }), herd = herds()[0], { mid } = herd.land;
  const open = Array.from({ length: 24 }, (_, k) => [mid.x + 34 * Math.cos(k * 0.26), mid.z + 34 * Math.sin(k * 0.26)]).find(([x, z]) => herd.beasts.every((b) => Math.hypot(b.x - x, b.z - z) > 12));
  stones.setMatrixAt(0, m.makeScale(6, 6, 6).setPosition(open[0], mid.y, open[1]));
  fly(mid.x, mid.y + 900, mid.z, 0, 0, 1);
  for (let k = 0; k < 60; k++) { const a = k; fly(mid.x - Math.cos(a) * 60, mid.y + 30, mid.z - Math.sin(a) * 60, Math.cos(a) * 60, Math.sin(a) * 60, 0.5); for (const b of herd.beasts) assert.ok(Math.hypot(b.x - open[0], b.z - open[1]) > 6, 'through a stone'); }
});

for (const biome of BIOMES) {
  test(`${biome}: flocks clear the land and all that stands on it, and those that sit do so where a beast could`, () => {
    let sat = 0;
    for (const seed of SEEDS) {
      const sim = landed(biome, seed), { terrain } = sim, level = terrain.plan.liquid?.level ?? -Infinity, out = [0, 0, 0], hang = FLOCKS[biome].bells ? 1.5 : 0;
      let met = 0;
      for (const at of [[0, 0], [-1200, 900], [1100, -1100]]) for (const { fly, flock } of (({ flocks, fly }) => flocks().map((flock) => ({ fly, flock })))(alive(sim, { at }))) {
        met++;
        const { mid } = flock, near = sim.obstacleGrid.queryBox(new THREE.Vector3(mid.x - 200, -500, mid.z - 200), new THREE.Vector3(mid.x + 200, 2000, mid.z + 200), []), far = { x: mid.x, y: 5000, z: mid.z };
        if (flock.down) sat++;
        for (const ship of [far, { x: mid.x - 60, y: mid.y + 40, z: mid.z }, { x: mid.x, y: flock.alt + 5, z: mid.z + 20 }]) for (let k = 0; k < 24; k++) {
          fly(ship.x, ship.y, ship.z, 0, 0, 0.4, 1 / 20);
          for (let n = 0; n < flock.birds.length; n++) {
            const [x, y, z] = flock.at(n, k * 1.9, ship, out), low = y - hang * flock.birds[n].wide;
            assert.ok(low > Math.max(level, drawnAt(terrain, x, z)), `${seed}: in the ground (${(low - drawnAt(terrain, x, z)).toFixed(1)}, up ${flock.up(n)})`);
            for (const { pos, radius } of near) assert.ok(Math.hypot(pos.x - x, pos.y - y, pos.z - z) > radius, `${seed}: through what is solid`);
          }
        }
      }
      assert.ok(met > 0, `${seed}: none`);
    }
    assert.ok(FLOCKS[biome].down < 0.3 || sat > 0, 'some sit');
  });
}

test('they are few and small: near you at once a few dozen, a beast no longer than your ship is wide, a bird no wider than half of it', () => {
  for (const [biome, k] of Object.entries(HERDS)) {
    assert.ok(k.herds <= 3 && k.herds * k.of <= 36, biome);
    if (biome !== 'alien') assert.ok(k.long[0] >= 6 && k.long[1] <= 10, biome);
    const box = GRAZERS[biome]().boundingBox;
    assert.ok(biome !== 'alien' || (box.max.y / (box.max.z - box.min.z)) * k.long[1] < 60, 'a giant half as high as it was');
  }
  for (const [biome, k] of Object.entries(FLOCKS)) assert.ok(k.flocks <= 3 && k.of <= 18 && (k.bells || (k.wide[0] >= 3 && k.wide[1] <= 5)), biome);
});

test('the same places from the same seed, and none near a target or on what is kept clear', () => {
  for (const biome of BIOMES) {
    const places = (seed) => { const sim = landed(biome, seed), a = alive(sim); return { sim, herds: a.herds().map((h) => h.land.mid), flocks: a.flocks().map((f) => f.mid) }; };
    const one = places(7919), two = places(7919);
    assert.deepEqual([one.herds, one.flocks], [two.herds, two.flocks], biome);
    for (const m of one.herds) {
      for (const p of one.sim.terrain.pads) assert.ok(Math.hypot(p.x - m.x, p.z - m.z) >= p.radius + 200, `${biome}: a herd by a target`);
      for (const c of one.sim.clearings) assert.ok(Math.hypot(c.x - m.x, c.z - m.z) >= c.r + 100, `${biome}: a herd by a lone target`);
    }
    for (const m of one.flocks) {
      for (const p of one.sim.terrain.pads) assert.ok(Math.hypot(p.x - m.x, p.z - m.z) >= p.radius + 160, `${biome}: a flock by a target`);
      for (const c of one.sim.clearings) assert.ok(Math.hypot(c.x - m.x, c.z - m.z) >= c.r + 80, `${biome}: a flock by a lone target`);
    }
  }
});

test('no herd crosses a convoy\'s road', () => {
  let met = 0;
  for (let seed = 1; seed < 400 && met < 3; seed++) {
    if (!convoyKind(seed, 9, 'desert')) continue;
    const sim = inRun('desert', 9, seed);
    if (!sim.convoy) continue;
    met++;
    const cut = roadCutting(sim.convoy.plan, sim.terrain), { herds, fly } = alive(sim, { cut });
    for (const herd of herds()) for (let side = 0; side < 6; side++) {
      const { mid } = herd.land, c = Math.cos(side), s = Math.sin(side);
      for (let d = -200; d < 200; d += 10) { fly(mid.x + c * d, mid.y + 30, mid.z + s * d, c * 80, s * 80, 0.1); for (const b of herd.beasts) { const y = sim.terrain.heightAt(b.x, b.z); assert.ok(cut(b.x, b.z, y) >= y - 0.02, `${seed}: on the road`); } }
    }
  }
  assert.ok(Object.keys(CONVOYS).length && met === 3);
});

test('open ground is what is joined: a level floor walled round is open, the floor past its wall is not', () => {
  const terrain = { plan: { liquid: null }, heightAt: (x) => (x > 60 && x < 90 ? 40 : 0) }, steps = surveyLand(terrain, 0, 0, { half: 200, keep: 12 });
  let step;
  do step = steps.next(); while (!step.done);
  const land = step.value;
  assert.ok(land.openAt(land.mid.x, land.mid.z) && !land.openAt(70, 0) && !land.openAt(140, 0));
  assert.ok(land.roomAt(-60, 0) > land.roomAt(40, 0));
});

test('nothing of it on Low: nothing made, no height read, the ground told to do without; and all of it once High is asked for', () => {
  const sim = landed('rocky', 7919), root = new THREE.Group(), ground = radialFog(new THREE.MeshLambertMaterial()), { heightAt } = sim.terrain;
  let reads = 0;
  sim.terrain.heightAt = (x, z) => { reads++; return heightAt(x, z); };
  const life = createPlanetLife(sim, root, { ground: [ground], sun: new THREE.DirectionalLight(), clouds: { lit: new THREE.Color(), shade: new THREE.Color() }, stones: null, props: null, cut: null });
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }, ship = { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
  ground.onBeforeCompile(shader);
  for (let t = 0; t < 2; t += 0.1) life.update(t, ship, 'low');
  assert.equal(root.children.length + reads + (life.parts?.length ?? 0), 0);
  assert.equal(shader.uniforms.uLifeOn.value, 0);
  for (let t = 2; t < 9; t += 1 / 60) { const from = reads; life.update(t, ship, 'high'); assert.ok(reads - from < 160, `${reads - from} heights in a frame`); }
  assert.equal(shader.uniforms.uLifeOn.value, 1);
  assert.ok(root.children.some((o) => o.visible) && root.children.length <= 7, 'the falls, a village, the herds and their shadows, a flock, the trails, snow off the peaks, dust');
  const was = reads;
  life.update(9.1, ship, 'low');
  assert.ok(root.children.every((o) => !o.visible) && reads === was);
});

test('all it made is freed on leaving', () => {
  for (const biome of BIOMES) {
    const { life, root } = alive(landed(biome, 7919)), left = new Set();
    root.traverse((o) => { for (const thing of [o.geometry, o.material]) if (thing) { left.add(thing); thing.addEventListener('dispose', () => left.delete(thing)); } });
    assert.ok(left.size > 2);
    life.dispose();
    assert.deepEqual([[...left].filter((x) => !kept(x)).length, root.children.length], [0, 0], biome);
  }
});

test('it is lit by the scene and nothing else: no light of its own but an alien\'s, and no shadow without a sun', () => {
  const { sun, fly, root } = alive(landed('ice', 7919)), shade = root.getObjectByName('herds').children[1].material;
  assert.ok(shade.opacity > 0.3);
  sun.intensity = 0;
  fly(0, 5000, 0);
  assert.equal(shade.opacity, 0);
  assert.deepEqual(Object.keys(GROUND_LIFE).sort(), [...BIOMES].sort());
});

test('shadows first made by a dim sun are as faint as those a dim sun fades to, and dark at noon', () => {
  const made = alive(landed('ice', 7919), { strength: 0.17 }), shade = made.root.getObjectByName('herds').children[1].material, dim = shade.opacity;
  assert.ok(dim > 0 && dim < 0.06, `${dim}`);
  made.sun.intensity = 1.7;
  made.fly(0, 5000, 0);
  assert.ok(shade.opacity > 0.3);
  assert.equal(alive(landed('ice', 7919), { strength: 0 }).root.getObjectByName('herds').children[1].material.opacity, 0);
});

test('no beast or bird wears a foe\'s red or amber', () => {
  const hsl = {}, c = new THREE.Color();
  for (const [name, draw] of [...Object.entries(GRAZERS), ...Object.entries(FLIERS)]) {
    const a = draw().attributes.color.array;
    for (let i = 0; i < a.length; i += 3) { c.setRGB(a[i], a[i + 1], a[i + 2]).getHSL(hsl, THREE.SRGBColorSpace); assert.ok(!((hsl.h < 0.14 || hsl.h > 0.94) && hsl.s > 0.62 && hsl.l > 0.32), `${name} ${c.getHexString()}`); }
  }
});

test('every body is sound: only wings and sails are skins with no thickness', () => {
  for (const [name, draw] of [...Object.entries(GRAZERS), ...Object.entries(FLIERS)]) {
    const g = draw(), plain = new THREE.BufferGeometry().setAttribute('position', g.attributes.position.clone()).setIndex([...g.index.array]).scale(20, 20, 20), found = checkModel({ name, draw: (k) => k.other(plain, 'body') }).findings;
    assert.deepEqual(found.filter((f) => !/no thickness/.test(f.what ?? f.text ?? JSON.stringify(f))), [], name);
  }
});

test('where foes fly there are no birds, and they are back when it is over', () => {
  const sim = landed('rocky', 7919), { life, flocks, fly, root } = alive(sim), at = root.getObjectByName('flocks').geometry.attributes.aAt.array, foe = sim.enemies.find((e) => e.alive && !e.grounded) ?? sim.enemies[0], { mid } = flocks()[0], slot = life.parts.find((p) => p.flocks).flocks.findIndex((f) => f?.mid === mid) * FLOCKS.rocky.of;
  const sizes = () => Array.from({ length: FLOCKS.rocky.of }, (_, k) => at[(slot + k) * 4 + 3]);
  for (const e of sim.enemies) if (e !== foe) e.alive = false;
  foe.alive = true; foe.grounded = foe.hidden = false;
  foe.flight.position.set(mid.x + 9000, 0, 0);
  fly(mid.x, 5000, mid.z, 0, 0, 12);
  const full = () => sizes().every((s) => s > 0.5);
  assert.ok(full());
  foe.flight.position.set(mid.x + 200, mid.y + 60, mid.z);
  fly(mid.x, 5000, mid.z, 0, 0, 2);
  assert.ok(sizes().every((s) => s === 0));
  foe.alive = false;
  fly(mid.x, 5000, mid.z, 0, 0, 10);
  assert.ok(full());
});

test('none is seen to appear or to vanish: each comes and goes at no size', () => {
  for (const biome of ['desert', 'alien', 'rocky']) {
    const { fly, root } = alive(landed(biome, 7919), { at: [-1500, -1500] });
    for (const name of ['herds', 'flocks']) {
      const o = root.getObjectByName(name), at = (o.isMesh ? o : o.children[0]).geometry.attributes.aAt.array;
      let was = null;
      for (let d = 0; d < 3000; d += 1.7) {
        fly(-1500 + d, 400, -1500 + d * 0.9);
        const now = Array.from({ length: at.length / 4 }, (_, k) => at[k * 4 + 3]);
        if (was) now.forEach((s, k) => assert.ok(Math.abs(s - was[k]) < 0.08 * (biome === 'alien' ? 64 : 10), `${biome} ${name}: ${was[k]} to ${s} in a frame`));
        was = now;
      }
    }
  }
});

test('a beast goes round the stones and spikes that stand on its land', () => {
  let met = 0;
  for (const biome of ['rocky', 'lava']) for (const seed of SEEDS) {
    const sim = landed(biome, seed), props = createProps(sim.terrain, seed, sim.clearings), { herds, fly } = alive(sim, { props });
    for (const herd of herds()) {
      const { mid } = herd.land, things = [];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) things.push(...props.chunk(Math.floor(mid.x / 320) + i, Math.floor(mid.z / 320) + j).filter((p) => !p.big && p.shape !== 'shrub' && p.size > 1.3));
      for (let k = 0; k < 60; k++) { fly(mid.x - 80 + k * 3, mid.y + (k < 30 ? 900 : 40), mid.z, 60, 0, 0.5); for (const b of herd.beasts) for (const t of things) { met++; assert.ok(Math.hypot(b.x - t.x, b.z - t.z) > t.size, `${biome} ${seed}: in a ${t.kind}`); } }
    }
  }
  assert.ok(met > 1000);
});

test('the light runs along the cracks alone', () => {
  const patched = (cracks) => { const material = radialFog(new THREE.MeshLambertMaterial()), was = material.onBeforeCompile; if (cracks) material.onBeforeCompile = (s) => { was(s); s.fragmentShader = `vec3 crackGlow = vec3(0.0);\n${s.fragmentShader}`; }; groundLife(material, { uLifeTime: {}, uLifeOn: {} }, { biome: 'lava', wind: 0 }); const s = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; material.onBeforeCompile(s); return s.fragmentShader; };
  assert.ok(patched(true).includes('#define HAS_CRACKS') && !patched(false).includes('#define HAS_CRACKS'));
  assert.ok(!/totalEmissiveRadiance \*=/.test(patched(true)));
});

test('a flock\'s reach is what it is surveyed for', () => { for (const k of Object.values(FLOCKS)) assert.ok(flockReach(k) < 140); });

test('a new home is made a little a frame: never more than one chunk of the land\'s own things at once', () => {
  for (const biome of ['rocky', 'desert', 'lava']) {
    const sim = landed(biome, 7919), real = createProps(sim.terrain, 7919, sim.clearings);
    let asked = 0, most = 0, all = 0;
    const { fly } = alive(sim, { props: { chunk(i, j) { asked++; return real.chunk(i, j); } } });
    for (let k = 0; k < 900; k++) { asked = 0; fly(-700 + k * 1.6, sim.terrain.mean + 90, 200); most = Math.max(most, asked); all += asked; }
    assert.ok(all > 4 && most === 1, `${biome}: ${most} at once of ${all}`);
  }
});

test('surveying a home rests between its long steps, once its heights are read', () => {
  const sim = landed('rocky', 7919), steps = [...surveyLand(sim.terrain, 0, 0, { half: 100 })];
  assert.equal(steps.length, 21 * 21 + 3);
  assert.ok(steps.every((s, i) => (s === REST) === (i >= 21 * 21)));
});
