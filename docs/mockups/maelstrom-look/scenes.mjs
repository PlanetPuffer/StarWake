// What each picture is of. Places are the stage's own: the ship at its middle, forward -z.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ORBS, OPEN, LOOSE, orbit } from './design.js';

const SKY = 5290;
/** The ship's drawing units to the world's, and the ball's middle in them. */
const WORLD = 9, BALL = [0, 0, -6.6];
const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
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
/** Orbs coming back out of the ball as the arms close: `u` 0 (in the ball) to 1 (on their round). */
const outward = (u, t) => Array.from({ length: ORBS }, (_, i) => passage(i, u, t));
const returning = { open: [OPEN * 0.45, OPEN * 0.45, OPEN * 0.45], time: 2.4, balls: outward(0.62, 2.4), wakes: [1, 2, 3, 4, 5].map((n) => outward(0.62 - n * 0.045, 2.4)) };
const sub3 = (a, b) => a.map((v, i) => v - b[i]), add3 = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = (v) => v.map((c) => c / Math.hypot(...v));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const RAD = Math.PI / 180;
/**
 * A volley as the design lays it (four bosses §4): round your lead point `you` (world units, the ship's frame), in the
 * plane square to the line from the ball; 0 degrees opposite the door. `n` beams: up to six aimed (one on you, the rest
 * 45 round, outside the door), the others wild, 70 to 220 off and never near the door, all within 60 degrees of the bow.
 */
export function volley(you, n, door, seed) {
  let s = seed;
  const rnd = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  const centre = BALL.map((v) => v * WORLD), v = unit(sub3(you, centre)), e1 = unit(cross(v, [0, 1, 0])), e2 = cross(e1, v);
  const at = (deg, r) => add3(add3(you, e1, Math.cos((deg + door) * RAD) * r), e2, Math.sin((deg + door) * RAD) * r);
  const aimed = Math.min(6, n), ring = aimed === 3 ? [62, -62] : [0, 62, -62, 125, -125].slice(0, aimed - 1);
  const points = [you, ...ring.map((a) => at(a, 45))];
  while (points.length < n) {
    const a = -180 + 360 * rnd(), p = at(a, 70 + 150 * rnd());
    if (Math.abs(a) > 105) continue; // within 75 of the door's middle
    if (-unit(sub3(p, centre))[2] < Math.cos(60 * RAD)) continue;
    points.push(p);
  }
  return points.map((p) => unit(sub3(p, centre)));
}
/** The camera in the pictures from your seat and in the three-quarter ones, and the point the volley is laid round, ahead of it. */
export const SEAT = [70, 130, -1000], LEAD = [16, 14, -330], QUARTER = [330, 165, -470], PAST = [175, 45, -290];
/** A volley with no beam passing close by the camera at `eye`, where it would fill the picture: the first seed that has none. */
export function seen(you, n, door, eye) {
  const from = BALL.map((v) => v * WORLD), to = sub3(eye, from);
  const by = (d) => { const t = Math.max(0, to.reduce((s, v, i) => s + v * d[i], 0)); return Math.hypot(...to.map((v, i) => v - d[i] * t)); };
  for (let seed = 3; ; seed++) { const ways = volley(you, n, door + (seed - 3) * 17, seed); if (ways.every((d) => by(d) > (n > 6 ? 62 : 90)) || seed > 4000) return ways; }
}
/** Fifteen beams from your seat, over a dark sky and over a bright one: the ship and the gaps must still read. */
const fifteen = async (p, save) => {
  await empty(p, 0.55);
  await p.evaluate(() => { bosslooks.put('maelstrom', { time: 1 }); bosslooks.you([0, 900, 900], [0, 900, 1900], 3); });
  for (const [name, bright] of [['m-fifteen', false], ['m-fifteen-bright', true]]) {
    await p.evaluate(({ state, bright }) => { bosslooks.sky(bright); bosslooks.put('maelstrom', state); }, { state: { ...open, beams: seen(LEAD, 15, 40, SEAT) }, bright });
    save(name, await p.evaluate((v) => bosslooks.snap(v), { eye: SEAT, look: [0, 0, -40], fov: 20, w: 900, h: 1000 }));
  }
  await p.evaluate(() => bosslooks.sky(false));
};

const belly = { doors: 0, swell: 1, time: 1.4 };

const SHOTS = {
  'm-shut': ['maelstrom', shut, 1.0, { eye: [255, 112, -350], look: [0, -4, -4], fov: 23.5 }],
  'm-open': ['maelstrom', { ...open, beams: seen(PAST, 3, 250, QUARTER) }, 1.0, { eye: QUARTER, look: [0, -4, -40], fov: 30 }],
  'm-side': ['maelstrom', { ...shut, balls: [] }, 1.2, { eye: [700, 0, -5], look: [0, 0, -5], fov: 15.8 }],
  'm-behind': ['maelstrom', { ...shut, balls: [] }, -2.1, { eye: [-200, 235, 355], look: [0, -8, -6], fov: 21 }],
  'm-lines': ['maelstrom', { ...open, beams: seen(LEAD, 13, 40, SEAT), thin: true }, 0.55, { eye: SEAT, look: [0, 0, -40], fov: 20, w: 900, h: 1000 }],
  'm-three': ['maelstrom', { ...open, beams: seen(LEAD, 3, 30, SEAT) }, 0.55, { eye: SEAT, look: [0, 0, -40], fov: 20, w: 900, h: 1000 }],
  'm-six': ['maelstrom', { ...open, beams: seen(LEAD, 6, 200, SEAT) }, 0.55, { eye: SEAT, look: [0, 0, -40], fov: 20, w: 900, h: 1000 }],
  'm-thirteen': ['maelstrom', { ...open, beams: seen(LEAD, 13, 40, SEAT) }, 0.55, { eye: SEAT, look: [0, 0, -40], fov: 20, w: 900, h: 1000 }],
  'm-back': ['maelstrom', returning, 1.0, { eye: [255, 112, -350], look: [0, -4, -20], fov: 25 }],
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

const DEG = Math.PI / 180, SHOTGAP = 0.55;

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
    return { eye: world(-5.6, 9.4, -7.4), look: world(0, 1.9, -0.5), up: U, fov: 30, w: 900, h: 760 };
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

/** Orb `i` on its way between the ball and its round, `u` 0 to 1: straight out through a gap between the arms, then round to its place. */
function passage(i, u, t) {
  const [x, y, z, size] = orbit(i, t), gap = Math.PI / 3, to = Math.atan2(x, y), by = Math.round((to - gap) / (2 * gap)) * 2 * gap + gap;
  const r = Math.hypot(x, y) * ease(u / 0.65), a = by + Math.atan2(Math.sin(to - by), Math.cos(to - by)) * ease((u - 0.55) / 0.45);
  const at = [Math.sin(a) * r, Math.cos(a) * r, BALL[2] + (z - BALL[2]) * ease(u / 0.8), size * (0.5 + 0.5 * ease(u / 0.3))];
  return Math.hypot(r, at[2] - BALL[2]) < 3.1 ? null : at; // still inside the ball
}
/**
 * The film's two breaths, one volley an opening: the orbs drawn in (`draw`), the arms swung open (`open`), the dotted
 * lines for 1.4 s (`lines`), the beams for 0.8 s (`beams` to `done`), then the arms close and the nine orbs come out.
 */
const BREATHS = [{ draw: 2.4, open: 3.8, lines: 4.6, beams: 6.0, done: 6.8 }, { draw: 8.5, open: 9.7, lines: 10.4, beams: 11.8, done: 12.6 }], END = 15;
const breathAt = (t) => BREATHS.findLast((b) => t >= b.draw);
/** Whether the arms are shut and the turrets fire: before each breath, and once its arms have closed. */
const closed = (t) => !BREATHS.some((b) => t > b.open - 0.3 && t < b.done + 0.9);
/** Where orb `i` is in the film: two come at you, all are drawn into the ball, all nine come back out. */
function orbAt(i, t) {
  const b = breathAt(t);
  if (b && t >= b.done + 0.3) return passage(i, Math.min(1, (t - b.done - 0.3) / 1.2), t);
  if (b && t >= b.draw + 1.45) return null;
  let at = orbit(i, t);
  const peel = { 1: 0.4, 5: 1.1 }[i];
  if (peel && !b && t > peel) at = add3(at.slice(0, 3), sub3([25 - i * 2, 13 - i, -40], at.slice(0, 3)), ease((t - peel) / 2.6)).concat(0.62);
  if (peel && b === BREATHS[0]) at = add3(at.slice(0, 3), sub3([25 - i * 2, 13 - i, -40], at.slice(0, 3)), ease((b.draw - peel) / 2.6) * (1 - ease((t - b.draw) / 0.4))).concat(0.62);
  if (!b || t < b.draw + 0.4) return at;
  return passage(i, 1 - (t - b.draw - 0.4) / 1.05, t);
}
/** The ship that flies along the starboard flank, over the top and down the other side. */
const flyer = (t) => { const u = t / 8, a = -0.25 + 3.3 * ease(u * 0.9 + 0.05); return [Math.cos(a) * 19, Math.sin(a) * 17, -13 + 30 * u]; };

/** Two breaths from about your place: the turrets follow a ship; orbs circle and come; each opening one volley; the orbs come back. */
const guard = async (p, save, out) => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-')), FPS = 20, SECS = END;
  await empty(p, 1.0);
  await p.evaluate(() => { bosslooks.put('maelstrom', { time: 0 }); bosslooks.you([0, 900, 900], [0, 900, 1900], 3); });
  const floors = await p.evaluate(() => bosslooks.sight().floors);
  const guns = Array.from({ length: 6 }, () => ({ az: 0, el: 0.1, kick: 0 })), salvos = [];
  let seenBeam = null;
  const volleys = [seen(PAST, 6, 40, QUARTER), seen(PAST, 13, 230, QUARTER)];
  for (let f = 0; f < SECS * FPS; f++) {
    const t = f / FPS, target = flyer(t * 0.55);
    const lays = await p.evaluate((target) => [0, 1, 2, 3, 4, 5].map((i) => bosslooks.lay(i, target)), target);
    guns.forEach((g, i) => {
      const l = lays[i], want = l.bears ? l : { az: l.az, el: 0 };
      const turn = Math.atan2(Math.sin(want.az - g.az), Math.cos(want.az - g.az));
      g.az += Math.max(-2.6 / FPS, Math.min(2.6 / FPS, turn));
      g.el += Math.max(-1.9 / FPS, Math.min(1.9 / FPS, want.el - g.el));
      g.kick = Math.max(0, g.kick - 6 / FPS);
      const laid = l.bears && Math.abs(turn) < 0.12 && Math.abs(want.el - g.el) < 0.12;
      if (t > 0.6 && closed(t) && laid && f % Math.round(SHOTGAP * FPS) === i * 2) { g.kick = 1; salvos.push(...l.muzzles.map((m) => ({ m, to: flyer((t + 0.3) * 0.55), t }))); }
    });
    const o = OPEN * Math.max(...BREATHS.map((b) => ease((t - b.open) / (b.lines - b.open)) * (1 - ease((t - b.done) / 0.8))));
    const n = BREATHS.findIndex((b) => t >= b.lines && t < b.done), now = BREATHS[n];
    const state = {
      open: [o, o, o], time: t, turrets: guns, beams: now ? volleys[n] : [], thin: !!now && t < now.beams,
      swell: now ? ease((t - now.beams) / 0.18) * ease((now.done - t) / 0.28) : 0,
      balls: Array.from({ length: ORBS }, (_, i) => orbAt(i, t)),
      wakes: [1, 2, 3, 4, 5].map((n) => Array.from({ length: ORBS }, (_, i) => orbAt(i, t - n * 0.07))),
      shots: salvos.map((s) => shell(s.m, s.to, t - s.t)).filter(Boolean),
      flyer: closed(t) ? { at: target, to: flyer((t + 0.1) * 0.55) } : null,
    };
    const url = await p.evaluate((state) => { bosslooks.put('maelstrom', state); return bosslooks.snap({ eye: [330, 165, -470], look: [0, 8, -18], fov: 30, w: 960, h: 720 }); }, state);
    writeFileSync(join(dir, `${String(f).padStart(4, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    if ([50, 100, 130, 180, 214, 240, 280].includes(f)) save(`g-${f}`, url);
    if (now) seenBeam = now;
    if (seenBeam && t >= seenBeam.done && t < seenBeam.done + 1) save(`after-${String(f).padStart(3, '0')}`, url);
  }
  encode(dir, FPS, join(out, 'turrets-and-orbs.mp4'));
};

/** The Maelstrom's eight seconds: shut; its arms open; lines, one volley of six; they close; a clamp breaks and its arm hangs. */
function mael(t) {
  const o = ease((t - 0.5) / 0.9) * OPEN * (1 - ease((t - 3.6) / 0.7)), broke = t > 5.4, volley = t >= 1.4 && t < 3.6;
  return {
    open: [o, broke ? o + ease((t - 5.4) / 0.9) * LOOSE : o, o], dead: [false, broke, false], time: t,
    swell: ease((t - 2.8) / 0.18) * ease((3.6 - t) / 0.28), thin: volley && t < 2.8, beams: volley ? seen(PAST, 6, 220, [320, 140, -470]) : [],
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

export const SCENES = { ...Object.fromEntries(Object.keys(SHOTS).map((n) => [n, view(n)])), sizes, kin, outlines, film, 't-level': closeup(0), 't-raised': closeup(45 * DEG), 't-up': closeup(88 * DEG), 't-broadside': broadside, guard, 'm-fifteen': fifteen };
