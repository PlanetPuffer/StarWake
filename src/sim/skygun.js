// The gun of the Bloom's sky guard (skyguard.js; the design of its attack on Cairn, section 6). It fires only while that stands: four shells at whoever flies in its reach and sight, which go off beside them; and with nobody there, one
// heavy shot at a time at the base. A light gathers in its mouth first: it follows its mark till just before the first shot, and what turns once the light shows is not where that goes.
import { Vector3 } from 'three';
import { shipHit } from './boss.js';
import { markFor, spend } from './bossquarry.js';
import { hypot2 } from './hypot.js';
import { veiled } from './smoke.js';

const REACH = 420;
/**
 * Units, s, radians. `axle`: how far over its middle that lies; `barrel`: from there to its mouth; `turns`: a second, up and round; `up`: how high it lies with nobody to aim at; `low`, `high`: as far as it goes; `light`: so long before its first shot it lights, and `holds`: so long before
 * that it follows nobody any more. `burst`: at who flies, `every` so often; `heavy`: at the ground (`thick`: the shell; `look`, `sap`: how each is drawn; its harm: no more than a bulwark's volleys do, bulwark.js VOLLEY). `near`: a building or a vehicle so near what its pack is for is before the wall.
 */
export const SKYGUN = Object.freeze({
  axle: 2.65, barrel: 13.2, reach: REACH, turns: 0.7, up: 0.3, low: -0.35, high: 1.45, light: 0.8, holds: 0.25, near: 110,
  burst: Object.freeze({ count: 4, apart: 0.12, every: 4.5, damage: 6, blast: 16, fuse: 14, shot: 300, spread: 3.5, reach: REACH, sap: true }),
  heavy: Object.freeze({ thick: 0.1, count: 1, apart: 0, every: 3, damage: 16.5, shot: 240, reach: REACH, look: 'skyslug' }),
});
const LOOK = 0.1;                 // s: between two looks at whom it is for
const ON = 0.05;                  // radians: it lights once it points so nearly at where they will be
const LATE = 5, LETS = 4.5;       // s: it cannot come round to them for so long: it leaves them for somebody else, or the base, for so long
const AGAIN = 0.5;                // s: from a light that went out to the next
const SOON = 1e-6;                // s: a step's rounding
// What it shoots at on the ground, in turn: never the base's guns, or it broke one of them a fight from beyond the reach of most, and the soldiers came through where that had stood: far more than the three it comes for would do. FARTHEST: units, more than any is off.
const CLASS = Object.freeze({ building: 1, garage: 1, car: 1, wall: 2, tower: 3 }), FARTHEST = 1e5;
const _axle = new Vector3(), _way = new Vector3(), _mouth = new Vector3(), _to = new Vector3(), _want = new Vector3();
const _lead = { flight: { position: new Vector3(), velocity: null } };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** The way sky guard `ship`'s gun points, into `out`. */
export function gunWay(ship, out) {
  const a = ship.skyguard.aim, flat = Math.cos(a.pitch);
  return out.set(-Math.sin(a.yaw) * flat, Math.sin(a.pitch), -Math.cos(a.yaw) * flat);
}
/** Where its axle lies, and where its mouth is, into `out`. */
export const axleOf = (ship, out) => { out.copy(ship.flight.position).y += SKYGUN.axle; return out; };
export const mouthOf = (ship, out) => gunWay(ship, out).multiplyScalar(SKYGUN.barrel).add(axleOf(ship, _axle));

/** Where on `e` a shot from the ground is laid: its middle, or of what is tall no higher than `level`, and 6 over the ground at the least. */
export function laidOn(terrain, e, level, out) {
  out.copy(e.flight.position);
  if (e.stand) out.y = Math.min(out.y, Math.max(level, terrain.surfaceAt(out.x, out.z) + 6));
  return out;
}

/** The guns of createSkyguards (skyguard.js): `list` all that came out of the pods, `whole` the section of wall still in a pack's way, `lives` whether any of a gun's pack but itself does. */
export function createSkyguns({ sim, emit, clear, arms }, { ground, list, whole, lives }) {
  const { marks } = ground;
  let own = null; // whose gun is looked after
  const ask = { seen: false, may: (f) => flown(f), held: false, squad: true };

  /** Whether any on the ground but `e`, which it shoots at, stands between `from` and `to`: its own, or a gun or a vehicle of the base's (`clear` knows only of the ground and of what is built). */
  function barred(from, to, e) {
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      if ((m.kind === 'gun' || m.kind === 'car') && m.e !== e && m.e.alive && shipHit(m.e, from, to, SKYGUN.heavy.thick, 1) !== null) return true;
    }
    _way.copy(to).sub(from);
    const long = _way.lengthSq();
    for (let i = 0; i < list.length; i++) {
      const o = list[i].ship, p = o.flight.position;
      if (list[i] === own || !o.alive || o.under) continue;
      const k = Math.min(1, Math.max(0, ((p.x - from.x) * _way.x + (p.y - from.y) * _way.y + (p.z - from.z) * _way.z) / long));
      const dx = from.x + _way.x * k - p.x, dy = from.y + _way.y * k - p.y, dz = from.z + _way.z * k - p.z;
      if (dx * dx + dy * dy + dz * dz < o.radius * o.radius) return true;
    }
    return false;
  }
  /** Whether it has a clear line to `to` from where its mouth would be, laid on that; `e`: what is there. */
  function sees(to, e) {
    axleOf(own.ship, _axle);
    _mouth.copy(to).sub(_axle);
    const far = _mouth.length(), pitch = Math.asin(_mouth.y / far);
    if (far > REACH || far < SKYGUN.barrel + 1 || pitch > SKYGUN.high || pitch < SKYGUN.low) return false;
    _mouth.multiplyScalar(SKYGUN.barrel / far).add(_axle);
    return !barred(_mouth, to, e) && clear(_mouth, to, e);
  }
  const flown = (f) => !(own.gun.lets === f && sim.time < own.gun.till) && sees(f.position, null);
  /** Whom of those that fly it is for (bossquarry.js): you, or one time in four another; `held`: its light is on. */
  function flier(held) {
    const p = sim.player;
    ask.seen = p.alive && !p.unseen && !veiled(sim, p.flight.position);
    ask.held = held;
    return markFor(own.ship, sim, 'skygun', ask);
  }

  const laid = (e) => laidOn(sim.terrain, e, own.ship.flight.position.y + SKYGUN.axle, _to);
  /** One more of the base's things looked at; once all are, the best of those it sees is what it shoots at: of the first of CLASS that has any, the one nearest to what its pack is for. Of the wall only the section in that pack's way, and nothing once the pack is dead. */
  function looksRound(gun) {
    const pack = own.pack, m = marks[gun.i], points = pack.lane.points, goal = whole(pack) ? pack.gap : points[points.length - 1];
    if (m && CLASS[m.kind] !== undefined && m.e.alive && !m.e.hidden && (m.kind !== 'wall' || m.e === whole(pack)) && lives(own)) {
      const q = m.e.flight.position, off = hypot2(q.x - goal.x, q.z - goal.z), rank = CLASS[m.kind] * FARTHEST + off;
      if (rank < gun.rank && (CLASS[m.kind] !== 1 || off <= SKYGUN.near) && sees(laid(m.e), m.e)) { gun.best = m.e; gun.rank = rank; }
    }
    if (++gun.i < marks.length) return;
    gun.low = gun.best; gun.i = 0; gun.best = null; gun.rank = Infinity;
  }

  /** It turns for (`yaw`, `pitch`) as far as it can in `dt`; by how much it is off. */
  function turns(aim, yaw, pitch, dt) {
    const most = SKYGUN.turns * dt, by = wrap(yaw - aim.yaw), up = pitch - aim.pitch;
    aim.yaw += Math.sign(by) * Math.min(Math.abs(by), most);
    aim.pitch += Math.sign(up) * Math.min(Math.abs(up), most);
    return hypot2(Math.max(0, Math.abs(by) - most) * Math.cos(pitch), Math.max(0, Math.abs(up) - most));
  }
  /** It turns to where its mark will be when a shot gets there that leaves in `wait` s; by how much it is off. */
  function lays(gun, wait, dt) {
    const e = gun.on, st = gun.st, f = e.flight, at = _lead.flight.position;
    if (gun.heavy) at.copy(laid(e)); else at.copy(f.position);
    at.addScaledVector(f.velocity, wait - SKYGUN.barrel / st.shot); // (as if it left the axle, so much sooner)
    _lead.flight.velocity = f.velocity;
    arms.lead(axleOf(own.ship, _axle), _lead, st, _want);
    let flies = at.distanceTo(_axle) / st.shot;
    for (let i = 0; i < 2; i++) flies = _to.copy(at).addScaledVector(f.velocity, flies).distanceTo(_axle) / st.shot;
    gun.far = flies * st.shot - SKYGUN.barrel;
    return turns(own.ship.skyguard.aim, Math.atan2(-_want.x, -_want.z), Math.min(SKYGUN.high, Math.max(SKYGUN.low, Math.asin(_want.y))), dt);
  }

  /** Its light is out, whether it fired or not; the next is not on before `next`. */
  function ends(gun, next) {
    if (!gun.heavy) spend(own.ship, 'skygun');
    own.ship.skyguard.fires = null;
    gun.lit = false; gun.on = null; gun.sent = 0; gun.late = 0; gun.look = 0;
    gun.next = Math.max(gun.next, next);
  }
  /** Whether its mark is still there to be shot at. */
  const holds = (gun) => gun.on.alive && !gun.on.hidden && (gun.heavy ? sees(laid(gun.on), gun.on) : flier(true) === gun.on);
  /** One shot leaves its mouth, the way that points; not one that would go through a hill, a wall or its own. */
  function fires(gun) {
    const ship = own.ship;
    mouthOf(ship, _mouth);
    gunWay(ship, _want);
    _to.copy(_mouth).addScaledVector(_want, gun.far);
    if (barred(_mouth, _to, gun.on) || !clear(_mouth, _to, gun.on)) return;
    if (gun.heavy) arms.shell(ship, _mouth, _want, gun.st); else arms.flak(ship, _mouth, _want, gun.st);
    ship.skyguard.fired = sim.time;
  }

  return {
    /** What sky guard `b` (its `ship.skyguard` told already how it stands) does with its gun in `dt`. */
    step(b, dt) {
      own = b;
      const g = b.ship.skyguard, gun = (b.gun ??= { on: null, st: null, heavy: false, lit: false, sent: 0, far: 0, look: 0, next: 0, late: 0, lets: null, till: 0, low: null, best: null, rank: Infinity, i: 0 }), now = sim.time;
      if (g.stunned || b.phase !== 'stands') {
        if (gun.lit) ends(gun, now + AGAIN);
        gun.on = null;
        if (!g.stunned) turns(g.aim, b.yaw, b.phase === 'plants' ? SKYGUN.up : 0, dt);
        return;
      }
      if (gun.lit) {
        if (gun.sent === 0) {
          const full = now >= g.fires - SOON;
          if (now < g.fires - SKYGUN.holds - SOON) lays(gun, g.fires + 0.5 * (gun.st.count - 1) * gun.st.apart - now, dt);
          if (!gun.on.alive || ((full || now >= gun.look) && !holds(gun))) { ends(gun, now + AGAIN); return; }
          if (now >= gun.look) gun.look = now + LOOK;
          if (!full) return;
          gun.first = g.fires;
          gun.next = gun.first + gun.st.every;
          g.fires = null;
        }
        if (now < gun.first + gun.sent * gun.st.apart - SOON) return;
        fires(gun);
        if (++gun.sent === gun.st.count) ends(gun, 0);
        return;
      }
      if (now >= gun.look) {
        gun.look = now + LOOK;
        const was = gun.on;
        gun.on = flier(false);
        gun.heavy = gun.on === null;
        if (gun.heavy) gun.on = gun.low;
        if (gun.on !== was) gun.late = 0;
        gun.st = gun.heavy ? SKYGUN.heavy : SKYGUN.burst;
      }
      if (gun.heavy) looksRound(gun);
      if (!gun.on?.alive) { gun.on = null; turns(g.aim, b.yaw, SKYGUN.up, dt); return; }
      const off = lays(gun, SKYGUN.light + 0.5 * (gun.st.count - 1) * gun.st.apart, dt);
      if (now < gun.next - SKYGUN.light - SOON) return;
      if (off > ON) {
        gun.late += dt;
        if (gun.late > LATE && !gun.heavy) { gun.lets = gun.on.flight; gun.till = now + LETS; ends(gun, 0); }
        return;
      }
      if (!holds(gun)) { ends(gun, 0); gun.low = null; return; }
      gun.lit = true;
      g.heavy = gun.heavy;
      gun.look = now + LOOK;
      g.fires = now + SKYGUN.light;
      emit({ type: 'skyguard', what: 'lights', id: b.ship.id, pos: mouthOf(b.ship, new Vector3()), yaw: b.yaw, heavy: gun.heavy });
    },
  };
}
