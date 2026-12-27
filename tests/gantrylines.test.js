// What the gantry shows of its sweep and its curtain (src/render/gantrylines.js): the way the beam will go is drawn before it goes,
// level with whom it is for and to the end it stops at, and nothing is drawn of either once its beam gun is out; and what its beam throws up (walkerview.js) is where it meets the ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { gantryLines } from '../src/render/gantrylines.js';
import { createWalkerView } from '../src/render/walkerview.js';
import { ATTACKS } from '../src/sim/walkerattacks.js';
import { DT } from './simkit.js';
import { by, ground, hold } from './walkerkit.js';

const MOST = 80, { sweep: S } = ATTACKS.gantry; // as many lines as actors.js leaves room for beside the shots
const drawn = (sim) => { const all = []; gantryLines({ add: (from, to, color, width) => all.push({ from: from.clone(), to: to.clone(), bright: color.r, width }) }, sim); return all; };
/** A gantry fighting you 300 before it, till `done(attacks)`. */
function until(done, prepare = () => {}) {
  const sim = ground({ walker: 'gantry', seed: 2 }), at = by(sim, 300, 0.2, 110);
  sim.invincible = true;
  sim.walker.takes(sim.walker.core, 'player');
  prepare(sim);
  hold(sim, 40, () => at, () => done(sim.walker.attacks));
  assert.ok(done(sim.walker.attacks), 'never came');
  return { sim, at, round: (p) => { const [l] = sim.walker.attacks.lines, m = sim.walker.gait.pos, a = Math.atan2(-(p.x - m[0]), -(p.z - m[2])) - l.yaw; return Math.atan2(Math.sin(a), Math.cos(a)) * l.way; } };
}

test('before its beam goes, dashes run from its line the way it will go, as high as you, and end where it does', () => {
  const { sim, at, round } = until((a) => a.lines[0]?.stopped && a.lit.curtain < 0 && !a.sweep), dashes = drawn(sim);
  assert.ok(dashes.length > 20 && dashes.length < MOST, `${dashes.length} lines`);
  for (const { from, to } of dashes) {
    assert.ok(round(from) > -0.25 && round(to) < S.arc + 0.25, `within the way it goes: ${round(from).toFixed(2)} to ${round(to).toFixed(2)}`);
    assert.ok(round(to) >= round(from) - 0.03, 'they point the way it goes');
  }
  const middle = dashes.filter((l) => Math.abs(round(l.to) - S.arc / 2) < 0.1), beam = sim.walker.attacks.lines[0].from.y;
  assert.ok(middle.length && middle.every((l) => l.to.y > Math.min(at.y, beam) - 25 && l.to.y < Math.max(at.y, beam) + 25), 'between its height and yours');
});

test('as its beam goes, it is drawn, with a tail only where it has been', () => {
  const early = until((a) => a.sweep !== null), late = until((a) => a.sweep?.t > S.lasts / 2);
  const beams = ({ sim }) => drawn(sim).filter((l) => l.width > S.half * 0.5).length;
  assert.equal(beams(early), 1, 'only the beam as it begins');
  assert.ok(beams(late) > 4, 'and what it has passed over behind it');
});

test('its beam gun out, nothing is drawn of a sweep; of a siege gun nothing ever is', () => {
  const { sim } = until((a) => a.lines[0]?.stopped);
  sim.walker.down(Object.assign(sim.walker.guns[0], { alive: false }), 'player');
  const at = by(sim, 300, 0.2, 110);
  hold(sim, 0.1, () => at);
  assert.equal(drawn(sim).length, 0);
  assert.equal(drawn(ground({ walker: 'siege' })).length, 0);
});

test('its beam throws up fire where it meets the ground, and none in the sky', () => {
  const burnt = (up) => {
    const sim = ground({ walker: 'gantry', seed: 2 }), at = by(sim, 300, 0.2, up), fires = [];
    const effects = new Proxy({}, { get: (_, name) => (p, _c, size) => { if (name === 'flame' && size > 10) fires.push(p.y - sim.terrain.surfaceAt(p.x, p.z)); } });
    const view = createWalkerView(sim, new Group(), new Vector3(0, 1, 0), effects);
    sim.invincible = true;
    sim.walker.takes(sim.walker.core, 'player');
    let beams = 0;
    hold(sim, 25, () => at, () => { if (sim.walker.attacks.sweep) { beams++; view.sync(DT, sim.time, 'high', at); } });
    view.dispose();
    return { beams, fires };
  };
  const low = burnt(25), high = burnt(200);
  assert.ok(low.beams > 30 && low.fires.length > 0 && low.fires.every((h) => h >= 0 && h < 25), `${low.fires.length} fires, ${Math.min(...low.fires).toFixed(0)} to ${Math.max(...low.fires).toFixed(0)} over the ground`);
  assert.ok(high.beams > 30, 'it swept');
  assert.equal(high.fires.length, 0, 'the sky does not burn');
});

test('calm again just after its beam, that is not drawn again as one over the horizon; one over the horizon is', () => {
  const { sim } = until((a) => a.sweep !== null), w = sim.walker;
  assert.ok(sim.time - w.kicked < 0.5);
  w.attacks.end();
  w.mode = 'work';
  assert.equal(drawn(sim).length, 0);
  w.over = sim.time;
  assert.equal(drawn(sim).length, 2);
});
