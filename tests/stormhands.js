// How hands get out of the way of what a Storm Fort throws (not a test file itself): fightkit.js's ace, stormways.js's pilots and, asked to
// (`misses`), bosstimekit.js's. Each answer is one the attack's sign gives time for, a moment after it shows.
import { Vector3 } from 'three';
import { shipGap } from '../src/sim/boss.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { CHAIN } from '../src/sim/stormchain.js';
import { THUNDER, clearOf } from '../src/sim/stormcloud.js';
import { SURGE } from '../src/sim/stormfortfight.js';
import { controls } from './simkit.js';

const ROOM = 450;     // this near its middle, they break away from its hull
const SEES = 0.35;    // seconds till they have read a path in the cloud
const CLIMBS = 1.5;   // they go on shooting as the ring runs up, till its front is this long off
const TURNS = 0.4;    // …and till a turn has taken them off their line…
const GOES = 110;     // …on which they then make this much a second, boosting
const SPARE = 14;     // how far clear of a strike they mean to be
const OFF_HULL = 45;  // …and of the fort's hull
const HOLDS = 0.3;    // they look again for the best way out this often

const _at = new Vector3(), _fwd = new Vector3(), _right = new Vector3(), _up = new Vector3();

/** What is about to strike `me` where a way out has to be picked: `[what, seconds till then, how far clear of it a place is]`. */
function pending(boss, me) {
  const { ai } = boss, list = [], middle = boss.flight.position, r = 3;
  for (const s of ai.thunder?.strikes ?? []) {
    if (s.struck || -s.t > (s.great ? s.tell - 1.1 : s.tell) - SEES) continue; // (the great one's still follow them till then)
    list.push([s, -s.t, (p) => (p.distanceTo(middle) < THUNDER.eye - 5 ? SPARE : clearOf(s, p) - r)]);
  }
  for (const c of ai.chains) {
    if (c.to || c.earthed || c.t < -c.hold) continue;
    const nth = c.links.slice(0, c.n).findIndex((l) => l.who === me);
    if (c.who !== me && nth < 0) continue;
    const from = nth > 0 ? c.links[nth - 1].at : c.end, reach = nth > 0 ? CHAIN.jump : CHAIN.catches;
    list.push([c, -c.t, (p) => p.distanceTo(from) - reach - r]);
  }
  const { surge } = ai;
  if (surge && !surge.met.has(me.id)) {
    const flat = (p) => Math.hypot(p.x - middle.x, p.z - middle.z), till = Math.sqrt(Math.max(0, flat(me.flight.position) ** 2 - SURGE.rim ** 2)) / SURGE.speed;
    if (till > surge.t && till - surge.t < CLIMBS && till < SURGE.life) list.push([surge, till - surge.t, (p) => Math.abs(p.y - middle.y) - SURGE.thick - SURGE.spreads * till - r]);
  }
  return list;
}

/** The way out of all of `threats`, a direction, or null where they fly clear as they are. */
function wayOut(boss, me, threats) {
  const { position, velocity, quaternion } = me.flight, clearest = (way) => threats.reduce((least, [, till, clear]) => {
    const turned = Math.min(TURNS, till);
    _at.copy(position).addScaledVector(velocity, way ? turned : till);
    if (way) _at.addScaledVector(way, GOES * (till - turned));
    return Math.min(least, clear(_at), shipGap(boss, _at, 1) < OFF_HULL ? -40 : SPARE);
  }, Infinity);
  if (clearest(null) >= SPARE) return null;
  forwardOf(quaternion, _fwd);
  rightOf(quaternion, _right);
  upOf(quaternion, _up);
  let best = null, most = -Infinity;
  for (let k = 0; k <= 8; k++) {
    const a = (k * Math.PI) / 4, way = _fwd.clone();
    if (k < 8) way.multiplyScalar(0.35).addScaledVector(_right, Math.cos(a)).addScaledVector(_up, Math.sin(a)).normalize();
    const clear = clearest(way);
    if (clear > most + 1) [best, most] = [way, clear];
  }
  return best;
}

/**
 * How they get out of what a Storm Fort throws at them, or null with nothing to get out of: a wire in them, they boost away
 * from the gun; between the paths in its cloud, off a chain's end and over or under a surge, by the clearest way of nine; as a dart leaves for them, and as the
 * gas of a bolt or an arc stops where they would be, square to their own motion. `mind.slow`, if there is one, says of each whether it was seen too late.
 */
export function dodgeStorm(sim, boss, mind) {
  const me = sim.player, p = me.flight, { spears, bolts } = boss.ai;
  const mine = spears.find((s) => s.who === me && s.mode === 'in');
  if (mine) return controls(sim, { aimDir: p.position.clone().sub(mine.part.flight.position).normalize(), throttle: 1, boost: true });
  const seen = (mind.seen ??= new Map()); // what they have seen, and whether in time
  const inTime = (what) => {
    if (!seen.has(what)) seen.set(what, !mind.slow?.());
    return seen.get(what);
  };
  const threats = pending(boss, me).filter(([what]) => inTime(what));
  if (threats.length === 0) mind.way = null;
  else if (!mind.way || sim.time >= mind.looks) {
    mind.way = wayOut(boss, me, threats);
    mind.looks = sim.time + HOLDS;
  }
  if (mind.way) return controls(sim, { aimDir: mind.way, throttle: 1, boost: true });
  const jink = (what, line, time) => {
    if (seen.has(what) || !inTime(what)) return;
    const square = p.velocity.clone().cross(line).normalize(), out = p.position.clone().sub(boss.flight.position);
    const side = out.length() < ROOM ? out : mind.jink; // off its hull when near it, else the same side as its last
    mind.jink = side?.dot(square) < 0 ? square.negate() : square;
    mind.until = sim.time + time;
  };
  for (const s of spears) if (s.who === me && s.mode === 'fly') jink(s, s.vel, 1);
  for (const b of bolts) if (b.who === me && b.t >= -b.hold && b.t < 0) jink(b, b.mark.clone().sub(b.from), b.hold);
  if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true });
  return null;
}
