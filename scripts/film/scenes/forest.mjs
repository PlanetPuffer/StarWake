// The forest world: down over its wood, low through the crowns, its valley with the sun in the mist, the saw yard and its truck, a herd in its clearing, a
// site under attack in its own, and the elder.
//
//   npm run film -- forest <out> [--stills] [--only crowns,elder] [--seed 4242]
import { ahead, engage, f, planet, ride, sim, sw, tail, v } from '../kit.js';
import { truckAt } from '../../../src/render/planetlife/timber.js';
import { drawn, line, over, past, top } from './planet-life.mjs';

const shown = (name) => { const at = drawn(name)?.userData.shown?.find(Boolean); if (!at) throw new Error(`no ${name} near`); return at; };
/** What the mesh `name` has told of its crowd, [x, y, z, size] each, or a wood's trees. */
const told = (name, of = 'aAt') => { const it = drawn(name), { geometry } = it?.isGroup ? it.children[0] : it, a = geometry.attributes[of], n = geometry.instanceCount, each = a.data ? a.data.stride : 4, all = a.data ? a.data.array : a.array; return Array.from({ length: n }, (_, i) => ({ x: all[i * each], y: all[i * each + 1], z: all[i * each + 2], size: all[i * each + 3], how: all[i * each + 4] })).filter((p) => p.size > 0); };
/** The place within `reach` of the middle with the most of `all` within `wide` of it. */
const thickest = (all, wide, reach = 900) => { const near = all.filter((p) => Math.hypot(p.x, p.z) < reach), many = (p) => near.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < wide).length; return near.filter((_, i) => i % Math.ceil(near.length / 400) === 0).reduce((b, p) => { const n = many(p); return !b || n > b.n ? { ...p, n } : b; }, null); };
const sunward = () => { const { sunAzimuth: a } = sim.terrain.plan; return Math.atan2(Math.cos(a), Math.sin(a)); };
const elder = () => { const l = sim.landmark; if (l?.kind !== 'elder') throw new Error('no elder here'); return l; };
/** Down in the river's valley, the sun ahead. */
const valley = (o) => (seconds) => {
  const { terrain } = sim, level = terrain.plan.liquid?.level;
  if (level === undefined) throw new Error('no river here');
  let best = null;
  for (let x = -1100; x <= 1100; x += 110) for (let z = -1100; z <= 1100; z += 110) if (terrain.heightAt(x, z) < level) { const cost = line({ x, z }, sunward(), { seconds, ...o }); if (!best || cost < best.cost) best = { x, z, cost }; }
  line(best, sunward(), { seconds, ...o });
};
const site = () => { const s = [...sim.sites].sort((a, b) => b.targets.length + b.guards.length - a.targets.length - a.guards.length)[0], all = [...s.targets, ...s.guards]; return { x: all.reduce((n, p) => n + p.x, 0) / all.length, z: all.reduce((n, p) => n + p.z, 0) / all.length }; };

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
  const seed = Number(options.seed ?? 4242), seat = (scene, back = 15, up = 5) => ({ ...scene, seat: true, hud: false, eye: () => tail(back, up), at: () => ahead(60) }), o = { seed, settled: 10 };
  return {
    down: seat(over('The forest world', 'forest', (seconds) => past(elder(), { seconds, up: 190, off: 260, share: 0.95, speed: 85 }), { ...o, seconds: 9 })),
    crowns: seat(over('Low over the crowns: needles fly where you brush one', 'forest', (seconds) => past(thickest(told('wood', 'stands'), 130), { seconds, up: 25, speed: 52 }), { ...o, seconds: 9 })),
    mist: seat(over('The valley, and the sun in its mist', 'forest', valley({ up: 42, speed: 60 }), { ...o, seconds: 8 })),
    yard: seat(over('A saw yard: the truck brings the logs home', 'forest', (seconds) => { // begun as the truck, laden, is on its way home
      const { loop, shed, luck } = shown('timber'), { userData } = drawn('timber');
      for (let k = 0; k < 2000; k++) { const { u, laden } = truckAt(userData.time() + luck, loop.whole); if (laden && u > 0.66 && u < 0.7) break; sw.advance(0.05); f.position.set(0, 850, 0); f.velocity.set(0, 0, 0); }
      past(shed, { seconds, up: 40, off: 40, share: 0.8, speed: 30 });
    }, { ...o, seconds: 8 })),
    herd: seat(over('A herd in its clearing', 'forest', (seconds) => past(thickest(told('herds'), 60, 1900), { seconds, up: 34, off: 26, share: 0.8, speed: 34 }), { ...o, seconds: 6 })),
    fight: attack('A site in its clearing, and its guns', { seed, seconds: 10 }),
    elder: seat(over('The elder, and the lookout on it', 'forest', (seconds) => past(elder(), { seconds, up: 95, off: 105, share: 0.85, speed: 48 }), { ...o, seconds: 9 })),
  };
};
