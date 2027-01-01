// The heap bytes a step takes with eight of a missile in the air: the Compact destroyer's, and any other's. Run in its own
// process by destroyercompact.test.js, with --no-concurrent-recompilation: much of a step's heap is numbers V8 boxes, how
// many hangs on how far it has optimised the code, and left to its background compiler that hangs on how busy the machine is.
import { Vector3 } from 'three';
import { SALVO } from '../src/sim/destroyercompact.js';
import { createOrdnance } from '../src/sim/ordnance.js';
import { DT } from './simkit.js';

const STEPS = 240; // (the four seconds the destroyer's still steers: every missile here does the same homing)
const pool = createOrdnance(40), t = { id: 1, alive: true, flight: { position: new Vector3(0, 0, -400), velocity: new Vector3(40, 0, 0) } };
const { speed, turnRate, life, leap, steers } = SALVO;
const other = { kind: 'missile', pos: new Vector3(), vel: new Vector3(), via: new Vector3(0, 60, 0), speed, turnRate, life, damage: 3, target: t, targetId: 1, owner: 'enemy', side: 'compact', source: 7 };
const salvo = { ...other, leap, steers };
let left = 0; // of the last round's, those that have not jumped
const drop = (o) => pool.kill(o);
const round = (one) => {
  pool.forEachActive(drop);
  for (let i = 0; i < 8; i++) { one.vel.set(0, speed, 0); pool.spawn(one); }
  for (let i = 0; i < STEPS; i++) pool.step(DT);
};
const bytes = (one) => {
  let each = Infinity;
  for (let k = 0; k < 8; k++) {
    gc();
    const was = process.memoryUsage().heapUsed;
    for (let i = 0; i < 30; i++) round(one);
    each = Math.min(each, (process.memoryUsage().heapUsed - was) / (30 * STEPS));
  }
  return each;
};
for (let i = 0; i < 90; i++) { round(other); round(salvo); }
const usual = bytes(other), here = bytes(salvo);
let flying = 0;
pool.forEachActive((o) => { flying++; if (o.leap) left++; });
console.log(JSON.stringify({ usual, here, flying, left }));
