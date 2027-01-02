// The navies' destroyers (docs/superpowers/specs/2026-12-31-destroyers-design.md §7), drawn: the kit's designs
// (gen/shipkit/destroyers.js) as warships (warship.js), each whole near by and its cheap drawing farther off, with the fires
// of their wounds, the light of their guns (slugline.js, burningline.js), their charges (seismicring.js), what is shot off them and how they break up. In a run only a debug key brings one yet.
import { Quaternion, Vector3 } from 'three';
import { DESTROYERS } from '../gen/shipkit/destroyers.js';
import { buildSlices, pending, want } from './kitbuild.js';
import { createDeckDrones, wantDeckDrones } from './deckdroneview.js';
import { createWarship } from './warship.js';
import { createWreckFire } from './wreckfire.js';
import { PLACE } from './warshipview.js';
import { piecePose } from '../sim/breakup.js';
import { GREAT_MISSILE } from '../sim/bigmissile.js';
import { RAILGUN } from '../sim/hegemonyattacks.js';
import { BREACH, SALVO } from '../sim/destroyercompact.js';
import { createSeismicRings } from './seismicring.js';
import { createSlugLines, firedFor, warnedFor, warning } from './slugline.js';
import { HULK_FADE, HULK_LIFE } from '../sim/wreck.js';

export const NEAR = 620; // nearer than this it is drawn whole
const FIRES = 60;        // tongues and trails of it at once, at the most
const SLICE = 3;         // milliseconds of a frame their shapes take, built ahead
const LAMPS = { 'rack-r': 'cells-r', 'rack-l': 'cells-l' }; // the lamps a rack takes with it

const AWAY = { position: new Vector3(0, -6000, 0), quaternion: new Quaternion() };
const ADRIFT = { lasts: 16, fades: 2, away: 7, spin: 0.3 }; // what is shot off one drifts this long (s), shrinking over its last, going out this fast (u/s) and turning (radians a second)
const WARNS = RAILGUN.follow + RAILGUN.hold;
/** Its gun after the slug: the tip stands open this long, then closes, its rails cooling (s, from wide open and white hot to shut and dark). */
const GUN = Object.freeze({ stands: 0.8, shuts: 3.2, cools: 6 });
/** Its cradle's lamps: s to light, and to go out. */
const CRADLE = Object.freeze({ lights: 0.25, cools: 1.5 });
/** Its missiles' hatches, a pair after a pair: s for one pair to lift, and for all to shut. */
const HATCH = Object.freeze({ names: ['hatch-1', 'hatch-2', 'hatch-3', 'hatch-4'], lifts: SALVO.warns / 4, great: 1, shuts: 2 });
/** Its dish: s to stand up, and to fold; how fast it swings round (radians a second); how hot its face is while it jams, and how fast it warms to that (a second). */
const DISH = Object.freeze({ stands: 0.5, folds: 2, swings: 5, low: 0.35, warms: 3 });
const _muzzle = new Vector3(), _way = new Vector3(), _turn = new Quaternion();

/** `side`'s destroyer, to stand in the world: a warship (warship.js) whose racks take their lamps along, drawn by its distance from the `eye` its `update` is given. */
export function createDestroyer(side) {
  const ship = createWarship(DESTROYERS[side]), { update, hurt, mend } = ship;
  const lamps = (name, gone) => { if (LAMPS[name]) { ship.fittings[LAMPS[name]].gone = gone; ship.pose(); } };
  let near = true;
  return Object.assign(ship, {
    side,
    hurt(name) { hurt(name); lamps(name, true); }, // (throwOff hurts it through this too)
    mend(name) { mend(name); lamps(name, false); },
    update(dt, eye) {
      const close = ship.object.position.distanceTo(eye) < NEAR;
      if (close !== near) ship.near(near = close);
      update(dt);
    },
  });
}

/** The railgun of `ship` over `dt` as its `lane` stands: the tip parting and the rails lit from the breech forward over its warning, then cooling and shut. */
function workGun(ship, lane, dt) {
  const { gun } = ship.fittings, { open, heat } = gun;
  if (warning(lane)) {
    const on = Math.min(1, warnedFor(lane) / WARNS);
    gun.open = Math.max(on, gun.open - dt / GUN.shuts);
    gun.heat = Math.max(on, gun.heat - dt / GUN.cools);
  } else if (lane.phase === null || firedFor(lane) > GUN.stands) {
    gun.open = Math.max(0, gun.open - dt / GUN.shuts);
    gun.heat = Math.max(0, gun.heat - dt / GUN.cools);
  }
  if (gun.open !== open || gun.heat !== heat) ship.pose();
}

/** The chute of `ship`: its charge is off as it rolls, the next comes down, and it is full again once the ring is over. */
function workChute(ship, { phase }) {
  const { charge } = ship.fittings, off = phase === null ? 0 : 1;
  if (charge.open === off) return;
  charge.open = charge.spent = off;
  ship.pose();
}

/** The cradle of `ship` over `dt`: its lamps light and its great missile comes down out of it, then is gone; once the turn is over the next lies there, and the lamps have gone out. */
function workCradle(ship, { phase, t }, dt) {
  const { missile } = ship.fittings, { open, heat, spent } = missile, lights = phase === 'light';
  missile.open = lights ? 1 - t / GREAT_MISSILE.light : 0;
  missile.heat = lights ? Math.min(1, heat + dt / CRADLE.lights) : Math.max(0, heat - dt / CRADLE.cools);
  missile.spent = phase === 'out' ? 1 : 0;
  if (missile.open !== open || missile.heat !== heat || missile.spent !== spent) ship.pose();
}

/** The hatches of `ship` over `dt`, its `salvo`'s pair by pair and the great one of its `breach`: they lift, what is to go stands up in them; once that is off they shut. */
function workHatches(ship, { salvo, breach }, dt) {
  let moved = false;
  const work = (name, lifts, up) => {
    const h = ship.fittings[name], { open, spent } = h;
    h.open = lifts ? Math.max(0, Math.min(1, up)) : Math.max(0, open - dt / HATCH.shuts);
    h.spent = lifts ? 0 : 1;
    moved ||= h.open !== open || h.spent !== spent;
  };
  for (let i = 0; i < HATCH.names.length; i++) work(HATCH.names[i], salvo.phase === 'lifts', (SALVO.warns - salvo.t) / HATCH.lifts - i);
  work('great', breach.phase === 'lifts', (BREACH.warns - breach.t) / HATCH.great);
  if (moved) ship.pose();
}

/** The dish of `ship` over `dt`, as its `turnback` and its jamming have it: it stands up and lights, its face on the missile it will turn back, or low on you (the `eye`); then it folds. */
function workDish(ship, { turnback, jams }, eye, dt) {
  const { dish } = ship.fittings, turns = turnback.phase === 'lights', { open, heat, yaw } = dish;
  if (dish.gone) return;
  dish.open = turns || jams ? Math.min(1, open + dt / DISH.stands) : Math.max(0, open - dt / DISH.folds);
  const hot = turns ? 1 : jams ? DISH.low : 0, by = dt * DISH.warms;
  dish.heat = Math.max(heat - by, Math.min(heat + by, hot));
  if (turns || jams) {
    _way.copy(turns ? turnback.missile.pos : eye).sub(ship.object.position).applyQuaternion(_turn.copy(ship.object.quaternion).invert());
    const off = Math.atan2(-_way.x, -_way.z) - yaw, round = Math.atan2(Math.sin(off), Math.cos(off)), most = dt * DISH.swings;
    dish.yaw += Math.max(-most, Math.min(most, round));
  }
  if (dish.open !== open || dish.heat !== heat || dish.yaw !== yaw) ship.pose();
}

/** The destroyers of a sector under `root`, lit by the star at `sun`: `prepare(side)` makes one's shapes first, a generator that yields between slices; `add(side, flight)` stands one (`flight` its position and quaternion); `update` each frame, `eye` the camera's place. One that fights is `stand(ship)`'s, the mesh the actors place; `off(ship, name)` throws that part of it off, `fell(ship, fall)` breaks it up as the sim's `fall` says (breakup.js). */
export function createDestroyers(root, sun) {
  const ships = [], burning = [], fights = new Map(), loose = [], wrecks = [], lanes = [];
  const drones = createDeckDrones(root);
  let fire = null, slugs = null, rings = null;
  const doused = () => fire?.sync([], 0, 'high');
  const clear = () => { for (const s of ships.splice(0)) s.dispose(); for (const l of loose.splice(0)) l.dispose(); wrecks.length = lanes.length = 0; fights.clear(); drones.clear(); doused(); lit(0); };
  /** The railguns' light and the charges, by the sim's as they stand; both go on after their ship. */
  function lit(time) {
    if (!slugs) return;
    slugs.begin();
    rings.begin();
    let n = 0;
    for (const lane of lanes) {
      const mesh = fights.get(lane.ship.id)?.object;
      const { charge } = lane.ship.attacks;
      if (!mesh && lane.phase === null && charge.phase === null) continue;
      rings.add(charge, time);
      lanes[n++] = lane;
      slugs.add(lane, mesh ? _muzzle.fromArray(RAILGUN.from).applyQuaternion(mesh.quaternion).add(mesh.position) : null);
    }
    lanes.length = n;
    slugs.end(time);
    rings.end();
  }
  /** What is loose, and the wrecks, by `time` of the sim. */
  function drift(dt, time) {
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      if ((l.left -= dt) <= 0) { drones.drop(l.object); l.dispose(); loose.splice(i, 1); continue; }
      l.object.position.addScaledVector(l.vel, dt);
      l.object.quaternion.premultiply(_turn.setFromAxisAngle(l.axis, ADRIFT.spin * dt));
      l.object.scale.setScalar(l.scale * Math.min(1, l.left / ADRIFT.fades));
    }
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const w = wrecks[i], { ship, fall } = w, left = fall.time + HULK_LIFE.big - time;
      if (left <= 0) { wrecks.splice(i, 1); view.remove(ship); continue; }
      if (time < fall.time + fall.parts) {
        piecePose(fall, 0, time, _way, ship.object.quaternion);
        ship.object.position.copy(fall.pieces[0].center).applyQuaternion(ship.object.quaternion).negate().add(_way);
        continue;
      }
      if (!w.pieces) { w.pieces = ship.breakUp(); for (const p of w.pieces) root.add(p.object); drones.parted(ship, w.pieces); }
      for (let n = 0; n < w.pieces.length; n++) {
        const { object, at } = w.pieces[n];
        piecePose(fall, n, time, _way, object.quaternion);
        object.position.copy(at).sub(fall.pieces[n].center).applyQuaternion(object.quaternion).add(_way);
        object.scale.setScalar(ship.design.unit * Math.min(1, left / HULK_FADE));
      }
      if (left <= HULK_FADE) ship.fires.length = 0;
    }
  }
  const view = {
    ships, clear, drones,
    * prepare(side) {
      for (const warship of [DESTROYERS[side], DESTROYERS[side].far]) want({ warship }, true);
      if (side === 'compact') wantDeckDrones();
      for (; pending() > 0; yield) buildSlices(SLICE);
    },
    add(side, { position, quaternion }) {
      const ship = createDestroyer(side);
      ship.object.position.copy(position);
      ship.object.quaternion.copy(quaternion);
      root.add(ship.object);
      ships.push(ship);
      fire ??= createWreckFire(root, FIRES, sun);
      slugs ??= createSlugLines(root);
      rings ??= createSeismicRings(root);
      return ship;
    },
    remove(ship) {
      ships.splice(ships.indexOf(ship), 1);
      for (const mesh of slugs.meshes) mesh.userData.waits = false;
      rings.waits(false);
      for (const mesh of drones.meshes) mesh.userData.waits = false;
      drones.drop(ship);
      ship.dispose();
      if (!ships.length) doused();
    },
    /** One that waits unseen, for `warmWaiting` (warmup.js) to make its programs ready before one comes: `remove` it after. */
    waiting(side) {
      const ship = view.add(side, AWAY);
      ship.object.visible = false;
      ship.object.userData.waits = true;
      for (const mesh of slugs.meshes) mesh.userData.waits = true;
      rings.waits(true);
      if (side === 'compact') drones.ready();
      for (const mesh of drones.meshes) mesh.userData.waits = true;
      return ship;
    },
    stand(of) {
      const ship = view.add(of.side, of.flight), { object, flame, design } = ship;
      for (const p of of.pieces.list) if (p.off) ship.hurt(p.name);
      for (const p of of.plates ?? []) if (p.off) ship.hurt(p.name);
      fights.set(of.id, ship);
      ship.deck = of.attacks?.salvo ? of.attacks : null;
      if (of.attacks?.racks) drones.hang(ship, of.attacks.racks, (name) => of.pieces.list.some((p) => p.name === name && p.off));
      ship.lane = of.attacks?.lane ?? null;
      if (ship.lane && !lanes.includes(ship.lane)) lanes.push(ship.lane);
      object.userData = { ...PLACE, setEngines: (l) => flame.userData.set(l * design.look.flame.burn), dispose() { if (fights.delete(of.id)) view.remove(ship); } };
      return object;
    },
    off(of, name) {
      const ship = fights.get(of.id), piece = ship.throwOff(name), { object, at } = piece;
      _way.copy(at).applyQuaternion(ship.object.quaternion);
      object.position.copy(ship.object.position).add(_way);
      object.quaternion.copy(ship.object.quaternion);
      root.add(object);
      drones.tornOff(ship, name, object, at);
      loose.push({ object, left: ADRIFT.lasts, scale: object.scale.x, vel: _way.clone().setLength(ADRIFT.away).add(of.flight.velocity), axis: new Vector3(0.4, 0.8, Math.sign(at.x) || 0.5).normalize(), dispose: () => piece.dispose() });
    },
    fell(of, fall) {
      const ship = fights.get(of.id);
      fights.delete(of.id);
      ship.veil(null);
      drones.dead(ship);
      ship.flame.visible = false;
      root.add(ship.object); // (the actors let go of it as it dies)
      wrecks.push({ ship, fall, pieces: null });
    },
    /** One of its drones is out: the pose the actors place it by. */
    drone: (of) => drones.fly(of),
    /** …and is done: `broken` up, or dark and adrift with its ship dead. */
    droneEnds: (pose, broken) => drones.ends(pose, broken),
    update(dt, time, quality, eye, now = time) {
      drift(dt, now);
      lit(now);
      drones.update(dt, eye);
      if (!ships.length) return;
      burning.length = 0;
      for (const s of ships) { if (s.lane) { workGun(s, s.lane, dt); workChute(s, s.lane.ship.attacks.charge); workCradle(s, s.lane.ship.attacks.cradle, dt); } else if (s.deck) { workHatches(s, s.deck, dt); workDish(s, s.deck, eye, dt); } s.update(dt, eye); for (const f of s.fires) burning.push(f); }
      fire.sync(burning, time, quality);
    },
    dispose() { clear(); drones.dispose(); fire?.dispose(); slugs?.dispose(); rings?.dispose(); },
  };
  return view;
}
