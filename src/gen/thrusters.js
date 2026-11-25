// A ship's manoeuvring thrusters (see docs/superpowers/specs/2026-11-27-thrusters-design.md): where its small jets sit
// on the hull and which way each exhausts, planned from the scaled plan's own parts with no random draws, so the sim's
// streams and every look stay as they were and a plan always gets the same jets.
// Axes: forward = -Z, up = +Y, right = +X.
import { Euler, Quaternion, Vector3 } from 'three';

/** A ship this big or bigger (the bosses) gets fewer, larger jets: no wingtip set. */
export const BIG_RADIUS = 20;
const STATION = 0.22;   // the fore and aft jets sit this share of the hull's length in from the nose and the tail
const SHIP_SIZE = 0.09; // a jet's nozzle width, as a share of the ship's radius…
const BIG_SIZE = 0.05;  // …and on a big ship

const _e = new Euler();
const _q = new Quaternion();
const _c = new Vector3();

/**
 * A part's box in ship space, its rotation taken in: `{ x, y0, y1, z0, z1, plate }`, `x` its reach either side of
 * the centre line (a mirrored part's pair, or a lopsided one, both count as reaching both ways), `y` its centre.
 */
function boxOf(p) {
  const h = p.size.map((v) => v / 2);
  _q.setFromEuler(_e.set(...p.rot));
  let x = 0, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    _c.set(sx * h[0], sy * h[1], sz * h[2]).applyQuaternion(_q);
    x = Math.max(x, Math.abs(p.pos[0] + _c.x));
    y0 = Math.min(y0, p.pos[1] + _c.y); y1 = Math.max(y1, p.pos[1] + _c.y);
    z0 = Math.min(z0, p.pos[2] + _c.z); z1 = Math.max(z1, p.pos[2] + _c.z);
  }
  return { x, y: p.pos[1], y0, y1, z0, z1, plate: p.shape === 'plate' };
}

/**
 * The hull's cross-section at ship z: how far it reaches to the side, its top and bottom, over the bodies (not the
 * outline plates: wings and fins) that span z; over every part that does if no body does.
 */
function sectionAt(boxes, z) {
  const spans = (b) => b.z0 <= z && b.z1 >= z;
  let over = boxes.filter((b) => !b.plate && spans(b));
  if (over.length === 0) over = boxes.filter(spans);
  return {
    x: Math.max(...over.map((b) => b.x)),
    top: Math.max(...over.map((b) => b.y1)),
    bottom: Math.min(...over.map((b) => b.y0)),
  };
}

const jet = (at, dir, size) => ({ at, dir, size });

/**
 * The jets of a ship of `radius` built from `parts` (already scaled to it), each `{ at, dir, size }`: where it sits,
 * which way it exhausts (a unit vector) and its nozzle's width. At the fore and aft stations, a jet on each side face,
 * the top and the bottom (yaw, pitch and the sideways push); on the fore station's side faces, a retro exhausting
 * forward (braking); and on a ship under BIG_RADIUS, an up and a down jet on each wingtip (roll).
 */
export function planThrusters(parts, radius) {
  const boxes = parts.map(boxOf);
  const nose = Math.min(...boxes.map((b) => b.z0)), tail = Math.max(...boxes.map((b) => b.z1)), length = tail - nose;
  const big = radius >= BIG_RADIUS, size = radius * (big ? BIG_SIZE : SHIP_SIZE);
  const out = [];
  const station = (z, retros) => {
    const s = sectionAt(boxes, z), mid = (s.top + s.bottom) / 2;
    out.push(jet([s.x, mid, z], [1, 0, 0], size), jet([-s.x, mid, z], [-1, 0, 0], size));
    out.push(jet([0, s.top, z], [0, 1, 0], size), jet([0, s.bottom, z], [0, -1, 0], size));
    if (retros) out.push(jet([s.x, mid, z], [0, 0, -1], size), jet([-s.x, mid, z], [0, 0, -1], size));
  };
  station(nose + STATION * length, true);
  station(tail - STATION * length, false);
  if (!big) {
    const tip = boxes.reduce((a, b) => (b.x > a.x ? b : a)), z = (tip.z0 + tip.z1) / 2;
    for (const x of [tip.x, -tip.x]) out.push(jet([x, tip.y, z], [0, 1, 0], size), jet([x, tip.y, z], [0, -1, 0], size));
  }
  return out;
}
