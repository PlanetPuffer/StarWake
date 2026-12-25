// Ground defences as a player meets them, in the built game on the GPU with its screen: your ship flown at them by scripted
// hands, on a surface whose sites hold the guns named, with everybody else there gone. For the look and the pace of a new one.
//
//   node tests/tools/groundfilm.mjs <out folder> --guns popup,flakbattery [--biome rocky] [--seed 1] [--seconds 20] [--stills 3.2,8] [--near] [--slow] [--fire 8]
//
// Writes `<guns>.mp4` (needs ffmpeg) and, at each second of `--stills`, `<guns>-<second>.jpg`. `--near`: no film but each
// gun close by, from the side its mark is on, at each of the `--stills` seconds of its own fight, your ship held off it
// (and, for a repair rig, the others named kept hurt: name it first, and what it is to mend after it). `--slow`: from
// nearer, held to a crawl past the first of them, so what they do is seen (it slides aside from a rocket carrier's volley); `--fire <s>`: your guns wait that long, and what a rig is to mend starts hurt.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { STAND_INS } from '../../src/gen/sites.js';
import { SECTOR, builtPage, openGame, setScene } from './gamepage.mjs';

const args = process.argv.slice(2), out = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const guns = opt('guns', '').split(',').filter(Boolean), stills = opt('stills', '').split(',').filter(Boolean).map(Number);
if (!out || !guns.length) throw new Error('usage: node tests/tools/groundfilm.mjs <out folder> --guns <role,role> [--biome rocky] [--seed 1] [--seconds 20] [--stills 3.2,8] [--near]');
mkdirSync(out, { recursive: true });
const biome = opt('biome', 'rocky'), near = args.includes('--near'), slow = args.includes('--slow'), fire = Number(opt('fire', 0)), RATE = 30;

/** Page code: down to the first surface from `--seed` on whose sites hold `guns` (a stand-in's kin taken for it where only that is there), all else there gone, your ship 520 off; `film.fly(seconds)` flies it at them, `film.hold(k, seconds)` holds it off gun `k`. */
const STAGE = `
  const cast = [];
  for (let seed = ${Number(opt('seed', 1))}, end = seed + 60; !cast.length; seed++) {
    if (seed === end || !sw.jumpToSector(${SECTOR}, { twist: null, battle: null, capital: null, sectorSeed: seed * 7919 })) throw new Error('no such surface');
    for (let i = 0; i < 12 && sw.sim.terrain?.plan.biome !== '${biome}'; i++) key('KeyL');
    const roles = ${JSON.stringify(guns)}, kin = ${JSON.stringify(Object.fromEntries(Object.entries(STAND_INS).map(([role, s]) => [role, s.for])))}, taken = [];
    for (const role of roles) { // it, or its kin, as near the first as there is one
      const from = taken[0]?.flight.position, off = (e) => (from ? e.flight.position.distanceTo(from) : 0);
      const of = (r) => sw.sim.enemies.filter((e) => e.alive && e.grounded && !e.objective && !taken.includes(e) && !sw.sim.domes?.some((d) => d.center.distanceTo(e.flight.position) < d.radius) && e.role === r && off(e) < 450).sort((x, y) => off(x) - off(y))[0];
      const e = of(role) ?? of(kin[role]);
      if (!e) break;
      taken.push(e);
    }
    if (taken.length === roles.length) cast.push(...taken.map((e, k) => {
      if (e.role === roles[k]) return e;
      e.alive = false;
      return sw.sim.spawnGround(roles[k], e.flight.position.x, e.flight.position.z, 5, { objective: false, guard: true });
    }));
  }
  const sim = sw.sim, p = sim.player, f = p.flight, V = f.position.constructor, Q = f.quaternion.constructor, M = sw.gfx.camera.matrix.constructor, UP = new V(0, 1, 0);
  const ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const clear = () => { p.dmg.hull = p.dmg.hullMax; for (const e of sim.enemies) if (e.alive && !cast.includes(e)) e.alive = false; }; // (hit, but never down)
  clear();
  sw.advance(2.5);
  const here = cast[0].flight.position, way = here.clone().sub(f.position).setY(0).normalize(), side = new V().crossVectors(way, UP);
  f.position.copy(here).addScaledVector(way, ${slow ? -165 : -520});
  f.position.y = ${slow ? 'here.y + 50' : 'ground(f.position.x, f.position.z) + 150'};
  f.velocity.copy(way).multiplyScalar(${slow ? 10 : 60});
  const aim = way.clone(), want = new V(), q = new Q(), m = new M(), look = (dir) => sw.aim.reset(q.setFromRotationMatrix(m.lookAt(new V(), dir, UP)));
  const walls = [];
  const start = f.position.clone();
  let away = false, foe = null, t = 0;
  if (${fire} && cast.some((e) => e.role === 'repairrig')) for (const e of cast) if (!e.ai.drive) e.dmg.hull = e.dmg.hullMax * 0.3;
  window.film = {
    fly(seconds) {
      for (let k = 0; k < Math.round(seconds * 60); k++) {
        clear();
        const left = cast.filter((e) => e.alive);
        if (left.length && (!foe?.alive || (away && !left.includes(foe)))) foe = left[0];
        if (foe) {
          const d = foe.flight.position.distanceTo(f.position);
          if (d < ${slow ? 0 : 130}) { if (!away) want.copy(f.velocity).setY(0).normalize().applyAxisAngle(UP, 0.35).setY(0.1).normalize(); away = true; }
          else if (d > 260 && away) { away = false; foe = left[(left.indexOf(foe) + 1) % left.length] ?? foe; }
          if (!away) want.copy(foe.flight.position).addScaledVector(foe.flight.velocity, d / 420).sub(f.position).normalize();
          const wall = left.find((e) => e.ai.laid?.till > sim.time)?.ai.laid; // the first wall it flies into; from the second on, for the gap
          if (wall && !walls.includes(wall)) walls.push(wall);
          const gap = wall && walls.length > 1, lane = left.some((e) => e.ai.sent > 0 && e.ai.mode === 'fire'); // out of a rocket carrier's lanes
          if (lane && !${slow}) want.applyAxisAngle(UP, 0.45).setY(Math.max(want.y, 0) + 0.35).normalize();
          if (gap) {
            const across = new V().crossVectors(want.copy(wall.at).sub(f.position).normalize(), UP).normalize(), room = (n) => Math.min(...wall.marks.map((m) => m.distanceTo(new V().copy(wall.at).addScaledVector(across, 34 * n))));
            want.copy(wall.at).addScaledVector(across, room(1) > room(-1) ? 34 : -34).sub(f.position).normalize();
          }
          if (f.position.y + f.velocity.y < ground(f.position.x + f.velocity.x, f.position.z + f.velocity.z) + 30) want.setY(Math.max(want.y, 0.4)).normalize();
          aim.lerp(want, gap ? 0.12 : away ? 0.05 : 0.08).normalize();
          look(aim);
          f.throttle = 0.6;
          if (${slow}) f.velocity.lerp(new V().copy(way).multiplyScalar(4).addScaledVector(side, lane ? 42 : 3).setY(lane ? 16 : (start.y - f.position.y) * 0.3), 0.06);
          sw.input.fire = (t += 1 / 60) > ${fire} && !away && !gap && !lane && d < 420 && aim.angleTo(want) < 0.12;
        }
        sw.advance(1 / 60);
      }
    },
    hold(k, seconds) {
      const e = cast[k], at = e.flight.position;
      for (let n = 0; n < Math.round(seconds * 60); n++) {
        clear();
        if (e.role === 'repairrig' && n % 30 === 0 && e.ai.mode === 'wait') for (const o of cast) if (o !== e && !o.ai.drive) o.dmg.hull = Math.min(o.dmg.hull, o.dmg.hullMax * 0.3); // something for it to mend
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
