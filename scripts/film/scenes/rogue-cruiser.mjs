// The rogues' cruiser as a rough model, before any sim of it: how it flies and everything it fires (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md).
// Its flying is docs/mockups/rogue-cruiser/flight.js itself, round your own ship; its shots are drawn here, aimed at where you really are, so a
// miss is a miss (`missed` throws if the way out you fly does not take you out).
//
//   npm run film -- rogue-cruiser <out> [--stills] [--sound] [--mb 12]
import * as THREE from 'three';
import { createFlown } from '../../../docs/mockups/rogue-cruiser/flown.js';
import { GUNS } from '../../../docs/mockups/rogue-cruiser/guns-sheath.js';
import { charge, createFlight, kick, leave, lose, stepFlight } from '../../../docs/mockups/rogue-cruiser/flight.js';
import { burst, put } from '../../../docs/mockups/starwake-boss/fx.js';
import { createHearing } from '../../../src/audio/hearing.js';
import { cam, f, ride, sector, sim, sw, v } from '../kit.js';

const BLUE = 0x4fa8ff, ORANGE = 0xff8a2a, GREEN = 0x8dff4a, DT = 1 / 60, HIGH = new THREE.Vector3(0, 300, 0), YOU = Object.freeze({ least: 1 });
const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const A = (p) => p.toArray(), guns = (kind) => GUNS.flatMap((g, i) => (g.kind === kind ? [i] : [])), [LAMPS, SIEGE, BLOOM] = ['compact', 'hegemony', 'bloom'].map(guns);
let ship, s, t, fx, path, act, heard, told, sparks;

/** Empty space, you on `way(t)` (a place at `t` seconds), and it as `flight` says, `warm` seconds on already; `plays(t)` is what it does. */
function begin(way, flight, plays, { warm = 0, first = () => {} } = {}) {
  sector(9, { sectorSeed: 4243 }); // (a dark sky, its own red clear of it)
  for (const e of sim.enemies) e.alive = false;
  sim.spawnTimer = Infinity;
  ship?.remove();
  ship = createFlown(sw.gfx.scene); s = createFlight(flight); path = (q) => way(q).add(HIGH); act = plays; t = -warm; told = new Set(); sparks = [];
  heard = createHearing(cam);
  s.pos.add(HIGH); s.went.subVectors(path(t + DT), path(t)).divideScalar(DT); if (flight.speed === 0) s.vel.copy(s.went); // (already with you)
  first();
  for (let i = 0; i < Math.round(warm / DT); i++) step();
  step();
}
function step() {
  for (const e of sim.enemies) e.alive = false;
  ride(path, t);
  stepFlight(s, { pos: f.position, vel: f.velocity }, DT);
  fx = {};
  ship.show(s, {}, t); // (stood, so that its muzzles are where they are)
  if (t >= 0) act(t);
  for (const b of sparks) burst(fx, b.at, t - b.t, b.size, b.salt, b.hex ?? 0xff8a3a);
  sparks = sparks.filter((b) => t - b.t < 1);
  ship.show(s, fx, t);
  if (s.fins.some((o) => o.fire > 0.3)) once(`jet ${Math.floor(t / 0.5)}`, () => sw.audio.foe('explosive', heard(s.pos)));
  t += DT;
}
const once = (what, does) => { if (told.has(what)) return false; told.add(what); does(); return true; };
const bang = (at, size, hex) => { sparks.push({ at: A(at), t, size, salt: sparks.length + Math.floor(t * 10), hex }); sw.audio.explosion(size, heard(at, YOU)); };
/** How near you are to the line from `a` along `d`. */
const near = (a, d) => { const o = f.position.clone().sub(a); return o.addScaledVector(d, -o.dot(d)).length(); };
const missed = (what, far, least) => { if (far < least) throw new Error(`${what} came within ${far.toFixed(1)} of you`); };

// ---------- its attacks: each from `at` seconds, drawn into `fx`; `aim`s are where you were ----------
/** COMPACT, 1. A lamp on each side of the neck: a thin line each that follows you, holds still, burns. */
function lamps(at, { follow = 1.6, hold = 0.65, burn = 0.55 } = {}) {
  const aims = [];
  return () => {
    const u = t - at;
    if (u < 0 || u > follow + hold + burn) return;
    LAMPS.forEach((g, n) => {
      const [{ at: from, wide }] = ship.muzzles(g);
      if (u < follow) (aims[n] ??= f.position.clone().addScaledVector(f.velocity, -0.9)).lerp(f.position, 1 - Math.exp(-DT * 5));
      const d = aims[n].clone().sub(from).normalize(), to = from.clone().addScaledVector(d, 900);
      if (u < follow + hold) {
        put(fx, 'line', [A(from), A(to), 0.32, u < follow ? BLUE : 0xbfe0ff, u < follow ? 0.8 : 1.6]); put(fx, 'glow', [A(from), wide * (1 + 1.6 * (u / (follow + hold))), BLUE, 1]);
        if (n === 0) once(`line ${at}`, () => sw.audio.glassNote(follow, false, heard(s.pos, YOU))); if (n === 0 && u > follow) once(`hold ${at}`, () => sw.audio.glassNote(hold, true, heard(s.pos, YOU)));
      } else { put(fx, 'beam', [A(from), A(to), wide * 0.3, BLUE, 1]); put(fx, 'glow', [A(from), wide * 2, 0xbfe0ff, 1]); missed('a lamp', near(from, d), 5); once(`burn ${at}`, () => sw.audio.glassShot(true, heard(s.pos, YOU))); }
    });
  };
}
/** HEGEMONY, 3. One lane from one great barrel: it follows, lies still, then its shot goes down it and throws the ship back. */
function great(at, { follow = 1.9, hold = 0.9, gun = SIEGE[0] } = {}) {
  let from = null, d = null, aim = null;
  return () => {
    const u = t - at;
    if (u < 0) return;
    const [{ at: mouth, wide }] = ship.muzzles(gun);
    if (u < follow) { (aim ??= f.position.clone().add(v(26, 0, 0))).lerp(f.position, 1 - Math.exp(-DT * 4)); from = mouth.clone(); d = aim.clone().sub(from).normalize(); }
    if (u < follow + hold) {
      const lit = u < follow ? 0.5 : 1.1; lane(from, d, 760, wide, ORANGE, lit); put(fx, 'glow', [A(mouth), wide * (1 + 2.2 * u / (follow + hold)), 0xffb060, 1.2]);
      once(`lane ${at}`, () => sw.audio.boostTell(follow + hold, heard(s.pos, YOU)));
    } else {
      if (once(`shot ${at}`, () => sw.audio.explosion(34, heard(s.pos, YOU)))) kick(s, 34);
      const w = u - follow - hold, far = w * 640;
      if (w < 0.25) { put(fx, 'glow', [A(mouth), wide * 2.4 * (1 - w * 3), 0xffd090, 1.6]); put(fx, 'flame', [A(mouth), A(d), wide, 46 * (1 - w * 3), ORANGE, 1.6]); }
      if (far < 760) { put(fx, 'bolt', [A(from.clone().addScaledVector(d, far)), A(d), wide * 0.95, wide * 9, 0xffb050, 1.9]); lane(from, d, 760, wide, ORANGE, 0.5 * (1 - w / 1.2)); missed('the great shot', near(from, d), 12); }
    }
  };
}
/** A lane lit: two thin rails as far apart as what will come down it is wide, and lights running along between them. */
function lane(from, d, long, wide, hex, k) {
  const side = new THREE.Vector3().crossVectors(d, cam.position.clone().sub(from)).normalize().multiplyScalar(wide);
  for (const e of [1, -1]) put(fx, 'line', [A(from.clone().addScaledVector(side, e)), A(from.clone().addScaledVector(side, e).addScaledVector(d, long)), 0.22, hex, k]);
  for (let q = (t * 260) % 46; q < long; q += 46) put(fx, 'bolt', [A(from.clone().addScaledVector(d, q)), A(d), wide * 0.35, 13, hex, 0.8 * k]);
}
/** HEGEMONY, 4. A volley: each shell its own lit lane, laid once round where you will be, going one after another. */
function volley(at, { lights = 1.5, offs = [[-34, 6], [34, -4], [-68, -10], [66, 12]], ahead = 1.9 } = {}) {
  let lanes = null;
  return () => {
    const u = t - at;
    if (u < 0) return;
    const mouths = SIEGE.flatMap((g) => ship.muzzles(g));
    lanes ??= offs.map(([x, y], n) => { const from = mouths[n % 4].at.clone(), to = f.position.clone().addScaledVector(f.velocity, ahead).add(v(x, y, 0)); return { from, d: to.sub(from).normalize(), wide: mouths[n % 4].wide, at: lights + n * 0.17 }; });
    lanes.forEach((l, n) => {
      const w = u - l.at, far = w * 520;
      if (w < 0) { lane(l.from, l.d, 760, l.wide, ORANGE, 0.35 + 0.6 * Math.min(1, u)); put(fx, 'glow', [A(mouths[n].at), l.wide * 1.6, 0xffb060, 0.9]); return; }
      once(`shell ${at} ${n}`, () => sw.audio.foe('kinetic', heard(s.pos, YOU)));
      if (w < 0.12) put(fx, 'glow', [A(mouths[n].at), l.wide * 2 * (1 - w * 6), 0xffd090, 1.5]);
      if (far < 760) { put(fx, 'bolt', [A(l.from.clone().addScaledVector(l.d, far)), A(l.d), l.wide * 0.85, l.wide * 6, 0xffa040, 1.7]); missed(`shell ${n}`, near(l.from, l.d), 10); }
    });
  };
}
/** HEGEMONY, 5. Two great rockets out of one gun's two barrels, slow, turning after you; the shots you put in one (at `hits`) burst it. */
function rockets(at, { hits = [2.2, 3], speed = 92 } = {}) {
  const pair = [];
  return () => {
    const u = t - at;
    if (u < 0) return;
    if (u < 0.7) { for (const m of ship.muzzles(SIEGE[0])) put(fx, 'glow', [A(m.at), m.wide * (1 + u * 2), 0xff6a30, 1]); once(`pair ${at}`, () => sw.audio.boostTell(0.7, heard(s.pos, YOU))); return; }
    if (!pair.length) for (const [n, m] of ship.muzzles(SIEGE[0]).entries()) { const d = f.position.clone().sub(m.at).normalize().add(v(n ? 0.34 : -0.34, 0.16, 0)).normalize(); pair.push({ p: m.at.clone(), d, wide: m.wide }); sw.audio.foe('explosive', heard(s.pos, YOU)); }
    pair.forEach((r, n) => {
      if (r.gone) return;
      r.d.lerp(f.position.clone().sub(r.p).normalize(), 0.018).normalize(); r.p.addScaledVector(r.d, speed * DT).addScaledVector(s.went, DT * Math.min(1, u - 0.7));
      if (u > hits[n]) { r.gone = true; bang(r.p, 26, ORANGE); return; }
      const nose = A(r.p), tail = r.p.clone().addScaledVector(r.d, -15);
      put(fx, 'line', [A(tail), nose, r.wide * 0.88, 0x9a5a2a, 1]); put(fx, 'bolt', [nose, A(r.d), r.wide * 0.95, 7, 0xffd8a0, 0.8]); put(fx, 'line', [A(r.p.clone().addScaledVector(r.d, -5)), A(r.p.clone().addScaledVector(r.d, -3)), r.wide * 0.96, 0xfff0d0, 1]);
      put(fx, 'flame', [A(tail), A(r.d.clone().negate()), r.wide * 0.9, 26 + 8 * hash(Math.floor(t * 40), n), 0xff7a28, 1.6]); for (let i = 1; i < 9; i++) put(fx, 'smoke', [A(tail.clone().addScaledVector(r.d, -i * 6)), 1.2 + i * 0.3, 0x6a5a50, 0.4 * (1 - i / 9), i + n]);
      if (u > hits[n] - 0.6) for (let i = 0; i < 4; i++) { const k = ((t * 6 + i / 4) % 1); put(fx, 'bolt', [A(f.position.clone().lerp(r.p, k)), A(r.p.clone().sub(f.position).normalize()), 0.5, 10, 0x7fd0ff, 1.8]); }
    });
  };
}
/** BLOOM, 6. Thorns: one flat row out of a Bloom gun that spreads, then closes on you, all in one plane; a light lies along that plane first. */
function thorns(at, { gun = BLOOM[0], lights = 1.25, roll = 0.35, n = 9, lead = 1.75 } = {}) {
  let row = null;
  return () => {
    const u = t - at;
    if (u < 0) return;
    const [m] = ship.muzzles(gun), to = row?.to ?? f.position.clone().addScaledVector(f.velocity, lead), d = row?.d ?? to.clone().sub(m.at).normalize(), flat = new THREE.Vector3().crossVectors(d, v(0, 1, 0)).normalize().applyAxisAngle(d, roll);
    if (u < lights) { // the row shown where it will leave from, filling from the gun out
      for (let i = 0; i < n; i++) { const k = i / (n - 1) - 0.5; if (Math.abs(k) * 2 > u / (lights * 0.72)) continue; put(fx, 'bolt', [A(m.at.clone().addScaledVector(flat, k * 64).addScaledVector(d, 8)), A(d), m.wide * 0.4, 9, GREEN, 1.2]); }
      put(fx, 'line', [A(m.at.clone().addScaledVector(flat, -32 * Math.min(1, u))), A(m.at.clone().addScaledVector(flat, 32 * Math.min(1, u))), 0.3, GREEN, 1]); put(fx, 'glow', [A(m.at), m.wide * 1.8, GREEN, 0.9]);
      once(`thorns ${at}`, () => sw.audio.jetsTell(lights, heard(s.pos, YOU))); return;
    }
    row ??= { from: m.at.clone(), to: to.clone(), d: d.clone(), flat: flat.clone(), long: to.distanceTo(m.at) };
    once(`thrown ${at}`, () => sw.audio.foe('acid', heard(s.pos, YOU)));
    const w = u - lights, k = w / lead;
    if (k > 1.7) return;
    for (let i = 0; i < n; i++) {
      const o = i / (n - 1) - 0.5, wide = 64 + 60 * Math.sin(Math.min(1, k) * Math.PI) - 34 * k, p = row.from.clone().addScaledVector(row.d, 8 + k * row.long).addScaledVector(row.flat, o * wide);
      put(fx, 'bolt', [A(p), A(row.d), m.wide * 0.42, 12, GREEN, 1.7]);
      if (p.distanceTo(f.position) < 6) throw new Error('a thorn struck you');
    }
  };
}
/** BLOOM, 7. Spit: a stream of small blobs at where you are; keep moving across it. */
function spit(at, long, gun = BLOOM[1]) {
  const blobs = [];
  return () => {
    const u = t - at;
    if (u < 0) return;
    if (u < long && blobs.length < u / 0.11) { const [m] = ship.muzzles(gun); blobs.push({ p: m.at.clone(), d: f.position.clone().addScaledVector(f.velocity, 0.55).sub(m.at).normalize().add(v(hash(blobs.length) - 0.5, hash(blobs.length, 2) - 0.5, 0).multiplyScalar(0.03)), wide: m.wide }); if (blobs.length % 3 === 1) sw.audio.foe('acid', heard(s.pos)); }
    for (const b of blobs) { b.p.addScaledVector(b.d, 230 * DT).addScaledVector(s.went, DT); put(fx, 'bolt', [A(b.p), A(b.d), b.wide * 0.42, b.wide * 1.7, GREEN, 1.1]); }
  };
}
/** BLOOM, 8. The charge's beams: two peaks at the mouth of its shut skin light, and their beams meet ahead of it; they stand fixed to the ship. */
function jaws() {
  if (s.state !== 'shuts' && s.state !== 'run') return;
  const wind = s.state === 'shuts' ? ease(0, 1.4, s.since) : 1, on = s.state === 'run' ? ease(0, 0.25, s.since) * (1 - ease(3.4, 3.7, s.since)) : 0, point = ship.world(v(0, 0, -120));
  for (const e of [1, -1]) {
    const p = ship.world(v(e * 4.6, 0, -38.5 + (s.act > 0 ? 36 * s.act : 0)));
    put(fx, 'glow', [A(p), 3 + 11 * wind * (0.85 + 0.15 * Math.sin(t * 40)), GREEN, 1.2 * Math.max(wind * 0.8, on)]);
    if (on) put(fx, 'beam', [A(p), A(p.clone().lerp(point, on)), 1.2, GREEN, 1]);
  }
  if (on >= 1) { put(fx, 'glow', [A(point), 13 + 2 * Math.sin(t * 50), 0xd8ffb0, 1.4]); once('jaws', () => sw.audio.glassShot(true, heard(s.pos, YOU))); if (point.distanceTo(f.position) < 14) throw new Error('its beams were on you'); }
}
const slams = () => { if (s.state === 'shuts' && s.act < 0.05) once('slam', () => sw.audio.cageShuts(heard(s.pos, YOU))); if (s.state === 'run') once('launch', () => sw.audio.jetLeap(heard(s.pos, YOU))); };

// ---------- the cameras ----------
/** Behind you, `back` and `up` and `aside`; it looks past you at the ship. */
const behind = (back, up, aside = 0) => { const d = s.pos.clone().sub(f.position).setY(0).normalize(); return f.position.clone().addScaledVector(d, -back).add(v(-d.z * aside, up, d.x * aside)); };
const between = (k, high = 0) => f.position.clone().lerp(s.pos, k).add(v(0, high, 0));
const straight = (speed = 45, x = () => 0, y = () => 0) => (q) => v(x(q), y(q), -speed * q);
const HEAD = (far, x = 0, y = 30) => ({ at: [x, y, -far], ahead: [-x, -y, far], speed: 0 });
/** One attack seen from behind you. */
const attack = (words, seconds, way, flight, does, view = {}, more = {}) => ({ words, seconds, fov: 52, rigid: true, set: () => begin(way, { seed: 5, ...HEAD(300), ...flight }, does(), { warm: 1.5, ...more }), fly: step, eye: () => behind(view.back ?? 46, view.up ?? 13, view.aside ?? 0), at: () => between(view.look ?? 0.5, view.high ?? 0) });
const all = (...list) => (u) => { for (const a of list) a(u); };

export const SCENES = {
  runs: { words: 'Shut, it runs you down, as fast as you', seconds: 3.4, fov: 56, rigid: true, set: () => begin(straight(110, (q) => 10 * Math.sin(q * 1.3), (q) => 5 * Math.sin(q)), { seed: 3, at: [70, 34, 360], ahead: [-0.12, -0.06, -1], speed: 150, open: false }, () => slams(), { first: () => { s.goal.set(230, 60, -500); } }), fly: step, eye: () => f.position.clone().add(v(-20, 9, -44)), at: () => between(0.35) },
  opens: { words: 'It brakes, opens, and turns its prow on you', seconds: 3.8, fov: 50, rigid: true, set: () => begin(straight(40), { seed: 3, at: [240, 10, 190], ahead: [-0.1, 0, -1], speed: 150, open: false }, () => {}, { first: () => { s.goal.set(200, 10, -220); s.state = 'opens'; } }), fly: step, eye: () => f.position.clone().add(v(-24, 70, 170)), at: () => s.pos.clone() },
  glides: { words: 'Open, it glides round you. Its fins push it', seconds: 5.6, fov: 58, rigid: true, set: () => begin(straight(30), { seed: 3, ...HEAD(330, 0, 0), slides: [[0, 0, 0.1], [14, 42, 1.7], [-10, -46, 9]] }, () => {}), fly: step, eye: () => f.position.clone().add(v(300, 50, -130)), at: () => f.position.clone().add(v(0, 24, -215)) },
  seat: { words: 'A fin lights, and it goes the other way', seconds: 4.8, seat: true, set: () => begin(straight(34, (q) => 3 * Math.sin(q)), { seed: 3, ...HEAD(390, 0, -8), slides: [[0, 0, 0.3], [-62, 16, 2.4], [62, -14, 9]] }, () => {}), fly: step },
  lamps: attack('Compact: the burning light', 3.7, straight(45, (q) => 44 * ease(1.75, 2.5, q)), { slides: [[-46, 6, 9]] }, () => all(lamps(0.2)), { aside: -46, back: 62, up: 24, look: 0.4 }),
  missiles: attack('Compact: a lamp burns a missile. The next one gets by', 2.7, straight(45), { slides: [[0, 0, 9]] }, () => missile, { aside: 90, back: 50, up: 40, look: 0.6 }),
  great: attack('Hegemony: the great shot. Its fins catch the kick', 4.7, straight(45, (q) => -48 * ease(2.3, 3.1, q)), { slides: [[0, 0, 20]] }, () => all(great(0.1)), { aside: 150, back: 60, up: 60, look: 0.62 }),
  volley: attack('Hegemony: a volley, each shell in its own lane', 2.9, straight(45, (q) => 12 * Math.sin(q)), { slides: [[46, 0, 9]] }, () => all(volley(0.2)), { up: 44, back: 90, look: 0.45, aside: 30 }),
  rockets: attack('Hegemony: two great rockets. Shoot them down', 3.7, straight(45, (q) => 14 * Math.sin(q * 0.8)), { slides: [[-46, 10, 9]] }, () => all(rockets(0.1)), { aside: 60, back: 50, up: 24 }),
  thorns: attack('Bloom: the thorns, one flat row. Turn out of it', 3.6, straight(45, () => 0, (q) => 42 * ease(1.5, 2.7, q)), { slides: [[46, -6, 9]] }, () => all(thorns(0.1)), { up: 26, back: 64, aside: -30 }),
  spit: attack('Bloom: acid spit', 2.3, straight(45, (q) => 34 * Math.sin(q * 1.5)), { slides: [[-50, 0, 9]] }, () => all(spit(0, 2)), { aside: 40, up: 18 }),
  charge: attack('Bloom: the charge, as it launches. Break aside', 5, straight(20, (q) => -78 * ease(1.5, 3, q), (q) => 26 * ease(1.5, 3, q)), HEAD(560, 20, 20), () => all(jaws, slams), { up: 30, back: 90, look: 0.35, aside: 40 }, { warm: 0.02, first: () => { charge(s); } }),
  three: attack('Hurt: all three at once. One way is clear', 3.9, straight(45, () => 0, (q) => 58 * ease(1.7, 2.8, q)), { slides: [[0, 0, 20]] }, () => all(lamps(0.1, { follow: 1.5, hold: 0.8, burn: 0.7 }), volley(0.3, { offs: [[-40, 0], [-62, 4], [-84, -4], [-106, 0]], lights: 1.7 }), thorns(0.5, { roll: 0, lights: 1.2, gun: BLOOM[0] })), { up: 44, back: 84 }),
  lame: attack('A fin shot off. Now it must lean over to turn back', 5.4, straight(45, (q) => 6 * Math.sin(q)), { slides: [[50, 0, 2.2], [-62, 0, 9]] }, () => () => shootsOff(0, 1.2), { aside: -16, back: 50 }),
  leaves: attack('Badly hurt, it shuts and is gone', 4.4, straight(45), { slides: [[0, 0, 20]] }, () => () => { slams(); wounds(); }, { up: 16 }, { first: () => { lose(s, 0); s.hurt = true; leave(s); } }),
};
/** Two of your missiles, and one lamp: it lights the first and burns it; the second is home before it can turn to that. */
function missile() {
  const [{ at: from, wide }] = ship.muzzles(LAMPS[0]), mark = ship.world(v(0, 0, -20));
  for (const [n, at] of [[0, 0.3], [1, 1]]) {
    const u = t - at, home = 1.9; if (u < 0 || u > home) continue;
    if (n === 0 && u > 1.35) { once('shot down', () => bang(place(u, n, mark), 12, BLUE)); continue; }
    const p = place(u, n, mark), q = place(u - 0.03, n, mark), d = p.clone().sub(q).normalize();
    once(`missile ${n}`, () => sw.audio.foe('explosive', heard(f.position, YOU)));
    put(fx, 'bolt', [A(p), A(d), 1, 7, 0xe8f4ff, 1.4]); put(fx, 'flame', [A(p.clone().addScaledVector(d, -4)), A(d.clone().negate()), 1, 16, 0x7fc4ff, 1.4]);
    if (n === 0 && u > 0.75) { const k = u > 1.15; put(fx, k ? 'beam' : 'line', [A(from), A(p), k ? wide * 0.3 : 0.32, BLUE, k ? 1.3 : 1]); put(fx, 'glow', [A(from), wide * 1.8, BLUE, 1]); if (k) once('burnt', () => sw.audio.glassShot(false, heard(s.pos, YOU))); }
    if (n === 1 && u > home - 0.03) once('home', () => bang(mark, 26));
  }
}
const place = (u, n, mark) => { const k = Math.max(0, u / 1.9), from = path(t - u).add(v(n ? 4 : -4, -1, -6)); return from.lerp(mark, k * k * 0.6 + k * 0.4).add(v((n ? 30 : -30) * Math.sin(k * Math.PI), 12 * Math.sin(k * Math.PI), 0)); };
/** Your guns on fin `i` till it goes, at `at` seconds. */
function shootsOff(i, at) {
  const { mid, hinge } = ship.fin(i);
  if (t < at) { sw.input.fire = false; for (let k = 0; k < 7; k++) { const q = (t * 3.2 + k / 7) % 1; for (const e of [1, -1]) put(fx, 'bolt', [A(f.position.clone().add(v(e * 3, 0, -5)).lerp(mid, q)), A(mid.clone().sub(f.position).normalize()), 0.5, 11, 0x7fd0ff, 1.9]); } put(fx, 'glow', [A(mid), 6 + 5 * hash(Math.floor(t * 30)), 0xffe0b0, 1.2]); if (t > 0) once(`gun ${Math.floor(t / 0.12)}`, () => sw.audio.foe('kinetic', heard(f.position, YOU))); return; }
  once('off', () => { ship.drop(i, t); lose(s, i); bang(hinge, 44); });
  smokes(ship.fin(i).hinge);
}
const smokes = (p) => { for (let i = 0; i < 12; i++) { const age = ((t * 1.3 + i / 12) % 1); put(fx, 'smoke', [A(p.clone().addScaledVector(s.vel.clone().sub(s.went), -age * 0.9).add(v(hash(i) * 8 - 4, age * 9, hash(i, 2) * 8 - 4))), 4 + 9 * age, age < 0.2 ? 0xb06a30 : 0x3a3634, 0.5 * (1 - age), i]); } put(fx, 'glow', [A(p), 9 + 3 * Math.sin(t * 31), 0xff7a28, 0.9]); };
const wounds = () => { smokes(ship.fin(0).hinge); smokes(ship.world(v(3, 5, 10))); };
