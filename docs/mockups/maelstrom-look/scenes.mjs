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
  'm-shut': ['maelstrom', shut, 1.0, { eye: [255, 112, -350], look: [0, -4, -4], fov: 23.5 }],
  'm-open': ['maelstrom', { ...open, beams: THREE_BEAMS }, 1.0, { eye: [300, 135, -420], look: [0, -4, -6], fov: 25 }],
  'm-side': ['maelstrom', { ...shut, balls: [] }, 1.2, { eye: [700, 0, -5], look: [0, 0, -5], fov: 15.8 }],
  'm-behind': ['maelstrom', { ...shut, balls: [] }, -2.1, { eye: [-200, 235, 355], look: [0, -8, -6], fov: 21 }],
  'm-head': ['maelstrom', { ...open, beams: NINE }, 0.55, { eye: [18, 52, -560], look: [0, 0, 0], fov: 34, w: 900, h: 1000 }],
  'm-front': ['maelstrom', shut, 0.55, { eye: [14, 36, -470], look: [0, 0, -40], fov: 22, w: 900, h: 900 }],
  'm-loose': ['maelstrom', loose, 1.1, { eye: [190, -5, -420], look: [0, -18, -10], fov: 25 }],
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
const DEG = Math.PI / 180, SHOTGAP = 0.55;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A shell's bright length on its way from `muzzle` to `to`, `age` seconds gone (units; 70 a second), or nothing. */
function shell(muzzle, to, age) {
  const d = to.map((v, i) => v - muzzle[i]), far = Math.hypot(...d), gone = age * 70;
  if (age < 0 || gone > far) return null;
  const [from, to_] = [Math.max(0, gone - 2.6), gone].map((g) => muzzle.map((v, i) => v + (d[i] / far) * g));
  return [from, to_, age < 0.07 ? muzzle : null];
}

/** One gun house close by, level, raised and straight up: the starboard flank's, the camera upright to it. */
const closeup = (el) => async (p, save) => {
  await empty(p, 0.6);
  const camera = await p.evaluate((el) => {
    const turrets = Array.from({ length: 6 }, () => ({ az: 0.25, el }));
    bosslooks.put('maelstrom', { turrets, balls: [], time: 1 });
    bosslooks.you([0, 900, 900], [0, 900, 1900], 3);
    const { p: at, frame: [R, U, F] } = bosslooks.sight().turrets[2], k = 9;
    const world = (x, y, z) => [0, 1, 2].map((i) => (at[i] + R[i] * x + U[i] * y + F[i] * z) * k);
    return { eye: world(-8.2, 6.4, -7.6), look: world(0, 2.15, -0.6), up: U, fov: 30, w: 900, h: 760 };
  }, el);
  save(`t-${Math.round(el / DEG)}`, await p.evaluate((v) => bosslooks.snap(v), camera));
};

/** Off its starboard flank and high: every gun house that can bear raised to it, firing. */
const broadside = async (p, save) => {
  await empty(p, -2.1);
  await p.evaluate(() => { bosslooks.put('maelstrom', { time: 1 }); bosslooks.you([0, 900, 900], [0, 900, 1900], 3); });
  const target = [60, 14, 4];
  const lays = await p.evaluate((target) => [0, 1, 2, 3, 4, 5].map((i) => bosslooks.lay(i, target)), target);
  const shots = lays.flatMap((l) => (l.bears ? l.muzzles.flatMap((m) => [0.04, 0.17].map((age) => shell(m, target, age))) : [])).filter(Boolean);
  console.log('broadside: bearing', lays.map((l) => (l.bears ? Math.round(l.el / DEG) : '-')).join(' '));
  await p.evaluate((state) => bosslooks.put('maelstrom', state), { turrets: lays.map((l) => (l.bears ? l : { az: l.az, el: 0 })), shots, balls: [], time: 1 });
  save('t-broadside', await p.evaluate(() => bosslooks.snap({ eye: [70, 175, 330], look: [52, 8, 20], fov: 31, w: 1200, h: 900 })));
};

/** Where orb `i` circles at `t` (the ship's units: x, y, z, radius), as stage.js has it at rest. */
const orbit = (i, t) => { const a = (i / 6) * Math.PI * 2 + t * 0.55; return [Math.sin(a) * 10.2, Math.cos(a) * 10.2, -6.4 + 3.4 * Math.sin(a * 2 + i), 0.72]; };
/** Where it is in the film: two peel off toward you, then all are drawn into the ball through the gaps between the arms. */
function orbAt(i, t) {
  let at = orbit(i, Math.min(t, 8));
  const peel = { 1: 3.2, 4: 4.6 }[i];
  if (peel) at = mix(at, [24 - i * 3, 16 - i * 2.5, -38, 0.95], ease((t - peel) / 3.2));
  if (t <= 8) return at;
  const gap = Math.PI / 3, was = Math.atan2(at[0], at[1]), to = Math.round((was - gap) / (2 * gap)) * 2 * gap + gap;
  const a = was + (to - was) * ease((t - 8) / 0.6), r = Math.hypot(at[0], at[1]) * (1 - ease((t - 8.4) / 1.0));
  const [, , z, size] = mix(at, [0, 0, -6.6, 0.3], ease((t - 8.3) / 1.1));
  // Gone as it meets the ball's skin.
  return Math.hypot(r, z + 6.6) < 3.1 ? null : [Math.sin(a) * r, Math.cos(a) * r, z, size];
}
/** The ship that flies along the starboard flank, over the top and down the other side. */
const flyer = (t) => { const u = t / 8, a = -0.25 + 3.3 * ease(u * 0.9 + 0.05); return [Math.cos(a) * 19, Math.sin(a) * 17, -13 + 30 * u]; };

/** Fourteen seconds from about your place: the turrets follow a ship round it; orbs circle and come; drawn back; arms open; beams. */
const guard = async (p, save, out) => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-')), FPS = 20, SECS = 14;
  await empty(p, 1.0);
  await p.evaluate(() => { bosslooks.put('maelstrom', { time: 0 }); bosslooks.you([0, 900, 900], [0, 900, 1900], 3); });
  const floors = await p.evaluate(() => bosslooks.sight().floors);
  const guns = Array.from({ length: 6 }, () => ({ az: 0, el: 0.1, kick: 0 })), salvos = [];
  for (let f = 0; f < SECS * FPS; f++) {
    const t = f / FPS, target = flyer(Math.min(t, 8.4)), tracking = t < 8.4;
    const lays = await p.evaluate((target) => [0, 1, 2, 3, 4, 5].map((i) => bosslooks.lay(i, target)), target);
    guns.forEach((g, i) => {
      const l = lays[i], want = tracking && l.bears ? l : { az: tracking ? l.az : 0, el: 0 };
      const turn = Math.atan2(Math.sin(want.az - g.az), Math.cos(want.az - g.az));
      g.az += Math.max(-2.6 / FPS, Math.min(2.6 / FPS, turn));
      g.el += Math.max(-1.9 / FPS, Math.min(1.9 / FPS, want.el - g.el));
      g.kick = Math.max(0, g.kick - 6 / FPS);
      const laid = l.bears && Math.abs(turn) < 0.12 && Math.abs(want.el - g.el) < 0.12;
      if (t > 0.6 && t < 7.8 && laid && f % Math.round(SHOTGAP * FPS) === i * 2) { g.kick = 1; salvos.push(...l.muzzles.map((m) => ({ m, to: flyer(t + 0.3), t }))); }
    });
    const o = ease((t - 9.5) / 1.1) * OPEN;
    const count = t < 10.3 ? 0 : t < 11.8 ? 3 : t < 12.9 ? 6 : 9;
    const state = {
      open: [o, o, o], time: t, power: t < 10.9 ? 0.14 : 1, turrets: guns,
      beams: NINE.filter((_, i) => i % 3 === 0 || (count >= 6 && i % 3 === 1) || count === 9).slice(0, count),
      balls: Array.from({ length: 6 }, (_, i) => orbAt(i, t)),
      wakes: [1, 2, 3, 4, 5].map((n) => Array.from({ length: 6 }, (_, i) => orbAt(i, t - n * 0.09))),
      shots: salvos.map((s) => shell(s.m, s.to, t - s.t)).filter(Boolean),
      flyer: tracking ? { at: target, to: flyer(t + 0.1) } : null,
    };
    const url = await p.evaluate((state) => { bosslooks.put('maelstrom', state); return bosslooks.snap({ eye: [330, 165, -470], look: [0, 8, -18], fov: 30, w: 960, h: 720 }); }, state);
    writeFileSync(join(dir, `${String(f).padStart(4, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    if ([50, 100, 150, 176, 215, 270].includes(f)) save(`g-${f}`, url);
  }
  encode(dir, FPS, join(out, 'turrets-and-orbs.mp4'));
};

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
  encode(dir, FPS, join(out, 'moving.mp4'));
};
function encode(dir, fps, file) {
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', file]);
  rmSync(dir, { recursive: true, force: true });
  if (made.status) throw new Error(made.stderr.toString());
}

export const SCENES = { ...Object.fromEntries(Object.keys(SHOTS).map((n) => [n, view(n)])), sizes, kin, outlines, film, 't-level': closeup(0), 't-raised': closeup(45 * DEG), 't-up': closeup(88 * DEG), 't-broadside': broadside, guard };
