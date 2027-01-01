// The two navies' destroyers as they fight (docs/superpowers/specs/2026-12-31-destroyers-design.md): what both share. Their figures, the boxes they are
// hit by, what can be shot off them, the Hegemony's plates, their small guns and whose turn it is to attack. Each one's own attacks are in a file of its
// own (destroyerhegemony.js). Places are in a ship's own frame, its nose to -z, as it is drawn (gen/shipkit/destroyers.js). Pure.
import { FLIGHT_DEFAULTS } from './flight.js';

const flight = (maxSpeed, yawRate) => Object.freeze({ ...FLIGHT_DEFAULTS, maxSpeed, minSpeed: 0, pitchRate: yawRate, yawRate, rollRate: 0.5, alignRate: 0.6 });
/** Each navy's: its hull and shield before the sector's scale, its flight, and the nearest and farthest it holds off its mark. */
export const DESTROYERS = Object.freeze({
  hegemony: Object.freeze({ hull: 480, shield: 60, flight: flight(36, 0.32), hold: Object.freeze([350, 600]) }),
  compact: Object.freeze({ hull: 420, shield: 160, flight: flight(40, 0.4), hold: Object.freeze([450, 750]) }),
});

/** The boxes the Hegemony's is hit by (centre, half sizes): its gun, its bow, its waist, its stern and its engines. */
export const BOXES = Object.freeze({
  hegemony: Object.freeze([[0, 7.5, -48, 11.7, 6.5, 9.5], [0, 2, -33.5, 15, 13, 5], [0, 2, 2, 19, 13.2, 30.5], [0, 3.8, 41.3, 20.7, 15, 8.8], [0, -1.9, 53, 20.7, 9.1, 2.9]].map(Object.freeze)),
});

const ENGINE = { does: 'engine', share: 0.2, r: 6 };
/** What can be shot off one (pieces.js), by the name it is drawn under: each its `share` of the hull. */
export const PARTS = Object.freeze({
  hegemony: [{ name: 'gun', does: 'gun', share: 0.25, r: 8, at: [0, 7.5, -48] }, { name: 'engine-r', at: [12.5, 0.15, 50], ...ENGINE }, { name: 'engine-l', at: [-12.5, 0.15, 50], ...ENGINE }],
});

/** `flight` with `lost` of the two engines gone: one, half its turn; both, no turn and 0.35 of its speed. */
export function limping(flight, lost) {
  const turn = [1, 0.5, 0][lost], pace = lost > 1 ? 0.35 : 1;
  return { ...flight, maxSpeed: flight.maxSpeed * pace, accel: flight.accel * pace, yawRate: flight.yawRate * turn, pitchRate: flight.pitchRate * turn };
}

// ---------- the plates ----------
/** A plate's hull before the sector's scale; a blow of `heavy` or more blows it off and `through` of it reaches the hull; its `bare` place takes more. `at`: their middles along the flank, each `half` as long to either side, from `out` of the keel on. */
export const PLATES = Object.freeze({ hull: 40, heavy: 12, through: 0.3, bare: 1.25, at: Object.freeze([7.5, 15.25, 23]), half: 3.9, out: 12 });
/** One ship's plates, whole: three to starboard, three to port, named as they are drawn. */
export const createPlates = (scale) => ['r', 'l'].flatMap((s) => PLATES.at.map((z, i) => ({ name: `plate-${s}${i + 1}`, side: s, z, left: PLATES.hull * scale, off: false })));
/** The plate, standing or gone, over the place `at` of a flank, or null. */
export const plateAt = (plates, at) => (Math.abs(at.x) < PLATES.out ? null : plates.find((p) => (p.side === 'r') === at.x > 0 && Math.abs(at.z - p.z) <= PLATES.half) ?? null);
/** What the hull takes of a `blow` that got past the shield at `plate` (null: none there), which is worn or blown off by it. */
export function throughPlate(plate, blow) {
  if (!plate) return blow;
  if (plate.off) return blow * PLATES.bare;
  if (blow >= PLATES.heavy) {
    plate.off = true;
    plate.left = 0;
    return blow * PLATES.through;
  }
  const over = Math.max(0, blow - plate.left);
  plate.left = Math.max(0, plate.left - blow);
  plate.off = plate.left === 0;
  return over;
}
/** Whether `side` ('r' or 'l') has lost two plates or more: its weak side. */
export const isBare = (plates, side) => plates.filter((p) => p.side === side && p.off).length > 1;

// ---------- the small guns ----------
/** Its four small guns: a bolt's harm before the sector's scale, its speed and spread (radians), seconds between two of one gun, and how far off they fire. */
export const SMALL = Object.freeze({ damage: 2, speed: 240, spread: (1.5 * Math.PI) / 180, every: 1.5, range: 500 });
/** The ports they fire out of: either flank, above and below. Set so that one at least bears on any place. */
export const PORTS = Object.freeze({ hegemony: Object.freeze([[20, 2, -18], [-20, 2, -18], [0, 19.5, 50], [0, -11.5, -38.2]].map(Object.freeze)) });
/** Whether the way from port `from` to the place `to` is clear of the ship's own `boxes`. */
export function bears(boxes, from, to) {
  const way = [to.x - from[0], to.y - from[1], to.z - from[2]];
  return !boxes.some((b) => {
    let near = 0, far = 1;
    for (let i = 0; i < 3; i++) {
      const gap = from[i] - b[i], half = b[i + 3];
      if (way[i] === 0) { if (Math.abs(gap) >= half) return false; continue; }
      const p = (-half - gap) / way[i], q = (half - gap) / way[i];
      near = Math.max(near, Math.min(p, q));
      far = Math.min(far, Math.max(p, q));
    }
    return near < far;
  });
}

// ---------- whose turn ----------
/** Seconds from the end of one's attack to its next warning, in sector `s`; and from the end of one's harm to the next destroyer's warning. */
export const restOf = (s) => (s < 7 ? 7 : s < 10 ? 6 : 5);
export const TURN_GAP = 2.5;
/** The turns of one side's destroyers: one attacks at a time. `take` from `time` on, true if it is `id`'s now; `end` as its harm is over, or as it is gone. */
export function createTurns() {
  let holder = null, from = -Infinity;
  return {
    take(id, time) {
      if (holder === id) return true;
      if (holder !== null || time < from) return false;
      holder = id;
      return true;
    },
    end(id, time) {
      if (holder !== id) return;
      holder = null;
      from = time + TURN_GAP;
    },
  };
}
