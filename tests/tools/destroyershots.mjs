// How often the seismic ring (src/sim/seismic.js) and the great missile (src/sim/bigmissile.js) of the Hegemony's destroyer hit: a hundred of each at a pilot who
// does not answer and at ones who do, all flown by the game's own flight; the ship holds its way at 40. For a change to either's warning, speed or harm.
//   node tests/tools/destroyershots.mjs [--shots 100]
// A row: how many were let go, how many hurt the pilot, and the harm each, its mean and its most, before the sector's scale; for the missile how many opened.
// The ring: a pilot on its tail 90 to 300 behind who sits there, weaves, or climbs or dives 0.3 s after its lamps light. The missile, from 450 to 950: one who
// flies straight on, turns hard and goes on turning 0.3 s after it opens, or turns to it as its cradle lights and shoots at it, his aim off by up to 1.5 degrees.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../../src/core/rng.js';
import { GREAT_MISSILE } from '../../src/sim/bigmissile.js';
import { DT, arena, controls, openSpace } from '../simkit.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const SHOTS = Number(arg('shots', 100)), PARTS = 4, SEES = 0.3, OFF = 0.026, GOES = 40;
const ROWS = [['ring', 'sits'], ['ring', 'weaves'], ['ring', 'climbs or dives'], ['missile', 'straight'], ['missile', 'turns'], ['missile', 'shoots']];
const NOSE = new Vector3(0, 0, -1);

function shots(part) {
  const sim = openSpace(arena()), me = sim.player, f = me.flight, rng = createRng(7).fork(`shots ${part}`), out = {}, home = f.position.clone();
  const ship = sim.spawnEnemy('destroyerhegemony', home.clone(), new Quaternion(), { side: 'hegemony' }), { charge, cradle } = ship.attacks;
  const off = new Vector3(), aim = new Vector3(), axis = new Vector3(), err = new Vector3(), at = new Vector3();
  const some = () => err.set(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5).normalize();
  ship.small.left.fill(Infinity);
  sim.invincible = false;
  for (const [what, pilot] of ROWS) {
    const row = out[`${what}: ${pilot}`] = { shots: 0, hit: 0, opened: 0, harm: 0, most: 0 }, ring = what === 'ring';
    for (let n = part; n < SHOTS; n += PARTS) {
      const cone = rng.next() * (ring ? 0.25 : 0.3), round = rng.next() * Math.PI * 2, far = ring ? 90 + 210 * rng.next() : 450 + 500 * rng.next(), phase = rng.next() * 2.4;
      off.set(Math.sin(cone) * Math.cos(round), Math.sin(cone) * Math.sin(round), ring ? Math.cos(cone) : -Math.cos(cone));
      at.copy(home);
      ship.attacks.now = null; charge.phase = cradle.phase = null; ship.attacks.rest = 99;
      sim.ordnance.forEachActive((o) => { o.active = false; });
      f.position.copy(home).addScaledVector(off, far);
      if (ring) aim.copy(off).negate(); else aim.copy(some()).addScaledVector(off, -err.dot(off)).normalize().addScaledVector(off, rng.next() - 0.5).normalize();
      axis.copy(some()).cross(aim).normalize();
      f.quaternion.setFromUnitVectors(NOSE, aim); f.velocity.copy(aim).multiplyScalar(ring ? GOES : 60); f.throttle = ring ? 0.6 : 1;
      let t = 0, lost = 0, went = false, opened = false, answers = 0, big = null;
      for (; t < 25; t += DT) {
        if (t >= 3 && !went && ship.attacks.rest > 1) { ship.attacks.rest = 0; ship.attacks.last = ring ? 'missile' : 'railgun'; ship.turns.end(ship.id, -99); }
        charge.behind = ring && t >= 3 ? 5 : 0;
        const on = ring ? charge.phase !== null : pilot === 'shoots' ? cradle.phase !== null : opened, pace = { throttle: 1, fire: false };
        answers = on ? answers + DT : 0;
        if (ring) { // after the ship, as far off as he came
          off.copy(ship.flight.position).sub(f.position);
          pace.throttle = Math.max(0, Math.min(1, 0.61 + (off.length() - far) * 0.02));
          aim.copy(off).normalize();
          if (pilot === 'weaves') aim.applyAxisAngle(axis, 0.7 * Math.sin(((t + phase) * Math.PI * 2) / 2.4)), pace.throttle = 1;
          if (pilot === 'climbs or dives' && answers > SEES) { aim.copy(charge.up).multiplyScalar(off.dot(charge.up) > 0 ? -1 : 1); pace.throttle = 1; }
        } else if (pilot === 'turns' && answers > SEES) aim.copy(NOSE).applyQuaternion(f.quaternion).applyAxisAngle(axis, 1.2);
        else if (pilot === 'shoots' && answers > SEES) {
          const { position: from } = big?.active && big.big ? { position: big.pos } : ship.flight;
          off.copy(from).sub(f.position);
          if (big?.active) off.addScaledVector(big.vel, off.length() / 420).addScaledVector(f.velocity, -off.length() / 420);
          if (Math.round(t / DT) % 15 === 0) some();
          aim.copy(off).normalize().addScaledVector(err, OFF).normalize();
          pace.fire = Boolean(big?.active) && off.length() < 700;
        }
        const keys = controls(sim, pace);
        keys.aimDir.copy(aim);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        ship.dmg.hull = ship.dmg.hullMax;
        at.z -= GOES * DT;
        ship.flight.position.copy(at); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, -GOES);
        sim.step(DT, keys);
        for (const e of sim.drainEvents()) opened ||= e.type === 'missileOpens';
        lost += (me.dmg.hullMax - me.dmg.hull) / sim.difficulty.damage;
        big = null; let flies = false;
        sim.ordnance.forEachActive((o) => { if (o.source === ship.id) { flies = true; if (o.big) big = o; } });
        went ||= ring ? charge.phase !== null : flies;
        if (went) ship.attacks.rest = 99;
        if (went && !flies && charge.phase === null) break;
      }
      if (!went) continue;
      row.shots++; row.hit += lost > 0.5; row.opened += opened; row.harm += lost; row.most = Math.max(row.most, lost);
    }
  }
  return out;
}

if (arg('part', null) !== null) process.stdout.write(JSON.stringify(shots(Number(arg('part')))));
else {
  const parts = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((ok, no) => {
    let text = '';
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--part', String(i), '--shots', String(SHOTS)], { stdio: ['ignore', 'pipe', 'inherit'] });
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', (code) => (code ? no(new Error(`part ${i} ended with ${code}`)) : ok(JSON.parse(text))));
  })));
  console.log(`(the ring does 27, the six ${GREAT_MISSILE.damage} between them)`);
  for (const key of Object.keys(parts[0])) {
    const rows = parts.map((p) => p[key]), sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    console.log(`${key.padEnd(23)} ${sum('shots')} let go, ${sum('hit')} hurt him, harm ${(sum('harm') / sum('shots')).toFixed(1)} each, ${Math.max(...rows.map((r) => r.most)).toFixed(1)} at most${key[0] === 'm' ? `, ${sum('opened')} opened` : ''}`);
  }
}
