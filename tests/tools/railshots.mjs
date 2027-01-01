// How often the railgun of the Hegemony's destroyer (src/sim/hegemonyattacks.js) hits: a hundred shots each at pilots that fly straight on, weave, and leave its
// lane once it lies still, from 300 and from 600 off, as many at a time as there are processes. For a change to its aim, its lead or its warning.
//   node tests/tools/railshots.mjs [--shots 100] [--speed 60]
// A row: of its slugs, how many hit; of its shots, how many burned; the harm a shot, its mean and its most, before the sector's scale (27 is the cap).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../../src/core/rng.js';
import { RAILGUN } from '../../src/sim/hegemonyattacks.js';
import { DT, arena, controls, openSpace } from '../simkit.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const SHOTS = Number(arg('shots', 100)), SPEED = Number(arg('speed', 60)), PARTS = 4;
const TURN = 1.1, PUSH = 45; // how fast a pilot turns (radians a second) and thrusts (u/s²)
const SEES = 0.3;            // seconds until one that leaves the lane has seen it lie still
const NOSE = new Vector3(0, 0, -1), PILOTS = ['straight', 'weaves', 'leaves'], FAR = [300, 600];

function shots(part) {
  const sim = openSpace(arena()), me = sim.player, f = me.flight, rng = createRng(7).fork(`rail ${part}`), out = {};
  const home = f.position.clone(), ship = sim.spawnEnemy('destroyerhegemony', home.clone(), new Quaternion(), { side: 'hegemony' }), { lane } = ship.attacks;
  const at = new Vector3(), vel = new Vector3(), side = new Vector3(), off = new Vector3();
  ship.small.left.fill(Infinity);
  sim.invincible = false;
  for (const pilot of PILOTS) for (const far of FAR) {
    const row = out[`${pilot} ${far}`] = { shots: 0, hit: 0, burned: 0, harm: 0, most: 0 };
    for (let n = part; n < SHOTS; n += PARTS) {
      ship.flight.position.copy(home); ship.flight.velocity.set(0, 0, 0);
      const cone = rng.next() * 0.3, round = rng.next() * Math.PI * 2, way = rng.next() * Math.PI * 2, phase = rng.next() * Math.PI * 2;
      off.set(Math.sin(cone) * Math.cos(round), Math.sin(cone) * Math.sin(round), -Math.cos(cone)).applyQuaternion(ship.flight.quaternion);
      side.set(0, 1, 0).cross(off).normalize().applyAxisAngle(off, way);
      at.copy(home).addScaledVector(off, far);
      vel.copy(side).addScaledVector(off, rng.next() - 0.5).setLength(SPEED);
      const axis = off.clone().cross(vel).normalize().cross(vel).normalize().applyAxisAngle(vel.clone().normalize(), phase);
      lane.phase = null; ship.attacks.now = null; ship.attacks.rest = 0; ship.turns.end(ship.id, -99);
      let t = 0, lost = 0, slug = false, fired = false, still = 0;
      for (; t < 9 && !(fired && lane.phase === null); t += DT) {
        if (pilot === 'weaves') vel.applyAxisAngle(axis, TURN * Math.sign(Math.sin((t * Math.PI * 2) / 2.4 + phase)) * DT);
        if (pilot === 'leaves' && lane.phase === 'hold' && (still += DT) > SEES) { // straight out from its middle, as hard as a ship can
          off.copy(at).addScaledVector(vel, lane.t).sub(lane.from);
          off.addScaledVector(lane.dir, -off.dot(lane.dir));
          if (off.lengthSq() < 1) off.copy(vel).addScaledVector(lane.dir, -vel.dot(lane.dir));
          vel.addScaledVector(off.normalize(), PUSH * DT).clampLength(0, SPEED * 1.2);
        }
        f.position.copy(at); f.velocity.copy(vel); f.throttle = 1;
        f.quaternion.setFromUnitVectors(NOSE, off.copy(vel).normalize()); // (so that the sim flies it the same way this step)
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        const was = lane.phase;
        if (lane.phase === null) { ship.attacks.last = 'missile'; ship.attacks.charge.behind = 0; if (ship.attacks.cradle.phase) ship.attacks.cradle.phase = ship.attacks.now = null; } // (the railgun alone)
        sim.step(DT, controls(sim));
        at.addScaledVector(vel, DT);
        sim.drainEvents();
        const took = (me.dmg.hullMax - me.dmg.hull) / sim.difficulty.damage;
        lost += took;
        if (was === 'hold' && lane.phase === 'wait') { fired = true; slug = took > RAILGUN.damage - 0.5; }
      }
      if (!fired) continue;
      row.shots++; row.hit += slug; row.burned += lost > (slug ? RAILGUN.damage : 0) + 0.5; row.harm += lost; row.most = Math.max(row.most, lost);
    }
  }
  return out;
}

if (arg('part', null) !== null) process.stdout.write(JSON.stringify(shots(Number(arg('part')))));
else {
  const parts = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((ok, no) => {
    let text = '';
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--part', String(i), '--shots', String(SHOTS), '--speed', String(SPEED)], { stdio: ['ignore', 'pipe', 'inherit'] });
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', (code) => (code ? no(new Error(`part ${i} ended with ${code}`)) : ok(JSON.parse(text))));
  })));
  for (const key of Object.keys(parts[0])) {
    const rows = parts.map((p) => p[key]), sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    console.log(`${key.padEnd(14)} ${sum('shots')} shots, ${sum('hit')} hit, ${sum('burned')} burned, harm ${(sum('harm') / sum('shots')).toFixed(1)} a shot, ${Math.max(...rows.map((r) => r.most)).toFixed(2)} at most`);
  }
}
