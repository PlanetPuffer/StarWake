// What the Crescent bears with nothing to haul (see crescent.js): its gate opens and three skimmers
// come out of its stern, one behind another (from sector 5 the last is a gunner or a striker). A wreck always comes first: a pack starts only once none has been on its
// lines, in its passage or near enough to throw to for a while. They pay little and then nothing, and they go with the
// ship. Its gate shot off, it bears no more. Pure of drawing.
import { Quaternion, Vector3 } from 'three';
import { CLEAR_Z, UNIT } from '../gen/warships/crescent.js';
import { hullPoint } from './boss.js';

/**
 * A pack of `pack` once there has been nothing to haul for `waits` s, `from` s after it has come at the soonest and `every` s after the last pack was
 * out, while no more than `alive` would live. Its plates part and its gate opens over `tell` s, and they go `apart` s one
 * after another, each `out` s in the gate. The first `paid` packs pay a woken wreck's share, the rest nothing. Once the ship is broken the last of them is gone in `with` s.
 */
export const PACK = Object.freeze({ pack: 3, waits: 5, from: 6, every: 28, alive: 3, tell: 1.6, apart: 0.55, out: 0.9, paid: 2, with: 2 });
/** How long a pack takes, from the first plate to the gate shut on the last, seconds. */
export const PACK_TIME = PACK.tell + PACK.apart * (PACK.pack - 1) + PACK.out + 0.8;
const ROLE = 'skimmer'; // the Bloom's own small fighter, there in all its space: a leech circles a pilot who does not boost for minutes, and a fight so long is no fight
const LAST = ['gunner', 'striker']; // …but the last of a pack is one of these in turn, from the sector they come in, unless one of it flies already (bloomflyers.js)
const AWAY = 30;    // loosed at this speed out of the stern
const FROM_Z = 7.6; // born here along the ship (the drawing's units), its nose in the gate

const ASTERN = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion();
const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What a Crescent keeps of it: seconds into a pack (-1 none), and with nothing to haul; seconds to its next; the packs it has borne, what this one is of, and those alive; `after`, seconds since the ship broke. */
export const createPack = () => ({ t: -1, idle: 0, next: PACK.from, packs: 0, of: 0, born: [], after: 0 });

/** How far open a pack `t` seconds in has its last bays and its gate: the plates part toward the stern, and then the gate. */
export function broodOpens(t) {
  if (t < 0) return null;
  const shut = 1 - ramp(t, PACK_TIME - 0.7, PACK_TIME);
  return { 'passage-2': ramp(t, 0, 0.5) * shut, 'passage-3': ramp(t, 0.3, 0.8) * shut, 'passage-4': ramp(t, 0.6, 1.1) * shut, gate: ramp(t, 0.8, PACK.tell) * shut };
}

/** `c`'s brood a step on. `world`: `{ emit, bear(role, pos, quaternion, velocity, wave, pays), mayBear(role), room(n), hauling(c), free(c) }`: `hauling` is whether it has a wreck or could, `free` whether it does nothing else with its gate or its horns. */
export function stepBrood(c, world, dt) {
  const s = c.pack, { emit } = world;
  for (let i = s.born.length - 1; i >= 0; i--) if (!s.born[i].ship.alive) s.born.splice(i, 1);
  for (const b of s.born) if (b.z !== null) goOut(c, b, dt);
  s.idle = world.hauling(c) ? 0 : s.idle + dt;
  if (s.t < 0) {
    s.next -= dt;
    if (s.next > 1e-9 || s.idle < PACK.waits - 1e-9 || !c.gate.alive || s.born.length + PACK.pack > PACK.alive || !world.free(c) || !world.room(PACK.pack)) return;
    Object.assign(s, { t: 0, of: 0 });
    emit({ type: 'broodStirs', id: c.id, first: s.packs === 0, pos: hullPoint(c, _a.set(0, 0, CLEAR_Z * UNIT), new Vector3()) });
    return;
  }
  s.t += dt;
  if (!c.gate.alive || s.t >= PACK_TIME - 1e-9) {
    Object.assign(s, { t: -1, next: PACK.every, packs: s.packs + 1 });
    return;
  }
  if (s.of >= PACK.pack || s.t < PACK.tell + PACK.apart * s.of - 1e-9) return;
  s.of++;
  const at = hullPoint(c, _a.set(0, 0, FROM_Z * UNIT), new Vector3());
  const last = LAST[s.packs % LAST.length], role = s.of === PACK.pack && world.mayBear(last) ? last : ROLE;
  const ship = world.bear(role, at, _q.copy(c.flight.quaternion).multiply(ASTERN).clone(), c.flight.velocity, c.wave, s.packs < PACK.paid);
  Object.assign(ship, { idle: true, onStrip: { host: c } }); // the ship flies it till it is clear, as it does a raider
  s.born.push({ ship, z: FROM_Z });
  emit({ type: 'broodOut', id: c.id, ship: ship.id, pos: at });
}

/** Creature `b` a step on out of the gate, and loose once it is clear. */
function goOut(c, b, dt) {
  const { ship } = b, pace = (CLEAR_Z - FROM_Z) / PACK.out;
  b.z += pace * dt;
  hullPoint(c, _a.set(0, 0, b.z * UNIT), ship.flight.position);
  ship.flight.velocity.copy(_b.set(0, 0, pace * UNIT).applyQuaternion(c.flight.quaternion)).add(c.flight.velocity);
  if (b.z < CLEAR_Z) return;
  b.z = null;
  Object.assign(ship, { idle: false, onStrip: undefined });
  ship.flight.velocity.addScaledVector(_b.normalize(), AWAY);
}

/** Whether a creature of its is in the gate now. */
export const inGate = (c) => c.pack.born.some((b) => b.z !== null);

/** The gate is shot off, by `by`: those in it go with it. */
export function broodGateDown(c, by, destroy) {
  for (const b of c.pack.born) if (b.z !== null && b.ship.alive) destroy(b.ship, by);
}

/** The ship is broken: its brood goes with it, one after another, unscored, all of it within PACK.with s. */
export function broodDies(c, destroy, dt) {
  const s = c.pack, left = s.born.filter((b) => b.ship.alive);
  s.after += dt;
  left.forEach((b, i) => { if (b.z !== null || s.after >= (PACK.with * (i + 1)) / left.length) destroy(b.ship, null); });
}
