// The bay in the Organ's keel and the guards that ride out of it (docs/superpowers/specs/2026-12-25-organ-design.md, "The
// guards"): when it opens, the waves, how each guard goes down its rail and leaves, and how the fort's own sound sets them off.
// How a guard flies, fires and chooses is ai.js's (its roles `fork` and `anvil`), as any enemy's is. The world calls `stepBay`
// each step, after the ships have flown.
import { Quaternion, Vector3 } from 'three';
import { BAY, UNIT, rack } from '../gen/warships/organlayout.js';
import { createMount, stageOf } from './boss.js';
import { passes } from './organfront.js';

/** The bay opens at this stage or so long after the fort arrived, whichever is first, and its doors take `opens` seconds. */
export const KEEL = Object.freeze({ stage: 3, after: 100, opens: 2.5 });
/** What hangs in each column of its racks, and how many rows of them; the next row rides out when `few` or fewer still fly, `apart` seconds after the last at the least. */
export const WAVES = Object.freeze({ kinds: Object.freeze(['fork', 'anvil', 'fork', 'anvil', 'fork']), rows: 5, few: 1, apart: 8 });
/** A guard's way out: `ride` seconds down its rail, `down` in all (the fort's units), let go at `drop` units a second; then it keeps straight on for `away` seconds, a Fork out to its side as well, `wide` to 1 ahead. */
export const RIDE = Object.freeze({ secs: 1.8, down: 9, drop: 22, away: Object.freeze({ fork: 1.2, anvil: 2 }), wide: Object.freeze({ fork: 0.9, anvil: 0.15 }) });
/** Sound that passes over a guard sets it off for so many seconds, firing so many times as fast. */
export const RINGS = Object.freeze({ secs: 4, faster: 2 });
/** With you farther than this from the fort every guard goes for you. */
export const FAR = 900;

/** The bay as the fort arrives: how far `open` its doors are, 0 to 1, whether it has been `told` to; the `rows` still racked, and the seconds since the last left; and the guards that live. */
export const createBay = () => ({ told: false, open: 0, rows: WAVES.rows, since: Infinity, guards: [] });
/** What a guard has beside what its flight needs: its `fort`; `ride`, seconds down its rail, Infinity once it is off it; `away`, seconds it still flies `way`; `rings`, seconds it still rings, and `rang`, the sound that last set it off; `glint`, an Anvil's warning, counted down, null with none.
 * One of a gas giant's works (worksguard.js) has the works it `holds` in place of a fort, and a Fork of theirs the seconds left of its `rounds` and the `next` works on them. */
export const createGuard = () => ({ fort: null, ride: Infinity, away: 0, way: new Vector3(), rings: 0, rang: -1, glint: null, holds: null, rounds: 0, next: 0 });
/** Seconds since the front row left that the rows behind take to move up: the racks' own drawing reads it too. */
export const MOVES_UP = 1.5;

const _was = new Vector3(), _way = new Vector3(), _turn = new Quaternion();
const _at = [0, 0, 0];
const ease = (x) => x * x * (3 - 2 * x);

/** The front row of `ship`'s racks lets go: a guard on each rail. */
function launch(ship, io) {
  const { bay } = ship.ai;
  for (let c = 0; c < WAVES.kinds.length; c++) {
    const at = rack(c, 0), pos = at.map((v) => v * UNIT), g = io.guard(WAVES.kinds[c], ship, pos);
    g.mount = createMount(ship, { kind: 'rail', pos });
    Object.assign(g.mount, { vel: new Vector3(), clear: BAY.sill * UNIT }); // nothing reaches it till it is under the doors (boss.js isShut)
    Object.assign(g.ai, { fort: ship, ride: 0 });
    g.ai.way.set((Math.sign(at[0]) || (bay.rows % 2 ? 0.7 : -0.7)) * RIDE.wide[g.role], -0.45, -1).normalize(); // the middle one round the fang before the bay, now this side of it and now that
    bay.guards.push(g);
  }
  bay.rows--;
  bay.since = 0;
  io.emit('wave', ship.flight.position.clone(), io.you, {});
}

/** Guard `g` a step down its rail, `down` long, off `ship`, and let go at the foot of it: a ship of its own from then on. */
export function ride(g, ship, dt, down = RIDE.down * UNIT) {
  const { ai, mount, flight } = g, from = ai.ride;
  ai.ride = Math.min(RIDE.secs, from + dt);
  const was = ease(from / RIDE.secs), now = ease(ai.ride / RIDE.secs);
  mount.offset.y -= down * (now - was);
  mount.vel.set(0, (-down * (now - was)) / dt, 0).applyQuaternion(ship.flight.quaternion).add(ship.flight.velocity);
  if (ai.ride < RIDE.secs) return;
  g.mount = null;
  ai.ride = Infinity;
  ai.away = RIDE.away[g.role];
  ai.way.applyQuaternion(ship.flight.quaternion);
  flight.velocity.set(0, -RIDE.drop, 0).applyQuaternion(ship.flight.quaternion).add(ship.flight.velocity);
}

/** Front `f`, come from `flown`, sets off each guard it has just passed over: a chord does it once. */
export function ringOut(ship, f, flown, dt, io) {
  const { guards } = ship.ai.bay;
  for (let i = 0; i < guards.length; i++) {
    const g = guards[i], { ai, flight } = g;
    if (!g.alive || g.mount || ai.rang === f.serial || !passes(f, flown, _was.copy(flight.position).addScaledVector(flight.velocity, -dt), flight.position, io.radius(g))) continue;
    ai.rang = f.serial;
    ai.rings = RINGS.secs;
    io.emit('ring', flight.position.clone(), io.you, { id: g.id });
  }
}

/** The bay and its guards a step on. `io` as organfight.js stepSound's, and `guard(role, fort, pos)`: a new one, `pos` in the fort's frame; `you`. */
export function stepBay(ship, dt, io) {
  const { ai } = ship, { bay } = ai, { guards } = bay;
  let kept = 0;
  for (let i = 0; i < guards.length; i++) if (guards[i].alive) guards[kept++] = guards[i];
  guards.length = kept;
  for (let i = 0; i < kept; i++) {
    const g = guards[i];
    if (g.mount) ride(g, ship, dt);
    if (g.ai.rings > 0) {
      g.ai.rings -= dt;
      g.fireCooldown -= (RINGS.faster - 1) * dt;
    }
  }
  if (!bay.told) {
    if (stageOf(ship) < KEEL.stage && ai.age < KEEL.after) return;
    bay.told = true;
    _at[1] = BAY.sill * UNIT;
    io.emit('keel', _way.fromArray(_at).applyQuaternion(_turn.copy(ship.flight.quaternion)).add(ship.flight.position).clone(), io.you, {});
  }
  if (bay.open < 1) {
    bay.open = Math.min(1, bay.open + dt / KEEL.opens);
    if (bay.open < 1) return;
    ship.hull.solids.pop(); // its shut doors, the last of them (gen/warships/organ.js SOLIDS)
    ship.hull.clusters = null;
  }
  bay.since += dt;
  if (bay.rows > 0 && guards.length <= WAVES.few && bay.since >= WAVES.apart) launch(ship, io);
}
