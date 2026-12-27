// The upgrades only the Compact's capital ship has (src/sim/capitalown.js): bought in the hangar's Capital tab; Shelter, your shield
// coming back far from the ship and near it; Pull-back, shot down in a fleet battle and in its bay a moment later, and out again.
import { battle, engage, eye, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

const OWN = ['shelter', 'pullback'];
const click = (s) => document.querySelector(s).click();
const once = {}; // what a scene has done
const at = (u, when, name, act) => { if (u >= when && once[name] !== sim) { once[name] = sim; act(); } };
/** The Compact's pilot, its ship with `own`; the run goes on. */
function pilot(own) {
  document.getElementById('dock').hidden = own.length > 0; // the hangar's, left open by the tab's scene
  sw.run.over = false;
  inShip('wayfarer', { side: 'compact' });
  sw.run.home = { broken: [], hit: [], lost: false, levels: {}, own };
}
const cap = () => sim.home.cap;
/** `x, y, z` in your ship's own frame. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(cap().flight.quaternion).add(cap().flight.position);
/** A squadron sector beside your ship, nobody near, your shield just shot away, you `off` its flank and turned along it. */
function bare(off, own) {
  pilot(own);
  sector(9, { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 2, capital: 'meridian' } });
  sim.phaseTimer = 1e9;
  run(4);
  f.position.copy(by(off, 30, 340));
  f.velocity.copy(cap().flight.velocity);
  point(by(off * 0.5, 30, -400));
  f.throttle = 0;
  Object.assign(sim.player.dmg, { shield: 0, regenTimer: sim.player.dmg.regenDelay });
}
const still = () => { f.velocity.copy(cap().flight.velocity); f.throttle = 0; };
let foe = null;
/** A fleet battle some way in, you at the other ship. */
function war() {
  pilot(OWN);
  battle();
  run(22);
  const theirs = sim.capitals.find((c) => c !== cap());
  foe = theirs.parts.find((p) => p.alive && !p.hidden && p.role === 'battery') ?? theirs.parts.find((p) => p.alive);
  f.position.copy(foe.flight.position).add(v(...foe.mount.up).applyQuaternion(theirs.flight.quaternion).multiplyScalar(260));
  f.velocity.set(0, 0, 0);
  point(foe.flight.position);
}
/** A shot that would end you. */
function killing() {
  sim.invincible = false;
  sim.player.guard = 0;
  Object.assign(sim.player.dmg, { shield: 0, hull: sim.player.dmg.hullMax * 0.2 });
  sim.projectiles.spawn({ pos: f.position.clone().add(v(0, 2, -4)), vel: v(0, -100, 300), damage: 500, owner: 'enemy', life: 1, radius: 0.8 });
}

export const SCENES = {
  tab: {
    words: '', seconds: 11,
    set: () => {
      pilot([]);
      sector();
      sw.progress.capitals = { compact: { broken: [], levels: { bays: 2, decks: 1 } } };
      sw.progress.credits = 24500;
      sw.run.over = true;
      sw.showRunOver({ sector: 9, capital: { design: 'meridian', broken: ['bays'] } }, { still: true });
      click('.ro-capital button');
      delete once.a; delete once.b;
    },
    fly: (u) => { at(u, 0.45, 'a', () => click('.cap-up.shelter .cap-buy')); at(u, 0.7, 'b', () => click('.cap-up.pullback .cap-buy')); },
    eye: () => eye, at: () => f.position,
  },
  far: { words: 'Shelter: far from your capital ship, your shield takes its time', seconds: 8, seat: true, top: 150, set: () => bare(1500, OWN), fly: still },
  near: { words: 'Near the ship it comes back twice as fast', seconds: 8, seat: true, top: 150, set: () => bare(330, OWN), fly: still },
  shotdown: {
    words: 'Pull-back: once a sector, as you would be shot down...', seconds: 9, seat: true, top: 170,
    set: () => { war(); delete once.kill; },
    fly: (u) => { if (!sim.player.landing) engage(foe); at(u, 0.5, 'kill', () => { sw.input.fire = false; killing(); }); },
  },
  bay: {
    words: '...your ship pulls you into its bay', seconds: 5,
    set: () => { war(); killing(); run(0.2); }, fly: () => {},
    eye: () => { const l = sim.player.landing; return l ? by(l.bay.center[0] * 1 + l.bay.open[0] * 120, l.bay.center[1] + 28, l.bay.center[2] - 60) : eye; },
    at: () => f.position, rigid: true, fov: 50,
  },
  out: {
    words: 'Repair, and go again', seconds: 6, seat: true, top: 170,
    set: () => { war(); killing(); run(3); sim.player.dmg.hull = sim.player.dmg.hullMax; delete once.go; },
    fly: (u) => at(u, 0.25, 'go', () => click('#landing-bay .dock-launch')),
  },
};
