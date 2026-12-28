// Where the great walker at the head of their army (sim/warwalker.js) is about to strike, drawn on the ground it is for, in its navy's light and never the red of what is meant for you: a thin sight line from its gun
// down to the spot, posts of light round it and a ring that closes on it as the strike comes down; for the gantry the strip its beam will go along, a light running down it the way it goes.
import { Color, Vector3 } from 'three';
import { WAR_WALKER, SHOTS } from '../sim/warwalker.js';
import { gantryBeam } from './gantrylines.js';
import { NAVY } from './warshots.js';

const SIDES = 20, POSTS = 6, TALL = 26, OPEN = 2.4; // of the ring; how high its posts stand; how many times as wide the ring begins that closes on it
const UP = 1.6;                    // so far over the ground
const NEAR = 30;                   // nearer your eye than this a line thins away
const RUNGS = 7;                   // across a beam's way
const _a = new Vector3(), _b = new Vector3(), _c = new Color(), _along = new Vector3(), _side = new Vector3();

/** What of it shows now, into `lines` (lines.js). */
export function walkerMark(lines, sim) {
  const army = sim.walker?.army;
  if (!army) return;
  const { shot, landing } = army, light = NAVY[sim.walker.side], ground = (v) => { v.y = sim.terrain.surfaceAt(v.x, v.z) + UP; return v; };
  if (landing) closes(lines, landing.at, 1 - landing.left / landing.of, light, ground, 2.2);
  if (!shot || shot.phase === 'turns') return;
  if (shot.phase === 'burns') return gantryBeam(lines, shot.from, shot.to, 5);
  const k = Math.min(1, shot.t / WAR_WALKER.lays), bright = shot.held ? 2 : 0.9;
  lines.add(shot.from, ground(_b.copy(shot.to)), _c.copy(light).multiplyScalar(bright * 0.7), shot.held ? 0.9 : 0.5, NEAR);
  if (shot.kind === 'gantry') strip(lines, shot, k, light, ground, bright);
  else closes(lines, shot.at, 0.6 * k, light, ground, bright);
}

/** The ring round `at`, its posts, and the one that closes on it, `k` of the way. */
function closes(lines, at, k, light, ground, bright) {
  const round = (v, r, n) => ground(v.set(at.x + r * Math.cos((n / SIDES) * 2 * Math.PI), 0, at.z + r * Math.sin((n / SIDES) * 2 * Math.PI)));
  for (let ring = 0; ring < 2; ring++) { // the mark's own, and the one that closes on it
    const r = WAR_WALKER.blast * (ring ? OPEN + (1 - OPEN) * k : 1);
    for (let i = 0; i < SIDES; i++) lines.add(round(_a, r, i), round(_b, r, i + 1), _c.copy(light).multiplyScalar(bright * (ring ? 0.7 : 1)), ring ? 0.5 : 0.8, NEAR);
  }
  for (let i = 0; i < POSTS; i++) {
    const n = (i / POSTS) * 2 * Math.PI;
    ground(_a.set(at.x + WAR_WALKER.blast * Math.cos(n), 0, at.z + WAR_WALKER.blast * Math.sin(n)));
    lines.add(_a, _b.copy(_a).setY(_a.y + TALL), _c.copy(light).multiplyScalar(bright * 0.6), 0.6, NEAR);
  }
}

/** The way a beam will go: both its edges, and rungs between that light up one after another. */
function strip(lines, { a, b }, k, light, ground, bright) {
  _along.copy(b).sub(a);
  _side.set(-_along.z, 0, _along.x).normalize().multiplyScalar(SHOTS.gantry.wide);
  for (let i = 0; i <= RUNGS; i++) {
    const t = i / RUNGS, lit = ((k * 3) % 1) * (RUNGS + 1) >= i ? 1 : 0.4;
    ground(_a.copy(a).addScaledVector(_along, t).add(_side));
    ground(_b.copy(a).addScaledVector(_along, t).sub(_side));
    lines.add(_a, _b, _c.copy(light).multiplyScalar(bright * lit), 0.8, NEAR);
    if (i === RUNGS) break;
    for (const s of [1, -1]) {
      ground(_a.copy(a).addScaledVector(_along, t).addScaledVector(_side, s));
      ground(_b.copy(a).addScaledVector(_along, (i + 1) / RUNGS).addScaledVector(_side, s));
      lines.add(_a, _b, _c.copy(light).multiplyScalar(bright), 0.7, NEAR);
    }
  }
}
