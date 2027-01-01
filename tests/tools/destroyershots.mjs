// How often the seismic ring (src/sim/seismic.js) and the great missile (src/sim/bigmissile.js) of the Hegemony's destroyer hit: a hundred of each at a pilot who
// does not answer and at ones who do, all flown by the game's own flight; the ship holds its way at 40. For a change to either's warning, speed or harm.
//   node tests/tools/destroyershots.mjs [--shots 100]
// A row: how many were let go (each pilot is brought again from elsewhere until it lets go a hundred at him; how many times it would not is said), how many hurt the pilot, and the harm each, its mean and its most, before the sector's scale; for the missile how many opened.
// The ring: a pilot on its tail, 90 to 300 behind the chute the charge drops from, who sits there, weaves, or climbs or dives 0.3 s after its lamps light. The missile, from 450 to 950: one who
// flies straight on, turns hard and goes on turning 0.3 s after it opens, or turns to it as its cradle
// lights and shoots at it with a stock gun and an average hand (handskit.js), `down` how many he brought down whole. `--misses`: of those who flew straight on and were not hit, from how far it was let go, and how it ended.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../../src/core/rng.js';
import { GREAT_MISSILE, PETAL } from '../../src/sim/bigmissile.js';
import { SEISMIC } from '../../src/sim/seismic.js';
import { leadTarget } from '../../src/sim/ai.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { HANDS, handAim } from '../handskit.js';
import { DT, arena, controls, openSpace } from '../simkit.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const SHOTS = Number(arg('shots', 100)), PARTS = 4, SEES = 0.3, GOES = 40, { boltSpeed: BOLT, boltLife } = TUNING_DEFAULTS, { average: HAND } = HANDS;
const ROWS = [['ring', 'sits'], ['ring', 'weaves'], ['ring', 'climbs or dives'], ['missile', 'straight'], ['missile', 'turns'], ['missile', 'shoots']];
const NOSE = new Vector3(0, 0, -1), WAITS = 3.5; // (s it is given to begin: the charge asks for one on its tail for 1 s)

function shots(part) {
  const sim = openSpace(arena()), me = sim.player, f = me.flight, rng = createRng(7).fork(`shots ${part}`), out = {}, home = f.position.clone();
  const ship = sim.spawnEnemy('destroyerhegemony', home.clone(), new Quaternion(), { side: 'hegemony' }), { charge, cradle } = ship.attacks;
  const off = new Vector3(), aim = new Vector3(), axis = new Vector3(), err = new Vector3(), at = new Vector3();
  const some = () => err.set(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5).normalize();
  ship.small.left.fill(Infinity);
  sim.invincible = false;
  for (const [what, pilot] of ROWS) {
    const row = out[`${what}: ${pilot}`] = { shots: 0, hit: 0, opened: 0, down: 0, harm: 0, most: 0, misses: [], never: [] }, ring = what === 'ring';
    for (let n = part; n < SHOTS && row.never.length < SHOTS;) {
      const cone = rng.next() * (ring ? 0.25 : 0.3), round = rng.next() * Math.PI * 2, far = ring ? 90 + 210 * rng.next() : 450 + 500 * rng.next(), phase = rng.next() * 2.4;
      off.set(Math.sin(cone) * Math.cos(round), Math.sin(cone) * Math.sin(round), ring ? Math.cos(cone) : -Math.cos(cone));
      at.copy(home);
      ship.attacks.now = null; charge.phase = cradle.phase = null; ship.attacks.rest = 99;
      sim.ordnance.forEachActive((o) => { o.active = false; });
      f.position.copy(home).addScaledVector(off, far); if (ring) f.position.z += SEISMIC.from[2];
      if (ring) aim.copy(off).negate(); else aim.copy(some()).addScaledVector(off, -err.dot(off)).normalize().addScaledVector(off, rng.next() - 0.5).normalize();
      axis.copy(some()).cross(aim).normalize();
      f.quaternion.setFromUnitVectors(NOSE, aim); f.velocity.copy(aim).multiplyScalar(ring ? GOES : 60); f.throttle = ring ? 0.6 : 1;
      let t = 0, lost = 0, went = 0, opened = false, answers = 0, big = null, age = 0, near = Infinity, when = '', aims = handAim(HAND, n);
      for (; t < 25; t += DT) {
        if (t >= 3 && !went && ship.attacks.rest > 1) { ship.attacks.rest = 0; ship.attacks.last = ring ? 'missile' : 'railgun'; ship.turns.end(ship.id, -99); }
        charge.behind = ring && t >= 3 ? 5 : 0;
        const on = ring ? charge.phase !== null : pilot === 'shoots' ? cradle.phase !== null : opened, pace = { throttle: 1, fire: false };
        answers = on ? answers + DT : 0;
        if (ring) { // after the ship, as far off as he came
          off.copy(ship.flight.position).sub(f.position); off.z += SEISMIC.from[2];
          pace.throttle = Math.max(0, Math.min(1, 0.61 + (off.length() - far) * 0.02));
          aim.copy(off).normalize();
          if (pilot === 'weaves') aim.applyAxisAngle(axis, 0.7 * Math.sin(((t + phase) * Math.PI * 2) / 2.4)), pace.throttle = 1;
          if (pilot === 'climbs or dives' && answers > SEES) { aim.copy(charge.up).multiplyScalar(off.dot(charge.up) > 0 ? -1 : 1); pace.throttle = 1; }
        } else if (pilot === 'turns' && answers > SEES) aim.copy(NOSE).applyQuaternion(f.quaternion).applyAxisAngle(axis, 1.2);
        else if (pilot === 'shoots' && answers > SEES) {
          const { position: from } = big?.active && big.big ? { position: big.pos } : ship.flight;
          const seen = Boolean(big?.active && leadTarget(f.position, from, err.copy(big.vel).sub(f.velocity), BOLT, off));
          if (!seen) off.copy(from);
          off.sub(f.position);
          pace.fire = seen && off.length() < BOLT * boltLife && aim.copy(NOSE).applyQuaternion(f.quaternion).angleTo(off) < (HAND.cone * Math.PI) / 180;
          aim.copy(aims(sim, off.normalize()));
        }
        const keys = controls(sim, pace);
        keys.aimDir.copy(aim);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        ship.dmg.hull = ship.dmg.hullMax;
        at.z -= GOES * DT;
        ship.flight.position.copy(at); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, -GOES);
        sim.step(DT, keys);
        for (const e of sim.drainEvents()) {
          if (e.type !== 'missileOpens') continue;
          opened = true;
          off.copy(f.position).sub(e.pos);
          when = `opened ${off.length().toFixed(0)} from him, ${age.toFixed(1)} s old, the six closing at ${(PETAL.speed - f.velocity.dot(off.normalize())).toFixed(0)}`;
        }
        lost += (me.dmg.hullMax - me.dmg.hull) / sim.difficulty.damage;
        big = null; let flies = false;
        sim.ordnance.forEachActive((o) => { if (o.source === ship.id) { flies = true; near = Math.min(near, o.pos.distanceTo(f.position)); if (o.big) big = o; } });
        if (!went && (ring ? charge.phase !== null : flies)) went = ship.flight.position.distanceTo(f.position);
        if (!went && t > 3 + WAITS) break;
        if (went) age += DT;
        if (went) ship.attacks.rest = 99;
        if (went && !flies && charge.phase === null) break;
      }
      if (!went) { row.never.push(Math.round(far)); continue; }
      row.shots++; n += PARTS; row.hit += lost > 0.5; row.opened += opened; row.down += !ring && !opened; row.harm += lost; row.most = Math.max(row.most, lost);
      if (lost <= 0.5) row.misses.push(`${went.toFixed(0)} off, ${when || 'never opened'}, gone after ${age.toFixed(1)} s, ${near.toFixed(0)} from him at its nearest`);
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
    console.log(`${key.padEnd(23)} ${sum('shots')} let go, ${sum('hit')} hurt him, harm ${(sum('harm') / sum('shots')).toFixed(1)} each, ${Math.max(...rows.map((r) => r.most)).toFixed(1)} at most${key[0] === 'm' ? `, ${sum('opened')} opened, ${sum('down')} down whole` : ''}`);
    const never = rows.flatMap((r) => r.never);
    if (never.length) console.log(`  ${never.length} times more it would not: he began ${never.sort((a, b) => a - b).slice(0, 12).join(', ')}${never.length > 12 ? ', ...' : ''} off`);
    if (key === 'missile: straight' && process.argv.includes('--misses')) for (const r of rows) for (const miss of r.misses) console.log(`  ${miss}`);
  }
}
