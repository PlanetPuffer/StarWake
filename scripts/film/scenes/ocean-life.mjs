// The ocean's life: its surf and palms, a village and its boats, whales, your wake, and all of it in a real fight.
//
//   npm run film -- ocean-life <out> [--stills] [--only shore,village] [--seed 4242]
import { ahead, f, planet, ride, sim, sw, tail, v } from '../kit.js';
import { battle, drawn, line, over, past, quiet, top } from './planet-life.mjs';

const village = () => { const [at] = drawn('people of the sea').userData.shown.filter((h) => h?.rounds.length); if (!at) throw new Error('no village near'); return at; };
/** Beside the village: `off` to its side, along its boats' water. */
const by = (o) => (seconds) => past(village(), { seconds, ...o });
/** Where most palms stand together near you, and past them. */
const grove = (o) => (seconds) => {
  const { geometry } = drawn('palms'), a = geometry.attributes.aAt.array, all = Array.from({ length: geometry.instanceCount }, (_, i) => ({ x: a[i * 4], z: a[i * 4 + 2] })), near = (p) => all.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < 90).length;
  const best = all.sort((p, q) => near(q) - near(p))[0];
  if (!best || near(best) < 5) throw new Error('no palms');
  past(best, { seconds, ...o });
};
/** A long low way over open water. */
const sea = (o) => (seconds) => {
  for (let k = 0; k < 60; k++) {
    const x = 1200 * Math.cos(k * 2.4) * Math.sqrt(k / 60), z = 1200 * Math.sin(k * 2.4) * Math.sqrt(k / 60);
    line({ x, z }, k, { seconds, ...o });
    if (Array.from({ length: 60 }, (_, i) => [x + Math.cos(k) * (i - 25) * 14, z + Math.sin(k) * (i - 25) * 14]).every(([px, pz]) => top(px, pz) <= sim.terrain.plan.liquid.level + 0.01)) return;
  }
  throw new Error('no open sea');
};
/** Flown on over open sea until a whale, or a group, has just come up well before you: `leaps`, which; then `seconds` of it. */
function whales(words, leaps, { seconds, seed, up, speed = 60 }) {
  let at, way, c, s;
  const level = () => sim.terrain.plan.liquid.level, path = (t) => v(at.x + c * speed * t, level() + up, at.z + s * speed * t);
  return {
    words, seconds, seat: true, hud: false,
    set() {
      for (let k = 0; ; k++) {
        planet('ocean', { sectorSeed: seed + k });
        f.position.set(0, 850, 0);
        for (let t = 0; t < 4; t += 0.05) { quiet(); f.velocity.set(0, 0, 0); f.position.set(0, 850, 0); sw.advance(0.05); }
        const { groups } = drawn('whales').userData;
        for (let q = 0; q < 14; q++) {
          at = { x: 900 * Math.cos(q * 2.4), z: 900 * Math.sin(q * 2.4) }; way = q * 1.7; c = Math.cos(way); s = Math.sin(way);
          const clear = () => Array.from({ length: 40 }, (_, i) => path(i * 0.25)).every((p) => top(p.x, p.z) < level() + up - 6);
          if (!clear()) continue;
          let old = groups.slice();
          for (let t = 0; t < 26; t += 0.05) {
            quiet(); ride((u) => path(u * 0.001), 0); f.velocity.set(c * speed, 0, s * speed); sw.advance(0.05);
            const g = groups.find((w) => w && !old.includes(w));
            old = groups.slice();
            if (g && g.leaps === leaps) {
              const d = (g.x - at.x) * c + (g.z - at.z) * s, off = Math.abs((g.z - at.z) * c - (g.x - at.x) * s);
              if (d > 130 && d < (leaps ? 330 : 380) && off < d * 0.35) { ride(path, 0); return; }
            }
          }
        }
        if (k > 5) throw new Error('no whale came');
      }
    },
    fly(u) { quiet(); ride(path, u * seconds); },
    eye: () => tail(15, 5), at: () => ahead(60),
  };
}

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242), seat = (scene) => ({ ...scene, seat: true });
  return {
    shore: seat(over('Surf and palms', 'ocean', grove({ up: 30, off: 45, share: 0.6 }), { seed, settled: 9, seconds: 7 })),
    high: seat(over('From 300 up', 'ocean', grove({ up: 300, off: 90, share: 0.75 }), { seed, settled: 9, seconds: 5 })),
    village: seat(over('A village and its boats', 'ocean', by({ up: 24, off: 42, share: 0.8, speed: 62 }), { seed, settled: 14, seconds: 8 })),
    boats: seat(over('A boat on its round', 'ocean', (seconds) => past(village().rounds[0], { seconds, up: 20, off: 25, share: 0.85, speed: 60 }), { seed, settled: 14, seconds: 6 })),
    middle: seat(over('From 100 up', 'ocean', by({ up: 100, off: 60, share: 0.75 }), { seed, settled: 14, seconds: 5 })),
    leap: whales('A whale leaps', true, { seed, seconds: 5, up: 30 }),
    rest: whales('Whales at the surface', false, { seed, seconds: 8, up: 24, speed: 38 }),
    wake: seat(over('Your wake', 'ocean', sea({ up: 9, share: 0.5 }), { seed, settled: 9, seconds: 6 })),
    fight: battle('In a fight', 'ocean', { seed, by: village, wait: 14 }),
  };
};
