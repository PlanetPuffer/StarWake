// The Swarm design's pictures and film: the prototype in the game's own sim, view and light, in the installed Chrome on
// the GPU.
//   node docs/mockups/swarm/pictures.mjs sheets [name,…] [--out dir]   the sheets, two or three pictures each (default: here)
//   node docs/mockups/swarm/pictures.mjs film [--shape A|B] [--out dir]  swarm.mp4: launch, each shape and the changes, the end (needs ffmpeg)
//   node docs/mockups/swarm/pictures.mjs gpu                           the GPU's milliseconds a frame at 1728x1000, ratio 2, with it and without
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bytes, withPage } from './page.mjs';

const args = process.argv.slice(2), what = args[0] ?? 'sheets', flag = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const out = flag('--out', fileURLToPath(new URL('.', import.meta.url))), only = args[1] && !args[1].startsWith('--') ? args[1].split(',') : null;

const shown = (shape) => ({ list: [{ kind: 'drone', shape, at: [-8.5, 2.5, 7], yaw: 3.75, pitch: 0.12, tell: 0.25 }, { kind: 'drone', shape, at: [-14.5, 7, -4], yaw: 0.6, pitch: 0.1, tell: 0.1 }, { kind: 'command', shape, at: [7.5, 2.5, -2], yaw: 3.85, pitch: 0.05, lit: 0.22 }], ship: { at: [0.5, 0, 13], yaw: 0.5, pitch: 0.1 }, eye: [-3, 15, 29], look: [-1.5, 0.5, 0], fov: 46 });
/** Each sheet: its pictures, each a portrait or a scene played `at` seconds, and what is written on it. `defend`: when the rest are called back. */
const SHEETS = {
  '1-two-shapes': [
    { portrait: { ...shown('A'), label: 'Shape A: the dart\ndrones left, command drone right' } },
    { portrait: { ...shown('B'), label: 'Shape B: the cross (my pick)\ndrones left, command drone right' } },
  ],
  '2-launch': [
    { o: { order: ['wall'], hands: 'watch', launch: true, sector: 8 }, at: 0.35, label: 'The launch ship drops them' },
    { o: { order: ['wall'], hands: 'watch', launch: true, sector: 8 }, at: 1.7, label: 'and leaves; three give the orders' },
  ],
  '3-wall': [
    { o: { order: ['wall'], sector: 8 }, at: 1.3, label: 'WALL: forming, command drones lit' },
    { o: { order: ['wall'], sector: 8 }, at: 3.42, label: 'The part that lights will fire' },
    { o: { order: ['wall'], sector: 8 }, at: 4.3, label: 'It fires, flat, all together' },
  ],
  '4-hole': [
    { o: { order: ['wall'], hands: 'flak', cam: 'shoulder', sector: 8 }, at: 3.75, label: 'You tear it: a flak shell in the wall' },
    { o: { order: ['wall'], hands: 'flak', cam: 'shoulder', sector: 8 }, at: 6.05, label: 'A hole stays a hole: no guns there' },
  ],
  '5-guns': [
    { o: { order: ['guns'], hands: 'cruise', cam: 'wide', sector: 8 }, at: 4.4, label: 'GUNS: rings round you, firing in turn' },
    { o: { order: ['guns'], hands: 'still', cam: 'out', sector: 8 }, at: 5, label: 'The same from outside' },
  ],
  '6-bombing-run': [
    { o: { order: ['run'], sector: 8 }, at: 2.1, label: 'BOMBING RUN: three streams gather' },
    { o: { order: ['run'], sector: 8 }, at: 4.1, label: 'The first dives, drops, pulls away' },
  ],
  '7-spear': [
    { o: { order: ['spear'], sector: 8 }, at: 4.42, label: 'SPEAR: four vanes, straight at you' },
    { o: { order: ['spear'], sector: 8, cam: 'flank' }, at: 4.5, label: 'From the side: go sideways, not back' },
  ],
  '8-cage': [
    { o: { order: ['cage'], hands: 'still', sector: 8 }, at: 7.62, label: 'CAGE: shutting round you' },
    { o: { order: ['cage'], hands: 'still', cam: 'cage', sector: 8 }, at: 7.6, label: 'The same from outside' },
  ],
  '9-defend': [
    { o: { order: ['wall'], sector: 8, guard: true }, defend: 3.2, at: 3.95, label: 'DEFEND: the rest rush back' },
    { o: { order: ['wall'], sector: 8, guard: true }, defend: 3.2, at: 6.2, label: 'A shield round the one you hit' },
  ],
  '10-last-moments': [
    { o: { order: ['wall'], hands: 'finish', last: true, sector: 12 }, at: 6.6, label: 'The last one, in the open' },
    { o: { order: ['wall'], hands: 'finish', last: true, sector: 12 }, at: 8.7, label: 'No orders: they go dark and drift' },
  ],
};

/** The film: clips that each begin before a change, so the change is seen. `from` seconds in, `for` so long. */
const CLIPS = [
  { o: { order: ['wall'], hands: 'watch', launch: true, sector: 8 }, from: 0.05, for: 2, say: 'The launch' },
  { o: { order: ['wall'], hands: 'flak', cam: 'shoulder', sector: 8 }, from: 1.7, for: 4.5, say: 'Wall' },
  { o: { order: ['wall', 'guns'], hands: 'cruise', cam: 'wide', sector: 8 }, from: 8.7, for: 3.5, say: 'Guns' },
  { o: { order: ['run'], sector: 8 }, from: 1.2, for: 3.7, say: 'Bombing run' },
  { o: { order: ['spear'], sector: 8, cam: 'flank' }, from: 1.9, for: 3.2, say: 'Spear' },
  { o: { order: ['cage'], hands: 'still', sector: 8 }, from: 4.6, for: 3.2, say: 'Cage' },
  { o: { order: ['wall'], sector: 8, guard: true }, defend: 3.2, from: 2.9, for: 2.2, say: 'Defend' },
  { o: { order: ['wall'], hands: 'finish', last: true, sector: 12 }, from: 6.9, for: 2.5, say: 'The end of it' },
];
const RATE = 30;

/** A scene set up and played to `to`. */
const setUp = (page, { o, defend = null }, to) => page.evaluate(([o, defend, to]) => {
  window.scene?.close();
  const s = window.scene = window.swarmLooks.stage(o);
  s.callAt = defend;
  s.play = (seconds) => { if (s.callAt !== null && s.t + seconds > s.callAt) { const first = Math.max(0, s.callAt - s.t); s.run(first); s.callAt = null; s.defend(); seconds -= first; } s.run(seconds); };
  s.play(to);
}, [o, defend, to]);

if (what === 'sheets') {
  await withPage(tmpdir(), async (page) => {
    for (const [name, pictures] of Object.entries(SHEETS)) {
      if (only && !only.some((n) => name.includes(n))) continue;
      const urls = [];
      for (const p of pictures) {
        if (p.portrait) { await page.evaluate(() => { window.scene?.close(); window.scene = null; }); urls.push(await page.evaluate((o) => window.swarmLooks.portrait(o), p.portrait)); }
        else { await setUp(page, p, p.at); urls.push(await page.evaluate((label) => window.scene.shot(label), p.label)); }
      }
      writeFileSync(join(out, `${name}.jpg`), bytes(await page.evaluate((u) => window.swarmLooks.stack(u), urls)));
      console.log(name);
    }
  }, { limit: 1500000 });
}

if (what === 'film') {
  await withPage(tmpdir(), async (page) => {
    const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '30', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'swarm.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    for (const clip of CLIPS) {
      await setUp(page, { ...clip, o: { ...clip.o, shape: flag('--shape', 'B') } }, clip.from);
      for (let i = 0; i < clip.for * RATE; i++) {
        const shot = bytes(await page.evaluate(([label, dt]) => { window.scene.play(dt); return window.scene.shot(label); }, [clip.say, 1 / RATE]));
        if (!encoder.stdin.write(shot)) await new Promise((ok) => encoder.stdin.once('drain', ok));
      }
      console.log(clip.say);
    }
    encoder.stdin.end();
    await done;
  }, { limit: 2400000 });
}

if (what === 'gpu') {
  await withPage(tmpdir(), async (page) => {
    for (const quality of ['high', 'low']) for (const [name, o, at] of [['nothing but the sky', { swarmed: false, hands: 'still' }, 1], ['wall, 270', { order: ['wall'] }, 5], ['cage shut, 270', { order: ['cage'], hands: 'still' }, 7.9], ['defend, 270', { order: ['wall'], guard: true, defendAt: 4 }, 7]]) {
      await setUp(page, { o: { ...o, sector: 12, quality }, defend: o.defendAt ?? null }, at);
      const r = await page.evaluate(() => window.swarmLooks.gpu(window.scene));
      console.log(`${quality.padEnd(5)} ${name.padEnd(20)} ${r.best.toFixed(2)} ms best, ${r.median.toFixed(2)} median, ${r.calls} draws, ${r.triangles} triangles`);
    }
  }, { size: [1728, 1000], ratio: 2, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'], limit: 900000 });
}
