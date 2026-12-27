// The gantry's own attacks (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1). Its beam gun runs on a rail
// under its bridge and sweeps a beam across your path, level with you: climb or dive, for no turn takes you out of it. Under the
// bridge its belly pours a curtain of fire; from its brow go rockets, at whoever is before it. The beam gun can be shot out, from
// before or behind it, low: its charge runs up the rail into the two knees of the end it stands at (walkerfight.js), and all that
// is left for whoever is far off are the hatches on its back. What it has besides is every walker's: walkerattacks.js.
import { Vector3 } from 'three';
import { aimAt, mouthOf, onBody } from '../gen/walkergait.js';
import { liftOf } from '../gen/walkerplan.js';
import { hypot2 } from './hypot.js';

const DEG = Math.PI / 180;
const SWINGS = 2.6;    // its beam gun is laid this fast (radians a second)…
const SLIDES = 2;      // …and runs along its rail this fast (halves of it a second)
const HIGHER = 0.05, UNDER = 0.07; // its missiles begin this much over what its beam lifts to, and from far off this much under it
const ROUND = 250, STEEP = 0.75; // with its beam gone they are for whoever is this far off, or seen this steeply over it (radians)
const FEEL = [25, 50, 76], CLEAR = 6; // its lance keeps this far off the ground, felt so far out along it
const WIDEST = 0.12;   // its rockets leave no further from each other than this (a tangent)
const FEELS = 24;      // the beam feels for the ground this often along it
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * - `sweep`: a thin line follows where it will begin, `arc` / 2 to one side of its mark and as high as it, and stops for the last `hold`; then the beam, `half` thick each way, crosses `arc`
 *   (radians) in `lasts`, laid for a mark that rises or dips no faster than `climbs` a second, and following it no faster: a real climb or dive, begun before or after the line stops, takes you out of it. For each knee gone, up to `more`, it comes back the other way, `again` after it last began, that line stopping for the last `stops`.
 * - `curtain`: for whoever is `near` its belly and under it: fire from all of the belly to the ground, `wide` each way across, for `lasts`.
 * - `missiles`: every walker's, light while its beam is there to reach you; that shot out, each hits as hard as `alone`.
 * - `rockets`: a rocket from each of its tubes, one every `every`, straight, `apart` (degrees) from each other about where its mark will be, and, its beam gun gone, whose sight laid them, `wide` apart as they come to it, so that near by it is not met by many at once (their two rows still within a ship's reach over and under it: wider, and they pass it by, and there are safe spots); only `ahead` (radians) of its brow, and never with its sweep under way: the one waits for the other. Whoever is out from before it as they should leave, or will be by the time they come, is not fired at.
 */
export const GANTRY = {
  sweep: { to: 1500, rest: 2.8, warn: 2.5, hold: 1.9, arc: 1.3, lasts: 1.3, half: 4, climbs: 14, damage: 118, more: 2, again: 2.1, stops: 1.8 },
  curtain: { near: 90, rest: 5, warn: 1.4, lasts: 1.2, wide: 14, damage: 34 },
  guns: { to: 400, rest: 3, warn: 0.5, shots: 4, every: 0.12, speed: 260, spread: 1.4, damage: 2, reads: true },
  rockets: { to: 420, rest: 2.4, warn: 1.5, every: 0.05, ahead: 1.3, apart: 2.2, wide: 8, speed: 150, size: 2, damage: 60, kind: 'rocket' },
  missiles: { to: 1500, rest: 8, warn: 1.2, damage: 3.4, alone: 8, within: 4.5, beyond: 400, more: 3 },
};

/**
 * What works them for walker `w`, of walkerattacks.js createAttacks' `kit`. `attacks.lines` are where its sweeps will begin (`way` 1 to its left), `attacks.sweep` the beam under way:
 * `{ from, to, t, way, cuts }` (`cuts`: the ground stops it), `attacks.curtain` its belly's fire: `{ t }`, `attacks.rockets` the share of its rockets gone.
 */
export function gantrysOwn({ w, io, attacks, table, lit, MAY, begins, meant, done, soon, round, steep, off, bears, from: _from, way: _way, to: _to }) {
  const { plan, gait } = w, gun = plan.guns.findIndex((g) => g.kind === 'beam'), beam = plan.guns[gun], dial = w.aim[gun];
  const _p = [0, 0, 0], _d = [0, 0, 0], _aim = { yaw: 0, pitch: 0, run: 0 }, pivot = new Vector3(), up = new Vector3(), across = new Vector3();
  const rack = { left: 0, next: 0, who: null, way: new Vector3(), apart: 0 };
  let side = 1;
  attacks.sweep = attacks.curtain = null;
  attacks.rockets = 0;
  const armed = () => w.guns[gun].alive;
  /** Where its beam gun hangs now, into `pivot`. */
  const hangs = () => { onBody(gait, [beam.at[0] + dial.run * beam.rail, beam.at[1], beam.at[2]], _p); return pivot.set(_p[0], _p[1], _p[2]); };
  /** How much steeper `f` is over its beam gun than that lifts to, looking its way (radians). */
  const above = (f) => { hangs(); const { x, y, z } = f.position; return Math.atan2(y - pivot.y, hypot2(x - pivot.x, z - pivot.z)) - liftOf(beam, round(f)); };
  /** Whether the ground stands between `a` and `b`. */
  function hidden(a, b) {
    for (let k = 0.05; k < 1; k += 0.05) if (a.y + (b.y - a.y) * k < io.ground(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return true;
    return false;
  }
  /** `f` in its own frame: along its bridge, up, and back, into `across`. */
  const within = (f) => { const { m, pos } = gait, x = f.position.x - pos[0], y = f.position.y - pos[1], z = f.position.z - pos[2]; return across.set(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z); };
  const under = (f, wide) => { within(f); return across.y < plan.curtain.y && Math.abs(across.z) <= wide && across.x >= plan.curtain.from - 8 && across.x <= plan.curtain.to + 8; };

  MAY.sweep = (f) => armed() && off(f) <= table.sweep.to && above(f) <= HIGHER && !hidden(pivot, f.position);
  // Whoever its beam does not get to; and with that gone, whoever its turrets do not.
  MAY.missiles = (f) => off(f) <= table.missiles.to && (armed() ? above(f) >= (off(f) > table.missiles.beyond ? -UNDER : HIGHER) || hidden(pivot, f.position) : off(f) > ROUND || steep(f) >= STEEP || bears(round(f)) === 0);
  MAY.curtain = (f) => under(f, table.curtain.near);
  MAY.rockets = (f) => off(f) <= table.rockets.to && Math.abs(round(f)) <= table.rockets.ahead && steep(f) <= table.rockets.ahead;

  /** Its beam gun turned to look `yaw` round the world and `pitch` up, as far as it goes, at most `by`; the mouth and the way it looks then into `_from` and `_way`. */
  function look(yaw, pitch, by) {
    hangs();
    const c = Math.cos(pitch) * 1000;
    _p[0] = pivot.x - Math.sin(yaw) * c; _p[1] = pivot.y + Math.sin(pitch) * 1000; _p[2] = pivot.z - Math.cos(yaw) * c;
    _aim.run = dial.run;
    aimAt(gait, beam, _p, _aim);
    dial.yaw = wrap(dial.yaw + clamp(wrap(_aim.yaw - dial.yaw), -by, by));
    for (const d of FEEL) _aim.pitch = Math.max(_aim.pitch, Math.min(liftOf(beam, _aim.yaw), Math.atan2(io.ground(pivot.x - Math.sin(yaw) * d, pivot.z - Math.cos(yaw) * d) + CLEAR - pivot.y, d))); // on its knees its lance is held off the ground
    dial.pitch += clamp(_aim.pitch - dial.pitch, -by, by);
    mouthOf(gait, beam, dial, 0, _p, _d);
    _from.set(_p[0], _p[1], _p[2]);
    _way.set(_d[0], _d[1], _d[2]);
  }
  /** Whether the beam is under the ground `d` out. */
  const buried = (d) => _from.y + _way.y * d < io.ground(_from.x + _way.x * d, _from.z + _way.z * d);
  /** How far the beam gets, `far` at the most, before the ground stops it. */
  function reaches(far) {
    for (let k = 1, clear = 0; k <= FEELS; k++) {
      const d = far * (k / FEELS) ** 2; // nearer together near by
      if (!buried(d)) { clear = d; continue; }
      for (let deep = d; deep - clear > 2;) { const mid = (clear + deep) / 2; if (buried(mid)) deep = mid; else clear = mid; } // where it goes in, not somewhere under
      return clear;
    }
    return far;
  }

  /** Line `l`, `dt` nearer its beam: it stands where that will begin for its mark to be in the middle of it. */
  function follows(l, who, dt) {
    const S = table.sweep;
    l.t -= dt;
    if (!l.stopped && who) {
      hangs();
      const left = Math.max(0, l.t) + S.lasts / 2, { y } = who.flight.position;
      soon(who, left);
      _to.y = clamp(_to.y, y - S.climbs * left, y + S.climbs * left); // however you climb or dive, it is laid for no more than its own
      l.yaw = Math.atan2(-(_to.x - pivot.x), -(_to.z - pivot.z)) - (l.way * S.arc) / 2;
      l.pitch = Math.atan2(_to.y - pivot.y, hypot2(_to.x - pivot.x, _to.z - pivot.z));
    }
    if (l.t <= l.stops) l.stopped = true;
  }
  /** The line drawn: `yaw` and `pitch` from its beam gun's pivot. */
  function draws(l) {
    hangs();
    const c = Math.cos(l.pitch);
    _way.set(-Math.sin(l.yaw) * c, Math.sin(l.pitch), -Math.cos(l.yaw) * c);
    l.from.copy(_from.copy(pivot)).addScaledVector(_way, 76);
    l.to.copy(pivot).addScaledVector(_way, reaches(table.sweep.to));
  }

  /** A line begun, and where it stands: for `who`, or looking `yaw` and `pitch` with nobody. */
  function line(t, stops, way, n, who, yaw, pitch) {
    const l = { from: new Vector3(), to: new Vector3(), t, stops, way, n, yaw, pitch, stopped: false };
    attacks.lines.push(l);
    follows(l, who, 0);
    draws(l);
  }

  function sweeps(dt) {
    const S = table.sweep, going = attacks.sweep;
    if (!armed()) {
      if (lit.sweep < 0) return;
      attacks.lines.length = 0;
      attacks.sweep = null;
      return done('sweep');
    }
    if (lit.sweep < 0) {
      const whom = begins('sweep', dt, lit.rockets < 0 && rack.left === 0);
      if (!whom) return;
      side = -side;
      return line(S.warn, S.hold, side, 0, whom, dial.yaw, dial.pitch);
    }
    lit.sweep += dt;
    const who = meant('sweep'), l = attacks.lines[0];
    if (l) follows(l, who, dt);
    if (!going) {
      const end = l.way * (Math.cos(dial.yaw) < 0 ? -1 : 1); // the end of its rail the sweep begins from
      dial.run += clamp(end - dial.run, -SLIDES * dt, SLIDES * dt);
      look(l.yaw, l.pitch, SWINGS * dt);
    } else {
      const k = Math.min(1, (going.t += dt) / S.lasts);
      dial.run = going.run * (1 - 2 * k);
      if (who) { // it rises and dips after them, but slowly
        hangs();
        const { position: p } = who.flight, d = hypot2(p.x - pivot.x, p.z - pivot.z), by = (S.climbs * dt) / Math.max(d, 60);
        going.pitch += clamp(Math.atan2(p.y - pivot.y, d) - going.pitch, -by, by);
      }
      look(going.yaw + going.way * S.arc * k, going.pitch, Infinity);
      going.from.copy(_from);
      const far = reaches(S.to), yaw = Math.atan2(-_way.x, -_way.z), slope = _way.y / hypot2(_way.x, _way.z), flat = Math.sqrt(1 - _way.y * _way.y);
      going.to.copy(_from).addScaledVector(_way, far);
      going.cuts = far < S.to;
      io.each((s) => {
        const { position: p } = s.flight, at = wrap(Math.atan2(-(p.x - _from.x), -(p.z - _from.z)) - yaw) * going.way, was = going.seen.get(s.id) ?? at;
        going.seen.set(s.id, at);
        const d = hypot2(p.x - _from.x, p.z - _from.z), wide = (S.half + io.radius(s)) / Math.max(d, 1); // `at`: how far round it is yet to go to them
        if (going.met.includes(s.id) || at > wide || was < -wide || Math.abs(at) > 1 || d > S.to || Math.abs(p.y - _from.y - slope * d) * flat > S.half + io.radius(s) || hidden(_from, p)) return;
        going.met.push(s.id);
        io.hurt(s, S.damage, p.clone(), _from.clone().sub(p).normalize());
      });
      if (k >= 1) attacks.sweep = null;
    }
    if (l) draws(l);
    if (l && l.t <= 0) {
      attacks.lines.length = 0;
      attacks.sweep = { from: new Vector3().copy(l.from), to: new Vector3().copy(l.to), t: 0, way: l.way, yaw: l.yaw, pitch: l.pitch, run: dial.run, n: l.n, cuts: false, seen: new Map(), met: [] };
      w.kicked = io.now();
      io.tell('fired', l.from, null, { gun: 'sweep', way: _way.clone() });
      if (l.n < Math.min(S.more, gait.broken)) line(S.again, S.stops, -l.way, l.n + 1, who, l.yaw + l.way * S.arc, l.pitch);
    } else if (!l && !attacks.sweep) done('sweep');
  }

  function curtains(dt) {
    const C = table.curtain, going = attacks.curtain;
    if (going) {
      going.t += dt;
      io.each((s) => {
        if (going.met.includes(s.id) || !under(s.flight, C.wide + io.radius(s))) return;
        going.met.push(s.id);
        const { position: p } = s.flight;
        io.hurt(s, C.damage, p.clone(), up.set(0, 1, 0).clone());
      });
      if (going.t >= C.lasts) attacks.curtain = null;
      return;
    }
    if (lit.curtain < 0) return void begins('curtain', dt);
    meant('curtain');
    lit.curtain += dt;
    if (lit.curtain < C.warn) return;
    attacks.curtain = { t: 0, met: [] };
    io.tell('poured', w.body.flight.position, null);
    done('curtain', C.lasts);
  }

  /** The rocket of tube `i`, put into `_from`, aimed where `who` will be, as long as that is before it: whether it is. */
  function leads(who, i) {
    onBody(gait, plan.rockets[i], _p);
    _from.set(_p[0], _p[1], _p[2]);
    if (!who.alive) return false;
    _way.copy(soon(who, _from.distanceTo(who.flight.position) / table.rockets.speed)).sub(_from).normalize();
    const before = Math.abs(wrap(Math.atan2(-_way.x, -_way.z) - gait.yaw)) <= table.rockets.ahead;
    if (before) rack.way.copy(_way);
    return before;
  }

  function rockets(dt) {
    const R = table.rockets, n = plan.rockets.length;
    if (rack.left > 0) {
      for (rack.next -= dt; rack.next <= 0 && rack.left > 0; rack.next += R.every) {
        const i = n - rack.left--;
        leads(rack.who, i); // (or, out of reach of that now, the way the last one went)
        _way.copy(rack.way);
        across.set(-_way.z, 0, _way.x).normalize();
        up.crossVectors(across, _way);
        _way.addScaledVector(across, ((i % 5) - 2) * rack.apart).addScaledVector(up, (i < 5 ? 0.5 : -0.5) * rack.apart).normalize();
        io.bolt(_from, _way, R);
        io.tell('fired', _from, null, { gun: 'rockets', way: _way.clone() });
      }
      attacks.rockets = 1 - rack.left / n;
      return;
    }
    if (lit.rockets < 0) return void begins('rockets', dt, lit.sweep < 0); // (what takes you out of the one is not what takes you out of the other)
    const who = meant('rockets');
    lit.rockets += dt;
    attacks.rockets = 0;
    if (lit.rockets < R.warn) return;
    if (!who || !MAY.rockets(who.flight) || !leads(who, 0)) return done('rockets');
    const apart = Math.tan(R.apart * DEG);
    Object.assign(rack, { who, left: n, next: 0, apart: armed() ? apart : clamp(R.wide / off(who.flight), apart, WIDEST) });
    done('rockets', off(who.flight) / R.speed);
  }

  return {
    step(dt) {
      sweeps(dt);
      curtains(dt);
      rockets(dt);
    },
    /** Its beam gun looks after you, slowly. */
    follow(dt) {
      if (lit.sweep >= 0 || !attacks.prey || !armed()) return;
      const { position: p } = attacks.prey.flight;
      hangs();
      look(Math.atan2(-(p.x - pivot.x), -(p.z - pivot.z)), Math.atan2(p.y - pivot.y, hypot2(p.x - pivot.x, p.z - pivot.z)), (SWINGS / 3) * dt);
    },
    missile: (M) => (armed() ? M.damage : M.alone),
    mark: () => (lit.sweep >= 0 && meant('sweep')) || null,
    still: () => attacks.sweep !== null || attacks.lines[0]?.stopped === true,
    end() {
      attacks.lines.length = rack.left = attacks.rockets = 0;
      attacks.sweep = attacks.curtain = null;
    },
  };
}
