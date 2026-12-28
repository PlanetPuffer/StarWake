// A sky fortress drawn (sim/fort.js) as it stands in the sim: the ship (gen/forts/), its fans turning and tipping to steer, its guns as
// they are laid, its jaws, its rockets' lids, its hatches and the plates over its core, what is lit to warn of each attack, what of
// it is shot out and burns, and its end: it breaks into its pieces in the air, and each burns out before the ground.
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { FORT } from '../gen/fortplan.js';
import { FORTS, SCARS } from '../gen/forts/index.js';
import { BURNS } from '../sim/fort.js';
import { hasFort, builderOf } from '../gen/fortloop.js';
import { buildSlices, pending, want } from './kitbuild.js';
import { createWarship } from './warship.js';
import { createWreckFire } from './wreckfire.js';

const NEAR = 620;    // nearer than this it is drawn whole
const FIRES = 40;    // tongues and trails of it at once, at the most
const SPIN = 7.5;    // radians a second its fans go round at, driving
const TIPS = 0.16, LEANS = 5; // how far a fan's disc tips for its way on, and how much more for how hard it turns
const HURT = [0.75, 0.5, 0.25]; // its hull opens, scar by scar, as its core is worn down to these shares
const BLASTS = [0, 0.3, 0.7, 1.0, 1.4]; // seconds after its core goes at which something else in it does
const BREAKS = 1.5;  // …and then it comes apart
const FALL = 11;     // how fast its pieces gather speed down
const GOES = [6.4, 5.6, 7.2, 4.6, 5.9, 5.1, 6.8]; // seconds after that each piece burns out, by the plan's order, or sooner,
const LOW = 6;       // its lowest corner this far over the ground

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const kickOf = (since) => (since >= 0 && since < 2 ? Math.min(1, since / 0.04) * Math.exp(-since * 7) : 0);

const SLICE = 3;     // milliseconds of a frame its shape takes, built ahead
const shapesOf = (navy) => [FORTS[navy], FORTS[navy].far].filter(Boolean).map((warship) => ({ warship }));
/** The fortress of the planet under `sim`'s space, if it may have one, asked for ahead: the way down builds all it shows in one go. */
export function wantFort(sim) {
  const { seed, curve, raiders, plan } = sim;
  if (raiders !== 'bloom' && hasFort(seed, curve ?? 1, plan?.planets?.[plan.descent]?.type)) for (const shape of shapesOf(builderOf(seed, raiders))) want(shape, true);
}
/** `navy`'s fortress built a slice at a time, ahead of its view: a generator that yields between them. */
export function* fortShapes(navy) {
  for (const shape of shapesOf(navy)) want(shape, true);
  for (; pending() > 0; yield) buildSlices(SLICE);
}

/** The fortress of `sim` under `group`, lit by the sun at `sun`, `effects` the picture's: `sync(dt, time, quality, eye)` each frame, `eye` the camera's place; `dispose()`. */
export function createFortView(sim, group, sun, effects) {
  const it = sim.fort, ship = createWarship(FORTS[it.navy]), { fittings: fit, object } = ship, fire = createWreckFire(group, FIRES, sun);
  const fans = FORT.fans.map((f) => fit[f.name]), guns = FORT.turrets.map((g) => fit[g.name]), racks = FORT.racks.map((r) => fit[r.name]), hatches = FORT.hatches.map((h) => fit[h.name]);
  const at = new Vector3(), spin = new Quaternion(), speeds = FORT.fans.map(() => SPIN);
  let near = null, scars = 0, blown = 0, pieces = null, flung = null, burning = ship.fires;
  group.add(object);
  object.name = 'fort';

  function works(dt, time) {
    const { lit } = it, steer = clamp(it.turn * LEANS, -1, 1);
    for (let i = 0; i < fans.length; i++) {
      const f = fans[i], { side, turns, name } = FORT.fans[i];
      if (!it.fans[i].alive && !f.gone) { ship.hurt(name); effects.explosion(at.fromArray(FORT.fans[i].at).applyQuaternion(object.quaternion).add(object.position), 6); }
      if (f.gone) continue;
      speeds[i] = toward(speeds[i], SPIN * (it.bare ? 1.5 : 1), dt * 2); // what is left of them labours
      f.yaw = (f.yaw + turns * speeds[i] * dt) % (Math.PI * 2);
      f.pitch = toward(f.pitch, clamp(TIPS * it.going + side * steer * TIPS, -FORT.tips, FORT.tips), dt * 0.25); // on, and harder on the side it turns away from
      f.open = toward(f.open, clamp(0.25 - side * steer * 0.7, 0, 1), dt * 0.35);
      f.heat = 0.62 + 0.12 * Math.sin(time * 2.4 + i * 1.7);
    }
    for (let i = 0; i < guns.length; i++) {
      const f = guns[i], g = it.turrets[i];
      if (!g.alive && !f.gone) ship.hurt(FORT.turrets[i].name);
      f.yaw = g.yaw; f.pitch = g.pitch; f.heat = lit.guns; f.kick = kickOf(sim.time - g.kicked);
    }
    const { flak, jaws, beam, house, core } = fit;
    if (!it.flak.alive && !flak.gone) ship.hurt('flak');
    flak.yaw = it.flak.yaw; flak.pitch = it.flak.pitch; flak.heat = lit.flak; flak.kick = kickOf(sim.time - it.flak.kicked);
    jaws.open = toward(jaws.open, it.launching ? 1 : 0, dt * 0.7);
    jaws.heat = toward(jaws.heat, it.launching || (it.loads.length > 0 && !it.bare) ? 0.9 : 0, dt * 0.8);
    for (const f of racks) { f.open = toward(f.open, it.rockets.open ? 1 : 0, dt * 1.4); f.heat = Math.max(lit.rockets, f.open > 0.9 ? 1 : 0); if (it.rockets.open || f.open === 0) f.spent = it.rockets.open ? it.rockets.spent : 0; } // (loaded again under their lids)
    for (const f of hatches) { f.open = toward(f.open, it.hatches ? 1 : 0, dt * 2.5); f.heat = lit.missiles; }
    beam.heat = Math.max(lit.beam, it.bare ? 0.35 : 0.18);
    house.open = toward(house.open, it.bare ? 1 : 0, dt * 0.45);
    core.heat = it.bare ? 0.75 + 0.2 * Math.sin(time * 3) : 0.2;
    while (scars < HURT.length && it.left < HURT[scars]) ship.hurt(SCARS[scars++]);
  }

  /** Its end, `t` seconds in. */
  function breakUp(t, dt) {
    const some = (n) => (Math.random() - 0.5) * 2 * n;
    while (blown < BLASTS.length && t >= BLASTS[blown]) {
      const n = blown++;
      at.set(n ? some(70) : 0, n ? some(20) : FORT.core.at[1], n ? some(100) : 6).applyQuaternion(object.quaternion).add(object.position);
      effects.explosion(at, n ? 4 + 3 * Math.random() : 8);
    }
    if (t < BREAKS) return;
    if (!pieces) {
      pieces = ship.breakUp();
      flung = pieces.map(({ object: piece, at: mid }, i) => { // out from where its core was, the fans hardest, each turning over its own way
        const way = new Vector3(mid.x, (mid.y + 30) * 0.5, mid.z).applyQuaternion(object.quaternion).setLength(i > 2 ? 24 : 9), axis = new Vector3(mid.z, 0.4 * mid.x, -mid.x).normalize();
        return { way, axis, rate: i > 2 ? 0.75 : 0.2, box: new Box3().setFromObject(piece), out: false };
      });
      group.add(...pieces.map((p) => p.object));
      effects.explosion(object.position, 10);
    }
    const s = t - BREAKS;
    pieces.forEach(({ object: piece, at: mid }, i) => {
      const f = flung[i];
      if (f.out) return;
      spin.setFromAxisAngle(f.axis, f.rate * s * Math.min(1, 0.3 + s * 0.25));
      piece.position.copy(mid).applyQuaternion(object.quaternion).add(object.position).addScaledVector(f.way, s);
      piece.position.y -= (FALL * s * s) / 2;
      piece.quaternion.copy(object.quaternion).multiply(spin);
      if (Math.random() < dt * 1.6) effects.explosion(at.copy(piece.position).add(_off.set(some(20), some(8), some(20))), 1.5 + 2 * Math.random());
      const { x, y, z } = piece.position, low = y + _box.copy(f.box).applyMatrix4(_turn.makeRotationFromQuaternion(piece.quaternion)).min.y;
      if (s >= GOES[i] || low < sim.terrain?.surfaceAt(x, z) + LOW) {
        f.out = true;
        burning = burning.filter((b) => b.mesh !== pieces[i].stand); // (its fires go with it)
        piece.visible = false; effects.explosion(piece.position, i > 2 ? 6 : 9);
      }
    });
  }

  return {
    ship,
    sync(dt, time, quality, eye) {
      const { flight } = it.body, dead = it.mode === 'dead';
      object.position.copy(flight.position);
      object.quaternion.copy(flight.quaternion);
      ship.flying.sweep = time * 0.9;
      if (dead) {
        if (!fit.core.gone) { fit.core.heat = 0; ship.hurt('core'); }
        for (const f of fans) f.heat = 0;
        ship.pose();
        breakUp(sim.time - it.diedAt, dt);
      } else { works(dt, time); ship.pose(); }
      const close = flight.position.distanceTo(eye) < NEAR;
      if (close !== near) ship.near(near = close);
      object.visible = !it.settled;
      ship.update(dt);
      fire.sync(burning, time, quality);
    },
    dispose() {
      fire.dispose();
      ship.dispose();
    },
  };
}
const _off = new Vector3(), _box = new Box3(), _turn = new Matrix4();
