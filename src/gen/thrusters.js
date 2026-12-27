// A ship's manoeuvring thrusters (see docs/superpowers/specs/2026-11-27-thrusters-design.md): where its small jets sit
// on the hull, which way each exhausts and what each is for, planned from the scaled plan's own parts with no random
// draws, so the sim's streams and every look stay as they were and a plan always gets the same jets.
// Axes: forward = -Z, up = +Y, right = +X.
import { Euler, Quaternion, Vector3 } from 'three';

/** A ship this big or bigger (the bosses) gets fewer, larger jets: none on the top or bottom of its tail. */
export const BIG_RADIUS = 20;
/**
 * The kinds of part that stand out of a hull or are painted on it rather than make it: no turning or braking jet sits
 * on one.
 */
export const APPENDAGES = new Set(['fin', 'wing', 'canard', 'gun', 'barrel', 'antenna', 'mast', 'spike', 'prong', 'muzzle', 'lamp', 'strut', 'greeble', 'panel', 'patch', 'stripe', 'eye', 'emitter', 'plough']);
const SURFACES = new Set(['fin', 'wing', 'canard']); // the appendages a wingtip jet may sit on
/** What a jet turns the ship about, as the index of the ship's own axis: none (a retro), pitch (X), yaw (Y), roll (Z). */
export const AXIS = Object.freeze({ none: -1, pitch: 0, yaw: 1, roll: 2 });
const STATION = 0.22;   // the fore and aft jets sit this share of the hull's length in from the nose and the tail
const SHIP_SIZE = 0.09; // a jet's nozzle width, as a share of the ship's radius…
const BIG_SIZE = 0.05;  // …and on a big ship

const _e = new Euler();
const _q = new Quaternion();
const _c = new Vector3();

/**
 * Part `p`'s box in ship space, its rotation taken in: its x, y and z ranges (a mirrored part's as listed, at +x), its
 * reach either side of the centre line, and on an upright part `tip`, the point of it that reaches out furthest: its
 * outline's furthest point on a plate, its side face's middle on anything else (a turned part's box corner can lie
 * off the part, so it has none).
 */
function boxOf(p) {
  const h = p.size.map((v) => v / 2), turned = p.rot.some((v) => v !== 0);
  _q.setFromEuler(_e.set(...p.rot));
  const b = { kind: p.kind, body: !APPENDAGES.has(p.kind), y: p.pos[1], x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity, reach: 0, tip: null };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    _c.set(sx * h[0], sy * h[1], sz * h[2]).applyQuaternion(_q);
    const x = p.pos[0] + _c.x, y = p.pos[1] + _c.y, z = p.pos[2] + _c.z;
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
    b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z);
    b.reach = Math.max(b.reach, Math.abs(x));
  }
  if (p.outline && !turned) {
    const [ox, oz] = p.outline.reduce((a, o) => (Math.abs(p.pos[0] + o[0]) > Math.abs(p.pos[0] + a[0]) ? o : a));
    b.tip = [Math.abs(p.pos[0] + ox), p.pos[1], p.pos[2] + oz];
  } else if (!turned) b.tip = [b.reach, p.pos[1], p.pos[2]];
  return b;
}

const most = (list, score) => list.reduce((a, b) => (score(b) > score(a) ? b : a));


/** A jet at `at` exhausting along `dir`, turning the ship about `axis` (see AXIS), and pushing it if `push`. */
const jet = (at, dir, size, axis, push) => ({ at, dir, size, axis, push });

/**
 * The jets of a ship of `radius` built from `parts` (already scaled to it), each `{ at, dir, size, axis, push }`: where
 * it sits, which way it exhausts (a unit vector), its nozzle's width, the axis it turns the ship about, and whether it
 * pushes the ship sideways or brakes it. The stations are set along the hull's bodies (not the guns or prongs that
 * stand out past its nose). At the fore and aft stations, a jet on each side face of the widest body
 * there (yaw, and the sideways push) and on the top and bottom of the body on the centre line (pitch, and the push up
 * or down; at the aft station only on a ship under BIG_RADIUS); on the fore station's side faces, a retro
 * exhausting forward (braking); and an up and a down jet on each wingtip (roll).
 */
export function planThrusters(parts, radius) {
  const boxes = parts.map(boxOf), bodies = boxes.filter((b) => b.body);
  const nose = Math.min(...bodies.map((b) => b.z0)), tail = Math.max(...bodies.map((b) => b.z1)), length = tail - nose;
  const big = radius >= BIG_RADIUS, size = radius * (big ? BIG_SIZE : SHIP_SIZE);
  const out = [];
  const station = (z, { pitch, retros }) => {
    const over = bodies.filter((b) => b.z0 <= z && b.z1 >= z), side = most(over, (b) => b.reach); // the hull's section at z
    out.push(jet([side.reach, side.y, z], [1, 0, 0], size, AXIS.yaw, true), jet([-side.reach, side.y, z], [-1, 0, 0], size, AXIS.yaw, true));
    if (retros) out.push(jet([side.reach, side.y, z], [0, 0, -1], size, AXIS.none, true), jet([-side.reach, side.y, z], [0, 0, -1], size, AXIS.none, true));
    if (!pitch) return;
    const centred = over.filter((b) => b.x0 <= 0 && b.x1 >= 0), keel = centred.length ? centred : over;
    const top = most(keel, (b) => b.y1), bottom = most(keel, (b) => -b.y0);
    const x = (b) => (centred.length ? 0 : (b.x0 + b.x1) / 2);
    out.push(jet([x(top), top.y1, z], [0, 1, 0], size, AXIS.pitch, true), jet([x(bottom), bottom.y0, z], [0, -1, 0], size, AXIS.pitch, true));
  };
  station(nose + STATION * length, { pitch: true, retros: true });
  station(tail - STATION * length, { pitch: !big, retros: false });
  const tip = most(boxes.filter((b) => b.tip && (b.body || SURFACES.has(b.kind))), (b) => b.tip[0]).tip;
  for (const x of [tip[0], -tip[0]]) out.push(jet([x, tip[1], tip[2]], [0, 1, 0], size, AXIS.roll, false), jet([x, tip[1], tip[2]], [0, -1, 0], size, AXIS.roll, false));
  return out;
}
