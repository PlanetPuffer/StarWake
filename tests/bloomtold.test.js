// How the Bloom's attack on your base is told (its design, section 2): the warp map, its card, the build map before you defend it, the comms, the page
// after the run. A navy's words are route.test.js's, basemap.test.js's and basefight.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attackCard } from '../src/sim/baseattack.js';
import { newBase } from '../src/sim/base.js';
import { baseMapModel } from '../src/ui/basemodel.js';
import { symbolOf } from '../src/ui/mapsymbols.js';
import { messageFor } from '../src/ui/messages.js';
import { attackText, cardLines, defendCard, warningOf } from '../src/ui/routemodel.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { startingProgress } from '../src/sim/progress.js';
import { createRun, endRun } from '../src/sim/run.js';
import { baseSim } from './basefightkit.js';
import { DT, controls } from './simkit.js';

const radar = (level) => ({ ...newBase(), sat: { level: 1 }, lots: level ? { l1: { id: 'radar', level } } : {} });
/** The Bloom's attack of `size`, fought in `kind`, as its card. */
function card(kind, size, k = 9) {
  for (let seed = 1; ; seed++) { const c = attackCard({ seed, k, curve: k, by: 'bloom', last: 'raid' }); if (c.fight.kind === kind && c.fight.size === size) return { ...c, fight: { ...c.fight, posts: null } }; }
}
const lines = (kind, size, level) => cardLines(defendCard(card(kind, size), radar(level)), 9).map(({ text }) => text);
const warned = (kind, size, level) => warningOf({ card: defendCard(card(kind, size), radar(level)), base: radar(level), run: {}, sector: 9 });

test('the warp map says the Bloom is coming, where, and by your Radar station how many pods and on which sides', () => {
  assert.deepEqual(warned('ground', 'raid', 0), { by: 'bloom', text: 'The Bloom is coming for Cairn' });
  assert.equal(warned('space', 'siege', 1).text, 'The Bloom is coming for Cairn, in space · 18 pods');
  assert.match(warned('ground', 'raid', 2).text, /^The Bloom is coming for Cairn · 6 pods, the first on the [a-z-]+, [a-z-]+ and [a-z-]+$/);
  assert.match(warned('both', 'assault', 3).text, /^The Bloom is coming for Cairn, above and below · 12 pods, the first on the [a-z-]+, [a-z-]+ and [a-z-]+, the Crescent will fire on the satellite$/, 'one of the first four held back for the satellite');
  assert.match(attackText(defendCard(card('both', 'assault'), { ...radar(3), sat: null }).known), /^12 pods, the first on every side but the [a-z-]+$/, 'without one, all four');
  assert.deepEqual(warningOf({ card: {}, base: radar(3), run: { wrath: { by: 'bloom', at: 9 }, due: 10 }, sector: 9 }), { by: 'bloom', text: 'The Bloom is coming for Cairn after the next sector' });
});

test('its card: a raid, an assault or a siege by the Bloom, no word of dropships', () => {
  assert.deepEqual(lines('ground', 'assault', 0).slice(0, 2), ['ASSAULT ON CAIRN · BLOOM', 'ON THE GROUND · ABOUT 5 MINUTES']);
  for (const kind of ['ground', 'space', 'both']) for (const level of [0, 1, 2]) for (const text of lines(kind, 'assault', level)) assert.doesNotMatch(text, /DROPSHIP|LANDING/);
  assert.equal(lines('space', 'siege', 1)[2], '18 PODS');
  assert.equal(attackText({ by: 'compact', size: 'raid', drops: 2, from: ['north', 'east'] }), '2 dropships, landing north, then east', "a navy's as it was");
});

test('before you defend it the build map says pods', () => {
  const line = (foe) => baseMapModel({ ...startingProgress(1), base: newBase() }, {}, { foe }).panel.line;
  assert.equal(line({ by: 'bloom', drops: 12, both: true, sat: true }), 'The Bloom is coming, above and below. 12 pods. The Crescent will fire on the satellite.');
  assert.equal(line({ by: 'compact', drops: 6, sat: true }), 'The Compact is coming. 6 dropships. Their cruiser goes for the satellite first.');
  assert.equal(line({ by: 'compact', drops: 6 }), 'The Compact is coming. 6 dropships.');
});

test('on the map your base wears plum and acid green while the Bloom is coming, and nothing of it is left after', () => {
  const fills = (c) => symbolOf(c, 'compact').pieces.map((p) => p.fill);
  const its = fills(defendCard(card('ground', 'raid'), radar(0)));
  assert.ok(its.includes('#86e010') && its.includes('#8f3f80'));
  const plain = fills({ yourBase: true, territory: { kind: 'none', sides: [] } });
  assert.ok(!plain.includes('#86e010') && !plain.includes('#8f3f80'));
});

test('the comms: more pods, and on which sides where your Radar station sees it; a navy\'s waves as they were', () => {
  const says = (ev) => messageFor({ type: 'waveNext', ...ev }, {});
  assert.equal(says({ n: 2, from: null, pods: true }).news.text, 'MORE PODS');
  assert.equal(says({ n: 2, from: ['north', 'west'], pods: true }).news.text, 'MORE PODS · NORTH AND WEST');
  assert.equal(says({ n: 3, from: ['north', 'west', 'east', 'north-east'], pods: true }).news.text, 'MORE PODS · ALL BUT NORTH-WEST', 'one line of the comms');
  assert.equal(says({ n: 2, from: null }).news.text, 'SECOND WAVE');
  for (const kind of ['ground', 'space', 'both']) {
    const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, kind, above: kind === 'space' });
    let told = null;
    for (let t = 0; t < 150 && !told; t += DT) { sim.invincible = true; sim.step(DT, controls(sim)); told = sim.drainEvents().find((e) => e.type === 'waveNext'); }
    assert.equal(told?.pods, true, kind);
  }
});

test('its fall: the Bloom overran it', () => {
  const sim = baseSim({ by: 'bloom', size: 'raid', sector: 8 });
  sim.step(DT, controls(sim));
  sim.baseFight.stands.tower.dmg.hull = 1;
  const { summary } = endRun(createRun(1, [], undefined, 'compact'), sim, { ...startingProgress(1), side: 'compact' }), { hero } = summaryModel(summary);
  assert.equal(hero.big, 'Cairn has fallen');
  assert.match(hero.under.flat().join(' '), /^The Bloom overran it and brought the tower down\. Everything is broken, and still yours\. .* They will not be back for 6 sectors\.$/);
});
