// The forest world: from orbit, down over its wood, low through the crowns, its valley with the sun in the mist, the saw yard and its truck, a herd in its clearing, a
// site under attack in its own, and the elder.
//
//   npm run film -- forest <out> [--stills] [--only crowns,elder] [--seed 4400]
import { ahead, engage, f, planet, ride, sector, sim, sw, tail, v } from '../kit.js';
import { groundPalettes } from '../../../src/gen/terrain.js';
import { createPlanet } from '../../../src/render/bodies.js';
import { truckAt } from '../../../src/render/planetlife/timber.js';
import { CROWN } from '../../../src/gen/woods.js';
import { drawn, line, over, past, top, wayAt } from './planet-life.mjs';

const shown = (name) => { const at = drawn(name)?.userData.shown?.find(Boolean); if (!at) throw new Error(`no ${name} near`); return at; };
/** What the mesh `name` has told of its crowd, [x, y, z, size] each, or a wood's trees. */
const told = (name, of = 'aAt') => { const it = drawn(name), { geometry } = it?.isGroup ? it.children[0] : it, a = geometry.attributes[of], n = geometry.instanceCount, each = a.data ? a.data.stride : 4, all = a.data ? a.data.array : a.array; return Array.from({ length: n }, (_, i) => ({ x: all[i * each], y: all[i * each + 1], z: all[i * each + 2], size: all[i * each + 3], how: all[i * each + 4] })).filter((p) => p.size > 0); };
/** The place within `reach` of the middle with the most of `all` within `wide` of it. */
const thickest = (all, wide, reach = 900) => { const near = all.filter((p) => Math.hypot(p.x, p.z) < reach), many = (p) => near.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < wide).length; return near.filter((_, i) => i % Math.ceil(near.length / 400) === 0).reduce((b, p) => { const n = many(p); return !b || n > b.n ? { ...p, n } : b; }, null); };
const sunward = () => { const { sunAzimuth: a } = sim.terrain.plan; return Math.atan2(Math.cos(a), Math.sin(a)); };
const elder = () => { const l = sim.landmark; if (l?.kind !== 'elder') throw new Error('no elder here'); return l; };
/** Low through the thickest of the wood by the way that brushes the most crowns, and never with one before the camera. */
const crowns = (o) => (seconds) => {
  const all = told('wood', 'stands'), p = thickest(all, 130), near = all.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.5 * seconds * o.speed + 60);
  const within = (at, wide) => near.some((q) => { const up = (at.y - q.y) / q.size; return up < 1.05 && Math.hypot(at.x - q.x, at.z - q.z) < CROWN[q.how] * q.size * Math.min(1, 1.15 - up) + wide; });
  let best = null;
  for (let k = 0; k < 24; k++) for (const off of [-60, -40, -20, 0, 20, 40, 60]) {
    const a = (k / 24) * 2 * Math.PI, way = { seconds, off, ...o };
    let cost = line(p, a, way) * 0.4;
    for (let t = 0; t < seconds; t += 0.1) { const at = wayAt(t), eye = v(at.x - 15 * Math.cos(a), at.y + 5, at.z - 15 * Math.sin(a)); cost += (within(eye, 7) ? 12 : 0) - (within(at, 1) ? 3 : 0); }
    if (!best || cost < best.cost) best = { a, way, cost };
  }
  line(p, best.a, best.way);
};
/** Along the saw yard's road over its truck, laden, on its way home: it is put there, by its own luck. */
const hauled = (seconds) => {
  const home = shown('timber'), { loop } = home, now = drawn('timber').userData.time();
  let t = 0;
  while (!(truckAt(t, loop.whole).laden && truckAt(t, loop.whole).u > 0.55)) t += 0.05;
  home.luck = t - now;
  const [x, z] = loop.at(truckAt(t + 1 + 0.5 * seconds, loop.whole).u);
  line({ x, z }, home.way + Math.PI, { seconds, share: 0.6, off: 13, up: 10, speed: 14 });
};
const truck = () => { const { loop, luck } = shown('timber'), [x, z] = loop.at(truckAt(drawn('timber').userData.time() + luck, loop.whole).u); return v(x, sim.terrain.heightAt(x, z) + 4, z); };
/** Down in the river's valley, the sun ahead. */
const valley = (o) => (seconds) => {
  const { terrain } = sim, level = terrain.plan.liquid?.level;
  if (level === undefined || sim.landmark?.kind !== 'elder') throw new Error('no river here, or a wreck across it');
  const a = sunward(), low = (x, z) => { let sum = 0; for (let d = 60; d <= 760; d += 100) for (let e = -240; e <= 240; e += 120) sum += Math.max(0, terrain.surfaceAt(x + Math.cos(a) * d - Math.sin(a) * e, z + Math.sin(a) * d + Math.cos(a) * e) - level - 12); return sum / 40; };
  let best = null; // (where the ground before you is low: there the mist lies)
  for (let x = -1100; x <= 1100; x += 110) for (let z = -1100; z <= 1100; z += 110) if (terrain.heightAt(x, z) < level + 6) { const cost = line({ x, z }, a, { seconds, ...o }) + 12 * low(x, z); if (!best || cost < best.cost) best = { x, z, cost }; }
  line(best, a, { seconds, ...o });
};
const site = () => { const s = [...sim.sites].sort((a, b) => b.targets.length + b.guards.length - a.targets.length - a.guards.length)[0], all = [...s.targets, ...s.guards]; return { x: all.reduce((n, p) => n + p.x, 0) / all.length, z: all.reduce((n, p) => n + p.z, 0) / all.length }; };

/** As it is seen from orbit: no run has one, so it is stood in the place of the sector's own planet. */
function orbit(words, { seconds }) {
  let p, way;
  return {
    words, seconds, seat: true, hud: false,
    set() {
      sector(9, { planet: true });
      p = sim.plan.planets[sim.plan.descent];
      const at = v(...p.pos), sun = v(...sim.plan.star.pos).sub(at).normalize(), it = createPlanet({ ...p, type: 'forest', colors: groundPalettes('forest')[1], rings: null }, sim.plan.star.pos), side = v(0, 1, 0).cross(sun).normalize();
      sw.gfx.scene.traverse((o) => { if (o.isGroup && o.position.distanceTo(at) < 1) o.visible = false; });
      it.bake(sw.gfx.renderer);
      sw.gfx.scene.add(it.object);
      sim.enemies.length = 0;
      const from = at.clone().addScaledVector(sun, p.radius * 2.6).addScaledVector(side, p.radius * 1.9), to = at.clone().addScaledVector(side, p.radius * 0.5).addScaledVector(sun, p.radius * 1.3);
      way = (t) => from.clone().lerp(to, 0.3 * (t / seconds));
      ride(way, 0);
      sw.advance(1 / 60);
    },
    fly(u) { sim.enemies.length = 0; ride(way, u * seconds); },
    eye: () => tail(15, 5), at: () => ahead(60),
  };
}
/** In on the fullest site, your guns on what stands there and theirs on you. */
function attack(words, { seconds, seed }) {
  let way, at;
  const target = () => sim.enemies.filter((e) => e.alive && e.grounded && !e.hidden).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0];
  return {
    words, seconds, seat: true,
    set() {
      planet('forest', { sectorSeed: seed });
      f.position.set(0, 850, 0);
      for (let t = 0; t < 5; t += 0.05) { f.position.set(0, 850, 0); f.velocity.set(0, 0, 0); sw.advance(0.05); }
      at = site();
      let best = null;
      for (let k = 0; k < 24; k++) { // from where nothing stands before it
        const a = (k / 24) * 2 * Math.PI, high = Math.max(...Array.from({ length: 16 }, (_, i) => top(at.x - Math.cos(a) * i * 24, at.z - Math.sin(a) * i * 24)));
        if (!best || high < best.high) best = { a, high };
      }
      const y = sim.terrain.surfaceAt(at.x, at.z);
      way = v(at.x - Math.cos(best.a) * 380, Math.max(best.high + 40, y + 95), at.z - Math.sin(best.a) * 380);
      ride((t) => way.clone().add(v(Math.cos(best.a) * 40 * t, 0, Math.sin(best.a) * 40 * t)), 0);
      sw.advance(1 / 60);
    },
    fly() { const e = target(); if (e) engage(e); f.position.y = Math.max(f.position.y, top(f.position.x, f.position.z) + 40); },
  };
}

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4400), seat = (scene, back = 15, up = 5) => ({ ...scene, seat: true, hud: false, eye: () => tail(back, up), at: () => ahead(60) }), o = { seed, settled: 10 };
  return { // (a seed of its own where another planet shows the thing better)
    orbit: orbit('A forest world, from orbit', { seconds: 4 }),
    down: seat(over('Down over its woods', 'forest', (seconds) => past(elder(), { seconds, up: 190, off: 260, share: 0.95, speed: 85 }), { ...o, seconds: 8 })),
    crowns: seat(over('Low over the crowns: needles fly where you brush one', 'forest', crowns({ up: 18, speed: 52 }), { ...o, seed: seed - 100, seconds: 8 })),
    mist: seat(over('Mist in the valley, over the river', 'forest', valley({ up: 34, speed: 60 }), { ...o, seconds: 7 })),
    yard: { ...over('A saw yard: the truck brings the logs home', 'forest', hauled, { ...o, seconds: 8, back: 11, up: 3.5 }), at: truck },
    herd: seat(over('A herd in its glade', 'forest', (seconds) => past(thickest(told('herds'), 60, 1900), { seconds, up: 34, off: 26, share: 0.8, speed: 34 }), { ...o, seed: seed - 158, seconds: 6 })),
    fight: attack('A site in its clearing, and its guns', { seed, seconds: 9 }),
    elder: seat(over('The elder, and the lookout on it', 'forest', (seconds) => past(elder(), { seconds, up: 95, off: 105, share: 0.85, speed: 48 }), { ...o, seconds: 8 })),
  };
};
