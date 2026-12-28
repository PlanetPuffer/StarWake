// The Grafter's tendril and its stolen guns (docs/superpowers/specs/2026-12-23-bloom-ship-design.md): the tendril tears the
// gun off a hurt enemy close by, or takes it as that ship dies, and it grows onto the hull and fires by itself for the
// rest of the run. `sim.rack` is its state, which the view and the HUD read; createRack works it for the world. It works
// only on a ship with a `rack` record (see progress.js shipStats), and gun k stands on the ship's own pivot k (see
// pivots.js), so what the view draws is what fires.
import { Vector3 } from 'three';
import { leadTarget } from './ai.js';
import { inArc, mayFire } from './batteries.js';
import { riding } from './boss.js';
import { BATTERY } from './capitalraid.js';
import { gunStands } from './pieces.js';
import { ON_AIM, barrel, pivotPoint, turnPivot } from './pivots.js';

/**
 * The tendril: how far past its reach (the ship's: progress.js) it holds on, hull to hull (`slack`), the most of its hull
 * a ship may have left (`hurt`), the seconds it pulls (`light` ships, and the `heavy`), and how many times as fast every
 * stolen gun fires (`fed`) once it has eaten a gun it does not need.
 */
export const TENDRIL = { slack: 20, hurt: 0.5, light: 0.6, heavy: 1.5, fed: 1.5 }; // not frozen: tests/tools/sideships.mjs tries other numbers

/**
 * The stolen guns: which roles carry one (`from`), what it is `worth` (the higher takes the place of the lower), the
 * seconds between its shots (`every`), a shot's `damage` (Sap on it), its `reach` to a target's hull (from `near`, for
 * the Lance), a shot's `speed` and the cone in degrees it leaves the barrel in (`spread`). Set from the sim (`node
 * tests/tools/sideships.mjs sim --ship grafter`), for what they do beside your own gun.
 */
export const STOLEN = {
  repeater: { from: ['dart', 'strafer', 'grazer'], worth: 1, every: 0.5, damage: 1.25, reach: 300, speed: 600, spread: 6 },
  lance: { from: ['sniper', 'aegis'], worth: 2, every: 5, damage: 6.2, near: 200, reach: 600 },
  cannon: { from: ['gunboat', 'warden', 'tether', 'reaver'], worth: 3, every: 2.5, damage: 11.5, reach: 450, speed: 450, spread: 6 },
  launcher: { from: ['frigate'], worth: 3, every: 8, damage: 8, reach: 600, speed: 190, missiles: 2, turnRate: 2.6, life: 5 },
};
export const STOLEN_KINDS = Object.freeze(Object.keys(STOLEN));
const CARRIED = new Map(STOLEN_KINDS.flatMap((kind) => STOLEN[kind].from.map((role) => [role, kind])));
/** The ships the tendril has off in TENDRIL.light: the fighters. */
const LIGHT = new Set(['dart', 'strafer', 'grazer', 'sniper']);
/** A stolen gun's shot's `source` (see projectiles.js): no ship's id, so the world can tell it from your own gun's. */
export const RACK_SOURCE = -4;
/** The most stolen guns a ship wears. */
export const WORN_MOST = 4;
const THINK = 0.25;  // how often a gun picks again (seconds)
const MUZZLE = 0.3;  // a shot leaves this far out along the barrel, times the ship's radius

const NO_GUN = new Set([BATTERY, 'launcher']); // a mouth in their plans that is no gun to take: a bay of missiles, a rail of blades
/**
 * The kind of gun `ship` has for the tendril, or null: none on a ship already torn or with every gun shot off (pieces.js), nor on what flies for your side. A big
 * ship's part, a boss's or a capital's, has a cannon if its plan has a gun; a Bastion's terrace battery is a raid's step to
 * break (capitalraid.js STEPS), twice the size of any other, and stays.
 */
export function gunOn(ship) {
  if (ship.disarmed || ship.friendly || !gunStands(ship)) return null;
  if (riding(ship)) return ship.plan.guns.length > 0 && !NO_GUN.has(ship.role) && ship.mount.kind !== 'rail' ? 'cannon' : null; // a guard on its rail gives nothing up, as one in the air does not
  if (ship.ace) return 'cannon';
  return CARRIED.get(ship.role) ?? null;
}

/** What the Hive-ark grows on a Grafter first boarded in mid-run, at sector `sector`, as `guns` are kept. */
export const grownSet = (sector, count) => Array.from({ length: count }, (_, k) => ({ kind: (sector >= 7 && ['repeater', 'lance', 'cannon'][k]) || 'repeater', paint: null }));

/**
 * Where a gun of `kind` goes among the `count` places of `worn`: an empty one; else, if none like it is worn, the
 * weakest's, when it is better than that; else -1 (it is eaten).
 */
export function placeFor(worn, count, kind) {
  let weakest = -1;
  for (let k = 0; k < count; k++) {
    if (!worn[k]) return k;
    if (weakest < 0 || STOLEN[worn[k].kind].worth < STOLEN[worn[weakest].kind].worth) weakest = k;
  }
  if (worn.some((g) => g?.kind === kind)) return -1;
  return STOLEN[kind].worth > STOLEN[worn[weakest].kind].worth ? weakest : -1;
}

const newMount = () => ({ target: null, think: 0, cool: 0 });

/**
 * `sim.rack`: `guns`, the stolen guns worn (`{ kind, paint }` by place, `paint` the palette of the ship it came from;
 * null: an empty place), or null while no Grafter has flown this run; `mounts`, what each is about; `prey`, the ship the
 * tendril has hold of, and how much of its pull is done (`pull`, 0 to 1); `feast`, the seconds the guns still fire faster.
 */
export const createRackState = (guns = null) => ({
  guns: guns && guns.map((g) => g && { ...g }), mounts: Array.from({ length: WORN_MOST }, newMount), prey: null, pull: 0, feast: 0,
});

const _from = new Vector3(), _rel = new Vector3(), _lead = new Vector3(), _want = new Vector3(), _dir = new Vector3(), _vel = new Vector3(), _muzzle = new Vector3();

/**
 * The tendril and stolen guns of `sim`'s player, drawing their spread from `rng`. `spread(dir, degrees, rng, out)` is
 * the world's cone, `hidden(point)` whether nothing is seen there (a storm), `reaches(from, e)` whether a shot from there
 * can reach it, `boltRadius` a shot's, `strike(e, damage, at, dir)` a beam's hit, `disarm(e)` takes a ship's gun from
 * it (a big ship's part goes with it), `refill(share)` gives back that share of your boost, `emit` takes events.
 */
export function createRack(sim, { rng, spread, hidden, reaches, boltRadius, strike, stopped, disarm, refill, emit }) {
  const state = sim.rack, p = sim.player;
  let fitted = null; // the ship they are worked for: another, and they start afresh

  /** Whether the tendril is out: not while you are cloaked, landing or arriving. */
  const out = () => Boolean(sim.ship.rack) && p.alive && !p.cloaked && !p.landing && !(p.arrival > 0);
  const gap = (e) => e.flight.position.distanceTo(p.flight.position) - e.radius - p.radius;
  /** Whether the tendril may tear at `e` within `reach`: hurt, armed, and what your own guns may fire on by themselves; never the bounty's ace, whose duel is fought gun and all. */
  const tearable = (e, reach) => e.alive && !e.ace && e.dmg.hull <= TENDRIL.hurt * e.dmg.hullMax && gap(e) <= reach
    && gunOn(e) !== null && mayFire(sim, e, p.flight.position, hidden);

  /** Seconds the tendril takes to tear `e`'s gun off. */
  const pullTime = (e) => (LIGHT.has(e.role) ? TENDRIL.light : TENDRIL.heavy) * sim.ship.rack.tear;

  function letGo() {
    if (state.prey) emit({ type: 'tendrilSlip', id: state.prey.id });
    state.prey = null;
    state.pull = 0;
  }

  /** The gun of `ship`, off it now: it grows onto you, or is eaten. */
  function take(ship) {
    const kind = gunOn(ship), { count, feast, boost } = sim.ship.rack;
    const place = placeFor(state.guns, count, kind);
    if (place >= 0) {
      state.guns[place] = { kind, paint: ship.palette };
      state.mounts[place] = newMount();
    } else {
      state.feast = feast;
      if (boost) refill(boost);
    }
    emit({ type: 'gunTaken', id: ship.id, kind, place, pos: ship.flight.position.clone(), paint: ship.palette });
  }

  function stepTendril(dt) {
    const { reach } = sim.ship.rack;
    if (!out()) {
      letGo();
      return;
    }
    if (state.prey && !tearable(state.prey, reach + TENDRIL.slack)) letGo();
    if (!state.prey) {
      let near = Infinity;
      for (const e of sim.enemies) {
        if (!tearable(e, reach) || gap(e) >= near) continue;
        near = gap(e);
        state.prey = e;
      }
      if (!state.prey) return;
      emit({ type: 'tendril', id: state.prey.id, pos: state.prey.flight.position.clone() });
    }
    state.pull += dt / pullTime(state.prey);
    if (state.pull < 1 - 1e-9) return;
    const prey = state.prey;
    state.prey = null;
    state.pull = 0;
    take(prey);
    disarm(prey);
  }

  /** What a gun of `kind` at `from` on mount `k` fires on: the nearest (a Repeater), farthest (a Lance) or toughest (a Cannon) in reach of it, or your target (a Launcher); null with none. */
  function pick(k, kind, from) {
    const gun = STOLEN[kind], spec = p.plan.pivots[k], q = p.flight.quaternion;
    const bears = (e) => {
      if (!e.alive) return -1;
      _want.copy(e.flight.position).sub(from);
      const d = _want.length() - e.radius;
      return d <= gun.reach && d >= (gun.near ?? -Infinity) && inArc(spec, q, _want) && mayFire(sim, e, from, hidden) ? Math.max(0, d) : -1;
    };
    if (kind === 'launcher') return p.target && bears(p.target) >= 0 && reaches(from, p.target) ? p.target : null;
    let best = null, most = -Infinity;
    for (const e of sim.enemies) {
      const d = bears(e);
      if (d < 0) continue;
      const score = kind === 'lance' ? d : kind === 'cannon' ? e.dmg.hull + e.dmg.shield : -d;
      if (score > most && reaches(from, e)) [best, most] = [e, score]; // the sight is looked at last: it costs most
    }
    return best;
  }

  /** `_want`: the way from `from` to hit `e` with something flying at `speed` on top of your own velocity (straight at it, with none). */
  function aimAt(from, e, speed) {
    if (!speed || !leadTarget(from, e.flight.position, _rel.copy(e.flight.velocity).sub(p.flight.velocity), speed, _lead)) _lead.copy(e.flight.position);
    return _want.copy(_lead).sub(from).normalize();
  }

  function fire(k, kind, e) {
    const gun = STOLEN[kind], damage = gun.damage * sim.ship.rack.damage;
    barrel(p, k, _dir);
    pivotPoint(p, k, _muzzle).addScaledVector(_dir, MUZZLE * p.radius);
    if (kind === 'lance') {
      const at = _lead.copy(e.flight.position).addScaledVector(_dir, -e.radius).clone();
      const stop = stopped(_muzzle, at, damage);
      emit({ type: 'beam', from: _muzzle.clone(), to: stop ?? at, owner: 'player', stolen: true });
      if (!stop) strike(e, damage, at, _dir);
    } else if (kind === 'launcher') {
      if (sim.ordnance.max - sim.ordnance.activeCount < gun.missiles) return;
      for (let n = 0; n < gun.missiles; n++) {
        spread(_dir, 8, rng, _want);
        sim.ordnance.spawn({
          kind: 'missile', pos: _muzzle, vel: _vel.copy(_want).multiplyScalar(gun.speed), damage, life: gun.life, turnRate: gun.turnRate, speed: gun.speed,
          target: e, targetId: e.id, owner: 'player', damageKind: 'acid', source: RACK_SOURCE,
        });
      }
      emit({ type: 'missile', pos: _muzzle.clone(), mouths: [_muzzle.clone()], count: gun.missiles, homing: true, owner: 'player', stolen: true });
    } else {
      spread(_dir, gun.spread, rng, _want);
      _vel.copy(_want).multiplyScalar(gun.speed).add(p.flight.velocity);
      if (!sim.projectiles.spawn({ pos: _muzzle, vel: _vel, damage, owner: 'player', life: (gun.reach * 1.3) / gun.speed, radius: boltRadius, kind: kind === 'cannon' ? 'acidslug' : 'acidbolt', damageKind: 'acid', source: RACK_SOURCE })) return;
      emit({ type: 'shot', owner: 'player', id: p.id, turret: true, weapon: 'stolen', stolen: kind, pos: _muzzle.clone(), dir: _want.clone() });
    }
    p.pivots[k].fired = sim.time;
  }

  function stepGuns(dt) {
    const rate = state.feast > 0 ? TENDRIL.fed : 1, hold = !out();
    state.feast = Math.max(0, state.feast - dt);
    for (let k = 0; k < sim.ship.rack.count; k++) {
      const worn = state.guns[k], m = state.mounts[k];
      if (!worn) continue;
      const gun = STOLEN[worn.kind], spec = p.plan.pivots[k];
      m.think -= dt;
      m.cool = Math.max(0, m.cool - dt * rate);
      pivotPoint(p, k, _from);
      if (m.think <= 0) {
        m.think = THINK;
        m.target = hold ? null : pick(k, worn.kind, _from);
      }
      if (m.target && (hold || !mayFire(sim, m.target, _from, hidden))) m.target = null;
      if (m.target) aimAt(_from, m.target, worn.kind === 'launcher' ? 0 : gun.speed);
      else _want.set(0, 0, -1).applyQuaternion(p.flight.quaternion); // at rest it looks ahead
      const off = turnPivot(p, k, _want, dt);
      if (!m.target || off > ON_AIM || m.cool > 0 || m.target.flight.position.distanceTo(_from) - m.target.radius > gun.reach) continue;
      m.cool = gun.every;
      fire(k, worn.kind, m.target);
    }
  }

  return {
    /** `ship` has just died: within the tendril's reach it gives its gun at once, whoever killed it; not a part that goes with its ship, or a piece of it, its hull not shot away. */
    died(ship) {
      if (state.prey === ship) state.prey = null, state.pull = 0;
      if (out() && gunOn(ship) !== null && (!riding(ship) || ship.dmg.hull <= 0) && gap(ship) <= sim.ship.rack.reach) take(ship);
    },
    /** A step: the tendril reaches and pulls, then each stolen gun picks, turns and fires. */
    step(dt) {
      if (!sim.ship.rack || !p.alive) {
        if (state.prey) letGo();
        fitted = null;
        return;
      }
      if (fitted !== sim.ship) { // a new sector's, or a change of ship aboard: out of step with one another
        fitted = sim.ship;
        state.feast = 0;
        state.mounts.forEach((m, k) => Object.assign(m, newMount(), { think: (k / WORN_MOST) * THINK }));
      }
      stepTendril(dt);
      stepGuns(dt);
    },
  };
}
