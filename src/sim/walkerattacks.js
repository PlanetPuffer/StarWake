// What a great walker does to whoever fights it (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): each
// attack rests, shows itself, then falls. Parts broken shorten the rests, never the showing. Whom each is for is the bosses' own
// rule (bossquarry.js): you, sometimes one of your wing, the wing while you are out of its reach. Here is what they all do: turrets,
// a stamp, missiles at whoever is over them, their core's fire; what only one does is in a file of its own (`OWN`). sim/walkerfight.js steps them.
import { Vector3 } from 'three';
import { aimAt, mouthOf, raiseFoot } from '../gen/walkergait.js';
import { curveAhead, leadTarget, readTurn } from './ai.js';
import { GREAT_GUN, greatGun } from './walkergreatgun.js';
import { GANTRY, gantrysOwn } from './walkergantry.js';
import { KEEP, keepsOwn } from './walkerkeep.js';
import { markFor, pickGunMark, restAfter, showsTill, spend } from './bossquarry.js';
import { hypot2 } from './hypot.js';

const DEG = Math.PI / 180;
/** Its rests go by this share faster for each of its parts broken, up to KNEES_TO_OPEN of them. */
export const QUICKER = 0.2;
/** What only one of them does, by walker: its attacks' table and what works them, given createAttacks' `kit`. */
const OWN = { siege: { table: GREAT_GUN, make: greatGun }, keep: { table: KEEP, make: keepsOwn }, gantry: { table: GANTRY, make: gantrysOwn } };
/** What a body's own part says where it has nothing of its own: `step(dt, broken)` it, `follow(dt)` whom it is turned to, `mark()` whom its own attacks under way are for, `off(f)` how far round it must turn for `f`, `missile(M)` how hard one of its missiles hits, `haste()` how many times its own pace it turns at, `still()` that it may not now, `busy()` that its turrets are not free, `end()` it. */
const PLAIN = { missile: (M) => M.damage, step() {}, follow() {}, mark: () => null, haste: () => 1, still: () => false, busy: () => false, end() {} };
const SHARED = {
  stamp: { to: 120, low: 95, rest: 6, warn: 1.3, reach: 150, speed: 130, damage: 24 },
  missiles: { to: 1500, rest: 7, warn: 1.2, damage: 10, within: 4.5, beyond: 450, more: 3 },
  vents: { to: 240, rest: 7, warn: 1.3, reach: 85, lasts: 0.5, damage: 26 },
};
/**
 * Each walker's attacks by name. Seconds of `rest` and of `warn`, damage before its scale (walkerfight.js walkerHits), and how far off each is begun (`from`, `to`):
 * - `guns`: two of its turrets that bear on its mark, `shots` each, `every` so long; with `reads` they are led round the turn it is in, not straight on. - `stamp`: a ring of dust `reach` round, below `low`.
 * - `missiles`: a pair at whoever is higher over it than its great gun lifts, as far off as that reaches: no place a gun of yours reaches
 *   it from is out of reach of all of it. They fly as every enemy's do, or as fast as brings them there `within` so long;
 *   `beyond` that far, where its turrets hardly reach, `more` pairs together, and begun a little under the gun's lift (UNDER).
 * - `vents`: its core, once it is open: fire `reach` round for `lasts`.
 * - the rest are one's own: walkergreatgun.js, walkerkeep.js, walkergantry.js.
 */
export const ATTACKS = Object.freeze(Object.fromEntries(Object.entries(OWN).map(([id, { table }]) => [id, Object.freeze(Object.fromEntries(Object.entries({ ...table, ...SHARED, ...table }).map(([k, v]) => [k, Object.freeze({ ...v })])))])));
/** Woken, each has this much of its rest behind it. */
const READY = 0.6;
const SWINGS = 2.6;            // its turrets swing this fast (radians a second)
const SLAM = 0.16;             // a raised foot comes down in the last of its warning
const UNDER = 0.07;            // far off, its missiles begin this much under its great gun's lift: at the end of that its shell passes under you
const HIGHER = 0.05;           // nearer, this much over it
const STEEP = 0.75;            // one with no great gun sends them at whoever is seen this steeply over it (radians)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _from = new Vector3(), _way = new Vector3(), _to = new Vector3(), _at = [0, 0, 0], _dir = [0, 0, 0], _aim = { yaw: 0, pitch: 0, run: 0 };

/**
 * The attacks of walker `w`. `io` is the world's: `{ sim, seen(), ground(x, z), each(fn), radius(ship), spread(way, degrees, out), hurt(ship, damage, at, from), bolt(from, way, spec),
 * shell(from, way, spec, life), missile(from, way, damage, who, speed, turn) no slower than any, ring(at, radius, life), tell(what, pos, who, more), now() }`: the sim's time.
 */
export function createAttacks(w, io) {
  const ATTACK = ATTACKS[w.id], { sim } = io, { plan, gait, core } = w, great = plan.guns.findIndex((g) => g.kind === 'great'), body = w.body.flight.position;
  const turrets = plan.guns.map((g, i) => (g.kind === 'turret' ? i : -1)).filter((i) => i >= 0);
  const rests = Object.fromEntries(Object.keys(ATTACK).map((k) => [k, 0])), lit = Object.fromEntries(Object.keys(ATTACK).map((k) => [k, -1])); // `lit`: seconds into its warning, -1 none
  const read = { turn: new Vector3(), seen: null }, eye = { ai: {}, flight: { position: body } }; // how you turn; its turrets' one eye
  const burst = { pair: [], left: 0, next: 0, who: null };
  const attacks = {
    lit, read, table: ATTACK,
    lines: [],     // the red lines of its great gun, or its wheel: { from, to, t: seconds to its shot, stopped }
    ring: null,    // its stamp's: { x, y, z, r, met }
    vent: null,    // its core's fire: { t, met }
    pair: burst.pair, // the turrets that are lit or firing
    prey: null,    // the ship it turns to
    blind: () => false, // whether it has a side with no gun
    begin, step, end,
    still: () => own.still(),  // it turns no further
    haste: () => own.haste(),
    off: () => (attacks.prey ? own.off(attacks.prey.flight) : 0), // how far round it wants to turn (radians, left up)
  };
  let pace = 1, foot = -1, seen = false; // `seen`: whether it can see you, this step

  const flat = (f) => hypot2(f.position.x - body.x, f.position.z - body.z);
  const off = (f) => f.position.distanceTo(body);
  /** How far round from its front `f` is (radians, left up). */
  const round = (f) => wrap(Math.atan2(-(f.position.x - body.x), -(f.position.z - body.z)) - gait.yaw);
  /** How steeply over it `f` is (radians). */
  const steep = (f) => Math.atan2(f.position.y - body.y, flat(f));
  /** How far turret `i` falls short of looking `at` radians round from its front: 0 if it bears there; never, once it is shot out. */
  const short = (i, at) => (w.guns[i]?.alive === false ? Infinity : Math.max(0, Math.abs(wrap(at - plan.guns[i].rest)) - plan.guns[i].arc));
  /** How many of its turrets bear `at` so far round. */
  const bears = (at) => { let n = 0; for (const i of turrets) if (short(i, at) === 0) n++; return n; };
  const over = (f) => f.position.y - io.ground(f.position.x, f.position.z);
  const MAY = {
    guns: (f) => off(f) <= ATTACK.guns.to && bears(round(f)) > 0,
    stamp: (f) => flat(f) <= ATTACK.stamp.to && over(f) <= ATTACK.stamp.low,
    missiles: (f) => off(f) <= ATTACK.missiles.to && steep(f) >= (great < 0 ? STEEP : plan.guns[great].lift + (off(f) > ATTACK.missiles.beyond ? -UNDER : HIGHER)),
    vents: (f) => f.position.distanceTo(core.flight.position) <= ATTACK.vents.to,
  };
  const ANY = () => true;

  /** `name` rests for `dt`, and with somebody it may go for begins: whom, or null. */
  function begins(name, dt, free = true) {
    rests[name] = Math.max(0, rests[name] - dt * pace);
    if (rests[name] > 0 || !free) return null;
    const who = markFor(core, sim, name, { seen, may: MAY[name], squad: true });
    if (!who) return null;
    lit[name] = 0;
    io.tell(name, who.flight.position, who, { warn: ATTACK[name].warn });
    return who;
  }
  /** Whom `name`, under way, is for: null once they are gone or cloaked, and it goes off where it was laid. */
  const meant = (name) => markFor(core, sim, name, { seen, may: ANY, held: true, squad: true });
  /** `name` has gone off, and is seen `till` seconds more. */
  function done(name, till = 0) {
    if (till > 0) showsTill(core, name, sim.time + till);
    rests[name] = restAfter(core, name, ATTACK[name].rest, sim.time, ATTACK[name].warn, pace);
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

  function guns(dt) {
    const G = ATTACK.guns;
    pickGunMark(eye, core, sim, dt, MAY.guns);
    if (lit.guns < 0) {
      rests.guns = Math.max(0, rests.guns - dt * pace);
      if (rests.guns > 0 || own.busy()) return;
      const who = eye.ai.quarry ?? (seen && MAY.guns(sim.player.flight) ? sim.player : null);
      if (!who) return;
      burst.who = who;
      // The two that look nearest its way.
      const at = round(who.flight);
      burst.pair.length = 0;
      for (const i of turrets) if (burst.pair.length < 2 && short(i, at) === 0) burst.pair.push(i);
      if (burst.pair.length === 0) return;
      lit.guns = 0;
      burst.left = G.shots;
      burst.next = G.warn;
      io.tell('guns', who.flight.position, who);
      return;
    }
    lit.guns += dt;
    for (let k = burst.pair.length - 1; k >= 0; k--) if (short(burst.pair[k], plan.guns[burst.pair[k]].rest) > 0) burst.pair.splice(k, 1); // shot out
    if (burst.pair.length === 0) burst.left = 0;
    const { flight, alive } = burst.who, kept = alive && (burst.who !== sim.player || seen);
    for (const i of burst.pair) {
      if (kept) {
        mouth(i, 0);
        if (G.reads) soon(burst.who, _from.distanceTo(flight.position) / G.speed); // round the turn you are in
        else if (!leadTarget(_from, flight.position, flight.velocity, G.speed, _to)) _to.copy(flight.position);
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
    const S = ATTACK.stamp;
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
    const S = ATTACK.stamp, { ring } = attacks;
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
    const M = ATTACK.missiles;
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
        io.missile(_from.addScaledVector(_way, 6 + 12 * k), _way, own.missile(M), who, far / M.within);
      }
      io.tell('fired', _from, null, { gun: 'missiles', way: _way.clone() });
    }
    done('missiles', 6);
  }

  function vents(dt) {
    const V = ATTACK.vents, at = core.flight.position;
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
    for (const k of Object.keys(rests)) rests[k] = ATTACK[k].rest * (1 - READY);
  }

  /** `dt` of its fight, `broken` of its parts gone. */
  function step(dt, broken) {
    pace = 1 + QUICKER * broken;
    seen = io.seen();
    readTurn(read, seen ? sim.player.flight : NOBODY, dt);
    own.step(dt, broken);
    guns(dt);
    stamps(dt);
    runs(dt);
    missiles(dt);
    vents(dt);
    attacks.prey = own.mark() || (seen ? sim.player : eye.ai.quarry ?? null);
    own.follow(dt);
  }

  /** Over: it goes back to its work, or dies. What it has let go flies on. */
  function end() {
    for (const k of Object.keys(lit)) {
      lit[k] = -1;
      spend(core, k);
    }
    burst.pair.length = 0;
    attacks.ring = attacks.vent = attacks.prey = burst.who = null;
    own.end();
    raiseFoot(gait, -1, 0);
  }

  const own = { ...PLAIN, off: round, ...OWN[w.id].make({ w, io, attacks, table: ATTACK, lit, rests, MAY, great, turrets, begins, meant, done, lay, mouth, soon, round, steep, off, short, bears, from: _from, way: _way, to: _to }) };
  return attacks;
}
const NOBODY = Object.freeze({ velocity: new Vector3() });
