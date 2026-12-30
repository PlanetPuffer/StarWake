// The prison barge's broadside (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): the cell windows of the flank
// somebody lies off light from bow to stern, then fire in that order, a curtain in two sheets, one from each deck. The sheet of one
// deck is laid on them; the way through is the gap between the two. It covers who is hard against her flank, where no drum sees.
// bargefight.js steps this.
import { Quaternion, Vector3 } from 'three';
import { CELLS, FLANK, UNIT, WINDOWS } from '../gen/warships/bargelayout.js';
import { stageOf } from './boss.js';
import { holdMark, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { blockStands } from './bargebreak.js';
import { begins, calledOff, hemmed, mayBegin } from './bargeturns.js';

const DEG = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/**
 * From stage `from`, one every `every` by stage, at one from `near` to `reach` out from her flank, no farther past her windows' ends than `past` and no
 * more than `high` over or under it. Each window lights `tell` seconds before its first shot, the first at once and the last `runs` later. `stands`
 * seconds before the first shot the sheets are laid, on where its mark will be, and move no more. A window sends `rounds`, `apart` from each other, `speed` fast for `long`. The sheets open
 * out from each other by `splay`; a shot strays by up to `strays` in its own; along her, the windows draw in to `bunches` of the way from one to the next at the mark, half as far again at one hard against her, no hole where a rib hides some, each round between the one before's ways, none turned more than `turns`; at one within `hard` of her ribs, by as much as `bends`, up and down too, for there is no room to come round to them otherwise.
 * `damage` before the sector's scale.
 */
export const BROADSIDE = Object.freeze({ from: 2, first: 3, every: Object.freeze([0, 13, 11, 9]), near: 0, reach: 620, past: 60, high: 34 * DEG, tell: 2, runs: 1.3, stands: 0.5, rounds: 3, apart: 0.18, speed: 330, long: 800, splay: 2.4 * DEG, strays: 0.35 * DEG, bunches: 0.5, turns: 30 * DEG, hard: 40, bends: 72 * DEG, damage: 15 });
const { tell, runs, rounds, apart, speed, long } = BROADSIDE;
const ENDS = runs + (rounds - 1) * apart, FLIES = 1; // its last shot, after its first; and how long it is hers still, its shots on their way
const SIDES = [1, -1], bow = Math.min(...WINDOWS[1].map(({ at }) => at[2])) * UNIT, stern = Math.max(...WINDOWS[1].map(({ at }) => at[2])) * UNIT;
const middle = (CELLS.at[1] + 3.1 + CELLS.tall / 2) * UNIT; // how high the gap between her decks is
/** Each side's windows as they light: `t` seconds after the first. */
export const LIGHTS = Object.fromEntries(SIDES.map((s) => [s, WINDOWS[s].map((w) => {
  const deck = WINDOWS[s].filter((o) => o.deck === w.deck);
  return { ...w, t: (runs * (w.at[2] * UNIT - bow)) / (stern - bow), along: deck.indexOf(w), of: deck.length - 1 }; // …which of its deck's it is, bow first, whatever is hidden between two
})]));
/** …and their shots in the order they go, `t` after the first. */
export const SHOTS = Object.fromEntries(SIDES.map((s) => [s, LIGHTS[s].flatMap((w, i) => Array.from({ length: rounds }, (_, n) => ({ ...w, i, n, t: w.t + n * apart }))).sort((a, b) => a.t - b.t || a.i - b.i)]));

/** `wait` till the next; `mode` rest, lights, fires; `t` seconds into it; `side` 1 her right, -1 her left; `deck`, whose sheet is laid on `who`; `at`, where; `laid`, whether it is; `next`, its next shot. */
export const createBroadside = () => ({ wait: BROADSIDE.first, mode: 'rest', t: 0, side: 1, deck: 0, who: null, at: new Vector3(), laid: false, next: 0, serial: 0 });

const _in = new Vector3(), _q = new Quaternion(), _from = new Vector3(), _way = new Vector3();
/** Where `at` lies in `ship`'s own frame. */
const inHer = (ship, at, out) => out.copy(at).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert());
/** Which flank whoever flies `f` lies off, inside the broadside's reach: 1, -1, or 0 for neither, or for one whose block has broken off. */
export function flankTo(ship, f) {
  const p = inHer(ship, f.position, _in), out = Math.abs(p.x) - FLANK * UNIT, { near, reach, past, high } = BROADSIDE;
  return out >= near && out <= reach && p.z >= bow - past && p.z <= stern + past && Math.abs(p.y - middle) <= out * Math.tan(high) + CELLS.tall * UNIT && blockStands(ship.ai, Math.sign(p.x)) ? Math.sign(p.x) : 0;
}

/** How far one `out` from her ribs counts as hard against them, 0 to 1. */
const nearness = (out) => clamp(2 - (2 * out) / BROADSIDE.hard, 0, 1);
/** How long till her shots come to whoever flies `f`, after the first: about the middle of them; or, hard against her, when the windows beside them fire. */
function comesIn(ship, f) {
  const p = inHer(ship, f.position, _in), near = nearness(Math.abs(p.x) - FLANK * UNIT), beside = (runs * (clamp(p.z, bow, stern) - bow)) / (stern - bow) + apart;
  return (runs / 2 + f.position.distanceTo(ship.flight.position) / speed / 2) * (1 - near) + beside * near;
}

/** A scatter in [-1, 1], the same for the same shot of the same broadside. */
const stray = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };
/** Shot `s` of a broadside from side `side` as `b` has it laid: from where, just clear of her ribs, and which way, in the world. */
export function windowShot(ship, b, s, from, way) {
  const { splay, strays, bunches, bends } = BROADSIDE, [, y, z] = s.at, { position, quaternion } = ship.flight;
  const mark = inHer(ship, b.at, _in), wy = (CELLS.at[1] + 3.1 + b.deck * CELLS.tall) * UNIT, out = Math.max(1, Math.abs(mark.x) - FLANK * UNIT), wz = z * UNIT, n = b.serial * 31 + s.n, near = nearness(out), high = BROADSIDE.high + (bends - BROADSIDE.high) * near, turns = BROADSIDE.turns + (bends - BROADSIDE.turns) * near;
  const up = clamp(Math.atan2(mark.y - wy, out), -high, high) + (s.deck === b.deck ? 0 : Math.sign(s.deck - b.deck) * splay) + strays * stray(s.i, n);
  const along = clamp(Math.atan2(mark.z + (s.along + (s.n - 1) / rounds - (s.of * (clamp(mark.z, bow, stern) - bow)) / (stern - bow)) * CELLS.pitch * UNIT * bunches * (1 - 0.5 * near) - wz, out), -turns, turns) + strays * stray(s.i, n + 7);
  way.set(b.side * Math.cos(up) * Math.cos(along), Math.sin(up) * Math.cos(along), Math.sin(along)).applyQuaternion(quaternion);
  return from.set(b.side * FLANK * UNIT, y * UNIT, wz).applyQuaternion(quaternion).add(position);
}

/** Her broadside a step on. `io`: bargefight.js stepBarge's, with `aim(who)`, how whoever it is for flies, or their decoy, and `bolt(ship, from, way, spec)`. */
export function stepBroadside(ship, sim, dt, io, { told, turnOf }) {
  const { ai } = ship, { broadside: b, turns } = ai, stage = stageOf(ship), B = BROADSIDE;
  /** It is over, or called off before it was laid. */
  const over = () => {
    if (b.next > 0) showsTill(ship, 'broadside', sim.time + FLIES);
    else calledOff(turns);
    b.wait = restAfter(ship, 'broadside', B.every[stage - 1], sim.time, tell);
    spend(ship, 'broadside');
    Object.assign(b, { mode: 'rest', t: 0, who: null, laid: false, next: 0 });
  };
  if (b.mode === 'rest') {
    if (stage < B.from) return;
    b.wait = Math.max(0, b.wait - dt);
    if (b.wait > 0) return;
    const who = markFor(ship, sim, 'broadside', { seen: ai.seen, may: (f) => flankTo(ship, f) !== 0 && !hemmed(ai, f) });
    if (!who || !io.may(who) || !mayBegin(turns, 'broadside', who, sim.time)) return;
    Object.assign(b, { mode: 'lights', t: 0, side: flankTo(ship, who.flight), deck: b.serial++ % 2, who, laid: false, next: 0 });
    holdMark(ship, 'broadside', sim.time);
    begins(turns, 'broadside', who);
    told(ai, 'lights', who.flight.position.clone().lerp(ship.flight.position, 0.5), who);
  }
  b.t += dt;
  const { who } = b;
  if (!b.laid) {
    if (!who.alive || !io.may(who) || (who === sim.player && !ai.seen)) return void over(); // they slipped out of sight: her windows go dark
    const f = io.aim(who);
    io.ahead(f.position, f.velocity, turnOf(ai, who), Math.max(0, tell - b.t) + comesIn(ship, f), b.at);
    if (b.t < tell - B.stands) return;
    b.laid = true;
    told(ai, 'aimed', b.at, who);
  }
  if (b.t < tell) return;
  b.mode = 'fires';
  const shots = SHOTS[b.side];
  while (b.next < shots.length && shots[b.next].t <= b.t - tell) {
    const s = shots[b.next++], from = windowShot(ship, b, s, _from, _way);
    io.bolt(ship, from, _way, { speed, reach: long, damage: B.damage });
    if (b.next % 5 === 1) told(ai, 'window', from, who); // one heard for every few
  }
  if (b.t >= tell + ENDS + FLIES) over();
}
