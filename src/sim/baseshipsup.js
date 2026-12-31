// The base's own ships in a fight in space over it (the home-planet design's §4 "In space"): up to eight rise from the planet in one group a
// few seconds after you come out over it, and pass you on their way to the fight; as one falls or goes down hurt the next that waits comes
// up. One at RETREAT_AT of its hull goes to a free berth of your satellite's (satellite.js) and is mended there; with none it dives home, is gone once in the planet's air, and comes up again mended after REPAIR_TIME. Who they
// are, how tough and how they fight: baseships.js, whose roster over the ground is another way home. Two of them go with you (one with two or three up, none with one), the rest stand
// between the way down and whoever comes for it (createDuties there). The outposts' ships keep by their hills.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { MEDICAL, levelLeft } from './base.js';
import { beaconsKept } from './baseboth.js';
import { UP_MOST, WITH_YOU, asKept, beaconSpec, createDuties, goesWith, onLine, ownSpec, STRIP_HOST } from './baseships.js';
import { REPAIR_TIME, RETREAT_AT } from './capitalraid.js';

const FIRST = 5;                // s after you arrive that the first of them rise
const RISE = Object.freeze({ takes: 9, alone: 6, speed: 95, joins: 42, ahead: 72, off: 9, apart: 13 }); // s the group takes up to you, and one alone to over the way down; how fast they are then, alone and with you (faster, they would swing round behind you first); how far ahead of you they come up, how far to a side of your nose the nearest are, and how far from each other
const NEXT = 1.5;               // s between two that come up alone
const DIVE = Object.freeze({ takes: 4, from: 90 }); // s from over the way down till the planet's air has it; how near it comes to that by itself
const BEAT = Object.freeze({ out: [160, 420], high: [40, 240], arc: 1.1, there: 70, clear: 220 }); // with nobody to fight they go to and fro before the way down, on the side the attack comes from: so far out, so high over it and at most so far round (radians), and never so near the middle of your satellite
const COME = Object.freeze({ out: 380, high: 240, apart: 38 }); // where the Beacon's come in, round the way down
/** Units from the way down within which those that guard it meet whoever comes: farther out he is yours to go for, and what you leave they take. */
export const GUARD = 760;
const BERTH = Object.freeze({ boosts: 150, from: 110, takes: 2, leaves: 1, out: 45 }); // it boosts till so near the way into its berth, is drawn in from so near that, in so long, and let out in so long, at so many u/s
const SHARES = 0.3;             // s between two looks at who goes with you
const BEACONS = 16;             // the place on the roster of the first of the Beacon's
const TURN = 3;                 // rad/s at most, on its way
const UP = new Vector3(0, 1, 0);

/**
 * `world`: as createBaseShips's; `out`: the way up from the base; `home`: where it lies; `over`: over the way down, where one hurt makes for; `way`: which way the attack comes from.
 * `sat`: your satellite, or null: while it is whole they come sooner and mend at its berths.
 * It gives what createBaseShips does, but for what stands at a berth.
 * `from`: how each of those on `duty` was left (baseboth.js shipKept), in an attack fought below as well: then two alone fly with you, those who did below at your side at once, the others hold the ground
 * ('holds'), and as one of the two is lost or goes home the next comes up. `two`: it is such an attack: two at most are up.
 */
export function createShipsUp({ sim, emit, ship }, { rng, base, broken, out, home, over, way, duty = undefined, from = null, two = false, sat = null }) {
  const ships = [], ids = new Set(), side = new Vector3().crossVectors(out, way), _at = new Vector3(), _way = new Vector3(), _q = new Quaternion(), _m = new Matrix4();
  // One of the base's own: `at` 'waits', 'rises', 'up', 'berths' (making for a berth of the satellite's), 'docks' (drawn into it), 'lies' (in it), 'leaves' (let out), 'home' (making for the way down), 'dives', 'mends', 'bay' (shot down, a new hull coming) or 'gone'.
  const own = onLine(base, duty).map((o) => ({ ...o, kept: null, at: 'waits', left: 0, again: false, w: null, t: 0, takes: 0, from: new Vector3(), out: new Vector3(), to: new Vector3(), on: new Vector3(), joins: false, by: new Vector3(), berth: null })); // (`joins`: on its way up to you, wherever you are, to `by` from you)
  if (from) from.forEach(({ at, left, again, hull, shield, withYou, slot }, n) => Object.assign(own[n], { at: at === 'stands' ? 'waits' : at === 'up' && !withYou ? 'holds' : at, left, again, kept: at === 'up' || at === 'berth' ? { hull, shield, withYou, slot } : null }));
  const turn = own.filter(({ at }) => at === 'waits' || at === 'holds'), most = two ? WITH_YOU.ships : UP_MOST;
  const guards = Object.freeze({ at: over, r: GUARD });
  const free = [], shareDuties = createDuties(two);
  const soon = sat?.as.alert ?? { sets: FIRST, takes: RISE.takes };
  let wait = soon.sets, first = from === null, shares = 0, back = from !== null;
  const bay = () => levelLeft(base, 'medical', broken);
  /** With nobody to fight: the next place on ship `w`'s round, its `n`th, `some(k)` a draw of its own. */
  const beat = { there: BEAT.there, next(w, n, some, to) {
    beatPoint(w, n, some, to);
    if (!sat) return;
    const { position: mid } = sat.body.flight, d = to.distanceTo(mid);
    if (d < BEAT.clear) to.sub(mid).multiplyScalar(BEAT.clear / d).add(mid); // (out of the satellite's way)
  } };
  function beatPoint(w, n, some, to) {
    const a = (w.beat % 4 < 2 ? 1 : -1) * (n % 2 ? 1 : -1) * BEAT.arc * some(1), r = BEAT.out[0] + (BEAT.out[1] - BEAT.out[0]) * some(2);
    return to.copy(over).addScaledVector(way, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r).addScaledVector(out, BEAT.high[0] + (BEAT.high[1] - BEAT.high[0]) * some(3));
  }

  /** Those that are up and fight for themselves, by the line: none of the base's own on its way up, making for home or a berth hurt, in one or diving. */
  function flying() {
    free.length = 0;
    for (const o of own) if (o.at === 'up' && o.w?.alive) free.push(o.w);
    for (const w of ships) if (w.beat >= BEACONS && w.alive) free.push(w);
    return free;
  }
  function enrol(w, n) {
    Object.assign(w, { beat: n, home: beat, keeps: null, guards: null, withYou: null, firstFor: null });
    ids.add(w.id);
    ships.push(w);
    return w;
  }
  /** Those who flew with you below are at your side; and who lay in a berth as you went down lies there. */
  function comeBack() {
    back = false;
    const f = sim.player.flight;
    for (const o of own) {
      if (o.at === 'berth') {
        const b = sat.berths[o.kept.slot];
        o.w = asKept(enrol(ship(ownSpec(o), b.pos, _at.copy(b.pos).add(b.out), true), o.n), o.kept.hull, o.kept.shield);
        Object.assign(b, { ship: o.w, held: true, jaw: 1 });
        o.w.flight.quaternion.copy(b.quaternion);
        o.w.taxi = Object.assign(o, { at: 'lies', berth: b, kept: null });
      }
      if (o.at !== 'up') continue;
      _at.set((o.kept.withYou === 'left' ? -1 : 1) * WITH_YOU.off, 4, 20).applyQuaternion(f.quaternion).add(f.position);
      o.w = asKept(enrol(ship(ownSpec(o), _at, _way.set(0, 0, -1).applyQuaternion(f.quaternion).add(_at), true), o.n), o.kept.hull, o.kept.shield);
      goesWith(o.w, o.kept.withYou);
    }
  }
  /** `o` leaves the ground, `n`th of the group that comes up into your view, or alone (null) up over the way down. */
  function send(o, n) {
    const { quaternion: q } = sim.player.flight, row = n === null ? 0 : n - (most - 1) / 2;
    o.from.copy(home).addScaledVector(side, row * 9).addScaledVector(way, n === null ? 0 : -(n % 2) * 14);
    o.out.copy(out).multiplyScalar(RISE.speed * 0.4);
    if (n === null) o.to.copy(over).addScaledVector(side, rng.range(-60, 60));
    else o.by.set(Math.sign(row) * RISE.off + row * RISE.apart, 9 * (n % 3) - 5, 18 * (n % 2) - RISE.ahead).applyQuaternion(q);
    if (n === null) o.on.copy(way).multiplyScalar(RISE.speed);
    else o.on.set(0, 0, -RISE.joins).applyQuaternion(q);
    o.w = enrol(ship(ownSpec(o), o.from, _at.copy(o.from).add(out), true), o.n);
    if (o.kept) asKept(o.w, o.kept.hull, o.kept.shield);
    o.kept = null;
    Object.assign(o, { at: 'rises', t: 0, takes: n === null ? RISE.alone : soon.takes, joins: n !== null });
    o.w.taxi = o;
  }
  /** `o`, `n`th of the group, is there as you come out: the satellite saw them in time. */
  function stands(o, n) {
    send(o, n);
    const { flight: f } = sim.player, w = o.w;
    w.flight.position.copy(f.position).add(o.by);
    w.flight.quaternion.copy(f.quaternion);
    w.flight.velocity.copy(o.on);
    w.taxi = null;
    o.at = 'up';
  }
  /** `o` lets go of its berth, to go on as it is: out of its jaws, if it lay in them. */
  function unberth(o) {
    const { berth: b, w } = o;
    if (b.ship === w) sat.leave(b);
    if (o.at !== 'berths') w.flight.velocity.copy(b.out).multiplyScalar(BERTH.out);
    w.taxi = w.dock = o.berth = null;
    o.at = 'up';
  }
  /** `o`, hurt, goes for a berth, on its way to it, or in it, a step on. */
  function berths(o) {
    const { w, berth: b } = o, { flight: f } = w;
    if (o.at === 'leaves') return;
    if (b.ship !== w) return unberth(o); // the satellite is broken, or seared
    if (o.at !== 'berths') return;
    w.dock.point.copy(sat.wayTo(b, f.position));
    if (f.position.distanceTo(b.off) > BERTH.from || !w.dock.point.equals(b.off)) return;
    o.left = sat.as.repair;
    path(o, 'docks', BERTH.takes, f.position, f.velocity, b.pos, _way.copy(b.out).multiplyScalar(-12));
    w.dock = null;
    w.taxi = o;
  }
  /** `o`'s way is laid: from `a` at velocity `u` to `b` at `v` in `takes` s. */
  function path(o, at, takes, a, u, b, v) {
    o.from.copy(a);
    o.out.copy(u);
    o.to.copy(b);
    o.on.copy(v);
    Object.assign(o, { at, t: 0, takes, joins: false });
  }
  /** `o` was shot down: a new hull from the Medical bay in a while, once, else it is broken. */
  function lose(o) {
    if (o.berth?.ship === o.w) sat.leave(o.berth);
    o.w = o.berth = null;
    if (!o.again && bay() > 0) Object.assign(o, { at: 'bay', again: true, left: MEDICAL[bay()] * (sat?.whole ? sat.as.bay : 1) });
    else {
      o.at = 'gone';
      broken.push(`ship${o.i}`);
    }
  }
  const flies = (o) => o.w !== null;
  /** Those shot down since the last step are told of. */
  function count() { for (const o of own) if (o.w && !o.w.alive) lose(o); }

  return {
    ships,
    has: (id) => ids.has(id) || (sat !== null && id === sat.body.id), // (its shots count as theirs)
    /** How many of them are up and fight: those the duties are shared among, not all of `ships`. */
    up: () => flying().length,
    /** Those of the base's own, and what each is at. */
    own, count,
    /** The Beacon's that are up, for the record. */
    get beacons() { return beaconsKept(ships); },
    /** Of `keys`, what broke on the ground without you, the ships are gone for good. */
    lost(keys) {
      for (const o of own) {
        if (o.w || !keys.includes(`ship${o.i}`)) continue;
        o.at = 'gone';
        if (turn.includes(o)) turn.splice(turn.indexOf(o), 1);
      }
    },
    /** `kept`: as they were left, of those that were called already. */
    call(n, kept = null) {
      for (let i = 0; i < n; i++) {
        const at = over.clone().addScaledVector(way, -COME.out).addScaledVector(out, COME.high).addScaledVector(side, (i - (n - 1) / 2) * COME.apart);
        const w = enrol(ship(beaconSpec(i, rng), at, _at.copy(at).add(way)), BEACONS + i);
        if (kept) asKept(w, kept[i].hull, kept[i].shield);
      }
      if (!kept) emit({ type: 'baseShips', count: n });
    },
    /** `w`, on its way up or down (`w.taxi`), `dt` further along it. */
    lead(w, dt) {
      const o = w.taxi, { flight: f } = w;
      if (o.at === 'lies') { // held by its jaws, mended as it lies
        const { berth: b } = o, { dmg } = w, gone = Math.min(dt, o.left);
        f.velocity.set(0, 0, 0);
        f.position.copy(b.pos);
        f.quaternion.rotateTowards(b.quaternion, TURN * dt);
        f.throttle = 0;
        dmg.hull += ((dmg.hullMax - dmg.hull) * gone) / o.left;
        if ((o.left -= dt) > 1e-6) return;
        dmg.hull = dmg.hullMax;
        dmg.shield = dmg.shieldMax;
        sat.leave(b);
        return void path(o, 'leaves', BERTH.leaves, b.pos, _way.set(0, 0, 0), b.off, _at.copy(b.out).multiplyScalar(BERTH.out));
      }
      o.t = Math.min(o.takes, o.t + dt);
      if (o.at === 'rises' && o.joins) o.to.copy(sim.player.flight.position).add(o.by);
      const s = o.t / o.takes, T = o.takes, a = 2 * s ** 3 - 3 * s * s + 1, b = (s ** 3 - 2 * s * s + s) * T, c = 3 * s * s - 2 * s ** 3, d = (s ** 3 - s * s) * T;
      _at.copy(o.from).multiplyScalar(a).addScaledVector(o.out, b).addScaledVector(o.to, c).addScaledVector(o.on, d);
      if (sat && !o.berth) sat.keepOff(_at);
      f.velocity.copy(_at).sub(f.position).divideScalar(dt);
      f.position.copy(_at);
      if (f.velocity.lengthSq() > 1) f.quaternion.rotateTowards(_q.setFromRotationMatrix(_m.lookAt(_way.set(0, 0, 0), f.velocity, Math.abs(f.velocity.y) > 0.95 * f.velocity.length() ? way : UP)), TURN * dt);
      f.throttle = 1;
      if (s < 1) return;
      if (o.at === 'docks') {
        o.berth.held = true;
        o.at = 'lies';
        return void emit({ type: 'yourSat', what: 'mends', first: !sat.lies(), id: w.id, takes: o.left, pos: o.berth.pos.clone() });
      }
      w.taxi = null;
      if (o.at === 'leaves') return void Object.assign(o, { at: 'up', berth: null });
      if (o.at === 'rises') o.at = 'up';
      else { // the planet's air has it
        w.alive = false;
        emit({ type: 'despawn', id: w.id });
        Object.assign(o, { at: 'mends', left: REPAIR_TIME, w: null });
      }
    },
    /** `last`: no dropship and no cruiser of theirs is left or to come: there is nothing to guard, and they go out after the last raiders. */
    step(dt, over_ = false, last = false) {
      let up = 0;
      if (back) comeBack();
      for (const o of own) {
        const { w } = o;
        if (w && !w.alive) lose(o);
        if (o.berth) berths(o);
        if (o.at === 'bay' && bay() === 0) lose(o);
        if ((o.at === 'mends' || o.at === 'bay') && (o.left -= dt) <= 0) {
          o.at = 'waits';
          turn.push(o);
        }
        if (o.at === 'up' && w.dmg.hull <= RETREAT_AT * w.dmg.hullMax && !over_) {
          o.berth = sat?.berth(w) ?? null;
          o.at = o.berth ? 'berths' : 'home';
          w.dock = { cap: STRIP_HOST, bay: -1, phase: 'approach', leg: 0, point: over.clone(), ...(o.berth && { boosts: BERTH.boosts }) };
          Object.assign(w.mind, { foe: null, doing: 'escort', think: 0 });
          emit({ type: 'baseShipHome', id: w.id, ...(o.berth && { berth: true }) });
        }
        if (o.at === 'home' && w.flight.position.distanceTo(over) < DIVE.from) {
          o.from.copy(w.flight.position);
          o.out.copy(w.flight.velocity);
          o.to.copy(home);
          o.on.copy(out).multiplyScalar(-RISE.speed);
          Object.assign(o, { at: 'dives', t: 0, takes: DIVE.takes });
          w.dock = null;
          w.taxi = o;
        }
        if (flies(o)) up++;
      }
      if ((shares -= dt) <= 0) {
        shares = SHARES;
        shareDuties(flying(), last || two ? null : guards, SHARES);
      }
      for (let i = ships.length - 1; i >= 0; i--) if (!ships[i].alive) ships.splice(i, 1);
      if (over_ || (wait -= dt) > 0 || turn.length === 0 || up >= most) return;
      if (first) {
        first = false;
        const group = turn.splice(0, most);
        group.forEach((o, n) => (soon.takes > 0 ? send(o, n) : stands(o, n)));
        emit({ type: 'baseRise', count: group.length, pos: home.clone(), ...(sat && { seen: true, there: soon.takes === 0 }) });
        return;
      }
      send(turn.shift(), null);
      wait = NEXT;
    },
  };
}
