// A step of a seismic charge (src/sim/seismic.js) costs no garbage. What it does: destroyercharge.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { makeSolid } from '../src/sim/solids.js';
import { createCharge, stepCharge, watchAstern } from '../src/sim/seismic.js';
import { madeBy } from './madekit.js';
import { DT } from './simkit.js';

test('watching astern, the fuse and the ring by a ball and a great hull allocate next to nothing', () => {
  const body = (x, y, z) => ({ id: x, alive: true, flight: { position: new Vector3(x, y, z), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.4) } });
  const ship = body(0, 0, 0), ball = body(150, 2, 0), great = Object.assign(body(0, 0, 340), { hull: { reach: 130, solids: [
    makeSolid({ type: 'box', center: [0, 0, 0], half: [20, 12, 60] }), makeSolid({ type: 'cylinder', center: [30, 0, 20], radius: 15, half: 30 })] } });
  const nobody = () => {}, all = [ball, great], io = { ships: (each) => { for (let i = 0; i < 2; i++) each(all[i]); }, foes: () => all, size: () => 4, rocks: nobody, breaks: nobody, rings: nobody, hurt: nobody };
  const charge = createCharge(ship);
  charge.met = { has: () => false, add() {} }; // (everything is met anew each step, and a real set emptied for it is made over as it goes)
  for (const phase of ['roll', 'hush', 'ring']) {
    let n = 0;
    const step = () => { charge.phase = phase; charge.t = 0.4; charge.r = (n = (n + 1) % 150) * 2.5; watchAstern(charge, DT, io); stepCharge(charge, DT, io); };
    const made = madeBy(step);
    assert.ok(made < 0.5, `${phase}: ${made} made a step`);
  }
});
