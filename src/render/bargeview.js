// How the prison barge is drawn in a fight, by what the sim says of her (sim/bargefight.js): her lamps by her stage of an attack, her
// holding beam's line and light out of the emitter's mouth as it is drawn, and the ice about whoever it holds. The light that holds you is of the lines every line shot is drawn with (lines.js); what runs to you before it, or past
// you, has soft edges (softlines.js), one draw call, with her windows lit for a broadside. What she throws: bargescrap.js. Her riot line's plates and her fire drums: bargewave.js.
import { Color, MathUtils, Vector3 } from 'three';
import { CATCH, DRUM, FLANK, PORTS, UNIT, mouthAt } from '../gen/warships/bargelayout.js';
import { HOLD_BEAM, SCRAP, emitterOf } from '../sim/bargefight.js';
import { BREAKS, blockPose } from '../sim/bargebreak.js';
import { BROADSIDE, LIGHTS } from '../sim/bargebroadside.js';
import { CORKSCREW, lastOf, openAt } from '../sim/bargerockets.js';
import { SPARK_LINES, createBargeScrap } from './bargescrap.js';
import { STORM_ENDS, createBargeStorm } from './bargestorm.js';
import { createBargeWave } from './bargewave.js';
import { createSoftLines } from './softlines.js';
import { SWIFT } from './warship.js';

const COLD = new Color(0.3, 0.95, 1.7), LAID = new Color(0.7, 1.5, 2.2), CORE = new Color(1.9, 2.4, 2.6);
const RINGS = 3, SIDES = 20; // the ice's rings, of so many sides
/**
 * The beam, from its glow in to its core: half as wide as it leaves her, as it comes to whom it holds, its colour, how strong. It narrows onto them, for held, you look along it from
 * three lengths behind yourself: thin enough there to see by, and never gone, so that it is seen to come all the way. Within FADES of your eye it is fainter, by no more than to LEAST of itself.
 */
const LAYERS = [[11, 1.5, COLD, 0.2], [5.5, 0.9, COLD, 0.26], [1.6, 0.3, CORE, 0.5]], FADES = 40, LEAST = 0.4;
/** Her line before it: a hairline and the faint light about it, `hair` of half your screen's height near or far, `share` of its light: light running out along it as it looks for you, steady as it stands, and then a tail past where it is laid. */
const HAIR = [[0.013, 0.3], [0.004, 1]], FINDS = HAIR.map(([hair, share]) => ({ hair, share, near: 9, tail: 6, runs: 0.6 })), TAIL = 8, STANDS = FINDS.map((line) => ({ ...line, tail: TAIL, runs: 0 }));
/** The beam's light as it dies: it ends softly where the one it lets go was, or, fired at nobody, runs on past you, so nearer your eye than `near` it thins away. */
const DYING = LAYERS.map(([wide, tip, color, share]) => ({ wide, tip, color, share, near: 22, tail: 6 }));
const WASH = [0.9, 0.65, 0.42, 0.24]; // how wide its light lies about whoever it holds, in their radii, one within another
const DARK = 0.12, GLOWS = 0.3; // what her lamps show at rest; how hot her scrap guns' barrels come as they wind up, which they are for half a second after

const { lerp, smoothstep } = MathUtils;
const CELLS = { way: [[0, 1], [0.05, 0.33], [0.14, 0.33], [0.19, 0.88], [0.29, 0.88], [0.34, 0.48], [0.43, 0.48], [0.48, 0.88], [0.55, 0.88], [0.95, 0.2]], back: 0.6 }; // her cells' light as an old ship's power fails, [seconds from when the ports heat, how bright it looks]: two blinks, then it sinks; and how long till it is back
const SEEN = 3; // her panes burn far over what the screen shows, and its curve flattens that: what looks a third as bright is a third to this power of their light
const INWARD = PORTS.map(({ at, way }) => way[1] > 0 || at[0] * way[0] < 0); // the ports over her roof and in her yard, by whose throats her cells stand
/** How bright her cells' windows look, 0 to 1: as the ports by them heat they blink twice and sink, for the throats to be what burns there, and come back once those have thrown or died down. */
export function cellLight({ mode, t, ports }) {
  if (!ports.some((p) => INWARD[p])) return 1;
  const { way, back } = CELLS, low = way.at(-1)[1];
  if (mode !== 'glows') return lerp(low, 1, smoothstep(t, 0, back));
  const k = way.findIndex(([at]) => at > t);
  return k < 0 ? low : lerp(way[k - 1][1], way[k][1], (t - way[k - 1][0]) / (way[k][0] - way[k - 1][0]));
}

/** Her fittings' lamps: the emitter's as its line lights and beams, the scrap guns' barrels as they heat, a drum's while it is on someone, brighter as its turn comes; how far each drum is round, and which of its tubes are empty; how far her hatch is open, its lamps lit. */
export function poseBarge(fittings, rows, { ai }) {
  const { grip: beam, scrap, rockets, hatch } = ai, charge = beam.mode === 'finds' || beam.mode === 'stands' ? 0.35 + 0.65 * (beam.t / HOLD_BEAM.tell) : beam.mode === 'holds' ? 1 : beam.fade;
  fittings['cell-lights'].heat = cellLight(ai.flak) ** SEEN / SWIFT; // (whole at 1 / SWIFT of its heating)
  Object.assign(fittings.hatch, { open: hatch.open, heat: hatch.open > 0 ? 1 : 0 });
  for (const { part, state } of rows) {
    if (part.role === 'catchbeam') state.heat = Math.max(DARK, charge);
    else if (part.role === 'scrapbank') state.heat = GLOWS * (scrap.tell > 0 ? 1 - scrap.tell / SCRAP.tell : Math.max(0, 1 - (scrap.blasts.at(-1)?.t ?? 1) / 0.5));
    else if (part.role === 'rocketdrum') Object.assign(state, {
      heat: part === rockets.part ? 1 : part.ai.on ? 0.35 : DARK, turned: part.ai.turned,
      spent: (DRUM.tubes - part.ai.left - 0.5) / DRUM.tubes, // half a tube short, for each to be plainly there or gone
    });
  }
}

/** The block that has broken off her: which wound that `opens`, where it is as it goes, and till when it is drawn; it comes apart all at once, behind its last blasts. */
export const bargeSheds = ({ ai: { block } }) => ({ opens: block.side < 0 ? 'break-left' : 'break-right', pose: (time, out, q) => blockPose(block, Math.max(0, time - block.since), out, q), till: block.since + BREAKS.parts, fades: 0.12 });
/** She shudders as its seam goes. */
export function rockBarge(object, { ai: { block } }, time, still) {
  const strong = still || block.mode !== 'tears' ? 0 : 2.4 * (block.t / BREAKS.tears) ** 2;
  object.position.set(strong * Math.sin(time * 53), strong * Math.sin(time * 41 + 1), 0);
}

const AFTER = 1.2; // once she is dead what she threw flies on so long, burning down to nothing
const _c = new Color(), _from = new Vector3(), _to = new Vector3(), _a = new Vector3(), _b = new Vector3(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3();

/** All of it, under `group`; the smoke at her ports by `effects`. */
export function createBargeFire(group, effects) {
  const light = createSoftLines(group, LAYERS.length + STRANDS * STEPS + 2 * LIGHTS[1].length + RIOTERS + SPARK_LINES, 'barge light'), scrap = createBargeScrap(group, effects), wave = createBargeWave(group), storm = createBargeStorm(group);
  light.up = new Vector3(0, 1, 0);
  let last = null, ended = 0; // the barge drawn last, and when she was gone
  return {
    /** Everything it shows of `sim`'s barge, once its ships stand where `poseOf` has them; the light that holds you into `lines`. */
    sync(sim, time, poseOf, lines) {
      const barge = sim.boss?.role === 'barge' ? sim.boss : null;
      if (barge) [last, ended] = [barge, time];
      const after = time - ended, left = 1 - after / AFTER;
      if (last && after > STORM_ENDS && !last.ai.line.ships.some((s) => s.alive)) last = null; // (her riot line goes a ship at a time)
      light.begin();
      if (barge) {
        beam(barge, time, poseOf, lines, light);
        unwinds(barge.ai.rockets.screw, light);
        windows(barge.ai.broadside, poseOf(barge), light);
      }
      scrap.sync(last, barge !== null, after, left, time, poseOf, light, sim.player.flight.position);
      wave.sync(last, barge !== null, Math.max(0, left), barge ? 0 : after, time, poseOf, light);
      storm.sync(last, barge ? 0 : after, time, poseOf, sim.player.flight.position);
      light.end(time);
    },
    dispose() {
      light.dispose();
      wave.dispose();
      storm.dispose();
      scrap.dispose();
    },
  };
}

/** The way her corkscrew will wind, seen before it comes and going out behind it: STRANDS hairs round its line, in STEPS lengths. */
const STRANDS = 4, STEPS = 28, WAY = new Color(1.7, 0.62, 0.16), PAST = 150, STRAND = { wide: 0.5, tip: 0.5, hair: 0.0022, near: 14, tail: 0, runs: 0.35 };
function unwinds(screw, light) {
  if (screw.mode === 'rest') return;
  const { speed, winds, tell, stands, long } = CORKSCREW, flies = screw.mode === 'flies', far = Math.min(long, screw.far + PAST);
  const from = flies ? lastOf(screw) - 30 : 0; // it goes out behind the last of them
  const strong = screw.mode === 'spins' ? 0.12 + 0.28 * Math.min(1, screw.t / (tell - stands)) : flies ? 0.4 : 0.62, long1 = far / STEPS;
  _y.set(0, 1, 0).addScaledVector(screw.dir, -screw.dir.y).normalize();
  _z.crossVectors(screw.dir, _y);
  for (let k = 0; k < STRANDS; k++) for (let i = 0; i < STEPS; i++) {
    if ((i + 1) * long1 <= from) continue;
    light.add(strand(screw, k, i * long1, speed, winds, _a), strand(screw, k, (i + 1) * long1, speed, winds, _b), WAY, strong * Math.min(1, (STEPS - i) / 6), STRAND);
  }
}
/** Where strand `k` is `off` along the line. */
function strand({ from, dir }, k, off, speed, winds, out) {
  const t = off / speed, a = (k / STRANDS) * 2 * Math.PI + winds * t, open = openAt(t);
  return out.copy(from).addScaledVector(dir, off).addScaledVector(_y, open * Math.cos(a)).addScaledVector(_z, open * Math.sin(a));
}

const RIOTERS = 9; // as many of her line as may ring at once
const WINDOW = new Color(0.6, 0.24, 0.06), BRIGHT = new Color(0.85, 0.58, 0.28), WHITE = new Color(2.2, 1.5, 0.75), PANE = { wide: 0.86 * UNIT, hair: 0.0016 }, FLASH = { wide: 6, tip: 1, near: 14, tail: 12 }, HALF = 1.3 * UNIT, GOES = 0.09;
/** The windows of a broadside: each lit in its turn, whiter once the sheets are laid, and its shots' fire out of it. */
function windows(b, { position, quaternion }, light) {
  if (b.mode === 'rest') return;
  const { tell, stands, rounds, apart } = BROADSIDE;
  _x.set(b.side, 0, 0).applyQuaternion(quaternion);
  _y.set(0, HALF, 0).applyQuaternion(quaternion);
  for (const w of LIGHTS[b.side]) {
    const lit = b.t - w.t, fired = lit - tell, dark = fired - (rounds - 1) * apart;
    if (lit <= 0 || dark > 0.35) continue;
    const laid = Math.max(0, Math.min(1, (b.t - tell + stands) / 0.15)), strong = Math.min(1, lit / 0.12) * (0.5 + 0.5 * laid) * (dark > 0 ? 1 - dark / 0.35 : 1);
    _z.set((w.at[0] + b.side * 0.6) * UNIT, w.at[1] * UNIT, w.at[2] * UNIT).applyQuaternion(quaternion).add(position);
    light.add(_a.copy(_z).sub(_y), _b.copy(_z).add(_y), _c.copy(WINDOW).lerp(BRIGHT, laid), strong, PANE);
    const since = fired - apart * Math.min(rounds - 1, Math.floor(fired / apart));
    if (fired >= 0 && since < GOES) light.add(_z.addScaledVector(_x, FLANK), _b.copy(_z).addScaledVector(_x, 46), WHITE, 1.3 * (1 - since / GOES), FLASH);
  }
}

/** Her holding beam as it is now: from where its mouth is drawn, whatever step of the sim that lies between. */
function beam(barge, time, poseOf, lines, light) {
  const { grip: b } = barge.ai, part = emitterOf(barge);
  if ((b.mode === 'rest' && b.fade <= 0) || !part.alive) return;
  const { position, quaternion } = poseOf(barge), [{ yaw, pitch }] = part.pivots;
  mouthAt(CATCH, yaw, pitch, _from).applyQuaternion(quaternion).add(position);
  _to.copy(b.held ? poseOf(b.held).position : b.to);
  if (b.mode === 'finds') for (const line of FINDS) light.add(_from, _to, COLD, line.share * (0.4 + 0.3 * (b.t / HOLD_BEAM.tell)), line);
  else if (b.mode === 'stands') {
    const long = _to.sub(_from).length();
    _to.multiplyScalar(Math.min(1, (_from.distanceTo(b.aim) + TAIL) / long)).add(_from);
    for (const line of STANDS) light.add(_from, _to, LAID, 0.52 * line.share, line);
  }
  else if (!b.held) for (const layer of DYING) light.add(_from, _to, layer.color, b.fade * layer.share, layer);
  if (!b.held) return;
  const strong = 1 + 0.15 * Math.sin(time * 34);
  for (const [wide, tip, color, share] of LAYERS) lines.add(_from, _to, _c.copy(color).multiplyScalar(strong * share), wide, FADES, tip / wide, LEAST);
  const r = b.held.radius ?? 4;
  _z.copy(_to).sub(_from).normalize();
  for (const wide of WASH) lines.add(_a.copy(_to).addScaledVector(_z, -1.2 * r), _b.copy(_to).addScaledVector(_z, 1.1 * r), _c.copy(COLD).multiplyScalar(0.075 * strong), wide * r, 0, 0.05); // its light washes over them
  ice(r, time, lines);
}
/** Corner `i` of a ring `wide` across its half, `off` along the beam from whoever it holds, turned by `turn`. */
function corner(turn, i, off, wide, out) {
  const a = turn + (i / SIDES) * Math.PI * 2;
  return out.copy(_to).addScaledVector(_z, off).addScaledVector(_x, Math.cos(a) * wide).addScaledVector(_y, Math.sin(a) * wide);
}
/** Rings of ice about whoever it holds, across the beam (`_z`), turning slowly, tightening as the seconds go: you see out between them. */
function ice(radius, time, lines) {
  _x.set(0, 1, 0).cross(_z).normalize();
  _y.crossVectors(_z, _x);
  const r = radius * 1.9 + 3;
  for (let k = 0; k < RINGS; k++) {
    const off = (k - (RINGS - 1) / 2) * r * 0.75, turn = time * (k % 2 ? 0.7 : -0.7), wide = Math.sqrt(Math.max(0.2, 1 - (off / (r * 1.3)) ** 2)) * r;
    for (let i = 0; i < SIDES; i++) {
      lines.add(corner(turn, i, off, wide, _a), corner(turn, i + 1, off, wide, _b), _c.copy(LAID).multiplyScalar(0.3), 0.09, 45);
    }
  }
}
