// The life of the rocky, icy and desert planets: a fall and its pool, a village, snow off the peaks, a geyser, the aurora, a dust devil, the beast in the sand, and a real fight.
//
//   npm run film -- planet-lands <out> [--stills] [--only falls,geyser] [--seed 4242]
import { ahead, f, planet, ride, sim, sw, tail, v } from '../kit.js';
import { battle, drawn, line, over, past, quiet, top } from './planet-life.mjs';

/** The first of `name`'s places near you that `fits`. */
const shown = (name, fits = () => true) => { const at = drawn(name)?.userData.shown.find((h) => h && fits(h)); if (!at) throw new Error(`no ${name} near`); return at; };
const by = (name, o, fits) => (seconds) => past(shown(name, fits), { seconds, ...o });
/** Far from every wall of dust, and to stay so for the time a dust devil may rest. */
const calm = (h) => sim.hazards.storms.every((s) => Math.hypot(s.x - h.x, s.z - h.z) > s.radius + 900);
/** In to a fall, its whole drop in sight all the way: the levelest way of those from which nothing stands before it. */
const upTo = (o) => (seconds) => {
  let best = null;
  for (const { run } of drawn('falls').userData.shown.filter((h) => h?.run.fall.drop > 45)) {
    const { points, fall } = run, foot = points[fall.foot], lip = points[fall.top];
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), open = [420, 300, 180, 100].every((d) => { const from = v(foot.x - c * d, top(foot.x - c * d, foot.z - s * d) + o.up, foot.z - s * d); return [foot, lip].every((p) => Array.from({ length: 14 }, (_, i) => (i + 1) / 15).every((t) => sim.terrain.heightAt(from.x + (p.x - from.x) * t, from.z + (p.z - from.z) * t) < from.y + (p.y + 5 - from.y) * t)); });
      if (!open) continue;
      const cost = line(foot, a, { seconds, ...o });
      if (!best || cost < best.cost) best = { cost, foot, a };
    }
  }
  if (!best) throw new Error('no fall in sight');
  line(best.foot, best.a, { seconds, ...o });
};
/** Along the highest crest with snow blowing off it. */
const crest = (o) => (seconds) => {
  const { geometry } = drawn('spindrift'), a = geometry.attributes.aAt.array, all = Array.from({ length: geometry.instanceCount }, (_, i) => ({ x: a[i * 4], z: a[i * 4 + 2] })), near = (p) => all.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < 220).length, best = all.sort((p, q) => near(q) - near(p))[0];
  if (!best || near(best) < 3) throw new Error('no snow off the peaks');
  past(best, { seconds, ...o });
};
/** `scene`, begun as the geyser nearest you, or the dust devil, has just begun to show. */
const begun = (name, scene, least, fits = () => true) => ({ ...scene, set() {
  scene.set();
  const { array } = drawn(name).children.find((c) => c.material.uniforms?.uFlare).geometry.attributes.aHow, i = drawn(name).userData.shown.findIndex((h) => h && fits(h)), wait = (done) => { for (let k = 0; k < 1200 && !done(); k++) { scene.fly(0); sw.advance(0.05); } };
  wait(() => array[i * 4] < 0.01);
  wait(() => array[i * 4] > least);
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
    falls: seat(over('Rocky: a fall and its pool', 'rocky', upTo({ up: 40, off: 18, share: 1.15, speed: 60 }), { ...o, seconds: 6 })),
    hamlet: seat(over('A village and its mill', 'rocky', by('people of the land', { up: 26, off: 48, share: 0.8, speed: 65 }), { ...o, seconds: 5 })),
    peaks: seat(over('Snow off the peaks', 'rocky', crest({ up: 45, off: 160, share: 0.75, speed: 75 }), { ...o, seconds: 5 })),
    geyser: begun('geysers', seat(over('Ice: a geyser', 'ice', by('geysers', { up: 24, off: 42, share: 1.1, speed: 40 }), { ...o, seconds: 5 })), 0.02),
    icefolk: seat(over('A village under the aurora', 'ice', by('people of the land', { up: 22, off: 46, share: 0.8, speed: 65 }), { ...o, seconds: 5 })),
    devil: begun('dust devils', seat(over('Desert: a dust devil', 'desert', by('dust devils', { up: 14, off: 28, share: 0.95, speed: 50 }, calm), { ...o, settled: 22, seconds: 5 })), 0.5, calm),
    beast: beast('What lives in the sand', { seed, seconds: 7, up: 30 }),
    domes: seat(over('A desert village', 'desert', by('people of the land', { up: 24, off: 46, share: 0.8, speed: 65 }), { ...o, seconds: 5 })),
    middle: seat(over('From 100 up', 'rocky', by('people of the land', { up: 100, off: 60, share: 0.75 }), { ...o, seconds: 4 })),
    high: seat(over('From 300 up', 'desert', by('people of the land', { up: 300, off: 90, share: 0.7 }), { ...o, seconds: 4 })),
    fight: battle('In a fight', 'rocky', { seed, by: () => shown('people of the land'), wait: 14 }),
  };
};
