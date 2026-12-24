// The flight deck (the HUD design §2): what each tile says, the health bars, the line over the deck and the shot ticks.
// How it fits a window is decklayout.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSUMABLE_ICONS, MODULE_ICONS, SECONDARY_ICONS, TILE_WORDS, capText, gunTiles, moduleTiles, secsText, supplyTiles } from '../src/ui/deckmodel.js';
import { ABILITY_IDS, CONSUMABLE_IDS, MODULE_IDS, SECONDARY_IDS } from '../src/sim/arsenal.js';
import { createSecondary, spendCharge } from '../src/sim/weapons.js';
import { createModule } from '../src/sim/modules.js';
import { createAbility } from '../src/sim/abilities.js';
import { defaultBindings, rebind, setBindings } from '../src/input/bindings.js';

test('seconds are whole, with tenths only under one second, and end in s', () => {
  assert.deepEqual([11, 10.2, 3.999, 1, 0.96].map(secsText), ['11s', '11s', '4s', '1s', '1s']);
  assert.equal(secsText(0.9), '0.9s');
  assert.equal(secsText(0.05), '0.1s');
  assert.equal(secsText(0.4), '0.4s');
});

test('a key longer than four letters shortens to four in its cap', () => {
  assert.equal(capText('Q'), 'Q');
  assert.equal(capText('Space'), 'SPAC');
  assert.deepEqual(['Num 1', 'Num +', 'Num Enter'].map(capText), ['N1', 'N+', 'NENT'], 'the number pad keeps its keys apart');
});

test('a secondary with a shot is ready; with none it waits, and says how long', () => {
  const seeker = createSecondary('seeker', 1, 0), emp = createSecondary('emp', 1, 2);
  seeker.rechargeT = 1;
  spendCharge(emp);
  emp.rechargeT = emp.stats.recharge - 2.4;
  const [a, b] = gunTiles({ secondaries: [seeker, emp], selected: 1 });
  assert.deepEqual([a.key, a.word, a.state, a.count, a.picked], ['1', 'SEEKER', 'ready', seeker.stats.charges, false]);
  assert.deepEqual([b.key, b.state, b.count, b.picked, secsText(b.wait)], ['3', 'cooling', 0, true, '3s']);
  assert.ok(Math.abs(b.share - (1 - 3 / emp.stats.recharge)) < 1e-9, 'the level steps with the seconds shown');
});

test('a module and the side ability: ready, running with its time draining, or cooling with its level rising', () => {
  const cloak = createModule('cloak', 1, 0), repair = createModule('repair', 1, 1), drive = createModule('overdrive', 1, 2);
  const arc = createAbility('arcburst', 1);
  cloak.cooldown = cloak.stats.cooldown / 2;
  drive.active = drive.stats.duration / 2;
  const rows = moduleTiles({ modules: [cloak, repair, drive], ability: arc });
  assert.deepEqual(rows.map((r) => [r.key, r.word, r.state]), [['Q', 'CLOAK', 'cooling'], ['E', 'REPAIR', 'ready'], ['C', 'OVERDRIVE', 'running'], ['X', 'ARC', 'ready']]);
  assert.ok(rows[0].share > 0.4 && rows[0].share <= 0.5);
  assert.ok(rows[2].share >= 0.5 && rows[2].share < 0.7);
});

test('a rebound key is the key on the tile', () => {
  try {
    setBindings(rebind(defaultBindings(), 'module1', 'KeyG').bindings);
    assert.equal(moduleTiles({ modules: [createModule('cloak', 1, 0)] })[0].key, 'G');
  } finally {
    setBindings(defaultBindings());
  }
});

test('consumables: a count each, the chosen one picked, out at none', () => {
  const tiles = supplyTiles({ consumables: [{ id: 'repairkit', count: 2 }, { id: 'overcharge', count: 0 }], pick: 0 });
  assert.deepEqual(tiles.map((t) => [t.id, t.count, t.picked, t.state]), [['repairkit', 2, true, 'ready'], ['overcharge', 0, false, 'out']]);
});

test('every secondary, module, ability and consumable has an icon, and each but a consumable a short word', () => {
  const icons = { ...SECONDARY_ICONS, ...MODULE_ICONS, ...CONSUMABLE_ICONS };
  for (const id of [...SECONDARY_IDS, ...MODULE_IDS, ...ABILITY_IDS, ...CONSUMABLE_IDS]) assert.match(icons[id] ?? '', /^M/, `${id} has an icon`);
  for (const id of [...SECONDARY_IDS, ...MODULE_IDS, ...ABILITY_IDS]) assert.match(TILE_WORDS[id] ?? '', /^[A-Z]{2,9}$/, `${id} has a short word`);
});

// The deck as drawn, over a stand-in DOM.
async function drawn(sim) {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {};
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  const { createHud, aboveDeck } = await import('../src/ui/hud.js');
  const { PerspectiveCamera } = await import('three');
  const root = document.createElement('div'), hud = createHud(root);
  const camera = new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6);
  camera.updateMatrixWorld(true);
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const input = { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true };
  const draw = (over = {}, dt = 1 / 60) => hud.update(sim, view, camera, 60, dt, { ...input, ...over }, { lock: null, incoming: [] });
  const all = (q) => root.querySelectorAll(q);
  const tiles = () => all('.tile').map((t) => ({
    state: t.dataset.state, picked: t.classList.contains('picked'), name: t.querySelector('.tile-name').textContent,
    count: t.querySelector('.tile-count').textContent, wait: t.querySelector('.tile-wait').textContent,
  }));
  return { root, hud, draw, all, tiles, aboveDeck };
}

async function fitted() {
  const { arena } = await import('./simkit.js');
  const sim = arena();
  const p = sim.player;
  p.secondaries = [createSecondary('seeker', 1, 0), createSecondary('flak', 1, 1)];
  p.modules = [createModule('cloak', 1, 0)];
  p.consumables = [{ id: 'repairkit', count: 2 }, { id: 'scanner', count: 1 }];
  p.selected = 0;
  return sim;
}

test('the mouse is on the picked secondary alone and moves with it; an empty one shows ×0 and its seconds', async () => {
  const sim = await fitted(), { draw, tiles, all } = await drawn(sim);
  draw();
  assert.deepEqual(tiles().map((t) => [t.name, t.state, t.picked]), [['SEEKER', 'ready', true], ['FLAK', 'ready', false], ['CLOAK', 'ready', false]]);
  sim.player.selected = 1;
  sim.player.secondaries[1].charges = 0;
  sim.player.secondaries[1].rechargeT = 0;
  draw();
  const [seeker, flak] = tiles();
  assert.deepEqual([seeker.picked, flak.picked, flak.state, flak.count], [false, true, 'cooling', '×0']);
  assert.match(flak.wait, /^\d+s$/);
  assert.equal(all('.shot').length, sim.player.secondaries[1].stats.charges, 'a tick for each shot it holds');
  assert.equal(all('.shot.spent').length, sim.player.secondaries[1].stats.charges);
});

test('a still kit writes nothing, and a cooling tile writes once a second', async () => {
  const sim = await fitted(), { draw, all } = await drawn(sim);
  const cloak = sim.player.modules[0];
  cloak.cooldown = 9.9;
  draw();
  const tile = all('.tile')[2], wait = tile.querySelector('.tile-wait');
  wait.textContent = 'left alone';
  cloak.cooldown = 9.2; // still 10s
  draw();
  assert.equal(wait.textContent, 'left alone', 'nothing written within the second');
  cloak.cooldown = 8.9;
  draw();
  assert.equal(wait.textContent, '9s');
  assert.equal(all('.tile')[2], tile, 'and no tile is built again');
});

test('a shield or hull under a third is low', async () => {
  const sim = await fitted(), { draw, all } = await drawn(sim);
  const d = sim.player.dmg, low = () => all('.vital').map((v) => v.classList.contains('low')).slice(0, 3);
  d.shield = d.shieldMax * 0.34;
  d.hull = d.hullMax * 0.32;
  draw();
  assert.deepEqual(low(), [false, true, false]);
});

test('the line over the deck says one kind of thing: the lock notice, and kit notes wait for it', async () => {
  const sim = await fitted(), { hud, draw, all } = await drawn(sim);
  const refused = { locked: false, lockPending: false, lockFailed: true, lockWorked: true };
  hud.show({ kit: { key: 'a', text: 'HULL PATCHED' } });
  draw(refused);
  const notice = all('.lock-notice')[0], notes = () => all('.kit-note').map((n) => n.textContent);
  assert.ok(notice.classList.contains('show'));
  assert.ok(notes().includes('HULL PATCHED'), 'held, out of sight by the style');
  for (let i = 0; i < 3; i++) draw(refused, 1);
  assert.deepEqual(notes(), ['HULL PATCHED'], 'their clock stands while the notice shows');
  for (let i = 0; i < 4; i++) draw(refused, 1);
  assert.ok(!notice.classList.contains('show'));
  assert.deepEqual(notes(), [], 'then runs');
});

test('two kit notes at most, the newest lowest', async () => {
  const sim = await fitted(), { hud, draw, all } = await drawn(sim);
  for (const text of ['ONE', 'TWO', 'THREE']) hud.show({ kit: { key: text, text } });
  draw();
  assert.deepEqual(all('.kit-note').map((n) => n.textContent), ['TWO', 'THREE']);
});

test("an edge arrow that would lie on the deck stands above it; one beside or over it stays", async () => {
  const { aboveDeck } = await import('../src/ui/hud.js');
  const deck = { x: 284, y: 578, w: 712, h: 123 };
  const at = (cos, sin, k) => ({ x: 640 + cos * k, y: 360 + sin * k });
  assert.equal(at(0, 1, aboveDeck(640, 360, 0, 1, 320, deck)).y, 578 - 16, 'straight down');
  assert.equal(aboveDeck(640, 360, 1, 0, 600, deck), 600, 'to the side');
  assert.equal(aboveDeck(640, 360, 0, -1, 320, deck), 320, 'up');
  const corner = Math.hypot(600, 320);
  assert.equal(aboveDeck(640, 360, 600 / corner, 320 / corner, corner, deck), corner, 'past its end');
  assert.equal(aboveDeck(640, 360, 0, 1, 320, null), 320);
});

test('the tiles are built again when a key on them is rebound, and when the kit changes', async () => {
  const sim = await fitted(), { draw, all } = await drawn(sim);
  const keys = () => all('.tile').map((t) => t.querySelector('.key').textContent);
  draw();
  assert.deepEqual(keys(), ['1', '2', 'Q']);
  try {
    setBindings(rebind(defaultBindings(), 'module1', 'KeyG').bindings);
    draw();
    assert.deepEqual(keys(), ['1', '2', 'G']);
  } finally {
    setBindings(defaultBindings());
  }
  sim.player.modules.push(createModule('repair', 1, 1));
  draw();
  assert.deepEqual(keys(), ['1', '2', 'Q', 'E']);
});

test('the next-consumable key shows only with a kind to move to, and a used-up kind has no use key', async () => {
  const sim = await fitted(), { draw, all } = await drawn(sim);
  const next = () => all('.sup-next')[0];
  draw();
  assert.equal(next().hidden, false);
  assert.equal(all('.sup')[0].querySelector('.key').hidden, false, 'F on the chosen one');
  sim.player.consumables.forEach((c) => { c.count = 0; });
  draw();
  assert.equal(next().hidden, true);
  assert.equal(all('.sup')[0].querySelector('.key').hidden, true);
});

test('the frame counter is hidden until the probe is on', async () => {
  const sim = await fitted(), { root, hud, draw } = await drawn(sim);
  const fps = () => root.querySelector('.fps');
  draw();
  assert.equal(fps().hidden, true);
  hud.setProbe('sim 2 ms');
  assert.equal(fps().hidden, false);
  hud.setProbe(null);
  assert.equal(fps().hidden, true);
});
