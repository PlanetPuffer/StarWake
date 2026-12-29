// The last duel in open dark (src/sim/starwakefight.js), from the seat: the Starwake faces you, changes its guns, breaks from
// your tail, draws you in, bursts its arcs, dashes, sends its light, comes three times at the last, and stops; the road lights. For a change to how it fights or shows it.
import { seedFor } from '../../../src/gen/scene.js';
import { f, inShip, nose, sector, sim, slow, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
const SKY = seedFor('belt', 11);
let foe;
/** Its answers and its second gun held, so that no ring, cloud or shell of the way here hangs in the picture. */
const hush = () => { sim.starwake.answers.gap = 1; for (const w of foe.kit.secondaries) w.charges = 0; };
/** The duel `t` seconds in; then, with `far`, it that far before you, its nose `away` from you or on you, with `left` of its hull. */
function duel(t, far = 0, { away = true, left = 1, off = 0 } = {}) {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: SKY, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0, dark: true } });
  sim.invincible = true;
  foe = sim.starwake.foe;
  for (let s = 0; s < t; s += 1 / 60) { steer(foe.flight.position, 0.05); f.throttle = 0.5; if (t - s < 8) hush(); sw.advance(1 / 60); }
  foe.dmg.hull = left * foe.dmg.hullMax;
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o)); // nothing left over from the way here
  sim.projectiles.forEachActive((b) => sim.projectiles.kill(b));
  sim.spores.clear();
  if (!far) return;
  foe.flight.position.copy(f.position).addScaledVector(nose(), far).add(v(off, off * 0.4, 0).applyQuaternion(f.quaternion));
  foe.flight.quaternion.copy(f.quaternion);
  if (!away) foe.flight.quaternion.multiply(f.quaternion.clone().setFromAxisAngle(v(0, 1, 0), Math.PI));
  foe.flight.velocity.copy(v(0, 0, -60).applyQuaternion(foe.flight.quaternion));
}
/** After it as a good hand flies: your nose on it, the trigger held as it bears. */
function after(fire = true, ease = 0.07, throttle = 0.7) {
  const { target, lead, hasLead } = sim.player, at = target === foe && hasLead ? lead : foe.flight.position;
  steer(at, ease);
  f.throttle = throttle;
  sw.input.fire = fire && at.clone().sub(f.position).angleTo(nose()) < 0.16 && !foe.hidden;
}
/** Only answer `id` is ready, and no dash. */
const ready = (id) => { sim.starwake.great.nextAt = Infinity; const { answers } = sim.starwake; for (const k of Object.keys(answers.waits)) answers.waits[k] = k === id ? 0 : 20; answers.gap = 0; };

/** The last pass begun, or the ending `t` seconds in. */
const last = () => { duel(20, 170); foe.dmg.hull = 0.04 * foe.dmg.hullMax; sim.starwake.road.communion.done = true; }; // (Communion comes before the last pass)
const ending = (t) => { duel(20, 90); sim.starwake.beaten(); for (let s = 0; s < t; s += 1 / 60) { f.throttle = 0.35; sw.advance(1 / 60); } };
let way = null;
/** Aside, `sign` right or left, as its last plates lift and while it goes, no further round than keeps it in the picture. */
const aside = (sign) => { const { great } = sim.starwake; if (great.mode === 'goes' || (great.mode === 'sign' && great.t > great.warns - 0.3)) { way ??= v(sign * 56, 14, -80).applyQuaternion(f.quaternion).normalize(); steer(f.position.clone().addScaledVector(way, 100), 0.06); f.throttle = 1; } else { way = null; after(false, 0.1, 0.5); } };

/** The last pass from behind your ship and over it, the way it comes from kept in the picture: `line` from you to it, held from when it goes; `stands` where the camera is. */
let line = null, stands = null, looks = null;
function watch() {
  const { great } = sim.starwake, up = v(0, 1, 0);
  const now = foe.flight.position.clone().sub(f.position).normalize();
  line ??= now.clone();
  if (great.mode !== 'goes') line.lerp(now, 0.09).normalize();
  const side = line.clone().cross(up).normalize(), at = f.position.clone().addScaledVector(line, -30).addScaledVector(up, 11).addScaledVector(side, 12);
  stands = stands ? stands.lerp(at, great.mode === 'goes' ? 0.02 : 0.2) : at;
  looks = f.position.clone().addScaledVector(line, 60);
  return stands;
}

export const SCENES = {
  guns: { words: 'It turns on itself to face you, and changes its guns', seconds: 6, seat: true, set: () => { duel(17.2, 110); ready(null); }, fly: () => { hush(); after(true, 0.1, 0.5); } },
  tail: { words: 'On its tail: it breaks away, before you', seconds: 4, seat: true, set: () => { duel(10, 90); ready(null); }, fly: () => after(true, 0.12, 0.8) },
  clamp: { words: 'You run: its clamp draws you in', seconds: 4, seat: true, set: () => { duel(10, 480, { away: false }); ready('tractorclamp'); sim.starwake.drive.rest = 2; }, fly: () => { for (const w of foe.kit.secondaries) w.charges = 0; after(false, 0.12, 0.2); } },
  arcs: { words: 'You come close: its arcs', seconds: 3.5, seat: true, set: () => { duel(10, 34); ready('arcburst'); }, fly: () => after(true, 0.12, 0.5) },
  dash: { words: 'The dash: its plates lift, then it comes', seconds: 5.5, seat: true, set: () => { duel(10, 190, { away: false }); ready(null); sim.starwake.great.nextAt = 0; }, fly: () => aside(1) },
  light: { words: 'Its light flies its last pass again', seconds: 6.5, seat: true, set: () => { duel(31, 110); ready(null); }, fly: () => after(true, 0.1, 0.5) },
  pass: { words: 'The last pass', seconds: 12.6, hud: 'comms', eye: watch, at: () => looks, set: () => { line = stands = null; last(); }, fly: () => aside(sim.starwake.great.pass === 1 ? -sim.starwake.great.side : 1) },
  end: { words: '', seconds: 6, seat: true, set: () => ending(9), fly: () => { f.throttle = 0.3; } },
  road: { words: '', seconds: 11.8, seat: true, set: () => ending(17.1), fly: () => { f.throttle = 0.8; } },
};
