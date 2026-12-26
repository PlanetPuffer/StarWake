// How the Organ's fittings stand and its side jets fire (docs/superpowers/specs/2026-12-25-organ-design.md), for
// warshipview.js and actors.js. Look only: nothing here pushes it or hurts anyone.
import { Quaternion, Vector3 } from 'three';
import { SAT_ENDS } from '../gen/warships/organ.js';
import { HORNS, JETS, UNIT } from '../gen/warships/organlayout.js';
import { ORGAN_RACKS, ROWS } from '../gen/warships/organracks.js';
import { ORGAN_SATS, SEATS } from '../gen/warships/organsats.js';
import { MOVES_UP, RIDE } from '../sim/organwave.js';
import { charges, swelling } from './organsound.js';
import { calm } from './playership.js';
import { createWarship } from './warship.js';

const REST = 0.4; // the lamps of its horns and its satellites glow so much at rest

const levels = new Float32Array(HORNS.length + SEATS.length); // how full each mouth is, its horns' and then its satellites'
/** The Organ's `fittings` (warship.js, by name) this frame: the lamps of its horns come up and the drivers in them pump as they shudder; the doors of its bay swing. */
export function poseOrgan(fittings, _, host, time) {
  charges(host, time, levels);
  fittings.bay.open = ease(host.ai.bay.open);
  fittings.horns.heat = REST + (1 - REST) * levels[0];
  fittings.horns.open = levels[0] * Math.abs(Math.sin(time * 19));
}

const DOORS = Object.freeze({ from: 0.42, shut: 0.9 }), PANELS = 0.9; // a berth's doors start to shut as its satellite is this far out (its `ai.out`), and are shut in so many seconds; its panels take this long to swing out
const DARK = 0.12;      // a loose satellite's lamps glow so much till it is about to sing, so that the one that is stands out
const TREMBLES = 0.09;  // a satellite about to sing shakes this far either way (the fort's units)
const FLIES = 1, HOLDS = 0.25; // how long its engines burn on its way, and at its station
const _turn = new Quaternion(), _back = new Quaternion(), _at = new Vector3(), _axis = new Vector3();
/** `q` as a turn vector, into `out`: about each axis, radians. */
function turnVector(q, out) {
  const s = Math.hypot(q.x, q.y, q.z), by = s < 1e-9 ? 0 : (2 * Math.atan2(s, q.w)) / s;
  out[0] = q.x * by; out[1] = q.y * by; out[2] = q.z * by;
}

/** What hangs in its bay, on its drawn hull `fort` and in its `paints`: seen once the doors part. `update(bay)` (sim/organwave.js) each frame. */
function createRacks(fort, paints) {
  const ship = createWarship(ORGAN_RACKS, { paints }), rows = ROWS.map((name) => ship.fittings[name]), { ladders } = ship.fittings;
  ship.object.scale.setScalar(1);
  ship.object.visible = false;
  fort.object.add(ship.object);
  return {
    ship,
    update(bay) {
      ship.object.visible = bay.open > 0;
      if (!ship.object.visible) return;
      const left = rows.length - bay.rows, up = ease(bay.since / MOVES_UP);
      for (let r = 0; r < rows.length; r++) {
        rows[r].gone = r < left;
        rows[r].open = r > 0 && left > 0 ? (left - 1 + up) / r : 0; // the row before it gone, each moves up a place
        rows[r].heat = REST;
      }
      const down = bay.rows > 0 ? ease(bay.open * 3 - 2) : 1 - ease((bay.since - RIDE.secs) / MOVES_UP); // they run down as the doors are nearly back, and up again after the last row
      ladders.open = down;
      ship.pose();
    },
  };
}

/** What of an Organ is drawn beside its hull, on that hull `fort` and in its `paints`, as warshipview.js keeps what a warship has `more` of: its six satellites, and the guards in its bay. Its berths' doors, which are the fort's own, are worked here too. */
export function createOrganMore(_, fort, paints) {
  const ship = createWarship(ORGAN_SATS, { paints }), stands = SEATS.map(() => ({ turn: [0, 0, 0], slide: [0, 0, 0] })), names = SEATS.map((_, i) => `sat-${i + 1}`);
  names.forEach((name, i) => { ship.fittings[name].stands = stands[i]; });
  for (const m of ship.object.children) m.frustumCulled = false; // they may be far out of where they were drawn
  ship.object.scale.setScalar(1); // the fort's own is on it
  fort.object.add(ship.object);
  const racks = createRacks(fort, paints);
  let last = null;
  return {
    falls: true, // it goes down with the fort (organDies)
    ship, racks,
    /** A frame on, the fort's `view` standing where it is drawn: `time` the sim's; `poseOf(part)` where a part is drawn. */
    update(view, time, you, poseOf) {
      const { host, mesh, rows } = view, dt = last === null ? 0 : Math.max(0, time - last), rock = fort.object, still = calm();
      last = time;
      let flying = false, i = 0;
      for (const { part, fitting, state } of rows) {
        if (fitting.kind !== 'organsat') continue;
        const mine = ship.fittings[names[i]], { slide, turn } = stands[i], { out } = part.ai, level = levels[HORNS.length + i];
        mine.gone = !part.alive;
        if (out > DOORS.from || (out > 0 && mine.gone)) state.open = Math.min(1, state.open + dt / DOORS.shut);
        if (!mine.gone) {
          const pose = poseOf(part);
          _back.copy(mesh.quaternion).invert();
          _turn.copy(_back).multiply(pose.quaternion);
          _at.copy(pose.position).sub(mesh.position).applyQuaternion(_back);
          if (out > 0) { // loose, the fort's own shudder does not carry it
            _back.copy(rock.quaternion).invert();
            _at.sub(rock.position).applyQuaternion(_back);
            _turn.premultiply(_back);
            mine.open = Math.min(1, mine.open + dt / PANELS);
          }
          _at.divideScalar(UNIT);
          const shake = still || out === 0 ? 0 : TREMBLES * level;
          _axis.fromArray(SEATS[i]);
          _at.sub(_axis).applyQuaternion(_back.copy(_turn).invert());
          slide[0] = _at.x + shake * Math.sin(time * 79 + i); slide[1] = _at.y + shake * Math.cos(time * 91 + i); slide[2] = _at.z + shake * Math.sin(time * 61);
          turnVector(_turn, turn);
          mine.heat = out > 0 ? DARK + (1 - DARK) * level : REST + (1 - REST) * level;
          mine.yaw = state.yaw; mine.pitch = state.pitch; mine.kick = state.kick;
          flying ||= out > 0 && out < 1;
        }
        i++;
      }
      ship.flame.visible = host.ai.left;
      ship.flame.userData.set(flying ? FLIES : HOLDS);
      ship.pose();
      ship.update(dt);
      racks.update(host.ai.bay);
    },
    dispose() {
      ship.dispose();
      racks.ship.dispose();
    },
  };
}

const SHAKES = 1.3, GIVES = Object.freeze({ back: 9, pitch: 0.014, roll: 0.008 }); // units, and radians, at the most
const out = (x) => 1 - (1 - Math.min(1, x)) ** 3, ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** How far a blast `since` seconds ago has shoved it, 0 to 1: given at once, then caught by its jets and brought back. */
export const shoved = (since) => (since < 0 || since > 1.85 ? 0 : since < 0.45 ? out(since / 0.45) : 1 - ease((since - 0.45) / 1.4));
/** Its hull `object` as it stands off its place: it shudders as its horns fill, and gives as they sound; `calm`: neither. */
export function rockOrgan(object, { ai }, time, calm) {
  const shake = calm ? 0 : SHAKES * (ai.song ? swelling(ai, time) : 0), give = calm || !ai.loud ? 0 : shoved(time - ai.sounded);
  object.position.set(shake * Math.sin(time * 71), shake * Math.cos(time * 87), shake * Math.sin(time * 53) + GIVES.back * give);
  object.rotation.set(GIVES.pitch * give, 0, GIVES.roll * give);
}

/** Its end, `t` seconds in (breakup.js): its horns go dark, and its `sats` burst one after another, those in their berths leaving them burning; what still hangs in its bay is gone in the blasts there. */
export function organDies(ship, t, sats) {
  ship.fittings.horns.heat = REST * Math.max(0, 1 - t);
  sats.ship.flame.visible = false;
  SAT_ENDS.forEach((at, i) => {
    if (t < at || sats.ship.fittings[`sat-${i + 1}`].gone) return;
    sats.ship.fittings[`sat-${i + 1}`].gone = true;
    if (!sats.ship.fittings[`sat-${i + 1}`].open) ship.hurt(`sat-${i + 1}`);
  });
  sats.ship.pose();
  if (t >= SAT_ENDS.at(-1)) sats.racks.ship.object.visible = false;
  ship.pose();
}

/** How hard a burst lit `since` seconds ago still fires: at once, held a moment, gone inside a second. */
export const burst = (since) => (since < 0 ? 0 : since < 0.22 ? 1 : Math.max(0, 1 - (since - 0.22) / 0.55));

const TURNS = 0.03; // it is turning from this fast (radians a second)…
const PUSH = 1.7, CATCH = 0.95, CAUGHT = 0.6; // …a burst this often drives it round, and this long after each a softer one from its other side catches it
const TRIM = 3.4, TRIMMED = 0.45; // at rest a soft burst this often, from one side and then the other
const ANSWERS = 0.32; // seconds after a blast that its jets fire against the shove
/** Which way each bank turns it about its upright axis (+ to its left), as a share of the bank that turns it hardest. */
const TWIST = JETS.map(({ p, n }) => p[0] * n[2] - p[2] * n[0]).map((t, _, all) => t / Math.max(...all.map(Math.abs)));

/** How hard each of its nozzles fires at `time` as it turns at `spin` (radians a second about its upright axis, + to its left), 0 to 1, bank by bank as its plan has them, into `out`; all of them `since` a blast has shoved it back. */
export function bankLevels(spin, time, out, since = Infinity) {
  const turning = Math.abs(spin) > TURNS, side = turning ? Math.sign(spin) : Math.floor(time / TRIM) % 2 ? 1 : -1;
  const drive = turning ? burst(time % PUSH) : TRIMMED * burst(time % TRIM), held = turning ? CAUGHT * burst((time % PUSH) - CATCH) : 0, kicked = burst(since - ANSWERS);
  for (let i = 0, n = 0; i < JETS.length; i++) {
    const twist = TWIST[i] * side, level = Math.max(kicked, Math.min(1, 1.6 * Math.abs(twist)) * (twist > 0 ? drive : held));
    for (let k = 0; k < JETS[i].count; k++) out[n++] = level;
  }
  return out;
}
