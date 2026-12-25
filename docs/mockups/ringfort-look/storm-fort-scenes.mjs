// What the storm fort's pictures are of. Places are the stage's own: the fort at its middle, forward -z.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SKY = 5290, FPS = 24, LONG = 21.5;
/** An empty sector, the star `bearing` round from the bow, `mates` flying with you. */
const empty = (p, bearing = 1.0, mates = 0) => p.evaluate(({ seed, bearing, mates }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: mates ? { kind: 'squadron', wing: mates } : { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  fortlooks.clear();
  fortlooks.stand({ bearing });
  if (mates) for (let i = 0; i < 150; i++) stormfort.fly([], 1); // your squadmates' arrival over
}, { seed: SKY, bearing, mates });

const quarter = async (p, save) => {
  await empty(p);
  const [n, url] = await p.evaluate(() => {
    stormfort.calm();
    stormfort.fly([[[118, 92, -345], [40, 40, 0], 0.2]], 4);
    const n = stormfort.put({ turn: [0.42, -0.4], charge: [0.75, 0.45, 0.45, 0.6] });
    stormfort.crackle(0.55, 3);
    return [n, fortlooks.snap({ eye: [330, 330, -560], look: [0, -4, 0], fov: 31 })];
  });
  console.log('storm fort triangles', n);
  save('storm-quarter', url);
};

/** A picture: `draw` runs in the page with the sector empty and says where the camera stands. */
const picture = (name, draw, { bearing = 5.7, mates = 0 } = {}) => async (p, save) => { await empty(p, bearing, mates); save(name, await p.evaluate(`(() => { stormfort.calm(); return fortlooks.snap((${draw})(stormfort)); })()`)); };

/** At fighting distance, from behind your ship: the bubble shut, your shots spreading rings on it. */
const distance = picture('storm-distance', (f) => {
  const you = [70, 66, -480], look = [10, 4, 0];
  f.fly([[you, look, 0.12]], 4);
  f.put({ turn: [0.2, 0.3], charge: [0.7, 0.5, 0.5, 0.6] });
  f.crackle(0.5, 8);
  f.bubble({ time: 3, share: 1, hits: [[[46, 44, -254], 0.25], [[28, 58, -254], 0.6]] });
  for (const [a, b] of [[[66, 62, -440], [62.5, 58.5, -412]], [[56, 52, -350], [52.5, 48.5, -322]]]) f.bolt(a, b, 0.3);
  return { eye: [77, 74.5, -506], look: [16, 14, 0], fov: 56 };
});

/** One place, two moments: the thread feeling for where you will be; the bolt along it, and its leap to the squadmate beside you. */
const strikeAt = (struck) => picture(struck ? 'storm-bolt' : 'storm-thread', `(f) => {
  const struck = ${struck}, you = [36, 40, -372], mate = [50, 45, -362], way = [-40, 46, -330];
  f.fly([[you, way, 0.3], [mate, [-20, 52, -324], 0.35]], 4);
  f.put({ turn: [0.2, 0.3], charge: struck ? [0.35, 0.3, 0.3, 0.5] : [1, 0.35, 0.35, 0.6] });
  const from = f.head(0), end = struck ? you : [27, 41, -366];
  f.bubble({ time: 5, share: 0.8 });
  if (!struck) {
    f.crackle(0.35, 5, 0.8);
    f.glow(from, 30, 1.1); f.lamp(from, 260, 140);
    f.feel(from, end, { seed: 4, t: 1.3, light: 0.75, wide: 0.1 });
    f.glow(end, 3.2, 0.55);
  } else {
    f.strike(from, end, { seed: 12, wide: 0.36, light: 0.95, forks: 10, rough: 0.11, fine: 1.6 });
    f.strike(end, mate, { seed: 6, wide: 0.12, light: 0.9, forks: 5, rough: 0.2, fine: 0.7 });
    f.glow(from, 20, 0.5); f.glow(end, 6, 0.8); f.glow(mate, 4, 0.7);
    f.lamp(from, 300, 240); f.lamp([20, 58, -340], 120, 120); f.lamp([20, 70, -260], 300, 200);
  }
  return { eye: [62, 53, -404], look: [2, 44, -260], fov: 58 };
}`, { mates: 2 });

/** Its rods stood across your way, lightning between them; one shot down, and the gap it leaves. */
const walls = picture('storm-walls', (f) => {
  const you = [12, 30, -520];
  const rods = [[-178, 26, -350], [-112, 40, -374], [-42, 34, -392], [30, 22, -396, 0.2, 1.15], [102, 40, -384], [170, 30, -360]];
  f.fly([[you, [24, 38, -390], -0.25]], 4);
  f.put({ turn: [0.9, 0.3], charge: [0.5, 0.5, 0.5, 0.6] });
  f.crackle(0.4, 12, 0.8);
  f.bubble({ time: 7, share: 0.8 });
  const heads = f.rods(rods);
  for (const [a, b] of [[0, 1], [1, 2], [4, 5]]) { f.fence(heads[a], heads[b], a + 3, 0.62); }
  for (const i of [1, 2, 4]) f.lamp(rods[i].slice(0, 3), 60, 120);
  f.glow(rods[3].slice(0, 3), 15, 1.3, { kind: 2.3 });
  return { eye: [9, 38, -547], look: [18, 34, -380], fov: 60 };
});

/** Inside: the lane between the ring and the keep, the arcs across it. */
const inside = picture('storm-inside', (f) => {
  const a = 1.75, on = (t, r, y = 0) => [-Math.sin(t) * r, y, -Math.cos(t) * r], you = on(a, 116, 12);
  f.fly([[you, on(a + 0.75, 108, 8), 0.45]], 4);
  f.put({ turn: [0.62, 0.3], charge: [0.85, 0.85, 0.85, 1] });
  f.crackle(0.75, 21, 0.9);
  f.bubble({ time: 2, share: 0.5 });
  const arc = (t, y0, y1, seed) => { const p = on(t, 72, y0), q = on(t + 0.06, 157, y1); f.strike(p, q, { seed, wide: 0.5, light: 1.3, forks: 8, fine: 1.6 }); f.glow(p, 12, 1); f.glow(q, 12, 1); f.lamp(p, 110, 130); f.lamp(q, 110, 130); };
  arc(a + 0.8, 15, 13, 5);
  return { eye: on(a - 0.2, 118, 19), look: on(a + 0.8, 104, 12), fov: 70 };
});

/** The end: the bubble torn open, the coils spending all they hold, the ring coming away in thirds. */
const end = picture('storm-end', (f) => {
  f.fly([[[96, 90, -500], [10, 0, 0], 0.2]], 4);
  f.put({ turn: [0.5, 0.3], charge: [1, 0.7, 1, 1], apart: 0.8, hurt: [[0, [40, 10, -190], 34], [0, [-60, 10, -170], 26], [1, [30, 0, -190], 40], [2, [0, 10, -200], 40], [3, [10, 30, -40], 26], [3, [-20, -20, -50], 22]], time: 3 });
  f.scraps(70, 0.3, 1.4);
  f.crackle(1, 41, 0.6);
  f.bubble({ time: 9, share: 0.8, burst: 0.62 });
  const wild = [[0, 9, 1], [6, 24, 2], [12, 20, 3], [3, 26, 4], [15, 30, 5], [7, 13, 6], [30, 1, 7]];
  for (const [i, j, s] of wild) f.strike(f.head(i), f.head(j), { seed: s + 60, wide: 0.3, light: 0.8, forks: 8, rough: 0.24, fine: 2.4 });
  for (const [i, out, s] of [[0, 1.5, 1], [6, 1.45, 2], [12, 1.5, 3], [30, 1.5, 4], [9, 1.4, 5]]) f.strike(f.head(i), f.head(i).map((v, n) => v * out + [30, -20, 25][(n + s) % 3]), { seed: s + 80, wide: 0.25, light: 0.7, forks: 9, rough: 0.22, fine: 2.4, reach: 0.55 });
  for (const [p, r, k] of [[[-40, 20, -196], 44, 2.2], [[150, -10, 80], 52, 2.6], [[-20, 34, 10], 60, 3.1], [[-170, -6, 90], 40, 2.9]]) f.glow(p, r, 1, { kind: k });
  f.lamp([0, 90, -80], 420, 300); f.lamp([-100, 80, -170], 300, 260); f.lamp([140, 70, 40], 260, 260);
  return { eye: [106, 101, -530], look: [14, 6, 0], fov: 56 };
});

/** The Dreadnought as the game flies it, over the fort: one distance, one scale. */
const beside = async (p, save) => {
  await empty(p, 1.2);
  save('storm-beside', await p.evaluate(() => {
    fortlooks.today('dreadnought', [0, 150, 0]);
    fortlooks.you([0, 1400, 1400], [0, 1400, 2400], 40);
    stormfort.calm();
    stormfort.put({ turn: [0.75, 0.3], charge: [0.5, 0.5, 0.5, 0.5] }, [0, -110, 0]);
    return fortlooks.snap({ eye: [2100, 420, -700], look: [0, 8, 0], fov: 14, w: 1600, h: 1200 });
  }));
};

/** The film (storm-fort-film.js), a picture a frame; storm-fort-sheet.py strings them together. */
const film = async (p, save, out) => {
  mkdirSync(join(out, 'film'), { recursive: true });
  await empty(p, 4.5, 2);
  for (let n = 0; n < LONG * FPS; n++) save(`film/${String(n).padStart(4, '0')}`, await p.evaluate(([t, n]) => fortlooks.snap(stormfort.film(t, n)), [n / FPS, n]));
};

export const STORM = { film,  'storm-quarter': quarter, 'storm-distance': distance, 'storm-thread': strikeAt(false), 'storm-bolt': strikeAt(true), 'storm-walls': walls, 'storm-inside': inside, 'storm-end': end, 'storm-beside': beside };
