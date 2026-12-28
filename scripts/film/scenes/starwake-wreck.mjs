// The last duel's first place, the breaking wreck (src/sim/starwakewreck.js), from the seat: the dead Gate's pieces come round you,
// the Starwake sews two of them together with you between, its wound closes and a hit holds it, and it tears the jump open. For a change to that place.
import * as WAYS from '../../../src/sim/starwakewreck.js';
import { LAST_BOSS_MIX, STARWAKE_SEED } from '../../../src/sim/storycard.js';
import { cam, f, inShip, nose, sector, sim, slow, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
let foe, wreck, out = null;
/** The duel `t` seconds in, flown after it, with `left` of its hull. */
function duel(t, { left = 0.9 } = {}) {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  out = null;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: STARWAKE_SEED, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0 } });
  sim.invincible = true;
  ({ foe } = sim.starwake);
  ({ wreck } = sim.starwake);
  for (let s = 0; s < t; s += 1 / 60) { after(false); sw.advance(1 / 60); }
  foe.dmg.hull = left * foe.dmg.hullMax;
}
/** The Gate you fight, in its last stage, dying as the scene begins; the duel waits. */
function gateDies() {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: STARWAKE_SEED, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: LAST_BOSS_MIX });
  sim.invincible = true;
  sw.advance(1);
  const boss = sim.spawnBoss(nose().multiplyScalar(1300).add(f.position), 'greatgate');
  for (let t = 0; t < 60 && (boss.arrival > 0 || boss.phase < 5 || boss.ai.change !== null); t += 1 / 10) { if (boss.arrival === 0 && boss.ai.change === null) sim.wearGate(boss.phase + 1); steer(boss.flight.position, 1); f.velocity.set(0, 0, 0); sw.advance(1 / 10); }
  boss.ai.whole = 'done';
  ({ foe } = sim.starwake);
  sim.killAllEnemies();
}
/** You drift on, looking at it, till the Starwake comes; then you go for it, the dead Gate's pieces held in the picture with it. */
function meetIt() {
  if (sim.starwake.waits) { steer(sim.gateWreck.flight.position, 0.05); f.throttle = 0.25; return; }
  ({ wreck } = sim.starwake);
  const at = foe.flight.position.clone().lerp(wreck.at, 0.25);
  steer(at, 0.12);
  f.throttle = 0.35;
}
/** After it as a good hand flies, off what lies in the way. */
function after(fire = true, ease = 0.06, throttle = 0.6) {
  const { target, lead, hasLead } = sim.player, at = target === foe && hasLead ? lead : foe.flight.position;
  steer(at, ease);
  f.throttle = throttle;
  sw.input.fire = fire && at.clone().sub(f.position).angleTo(nose()) < 0.16 && !foe.hidden;
}
/** You in the middle of its gap `i`, along it, and the needle due. */
function between(i) {
  duel(6);
  const { GAPS } = WAYS, g = GAPS[i], p = wreck.pieces.find((q) => q.corner === g.a), q = wreck.pieces.find((o) => o.corner === g.b), mid = p.home.clone().add(q.home).multiplyScalar(0.5).setComponent(g.across, 0), along = v(0, 0, 0).setComponent(g.along, 1);
  const way = along.clone().multiplyScalar(mid.getComponent(g.along) > 0 ? -1 : 1).applyQuaternion(wreck.turn), up = v(0, 0, 0).setComponent(g.over, 1).applyQuaternion(wreck.turn);
  f.position.copy(mid.applyQuaternion(wreck.turn).add(wreck.at)).addScaledVector(way, -200).addScaledVector(up, -14);
  f.quaternion.setFromRotationMatrix(cam.matrix.clone().lookAt(v(0, 0, 0), way, up));
  sw.aim.reset(f.quaternion);
  f.velocity.copy(way).multiplyScalar(30);
  foe.flight.position.copy(f.position).addScaledVector(way, 130).addScaledVector(up, 30);
  wreck.needle.nextAt = 0;
  out = { way, up };
  const held = f.position.clone(), as = f.quaternion.clone();
  for (let t = 0; t < 12 && wreck.needle.mode === 'none'; t += 1 / 60) { f.position.copy(held); f.quaternion.copy(as); f.velocity.copy(way).multiplyScalar(30); sw.advance(1 / 60); } // it has its other great attack to end first
  if (wreck.needle.mode !== 'sews') throw new Error('it did not sew');
}
/** Up out of the gap, once its thread is white. */
function upOut() {
  const { needle } = wreck, go = needle.mode === 'tight' && needle.t > 0.7;
  f.throttle = go ? 1 : 0.25;
  sw.input.boost = go;
  if (go) steer(f.position.clone().add(out.up.clone().multiplyScalar(80)).addScaledVector(out.way, 25), 0.05);
}
/** Its two knots ahead of you shot out, and on through the end they held. */
function shootOut() {
  const { needle } = wreck, k = needle.knots, last = k.length - 1;
  const ahead = out.way.dot(k.length > 1 ? k[last].at.clone().sub(k[0].at) : out.way) > 0 ? [last, last - 1] : [0, 1];
  const next = k.length === 5 ? ahead.map((i) => k[i]).find((knot) => knot.holds) : null;
  sw.input.fire = Boolean(next) && next.at.clone().sub(f.position).angleTo(nose()) < 0.1;
  if (next) steer(next.at, 0.35);
  else steer(f.position.clone().add(out.way), 0.05);
  f.throttle = k.length === 5 && !next ? 0.9 : 0.25;
}
export const SCENES = {
  gate: { words: 'The Gate dies, and it comes out of its heart', seconds: 12, seat: true, set: gateDies, fly: meetIt },
  fight: { words: 'Among the pieces', seconds: 7, seat: true, set: () => duel(9), fly: () => after(true) },
  needle: { words: 'Needle and thread: up, out of the gap', seconds: 9, seat: true, set: () => between(0), fly: upOut },
  cut: { words: 'Or shoot its knots, and fly out where they held', seconds: 8.5, seat: true, set: () => between(0), fly: shootOut },
  wound: { words: 'Unhurt, its wound closes. Any hit holds it', seconds: 9, seat: true, set: () => { duel(12, { left: 0.86 }); wreck.still = 1.5; wreck.needle.nextAt = Infinity; }, fly: () => after(wreck.mended > 0) },
  leaves: { words: 'It tears the jump open, and you both go in', seconds: 7, seat: true, set: () => duel(14, { left: 0.755 }), fly: () => { if (sim.starwake.wreck?.leaving === null) foe.dmg.hull = 0.75 * foe.dmg.hullMax; after(false); } },
};
