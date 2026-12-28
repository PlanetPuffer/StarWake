// The landmarks drawn with the ship kit (gen/relics.js, render/relics.js): what is drawn is what the sim meets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { planLandmark } from '../src/gen/landmarks.js';
import { UNIT, between } from '../src/gen/relickit.js';
import { RELICS } from '../src/gen/relics.js';
import { DISH, DRILL, HULL, bowlAt } from '../src/gen/relicsland.js';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { SLOTS } from '../src/gen/shipkit/kit.js';
import { LOOKS } from '../src/render/palettes.js';
import { createRelic, flowGeometry, relicGeometry, rockGeometry } from '../src/render/relics.js';

const PLACES = [['desert', 'ring'], ['desert', 'walker'], ['ocean', 'warship'], ['ocean', 'needles'],
  ['rocky', 'dish'], ['rocky', 'digger'], ['ice', 'icebound'], ['ice', 'drill'], ['lava', 'foundry'], ['lava', 'dam'], ['city', 'arcology'], ['city', 'bowl'], ['city', 'split'], ['alien', 'swallowed'], ['alien', 'shell'], ['alien', 'stalk'], ['forest', 'elder']];
const g2d = new Proxy({}, { get: (_, k) => (k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => g2d }) }; // the kit's material paints its wear on a canvas
const place = (biome, kind, seed) => {
  const terrain = createTerrain(planSurface(seed, biome));
  return { terrain, l: planLandmark(terrain, seed, { start: { x: 0, z: 0 }, sites: [], kinds: [kind] }) };
};
/** The triangles of `geo`, in the world. */
function trianglesOf(geo, scale = 1) {
  const p = (geo.index ? geo.toNonIndexed() : geo).attributes.position, out = [];
  for (let i = 0; i < p.count; i += 3) {
    const t = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k).multiplyScalar(scale)));
    if (t.getArea() > 1e-4) out.push(t);
  }
  return out;
}
/** Whether `p` is inside what `tris` draw, where nothing comes from: a line out of it leaves more faces than it enters. */
function within(p, tris) {
  let out = 0;
  const ray = new THREE.Ray(p, new THREE.Vector3(0.21, 0.93, 0.13).normalize()), at = new THREE.Vector3(), n = new THREE.Vector3();
  for (const t of tris) if (ray.intersectTriangle(t.a, t.b, t.c, false, at)) out += Math.sign(t.getNormal(n).dot(ray.direction));
  return out > 0;
}
const drawnOf = ({ relic }) => [...trianglesOf(relicGeometry(relic), UNIT), ...(relic.stacks.length ? trianglesOf(rockGeometry(relic.stacks)) : []), ...(relic.flow ? trianglesOf(flowGeometry(relic.flow)) : [])];

test('between keys: straight, and the end keys past either end', () => {
  const keys = [[0, 0], [1, 10], [2, 30]];
  assert.deepEqual([-1, 0, 0.5, 1, 1.5, 2, 3].map((at) => between(keys, at)[0]), [0, 0, 5, 10, 20, 30, 30]);
});

test('every relic is one of its own biome', () => {
  assert.deepEqual(Object.keys(RELICS).sort(), PLACES.map(([, k]) => k).sort());
});

test('what is drawn of a relic is solid, and what is solid is drawn, to a ship and a shot', () => {
  const POKE = 4, GAP = 8, ROCK_GAP = 13; // world units: a player's ship is about 9 across, and the clefts of a rock are filled
  const near = new THREE.Vector3(), probe = new THREE.Vector3();
  for (const [biome, kind] of PLACES) for (const seed of kind === 'needles' ? [1, 9, 11, 19, 26] : [1, 2]) { // the needles' roughest rock among them
    const { terrain, l } = place(biome, kind, seed), where = `${kind} seed ${seed}`, tris = drawnOf(l);
    const over = (p) => p.y >= terrain.surfaceAt(p.x, p.z);
    const spheres = l.spheres.map((q) => ({ c: new THREE.Vector3(...q.pos), r: q.radius }));
    const boxes = tris.map((t) => new THREE.Box3().setFromPoints([t.a, t.b, t.c]));
    for (const t of tris) for (const p of [t.a, t.b, t.c, t.getMidpoint(new THREE.Vector3())]) {
      if (!over(p)) continue;
      const out = Math.min(...spheres.map((q) => p.distanceTo(q.c) - q.r));
      assert.ok(out <= POKE, `${where}: drawn ${out.toFixed(1)} outside what is solid at ${p.toArray().map(Math.round)}`);
    }
    let checked = 0;
    for (const q of spheres) {
      const by = tris.filter((_, i) => boxes[i].distanceToPoint(q.c) <= q.r + 25);
      for (let k = 0; k < 24; k++) {
        const h = 1 - (2 * (k + 0.5)) / 24, ring = Math.sqrt(1 - h * h), a = k * 2.399963;
        probe.set(Math.cos(a) * ring, h, Math.sin(a) * ring).multiplyScalar(q.r).add(q.c);
        if (!over(probe) || spheres.some((o) => o !== q && probe.distanceTo(o.c) < o.r - 1e-6)) continue;
        const gap = Math.min(...by.map((t) => t.closestPointToPoint(probe, near).distanceTo(probe)));
        checked++;
        assert.ok(gap <= (kind === 'needles' ? ROCK_GAP : GAP) || within(probe, tris), `${where}: meets shots ${gap.toFixed(1)} out from what is drawn at ${probe.toArray().map(Math.round)}`);
      }
    }
    assert.ok(checked > 200, `${where}: only ${checked} points looked at`);
  }
});

test('what lies on the ground lies along it: no spoke through an outcrop, no shin over a hollow', () => {
  // Desert seed 1 once put a spoke 58 under an outcrop; 13, 23, 54 and 70 a shin up to 15 over the sand.
  const LONG = { spoke: [-6.5, 6.5, 6], shin: [-10.6, 0, 9] }; // along each in its own units, and its radius in the world's
  for (const kind of ['ring', 'walker']) for (const seed of [1, 2, 3, 13, 23, 54, 70]) {
    const { terrain, l } = place('desert', kind, seed);
    for (const { shape, at, turn } of l.relic.pieces.filter((p) => LONG[p.shape])) {
      const [from, to, radius] = LONG[shape];
      for (let i = 0; i <= 16; i++) {
        const z = (from + ((to - from) * i) / 16) * UNIT, [x, y, w] = at.map((v, k) => v + turn[k][2] * z), over = y - terrain.heightAt(x, w);
        assert.ok(over - radius <= 6, `${kind} seed ${seed}: ${(over - radius).toFixed(0)} of air under a ${shape}`);
        if (shape === 'spoke') assert.ok(over + radius >= -12, `${kind} seed ${seed}: ${(-over - radius).toFixed(0)} of ground over the spoke`);
      }
    }
  }
});

test('nothing gets into a hull: a line through any drawn face from outside meets something solid at it', () => {
  // The solids stand on a hull's outside alone, so a hole in them would let a ship through into an empty shell.
  const CRACK = 1.5; // a line this far past one is stopped still: a ship is six times that
  const line = new THREE.Line3(), at = new THREE.Vector3(), mid = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [biome, kind] of PLACES) {
    const { terrain, l } = place(biome, kind, 1), spheres = l.spheres.map((q) => ({ c: new THREE.Vector3(...q.pos), r: q.radius }));
    for (const t of drawnOf(l)) {
      if (t.getArea() < 4) continue;
      t.getMidpoint(mid); t.getNormal(n);
      if (mid.y < terrain.surfaceAt(mid.x, mid.z)) continue;
      line.set(mid.clone().addScaledVector(n, 12), mid.clone().addScaledVector(n, -8));
      assert.ok(spheres.some((q) => line.closestPointToPoint(q.c, true, at).distanceTo(q.c) <= q.r + CRACK), `${kind}: a hole at ${mid.toArray().map(Math.round)}`);
    }
  }
});

test('a relic is one mesh, or two with its rock or its lava, and its shapes outlive it', () => {
  for (const [biome, kind] of PLACES) {
    const { l } = place(biome, kind, 1), relic = createRelic(l);
    assert.equal(relic.object.children.length, l.relic.stacks.length || l.relic.flow ? 2 : 1, kind);
    const gone = [];
    for (const { geometry } of relic.object.children) geometry.addEventListener('dispose', () => gone.push(geometry));
    relic.dispose();
    assert.equal(gone.length, relic.object.children.length, `${kind}: not freed`);
    createRelic(l).dispose(); // drawn again from the shapes kept
  }
});

test("a city's landmark wears its planet's colours and is lit in its windows' light; an alien one is not lit, and what only grew there has no metal", () => {
  const paintOf = (relic, slot) => relic.object.children[0].material.userData.u.uPaint.value[SLOTS.indexOf(slot)].getHex(), lampOf = (relic) => relic.object.children[0].material.userData.u.uLamp.value;
  for (const kind of ['arcology', 'bowl', 'split']) {
    const { l } = place('city', kind, 1), relic = createRelic(l, LOOKS[0]);
    assert.equal(paintOf(relic, 'lamp'), LOOKS[0].window, kind);
    assert.ok(lampOf(relic) > 0, `${kind}: unlit`);
    relic.paint(LOOKS[1]);
    assert.equal(paintOf(relic, 'body'), paintOf(createRelic(l, LOOKS[1]), 'body'), `${kind}: not repainted`);
    assert.notEqual(paintOf(relic, 'body'), paintOf(createRelic(l, LOOKS[0]), 'body'), `${kind}: two looks alike`);
  }
  for (const kind of ['swallowed', 'shell', 'stalk']) {
    const relic = createRelic(place('alien', kind, 1).l), { u } = relic.object.children[0].material.userData;
    assert.equal(lampOf(relic), 0, kind);
    assert.ok(0.42 * u.uVein.value <= u.uFill.value, `${kind}: the bells' throats glow`); // 0.42: what the kit's shader gives a vein off
    for (const { y: metal, w: wear } of u.uFinish.value) if (kind !== 'swallowed') assert.ok(metal === 0 && wear === 0, `${kind}: metal under its paint`); // a worn edge is drawn as bare metal; the old ship is built
  }
});

test("the needles' 1,400 solids are laid out where they come to stand, not at every spot tried", () => {
  const { needles } = RELICS;
  let laid = 0;
  RELICS.needles = (...args) => {
    const relic = needles(...args);
    return relic && { ...relic, lay: () => { laid++; return relic.lay(); } };
  };
  try {
    for (const seed of [1, 2, 3, 4, 5]) assert.equal(place('ocean', 'needles', seed).l.kind, 'needles');
  } finally { RELICS.needles = needles; }
  assert.ok(laid >= 5 && laid <= 10, `laid ${laid} times for 5 planets`);
});

test('on forty grounds: a dish has no rock in its bowl, a drill tower no foot in the air, and the ice comes to a frozen ship', () => {
  const at = ({ at: [x, y, z], turn }, [u, v, w]) => [x, y, z].map((q, i) => q + (turn[i][0] * u + turn[i][1] * v + turn[i][2] * w) * UNIT);
  const over = (terrain, [x, y, z]) => y - terrain.heightAt(x, z);
  for (let seed = 1; seed <= 40; seed++) {
    const { terrain: rock, l: dish } = place('rocky', 'dish', seed), bowl = dish.relic.pieces[0];
    for (let u = -10.5; u <= 10.5; u += 0.7) for (let w = -10.5; w <= 10.5; w += 0.7) {
      const out = Math.hypot(u, w);
      if (out <= DISH.A - 0.5) assert.ok(over(rock, at(bowl, [u, bowlAt(out), w])) > -4, `dish seed ${seed}: rock in its bowl`);
    }
    const { terrain: ice, l: drill } = place('ice', 'drill', seed);
    for (const p of drill.relic.pieces) if (p.shape === 'stilt') assert.ok(over(ice, at(p, [0, -DRILL.stilt, 0])) < -5, `drill seed ${seed}: a stilt ends in the air`);
    const { terrain: floes, l: icebound } = place('ice', 'icebound', seed), ship = icebound.relic.pieces[0];
    const sides = HULL.slice(1, -1).flatMap(([z, w, top], i) => [0, 0.25, 0.5, 0.75].flatMap((t) => {
      const [z1, w1, top1] = HULL[i + 2], mix = (a, b) => a + (b - a) * t;
      return [-1, 1].map((s) => over(floes, at(ship, [s * mix(w, w1), mix(top, top1), mix(z, z1)])));
    }));
    assert.ok(sides.filter((h) => h > 30).length <= sides.length * 0.2, `icebound seed ${seed}: her side stands bare`);
  }
});
