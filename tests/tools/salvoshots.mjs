// How often the eight missiles of the Compact's destroyer (src/sim/destroyercompact.js SALVO), or its penetrating one (BREACH), hit, a hundred salvos each at a pilot who flies straight on, turns hard,
// shoots at them or lets go his flares; all in one process, flown by the game's own flight. For a change to their speed, turn, jump, harm or their ship's hatches.
//   node tests/tools/salvoshots.mjs [--shots 100] [--dish off] [--attack breach|turnback]
// `--attack turnback`: how often its dish turns a missile of his back (TURNBACK), its other attacks at rest: one sent from 180 to 500 off, two at once from there, and one from 100 to 170, each then flown on as above.
// A row of it: tries, in how many one was turned, how many of his struck the ship a try, and of the turned ones how many struck him and for how much.
// The ship stands still, its small guns cold; each pilot starts 450 to 850 off it (450 to 1,550 for the penetrating one) at his full 60, on any course. One who answers begins 0.3 s after he is warned (the hatches lifting):
// `turns` goes on turning as hard as he can once the nearest is 2 s off; `shoots` turns onto the nearest and fires (a stock gun, an average hand: handskit.js); `flares` lets his go once the nearest is 2 s off.
// A row: salvos, how many hurt him, how many of the eight struck him, the harm a salvo, its mean and its most, before the sector's scale (its cap is 27; the penetrating one's 18), and how many of the eight went down before they came near.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../../src/core/rng.js';
import { leadTarget } from '../../src/sim/ai.js';
import { BREACH, SALVO, TURNBACK } from '../../src/sim/destroyercompact.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { HANDS, handAim } from '../handskit.js';
import { DT, arena, controls, openSpace } from '../simkit.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const SHOTS = Number(arg('shots', 100)), SEES = 0.3, NEAR = 2, { boltSpeed: BOLT, boltLife } = TUNING_DEFAULTS, { average: HAND } = HANDS, NOSE = new Vector3(0, 0, -1);
const sim = openSpace(arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] })), me = sim.player, f = me.flight, home = f.position.clone();
const ship = sim.spawnEnemy('destroyercompact', home.clone(), new Quaternion(), { side: 'compact' });
const off = new Vector3(), aim = new Vector3(), axis = new Vector3(), err = new Vector3(), up = new Vector3();
ship.small.left.fill(Infinity);
if (arg('dish', 'on') === 'off') ship.pieces.list.find((p) => p.does === 'dish').off = true;
sim.invincible = false;
const one = arg('attack', 'salvo') === 'breach', { speed: SPEED } = one ? BREACH : SALVO, COUNT = one ? 1 : SALVO.hatches.length, MOST = one ? BREACH.damage : SALVO.most, FAR = one ? 1100 : 400;
/** Her salvos, or her penetrating missiles, at each pilot: a row each. */
function salvos() {
  console.log(`(${COUNT} at a time, ${MOST} at the most at one mark)`);
  for (const pilot of ['straight', 'turns', 'shoots', 'flares']) {
    const rng = createRng(7).fork(`salvo ${pilot}`), some = (out) => out.set(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5).normalize();
    let hurt = 0, struck = 0, harm = 0, most = 0, down = 0, never = 0;
    for (let n = 0; n < SHOTS; n++) {
      sim.ordnance.forEachActive((o) => { o.active = false; });
      Object.assign(ship.attacks, { now: null, last: one ? 'salvo' : 'breach', rest: 0 }); ship.attacks.salvo.phase = ship.attacks.breach.phase = null; ship.turns.end(ship.id, -99);
      f.position.copy(home).addScaledVector(some(off), 450 + FAR * rng.next());
      some(aim); axis.copy(some(err)).cross(aim).normalize();
      f.quaternion.setFromUnitVectors(NOSE, aim); f.velocity.copy(aim).multiplyScalar(60); f.throttle = 1;
      for (const m of me.modules) m.cooldown = 0;
      const aims = handAim(HAND, n), eight = new Set();
      let t = 0, lost = 0, went = false, warned = 0, flared = false;
      for (; t < 25; t += DT) {
        let near = null, nearest = Infinity, flying = 0;
        for (const o of eight) if (!o.active) { eight.delete(o); down += o.life > 0.1 && o.pos.distanceTo(f.position) > 40; }
        sim.ordnance.forEachActive((o) => { if (o.source === ship.id) { eight.add(o); flying++; const d = o.pos.distanceTo(f.position); if (d < nearest) [near, nearest] = [o, d]; } });
        went ||= flying > 0;
        if (went) ship.attacks.rest = 99;
        if (went && !flying) break;
        if (ship.attacks[one ? 'breach' : 'salvo'].phase !== null) warned += DT;
        const pace = { throttle: 1, fire: false }, close = near && nearest < NEAR * (SPEED + 30);
        if (pilot === 'turns' && close) aim.copy(NOSE).applyQuaternion(f.quaternion).applyAxisAngle(axis, 1.2);
        if (pilot === 'shoots' && warned > SEES) {
          const seen = Boolean(near && leadTarget(f.position, near.pos, err.copy(near.vel).sub(f.velocity), BOLT, off));
          if (!seen) off.copy(ship.flight.position);
          off.sub(f.position);
          pace.fire = seen && off.length() < BOLT * boltLife && up.copy(NOSE).applyQuaternion(f.quaternion).angleTo(off) < (HAND.cone * Math.PI) / 180;
          aim.copy(aims(sim, off.normalize()));
        }
        if (pilot === 'flares' && close && !flared) { pace.modules = [true]; flared = true; }
        const keys = controls(sim, pace);
        keys.aimDir.copy(aim);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0; ship.dmg.hull = ship.dmg.hullMax;
        ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0);
        sim.step(DT, keys);
        sim.drainEvents();
        lost += (me.dmg.hullMax - me.dmg.hull) / sim.difficulty.damage;
      }
      if (!went) { never++; continue; }
      hurt += lost > 0.5; harm += lost; most = Math.max(most, lost); struck += Math.round(lost / (MOST / COUNT));
    }
    const shots = SHOTS - never;
    console.log(`${pilot.padEnd(9)} ${shots} salvos, ${hurt} hurt him, ${(struck / shots).toFixed(1)} of the ${COUNT} struck, harm ${(harm / shots).toFixed(1)}, ${most.toFixed(1)} at most, ${(down / shots).toFixed(1)} brought down${never ? `; ${never} never went` : ''}`);
  }
}
/** `sent` missiles of his at the ship from `near` to `far` off it, `SHOTS` tries of each pilot: a row each. */
function turnbacks(what, sent, near, far) {
  for (const pilot of ['straight', 'turns', 'flares']) {
    const rng = createRng(7).fork(`turnback ${what} ${pilot}`), some = (out) => out.set(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5).normalize();
    let turned = 0, struck = 0, hurt = 0, harm = 0;
    for (let n = 0; n < SHOTS; n++) {
      sim.ordnance.forEachActive((o) => { o.active = false; });
      for (const p of ship.pieces.list) { p.hurt = 0; p.off = false; } // (a try's own missiles may take the dish)
      Object.assign(ship.attacks, { now: null, rest: Infinity }); Object.assign(ship.attacks.turnback, { phase: null, missile: null, wait: 0 });
      f.position.copy(home).addScaledVector(some(off), near + (far - near) * rng.next());
      for (let i = 0; i < sent; i++) { // (the plain missile's own flight)
        const pos = f.position.clone().addScaledVector(off, -8).addScaledVector(up.copy(some(err)).cross(off).normalize(), 3 * i);
        sim.ordnance.spawn({ kind: 'missile', pos, vel: off.clone().multiplyScalar(-145), speed: 145, turnRate: 2, life: 8, damage: 40, target: ship, targetId: ship.id, owner: 'player', source: me.id, side: me.side });
      }
      some(aim); axis.copy(some(err)).cross(aim).normalize();
      f.quaternion.setFromUnitVectors(NOSE, aim); f.velocity.copy(aim).multiplyScalar(60); f.throttle = 1;
      for (const m of me.modules) m.cooldown = 0;
      let lost = 0, back = false, flared = false;
      for (let t = 0; t < 20; t += DT) {
        let nearest = Infinity, flying = 0;
        sim.ordnance.forEachActive((o) => { if (o.kind !== 'missile') return; flying++; if (o.turned) nearest = Math.min(nearest, o.pos.distanceTo(f.position)); });
        if (!flying) break;
        const close = nearest < NEAR * (SALVO.speed + 30), pace = { throttle: 1, fire: false };
        if (pilot === 'turns' && close) aim.copy(NOSE).applyQuaternion(f.quaternion).applyAxisAngle(axis, 1.2);
        if (pilot === 'flares' && close && !flared) { pace.modules = [true]; flared = true; }
        const keys = controls(sim, pace);
        keys.aimDir.copy(aim);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0; ship.dmg.hull = ship.dmg.hullMax; ship.dmg.shield = 0;
        ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0);
        sim.step(DT, keys);
        for (const e of sim.drainEvents()) { back ||= e.type === 'missileTurned'; struck += e.type === 'ordnanceHit' && e.targetId === ship.id; }
        lost += (me.dmg.hullMax - me.dmg.hull) / sim.difficulty.damage;
      }
      turned += back; hurt += lost > 0.5; harm += lost;
    }
    console.log(`${what}, ${pilot.padEnd(9)} ${SHOTS} tries: one turned in ${turned}, ${(struck / SHOTS).toFixed(2)} struck the ship; of the turned ${hurt} struck him, ${(harm / (hurt || 1)).toFixed(1)} each (${TURNBACK.most} at most)`);
  }
}
if (arg('attack') === 'turnback') {
  turnbacks('one from 180 on', 1, 180, 500);
  turnbacks('two from 180 on', 2, 180, 500);
  turnbacks('one from within 170', 1, 100, 170);
} else salvos();
