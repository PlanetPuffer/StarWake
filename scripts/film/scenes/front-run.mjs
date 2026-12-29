// A battle on a planet's ground met in a run (src/sim/fronts.js): its mark on the map, the fight above its planet, the way down, the battle, and the win with its pay.
// The battle's own moments are those of ground-front.mjs. Staged: the moments they begin at, that nothing kills you, and the space fight won before the way down.
//
//   npm run film -- front-run <out folder> [--stills] [--sound --mb 12.5]
import { engage, f, nose, point, run, sector, sim, steer, sw, taken, v } from '../kit.js';
import { SCENES as FRONT } from './ground-front.mjs';

const N = 5;
let foe = null;
/** The first map of the run with a desert's battle on it, that battle chosen. */
function map() {
  for (let n = N; n < N + 60; n++) {
    sector(n, { planet: false });
    sw.warpToRoute();
    for (const b of document.querySelectorAll('.route-dest')) {
      b.focus();
      if (!/PLANET · DESERT[^]*FRONT LINE/.test(document.querySelector('.route-detail').textContent)) continue;
      for (const [name, t] of [['--route-fade', '0s'], ['--route-delay', '0s']]) document.getElementById('route').style.setProperty(name, t);
      return;
    }
  }
  throw new Error('no battle on a desert in 60 maps');
}
/** A scene that begins with the map gone, had the one before it in this page left it open. */
const after = (scene) => ({ ...scene, set() { if (sw.mode === 'route') { document.querySelector('.route-dest').click(); sw.settleJump(); taken(); } scene.set(); } });
/** Such a battle's sector, as its card is flown: its space, two waves to come. */
function space() {
  for (let sectorSeed = 1; sectorSeed < 200; sectorSeed++) {
    sector(N, { planet: true, boss: null, spaceWaves: 2, front: { theirs: sw.run.side === 'hegemony' ? 'compact' : 'hegemony', role: 'attack' }, sectorSeed });
    if (sim.plan.planets[sim.plan.descent].type === 'desert') return;
  }
  throw new Error('no desert');
}
const ball = () => v(...sim.plan.planets[sim.plan.descent].pos);
const near = () => sim.enemies.filter((e) => e.alive && !e.hidden && !(e.arrival > 0)).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0];

export const SCENES = {
  map: { words: 'A front line on the map, before you choose', seconds: 6, seat: true, top: 668, set: map, fly() {} },
  above: after({ words: 'First a fight above its planet', seconds: 8, seat: true,
    set() { space(); for (let t = 0; t < 30 && !near(); t += 0.1) run(0.1); foe = near(); f.position.copy(foe.flight.position).add(v(0, 30, 330)); point(foe.flight.position); run(0.1); },
    fly() { if (!foe?.alive) foe = near(); if (foe) engage(foe); else sw.input.fire = false; } }),
  down: after({ words: 'Then down to the battle', seconds: 9, seat: true,
    set() {
      space();
      for (let t = 0; t < 180 && sim.phase !== 'descend'; t += 0.5) { sim.killAllEnemies(); run(0.5); } // the two waves, won
      if (sim.phase !== 'descend') throw new Error('the way down is shut');
      const p = sim.plan.planets[sim.plan.descent], off = f.position.clone().sub(ball()).normalize();
      f.position.copy(ball()).addScaledVector(off, p.radius * 1.32); point(ball()); f.velocity.copy(nose()).multiplyScalar(80); sw.advance(1 / 60);
    },
    fly() { if (sw.sim !== sim) taken(); sw.input.fire = false; f.throttle = 1; steer(sim.terrain ? f.position.clone().add(nose().setY(-0.12).normalize().multiplyScalar(300)) : ball(), 0.05); } }),
  meet: after({ ...FRONT.meet, seconds: 5 }),
  tanks: after(FRONT.tanks),
  guns: after({ ...FRONT.guns, seconds: 6 }),
  opens: after({ ...FRONT.opens, seconds: 6 }),
  won: after({ ...FRONT.won, words: 'Won: half the pay at once, and the gate', seconds: 6 }),
};
