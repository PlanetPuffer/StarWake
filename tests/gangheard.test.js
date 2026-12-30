// What is heard of the rogues at work (src/audio/gangear.js): the nearest cut and the winch, near by only, and not all the time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGangEar } from '../src/audio/gangear.js';
import { ROGUE_SPACE } from '../src/gen/scene.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

function listens(place, seconds, stirred = false) {
  const sim = createSim({ seed: 3, environment: ROGUE_SPACE }), heard = [], ear = createGangEar({ beamsHum: (at) => heard.push(['hum', at]), armsGear: (at) => heard.push(['winch', at]) }, (pos, { level = 1 } = {}) => ({ pos: pos.clone(), level }));
  sim.invincible = true;
  if (stirred) sim.gangs.stir('cutters');
  for (let i = 0; i < seconds / DT; i++) {
    sim.player.flight.position.copy(place(sim));
    sim.player.flight.velocity.set(0, 0, 0);
    if (!stirred) for (const g of sim.gangs.crews) g.lingered = 0;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    ear.listen(sim);
  }
  return heard;
}
const seat = (sim) => sim.player.flight.position.clone().set(0, 0, 0);

test('nothing of them from where you come in, their work near by, softly and now and then', () => {
  assert.deepEqual(listens(seat, 10).filter(([, at]) => at.pos.length() > 260), []);
  const crane = listens((sim) => sim.gangs.hook.tip.clone().addScaledVector(sim.gangs.hook.up, 60), 12).filter(([kind]) => kind === 'winch');
  assert.ok(crane.length >= 3 && crane.length <= 6 && crane.every(([, at]) => at.level < 0.5), `${crane.length}`);
  const cuts = listens((sim) => sim.gangs.beams[0].to.clone().add({ x: 0, y: 90, z: 0 }), 10).filter(([kind]) => kind === 'hum');
  assert.ok(cuts.length > 4 && cuts.length < 16, `${cuts.length}`);
});

test('a stirred cutter\'s beam is heard once each time it opens, as loud as it is near', () => {
  const ahead = ({ gangs: { beams: [{ ship: { flight } }] } }) => flight.position.clone().set(0, 0, -50).applyQuaternion(flight.quaternion).add(flight.position);
  const heard = listens(ahead, 12, true).filter(([kind, at]) => kind === 'hum' && at.level === 1);
  assert.ok(heard.length >= 2 && heard.length < 12, `${heard.length}`);
});
