// What a great walker does to whoever fights it (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): each
// attack rests, shows itself, then falls. Parts broken shorten the rests, never the showing. Whom each is for is the bosses' own
// rule (bossquarry.js): you, sometimes one of your wing, the wing while you are out of its reach. sim/walkerfight.js steps them.
import { Vector3 } from 'three';
import { aimAt, mouthOf, raiseFoot } from '../gen/walkergait.js';
import { curveAhead, leadTarget, readTurn } from './ai.js';
import { markFor, pickGunMark, restAfter, showsTill, spend } from './bossquarry.js';
import { hypot2 } from './hypot.js';

const DEG = Math.PI / 180;
/** Its rests go by this share faster for each of its parts broken, up to KNEES_TO_OPEN of them. */
export const QUICKER = 0.2;
/**
 * Seconds of `rest` and of `warn`, damage before its scale (walkerfight.js walkerHits), and how far off each is begun (`from`, `to`):
 * - `shell`: a line follows its mark and stops for the last `hold` of the warning, then one shell down it, to burst `blast` wide where
 *   its mark will be. Once `twice` knees are gone a second comes `again` later, its own line stopping for the last `stops`.
 * - `cone`: `to` off its mouth, `rounds` of the same barrel's, spread `spread` degrees each way, thickest in the middle.
 * - `guns`: two of its turrets, `shots` each, `every` so long. - `stamp`: a ring of dust `reach` round, below `low`.
 * - `missiles`: a pair at whoever is higher over it than its great gun lifts, as far off as that reaches: no place a gun of yours reaches
 *   it from is out of reach of all of it. They fly as every enemy's do, or as fast as brings them there `within` so long;
 *   `beyond` that far, where its turrets hardly reach, `more` pairs together, and begun a little under the gun's lift (UNDER).
 * - `vents`: its core, once it is open: fire `reach` round for `lasts`.
 */
export const ATTACKS = Object.freeze({
  shell: Object.freeze({ from: 150, to: 1500, rest: 4.4, warn: 2.6, hold: 0.7, speed: 600, blast: 30, damage: 44, twice: 2, again: 0.9, stops: 0.4 }),
  cone: Object.freeze({ from: 0, to: 260, rest: 4, warn: 1.1, rounds: 16, spread: 9, speed: 320, size: 1.4, damage: 9 }),
  guns: Object.freeze({ to: 500, rest: 3, warn: 0.5, shots: 4, every: 0.14, speed: 240, spread: 1, damage: 6 }),
  stamp: Object.freeze({ to: 120, low: 95, rest: 6, warn: 1.3, reach: 150, speed: 130, damage: 24 }),
  missiles: Object.freeze({ to: 1500, rest: 7, warn: 1.2, damage: 10, within: 4.5, beyond: 450, more: 3 }),
  vents: Object.freeze({ to: 240, rest: 7, warn: 1.3, reach: 85, lasts: 0.5, damage: 26 }),
});
/** Woken, each has this much of its rest behind it. */
const READY = 0.6;
const AIMS = 1.5, SWINGS = 2.6; // its great gun is laid, and its turrets swing, this fast (radians a second)
const SLAM = 0.16;             // a raised foot comes down in the last of its warning
const PULLED = 0.35;           // one of its great gun's is begun with its mark this much further round than the gun reaches: it turns onto it
const HIGHER = 0.05;           // …and this much higher
const UNDER = 0.07;            // far off, its missiles begin this much under its great gun's lift: at the end of that its shell passes under you
const STEEP = 0.75;            // one with no great gun sends its missiles at whoever is seen this steeply over it (radians)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _from = new Vector3(), _way = new Vector3(), _to = new Vector3(), _at = [0, 0, 0], _dir = [0, 0, 0], _aim = { yaw: 0, pitch: 0, run: 0 };

/**
 * The attacks of walker `w`. `io` is the world's: `{ sim, seen(), ground(x, z), each(fn), radius(ship), spread(way, degrees, out), hurt(ship, damage, at, from), bolt(from, way, spec),
 * shell(from, way, spec, life), missile(from, way, damage, who, speed) no slower than any, ring(at, radius, life), tell(what, pos, who, more), now() }`: the sim's time.
 */
export function createAttacks(w, io) {
  const { sim } = io, { plan, gait, core } = w, great = plan.guns.findIndex((g) => g.kind === 'great'), body = w.body.flight.position;
  const turrets = plan.guns.map((g, i) => (g.kind === 'turret' ? i : -1)).filter((i) => i >= 0);
  const rests = Object.fromEntries(Object.keys(ATTACKS).map((k) => [k, 0])), lit = Object.fromEntries(Object.keys(ATTACKS).map((k) => [k, -1])); // `lit`: seconds into its warning, -1 none
  const read = { turn: new Vector3(), seen: null }, eye = { ai: {}, flight: { position: body } }; // how you turn; its turrets' one eye
  const burst = { pair: [], left: 0, next: 0, who: null };
  const attacks = {
    lit, read,
    lines: [],     // its great gun's red lines: { from, to, t: seconds to its shot, stopped }
    ring: null,    // its stamp's: { x, y, z, r, met }
    vent: null,    // its core's fire: { t, met }
    pair: burst.pair, // the turrets that are lit or firing
    prey: null,    // the ship it turns to
    begin, step, end, still: () => attacks.lines[0]?.stopped === true, // it turns no further
  };
  let pace = 1, foot = -1, seen = false; // `seen`: whether it can see you, this step

  const flat = (f) => hypot2(f.position.x - body.x, f.position.z - body.z);
  const off = (f) => f.position.distanceTo(body);
  /** How far round from its front `f` is. */
  const round = (f) => Math.abs(wrap(Math.atan2(-(f.position.x - body.x), -(f.position.z - body.z)) - gait.yaw));
  /** How steeply over it `f` is (radians). */
  const steep = (f) => Math.atan2(f.position.y - body.y, flat(f));
  /** Whether its great gun can be brought onto `f`, or nearly: before it, and no higher than its barrel lifts. */
  const ahead = (f) => round(f) < plan.guns[great].arc + PULLED && steep(f) < plan.guns[great].lift + HIGHER;
  const over = (f) => f.position.y - io.ground(f.position.x, f.position.z);
  const MAY = {
    shell: (f) => off(f) >= ATTACKS.shell.from && off(f) <= ATTACKS.shell.to && ahead(f),
    cone: (f) => {
      mouth(great, 0);
      return _from.distanceTo(f.position) <= ATTACKS.cone.to && ahead(f);
    },
    guns: (f) => off(f) <= ATTACKS.guns.to,
    stamp: (f) => flat(f) <= ATTACKS.stamp.to && over(f) <= ATTACKS.stamp.low,
    missiles: (f) => off(f) <= ATTACKS.missiles.to && steep(f) >= (great < 0 ? STEEP : plan.guns[great].lift + (off(f) > ATTACKS.missiles.beyond ? -UNDER : HIGHER)),
    vents: (f) => f.position.distanceTo(core.flight.position) <= ATTACKS.vents.to,
  };
  const ANY = () => true;

  /** `name` rests for `dt`, and with somebody it may go for begins: whom, or null. */
  function begins(name, dt, free = true) {
    rests[name] = Math.max(0, rests[name] - dt * pace);
    if (rests[name] > 0 || !free) return null;
    const who = markFor(core, sim, name, { seen, may: MAY[name], squad: true });
    if (!who) return null;
    lit[name] = 0;
    io.tell(name, who.flight.position, who);
    return who;
  }
  /** Whom `name`, under way, is for: null once they are gone or cloaked, and it goes off where it was laid. */
  const meant = (name) => markFor(core, sim, name, { seen, may: ANY, held: true, squad: true });
  /** `name` has gone off, and is seen `till` seconds more. */
  function done(name, till = 0) {
    if (till > 0) showsTill(core, name, sim.time + till);
    rests[name] = restAfter(core, name, ATTACKS[name].rest, sim.time, ATTACKS[name].warn, pace);
    spend(core, name);
    lit[name] = -1;
  }

  /** Dial `i` turned for `dt` to look at `to`, at most `fast` a second. */
  function lay(i, to, fast, dt) {
    const dial = w.aim[i];
    _at[0] = to.x; _at[1] = to.y; _at[2] = to.z;
    const right = aimAt(gait, plan.guns[i], _at, _aim), by = fast * dt;
    dial.yaw += clamp(wrap(_aim.yaw - dial.yaw), -by, by);
    dial.pitch += clamp(_aim.pitch - dial.pitch, -by, by);
    return right;
  }
  /** Mouth `m` of gun `i` as it is laid: where into `_from`, the way it looks into `_way`. */
  function mouth(i, m) {
    mouthOf(gait, plan.guns[i], w.aim[i], m, _at, _dir);
    _from.set(_at[0], _at[1], _at[2]);
    _way.set(_dir[0], _dir[1], _dir[2]);
  }

  /** Where `who` will be in `t` seconds as they fly now, into `_to`: you round the turn you are in. */
  const soon = (who, t) => curveAhead(who.flight.position, who.flight.velocity, who === sim.player ? read.turn : sim.zero, t, _to);

  /** A red line of its great gun's, `t` before its shot, that stops for the last `stops`. */
  const line = (t, stops) => attacks.lines.push({ from: new Vector3(), to: new Vector3(), t, stops, stopped: false, far: ATTACKS.shell.from });

  function shells(dt) {
    const S = ATTACKS.shell;
    if (attacks.lines.length === 0) {
      if (begins('shell', dt, lit.cone < 0)) line(S.warn, S.hold);
      return;
    }
    const l = attacks.lines[0], who = meant('shell');
    lit.shell += dt;
    l.t -= dt;
    mouth(great, 0);
    l.from.copy(_from);
    if (!l.stopped && who) {
      soon(who, Math.max(0, l.t) + l.from.distanceTo(who.flight.position) / S.speed);
      l.far = clamp(l.from.distanceTo(_to), 60, S.to * 1.1);
      lay(great, _to, AIMS, dt);
      mouth(great, 0);
    }
    l.to.copy(l.from).addScaledVector(_way, l.far);
    if (!l.stopped && l.t <= l.stops) {
      l.stopped = true;
      io.ring(l.to, S.blast, l.t + l.far / S.speed);
    }
    if (l.t > 0) return;
    attacks.lines.length = 0;
    io.shell(l.from, _way, S, l.far / S.speed);
    w.kicked = io.now();
    io.tell('fired', l.from, null, { gun: 'shell', way: _way.clone() });
    if (gait.broken >= S.twice && !l.second) {
      line(S.again, S.stops);
      attacks.lines[0].second = true;
      return;
    }
    done('shell', l.far / S.speed);
  }

  function cones(dt) {
    const C = ATTACKS.cone;
    if (lit.cone < 0) return void begins('cone', dt, attacks.lines.length === 0);
    const who = meant('cone');
    lit.cone += dt;
    if (who) {
      mouth(great, 0);
      soon(who, Math.max(0, C.warn - lit.cone) + _from.distanceTo(who.flight.position) / C.speed);
      lay(great, _to, AIMS, dt);
    }
    if (lit.cone < C.warn) return;
    mouth(great, 0);
    for (let i = 0; i < C.rounds; i++) io.bolt(_from, io.spread(_way, (C.spread * (i + 1)) / C.rounds, _to), C); // thickest at its middle
    w.kicked = io.now();
    io.tell('fired', _from, null, { gun: 'cone', way: _way.clone() });
    done('cone');
  }

  function guns(dt) {
    const G = ATTACKS.guns;
    pickGunMark(eye, core, sim, dt, MAY.guns);
    if (lit.guns < 0) {
      rests.guns = Math.max(0, rests.guns - dt * pace);
      if (rests.guns > 0) return;
      const who = eye.ai.quarry ?? (seen && MAY.guns(sim.player.flight) ? sim.player : null);
      if (!who) return;
      burst.who = who;
      // The two that look nearest its way.
      const { position: p } = who.flight, miss = (i) => { const g = plan.guns[i]; return Math.max(0, Math.abs(wrap(Math.atan2(-(p.x - body.x), -(p.z - body.z)) - gait.yaw - g.rest)) - g.arc); };
      burst.pair.length = 0;
      for (const i of [...turrets].sort((a, b) => miss(a) - miss(b)).slice(0, 2)) if (miss(i) === 0) burst.pair.push(i);
      if (burst.pair.length === 0) return;
      lit.guns = 0;
      burst.left = G.shots;
      burst.next = G.warn;
      io.tell('guns', p, who);
      return;
    }
    lit.guns += dt;
    const { flight, alive } = burst.who, kept = alive && (burst.who !== sim.player || seen);
    for (const i of burst.pair) {
      if (kept) {
        mouth(i, 0);
        if (!leadTarget(_from, flight.position, flight.velocity, G.speed, _to)) _to.copy(flight.position);
        lay(i, _to, SWINGS, dt);
      }
    }
    while (burst.left > 0 && lit.guns >= burst.next) {
      for (const i of burst.pair) {
        mouth(i, burst.left % 2);
        io.bolt(_from, io.spread(_way, G.spread, _to), G);
      }
      io.tell('fired', _from, null, { gun: 'guns', way: _way.clone() });
      burst.left--;
      burst.next += G.every;
    }
    if (burst.left > 0) return;
    lit.guns = -1;
    burst.pair.length = 0;
    rests.guns = G.rest;
  }

  function stamps(dt) {
    const S = ATTACKS.stamp;
    if (lit.stamp < 0) {
      if (w.open) return;
      const who = begins('stamp', dt);
      if (!who) return;
      let near = Infinity;
      foot = -1;
      gait.legs.forEach((l, i) => {
        const d = hypot2(l.foot[0] - who.flight.position.x, l.foot[2] - who.flight.position.z);
        if (!l.broken && d < near) [near, foot] = [d, i];
      });
      return;
    }
    if (w.open || gait.legs[foot].broken) return lower(); // its leg went from under it
    meant('stamp');
    lit.stamp += dt;
    raiseFoot(gait, foot, Math.min(1, lit.stamp / (S.warn - SLAM - 0.3), Math.max(0, (S.warn - lit.stamp) / SLAM)));
    if (lit.stamp < S.warn) return;
    const [x, y, z] = gait.legs[foot].foot;
    raiseFoot(gait, -1, 0);
    attacks.ring = { x, y, z, r: 0, met: [] };
    io.tell('stamped', _to.set(x, y, z), null);
    done('stamp', S.reach / S.speed);
  }
  function lower() {
    raiseFoot(gait, -1, 0);
    if (lit.stamp >= 0) done('stamp');
  }
  /** Its ring of dust runs out, and strikes whoever is low as it passes them. */
  function runs(dt) {
    const S = ATTACKS.stamp, { ring } = attacks;
    if (!ring) return;
    ring.r += S.speed * dt;
    io.each((s) => {
      const { position: p } = s.flight, d = hypot2(p.x - ring.x, p.z - ring.z);
      if (ring.met.includes(s.id) || d > ring.r + io.radius(s) || d < ring.r - S.speed * dt - io.radius(s) - 4 || over(s.flight) > S.low) return;
      ring.met.push(s.id);
      io.hurt(s, S.damage, p.clone(), _to.set(ring.x, p.y, ring.z).sub(p).normalize().clone());
    });
    if (ring.r >= S.reach) attacks.ring = null;
  }

  function missiles(dt) {
    const M = ATTACKS.missiles;
    if (lit.missiles < 0) return void begins('missiles', dt);
    const who = meant('missiles');
    lit.missiles += dt;
    if (lit.missiles < M.warn) return;
    if (who) {
      const { m } = gait;
      const far = off(who.flight), pairs = far > M.beyond ? M.more : 1;
      for (let k = 0; k < pairs; k++) for (const [x, y, z] of plan.hatches) {
        _from.set(body.x + m[0] * x + m[1] * y + m[2] * z, body.y + m[3] * x + m[4] * y + m[5] * z, body.z + m[6] * x + m[7] * y + m[8] * z);
        _way.set(m[1], m[4], m[7]);
        io.missile(_from.addScaledVector(_way, 6 + 12 * k), _way, M.damage, who, far / M.within);
      }
      io.tell('fired', _from, null, { gun: 'missiles', way: _way.clone() });
    }
    done('missiles', 6);
  }

  function vents(dt) {
    const V = ATTACKS.vents, at = core.flight.position;
    if (attacks.vent) {
      const { vent } = attacks;
      vent.t += dt;
      io.each((s) => {
        const { position: p } = s.flight;
        if (vent.met.includes(s.id) || p.distanceTo(at) > V.reach + io.radius(s)) return;
        vent.met.push(s.id);
        io.hurt(s, V.damage, p.clone(), at.clone().sub(p).normalize());
      });
      if (vent.t >= V.lasts) attacks.vent = null;
    }
    if (!w.open) return;
    if (lit.vents < 0) return void begins('vents', dt);
    meant('vents');
    lit.vents += dt;
    if (lit.vents < V.warn) return;
    attacks.vent = { t: 0, met: [] };
    io.tell('vented', at, null);
    done('vents', V.lasts);
  }

  /** It is woken. */
  function begin() {
    for (const k of Object.keys(rests)) rests[k] = ATTACKS[k].rest * (1 - READY);
  }

  /** `dt` of its fight, `broken` of its parts gone. */
  function step(dt, broken) {
    pace = 1 + QUICKER * broken;
    seen = io.seen();
    readTurn(read, seen ? sim.player.flight : NOBODY, dt);
    if (great >= 0) {
      cones(dt); // near enough for it, before a shell
      shells(dt);
    }
    guns(dt);
    stamps(dt);
    runs(dt);
    missiles(dt);
    vents(dt);
    attacks.prey = (lit.shell >= 0 && meant('shell')) || (lit.cone >= 0 && meant('cone')) || (seen ? sim.player : eye.ai.quarry ?? null);
    if (great >= 0 && attacks.prey && attacks.lines.length === 0 && lit.cone < 0) lay(great, attacks.prey.flight.position, AIMS / 2, dt); // it follows you round
  }

  /** Over: it goes back to its work, or dies. What it has let go flies on. */
  function end() {
    for (const k of Object.keys(lit)) {
      lit[k] = -1;
      spend(core, k);
    }
    attacks.lines.length = burst.pair.length = 0;
    attacks.ring = attacks.vent = attacks.prey = burst.who = null;
    raiseFoot(gait, -1, 0);
  }

  return attacks;
}
const NOBODY = Object.freeze({ velocity: new Vector3() });
