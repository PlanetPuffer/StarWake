// The planet's great walker drawn (sim/walkerfight.js): its body and legs as its gait stands them, its guns as they are aimed,
// each attack's warning on it (lamps, shutters, hatches, its core going white) and what the attack throws up, its knees and
// its core as they go, and what of it burns. Its knees and core, ships of the sim's, are parts of it and drawn by nothing else
// (warshipview.js onWarship); its gun's red line is in lines.js with the others.
import { Color, Vector3 } from 'three';
import { FALL, GROAN, onBody } from '../gen/walkergait.js';
import { SHOTS, WAR_WALKER } from '../sim/warwalker.js';
import { createWalker } from './walker.js';
import { createWreckFire } from './wreckfire.js';

const NEAR = 420;  // nearer than this it is drawn whole
const FIRES = 60;  // tongues and trails of it at once, at the most
const OPENS = 2.2; // seconds its house takes to fall open
const CRACK = 0.17; // …and so far for a crown's missiles
const POURS = 260; // gouts of fire a second from its belly
const CUTS = 60;  // …of dust and flame where its beam meets the ground
const SMOKES = 28; // puffs a second behind each of its rockets
const CUT = new Color(2.2, 0.9, 0.35), _on = [0, 0, 0]; // where its beam meets the ground
const DUST = 12;   // puffs a frame (at 60) along its stamp's ring

const share = (lit, warn) => (lit < 0 ? 0 : Math.min(1, lit / warn));
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

/** The walker of `sim` under `group`, lit by the sun at `sun`, `effects` the picture's: `sync(dt, time, quality, eye)` each frame, `eye` the camera's place; `dispose()`. */
export function createWalkerView(sim, group, sun, effects) {
  const it = sim.walker, walker = createWalker(it.id, { side: it.side }), { plan, body } = walker, { fittings: fit } = body;
  const fire = createWreckFire(group, FIRES, sun), at = new Vector3(), { attacks } = it, { table: ATTACKS } = attacks;
  const great = plan.guns.findIndex((g) => g.kind === 'great'), flak = plan.guns.findIndex((g) => g.kind === 'flak'), beam = plan.guns.findIndex((g) => g.kind === 'beam');
  const dust = new Color(sim.terrain.plan.ground[0]).lerp(new Color(0xffffff), 0.12); // the ground's own
  let near = null, wrecked = false, shook = 0, open = 0, crack = 0, puffs = 0; // `open`: its house, by its fall; `crack`: for its missiles
  group.add(walker.object);
  walker.object.name = 'walker';

  /** A rocket's flame and its smoke, just behind it. */
  const trail = (b) => {
    if (b.kind !== 'rocket' || b.source !== it.core.id) return;
    effects.flame(at.copy(b.vel).normalize().multiplyScalar(-6 - Math.random() * 4).add(b.pos), CUT, 2.8, 0.12);
    effects.smoke(at, 4);
  };
  /** A great flame and a smoke that hangs behind each missile it has sent up at your army (warwalker.js), so the salvo is seen to climb and fall. */
  const salvoTrail = (o) => {
    if (o.kind !== 'missile' || o.source !== it.core.id) return;
    effects.flame(at.copy(o.vel).normalize().multiplyScalar(-5 - Math.random() * 4).add(o.pos), CUT, 6, 0.15);
    effects.billow(at, 0, 1, 0, 10, 2.4);
  };
  /** What it throws up: its stamp's dust, its core's fire, the dust as it comes down (its guns' fire is drawn from their events: actors.js). */
  function throwUp(dt) {
    const { ring, vent, curtain, sweep } = attacks, { gait } = it;
    if (ring) for (let i = 0; i < DUST * 60 * dt; i++) {
      const a = Math.random() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = ring.x + c * ring.r, z = ring.z + s * ring.r;
      effects.dustUp(at.set(x, sim.terrain.surfaceAt(x, z) + 3 + Math.random() * 22, z), c, s, ATTACKS.stamp.speed * 0.5, 13, dust);
    }
    if (vent) effects.ventFire(it.core.flight.position, ATTACKS.vents.reach, ATTACKS.vents.lasts, dt);
    if (curtain) for (let i = 0; i < POURS * dt; i++) {
      const { from, to, y } = plan.curtain;
      onBody(gait, [from + Math.random() * (to - from), y, (Math.random() - 0.5) * 1.6 * ATTACKS.curtain.wide], _on);
      effects.pourFire(at.fromArray(_on), sim.terrain.surfaceAt(_on[0], _on[2]), ATTACKS.curtain.wide);
    }
    const cut = sweep?.cuts ? sweep.to : it.army?.shot?.phase === 'burns' ? it.army.shot.to : null;
    if (cut && Math.random() < CUTS * dt) { // the ground it cuts
      effects.flame(cut, CUT, 26, 0.5);
      for (let k = 0; k < 3; k++) effects.dustUp(cut, Math.random() - 0.5, Math.random() - 0.5, 60, 12, dust);
    }
    for (puffs += SMOKES * dt; puffs >= 1; puffs--) {
      sim.projectiles.forEachActive(trail);
      if (it.army) sim.ordnance.forEachActive(salvoTrail);
    }
    if (it.mode === 'dead' && !it.settled && gait.dying > GROAN + FALL * 0.7 && shook++ < 30) {
      const a = Math.random() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = plan.girth * (0.6 + Math.random()), x = gait.pos[0] + c * r, z = gait.pos[2] + s * r;
      for (let i = 0; i < 4; i++) effects.dustUp(at.set(x, sim.terrain.surfaceAt(x, z) + 3, z), c, s, 40, 18, dust);
    }
  }

  return {
    walker,
    sync(dt, time, quality, eye) {
      const { aim, gait } = it, { lit } = attacks, dead = it.mode === 'dead', shot = it.army?.shot ?? null, winds = !shot || shot.phase === 'turns' ? 0 : shot.phase === 'lays' ? Math.min(1, shot.t / WAR_WALKER.lays) : 1; // (`winds`: how near it is to a strike on your army)
      for (let i = 0; i < plan.guns.length; i++) {
        const f = fit[plan.guns[i].name];
        f.yaw = aim[i].yaw;
        f.pitch = aim[i].pitch;
        f.run = aim[i].run;
        if (it.guns[i]?.alive === false && !f.gone && !dead) body.hurt(plan.guns[i].name);
        if (i !== great && i !== flak && i !== beam && !dead) f.heat = toward(f.heat, attacks.pair.includes(i) || lit.wheel >= 0 || attacks.wheel ? 1 : 0, dt * 5);
      }
      for (let i = 0; i < gait.legs.length; i++) if (gait.legs[i].broken && !walker.legs[i].fittings.knee.gone) walker.loseKnee(i);
      if (!dead) {
        if (great >= 0) {
          const gun = fit[plan.guns[great].name], since = sim.time - it.kicked, line = attacks.lines[0];
          gun.kick = since < 3 ? Math.min(1, since / 0.05) * Math.exp(-since * 2.2) : 0;
          gun.heat = line ? 1 - Math.max(0, line.t) / (line.second ? ATTACKS.shell.again : ATTACKS.shell.warn) : Math.max(winds, share(lit.cone, ATTACKS.cone.warn));
          fit.shutter.open = toward(fit.shutter.open, lit.cone >= 0 ? 1 : 0, dt * (lit.cone >= 0 ? 2.5 : 1));
          fit.shutter.heat = share(lit.cone, ATTACKS.cone.warn);
        }
        if (flak >= 0) { // the keep's flak, and the missiles in its crown, whose plates part to let them up
          const gun = fit[plan.guns[flak].name], since = sim.time - it.kicked, up = winds > 0 || lit.salvo >= 0 || attacks.salvo > 0 && attacks.salvo < 1;
          gun.heat = share(lit.flak, ATTACKS.flak.warn);
          gun.kick = since < 1 ? Math.min(1, since / 0.03) * Math.exp(-since * 7) : 0;
          fit.missiles.open = toward(fit.missiles.open, up ? 1 : 0, dt * (up ? 1.2 : 0.8));
          fit.missiles.heat = up ? Math.max(winds, share(lit.salvo, ATTACKS.salvo.warn), attacks.salvo > 0 ? 1 : 0) : 0;
          fit.missiles.spent = shot ? shot.sent / SHOTS.keep.count : attacks.salvo;
          crack = toward(crack, up ? CRACK : 0, dt * 0.25);
        }
        if (beam >= 0) { // the gantry's beam gun, the lamps along its rail that run the way it will go, its belly and its rack
          const gun = fit[plan.guns[beam].name], since = sim.time - it.kicked, line = attacks.lines[0], { sweep } = attacks;
          const left = (sweep ?? line)?.way * (Math.cos(aim[beam].yaw) < 0 ? -1 : 1) > 0; // (no way: neither)
          const lights = line ? 1 - Math.max(0, line.t) / (line.n ? ATTACKS.sweep.again : ATTACKS.sweep.warn) : 0;
          gun.heat = sweep || since < 1 ? 1 : Math.max(winds, lights);
          gun.kick = since < 2 ? Math.min(1, since / 0.05) * Math.exp(-since * 2.5) : 0;
          fit['sweep-left'].heat = left ? (sweep ? 1 : lights) : 0;
          fit['sweep-right'].heat = !left && (sweep || line) ? (sweep ? 1 : lights) : 0;
          fit.curtain.heat = attacks.curtain ? 1 : share(lit.curtain, ATTACKS.curtain.warn);
          const up = lit.rockets >= 0 || attacks.rockets > 0 && attacks.rockets < 1;
          fit.rockets.open = toward(fit.rockets.open, up ? 1 : 0, dt * (up ? 2.5 : 0.8));
          fit.rockets.heat = up ? 1 : 0;
          if (up || fit.rockets.open === 0) fit.rockets.spent = up ? attacks.rockets : 0; // (loaded again behind its doors)
        }
        for (let i = 0; i < plan.hatches.length; i++) {
          const f = fit[`hatch-${i + 1}`];
          f.open = toward(f.open, lit.missiles >= 0 ? 1 : 0, dt * 2.5);
          f.heat = share(lit.missiles, ATTACKS.missiles.warn);
        }
        open = toward(open, it.open ? 1 : 0, dt / OPENS);
        fit.house.open = Math.max(open, crack);
        fit.core.heat = attacks.vent ? 1 : it.open ? 0.35 + 0.1 * Math.sin(time * 3) + 0.65 * share(lit.vents, ATTACKS.vents.warn) : 0.25;
      } else if (!wrecked) {
        wrecked = true;
        walker.wreck();
        effects.explosion(it.core.flight.position, 7);
      }
      throwUp(dt);
      body.pose();
      walker.follow(gait);
      const close = at.set(gait.pos[0], gait.pos[1], gait.pos[2]).distanceTo(eye) < NEAR;
      if (close !== near) walker.near(near = close);
      walker.update(dt);
      fire.sync(walker.fires, time, quality);
    },
    dispose() {
      fire.dispose();
      walker.dispose();
    },
  };
}
