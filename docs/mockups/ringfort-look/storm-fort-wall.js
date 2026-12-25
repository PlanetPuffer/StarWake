// A wall of the storm fort's, from its cradles to its end. Four rods on one line, the outermost first: each is kicked
// off its rail, lights its motors and goes, towing the line to the next, and the last tows the cable that feeds them all. They swing out across your way, brake,
// and open like jackknives, which spreads the line between them into wires; only then does the current run out from the
// fort, down the cable and along from rod to rod. Break a rod or the cable and all beyond it is dead.
import { lerp } from './parts.js';

const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u)), far = (a) => Math.hypot(...a), unit = (a) => { const l = far(a) || 1; return a.map((v) => v / l); };

/** Seconds: between one rod and the next, a rod's kick clear of its cradle, its flight, its opening, the current's run from the fort to the last rod. */
export const STEP = 0.32, KICK = 0.3, FLY = 1.6, OPEN = 0.75, RUN = 0.8;
const DRAWN = 3 * STEP + KICK + FLY + OPEN; // all four stood, the wires drawn
/** When all of it is live, after the first rod leaves. */
export const LIVE = DRAWN + 0.2 + RUN;

/** The line's own colour, before there is any current in it. */
const COPPER = [0.85, 0.5, 0.3];

/** Rod `n` (0 the innermost, that the cable feeds) of a wall `age` seconds old: `from` its berth ({p, n, ahead}), `to` its place, `face` the way it looks when it stands. */
function flight(n, age, { from, to, face }) {
  const since = age - (3 - n) * STEP, t = since - KICK, up = add(from.p, from.n, 20 * ease(-0.02, KICK, since)), s = Math.min(1, Math.max(0, t / FLY)), u = 1 - (1 - s ** 1.9) ** 2.5, l = far(sub(to, from.p)), P = [up, add(up, unit(add(from.ahead, from.n, 0.35)), l * 0.42), add(to, face, -l * 0.38), to];
  const at = (u) => { const v = 1 - u; return P[0].map((_, i) => v * v * v * P[0][i] + 3 * v * v * u * P[1][i] + 3 * v * u * u * P[2][i] + u * u * u * P[3][i]); };
  return { gone: since > 0, p: at(u), ahead: unit(sub(at(Math.min(1, u + 0.01)), at(Math.min(1, u + 0.01) - 0.02))), open: ease(FLY - 0.15, FLY + OPEN - 0.15, t), burn: t > 0 ? 1 - ease(0.55, 0.72, s) : 0, brake: s < 1 ? ease(0.66, 0.78, s) : 1 - ease(FLY, FLY + 0.25, t) };
}

/**
 * Draws wall `w` at `age` with the stage's tools `f`: `w.berths` its rods' four berths, the innermost rod's first; `w.places`, `w.face`;
 * `w.cradles` their numbers; `w.first` its first rod's place in the stage's pool; `w.lost` [rod, or -1 for the cable, seconds
 * after the start] the break; `w.end` when the fort lets it go. `wire(a, b, slack, seed)` is the way a wire hangs.
 */
export function drawWall(f, w, age, { beat, wire }) {
  if (age < 0) return;
  const [broken, at] = w.lost ?? [9, 1e9], cut = Math.min(at, w.end ?? 1e9), dead = (n) => (age > cut && (n >= broken || age > (w.end ?? 1e9)) ? age - (n >= broken ? at : w.end) : 0);
  const taut = 1 - ease(DRAWN - 0.6, DRAWN + 0.1, age), front = age > DRAWN + 0.2 ? ((age - DRAWN - 0.2) / RUN) * 4 : 0; // the current: 0 to 1 down the cable, then a rod's span each
  const cable = broken === -1 && age > at ? age - at : 0;
  const off = add(unit(sub(w.places[3], w.places[0])), [0, -0.9, 0]); // a dead rod falls away from the fort, and down
  const stood = [0, 1, 2, 3].map((n) => {
    const o = flight(n, age, { from: w.berths[n], to: w.places[n], face: w.face }), gone = dead(n);
    if (!o.gone) return { eye: w.berths[n].p, held: true };
    const live = gone ? 0 : ease(n + 0.7, n + 1, front);
    return { ...f.rods(w.first + n, { ...o, p: add(o.p, off, (0.8 + 0.12 * n) * (12 * gone + 7 * gone * gone)), live, down: gone * (0.35 + 0.12 * n), brake: o.brake + 0.25 * live * Math.max(0, Math.sin(age * 2.3 + n * 1.9)) ** 6 }), live };
  });
  // The cable home, and the line from each rod to the next: one until they open, then a wire at every horn.
  const drum = f.drum(w.cradles[0]), eye = stood[0].eye, lit = (n) => Math.min(1, Math.max(0, front - n)); // how far along span `n` the current has come
  if (!stood[0].held) {
    if (cable) { // it parts: each end whips back
      const c = mix(drum, eye, w.cutAt ?? 0.5), u = ease(0, 1.1, cable);
      if (u < 1) { f.wire(wire(drum, mix(c, drum, u), 0.8 * u, 1), { light: 0.6, hue: COPPER }); f.wire(wire(eye, mix(c, eye, u * 0.7), 0.9 * u, 2), { light: 0.6, hue: COPPER }); }
      if (cable < 0.5) { f.glow(c, 16, 2 * (1 - cable / 0.5)); f.burst(c, beat, 1.4 * (1 - cable / 0.5)); }
    } else if (!dead(0) || dead(0) < 1.2) f.wire(wire(drum, eye, 0.55 * taut + 0.5 * ease(0, 1, dead(0)), 1), { light: 0.6, thick: 1.8, hue: COPPER, run: dead(0) ? 0 : lit(0) });
  }
  for (let n = 1; n < 4; n++) {
    const a = stood[n - 1], b = stood[n], gone = Math.max(dead(n), dead(n - 1)), slack = gone ? ease(0, 0.8, gone) : 0;
    if (b.held || gone > 1.6) continue;
    if (a.held || flight(n, age, { from: w.berths[n], to: w.places[n], face: w.face }).open < 0.02) { f.wire(wire(a.eye, b.eye, 0.6 * taut, n + 2), { light: 0.6, thick: 1.4, hue: COPPER }); continue; }
    b.heads.forEach((h, k) => f.wire(wire(a.heads[k], h, gone ? slack * 0.7 : 0.35 * taut, n * 7 + k), { light: (gone ? 0.16 : 0.3) * (1 - ease(0.8, 1.6, gone)), hue: COPPER, run: gone ? 0 : lit(n) }));
    if (!gone && lit(n) >= 1) f.fence(a.heads, b.heads, w.first + n, beat, 0.6 * ease(n + 1, n + 1.4, front));
  }
  for (const s of stood) if (s.live) { f.lamp(s.eye, 26 * s.live, 110); for (const h of s.heads) f.glow(h, 2.6, 0.55 * s.live); }
  if (broken >= 0 && age > at && age < at + 0.7) { const u = (age - at) / 0.7, p = stood[broken].eye; f.glow(p, 14 + 20 * u, 1.3 * (1 - u), { kind: 2.2 + 0.3 * u }); }
}
