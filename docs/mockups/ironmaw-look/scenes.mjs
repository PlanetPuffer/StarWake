// What each picture is of. Places are the stage's own: the ship at its middle, forward -z.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SKY = 5290;
/** An empty sector, the star `bearing` round from the bow. */
const empty = (p, bearing) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  ironmaws.clear();
  ironmaws.stand({ bearing });
}, { seed: SKY, bearing });

const VIEWS = {
  shut: { open: 0, bearing: 1.0, eye: [235, 105, -330], look: [0, -8, -12], fov: 29 },
  open: { open: 1, bearing: 1.0, eye: [235, 105, -330], look: [0, -8, -12], fov: 29 },
  side: { open: 0, bearing: 1.2, eye: [640, 0, -10], look: [0, 0, -10], fov: 22 },
  behind: { open: 1, bearing: -2.1, eye: [-200, 210, 330], look: [0, -14, -8], fov: 30 },
};
/** A version from one of the views, your ship well off to one side for its size. */
const view = (name, key) => async (p, save) => {
  const v = VIEWS[key];
  await empty(p, v.bearing);
  await p.evaluate(({ name, v }) => { ironmaws.put(name, [0, 0, 0], 0, v.open); ironmaws.you([95, -55, -60], [95, -55, -400], 4); }, { name, v });
  save(`${name}-${key}`, await p.evaluate((v) => ironmaws.snap(v), v));
};

/** From your seat, dead ahead of it: each version open, and today's. */
const SEAT = { eye: [0, 30, -430], look: [0, -4, 0], fov: 34, w: 800, h: 800 };
const head = (name) => async (p, save) => {
  await empty(p, 0.55);
  await p.evaluate((name) => {
    const w = ironmaws;
    if (name === 'today') w.today('ironmaw', [0, 0, 0]); else w.put(name, [0, 0, 0], 0, 1);
    w.you([0, 13, -365], [0, 0, 0], name === 'today' ? 90 : 4);
  }, name);
  save(`head-${name}`, await p.evaluate((v) => ironmaws.snap(v), SEAT));
};

/** The three, shut, over one another beside the Dreadnought as the game flies it: one distance, one scale. */
const sizes = async (p, save) => {
  await empty(p, 1.2);
  await p.evaluate(() => {
    const w = ironmaws;
    w.today('dreadnought', [0, 250, 0]);
    w.put('v1', [0, 60, 0]); w.put('v2', [0, -90, 0]); w.put('v3', [0, -250, 0]);
    w.you([0, 340, -200], [0, 340, -900], 90);
  });
  save('sizes', await p.evaluate(() => ironmaws.snap({ eye: [2600, 0, 0], look: [0, 0, 0], fov: 15.2, w: 1100, h: 1520 })));
};

/** The three bows opening, one after another side by side from the front quarter. */
const film = async (p, save, out) => {
  const dir = mkdtempSync(join(tmpdir(), 'ironmaw-')), FPS = 24, STEPS = 24;
  const ease = (t) => t * t * (3 - 2 * t);
  // Shut, open, held, slammed.
  const openAt = (t) => (t < 1 ? 0 : t < 3 ? ease((t - 1) / 2) : t < 4.1 ? 1 : t < 4.4 ? 1 - (t - 4.1) / 0.3 : 0);
  const seen = new Map();
  let n = 0;
  for (const [name, label] of [['v1', 1], ['v2', 2], ['v3', 3]]) {
    await empty(p, 1.0);
    await p.evaluate(() => ironmaws.you([95, -55, -60], [95, -55, -400], 4));
    for (let f = 0; f < 4.7 * FPS; f++, n++) {
      const open = Math.round(openAt(f / FPS) * STEPS) / STEPS, key = `${label}:${open}`;
      if (!seen.has(key)) {
        await p.evaluate(({ name, open }) => ironmaws.put(name, [0, 0, 0], 0, open, 'film'), { name, open });
        seen.set(key, await p.evaluate(() => ironmaws.snap({ eye: [235, 105, -330], look: [0, -8, -12], fov: 29, w: 960, h: 640 })));
      }
      const url = seen.get(key);
      writeFileSync(join(dir, `${String(n).padStart(4, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    }
  }
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', join(out, 'bows.mp4')]);
  rmSync(dir, { recursive: true, force: true });
  if (made.status) throw new Error(made.stderr.toString());
};

/** Your ship in the foreground, the Ironmaw before you: a blade thrown and caught, then the molten spit. */
const SEAT_FILM = { eye: [322, 100, -300], look: [42, -10, -82], fov: 35, w: 1280, h: 800 };
const fight = async (p, save, out) => {
  await empty(p, 1.0);
  await p.evaluate((v) => {
    const eye = v.eye, d = v.look.map((c, i) => c - eye[i]), long = Math.hypot(...d), me = eye.map((c, i) => c + (d[i] / long) * 26);
    me[1] -= 7;
    ironmaws.you(me, v.look, 4);
    ironmaws.ready();
  }, SEAT_FILM);
  const dir = mkdtempSync(join(tmpdir(), 'ironmaw-')), FPS = 24, stills = [2.2, 3.5, 5.2, 7.9, 10.2, 11.9, 13.0, 13.6];
  for (let f = 0; f < 16 * FPS; f++) {
    const url = await p.evaluate(({ t, v }) => { ironmaws.attack(t); return ironmaws.snap(v); }, { t: f / FPS, v: SEAT_FILM });
    const jpeg = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    writeFileSync(join(dir, `${String(f).padStart(4, '0')}.jpg`), jpeg);
    const s = stills.findIndex((t) => Math.round(t * FPS) === f);
    if (s >= 0) writeFileSync(join(out, `still-${s}.jpg`), jpeg);
  }
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', join(out, 'throw-and-spit.mp4')]);
  rmSync(dir, { recursive: true, force: true });
  if (made.status) throw new Error(made.stderr.toString());
};

/** The throw, step by step, close: in its dock, the arm swung out and spinning, the arm empty, the blade home. */
const ARM = { eye: [300, 120, -200], look: [62, -2, 20], fov: 22, w: 900, h: 640 };
const arm = async (p, save, out) => {
  await empty(p, 1.0);
  await p.evaluate(() => { ironmaws.you([95, -900, -60], [95, -900, -400], 4); ironmaws.ready(); });
  for (const [i, t] of [1.0, 3.14, 4.6, 8.1].entries()) {
    const url = await p.evaluate(({ t, v }) => { ironmaws.attack(t); return ironmaws.snap(v); }, { t, v: ARM });
    writeFileSync(join(out, `arm-${i}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
};

export const SCENES = {};
for (const name of ['v1', 'v2', 'v3']) for (const key of Object.keys(VIEWS)) SCENES[`${name}-${key}`] = view(name, key);
for (const name of ['v1', 'v2', 'v3', 'today']) SCENES[`head-${name}`] = head(name);
SCENES.sizes = sizes;
SCENES.film = film;
SCENES.fight = fight;
SCENES.arm = arm;
