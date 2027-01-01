// An ocean's diving warship drawn (sim/diverfight.js): the ship as the sim has it down or up (gen/divers/), its gun houses and small guns
// as they are laid, each attack's warning on it (lamps, the doors its missiles leave by, its lids shaking before the steam), the
// water it moves in (diverwater.js) and throws about, its hull as it is worn down, and its end: its back breaks and its two
// halves go under. Its parts, ships of the sim's, are parts of it and drawn by nothing else (warshipview.js onWarship); its guns'
// fire is drawn from their events (actors.js).
import { Color, Quaternion, Vector3 } from 'three';
import { hasDiver } from '../gen/diverloop.js';
import { DIVER } from '../gen/diverplan.js';
import { CUT, DIVERS, SCARS } from '../gen/divers/index.js';
import { ROUND, SINKS } from '../sim/diverfight.js';
import { createDiverWater } from './diverwater.js';
import { buildSlices, pending, want } from './kitbuild.js';
import { createWarship } from './warship.js';
import { createWreckFire } from './wreckfire.js';

const CLOSE = 75;   // no spray this near your eye
const NEAR = 460;   // nearer than this it is drawn whole
const FIRES = 40;   // tongues and trails of it at once, at the most
const HURT = [0.75, 0.5, 0.25]; // its hull opens, scar by scar, as its core is worn down to these shares
const GROANS = 0.9; // sunk, it holds together for so long; then its back is broken, its ends going up
const FOLDS = 6, FOLD = 0.46; // …over so many seconds, by so many radians each
const PLUNGE = 30;  // …and it goes under faster than the sim has it, by this much at the last
const BLASTS = [0, 0.35, 0.9, 1.3, 1.9, 2.6, 3.4, 4.3, 5.4]; // seconds after its core goes at which something else in it does
const EARLY = 1.2;  // the sea whitens so many seconds before it boils, to be seen from far off before the ship is
const SLICE = 3;    // milliseconds of a frame its shape takes, built ahead
const FOAM = new Color(0.56, 0.64, 0.7), X = new Vector3(1, 0, 0);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const designOf = (side) => DIVERS[side] ?? DIVERS.rogue;
const ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const share = (lit, warn) => (lit < 0 ? 0 : Math.min(1, lit / warn));
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const kickOf = (since, fast) => (since >= 0 && since < 2 ? Math.min(1, since / 0.04) * Math.exp(-since * fast) : 0);

const shapesOf = (side) => [designOf(side), designOf(side).far].map((warship) => ({ warship }));
/** The warship of the ocean under `sim`'s space, if it may have one, asked for ahead: the way down builds all it shows in one go. */
export function wantDiver(sim) {
  const { seed, curve, raiders, plan } = sim;
  if (raiders !== 'bloom' && hasDiver(seed, curve ?? 1, plan?.planets?.[plan.descent]?.type)) for (const shape of shapesOf(raiders)) want(shape, true);
}

/** `side`'s warship built a slice at a time, ahead of its view: a generator that yields between them, for it takes a quarter of a second. */
export function* diverShapes(side) {
  for (const shape of shapesOf(side)) want(shape, true);
  for (; pending() > 0; yield) buildSlices(SLICE);
}

/** How many to throw in a step of `dt` at `rate` a second. */
const many = (rate, dt) => Math.floor(rate * dt + Math.random());

/** The warship of `sim` under `group`, lit by the sun at `sun`, `effects` the picture's: `sync(dt, time, quality, eye)` each frame, `eye` the camera's place; `dispose()`. */
export function createDiverView(sim, group, sun, effects) {
  const it = sim.diver, ship = createWarship(designOf(it.side)), { fittings: fit, object } = ship;
  const water = createDiverWater(group, object, it.water, FOAM), { sea } = water, fire = createWreckFire(group, FIRES, sun), { attacks } = it, { table: ATTACKS } = attacks;
  const at = new Vector3(), place = new Vector3(), turn = new Quaternion(), fold = new Quaternion(), hinge = new Vector3(0, -6, CUT);
  const doors = DIVER.tubes.map((_, i) => fit[`door-${i + 1}`]), small = DIVER.small.map((_, i) => fit[`small-${i + 1}`]), houses = DIVER.houses.map((g) => fit[g.name]);
  let near = null, halves = null, blown = 0, scars = 0, yaw = null, pour = 0, wakeUp = 0, wakeDown = 0, doorsOpen = 0;
  effects.seaAt(it.water);
  group.add(object);
  object.name = 'diver';

  /** Point (`x`, `y`, `z`) of the ship as it stands, into `at`. */
  const on = (x, y, z) => at.set(x, y, z).applyQuaternion(object.quaternion).add(object.position);
  const some = (n) => (Math.random() - 0.5) * 2 * n;
  const seen = new Vector3(); // where your eye is
  /** A puff of spray at `p`, but none so near your eye that the sea would cut it square. */
  const toss = (p, x, y, z, size, life) => { if (p.distanceToSquared(seen) > CLOSE * CLOSE) effects.spray(p, x, y, z, size, life); };

  /** Its guns, its doors, its lids and its vents, by what its fight says. */
  function works(dt, time) {
    const { lit } = attacks, shells = share(lit.shells, ATTACKS.shells.warn), guns = share(lit.guns, ATTACKS.guns.warn), warm = share(lit.missiles, ATTACKS.missiles.warn), steam = share(lit.steam, ATTACKS.steam.warn);
    for (let i = 0; i < houses.length; i++) {
      const f = houses[i];
      f.yaw = it.aim[i].yaw;
      f.pitch = it.aim[i].pitch;
      f.kick = kickOf(sim.time - it.kicked[i], 7);
      f.heat = toward(f.heat, shells, dt * 4);
      if (!it.houses[i].alive && !f.gone) ship.hurt(DIVER.houses[i].name);
    }
    for (let i = 0; i < small.length; i++) {
      const f = small[i], on_ = attacks.guns.includes(i);
      f.yaw = it.turrets[i].yaw;
      f.pitch = it.turrets[i].pitch;
      f.heat = on_ ? guns : 0;
      f.kick = on_ && lit.guns > ATTACKS.guns.warn ? 0.5 + 0.5 * Math.sin(sim.time * 52) : 0;
    }
    doorsOpen = toward(doorsOpen, lit.missiles >= 0 ? 1 : 0, dt * (lit.missiles >= 0 ? 2.4 : 0.45)); // open a while yet, for what they let go
    for (const f of doors) { f.open = doorsOpen; f.heat = Math.max(warm, doorsOpen > 0.9 ? 1 : 0); }
    const { stage, clock } = it, open = it.lids;
    fit.lids.open = clamp(open - steam * (0.1 + 0.09 * Math.sin(time * 61)), 0, 1); // they shake, and begin to come down, before the steam
    const hot = stage === 'open' ? 0.72 + 0.1 * Math.sin(time * 5) : stage === 'guns' ? 0.45 * ((clock - ROUND.under) / ROUND.guns) : 0.1;
    fit.core.heat = Math.max(hot, steam > 0 ? 0.8 + 0.2 * Math.sin(time * 40) : 0);
    const left = it.left();
    while (scars < HURT.length && left < HURT[scars]) ship.hurt(SCARS[scars++]);
  }

  /** What it throws about: the boil, water running off it, its bow's spray, the breath of its vents, its steam. */
  function throwUp(dt, boiling, up, close) {
    if (attacks.steam) effects.steamOut(it.core.flight.position, ATTACKS.steam.reach, ATTACKS.steam.lasts, dt);
    if (!close) return;
    if (boiling > 0) for (let i = many(170 * boiling, dt); i > 0; i--) { on(some(38), 0, some(122)); at.y = it.water + 1; toss(at, some(7), 10 + 26 * Math.random() * boiling, some(7), 4 + 6 * Math.random(), 0.9); }
    if (boiling > 0) for (let i = many(80 * boiling, dt); i > 0; i--) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); on(74 * r * Math.cos(a), 0, 132 * r * Math.sin(a)); at.y = it.water + 3; toss(at, some(5), 6 + 14 * Math.random() * boiling, some(5), 10 + (6 + 14 * Math.random()) * boiling, 1.5); } // a low bank of it, white from far off
    if (pour > 0.05) for (let i = many(38 * pour, dt); i > 0; i--) { const s = Math.random() < 0.5 ? 1 : -1; on(s * (14 + 3 * Math.random()), 2 + 7 * Math.random(), some(100)); if (at.y > it.water) toss(at, some(3) + s * 6 * Math.cos(yaw), -9, some(3) - s * 6 * Math.sin(yaw), 2.5 + 3 * Math.random(), 0.6); }
    if (up > 0.6) for (let i = many(110, dt); i > 0; i--) { const s = Math.random() < 0.5 ? 1 : -1, aft = Math.random() ** 2; on(s * (2 + 9 * aft), 1, -117 + 26 * aft); at.y = it.water + 0.5; toss(at, Math.cos(yaw) * s * 12 + some(3), 5 + 7 * Math.random(), -Math.sin(yaw) * s * 12 + some(3), 2.5 + 4 * Math.random(), 0.7); }
    if (attacks.lit.steam >= 0) for (let i = many(60 + 160 * share(attacks.lit.steam, ATTACKS.steam.warn), dt); i > 0; i--) { on(some(11), 17, 26 + some(16)); toss(at, some(8), 20 + 50 * share(attacks.lit.steam, ATTACKS.steam.warn) * Math.random(), some(8), 4 + 3 * Math.random(), 0.7); } // jets, harder as it comes
    if (attacks.lit.missiles >= 0 && it.under) for (let i = many(26, dt); i > 0; i--) { on(some(9), 0, i % 3 ? -93 + some(9) : 96 + some(5)); at.y = it.water + 1; toss(at, some(4), 14 + 14 * Math.random(), some(4), 5, 0.7); }
    for (let k = 0; k < attacks.spouts.length; k++) { // the sea spits where a spout will come, and is flung out from its foot once it is up
      const s = attacks.spouts[k], swell = s.t > 0 ? 1 - s.t / ATTACKS.spout.warn : 1, { reach } = ATTACKS.spout;
      for (let i = many(s.t > 0 ? 30 + 130 * swell * swell : 80, dt); i > 0; i--) { const a = Math.random() * Math.PI * 2, r = reach * (s.t > 0 ? Math.random() * 0.8 : 1), c = Math.cos(a), d = Math.sin(a); toss(at.set(s.x + c * r, it.water + 1, s.z + d * r), s.t > 0 ? 0 : c * 22, (8 + 24 * Math.random()) * (0.4 + (s.t > 0 ? 1.7 * swell * swell : 1)), s.t > 0 ? 0 : d * 22, 3 + (s.t > 0 ? 6 * swell : 3.5) * Math.random(), 0.6); }
    }
  }

  /** Its end, `t` seconds in: what goes off in it, its back, and its halves going under. */
  function sink(t) {
    while (blown < BLASTS.length && t >= BLASTS[blown]) {
      const n = blown++, z = n ? some(84) : 26;
      on(n ? some(8) : 0, 12, z);
      if (at.y > it.water - 6) effects.explosion(at, n ? 2.5 + 2.5 * Math.random() : 7);
      if (n === 1) for (const f of DIVER.houses) if (!fit[f.name].gone) ship.hurt(f.name);
    }
    if (t >= GROANS && !halves) {
      halves = ship.breakUp();
      group.add(...halves.map((h) => h.object));
      effects.explosion(on(0, 8, CUT), 5);
    }
    if (!halves) return;
    const bend = FOLD * ease((t - GROANS) / FOLDS), deeper = PLUNGE * clamp((t - 3) / (SINKS.lasts - 3), 0, 1) ** 2;
    halves.forEach(({ object: half, at: mid }, i) => { // the bow half (first) lifts its bow, the other its stern
      fold.setFromAxisAngle(X, i ? -bend * 1.25 : bend);
      half.position.copy(mid).sub(hinge).applyQuaternion(fold).add(hinge).applyQuaternion(object.quaternion).add(object.position);
      half.position.y -= deeper;
      half.quaternion.copy(object.quaternion).multiply(fold);
      half.visible = !it.settled;
    });
  }

  return {
    ship, water,
    sync(dt, time, quality, eye) {
      seen.copy(eye);
      const { flight } = it.body, dead = it.mode === 'dead', rising = it.stage === 'under' && it.clock > ROUND.under - ROUND.rises;
      object.position.copy(flight.position);
      object.quaternion.copy(flight.quaternion);
      place.set(0, 0, -1).applyQuaternion(flight.quaternion);
      const was = yaw, far = flight.position.distanceTo(eye);
      yaw = Math.atan2(-place.x, -place.z);
      if (was !== null && dt > 0 && !dead) { const by = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)); if (Math.abs(by) < 0.1) sea.bend += (clamp(by / (dt * 14), -0.012, 0.012) - sea.bend) * Math.min(1, dt * 2); }
      if (!dead) { object.quaternion.multiply(turn.setFromAxisAngle(place.set(0, 0, 1), 0.016 * Math.sin(time * 0.7) * (1 - it.depth))); works(dt, time); }
      const boils = it.clock - (ROUND.under - ROUND.rises - EARLY), boiling = !dead && it.stage === 'under' ? ease(boils / (EARLY + 0.4)) : 0, up = dead ? 0 : 1 - ease(it.depth / 0.5);
      pour = rising && it.depth < 0.75 ? 1 : toward(pour, 0, dt / 3);
      wakeUp = toward(wakeUp, up, dt * 0.5);
      wakeDown = toward(wakeDown, !dead && it.depth > 0.5 ? 1 : 0, dt * 0.6);
      sea.depth = it.depth;
      sea.up = wakeUp;
      sea.masts = wakeDown;
      sea.boil = boiling > 0 ? boiling : toward(sea.boil, 0, dt / 3.5);
      sea.ring = it.under ? share(attacks.lit.missiles, ATTACKS.missiles.warn) : 0;
      sea.pour = pour;
      sea.blast = attacks.steam ? 0.15 + attacks.steam.t / ATTACKS.steam.lasts : sea.blast > 0 && sea.blast < 2.4 ? sea.blast + dt : 0; // on a while, going out
      if (dead) {
        const t = sim.time - it.sunkAt;
        sea.oil = ease(t / SINKS.lasts);
        sea.broke = ease((t - GROANS) / FOLDS);
        sea.boil = 0.8 * ease(t / 2) * (1 - ease((t - 6) / 7)); // the air goes out of it
        fit.core.heat = 0;
        if (!fit.core.gone) ship.hurt('core');
        ship.pose();
        sink(t);
      } else ship.pose();
      ship.flying.sweep = time * 1.4;
      water.time(time);
      water.lay(flight.position, yaw);
      water.spouts(attacks.spouts, ATTACKS.spout, dt);
      throwUp(dt, boiling, up, far < 900 && !dead);
      if (far < NEAR !== near) ship.near(near = far < NEAR);
      object.visible = !it.settled;
      ship.update(dt);
      fire.sync(ship.fires, time, quality);
    },
    dispose() {
      water.dispose();
      fire.dispose();
      ship.dispose();
    },
  };
}
