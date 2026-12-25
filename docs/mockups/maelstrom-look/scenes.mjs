// What each picture is of. Places are the stage's own: the ship at its middle, forward -z.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SKY = 5290, OPEN = 0.62, LOOSE = 1.15;
/** An empty sector, the star `bearing` round from the bow. */
const empty = (p, bearing) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  bosslooks.clear();
  bosslooks.stand({ bearing });
}, { seed: SKY, bearing });

const shut = { open: [0, 0, 0], time: 1.3 }, open = { open: [OPEN, OPEN, OPEN], time: 2.1 };
const loose = { open: [0.03, LOOSE, 0.03], dead: [false, true, false], time: 1.7 };
const THREE_BEAMS = [[0.25, 1, -0.15], [-0.7, -0.85, 0.1], [0.05, 0.12, -1]];
/** Nine, mostly across the pilot's view, none straight at them: round the clock, each leaning a little. */
const NINE = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.33; return [Math.sin(a), Math.cos(a), [0.22, 0.34, 0.28][i % 3]]; });
const belly = { doors: 0, swell: 1, time: 1.4 };

const SHOTS = {
  'm-shut': ['maelstrom', shut, 1.0, { eye: [255, 112, -350], look: [0, -4, -4], fov: 20.5 }],
  'm-open': ['maelstrom', { ...open, beams: THREE_BEAMS }, 1.0, { eye: [300, 135, -420], look: [0, -4, -6], fov: 25 }],
  'm-side': ['maelstrom', shut, 1.2, { eye: [700, 0, -5], look: [0, 0, -5], fov: 15.8 }],
  'm-behind': ['maelstrom', shut, -2.1, { eye: [-200, 235, 355], look: [0, -8, -6], fov: 21 }],
  'm-head': ['maelstrom', { ...open, beams: NINE }, 0.55, { eye: [18, 52, -560], look: [0, 0, 0], fov: 34, w: 900, h: 1000 }],
  'm-front': ['maelstrom', shut, 0.55, { eye: [14, 36, -470], look: [0, 0, -40], fov: 22, w: 900, h: 900 }],
  'm-loose': ['maelstrom', loose, 1.1, { eye: [190, -5, -420], look: [0, -22, -10], fov: 23 }],
  'o-front': ['ovarch', belly, 1.0, { eye: [150, 52, -205], look: [0, -5, -4], fov: 20 }],
  'o-side': ['ovarch', belly, 1.2, { eye: [420, 0, -3], look: [0, -2, -3], fov: 14 }],
  'o-behind': ['ovarch', belly, -2.1, { eye: [-125, 110, 185], look: [0, -4, 2], fov: 20 }],
  'o-below': ['ovarch', { ...belly, doors: 1, out: 0.55 }, 1.3, { eye: [130, -170, -90], look: [0, -16, 0], fov: 25 }],
  'o-swell': ['ovarch', { doors: 1, acid: 1, time: 2 }, 1.0, { eye: [190, -18, -175], look: [0, -12, 0], fov: 21 }],
  'o-gone': ['ovarch', { ...belly, gone: [true] }, 0.9, { eye: [72, 92, -112], look: [0, 12, -6], fov: 27 }],
};
const view = (name) => async (p, save) => {
  const [ship, state, bearing, camera] = SHOTS[name];
  await empty(p, bearing);
  const triangles = await p.evaluate(({ ship, state, camera }) => {
    // Your own ship well off behind the camera, out of the picture.
    const n = bosslooks.put(ship, state);
    bosslooks.you([0, 900, 900], [0, 900, 1900], 3);
    bosslooks.put(ship, state);
    return n;
  }, { ship, state, camera });
  console.log(name, 'triangles', triangles);
  save(name, await p.evaluate((v) => bosslooks.snap(v), camera));
};

/** Both beside the Dreadnought as the game flies it, one over another: one distance, one scale. */
const sizes = async (p, save) => {
  await empty(p, 1.2);
  await p.evaluate(() => {
    bosslooks.today('dreadnought', [0, 150, 0]);
    bosslooks.you([0, 900, 900], [0, 900, 1900], 40);
    bosslooks.put('maelstrom', { open: [0, 0, 0], time: 1 }, [0, -40, 0]);
    bosslooks.put('ovarch', { swell: 1 }, [0, -170, 0]);
  });
  save('sizes', await p.evaluate(() => bosslooks.snap({ eye: [2200, 0, 0], look: [0, -10, 0], fov: 14.6, w: 1200, h: 1300 })));
};

/** The Ovarch off the Hive-ark's flank, at one scale. */
const kin = async (p, save) => {
  await empty(p, 1.2);
  await p.evaluate(() => {
    bosslooks.hiveark([0, 90, 0]);
    bosslooks.you([0, 1400, 1400], [0, 1400, 2400], 240);
    bosslooks.put('ovarch', { swell: 1 }, [110, -240, -90]);
  });
  save('o-kin', await p.evaluate(() => bosslooks.snap({ eye: [1900, 160, -700], look: [0, -40, 30], fov: 26, w: 1200, h: 860 })));
};

/** Black outlines: the two drawings from the side, ahead, above and the front quarter. */
const outlines = async (p, save) => {
  await empty(p, 1.0);
  for (const [ship, state, span] of [['maelstrom', shut, 260], ['maelstrom', open, 260], ['ovarch', belly, 170]]) {
    for (const [v, dir] of Object.entries({ side: [1, 0, 0], front: [0, 0.0001, -1], top: [0.0001, 1, 0], quarter: [0.75, 0.32, -0.72] })) {
      save(`shape-${ship}-${state === open ? 'open-' : ''}${v}`, await p.evaluate(({ ship, state, dir, span }) => bosslooks.shape(ship, state, dir, span, 440, 300), { ship, state, dir, span }));
    }
  }
};

const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** The Maelstrom's eight seconds: shut; its arms open; three beams, six, nine; a clamp breaks and its arm hangs. */
function mael(t) {
  const o = ease((t - 0.8) / 1.3) * OPEN * (1 - ease((t - 5.4) / 0.6)), broke = t > 5.9;
  const count = t < 1.7 || t > 5.3 ? 0 : t < 3.3 ? 3 : t < 4.6 ? 6 : 9;
  const power = t < 2.3 ? 0.14 : 1; // thin warnings first
  return {
    open: [o, broke ? o + ease((t - 5.9) / 0.9) * LOOSE : o, o], dead: [false, broke, false], time: t, power,
    beams: NINE.filter((_, i) => i % (9 / (count || 9)) === 0 || (count === 6 && i % 3 === 1)).slice(0, count),
  };
}
/** The Ovarch's seven: the bays breathing; the doors part and a shoal goes; the belly swells green and bursts. */
function ovar(t) {
  return {
    swell: 1, time: t * 1.6,
    doors: ease((t - 1.4) / 0.9),
    out: Math.max(0, (t - 2.1) / 2.4),
    acid: ease((t - 4.2) / 1.5) * (1 - ease((t - 6.1) / 0.5)),
    burst: (t - 5.8) / 1.0,
  };
}
const film = async (p, save, out) => {
  const dir = mkdtempSync(join(tmpdir(), 'bosses-')), FPS = 20;
  let n = 0;
  for (const [ship, at, secs, bearing, camera] of [
    ['maelstrom', mael, 8, 1.0, { eye: [320, 140, -470], look: [0, -8, -6], fov: 26 }],
    ['ovarch', ovar, 7, 1.0, { eye: [205, 10, -225], look: [0, -18, 0], fov: 26 }],
  ]) {
    await empty(p, bearing);
    await p.evaluate(() => bosslooks.you([0, 900, 900], [0, 900, 1900], 3));
    for (let f = 0; f < secs * FPS; f++, n++) {
      const url = await p.evaluate(({ ship, state, camera }) => { bosslooks.put(ship, state); return bosslooks.snap({ ...camera, w: 960, h: 640 }); }, { ship, state: at(f / FPS), camera });
      writeFileSync(join(dir, `${String(n).padStart(4, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    }
  }
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', join(out, 'moving.mp4')]);
  rmSync(dir, { recursive: true, force: true });
  if (made.status) throw new Error(made.stderr.toString());
};

export const SCENES = { ...Object.fromEntries(Object.keys(SHOTS).map((n) => [n, view(n)])), sizes, kin, outlines, film };
