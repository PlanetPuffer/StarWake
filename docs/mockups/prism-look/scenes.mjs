// What each of the Prism's pictures is of. Places are the stage's own: the ships at its middle, forward -z.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SKY = 5290, ALL = ['lancer', 'guard', 'splinter'];
/** An empty sector, the star `bearing` round from the bow, you far out of the picture, the three stood ready. */
const empty = (p, bearing) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  ironmaws.clear();
  ironmaws.stand({ bearing });
  ironmaws.you([95, -900, -60], [95, -900, -400], 4);
  prisms.cast();
}, { seed: SKY, bearing });
const jpeg = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const snap = (p, v) => p.evaluate((v) => ironmaws.snap(v), v);

/** A still of `names` (turned about `middle`, units aft of the drawing's middle). */
const still = (name, { names = ALL, bearing = 1.0, eye, look, fov, w = 1200, h = 800, yaw = 0, middle = 0 }) => async (p, save) => {
  await empty(p, bearing);
  await p.evaluate(({ names, yaw, middle }) => prisms.only(names, yaw, middle), { names, yaw, middle });
  save(name, await snap(p, { eye, look, fov, w, h }));
};
const FRONT = { eye: [250, 170, -360], look: [0, -5, -30], fov: 32 };
const VIEWS = {
  locked: FRONT,
  side: { bearing: 1.2, eye: [640, 0, -30], look: [0, 0, -30], fov: 24 },
  behind: { bearing: -2.1, eye: [-200, 210, 330], look: [0, -10, -20], fov: 31 },
  top: { bearing: 1.2, eye: [1, 640, -30], look: [0, 0, -30], fov: 33 },
  ahead: { bearing: 0.55, eye: [0, 40, -520], look: [0, 0, 0], fov: 23 },
};
const alone = (name, middle) => ({
  [`${name}-front`]: still(`${name}-front`, { names: [name], middle, eye: [220, 160, -300], look: [0, 0, 0], fov: 29 }),
  [`${name}-ahead`]: still(`${name}-ahead`, { names: [name], middle, bearing: 0.55, eye: [0, 50, -470], look: [0, 0, 0], fov: 23 }),
  [`${name}-back`]: still(`${name}-back`, { names: [name], middle, bearing: -2.1, eye: [-200, 170, 300], look: [0, 0, 0], fov: 29 }),
});

const opening = async (p, save) => {
  await empty(p, 1.0);
  await p.evaluate(() => prisms.play(4.15));
  save('opening', await snap(p, { eye: [330, 230, -400], look: [0, 0, -30], fov: 42, w: 1200, h: 800 }));
};
const sizes = async (p, save) => {
  await empty(p, 1.2);
  await p.evaluate(() => {
    ironmaws.today('dreadnought', [0, 110, 0]);
    ironmaws.you([95, -900, -60], [95, -900, -400], 90);
    prisms.only(['lancer', 'guard', 'splinter']);
    prisms.drop(-120);
  });
  save('sizes', await snap(p, { eye: [2600, 0, 0], look: [0, 0, 0], fov: 9.5, w: 1200, h: 900 }));
};

/** From behind and beside where you fly. */
const SEAT = { eye: [290, 240, -620], look: [0, -15, -80], fov: 33, w: 1280, h: 800 };
const fight = async (p, save, out) => {
  await empty(p, 1.0);
  await p.evaluate(() => ironmaws.you([0, -40, -430], [0, 0, 0], 4));
  const dir = mkdtempSync(join(tmpdir(), 'prism-')), FPS = 24, stills = [1.2, 2.1, 4.2, 5.9, 7.0, 9.9, 10.7, 11.25];
  for (let f = 0; f < 13.8 * FPS; f++) {
    const url = await p.evaluate(({ t, v }) => { prisms.play(t); return ironmaws.snap(v); }, { t: f / FPS, v: SEAT });
    writeFileSync(join(dir, `${String(f).padStart(4, '0')}.jpg`), jpeg(url));
    const s = stills.findIndex((t) => Math.round(t * FPS) === f);
    if (s >= 0) writeFileSync(join(out, `still-${s}.jpg`), jpeg(url));
  }
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', join(out, 'apart-and-mirrors.mp4')]);
  rmSync(dir, { recursive: true, force: true });
  if (made.status) throw new Error(made.stderr.toString());
};

export const SCENES = {
  ...Object.fromEntries(Object.entries(VIEWS).map(([key, v]) => [key, still(key, v)])),
  ...alone('lancer', -3), ...alone('guard', -3), ...alone('splinter', 6),
  opening, sizes, fight,
};
