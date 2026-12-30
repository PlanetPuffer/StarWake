// The Storm Fort's last stage: first its chain lightning, run through you and three wingmen; then its Thunderhead, which hangs there to
// the end: the round of its other attacks under it, its great strike, the fort cold and up again, twice in one run; its surge
// under the storm; and its end. The pilot and the wing are flown by this file; the attacks and their times are the game's own.
//
//   npm run film -- storm-fort-more <out> --sound
import { CHAIN } from '../../../src/sim/stormchain.js';
import { clearOf } from '../../../src/sim/stormcloud.js';
import { BUBBLE, ROUNDS } from '../../../src/sim/stormfortfight.js';
import { boss, f, inShip, point, say, sim, steer, sw, v } from '../kit.js';

let g, t, way, turns;
const at = () => g.flight.position;
const cloud = () => g.ai.thunder;

/** The Storm Fort at the end of its second stage, `ahead` of you. */
function stage(ahead, from) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('stormfort', { n: 12, ahead: 700, sectorSeed: 5 });
  g = sim.boss;
  sim.waveIndex = sim.waveTotal; // nobody else comes
  for (const e of [g, ...g.parts]) e.arrival = 0;
  g.phase = 2;
  g.dmg.hull = 0.43 * g.dmg.hullMax;
  sim.invincible = true;
  sim.wing.length = 0;
  f.position.copy(at()).add(from.setLength(ahead));
  point(at());
  f.velocity.copy(v(0, 0, -60).applyQuaternion(f.quaternion));
  sw.advance(1 / 60);
  Object.assign(g.ai, { phase: 2, round: 1, wait: 99 });
  t = 0; way = null; turns = 0;
  alone();
}
/** Its last stage well begun, its hull at `hull`, about to do what is `next` in round `round`. */
function under(ahead, from, round, next, hull) {
  stage(ahead, from);
  const here = f.position.clone();
  g.phase = 3;
  for (let s = 0; s < 4; s += 1 / 60) { sw.advance(1 / 60); f.position.copy(here); }
  g.ai.thunder.strikes.length = 0;
  g.ai.spears.length = 0;
  g.dmg.hull = hull * g.dmg.hullMax;
  g.dmg.staying.seal = 0;
  Object.assign(g.ai, { round, next, wait: 0.4 });
  point(at());
}

/** Nobody else is in it, nor anything they threw. */
function alone() {
  sim.phaseTimer = 99; // nobody else comes
  for (const e of sim.enemies) if (e.mount?.host !== g && e !== g) e.alive = false;
  sim.ordnance.forEachActive((o) => { if (!o.ball && o.owner === 'enemy') o.active = false; });
}
/** How clear `p` is, `till` seconds from now, of what is laid there. */
function roomAt(p, till) {
  let room = 60;
  for (const s of cloud()?.strikes ?? []) if (!s.struck && -s.t < till + 0.5) room = Math.min(room, clearOf(s, p));
  for (const c of g.ai.chains) if (!c.to && c.t > -c.hold - 0.3) room = Math.min(room, p.distanceTo(c.end) - CHAIN.catches);
  for (const b of g.ai.bolts) if (!b.to) room = Math.min(room, p.distanceTo(b.mark) - b.of.width);
  for (const w of g.ai.walls) if (w.t < w.end) {
    const a = w.places[0], b = w.places[3].clone().sub(a), q = p.clone().sub(a), u = Math.min(1.1, Math.max(-0.1, q.dot(b) / b.lengthSq())), off = q.sub(b.multiplyScalar(u));
    room = Math.min(room, Math.max(Math.hypot(off.x, off.z), Math.abs(off.y) - 40));
  }
  const s = g.ai.surge;
  if (s && s.t > -1.6) room = Math.min(room, Math.abs(p.y - at().y) - 70);
  return room;
}
/** Its nose held on the fort, so that what comes stays in the picture, and drifting whichever way is clearest of what is laid, about `far` from its middle and `up` over it. */
function weave(far, up, speed = 75) {
  t += 1 / 60;
  alone();
  const out = f.position.clone().sub(at()), d = out.length(), side = v(0, 1, 0).cross(out).normalize(), rise = out.clone().cross(side).normalize();
  if (turns-- <= 0 || !way) {
    turns = 8;
    const want = out.clone().multiplyScalar((far - d) / (60 * d)).addScaledVector(rise, (up - out.y) / 120).addScaledVector(side, 0.35 * Math.sin(t * 0.35));
    let best = -Infinity;
    for (let k = 0; k <= 16; k++) for (const share of k ? [0.55, 1] : [0]) {
      const go = side.clone().multiplyScalar(share * Math.cos((k * Math.PI) / 8)).addScaledVector(rise, share * Math.sin((k * Math.PI) / 8)).addScaledVector(out, Math.max(-0.5, Math.min(0.5, (far - d) / 100)) / d);
      let room = 60;
      for (const u of [0, 0.3, 0.6, 1, 1.4]) room = Math.min(room, roomAt(f.position.clone().addScaledVector(go, u * speed), u));
      const worth = Math.min(room, 30) * 0.08 + go.dot(want) - 0.25 * share + (way ? 0.6 * go.dot(way) : 0);
      if (worth > best) [best, way] = [worth, go];
    }
  }
  steer(at().clone().add(v(0, 40, 0)), 0.05);
  f.velocity.lerp(way.clone().multiplyScalar(speed), 0.06);
}
/** In at it while it is cold, firing. */
function rush(speed = 150) {
  t += 1 / 60;
  alone();
  way = null;
  steer(at().clone().add(v(0, 25, 0)), 0.09);
  sw.input.fire = g.ai.spent > 0.4;
  f.velocity.lerp(v(0, 0, -(f.position.distanceTo(at()) > BUBBLE.radius + 210 ? speed : 14)).applyQuaternion(f.quaternion), 0.06);
}
/** One step of a pilot in the storm: between its ways, and in at it while it is cold; `least`: the share of its hull it keeps. */
function fly(far, up, least = 0) {
  sw.input.fire = false;
  const stands = g.ai.walls.some((w) => w.t < w.end); // a wall is laid across the way you are going: in at the fort, so that you see it
  if (g.ai.spent > 0 || (stands && g.ai.walls[0].t < 1.2)) rush();
  else weave(stands ? 500 : far, up, stands ? 45 : 75);
  g.dmg.hull = Math.max(g.dmg.hull, least * g.dmg.hullMax);
}
/** The Storm Fort in its second stage, `ahead` of you, about to begin its round; `wing` wingmen with you. */
function early(ahead, wing, from = v(0.1, 0.15, 1)) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('stormfort', { n: 12, ahead: 700, sectorSeed: 5, mix: { kind: 'squadron', role: 'defence', wing } });
  g = sim.boss;
  sim.waveIndex = sim.waveTotal;
  for (const e of [g, ...g.parts, ...sim.wing]) e.arrival = 0;
  g.phase = 2;
  g.dmg.hull = 0.6 * g.dmg.hullMax;
  sim.invincible = true;
  f.position.copy(at()).add(from.setLength(ahead));
  point(at());
  f.velocity.copy(v(0, 0, -40).applyQuaternion(f.quaternion));
  sw.advance(1 / 60);
  Object.assign(g.ai, { phase: 2, round: 1, next: 0, wait: 0.3 });
  t = 0; way = null; turns = 0;
  alone();
}
/** Its round stops at what was begun. */
const once = (begun) => { if (begun) g.ai.wait = 99; };
/** Three wingmen held ahead of where you began, a jump apart from you and each other. */
function chainStage() {
  early(520, 3);
  const me = f.position.clone(), fwd = at().clone().add(v(0, 190, 0)).sub(me).normalize(), right = fwd.clone().cross(v(0, 1, 0)).normalize();
  point(me.clone().add(fwd));
  berths = [[75, -26, 14], [125, 44, 26], [180, -6, 52]].map(([on, side, up]) => me.clone().addScaledVector(fwd, on).addScaledVector(right, side).add(v(0, up, 0)));
  aim = me.clone().addScaledVector(fwd, 200);
  holdWing();
}
/** The pilot and the wing held where the scene wants them. */
function holdWing() {
  f.velocity.set(0, 0, 0);
  sim.wing.forEach((w, i) => {
    w.flight.position.copy(berths[i]);
    w.flight.quaternion.copy(f.quaternion);
    w.flight.velocity.set(0, 0, 0);
  });
}
let berths, aim;

export const SCENES = {
  chain: {
    words: 'Chain lightning: its gas comes for you, then feels on from ship to ship', seconds: 6, seat: true, set: chainStage,
    fly() {
      const c = g.ai.chains[0];
      once(c);
      alone();
      steer(aim, 0.05);
      holdWing();
      if (c?.to) say('Stay at its end and it runs through all of you');
    },
  },
  storm: {
    words: 'Its last stage. It lets go all its gas, and the storm stays to the end', seconds: 31.2, seat: true, set: () => stage(640, v(0.2, 0.2, 1)),
    fly() {
      if (t > 0.7) g.phase = 3;
      const s = cloud(), { ai } = g, first = ai.round === 2, great = s?.strikes.some((x) => x.great && !x.struck);
      if (!s || s.t < 2.6) { weave(620, 110, 30); return; }
      fly(600, 110, 0.2);
      if (ai.spent > 1.2) say(first ? 'Spent: bubble down, coils cold. Rush in!' : 'Cold again. Hit it!');
      else if (ai.spent > 0) say('Its coils light one by one, and the bubble closes');
      else if (great) say(first ? 'Every coil at once: the great strike. Get between its paths' : 'The great strike again, every fifteen seconds');
      else if (first) say('Lightning follows the glowing gas. Fly between the paths');
      else {
        const what = ROUNDS[ai.round].at[Math.max(0, ai.next - 1)][0];
        say(what < 2 ? 'And its other attacks go on under it: a wall…' : what < 5.5 ? '…chain lightning…' : '…bolts, and darts on wires, between the strikes');
      }
    },
  },
  surge: {
    words: 'The surge too: its ring spins up. Go over it or under it', seconds: 6, seat: true, set: () => under(560, v(-0.6, 0.12, 1), 4, 0, 0.12),
    fly() { fly(560, 190, 0.05); },
  },
  end: {
    words: 'Once more…', seconds: 10.5, seat: true, set: () => under(560, v(0.7, 0.2, 1), 4, ROUNDS[4].at.findIndex((a) => a[1] === 'great'), 0.06),
    fly() {
      if (!g.alive) { t += 1 / 60; sw.input.fire = false; steer(at(), 0.05); f.velocity.multiplyScalar(0.97); say('And the storm goes with it'); return; }
      fly(580, 90, g.ai.spent > 0 ? 0 : 0.04);
      if (g.ai.spent > 0) { say('…and while it is cold, finish it'); if (g.ai.spent < 1.5) g.dmg.hull = Math.min(g.dmg.hull, 1); }
    },
  },
};
