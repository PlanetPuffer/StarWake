// What the story's chapters leave you in ordinary runs: a wreck's drones, shy and then tame; with the wreck drones fitted,
// a crew coming to a hurt ship, mending it, and sent home by a hit; the light round a gate as it opens, and your hull
// mended as you go through. For a change to any of them (src/render/drones.js, src/sim/wreckcrews.js, src/render/gate.js,
// src/sim/litgate.js). The wreck drones and the gate alone: --only near,come,mend,weld,sent,gate,through.
import { f, inShip, point, run, sector, sim, sw, v } from '../kit.js';
import { seedFor } from '../../../src/gen/scene.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' };
const clear = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; };
const heard = (count, done, relic) => ({ heard: count, done, rank: 4, opened: 0, openedIn: 0, waiting: [], ...(relic && { relic }) });
const hurt = (share) => { sim.player.dmg.hull = share * sim.player.dmg.hullMax; };
let hulk = null;
/** A wreck field, the drones shy or (`done` 2) not, your ship `back` from one of its wrecks. */
function field(done, relic) {
  inShip('wayfarer', KIT);
  sector(5, { sectorSeed: seedFor('wrecks', 4242), twist: null, boss: null, mix: { kind: 'solo', wing: 0 }, voyage: heard(8, done, relic) });
  if (!sim.plan.wrecks.length) throw new Error('no wrecks');
  run(2);
  clear();
  f.position.set(0, 1500, 0);
  sw.advance(1 / 60);
  sw.view.redraw();
  // The gang at work whose side of its wreck the star lights best, and that way out from it.
  const drawn = sw.view.scene.getObjectByName('repair drones').instanceMatrix.array, sun = v(...sim.plan.star.pos).normalize();
  hulk = null;
  sim.plan.wrecks.forEach((w, i) => {
    const crew = Math.min(8, Math.floor(40 / sim.plan.wrecks.length));
    for (const g of [0, 1]) {
      const at = v(0, 0, 0); let n = 0;
      for (let k = g; k < crew; k += 2, n++) { const m = (i * crew + k) * 16 + 12; at.add(v(drawn[m], drawn[m + 1], drawn[m + 2])); }
      at.divideScalar(n);
      const c = w.pieces.flatMap((p) => p.centers).map((q) => v(...q)).sort((a, b) => a.distanceTo(at) - b.distanceTo(at))[0], out = at.clone().sub(c).normalize(), lit = out.dot(sun) - Math.abs(out.y);
      if (!hulk || lit > hulk.lit) hulk = { at, out, lit, side: out.clone().cross(v(0, 1, 0)).normalize() };
    }
  });
}
const beside = (off, along, up) => hulk.at.clone().addScaledVector(hulk.out, off).addScaledVector(hulk.side, along).add(v(0, up, 0));
const go = (u, a, b, at) => { f.position.lerpVectors(a, b, u); f.velocity.copy(b).sub(a).normalize().multiplyScalar(30); point(at); };

const middle = (u) => beside(175 - 70 * u, -34 + 10 * u, 12);
/** In a wreck field with the wreck drones fitted, hurt, just too far off for them. */
function wounded() {
  field(2, 'wreckdrones');
  hurt(0.35);
  hold(middle(0));
  run(4.5);
  hold(middle(0));
}
const hold = (at) => { f.position.copy(at); f.velocity.set(0, 0, 0); f.throttle = 0; point(hulk.at); };
/** Beside the wreck, its crew at your hull. */
function tended() {
  wounded();
  for (let i = 0; i < 30; i++) { hold(middle(1)); clear(); run(0.1); }
  hold(middle(1));
}
/** Your ship from beside it, the wreck beyond. */
const beyond = (off, up) => f.position.clone().addScaledVector(hulk.out, 16).addScaledVector(hulk.side, off).add(v(0, up, 0));
/** The drone at your ship that lies furthest `side` (1 right, -1 left): where it is drawn, and its own right, up and stern. */
function helper(side) {
  const m = sw.view.scene.getObjectByName('repair drones').instanceMatrix.array, out = v(side, 0, 0).applyQuaternion(f.quaternion);
  let best = null;
  for (let i = 0; i < m.length; i += 16) {
    const at = v(m[i + 12], m[i + 13], m[i + 14]), off = at.clone().sub(f.position);
    if (off.length() < 14 && (!best || off.dot(out) > best.off)) best = { at, off: off.dot(out), axes: [0, 4, 8].map((k) => v(m[i + k], m[i + k + 1], m[i + k + 2]).normalize()) };
  }
  if (!best) throw new Error('no drone at your ship');
  return best;
}
let shown = null;
/** `x`, `y`, `z` off the drone shown, by its own axes as the scene began. */
const off = (x, y, z) => shown.at.clone().addScaledVector(shown.axes[0], x).addScaledVector(shown.axes[1], y).addScaledVector(shown.axes[2], z);
/** An ordinary sector with the first chapter done, hurt, at the moment its gate opens. */
function opening() {
  inShip('wayfarer', KIT);
  sector(5, { sectorSeed: 4248, boss: null, mix: { kind: 'solo', wing: 0 }, voyage: heard(4, 1) });
  for (let i = 0; i < 3000 && !sim.gate; i++) { clear(); hurt(0.55); run(0.1); }
  if (!sim.gate) throw new Error('no gate');
}
/** `back` out from the gate, `off` to its side and `up`. */
const from = (back, off, up) => { const { pos, normal: n } = sim.gate; return pos.clone().addScaledVector(n, back).add(v(-n.z * off, up, n.x * off)); };

export const SCENES = {
  shy: { words: 'Small drones work at every wreck. At first they scatter', seconds: 5, seat: true, set: () => field(1), fly: (u) => { clear(); go(Math.min(1, u * 1.25), beside(190, -50, 16), beside(75, -14, 8), hulk.at); } },
  tame: { words: 'After chapter 2 they stay, and turn their lights to you', seconds: 6, seat: true, set: () => field(2), fly: (u) => { clear(); go(Math.min(1, u * 1.25), beside(150, -40, 14), beside(30, -7, 4), hulk.at); } },
  near: { words: 'Your hull is low. Fly near a wreck', seconds: 4, seat: true, set: wounded, fly: (u) => { clear(); go(u, middle(0), middle(0.55), hulk.at); } },
  come: { words: 'Its repair drones come to your ship', seconds: 5, set: () => { wounded(); hold(middle(0.4)); }, fly: (u) => { clear(); hold(middle(0.4 + 0.6 * u)); }, eye: () => beyond(-15, 5), at: () => f.position.clone().addScaledVector(hulk.out, -6), rigid: true },
  mend: { words: 'They weld your hull, and the hull bar climbs', seconds: 8, seat: true, set: tended, fly: () => { clear(); hold(middle(1)); } },
  weld: { words: 'Small machines: a welding arm, a coil of plate, thrusters that swing', seconds: 6, set: () => { tended(); shown = helper(-1); }, fly: () => { clear(); hold(middle(1)); }, eye: (u) => off(2.2 + 0.7 * u, 1.3, -1.5 - 0.5 * u), at: () => off(0.1, 0, -0.5), rigid: true },
  sent: { words: 'A hit sends them home', seconds: 4, set: tended, fly: (u) => { clear(); hold(middle(1)); if (u > 0.25 && u < 0.3) hurt(0.4); }, eye: () => beyond(-15, 5), at: () => f.position.clone().addScaledVector(hulk.out, -6), rigid: true },
  gate: { words: 'After chapter 1, a light runs round every gate as it opens', seconds: 6, set: opening, eye: (u) => from(120 - 12 * u, 26, 6), at: () => from(0, 0, 0) },
  through: { words: 'Fly through, and it mends 5% of your hull', seconds: 5, seat: true, set: () => { opening(); run(2.5); }, fly: (u) => { hurt(Math.max(0.55, sim.player.dmg.hull / sim.player.dmg.hullMax)); go(u, from(250, 0, 0), from(3, 0, 0), sim.gate.pos); } },
};
