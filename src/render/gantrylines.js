// The gantry's beam and its warnings as lines (sim/walkergantry.js; lines.js draws them, and the red line a sweep begins from
// with every walker's): before a sweep, dashes run off that line the way the beam will go, level with whom it is for, as far as
// a faint line where it ends; then the beam, what it has passed over still glowing behind it. Before its curtain, a red box
// from its belly down to the ground, then a stream of fire from each of its mouths. At its work, its beam over the horizon.
import { Color, Vector3 } from 'three';
import { mouthOf, onBody } from '../gen/walkergait.js';
import { AIM, BEAM_CORE, BEAM_GLOW } from './lines.js';

const DASHES = 14, RUNS = 1.5;      // dashes from end to end of a sweep, and how often a second light runs along them
const RINGS = [0.42, 0.72];         // …in two rows this share of the way to its mark, so both lie before whoever looks at it
const DASH_WIDTH = 0.9, END_WIDTH = 0.45, NEAR = 60; // nearer your eye than this a line thins away
const GLOW = 0.8, CORE = 0.24;      // of the beam's half-width, how far out its glow and its core are drawn
const TAIL = 5, TAIL_STEP = 0.028;  // what it has passed over: so many beams more, each this far round behind the last (radians)
const BEAM_NEAR = 18;               // the beam is whole from so many half-widths off your eye: nearer it thins away, or it would white the screen out as it goes over you
const MOUTHS = 9;                   // …on each side of its belly (gen/walkers/gantry.js)
const FAR = 1600, SHOT = 1.1;       // over the horizon: how far, and for how long (seconds)

const _a = new Vector3(), _b = new Vector3(), _mid = new Vector3(), _way = new Vector3(), _color = new Color(), _p = [0, 0, 0], _d = [0, 0, 0];

/** What walker `sim.walker` shows of its sweep and its curtain now, into `lines`; nothing of any but a gantry. */
export function gantryLines(lines, sim) {
  const w = sim.walker;
  if (w?.id !== 'gantry') return;
  const { attacks } = w, { sweep, lit, table } = attacks, half = table.sweep.half;
  for (const l of attacks.lines) path(lines, l, attacks, sim.time);
  if (sweep) {
    beam(lines, sweep.from, sweep.to, half, 1);
    for (let i = 1; i <= TAIL; i++) {
      if (TAIL_STEP * i > (sweep.t / table.sweep.lasts) * table.sweep.arc) break; // (not where it has not been)
      _b.copy(sweep.to).sub(sweep.from).applyAxisAngle(_way.set(0, 1, 0), -sweep.way * TAIL_STEP * i).add(sweep.from);
      lines.add(sweep.from, _b, _color.copy(BEAM_GLOW).multiplyScalar(0.34 * (1 - i / (TAIL + 1))), GLOW * half, BEAM_NEAR * half);
    }
  }
  if (lit.curtain >= 0) box(lines, w, table.curtain, sim.terrain.surfaceAt, 0.5 + 1.2 * Math.min(1, lit.curtain / table.curtain.warn));
  if (attacks.curtain) pours(lines, w, attacks.curtain.t / table.curtain.lasts, sim);
  const since = sim.time - w.over;
  if (w.mode === 'work' && since < SHOT) {
    const gun = w.plan.guns.findIndex((g) => g.kind === 'beam');
    mouthOf(w.gait, w.plan.guns[gun], w.aim[gun], 0, _p, _d);
    _a.fromArray(_p);
    beam(lines, _a, _b.fromArray(_d).multiplyScalar(FAR).add(_a), half * (1 - since / SHOT), 1 - since / SHOT);
  }
}

/** The beam itself, `half` thick each way. */
export const gantryBeam = (lines, from, to, half) => beam(lines, from, to, half, 1);
function beam(lines, from, to, half, bright) {
  lines.add(from, to, _color.copy(BEAM_GLOW).multiplyScalar(bright), GLOW * half, BEAM_NEAR * half);
  lines.add(from, to, _color.copy(BEAM_CORE).multiplyScalar(bright), CORE * half, BEAM_NEAR * half);
}

/** The way the beam of line `l` will go. */
function path(lines, l, { prey, table: { sweep } }, time) {
  const c = Math.cos(l.pitch), rise = Math.sin(l.pitch), at = (turn, r, out) => out.set(-Math.sin(l.yaw + turn) * c, rise, -Math.cos(l.yaw + turn) * c).multiplyScalar(r).add(_mid);
  const lens = 76, bright = l.stopped ? 1.7 : 0.8;
  _mid.copy(l.from).sub(_way.set(-Math.sin(l.yaw) * c, rise, -Math.cos(l.yaw) * c).multiplyScalar(lens));
  const off = Math.max(150, prey ? prey.flight.position.distanceTo(_mid) : 300), turn = (l.way * sweep.arc) / DASHES;
  for (const share of RINGS) for (let i = 0; i < DASHES; i++) {
    const lit = (((time * RUNS - i / DASHES) % 1) + 1) % 1; // how long since the light ran over this one
    lines.add(at(turn * (i + 0.15), off * share, _a), at(turn * (i + 0.75), off * share, _b), _color.copy(AIM).multiplyScalar(bright * (0.25 + 0.75 * (1 - lit) ** 3)), DASH_WIDTH * share * (l.stopped ? 1 : 0.6), NEAR);
  }
  lines.add(at(l.way * sweep.arc, lens, _a), at(l.way * sweep.arc, off * 1.1, _b), _color.copy(AIM).multiplyScalar(0.45 * bright), END_WIDTH, NEAR);
}

/** Its curtain, `k` of the way through: a stream of fire from every mouth of its belly, from one end to the other. */
function pours(lines, { gait, plan: { curtain } }, k, { terrain, time }) {
  for (let i = 0; i < MOUTHS; i++) for (let s = -1; s <= 1; s += 2) {
    const on = Math.min(1, 14 * k - 0.3 * i, 12 * (1 - k)); // it runs along them, and all stop together
    if (on <= 0) continue;
    onBody(gait, [curtain.from + ((curtain.to - curtain.from) * i) / (MOUTHS - 1), curtain.y, s * 9.4], _p);
    _a.fromArray(_p);
    _b.set(_p[0], terrain.surfaceAt(_p[0], _p[2]), _p[2]);
    lines.add(_a, _b, _color.copy(BEAM_GLOW).multiplyScalar(on * (0.55 + 0.25 * Math.sin(time * 40 + i * 2.4 + s))), 1.7, NEAR);
  }
}

/** Where its curtain will come down: its four edges, and round them on the ground. */
function box(lines, { gait, plan: { curtain } }, { wide }, ground, bright) {
  _color.copy(AIM).multiplyScalar(bright);
  for (let i = 0; i <= 4; i++) {
    const x = i % 4 === 0 || i === 3 ? curtain.from - 8 : curtain.to + 8, z = i % 4 < 2 ? -wide : wide;
    onBody(gait, [x, curtain.y, z], _p);
    _way.set(_p[0], ground(_p[0], _p[2]) + 1, _p[2]);
    if (i) lines.add(_a, _way, _color, END_WIDTH, NEAR / 2);
    _a.copy(_way);
    if (i < 4) lines.add(_b.fromArray(_p), _way, _color, END_WIDTH, NEAR / 2);
  }
}
