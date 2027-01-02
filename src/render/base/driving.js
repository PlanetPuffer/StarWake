// The Garage's vehicles as they drive (sim/garageways.js): the very ones that stand there parked (garaged.js) go out to their posts before the wall and come home,
// on their own treads and fans, their lamps on and dust behind them; the lift goes down and up under them, and the gate's leaves open and shut. render/base.js steps it.
// In an attack they are ships of the sim's (sim/garagefight.js), drawn as those are: here only what lies wrecked of them, the lift, the gate and their dust.
import * as THREE from 'three';
import { LEVEL, gateAt, gateYaw, topAt } from '../../gen/baseplan.js';
import { GARAGE, GARAGE_GATE, HALL, garageAt, liftAt } from '../../gen/garageplan.js';
import { DRIVE, bodyOf, rollHome, rollOut } from '../../sim/garageways.js';
import { SMALLER } from '../../sim/smallforce.js';
import { hurtOf } from '../damagelook.js';
import { DOWN, parkedVehicle, wreck } from './garaged.js';

const COLD = 1.5, LIT = 2.6, COILS = 0.15; // its lamps as it stands parked (groundlook.js), and as it drives; and how far its coils wake
const IDLES = 1.2, DRIVES = 14; // its engines' flame at rest; and the speed they are full at
const WAKES = 0.9, FOLDS = 0.8, SETS = 2.6; // s before it leaves that its lamps and engines come up; that its guns take to lie straight for the way, and to stand up at its post
const LOOKS = 0.34, RESTS = 0.06; // how far its guns look to either side at its post; and how high they lie (radians)
const NODS = 0.003, ROCKS = 0.0011, MOST = 0.022, SOON = 0.22; // how far it dips as it gathers way or stops, and leans out of a bend (radians by units a second squared), at most, and s it takes to
const DUST = Object.freeze({ from: 4, every: 0.075, size: 2.4 }), EARTH = new THREE.Color(0.6, 0.54, 0.45); // it raises dust from this speed on, a puff so often when it is quick, so big; its colour by noon
const MOST_DUE = 0.3; // s of dust owed at most, after a frame that took long
const ROLLS = 2.2; // s between two sounds of one that drives
const GX = Math.cos(gateYaw(GARAGE_GATE.side)), GZ = -Math.sin(gateYaw(GARAGE_GATE.side));
const GATE = (([x, z]) => Object.freeze([x, LEVEL + 8, z]))(gateAt(GARAGE_GATE.side));
/** The pieces that move for them (build.js), and which way along the wall. */
export const MOVING = Object.freeze({ garagelift: 0, gateleft: -1, gateright: 1 });

const ease = (u) => { const w = Math.min(1, Math.max(0, u)); return w * w * (3 - 2 * w); };
const gates = ({ by }) => by !== 0;
const held = (v, most) => Math.min(most, Math.max(-most, v));
const _pose = {}, _tint = new THREE.Color(), _at = new THREE.Vector3(), _tail = new THREE.Vector3();

/** In `group`, where those parked are: `stand` tells it who they are, `out` and `home` send them, `step` drives them, `halt` has them all parked again at once. */
export function createDriving(group) {
  let cars = [], pieces = [], kind = '', level = 1, vehicles = [], fought = false, ruined = false, stale = false; // cars: `{ ship, foot, aside, id, lamps, run, down, parked, … }` (down: a wreck where it fell) by their place in the line, null for one not shown; kind: whose they are, '' with none; fought: whether the base was last stood in a fight; ruined: its Garage broken; stale: whether they are drawn otherwise than the state last stood has them
  let drive = null, posts = null, next = null, homeward = false, t = 0, was = null; // drive: the way they are on, and at `t` of it; posts: the last way out, for the way home; next: that way, asked for before all had come to their posts
  let battle = null; // the Garage's part of the attack flown now (sim/garagefight.js), if it has one
  let lift = 1, leaves = 0, lifting = false, sliding = false, lifts = false, slides = false; // where those stand (garageways.js driven), whether they moved a frame ago, and whether they have begun to since last heard

  function place() {
    const { up, down } = liftAt(level), y = (down - HALL.floor - up) * (1 - lift);
    for (const { by, mesh } of pieces) if (by) mesh.position.set(GX * leaves * by, 0, GZ * leaves * by); else mesh.position.y = y;
  }
  /** Car `i` where it is at `t`, `dt` on; whether it has moved. */
  function move(c, i, dt) {
    drive.at(i, t, _pose);
    const { ship: { position, rotation, userData }, run } = c, { x, y, z, yaw, pitch, roll, far, going } = _pose, speed = dt > 0 ? (far - c.far) / dt : 0;
    // Its body on its springs: its nose up as it gathers way and down as it stops, over to the outside of a bend.
    if (dt > 0) {
      const soon = 1 - Math.exp(-dt / SOON);
      c.nods += (held(((speed - c.speed) / dt) * NODS, MOST) - c.nods) * soon;
      c.rocks += (held(((speed * (yaw - c.yaw)) / dt) * ROCKS, MOST) - c.rocks) * soon;
      c.speed = speed; c.far = far; c.yaw = yaw;
    }
    position.set(x, y + c.foot, z);
    rotation.set(pitch + c.nods, yaw + Math.PI, -roll - c.rocks, 'YXZ');
    // Its lamps and engines come up before it goes, and burn at its post; home, they go down once it has parked. Its guns, a little aside as it stands parked (garaged.js), come
    // round for the way; at its post they stand up and look about.
    const since = t - run.arrives, up = homeward ? 1 - ease(since / WAKES) : ease((t - run.leaves) / WAKES + 1), parked = homeward ? ease(since / FOLDS) : 1 - ease(t / FOLDS), stands = homeward ? 1 - ease(t / FOLDS) : ease(since / SETS);
    userData.setWalk(far);
    userData.setAct(stands);
    if (c.aside !== null) userData.setPivot(0, c.aside * parked + LOOKS * stands * Math.sin(t * 0.43 + i * 2.1) * Math.sin(t * 0.19 + i), RESTS * Math.max(parked, stands), 0);
    userData.fly(dt, null);
    userData.setGlow(COILS * up);
    userData.setEngines(IDLES + up * Math.min(1, Math.abs(speed) / DRIVES));
    for (const u of c.lamps) u.uLamp.value = COLD + (LIT - COLD) * up;
    if (going) {
      c.dust = y - topAt(x, z) < 1 && Math.abs(speed) > DUST.from ? Math.min(MOST_DUE, c.dust + (dt * Math.abs(speed)) / DRIVES) : 0;
      if (t > c.next) { c.next = t + ROLLS; c.rolls = true; }
    }
    if (!c.woke && up > 0 && !homeward) c.woke = c.wakes = true;
    return going;
  }
  /** The dust and the sound of one that fights, `f`, as far as it has gone since last asked: how fast it is by its ship. */
  function drives(c, f) {
    const { x, y, z, yaw } = f.pose, gone = f.ship.hidden || !Number.isFinite(c.x) ? 0 : Math.hypot(x - c.x, z - c.z), v = f.ship.flight.velocity;
    c.speed = v.x * Math.sin(yaw) + v.z * Math.cos(yaw);
    c.x = x; c.y = y; c.z = z; c.yaw = yaw;
    c.dust = gone > 0 && y - topAt(x, z) < 1 && Math.abs(c.speed) > DUST.from ? Math.min(MOST_DUE, (c.dust ?? 0) + gone / DRIVES) : 0;
    c.roads = (c.roads ?? 0) + gone;
    if (c.roads > ROLLS * DRIVES) { c.roads = 0; c.rolls = true; }
  }
  function send(way, home) {
    drive = way; homeward = home; t = 0;
    for (const run of way.runs) {
      const c = cars[run.i];
      if (!c || c.down || run.leaves === Infinity || (home && !c.run)) continue; // (who never came out has no way home)
      way.at(run.i, 0, _pose);
      Object.assign(c, { run, speed: 0, far: _pose.far, yaw: _pose.yaw, nods: 0, rocks: 0, dust: 0, next: run.leaves + ROLLS / 2, woke: false, wakes: false, rolls: false });
    }
    return way.over;
  }
  const busy = () => battle !== null || drive !== null || cars.some((c) => c?.down);
  /** Over: nobody is on the way, the lift is up and the gate half open. */
  function end() {
    battle = drive = posts = next = null; homeward = lifting = sliding = false; lift = 1; leaves = 0;
    for (const c of cars) if (c) c.run = null;
    place();
  }
  /** …and before its time: each stands parked where the state has it, unseen if the Garage is broken. Whether any was out, a wreck where it fell among them. */
  function halt() {
    if (!busy()) return false;
    for (const c of cars) if (c && battle) c.ship.visible = !ruined;
    for (const c of cars) if (c?.run || c?.down) {
      const { userData, position, rotation } = c.ship;
      position.copy(c.parked.at); rotation.copy(c.parked.turn);
      if (ruined) c.ship.visible = false;
      if (c.down) { c.down = false; continue; }
      userData.setAct(0); userData.setGlow(0);
      if (c.aside !== null) userData.setPivot(0, c.aside, RESTS, 0);
      userData.setEngines(IDLES);
      for (const u of c.lamps) u.uLamp.value = COLD;
    }
    end();
    return true;
  }

  /** The leaves and the lift where they are now, and whether they have moved. */
  function turn(l, g) {
    const up = l !== lift, wide = g !== leaves;
    if (up && !lifting) lifts = true;
    if (wide && !sliding) slides = pieces.some(gates);
    lifting = up; sliding = wide; lift = l; leaves = g;
    if (up || wide) place();
    return up || wide;
  }

  return {
    /** Whether any is out or on its way, or lies where it fell. */
    get busy() { return busy(); },
    /** Whether, with none out, its vehicles are drawn otherwise than the state last stood has them, hurt or parked elsewhere since, so that they want drawing anew. */
    get stale() { return stale && !drive && !battle; },
    /**
     * The base has been stood as `state` (render/base.js) has it: `parked` its vehicles as drawn anew, `{ ship, foot, aside }` by their place in the line (garaged.js), or null if they are as they were, and `moving`,
     * `[{ by, mesh }]` of MOVING. While that fight goes on who is on the way stays on it, and a wreck where it fell; if the Garage breaks, those who are out of
     * it stay out, those on the way home where they are, and the others are lost to sight in it.
     */
    stand(state, parked, moving) {
      const garage = state.lots[GARAGE.id], now = garage ? `${garage.level} ${state.vehicles?.map((v) => `${v.make} ${v.id}`)}` : '', before = cars, fight = Boolean(state.fight);
      pieces = moving; level = garage?.level ?? 1; ruined = Boolean(garage?.broken);
      if (now !== kind || fight !== fought) halt();
      kind = now; fought = fight;
      if (parked) cars = (vehicles = state.vehicles ?? []).map((v, i) => {
        if (!parked[i]) return null;
        const lamps = [], c = { run: null, ...before[i], ...parked[i], lamps, id: v.id, down: Boolean(before[i]?.down && v.broken) };
        c.ship.traverse(({ material }) => { if (material?.userData.u) lamps.push(material.userData.u); });
        c.parked = { at: c.ship.position.clone(), turn: c.ship.rotation.clone() };
        if (c.down) { c.ship.position.copy(before[i].ship.position); c.ship.rotation.copy(before[i].ship.rotation); } // it lies as the old one drawn did
        return c;
      });
      if (parked) stale = Boolean(next || homeward);
      place();
      for (let i = 0; i < cars.length; i++) if (cars[i]) {
        const c = cars[i], within = !c.down && !(c.run && (homeward ? t < c.run.arrives : t > c.run.leaves));
        c.ship.visible = !(ruined && within);
        if (ruined && within) c.run = null;
        if (c.run && !c.down) move(c, i, 0);
      }
    },
    halt,
    /** The alarm: all that stand ready go to their posts against the side `side` (baseplan.js LANDINGS), from where they are parked. Gives the s till the last is there, 0 if none goes. */
    out(side) {
      if (!kind || ruined) return 0;
      halt();
      return send(posts = rollOut(level, vehicles, side), false);
    },
    /** Home again once all have come to their posts, the vehicles `now` as the fight has left them (a state's `vehicles`): a wreck stays where it is. Gives the s till the last has parked, 0 if they are not out or the Garage is broken. */
    home(now = vehicles) {
      if (!posts || homeward || next || ruined) return 0;
      vehicles = now;
      stale = true;
      now.forEach(({ hull = 1, broken }, i) => {
        const c = cars[i];
        if (!c) return;
        c.ship.userData.setHurt(hurtOf(broken ? 0 : hull), 9);
        if (broken && c.run) { c.ship.userData.setEngines(0); wreck(c.ship, i); c.down = true; }
      });
      next = rollHome(level, now, posts);
      return Math.max(0, drive.over - t) + next.over;
    },
    /** Each frame of an attack with the Garage's part in it, `garage` (sim/garagefight.js): those that fight are hidden here, and lie where they fell as wrecks. Whether anything that throws a shadow has moved. */
    fight(garage) {
      if (battle !== garage) { halt(); battle = garage; }
      let moved = turn(garage.lift, garage.gate);
      for (const f of garage.cars) {
        const down = f.at === 'down';
        if (!cars[f.i] && down) { // a wreck that has no stand in the Garage (it lay there before you crossed)
          const { x, y, z, yaw, pitch, roll } = f.pose, made = parkedVehicle({ i: f.i, id: f.id, make: f.make, hurt: 1, at: [x, y, z], yaw, pitch, roll });
          group.add(made.ship);
          cars[f.i] = { ...made, id: f.id, run: null, lamps: [], down: true, lies: null, parked: { at: made.ship.position.clone(), turn: made.ship.rotation.clone() } };
          stale = true;
        }
        const c = cars[f.i], { ship } = c ?? {};
        if (!c) continue;
        if (ship.visible !== down) { ship.visible = down; moved = true; }
        if (!down) { drives(c, f); continue; }
        if (!c.down) { ship.userData.setHurt(hurtOf(0), 9); wreck(ship, f.i); c.down = stale = true; c.lies = null; }
        const { x, y, z, yaw, pitch, roll } = f.pose;
        if (c.lies === x + z + yaw) continue;
        c.lies = x + z + yaw; // (it may be pushed aside)
        ship.position.set(x, y + c.foot - DOWN, z);
        ship.rotation.set(pitch, yaw + Math.PI, -roll + (f.i % 2 ? 0.07 : -0.07), 'YXZ');
        moved = true;
      }
      return moved;
    },
    /** Each frame drawn, at `time`: whether anything that throws a shadow has moved. */
    step(time) {
      const dt = Math.max(0, time - (was ?? time));
      was = time;
      if (!drive || dt === 0 || (ruined && homeward)) return false;
      let moved = false;
      t += dt;
      if (next && t >= drive.over) { const over = t - drive.over; send(next, true); next = null; t = Math.min(over, dt); }
      for (let i = 0; i < cars.length; i++) if (cars[i]?.run && !cars[i].down && move(cars[i], i, dt)) moved = true;
      if (turn(drive.lift(t), drive.gate(t))) moved = true;
      if (homeward && t > drive.over + DRIVE.gate + 1) end();
      return moved;
    },
    /** The dust they have raised since last asked, by `puff` (effects.js dustUp), in the light `tone`. */
    raise(puff, tone) {
      if (!busy()) return;
      _tint.copy(EARTH).multiply(tone);
      for (const c of cars) if (c && !c.down && (battle || c.run)) for (; c.dust > DUST.every; c.dust -= DUST.every) {
        const [half, , back] = bodyOf(c.id), s = Math.sin(c.yaw), k = Math.cos(c.yaw), on = Math.sign(c.speed), b = (Math.random() < 0.5 ? -1 : 1) * half * (0.4 + 0.5 * Math.random()), d = -on * back * (0.55 + 0.35 * Math.random());
        const { x, y, z } = battle ? c : _at.copy(c.ship.position).setY(c.ship.position.y - c.foot);
        _tail.set(x + s * d + k * b, y + 0.6, z + k * d - s * b);
        puff(_tail, -s * on, -k * on, Math.abs(c.speed) * 0.22, DUST.size * SMALLER * (0.6 + Math.abs(c.speed) / 40), _tint);
      }
    },
    /** What was heard of them since last asked: `{ wakes(at, id), rolls(at, id), lift(at), gate(at) }`, `at` a point [x, y, z]. */
    hear(heard) {
      for (const c of cars) if (c && (battle || c.run)) {
        if (c.wakes) heard.wakes(c.ship.position, c.id);
        if (c.rolls) heard.rolls(battle ? _at.set(c.x, c.y, c.z) : c.ship.position, c.id);
        c.wakes = c.rolls = false;
      }
      if (lifts) { const { x, z } = liftAt(level), [a, b] = garageAt([x, z]); heard.lift(_at.set(a, LEVEL + 4, b)); }
      if (slides) heard.gate(_at.set(...GATE));
      lifts = slides = false;
    },
  };
}
