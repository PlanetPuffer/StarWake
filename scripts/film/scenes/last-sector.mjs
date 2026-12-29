// The story's last sector as its pilot sees it won (src/sim/voyageend.js, starwakeending.js, src/ui/endingpage.js), from their own seat and
// one take: the Starwake's last pass, stopped, its plates shutting, the hatch, you in it, the beacons lighting, the warp gate, the
// ending's page, and on in the run. For a change to the ending.
import { f, sector, sim, steer, sw, taken } from '../kit.js';
import { fillTerritory } from '../../../src/sim/territory.js';

let t = 0, page = 0, on = 0;
const star = () => sim.starwake;
const steps = (n, done, each) => { for (let i = 0; i < n && !done(); i++) { each?.(); sw.advance(1 / 60); } };
/** The sector as it is met, the Gate broken open and the duel fought up to its last pass, at its sign. */
function stage() {
  sw.progress.voyage = { heard: 20, done: 4 };
  sector(6, { boss: null, territory: fillTerritory('open', sw.run.side), mix: { kind: 'starwake', wing: 0, gate: true, story: true }, sectorSeed: 4421 });
  sw.advance(1);
  sim.wearGate(5, true);
  steps(4000, () => !star().waits, () => {
    const b = sim.boss;
    if (!b) return;
    b.dmg.hull = 0; b.dmg.staying.heat = 0;
    sim.projectiles.spawn({ pos: (b.parts.find((p) => p.alive)?.flight.position ?? b.flight.position).clone(), vel: f.velocity.clone(), damage: 1e6, owner: 'player', life: 0.1, radius: 2 });
  });
  if (star().waits) throw new Error('the Gate never opened');
  const { great, foe, road } = star();
  foe.dmg.hull = 0.04 * foe.dmg.hullMax;
  road.communion.done = true; // (it comes before the last pass)
  const look = () => steer(foe.flight.position, 1);
  steps(60 * 40, () => great.pass === 2, look);
  if (great.pass !== 2) throw new Error('no last pass');
}
/** The nose on what there is to see: it, till you are aboard; then the road out, to the warp gate. */
function fly() {
  t += 1 / 30;
  if (sw.mode === 'route') {
    page += 1 / 30;
    const button = document.querySelector('.ending-on');
    if (button && !button.disabled && page > 7) button.click();
    else if (!button && page > 10.5) {
      document.querySelectorAll('.route-dest')[0]?.click();
      sw.settleJump();
      taken();
    }
    return;
  }
  if (sim.ship.id === 'starwake' && page > 0) { on += 1 / 30; f.throttle = 0.8; return; } // on in the run
  const { ending, foe, aboard } = star() ?? {};
  if (!ending) return;
  if (!aboard) {
    if (foe.alive) steer(foe.flight.position, sim.mission.done ? 0.08 : 0.15);
    return;
  }
  if (ending.gate) { // out wide while they light, so that you see them stand in a row, then in to the gate
    const to = ending.gate.pos.clone();
    if (ending.lit < ending.beacons.length) to.addScaledVector(to.clone().sub(ending.beacons.at(-1)), 1.8);
    steer(to, 0.03);
  }
  f.throttle = ending.lit < 7 ? 0.45 : 1;
}

export const SCENES = {
  lastsector: { seconds: 58, seat: true, set() { t = page = on = 0; stage(); }, fly },
};
