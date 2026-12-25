// What the storm fort's second round of pictures is of. Places are the stage's own: the fort at its middle, forward -z.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SKY = 5290, FPS = 24, LONG = 25, SUN = 5.4;
/** An empty sector, the star `bearing` round from the bow, `mates` flying with you. */
const empty = (p, bearing = 1.0, mates = 0) => p.evaluate(({ seed, bearing, mates }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: mates ? { kind: 'squadron', wing: mates } : { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  fortlooks.clear();
  fortlooks.stand({ bearing });
  if (mates) for (let i = 0; i < 150; i++) stormfort.fly([], 1); // your squadmates' arrival over
}, { seed: SKY, bearing, mates });

/** A picture: `draw` runs in the page with the sector empty and says where the camera stands. */
const picture = (name, draw, { bearing = 5.7, mates = 0 } = {}) => async (p, save) => { await empty(p, bearing, mates); save(name, await p.evaluate(`(() => { stormfort.calm(); return fortlooks.snap((${draw})(stormfort)); })()`)); };

/** One of its spear guns close to, laid on you, a dart between its rails. */
const spear = picture('storm2-spear', (f) => {
  const you = [-190, 62, -390];
  f.fly([[you, [-60, 20, -200], 0.3]], 4);
  f.put({ turn: [0, 0.3], charge: [0.75, 0.5, 0.5, 0.6], guns: [[0, you, true]], time: 2 });
  f.haze(1);
  f.crackle(0.45, 8);
  const m = f.muzzle(0), d = you.map((v, i) => v - m[i]), l = Math.hypot(...d), w = d.map((v) => v / l), r = Math.hypot(m[0], m[2]), o = (a, off, u) => [m[0] + w[0] * a + (m[0] / r) * off, m[1] + w[1] * a + u, m[2] + w[2] * a + (m[2] / r) * off]; // `off` the hull
  return { eye: o(-2, 40, 26), look: o(-17, 0, -1), fov: 50, fill: 0.7 };
});

/** A dart in your hull: the current down the wire, small arcs over the ship. */
const shocked = picture('storm2-shock', (f) => {
  const you = [30, 60, -470];
  f.fly([[you, [-10, 62, -330], 0.35]], 4);
  f.put({ turn: [0, 0.3], charge: [0.8, 0.5, 0.5, 0.6], guns: [[1, you, false, 0.8]], time: 4 });
  f.haze(1);
  f.crackle(0.35, 5);
  f.bubble({ time: 4, share: 0.7 });
  const m = f.muzzle(1), hit = f.onShip(0, [0.9, 0.5, -0.6]), d = hit.map((v, i) => v - m[i]), l = Math.hypot(...d), way = d.map((v) => v / l), tail = hit.map((v, i) => v - way[i] * 2.7);
  f.darts(0, hit.map((v, i) => v - way[i] * 0.9), way);
  f.wire([f.reel(1), m], { light: 0.8 });
  f.wire(f.way(m, tail, { seed: 3, t: 1 }).map((p, i, a) => p.map((v, k) => v * 0.12 + (m[k] + (tail[k] - m[k]) * (i / (a.length - 1))) * 0.88)), { light: 0.8, pulse: [0.3, 0.62, 0.86, 0.985] });
  f.shock(0, 3, 1);
  return { eye: [44, 67.5, -486], look: [24, 58, -452], fov: 46, fill: 0.4 };
});

/** Knots of gas adrift after you, one burst by your shots. */
const balls = picture('storm2-balls', (f) => {
  const you = [40, 60, -470];
  f.fly([[you, [18, 58, -400], -0.2]], 4);
  f.put({ turn: [0.2, 0.3], charge: [0.6, 0.5, 0.5, 0.6], time: 6 });
  f.haze(1);
  f.crackle(0.35, 11);
  f.bubble({ time: 6, share: 0.7 });
  for (const [p, b, d] of [[[21, 63, -420], 2, [-5, 3, 7]], [[70, 74, -400], 5, [2, 4, 8]], [[-24, 42, -384], 9, [-3, 1, 8]]]) f.knot(p, 5, b, { trail: [1, 2, 3, 4, 5, 6].map((n) => p.map((v, i) => v + d[i] * n * 0.7)) });
  for (const [a, b] of [[[37, 59.6, -460], [35, 59.8, -455]], [[29, 60.6, -438], [27, 60.8, -433]]]) f.bolt(a, b, 0.25);
  return { eye: [49, 67, -491], look: [24, 58, -420], fov: 56, fill: 0.4 };
});

/** A coil shot through: it spits and goes over dark; the bubble there gutters. */
const broken = picture('storm2-coil', (f) => {
  const you = [-20, 88, -376];
  f.fly([[you, [20, 82, -240], 0.15]], 4);
  f.put({ turn: [0.12, 0.3], charge: [0.6, 0.5, 0.5, 0.6], lost: [[0, 0.42], [6, 1]], time: 8 });
  f.haze(1);
  f.crackle(0.4, 14);
  const stump = [-24, 58, -194];
  f.bubble({ time: 8, share: 0.95, thin: 0.45, patch: [[-34, 78, -248], 120] });
  for (let i = 0; i < 5; i++) f.strike(stump, stump.map((v, k) => v + [[26, 22, 8], [-24, 12, -14], [6, 34, -10], [-18, -16, -20], [20, -12, -16]][i][k]), { seed: 40 + i, wide: 0.18, light: 0.75, forks: 5, rough: 0.24, fine: 0.9, reach: 0.5 });
  f.glow(stump, 20, 0.6); f.lamp(stump, 220, 120);
  f.glow(stump, 11, 1, { kind: 2.4 });
  return { eye: [-6, 97, -402], look: [-22, 62, -220], fov: 54, fill: 0.4 };
});

/** The surge from the side: its front out off the rim, you over it. */
const surge = picture('storm2-surge', (f) => {
  const you = [-398, 58, -166];
  f.fly([[you, [-300, 62, -60], -0.25]], 4);
  f.put({ turn: [0.7, 0.3], charge: [0.95, 0.95, 0.95, 0.8], time: 10 });
  f.haze(1);
  f.crackle(0.5, 17);
  f.bubble({ time: 10, share: 0.5 });
  f.surge(1.3, { seed: 3, beat: 4 });
  return { eye: [-425, 68, -180], look: [-130, -12, -50], fov: 60, fill: 0.4 };
});

/** The gas it stands in, from where you first see it. */
const haze = picture('storm2-haze', (f) => {
  const you = [90, 90, -720];
  f.fly([[you, [40, 60, -400], 0.1]], 4);
  f.put({ turn: [0.42, 0.3], charge: [0.7, 0.5, 0.5, 0.7], time: 12 });
  f.haze(1);
  f.crackle(0.6, 3);
  f.lamp(f.head(0), 160, 160); f.lamp(f.head(12), 120, 160); f.lamp(f.head(30), 120, 160);
  f.bubble({ time: 12, share: 0.75 });
  return { eye: [98, 98, -745], look: [10, 14, 0], fov: 46, fill: 0.3 };
});

/** The film (storm-fort-film.js), a picture a frame; storm-fort-sheet.py strings them together. */
const film = async (p, save, out) => {
  mkdirSync(join(out, 'film'), { recursive: true });
  await empty(p, SUN, 2);
  for (let n = 0; n < LONG * FPS; n++) save(`film/${String(n).padStart(4, '0')}`, await p.evaluate(([t, n]) => fortlooks.snap(stormfort.film(t, n)), [n / FPS, n]));
};

/** Two moments of the film's first wall, drawn larger: strung out from the fort, and the current coming. */
const moment = (name, t) => async (p, save) => { await empty(p, SUN, 2); save(name, await p.evaluate((t) => fortlooks.snap({ ...stormfort.film(t, Math.round(t * 24)), w: 1600, h: 1067 }), t)); };

export const STORM = { film, 'storm3-string': moment('storm3-string', 10.62), 'storm3-live': moment('storm3-live', 13.02), 'storm2-spear': spear, 'storm2-shock': shocked, 'storm2-balls': balls, 'storm2-coil': broken, 'storm2-surge': surge, 'storm2-haze': haze };
