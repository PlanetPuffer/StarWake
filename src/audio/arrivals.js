// Ships coming in from hyperspace and leaving, and your own jump (see the sound design, §5), entries of sounds.js. All of
// one shape: space draws in, a tenth of a second of nothing, and it is there; longer and lower the bigger, its side in the
// landing (glass, iron or flesh). Also what makes them sound: comingIn, which of a frame's events are ships coming in,
// createArrivalEar, which of those are heard, and createJumpEar, the jump's parts.
import { CRUISER_PLANS } from '../gen/cruiserplan.js';
import { JUMP, LIGHT } from '../render/jumpbeats.js';
import { HYPERSPACE_TIME, arriving } from '../sim/hyperspace.js';

const FAR = 0.65; // a wave comes in some 500 off, out of most hearing: this much of it is always heard, from its side and a little dulled
/**
 * Each kind of arrival: `time`, seconds from the first of it to the ship being there (the sim's: hyperspace.js, and capital.js CAPITAL_ARRIVAL); `size`, how big it sounds, 0 to 1;
 * `least`, how near it is heard as at the farthest (hearing.js); `friend`: one of yours; `big`: everything else gives way.
 */
export const KINDS = Object.freeze({
  /** A wave's group: its ships are simply there, so it draws in quicker than those that jump. */
  small: { time: 0.5, size: 0.1, least: FAR },
  /** Small ships that jump in: a rogue raid, or a mission's attackers. */
  pack: { time: HYPERSPACE_TIME, size: 0.1, least: FAR },
  ally: { time: HYPERSPACE_TIME, size: 0.25, least: FAR, friend: true },
  elite: { time: HYPERSPACE_TIME, size: 0.35, least: FAR },
  boss: { time: HYPERSPACE_TIME, size: 0.75, least: 1, big: true },
  capital: { time: 2.5, size: 1, least: 1, big: true },
});
const mid = (a, b, x) => a + (b - a) * x;

/** What a side's ship leaves ringing as it lands, by its size, and for how long. */
const LANDS = Object.freeze({
  compact: { dur: (s) => mid(0.4, 2.2, s), play(k, t, out, s) {
    for (const [f, p] of [[392, 0.05], [588, 0.03]]) k.tone('sine', f * mid(1.5, 0.5, s), f * mid(1.5, 0.5, s) * 0.99, t, mid(0.4, 2.2, s), p, out); } },
  hegemony: { dur: (s) => mid(0.3, 1.8, s), play(k, t, out, s) { k.clang(mid(420, 118, s), t, mid(0.3, 1.8, s), mid(0.04, 0.075, s), out); } },
  rogue: { dur: () => 0.23, play(k, t, out) { k.clang(510, t, 0.14, 0.05, out); k.clang(430, t + 0.09, 0.14, 0.04, out); } },
  bloom: { dur: (s) => mid(0.45, 2.35, s), play(k, t, out, s) {
    k.buzz('sawtooth', mid(190, 62, s), mid(120, 41, s), 1.33, 1.1, t - 0.05, mid(0.5, 2.4, s), 0.1, out, { a: 0.12 });
    k.burst(t, mid(0.2, 0.9, s), 0.14, 'bandpass', 700, 240, out, { q: 1.6, a: 0.02 }); } },
});
/** One of yours lands on two notes instead, up: a friend. */
const FRIEND = { dur: () => 0.39, play(k, t, out) { for (const [d, f] of [[0, 392], [0.09, 523]]) k.tone('triangle', f, f, t + d, 0.3, 0.07, out, { a: 0.01 }); } };
const landing = (kind, side) => (KINDS[kind].friend ? FRIEND : LANDS[side]);
const weight = (s) => mid(0.25, 1.5, s); // seconds the thump of it lasts

/** Space drawn in toward one point over `time`, a held breath, and the weight of it landing: when it lands. */
export function drop(k, t, out, { time, size: s }) {
  const drawn = time * 0.92;
  k.burst(t, drawn, mid(0.16, 0.3, s), 'bandpass', mid(500, 160, s), mid(3800, 1700, s), out, { a: drawn * 0.94, q: 1.1 });
  k.tone('sine', mid(150, 48, s), mid(520, 190, s), t, drawn, mid(0.05, 0.1, s), out, { a: drawn * 0.9 });
  const at = t + time;
  k.tone('thump', mid(150, 78, s), mid(52, 27, s), at, weight(s), mid(0.3, 0.62, s), out, { slide: mid(0.12, 0.6, s) });
  k.burst(at, mid(0.14, 0.9, s), mid(0.12, 0.3, s), 'lowpass', mid(2200, 900, s), 120, out);
  return at;
}
/** A ship of `kind` flying for `side` comes in, by `fall` (the take: the page has another). */
export function arrive(k, t, out, kind, side, fall = drop) {
  landing(kind, side).play(k, fall(k, t, out, KINDS[kind]), out, KINDS[kind].size);
}
/** Seconds that is heard for. */
export const arriveTime = (kind, side) => KINDS[kind].time + Math.max(weight(KINDS[kind].size), landing(kind, side).dur(KINDS[kind].size));

/** How big what leaves sounds. */
export const LEAVING = Object.freeze({ ship: 0.25, capital: 1 });
const gone = (s) => mid(0.45, 1.5, s);
/** A ship jumps away: it has gone as this is asked for, so first the snap, then the air drawn after it into the hole it left. */
export function leave(k, t, out, kind) {
  const s = LEAVING[kind], after = gone(s);
  k.burst(t, 0.35 + s * 0.5, mid(0.14, 0.26, s), 'bandpass', 4500, 500, out, { q: 1.2 });
  k.tone('sine', mid(1600, 800, s), 90, t, 0.3 + 0.4 * s, 0.09, out);
  k.tone('sine', mid(300, 120, s), mid(90, 40, s), t, after, mid(0.14, 0.34, s), out, { a: 0.03 });
  k.burst(t, after, mid(0.1, 0.24, s), 'lowpass', 1500, 160, out, { a: 0.03 });
}

/** The tunnel's hum, held while you are in it (audio.js setTunnel): its notes, the D and A of hyperspace's music, slowly beating, over a low air; `under`: its level under that music while you read the map. */
export const TUNNEL = Object.freeze({ notes: Object.freeze([73.4, 74.1, 110]), note: 0.055, air: 0.16, dull: 320, under: 0.16 });
/** The hum's level in each phase of your jump, 1 its whole: it swells as the tunnel closes, lies low under the map, and is back for the quickening, where the light takes both. */
const HUM = Object.freeze({ enter: 1, tunnel: TUNNEL.under, through: 1, visit: 1, leave: 1 });

const OUT = JUMP.leave * LIGHT.leave; // seconds till the light has the screen
export const ARRIVAL_SOUNDS = Object.freeze({
  /** Ships in from hyperspace, by their `kind` (see KINDS) and the side they fly for. */
  arrival: { bus: 'ships', takes: 2, dur: arriveTime,
    duck: (kind) => (KINDS[kind].big ? { kind: 'big', wait: KINDS[kind].time * 0.6, hold: 1.4 } : null), play: (k, t, out, kind, side) => arrive(k, t, out, kind, side) },
  /** A ship or a capital jumps away. Ships that go together, a wing or a beaten fleet one after another, share it; a capital never does. */
  departure: { bus: 'ships', takes: 1, dur: (kind) => gone(LEAVING[kind]), gap: (kind) => (kind === 'ship' ? 0.4 : 0), sure: (kind) => kind === 'capital', play: leave },
  // Your own jump, on the beats it is drawn on (render/jumpbeats.js).
  /** The stars stretch and pull you in, and the tunnel closes round you. */
  jumpIn: { bus: 'ships', takes: 0, sure: true, dur: JUMP.enter + 1.2, play(k, t, out) {
    k.tone('sine', 62, 250, t, JUMP.enter, 0.26, out, { a: JUMP.enter * 0.9 });
    k.burst(t, JUMP.enter, 0.24, 'bandpass', 220, 4200, out, { a: JUMP.enter * 0.92, q: 0.9 });
    k.tone('thump', 104, 34, t + JUMP.enter, 0.8, 0.5, out);
    k.burst(t + JUMP.enter, 1.2, 0.24, 'lowpass', 2400, 150, out); } },
  /** Out of the tunnel: it quickens, its throb running up, till the light takes every sound away. */
  jumpOut: { bus: 'ships', takes: 0, dur: OUT, duck: () => ({ kind: 'light', wait: OUT, hold: JUMP.leave - OUT }), play(k, t, out) {
    const light = OUT;
    k.tone('sine', 82, 370, t, light, 0.18, out, { a: light * 0.9 });
    k.burst(t, light, 0.26, 'bandpass', 300, 5200, out, { a: light * 0.95, q: 0.9 });
    for (const at of [0, 0.36, 0.62, 0.8]) k.tone('thump', 130, 62, t + at * light, 0.05, 0.24, out); } },
  /** You are there: a push of air, your engines coming down to themselves, and the quiet of a new place. */
  dropOut: { bus: 'ships', takes: 0, sure: true, dur: 1.8, play(k, t, out) {
    k.tone('thump', 88, 29, t, 0.95, 0.6, out, { slide: 0.4 });
    k.burst(t, 0.05, 0.22, 'highpass', 4200, 1800, out);
    k.burst(t, JUMP.drop + 0.3, 0.2, 'lowpass', 2600, 170, out, { a: 0.01 });
    k.tone('sawtooth', 185, 46, t, JUMP.drop + 0.2, 0.06, out, { a: 0.03 });
    for (const f of [294, 441]) k.tone('sine', f, f, t + 0.3, 1.5, 0.035, out, { a: 0.4 }); } },
});

/**
 * Your jump heard as it is seen, by the game's sound `audio`: asked every frame with the jump's `phase` (render/jump.js), it
 * sounds each part as it begins, and holds the tunnel's hum at the level of each (HUM). `opening`: a fleet battle's, which comes in
 * on your capital's own drop out of warp.
 */
export function createJumpEar(audio) {
  let last = null;
  return (phase, opening = false) => {
    audio.setTunnel(HUM[phase] ?? 0);
    if (phase === last) return;
    last = phase;
    if (phase === 'enter') audio.jumpIn();
    else if (phase === 'leave') audio.jumpOut();
    else if (phase === 'torn') audio.snareTear();
    else if ((phase === 'drop' || phase === 'fade') && !opening) audio.dropOut();
  };
}

/** Whether `ship`, just spawned, is one of a wave's: not one hatched, woken from a wreck, pinned on another or lying hidden. */
const ofWave = (ship) => ship.wave != null && ship.parent === undefined && !ship.woken && ship.role !== 'husk' && !ship.mount && !ship.hidden;
const kindOf = (ship) => (ship.wing || ship.friendly ? 'ally' : ship.elite || ship.kit || ship.role === 'courier' ? 'elite' : 'pack');

/** What `ev` brings in, `{ kind, side, pos }`, or null. */
function broughtIn(ev, sim) {
  switch (ev.type) {
    case 'spawn': return ofWave(ev.ship) && !arriving(ev.ship) ? { kind: 'small', side: ev.ship.side, pos: ev.ship.flight.position } : null; // one that jumps in says so itself
    case 'warpIn': {
      if (ev.id === sim.boss?.id) return sim.swarm?.boss === sim.boss ? null : { kind: 'boss', side: sim.boss.side, pos: ev.pos }; // a Swarm's launch ship is heard by itself (swarmear.js)
      const ship = [sim.enemies, sim.wing, sim.freighters].map((all) => all.find((s) => s.id === ev.id)).find(Boolean);
      return ship ? { kind: kindOf(ship), side: ship.side, pos: ev.pos } : null;
    }
    case 'bossFuse': return { kind: 'boss', side: sim.boss?.side ?? 'hegemony', pos: ev.pos }; // as a boss jumping in
    case 'cruiserIn': return { kind: 'capital', side: CRUISER_PLANS[ev.design].side, pos: ev.pos };
    case 'capitalIn': return { kind: 'capital', side: sim.capitals.find((c) => c.id === ev.id)?.side ?? 'hegemony', pos: ev.pos };
    default: return null;
  }
}
const NOBODY = new Map();
/**
 * The arrivals heard of one frame's `events`: each event that is to sound, with its `{ kind, side, pos, least }`. All that
 * comes in at once is one sound for yours and one for theirs, the biggest ship's, from where it is; a boss or a
 * capital, the biggest of all, is the only one.
 */
export function comingIn(events, sim) {
  let first = null; // of yours, of theirs and of the big ones, the event whose ship is the biggest so far
  for (const ev of events) {
    const came = broughtIn(ev, sim);
    if (!came) continue;
    const { size, least, friend, big } = KINDS[came.kind], whose = big ? 'big' : friend ? 'yours' : 'theirs';
    first ??= {};
    if (size > (first[whose]?.size ?? 0)) first[whose] = { ev, size, came: { ...came, least } };
  }
  if (!first) return NOBODY;
  return new Map((first.big ? [first.big] : Object.values(first)).map(({ ev, came }) => [ev, came]));
}

const TOGETHER = 1; // seconds
/** comingIn, asked every frame: small ships within TOGETHER of others share their sound, as an incursion sends them all sector long. */
export function createArrivalEar() {
  let small = null; // when small ships were last heard, in the sim's time
  return (events, sim) => {
    const heard = comingIn(events, sim);
    for (const [ev, { kind }] of heard) {
      if (kind !== 'small' && kind !== 'pack') continue;
      if (small !== null && sim.time >= small && sim.time - small < TOGETHER) heard.delete(ev); // an earlier time: a new sector
      else small = sim.time;
    }
    return heard;
  };
}
