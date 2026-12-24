// What each picture of the capitals is of. A scene is `(p, save) => …`: `p` the page (stage.js on `window.ships`),
// `save(name, jpeg)`. Places are the stage's own, in the world's units: the capital at its middle, forward -z.
import { seedFor } from '../../../src/gen/scene.js';

/** An empty sector under the sky of `seed` (scripts/shot-scenarios.mjs SKIES), the star `bearing` round from the bow. */
const SKY = { dark: seedFor('belt', 4248), blue: 6562, teal: 5920, gold: 6691, rose: 5290 };
export const empty = (p, { sky = 'rose', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  ships.clear(); ships.S.ships = {}; ships.rocks(false);
  return ships.stand({ bearing });
}, { seed: SKY[sky], bearing });

const TODAY = ['meridian', 'bastion', 'hiveark'], OURS = ['harp', 'lyre'], THEIRS = ['anvil', 'ram'];
const ALL = ['meridian', ...OURS, 'bastion', ...THEIRS];
/** Stand capital `name` (the game's, or this mockup's) at `pos`, turned `yaw`. */
const place = (p, name, pos = [0, 0, 0], yaw = 0) => p.evaluate(([name, pos, yaw, today]) => (today ? ships.capital(name, pos, yaw) : ships.put(name, pos, [0, yaw, 0])), [name, pos, yaw, TODAY.includes(name)]);
const you = (p, me, to, n = 20) => p.evaluate(([me, to, n]) => ships.you(me, to, n), [me, to, n]);
const snap = (p, view) => p.evaluate((v) => ships.snap(v), view);

const heavy = (n) => n === 'bastion' || THEIRS.includes(n);
/** The same four looks at every capital: `[eye, look, fov, your ship's place, what it faces, the star's bearing]`. */
const VIEWS = {
  side: () => ({ eye: [1180, 70, -40], look: [0, 10, -4], fov: 38, me: [700, 50, -150], to: [700, 50, -500], bearing: 0.9 }),
  quarter: () => ({ eye: [640, 250, -760], look: [-10, 0, -30], fov: 38, me: [420, 120, -560], to: [420, 100, -900], bearing: 0.95 }),
  behind: () => ({ eye: [-560, 270, 800], look: [10, 0, 20], fov: 38, me: [-380, 150, 600], to: [-300, 140, 0], bearing: -2.2 }),
  close: (n) => (heavy(n) ? { eye: [345, 95, -335], look: [70, 5, -120], fov: 60, me: [262, 46, -262], to: [140, 20, -140], bearing: 1.1 } : { eye: [330, 80, -330], look: [30, 5, -70], fov: 60, me: [236, 40, -232], to: [90, 0, -95], bearing: 1.1 }),
};
const look = (n, view) => async (p, save) => {
  const v = VIEWS[view](n);
  await empty(p, { bearing: v.bearing });
  await place(p, n); await you(p, v.me, v.to);
  save(`${n}-${view}`, await snap(p, v));
};
/** Every side's capital in one sky: the Compact's `a`, the Hive-ark, the Hegemony's `b`. */
const together = (name, a, b) => async (p, save) => {
  await empty(p, { bearing: 0.95 });
  await place(p, a, [-560, 170, 60], 0.12); await place(p, 'hiveark', [120, -330, -120], 0.12); await place(p, b, [620, 230, -240], 0.12);
  await you(p, [520, 60, -900], [520, 40, -1300]);
  save(name, await snap(p, { eye: [980, 330, -1640], look: [60, -10, -60], fov: 42 }));
};
/** A capital over its own side's cruiser. */
const family = (n) => async (p, save) => {
  const cruiser = heavy(n) ? 'bombard' : 'vigil';
  await empty(p, { bearing: 0.95 });
  await place(p, n);
  await p.evaluate(([c]) => { ships.put(c, [330, -190, -330], [0, 0, 0]); ships.dial(c, { uFire: 1.8 }); }, [cruiser]);
  await you(p, [520, -110, -560], [500, -120, -900]);
  save(`${n}-family`, await snap(p, { eye: [780, 60, -900], look: [60, -50, -110], fov: 42 }));
};
/** Where each is hit (its own frame, `[x, y, z, r]`), and what burns there. */
const WOUNDS = {
  harp: { wounds: [[70, 10, -120, 46], [120, 100, -150, 34], [60, -10, 60, 40], [20, 40, -250, 30], [150, 130, 120, 30]], tongues: [[78, 26, -118, 60], [60, 36, 60, 46], [20, 60, -250, 40], [124, 110, -150, 34]], trails: [[80, 30, -110, 620], [62, 36, 66, 520]] },
  lyre: { wounds: [[140, 20, -190, 46], [130, 80, -340, 34], [100, -10, 20, 40], [0, 90, 120, 28], [100, 30, 240, 34]], tongues: [[140, 48, -190, 60], [124, 100, -340, 40], [100, 40, 20, 46], [0, 130, 130, 30]], trails: [[140, 52, -180, 620], [4, 130, 140, 460]] },
  anvil: { wounds: [[150, 60, -160, 50], [90, 100, -280, 34], [130, 20, 160, 44], [100, -90, -60, 40], [40, 170, 290, 30]], tongues: [[150, 90, -160, 64], [90, 116, -280, 40], [134, 60, 160, 50], [40, 210, 290, 36]], trails: [[140, 100, -150, 620], [130, 70, 170, 520]] },
  ram: { wounds: [[140, 0, -170, 48], [80, 70, -340, 44], [130, 20, 160, 44], [60, -120, -40, 40], [40, 170, 250, 30]], tongues: [[140, 30, -170, 60], [80, 110, -340, 46], [130, 60, 160, 50], [40, 210, 250, 36]], trails: [[130, 50, -160, 620], [120, 70, 170, 520]] },
};
const hurt = (n) => async (p, save) => {
  await empty(p, { bearing: 0.95 });
  const w = WOUNDS[n];
  if (w) await p.evaluate(({ n, w }) => { const c = ships; c.put(n); c.hurt(n, w.wounds); c.dial(n, { uWindow: 0.3, uFire: 0.8, uLamp: 0.5 }); c.flame(n, 0.2); }, { n, w });
  else await p.evaluate((n) => { // the game's own, its parts broken down one side as a raid breaks them
    ships.capital(n, [0, 0, 0], 0);
    const cap = starwake.sim.capitals.at(-1);
    window.broken = (cap.parts ?? []).filter((q) => q.alive).filter((_, i) => i % 2 === 0).map((q) => { starwake.sim.damageShip?.(q, 1e6); return q.kind; });
  }, n);
  await you(p, [420, 120, -560], [60, 30, -120], 16);
  save(`${n}-hurt`, await p.evaluate(({ n, w }) => {
    const c = ships;
    if (w) { c.burn([{ key: n, wind: [0.15, 0.35, 1], k: 3, tongues: w.tongues, trails: w.trails }]); c.boom([w.wounds[2][0] + 20, w.wounds[2][1] + 30, w.wounds[2][2]], 1.4); c.you([420, 120, -560], [60, 30, -120], 12); }
    return c.snap({ eye: [600, 210, -650], look: [10, 10, -60], fov: 42 });
  }, { n, w }));
};
export const SCENES = {
  ...Object.fromEntries(Object.keys(VIEWS).flatMap((v) => ALL.map((n) => [`${n}-${v}`, look(n, v)]))),
  ...Object.fromEntries(ALL.map((n) => [`${n}-hurt`, hurt(n)])),
  ...Object.fromEntries([...OURS, ...THEIRS].map((n) => [`${n}-family`, family(n)])),
  'hiveark-quarter': look('hiveark', 'quarter'), 'hiveark-close': look('hiveark', 'close'),
  'together-today': together('together-today', 'meridian', 'bastion'), 'together-harp': together('together-harp', 'harp', 'ram'), 'together-lyre': together('together-lyre', 'lyre', 'anvil'), 'together-both': together('together-both', 'lyre', 'ram'),
};
