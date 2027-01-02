// A kit ship as the game draws it (yours, a wingman's, a rival's, a raider's: see kitbuild.js): the same handle render/ships.js
// buildShipMesh gives any ship, and its own motion, its racks' rounds, its far version and where its guns are seen.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { BOLTED } from '../gen/shipkit/kit.js';
import { DRIVEN, breathAfter, createMoves, easeState, restState } from '../gen/shipkit/motion.js';
import { woundsFrom } from '../gen/shipkit/spots.js';
import { assembleKitShip, hurtHull, paintsOf, shipMaterial } from './kitship.js';
import { bandsOf, get, gunOf, kitScale, peek, raiderOf, specOf, use, want } from './kitbuild.js';
import { gunLook, raiderLook } from './raiderlook.js';
import { groundLook } from './groundlook.js';
import { settle, strike } from './shellcoat.js';
import { groundOf } from '../gen/shipkit/ground.js';
import { glowTexture } from './textures.js';
import { BRAKE } from '../sim/flight.js';
import { FLICKER_LOW, FLICKER_RATE, GLOW_BOOST, HARD_GLOW, SEAL_GLOW, RIM_PULSE, RIM_RATE, STROBE_EVERY, STROBE_ON, STROBE_SIZE } from './tells.js';

const CLUNG = new THREE.Color(0xb6f258).multiplyScalar(0.4), _glow = new THREE.Color(); // a Devilfish's glow on its edges
const HUNTED = new THREE.Color(0.08, 0.025, 0.24); // the light of your violet self on them, as it comes up behind you
export const FAR_UNDER = 80; // pixels across: a ship smaller on screen than this is drawn in its far version (measured: the ship looks design, "Step 6")
const NEAR_AT = 90;          // …and takes its near one again at this, so one at the line does not flicker between them
const HALO_FULL = 20;        // a ship's glow stands at its widest and brightest (kitbuild.js `halo`) once it is this many pixels across or less; a raider's by its distance (raiderlook.js)
const RECOIL = 1;            // the kit's `kick` at the top of a gun's recoil
const SPIN_RATE = 25;        // a mass driver's barrels turn this fast while it fires (radians a second)
const SAME_GUN = 0.5;        // a shot this near a muzzle across the ship left that gun
const TEARS = 0.2, MENDS = 1.2; // seconds for a new hurt to come most of the way, and for one mended to close
const IDLE_FLAME = 1.2;      // a ship's flame as it is built, before it is read
const IDLE_LEVEL = 0.15;     // a defence's glow as it is built, before it is told
const COOLS = 1.6;           // a defence's warning dies away this much of itself a second, once what it warned of is done
const DRIVES = 7, LEANS = 0.35; // a hovering vehicle's fans are tilted all the way at this speed (its own units a second), and take about this long to (s)
const WHIRL = 13, RUNS_UP = 0.18; // a flak vehicle's barrels go round this fast (radians a second), and take about this long to (s)
const GUN_SWING = 4;         // a station's turret comes round this fast (a share a second)
const CORE_SPIN = 0.5;       // a shield generator's core goes round this fast (radians a second)

const share = (v, a, b) => (b > a ? Math.min(1, Math.max(0, (v - a) / (b - a))) : 0);
const unit = (v) => Math.min(1, Math.max(-1, v));
const DAY = Object.freeze({ dark: 0, pale: 0 });
const _q = new THREE.Quaternion(), _at = new THREE.Vector3(), _from = new THREE.Vector3();
let lessMotion; // the player's own setting, asked for once
export const calm = () => (lessMotion ??= globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false }).matches;

/**
 * What a ship flying as `flight`, turned from `prevQuat` over a step of `dt` seconds by the numbers `p`, asks of its
 * moving parts (into `out`): its turn about each axis as a share of its rate, its speed and boost as shares, and how
 * hard it brakes. A brake is told by what it does: speed lost faster than the throttle or a boost's end would lose it,
 * or held under the throttle's cruise.
 */
export function flightWant(out, flight, prevQuat, dt, change, p) {
  _q.copy(prevQuat).invert().multiply(flight.quaternion);
  const k = dt > 0 ? (2 * Math.sign(_q.w || 1)) / dt : 0;
  out.pitch = unit((_q.x * k) / p.pitchRate);
  out.yaw = unit((-_q.y * k) / p.yawRate);
  out.roll = unit((-_q.z * k) / p.rollRate);
  const speed = flight.velocity.length(), cruise = p.minSpeed + (p.maxSpeed - p.minSpeed) * flight.throttle;
  out.speed = share(speed, p.minSpeed, p.maxSpeed);
  out.boost = share(speed, p.maxSpeed, p.boostSpeed);
  const slowing = p.accel > 0 ? share(-change / p.accel, 1.2, BRAKE.rate * 0.9) : 0;
  out.brake = !flight.boosting && speed < cruise - 2 && change <= 0.5 ? 1 : slowing;
  return out;
}

/**
 * The plan's ship as the game draws it. One that may be small on screen (`far`: any but your own, and those in the dock)
 * has a far version too, and is never built all at once: what is not kept yet is asked for, and it takes each version up
 * as it is built (`lod`), drawn as nothing until its first. `builder`: who built a raider whose plan does not say;
 * `mirrored`: a part on its host's left, its right one's mirror image, but a gun's, which would turn the wrong way;
 * `host`: the role of what carries it; `seed`: which ship of its design it is, for where it is wounded.
 */
export function buildPlayerShip(plan, palette, { elite = false, strobe = 0xffffff, far = false, builder = null, mirrored = false, host = null, seed = 0 } = {}) {
  const spec = specOf(plan, builder, host), scale = kitScale(plan, host);
  const role = raiderOf(plan, builder, host)?.role ?? null, raider = role && (gunOf(plan) ? gunLook(palette) : raiderLook(plan, palette, role));
  const defence = groundOf(plan), ground = defence && groundLook(palette, defence);
  let level = IDLE_LEVEL; // a defence's glow as last told
  const brace = new THREE.Color(0, 0, 0); // a boss's bracing, in its seams
  let risen = 0; // how far a raider's edge and lamps have risen, for how far off it was last seen
  let paints = raider?.paints ?? ground?.paints ?? null; // as its hull asks (a dark ship's its own), once one is built
  const grownShell = (ground ?? raider)?.shell; // what it is painted by, if it grew in shell (shellcoat.js)
  const state = restState(); // (its own motion set as its hull rests, once one is built)
  if (ground) Object.assign(state, { charge: 0, turn: 0, walk: 0, act: 0, dead: 0, time: plan.radius * 31 }), // each breathes out of step with its neighbours
    (state.turrets[0].pitch = ground.rest);
  if (ground?.turrets) state.guns = Array.from({ length: ground.turrets }, () => ({ yaw: 0, pitch: 0, kick: 0 })); // a station's
  const vehicle = ground?.vehicle ?? null; // an attacker's (gen/shipkit/vehicles.js)
  if (vehicle) Object.assign(state, DRIVEN());
  let firing = false, whirl = 0, gone = 0; // whether its flak guns are at it, and how fast their barrels go round; how far it had driven a frame ago
  let length = IDLE_FLAME, steady = IDLE_FLAME, lamps = 1, heat = 0, opacity = 1, docked = true, rim = 1, clung = 0, hunted = 0;
  let night = DAY, lined = 0; // how an enemy is drawn to stand out, and how far that light along its edge has come up
  const stocks = []; // by slot, the rounds its rack holds
  const lost = new Set(); // the names of the moving parts shot off it
  const group = new THREE.Group(), model = new THREE.Group();
  model.scale.set(mirrored && !plan.pivots?.length ? -scale : scale, scale, scale);
  group.add(model);
  const variants = {}; // 'near' and 'far', once built
  let shown = null, bands = null;
  let worldWounds = null, wounds = null; // where it is wounded, in the kit's units, once a version is built
  let hurt = null, smoulder = 0; // how badly it is drawn hurt (kitship.js uHurt; null before it is first told), and for how long

  function assemble(built) {
    use(built);
    if (!paints) {
      paints = paintsOf(palette, { night: built.night });
      state.act = built.act;
    }
    wounds ??= woundsFrom(built.wounds, createRng(seed).fork('wounds'), built.woundUnit);
    const v = assembleKitShip(built, { palette, paints, radius: plan.radius, flame: built.flame, wounds, shell: grownShell });
    v.built = built;
    v.hull.frustumCulled = true; // by its geometry's sphere (see kitbuild.js); its flames by theirs
    const u = v.hull.material.userData.u;
    u.uUnit.value = built.woundUnit;
    if (raider) raider.dress(v);
    else if (ground) ground.dress(v);
    else u.uBand.value.fromArray(bands ??= bandsOf(plan, built.band));
    v.rim = u.uRim.value.clone();
    for (let slot = 0; slot < stocks.length; slot++) if (stocks[slot] !== undefined) v.moves.stock(slot, stocks[slot]);
    v.moves.hide('drone', !docked);
    for (const name of lost) v.moves.hide(name);
    model.add(v.object);
    return v;
  }

  /** What of a vehicle goes on by itself: its flak barrels run up and down, and one that hovers sways, till it digs itself in. */
  function roll(dt) {
    whirl += ((firing ? WHIRL : 0) - whirl) * (1 - Math.exp(-dt / RUNS_UP));
    state.spin = (state.spin + whirl * dt) % (Math.PI * 2);
    if (!vehicle.hovers) return;
    const speed = dt > 0 ? Math.abs(state.walk - gone) / dt : 0;
    gone = state.walk;
    state.drives += (Math.min(1, speed / DRIVES) - state.drives) * (1 - Math.exp(-dt / LEANS)); // its fans' shoulders tilt with its speed
    const dug = vehicle.kind === 'siegegun' ? state.act : 0, t = state.time;
    model.position.y = 0.2 * Math.sin(t * 1.9) * (1 - dug) - 0.5 * dug;
    model.rotation.set(0.012 * Math.sin(t * 1.3) * (1 - dug), 0, 0.018 * Math.sin(t * 1.7) * (1 - dug));
  }

  /** Stand the shown version as the ship is now. */
  function apply() {
    const v = variants[shown];
    if (!v) return;
    const u = v.hull.material.userData.u;
    u.uLamp.value = raider ? raider.lamps(state.act, lamps, risen) : lamps;
    if (ground) {
      u.uLamp.value = ground.lamp(level, state.charge, state.time, state.act);
      u.uFire.value = ground.fire(level, state.charge, state.time, state.act);
      v.moves.stock(0, ground.plates(state.charge));
      if (ground.shell) { u.uShell.value.x = state.charge; u.uShell.value.y = state.dead; }
    }
    if (raider?.shell) u.uShell.value.x = state.act; // the light runs up it to its muzzle
    u.uHeat.value = heat;
    hurtHull(u, hurt ?? 0);
    u.uGlow.value = 1 + 0.6 * share(hurt, 3, 4) + (calm() ? 0 : 0.18 * Math.sin(smoulder * 6.1) + 0.12 * Math.sin(smoulder * 15.7));
    u.uVein.value = ground ? ground.vein(level, state.charge, state.time, state.act) : raider?.vein ? raider.vein(state.act, state.time) : 1 - 0.85 * state.hurt + (raider?.furnace || raider?.grown ? heat : 0); // a Grafter's veins dim as it is hurt; a boss's furnace burns hotter
    u.uRim.value.copy(v.rim).multiplyScalar(raider ? rim * raider.edge(risen) : rim);
    if (clung > 0) u.uRim.value.add(_glow.copy(CLUNG).multiplyScalar(Math.min(1, clung) * (calm() ? 1 : 0.85 + 0.15 * Math.sin(clung * 9)))); // it wavers, and dies away over its last second
    if (hunted > 0) u.uRim.value.add(_glow.copy(HUNTED).multiplyScalar(hunted));
    if (lined > 0) u.uRim.value.add(_glow.copy(night.edge).multiplyScalar(lined));
    u.uNight.value.set(night.dark, vehicle ? 0.85 * night.dark : night.pale); // on the ground there is no bright sky behind it, nor so much to stand out from
    u.uBrace.value = brace;
    v.pose(state, length, steady);
  }

  function cloak(v) {
    const see = opacity < 1, m = v.hull.material;
    if (m.transparent !== see) {
      m.transparent = see;
      m.depthWrite = !see;
      m.needsUpdate = true;
    }
    m.opacity = opacity;
    if (v.flame) v.flame.visible = !see;
  }

  function show(name) {
    if (shown === name) return;
    if (shown) variants[shown].object.visible = false;
    shown = name;
    variants[name].object.visible = true;
    cloak(variants[name]);
    apply();
  }

  /** Take up the versions that have been built since. */
  function take() {
    for (const [name, fine] of [['far', false], ['near', true]]) {
      if (variants[name]) continue;
      const built = peek(spec, fine);
      if (!built) { want(spec, fine); continue; }
      variants[name] = assemble(built);
      variants[name].object.visible = false;
    }
    if (!shown && (variants.near || variants.far)) show(variants.near ? 'near' : 'far'); // near until its size is known
  }

  if (far) take();
  else {
    variants.near = assemble(get(spec, true));
    variants.near.object.visible = false;
    show('near');
  }
  const strobes = elite ? [-1, 1].map((side) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: new THREE.Color(strobe).multiplyScalar(GLOW_BOOST),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    }));
    sprite.name = 'strobe';
    sprite.position.set(side * plan.radius * 0.9, 0, 0);
    sprite.scale.setScalar(plan.radius * STROBE_SIZE);
    sprite.visible = false;
    group.add(sprite);
    return sprite;
  }) : [];

  group.userData = {
    kit: true,
    /** Which raider it is (gen/shipkit/raiders.js), or null. */
    raider: role,
    state,
    get version() { return shown; },
    /** Its moving parts eased over `dt` toward what `asked` of it (see flightWant; kick and spin as they are); a Switchblade's `wings` stand where they are told, no easing: its guns fire from there. */
    fly(dt, asked) {
      if (ground) { // a defence flies nowhere: its warning dies away, and a generator's core goes round
        state.charge = Math.max(ground.charge(level), state.charge - COOLS * dt);
        if (!calm()) state.time += dt; // what grows breathes
        if (vehicle) roll(dt);
        if (ground.shell) for (const name in variants) settle(variants[name].hull.material.userData.u, dt);
        if (ground.spins) state.turn = (state.turn + CORE_SPIN * dt) % (Math.PI * 20);
        return;
      }
      const turrets = state.turrets;
      easeState(state, asked, dt, calm(), Boolean(raider?.shell));
      if (raider?.shell) for (const name in variants) settle(variants[name].hull.material.userData.u, dt);
      state.act = asked.wings ?? state.act;
      state.turrets = turrets; // stood by setPivot and setPivotGlow
    },
    /** Standing in the hangar for `dt`, a new breath `begun` or not: only a Starwake breathes (motion.js `breath`). */
    breathe(dt, begun) {
      state.breath = breathAfter(state.breath, begun && !calm(), dt);
    },
    /** Its recoil (0 to 1, a share of a gun's full kick) and, while `firing`, its barrels' turn over `dt`. */
    recoil(share_, firing, dt) {
      state.kick = share_ * RECOIL;
      if (firing) state.spin = (state.spin + SPIN_RATE * dt) % (Math.PI * 2);
    },
    /** As buildShipMesh's: flames `l` long; the glow no brighter than at `held`, the speed's own length. */
    setEngines(l, held = l) {
      length = l;
      steady = held;
      apply();
    },
    /** As buildShipMesh's: its lamps at `level` over a `base` brightness (0.6 as built). */
    setGlow(to, base = 0.6) {
      lamps = (base + to * 2.4) / 0.6;
      level = base === 0 ? 0 : to; // (stunned: dark)
      if (ground) state.charge = Math.max(state.charge, ground.charge(level));
    },
    /** A crawler gone `far` in all, in the world's units: its legs step it. */
    setWalk(far) {
      state.walk = far / scale;
    },
    /** A radar's dish turned `angle` about its mast. */
    setTurn(angle) {
      state.turn = angle;
    },
    /** Light turret `i` of a station turned by `way` from straight outward, eased over `dt`. */
    swingGun(i, way, dt) {
      const g = state.guns[i], off = way - g.yaw;
      g.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * GUN_SWING));
    },
    /** What an airfield's lamps, doors and radar go by, or its pieces as it falls (shipkit/airfield.js), as `values` says. */
    setField(values) {
      Object.assign(state, values);
    },
    /** A ground gun's own motion at `to` of the way (0 to 1; see ground.js GROUND). */
    setAct(to) {
      state.act = to;
    },
    /** A vehicle's guns after `shots` in all, the last `kick` (0 to 1) of the way back; `at` it or resting: its belts run on and the barrel that fired jabs. */
    setFire(shots, kick, at) {
      state.feed = shots * 0.35;
      state.jab.fill(0);
      if (shots > 0) state.jab[Math.floor(((shots - 1) % vehicle.main) / vehicle.abreast)] = kick;
      firing = at;
    },
    /** What grew in shell is struck at `at`, in the world's units about its middle: it cracks there, and light runs out from it. */
    setStruck: grownShell ? (at) => { for (const v of Object.values(variants)) strike(v.hull.material.userData.u, _at.copy(at).divideScalar(scale)); } : null,
    /** …and killed, it falls open and goes dark: `to` of the way (0 to 1). */
    setDead(to) { state.dead = to; },
    setPivot(k, yaw, pitch, kick) {
      const t = state.turrets[k], full = plan.pivots[k].kick;
      t.yaw = yaw;
      t.pitch = pitch;
      t.kick = full > 0 ? kick / full : 0;
    },
    /** Where it is wounded, in the plan's units, or null while no version of it is built. */
    get wounds() { return wounds && (worldWounds ??= wounds.map((w) => w.clone().multiply(model.scale))); },
    /** Its hull as badly hurt as `want` (damagelook.js hurtOf), `dt` on: a new hurt tears open and one mended closes; the first time it is told, at once. */
    setHurt(want, dt) {
      if (hurt === null) {
        hurt = want;
        apply(); // it may already have been stood this frame
        return;
      }
      const by = (want - hurt) * (1 - Math.exp(-dt / (want > hurt ? TEARS : MENDS)));
      hurt = Math.abs(want - hurt - by) < 0.01 ? want : hurt + by;
      if (hurt > 0) smoulder += dt;
    },
    /** A loaded flank's hoist stands up with its shell. */
    setPivotGlow(k, level) {
      state.turrets[k].load = level > 0 ? 1 : 0;
    },
    setHeat(level) {
      heat = level;
    },
    /** What it carries (guns, racks) slid `stowed` of the way into its hull, 1 gone, and lit by `glow` (a colour, or null): starwakearms.js. */
    setArms(stowed, glow) {
      for (const v of Object.values(variants)) v.hull.material.userData.u.uArms.value.set(glow?.r ?? 0, glow?.g ?? 0, glow?.b ?? 0, stowed);
    },
    /** The share of its paint its hull gives off (`palette.fill` says it at first). */
    setFill(fill) {
      for (const v of Object.values(variants)) v.hull.material.userData.u.uFill.value = fill;
    },
    /** A Devilfish's glow clinging to its skin (sim/damage.js `clung`), `left` seconds more: its edges burn green. */
    setClung(left) { clung = left; },
    /** Your violet self's light on its edges, as `near` as it has come (0 to 1: sim/starwakeagain.js). */
    setHunted(near) { hunted = near; },
    setDocked(is) {
      if (is === docked) return;
      docked = is;
      for (const v of Object.values(variants)) v.moves.hide('drone', !is);
    },
    /** The plates bolted on it, how much of each is left (sim/boltarmour.js): one with none is not drawn, but its clamps. */
    setPlates(left) { left.forEach((l, i) => this.stock(BOLTED + i, l > 0 ? 1 : 0)); },
    /** Its parts `names` are shot off it (sim/pieces.js, sim/lander.js), with all that rides on them. */
    lose(names) {
      for (const name of names) {
        lost.add(name);
        for (const v of Object.values(variants)) v.moves.hide(name);
      }
    },
    /** The rack of secondary slot `slot` holds `count` rounds. */
    stock(slot, count) {
      stocks[slot] = count;
      for (const v of Object.values(variants)) v.moves.stock(slot, count);
    },
    setElite(time, flicker = false) {
      const beat = ((time % STROBE_EVERY) + STROBE_EVERY) % STROBE_EVERY;
      if (strobes.length) {
        strobes[0].visible = beat < STROBE_ON;
        strobes[1].visible = beat >= STROBE_EVERY / 2 && beat < STROBE_EVERY / 2 + STROBE_ON;
      }
      rim = flicker
        ? (Math.sin(time * FLICKER_RATE * 2 * Math.PI) > 0 ? 1 + RIM_PULSE : FLICKER_LOW)
        : 1 + RIM_PULSE * (0.5 + 0.5 * Math.sin(time * RIM_RATE * 2 * Math.PI));
    },
    /** As buildShipMesh's: a boss's hull bracing, its seams glowing. */
    setBrace(level, sealed = false, flash = 1) {
      brace.copy(sealed ? SEAL_GLOW : HARD_GLOW).multiplyScalar(level * flash);
    },
    /** An enemy's, by night: `{ dark, pale }`, 0 to 1 each, how far its dark paint and, in the air, its pale are drawn as at midnight (kitship.js NIGHT); `edge`, where there is one, a light along its edge, far off only, against the colour behind it (places/nebula.js). It is kept, and followed. */
    setNight(to) { night = to; },
    setBeacon() {}, // (ships.js gives one that wears a beacon its own)
    /** Its drawn top over its origin, in the world's units (a defence's: its beacon stands over it). */
    get top() { return (variants[shown]?.built.top ?? 0) * scale; },
    setCloak(o) {
      if (o === opacity) return;
      opacity = o;
      for (const v of Object.values(variants)) cloak(v);
    },
    /**
     * Where a shot that leaves the sim's `local` point (ship frame, world units) is seen to leave (into `out`): the
     * mouth of the drawn gun nearest it across the ship, if it left one of the plan's guns, or as far from the drawn
     * turret as it left the plan's (anything else, and your own turrets' shots, are seen where they are). Told across
     * the ship only: it has flown on since the shot, which moves it along it.
     */
    muzzle(local, out) {
      const mounts = shown && variants[shown].built.mounts;
      if (mounts) {
        let k = 0;
        for (let i = 1; i < mounts.length; i++) if (_at.fromArray(plan.pivots[i].at).distanceToSquared(local) < _from.fromArray(plan.pivots[k].at).distanceToSquared(local)) k = i;
        return out.fromArray(mounts[k]).multiplyScalar(scale).sub(_from.fromArray(plan.pivots[k].at)).add(local);
      }
      const swept = plan.swept ? 1 - state.act : 0; // a wing's guns stand between their open and their folded places, as the sim has them (pivots.js gunLocal)
      if (!plan.guns.some((g, i) => Math.hypot(g[0] + (swept && swept * (plan.swept[i][0] - g[0])) - local.x, g[1] + (swept && swept * (plan.swept[i][1] - g[1])) - local.y) < SAME_GUN)) return out.copy(local);
      let best = null, least = Infinity;
      for (const m of variants[shown]?.built.muzzles(state.act) ?? []) {
        const d = (m[0] * scale - local.x) ** 2 + (m[1] * scale - local.y) ** 2;
        if (d < least) { least = d; best = m; }
      }
      return best ? out.fromArray(best).multiplyScalar(scale) : out.copy(local); // none drawn, or a frigate, whose missiles leave the sim's racks
    },
    /** Which triangles of its own hull's `geometry` are the plate's bolted on it whose number is `i` (gen/shipkit/boltplates.js; wreckage.js cuts it off alone). */
    plate: (i) => (geometry, t) => geometry === variants[shown].built.geometry && geometry.attributes.round.getX(t * 3) === (BOLTED + i) * 16 + 1,
    /** Which triangles of its own hull's `geometry` are of the moving parts `names`, or ride on them (wreckage.js cuts them off alone); none of anything it carries. */
    piece: (names) => (geometry, t) => {
      const { parts, geometry: own } = variants[shown].built;
      for (let k = geometry === own ? geometry.attributes.part.getX(t * 3) : -1; k >= 0; k = parts[k].on) if (names.includes(parts[k].name)) return true;
      return false;
    },
    /** Take the version that suits its size on screen: seen from `camera` on a canvas `heightPx` high. */
    lod(camera, heightPx) {
      if (!far) return;
      if (!variants.near || !variants.far) take();
      if (!shown) return;
      const away = camera.position.distanceTo(_at.setFromMatrixPosition(group.matrixWorld));
      const px = (plan.radius * heightPx) / (away * Math.tan((camera.fov * Math.PI) / 360));
      // Far off, its engines' glow stands wider and brighter, so it can still be found.
      const grown = raider ? raider.glows(away) : share(FAR_UNDER - px, 0, FAR_UNDER - HALO_FULL);
      if (raider) risen = raider.risen(away);
      lined = (night.edge && raider?.lined?.(away)) || 0;
      for (const v of Object.values(variants)) v.flame?.userData.glow(1 + (v.built.halo - 1) * grown, raider ? grown : 0);
      if (px < FAR_UNDER && variants.far) show('far');
      else if (px > NEAR_AT && variants.near) show('near');
    },
    /** Frees this ship's materials and lets its geometry go; that is kit-built, shared and kept (kitbuild.js). */
    dispose() {
      for (const v of Object.values(variants)) {
        v.hull.material.dispose();
        v.flame?.material.dispose();
        use(v.built, -1);
      }
      for (const s of strobes) s.material.dispose();
    },
  };
  return group;
}

/** A hidden kit ship, so the view compiles the hull's and the flames' programs before one first arrives. */
export function kitSwatch() {
  const plan = { design: 'wayfarer', radius: 2.9, parts: [], fitted: { primary: 'pulse', secondaries: [], shield: null, modules: [], turrets: 2 } };
  const ship = buildPlayerShip(plan, { body: 0xffffff, accent: 0xffffff, patch: 0xffffff, dark: 0, glow: 0xffffff });
  ship.visible = false;
  // And a worn boss's (kitship.js), a program of its own.
  const worn = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['slot', 1], ['part', 1], ['round', 1], ['edge', 3], ['lit', 1], ['sootBy', 4]]) worn.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  const hard = new THREE.Mesh(worn, shipMaterial(paintsOf({ body: 0xffffff, accent: 0xffffff, patch: 0xffffff, dark: 0, glow: 0xffffff }), { moves: createMoves([]), wear: { sources: [], worn: 1 } }));
  ship.add(hard);
  const { dispose } = ship.userData;
  ship.userData.dispose = () => {
    worn.dispose();
    hard.material.dispose();
    dispose();
  };
  return ship;
}
