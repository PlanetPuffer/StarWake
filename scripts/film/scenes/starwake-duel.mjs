// The last duel in open dark (src/sim/starwakefight.js), from the seat: the Starwake comes, changes its guns, breaks from
// your tail at boost, blinks out of a volley, throws flares at your missiles, and cloaks, its wake going on. For a change to how it fights or shows it.
import { seedFor } from '../../../src/gen/scene.js';
import { f, inShip, nose, sector, sim, slow, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
const SKY = seedFor('belt', 5);
let foe, held = false;
/** The duel `t` seconds in; then, with `far`, it that far before you, its nose `away` from you or on you, with `left` of its hull. */
function duel(t, far = 0, { away = true, left = 1, off = 0 } = {}) {
  slow(1);
  sw.input.fire = sw.input.secondary = held = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: SKY, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0 } });
  sim.invincible = true;
  foe = sim.starwake.foe;
  for (let s = 0; s < t; s += 1 / 60) { steer(foe.flight.position, 0.05); f.throttle = 0.5; sw.advance(1 / 60); }
  foe.dmg.hull = left * foe.dmg.hullMax;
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
/** Your seeker, held to a lock and let go. */
function missiles() {
  const s = sim.player.secondaries[0];
  held = s.phase !== 'locked' && s.charges > 0 && !(held && s.phase === 'idle');
  sw.input.secondary = held;
}
/** Only answer `id` is ready. */
const ready = (id) => { const { answers } = sim.starwake; for (const k of Object.keys(answers.waits)) answers.waits[k] = k === id ? 0 : 20; answers.gap = 0; };

export const SCENES = {
  comes: { words: '', seconds: 6, seat: true, set: () => duel(0.4), fly: () => after(false, 0.1, 0.4) },
  guns: { words: 'It changes both its guns, before your eyes', seconds: 8.5, seat: true, set: () => duel(17.2, 150), fly: () => after(false, 0.09, 0.45) },
  tail: { words: 'On its tail and hitting: it boosts away', seconds: 6, seat: true, set: () => { duel(22, 130); ready(null); }, fly: () => after(true, 0.1, 0.8) },
  blink: { words: 'A volley about to land: it blinks aside', seconds: 5, seat: true, set: () => { duel(8, 230, { away: false, off: 10 }); ready('phaseblink'); }, fly: () => after(true, 0.1, 0.4) },
  flares: { words: 'Your missiles: it throws flares', seconds: 6, seat: true, set: () => { duel(9, 260); ready('flares'); }, fly: () => { after(false, 0.12, 0.7); missiles(); } },
  cloak: { words: 'Badly hurt it cloaks. Its wake goes on: follow it', seconds: 8, seat: true, set: () => { duel(12, 130, { left: 0.72 }); ready('cloak'); sim.starwake.struck(0.05 * foe.dmg.hullMax); }, fly: () => after(true, 0.08, 0.8) },
  again: { words: 'And the next pair', seconds: 7, seat: true, set: () => duel(31.6, 140), fly: () => after(true, 0.08, 0.5) },
};
