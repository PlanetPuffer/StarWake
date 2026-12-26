// The film of the two final capitals: node docs/mockups/capital-look/final/film.mjs <out.mp4>, or <out folder> <second …> for stills
// Your ship flies past the Talon's bow, down its flank between its shells' lips and out past its stern; its shutters open; then past the Axe's front, along its bays and
// over its furnace; each ship's batteries rise; the two stand together with a Dreadnought to close. In the game's own
// renderer (final/stage.js), staged frame by frame. Needs ffmpeg.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open, save } from '../draw.mjs';
import { empty } from '../scenes.mjs';

const FPS = 30, LONG = 59.5, [out, ...stills] = process.argv.slice(2);
const { p, close } = await open({ stage: 'final/stage.js' });
const stop = setTimeout(close, 3000000);
await empty(p, { sky: 'blue', bearing: 1.0 });
await p.evaluate((FPS) => {
  const { THREE } = ships, UP = (75 * Math.PI) / 180, way = (list) => new THREE.CatmullRomCurve3(list.map((q) => new THREE.Vector3(...q))), soft = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  // Each shot: how long it lasts, the ships in it, your ship's way, the camera's, what it looks at and how much of that is
  // your ship, and how its batteries and shutters lie (`guns(seconds)`).
  const raise = (t) => ({ pitch: UP * soft((t - 0.8) / 2.6), yaw: 0.5 * soft((t - 3.4) / 2.6) });
  const SHOTS = [
    { long: 7.5, ships: ['talon-prow'], me: way([[380, 60, -960], [270, 35, -760], [185, 10, -560], [160, -10, -350], [185, 0, -90]]), eye: way([[430, 130, -1080], [400, 120, -920], [350, 105, -770], [330, 85, -630], [350, 100, -460]]), look: [[0, 10, -300], [0, 20, -180]], mine: 0.3 },
    { long: 10, ships: ['talon-prow'], me: way([[210, 20, -620], [176, 0, -400], [171, -4, -200], [171, -4, 60], [172, -4, 300], [150, 20, 620]]), eye: way([[270, 60, -780], [264, 34, -560], [268, 20, -330], [310, 0, -60], [390, -40, 330], [350, -60, 850]]), look: [[60, 10, -260], [0, 20, 260]], mine: 0.45 },
    { long: 9, ships: ['talon-prow'], me: way([[420, 40, -600], [330, 130, -180], [420, 260, 330]]), eye: way([[430, 215, -420], [370, 175, -250], [330, 150, -130]]), look: [[20, 90, -90], [60, 95, 60]], mine: 0, guns: (t) => ({ pitch: UP * soft((t - 3.4) / 2.6), yaw: 0.5 * soft((t - 6) / 2.4), open: soft((t - 0.6) / 3.4) }) },
    { long: 8.5, ships: ['axe'], me: way([[-230, 60, -960], [-60, 35, -790], [120, 20, -620], [255, 10, -420], [290, 0, -150]]), eye: way([[-190, 110, -1130], [30, 110, -1020], [250, 90, -880], [420, 80, -700], [470, 90, -500]]), look: [[0, 10, -300], [0, 20, -190]], mine: 0.3 },
    { long: 9.5, ships: ['axe'], me: way([[290, -10, -470], [250, -20, -260], [235, 10, -80], [170, 170, 0], [30, 250, 10], [-190, 300, 160], [-420, 330, 420]]), eye: way([[400, 60, -660], [380, 50, -430], [370, 80, -210], [310, 220, -110], [190, 330, -120], [20, 390, -60], [-190, 420, 110]]), look: [[40, 0, -60], [0, 60, 120]], mine: 0.45 },
    { long: 7, ships: ['axe'], me: way([[420, 330, -720], [40, 330, -330], [-460, 420, 200]]), eye: way([[430, 210, -520], [370, 240, -470], [290, 280, -450]]), look: [[0, 90, -170], [0, 100, -150]], mine: 0, guns: raise },
    { long: 8, ships: ['talon-prow', 'axe', 'dreadnought'], at: [[[-560, 170, 60], 0.12], [[520, 130, 60], 0.12], [[20, -190, -420], 0.12]], me: way([[250, 10, -760], [300, 40, -900], [380, 80, -1060]]), eye: way([[560, 120, -1130], [680, 170, -1260], [820, 230, -1410]]), look: [[20, 30, -80], [0, 20, -40]], mine: 0 },
  ];
  let at = -1;
  window.frame = (n) => {
    let t = n / FPS, i = 0;
    while (i < SHOTS.length - 1 && t >= SHOTS[i].long) t -= SHOTS[i++].long;
    const shot = SHOTS[i], k = Math.min(1, t / shot.long), e = k * 0.85 + 0.15 * soft(k);
    if (i !== at) { at = i; ships.clear(); shot.ships.forEach((name, j) => { const [pos, yaw] = shot.at?.[j] ?? [[0, 0, 0], 0]; ships.warship(name, pos, [0, yaw, 0]); if (name !== 'dreadnought') ships.lay(name, { all: { pitch: 0, yaw: 0, open: 0 } }); }); }
    if (shot.guns) ships.lay(shot.ships[0], { all: shot.guns(t) });
    const me = shot.me.getPoint(e), next = shot.me.getPoint(Math.min(1, e + 0.03)), last = shot.me.getPoint(Math.max(0, e - 0.03)), look = new THREE.Vector3(...shot.look[0]).lerp(new THREE.Vector3(...shot.look[1]), e).lerp(me, shot.mine);
    ships.you(me.toArray(), (k < 0.97 ? next : me.clone().add(me.clone().sub(last))).toArray(), 1, 1 / FPS);
    return ships.snap({ eye: shot.eye.getPoint(e).toArray(), look: look.toArray(), fov: 56, quality: 0.95 });
  };
}, FPS);
const frame = (n) => p.evaluate((i) => window.frame(i), n);
if (stills.length) {
  mkdirSync(out, { recursive: true });
  try { for (const s of stills) save(join(out, `${Number(s).toFixed(1).padStart(4, '0')}.jpg`), await frame(Math.round(s * FPS))); } finally { clearTimeout(stop); await close(); }
} else {
  const ff = spawn(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '23', '-maxrate', '3300k', '-bufsize', '6600k', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok) => ff.on('close', ok));
  try {
    for (let n = 0; n < LONG * FPS; n++) {
      const url = await frame(n);
      if (!ff.stdin.write(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))) await new Promise((ok) => ff.stdin.once('drain', ok));
      if (n % 150 === 0) console.log(`${n / FPS} s`);
    }
  } finally { clearTimeout(stop); ff.stdin.end(); await done; await close(); }
}
