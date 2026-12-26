// The attack on your base on the ground (src/sim/basefight.js), filmed in the built game on the GPU from set places, with
// captions: for the look of its guns, dropships, dome and rig. The bar and the rest of the HUD are left out.
//
//   node tests/tools/basefilm.mjs <out folder> [--stills]     (needs ffmpeg)
//
// Writes `base-fight.mp4`, or with `--stills` one picture from the middle of each of its SCENES. Each scene: the words
// over it, `from` and `to` (the camera's place, moved between them), `at` what it looks at (page code giving a point),
// `seconds`, and `set`, page code run before it.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, openGame, setScene } from './gamepage.mjs';

const args = process.argv.slice(2), out = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null, stills = args.includes('--stills');
if (!out) throw new Error('usage: node tests/tools/basefilm.mjs <out folder> [--stills]');
mkdirSync(out, { recursive: true });
const RATE = 30;

const SCENES = [
  { words: 'Your base under attack. The guns you bought are firing.', seconds: 8, from: [330, 300, 380], to: [250, 285, 400], at: `({ x: 60, y: 235, z: 10 })` },
  { words: 'Flak and missiles go for the ships in the air.', seconds: 9, from: [-150, 236, 262], to: [-190, 240, 232], at: `near([-215, 285, 120])`, set: `lure(6, [-215, 300, 110])` },
  { words: 'Shot down before it lands, a dropship brings nothing. The vehicles here are stand-ins.', seconds: 11, from: 'ship', to: 'ship', at: `drop()`, set: `until(() => fight.landings.some((k) => k.ship.alive && k.phase === 'glide' && k.t > 2), 90)` },
  { words: 'A shield dome stops their fire. Yours goes through.', seconds: 10, from: [390, 285, 210], to: [400, 290, 150], at: `({ x: 233, y: 232, z: 71 })`, set: `lure(6, [260, 330, 60])` },
  { words: 'The repair rig drives to a hurt gun and mends it, five times in a fight.', seconds: 14, from: 'rig', to: 'rig', at: `rig()`, set: `hurt('i5'); until(() => gun('i6').ai.mode === 'go', 20)` },
];

/** Page code: the attack two waves in, and what the scenes ask of it. */
const STAGE = `
  if (!sw.jumpToSector(12, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('fight')) throw new Error('no attack');
  const s = sw.sim, f = s.player.flight, fight = s.baseFight, V = f.position.constructor, cam = sw.gfx.camera;
  s.invincible = true;
  const away = () => { f.position.set(-60, 640, 900); f.velocity.set(0, 0, 0); };
  const gun = (at) => fight.guns.guns.find((g) => g.at === at).ship;
  const until = (done, most) => { for (let t = 0; t < most && !done(); t += 0.1) { away(); sw.advance(0.1); } };
  const hurt = (at) => { const g = gun(at); g.dmg.hull = g.dmg.hullMax * 0.25; };
  const lure = (n, [x, y, z]) => { fight.fliers.forEach((e, i) => { if (i < n) e.flight.position.set(x + (i % 3) * 40 - 40, y + 14 * i, z + Math.floor(i / 3) * 50); }); };
  const aim = new V();
  const near = ([x, y, z]) => { const p = fight.fliers.filter((e) => e.alive).map((e) => e.flight.position).sort((a, b) => a.distanceTo(new V(x, y, z)) - b.distanceTo(new V(x, y, z)))[0]; return p ? { x: (p.x + x) / 2, y: (p.y + y) / 2, z: (p.z + z) / 2 } : { x, y, z }; };
  let watched = null;
  const drop = () => { if (!watched) watched = fight.landings.filter((k) => k.ship.alive && k.phase === 'glide').at(-1); return watched.ship.flight.position; };
  const rig = () => gun('i6').flight.position;
  const spots = { ship: () => { const { x, z } = watched.spot, r = Math.hypot(x, z); return [x * (1 - 95 / r) - (z / r) * 70, s.terrain.surfaceAt(x, z) + 40, z * (1 - 95 / r) + (x / r) * 70]; }, rig: () => { const p = rig(); const r = Math.hypot(p.x, p.z), k = 1 - 46 / r; return [p.x * k + 14, p.y + 24, p.z * k]; } };
  const place = (w) => new V(...(typeof w === 'string' ? spots[w]() : w));
  const scenes = { ${SCENES.map(({ at, set, from, to }, i) => `${i}: { at: () => (${at}), set() { ${set ?? ''} }, from: ${JSON.stringify(from)}, to: ${JSON.stringify(to)} }`).join(', ')} };
  const words = document.createElement('div');
  words.style.cssText = 'position:fixed;left:0;right:0;bottom:34px;text-align:center;font:600 30px/1.3 system-ui,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 2px 10px #000;z-index:99;padding:0 60px';
  document.body.append(words);
  window.film = {
    start(i, text) { watched = null; scenes[i].set(); words.textContent = text; aim.copy(scenes[i].at()); },
    /** On by one picture, \`share\` of the way through scene \`i\`. */
    step(i, share) {
      const c = scenes[i];
      away();
      sw.advance(1 / ${RATE});
      cam.position.copy(place(c.from).lerp(place(c.to), share));
      aim.lerp(c.at(), 0.12);
      cam.up.set(0, 1, 0);
      cam.lookAt(aim);
      cam.fov = 60;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      sw.view.redraw();
      sw.gfx.render();
    },
  };
  for (let t = 0; t < 62; t += 0.25) { away(); sw.advance(0.25); }`;

const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, builtPage(), { size: [1280, 720], ratio: 1 });
  await setScene(tab, STAGE);
  await tab.addStyleTag({ content: '#hud { visibility: hidden !important; }' });
  const shot = () => tab.screenshot({ type: 'jpeg', quality: 92 });
  const film = join(out, 'base-fight.mp4');
  const reel = stills ? null : spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '25', '-maxrate', '3M', '-bufsize', '6M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', film], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = reel && new Promise((ok, no) => reel.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  for (const [i, { words, seconds }] of SCENES.entries()) {
    await tab.evaluate(([i, words]) => film.start(i, words), [i, words]);
    const n = seconds * RATE;
    for (let k = 0; k < n; k++) {
      await tab.evaluate(([i, t]) => film.step(i, t), [i, k / n]);
      if (reel) { if (!reel.stdin.write(await shot())) await new Promise((ok) => reel.stdin.once('drain', ok)); } else if (k === Math.round(n / 2)) writeFileSync(join(out, `base-fight-${i + 1}.jpg`), await shot());
    }
    console.log(`scene ${i + 1} of ${SCENES.length}`);
  }
  if (reel) {
    reel.stdin.end();
    await done;
    console.log(`wrote ${film}`);
  }
} finally {
  await browser.close();
}
