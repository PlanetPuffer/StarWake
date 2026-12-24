// The film of a cruiser: node docs/mockups/cruisers/film.mjs <out.mp4>
// The Bombard, in the game's own renderer (see draw.mjs): it goes by, lights its lane and fires, is hurt at its breech by
// your ship, and breaks up. Staged, frame by frame: what it does is the design's, how it moves is this file's. Needs ffmpeg.
import { spawn } from 'node:child_process';
import { open } from './draw.mjs';
import { empty } from './scenes.mjs';

const FPS = 30, LONG = 14.6;
const [out] = process.argv.slice(2);
const { p, close } = await open();
const stop = setTimeout(close, 540000);
const ff = spawn(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((ok) => ff.on('close', ok));
try {
  await empty(p, { bearing: 0.75 });
  await p.evaluate((FPS) => {
    const c = cruisers, NAME = 'bombard-a', M = Math, dt = 1 / FPS;
    const ease = (a, b, t) => { const k = M.min(1, M.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
    c.capital('bastion', [-620, 90, 160], 0);
    c.capital('meridian', [80, -60, -2100], M.PI / 2 + 0.25);
    const FIRE = 7.1, HIT = 8.6, BLOW = 10.7, SPLIT = 11.7;
    const CUTS = [[-1e3, -34, [34, 24, -84], [0.3, 0.22, 0.45]], [-34, 52, [-10, -18, 0], [-0.2, 0.1, -0.35]], [52, 1e3, [-30, 28, 88], [0.3, -0.4, 0.35]]];
    const seen = new Set(), once = (id, f) => { if (!seen.has(id)) { seen.add(id); f(); } };
    window.frame = (n) => {
      const t = n * dt;
      for (const e of c.S.extras.splice(0)) { e.removeFromParent(); e.geometry.dispose(); e.material.dispose(); }
      // Its way: a slow crawl along -z, thrown back by its own shot.
      const kick = t < FIRE ? 0 : 9 * M.exp(-(t - FIRE) * 1.4) * M.min(1, (t - FIRE) * 14), z = 150 - 24 * t + kick, y = 0;
      const on = (q) => [q[0], q[1] + y, q[2] + z], charge = t < FIRE ? ease(4.6, FIRE, t) : 0, hot = 1.3 + 3.4 * charge + (t > FIRE ? 4 * M.exp(-(t - FIRE) * 2.2) : 0);
      const hurt = ease(HIT, HIT + 1.6, t), dead = ease(BLOW, SPLIT + 1, t), gone = t >= SPLIT, s = t - SPLIT;
      const wounds = [[24, 26, 30, 24 * hurt], [38, 6, -6, 22 * ease(HIT + 0.7, BLOW, t)], [34, -8, 86, 22 * ease(HIT + 1.2, BLOW, t)], [6, 6, -120, 11 * ease(BLOW, SPLIT, t)]].map((w) => (w[3] > 1 ? w : [0, 0, 0, 0]));
      const fires = [];
      if (!gone) {
        c.put(NAME, on([0, 0, 0]), [0.02 * M.sin(t * 0.4), 0, 0.02 * M.sin(t * 0.5) + 0.12 * dead]);
        c.hurt(NAME, wounds); c.dial(NAME, { uFire: hot * (1 - 0.6 * dead), uWindow: 0.95 * (1 - 0.7 * hurt), uTime: t }); c.flame(NAME, 0.55 * (1 - 0.8 * dead));
        const up = (k) => ease(HIT + k, HIT + k + 0.8, t);
        fires.push({ key: NAME, wind: [0.1, 0.4, 1], k: 2, tongues: [[22, 32, 30, 34 * up(0.2)], [36, 16, -8, 24 * up(0.9)], [34, 2, 86, 22 * up(1.4)]].filter((q) => q[3] > 1), trails: hurt > 0.2 ? [[22, 34, 32, 330 * ease(HIT + 0.2, SPLIT, t)]] : [] });
      } else {
        once('gone', () => c.away(NAME));
        CUTS.forEach(([a, b, pos, rot], i) => {
          const key = `piece ${i}`, k = 0.12 + s * 0.42;
          c.put(NAME, on(pos.map((v) => v * k)), rot.map((v) => v * k), key); c.hurt(key, wounds);
          c.dial(key, { uKeep: [a, b], uDead: 0.6 * M.min(1, s), uWindow: 0, uLamp: 0, uFire: 0.4, uTime: t }); c.flame(key, 0);
          const cut = [a, b].filter((v) => M.abs(v) < 900);
          fires.push({ key, wind: [0.2, 0.5, 0.9], k: 2.2, tongues: cut.flatMap((v) => [[8, 6, v, 28], [-8, 0, v, 20], [2, 12, v, 32]]), trails: cut.map((v) => [0, 12, v, 60 + 90 * s]) });
        });
      }
      c.burn(fires, t);
      // The lane, the charge at its muzzle, the shot.
      const muzzle = on([0, 3, -186]), far = on([0, 3, -2100]);
      if (charge > 0) { c.line(muzzle, far, 3, 0xff7a2a, 0.11 * charge); c.line(muzzle, far, 0.8, 0xffc080, 0.42 * charge); c.line(on([0, 3, -160]), on([0, 3, -181]), 9, 0xffa040, 0.8 * charge * charge); }
      if (t >= FIRE) {
        once('fire', () => { c.boom(on([0, 3, -200]), 1.7); c.boom(on([0, 3, -226]), 1.2); c.boom(on([10, 13, -190]), 0.8); c.boom(on([-10, -7, -190]), 0.8); });
        const g = t - FIRE;
        if (g < 0.75) { const head = -190 - g * 2600, k = 1 - g / 0.75; c.line(on([0, 3, M.min(-190, head + 520)]), on([0, 3, head]), 3.4, 0xffb060, 0.7); c.line(on([0, 3, -186]), on([0, 3, head]), 5 * k + 0.5, 0xff8a30, 0.2 * k); }
      }
      // Your run at its breech, and what it does.
      const run = (t - HIT + 0.9) / 2.6, me = t < HIT - 1.2 ? [300, 40, 300] : on(mix3([236, 112, -170], [-46, 76, 330], M.max(0, run)));
      const breech = on([0, 24, 22]);
      if (t > HIT - 0.55 && t < HIT + 0.85 && n % 3 !== 2) for (const side of [-3, 3]) { const f = (n * 0.37) % 1, a = mix3([me[0] + side, me[1], me[2]], breech, 0.1 + 0.8 * f), b = mix3([me[0] + side, me[1], me[2]], breech, 0.16 + 0.8 * f); c.line(a, b, 0.9, 0x8ff0ff, 1.1); }
      [[HIT, [10, 26, 26], 0.5], [HIT + 0.4, [22, 28, 34], 0.6], [HIT + 0.9, [34, 12, -6], 0.7], [HIT + 1.5, [32, 2, 86], 0.8], [BLOW, [10, 14, 60], 1], [BLOW + 0.3, [16, 6, -60], 0.9], [BLOW + 0.55, [-6, 16, 10], 1.1], [BLOW + 0.8, [14, 0, 96], 1.1], [SPLIT, [0, 6, -34], 2.6], [SPLIT + 0.08, [0, 4, 52], 2.4], [SPLIT + 0.7, [20, 20, -70], 0.8], [SPLIT + 1.3, [-20, 14, 90], 0.9]]
        .forEach(([when, at, size], i) => { if (t >= when) once(`blast ${i}`, () => c.boom(on(at), size)); });
      c.you(me, t < HIT + 0.2 ? breech : on([-160, 60, 700]), 1, dt);
      // The camera: it goes by; over its breech as it charges; off its beam as it fires, burns and breaks.
      let shot;
      if (t < 4.6) { const k = t / 4.6; shot = { eye: [mix(112, 128, k), mix(-22, 4, k), mix(-118, -104, k)], look: on([0, mix(6, 10, k), mix(-120, -10, k)]), fov: 64 }; }
      else if (t < FIRE - 0.35) { const k = (t - 4.6) / 2.2; shot = { eye: on([mix(98, 86, k), mix(150, 132, k), mix(162, 146, k)]), look: on([-12, 6, -74]), fov: 62 }; }
      else { const k = ease(FIRE - 0.35, 14.6, t); shot = { eye: on([mix(265, 330, k), mix(92, 118, k), mix(-250, -160, k)]), look: on([mix(0, 0, k), mix(20, 24, k), mix(-90, 0, k)]), fov: 56 }; }
      return c.snap({ ...shot, quality: 0.95 });
    };
  }, FPS);
  for (let n = 0; n < LONG * FPS; n++) {
    const url = await p.evaluate((i) => window.frame(i), n);
    if (!ff.stdin.write(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))) await new Promise((ok) => ff.stdin.once('drain', ok));
  }
} finally { clearTimeout(stop); ff.stdin.end(); await done; await close(); }
