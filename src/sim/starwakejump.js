// Inside the jump, the second of the last duel's three places (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its three
// places"): a road of light that carries the two of you. Its place in the sim is the stretch of road you are on, which lies still while the
// road runs by under it: so shots, leads and missiles are flown as anywhere. Here is what the road does with whoever flies in it: how far
// their throttle shifts them, the wall that turns them along it, the dark behind; where the Starwake keeps to; and the way out, as the wall
// goes dark lane by lane. starwakefight.js flies the ship by it, src/render/starwaketunnel.js draws it.
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from './flight.js';

/**
 * It lasts from the wreck to `to` of its hull. `radius`: the tunnel's. The road runs at `flows` a second for who flies at half throttle; none and full are `shifts` less and more, whatever the ship and wherever its nose points, taken up at `eases` a second a second;
 * a boost shifts `boosts` times that; thrown past the stretch's front (a blink), you are brought back at up to `returns` a second. The Starwake keeps within `far` of its two ends. You keep within `ahead` and `back` of the stretch's middle, slowed over the last `soft`; behind `back` is the dark, which costs `dark` of a stock hull a second, and no one falls further than `deep` into it. Its spores are blown back along the road at `blows` a second: a cloud there would be all you see.
 */
export const JUMP = Object.freeze({ to: 0.5, radius: 150, flows: 535, shifts: 85, eases: 30, boosts: 1.5, returns: 220, far: 340, ahead: 300, back: 300, soft: 40, dark: 0.05, deep: 20, blows: 150 });
/** The wall: from `soft` before it on it turns your nose along it, at `turns` radians a second; touching it costs `harm`, once in `rest` s, and it gives you back `gives` a second. The Starwake keeps `keeps` from the middle. */
export const WALL = Object.freeze({ soft: 24, turns: 3, harm: 0.05, rest: 1.2, gives: 14, keeps: 118 });
/** Where it flies, by turns, `lasts` s each: so far `off` you along the road, `wide` of you and `aside` to a side of it, drifting round you at `rounds` radians a second. It faces you for `front` s, then flies on by its nose for `out` s (never behind you: it has you before it there). */
export const STATIONS = Object.freeze({ lasts: 17, front: 3.6, out: 1.7, rounds: 0.55,
  at: Object.freeze([{ id: 'ahead', off: 125, wide: 45 }, { id: 'behind', off: -105, wide: 38 }, { id: 'beside', off: 25, wide: 82 }].map(Object.freeze)) });
/** The way out: it holds its fire as the wall goes dark, lane by lane, for `lasts` s; then the road ends. */
export const OUT = Object.freeze({ lasts: 2.6 });
/** The way in takes so long to light (s), and nothing is fired meanwhile. */
export const IN = 1.4;

const INWARD = 0.15; // (of its nose's way)
const _v = new Vector3(), _w = new Vector3(), _n = new Vector3(), _q = new Quaternion();

/** The road, `you` in the middle of it and it running the way you face. `io`: `burn(share)` of a stock hull; `emit(what, at)`. */
export function createJump(you, rng, io) {
  const f = you.flight, at = f.position.clone(), way = forwardOf(f.quaternion, new Vector3()), side = new Vector3(1, 0, 0).applyQuaternion(f.quaternion), up = new Vector3().crossVectors(side, way).normalize();
  const own = f.velocity.clone(), given = f.velocity.clone(); // your ship's own flight, as if the road stood; and what the road made of it
  const spin = rng.chance(0.5) ? 1 : -1, first = rng.range(0, 2 * Math.PI);
  const reach = you.radius;
  let along = 0, rests = 0;
  const j = {
    at, way, side, up, t: 0, ran: 0, leaving: null, station: 0, stationT: 0, facing: true, legT: 0, bend: rng.range(0, 2 * Math.PI),
    /** Whether it is on its way out, or has not yet lit: nothing fires. */
    get quiet() { return j.leaving !== null || j.t < IN; },
    /** How much of the wall has gone dark (0 to 1). */
    get out() { return j.leaving === null ? 0 : Math.min(1, j.leaving / OUT.lasts); },
    get over() { return j.leaving !== null && j.leaving >= OUT.lasts; },
    get where() { return STATIONS.at[j.station].id; },
    /** Whether you are in the dark behind. */
    dark: false,
    /** How far `p` is along the road from the stretch's middle. */
    along: (p) => _v.copy(p).sub(at).dot(way),
    /** `p` off the tunnel's middle line, into `out`: how far. */
    off: (p, out) => { out.copy(p).sub(at); return out.addScaledVector(way, -out.dot(way)).length(); },
    /** `p` in the road's own frame, into `out`: x to its side, y up, z along it; and back. */
    local: (p, out) => { _v.copy(p).sub(at); return out.set(_v.dot(side), _v.dot(up), _v.dot(way)); },
    world: (x, y, z, out) => out.copy(at).addScaledVector(side, x).addScaledVector(up, y).addScaledVector(way, z),
    /** Whether a ship may be at `p`: well inside the wall. */
    holds: (p) => j.off(p, _w) < WALL.keeps + 10,
    leave() { j.leaving = 0; },
    /** Before your ship flies its step: by its own flight, and whatever else has struck it since. */
    before() { own.add(_v.copy(f.velocity).sub(given)); f.velocity.copy(own); },
    /** After it: the road carries it from `from`, as its throttle stands, its brake (`brakes`) or its boost has it. */
    carries(from, brakes, dt) {
      own.copy(f.velocity);
      const z = j.along(from);
      let wants = JUMP.shifts * (f.boosting ? JUMP.boosts : brakes ? -1 : 2 * f.throttle - 1);
      const past = z - JUMP.ahead;
      if (past > 0) wants = Math.max(-JUMP.returns, -2 * past);
      else if (wants > 0) wants *= Math.min(1, Math.max(0, (JUMP.ahead - z) / JUMP.soft));
      else wants *= Math.min(1, Math.max(0, (JUMP.back + JUMP.deep - Math.max(-z, 0)) / JUMP.soft));
      const gap = wants - along, most = JUMP.eases * (past > 0 ? 12 : f.boosting ? 4 : 1) * dt;
      along = Math.abs(wants) < Math.abs(along) && Math.abs(z) > JUMP.back - 2 * JUMP.soft ? wants : along + Math.max(-most, Math.min(most, gap));
      given.copy(own).addScaledVector(way, along - own.dot(way));
      f.velocity.copy(given);
      f.position.copy(from).addScaledVector(given, dt);
      walls(dt);
      j.dark = j.along(f.position) < -JUMP.back;
      if (j.dark) io.burn(JUMP.dark * dt);
    },
    /** Ship `ship`'s flight, kept off the wall (the Starwake's: it costs it nothing). */
    keeps(ship) {
      const { position: p, velocity: v } = ship.flight, r = j.off(p, _n), z = j.along(p);
      if (r > WALL.keeps) {
        _n.divideScalar(r);
        p.addScaledVector(_n, WALL.keeps - r);
        const out = v.dot(_n);
        if (out > 0) v.addScaledVector(_n, -out);
      }
      const past = z - Math.max(-JUMP.back - JUMP.far, Math.min(JUMP.ahead + JUMP.far, z));
      if (past !== 0) p.addScaledVector(way, -past);
    },
    /** Off the wall for who flies at `p` with speed `v`, added to `out`. */
    shies(p, v, out) {
      const r = j.off(_w.copy(p).addScaledVector(v, 0.6), _n), over = r - (WALL.keeps - 35);
      return over > 0 ? out.addScaledVector(_n, (-1.6 * Math.min(1, over / 35)) / r) : out;
    },
    /** Where it would be now: about `seen`, where it takes you to be, by its station, inside the wall; into `out`. `near`: how far off you its gun likes. */
    spot(seen, near, out) {
      const s = STATIONS.at[j.station], round = first + spin * STATIONS.rounds * j.t, off = s.wide;
      const far = s.id === 'beside' ? s.off * Math.sin(0.7 * j.t) : Math.sign(s.off) * Math.max(70, Math.min(Math.abs(s.off) + 20, 0.5 * (near + Math.abs(s.off))));
      const z = Math.max(-JUMP.back - 150, Math.min(JUMP.ahead + 150, j.along(seen) + far));
      j.off(seen, _n);
      out.copy(_n); // (how far off the middle you are)
      if (s.id === 'beside') { // to your side with the most room, swaying over and under
        const r = _n.length();
        if (r > 25) _w.copy(_n).divideScalar(-r); else _w.copy(side).multiplyScalar(spin);
        out.addScaledVector(_w, off).addScaledVector(_v.crossVectors(way, _w), 30 * Math.sin(round * 1.7));
      } else out.addScaledVector(side, off * Math.cos(round)).addScaledVector(up, off * Math.sin(round));
      out.clampLength(0, WALL.keeps - 6);
      return out.addScaledVector(way, z).add(at);
    },
    /** A step on. */
    step(dt) {
      j.t += dt;
      j.ran += JUMP.flows * dt;
      if (j.leaving !== null) { j.leaving += dt; return; }
      rests = Math.max(0, rests - dt);
      if ((j.stationT += dt) >= STATIONS.lasts) { j.stationT = 0; j.station = (j.station + 1) % STATIONS.at.length; j.facing = true; j.legT = 0; }
      if ((j.legT += dt) >= (j.facing ? STATIONS.front : STATIONS.out)) { j.legT = 0; j.facing = !j.facing; }
    },
  };
  /** The wall turns your nose along it as you near it, and holds you. */
  function walls(dt) {
    const p = f.position, r = j.off(p, _n), room = JUMP.radius - reach - r;
    if (room > WALL.soft || r < 1) return;
    _n.divideScalar(r);
    forwardOf(f.quaternion, _v);
    const out = _v.dot(_n);
    if (out > -INWARD) { // toward the road's way, or back along it for who faces back, and a little in
      _w.copy(_v).addScaledVector(_n, -out).addScaledVector(way, _v.dot(way) < -0.3 ? -1 : 1); // (never round and round it)
      _w.normalize().addScaledVector(_n, -INWARD).normalize();
      const turn = Math.min(_v.angleTo(_w), WALL.turns * dt * Math.min(1, 1.2 - Math.max(0, room) / WALL.soft));
      f.quaternion.premultiply(_q.setFromAxisAngle(_w.crossVectors(_v, _w).normalize(), turn)).normalize();
    }
    if (room > 0) return;
    p.addScaledVector(_n, room);
    const into = own.dot(_n);
    if (into > -WALL.gives) own.addScaledVector(_n, -into - WALL.gives);
    given.copy(own).addScaledVector(way, along - own.dot(way));
    f.velocity.copy(given);
    if (rests > 0) return;
    rests = WALL.rest;
    io.burn(WALL.harm);
    io.emit('wall', p);
  }
  return j;
}
