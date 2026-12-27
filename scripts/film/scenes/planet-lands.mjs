// The life of the rocky, icy and desert planets: a fall and its pool, a village, snow off the peaks, a geyser, the aurora, a dust devil, the beast in the sand, and a real fight.
//
//   npm run film -- planet-lands <out> [--stills] [--only falls,geyser] [--seed 4242]
import { ahead, f, planet, ride, sim, sw, tail, v } from '../kit.js';
import { battle, drawn, line, over, past, quiet, top } from './planet-life.mjs';

/** The first of `name`'s places near you that `fits`. */
const shown = (name, fits = () => true) => { const at = drawn(name)?.userData.shown.find((h) => h && fits(h)); if (!at) throw new Error(`no ${name} near`); return at; };
const by = (name, o, fits) => (seconds) => past(shown(name, fits), { seconds, ...o });
/** In to the foot of a fall, its face before you. */
const upTo = (o) => (seconds) => {
  const { foot, run } = shown('falls', (h) => h.run.fall.drop > 50), lip = run.points[run.fall.top], a = Math.atan2(lip.z - foot.z, lip.x - foot.x);
  let best = null;
  for (let k = -3; k <= 3; k++) { const cost = line(foot, a + k * 0.3, { seconds, ...o }); if (!best || cost < best.cost) best = { a: a + k * 0.3, cost }; }
  line(foot, best.a, { seconds, ...o });
};
/** Along the highest crest with snow blowing off it. */
const crest = (o) => (seconds) => {
  const { geometry } = drawn('spindrift'), a = geometry.attributes.aAt.array, all = Array.from({ length: geometry.instanceCount }, (_, i) => ({ x: a[i * 4], z: a[i * 4 + 2] })), near = (p) => all.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < 220).length, best = all.sort((p, q) => near(q) - near(p))[0];
  if (!best || near(best) < 3) throw new Error('no snow off the peaks');
  past(best, { seconds, ...o });
};
/** `scene`, begun `before` seconds ahead of the next time the geyser spouts. */
const spouts = (scene, before = 2.5) => ({ ...scene, set() {
  scene.set();
  const g = shown('geysers'), t = () => { const time = sim.time; return (((time + g.luck * g.every) % g.every) + g.every) % g.every; };
  for (let k = 0; k < 600 && Math.abs(g.every - t() - before) > 0.1; k++) { scene.fly(0); sw.advance(0.05); }
} });
/** Flown over the desert until the beast has just come up well before you, then `seconds` of it. */
function beast(words, { seconds, seed, up, speed = 60 }) {
  let at, way, c, s;
  const path = (t) => { const x = at.x + c * speed * t, z = at.z + s * speed * t; return v(x, at.y, z); };
  return {
    words, seconds, seat: true, hud: false,
    set() {
      for (let k = 0; k < 6; k++) {
        planet('desert', { sectorSeed: seed + k });
        for (let q = 0; q < 16; q++) {
          at = { x: 900 * Math.cos(q * 2.4), z: 900 * Math.sin(q * 2.4), y: 0 }; way = q * 1.7; c = Math.cos(way); s = Math.sin(way);
          at.y = Math.max(...Array.from({ length: 60 }, (_, i) => top(at.x + c * i * 12, at.z + s * i * 12))) + up;
          if (at.y > sim.terrain.mean + 130) continue;
          const { part } = drawn('sand beast').userData;
          let old = part.beast;
          for (let t = 0; t < 60; t += 0.05) {
            quiet(); ride((u) => path(u * 0.001), 0); f.velocity.set(c * speed, 0, s * speed); sw.advance(0.05);
            const b = part.beast;
            if (b && b !== old && b.t > 1.2) { const d = (b.x - at.x) * c + (b.z - at.z) * s, off = Math.abs((b.z - at.z) * c - (b.x - at.x) * s); if (d > 150 && off < d * 0.4) { ride(path, 0); return; } old = b; }
          }
        }
      }
      throw new Error('no beast came');
    },
    fly(u) { quiet(); ride(path, u * seconds); },
    eye: () => tail(15, 5), at: () => ahead(60),
  };
}

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242), seat = (scene) => ({ ...scene, seat: true }), o = { seed, settled: 12 };
  return {
    falls: seat(over('Rocky: a fall and its pool', 'rocky', upTo({ up: 40, off: 22, share: 0.95, speed: 70 }), { ...o, seconds: 6 })),
    hamlet: seat(over('A village and its mill', 'rocky', by('people of the land', { up: 26, off: 48, share: 0.8, speed: 65 }), { ...o, seconds: 6 })),
    peaks: seat(over('Snow off the peaks', 'rocky', crest({ up: 45, off: 160, share: 0.75, speed: 75 }), { ...o, seconds: 5 })),
    geyser: spouts(seat(over('Ice: a geyser', 'ice', by('geysers', { up: 26, off: 45, share: 0.85, speed: 50 }), { ...o, seconds: 7 }))),
    icefolk: seat(over('A village under the aurora', 'ice', by('people of the land', { up: 22, off: 46, share: 0.8, speed: 65 }), { ...o, seconds: 6 })),
    devil: seat(over('Desert: a dust devil', 'desert', by('dust devils', { up: 24, off: 45, share: 0.85, speed: 65 }), { ...o, seconds: 6 })),
    beast: beast('What lives in the sand', { seed, seconds: 8, up: 30 }),
    domes: seat(over('A desert village', 'desert', by('people of the land', { up: 24, off: 46, share: 0.8, speed: 65 }), { ...o, seconds: 5 })),
    middle: seat(over('From 100 up', 'rocky', by('people of the land', { up: 100, off: 60, share: 0.75 }), { ...o, seconds: 4 })),
    high: seat(over('From 300 up', 'desert', by('people of the land', { up: 300, off: 90, share: 0.7 }), { ...o, seconds: 4 })),
    fight: battle('In a fight', 'rocky', { seed, by: () => shown('people of the land'), wait: 14 }),
  };
};
