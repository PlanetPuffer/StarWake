// A fleet battle's cruisers, drawn (the sim's, see sim/cruiser.js; the ships themselves cruiser.js): each from where the
// sim has it, its guns and lamps turned as theirs are, what is broken gone from it; the Vigil's thin beam on each missile
// it has chosen, bright as the missile burns; the Bombard's breech glowing as it charges and its barrel run back as it
// fires; its last seconds and its three pieces; and the beaten side's drawn out along its way as it jumps. Its lane and
// its shell are the broadsides' own (lanes.js, capitalfight.js). The beams are one instanced draw.
import * as THREE from 'three';
import { UNIT, drawnAs } from '../gen/cruiserplan.js';
import { ENGINES, GUNS, SWINGS, UNIT as ROGUE_UNIT, aimOf, muzzleAt } from '../gen/roguecruiserplan.js';
import { GREAT_GUN } from '../sim/cruiser.js';
import { hullPoint } from '../sim/boss.js';
import { FLIGHT } from '../sim/roguecruiserflight.js';
import { SHOOTS_DOWN, SPIT } from '../sim/roguecruiserguns.js';
import { CAPITAL_ARRIVAL } from '../sim/capital.js';
import { recoil } from './actors.js';
import { LEAVE_TIME, capitalSlide } from './capital.js';
import { aimedAt, createRogueLight } from './roguecruiserlight.js';
import { createLines, shotLine } from './lines.js';
import { createRogueCharge } from './roguecharge.js';
import { createRogueRockets } from './roguerockets.js';
import { ROGUE_CRUISER } from './roguecruiser.js';
import { barrelOf, steelLane } from './roguesteel.js';
import { ROW_LINES, rowLines } from './thornrow.js';

const RUN_BACK = 1.6;            // its great barrel runs home this long after a shot (seconds)
const COOL = 0.6;                // a spoiled breech goes dark over this
const TURN = 5;                  // a lamp swings to its missile this fast (radians a second)
const BURN_LIFE = 0.2;           // the bright beam that burns a missile stays this long
const LIT_WIDTH = 0.35, BURN_WIDTH = 0.8; // the beams' widths (units), and the least share of their distance off they are drawn at
const LIT_FAR = 0.0012, BURN_FAR = 0.002;
const BEAM = new THREE.Color(0.7, 1.7, 2.6), LIT_SHARE = 0.45, BURN_SHARE = 0.8;
const MOST = 24;                 // beams drawn at once
const STREAK = 9, FLASH = 60;    // as it drops out of warp: its streak's width, and its flash
const JAW = ['jaw0', 'jaw1', 'jaw2'];
const JAWS = 1.6;                // a satellite's jaws shut at this rate (of their way a second)
const SPOIL = 4;                 // the blast in a breech whose shot is spoiled (effects.explosion)
const Z = new THREE.Vector3(0, 0, 1);
/** The rogues' (roguecruiser.js): how fast its engines' flames and its guns follow (a second), how far a gun turns off its nose (radians), its flames as it glides against a run's, how much longer they are as a run begins (`surge`); on a run they come up at once, whatever the sim's are still spooling (by `kicks` of a whole burn a second), their core full as it begins and `cruises` of it at speed; from what share of its hull a part smokes; and in how long, s, its light comes up as it wakes. */
const ROGUE = { burns: 6, surge: 0.8, aims: 2.5, turns: 0.3, idles: 0.62, kicks: 5.9, cruises: 0.45, smokes: 0.5, wakes: 1.5 };
/**
 * Its guns as they fire: how fast one with a mark of its own comes round to it (a second, and at most, radians a second); how bright a lamp's bore is as its line
 * follows, holds and burns; how fast a bore goes dark (a second); how far a barrel jumps back at each blob of spit, of a whole shot's; how fast the sparks of its point come up.
 */
const FIRES = Object.freeze({ aims: 10, turns: 2.6, follow: 0.45, hold: 0.8, burn: 1.25, cools: 3.5, spits: 0.25, sparks: 8 });
/** The lamps' burning light, in their old navy's blue: dim enough that its haze stays by the beam, which is no wider than its bore. It runs past you and your eye, so that end thins away. */
const GUN_NAMES = GUNS.map((g) => g.name);
const LAMPLIGHT = Object.freeze({ aim: new THREE.Color(0.2, 0.62, 1.5), glow: new THREE.Color(0.08, 0.34, 0.95), core: new THREE.Color(0.7, 1.05, 1.4), near: 60 });
const LAMP_PAST = Object.freeze({ ...LAMPLIGHT, near: 400 }); // …and what of it is past its mark, from there on: your eye is right by it, inside its haze
const THROWN = new Set(['great', 'volley']); // a shell down a lane, and so its gun kicks
const GUN_LINES = 39 + ROW_LINES; // of those drawn at once: four to each lamp that burns, two to a lane, two to a rocket's flame, three to a charge; and a row of thorns that warns

const _at = new THREE.Vector3(), _to = new THREE.Vector3(), _way = new THREE.Vector3(), _s = new THREE.Vector3();
const _aim = { yaw: 0, pitch: 0 }, _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color();

/** The jump in of cruiser `d` (`c` the sim's, `prevArrival` as last stepped), drawn: its `object`, standing where it will be, slid back along its way with a streak behind it, and a flash as it is here. */
export function slideIn(d, object, alpha, effects) {
  const { c } = d, left = d.prevArrival + (c.arrival - d.prevArrival) * alpha, back = capitalSlide(left, c.plan.length);
  if (back > 0) {
    object.position.addScaledVector(_way.set(0, 0, 1).applyQuaternion(object.quaternion), back);
    _at.copy(_way).multiplyScalar(c.plan.length / 2).add(object.position);
    if (d.streak) d.carry = effects.arrivalStreak(d.streak, _at, STREAK, d.carry, left / CAPITAL_ARRIVAL);
    (d.streak ??= new THREE.Vector3()).copy(_at);
  } else if (d.streak) {
    d.streak = null;
    effects.arrivalFlash(object.position, FLASH);
  }
}

/** `sim`'s cruisers under `root`, stood through `cruisers` (cruiser.js createCruisers), which draws them; `poseOf(ship)`, how any other ship is drawn (actors.js). `lit` counts the beams drawn. */
export function createCruiserFight(sim, root, effects, cruisers, poseOf) {
  const drawn = new Map(); // by id: the sim's `c`, its `ship`, and what moves it
  const burns = Array.from({ length: MOST }, () => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), left: 0 }));
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  const beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true).rotateX(Math.PI / 2), material, MOST);
  for (let i = 0; i < MOST; i++) beams.setColorAt(i, BEAM); // its colours' buffer made with it, not mid-fight
  beams.name = 'lamp beams';
  beams.count = 0;
  beams.frustumCulled = false;
  root.add(beams);
  let lamplight = null, lightning = null, rockets = null, charge = null; // the rogues' guns' lines, their point's lightning, their great rockets and their charge: made with the first of their cruisers, or before it (prepare)

  /** The light and the rockets of the rogues' guns, made once. */
  function arm() {
    if (lamplight) return;
    lamplight = createLines(root, GUN_LINES);
    lightning = createRogueLight(root, { poseOf });
    rockets = createRogueRockets(sim, root, effects);
    charge = createRogueCharge(root);
  }

  /** What those are drawn in: each hides itself while there is none of it, but the lines, which are hidden until a cruiser of theirs has come. */
  const guns = () => [lamplight.mesh, lightning.ready(), rockets.mesh, charge.beams.rods, charge.beams.star];
  /** A cruiser of `design` made before it comes, in slices, and all it is drawn with, unseen: what warms the view then has it on the GPU with the rest (warmup.js), and it comes without a stop. */
  function* prepare(design) {
    yield* cruisers.prepare(design);
    if (design !== ROGUE_CRUISER || lamplight) return;
    arm();
    lamplight.mesh.count = rockets.mesh.count = 1; // with none of it to draw the GPU would make nothing ready
    for (const mesh of guns()) { mesh.visible = false; mesh.userData.waits = true; }
  }

  function add(c) {
    if (c.rogue) {
      arm();
      lamplight.mesh.visible = true;
      for (const mesh of guns()) mesh.userData.waits = false;
      drawn.set(c.id, { c, ship: cruisers.add(drawnAs(c.plan), c.flight), prevPos: c.flight.position.clone(), prevQuat: c.flight.quaternion.clone(), prevArrival: 0, prevAct: c.fly.act, prevLean: c.fly.lean, fired: GUNS.map(() => -Infinity), spits: GUNS.map(() => -Infinity), left: null });
      return;
    }
    const ship = cruisers.add(drawnAs(c.plan), c.flight), named = (name) => c.parts.find((p) => p.of === name);
    const on = (kind) => c.plan.mounts.filter((m) => m.kind === kind).map((m) => ({ mount: m, part: named(m.name) }));
    drawn.set(c.id, {
      c, ship, guns: on('twin'), lamps: on('lamp').map((l) => ({ ...l, lamp: c.lamps.find((k) => k.part === l.part) })),
      prevPos: c.flight.position.clone(), prevQuat: c.flight.quaternion.clone(), prevArrival: c.arrival, streak: null, carry: 0, fired: -Infinity, left: null,
    });
  }
  function remove(d) {
    cruisers.remove(d.ship);
    drawn.delete(d.c.id);
  }

  /** Lamp `l` of `d` swung a step toward its missile, down its burn's line or toward the ship it covers (cruiserwave.js), or home. */
  function aim(d, l, state, dt) {
    let yaw = l.mount.rest, pitch = 0.12;
    const to = l.lamp.shot?.pos ?? sim.lines.find((s) => s.ship === l.part)?.to ?? l.lamp.on?.flight.position;
    if (to) {
      _way.copy(to).sub(l.part.flight.position).applyQuaternion(_q.copy(d.c.flight.quaternion).invert());
      const up = l.mount.up[1];
      yaw = Math.atan2(-_way.x * up, -_way.z);
      pitch = Math.atan2(_way.y * up, Math.hypot(_way.x, _way.z));
    }
    const by = TURN * dt, off = yaw - state.yaw, round = off - 2 * Math.PI * Math.round(off / (2 * Math.PI));
    state.yaw += THREE.MathUtils.clamp(round, -by, by);
    state.pitch += THREE.MathUtils.clamp(pitch - state.pitch, -by, by);
  }

  /** What moves on a navy's satellite besides its guns (rivalsat.js): its dish on you and lit as its call comes, its jaws on what they mend, and fire where its hull is worn. */
  function work({ c, ship }, state, dt) {
    state.dish = c.dish.yaw;
    state.charge = c.unspoken ? c.dish.charge * (0.75 + 0.25 * Math.sin(sim.time * (3 + 9 * c.dish.charge))) : c.dish.charge;
    const by = JAWS * dt;
    for (let i = 0; i < c.berths.length; i++) state[JAW[i]] += THREE.MathUtils.clamp((c.berths[i].held ? 1 : 0) - state[JAW[i]], -by, by);
    const next = c.plan.scars[ship.scars];
    if (c.alive && next && c.dmg.hull < next.left * c.dmg.hullMax) ship.scar();
  }

  /** The rogues' cruiser `d` as the sim flies it: how far open, its fins and their jets, its engines, its guns on whom it goes for; and what is off it. */
  function flies(d, alpha, dt) {
    const { c, ship } = d, { object, state } = ship, { fly } = c, f = c.flight;
    object.position.lerpVectors(d.prevPos, f.position, alpha);
    object.quaternion.slerpQuaternions(d.prevQuat, f.quaternion, alpha);
    for (let i = 0; i < c.parts.length; i++) { // (an iterator would be a new one a frame)
      const p = c.parts[i];
      if (!p.alive) { if (c.gone.has(p.of) && ship.hurt(p.of, f.velocity)) effects.explosion(p.flight.position, p.plate.kind === 'fin' || p.plate.kind === 'engine' ? 4 : 2.5); } else if (p.dmg.hull < ROGUE.smokes * p.dmg.hullMax) ship.worn(p.of);
    }
    if (!c.alive) return;
    state.worn = fly.worn;
    for (let i = 0; i < ENGINES.length; i++) if (fly.worn > i / ENGINES.length) ship.worn(ENGINES[i].name); // worn by a long fight, they smoke one after another
    const { uWake } = ship.hull.material.userData.u;
    if (c === sim.darkCruiser) { // it lies dark on the edge: nothing of it burns
      uWake.value = state.engine = state.kick = state.spark = 0;
      state.heat.fill(0);
      state.jets.fill(0);
      return;
    }
    if (uWake.value < 1) { // waking: its light comes up, then its engines light
      uWake.value = Math.min(1, uWake.value + dt / ROGUE.wakes);
      if (uWake.value < 1) return;
    }
    state.act = THREE.MathUtils.lerp(d.prevAct, fly.act, alpha);
    state.lean = THREE.MathUtils.lerp(d.prevLean, fly.lean, alpha);
    const runs = fly.state === 'run', slow = Math.max(0, 1 - f.velocity.length() / FLIGHT.run), eased = 1 - Math.exp(-dt * ROGUE.burns);
    const burn = runs ? 1 + ROGUE.surge * slow : fly.engine * ROGUE.idles;
    state.engine = runs && burn > state.engine ? Math.min(burn, state.engine + ROGUE.kicks * dt) : state.engine + (burn - state.engine) * eased;
    state.kick += ((runs ? ROGUE.cruises + (1 - ROGUE.cruises) * slow : 0) - state.kick) * (1 - Math.exp(-dt * (runs ? 2.5 * ROGUE.burns : ROGUE.burns)));
    for (let i = 0; i < fly.fins.length; i++) {
      const { lit, fire } = fly.fins[i];
      state.heat[i] = Math.min(1, 0.08 + 0.3 * lit + 0.62 * fire * lit);
      state.jets[i] = fire;
    }
    const { arms } = c, mark = (c.mark ?? sim.player).flight.position;
    for (let i = 0; i < GUNS.length; i++) aims(d, i, arms.guns[i], mark, dt);
    state.parted = arms.pose.parted;
    state.spark += ((arms.parts ? 0.35 + 0.65 * state.parted : 0) - state.spark) * (1 - Math.exp(-dt * FIRES.sparks));
  }

  /** Gun `i` of the rogues' cruiser `d` a frame on: its barrels on what it fires at (`arm`, the sim's), or near enough on `mark` while it has nothing; its bore lit; and thrown back as it fires. */
  function aims({ c, ship, fired, spits }, i, arm, mark, dt) {
    const { object, state } = ship, gun = state.guns[i], k = 1 - Math.exp(-dt * (arm.on ? FIRES.aims : ROGUE.aims)), most = arm.on ? SWINGS : ROGUE.turns, by = FIRES.turns * dt;
    _to.copy(arm.on ? arm.to : mark).sub(object.position).applyQuaternion(_q.copy(object.quaternion).invert()).divideScalar(ROGUE_UNIT);
    aimOf(i, _to, state.act, _aim);
    gun.yaw += THREE.MathUtils.clamp((THREE.MathUtils.clamp(_aim.yaw, -most, most) - gun.yaw) * k, -by, by);
    gun.pitch += THREE.MathUtils.clamp((THREE.MathUtils.clamp(_aim.pitch, -most, most) - gun.pitch) * k, -by, by);
    let lit = arm.lit;
    for (let n = 0; n < c.lamps.length; n++) if (c.lamps[n].gun === i && c.lamps[n].shot) lit = 1 - (1 - FIRES.follow) * Math.max(0, c.lamps[n].lit / SHOOTS_DOWN.light);
    for (let n = 0; n < c.arms.lines.length; n++) if (c.arms.lines[n].ship.of === GUNS[i].name) lit = Math.max(lit, FIRES[c.arms.lines[n].phase]);
    state.bores[i] = Math.max(lit, state.bores[i] - FIRES.cools * dt);
    const since = sim.time - spits[i];
    gun.kick = arm.on && since < SPIT.time ? FIRES.spits * (1 - (since / SPIT.every) % 1) : recoil(sim.time - fired[i]);
  }
  /** Where the fire of gun `i` of `ship` leaves it (its barrel `m`) as it is drawn, into `out`. */
  const muzzleOf = ({ object, state }, i, out, m = 0) => muzzleAt(i, m, state.act, state.guns[i], out).multiplyScalar(ROGUE_UNIT).applyQuaternion(object.quaternion).add(object.position);
  /** The burning light of the rogues' lamps, the lanes, rockets and flames of their great guns and the warning of their thorns, from their muzzles as they are drawn. */
  function burningLight() {
    if (!lamplight) return;
    lamplight.begin();
    charge.begin();
    for (const d of drawn.values()) {
      const { c, ship } = d;
      if (!c.rogue || !c.alive || !c.arms) continue; // (lying dark, it has no guns yet)
      charge.add(d, lamplight);
      for (let i = 0; i < c.arms.lines.length; i++) {
        const shot = c.arms.lines[i], gun = GUN_NAMES.indexOf(shot.ship.of);
        if (gun < 0) continue;
        muzzleOf(ship, gun, _at, barrelOf(shot));
        _to.lerpVectors(shot.from, shot.to, Math.min(1, aimedAt(c, shot, poseOf).distanceTo(shot.from) / shot.from.distanceTo(shot.to))); // on the line that burns, level with whom it is on (the gun has flown on from where that was laid)
        if (GUNS[gun].kind === 'hegemony') { steelLane(lamplight, shot, gun, _at, _to); continue; }
        shotLine(lamplight, shot, sim.time, LAMPLIGHT, _at, _to);
        shotLine(lamplight, shot, sim.time, LAMP_PAST, _to);
      }
      if (c.arms.row.fill > 0) rowLines(lamplight, c.arms.row, muzzleOf(ship, c.arms.row.gun, _at));
    }
    charge.end(sim.time);
    rockets.sync(lamplight);
    lamplight.end();
  }

  /** Cruiser `d` as the sim has it. */
  function stand(d, alpha, dt) {
    const { c, ship } = d, { object, state } = ship, f = c.flight;
    object.position.lerpVectors(d.prevPos, f.position, alpha);
    object.quaternion.slerpQuaternions(d.prevQuat, f.quaternion, alpha);
    slideIn(d, object, alpha, effects);
    for (const p of c.parts) if (!p.alive && (c.alive || c.vital.includes(p))) ship.hurt(p.of); // its small guns go down with it, whole
    if (!c.alive) return;
    d.guns.forEach(({ part }, i) => {
      const [pivot] = part.pivots;
      Object.assign(state.guns[i], { yaw: pivot.yaw, pitch: pivot.pitch, kick: recoil(sim.time - pivot.fired) });
    });
    d.lamps.forEach((l, i) => aim(d, l, state.lamps[i], dt));
    const { volley } = c, shell = volley?.shells[0];
    state.charge = shell?.state === 'laid' ? 1 - (shell.at - volley.t) / GREAT_GUN.charge : Math.max(0, state.charge - dt / COOL);
    state.recoil = Math.max(0, 1 - (sim.time - d.fired) / RUN_BACK);
    if (c.sat) work(d, state, dt);
    ship.pose();
  }

  /** The beams of this frame, seen from `eye`: thin on each missile a lamp has lit, bright on each just burned. */
  function light(dt, eye) {
    let n = 0;
    const lay = (from, to, width, far, share) => {
      if (n === MOST) return;
      const length = _way.copy(to).sub(from).length();
      if (length < 1e-3) return;
      const wide = Math.max(width, far * Math.min(eye.distanceTo(from), eye.distanceTo(to)));
      beams.setMatrixAt(n, _m.compose(_s.copy(from).add(to).multiplyScalar(0.5), _q.setFromUnitVectors(Z, _way.divideScalar(length)), _way.set(wide, wide, length)));
      beams.setColorAt(n++, _c.copy(BEAM).multiplyScalar(share));
    };
    for (const { c, ship, lamps } of drawn.values()) {
      if (c.alive && c.rogue) for (const l of c.lamps) if (l.shot?.active) lay(muzzleOf(ship, l.gun, _at), _to.copy(l.shot.pos), LIT_WIDTH, LIT_FAR, LIT_SHARE);
      if (!c.alive || !lamps) continue;
      for (const { lamp, mount } of lamps) {
        if (!lamp.shot?.active) continue;
        lay(_at.fromArray(mount.pos).applyQuaternion(ship.object.quaternion).add(ship.object.position), _to.copy(lamp.shot.pos), LIT_WIDTH, LIT_FAR, LIT_SHARE);
      }
    }
    for (const b of burns) {
      if (b.left <= 0) continue;
      lay(b.from, b.to, BURN_WIDTH, BURN_FAR, (BURN_SHARE * b.left) / BURN_LIFE);
      b.left -= dt;
    }
    beams.count = n;
    beams.visible = n > 0;
    if (!n) return;
    beams.instanceMatrix.needsUpdate = true;
    beams.instanceColor.needsUpdate = true;
  }

  return {
    get lit() { return beams.count; },
    prepare,
    /** Whether all a cruiser of `design` is drawn with is made, for one that is to come or has. */
    made: (design) => design === ROGUE_CRUISER && lamplight !== null,
    /** Its shapes made and each stood, a slice at a time: a generator, in steps as the view's own. */
    *build() {
      for (const c of sim.cruisers) {
        yield* prepare(drawnAs(c.plan));
        if (!drawn.has(c.id)) add(c);
        yield;
      }
    },
    beforeStep() {
      for (const d of drawn.values()) {
        d.prevPos.copy(d.c.flight.position);
        d.prevQuat.copy(d.c.flight.quaternion);
        d.prevArrival = d.c.arrival;
        if (d.c.rogue) { d.prevAct = d.c.fly.act; d.prevLean = d.c.fly.lean; }
      }
    },
    handle(ev) {
      switch (ev.type) {
        case 'lampBurn': {
          const b = burns.reduce((a, o) => (o.left < a.left ? o : a));
          b.from.copy(ev.from);
          b.to.copy(ev.to);
          b.left = BURN_LIFE;
          effects.pop(ev.to, 5);
          effects.sparks(ev.to, true);
          break;
        }
        case 'shellAway': if (drawn.has(ev.id)) drawn.get(ev.id).fired = sim.time; break;
        case 'shotSpoiled': effects.explosion(ev.pos, SPOIL); break;
        case 'cruiserDown': drawn.get(ev.id)?.ship.breakUp(); break;
        case 'cruiserOut': if (drawn.has(ev.id)) drawn.get(ev.id).left = 0; break;
        case 'sheath': {
          const d = drawn.get(ev.id);
          if (!d) break;
          if (ev.what === 'gone') remove(d); // far off and out of sight
          else if (ev.what === 'thorns' || ev.what === 'rockets' || (ev.what === 'strikes' && THROWN.has(ev.attack))) d.fired[ev.gun] = sim.time;
          else if (ev.what === 'spit') d.spits[ev.gun] = sim.time;
          break;
        }
        default: break;
      }
    },
    /** Before `cruisers.update`, each frame. */
    sync(dt, alpha, eye) {
      for (const c of sim.cruisers) if (!drawn.has(c.id)) add(c);
      for (const d of drawn.values()) {
        if (d.left === null) {
          if (d.c.rogue) flies(d, alpha, dt); else stand(d, alpha, dt);
          continue;
        }
        const k = (d.left += dt) / LEAVE_TIME, { object, plan } = d.ship;
        if (k >= 1) {
          effects.warpFlash(object.position);
          remove(d);
          continue;
        }
        hullPoint(d.c, _at.set(0, 0, -4 * plan.length * k ** 3), object.position);
        object.scale.set(1 - k, 1 - k, 1 + 2 * k).multiplyScalar(UNIT);
      }
      light(dt, eye);
      if (lamplight?.mesh.userData.waits) return; // (as prepare left them, one of each to draw, till the warming draw has had them)
      burningLight();
      lightning?.sync(sim, drawn);
    },
    /** For `camera`, on a screen `heightPx` high, once it stands. */
    draw(camera, heightPx) { lightning?.draw(camera, heightPx); },
    dispose() {
      lamplight?.dispose();
      lightning?.dispose();
      rockets?.dispose();
      charge?.dispose();
      root.remove(beams);
      beams.geometry.dispose();
      beams.dispose();
      material.dispose();
    },
  };
}
