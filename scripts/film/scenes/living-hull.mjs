// The story's second chapter: a recording found, its card, the living hull and its wound, the rogues that come to cut it up,
// its drones at work and mending your ship, the wound shut and the light that runs out. For a change to any of them
// (src/sim/wound.js, src/render/livinghull.js, src/render/drones.js). What it leaves behind is in story-gifts.mjs.
import { f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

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
function warp(n, voyage, seed = SEED) {
  away();
  inShip('wayfarer', { ...KIT, side: 'compact' });
  sector(n, { sectorSeed: seed, boss: null });
  sw.run.voyage = voyage;
  sw.run.seed = seed;
  sw.warpToRoute();
  for (let i = 0; i < 100; i++) sw.advance(1 / 60);
  page = document.getElementById('route');
  still();
  look(0);
}
function look(u) { Object.assign(page.style, { transformOrigin: '42% 0', transform: `translateY(${72 - 8 * u}px) scale(${0.88 + 0.4 * u})` }); }
/** The page as it is once it has faded in. */
function still() { for (const [name, t] of [['--route-fade', '0s'], ['--route-delay', '0s']]) page.style.setProperty(name, t); }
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
  f.position.copy(sat.pos).add(v(16, 5, 52));
  f.velocity.set(0, 0, 0);
  point(sat.pos);
}
let foe = null;

export const SCENES = {
  recording: { words: 'Some old satellites hold a voice', seconds: 6, seat: true, set: relay, fly: (u) => { clear(); if (u > 0.3 && sat.alive) sim.projectiles.spawn({ pos: sat.pos.clone().add(v(0, sat.radius + 2, 0)), vel: v(0, -300, 0), damage: 1e5, owner: 'player', life: 1, radius: 1 }); } },
  card: { words: 'Hear four, and a new place is on the map', seconds: 4, seat: true, top: 620, set: () => { warp(3, heard(8, 1)); [...document.querySelectorAll('.route-dest')].find((b) => /wound|hull/i.test(b.textContent)).focus(); }, fly: (u) => look(ease(u)) },
  hull: { words: 'A piece of the oldest ship, torn open and still alive', seconds: 6, set: () => { drift(0.02); seat(170, 40, 6); }, fly: quiet, eye: (u) => by(250 - 60 * u, 130 - 150 * u, 40 - 10 * u), at: () => by(0, 0, -6) },
  drones: { words: 'Its drones shut the wound, plate by plate', seconds: 6, set: () => { drift(0.3); seat(300, 200, 60); }, fly: () => { quiet(); sim.mission.left = Math.max(60, sim.mission.left - 0.11); }, eye: (u) => by(78 - 16 * u, -44 + 26 * u, 12), at: (u) => by(14, -18 + 14 * u, 0) },
  scrappers: {
    words: 'Rogues have come to cut it up', seconds: 7,
    set: () => {
      drift(0.58);
      for (let i = 0; i < 400 && !(foe = sim.enemies.find((e) => e.alive && e.role === 'reaver')); i++) { quiet(); sim.mission.left = 60; run(0.25); seat(150, 90, 40); }
      if (!foe) throw new Error('no Reaver');
      run(4);
      seat(330, 260, 120);
    },
    fly: (u) => { // the Reaver along its torn side, two more behind it
      whole();
      const others = sim.enemies.filter((e) => e.alive && !e.mount && e !== foe).slice(0, 2);
      [foe, ...others].forEach((e, i) => {
        const at = (w) => by(148 + 8 * i - 14 * Math.sin(3 * w), 100 - 190 * w + 44 * i, 26 - 14 * i + 10 * Math.sin(5 * w + i)), way = at(u + 0.02).sub(at(u)).normalize();
        e.flight.position.copy(at(u));
        e.flight.velocity.copy(way).multiplyScalar(28);
        e.flight.quaternion.setFromUnitVectors(v(0, 0, -1), way);
      });
    },
    eye: (u) => by(192 - 6 * u, 112 - 150 * u, 42), at: (u) => by(70, 30 - 90 * u, 8),
  },
  mended: { words: 'Fly close, and they mend you too', seconds: 6, seat: true, set: () => { drift(0.55); seat(120, 30, 4); sim.player.dmg.hull = 0.35 * sim.player.dmg.hullMax; sim.invincible = true; for (let i = 0; i < 24; i++) { run(0.25); quiet(); seat(120, 30, 4); } }, fly: () => { quiet(); seat(120, 30, 4); } },
  shut: { words: 'The last plates close, and light runs out along every seam', seconds: 8, set: () => { drift(0.975); seat(400, 300, 0); }, fly: () => { whole(); clear(); }, eye: (u) => by(150 + 70 * ease(u), 50 - 90 * u, 26), at: () => by(0, 0, 0) },
};
