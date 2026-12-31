// No quiet place about the prison barge (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): under her, off either quarter of her stern and hard by
// her ribs, where neither her beam nor her drums see. And her chutes (sim/bargefuel.js), which are for whoever is there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIRE_DRUMS, chuteMouth, doorTo } from '../src/sim/bargefuel.js';
import { CHUTES, UNIT } from '../src/gen/warships/bargelayout.js';
import { clearLine } from '../src/sim/bargebeam.js';
import { DT } from './simkit.js';
import { V, meet, on, said } from './bargelinekit.js';

const ALL = ['turnIn', 'scrap', 'grip', 'rockets', 'broadside', 'fuel', 'line'], CYCLE = 24; // the longest rest of the attacks that reach there, 14, and another of them between, with its warning and its way
const PLACES = Object.fromEntries(Object.entries({ 'close under her': [0, -30, 0], 'under her': [0, -41.5, 0], 'well under her': [0, -55.7, 0], 'off her left quarter': [-48.6, 0, 41.5], 'off her right quarter': [48.6, 0, 41.5], 'by her left ribs': [-38.3, 0, 0], 'by her right ribs': [38.3, 0, 0], 'by her ribs, aft': [38.3, -1.4, 28.6] })
  .map(([name, at]) => [name, V(...at).multiplyScalar(UNIT)]));

for (const stage of [2, 3, 4]) test(`stage ${stage}: whoever stays under her, off a quarter of her stern or by her ribs is hurt within every cycle`, () => {
  for (const [name, at] of Object.entries(PLACES)) {
    const m = meet(at, { stage, wants: ALL });
    Object.assign(m, { level: true });
    let was = 0, since = 0, most = 0;
    on(m, 50, () => {
      m.boss.dmg.hull = m.boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01);
      since = m.hurt > was + 0.01 ? 0 : since + DT;
      was = m.hurt;
      most = Math.max(most, since);
      return false;
    });
    assert.ok(most < CYCLE, `${name}: ${most.toFixed(0)} s with nothing`);
  }
});

test('from her second stage one hard by her is sent fire drums out of a chute, each by a clear way; one well off is not, nor any from where a block has gone', () => {
  for (const [at, i] of [[PLACES['under her'], 3], [PLACES['off her right quarter'], 1], [PLACES['off her left quarter'], 2]]) {
    const m = meet(at, { stage: 2, wants: ['fuel'] });
    assert.equal(doorTo(m.boss, m.sim.player.flight, 1), -1);
    assert.ok(on(m, 5, () => said(m, 'rattles').length > 0) && said(m, 'rattles')[0].close);
    assert.equal(m.ai.fuel.door, i);
    assert.ok(on(m, 5, () => {
      const d = m.ai.fuel.out.at(-1);
      if (d && d.t < DT * 1.5) assert.ok(clearLine(m.boss, d.from, d.to, 0) && d.from.distanceTo(chuteMouth(m.boss, i, V())) < 5);
      return m.ai.fuel.gone === FIRE_DRUMS.close.each;
    }));
    assert.equal(m.ai.fuel.left, FIRE_DRUMS.each, 'her rack keeps its own');
  }
  const m = meet(V(700, 0, 100), { stage: 2 });
  assert.equal(doorTo(m.boss, m.sim.player.flight), -1);
  m.sim.player.flight.position.copy(PLACES['off her right quarter']).add(m.boss.flight.position);
  assert.equal(CHUTES[doorTo(m.boss, m.sim.player.flight) - 1].side, 1);
  Object.assign(m.ai.block, { side: 1, mode: 'loose' });
  assert.notEqual(doorTo(m.boss, m.sim.player.flight), 1);
});
