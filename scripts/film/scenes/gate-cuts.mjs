// The Gate's third stage (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, attacks 8 to 10 and "Leave nobody outside"): each of its
// attacks from aside, with what is safe and you marked, then from the pilot's seat; and a horn shot off it that flies home.
//
//   npm run film -- gate-cuts <out>
import { Quaternion, Vector3 } from 'three';
import { CUT, FIRE, cutArm, fanBack } from '../../../src/sim/gateshapes.js';
import { STRAY } from '../../../src/sim/gatestray.js';
import { SAFE, act, aside, b, over, put, ringOf, seat } from './gate-attacks.mjs';
import { boss, cam, f, inShip, label, outline, overlay, point, sim, steer, sw } from '../kit.js';
import { inFire } from '../../../tests/gateout.js';

const _way = new Vector3();
Object.assign(SAFE, {
  /** Between the fan they are at the back of and the spoke behind it. */
  cartwheel: () => {
    const on = (r, q) => [r * Math.cos(q), r * Math.sin(q), -FIRE.wheel.ahead], back = (r) => fanBack(spoke(), r);
    const rs = [580, 700, 820, 940, 1060], open = 0.62;
    return { line: [...rs.map((r) => on(r, back(r) - 0.06)), ...rs.toReversed().map((r) => on(r, back(r) - open)), on(580, back(580) - 0.06)], at: on(700, back(700) - open / 2) };
  },
  rope: () => ({ line: ringOf(FIRE.rope.waist - 60, -(act.fire.deep ?? 1000)), at: [0, 0, -(act.fire.deep ?? 1000)] }),
  /** Off the sheet, to the side they are on. */
  cuts: (t, p) => {
    const far = p.length(), side = Math.sign(Math.asin(p.y / far) - CUT.dish) || 1, a = Math.atan2(p.x, -p.z), n = [-Math.sin(CUT.dish) * Math.sin(a), Math.cos(CUT.dish), Math.sin(CUT.dish) * Math.cos(a)];
    cutArm(a, _way).multiplyScalar(far);
    const at = [_way.x + side * 130 * n[0], _way.y + side * 130 * n[1], _way.z + side * 130 * n[2]], x = [Math.cos(a), 0, Math.sin(a)], z = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
    return { line: Array.from({ length: 33 }, (_, k) => { const q = k * Math.PI / 16; return at.map((c, i) => c + 75 * (Math.cos(q) * x[i] + Math.sin(q) * z[i])); }), at };
  },
});
/** The spoke whose fan they are at the back of. */
const spoke = () => [0, 1, 2, 3, 4, 5].reduce((n, i) => (Math.abs(fanBack(i, 660) - act.round) < Math.abs(fanBack(n, 660) - act.round) ? i : n), 0);

const WHEEL = 'THE CARTWHEEL: the whole star rolls over you. Go through between two spokes', ROPE = 'THE ROPE: six beams wring tight round you. Stay in the middle', CUTS = 'THE CUTS: its horns slash, and what they cut burns on. Get out of the line';
let horn = null, cut = null, side = 1;
const _eye = new Vector3(), _at = new Vector3(), _off = new Vector3(), stood = new Quaternion();
/** Over the sheet of the cut that is coming, on the side you get out to: the horn, its line, what it leaves and you are all in the picture. */
const beside = {
  set() { cut = null; this.eye(1); },
  eye(u, ease = 0.06) {
    if (cut !== act.fire) {
      const p = inFire(act.fire, f.position.clone().addScaledVector(f.velocity, 0.5)), far = p.length();
      side = Math.sign(Math.asin(p.y / far) - CUT.dish) || 1;
      if (cut === null) ease = 1;
      cut = act.fire;
    }
    _off.copy(f.position).sub(b.flight.position).normalize().multiplyScalar(430);
    _way.set(0, Math.cos(CUT.dish), Math.sin(CUT.dish)).applyQuaternion(cut.turn).multiplyScalar(side * 330);
    _eye.lerp(_off.add(_way).add(f.position), ease);
    _at.copy(b.flight.position).lerp(f.position, 0.8);
    return _eye;
  },
  at: () => _at,
};
/** You are in the middle of the rope, on the far side of its waist from the Gate, so that all six beams go by round you. */
const within = (scene) => ({ ...scene, set() {
  scene.set();
  f.position.copy(put([0, 0, -act.fire.deep - 560]));
  f.velocity.set(0, 0, 0);
  point(b.flight.position);
  sw.advance(1 / 60);
}, fly() { b.ai.rest = 9; steer(b.flight.position, 0.1); f.throttle = 0.1; } });
/** It unfolds before you, its hull worn to its third stage's mark. */
function unfolds() {
  inShip('wayfarer', { primary: 'pulse' });
  boss('greatgate', { n: 12, ahead: 1500, sectorSeed: 6562 });
  sim.phase = 'boss';
  for (const rock of sim.asteroids) rock.pos.y -= 9000;
  for (const e of [sim.boss, ...sim.boss.parts]) e.arrival = 0;
  sim.wearGate(2, true);
  sim.boss.ai.rest = 1e9;
  point(sim.boss.flight.position);
  sw.advance(0.5);
  sim.wearGate(3);
}
/** A horn of it just shot off, you beside it. */
function shotOff() {
  inShip('wayfarer', { primary: 'pulse' });
  boss('greatgate', { n: 12, ahead: 1500, sectorSeed: 6562 });
  sim.phase = 'boss';
  for (const rock of sim.asteroids) rock.pos.y -= 9000;
  for (const e of [sim.boss, ...sim.boss.parts]) e.arrival = 0;
  sim.wearGate(3, true);
  sim.boss.ai.rest = 1e9;
  point(sim.boss.flight.position);
  sw.advance(0.5);
  const n = sim.boss.parts.findIndex((p) => p.role === 'gatehorn');
  horn = sim.boss.ai.gaps[n];
  stood.copy(sim.boss.flight.quaternion);
  sim.boss.flight.velocity.setScalar(0); // it stands, its face to you, and rolls: the horn's way is the one thing to see
  const face = new Vector3(0, 0, -1).applyQuaternion(stood);
  sim.boss.ai.fly.hold = { way: face, face, pace: 0, spin: 0.25 };
  sim.boss.parts[n].dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: sim.boss.parts[n].flight.position.clone().add(new Vector3(0, 0, 60)), vel: new Vector3(0, 0, -600), damage: 1e5, owner: 'player', life: 1, radius: 30 });
}
/** The horn ringed and named, on its way and as it sits again. */
function marked() {
  const p = sim.boss.parts[sim.boss.ai.gaps.indexOf(horn)];
  if (!p?.alive) return;
  const at = p.flight.position, across = new Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new Vector3(0, 1, 0).applyQuaternion(cam.quaternion), on = (a, r) => at.clone().addScaledVector(across, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).toArray();
  outline(Array.from({ length: 33 }, (_, k) => on(k * Math.PI / 16, 210)), { colour: '#7fe0ff', wide: 4, dash: [12, 8] });
  label(horn.stray ? 'THE HORN' : 'HOME', on(Math.PI / 2, 250), '#7fe0ff');
}
export const SCENES = {
  unfolds: { words: 'Stage 3: its horns and its warships swing right out', seconds: 8.5, seat: true, top: 92, set: unfolds, fly: () => { steer(sim.boss.flight.position, 0.1); f.throttle = 0; } },
  cuts: aside('cuts', 3, CUTS, 5, [[900, 1000, 500], [0, 120, -420]], { far: 1140, later: FIRE.cut.warns - 0.5, from: 0.2 }),
  cutsby: over('cuts', 3, CUTS, 6.4, beside, { far: 1140, later: 0.3, from: 0.4 }),
  cartwheel: aside('cartwheel', 3, WHEEL, 3.2, [[1500, 900, -2300], [0, 0, -500]], { far: 1500, later: 1.3, from: 0.3 }),
  cartwheelseat: seat('cartwheel', 3, WHEEL, 4.8, { far: 1500, later: 0.3, from: 0.3, lean: 1.2 }),
  rope: aside('rope', 3, ROPE, 4.4, [[-1900, -1000, -2700], [0, 0, -800]], { far: 1170, later: 1.2, from: 0.5 }),
  ropeseat: within(seat('rope', 3, ROPE, 5.4, { far: 1170, later: 0.6, from: null })),
  stray: { words: 'A horn shot off drifts, lights its engines and flies home', seconds: 9, fov: 60, rigid: true,
    set: () => {
      shotOff();
      for (let k = 0; k < 400 && (horn.stray?.t ?? 0) < STRAY.drifts - 2; k++) sw.advance(1 / 30);
      if (!horn.stray) throw new Error('no horn off it');
      _at.copy(horn.stray.at);
      overlay(marked);
    },
    fly: () => { sim.boss.ai.rest = 1e9; f.throttle = 0; },
    eye: () => _eye.copy(sim.boss.flight.position).add(_way.set(500, 420, -1750).applyQuaternion(stood)),
    at: () => _off.copy(sim.boss.flight.position).lerp(horn.stray?.at ?? _at, 0.25) },
};
