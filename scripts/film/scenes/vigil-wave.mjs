// The Compact's Vigil at the head of the last wave of its own space (src/sim/cruiserwave.js): its lamps cover its ships, a lamp
// with nobody to cover burns down a line that follows and lies still, one goes for a squadmate, and it breaks up.
//
//   npm run film -- vigil-wave <out>
import { engage, f, point, sim, steer, sw, v } from '../kit.js';
import { DOWN, c, clear, frames, its, over, put, stage } from './bombard-wave.mjs';

let ships = [];
/** Raiders of its side about it, at places of its frame. */
const guard = (...at) => { ships = at.flatMap(([role, ...p]) => sim.spawnGroup(role, its(...p), 1, undefined, undefined, { side: 'compact' })); for (const e of ships) { e.dmg.hull = e.dmg.hullMax *= 2; } };
const lines = () => sim.lines.filter((s) => c.lamps.some((l) => l.part === s.ship));

export function SCENES() {
  let turned = 0, burnt = 0, was = false; // seconds you still turn; the lines burnt out, and whether one was up
  return {
    comes: {
      seconds: 7, words: 'The Vigil leads their last wave',
      set() { stage('vigil', 0.4); }, fly() { clear(); },
      eye: (u) => its(-300 + 120 * u, 90 - 20 * u, -330 + 90 * u), at: () => its(0, 0, 0),
    },
    cover: {
      seconds: 8, words: 'Each lamp covers a ship of its wave',
      set() { stage('vigil', 6); f.position.copy(its(-500, 60, -500)); guard(['strafer', -120, 50, -120], ['gunboat', -170, 10, 20], ['strafer', -90, 70, 60], ['dart', -140, 30, -60]); frames(0.5); },
      fly() { clear(ships); f.throttle = 0; point(its(0, 0, 0)); },
      eye: (u) => its(-330 + 50 * u, 110, -230 + 90 * u), at: () => its(-60, 20, -20),
    },
    lit: {
      seconds: 9, seat: true, words: 'A lit ship takes less harm',
      set() { stage('vigil', 6, { quiet: true }); guard(['gunboat', -240, 30, -160]); put([-520, 60, -330], ships[0].flight.position, 30); frames(0.3); },
      fly() { clear(ships); if (ships[0].alive) engage(ships[0]); else { sw.input.fire = false; steer(its(0, 0, 0), 0.05); } },
    },
    burn: {
      seconds: 9, rigid: true, words: 'A lamp with nobody to cover burns you: turn as its line lies still',
      set() { stage('vigil', 7, { quiet: true }); put([-300, 90, -260], its(0, 0, 0), 12); f.throttle = 0.15; frames(4, () => lines().length); burnt = 0; was = false; turned = 0; },
      fly() { // the first line finds you flying on, the ones after turning out of it
        clear();
        const on = lines().length > 0;
        if (was && !on) burnt++;
        was = on;
        if (burnt && lines().some((s) => s.phase === 'hold')) turned = 0.7; else turned -= 1 / 60;
        f.throttle = turned > 0 ? 1 : 0.15;
        steer(turned > 0 ? f.position.clone().add(v(1, 0.6, 0).applyQuaternion(f.quaternion).multiplyScalar(500)) : its(0, 0, 0), turned > 0 ? 0.09 : 0.03);
      },
      eye: () => over(f.position, [15, 5, 5])[0], at: () => over(f.position)[1],
    },
    mate: {
      seconds: 8, words: 'It burns your squadmates too',
      set() { stage('vigil', 6, { wing: 3 }); f.position.copy(its(1500, 300, 900)); sim.wing.forEach((w, i) => w.flight.position.copy(its(-260, 60 + 30 * i, -120 + 80 * i))); frames(3, () => lines().length); },
      fly() { clear(); f.throttle = 0; },
      eye: () => its(150, 95, 60), at: () => its(-200, 40, -40),
    },
    down: DOWN('vigil', [-330, 110, -120]),
  };
}
