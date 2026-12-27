// The Ghost's phase jump (src/sim/ghostfight.js JUMP): from the pilot's seat, pinned until it jumps and turned on as it lands;
// from outside, its lights running in and the light it comes out of; one jump broken by a hard hit; and one it has no boost for.
// You fly and fire yourself; the moment it has had enough is the film's.
//
//   npm run film -- ghost-jump <out>
import { boss, f, inShip, nose, point, say, sim, slow, steer, sw, v } from '../kit.js';

let g, t, seen, side, look;
const at = () => g.flight.position;
const its = (x, y, z) => v(x, y, z).applyQuaternion(g.flight.quaternion).add(at());
/** Your ship's own way, `[right, up, back]`, from where you are. */
const mine = (x, y, z) => v(x, y, z).applyQuaternion(f.quaternion).add(f.position);

/** A Ghost in its second phase `ahead` of you in open space, running from you, `more` of its mind as given. */
function stage(ahead = 130, more = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('ghost', { n: 8, ahead, sectorSeed: 77 });
  for (const e of sim.enemies) if (e.mount?.host !== sim.boss && e !== sim.boss) e.alive = false;
  g = sim.boss;
  sim.waveIndex = sim.waveTotal; // nobody else comes
  for (const e of [g, ...g.parts]) e.arrival = 0;
  g.phase = 2;
  g.dmg.shield = 0;
  g.dmg.hull = 0.58 * g.dmg.hullMax;
  point(at());
  g.ai.phase = 1;
  sw.advance(1 / 60);
  g.flight.quaternion.copy(f.quaternion);
  g.flight.velocity.copy(nose().multiplyScalar(45));
  g.flight.boost = 100;
  Object.assign(g.ai, { mode: 'run', t: 0, runs: 60, phase: 1, lay: 0, burst: 0, flip: 0, soft: 0, steady: 9, veil: 60, gun: 60, brake: 0, side: 1, ...more });
  g.ai.jump.said = -Infinity;
  t = 0; seen = null; look = null; side = 1;
  sim.invincible = true;
}
/** A frame on: `t` in seconds, your ship after it at `speed`, `ease`d onto it, firing when `fires`. */
function hunt(speed, ease, fires) {
  t += 1 / 60;
  for (const e of sim.enemies) if (e !== g && e.mount?.host !== g) e.alive = false;
  const led = at().clone().addScaledVector(g.flight.velocity, at().distanceTo(f.position) / 440).addScaledVector(f.velocity, -at().distanceTo(f.position) / 440);
  steer(led, ease);
  f.velocity.lerp(nose().multiplyScalar(speed), 0.05);
  sw.input.fire = fires && nose().angleTo(led.sub(f.position)) < 0.15;
  g.dmg.hull = Math.max(g.dmg.hull, 0.45 * g.dmg.hullMax);
}
/** It has had enough of your fire. */
const enough = () => { g.ai.pin.hits.fill(0.02 * g.dmg.hullMax); Object.assign(g.ai, { soft: 0, veil: 60 }); g.flight.boost = 100; };
/** A heavy round of yours into it. */
const heavy = () => { const dir = at().clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: f.position.clone().addScaledVector(dir, 10), vel: dir.multiplyScalar(700).add(g.flight.velocity), damage: 0.1 * g.dmg.hullMax, owner: 'player', life: 2, radius: 2, kind: 'shell', source: sim.player.id }); };
const jumping = () => g.ai.mode === 'jump';

export const SCENES = {
  pinned: {
    words: 'Hold it under steady fire, and it looks for a way out', seconds: 10, seat: true, set: () => stage(),
    fly() {
      if (t > 3.2 && !seen && g.ai.mode === 'run') enough();
      if (jumping() && seen === null) { seen = false; say('Its lights run in: it is about to jump'); }
      if (seen === false && !jumping()) { seen = t; say('It is out beside you, slow and soft. Turn on it!'); }
      if (seen && t - seen > 2.6) say('');
      hunt(45, seen && t - seen < 0.35 ? 0 : 0.1, true);
    },
  },
  lights: {
    words: 'The warning: 0.7 seconds, its lights running in to the middle', seconds: 6, rigid: true, set: () => { stage(120, { side: 1 }); },
    fly() { if (t > 1 && !seen) { seen = true; enough(); } if (jumping()) slow(0.22); hunt(45, 0.2, t < 1.2); },
    eye: () => its(34, 15, 30), at,
  },
  comes: {
    words: 'A light opens where it will come out', seconds: 7.5, rigid: true, set: () => { stage(130); },
    fly() {
      if (t > 0.6 && !seen) { seen = true; enough(); }
      if (jumping()) { side = Math.sign(g.ai.jump.at.clone().sub(f.position).dot(v(1, 0, 0).applyQuaternion(f.quaternion))) || 1; look ??= g.ai.jump.at.clone(); slow(0.3); } else if (look) { slow(0.55); say('The same jump as your own'); }
      hunt(45, look && !jumping() ? 0.03 : 0.2, !look);
    },
    eye: () => (look ? look.clone().sub(f.position).multiplyScalar(0.12).add(f.position).add(v(0, 24, 0)) : mine(-side * 45, 26, 40)), at: () => look ?? at(),
  },
  broken: {
    words: 'Hit it hard in that moment and the jump breaks', seconds: 7.5, seat: true, set: () => stage(110),
    fly() {
      if (t > 2 && !seen && g.ai.mode === 'run') { enough(); }
      if (jumping() && !seen) { seen = t; slow(0.4); }
      if (seen && !look && t - seen > 0.25) { look = true; heavy(); }
      if (look && g.stun > 0) { slow(1); say('It stays where it is, stunned, then soft'); }
      hunt(45, 0.12, true);
    },
  },
  dry: {
    words: 'On your tail it burns its boost to stay with your turns', seconds: 6, rigid: true,
    set() {
      stage(200);
      g.flight.position.copy(mine(0, 20, 100)); g.flight.quaternion.copy(f.quaternion); g.flight.velocity.copy(nose().multiplyScalar(60)); g.flight.boost = 80;
      Object.assign(g.ai, { mode: 'chase', t: 0, gun: 1, soft: 0 });
      Object.assign(g.ai.tail, { rest: 0, near: false, lost: 0, slow: 0, work: 0 });
      g.ai.tail.way.copy(nose());
    },
    fly() { t += 1 / 60; const a = 1.1 * t; point(f.position.clone().add(v(Math.sin(a), 0.25 * Math.sin(a * 0.7), -Math.cos(a)))); f.velocity.lerp(nose().multiplyScalar(60), 0.08); },
    eye: () => f.position.clone().add(at()).multiplyScalar(0.5).add(v(30, 95, 60)), at: () => f.position.clone().lerp(at(), 0.7).add(v(0, -12, 0)),
  },
  empty: {
    words: 'Its tank empty, it cannot jump: it is yours', seconds: 6.5, seat: true, set: () => stage(130, { steady: 9 }),
    fly() { g.flight.boost = Math.min(g.flight.boost, 30); g.ai.pin.hits.fill(0.02 * g.dmg.hullMax); hunt(45, 0.12, true); if (t > 4.5) say(''); },
  },
};
