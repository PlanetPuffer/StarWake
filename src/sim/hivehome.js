// The Hive-ark as your capital (see docs/superpowers/specs/2026-12-07-hive-ark-design.md "Built: PR 2"): what it does
// beyond the other two. Its sacs send out skimmers on your side that keep about it, take the enemies near and mend in its
// maw; your brood docks in the maw as a navy wing docks in a bay. Its cover, its bay and its calls home are every
// capital's (see the world's standYourCapital). Draws from a stream of its own.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { LAUNCH_GAP, RETREAT_AT } from './capitalraid.js';
import { hullPoint } from './boss.js';
import { depthOf, inBay, docksOf } from './landing.js';
import { createMind } from './wing.js';

/** The skimmers it keeps out. */
export const HOME_SKIMMERS = 3;
const FIRST_LAUNCH = 2;            // the first leaves its sac this long after you arrive (s)
const KEEP = [240, 40, 420];       // they circle it this far out abeam, above, and fore and aft…
const KEEP_SPEED = 0.12;           // …at this rate (radians a second)…
const REACH = 650;                 // …and take no one further than this from its middle
const MAW_APPROACH = 60;           // a hurt one lines up this far off the maw…
const LINED_UP = 30;               // …and turns in once this near that point

const UP = new Vector3(0, 1, 0);
const _m = new Matrix4();
const _v = new Vector3();

/**
 * The home ark `cap`'s own, from here on. `world`: `{ sim, emit, add(position, quaternion, look) (a skimmer),
 * mouth(slot, out, at), join(ship) (one of your capital's), repairTime(), launchSpeed, launchOut }`; `reserve`, the
 * skimmers it sends in place of ones lost. `step(dt)` each step, `take(wing)` your brood into its berth, `rise(stowed)`
 * one of them out again.
 */
export function createHiveHome(cap, world, { seed, reserve }) {
  const { sim, emit, mouth } = world;
  const rng = createRng(seed).fork('hive home');
  const sacs = cap.plan.bays, maw = docksOf(cap.plan)[0];
  const skimmers = Array.from({ length: HOME_SKIMMERS }, (_, i) => ({ ship: null, wait: FIRST_LAUNCH + i * LAUNCH_GAP, sac: (i * 3) % sacs.length }));
  const posts = skimmers.map(() => ({ position: new Vector3(), velocity: new Vector3(), about: cap.flight.position, reach: REACH }));
  let time = 0, spare = reserve;

  const openWay = (slot) => new Vector3(...slot.open).applyQuaternion(cap.flight.quaternion);

  function launch(k, i) {
    const slot = sacs[k.sac], out = openWay(slot);
    const at = mouth(slot, world.launchOut, new Vector3());
    const facing = new Quaternion().setFromRotationMatrix(_m.lookAt(at, _v.copy(at).add(out), UP));
    const e = world.add(at, facing, rng.int(0, 0xffffffff));
    e.flight.velocity.copy(out).multiplyScalar(world.launchSpeed).add(cap.flight.velocity);
    e.keeps = posts[i];
    world.join(e);
    k.ship = e;
  }

  /** Hurt to RETREAT_AT it makes for the maw (see ai.js docking); inside, it is gone until it has mended. */
  function mend(k) {
    const e = k.ship;
    if (!e.dock) {
      if (e.dmg.hull > RETREAT_AT * e.dmg.hullMax) return;
      e.dock = { cap, phase: 'approach', point: new Vector3() };
    }
    if (inBay(cap, maw, e.flight.position, 0)) {
      e.alive = false;
      emit({ type: 'despawn', id: e.id });
      k.ship = null;
      k.wait = world.repairTime();
      return;
    }
    const d = e.dock;
    if (d.phase === 'approach' && mouth(maw, MAW_APPROACH, d.point).distanceTo(e.flight.position) < LINED_UP) d.phase = 'in';
    mouth(maw, d.phase === 'in' ? -depthOf(maw) : MAW_APPROACH, d.point);
  }

  return {
    step(dt) {
      time += dt;
      for (let i = 0; i < skimmers.length; i++) {
        const k = skimmers[i], a = time * KEEP_SPEED + (i / skimmers.length) * Math.PI * 2;
        _v.set(Math.cos(a) * KEEP[0], KEEP[1], Math.sin(a) * KEEP[2]);
        hullPoint(cap, _v, posts[i].position);
        posts[i].velocity.copy(cap.flight.velocity);
        if (k.ship) {
          if (k.ship.alive) mend(k);
          else if (spare > 0) { spare--; k.ship = null; k.wait = LAUNCH_GAP; } // lost: one of the spare takes its place
          continue;
        }
        if (k.wait === null) continue;
        k.wait -= dt;
        if (k.wait <= 0) launch(k, i);
      }
    },
    /** Your brood docks here: each is one of your capital's to call home, and shows with your wing in the bay. */
    take(wing) {
      for (const w of wing) {
        if (w.brood) sim.roll.push(w); // no `carrier`: a creature takes the boss beside its ark as anywhere (see wing.js spares)
      }
    },
    /** A brood creature `stowed` in the maw comes out again, the same one, whole. */
    rise({ ship: w }) {
      const out = openWay(maw);
      mouth(maw, world.launchOut + w.radius, w.flight.position);
      w.flight.quaternion.setFromRotationMatrix(_m.lookAt(w.flight.position, _v.copy(w.flight.position).add(out), UP));
      w.flight.velocity.copy(out).multiplyScalar(world.launchSpeed).add(cap.flight.velocity);
      w.flight.throttle = 1;
      Object.assign(w.dmg, { hull: w.dmg.hullMax, shield: w.dmg.shieldMax });
      Object.assign(w, { alive: true, dock: null, stun: 0, attacker: -1, attackedAt: -Infinity, mind: createMind() });
      sim.wing.push(w);
      emit({ type: 'spawn', ship: w });
      emit({ type: 'allyLaunched', id: w.id, callsign: w.callsign, capital: cap.id, pos: w.flight.position.clone(), back: true });
    },
  };
}
