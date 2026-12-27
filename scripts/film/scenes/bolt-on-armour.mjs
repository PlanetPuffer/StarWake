// The Bastion's Bolt-on armour (src/sim/boltarmour.js, src/gen/shipkit/boltplates.js): bought in the tab, put on in the bay, shot off
// a plate at a time, whole again after the next landing; on three ships.
import { eye, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';
import { placeOf, wholeSet } from '../../../src/sim/boltarmour.js';
import { trackIds } from '../../../src/sim/progress.js';

const click = (s) => document.querySelector(s).click();
const SKY = 77; // a sector whose star lights a ship well
let done = new Set(), id = 'wayfarer';
/** `act` once, as `u` of the scene has gone. */
const at = (u, when, act) => { if (u >= when && !done.has(when)) { done.add(when); act(); } };
/** Out of the bay; its panel (which would hold the page's own state) put out of sight. */
const panel = (on) => { const el = document.querySelector('[aria-label="Hangar bay"]'); if (el) el.style.display = on ? '' : 'none'; document.body.dataset.mode = on ? 'aboard' : 'playing'; };
const launch = () => { sim.launch(); panel(false); };
/** You in ship `ship` for the Hegemony, its plates `left` on it (none: null), beside the Bastion, nothing coming. */
function home(ship, left = null) {
  done = new Set();
  id = ship;
  document.getElementById('dock').hidden = true;
  sw.run.over = false;
  sw.progress.fleet[ship] = { ...sw.progress.fleet.wayfarer, tracks: Object.fromEntries(trackIds(ship).map((t) => [t, 3])) };
  inShip(ship, { side: 'hegemony', secondaries: ['seeker', 'swarm'], modules: ['drone'] });
  sw.run.home = { broken: [], hit: [], lost: false, levels: {}, own: ['armour'] };
  sw.run.plates = left;
  if (sw.run.entry) sw.run.entry.plates = left;
  sector(9, { sectorSeed: SKY, territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 2, capital: 'bastion' } });
  sim.phaseTimer = 1e9;
  panel(false);
  run(4);
}
const cap = () => sim.home.cap;
const by = (x, y, z) => v(x, y, z).applyQuaternion(cap().flight.quaternion).add(cap().flight.position);
/** `out` from the mouth of its first bay. */
const mouth = (out) => { const { center, open } = cap().plan.bays[0]; return by(...center.map((c, i) => c + open[i] * out)); };
/** You on open space, away from everything, wearing `left`. */
function open(ship, left = wholeSet(ship)) {
  home(ship, left);
  Object.assign(sim.player.dmg, { shield: 0, regenTimer: 1e9 }); // down, and it stays down
  f.position.set(300, 240, 900);
  const sun = v(...sim.plan.star.pos).sub(f.position).setY(0).normalize().applyAxisAngle(v(0, 1, 0), 0.6);
  point(f.position.clone().addScaledVector(sun, -500)); // the light over your shoulder
}
const RADII = 70;
/** A shot that hits you on plate `i`, `share` of your hull in it, from outside and before it: your shield is down. */
function shot(i, share = 0.06) {
  const { player } = sim, [x, z] = placeOf(id, player.radius, i), on = v(x, 0.5, z), way = v(x * 0.55, 0.42 * player.radius, Math.min(z, 0) - 1.5 * player.radius).normalize();
  sim.invincible = false;
  player.guard = 0;
  player.dmg.shield = 0;
  player.dmg.hull = player.dmg.hullMax;
  const pos = on.clone().addScaledVector(way, RADII).applyQuaternion(f.quaternion).add(f.position);
  sim.projectiles.spawn({ pos, vel: way.clone().applyQuaternion(f.quaternion).multiplyScalar(-260).add(f.velocity), damage: share * player.dmg.hullMax, owner: 'enemy', life: 2, radius: 0.5 });
}
const hits = (list) => (u) => { f.throttle = 0.35; for (const [when, i, share] of list) at(u, when, () => shot(i, share)); };
/** `x, y, z` off you, in your ship's own frame. */
const off = (x, y, z) => v(x, y, z).applyQuaternion(f.quaternion).add(f.position);
const beside = (x, y, z) => ({ rigid: true, eye: () => off(x, y, z), at: () => off(0, 0, -0.4) });

export const SCENES = {
  tab: {
    words: '', seconds: 4.5,
    set: () => {
      home('wayfarer');
      sw.run.home.own = [];
      sw.progress.capitals = { hegemony: { broken: [], levels: { bays: 2, decks: 1 }, own: ['foundry'] } };
      sw.progress.credits = 24500;
      sw.run.over = true;
      sw.showRunOver({ sector: 9, capital: { design: 'bastion', broken: ['bays'] } }, { still: true });
      click('.ro-capital button');
    },
    fly: (u) => at(u, 0.55, () => click('.cap-up.armour .cap-buy')), eye: () => eye, at: () => f.position,
  },
  out: {
    words: 'You leave its bay wearing armour', seconds: 6.5, cut: true,
    set: () => { home('wayfarer'); f.position.copy(mouth(90)); point(mouth(0)); for (let t = 0; t < 12 && sim.player.landing?.phase !== 'aboard'; t += 0.1) { point(mouth(0)); f.velocity.copy(mouth(0).sub(f.position).setLength(70)).add(cap().flight.velocity); f.throttle = 0.4; run(0.1); } run(0.2); launch(); run(0.1); },
    fly: (u) => { f.throttle = u < 0.35 ? 0.2 : 0.5; }, eye: () => off(6.5, 3.4, -11 + 5 * Math.min(1, (sim.time % 100) / 100)), at: () => f.position, rigid: true,
  },
  wayfarer: { words: 'Hits that get past your shield break a plate off', seconds: 8.5, seat: true, top: 150, set: () => open('wayfarer'), fly: hits([[0.12, 5], [0.3, 2], [0.48, 4], [0.66, 3], [0.84, 0]]) },
  near: { words: 'Its clamps stay, with a torn corner in them', seconds: 6, ...beside(-4.4, 4.2, 6.6), set: () => open('wayfarer', [1, 1, 1, 1, 0, 1]), fly: hits([[0.1, 3], [0.4, 5], [0.65, 1]]) },
  again: {
    words: 'Back into the bay, and you leave it whole again', seconds: 9.5, seat: true, top: 150,
    set: () => { home('wayfarer', [0, 1, 0, 0, 1, 0]); f.position.copy(mouth(170)); point(mouth(0)); },
    fly: (u) => {
      const l = sim.player.landing;
      if (l?.phase === 'aboard') { if (u < 0.6) panel(true); at(u, 0.6, launch); return; }
      if (l || done.has(0.6)) { if (!l) panel(false); f.throttle = 0.5; return; }
      point(mouth(0));
      f.velocity.copy(mouth(0).sub(f.position).setLength(85)).add(cap().flight.velocity);
      f.throttle = 0.4;
    },
  },
  ironclad: { words: 'Every ship wears it: the Ironclad', seconds: 6, ...beside(5.4, 4.4, -8.4), set: () => open('ironclad'), fly: hits([[0.3, 2], [0.55, 0], [0.78, 4]]) },
  switchblade: { words: 'The Switchblade', seconds: 6, seat: true, top: 150, set: () => open('switchblade'), fly: hits([[0.25, 3], [0.5, 0], [0.75, 2]]) },
};
