// The upgrades only the Bastion and only the Hive-ark have (src/sim/capitalown.js): Foundry, a free item as you land; Veil, missiles
// after you far from the ark and near it; Old codes, a false order that holds the enemy's next group back. The Meridian's: capital-own.mjs.
import { engage, eye, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

const click = (s) => document.querySelector(s).click();
const once = {}; // what a scene has done
const at = (u, when, name, act) => { if (u >= when && once[name] !== sim) { once[name] = sim; act(); } };
const DESIGN = { hegemony: 'bastion', bloom: 'hiveark' }, FOE = { hegemony: 'compact', bloom: 'hegemony' };
/** The pilot of `side`, its ship with `own`; the run goes on. */
function pilot(side, own) {
  document.getElementById('dock').hidden = own.length > 0; // the hangar's, left open by the tab's scene
  sw.run.over = false;
  inShip('wayfarer', { side });
  sw.run.home = { broken: [], hit: [], lost: false, levels: {}, own };
}
const cap = () => sim.home.cap;
/** `x, y, z` in your ship's own frame. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(cap().flight.quaternion).add(cap().flight.position);
/** Your own space beside your ship, its attackers held off unless `calm` is false. */
function home(side, own, calm = true) {
  pilot(side, own);
  sector(9, { territory: { kind: 'yours', sides: [FOE[side]] }, mix: { kind: 'squadron', role: 'defence', wing: side === 'bloom' ? 0 : 2, capital: DESIGN[side] } });
  if (calm) sim.phaseTimer = 1e9;
  document.body.dataset.mode = 'playing'; // the HUD: after a tab's scene in the same page it is still the hangar's
  run(calm ? 4 : 0.2);
}
/** The hangar's tab for `side`, nothing of its own bought. */
function tab(side) {
  pilot(side, []);
  sector();
  sw.progress.capitals = { [side]: { broken: [], ...(side === 'hegemony' && { levels: { bays: 2, decks: 1 } }) } };
  sw.progress.credits = 24500;
  sw.run.over = true;
  sw.showRunOver({ sector: 9, capital: { design: 'bastion', broken: ['bays'] } }, { still: true });
  click('.ro-capital button');
  for (const k of Object.keys(once)) delete once[k];
}
/** You `off` the ark's flank, turned along it, its next missiles due. */
let fired = 0;
function beside(off) {
  home('bloom', ['veil']);
  f.position.copy(by(off, 60, -380));
  point(by(off, 60, 900));
  fired = 0;
}
/** You fly on along the ark; missiles come from ahead of you, wide, and turn in on you if they can. */
function underFire() {
  f.throttle = 0.45;
  if (sim.time < fired) return;
  fired = sim.time + 1.8;
  const side = Math.floor(sim.time) % 2 ? 1 : -1, way = v(0, 0, -1).applyQuaternion(f.quaternion), wide = v(1, 0, 0).applyQuaternion(f.quaternion);
  for (const k of [0, 1, 2]) {
    const pos = f.position.clone().addScaledVector(way, 330).addScaledVector(wide, side * (50 + 18 * k)).add(v(0, 14 * (k - 1), 0));
    const vel = f.position.clone().addScaledVector(wide, side * 70).sub(pos).normalize().multiplyScalar(95);
    sim.ordnance.spawn({ kind: 'missile', pos, vel, damage: 1, life: 6, turnRate: 1.2, speed: 95, target: sim.player, targetId: sim.player.id, owner: 'enemy', source: null, side: 'hegemony' });
  }
}
/** The last wave of a home sector, `on` seconds after its first group. */
function lastWave(on) {
  home('bloom', ['oldcodes'], false);
  sw.input.fire = false;
  for (let t = 0; t < 200 && sim.waveIndex + 1 < sim.waveTotal; t += 0.5) { run(0.5); sim.killAllEnemies(); }
  if (sim.waveIndex + 1 !== sim.waveTotal) throw new Error('the last wave never came');
  f.position.copy(by(420, 80, 300));
  point(by(1400, 80, -500));
  run(on);
}

/** You turn on the nearest of them and fire. */
function hunt() {
  const foes = sim.enemies.filter((e) => e.alive && !e.friendly).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position));
  if (foes[0]) engage(foes[0]);
  else { sw.input.fire = false; f.throttle = 0.3; }
}

// The Bastion's last: a scene after one that ends in its bay would open in that bay's panel.
export const SCENES = {
  ark: {
    words: '', seconds: 7, set: () => tab('bloom'),
    fly: (u) => { at(u, 0.45, 'a', () => click('.cap-up.veil .cap-buy')); at(u, 0.7, 'b', () => click('.cap-up.oldcodes .cap-buy')); }, eye: () => eye, at: () => f.position,
  },
  far: { words: 'Far from the Hive-ark, missiles turn after you', seconds: 6, seat: true, top: 150, set: () => beside(1700), fly: underFire },
  near: { words: 'Veil: near it, they lose you and fly on straight', seconds: 8, seat: true, top: 150, set: () => beside(330), fly: underFire },
  codes: { words: 'Old codes: once a sector, a false order holds back the rest of a wave', seconds: 8, seat: true, top: 170, set: () => lastWave(0), fly: hunt },
  late: { words: 'Twenty seconds later they come', seconds: 7, seat: true, top: 170, set: () => { lastWave(0); for (let t = 0; t < 40 && !sim.enemies.some((e) => e.alive && !e.friendly); t += 0.1) run(0.1); run(20); }, fly: hunt },
  bastion: { words: '', seconds: 5, set: () => tab('hegemony'), fly: (u) => at(u, 0.6, 'a', () => click('.cap-up.foundry .cap-buy')), eye: () => eye, at: () => f.position },
  foundry: {
    words: 'Foundry: each time you land, one free item', seconds: 8, seat: true, top: 170,
    set: () => {
      home('hegemony', ['foundry']);
      Object.assign(sim.player, { consumables: [{ id: 'repairkit', count: 0 }, { id: 'shieldcell', count: 2 }], pick: 0 });
      const bay = cap().plan.bays[0], out = v(...bay.open);
      f.position.copy(by(bay.center[0] + out.x * 190, bay.center[1] + out.y * 190, bay.center[2] + out.z * 190));
      point(by(...bay.center));
    },
    fly: () => {
      if (sim.player.landing) return;
      const bay = cap().plan.bays[0];
      point(by(...bay.center));
      f.velocity.copy(by(...bay.center).sub(f.position).normalize().multiplyScalar(80)).add(cap().flight.velocity);
      f.throttle = 0.4;
    },
  },
};
