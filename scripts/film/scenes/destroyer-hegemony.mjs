// The Hegemony's destroyer as it is met (src/sim/destroyerhegemony.js, hegemonyattacks.js), a fight with it from your seat,
// flown by a scripted hand (as tests/handskit.js's good one): it jumps in and comes on, its railgun, its seismic charge, its great
// missile (answered, then shot down), and the kill from the side whose plates are off. For a change to any of those.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../../../src/core/rng.js';
import { rightOf, upOf } from '../../../src/sim/flight.js';
import { seedFor } from '../../../src/gen/scene.js';
import { leadTarget } from '../../../src/sim/ai.js';
import { f, inShip, say, sector, sim, sw } from '../kit.js';

const UP = new Vector3(0, 1, 0), NOSE = new Vector3(0, 0, -1), RAIL = 1400;
const look = new Quaternion(), want = new Vector3(), lead = new Vector3(), above = new Vector3();
let c, hand, aim, n, home, turned, marks;

/** A hand's aim, which wanders about where he wants to point and trails it: tests/handskit.js `handAim`, which a page cannot load. */
function handAim(seed, wander = 0.5, lag = 0.06) {
  const rng = createRng(seed).fork('hands'), phase = Array.from({ length: 4 }, () => rng.range(0, Math.PI * 2));
  const way = new Vector3(), right = new Vector3(), up = new Vector3();
  return (to) => {
    const { quaternion } = sim.player.flight, t = sim.time, astray = (a, b, i) => Math.tan((wander * Math.PI) / 180 * (Math.sin(a * t + phase[i]) + Math.sin(b * t + phase[i + 1])) / 2);
    to.addScaledVector(rightOf(quaternion, right), astray(1.7, 0.6, 0)).addScaledVector(upOf(quaternion, up), astray(1.3, 0.8, 2)).normalize();
    if (!way.lengthSq()) way.copy(NOSE).applyQuaternion(quaternion);
    return way.lerp(to, 1 - Math.exp(-1 / 60 / lag)).normalize();
  };
}

/** A point of its frame, in the world. */
const of = (x, y, z) => new Vector3(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
/** Nobody else about, and its small guns as `guns` says. */
const alone = (guns = true) => {
  for (const e of sim.enemies) if (e.alive && e !== c && !e.friendly) e.alive = false;
  if (c && !guns) c.small.left.fill(99);
};
/** An ordinary sector, empty, you in your ship with the rail driver. */
function field(seed = 7) {
  inShip('wayfarer', { primary: 'rail', side: 'compact' });
  sector(6, { cruiserMet: true, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor('corona', 4242) });
  sim.killAllEnemies();
  sw.advance(1);
  c = null; n = 0; marks = {};
  hand = handAim(seed);
}
const bring = (pos, quat) => {
  c = sim.spawnEnemy('destroyerhegemony', pos, quat, { side: 'hegemony' });
  sim.warpIn(c);
};
/** It in, `x y z` of its frame from you at the start, done arriving, and holding its attacks. */
function met(x, y, z, seed) {
  field(seed);
  const q = f.quaternion.clone().multiply(new Quaternion(0, 1, 0, 0));
  bring(f.position.clone().addScaledVector(NOSE.clone().applyQuaternion(f.quaternion), 800), q);
  c.arrival = 0;
  c.attacks.rest = 99;
  alone(false);
  f.position.copy(of(x, y, z));
  point(c.flight.position);
  aim = c.flight.position.clone().sub(f.position).normalize();
}
function point(to) {
  look.setFromRotationMatrix(new (sw.gfx.camera.matrix.constructor)().lookAt(f.position, to, UP));
  f.quaternion.copy(look); sw.aim.reset(look); f.velocity.copy(NOSE).applyQuaternion(look).multiplyScalar(55);
}
/** One frame of the hand: it eases its mind toward `to` (a point) at `rate`, the ship following by its own flight. */
function pilot(to, { throttle = 0.5, fire = false, rate = 0.08 } = {}) {
  aim.lerp(want.copy(to).sub(f.position).normalize(), rate).normalize();
  const way = hand(want.copy(aim));
  look.setFromRotationMatrix(new (sw.gfx.camera.matrix.constructor)().lookAt(f.position, lead.copy(f.position).add(way), UP));
  sw.aim.reset(look);
  f.throttle = throttle;
  sw.input.fire = fire;
}
/** It starts the attack that is not `last`, now. */
const attack = (last) => { const a = c.attacks; a.last = last; a.now = null; a.rest = 0; c.turns.end(c.id, -99); };
const missiles = () => { let big = null, six = []; sim.ordnance.forEachActive((o) => { if (o.source !== c.id) return; if (o.big) big = o; else six.push(o); }); return { big, six }; };
/** A point as far off as `p` but under it, so that `p` shows above your ship and not behind it. */
const under = (p) => p.clone().addScaledVector(upOf(f.quaternion, above), -0.12 * p.distanceTo(f.position));
/** The seat, or else the film's own eye. */
function seat(scene, on) {
  scene.seat = on;
  document.body.dataset.film = on ? 'on' : '';
}

/** Where it is to jump in: ahead of you, shown side on. */
const ARRIVES = {
  words: "The Hegemony's destroyer jumps in", seconds: 3.4, rigid: true, fov: 46,
  set() {
    field();
    turned = f.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(UP, Math.PI * 0.72));
    home = f.position.clone().addScaledVector(NOSE.clone().applyQuaternion(f.quaternion), 800);
  },
  fly() {
    if (n++ === 24) { bring(home.clone(), turned.clone()); c.attacks.rest = 99; }
    alone(false);
    f.velocity.set(0, 0, 0);
  },
  eye: () => new Vector3(145, 40, -60).applyQuaternion(turned).add(home),
  at: () => (c ? c.flight.position.clone() : home.clone()),
};

const COMES = {
  words: 'It comes on, nose to you', seconds: 4.4, seat: true,
  set() { met(45, 20, -235); },
  fly() { alone(); c.attacks.rest = 99; pilot(of(-10, 0, 0), { throttle: 0.55 }); },
};

const RAILS = {
  words: 'Railgun: the muzzle opens and lays its lane. Get off it', seconds: 7.4, seat: true,
  set() { met(0, 16, -280); c.attacks.rest = 0.6; c.attacks.last = 'missile'; c.attacks.now = null; c.turns.end(c.id, -99); },
  fly() {
    alone(false);
    const { lane, now } = c.attacks;
    if (lane.phase === 'hold') marks.held = (marks.held ?? 0) + 1;
    if (lane.phase === 'wait' || lane.phase === 'burn') marks.shot = (marks.shot ?? 0) + 1;
    if (now === null && marks.shot) c.attacks.rest = 99;
    if (!marks.held) pilot(of(0, 4, -55), { throttle: 0.35 });
    else if (!marks.shot || marks.shot < 30) pilot(of(marks.held > 14 ? 110 : 0, 12, -55), { throttle: 0.6, rate: 0.12 });
    else pilot(lane.from.clone().addScaledVector(lane.dir, 50), { throttle: 0.15, rate: 0.08 });
  },
};

const CHARGES = {
  words: 'A charge off its stern: silence, then the ring. Climb over it', seconds: 6.6, seat: true,
  set() { met(0, 18, 235); c.attacks.charge.behind = 5; attack('missile'); },
  fly() {
    alone(false);
    const q = c.attacks.charge;
    if (q.phase === null && marks.lit) c.attacks.rest = 99;
    else if (q.phase !== null) marks.lit = (marks.lit ?? 0) + 1;
    if (marks.lit < 60) { q.behind = 5; pilot(of(0, 4, 40), { throttle: 0.45 }); }
    else if (q.phase === 'roll' || q.phase === 'hush' || (q.phase === 'ring' && q.r < q.at.distanceTo(f.position) + 12)) {
      pilot(lead.copy(c.flight.position).addScaledVector(q.up, 95).clone(), { throttle: 0.75, rate: 0.1 });
    } else pilot(of(0, 25, 30), { throttle: 0, rate: 0.05 });
  },
};

const SIX = {
  words: 'The great missile opens into six. Turn hard', seconds: 8, seat: true,
  set() { met(0, 12, -640); attack('railgun'); },
  fly() {
    alone(false);
    const { big, six } = missiles();
    if (six.length) marks.six = (marks.six ?? 0) + 1;
    if (c.attacks.now === 'missile') marks.began = true; else if (marks.began) c.attacks.rest = 99;
    if (!marks.six) pilot(under(big ? big.pos : c.flight.position), { throttle: 0.3 });
    else if (marks.six > 45 && marks.six < 150) pilot(of(110, 45, -420), { throttle: 1, rate: 0.14 });
    else pilot(under(c.flight.position), { throttle: 0.35, rate: 0.05 });
  },
};

const DOWN = {
  words: 'Or shoot it down before it opens', seconds: 5.8, seat: true,
  set() { met(0, 12, -700); attack('railgun'); },
  fly() {
    alone(false);
    const { big } = missiles();
    if (c.attacks.now === 'missile') marks.began = true; else if (marks.began) c.attacks.rest = 99;
    if (!big) return pilot(marks.seen ?? of(0, -18, -25), { throttle: 0.25 });
    leadTarget(f.position, big.pos, big.vel.clone().sub(f.velocity), RAIL, lead);
    marks.seen = big.pos.clone();
    const to = lead.clone(), on = NOSE.clone().applyQuaternion(f.quaternion).angleTo(to.clone().sub(f.position));
    pilot(to, { throttle: 0.25, fire: big.pos.distanceTo(f.position) < 340 && on < 0.012, rate: 0.16 });
  },
};

const KILL = {
  words: 'Heavy hits throw its plates off', seconds: 10.2, seat: true, rigid: true, fov: 52,
  set() {
    seat(KILL, true);
    met(265, 30, 30);
    c.dmg.shield = 0;
  },
  fly() {
    alone(false);
    c.attacks.rest = 99;
    if (c.alive) {
      const off = c.plates.filter((p) => p.side === 'r' && p.off).length;
      if (off < 2) c.dmg.shield = 0;
      else if (!marks.bare) { marks.bare = n; c.dmg.shield = 0; c.dmg.hull = 150; say('Kill it through the bare side'); }
      const to = of(17, 2, off === 0 ? 9 : off === 1 ? 19 : 14), on = NOSE.clone().applyQuaternion(f.quaternion).angleTo(to.clone().sub(f.position));
      const ready = n > 42 && (off < 2 || n > marks.bare + 66);
      pilot(to, { throttle: 0, fire: ready && on < 0.015 && n % 48 < 8, rate: 0.12 });
    } else {
      marks.dead ??= n;
      if (n - marks.dead > 75) { seat(KILL, false); say('It breaks in two'); sw.input.fire = false; f.velocity.set(0, 0, 0); } else pilot(marks.at, { throttle: 0 });
    }
    if (c.alive) { marks.at = c.flight.position.clone(); home = marks.at; turned = c.flight.quaternion.clone(); }
    n++;
  },
  eye: () => new Vector3(165, 62, -105).applyQuaternion(turned).add(home),
  at: () => home.clone(),
};

export const SCENES = { arrives: ARRIVES, comes: COMES, railgun: RAILS, charge: CHARGES, missile: SIX, shotdown: DOWN, kill: KILL };
