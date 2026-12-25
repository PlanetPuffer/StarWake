// Ground defences as a player meets them, in the built game on the GPU with its screen: your ship flown at them by scripted
// hands, the guns named stood on open ground before it with everything else there gone. For the look and the pace of a new one.
//
//   node tests/tools/groundfilm.mjs <out folder> --guns popup,flakbattery [--biome rocky] [--seed 7] [--seconds 20] [--stills 3.2,8] [--near]
//
// Writes `<guns>.mp4` (needs ffmpeg) and, at each second of `--stills`, `<guns>-<second>.jpg`. `--near`: no film but each
// gun close by, from the side its mark is on, at each of the `--stills` seconds of its own fight, your ship held off it.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SECTOR, builtPage, openGame, setScene } from './gamepage.mjs';

const args = process.argv.slice(2), out = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const guns = opt('guns', '').split(',').filter(Boolean), stills = opt('stills', '').split(',').filter(Boolean).map(Number);
if (!out || !guns.length) throw new Error('usage: node tests/tools/groundfilm.mjs <out folder> --guns <role,role> [--biome rocky] [--seed 7] [--seconds 20] [--stills 3.2,8] [--near]');
mkdirSync(out, { recursive: true });
const biome = opt('biome', 'rocky'), near = args.includes('--near'), RATE = 30;

/** Page code: down to a surface, `guns` stood 420 on, and `film.fly(seconds)` flying the ship at them, `film.hold(k, seconds)` holding it off gun `k`. */
const STAGE = `
  if (!sw.jumpToSector(${SECTOR}, { twist: null, battle: null, capital: null, sectorSeed: ${Number(opt('seed', 7))} })) throw new Error('no sector');
  for (let i = 0; i < 12 && sw.sim.terrain?.plan.biome !== '${biome}'; i++) key('KeyL');
  const sim = sw.sim, p = sim.player, f = p.flight, V = f.position.constructor, Q = f.quaternion.constructor, M = sw.gfx.camera.matrix.constructor, UP = new V(0, 1, 0);
  if (sim.terrain?.plan.biome !== '${biome}') throw new Error('no ${biome} surface');
  sim.invincible = true;
  const cast = [], ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const clear = () => { for (const e of sim.enemies) if (e.alive && !cast.includes(e)) e.alive = false; };
  clear();
  sw.advance(2.5);
  const way = new V(0, 0, -1).applyQuaternion(f.quaternion).setY(0).normalize(), side = new V().crossVectors(way, UP), from = f.position.clone();
  ${JSON.stringify(guns)}.forEach((role, i, all) => {
    const at = from.clone().addScaledVector(way, 520 + 40 * i).addScaledVector(side, (i - (all.length - 1) / 2) * 110);
    cast.push(sim.spawnGround(role, at.x, at.z, 977 + i, { objective: false }));
  });
  const aim = way.clone(), want = new V(), q = new Q(), m = new M(), look = (dir) => sw.aim.reset(q.setFromRotationMatrix(m.lookAt(new V(), dir, UP)));
  let away = false, foe = null;
  window.film = {
    fly(seconds) {
      for (let k = 0; k < Math.round(seconds * 60); k++) {
        clear();
        const left = cast.filter((e) => e.alive);
        if (left.length && (!foe?.alive || (away && !left.includes(foe)))) foe = left[0];
        if (foe) {
          const d = foe.flight.position.distanceTo(f.position);
          if (d < 130) { if (!away) want.copy(f.velocity).setY(0).normalize().applyAxisAngle(UP, 0.35).setY(0.1).normalize(); away = true; }
          else if (d > 330 && away) { away = false; foe = left[(left.indexOf(foe) + 1) % left.length] ?? foe; }
          if (!away) want.copy(foe.flight.position).addScaledVector(foe.flight.velocity, d / 420).sub(f.position).normalize();
          if (f.position.y + f.velocity.y < ground(f.position.x + f.velocity.x, f.position.z + f.velocity.z) + 30) want.setY(Math.max(want.y, 0.4)).normalize();
          aim.lerp(want, away ? 0.05 : 0.08).normalize();
          look(aim);
          f.throttle = 0.8;
          sw.input.fire = !away && d < 420 && aim.angleTo(want) < 0.12;
        }
        sw.advance(1 / 60);
      }
    },
    hold(k, seconds) {
      const e = cast[k], at = e.flight.position;
      for (let n = 0; n < Math.round(seconds * 60); n++) {
        clear();
        f.position.copy(at).addScaledVector(way, -150).addScaledVector(side, -70).add(new V(0, 60, 0));
        f.velocity.copy(side).multiplyScalar(30);
        sw.advance(1 / 60);
      }
      const cam = sw.gfx.camera, r = e.radius;
      cam.position.copy(at).addScaledVector(way, -r * 2.3).addScaledVector(side, r * 1.5).add(new V(0, r * 1.2, 0));
      cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + r * 0.6);
      cam.lookAt(at.x, at.y + r * 0.35, at.z);
      cam.updateMatrixWorld();
      sw.view.redraw();
    },
  };
  film.fly(0.1);`;

const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, builtPage(), { size: [1280, 720], ratio: 1 });
  await setScene(tab, STAGE);
  const shot = () => tab.screenshot({ type: 'jpeg', quality: 92 });
  const save = async (name) => { writeFileSync(join(out, name), await shot()); console.log(`wrote ${join(out, name)}`); };
  if (near) {
    await tab.addStyleTag({ content: '#hud { visibility: hidden !important; }' });
    for (const [k, gun] of guns.entries()) {
      let t = 0;
      for (const at of stills) { await tab.evaluate(([k, s]) => film.hold(k, s), [k, at - t]); t = at; await save(`${gun}-near-${at}.jpg`); }
    }
  } else {
    const name = guns.join('-');
    const reel = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, `${name}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => reel.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    for (let n = 1; n <= Number(opt('seconds', 20)) * RATE; n++) {
      await tab.evaluate((s) => film.fly(s), 1 / RATE);
      if (!reel.stdin.write(await shot())) await new Promise((ok) => reel.stdin.once('drain', ok));
      if (stills.some((s) => Math.round(s * RATE) === n)) await save(`${name}-${(n / RATE).toFixed(1)}.jpg`);
    }
    reel.stdin.end();
    await done;
    console.log(`wrote ${join(out, `${name}.mp4`)}`);
  }
} finally {
  await browser.close();
}
