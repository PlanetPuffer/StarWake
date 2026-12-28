// What a pilot sees of a Devilfish's attacks from the seat (not a test file itself): read by tests/devilfishseen.test.js and
// tests/tools/devilfishseen.mjs. The eye is the chase camera's (src/render/camera.js) down your nose, on a wide window. At each
// step of an attack of its at you: how much of its body is on the screen, how wide that is, corner to corner, in the screen's width, how far off it is, how much of what is
// lit on it for this one you see (guns lit on a wing you see from behind are not), and how much of its fire on the way to you.
import { Box2, PerspectiveCamera, Vector2, Vector3 } from 'three';
import { BASE_FOV, createChaseRig, updateChaseCamera } from '../src/render/camera.js';
import { EYE, GUNS, POINT, PORTS, WINGTIP, placeOf } from '../src/gen/warships/devilfishrig.js';
import { burner } from '../src/sim/devilfishmind.js';
import { RAY, gunsOf } from '../src/sim/devilfishattacks.js';
import { arrowRange, windingUp } from '../src/ui/hud.js';
import { DT } from './simkit.js';

export const ASPECT = 16 / 9;
/** An attack reads at a step when this much of its body and of its sign is on the screen, and its body takes between these shares of the width. */
export const READS = Object.freeze({ body: 0.6, sign: 0.6, least: 0.1, most: 0.85 });
const NOSE = [0, 0, -9];

const camera = new PerspectiveCamera(BASE_FOV, ASPECT, 0.1, 1e5), _p = new Vector3(), _to = new Vector3(), _fwd = new Vector3(), _box = new Box2(), _flat = new Vector2();

/** Point `p` of the drawing's, on joint `on`, in the world. */
const bodyAt = (ship, on, p, s, out) => placeOf(s === 0 ? on : `${on} ${s > 0 ? 'right' : 'left'}`, _to.set((s || 1) * p[0], p[1], p[2]), ship.ai.body, out).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
/** Where world point `p` is on the screen (-1 to 1 each way), into itself; null behind the eye. */
function onScreen(p) {
  if (_fwd.copy(p).applyMatrix4(camera.matrixWorldInverse).z > -0.2) return null;
  return p.project(camera);
}
const inside = (p) => p !== null && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;

/** What is lit on it for attack `act`: [on, point, side, whether you see it only from before it] of each. */
function signOf(ship, act) {
  const guns = (s, from = 0) => PORTS.slice(from, gunsOf(ship, s)).map((p) => [p.on, p.at, s, true]), { lost } = ship.ai;
  const horns = [1, -1].filter((s) => !(s > 0 ? lost.hornR : lost.hornL)).map((s) => ['fore', POINT, s, false]);
  switch (act.what) {
    case 'ripple': return guns(act.mode === 'do' && act.t > RAY.ripple.second - 0.4 ? -act.side : act.side);
    case 'drill': return [1, -1].flatMap((s) => guns(s, gunsOf(ship, s) - (gunsOf(ship, s) < GUNS.length ? 1 : RAY.drill.guns))); // (of a torn wing, the one it has left lit)
    case 'cross': return [...guns(1), ...guns(-1)];
    case 'horns': case 'shears': return horns;
    case 'lance': case 'whip': return [['head', EYE, 0, false]];
    case 'noose': return [['tip', WINGTIP, burner(ship), false]];
    case 'wrap': return [...horns, ...guns(1), ...guns(-1)];
    default: return null; // the breach's light is under you, and always in view
  }
}

/** Its body's own points: its nose, its horns', its wings' tips and its tail's end. */
function bodyPoints(ship) {
  const { lost } = ship.ai, list = [['in', NOSE, 0]];
  for (const s of [1, -1]) {
    if (!(s > 0 ? lost.hornR : lost.hornL)) list.push(['fore', POINT, s]);
    list.push(s > 0 ? (lost.wingR ? ['in', PORTS[2].at, s] : ['tip', WINGTIP, s]) : lost.wingL ? ['in', PORTS[2].at, s] : ['tip', WINGTIP, s]);
  }
  if (!lost.tail) list.push(['head', EYE, 0]);
  return list;
}

/** Whether a pilot at `you` is told of `ship` by the eye as it stands: it is on the screen, or winds up out of view and the HUD's arrow blinks for it (hud.js). */
const toldOf = (ship, you) => inside(onScreen(_p.copy(ship.flight.position))) || (windingUp(ship) && ship.flight.position.distanceTo(you) < arrowRange(ship));

/** One look at `ship` with attack `act` from the eye as it stands: { off, body, wide, sign, fire (null: none in the air), told: whether it is on the screen, or the HUD's arrow blinks for it at the edge }. */
function look(sim, ship, act) {
  const you = sim.player.flight.position, points = bodyPoints(ship);
  let seen = 0;
  const box = _box.makeEmpty();
  for (const [on, p, s] of points) {
    const at = s === 0 && on === 'in' ? _p.fromArray(p).multiplyScalar(10).applyQuaternion(ship.flight.quaternion).add(ship.flight.position) : bodyAt(ship, on, p, s, _p);
    const q = onScreen(at);
    if (inside(q)) seen++;
    if (q) box.expandByPoint(_flat.set(q.x, q.y / ASPECT));
  }
  const sign = signOf(ship, act), front = _fwd.set(0, 0, -1).applyQuaternion(ship.flight.quaternion).dot(_to.copy(camera.position).sub(ship.flight.position)) > 0;
  const lit = sign ? sign.filter(([on, p, s, before]) => (!before || front) && inside(onScreen(bodyAt(ship, on, p, s, _p)))).length / sign.length : 1;
  let bolts = 0, there = 0;
  sim.projectiles.forEachActive((b) => {
    if (b.kind !== 'quill' || _to.copy(you).sub(b.pos).dot(b.vel) < 0) return; // past you
    bolts++;
    if (inside(onScreen(_p.copy(b.pos)))) there++;
  });
  return { off: ship.flight.position.distanceTo(you), body: seen / points.length, wide: box.isEmpty() ? 0 : box.getSize(_flat).length() / 2, sign: lit, fire: bolts ? there / bolts : null, told: toldOf(ship, you) };
}
export const reads = (s) => s.body >= READS.body && s.sign >= READS.sign && s.wide >= READS.least && s.wide <= READS.most;

/** The eye of a pilot in a fight: `told(sim)`, once a step, whether they are told of the Devilfish now (toldOf). */
export function eyeOf() {
  const rig = createChaseRig();
  return { told({ player: { flight }, boss }) {
    updateChaseCamera(camera, rig, flight.position, flight.quaternion, DT, 0, 0);
    camera.updateMatrixWorld();
    return toldOf(boss, flight.position);
  } };
}

const EVERY = 3; // steps from one look to the next
/** Watches a fight: `watch(sim)` after each step; `done()`: every attack of its at you, each time its horns come again one of its own: `{ what, again (how many times they had missed), tell: [looks], does: [looks] }`. */
export function seenBy() {
  const rig = createChaseRig(), now = new WeakMap(), all = [];
  let k = 0;
  return {
    watch(sim) {
      const { flight } = sim.player, ship = sim.boss;
      updateChaseCamera(camera, rig, flight.position, flight.quaternion, DT, 0, 0);
      if (k++ % EVERY || ship?.role !== 'devilfish' || !ship.alive) return;
      camera.updateMatrixWorld();
      const { act, over } = ship.ai;
      for (const a of [act, over]) {
        if (!a || a.mode === 'set' || a.who !== sim.player) continue;
        const again = a.missed ?? 0;
        if (now.get(a)?.again !== again) { // its horns' next sign is one of its own
          now.set(a, { what: a.what, again, tell: [], does: [] });
          all.push(now.get(a));
        }
        now.get(a)[a.mode === 'tell' ? 'tell' : 'does'].push(look(sim, ship, a));
      }
    },
    done: () => all,
  };
}
const median = (list, f) => (list.length ? list.map(f).sort((a, b) => a - b)[list.length >> 1] : NaN);
const mean = (list, f) => (list.length ? list.reduce((n, x) => n + f(x), 0) / list.length : NaN);
/** Of `attacks` (as `done` has them) of one kind: what is seen of the sign and of the fire, each `{ n, reads (the share of them that read for half the time or more), off and wide (the middle one of all looks), body, sign, fire (shares, their mean), begins and told (the share of them told of as they begin, and all the while) }`. */
export function summed(attacks) {
  const of = (key) => {
    const list = attacks.map((a) => a[key]).filter((l) => l.length), every = list.flat(), fired = every.filter((s) => s.fire !== null);
    return { n: list.length, reads: mean(list, (l) => (mean(l, (s) => (reads(s) ? 1 : 0)) >= 0.5 ? 1 : 0)), off: median(every, (s) => s.off), wide: median(every, (s) => s.wide), body: mean(every, (s) => s.body), sign: mean(every, (s) => s.sign), fire: mean(fired, (s) => s.fire), begins: mean(list, (l) => (l[0].told ? 1 : 0)), told: mean(list, (l) => (l.every((s) => s.told) ? 1 : 0)) };
  };
  return { tell: of('tell'), does: of('does') };
}
