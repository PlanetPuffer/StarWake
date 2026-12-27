// The story's second chapter: a recording found, its card, the living hull and its wound, the rogues that come to cut it up,
// its drones at work and mending your ship, the wound shut and the light that runs out; then the drones in an ordinary wreck
// field, before and after. For a change to any of them (src/sim/wound.js, src/render/livinghull.js, src/render/drones.js).
import { engage, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';
import { seedFor } from '../../../src/gen/scene.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' };
const SEED = 4421;
const ease = (u) => u * u * (3 - 2 * u);
const clear = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; };
const whole = () => { const { dmg } = sim.station; Object.assign(dmg, { hull: dmg.hullMax, shield: dmg.shieldMax }); };
const quiet = () => { whole(); clear(); };
let out, across;
/** The living hull, `closed` (0 to 1) of its wound shut, nobody there. */
function drift(closed) {
  away();
  inShip('wayfarer', KIT);
  sector(6, { sectorSeed: SEED, mix: { kind: 'wound', wing: 0 }, territory: { kind: 'open', sides: ['rogue'] }, boss: null, twist: null, planet: false });
  out = v(0, 0, -1).applyQuaternion(sim.station.flight.quaternion); // off its torn side
  across = v(1, 0, 0).applyQuaternion(sim.station.flight.quaternion);
  sim.mission.left = 150 * (1 - closed);
  sim.mission.elapsed = 150 * closed;
  run(2.6);
  sim.mission.left = 150 * (1 - closed);
  quiet();
}
/** `off` out from the hull's middle on its torn side, `along` it and `up`. */
const by = (off, along, up) => sim.station.flight.position.clone().addScaledVector(out, off).addScaledVector(across, along).add(v(0, up, 0));
const seat = (off, along, up, at = by(0, 0, 0)) => { f.position.copy(by(off, along, up)); f.velocity.set(0, 0, 0); f.throttle = 0; point(at); };
const heard = (count, done) => ({ heard: count, done, rank: 4, opened: 0, openedIn: 0, waiting: [] });

let page = null;
function warp(n, voyage) {
  away();
  inShip('wayfarer', { ...KIT, side: 'compact' });
  sector(n, { sectorSeed: SEED, boss: null });
  sw.run.voyage = voyage;
  sw.warpToRoute();
  for (let i = 0; i < 100; i++) sw.advance(1 / 60);
  page = document.getElementById('route');
  page.style.setProperty('--route-fade', '0s');
  page.style.setProperty('--route-delay', '0s');
  look(0);
}
function look(u) { Object.assign(page.style, { transformOrigin: '42% 0', transform: `translateY(${72 - 8 * u}px) scale(${0.88 + 0.4 * u})` }); }
function away() {
  if (sw.mode !== 'route') return;
  document.getElementById('route').style.transform = '';
  document.querySelector('.route-dest').click();
  sw.settleJump();
}
let sat = null;
/** An ordinary sector whose satellite holds the chapter's first recording, seen from your seat. */
function relay() {
  away();
  inShip('wayfarer', KIT);
  sector(5, { sectorSeed: 4248, boss: null, mix: { kind: 'solo', wing: 0 }, voyage: heard(4, 1) });
  sat = sim.voyage?.amber;
  if (!sat) throw new Error('no recording here');
  run(2);
  clear();
  f.position.copy(sat.pos).add(v(26, 8, 78));
  f.velocity.set(0, 0, 0);
  point(sat.pos);
}
let foe = null, hulk = null;
/** A wreck field, the drones shy or (`done` 2) not, your ship `back` from one of its wrecks. */
function field(done) {
  away();
  inShip('wayfarer', KIT);
  sector(5, { sectorSeed: seedFor('wrecks', 4242), twist: null, boss: null, mix: { kind: 'solo', wing: 0 }, voyage: heard(8, done) });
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

export const SCENES = {
  recording: { words: 'Some old satellites hold a voice', seconds: 6, seat: true, set: relay, fly: (u) => { clear(); if (u > 0.3 && sat.alive) sim.projectiles.spawn({ pos: sat.pos.clone().add(v(0, sat.radius + 2, 0)), vel: v(0, -300, 0), damage: 1e5, owner: 'player', life: 1, radius: 1 }); } },
  card: { words: 'Hear four, and a new place is on the map', seconds: 4, seat: true, set: () => { warp(3, heard(8, 1)); [...document.querySelectorAll('.route-dest')].find((b) => /wound|hull/i.test(b.textContent)).focus(); }, fly: (u) => look(ease(u)) },
  hull: { words: 'A piece of the oldest ship, torn open and still alive', seconds: 7, set: () => { drift(0.02); seat(170, 40, 6); }, fly: quiet, eye: (u) => by(250 - 60 * u, 130 - 150 * u, 40 - 10 * u), at: () => by(0, 0, -6) },
  drones: { words: 'Its drones shut the wound, plate by plate', seconds: 7, set: () => { drift(0.3); seat(300, 200, 60); }, fly: () => { quiet(); sim.mission.left = Math.max(60, sim.mission.left - 0.11); }, eye: (u) => by(78 - 16 * u, -44 + 26 * u, 12), at: (u) => by(14, -18 + 14 * u, 0) },
  scrappers: {
    words: 'Rogues have come to cut it up', seconds: 9, rigid: true,
    set: () => {
      drift(0.58);
      for (let i = 0; i < 400 && !(foe = sim.enemies.find((e) => e.alive && e.role === 'reaver')); i++) { quiet(); sim.mission.left = 60; run(0.25); seat(150, 90, 40); }
      if (!foe) throw new Error('no Reaver');
      run(3.5);
      whole();
    },
    fly: () => { whole(); const e = sim.enemies.filter((x) => x.alive && !x.mount).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0]; if (e) engage(e); },
    eye: () => { const p = foe.flight.position; return p.clone().add(p.clone().sub(by(0, 0, 0)).setLength(46)).add(v(0, 13, 0)); }, at: () => foe.flight.position.clone().lerp(by(0, 0, 0), 0.25),
  },
  mended: { words: 'Fly close, and they mend you too', seconds: 7, seat: true, set: () => { drift(0.55); seat(120, 30, 4); sim.player.dmg.hull = 0.35 * sim.player.dmg.hullMax; sim.invincible = true; for (let i = 0; i < 24; i++) { run(0.25); quiet(); seat(120, 30, 4); } }, fly: () => { quiet(); seat(120, 30, 4); } },
  shut: { words: 'The last plates close, and light runs out along every seam', seconds: 9, set: () => { drift(0.975); seat(400, 300, 0); }, fly: () => { whole(); clear(); }, eye: (u) => by(150 + 70 * ease(u), 50 - 90 * u, 26), at: () => by(0, 0, 0) },
  shy: { words: 'Such drones work at every wreck. They used to scatter', seconds: 6, seat: true, set: () => field(1), fly: (u) => { clear(); go(Math.min(1, u * 1.25), beside(230, -60, 20), beside(75, -14, 8), hulk.at); } },
  tame: { words: 'Now they stay, and turn their lights to you', seconds: 6, seat: true, set: () => field(2), fly: (u) => { clear(); go(Math.min(1, u * 1.25), beside(150, -40, 14), beside(30, -7, 4), hulk.at); } },
};
