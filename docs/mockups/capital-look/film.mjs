// The film of the two picks: node docs/mockups/capital-look/film.mjs <out.mp4>
// Your ship flies in past the Talon's blades and bays, then past the Axe's prow, its bays and its furnace, and the three
// sides' capitals close it. In the game's own renderer (see draw.mjs), staged frame by frame. Needs ffmpeg.
import { spawn } from 'node:child_process';
import { open } from './draw.mjs';
import { empty } from './scenes.mjs';

const FPS = 30, LONG = 15.5;
const [out] = process.argv.slice(2);
const { p, close } = await open();
const stop = setTimeout(close, 540000);
const ff = spawn(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((ok) => ff.on('close', ok));
try {
  await empty(p, { sky: 'blue', bearing: 1.0 });
  await p.evaluate((FPS) => {
    const { THREE } = ships, way = (list) => new THREE.CatmullRomCurve3(list.map((q) => new THREE.Vector3(...q)));
    const AXE = [0, 0, 3000]; // far enough off that neither is in the other's pictures
    const off = (list, [x, y, z]) => list.map((q) => [q[0] + x, q[1] + y, q[2] + z]);
    // Each shot: its end (s), the ship's way, the camera's, and what it looks at (null: the ship).
    const SHOTS = [
      { until: 6.6, me: way([[330, 60, -760], [250, 40, -420], [215, 10, -180], [205, -5, 60], [260, 30, 330], [420, 90, 640]]), eye: way([[430, 130, -980], [350, 95, -640], [300, 60, -380], [285, 45, -150], [340, 80, 90], [520, 170, 330]]), look: [0, 10, -20] },
      { until: 12.4, me: way(off([[-120, 160, -900], [230, 90, -560], [255, 40, -250], [235, 60, 0], [170, 210, 170], [-60, 330, 380]], AXE)), eye: way(off([[60, 230, -1120], [370, 140, -760], [380, 90, -430], [350, 120, -170], [330, 270, 20], [260, 390, 160]], AXE)), look: [0, 20, 3000] },
      { until: 15.5, together: true },
    ];
    ships.put('talon');
    let stood = false;
    window.frame = (n) => {
      const t = n / FPS, i = SHOTS.findIndex((s) => t < s.until), shot = SHOTS[i < 0 ? 2 : i], from = i > 0 ? SHOTS[i - 1].until : 0, k = Math.min(1, (t - from) / (shot.until - from)), e = k * 0.85 + 0.15 * k * k * (3 - 2 * k);
      if (shot.together) {
        if (!stood) { stood = true; ships.put('talon', [-560, 170, 60], [0, 0.12, 0]); ships.put('axe', [560, 230, 60], [0, 0.12, 0]); ships.capital('hiveark', [120, -330, -120], 0.12); ships.you([520, 60, -900], [520, 40, -1300], 1); }
        return ships.snap({ eye: [1080 - 160 * k, 350 - 20 * k, -1760 + 160 * k], look: [60, -10, -60], fov: 42, quality: 0.95 });
      }
      if (i === 1) ships.put('axe', AXE); // not before: it would be a speck behind the Talon
      const me = shot.me.getPoint(e), next = shot.me.getPoint(Math.min(1, e + 0.03)), look = new THREE.Vector3(...shot.look).lerp(me, 0.45);
      ships.you(me.toArray(), k < 0.99 ? next.toArray() : me.clone().add(new THREE.Vector3(0, 0, 50)).toArray(), 1, 1 / FPS);
      return ships.snap({ eye: shot.eye.getPoint(e).toArray(), look: look.toArray(), fov: 60, quality: 0.95 });
    };
  }, FPS);
  for (let n = 0; n < LONG * FPS; n++) {
    const url = await p.evaluate((i) => window.frame(i), n);
    if (!ff.stdin.write(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))) await new Promise((ok) => ff.stdin.once('drain', ok));
  }
} finally { clearTimeout(stop); ff.stdin.end(); await done; await close(); }
