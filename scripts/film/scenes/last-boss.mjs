// The Gate, the last boss (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): its five shapes and the changes between them, each
// long one filmed at twice its speed, then the first of its great fires: the wall, and the barrel hollow and filled, from your seat.
//
//   npm run film -- last-boss <out>
import { boss, f, inShip, point, sim, slow, sw, v } from '../kit.js';

let b, at, t;
/** It is in, held still in its stage `stage`, rolling, `far` ahead of you; you `right` of its middle and `up`. */
function meet(stage, { far = 1700, right = 480, up = 420, spin = 0.12, turn = 0.6 } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('greatgate', { n: 6, ahead: 1700, sectorSeed: 6562 });
  b = sim.boss;
  sim.invincible = true;
  b.ai.rest = Infinity; // it attacks nobody
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) rock.pos.y -= 9000; // nothing between you and it…
  const all = sw.gfx.scene.children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false; // …nor any of the sector's hulks
  for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false;
  for (const e of [b, ...b.parts]) e.arrival = 0;
  sim.wearGate(stage, true);
  const away = v(...sim.plan.star.pos).setY(0).normalize().applyAxisAngle(v(0, 1, 0), turn); // its face in the light
  at = away.clone().multiplyScalar(-far / 2); // (each of you well inside the sector's edge)
  b.flight.position.copy(at);
  b.ai.fly.hold = { way: away.clone(), face: away.clone(), pace: 0, spin };
  b.flight.velocity.set(0, 0, 0);
  b.flight.quaternion.setFromUnitVectors(v(0, 0, -1), away);
  f.position.copy(at).addScaledVector(away, far).addScaledVector(v(0, 1, 0).cross(away), right).add(v(0, up, 0));
  f.velocity.set(0, 0, 0);
  t = 0;
  sw.advance(0.5);
}
/** You, `side` and `up` units a second of your own, from second `from` to `to`. */
const drift = (side, up, from, to) => () => { if (t > from && t < to) f.position.add(v(side / 60, up / 60, 0).applyQuaternion(f.quaternion)); };
const stay = (moves) => () => { t += 1 / 60; moves?.(); f.velocity.set(0, 0, 0); point(at); };
/** Its change out of stage `from`, half way through its second second when the scene opens, `quick` times as fast as it is; seen from where you are. */
const change = (from, words, { far, right, up, seconds = 4.6, fov = 55, quick = 2 } = {}) => ({
  words, seconds, rigid: true, fov, set: () => { meet(from, { far, right, up }); sim.wearGate(from + 1); sw.advance(0.4 * quick); slow(quick); },
  fly: stay(drift(40, 0, 0, 9)), eye: () => f.position.clone().add(v(0, 14, 0)), at: () => at,
});
/** Its fire `kind` from your seat, `x`, `y` off its middle and `far` out, from second `t0` of it; `moves` you as it goes. */
const fire = (kind, stage, words, seconds, { x, y, far, t0 = 0.4, moves = null }) => ({
  words, seconds, rigid: true, fov: 66,
  set: () => { meet(stage, { far, right: x, up: y, spin: 0.05, turn: -0.5 }); sim.lightGate(kind, t0); },
  fly: stay(moves), eye: () => f.position.clone().addScaledVector(f.position.clone().sub(at).normalize(), 23).add(v(0, 6, 0)), at: () => at.clone().lerp(f.position, 0.35),
});
export const SCENES = {
  asleep: { words: 'THE GATE, asleep: three warships under its plates', seconds: 3.2, rigid: true, fov: 55, set: () => meet(1, { far: 1700 }), fly: stay(drift(40, 0, 0, 9)), eye: () => f.position.clone().add(v(0, 14, 0)), at: () => at },
  wakes: change(1, 'It wakes: the door opens, and its warships slide out'),
  unfolds: change(2, 'It unfolds', { far: 2100 }),
  breaks: change(3, 'It breaks into two wheels', { far: 2300, right: 700, seconds: 4.4, fov: 66, quick: 1 }),
  heart: change(4, 'The ring dies. The heart grows its own armour', { far: 1250, right: 300, up: 260, seconds: 4.6, quick: 1 }),
  wall: fire('wall', 1, 'THE WALL: one slice of it stays open', 3.8, { x: 60, y: 60, far: 1500, t0: 1.2 }),
  hollow: fire('hollow', 2, 'THE BARREL, hollow: stay inside', 3.4, { x: 40, y: 20, far: 1350, t0: 0.6 }),
  filled: fire('filled', 2, 'Then filled: get out', 3.9, { x: 60, y: 40, far: 1300, t0: 0.6, moves: drift(330, 60, 0.4, 1.9) }),
};
