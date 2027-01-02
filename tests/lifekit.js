// What the tests of the planets' life share (planetlife/): a planet landed on, its life flown over, and whether a thing shown there is where it could be.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createProps } from '../src/gen/props.js';
import { planWoods } from '../src/gen/woods.js';
import { createWood } from '../src/render/forest/wood.js';
import { drawnGround } from '../src/render/planetlife/land.js';
import { createSim } from '../src/sim/world.js';
import { checkModel } from '../scripts/studio/check.js';
import { createPlanetLife } from '../src/render/planetlife/index.js';
import { heldFor } from '../src/render/planetlife/living.js';

export const landed = (biome, seed) => createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });
export const ONE = new THREE.Color(1, 1, 1);

/** A forest world's trees, planted round the middle of it, as surface.js has them; null elsewhere. */
export function woodOf(sim) {
  if (sim.terrain.plan.biome !== 'forest') return null;
  const wood = createWood(planWoods(sim.terrain, sim.seed, { open: sim.clearings, ground: drawnGround(sim.terrain).at }), 'forest', 0);
  wood.update({ x: 0, y: 0, z: 0 }, 0, 'high', { limit: Infinity });
  return wood;
}
/** The life over `sim`; `fly(x, y, z, vx, vz, seconds, dt, each)` flies there on, `each()` after every frame. */
export function alive(sim, { cut = null, strength = 1.7, water = null } = {}) {
  const root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, strength);
  sun.position.set(600, 600, 200);
  const life = createPlanetLife(sim, root, { ground: [], sun, clouds: { lit: ONE, shade: ONE }, stones: null, props: sim.terrain.plan.land ? null : createProps(sim.terrain, sim.seed, sim.clearings), cut, water, wood: woodOf(sim) });
  const ship = { position: new THREE.Vector3(), velocity: new THREE.Vector3() }, clock = { time: 0 };
  const fly = (x, y, z, vx = 0, vz = 0, seconds = 1 / 60, dt = 1 / 60, each = () => {}) => { ship.velocity.set(vx, 0, vz); for (let t = 0; t < seconds; t += dt) { ship.position.set(x + vx * t, y, z + vz * t); clock.time += dt; life.update(clock.time, ship, 'high'); each(); } };
  const drawn = (name) => root.getObjectByName(name);
  fly(0, 5000, 0);
  return { life, root, sun, ship, clock, fly, drawn, shown: (name) => drawn(name).userData.shown.filter(Boolean), herds: () => life.parts.find((p) => p.herds).herds.filter(Boolean) };
}
export const CORNERS = [[-1000, -1000], [0, -1000], [1000, -1000], [1000, 0], [0, 0], [-1000, 0], [-1000, 1000], [0, 1000], [1000, 1000]];
/** All of `names`' places on the planet, looked for from all over it in `order`, { name: [place, …] }. */
export function places(a, names, order = CORNERS) {
  const all = Object.fromEntries(names.map((n) => [n, new Set()]));
  for (const [x, z] of order) a.fly(x, 5000, z, 0, 0, 12, 1 / 60, () => { for (const n of names) for (const p of a.shown(n)) all[n].add(p); });
  return Object.fromEntries(names.map((n) => [n, [...all[n]]]));
}
/** The ground at (x, z) as surface.js draws it: flat between its own corners. */
export function drawnAt(terrain, x, z) {
  const a = Math.floor(x / 10) * 10, b = Math.floor(z / 10) * 10, u = (x - a) / 10, v = (z - b) / 10, h = (i, j) => terrain.heightAt(a + i * 10, b + j * 10);
  return u + v < 1 ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(0, 1) - h(0, 0)) : h(1, 1) + (1 - u) * (h(0, 1) - h(1, 1)) + (1 - v) * (h(1, 0) - h(1, 1));
}
/** Fails if (x, z), `wide` round, is in what is solid between the heights `from` and `to`, or on a target's ground. */
export function free(sim, x, z, wide, from, to, say) {
  for (const { pos, radius } of sim.obstacleGrid.queryBox(new THREE.Vector3(x - 80, from - 200, z - 80), new THREE.Vector3(x + 80, to + 200, z + 80), [])) if (pos.y - radius < to && pos.y + radius > from) assert.ok(Math.hypot(pos.x - x, pos.z - z) > radius + wide, `${say}: in what is solid`);
  for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - x, p.z - z) > p.radius + wide, `${say}: on a target's ground`);
}
export const ring = (x, z, r, n = 12) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * 2 * Math.PI) * r, z + Math.sin((k / n) * 2 * Math.PI) * r]);
const hsl = {}, c = new THREE.Color();
/** Fails if a body (`draw`, at `size` as it is shown) has a fault modelcheck finds, or is in a foe's red or amber. */
export function soundBody(name, draw, size) {
  const g = draw(), plain = new THREE.BufferGeometry().setAttribute('position', g.attributes.position.clone()).setIndex([...g.index.array]).scale(size, size, size), { findings } = checkModel({ name, draw: (kit) => kit.other(plain, 'body') });
  assert.deepEqual(findings.filter((f) => !/no thickness/.test(f.what ?? f.text ?? JSON.stringify(f))), [], name);
  const a = g.attributes.color.array;
  for (let i = 0; i < a.length; i += 3) { c.setRGB(a[i], a[i + 1], a[i + 2]).getHSL(hsl, THREE.SRGBColorSpace); assert.ok(!((hsl.h < 0.14 || hsl.h > 0.94) && hsl.s > 0.62 && hsl.l > 0.32 && hsl.l < 0.9), `${name} ${c.getHexString()}`); }
}
/** Whether `x` is a material not to be freed: the one held for its program (living.js). */
export const kept = (x) => Boolean(x.isMaterial) && heldFor(x) === x;
/** Fails unless the life of `a` frees all it made, but the materials held for their programs, and leaves nothing behind. */
export function allFreed({ life, root }, say) {
  const held = new Set(), freed = new Set(), note = (o) => { for (const x of [o.geometry, o.material]) if (x && !held.has(x)) { held.add(x); x.addEventListener('dispose', () => freed.add(x)); } };
  root.traverse(note);
  life.dispose();
  for (const x of held) assert.ok(freed.has(x) || kept(x), `${say}: not freed`);
  assert.equal(root.children.length, 0);
}
/** Fails if the life of `sim` reads more than `most` heights of the land in a frame, or anything at all on Low. */
export function readsLittle(sim, most) {
  const { heightAt } = sim.terrain, root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, 1.7), ship = { position: new THREE.Vector3(200, sim.terrain.mean + 90, 0), velocity: new THREE.Vector3(80, 0, 0) };
  let reads = 0, top = 0;
  const wood = woodOf(sim);
  sim.terrain.heightAt = (x, z) => { reads++; return heightAt(x, z); };
  const life = createPlanetLife(sim, root, { ground: [], sun, clouds: { lit: ONE, shade: ONE }, stones: null, props: null, cut: null, wood });
  for (let t = 0; t < 2; t += 0.1) life.update(t, ship, 'low');
  assert.equal(reads + root.children.length, 0);
  for (let t = 2; t < 30; t += 1 / 60) { ship.position.x += 80 / 60; reads = 0; life.update(t, ship, 'high'); top = Math.max(top, reads); }
  assert.ok(top < most, `${sim.terrain.plan.biome}: ${top} heights in a frame`);
  life.update(31, ship, 'low');
  assert.ok(root.children.every((o) => !o.visible));
}
