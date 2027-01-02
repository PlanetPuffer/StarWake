// The light of the prison barge's cells as the ports by them heat (render/bargeview.js cellLight, poseBarge).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BARGE } from '../src/gen/warships/barge.js';
import { PORTS } from '../src/gen/warships/bargelayout.js';
import { cellLight } from '../src/render/bargeview.js';
import { FLAK, createFlak } from '../src/sim/bargeflak.js';
import { V, meet, on } from './bargelinekit.js';

const find = (ok) => PORTS.findIndex(ok), YARD = find(({ at }) => Math.abs(at[0]) < 15 && at[1] > 0), ROOF = find(({ way }) => way[1] > 0), UNDER = find(({ way }) => way[1] < 0), SIDE = find(({ at }) => Math.abs(at[0]) > 35);
const glows = (t, port = YARD) => cellLight({ mode: 'glows', t, ports: [port] }), rests = (t, port = YARD) => cellLight({ mode: 'rest', t, ports: [port] });

test('her cells go dark as the ports in her yard or over her roof heat, and come back after the throw', () => {
  for (const port of [YARD, ROOF]) {
    assert.equal(glows(0, port), 1);
    for (let t = 0.5; t <= FLAK.tell; t += 0.05) assert.equal(glows(t, port), glows(FLAK.tell, port), 'held');
    assert.ok(glows(FLAK.tell, port) <= 0.25);
    assert.equal(rests(0, port), glows(FLAK.tell, port), 'it comes back from where it was');
    assert.equal(rests(0.6, port), 1);
  }
  for (const port of [UNDER, SIDE]) for (const t of [0, 0.3, 1, 1.5]) assert.equal(glows(t, port), 1, 'where no window looks they stay lit');
  assert.equal(cellLight(createFlak()), 1);
});

test('they flicker once or twice on the way down', () => {
  let rises = 0, up = false;
  for (let t = 0.01; t < 0.6; t += 0.005) { const now = glows(t) > glows(t - 0.005) + 1e-9; if (now && !up) rises++; up = now; }
  assert.ok(rises >= 1 && rises <= 2, `${rises}`);
});

test('in a fight the light never jumps, whether she throws or you have left her yard', () => {
  for (const leaves of [false, true]) {
    const m = meet(V(0, 78, 10), { stage: 1, wants: ['flak'] }), { flak } = m.ai;
    assert.ok(on(m, 9, () => flak.mode === 'glows'));
    if (leaves) m.sim.player.flight.position.set(0, 900, 30);
    let last = cellLight(flak), least = last, most = 0, full = 0;
    on(m, 3, () => false, { each: () => { const now = cellLight(flak); most = Math.max(most, Math.abs(now - last)); least = Math.min(least, last = now); if (flak.mode === 'rest' && now === 1) full++; } });
    assert.ok(least <= 0.25 && full > 0, `${least} ${full}`);
    assert.ok(most < 0.35, `a step of ${most}`);
  }
});

test('the panes of her cells are the only thing on their dial, and it is no part of her to shoot', () => {
  const i = BARGE.fittings.findIndex((f) => f.name === 'cell-lights');
  assert.equal(i, BARGE.fittings.length - 1);
  assert.equal(BARGE.fittings[i].wound, null);
  assert.equal(BARGE.fittings[i].heat, 1);
});
