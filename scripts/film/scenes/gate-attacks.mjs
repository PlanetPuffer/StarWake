// The Gate's first seven attacks (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, stages 1 and 2), each its sign and its fire
// from the pilot's seat, HUD and all, flown by somebody who takes most of the ways out and is hit now and then.
//
//   npm run film -- gate-attacks <out>
import { WAYS_OUT } from '../../../tests/gateout.js';
import { boss, f, inShip, nose, point, sim, steer, sw, v } from '../kit.js';

let b, act, t;
/** Nobody else comes; you are hurt as you would be, and never die. */
function hold() {
  for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false;
  const d = sim.player.dmg;
  if (d.hull < 0.3 * d.hullMax) d.hull = 0.3 * d.hullMax;
  b.ai.rest = Math.max(b.ai.rest, 1);
}
/** It is in, in stage `stage`, `far` ahead of you, and at `what` (`form` of the barrel; `chains`: its other form after it) till its sign is `later` seconds old. */
function meet(what, stage, { far = 900, form = '', chains = false, later = 0.1, seed = 6562 } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('greatgate', { n: 12, ahead: far, sectorSeed: seed });
  b = sim.boss;
  sim.invincible = false;
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) rock.pos.y -= 9000; // nothing between you and it
  for (const e of [b, ...b.parts]) e.arrival = 0;
  if (stage > 1) sim.wearGate(stage, true);
  point(b.flight.position);
  b.flight.quaternion.copy(f.quaternion).multiply(f.quaternion.clone().set(0, 1, 0, 0));
  f.velocity.copy(nose()).multiplyScalar(40);
  Object.assign(b.ai, { next: what, filled: form === 'filled', rest: 0 });
  for (let k = 0; k < 900; k++) {
    act = b.ai.act;
    if (act?.fire && act.fire.t >= later) break;
    hold();
    if (!act) Object.assign(b.ai, { next: what, rest: 0 });
    steer(b.flight.position, 0.1);
    f.throttle = 0.3;
    sw.advance(1 / 20);
  }
  if (!act?.fire) throw new Error(`no ${what}`);
  act.chains = chains;
  t = 0;
}
/** You: its way out from `from` seconds into the scene (never: null), at its eye and firing till then and once you are out. */
const flown = (what, from) => () => {
  t += 1 / 60;
  hold();
  const live = b.ai.fire.includes(act.fire), way = from !== null && t > from && live ? WAYS_OUT[what](sim, b, act) : null, on = way && way.length() > 0.3;
  // (the way out is flown half turned to it, so that what it does is on the screen)
  if (on) steer(way.normalize().addScaledVector(b.flight.position.clone().sub(f.position).normalize(), 0.75).multiplyScalar(300).add(f.position), 0.1); else steer(b.flight.position, 0.06);
  f.throttle = on ? 1 : 0.35;
  sw.input.fire = !on;
};
const attack = (what, stage, words, seconds, from, more) => ({ words, seconds, seat: true, set: () => meet(what, stage, more), fly: flown(what, from) });

export const SCENES = {
  wall: attack('wall', 1, 'THE WALL: be in the slice that stays open', 5, 0.5),
  pinwheel: attack('pinwheel', 1, 'THE PINWHEEL: out of its plane', 5.5, 0.5),
  lid: attack('lid', 1, 'THE LID: out under its hem', 7, 0.5, { far: 720, later: 0.4 }),
  hollow: attack('barrel', 2, 'THE BARREL, hollow: get inside. Then its eye fills: get out', 11, 0.5, { chains: true, form: 'hollow' }),
  door: attack('door', 2, 'THE DOOR: through it', 5.5, 0.4, { far: 1000 }),
  oldwar: attack('oldwar', 2, 'THE OLD WAR: keep between its ships', 6.5, 0.6),
  slot: attack('slot', 2, 'THE SLOT: fly it', 5.5, 0.4),
  hit: attack('wall', 2, 'Too slow, and the wall has you', 4.2, null),
};
