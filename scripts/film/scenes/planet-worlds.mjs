// The life of the alien, lava and city worlds: the cups that shut as you come, the giants and the bells over them, a fountain and the plated beast in the lava's
// lakes, a freight liner, an airship and banners over a city, and a real fight on each.
//
//   npm run film -- planet-worlds <out> [--stills] [--only cups,beast] [--seed 4242]
import { ahead, f, planet, ride, sim, sw, tail, v } from '../kit.js';
import { battle, drawn, line, over, past, quiet, top } from './planet-life.mjs';

const shown = (name) => { const at = drawn(name)?.userData.shown?.find(Boolean); if (!at) throw new Error(`no ${name} near`); return at; };
/** Where the most of `name` stand together, by what the mesh of them is told. */
const thickest = (name, wide = 70) => {
  const { geometry } = drawn(name), a = geometry.attributes.aAt.array, all = Array.from({ length: geometry.instanceCount }, (_, i) => ({ x: a[i * 4], z: a[i * 4 + 2] })), near = (p) => all.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < wide).length;
  if (all.length < 6) throw new Error(`no ${name}`);
  return all.reduce((b, p) => (near(p) > near(b) ? p : b));
};
/** `scene`, begun when the fountain it flies to has been going `at` seconds. */
const spouting = (scene, at) => ({ ...scene, set() { scene.set(); const i = drawn('fountains').userData.shown.findIndex(Boolean), how = () => drawn('fountains').children[0].material.uniforms.uHow.value[i].x; let was = how(); for (let k = 0; k < 2000 && !(was <= at && how() > at); k++) { was = how(); scene.fly(0); sw.advance(0.05); } } });
/** Flown over the lakes until the beast has just come up before you, then `seconds` of it. */
function beast(words, { seconds, seed, up, speed = 25, by = 2 }) {
  let at, c, s;
  const path = (t) => v(at.x + c * speed * t, at.y, at.z + s * speed * t);
  return {
    words, seconds, seat: true, hud: false,
    set() {
      for (let k = 0; k < 8; k++) {
        planet('lava', { sectorSeed: seed + k });
        const { part } = drawn('lava beast').userData;
        for (let q = 0, t = 0; t < 240; t += 0.05) {
          if (t >= q * 8) { const a = q++ * 2.4, d = 250 + 40 * q; at = { x: Math.cos(a) * d, z: Math.sin(a) * d, y: 0 }; at.y = sim.terrain.mean + 100; }
          quiet(); ride(() => v(at.x, at.y, at.z), 0); f.velocity.set(20, 0, 0); sw.advance(0.05);
          const b = part.beast;
          if (!b || b.t > 0.4) continue;
          let best = null; // the way past it from which nothing stands before it
          for (let i = 0; i < 48; i++) {
            const a = (i / 48) * 2 * Math.PI, x = b.x - Math.cos(a) * 135 - Math.sin(a) * 30, z = b.z - Math.sin(a) * 135 + Math.cos(a) * 30, high = Math.max(...Array.from({ length: 50 }, (_, n) => top(x + Math.cos(a) * n * 8, z + Math.sin(a) * n * 8)));
            if (!best || high < best.high) best = { high, a, x, z };
          }
          if (best.high > sim.terrain.plan.liquid.level + 26) continue;
          c = Math.cos(best.a); s = Math.sin(best.a); at = { x: best.x, z: best.z, y: best.high + up };
          while (part.beast === b && b.t < by) { quiet(); ride(path, 0); sw.advance(0.05); }
          return;
        }
      }
      throw new Error('no beast came');
    },
    fly(u) { quiet(); ride(path, u * seconds); },
    eye: () => tail(15, 5), at: () => ahead(60),
  };
}
/** Alongside what flies the round `kind` nearest the middle of the city, coming up past it. */
function beside(words, kind, { seconds, seed, off, up, from = -120, speed = 45 }) {
  let round, path;
  return {
    words, seconds, seat: true, hud: false,
    set() {
      planet('city', { sectorSeed: seed });
      const { rounds } = drawn('over the city').userData, mesh = () => drawn('over the city').children[kind === 'liners' ? 0 : 1].geometry.attributes.aAt.array;
      for (let t = 0; t < 14; t += 0.05) { quiet(); f.position.set(0, 850, 0); f.velocity.set(0, 0, 0); sw.advance(0.05); }
      const all = rounds.filter((r) => r.kind === kind);
      if (!all.length) throw new Error(`no ${kind}`);
      const places = () => all.map((_, i) => ({ i, p: v(...mesh().slice(i * 4, i * 4 + 3)) }));
      let best = null;
      for (let t = 0; t < 120 && !best; t += 0.5) { // until one is well along a straight, with room beside it
        const a = places(); quiet(); sw.advance(0.05); const b = places();
        for (const { i, p } of a) {
          const way = b[i].p.clone().sub(p).setY(0).normalize();
          for (const side of [-1, 1]) {
            const at = (d) => p.clone().addScaledVector(way, d).add(v(-way.z * side * off, up, way.x * side * off)), clear = Array.from({ length: 40 }, (_, n) => at(from + n * 10)).every((q) => top(q.x, q.z) + 14 < q.y);
            if (clear && Math.min(Math.abs(way.x), Math.abs(way.z)) < 0.02) { best = { at, i }; break; }
          }
        }
        for (let n = 0; n < 9 && !best; n++) { quiet(); f.position.set(0, 850, 0); sw.advance(0.05); }
      }
      if (!best) throw new Error(`no way beside the ${kind}`);
      round = best; path = (t) => round.at(from + speed * t);
      for (let k = 0; k < 10; k++) { quiet(); ride(path, 0); sw.advance(0.02); }
    },
    fly(u) { quiet(); ride(path, u * seconds); },
    eye: () => tail(15, 5), at: () => ahead(60),
  };
}
const through = (name, { wide, ...o }) => (seconds) => past(thickest(name, wide), { seconds, ...o }), to = (name, o) => (seconds) => past(shown(name), { seconds, ...o });

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242), seat = (scene) => ({ ...scene, seat: true, hud: false }), o = { seed, settled: 10 };
  return {
    cups: seat(over('Alien: the cups shut as you come', 'alien', through('cups', { up: 24, share: 0.95, speed: 34, wide: 110 }), { ...o, seconds: 7 })),
    high: seat(over('From 300 up', 'alien', through('cups', { up: 300, share: 0.7 }), { ...o, seconds: 3 })),
    cupshigh: seat(over('From 100 up', 'alien', through('cups', { up: 100, share: 0.7 }), { ...o, seconds: 3 })),
    fountain: spouting(seat(over('Lava: a fountain in a lake', 'lava', to('fountains', { up: 16, off: 34, share: 1.05, speed: 34 }), { ...o, seconds: 6 })), 0.6),
    beast: beast('What lives in the lava', { seed, seconds: 6, up: 14 }),
    lavahigh: spouting(seat(over('From 100 up', 'lava', to('fountains', { up: 100, off: 60, share: 0.8, speed: 70 }), { ...o, seconds: 3 })), 1.2),
    liner: beside('City: a freight liner', 'liners', { seed, seconds: 5, off: 40, up: 7, from: -130, speed: 38 }),
    airship: beside('An airship', 'airships', { seed, seconds: 5, off: 40, up: 4, from: -125, speed: 30 }),
    banners: seat(over('Banners on the roofs', 'city', through('banners', { up: 14, off: 16, share: 0.9, speed: 50 }), { ...o, seconds: 5 })),
    lavafight: battle('In a fight', 'lava', { seed, by: () => shown('fountains'), wait: 12, seconds: 5 }),
    alienfight: battle('In a fight', 'alien', { seed, by: () => thickest('cups'), wait: 12, seconds: 5 }),
  };
};
